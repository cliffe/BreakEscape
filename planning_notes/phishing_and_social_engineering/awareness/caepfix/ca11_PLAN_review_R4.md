# ca11 plan review, round 4 (delta)

Reviewed: the R3 plan (`ca11_PLAN.md` at 30c637ff2) against the R3 review, the engine, the validator, the scenario files and the ca08, ca16 and ca17 plans. Plans only; nothing was run.

Short names: `P` = `ca11_PLAN.md` (R3 line numbers); `EM` = `public/break_escape/js/minigames/episode-runner/episode-model.js`; `ER` = `.../episode-runner-minigame.js`; `FV` = `.../flip-view.js`; `V` = `scripts/validate_social/awareness.rb`; `TR` = `scripts/validate_social/triage.rb`; `S` = `scenarios/ca11_misdirected_data/scenario.json.erb`.

Count: **0 Blocker, 4 Major, 6 minor.** All are fixed in the R4 plan.

## R3 findings

All eleven that needed a change are resolved in the R3 plan: B1 (one calendar, shared mailbox, `P:23-31`), M1 (`sent: { kind: 'play' }`, `cleanSent`, `playLanded`, flip branch; cites check at `ER:992`, `ER:1272`, `EM:262-264`, `FV:204`), M2 (rules by position), M3 (rules written, with the gaps below), M4 (payroll number needed), M5 (72 hours, telling the people), M6 (the fake kept), m2 (no `ATTACK_ARTEFACT_STAGES` change; `V:44`, `V:70`, `V:151-155` confirm), m3 (`messageGlobals`; `TR:268-269` and `S:164-171` confirm the id is `isPhish` and Report-only), m4, m5 (`S:201-202` right), m6, m7, m8, m10. The R3 trailer item (m9) sits in owner item 5.

## Major

**M1. The launch panel would not render.** `_renderLaunch` is reached only when `STAGE_COPY[stage]` exists (`ER:501`). `P:135` put the copy on a `play.launch` block and added no `STAGE_COPY.play`, so the stage falls through to the finished view. `_stageCopy` already merges `strings.stages.<stage>` over the default (`ER:883-888`). Fixed: default `STAGE_COPY.play`; per-episode copy in `strings.stages.play`; `play.launch` removed and the validator check moved to that key.

**M2. The practice record would be stripped on every save.** `P:146` pointed at `EM:279-311`, which holds the drill's helpers but not where its record is kept. `readState` (`EM:590-592`) and `completeStage` (`EM:640`) clean the drill's record; an uncleaned `practice` key is dropped on the next read. The practice case must also come first in `_stageCopy` (`ER:877`) and in the launch chain (`ER:1294`). Fixed in item 2.

**M3. The schema's `stages` enum was missing `play`.** `scripts/scenario-schema.json` lists the stage ids as an enum, and `defend` rejects unknown keys. `P:160` named the new blocks but not the enum or `defend.practice`'s parent. Fixed in item 6.

**M4. The notepad's first-pad cases and signposting.** Walked by hand on a row that can land: all three known lands on call 1; any two on call 2; any one on call 3; none cannot land (three calls reveal three questions, none left to use them). The plan said this only for one losing pad (`P:58`) and nothing told the player that a refused call teaches them. Also unstated: a dash on the pad, whether changing row costs a call, and whether a failed run can retry. Fixed: a table of the four cases, a line before the first call, no retry in a run, no cost for changing row, the dash does not answer. The none-known loss is intended and signposted twice (that line, and the reveal).

## minor

- m1. `V:573` and `V:580` do not both "pick it up" (`P:155`). `V:573` reads `STAGES`; `FACILITATOR_KEYS` at `V:580` is a literal list and needs `play` added by hand. Fixed; also ruled by CA0.
- m2. The flip's play branch had no aftermath list (`P:151`), but ca08 wants one after a play (`ca08_PLAN.md:143`), with `flipPlayIntro`. Shared shape now: `strings.flipPlay.landed|missed` as the lead; the aftermath list when the episode carries `flipAftermath` and the play landed. ca11 has none. ca08 should rename `flipPlayIntro` to match.
- m3. `ca17_PLAN.md:84` and `ca16_PLAN.md:81` say nothing is kept in episode state. The shared stage writes `sent: { kind: 'play' }` in every order (unread when `play` follows `flip`). Those two lines need a one-word edit when their plans next change.
- m4. The not-landed flip line ("the next caller had all three answers") invented a person. Now: somebody else on that front desk had the file open by lunchtime.
- m5. The sender task's three address-book rows were not defined (`P:74`), and why the overtime file is built from the HR export was not said. Both added.
- m6. The stage-order whitelist entry is shared with ca08 and ca17 (same order). Wording now says the first to land adds it once; ca16 adds its own.

## Notepad: winnable?

Yes. Four rows can land; one pick costs a call (Payroll); one row cannot land and is visible on the sheet. A reader who spots the dash and the department avoids both. A guesser with none known loses on purpose and is told every question. Risk target (seven in ten first-time players land) stays an untested guess; see plan section 11.

## Shared shapes

Matches ca08, ca16 and ca17 after the edits: `play` before or after `flip`; own whitelist order per episode; `landedGlobal` required only when `play` precedes `flip`; launch copy in `strings.stages.play`; `play` out of `ATTACK_ARTEFACT_STAGES`; `play` in `FACILITATOR_KEYS`; `unsafeBeats` optional param (CA0 ruling); `defend.practice` and `practice: { done }` as ca17 expects.

## Owner direction

The learner plays attacker and defender. No authorised-exercise or audit wording; the plan's grep list stands (`S:5`, `S:399`, `S:493`, `T:5`, `T:396`, `T:411`, `mission.json:3`).

## Unverified

No code was run. Line numbers are from 27 Nov. The `unsafeBeats` shape is read from the ca16 plan at 140e9ba96, not from code. Whether any other reader treats a `_defend`-less episode id or `sent.kind` oddly was not searched beyond `EM`, `ER` and `FV`.
