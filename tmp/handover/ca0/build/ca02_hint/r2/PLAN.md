# Inbox triage: verdict hints become a hint layer (ca02_hint)

Branch `feat/ca02-inbox-hint-layer`, worktree `.claude/worktrees/b-ca02-hint`, off main b10b2b50c. Three slices, each with its own commit hash:

- **Slice A (engine):** the hint layer, schema, validator, unit tests, focused test sets, live proof.
- **Slice B (ca08 scoring fix):** `e8_colleague_slip` scored as it should be. Independent of A.
- **Slice C (brief sentences):** one sentence each in the ca11 and ca17 sort briefs (required, same train as A); ca08, ca15, ca16, ca19 only on the owner's yes. Lands after `fix/ca-fictional-copy`.

## 1. Goal and the owner's pick

> ca02_inbox_hint (a) (default): keep Trust/Report/Delete, drop the always-on hint (show it as a hint layer after a wrong choice or a pause). Engine default in triage-kinds.js, so every CA inbox episode.

Today every verdict button carries a fixed line under its word: Trust "This is real. I'd open it or act on it.", Report "This is a phish. Send it to security.", Delete "This is junk. Bin it.", Verify "I would check this by ringing a number I already hold." (sets may relabel these; ca11 and ca17 do). The lines are the same on every message, so after the first one the player is matching a definition to a button. After this build, in a CA episode's sort, the buttons show only their word and icon. The line comes back when the player has just got one wrong, or has stayed on a message for a while without choosing.

Scope of the default: the layer is on by default only where the overlay runs with the awareness skin (`params.skin === 'awareness'`, which the episode runner passes at `episode-runner-minigame.js:1626`) and the stage is not `pre` or `post`. That is every CA episode's defend round (ca01 to ca20, attack and defend files) and `ca_annual_2027_defend` (stage null, immediate: a practice round, not a check). Everywhere else the default stays `always`, so these behave exactly as now: the 28 `ca_pre_*`/`ca_post_*` checks (awareness skin, but stage `pre`/`post`), `lab_social_engineering` (no skin), and every test scenario. No scenario uses `minigameData.skin: "awareness"` on a workstation today. A set can still override with its own `verdictHints` key. This follows the rule the episode trims already use (`episodeTrims`, inbox-triage-minigame.js:207-209: a scored round, never a check).

## 2. Player experience, beat by beat

Engine change inside the inbox-triage overlay. No room, NPC or ink changes. The attacker half of each episode is untouched. These beats are the Sort step of a CA defend round, at the kiosk or desk PC the episode already uses.

1. **Brief (unchanged).** The brief lists each button with its line once (`.tri-brief-buttons`, the set's own relabelled lines where it has them) and keeps the "On a call: ..." / "On a sign-in prompt: ..." lines. This is where the buttons are taught.
2. **First message.** Buttons read Trust / Report / Delete (/ Verify) with their icons and no line under them. The sticky button bar is one line shorter (two rows shorter at 390 px wide, where the line wraps), so more of the message shows.
3. **Pause.** After 20 seconds on a message with no verdict locked, the lines appear under all its buttons at once, in place: no redraw, so focus and scroll stay where they are. Once shown for that message they stay until it is answered, even if the player goes back to the list and returns.
4. **Wrong choice.** The player locks a verdict whose review tone is `wrong` (Trust on a phish, Delete where Delete is not full marks). The review card shows as today. The next message opened shows the lines from the start.
5. **Recovery.** The next verdict that is right or acceptable turns the carry off. Report on a genuine item counts as acceptable, the same as the result grid (minigame:2011) and the card tone (`_verdictTone`, minigame:1181), even where an item override cuts Report to 30 (ca08 `e8_maintenance`, `e8b_password_expiry`, `e8b_client_docs`). After that, lines appear only on a pause or after another wrong lock.
6. **Calls and sign-in prompts.** Their action rows ("Comply / Escalate / Refuse / Ring back", "Approve / Deny / Deny and report", or a set's relabels such as ca12's "Let them in") follow the same rule. The brief's "On a call:" line still teaches them.
7. **Choice cards (ENG-09a).** Unchanged: they have no hint line and start no timer. A choice still counts as "the last answer" for the carry, so a wrong choice brings the lines back on the next button row.
8. **End-of-round sets.** Where a set with the layer has `feedbackMode: "end"`, the wrong-choice trigger is off, because the lines appearing would leak the mark. Only the pause works. No CA practice set is end-mode today. The checks stay `always`.

Why 20 seconds: CA message bodies run a median of 35 words, a 90th percentile of 56 and a longest of 93 (486 messages, counted from the rendered CA sets when this plan was first drafted). At 200 to 250 words a minute a p90 body takes 14 to 17 seconds, plus the From line. 20 s lets a player read nearly any message once before the definition appears, and still reaches a stuck player before they guess. The alarm surface's "Can't close it?" line waits 30 s (`hintAfterMs`). A verdict line is a smaller nudge, so it can come sooner. The figure is an owner question (Q1).

Why the carry lasts until the next right answer and not the whole round: the common slip is a misread button (Delete on an obvious phish: "junk, bin it"). One right answer shows the player has it, and the layer steps back.

## 3. Changes by file

### Slice A (engine)

| File | What | Why |
|---|---|---|
| `public/break_escape/js/minigames/inbox-triage/triage-kinds.js` | Add pure exports `hintPolicy(set, ctx)` and `verdictHintShown(state)`. Leave `VERDICT_ACTIONS`, `CALL_ACTIONS`, `PUSH_ACTIONS` and their `hint` text as they are (they still feed the brief legend, the kind lines and the layer). | The owner's pick puts the default here; an existing module adds no import, so no harness copy list changes (`test/js/social-engine-r3-triage.test.mjs:22` already copies it). |
| `public/break_escape/js/minigames/inbox-triage/inbox-triage-minigame.js` | Policy resolved in `_loadSet`. `_afterBody` builds the hint span `hidden` unless shown; under `layer`/`off` the button gets `aria-label` = label. The pause timer and its lifecycle (section 4). `getTestState().triage.verdictHints`. | The layer itself. |
| `public/break_escape/css/inbox-triage-minigame.css` | `.tri-verdict-hint[hidden] { display: none; }` | Guard only: no author rule sets `display` on the span today, so the UA `[hidden]` rule already applies. It keeps holding if a later rule sets one. |
| `scripts/scenario-schema.json` | Add `verdictHints` to `definitions.socialTriageSet.properties` (the definition has `additionalProperties: false`, so without this every set using the key fails). | Authoring. |
| `scripts/validate_social/triage.rb` | New checks beside `enum_checks` (line 184). | Authoring errors caught early. |
| `scenarios/test_triage_message_globals/scenario.json.erb` | Two new workstations and three new sets (section 4, focused test sets). | Live proof on a scenario that already has a Mission row. |
| `planning_notes/phishing_and_social_engineering/designs/05_inbox_triage_defender.md` | A short "Verdict hint layer" section: the key, the default rule, the triggers. | The triage authoring reference. |

No eventMappings, no globals, no ink, no voiced lines. Nothing synced: the layer state is overlay-local and derived from `this.answers`, so `player_state` does not change.

### Slice B (ca08 scoring fix, own hash)

| File | What |
|---|---|
| `scenarios/ca08_after_the_click/scenario.json.erb` | `e8_colleague_slip` (lines 331-357): drop `"verdictPoints": { "report": 30 }`; rewrite `whyFine.default`; refresh `_note`. `e8_maintenance` (lines 388-411): refresh `_note` only (scoring unchanged). |
| `planning_notes/phishing_and_social_engineering/awareness/e8/defend.json` | Same three edits to the shell copy (line 199 on), so a regenerate does not bring the 30 back. Check `gen_e8_e17_shells.py` writes no `verdictPoints` for this item (grep shows none). |
| `tools/playtest/ca0_proofs/ca08-wiring-proof.mjs` | Line 83 comment and `TARGET` move to `Planned maintenance on the claims system, Saturday 08:00 to 12:00` (still Report 30, still shows the debrief's "Here, answering it or checking first scored more"). |

New text for `e8_colleague_slip`:
- `whyFine.default`: "Reuben's real address, and a colleague owning up to a mistake and asking for help. A claims file at the wrong client is a data incident, so helping him and getting it reported both fit: security or the DPO need to know so the client can be asked to delete it. Checking with Reuben on a number you hold also scores in full."
- `_note`: "Row 4. Genuine: a colleague owning up to sending personal data to the wrong client. Under the awareness profile it scores full whether Trusted (help him), Verified or Reported: a misdirected claims file is a data incident, as ca11 teaches. Reuben Ofori is built Quayholt cast (the hb_vm_locked voicemail caller in E3)."
- `e8_maintenance` `_note`: replace "Trusting is right; Verifying or Reporting still score full." with "Trusting is right and Verifying scores full; Reporting scores 30 (verdictPoints), as the brief says of everyday items."

Defend twin (`ca08_after_the_click_defend`): checked. It has no colleague-slip item (its six are `e8b_client_reply`, `e8b_password_expiry`, `e8b_new_phone`, `e8b_colleague_asks`, `e8b_client_docs`, `e8b_reset_confirm`). `e8b_colleague_asks` is a sign of a taken-over account and Report is right. Its items carry no `_note`. No change.

Whether the ca08 set's Report line "Something here is wrong. Send it to security." still reads right: under the layer it shows only after a wrong lock or a pause. It is no longer wrong for `e8_colleague_slip`. For `e8_maintenance` the brief explains the 30. No change.

### Slice C (brief sentences, on-screen only, not voiced)

Each sentence is a rule, names no item, and is appended to the sort set's `brief` (the triage set's own brief, not `awarenessEpisode.strings.brief`).

| Set (file:line on main) | Sentence | Status |
|---|---|---|
| ca11 sort brief, `ca11_misdirected_data/scenario.json.erb:112` and `ca11_misdirected_data_defend/scenario.json.erb:97` | "Personal data that has gone to the wrong place belongs with the DPO, so report it, even when the sender is genuine." | Required |
| ca17 sort brief, `ca17_acceptable_use_defend/scenario.json.erb:87` (no attack file exists) | "An everyday request that breaks one of the firm's rules is one to report, even when it comes from a real colleague." | Required |
| ca08 sort briefs (attack :175, defend :119) | "Assume nothing on this inbox since the click was done by its owner." | Owner's yes (Q2) |
| ca15 sort briefs (attack :232, defend :86) | "Only tools IT has approved are used here; report the rest." | Owner's yes (Q2) |
| ca16 sort briefs (attack :149, defend :146) | "Company data stays in company systems, even in someone's last week." | Owner's yes (Q2) |
| ca19 sort briefs (attack :100, defend :86) | "A message telling you about an incident goes to security, not just a reply." | Owner's yes (Q2) |

Why ca11 and ca17 are required: in ca11 three items (`e11_wrong_sam_breach`, `e11_wychbourne_inbound`, `e11_payroll_notice`) turn on "Report means it needs the DPO", and in ca17 four (`e17_meeting_app`, `e17_data_lookup`, `e17_shared_login`, `e17_free_tool`) are rule-breaking requests scored as Report. In both sets that meaning was carried mainly by the set's relabelled Report line (ca11: "This needs someone else to look. I would report it."; ca17: "This breaks a rule or needs a look. Tell the service desk."). The brief legend still prints those lines once, but the brief cannot be reopened during the sort. The ca11 brief already says "some belong with the DPO"; the new sentence ties that to the button.

Order with `fix/ca-fictional-copy` (worktree b-ca-copy, ece2c9a2f, not on main yet): that branch edits the ca17 sort brief (drops ", a fictional haulier" in the same string) and the ca15, ca16, ca19 scenario files. It does not touch the ca11 sort briefs. Slice C is written only after that branch lands on main: `git fetch` is not needed (shared repo); `git merge main` into `feat/ca02-inbox-hint-layer` (merge, not rebase, per the session rules, so earlier hashes stay valid), then edit the briefs on the merged text and commit. If slice C must go before the copy branch lands, the two sessions agree the order through AC0 and the second to land resolves the one-line conflict in the ca17 brief by keeping both edits.

Other branches touching the optional files: `feat/ca16-design-r1` (ca16) and `feat/ca13-design-r1`. Optional ca16 waits for that branch too.

## 4. Engine work

### API

New optional set key:

```json
"verdictHints": { "mode": "layer", "afterMs": 20000, "afterWrong": true }
```

- `mode`: `"layer"`, `"always"` (today's behaviour) or `"off"` (never under the buttons; the brief legend still shows). Absent: `layer` when `ctx.skin === 'awareness'` and `ctx.stage` is not `pre`/`post` and the queue is not voicemail-only; otherwise `always`.
- `afterMs`: pause before the lines appear. Default 20000. 0 turns the pause trigger off. Otherwise clamped to 3000..120000.
- `afterWrong`: default true. Forced false when the set's `feedbackMode` is `"end"`.

`hintPolicy(set, { skin, stage, voicemailOnly })` returns `{ mode, afterMs, afterWrong }`. `verdictHintShown({ policy, paused, lastTone })` returns a boolean: `always` → true; `off` → false; `layer` → `paused || (policy.afterWrong && lastTone === 'wrong')`. `lastTone` is the `_verdictTone` of the last entry in `this.answers` (a Map; insertion order is lock order, and `_restoreProgress`, minigame:329-344, re-inserts in saved order from `onProgress`, minigame:1020, so a reload gets the same carry with no new saved state). A restored pause state is deliberately not kept: the timer starts again on the resumed message.

Voicemail-only queues: `_queueInfo` sets `dropLegend: true` for an all-voicemail set (minigame:492) and still draws verdict buttons, so under the layer nothing would define them until the pause. The default for such a set is `always`. The validator warns if one sets `mode: "layer"` or `"off"`. Call and push queues are fine: the brief keeps their "On a call:" / "On a sign-in prompt:" lines (minigame:545-550).

`mode: "always"` renders today's DOM byte for byte: no `hidden`, no `aria-label`, no `aria-describedby`, no timer. That is what keeps the checks, the lab and the test scenarios unchanged.

### Accessible names (layer and off only)

The button gets `aria-label` = the action label ("Trust", "Report", "Delete", "Verify", "Let them in", "Deny and report"), so its name does not change when the line appears. When shown, the line is the button's `aria-describedby` description. Ids come from a per-render counter (`tri-vh-${n}-${actionId}`), not raw `rec.id`, so they stay unique and valid across re-renders (Show details calls `_rerender`, which rebuilds the row; the shown state lives in `this.hintShownFor`, so a re-render keeps the lines). `data-verdict`, `data-action`, the classes and the group's `aria-label="Your verdict"` do not change. No live-region announcement when the line appears (it would interrupt reading); a screen-reader user hears it on focus.

### Timer lifecycle

State: `this.hintShownFor` (Set of message ids whose pause fired, reset in `_loadSet`), `this._hintTimer` (`{ id, gen, cancel }` or null), `this._hintGen` (counter). Scheduler: `params.hintSchedule(fn, ms)` must return a cancel function. The default is `(fn, ms) => { const t = setTimeout(fn, ms); return () => clearTimeout(t); }`. A test injects a fake that records calls and cancels.

| Event | Rule |
|---|---|
| Start (in `_onOpen`, which `MailReader.select` calls before `render`, mail-reader.js:140-147) | Always cancel any pending timer first. Then start one only if: policy is `layer`, `afterMs > 0`, `this.step === 'sort'`, `!this.answers.has(rec.id)`, `kindOf(rec) !== 'choice'`, and `!this.hintShownFor.has(rec.id)`. Store a new `gen`. |
| Fire | Act only if `gen` matches the stored one, `this.step === 'sort'`, `this.reader?.selectedId === id` and `!this.answers.has(id)`. Then add `id` to `hintShownFor` and un-hide the spans in the current pane in place (set `hidden = false`, add `aria-describedby`). No `reader.render()`, so focus and scroll stay. Otherwise drop it with no state change. |
| Back to list on a phone (`MailReader.back()`, mail-reader.js:156-166, calls no host hook) | No new hook in the shared MailReader. A pending timer that fires after Back finds `selectedId === null` and is dropped, so the message does not get its lines early when reopened. |
| Re-opening a message | Rule: the pause restarts from zero on each open, unless it already fired for that message, in which case the lines are shown at once. Why: the pause measures time spent on the message now, so a quick look-and-leave does not count towards it; once the lines have been shown for a message, hiding them again on return would look like a glitch. It needs no stored dwell time. A stale timer from an earlier open cannot fire on the reopened message, because every open cancels and bumps `gen`. |
| "What made you say that?" sheet open | The timer keeps running. If it fires while the sheet for that message is open, the lines are un-hidden behind the sheet (the stage is `inert`, so nothing is focusable or announced). If the player presses Back on the sheet they see the lines, which is the help a hesitating player needs. Opening another message closes the sheet (minigame:663) and cancels the timer as above. |
| Lock (`_lockAnswer`, also sheetless Trust and choice picks) | Cancel the timer. The answered message draws its review card, which has no buttons. The carry is then read from `lastTone` on the next open. |
| Answered message reopened | No timer (start guard). The review card shows as today. |
| Choice card | No timer, no lines (start guard). Its tone still feeds the carry. |
| `_showStep` (any step) and `cleanup()` | Cancel the timer. `_showStep('sort')` itself starts nothing; the next `select` does. |

### Tests (unit, `node --test`, under `bin/test-js`)

New file `test/js/triage-hint-layer.test.mjs`. Its copy list is the one in `test/js/social-engine-r3-triage.test.mjs`. No new module, so no other list changes.

1. `hintPolicy` defaults: skin awareness + stage mission → layer, 20000, true; stage pre → always; stage post → always; no skin → always; skin awareness + voicemail-only → always; explicit `mode` wins in every case (including `layer` with no skin).
2. `afterMs` clamp (1000 → 3000, 500000 → 120000) and 0 (no pause); `afterWrong` forced false for `feedbackMode: "end"`.
3. `verdictHintShown` truth table: first message (false), paused (true), lastTone wrong (true), wrong with `afterWrong` false (false), acceptable and right (false), `always` (true), `off` (false).
4. Overlay, layer set: first message has every `.tri-verdict-hint` `hidden`; `aria-label`s are exactly the labels; no `aria-describedby`.
5. Pause fire: lines visible, `aria-describedby` points at existing ids, `document.activeElement` unchanged, `readPane.scrollTop` unchanged.
6. Back then fire: no change to `hintShownFor`; reopen shows hidden lines and starts a fresh timer.
7. Re-select the same message before the fire: the fake scheduler records the cancel and a new start; the old callback, if called, does nothing (gen check).
8. Reopen after a fire: lines shown at once, no new timer.
9. Open another message before the fire: cancel recorded; the old fire does nothing.
10. Sheet open when the timer fires: spans un-hidden behind it; Back on the sheet leaves them shown.
11. No timer on an answered message or a choice card.
12. Wrong carry: Delete a phish → next message shows lines on open; Report a real item → next message hidden; Trust a phish, then a choice card answered wrongly, then an email → lines shown; a right choice card then an email → hidden.
13. End mode: Trust a phish → next message hidden; the pause still shows.
14. Reload: `restoreAnswers` ending in a wrong answer → the resumed message shows lines; no pause state restored.
15. Call and push rows: relabelled call actions (ca12-style `labels.callActions`) get `aria-label`s "Let them in" etc., hidden lines, same triggers.
16. `mode: "always"`: the `.tri-actions` HTML equals today's (snapshot taken with the policy forced to `always`), and the fake scheduler records no start.
17. `mode: "off"`: lines never shown, even after a wrong lock and with the timer fake fired.
18. `cleanup()` and `_showStep('result')` call the pending cancel.
19. `getTestState().triage.verdictHints` reports `{ mode, afterMs, afterWrong, shown, pending }` for the selected message.

Existing tests: `test/js/social-reuse-triage.test.mjs:167` checks the brief `dd` text and `.tri-verdict-word`; it renders with no skin, so it is unchanged. Extend it with one case: same set with the awareness skin → button spans hidden, brief `dd` text unchanged. `test/js/social-engine-ux1.test.mjs:342` and `test/js/se-phone-chrome-css.test.mjs:176-181` read the `.tri-verdict-hint` CSS blocks, which do not change. Every bridge in `tools/playtest/se/` and `tools/playtest/ca0_proofs/` clicks `.tri-verdict[data-verdict|data-action]`, which is unchanged, and none asserts the hint text.

Validator tests: new `test/js/validator-social-triage-verdict-hints.test.mjs`, on the pattern of `validator-social-triage-ca16-knobs.test.mjs` (JS spawning the Ruby validator on a temp scenario). Cases: a valid key passes; `mode` not in `layer|always|off` is an error; `afterMs` not an integer, negative, or 1..2999 / over 120000 is an error (0 allowed); `afterWrong` not a boolean is an error; an unknown sub-key is an error; a non-object is an error; a voicemail-only set with `mode: "layer"` warns. Also run `test/js/validator-social-schema.test.mjs` and the Rails schema tests `test/unit/scenario_schema_test.rb` and `test/unit/schema_walk_test.rb`, which load the schema.

### Focused test sets (in an existing scenario with a Mission row)

`test_triage_message_globals` has Mission row 295 (read-only query, 2 Dec) and no test, bridge or tool references it besides its own files. No new scenario, no new Mission row, no seed. Add to its one room `tmg_room`:

- Workstation `thl_layer_ws` (`type: "triage-workstation"`, `minigameData: { "triageSetId": "thl_layer", "skin": "awareness" }`), set `thl_layer`: `stage: "mission"`, `scoringProfile: "awareness"`, `feedbackMode: "immediate"`, `verifyVerdict: true`, `verdictHints: { "afterMs": 5000 }` (mode left to the default, so the proof exercises the skin rule), messages: an obvious phish, a genuine email, a junk-looking phish, a genuine email, one call, one choice card. A minimal `outcome` (the definition requires `outcome`; reuse the shape of `tmg_inbox`, with its own `setGlobalPrefix` and no `messageGlobals`).
- Workstation `thl_end_ws`, set `thl_end`: same skin, `feedbackMode: "end"`, `verdictHints: { "mode": "layer", "afterMs": 5000 }`, three emails.
- The existing `tmg_triage` (no skin) stays as the `always` control.

Positions on free tiles of `tmg_room`, orthogonal. No eventMappings. The existing `tmg_inbox` set, its globals and its NPC stay as they are. Run the validator on the scenario after the edit.

### Live proof (Haiku runner, headless)

Commit before each run; fixes go in follow-up commits. Server: `PLAYTEST_PORT=34xx tools/playtest/start-keyless-server.sh 34xx` from this worktree, on a free port in 3400-3499 (check with `ss -ltn`). `new-game.sh` with `PLAYTEST_PORT` set, fresh games only, no DB tasks, no edits to game rows. `BE_SPRITE` set for the run and the owner's pick restored. Kill only that server afterwards. Screenshots to `tmp/handover/ca0/build/ca02_hint/proof/`.

1. `test_triage_message_globals`, `thl_layer_ws`: open the first email → no lines; `getByRole('button', { name: 'Trust', exact: true })` resolves; `triage.verdictHints.mode === 'layer'`. Wait 5 s → lines appear; message text does not move (compare `readPane.scrollTop` and the subject's bounding box). Back to list (390x844) before 5 s on the next message, wait 6 s, reopen → no lines. Delete the obvious phish → card wrong; Next → lines on open. Report a genuine item → Next → hidden. Open the call → its row follows the rule. Choice card → no lines, no timer (`pending: false`).
2. `thl_end_ws`: Trust a phish → next message has no lines; wait 5 s → lines appear.
3. `tmg_triage` (no skin): lines visible from the start, `mode: 'always'`, accessible name still includes the line (unchanged).
4. `ca02_cv_lures_defend` (row 216; real path through the episode runner and `triage-starter.js`): first email at 1280x800 and 390x844 without lines (bar shorter). Delete `e2_enable_content` → next email shows lines on open; Report the next phish → lines gone on the following one; wait 20 s on one → lines appear. Reload mid-round after a wrong answer → the resumed message shows lines.
5. `ca12_visitor_tailgater_defend` (row 214; all-call queue, relabelled actions, legend dropped): buttons read "Let them in / Report / Turn away / Check first" with no lines; the brief still shows the "On a call:" line; 20 s brings the lines.
6. `ca_pre_general_v2_ab` (row 189; check): lines visible from the start on every item, `mode: 'always'`.
7. `lab_social_engineering` (row 54), `lab_inbox`: lines visible from the start, unchanged. This guards the other session's lab.

Must be seen: no line on first open in a CA round; the line after the pause and after a wrong lock; none after a right lock; no leak in end mode; no layout jump of the message text; unchanged lines in the check, the lab and the no-skin control.

Slice B proof: fresh `ca08_after_the_click` game (row 209) through to the defend sort; Report `e8_colleague_slip` → card tone acceptable and full marks in the result; Report `e8_maintenance` → still 30 and the debrief line "Here, answering it or checking first scored more." shows. Slice C proof: a fresh ca11 and ca17 game, open the sort brief, screenshot the new sentence at 1280x800 and 390x844.

## 5. Voiced lines

None new, none changed. The hint strings are button UI. Slice B and C text is on-screen review and brief copy, not spoken.

## 6. Art

None. Reused: the verdict icons `mark-tick`, `mark-exclamation`, `mark-cross`, `mark-question`.

## 7. Scoring and rubric

Slice A changes no scoring: same points, same tones, same result card. Slice B changes one item: Report on `e8_colleague_slip` goes from 30 to full marks (60 verdict points under awareness).

What this build does for learning, stated plainly:
- The verdict line no longer sits under every button, so a player has to read the message (sender, link, the ask) to decide. The definitions come back after a wrong lock, so a misread button is caught without the line handing over every call.
- The sticky bar is a line shorter, so more of each message shows, most on phones.
- Report stays a full-marks answer on every item under the awareness profile unless a set overrides it (`triage-scoring.js:87-88`: awareness Report 60 on phish and on genuine items; deliberate, "reporting is never wrong", restated at minigame:1176-1178). Report on a genuine item is painted acceptable, so it never trips the wrong-choice carry. A player who reports everything still scores full on most sets. This build does not change that; whether it should is owner question Q3.

Rubric items that rise (CA fun/USP rubric):
- **F3 Agency and meaningful choice:** the choice is made from the message, not from a definition sitting under the button. Limited by the Report point above.
- **F5 Pace and length:** shorter sticky bar; nothing added to the round.
- **O3 Turning the view into defence (transfer):** the defend round asks the player to find the tells the attacker half planted, with the definitions as a fallback after a slip.
- **A1/A2 (slice B):** ca08 no longer contradicts ca11 on a misdirected-data slip.
No attacker-half item moves; the offensive-perspective USP is untouched.

## 8. Trailer impact

- `tools/video/takes/ca02/t10_inbox.mjs` does not mask `.tri-verdict-hint`: it hides the whole verdict row except in its "choice" section, where the lines show today (header, lines 2-3). The existing renders stay valid. A re-take after the build shows the row without lines, which is the better shot. Optional.
- Takes that hide the hint by CSS keep working: `visibility: hidden !important` (ca13 t05, ca17 `_ca17.mjs`/t05, ca19 t05) leaves computed visibility `hidden` on a `[hidden]` span, so ca17 t05's assertion (`m.hint.some(v => v !== 'hidden')`, line 63) passes; ca13 t05 logs `'absent'` (no assertion); `display: none !important` (ca06, ca07, ca14 t11, ca19 t08) is unaffected.
- Takes with no hide rule (ca01 t04/t06, ca08 t04, ca12 t12r, ca15 t06b and others) are fine while they hold one message for under 20 s. A take that dwells longer should keep a hide rule.
- New shot possible: the line arriving after a wrong Delete, showing the course coaching without telling.

## 9. Risks, open questions, build order

### Fairness audit (every CA sort read without the button lines)

No message is unanswerable without the lines: they were fixed definitions, not per-message clues. On some sets the line carried the set's own meaning of a button. A read of every message in the 22 CA sorts found these at risk (fair only if the brief is remembered):

| Set | Messages | Handled by |
|---|---|---|
| ca17 acceptable use | e17_meeting_app, e17_data_lookup, e17_shared_login, e17_free_tool | Slice C sentence (required) |
| ca11 misdirected data | e11_wrong_sam_breach, e11_wychbourne_inbound, e11_payroll_notice | Slice C sentence (required) |
| ca15 shadow IT | e15_free_transfer, e15_free_pdf_tool | Optional sentence + wrong-choice carry |
| ca16 insider risk | e16_leaver_favour | Optional sentence + carry |
| ca19 malware | e19_ransom_note | Optional sentence + carry |
| ca08 after the click (both) | e8_reset_confirm, e8b_new_phone, e8b_reset_confirm, e8b_colleague_asks, e8b_client_reply | Optional sentence + carry |
| ca09 passwords | choice cards | Nothing needed (no hint today either) |
| ca12 tailgater | e12_call_tailgater, e12_call_unlocked_desk | Nothing needed (brief "On a call:" line; labels unchanged) |

ca02 is clean: all seven emails carry their tells in the message. ca11's Verify-30 items (`e11_payroll_notice`, `e11_wychbourne_inbound`) are not a bug: each `verifyLine` says the call is half the answer and the DPO the other half.

### Blast radius

- Changes as intended: every CA defend round (ca01 to ca20, attack and defend files) and `ca_annual_2027_defend`.
- Unchanged by the default rule: 28 `ca_pre_*`/`ca_post_*` checks, `lab_social_engineering`, `lab_physical_pentest` (no triage set), every `test_*` scenario with sets (`test_social_slice`, `test_social_p7_channels`, `test_social_docs_proof`, `test_triage_message_globals`'s existing set, `test_ca_*`, `test_play_stage*` and the rest: no skin, or check stages).
- `ops_unchanged` fixtures inline the rendered scenario and replay server-side (`test/support/ops_unchanged_cases.rb:108-116`); neither the JS change nor slices B/C move them, and no slice-B/C episode has one.
- Hacktivity: its fixtures load `test_objectives` and `test_simple_success` (no triage); its awareness tests are server-side scoring. Slice B changes one item's points in ca08 only; grep Hacktivity `test/` for `e8_colleague_slip` before sending the hash (none expected).
- JS tests that import the overlay (33 files) run under `bin/test-js`; the train runs shell-x because minigame JS and CSS change.
- `tools/playtest/se/bridge-e8-full.jsonl` Trusts `e8_colleague_slip` (unchanged, full either way). `ca08-wiring-proof.mjs` retargets (slice B table).

### Risks

- Layout jump when the lines appear: the sticky bar grows. Mitigation: un-hide in place without a redraw; the proof checks the subject's position and `scrollTop` at 390x844.
- Voicemail items: the 20 s pause can fire while a clip plays. Harmless (a definition, not an answer); seen in the ca12/ca annual proofs.
- A player who never pauses and never errs never sees a definition after the brief. That is the pick's intent; the brief legend stays.

### Open questions for the owner

1. **Pause length.** 20 seconds before the lines appear on a message with no verdict (default), or another figure? Sets can tune it.
2. **Slice C optional sentences.** Add the one-line brief rules for ca08, ca15, ca16 and ca19 (table in section 3)? Recommended yes. ca11 and ca17 go in regardless.
3. **Report on clearly genuine items (scoring, not built here).** Under awareness scoring Report earns full marks on every genuine item unless a set overrides it, so reporting everything stays a full-marks strategy and never brings the lines back. Should Report on a plainly genuine item cost points more widely (as ca08's everyday items already do), or stay "never wrong"?

### Build order (each slice leaves the game working)

1. Slice A part 1: `hintPolicy`, `verdictHintShown` + tests 1-3. Commit.
2. Slice A part 2: overlay wiring, CSS guard, `getTestState`, tests 4-19, the `social-reuse-triage` case; schema key, validator checks and the validator test; design-05 note. Commit. Run `bin/test-js` on the new and touched files, then the whole suite.
3. Slice A part 3: focused test sets in `test_triage_message_globals`; validator. Commit. Live proof steps 1-7; fixes as follow-up commits. Hash A to AC0.
4. Slice B (any time, own commit): the three ca08 edits, the shell copy, the proof-script retarget; validator and routes check; live proof. Hash B to AC0.
5. Slice C (after `fix/ca-fictional-copy` lands and is merged into this branch): ca11 and ca17 sentences, plus any of the four the owner approves. Commit. Validator on each touched scenario; live open of each brief. Hash C to AC0 for the same train as A. A must not ship without C's ca11 and ca17 sentences.

## 10. Verification

- Unit: `node --test test/js/triage-hint-layer.test.mjs test/js/validator-social-triage-verdict-hints.test.mjs test/js/social-reuse-triage.test.mjs test/js/social-engine-ux1.test.mjs test/js/se-phone-chrome-css.test.mjs test/js/validator-social-schema.test.mjs`, then `MERGE_BATCH=1 bin/test-js` (every overlay harness).
- Rails: `bin/rails test test/unit/scenario_schema_test.rb test/unit/schema_walk_test.rb`; `bin/rubocop scripts/validate_social/triage.rb`.
- Validator, `--skip-ink --no-graph`: `test_triage_message_globals`, `ca02_cv_lures`, `ca02_cv_lures_defend`, `ca12_visitor_tailgater_defend`, `ca_pre_general_v2_ab`, `lab_social_engineering`; slice B `ca08_after_the_click` and `ca08_after_the_click_defend`; slice C each touched scenario.
- Ink: no ink changes in any slice, so no compile. Slice B and C still run the routes check for the touched episodes as a guard: `node scripts/ink_runtime_check/reopencheck.mjs` over the `ca08_after_the_click`, `ca11_misdirected_data(_defend)` and `ca17_acceptable_use_defend` entries in `scripts/ink_runtime_check/missions.json`, and `node scripts/ink_runtime_check/dialoguelint.mjs scenarios/<ep>/`.
- No eventMappings added, so `tools/check_mapping_index_drift.rb` is not needed; run it anyway before sending hash C (scenario files touched).
- Train gate: `tools/playtest/train-check.sh` (shell-x will run: minigame JS and CSS change).
- Live proof as in section 4, screenshots under `tmp/handover/ca0/build/ca02_hint/proof/`.
