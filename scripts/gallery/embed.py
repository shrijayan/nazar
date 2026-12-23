"""Embeds candidate and held-out photos per class with the phone's exact CLIP model.

Results are cached per class, so the run can be stopped and resumed.
"""
import json
import random
import sys
import time
from concurrent.futures import ProcessPoolExecutor

import cv2
import numpy as np
from PIL import Image, ImageOps

import config as C
from embedder import Embedder

Image.MAX_IMAGE_PIXELS = None


def preprocess(path):
    """Returns a 3x224x224 float32 tensor matching the phone, or None if unreadable."""
    try:
        with Image.open(path) as im:
            im = ImageOps.exif_transpose(im).convert("RGB")
            w, h = im.size
            if min(w, h) < 64:
                return None
            scale = C.WORK_SIZE / max(w, h)
            if scale < 1:
                im = im.resize((round(w * scale), round(h * scale)), Image.LANCZOS)
            rgb = np.asarray(im)
    except Exception:
        return None
    rgb = cv2.resize(rgb, (C.INPUT_SIZE, C.INPUT_SIZE), interpolation=cv2.INTER_LINEAR)
    x = (rgb.astype(np.float32) / 255.0 - np.array(C.MEAN, np.float32)) / np.array(C.STD, np.float32)
    return np.ascontiguousarray(x.transpose(2, 0, 1))


def class_sources():
    """Folder lists per final class, folding duplicate spellings into one class."""
    cmap = json.loads(C.CLASS_MAP.read_text())
    sources = {}
    for name, entry in cmap.items():
        target = entry["same_as"] if entry["kind"] == "same" else name
        sources.setdefault(target, []).append(C.IMAGES / name)
    return sources


def split_files(folders, rng):
    files = sorted(p for f in folders for p in f.iterdir() if p.suffix.lower() in C.IMAGE_SUFFIXES)
    rng.shuffle(files)
    held = files[: C.HELDOUT_PER_CLASS]
    cand = files[C.HELDOUT_PER_CLASS : C.HELDOUT_PER_CLASS + C.CANDIDATES_PER_CLASS]
    return cand, held


def embed_all(embed, pool, paths):
    inputs, kept = [], []
    for path, x in zip(paths, pool.map(preprocess, paths, chunksize=8)):
        if x is None:
            continue
        inputs.append(x)
        kept.append(str(path.relative_to(C.IMAGES)))
    return embed(inputs), kept


def main():
    C.CACHE.mkdir(exist_ok=True)
    method = Embedder()
    sources = class_sources()
    start = time.time()
    with ProcessPoolExecutor(max_workers=8) as pool:
        for i, (name, folders) in enumerate(sorted(sources.items()), 1):
            out = C.CACHE / f"{name}.npz"
            if out.exists():
                continue
            rng = random.Random(f"{C.SEED}:{name}")
            cand, held = split_files(folders, rng)
            cv, cp = embed_all(method, pool, cand)
            hv, hp = embed_all(method, pool, held)
            np.savez(out, cand=cv, cand_paths=np.array(cp), held=hv, held_paths=np.array(hp))
            print(f"[{i}/{len(sources)}] {name}: {len(cp)} candidates, {len(hp)} held out, "
                  f"{(time.time() - start) / 60:.1f} min", flush=True)


if __name__ == "__main__":
    sys.exit(main())
