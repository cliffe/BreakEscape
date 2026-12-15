#!/usr/bin/env python3
"""A7 undercroft shell (21 wide, 672 x 320) by script from the two edit_image halves in tools/eh_art/a7_sources.

  python3 tools/eh_art/make_undercroft_shell.py [--out-dir <dir>]

Sources: under_w_g1.png and under_e_g1.png (the two 320x320 edit_image restyles of the old undercroft halves, seed 1).
The halves disagree (the west one has small bricks and a hatched floor, the east one big blocks), and the old font
straddles their join, so only their frame and side walls are kept as generated. Everything else is scripted, seeded and
deterministic (one random.Random), no resizing:
  1. the two halves are placed side by side (640 px) and widen_shell(., 20) adds the 21st column (672 px), so the
     frame, the west side wall (col 0, hidden under the vestry) and the east side wall (col 20, which the culvert
     shows) are the generated art;
  2. back wall (x 32-639, y 11-64): two 96 px strips of the west half's brick wall (x 48-144 and x 144-240: both start
     at a coping joint and span whole brick periods) alternate along the wall, each with a small seeded tone shift, so
     the bond runs straight across the join and the generated halves' mismatch is gone;
  3. floor (x 32-639, y 65-307): large worn cut flagstones (make_quay_porch_shells.paint_flags with slab sizes and
     a cold dim base for a cellar), damp stains and salt streaks (add_grime without the quay's wet band), a few
     small puddles near the walls, a contact shadow under the back wall and at both side walls;
  4. the font basin (a floor decal, no collision) centred on (320, 200), and the brine channel from it to the east door
     mouth (y about 92), painted as a shallow groove with a pale wet rim, then a few faint ripple dashes round the basin.
No sigils, waves, tide marks, names or numbers: the font is a plain round stone basin (plan line 49).
"""
import argparse
import os
import random
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from make_lodge_shell import widen_shell  # noqa: E402
from make_quay_porch_shells import add_grime, paint_flags  # noqa: E402

ROOT = os.path.join(HERE, "..", "..")
SRC = os.path.join(HERE, "a7_sources")
OUT_DIR = os.path.join(ROOT, "public", "break_escape", "assets", "tiles", "rooms")

WIDTH = 672
FLOOR_X = (32, 640)
FLOOR_Y = (65, 308)                    # row 64 is the wall's base edge; row 308 the frame outline
WALL_Y = (11, 65)                      # coping and bricks, y 11-64
STRIPS = ((48, 144), (144, 240))       # source x ranges of the west half's wall, 96 px each
STONE = (74, 92, 91)                   # the slab base: a step lighter than the wall bricks, cold green-grey
FONT_C = (320, 200)                    # the font basin centre (px); Dagon's tile (10, 6) is (320, 192)
FONT_R = (54, 25)                      # basin radii
DOOR_E_Y = 92                          # the east door mouth centre (y 64-118)


def stitch(w, e):
    """The two 320 px halves side by side (640 x 320 RGBA array)."""
    out = np.zeros((320, 640, 4), np.uint8)
    out[:, :320], out[:, 320:] = w, e
    return out


def paint_back_wall(a, w_src, rng):
    """Replace the back wall x 32-639 with alternating 96 px strips of the west brick wall (coping and bricks, y 11-64),
    each shifted a little in tone so the repeat is not a visible stamp."""
    x = FLOOR_X[0]
    i = 0
    y0, y1 = WALL_Y
    while x < FLOOR_X[1]:
        s0, s1 = STRIPS[i % 2]
        n = min(s1 - s0, FLOOR_X[1] - x)
        strip = w_src[y0:y1, s0:s0 + n, :3].astype(float)
        k = 1 + rng.uniform(-0.05, 0.05)
        strip = strip * k
        # room_geometry.is_line() reads any dark, low-chroma run as the floor line; a lone light brick pixel in rows 40-74
        # splits that run and makes the check report a false floor top. Cap the lower wall's luma under its 100 limit.
        luma = (0.299 * strip[..., 0] + 0.587 * strip[..., 1] + 0.114 * strip[..., 2])[..., None]
        low = np.arange(y0, y1)[:, None, None] >= 38
        strip = np.where(low & (luma > 94), strip * (94 / np.maximum(luma, 1)), strip)
        a[y0:y1, x:x + n, :3] = np.clip(strip, 0, 255).astype(np.uint8)
        a[y0:y1, x:x + n, 3] = 255
        x += n
        i += 1


def shade_edges(a):
    """A soft contact shadow under the back wall (5 rows) and beside both side walls (6 px), on the floor only."""
    x0, x1 = FLOOR_X
    y0, y1 = FLOOR_Y
    for r in range(6):
        k = 0.34 * (1 - r / 6)
        a[y0 + r, x0:x1, :3] = np.clip(a[y0 + r, x0:x1, :3] * (1 - k), 0, 255)
    for c in range(7):
        k = 0.22 * (1 - c / 7)
        a[y0:y1, x0 + c, :3] = np.clip(a[y0:y1, x0 + c, :3] * (1 - k), 0, 255)
        a[y0:y1, x1 - 1 - c, :3] = np.clip(a[y0:y1, x1 - 1 - c, :3] * (1 - k), 0, 255)
    for r in range(5):                                             # the south edge, against the frame outline
        k = 0.2 * (1 - r / 5)
        a[y1 - 1 - r, x0:x1, :3] = np.clip(a[y1 - 1 - r, x0:x1, :3] * (1 - k), 0, 255)


def _ellipse(cx, cy, rx, ry, shape):
    yy, xx = np.mgrid[0:shape[0], 0:shape[1]]
    return ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2


def paint_font(a, rng):
    """The font: a round stone basin seen from above (pale worn rim lit from the top left, dark rim line, deep
    teal-black water with a few paler ripple dashes) and a faint ring of damp round it. A floor decal: nothing here is
    collision, and the plaque and Dagon's sprite sit over it."""
    cx, cy = FONT_C
    rx, ry = FONT_R
    d = _ellipse(cx, cy, rx, ry, a.shape[:2])
    damp = (d > 1.0) & (d <= 1.9)
    a[damp, :3] = np.clip(a[damp, :3].astype(float) * (1 - 0.22 * (1.9 - d[damp]))[:, None], 0, 255).astype(np.uint8)
    rim_out, rim_in, water = d <= 1.0, d <= 0.72, d <= 0.62
    outline = rim_out & ~(d <= 0.94)
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
    lit = ((xx < cx) & (yy < cy))
    for m, col_lit, col_dark in ((rim_out & ~rim_in, (112, 134, 130), (62, 78, 78)),):
        a[m & lit, :3] = col_lit
        a[m & ~lit, :3] = col_dark
    a[outline, :3] = (22, 30, 31)
    inner = (d > 0.62) & (d <= 0.72)
    a[inner, :3] = (30, 40, 41)                                    # the shaded inner lip
    base_dark, base_light = np.array((12, 34, 36)), np.array((22, 58, 58))
    t = ((yy - (cy - ry * 0.62)) / (ry * 1.24)).clip(0, 1)
    for y, x in np.argwhere(water):
        a[y, x, :3] = (base_light * (1 - t[y, x]) + base_dark * t[y, x]).astype(np.uint8)
    for _ in range(26):                                            # paler ripple dashes inside the water
        for _try in range(20):
            x, y, ln = rng.randint(cx - 40, cx + 34), rng.randint(cy - 14, cy + 14), rng.randint(3, 7)
            if water[y, x] and water[y, x + ln - 1]:
                a[y, x:x + ln, :3] = (52, 110, 100) if rng.random() < 0.6 else (34, 82, 76)
                break
    for _ in range(40):                                            # faint dashes of damp on the stone round the rim
        ang = rng.uniform(0, 6.283)
        rr = rng.uniform(1.12, 1.7)
        x, y = int(cx + rx * rr * np.cos(ang)), int(cy + ry * rr * np.sin(ang))
        ln = rng.randint(2, 5)
        if 32 <= x < 630 and 66 <= y < 306:
            a[y, x:x + ln, :3] = np.clip(a[y, x:x + ln, :3].astype(float) * 0.7 + np.array((30, 70, 66)) * 0.3, 0, 255).astype(np.uint8)


def channel_path():
    """Centre line of the brine channel: basin edge to the east door mouth (px), one smooth cubic curve."""
    p0, p1, p2, p3 = (374, 192), (470, 186), (520, 96), (634, DOOR_E_Y)
    pts = []
    for i in range(0, 601):
        t = i / 600
        u = 1 - t
        pts.append((u ** 3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t ** 3 * p3[0],
                    u ** 3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t ** 3 * p3[1]))
    return pts


def paint_channel(a, rng):
    """A shallow brine groove, 7 px wide (dark teal, not black), a pale wet rim on its lit side and a dark undercut,
    ending at the east door mouth. Walkable: pure decal."""
    seen = set()
    pts = channel_path()
    for x, y in pts:
        xi = int(round(x))
        if xi in seen:
            continue
        seen.add(xi)
        yc = int(round(y))
        for dy in range(-5, 5):
            yy = yc + dy
            if not (66 <= yy < 306):
                continue
            if -3 <= dy <= 2:
                t = (dy + 3) / 5
                col = np.array((24, 62, 60)) * (1 - t) + np.array((16, 42, 42)) * t
                a[yy, xi, :3] = col.astype(np.uint8)
            elif dy == -4:
                a[yy, xi, :3] = (98, 122, 118)
            elif dy == 3:
                a[yy, xi, :3] = (30, 42, 43)
            elif dy == -5:
                a[yy, xi, :3] = np.clip(a[yy, xi, :3].astype(float) * 0.85, 0, 255).astype(np.uint8)
    for _ in range(18):                                            # a few pale ripple dashes in the groove
        x, y = pts[rng.randrange(len(pts))]
        xi, yc = int(x), int(round(y))
        a[yc + rng.randint(-1, 1), xi:xi + rng.randint(2, 4), :3] = (60, 120, 108)


def build(seed=20261226):
    rng = random.Random(seed)
    w = np.array(Image.open(os.path.join(SRC, "under_w_g1.png")).convert("RGBA"))
    e = np.array(Image.open(os.path.join(SRC, "under_e_g1.png")).convert("RGBA"))
    wide = np.array(widen_shell(Image.fromarray(stitch(w, e)), 20))
    assert wide.shape == (320, WIDTH, 4)
    wide[:, 640:672] = wide[:, 0:32][:, ::-1]     # the east side wall (col 20, which the culvert shows) mirrors the west one
    paint_back_wall(wide, w, rng)
    paint_flags(wide, rng, FLOOR_X[0], FLOOR_X[1], FLOOR_Y[0], FLOOR_Y[1], base=STONE, course=(26, 36), width=(40, 74), moss_p=0.07)
    # paint_flags writes a 1 px grout line at the top edge of the floor: the contact shadow below covers it
    add_grime(wide, rng, floor_y=(64, 308), x_range=(36, WIDTH - 36), wet_from=10_000, moss=False)
    shade_edges(wide)
    paint_font(wide, rng)
    paint_channel(wide, rng)
    wide[..., 3] = np.where(wide[..., 3] == 0, 0, 255)
    return Image.fromarray(wide)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--out-dir", default=OUT_DIR)
    a = ap.parse_args(argv)
    img = build()
    path = os.path.join(a.out_dir, "room_eh_lodge_undercroft.png")
    img.save(path)
    print(f"wrote {path} {img.size[0]}x{img.size[1]}")


if __name__ == "__main__":
    sys.exit(main())
