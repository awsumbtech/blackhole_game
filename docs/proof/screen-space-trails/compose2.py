#!/usr/bin/env python3
"""Proof only (not part of the game or CI). Before/after strips for particles, the wisp trail and near-vs-far comets.
usage: compose2.py <capDir> <outDir>   (capDir holds before-<name>/ and after-<name>/ from capture2.cjs)
Annotated strips get: green arrow = which way the thing moves ON SCREEN, magenta rings = the wisp's recorded trail,
cyan line = hole-to-comet line, a label per row. clean/ strips have none of that.
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont

cap, out = sys.argv[1], sys.argv[2]
os.makedirs(os.path.join(out, "clean"), exist_ok=True)
try:
    FONT = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 15)
except Exception:
    FONT = ImageFont.load_default()

def arrow(dr, x, y, ux, uy, n=110, col=(60, 255, 90)):
    x1, y1 = x + ux * n, y + uy * n
    dr.line([x, y, x1, y1], fill=col, width=4)
    dr.polygon([(x1, y1), (x1 - ux * 18 - uy * 9, y1 - uy * 18 + ux * 9), (x1 - ux * 18 + uy * 9, y1 - uy * 18 - ux * 9)], fill=col)

def strip(name, idx, focus, size, scale, annotate):
    rows = []
    for side, lab in (("before", "BEFORE (main v9.16.2)"), ("after", "AFTER (this PR)")):
        d = os.path.join(cap, f"{side}-{name}")
        meta = json.load(open(d + "/meta.json"))
        cells = []
        for i in idx:
            m = meta[i]
            im = Image.open(os.path.join(d, m["file"])).convert("RGB")
            dr = ImageDraw.Draw(im)
            if annotate:
                if name == "wisp":
                    for (x, y) in m["trail"]:
                        dr.ellipse([x - 7, y - 7, x + 7, y + 7], outline=(255, 0, 255), width=2)
                    prev = meta[max(0, i - 3)]
                    vx, vy = m["wispAt"][0] - prev["wispAt"][0], m["wispAt"][1] - prev["wispAt"][1]
                    n = (vx * vx + vy * vy) ** 0.5 or 1
                    arrow(dr, m["wispAt"][0], m["wispAt"][1], vx / n, vy / n)
                elif name == "particles":
                    px, py = m["pan"]; n = (px * px + py * py) ** 0.5 or 1
                    arrow(dr, m["hx"], m["hy"], -px / n, -py / n, 130)   # sparks left behind move opposite to the pan on screen
                else:
                    for (x, y) in m["heads"]:
                        dr.line([m["hx"], m["hy"], x, y], fill=(0, 255, 255), width=2)
                    for (x, y) in m["heads"]:
                        arrow(dr, x, y, 1, 0, 120)
            cx, cy = focus(m)
            if size:
                x0 = int(min(max(cx - size / 2, 0), im.width - size)); y0 = int(min(max(cy - size / 2, 0), im.height - size))
                im = im.crop((x0, y0, x0 + size, y0 + size))
            im = im.resize((int(im.width * scale), int(im.height * scale)), Image.LANCZOS)
            cells.append(im)
        rows.append((lab, cells))
    w = sum(c.width for c in rows[0][1]) + 4 * (len(idx) - 1)
    h = rows[0][1][0].height
    top = 30 if annotate else 0
    sheet = Image.new("RGB", (w, (h + top) * 2 + 4), (255, 255, 255))
    for r, (lab, cells) in enumerate(rows):
        y = r * (h + top + 4)
        if annotate:
            dr = ImageDraw.Draw(sheet); dr.rectangle([0, y, w, y + top], fill=(0, 0, 0)); dr.text((8, y + 6), f"{lab} - {name}", fill=(255, 255, 255), font=FONT)
        x = 0
        for c in cells:
            sheet.paste(c, (x, y + top)); x += c.width + 4
    path = os.path.join(out, f"{name}-strip.jpg") if annotate else os.path.join(out, "clean", f"{name}-strip.jpg")
    sheet.save(path, quality=86)
    print(path)

for annotate in (True, False):
    strip("particles", (3, 7, 11, 16), lambda m: (m["hx"], m["hy"]), 300, 1.3, annotate)
    strip("wisp", (10, 20, 30, 40), lambda m: m["wispAt"], 300, 1.3, annotate)
    strip("nearfar", (10, 18, 26), lambda m: (m["hx"], m["hy"]), 0, 0.5, annotate)
