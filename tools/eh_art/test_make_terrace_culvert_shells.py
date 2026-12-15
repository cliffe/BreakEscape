import hashlib
import os
import sys
import unittest

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import make_terrace_culvert_shells as M  # noqa: E402


def build():
    ld = lambda n: Image.open(os.path.join(M.SRC, n)).convert("RGBA")
    porch = np.array(Image.open(M.PORCH).convert("RGBA")) if os.path.exists(M.PORCH) else None
    return M.build_terrace(ld("terrace_g1.png"), porch), M.build_culvert(ld("culvert_g1.png"))


class TerraceCulvertShellTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.terrace, cls.culvert = build()

    def test_sizes_are_eleven_tiles_wide(self):
        self.assertEqual(self.terrace.size, (352, 320))
        self.assertEqual(self.culvert.size, (352, 320))

    def test_deterministic(self):
        t2, c2 = build()
        for a, b in ((self.terrace, t2), (self.culvert, c2)):
            self.assertEqual(hashlib.sha1(a.tobytes()).hexdigest(), hashlib.sha1(b.tobytes()).hexdigest())

    def test_fully_opaque(self):
        for img in (self.terrace, self.culvert):
            self.assertTrue((np.array(img)[:, :, 3] == 255).all())

    def test_the_culvert_water_is_dark_in_the_middle_and_lighter_at_the_edges(self):
        a = np.array(self.culvert)[:, :, :3].astype(int)
        for x in range(40, 316, 12):
            cy = int(round(M.cy_at(x)))
            if M.CROSS_X[0] - 8 <= x < M.CROSS_X[1] + 8:
                continue                                           # the stones and ripples sit here
            centre = a[cy - 2:cy + 3, x - 4:x + 5].sum(-1).mean()
            edge = a[cy + M.CHAN_HW - 2:cy + M.CHAN_HW, x - 4:x + 5].sum(-1).mean()
            self.assertLess(centre, 170, x)
            self.assertGreater(edge, centre, x)

    def test_the_culvert_channel_has_at_most_two_gentle_bends(self):
        ys = [M.cy_at(x) for x in range(32, 320)]
        self.assertLessEqual(max(ys) - min(ys), 8.0)
        self.assertLessEqual(max(abs(b - a) for a, b in zip(ys, ys[1:])), 0.3)

    def test_the_culvert_has_stepping_stones_on_the_walk_from_the_south_door(self):
        a = np.array(self.culvert)[:, :, :3].astype(int)
        # the walk from the S door (48, 300) to the grille (205, 64) crosses the channel centre line here
        t = (300 - M.cy_at(137)) / (300 - 64)
        walk_x = 48 + (205 - 48) * t
        self.assertTrue(M.CROSS_X[0] < walk_x < M.CROSS_X[1])
        for sx, so in M.STONES:
            cy = int(round(M.cy_at(sx) + so))
            self.assertGreater(a[cy, sx].sum(), 190)               # a lit stone, not dark water
        self.assertGreaterEqual(len(M.STONES), 2)

    def test_the_culvert_lip_is_cut_away_at_the_crossing(self):
        a = np.array(self.culvert)[:, :, :3].astype(int)
        x_in, x_out = (M.CROSS_X[0] + M.CROSS_X[1]) // 2, 200
        y_lip = int(round(M.cy_at(x_out))) - M.CHAN_HW - 2
        self.assertGreater(a[y_lip, x_out].sum(), 220)             # dressed stone lip
        gap_y = int(round(M.cy_at(60))) + M.CHAN_HW + 3
        self.assertGreater(a[gap_y, 60].sum(), 220)

    def test_the_culvert_outfall_is_an_arch_with_bars_in_the_east_wall(self):
        a = np.array(self.culvert)[:, :, :3].astype(int)
        cy = int(round(M.cy_at(319)))
        throat = a[cy - 3:cy + 4, 322:328].sum(-1).mean()
        self.assertLess(throat, 110)                               # a dark throat
        bar_rows = [cy + dy for dy in range(-9, 10, 4)]
        rust = sum(1 for y in bar_rows if a[y, 324, 0] > a[y, 324, 2] + 12)
        self.assertGreaterEqual(rust, 3)                           # rusty iron bars, warmer than the stone
        ring = a[cy - 15, 322:326].sum(-1).mean()
        self.assertGreater(ring, 170)                              # the stone ring round the mouth

    def test_the_culvert_floor_is_darker_than_the_rock_wall_and_not_flat(self):
        a = np.array(self.culvert)[:, :, :3].astype(int)
        floor = a[220:300, 40:300].sum(-1)
        wall = a[34:60, 40:300].sum(-1)
        self.assertLess(float(floor.mean()), float(wall.mean()))
        self.assertGreater(float(floor.std()), 14.0)               # joints and tone, not flat teal
        self.assertGreater(int((floor < 140).sum()), 800)          # dark joints

    def test_the_culvert_wall_has_a_stone_coping(self):
        a = np.array(self.culvert)[:, :, :3].astype(int)
        coping = a[14:20, 40:300].sum(-1)
        face = a[40:60, 40:300].sum(-1)
        self.assertGreater(float(coping.mean()), float(face.mean()) + 30)
        self.assertGreater(int((coping < 0.6 * coping.mean()).sum()), 20)   # block joints

    def test_flags_are_not_even_courses(self):
        import random
        ids, rects = M.pack_flags(random.Random(5), 214, 288)
        self.assertGreater(len({r[3] for r in rects}), 8)          # many different flag heights
        self.assertGreaterEqual(sum(1 for r in rects if r[3] >= 34), 3)    # some flags span two courses
        tops_by_band = [{r[1] for r in rects if b <= r[0] < b + 96} for b in (0, 96, 192)]
        self.assertNotEqual(tops_by_band[0], tops_by_band[1])      # the joint rows differ along the floor

    def test_terrace_puddles_have_a_warm_glint(self):
        a = np.array(self.terrace)[64:278, 32:320, :3].astype(int)
        warm = (a[..., 0] > 140) & (a[..., 0] > a[..., 2] + 30)
        self.assertGreaterEqual(int(warm.sum()), 3)

    def test_terrace_back_wall_is_not_pale(self):
        a = np.array(self.terrace)[30:60, 40:310, :3].astype(int)
        self.assertLess(float(a.mean()), 120.0)

    def test_terrace_floor_has_flag_joints(self):
        a = np.array(self.terrace)[64:240, 40:300, :3].astype(int)
        self.assertGreater(int((a.sum(-1) < 110).sum()), 1000)


if __name__ == "__main__":
    unittest.main()
