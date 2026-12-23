"""Builds text vectors that tell a small patch of a dish apart: a chicken piece
versus rice, vegetables, egg, paneer or the plate. The phone compares each small
patch inside a chicken dish with these to count the chicken pieces.

Output: src/data/gallery/piece_prompts.json
"""
import json

import open_clip

import config as C
from side_prompts import encode

LABELS = {
    "chicken": ["a piece of cooked chicken", "a chunk of chicken meat", "a fried chicken piece"],
    "rice": ["rice grains", "a clump of fried rice", "fried rice"],
    "vegetable": ["green peas", "chopped green onion", "red bell pepper", "carrot pieces", "coriander leaves"],
    "egg": ["scrambled egg"],
    "paneer": ["a cube of paneer cheese", "a white cube of paneer in curry", "a piece of cottage cheese", "a soft white cheese cube"],
    "plate": ["an empty white plate", "a bowl rim", "a table"],
}
TEMPERATURE = 100.0


def main():
    model, _, _ = open_clip.create_model_and_transforms("MobileCLIP2-S2", pretrained="dfndr2b")
    tokenizer = open_clip.get_tokenizer("MobileCLIP2-S2")
    prompts = [
        {"label": label, "vector": [round(float(x), 5) for x in v]}
        for label, texts in LABELS.items()
        for v in encode(model, tokenizer, texts)
    ]
    out = {"temperature": TEMPERATURE, "prompts": prompts}
    (C.OUT / "piece_prompts.json").write_text(json.dumps(out, separators=(",", ":")))
    print(f"{len(prompts)} prompts -> {C.OUT / 'piece_prompts.json'}")


if __name__ == "__main__":
    main()
