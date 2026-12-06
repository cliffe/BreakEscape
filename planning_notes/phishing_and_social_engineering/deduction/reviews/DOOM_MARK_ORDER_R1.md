# DOOM_MARK_ORDER_R1: review of 6dab03078 (mark toast queues as info behind a held cause toast)

Scope: `public/break_escape/js/systems/doom-bar.js` (`flushRises` return value, `markToast(m, type)`, `markType` in `applyAnswer`) and the test `H-m7: with a chat open the mark queues as info behind the cause` in `test/js/doom-bar.test.mjs`. Read-only review; no live games, no edits. Read against `notifications.js` and `utils/overlay-open.js`.

Proof run (Node 22, `bin/test-js`): doom-bar PASS, doom-bar-ui PASS, doom-model PASS, lodge-tide-sim PASS, player-idle PASS.

## Verdict

**Accept with one follow-up (non-blocking for the SC7 chat case, but the fix is not complete).** The change fixes the observed case (a conversation open when the verdict answer lands) and cannot lose the mark. Its trigger condition, though, is the wrong predicate: it asks "is the player busy" where the hold asks "is a panel open". The two sets differ both ways. One case still shows the mark first (workstation popup), and another downgrades the mark's style for nothing (fight and other busy states with no panel). Both are small and are fixed by one change in the same lines (see Recommendation).

## Findings

### 1. Does the mark still always show? Yes.
- `info` is held in `heldNotifications` (notifications.js `showNotification`) and released by `releaseHeldNotifications` when `anyPanelOpen() || panelExpected()` is false. It is never dropped there: no cap, no timeout, no drop of non-`low` toasts (`pickLowPriorityDrops` only takes `low: true`). The same-message duplicate check cannot match the mark (its title and text differ from the cause).
- The mark is pushed in order after the cause (the cause is flushed first, H-m7), so release order is cause, then mark.
- `announced.add(id)` is set before the toast, and `doom_threshold` / `doom_threshold:<id>` still emit immediately, so triggers and the bar state do not depend on the toast. A mark whose toast is held at a page reload is lost, but so is the cause beside it, and the old code lost nothing only because the warning showed at once. That is a small new exposure (held queue is in memory only). The mark is still visible on the bar and as an `announced` mark afterwards. Acceptable.

### 2. Held for a long time behind a long chat? Yes, by design, and mostly fine.
- The hold lasts as long as the chat. Before, the mark showed over the chat at once; now it appears when the chat closes, about 0.3 s later (poll `HOLD_POLL_MS`). The doom bar itself updates at once (`refreshShown`), so the player still sees the level move; only the toast text waits.
- This is what the existing rule for `info` toasts already says (a toast must not sit over a chat portrait), and the cause toast is held anyway. Showing a "mark passed" with no cause while the cause waits is the bug being fixed. On stakes: a warning landing mid-conversation is the stronger beat; a mark that arrives on chat close, right after "Tide rises", reads as a consequence of the chat. I judge that acceptable, but it is a real trade and the user may prefer the old immediate shock for the bell marks.
- After a long chat, several held toasts (tasks, aims, the cause, the mark) release together. The mark is last in arrival order and `info` has no priority over them, so it can sit behind the pile-up queue (`MAX_WAITING_TOASTS` 4 backlog dwell). It is not dropped. A warning would get the lane priority and `dropWaitingWarnings`; an info mark loses both.

### 3. confirm_actions and the rite offer (5025f36e2): not affected.
`runEffects` is independent of the toast path. Its `idleWait` needs `idleMs` of continuous idle after the chat closes, and the held toasts release 0.3 s after close, so the cause and mark toasts appear before the offer, which is a better order than before. `playerIdle` is shared (same definition at doom-bar.js 192), so the two stay consistent. No change to waiting tokens or the `ran` marks.

### 4. Toast styling: a real cost, and avoidable.
`.notification.warning` has an orange border (`#f39c12`); `info` does not. The mark is the stakes line ("The tide has passed X"), so the downgrade is visible. Also `warning` gets lane priority and drop-waiting-warnings treatment in notifications.js; `info` gets neither. The cheapest way to keep the order and the style is to let the toast layer queue a warning behind an already-held toast (an option on `showNotification`, or a rule in `shouldHoldNotification`: hold a warning while an earlier toast from the same source is held). The change here trades style for order, which is a defensible stopgap.

### 5. Predicate mismatch (the main issue).
The hold applies when `fullScreenPanelOpen()` (a minigame not `_ending`, or the CyberChef/lab-sheet popups), `modalDialogOpen()` (`.game-confirm-overlay`) or `panelExpected()`. `playerIdle()` is `playerBusy({minigame, confirms, fights})`, which also counts the bond visualiser, the ending check, delayed NPC mappings, a knocked-out player, `gameConfirmOpen`, and a first-punch fight, and does not count the workstation popups. So:
- **Workstation popup open (CyberChef, lab sheet), no minigame:** the cause is held (popup counts as a panel), `playerIdle()` is true, the mark stays `warning` and shows first. The original order bug survives here. Also for `panelExpected()` (the 500 ms window before an auto-opening container).
- **Fight, delayed mappings, knocked out, bond visualiser, ending check, with no panel open:** nothing is held, the cause shows at once, and the mark needlessly shows as `info`. Order is right either way; only the style is lost.
- **`_ending` minigame:** `playerBusy` is true, the hold is not; same as above (harmless).
Fix: derive `markType` from the hold itself, for example export a `toastsAreHeld()` (`anyPanelOpen() || panelExpected()`) from notifications.js, or have `gameAlert` report whether the cause was held, and use `info` only then.

### 6. Lodge (L6 / L7): no new risk found.
`lodge-tide-sim` passes (it does not touch the toast path). The lodge marks use the same `applyAnswer` path; L6's bells mark carries a `confirm_action` effect (finding 3, unaffected). L7 marks that arrive in the same answer as a rise in a chat get the new ordering; marks with no rise in the answer (`causeToasted` false) stay `warning` as before. Not exercised live (none allowed).

### 7. Is the test meaningful? Partly.
- It does fail without the change (`alerts[1].type` would be `warning`), so it pins the new behaviour.
- But `alerts` is a stub of `gameAlert`: it records the type passed, not the order they render. It proves "the mark is sent as info", not "the mark renders after the cause". The real ordering lives in `notifications.js`; no test here uses the real hold queue with both toasts. A test against `showNotification` with an open `currentMinigame` (render order of cause then mark in `__toastLog` order) would be the meaningful one.
- The negative half changes two things at once: the second answer has no cause toast and the minigame is closed, so it does not show that either condition alone keeps `warning`. Missing cases: cause toast with an idle player (warning), no cause toast with a busy player (warning), and the workstation-popup case from finding 5.

## Recommendation
1. Keep the commit (it fixes the SC7 C4 failure and loses nothing).
2. Follow-up in `doom-bar.js` plus `notifications.js` (owner of each): choose `info` from the hold predicate (finding 5) rather than `playerIdle()`, and preferably keep the warning style while queueing (finding 4).
3. Tests: add an idle-player-with-cause case, a busy-player-no-cause case, a popup case, and one against the real `showNotification` for render order.
4. User decision: whether the mark may wait for a long chat to close (finding 2). If the shock of an immediate mark matters more than reading order, the alternative is to also show the cause at once (a warning-styled rise), not to hold the mark.

## Follow-up fix (hold-aware mark)

Both problems are fixed in the toast layer rather than in the mark's own type.
- `notifications.js`: `showNotification` takes `options.after = 'held'`. A warning (or error) with it joins the same hold queue as the held toasts when `toastsAreHeld()` is true (a panel open or expected, or the queue not yet empty), so it keeps its type, orange style and warning lane and renders right after its cause when the hold releases. With nothing held it shows at once, as any warning does. `toastsAreHeld()` and `shouldQueueBehindHeld()` are exported. A warning without the option still overtakes held toasts, as before.
- `doom-bar.js`: the `playerIdle()` downgrade is gone. The mark asks for `{ after: 'held' }` only when `flushRises()` has just toasted a cause; otherwise it is a plain warning. The predicate is now the hold itself, so the workstation popup case (finding 5) and `panelExpected()` are covered, and a fight with nothing held shows the mark at once as a warning.
- The mark is never lost: it sits in `heldNotifications` and is released by the same poll as the cause, in arrival order, behind it. The mark can still wait for a long chat to close (finding 2, a user decision), but now as a warning.
- Tests: `doom-bar.test.mjs` H-m7 cases (fight with nothing held and a cause, idle player with a cause, chat open with a cause, busy player with no cause) check type `warning` and the `after` option; `toast-hold-over-panels.test.mjs` has three tests on the real `showNotification` hold queue: minigame open (cause then mark render order, mark still `warning`), workstation popup open, and nothing held (shown at once, plain warning not held).
