# ca03 "Help-desk reset": plan review R4 (delta)

Reviewed: the R3 text of `ca03_PLAN.md` (446886042), against the diff from c8478d61e. Each R3 fix was read against the code at the lines cited. Nothing was run, so every finding is from reading. Branch `video/ca-trailers-15-01`.

`M/` is `public/break_escape/js/minigames/`, `S` is `scenarios/ca03_helpdesk_reset/scenario.json.erb`.

Counts: 0 Blocker, 3 Major, 9 minor.

## Verdict

The five R3 fixes hold in outline. B1's counter works, M1's forced re-bake is the right fix, M2's repeat rule is right, M3's reopen rule is right with one exception, and the clip count is a ceiling rather than an estimate. Three things were wrong in the detail: the "lightest voice record" does not validate, the patience numbers cannot do what the plan says they do, and the "Ring again" panel would show over a call that is still open after a reload. All three are fixed in the plan text.

## R3 fixes against the code

| R3 fix | Result |
|---|---|
| B1: watcher also reads `pretext_<callId>_reports` | Right. `before` is read at launch (`M/episode-runner/episode-runner-minigame.js:1403`), the end test is `outcome && (heard \|\| outcome !== before)` (`:1636`), the outcome is written at `M/person-chat/person-chat-pretext.js:435` and the counter, in the same synchronous function, at `:452-457` for any non-`got_it` call. `global-writer.js` emits only on a change (header, `:10-30`). A second failed call with an unchanged outcome therefore raises only the counter, which the fix reads. The counter needs no declaration: the hint ladder already writes it that way. |
| M1: force the re-bake on a resumed call with new blanks | Right. `:705` forces only when `!this._pretext.resuming`, and a return from a look-up is a resume. The re-run starts at the top of the knot that owns the saved choices and drops the prefix it shares with a baseline run (`M/phone-chat/phone-chat-conversation.js:730-800`). That is why the lookup tag is not replayed, provided the hold line and tag do not contain the blank. See m3. |
| M2: log rows hold ids, so repeat a line id and keep the last | Right. `person-chat-pretext.js:287` logs `id`, `entries`, `band`; `flipCall` fills every row from the final blanks (`M/episode-runner/episode-model.js:946-955`). |
| M3: every exit from the pages returns to the call | Mechanism right (`minigame-manager.js:612-651`, `_releaseParent`). The Esc premise was wrong (m1) and the forced-conversation case is an exception (m2). |
| Clip count about 22 | A ceiling. See m8. |

## Major

**M1. The lightest voice record fails the validator.** R3 left "a phone NPC with no story" to check at build. The check: `scripts/validate_scenario.rb:4493-4495` makes a missing `storyPath` on a room phone NPC an error, and `:4636-4637` does the same for a headless record. The schema is not the obstacle (`scripts/scenario-schema.json:4606` requires only `id`, `displayName`, `npcType`). The extractor work R3 asked for is also avoidable. A story-less NPC with a voice is already a supported shape in the resolver (`app/services/break_escape/tts_line_resolver.rb:65-69`: barks, shared chatter, or a line it speaks in another NPC's story), and the extractor indexes every host-story line under its speaker for both the batch and the endpoint (`app/services/break_escape/tts_line_extractor.rb:541-553`, `:559-562`). m09 does exactly this with hidden person NPCs (`scenarios/m09_digital_archaeology/scenario.json.erb:1129-1146`, briefing lines prefixed `hax_voice:`). The plan now uses that: two hidden person records per scenario, ring-back lines authored as prefixed lines in Darren's ink, no extractor change, and a validator rule plus Ruby test that each `callback` answer equals its ink line word for word (the clip key is the text). Cost: a position and a borrowed sprite key per record. Unverified: that the ink walker lists lines in a knot nothing diverts to (first half-hour of part B).

**M2. The patience numbers cannot deliver what section 3 promises.** The plan said thresholds are "retuned so three wrong answers reach the third, with a model test". Worked from the judge (`public/break_escape/js/systems/pretext-judge.js:237-366`, `:377-448`) with today's scenario:

- A miss costs -30 for team and manager (grade `identity`) but -20 for staff reference (`lesser`, `S:710-713`). Three staff misses reach -60 and never the -70 report.
- The ask has `floor: 0` (`S:803`) and costs -10. After two misses and three right answers the best value is -20, so the ask is refused and, after two refusals, reported (`pretext-judge.js:388-433`). Two wrong then three right does not get the reset today.

Numbers that work, now in the plan: opener +10, right answer +10, miss -30 for all three facts, ask -10, thresholds wary -20, refuses -40, reports -60, no ask floor (it falls back to the refuses threshold), ask verification team, manager, staff. One miss gives -20 (wary), two give at worst -50 (refuses), a third always reports because at most two questions can be passed before it (best +30 minus 90 is -60), and two misses then three rights give -20, then -30 after the ask, above -40, so the reset is granted. The refuse band does not block Leila's ink (`ink/leila_servicedesk.ink:70-83`: bands 1 and 2 print a line and return to the desk). A model test must run three sequences; the plan lists them.

**M3. "Ring again" would draw its panel over a call that is still open.** R3's step 4 draws the panel whenever the outcome is not `got_it` and the stage is at `write`. After a first failed call the outcome stays in the globals. If the player reloads, or closes the phone, part-way through the second call, the kiosk reopens at `write`, sees the old outcome and shows the panel, while the session for the second call is open. "Ring again" would then resume that call without resetting patience, and "Carry on" would abandon it. Fix, in the plan: draw the panel only when the saved session for the call is closed (`pretext_<callId>_state.open` is false, which is already saved); an open session relaunches the call and resumes in place. A proof item covers it.

## Minor

- m1. The Esc premise is wrong. `M/osint-browser/osint-browser-minigame.js:20` says Close and Esc are a normal exit, the default `closeMode` is `'close'` (`M/framework/social-overlay.js:129-137`), and `:146-149` is `abort()` itself. Answer mode needs no `closeMode` change. The blank is written to `this.params.returnTo.params.blanks`, which the manager merges over the parent's saved params (`minigame-manager.js:621-624`). The proof item stays.
- m2. Forced conversation. When the manager displaces the pages for a forced conversation it ends anything opened during the teardown (`minigame-manager.js:78-98`), so a call reopened from `onComplete` would be ended again at once. The reopen should return without acting if `_displacing` is true. The forced conversation wins, the session stays open and the next kiosk visit resumes the call (M3 above). The "every way out" rule is true except that case; the plan says so.
- m3. The re-run's baseline comparison means the knot holding the post-look-up choices must keep the hold line and tag free of the blank, and call no external above its choices: the reopened phone has a new run id (`person-chat-pretext.js:690`), so `pretext_say` above the choices would run again and log twice. Ink rule added to step 1.
- m4. Close with nothing picked returns the saved post-look-up choices, which hold no answer. They must include "One second…" again. Added.
- m5. The runner must start the phone with a plain `startMinigame`, as the prep card's `begin()` does (`M/pretext-prep/pretext-prep-minigame.js:350-356`), not `launchChild`. A child launch sets a `returnTo` to the runner, which reopens it on the phone's normal close; the watcher stops once the runner is open (`episode-runner-minigame.js:1633`), so `write` would never complete on a landed call. Added with a proof item.
- m6. The reopen params are merged over the call's saved params (`minigame-manager.js:621-624`), so "minus `startKnot`" must be written as `startKnot: undefined`. "New blanks" is now defined as a value that differs from the saved session's.
- m7. "Ring again" needs a source for the answers already found: the closed session's blanks in `pretext_<callId>_state`, read at launch. Added.
- m8. Clips. The 22 is a ceiling. `tts_cache/ca03_helpdesk_reset` already holds the band-1 and band-2 lines and the reported outcome line (`S:818`, "I'll call you back on the number we hold on file", voiced by `each_pretext_outcome_line`). If the dialogue review keeps them for the wrong-answer and third-miss lines, Leila's new lines fall from 12 to as few as 9 and the total to 19. The greeting is at `ink/leila_servicedesk.ink:50`, which R3 left uncited.
- m9. A forced report latch does not re-arm on the next call. The new-call reset re-arms an ordinary `reports` latch (`public/break_escape/js/systems/social-influence.js:446-453`), so a second failed call ends the call like the first. A report that arrives without the value having crossed the threshold (a verification failure or two soft refusals after an early ask) is forced and would not (`:439-445`, `:723-727`). The led sequence never sends the ask before the three checks pass, so this is unreachable as designed; a proof item guards it. The `reports` threshold has no lockout effect (`S:519-523`), so `isLockedOut` does not block a second call.

## Checks on the brief

- Two wrong then three right gets the reset under the numbers in Major 2, and does not under today's. Not run; a model test is in the plan.
- TTS: 22 at most, 19 if existing clips are reused (m8).
- Owner direction held: the learner plays both sides, no "authorised exercise" framing (section 2 lists every place it goes), no new stage id, untimed.
- No exploit guides or SecGen files were opened.

## Rubric (delta)

Scores do not move: 34 of 39, twin 31, from the text alone. F2 stays at 2 until a playtest shows no stall over 90 seconds. A1 stays at 2 pending the practitioner's read of the prompt table; the patience fix removes the other doubt about it. Useful this round: F2 and A1 again. F2's stall test is what made the panel-over-open-call defect a design fault. F5 still marks a tight 13-minute episode down for being under 15.

## Unverified

- That the validator and the ink walker accept two hidden person records whose lines live in a knot of Darren's ink.
- That the three patience sequences give the values worked out above (read from the judge, not run).
- Live behaviour of every part C item; that is the one-day proof.
- The prompt table (a practitioner's read, owner item 11).
