"""Tests for make_sea_steps_shell.py (A3 R1 hand edits). Run: python3 -m unittest tools/eh_art/test_make_sea_steps_shell.py"""
import os
import sys
import tempfile
import unittest

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import make_sea_steps_shell as M  # noqa: E402

_BUILT = {}


def built():
    if "im" not in _BUILT:
        _BUILT["im"] = M.build()
    return np.array(_BUILT["im"]).astype(int)


def source():
    from make_lodge_shell import widen_shell
    return np.array(widen_shell(Image.open(M.SRC), 10)).astype(int)


class SeaStepsShell(unittest.TestCase):
    def test_size_deterministic_and_the_shipped_sheet_is_this_script_output(self):
        im = M.build()
        self.assertEqual(im.size, (352, 320))
        self.assertEqual(im.tobytes(), M.build().tobytes())
        self.assertEqual(im.tobytes(), Image.open(M.OUT).convert("RGBA").tobytes())

    def test_frame_is_untouched_2_grey_8_white_2_grey(self):
        a, s = built(), source()
        for sl in ((slice(0, 12), slice(None)), (slice(308, 320), slice(None)), (slice(None), slice(0, 12)), (slice(None), slice(340, 352))):
            self.assertTrue((a[sl] == s[sl]).all())
        row = [tuple(a[160, x, :3]) for x in range(12)]
        self.assertEqual([c for c in row if c == (250, 250, 250)].__len__(), 8)

    def test_every_pixel_stays_opaque(self):
        self.assertTrue((built()[..., 3] == 255).all())

    def test_treads_darken_going_down_and_have_a_light_lip_and_a_riser_shadow(self):
        a = built()
        means, lips, risers = [], [], []
        for i in range(M.N_TREADS):
            ty = M.TREAD_Y0 + M.PITCH * i
            means.append(a[ty + 2:ty + 6, 70:150, :3].mean())
            lips.append(a[ty, 70:150, :3].mean() - a[ty + 3, 70:150, :3].mean())
            risers.append(a[ty + 9:ty + 12, 70:150, :3].mean())
        self.assertTrue(all(b < c for c, b in zip(means, means[1:])), means)       # darker each tread
        self.assertGreater(means[0] - means[-1], 0.25 * means[0])                  # a clear gradient, 25 % or more
        self.assertTrue(all(l > 0 for l in lips), lips)                            # the lip is lighter than the tread
        self.assertTrue(all(r < 0.6 * m for r, m in zip(risers, means)), (risers, means))

    def test_moss_on_the_lowest_treads_only(self):
        a = built()

        def green(y0, y1):
            seg = a[y0:y1, 63:160, :3]
            return int(((seg[..., 1] - seg[..., 0] >= 12) & (seg[..., 1] - seg[..., 2] >= 12)).sum())
        top = green(128, 128 + 12 * 4)
        low = green(128 + 12 * 7, 248)
        self.assertGreater(low, 25)
        self.assertGreater(low, 3 * max(top, 1))

    def test_water_is_not_a_checker_and_has_fewer_regular_dashes(self):
        a, s = built(), source()
        water = a[140:240, 220:310, :3].sum(axis=2)
        # a two-tone checker flips value on most neighbours; the new base changes on a small share only
        flips = (water[:, 1:] != water[:, :-1]).mean()
        s_water = s[140:240, 220:310, :3].sum(axis=2)
        self.assertLess(flips, (s_water[:, 1:] != s_water[:, :-1]).mean())
        def dashes(img):    # light blue pixels well inside the water (the old dashes are (55, 89, 109))
            seg = img[140:285, 178:312, :3]
            return int(((seg[..., 2] >= 80) & (seg[..., 2] - seg[..., 0] >= 35)).sum())
        self.assertLess(dashes(a), 0.7 * dashes(s))
        self.assertGreater(dashes(a), 0.25 * dashes(s))      # about half remain

    def test_water_gets_darker_away_from_the_stone(self):
        a = built()
        near = a[200:230, 168:176, :3].mean()
        far = a[200:230, 250:290, :3].mean()
        self.assertLess(far, near * 0.8)

    def test_wet_edge_line_and_undercut(self):
        a = built()
        edge = a[128, 200:300, :3].mean(axis=0)        # first water row under the north bank
        under = a[130, 200:300, :3].mean(axis=0)
        self.assertGreater(edge[2], under[2] + 25)

    def test_strip_under_the_landing_is_water_not_a_seam(self):
        a = built()
        strip = a[293:295, 170:205, :3]
        self.assertLess(strip.max(), 100)
        self.assertGreater(strip[..., 2].mean(), strip[..., 0].mean() + 8)     # blue-tinted like the water

    def test_layout_is_unchanged_walls_landing_and_water_edge(self):
        a, s = built(), source()
        # stone/water classification (blue-dominant dark pixels) must match the source at the water box edge
        def is_water(img):
            return (img[..., 2] - img[..., 0] >= 10) & (img[..., 0] < 70)
        for y in (130, 200, 240, 280, 292):
            for x in (166, 167, 207, 208, 300, 319):
                if (x <= 207 and 248 <= y <= 291):
                    continue
                self.assertEqual(is_water(a)[y, x], is_water(s)[y, x], (x, y))
        # the east wall columns, back wall base and bottom wall are not recoloured beyond the vignette (< 25 %)
        self.assertLess(np.abs(a[300:308, 12:340, :3] - s[300:308, 12:340, :3]).max(), 60)

    def test_missing_source_fails_loudly(self):
        with tempfile.TemporaryDirectory() as d:
            with self.assertRaises(FileNotFoundError):
                M.build(os.path.join(d, "nope.png"))


class TorchCut(unittest.TestCase):
    def test_the_short_torch_bottom_row_is_closed_in_every_frame(self):
        import make_flame4 as F
        im = F.base_sprite("gen2_c2.png", True, 23)
        y = im.height - 1
        for x in range(im.width):
            p = im.getpixel((x, y))
            if p[3]:
                self.assertEqual(p, F.CUT_OUTLINE)
        sheet = Image.open(os.path.join(F.OUT, "torch-eh_lodge_wall_short_flame4.png")).convert("RGBA")
        for k in range(4):
            for x in range(im.width):
                if im.getpixel((x, y))[3]:
                    self.assertEqual(sheet.getpixel((k * im.width + x, y)), F.CUT_OUTLINE, (k, x))


if __name__ == "__main__":
    unittest.main()
