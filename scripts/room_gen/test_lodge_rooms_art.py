"""Builder tests for the eh_lodge art rollout (slice A1): lodge_rooms.py art=True builders, the fixture check, the
echo check, m10 (prop keys against scenario object types) and m2 (load.image per placed prop key).

Run: python3 -m unittest scripts/room_gen/test_lodge_rooms_art.py
The lodge layout is read through tools/eh_art/lodge_fields.rb (rendered in memory, whitelisted fields only).
"""
import copy
import json
import os
import subprocess
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(ROOT / "scripts"))
import generate_rooms as G  # noqa: E402
import lodge_rooms as L  # noqa: E402

L.register(G)

_CACHE = {}


def fields(sea_hold=True):
    if sea_hold not in _CACHE:
        cmd = ["/usr/bin/ruby", "-rerb", str(ROOT / "tools" / "eh_art" / "lodge_fields.rb"),
               str(ROOT / "scenarios" / "eh_lodge" / "scenario.json.erb")]
        if not sea_hold:
            cmd.append("--sea-hold=false")
        env = {k: v for k, v in os.environ.items() if not k.startswith(("BUNDLE", "RUBY", "GEM"))}
        _CACHE[sea_hold] = json.loads(subprocess.run(cmd, capture_output=True, text=True, check=True, env=env, cwd=ROOT).stdout)
    return _CACHE[sea_hold]


def objs(room, name):
    return [(o["id"], float(o["x"]), float(o["y"]), float(o.get("width") or 0), float(o.get("height") or 0),
             json.dumps(o.get("properties"), sort_keys=True))
            for layer in room["layers"] if layer["name"] == name for o in layer["objects"]]


def layer(room, name):
    return next(x for x in room["layers"] if x["name"] == name)


class ArtBuilders(unittest.TestCase):
    def test_every_room_has_an_art_entry(self):
        self.assertEqual(set(L.ART), set(fields()["rooms"]))
        for rid, spec in L.ART.items():
            self.assertIn(spec["old"], L.BUILDERS, rid)
            self.assertEqual(spec["type"], spec["old"].replace("room_lodge_", "room_eh_lodge_"))

    def test_slots_and_collisions_match_the_old_map_exactly(self):
        for rid, spec in L.ART.items():
            old, new = L.BUILDERS[spec["old"]](), L.build_art(spec["old"])
            for name in ("conditional_items", "conditional_table_items", "table_items", "tables", "Object Layer 1"):
                o, n = objs(old, name), objs(new, name)
                if name == "Object Layer 1" and spec["shell"]:
                    # a shell room may add collisions (the new sea column, the bases under props), never lose one
                    self.assertEqual(o, n[:len(o)], f"{rid} {name}")
                else:
                    self.assertEqual(o, n, f"{rid} {name}")

    def test_art_mode_is_off_afterwards_and_old_builders_are_unchanged(self):
        before = {k: json.dumps(b(), sort_keys=True) for k, b in L.BUILDERS.items()}
        for spec in L.ART.values():
            L.build_art(spec["old"])
        self.assertFalse(L._ART_MODE)
        self.assertEqual(before, {k: json.dumps(b(), sort_keys=True) for k, b in L.BUILDERS.items()})

    def test_default_run_builds_no_art_types(self):
        regs = L.register(G)
        self.assertEqual(set(regs), set(L.BUILDERS))
        self.assertFalse([k for k in regs if k.startswith("room_eh_lodge")])
        art = L.register_art(G)
        self.assertEqual(set(art), {s["type"] for s in L.ART.values()} | set(L.PICKS_TYPES))
        main_src = (ROOT / "scripts" / "generate_rooms.py").read_text()
        self.assertIn("art_builders = lodge_rooms.register_art", main_src)
        self.assertNotIn("builders.update(art_builders)", main_src)
        self.assertNotIn("builders.update(lodge_rooms.register_art", main_src)

    def test_widen_adds_one_floor_column_and_keeps_the_east_wall_last(self):
        for rid, spec in L.ART.items():
            old, new = L.BUILDERS[spec["old"]](), L.build_art(spec["old"])
            ow, nw, h = spec["old_w"], spec["w"], spec["h"]
            self.assertEqual((old["width"], new["width"], new["height"]), (ow, nw, h), rid)
            for name in ("walls", "room", "doors"):
                o, n = layer(old, name)["data"], layer(new, name)["data"]
                self.assertEqual((len(o), len(n)), (ow * h, nw * h), f"{rid} {name}")
                if name == "room" and spec["shell"]:
                    continue    # a shell room has its own identity-gid sheet; the other layers are checked
                for row in range(h):
                    orow, nrow = o[row * ow:(row + 1) * ow], n[row * nw:(row + 1) * nw]
                    self.assertEqual(nrow[:ow - 1], orow[:ow - 1], f"{rid} {name} row {row}")
                    self.assertEqual(nrow[nw - 1], orow[ow - 1], f"{rid} {name} east wall row {row}")
                    self.assertEqual(nrow[ow - 1], 0 if name == "doors" else orow[ow - 2], f"{rid} {name} new column")

    def test_e_lane(self):
        self.assertEqual(L.e_lane(10), (228, 288))
        self.assertEqual(L.E_LANE_11, (260, 320))
        self.assertEqual(L.e_lane(20), (548, 608))
        self.assertEqual(L.e_lane(21), (580, 640))

    def test_shell_swap_refuses_a_wrong_size_sheet(self):
        import tempfile
        from PIL import Image
        with tempfile.TemporaryDirectory() as d:
            Image.new("RGBA", (320, 320)).save(os.path.join(d, "shell_x.png"))
            with self.assertRaises(AssertionError):
                L._use_shell(L.BUILDERS["room_lodge_porch"](), "shell_x", 11, 10, d)
            Image.new("RGBA", (352, 320)).save(os.path.join(d, "shell_y.png"))
            room = L._widen(L.BUILDERS["room_lodge_porch"](), 11)
            L._use_shell(room, "shell_y", 11, 10, d)
            self.assertEqual(len(layer(room, "room")["data"]), 110)

    def test_props_are_sized_from_the_png_and_get_a_base_collision(self):
        import tempfile
        from PIL import Image
        with tempfile.TemporaryDirectory() as d:
            Image.new("RGBA", (11, 40)).save(os.path.join(d, "k1.png"))
            room = L._widen(L.BUILDERS["room_lodge_porch"](), 11)
            n_col = len(layer(room, "Object Layer 1")["objects"])
            spec = {"props": [{"key": "k1", "x": 100, "y_top": 60, "layer": "items", "base": 8}]}
            placed = L._art_props(None, room, spec, d)
            self.assertEqual(placed, [("k1", 100, 60, 11, 40)])
            self.assertEqual(len(layer(room, "Object Layer 1")["objects"]), n_col + 1)
            self.assertEqual(room["tilesets"][-1]["name"], "objects/eh_lodge_props")
            ids = [o["id"] for lyr in room["layers"] if lyr["type"] == "objectgroup" for o in lyr["objects"]]
            self.assertEqual(len(ids), len(set(ids)))


def clear_rects(rid, spec, f, room_json):
    r = f["rooms"][rid]
    conns = {}
    for d in r["connections"]:
        conns[d] = r["connections"][d]
    return L.keep_clear_rects(rid, room_json, r.get("npcs", []), conns, spec["w"])


class Fixtures(unittest.TestCase):
    def _lights(self, rid, f):
        lg = L.moved_lights(rid, f["rooms"][rid].get("lighting") or {})
        return lg.get("lights", [])

    def test_light_moves_are_applied_and_the_vestry_has_none(self):
        f = fields()
        self.assertEqual([(l["x"], l["y"]) for l in self._lights("lodge_quay", f)][:2], [(7.5, 2.5), (14.3, 2.5)])
        self.assertEqual([l["y"] for l in self._lights("lodge_sea_steps", f)][:2], [1.7, 1.7])
        self.assertFalse([k for k in L.LIGHT_MOVES if k[0] == "lodge_vestry"])
        self.assertEqual(round(1.7 * 32), 54)

    def test_fixtures_against_slots_npcs_bands_lanes_and_overlap_rows(self):
        problems, unexpected_pass = [], []
        for sea_hold in (True, False):
            f = fields(sea_hold)
            for rid, fxs in L.FIXTURES.items():
                spec = L.ART[rid]
                room_json = L.build_art(spec["old"])
                clear = clear_rects(rid, spec, f, room_json)
                lights = self._lights(rid, f)
                for fx in fxs:
                    lt = lights[fx["light"]]
                    probs = L.check_fixture(fx, (lt["x"] * 32, lt["y"] * 32), clear)
                    tag = f"{rid}/{fx['id']} (sea hold {sea_hold})"
                    if fx["expect"]:
                        if not any(fx["expect"] in p for p in probs):
                            unexpected_pass.append(f"{tag}: pinned failure '{fx['expect']}' no longer happens: {probs}")
                    elif probs:
                        problems.append(f"{tag}: {probs}")
        self.assertEqual(problems, [])
        self.assertEqual(unexpected_pass, [])

    def test_sea_steps_torch_options(self):
        """The full A2a torch (flame centre (10, 9)) cannot hang under the back wall at the agreed light (y 54):
        its box ends at y 90. Option (b), the short torch, passes at the same light; option (a), the full torch
        with the light 0.6 tile higher, passes too."""
        full = {"size": (16, 35), "flame": (10, 9), "kind": "wall", "base": 0}
        self.assertEqual(L.check_fixture(full, (3.6 * 32, 1.7 * 32), []), ["wall box bottom below y 64"])
        short = L.FIXTURES["lodge_sea_steps"][0]
        box = L.fixture_box(short, (3.6 * 32, 1.7 * 32))
        self.assertLessEqual(box[1] + box[3], L.BACK_WALL_PX)
        self.assertEqual(L.check_fixture(short, (3.6 * 32, 1.7 * 32), []), [])
        for fx in L.TORCH_OPTION_A["fixtures"]:
            lt = L.TORCH_OPTION_A["moves"][("lodge_sea_steps", fx["light"])]
            self.assertEqual(L.check_fixture(fx, (lt[0] * 32, lt[1] * 32), []), [], fx["id"])

    def test_placed_torch_boxes_match_the_fixture_rule(self):
        spec = L.ART["lodge_sea_steps"]
        tops = {(p["x"], p["y_top"]) for p in spec["props"] if p["key"] == "torch-eh_lodge_wall_short"}
        for fx, pt in zip(L.FIXTURES["lodge_sea_steps"], [(3.6, 1.7), (7.1, 1.7)]):
            box = L.fixture_box(fx, (pt[0] * 32, pt[1] * 32))
            self.assertTrue(any(abs(x - box[0]) <= 1 and abs(y - box[1]) <= 1 for x, y in tops), (box, tops))

    def test_check_fixture_catches_each_rule(self):
        fx = {"size": (10, 10), "flame": (5, 5), "kind": "wall", "base": 0}
        self.assertEqual(L.check_fixture(fx, (50, 30), []), [])
        self.assertTrue(L.check_fixture(fx, (50, 62), []))            # bottom below the wall
        self.assertTrue(L.check_fixture(fx, (50, 2), []))             # top above the room
        self.assertTrue(L.check_fixture(fx, (50, 30), [("slot 1", (48, 28, 4, 4))]))
        far = dict(fx, flame=(5, 5))
        far_box = L.fixture_box(far, (50, 30))
        self.assertEqual(far_box, (45, 25, 10, 10))


class Echo(unittest.TestCase):
    def _words(self):
        words = set()
        for sea_hold in (True, False):
            for r in fields(sea_hold)["rooms"].values():
                for o in r.get("objects", []):
                    for s in (o["id"], o["name"], o["type"], o.get("sprite") or ""):
                        words |= L.echo_words(s.replace("_", " "))
                for n in r.get("npcs", []):
                    words |= L.echo_words(n["name"] or "")
        return words

    def test_allow_list_is_the_agreed_set_with_reasons_and_never_bench(self):
        self.assertEqual(set(L.ECHO_ALLOW), {"net", "desk", "stand", "table", "crate", "cask"})
        self.assertTrue(all(len(v) > 10 for v in L.ECHO_ALLOW.values()))
        self.assertNotIn("bench", L.ECHO_ALLOW)

    def test_bench_would_be_flagged(self):
        self.assertEqual(L.echo_problems("oak_bench", "", {"bench", "post"}), ["bench"])

    def test_every_prop_key_and_look_echoes_nothing_outside_the_allow_list(self):
        words = self._words()
        for key, look in L.PROP_LOOKS.items():
            # the player sees the look, never the texture key (torch-eh_lodge_wall shares "wall" with the hall's
            # "Spare wall port" but nobody reads the key), so the check runs on the look
            self.assertEqual(L.echo_problems("", look, words), [], key)

    def test_the_quay_lantern_family_is_iron_pole_lantern_never_post(self):
        look = L.PROP_LOOKS["eh_lodge_iron_pole_lantern"]
        self.assertIn("iron pole lantern", look)
        for key, lk in L.PROP_LOOKS.items():
            self.assertNotIn("post", key.split("_"), key)
            self.assertNotIn("lamp", key)
            self.assertNotIn("post", lk.lower().split(), key)

    def test_m10_no_prop_key_equals_or_starts_with_an_object_type(self):
        types = {o["type"] for sh in (True, False) for r in fields(sh)["rooms"].values() for o in r.get("objects", [])}
        for key in list(L.PROP_LOOKS) + [p["key"] for s in L.ART.values() for p in s["props"]]:
            self.assertEqual(L.prop_type_clash(key, types), [], key)
        self.assertEqual(L.prop_type_clash("notes_stand", {"notes", "pc"}), ["notes"])

    def test_m2_every_placed_prop_key_has_a_load_image(self):
        game_js = (ROOT / "public" / "break_escape" / "js" / "core" / "game.js").read_text()
        placed = sorted({p["key"] for s in L.ART.values() for p in s["props"]})
        self.assertEqual(L.missing_loads(placed, game_js), [])
        self.assertEqual(L.missing_loads(["zz_not_loaded"], game_js), ["zz_not_loaded"])


if __name__ == "__main__":
    unittest.main()
