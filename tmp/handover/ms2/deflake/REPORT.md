# Deflake report: phone-call-log t7 and lab-ux-ui t26

Head: 06ee08a5f8 on fix/ci-deflake-phone-lab (from origin/main ce578fdc79). Commits: 8a8c11e067 (phone), f64ba051a4 (lab-ux-ui). No engine code changed.

## 1. phone-call-log t7 "withheld callers"
- Cause: test/js/phone-ring-harness.mjs makeWorld restarted its fake-timer ids at 1 for every world (old `let seq = 0`, in fakeSet/fakeInterval). The t7 'decline' iteration leaves a voicemail run pending (npc-manager.js ~779-815: `run` awaits a dynamic import, then `finally` calls releaseVoicemail, which calls syncSave and so win.clearTimeout(syncTimer)). The import settles on the real event loop, after world 1 is restored. If it lands inside world 2 (the 'answer' iteration), world 1's id N is cleared on world 2's clock, which removes world 2's timer N: the 500 ms finishOpen connect timer. The call never opens, currentMinigame is null, and endCall (harness:136, test:115) throws TypeError in Object.assign(null).
- Evidence: a debug copy printed ringer state "connected", started 0, 2 timers left, clock 2100 against a click at 1300. finishOpen had been set (due 1800), was never cleared through win and never fired. The log also showed "[NPCManager] voicemail failed ... phone-chat-conversation.js" (an unrelated copy-list gap in the harness, left alone: fixing it would make the voicemail really run).
- Fix: (a) harness: one module-level `timerSeq` so ids are unique across worlds; (b) harness: new `w.settleVoicemails()` awaits `nm._voicemailRuns`; (c) t7 awaits it before `w.restore()`.
- Reproduction: not on an idle 32-core box (0/30). Pinned to one core with 4 busy loops (taskset -c 5 + node -e 'for(;;){}' x4) the file failed 1 in 20 with the CI stack. A debug copy of t7 hit the null-minigame state 8 times in 60 runs under the same load.
- Loop counts (30 runs, 4 busy loops): before 30/30 unpinned, 19/20 pinned. After (pinned, 4 loops) 40/40 and 30/30.

## 2. lab-ux-ui t26 "pick-up-then-open"
- Cause: test/js/lab-ux-ui.test.mjs had the `await import(notifications.js)` at about line 631, in the middle of the file. node:test starts the registered tests while a later top-level await is pending. notifications.js sets `window.expectPanelWithin = expectPanelWithin` when evaluated (public/break_escape/js/systems/notifications.js:152). t26 (line 608) stubs that function and checks it is called before addToInventory. If the import completes during t26's `await settle()`, the real function overwrites the stub and the mail_terminal iteration records no 'expect' (line 621 fails with "[["addToInventory"]]"), the CI message.
- Evidence: a timing copy showed t26 starting at +139 ms with the notif import beginning at +127 ms and the module ending at +145 ms. That is the race window.
- Fix: moved the notifications.js copy and import to just after the interactions.js import, before any test that calls into interactions.js, so the overwrite always happens first.
- Reproduction (injected delay, deterministic): a copy of the old file with a 150 ms sleep after iteration 1's settle (a slow runner) failed 3/3 with the exact CI message. The same sleep in the fixed file passed 3/3. Not reproduced by load alone (0/30 unpinned, 0/20 pinned, a partial 80-run hunt found nothing).
- Loop counts: before 30/30 and 20/20 (no natural repro), after 30/30 (pinned, 4 loops).

## Gates
- node --test phone-call-log + lab-ux-ui: pass 50, fail 0.
- bin/test-js: "Files: 1956 passed, 0 failed, 1956 total".

## Notes
- Scratch debug copies moved to tmp/delete/deflake (main tree) and tmp/delete/. Busy loops were killed by PID.
- Not pushed.
