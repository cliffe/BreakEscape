import os
import sys
import tempfile
import unittest

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_sd2_redraws as m  # noqa: E402


def alpha(im):
    return np.asarray(im.convert('RGBA'))[:, :, 3] > 0


def lum(c):
    return (c[0] * 30 + c[1] * 59 + c[2] * 11) // 100


class Redraws(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp()
        cls.rev = os.path.join(cls.tmp, 'rev')
        m.render_all(cls.tmp, cls.rev)
        ld = lambda n: Image.open(os.path.join(cls.tmp, n)).convert('RGBA')
        cls.nl, cls.ns, cls.tl, cls.ts = ld('door_sd2n_leaf.png'), ld('door_sd2n_square.png'), ld('door_sd2t_leaf.png'), ld('door_sd2t_square.png')
        cls.bg = m.clean_background()

    def frames(self, leaf):
        return [leaf.crop((32 * i, 0, 32 * i + 32, 64)) for i in range(5)]

    def test_sizes_and_frame_counts(self):
        for leaf in (self.nl, self.tl):
            self.assertEqual(leaf.size, (160, 64))
        for sq in (self.ns, self.ts):
            self.assertEqual(sq.size, (32, 64))
        self.assertEqual(len(self.frames(self.nl)), 5)
        for f in self.frames(self.nl)[1:]:
            self.assertTrue(alpha(f).any())

    def test_narrow_stays_inside_x0_19(self):
        for f in self.frames(self.nl):
            self.assertFalse(alpha(f)[:, 20:].any())
        self.assertFalse(alpha(self.ns)[:, :10].any())
        self.assertFalse(alpha(self.ns)[:, 20:].any())
        self.assertTrue(alpha(self.ns)[:, 10:20].all(axis=0).sum() == 10 or alpha(self.ns)[:, 10:20].any(axis=0).all())
        self.assertTrue(alpha(self.frames(self.nl)[0])[:, 19].any())

    def test_top_block_only_in_stripe_slot(self):
        sq = alpha(self.ts)
        self.assertFalse(sq[:, :22].any())
        self.assertFalse(sq[:, 30:].any())
        self.assertTrue(sq[:, 22:30].any(axis=0).all())
        f0 = alpha(self.frames(self.tl)[0])
        for x in (20, 21, 30, 31):
            self.assertFalse(f0[:, x].any())
        # frames 1-4 are unchanged from the live sheet
        live = Image.open(os.path.join(m.md.TILES, 'door_sd2_leaf.png')).convert('RGBA')
        for i in range(1, 5):
            self.assertEqual(self.tl.crop((32 * i, 0, 32 * i + 32, 64)).tobytes(), live.crop((32 * i, 0, 32 * i + 32, 64)).tobytes())

    def test_reference_stripe_pattern(self):
        px = self.bg.load()
        r0, r1 = m.DOOR_ROWS
        for y in range(r0, r1 + 1):
            for x in m.STRIPE['grey']:
                self.assertLess(lum(px[m.X0 + x, y]), 0xA0, (x, y))
            for x in m.STRIPE['white']:
                self.assertGreater(lum(px[m.X0 + x, y]), 0xA0, (x, y))
        # and the real wall below the door, from the AFTER crop
        ref = m.reference('after').load()
        for x in m.STRIPE['grey']:
            self.assertLess(lum(ref[m.X0 + x, 140]), 0xA0)
        for x in m.STRIPE['white']:
            self.assertGreater(lum(ref[m.X0 + x, 140]), 0xA0)

    def stripe_cols_untouched(self, leaf_frame, square, cols):
        comp = m.composite(leaf_frame, square, self.bg).load()
        bg = self.bg.load()
        r0, r1 = m.DOOR_ROWS
        for y in range(r0, r1 + 1):
            for x in cols:
                self.assertEqual(comp[m.X0 + x, y], bg[m.X0 + x, y], (x, y))

    def test_narrow_leaves_whole_stripe(self):
        fr = self.frames(self.nl)
        for i in (0, 4):
            self.stripe_cols_untouched(fr[i], self.ns, range(20, 32))

    def test_top_keeps_grey_lines(self):
        fr = self.frames(self.tl)
        for i in (0, 4):
            self.stripe_cols_untouched(fr[i], self.ts, m.STRIPE['grey'])

    def test_review_images(self):
        for n in ('a.png', 'b.png', 'both.png'):
            im = Image.open(os.path.join(self.rev, n))
            self.assertGreater(im.size[0], 300)
        self.assertEqual(Image.open(os.path.join(self.rev, 'a.png')).size[0], 2 * 192 + 6)


class Register(unittest.TestCase):
    def test_register_clips_both_sheets_and_light_variants_in_step(self):
        import shutil
        tmp = tempfile.mkdtemp()
        for n in ('door_sd2_leaf.png', 'door_sd2_square.png', 'door_eh_lodge_ns.png'):
            shutil.copy(os.path.join(m.md.TILES, n), tmp)
        m.register(tmp)
        m.register(tmp)  # idempotent
        for n in ('door_sd2_leaf.png', 'door_sd2_leaf_light.png'):
            im = Image.open(os.path.join(tmp, n)).convert('RGBA')
            self.assertEqual(im.size, (160, 64))
            a = alpha(im)
            for f in range(5):
                for x in (20, 21, 30, 31):
                    self.assertFalse(a[:, 32 * f + x].any(), (n, f, x))
            self.assertTrue(a[:, 22:30].any(axis=0).all())
        for n in ('door_sd2_square.png', 'door_sd2_square_light.png'):
            a = alpha(Image.open(os.path.join(tmp, n)))
            self.assertEqual(sorted(set(np.where(a.any(axis=0))[0])), list(range(22, 30)))


if __name__ == '__main__':
    unittest.main()
