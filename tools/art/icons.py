"""App icons from the tile art: icons/icon-512.png, icon-192.png, apple-touch-icon.png (180)
and icon.svg (a rounded square with the 256 px picture embedded, so it matches the PNGs).
A taco and a cat side by side, apart (nothing should hint at the animals being food), on the green bar's green.

Usage: python3 tools/art/icons.py   (adapted from Poison Drink's tools/art/icons.py)
"""
import base64
import io
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent.parent
OUT = ROOT / "icons"


def piece(name, height):
    img = Image.open(ROOT / f"art/items/{name}.webp").convert("RGBA")
    img = img.crop(img.getchannel("A").getbbox())
    scale = height / img.height
    return img.resize((round(img.width * scale), round(img.height * scale)), Image.LANCZOS)


def icon(size: int, rounded: bool) -> Image.Image:
    bg = Image.new("RGBA", (size, size))
    d = ImageDraw.Draw(bg)
    for y in range(size):  # the green bar's green, darker at the bottom
        t = y / (size - 1)
        d.line([(0, y), (size, y)], fill=(int(64 - 40 * t), int(206 - 90 * t), int(104 - 60 * t), 255))
    glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse([size * 0.1, size * 0.08, size * 0.9, size * 0.8], fill=(255, 250, 225, 120))
    bg.alpha_composite(glow.filter(ImageFilter.GaussianBlur(size * 0.09)))
    shadow = lambda im: Image.merge("RGBA", (*Image.new("RGB", im.size, (10, 40, 20)).split(), im.getchannel("A").point(lambda a: a * 0.45)))
    cat = piece("cat", int(size * 0.6))
    taco = piece("taco-crunchy", int(size * 0.3))
    if taco.width > size * 0.46:
        taco = taco.resize((int(size * 0.46), int(taco.height * size * 0.46 / taco.width)), Image.LANCZOS)
    base = int(size * 0.84)
    for im, x in [(taco, int(size * 0.05)), (cat, int(size * 0.95) - cat.width)]:
        sh = shadow(im).filter(ImageFilter.GaussianBlur(size * 0.015))
        bg.alpha_composite(sh, (x + int(size * 0.01), base - im.height + int(size * 0.02)))
        bg.alpha_composite(im, (x, base - im.height))
    if rounded:
        mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * 0.22), fill=255)
        bg.putalpha(mask)
    return bg


def main():
    OUT.mkdir(exist_ok=True)
    big = icon(1024, rounded=False)  # iOS and Android round the corners themselves
    for name, px in [("icon-512.png", 512), ("icon-192.png", 192), ("apple-touch-icon.png", 180)]:
        big.resize((px, px), Image.LANCZOS).convert("RGB").save(OUT / name, optimize=True)
    buf = io.BytesIO()
    icon(256, rounded=True).save(buf, "PNG", optimize=True)
    data = base64.b64encode(buf.getvalue()).decode()
    (OUT / "icon.svg").write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 256 256">'
        f'<image width="256" height="256" href="data:image/png;base64,{data}"/></svg>\n'
    )
    print("icons written")


if __name__ == "__main__":
    main()
