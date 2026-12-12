# sis02 regression 11 Dec: fixes for the minor findings

Branch sis-regress-1211. Findings numbered as in PLAYTEST_REGRESS_1211.md.

| # | Result | What |
|---|---|---|
| 1 | fixed | NIS form text ends: "Next: you can't fill this in here. Message Marcus Webb on your phone and he will sign it off and send it." |
| 2 | fixed | Cause: aim `isolate_network` held two tasks (pull cable, CastleTech), so the aim count read 0/2 beside the cable title. Split into aims `cut_jump_server` (cable) and `isolate_network` (CastleTech). Tom's unlock, the debrief gate, the graph tag and the later aim orders follow. 19 tasks unchanged. |
| 3 | report-only | Not a layout error. battery_hall_1 sits north of scada_control_room, so its world y is negative (the engine stacks rooms by their connections; scada is at y 0, height 192). `nearby` is a radius scan (6 tiles) that is not filtered by room, so objects across the shared wall show up near the door. |
| 4 | already fixed | `#pc-file-close` has `aria-label="Close file"` and a title since b0db5cbcad (text-file-minigame.js:176). The regress probe read the empty visible text. No change; no JS touched. |
| 5 | fixed (cuts only) | See below. |

## Finding 5: Priya debrief
Cuts only, so nothing needs voicing and no reworded line exists. Cut lines: "Next time, read the dial first", the duplicate "screen was the one thing an attacker could reach", the ESD-wiped fallback line, "Every way of stopping them cost you something", "Marcus wrote the boundary up twice", "Ofgem's the competent authority...", the "Tom needed your say-so" pair, "Marcus's risk assessment named the weakness", the air-gap line and the "You'll have seen it on the engineering workstation" line. Each repeated a point made in a verdict, a quiz reply or the closing.

| | before | after |
|---|---|---|
| Priya spoken lines in the ink (`Priya S.:`) | 102 | 91 |
| Longest run without a choice (3000 random flag/choice walks, scratch walker) | 14 | 9 |
| Mean of each walk's longest run | 11.07 | 8.83 |

The 14 was patch answer to closing questions with no Trent branch. Choices and the verdicts that reflect them are untouched.

## Checks
- Validator: 0 errors, 11 warnings, identical to HEAD.
- tools/run-ink-routes.sh: 832 routes, 0 failed. There is no sis02 route folder; sis02 is covered by scripts/ink_runtime_check/sis02_multicall.mjs. That script cannot parse the rendered scenario on its own (node rejects the // comments Ruby tolerates), so it was run with a comment-free copy via --scenario-json: 83 passed, 7 failed, the same 7 at HEAD (helen flatline/dial radios, priya reload-mid-debrief). Pre-existing, not touched here.
- dialoguelint: no rule hits. No JS or Ruby touched, so bin/test-js and rubocop not run. No eventMappings added.
- Dungeon graph for sis02 regenerated and committed (html, md).

## Live proof (keyless server :3411, game 21617, BE_SPRITE=female_office_worker_v2)
Fresh game seeded with new-game.sh head-start options (start in engineering_workshop; tasks of the first four aims completed; jump_server_confirmed, incident_aware, anomaly_detected set). That seeds the new row only; no existing row edited. Not a full play-through.
- 1: opened the NIS form on the real path; last line reads as above.
- 2: the objectives panel lists "Cut the Jump Server Off" (Pull the jump server's network cable) and "Isolate the Attacker" (Get Tom Hadley ... ) as separate aims. Pulled the cable via Disconnect: server shows cut_jump_server completed, isolate_network still active, nis_notification active. The pill shows only the first active aim (SIS, 0/3) in this state, so a cable-only pill count was not seen; pillSummary counts one aim's tasks, so it reads 0/1.
- 3: engine room positions read live: engineering_workshop (0,0), scada_control_room (-320,0) in this start layout; battery hall is gated, not entered.
- 4: sis02 has no PC file window to open, so the label was checked in source only.
- Not live: Priya's debrief (needs the full run); proven with the ink runtime harness and the walker.
Closed: session 21617, server 3411 stopped, restore-sprite.sh 21617 run. Session log: tools/playtest/session-2026-12-11T17-23-50-467Z.jsonl (gitignored scratch).
