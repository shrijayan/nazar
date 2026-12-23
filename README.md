# Nazar

Take a photo of your plate and get the dishes, grams, calories and nutrients. Everything runs on the phone. No cloud calls.

**[See the presentation](https://shrijayan.github.io/nazar/)**

## How it works

1. **Find the food.** FastSAM-S outlines each item on the plate.
2. **Describe it.** MobileCLIP2-S2 (image part) turns each cut-out into 512 numbers.
3. **Name it.** A small layer we trained picks one of 359 dishes. A low score is shown as "Not sure".
4. **Add the numbers.** Portion rules and a nutrition table give grams, calories and nutrients as a range.

You can fix any dish, count or portion. The app remembers your fixes on the phone.

## Run it

Needs Node, [Git LFS](https://git-lfs.com) (the models are stored with it), and Xcode or Android Studio. It uses native modules, so Expo Go does not work.

```bash
git lfs install
git clone https://github.com/shrijayan/nazar.git
cd nazar
npm install
npx expo run:android   # or: npx expo run:ios
```

## Code map

| Path | What it holds |
| --- | --- |
| `src/services/` | The pipeline: intake, grouping, splitting, naming, portions, nutrition |
| `src/config/pipeline.ts` | Every tunable number |
| `src/web/nazar-app.html` | The UI. Run `npm run web:embed` after changing it |
| `src/data/` | Models, dish gallery and nutrition tables |
| `scripts/gallery/` | Builds the dish gallery and trains the dish layer |
| `docs/` | The presentation |

## Add a dish

Put photos in `images/<dish>/`, add the dish to `scripts/gallery/class_map.json`, and copy `src/data/model/image_embedder_cpu.pte` to `scripts/gallery/models/mobileclip2_s2_image.pte`. Then, in `scripts/gallery/`, run `embed.py`, `crops.py`, `tilts.py`, `build.py` and `side_prompts.py`.

The reference photos and their caches are not in this repo, so a rebuild starts from your own photos.

## Data and limits

- Reference photos come from web image search, Food-101, Wikimedia Commons and a few photos of our own plates.
- Accuracy in the presentation is measured on unseen web photos. Real plates with many items are harder.
- Grams and nutrients are estimates, not medical advice.

## Third-party parts

FastSAM, MobileCLIP2, Food-101 and the Indian Nutrient Databank (INDB) keep their own licences. Check them before commercial use. `LICENSE` is the notice from the Expo template this app started from.
