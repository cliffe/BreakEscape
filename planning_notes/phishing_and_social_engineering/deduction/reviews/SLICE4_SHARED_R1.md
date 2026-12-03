# Slice 4 shared-code review, round 1

Scope: changes to shared, non-deduction code on `build/deduction` between 11801dd54 (slice 3, landed as T524) and
4557b7d16, judged for regression risk to m01 to m10, sis* and ca*. Read-only review: no code edited, no live games.
Node 22, shared Rails lock. Scratch logs: `/data/tmp/scratch/ded-slice4-shared-r1/`.

## Verdict

**Land, with three small follow-ups (none blocks slice 4).** Every listed change is either opt-in (inert without
a doom block, deduction runtime, `areaAttack`, `statsWhen`, `showIf`, `after: 'held'`, `safeFirst`, `combat`), a
pure bug fix with tests, or tooling. The validator run finds no scenario with a new error. Two shared changes that were
not on the list change behaviour for every mission (ops-log cue default, conclude refusal screen): see "Not on the list".

## Validator over every scenario (`--no-graph --skip-ink`, 246 scenarios, all exit 0)

- Scenarios with errors: 5, all **pre-existing and unrelated to the branch**: biometric_breach (5, keyPins),
  crypto1_captain_meow (1, keyPins), crypto2_rsa_asymmetric (2, keyPins), crypto3_aes_symmetric (2, keyPins),
  ceo_exfil (10, phone `targetKnot` mappings). None of these scenario files or those checks changed in the range.
  No m01-m10, sis* or ca* scenario has an error.
- The widened X22 check (player starter sprite on an NPC is now an error everywhere, was deduction-only): zero hits
  across the 246.
- **DOOR1 (new, warning only)**: ca20_remote_and_mobile_working 1, m08_the_mole 2 (server_room west door,
  break_room east door, free gap 0 px), showcase_deduction_favours 1, test_bark_bubbles 1. Total 5 in 4 scenarios.
  m08's two are a real stuck-in-doorway risk for players, found by the new check: worth a room-type swap.
- **Tray-sprite (new, warning only)**: demo_ops_second_step 1, test_access_networks 1, test_capture_log 1,
  test_dispense_on_unlock 1, test_ops_lock_step 1, test_secret_leaks 1. Total 6, all test/demo scenarios. No campaign
  scenario is affected.

## Per-change findings

| Change | Risk to other missions | Opt-in? | Tests | Notes |
|---|---|---|---|---|
| games_controller `unmask_rollback_failure` (be0ec02b3): `with_game_lock` now wraps `unmask_rollback_failure`; around_action on `sync_state`, `doom_tick` | Low. Rescues only `NoMethodError` whose first 15 backtrace lines include `restore_transaction_record_state` and that has a `cause`; anything else re-raises untouched. Runs on every locked route, so the cost is one rescue frame. | Not opt-in, but inert unless the rollback restore itself fails | `test/controllers/break_escape/rollback_unmask_test.rb` (passes) | Failure is simulated, the live cause was never reproduced: it surfaces the real error, it does not fix the fault. `raise original` changes the exception class seen by `rescue_from` handlers in that one case only. |
| games_controller `doom_add` route and bootstrap `doom_bootstrap_keys` | Low | Yes, `doom_on?` / "nothing without a doom record" | doom_routes_test (not run here) | `doom_add` is in the shared `set_game` list; `doom_tick` takes its own narrow-row transaction. |
| test-bridge `interactableNear` reach (2b2c42d0d) | Low to medium: every bridge-driven playtest uses it. Now the engine's `reachOf`, which measures to the nearest part of a wide or tall prop, so more props count as "in reach" than before. | No | `test-bridge-click-target.test.mjs` (passes) | Playtest-only code, never ships to a player. A script that relied on the centre measure could now pick a different target when two props overlap; blind playtests of m01-m10 should be re-run once. |
| test-bridge `enter` skips the align walk when already square to the door (6858a7bf3) | Low. Only when feet are in the gap and within 2 tiles along it, first hop only. | Implicit | Covered by click-target test and the SC6 bridges | |
| test-bridge `state.js` `globalsState` | Low: object and array globals now come out as JSON instead of "[object Object]". A walkthrough that asserted on the string "[object Object]" would break (unlikely). | No | `test-bridge-globals.test.mjs` (passes) | |
| playtest bootstrap leaves confirms alone (c2997f2f3) | Medium for unattended playtests: a dialogue whose buttons start "Go below", "Not yet", "Fight", "Keep going", "End the mission" or "End now" now stops bootstrap with `settled:false, confirmPending`. A non-deduction mission with a "Keep going" or "End now" confirm now halts a bootstrap that used to pass it. | `leaveConfirms:false` restores the old behaviour; default is ON | `playtest-bootstrap-steps.test.mjs` (passes) | The default being on is the risk: scripted runs of m01-m10 that bootstrap through an ending or resume confirm need a `dismiss`. Check the m0x playtest scripts for those button labels before the next full playtest pass. The `recordPick` fresh-topic change is harmless. |
| player-idle.js (new) `combat` term; player-damage-interrupt `hostileInRangeOfPlayer`, `playerInFight` | Low. `combat` is false by default, only a doom `confirm_action` wait passes it. New `rangeSince` map cleared by `resetCombatState`. | Yes | `player-idle*.test.mjs`, `player-damage-interrupt.test.mjs`, `phone-defer-combat.test.mjs`, `deduction-fight-gate.test.mjs` (pass) | |
| player-health respawn mark (+ game-over-screen `markRespawn`, game.js now always calls `restore`) | Low to medium, all missions with combat: after Respawn the next load of that game is full health, mark is consumed on every load and keyed by game id. `restore(undefined)` now runs on every load, but it only resets state that `initPlayerHealth` just made. | No | `player-health-persistence.test.mjs`, `npc-respawn-reset.test.mjs` (pass) | sessionStorage failure is caught. Only m05-style combat missions can see it. |
| notifications `after: 'held'`, `gameConfirm safeFirst` | Low. Both require the option; no existing caller passes it. | Yes | `toast-hold-over-panels.test.mjs`, `notifications-plain-default.test.mjs`, `toast-*` (pass) | `safeFirst` is pinned in `deduction-fight-gate.test.mjs` and `notifications-plain-default.test.mjs`. |
| npc-behavior restore reads the hostile system (`stillHostile`) | Low. `restoreHostility` writes the system state before behaviors exist, so `isNPCHostile` is true for every restored hostile. Only differs for a calm-after-close suspect. | Effectively deduction | hostiles-hidden-music, deduction-fight-gate | |
| npc-behavior `setHostile(false)` pass-through | Low to medium. Previously a no-op when the behaviour flag read calm; now it still calms an NPC the player punched (system hostile, flag calm). Any mission that calms an NPC after a punch now really calms it (the previous behaviour was the bug). | Fix, not opt-in | `hostiles-hidden-music.test.mjs`, `social-deduction-runtime*.test.mjs` | Calming an already-calm NPC (system not hostile) still returns early, so no extra events. |
| npc-hostile `statsWhen`; npc-behavior carries it | Low. Without the key the loop is the old one (`matched = {}`). `evaluateGlobalCondition` is read at each stats application. | Yes | `npc-hostile-stats-when.test.mjs` (passes) | |
| npc-area-attack.js (new), `areaAttack` in npc-behavior and game.js | Low. New class constructed for every game (`window.npcAreaAttacks`) with a `watch` on the dispatcher: one idle listener. Behaviour change only for NPCs with `hostile.areaAttack`. | Yes | `npc-area-attack.test.mjs`, `validator-area-attack.test.mjs` (pass) | `maxWaves` caps are in memory only: a reload re-arms a one-wave attack (documented in the file). |
| concern-form CSS and JS (`.cf-finish`, `closeAskReady`, `showIf`, `feedback`) | Low to medium visual. `.cf-finish` restyles the Done button for **every** concern form, and the close prompt text changes when a report is checked with Done showing. `showIf`, chip `feedback`, `factsNone` are opt-in. | Done button and close prompt: no. Rest: yes | `social-concern-form.test.mjs` (passes) | The sis*/ca* concern forms (E16, ca16) change appearance; check them in the dark skin (`.aw-skin`). |
| validate_scenario.rb: DOOR1 and tray-sprite warnings | Warnings only, so no scenario becomes invalid. DOOR1 shells out to python3 per scenario (the 246-scenario loop took about 40 minutes on a loaded host, many scenarios 10 to 40 s each). | Warning | `validator-tray-sprite.test.mjs`, `test/unit/validate_door_lanes_test.rb` | If CI runs the validator over all scenarios, the added python process per scenario is the cost to watch. Also: `check_pin_locks` now skips a doom-opened locked PIN room, and the gated-door check gained `room_id` and `unlockable`: both can only lower or equal old results, except `unlockable`, which can add an ERROR on a split gated room (none fired in the 246). |
| scenario-schema.json (+382/-10) | Low. Additions are new top-level `doom`, new action types (`doom_add`, `start_patrol`, `resume_patrol`), `statsWhen`, `areaAttack`, `nudge: "summary"`, `countsView`, `statusOnly`, chip `showIf`/`feedback`. The 10 removals are rewrites of existing lines that gain text. All 246 scenarios validate against it. | Yes | validator-social-schema / doom tests | |
| run-suite.sh `BRIDGE_TIMEOUT` | None. Default raised from 600 to 900 s; the duplicated sc3 job line is removed (it ran those bridges twice). | Env var | n/a | A hung bridge now holds the suite 5 minutes longer. |

## Not on the list, but shared (please look before landing)

1. `ops-log-minigame.js`: `DEFAULT_FLAG_CUE` flipped to `true` (owner decision, 3 Dec). Every ops log with a flag
   target now shows the "flag step" cue unless `flagCue:false`. This changes the DOM of m0x ops logs. Intended, but
   existing ops-log screenshots and bridges that count elements will differ.
2. `conclude-mission.js`: a 4xx answer to the conclude POST (other than 408 and 429) now shows "MISSION ENDED / The
   server did not accept this result" and stops retrying. Stale CSRF (401, 419, 422 invalid token) refreshes the token
   and retries once. Before, every non-OK status was retried and shown as "pending sync". For every mission ending, a
   403 or 404 from a Hacktivity-embedded route now reads as a refusal instead of offline. Tests: `conclude-refused-routing.test.mjs`, `conclude-offline-title.test.mjs`.
3. `player-combat.js`: the punch loop now collects hits then applies them through `landPunch`. Without
   `window.deductionRuntime` the result is the same sequence of calls, with the hostile flag read once per NPC instead of
   after the earlier NPCs in the same swing. Only matters for a swing hitting several NPCs.
4. `rooms.js` `ambientConsumables:false`, `interactions.js` coverage-decision-form `requiresGlobal` gate: both inert
   unless set.

## Tests run

- `bin/test-js` on 46 files: 37 for the changed areas (area attack, hostile config and statsWhen, respawn, damage
  interrupt, player health, player idle, bootstrap, all `test-bridge-*`, concern form, toast hold, validator area
  attack, validator tray sprite and others) plus 9 around them (deduction-fight-gate, doom-bar, phone-defer-combat,
  npc-ko-immune, social-engine-batch13, app-mode-exit, exercise-station, playtest-session-capture,
  validator-social-deduction). **46 passed, 0 failed.** Also `conclude-offline-title`, `conclude-refused-routing`, `ops-log-viewer`: pass.
- Rails: `rollback_unmask_test.rb` plus `test/unit/validate_door_lanes_test.rb` under the shared lock: 6 runs, 30 assertions, 0 failures. `doom_routes_test.rb` and the rest of the Rails suite not run (the train check's job).

## Follow-ups

1. Re-run a bootstrap-driven playtest of one non-deduction mission (m01 or m05) with the default `leaveConfirms:true`
   to confirm no existing confirm button matches the allowlist (cheap, and the biggest unmeasured risk).
2. Fix m08's two blocked door lanes (and ca20's one) with a room-type swap, or accept them knowingly.
3. Optional: a Hacktivity-embedded check that a real 403 from the conclude route reads as intended (the refusal screen).
