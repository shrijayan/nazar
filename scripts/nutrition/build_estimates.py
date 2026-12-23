"""Builds src/data/nutrition_estimates.json: approximate rows for gallery dishes the
INDB sheet has no row for. Values per 100 g are rounded typical figures (USDA
FoodData Central style for fruit, vegetables and international dishes; common
published recipe values for Indian sweets and snacks). They are estimates, kept
apart from the INDB sheet, and the app uses them only when the sheet has
no row for a dish.

Columns: kcal, protein, carb, fat, fibre, sugar per 100 g; serving unit; serving grams.
"""
import json
from pathlib import Path

ROWS = {
    # Indian sweets
    "adhirasam": (390, 4, 62, 14, 1.5, 30, "piece", 40),
    "anarsa": (420, 5, 60, 18, 1.5, 28, "piece", 30),
    "ariselu": (400, 4, 62, 15, 1.5, 30, "piece", 40),
    "balushahi": (440, 4, 55, 23, 1, 30, "piece", 45),
    "bandar laddu": (430, 6, 55, 21, 2, 35, "ladoo", 35),
    "boondi laddu": (430, 7, 56, 20, 2, 38, "ladoo", 40),
    "boondi": (500, 12, 50, 28, 6, 2, "bowl", 30),
    "chhena kheeri": (190, 7, 24, 7, 0, 20, "bowl", 150),
    "dharwad pedha": (400, 9, 58, 15, 0, 50, "piece", 25),
    "double ka meetha": (330, 6, 45, 14, 1, 28, "bowl", 120),
    "falooda": (140, 3.5, 22, 4.5, 0.5, 18, "glass", 300),
    "ghevar": (480, 6, 55, 26, 1, 30, "piece", 80),
    "gavvalu": (420, 4, 62, 17, 1.5, 30, "bowl", 50),
    "imarti": (420, 4, 60, 18, 2, 45, "piece", 40),
    "jalebi": (400, 3, 62, 16, 0.5, 45, "plate", 100),
    "kajjikaya": (450, 6, 55, 23, 3, 28, "piece", 40),
    "kakinada khaja": (450, 4, 58, 22, 1, 35, "piece", 40),
    "khubani ka meetha": (230, 2, 52, 2, 4, 45, "bowl", 120),
    "ledikeni": (330, 6, 50, 12, 0, 42, "piece", 40),
    "lyangcha": (330, 6, 50, 12, 0, 42, "piece", 45),
    "mishti doi": (160, 4.5, 24, 5, 0, 22, "bowl", 100),
    "modak": (300, 4, 48, 10, 3, 25, "piece", 40),
    "mysore pak": (560, 6, 45, 40, 2, 35, "piece", 35),
    "peda": (400, 9, 58, 15, 0, 50, "piece", 25),
    "pithe": (300, 4, 50, 9, 2, 22, "piece", 50),
    "poornalu": (380, 7, 55, 15, 4, 28, "piece", 50),
    "sandesh": (330, 11, 45, 12, 0, 40, "piece", 30),
    "sheer khurma": (210, 6, 26, 9, 1, 20, "bowl", 150),
    "shankarpali": (480, 6, 60, 24, 1.5, 22, "bowl", 50),
    "sohan halwa": (450, 5, 55, 24, 2, 40, "piece", 40),
    "sohan papdi": (520, 6, 58, 30, 1, 42, "piece", 30),
    "sutar feni": (480, 5, 58, 25, 1, 30, "bowl", 50),
    "mysore pak (alt)": None,
    # Indian savoury and mains
    "amritsari kulcha": (300, 7, 42, 11, 3, 2, "piece", 150),
    "chaas": (25, 1.5, 2.5, 1, 0, 2.5, "glass", 250),
    "chilli potato": (230, 3, 30, 11, 3, 6, "plate", 200),
    "daal baati churma": (330, 9, 42, 14, 5, 12, "plate", 300),
    "idiyappam": (130, 2.5, 28, 0.5, 1, 0, "piece", 50),
    "khandvi": (190, 8, 20, 9, 3, 2, "plate", 120),
    "kuzhi paniyaram": (200, 5, 30, 6, 2, 1, "piece", 25),
    "litti chokha": (250, 8, 38, 8, 6, 3, "plate", 250),
    "masala papad": (300, 12, 40, 10, 8, 3, "piece", 40),
    "misal pav": (190, 7, 25, 7, 5, 3, "plate", 350),
    "misi roti": (300, 11, 45, 9, 8, 2, "roti", 60),
    "navratan korma": (160, 4, 12, 11, 2, 6, "bowl", 200),
    "pani puri": (230, 4, 32, 10, 3, 4, "plate", 150),
    "papad": (370, 22, 55, 3, 15, 2, "piece", 15),
    "patrode": (220, 6, 30, 9, 5, 5, "plate", 120),
    "pongal": (150, 4.5, 20, 6, 1.5, 0.5, "bowl", 250),
    "solkadhi": (90, 1, 4, 8, 1, 2.5, "glass", 200),
    "thali": (160, 5, 22, 6, 3, 3, "plate", 600),
    "vada pav": (290, 6, 40, 12, 3, 4, "piece", 150),
    # International
    "bagels": (260, 10, 51, 1.5, 2.5, 5, "piece", 100),
    "baklava": (430, 6, 50, 24, 2, 25, "piece", 40),
    "bibimbap": (140, 6, 20, 4, 2, 3, "bowl", 450),
    "brownie": (440, 5, 55, 23, 2.5, 38, "piece", 60),
    "bruschetta": (200, 5, 25, 9, 2, 3, "piece", 50),
    "caesar salad": (180, 6, 8, 14, 2, 2, "bowl", 200),
    "chicken wings": (290, 24, 4, 20, 0, 2, "plate", 200),
    "chocolate mousse": (300, 5, 25, 21, 2, 22, "bowl", 120),
    "chop suey": (110, 7, 9, 5, 2, 3, "plate", 300),
    "churros": (440, 5, 50, 25, 2, 18, "plate", 100),
    "doughnut": (420, 5, 50, 23, 1.5, 22, "piece", 60),
    "dumplings": (200, 8, 24, 8, 1.5, 2, "plate", 180),
    "edamame": (120, 11, 9, 5, 5, 2, "bowl", 150),
    "falafel": (330, 13, 32, 18, 5, 2, "plate", 150),
    "frozen yogurt": (130, 4, 22, 3, 0, 20, "bowl", 150),
    "garlic bread": (350, 8, 42, 17, 2, 3, "slice", 40),
    "greek salad": (100, 3, 5, 8, 1.5, 3, "bowl", 250),
    "guacamole": (160, 2, 9, 14, 6, 1, "bowl", 100),
    "hot dogs": (250, 10, 22, 14, 1, 4, "piece", 120),
    "hummus": (170, 8, 14, 10, 6, 0.3, "bowl", 100),
    "miso soup": (35, 2.5, 4, 1, 0.5, 1, "bowl", 250),
    "momos": (190, 8, 25, 6, 1.5, 1.5, "plate", 180),
    "muffin": (380, 5, 52, 17, 1.5, 28, "piece", 110),
    "nachos": (340, 9, 35, 19, 4, 2, "plate", 200),
    "onion rings": (410, 4.5, 38, 26, 2.5, 5, "plate", 120),
    "pad thai": (160, 7, 22, 5, 1.5, 6, "plate", 350),
    "pan-fried prawns": (180, 20, 3, 10, 0, 0.5, "plate", 150),
    "panna cotta": (230, 3, 24, 14, 0, 22, "bowl", 120),
    "pho": (60, 4, 8, 1.5, 0.5, 1, "bowl", 600),
    "popcorn": (450, 8, 60, 21, 10, 1, "bowl", 40),
    "quesadilla": (300, 13, 26, 16, 2, 2, "plate", 180),
    "ravioli": (190, 8, 26, 6, 2, 2, "plate", 250),
    "risotto": (160, 4, 22, 6, 1, 1, "plate", 300),
    "sashimi": (140, 22, 0, 5, 0, 0, "plate", 120),
    "sushi": (150, 6, 28, 1.5, 1, 4, "plate", 200),
    "taco": (220, 10, 20, 11, 3, 2, "piece", 100),
    "takoyaki": (190, 7, 22, 8, 1, 2, "plate", 150),
    "thukpa": (70, 4, 10, 1.5, 1, 1, "bowl", 400),
    "tiramisu": (280, 5, 30, 15, 0.5, 22, "piece", 120),
    "toast": (300, 10, 50, 6, 3, 5, "slice", 35),
    "waffle": (290, 7, 37, 13, 1.5, 8, "piece", 75),
    # Fruit (raw)
    "apple": (52, 0.3, 14, 0.2, 2.4, 10, "piece", 180),
    "banana": (89, 1.1, 23, 0.3, 2.6, 12, "piece", 120),
    "grape": (69, 0.7, 18, 0.2, 0.9, 15, "bowl", 150),
    "kiwi": (61, 1.1, 15, 0.5, 3, 9, "piece", 75),
    "lemon": (29, 1.1, 9, 0.3, 2.8, 2.5, "piece", 60),
    "mango": (60, 0.8, 15, 0.4, 1.6, 14, "piece", 200),
    "orange": (47, 0.9, 12, 0.1, 2.4, 9, "piece", 150),
    "pear": (57, 0.4, 15, 0.1, 3.1, 10, "piece", 180),
    "pineapple": (50, 0.5, 13, 0.1, 1.4, 10, "bowl", 165),
    "pomegranate": (83, 1.7, 19, 1.2, 4, 14, "bowl", 150),
    "watermelon": (30, 0.6, 8, 0.2, 0.4, 6, "bowl", 280),
    # Vegetables (raw unless noted)
    "beetroot": (43, 1.6, 10, 0.2, 2.8, 7, "bowl", 100),
    "cabbage": (25, 1.3, 6, 0.1, 2.5, 3, "bowl", 100),
    "canned potatoes": (60, 1.3, 13, 0.2, 2, 0.5, "bowl", 150),
    "capsicum": (26, 1, 6, 0.3, 2, 4, "piece", 120),
    "carrots": (41, 0.9, 10, 0.2, 2.8, 4.7, "bowl", 100),
    "cauliflower": (25, 1.9, 5, 0.3, 2, 1.9, "bowl", 100),
    "chilli pepper": (40, 1.9, 9, 0.4, 1.5, 5, "piece", 10),
    "corn": (96, 3.4, 21, 1.5, 2.4, 4.5, "piece", 150),
    "cucumber": (15, 0.7, 3.6, 0.1, 0.5, 1.7, "bowl", 100),
    "garlic": (149, 6.4, 33, 0.5, 2.1, 1, "piece", 5),
    "ginger": (80, 1.8, 18, 0.8, 2, 1.7, "piece", 10),
    "lettuce": (15, 1.4, 3, 0.2, 1.3, 0.8, "bowl", 50),
    "onion": (40, 1.1, 9, 0.1, 1.7, 4.2, "piece", 110),
    "paprika": (26, 1, 6, 0.3, 2, 4, "piece", 120),
    "peas": (81, 5.4, 14, 0.4, 5.1, 5.7, "bowl", 100),
    "radish": (16, 0.7, 3.4, 0.1, 1.6, 1.9, "bowl", 100),
    "shelled soy bean": (147, 13, 11, 7, 4.2, 0, "bowl", 100),
    "spinach": (23, 2.9, 3.6, 0.4, 2.2, 0.4, "bowl", 100),
    "sweet potatoes": (90, 2, 21, 0.2, 3.3, 6.5, "piece", 150),
    "tomato": (18, 0.9, 3.9, 0.2, 1.2, 2.6, "piece", 120),
    "turnip": (28, 0.9, 6.4, 0.1, 1.8, 3.8, "bowl", 100),
}

# Single pieces the app counts inside a dish (always written, not gallery classes).
# Chicken: USDA FoodData Central, cooked boneless breast. Paneer: IFCT 2017 (L003).
PIECES = {
    "chicken pieces": (165, 31, 0, 3.6, 0, 0, "piece", 15),
    "paneer pieces": (305, 18.9, 2.4, 24.8, 0, 2.4, "piece", 12),
}

ROOT = Path(__file__).resolve().parents[2]
NUTRIENTS = ["kcal", "protein_g", "carb_g", "fat_g", "fibre_g", "free_sugar_g", "sodium_mg",
             "potassium_mg", "calcium_mg", "iron_mg", "zinc_mg", "vit_c_mg", "vit_a_ug", "folate_ug"]


def main() -> None:
    gallery = json.loads((ROOT / "src/data/gallery/gallery.json").read_text())
    missing = [c["name"] for c in gallery["classes"] if c["kind"] == "none"]
    rows = {}
    for name in [*missing, *PIECES]:
        v = ROWS.get(name) or PIECES.get(name)
        if not v:
            continue
        kcal, p, c, f, fib, sug, unit, serving = v
        row = {"code": f"EST:{name}", "dish": f"{name[0].upper()}{name[1:]} (estimate)", "unit": unit,
               "serving_g": float(serving), "serving_kcal": round(kcal * serving / 100)}
        row.update({k: 0.0 for k in NUTRIENTS})
        row.update({"kcal": float(kcal), "protein_g": float(p), "carb_g": float(c), "fat_g": float(f),
                    "fibre_g": float(fib), "free_sugar_g": float(sug)})
        rows[name] = row
    (ROOT / "src/data/nutrition_estimates.json").write_text(json.dumps(rows, indent=1) + "\n")
    print(len([n for n in missing if n in rows]), "of", len(missing), "missing dishes now have estimates")
    print("still none:", [n for n in missing if n not in rows])
    print("piece rows:", [n for n in PIECES if n in rows])


if __name__ == "__main__":
    main()
