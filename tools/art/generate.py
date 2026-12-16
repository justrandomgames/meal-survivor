"""Make Meal Survivor's ten photo tiles on this Mac. Nothing is uploaded.

    python3 tools/art/generate.py                  # every image that's missing
    python3 tools/art/generate.py items/taco       # redo one image with its seed from prompts.json
    python3 tools/art/generate.py items/taco 7     # try seed 7 (keep trying until it looks right, then
                                                   # record the seed in prompts.json)

1. Generate with FLUX.1-schnell (Apache-2.0) through mflux, 4-bit, 4 steps, 768 x 768.
2. Cut out with Apple Vision (tools/art/cutout, compiled from cutout.swift).
3. Trim, centre (the subject fills 88% of the square) and save 360 x 360 WebP with transparency.
   "retouch" boxes (in the 360 px output) are blurred, for marks that look like lettering or a logo.

Adapted from Poison Drink's tools/art/generate.py, with Snack Picker's studio style (white seamless
background, light from the upper left, three-quarter view from slightly above), so the three games
look like a set. Food and animals share the same camera, light and background.

Needs macOS 14+, Pillow, and mflux in ~/.venvs/snack-art (shared with Snack Picker and Poison Drink):
    uv venv ~/.venvs/snack-art --python 3.11 && VIRTUAL_ENV=~/.venvs/snack-art uv pip install mflux
Raw generations go to tools/art/raw/ (not committed). Prompts live in prompts.json.
After redrawing a picture the game already uses, save it under a new name (rename its key here and
update js/items.js), and bump VERSION in sw.js so phones drop their cached copies.
"""
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageFilter

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
MFLUX = os.environ.get("MFLUX", str(Path.home() / ".venvs/snack-art/bin/mflux-generate"))
MODEL = ["--model", "dhairyashil/FLUX.1-schnell-mflux-4bit", "--base-model", "schnell", "--steps", "4"]
CUTOUT = HERE / "cutout"
SIZE = 360
FILL = 0.88


def generate(key, spec, styles, seed):
    raw = HERE / "raw" / f"{key}.png"
    raw.parent.mkdir(parents=True, exist_ok=True)
    raw.unlink(missing_ok=True)  # mflux won't overwrite: it would write name_1.png instead
    prompt = styles[spec["style"]].format(subject=spec["subject"])
    cmd = [MFLUX, *MODEL, "--seed", str(seed), "--prompt", prompt, "--output", str(raw),
           "--width", "768", "--height", "768"]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0 or not raw.exists():
        sys.exit(f"{key}: mflux failed\n{res.stderr[-2000:]}")
    return raw


def cut(raw):
    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp) / "cut.png"
        res = subprocess.run([str(CUTOUT), str(raw), str(out)], capture_output=True, text=True)
        if res.returncode != 0 or not out.exists():
            sys.exit(f"cutout failed for {raw}: {res.stdout.strip()} {res.stderr.strip()}")
        return Image.open(out).convert("RGBA")


def fit(img):
    bbox = img.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    if bbox:
        img = img.crop(bbox)
    scale = min(SIZE * FILL / img.width, SIZE * FILL / img.height)
    img = img.resize((max(1, round(img.width * scale)), max(1, round(img.height * scale))), Image.LANCZOS)
    canvas = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    canvas.alpha_composite(img, ((SIZE - img.width) // 2, (SIZE - img.height) // 2))
    return canvas


def retouch(img, box, pad=10, radius=7):
    """Blur one box ([left, top, right, bottom] in the output picture) into its surroundings,
    with a feathered edge so no rectangle shows."""
    x0, y0, x1, y1 = box
    area = (max(0, x0 - pad), max(0, y0 - pad), min(img.width, x1 + pad), min(img.height, y1 + pad))
    patch = img.crop(area)
    blurred = patch.filter(ImageFilter.GaussianBlur(radius))
    mask = Image.new("L", patch.size, 0)
    mask.paste(255, (x0 - area[0], y0 - area[1], x1 - area[0], y1 - area[1]))
    mask = mask.filter(ImageFilter.GaussianBlur(pad / 2))
    patch.paste(blurred, (0, 0), mask)
    img.paste(patch, area[:2])
    return img


def make(key, spec, styles, seed):
    raw = generate(key, spec, styles, seed)
    img = fit(cut(raw))
    for box in spec.get("retouch", []):
        img = retouch(img, box)
    dst = ROOT / "art" / f"{spec.get('file', key)}.webp"
    dst.parent.mkdir(parents=True, exist_ok=True)
    img.save(dst, "WEBP", quality=80, method=6, exact=False)
    print(f"{key}: seed {seed}, {dst.stat().st_size // 1024} KB", flush=True)


def main():
    if not CUTOUT.exists():
        subprocess.run(["swiftc", "-O", str(HERE / "cutout.swift"), "-o", str(CUTOUT)], check=True)
    specs = json.loads((HERE / "prompts.json").read_text())
    styles = specs.pop("_style")
    if len(sys.argv) > 1:
        key = sys.argv[1]
        seed = int(sys.argv[2]) if len(sys.argv) > 2 else specs[key]["seed"]
        make(key, specs[key], styles, seed)
        return
    for key, spec in specs.items():
        if not (ROOT / "art" / f"{spec.get('file', key)}.webp").exists():
            make(key, spec, styles, spec["seed"])


if __name__ == "__main__":
    main()
