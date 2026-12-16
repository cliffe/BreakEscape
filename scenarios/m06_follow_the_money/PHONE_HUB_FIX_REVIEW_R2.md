# Phone hub fix review R2 (delta 3be11cf69b..HEAD)

Findings are appended per check below.

## Check log

### C1. Snapshot timing and Escape cache (read so far)
- recordChoiceGlobals runs in continue() before tags (conversation.js:488-490), after restoreState it is nulled (706) and every open path then re-records (reopenWithCurrentGlobals 859, goToEntryKnot+continue, settleOnSeenLines 1723). B1 path is addressed: prior values come from the snapshot, not the story. Event dispatcher passes (data, eventName) to wildcard listeners (npc-events.js:55-58), so the name fallback works.
- Escape: _escapeActionFor caches per KeyboardEvent in a WeakMap; both listener orders give the same action (phone-chat-minigame.js:405-420). Forced call: no base handler is registered (base-minigame.js:329) and handleKeyPress gets 'none'. Ringer call: base handler is removed by _dropBaseEscOnRingerCall.

Tests run (TMPDIR in scratchpad): `node --test test/js/phone-chat-live-global-refresh.test.mjs test/js/phone-chat-escape-back.test.mjs`: 34/34 pass.

## Result

Counts: **B 0, M 0, m 6.** R1's B1, M1, M2 and m1 to m4 are fixed in the cases the m06 hub meets. Findings are all minor.

### (a) R1 items
- B1 fixed. Staleness is judged by `_choiceGlobals` (conversation.js:1089-1117) against `gameState`, so the writeGlobal-first ordering no longer hides the change. Test 11 drives the real `writeGlobal`.
- M1 fixed for busy states (minigame.js:1426-1439, 1480-1495, `_chooseOnce` flush). One leak, see m1 below.
- M2 fixed by declining: no home-knot fallback, no read-out replay, the entry must reproduce the drawn menu, no new output or tag, no VAR change, same knot; visit counts, turn indices and turnIdx put back (conversation.js:1203-1206). Cost: nested menus behind a gather, knot tops that count or print, and visit-count-gated menus are not refreshed live (the old behaviour, silently). The thread is also marked up to date, so nothing retries until the next choice.
- m1 fixed (cheap exit before any copy; undeclared names ignored) with one gap, m2 below. m2 (R1) mostly fixed: unchanged sets are not redrawn, "Keep going" survives by text. m3 doc fixed. m4 mostly closed; see (d).

### (b) New code
- Snapshot timing is right: `recordChoiceGlobals` runs in `continue()` at the step that comes to rest on choices, before the minigame's tag processing (which is where game-action tags and mappings run). `restoreState` nulls it and every open path re-records (reopenWithCurrentGlobals :859, goToEntryKnot then continue, settleOnSeenLines :1723).
- ink JSON keys `visitCounts`, `turnIndices`, `turnIdx` are top-level in StoryState, so the restore is on the right keys (test 11 asserts the visit counts are unchanged).
- Escape: the WeakMap decision is shared by both listeners, so either order gives one action. Forced call: no base handler registered. Ringer call: base handler dropped. Confirmed by running both orders in the test.

### (c) Other missions
No pattern found that redraws wrongly or loops. Every pattern that differs from the m06 hub (knot-top `~`, printed read-out, `{once}` text, visit-count gates, guard diverts, nested menus) lands on the decline path. The loop risk is the observer (detached throughout) and the re-record in `finally`, both fine.

## Findings

### m1. The 300 ms retry never stops once the thread is left
`phone-chat-minigame.js:1427` (first guard) with `:1438` and `:1493`. `refreshChoicesForGlobals` returns at `!this.isConversationActive || !this.conversation` before it can clear `_choiceRefreshPending`. Scenario: the player picks a hub choice whose tag sets `ready_to_extract` (pending set while `_handlingChoice`), presses Esc to go back to the list; `_chooseOnce`'s finally queues a refresh, it returns false at the first guard, pending stays true, and `_queueChoiceRefresh(300)` re-arms every 300 ms until the phone closes. Cheap per tick, but it is a timer that cannot end, and it fires on the next thread the player opens. Fix: in the first guard, set `_choiceRefreshPending = false` when `!this.conversation || !this.isConversationActive`; also cap retries (for example stop after about 20 s) so a menu that is never at rest cannot poll for ever.

### m2. `choiceGlobalsChanged` ignores `isGlobalVariable`, so an ink-owned VAR can look changed for ever
`phone-chat-conversation.js:1107-1118` compares every name present in both the snapshot and `gameState.globalVariables`. `syncGlobalVariablesToStory` skips names that are not scenario globals (npc-conversation-state.js:510-514: "an ink VAR that happens to share such a name is the ink's own"), so for such a name the sync never closes the gap and `changed` stays non-empty. Every later declared-global event then pays the full dry-run (3 `ToJson`, 2 runs) and a busy state re-arms the retry. Cost only, no wrong draw. Fix: skip names for which `window.npcConversationStateManager?.isGlobalVariable?.(name)` is false.

### m3. A set of identical texts under different gates counts as "unchanged"
`phone-chat-conversation.js:1200` compares texts only. `+ {x} [Okay] -> a` / `+ {not x} [Okay] -> b` keep the same text when x flips, so status is 'unchanged', the story keeps the old choice thread and the tap runs the old branch. The old reopen had the same text-only comparison, so this is not new, but the new path has the paths in hand. Fix: also require `JSON.stringify(now.paths) === JSON.stringify(base.paths)` for 'unchanged'; otherwise apply.

### m4. A redraw drops keyboard focus
`phone-chat-minigame.js:1451` calls `ui.addChoices`, which empties the container; focus is restored only when `ui._refocusChoices` was set by a keyboard pick (phone-chat-ui.js:1654, 1715). A player who tabbed to a choice and is reading when the global changes loses the focused button; Enter then does nothing. Number keys still work. Fix: before `addChoices`, set `this.ui._refocusChoices = box.contains(document.activeElement)`.

### m5. Esc held down closes the phone on the repeat
`phone-chat-minigame.js:405-411`. Each auto-repeat keydown is a new event with a fresh decision: the first goes back, the second (view now 'contacts') is 'close'. Before the fix the first press already closed it, so this is an improvement, but a slow release (about 0.5 s) still closes. Fix: treat `event.repeat` as 'none'.

### m6. Test coverage is thinner than the claims in a few places
`test/js/phone-chat-escape-back.test.mjs:57` asserts the base handler by regex and then re-implements it in `press()`; `finale-forced-call-and-closing-card.test.mjs` and `phone-outgoing-call.test.mjs` assert source text or the new `[]` outcome. These would pass if the real base file changed in a way the regex tolerates. In the live-refresh test: `handleChoice` is stubbed in the "tag path" test (the real `_presentOutput` and `processGameActionTags` to mapping path never run), `syncGlobalVariablesToStory` is a stub that skips `isGlobalVariable` (hides m2), `applyEngineVariables` is absent, and nothing covers the leak in m1, a stale focus, or identical-text gates (m3). The snapshot-before-tags ordering at conversation.js:488-490 cannot fail any test, because `PhoneChatConversation.processTags` handles only `end_conversation`. Fix: add cases for m1 (conversation = null with pending set, assert the timer stops), m2 (a name in gameState but not a scenario global), m3 (two same-text choices, one gate), and load the real `base-minigame.js` Esc handler into the Escape test.

## Intended change worth knowing
Esc on a thread now needs a second press to close the phone, including for a phone opened straight into one thread (before, the first Esc went back and the base handler closed it as well). This is what the fix is for; mention it in the changelog or walkthrough if text says "Esc closes the phone".
