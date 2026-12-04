"""Generate PWA icons (pitch-green tile, lime ball mark). Run: python3 scripts/make-icons.py"""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "public" / "icons"
OUT.mkdir(parents=True, exist_ok=True)
INK, PITCH, LINE, LIME = (7, 13, 10), (15, 61, 39), (29, 107, 67), (198, 255, 61)


def icon(size: int, maskable: bool = False) -> Image.Image:
    s = size * 4  # supersample
    img = Image.new("RGB", (s, s), INK if maskable else PITCH)
    d = ImageDraw.Draw(img)
    pad = 0 if maskable else 0
    d.rectangle([pad, pad, s - pad, s - pad], fill=PITCH)
    for i in range(0, s, s // 8):  # stripes
        if (i // (s // 8)) % 2 == 0:
            d.rectangle([0, i, s, i + s // 16], fill=(17, 68, 43))
    safe = 0.2 if maskable else 0.12
    c, r = s / 2, s * (0.5 - safe) * 0.62
    d.ellipse([c - r * 1.55, c - r * 1.55, c + r * 1.55, c + r * 1.55], outline=LINE, width=s // 48)
    d.ellipse([c - r, c - r, c + r, c + r], fill=LIME)
    # "P" cut-out
    w = s // 22
    d.rectangle([c - r * 0.35, c - r * 0.55, c - r * 0.35 + w * 1.6, c + r * 0.6], fill=INK)
    d.pieslice([c - r * 0.45, c - r * 0.55, c + r * 0.45, c + r * 0.25], 270, 90, fill=INK)
    d.pieslice([c - r * 0.2, c - r * 0.32, c + r * 0.2, c + r * 0.02], 270, 90, fill=LIME)
    return img.resize((size, size), Image.LANCZOS)


for size in (192, 512):
    icon(size).save(OUT / f"icon-{size}.png")
    icon(size, maskable=True).save(OUT / f"maskable-{size}.png")
icon(180).save(OUT / "apple-touch-icon.png")
icon(32).save(OUT.parent / "favicon.png")
print("icons written to", OUT)
