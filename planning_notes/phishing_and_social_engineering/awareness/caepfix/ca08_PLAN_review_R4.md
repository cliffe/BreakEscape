# ca08 "After the click": plan review R4

Reviewed: `caepfix/ca08_PLAN.md` (R3 version, on disk at b36d21a5f) against the code, the owner's direction (the learner plays the attacker and the defender; no authorised-exercise or audit framing), CA0 rulings (a) to (e), `ca11_PLAN.md` as committed at 0250db50f and as it stands now, and `ca17_PLAN.md` for the mechanic comparison only.

Counts: 0 Blocker, 6 Major, 7 minor.

Short names: `EM` = `public/break_escape/js/minigames/episode-runner/episode-model.js`; `ER` = `.../episode-runner/episode-runner-minigame.js`; `FV` = `.../episode-runner/flip-view.js`; `AV` = `scripts/validate_social/awareness.rb`; `SC` = `scenarios/ca08_after_the_click/scenario.json.erb`; `PLAN` = the R3 plan.

## The two R3 design changes

### 5a as three replays from one anchor

Re-enumerated with a throwaway script (not committed). I had to settle readings the plan leaves open; they are listed in M3 and M4 and are now written into the plan.

Two run sets:

- **442 runs that cannot be extended.** This count only reproduces when a run is a list of completed actions and a pick that Hana's call cuts off is left out. Kinds: 70 with no pip, 62 with one pip and no call, 126 with a first pip and a later call, 184 with both pips at once.
- **545 pick sequences a player can actually make**, counting a last pick that is cut off, and with nothing offered after she rings unless it finishes by sign-out. 287 of these have both pips at once; 103 carry a cut-off pick.

| Check | 442 | 545 |
|---|---|---|
| Telling is worse than password only on any count | 0 | 0 |
| Telling is worse than letting it go on any count | 0 | 0 |
| The labelled replay ("what Hana did") differs from the kept run | 0 | 0 |
| Two of the three replays have an identical tally | 0 | 0 |
| All three replays show the same list of actions done | 191 | 191 |
| Password only: the stranger gets back in through the phone | 240 | 293 |
| ... and does more after getting back in | 59 | 97 |
| Password only, she never rings, and nothing is left behind except the missing search | 0 | 0 |
| Password only, she never rings, no rule and no phone left | 30 | 68 |
| Letting it go ends in a later call while password only is never reported | 101 | 125 |

"Count" here means: minutes signed in up to 15:52; each of the seven actions done or not; each of six things left behind at the end of the afternoon (rule, phone, payment going out, other system, contacts unwarned, clients untold) plus "nobody is looking for who else"; and the minute the desk knew.

The guarantee holds. It holds by construction: telling and the password change both take effect five minutes after the anchor, so telling's list of actions done is a subset of each other replay's, and telling is the earliest the desk can know. The model test is still worth keeping, because it is the password replay's return through the phone that could break it if the shift were built differently.

The R3 Blocker is closed. The best attacker run is no longer shown a quiet fix that works: in every run where Hana changes her password and never rings, something named is left standing.

What the numbers also show:

- In 191 of 442 runs the three replays do the same actions and differ only in what is left behind, who is still signed in, and when the desk knew. That is the lesson's point 2, so it is fine, but the plan's "so they always differ" should say what differs (m2).
- In 101 of 442 runs the comparison between the other two is mixed: letting it go leads to a later call and a clean-up, while the quiet fix stopped the stranger sooner and told nobody. The plan is right to claim no order between them.

### The client's line in place of the 30-minute threshold

Sound. "Thanks Hana. I'll pay it first thing tomorrow." is a fact about one fictional client. Any call that afternoon is in time, and with no call the payment goes. No figure for how fast money moves is asserted. Two things still sit with the accuracy reviewer and the plan already lists both: the recall wording ("does not always work") and the direction of payment in the existing settlement email (`SC:253`).

## Open commit 0250db50f: the ca11 play flip

It does not draw the aftermath on the missed wording. `ca11_PLAN.md:145`: "the aftermath list only if the episode carries `flipAftermath` and the play landed"; `:175` repeats it and names ca08 as the user. The code the shared branch copies agrees: `ER:993-994` builds the aftermath only when landed, `flipAftermathFor` returns null when `landed === false` (`EM:845-846`), and the view draws it only when not missed (`FV:331`).

`PLAN:156` asks for the opposite (aftermath on both wordings) and owner item 2 (`PLAN:228`) repeats the ask. See M1. The R4 plan follows ca11.

## Major

**M1. Two plans specify the shared flip differently.** `PLAN:128-130`, `:156`, `:162`, `:228` against `ca11_PLAN.md:145`, `:175`. Whichever episode builds the shared branch first would break the other's tests. ca08 does not need the list on a cut-short hour: the missed lead already names Ayaan, and both aftermath items (the 15:08 sent email, the sign-in prompt) are rows the player meets in the triage straight afterwards. Fix: aftermath on the landed wording only, as ca11 has it; the missed lead carries the handover and one short line that Ayaan had a reason (the notice looked like one IT had said was coming), so the tone point in the aftermath intro (`SC:459`) is not lost on those runs. Owner item 2 loses its second half, and the shared work shrinks.

**M2. The landed wording is false on 98 of 442 runs, and they are the best-played ones.** `PLAN:127`, `:161`. `kit_ca08_hour_landed` is true when the run "reached the end of the hour without a sign-out", and the landed wording says "Nobody rang the desk in your hour." In 98 runs the contact send is the last move and lands at 15:52. A colleague comes over, Hana rings at 15:52, and sign-out is at 15:57. No sign-out fell inside the hour, so the global is true. 5a has just anchored on 15:52 and labelled "Tell IT now" as what Hana did; the next screen says nobody rang. Fix: define landed as "no sign-out before 15:52" and word the landed lead so it is true whether she never rang (132 runs) or rang on the last minute (98): "You had the whole hour in Hana's account." The missed lead is used on the other 212.

**M3. The replays have no rule list.** `PLAN:107-115`. The seven rules cover the hour. The three replays are prose and leave these open:

- whether the kept run includes a pick that was cut off (it must, or letting it go has nothing to add in the commonest first run);
- "her ordinary rule carries on" when both pips filled at the anchor: read literally she rings, and the replay equals telling. That is the R3 Blocker again, in 184 runs;
- what Hana does at the next sign in the password replay when no pip had filled (ordinary rule: nothing; the plan's own bracket: she rings);
- the action in progress when the session drops: lost for good, or started again after the stranger gets back in;
- what "ten minutes late" means for the picks after it, and whether a pick that would run past 15:52 happens;
- a sign that reaches her during the five minutes she is changing the password;
- what the desk does when she rings later in the other two replays. `PLAN:115` says "a late report can beat a quiet fix, and when it does the column shows it", then "Only the Tell column ever carries the desk's clean-up". Both cannot be true; a later call happens in 126 runs when letting it go;
- "on every count" (`PLAN:115`): the counts are never listed, so the guarantee cannot be written as a test.

Fix: a second numbered list for the replays and a named tally. The R4 plan has both, and they are the readings the enumeration above used.

**M4. The hour rules leave the five minutes after her call open, and 442 depends on the answer.** `PLAN:65-71`, `:75`, `:162`. Rule 1 offers any action that finishes by 15:52; rule 6 says one in progress at sign-out is lost. Nothing says whether the player may start an action after she has rung that cannot finish. Read as written there are 822 pick sequences. 442 appears only if cut-off picks are not counted, and real play produces them constantly: the plan's own opener (`PLAN:77`) has the player start a fourth action at 15:17 that is cut off at 15:25. Fix: once she has rung, the sign-out minute shows on the clock and only actions that finish by it are offered; a pick already running is cut off and stays in the log; the model tests run over all 545 pick sequences, and the plan quotes both figures.

**M5. 5a reads as a table.** `PLAN:107-115`. The text speaks of columns, counts and "switch between the three to compare", and gives no picture of the screen. Three columns of six numbers is a spreadsheet, and a comparison board that is toggled and re-run sits close to ca17's strip and Run (`ca17_PLAN.md:56-65`). In 191 runs the three would show the same action counts, so a table of counts would look identical where the lesson is strongest. Fix: the replay is the player's own log from the hour, one replay on screen at a time. Lines after the cut are struck through; the desk's stamps land on the lines above them one at a time; the password replay leaves "still there" on the rule and the phone and shows the stranger coming back. One sentence under the log. The three choices are three buttons, each plays on press, and there is no board, no side-by-side view and no Run.

**M6. The scene has no stated finish, and a cut-short hour must still complete the stage.** `PLAN:155`, `:161`. The runner completes `play` only on a normal close with `result.finished === true` (the `ER:1271` pattern), and the shared branch as ca11 describes it ties the finished result to the attempt (`ca11_PLAN.md:160-163`). A scene that ends without landing and reports nothing leaves the stage open and the player back on the launch panel. ca08's commonest first run does not land. The plan never says when the scene reports `finished`, and "a scene closed part-way keeps nothing" does not say what the X does at each point. Fix: the scene reports `finished: true` once the first 5a replay has played and the player presses Continue, on every run, landed or cut short; the landed global is written true or false at that moment, so a cut-short hour reaches the flip's missed wording. X at any earlier point (during the hour, on the stranger's count, on the 5a choice) is a part-way close: nothing is written, the stage stays open, and reopening starts a fresh hour. The player never has to fill the hour: a run ends by itself and "Take Hana's seat" is on every end screen. A runner test and a live proof step cover the cut-short route.

## Minor

- m1. `PLAN:113`: the fixed line shows "whenever the anchor is later than 14:52". The anchor is never earlier than 15:20, so the condition is always true. Say it always shows.
- m2. `PLAN:107`: "so they always differ". They differ on the tally in every run; the list of actions done is the same in 191. Say that.
- m3. `PLAN:157`: the schema's `strings.facilitator` lists stage ids and rejects unknown keys (`scripts/scenario-schema.json:3369-3378`), so `play` goes there as well as in `FACILITATOR_KEYS`. `STAGE_LABELS` (`step-strip.js:14-17`) needs a default for `play`. The default flip label is "Your message", which is wrong for ca08; `stepLabels` (`SC:433`) should name `play` and `flip`.
- m4. `PLAN:161`: a landed global written only when true would carry an earlier sitting's value into a replayed episode. Have the scene write true or false on every finished close. Whether a replay from the kiosk resets globals was not checked.
- m5. `PLAN:127-130`, `SC:457`: the player has just played to 15:52 (or 15:25) and the next heading is "it is just gone three". Say on the flip that the clock goes back.
- m6. `PLAN:232`: ruling (e) wants the practice slot's `cleanPractice` and schema entry named. The optional twin item should say it depends on them (`EM:279-311`, `EM:590-592`, `EM:640`, `EM:74`).
- m7. `PLAN:68`: every action ends on a five-minute mark from 14:52, so 15:20 always falls inside an action. The clock has to stop there to show her coming back. Worth one sentence, and it is also why nothing ever lands at 15:20 and no tie rule is needed.

## The four checks asked for

1. **Telling never worse.** Holds on 442 and on 545. Above.
2. **Seven rules complete enough to build.** The hour rules were one gap short (M4) and one definition short (M2). The replays had no list (M3), and the scene's finish was not stated (M6). With those in, two builders would write the same model; the R4 plan's enumeration figures are the acceptance test.
3. **Fun, teaches, not a spreadsheet.** The hour is fine and unchanged. 5a teaches on every kind of run: with no pip, telling at 15:20 cuts a six-action hour to three or four (70 of 70 runs); on the best run, telling changes nothing the stranger did and the desk's stamps are the whole difference. The risk was presentation (M5).
4. **Distinct from ca17.** Yes for the hour: no strip, no Run, order is the puzzle, a person reacts between moves. `ca17_PLAN.md:80` describes ca08 the same way. 5a was drifting towards a compare-and-re-run board; M5 keeps it to one log and three buttons.

## Code claims re-opened

- `unsafeBeats`: not in the code (no match under `public/break_escape/js`). It is planned shared work (`ca16_PLAN.md:95`, `:105-106`; `ca11_PLAN.md:146`). The sandbox recap it would be built from has no beat id today: `sandboxRecap` (`EM:392-409`) writes `situation`, `chosen`, `right`, `reason`, and `cleanRecapList` (`EM:352-361`) keeps only those four. ca08 has no `mistake` stage, so the param is always empty for it. `PLAN:155` ("accepts it and does not use it") is right.
- Practice slot: `EM:279-311` is the sort drill only (`drillConfigOf`, `drillPending`, `drillLaunchCopy`, `drillLaunchParams`). `ER:1294-1302` launches `sort-drill` by name and saves `drill: drillRecord(result)`. `readState` cleans `drill` and `concern` by name (`EM:590-595`) and `completeStage` does the same (`EM:640-642`), so a `practice` record without its own cleaner would be stripped. `RESERVED_STATE_KEYS` is at `EM:73-74`. `PLAN:232` is right that the slot is not built.
- Also correct as cited: `EM:36-37`, `EM:243-266` (`cleanSent` has no `play` case), `EM:652-655` (the flip clears `sent`), `ER:103-112`, `ER:501` (a stage with no `STAGE_COPY` entry falls through to the finished view), `ER:877-888`, `ER:993-994`, `ER:1265-1275`, `FV:331`, `AV:24`, `AV:39-44`, `AV:580`, `SC:423`, `SC:456-483`, `SC:492`, `SC:522`, `password-guesser-minigame.js:226-233`.

Not re-opened: `SC:25-66`, `SC:68-91`, `SC:118-121`, `SC:253`, `SC:501`, `SC:724-730`, `SC:1011-1017`, `AV:71`, `AV:151-156`, `AV:276`, `EM:84-123`, `EM:698`, the twin and `e8/*.json` line numbers, `gen_e8_e17_shells.py`, `BRAND_SET.md`.

## Rulings and owner direction

- (a) stage id `play`: met.
- (b) per-episode whitelist order: met (`PLAN:138`).
- (c) `landedGlobal` when `play` precedes `flip`: met; its meaning needed M2.
- (d) one move at a time, no Run: met in the hour; M5 keeps 5a clear of it.
- (e) `STAGE_COPY.play` default with `strings.stages.play`, optional `unsafeBeats`, out of `ATTACK_ARTEFACT_STAGES`, `FACILITATOR_KEYS`, `sent: { kind: 'play' }`: met. Schema half of the facilitator key and the practice wording: m3, m6. The finish without landing: M6.
- Owner direction: met. No exercise, test or audit framing is left in the plan's own text, and the sweep list (`PLAN:29`) covers the scenario, the twin and the fragments. "Rehearsal" in 5b is Anjali's word for saying it out loud and frames nothing as authorised.

## Rubric (R3 plan as written)

Plan-stage scores. Evidence is the plan text and the enumeration, not play.

| | Plan | Mine | Evidence |
|---|---|---|---|
| F1 hook | 3 | 3 | First move inside two minutes (`PLAN:45-47`). |
| F2 challenge | 2 | 2 | Two things to find and a packing choice. The quiet middle of a good run is unproven. |
| F3 agency | 3 | 3 | No two replays share a tally in any of 545 pick sequences; Anjali answers three choices differently. |
| F4 world | 2 | 2 | Hana reacts move by move; Anjali acts on the report. |
| F5 pace | 2 | 2 | 12 to 13 minutes against the rubric's 15 to 20. |
| F6 replay | 2 | 2 | "Go again" after a lost hour; unproven. |
| O1 method shown | 3 | 3 | Player does read, hide, spend, burn. |
| O2 reasoning | 3 | 3 | Hiding buys the hour; the loud move goes last and the player learns why by losing to it. |
| O3 transfer | 3 | 3 | The quiet fix leaves something named behind in every run where she never rings. |
| O4 tone | 3 | 3 | Hana has a reason on screen for every pause. |
| A1 correct | 2 | 2 | Unsigned. Below the bar until a practitioner signs. |
| A2 safe | 3 | 3 | Action names and outcomes only. |
| P1 practice | 3 | 2 | The outcome is contradicted on the next screen in 98 best-played runs (M2). |

Total 33 of 39 against the plan's 34. With M2 fixed the R4 plan is back at 34 (estimate). Over the 26 bar; A1 below 3 fails the accuracy condition until a practitioner signs.

Usefulness rows for the rubric log (the log is outside this worktree, so they are recorded here):

| Date | Run / review | Episode | Item | Finding | New? | Change | Score |
|---|---|---|---|---|---|---|---|
| 27 Nov | caepfix R4 plan review | ca08 | P1 | Flip says "Nobody rang" straight after 5a showed Hana ringing at 15:52, on the 98 best-played runs | No: found by the enumeration; P1 only gave it a score | R4 plan, landed defined and reworded | 2 → 3 (est.) |
| 27 Nov | caepfix R4 plan review | ca08 | F2 / F3 | 5a specified as columns of counts; in 191 runs the counts match across all three, so a table hides the lesson | Partly: the mechanic-distinctness ruling raised it, the fun lens said what to do instead | R4 plan, the player's own log replayed, one at a time | F2 2 → 2, F3 3 → 3 (protected) |
| 27 Nov | caepfix R4 plan review | ca08 | O4 | Dropping the aftermath on a cut-short hour would also drop "that was not carelessness" for Ayaan on most first runs | Yes: rubric-only; the B/M/m read saw a spec clash, not the tone line going with it | R4 plan, one reason line in the missed lead | 3 → 3 (held) |
| 27 Nov | caepfix R4 plan review | ca08 | O3 | Checked the R3 fix: no run is left where a quiet password change clears everything | No: confirmation of an earlier rubric finding | none | 3 → 3 |

## Length, buildability, cost

Length unchanged. The scene is still the largest cost and serves one episode. The fixes add rules and wording, and one presentation decision that costs less than a three-column view. The shared work shrinks by ca08's request for an aftermath on the missed flip.
