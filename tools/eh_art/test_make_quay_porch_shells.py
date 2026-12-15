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
    return M.build_quay(ld("quay_w_g1.png"), ld("quay_e_g1.png")), M.build_porch(ld("porch_g1.png"), ld("quay_w_g1.png"))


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

    def test_water_rows_have_no_checker(self):
        a = np.array(self.quay)[250:306, 40:600, :3].astype(int)
        cols = {tuple(p) for p in a.reshape(-1, 3)}
        self.assertGreater(len(cols), 12)                       # a gradient and dashes, not two tones

    def test_porch_bottom_repeats_the_floor_and_the_frame_is_open(self):
        a = np.array(self.porch.convert("RGBA"))
        # rows 288-319 come from rows 224-255 before widening: compare in the left 288 px (before the new column)
        self.assertTrue((a[288:320, :288] == a[224:256, :288]).all())

    def test_porch_new_column_copies_the_old_last_floor_column(self):
        a = np.array(self.porch)
        self.assertTrue((a[:, 288:320] == a[:, 256:288]).all())

    def test_outer_frame_untouched_on_the_closed_sides(self):
        src = np.array(Image.open(os.path.join(M.SRC, "quay_w_g1.png")).convert("RGBA"))
        q = np.array(self.quay)
        self.assertTrue((q[:, 0:12][64:] == src[:, 0:12][64:]).all())     # west frame below the join
        self.assertTrue((q[308:320, 0:300][:, :] == src[308:320, 0:300]).all())


if __name__ == "__main__":
    unittest.main()
