#!/usr/bin/env python3
"""Checks for tools/viseme_touchups.py. Run: python3 tools/test_viseme_touchups.py"""
import sys
import tempfile
import unittest
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
import viseme_touchups as vt  # noqa: E402


def cell(colour, mouth=None, size=128):
    a = np.zeros((size, size, 4), np.uint8)
    a[20:120, 30:100] = (*colour, 255)
    if mouth:
        a[mouth] = (200, 20, 20, 255)
    return Image.fromarray(a)


class Touchups(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.old = vt.OVERRIDES
        vt.OVERRIDES = Path(self.tmp.name)
        self.d = vt.OVERRIDES / "x" / "visemes"
        self.d.mkdir(parents=True)
        self.cells = {"rest": cell((90, 90, 90)), "teeth": cell((90, 90, 90), (np.s_[70:73, 60:70])),
                      "round": cell((90, 90, 90), (np.s_[72:75, 60:64]))}

    def tearDown(self):
        vt.OVERRIDES = self.old
        self.tmp.cleanup()

    def same(self, a, b):
        return (np.asarray(a) == np.asarray(b)).all()

    def test_reference_copies_are_ignored(self):
        cell((10, 200, 10)).save(self.d / "teeth.png")  # a loose reference copy
        out = vt.apply_touchups("x", self.cells, log=lambda *_: None)
        self.assertTrue(self.same(out["teeth"], self.cells["teeth"]))

    def test_hand_cell_in_cells_folder_replaces(self):
        (self.d / "cells").mkdir()
        hand = cell((90, 90, 90), (np.s_[74:77, 60:70]))
        hand.save(self.d / "cells" / "teeth.png")
        out = vt.apply_touchups("x", self.cells, log=lambda *_: None)
        self.assertTrue(self.same(out["teeth"], hand))
        self.assertTrue(self.same(out["round"], self.cells["round"]))

    def test_hand_cell_must_fit_the_bust(self):
        (self.d / "cells").mkdir()
        bad = cell((90, 90, 90))
        a = np.asarray(bad).copy()
        a[20, 30, 3] = 0  # alpha outline differs
        Image.fromarray(a).save(self.d / "cells" / "teeth.png")
        with self.assertRaises(SystemExit):
            vt.apply_touchups("x", self.cells, log=lambda *_: None)
        Image.new("RGBA", (64, 64)).save(self.d / "cells" / "teeth.png")
        with self.assertRaises(SystemExit):
            vt.apply_touchups("x", self.cells, log=lambda *_: None)

    def test_hand_cell_head_must_match_above_top(self):
        (self.d / "cells").mkdir()
        a = np.asarray(cell((90, 90, 90))).copy()
        a[40, 50, :3] = (1, 2, 3)  # a head pixel moved above the mouth rows
        Image.fromarray(a).save(self.d / "cells" / "teeth.png")
        vt.apply_touchups("x", self.cells, log=lambda *_: None)  # no top: only alpha is checked
        with self.assertRaises(SystemExit):
            vt.apply_touchups("x", self.cells, top=60, log=lambda *_: None)

    def test_rest_and_blink_hand_cells(self):
        (self.d / "cells").mkdir()
        self.cells["blink"] = cell((90, 90, 90))
        rest = cell((90, 90, 90), (np.s_[70:73, 60:70]))  # redrawn lips below the top row
        blink = np.asarray(cell((90, 90, 90), (np.s_[70:73, 60:70]))).copy()
        blink[40, 50, :3] = (1, 2, 3)  # closed eyes: differs above top, allowed for blink
        rest.save(self.d / "cells" / "rest.png")
        Image.fromarray(blink).save(self.d / "cells" / "blink.png")
        self.assertEqual(vt.hand_cell_shapes("x"), ["rest", "blink"])
        out = vt.apply_touchups("x", self.cells, top=60, log=lambda *_: None)
        self.assertTrue(self.same(out["rest"], rest))
        self.assertTrue(self.same(out["blink"], blink))
        self.assertTrue(self.same(out["teeth"], self.cells["teeth"]))

    def test_rest_hand_cell_head_and_blink_silhouette_checked(self):
        (self.d / "cells").mkdir()
        a = np.asarray(cell((90, 90, 90))).copy()
        a[40, 50, :3] = (1, 2, 3)
        Image.fromarray(a).save(self.d / "cells" / "rest.png")
        with self.assertRaises(SystemExit):
            vt.apply_touchups("x", self.cells, top=60, log=lambda *_: None)
        (self.d / "cells" / "rest.png").unlink()
        a[40, 50, 3] = 0  # silhouette differs
        Image.fromarray(a).save(self.d / "cells" / "blink.png")
        with self.assertRaises(SystemExit):
            vt.apply_touchups("x", self.cells, top=60, log=lambda *_: None)

    def test_parse_keep_hair(self):
        p = self.d / "keep_hair.txt"
        p.write_text("# comment\n\n584a3d #76624E  # trailing\nxlim 60 75\n")
        self.assertEqual(vt.parse_keep_hair(p), (["584a3d", "76624e"], (60, 75)))

    def test_parse_keep_hair_errors_name_file_and_line(self):
        p = self.d / "keep_hair.txt"
        for text in ("584a3d\nxlim 60\n", "584a3d zzzzzz\n", "xlim 1 2\n", "584a3d\nxlim 9 3\n"):
            p.write_text(text)
            with self.assertRaises(SystemExit) as e:
                vt.parse_keep_hair(p)
            self.assertIn("keep_hair.txt", str(e.exception))

    def test_mirror_marker_and_skip(self):
        self.assertFalse(vt.wants_mirror("x"))
        (self.d / "mirror.txt").write_text("m\n")
        self.assertTrue(vt.wants_mirror("x"))
        m = vt.mirror_cells(self.cells, skip=("round",))
        self.assertTrue(self.same(m["round"], self.cells["round"]))
        self.assertFalse(self.same(m["teeth"], self.cells["teeth"]))
        self.assertTrue(self.same(vt.mirror_cells(m)["teeth"], self.cells["teeth"]))

    def test_no_mouth_change_is_a_clear_error(self):
        with self.assertRaises(SystemExit):
            vt.mouth_centre([self.cells["rest"]], self.cells["rest"], 28)

    def patch_setup(self):
        fixed = np.asarray(self.cells["rest"]).copy()
        fixed[30:32, 40:44] = (10, 200, 10, 255)  # a hand-fixed eye
        (vt.OVERRIDES / "x" / "bust").mkdir(parents=True)
        Image.fromarray(fixed).save(vt.bust_patch_path("x"))
        return fixed

    def test_bust_patch_copies_only_the_differing_pixels(self):
        fixed = self.patch_setup()
        out = vt.apply_bust_patch("x", self.cells, self.cells["rest"], log=lambda *a: None)
        for name in ("rest", "teeth", "round"):
            a, orig = np.asarray(out[name]), np.asarray(self.cells[name])
            self.assertTrue((a[30:32, 40:44] == fixed[30:32, 40:44]).all())
            keep = np.ones(a.shape[:2], bool)
            keep[30:32, 40:44] = False
            self.assertTrue((a[keep] == orig[keep]).all())  # mouth pixels and the rest untouched

    def test_bust_patch_leaves_blink_alone(self):
        self.patch_setup()
        cells = dict(self.cells, blink=cell((50, 60, 70)))
        out = vt.apply_bust_patch("x", cells, cells["rest"], log=lambda *a: None)
        self.assertTrue(self.same(out["blink"], cells["blink"]))

    def test_bust_patch_size_mismatch_exits(self):
        (vt.OVERRIDES / "x" / "bust").mkdir(parents=True)
        Image.fromarray(np.zeros((64, 64, 4), np.uint8)).save(vt.bust_patch_path("x"))
        with self.assertRaises(SystemExit):
            vt.apply_bust_patch("x", self.cells, self.cells["rest"], log=lambda *a: None)

    def test_patch_applies_without_a_visemes_folder(self):
        fixed = self.patch_setup()
        import shutil
        shutil.rmtree(vt.OVERRIDES / "x" / "visemes")
        out = vt.apply_touchups("x", self.cells, log=lambda *a: None)
        self.assertTrue((np.asarray(out["teeth"])[30:32, 40:44] == fixed[30:32, 40:44]).all())

    def test_no_patch_file_means_no_change(self):
        out = vt.apply_bust_patch("x", self.cells, self.cells["rest"], log=lambda *a: None)
        for k in self.cells:
            self.assertTrue(self.same(out[k], self.cells[k]))
        self.assertTrue(all(self.same(vt.apply_touchups("x", self.cells, log=lambda *a: None)[k], self.cells[k])
                            for k in self.cells))


if __name__ == "__main__":
    unittest.main()
