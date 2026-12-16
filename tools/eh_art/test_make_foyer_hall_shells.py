"""Tests for tools/eh_art/make_foyer_hall_shells.py and make_foyer_hall_props.py (A8)."""
import os
import sys
import unittest

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "..", "..", "scripts", "room_gen"))
import make_foyer_hall_shells as M  # noqa: E402
import make_foyer_hall_props as P  # noqa: E402
from room_geometry import floor_top, is_line  # noqa: E402


class Shells(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.sheets = {n: M.build(n) for n in ("foyer", "hall")}

    def test_sheets_are_352_by_320_opaque_and_deterministic(self):
        for n, img in self.sheets.items():
            self.assertEqual(img.size, (352, 320), n)
            self.assertEqual(img.tobytes(), M.build(n).tobytes(), n)
            self.assertTrue((np.array(img)[..., 3] == 255).all(), n)

    def test_floor_starts_at_64_in_every_interior_column(self):
        for n, img in self.sheets.items():
            rgb = np.array(img.convert("RGB"))
            bad = [x for x in range(32, 320) if floor_top([tuple(p) for p in rgb[:, x]]) != 64]
            self.assertEqual(bad, [], n)

    def test_the_floor_line_is_row_63_and_the_wall_above_is_not_a_line(self):
        for n, img in self.sheets.items():
            rgb = np.array(img.convert("RGB"))
            self.assertTrue(all(is_line(tuple(rgb[63, x])) for x in range(32, 320)), n)
            self.assertFalse(any(is_line(tuple(rgb[y, x])) for y in range(12, 62) for x in range(32, 320, 8)
                                 if not (n == "hall" and 130 < x < 190)), n)


    def test_hall_runner_is_dimmer_than_the_raw_generation(self):
        raw = np.array(M.Image.open(os.path.join(M.SRC, "hall_g1.png")).convert("RGB")).astype(int)
        out = np.array(self.sheets["hall"].convert("RGB")).astype(int)
        self.assertLess(out[100:300, 150:170, 0].mean(), raw[100:300, 150:170, 0].mean())


class Props(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.props = P.build_all()

    def test_seven_props_with_the_agreed_sizes_and_deterministic_pixels(self):
        sizes = {"eh_lodge_porter_desk": (110, 44), "eh_lodge_trestle_table": (96, 68), "eh_lodge_long_table": (100, 40),
                 "eh_lodge_wide_table": (116, 40), "eh_lodge_coat_rack": (16, 36), "eh_lodge_coat_rack_b": (16, 36),
                 "eh_lodge_portrait": (28, 34), "eh_lodge_exec_desk_bare": (58, 58)}
        self.assertEqual({k: v.size for k, v in self.props.items()}, sizes)
        again = P.build_all()
        for k, v in self.props.items():
            self.assertEqual(v.tobytes(), again[k].tobytes(), k)

    def test_every_prop_has_opaque_pixels_and_only_full_or_zero_alpha(self):
        for k, v in self.props.items():
            al = np.array(v)[..., 3]
            self.assertGreater(int((al > 0).sum()), 50, k)
            self.assertTrue(set(np.unique(al)) <= {0, 255}, k)

    def test_tables_are_dark_like_the_pew_and_the_bare_desk_has_no_paper(self):
        for k in ("eh_lodge_porter_desk", "eh_lodge_trestle_table", "eh_lodge_long_table", "eh_lodge_wide_table"):
            a = np.array(self.props[k])
            self.assertLess(a[a[..., 3] > 0][:, :3].mean(), 45, k)
        a = np.array(self.props["eh_lodge_exec_desk_bare"]).astype(int)
        top = a[10:36, 8:50]
        cream = (top[..., 3] > 0) & (top[..., :3].mean(axis=2) > 150)
        self.assertEqual(int(cream.sum()), 0)

    def test_portrait_has_no_loose_light_pixels(self):
        rgb = np.array(self.props["eh_lodge_portrait"].convert("RGB"))
        al = np.array(self.props["eh_lodge_portrait"])[..., 3] > 0
        self.assertTrue((rgb[al] < 200).all())


if __name__ == "__main__":
    unittest.main()
