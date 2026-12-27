"""Builds scenarios/test_tide_sleepwalker (T5 tide events, slice 9). Run from the tree root: python3 tools/gen_test_tide_sleepwalker.py .
Edit this, not the output. The walker's ink is scenarios/ink/tide_sleepwalker.ink (compile to .json with bin/inklecate)."""
import json, os, sys
root = sys.argv[1]
WALKER_SPRITE = "sleepwalker_pyjamas"     # the ONE place the walker's sprite is set
BEAST_SPRITE = "deep_one_pyjamas"         # one word: "deep_one" to go back to the plain creature
BEAST_DELAY_MS = 20000                    # demo: the lodge uses 60000 ("about a minute later")

UP = ("globalVars.tide_sleeper_beast_in && !globalVars.tide_sleeper_beast_down && !globalVars.tide_sleeper_beast_gone"
      " && !globalVars.tide_finale_open")
GONE = "globalVars.tide_sleeper_beast_gone"
HOLD = {"waitUntilIdle": True, "waitForScreens": True, "waitOutCombat": True}


def switch(oid, name, pos, text, key, value=True, extra=None):
    return {"type": "notes", "id": oid, "name": name, "position": pos, "takeable": False, "interactable": True, "active": True,
            "readable": True, "readDisplay": "gameDisplay", "addToNotes": False, "observations": "A test switch.", "text": text,
            "triggerOnInteract": [{"type": "set_global", "key": key, "value": value}] + (extra or [])}


glob = {"doom_level": 0}
for k in ["doom_threshold_robes", "tide_sleeper_due", "tide_sleeper_warned", "tide_sleeper_cost", "tide_sleeper_home",
          "tide_sleeper_beast_in", "tide_sleeper_beast_up", "tide_sleeper_beast_down", "tide_sleeper_beast_gone", "tide_deep_due", "tide_deep_up", "tide_finale_open", "tide_never"]:
    glob[k] = False

handler = {
  "id": "sw_handler", "displayName": "Priya Nair", "npcType": "phone", "avatar": "assets/characters/priya_raghavan_headshot.png",
  "phoneId": "player_phone", "storyPath": "scenarios/ink/tide_sleepwalker.json", "currentKnot": "handler",
  "_why": "Texts the cost and what became of the walker. Holds the creature's reveal and repair mappings (a phone contact's mappings are always registered).",
  "eventMappings": [
    {"eventPattern": "global_variable_changed:tide_sleeper_cost", "onceOnly": True, "condition": "globalVars.tide_sleeper_cost && !globalVars.tide_sleeper_home",
     "sendTimedMessage": {"delay": 0, "message": "Priya Nair: The coastguard just logged someone walking off your quay into the sea. Something else is moving in the water by the lodge. If it climbs out, keep clear of it or knock it down."},
     "actions": [{"type": "play_sound", "sound": "body_fall"},
                 {"type": "glimpse", "room": "sw_quay", "texture": BEAST_SPRITE, "frame": "walk_south_frame_000", "tint": "#0b1418", "alpha": 0.85, "showPx": 30,
                  "edgeY": 7.62, "xFromPlayer": 4, "xRange": [6, 10], "fadeMs": 250, "sinkMs": 1050, "ripple": True}]},
    {"eventPattern": "global_variable_changed:tide_sleeper_beast_in", "condition": UP, "setGlobal": {"tide_sleeper_beast_up": True},
     "actions": [{"type": "reveal_hostiles", "npcs": ["sw_beast"]}]},
    {"eventPattern": "global_variable_changed:tide_sleeper_beast_down", "onceOnly": True,
     "condition": "globalVars.tide_sleeper_beast_in && globalVars.tide_sleeper_beast_down", "setGlobal": {"tide_sleeper_beast_up": False},
     "actions": [{"type": "hint", "title": "", "message": "It is down. The lodge is quiet again."}],
     "sendTimedMessage": {"delay": 6000, "message": "A boatman just rang. He found the sleepwalker on the quay steps, pyjamas torn, soaked through and fast asleep. Alive."}},
    {"eventPattern": "global_variable_changed:tide_finale_open", "condition": "globalVars.tide_sleeper_beast_in && !globalVars.tide_sleeper_beast_down",
     "setGlobal": {"tide_sleeper_beast_up": False}},
    {"eventPattern": "game_loaded", "condition": UP, "setGlobal": {"tide_sleeper_beast_up": True}, "actions": [{"type": "reveal_hostiles", "npcs": ["sw_beast"]}]},
    {"eventPattern": "room_entered:sw_foyer", "condition": UP, "setGlobal": {"tide_sleeper_beast_up": True}, "actions": [{"type": "reveal_hostiles", "npcs": ["sw_beast"]}]},
    {"eventPattern": "game_loaded", "condition": "globalVars.tide_sleeper_beast_up && globalVars.tide_sleeper_beast_down", "setGlobal": {"tide_sleeper_beast_up": False}},
    {"eventPattern": "game_loaded", "condition": "globalVars.tide_sleeper_beast_up && globalVars.tide_sleeper_beast_gone", "setGlobal": {"tide_sleeper_beast_up": False}}
  ]
}

walker = {
  "id": "sw_walker", "displayName": "Sleepwalker", "npcType": "person", "position": {"x": 8, "y": 7.2}, "spriteSheet": WALKER_SPRITE,
  "spriteTalk": "assets/characters/" + WALKER_SPRITE + "_headshot.png",
  "storyPath": "scenarios/ink/tide_sleepwalker.json", "currentKnot": "start",
  "_why": "A nameless extra in striped pyjamas: never a suspect. Walks in slowly to the water's edge on tide_sleeper_warned and stands there until talked home (tide_sleeper_home) or the server writes tide_sleeper_cost.",
  "nonCombatant": True,  # a punch passes through: never hostile, never knocked out (npc-hostile.js isNPCNonCombatant)
  "behavior": {"initiallyHidden": True, "facePlayer": False},
  "eventMappings": [
    {"eventPattern": "global_variable_changed:tide_sleeper_warned", "condition": "globalVars.tide_sleeper_warned && !globalVars.tide_sleeper_cost && !globalVars.tide_sleeper_home",
     "walkIn": {"from": "sw_foyer", "speed": 40, "timeoutMs": 30000, "face": "south"}},
    {"eventPattern": "global_variable_changed:tide_sleeper_home", "condition": "globalVars.tide_sleeper_home",
     "walkOut": {"to": "sw_foyer", "openDoor": True, "speed": 60, "timeoutMs": 30000},
     "actions": [{"type": "hint", "title": "", "message": "You talked the sleepwalker back from the edge."}]},
    {"eventPattern": "global_variable_changed:tide_sleeper_cost", "condition": "globalVars.tide_sleeper_cost && !globalVars.tide_sleeper_home",
     "walkOut": {"to": {"room": "sw_quay", "x": 8, "y": 7.2}, "stepOff": {"dx": 0, "dy": 24, "ms": 600}, "speed": 40, "timeoutMs": 15000}},
    {"eventPattern": "room_entered:sw_quay", "condition": "globalVars.tide_sleeper_warned && !globalVars.tide_sleeper_cost && !globalVars.tide_sleeper_home", "setVisible": True},
    {"eventPattern": "room_entered:sw_quay", "condition": "globalVars.tide_sleeper_cost", "setVisible": False},
    {"eventPattern": "room_entered:sw_quay", "condition": "globalVars.tide_sleeper_home", "setVisible": False}
  ]
}

beast = {
  "id": "sw_beast", "displayName": "Lesser Deep One", "npcType": "person", "position": {"x": 5, "y": 6}, "spriteSheet": BEAST_SPRITE,
  "spriteTalk": "assets/characters/" + BEAST_SPRITE + "_headshot.png",
  "storyPath": "scenarios/ink/tide_sleepwalker.json", "currentKnot": "beast",
  "_why": "The lesser creature: the walker, changed (same pyjamas). Nobody's case (tideCreature), 16 HP, leashed to the foyer. Never up with the big one: each entry timer holds on the other's _up.",
  "tideCreature": True, "globalVarOnKO": "tide_sleeper_beast_down", "koLine": "Sea water, weed, and a torn scrap of striped pyjamas.",
  "behavior": {"initiallyHidden": True, "hostile": {"startHostile": True, "keepHostileOnRespawn": True, "leash": True, "chaseRange": 600,
    "aggroDistance": 160, "fightStyle": "slugger", "maxHP": 16, "attackDamage": 3, "attackCooldown": 2600, "chaseSpeed": 75, "revealGraceMs": 1500}},
  "eventMappings": [
    {"eventPattern": "global_variable_changed:tide_finale_open",
     "condition": "globalVars.tide_finale_open && globalVars.tide_sleeper_beast_in && !globalVars.tide_sleeper_beast_down", "setVisible": False},
    {"eventPattern": "room_entered:sw_foyer",
     "condition": "globalVars.tide_finale_open && globalVars.tide_sleeper_beast_in && !globalVars.tide_sleeper_beast_down", "setVisible": False},
    {"eventPattern": "global_variable_changed:tide_sleeper_beast_gone", "condition": GONE, "setVisible": False},
    {"eventPattern": "room_entered:sw_foyer", "condition": GONE, "setVisible": False}
  ]
}

CARD = ("SLEEPWALKER TEST\n\nThe tide brings one event here: a sleepwalker. Pull the sluice lever to bring it now (or wait one to two minutes).\n\n"
  "You hear slow footsteps. Go south through the foyer to the quay: someone in striped pyjamas is standing at the water's edge.\n\n"
  "Dealt with: tap them and talk them back calmly. Grabbing or shouting only frightens them; try again. They wake and walk home.\n\n"
  "Ignored: about a minute after the footsteps (a little more, as the tide moves on a minute tick), they walk into the sea. About 20 seconds later something in the same pyjamas comes up into the foyer and fights you there. "
  "Knock it down. Lose and you wake here, with it still hurt. Once it is down the handler texts what became of the walker.\n\n"
  "Stand-in switches: 'Big one due' sends the lesser creature back to the water (after your fight, if you are fighting it) and brings the big one up a few seconds later. If the lesser one has not come yet, it never does. 'Big one down' puts the big one down. 'Open the finale' calls it all off.")

d = {
  "scenario_id": "test_tide_sleepwalker",
  "scenario_name": "Test: tide sleepwalker",
  "_comment": "T5 tide events, slice 9 demo: the sleepwalker, dealt by the real server tideEvents block (one mark, one pool event). Not a mission.",
  "scenario_brief": "TEST: the sleepwalker tide event. A probe, not a mission. Read the test card on the wall first.",
  "show_scenario_brief": "once",
  "endGoal": "Deal with the sleepwalker, or ignore them and deal with what comes up from the water.",
  "startRoom": "sw_hall", "startPosition": {"x": 5, "y": 5},
  "player": {"id": "player", "displayName": "Agent", "spriteSheet": "female_hacker_hood_v2"},
  "startItemsInInventory": [{"type": "phone", "name": "Your phone", "takeable": True, "id": "player_phone", "phoneId": "player_phone",
                             "npcIds": ["sw_handler"], "observations": "Your work phone."}],
  "globalVariables": glob,
  "doom": {"label": "Tide", "description": "The sea at the quay. It creeps up on its own and the sluice lever raises it.", "style": "tide", "max": 60, "start": 0,
    "drift": {"perMinute": 1, "until": 60, "pauseIn": ["vm", "conversation"]},
    "sources": {"surge": {"amount": 10, "reason": "The sluice is open: the tide surges", "repeat": 6}},
    "thresholds": [{"id": "robes", "at": 40, "label": "High water", "icon": "alarm", "toast": "High water. Events not yet shown are called off."}]},
  "tideEvents": {"_why": "Demo numbers: one mark and one event so a tester sees it in a minute. The lodge deals the sleeper from its pool of four.",
    "marks": [{"id": "ev_1", "peakRise": 3, "minutes": 1}],
    "pool": [{"id": "sleeper", "due": "tide_sleeper_due", "warned": "tide_sleeper_warned", "cost": "tide_sleeper_cost", "fixedTask": "tide_sleeper_fixed"}],
    "gapSeconds": 20, "deadlineMinutes": 1, "unwarnedMinutes": 3, "dropGlobals": ["doom_threshold_robes"], "finaleGlobals": ["tide_finale_open"]},
  "combat": {"respawnCheckpoint": {"room": "sw_hall", "x": 5, "y": 6, "whenGlobal": "tide_sleeper_beast_up"}},
  "timers": [
    dict({"id": "sw_warn_t", "label": "Footsteps", "startOnGlobal": "tide_sleeper_due", "delayMs": 500}, **HOLD,
         cancelOnGlobal="doom_threshold_robes", condition="globalVars.tide_sleeper_due && !globalVars.tide_finale_open",
         setGlobal={"tide_sleeper_warned": True},
         actions=[{"type": "play_sound", "sound": "footsteps"},
                  {"type": "hint", "title": "", "message": "Slow footsteps go past outside, towards the quay. Bare feet, by the sound of it."}]),
    # The big one is due: the lesser one goes back to the water. Out of a fight only, so it never vanishes mid-fight.
    # Listed before the other two, and due before the big one can be, so the two are never up together.
    {"id": "sw_beast_leave_t", "startOnGlobal": "tide_deep_due", "delayMs": 500, "waitOutCombat": True,
     "condition": "globalVars.tide_sleeper_beast_in && !globalVars.tide_sleeper_beast_down",
     "setGlobal": {"tide_sleeper_beast_gone": True, "tide_sleeper_beast_up": False}},
    # Stand-in for the big one's entry timer (the lodge's comes after its own warning).
    dict({"id": "sw_deep_t", "startOnGlobal": "tide_deep_due", "delayMs": 5000}, **HOLD, cancelOnGlobal="tide_finale_open",
         condition="!globalVars.tide_finale_open", setGlobal={"tide_deep_up": True},
         actions=[{"type": "hint", "title": "", "message": "Stand-in: the big one is up."}]),
    dict({"id": "sw_beast_t", "label": "Something in the water", "startOnGlobal": "tide_sleeper_cost", "delayMs": BEAST_DELAY_MS}, **HOLD,
         holdWhileGlobal="tide_deep_up", cancelOnGlobal="tide_finale_open",
         condition="globalVars.tide_sleeper_cost && !globalVars.tide_sleeper_home && !globalVars.tide_finale_open && !globalVars.tide_deep_due",
         setGlobal={"tide_sleeper_beast_in": True, "tide_sleeper_beast_up": True},
         actions=[{"type": "play_sound", "sound": "hit_impact", "volume": 0.6}, {"type": "screen_shake", "strength": 2, "durationMs": 400},
                  {"type": "hint", "title": "", "message": "A crash. Something wet has come up off the quay and into the foyer."}])
  ],
  "objectives": [
    {"aimId": "sw_aim", "title": "Mind the quay", "description": "Deal with what the tide brings, then open the finale.", "status": "active", "order": 0,
     "tasks": [{"taskId": "sw_task_end", "title": "Open the finale", "type": "manual", "status": "active"}]},
    {"aimId": "sw_aim_hidden", "title": "Tide events", "description": "Hidden: the fix task the server reads.", "status": "locked", "order": 1, "scored": False,
     "unlockCondition": {"globalVariable": "tide_never"},
     "tasks": [{"taskId": "tide_sleeper_fixed", "requireServerGlobal": "tide_sleeper_due", "title": "Sleepwalker home", "type": "manual", "status": "locked", "scored": False, "silent": True},
               {"taskId": "sw_never_task", "title": "Never completed: keeps the hidden aim open", "type": "manual", "status": "locked", "scored": False, "silent": True}]}
  ],
  "rooms": {
    "sw_hall": {"type": "room_office", "door_sign": "Hall", "connections": {"south": "sw_foyer"}, "locked": False, "npcs": [handler], "objects": [
      {"type": "notes", "id": "sw_test_card", "name": "Test card", "position": {"x": 5, "y": 3}, "takeable": False, "readable": True,
       "observations": "How to run this test.", "text": CARD},
      {"type": "pc", "id": "sw_sluice_lever", "name": "Sluice lever", "sprite": "aes_breaker_panel1", "position": {"x": 2, "y": 3}, "takeable": False,
       "interactable": True, "active": True, "observations": "Each pull lets ten more in.",
       "triggerOnInteract": [{"type": "doom_add", "source": "surge"}, {"type": "hint", "title": "", "message": "You pull the lever. The tide surges up ten."}]},
      switch("sw_switch_deep_due", "Big one due", {"x": 7, "y": 7}, "Stand-in: the big creature is due (tide_deep_due). The lesser one goes back to the water.", "tide_deep_due", True),
      switch("sw_switch_deep_down", "Big one down", {"x": 9, "y": 7}, "Stand-in: the big creature is down (tide_deep_up false).", "tide_deep_up", False),
      switch("sw_switch_finale", "Open the finale", {"x": 9, "y": 3}, "The finale is open (tide_finale_open): nothing more comes, and the creature is called off.",
             "tide_finale_open", True, [{"type": "complete_task", "taskId": "sw_task_end"}])]},
    "sw_foyer": {"type": "room_office", "door_sign": "Foyer", "connections": {"north": "sw_hall", "south": "sw_quay"}, "npcs": [beast], "objects": []},
    "sw_quay": {"type": "room_eh_lodge_quay", "door_sign": "Quay", "outdoor": {"openSides": ["south", "east", "west"]},
      "lighting": {"mode": "on", "atmosphere": {"waterLap": {"edges": [{"x": 1, "y": 7.75, "w": 19, "side": "n"}], "rects": [{"x": 1, "y": 7.75, "w": 19, "h": 1.875}]}}},
      "connections": {"north": "sw_foyer"}, "npcs": [walker], "objects": []}
  }
}
out = json.dumps(d, indent=2, ensure_ascii=False)
header = "<%# T5 tide events, slice 9 demo (the sleepwalker). Built by tools/gen_test_tide_sleepwalker.py: edit that, not this. Not part of the campaign. %>\n"
os.makedirs(os.path.join(root, 'scenarios/test_tide_sleepwalker'), exist_ok=True)
open(os.path.join(root, 'scenarios/test_tide_sleepwalker/scenario.json.erb'), 'w').write(header + out + "\n")
mission = {"display_name": "Test: tide sleepwalker",
  "description": "The sleepwalker tide event: slow footsteps, a person in striped pyjamas at the water's edge who can be talked home, and, if ignored, a lesser creature in the same pyjamas that comes up into the foyer and can be fought, lost to and fought again.",
  "difficulty_level": 1, "collection": "test_scenarios", "estimated_duration_minutes": 5, "test_type": "tide_events_sleepwalker",
  "test_objective": "Verify the sleepwalker can be talked home (the server reads the hidden fix task), that ignoring them brings the lesser creature after a warning, that it never comes while the big one is up, and that reloads repair both"}
open(os.path.join(root, 'scenarios/test_tide_sleepwalker/mission.json'), 'w').write(json.dumps(mission, indent=2) + "\n")
print('ok')
