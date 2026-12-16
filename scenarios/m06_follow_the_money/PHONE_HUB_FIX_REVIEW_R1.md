# Phone hub live-global refresh: code review R1

Commit reviewed: `feef849ad8` (branch `fix/m06-vm-retest-ink`). Files: `public/break_escape/js/minigames/phone-chat/phone-chat-minigame.js`
(`refreshChoicesForGlobals`, `_watchChoiceGlobals`, `onNewThreadMessage`, cleanup), `test/js/phone-chat-live-global-refresh.test.mjs`.

Counts: **B 1, M 2, m 4.**

Tests run: `node --test test/js/phone-chat*.test.mjs`, 15 files, 120/120 pass. Two probe tests (scratch copy of the new test, not committed)
confirm B1 and M1 below: both fail on this commit.

---

## B1. The live mapping path writes the open story before the event, so the refresh sees "no change" and does nothing

`phone-chat-minigame.js:1404` (via `phone-chat-conversation.js:830-855`), with `systems/npc-manager.js:2020` and `systems/global-writer.js:185-198`.

`reopenWithCurrentGlobals` decides whether to re-run by comparing the story's VAR values before and after `syncGlobals`. The
m06 ready mapping sets `ready_to_extract` through the eventMapping `setGlobal` path (`npc-manager.js:2002-2028`). That path
calls `window.stateSync.writeGlobal(varName, value, { openChat: true })` (wired to `global-writer.js writeGlobal` in `main.js:175`),
and `writeGlobal` writes the value straight into the open chat's story (`getOpenChat()` returns the phone minigame's `inkEngine`,
the same engine the phone conversation uses) with the observer detached. Only after that is `global_variable_changed:*` emitted.

So when `_watchChoiceGlobals` fires, `story.variablesState.ready_to_extract` is already `true`. `globalsBefore` reads `true`,
the sync writes `true`, `globalsChanged` is false, `renavigated` is false, and the refresh returns false. The choices stay
stale: this is the game 127 symptom, unchanged. The same applies to server-confirmed globals (`state-sync.js:399`
`applyServerWrites`, also `openChat: true`) and to every other caller of `writeGlobal` (inventory, objectives, workstation
state, needs via `deps.writeGlobal`, etc.). Only emitters that write `gameState` directly and skip the open story
(e.g. `interactions.js`, `npc-needs-chatter.js` fallback) would reach the new code.

The unit test misses this because it changes `globals.ready_to_extract` without touching the story (test line 93, 116). Probe:
the test's own `setup()`, then `t.globals.ready_to_extract = true; t.story.variablesState.ready_to_extract = true;`
(what `writeStoryDetached` does), then `refreshChoicesForGlobals()` returns `false` and the exit is not drawn.

The repro doc's step 3 drives the real mapping, so the live proof should go red. It has not been run yet as far as the commit shows.

**Fix.** Judge "changed" against the globals the drawn choices were evaluated under, not the story's current VARs. For example,
snapshot the story's declared global values (and `has_*` VARs) when a choice set is produced (end of `continue`/`makeChoice`/the
reopen re-run), keep it on the conversation, and give `reopenWithCurrentGlobals` an option such as `priorGlobals`: before
`savedState = story.state.ToJson()`, write those prior values into the story detached, so the baseline run reproduces the
choices on screen and the synced run differs. Add a unit test that sets the story VAR first, as `writeGlobal` does, and
ideally one that drives `global-writer.js writeGlobal` itself with a fake `MinigameFramework.currentMinigame`.

---

## M1. A change that lands while a guard is up is dropped, never retried

`phone-chat-minigame.js:1394-1401` and `1421-1430`.

The watcher coalesces to one `setTimeout(0)`, then calls `refreshChoicesForGlobals()` once. If a guard is up at that moment
(`_handlingChoice`, `_endingAsking`, typewriter running, no `.choice-button` because `_presentOutput` is still typing a reply,
`canContinue`), the call returns false and the event is gone. Nothing re-checks when the guard clears.

Failure scenario: the player picks a HaX choice whose reply carries `#complete_task` (or `#set_global`). `_presentOutput`
processes the tags before the typeout; a mapping on that task sets `ready_to_extract`; the event fires while `_handlingChoice`
is true and no buttons are up; the timer finds the guard and drops it. The reply's choices were evaluated by `Continue()`
before the tags ran, so the drawn menu is stale again, which is the original bug through a different door. Same for a change
that arrives during a typewriter line in a terminal-theme thread or during an ending question. Probe: set `_handlingChoice`,
fire the watcher, clear `_handlingChoice`: no redraw.

**Fix.** When the timer's refresh is refused by a busy guard (as opposed to "nothing changed"), set `_choiceRefreshPending`
and run the refresh again at the points where the thread comes to rest: after `addChoices` at the end of `_presentOutput`
and `showCurrentChoices`, in `_chooseOnce`'s `finally`, and after an ending question closes. With the B1 snapshot in place,
a refresh at rest is cheap and safe to run unconditionally there.

---

## M2. The reopen fallbacks now run mid-conversation: home-knot jump, knot-top guard, prelude re-runs

`phone-chat-minigame.js:1404-1413`, behaviour in `phone-chat-conversation.js:944-1011` and `1016-1021`.

`reopenWithCurrentGlobals` was written for a reopen: the player has left the thread and comes back. It has three behaviours
that are reasonable then but intrusive while the player is reading a live thread:

1. Home-knot fallback (`:1000-1011`, and the read-out branch at `:979-999`). When the player sits on a menu in a knot that is
   not the home knot and no entry reproduces it (nested `**` choices after a gather, which is common in topic knots), `chosen`
   is null, `sameChoices` is true, and the home knot is dry-run. If the hub now prints anything new, which is likely because
   hubs read out on exactly the globals that change, the real run moves the story to the hub, plays the read-out with its tags
   (`#complete_task`, `#set_global`, `#give_item`) and replaces the nested menu. The player loses the question they were
   answering, with no choice taken. The read-out branch (`:979-999`) additionally plays the home knot in full
   (`baseline = []`) when the saved choices are only exits, so a lone "Understood." exit can be replaced by the hub's whole
   greeting, already-seen lines included.
2. Knot-top guard (`:952-957`). A guard that the new value makes fire now diverts or ends the thread mid-read; with no lines,
   `_presentOutput` takes the `hasEnded` branch and closes the conversation under the player.
3. Prelude re-runs (`:1016-1021`, observer attached). Every refresh re-runs the knot top or stitch for real: `~` assignments,
   counters, ink visit/turn counts and `{&...}` / `{~...}` sequences advance once per refresh. On a reopen that happens once
   per open; now it happens once per relevant global change while the thread is open. A prelude assignment to a synced
   global also emits again through the observer. Text and tags in the common prefix are dropped, so nothing is re-printed;
   the side effects are VAR and count changes, not duplicated lines. (Scenario inks mostly keep hub preludes to tags, so the
   risk is moderate, but the engine runs in every mission's phone.)

**Fix.** Add a `live: true` option to `reopenWithCurrentGlobals` for this caller that (a) skips both home-knot branches,
(b) accepts only an entry whose baseline reproduced the saved menu (`baselineKey === savedKey`), (c) treats a knot-top guard
that now leaves or ends as "leave the menu, let the next choice pick it up" or at least never closes the phone, and (d)
otherwise behaves as now. Unit-test a nested menu in a non-home knot with a hub read-out gated on the changed global.

---

## m1. Cost per event: full `ToJson`, sync and a log line per global before knowing anything changed

`phone-chat-minigame.js:1421-1430`, `phone-chat-conversation.js:830-853`, `npc-conversation-state.js:509-519`.

Every `global_variable_changed:*` tick while a thread rests on choices runs `story.state.ToJson()` (the whole ink state),
`syncItemsToInk`, `syncGlobalVariablesToStory` (which `console.log`s one line per declared global it writes, so a scenario
with 60 declared globals logs 60 lines per tick), `applyEngineVariables` and `fillVars`. `npc-needs.js:920` notes that needs
`set_global` emits on every call, same value or not, so office-life missions (m02 and the office-life rollout) emit often.
Coalescing helps within a tick, not across ticks. The watcher also ignores the event's `name`.

**Fix.** In the watcher, collect the event names and skip unless at least one is declared by the open story
(`GlobalVariableExistsWithName`) or is a `has_*` source; with B1's snapshot, compare the snapshot to `gameState` before
calling the reopen, and only then pay for `ToJson`.

---

## m2. A redraw undoes "Keep going" and can reorder under a pending tap or number key

`phone-chat-minigame.js:1410-1411` with `_setEndingChoicesAside` (`:1568-1576`) and `choiceIndexFromKey`.

After "Keep going" the asked choice is hidden; a refresh clears and redraws the menu, so "Bring me in." comes back at once
rather than with the next choice set. In m06 this is the very choice the fix is about. The redraw can also insert a choice
at index 0 (the m06 exit is first): a player's number key or a tap landing as the buttons swap picks a different option
than the one they read. The ending check guards the worst case for the m06 exit, but not for other inserted choices.

**Fix.** Skip the redraw when the new choice texts equal the drawn ones; carry the hidden-aside state across a redraw by
choice text; optionally ignore input for one frame after a redraw that changed the order.

---

## m3. `onNewThreadMessage` refresh ignores `canContinue` callers' assumptions about return value

`phone-chat-minigame.js:1379`.

`npc-barks.js:438` ignores the return, so no caller breaks today. Previously `false` meant "the menu stayed"; now `false`
can also mean "a refresh was refused" and `true` can mean "lapsed" or "refreshed". Note it in the JSDoc so later callers
do not read `true` as "lapsed to home". Low risk.

**Fix.** Document the two `true` meanings, or return a small string (`'lapsed' | 'refreshed' | false`).

---

## m4. Test gaps

`test/js/phone-chat-live-global-refresh.test.mjs`.

The test is good on one point: it uses the real m06 HaX ink, the real `reopenWithCurrentGlobals` and the real minigame
methods, and has a red run via `MINIGAME_SRC`. Gaps:

- It writes `gameState` only, never the story, so it cannot see B1. Add the `writeGlobal`-style case (story pre-written).
- `_presentReopened` is stubbed, so `_presentOutput` (tag processing, the `hasEnded` close, the final save) is untested on
  this path. At least assert `reopen.messages` is empty for the m06 hub refresh (no replayed lines) and that no tag ran.
- No busy-guard retry case (M1), no `isTypewriting`, `isCallMode` or `canContinue` guard case (only `ringerCall`).
- No non-hub knot case: a nested menu in a topic knot, the home-knot fallback, a knot-top guard that now ends (M2).
- No listener lifecycle case: `cleanup()` removes `_choiceWatch` and clears a pending timer; a contact switch in the same
  phone keeps one listener and the refresh reads the new conversation; back to the contact list (`conversation = null`) is a no-op.

---

## Checked and fine

- Listener registration: one per minigame instance (`_choiceWatch` guard), registered on the text-thread open path only,
  removed in `cleanup()` with its timer cleared. A contact switch reuses it and the guards read live state
  (`conversation`, `isConversationActive`), so there is no leak or double registration.
- Tags: `PhoneChatConversation.processTags` only handles `end_conversation`; game-action tags run once, in `_presentOutput`.
  Common-prefix steps (already seen) are dropped with their tags, so `#complete_task`/`#give_item` in a knot's leading text
  do not replay.
- A choice clicked while the timer is pending sets `_handlingChoice` synchronously in `_chooseOnce`, so the refresh cannot
  swap the menu under `handleChoice` (but see M1 for the lost refresh).
- Story state sync: `saveStoryState` records `npcInkVariables` through the keyed delta section; a refresh changes values of
  existing keys only (VARs, `has_*`), so player_state does not grow.
- Feedback loop: a re-run's own observer writes emit at most once more; the next refresh finds story and `gameState` equal
  and stops.
