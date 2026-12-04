#!/usr/bin/env python3
"""Black-and-red eclipse wallpaper, v2: float pipeline, real corona, depth.

Differences from wallpaper.py:
  1. All light is mixed in 32-bit float and only quantised once, at the end,
     with per-channel dither: no stepped bands in the dark red glow.
  2. Corona has a soft highlight roll-off (no flat clipped ring) and
     tapered streamers like a real eclipse.
  4. Ridges have valley mist behind them and a red sheen under each crest.
  5. A faint star band crosses the sky, stars vary in colour.
  6. Also writes a lock-screen version with no text.

Usage: python3 wallpaper_v2.py [desktop.png] [lock.png] [seed] [text]
"""
import math, random, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageMath

W, H, SS = 6880, 2880, 3
OUT = sys.argv[1] if len(sys.argv) > 1 else "manly-eclipse-v2.png"
LOCK = sys.argv[2] if len(sys.argv) > 2 else OUT.replace(".png", "-lock.png")
rng = random.Random(int(sys.argv[3]) if len(sys.argv) > 3 else 11)
TEXT = sys.argv[4] if len(sys.argv) > 4 else "MANLY MANLISON"
FONT = "/usr/share/fonts/truetype/ubuntu/UbuntuSans[wdth,wght].ttf"

RED, EMBER, HOT = (220, 20, 40), (255, 70, 50), (255, 150, 110)


def M(fn, **imgs):
    return ImageMath.lambda_eval(fn, **imgs)


def to_f(l_img, size=(W, H), resample=Image.BICUBIC):
    """8-bit mask -> full-size float 0..1 (interpolated in float: no steps)."""
    return l_img.convert("F").resize(size, resample).point(lambda v: v / 255)


def aa(draw_fn):
    """Hard edges drawn at SS x, Lanczos-downsampled: anti-aliased float mask."""
    m = Image.new("L", (W * SS, H * SS))
    draw_fn(ImageDraw.Draw(m), SS)
    return m.resize((W, H), Image.LANCZOS).convert("F").point(lambda v: v / 255)


def soft(draw_fn, scale=8, blur=20):
    """Draw small, blur, upscale in float: smooth glow mask."""
    m = Image.new("L", (W // scale, H // scale))
    draw_fn(ImageDraw.Draw(m), 1 / scale)
    return to_f(m.filter(ImageFilter.GaussianBlur(blur)))


class Canvas:
    def __init__(self, rows):
        self.ch = []
        for i in range(3):
            col = Image.new("F", (1, H))
            for y in range(H):
                col.putpixel((0, y), rows(y / H)[i] / 255)
            self.ch.append(col.resize((W, H), Image.BILINEAR))

    def add(self, m, colour, s=1.0):
        for i, c in enumerate(colour):
            k = c / 255 * s
            if k:
                self.ch[i] = M(lambda a: a["x"] + a["m"] * k, x=self.ch[i], m=m)

    def paint(self, m, colour):
        for i, c in enumerate(colour):
            v = c / 255
            self.ch[i] = M(lambda a: a["x"] * (1 - a["m"]) + a["m"] * v, x=self.ch[i], m=m)

    def mul(self, m):
        self.ch = [M(lambda a: a["x"] * a["m"], x=c, m=m) for c in self.ch]

    def copy(self):
        c = Canvas.__new__(Canvas)
        c.ch = [x.copy() for x in self.ch]
        return c

    def save(self, path, knee=.8):
        out = []
        for c in self.ch:
            # soft highlight roll-off instead of hard clip at 1.0
            d = M(lambda a: a["max"](a["x"] - knee, 0), x=c)
            c = M(lambda a: a["x"] - a["d"] + a["d"] / (1 + a["d"] / (1 - knee)), x=c, d=d)
            # per-channel gaussian dither (~0.75 LSB) before the only quantisation
            n = Image.effect_noise((W, H), 40).convert("F")
            c = M(lambda a: a["x"] * 255 + (a["n"] - 128) * (.75 / 40) + .5, x=c, n=n)
            out.append(c.convert("L"))
        Image.merge("RGB", out).save(path, compress_level=6)
        print(path)


def base_rows(t):
    h = math.exp(-((t - .62) / .18) ** 2)
    return (3 + 26 * h, 2.5 + 2 * h, 4 + 3 * h)


cv = Canvas(base_rows)

# --- 5. Sky: faint dust band + stars in a few colour temperatures -----------
bx0, by0, bx1, by1 = 0, H * .08, W, H * .42          # band runs top-left -> mid-right
cv.add(soft(lambda d, s: d.line([(bx0 * s, by0 * s), (bx1 * s, by1 * s)], fill=255, width=int(H * .16 * s)), 8, 26), (70, 22, 30), .30)
cv.add(soft(lambda d, s: d.line([(bx0 * s, by0 * s), (bx1 * s, by1 * s)], fill=255, width=int(H * .05 * s)), 8, 10), (110, 50, 55), .12)

tints = [(255, 238, 230), (255, 196, 160), (205, 215, 255), (255, 150, 130)]
star_layers = [Image.new("L", (W * 2, H * 2)) for _ in tints]
draws = [ImageDraw.Draw(s) for s in star_layers]
for _ in range(1100):                                   # scattered bright stars
    x, y = rng.uniform(0, W * 2), H * 2 * rng.random() ** 1.5 * .62
    r = rng.choice([1.5, 2, 2.5, 3.5, 5])
    b = int(rng.uniform(70, 240) * (1 - y / (H * 2)) ** .6)
    draws[rng.choices(range(4), [6, 2, 2, 1])[0]].ellipse([x - r, y - r, x + r, y + r], fill=b)
for _ in range(9000):                                   # dense faint stars in the band
    t = rng.random()
    off = rng.gauss(0, H * .045)
    x = (bx0 + (bx1 - bx0) * t) * 2 + off * .3
    y = (by0 + (by1 - by0) * t) * 2 + off * 2
    r = rng.choice([1, 1.3, 1.7])
    draws[rng.choices(range(4), [5, 3, 1, 1])[0]].ellipse([x - r, y - r, x + r, y + r], fill=int(rng.uniform(25, 110)))
for layer, tint in zip(star_layers, tints):
    cv.add(to_f(layer, resample=Image.LANCZOS), tint)
del star_layers, draws

# --- 2. Corona: smooth radial falloff x streamers, then disc + rim -----------
CX, CY, R = W / 2, H * .30, H * .105
Q = 4                                                    # corona drawn at 1/4 scale
streak = Image.new("L", (W // Q, H // Q))
d = ImageDraw.Draw(streak)
for _ in range(170):
    th = rng.uniform(0, 2 * math.pi)
    length = R * (0.35 + 2.2 * rng.random() ** 2.2)
    w0 = R * rng.uniform(.012, .055)
    b = rng.uniform(.35, 1)
    seg = 14
    for k in range(seg):
        t0, t1 = k / seg, (k + 1) / seg
        r0, r1 = R * .97 + length * t0, R * .97 + length * t1
        w_0, w_1 = w0 * (1 - t0 * .85), w0 * (1 - t1 * .85)
        ux, uy = math.cos(th), math.sin(th)
        px, py = -uy, ux
        pts = [(CX + ux * r0 + px * w_0, CY + uy * r0 + py * w_0), (CX + ux * r1 + px * w_1, CY + uy * r1 + py * w_1),
               (CX + ux * r1 - px * w_1, CY + uy * r1 - py * w_1), (CX + ux * r0 - px * w_0, CY + uy * r0 - py * w_0)]
        d.polygon([(x / Q, y / Q) for x, y in pts], fill=int(255 * b * (1 - t0) ** 1.6))
streak_fine = to_f(streak.filter(ImageFilter.GaussianBlur(1.5)))
streak_wide = to_f(streak.filter(ImageFilter.GaussianBlur(9)))

radial = Image.new("F", (W // Q, H // Q))
d = ImageDraw.Draw(radial)
rmax = R * 7
prof = lambda x: .95 * math.exp(-x / .16) + .38 * math.exp(-x / .75) + .14 * math.exp(-x / 2.4)
for i in range(int(rmax / Q), int(R / Q) - 2, -1):     # concentric rings, outside in
    r = i * Q
    x = max(r - R, 0) / R
    edge = (rmax - r) / (rmax - R)                       # 0 at rmax: no visible rim
    v = prof(x) * min(1, edge * 3) ** 2
    d.ellipse([(CX - r) / Q, (CY - r) / Q, (CX + r) / Q, (CY + r) / Q], fill=v)
radial = radial.resize((W, H), Image.BICUBIC)

# body of the corona, textured by the streamers; outer haze stays smooth
glow = M(lambda a: a["r"] * (.55 + .9 * a["sw"]), r=radial, sw=streak_wide)
cv.add(glow, RED, 1.0)
cv.add(M(lambda a: a["r"] * a["r"], r=radial), HOT, .45)          # hot inner ring
cv.add(M(lambda a: a["f"] * (.25 + a["r"]), f=streak_fine, r=radial), EMBER, .55)
del glow, radial, streak_fine, streak_wide

disc = aa(lambda d, s: d.ellipse([(CX - R) * s, (CY - R) * s, (CX + R) * s, (CY + R) * s], fill=255))
cv.paint(disc, (2, 1, 2))
rim_draw = lambda d, s: d.ellipse([(CX - R) * s, (CY - R) * s, (CX + R) * s, (CY + R) * s], outline=255, width=int(5 * s))
rim = aa(rim_draw)
cv.add(soft(lambda d, s: rim_draw(d, s), 2, 2), (255, 120, 90), 1.0)
cv.add(rim, (255, 205, 185), .8)
del disc, rim


# --- 4. Ridges: mist behind, red sheen under the crest, rim light on top ----
def ridge(base, amp, seed, n=3000):
    r = random.Random(seed)
    waves = [(r.uniform(.6, 1.4) * f, r.uniform(0, 6.28), a)
             for f, a in [(1.3, 1), (3.1, .45), (7.7, .18), (17, .06), (41, .015)]]
    return [(W * i / n, base - amp * sum(a * math.sin(f * (i / n) * 2 * math.pi + p) for f, p, a in waves))
            for i in range(n + 1)]


layers = [  # baseline, amplitude, fill, rim colour, rim strength, sheen
    (.66, .075, (20, 5, 8), RED, .55, .55),
    (.72, .070, (13, 4, 6), RED, .45, .45),
    (.79, .065, (8, 3, 4), EMBER, .35, .35),
    (.86, .055, (4, 2, 3), RED, .28, .25),
    (.93, .040, (1, 1, 1), EMBER, .2, .15),
]
for b, a, col, rcol, rs, sheen in layers:
    pts = ridge(H * b, H * a, rng.randrange(1 << 30))
    poly = lambda d, s: d.polygon([(x * s, y * s) for x, y in pts] + [(W * s, H * s), (0, H * s)], fill=255)
    line = lambda w: (lambda d, s: d.line([(x * s, y * s) for x, y in pts], fill=255, width=max(1, int(w * s))))
    cv.add(soft(poly, 8, 9), (48, 5, 10), .40)                       # valley mist above
    body = aa(poly)
    cv.paint(body, col)
    under = soft(line(H * .03), 8, 10)                                # sheen just below crest
    cv.add(M(lambda a: a["u"] * a["b"], u=under, b=body), (70, 8, 14), sheen)
    cv.add(soft(line(3), 4, 1.5), rcol, rs)                           # rim glow
    cv.add(aa(line(3)), rcol, rs * .9)                                # rim line
    del body, under

# --- vignette -----------------------------------------------------------------
vig = soft(lambda d, s: d.ellipse([-W * .15 * s, -H * .25 * s, W * 1.15 * s, H * 1.25 * s], fill=255), 16, 40)
cv.mul(M(lambda a: .35 + .65 * a["v"], v=vig))
del vig

# --- 6. Lock screen: no text ---------------------------------------------------
cv.copy().save(LOCK)

# --- Name, subtle -------------------------------------------------------------
size = int(H * .024)
font = ImageFont.truetype(FONT, size * SS)
font.set_variation_by_axes([100, 300])
track = size * SS * .55
widths = [font.getlength(c) for c in TEXT]
total = sum(widths) + track * (len(TEXT) - 1)
ty = H * .485


def draw_text(d, s):
    x = W * SS / 2 - total / 2
    for c, w in zip(TEXT, widths):
        d.text((x, ty * SS), c, font=font, fill=255, anchor="ls")
        x += w + track


text_l = Image.new("L", (W * SS, H * SS))
draw_text(ImageDraw.Draw(text_l), SS)
text_l = text_l.resize((W, H), Image.LANCZOS)
cv.add(to_f(text_l.resize((W // 4, H // 4), Image.BOX).filter(ImageFilter.GaussianBlur(6))), RED, .45)
cv.add(to_f(text_l.resize((W // 2, H // 2), Image.BOX).filter(ImageFilter.GaussianBlur(2.5))), RED, .25)
cv.add(to_f(text_l, resample=Image.NEAREST), (150, 110, 110))
gap, lw = size * 1.2, size * 3.2
ly = ty - size * .36
rule = lambda d, s: [d.line([(x0 * s, ly * s), ((x0 + lw) * s, ly * s)], fill=255, width=max(1, int(3 * s)))
                     for x0 in (W / 2 - total / SS / 2 - gap - lw, W / 2 + total / SS / 2 + gap)]
cv.add(soft(rule, 2, 2), RED, .35)
cv.add(aa(rule), (120, 40, 40))

cv.save(OUT)
