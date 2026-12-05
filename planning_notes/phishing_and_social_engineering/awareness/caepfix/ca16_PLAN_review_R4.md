# ca16 Insider risk: plan review R4 (delta)

Reviewed: `ca16_PLAN.md` as rewritten after R3 (commit 140e9ba96), branch `video/ca-trailers-15-01`, 27 Nov 2026. Plan only; nothing built, run or played. Short names as in the plan; `INK` = `scenarios/ca16_insider_risk/ink/anjali_rao.ink`.

Counts: **0 Blocker, 2 Major, 6 minor.** All three R3 Majors and all eleven R3 minors are resolved in the R3 text. The two Majors below are new, and both are now fixed in the rewritten plan.

## R3 findings: resolved

| R3 | Check | Result |
|---|---|---|
| M1 launch panel | `RUN:501-502` falls to `_renderFinished()` without `STAGE_COPY[stage]`; `RUN:885-887` returns early without base copy | Plan adds `STAGE_COPY.play` plus `strings.stages.play`. Correct route; ruling (e) followed |
| M2 beat id | `cleanRecapList` keeps four keys (`EM:352-361`); `sandboxRecap` builds four (`EM:392-409`); key deleted when empty (`EM:645`) | Plan adds `beat` in both and the three `unsafeBeats` cases. Holds; see m1 |
| M3 two views | Plan steps 5 and 6 | Split into "board goes quiet" and a "what you couldn't see" card. Holds |
| m1 count | 3 none + 3 read + 2 replies = 8; 5 + 2 + 1 | Last card now matches |
| m2 timer | No settle timer; board on the Send press | Gone |
| m3, m4, m5 | `VAL:580` own list; reopen pointers `EM:627-630`, `:656`, `:617`; `ATTACK_ARTEFACT_STAGES` untouched | Correct |
| m6 | One new line | Right idea, wrong place (M2) |
| m7 to m11 | Description, kiosk text, asks, twice-messaging, siblings, schema | Present |

Pointers R3 left unverified, now opened:
- `minigames/index.js`: imports are `:121-195`, registrations `:198-261`, window globals to `:283`. The plan's ranges are corrected.
- `step-strip.js:47` merges `STAGE_LABELS` (`:14-17`) with `stepLabels`; `:57` falls back to the raw id. Without a default label a strip with no `stepLabels.play` would read "play".
- `strings.stages.play` passes the Ruby string checks: `string_checks` (`VAL:584-683`) never reads `strings.stages`. Schema `strings.stages` takes any stage key (`SCH:3357-3363`). The `stages` enum (`SCH:3135`) must still gain `play`.
- `childLaunch` is `EM:698-765`, not `692-760`.

## Major

**M1. The saved state is not "no new key".** The plan said the shared stage keeps nothing in state. The `guess` stage does: `_completeWhileAway('guess', { sent: { kind: 'guess' } })` (`RUN:1272`), and `cleanSent` special-cases it (`EM:259`). A `play` completion with a `sent` object that `cleanSent` does not know falls through to the mail shape (`EM:260-265`) and is stored as a record of nulls. Fix (in the plan): `play` completes with `sent: { kind: 'play' }`, and `cleanSent` gains the matching line. For ca16 the flip has already cleared `sent`, so nothing reads it afterwards (`RUN:968-996` are flip-only). A `play` before the flip would need the flip code to handle the kind; noted for that episode.

**M2. The sign-off line goes into the wrong ink branch.** `INK:42-50` is the kit branch (`kit_defend_done && ...`). A normal standalone run reaches `INK:53-55` (`episode_e16_insider_risk_defend_complete`). The R3 advice "one line after `INK:50`" would give standalone players no new line. Fix: the same line after `INK:50` and after `INK:55`; one text, one audio item.

## Minor

**m1. `cleanRecapList` also cleans the `assistant` list** (`EM:603`, `EM:646`), which has no beat. Writing an empty `beat` there would grow synced state. Write the key only when it is a string. Also update the recap-shape test (`test/js/social-engine-batch11.test.mjs:189`).

**m2. Players already past the flip.** `nextStage` returns the first stage not in `done` (`EM:248-251`), so a saved game that has passed the flip, or finished, is sent through `play` once. Harmless, not stated; now in the risks.

**m3. Pointer drift.** `childLaunch` range and the `index.js` ranges (above) corrected.

**m4. `S:1124` says "leaver-week exercise".** Not "authorised", but the owner's framing rule is cleaner without it; the plan drops the word when it edits that line. `INK:5` is a code comment; left alone.

**m5. Default launch copy is unspecified.** The shared `STAGE_COPY.play` needs words that suit any episode. The plan now suggests "Play" / "Take the other side for a moment. Close it when you are done." / "Open".

**m6. Facilitated runs.** `FACILITATOR_KEYS` gains `play` (`VAL:580`). ca16 sets no `facilitated`, so no line is required; the validator only warns when a facilitated episode lacks one (`VAL:675-677`). Left as is.

## Owner direction and CA0 rulings

| | Result |
|---|---|
| Attacker and defender | Met: sender's seat, then the concern form and inbox |
| No authorised-exercise or audit framing | Met in the plan; `S:1124` now covered (m4) |
| (a) id `play` | Met |
| (b) before or after `flip`, per-episode whitelist | Met (`VAL:39`, `:266-277`) |
| (c) `landedGlobal` only before `flip` | Met |
| (d) untimed | Met; no timer, nothing to step in tests |
| (e) shared default plus override, `unsafeBeats` optional, not in `ATTACK_ARTEFACT_STAGES`, `FACILITATOR_KEYS` | Met |
| Coordinator note: `sent: { kind: 'play' }` and the schema enum | Both in the plan (M1) |

## Rubric (projected, no play evidence)

Total 32 of 39, as the plan claims. F1, F2, F3, F4, F5, F6, A1 at 2; O1, O2, O3, O4, A2, P1 at 3. A1 stays 2 until a practitioner has read the scene. F4, F5 and F6 cannot be scored from a plan. Usefulness: O2 keeps forcing the "whose view" question; F3 anchors the personal last sentence.

## Not verified

- Nothing was run: no validator, unit test or browser.
- Trailer lines and sibling plans were not re-read this round; only the plan's own table was compared against R3.
- Whether any other place (Hacktivity course listings) holds the 15-minute duration.
