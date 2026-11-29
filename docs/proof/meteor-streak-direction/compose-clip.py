# Proof only: overlays a fading trail and travel arrows on the captured screenshots (never in the game).
# python3 compose-clip.py <framesRoot> <A|B> <outPrefix>   (expects <root>/before<A|B> and <root>/after<A|B>)
import json, math, sys, os
from PIL import Image, ImageDraw, ImageFont
root, mode, outp = sys.argv[1:4]
CROP = (0, 440, 780, 1340); SCALE = 0.62
def font(sz):
    for f in ("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"):
        if os.path.exists(f): return ImageFont.truetype(f, sz)
    return ImageFont.load_default()
F, FS = font(15), font(13)
def deg(a): return (math.degrees(a) + 360) % 360
def ang(dx, dy): return deg(math.atan2(dy, dx))
def arrow(d, x, y, a, L, col, w=4):
    ex, ey = x + math.cos(math.radians(a)) * L, y + math.sin(math.radians(a)) * L
    d.line([(x, y), (ex, ey)], fill=col, width=w)
    for s in (150, -150):
        hx, hy = ex + math.cos(math.radians(a + s)) * 14, ey + math.sin(math.radians(a + s)) * 14
        d.line([(ex, ey), (hx, hy)], fill=col, width=w)
def panel(variant, i, meta):
    m = meta[i]; im = Image.open(f"{root}/{variant}{mode}/{m['file']}").convert("RGB").crop(CROP)
    im = im.resize((int(im.width * SCALE), int(im.height * SCALE)), Image.LANCZOS)
    d = ImageDraw.Draw(im, "RGBA")
    tx = lambda p: ((p['sx'] - CROP[0]) * SCALE, (p['sy'] - CROP[1]) * SCALE)
    for k in range(max(0, i - 24), i):                      # fading trail of past positions
        x, y = tx(meta[k]); a = int(30 + 200 * (k - (i - 24)) / 24)
        d.ellipse([x - 2, y - 2, x + 2, y + 2], fill=(255, 90, 200, a))
    x, y = tx(m); j = max(0, i - 6)
    sdx, sdy = m['sx'] - meta[j]['sx'], m['sy'] - meta[j]['sy']
    wdx, wdy = m['wx'] - meta[j]['wx'], m['wy'] - meta[j]['wy']
    scr = ang(sdx, sdy) if (sdx or sdy) else None; wor = ang(wdx, wdy) if (wdx or wdy) else None
    if scr is not None: arrow(d, x, y, scr, 80, (255, 220, 40, 255))             # yellow: where it moves on screen
    if wor is not None and mode == "B": arrow(d, x, y, wor, 80, (80, 220, 255, 255), 3)  # cyan: where it moves in the world
    st = m['streak']; stdeg = deg(st) if st is not None else None
    want = (scr + 180) % 360 if scr is not None else None
    lines = [("main 533ef4d" if variant == "before" else "this PR (v9.16.3)", (255, 255, 255))]
    if stdeg is not None: lines.append((f"streak points {stdeg:.0f} deg", (255, 190, 110)))
    if scr is not None: lines.append((f"moving {scr:.0f} deg on screen -> tail should point {want:.0f}", (255, 220, 40)))
    if mode == "B" and wor is not None: lines.append((f"moving {wor:.0f} deg in the world", (80, 220, 255)))
    bar = Image.new("RGB", (im.width, 20 * 4 + 8), (11, 14, 23)); bd = ImageDraw.Draw(bar)
    for n, (t, c) in enumerate(lines): bd.text((6, 4 + 20 * n), t, font=F if n == 0 else FS, fill=c)
    out = Image.new("RGB", (im.width, im.height + bar.height)); out.paste(im, (0, 0)); out.paste(bar, (0, im.height))
    return out
meta = {v: json.load(open(f"{root}/{v}{mode}/meta.json")) for v in ("before", "after")}
n = min(len(meta['before']), len(meta['after']))
title = {"A": "Camera held still (screen motion = world motion). Yellow arrow = travel direction; magenta dots = past positions",
         "B": "As in play: the river carries the player and camera. Yellow = on-screen travel, cyan = world travel"}[mode]
def sheet(i):
    a, b = panel("before", i, meta['before']), panel("after", i, meta['after'])
    W = a.width + b.width + 30; H = a.height + 62
    im = Image.new("RGB", (W, H), (11, 14, 23)); d = ImageDraw.Draw(im)
    d.text((10, 8), title, font=F, fill=(238, 242, 255)); d.text((10, 30), f"frame {i * 10} of 600 (a real-time second is about 60 frames)", font=FS, fill=(160, 170, 210))
    im.paste(a, (10, 52)); im.paste(b, (a.width + 20, 52)); return im
os.makedirs(f"{outp}_frames", exist_ok=True)
for i in range(n): sheet(i).save(f"{outp}_frames/s{i:03d}.png")
picks = [round(k * (n - 1) / 5) for k in range(6)]
imgs = [sheet(k).resize((sheet(k).width // 2, sheet(k).height // 2), Image.LANCZOS) for k in picks]
sw, sh = imgs[0].size; cols = 2; rows = 3
strip = Image.new("RGB", (cols * sw, rows * sh), (11, 14, 23))
for k, im in enumerate(imgs): strip.paste(im, ((k % cols) * sw, (k // cols) * sh))
strip.save(f"{outp}-strip.png", optimize=True)
print(n, "frames", strip.size)
