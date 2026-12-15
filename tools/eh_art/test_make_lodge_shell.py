"""Unit test for make_lodge_shell.widen_shell on a synthetic sheet.
Run: python3 -m unittest tools/eh_art/test_make_lodge_shell.py"""
import sys
import unittest
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
import make_lodge_shell as M  # noqa: E402


def synthetic(cols, rows):
    """Each 32 px column gets its own flat colour, with a one-pixel mark so a shifted paste shows."""
    img = Image.new("RGBA", (cols * 32, rows * 32))
    for c in range(cols):
        for x in range(32):
            for y in range(rows * 32):
                img.putpixel((c * 32 + x, y), (10 + c * 20, 200 - c * 10, 50 + c * 5, 255))
        img.putpixel((c * 32 + 3, 5), (255, 0, c, 255))
    return img


class WidenShell(unittest.TestCase):
    def test_size_and_columns(self):
        src = synthetic(10, 3)
        out = M.widen_shell(src, 10)
        self.assertEqual(out.size, (352, 96))
        for c, s in enumerate(M.column_map(10)):
            self.assertEqual(out.crop((c * 32, 0, c * 32 + 32, 96)).tobytes(), src.crop((s * 32, 0, s * 32 + 32, 96)).tobytes())
        # cols 8 and 9 are both the old col 8; the wall is the old col 9
        self.assertEqual(M.column_map(10)[8:], [8, 8, 9])

    def test_wrong_width_is_refused(self):
        with self.assertRaises(AssertionError):
            M.widen_shell(synthetic(9, 2), 10)

    def test_bad_height_is_refused(self):
        with self.assertRaises(AssertionError):
            M.widen_shell(Image.new("RGBA", (320, 50)), 10)

    def test_quay_width(self):
        self.assertEqual(M.widen_shell(synthetic(20, 2), 20).size, (672, 64))


if __name__ == "__main__":
    unittest.main()
