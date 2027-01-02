"""The eh_art room builders leave a hand-edited map, and the art it uses, alone.

Each builder runs for real in a temporary tree with stand-in maps and art, so nothing in the repo
is touched.

Run with: python3 -m unittest tools/eh_art/test_room_builders_guard.py
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from PIL import Image

REPO = Path(__file__).resolve().parents[2]
ASSETS = Path("public/break_escape/assets")
FLAG = "--overwrite-hand-edits"


def room(*tilesets):
    """A 10x10 stand-in map holding the named tilesets."""
    return {"width": 10, "height": 10, "nextobjectid": 100,
            "tilesets": [{"name": name, "image": f"../tiles/rooms/{image}.png", "firstgid": 1 + 100 * i,
                          "tilecount": 100} for i, (name, image) in enumerate(tilesets)],
            "layers": [{"name": "room", "type": "tilelayer", "width": 10, "data": [1] * 100}] +
                      [{"name": n, "type": "objectgroup", "objects": []}
                       for n in ("items", "tables", "Object Layer 1")]}


class Builders(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.rooms = self.root / ASSETS / "rooms"
        self.tiles = self.root / ASSETS / "tiles/rooms"
        self.objects = self.root / ASSETS / "objects"
        self.src = self.root / "src"
        for d in (self.rooms, self.tiles, self.objects, self.src / "props", self.root / "tools/eh_art",
                  self.root / "scripts/room_gen"):
            d.mkdir(parents=True)
        shutil.copy(REPO / "scripts/room_gen/map_guard.py", self.root / "scripts/room_gen")
        for base, ts, image in (("room_lodge_library", "room_lodge_library", "room_lodge_library"),
                                ("room_lodge_vestry", "room_lodge_vestry", "room_lodge_vestry"),
                                ("room_office", "office-updated", "room1"),
                                ("room_reception", "room_reception", "room_reception")):
            (self.rooms / f"{base}.json").write_text(json.dumps(room((ts, image))))

    def png(self, path, size=(320, 320)):
        Image.new("RGBA", size, (9, 9, 9, 255)).save(path)

    def run_script(self, script, *args):
        """Run a copy of the builder, its source-art folder pointed at the stand-ins."""
        text = (REPO / "tools/eh_art" / script).read_text()
        text = re.sub(r'(?m)^(SRC|SHEET_SRC) = ".*/work/[^"]*?(/[^"/]+\.png)?"$',
                      lambda m: f"{m[1]} = {str(self.src) + (m[2] or '')!r}", text)
        self.assertNotIn("/home/", text)
        copy = self.root / "tools/eh_art" / script
        copy.write_text(text)
        r = subprocess.run([sys.executable, copy, *args], cwd=self.root, capture_output=True, text=True,
                           env=dict(os.environ, PYTHONDONTWRITEBYTECODE="1"))
        return r.returncode, r.stdout + r.stderr

    def check(self, script, edited, art):
        """With the `edited` map hand-edited, it and the `art` files survive a run without the flag."""
        code, out = self.run_script(script)
        self.assertEqual(code, 0, out)
        code, out = self.run_script(script)   # unedited maps are rebuilt without complaint
        self.assertEqual(code, 0, out)
        path = self.rooms / edited
        built = path.read_bytes()
        path.write_text('{"hand": "edit"}' if path.suffix == ".tmj" or "layer" not in script else
                        json.dumps(dict(json.loads(built), handedit=True)))
        before = path.read_bytes()
        for p in art:
            p.write_bytes(b"painted by hand")
        code, out = self.run_script(script)
        self.assertNotEqual(code, 0, out)
        self.assertIn(f"map(s) left alone: {path.stem}", out)
        self.assertEqual(path.read_bytes(), before)
        for p in art:
            self.assertEqual(p.read_bytes(), b"painted by hand", p.name)
        self.png_sources()
        code, out = self.run_script(script, FLAG)
        self.assertEqual(code, 0, out)
        self.assertEqual(path.read_bytes(), built)
        for p in art:
            self.assertNotEqual(p.read_bytes(), b"painted by hand", p.name)

    def png_sources(self):
        for name in ("l1_shell", "o1_sheet320", "s1_edit_library", "s2_edit_office", "s3_edit_library",
                     "s5_edit_vestry"):
            self.png(self.src / f"{name}.png")

    def layer_sources(self):
        self.png_sources()
        placement = {}
        names = [f"eh_layer_{v}_bookcase{i}" for v in "acd" for i in (1, 2, 3)]
        for name in names + ["eh_layer_a_candelabra", "eh_layer_a_desk", "eh_layer_d_table"]:
            self.png(self.src / "props" / f"{name}.png", (32, 32))
            placement[name] = {"room": name.split("_")[2], "w": 32, "h": 32, "x": 0, "y_bottom": 32}
        (self.src / "props/placement.json").write_text(json.dumps(placement))

    def test_hstack(self):
        self.check("make_hstack_rooms.py", "room_hstack_w11.json", [])

    def test_layer(self):
        self.layer_sources()
        self.check("make_layer_rooms.py", "room_eh_layer_c.json",
                   [self.tiles / "room_eh_layer_shell.png", self.objects / "eh_layer_c_bookcase1.png"])

    def test_oblique(self):
        self.layer_sources()
        self.assertEqual(self.run_script("make_layer_rooms.py")[0], 0)
        self.check("make_oblique_rooms.py", "room_eh_oblique_c.tmj", [self.tiles / "room_eh_oblique.png"])

    def test_skeleton(self):
        self.png_sources()
        self.check("make_skeleton_rooms.py", "room_eh_skel_vestry.tmj", [self.tiles / "room_eh_skel_vestry.png"])

    def test_sloped(self):
        self.layer_sources()
        self.assertEqual(self.run_script("make_layer_rooms.py")[0], 0)
        self.check("make_sloped_rooms.py", "room_eh_sloped_c.json", [self.tiles / "room_eh_sloped_shell.png"])


if __name__ == "__main__":
    unittest.main()
