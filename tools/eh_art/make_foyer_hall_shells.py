#!/usr/bin/env python3
"""A8 foyer and hall shells by script, from the edit_image outputs (320x320) in tools/eh_art/a8_sources.

  python3 tools/eh_art/make_foyer_hall_shells.py [--out-dir <dir>]

Seeded, no resizing, so a run always gives the same files. Both sheets end 352 x 320 (widen_shell, 10 -> 11).
Foyer (foyer_g1.png): the chequer floor (slate and cream stone) and dark oak walls are kept as generated; the floor
  is pulled a little darker and cooler so the room reads as night, wall frame and back wall untouched.
Hall (hall_g1.png): the generated boards are bright orange for a night room, so the floor is darkened and warmed to
  match the library, and the red runner is faded. The leaded sea-green window in the back wall is kept (it is the
  visible source for the hall's green light at (5.0, 1.9)).
"""
import argparse
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from make_lodge_shell import widen_shell  # noqa: E402

ROOT = os.path.join(HERE, "..", "..")
SRC = os.path.join(HERE, "a8_sources")
OUT_DIR = os.path.join(ROOT, "public", "break_escape", "assets", "tiles", "rooms")

FLOOR = (32, 65, 288, 308)       # x0, y0, x1, y1 of the walkable floor in the 320 source (wall bases to wall bases)
RUNNER = (136, 64, 184, 304)     # the hall's aisle runner in the 320 source


def _scale(a, box, mul):
    x0, y0, x1, y1 = box
    out = a.copy()
    reg = out[y0:y1, x0:x1, :3].astype(float) * np.array(mul, float)
    out[y0:y1, x0:x1, :3] = np.clip(reg, 0, 255).astype(np.uint8)
    return out


BACK_WALL = (32, 12, 288, 62)    # x0, y0, x1, y1 of the back wall face in the 320 source (the floor line rows 62-63 stay)
MIN_CHROMA = 40                  # room_geometry.LINE_CHROMA is 36: a dark wall must read warm, never as the floor line


def warm_back_wall(a):
    """The generated panelling is dark and nearly neutral, so room_geometry.is_line() takes the whole wall for the floor
    line and the wall check reads 47/55/58 instead of 64 (the A6 vestry problem). Every dark, low-chroma pixel of the
    back wall face gets its red pushed up to a warm oak brown (chroma >= 40, luma stays under 70). The window glass
    (already saturated) and the lit cap rows are untouched."""
    x0, y0, x1, y1 = BACK_WALL
    out = a.copy()
    reg = out[y0:y1, x0:x1, :3].astype(int)
    luma = (299 * reg[:, :, 0] + 587 * reg[:, :, 1] + 114 * reg[:, :, 2]) // 1000
    chroma = reg.max(2) - reg.min(2)
    bad = (luma < 100) & (chroma < MIN_CHROMA)
    b = reg[:, :, 2]
    reg[:, :, 0] = np.where(bad, np.minimum(255, np.maximum(reg[:, :, 0], b + MIN_CHROMA + 2)), reg[:, :, 0])
    reg[:, :, 1] = np.where(bad, np.maximum(reg[:, :, 1], b + 14), reg[:, :, 1])
    out[y0:y1, x0:x1, :3] = reg.astype(np.uint8)
    return out


def floor_edge(a):
    """Row 63 is made a dark, near-neutral line and row 64 a lit floor lip, so room_geometry.floor_top() reads 64
    in every interior column: the floor line must be a line, and the first floor row must be neither a line nor a
    repeat of the wall colour. Dark plank seams below the lip that read as a second line are warmed."""
    import sys
    sys.path.insert(0, os.path.join(ROOT, "scripts", "room_gen"))
    from room_geometry import is_line, luma
    out = a.copy()
    for x in range(32, out.shape[1] - 32):
        out[63, x, :3] = (52, 40, 34)
        px = out[64, x, :3].astype(float) * 1.45 + 10
        px = np.minimum(255, px)
        lum = luma(tuple(int(v) for v in px))
        if lum < 106:
            px = np.minimum(255, px * (106.0 / max(lum, 1)))
        out[64, x, :3] = px.astype(np.uint8)
        for y in range(65, 75):
            if is_line(tuple(int(v) for v in out[y, x, :3])) and out[y, x, 0] > out[y, x, 2] + 8:
                out[y, x, 0] = min(255, int(out[y, x, 0]) + 14)
    return out


def grade_foyer(a):
    """Darker, cooler floor for night. Only the floor rect changes."""
    return _scale(a, FLOOR, (0.78, 0.80, 0.86))


def grade_hall(a):
    """Library-matched night boards: darker and warmer-brown; the runner is faded to a dull dark red."""
    out = _scale(a, FLOOR, (0.60, 0.56, 0.52))
    x0, y0, x1, y1 = RUNNER
    run = out[y0:y1, x0:x1, :3].astype(float)
    red = (run[:, :, 0] > run[:, :, 1] * 1.6)           # the runner's red pixels only, gold edges and boards stay
    run[red] *= np.array((0.78, 0.8, 0.8))
    out[y0:y1, x0:x1, :3] = np.clip(run, 0, 255).astype(np.uint8)
    return out


def build(name):
    img = Image.open(os.path.join(SRC, name + "_g1.png")).convert("RGBA")
    assert img.size == (320, 320), img.size
    a = np.array(img)
    a = grade_foyer(a) if name == "foyer" else grade_hall(a)
    a = warm_back_wall(a)
    a = floor_edge(a)
    out = widen_shell(Image.fromarray(a, "RGBA"), 10)
    assert out.size == (352, 320)
    return out


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--out-dir", default=OUT_DIR)
    a = ap.parse_args(argv)
    for name in ("foyer", "hall"):
        out = build(name)
        path = os.path.join(a.out_dir, f"room_eh_lodge_{name}.png")
        out.save(path)
        print("wrote", path, out.size)


if __name__ == "__main__":
    sys.exit(main())
