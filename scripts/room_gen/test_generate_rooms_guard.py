"""Tests for generate_rooms.py's guard: a map that differs from what would be
written is left alone unless --overwrite-hand-edits is given.

Run with: python3 -m unittest scripts/room_gen/test_generate_rooms_guard.py
"""
import io
import json
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import generate_rooms as G  # noqa: E402

ROOM = {"width": 2, "height": 2, "layers": []}


class Guard(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.dir = Path(tmp.name)
        # Temporary folder only, and no Tiled: the .json is then the plain copy
        for name, value in (("ROOMS_DIR", self.dir), ("TILED_BIN", self.dir / "no-tiled"),
                            ("validate_room", lambda room, stem: None)):
            patch = mock.patch.object(G, name, value)
            patch.start()
            self.addCleanup(patch.stop)

    def read(self, name):
        return json.loads((self.dir / name).read_text())

    def run_generate(self, stems, overwrite=False):
        with redirect_stdout(io.StringIO()) as out:
            try:
                G.generate({s: lambda: dict(ROOM) for s in stems}, overwrite)
            except SystemExit as e:
                return out.getvalue(), e.code
        return out.getvalue(), 0

    def test_new_maps_are_written(self):
        _, code = self.run_generate(["a"])
        self.assertEqual(code, 0)
        self.assertEqual(self.read("a.json"), ROOM)
        self.assertEqual(self.read("a.tmj"), ROOM)

    def test_same_content_in_other_bytes_is_not_a_hand_edit(self):
        (self.dir / "a.json").write_text(json.dumps(ROOM, separators=(",", ":")))
        _, code = self.run_generate(["a"])
        self.assertEqual(code, 0)

    def test_edited_map_is_left_alone_and_the_rest_carry_on(self):
        for edited in ("a.json", "b.tmj"):
            (self.dir / edited).write_text('{"hand": "edit"}')
        out, code = self.run_generate(["a", "b", "c"])
        self.assertIn("a: left alone", out)
        self.assertIn("b: left alone", out)
        self.assertNotEqual(code, 0)
        self.assertEqual(self.read("a.json"), {"hand": "edit"})
        self.assertEqual(self.read("b.tmj"), {"hand": "edit"})
        self.assertFalse((self.dir / "a.tmj").exists())
        self.assertEqual(self.read("c.json"), ROOM)
        self.assertEqual(sorted(p.name for p in self.dir.iterdir()), ["a.json", "b.tmj", "c.json", "c.tmj"])

    def test_without_tiled_an_exported_json_is_kept_as_unknown(self):
        (self.dir / "a.tmj").write_text(json.dumps(ROOM))
        exported = json.dumps(dict(ROOM, added_by_tiled=1))
        (self.dir / "a.json").write_text(exported)
        out, code = self.run_generate(["a"])
        self.assertNotEqual(code, 0)
        self.assertIn("a: left alone, can't tell whether a.json was hand-edited", out)
        self.assertNotIn("differs", out)
        self.assertEqual((self.dir / "a.json").read_text(), exported)

    def test_flag_overwrites(self):
        (self.dir / "a.json").write_text('{"hand": "edit"}')
        _, code = self.run_generate(["a"], overwrite=True)
        self.assertEqual(code, 0)
        self.assertEqual(self.read("a.json"), ROOM)


if __name__ == "__main__":
    unittest.main()
