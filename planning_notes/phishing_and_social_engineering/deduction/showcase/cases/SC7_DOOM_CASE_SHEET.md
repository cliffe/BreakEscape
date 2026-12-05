# SC7 "High Water": case sheet (the doom bar showcase, packet DB-F)

Status: **built** (2026-12-03, packet DB-F; static proof only, §12). **Revised for SC7 R1** (2026-12-03): the variant
(DB-F2, §16), the felt pressure (M2: start 2.9 ft, 0.5 ft a minute, the stair code on the gallery's duty board), the
restaged aging bridges (B1) and the minors; `reviews/SC7_R1.md` "Outcomes" lists each. Sources: `../../DOOM_BAR_DESIGN.md` rev 5.1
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
| Scenario id and folder | `showcase_doom_bar` → `scenarios/showcase_doom_bar/`; the case variant `showcase_doom_bar_case` → `scenarios/showcase_doom_bar_case/` (§16) |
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
| `sc7_foreman_note` | pump house | 7,3 | `notes`, takeable, readable; `onRead.setVariable` `sc7_note_read` (drift's `from`) and `sc7_gauge_shown` (m4: the note names the gauge) |
| `sc7_bell` (Flood bell) | pump house | 8,6 | `pc` + `alarm_panel`; `triggerOnInteract` sets `sc7_bell_rung` |
| `sc7_duty_board` | gallery | 5,5 | `notes` + `chalkboard`, readable, not takeable: the stair code 2611 (M2: the dry route has one more stop) |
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
two-suspect case variant (a wrong call's server-run `doom_add` crossing `gallery` from the verdict answer) is built
in its own folder after SC7 R1 M1: §16.

### 4.1 The `doom` block (in place of the case)

Final values (the file is the authority):

| Key | Value | Why |
|---|---|---|
| `label` / `style` | "Water" / `tide` | design §7 |
| `max` / `start` | 100 / **29** | SC7 R1 M2 (design §7 said 10): a storm night starts at 2.9 ft (owner pick `sc7_start_level` b, 3 Dec: start 29, the bell stays +10, so the bell alone leaves 39, one under the 4 ft mark; the drift cap becomes 46 = `until` 75 less 29, so drift plus the bell still ends at 85) |
| `showWhen` | `sc7_gauge_shown` (Brindle's first line names the gauge) | H-n7: the line that shows the bar says what it is |
| `display` | `unit`, `unit: "ft"`, `scale: 0.1`, `decimals: 1` | "1.0 ft" to "10.0 ft", 7 characters (DB11's 8 holds); marks at 4.0, 7.0, 10.0 ft |
| `drift` | `perMinute: 5`, `from: "sc7_note_read"`, `until: 75`, `pauseIn: ["vm", "conversation"]` | SC7 R1 M2 and m2 (design §7 said 2, 60, `["vm"]`): drift still adds at most 46 (until 75 less start 29); the 4 ft mark comes about two minutes after the note (11 units at 5 a minute) (R2 m3: was 3 a minute and five minutes, which a focused newcomer beat); drift alone stops at 7.5 ft, past the Warden; it holds while you talk (Brindle says so) |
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
| `sc7_foreman` | `start` | first visit (gated on `sc7_met_brindle`, so the note's `sc7_gauge_shown` does not skip it): the tide, the gauge named ("on your screen", n1), the goal, the note says where the code is | sets `sc7_met_brindle`, `sc7_gauge_shown` |
| | `hub` | greeting; after the gallery mark, says the culvert is open | reads `sc7_gallery_wet` |
| | `ask_rise` | the red and blue valves, the bell, the creep, and that it holds while you talk (`pauseIn` conversation, m2) | |
| | `ask_fall` | Pump No. 4, the plate names the valve; −1.5 ft once (the clamp line is gone: from a 2.9 ft start the fall is never cut short) | |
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

1. Talk to Brindle (the bar appears). 2. Read her note (drift starts; it says where the stair code is). 3. Ring the
flood bell (+10) **or** go straight on. 4. Turn the red valve (+20: past 4.0 ft, the culvert opens) **or** read the
duty board (2611) and enter it at the stair door. 5. Walk the culvert (or the stair) into the sluice room. 6. Pull the
lever. 7. "Drop it".

The dry route (duty board, stair, 2611) is 8 interactions; the bridge walks the bar route because it proves the
feature. Optional: the plate and the green valve (prime the pump, −15).

### 13.1 Suite jobs (in `run-suite.sh`, no aging)

| Job | Steps and assertions (each line one `eval`, all must be `true`) |
|---|---|
| `bridge-sc7-doom` (24 evals) | D1 level 29, bar hidden (`showWhen`); D2 shown after Brindle; D3 bell +10, exactly 39 (the note is read only after the mark, so the rises are exact); D4 **R3-M1**: hand-made `POST unlock` for the culvert with no attempt and with `attempt: ""` both refused, `room/sc7_culvert` 403; D5 one wrong PIN closes the pad and the toast carries "rusted shut" (n5); D6 red valve crosses `gallery`: mark toast, `doom_threshold_gallery` and `sc7_gallery_wet` true, `crossed` has `gallery`, room 200; D7 **H-m7**: the rise's toast is before the mark's; D8 the server (`/scenario`): `savedDoom` level 59 with `gallery`, no `sources` in the public `doom`; D9 a forged `sync_state` of `doom_level: 0` and both booleans false changes nothing; D9b the note (back in the pump house) starts drift and names the gauge; D10 the culvert walk; reload; D11 level 55 to 60, `gallery` passed, no toast replay; D12 room 200; D13 the lever's confirm "Drop it"; D14 "GATE DOWN" with the dry body |
| `bridge-sc7-fall` (14) | F1 bell + both wrong valves: exactly 75 (no drift: the note unread), `gallery` and `warden` passed, culvert open; F2 the red valve again and a third client `wrong_valve`: still 75 (`used`); F3 green valve: exactly 60, `gallery` still passed, culvert open; F4 one "Pump No. 4 is primed" toast; F5 again: 60, server `applied.pump_primed` 1 |
| `bridge-sc7-forged` (9) | X1 fresh: 29, culvert 403; X2 `unknown` and `bad_request`; X3 **H-m3**: hand-made `doom/add` for `bell` n1 and `wrong_valve` n1, n2 all apply (an `amount` in the body is ignored): 79; X4 the culvert is open with no bell rung and no valve turned, at 50 of the forger's own water; X5 replay `done`, third `used`; X6 (m7) the note read, so drift is on: ten forged ticks in a burst add no more than the wall time allows (0.3 ft a minute over the burst plus one 90 s grace gap) |

### 13.2 Staged aging jobs (by hand, DB-G; not in the suite, which has no step between bridges)

```
PLAYTEST_PORT=3043 tools/playtest/showcase/run-sc7-aging.sh /data/tmp/scratch/ded-dbg/sc7-aging   # or GAME=<id> ... for a swapped game
# = stage 1; age 1; stage 2; age 10; stage 3; age 15; stage 4 (stops at the first failing stage; writes table.md)
```

| Stage | Design step | Assertions (ranges: a tick's gap is wall time) |
|---|---|---|
| `sc7-age-1` | 1, 2 | A1 the first tick adds nothing (29); A2 half a real minute, then a forced tick: server level 30 to 34 (nominal 31) |
| `sc7-age-2` | 3, 4 | (+1 min) A3 a tick: server 32 to 38, `gallery` not passed (31 + 3, plus the gap between the stages when under 90 s); A4 the bell (+10) crosses `gallery` **on this page**: the mark's toast, culvert 200, the Warden hidden, under 70 |
| `sc7-age-3` | 7b | (+10 min) A6 a tick: drift alone crosses `warden` **on this page**: 72 to 85, `doom_threshold_warden`, the "oilskins" toast, the Warden visible; A6b no `sluice` offer |
| `sc7-age-4` | 7a, 8 | (+15 min) A7 a tick: drift at its cap, exactly 85 (29 + 10 + 46), no offer; A7b the red valve (+20) takes it to 100 **on this page**: the `sluice` confirm; A8 "Not yet" closes it, no end screen; A9 the next tick does not offer it again; A10 the culvert, the lever, the flooded body |

**Why this staging (SC7 R1 B1).** A reload never replays a passed mark's toast (`doom-bar.js` seeds `announced` from
`view.crossed`), so every mark a stage waits for must cross on that stage's live page. The first version turned both
wrong valves in stage 2 (70 to 72 every run), so `warden` passed there and stage 3's A6 waited for a toast that never
came. Now each stage crosses exactly one mark: `gallery` by the bell (stage 2), `warden` by drift alone (stage 3, the
better drift proof), `sluice` by the red valve on top of capped drift (stage 4). The second wrong valve is not turned.

Why staged: drift counts only real gaps of at most 90 s between ticks (design §3.3), so a test can only age the row
(`doom-age-game.rb`, design n10) between page sessions. A headless page may count as blurred, which `pauseIn: ["vm"]`
treats as a pause (n12), so the stages force their own ticks (`window.__test.doom.tick()`, the real request).

### 13.3 The walkthrough (for players and reviewers)

1. Talk to Foreman Brindle. She names the gauge on your screen; it appears now (`showWhen`). Reading her note first
   shows it too.
2. Read her note on the bench. The water (2.9 ft at the start) starts to creep up, 5 tenths of a foot a minute, at
   most 5 ft in all. **It holds while you are in a conversation** (`pauseIn: ["vm", "conversation"]`; a hidden tab
   always pauses). The note says the stair code is on the duty board in the gallery.
3. Choose a route. **Dry:** go north to the gallery, read the duty board (**2611**), go west to the stair door, enter
   2611, then north to the sluice room. The creep alone opens the culvert three minutes after the note, which is about when a
   focused newcomer reaches the stair door; a newcomer who dawdles or talks less than the creep allows sees the 4 ft mark pass (talking pauses it). **Wet:** raise the water to 4.0 ft (the flood bell is +1 ft, each of the red and blue valves +2 ft, and the
   creep adds the rest) and the culvert grate gives way; go north through the culvert and west into the sluice room.
4. Pull the sluice gate lever and choose "Drop it". Below 7 ft the shift ends dry; at 7 ft or more it ends flooded.
   Both are the same success (the task completes).

Notes:
- **The culvert is not a code puzzle.** Its pad has no code. One entry closes the pad with the hint ("If the water rises
  it might force it"). A player with a PIN cracker has unlimited tries and never sees the hint; it still never opens.
  Only the 4.0 ft mark opens it.
- **The pump (an authored fall).** The plate on Pump No. 4 says the priming band is green. The green valve takes 1.5 ft
  off, once. The water cannot go below 0, so **primed below 1.5 ft the fall is cut short** to what is there (contract §5's clamp).
- **Reach.** Every rise plus the full creep is 29 + 40 + 10 + 46 = 125. From a 2.9 ft start the level never drops
  below 1.5 ft, so the fall always takes its full 15 and the most the water can reach after priming is 110: the 10 ft
  mark stays reachable either way, and the lever ends it as always. (At the first version's start of 10 the clamp
  mattered; see git history.) DB12's positive-only sum does not see the fall.
- **The marks.** 4.0 ft: the culvert opens (the creep alone gets there three minutes after the note). 7.0 ft (the creep alone reaches 7.5 ft after about 9 minutes): the Warden climbs out of the stairwell water (a guarded fighter,
  60 HP; it stays in the stair, so the culvert route avoids it). 10.0 ft: the game offers to drop the gate from where
  you stand ("Not yet" declines, and it is not offered again; the lever still works).
- **DB4.** The pump's fall runs in a client list. A forged client could take it early; it only lowers its own water.
- **H-m3 (DB-H R1).** A forged client can post `doom/add` for the client-run rises (`bell` once, `wrong_valve` twice)
  without ringing the bell or turning a valve. That takes the water from 2.9 to 7.9 ft and **opens the culvert early,
  at the cost of the forger's own level** (it wakes the Warden and loses the dry ending). The
  server still refuses forged amounts, extra repeats, replays and unknown sources, and a forged sync cannot write a
  doom global. Accepted, as DB-H recommends; `bridge-sc7-forged` X3 and X4 show it.

## 14. Parity table

**N/A** (P-a to P-l are about suspects; there are none). The truth-only rule holds: every line Brindle says and every
object text matches what the data does (the marks' feet, the plate's band, the clamp).

## 15. Settled here

1. **The two-suspect case variant is built** (DB-F2, after SC7 R1 M1): `scenarios/showcase_doom_bar_case/`, §16.
   In the main file the wrong valve is a mistake (it breaks a written rule), not a call.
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
11. **Bridge toasts:** D7 (and the variant's C4) assert H-m7's order (cause before effect). H-m7 is being fixed now
    by another agent (SC7 R1 m6): **DB-G runs after H-m7 lands**; until then D7 and C4 fail by design and name H-m7.
12. **Mission row:** `new-game.rb showcase_doom_bar` (and `showcase_doom_bar_case`) needs a Mission row; per the plan's §2 "Playtests" bullet, DB-G
    makes the game with `tools/playtest/swap-scenario-game.rb` if the row does not exist before landing.
13. **SC7 R1 M2 (felt pressure).** Start 29 (3 Dec owner pick; was 25), drift 5 a minute (R2 m3; start 31 was the review's other option; the owner picked 29 on 3 Dec (`sc7_start_level` b), and the exact-level assertions in D1, D3, D8, D11, X1, X3, F1, F3 and F5 and the A1 to A3 ranges moved by 4), `until: 75`, and the stair code
    moved from the note to the gallery's duty board. The creep alone crosses 4 ft three minutes after the note, near the stair door; a dawdler reaches 7.5 ft (the Warden) at about 9 minutes (drift caps at +5 ft in 10). The
    ending stays fair: the lever works at any level, and both bodies complete the same task.
14. **SC7 R1 m3 (truth on repeat).** The bell, both wrong valves and the green valve each carry two hints, conditioned
    on their own global before the list's `set_global`: the first use says what happens; a second says it already
    has ("The wheel is already open as far as it goes.").
15. **n2 (sprites)** is left for a room-dressing pass: the valves and the bell still use cabinet and panel sprites.

## 16. The case variant (DB-F2): "Who Opened the Weir"

`scenarios/showcase_doom_bar_case/` (`scenario.json.erb`, `mission.json`, `ink/sc7c_foreman.ink`, `sc7c_hesketh.ink`,
`sc7c_rowe.ink`, `sc7c_warden.ink` + compiled `.json`). Every id is `sc7c_`. Same station, rooms and doors as the main
file (door alignment: 5 OK pairs), the same marks (4, 7, 10 ft), valves, bell and pump, and the stair code on the
duty board. Design §7 l.1257-1259 and l.1284; owner's d4 (a wrong call costs more than a right one).

**The case.** Someone opened the weir gates at 21:32 without the bell. Two keepers hold the weir key, both at the
station tonight: **Ned Hesketh** (weir keeper, the obvious suspect, on watch in the gallery) and **Tamsin Rowe**
(lock keeper, in the pump house; before a verdict both keepers talk in the same flat, ordinary way, and the river's "it asked me to" comes only in her accuse reply, R2 m2). Profile **Weir opener**: "Had the weir key
when the gates opened, and was at the weir." Solution: Rowe.

| Slot | Clue (count) | Hesketh | Rowe | Where |
|---|---|---|---|---|
| `key` "The weir key at 21:32" | `key_out` (1) / `key_back` (1) | `key_back`: signed back 19:40 | `key_out`: out since 21:05 | the key card on the pegboard (`sc7c_key_board`, pump house) |
| `where` "Where at 21:32" | `at_weir` (1) / `in_station` (1) | `in_station`: on watch since 20:00 | `at_weir`: phoned from the weir hut 21:25 | the duty board (`sc7c_duty_board`, gallery) / the telephone book (`sc7c_phone_log`, pump house) |

Each slot alone decides the case, so the two lines of evidence agree; the trap is the obvious suspect (the weir is
Hesketh's job, and he says everyone looks at him). Every object shows its text in a `display: "panel"` hint (DL42).

**The doom block.** Start 10, **no drift** (design), `showWhen: "sc7c_gauge_shown"` (Brindle or the note). Sources:
the main file's three plus **`wrong_call` +35, `repeat: 2`** and **`right_call` +5**, named only in the case's lists
(DB18: the browser's `doom/add` for them is refused `server`).

| Outcome | List | Effect |
|---|---|---|
| wrong_guilty (Hesketh accused) | `onWrongGuilty` | `doom_add wrong_call`: 10 → 45 from the verdict answer; `gallery` crosses (M2), its `unlock_door` rides the answer and the culvert opens with the ticker off |
| right_guilty (Rowe accused) | `onRightGuilty` | `doom_add right_call`: +5 (d4: costs a little, less than a wrong call) |
| missed_guilty (Rowe unnamed at the close) | `onMissedGuilty` | `doom_add wrong_call` (its second apply): runs at Finish; after a wrong call too, 45 → 80 crosses `warden` |
| right_clear | `onRightClear` | none |

`verdicts`: `allowed: ["accuse", "ko"]` (DL11: attacks are on for the Warden, so a knockout counts), `when: "anytime"`,
`reveal: "now"`; no `guiltyCount` (DL9's warning: with reveal now it would tell the player when they are done).
`stakes.disclosure: "brief"` with the costs in the brief and in Brindle's `ask_cost` (truth only: 3.5 ft, 0.5 ft,
and "let the opener go and it's the same as the wrong name"). `solvedTask: sc7c_task_case`; `onClose` sets
`sc7c_case_closed`.

**DB16 (close routes).** The case closes by Brindle's `#verdict_close` in `close_check`, whose first choice is "Not
yet." (DL12). No threshold offers `verdict_close`. The `sluice` mark's `confirm_action` offers `show_end_screen` with
"Not yet", and the lever's two end screens are the other route: DB16 quiet.

**DL8 (early collapse).** Every clue is in the opening rooms (pump house and gallery; the stair code is given freely),
so both suspects are decided early. That is on purpose: the variant shows the call's cost on the gauge, not the
search. `allowEarly: ["sc7c_hesketh", "sc7c_rowe"]` with a `_why` saying so; DL8 quiet.

**DL9 (R2 M1).** Rigidity is `costly`: a wrong call changes what you can do (from 1.0 ft it adds 3.5 ft, crosses 4 ft and opens
the culvert, and with a missed opener it crosses 7 ft and wakes the Warden). `strings.stakesCostly` is unset, so the board
shows the default "Stakes: a wrong call will change what you can do next." (DL9's required opening), with the score line
appended. DL9 now counts a positive `doom_add` as play-changing (`b25139ce9`), so `--strict-social` gives 0 errors.
**The lever (R2 m1).** The sluice lever says "Brindle wants the keepers settled before the gate goes down" until
`sc7c_case_closed`, and its confirm only offers once the case is closed, so the stair route cannot skip the call. The `sluice`
mark at 100 keeps its own confirm (DB16). **Nits:** the pump plate reads "Hallam and Pike"; the bell tells "the weir hut"; the
Hesketh `where` fact reads "is on the duty board for the Pump No. 4 watch from 20:00".

**Main path (19 steps, ≤ 25).** Brindle (2: talk, "I'm going"), the pegboard, the telephone, the gallery, the duty
board, Rowe (3: talk, "You opened the weir", "Say it"), Brindle (3: talk, "I've made my call", "I'm done"), Finish on
the case notes, the stair pad (2), the stair, the sluice room, the lever, "Drop it". Level 15, dry ending.

**Bridges** (suite jobs `sc7c-wrong`, `sc7c-right` in `run-suite.sh`):

| Job | Assertions |
|---|---|
| `bridge-sc7c-wrong` | C1 level 10, bar hidden; C2 DB18: browser `doom/add` for `wrong_call` and `right_call` refused, culvert 403; C3 accusing Hesketh: exactly 45 from the answer, `wrong_guilty`, `gallery` crossed, `sc7c_gallery_wet`, culvert 200; C4 both toasts on the page, the cause's first (H-m7); C5 the server holds 45; C6 the culvert walk; C7 close with Rowe unnamed, Finish: `missed_guilty`, exactly 80, `warden` crossed, the oilskins toast; C8 the lever's flooded body |
| `bridge-sc7c-right` | C1 level 10; R1 three clues in the pump house; R2 the fourth on the duty board, still 10; R3 "Not yet" is first and declines (no verdict, 10); R4 accusing Rowe: exactly 15, `right_guilty`, the reason toast, no mark, culvert 403; R5 close and Finish: Hesketh `right_clear`, still 15, `sc7c_case_closed`; the stair by 2611; the lever's dry body |

Not run here (disk; static proof only). The Finish step clicks `[data-control="finish"]` on the case notes, as
`bridge-sc2-verdicts` does; if the reveal or the debrief opens differently for a two-suspect case, DB-G reports it.

