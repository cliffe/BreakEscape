# SC7 "High Water": case sheet (the doom bar showcase, packet DB-F)

Status: **built** (2026-12-03, packet DB-F; static proof only, §12). Sources: `../../DOOM_BAR_DESIGN.md` rev 5.1
(§7 DB-F row and "The showcase scenario", §3.2, §3.4 to §3.6, §6); `../../doom/CONTRACT.md` (§5, §6 with `rev`,
§9 "For DB-F"); `../../reviews/DOOM_DBH_R1.md` (DB-F GO; H-m3, H-m7, H-n7); `../SHOWCASE_PLAN.md` §0 (SC1 to SC6
conventions). The shape follows `CASE_SHEET_TEMPLATE.md`. The template is written for a deduction case; this
showcase has **no case** (the design's point: the bar is not lodge-only), so §4, §5, §8 and §14 say N/A and why.
Where this sheet and the design differ, this sheet wins, and §15 lists every difference.

Lesson in one line (Brindle says it in `ask_marks`, and the gauge shows it): *read the gauge before you act:
every mistake costs water you can see, and the marks tell you what happens before it does.*

## 1. Identity and scope

| Item | Value |
|---|---|
| Scenario id and folder | `showcase_doom_bar` → `scenarios/showcase_doom_bar/` |
| Files | `scenario.json.erb`, `mission.json`, `ink/sc7_foreman.ink`, `ink/sc7_warden.ink` + compiled `.json` |
| Player-facing title | "Showcase: High Water" (`mission.json`); credits ticker "HIGH WATER" |
| Framing | a pumping station on a storm night, Eldritch-lite (the Warden comes up with the water); no case, no `verdictNoun` |
| Feature (one) | the doom bar: sources (a wrong call = a wrong valve, an action = the flood bell's trigger, an authored fall = priming the pump), slow drift with `from` and `until`, three thresholds with effects (`unlock_door`, a server `set_global`, `reveal_hostiles`, a warned `confirm_action`), `showWhen`, `pauseIn`, the HUD readout in feet, and a fair ending that reads `doom_level` |
| Cast | 1 person NPC (Foreman Brindle), 1 hidden hostile (the Warden) |
| Rooms | 5: pump house (start), gallery, stair, culvert, sluice room |
| Critical path | 7 interactions (§13.0); target play time 5 to 8 min |
| Combat | on (the Warden, `fightStyle: "guarded"`, `maxHP` 60); avoidable |
| Prefixes | every id, global, task and trigger starts `sc7_` or `t_sc7_`; doom globals are the engine's (`doom_level`, `doom_threshold_<id>`) |

## 2. Rooms, doors and placements

A 2x2 ring (gallery, stair, sluice, culvert) on top of the pump house. Every side holds one door. The sluice room is
**not** locked (a room has one lock for all its doors, `doors.js:497-527`); the two routes into it are the stair (a
PIN room) and the culvert (a PIN room no code opens).

| Room id | `type` | Size | `door_sign` | Lock | `connections` |
|---|---|---|---|---|---|
| `sc7_pump_house` (start) | `room_aes_plant` | 10x10 | "Pump house" | none | `north: sc7_gallery` |
| `sc7_gallery` | `room_aes_dock` | 10x10 | "Gallery" | none | `south: sc7_pump_house`, `north: sc7_culvert`, `west: sc7_stair` |
| `sc7_stair` | `room_aes_workshop` | 10x10 | "Stair" | `pin`, `requires: "2611"` (the note gives it) | `east: sc7_gallery`, `north: sc7_sluice` |
| `sc7_culvert` | `room_aes_security` | 10x10 | "Culvert" | `pin`, **no `requires`**, `maxAttempts: 1`, `lockedHint` | `south: sc7_gallery`, `west: sc7_sluice` |
| `sc7_sluice` | `room_pnw_ops` | 10x10 | "Sluice room" | none | `south: sc7_stair`, `east: sc7_culvert` |

`startPosition: { "x": 5, "y": 7 }`.

| Placement | Room | Tile | Notes |
|---|---|---|---|
| `sc7_foreman` (Foreman Brindle) | pump house | 2,5 | person, `joanne_pell` with `_talk` and `_visemes` |
| `sc7_foreman_note` | pump house | 7,3 | `notes`, takeable, readable; `onRead.setVariable.sc7_note_read` (drift's `from`) |
| `sc7_bell` (Flood bell) | pump house | 8,6 | `pc` + `alarm_panel`; `triggerOnInteract` sets `sc7_bell_rung` |
| `sc7_pump` (Pump No. 4) | gallery | 7,3 | `pc` + `pnw_genset_panel1`; a `display: "panel"` hint with the maker's plate (priming band GREEN) |
| `sc7_valve_red`, `sc7_valve_blue` | gallery | 2,3 and 2,7 | `pc`; `doom_add wrong_valve` once each (a `condition` on their own `_turned` global) |
| `sc7_valve_green` | gallery | 8,7 | `pc`; `doom_add pump_primed` once, `complete_task sc7_task_prime` |
| `sc7_warden` (The Warden) | stair | 3,6 | `operative_relay` (not a starter sprite), `initiallyHidden`, `hostile.startHostile`, `fightStyle: "guarded"`, `maxHP: 60` |
| `sc7_sluice_lever` | sluice room | 5,3 | `pc` + `aes_control_panel1`; warned confirm, then the ending |

Object texts are final in `scenario.json.erb` (the note's lines, the plate, the valve and bell hints, the two lever
endings). Proof run: `python3 scripts/check_door_alignment.py` gives five OK pairs, exit 0 (§12).

## 3. NPC records

| Id | `displayName` | Role | Room | `spriteSheet` |
|---|---|---|---|---|
| `sc7_foreman` | Foreman Brindle | guide (truth only) | pump house | `joanne_pell` |
| `sc7_warden` | The Warden | hidden hostile, revealed by the `warden` mark | stair | `operative_relay` |

No phone NPCs, no `social` block, no `itemsHeld`. Top level: `player` (`female_hacker_hood_v2`), `narrator`,
`show_scenario_brief: "once"`, no `disableAttacks` (the Warden can be fought), no start items.

## 4. The `social.deduction` block

**N/A.** The main file has no case (design §7: "no case, so it proves the bar is not lodge-only"). The design's
two-suspect case variant (a wrong call's server-run `doom_add` crossing `gallery` from the verdict answer) is **not
built in this packet**; see §15 item 1.

### 4.1 The `doom` block (in place of the case)

Final values (the file is the authority):

| Key | Value | Why |
|---|---|---|
| `label` / `style` | "Water" / `tide` | design §7 |
| `max` / `start` | 100 / 10 | design §7 |
| `showWhen` | `sc7_gauge_shown` (Brindle's first line names the gauge) | H-n7: the line that shows the bar says what it is |
| `display` | `unit`, `unit: "ft"`, `scale: 0.1`, `decimals: 1` | "1.0 ft" to "10.0 ft", 7 characters (DB11's 8 holds); marks at 4.0, 7.0, 10.0 ft |
| `drift` | `perMinute: 2`, `from: "sc7_note_read"`, `until: 60`, `pauseIn: ["vm"]` | design §7; drift adds at most 50 |
| `expectMinutes` | 10 | DB5 |
| sources | `wrong_valve` +20 ×2; `bell` +10; `pump_primed` −15 | design §7; none in a deduction list (DB18) |
| `gallery` at 40 | `unlock_door sc7_culvert`, `set_global sc7_gallery_wet` (server-owned, M5), toast | design §7 |
| `warden` at 70 | `reveal_hostiles ["sc7_warden"]`, toast | design §7 |
| `sluice` at 100 | `confirm_action` "Drop it" / "Not yet", `onConfirm`: `complete_task`, `show_end_screen` | DB16: the lever is the second ending route |

## 5. Cells and routes

**N/A** (no case). The doom routes in their place:

| Source | Kind | Where it runs | Fires from |
|---|---|---|---|
| `bell` | client-run, a top-level trigger | `t_sc7_bell` on `global_variable_changed:sc7_bell_rung`, `where.value: true` | `sc7_bell.triggerOnInteract` `set_global` |
| `wrong_valve` | client-run, object list | `sc7_valve_red`, `sc7_valve_blue` `triggerOnInteract` (`condition: "!globalVars.sc7_<colour>_turned"`) | the valve |
| `pump_primed` | client-run, object list (DB4 ⚠️, accepted, §15) | `sc7_valve_green.triggerOnInteract` (`condition: "!globalVars.sc7_primed"`) | the valve |

The `n` replay guard and `repeat` cap each source on the server whatever the conditions do (contract §5).

## 6. Triggers and timers

| Id | `on` | `where` | `condition` | Actions |
|---|---|---|---|---|
| `t_sc7_bell` | `global_variable_changed:sc7_bell_rung` | `{ "value": true }` (the event's `value`) | none | `doom_add bell` |

No `timers[]`. Drift is the server's (design §3.3).

## 7. Declared globals

| Group | Global | Default |
|---|---|---|
| Doom, server-written (DB7) | `doom_level` | 10 (= `start`) |
| | `doom_threshold_gallery`, `doom_threshold_warden`, `doom_threshold_sluice` | false |
| Threshold `set_global`, server-owned (M5) | `sc7_gallery_wet` | false |
| Story, client | `sc7_gauge_shown` (showWhen), `sc7_note_read` (drift `from`), `sc7_bell_rung`, `sc7_red_turned`, `sc7_blue_turned`, `sc7_primed` | false |

## 8. The board object

**N/A** (no case file). The bar itself is the HUD object: the right rail on wide screens (DB-D2), drawn once
`sc7_gauge_shown` is true.

## 9. Objectives, credits and ending

- One aim `sc7_aim` "High Water": `sc7_task_sluice` "Close the sluice gate" (manual), `sc7_task_prime` "Prime Pump
  No. 4" (manual, optional). No `missionConclusion`: the ending is `show_end_screen`.
- **The fair ending (Q4, DB16).** The lever's confirm ("Drop it" / "Not yet") completes the task and shows "GATE
  DOWN" with one of two bodies, by `condition` on `doom_level` (`< 70` the dry shift, `>= 70` the flooded one). The
  `sluice` mark at 100 offers the same close once ("Not yet" declines, latched); the lever stays the route. The lever
  is always reachable: by the stair at any level, or by the culvert from 40.
- `creditsOverlay.ticker`: "SALTINGS PUMPING STATION", "HIGH WATER". No `music` block.

## 10. `mission.json`

As shipped: `display_name` "Showcase: High Water", `collection: "testing"`, `scoring: "tasks"`,
`difficulty_level: 1`, no `secgen_scenario`. The description names the features, not the marks' effects (no
spoilers: it does not say the water opens a route or wakes anything).

### 10.1 The brief

`scenario_brief` (verbatim in the file): the station, the relief engineer, Brindle, "close the gate", and that
wrong valves, the flood bell and time raise the water ("Watch the gauge"). It does not name the marks.

## 11. Ink

11.0 Rules: person-chat prefix `Foreman Brindle:` on every line; one hub (`hub` with `= topics`), every reply
returns to `hub.topics`; the exit line carries `#exit_conversation`; truth only (every line is what the data does).
`sc7_gauge_shown` is a synced VAR set in `start`; `sc7_gallery_wet` is read only (DB8 refuses an ink assignment).

| Story | Knot | Purpose | Sets / reads |
|---|---|---|---|
| `sc7_foreman` | `start` | first visit: the tide, the gauge named, the goal and where the code is | sets `sc7_gauge_shown` |
| | `hub` | greeting; after the gallery mark, says the culvert is open | reads `sc7_gallery_wet` |
| | `ask_rise` | the red and blue valves, the bell, the slow creep | |
| | `ask_fall` | Pump No. 4, the plate names the valve; −1.5 ft once; early priming wastes some (the floor clamp) | |
| | `ask_marks` | 4 ft culvert, 7 ft stairwell and "things", 10 ft sluice room floods, the gate still works | |
| | `leave` | exit | `#exit_conversation` |
| `sc7_warden` | `start` | one hostile line | `#exit_conversation` |

## 12. Static proof (this packet; no live run, disk)

| Check | Result |
|---|---|
| `ruby scripts/validate_scenario.rb scenarios/showcase_doom_bar/scenario.json.erb --strict-social --no-graph` | **0 errors, 1 warning**: DB4 (a fall in a client-run list), accepted §15 item 3. Door alignment OK, geometry OK, schema passed, "No dialogue lint findings" |
| `bin/inklecate` both stories | compiled |
| `dialoguelint.mjs scenarios/showcase_doom_bar/` | "Totals by rule: none" |
| `inkcheck.js` / `loopcheck.js` `sc7_foreman.json start` under `{}`, `sc7_gauge_shown=true`, and both true | clean, 0 runaway, 0 failing; hub loops as a hub should |
| `inkcheck.js` / `loopcheck.js` `sc7_warden.json start` | 1 path clean; 6/6 strategies end |
| `python3 scripts/check_door_alignment.py …` | 5 OK pairs, exit 0 |
| Bridge files | every line is JSON; all 70 `eval` bodies parse as functions (Node 22) |
| `tools/playtest/doom-age-game.rb` | `ruby -c` OK; `bin/rubocop` no offences |

DB lints: DB1 to DB3, DB5 to DB20 quiet. DB12's reach: 10 + (40 + 10) + 50 = 110 ≥ 100. DB20: `sc7_culvert`'s only
opener is `gallery`'s top-level `unlock_door`, a `pin` lock with blank `requires` (safe after T517). H-m3's
suggested DB20 ⚠️ (a door threshold reachable from client-run rises alone) is not in the validator yet; this showcase
would trip it and accepts it (§13.3, §15 item 4).

## 13. Bridge outline

### 13.0 The critical path (7)

1. Talk to Brindle (the bar appears). 2. Read her note (drift starts; the stair code). 3. Ring the flood bell (+10)
**or** go straight to the stair. 4. Turn the red valve (+20: 4.0 ft, the culvert opens) **or** enter 2611 at the
stair door. 5. Walk the culvert (or the stair) into the sluice room. 6. Pull the lever. 7. "Drop it".

The design's long dry route (stair, 2611) is 6 interactions; the bridge walks the bar route because it proves the
feature. Optional: the plate and the green valve (prime the pump, −15).

### 13.1 Suite jobs (in `run-suite.sh`, no aging)

| Job | Steps and assertions (each line one `eval`, all must be `true`) |
|---|---|
| `bridge-sc7-doom` (23 evals) | D1 level 10, bar hidden (`showWhen`); D2 shown after Brindle; D3 bell +10 (20 to 24); D4 **R3-M1**: hand-made `POST unlock` for the culvert with no attempt and with `attempt: ""` both refused, `room/sc7_culvert` 403; D5 one wrong PIN closes the pad and the toast carries "rusted shut" (n5); D6 red valve crosses `gallery`: mark toast, `doom_threshold_gallery` and `sc7_gallery_wet` true, `crossed` has `gallery`, room 200; D7 **H-m7**: the rise's toast is before the mark's; D8 the server (`/scenario`): `savedDoom` level 40 to 48 with `gallery`, no `sources` in the public `doom`; D9 a forged `sync_state` of `doom_level: 0` and both booleans false changes nothing; D10 the culvert walk; reload; D11 level 40 to 50, `gallery` passed, no toast replay; D12 room 200; D13 the lever's confirm "Drop it"; D14 "GATE DOWN" with the dry body |
| `bridge-sc7-fall` (14) | F1 bell + both wrong valves: exactly 60 (no drift: the note unread), culvert open; F2 the red valve again and a third client `wrong_valve`: still 60 (`used`); F3 green valve: exactly 45, `gallery` still passed, culvert open; F4 one "Pump No. 4 is primed" toast; F5 again: 45, server `applied.pump_primed` 1 |
| `bridge-sc7-forged` (8) | X1 fresh: 10, culvert 403; X2 `unknown` and `bad_request`; X3 **H-m3**: hand-made `doom/add` for `bell` n1 and `wrong_valve` n1, n2 all apply (an `amount` in the body is ignored): 60; X4 the culvert is open with no bell rung and no valve turned, at 50 of the forger's own water; X5 replay `done`, third `used`; X6 ten ticks add nothing |

### 13.2 Staged aging jobs (by hand, DB-G; not in the suite, which has no step between bridges)

```
G=$(PLAYTEST_PORT=3043 BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/new-game.rb showcase_doom_bar | grep -oP 'GAME_ID=\K\d+')
run() { node .claude/skills/playtest-scenario/scripts/playtest-session.js --url http://127.0.0.1:3043/break_escape/games/$G --headless true --log $OUT/$1.log < tools/playtest/showcase/bridge-$1.jsonl; node tools/playtest/se/check-bridge.mjs --expect tools/playtest/showcase/bridge-$1.jsonl $OUT/$1.log; }
age() { BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/doom-age-game.rb --game $G --minutes $1; }
run sc7-age-1; age 3; run sc7-age-2; age 8; run sc7-age-3; age 15; run sc7-age-4
```

| Stage | Design step | Assertions (ranges: a tick's gap is wall time) |
|---|---|---|
| `sc7-age-1` | 1, 2 | A1 the first tick adds nothing (10); A2 about two real minutes, a forced tick every 40 s: server level 12 to 15 |
| `sc7-age-2` | 3, 4, 7a | A3 after +3 min and a tick: server 18 to 21; A4 bell + red: ≥ 48, `gallery` passed, culvert 200, Warden hidden; A5 blue: ≥ 68 (the Warden still hidden while under 70) |
| `sc7-age-3` | 7b | A6 after +8 min and a tick: ≥ 70, `doom_threshold_warden`, the "oilskins" toast, the Warden visible |
| `sc7-age-4` | 8 | A7 after +15 min (drift at its cap): 100 and the `sluice` confirm; A8 "Not yet" closes it, no end screen; A9 the next tick does not offer it again; A10 the lever still ends it, flooded body |

Why staged: drift counts only real gaps of at most 90 s between ticks (design §3.3), so a test can only age the row
(`doom-age-game.rb`, design n10) between page sessions. A headless page may count as blurred, which `pauseIn: ["vm"]`
treats as a pause (n12), so the stages force their own ticks (`window.__test.doom.tick()`, the real request).

### 13.3 The walkthrough (for players and reviewers)

1. Talk to Foreman Brindle. She names the gauge on the right; it appears now (`showWhen`).
2. Read her note on the bench. The water starts to creep up (2 tenths of a foot a minute, at most 5 ft in all). The
   note has the stair code, **2611**.
3. Choose a route. **Dry:** go north to the gallery, west to the stair door, enter 2611, then north to the sluice
   room. **Wet:** raise the water to 4.0 ft (the flood bell is +1 ft, each of the red and blue valves +2 ft, and the
   creep adds the rest) and the culvert grate gives way; go north through the culvert and west into the sluice room.
4. Pull the sluice gate lever and choose "Drop it". Below 7 ft the shift ends dry; at 7 ft or more it ends flooded.
   Both are the same success (the task completes).

Notes:
- **The culvert is not a code puzzle.** Its pad has no code. One entry closes the pad with the hint ("If the water rises
  it might force it"). A player with a PIN cracker has unlimited tries and never sees the hint; it still never opens.
  Only the 4.0 ft mark opens it.
- **The pump (an authored fall).** The plate on Pump No. 4 says the priming band is green. The green valve takes 1.5 ft
  off, once. The water cannot go below 0, so **primed below 1.5 ft the fall is cut short** to what is there (contract §5's clamp).
- **Reach (DB-A's correction).** Every rise plus the full creep is 10 + 40 + 10 + 50 = 110. A fall primed at level L
  takes min(15, L), so the most the water can then reach is 110 − min(15, L). **Primed at 1.5 ft (level 15) or above**
  the fall takes all 15 and the water reaches only 95; primed between 1.1 and 1.4 ft it reaches 96 to 99. Either way
  the 10 ft mark never comes, and the lever ends it as always. **Primed at 1.0 ft** (level 10, before any rise or
  creep) the fall takes only 10 and the run still reaches 100 (10 + 40 + 10 + 50 − 10), so `sluice` stays reachable.
  The design's "priming first caps the run at 95" was wrong (contract §9). DB12's positive-only sum does not see the
  fall.
- **The marks.** 4.0 ft: the culvert opens. 7.0 ft: the Warden climbs out of the stairwell water (a guarded fighter,
  60 HP; it stays in the stair, so the culvert route avoids it). 10.0 ft: the game offers to drop the gate from where
  you stand ("Not yet" declines, and it is not offered again; the lever still works).
- **DB4.** The pump's fall runs in a client list. A forged client could take it early; it only lowers its own water.
- **H-m3 (DB-H R1).** A forged client can post `doom/add` for the client-run rises (`bell` once, `wrong_valve` twice)
  without ringing the bell or turning a valve. That takes the water from 1.0 to 6.0 ft and **opens the culvert early,
  at the cost of the forger's own level** (it is 2 ft closer to the Warden and loses the dry ending's margin). The
  server still refuses forged amounts, extra repeats, replays and unknown sources, and a forged sync cannot write a
  doom global. Accepted, as DB-H recommends; `bridge-sc7-forged` X3 and X4 show it.

## 14. Parity table

**N/A** (P-a to P-l are about suspects; there are none). The truth-only rule holds: every line Brindle says and every
object text matches what the data does (the marks' feet, the plate's band, the clamp).

## 15. Settled here

1. **The two-suspect case variant is not built** (design §7, DB-H §5). The orchestrator's DB-F brief named only
   `scenarios/showcase_doom_bar/`; the design's "wrong call" source is read as the wrong valve in the main file.
   The variant (`onWrongGuilty` +35, `onRightGuilty` +5, no drift, its own bridge) needs its own folder and a DL8
   table; left for a follow-up packet.
2. **`tools/playtest/doom-bar-proof.mjs` is not written** (design §7 DB-F row); the bridges cover its steps.
   `tools/playtest/doom-age-game.rb` **is** written, with every design n1 guard, because the staged jobs need it.
3. **DB4 ⚠️ accepted:** `pump_primed` is a fall in a client-run list (design §7: "DB4's ⚠️ acknowledged").
4. **H-m3 accepted** and walked through (§13.3); `bridge-sc7-forged` demonstrates it.
5. **Wrong call = a wrong valve.** Two valve objects (red, blue), each applying `wrong_valve` once (a condition on its own
   global), so `repeat: 2` is reached by two different mistakes; a third client apply is `used`.
6. **The pump is a reading puzzle**, not a locked lever: the plate names the green valve (design: "a lever behind a
   puzzle"). A locked object's `triggerOnInteract` runs before its lock (DL25's reason), so a locked lever would apply
   the fall before the unlock.
7. **`showWhen` and drift's `from` are two globals** (Brindle's first line; reading her note), so the showcase shows both.
8. **Display** in feet at `scale: 0.1`, `decimals: 1` (design §7 said "unit in feet" without a scale).
9. **The Warden waits in the stair** (the dry route), so a slow player meets it and a culvert player can avoid it.
10. **The ending reads `doom_level`** (two `show_end_screen` bodies, exclusive conditions; `showEndScreen` also drops
    a second overlay). Both are `outcome: "neutral"` and complete the same task: no "lose" at 10 ft (Q4).
11. **Bridge toasts:** D7 asserts H-m7's order (cause before effect). If H-m7 is not fixed when DB-G runs, D7 fails
    by design and names H-m7.
12. **Mission row:** `new-game.rb showcase_doom_bar` needs a Mission row; per the plan's §2 "Playtests" bullet, DB-G
    makes the game with `tools/playtest/swap-scenario-game.rb` if the row does not exist before landing.
