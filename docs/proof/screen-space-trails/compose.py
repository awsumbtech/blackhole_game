#!/usr/bin/env python3
"""Proof only (not part of the game or CI). Builds before/after clips and strips from capture.cjs frames.
usage: compose.py <capDir> <outDir>   (capDir holds before-<obj>-<motion>/ and after-<obj>-<motion>/)
Overlays exist on the proof only: green arrow = which way the object moves ON SCREEN, magenta rings = its recent
on-screen path (hollow, so the trail shows through), cyan line (comets) = the star-to-comet line the ion tail must lie on, label = which build.
"""
import json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

cap, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
SC = [("meteor", "still"), ("meteor", "river"), ("meteor", "curve"),
      ("comet", "still"), ("comet", "river"), ("comet", "curve"), ("comet", "orbit"),
      ("gold", "river"), ("gold", "curve")]
S = 0.6
try:
    FONT = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 15)
except Exception:
    FONT = ImageFont.load_default()

def panel(d, meta, i, label, obj):
    im = Image.open(os.path.join(d, meta[i]["file"])).convert("RGB")
    dr = ImageDraw.Draw(im)
    m = meta[i]
    for k in range(max(0, i - 24), i + 1):
        x, y = meta[k]["sx"], meta[k]["sy"]
        dr.ellipse([x - 6, y - 6, x + 6, y + 6], outline=(255, 0, 255), width=2)
    j = max(0, i - 2)
    vx, vy = m["sx"] - meta[j]["sx"], m["sy"] - meta[j]["sy"]
    n = (vx * vx + vy * vy) ** 0.5
    if n > 1e-3:
        ux, uy = vx / n, vy / n
        x0, y0 = m["sx"], m["sy"]
        x1, y1 = x0 + ux * 150, y0 + uy * 150
        dr.line([x0, y0, x1, y1], fill=(60, 255, 90), width=5)
        dr.polygon([(x1, y1), (x1 - ux * 22 - uy * 12, y1 - uy * 22 + ux * 12), (x1 - ux * 22 + uy * 12, y1 - uy * 22 - ux * 12)], fill=(60, 255, 90))
    if obj != "meteor":
        dr.line([m["hx"], m["hy"], m["sx"], m["sy"]], fill=(0, 255, 255), width=2)
    dr.rectangle([0, 0, im.width, 34], fill=(0, 0, 0))
    dr.text((10, 8), label, fill=(255, 255, 255), font=FONT)
    return im.resize((int(im.width * S), int(im.height * S)), Image.LANCZOS)

for obj, motion in SC:
    name = f"{obj}-{motion}"
    db, da = os.path.join(cap, "before-" + name), os.path.join(cap, "after-" + name)
    mb, ma = json.load(open(db + "/meta.json")), json.load(open(da + "/meta.json"))
    n = min(len(mb), len(ma))
    tmp = os.path.join(out, "_f_" + name)
    os.makedirs(tmp, exist_ok=True)
    frames = []
    for i in range(n):
        a = panel(db, mb, i, f"BEFORE (main v9.16.2) - {name}", obj)
        b = panel(da, ma, i, f"AFTER (this PR) - {name}", obj)
        im = Image.new("RGB", (a.width + b.width + 6, a.height), (255, 255, 255))
        im.paste(a, (0, 0)); im.paste(b, (a.width + 6, 0))
        im.save(os.path.join(tmp, f"{i:03d}.png"))
        frames.append(im)
    # strip: 5 frames, crop 300x300 (device px, before scaling) around the head
    idx = [int(n * k / 6) for k in (1, 2, 3, 4, 5)]
    cw = 420
    strip = Image.new("RGB", (cw * len(idx) + 4 * (len(idx) - 1), cw * 2 + 4), (255, 255, 255))
    for r, (d, meta, lab) in enumerate(((db, mb, "BEFORE"), (da, ma, "AFTER"))):
        for c, i in enumerate(idx):
            p = panel(d, meta, i, f"{lab} f{meta[i]['f']}", obj)
            hx, hy = meta[i]["sx"] * S, meta[i]["sy"] * S
            x0 = int(min(max(hx - cw / 2, 0), max(0, p.width - cw))); y0 = int(min(max(hy - cw / 2, 0), max(0, p.height - cw)))
            strip.paste(p.crop((x0, y0, x0 + cw, y0 + cw)), (c * (cw + 4), r * (cw + 4)))
    strip.save(os.path.join(out, f"{name}-strip.jpg"), quality=84)
    ff = ["ffmpeg", "-y", "-loglevel", "error", "-framerate", "12", "-i", os.path.join(tmp, "%03d.png")]
    subprocess.run(ff + ["-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "26", os.path.join(out, f"{name}.mp4")], check=True)
    subprocess.run(ff + ["-vf", "fps=10,scale=520:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=bayer:bayer_scale=4", os.path.join(out, f"{name}.gif")], check=True)
    for f in os.listdir(tmp): os.remove(os.path.join(tmp, f))
    os.rmdir(tmp)
    print(name, n)
