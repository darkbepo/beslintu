#!/usr/bin/env python3
"""Render a black-and-red wallpaper that crops cleanly to any aspect ratio.

Rendered at 6880x2880 (21:9, native 5K2K ultrawide). Use GNOME 'zoom' mode:
16:9 / 16:10 screens crop the sides, 32:9 screens crop top and bottom. The
eclipse and name sit in the centre box that survives every crop.

All hard edges (ridges, rim lines, eclipse, text) are drawn at SS x size and
downsampled with Lanczos, so they are anti-aliased at native resolution.

Usage: python3 wallpaper.py [output.png] [seed] [text]
"""
import math, random, sys
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageFont

W, H, SS = 6880, 2880, 3
OUT = sys.argv[1] if len(sys.argv) > 1 else "manly-eclipse.png"
rng = random.Random(int(sys.argv[2]) if len(sys.argv) > 2 else 11)
TEXT = sys.argv[3] if len(sys.argv) > 3 else "MANLY MANLISON"
FONT = "/usr/share/fonts/truetype/ubuntu/UbuntuSans[wdth,wght].ttf"

RED = (220, 20, 40)
EMBER = (255, 70, 50)


def aa_mask(draw_fn):
    """Draw on an SS x mask, downsample to native = smooth anti-aliased edges."""
    m = Image.new("L", (W * SS, H * SS))
    draw_fn(ImageDraw.Draw(m), SS)
    return m.resize((W, H), Image.LANCZOS)


def soft(draw_fn, scale=8, blur=20):
    """Draw tiny, blur, upscale: cheap smooth glow with no banding."""
    m = Image.new("L", (W // scale, H // scale))
    draw_fn(ImageDraw.Draw(m), 1 / scale)
    return m.filter(ImageFilter.GaussianBlur(blur)).resize((W, H), Image.BICUBIC)


def glow_add(img, mask, colour, strength=1.0):
    layer = Image.new("RGB", (W, H), colour)
    return ImageChops.add(img, ImageChops.multiply(layer, Image.merge("RGB", [mask.point(lambda v: v * strength)] * 3)))


# 1. Base: pure black at the top, faint blood-red at the horizon
grad = Image.new("RGB", (1, 256))
for y in range(256):
    t = y / 255
    h = math.exp(-((t - .62) / .18) ** 2)
    grad.putpixel((0, y), (int(4 + 26 * h), int(3 + 2 * h), int(5 + 3 * h)))
img = grad.resize((W, H), Image.BICUBIC)

# 2. Stars: few, small, warm white; fade towards the horizon
stars = Image.new("L", (W * 2, H * 2))
d = ImageDraw.Draw(stars)
for _ in range(1100):
    x, y = rng.uniform(0, W * 2), H * 2 * rng.random() ** 1.5 * .6
    r = rng.choice([1.5, 2, 2.5, 3.5, 5])
    b = int(rng.uniform(70, 240) * (1 - y / (H * 2)) ** .6)
    d.ellipse([x - r, y - r, x + r, y + r], fill=b)
stars = stars.resize((W, H), Image.LANCZOS)
img = glow_add(img, stars, (255, 235, 225))

# 3. Red eclipse: wide corona, tight corona, black disc, thin ember rim
CX, CY, R = W / 2, H * .30, H * .105
img = glow_add(img, soft(lambda d, s: d.ellipse([(CX - R * 2.6) * s, (CY - R * 2.6) * s, (CX + R * 2.6) * s, (CY + R * 2.6) * s], fill=110), 8, 30), RED)
img = glow_add(img, soft(lambda d, s: d.ellipse([(CX - R * 1.25) * s, (CY - R * 1.25) * s, (CX + R * 1.25) * s, (CY + R * 1.25) * s], fill=255), 4, 18), EMBER)
disc = aa_mask(lambda d, s: d.ellipse([(CX - R) * s, (CY - R) * s, (CX + R) * s, (CY + R) * s], fill=255))
img.paste((2, 1, 2), mask=disc)
rim = aa_mask(lambda d, s: d.ellipse([(CX - R) * s, (CY - R) * s, (CX + R) * s, (CY + R) * s], outline=255, width=int(5 * s)))
img = glow_add(img, rim.filter(ImageFilter.GaussianBlur(2)), (255, 120, 90))
img = glow_add(img, rim, (255, 200, 180), .8)

# 4. Name: light, widely tracked capitals with a red glow, under the eclipse
size = int(H * .024)
font = ImageFont.truetype(FONT, size * SS)
font.set_variation_by_axes([100, 300])
track = size * SS * .55
widths = [font.getlength(c) for c in TEXT]
total = sum(widths) + track * (len(TEXT) - 1)
ty = H * .485


def draw_text(d, s, font=font):
    x = W * SS / 2 - total / 2
    for c, w in zip(TEXT, widths):
        d.text((x, ty * SS), c, font=font, fill=255, anchor="ls")
        x += w + track


text = aa_mask(draw_text)
img = glow_add(img, text.filter(ImageFilter.GaussianBlur(24)), RED, .45)
img = glow_add(img, text.filter(ImageFilter.GaussianBlur(5)), RED, .25)
img = glow_add(img, text, (150, 110, 110))
# thin red rules either side of the name
gap, lw = size * 1.2, size * 3.2
ly = ty - size * .36
rules = aa_mask(lambda d, s: [d.line([((x0) * s, ly * s), ((x0 + lw) * s, ly * s)], fill=255, width=int(3 * s))
                              for x0 in (W / 2 - total / SS / 2 - gap - lw, W / 2 + total / SS / 2 + gap)])
img = glow_add(img, rules.filter(ImageFilter.GaussianBlur(4)), RED, .35)
img = glow_add(img, rules, (120, 40, 40))


# 5. Ridges, back to front: black silhouettes with red rim light on the crest
def ridge(base, amp, seed, n=3000):
    r = random.Random(seed)
    waves = [(r.uniform(.6, 1.4) * f, r.uniform(0, 6.28), a)
             for f, a in [(1.3, 1), (3.1, .45), (7.7, .18), (17, .06), (41, .015)]]
    return [(W * i / n, base - amp * sum(a * math.sin(f * (i / n) * 2 * math.pi + p) for f, p, a in waves))
            for i in range(n + 1)]


layers = [  # (baseline, amplitude, fill, rim colour, rim strength)
    (.66, .075, (22, 6, 9), RED, .55),
    (.72, .070, (14, 4, 6), RED, .45),
    (.79, .065, (8, 3, 4), EMBER, .35),
    (.86, .055, (4, 2, 3), RED, .28),
    (.93, .040, (1, 1, 1), EMBER, .2),
]
for b, a, col, rcol, rs in layers:
    pts = ridge(H * b, H * a, rng.randrange(1 << 30))
    body = aa_mask(lambda d, s: d.polygon([(x * s, y * s) for x, y in pts] + [(W * s, H * s), (0, H * s)], fill=255))
    # haze behind each ridge so layers separate
    img = glow_add(img, body.filter(ImageFilter.GaussianBlur(40)), (40, 4, 8), .35)
    img.paste(col, mask=body)
    crest = aa_mask(lambda d, s: d.line([(x * s, y * s) for x, y in pts], fill=255, width=int(3 * s)))
    img = glow_add(img, crest.filter(ImageFilter.GaussianBlur(5)), rcol, rs)
    img = glow_add(img, crest, rcol, rs * .9)

# 6. Vignette + dither (stops 8-bit banding in the dark gradients)
vig = soft(lambda d, s: d.ellipse([-W * .15 * s, -H * .25 * s, W * 1.15 * s, H * 1.25 * s], fill=255), 16, 40)
img = ImageChops.multiply(img, Image.merge("RGB", [vig.point(lambda v: 90 + v * 165 // 255)] * 3))
noise = Image.effect_noise((W, H), 40).convert("RGB")
img = Image.blend(img, ImageChops.add(img, noise, scale=1, offset=-128), .035)

img.save(OUT, optimize=False, compress_level=6)
print(OUT, img.size)
