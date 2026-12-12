# ca09 guess-list live proof (burst 2)

Branch ca/ca09-guess-list, worktree `.claude/worktrees/b-ca09-guess`, head c8a034791e.
Keyless server from the worktree on port 3832 (puma, PID 577726, stopped; nothing on 3832 now).
Own test game row: 22005 (ca09_passwords, mission id 170), sprite female_office_worker_v2.
Headless chromium, every browser closed (the first guess run hung on exit; its node and browser PIDs 607821, 607819, 607873 and children were killed by PID).

Proof script: `tmp/handover/ca0/ca09-guess-proof/ca09-guess-proof.mjs` (phases: guess, defend, stepaway).
Results: `shots/results-guess.json`, `shots/results-defend.json`, `shots/results-stepaway.json`.

Method note: the research lines were not tapped. The script seeds the five `se_intel_*` globals that tapping them writes (team, pet, founded, forum, role). Kiosk and triage were driven with real clicks; no NPC was talked to.

## Checks

| Check | Result | Evidence |
|---|---|---|
| G1 guess-list intro reads "None of these is his password, so they miss. Anyone whose password is a word they share plus a number or symbol falls to guesses like these." | PASS | shots/g01_guess_intro.png |
| G2 Pennington1994, Bramble! and Tarrowby1994 row notes read with the intro | PASS | shots/g02_rows_run.png |
| G3 reuse row note names variants ("A variant of a reused password is still the reused password.") | PASS | shots/g02_rows_run.png |
| G4 last row (random words) shows the status "still running: years to go, so the attacker gives up" | PASS | shots/g03_last_row_years_to_go.png |
| D1 Q1 reply after picking "Three random words" (verdict report) contains "Colin did not build his password that way, so the list missed him; anyone who does is opened in the first few guesses." | PASS | shots/d01_q1_reply.png |
| D1b Q1 reply has no "(It missed on the guess list ...)" parenthesis | PASS | same |
| D2 sign-in ladder note says "all three beat a password on its own, so pick the one that is hardest to trick." | PASS | shots/d02_sign_in_ladder_note.png |
| K1 step-away text "Go and see Chidi at his desk for a minute and read what is on his screen..." | PASS | shots/k01_step_away_beat.png |
| K2 step-away button reads "Go to Chidi's desk" | PASS | shots/k01_step_away_beat.png |
| K3 HUD objective follows the step-away ("Read the screen on Chidi's PC", "A colleague's screen") | PASS | shots/k02_hud_after_step_away.png |

Informational, not a check: the guesses are made up and no real password was typed. No in-game password or PIN is recorded here.

## Not covered

- The defend twin `ca09_passwords_defend` (Q1 and ladder note there) was not run. The brief did not list it.
- The guesser's per-row "Try the next guess" path was not stepped one at a time; "Run them all" was used.
- The G4 status is lowercase on screen ("still running: years to go, ..."). Reported as written in the scenario.

## Shots (all under tmp/handover/ca0/ca09-guess-proof/shots/)

g01_guess_intro.png, g02_rows_run.png, g03_last_row_years_to_go.png, d01_q1_reply.png, d02_sign_in_ladder_note.png, k01_step_away_beat.png, k02_hud_after_step_away.png
