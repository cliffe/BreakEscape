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

    def test_vestry_floor_is_one_plank_surface_to_every_wall_base(self):
        sheet = np.array(M.build("vestry", 20261221))
        x0, x1 = M.FLOOR_X
        y0, y1 = M.FLOOR_Y
        floor = sheet[y0:y1, x0:x1, :3].astype(int)
        # no stone flags left: the old rim was cool grey (blue >= red), planks are always warm (red > blue by 14+)
        outside = np.ones(floor.shape[:2], bool)
        rx0, ry0, rx1, ry1 = M.RUNNER
        outside[ry0 - y0:ry1 - y0, rx0 - x0:rx1 - x0] = False
        warm = (floor[:, :, 0] - floor[:, :, 2]) >= 12
        self.assertTrue(warm[outside].all(), "a cool grey pixel is left on the vestry floor")
        # the floor is dark oak and no longer a blotchy patch: lum varies by seam and grain, never by region
        lum = (299 * floor[:, :, 0] + 587 * floor[:, :, 1] + 114 * floor[:, :, 2]) // 1000
        mean = float(lum[outside].mean())
        for edge in (lum[:, 5:12], lum[:, -12:-5], lum[-14:-6, :], lum[6:14, :]):    # no lighter or darker rim
            self.assertLess(abs(float(edge.mean()) - mean), 14)
        # the runner is untouched
        old = np.array(Image.open(os.path.join(M.SRC, "vestry_g1.png")).convert("RGBA"))
        self.assertEqual(sheet[ry0:ry1, rx0:rx1].tolist(), old[ry0:ry1, rx0:rx1].tolist())

    def test_vestry_back_wall_is_brown_not_red(self):
        sheet = np.array(M.build("vestry", 20261221)).astype(int)
        wall = sheet[14:60, 40:280, :3]
        mean = wall.reshape(-1, 3).mean(0)
        self.assertGreater(mean[0], mean[1])
        self.assertLess(mean[0] / mean[1], 1.75)       # the red generation measured about 1.9
        self.assertLess(mean[0], 100)

    def test_pew_is_a_top_down_bench_with_its_back_rest_on_the_south(self):
        pew = M.make_pew()
        self.assertEqual(pew.size, (45, 28))
        self.assertEqual(pew.tobytes(), M.make_pew().tobytes())
        a = np.array(pew).astype(int)
        self.assertTrue((a[:25, :, 3] == 255).all(), "the body is opaque")
        lum = (299 * a[:, :, 0] + 587 * a[:, :, 1] + 114 * a[:, :, 2]) // 1000
        self.assertLess(lum[a[:, :, 3] > 0].max(), 110)        # dark oak
        self.assertTrue((a[:, :, 0] >= a[:, :, 2]).all())      # brown, never blue
        # seat on top, back rest below: the seat band is lighter than the back rest face under it
        self.assertGreater(lum[5:10, 6:39].mean(), lum[16:23, 6:39].mean())

    def test_writing_desk_is_dark_oak_with_the_old_footprint(self):
        src = Image.open(M.WRITING_SRC).convert("RGBA")
        out = M.writing_desk()
        self.assertEqual(out.size, src.size)
        self.assertEqual(out.size, (44, 28))
        self.assertEqual(list(src.getchannel("A").getdata()), list(out.getchannel("A").getdata()))
        px = [p for p in out.getdata() if p[3] > 0]
        self.assertLess(max(sum(p[:3]) for p in px), 3 * 190)

    def test_main_writes_both_files(self):
        with tempfile.TemporaryDirectory() as d:
            M.main(["--out-dir", d])
            for n in ("vestry", "library"):
                with Image.open(os.path.join(d, f"room_eh_lodge_{n}.png")) as im:
                    self.assertEqual(im.size, (352, 320))


if __name__ == "__main__":
    unittest.main()
