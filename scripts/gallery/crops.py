"""Embeds zoomed-in crops of reference and held-out photos with the phone's CLIP model.

The phone embeds tight cut-outs of single items, while the dataset holds whole-plate
shots. Close-up views of the same photos bridge that gap and give crop-shaped
held-out queries to measure it.
"""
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
MEAN = np.array(C.MEAN, np.float32)
STD = np.array(C.STD, np.float32)


def load_work(path):
    with Image.open(path) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
        w, h = im.size
        scale = C.WORK_SIZE / max(w, h)
        if scale < 1:
            im = im.resize((round(w * scale), round(h * scale)), Image.LANCZOS)
        return np.asarray(im)


def to_input(rgb):
    rgb = cv2.resize(rgb, (C.INPUT_SIZE, C.INPUT_SIZE), interpolation=cv2.INTER_LINEAR)
    x = (rgb.astype(np.float32) / 255.0 - MEAN) / STD
    return np.ascontiguousarray(x.transpose(2, 0, 1))


def views(job):
    """Square crops: the first of each size is centred, the rest placed at random."""
    path, spec, seed = job
    try:
        rgb = load_work(path)
    except Exception:
        return []
    h, w = rgb.shape[:2]
    if min(h, w) < 64:
        return []
    rng = random.Random(seed)
    out = []
    for share, count in spec:
        side = int(min(h, w) * share)
        for n in range(count):
            if n == 0:
                y, x = (h - side) // 2, (w - side) // 2
            else:
                y, x = rng.randint(0, h - side), rng.randint(0, w - side)
            out.append(to_input(rgb[y : y + side, x : x + side]))
    return out


def embed_views(embed, pool, paths, spec, name):
    jobs = [(C.IMAGES / p, spec, f"{C.SEED}:{name}:{p}") for p in paths]
    inputs, owners = [], []
    for i, xs in enumerate(pool.map(views, jobs, chunksize=4)):
        inputs.extend(xs)
        owners.extend([i] * len(xs))
    return embed(inputs), np.array(owners)


def main():
    C.CROP_CACHE.mkdir(exist_ok=True)
    method = Embedder()
    names = sorted(p.stem for p in C.CACHE.glob("*.npz"))
    start = time.time()
    with ProcessPoolExecutor(max_workers=8) as pool:
        for i, name in enumerate(names, 1):
            out = C.CROP_CACHE / f"{name}.npz"
            if out.exists():
                continue
            src = np.load(C.CACHE / f"{name}.npz")
            cand = list(src["cand_paths"][: C.CROP_SOURCES_PER_CLASS])
            held = list(src["held_paths"])
            cv, _ = embed_views(method, pool, cand, C.CROP_VIEWS, name)
            hv, ho = embed_views(method, pool, held, C.HELDOUT_CROP_VIEWS, name)
            np.savez(out, crop=cv, held_crop=hv, held_owner=ho)
            print(f"[{i}/{len(names)}] {name}: {len(cv)} crops, {len(hv)} held-out crops, "
                  f"{(time.time() - start) / 60:.1f} min", flush=True)


if __name__ == "__main__":
    sys.exit(main())
