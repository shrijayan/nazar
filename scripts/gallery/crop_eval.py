"""Measures identification on crop-shaped queries, the way the phone sees food.

Compares a whole-photo gallery with a whole-plus-close-up gallery, each with the
whole held-out photo blended in at several weights, and returns the best setup.
"""
import os

import numpy as np

import config as C
from build import class_scores, diverse, drop_outliers

WEIGHTS = (0.0, 0.5, 1.0, 2.0)


def load_crops(names):
    out = {}
    for n in names:
        d = np.load(C.CROP_CACHE / f"{n}.npz")
        out[n] = {"crop": d["crop"], "held_crop": d["held_crop"], "owner": d["held_owner"]}
        # Tilted views (tilts.py) join the close-ups as training views; held-out queries stay as they are.
        tilt = C.ROOT / f"cache_tilt{C.CROP_CACHE.name.removeprefix('cache_crops')}" / f"{n}.npz"
        if os.environ.get("GALLERY_TILTS", "1") == "1" and tilt.exists():
            out[n]["crop"] = np.concatenate([d["crop"], np.load(tilt)["tilt"]])
    return out


def crop_exemplars(crops, names):
    rows = []
    for n in names:
        clean, _ = drop_outliers(crops[n]["crop"])
        rows.append(clean[diverse(clean, C.CROP_EXEMPLARS_PER_CLASS, C.SEED)])
    return rows


def merge(whole_matrix, whole_spans, crop_rows):
    rows, spans, start = [], [], 0
    for (s, k), extra in zip(whole_spans, crop_rows):
        block = np.concatenate([whole_matrix[s : s + k], extra])
        rows.append(block)
        spans.append((start, len(block)))
        start += len(block)
    return np.concatenate(rows), spans


def accuracy(scores, truth):
    order = np.argsort(-scores, axis=0)
    return (order[0] == truth).mean(), (order[:5] == truth).any(0).mean()


def evaluate(classes, crops, names, galleries):
    queries = np.concatenate([crops[n]["held_crop"] for n in names])
    truth = np.concatenate([[i] * len(crops[n]["held_crop"]) for i, n in enumerate(names)])
    # The whole held-out photo each crop was cut from, as the phone has it.
    photos = np.concatenate([classes[n]["held"][crops[n]["owner"]] for n in names])
    results = []
    for label, (matrix, spans) in galleries.items():
        crop_s = class_scores(queries, matrix, spans)
        photo_s = class_scores(photos, matrix, spans)
        for w in WEIGHTS:
            top1, top5 = accuracy((crop_s + w * photo_s) / (1 + w), truth)
            results.append((label, w, top1, top5))
            print(f"  {label:18} photo weight {w:<4} top-1 {top1:.1%}  top-5 {top5:.1%}")
    return max(results, key=lambda r: r[2])
