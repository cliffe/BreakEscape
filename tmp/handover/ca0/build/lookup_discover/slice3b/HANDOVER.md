# Slice 3b proof: handover

Done: ca08 steps 1-5 proved live (PROOF.md, "Resumed run"); ca16 step 4 (Go at Ross, waiting card, Back label, skip when nothing cleared) proved; ca16 Skip path through to the inbox review. Server :3467 stopped (pid 630537 killed). No code bugs found, no code changed.

Open:
1. ca16 3c: ending warning over the kiosk and the conclusion text "That's this episode finished. The debrief goes through each choice and message." Quickest route: new game seeded `done [brief,mistake,flip,play]` plus defend_complete (flags as STEP_AWAY_FLAGS in tools/video/takes/ca16/_ca16.mjs), Skip at the corner card, then at "Before the debrief" press "Straight to the debrief". Or finish the inbox in game flow: after "6 of 6 sorted" look for the Review/Result controls (screenshot proof/ca16D13_concl.png).
2. Optional ca16 5 (Go at corner).
3. Step 3 of the brief: git merge main, validator --strict-social on ca08/ca16 (commit own graphs), bin/test-js, full rails test, check_mapping_index_drift, test_proof5.py, ink routes for ca08 (anjali_rao.ink changed), rubocop. NOT STARTED.
4. Close the server (pid in r8work/ca0_slice3b2_server.pid, already stopped).

Driver: scratchpad r8work/drive2.mjs (usage: node drive2.mjs <worktree> <url> <outdir> <label> '<steps json>'; steps click, shot, log, eval, kiosk, key, chat, auto). Wrap in flock r8work/ca0_browser_f.lock. BE_SPRITE=female_office_worker_v2 for new-game.sh. Start server: BREAK_ESCAPE_STANDALONE=true BUNDLE_PATH=<main>/vendor/bundle RBENV_VERSION=$(cat .ruby-version) env -u GEMINI_API_KEY bin/rails s -b 127.0.0.1 -p 3467.

## CA0 proof agent, 4 Dec (3c and stop)
- 3c done, see PROOF.md "3c". Verdict partial: "See result" and the ending warning reached; the conclusion text was not seen after "End the mission now".
- Not started: step 2 (merge main), step 3 (validator --strict-social, bin/test-js, full rails test, drift check, test_proof5.py, ca08 ink routes, rubocop). Head for the next run: 8839c83c84 (3c commit), not merged to main.
- Server :3467 stopped (pid 1430222, my own). Browser slot f released after each run (driver closes browser).
- Games: 15956, 15968, 15971, 15978, 15993, 15996, 16000, 16003 (keyless, seeded, no row edits).
