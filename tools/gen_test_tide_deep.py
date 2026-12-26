import re, json, sys, os
root = sys.argv[1]
src = open(os.path.join(root, 'scenarios/test_body_search/scenario.json.erb')).read()
m = re.match(r'<% pq_tide = (\{.*?\}) %>', src)
vals = dict((k.strip(), int(v)) for k, v in re.findall(r'(\w+):\s*(-?\d+)', m.group(1)))
s = re.sub(r'<%[^=].*?%>', '', src, flags=re.S)
s = re.sub(r'<%=\s*pq_tide\[:(\w+)\]\s*%>', lambda mm: str(vals[mm.group(1)]), s)
d = json.loads(s)

WARN = "Something came up out of the water by the quay steps. It is heading for the lodge."
SAFE = "The lodge is safe again."
d['_comment'] = "T5 tide events, slice 3 demo: the Deep One. Built from test_body_search (its case, revolver and phone) with a foyer and a quay added. Switches stand in for the server's tide_deep_due and the finale opening."
d['scenario_id'] = 'test_tide_deep'
d['scenario_name'] = 'Test: tide deep one'
orig = d['scenario_brief']
d['scenario_brief'] = ("TEST: the Deep One tide event. A probe, not a mission.\n\n"
  "In the hall, read 'Raise the tide'. When you are idle you hear the water and the room shakes a little; the handler texts a warning. "
  "20 seconds later a Deep One appears in the foyer (south) and fights you there. It never leaves the foyer. While it is up nobody talks: a tap gets 'Not now. That thing is in the building.' "
  "Knock it out with fists or the revolver: 'The lodge is safe again.', talk opens, and tapping the body says what is on it. "
  "Lose and you wake in the hall at full health; it stays hurt, so try again. A shot at it, with Sam Ross, Abena Asante and Tom Reid standing by, asks nothing and accuses nobody. "
  "'Open the finale' clears it without a fight.\n\nThe case behind the revolver: " + orig)
d['show_scenario_brief'] = 'once'
g = d['globalVariables']
for k in ['tide_deep_due', 'tide_deep_warned', 'tide_deep_in', 'tide_deep_up', 'tide_deep_down', 'tide_deep_clear', 'tide_finale_open']:
    g[k] = False
d['talkClosed'] = {"whenGlobal": "tide_deep_in", "untilGlobal": "tide_deep_clear", "line": "Not now. That thing is in the building.", "phoneMembers": []}
d['combat'] = {"respawnCheckpoint": {"room": "pq_hall", "x": 5, "y": 5, "whenGlobal": "tide_deep_up"}}

rooms = d['rooms']
hall = rooms['pq_hall']
hall['connections']['south'] = 'dd_foyer'
moved = [n for n in hall['npcs'] if n['id'] in ('ded_pq_ross', 'bs_steward')]
hall['npcs'] = [n for n in hall['npcs'] if n['id'] not in ('ded_pq_ross', 'bs_steward')]
pos = {'ded_pq_ross': {"x": 3, "y": 3}, 'bs_steward': {"x": 2, "y": 6}}
for n in moved: n['position'] = pos[n['id']]
handler = next(n for n in hall['npcs'] if n['id'] == 'ded_pq_handler')

UP = "globalVars.tide_deep_in === true && globalVars.tide_deep_clear !== true && globalVars.tide_deep_down !== true"
CLEAR = {"tide_deep_clear": True, "tide_deep_up": False}
REVEAL = [{"type": "reveal_hostiles", "npcs": ["dd_deep"]}]
UPSET = {"tide_deep_up": True}
handler.setdefault('eventMappings', []).extend([
  {"eventPattern": "global_variable_changed:tide_deep_warned", "onceOnly": True, "condition": "globalVars.tide_deep_warned === true", "sendTimedMessage": {"delay": 0, "message": WARN}},
  {"eventPattern": "global_variable_changed:tide_deep_in", "condition": UP + " && globalVars.tide_finale_open !== true", "setGlobal": UPSET, "actions": REVEAL},
  {"eventPattern": "global_variable_changed:tide_deep_in", "condition": "globalVars.tide_deep_in === true && globalVars.tide_finale_open === true", "setGlobal": CLEAR},
  {"eventPattern": "global_variable_changed:tide_deep_in", "condition": "globalVars.tide_deep_in === true && globalVars.tide_deep_down === true", "setGlobal": CLEAR},
  {"eventPattern": "global_variable_changed:tide_deep_down", "condition": "globalVars.tide_deep_in === true && globalVars.tide_deep_clear !== true", "setGlobal": CLEAR,
   "actions": [{"type": "hint", "message": SAFE}]},
  {"eventPattern": "global_variable_changed:tide_finale_open", "condition": "globalVars.tide_deep_in === true && globalVars.tide_deep_clear !== true", "setGlobal": CLEAR},
  {"eventPattern": "game_loaded", "condition": UP, "setGlobal": UPSET, "actions": REVEAL},
  {"eventPattern": "room_entered:dd_foyer", "condition": UP, "setGlobal": UPSET, "actions": REVEAL},
  {"eventPattern": "game_loaded", "condition": "globalVars.tide_deep_in === true && globalVars.tide_deep_down === true && globalVars.tide_deep_clear !== true", "setGlobal": CLEAR}
])
def switch(oid, name, pos, text, key):
    return {"type": "notes", "id": oid, "name": name, "position": pos, "takeable": False, "interactable": True, "active": True,
            "readable": True, "readDisplay": "gameDisplay", "addToNotes": False, "observations": "A test switch.", "text": text,
            "triggerOnInteract": [{"type": "set_global", "key": key, "value": True}]}
hall['objects'].extend([
  switch("dd_switch_tide", "Raise the tide", {"x": 3, "y": 5}, "The tide is up (tide_deep_due). The warning comes once you are idle, and the Deep One 20 seconds after it.", "tide_deep_due"),
  switch("dd_switch_finale", "Open the finale", {"x": 9, "y": 5}, "The finale is open (tide_finale_open): the Deep One event is cleared or never starts.", "tide_finale_open")
])

creature = {
  "id": "dd_deep", "displayName": "Deep One", "npcType": "person", "position": {"x": 8, "y": 4}, "spriteSheet": "deep_one",
  "storyPath": "scenarios/ink/generic-npc.json", "currentKnot": "start",
  "_why": "T5 section 5: one creature, nobody's case (tideCreature), 24 HP, damage 4, slugger, leashed to the foyer. Shown by the handler's mappings on tide_deep_in; hidden again only by a clear without a fight.",
  "tideCreature": True, "globalVarOnKO": "tide_deep_down", "koLine": "Sea water and weed. Nothing else.",
  "behavior": {"initiallyHidden": True, "hostile": {"startHostile": True, "keepHostileOnRespawn": True, "leash": True, "chaseRange": 700,
    "aggroDistance": 192, "fightStyle": "slugger", "maxHP": 24, "attackDamage": 4, "attackCooldown": 2500, "chaseSpeed": 85, "revealGraceMs": 1500}},
  "eventMappings": [
    {"eventPattern": "global_variable_changed:tide_deep_clear", "condition": "globalVars.tide_deep_clear === true && globalVars.tide_deep_down !== true", "setVisible": False},
    {"eventPattern": "game_loaded", "condition": "globalVars.tide_deep_clear === true && globalVars.tide_deep_down !== true", "setVisible": False},
    {"eventPattern": "room_entered:dd_foyer", "condition": "globalVars.tide_deep_clear === true && globalVars.tide_deep_down !== true", "setVisible": False}
  ]
}
porter = {"id": "dd_porter", "displayName": "Tom Reid", "npcType": "person", "_why": "A calm staff member (not a suspect), for the shot check.",
          "position": {"x": 3, "y": 6}, "spriteSheet": "derek_lawson", "storyPath": "scenarios/ink/generic-npc.json", "currentKnot": "start"}
d['social']['people'].append({"id": "dd_porter", "name": "Tom Reid", "role": "Porter"})

new_rooms = {}
for k, v in rooms.items():
    new_rooms[k] = v
    if k == 'pq_hall':
        new_rooms['dd_foyer'] = {"type": "room_office", "door_sign": "Foyer", "connections": {"north": "pq_hall", "south": "dd_quay"},
                                 "npcs": moved + [porter, creature], "objects": []}
        new_rooms['dd_quay'] = {"type": "room_eh_lodge_quay", "door_sign": "Quay", "outdoor": {"openSides": ["south", "east", "west"]},
            "lighting": {"mode": "on", "atmosphere": {"waterLap": {"edges": [{"x": 1, "y": 7.75, "w": 19, "side": "n"}], "rects": [{"x": 1, "y": 7.75, "w": 19, "h": 1.875}]}}},
            "connections": {"north": "dd_foyer"}, "npcs": [], "objects": []}
d['rooms'] = new_rooms

HOLD = {"waitUntilIdle": True, "waitForScreens": True, "waitOutCombat": True, "cancelOnGlobal": "tide_finale_open", "condition": "globalVars.tide_finale_open !== true"}
d.setdefault('timers', []).extend([
  dict({"id": "dd_warn_t", "startOnGlobal": "tide_deep_due", "delayMs": 500}, **HOLD, setGlobal={"tide_deep_warned": True}, actions=[
    {"type": "glimpse", "room": "dd_quay", "texture": "deep_one", "frame": "walk_south_frame_000", "tint": "#0b1418", "alpha": 0.85, "showPx": 30, "edgeY": 8.5, "xFromPlayer": 5, "xRange": [2, 19], "fadeMs": 250, "sinkMs": 1050, "ripple": True},
    {"type": "play_sound", "sound": "body_fall"},
    {"type": "play_sound", "sound": "hit_impact", "volume": 0.6},
    {"type": "screen_shake", "strength": 2, "durationMs": 400}]),
  dict({"id": "dd_enter_t", "startOnGlobal": "tide_deep_warned", "delayMs": 20000}, **HOLD, setGlobal={"tide_deep_in": True, "tide_deep_up": True})
])
out = json.dumps(d, indent=2, ensure_ascii=False)
header = "<%# T5 tide events, slice 3 demo (the Deep One). Generated from test_body_search by a one-off script; the pq_tide ERB numbers are written out. %>\n"
os.makedirs(os.path.join(root, 'scenarios/test_tide_deep'), exist_ok=True)
open(os.path.join(root, 'scenarios/test_tide_deep/scenario.json.erb'), 'w').write(header + out + "\n")
print('ok', len(out))
