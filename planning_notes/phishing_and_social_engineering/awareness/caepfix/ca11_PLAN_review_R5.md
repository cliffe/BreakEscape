# ca11 plan review, round 5 (final delta)

Reviewed: the R4 plan (`ca11_PLAN.md` at 0250db50f) against the R4 review, the engine, the schema and the validator. Plans only; nothing was run. Short names as in the plan (`EM`, `ER`, `FV`, `V`, `S`, `T`).

Count: **0 Blocker, 0 Major, 5 minor.** All five are fixed in the R5 plan. No finding is left open.

## R4 findings

All four Majors and six minors are resolved correctly against the code.

- M1 (launch panel). `_renderLaunch` is reached only through `STAGE_COPY[stage]` (`ER:501`); `_stageCopy` merges `strings.stages.<stage>` over the default (`ER:883-888`). The default `STAGE_COPY.play` plus per-episode override is right. `strings.stages` is already in the schema (`scripts/scenario-schema.json:3357`) and takes any stage key.
- M2 (practice record). `readState` reads the drill at `EM:591`, the concern at `:594`, the privacy record at `:597`; `completeStage` at `EM:640-642`. The runner saves these as `{ ...this._readState(), drill: ... }` (`ER:1300`), so an uncleaned `practice` key is dropped on the next read. The plan's `cleanPractice` in both places is right. The `_stageCopy` chain (`ER:877-882`) and the launch chain (`ER:1294-1312`) both order by check, so putting practice first in each is enough; `concernPending` and `privacyPending` need no change.
- M3 (schema). `stages` enum at `scripts/scenario-schema.json:3133-3136` lacks `play`; `defend` rejects unknown keys. Covered by item 6.
- M4 (notepad). Table re-walked by hand with the fixed question order: three known lands on call 1; two lands on call 2 (call 1 stops at the missing one, which is then added); one lands on call 3; none cannot land. After a Payroll-row pick the pad is cleared, nothing is revealed, and two of three on the new pad land by call 3. All correct.

## Reader search: `sent.kind`

Searched `public/break_escape/js` for every reader of `sent`, `.sent`, `sent?.kind` and the state key. The only readers of the episode state's `sent` are:

- `EM:259` (`cleanSent`) and `EM:938` (`flipCall`, `kind === 'call'` guard);
- `ER:968` (`_flipMessage`, truthiness only), `ER:992` and `:1001` (kind tests), `:1008-1022` (`recordId`, `targetId`, `templateId` property reads), `:1037` and `:1058` (`templateId ?? null`), `:1570` (`sentHeld: !!s.sent`).

`flip-view.js` and `debrief-view.js` read only props. `episode-starter.js` calls `readState` only. `state-sync.js`, `mail-scheduler.js`, `doors.js` and the rest use unrelated `sent` variables. No Ruby reader exists (`app`, `lib`). With `cleanSent` keeping `{ kind: 'play' }` and the `_flipProps` branch placed before the mail path, a `play` record reaches none of the mail-record reads. Safe. Only `sentHeld` differs in effect (below, m4).

## Rulings check

(a) id `play`: present. (b) either side of `flip`, per-episode whitelist order: present. (c) `landedGlobal` required only before `flip`: present in section 7 and item 5. (e) shared `STAGE_COPY.play`, `strings.stages.play` override, `unsafeBeats` optional, out of `ATTACK_ARTEFACT_STAGES` (`V:44`; `attack_artefact_stage?` at `V:150-155` then skips attack checks), `FACILITATOR_KEYS` gains `play` (`V:580`, a literal list): present. `play` goes into `STAGES` (`V:24`), which the stage check (`V:233`) and step-label check (`V:564-573`) read.

## Notepad: signposted for a player who knows no answers?

Yes, with one gap fixed. Before the first call the screen says "Payroll will check who you are. If you can't answer, you'll hear what they asked for." The pad's own limit line says to have answers ready. The reveal names all three questions. The gap: nothing on screen said there are three calls. Fixed (m3).

## Minor findings (all fixed in the R5 plan)

- m1. `strings.facilitator` in the schema (`:3369-3378`) lists stage ids and rejects unknown keys. `FACILITATOR_KEYS` gains `play` but the schema would still reject a `play` note. Item 6 now adds it, and `play` to the stage lists in the descriptions of `strings.stages` and `strings.facilitator`.
- m2. Rule 6 said "the episode can be played again from the kiosk". No replay path exists: a reopened kiosk shows the finished state (`episode-starter.js:108-121`, `readState`), and `landedGlobal` is never written false. Reworded to one run per game; new owner item 9; the F6 note no longer claims a second go.
- m3. The number of calls was not shown on screen. Rule 6 now says the count left sits beside the Ring Payroll button from the start.
- m4. With `play` after `flip` (ca16) the `{ kind: 'play' }` record is never cleared, so the test bridge's `sentHeld` reads true through defend. Noted in the shared State bullet so tests expect it.
- m5. Section 12 rewritten to read cold: each item says what is asked, what is assumed, the alternative and a recommendation; item 1 now explains `sheet-marker`, item 4 names the two item ids, item 9 added.

## Unverified

- Nothing was run; line numbers are from 27 Nov and will move.
- The `unsafeBeats` shape and the sandbox recap's `beat` field are read from the plans, not from code (`sandboxRecap` is imported in `ER`, its source was not opened).
- Whether a kiosk reopen after completion offers any restart was judged from `episode-starter.js` and `episode-model.js` only; a hidden path in the kiosk or scenario layer was not searched.
- Seven in ten first-time players landing within three calls stays a guess until played.
- Unit tests asserting the stage-id list or schema enum (`test/js/validator-*`, `social-*episode*`) were not opened; they will need `play` added.
- The ca08, ca16 and ca17 plans were not re-read this round.
