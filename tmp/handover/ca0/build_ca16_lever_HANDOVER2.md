# build_ca16_lever handover 2 (at ~150k context, 27 Nov)

## Committed (branch video/ca-trailers-15-01)
- 9959faa90 shell + Anjali ink regenerated for twin (waiting line now "That's the kiosk done. Have a look round the room, then come back to me." 14 words); e16/full_only.json label fixed.
- (next) ledger ca16_insider_risk_defend rebuilt.
- bcd362d8d test/js/social-awareness-office-kit.test.mjs updated for the ca16 twin being a lever (90/90 pass).
- (next) test/js/ca16-twin-anjali-signoff-ink.test.mjs (5 pass).
- Proof script tools/playtest/ca0_proofs/ca16-twin-lever-proof.mjs (committed with this note).

## Findings
- "Tuesday evening" vs "19:42": repo is newer (04ff15447, 27 Nov, "the inbox shows no day"); fragment e16/full_only.json was stale; fixed fragment to "The message came in the evening, at 19:42"; generator output now matches repo.
- Kit tests: 192 OK (test_kit_ledger, test_office_kit, test_office_kit_caught_verdicts). JS office-kit suite had 6 NEW failures caused by the twin lever (baseline 384996cee: 90/90); all fixed in the test (twin row, PC home, _react knot, host-ink-untouched, ca16 recap guard with kit_quiet, 3 panel entries).
- Parity E3/E11/E16 fail identically at 384996cee (pre-existing; E16 diff is full erb description "then take the seat of whoever sent the offer" vs fragment). Not touched.
- check_mapping_index_drift main: 0 failures. validator 0 errors both ca16; dialoguelint clean. Engine tests from ef1d214ac: beats 37, reread 8, step-away 57, validator-awareness 78, holds-beats 16 all pass.
- Baseline worktree tmp/base384 still exists: move to tmp/delete/ and `git worktree prune`.

## Live proof state (keyless :3456)
- Twin flow: kiosk -> triage -> gate panel (buttons: X, Look up, Carry on) -> Look up sets kit_ca16_out -> Niamh comes (there) -> ask -> answer -> done. PASS for lend through done. Anjali while ask open says waiting line (correct, held).
- The step-away beat is NOT resumeOnDone: after done the learner reopens the kiosk to get the debrief; quiet clears there (quietAfter false). Debrief ends with a "LEAVER WEEK DONE" popup (Return to missions / Close) that blocks the room: the script's Close click kept failing (last fix: locator 'button:visible' hasText /^Close$/, untested). Anjali sign-off for lend not yet verified live (step 5 empty because popup open).
- Run: /tmp/claude-1000/runproof.sh <route> <gid> then waitproof.sh (scratch scripts; env ROUTE=lend|desk|silent|reload|x|carry, FULL=1 for the full game). Fresh twin game 14142 unused; make more via tools/playtest/new-game.sh ca16_insider_risk_defend (and ca16_insider_risk for FULL).
- Reload route now uses page.reload() (coordinator: browser.close relaunch was a proof artefact for the lost kit_ca16_host_said; don't touch npc-conversation-state.js).
- Still to do: desk, silent, reload-while-held, X, Carry on routes on twin; FULL=1 X on gate panel (does kiosk close, does Anjali stay held). Screenshots go to tools/playtest/ca0_proofs/out/ca16twin/ (existing lend_*.png).

## Spoken lines
- NEW/changed twin Anjali (voice scenarios/ca16_insider_risk_defend): lend line "Lending a login feels kind, but then an audit shows your name on things you never touched, and there's no untangling it." (also gated sign-off recap variants reusing existing full lines); waiting line "That's the kiosk done. Have a look round the room, then come back to me."
- Tomasz sign-off line (ca11_misdirected_data), from commit 817217ea1.
- Niamh ask in the twin reuses the full's voiced bark/ink; conceptPanels are on-screen text only.
