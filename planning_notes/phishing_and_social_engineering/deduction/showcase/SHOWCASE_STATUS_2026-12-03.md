# Showcase status, 3 Dec 2026

Audit of the deduction showcases on `build/deduction` (`/data/be-deduction`). Read-only: nothing was edited except this file.

Sources: `reviews/SC*_R1.md`, `reviews/BLIND_CHECK_3.md`, `reviews/BC3_POLISH_R1.md`, `cases/SC*_CASE_SHEET.md`, `tools/playtest/showcase/bridge-*.jsonl`, `tools/playtest/se/run-suite.sh` JOBS, and the check files under `/data/tmp/scratch/`.

Run times are the check-file mtimes (UTC, same as London in December). Most check files do not record the HEAD they ran at, so "after a change" means the run started after that commit's time. That is an assumption, not a verified fact.

Shared changes, times in UTC:
- `c2997f2f3` 07:40: bootstrap leaves deduction and doom confirms alone (`confirmPending`, `settled:false`).
- `2b2c42d0d` 07:49: `interactableNear` uses the engine's reach, so `enter`'s align click changes.
- `26bdb4275` 09:06: SC6 console-row spread bound (SC6 bridges only).
- Later, not in the brief: `5f21b9086` 11:12 routes pipe bootstrap through `bootstrap-check.sh`. Only pipe-based scripts (phone_calls routes, lighting tour) use it; the showcase bridges run through `playtest-session.js`, so it is probably not relevant here, but this was not checked.
- `take` is not changed by any of these commits. The SC3 declined failure was a take race, fixed separately in `4557b7d16` (10:42).

## Table

| Showcase (SC) | Case sheet | Last review verdict | Open findings | Blind check | Last bridge runs (JOBS) | Shared-change exposure | Re-run / blind check |
|---|---|---|---|---|---|---|---|
| `showcase_deduction_board` (SC1) | `cases/SC1_CASE_SHEET.md` | R3: loop closed, 0 blocker, 0 major (`reviews/SC1_R1.md`) | Carried from R1: m2 arrival delay (engine), m3 screenshot, m9 schema (X20) | Formal BLIND_CHECK_3 (1557, before polish). Polish in `ca53a42ab` not re-checked | `sc1-board` PASS 10:22 (latest check, after `ca53a42ab`; 59/59 in the R3 re-run 2 at `31227df21`). `sc1-decline` PASS 06:46, `sc1-reload` PASS 06:49, `sc1-retry` PASS 06:51 (JOBS 4/4) | `enter` in all four (6 each). `reload` has resume bootstraps. Decline, reload and retry predate `2b2c42d0d` and the SC1 scenario change `ca53a42ab` (10:18) | Re-run `sc1-decline`, `sc1-reload`, `sc1-retry`. Blind re-check of the polished debrief wording |
| `showcase_deduction_verdicts` (SC2) | `cases/SC2_CASE_SHEET.md` | R3: loop closed, 0/0. Minors T1 to T4 fixed in R3 outcomes, not re-reviewed (`reviews/SC2_R1.md`) | None recorded | None formal. Reviewer's fresh blind read in R1 only | `sc2-verdicts` PASS 07:16, `sc2-kindled` PASS 07:21, `sc2-ko` PASS 06:02, `sc2-novouch` PASS 05:57, `sc2-photo` PASS 05:41, `sc2-wrong` PASS 05:37 (JOBS 6/6). Cage-map re-run done | No `enter`, no `take`. Resume bootstraps in `kindled`, `ko`, `wrong`. All runs predate `c2997f2f3` (07:40) | Re-run `sc2-kindled`, `sc2-ko`, `sc2-wrong`. The other three need nothing new. No blind check yet |
| `showcase_deduction_favours` (SC3) | `cases/SC3_CASE_SHEET.md` | R3: loop closed, 0/0. SC3-R3-1 fixed (`reviews/SC3_R1.md`) | (a) `sc3_floor` south door to `sc3_lockers` is blocked: 10 px free, 18 px needed (`check_door_lanes.py`, already listed in `DOOR_LANE_REPORT.md:89`, unfixed). (b) `sc3-favours-declined` FAIL 10:39; fixed in `4557b7d16` 10:42 but not re-run. (c) BC3 optional: gate the repeating hub cue | BLIND_CHECK_3 (1558, before polish). Polish in `fe911494e` and `ca53a42ab`, not re-checked | `sc3-favours` PASS 11:11, `sc3-favours-checked` PASS 10:28, `-backfire` PASS 10:33, `-backfire-checked` PASS 10:35, `-lost` PASS 10:30 (all after the shared changes). `-declined` FAIL 10:39. `-release` PASS 06:38 and `-cardholder` PASS 06:24 predate the changes (JOBS: favours, backfire, release, lost, declined; `checked`, `backfire-checked` and `cardholder` are not in JOBS) | `enter` in all eight. `take` in five (backfire, backfire-checked, checked, lost, release). Resume bootstrap in `release` | Re-run `sc3-favours-declined`, `sc3-favours-release`, `sc3-favours-cardholder`. Door blocker needs an owner fix. Add the three missing bridges to JOBS if they are wanted |
| `showcase_deduction_tamper` (SC4) | `cases/SC4_CASE_SHEET.md` | R2: loop closed, 0/0. n1 and n2 fixed (`reviews/SC4_R1.md`) | None recorded | None formal. Fresh-reader blind reads in R1 and R2 | All 12 JOBS PASS, 01:52 to 02:04 (`ded-slice3-gate`) | No `enter`, no `take`. Resume bootstrap only in `sc4-compromised`. Runs predate `c2997f2f3` | Re-run `sc4-compromised` (precaution). Nothing else is affected. No formal blind check |
| `showcase_deduction_kit` (SC5) | `cases/SC5_CASE_SHEET.md` | R2: loop closed, 0/0 (`reviews/SC5_R1.md`) | m9: port-map arc screenshot still owed for the bridge job | None formal. Fresh-reader parity reads in R1 and R2 | All 8 JOBS PASS, 01:37 to 03:49 | `enter` in seven (not `cleanup-c`). `take` in five (`isolate`, `isolate-b`, `forced`, `kit`, `cleanup-b`). Resume bootstrap in `isolate` and `reload`. All predate `2b2c42d0d` and `c2997f2f3` | Re-run `kit`, `forced`, `cleanup`, `cleanup-b`, `isolate`, `isolate-b`, `reload`. Not `cleanup-c`. No formal blind check |
| `showcase_deduction_channels` (SC6) | `cases/SC6_CASE_SHEET.md` | R2: loop closed, 0/0 (`reviews/SC6_R1.md`) | Minors N1 (second send after landing), N2 (row colours), N3 (guilty member's email line). No fix recorded | Formal BLIND_CHECK_3 (1560, before polish). `ca53a42ab` (10:18) changed the scenario and all six bridges; not re-checked | All 6 JOBS PASS, 07:52 to 09:32, all before `ca53a42ab`. `sc6` 07:57, `-quick` 07:52, `-noreferral` 08:00, `-overlap` 09:27, `-uncalled` 09:24, `-reload` 09:32 | `enter` in all six (runs are after `2b2c42d0d`). `reload` has a resume bootstrap. The bridges changed after the runs | Re-run all six. Blind re-check after polish (HaX reply is now 5.5 s after Done) |
| `showcase_doom_bar` (SC7) | `cases/SC7_DOOM_CASE_SHEET.md` | R2: "loop closes after one data line (R2-M1)". Round 2 fixes all listed as fixed; not re-reviewed (`reviews/SC7_R1.md`) | `sc7-doom` FAIL 05:37 (reload race in the harness, DB-G diagnosis 4; no clean re-run since) | None. No blind read recorded in SC7_R1.md | `sc7-fall` PASS 05:02 and `sc7-forged` PASS 04:51 (bridges changed after these runs). `sc7-doom` FAIL 05:37. `sc7-age-1` PASS 05:23, `-age-2` PASS 05:23, `-age-3` PASS 05:23, `-age-4` PASS 05:27 (not in JOBS; run by hand with `run-sc7-aging.sh`). JOBS: doom, fall, forged | `enter` in doom (8), age-4 (3), fall (1). Resume bootstrap in doom, age-2, age-3, age-4. age-1 is not exposed | Re-run `sc7-doom`, `sc7-fall`, `sc7-forged`, `sc7-age-2`, `sc7-age-3`, `sc7-age-4`. `sc7-age-1` not needed. No blind check ever run |
| `showcase_doom_bar_case` (SC7 variant) | `cases/SC7_DOOM_CASE_SHEET.md` | As SC7 (R2-M1 fixed in the variant) | None beyond SC7 | None | `sc7c-right` PASS 05:39 (18/18), `sc7c-wrong` PASS 05:35 (14/14) (JOBS 2/2) | `enter` in both (5 and 9). Runs predate `2b2c42d0d` | Re-run both |

`office_life_showcase` also exists under `scenarios/`, but it does not use the `showcase_` prefix, so it is not in this audit.

## Blind checks

- Formal BLIND_CHECK_3 (`reviews/BLIND_CHECK_3.md`) covered SC1, SC3 and SC6 on HEAD `2d3e7aaa0`. The polish in `ca53a42ab` and `fe911494e` came after it and has not been re-checked.
- SC2, SC4 and SC5 have only the fresh-reader blind reads inside their reviews. No formal blind check.
- SC7 has no blind read recorded.

## Validator and door lanes

Commands: `/usr/bin/ruby scripts/validate_scenario.rb scenarios/<s>/scenario.json.erb --strict-social --no-graph --skip-ink` and `python3 scripts/check_door_lanes.py scenarios/<s>/scenario.json.erb`.

| Scenario | Validator | Door lanes |
|---|---|---|
| showcase_deduction_board | 0 errors, 2 warnings | 6 clear, 0 blocked |
| showcase_deduction_verdicts | 0 errors, 5 warnings | 8 clear, 0 blocked |
| showcase_deduction_favours | 0 errors, 5 warnings | 5 clear, **1 blocked** (`sc3_floor` south to `sc3_lockers`, 10 px free, 18 px needed) |
| showcase_deduction_tamper | 0 errors, 4 warnings | 6 clear, 0 blocked |
| showcase_deduction_kit | 0 errors, 2 warnings | 8 clear, 0 blocked |
| showcase_deduction_channels | 0 errors, 2 warnings | 6 clear, 0 blocked |
| showcase_doom_bar | 0 errors, 2 warnings | 10 clear, 0 blocked |
| showcase_doom_bar_case | 0 errors, 1 warning | 10 clear, 0 blocked |

The validator warnings are the usual ones (timedConversation delays, lockpick puzzle_graph_unlocks, a remove_world_item droppable note). They are not new today. The SC3 blocked door is not new either: it is in `DOOR_LANE_REPORT.md:89`, and the room map has not changed since November.

## Bridges to re-run

Priority is the bridges that use `enter` or a resume bootstrap, or that changed after their last run.

- SC1: `sc1-decline`, `sc1-reload`, `sc1-retry`
- SC2: `sc2-kindled`, `sc2-ko`, `sc2-wrong`
- SC3: `sc3-favours-declined` (FAIL), `sc3-favours-release`, `sc3-favours-cardholder` (not in JOBS)
- SC4: `sc4-compromised` (precaution)
- SC5: `sc5-kit`, `sc5-forced`, `sc5-cleanup`, `sc5-cleanup-b`, `sc5-isolate`, `sc5-isolate-b`, `sc5-reload`
- SC6: `sc6`, `sc6-quick`, `sc6-noreferral`, `sc6-overlap`, `sc6-uncalled`, `sc6-reload`
- SC7: `sc7-doom` (FAIL), `sc7-fall`, `sc7-forged`, `sc7-age-2`, `sc7-age-3`, `sc7-age-4`, `sc7c-right`, `sc7c-wrong`

Each re-run should use a fresh game (`swap-scenario-game.rb`) on a keyless server on a port of 3087 or higher, one job at a time.

## Blind checks to run

1. SC6 after polish (`ca53a42ab`): the Done button, the console cue and the 5.5 s HaX reply.
2. SC1 after polish: debrief wording and the Dace advice nudge.
3. SC3 after polish (`fe911494e`, `ca53a42ab`), and the optional hub-cue gate if it is wanted.
4. SC7, which has never had a blind check.
5. SC2, SC4 and SC5 are optional before a showcase release. Each has only reviewer reads.

## Open findings

- SC3: `sc3_floor` south door blocked (10 px free, 18 px needed). Known in `DOOR_LANE_REPORT.md:89`.
- SC3: `sc3-favours-declined` FAIL at 10:39, fix in `4557b7d16` not yet re-run.
- SC5: m9 port-map arc screenshot still owed.
- SC6: N1, N2, N3 minors open, with no fix recorded.
- SC7: `sc7-doom` FAIL at 05:37 (harness reload race). Not re-run.
- SC1: m2 (engine), m3 (screenshot) and m9 (schema X20) carried from R1.
- Optional, not blocking: SC3 hub-cue gate (BC3 F2).

## Regression sweep

Run on the keyless server on port 3096 (the sweep ran on 3096 only). Logs in `/data/tmp/scratch/ded-sweep2/`
(earlier results: `/data/tmp/scratch/ded-sweep/`). HEAD at start: `8041127367aaff6ab8a9f1b95749cb1f797048fc`.
HEAD moved to `1c08f826dd2a0f9859a9f5977b0413ec391df5b5` during the sweep (78 files, including favour-pull and
lodge changes). Jobs marked "1c08f826" ran at that HEAD.

| Job | HEAD | Game | Assertions | Result |
|---|---|---|---|---|
| sc1-decline | 3baf6d8 (earlier) | - | - | pass |
| sc1-reload | 8041127 | 1611 | 32/32 | pass (re-run after 72a0246b3; first run failed) |
| sc1-retry | 3baf6d8 (earlier) | - | - | pass |
| sc2-kindled | 3baf6d8 (earlier) | - | - | pass |
| sc2-ko | 3baf6d8 (earlier) | - | - | pass |
| sc2-wrong | 3baf6d8 (earlier) | - | - | pass |
| sc3-favours-release | 3baf6d8 (earlier) | - | - | pass |
| sc3-favours-cardholder | 8041127 | - | 9/9 | pass |
| sc4-compromised | 8041127 | 1615 | 19/19 | pass |
| sc5-kit | 8041127 | 1616 | 60/60 | pass |
| sc5-forced | 8041127 | 1617 | 18/18 | pass |
| sc5-cleanup | 8041127 | 1618 | 32/32 | pass |
| sc5-cleanup-b | 8041127 | 1619 | 15/15 | pass (suite script exited 2: syntax error from a mid-run uncommitted edit to `tools/playtest/se/run-suite.sh`; the bridge itself passed) |
| sc5-isolate | 8041127 | 1621 | 21/21 | pass |
| sc5-isolate-b | 8041127 | 1624 | 16/16 | pass |
| sc5-reload | 8041127 | 1625 | 26/26 | pass |
| sc7-doom | 1c08f826 | 1628 | 0/24 | FAIL (`window.__test` never appeared; first attempt) |
| sc7-doom | 1c08f826 | 1637 | 24/24 | pass (re-run on a fresh swapped game) |
| sc7-fall | 1c08f826 | 1630 | 14/14 | pass |
| sc7-forged | 1c08f826 | 1631 | 9/9 | pass |
| sc7-age-1 | 1c08f826 | 1635 | 6/6 | pass |
| sc7-age-2 | 1c08f826 | 1635 | 5/5 | pass |
| sc7-age-3 | 1c08f826 | 1635 | 5/5 | pass |
| sc7-age-4 | 1c08f826 | 1635 | 8/8 | pass |
| sc7c-right | 1c08f826 | 1632 | 18/18 | pass |
| sc7c-wrong | 1c08f826 | 1633 | 13/14 | FAIL (line 83: the close does not grade Rowe as a missed guilty suspect) |

The SC7 jobs could not use `new-game.rb`: the showcase Mission rows do not exist on this server. They ran on
games made by `tools/playtest/swap-scenario-game.rb` (host `test_seating`), one game per job.
