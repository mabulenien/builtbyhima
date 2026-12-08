"""Packs the 16 rendered frames of each exercise into one 4x4 picture for the watch.
python3 scripts/watch-clips/sheet.py <frames dir> <out dir>"""
import os, sys
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
CELL, CROP = 180, 20
for sex in ("m", "f"):
    os.makedirs(os.path.join(out, sex), exist_ok=True)
    for ex in sorted(os.listdir(os.path.join(src, sex))):
        d = os.path.join(src, sex, ex)
        frames = [os.path.join(d, "%02d.jpg" % i) for i in range(16)]
        if not all(os.path.exists(f) for f in frames):
            print("missing", sex, ex); continue
        sheet = Image.new("RGB", (CELL * 4, CELL * 4))
        for i, f in enumerate(frames):
            im = Image.open(f).convert("RGB")
            w, h = im.size
            im = im.crop((CROP, CROP, w - CROP, h - CROP)).resize((CELL, CELL), Image.LANCZOS)
            sheet.paste(im, ((i % 4) * CELL, (i // 4) * CELL))
        sheet.save(os.path.join(out, sex, ex + ".jpg"), quality=72, optimize=True)
