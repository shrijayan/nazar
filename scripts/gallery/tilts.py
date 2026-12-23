"""Tilted views: the plate as a phone or glasses camera sees it, not straight from above.

People rarely shoot food top-down. A camera held at an angle (or worn on glasses)
foreshortens the plate: the far edge shrinks, the plate squashes into an ellipse,
and the frame is often rolled a little. This script warps each source photo into
that look, embeds the warped views and caches them per class. build.py (through
crop_eval.load_crops) adds them to the gallery exemplars and to the trained layer.

Held-out photos get tilted views too, so the gain can be measured on tilted queries.

Usage: GALLERY_MODEL=mobileclip2_s2 python tilts.py
"""
import random
import sys
import time
from concurrent.futures import ProcessPoolExecutor

import cv2
import numpy as np

import config as C
from crops import load_work, to_input
from embedder import Embedder

TILT_CACHE = C.ROOT / f"cache_tilt{C.CROP_CACHE.name.removeprefix('cache_crops')}"
SOURCES_PER_CLASS = 40
VIEWS_PER_SOURCE = 2
# Camera pitch away from straight-down, in degrees, and frame roll.
PITCH = (25.0, 60.0)
ROLL = 12.0
HELD_PITCH = 45.0


def tilt(rgb, pitch_deg, roll_deg, far_side):
    """Perspective-warps a top-down photo so it looks shot at pitch_deg from vertical."""
    h, w = rgb.shape[:2]
    pitch = np.radians(pitch_deg)
    squash = np.cos(pitch)  # depth foreshortening
    shrink = 0.5 * (1 - 1 / (1 + np.sin(pitch) * 0.9))  # how much the far edge narrows, per side
    top = h * (1 - squash) / 2
    bottom = h - top
    src = np.float32([[0, 0], [w, 0], [w, h], [0, h]])
    dst = np.float32([[w * shrink, top], [w * (1 - shrink), top], [w, bottom], [0, bottom]])
    if far_side == "bottom":
        dst = np.float32([[0, top], [w, top], [w * (1 - shrink), bottom], [w * shrink, bottom]])
    warp = cv2.getPerspectiveTransform(src, dst)
    out = cv2.warpPerspective(rgb, warp, (w, h), borderMode=cv2.BORDER_REFLECT_101)
    rot = cv2.getRotationMatrix2D((w / 2, h / 2), roll_deg, 1.0)
    out = cv2.warpAffine(out, rot, (w, h), borderMode=cv2.BORDER_REFLECT_101)
    # Keep the middle, where the plate is, and drop most of the mirrored border.
    y0, y1 = int(top * 0.6), int(h - top * 0.6)
    return out[y0:y1] if y1 - y0 > 64 else out


def views(job):
    path, count, fixed, seed = job
    try:
        rgb = load_work(path)
    except Exception:
        return []
    if min(rgb.shape[:2]) < 64:
        return []
    rng = random.Random(seed)
    out = []
    for _ in range(count):
        pitch = fixed if fixed else rng.uniform(*PITCH)
        roll = 0.0 if fixed else rng.uniform(-ROLL, ROLL)
        far = "top" if fixed or rng.random() < 0.8 else "bottom"
        out.append(to_input(tilt(rgb, pitch, roll, far)))
    return out


def embed_views(embed, pool, paths, count, fixed, name):
    jobs = [(C.IMAGES / p, count, fixed, f"{C.SEED}:tilt:{name}:{p}") for p in paths]
    inputs, owners = [], []
    for i, xs in enumerate(pool.map(views, jobs, chunksize=4)):
        inputs.extend(xs)
        owners.extend([i] * len(xs))
    return embed(inputs), np.array(owners)


def main():
    TILT_CACHE.mkdir(exist_ok=True)
    method = Embedder()
    names = sorted(p.stem for p in C.CACHE.glob("*.npz"))
    start = time.time()
    with ProcessPoolExecutor(max_workers=8) as pool:
        for i, name in enumerate(names, 1):
            out = TILT_CACHE / f"{name}.npz"
            if out.exists():
                continue
            src = np.load(C.CACHE / f"{name}.npz")
            cand = [p for p in src["cand_paths"] if (C.IMAGES / p).exists()][:SOURCES_PER_CLASS]
            held = list(src["held_paths"])
            if not cand or not all((C.IMAGES / p).exists() for p in held):
                continue
            tv, _ = embed_views(method, pool, cand, VIEWS_PER_SOURCE, None, name)
            hv, ho = embed_views(method, pool, held, 1, HELD_PITCH, name)
            np.savez(out, tilt=tv, held_tilt=hv, held_owner=ho)
            print(f"[{i}/{len(names)}] {name}: {len(tv)} tilted, {len(hv)} held-out tilted, "
                  f"{(time.time() - start) / 60:.1f} min", flush=True)




def evaluate():
    """Top-1/top-5 on tilted held-out photos, trained layer with and without tilted views."""
    import os

    import build
    import crop_eval
    import probe

    classes = build.load()
    names, _, _ = build.select(classes, build.diverse)
    tilted = [n for n in names if (TILT_CACHE / f"{n}.npz").exists()]
    queries = np.concatenate([np.load(TILT_CACHE / f"{n}.npz")["held_tilt"] for n in tilted])
    truth = np.concatenate([[names.index(n)] * len(np.load(TILT_CACHE / f"{n}.npz")["held_tilt"]) for n in tilted])
    for flag in ("0", "1"):
        os.environ["GALLERY_TILTS"] = flag
        layer = probe.train(classes, crop_eval.load_crops(names), names)
        order = np.argsort(-layer.predict_proba(queries), axis=1).T
        print(f"tilted views in training: {'yes' if flag == '1' else 'no '}  "
              f"tilted queries ({len(queries)} over {len(tilted)} dishes): "
              f"top-1 {(order[0] == truth).mean():.1%}  top-5 {(order[:5] == truth).any(0).mean():.1%}")


if __name__ == "__main__":
    sys.exit(evaluate() if sys.argv[1:] == ["eval"] else main())
