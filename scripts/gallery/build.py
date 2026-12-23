"""Picks diverse exemplars per class, measures accuracy on held-out photos, and exports
the gallery the phone bundles.

Selection per class:
  1. drop outliers: the lowest-similarity share to the class mean (mislabelled photos,
     recipe cards, packaging);
  2. cluster what is left into EXEMPLARS_PER_CLASS groups (k-means on the embeddings),
     so each group is one "way the dish shows up" (angle, plating, lighting, portion);
  3. keep the real photo nearest each group centre, dropping near-duplicates.
"""
import json
import sys

import numpy as np
from sklearn.cluster import KMeans

import config as C


def load():
    cmap = json.loads(C.CLASS_MAP.read_text())
    classes = {}
    for path in sorted(C.CACHE.glob("*.npz")):
        data = np.load(path)
        entry = cmap[path.stem]
        classes[path.stem] = {
            "cand": data["cand"], "held": data["held"], "paths": data["cand_paths"],
            "kind": entry["kind"], "code": entry.get("code"), "dish": entry.get("dish"),
        }
    return classes


def drop_outliers(vectors):
    mean = vectors.mean(0)
    mean /= np.linalg.norm(mean)
    sims = vectors @ mean
    keep = sims >= np.quantile(sims, C.OUTLIER_SHARE)
    return vectors[keep], keep


def diverse(vectors, k, seed):
    """One real photo per k-means cluster, nearest to its centre."""
    k = min(k, len(vectors))
    km = KMeans(n_clusters=k, n_init=4, random_state=seed).fit(vectors)
    chosen = []
    for c in range(k):
        members = np.where(km.labels_ == c)[0]
        if len(members) == 0:  # k-means can leave a cluster empty on near-identical photos
            continue
        centre = km.cluster_centers_[c]
        best = members[np.argmax(vectors[members] @ centre)]
        if all(vectors[best] @ vectors[j] < C.DUPLICATE_SIMILARITY for j in chosen):
            chosen.append(best)
    return np.array(chosen)


def random_pick(vectors, k, seed):
    rng = np.random.default_rng(seed)
    return rng.choice(len(vectors), size=min(k, len(vectors)), replace=False)


def select(classes, picker):
    names, rows, spans = [], [], []
    for name, c in classes.items():
        clean, _ = drop_outliers(c["cand"]) if picker is diverse else (c["cand"], None)
        idx = picker(clean, C.EXEMPLARS_PER_CLASS, C.SEED)
        spans.append((sum(len(r) for r in rows), len(idx)))
        rows.append(clean[idx])
        names.append(name)
    return names, np.concatenate(rows), spans


def class_scores(query, matrix, spans):
    sims = matrix @ query.T  # rows x queries
    out = np.empty((len(spans), query.shape[0]), np.float32)
    for i, (start, count) in enumerate(spans):
        block = np.sort(sims[start:start + count], axis=0)[::-1]
        out[i] = block[: min(C.TOP_K, count)].mean(0)
    return out


def evaluate(classes, names, matrix, spans):
    queries = np.concatenate([classes[n]["held"] for n in names])
    truth = np.concatenate([[i] * len(classes[n]["held"]) for i, n in enumerate(names)])
    scores = class_scores(queries, matrix, spans)
    order = np.argsort(-scores, axis=0)
    top1 = (order[0] == truth).mean()
    top5 = (order[:5] == truth).any(0).mean()
    per_class = {n: float((order[0][truth == i] == i).mean()) for i, n in enumerate(names)}
    best = scores.max(0)
    return top1, top5, per_class, best, order[0] == truth


def linear_probe(classes, names):
    """Trains only a 512 -> classes layer on all clean candidates, scored on the same held-out photos."""
    from sklearn.linear_model import LogisticRegression

    xs, ys = [], []
    for i, n in enumerate(names):
        clean, _ = drop_outliers(classes[n]["cand"])
        xs.append(clean)
        ys += [i] * len(clean)
    model = LogisticRegression(C=10.0, max_iter=2000, class_weight="balanced").fit(np.concatenate(xs), ys)
    queries = np.concatenate([classes[n]["held"] for n in names])
    truth = np.concatenate([[i] * len(classes[n]["held"]) for i, n in enumerate(names)])
    order = np.argsort(-model.predict_proba(queries), axis=1).T
    return (order[0] == truth).mean(), (order[:5] == truth).any(0).mean()


def export(classes, names, matrix, spans):
    C.OUT.mkdir(parents=True, exist_ok=True)
    matrix.astype("<f2").tofile(C.OUT / "gallery.bin")
    meta = {
        "version": 1, "model": C.MODEL_KEY, "dim": int(matrix.shape[1]), "count": int(matrix.shape[0]),
        "classes": [
            {"name": n, "start": int(s), "count": int(k), "kind": classes[n]["kind"],
             "code": classes[n]["code"], "dish": classes[n]["dish"], "plate": n in C.PLATE_CLASSES}
            for n, (s, k) in zip(names, spans)
        ],
    }
    (C.OUT / "gallery.json").write_text(json.dumps(meta, indent=1, ensure_ascii=False))


def main():
    classes = load()
    print(f"{len(classes)} classes, {sum(len(c['held']) for c in classes.values())} held-out photos")
    report = {}
    for label, picker in (("random", random_pick), ("diverse", diverse)):
        names, matrix, spans = select(classes, picker)
        top1, top5, per_class, best, correct = evaluate(classes, names, matrix, spans)
        report[label] = (names, matrix, spans, per_class, best, correct)
        print(f"{label:8} exemplars={len(matrix):5}  top-1 {top1:.1%}  top-5 {top5:.1%}")

    names, matrix, spans, per_class, best, correct = report["diverse"]
    p1, p5 = linear_probe(classes, names)
    print(f"{'trained':8} 512x{len(names)} layer   top-1 {p1:.1%}  top-5 {p5:.1%}")
    worst = sorted(per_class.items(), key=lambda kv: kv[1])[:15]
    print("weakest classes:", ", ".join(f"{n} {a:.0%}" for n, a in worst))
    for t in (0.6, 0.7, 0.75, 0.8, 0.85):
        sure = best >= t
        print(f"  score >= {t}: {sure.mean():.0%} of photos, top-1 among them {correct[sure].mean():.1%}")
    if all((C.CROP_CACHE / f"{n}.npz").exists() for n in names):
        import crop_eval
        crops = crop_eval.load_crops(names)
        merged = crop_eval.merge(matrix, spans, crop_eval.crop_exemplars(crops, names))
        print(f"crop-shaped queries ({sum(len(c['held_crop']) for c in crops.values())}):")
        best = crop_eval.evaluate(classes, crops, names, {"whole photos": (matrix, spans), "whole + close-ups": merged})
        print(f"best: {best[0]}, photo weight {best[1]}, top-1 {best[2]:.1%}, top-5 {best[3]:.1%}")
        if best[0] == "whole + close-ups":
            matrix, spans = merged
        import probe
        layer = probe.train(classes, crops, names)
        w, t1, t5 = probe.evaluate(layer, classes, crops, names)
        print(f"trained layer best: photo weight {w}, top-1 {t1:.1%}, top-5 {t5:.1%}")
    export(classes, names, matrix, spans)
    if "layer" in locals():
        probe.export(layer, w)
    size = (C.OUT / "gallery.bin").stat().st_size / 1e6
    print(f"exported {len(matrix)} exemplars, {size:.1f} MB")


if __name__ == "__main__":
    sys.exit(main())
