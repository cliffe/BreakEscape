# ca11/ca16 r4b live proofs: handover (28 Nov)

Games: ca16 full 14190, ca16 twin 14191, ca11 full 14192, ca11 twin 14193 (all fresh, keyless :3456).

## Done
1. ca16-full-x-proof (14190): 0 FAIL, 6 PASS incl. 2a waiting line (sawWait true, sawOld false). Log /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/run1.log, shots tools/playtest/ca0_proofs/out/r4b_ca16_full.
2. ca16-twin-lever-proof ROUTE=desk (14191): 0 FAIL; debrief via=resumed; step 5 sign-off; step 6 re-talk "That's us done. Any time something gives you pause, bring it to me." twice. Log /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/r4b_run2.log, out/r4b_ca16_twin.
3. ca11-signoff-gate-proof.mjs fixed and committed (2 commits): G() now exposes __stage/__done/__debriefSeen from the state object (old regex on a 160-char truncation could never match); debrief() clicks Finish then closes; openKiosk dismisses blocking UI; click timeouts save a shot and state.

## Not yet run (machine busy with other sessions' ca07/ca03/video runs)
Waiters are queued (auto-start when no other node run in ca0_proofs/tools/video and load < 24):
- F: /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/r4b_chain3.sh -> log /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/r4b_run3F.log, out/r4b_ca11_F (game 14192)
- T: /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/r4b_chain4.sh (after F) -> log /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/r4b_run3T.log, out/r4b_ca11_T (game 14193)
Results: grep -E "^(F|T)[0-9a-z-]+ " the logs, and F_result.json / T_result.json in the out dirs. Script untested live beyond the first click, so expect further script fixes.
Note: the first F attempt (stale) failed at '.epr-start' timeout, before the openKiosk blocking-UI fix.
