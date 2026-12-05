# CA lost-bark fix, Brightwell (ca07, ca13)

Branch fix/ca-lostbark-brightwell (worktree .claude/worktrees/b-ca-lb-bw), merged fix/ca-r5-c11 first for `followThroughNoDone`.

## Change
Kit source brightwell_foods.json: the follow-through bark row and its paired `moved` row drop `&& !globalVars.kit_caXX_done` and end with a live-choice guard:
- ca07: `... globalVars.kit_ca07_out === true && globalVars.kit_ca07_call_choice !== 'ringback'` (host Agnieszka bark "Ravinder's rung me too, Graham. ..." plus moved row)
- ca13: `... globalVars.kit_ca13_out === true && globalVars.kit_ca13_send_choice !== 'ring'` (Agnieszka bark "Graham, that supplier's replied already, ..." plus moved row)
onceOnly and delayMs 8000 unchanged. Regenerated with apply_training_room.py --kit; only ca07 and ca13 shells and their ledgers changed; defend twins unchanged. No spoken line changed.
Test: `followThroughNoDone: true` set on ca07 and ca13 in the W56 table of test/js/social-awareness-office-kit.test.mjs, so the existing flagged-pair assertions check the live-choice guard.

## Live proof (keyless :3482, fresh games, driver lb-proof.mjs, 20 fps throttle, BE_SPRITE female_office_worker_v2)
Real path: kit_defend_done seeded, kiosk stage seeded to debrief, step-away button, walk to Graham, open chat.
| Episode | Mode | Game | Result |
|---|---|---|---|
| ca07 | good (correct answer at once) | 16885 | PASS: no bark, moved false, done true |
| ca07 | badlinger (bad answer, reply held 16 s) | 16886 | PASS: bark played, moved true |
| ca07 | flipbad (chat held to backstop flip at 165 s, then bad answer) | 16890 | PASS: bark 3 s after close, moved true |
| ca07 | flipgood (held to flip, then correct answer) | 16904 | PASS: no bark, moved false |
| ca13 | good | 16957 | PASS: no bark |
| ca13 | badlinger | 16948 | PASS: bark played, moved true |
| ca13 | flipbad | 16951 | PASS: bark 5 s after close, moved true |
| ca13 | flipgood | 16962 | PASS: no bark, moved false |
Notes: the choice scripts end with #exit_conversation, so the chat closes itself after the reply line and "badlinger" is not a true hold; the true hold is the flip modes (choices on screen past the 145 s done backstop, the backstop flips the choice to silent, the 8 s rows are held until close). An earlier ca13 run reported FAIL because the bubble text wraps with newlines and my regex missed it; the driver now matches `supplier.s\s+replied` and the ca13 runs above are the re-runs (games 16914, 16916, 16912, 16929, 16944 were the pre-fix-regex runs and are discarded). No pre-fix baseline run on main was taken.
Server stopped by PID. Logs and screenshots: this folder (*-log.json, *.png).
