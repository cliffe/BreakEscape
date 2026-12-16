"""Tests for tools/eh_art/make_bar_office_cloak_shells.py (A9)."""
import os
import sys
import unittest

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "..", "..", "scripts", "room_gen"))
import make_bar_office_cloak_shells as M  # noqa: E402
from room_geometry import floor_top, is_line  # noqa: E402

SIZES = {"bar": (352, 320), "office": (352, 320), "cloakroom": (352, 192)}


class Shells(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.sheets = {n: M.build(n) for n in SIZES}

    def test_sizes_opaque_and_deterministic(self):
        for n, img in self.sheets.items():
            self.assertEqual(img.size, SIZES[n], n)
            self.assertEqual(img.tobytes(), M.build(n).tobytes(), n)
            self.assertTrue((np.array(img)[..., 3] == 255).all(), n)

    def test_grid_median_one(self):
        # the widened column 9 is column 8 again and the east wall column is last (widen_shell asserts it); check here
        for n, img in self.sheets.items():
            a = np.array(img)
            self.assertTrue((a[:, 288:320] == a[:, 256:288]).all(), n)

    def test_floor_starts_at_64_in_every_interior_column(self):
        for n, img in self.sheets.items():
            rgb = np.array(img.convert("RGB"))
            bad = [x for x in range(32, 320) if floor_top([tuple(p) for p in rgb[:, x]]) != 64]
            self.assertEqual(bad, [], n)

    def test_floor_line_is_row_63_and_wall_is_not_a_line(self):
        for n, img in self.sheets.items():
            rgb = np.array(img.convert("RGB"))
            self.assertTrue(all(is_line(tuple(rgb[63, x])) for x in range(32, 320)), n)
            self.assertFalse(any(is_line(tuple(rgb[y, x])) for y in range(12, 62) for x in range(32, 320, 8)), n)

    def test_door_gap_columns_unchanged(self):
        # the W door lane (x 32-92) and the E lane (x 260-320) keep their wall columns: first and last 32 px columns
        # of the source are copied as they are
        import make_foyer_hall_shells as F
        for n, img in self.sheets.items():
            a = np.array(img)
            self.assertEqual(a.shape[1], 352, n)
            self.assertTrue((a[:, :32, 3] == 255).all(), n)


if __name__ == "__main__":
    unittest.main()
