"""Build scenarios/test_eh_lodge_art from the lodge's layout, with none of its story.

The test scenario keeps only what the art needs: room ids, types, connections, lighting (with the agreed light
moves), objects (id, type, name, position, sprite) and NPCs (id, name, position, sprite) of the lodge. Every id is
prefixed `t_`. It has no observations, contents, locks, globals or secrets; its NPCs are static, except the net-mender (a quay patrol
and a one-line test conversation, ink/netmender.ink).
The layout is read by tools/eh_art/lodge_fields.rb, which renders the lodge in memory and prints those fields only,
so the lodge scenario is never written to disk by this tool.

    python3 tools/eh_art/make_lodge_art_test.py            # writes scenarios/test_eh_lodge_art/*
    python3 tools/eh_art/make_lodge_art_test.py --types art  # room_eh_lodge_* types instead of the old sheets

The old room_lodge_* types are the baseline: the validator and the walkability test run on them today and run again
on the art types as each room's art lands.
"""
import argparse
import copy
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "scripts", "room_gen"))

PREFIX = "t_"
TEXTURE_EMITTER_KEYS = ("spooky-candles", "torch-")   # texture prefixes, not object ids: never prefixed


def lodge_fields(sea_hold=True):
    cmd = ["/usr/bin/ruby", "-rerb", os.path.join(HERE, "lodge_fields.rb"),
           os.path.join(ROOT, "scenarios", "eh_lodge", "scenario.json.erb")]
    if not sea_hold:
        cmd.append("--sea-hold=false")
    env = {k: v for k, v in os.environ.items() if not k.startswith(("BUNDLE", "RUBY", "GEM"))}
    out = subprocess.run(cmd, capture_output=True, text=True, check=True, env=env, cwd=ROOT).stdout
    return json.loads(out)


# A4: the quay is open on every side (water south, boathouse east later, kerb walk west, porch north) and the porch is
# open to the south, so the two rooms form an open join (no door, no wall cut) at x 0-352 of the quay's top rows.
# Applied only when the room is on its art type: the old room_lodge_* sheets have no wall-free sides.
OUTDOOR = {"lodge_quay": ["north", "south", "east", "west"], "lodge_porch": ["south"],
           "lodge_terrace": ["south"], "lodge_culvert": ["east"]}   # A5: the sea wall (south) and the outlet (east)

# A5: the bar - terrace E/W door is owned by the terrace (the east room) and uses the sloped oak style. The sloped rule
# needs both rooms on 11-wide maps (the bar's new type), so it is set only when both are on their art types. A lighter
# oak than plain wood, because oak reads very dark under a tint (owner note, A3 picks).
OAK_TINT = "#b8946a"
DOOR_STYLES = {"lodge_terrace": ({"style": "eh_lodge_sd2", "tint": OAK_TINT}, "lodge_bar")}


# A4: the net-mender walks the quay past the storm lantern (x 240): room-local px, y 4.8 tiles; a one-line test story
# (scenarios/test_eh_lodge_art/ink) so tapping him opens a conversation.
PATROLS = {("lodge_quay", "ded_l_netmender"): {"enabled": True, "speed": 55, "waypointMode": "sequential",
                                              "waypoints": [{"x": 5, "y": 4.8, "dwellTime": 3000},
                                                            {"x": 13, "y": 4.8, "dwellTime": 3000}]}}   # 160 to 416 px
STORIES = {"ded_l_netmender": "scenarios/test_eh_lodge_art/ink/netmender.json"}


# B1c: fog, shimmer and glow (lighting.js "Atmosphere", rects in tiles from the room's top-left, 32 px a tile). Applied
# only to a room on its art type. The rects come from each art map's painted water and the collision that keeps the player
# off it (scripts/room_gen/lodge_rooms.py, the shells in assets/tiles/rooms): see work/B1c/DESIGN_REPORT.md. Fog over a
# lane, door or object point never exceeds 0.12. Each room also gets one variant that switches all three off with the
# global t_atmosphere_off, so a proof can shoot every room fog on and off from one scenario.
ATMOSPHERE_OFF_FLAG = "t_atmosphere_off"
ATMOSPHERE = {
    # the sea: the water box x 166-320, y 128-248 beside the stair, then x 208-320 down to y 295 beyond the landing
    "lodge_sea_steps": {
        "fog": {"color": "#9ab8d8", "alpha": 0.25, "speed": 5, "direction": 190,
                "rects": [[5.2, 4.0, 4.8, 3.75], [6.5, 7.75, 3.5, 1.45]]},
        "shimmer": {"color": "#c8d8f0", "alpha": 0.35, "rects": [[5.2, 4.0, 4.8, 3.75], [6.5, 7.75, 3.5, 1.45]]},
    },
    # the water below the kerb: collision from y 244 down, x 32-640 (the wide quay's whole floor width)
    "lodge_quay": {
        "fog": {"color": "#9ab8d8", "alpha": 0.18, "speed": 5, "direction": 0, "rects": [[1.0, 7.7, 19.0, 1.95]]},
        "shimmer": {"color": "#c8d8f0", "alpha": 0.35, "rects": [[1.0, 7.7, 19.0, 1.95]]},
    },
    # the porch's south half, off the entry lane (x 32-96) so that lane stays clear; rows y 256-320 lie under the quay's
    # open join and stay clear. The floor here is lighter than the quay water, and one wisp is only alpha/3 (lighting.js
    # fogSpriteAlpha), and under the light map the dark ambient multiplies it down (0.24 still peaked near 0.03 on
    # screen, proof2). `above: true` adds it over the light map instead, so it reads on the flags as on the water.
    "lodge_porch": {
        "fog": {"color": "#9ab8d8", "alpha": 0.42, "speed": 4, "direction": 0, "above": True,
                "rects": [[3.5, 5.4, 6.5, 2.2]]},
    },
    # the south sea-wall strip and the flags above it (y 256-307); no door or lane is south of the bench
    "lodge_terrace": {
        "fog": {"color": "#9ab8d8", "alpha": 0.2, "speed": 4, "direction": 180, "above": True,
                "rects": [[0.5, 8.0, 10.0, 1.6]]},
    },
    # the channel (x 24-336, y 150-195), fog from x 96 so the S door's west lane (x 32-92) stays clear
    "lodge_culvert": {
        "fog": {"color": "#9ab8d8", "alpha": 0.15, "speed": 4, "direction": 0, "rects": [[3.0, 4.7, 7.4, 1.5]]},
        "shimmer": {"color": "#c8d8f0", "alpha": 0.3, "rects": [[0.8, 4.8, 9.7, 1.3]]},
        "glow": [{"x": 6.4, "y": 1.7, "color": "#5cff9a", "radius": 36, "intensity": 0.35, "effect": "breathe"}],
    },
}

# The quay's two lanterns (y 90) throw light up into the porch's south rows, and the porch's own lamps are at the north
# wall, so the porch side of the join read about 6 levels darker than the quay. One soft lamp at the porch's south end.
JOIN_LIGHTS = {
    "lodge_porch": [{"x": 7.5, "y": 6.0, "color": "#ffd9a0", "radius": 90, "intensity": 0.3}],
}


# A8 (EH1, 16 Dec): the foyer key safe and the hall jack are wall-mounted, so on the 11-wide art maps (east wall one
# tile further out) they move one tile east, onto the new wall line. Position only, in the twin only: the real eh_lodge
# erb moves in B4 (H/DOOR_DRIFT_FOR_58.md). Applied only when the room is on its art type.
EAST_WALL_MOVES = {"lodge_key_safe": (9.2, 5.4), "lodge_hall_jack": (9.3, 4.1)}


# A8: the hall holds the whole cast in the real game (the eh_lodge hall scene), so the twin shows the room crowded: a
# static stand-in per suspect on the four `useFrom` points (tile offsets from each hall table, A8 plan) and two aisle
# points on the runner. Ids are t_hall_<who>; Menon is the room's own NPC at home. Sprites are the suspects' own.
#
# A8 fix (M1): useFrom is a tile offset from the item's slot ("about" points taken from the plan's reading of it):
# Gwen at the display case, Oduya at the tide clock, Wrona at the side table, Quayle at the signing table. Every
# stand-in body (18 px wide, feet box) must sit at hall-local y < 256, off the walls and off every collision box: the
# first build put Wrona on the wall column and Hargreaves inside the AV table's collision, so both logged "Failed to
# escape wall after 51 attempts". The aisle pair now stand south of the AV table (collision y 135-161).
# A8 stand-in follow-up: Oduya and Wrona used to sit in the north pocket, which the AV table block and Menon's
# avoid cells could seal off (a tap could not reach them). Oduya now stands in the west column south of the pew and Wrona in the north-east beside Menon, both reached by
# a lane that stays open (a live tap behind the AV table walked into the table and hit the cup), and the test models
# every other NPC's berth so a pocket sealed by an NPC fails it.
HALL_CROWD = [
    ("gwen", "Gwen Pryce", "female_office_worker_v2", (2.38, 7.12)),     # display case, west of it
    ("oduya", "Delphine Oduya", "female_blowse_v2", (2.1, 5.5)),       # west column, south of the pew, clear of the clock and the west door lane
    ("wrona", "Tomasz Wrona", "male_security_guard_v2", (8.5, 3.3)),    # north-east, south of the east door lane and beside Menon; reached up the open east lane
    # A9 fix 3 (R2 M2): the three aisle stand-ins are 48 px apart, feet to feet (Hargreaves 3.9, secretary 5.4, Quayle
    # 6.9 on y 7.18 so her figure box keeps 32 px from the bag tap), after the fix-2 move left Hargreaves and the
    # secretary 28.8 px apart and a Hargreaves tap opened Quayle.
    ("quayle", "Prof. Harriet Quayle", "female_scientist_v2", (6.9, 7.18)),  # feet < 256; south of the side table, clear of the bag and flight case
    ("hargreaves", "Mei Lin Hargreaves", "female_telecom_v2", (3.9, 7.12)),   # aisle, south of the AV table
    ("secretary", "Siobhan Doyle", "female_nurse1_v2", (5.4, 7.12)),          # aisle
]
# A8 diag: every stand-in has a one-line story so a tap opens a talk, not a "No story path" warning.
HALL_CROWD_INK = {who: f"scenarios/test_eh_lodge_art/ink/hall_{who}.json"
                  for who in ("gwen", "oduya", "wrona", "quayle", "hargreaves", "secretary")}

# A9: the bar's crowd. Oduya and Wrona are the bar's own NPCs (home points in the lodge); these four are the other
# suspects the H2 needs list sends to the bar. Static stand-ins in the open floor south of the tables and east of the
# counter, hidden rows (y >= 256) and the two door lanes (W x32-92, E x260-320, y64-118) left clear. Ids t_bar_<who>.
BAR_CROWD = [
    # Fix 2 (M1/M2): positions are tile coordinates of the sprite's position point; the FEET are 26 px lower
    # (engine BODY_DY), so every row is chosen by feet y (< 256, the cloakroom's back wall hides rows 256-320).
    # Fix 3 (R2 M1): the rule is the A8 hall figure box (x +/-10, y p-56..p+12) against every object's sprite box.
    # A search of the whole floor (H/work/A9/fix3/feasible.py) found room for four such figures at most, not five, so
    # Hargreaves leaves the bar (he stays in the hall). Feet (px): gwen (49.6,173.2) quayle (49.6,221.2)
    # menon (214.4,246.8) secretary (246.4,195.6).
    # Fix 4: a tap on a person must open that person. The engine lists every object whose top-left corner is within
    # 32 px of the tap (core/game.js gatherInteractablesNearClick), so a stand-in's whole tap zone (figure plus 2 px
    # slop) must be more than 32 px from all 15 bar objects. H/work/A9/fix4/feasible4.py: only x 9.2..9.45 (y 6.1..6.95)
    # passes, room for one figure at 48 px spacing. Gwen, Menon and the secretary leave the bar (their ink is gone;
    # Gwen/Menon/secretary stay in the hall). Feet (px): quayle (297.6,234.0).
    ("quayle", "Prof. Harriet Quayle", "female_scientist_v2", (9.3, 6.5)),
]
BAR_CROWD_INK = {who: f"scenarios/test_eh_lodge_art/ink/bar_{who}.json" for who, *_ in BAR_CROWD}

# A8 fix (proof findings c, d, e): twin-only fill-ins so a real tap shows what the art test needs to see. The real
# lodge's flight case and bag are locked containers and the Wi-Fi card is a readable note (scenario_grep masks their
# text, so these are neutral stand-ins with no code in them); Menon gets a one-line test story like the net-mender
# (the real ink needs about thirty synced globals and an external function that the twin does not carry).
TWIN_OBJECT_FILL = {
    "lodge_wifi_card": {"takeable": True, "readable": True, "text": "Guest Wi-Fi card. Ask at the front desk.",
                        "observations": "A laminated card of guest Wi-Fi details."},
    "lodge_key_safe": {"observations": "A small wall safe, locked."},
    "lodge_menon_flightcase": {"locked": False, "hasContents": True, "contents": [
        {"type": "notes", "id": "t_flightcase_note", "name": "Packing list", "takeable": False,
         "readable": True, "text": "Test contents: a packing list."}],
        "observations": "A hard-shelled flight case."},
    "lodge_menon_bag": {"locked": False, "hasContents": True, "contents": [
        {"type": "notes", "id": "t_bag_note", "name": "Spare cable receipt", "takeable": False,
         "readable": True, "text": "Test contents: a receipt."}],
        "observations": "A laptop bag, zipped shut."},
}
# Fix 2: the bar's own three NPCs (barman Kwame, Oduya, Wrona) had no story in the twin, so a tap opened "Error | Skip".
# The real ones carry real ink the twin cannot run (globals and external functions), so each gets a one-line test story.
TWIN_NPC_STORIES = {"ded_l_menon": "scenarios/test_eh_lodge_art/ink/menon.json",
                    "ded_l_barman": "scenarios/test_eh_lodge_art/ink/bar_kwame.json",
                    "ded_l_oduya": "scenarios/test_eh_lodge_art/ink/bar_oduya.json",
                    "ded_l_wrona": "scenarios/test_eh_lodge_art/ink/bar_wrona.json",
                    # fix 3 (proof P3): the office's Siobhan had no story, so a tap on her, her keyboard or the booking
                    # sheet (the taps that open her) showed an Error card. Main's twin has the same gap.
                    "ded_l_secretary": "scenarios/test_eh_lodge_art/ink/office_secretary.json",
                    # fix 5 (run4b): the foyer steward had no story, so a tap on him showed "Error | Failed to load conversation".
                    "ded_l_steward": "scenarios/test_eh_lodge_art/ink/foyer_steward.json",
                    # the in-person opening: the handler on the quay
                    "ded_l_opening_handler": "scenarios/test_eh_lodge_art/ink/opening_handler.json",
                    # fix 5 step 4: every other twin NPC had no story either. Quayle and Hargreaves (the vestry pair) reuse
                    # the hall stand-in lines; the undercroft's sixteen figures share one line.
                    "ded_l_quayle": "scenarios/test_eh_lodge_art/ink/hall_quayle.json",
                    "ded_l_hargreaves": "scenarios/test_eh_lodge_art/ink/hall_hargreaves.json",
                    **{f"ded_l_{k}": "scenarios/test_eh_lodge_art/ink/undercroft_figure.json" for k in (
                        "robed_doorman_1", "robed_doorman_2", "rite_quayle", "rite_menon", "rite_oduya", "rite_wrona",
                        "rite_hargreaves", "deep_1", "deep_2", "deep_3", "manifest_dim", "manifest_waking",
                        "manifest_risen", "manifest_stands", "dagon_add", "manifest_fed")}}


def pre(s):
    return PREFIX + s


def lighting_for(room_id, lighting, moved, lodge_rooms):
    if not lighting:
        return None
    lg = lodge_rooms.moved_lights(room_id, lighting) if moved else copy.deepcopy(lighting)
    lg = lodge_rooms.anchor_emitters(room_id, lg)
    if lg.get("emitters"):
        lg["emitters"] = {(k if k.startswith(TEXTURE_EMITTER_KEYS) else pre(k)): v for k, v in lg["emitters"].items()}
    for i, v in enumerate(lg.get("variants", [])):
        # the lodge's own conditions are code and are not copied: each variant gets a plain test flag instead
        v["condition"] = f"globalVars.t_variant_{room_id}_{i}"
        if v.get("emitters"):
            v["emitters"] = {(k if k.startswith(TEXTURE_EMITTER_KEYS) else pre(k)): e for k, e in v["emitters"].items()}
    return lg


def room_type(spec, rid, types):
    """`old`: every room on its old type. `art`: every art type. `built`: the art type only where its map exists
    (rooms not yet built stay on the old type, so the scenario always loads)."""
    if types == "old":
        return spec["old"]
    if types == "built" and not os.path.exists(os.path.join(ROOT, "public", "break_escape", "assets", "rooms", spec["type"] + ".json")):
        return spec["old"]
    return spec["type"]


def build(types="old", moved=True, hall_crowd=True, bar_crowd=True):
    import lodge_rooms
    f = lodge_fields()
    rooms, flags = {}, {}
    for rid, r in f["rooms"].items():
        spec = lodge_rooms.ART[rid]
        room = {
            "type": room_type(spec, rid, types),
            "door_sign": rid.replace("lodge_", "").replace("_", " ").title(),
            "connections": {d: pre(t) for d, t in r["connections"].items()},
        }
        if rid in OUTDOOR and room["type"] == spec["type"]:
            room["outdoor"] = {"openSides": list(OUTDOOR[rid])}
        if rid in DOOR_STYLES and room["type"] == spec["type"]:
            style, partner = DOOR_STYLES[rid]
            if room_type(lodge_rooms.ART[partner], partner, types) == lodge_rooms.ART[partner]["type"]:
                room["doorStyle"] = dict(style)
        art_type = room["type"] == spec["type"]
        lg = lighting_for(rid, lodge_rooms.test_lighting(rid, r.get("lighting")) if art_type else r.get("lighting"), moved, lodge_rooms)
        if lg:
            room["lighting"] = lg
            for i, _ in enumerate(lg.get("variants", [])):
                flags[f"t_variant_{rid}_{i}"] = False
            if art_type and rid in ATMOSPHERE:
                lg.update(copy.deepcopy(ATMOSPHERE[rid]))
                lg.setdefault("variants", []).append({"condition": f"globalVars.{ATMOSPHERE_OFF_FLAG} === true",
                                                      "fog": None, "shimmer": None, "glow": []})
                flags[ATMOSPHERE_OFF_FLAG] = False
            if art_type and rid in JOIN_LIGHTS:
                have = {(l.get("x"), l.get("y")) for l in lg.get("lights", [])}
                lg.setdefault("lights", []).extend(copy.deepcopy(l) for l in JOIN_LIGHTS[rid] if (l["x"], l["y"]) not in have)
        room["npcs"] = [{"id": pre(n["id"]), "displayName": n["name"], "npcType": "person", "spriteSheet": n["sprite"],
                         "position": n["position"]} for n in r.get("npcs", [])]
        for o in r.get("objects", []):
            if art_type and o["id"] in EAST_WALL_MOVES:
                o["position"] = dict(o["position"], x=EAST_WALL_MOVES[o["id"]][0], y=EAST_WALL_MOVES[o["id"]][1])
        room["objects"] = [{k: v for k, v in {"type": o["type"], "name": o["name"], "id": pre(o["id"]),
                                               "position": o["position"], "sprite": o["sprite"], "takeable": False,
                                               "observations": "Test object.",
                                               **(TWIN_OBJECT_FILL.get(o["id"], {}) if art_type else {})}.items() if v is not None}
                           for o in r.get("objects", [])]
        if art_type:
            for n in room["npcs"]:
                for who, story in TWIN_NPC_STORIES.items():
                    if n["id"] == pre(who):
                        n["storyPath"], n["currentKnot"] = story, "start"
        if art_type and rid == "lodge_hall" and hall_crowd:
            room["npcs"].extend({"id": f"t_hall_{who}", "displayName": name, "npcType": "person", "spriteSheet": sprite,
                                 "position": {"x": x, "y": y},
                                 "storyPath": HALL_CROWD_INK[who], "currentKnot": "start",
                                 "spriteTalk": f"assets/characters/{sprite[:-3]}_talk.png",
                                 "spriteVisemes": f"assets/characters/{sprite[:-3]}_visemes.png"}
                                for who, name, sprite, (x, y) in HALL_CROWD)
        if art_type and rid == "lodge_bar" and bar_crowd:
            room["npcs"].extend({"id": f"t_bar_{who}", "displayName": name, "npcType": "person", "spriteSheet": sprite,
                                 "position": {"x": x, "y": y},
                                 "storyPath": BAR_CROWD_INK[who], "currentKnot": "start",
                                 "spriteTalk": f"assets/characters/{sprite[:-3]}_talk.png",
                                 "spriteVisemes": f"assets/characters/{sprite[:-3]}_visemes.png"}
                                for who, name, sprite, (x, y) in BAR_CROWD)
        rooms[pre(rid)] = room
    # A4: the porch's south 64 px sit under the quay's open join, and the engine gives that overlap to the quay's ambient
    # fill (lighting.js fillAreas). A different porch ambient shows as a darker rectangle across the join, so the two
    # rooms of the one quayside share the quay's ambient.
    q, p = rooms.get(pre("lodge_quay"), {}), rooms.get(pre("lodge_porch"), {})
    if q.get("lighting") and p.get("lighting"):
        p["lighting"]["ambient"] = q["lighting"]["ambient"]
        # No join lights needed: lighting.js draws both fills of an open join before either room's lights, so the
        # porch's last panel rows keep their light across the overlap.
    for rid, patrol in PATROLS.items():
        for n in rooms.get(pre(rid[0]), {}).get("npcs", []):
            if n["id"] == pre(rid[1]):
                n["behavior"] = {"patrol": copy.deepcopy(patrol)}
                n["storyPath"] = STORIES[rid[1]]
                n["currentKnot"] = "start"
    sc = {
        "scenario_id": "test_eh_lodge_art",
        "scenario_name": "Test: Eldritch Hacker lodge art",
        "scenario_brief": "TEST: the lodge's rooms with its layout and no story, to check the art rollout: walkability, fixtures, light points and the shell sheets. One test patrol and one-line talk for the net-mender, otherwise static NPCs, test objects, no puzzles.",
        "endGoal": "Engine test. No win condition.",
        "version": "1.0",
        "show_scenario_brief": "never",
        "startRoom": pre(f["startRoom"]),
        "startPosition": f["startPosition"],
        "disableAttacks": True,
        "player": {"id": "player", "displayName": "Tester", "spriteSheet": "female_hacker_hood_v2"},
        "lighting": f["lighting"],
        # the lodge flame sheets are opt-in: the torches, candle stands and clusters animate in this test
        "propAnimations": {"spooky-candles-eh_lodge_stand": {}, "spooky-candles-eh_lodge_cluster": {}, "spooky-candles-eh_lodge_candelabra": {},
                           "spooky-candles-eh_lodge_candelabra": {},
                           "torch-eh_lodge_wall": {}, "torch-eh_lodge_wall_short": {}, "eh_lodge_storm_lantern": {}},
        "globalVariables": flags,
        "objectives": [{
            "aimId": "test", "title": "Look at the rooms", "description": "Walk the lodge.", "status": "active", "order": 0,
            "tasks": [{"taskId": "reach_vestry", "title": "Reach the vestry", "type": "enter_room",
                       "targetRoom": pre("lodge_vestry"), "status": "active"}],
        }],
        "rooms": rooms,
    }
    if f.get("colorGrade"):   # the live lodge's grade, copied so twin shots match it
        sc["colorGrade"] = copy.deepcopy(f["colorGrade"])
    return sc


MISSION = {
    "display_name": "Eldritch Hacker Lodge Art Test",
    "description": "Technical test: the Eldritch Hacker lodge layout with no story, for the lodge art rollout.",
    "difficulty_level": 1,
    "secgen_scenario": None,
    "collection": "testing",
}


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--types", choices=("old", "art", "built"), default="old")
    ap.add_argument("--hall-crowd", action=argparse.BooleanOptionalAction, default=True,
                    help="static stand-ins for the six suspects in the art hall (default on)")
    ap.add_argument("--bar-crowd", action=argparse.BooleanOptionalAction, default=True,
                    help="static stand-ins for five suspects in the art bar (default on)")
    ap.add_argument("--unmoved", action="store_true", help="keep the lodge's own light positions")
    ap.add_argument("--out", default=os.path.join(ROOT, "scenarios", "test_eh_lodge_art"))
    a = ap.parse_args(argv)
    sc = build(a.types, moved=not a.unmoved, hall_crowd=a.hall_crowd, bar_crowd=a.bar_crowd)
    os.makedirs(a.out, exist_ok=True)
    with open(os.path.join(a.out, "scenario.json.erb"), "w") as fh:
        json.dump(sc, fh, indent=2)
        fh.write("\n")
    with open(os.path.join(a.out, "mission.json"), "w") as fh:
        json.dump(MISSION, fh, indent=2)
        fh.write("\n")
    print(f"wrote {a.out}: {len(sc['rooms'])} rooms, types={a.types}")


if __name__ == "__main__":
    main()
