"""Compares exported precisions of the image model end to end: accuracy on held-out
crop queries (through the shipped gallery and trained layer, with plate context) and
latency, all variants timed back to back on an otherwise idle machine.

Usage: python precision_eval.py pte_a pte_b ...   (paths to .pte files)
"""
import json
import random
import sys
import time

import numpy as np
import torch
from executorch.runtime import Runtime

import config as C
from crops import load_work, to_input, views
from embed import preprocess

PER_CLASS = 2  # held-out photos per class: each gives one whole view and one crop
WEIGHT_KEY = "photoContextWeight"


def queries():
    meta = json.loads((C.OUT / "gallery.json").read_text())
    rng = random.Random(C.SEED)
    out = []
    for i, cls in enumerate(meta["classes"]):
        held = list(np.load(C.CACHE / f"{cls['name']}.npz")["held_paths"])
        for p in rng.sample(held, min(PER_CLASS, len(held))):
            path = C.IMAGES / p
            crop = views((path, C.HELDOUT_CROP_VIEWS[:1], f"{C.SEED}:{cls['name']}:{p}"))
            whole = preprocess(path)
            if crop and whole is not None:
                out.append((i, crop[0], whole))
    return meta, out


def classifier(meta):
    raw = np.fromfile(C.OUT / "classifier.bin", "<f2").astype(np.float32)
    n, d = meta["classifier"]["count"], meta["classifier"]["dim"]
    return raw[: n * d].reshape(n, d), raw[n * d :]


def probs(w, b, v):
    z = w @ v + b
    z = np.exp(z - z.max())
    return z / z.sum()


def run(path, items, w, b, weight):
    method = Runtime.get().load_program(str(path)).load_method("forward")
    for _ in range(3):
        method.execute([torch.from_numpy(items[0][1])[None]])
    times, top1, top5 = [], 0, 0
    for truth, crop, whole in items:
        vecs = []
        for x in (crop, whole):
            t = time.perf_counter()
            v = method.execute([torch.from_numpy(x)[None]])[0][0].float().numpy()
            times.append((time.perf_counter() - t) * 1000)
            vecs.append(v / np.linalg.norm(v))
        p = (probs(w, b, vecs[0]) + weight * probs(w, b, vecs[1])) / (1 + weight)
        order = np.argsort(-p)
        top1 += order[0] == truth
        top5 += truth in order[:5]
    n = len(items)
    return top1 / n, top5 / n, float(np.median(times))


def main(paths):
    from executorch.extension.pybindings import _C
    _C._unsafe_reset_threadpool(4)
    meta, items = queries()
    w, b = classifier(meta)
    weight = meta.get("photoContextWeight", 2.0)
    print(f"{len(items)} held-out crop queries across {len(meta['classes'])} classes, photo weight {weight}, 4 threads")
    for path in paths:
        t1, t5, ms = run(path, items, w, b, weight)
        size = __import__("os").path.getsize(path) / 1e6
        print(f"{path.split('/')[-1]:34} {size:6.1f} MB  top-1 {t1:.1%}  top-5 {t5:.1%}  median {ms:.0f} ms/image", flush=True)


if __name__ == "__main__":
    main(sys.argv[1:])
