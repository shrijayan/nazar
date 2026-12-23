"""Trains the final 512 -> dishes layer the phone ranks with, measures it on crop-shaped
held-out queries with plate context, and exports it beside the gallery.

Trained on whole candidates plus close-ups, so it has seen both what the gallery holds
and what the phone actually sends it.
"""
import json

import numpy as np
from sklearn.linear_model import LogisticRegression

import config as C
from build import drop_outliers

WEIGHTS = (0.0, 0.5, 1.0, 2.0, 3.0)


def softmax(z):
    z = z - z.max(1, keepdims=True)
    e = np.exp(z)
    return e / e.sum(1, keepdims=True)


def train(classes, crops, names):
    xs, ys = [], []
    for i, n in enumerate(names):
        for block in (drop_outliers(classes[n]["cand"])[0], drop_outliers(crops[n]["crop"])[0]):
            xs.append(block)
            ys += [i] * len(block)
    model = LogisticRegression(C=10.0, max_iter=3000, class_weight="balanced")
    return model.fit(np.concatenate(xs), ys)


def evaluate(model, classes, crops, names):
    queries = np.concatenate([crops[n]["held_crop"] for n in names])
    photos = np.concatenate([classes[n]["held"][crops[n]["owner"]] for n in names])
    truth = np.concatenate([[i] * len(crops[n]["held_crop"]) for i, n in enumerate(names)])
    pc, pp = model.predict_proba(queries), model.predict_proba(photos)
    best = None
    for w in WEIGHTS:
        order = np.argsort(-(pc + w * pp) / (1 + w), axis=1)
        top1, top5 = (order[:, 0] == truth).mean(), (order[:, :5] == truth[:, None]).any(1).mean()
        print(f"  trained layer      photo weight {w:<4} top-1 {top1:.1%}  top-5 {top5:.1%}")
        if best is None or top1 > best[1]:
            best = (w, top1, top5)
    return best


def export(model, weight):
    meta_path = C.OUT / "gallery.json"
    meta = json.loads(meta_path.read_text())
    weights = model.coef_.astype(np.float32)
    bias = model.intercept_.astype(np.float32)
    assert weights.shape == (len(meta["classes"]), meta["dim"]), weights.shape
    np.concatenate([weights.ravel(), bias]).astype("<f2").tofile(C.OUT / "classifier.bin")
    meta["classifier"] = {"count": int(weights.shape[0]), "dim": int(weights.shape[1])}
    meta["photoContextWeight"] = weight
    meta_path.write_text(json.dumps(meta, indent=1, ensure_ascii=False))
