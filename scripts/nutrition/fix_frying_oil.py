"""Corrects nutrition rows that count all of a recipe's frying oil as eaten.

About a fifth of the table lists fried foods at 70-90 g fat per 100 g (a poori at
738 kcal/100 g, dum aloo at 682), which is close to pure oil. Food keeps only part of
its frying oil, so fat is capped at a realistic absorbed level for the dish type and
energy is reduced by 9 kcal per gram of fat removed. Real fats (dressings, butter,
tempering) are left alone. Re-running is safe: capped rows are already under the cap.

Usage: python3 scripts/nutrition/fix_frying_oil.py
"""
import json
from pathlib import Path

TABLE = Path(__file__).resolve().parents[2] / "src" / "data" / "indb.json"
REAL_FATS = ["mayonnaise", "dressing", "baghar", "tadka", "butter", "ghee", "oil", "brittle", "chikki"]
FRIED = ["poori", "puri", "vada", "pakora", "pakoda", "kachori", "samosa", "bhatura", "cutlet", "tikki",
         "mathri", "namak para", "muthia", "murukku", "fritter", "kebab", "kabab", "chips", "papdi",
         "gujia", "gunjia", "jalebi", "malpua", "mal pua", "balushahi", "patties", "cheela", "chilla", "toast"]
SWEETS = ["halwa", "ladoo", "burfi", "pak", "katli", "peda", "gulab jamun"]
CAPS = {"fried": 25.0, "sweet": 30.0, "other": 15.0}


def kind(name):
    if any(k in name for k in FRIED):
        return "fried"
    if any(k in name for k in SWEETS):
        return "sweet"
    return "other"


def main():
    rows = json.loads(TABLE.read_text())
    changed = []
    for r in rows:
        name = r["dish"].lower()
        fat = r.get("fat_g")
        if fat is None or any(k in name for k in REAL_FATS):
            continue
        cap = CAPS[kind(name)]
        if fat <= cap:
            continue
        removed = fat - cap
        before = r["kcal"]
        r["fat_g"] = round(cap, 2)
        r["kcal"] = round(max(0.0, r["kcal"] - 9 * removed), 2)
        if r.get("serving_g"):
            r["serving_kcal"] = round(r["serving_g"] * r["kcal"] / 100)
        changed.append((r["dish"], before, r["kcal"]))
    TABLE.write_text(json.dumps(rows, separators=(",", ":")))
    print(f"{len(changed)} rows corrected")
    for dish, before, after in sorted(changed, key=lambda c: c[1] - c[2], reverse=True)[:15]:
        print(f"  {before:6.0f} -> {after:4.0f} kcal/100 g  {dish[:55]}")


if __name__ == "__main__":
    main()
