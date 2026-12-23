"""Moves the Food-101 photos fetched by food101.py into the cache pipeline.

Copies food101_images/<class>/*.jpg into IMAGES/<class>/ and registers each class in
class_map.json, with the nutrition codes from append_classes.NUTRITION (kind 'none'
where the table has no row). Then run embed.py, crops.py, tilts.py, build.py and
side_prompts.py as usual, so these dishes survive every rebuild and get tilted views.
"""
import json
import shutil

import config as C
from append_classes import NUTRITION, SOURCES

SOURCE = SOURCES[0]
from food101 import WANTED


def main():
    cmap = json.loads(C.CLASS_MAP.read_text())
    table = {r["code"]: r["dish"] for r in json.loads((C.ROOT.parents[1] / "src" / "data" / "indb.json").read_text())}
    for name in WANTED:
        files = sorted((SOURCE / name).glob("*.jpg"))
        if not files:
            print(f"no photos for {name}")
            continue
        dest = C.IMAGES / name
        dest.mkdir(parents=True, exist_ok=True)
        for f in files:
            if not (dest / f"f101-{f.name}").exists():
                shutil.copy(f, dest / f"f101-{f.name}")
        if name not in cmap:
            kind, code = NUTRITION.get(name, ("none", None))
            cmap[name] = {"kind": kind, "code": code, "dish": table.get(code)}
        print(f"{name}: {len(files)} photos")
    C.CLASS_MAP.write_text(json.dumps(cmap, indent=2, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main()
