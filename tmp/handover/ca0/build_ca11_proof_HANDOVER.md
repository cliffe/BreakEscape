# ca11 sign-off gate live proof: handover (28 Nov, final)
Scratchpad logs: /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/pF2..pF6.log, pT1..pT4.log. Runs go through flock on scratchpad/ca0_browser.lock.
## Proven (live, real path)
- F (full): F4 after Look up and F6 after beat, before debrief: Tomasz says only "Your place at the kiosk is saved. Go back when you're ready, and we'll talk after.", no outcome or lesson. Passed on 14192, 14236, 14241, 14253, 14275.
- T (twin): T6 on 14248, 14255, 14276: before Finish he says only "There's a little left at the kiosk. Finish that first, then come and find me." (gate holds).
- T old run 14193: after debrief Finish, sign-off exactly once ("...Payroll undid the bank change before Friday and the six people were told." then "'He's deleted it' doesn't close it.").
## Not proven
- F9/F10/F11 (sign-off after debrief, retalk, reload) and T3 (talk right after the inbox): interact returns false because the blocking overlay #scenario-success-screen ("MISDIRECTED DATA: FINISHED" / "DESK INBOX DONE", buttons #success-screen-return, #success-screen-close) is still up even after dismissUi() clicks #success-screen-close (commit 64f924bcf, run 14275/14276). Next: log whether the click happens and whether the overlay re-appears at once (it may be re-shown by the finished state), try window.__test.dismissBlockingUi with index 1 or a real page.click, and wait for it to vanish before talking. In T, the debrief never reaches Finish because the same overlay blocks the kiosk reopen; so T needs the overlay closed first.
- Possible real UX/engine point to report to CA0 if the overlay re-shows after Close: the success screen blocks talking to NPCs after the episode finishes (a player closing it should be able to talk to Tomasz).
## Commits (branch video/ca-trailers-15-01)
036dc56a0, d61bf8ebc, 85bc3079b, 9ffe6a225, 8d73885a9, 64f924bcf. No engine/ink change, no new test.
