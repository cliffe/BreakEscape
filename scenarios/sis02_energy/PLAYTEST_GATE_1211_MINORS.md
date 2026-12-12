# sis02_energy minors from the 11 Dec deploy-gate playtest (branch sis02-minors-1212)

## Fixes

| # | Finding | Status | Cause | Change | Proof | Checks |
|---|---------|--------|-------|--------|-------|--------|
| 1 | Historian status says "Marked 23:16:00", button says 23:12 | Fixed | The mark snapped to the first false reading for the button and report, but the status used the clicked time | `scada-historian-data.js` judgeMark returns `snapTs`; new `markedMessage()` says "Marked 23:12:07 (moved from 23:17:00 to the first false reading)"; minigame stores `snapTs` | Live on :3417 (real click at 23:17:00): status, annotate line and confirm button all say 23:12 | scada-historian-data and -reveal node tests pass (reveal expectation now 23:12:07) |
| 2 | Cable pull gives no cost or evidence feedback | Fixed, live proof not done | None existed | Confirm text and Helen bark (`jump_server_isolated`, appended last, mapping 42) say the real costs: the attacker is tipped off and you lose the chance to watch what he does next. The server stays powered, so memory evidence is kept (R1 M1 replaced a first wording that said only disk was left) | Not driven live (call budget). Mapping fires on the global that already drives the isolation outcome | sis02 node tests, helen thread test count 42, validator 0 errors, mapping drift 0 |
| 3 | NIS HUD clock unexplained, no end state | Fixed, send step not proved live | Timer label was bare, no end line | Label "Notify Ofgem without undue delay" (shortened 12 Dec so it fits one line at 1280; 72 h shown in the clock), `countdownHours: 72`; Marcus `nis_send` adds an on-time and a late line, neither false in story time (R1 m1) | HUD live: "72 h left" under the new label (shot n1_hud_clock). Marcus send lines route-tested (sis02_routes r08 on time, r09 late) | ink compile, validator, dialoguelint none, sis02_routes r01-r10 pass |
| 4 | Debrief firmware/CastleTech appears from nowhere | Fixed | Debrief stated it as already known; the optional network diagram is the only earlier mention | Reframed as confirmed ("Forensics on the jump server confirmed how they got in", plus "the route marked on your network diagram" when the diagram was opened; R1 m2) | Route tests r06, r07 | as item 3 |
| 5 | Trent Water "Some water companies are" half-agrees | Fixed | Wording | Plain no plus reason, then why telling them is still right (present tense, true on every route; R1 M2) | Route tests r03 to r05 | as item 3 |
| 6 | Credits "OUTCOMES FOLLOW" shows no outcome lines | Not a code bug (unconfirmed live) | The lines exist in `credits` with conditions (cable, scope/historian, NIS sent/held/late, Trent Water). The cyber theme logs each line only as the rolling credits reach it, so an early screenshot shows the header alone | None | Not rolled live. Please confirm by letting the credits run to the end | none needed |
| 7 | Priya Triton 2017 and IEC 62443 lines dense | Fixed | One block of five lines without a pause | Split; choice "[Has that gone wrong before?]" before the Triton lines now has a second option "[Understood. What about the notifications?]" that skips them (R1 m3); teaching content kept | Route tests r01, r02 | as item 3 |
| 8 | Filing cabinet "Unlock Successful" twice | Not touched | Engine issue, separate branch toast-replay | none | n/a | n/a |

Pre-existing: `scripts/ink_runtime_check/sis02_multicall.mjs` reports 7 failures (priya/reload-mid-debrief, helen/flatline-radio-* x4, helen/dial-after-early-esd, helen/dial-before-esd-unchanged), identical on the HEAD baseline. It also needs the rendered ERB with `//` lines stripped, passed via `--scenario-json=`.

## Proposals (nothing built)

1. Priya debrief length (about 45 lines, 8 quiz-like choices, one right answer each).
   - A: cut to the five lessons the player's own choices triggered, each shown once. Cost: moderate ink rewrite, re-voicing. Gain: debrief tracks what happened.
   - B: keep it, turn the quiz choices into "what did you do and why" reflections with no wrong answer. Cost: small. Gain: less exam feel, same length.
   - C: split into two short visits (immediately, and at the end). Cost: new hub state.
   - Recommend A, with B for any choice that survives.
2. NIS "form" is one send/hold question.
   - A: three fields to confirm (what happened, what is affected, what we've done), filled from what the player found. Cost: new minigame or ink sequence.
   - B: reuse an existing form minigame (all four are in `public/break_escape/js/minigames/`: `concern-form`, `sheet-marker`, `coverage-decision-form`, `engagement-report`). `concern-form` suits best: the player builds a short report from fact chips (what, when, where, who) plus an optional conclusion chip, and its feedback favours facts over a verdict, which is the lesson of an initial notification. `sheet-marker` is a spreadsheet exercise, `engagement-report` is the SE lab's results report, and `coverage-decision-form` is an insurance-claims form, so none of those fit. Prefill the draft with at least one overclaiming entry (for example "cause: ransomware" before it is known) and require unknowns to be marked as unknown. Cost: medium to large (new config, plus an exercise-station object or a small tag hook to open concern-form from Marcus's phone; check the chip config supports a prefilled wrong entry and unknown-marked chips).
   - Option C (Marcus reads the draft back) is dropped: it is passive and teaches nothing the current choice does not.
   - Recommend B on `concern-form`. The send-now or hold choice stays, after the form.
3. Choices that change nothing (Helen "which do we believe", NIS send vs hold, patch vs defer).
   - A: give each a visible consequence in the world (a later NPC line, a room change, a credits line). Cost: per-choice scripting.
   - B: remove the ones with no consequence. Cost: small, less agency.
   - C: add cost only to send vs hold (late send already changes credits) and patch vs defer, and cut Helen's. Rejected: cutting a choice breaks the standing rule that choices cost something visible.
   - Recommend A for Helen's "which do we believe", with an in-play cost: backing the screen makes Helen hold the ESD until the hydrogen alarm, which spends the margin (the credits already carry "margin spent"). Keep C's send vs hold part (the late send already changes the debrief and credits). Patch vs defer stays a debrief hypothetical with its existing credits line as the visible outcome. Under B, keep a right answer where a choice corrects a misconception (the Trent Water NIS question is one).
4. Marcus phone "more choices" hidden below a scroll.
   - A: cap choices at four per screen and split the rest to a second node. Cost: ink edit.
   - B: make the phone choice area auto-scroll or show a "more" marker. Cost: engine/UI change.
   - Recommend A (no engine work).
5. Toast burst when the phone chat closes.
   - A: queue toasts with a short stagger. Cost: engine change, shared with the toast-replay branch.
   - B: drop duplicate toasts at source (same text within 2 s). Cost: small engine change.
   - C: leave it and fix only item 8's duplicate.
   - Recommend folding A or B into the toast-replay branch.

## R1 review fixes (sis02-minors-1212)

| Finding | Status | Change |
|---------|--------|--------|
| M1 cable cost | Fixed | Bark and confirm text rewritten: attacker tipped off, lose the chance to watch, server stays on so memory is kept (nit3 applied: "whoever", not "he") |
| M2 Trent Water Yes reply | Fixed | "Telling them is still right ... duty of care, not a NIS duty" |
| m1 NIS clock | Fixed | HUD label "no undue delay, 72 h at most"; Marcus late and on-time lines true in story time (nit1 applied) |
| m2 root_cause | Fixed | "confirmed", plus the diagram line when `network_architecture_reviewed`; the ink now declares that global |
| m3 Triton choice | Fixed | Second option skips the Triton lines |
| m4, m5 | Fixed | Proposals 2 and 3 above updated |
| m6 route coverage | Fixed | New `scripts/ink_runtime_check/sis02_routes/` (route.js plus r01 to r10) |
| nit2 IEC number | Not changed | Spoken form is a taste call, left for sign-off |
| nit4 water threshold, nit5 credits | Not changed | Reviewer said no fix needed; credits need the live look |
