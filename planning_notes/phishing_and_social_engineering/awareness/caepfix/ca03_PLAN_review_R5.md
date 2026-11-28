# ca03 "Help-desk reset": plan review R5 (final)

Reviewed: the R4 text of `ca03_PLAN.md` (9417a296d), against the diff from 446886042. Unlike R4, three of the five checks were run, not read: the validator on a scratch copy of the scenario with two hidden records, the TTS batch and endpoint lookup over a scratch copy of Darren's ink with an undiverted knot, and the real `pretext-judge.js` over every answer order. Scratch files only; nothing under `scenarios/`, the ink or the engine was changed. Branch `video/ca-trailers-15-01`.

`M/` is `public/break_escape/js/minigames/`, `S` is `scenarios/ca03_helpdesk_reset/scenario.json.erb`.

Counts: 0 Blocker, 1 Major, 9 minor. The minors are fixed in the plan. The Major is not: after round 5 only minors are applied, so it is stated here with its fix for the build brief.

## Verdict

The R4 changes hold. Hidden voice records validate and are voiced the way the plan says, the patience numbers give the two outcomes asked for, the `_displacing` skip is right, and a plain `startMinigame` does let a landed call complete `write`. One thing is still open: the plan's sums stop at the third answer, and the ring-back reply sits between that and the ask. The cost of the weak reply is not given, and for the likely value one reachable route ends in a refused reset with no authored way on.

## The five checks

| Check | Result |
|---|---|
| 1. Hidden person records as voice records | Holds, run. Two records (`npcType: "person"`, `behavior.initiallyHidden`, `koImmune`, `voice`, position, borrowed sprite, no `storyPath`) added to a scratch copy of the rendered scenario: no new error, no new counted warning. New output is two "has no behavior" notes (`scripts/validate_scenario.rb:5130-5137`) and three suggestions (shared sprite sheet, missing visemes twice). The `storyPath` errors at `:4493-4495` and `:4636-4637` apply to phone and headless records only. |
| 1. Extractor and co-speaker rule | Holds, run. Three prefixed lines in a knot of Darren's ink that nothing diverts to: the batch lists each under the hidden record's id (by id prefix and by display name), `spoken_line` finds each for its speaker and returns nil for the other record and for Darren. The walker reads the compiled containers from the root (`app/services/break_escape/ink_line_walker.rb:191-202`), so reachability does not matter. Found on the way: m1. |
| 1. Validator rule plus Ruby test | Sound, with one correction (m2): the validator does not load the walker or the extractor, so its rule has to read the `.ink` source. |
| 2. Patience numbers | Hold for the two outcomes asked for, run on the real judge over all 20 orders of up to three misses. Two wrong then three right: 10, -20, -50, -40, -30, -20, ask -30, granted, in every order of two misses. Three misses: reported in all 10 orders, at -60, -70 or -80. See Major 1 and m3 for what the sums leave out. |
| 3. `_displacing` skip, reopen with `startKnot` undefined | Holds, read. The flag is set on the manager around the displaced scene's teardown (`M/framework/minigame-manager.js:78-98`); the pages' abnormal close reaches the phone's `onComplete` through `_releaseParent` (`:641-651`) inside that window, so a reopen there would be ended by the stray loop. Returning early is right. `startKnot: undefined` is falsy at `M/phone-chat/phone-chat-minigame.js:548`, so the thread resumes. The plan had the merge rationale on the wrong path (m5). |
| 4. Panel only when the session is closed | Holds, read, with two corrections (m4, m6). `open` is saved in `pretext_<callId>_state` (`M/person-chat/person-chat-pretext.js:133`, `:164`), set false at finalise (`:464`), and a new call saves an open session at attach (`:698-712`). A reload mid-way through a second call therefore finds an open session and resumes. |
| 5. Plain `startMinigame` | Holds, read. A runner that is not marked suspended is ended when the phone starts (`minigame-manager.js:70-79`); its launch params carry no `onComplete` (`public/break_escape/js/systems/episode-starter.js:120-129`), the phone gets no `returnTo`, and when the call ends nothing is open, so the watcher completes `write` and reopens the runner (`M/episode-runner/episode-runner-minigame.js:1633-1657`). A reopen from the pages merges over the phone's own params, which have no `returnTo` either. |

## Major

**M1. The patience sums leave out the ring-back reply, and the weak reply has no number.** Section 3 puts the reply between the third right answer and the ask, and says the weak one "moves her a step". Run on the judge, after two misses and three right answers (value -20):

| Weak reply costs | Then the ask (-10) | Result |
|---|---|---|
| -10 | -40 | Granted on the refuses threshold itself (equality counts, `pretext-judge.js:105-116`, `:406`): the refusing icon shows as she resets the password |
| -20 (one 20-point step) | -50 | Refused. No report, no grant, and the plan has no line or branch for it |
| -30 (same as a miss) | -60 | Refused, and the pressure crosses `reports`, so the call ends through the threshold effect with outcome `walked_away` and no outcome line |

The plan's proof item says no report arrives without the value crossing the threshold "because the led sequence never sends the ask before the three checks pass". A refused ask sent twice would report through `maxRefusals` (`pretext-judge.js:429-433`), which is the forced latch that does not re-arm on the next call (`public/break_escape/js/systems/social-influence.js:439-445`, `:723-727`). So an ink that re-offers the ask after a refusal breaks "Ring again".

The working replies have the same exposure: today's `cant_callback` (`S:783-790`) is a `deflect` line at -10, and a working reply at -10 puts the two-miss grant on -40. That half is the assumption the plan's own sum already makes, so it is written into the plan (m3). The weak reply is a design choice and is not.

Fix, to go in the build brief:

- The weak reply is a technique line costing -20, offered once per call. After it Leila repeats the offer and only the two working replies remain.
- The ask is sent once per call, at -10.
- Results, all run: no misses and the weak reply, granted at +10; one miss and the weak reply, granted at -20 (wary); two misses and the weak reply, refused at -50.
- On a refused ask the ink speaks Leila's third-miss line ("I'll ring your desk line") and ends the call. It finalises as `walked_away`, which counts as a failed call (`person-chat-pretext.js:452-457`), so the kiosk panel follows and the flip's "Leila stopped and rang the desk line" is true. `maxRefusals` is never reached.
- The model test gains those three sequences and the proof gains "two misses, the weak reply, then Ring again ends at the third miss as a first call does".

## Minor (all applied to the plan)

- m1. Twelve clips nobody can play. Both scenarios have a shared chatter pool of three lines with `ttsPregenerateChatter` on (`S:101-113`; twin `:67-79`), and the batch lists every shared line under every voiced non-phone room NPC (`tts_line_extractor.rb:131-140`). The scratch run listed three chatter lines under each hidden record: 6 a scenario, 12 in all, on top of the 22. m09 does not show this because it has no shared pool. Applied: `each_chatter_line` skips records with `behavior.initiallyHidden`, with a Ruby test; the 22 stands. This is graded minor because the fix is one condition and nothing breaks without it. If the skip is not wanted, the ceiling is 34.
- m2. The validator rule reads the `.ink` source for `<speaker id>: <text>`; the Ruby test covers the batch and the endpoint. The plan's "first half-hour" check is replaced by what the scratch run showed.
- m3. Working replies cost nothing (no claim, no technique), stated beside the sum, and the model test sequences now run through the reply and the ask.
- m4. `_settleCall` (`episode-runner-minigame.js:428`, `:1359-1371`) completes `write` and skips `mfa` whenever the runner opens at `write` with an outcome set. The plan named only the watcher. Left alone it would remove the panel the moment the watcher reopened the kiosk. Step 4 now names both.
- m5. `startKnot: undefined` belongs on the `returnTo` in step 1, where the manager merges over the saved params (`minigame-manager.js:629-630`). The `onComplete` reopen in step 3 is a direct start with nothing merged; it leaves the key out and sets `suspended` false. Both now say so.
- m6. The panel rule is tightened: an outcome is recorded and is not `got_it`, and a saved session exists and is closed. A missing record reads as open (`person-chat-pretext.js:153`), so a loose test would show the panel on a first visit. Also, closing the phone does not leave a session open: it ends the call as walked away (`phone-chat-minigame.js:1976-1986`, `:1999-2002`). Only a reload or a forced conversation does.
- m7. "A wrong answer moves her one step" is true only when the misses come first. A first miss after two right answers goes from +30 to 0 with no icon change, the second shows wary, and the third ends the call from there. The three-strikes rule holds in every order. The plan now says what the icons do and asks a playtest to judge it.
- m8. `mission.json`: `estimated_duration_minutes` is 15 and should follow the new length; the CyBOK keyword "Vishing" (`:20`) stays as an index term.
- m9. Two stray backslashes in section 7 removed. Section 11 rewritten so each item says what is asked, what the plan assumes and what happens otherwise.

## Checks on the brief

- Owner direction held: the learner plays the attacker and the defender, and every "authorised exercise", "red team" and "vishing" phrase a player can see is on the removal list in section 2 (checked by a search of both scenarios, both `mission.json` files and the ink). No new stage id. Nothing is timed.
- No SecGen file or exploit guide was opened.

## Rubric (delta)

No change: 34 of 39, twin 31, from the text. F2 stays at 2 until a playtest shows no stall over 90 seconds, and m7 is one thing for that playtest to watch. A1 stays at 2 until the prompt table has been read. Useful this round: F2 again (the icon behaviour in m7 is a fairness question the rubric's stall test would surface) and F3 (checking that the weak reply has a consequence is what found Major 1).

## Unverified

- Live behaviour of every part C item, which is what the one-day proof is for: the look-up, the forced re-evaluation, the reopen paths, the panel after a reload.
- The latch behaviour around the sums. The simulation runs the judge, which is pure; the service's latching and re-arm (`social-influence.js:446-456`) were read, not run.
- That a `PhoneCallVoice` built inside the call card reaches `/tts` with the hidden record's id. The server side of that request was run; the client side was read.
- The validator run used a scratch copy outside `scenarios/`, which adds one location error to both the baseline and the modified copy. The comparison is between those two.
- Whether the client could ever pick a hidden record as a chatter speaker. The chatter skip is a batch-side change only.
- The prompt table (owner item 11).
