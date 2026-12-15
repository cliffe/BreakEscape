"""Tests for tools/eh_art/make_undercroft_shell.py and make_undercroft_props.py (A7)."""
import os
import sys
import unittest

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import make_undercroft_shell as M  # noqa: E402
import make_undercroft_props as P  # noqa: E402


class Shell(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.a = M.build()

    def test_sheet_is_672_by_320_opaque_and_deterministic(self):
        self.assertEqual(self.a.size, (672, 320))
        self.assertEqual(self.a.tobytes(), M.build().tobytes())
        self.assertTrue((np.array(self.a)[..., 3] == 255).all())

    def test_no_loose_white_pixels_inside_the_frame(self):
        arr = np.array(self.a.convert("RGB")).astype(int)
        inner = arr[16:-16, 16:-16]
        self.assertFalse(((inner > 240).all(axis=2)).any())

    def test_first_and_last_columns_are_mirror_images(self):
        arr = np.array(self.a)
        self.assertTrue((arr[:, 640:672] == arr[:, 0:32][:, ::-1]).all())

    def test_font_basin_is_darker_than_the_floor_around_it(self):
        arr = np.array(self.a.convert("RGB")).astype(int)
        basin = arr[196:204, 300:340].mean()
        ring = arr[240:250, 300:340].mean()
        self.assertLess(basin, ring)

    def test_lower_wall_never_reads_as_a_light_row(self):
        arr = np.array(self.a.convert("RGB")).astype(int)
        luma = (299 * arr[..., 0] + 587 * arr[..., 1] + 114 * arr[..., 2]) // 1000
        self.assertLess(luma[40:62, 48:624].max(), 100)    # room_geometry.is_line, so the floor line reads cleanly


class Props(unittest.TestCase):
    def test_pillar_is_20_by_52_deterministic_with_no_loose_light_pixels(self):
        a = P.build_pillar()
        self.assertEqual(a.size, (20, 52))
        self.assertEqual(a.tobytes(), P.build_pillar().tobytes())
        al = np.array(a)[..., 3]
        self.assertEqual(int((al[0] > 0).sum()), 20)     # capital and base are full width
        self.assertEqual(int((al[30] > 0).sum()), 16)    # the shaft is narrower
        self.assertTrue((np.array(a.convert("RGB")) < 200).all())


if __name__ == "__main__":
    unittest.main()
