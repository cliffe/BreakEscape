# ca08 "After the click": plan review R5 (final)

Reviewed: `caepfix/ca08_PLAN.md` (R4 version, 87e1db471) against the owner's direction (the learner plays the attacker and the defender; no authorised-exercise or audit framing), CA0 rulings (a) to (e), the shared play-branch text in `ca11_PLAN.md` (b0833b378) and `ca17_PLAN.md` (886970cd8, read only).

Counts: 0 Blocker, 1 Major, 6 minor. All seven are fixed in the R5 plan. The Major is flagged for CA0 below.

`PLAN` = the R4 plan. Line numbers are the R4 file's.

## The enumeration, redone

A throwaway script (not committed) built from the plan's rules alone: the seven rules of the hour, the anchor and the seven rules of the replay.

| Figure in the plan | Plan | Script |
|---|---|---|
| Pick sequences a player can make | 545 | 545 |
| Runs with no cut-off pick | 442 | 442 (103 carry a cut-off pick) |
| Ran the length / cut short (of 442) | 230 / 212 | 230 / 212 (of 545: 230 / 315) |
| Ran the length: never rang / rang at 15:52 | 132 / 98 | 132 / 98 |
| Ran the length with a call before 15:52 | none | 0 |
| Ran the length with a cut-off pick | none | 0 |
| Cut short with no call | none | 0 |
| A full hour holds six actions | always | 230 of 230 |
| A full run with the contact send anywhere but last | none | 0 |
| No pip at all | 70 | 70; telling leaves 3 actions in 34 and 4 in 36, from 6 |
| Telling worse than password only on any tally item | 0 | 0 of 545 |
| Telling worse than letting it go on any tally item | 0 | 0 of 545 |
| The labelled replay differs from the kept run | 0 | 0 of 545 |
| All three replays show the same actions done | 191 | 191 |
| Password only: back in through the phone / does more | 240 / 59 | 240 / 59 (of 545: 293 / 97) |
| Password only, never rings, nothing named left | 0 | 0 |
| Letting it go ends in a later call, quiet fix never reported | 101 | 101 (of 545: 125) |
| **Two of the three replays share a tally** | **0** | **52 of 442, 52 of 545** |

"Telling is never worse than either other column" holds on every item in all 545 sequences. It holds by construction, as R4 said: telling and the password change both bite at anchor plus five, and nobody can know earlier than the anchor.

The landed wording is true in every landed run. Landed means no sign-out before 15:52, and in all 230 landed runs Hana either never rang or rang at 15:52 on the last move; there is no run with a call at 15:47 and a sign-out at 15:52. "You had the whole hour in Hana's account" is therefore true 230 times out of 230. The missed lead ("Hana rang the desk, and your hour ended early") is true in every cut-short run, because no run is cut short without a call.

## Major

**M1. "No two of the three replays have the same tally" is false under the tally as written, in 52 runs.** `PLAN:123`, `:132`, with `PLAN:119` behind it. Fixed in the R5 plan; CA0 to decide whether it wants a short R6.

In 52 of the 442 runs the hour is well hidden, the contact send goes last and lands at 15:52, and the colleague is the first thing Hana notices. The anchor is then 15:52. Letting it go ends "Still signed in at 15:52". The password change drops the session at 15:57, after the hour. Rule 7's tally counts minutes up to 15:52, the seven actions, the six things left, the search and the minute the desk knew. On those items the two replays are identical: 60 minutes, the same six actions, everything left, nobody told. These are best-played runs, so the test listed as acceptance in section 8 would fail on exactly the runs the scene rewards. R4's script reported 0; its tally must have held something the plan text never lists (the plan's own prose at `:132` speaks of "who is still signed in", which is not a tally item).

A second reading problem sits beside it. Rule 5's first case says that if a sign reaches Hana during the five minutes of the password change "she rings there and then. Rule 6 applies". Rule 6 puts sign-out five minutes after the call. If that replaces the password drop, the replay is identical to letting it go in 13 more runs (65 ties in all). If the password change still lands at anchor plus five, there are none.

Fix, both parts in the R5 plan:

- the tally gains one item, the minute the stranger was first signed out (by the desk or by the password change, or never), with the direction of "better" stated for every item. With it the script finds 0 ties in 545 and telling is still never worse;
- rule 5 says the password change still lands at anchor plus five when she rings part-way through it;
- a new rule 8 says what the three replays look like when the anchor is 15:52, since they run past the end of the hour (sign-out at 15:57, the stranger back at 16:07 if the phone was added).

Why R6 may not be needed: the fix is one tally item and two sentences, it changes no screen and no other figure, and it was re-run over all 545. Why CA0 might want one: the plan's guarantees are its acceptance test, and this is the second round running in which the enumeration found a claim the rules did not support.

## Minor

- m1. `PLAN:117`: letting it go says a pick that her call cut off "now finishes". That is true only when the call was at the anchor. When she rang later in the player's hour the same later call cuts it off again, which is what makes this replay equal to the kept run. Reworded.
- m2. `PLAN:120`: after the stranger gets back in and Hana rings, the plan does not say whether the next pick in the list is started and cut off or never started. It changes one log line and nothing in the tally. Now: a pick still running is cut off, and a later pick starts only if it would finish by sign-out, as in the hour.
- m3. `PLAN:138`: the X is defined "before that" for three points. A fourth exists: after a replay has played, with Continue on screen. It is a part-way close like the others (nothing is written until Continue). Said so, and the runner test list names four points.
- m4. `PLAN:148`: "(rule 7)" in 5c could now mean either list. It reads "rule 7 of the hour". Section 10 no longer says "the seven rules" for both lists.
- m5. `ca11_PLAN.md:162`: the shared play-stage item says the scene "never writes false". ca08's scene writes true or false on every finish (`PLAN:186`), and ca17's result carries whether it landed. Read as a rule of the shared branch it would clash with both. ca11's "Finishing without landing" paragraph (`:164`) already agrees with ca08 that a finished result is reported on every ending, so nothing in ca11 ties `finished` to landing. One sentence added at `:162`: writing only true is that scene's choice, and to the runner a finished result means only that the scene is over. `ca17_PLAN.md:43`, `:116` and `:128` say the same thing and were not touched.
- m6. Section 12 assumed the reader had the plan open. Rewritten so each item says what is asked, what the plan assumes and the alternative.

## The five things asked

1. **5a as the player's own log.** Clear and short. One anchor line, three buttons, each plays the player's own log forward in a few seconds, one replay on screen at a time, one sentence under it. Continue appears after the first replay, so the floor is about thirty seconds and all three fit inside the 1 to 1.5 minutes. It teaches on every kind of run: with no pip, telling cuts six actions to three or four; on the best run nothing the stranger did changes and the desk's stamps are the whole difference, which is the lesson's second point. It stays clear of ca17: no tiles, nothing set up in advance, no Run, and the material is the player's own hour, where ca17 plays two fixed visits (`ca17_PLAN.md` section 4). Ruling (d) is met in both halves of the scene.
2. **Replay rules and tally.** Complete enough to build once M1, m1 and m2 are in. I built the model from the text alone and reproduced every figure but one.
3. **The guarantee.** Above.
4. **The flip.** Aftermath on landed only, which is what `ca11_PLAN.md:145` and `:176` specify and what the guess branch does today. The missed lead carries the handover to Ayaan and his reason ("it looked like the notice IT had said was coming"), so the tone line is not lost on a cut-short hour. ca11's own missed lead does the same job in its own story. Both ca08 leads say the clock goes back to three o'clock.
5. **`finished: true`.** Set on Continue after the first replay, on every run; both globals are written at that moment, true or false. X before that writes nothing and the stage stays open with a fresh hour. Consistent with ca11 and ca17 after m5.

## Rulings and owner direction

- (a) stage id `play`: met.
- (b) per-episode whitelist order: met (section 6).
- (c) `landedGlobal` required when `play` precedes `flip`: met, and its meaning is now true in every run.
- (d) one move at a time, no Run: met, in the hour and in 5a.
- (e) shared `STAGE_COPY.play` default overridden by `strings.stages.play`; `unsafeBeats` optional and unused; `play` out of `ATTACK_ARTEFACT_STAGES`; `FACILITATOR_KEYS` and the schema's `strings.facilitator` gain `play`; `sent: { kind: 'play' }`; the practice slot's cleaner and schema entry named in owner item 6: met.
- Owner direction: met. No exercise, test or audit framing in the plan's text, and the removal list in section 2 covers the scenario, the twin, `mission.json` and the planning fragments.

## Rubric (R4 plan)

Plan-stage scores; evidence is the plan text and the enumeration, not play.

| | Plan | Mine | Evidence |
|---|---|---|---|
| F1 hook | 3 | 3 | First move inside two minutes. |
| F2 challenge | 2 | 2 | Two discoveries and a packing choice; the quiet middle is unproven. |
| F3 agency | 3 | 3 | With the R5 tally no two responses match on any of 545 sequences. Under the R4 tally 52 best runs showed two replays that differed only in lines after 15:52. |
| F4 world | 2 | 2 | Hana reacts move by move; Anjali acts on the report. |
| F5 pace | 2 | 2 | 12 to 13 minutes. |
| F6 replay | 2 | 2 | "Go again" on every end screen; unproven. |
| O1 method shown | 3 | 3 | Read, hide, spend, burn, done by the player. |
| O2 reasoning | 3 | 3 | The loud move goes last and the player learns why by losing to it. |
| O3 transfer | 3 | 3 | A quiet fix leaves something named in every run where she never rings (0 exceptions). |
| O4 tone | 3 | 3 | Hana has a reason for each pause; Ayaan's reason is on both flip leads. |
| A1 correct | 2 | 2 | Unsigned until a practitioner reads it (owner item 7). |
| A2 safe | 3 | 3 | Action names and outcomes only. |
| P1 practice | 3 | 3 | The flip no longer contradicts 5a on any run. |

Total 34 of 39 (estimate), as the plan has it.

Usefulness rows for the rubric log (the log is outside this worktree):

| Date | Run / review | Episode | Item | Finding | New? | Change | Score |
|---|---|---|---|---|---|---|---|
| 27 Nov | caepfix R5 plan review | ca08 | F3 | In 52 best-played runs the quiet fix and letting it go had the same tally; the claim that the three always differ was false as specified | No: found by the enumeration | R5 plan, first sign-out minute added to the tally, rule 8 | 3 → 3 (held) |
| 27 Nov | caepfix R5 plan review | ca08 | P1 | Checked the R4 fix: both flip leads are true in all 545 sequences | No: confirmation | none | 3 → 3 |

## Not verified

- No code or scenario line reference was re-opened this round. R4 re-opened the engine ones; the `SC` lines, the twin and `e8/*.json` lines, `AV:71`, `AV:151-156`, `AV:276`, `EM:84-123` and `EM:698` have not been checked since R3 or earlier.
- R4's script is not available, so why it reported 0 shared tallies is inferred.
- Whether a string global (`kit_ca08_response`) is accepted by the globals schema and readable from Anjali's ink was not checked.
- Whether replaying a finished episode from the kiosk resets globals (R4 m4) is still unchecked; the plan writes the landed global both ways so it does not depend on the answer.
- Timings, the fun of the quiet middle and the pitch for a first-time player are estimates until a playtest.
- ca17's R5 is running; if it changes what `finished` or the landed global mean there, the sentence added to ca11 should be read against it.
