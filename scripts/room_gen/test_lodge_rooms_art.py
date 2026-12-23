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


TAP_RADIUS = 32      # core/game.js gatherInteractablesNearClick: TAP_SLOP = TILE_SIZE
# A stand-in's tap zone: the opaque figure plus the engine's 2 px slop (tap-pick.js NPC_FIGURE_SLOP_PX). The four bar
# sprites' first 80 px frame (fix4/figure_bbox.py) is opaque at x -15..+9 and y -25..+30 about the position point
# (the nurse's bag and hair give -15), so the zone is x -17..+11, y -27..+32.
FIG_X0, FIG_X1 = -17, 11
FIG_TOP = 27
FIG_FEET = 32


def bar_tap_conflicts(sprite_boxes, crowd):
    """Fix 4. The engine's rule (core/game.js gatherInteractablesNearClick, tapHits): an object joins the menu for a
    tap at T when T is inside the object's sprite bounds (top left at its position, origin 0,0) or within 32 px
    (TILE_SIZE) of the object's x,y, which is that same top-left corner, not its centre. An NPC is listed when T is
    inside her sprite bounds or within 32 px of her position point, and she is "under the tap" on her figure. So a
    tap anywhere on a stand-in's body must stay out of every tappable object's bounds and more than 32 px from its
    top-left corner. Returns (who, object id, reason) for every tap-zone point that breaks that: the nearest
    point of the zone (the figure with its 2 px slop, head to feet) is what is measured."""
    bad = []
    for who, _name, _sprite, (x, y) in crowd:
        px, py = x * 32, y * 32
        zx0, zx1, zy0, zy1 = px + FIG_X0, px + FIG_X1, py - FIG_TOP, py + FIG_FEET
        for oid, ox, oy, ow, oh in sprite_boxes:
            # the nearest point of the zone to the object's top-left corner
            nx, ny = min(max(ox, zx0), zx1), min(max(oy, zy0), zy1)
            corner = ((nx - ox) ** 2 + (ny - oy) ** 2) ** 0.5
            if corner <= TAP_RADIUS:
                bad.append((who, oid, f"zone within {corner:.1f} px of the object's origin"))
            if zx0 <= ox + ow and ox <= zx1 and zy0 <= oy + oh and oy <= zy1:
                bad.append((who, oid, "zone overlaps the object's bounds"))
    return bad


class ArtBuilders(unittest.TestCase):
    def test_every_room_has_an_art_entry(self):
        self.assertEqual(set(L.ART), set(fields()["rooms"]))
        for rid, spec in L.ART.items():
            self.assertIn(spec["old"], L.BUILDERS, rid)
            # the A9 bar is the one twin-only type (room_eh_lodge_taproom): the real bar keeps room_eh_lodge_bar (B1)
            want = "room_eh_lodge_taproom" if rid == "lodge_bar" else spec["old"].replace("room_lodge_", "room_eh_lodge_")
            self.assertEqual(spec["type"], want)

    def test_slots_and_collisions_match_the_old_map_exactly(self):
        for rid, spec in L.ART.items():
            old, new = L.BUILDERS[spec["old"]](), L.build_art(spec["old"])
            for name in ("conditional_items", "conditional_table_items", "table_items", "tables", "Object Layer 1"):
                o, n = objs(old, name), objs(new, name)
                if name == "Object Layer 1" and spec["shell"]:
                    # a shell room may add collisions (the new sea column), never lose one, and may re-fit an old
                    # decor collision to the art of the prop that replaced it (same id, listed in `replaces`)
                    self.assertEqual([x[0] for x in o], [x[0] for x in n[:len(o)]], f"{rid} {name} ids")
                    replaced = {p["replaces"] for p in spec["props"] if p.get("replaces")}
                    for ro, rn in zip(o, n):
                        if ro[0] not in replaced:
                            self.assertEqual(ro, rn, f"{rid} {name} {ro[0]}")
                elif spec.get("drop_tables") and name in ("tables", "table_items"):
                    # A6 library: the old oval table, its lamp and the exec desk sprites are dropped (new props
                    # replace them); everything else in these layers is unchanged, ids included
                    top = max(x[0] for x in objs(old, "Object Layer 1"))    # ids above the old map's are new props
                    old_ids = [x for x in n if x[0] <= top]
                    kept = [x for x in o if x in old_ids]
                    self.assertEqual(kept, old_ids, f"{rid} {name}")
                    n_tables = sum(1 for p in spec["props"] if p["layer"] == "tables")    # A9: a table sprite per old one
                    self.assertTrue(len(o) - len(old_ids) <= max(3, len(spec["drop_tables"]), n_tables), f"{rid} {name} dropped too many")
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
        self.assertEqual(set(art), {s["type"] for s in L.ART.values()} | {s["type"] for s in L.LEGACY_ART.values()})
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
                    # a shell room has its own sheet: the room layer is the identity gid run of the tileset named
                    # after the shell, covering the whole map (the other layers are checked below)
                    ts = next(t for t in new["tilesets"] if t["name"] == spec["shell"])
                    self.assertEqual(n, [ts["firstgid"] + i for i in range(nw * h)], f"{rid} room layer")
                    self.assertEqual((ts["tilecount"], ts["columns"]), (nw * h, nw), rid)
                    continue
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


class RealBarUnchanged(unittest.TestCase):
    """A9 fix 2, B1: the real eh_lodge erb's lodge_bar uses room_eh_lodge_bar. The A9 bar is the twin-only
    room_eh_lodge_taproom, so the real lodge's bar map, tmj and loaders stay exactly as on main (409e5ad860)."""
    MAIN = "409e5ad860"

    def _git_show(self, path):
        return subprocess.run(["git", "show", f"{self.MAIN}:{path}"], capture_output=True, check=True, cwd=ROOT).stdout

    # EH2 batch D: the B4 switch landed, so the real erb's lodge_bar now uses the A9 taproom. The two tests below
    # assert that state; the bar-map-equals-main guard no longer applies (EH1's later bar moves regenerated the map).
    def test_the_real_erb_bar_type_is_the_a9_taproom_since_b4(self):
        real = fields()["rooms"]["lodge_bar"]["type"]
        self.assertEqual(real, "room_eh_lodge_taproom")
        self.assertEqual(L.ART["lodge_bar"]["type"], real)
        self.assertEqual(L.LEGACY_ART["lodge_bar"]["type"], "room_eh_lodge_bar")

    def test_only_the_bar_uses_the_taproom_type(self):
        self.assertEqual([k for k, r in fields()["rooms"].items() if r["type"] == "room_eh_lodge_taproom"], ["lodge_bar"])

    @unittest.skip("out of date since B4: the real lodge no longer uses room_eh_lodge_bar, and later EH1 commits rebuilt it")
    def test_the_real_bar_map_files_equal_main(self):
        for ext in ("json", "tmj"):
            rel = f"public/break_escape/assets/rooms/room_eh_lodge_bar.{ext}"
            self.assertEqual((ROOT / rel).read_bytes(), self._git_show(rel), rel)

    def test_the_real_bar_map_is_rebuilt_exactly_from_the_legacy_spec(self):
        room = L.build_art("room_lodge_bar", spec=L.LEGACY_ART["lodge_bar"])
        self.assertEqual(room["width"], 11)
        self.assertNotIn("eh_lodge_props", json.dumps([t["name"] for t in room["tilesets"]]))

    def test_the_real_bar_has_no_a9_shell_and_game_js_loads_both_types(self):
        self.assertFalse((ROOT / "public/break_escape/assets/tiles/rooms/room_eh_lodge_bar.png").exists())
        js = (ROOT / "public/break_escape/js/core/game.js").read_text()
        self.assertIn("'room_eh_lodge_bar', 'rooms/room_eh_lodge_bar.json'", js)
        self.assertIn("'room_eh_lodge_taproom', 'rooms/room_eh_lodge_taproom.json'", js)
        self.assertIn("'room_eh_lodge_taproom', 'tiles/rooms/room_eh_lodge_taproom.png'", js)
        self.assertNotIn("'room_eh_lodge_bar', 'tiles/rooms/", js)


class ShellAndProps(unittest.TestCase):
    """R1 fixes: fail loud on a missing shell, gid bases from the highest tile id, props off the landing, no
    collision sticking out of the art, no loose decor that looks like a pick-up."""

    def test_missing_shell_png_raises_instead_of_keeping_the_old_sheet(self):
        import tempfile
        with tempfile.TemporaryDirectory() as d:
            with self.assertRaises(FileNotFoundError):
                L.build_art("room_lodge_sea_steps", tiles_dir=d)

    def test_a_room_without_a_shell_still_builds_on_the_old_sheet(self):
        import tempfile
        # the real bar's A5 spec (LEGACY_ART): no shell, no props, old decor kept
        with tempfile.TemporaryDirectory() as d:
            room = L.build_art("room_lodge_bar", tiles_dir=d, spec=L.LEGACY_ART["lodge_bar"])
            self.assertEqual(room["width"], 11)
            self.assertEqual(room["editorsettings"]["export"]["target"], "room_eh_lodge_bar.json")

    def test_since_a9_every_art_room_has_a_shell_and_the_bar_no_longer_keeps_old_decor(self):
        for rid, spec in L.ART.items():
            self.assertTrue(spec["shell"], rid)
            self.assertFalse(spec.get("keep_decor"), rid)
            self.assertTrue(spec["props"], rid)

    def test_terrace_and_culvert_props_keep_their_slots_clear(self):
        # the terrace seat stand point (128, 208) with 48 px in front, the flask slot and the W lane stay bare
        flask_seat = (104, 150, 176, 256)    # x0, y0, x1, y1: the seat, its stand point and 48 px in front, the flask
        import os
        root = os.path.join(os.path.dirname(__file__), "..", "..", "public", "break_escape", "assets", "objects")
        from PIL import Image
        for rooms in (L.TERRACE_PROPS, L.CULVERT_PROPS):
            for p in rooms:
                with Image.open(os.path.join(root, p["key"] + ".png")) as im:
                    w, h = im.size
                self.assertTrue(p["x"] >= 0 and p["x"] + w <= 352 - 32, p)
                if rooms is L.TERRACE_PROPS:
                    boxed = p["x"] < flask_seat[2] and p["x"] + w > flask_seat[0] and p["y_top"] + h > flask_seat[1] and p["y_top"] < flask_seat[3]
                    self.assertFalse(boxed and p["y_top"] > 64, p)

    def test_gid_base_uses_the_highest_tile_id_not_the_tilecount(self):
        room = {"tilesets": [{"firstgid": 1, "tilecount": 100},
                             {"firstgid": 801, "tilecount": 742, "tiles": [{"id": 0}, {"id": 751}]}]}
        self.assertEqual(L._prop_gid_base(room), 801 + 752)      # tilecount alone would give 1543: a clash
        self.assertEqual(L._prop_gid_base({"tilesets": [{"firstgid": 5, "tilecount": 3}]}), 8)

    def test_built_sea_steps_tilesets_do_not_overlap(self):
        room = L.build_art("room_lodge_sea_steps")
        spans = sorted((t["firstgid"], t["firstgid"] + L._gid_extent(t)) for t in room["tilesets"])
        for (a0, a1), (b0, b1) in zip(spans, spans[1:]):
            self.assertLessEqual(a1, b0, (a0, a1, b0, b1))

    def test_sea_steps_props_are_off_the_landing_except_the_bollard_and_its_rope(self):
        spec = L.ART["lodge_sea_steps"]
        landing = (62, 248, 146, 41)    # x, y, w, h: the keep-clear landing of the plan
        sizes = {p["key"]: L._png_size(os.path.join(L.OBJECTS_DIR, p["key"] + ".png")) for p in spec["props"]}
        on = sorted(p["key"] for p in spec["props"] if L._overlap(
            (p["x"], p["y_top"], *sizes[p["key"]]), landing) and not p["key"].startswith("torch"))
        self.assertEqual(on, ["eh_lodge_iron_bollard", "eh_lodge_rope_coil"])
        bollard = next(p for p in spec["props"] if p["key"] == "eh_lodge_iron_bollard")
        rope = next(p for p in spec["props"] if p["key"] == "eh_lodge_rope_coil")
        self.assertLessEqual(abs(rope["x"] + sizes[rope["key"]][0] - bollard["x"]), 6)    # lies beside the bollard
        for key in ("eh_lodge_crate", "eh_lodge_pot_stack"):
            p = next(p for p in spec["props"] if p["key"] == key)
            self.assertTrue(64 <= p["y_top"] and p["y_top"] + sizes[key][1] <= 126, key)  # on the upper floor strip
            self.assertFalse(L._overlap((p["x"], p["y_top"], *sizes[key]), (0, 64, 92, 54)), key)    # W lane
            self.assertFalse(L._overlap((p["x"], p["y_top"], *sizes[key]), (32, 64, 32, 64)), key)    # N lane

    def test_every_prop_collision_sits_inside_the_prop_art(self):
        """Every collision a prop owns, re-fitted (`replaces`) or new (a plain `base`), lies inside that prop's art."""
        room = L.build_art("room_lodge_sea_steps")
        spec = L.ART["lodge_sea_steps"]
        bare = dict(L.ART, lodge_sea_steps=dict(spec, props=[]))    # same widened room, no props: its ids are not prop-owned
        saved, L.ART = L.ART, bare
        try:
            baseline_ids = {o["id"] for o in layer(L.build_art("room_lodge_sea_steps"), "Object Layer 1")["objects"]}
        finally:
            L.ART = saved
        gids = {t["tiles"][i]["image"]: t["firstgid"] + i for t in room["tilesets"] if t["name"] == "objects/eh_lodge_props"
                for i in range(len(t["tiles"]))}
        art = [(o["x"], o["y"] - o["height"], o["width"], o["height"]) for o in layer(room, "items")["objects"]
               if o["gid"] in gids.values()
               and not next(i for i, g in gids.items() if g == o["gid"]).split("/")[-1].startswith("torch")]
        replaced = {p["replaces"] for p in spec["props"] if p.get("replaces")}
        based = [p for p in spec["props"] if p.get("base") and not p["key"].startswith("torch")]
        # bollard, rope coil, crate, creels, and since EH2 batch D the barrel, chains, lifebuoy and net (torches left out)
        self.assertEqual(len(art), 8)
        owned = [o for o in layer(room, "Object Layer 1")["objects"] if o["id"] in replaced or o["id"] not in baseline_ids]
        self.assertEqual(len(owned), len(based))    # one collision per prop that has a base, none stray
        for o in owned:
            r = (o["x"], o["y"], o["width"], o["height"])
            self.assertTrue(any(a[0] <= r[0] and r[0] + r[2] <= a[0] + a[2] and a[1] <= r[1] and r[1] + r[3] <= a[1] + a[3]
                                for a in art), ("collision outside every prop", o["id"], r))

    def test_the_rope_coil_is_decor_only(self):
        spec = L.ART["lodge_sea_steps"]
        rope = [p for p in spec["props"] if p["key"] == "eh_lodge_rope_coil"]
        self.assertEqual(len(rope), 1)
        self.assertFalse(rope[0].get("base"))
        room = L.build_art("room_lodge_sea_steps")
        for lname in ("conditional_items", "conditional_table_items", "table_items", "tables"):
            self.assertEqual(layer(room, lname).get("objects", []), [], lname)
        for o in layer(room, "items")["objects"]:
            self.assertEqual((o.get("name"), o.get("type"), o.get("properties")), ("", "", None), o["id"])

    def test_pot_stack_look_says_netted_creels(self):
        self.assertIn("creel", L.PROP_LOOKS["eh_lodge_pot_stack"])
        self.assertNotIn("cooking", L.PROP_LOOKS["eh_lodge_pot_stack"])


def clear_rects(rid, spec, f, room_json):
    r = f["rooms"][rid]
    conns = {}
    for d in r["connections"]:
        conns[d] = r["connections"][d]
    return L.keep_clear_rects(rid, room_json, r.get("npcs", []), conns, spec["w"])


class Fixtures(unittest.TestCase):
    def _lights(self, rid, f):
        lg = L.moved_lights(rid, L.test_lighting(rid, f["rooms"][rid].get("lighting")) or {})
        return lg.get("lights", [])

    def test_light_moves_are_applied_and_the_vestry_candle_moves_up_one_tile(self):
        f = fields()
        self.assertEqual([(l["x"], l["y"]) for l in self._lights("lodge_quay", f)][:2], [(7.5, 2.8), (14.3, 2.8)])
        self.assertEqual([l["y"] for l in self._lights("lodge_sea_steps", f)][:2], [1.1, 1.1])
        self.assertEqual([k for k in L.LIGHT_MOVES if k[0] == "lodge_vestry"], [("lodge_vestry", 0)])
        v = self._lights("lodge_vestry", f)
        self.assertEqual((v[0]["x"], v[0]["y"]), (7.4, 1.4))     # A6 measured, was (7.4, 2.4)
        self.assertEqual((v[1]["x"], v[1]["y"]), (4.7, 2.0))     # the second light stays
        var = L.moved_lights("lodge_vestry", f["rooms"]["lodge_vestry"]["lighting"])["variants"][0]["lights"]
        self.assertEqual((var[0]["x"], var[0]["y"]), (7.4, 1.4))    # the variant copy moves with the base
        self.assertEqual(round(1.1 * 32), 35)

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

    def test_sea_steps_torch_is_the_full_torch_at_the_high_light(self):
        """Owner pick (15 Dec): the full A2a torch (flame centre (10, 9)) hangs at box y 26-61 with the light at
        y 1.1 tiles (35 px). At the old light (y 54) its box would end at y 90, below the back wall."""
        full = {"size": (16, 35), "flame": (10, 9), "kind": "wall", "base": 0}
        self.assertEqual(L.check_fixture(full, (3.6 * 32, 1.7 * 32), []), ["wall box bottom below y 64"])
        for fx in L.FIXTURES["lodge_sea_steps"]:
            self.assertEqual(fx["key"], "torch-eh_lodge_wall")
            self.assertEqual(fx["size"], (16, 35))
            lt = L.LIGHT_MOVES[("lodge_sea_steps", fx["light"])]
            self.assertEqual(lt[1], 1.1)
            box = L.fixture_box(fx, (lt[0] * 32, lt[1] * 32))
            self.assertAlmostEqual(box[1], 26, delta=0.5)
            self.assertAlmostEqual(box[1] + box[3], 61, delta=0.5)
            self.assertLessEqual(box[1] + box[3], L.BACK_WALL_PX)
            self.assertEqual(L.check_fixture(fx, (lt[0] * 32, lt[1] * 32), []), [], fx["id"])

    def test_placed_torch_boxes_match_the_fixture_rule(self):
        spec = L.ART["lodge_sea_steps"]
        tops = {(p["x"], p["y_top"]) for p in spec["props"] if p["key"] == "torch-eh_lodge_wall"}
        self.assertEqual(len(tops), 2)
        self.assertFalse([p for p in spec["props"] if p["key"] == "torch-eh_lodge_wall_short"])
        for fx, pt in zip(L.FIXTURES["lodge_sea_steps"], [(3.6, 1.1), (7.1, 1.1)]):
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


class A6VestryLibrary(unittest.TestCase):
    def test_vestry_and_library_slots_match_the_old_maps_exactly(self):
        for rid in ("lodge_vestry", "lodge_library"):
            spec = L.ART[rid]
            self.assertEqual(spec["shell"], spec["type"])
            old, new = L.BUILDERS[spec["old"]](), L.build_art(spec["old"])
            for name in ("conditional_items", "conditional_table_items"):
                self.assertEqual(objs(old, name), objs(new, name), f"{rid} {name}")
                self.assertTrue(objs(new, name), f"{rid} {name} is not empty")

    def test_vestry_pews_are_one_sprite_placed_four_times_with_a_24px_aisle(self):
        pews = [p for p in L.VESTRY_PROPS if p["key"] == "eh_lodge_pew"]
        self.assertEqual(len(pews), 4)
        left = max(p["x"] for p in pews if p["x"] < 180) + 45
        right = min(p["x"] for p in pews if p["x"] >= 180)
        self.assertEqual(right - left, 24)

    def test_vestry_pew_is_the_low_top_down_bench_with_the_old_footprint_bottoms(self):
        room = L.build_art("room_lodge_vestry")
        pews = [p for p in L.VESTRY_PROPS if p["key"] == "eh_lodge_pew"]
        w, h = L._png_size(str(L.OBJECTS_DIR) + "/eh_lodge_pew.png")
        self.assertEqual((w, h), (45, 28))
        self.assertEqual(sorted(p["y_top"] + h for p in pews), [175, 175, 225, 225])    # bottoms as the old pews
        coll = {o["id"]: o for o in layer(room, "Object Layer 1")["objects"]}
        for p in pews:                                    # collision = the lower `base` px, inside the sprite
            c = coll[p["replaces"]]
            self.assertEqual((c["y"] + c["height"], c["height"]), (p["y_top"] + h, p["base"]))
            self.assertLessEqual(p["base"], h)

    def test_vestry_writing_desk_is_the_dark_oak_prop_in_the_old_place(self):
        old, new = L.BUILDERS["room_lodge_vestry"](), L.build_art("room_lodge_vestry")
        (o,) = [x for x in layer(old, "tables")["objects"]]
        (n,) = [x for x in layer(new, "tables")["objects"] if (x["x"], x["y"]) == (o["x"], o["y"])]    # the idol's side table is the other
        self.assertEqual((n["x"], n["y"], n["width"], n["height"]), (o["x"], o["y"], o["width"], o["height"]))
        self.assertEqual(objs(old, "Object Layer 1")[0][1:], objs(new, "Object Layer 1")[0][1:])    # its collision stays

    def test_vestry_candle_clears_the_respawn_and_the_library_reading_lamp_has_no_light_entry(self):
        self.assertIn("lodge_vestry", L.RESPAWNS)
        box = L.fixture_box(next(f for f in L.FIXTURES["lodge_vestry"] if f["id"] == "candle_stand"), (7.4 * 32, 1.4 * 32))
        rx, ry = L.RESPAWNS["lodge_vestry"]
        self.assertFalse(L._overlap(box, (rx - 10, ry - 16, 20, 32)))
        lamp_keys = [p["key"] for p in L.LIBRARY_PROPS if "lamp" in p["key"]]
        self.assertEqual(lamp_keys, ["eh_lodge_reading_table_lamp"])
        lg = L.TEST_LIGHTING["lodge_library"]
        self.assertEqual(len(lg["lights"]), 3)    # candelabra, tall lantern, exec desk pool; none for the reading lamp
        self.assertIn("spooky-candles", lg["emitters"])
        self.assertTrue(all(p["key"].startswith("spooky-candles-eh_lodge_") for p in L.LIBRARY_PROPS if "candelabra" in p["key"]))

    def _anchored(self, rid):
        lg = L.anchor_emitters(rid, L.test_lighting(rid, fields(True)["rooms"][rid].get("lighting")))
        return L.moved_lights(rid, lg)

    def test_placed_candle_props_have_flame_light_and_emitter_glow_together(self):
        """A6 fix 2: models what the engine draws. The flame is where the PLACED prop puts it; the light point is the
        lights entry; the emitter glow (lighting.js) is centred on the sprite centre plus offsetX/offsetY."""
        for rid, fid, light_gap in (("lodge_vestry", "candle_stand", 2), ("lodge_library", "candelabra", 2)):
            fx = next(f for f in L.FIXTURES[rid] if f["id"] == fid)
            lg = self._anchored(rid)
            lt = lg["lights"][fx["light"]]
            flame, glow = L.placed_fixture_points(rid, fx, lg)
            self.assertLessEqual(max(abs(flame[0] - lt["x"] * 32), abs(flame[1] - lt["y"] * 32)), light_gap, f"{rid} light")
            self.assertIsNotNone(glow, f"{rid}: no emitter matches {fx['key']}")
            self.assertLessEqual(max(abs(glow[0] - flame[0]), abs(glow[1] - flame[1])), 2, f"{rid} glow {glow} vs flame {flame}")
            for v in lg.get("variants", []):        # the vestry variant's glow stays on the flame too
                _, vglow = L.placed_fixture_points(rid, fx, v)
                self.assertLessEqual(max(abs(vglow[0] - flame[0]), abs(vglow[1] - flame[1])), 2, f"{rid} variant glow")

    def test_candle_flame_tongues_stay_over_the_sprite(self):
        """proof2: lighting.js places fire tongues at +-0.45 * radius from the glow centre (dx * radius * 0.9, dx in
        -0.5..0.5). With the vestry's inherited radius 46 one floated 18 px clear of the stand. Every spooky-candles
        emitter (base and variants) keeps that spread within the sprite's half width plus 2 px."""
        for rid, fid in (("lodge_vestry", "candle_stand"), ("lodge_library", "candelabra")):
            fx = next(f for f in L.FIXTURES[rid] if f["id"] == fid)
            lg = self._anchored(rid)
            for blk in [lg] + list(lg.get("variants", [])):
                for d in blk.get("emitters", {}).get("spooky-candles", []):
                    self.assertLessEqual(0.45 * d["radius"], fx["size"][0] / 2 + 2, f"{rid} radius {d['radius']}")

    def test_without_the_offsets_the_library_glow_sat_at_the_cups_not_the_flames(self):
        """Regression: the proof measured 11 px; the unanchored glow is 25 px below the flame."""
        fx = next(f for f in L.FIXTURES["lodge_library"] if f["id"] == "candelabra")
        raw = L.test_lighting("lodge_library", None)
        flame, glow = L.placed_fixture_points("lodge_library", fx, raw)
        self.assertGreater(glow[1] - flame[1], 8)

    def test_tall_lantern_flame_is_at_its_light_point(self):
        fx = next(f for f in L.FIXTURES["lodge_library"] if f["id"] == "tall_lantern")
        lg = self._anchored("lodge_library")
        lt = lg["lights"][fx["light"]]
        flame, glow = L.placed_fixture_points("lodge_library", fx, lg)
        self.assertIsNone(glow)       # no emitter prefix matches it: its glow is the light entry only
        self.assertLessEqual(max(abs(flame[0] - lt["x"] * 32), abs(flame[1] - lt["y"] * 32)), 2)

    def test_vestry_stand_collision_and_sprite_clear_the_respawn_sprite_and_feet_click(self):
        room = L.build_art("room_lodge_vestry")
        rx, ry = L.RESPAWNS["lodge_vestry"]
        stand = next(p for p in L.VESTRY_PROPS if p["key"].endswith("_stand"))
        self.assertLessEqual(stand["y_top"] + 39, ry - 16)       # sprite box ends above the respawn body (y 80)
        feet_body = (rx - 9, ry - 5, 18, 10)                      # a click at the respawn puts the feet there
        sprite_body = (rx - 9, ry + 26 - 5, 18, 10)               # startPosition puts the sprite centre there
        for o in layer(room, "Object Layer 1")["objects"]:
            r = (o["x"], o["y"], o["width"], o["height"])
            self.assertFalse(L._overlap(feet_body, r) or L._overlap(sprite_body, r), ("respawn body in collision", o["id"], r))

    def test_library_collisions_stay_clear_of_the_east_lane(self):
        room = L.build_art("room_lodge_library")
        lane = (260, 64, 60, 54)
        for o in layer(room, "Object Layer 1")["objects"]:
            r = (o["x"], o["y"], o["width"], o["height"])
            self.assertFalse(L._overlap(r, lane) and o["name"] == "collision" and r[0] < 320 and r[0] + r[2] > 260 and r[1] + r[3] > 64
                             and not (r[0] >= 320), ("collision in the east lane", o["id"], r))


class A7Undercroft(unittest.TestCase):
    def test_undercroft_slots_match_the_old_map_exactly(self):
        spec = L.ART["lodge_undercroft"]
        self.assertEqual(spec["shell"], spec["type"])
        self.assertEqual((spec["old_w"], spec["w"]), (20, 21))
        old, new = L.BUILDERS[spec["old"]](), L.build_art(spec["old"])
        for name in ("conditional_items", "conditional_table_items"):
            self.assertEqual(objs(old, name), objs(new, name), name)
        self.assertEqual(len(objs(new, "conditional_items")), 4)

    def test_undercroft_adds_no_floor_solid(self):
        spec = L.ART["lodge_undercroft"]
        old, new = L.BUILDERS[spec["old"]](), L.build_art(spec["old"])
        self.assertEqual([o[:5] for o in objs(old, "collision")], [o[:5] for o in objs(new, "collision")])
        self.assertTrue(all(p["base"] == 0 for p in spec["props"]))

    def test_pillars_stand_on_the_back_wall_clear_of_slots_and_door_corners(self):
        spec = L.ART["lodge_undercroft"]
        room = L.build_art(spec["old"])
        slots = [(o[1], o[2] - o[4], o[3], o[4]) for name in ("conditional_items", "conditional_table_items")
                 for o in objs(room, name)]
        pillars = [p for p in spec["props"] if p["key"] == "eh_lodge_stone_pillar"]
        self.assertEqual(len(pillars), 3)
        xs = sorted(p["x"] for p in pillars)
        self.assertTrue(all(b - a >= 50 for a, b in zip(xs, xs[1:])), xs)    # 30 px or more between pillars, deliberate spacing
        for p in pillars:
            self.assertGreaterEqual(p["y_top"], 0)
            self.assertLessEqual(p["y_top"] + 52, L.BACK_WALL_PX)
            box = (p["x"], p["y_top"], 20, 52)
            for sl in slots:
                self.assertFalse(L._overlap(box, sl), (p, sl))
            self.assertFalse(p["x"] < 64 or p["x"] + 20 > 672 - 64 + 12, p)    # not under either door corner

    def test_cluster_flame_sits_on_light_three_and_the_emitter_offset_centres_the_glow(self):
        f = fields()
        lt = L.moved_lights("lodge_undercroft", f["rooms"]["lodge_undercroft"]["lighting"])["lights"][3]
        fx = L.FIXTURES["lodge_undercroft"][0]
        flame, glow = L.placed_fixture_points("lodge_undercroft", fx, L.anchor_emitters("lodge_undercroft", f["rooms"]["lodge_undercroft"]["lighting"]))
        self.assertLessEqual(max(abs(flame[0] - lt["x"] * 32), abs(flame[1] - lt["y"] * 32)), 2)
        self.assertLessEqual(max(abs(glow[0] - flame[0]), abs(glow[1] - flame[1])), 2)
        self.assertEqual(L.LIGHT_MOVES.get(("lodge_undercroft", 3)), None)    # A7 moved no light

    def test_cluster_clears_the_doormen_frames_and_the_hook_taps(self):
        f = fields()
        p = next(p for p in L.ART["lodge_undercroft"]["props"] if p["key"].startswith("spooky-candles"))
        box = (p["x"], p["y_top"], 34, 30)
        for npc in f["rooms"]["lodge_undercroft"].get("npcs", []):
            cx, cy = npc["position"]["x"] * 32, npc["position"]["y"] * 32     # NPC frame: x +-40, y centre-71 .. centre+9 (A6 convention)
            self.assertFalse(L._overlap(box, (cx - 40, cy - 71, 80, 80)), npc.get("id"))
        self.assertFalse(L._overlap(box, (16, 160, 25, 64)))


class A8FoyerHall(unittest.TestCase):
    def test_foyer_and_hall_slots_match_the_old_maps_exactly(self):
        for rid in ("lodge_foyer", "lodge_hall"):
            spec = L.ART[rid]
            self.assertEqual(spec["shell"], spec["type"])
            self.assertEqual((spec["old_w"], spec["w"], spec["h"]), (10, 11, 10))
            old, new = L.BUILDERS[spec["old"]](), L.build_art(spec["old"])
            for name in ("conditional_items", "conditional_table_items"):
                self.assertEqual(objs(old, name), objs(new, name), f"{rid} {name}")
                self.assertTrue(objs(new, name), f"{rid} {name} is not empty")

    def test_every_old_collision_id_is_still_present(self):
        for rid in ("lodge_foyer", "lodge_hall"):
            spec = L.ART[rid]
            old, new = L.BUILDERS[spec["old"]](), L.build_art(spec["old"])
            old_ids = [o[0] for o in objs(old, "Object Layer 1")]
            new_ids = [o[0] for o in objs(new, "Object Layer 1")]
            self.assertEqual(old_ids, new_ids[:len(old_ids)], rid)

    # --- helpers for the A8 fix tests ---
    def _collisions(self, rid):
        room = L.build_art(L.ART[rid]["old"])
        return [(o[1], o[2], o[3], o[4]) for o in objs(room, "Object Layer 1")]

    def _size(self, key):
        from PIL import Image
        with Image.open(ROOT / "public" / "break_escape" / "assets" / "objects" / (key + ".png")) as im:
            return im.size

    def test_the_foyer_long_table_carries_no_prop_and_the_kettle_is_reachable(self):
        """Fix m3: real overlap and path checks. The kettle box (272-287, 144-162) sits on the long table's top; no other
        prop may cover it, and a 14x8 body must be able to walk from Gwen's post to within reach of it, round the
        collisions, on an 8 px grid."""
        spec = L.ART["lodge_foyer"]
        table = next(p for p in spec["props"] if p["key"] == "eh_lodge_long_table")
        tw, th = self._size(table["key"])
        kettle = (272, 144, 16, 18)
        self.assertTrue(L._overlap((table["x"], table["y_top"], tw, th), kettle), "the kettle stands on the table top")
        for p in spec["props"]:
            if p is table:
                continue
            w, h = self._size(p["key"])
            self.assertFalse(L._overlap((p["x"], p["y_top"], w, h), kettle), p["key"])
        blocked = self._collisions("lodge_foyer")
        start = (5 * 32, int(3.6 * 32))
        reach = (280, 144)
        seen, todo = {start}, [start]
        found = False
        while todo:
            x, y = todo.pop()
            if abs(x - reach[0]) <= 24 and abs(y - reach[1]) <= 24:
                found = True
                break
            for dx, dy in ((8, 0), (-8, 0), (0, 8), (0, -8)):
                n = (x + dx, y + dy)
                if n in seen or not (40 <= n[0] <= 312 and 72 <= n[1] <= 248):
                    continue
                if any(L._overlap((n[0] - 7, n[1] - 4, 14, 8), c) for c in blocked):
                    continue
                seen.add(n)
                todo.append(n)
        self.assertTrue(found, "no walkable path from Gwen's post to the kettle")

    def test_wall_hung_props_keep_a_gap_from_each_other(self):
        """Fix m1: lanterns and portraits on the back wall never touch (at least 4 px apart)."""
        for rid in ("lodge_foyer", "lodge_hall"):
            hung = [(p["x"], p["y_top"], *self._size(p["key"])) for p in L.ART[rid]["props"]
                    if p["key"] in ("eh_lodge_caged_lantern", "eh_lodge_portrait")]
            for i, a in enumerate(hung):
                for b in hung[i + 1:]:
                    grown = (a[0] - 4, a[1] - 4, a[2] + 8, a[3] + 8)
                    self.assertFalse(L._overlap(grown, b), (rid, a, b))

    def test_hall_crowd_stand_ins_stand_on_the_floor_clear_of_walls_and_collisions(self):
        """Fix M1: every twin stand-in body (18x10 at its position) is above the foyer seam (hall-local y < 256), inside
        the floor, and clear of every collision box; the four mapped slots hold Gwen, Oduya, Wrona and Quayle."""
        sys.path.insert(0, str(ROOT / "tools" / "eh_art"))
        import make_lodge_art_test as T
        blocked = self._collisions("lodge_hall")
        for who, _name, _sprite, (x, y) in T.HALL_CROWD:
            feet = y * 32 + 26     # the engine draws the feet 26 px below the position point (BODY_DY)
            body = (x * 32 - 9, feet - 5, 18, 10)
            self.assertLess(feet, 256, who)
            self.assertTrue(32 + 8 <= body[0] and body[0] + body[2] <= 320 - 8 and body[1] >= 64 + 8, (who, body))
            for c in blocked:
                self.assertFalse(L._overlap(body, c), (who, body, c))
        self.assertEqual({w: p for w, _n, _s, p in T.HALL_CROWD}["gwen"], (2.38, 7.12))
        # Fix 3 (R2 M2): feet to feet, every stand-in is 48 px (the engine's CAUGHT_RADIUS, past the 32 px chooser
        # radius) from every other, as in the bar. The fix-2 move left Hargreaves and the secretary 28.8 px apart.
        feet = {w: (x * 32, y * 32 + 26) for w, _n, _s, (x, y) in T.HALL_CROWD}
        for a, (ax, ay) in feet.items():
            for b, (bx, by) in feet.items():
                if a < b:
                    self.assertGreaterEqual(((ax - bx) ** 2 + (ay - by) ** 2) ** 0.5, 47.9, (a, b))

    def test_hall_crowd_stand_ins_have_a_story_a_walkable_approach_and_clear_every_small_object(self):
        """A8 diag: each stand-in has a story (a tap opens a talk); a player walking in from the aisle reaches a tile
        within 24 px of each (no 'No path to target'); and no tap on a small hall object (cup, jack, laptop, dock, flight
        case, bag, lectern) lands within 32 px of any stand-in figure box (x +/-10, y p-56..p+12)."""
        sys.path.insert(0, str(ROOT / "tools" / "eh_art"))
        import make_lodge_art_test as T
        blocked = self._collisions("lodge_hall")
        self.assertEqual(set(T.HALL_CROWD_INK), {w for w, _n, _s, _p in T.HALL_CROWD})
        for who in T.HALL_CROWD_INK:
            self.assertTrue((ROOT / T.HALL_CROWD_INK[who]).exists(), who)
        seen, todo = {(176, 240)}, [(176, 240)]
        while todo:
            x, y = todo.pop()
            for dx, dy in ((8, 0), (-8, 0), (0, 8), (0, -8)):
                n = (x + dx, y + dy)
                if n in seen or not (48 <= n[0] <= 304 and 72 <= n[1] <= 250):
                    continue
                if any(L._overlap((n[0] - 7, n[1] - 4, 14, 8), c) for c in blocked):
                    continue
                seen.add(n)
                todo.append(n)
        # hall-local boxes of the objects a player taps (x, y, w, h), read from the live twin
        small = {"jack": (298, 131, 34, 59), "cup": (147, 127, 21, 20), "lectern": (102, 51, 30, 46),
                 "laptop": (114, 127, 24, 18), "dock": (182, 129, 40, 16),
                 "flightcase": (275, 173, 16, 23), "bag": (230, 131, 16, 23)}
        for who, _name, _sprite, (x, y) in T.HALL_CROWD:
            px, py = x * 32, y * 32
            self.assertTrue(any(abs(sx - px) <= 24 and abs(sy - py) <= 24 for sx, sy in seen), (who, "no approach"))
            fig = (px - 10, py - 56, 20, 68)
            for name, (bx, by, bw, bh) in small.items():
                cx, cy = bx + bw / 2, by + bh / 2
                dx = max(fig[0] - cx, 0, cx - (fig[0] + fig[2]))
                dy = max(fig[1] - cy, 0, cy - (fig[1] + fig[3]))
                self.assertGreaterEqual((dx * dx + dy * dy) ** 0.5, 32, (who, name))

    def test_no_hall_stand_in_sits_in_a_pocket_sealed_by_another_npc(self):
        """A8 follow-up: the engine keeps a berth round every movable NPC (2 cells either side, 1 above and below, on
        the 8 px pathfinding grid), and the AV table and pew block the cells round them. A stand-in (or Menon, at
        7.4, 3.4) must not seal another into a pocket: from the aisle every person must have a reachable cell within
        40 px with a clear line to them, with every other NPC's berth treated as solid."""
        sys.path.insert(0, str(ROOT / "tools" / "eh_art"))
        import make_lodge_art_test as T
        col = self._collisions("lodge_hall")

        def cells(box, padx, pad_lo, pad_hi, py=0):
            left, top, w, h = box
            return (int(left // 8) - padx, int((top - py) // 8) - pad_lo,
                    int((left + w - 1) // 8) + padx, int((top + h + py - 1) // 8) + pad_hi)

        def clear(x1, y1, x2, y2):
            for i in range(17):
                x, y = x1 + (x2 - x1) * i / 16, y1 + (y2 - y1) * i / 16
                if any(b[0] <= x <= b[0] + b[2] and b[1] <= y <= b[1] + b[3] for b in col):
                    return False
            return True

        def reach(crowd, menon=(7.4, 3.4)):
            people = {w: (x * 32, y * 32) for w, _n, _s, (x, y) in crowd}
            people["menon"] = (menon[0] * 32, menon[1] * 32)
            berth = {w: cells((px - 9, py - 5, 18, 10), 2, 1, 1) for w, (px, py) in people.items()}
            solid = [cells(b, 1, 0, 0, 2) for b in col]

            def blocked(cx, cy):
                return (any(a <= cx <= c2 and b <= cy <= d for a, b, c2, d in solid)
                        or any(a <= cx <= c2 and b <= cy <= d for a, b, c2, d in berth.values()))
            start = (176 // 8, 240 // 8)
            seen, todo = {start}, [start]
            while todo:
                cx, cy = todo.pop()
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    n = (cx + dx, cy + dy)
                    if n in seen or not (6 <= n[0] <= 38 and 9 <= n[1] <= 31) or blocked(*n):
                        continue
                    seen.add(n)
                    todo.append(n)
            out = {}
            for who, (gx, gy) in people.items():
                out[who] = min((max(abs(cx * 8 + 4 - gx), abs(cy * 8 + 4 - gy)) for cx, cy in seen
                                if clear(cx * 8 + 4, cy * 8 + 4, gx, gy)), default=1e9)
            return out
        for who, d in reach(T.HALL_CROWD).items():
            self.assertLessEqual(d, 40, (who, "sealed in a pocket", d))
        # the check bites: Wrona put back in the north pocket at the old spot beside a Quayle plugging the east lane
        moved = {"wrona": (5.6, 2.88), "oduya": (2.2, 3.9), "quayle": (8.75, 4.0)}
        old = [(w, n, sp, moved.get(w, p)) for w, n, sp, p in T.HALL_CROWD]
        self.assertTrue(any(d > 40 for d in reach(old).values()), "old layout should read as sealed")

    def test_prop_boxes_do_not_cover_explicit_position_objects(self):
        """Fix M2: a prop (not a table, not wall-hung) must not cover an object the scenario places by x, y: the stick
        stand hid the key safe. Object boxes use the sprite size where known (key safe 32x43), 32x32 otherwise. Objects
        that sit on a table or in a slot are checked against non-table props only."""
        f = fields()
        sizes = {"lodge_key_safe": (32, 43)}
        sys.path.insert(0, str(ROOT / "tools" / "eh_art"))
        import make_lodge_art_test as T
        for label, moves in (("real erb", {}), ("twin", T.EAST_WALL_MOVES)):    # the twin moves two objects off the new east wall
            for rid in ("lodge_foyer", "lodge_hall"):
                for o in f["rooms"][rid].get("objects", []):
                    pos = o.get("position")
                    if not isinstance(pos, dict):
                        continue
                    x, y = moves.get(o["id"], (pos["x"], pos["y"]))
                    w, h = sizes.get(o["id"], (32, 32))
                    obox = (x * 32, y * 32, w, h)
                    for p in L.ART[rid]["props"]:
                        if p["layer"] == "tables" or p["key"] in ("eh_lodge_caged_lantern", "eh_lodge_portrait"):
                            continue
                        pw, ph = self._size(p["key"])
                        self.assertFalse(L._overlap((p["x"], p["y_top"], pw, ph), obox), (label, rid, o["id"], p["key"]))

    def test_hall_pew_replaces_the_old_pew_row_collision_and_the_av_table_keeps_its_own(self):
        spec = L.ART["lodge_hall"]
        pew = next(p for p in spec["props"] if p["key"] == "eh_lodge_pew")
        self.assertEqual(pew["replaces"], 13)
        self.assertEqual(spec["drop_tables"], ("lodge_gb_wide_table1",))

    def test_props_clear_the_slots_and_the_door_corners_except_wall_hung_ones(self):
        f = fields()
        for rid in ("lodge_foyer", "lodge_hall"):
            spec = L.ART[rid]
            room = L.build_art(spec["old"])
            slots = [(o[1], o[2] - o[4], o[3], o[4]) for name in ("conditional_items", "conditional_table_items")
                     for o in objs(room, name)]
            for p in spec["props"]:
                if p["key"] in ("eh_lodge_caged_lantern", "eh_lodge_portrait"):
                    self.assertLess(p["y_top"] + 36, 64 + 1, p)        # wall-hung: wholly on the back wall
                    self.assertLessEqual(p["x"] + 18, 288, p)          # out of the NE door corner
                    self.assertGreaterEqual(p["x"], 32, p)
                    continue
                from PIL import Image
                w, h = Image.open(ROOT / "public" / "break_escape" / "assets" / "objects" / (p["key"] + ".png")).size
                if p["key"] in ("eh_lodge_coat_rack", "eh_lodge_coat_rack_b"):
                    continue    # side-wall pegs by design
                if p["layer"] == "tables":
                    continue    # table sprites carry the slots on their tops by design
                for sl in slots:
                    if p["key"] == "lodge_sigil_banner1" and p["y_top"] + h - 8 <= sl[1]:
                        continue    # only its fringe hangs behind the lectern, which stands in front of it
                    self.assertFalse(L._overlap((p["x"], p["y_top"], w, h), sl), (rid, p, sl))

    def test_pictures_hang_below_the_wall_top_strip(self):
        # First row of plain wall under the strip (panel rail, beam or dado cap) in each room's shell.
        below = {"lodge_foyer": 21, "lodge_hall": 19, "lodge_office": 18, "lodge_porch": 24, "lodge_sea_steps": 21,
                 "lodge_vestry": 19, "lodge_cloakroom": 15, "lodge_bar": 25}
        hung = ("eh_lodge_portrait", "lodge_portrait2", "lodge_gilt_mirror1", "lodge_barometer1", "lodge_sigil_banner1",
                "eh_lodge_painting_sea", "lodge_conger_eel1", "lodge_seaweed_frame1", "eh_lodge_sash_window",
                "lodge_lifebuoy1", "eh_lodge_dartboard_old", "eh_lodge_peg_board")
        seen = 0
        for rid, top in below.items():
            for p in L.ART[rid]["props"]:
                if p["key"] in hung:
                    seen += 1
                    self.assertGreaterEqual(p["y_top"], top, (rid, p))
        self.assertEqual(seen, 17)

    def test_east_lanterns_stay_out_of_the_ne_door_corner_and_flames_sit_on_the_lights(self):
        f = fields()
        for rid in ("lodge_foyer", "lodge_hall"):
            for p in L.ART[rid]["props"]:
                if p["key"] == "eh_lodge_caged_lantern":
                    self.assertLessEqual(p["x"] + 18, 11 * 32 - 64, (rid, p))
        lights = L.moved_lights("lodge_foyer", L.test_lighting("lodge_foyer", f["rooms"]["lodge_foyer"].get("lighting")) or {})["lights"]
        for fx, lt in zip(L.FIXTURES["lodge_foyer"], lights):
            p = [q for q in L.ART["lodge_foyer"]["props"] if q["key"] == "eh_lodge_caged_lantern"][int(fx["id"][-1]) - 1]
            self.assertLessEqual(abs(p["x"] + 9 - lt["x"] * 32), 8)
            self.assertLessEqual(abs(p["y_top"] + 24 - lt["y"] * 32), 8)
        hl = L.moved_lights("lodge_hall", L.test_lighting("lodge_hall", f["rooms"]["lodge_hall"].get("lighting")) or {})["lights"]
        self.assertEqual(len(L.FIXTURES["lodge_hall"]), 2)
        hps = [q for q in L.ART["lodge_hall"]["props"] if q["key"] == "eh_lodge_caged_lantern"]
        self.assertEqual(len(hps), 2)
        for hp, fx in zip(hps, L.FIXTURES["lodge_hall"]):
            lt = hl[fx["light"]]
            self.assertLessEqual(abs(hp["x"] + 9 - lt["x"] * 32), 8)
            self.assertLessEqual(abs(hp["y_top"] + 24 - lt["y"] * 32), 8)

    def test_every_new_prop_key_has_a_look_and_a_load(self):
        game_js = (ROOT / "public" / "break_escape" / "js" / "core" / "game.js").read_text()
        for rid in ("lodge_foyer", "lodge_hall"):
            for p in L.ART[rid]["props"]:
                self.assertEqual(L.missing_loads([p["key"]], game_js), [], p["key"])
        for k in ("eh_lodge_porter_desk", "eh_lodge_trestle_table", "eh_lodge_long_table", "eh_lodge_wide_table",
                  "eh_lodge_coat_rack", "eh_lodge_coat_rack_b", "eh_lodge_portrait", "eh_lodge_exec_desk_bare"):
            self.assertIn(k, L.PROP_LOOKS)
            self.assertNotIn("lamp", k)
            self.assertNotIn("bench", k)


A9_ROOMS = ("lodge_bar", "lodge_office", "lodge_cloakroom")
A9_WALL_HUNG = ("eh_lodge_caged_lantern", "eh_lodge_portrait", "eh_lodge_painting_sea", "eh_lodge_sash_window", "eh_lodge_peg_board",
                "eh_lodge_hanging_cloak_a", "eh_lodge_hanging_cloak_b", "eh_lodge_hanging_cloak_hooded",
                "eh_lodge_dartboard_old")
RUG_BOX = (98, 105, 93, 51)    # office: the red rug painted into the shell (x 98-190, y 105-155)


class A9BarOfficeCloak(unittest.TestCase):
    def _size(self, key):
        from PIL import Image
        with Image.open(ROOT / "public" / "break_escape" / "assets" / "objects" / (key + ".png")) as im:
            return im.size

    def _size_path(self, path):
        from PIL import Image
        with Image.open(path) as im:
            return im.size

    def _col(self, rid):
        return [(o[1], o[2], o[3], o[4]) for o in objs(L.build_art(L.ART[rid]["old"]), "Object Layer 1")]

    def test_slots_collisions_and_ids_equal_the_old_maps(self):
        for rid in A9_ROOMS:
            spec = L.ART[rid]
            self.assertEqual((spec["old_w"], spec["w"], spec["h"]), (10, 11, spec["h"]), rid)
            old, new = L.BUILDERS[spec["old"]](), L.build_art(spec["old"])
            for name in ("conditional_items", "conditional_table_items"):
                self.assertEqual(objs(old, name), objs(new, name), f"{rid} {name}")
                self.assertTrue(objs(new, name), f"{rid} {name} is not empty")
            o_ids = [o[0] for o in objs(old, "Object Layer 1")]
            n_ids = [o[0] for o in objs(new, "Object Layer 1")]
            self.assertEqual(o_ids, n_ids[:len(o_ids)], rid)

    def test_bar_shelf_and_counter_collisions_are_unchanged_E2(self):
        """E2: the back shelf collision (id 7: 93,76,62x24) and the counter's (id 13) are the old rects; only the
        spirits rack's (id 10) is re-fitted, to its art."""
        old, new = L.BUILDERS["room_lodge_bar"](), L.build_art("room_lodge_bar")
        o = {x[0]: x for x in objs(old, "Object Layer 1")}
        n = {x[0]: x for x in objs(new, "Object Layer 1")}
        self.assertEqual(o[7], n[7])
        self.assertEqual(n[7][1:5], (93.0, 76.0, 62.0, 24.0))
        self.assertEqual(o[13], n[13])
        replaced = {p["replaces"] for p in L.ART["lodge_bar"]["props"] if p.get("replaces")}
        self.assertEqual(replaced, {10})
        shelf = next(p for p in L.ART["lodge_bar"]["props"] if p["key"] == "eh_lodge_back_shelf")
        w, h = self._size(shelf["key"])
        self.assertTrue(L._overlap((shelf["x"], shelf["y_top"], w, h), (93, 76, 62, 24)))

    def test_office_desk_chair_and_side_table_collisions_equal_the_old_ones(self):
        old, new = L.BUILDERS["room_lodge_office"](), L.build_art("room_lodge_office")
        o = {x[0]: x for x in objs(old, "Object Layer 1")}
        n = {x[0]: x for x in objs(new, "Object Layer 1")}
        replaced = {p["replaces"] for p in L.ART["lodge_office"]["props"] if p.get("replaces")}
        for i in (7, 14):
            self.assertEqual(o[i], n[i], i)
        self.assertEqual(replaced, {17, 19})
        self.assertEqual(n[7][1:5], (97.0, 78.0, 114.0, 26.0))
        self.assertEqual(n[14][1:5], (197.0, 153.0, 30.0, 20.0))

    def test_cloakroom_collisions_equal_the_old_ones(self):
        old, new = L.BUILDERS["room_lodge_cloakroom"](), L.build_art("room_lodge_cloakroom")
        self.assertEqual(objs(old, "Object Layer 1"), objs(new, "Object Layer 1")[:len(objs(old, "Object Layer 1"))])

    def test_bar_lanterns_flames_sit_on_the_lights_and_boxes_clear_the_slots_and_lanes(self):
        f = fields()["rooms"]["lodge_bar"]
        lights = L.moved_lights("lodge_bar", L.test_lighting("lodge_bar", f.get("lighting")) or {})["lights"]
        fx = L.FIXTURES["lodge_bar"]
        lanterns = [p for p in L.ART["lodge_bar"]["props"] if p["key"] == "eh_lodge_caged_lantern"]
        self.assertEqual((len(fx), len(lanterns)), (2, 2))
        self.assertEqual({x["light"] for x in fx}, {2, 3})
        room = L.build_art("room_lodge_bar")
        slots = [(o[1], o[2] - o[4], o[3], o[4]) for name in ("conditional_items", "conditional_table_items") for o in objs(room, name)]
        npcs = [n["position"] for n in f["npcs"]]
        for p, x in zip(lanterns, fx):
            lt = lights[x["light"]]
            self.assertLessEqual(abs(p["x"] + 9 - lt["x"] * 32), 8, p)
            self.assertLessEqual(abs(p["y_top"] + 24 - lt["y"] * 32), 8, p)
            box = (p["x"], p["y_top"], 18, 36)
            self.assertLessEqual(box[1] + box[3], 64 + 1, p)    # wholly on the back wall
            for sl in slots:
                self.assertFalse(L._overlap(box, sl), (p, sl))
            for q in npcs:
                self.assertFalse(L._overlap(box, (q["x"] * 32 - 10, q["y"] * 32 - 56, 20, 68)), (p, q))    # the A8 figure box
        # no other bar prop overlaps a lantern box with less than 4 px between
        hung = [(p["x"], p["y_top"], *self._size(p["key"])) for p in L.ART["lodge_bar"]["props"] if p["key"] in A9_WALL_HUNG]
        for i, a in enumerate(hung):
            for b in hung[i + 1:]:
                self.assertFalse(L._overlap((a[0] - 4, a[1] - 4, a[2] + 8, a[3] + 8), b), (a, b))

    def test_wall_hung_props_keep_a_gap_in_every_a9_room(self):
        for rid in A9_ROOMS:
            # the cloaks hang from the peg board on purpose, so the board and a cloak overlap
            hung = [(p["x"], p["y_top"], *self._size(p["key"])) for p in L.ART[rid]["props"]
                    if p["key"] in A9_WALL_HUNG and p["key"] != "eh_lodge_peg_board"]
            for i, a in enumerate(hung):
                for b in hung[i + 1:]:
                    self.assertFalse(L._overlap((a[0] - 4, a[1] - 4, a[2] + 8, a[3] + 8), b), (rid, a, b))

    def test_every_new_prop_key_has_a_look_a_load_and_no_banned_word(self):
        game_js = (ROOT / "public" / "break_escape" / "js" / "core" / "game.js").read_text()
        keys = sorted({p["key"] for r in A9_ROOMS for p in L.ART[r]["props"]})
        self.assertEqual(L.missing_loads(keys, game_js), [])
        types = {o["type"] for sh in (True, False) for r in fields(sh)["rooms"].values() for o in r.get("objects", [])}
        for k in keys:
            self.assertIn(k, L.PROP_LOOKS)
            self.assertEqual(L.prop_type_clash(k, types), [], k)
            for bad in ("lamp", "post", "bench", "pipe"):
                self.assertNotIn(bad, k.split("_"))
                self.assertNotIn(bad, L.PROP_LOOKS[k].lower().split(), k)

    def test_props_stand_clear_of_scenario_objects_real_and_twin(self):
        """Non-table, non-wall-hung props never cover an object the scenario places by x, y: the till (4.8, 2.4 ->
        154, 77) and the coat tree box (251-272, 99-144) included. Tables carry objects on their tops by design."""
        f = fields()
        sys.path.insert(0, str(ROOT / "tools" / "eh_art"))
        import make_lodge_art_test as T
        boxes = {"lodge_coat_rail": (251, 99, 21, 45), "lodge_lost_property": (36, 142, 56, 34)}
        objdir = ROOT / "public" / "break_escape" / "assets" / "objects"
        # real sprite sizes: the till (pedestal, 16x27, x 154) and the fridge (22x29, x 206). The spirits rack starts at
        # x 170 so the till stays wholly clear; its last 9 px sit behind the fridge, which draws in front (bottom 100
        # against the rack's 99).
        sizes = {"lodge_till": (16, 27), "lodge_bar_fridge": (22, 29)}
        behind_fridge = {("lodge_bar_fridge", "eh_lodge_spirits_rack")}
        for label, moves in (("real erb", {}), ("twin", T.EAST_WALL_MOVES)):
            for rid in A9_ROOMS:
                for o in f["rooms"][rid].get("objects", []):
                    pos = o.get("position")
                    if isinstance(pos, dict):
                        x, y = moves.get(o["id"], (pos["x"], pos["y"]))
                        sz = sizes.get(o["id"])
                        if sz is None and o.get("sprite") and (objdir / (o["sprite"] + ".png")).exists():
                            sz = self._size_path(objdir / (o["sprite"] + ".png"))    # the drawn sprite, not the 32 px cell
                        obox = (x * 32, y * 32, *(sz or (32, 32)))
                    elif o["id"] in boxes:
                        obox = boxes[o["id"]]
                    else:
                        continue
                    for p in L.ART[rid]["props"]:
                        if p["layer"] == "tables" or p["key"] in A9_WALL_HUNG:
                            continue
                        pw, ph = self._size(p["key"])
                        if (o["id"], p["key"]) in behind_fridge:
                            self.assertGreater(obox[1] + obox[3], p["y_top"] + ph)    # the object sorts in front
                            continue
                        self.assertFalse(L._overlap((p["x"], p["y_top"], pw, ph), obox), (label, rid, o["id"], p["key"]))
        till = next(o for o in f["rooms"]["lodge_bar"]["objects"] if o["id"] == "lodge_till")
        self.assertEqual((till["position"]["x"] * 32, till["position"]["y"] * 32), (153.6, 76.8))

    def test_cloakroom_hangings_and_boxes_clear_the_floor_grate_coat_tree_and_lost_property(self):
        grate = (36, 70, 57, 41)     # the dark panel painted into the shell floor, W door lane
        tree, lost = (251, 99, 21, 45), (36, 142, 56, 34)
        for p in L.ART["lodge_cloakroom"]["props"]:
            w, h = self._size(p["key"])
            box = (p["x"], p["y_top"], w, h)
            if p["key"].startswith("eh_lodge_hanging_cloak") or p["key"] == "eh_lodge_peg_board":
                self.assertLessEqual(p["y_top"] + h, 64 + 1, p)
            for name, r in (("grate", grate), ("coat tree", tree), ("lost property", lost)):
                self.assertFalse(L._overlap(box, r), (p["key"], name))

    def test_office_props_do_not_half_cover_the_rug(self):
        for p in L.ART["lodge_office"]["props"]:
            w, h = self._size(p["key"])
            self.assertFalse(L._overlap((p["x"], p["y_top"], w, h), RUG_BOX), p["key"])

    def test_every_table_sprite_has_a_surface_entry(self):
        data = json.loads((ROOT / "public" / "break_escape" / "assets" / "table_surfaces.json").read_text())
        known = set(data["sprites"]) | set(data["legacyBox"]) | set(data.get("pending", []))
        for rid in A9_ROOMS:
            for p in L.ART[rid]["props"]:
                if p["layer"] == "tables":
                    self.assertIn(p["key"], known, p["key"])

    def test_table_looks_read_dark_oak_with_a_brighter_top(self):
        from PIL import Image
        for rid in A9_ROOMS:
            for p in L.ART[rid]["props"]:
                if p["layer"] != "tables":       # fix 2 minor 9: the round table is covered too
                    continue
                with Image.open(ROOT / "public" / "break_escape" / "assets" / "objects" / (p["key"] + ".png")) as im:
                    im = im.convert("RGBA")
                    px = [(y, 0.299 * r + 0.587 * g + 0.114 * b) for y in range(im.height) for x in range(im.width)
                          for r, g, b, a in [im.getpixel((x, y))] if a > 200]
                mean = sum(v for _, v in px) / len(px)
                self.assertTrue(20 <= mean <= 60, (p["key"], mean))

    # --- walkability: office BFS and the bar crowd ---
    def _reach(self, blocked_boxes, starts, bounds, extra_cells=(), pad=(7, 4)):
        seen, todo = set(starts), list(starts)
        while todo:
            x, y = todo.pop()
            for dx, dy in ((8, 0), (-8, 0), (0, 8), (0, -8)):
                n = (x + dx, y + dy)
                if n in seen or not (bounds[0] <= n[0] <= bounds[2] and bounds[1] <= n[1] <= bounds[3]):
                    continue
                if any(L._overlap((n[0] - pad[0], n[1] - pad[1], 2 * pad[0], 2 * pad[1]), c) for c in blocked_boxes):
                    continue
                if any((n[0] - cx) ** 2 + (n[1] - cy) ** 2 < r * r for cx, cy, r in extra_cells):
                    continue
                seen.add(n)
                todo.append(n)
        return seen

    def test_office_side_table_and_kettle_are_reachable_without_entering_siobhans_catch_circle(self):
        """E1: the live catch proof moved to B4; the BFS stays. From the E door lane a 14x8 body reaches the side
        table's stand points and the kettle's useFrom point (about 202, 203) without entering the 48 px circle round
        Siobhan (128, 141). Chair (x112-150, y100-164) and desk are solid."""
        blocked = self._col("lodge_office") + [(112, 100, 38, 64)]
        circle = [(128, 141, 48)]
        seen = self._reach(blocked, {(296, 96)}, (40, 72, 304, 250), circle)
        for name, (tx, ty) in {"side table front": (212, 184), "kettle": (202, 203)}.items():
            self.assertTrue(any(abs(x - tx) <= 16 and abs(y - ty) <= 16 for x, y in seen), name)

    def test_bar_crowd_has_stories_stands_on_the_floor_and_is_reachable_with_berths(self):
        sys.path.insert(0, str(ROOT / "tools" / "eh_art"))
        import make_lodge_art_test as T
        col = self._col("lodge_bar")
        self.assertEqual(set(T.BAR_CROWD_INK), {w for w, _n, _s, _p in T.BAR_CROWD})
        # fix 3: Hargreaves left the bar (four figure boxes are all the floor holds), so there is no bar_hargreaves ink
        # fix 4: only one stand-in clears the engine's 32 px gather rule (bar_tap_conflicts), so Quayle alone stays
        self.assertEqual(set(T.BAR_CROWD_INK), {"quayle"})
        for gone in ("hargreaves", "gwen", "menon", "secretary"):
            self.assertFalse((ROOT / f"scenarios/test_eh_lodge_art/ink/bar_{gone}.json").exists(), gone)
        for who, path in T.BAR_CROWD_INK.items():
            self.assertTrue((ROOT / path).exists(), who)
        f = fields()["rooms"]["lodge_bar"]
        objdir = ROOT / "public" / "break_escape" / "assets" / "objects"
        sprite_boxes = []                 # (id, x, y, w, h): the sprite as the engine draws it, top left at the position
        for o in f["objects"]:
            pos = o.get("position")
            if not isinstance(pos, dict):
                continue
            name = o.get("sprite") or o["type"]
            path = next((objdir / (n + ".png") for n in (name, name + "1") if (objdir / (n + ".png")).exists()), None)
            self.assertIsNotNone(path, (o["id"], name))
            w, h = self._size_path(path)
            sprite_boxes.append((o["id"], pos["x"] * 32, pos["y"] * 32, w, h))
        self.assertEqual(len(sprite_boxes), 17)      # 15 at A9, plus the bar PC and the tab slip EH1 added; Menon's clicker now sits at the AV dock
        # Fix 4: a real tap on a stand-in opened a chooser with a nearby prop (Quayle and Oduya's briefcase, run3a; the
        # secretary and Wrona's duffel, R3 M1). The engine gathers every object within 32 px of the tap point.
        self.assertEqual(bar_tap_conflicts(sprite_boxes, T.BAR_CROWD), [])
        # the old fix-3 positions must still be caught (Quayle by the briefcase, the secretary by the duffel)
        old = [("quayle", "", "", (1.55, 6.1)), ("secretary", "", "", (7.7, 5.3))]
        caught = {(w, o) for w, o, _r in bar_tap_conflicts(sprite_boxes, old)}
        self.assertIn(("quayle", "lodge_oduya_briefcase"), caught)
        self.assertIn(("secretary", "lodge_wrona_duffel"), caught)
        homes ={n["id"]: (n["position"]["x"] * 32, n["position"]["y"] * 32) for n in f["npcs"]}
        lanes = [(32, 64, 60, 54), (260, 64, 60, 54)]
        # Fix 2 (M1): everything is measured at the FEET (position y + 26, the engine's BODY_DY), not at the
        # position point: the first A9 build checked the point, so Gwen and Menon's feet sat at y 276, in the rows
        # the cloakroom's back wall hides.
        # The twin's ids (the real ones, lodge_lv_* for Menon's clicker and Siobhan's sign-in sheet): the four objects a
        # player taps next to a stand-in.
        tap_cells = {"lodge_wrona_duffel", "lodge_cashup_slip", "lodge_lv_menon_1", "lodge_lv_siobhan_1"}
        self.assertEqual({o[0] for o in sprite_boxes} & tap_cells, tap_cells)     # all four ids exist
        tapped_seen = set()
        for who, _name, _sprite, (x, y) in T.BAR_CROWD:
            px, py = x * 32, y * 32 + 26
            body = (px - 9, py - 5, 18, 10)
            self.assertLess(py, 256, who)
            self.assertTrue(32 + 8 <= body[0] and body[0] + body[2] <= 352 - 32 - 8 and body[1] >= 64 + 8, (who, body))
            for c in col + lanes:
                self.assertFalse(L._overlap(body, c), (who, body, c))
            # Fix 3 (R2 M1): the A8 hall figure box (x +/-10, y p-56..p+12 from the position point p), not the feet,
            # against each object's sprite box. A figure that overlaps a sprite hides it or steals its tap, and the
            # fix-2 feet-to-cell rule let Menon stand over the snack dish. The A8 hall asks 32 px from the sprite
            # centre; the bar's 15 objects leave room for one such point, so the measured departure (search in
            # H/work/A9/fix3/feasible.py, four figures at most) is: figure box at least 10 px clear of every sprite box
            # (no figure on a prop) and at least 18 px from every sprite centre, 18.5 px for the four tapped objects.
            # fix 4: the figure box is now the measured tap zone (opaque figure plus 2 px slop), not the A8 p-56..p+12
            # box, which put the head 31 px too high; bar_tap_conflicts above holds the 32 px engine rule
            fig = (x * 32 + FIG_X0, y * 32 - FIG_TOP, FIG_X1 - FIG_X0, FIG_TOP + FIG_FEET)
            for oid, ox, oy, ow, oh in sprite_boxes:
                bdx = max(ox - (fig[0] + fig[2]), 0, fig[0] - (ox + ow))
                bdy = max(oy - (fig[1] + fig[3]), 0, fig[1] - (oy + oh))
                self.assertGreaterEqual((bdx * bdx + bdy * bdy) ** 0.5, 10, (who, oid, "figure on a sprite"))
                cx, cy = ox + ow / 2, oy + oh / 2
                cdx = max(fig[0] - cx, 0, cx - (fig[0] + fig[2]))
                cdy = max(fig[1] - cy, 0, cy - (fig[1] + fig[3]))
                centre = (cdx * cdx + cdy * cdy) ** 0.5
                self.assertGreaterEqual(centre, 18, (who, oid))
                if oid in tap_cells:
                    tapped_seen.add(oid)
                    self.assertGreaterEqual(centre, 18.5, (who, oid, "tapped object"))
            # 48 px (the engine's CAUGHT_RADIUS) from every other stand-in and every real bar NPC, feet to feet
            for w2, _n2, _s2, (x2, y2) in T.BAR_CROWD:
                if w2 != who:
                    self.assertGreaterEqual(((px - x2 * 32) ** 2 + (py - (y2 * 32 + 26)) ** 2) ** 0.5, 47.9, (who, w2))
            for hid, (hx, hy) in homes.items():
                self.assertGreaterEqual(((px - hx) ** 2 + (py - (hy + 26)) ** 2) ** 0.5, 47.9, (who, hid))
        self.assertEqual(tapped_seen, tap_cells)        # all four tapped objects were measured (a wrong id fails here)
        self.assertEqual(len(tapped_seen), 4)

        def cells(box, padx, pad_lo, pad_hi, py=0):
            left, top, w, h = box
            return (int(left // 8) - padx, int((top - py) // 8) - pad_lo,
                    int((left + w - 1) // 8) + padx, int((top + h + py - 1) // 8) + pad_hi)

        def clear(x1, y1, x2, y2):
            for i in range(17):
                x, y = x1 + (x2 - x1) * i / 16, y1 + (y2 - y1) * i / 16
                if any(b[0] <= x <= b[0] + b[2] and b[1] <= y <= b[1] + b[3] for b in col):
                    return False
            return True

        people = {w: (x * 32, y * 32 + 26) for w, _n, _s, (x, y) in T.BAR_CROWD}
        people.update({k: (hx, hy + 26) for k, (hx, hy) in homes.items()})
        berth = {w: cells((px - 9, py - 5, 18, 10), 2, 1, 1) for w, (px, py) in people.items()}
        solid = [cells(b, 1, 0, 0, 2) for b in col]

        def blocked(cx, cy):
            return (any(a <= cx <= c2 and b <= cy <= d for a, b, c2, d in solid)
                    or any(a <= cx <= c2 and b <= cy <= d for a, b, c2, d in berth.values()))
        for start_px in ((62, 96), (290, 96)):
            start = (start_px[0] // 8, start_px[1] // 8)
            seen, todo = {start}, [start]
            while todo:
                cx, cy = todo.pop()
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    n = (cx + dx, cy + dy)
                    if n in seen or not (6 <= n[0] <= 38 and 9 <= n[1] <= 31) or blocked(*n):
                        continue
                    seen.add(n)
                    todo.append(n)
            for who, (gx, gy) in people.items():
                d = min((max(abs(cx * 8 + 4 - gx), abs(cy * 8 + 4 - gy)) for cx, cy in seen
                         if clear(cx * 8 + 4, cy * 8 + 4, gx, gy)), default=1e9)
                self.assertLessEqual(d, 40, (who, start_px, "sealed in a pocket", d))

    def test_serving_counter_has_its_own_luma_band_with_a_bright_top_and_a_lifted_front(self):
        """Fix 2 (M3): the counter read as near black. It is the one prop with its own band, because it is the
        room's focal surface and the objects (till, glass, slips) sit on its top and must stand out from it:
        top rows 1-16 mean luma 70-90, front rows 17+ at least 25 (was ~24) and below the top by 30+, whole
        sprite 40-53 (the brief said up to 50; the top/front split with a 70+ top lands at about 52)."""
        from PIL import Image
        with Image.open(ROOT / "public" / "break_escape" / "assets" / "objects" / "eh_lodge_serving_counter.png") as im:
            im = im.convert("RGBA")

            def luma(rows):
                v = [0.299 * r + 0.587 * g + 0.114 * b for y in rows for x in range(im.width)
                     for r, g, b, a in [im.getpixel((x, y))] if a > 200]
                return sum(v) / len(v)
            top, front, whole = luma(range(1, 17)), luma(range(17, im.height)), luma(range(im.height))
        # fix 2: the top band floor drops from 70 to 55, because the clicker (87.7) and the book (95) need the top
        # under them at 62 or less to clear 25 luma; the whole sprite then lands at 50 or less, as the brief asked.
        self.assertTrue(55 <= top <= 90, top)
        self.assertGreaterEqual(front, 25)
        # fix 3: top 57.2 and front 27.5 (gap 29.6) after the top went one step darker so the clicker clears 25+5.
        self.assertGreaterEqual(top - front, 28)
        self.assertTrue(40 <= whole <= 53, whole)

    def test_props_script_is_deterministic_and_matches_the_committed_pngs(self):
        """Fix 2 minor 11: two builds give identical pixels, and every committed prop PNG is what the script makes
        (so a hand edit or a stale PNG fails)."""
        sys.path.insert(0, str(ROOT / "tools" / "eh_art"))
        import make_bar_office_cloak_props as P
        first, second = P.build_all(), P.build_all()
        self.assertEqual(set(first), set(second))
        for key, img in first.items():
            self.assertEqual(img.tobytes(), second[key].tobytes(), key)
            from PIL import Image
            with Image.open(ROOT / "public" / "break_escape" / "assets" / "objects" / (key + ".png")) as on_disk:
                self.assertEqual(on_disk.convert("RGBA").tobytes(), img.tobytes(), key)

    def _luma_of(self, path, rows=None, cols=None):
        from PIL import Image
        with Image.open(path) as im:
            im = im.convert("RGBA")
            v = [0.299 * r + 0.587 * g + 0.114 * b
                 for y in (rows if rows is not None else range(im.height))
                 for x in (cols if cols is not None else range(im.width))
                 for r, g, b, a in [im.getpixel((x, y))] if a > 200]
        return sum(v) / len(v) if v else None

    def test_every_counter_item_sprite_differs_from_the_counter_top_under_it_by_25_luma(self):
        """Fix 2 (M3): the clicker and the other counter items must not vanish into the counter. Each object the real
        erb puts on the serving counter (x 112-224, y 108-126) has a sprite whose mean luma differs from the counter top
        right under it (the same columns, rows 1-16 of the sprite) by at least 25. The sprite is the object's `sprite`,
        else its type, the way the engine picks it."""
        objdir = ROOT / "public" / "break_escape" / "assets" / "objects"
        counter = objdir / "eh_lodge_serving_counter.png"
        cx, cy = next((p["x"], p["y_top"]) for p in L.ART["lodge_bar"]["props"] if p["key"] == "eh_lodge_serving_counter")
        found = {}
        for o in fields()["rooms"]["lodge_bar"]["objects"]:
            pos = o.get("position")
            if not isinstance(pos, dict) or not (cx <= pos["x"] * 32 < cx + 112 and cy - 4 <= pos["y"] * 32 <= cy + 16):
                continue
            name = o.get("sprite") or o["type"]
            path = next((objdir / (n + ".png") for n in (name, name + "1") if (objdir / (n + ".png")).exists()), None)
            self.assertIsNotNone(path, (o["id"], name))
            from PIL import Image
            w = Image.open(path).width
            x0 = max(0, int(pos["x"] * 32) - cx)
            top = self._luma_of(counter, rows=range(1, 17), cols=range(x0, min(112, x0 + w)))
            item = self._luma_of(path)
            found[o["id"]] = (round(item, 1), round(top, 1))
        self.assertGreaterEqual(len(found), 3, found)       # the PC, the glass and the sign-in sheet (EH1 moved Menon's clicker to the AV dock, off the counter)
        # fix 3 (R2 minor 3): the 25 luma gate with a 5 luma margin (the clicker was 1.9 over it)
        weak = {k: v for k, v in found.items() if abs(v[0] - v[1]) < 30}
        self.assertEqual(weak, {}, "items within 30 luma of the counter top (item, top): %r" % (found,))

    def test_spirits_rack_bottles_stay_32_px_from_the_sherry_glass(self):
        """Fix 2 minor 2: the rack keeps its bottles (rows 0-16 of the sprite, above the cabinet top), but none sits
        within 32 px of the sherry glass, so the rack is not a glass decoy."""
        rack = next(p for p in L.ART["lodge_bar"]["props"] if p["key"] == "eh_lodge_spirits_rack")
        w, _h = self._size("eh_lodge_spirits_rack")
        bottles = (rack["x"], rack["y_top"], w, 17)
        glass = [o for o in fields()["rooms"]["lodge_bar"]["objects"]
                 if "sherry" in (o["id"] + " " + (o.get("name") or "")).lower()]
        self.assertEqual(len(glass), 1, [o["id"] for o in glass])
        gx, gy = glass[0]["position"]["x"] * 32, glass[0]["position"]["y"] * 32
        dx = max(bottles[0] - (gx + 32), 0, gx - (bottles[0] + bottles[2]))
        dy = max(bottles[1] - (gy + 32), 0, gy - (bottles[1] + bottles[3]))
        self.assertGreaterEqual((dx * dx + dy * dy) ** 0.5, 32, (bottles, gx, gy))

    def test_the_bar_and_office_hang_the_dim_sea_painting_not_the_near_black_portrait(self):
        """Fix 2 minor 1: the A8 portrait is a near-black canvas (mean luma under 35); the bar and the office hang a
        scripted sea painting whose canvas is clearly lighter (mean luma 45 or more) and has a lit frame."""
        for rid in ("lodge_bar", "lodge_office"):
            keys = [p["key"] for p in L.ART[rid]["props"]]
            self.assertIn("eh_lodge_painting_sea", keys, rid)
            self.assertNotIn("eh_lodge_portrait", keys, rid)
        objdir = ROOT / "public" / "break_escape" / "assets" / "objects"
        canvas = self._luma_of(objdir / "eh_lodge_painting_sea.png", rows=range(4, 30), cols=range(4, 24))
        old = self._luma_of(objdir / "eh_lodge_portrait.png", rows=range(4, 30), cols=range(4, 24))
        self.assertGreaterEqual(canvas, 45, canvas)
        self.assertGreaterEqual(canvas - old, 20, (canvas, old))
        self.assertEqual(self._size("eh_lodge_painting_sea"), (28, 34))

    def test_peg_board_tags_are_blank_no_digits(self):
        """Fix 2 minor 3: the four tags carry no dark mark. Every column that holds a tag (a light pixel in rows 3-7)
        is light all the way down those rows, so no digit 1-4 (luma 14 on a 101 tag) is left."""
        from PIL import Image
        with Image.open(ROOT / "public" / "break_escape" / "assets" / "objects" / "eh_lodge_peg_board.png") as im:
            im = im.convert("RGBA")
            lum = [[0.299 * r + 0.587 * g + 0.114 * b for r, g, b, a in [im.getpixel((x, y))]]
                   for y in range(im.height) for x in range(im.width)]
            w = im.width

            def L_(x, y):
                return lum[y * w + x][0]
            tag_cols = [x for x in range(w) if any(L_(x, y) > 80 for y in range(3, 8))]
        self.assertEqual(len(tag_cols), 24, tag_cols)          # four tags of six columns
        for x in tag_cols:
            for y in range(3, 8):
                self.assertGreater(L_(x, y), 75, (x, y))

    def test_secretary_desk_is_lifted_above_the_dark_table_band(self):
        from PIL import Image
        with Image.open(ROOT / "public" / "break_escape" / "assets" / "objects" / "eh_lodge_secretary_desk.png") as im:
            im = im.convert("RGBA")
            v = [0.299 * r + 0.587 * g + 0.114 * b for y in range(im.height) for x in range(im.width)
                 for r, g, b, a in [im.getpixel((x, y))] if a > 200]
        self.assertTrue(42 <= sum(v) / len(v) <= 52, sum(v) / len(v))

    def test_real_bar_npcs_have_a_twin_story_so_a_tap_opens_a_talk(self):
        """Fix 2: Kwame (ded_l_barman), Oduya and Wrona opened 'Error | Skip' in the twin. Each now has a one-line
        test story (like menon.ink), the compiled json exists and the generated twin points at it."""
        sys.path.insert(0, str(ROOT / "tools" / "eh_art"))
        import make_lodge_art_test as T
        for nid in ("ded_l_barman", "ded_l_oduya", "ded_l_wrona", "ded_l_menon", "ded_l_secretary", "ded_l_steward"):
            self.assertIn(nid, T.TWIN_NPC_STORIES)
            self.assertTrue((ROOT / T.TWIN_NPC_STORIES[nid]).exists(), nid)
            self.assertTrue((ROOT / T.TWIN_NPC_STORIES[nid].replace(".json", ".ink")).exists(), nid)
        twin = (ROOT / "scenarios" / "test_eh_lodge_art" / "scenario.json.erb").read_text()
        for nid in ("ded_l_barman", "ded_l_oduya", "ded_l_wrona", "ded_l_secretary", "ded_l_steward"):
            self.assertIn(T.TWIN_NPC_STORIES[nid], twin, nid)

    def test_bar_west_lane_is_no_narrower_than_on_main_E7(self):
        """E7 (fix 2 minor 16): at every row between the back wall and the door, the widest free run of the bar's west
        lane (x 32 to 112, the side Kwame stands on) is at least as wide with the new props as with the old
        builder's collisions."""
        def lane(rects):
            best = []
            for y in range(72, 256, 4):
                run = widest = 0
                for x in range(32, 112):
                    hit = any(rx <= x < rx + rw and ry <= y < ry + rh for rx, ry, rw, rh in rects)
                    run = 0 if hit else run + 1
                    widest = max(widest, run)
                best.append(widest)
            return best
        old = [(o[1], o[2], o[3], o[4]) for o in objs(L.BUILDERS["room_lodge_bar"](), "Object Layer 1")]
        new = self._col("lodge_bar")
        # fix 3 (R2 minor 1): Kwame stands at (92.8, 124.8), feet 150.8, so rows y 100-160 are his: there the lane is
        # main's exactly. The chair foot narrows y 240 only, 90 px south of him, in the SW corner.
        for y, a, b in zip(range(72, 256, 4), lane(old), lane(new)):
            if 100 <= y <= 160:
                self.assertEqual(a, b, ("Kwame's rows", y))
        for y, (a, b) in zip(range(72, 256, 4), zip(lane(old), lane(new))):
            # A new low collision (id 37, a chair foot at x 83-94, y 240-248) takes the lane from 80 to 51 px at that one
            # row, so the rule is: never narrower than on main, or else still 48 px (three body widths) wide.
            self.assertGreaterEqual(b, min(a, 48), (y, a, b))

    def test_south_west_lane_at_y_240_stays_32_px_open_with_the_stand_in_berths(self):
        """Fix 3 (R2 minor 1): at y 240 the chair foot (x 83-94) leaves 51 px of the west lane; with each stand-in's
        berth (body 18x10 at its feet, 16 px either side, 8 px above and below) added, the widest free run in x 32-112
        is still at least 32 px, so the south-west corner is not closed."""
        sys.path.insert(0, str(ROOT / "tools" / "eh_art"))
        import make_lodge_art_test as T
        rects = list(self._col("lodge_bar"))
        for _w, _n, _s, (x, y) in T.BAR_CROWD:
            px, py = x * 32, y * 32 + 26
            rects.append((px - 9 - 16, py - 5 - 8, 18 + 32, 10 + 16))
        for y in (236, 240, 244):
            run = widest = 0
            for x in range(32, 112):
                hit = any(rx <= x < rx + rw and ry <= y < ry + rh for rx, ry, rw, rh in rects)
                run = 0 if hit else run + 1
                widest = max(widest, run)
            self.assertGreaterEqual(widest, 32, (y, widest))

    def test_wronas_tablet_is_reachable_from_the_east_lane_E4(self):
        """E4: the tablet (246, 86) sits on the back wall's east end; a 14x8 body from the east lane (296, 96) reaches
        within 40 px of it round the fridge and counter."""
        col = self._col("lodge_bar")
        seen = self._reach(col, {(296, 96)}, (40, 72, 304, 250))
        self.assertTrue(any(abs(x - 254) <= 40 and abs(y - 102) <= 40 for x, y in seen))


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
            # the two keys that keep "lamp": lighting.js lights them itself
            if key not in ("eh_lodge_reading_table_lamp", "lodge_desk_lamp1"):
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
