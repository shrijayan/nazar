"""Builds text vectors for side dishes that have no photo class (chutney, sambar, raita) and
for every gallery dish, so the phone can tell a bowl of chutney from the dish it sits beside.

Output: src/data/gallery/side_dishes.json
"""
import json

import numpy as np
import open_clip
import torch

import config as C

SIDES = [
    ("coconut chutney", "ASC386", ["a small bowl of white coconut chutney", "coconut chutney", "a bowl of white chutney"]),
    ("green chutney", "BFP444", ["a small bowl of green coriander chutney", "green mint chutney", "a bowl of green chutney"]),
    ("sambar", "ASC167", ["a bowl of sambar", "sambar, a thin orange lentil soup", "a bowl of orange lentil soup with vegetables"]),
    ("raita", "BFP303", ["a bowl of raita", "a bowl of yogurt with cucumber", "a bowl of plain curd"]),
]


def encode(model, tokenizer, texts):
    with torch.no_grad():
        v = model.encode_text(tokenizer(texts)).float().numpy()
    return v / np.linalg.norm(v, axis=1, keepdims=True)


def main():
    model, _, _ = open_clip.create_model_and_transforms("MobileCLIP2-S2", pretrained="dfndr2b")
    tokenizer = open_clip.get_tokenizer("MobileCLIP2-S2")
    meta = json.loads((C.OUT / "gallery.json").read_text())
    dishes = encode(model, tokenizer, [f"a photo of {c['name']}, a food dish" for c in meta["classes"]])
    sides = []
    for name, code, prompts in SIDES:
        v = encode(model, tokenizer, prompts).mean(0)
        sides.append({"name": name, "code": code, "vector": np.round(v / np.linalg.norm(v), 4).tolist()})
    out = {
        "temperature": float(model.logit_scale.exp().item()),
        "dishVectors": np.round(dishes, 4).tolist(),
        "sides": sides,
    }
    (C.OUT / "side_dishes.json").write_text(json.dumps(out, separators=(",", ":")))
    print(f"{len(sides)} sides, {len(dishes)} dish prompts")


if __name__ == "__main__":
    main()
