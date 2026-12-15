"""Tests for tools/eh_art/make_vestry_library_shells.py (A6 shells)."""
import os
import sys
import tempfile
import unittest

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "..", "..", "scripts", "room_gen"))
import make_vestry_library_shells as M  # noqa: E402
from room_geometry import floor_top, FLOOR_TOP  # noqa: E402


class Shells(unittest.TestCase):
    def test_both_sheets_are_352_by_320_and_deterministic(self):
        for name, seed in (("vestry", 20261221), ("library", 20261222)):
            a, b = M.build(name, seed), M.build(name, seed)
            self.assertEqual(a.size, (352, 320))
            self.assertEqual(a.tobytes(), b.tobytes())

    def test_widen_at_inserts_a_copy_and_moves_the_rest(self):
        img = Image.new("RGBA", (320, 8))
        for x in range(320):
            img.putpixel((x, 0), (x % 256, x // 256, 7, 255))
        out = M.widen_at(img, 240, 208)
        self.assertEqual(out.size, (352, 8))
        self.assertEqual(out.getpixel((10, 0)), img.getpixel((10, 0)))
        for i in range(32):
            self.assertEqual(out.getpixel((240 + i, 0)), img.getpixel((208 + i, 0)))
            self.assertEqual(out.getpixel((272 + i, 0)), img.getpixel((240 + i, 0)))

    def test_the_vestry_back_wall_measures_64_in_every_interior_column(self):
        sheet = M.build("vestry", 20261221)
        tops = []
        for col in range(1, 10):
            x = col * 32 + 16
            column = [sheet.getpixel((x, y)) for y in range(96)]
            tops.append(floor_top(column))    # None: a column the measure leaves out (as check_room_walls does)
        measured = [t for t in tops if t is not None]
        self.assertGreaterEqual(len(measured), 5)
        self.assertEqual(set(measured), {FLOOR_TOP})

    def test_catalogue_desk_keeps_size_and_alpha_and_is_dark_oak(self):
        src = Image.open(M.CATALOGUE_SRC).convert("RGBA")
        out = M.catalogue_desk()
        self.assertEqual(out.size, src.size)
        self.assertEqual(out.size, (50, 41))
        self.assertEqual(list(src.getchannel("A").getdata()), list(out.getchannel("A").getdata()))
        px = [p for p in out.getdata() if p[3] > 0]
        self.assertLess(max(sum(p[:3]) for p in px), 3 * 190)
        self.assertTrue(all(p[0] >= p[2] for p in px))    # brown, never blue

    def test_main_writes_both_files(self):
        with tempfile.TemporaryDirectory() as d:
            M.main(["--out-dir", d])
            for n in ("vestry", "library"):
                with Image.open(os.path.join(d, f"room_eh_lodge_{n}.png")) as im:
                    self.assertEqual(im.size, (352, 320))


if __name__ == "__main__":
    unittest.main()
