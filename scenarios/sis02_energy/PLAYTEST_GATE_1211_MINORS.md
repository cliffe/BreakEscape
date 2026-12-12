# sis02_energy minors from the 11 Dec deploy-gate playtest (branch sis02-minors-1212)

## Fixes

| # | Finding | Status | Cause | Change | Proof | Checks |
|---|---------|--------|-------|--------|-------|--------|
| 1 | Historian status says "Marked 23:16:00", button says 23:12 | Fixed | The mark snapped to the first false reading for the button and report, but the status used the clicked time | `scada-historian-data.js` judgeMark returns `snapTs`; new `markedMessage()` says "Marked 23:12:07 (moved from 23:17:00 to the first false reading)"; minigame stores `snapTs` | Live on :3417 (real click at 23:17:00): status, annotate line and confirm button all say 23:12 | scada-historian-data and -reveal node tests pass (reveal expectation now 23:12:07) |
| 2 | Cable pull gives no cost or evidence feedback | Fixed, live proof not done | None existed | Confirm text now names the cost; new Helen bark on `jump_server_isolated` (appended last, mapping 42) | Not driven live (call budget). Mapping fires on the global that already drives the isolation outcome | sis02 node tests, helen thread test count 42, validator 0 errors, mapping drift 0 |
| 3 | NIS HUD clock unexplained, no end state | Fixed, send step not proved live | Timer label was bare, no end line | Label "NIS notice to Ofgem, 72 h rule", `countdownHours: 72`; Marcus `nis_send` adds a line that says the clock has stopped | HUD live: "72 h left" under the new label (shot n1_hud_clock). Marcus send line route-tested only | ink compile, validator, dialoguelint none, ink routes 0 failed |
| 4 | Debrief firmware/CastleTech appears from nowhere | Fixed | Debrief stated it as already known; the optional network diagram is the only earlier mention | Reframed as found afterwards ("Forensics worked back from the jump server afterwards") | Route test only | as item 3 |
| 5 | Trent Water "Some water companies are" half-agrees | Fixed | Wording | Plain no plus reason, then why telling them was still right | Route test only | as item 3 |
| 6 | Credits "OUTCOMES FOLLOW" shows no outcome lines | Not a code bug (unconfirmed live) | The lines exist in `credits` with conditions (cable, scope/historian, NIS sent/held/late, Trent Water). The cyber theme logs each line only as the rolling credits reach it, so an early screenshot shows the header alone | None | Not rolled live. Please confirm by letting the credits run to the end | none needed |
| 7 | Priya Triton 2017 and IEC 62443 lines dense | Fixed | One block of five lines without a pause | Split; added a choice "[Has that gone wrong before?]" before the Triton lines; teaching content kept | Route test only | as item 3 |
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
   - B: reuse the existing form-style minigame with prefilled and wrong entries to correct. Cost: medium.
   - C: keep the choice but show the draft text and let Marcus read it back. Cost: small.
   - Recommend B if a form minigame exists, otherwise C.
3. Choices that change nothing (Helen "which do we believe", NIS send vs hold, patch vs defer).
   - A: give each a visible consequence in the world (a later NPC line, a room change, a credits line). Cost: per-choice scripting.
   - B: remove the ones with no consequence. Cost: small, less agency.
   - C: add cost only to send vs hold (late send already changes credits) and patch vs defer, and cut Helen's.
   - Recommend C.
4. Marcus phone "more choices" hidden below a scroll.
   - A: cap choices at four per screen and split the rest to a second node. Cost: ink edit.
   - B: make the phone choice area auto-scroll or show a "more" marker. Cost: engine/UI change.
   - Recommend A (no engine work).
5. Toast burst when the phone chat closes.
   - A: queue toasts with a short stagger. Cost: engine change, shared with the toast-replay branch.
   - B: drop duplicate toasts at source (same text within 2 s). Cost: small engine change.
   - C: leave it and fix only item 8's duplicate.
   - Recommend folding A or B into the toast-replay branch.
