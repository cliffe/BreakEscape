"""Tests for map_guard.py and the builders that call it (generate_rooms.py has its own tests).

Each builder runs for real in a throwaway copy of the scripts and the room art, so no map in
the repo is touched.

Run with: python3 -m unittest scripts/room_gen/test_map_guard.py
"""
import json
import os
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


class Builders(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(tmp.cleanup)
        cls.root = Path(tmp.name)
        shutil.copytree(REPO / "scripts/room_gen", cls.root / "scripts/room_gen",
                        ignore=shutil.ignore_patterns("__pycache__", "previews", "pixellab"))
        for name in ("rooms", "objects", "tiles", "art_holding"):
            shutil.copytree(REPO / ASSETS / name, cls.root / ASSETS / name)
        cls.rooms = cls.root / ASSETS / "rooms"

    def run_script(self, script, *args):
        r = subprocess.run([sys.executable, self.root / "scripts/room_gen" / script, *args], cwd=self.root,
                           capture_output=True, text=True, env=dict(os.environ, PYTHONDONTWRITEBYTECODE="1"))
        return r.returncode, r.stdout + r.stderr

    def contents(self, names):
        return {n: (self.rooms / n).read_bytes() for n in names}

    def edit(self, name):
        m = json.loads((self.rooms / name).read_text())
        m["handedit"] = True
        (self.rooms / name).write_text(json.dumps(m))

    def check_guard(self, script, args, edited, kept):
        """`edited` is hand-edited; `kept` is every file of that room, which must all survive."""
        code, out = self.run_script(script, *args, FLAG)
        self.assertEqual(code, 0, out)
        built = self.contents(kept)
        code, out = self.run_script(script, *args)   # an unedited map is rebuilt without complaint
        self.assertEqual(code, 0, out)

        self.edit(edited)
        before = self.contents(kept)
        code, out = self.run_script(script, *args)
        self.assertNotEqual(code, 0, out)
        self.assertIn(f"{Path(edited).stem}: left alone", out)
        self.assertIn(f"map(s) left alone: {Path(edited).stem}", out)
        self.assertEqual(self.contents(kept), before)

        code, out = self.run_script(script, *args, FLAG)
        self.assertEqual(code, 0, out)
        self.assertEqual(self.contents(kept), built)

    def check_painted(self, script, args, base, tileset, outputs):
        """A base that already holds the painting is refused, flag or not."""
        path = self.rooms / base
        original = path.read_bytes()
        self.addCleanup(path.write_bytes, original)
        m = json.loads(original)
        m["tilesets"].append({"name": tileset, "firstgid": 99000})
        path.write_text(json.dumps(m))
        before = {p.name: p.read_bytes() for p in self.rooms.glob("room_*.*")}
        for extra in ((), (FLAG,)):
            code, out = self.run_script(script, *args, *extra)
            self.assertNotEqual(code, 0, out)
            self.assertIn("already holds the painting", out)
        self.assertEqual({p.name: p.read_bytes() for p in self.rooms.glob("room_*.*")}, before, outputs)

    def check_art_kept(self, script, args, edited, art):
        """With `edited` hand-edited, a run leaves the art files (relative to the assets) untouched."""
        self.assertEqual(self.run_script(script, *args, FLAG)[0], 0)
        paths = [self.root / ASSETS / a for a in art]
        for p in paths:
            p.write_bytes(b"painted by hand")
        self.edit(edited)
        code, out = self.run_script(script, *args)
        self.assertNotEqual(code, 0, out)
        for p in paths:
            self.assertEqual(p.read_bytes(), b"painted by hand", p.name)
        code, out = self.run_script(script, *args, FLAG)
        self.assertEqual(code, 0, out)
        for p in paths:
            self.assertNotEqual(p.read_bytes(), b"painted by hand", p.name)

    def test_camp_m(self):
        names = ["room_zds_hall_art.json", "room_zds_hall_art.tmj"]
        self.check_guard("camp_m.py", [], names[-1], names)
        self.check_art_kept("camp_m.py", [], names[0], [
            "art_holding/camp_m/room_zds_hall_art.png", "art_holding/camp_m/objects/camp_m_table.png",
            "art_holding/camp_m/objects/camp_m_crate_hat.png"])
        self.check_painted("camp_m.py", [], "room_zds_hall.tmj", "objects/camp_m", names)

    def test_camp_t(self):
        names = ["room_m02_ward_hall_art.json", "room_m02_ward_hall_art.tmj"]
        self.check_guard("camp_t.py", [], names[1], names)
        self.check_art_kept("camp_t.py", [], names[0], ["art_holding/camp_t/room_m02_ward_hall_art.png"])
        self.check_painted("camp_t.py", [], "room_hospital_hall_ward.json", "objects/camp_t", names)

    def test_build_aw_rooms(self):
        names = ["room_aw_brightwell.json", "room_aw_brightwell.tmj"]
        self.check_guard("build_aw_rooms.py", ["brightwell"], names[0], names)

    def test_build_aw_open_plan_keeps_the_sheet_of_a_map_left_alone(self):
        stem = "room_tarrowby_open_plan"
        self.check_guard("build_aw_rooms.py", ["open_plan"], f"{stem}.json", [f"{stem}.json"])
        sheet = self.root / ASSETS / "tiles/rooms" / f"{stem}_20.png"
        sheet.write_bytes(b"painted by hand")
        self.edit(f"{stem}.json")
        self.run_script("build_aw_rooms.py", "open_plan")
        self.assertEqual(sheet.read_bytes(), b"painted by hand")

    def test_eh04k(self):
        # Its helper modules, base map and source art are not all in every checkout: stand-ins where missing
        here = self.root / "scripts/room_gen"
        for name, body in (("base_sheet.py", "plate = shade = None\n"), ("eh03b.py", "")):
            if not (here / name).exists():
                (here / name).write_text(body)
        base = self.rooms / "room_eh04g_run_deck.json"
        if not base.exists():
            base.write_text(json.dumps({"tilesets": [{"name": "room_x", "firstgid": 1, "tilecount": 1}], "layers": [
                {"name": "items", "type": "objectgroup", "objects": []},
                {"name": "Object Layer 1", "type": "objectgroup", "objects": []}]}))
        hold = self.root / ASSETS / "art_holding"
        for rel in ("eh04k/src/lookout.png", "eh04k/src/sonar.png", "eh04k/src/radio.png",
                    "eh04k/src/telegraph.png", "eh03/eh03_helm.png"):
            if not (hold / rel).exists():
                (hold / rel).parent.mkdir(parents=True, exist_ok=True)
                Image.new("RGBA", (32, 32), (9, 9, 9, 255)).save(hold / rel)
        (hold / "eh04k/objects").mkdir(parents=True, exist_ok=True)
        for rel in ("eh04k/src/run_deck_g1.png", "eh04c/room_eh04c_open_deck.png"):
            if not (hold / rel).exists():
                (hold / rel).parent.mkdir(parents=True, exist_ok=True)
                Image.new("RGB", (512, 320), (9, 9, 9)).save(hold / rel)
        name = "room_eh04k_run_deck.json"
        self.check_guard("eh04k.py", ["map"], name, [name])
        sheet = "art_holding/eh04k/room_eh04k_run_deck.png"
        self.check_art_kept("eh04k.py", ["map"], name, ["art_holding/eh04k/objects/eh04k_wheel.png"])
        self.check_art_kept("eh04k.py", ["sheet", "map"], name, [sheet])
        self.check_art_kept("eh04k.py", ["sheet"], name, [sheet])
        self.check_painted("eh04k.py", ["map"], base.name, "objects/eh04k_props", [name])


if __name__ == "__main__":
    unittest.main()
