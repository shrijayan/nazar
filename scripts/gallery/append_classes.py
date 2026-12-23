"""Appends new dishes to the shipped gallery without rebuilding the existing ones, then
retrains the final layer on every stored vector and checks the original dishes did not
get worse on their held-out photos.

Usage: python append_classes.py [--write]   (without --write it only reports)
"""
import json
import sys

import numpy as np
from sklearn.linear_model import LogisticRegression

import config as C
from build import diverse, drop_outliers
from crops import views
from embed import preprocess
from embedder import Embedder

SOURCES = [C.ROOT / "food101_images", C.ROOT / "extra_images"]
# class -> (kind, table code) for dishes the nutrition table covers exactly or closely.
NUTRITION = {
    "spaghetti": ("exact", "BFP155"), "fish and chips": ("exact", "ASC248"), "hot and sour soup": ("exact", "ASC092"),
    "chocolate cake": ("exact", "ASC420"), "carrot cake": ("exact", "OSR122"), "lasagna": ("proxy", "BFP162"),
    "cheesecake": ("proxy", "OSR121"), "creme brulee": ("proxy", "BFP345"), "cupcakes": ("proxy", "ASC428"),
    "red velvet cake": ("proxy", "ASC420"), "mac and cheese": ("proxy", "BFP157"),
}
PER_CLASS = 24
CROPS_FROM = 20


def embed_class(embed, folder):
    files = sorted(folder.glob("*.jpg"))
    whole = [x for x in (preprocess(f) for f in files) if x is not None]
    close = [v for f in files[:CROPS_FROM] for v in views((f, C.CROP_VIEWS, f"{C.SEED}:{f.name}"))]
    return embed(whole), embed(close)


def pick(vectors):
    clean, _ = drop_outliers(vectors)
    return clean[diverse(clean, PER_CLASS, C.SEED)]


def held_out_accuracy(W, b, names):
    """Top-1 on the original dishes' held-out photos (whole and crop), by class name."""
    index = {n: i for i, n in enumerate(names)}
    xs, ys = [], []
    for path in sorted(C.CACHE.glob("*.npz")):
        if path.stem in index:
            d = np.load(path)
            xs.append(d["held"])
            ys += [index[path.stem]] * len(d["held"])
    x = np.concatenate(xs)
    return float((np.argmax(x @ W.T + b, 1) == np.array(ys)).mean()), len(ys)


def main(write):
    meta = json.loads((C.OUT / "gallery.json").read_text())
    vecs = np.fromfile(C.OUT / "gallery.bin", "<f2").astype(np.float32).reshape(-1, meta["dim"])
    raw = np.fromfile(C.OUT / "classifier.bin", "<f2").astype(np.float32)
    n, d = meta["classifier"]["count"], meta["classifier"]["dim"]
    old_W, old_b = raw[: n * d].reshape(n, d), raw[n * d :]
    rows = {c["name"]: dict(c) for c in meta["classes"]}
    table = {r["code"]: r for r in json.loads((C.ROOT.parents[1] / "src" / "data" / "indb.json").read_text())}

    embed = Embedder()
    blocks, new = [vecs], []
    start = len(vecs)
    for folder in sorted(p for src in SOURCES if src.exists() for p in src.iterdir() if p.is_dir()):
        if folder.name in rows or len(list(folder.glob("*.jpg"))) < 15:
            continue
        whole, close = embed_class(embed, folder)
        chosen = np.concatenate([pick(whole), pick(close)])
        kind, code = NUTRITION.get(folder.name, ("none", None))
        new.append({"name": folder.name, "start": start, "count": len(chosen), "kind": kind, "code": code,
                    "dish": table[code]["dish"] if code else None, "plate": False})
        blocks.append(chosen)
        start += len(chosen)
        print(f"  + {folder.name}: {len(chosen)} vectors ({kind})", flush=True)
    matrix = np.concatenate(blocks)
    classes = meta["classes"] + new
    labels = np.concatenate([[i] * c["count"] for i, c in enumerate(classes)])
    model = LogisticRegression(C=10.0, max_iter=3000, class_weight="balanced").fit(matrix, labels)

    names_old = [c["name"] for c in meta["classes"]]
    before, total = held_out_accuracy(old_W, old_b, names_old)
    after, _ = held_out_accuracy(model.coef_.astype(np.float32), model.intercept_.astype(np.float32), [c["name"] for c in classes])
    print(f"original dishes, {total} held-out photos: top-1 {before:.1%} before -> {after:.1%} after; {len(new)} dishes added")
    if not write:
        return
    matrix.astype("<f2").tofile(C.OUT / "gallery.bin")
    np.concatenate([model.coef_.ravel(), model.intercept_]).astype("<f2").tofile(C.OUT / "classifier.bin")
    meta.update(count=int(len(matrix)), classes=classes, classifier={"count": len(classes), "dim": d})
    (C.OUT / "gallery.json").write_text(json.dumps(meta, indent=1, ensure_ascii=False))
    print("written")


if __name__ == "__main__":
    main("--write" in sys.argv)
