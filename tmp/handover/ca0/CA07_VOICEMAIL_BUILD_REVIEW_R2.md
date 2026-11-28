# ca07 voicemail play control: build review R2

28 Nov 2026. Read-only review of the R1 fixes d97717d27, 648f366a2, c28b7122e, 2bad7a804 and 8fb1a64dd (feature commits f2fd9db66, 53d624e5c, 303419184) on video/ca-trailers-15-01, worktree b-ca-trailers-next.

What I ran: `node --test test/js/social-triage-kinds.test.mjs` (38 pass, 0 fail) and `node --test test/js/validator-social-triage-voicemail-voice.test.mjs` (8 pass, 0 fail). I read proof.log for game 14306 (FAILS 0, 12 /tts calls all 200 audio/mpeg) and looked at the narrow-playing, narrow-after-back, finished and cloned-playing screenshots. I did not run a browser.

Assumption: an outside pause (headset button, OS media keys) can be undone by the same route (a media-session resume), because the element keeps its `src` after the card goes idle. I reasoned this from tts-manager.js and did not try it live.
Assumption: Chrome counts touch taps in `UIEvent.detail` and Safari may not; I have not checked either on the kiosk hardware.
Assumption: CSS applies `animation-timing-function` to each keyframe interval separately (CSS Animations Level 1), so `steps(3)` steps each half of `tri-vm-beat` on its own.
Assumption: the triage minigame's `cleanup()` runs on every close path (X, Esc, the runner closing it); I did not trace each caller.

Result: 0 B, 0 M, 5 m, plus nits.

## R1 items checked as fixed

- M1 Back to list and a dropped selection: `beforePane` runs at the top of every `_renderPane` (mail-reader.js:250-252), and the triage host passes `leaveKindSurface(rec)` (inbox-triage-minigame.js:283). `back()`, `setMessages` dropping the selection, opening an email and a change of card all go through `render()` and stop the audio. The unit test and the live narrow proof both pass, and the narrow_after_back screenshot shows the list with no card.
- M2 double-click: the `e.detail > 1` guard (triage-kinds.js:585). It passed live with one /tts call. Enter and Space send `detail` 0, so they still toggle.
- m1 step change: `_showStep` calls `clearKindTimers()` first (inbox-triage-minigame.js:421). No path calls `_showStep('sort')` while a card is playing: the calls at :362, :366 and :609 are resume and Start.
- m2 same-card re-render: `leaveKindSurface` keeps the play when the redrawn record is the active voicemail, and `voicemailControl` rebinds `running.ui` and repaints from `running.state` and `running.note` (triage-kinds.js:578-581). The glossary and explain toggles (`_rerender`, :684) and the verdict lock (:1027) all redraw the same `rec`, so they keep the play.
- m3 error and pause: handled, apart from the pause wording and resume (m2 below). The pause-before-ended guard holds: the spec sets `paused`, fires `pause` and then `ended` in one task, and `ended` is already true by the time `pause` fires. A misfire would also do no harm, because both paths call `finish('Finished.')` and the `cancelled` guard drops the second.
- m4 memoised loader, m5 names (each starts with the visible text; no `aria-pressed` or `aria-busy`), m6 validator, m7 empty rows and m10 sidecars are done. The brief now says "Press Play to hear each voicemail."
- Flip close: both `destroy()`s call `clearKindTimers()` (flip-view.js:203, :404).
- Leaks on the stop path: `me.stop` unhooks the `error` and `pause` listeners before it calls `vmPlayer.stop()`, so our own pause never reaches `finish`. A cancel during loading returns before any listener is attached, and a throw goes to `finish`, which unhooks. I found no listener left on the shared audio element.

## Findings

### m1. The waveform steps are still fractional pixels
- Where: public/break_escape/css/inbox-triage-minigame.css:437 and :441; bar heights at triage-kinds.js:656-659.
- Scenario: the step timing applies to each keyframe interval. With `steps(3, end)`, each half of the 0.6 s cycle moves the bar 8 px in three steps of 2.67 px. A 16 px bar goes 16, 13.33, 10.67, 8, 10.67, 13.33. A 6 px bar moves 2 px in steps of 0.67 px, and a 4 px bar does not move. `.tri-vm-wave` centres the bars (`align-items: center`), so the top of each bar also lands on a third of a pixel. Chrome snaps backgrounds to the pixel grid, so the result is uneven 3-3-2 px steps and a bar that wobbles off-centre by 1 px. Under any CSS scale of the overlay, or at a device pixel ratio that isn't a whole number, the bar ends blur. In both cases the whole-pixel rule is not met, although the commit comment says it is.
- Fix: hold each keyframe value instead of stepping between them. Use `animation-timing-function: step-end` with integer keyframes, for example `0% { height: var(--h) } 25% { height: max(4px, calc(var(--h) - 4px)) } 50% { height: max(4px, calc(var(--h) - 8px)) } 75% { height: max(4px, calc(var(--h) - 4px)) } 100% { height: var(--h) }`. Every value is then an even whole pixel, so the centred top is a whole pixel too. Check it with `getComputedStyle(bar).height` sampled across one cycle in the live proof: every value should end in `px` with no fraction.

### m2. An outside pause says "Finished." and can be resumed with the card idle
- Where: triage-kinds.js:619-624 (the `pause` listener), :598-604 (`finish`).
- Scenario: mid-clip, the player presses a headset or keyboard media key. `pause` fires, the card goes idle and the status reads "Finished.", which is not true: the clip was interrupted. `finish` does not call `player.stop()`, so the element keeps its blob `src` and `TTSManager.playing` stays true. A second press of the same key (Chrome's media session resumes the last paused element) starts the voicemail again. The card now shows "Play voicemail", with no Stop and no `ended` handling, because `me` is cancelled and its listeners are gone. Pressing Play then works, because `play()` calls `stop()` first. Until then the player hears a voicemail the UI says has finished.
- Fix: in the `pause` and `error` handlers, unhook first and then call `player.stop()`, so the source is cleared and nothing is left to resume. Use the note "Stopped." for a pause, and keep "Finished." for `ended` only. Extend the m3 test so that after an outside pause it asserts `fp.calls.stop` went up and the status is not "Finished.".

### m3. The double-click guard depends on `e.detail`
- Where: triage-kinds.js:585.
- Scenario: on a touch kiosk, a learner double-taps Play. If the browser reports `detail` 1 for both taps (WebKit does this for taps, as far as I know; not verified), the second tap cancels the load. The card goes back to idle and nothing plays, which is the R1 M2 failure on touch only. The live proof used a mouse `dblclick`. Pointer events from some assistive tools also report `detail` 0 or 1.
- Fix: keep the `detail` guard and add a time guard as well: ignore a cancel press within about 400 ms of the press that started the play (`me.startedAt = performance.now()`). This does not hurt Enter or Space, because nobody stops a clip 0.4 s after starting it on purpose. Add a unit test of two `detail: 1` clicks 50 ms apart.

### m4. The validator's hidden-object check misses ink setters and duplicates an existing helper
- Where: scripts/validate_social/triage.rb:627 and :635-643 (`global_value_used?`).
- Scenario: (a) The walk looks only at JSON values. An ink `#set_global:vm_voice_never` tag in the scenario's stories is not seen, so the objects would appear in the room and no warning is raised. (b) A `globalVariables` entry is flagged only when its initial value is truthy. Declared `false` and then set by ink, it passes. (c) Any string value equal to the name counts as "set", such as an object `id` or a `name` that happens to match, which gives a false warning.
- Fix: use the existing `ValidateSocial::Pretext.sets_global?(ctx, gate)` (pretext.rb:560). It already handles `setGlobal`/`set_global` maps and effects and ink `#set_global` tags, and it skips declarations. Then add one check for a truthy initial value in `globalVariables`. Add a validator test with an ink tag that sets the gate.

### m5. Test gaps
1. The flip-view test (social-triage-kinds.test.mjs:911-926) renders the voicemail outside any flip, then destroys an unrelated montage view. It proves that `destroy()` calls a global stop, not that a voicemail drawn by flip-view (an aftermath item, flip-view.js:365) is stopped by that view's `destroy`. Render a flip with an `aftermath.items` voicemail that carries a `voiceId`, press its Play, call `destroy()` and assert the play is cancelled.
2. The m3 test reuses one fake `audio` across both iterations. A listener left attached after `finish` would still pass, because the stale `finish` exits on `cancelled`. Wrap `addEventListener` and `removeEventListener` on the fake and assert there are no listeners after stop, after the end and after an outside pause.
3. No test covers a same-card re-render while loading (the `hold: true` fake, `s.reader.render()`, then release). It should end on the new control showing "Stop".
4. The live proof covers Back to list, double-click, natural end, a change of card, close and reload. It does not cover a same-card re-render (lock a verdict or open the glossary while playing) or the step change through the real "See result" button. Both are unit-only. One verdict-lock-while-playing step in ca07-voicemail-proof.mjs would close the first. The second needs a set whose last card is a voicemail, which ca07 lacks, so the unit test is acceptable there.
5. Nothing checks the whole-pixel claim (m1).

### Nits (no action needed)
- triage-kinds.js:610: `player.onEnded` holds the last session's `finish` closure, which keeps `me.ui` and the detached card DOM alive on the shared player until the next play. Call `player.onEnded(null)` in `finish` and `me.stop` when `vmActive === me`, or ignore it, since it is one card per page.
- triage-kinds.js:591-596 (`me.stop` paints idle with an empty note): a user's own Stop empties the status line, so a screen reader hears nothing. "Stopped." would match "Finished.".
- JS `trim()` strips Unicode spaces such as NBSP and U+FEFF; Ruby `strip` strips ASCII whitespace and NUL only. A transcript line ending in an NBSP makes the validator demand a `voice` the client never sends. The server's `match_form` comparison probably hides this at runtime. `.gsub(/\A[[:space:]﻿]+|[[:space:]﻿]+\z/, '')` on the Ruby side would match JS.
- Seen but not raised: `renderKindSurface` → `leaveKindSurface` → `clearKindTimers` inside flip-view's aftermath loop (:365) cancels the "Can't close it?" hint timer of an earlier aftermath alarm item. This predates the voicemail work (the call was `clearKindTimers()` before R1) and is outside this review.
