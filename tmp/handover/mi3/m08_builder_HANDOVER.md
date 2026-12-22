# m08 builder handover (slices 2-3), MI3

Worktree `.claude/worktrees/mi3`, branch `design/mi3-m08-px-lift`. Plan: `scenarios/m08_the_mole/PX_LIFT_PLAN.md` (v4). Slice 1 is done: the `test_ns_move` probe scaffold (`f47cbcbeb7`) and probe fix 1 (`94157213c9`). Nothing in m08's scenario, ink or tests has been touched.

## Probe status

Live results: main checkout `tmp/handover/mi3/probe_ns_move/RESULT.md`. Items 1 and 2 ran; 3-13 NOT RUN. Re-run 1b, 2a, 2b (steps changed, see PROBE.md) and 3-13 before trusting the pattern in m08.

## What slice 1 taught

- Three Nightshade records share one sprite and voice: `agent_nightshade` (bench, visible by default), `nightshade_lobby`, `nightshade_clearout` (both `initiallyHidden`). Phase global `ns_move`: `''` → `lobby` → `locker` → `done`.
- Mappings register only when the NPC's room is loaded. Rooms load on entry or when a walker's `from`/`to` names them. A mapping on `agent_nightshade` cannot fire while the lab is unloaded.
- `walkIn { from: "<room>" }` loads that room (door handshake). `walkIn {}` with no `from` loads the nearest-door room. `walkIn { from: "offscreen" }` stays in the NPC's own room and loads nothing. That was the E1 cause: the lobby record walked in from the lab, loaded it, and the bench copy spawned visible beside him.
- `setVisible` in a mapping only acts on that mapping's own NPC. No cross-NPC target exists.
- A `setVisible:false` mapping first calls `cancelWalk` (`npc-manager.js` ~2834-2846). With a walkOut in progress it kills the walk and fades him in place, so a hide on the same event as `walkOut` cuts the walk short.
- `setVisible` writes `npcManager._npcVisibility`, which is saved, restored on load and applied at spawn. So a hide recorded while the lab was loaded survives reloads and never flashes.
- `walkOut` records hidden at trigger. With the far room in view, he walks through and fades there (`how: 'faded'`).
- No condition term reads the player's room. Conditions take `globalVars.*`, `value` and event `data.*` only, and no `||` (write twins). m08 keeps its own `in_suite` global for this sort of gate.
- Validator V3b: a bark in a mapping that also writes a global the bark's condition reads is dropped as stale. Beat (e) was split into bark+walkOut and a separate `ns_move: done` write, but the warning remains because they share a delay. PROBE item 4b asks the live agent whether his bark shows.
- Live runs need the mission row seeded (`db:seed`, orchestrator's job). Do not run db commands.
- Accepted validator warnings in `test_ns_move`: DOOR1 on break_room east (m08 has it too), person-chat without `onceOnly` (follows the plan), phone co-fire, V3b above.

## Probe fix 1 (the visibility pattern; m08 needs the same)

On `agent_nightshade` (lab record), in this order, new mappings last:
1. `global_variable_changed:ns_move` `value === 'lobby'`: `walkOut { to: main_lobby }` (unchanged).
2. `global_variable_changed:ns_move` for `lobby` and `locker` (twins), `delayMs: 12000`, `setVisible:false`. The delay lets a walkOut in view finish first; if the lab is loaded and he is already gone this is a no-op. Not a gate on the player's room (none exists).
3. `room_entered:cryptography_lab` with `ns_move === 'lobby'` / `'locker'`: `setVisible:false`. Kept as the backstop for a never-loaded lab: no mapping exists until the room loads, so a one or two row flash on first load is the known limit.
4. `game_loaded` with `ns_move !== '' && ns_move !== 'done'`: `setVisible:false` (last in the list).

On `nightshade_lobby`: both walk-ins use `from: "offscreen"` so the lab stays unloaded.

Residual risk: a never-loaded lab entered in the lobby/locker phase flashes the bench copy for a row or two. If the probe shows three or more, m08 needs a different answer (for example a lab-room `initiallyHidden` flag driven by a global at spawn, which needs an engine look; I changed no engine code).

## 1a: why his walkOut faded in place (not fixed; engine behaviour)

In the live run `agent_nightshade`'s walkOut with the player in the lab ended `npc_left` how='faded' instead of walking east. He is not hostile, so the hostile fade-in-place path is out. `chooseExit` returns `fadeInPlace` when it finds no door to `main_lobby` or `ensureLoaded` fails. When the far room is entirely inside the camera (the lobby is adjacent and the viewport is 800x420) the walker goes through the door and fades there. I did not run a browser, so I could not tell which of these happened. The test scenario's placement looks fine (lab east door aligns with the lobby, door check OK). Next step if it matters: in the probe, log `npcWalk.state('agent_nightshade')` during the walk and the `chooseExit` result. The lobby record then faded in at the lab doorway mouth, which is consistent with a walk through the door.

## Positions to re-place at m08's real locker (slice 2)

`test_ns_move` stand-in rooms must be mapped onto m08's real ones:
- `nightshade_clearout`: break_room (6.0, 5.0)
- `nightshade_lobby`: main_lobby (7.6, 4.2); ATHENA (5.6, 3.8)
- HaX person: break_room (3.0, 7.6)
- `agent_nightshade` bench: cryptography_lab (5.45, 5.8)
- locker `nightshade_locker`: `position: "as-type:hq_locker_b"`, holding the go-bag, manual and comms notes. m08's real locker anchor is ~2963 in `m08_the_mole/scenario.json.erb`; go-bag ~3053-3070.
- Setter rooms in the test are `trigger_room` and `cryptography_lab`; the credits note in `trigger_room` is a stand-in.

m08 anchors for the real edits: ATHENA ~708-794, `agent_nightshade` ~2492-2582, tidy latch 763-769, hostile latch 1038-1060, HaX person 2789-2815.

## Rules to carry

Commit by explicit path; never stash, `checkout --` or reset; no db commands; new eventMappings go last; no `||` in conditions; move to `tmp/delete` rather than rm; run `tools/run-ink-routes.sh` before hashing ink or scenario text edits, and grep tests and goldens for edited ids.
