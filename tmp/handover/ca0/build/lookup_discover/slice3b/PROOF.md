# Look-up slice 3b: live proof (partial, stopped on owner pause)

Branch feat/ca-lookup-build, commit 521cf9a86d at start. Keyless server on 127.0.0.1:3461 (stopped, pid 2251862 was mine). Headless Chromium, throttleFps(20), BE_SPRITE=female_office_worker_v2, each browser run under ca0_browser_b.lock. Games created with tools/playtest/new-game.sh --imports=none. No game rows edited. Browsers closed by the driver after each run.

Games used:

| Game | Scenario | Seed | Use |
|---|---|---|---|
| 15820 | ca16_insider_risk | episode state done [brief, mistake] | Ross card, Skip Ross |
| 15822 | ca16_insider_risk | episode state done [brief, mistake, flip, play] | corner card, Skip corner |
| 15819 | ca16_insider_risk | none | spawn check only, not proof |

Seeding with `--set episode_e16_insider_risk_state=...` works: the Ross card shows after the mistake seed, and the corner card shows after the play seed.

## Step results

### ca16 (ca16_insider_risk)

1. Objectives at spawn: PASS. `proof/ca16A_spawn.png` (viewed). Aim "Out in the office" is visible and active. Its three tasks read "When the kiosk sends you: clear Ross's desk, ...", "answer Craig at the cooler", "deal with the printout on the copier".
2. Ross's desk card: PASS. `proof/ca16A_ross_card.png` (viewed). Tag "In Ross's chair", heading "Ross's desk", Go "Be Ross for a minute", Skip "Skip Ross's desk", time "About 2 minutes".
2b. Corner card (extra): PASS with one question. `proof/ca16C_corner_card.png` (viewed). Heading "Out in the office", Go "Go out to the office", Skip "Skip this part", time "About 2 minutes". No tag chip is drawn above the heading, unlike the Ross card. The brief expected the default tag "Out in the office". Owner's call whether the chip should show.
3. Game A, Skip at Ross: PASS for the task. Game 15820: after Skip, the task "clear Ross's desk" shows SKIPPED (text from the panel log; `proof/ca16A2_after_skip_objectives.png` not viewed, and its file size matches the kiosk shot, so check it), globals ca16_w1_done true, ca16_w1_on false, ca16_w1_live false, ca16_w1_cleared false. The kiosk moves on to "Where it led" with Continue and no ending warning (`proof/ca16A2_after_skip_kiosk.png`, viewed). Continue then leads to "Their seat" (`proof/ca16A3_after_continue_1.png`).
3b. Corner Skip: PASS for the tasks. Game 15822: "answer Craig at the cooler" and "deal with the printout on the copier" both show SKIPPED, globals ca16_w2_done true, ca16_w2_on false (text from the panel log; `proof/ca16C2_after_corner_skip_objectives.png` not viewed). The kiosk moves to the defend step ("Raise a concern", form button "Open the form"). The clear_ross_desk task stays open in this game because the Ross beat was seeded past. That is a seeding artefact, not a bug.
3c. Finish defend, ending warning, conclusion: NOT REACHED. My attempt to click "Skip this part" again in game 15822 failed (that button was already used, so this is my mistake). I did not inspect the defend form, so the ending check and the conclusion text are still open.
4. Game B, Go at Ross, waiting card, "I'm done at the desk" label: NOT REACHED.
5. Game C optional (Go at corner, craig and printout answered): NOT REACHED.

### ca08 (ca08_after_the_click)

1 to 5: NOT REACHED. No game created and no browser run.

## Things that looked wrong or need a call

- The corner card has no tag chip (see 2b).
- Seeded games skip the earlier beat, so the matching task stays open. Expected for a seed, but a full play-through would show the Ross beat first.
- No console errors were captured in the runs I logged. I did not collect a console log separately.
- The Ross card and the corner card both show "About N minutes" as estimates. Not measured.

## Stopped at

Game 15822, defend step. The kiosk is on "Raise a concern" with the "Open the form" button. Next action would be opening the form to see how the defend stage completes, then the ending check.

## Not done

Step 3c (ending check and conclusion), step 4 (Go, both episodes), step 5, and all of ca08.
