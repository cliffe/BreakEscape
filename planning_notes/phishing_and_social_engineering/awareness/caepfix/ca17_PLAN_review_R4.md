# ca17 Acceptable use: plan review R4

Reviewed: `ca17_PLAN.md` at `92f4a6c47` (the R3 plan: an outsider's look round a shared desktop, then a week of five calls on a strip and a Run of two fixed visits). The design was read fresh. Every code line cited below was opened for this review, apart from the items listed under "Not verified".

Counts: **0 Blocker, 5 Major, 11 minor.**

Short names: `EM` = `public/break_escape/js/minigames/episode-runner/episode-model.js`; `ER` = `.../episode-runner/episode-runner-minigame.js`; `SO` = `public/break_escape/js/minigames/framework/social-overlay.js`; `PM` = `public/break_escape/js/utils/pc-monitor.js`; `V` = `scripts/validate_social/awareness.rb`; `S` = `scenarios/ca17_acceptable_use_defend/scenario.json.erb`; `AW` = `planning_notes/phishing_and_social_engineering/awareness`; `GEN` = `AW/gen_e8_e17_shells.py`; `KT` = `test/js/social-awareness-office-kit.test.mjs`; `TK` = `tools/video/takes/ca17`; `HK` = the Hacktivity repo's `db/seeds/awareness_event.rb`.

## Verdict

The R3 engineering fixes hold: the validator exception, the generator override and the kit tests were all checked against the code and the plan describes them correctly, with a few gaps (m4, m5, m11). The visit rules do what the plan says over all 32 sets of calls.

The design is where the work is. Three answers to the three questions asked:

- **Is it fun?** The look round is pleasant and the Run is a good idea. Neither asks the player to decide anything on a first pass.
- **More than one obvious answer?** No. Holding a call costs nothing, so the first week has one answer (hold all five) and the player has just been shown it. The combinations only matter in an experiment the plan makes optional (M1).
- **Is the outsider desktop a real attacker act?** It is a tour with one button. Every click pays out, the goal is one click from the start, and it cannot be done badly (M2).

The R4 plan keeps the shape and adds one decision to each half: the outsider gets one send and three things it could be spent on, one of them worthless; the week ends with three things to find out by flipping tiles and running again, each with more than one answer, and the step closes after a second Run.

## Major

**M1. The week has one obvious answer on the first pass.** Section 4 calls it a combination puzzle, but no call costs anything to hold. Straight after a look round that named every gap, the player sets five safe tiles, presses Run and reads "Both stopped at the first step". The plan's reply is an invitation to flip one tile; taking it up is optional and the step is already done. The enumeration (below) shows the puzzle that is really there: three different pairs of calls stop both visits, the caller needs two slips and the converter three. None of that is asked of the player.
Fix: after the first Run, a short list of three things to find out, each ticked when a Run shows it: one slip on its own (five ways, none lets anyone in); two calls that stop both visitors with the other three slipped (three answers); the three slips the converter needs (two answers). "Carry on" appears after the second Run with a changed strip, so every player makes at least one experiment. The validator checks each finding has at least two answers in the data.

**M2. The outsider's half has no decision.** Section 3: "no clock, no order and no score... each click answers one question". `Customers_all` sits on the desktop, so the take is two clicks from the start and nothing the player does changes the result. O1 is scored 3 for "goal and method"; the method is a button. Owner direction is that the learner plays the attacker, and here they watch one.
Fix: the outsider's converter gets one file out before the shift is back, and there are three things it could be: the customer list (on the desktop, opens for anyone signed in), the suppliers' bank details (in the Accounts shared drive, opens only because the PC is signed in as Accounts) and the week's rota (worth nothing). The player judges what is worth taking. The summary names what that pick relied on, and the two real prizes rely on different things, which is the either-or the week then tests. Taking the rota finishes the stage without landing. Still no clock, no turns and no steps.

**M3. The "left without taking it" route does not exist under the shared stage.** Section 4 and section 10 say a player who closes the desktop without the file reads the flip's missed wording. The shared `play` branch leaves the stage where it is when the scene's result is not finished (`ca11_PLAN.md:160`), so closing the desktop brings the player back to the play panel, and the missed wording is never reached.
Fix: closing with the X leaves the stage open, as the shared stage does. The scene has its own way to finish without landing: a "Log off with nothing" control, and the rota pick from M2. Both report a finished result and never set the landed global.

**M4. The outsider reads a paper note they cannot see.** Section 3's table has "Yellow note on the monitor frame: the Accounts password", learned by someone who is in through installed software, and the same table says the screen lock is "no use to you from where you sit". The frame's note is a paper note stuck to the bezel (`PM:492-498`). A reviewer from security would stop here.
Fix: the note stays on the frame and the outsider's line says they cannot read it from outside; whoever stands at the desk can. It joins the screen lock as the second thing that points at the week's second visitor. The summary's "you didn't need" list changes to match.

**M5. Hacktivity's seed tells learners the opposite.** R3 left the listing code "to be checked". Checked now (read only, `main`): no code under `app/`, `lib/` or `config/` reads the `_defend` suffix or a variant, so nothing breaks. The words do go wrong. `HK:119` gives ca17 `SPOT_IT_BRIEF` ("The spot-it version: triage the messages, calls or prompts that arrive", `HK:81`); the data-conduct course description ends "You make the everyday choices here; there is no attacker to play" (`HK:226-227`), and that course also holds ca11 and ca16, which gain a `play` stage in this batch; comments at `HK:38` and `HK:230` say ca17 has no full version.
Fix: list a Hacktivity seed wording change as an owner item (any Hacktivity edit is asked first and ships with tests). The course description is shared with ca11 and ca16 and goes to the orchestrator.

## minor

- m1. "Each visit stops at the first thing the player held" is wrong for half the strips. In 16 of the 32 sets exactly one of the sign-in and the file is held, and that held call stops nothing on its own. The Run needs a third line state: held, and passed because the other half was open.
- m2. Learners who already started or finished ca17. `readState` keeps only the `done` stages the shell still has (`EM:576-578`) and `nextStage` returns the first stage not done (`EM:242-245`). A learner with `brief, defend, debrief` done reopens the kiosk at `play`, while Nilesh (`scenarios/ca17_acceptable_use_defend/ink/nilesh_solanki.ink:21-22`) and the kiosk's finished text say it is finished. Scores and the done global are untouched. The plan says "saved state survives" and stops there.
- m3. Each measurement block records the variant (`public/break_escape/js/systems/awareness-measure.js:26, :60, :82`; `ER:1159`, `ER:1567`). ca17's blocks change from `defendOnly` to `full` on the day of the build. Any report that splits by variant moves ca17 across.
- m4. The generator list is short by three things. The brief and scope note come from the fragment's `_defendOnly` block (`GEN:907`, `:918`), so the override must say where a full ca17 reads them. `strings.defendOnly` is only shown on a defend-only run (`public/break_escape/js/minigames/episode-runner/debrief-view.js:461`), so it is dead in the new shell and its debrief lead disappears. The globals are at `GEN:930-936`; `:927-933` is partly the comment above them.
- m5. The shell is written by the generator and then dressed by the office kit (`AW/apply_training_room.py`; `GEN:988-992` skips rows marked hand-authored, and ca17's row at `AW/office_kits/episodes.json:684-695` is not). "The shell is regenerated" should name both steps.
- m6. Nilesh's welcome (`nilesh_solanki.ink:24`) says "Sort the cards into Allowed, Not allowed and Ask first, then a short inbox" and the plan keeps it word for word for the trailer's cached clip. It now leaves out the first five minutes. Acceptable (the brief panel carries the new shape), but the plan should say it chose this.
- m7. `mountPcMonitor` from a social child scene. `PM:396-398` is as cited: it needs the scene's container and a game container with a parent. Its listeners go through the scene's own `addEventListener` (`PM:523-527`), which a social overlay inherits (`SO:33`). ca17 names no `pcWallpaper`, so the frame falls back to the shared wallpaper (`PM:516-520`). The frame's CSS is scoped to `.minigame-container.pc-view` (`public/break_escape/css/pc-monitor.css:6`); whether a social overlay's container meets that selector with its own layout rules on top was not proved. The live proof in the plan covers it.
- m8. Trailer list. `TK/_ca17.mjs:52-53` and `TK/t04_sort_cards.mjs:29` are as cited and the breakage is real. Three additions: the script's Status line and Shape paragraph, `docs/video/takes_ca17.md` and `docs/video/scout/ca17_scout.md` describe a shell with no attacker; the guard's surviving phrase, "Not sure which bin", is the Ask first bin's hint (`S:465`), not intro text, so it guards only while that hint is shown on the intro alone; and the "seeded state past them" route needs the take runner to set an object-valued global, which is not shown to work.
- m9. The R3 projection of 31 is generous. As written it reads 27 (table below).
- m10. Length. With a second Run required and three finds on offer, the week is nearer 4 minutes than 3, and the episode 16.
- m11. `KT:622-630` fails any tier S shell whose strings or debrief contain "To a real attacker", and `KT:659` fails "have a word with" in its concept panel. The new play copy, flip wordings and summary panels must avoid both phrases. The plan says the tests are unaffected and does not give the constraint.

## The visit rules, walked over every set of calls

Calls: protection left on (P), converter not installed (C), own sign-in (S), file on the shared drive (F), screen locked (L). Visit one gets through when C and P are both slipped and at least one of S, F is slipped. Visit two gets through when L is slipped and at least one of S, F is slipped. All 32 sets were enumerated with a throwaway script.

| Question | Result |
|---|---|
| Does any single held call stop both visits? | No |
| Does any single slip let either visit through? | No |
| Sets where both stop / only the converter gets in / only the caller / both | 17 / 3 / 9 / 3 |
| Smallest sets of held calls that stop both | Three pairs: P+L, C+L, S+F |
| Fewest slips for the caller | Two: L with S, or L with F |
| Fewest slips for the converter | Three: P and C with S, or with F |
| Does "stop at the first held line" match the rule? | Only if a held S or F is passed when the other is open (m1) |

The plan's two claims hold. The caller is the easier visit, which fits a desk left open at lunch.

## R3 fixes checked against the code

| Claim in the R3 plan | Result |
|---|---|
| `V:283-284` rejects a full episode with a `_defend` id unless it is a check mission | Correct. A named one-id exception at that branch is enough |
| Nothing else in the validator rejects a full `_defend` shell with no attack | Correct, checked: the attack block is linted only with an attack-artefact stage (`V:71`, `V:44`); the sent-mail check returns nothing without an attack block (`V:1160-1162`); the set prefix is built from the id either way (`V:1118`); step-away is not set (`V:964-972`); ca17 has no `strings.facilitator` and is not facilitated, so `V:654-665` asks nothing |
| Stage order needs registering | Correct. `stage_orders` returns a fixed list (`V:265-277`) and `STAGES` (`V:24`) has no `play` yet; both are the shared work |
| `GEN:916`, `:919`, `:900-901`, `:902-906`, `:859-864` | Correct as cited. Globals are `:930-936` (m4). e17 is built only through `defend_only` (`GEN:987`) |
| The defend prefix survives a variant change | Correct (`EM:52`; the generator writes the same doubled prefix at `GEN:891`) |
| Kit tier S tests stay green | Correct if the row stays tier S with `attack: false` and the concept panel still equals the fragment's (`KT:652-663`), and no new string carries the layer 0 phrase (`KT:627`, m11) |
| `mountPcMonitor` needs only the two containers | Correct (`PM:396-398`); the rest is m7 |
| A social overlay has no framework X | Correct (`SO:27-29`); the themed X builder is `SO:86-91`; `PM:425-432` moves a framework X only if one exists |
| Trailer take table | Correct at the lines cited; additions in m8 |
| Hacktivity listing | No code dependency; wording is wrong after the build (M5) |

## CA0 rulings

| Ruling | In the R3 plan | R4 plan |
|---|---|---|
| (a) stage id `play` | Yes | Kept |
| (b) per-episode whitelist order | Yes, item 4 | Kept |
| (c) `landedGlobal` required when `play` precedes `flip` | Yes | Kept; set only by a real take (M2, M3) |
| (d) distinct mechanics | Strip and Run, two fixed visits; no turns | Kept. The finds use the same strip and Run |
| (e) shared `STAGE_COPY.play` with `strings.stages.play`; `unsafeBeats` optional; out of `ATTACK_ARTEFACT_STAGES`; `FACILITATOR_KEYS` gains `play`; `sent: { kind: 'play' }`; `cleanPractice` and a schema entry | All present | Kept |
| Owner: attacker and defender, no "authorised exercise" or audit framing | Present; four fragment lines and `GEN:605` listed for removal (`AW/e17/defend.json:193, 199, 218, 219` confirmed) | Kept |

## Rubric (projected, out of 3)

| | R3 claim | R3 as written | R4 plan | Evidence |
|---|---|---|---|---|
| F1 hook | 3 | 3 | 3 | A goal and a desktop to click inside two minutes |
| F2 challenge | 2 | 1 | 2 | R3: one obvious week, the experiment optional (M1). R4: a choice of what to take, and three finds with several answers each |
| F3 agency | 3 | 2 | 3 | R3: nothing the outsider does changes anything (M2). R4: the pick changes the summary and the flip; every call changes a visit |
| F4 characters | 1 | 1 | 1 | Staff by role; one exchange with Nilesh |
| F5 pace | 2 | 2 | 2 | About 16 minutes, three screen sections |
| F6 replay | 2 | 2 | 2 | Flip and Run as often as wanted, now with reasons |
| O1 goal and method | 3 | 2 | 3 | R3: the method is one button. R4: the player chooses the prize and sees what it depended on |
| O2 reasoning | 3 | 3 | 3 | Each click says what it gives and why it was open |
| O3 transfer | 3 | 3 | 3 | Each of the five calls has a visit it stops |
| O4 tone | 2 | 2 | 2 | Habits with reasons, nobody named |
| A1 accuracy | 2 | 1 | 2 | R3: the paper note read from outside (M4). R4: fixed; practitioner read still owed |
| A2 safe takeaway | 3 | 3 | 3 | Pattern level; looking and copying only |
| P1 practice | 2 | 2 | 2 | Applied unprompted on the desk just shown |
| Total | 31 | 27 | 31 | Release bar 26, no zero |

Projections from a plan. Nothing was played.

## Not verified

- Whether the frame's CSS and a social overlay's own layout sit together (m7). Needs the live proof.
- The exact regeneration command and whether any test compares generated shells byte for byte today (m5). `AW/test_office_kit.py` imports the generator, so a generator test has a home; the command was not run.
- Where the Ask first bin's hint is shown (m8).
- Whether the take runner can seed an object-valued state global (m8).
- Hacktivity was grepped (`app`, `lib`, `config`, `db/seeds`) on `main`, read only; views that build copy from course data were not read line by line, and no Hacktivity test was run.
- Fatima's `ca17_react` knot and the sort cards beyond their one-line situations were not opened.
- Whether a dispatch clerk at a firm like this could pause protection, and whether "one file out" is a fair picture of the pattern: both go to the practitioner read.

## Cross-plan notes for the orchestrator

- `ca08_PLAN.md:90` describes ca17 as a look round, a strip of five calls, Run and two fixed visits. That stays true under the R4 plan; no edit is needed.
- The data-conduct course description in Hacktivity (`HK:226-227`) says there is no attacker to play. It covers ca11, ca16 and ca17, so it is one change for the batch, not ca17's alone.
- The shared `play` spec's rule that an unfinished result leaves the stage open (`ca11_PLAN.md:160`) means every `play` scene needs its own way to finish without landing if its flip has a missed wording. ca17 now has one (M3); the other plans may want the same check.
