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

    def test_the_culvert_channel_is_continuous_across_the_inserted_column(self):
        a = np.array(self.culvert)[:, :, :3].astype(int)
        # the water is darker than the rock around it: one dark run per column, and its centre moves by at most a
        # few pixels between neighbouring columns across the whole floor, including the inserted one at x 224-256
        centres = []
        for x in range(40, 300, 4):
            col = a[150:200, x].sum(-1)
            idx = np.where(col < col.min() + 30)[0]
            centres.append(idx.mean())
        steps = np.abs(np.diff(centres))
        self.assertLess(float(steps.max()), 8.0)

    def test_the_culvert_outlet_pipe_is_at_the_east_end(self):
        # the generated shell had the outlet pipe in column 8; the widened sheet carries it once, in column 9
        a = np.array(self.culvert)[:, :, :3].astype(int)
        old_col8 = a[90:260, 256:288]
        new_col9 = a[90:260, 288:320]
        self.assertGreater(float(np.abs(old_col8 - new_col9).mean()), 1.0)

    def test_terrace_back_wall_is_not_pale(self):
        a = np.array(self.terrace)[30:60, 40:310, :3].astype(int)
        self.assertLess(float(a.mean()), 120.0)

    def test_terrace_floor_has_flag_joints(self):
        a = np.array(self.terrace)[64:240, 40:300, :3].astype(int)
        self.assertGreater(int((a.sum(-1) < 110).sum()), 1000)


if __name__ == "__main__":
    unittest.main()
