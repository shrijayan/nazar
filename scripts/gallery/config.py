"""Settings shared by the offline gallery scripts.

GALLERY_MODEL picks the image embedder; every cache is kept per model so switching
never mixes vectors from two models.
"""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent
IMAGES = ROOT.parents[1] / "images"
MODEL_KEY = os.environ.get("GALLERY_MODEL", "mobileclip2_s2")
# (exported .pte, input side, mean, std, cache suffix)
PROFILES = {
    "clip_b32": ("clip_image_xnnpack_int8.pte", 224,
                 (0.48145466, 0.4578275, 0.40821073), (0.26862954, 0.26130258, 0.27577711), ""),
    "mobileclip2_s2": ("mobileclip2_s2_image.pte", 256, (0.0, 0.0, 0.0), (1.0, 1.0, 1.0), "_mc2"),
    "siglip2_b16": ("siglip2_b16_image.pte", 224, (0.5, 0.5, 0.5), (0.5, 0.5, 0.5), "_sg2"),
}
_pte, INPUT_SIZE, MEAN, STD, _suffix = PROFILES[MODEL_KEY]
MODEL = ROOT / "models" / _pte
CLASS_MAP = ROOT / "class_map.json"
CACHE = ROOT / f"cache{_suffix}"
OUT = ROOT.parents[1] / "src" / "data" / "gallery" if MODEL_KEY == os.environ.get("GALLERY_SHIP", "mobileclip2_s2") else ROOT / f"out{_suffix}"

SEED = 7
CANDIDATES_PER_CLASS = 150
HELDOUT_PER_CLASS = int(os.environ.get("HELDOUT_PER_CLASS", "20"))
EXEMPLARS_PER_CLASS = 24
# Candidates whose similarity to their own class mean is in the lowest share are
# treated as mislabelled or off-topic (recipe cards, packaging, collages).
OUTLIER_SHARE = 0.10
# Two exemplars closer than this are near-duplicates; keep one.
DUPLICATE_SIMILARITY = 0.95
TOP_K = 3

IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
# Mirrors the phone: expo-image-manipulator shrinks to 768 on the long side,
# then the model's preprocessor stretches to INPUT_SIZE with linear interpolation.
WORK_SIZE = 768

# Crop-style views. On the phone each region is a tight cut-out of one item, so the
# gallery also needs close-ups, not only whole-plate photos.
CROP_CACHE = ROOT / f"cache_crops{_suffix}"
CROP_SOURCES_PER_CLASS = 32
# (share of the shorter side, how many) per source photo; the first is centred.
CROP_VIEWS = ((0.6, 1), (0.45, 2), (0.3, 1))
HELDOUT_CROP_VIEWS = ((0.5, 1), (0.35, 1))
CROP_EXEMPLARS_PER_CLASS = 24

# Whole-plate labels: they describe a combination, so the phone never gives one to a single item.
PLATE_CLASSES = {"thali", "rajma chawal", "chole bhature", "makki di roti sarson da saag", "daal baati churma",
                 "litti chokha", "puri bhaji", "pav bhaji", "misal pav", "vada pav", "aloo puri"}
