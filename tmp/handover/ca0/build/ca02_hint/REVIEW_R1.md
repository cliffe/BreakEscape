# ca02_hint plan: review round 1

Plan: `tmp/handover/ca0/build/ca02_hint/PLAN.md` at bb77f0791 (branch feat/ca02-inbox-hint-layer). Read against main b10b2b50c engine code in this worktree.

Counts: Blocker 0, Major 6, minor 10. Three side findings verified (one real bug, two not).

## 1. Does the plan honour the owner's pick?

Yes. No owner question is needed on the mechanism. The pick text (DESIGN_R1_PICKS.md, "## ca02") reads: "drop the always-on hint (show it as a hint layer after a wrong choice or a pause). Engine default in triage-kinds.js, so every CA inbox episode." The plan implements exactly those two triggers. The 20 s figure and "carry until the next right answer" are the planner's reasonable defaults, and the plan already lists the 20 s value as an open question.

The plan goes past the pick in one direction. The pick covers "every CA inbox episode", but an engine default also changes the pre/post checks, lab_social_engineering and every test scenario. See M1.

## Major

### M1. The default reaches beyond "every CA inbox episode": the pre/post checks and lab_social_engineering
Evidence: the plan makes `mode: "layer"` the engine default for every set (PLAN §4 API) and accepts that "Pre/post checks change too" (§9 Risks). The 28 `ca_pre_*`/`ca_post_*` scenarios are the course's measuring instrument (all `feedbackMode: "end"`). "Both forms move equally" holds only for a learner who sits both forms after the deploy. Anyone with a pre check on record before the deploy gets a post check under different conditions. `lab_social_engineering` (`lab_inbox`, immediate, launched from an object with no skin, scenario.json.erb:1057/1916) belongs to another session, and its sort would lose its lines too. The plan does not mention it.
Fix: scope the default instead of making it global. In `hintPolicy(set, ctx)`, the default is `layer` only when `params.skin === 'awareness'` (set by the episode runner, episode-runner-minigame.js:1626) and the stage is not `pre`/`post`. Otherwise it is `always`. An explicit `set.verdictHints.mode` still wins. The trims already follow this precedent: episodeTrims apply "to a scored, immediate-feedback round only, never a check" (episode-runner-minigame.js:1630-1631). This still lives in triage-kinds.js as the pick asks, and it reaches exactly the CA defend rounds and ca_annual. Lab, tests and checks stay byte-identical, which also removes most of the blast-radius work. Add unit cases for skin and stage. If the owner wants the checks changed as well, that is a separate question (Q1 below).

### M2. Live proof server: :3001/:3002 will not test the branch
Evidence: PLAN §4 "Live proof (keyless server on :3001 or worktree server on :3002 ...)". :3001 serves the main checkout, so a proof there runs main's engine, not this branch. :3002 is another session's worktree server. The brief for this pass sets ports 3400 to 3499.
Fix: start a keyless server from this worktree on a free port in 3400 to 3499, with `PLAYTEST_PORT` set for `new-game.rb`. Kill only that server afterwards. Commit before each run, as the plan says.

### M3. The new test scenario needs a Mission row, and the plan does not say how it gets one
Evidence: `tools/playtest/new-game.rb:140-148` looks the mission up with `BreakEscape::Mission.find_by(name:)` and aborts when it is missing. `scenarios/test_triage_hint_layer/` is new, so it has no row. Standing rules: ask AC0 before mission rows or seeds, and never edit a game row's stored scenario.
Fix: either (a) ask AC0 for the row or seed in the plan's build order, before slice 2's live run, or (b) add the two sets and their desk objects to an existing test scenario that already has a row and no other owner, and check with AC0 which one. Keep the unit tests and the in-process overlay tests regardless, since they need no row.

### M4. Timer lifecycle gaps: Back to list, re-select, answered and choice items
Evidence (mail-reader.js): `select()` calls `onOpen` and then `render()` (lines 140-147). `back()` (lines 156-166) clears `selectedId` without calling any host hook. On phones (390x844) Back to list is the normal way between messages. Under the plan, a timer started on message A still fires after Back. It adds A to `hintShownFor` while nothing is open, so A shows its lines the moment it is reopened, without the pause. `_onOpen` (inbox-triage-minigame.js:656) also runs for answered items and choice cards. The plan clears the timer "on opening another message" but does not say what happens when the same row is opened again.
Fix:
- Start the timer only when `!this.answers.has(rec.id) && kindOf(rec) !== 'choice' && policy.afterMs > 0`, and the shown state is not already true.
- On fire, act only if `this.step === 'sort' && this.reader?.selectedId === id && !this.answers.has(id)`. Otherwise drop it without touching `hintShownFor`.
- Re-opening the same message restarts the 20 s (simplest, and it matches "a pause on a message"). State that in the plan.
- Decide the sheet case: the timer keeps running while "What made you say that?" is open. Un-hiding the spans behind the sheet is harmless, but say so and test it.
- Add tests: Back then fire (no state change, no lines on reopen); re-select restarts the timer; no timer on an answered item or a choice card; fire while the sheet is open.

### M5. The rubric claim overstates what the change does to Report
Evidence: under the awareness profile Report earns 60, full verdict marks, on every phish and every real item (triage-scoring.js:87-88). `_verdictTone` paints Report on a real item as `acceptable` even where an override cuts it to 30 (inbox-triage-minigame.js:1181-1184). Always-Report therefore stays a full-marks strategy on every set without overrides, and it never trips the wrong-choice carry. PLAN §7 says "Report stops being the default pick by reading". Hiding the line removes a reading cue but not the incentive.
Fix: rewrite §7 to say what does rise (reading the message for the call, a shorter sticky bar) and what does not (Report remains safe to spam under awareness scoring unless a set overrides it). Leave the scoring alone in this build (outside the pick). Record it as Q4 for the owner.

### M6. Side finding: ca08 e8_colleague_slip is mis-scored (real bug, separate scenario hash)
See "Side findings" below. It is Major because the course teaches the opposite in ca11.

## minor

m1. Name the real schema and validator files. Today they are `scripts/scenario-schema.json` `definitions.socialTriageSet` (`additionalProperties: false`, so the key must be added or every set using it fails) and `scripts/validate_social/triage.rb` `enum_checks` (line ~184). Check `mode` against `layer|always|off`, `afterMs` as an integer (0, or 3000 to 120000), `afterWrong` as a boolean, and reject unknown sub-keys. The validator tests are JS tests that spawn Ruby (`test/js/validator-social-triage*.test.mjs`, pattern in `validator-social-triage-ca16-knobs.test.mjs`), not a Ruby file. Also run `test/js/validator-social-schema.test.mjs` and the Rails `test/unit/scenario_schema_*` tests, which load the schema.

m2. Scheduler injection: `params.hintSchedule(fn, ms)` must return a cancel function (or the plan must add `params.hintClear`). Otherwise the fake scheduler in test 4 cannot see the clear. Keep the real path as `setTimeout`/`clearTimeout`.

m3. Add the layer state to `getTestState()` (for example `triage.verdictHintsShown: boolean` and `triage.hintPolicy`). Live proofs and bridge scripts can then assert it without DOM sniffing. This does not touch player_state.

m4. `aria-describedby` ids: build them from a per-render counter (`tri-vh-${n}-${v}`), not from raw `rec.id`, so they stay unique and valid across re-renders (`_rerender` on Show details rebuilds the row). Confirm `_hintOn(rec)` reads `hintShownFor`, so a re-render keeps the lines.

m5. Trailer section correction: `tools/video/takes/ca02/t10_inbox.mjs` does not mask `.tri-verdict-hint`. It hides the whole verdict row except in its "choice" section, where the lines show (header comment, lines 2-3). The existing renders stay valid. A re-take will show the row without lines, which is better. The CSS hides elsewhere still work. Takes using `visibility: hidden !important` keep computed visibility `hidden` on a `[hidden]` span, so ca17 t05's assertion (`m.hint.some(v => v !== 'hidden')`) passes. ca13 t05 logs `'absent'` (no assertion). ca14 t11 uses `display: none`. Takes with no hide rule (ca01 t04/t06, ca08 t04, ca12 t12r, ca15 t06b and others) are fine as long as they hold one message for under 20 s.

m6. Voicemail-only queues: `_queueInfo` sets `dropLegend: true` for `every(['voicemail'])` (inbox-triage-minigame.js:492) but draws the verdict buttons. With the layer, such a set would show no definition anywhere until the pause. No current CA set appears to be voicemail-only, but add a validator warning, or default such a set to `always`. Call and push queues are fine (the brief's "On a call:" line, line 549).

m7. Reload derivation is sound: `onProgress` saves `[...answers.values()]` in lock order (minigame:1020), and `_restoreProgress` re-inserts in that order (lines 334-344). `lastTone` from the Map's last entry therefore matches the live round, and no new saved state is added (player_state delta rule respected). Say in the plan that a restored pause state is deliberately not kept: the timer restarts on the resumed message.

m8. Recovery tone: Report on a real item counts as recovery (`acceptable`) even where the item's override makes it 30 (ca08 e8_maintenance, e8b_password_expiry, e8b_client_docs). This matches the result grid (minigame:2011). Write it down so a reviewer does not take it for a bug.

m9. CSS tests to keep green, besides `social-engine-ux1`: `test/js/se-phone-chrome-css.test.mjs:176-181` reads the `.tri-verdict .tri-verdict-hint { grid-column: 1 / -1 }` rule. The `[hidden]` guard is belt and braces: no author rule sets `display` on the span, so the UA `[hidden]` already applies.

m10. Train notes: the build touches minigame JS and CSS, so the train will run shell-x. The 33 test files that import the overlay run under `bin/test-js`. The plan's "whole suite" line covers them, but name `MERGE_BATCH=1 bin/test-js` or train-check as the gate.

## Blast radius (checked)

- CA episodes ca01 to ca20 (attack and defend), ca_annual_2027_defend: affected as intended. All are immediate. ca03 and ca12 also have `live` (ops, not triage).
- ca_pre_* / ca_post_* (28 scenarios, all `end`): affected under the plan as written. See M1.
- lab_social_engineering: `lab_inbox` is immediate and launched with no skin. Under the plan its lines hide. With the M1 scoping it is unchanged.
- lab_physical_pentest: no triage set, so unaffected. `ops_unchanged` fixtures inline the scenario as rendered at capture time and replay server-side (test/support/ops_unchanged_cases.rb:108-116), so neither a JS change nor slice 3's brief edits move them. No slice-3 episode (ca08/11/15/16/17/19) has an ops_unchanged fixture (the triage-bearing ones are ca20 and ca03).
- Test scenarios with sets (test_social_slice, test_social_p7_channels, test_social_docs_proof, test_triage_message_globals, test_ca_* and others): their bridges click `.tri-verdict[data-verdict|data-action]` and check `verdictButtons`. None reads the hint text (only `test/js/social-reuse-triage.test.mjs` contains the strings, and it reads the brief `dd`). Unchanged under M1.
- Hacktivity: `test_objectives` and `test_simple_success` have no triage (0 matches). Hacktivity's awareness tests are server-side scoring, and scoring is unchanged. Unaffected.

## Tests and proof

The unit list (tests 1 to 10) is good. Add the M4 cases and the M1 skin and stage cases. Harness copy lists: helpers in the existing `triage-kinds.js` add no import, and `test/js/social-engine-r3-triage.test.mjs:22` already copies it, so no list changes are needed. The live proof steps are right in content; fix the port (M2) and the mission row (M3). Add a step 6: lab_social_engineering's inbox (or a test scenario with no skin) still shows the lines. That is the guard for the other session.

## Side findings

1. **ca08 Report line on e8_colleague_slip and e8_maintenance.** Half right.
   - e8_maintenance (scenario.json.erb:389-411): the set's Report line "Something here is wrong. Send it to security." points away from Report on a planned-outage notice. The 30 is explained by the brief ("on an everyday item a report scores less"). Not a bug. Its `_note` ("Verifying or Reporting still score full") is stale.
   - e8_colleague_slip (lines 331-357): **real bug, in the scoring, not the line.** Reuben has sent a claims spreadsheet to the wrong client, which is a potential personal-data breach. Telling security/the DPO is the defensible call, and ca11 teaches exactly that ("A colleague's mistake with personal data still goes to the DPO"). The item scores Report 30, and its whyFine says a report "sends security a colleague's honest slip". Fix (scenario hash): drop `"verdictPoints": { "report": 30 }`. Rewrite whyFine so that helping Reuben and getting it reported both fit: a claims file at the wrong client is a data incident, and security or the DPO need to know so the client can be asked to delete it. Optionally add `truth.rightCall` ("Helping him and reporting it both fit."). Update the stale `_note` ("scores full whether Trusted ... or Reported" is true again after the fix). Validator plus a live open of the card. No voiced lines.
2. **ca11 Verify on e11_payroll_notice and e11_wychbourne_inbound (Verify 30).** Not a bug. Both carry a `verifyLine` that says the call is half the answer and that the DPO is the other half. The payroll body's "Ring us" is meant to be followed and then escalated. The hidden-by-default line reduces the pull. Slice 3's ca11 sentence covers the rule. No fix.
3. **Awareness Report scores 60 everywhere without an override.** True (triage-scoring.js:87-88), and deliberate: design 05's "reporting is never wrong", restated at inbox-triage-minigame.js:1176-1178. Not a bug. It does limit what this build can achieve (M5). Owner question Q4.

## Fairness audit and slice 3

The audit's method is sound and its at-risk list matches what I see. The brief legend already prints each set's own button meanings (`verdictAction(v, this.labels).hint`, minigame:540), so the set-specific meaning is taught once even without slice 3. Is one brief sentence enough? For ca15, ca16, ca19 and ca08 (one or two items each), yes: the sentence plus the wrong-choice carry (the first slip brings the lines back) is a fair net. For ca11 (three of its items turn on "Report = needs the DPO") and ca17 (rule-breaking requests scored as Report), the brief is read once and cannot be reopened during the sort. Make slice 3 mandatory for ca11 and ca17, not optional, and land it in the same train as slice 2, so the layer never ships without the sentences. Keep each sentence a rule, not a clue: none of the proposed ones names an item, which is right. Coordinate the order with `fix/ca-fictional-copy`, as the plan says. ca09 and ca12 need nothing.

## Owner questions still open

- Q1. Pre/post checks: keep the lines always on (recommended: the instrument stays stable across the deploy), or switch them to the layer too?
- Q2. 20 s pause default (plan's Q2). Recommended: yes.
- Q3. Slice 3 brief sentences (plan's Q3). Recommended: yes, mandatory for ca11 and ca17 and shipped with slice 2.
- Q4. (Scoring, outside this pick) Should Report on a plainly genuine item cost points more widely under awareness, so Report is not a safe default? Today only ca08, ca08 defend and a few items opt in.

The plan's Q1 (keep the brief legend) is not a genuine question. Keep it, as planned.
