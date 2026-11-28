# ca16 Insider risk: plan review R5 (final delta)

Reviewed: `ca16_PLAN.md` as rewritten after R4 (commit 6dc2b6dac), branch `video/ca-trailers-15-01`, 27 Nov 2026. Plan only; nothing built, run or played. Short names as in the plan.

Counts: **0 Blocker, 0 Major, 3 minor.** All three minors are fixed in the plan in this commit. The R4 fixes hold against the code.

## R4 fixes checked

| R4 fix | Check | Result |
|---|---|---|
| `_completeWhileAway('play', { sent: { kind: 'play' } })` | `RUN:1272` does exactly this for `guess`; `completeStage` runs `cleanSent` on `patch.sent` (`EM:631`) | Mirrors correctly |
| `cleanSent` gains `kind: 'play'` | `EM:259` has the `guess` line; without a `play` line the record falls through to the mail shape and becomes an empty mail record | Right, and the plan says so |
| Flip clears `sent` | `EM:652-655`: `next.sent = null` at `stageId === 'flip'` | In ca16's order (`play` after `flip`) the `play` record is written after the clear and nothing reads it |
| Readers of `sent.kind` in `public/break_escape/js` | Only `EM:259`, `EM:938` (`call` only), `RUN:992` (`guess`), `RUN:1001` (`call`). Other `state.sent` reads use `.recordId`, `.templateId`, `.targetId` (`RUN:1008`, `:1022`, `:1037`, `:1058`) and are undefined for `play` | `play` breaks none. `RUN:968` (`_flipMessage`) is reached only from the flip. `RUN:1570` is test output. No Ruby file reads the record |
| `cleanRecapList` writes `beat` only for a string | `EM:352-361` keeps four keys; it also cleans the `assistant` list (`EM:603`, `:646`) | Correct to guard. Test pointer was wrong (m1) |
| Step strip | `step-strip.js:14-17` has no `play`; `:47` merges `stepLabels`; `:57` falls back to the raw id | Default label needed; ca16's "Their seat" covers it |
| Reopen note | `nextStage` (`EM:248-251`) returns the first stage not in `done` | A learner past the flip, or finished, is sent to `play` once. Stated in risks |
| Pointers | `childLaunch` at `EM:698`; `STAGE_IDS`/`ATTACK_STAGES` at `EM:36-37`; `STAGE_COPY` at `RUN:103`; `RUN:501-502`, `:885-887`; `index.js` imports from `:121`, registrations from `:198` | Correct |

## Findings

**m1. Wrong test pointer (fixed).** The plan cited `social-engine-batch11.test.mjs:189` as the exact recap comparison. `:189` is the debrief render test, which passes extra keys harmlessly. The exact comparison is `:213`, a `deepEqual` on one `sandboxRecap` entry. It needs the `beat` key added once `sandboxRecap` returns it. Pointer corrected.

**m2. Sign-off branch description was wrong (fixed).** The plan said the standalone completion branch (`INK:53-55`) is the one a normal run reaches. It is not. In a normal run the defend mapping sets `kit_defend_done` (`S:800-805`), and `kit_ca16_out` is only set on the step-away event (`S:833-838`). The first branch (`INK:40-51`) therefore runs on the first talk after the kiosk, and the second branch on later talks, on a talk while the sign-in scene is under way, or if `kit_defend_done` never arrived. Putting the line in both places is right, but unguarded it would play on every re-talk and could play twice in one run (mid-scene in the second branch, then again in the first). The plan now guards both copies with a new variable, `kit_ca16_offer_said`, and adds the ink route check.

**m3. Section 11 read poorly cold (fixed).** Items used shorthand ("number 5", "tap Approve", "section 7") without saying what is being decided. Rewritten: each item states the decision, what the plan assumes, and the alternative.

## Unverified

- Whether an ink variable declared only in the ink file persists across talks and reloads. Other `kit_` variables are also declared in `S:60-70`. The plan says to declare it there too if the build finds otherwise.
- `VAL` and `SCH` pointers (`VAL:24`, `:39`, `:249`, `:266-277`, `:573`, `:580`, `:737-757`; `SCH:3135`, `:3359`, `:3409-3410`) were checked in R4 and not re-opened here.
- No run, build or playtest; everything is from reading the code.
