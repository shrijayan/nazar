"""Adds new local photos to classes that are already embedded, without their original photos.

For each class it embeds the
photos under IMAGES/<class> (and folders folded into it) that the cache does not hold
yet, and adds them as candidates, close-up crops and tilted views. Held-out photos stay
as they are, so accuracy numbers stay comparable.

Usage: python augment.py [class ...]   (default: every class with new local photos)
"""
import json
import random
import sys
import time
from concurrent.futures import ProcessPoolExecutor

import numpy as np

import config as C
import crops
import tilts
from embed import class_sources, preprocess
from embedder import Embedder

MAX_CANDIDATES = 400  # whole-photo candidates kept per class after appending


def new_files(name, folders, known):
    files = sorted(p for f in folders if f.exists() for p in f.iterdir() if p.suffix.lower() in C.IMAGE_SUFFIXES)
    return [p for p in files if str(p.relative_to(C.IMAGES)) not in known]


def main(only):
    method = Embedder()
    sources = class_sources()
    start = time.time()
    with ProcessPoolExecutor(max_workers=8) as pool:
        for name, folders in sorted(sources.items()):
            if only and name not in only:
                continue
            path = C.CACHE / f"{name}.npz"
            if not path.exists():
                continue  # a class embed.py has not built yet: run embed.py for it
            cache = dict(np.load(path))
            known = set(map(str, cache["cand_paths"])) | set(map(str, cache["held_paths"]))
            fresh = new_files(name, folders, known)
            room = MAX_CANDIDATES - len(cache["cand"])
            if not fresh or room <= 0:
                continue
            random.Random(f"{C.SEED}:aug:{name}").shuffle(fresh)
            fresh = fresh[:room]

            inputs, kept = [], []
            for p, x in zip(fresh, pool.map(preprocess, fresh, chunksize=8)):
                if x is not None:
                    inputs.append(x)
                    kept.append(str(p.relative_to(C.IMAGES)))
            if not kept:
                continue
            vecs = method(inputs)
            cache["cand"] = np.concatenate([cache["cand"], vecs])
            cache["cand_paths"] = np.concatenate([cache["cand_paths"], np.array(kept)])
            np.savez(path, **cache)

            # Close-ups of the new photos join the crop cache's training views.
            crop_path = C.CROP_CACHE / f"{name}.npz"
            if crop_path.exists():
                cv, _ = crops.embed_views(method, pool, kept[: C.CROP_SOURCES_PER_CLASS], C.CROP_VIEWS, name)
                cc = dict(np.load(crop_path))
                cc["crop"] = np.concatenate([cc["crop"], cv])
                np.savez(crop_path, **cc)

            # Tilted views of the new photos; held-out tilts only exist where held photos are local.
            tilts.TILT_CACHE.mkdir(exist_ok=True)
            tilt_path = tilts.TILT_CACHE / f"{name}.npz"
            tv, _ = tilts.embed_views(method, pool, kept[: tilts.SOURCES_PER_CLASS], tilts.VIEWS_PER_SOURCE, None, name)
            if tilt_path.exists():
                tc = dict(np.load(tilt_path))
                tc["tilt"] = np.concatenate([tc["tilt"], tv])
            else:
                tc = {"tilt": tv, "held_tilt": np.zeros((0, tv.shape[1]), np.float32), "held_owner": np.zeros(0, int)}
            np.savez(tilt_path, **tc)
            print(f"{name}: +{len(kept)} photos (now {len(cache['cand'])}), +{len(tv)} tilted, "
                  f"{(time.time() - start) / 60:.1f} min", flush=True)


if __name__ == "__main__":
    sys.exit(main(set(sys.argv[1:])))
