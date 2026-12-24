# Phase 10b live re-run scripts

One bridge script per hook in `P10B_LIVE_RERUN.md` (`planning_notes/phishing_and_social_engineering/deduction/`).
Each is a JSON-lines bridge for `playtest-session.js`, scored by `tools/playtest/se/check-bridge.mjs`
(every `eval` must return `true`, and the count of results must match the script). A Haiku agent runs them
unchanged. Steps set from the console, or reached by a game-creation flag, are marked "exercised, not earned"
in each script's first `note`.

## Setup (from `/data/be-deduction`)

```bash
export PLAYTEST_PORT=3047
tools/playtest/start-keyless-server.sh          # prints "Keyless server up on :3047"
```

Node 22 and Ruby 2.7.8 are set inside `run-one.sh`. Never use 3000, 3001, 3002, 3043, 3085, 3086.

## Run everything (about 15 minutes)

```bash
PLAYTEST_PORT=3047 tools/playtest/10b/run-all.sh
```

Expected: 16 rows, each `PASS` with `passed: N, failed: 0, expected: N`, and exit status 0. `ONLY="e6-m04 e4-m05"`
runs a subset. Logs and per-bridge output land in `tmp/10b/<bridge>.{log,out,err,check}`.

## Run one bridge

```bash
PLAYTEST_PORT=3047 [BE_SPRITE=<sprite>] tools/playtest/10b/run-one.sh <bridge> <scenario> [new-game.rb args]
```

It makes a fresh game (`new-game.rb`; no mission rows are created), runs `bridge-<bridge>.jsonl` headless at
20 fps, scores it. Pass line: `RESULT: PASS` after `eval assertions: N, passed: N, failed: 0, expected: N`.

| Packet | Bridge | Command (after `PLAYTEST_PORT=3047 tools/playtest/10b/run-one.sh`) | Expected evals | Checks |
|---|---|---|---|---|
| E3 | e3-concern | `e3-concern test_exercise_station` | 5 | `ex_concern_picked_<chip>` written before `ex_concern_done`, once each; reopen with the same picks writes none; a later reopen mirrors the new picks (removed chip cleared, per review R1 fix) |
| E6 | e6-m04 | `e6-m04 m04_critical_failure --start-room plant_room --set esd_authorized=true` | 6 | press, `attack_prevented` changes once, reopen starts pressed |
| E6 | e6-sis02 | `e6-sis02 sis02_energy --set esd_stations_live=true` | 6 | `early_esd_activation` and `esd_before_dial` change before `esd_activated`, which changes once; the second station reopens pressed |
| E10 | e10-mixer | `e10-mixer m06_follow_the_money --start-room data_center` | 7 | three matches write no global; naming slot 4471 sets `traced_fund_slot` once; reopen shows the finished board |
| E11 | e11-coverage | `e11-coverage sis03_cyber_insurance --give coverage_decision_form` | 6 | subtitle still "Meridian Cyber Insurance - Policy Ref ... - Claims Manager ..."; submit writes the old completion globals; no `submittedVar`; reopen is a blank form |
| E12 | e12-nsm-sis01 | `e12-nsm-sis01 sis01_healthcare --unlock it_security_office --set itsec_authorised=true --set clinical_eng_authorised=true` | 6 | `network_isolation_authorised` then `network_isolated`, once each; Ravi's open chat story holds both true |
| E12 | e12-nsm-plan | `e12-nsm-plan test-network-segmentation-plan` | 4 | SEVER with no sign-offs: `network_isolated` once, `network_isolation_authorised` not written |
| E4 | e4-m05 | `BE_SPRITE=female_hacker_hood_v2 ... e4-m05 m05_insider_trading --start-room open_office_area` | 7 | `card_cloned` has `cardId employee_badge`, `cardOwner owen_gallagher`; `card_emulated` has `targetId server_hallway`; the door opens |
| E4 | e4-m07 | `BE_SPRITE=male_hacker_hood_v2 ... e4-m07 m07_architects_gambit --set inside_reached=true` | 7 | same for `server_zone_badge`, `ray_hollis`, `targetId server_room` |
| E5 | e5-lockpick | `e5-lockpick test_lockpick_range --give antechamber_lockpick_0` | 4 | `door_unlocked.method === 'lockpick'`; PASS (assisted) |
| E5 | e5-key | `e5-key test_lockpick_range --start-room key_room_a --give key_room_a_key_1` | 4 | `door_unlocked.method === 'key'`; nothing assisted |
| E5 | e5-pin | `BE_SPRITE=female_hacker_hood_v2 ... e5-pin m01_first_contact --start-room main_office_area` | 3 | door `method === 'pin'` |
| E5 | e5-item-pin | `BE_SPRITE=female_hacker_hood_v2 ... e5-item-pin m01_first_contact --start-room storage_closet` | 4 | `item_unlocked.method === 'pin'` |
| E7 | e7-logfilter-sis01 | `e7-logfilter-sis01 sis01_healthcare --unlock it_security_office` | 7 | lookups write only the authored progress globals; reopen shows the finished banner |
| E7 | e7-logfilter-sis02 | `e7-logfilter-sis02 sis02_energy --start-room engineering_workshop` | 8 | same, plus audit tab then `jump_server_confirmed` |
| E7 | e7-forensic-sis03 | `e7-forensic-sis03 sis03_cyber_insurance` | 6 | old tab and Confirm path; bare-name and negated `showIf` and tab `onView` on injected blocks |

`BE_SPRITE` is needed only where `new-game.rb` cannot pick a sprite for the mission (m01, m05, m07: it aborts
with `AVATAR FAIL`); `run-all.sh` sets it per row.

## Not covered by a script

- E10 `test-blockchain-explorer`: it has no `mixer_match` board (only the graph explorer's own mixer flag), so
  `stateWrites.onMatched` cannot be reached there. `onMatched` itself has no authored user yet, so the m06 run
  proves "no new globals".
- E5 `method: 'npc'` (NPC-approved retry), m02_ransomed_trust doors: the same `unlockTarget` path as the m01 and
  test_lockpick_range runs; not driven separately.
- E6/E11 ending lines and Marcus radio text on sis02/sis03: the scripts pin the global order and values the
  conditions read; the rendered text is not compared.
- E7 sis01 and sis02 `onOpen` on a record: no scenario authors it, so only the unchanged path is run.

## Stop

```bash
tools/playtest/stop-keyless-server.sh 3047
```
