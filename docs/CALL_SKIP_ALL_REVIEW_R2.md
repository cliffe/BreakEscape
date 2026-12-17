# Voiced call skip-all: code review R2 (delta)

Branch `feat/call-skip-all`, fixes under review `b6f9239510..ccc8d8b7a2` (ed0a46ea8e, 8a1be0c0d1, ccc8d8b7a2).
Files: `public/break_escape/js/minigames/phone-chat/phone-chat-minigame.js` (PCM), `phone-chat-ui.js`,
`phone-call-voice.js`, `public/break_escape/css/phone-chat-minigame.css`.

**Counts: B 0, M 0, m 4 new.** All R1 findings are fixed or knowingly accepted; no blocker or major remains.

Tests, each alone with `node --test`: phone-chat-voice-skip-all 22/22, finale-voiced-calls 20/20,
phone-terminal-skip 21/21, phone-terminal-voice 33/33. No full suite, rails or browser run.

## R1 findings

| R1 | Status | Evidence |
|---|---|---|
| M1 speaking terminals change rule | FIXED | `_onVoiceSkipPress` PCM:1183-1188: not `isVoicedCall` means skip the clip only, return. `_speakCallLine` PCM:1617 and :1637 gate skip-all on `isVoicedCall`. Compared with `git show 9b96595021`: click handler (old `() => _callVoice?.skip()`), `_onSkipKey` (old `clip -> skip(), preventDefault`) and `_onSkipPress` all give the same result for a non-voiced contact. Tests `M1:` at test:290 and :313. |
| m1 opening clips run into the reply | FIXED | `_stopOpening` PCM:1685 bumps `_openingRun` and skips the clip; `_speakPreloadedOpening` checks the token each line (:1677); called at the top of `handleChoice` (:1812). Real `PhoneCallVoice.skip()` (phone-call-voice.js:329) sets token null, stops TTS, aborts the fetch and releases, so `speak()` returns and the loop sees the bump. Only voiced calls reach the opening loop (PCM:1433), so non-voiced contacts are untouched. |
| m2 stray clicks count | FIXED | `_onVoiceClick` PCM:1207-1218: ignores `a, button, [role=button]`, a non-collapsed selection, and the container's own scrollbar. Off a voiced call it is the old plain click. Heuristic checked below (no finding). |
| m3 no cue | FIXED | `setVoiceSkipHint` (ui:1392), shown after the first counted press (PCM:1200), hidden on skip-all (:1163) and at every `_resetSkip` (:1132). Call screen only. See n1 for a leftover. |
| m4 skip-all under the overlay | FIXED | Recheck after `whenSessionOverlayClosed()` at PCM:1637, with the pending line put back. Test `m4:`. |
| m5 stale batch clears new count | FIXED | `_beginBatch`/`_resetSkip(token)` PCM:1121-1136. Both loops use the token (:983, :1045, :1049, :1811, :1992, :1996). No-arg calls (open :543, close :2626, `_beginBatch`) always reset. No mid-batch no-arg caller exists, so `_skipAll` cannot stick across a new batch, a close/reopen or a choice. |
| m6 `speakOutcomeLine` plain click | PARTLY (accepted) | Code unchanged (PCM:1704); a comment says why. Unreachable as first voice today, as R1 said. Fine. |
| m7 stale comments | FIXED | `_onSkipPress`, `_onSkipKey` docs and the phone-call-voice.js header now describe the counting. |
| m8 test gaps | PARTLY | Added: opening, fetch, choice click and number key, disableClose and ringerCall variants, hint, overlay, token. Still missing: the "other thread" test uses `_flushPendingMessages`, not `closeConversation`/`openConversation` (see n3). |

## New findings

### n1 (m). Hint outlives a preloaded opening
`_onVoiceSkipPress` PCM:1200 shows the hint on the first counted press, but a preloaded opening is not a batch: nothing
calls `_resetSkip` when the opening loop ends (`_speakPreloadedOpening` PCM:1673-1681). The choices are already up, so the
hint "Tap again to skip to the choices" stays on screen, and `_voiceSkipPresses` stays 1, until the player picks a choice
(`handleChoice` resets). A second press during the opening also leaves `_skipAll` on until then. Harmless to the flow
(pointer-events none, later presses need a clip or a wait) but the text is wrong. Fix: in `_speakPreloadedOpening`, when
the loop ends or is cut, hide the hint and zero the count, or do not count presses while choices are showing.

### n2 (m). `_stopOpening` runs before the choice is accepted
PCM:1812 sits before the invalid-index return and before the `_askEndingBeforeChoice` "kept" path (which does not take the
choice). Picking a choice that is then declined (or an invalid index) still silences the rest of the opening. Rare; the
lines are already on screen. Move `_stopOpening()` after those checks if it matters.

### n3 (m). Test coverage of the real paths
The test uses a fake `PhoneCallVoice` (test:54), so the m1 fix's reliance on `skip()` ending a clip was only checked by me
reading the real class (it holds). The cross-thread test does not drive `closeConversation`/`openConversation`, and the hint
tests do not cover the opening case in n1. Add a `closeConversation` then re-open step and an opening-then-wait hint check.

### n4 (m). Selection filter and a leftover selection
`_onVoiceClick` PCM:1214 drops a click while `getSelection()` is non-collapsed. A plain click collapses the selection on
mousedown, so this is normally fine. A selection left elsewhere on the page that a click cannot clear (an element with
`user-select: none` between) would swallow presses. Not seen in the phone CSS (no `user-select` rules in
phone-chat-minigame.css); noting for the live check only.

## Checks that found nothing

- Scrollbar heuristic: `offsetX` is from the target's padding edge and `clientWidth` includes padding, so a click on the
  container's own background or padding between bubbles (target is the container, `offsetX <= clientWidth`) still counts.
  Only a click in the scrollbar gutter (`offsetX > clientWidth`, or `offsetY > clientHeight` for a horizontal one) is dropped.
  Overlay scrollbars have no gutter, so nothing is lost there. Clicks on bubbles have a child target and skip this test.
- Hint: built with `createElement`, text by `textContent` (ui:1403-1405), `aria-hidden`, appended to `.phone-screen`
  (position: relative, css:65). `cleanup()` clears the container (ui:1987), so it is removed on close; between batches it is
  hidden by `_resetSkip`. Terminal theme returns before creating it. CSS (css:757-779): 2px border, `GNF` pixel font, no
  border-radius, `-webkit-font-smoothing: none`, `pointer-events: none`. Follows the pixel-art UI rule.
- Real `PhoneCallVoice`: `skip()`/`stop()` end a clip in flight (token cleared, `tts.stop()`, `_abortFetch`, `_release`);
  `active` is true from the token being set, so a press during the fetch counts.
- `_beginBatch` in `handleChoice` happens after the first lines of the function; the early returns between it and the loop
  leave `_skipAll` false (just reset), so nothing sticks.
