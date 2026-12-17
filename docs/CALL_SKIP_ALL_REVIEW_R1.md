# Voiced call skip-all: code review R1

Branch `feat/call-skip-all`, diff `9b96595021..368680311f` (f39e3f8da1, aa239a14d2, 368680311f).
File references are to `public/break_escape/js/minigames/phone-chat/phone-chat-minigame.js` unless named.

**Counts: B 0, M 1, m 8.**

Tests run, each on its own with `node --test`: the new `phone-chat-voice-skip-all.test.mjs` (10/10), every
`phone-chat-*.test.mjs`, `finale-voiced-calls.test.mjs`, `phone-terminal-skip`, `phone-terminal-voice`,
`phone-call-notes-paths` and `phone-speaker-ids`. All pass.

## What holds up

- Press during the clip fetch: `PhoneCallVoice.active` is true from the moment the token is set, before the
  fetch (`phone-call-voice.js:276-287`), so a press during the fetch counts, and `skip()` aborts the fetch. No
  late clip.
- Choice clicks: `#choices-container` is a sibling of `#messages-container` (`phone-chat-ui.js:158-166`), so a
  choice tap never bubbles into the voice click handler. Space/Enter on a focused choice or End button returns
  early in `_onSkipKey` (`:1195`). Number keys go through `handleKeyPress` only. No choice press is counted as a skip.
- Click plus key double count: separate events; a keydown that acts calls `preventDefault`, so Enter on a focused
  link inside the thread does not also make a click.
- Terminal click order (the `_onSkipPress` handler, then the voice handler) and key order (voice, then
  `_onSkipPress`) reach the same state: `_engageSkipAll` is idempotent.
- Tags: both loops run the batch's tags before the lines (`:1012-1018`; handleChoice runs them line by line
  during `continue()`), and `_showStoryLine` still adds each line to the history under skip-all. Order is kept.
- Audio: skip-all skips the live clip in `_onVoiceSkipPress` and `_speakCallLine` returns early for every later
  line (`:1574`). The terminal-theme skip-all path through `_onSkipPress` only fires in a wait, when no
  voiced-call clip is playing.
- Batch leak: `_resetSkip` runs at the start and end of both loops, on early return, in `openConversation`
  (`:543`) and `closeConversation` (`:2569`). A reload builds a fresh minigame, and `_voiceSkipPresses || 0`
  covers the unset field.
- Preloaded opening: `_speakPreloadedOpening` goes through `_speakCallLine`, which registers the counting click
  handler, so the first press skips one opening line and the second silences the rest. `_skipAll` then stays
  set while the choices are up until the choice resets it, which does no harm.
- disableClose and ringing calls: no branch in the new code depends on them. The incoming-call panel blocks keys
  through `_threadIsTop` (`:1257`).

## Findings

### M1. Speaking terminals (not calls) change their skip rule without approval or a test
`:1166-1180` with `_onSkipKey` `:1198-1199` and `_showStoryLine` `:1320-1324`.
A terminal-theme contact with a `voice` config that is not a voiced call speaks each line while it types
(`together` mode). `_onVoiceSkipPress` counts presses for it too, because a clip is active during the typeout.
Before: each press finished the typing line and its clip, and skip-all came only from a press in the wait
between lines (the terminal rule in `_onSkipPress`). Now the second press anywhere in the batch is skip-all.
Failure scenario: a player reads a speaking terminal's five-line output by pressing Space once per line, as the
skip hint teaches. On line 2 every remaining line appears at once and the voice goes silent. A silent terminal
with the same lines still follows the old rule, so one theme now has two skip rules depending on whether the
contact has a voice. The owner approved this for voiced phone calls; the builder's note mentions silencing voice
in the terminal theme, not this rule change. The test rig stubs `isVoicedCall = () => true`, so `together` is
never true in `phone-chat-voice-skip-all.test.mjs` and this path is untested.
Fix: either gate the count on `isVoicedCall(this.params)` (speaking terminals keep the old rule; their clip still
skips per press), or take it to the owner as an extension and add a `together`-mode test.

### m1. Opening clips that run on after a choice count toward the reply's batch
`_speakPreloadedOpening` `:1626-1633`, `handleChoice` `:1755`.
On a voiced call that opens on preloaded lines, the choices are up while the opening is spoken. A choice taken
mid-opening resets the count, but the opening loop goes on (`_typeoutRun` is not bumped by a choice), so its
remaining clips play inside the reply batch. Scenario: player picks a reply during opening line 2, taps once to
silence opening line 3 (count 1), then taps once on the reply's first clip meaning "skip this one": skip-all, and
the whole reply appears unvoiced. The overlap itself predates this branch; the count makes it visible. Fix idea:
end the opening loop when a choice is taken (bump a run token or check a flag in `handleChoice`).

### m2. Any click in the thread counts, including clicks not meant as skips
`:1584`. The voice click handler takes every click inside `#messages-container`: a click on a link or control
inside a bubble, a click to place the caret before selecting text, and (in Firefox) a scrollbar click while
scrolling back. Before, such a click cost at most one clip. Now the second one shows everything and mutes the
rest of the batch. Fix idea: ignore clicks whose target is inside `a, button, [role=button]`, or whose
`window.getSelection()` is non-empty.

### m3. No cue on the call screen that a second press skips everything
`phone-chat-ui.js` `syncSkipHint` (~`:1372`) shows the skip hint in the terminal theme only. On the call screen
the player learns about skip-all only by triggering it, and cannot undo it. A one-line cue after the first
counted press ("Tap again to skip to the replies") would make the second press a choice rather than a surprise.
Owner call; not required by the approved design.

### m4. Skip-all is checked before the overlay wait in `_speakCallLine`, not after
`:1574` versus `:1593`. If skip-all is engaged while `whenSessionOverlayClosed()` is pending, the clip still
plays once the overlay closes. The overlay is modal, so a press is unlikely to land then; the voice click handler
has no `_threadIsTop` check, though. Fix: repeat `if (this._skipAll) return;` after the await.

### m5. A stale batch's early-return `_resetSkip` can clear the next thread's count
`:1045` and `:1935`. When a thread is closed mid-clip and another opened, the old loop wakes, finds the thread
no longer its own and calls `_resetSkip()`, clearing `_voiceSkipPresses` and `_skipAll` of whatever batch is now
running. In practice the old loop wakes within microtasks of `stop()`, before a player can press in the new
thread, so the window is tiny. Same pattern as the existing `_skipAll` reset; noting it because the count adds
state it can clobber. Fix idea: compare `this._typeoutRun` before resetting on the early-return path.

### m6. `speakOutcomeLine` still wires the old click handler
`:1647-1650`. If the outcome line is the first voice on an instance, it creates `_callVoice` with the plain
`skip()` click handler, and later lines never get the counting handler. Not reachable today (call lines voice
first), but it should call `_onVoiceSkipPress` for consistency.

### m7. Stale comments
- `_onSkipPress` doc (`:1127-1133`) says the click "also skips a playing clip"; it now counts toward skip-all.
- `_onSkipKey` doc (`:1182-1188`) says it "stops a playing voice clip ... then runs the same skip press (terminal
  theme only)"; it now counts presses and ends waits on the call screen.
- `phone-call-voice.js:5-10` header says `_onSkipKey` "calls skip() for the key as the click handler does".

### m8. Test gaps
`test/js/phone-chat-voice-skip-all.test.mjs`:
- The "nor another thread" part (`:227-230`) calls `_resetSkip()` and then checks that `_resetSkip()` cleared
  the fields. It does not exercise `openConversation` or `closeConversation`. Drive `closeConversation()` (or
  bump `_typeoutRun` and start a second `_presentOutput`) and check a single press then skips one clip.
- No test for the preloaded opening (`_speakPreloadedOpening`), the `together` speaking-terminal path (see M1),
  a press during the clip fetch, or a choice click / number key not counting.
- No test with `disableClose` or `ringerCall` params; cheap to add as a params variant of the second test.
- The first test (`:164-176`) never awaits `done`; it ends the batch by hand. Harmless, but a later failure in
  that batch would go unreported.

Assumption: the owner's approval covers voiced phone calls only, so M1 treats the speaking-terminal change as out of scope rather than as intended.
Assumption: the session-resume overlay blocks pointer input to the thread, which is why m4 is minor.
