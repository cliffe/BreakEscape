# Slice 4 hand-off note (draft)

For: BE0 (integrator). Branch `build/deduction`, range `11801dd54..build/deduction` (slice 3 is 11801dd54, T524 = e61f0bc15).
Candidate head: 5bcd8fb19 (build log, 3 Dec afternoon and evening). Gate pin: **TBD**.

## 1. What slice 4 adds

Slice 4 (281 commits) finishes the lodge and the SC showcase work on top of slice 3. It adds the lodge L6 tide (DB-I, start 23, one `doom_start` value) and the L7 staged finale (worst case in stages: doormen, then the circle, then the favours' figures; sea door held by the stair-foot doormen). It adds the doom bar DB-J (`statsWhen` on hostiles, `doom_threshold:<id>` events) and the toast order (an info or warning mark queues behind its held cause, `after: 'held'`). It runs blind-fix round 3 for SC1, SC3 and SC6 (BLIND_FIXES_R3, with BLIND_CHECK_3 polish). It fixes routeHeld (a route-form grant gets "already in your case file"). It adds the DOOR1 door-lane warning and the tray-sprite warning in the validator. The test bridge flakes under load are fixed (SC6 bridge reach, enter alignment, 900 s bridge cap). Test-only harness fixes stub conditional-text.js.

## 2. SHARED (non-deduction) files changed

Risk: H = high, M = medium, L = low.

- `app/controllers/break_escape/games_controller.rb` (be0ec02b3): `unmask_rollback_failure` wraps locked routes; a restore failure no longer hides the real error on `sync_state` and `doom_tick` (`around_action`, line 120). Risk **M**: every locked route's error path. Test: `test/controllers/break_escape/rollback_unmask_test.rb`.
- `public/break_escape/js/systems/notifications.js` (b6fd713cd, 9c69dea44): `after: 'held'` option (`shouldQueueBehindHeld`, `toastsAreHeld`) and `safeFirst` button order. Risk **M**: every toast passes here; unchanged when the option is absent. Test: `notifications-plain-default.test.mjs`.
- `public/break_escape/js/systems/player-health.js` (9dde63833): respawn full-health mark in sessionStorage, read once per load. Risk **M**: runs on every load; fails safe (no storage gives the old behaviour).
- `public/break_escape/js/systems/npc-behavior.js` (72de1ffdc, 0ad4d2801, 58496b103, 96dbcd1b1): hostile stand-down and walk-out, EP3 telegraphed area attack. Risk **M**: every NPC's behaviour path.
- `public/break_escape/js/systems/npc-hostile.js` (7513c403d): optional `statsWhen` (first matching row wins; order matched, then behaviour, then config). Risk **L**: only changes NPCs that declare `statsWhen`.
- `public/break_escape/js/systems/test-bridge/index.js` (2b2c42d0d, 6858a7bf3): bridge `interactableNear` uses the engine's reach; `enterRoom` crosses from where the feet stand. Risk **L**: test harness only, but it ships in the browser bundle.
- `tools/playtest/se/run-suite.sh` (6858a7bf3): `BRIDGE_TIMEOUT` default 900 s per bridge. Risk **L**: tooling; a longer cap only slows a hung bridge.
- `scripts/validate_scenario.rb` (b1e92b3fa, 6d401bf00, 275e95ef2, 40e799daf, a1a459350): DOOR1 door-lane warning (renamed from DL1), tray-sprite warning, split-gate fix, `validate_area_attack` load order. Risk **M**: new warnings on existing scenarios. Check exit status on every shipped scenario with `--no-graph`.
- `scripts/scenario-schema.json` (about 400 added lines; 9312ee41e, 7513c403d, 74249eb03, 933984234, e366dbea8): top-level `playerRegen`, doom sources schema, DB lints, `statsWhen`, strings. Risk **M**: a schema that rejects a shipped scenario fails the validator.
- Also touched, not reviewed line by line in this note: `public/break_escape/js/core/game.js`, `core/rooms.js` (e178b79df, 3 lines), `state-sync.js`, `systems/apply-actions.js`, `systems/interactions.js`, `systems/player-idle.js`, `systems/player-combat.js`, `systems/player-damage-interrupt.js`, `systems/npc-area-attack.js`, `systems/dispensers.js`, `minigames/helpers/chat-helpers.js`, `minigames/ops-log/*`, `minigames/log-filter/*`, `music/*`, `config/routes.rb`, `app/models/break_escape/game.rb`, `lib/break_escape/doom_model.rb`, `scripts/generate_dungeon_graph.rb`, `scripts/action_key_table.json`, `scripts/minigame-data-schemas.json`, `scripts/check_door_lanes.py`, `scripts/check_door_alignment.py`, `scripts/ink_runtime_check/inklint.mjs`, `.claude/skills/playtest-scenario/*`.

## 3. Test-only fixes

- **conditional-text.js harness stubs: 22 test files** in six commits: fe593f04d (13 apply-actions harnesses), 8a7bb08c2 (3), 2594639d6 (2), 22e0f41df (2), 10e0d422e (1), 6dd94b8b8 (1). Needed because apply-actions gained that import in e366dbea8. Risk **L**. A new harness that imports apply-actions must stub it too.
- **minigame-consoles-fit path fix 81af7b813**: the test reads `command-board/command-board-layout.js`, where e178b79df moved the markup. **Must land together with e178b79df**: without e178b79df the test has no markup to find; without 81af7b813 it reads a file that no longer holds it.

## 4. Known pre-existing or host-only failures

- `lab-ux-ui` test 27: pre-existing; fails identically with the base inventory.js. Load-sensitive.
- `train-tier`: host-only. This host has git 2.25, and `git init -b` needs 2.28. It passes on BE0's machine.
- `capture-log` #2: pre-existing from B0, load-sensitive. Not in the brief's list, but the log counts it with the two above.
- SC6 bridges can time out under host load. The fix is the 900 s cap (above). Re-run alone before calling a failure real.

## 5. Gate and totals

- Gate hash (detached worktree, pinned): **TBD**
- Rails totals: **TBD**
- JS totals: **TBD**
- Train check: **TBD**

## Open items and shared-tree state (for BE0)

- Owner questions (form v19 to v26, all defaulted to recommendation (a)): lodge_tide_start, sc3_wren_check, sc1_nudge, sc6_close, sc3_wait, sc6_chips, lodge_finale_damage, lodge_sea_door_skip, lodge_worst_case_difficulty, lodge_prefight_heal.
- Doom mark-order follow-up: the fix tests "a panel is open", the trigger tests "player busy". The two sets differ (`reviews/DOOM_MARK_ORDER_R1.md`).
- BLIND_CHECK_3: SC1 pass; SC3 partial; SC6 not run at 01ef8ed59. BC3 polish round 2 not run.
- Lodge live check owed: GET /found_mail (mailbox withheld before the earn, served after).
- Validator gap `scripts/validate_scenario.rb:7832`: split-room `unlock_door` routes are unchecked. Owner: main/BE0.
- The shared tree `/data/be-deduction` is not clean. Uncommitted edits sit there (`scripts/validate_scenario.rb`, `test/js/validator-social-triggers.test.mjs`), plus untracked `scenarios/eh_lodge/ink/ded_l_*.ink.json` and deleted `tmp/delete/*`. None of it is on the branch. Gate in a clean detached worktree, not here.
