# Toast replay, review round 2 (delta 1cf97e861b..f05e837342, merge 7339aa49e5)

Verdict: CLEAN for blockers and majors. 0 B, 0 M, 1 m, 1 nit.

## 1. New test and the live order
- `node test/js/toast-replay-slow-container.test.mjs` from the worktree: 6/6 pass (plain node works).
- liveRun follows the live order: key screen open, starter's expectContainerAfterUnlock returns false (stripped contents, asserted), toast raised, screen closes, 100 ms + rtt, contents land, real unlockTarget, container opens at +500 ms, close. Real unlockTarget, notifications.js, MinigameFramework and dispense-on-unlock.js are loaded. Rtt 50/100/200 all give one toast.
- Old behaviour: test 2 deletes window.expectPanelWithin and needs a run with 2 toasts, so it does show the original bug.
- Delta check: I ran the same test against the previous unlock-system.js (1cf97e861b, scratchpad copy). Test 6 fails there (the empty-contents case asked for the 4 s hold), so the m3 behaviour is covered. Test 5 still passes on the old code (see m1).

## 2. containerPanelWillOpen (unlock-system.js:1948-1954)
Compared with handleContainerInteraction (interactions.js:2445) and startContainerMinigame, which has no early returns before MinigameFramework.startMinigame.
- dispenses === true: skip is right while the dispense works (dispense-on-unlock.js returns 'dispensed', no panel).
- contents []: handleContainerInteraction only alerts "is empty". Right. The caller's `if (lockable.scenarioData.contents)` is truthy for [], so the branch is reached and the skip matters.
- Missing handleContainerInteraction or startContainerMinigame: matches the openScreen guard and the "not available" path. Right.
- Knocked out: minigame-manager.js:51 refuses to start. Right; a KO inside the 500 ms is documented in the comment.
- A panel that will open is never skipped: any truthy non-empty contents, not dispensing, functions present, not KO returns true. No path re-creates the double toast except the dispense fallback below.

## 3. Comment truth
True. game.rb:9106-9108 deletes `contents` and sets hasContents when `obj['locked']` (or a closed step gate). The starter's expectContainerAfterUnlock (notifications.js:103-108) returns false without contents, as the test asserts.

## 4. m2 wording (scenarios/test_toast_replay)
Accurate. FEEDBACK_MAX_HELD_MS = 15000 (notifications.js:221), kind 'feedback' toasts held longer are dropped at release (:427). The brief and mission.json say zero after a long visit is expected, never twice.

## 5. Regressions
Ran one at a time with nice: toast-once-before-container 8/8, lockpick-close-toast 7/7, container-note-toast 23/23, note-toast-once 8/8, lock-step-unlock-system 10/10, lock-step-late-success 17/17, lock-step-no-early-success 14/14, unlock-method-payload 4/4, fingerprint-reader 8/8, biometric-sample-unlock-post 11/11, warded-lock-client 11/11, dispense-on-unlock 17/17. No failures.

## 6. Merge with main
`git diff f05e837342 7339aa49e5 -- systems/`: unlock-system.js gains two `routeInfoBind` lines in openLoginSignIn / openRemoteSignInScreen. notifications.js is unchanged. Nothing touches the changed code.

## Findings
- m1, test/js/toast-replay-slow-container.test.mjs "already emptied container" test: it raises the toast before unlockTarget, so it is drawn at once whether or not the hold is set. It passes on the pre-delta code. Scenario: someone reverts containerPanelWillOpen's empty-contents rule; only the next test (noPanelRun) catches it. Fix: either delete this test as redundant, or raise the toast under the starter expectation as the live path does, so a wrong 4 s hold delays it. Low value, noPanelRun already guards the logic.
- nit, unlock-system.js:1944-1946 (not a regression, same as before): a dispensing container whose hand-over fails falls back to the container screen with no hold, so the double toast can in principle return on that rare fallback. Accepted trade-off; no action needed.
