#!/usr/bin/env python3
"""Per-character touch-ups applied to a viseme sheet after the pipeline pastes the lower face.

tools/pixellab_pipeline.py (visemes ... pick talk) calls apply_touchups() on every cell, so a
re-import reproduces them. Two kinds, both kept under tools/pixellab_overrides/<key>/visemes/:

  keep_hair.txt   hex colours (whitespace separated) that only hair uses, optionally
                  followed by `xlim LO HI`, the only columns a mouth cell may change. In every mouth cell,
                  any pixel outside the face run on its row (scanned out from the mouth until a
                  hair colour) is put back to the rest cell's pixel, so hair beside the jaw never
                  moves when the mouth does (Lorna Easton; owner, CA product trailer, Nov 2026).
  <shape>.png     a whole 128px cell that replaces the pasted one (hand-drawn mouths, e.g. the
                  openings on Adaeze Okafor's small/medium/wide/round cells).

Run directly to apply them to an installed sheet:
    python3 tools/viseme_touchups.py lorna_easton        # rewrites the sheet in place
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

REPO = Path(__file__).resolve().parent.parent
CHARACTERS_DIR = REPO / "public/break_escape/assets/characters"
OVERRIDES = REPO / "tools/pixellab_overrides"
MOUTH_SHAPES = ("teeth", "round", "small_open", "medium_open", "wide_open")


def keep_hair(cell, rest, hair_hex, centre, xlim=None):
    """cell with every pixel outside the face run put back to rest's (images, RGBA)."""
    hair = {tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) for h in hair_hex}
    c, r = np.asarray(cell.convert("RGBA")).copy(), np.asarray(rest.convert("RGBA"))
    h, w = r.shape[:2]
    out = c.copy()
    for y in range(h):
        allowed = np.zeros(w, bool)
        if r[y, centre, 3]:
            lo = hi = centre
            while lo > 0 and r[y, lo - 1, 3] and tuple(r[y, lo - 1, :3]) not in hair:
                lo -= 1
            while hi < w - 1 and r[y, hi + 1, 3] and tuple(r[y, hi + 1, :3]) not in hair:
                hi += 1
            allowed[lo:hi + 1] = True
            if xlim:  # never past the jaw outline, whatever the hair colours say
                allowed[:xlim[0]] = allowed[xlim[1] + 1:] = False
        out[y, ~allowed] = r[y, ~allowed]
    return Image.fromarray(out)


def mouth_centre(cells, rest, top=28):
    r = np.asarray(rest.convert("RGBA")).astype(int)
    cols = []
    for c in cells:
        d = (np.abs(np.asarray(c.convert("RGBA")).astype(int) - r).sum(2) > 0)
        d[:top] = False
        xs = np.nonzero(d.any(0))[0]
        if len(xs):
            cols += [xs.min(), xs.max()]
    return int(round((min(cols) + max(cols)) / 2))


def apply_touchups(key, cells):
    """cells: {name: RGBA image}, with 'rest'. Returns the touched-up dict (blink left alone)."""
    d = OVERRIDES / key / "visemes"
    if not d.is_dir():
        return cells
    cells = dict(cells)
    for shape in MOUTH_SHAPES:
        p = d / f"{shape}.png"
        if shape in cells and p.exists():
            cells[shape] = Image.open(p).convert("RGBA")
    hf = d / "keep_hair.txt"
    if hf.exists():
        words = hf.read_text().split()  # hex colours, optionally 'xlim LO HI' (columns kept)
        hair = [w for w in words if len(w) == 6]
        xlim = tuple(int(v) for v in words[words.index("xlim") + 1:words.index("xlim") + 3]) if "xlim" in words else None
        shapes = [s for s in MOUTH_SHAPES if s in cells]
        cx = mouth_centre([cells[s] for s in shapes], cells["rest"])
        for s in shapes:
            cells[s] = keep_hair(cells[s], cells["rest"], hair, cx, xlim)
    return cells


def main():
    key = sys.argv[1]
    png, meta = CHARACTERS_DIR / f"{key}_visemes.png", CHARACTERS_DIR / f"{key}_visemes.json"
    info = json.loads(meta.read_text())
    sheet = Image.open(png).convert("RGBA")
    n = info["frameSize"]
    cells = {name: sheet.crop((i * n, 0, (i + 1) * n, n)) for i, name in enumerate(info["visemes"])}
    cells = apply_touchups(key, cells)
    out = Image.new("RGBA", sheet.size, (0, 0, 0, 0))
    for i, name in enumerate(info["visemes"]):
        out.paste(cells[name], (i * n, 0))
    out.save(png)
    print("wrote", png)


if __name__ == "__main__":
    main()
