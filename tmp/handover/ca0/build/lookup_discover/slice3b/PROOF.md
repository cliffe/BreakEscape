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

## Resumed run (Sonnet agent, server :3467, slot f, main 75f59e165 merged, branch at 31c7419e5)

Driver: scratchpad r8work/drive2.mjs (drive.mjs plus chat, key and auto steps), step files r8work/ca08*.json, ca16*.json. Games: ca08 15898 (A Skip), 15899 (B Go, finished), 15902 (C Go then Escape); ca16 15905, 15906 (Go at Ross), 15915 (Skip Ross, played through to the inbox review). Spare unused game 15933. Seeds were `episode_<id>_state={"done":[...]}` plus, for ca08 B, `kit_ca08_response="tell"`.

### ca08 (all PASS)
1. Spawn: aim "See the first hour" with both tasks, active. `proof/ca08B_spawn.png`.
2. Card after seed done [brief, play]: tag "Try it in the room" (practice default), heading "Say it out loud", Go "Go to Anjali", Skip "Skip this part", time "About 1 minute". `proof/ca08A_card.png` (viewed).
3. Game A Skip: "Say it to Anjali Rao" shows SKIPPED; globals ca08_said false, kit_ca08_reported true; kiosk moves on ("Back to three o'clock", Continue) with no warning. `proof/ca08A_after_skip.png`, `ca08A_log.json`. The final objectives shot has the aim collapsed (my click toggled it), the SKIPPED text is in the log.
4. Game B Go: Anjali's rehearsal chat opens (line "Let's say it out loud..."), picks played to the end, both globals true, task shows tick and "Task Complete" toast. `proof/ca08B_after_go.png`, `ca08B_after_chat.png`. Said-before-reported order not logged by event; ink sets said first and the task completed rather than skipped, which only happens if said was true when reported fired.
5. Game C Go, Escape, reopen kiosk: waiting card reads "Anjali is still waiting. Go back to her, or press I'm done with Anjali when you have finished." with Back "I'm done with Anjali"; pressing it gives SKIPPED, said false, reported true. `proof/ca08C_waiting_card.png`, `ca08C_after_back.png`.

### ca16 additions
4. Go at Ross (games 15905, 15906): player becomes Ross (costume), ca16_w1_on true, ca16_w1_live true. The room stays training_room in this seeded game, no separate open plan loaded (note). Waiting card: tag "In Ross's chair", heading "Ross's desk", text "Still at Ross's desk. Go back to it, or press I'm done at the desk when you have finished.", Back "I'm done at the desk" (`proof/ca16B2_waiting_card.png`, viewed). Back with nothing cleared: task SKIPPED, ca16_w1_done true, live false (w1_on stays true; timers cancel on done).
3 (Skip path, game 15915): Skip Ross, Take the seat, played the seat and the replies, corner card shown, Skip corner: all three tasks SKIPPED and the aim "Out in the office" shows a tick. Corner Skip then moves to defend (form), form filled with six facts, Done, inbox opened, all six messages actioned (Report, Deny and report, Ring back, Escalate as offered, then Confirm and Next message).
3c ending warning and conclusion: NOT REACHED. Stopped at the inbox review panel ("A leaver's week", steps Sort, Review, Result; "6 of 6 sorted"). My loop found no button to move on from the review panel (idle list showed only the six rows), so the next control is probably off-screen or needs a row click. See `proof/ca16D13_concl.png` (not viewed).

Pre-defend seeds (done through defend, defend_complete true) show the existing "Before the debrief" step-away card ("Go to their desk" / "Straight to the debrief"); pressing "Straight to the debrief" in such a game would be the quick route to the ending check but the Ross, Craig and printout tasks are then open, not skipped.

Other: corner card has no tag chip (already noted); inbox state does not survive a page reload except partially (message states restore oddly after reload), so run the whole inbox in one browser run.

## 3c: ca16 defend, inbox, ending warning, conclusion (CA0 Haiku agent, 4 Dec, server :3467, slot f, branch head cad2951be6)

Games (keyless server, BE_SPRITE=female_office_worker_v2, headless, no game rows edited):
- 15956: seeded done [brief, mistake, flip, play, defend] plus defend_complete. Kiosk offers "Go to their desk" / "Straight to the debrief". Straight to the debrief, Finish: "Episode finished. You have finished this training." Reached, but the inbox tasks never ran, so the mission conclusion did not fire (see below).
- 16000: seeded done [brief, mistake, flip, play]. Skip this part (corner), Open the form, six facts, Check my report, Done (kiosk "Open the inbox"), Start, six messages actioned (Reported x4, Denied and reported x1, Escalated x1). Then "See result". Result panel: "A leaver's week, 1 Brief, 2 Sort, 3 Review, 4 Result", "Score 67 percent". Screenshot proof/s11_3c_result.png.
- 16000 continued, pressing through the loop: the modal "BEFORE THE MISSION ENDS. You have done what the mission needs. 1 optional objective is still open: clear Ross's desk ... End the mission now, or keep going? [Keep going] [End the mission now]". Screenshot proof/s11_3c_end.png. The objectives panel still shows "Handle the leaver week" as active (not ticked) at this point.
- 16003: same route to the warning, then "End the mission now". Objectives: "Handle the leaver week" and "Handle the messages" both tick. Kiosk returns to "Before the debrief" (Go to their desk / Straight to the debrief). Screenshot proof/s12_3c_concl.png.

Verdict: PARTIAL.
- PASS: the inbox review has a "See result" button after the six messages are actioned. The earlier "no button" note in this file was a missed control: "See result" was not in the loop's button list. Result panel shows. Ending warning shows with Keep going / End the mission now.
- PASS: "End the mission now" completes the aim ticks.
- NOT SEEN: the conclusion text "That's this episode finished. The debrief goes through each choice and message." (scenario conclusionScreen body, scenarios/ca16_insider_risk/scenario.json.erb line 41, title "Insider risk episode done"). It was not in any captured DOM text after End the mission now, and not on screen in proof/s12_3c_concl.png. Either it shows briefly and closes, or it does not render for this route. Needs a check by the owner or a follow-up that captures every frame after End the mission now (a 300 ms poll).
- Seeding artefact, not a bug: the Ross task (clear_ross_desk) stays open in seeded games and the warning lists it as an optional open objective, because the Ross beat was seeded past without being skipped.
- Possible issue (owner's call): the seeded 15956 route reached the debrief with "Handle the messages" never completed, so "Finish" gave the episode-finished screen without the conclusion. Whether a player can skip the inbox and still reach the debrief is a design question.

Not done: step 2 (merge main), step 3 (pre-hash checks), step 4 cleanup beyond stopping the server. See RESUME in the handover.
