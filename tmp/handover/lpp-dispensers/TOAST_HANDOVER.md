# Toast timing fix: handover (2026-12-04)

Worktree `.claude/worktrees/b-toast-timing`, branch `fix/lpp-toast-timing` (off main 40df207b43). No code changed yet, no commits. Server on :3070 stopped (port free). Investigation game: 16286 (lab_physical_pentest, kit picked: QR card, hi-vis; locker clicked).

## Root causes found

### Problem 2 (held/late kit and locker toasts): it is NOT the dialog hold
- Reproduced live on 16286: a pickup toast held under the hi-vis `gameConfirm` shows within ~0.2 s of "Leave it off"; the locker hint shows at once. The hold release (notifications.js `releaseHeldNotifications`, 300 ms poll + `PANEL_SETTLE_MS`) works.
- The blind log (`.claude/worktrees/b-lpp-blind2/tools/playtest/lpp-blind2-session.jsonl`, lines 103-186) shows the real cause. The harness's `toasts` timestamps (`at`) are when each toast was rendered: pickups and the locker hint rendered 5-8 s after the action (locker interact 08:32:02.7 -> shown 08:32:10.8; second click 08:32:10.8 -> shown 08:32:18.0). They sat in the **waiting line** (`waitingToasts`, `MAX_SHOWN_TOASTS`, `addWaiting` in notifications.js ~line 1030) behind a backlog of "Task Complete", "Objective Complete", and five or six "Mission Updated: New Objective" toasts raised by collect_kit. Each waits for a shown one to expire.
- So the fix belongs in the waiting line: feedback on something the player just did (pickup "Picked up X" from inventory.js `pickupToast`, an object's `hint` interaction message) should not queue behind aim/objective announcements. Options: pass `{ immediate: true }` (already exists: skips the waiting line, `makeRoomForImmediate`) from the pickup toast and the hint interaction; or let waiting toasts of the same priority be ordered so player-action feedback jumps ahead. Check `dwellForBacklog` too. Find where object `hint` interactions call gameAlert (interactions.js, grep `'hint'`).

### Problem 1 (RFID cloner Save from Len's chat)
- rfid-minigame.js `handleSaveCard` (~line 585): after 1.5 s it calls `complete(true)` then `gameAlert(..., 'success', 'Card copied', 4000, { immediate: true })`. `complete` -> `returnToConversationAfterRFID` reopens the person-chat (pendingConversationReturn set by chat-helpers.js `clone_keycard`, ~line 469). `showNotification` holds every info/success toast while a panel is open (`shouldHoldNotification`); `immediate` only skips the waiting line, not the hold. So "Card copied" waits until the chat closes.
- The reopened chat lands on Len's hub, where `len.ink` offers "Stand close and chat again..." (`cloner_held and looked`), which reruns `# clone_keycard`. Nothing tells the ink the card was saved.
- Proposed fix (not started):
  1. Engine: let an `immediate` success toast raised right as a minigame hands back to a chat show over the chat (e.g. a `overChat`/`immediate` exemption in `showNotification`, like `showsOverEpisode`), or raise it before `complete()` while the reader closes, with `clearExpectedPanel`. Keep the hold for everything else. Unit test in test/js/ (pattern: existing notifications tests; grep `shouldHoldNotification` in test/js).
  2. Scenario: add a `card_cloned` mapping with `data.cardName === "Records access badge"` setting a global (e.g. `records_badge_cloned`), declare it in scenario globals, and in `len.ink` gate the "chat again" option on `not records_badge_cloned` (VAR synced by name). Recompile len.json. No new spoken lines. Check other clone_keycard inks (list below) are unaffected since the change is scenario-local.

## Held-toast reliance still to check (none checked yet)
- `window.pendingContainerReturn` / `returnToContainerAfterNotes` "Added to your notes" announce once (interactions.js, T565 8a2b6636a9).
- Barks held while a chat is open (npc-barks.js, bark-lifetime.js, `phoneThreadOpenFor`), `showsOverEpisode` (episode kiosk), `expectContainerAfterUnlock`, `after: 'held'` doom marks (doom-bar.js).
- clone_keycard users: demo_access_tour lorna, m03 victoria/ffion, m04 robert_vance/operative_relay, m05 owen, m06 irina, m07 ray_hollis, m08 netherton, m09 noor/sorensen, m10 gary/imran, test_access_doors gary/dana, test_gate_tailgate worker, test_ops_logs dana, test_clone_left_card guard, showcase_deduction_kit sc5_guard.

## Still to do
Implement both fixes, node tests under test/js/, commit with explicit paths, `bin/test-js` + relevant Rails tests, live proof on :3070 only (cloner Save toast + clean chat; kit pickup and locker toasts prompt; container-note announce once), screenshots, report.

## Update 2026-12-04 (second agent): code DONE, live proof + suites NOT done
Commits on fix/lpp-toast-timing: a788d5631a (engine + test), a follow-up test fix, 5cebd3fe0d (len.ink/json, route r13).
- notifications.js: showsOverChat (options.overChat), holdRecentNotifications skips overChat toasts, IMMEDIATE_STACK_CAP (4) + pickImmediateOverflow in makeRoomForImmediate (immediate only).
- inventory.js announcePickup and apply-actions.js hint (source object_interact only) raise {immediate:true}; rfid-minigame.js Card copied {immediate, overChat}.
- Scenario: NO new mapping. Len's existing card_cloned (Records access badge) mapping already sets records_clone_held; len.ink now declares VAR records_clone_held and gates "Stand close and chat again" on `not records_clone_held`. check_mapping_index_drift: 0 failures. Validator 0 errors. Ops fixture lab_physical_pentest 17 pass, no re-record, graph unchanged.
- Tests: test/js/toast-action-feedback.test.mjs (7 pass). lab routes r1-r13 all met (r13 new, route.js got len talk key).
- TODO: bin/test-js full run (one started before the ink commit, output not confirmed; rerun, it takes >2 min so use run_in_background), Rails tests touching nothing changed (no Ruby edits), live proof on :3070 (a cloner Save toast + no loop option; b kit pickup toasts <1 s with aim/task toasts up; c container note announces once), screenshots.
- Reliance grep still to list: npc-barks/bark-lifetime hold, showsOverEpisode, expectContainerAfterUnlock, doom-bar after:'held', clone_keycard users (overChat only affects the cloner toast and only with pendingConversationReturn or an open chat). "Added to your notes" uses announceNoteAdded, untouched.

## Update 2026-12-04 (third agent): merged main, audit and live proof done
- main merged (0daf547da9, clean). Routes r1-r13 met, mapping drift 0.
- Reliance audit: only three callers raise `immediate` in the engine (inventory announcePickup, apply-actions hint with source object_interact, rfid Card copied). Immediate toasts are still held while a panel is open (hold path unchanged), so toasts under an open chat and after dialogue end behave as before; only the waiting line is skipped. `overChat` is raised by the cloner alone.
- Live proof on :3070 (game 16309, keyless): pickups 0.4-1.0 s with the task toast up; "Card copied" over Len's open chat 1.57 s after Save (1.5 s is the reader's own delay); records_clone_held true, chat-again option gone. Screenshots and proof.mjs in tmp/handover/lpp-dispensers/toast_proof/. Server stopped.
