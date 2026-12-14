"""Build scenarios/test_eh_lodge_art from the lodge's layout, with none of its story.

The test scenario keeps only what the art needs: room ids, types, connections, lighting (with the agreed light
moves), objects (id, type, name, position, sprite) and NPCs (id, name, position, sprite) of the lodge. Every id is
prefixed `t_`. It has no observations, contents, ink, locks, globals or secrets; its NPCs are static, with no story.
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


def pre(s):
    return PREFIX + s


def lighting_for(room_id, lighting, moved, lodge_rooms, torch="b"):
    if not lighting:
        return None
    lg = lodge_rooms.moved_lights(room_id, lighting) if moved else copy.deepcopy(lighting)
    if moved and torch == "a":
        # picks-page option (a): the sea steps lights 0.6 tile higher (lodge_rooms.TORCH_OPTION_A)
        for (rid, idx), (x, y) in lodge_rooms.TORCH_OPTION_A["moves"].items():
            if rid == room_id:
                for lst in [lg.get("lights", [])] + [v.get("lights", []) for v in lg.get("variants", [])]:
                    if idx < len(lst):
                        lst[idx]["x"], lst[idx]["y"] = x, y
    if lg.get("emitters"):
        lg["emitters"] = {(k if k.startswith(TEXTURE_EMITTER_KEYS) else pre(k)): v for k, v in lg["emitters"].items()}
    for i, v in enumerate(lg.get("variants", [])):
        # the lodge's own conditions are code and are not copied: each variant gets a plain test flag instead
        v["condition"] = f"globalVars.t_variant_{room_id}_{i}"
        if v.get("emitters"):
            v["emitters"] = {(k if k.startswith(TEXTURE_EMITTER_KEYS) else pre(k)): e for k, e in v["emitters"].items()}
    return lg


def room_type(spec, rid, types, torch):
    """`old`: every room on its old type. `art`: every art type. `built`: the art type only where its map exists
    (rooms not yet built stay on the old type, so the scenario always loads)."""
    if types == "old":
        return spec["old"]
    if types == "built" and not os.path.exists(os.path.join(ROOT, "public", "break_escape", "assets", "rooms", spec["type"] + ".json")):
        return spec["old"]
    return spec["type"] + "_torcha" if torch == "a" and rid == "lodge_sea_steps" else spec["type"]


def build(types="old", moved=True, torch="b"):
    import lodge_rooms
    f = lodge_fields()
    rooms, flags = {}, {}
    for rid, r in f["rooms"].items():
        spec = lodge_rooms.ART[rid]
        room = {
            "type": room_type(spec, rid, types, torch),
            "door_sign": rid.replace("lodge_", "").replace("_", " ").title(),
            "connections": {d: pre(t) for d, t in r["connections"].items()},
        }
        lg = lighting_for(rid, r.get("lighting"), moved, lodge_rooms, torch)
        if lg:
            room["lighting"] = lg
            for i, _ in enumerate(lg.get("variants", [])):
                flags[f"t_variant_{rid}_{i}"] = False
        room["npcs"] = [{"id": pre(n["id"]), "displayName": n["name"], "npcType": "person", "spriteSheet": n["sprite"],
                         "position": n["position"]} for n in r.get("npcs", [])]
        room["objects"] = [{k: v for k, v in {"type": o["type"], "name": o["name"], "id": pre(o["id"]),
                                               "position": o["position"], "sprite": o["sprite"], "takeable": False,
                                               "observations": "Test object."}.items() if v is not None}
                           for o in r.get("objects", [])]
        rooms[pre(rid)] = room
    return {
        "scenario_id": "test_eh_lodge_art",
        "scenario_name": "Test: Eldritch Hacker lodge art",
        "scenario_brief": "TEST: the lodge's rooms with its layout and no story, to check the art rollout: walkability, fixtures, light points and the shell sheets. Static NPCs, test objects, no puzzles.",
        "endGoal": "Engine test. No win condition.",
        "version": "1.0",
        "show_scenario_brief": "never",
        "startRoom": pre(f["startRoom"]),
        "startPosition": f["startPosition"],
        "disableAttacks": True,
        "player": {"id": "player", "displayName": "Tester", "spriteSheet": "female_hacker_hood_v2"},
        "lighting": f["lighting"],
        # the lodge flame sheets are opt-in: the torches, candle stands and clusters animate in this test
        "propAnimations": {"spooky-candles-eh_lodge_stand": {}, "spooky-candles-eh_lodge_cluster": {},
                           "torch-eh_lodge_wall": {}, "torch-eh_lodge_wall_short": {}},
        "globalVariables": flags,
        "objectives": [{
            "aimId": "test", "title": "Look at the rooms", "description": "Walk the lodge.", "status": "active", "order": 0,
            "tasks": [{"taskId": "reach_vestry", "title": "Reach the vestry", "type": "enter_room",
                       "targetRoom": pre("lodge_vestry"), "status": "active"}],
        }],
        "rooms": rooms,
    }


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
    ap.add_argument("--unmoved", action="store_true", help="keep the lodge's own light positions")
    ap.add_argument("--torch", choices=("a", "b"), default="b", help="sea steps torch option for the picks page (art types only)")
    ap.add_argument("--out", default=os.path.join(ROOT, "scenarios", "test_eh_lodge_art"))
    a = ap.parse_args(argv)
    sc = build(a.types, moved=not a.unmoved, torch=a.torch)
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
