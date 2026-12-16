# Meal Survivor art spec

All ten tiles are photo-realistic and **AI-generated on this Mac**. Nothing is uploaded. They use Snack Picker's studio look, so the three games read as a set: a plain white seamless background, light from the upper left, a three-quarter view from slightly above. Food and animals share the same camera, light and background, so they read as one board.

| File | Size | Shown at | Notes |
|------|------|----------|-------|
| `art/items/<id>.webp` × 10 | 360 × 360, transparent | about 50–120 pt | The subject is centred and fills 88% of the square. The tile's cream card shows through. |
| `icons/icon-*.png`, `icons/icon.svg` | 512, 192, 180, SVG | home screen | The taco and the cat side by side on green (`tools/art/icons.py`) |

## How the photos are made

1. **Generate:** [FLUX.1-schnell](https://huggingface.co/black-forest-labs/FLUX.1-schnell) (Apache-2.0, so fine for a public game) runs locally through [mflux](https://github.com/filipstrand/mflux), using the 4-bit build `dhairyashil/FLUX.1-schnell-mflux-4bit` (shared with Snack Picker and Poison Drink, in `~/.venvs/snack-art`). Prompts are in `tools/art/prompts.json`, in one of two shared styles: **studio** (the food) and **animal** (the same studio photo, plus "friendly and happy, whole body in frame, no collar").
2. **Cut out:** Apple Vision's on-device subject lifting (`tools/art/cutout.swift`) removes the background.
3. **Fit:** `tools/art/generate.py` trims, centres and saves WebP with transparency. A `"retouch"` box blurs a mark that looks like lettering.

To redo one image, edit its line in `prompts.json` if needed, then:

```bash
python3 tools/art/generate.py items/taco 7   # 7 is a new seed; try others until it looks right
```

Each image's `"seed"` in `prompts.json` is the one that made the shipped picture. Record the new seed when you keep a redo. Each image takes about a minute on an M4.

Review with the contact sheet (full size on dark and light, plus phone size):

```bash
python3 tools/art/sheet.py /tmp/sheet.png art/items/*.webp
```

After redrawing a picture the game already uses, save it under a new file name (phones can hold the old one in caches; set `"file"` in its `prompts.json` entry and update `js/items.js`), and bump `VERSION` in `sw.js`.

## Rules

- **Unbranded (hard rule):** no text, letters, numbers, logos, brand names or mascots, and no copy of a real product's look. A burger, not a particular chain's burger.
- **Friendly animals, never food:** the cat, goat, dog and cow look happy and alive, with no plates, cutting boards, cutlery or anything else that hints at them being food. Nothing on screen eats anything.
- **Same camera and light** across all ten.
- **Tell-apart at a glance:** each tile is readable at 50 pt.
- **Check every image** at full size and at phone size for halos, lettering and anything that looks like a real brand. Regenerate any that fail.
