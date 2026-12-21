"""Builds the logos, icons and social card from brand/*.png (the source art; keep it committed).
brand/peak-lettering.png is the "Peak" lettering from 3.badge-trick.png, which 1.ticket.png and 2.badge.png were retyped with.
Needs Pillow: python3 scripts/logo.py"""
from pathlib import Path
from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/assets'
CREAM = (0xFF, 0xF5, 0xE0)
TEAL = (0x03, 0x47, 0x4E)


def keyed(path, box):
    """Crop to the badge and make the cream backdrop transparent (the cream lettering inside shows the page's cream instead: same colour)."""
    im = Image.open(path).convert('RGB').crop(box)
    bg = Image.new('RGB', im.size, im.getpixel((2, 2)))
    r, g, b = ImageChops.difference(im, bg).split()
    a = ImageChops.lighter(ImageChops.lighter(r, g), b).point(lambda v: min(255, v * 4))
    im = im.convert('RGBA')
    im.putalpha(a)
    return im.crop(im.getbbox())


logo = keyed(ROOT / 'brand/2.badge.png', (270, 0, 1270, 910))
trick = keyed(ROOT / 'brand/3.badge-trick.png', (170, 10, 1380, 900))  # the sun's outline starts at y=29: keep it
ticket = keyed(ROOT / 'brand/1.ticket.png', (30, 35, 1915, 675))  # the ticket without its tagline
(OUT / 'ui').mkdir(parents=True, exist_ok=True)
(OUT / 'img').mkdir(parents=True, exist_ok=True)
logo.save(OUT / 'ui/logo.webp', quality=92)
trick.save(OUT / 'ui/logo-trick.webp', quality=92)
ticket.save(OUT / 'ui/logo-ticket.webp', quality=92)


def on_cream(im, size, pad=0.1):
    c = Image.new('RGB', (size, size), CREAM)
    s = size * (1 - 2 * pad) / max(im.size)
    t = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    c.paste(t, ((size - t.width) // 2, (size - t.height) // 2), t)
    return c


for name, size in (('favicon-32', 32), ('apple-touch-icon', 180), ('icon-192', 192), ('icon-512', 512)):
    on_cream(logo, size, 0.04 if size == 32 else 0.1).save(OUT / f'ui/{name}.png', optimize=True)

card = Image.new('RGB', (1200, 630), CREAM)
t = trick.resize((round(trick.width * 570 / trick.height), 570), Image.LANCZOS)  # 30 px of cream above and below
card.paste(t, ((1200 - t.width) // 2, 30), t)
card.save(OUT / 'img/og-image.jpg', quality=88)
