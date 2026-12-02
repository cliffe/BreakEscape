# Inbox triage: verdict hints become a hint layer (ca02_hint)

Branch `feat/ca02-inbox-hint-layer`, worktree `.claude/worktrees/b-ca02-hint`, off main b10b2b50c.

## 1. Goal and the owner's pick

> ca02_inbox_hint (a) (default): keep Trust/Report/Delete, drop the always-on hint (show it as a hint layer after a wrong choice or a pause). Engine default in triage-kinds.js, so every CA inbox episode.

Today every verdict button carries a fixed line under its word: Trust "This is real. I'd open it or act on it.", Report "This is a phish. Send it to security.", Delete "This is junk. Bin it." (and Verify "I would check this by ringing a number I already hold."). The lines are the same on every message, so after the first email the player is matching a definition to a button, and Report reads as the obvious pick. After this change the buttons show only their word and icon. The line comes back as a hint layer when the player has just got one wrong, or has sat on a message for a while without choosing. The verdict has to come from the message.

## 2. Player experience, beat by beat

This is an engine change inside the inbox-triage overlay. No room, NPC or ink changes. The beats below are the Sort step of any CA defend round (the attacker half of each episode is untouched).

1. **Brief (unchanged).** The brief still lists each button with its line once (`.tri-brief-buttons`), and the "On a call: ..." / "On a sign-in prompt: ..." lines stay. The brief is where the buttons are taught. It is read once, before any message is open.
2. **First message.** The player opens it. Buttons read Trust / Report / Delete (/ Verify) with their icons, no line under. The sticky button bar is about one line shorter, so more of the message shows (about 40px on desktop, more at 390px wide where the line wraps to two rows).
3. **Pause.** If 20 seconds pass on that message with no verdict locked, the lines appear under all its buttons at once. They stay for that message until it is answered.
4. **Wrong choice.** The player locks a verdict whose card tone is `wrong` (Trust on a phish, Delete on anything where Delete is not full marks). The review card shows as today. On the next message opened, the lines are there from the start.
5. **Recovery.** The next verdict that is right or acceptable (Report on a real item) turns the carry off. From then on lines appear only on a pause or after another wrong choice.
6. **End-of-round sets (all pre/post checks).** Right and wrong are not shown until the Review step, so the wrong-choice trigger is off (it would leak the mark). Only the pause trigger works.

Why 20 seconds: CA message bodies run a median 35 words, 90th percentile 56, longest 93 (486 messages across the CA sets, counted from the rendered scenarios). At an ordinary reading pace of 200 to 250 words a minute a p90 body takes 14 to 17 seconds, plus a few seconds on the From line. 20 seconds lets a player read nearly any message once before the definition appears, and still reaches a stuck player before they guess. The alarm surface's "Can't close it?" line uses 30 seconds (`hintAfterMs`); a verdict hint is a smaller nudge, so it can come sooner. Sets can tune it (below).

Why the carry lasts until a right answer and not the whole round: a player who gets one wrong may have misread a button (Delete for an obvious phish is the common case: "junk, bin it"). One right answer shows they have it, and the layer steps back so later messages are again read on their own.

## 3. Changes by file

| File | What | Why |
|---|---|---|
| `public/break_escape/js/minigames/inbox-triage/triage-kinds.js` | Add `hintPolicy(set)` and `verdictHintShown(state)` (pure, exported). Leave `VERDICT_ACTIONS`, `CALL_ACTIONS`, `PUSH_ACTIONS` text as is: the hint strings still feed the brief legend, the kind lines and the layer. | The engine default lives here; putting the helpers in an existing module adds no new import (no harness copy-list edits). |
| `public/break_escape/js/minigames/inbox-triage/inbox-triage-minigame.js` | `_afterBody`: build the hint span as today but `hidden` unless `_hintOn(rec)`; give the button `aria-label` = action label; link the span with `aria-describedby` only while shown. Pause timer started in `_onOpen`, cleared on lock, on opening another message, on `_showStep`, in `cleanup()`. Timer fire adds the id to `this.hintShownFor` and un-hides the spans in place (no `reader.render()`, so focus and scroll do not jump). `this.hintShownFor` reset per round. | The layer itself. |
| `public/break_escape/css/inbox-triage-minigame.css` | `.tri-verdict-hint[hidden] { display: none; }` (guard against the narrow grid rule). No other style changes; the `.tri-verdict-hint` block stays as is (the readability test reads it). | Hidden must really hide at every width. |
| Scenario JSON | None in slices 1 and 2. Slice 3 (optional, after `fix/ca-fictional-copy` lands): brief sentences listed in section 9. | The engine default covers every set. |

No eventMappings, no globals, no ink. Nothing is synced: the layer state is overlay-local and derived (see 4), so `player_state` does not change.

## 4. Engine work

### API

New optional set key `verdictHints` (schema: add to the triage set definition in `scenarios/` JSON schema used by `scripts/validate_scenario.rb`):

```json
"verdictHints": { "mode": "layer", "afterMs": 20000, "afterWrong": true }
```

- `mode`: `"layer"` (default), `"always"` (the old behaviour, for a set that needs it), `"off"` (never under the buttons; the brief legend still shows).
- `afterMs`: pause before the line appears; default 20000; clamp 3000 to 120000; 0 means no pause trigger.
- `afterWrong`: default true; forced false when `feedbackMode` is `"end"`.

`hintPolicy(set)` returns the normalised `{ mode, afterMs, afterWrong }`. `verdictHintShown({ policy, feedbackMode, answeredId, lastTone, pausedOn })` returns a boolean: `always` → true; `off` → false; else `pausedOn` (this message's pause fired) or (`afterWrong` and immediate mode and the tone of the most recently locked answer is `wrong`).

`lastTone` is derived from `this.answers` (a Map, insertion order is lock order) through the existing `_verdictTone`, so a reload that restores answers (`restoreAnswers`) gets the same carry with no new saved state. Choice cards have no hints and are skipped for the carry (their tone still counts as the "last answer": a wrong choice turns the carry on for the next verdict-button message).

Scope: every button row drawn by `_afterBody` (email verdicts, every non-email kind's verdicts, and the call and push action rows, which also carry fixed definitions). One rule for all rows keeps one look per concept. Choice cards are unchanged (no hint today).

### Accessible names

Today a button's accessible name is the word plus the line ("Trust This is real. I'd open it or act on it."), because the icon is `aria-hidden` and the span sits inside the button. After the change the name is the action label alone ("Trust", "Report", "Delete", "Verify", "Let them in", "Deny and report"), and it stays that way whether the line is showing or not: the button gets `aria-label` = label, and the line, when shown, is its `aria-describedby` description. The `data-verdict` / `data-action` attributes, classes `.tri-verdict`, `.tri-verdict-word`, `.tri-verdict-hint` and the group's `aria-label="Your verdict"` do not change. No live-region announcement when the line appears (it would interrupt reading); a screen-reader user hears it on focus.

### Tests (unit, `node --test`, under `bin/test-js`)

New file `test/js/triage-hint-layer.test.mjs` (copy list = the one in `test/js/social-engine-r3-triage.test.mjs`; no new module, so no other list changes):

1. `hintPolicy`: defaults; `always`/`off`; `afterMs` clamp and 0; `afterWrong` forced off for `feedbackMode: "end"` (via `verdictHintShown`).
2. `verdictHintShown` truth table: first message (false), paused (true), last tone wrong + immediate (true), last tone wrong + end (false), last tone acceptable/right (false), `always`, `off`.
3. Overlay, immediate set: open first message → every `.tri-verdict-hint` has `hidden`; button names (`aria-label`) are exactly the labels; no `aria-describedby`.
4. Pause: inject the scheduler (`params.hintSchedule = (fn, ms) => ...`, same pattern as `callbackDeps.schedule`) and fire it → lines visible, `aria-describedby` points at them, focus unchanged; fire after the message is answered → nothing; open another message before firing → the old timer is cancelled (fake scheduler records the clear).
5. Wrong carry: Delete a phish → next message shows lines on open; Report a real item (acceptable) → next message hidden again; Trust a phish then a choice card then an email → email shows lines.
6. End mode: Trust a phish in an `end` set → next message hidden; pause still shows.
7. Reload: `restoreAnswers` whose last answer is wrong → first unanswered message shows lines.
8. Call and push rows follow the same rule (ca12-style relabelled call actions: names are "Let them in", etc.).
9. `mode: "always"` renders exactly as today (lines visible, no timer started).
10. `cleanup()` and `_showStep('result')` clear the pending timer.

Existing tests to update: `test/js/social-reuse-triage.test.mjs` ("labels: verdict buttons, brief legend ...") checks only the brief `dd` text and `.tri-verdict-word`: still passes, extend it to assert the button `.tri-verdict-hint` is hidden by default. `test/js/social-engine-ux1.test.mjs` reads the `.tri-verdict-hint {}` CSS block: unchanged. Every other test and every `tools/playtest/se/bridge-*.jsonl` and `tools/playtest/ca0_proofs/*.mjs` script clicks `.tri-verdict[data-verdict|data-action=...]`, which is unchanged; none asserts the hint text (grepped `test/`, `tools/playtest/`, `scripts/`). Video take scripts in `tools/video/takes/` hide `.tri-verdict-hint` with CSS; they keep working (class kept).

Schema/validator: add `verdictHints` to the triage set schema; the validator must accept it and reject a non-object or an unknown `mode`. Ruby test in the validator's existing test file if it has triage-set cases.

### Focused test scenario

`scenarios/test_triage_hint_layer/` (scenario.json.erb + mission.json, one room, one desk PC object that starts `inbox_triage` with `triageSetId`). Two sets on two objects:
- `thl_immediate`: 4 emails (1 obvious phish, 1 real, 1 junk-looking phish, 1 real), Verify on, `verdictHints: { "afterMs": 8000 }` so the live proof does not wait 20 s; plus 1 call item to show the call row.
- `thl_end`: 3 emails, `feedbackMode: "end"`, default policy.
Run `tools/check_mapping_index_drift.rb` only if mappings are added (none planned). Check `grep -rn test_triage_hint_layer` in Hacktivity `test/` is not needed (new name).

### Live proof (keyless server on :3001 or worktree server on :3002, headless, Haiku runner)

Commit before running. Use `new-game.sh` for fresh games; no DB commands, no edits to game rows. BE_SPRITE set and restored per the scripts rule.

1. `test_triage_hint_layer`, `thl_immediate`: open first email → screenshot: no lines under the buttons; `getByRole('button', { name: 'Trust', exact: true })` resolves. Wait 8 s → lines appear; screenshot. Delete the obvious phish → card shows wrong; Next → lines already shown on open. Report the next item correctly → Next → lines hidden. Open the call → its action row follows the same rule.
2. `thl_end`: Trust a phish → next message has no lines (no leak); wait 20 s → lines appear.
3. **ca02_cv_lures defend** (real episode path through the episode runner and `triage-starter.js`): fresh game, reach the inbox, screenshot the first email at 1280x800 and 390x844 (buttons without lines, sticky bar shorter); Delete `e2_enable_content` (wrong) → next email shows lines on open; Report next phish → lines gone on the following one; wait 20 s on one → lines appear. Reload mid-round after a wrong answer → the resumed message shows lines.
4. **ca12_visitor_tailgater defend** (all-call queue, relabelled actions, legend dropped): buttons read "Let them in / Report / Turn away / Check first" with no lines; brief still shows the "On a call:" line; 20 s pause brings the lines.
5. **ca_pre_general_v2_ab** (end mode): no lines after a Trust on a phish; pause brings them.

What must be seen: no line on first open; line after the pause and after a wrong lock; none after a right lock; no leak in end mode; no layout jump of the message text when the lines appear (the bar grows downward over nothing, or the pane keeps its scroll top).

## 5. Voiced lines

None new, none changed. The hint strings are button UI, not spoken.

## 6. Art

None. Reused: existing verdict icons (`mark-tick`, `mark-exclamation`, `mark-cross`, `mark-question`).

## 7. Scoring and rubric

Scoring is unchanged (same points, same tones, same result card). Mistakes show as before, through the review card; the only new signal is that the definitions return after a wrong lock.

Rubric items that rise (the CA fun/USP rubric):
- **Decisions carry weight / meaningful choice**: the verdict is read from the message, not matched to a definition; Report stops being the default pick by reading.
- **Learning transfers / the player finds the tell**: the player must look at sender, link and ask; the layer catches a misread button without handing over the call.
- **Pacing and screen space**: the sticky bar is a line shorter, so more of each message shows, most on narrow screens.
No rubric item for the attacker half moves; the offensive-perspective USP is untouched.

## 8. Trailer impact

- ca02 t10 / t10n inbox takes masked the hint text with CSS because it gave the answer away. After the build the mask is unnecessary; the existing renders stay correct (they already hide it). A re-take is optional, not needed.
- Other takes (`tools/video/takes/ca13`, `ca14`, `ca17`, `ca19`) hide `.tri-verdict-hint`; nothing goes stale. Any future take that holds on one email for 20 s will see the lines appear: take scripts that dwell should keep their hide rule or pass `verdictHints` through a test scenario.
- New shot possible: the line arriving after a wrong Delete, to show the course coaching without telling.

## 9. Risks, open questions, build order

### Fairness audit (every CA episode set read without the button lines)

The lines were fixed definitions, so no message was answerable only through them in the sense of a per-message clue. What the lines did carry, on some sets, was the set's own meaning of a button. A Sonnet read of every message in the 22 CA episode sets (ca01 to ca20, ca08 defend, ca17 defend, ca_annual_2027_defend; defend twins share the attack set except ca08) found no message UNFAIR and these AT RISK (fair only if the brief's definition is remembered):

| Set | Messages | Why | Suggested brief sentence (slice 3) |
|---|---|---|---|
| ca17 acceptable use | e17_meeting_app, e17_data_lookup, e17_shared_login, e17_free_tool | Report is right because each breaks a rule; the set's Report line "This breaks a rule or needs a look" was the only place that said so | "Some are ordinary requests that break the rules, like a personal lookup, a shared login or an unapproved tool. Report those." |
| ca11 misdirected data | e11_wrong_sam_breach, e11_wychbourne_inbound, e11_payroll_notice | Report means "needs the DPO", from the set's line | "A colleague's mistake with personal data still goes to the DPO, even when the sender is genuine." |
| ca15 shadow IT | e15_free_transfer, e15_free_pdf_tool | not attacks; Report because tools must be approved | "Only tools IT has approved are used here; report the rest." |
| ca16 insider risk | e16_leaver_favour | needs "company data stays in company systems" | add that rule to the brief's list of three |
| ca19 malware | e19_ransom_note | a real colleague reporting an incident is scored as Report | "A message telling you about an incident goes to security, not just a reply." |
| ca08 after the click (both) | e8_reset_confirm, e8b_new_phone, e8b_reset_confirm, e8b_colleague_asks, e8b_client_reply | genuine notices of changes the account owner did not make | "Assume nothing on this inbox was done by Ayaan/Hana since the click." |
| ca09 passwords | e9_passphrase, e9_security_answer, e9_signin_ladder | choice cards, knowledge not tells; no hint today either | none (unchanged by this build) |
| ca12 tailgater | e12_call_tailgater, e12_call_unlocked_desk | visitor already inside; "Turn away" label | none for this build (labels unchanged) |

Every other message carries its own tells (lookalike domains, bank changes, enable-content, password-in-zip, secrecy, withheld numbers, push timing). ca02 is clean: all seven emails have their tells in the message.

Slice 3 touches set briefs (on-screen text, not voiced) in ca08, ca11, ca15, ca16, ca17, ca19 and their defend twins. `fix/ca-fictional-copy` (worktree b-ca-copy) edits the same briefs (ca17's "a fictional haulier"), so slice 3 goes after that branch lands, or the two sessions agree the order first.

### Found, not acted on (scoring, outside this pick)
- ca08 Report line "Something here is wrong. Send it to security." points to Report on e8_colleague_slip and e8_maintenance, where Report scores 30. Hiding it by default helps; the wrong-choice carry would show it after a mistake.
- ca11 Verify line ("ring back") on e11_payroll_notice and e11_wychbourne_inbound, where Verify is overridden to 30, and the payroll email itself says "ring us".
- Under the awareness profile Report scores 60 on every item without an override, so Report is never wrong. That is a scoring rule, not this change.

### Risks
- Layout jump when the lines appear: the sticky bar grows. Mitigation: keep the pane's `scrollTop`; the proof checks it at 390x844.
- Voicemail items: a 20 s pause can fire while the clip plays. Harmless (the line is a definition); noted for the proof.
- Pre/post checks change too (lines no longer always on). The check measure moves slightly; both forms move equally. Owner can pin `mode: "always"` on ca_pre/ca_post sets if wanted.

### Open questions for the owner
1. Keep the one-time legend on the brief screen (default yes: it is where the buttons are taught, read before any message)?
2. 20 seconds for the pause (default), or another figure?
3. Slice 3 brief sentences for ca08/11/15/16/17/19: add them (default yes, after the copy branch lands)?

### Build order (each slice leaves the game working)
1. Helpers in `triage-kinds.js` + unit tests 1 and 2. Commit.
2. Overlay wiring, CSS guard, schema key, tests 3 to 10, focused test scenario, live proof steps 1 to 5. Commit before each live run; fixes as follow-up commits.
3. (After `fix/ca-fictional-copy` lands) brief sentences in the six episode pairs; validator per scenario; ink routes are unaffected (no ink change), so only the validator and a live open of each brief.

## 10. Verification

- `bin/test-js` (whole JS suite, not just the new file: many harnesses load the overlay).
- Validator, `--skip-ink --no-graph`, on `test_triage_hint_layer`, ca02_cv_lures, ca02_cv_lures_defend, ca12_visitor_tailgater(_defend), and in slice 3 each touched episode.
- No ink change, so no ink compile or `scripts/ink_runtime_check` routes are needed for slices 1 and 2; slice 3 also touches no ink.
- Rails suite: only if the schema file is under a Rails-tested path (`bin/rails test test/` for the scenario-schema tests); `bin/rubocop` on any touched Ruby.
- Hacktivity fixtures load `test_objectives` and `test_simple_success` only; neither uses triage, so nothing there moves.
- Live proof as in section 4, screenshots kept under `tmp/handover/ca0/build/ca02_hint/proof/`.
