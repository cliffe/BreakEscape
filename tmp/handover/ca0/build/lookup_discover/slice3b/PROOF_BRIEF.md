# Look-up slice 3b: live proof brief for a Haiku driver (ca16 and ca08)

Build: branch feat/ca-lookup-build (hash in the build report). Setup as for 3a (slice3a/PROOF.md): keyless server on a free port 3400-3499 (not 3447, 3456, 3458, 3459), fresh game per run via `tools/playtest/new-game.sh --imports=none`, `BE_SPRITE=female_office_worker_v2`, headless, one browser under a `ca0_browser_a/b.lock` slot, throttleFps(20), close with `tools/playtest/session-stop.sh`, stop the server. Never edit a game row. Reuse the 3a driver pattern (slice0 probe.mjs in the scratchpad) and the take helpers `tools/video/takes/ca16/_ca16.mjs` and `ca08/_ca08.mjs` (`prepare`, `openKiosk`, `pressButton`, `buttons`) and `tools/video/takes/_stepaway.mjs` (`waitSel`). Buttons are found by class: `.epr-look-up` (Go) and `.epr-carry-on` (Skip, and Back on the waiting card).

Seeding a stage shortcut (`--set episode_<id>_state={"done":[...]}` through new-game/session-start flags, as `STEP_AWAY_FLAGS` does in `_ca16.mjs`) is unverified for these beats. If the card does not show, play the stages through the kiosk instead (ca16: Start, brief, then the four choices and "See where they led", as `toWorldBeatPanel` does in `takes/ca15/_ca15.mjs`).

Per game, screenshots: (a) objectives panel at spawn, (b) beat card, (c) after the button, (d) objectives panel expanded after the beat. Log the text of `.epr-beat-tag`, `.epr-beat-time`, the heading and both button labels.

## ca16 (scenarios/ca16_insider_risk)

Two beats: `ross_desk` (after "mistake", the stage that ends at "See where they led") and `corner` (after "play"). Role is `scene` for both.

1. Spawn. Open the objectives panel. Expect aim "Out in the office" visible and active, with three tasks, each titled "When the kiosk sends you: ..." (clear Ross's desk; answer Craig at the cooler; deal with the printout). No locked state.
2. Ross card (after mistake). Expect tag "In Ross's chair", heading "Ross's desk", Go "Be Ross for a minute", Skip "Skip Ross's desk", time "About 2 minutes".
3. Game A, Skip at Ross, then at the corner card Skip again. Expect clear_ross_desk shows skipped as soon as Skip is pressed (globals ca16_w1_done true, ca16_w1_on false). After the corner Skip, answer_craig and deal_with_printout show skipped. Finish the defend stage (answer the set; or seed `episode_e16_insider_risk_defend_complete=true`) and check there is no ending warning over the kiosk and the conclusion reads "That's this episode finished. The debrief goes through each choice and message."
4. Game B, Go at Ross. Expect the player becomes Ross (costume) and the open plan loads; ca16_w1_on true. Clear the desk (stand by a box, use an item from the bag) or leave via Ross's walk-out; the task completes (or skips if nothing was cleared). Press the kiosk's "I'm done at the desk" (waiting card Back) and confirm the label and the waiting text "press I'm done at the desk". Then at the corner card press Skip and confirm the two corner tasks skip.
5. Game C (optional), Skip at Ross, Go at the corner. Expect clear_ross_desk skipped (ca16_w2_live path), Craig and printout complete when answered (ca16_craig_choice route/join/change; printout to folder or waste). Corner card: tag default "Out in the office", Go "Go out to the office", Skip "Skip this part", time "About 2 minutes".

Time lines are estimates ("About 2 minutes"), not measured. If the driver times a real Go run, record seconds per beat.

## ca08 (scenarios/ca08_after_the_click)

One beat: `say_it` (after "play", role `practice`, so the default tag for practice applies). The task `say_it_to_anjali` is required, so it never shows in an ending warning.

1. Spawn. Aim "See the first hour" shows both tasks (watch_first_hour, "Say it to Anjali Rao"), active.
2. Beat card (after the first-hour stage "play" completes). Expect heading "Say it out loud", Go "Go to Anjali", Skip "Skip this part", time "About 1 minute", and the practice tag.
3. Game A, Skip. Expect `kit_ca08_reported` true and `kit_ca08_said` false; task "Say it to Anjali Rao" shows skipped (a gap, not a tick). The kiosk moves on to the Ayaan stage with no warning.
4. Game B, Go. Expect Anjali's rehearsal chat to open (person-chat, knot `rehearsal`) and the kiosk to show the waiting card if reopened; its Back label reads "I'm done with Anjali" and the waiting text names it. Complete the rehearsal to the end (the ink sets `kit_ca08_said`, then `kit_ca08_reported`). Expect the task to show completed. Check the globals log shows said before reported.
5. Game C (optional), Go then leave: close Anjali's chat without finishing, reopen the kiosk, press "I'm done with Anjali" (Back). Expect the task skipped (reported written alone).

Flag anything where a task stays open or active after the beat is settled.
