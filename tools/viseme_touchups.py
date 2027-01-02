#!/usr/bin/env python3
"""Per-character touch-ups applied to a viseme sheet after the pipeline pastes the lower face.

tools/pixellab_pipeline.py (visemes ... pick talk) calls apply_touchups() on every cell, so a
re-import reproduces them. Two kinds, both kept under tools/pixellab_overrides/<key>/visemes/:

  keep_hair.txt   hex colours (rrggbb or #rrggbb; # comments and blank lines allowed) that only hair uses, optionally
                  with `xlim LO HI`, the only columns a mouth cell may change. In every mouth cell,
                  any pixel outside the face run on its row (scanned out from the mouth until a
                  hair colour) is put back to the rest cell's pixel, so hair beside the jaw never
                  moves when the mouth does (Lorna Easton; owner, CA product trailer, Nov 2026).
  cells/<shape>.png  (shape: a mouth shape, or rest / blink) a whole 128px cell that replaces the pasted one (hand-drawn mouths, e.g. the
                  openings on Adaeze Okafor's small/medium/wide/round cells). Only this folder is read:
                  loose visemes/*.png are reference copies and are ignored. Each cell must match the
                  bust's size and alpha outline (and the rows above the pick's --top), or the pick stops.
  ../bust/<key>_talk_init.png  a corrected talk init (the picked bust with hand-fixed pixels, e.g. the eyes).
                  Every pixel where it differs from the picked bust is copied into every cell except
                  blink (rest, teeth ... wide_open), after the other touch-ups, so the fix shows in the whole
                  sheet. `pick ... bust` installs this file instead of the raw bust (Kofi Mensah's eyes).
  ../recolour.json  a colour swap inside one box, applied last to every cell including blink, and by
                  `pick ... bust` / `pick ... talk` to the talk init and talk sheet (Aaliyah Brooks's lips).
  mirror.txt      marker (any content): the installed sheet faces right but the PixelLab bust faces
                  left, so the pipeline mirrors every picked cell first and then applies the rest;
                  keep_hair.txt and the hand cells are in the mirrored frame.
  NOTE.txt        one line of provenance appended to the sheet's json `source` on a re-pick.

Run directly to apply them to an installed sheet:
    python3 tools/viseme_touchups.py lorna_easton        # rewrites the sheet in place
"""
import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

REPO = Path(__file__).resolve().parent.parent
CHARACTERS_DIR = REPO / "public/break_escape/assets/characters"
OVERRIDES = REPO / "tools/pixellab_overrides"
MOUTH_SHAPES = ("teeth", "round", "small_open", "medium_open", "wide_open")
# rest and blink can be hand cells too (Adaeze's redrawn lips): rest is checked like a mouth cell
# (same head above --top), blink only for size and silhouette (its eyes are closed, so it differs
# from the bust above the mouth rows). Both are applied last, after the mouth cells are checked
# against the bust.
HAND_SHAPES = MOUTH_SHAPES + ("rest", "blink")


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
    if not cols:
        sys.exit(f"viseme touch-ups: no mouth cell differs from rest below row {top}, so the face "
                 "centre for keep_hair.txt cannot be found (is the pick's --top below the mouth?)")
    return int(round((min(cols) + max(cols)) / 2))


HEX = re.compile(r"#?([0-9a-fA-F]{6})")


def parse_keep_hair(path):
    """(hair colours as 6-digit hex, xlim (lo, hi) or None) from keep_hair.txt.
    Colours are `rrggbb` or `#rrggbb`; `xlim LO HI` is optional; blank lines and `# comment` lines
    (or trailing `# comment`) are ignored. Anything else exits naming the file and line."""
    hair, xlim = [], None
    for n, line in enumerate(Path(path).read_text().splitlines(), 1):
        toks = line.split()
        i = 0
        while i < len(toks):
            t = toks[i]
            if HEX.fullmatch(t):
                hair.append(HEX.fullmatch(t).group(1).lower())
            elif t == "xlim":
                try:
                    lo, hi = int(toks[i + 1]), int(toks[i + 2])
                except (IndexError, ValueError):
                    sys.exit(f"{path}:{n}: `xlim` needs two integers (xlim LO HI), got {' '.join(toks[i:i + 3])!r}")
                if not 0 <= lo <= hi:
                    sys.exit(f"{path}:{n}: xlim {lo} {hi}: need 0 <= LO <= HI")
                if xlim:
                    sys.exit(f"{path}:{n}: xlim given twice")
                xlim, i = (lo, hi), i + 2
            elif t.startswith("#"):
                break  # comment to the end of the line
            else:
                sys.exit(f"{path}:{n}: cannot read {t!r}; expected a colour (rrggbb or #rrggbb), "
                         "`xlim LO HI`, or a # comment")
            i += 1
    if not hair:
        sys.exit(f"{path}: no hair colours listed")
    return hair, xlim


def overrides_dir(key):
    return OVERRIDES / key / "visemes"


def wants_mirror(key):
    """True when visemes/mirror.txt exists: the installed sheet faces right but the PixelLab bust
    faces left, so a re-pick must be flipped before the other touch-ups (their columns are in the
    flipped frame)."""
    return (overrides_dir(key) / "mirror.txt").exists()


def mirror_cells(cells, skip=()):
    """Every cell flipped left-right, except the names in skip (cells already in the right frame)."""
    return {k: (v if k in skip else ImageOps.mirror(v.convert("RGBA"))) for k, v in cells.items()}


def hand_cell_shapes(key):
    d = overrides_dir(key) / "cells"
    return [s for s in HAND_SHAPES if (d / f"{s}.png").exists()]


def override_note(key):
    """One-line provenance for the sheet's json `source`, from visemes/NOTE.txt."""
    p = overrides_dir(key) / "NOTE.txt"
    return " ".join(p.read_text().split()) if p.exists() else ""


def _rel(p):
    try:
        return p.relative_to(REPO)
    except ValueError:
        return p


def check_hand_cell(path, cell, rest, top=None, head=True):
    """A hand cell replaces a whole 128px cell, so it must still fit the current bust."""
    if cell.size != rest.size:
        sys.exit(f"{path}: hand cell is {cell.size[0]}x{cell.size[1]}, the bust is {rest.size[0]}x{rest.size[1]}")
    a, r = np.asarray(cell.convert("RGBA")).astype(int), np.asarray(rest.convert("RGBA")).astype(int)
    alpha = int((a[..., 3] != r[..., 3]).sum())
    if alpha:
        sys.exit(f"{path}: {alpha} pixels differ in transparency from the bust's silhouette; "
                 "redraw the hand cell on the current bust")
    if top and head:
        head = int((np.abs(a[:top] - r[:top]).sum(2) > 0).sum())
        if head:
            sys.exit(f"{path}: {head} pixels above row {top} differ from the bust; the hand cell was "
                     "drawn on another bust or head position, redraw it")


def apply_touchups(key, cells, top=None, log=print):
    """cells: {name: RGBA image}, with 'rest'. Returns the touched-up dict (blink is only changed
    by a blink hand cell or recolour.json).
    top: the pick's --top (first row a mouth may change), used to check hand cells and find the
    mouth. Hand cells are read only from visemes/cells/."""
    d = overrides_dir(key)
    raw_rest = cells["rest"]
    if not d.is_dir():  # a key with only a bust patch has no visemes/ folder
        cells = apply_bust_patch(key, cells, raw_rest, log)
        return {name: recolour(key, im) for name, im in cells.items()}
    cells = dict(cells)
    for shape in MOUTH_SHAPES:
        p = d / "cells" / f"{shape}.png"
        if shape in cells and p.exists():
            cell = Image.open(p).convert("RGBA")
            check_hand_cell(_rel(p), cell, cells["rest"], top)
            cells[shape] = cell
            log(f"  {shape:12s} hand cell {_rel(p)}")
    hf = d / "keep_hair.txt"
    if hf.exists():
        hair, xlim = parse_keep_hair(hf)
        shapes = [s for s in MOUTH_SHAPES if s in cells]
        cx = mouth_centre([cells[s] for s in shapes], cells["rest"], top or 28)
        for s in shapes:
            cells[s] = keep_hair(cells[s], cells["rest"], hair, cx, xlim)
    bust = cells["rest"]
    for shape in ("rest", "blink"):
        p = d / "cells" / f"{shape}.png"
        if p.exists():
            cell = Image.open(p).convert("RGBA")
            check_hand_cell(_rel(p), cell, bust, top, head=(shape == "rest"))
            cells[shape] = cell
            log(f"  {shape:12s} hand cell {_rel(p)}")
    cells = apply_bust_patch(key, cells, raw_rest, log)
    return {name: recolour(key, im) for name, im in cells.items()}


def recolour(key, im):
    """im with tools/pixellab_overrides/<key>/recolour.json applied: each `map` colour (rrggbb)
    inside `box` (x0, y0, x1, y1 of one 128px cell) is swapped for its new colour, alpha kept.
    Unchanged if the key has no such file. Safe to apply twice."""
    p = OVERRIDES / key / "recolour.json"
    if not p.exists():
        return im
    spec = json.loads(p.read_text())
    rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
    a = np.asarray(im.convert("RGBA")).copy()
    x0, y0, x1, y1 = spec["box"]
    view = a[y0:y1, x0:x1]
    src = view.copy()
    for old, new in spec["map"].items():
        view[(src[..., :3] == rgb(old)).all(-1) & (src[..., 3] > 0), :3] = rgb(new)
    return Image.fromarray(a)


def bust_patch_path(key):
    return OVERRIDES / key / "bust" / f"{key}_talk_init.png"


def apply_bust_patch(key, cells, raw_rest, log=print):
    """Copy the corrected talk init's hand-fixed pixels into every cell except blink."""
    p = bust_patch_path(key)
    if not p.exists():
        return cells
    fixed = np.asarray(Image.open(p).convert("RGBA")).astype(int)
    raw = np.asarray(raw_rest.convert("RGBA")).astype(int)
    if fixed.shape != raw.shape:
        sys.exit(f"{_rel(p)}: {fixed.shape[1]}x{fixed.shape[0]}, the bust is {raw.shape[1]}x{raw.shape[0]}")
    mask = (np.abs(fixed - raw).sum(2) > 0)
    if not mask.any():
        return cells
    out = dict(cells)
    for name, im in cells.items():
        if name == "blink":
            continue
        a = np.asarray(im.convert("RGBA")).copy()
        a[mask] = fixed[mask]
        out[name] = Image.fromarray(a.astype("uint8"))
    log(f"  bust patch   {int(mask.sum())} px from {_rel(p)} in every cell but blink")
    return out


def main():
    key = sys.argv[1]
    png, meta = CHARACTERS_DIR / f"{key}_visemes.png", CHARACTERS_DIR / f"{key}_visemes.json"
    info = json.loads(meta.read_text())
    sheet = Image.open(png).convert("RGBA")
    n = info["frameSize"]
    cells = {name: sheet.crop((i * n, 0, (i + 1) * n, n)) for i, name in enumerate(info["visemes"])}
    m = re.search(r"from row (\d+) down", info.get("source", ""))
    cells = apply_touchups(key, cells, top=int(m.group(1)) if m else None)
    out = Image.new("RGBA", sheet.size, (0, 0, 0, 0))
    for i, name in enumerate(info["visemes"]):
        out.paste(cells[name], (i * n, 0))
    out.save(png)
    print("wrote", png)


if __name__ == "__main__":
    main()
