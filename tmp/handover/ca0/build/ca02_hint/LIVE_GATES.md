# ca02 hint layer: live gates (M3), 2 Dec

Branch `feat/ca02-inbox-hint-layer`. Gate code HEAD 3dee5fad3; proof commit 442aa0d5b (driver fix + outputs). Proof dir: `tmp/handover/ca0/build/ca02_hint/proof/`. Server was a keyless worktree puma on :3474 (stopped).

| Gate | Result | Evidence |
|---|---|---|
| 1 bothdebrief, with points | PASS | `gate1c_points/bothdebrief/bothdebrief_result.json` (game 14927: play, rest, defend, bothdebrief all exit 0, `g1c.status`). costReport sentence present ("takes security's time to check") and "Reporting when you're unsure is always fine. Here, answering it or checking first scored more." present. |
| defendrun (new TARGET) | PASS | `g1_defendrun.status` "defendrun exit 0"; `gate1_defendrun/defendrun/defendrun_result.json`: maintenance notice reported, reload mid-sort keeps "1 of 6 sorted", remaining five answered. The driver's trailing `debrief found:false` is the old tail (defendrun stops before the debrief); bothdebrief covers the debrief. |
| e8-full bridge | FAIL, stale bridge (not this branch) | `e8-full.check`: 1 of 14 assertions pass. First failure is stage `osint` after Start (line 19); ca08 stages are now brief, play, flip, defend, debrief (`scenario.json.erb:430`, wired by 0104b1159 on 27 Nov). `bridge-e8-full.jsonl` last changed 22 Nov (2696091c3), and the branch touches neither it nor ca08's stages. Needs a rewrite by whoever owns ca08's takeover-clock flow; the live coverage of the sort and debrief is the wiring-proof parts above. |
| ca17 defend brief | PASS | `shots_ca17_brief/ca17_landed_99_defend_brief.png` (looked at): brief ends "An everyday request or offer that breaks one of the firm's rules is one to report, even when it comes from someone genuine." Text also in `ca17_brief.out`. Driver: `ca17-brief-gate.mjs` (attack landed, flip, week, drill, then Open the inbox). The first attempt with `hint-layer-proof45.mjs s8` stalled because ca17's shared desk is the attack "Dispatch PC" scene, not the week. |
| Proof grep | PASS | `proof_grep.out`: exactly the two expected hits (`ca16-full-x-proof.mjs:341`, `ca16-twin-lever-proof.mjs:399`). |
| `ruby tools/check_mapping_index_drift.rb main` | PASS | "MAPDRIFT-CHECK 5 scenarios, 0 failures". |
| Full `MERGE_BATCH=1 SHELL_X_SEPARATE=1 bin/test-js -j 8` | PASS | `test-js-final.out`: Files 1182 passed, 0 failed. Ran on HEAD 442aa0d5b (code identical to 3dee5fad3 apart from the driver). |
| train-check (full tier, HEAD 442aa0d5b) | RED on one reason only: "git status not clean" | `proof/train/summary.txt`: Rails 6678 runs 0 failures; js 1182/1182; shell-x 184 checked 0 failed; rubocop clean; smoke 3 games 0 failed; opened-scan 0 failures; validator unknown errors 0 (known 21); mapdrift 0 failures; ink-routes 586 routes 0 failed. The RED is the 12 uncommitted `dungeon_graph.*` files and `new-game.log`, which are out of scope (R2 n3); re-run on a clean tree to get GREEN. |

## m8 fix (points)

Cause: the comparison panel holds percentages only, so `getTestState().triage.comparison` never had per-card points. The driver (`tools/playtest/ca0_proofs/ca08-wiring-proof.mjs`) now calls the minigame's own `_scoreOne(m)` and records `verdictPoints` (as `points`) and `score`.

## Card table (game 14927, all six Reported)

| Card | Tone | Verdict points | Score |
|---|---|---|---|
| push_abroad | right | 60 | 60 |
| sent_invoice | right | 60 | 60 |
| reset_confirm | right | 60 | 60 |
| colleague_slip | acceptable | 60 (full) | 100 |
| locked_files | right | 60 | 60 |
| maintenance | acceptable | 30 | 70 |

Plan check: maintenance 30 confirmed; the slip scores full marks (60 verdict points, 100 with reasons) on Report. The debrief shows the slip as "What made it safe: ..." with no cost line of its own; the single cost line is the maintenance one.

## Housekeeping

12 modified `dungeon_graph.*` files and `proof/new-game.log` are left uncommitted on purpose (out of scope, R2 n3); they make train-check's "git status not clean" check fail.
