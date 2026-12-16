#!/usr/bin/env python3
"""A8 foyer and hall props, all by script (0 generations).

  python3 tools/eh_art/make_foyer_hall_props.py [--out-dir <dir>]

The four tables and the two coat racks are the old catalogue sprites recoloured to the lodge's dark oak with the A6
recolour_oak (same size and alpha, no resizing): porter desk 110x44, trestle table 96x68 (raffle), long table 100x40,
wide table 116x40 (AV), coat racks 16x36. The portrait is drawn: an oak frame round a dark oil canvas with a faceless,
shadowed sitter (no name plate, no face). Deterministic.
"""
import argparse
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from make_vestry_library_shells import recolour_oak  # noqa: E402

ROOT = os.path.join(HERE, "..", "..")
OBJ = os.path.join(ROOT, "public", "break_escape", "assets", "objects")

RECOLOURS = {
    "eh_lodge_porter_desk": ("lodge_gb_porter_desk1", (110, 44)),
    "eh_lodge_trestle_table": ("lodge_gb_raffle_table1", (96, 68)),
    "eh_lodge_long_table": ("lodge_gb_long_table1", (100, 40)),
    "eh_lodge_wide_table": ("lodge_gb_wide_table1", (116, 40)),
    "eh_lodge_coat_rack": ("lodge_gb_coat1", (16, 36)),
    "eh_lodge_coat_rack_b": ("lodge_gb_coat2", (16, 36)),
}

PORTRAIT_W, PORTRAIT_H = 28, 34
P = {"line": (14, 9, 6), "frame": (74, 50, 32), "lit": (112, 80, 52), "inner": (30, 20, 14), "canvas": (26, 30, 30),
     "canvas2": (36, 42, 40), "coat": (14, 15, 17), "skin": (30, 26, 24)}


def make_portrait():
    """28x34 oil portrait, square to the wall: 3 px oak frame (lit top-left), a murky teal-black canvas, a head-and-
    shoulders sitter in near-black with no features at all. No plate, no text."""
    im = Image.new("RGBA", (PORTRAIT_W, PORTRAIT_H), (0, 0, 0, 0))
    px = im.load()

    def box(x0, y0, x1, y1, col):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                px[x, y] = col + (255,)

    box(0, 0, 27, 33, P["line"])
    box(1, 1, 26, 32, P["frame"])
    box(1, 1, 26, 2, P["lit"])
    box(1, 1, 2, 32, P["lit"])
    box(3, 3, 24, 30, P["inner"])
    box(4, 4, 23, 29, P["canvas"])
    box(4, 4, 23, 13, P["canvas2"])                      # a faint lighter haze behind the head
    box(10, 9, 17, 17, P["skin"])                         # head: a dark oval, no face
    for x, y in ((10, 9), (17, 9), (10, 17), (17, 17)):
        px[x, y] = P["canvas2"] + (255,)
    box(6, 19, 21, 29, P["coat"])                         # shoulders
    box(11, 18, 16, 19, P["skin"])                        # neck
    box(8, 19, 19, 19, P["coat"])
    return im


def plain_porter_desk(img):
    """Remove the raised sign block and the small ledge items the old desk art painted (nothing on the desk may read
    as a note or a device): the ledge pixels are copied over from a plain column (x 36)."""
    im = img.copy()
    px = im.load()
    for x in range(42, 66):                       # the central block (rows 0-17) goes
        for y in range(0, 18):
            px[x, y] = (0, 0, 0, 0)
    for xs in (range(42, 66), range(66, 76), range(6, 16), range(100, 106)):    # ledge items: repaint from x 36
        for x in xs:
            for y in range(12, 18):
                px[x, y] = px[36, y]
    for x in range(42, 66):
        for y in range(12, 18):
            px[x, y] = px[36, y]
    return im


def darken(img, mul):
    """Scale the RGB of every opaque pixel (alpha and size kept): the old table tops recolour pale."""
    a = np.array(img).astype(float)
    a[:, :, :3] = np.clip(a[:, :, :3] * mul, 0, 255)
    return Image.fromarray(a.astype(np.uint8), "RGBA")

OAK = (50, 34, 23)
OAK_LIP1, OAK_LIP2, OAK_EDGE = (98, 68, 46), (76, 52, 35), (112, 80, 52)
CLOTH, CLOTH_HEM, LEG, LEG_LIT, OUTLINE = (56, 26, 28), (36, 16, 18), (58, 40, 28), (84, 58, 40), (20, 13, 9)


def _noise(x, y, seed):
    v = (x * 73856093) ^ (y * 19349663) ^ (seed * 83492791)
    return ((v >> 4) & 15) - 7                             # -7..8, deterministic


def repaint_table(img, seed=1, porter=False):
    """A8 fix M3: repaint a table on its own alpha mask (same size and silhouette): a dark oak top with planks, grain
    and a lit back lip; an edge highlight; a dark oxblood cloth drop with folds and a hem; legs with a lit edge; a
    dithered contact shadow between the legs. Face starts at row h-11 so the table_surfaces foot is unchanged. Mean luma ~38."""
    a = np.array(img)
    h, w = a.shape[:2]
    mask = a[:, :, 3] > 0
    if porter:                                              # fill the cut-out middle between the end posts
        for y in range(10, 14):
            xs = np.where(mask[y])[0]
            mask[y, xs.min():xs.max() + 1] = True
    out = np.zeros_like(a)
    fs = h - 11
    r0 = int(np.where(mask.any(axis=1))[0].min())
    for y in range(h):
        for x in range(w):
            if not mask[y, x]:
                continue
            n = _noise(x, y, seed)
            if porter:
                if y < 29:                                   # bare top (incl. the filled middle)
                    rel = y - r0
                    c = OAK_LIP1 if rel == 0 else OAK_LIP2 if rel == 1 else tuple(v + n // 3 + (2 if (y // 6) % 2 else 0) for v in OAK)
                elif y == 29:
                    c = OAK_EDGE
                elif y <= 40:
                    panel = (x % 22) in (0, 1, 20, 21) or y in (30, 31, 39, 40)
                    c = (30, 20, 14) if panel else tuple(v - 4 + n // 3 for v in (46, 31, 21))
                else:
                    c = (28, 19, 13)
            elif y < fs:
                rel = y - r0
                if rel == 0:
                    c = OAK_LIP1
                elif rel == 1:
                    c = OAK_LIP2
                else:                                          # planks run along x, a seam every 7 rows
                    seam = (y - r0) % 7 == 0
                    c = tuple(max(0, v - (14 if seam else 0) + n // 2) for v in OAK)
            elif y == fs:
                c = OAK_EDGE
            elif y <= fs + 6:                                  # cloth drop + hem
                k = x % 6
                d = -9 if k in (0, 1) else 6 if k == 3 else 0
                c = CLOTH_HEM if y == fs + 6 else tuple(max(0, v + d + n // 4) for v in CLOTH)
            else:                                              # legs
                c = LEG_LIT if x in (2, w - 5) else LEG
            out[y, x] = (*[int(min(255, max(0, v))) for v in c], 255)
    # outline: opaque pixels of the top block that touch transparency (except the lit lip row)
    full = out[:, :, 3] > 0
    for y in range(r0 + 1, h):
        for x in range(w):
            if full[y, x] and (x in (0, w - 1) or not full[y, x - 1] or not full[y, x + 1]) and y < (29 if porter else fs):
                out[y, x, :3] = OUTLINE
    for x in range(w):                                         # front-top edge darkens the line above the highlight
        pass
    # contact shadow under the table between the legs, new pixels only
    sh = h - 2
    for y in range(sh, h):
        for x in range(5, w - 5):
            if out[y, x, 3] == 0 and not porter and (x + y) % 2 == 0:       # dithered: the sprites keep alpha 0 or 255
                out[y, x] = (12, 9, 8, 255)
    return Image.fromarray(out, "RGBA")


def make_exec_desk_bare(src):
    """A8 fix m2: the A6 exec desk with the papers, inkwell and quill painted out, so the foyer gets a bare top.
    Cream papers, the dark inkwell block and the quill are replaced by a windowed median of the desk-top pixels
    around them (the quill, above the top, goes transparent)."""
    a = np.array(src.convert("RGBA")).astype(int)
    h, w = a.shape[:2]
    lum = a[:, :, :3].sum(axis=2) / 3
    bad = np.zeros((h, w), bool)
    bad[10:36, :] |= (lum[10:36, :] > 120) & (a[10:36, :, 3] > 0)
    bad[9:17, 33:42] = True                                   # inkwell
    bad[0:13, 36:47] = True                                   # quill
    bad &= a[:, :, 3] > 0
    opaque = a[:, :, 3] > 0
    interior = np.zeros((h, w), bool)                          # 5x5 all opaque: not an outline pixel
    for y in range(2, h - 2):
        for x in range(2, w - 2):
            interior[y, x] = opaque[y - 2:y + 3, x - 2:x + 3].all()
    grown = bad.copy()                                         # grow 2 px into the interior to take the paper edges
    for _ in range(2):
        g = grown.copy()
        g[1:] |= grown[:-1]; g[:-1] |= grown[1:]; g[:, 1:] |= grown[:, :-1]; g[:, :-1] |= grown[:, 1:]
        grown = g
    zone = np.zeros((h, w), bool)
    zone[12:35, 8:50] = True
    bad |= grown & interior & zone
    ok = (~bad) & (a[:, :, 3] > 0)
    out = a.copy()
    for y, x in zip(*np.where(bad)):
        if y < 10:
            out[y, x, 3] = 0
            continue
        vals = []
        for r in range(1, 9):
            ys, xs = slice(max(10, y - r), min(h, y + r + 1)), slice(max(0, x - r), min(w, x + r + 1))
            m = ok[ys, xs]
            if m.sum() >= 6:
                vals = a[ys, xs][m][:, :3]
                break
        if len(vals):
            out[y, x, :3] = np.median(vals, axis=0)
    return Image.fromarray(out.astype(np.uint8), "RGBA")


def build_all():
    out = {}
    for key, (src, size) in RECOLOURS.items():
        img = recolour_oak(os.path.join(OBJ, src + ".png"))
        assert img.size == size, (key, img.size)
        if key == "eh_lodge_porter_desk":
            img = repaint_table(plain_porter_desk(img), seed=5, porter=True)
        elif key.endswith("_table"):
            img = repaint_table(img, seed=len(key))
        out[key] = img
    out["eh_lodge_exec_desk_bare"] = make_exec_desk_bare(Image.open(os.path.join(OBJ, "eh_lodge_exec_desk.png")))
    out["eh_lodge_portrait"] = make_portrait()
    return out


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--out-dir", default=OBJ)
    a = ap.parse_args(argv)
    for key, img in build_all().items():
        path = os.path.join(a.out_dir, key + ".png")
        img.save(path)
        print("wrote", path, img.size)


if __name__ == "__main__":
    sys.exit(main())
