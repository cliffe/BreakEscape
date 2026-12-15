"""Tests for make_lodge_door_light: the palette map on synthetic sheets and on the real oak sheets, and the
iron-stays-dark-under-tint measurement that settles the design (no overlay sheet, no engine change).
Run: python3 -m unittest discover -s tools/eh_art -p 'test_*.py'"""
import sys
import unittest
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
import make_lodge_door_light as M  # noqa: E402

IRON = (46, 44, 50)
IRON_HI = (104, 100, 108)
OUTLINE = (14, 10, 7)


def arr(img):
    return np.array(img.convert('RGBA'))


class Lighten(unittest.TestCase):
    def test_maps_wood_keeps_iron_outline_and_alpha(self):
        img = Image.new('RGBA', (4, 1), (0, 0, 0, 0))
        for x, c in enumerate([(54, 40, 30), IRON, OUTLINE]):
            img.putpixel((x, 0), (*c, 255))
        out = arr(M.lighten(img))
        self.assertEqual(tuple(out[0, 0]), (178, 150, 118, 255))
        self.assertEqual(tuple(out[0, 1]), (*IRON, 255))
        self.assertEqual(tuple(out[0, 2]), (*OUTLINE, 255))
        self.assertEqual(out[0, 3, 3], 0)

    def test_unknown_colour_raises(self):
        img = Image.new('RGBA', (1, 1), (1, 2, 3, 255))
        with self.assertRaises(ValueError):
            M.lighten(img)

    def test_tint_is_phaser_multiply(self):
        img = Image.new('RGBA', (1, 1), (200, 100, 50, 255))
        self.assertEqual(tuple(arr(M.tint(img, '#808080'))[0, 0]), (100, 50, 25, 255))
        self.assertEqual(tuple(arr(M.tint(img, '#ffffff'))[0, 0]), (200, 100, 50, 255))


class RealSheets(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pairs = []
        for src, dst in M.SHEETS:
            cls.pairs.append((src, arr(Image.open(Path(M.TILES) / src)), arr(Image.open(Path(M.TILES) / dst))))

    def test_deterministic(self):
        for src, a, _ in self.pairs:
            self.assertTrue(np.array_equal(arr(M.lighten(Image.fromarray(a, 'RGBA'))), arr(M.lighten(Image.fromarray(a, 'RGBA')))))

    def test_committed_sheets_match_the_script(self):
        for src, a, b in self.pairs:
            self.assertTrue(np.array_equal(arr(M.lighten(Image.fromarray(a, 'RGBA'))), b), src)

    def test_same_size_and_alpha(self):
        for src, a, b in self.pairs:
            self.assertEqual(a.shape, b.shape, src)
            self.assertTrue(np.array_equal(a[..., 3], b[..., 3]), src)

    def test_iron_and_outlines_untouched(self):
        for src, a, b in self.pairs:
            for c in M.KEEP:
                m = (a[..., 3] > 0) & np.all(a[..., :3] == c, axis=-1)
                self.assertTrue(np.array_equal(a[m], b[m]), (src, c))

    def test_wood_is_lighter_and_keeps_its_order(self):
        for src, c in M.WOOD.items():
            self.assertGreater(M.luma(c), M.luma(src))
        order = sorted(M.WOOD, key=M.luma)
        mapped = [M.WOOD[k] for k in order]
        self.assertEqual(mapped, sorted(mapped, key=M.luma))

    def test_flat_sheet_has_six_frames(self):
        _, _, b = self.pairs[0]
        self.assertEqual(b.shape[:2], (64, 192))

    def test_iron_stays_dark_under_every_tint(self):
        """The measurement behind option two: a tint only multiplies by <= 1, so the untouched iron is never lighter
        than it is in the oak sheet, and it stays well below the tinted wood panel (luma ratio under 0.35)."""
        light = Image.open(Path(M.TILES) / 'door_eh_lodge_light_ns.png')
        wood = M.WOOD[(54, 40, 30)]
        for name, hexcol in M.TINTS.items():
            t = arr(M.tint(light, hexcol))
            iron = tuple(t[19, 8, :3])           # a strap pixel (frame 0, row 19, col 8)
            wood_t = tuple(t[30, 8, :3])         # a panel board pixel
            self.assertLessEqual(M.luma(iron), M.luma(IRON), name)
            self.assertLess(M.luma(iron) / M.luma(wood_t), 0.35, name)
            self.assertLess(M.luma(wood_t), M.luma(wood), name)


if __name__ == '__main__':
    unittest.main()
