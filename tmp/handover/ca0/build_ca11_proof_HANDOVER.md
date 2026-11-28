# ca11 sign-off gate live proof: handover (28 Nov)
Script fixes so far (committed): debrief closes the Episode finished panel (Close click), T stops before Finish and closes the kiosk, per-talk interact/UI state logged.
Results so far:
- F (14192, 14236, 14241 runs): F4 PASS (waiting line, no outcome, after Look up), F5 beat done, F6 PASS (still waits after beat, before debrief). F9/F10 FAIL as empty talk: the Episode finished panel stayed up (script bug, fixed twice) - latest F run 14253 log scratchpad/pF5.log out/r4b_ca11_F4 shows interact/UI state.
- T (14193 run, old script): T6 PASS sign-off after debrief (once, with "doesn't close it" lesson), but T3 premise invalid (script clicked Finish). T rerun on 14248 queued: scratchpad/pT2.log out/r4b_ca11_T2.
Logs: /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/{pF2,pF3,pF4,pF5,pT1,pT2}.log
Queue: flock on scratchpad/ca0_browser.lock. No engine/ink bug found yet.
