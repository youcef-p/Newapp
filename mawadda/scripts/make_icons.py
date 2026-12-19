#!/usr/bin/env python3
"""Generate launcher icons (two interlocking gold rings on plum) into the Android res folder."""
import sys, pathlib
from PIL import Image, ImageDraw

RES = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "android/app/src/main/res")
PLUM, GOLD = (27, 16, 32, 255), (217, 164, 65, 255)
DENS = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}

def rings(size, bg=None):
    S = size * 4  # supersample for smooth edges
    im = Image.new("RGBA", (S, S), bg or (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    r, w = S * 0.21, S * 0.045          # ring radius / stroke (inside adaptive safe zone)
    cy = S / 2
    for cx in (S / 2 - r * 0.58, S / 2 + r * 0.58):
        d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=GOLD, width=int(w))
    return im.resize((size, size), Image.LANCZOS)

for name, k in DENS.items():
    d = RES / f"mipmap-{name}"
    d.mkdir(parents=True, exist_ok=True)
    fg = rings(int(108 * k))                       # adaptive foreground (108dp)
    fg.save(d / "ic_launcher_foreground.png")
    legacy = rings(int(48 * k), PLUM)              # legacy square icon (48dp)
    legacy.save(d / "ic_launcher.png")
    mask = Image.new("L", legacy.size, 0); ImageDraw.Draw(mask).ellipse([0, 0, legacy.width - 1, legacy.height - 1], fill=255)
    round_ = Image.new("RGBA", legacy.size, (0, 0, 0, 0)); round_.paste(legacy, (0, 0), mask)
    round_.save(d / "ic_launcher_round.png")

(RES / "values" / "ic_launcher_background.xml").write_text(
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#1B1020</color>\n</resources>\n')
ar = RES / "values-ar"; ar.mkdir(exist_ok=True)
(ar / "strings.xml").write_text(
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <string name="app_name">مودة</string>\n'
    '    <string name="title_activity_main">مودة</string>\n</resources>\n', encoding="utf-8")
print("icons + Arabic launcher label written")
