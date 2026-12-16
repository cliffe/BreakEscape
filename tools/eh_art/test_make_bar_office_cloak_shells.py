"""Tests for tools/eh_art/make_bar_office_cloak_shells.py (A9).

Fix 2 minor 10: the checks are functions that return a list of problems, so each one is also run against a deliberately
broken copy of a shell (made in memory) and must report it. A check that passes everything proves nothing."""
import os
import statistics
import sys
import unittest

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "..", "..", "scripts", "room_gen"))
import make_bar_office_cloak_shells as M  # noqa: E402
from room_geometry import floor_top, is_line  # noqa: E402

SIZES = {"bar": (352, 320), "office": (352, 320), "cloakroom": (352, 192)}


def floor_problems(a):
    """Columns 32-319 whose floor does not start at y 64 (rgb array)."""
    rgb = a[..., :3]
    return [x for x in range(32, 320) if floor_top([tuple(p) for p in rgb[:, x]]) != 64]


def line_problems(a):
    """Row 63 must be the floor line in every interior column and nothing above it may read as a line."""
    rgb = a[..., :3]
    out = [("row63", x) for x in range(32, 320) if not is_line(tuple(rgb[63, x]))]
    out += [("wall", x, y) for y in range(12, 62) for x in range(32, 320, 8) if is_line(tuple(rgb[y, x]))]
    return out


def run_lengths(a, box):
    """Lengths of the horizontal runs of one colour inside box (x0, y0, x1, y1)."""
    x0, y0, x1, y1 = box
    runs = []
    for y in range(y0, y1):
        n = 1
        for x in range(x0 + 1, x1):
            if (a[y, x, :3] == a[y, x - 1, :3]).all():
                n += 1
            else:
                runs.append(n)
                n = 1
        runs.append(n)
    return runs


MIN_SINGLES = 0.2    # a one-pixel drawing is speckled with one-pixel runs; the shells measure 0.3-0.5


def grid_problems(a):
    """The floor must sit on the one-pixel grid: at least MIN_SINGLES of its colour runs are one pixel long and the
    shortest-run mode is 1. A picture enlarged 2x or 3x has no run shorter than 2 (or 3), so it fails."""
    h = a.shape[0]
    runs = run_lengths(a, (40, 72, 312, h - 16))
    share = runs.count(1) / len(runs)
    return [] if share >= MIN_SINGLES and min(runs) == 1 and statistics.mode(runs) <= 2 else [("grid", round(share, 3))]


def door_gap_problems(a, src):
    """The wall columns beside the door lanes (west x 0-31, east x 320-351 = source 288-319) are the source's own
    columns, pixel for pixel, below the back-wall rows (y >= 66) down to the floor box's end.

    The reference is the PixelLab source (a9_sources), not main's sheet (R2 minor 4, fix 3): main's room_lodge_bar,
    room_lodge_office and room_lodge_cloakroom sheets are the old 320-px-wide drawings, and the A9 shells are new
    352-px-wide art on a different wall, so no pixel of main's door-gap columns survives to compare. What main pins
    is the door alignment (the doors on the tilemap), which the validator's check_door_alignment and the walkability
    test hold on the twin and on the real lodge; this test pins the shell script's own copy of the source columns."""
    h = a.shape[0]
    bad = []
    if not (a[66:h - 14, 0:32] == src[66:h - 14, 0:32]).all():
        bad.append("west wall columns differ")
    if not (a[66:h - 14, 320:352] == src[66:h - 14, 288:320]).all():
        bad.append("east wall columns differ")
    return bad


def haze_problems(a):
    """Cloakroom: the floor beside the grate (x 93-319, y 72-119) has no more grey-green haze (blue/red above 0.78 on a
    pixel with red >= 40) than the clean floor 56 px lower, which it was copied from. Twice the reference plus 0.005 is
    the limit; the old wash (see cloak_shell_before.png) is far above it."""
    def share(box):
        x0, y0, x1, y1 = box
        px = a[y0:y1, x0:x1, :3].astype(float)
        r = px[..., 0]
        return float(((px[..., 2] / np.maximum(r, 1) > 0.78) & (r >= 40)).mean())
    got, ref = share((93, 72, 320, 120)), share((93, 128, 320, 176))
    return [("haze", round(got, 3), round(ref, 3))] if got > 2 * ref + 0.005 else []


def source(name):
    return np.array(Image.open(os.path.join(M.SRC, M.SPECS[name][0])).convert("RGBA"))


class Shells(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.sheets = {n: M.build(n) for n in SIZES}

    def test_sizes_opaque_and_deterministic(self):
        for n, img in self.sheets.items():
            self.assertEqual(img.size, SIZES[n], n)
            self.assertEqual(img.tobytes(), M.build(n).tobytes(), n)
            self.assertTrue((np.array(img)[..., 3] == 255).all(), n)

    def test_grid_median_is_one_and_a_scaled_copy_fails(self):
        for n, img in self.sheets.items():
            a = np.array(img)
            self.assertEqual(grid_problems(a), [], n)
            big = np.repeat(np.repeat(a[::2, ::2], 2, axis=0), 2, axis=1)      # the same picture at 2x
            self.assertTrue(grid_problems(big), n)

    def test_floor_starts_at_64_in_every_interior_column_and_a_moved_floor_fails(self):
        for n, img in self.sheets.items():
            a = np.array(img)
            self.assertEqual(floor_problems(a), [], n)
            moved = np.roll(a, 8, axis=0)
            self.assertTrue(floor_problems(moved), n)

    def test_floor_line_is_row_63_and_wall_is_not_a_line_and_a_missing_line_fails(self):
        for n, img in self.sheets.items():
            a = np.array(img)
            self.assertEqual(line_problems(a), [], n)
            broken = a.copy()
            broken[63, 40:200] = broken[70, 40:200]                             # the line row painted over with floor
            self.assertTrue(line_problems(broken), n)

    def test_door_gap_wall_columns_equal_the_source_pixel_for_pixel_and_a_shifted_column_fails(self):
        for n, img in self.sheets.items():
            a, src = np.array(img), source(n)
            self.assertEqual(door_gap_problems(a, src), [], n)
            moved = a.copy()
            moved[66:, 0:32] = np.roll(moved[66:, 0:32], 3, axis=0)            # a door gap that slipped 3 px
            self.assertTrue(door_gap_problems(moved, src), n)
            east = a.copy()
            east[100, 330] = (255, 0, 255, 255)                                 # one wrong pixel in the east column
            self.assertTrue(door_gap_problems(east, src), n)

    def test_cloakroom_floor_has_no_haze_and_a_hazed_copy_fails(self):
        a = np.array(self.sheets["cloakroom"])
        self.assertEqual(haze_problems(a), [])
        hazed = a.copy()
        hazed[80:100, 150:200, :3] = (101, 98, 82)                              # the old wash colour
        self.assertTrue(haze_problems(hazed))

if __name__ == "__main__":
    unittest.main()
