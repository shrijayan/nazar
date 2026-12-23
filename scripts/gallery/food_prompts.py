"""Builds the food / not-food text vectors the phone uses to drop non-food regions.

MobileCLIP 2 maps text and images into the same space, so a region's image vector can be
compared with these descriptions without any extra model on the phone. Output is a few
kilobytes: src/data/gallery/food_filter.json.
"""
import json

import numpy as np
import open_clip
import torch

import config as C

FOOD = [
    "a photo of food", "a close-up photo of a dish of food", "a bowl of curry", "a bowl of dal",
    "a plate of rice", "a mound of cooked rice", "a piece of flatbread", "fried snacks",
    "a bowl of noodles", "a plate of pasta", "a cup of tea", "a glass of a drink",
    "a bowl of chutney", "a bowl of yogurt", "sliced vegetables", "a boiled egg", "a sweet dessert",
    "a small steel bowl of sambar", "a small steel bowl of chutney", "a steel bowl of raita",
    "a steel bowl of dal", "a steel bowl of rice", "a bowl of hummus", "a piece of bread",
]
NOT_FOOD = [
    "a photo of a wooden table", "a photo of a tablecloth", "a photo of a placemat",
    "a photo of a wall", "a photo of a kitchen counter", "a photo of an empty plate",
    "the empty rim of a plate", "a photo of a plant pot", "a photo of a jar",
    "a photo of a person's hand", "a photo of a fork and spoon", "a photo of chopsticks",
    "a photo of a banana leaf", "a photo of a napkin", "a photo of a stone floor",
    "a glass of water", "a clear empty drinking glass", "a steel water tumbler", "a plastic water bottle",
]


def main():
    model, _, _ = open_clip.create_model_and_transforms("MobileCLIP2-S2", pretrained="dfndr2b")
    tokenizer = open_clip.get_tokenizer("MobileCLIP2-S2")
    with torch.no_grad():
        vecs = model.encode_text(tokenizer(FOOD + NOT_FOOD)).float().numpy()
    vecs /= np.linalg.norm(vecs, axis=1, keepdims=True)
    out = {
        "model": "mobileclip2_s2",
        "temperature": float(model.logit_scale.exp().item()),
        "food": len(FOOD),
        "prompts": FOOD + NOT_FOOD,
        "vectors": np.round(vecs, 5).tolist(),
    }
    (C.OUT / "food_filter.json").write_text(json.dumps(out))
    print(f"{len(FOOD)} food + {len(NOT_FOOD)} not-food prompts, temperature {out['temperature']:.1f}")


if __name__ == "__main__":
    main()
