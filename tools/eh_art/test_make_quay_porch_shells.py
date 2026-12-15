import hashlib
import os
import sys
import tempfile
import unittest

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import make_quay_porch_shells as M  # noqa: E402


def build():
    ld = lambda n: Image.open(os.path.join(M.SRC, n)).convert("RGBA")
    quay = M.build_quay(ld("quay_w_g1.png"), ld("quay_e_g1.png"))
    return quay, M.build_porch(ld("porch_g1.png"), ld("quay_w_g1.png"), quay_img=quay)


class QuayPorchShellTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.quay, cls.porch = build()

    def test_sizes(self):
        self.assertEqual(self.quay.size, (672, 320))
        self.assertEqual(self.porch.size, (352, 320))

    def test_deterministic(self):
        q2, p2 = build()
        for a, b in ((self.quay, q2), (self.porch, p2)):
            self.assertEqual(hashlib.sha1(a.tobytes()).hexdigest(), hashlib.sha1(b.tobytes()).hexdigest())

    def test_open_join_band_is_transparent_and_only_there(self):
        a = np.array(self.quay)
        self.assertTrue((a[0:64, 0:352, 3] == 0).all())
        self.assertTrue((a[0:64, 352:, 3] == 255).all())      # the quay's own wall east of the porch stays painted
        self.assertTrue((a[64:, :, 3] == 255).all())

    def test_porch_east_rim_ends_at_the_quay_wall_base(self):
        p = np.array(self.porch)[:, :, :3].astype(int)
        q = np.array(self.quay)[:, :, :3].astype(int)
        self.assertGreater(int((p[100:240, 342:350] > 240).all(-1).sum()), 500)      # the rim above is untouched
        self.assertEqual(int((p[268:320, 340:352] > 200).all(-1).sum()), 0)          # no pale stripe beside the quay wall
        self.assertTrue((p[268:320, 340:352] == q[12:64, 352:364]).all())

    def test_no_boat_ovals_in_the_water(self):
        a = np.array(self.quay)[250:306, 40:640, :3].astype(int)
        brown = (a[..., 0] > a[..., 2] + 10)                    # the old hulls were brown; water is blue-ish
        self.assertEqual(int(brown.sum()), 0)

    def test_floor_is_flagstones_not_small_brick(self):
        a = np.array(self.quay)[64:240, 40:630, :3].astype(int)
        dark = a.sum(-1) < 110                                   # grout pixels
        line = dark.mean(1) > 0.2                                # rows that are (part of) a full-width course joint
        runs = int((line[1:] & ~line[:-1]).sum()) + int(line[0])
        self.assertTrue(5 <= runs <= 11, runs)                   # large flags; small brick gives 15 or more
        self.assertGreater(int(dark.sum()), 3000)                # and the joints exist

    def test_floor_is_dark(self):
        a = np.array(self.quay)[70:230, 40:630, :3].astype(float)
        self.assertLess(a.mean(), 75)
        p = np.array(self.porch)[100:300, 40:310, :3].astype(float)
        self.assertLess(p.mean(), 75)

    def test_no_stitch_step_across_the_floor(self):
        a = np.array(self.quay)[70:230, :, :3].astype(float).mean(axis=(0, 2))
        win = [a[x:x + 60].mean() for x in range(40, 580, 20)]
        self.assertLess(max(win) - min(win), 14)                 # no light half and dark half

    def test_kerb_has_two_rings(self):
        a = np.array(self.quay)[232:240, :, :3].astype(int)
        rust = ((a[..., 0] > 85) & (a[..., 0] > a[..., 2] + 30))
        self.assertGreaterEqual(int(rust.sum()), 6)

    def test_water_rows_have_no_checker(self):
        a = np.array(self.quay)[250:306, 40:600, :3].astype(int)
        cols = {tuple(p) for p in a.reshape(-1, 3)}
        self.assertGreater(len(cols), 12)                       # a gradient and dashes, not two tones

    def test_porch_bottom_floor_runs_on_and_side_walls_repeat(self):
        a = np.array(self.porch.convert("RGBA"))
        self.assertLess(abs(float(a[288:320, 14:30, :3].mean()) - float(a[224:256, 14:30, :3].mean())), 12)   # the west wall runs on
        self.assertTrue((a[:, 32:320, 3] == 255)[64:].all())                      # floor painted to the last row
        self.assertGreater(int((a[296:318, 40:310, :3].sum(-1) < 110).sum()), 200)  # flag joints down there too

    def test_outer_frame_untouched_on_the_closed_sides(self):
        src = np.array(Image.open(os.path.join(M.SRC, "quay_w_g1.png")).convert("RGBA"))
        q = np.array(self.quay)
        self.assertTrue((q[:, 0:12][64:] == src[:, 0:12][64:]).all())     # west frame below the join
        self.assertTrue((q[308:320, 0:300][:, :] == src[308:320, 0:300]).all())


if __name__ == "__main__":
    unittest.main()
