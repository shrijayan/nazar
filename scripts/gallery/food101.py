"""Fetches Food-101 validation photos for international dishes common in India that the
gallery lacks, via the Hugging Face dataset viewer.

Output: food101_images/<class>/*.jpg (git-ignored)
"""
import json
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

API = "https://datasets-server.huggingface.co/rows?dataset=ethz/food101&config=default&split=validation"
OUT = Path(__file__).resolve().parent / "food101_images"
PER_SOURCE = 40
# Food-101 label id(s) -> our class name. Two sources fold into one class where they are one dish to a diner.
WANTED = {"dumplings": [32, 52], "ramen": [81], "sushi": [95], "nachos": [66], "falafel": [36], "pad thai": [70],
          "churros": [23], "cheesecake": [16], "lasagna": [59], "spaghetti": [90, 91], "hot and sour soup": [54],
          "quesadilla": [19], "caesar salad": [11], "mac and cheese": [62], "fish and chips": [38],
          "chocolate cake": [21], "cupcakes": [29], "red velvet cake": [83], "macarons": [63], "bruschetta": [10],
          "greek salad": [48], "hummus": [57], "guacamole": [50], "onion rings": [68], "risotto": [84],
          "ravioli": [82], "miso soup": [65], "sashimi": [86], "bibimbap": [7], "takoyaki": [97], "pho": [75],
          "baklava": [3], "creme brulee": [28], "chocolate mousse": [22], "carrot cake": [14], "panna cotta": [71],
          "french toast": [42], "frozen yogurt": [45], "edamame": [33]}
UA = {"User-Agent": "gallery-builder/0.1"}


def get(url):
    for attempt in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                return r.read()
        except Exception:
            time.sleep(3 * (attempt + 1))
    raise RuntimeError(f"failed: {url[:80]}")


def block_label(block):
    rows = json.loads(get(f"{API}&offset={block * 250}&length=1"))["rows"]
    return block, rows[0]["row"]["label"]


def block_map():
    cache = OUT / "blocks.json"
    if cache.exists():
        return {int(k): v for k, v in json.loads(cache.read_text()).items()}
    with ThreadPoolExecutor(4) as pool:
        blocks = dict((lab, blk) for blk, lab in pool.map(block_label, range(101)))
    OUT.mkdir(exist_ok=True)
    cache.write_text(json.dumps(blocks))
    return blocks


def fetch_class(name, labels, blocks):
    folder = OUT / name
    folder.mkdir(parents=True, exist_ok=True)
    if len(list(folder.glob("*.jpg"))) >= PER_SOURCE * len(labels) * 0.8:
        return
    jobs = []
    for lab in labels:
        for start in range(0, PER_SOURCE, 20):
            rows = json.loads(get(f"{API}&offset={blocks[lab] * 250 + start}&length=20"))["rows"]
            jobs += [(r["row"]["image"]["src"], folder / f"{lab}_{r['row_idx']}.jpg") for r in rows if r["row"]["label"] == lab]
            time.sleep(0.5)
    with ThreadPoolExecutor(8) as pool:
        list(pool.map(lambda j: j[1].exists() or j[1].write_bytes(get(j[0])), jobs))


def main():
    blocks = block_map()
    for name, labels in WANTED.items():
        try:
            fetch_class(name, labels, blocks)
        except Exception as e:
            print(f"skipped {name}: {e}", flush=True)
    for name in WANTED:
        print(name, len(list((OUT / name).glob("*.jpg"))), flush=True)


if __name__ == "__main__":
    sys.exit(main())
