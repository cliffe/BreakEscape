# Inbox triage: verdict hints become a hint layer (ca02_hint)

Branch `feat/ca02-inbox-hint-layer`, worktree `.claude/worktrees/b-ca02-hint`, off main b10b2b50c. Three slices, each with its own commit hash:

- **Slice A (engine):** the hint layer, schema, validator, unit tests, focused test sets, live proof.
- **Slice B (ca08 scoring fix):** Report on `e8_colleague_slip` no longer marked down. Can land before or after A.
- **Slice C (brief sentences):** one sentence each in the ca11 and ca17 sort briefs (required, same train as A); ca08, ca15, ca16 and ca19 only on the owner's yes. Written after `fix/ca-fictional-copy` is merged into this branch.

## 1. Goal and the owner's pick

> ca02_inbox_hint (a) (default): keep Trust/Report/Delete, drop the always-on hint (show it as a hint layer after a wrong choice or a pause). Engine default in triage-kinds.js, so every CA inbox episode.

Today every verdict button carries a fixed line under its word: Trust "This is real. I'd open it or act on it.", Report "This is a phish. Send it to security.", Delete "This is junk. Bin it.", Verify "I would check this by ringing a number I already hold." (sets may relabel these; ca11 and ca17 do). The lines are the same on every message, so after the first one the player is matching a definition to a button. After this build, in a CA episode's sort, the buttons show only their word and icon. The line comes back when the player has just got one wrong, or has stayed on a message for a while without choosing.

### Where the default applies

The layer is on by default where the overlay runs with the awareness skin (`params.skin === 'awareness'`) and the stage is not `pre` or `post`. The skin comes from two places only: the episode runner's `_launchTriage`, which always passes `skin: 'awareness'` (episode-runner-minigame.js:1626), and a workstation's `minigameData.skin`, which no scenario sets today. The stage comes from `params.stage || set.stage || 'mission'`; CA ca00 to ca20 sets carry no stage, so they resolve to `mission`. This is the rule the episode trims already use (`episodeTrims`, inbox-triage-minigame.js:207-209: a scored round, never a check).

Gets the layer:
- Every CA episode's defend round, ca01 to ca20, attack and defend files.
- `ca_annual_2027_defend` (no stage: a practice round, not a check).
- The 18 test scenarios that model a CA episode and launch their sort through the runner: `test_ca01_panel`, `test_ca12_fallback`, `test_ca_flip_by_global`, `test_ca_office_kit`, `test_ca_office_kit_defend`, `test_ca_step_away`, `test_ca_step_aways`, `test_ca_step_aways_legacy`, `test_ca_world_hold`, `test_open_book`, `test_play_stage`, `test_play_stage_after`, `test_practice_slot`, `test_reply_board`, `test_shared_desk`, `test_sheet_marker`, `test_social_episode`, `test_takeover_clock`. None sets a pre or post stage. This is intended: they stand in for CA episodes, and their proofs should see what players see.

Keeps today's always-on lines (`always`):
- The 28 `ca_pre_*` / `ca_post_*` checks (awareness skin, stage `pre`/`post`). They are assessment: the measure must not move between the pre and post check, and the pick is about practice. The owner confirms this as Q5.
- `lab_social_engineering` (no skin, no runner), and every test scenario whose sets run on a workstation without the skin (`test_social_slice`, `test_social_p7_channels`, `test_social_docs_proof`, the existing set in `test_triage_message_globals`, and the rest).

Any set can override with its own `verdictHints` key.

## 2. Player experience, beat by beat

Engine change inside the inbox-triage overlay. No room, NPC or ink changes. The attacker half of each episode is untouched. These beats are the Sort step of a CA defend round, at the kiosk or desk PC the episode already uses.

1. **Brief (unchanged).** The brief lists each button with its line once (`.tri-brief-buttons`, with the set's own relabelled lines where it has them) and keeps the "On a call: ..." / "On a sign-in prompt: ..." lines. This is where the buttons are taught.
2. **First message.** Buttons read Trust / Report / Delete (/ Verify) with their icons and no line under them. The sticky button bar is one line shorter (two rows shorter at 390 px wide, where the line wraps), so more of the message shows.
3. **Pause.** After 20 seconds on a message with no verdict locked, the lines appear under all its buttons at once, in place: no redraw, so focus and scroll stay where they are. Once shown for that message they stay until it is answered, even if the player goes back to the list and returns.
4. **Wrong choice.** The player locks a verdict whose review tone is `wrong` (Trust on a phish, Delete where Delete is not full marks). The review card shows as today. The next message opened shows the lines from the start.
5. **Recovery.** The next verdict that is right or acceptable turns the carry off. Report on a genuine item counts as acceptable, as in the result grid (minigame:2011) and the card tone (`_verdictTone`, minigame:1181), even where an item override cuts Report to 30 (ca08 `e8_maintenance`, `e8b_password_expiry`, `e8b_client_docs`). After that, lines appear only on a pause or after another wrong lock.
6. **Calls and sign-in prompts.** Their action rows ("Comply / Escalate / Refuse / Ring back", "Approve / Deny / Deny and report", or a set's relabels such as ca12's "Let them in") follow the same rule. The brief's "On a call:" line still teaches them.
7. **Choice cards (ENG-09a).** Unchanged: they have no hint line and start no timer. A choice still counts as "the last answer" for the carry, judged right or wrong by whether the option scores full marks (`_isRight`), the same test the list badge uses for choices (`rowBadge`, minigame:291-297). So a wrong choice brings the lines back on the next button row, and a right one clears the carry.
8. **End-of-round sets.** Where a set with the layer has `feedbackMode: "end"`, the wrong-choice trigger is off, because the lines appearing would leak the mark. Only the pause works. No CA practice set is end-mode today.

Why 20 seconds: CA message bodies run a median of 35 words, a 90th percentile of 56 and a longest of 93 (486 messages across the rendered CA sets). At 200 to 250 words a minute a p90 body takes 14 to 17 seconds, plus the From line. 20 s lets a player read nearly any message once before the definition appears, and still reaches a stuck player before they guess. The alarm surface's "Can't close it?" line waits 30 s (`hintAfterMs`); a verdict line is a smaller nudge, so it can come sooner. The figure is owner question Q1.

Why the carry lasts until the next right answer and not the whole round: the common slip is a misread button (Delete on an obvious phish: "junk, bin it"). One right answer shows the player has it, and the layer steps back.

## 3. Changes by file

### Slice A (engine)

| File | What | Why |
|---|---|---|
| `public/break_escape/js/minigames/inbox-triage/triage-kinds.js` | Add pure exports `hintPolicy(set, ctx)`, `verdictHintShown(state)` and `defaultHintSchedule(fn, ms)`. Leave `VERDICT_ACTIONS`, `CALL_ACTIONS`, `PUSH_ACTIONS` and their `hint` text as they are (they still feed the brief legend, the kind lines and the layer). | The owner's pick puts the default here. An existing module, so no new import and no harness copy-list change (`test/js/social-engine-r3-triage.test.mjs:22` already copies it). |
| `public/break_escape/js/minigames/inbox-triage/inbox-triage-minigame.js` | Policy resolved in `_loadSet`. `_afterBody` (line 689; the verdict row at 718-740) builds the hint span `hidden` unless shown; under `layer`/`off` the button gets `aria-label` = label. The pause timer and its lifecycle (section 4). `_lastTone()`. `getTestState().triage.verdictHints`. | The layer itself. |
| `public/break_escape/css/inbox-triage-minigame.css` | `.tri-verdict-hint[hidden] { display: none; }` | Guard only: no author rule sets `display` on the span today (line 117 and the narrow rule at 346), so the UA `[hidden]` rule already applies. It keeps holding if a later rule sets one. |
| `scripts/scenario-schema.json` | Add `verdictHints` to `definitions.socialTriageSet.properties` (line 3735; the definition has `additionalProperties: false`, so without this every set using the key fails). | Authoring. |
| `scripts/validate_social/triage.rb` | New checks beside `enum_checks` (line 184). | Authoring errors caught early. |
| `test/js/fixtures/triage_actions_always.json` + `test/js/fixtures/capture_triage_actions_always.mjs` | A snapshot of today's `.tri-actions` HTML, captured from the unchanged engine before any engine edit (section 4, Tests). | Proves `always` mode renders exactly what main renders. |
| `scenarios/test_triage_message_globals/scenario.json.erb` | Two new workstations and two new sets (section 4, focused test sets). | Live proof on a scenario that already has a Mission row. |
| `planning_notes/phishing_and_social_engineering/designs/05_inbox_triage_defender.md` | A short "Verdict hint layer" section: the key, the default rule (including the runner test scenarios), the triggers. | The triage authoring reference. |

No eventMappings, no globals, no ink, no voiced lines. Nothing synced: the layer state is overlay-local and derived from `this.answers`, so `player_state` does not change.

### Slice B (ca08 scoring fix, own hash)

| File | What |
|---|---|
| `scenarios/ca08_after_the_click/scenario.json.erb` | `e8_colleague_slip` (lines 331-357): drop `"verdictPoints": { "report": 30 }` (line 350); rewrite `whyFine.default`; refresh `_note`. `e8_maintenance` (lines 388-411): refresh `_note` only (scoring unchanged). |
| `planning_notes/phishing_and_social_engineering/awareness/e8/defend.json` | The same edits to the fragment's copies (`e8_colleague_slip` at line 199, `e8_maintenance` at 256), so the fragment and the scenario agree. |
| `tools/playtest/ca0_proofs/ca08-wiring-proof.mjs` | `TARGET` and the line-83 comment move to `Planned maintenance on the claims system, Saturday 08:00 to 12:00` (still Report 30, so the debrief's "Here, answering it or checking first scored more." still shows). The `PLAN` entry for the slip stays `report` (now full marks). Fix the stale comment at lines 80-81 ("Your password expires in 14 days", "Signed claim form") to name the items the defend inbox actually holds. |

New text for `e8_colleague_slip`:
- `whyFine.default`: "Reuben's real address, and a colleague owning up to a mistake and asking for help. A claims file at the wrong client is a data incident, so helping him and getting it reported both fit: security or the DPO need to know so the client can be asked to delete it. Checking with Reuben on a number you hold also scores in full."
- `_note`: "Row 4. Genuine: a colleague owning up to sending personal data to the wrong client. Under the awareness profile it scores full whether Trusted (help him), Verified or Reported. Reporting is treated as fine here, because a misdirected claims file is a data incident; Trust is not marked wrong. Reuben Ofori is built Quayholt cast (the hb_vm_locked voicemail caller in E3)."
- `e8_maintenance` `_note`: replace "Trusting is right; Verifying or Reporting still score full." with "Trusting is right and Verifying scores full; Reporting scores 30 (verdictPoints), as the brief says of everyday items."

What this does and does not do: ca08 stops marking the report down. It does not make ca08 agree with ca11. ca11's `e11_wrong_sam_breach` is the same situation (a colleague owning up to a misdirected HR file) authored `isPhish: true`, so Trust there is wrong ("Nobody told the DPO about the file"). After slice B, Trust on `e8_colleague_slip` still scores full with a right-tone tick. Whether ca08 should mark Trust wrong like ca11 is owner question Q4 (recommended: align with ca11, as a later content item; not built here).

Defend twin (`ca08_after_the_click_defend`): it has no colleague-slip item (its six are `e8b_client_reply`, `e8b_password_expiry`, `e8b_new_phone`, `e8b_colleague_asks`, `e8b_client_docs`, `e8b_reset_confirm`). `e8b_colleague_asks` is a sign of a taken-over account and Report is right. No change.

The generator: `gen_e8_e17_shells.py` reads `e8/defend.json` as its fragment (line 746) and builds only the defend-only shell from set `e8_used_account_b` (line 748), into an output folder it is given (never into `scenarios/`). The slice B items sit in set `e8_used_account`, which the shell does not use. Two checks: (1) a JSON comparison of `e8_colleague_slip` and `e8_maintenance` between the fragment and the rendered scenario shows the same `truth` and `_note`; (2) running the generator into a scratch folder before and after the fragment edit gives an identical defend shell.

Whether the ca08 set's Report line "Something here is wrong. Send it to security." still reads right: under the layer it shows only after a wrong lock or a pause. For `e8_colleague_slip` reporting is now full marks; for `e8_maintenance` the brief explains the 30. No change.

### Slice C (brief sentences, on-screen only, not voiced)

Each sentence is a rule, names no item, and is appended to the sort set's `brief` (the triage set's own brief, not `awarenessEpisode.strings.brief`).

| Set (file:line on main b10b2b50c) | Sentence | Status |
|---|---|---|
| ca11 sort brief, `ca11_misdirected_data/scenario.json.erb:112` and `ca11_misdirected_data_defend/scenario.json.erb:97` | "Personal data that has gone to the wrong place belongs with the DPO, so report it, even when the sender is genuine, and report anything odd that may have followed from it." | Required |
| ca17 sort brief, `ca17_acceptable_use_defend/scenario.json.erb:87` (no attack file exists) | "An everyday request that breaks one of the firm's rules is one to report, even when it comes from someone genuine." | Required |
| ca08 sort briefs (attack :175, defend :119) | "Assume nothing on this inbox since the click was done by its owner." | Owner's yes (Q2) |
| ca15 sort briefs (attack :232, defend :86) | "Only tools IT has approved are used here; report the rest." | Owner's yes (Q2) |
| ca16 sort briefs (attack :149, defend :146) | "Company data stays in company systems, even in someone's last week." | Owner's yes (Q2) |
| ca19 sort briefs (attack :100, defend :86) | "A message telling you about an incident goes to security, not just a reply." | Owner's yes (Q2) |

Why ca11 and ca17 are required: in ca11 three items turn on "Report means it needs the DPO": `e11_wrong_sam_breach` (the misdirected file), `e11_wychbourne_inbound` (another home's residents' list) and `e11_payroll_notice` (a bank change nobody asked for that "may trace back to Monday's file", per its `verifyLine`). The sentence's first clause covers the first two; "anything odd that may have followed from it" covers the third. In ca17 four items are rule-breaking requests scored as Report, from four kinds of sender: `e17_meeting_app` from Harlow Freight (a client), `e17_data_lookup` and `e17_shared_login` from colleagues (Shauna Lofthouse, Colin Mather), and `e17_free_tool` from Formatmoor (a vendor). Hence "someone genuine", not "a colleague". In both sets that meaning was carried mainly by the set's relabelled Report line (ca11: "This needs someone else to look. I would report it."; ca17: "This breaks a rule or needs a look. Tell the service desk."). The brief legend still prints those lines once, but the brief cannot be reopened during the sort. The ca11 brief already says "some belong with the DPO"; the new sentence ties that to the button.

### Merging with `fix/ca-fictional-copy`

That branch (worktree b-ca-copy, now at c61fc8d96, not on main) edits files all three slices touch. Its hunks, against b10b2b50c:

| File | Copy-branch lines | This branch's lines | Overlap |
|---|---|---|---|
| `ca08_after_the_click/scenario.json.erb` | 5, 429, 482 | 175 (C optional), 331-357, 388-411 (B) | none |
| `e8/defend.json` | 598, 612, 640-641 | 199-226, 256-280 (B) | none |
| `ca08_after_the_click_defend` | 5, 397, 414 | 119 (C optional) | none |
| `ca11_misdirected_data(_defend)` | 5, 411/396, 444/427 | 112 / 97 (C) | none |
| `ca17_acceptable_use_defend` | 5, **87**, 443, 731 | **87** (C) | the sort brief: the copy branch drops ", a fictional haulier" in the same string |
| `ca15_shadow_it(_defend)`, `ca16_insider_risk(_defend)`, `ca19_malware_and_updates(_defend)` | 5 and two lines near the end | the brief lines (C optional) | none |

Slice B can land before or after the copy branch; git merges both ways cleanly. After main next moves past either branch, `git merge main` into this branch (merge, not rebase, so earlier hashes stay valid) and re-run the slice B validator and the slice B JSON comparison on the merged files.

Slice C is written after the copy branch lands on main and main is merged here, so the ca17 sentence is appended to the already-edited brief and no conflict arises. If slice C has to go first, the two sessions agree the order through AC0, and whoever lands second resolves the one-line ca17 conflict by keeping both edits. The optional ca16 sentence does not wait for `feat/ca16-design-r1`: that branch edits ca16 at lines 5, 451-453 and 751, not the sort briefs.

## 4. Engine work

### API

New optional set key:

```json
"verdictHints": { "mode": "layer", "afterMs": 20000, "afterWrong": true }
```

- `mode`: `"layer"`, `"always"` (today's behaviour) or `"off"` (never under the buttons; the brief legend still shows). Absent: `layer` when `ctx.skin === 'awareness'`, `ctx.stage` is not `pre`/`post` and the queue is not voicemail-only; otherwise `always`.
- `afterMs`: pause before the lines appear. Default 20000. 0 turns the pause trigger off. Otherwise clamped to 3000..120000.
- `afterWrong`: default true. Forced false when the set's `feedbackMode` is `"end"`.

`hintPolicy(set, { skin, stage, voicemailOnly })` returns `{ mode, afterMs, afterWrong }`. `verdictHintShown({ policy, paused, lastTone })` returns a boolean: `always` → true; `off` → false; `layer` → `paused || (policy.afterWrong && lastTone === 'wrong')`.

`lastTone` comes from the last entry in `this.answers` (a Map; insertion order is lock order). For a choice card it is `_isRight(rec, verdict) ? 'right' : 'wrong'`, because `_verdictTone` returns `acceptable` for any Report on an `isPhish: false` card even when that option is wrong. For every other kind it is `_verdictTone(rec, verdict)`. On reload `_restoreProgress` (minigame:329-344) re-inserts the saved answers in saved order (`onProgress` → `_saveTriageProgress` → `cleanAnswerList`, which keeps array order), so the carry comes back with no new saved state. A pause that had fired before a reload is deliberately not restored: the timer starts again on the resumed message.

Voicemail-only queues: `_queueInfo` sets `dropLegend: true` for an all-voicemail set (minigame:492) and still draws verdict buttons, so under the layer nothing would define them until the pause. Their default is `always`. The validator warns if one sets `mode: "layer"` or `"off"`. Call and push queues are fine: the brief keeps their "On a call:" / "On a sign-in prompt:" lines (minigame:545-550).

`mode: "always"` renders today's DOM byte for byte: no `hidden`, no `aria-label`, no `aria-describedby`, no timer. Test 16 proves it against a snapshot of main.

### Accessible names (layer and off only)

The button gets `aria-label` = the action label ("Trust", "Report", "Delete", "Verify", "Let them in", "Deny and report"), so its name does not change when the line appears. When shown, the line is the button's `aria-describedby` description. Ids come from a per-render counter (`tri-vh-${n}-${actionId}`), not raw `rec.id`, so they stay unique and valid across re-renders. `data-verdict`, `data-action`, the classes and the group's `aria-label="Your verdict"` do not change, so `getTestState().triage.actionButtons` (a list of `data-action`, minigame:2222) is unchanged. No live-region announcement when the line appears (it would interrupt reading); a screen-reader user hears it on focus.

### Re-renders

The verdict row is rebuilt whenever the read pane renders: `MailReader.select` (mail-reader.js:140-147), the Show details toggle (MailReader's own `render()`, mail-reader.js:524-527) and the overlay's `_rerender` (glossary and explain toggles). `_afterBody` reads `this.hintShownFor` and the carry each time, so a rebuilt row keeps its shown state. The fire handler never holds on to span nodes from an earlier render: at fire time it looks the spans up in `this.reader.readPane` (`.tri-actions .tri-verdict-hint`) and un-hides whatever is there.

### Scheduler

`params.hintSchedule(fn, ms)` returns a **cancel function**. The default, exported from triage-kinds.js:

```js
/**
 * Default pause scheduler for the verdict hint layer.
 * Returns a cancel function, not a timer handle (unlike callbackDeps.schedule,
 * minigame:1442, which returns a handle). The timer is unref'd so a pending pause
 * never keeps a Node test process alive, as the alarm hint timer does (triage-kinds.js:970-971).
 * @param {() => void} fn
 * @param {number} ms
 * @returns {() => void} cancel
 */
export function defaultHintSchedule(fn, ms) {
    const t = setTimeout(fn, ms);
    if (t && typeof t.unref === 'function') t.unref();
    return () => clearTimeout(t);
}
```

The unref matters: ten JS test files render the overlay with the awareness skin at a non-check stage and select messages (social-d227-trims, social-engine-ux1, social-engine-r5, social-fun-engine, social-genuine-feedback, social-privacy-panel, social-role-swap, social-triage-choice, social-triage-starter, social-triage-weakest), most without calling `cleanup()`. `bin/test-js` runs each file in its own plain `node` process with no per-file timeout, so a referenced 20 s timer would hold each of those processes open until it fired. In a browser `setTimeout` returns a number with no `unref`, and the guard skips it.

### Timer lifecycle

State: `this.hintShownFor` (Set of message ids whose pause fired, reset in `_loadSet`), `this._hintTimer` (`{ id, gen, cancel }` or null), `this._hintGen` (counter).

| Event | Rule |
|---|---|
| Start (in `_onOpen`, which `MailReader.select` calls before `render`, mail-reader.js:146-147) | Always cancel any pending timer first. Then start one only if: policy is `layer`, `afterMs > 0`, `this.step === 'sort'`, `!this.answers.has(rec.id)`, `kindOf(rec) !== 'choice'`, and `!this.hintShownFor.has(rec.id)`. Store a new `gen`. |
| Fire | Act only if `gen` matches the stored one, `this.step === 'sort'`, `this.reader?.selectedId === id` and `!this.answers.has(id)`. Then add `id` to `hintShownFor`, query the spans in `this.reader.readPane` now, and un-hide them in place (`hidden = false`, add `aria-describedby`). No `reader.render()`, so focus and scroll stay. Otherwise drop it with no state change. |
| Clicking the row that is already open | `select()` always calls `onOpen` (mail-reader.js:146), so the pause restarts from zero. This is the rule below applied to a re-open; leave it as is. |
| Back to list on a phone (`MailReader.back()`, mail-reader.js:156-166, calls no host hook) | No new hook in the shared MailReader. A pending timer that fires after Back finds `selectedId === null` and is dropped, so the message does not get its lines early when reopened. |
| Re-opening a message | The pause restarts from zero on each open, unless it already fired for that message, in which case the lines are shown at once. The pause measures time spent on the message now, so a quick look-and-leave does not count towards it; once shown, hiding the lines again on return would look like a glitch. No stored dwell time. A stale timer from an earlier open cannot fire on the reopened message, because every open cancels and bumps `gen`. |
| Show details or a glossary/explain toggle while pending | The row is rebuilt; the timer keeps running; the fire finds the new spans by querying the pane. |
| "What made you say that?" sheet open | The timer keeps running. If it fires while the sheet for that message is open, the lines are un-hidden behind the sheet (the stage is `inert`, so nothing is focusable or announced). Back on the sheet shows them. Opening another message closes the sheet (minigame:663) and cancels the timer as above. |
| Lock (`_lockAnswer`, also sheetless Trust and choice picks) | Cancel the timer. The answered message draws its review card, which has no buttons. The carry is read from the last answer on the next open. |
| Answered message reopened | No timer (start guard). The review card shows as today. |
| Choice card | No timer, no lines (start guard). Its `_isRight` result feeds the carry. |
| `_showStep` (any step) and `cleanup()` | Cancel the timer. `_showStep('sort')` itself starts nothing; the next `select` does. `_restart` goes through `_showStep('brief')`. |

### Tests (unit, under `bin/test-js`)

**Step 0, before any engine edit:** `test/js/fixtures/capture_triage_actions_always.mjs` renders, with the unchanged engine of this branch's base (b10b2b50c), the `.tri-actions` outerHTML for: an email with Verify on, a call relabelled with ca12-style `labels.callActions`, a push, and a voicemail. It writes them to `test/js/fixtures/triage_actions_always.json`. Commit the script and fixture in their own commit before touching the minigame, and note the base hash in the fixture (`"capturedFrom": "<hash>"`).

New file `test/js/triage-hint-layer.test.mjs`. Its copy list is the one in `test/js/social-engine-r3-triage.test.mjs`. No new module, so no other list changes.

1. `hintPolicy` defaults: skin awareness + stage mission → layer, 20000, true; stage pre → always; stage post → always; no skin → always; skin awareness + voicemail-only → always; explicit `mode` wins in every case (including `layer` with no skin).
2. `afterMs` clamp (1000 → 3000, 500000 → 120000) and 0 (no pause); `afterWrong` forced false for `feedbackMode: "end"`.
3. `verdictHintShown` truth table: first message (false), paused (true), lastTone wrong (true), wrong with `afterWrong` false (false), acceptable and right (false), `always` (true), `off` (false).
4. `defaultHintSchedule`: with `globalThis.setTimeout` stubbed to return an object with a spy `unref`, the spy is called once and the returned function calls `clearTimeout` with that handle; with a stub returning a number (browser-like), no throw.
5. Overlay, layer set: first message has every `.tri-verdict-hint` `hidden`; `aria-label`s are exactly the labels; no `aria-describedby`.
6. Pause fire: lines visible, `aria-describedby` points at existing ids, `document.activeElement` unchanged, `readPane.scrollTop` unchanged. Variant: toggle Show details between the start and the fire; the fire un-hides the spans of the new row (none of the old row's nodes are touched).
7. Back then fire: no change to `hintShownFor`; reopen shows hidden lines and starts a fresh timer.
8. Re-select the same message (click its open row) before the fire: the fake scheduler records a cancel and a new start; the old callback, if called, does nothing (gen check).
9. Reopen after a fire: lines shown at once, no new timer.
10. Open another message before the fire: cancel recorded; the old fire does nothing.
11. Sheet open when the timer fires: spans un-hidden behind it; Back on the sheet leaves them shown.
12. No timer on an answered message or a choice card.
13. Wrong carry: Delete a phish → next message shows lines on open; Report a real item → next message hidden; Trust a phish, then a choice card answered wrongly, then an email → lines shown; a right choice card then an email → hidden. An `isPhish: false` choice card whose Report-mapped option is wrong (not full marks) → next email shows lines (the `_isRight` rule, not the acceptable tone).
14. End mode: Trust a phish → next message hidden; the pause still shows.
15. Reload: `restoreAnswers` ending in a wrong answer → the resumed message shows lines; no pause state restored.
16. `mode: "always"`: for each fixture case in `triage_actions_always.json`, the new engine's `.tri-actions` outerHTML equals the captured string exactly; the fake scheduler records no start.
17. Call and push rows under the layer: relabelled call actions get `aria-label`s "Let them in" etc., hidden lines, same triggers.
18. `mode: "off"`: lines never shown, even after a wrong lock and with the timer fake fired.
19. `cleanup()` and `_showStep('result')` call the pending cancel.
20. `getTestState().triage.verdictHints` reports `{ mode, afterMs, afterWrong, shown, pending }` for the selected message.

Existing tests: `test/js/social-reuse-triage.test.mjs:167` checks the brief `dd` text and `.tri-verdict-word`; it renders with no skin, so it is unchanged. Extend it with one case: the same set with the awareness skin → button spans hidden, brief `dd` text unchanged. `test/js/social-engine-ux1.test.mjs:342` and `test/js/se-phone-chrome-css.test.mjs:176-181` read the `.tri-verdict-hint { ...}` CSS blocks, which do not change (the new `[hidden]` rule does not match their regex). `social-triage-kinds` and `social-triage-choice` read `actionButtons`, which is unchanged.

Validator tests: new `test/js/validator-social-triage-verdict-hints.test.mjs`, on the pattern of `validator-social-triage-ca16-knobs.test.mjs` (JS spawning the Ruby validator on a temp scenario). Cases: a valid key passes; `mode` not in `layer|always|off` is an error; `afterMs` not an integer, negative, 1..2999 or over 120000 is an error (0 allowed); `afterWrong` not a boolean is an error; an unknown sub-key is an error; a non-object is an error; a voicemail-only set with `mode: "layer"` warns. Also run `test/js/validator-social-schema.test.mjs` and the Rails schema tests `test/unit/scenario_schema_test.rb` and `test/unit/schema_walk_test.rb`, which load the schema.

### Suite timing

Time the whole JS suite on this branch before step 0 and again after slice A part 2, on the same machine, same `-j`, nothing else of ours running: `/usr/bin/time -f '%e s' env MERGE_BATCH=1 bin/test-js -j 8`. Record both wall times, and the slowest five files from each run, in `tmp/handover/ca0/build/ca02_hint/proof/test-js-timing.txt`, and quote both numbers in the hash message to AC0. Any growth over a few seconds means a timer is still referenced: check the ten awareness-skin files first.

### Focused test sets (in an existing scenario with a Mission row)

`test_triage_message_globals` has Mission row 295 (read-only query, 2 Dec) and no test, bridge or tool references it besides its own files; Hacktivity `test/` has no hit for it. No new scenario, no new Mission row, no seed. Add to its one room `tmg_room`:

- Workstation `thl_layer_ws` (`type: "triage-workstation"`, `minigameData: { "triageSetId": "thl_layer", "skin": "awareness" }`), set `thl_layer`: `stage: "mission"`, `scoringProfile: "awareness"`, `feedbackMode: "immediate"`, `verifyVerdict: true`, `verdictHints: { "afterMs": 5000 }` (mode left to the default, so the proof exercises the skin rule), messages: an obvious phish, a genuine email with a body long enough to scroll at 390x844, a junk-looking phish, a genuine email, one call, one choice card. A minimal `outcome` (the definition requires one; reuse the shape of `tmg_inbox`, with its own `setGlobalPrefix` and no `messageGlobals`). Declare the result globals it writes in `globalVariables`.
- Workstation `thl_end_ws`, set `thl_end`: same skin, `feedbackMode: "end"`, `verdictHints: { "mode": "layer", "afterMs": 5000 }`, three emails.
- The existing `tmg_triage` (no skin) stays as the `always` control.

Positions on free tiles of `tmg_room`, orthogonal. No eventMappings. The existing `tmg_inbox` set, its globals and its NPC stay as they are. Run the validator on the scenario after the edit.

### Live proof (Haiku runner, headless)

Commit before each run; fixes go in follow-up commits. Server: `PLAYTEST_PORT=34xx tools/playtest/start-keyless-server.sh 34xx` from this worktree, on a free port in 3400-3499 (check with `ss -ltn`). Fresh games with `PLAYTEST_PORT=34xx tools/playtest/new-game.sh <scenario>`; no DB tasks, no edits to game rows. `BE_SPRITE` set for the run and the owner's pick restored afterwards. Kill only that server. Screenshots and logs to `tmp/handover/ca0/build/ca02_hint/proof/`.

1. `test_triage_message_globals`, `thl_layer_ws`: open the first email → no lines; `getByRole('button', { name: 'Trust', exact: true })` resolves; `triage.verdictHints.mode === 'layer'`. Wait 5 s → lines appear; `readPane.scrollTop` unchanged. At 390x844 on the long genuine email: record the sticky bar's height (`.tri-actions` bounding box) before and after the fire, scroll the pane to the bottom after the fire, and check the last body line's bottom edge is above the bar's top edge (record both numbers). Back to list before 5 s on the next message, wait 6 s, reopen → no lines. Delete the obvious phish → card wrong; Next → lines on open. Report a genuine item → Next → hidden. Open the call → its row follows the rule. Choice card → no lines, no timer (`pending: false`).
2. `thl_end_ws`: Trust a phish → next message has no lines; wait 5 s → lines appear.
3. `tmg_triage` (no skin): lines visible from the start, `mode: 'always'`, accessible name still includes the line.
4. `ca02_cv_lures_defend` (row 216; real path through the episode runner and `triage-starter.js`): first email at 1280x800 and 390x844 without lines (bar shorter). Delete `e2_enable_content` → next email shows lines on open; Report the next phish → lines gone on the following one; wait 20 s on one → lines appear. Reload mid-round after a wrong answer → the resumed message shows lines.
5. `ca12_visitor_tailgater_defend` (row 214; all-call queue, relabelled actions, legend dropped): buttons read "Let them in / Report / Turn away / Check first" with no lines; the brief still shows the "On a call:" line; 20 s brings the lines.
6. `ca_pre_general_v2_ab` (row 189; check): lines visible from the start on every item, `mode: 'always'`.
7. `lab_social_engineering` (row 54), `lab_inbox`: lines visible from the start, unchanged.
8. **Runner test scenarios (re-runs of existing proofs, now under the layer):**
   - `test_social_episode` (row 84): run bridge `p7-episode` by hand against this worktree's port, with the three commands `run_bridge` in `tools/playtest/se/run-suite.sh` uses (`new-game.rb` with `PLAYTEST_PORT`, `playtest-session.js --url http://127.0.0.1:34xx/... --headless true`, then `check-bridge.mjs --expect`). `run-suite.sh` itself is pinned to :3001, which is not ours. This bridge drives the sort by `data-action`, reads `actionButtons`, and reloads three times. Expected: the same pass count as on main.
   - `test_open_book` (row 315): `node tools/playtest/ca0_proofs/openbook-proof.mjs happy <gameId> 34xx <outDir>` (runner, reload mid-hold, through to the flip). Expected: every step as on main.
   - If AC0 approves registering `test_play_stage` and `test_takeover_clock` with `tools/playtest/ca0_proofs/register_test_missions.rb` (they have no Mission row today, and new rows need AC0's yes), also run `play-stage-proof.mjs before landed` (reaches the defend stage and reloads there) and `takeover-clock-proof.mjs quiet reload`. Otherwise record that they were skipped and why.
   - `e2-full` bridge on `ca02_cv_lures` (the ca02 attack file, full path into the sort), by the same hand-run commands.

What the grep of the existing proofs found (before sending hash A, run it again on the merged tree): none of the eight `tools/playtest/ca0_proofs` scripts that drive runner test scenarios (`openbook`, `ca03-full-openbook`, `reply-board`, `shared-desk`, `play-stage`, `takeover-clock`, `sheet-marker`, `practice-slot`) reads `.tri-verdict-hint`, a verdict button's text or accessible name, or waits 20 s or more on a message (longest sleep 4 s); only `play-stage` (fixture `before`) and `practice-slot` reach the defend stage, and neither reads the verdict row. The SE bridges click `.tri-verdict[data-action|data-verdict]` and read `actionButtons`, all unchanged; their longest sleep is under a second. Grep command: `grep -nE "tri-verdict-hint|verdict-hint|getByRole\\('button'.*(Trust|Report|Delete|Verify)|innerText.*tri-verdict|sleep\\((2[0-9]|[3-9][0-9])[0-9]{3}\\)" tools/playtest/ca0_proofs/*.mjs tools/playtest/se/*.jsonl tools/playtest/se/*.mjs`. Screenshots these proofs take in the sort will show buttons without lines; that is the intended change, not a failure.

Must be seen: no line on first open in a CA round; the line after the pause and after a wrong lock; none after a right lock; no leak in end mode; the last body line reachable at 390x844 with the lines shown; unchanged lines in the check, the lab and the no-skin control; the re-run proofs pass as on main.

Slice B proof: fresh `ca08_after_the_click` game (row 209) through to the defend sort; Report `e8_colleague_slip` → card tone acceptable and full marks in the result; Report `e8_maintenance` → still 30 and the debrief line "Here, answering it or checking first scored more." shows. Then `ca08-wiring-proof.mjs` with the retargeted `TARGET`, and the `e8-full` bridge by hand (it Trusts `e8_colleague_slip`, full either way).

Slice C proof: a fresh `ca11_misdirected_data` (row 205) and `ca17_acceptable_use_defend` (row 203) game; open the sort brief; screenshot the new sentence at 1280x800 and 390x844.

## 5. Voiced lines

None new, none changed. The hint strings are button UI. Slice B and C text is on-screen review and brief copy, not spoken.

## 6. Art

None. Reused: the verdict icons `mark-tick`, `mark-exclamation`, `mark-cross`, `mark-question`.

## 7. Scoring and rubric

Slice A changes no scoring: same points, same tones, same result card. Slice B changes one item: Report on `e8_colleague_slip` goes from 30 to full marks (60 verdict points under awareness). Trust on that item stays full.

What this build does for learning:
- The verdict line no longer sits under every button, so a player has to read the message (sender, link, the ask) to decide. The definitions come back after a wrong lock, so a misread button is caught without the line handing over every call.
- The sticky bar is a line shorter, so more of each message shows, most on phones.
- Report stays a full-marks answer on every item under the awareness profile unless a set overrides it (`triage-scoring.js:87-88`: awareness Report 60 on phish and on genuine items; deliberate, "reporting is never wrong", restated at minigame:1176-1178). Report on a genuine item is painted acceptable, so it never trips the wrong-choice carry. A player who reports everything still scores full on most sets. This build does not change that; whether it should is owner question Q3.

Rubric items that rise (CA fun/USP rubric):
- **F2 Challenge pitched to a first-timer:** the definition returns exactly when a first-timer slips or stalls, and stays out of the way otherwise.
- **F3 Agency and meaningful choice:** the choice is made from the message, not from a definition sitting under the button. Limited by the Report point above.
- **F5 Pace and length:** shorter sticky bar; nothing added to the round.
- **O3 Turning the view into defence (transfer):** the defend round asks the player to find the tells the attacker half planted, with the definitions as a fallback after a slip.
- **A1 Technically and procedurally correct (slice B):** ca08 now treats reporting a misdirected claims file as fine, as incident procedure says it is. It does not yet mark Trust down the way ca11 does for the same situation (Q4).
No attacker-half item moves; the offensive-perspective USP is untouched.

## 8. Trailer impact

Twenty-one take scripts under `tools/video/takes/` mention `.tri-verdict-hint`. None breaks:
- Takes that hide the span with `visibility: hidden !important` (ca02 t05, ca03 t04, ca13 t05/t08, ca16 t05/t05c, ca17 `_ca17.mjs`/t05, ca18 `_ca18.mjs`/t04, ca19 t05/t08, ca20 t05/t09) keep computed visibility `hidden` on a `[hidden]` span, so ca17 t05's assertion (`m.hint.some(v => v !== 'hidden')`, line 63) passes; ca13 t05 logs `'absent'` (its `offsetParent` test finds no shown span; log only, no assertion); ca19 and ca20 assert on body or tally text, not on the hint.
- Takes that use `display: none !important` (ca05 t05/t05c, ca06 `_ca06.mjs`, ca07 `_ca07.mjs`/t05c, ca10 t05, ca14 t11) are unaffected.
- `tools/video/takes/ca02/t10_inbox.mjs` hides the whole verdict row except in its "choice" section, where the lines show today. Existing renders stay valid; a re-take after the build shows the row without lines, the better shot. Optional.
- Takes with no hide rule (ca01 t04/t06, ca08 t04, ca12 t12r, ca15 t06b and others) are fine while they hold one message for under 20 s. A take that dwells longer should keep a hide rule.
- Takes that measure the body to set a crop (ca18 t04 records `rect:body-clip` and `rect:frame`) will see more body above a shorter bar on a re-take. Re-check the crop on any re-take; existing renders are not affected.
- New shot possible: the line arriving after a wrong Delete, the course coaching without telling.

## 9. Risks, open questions, build order

### Fairness audit (every CA sort read without the button lines)

No message is unanswerable without the lines: they were fixed definitions, not per-message clues. On some sets the line carried the set's own meaning of a button. A read of every message in the 22 CA sorts found these at risk (fair only if the brief is remembered):

| Set | Messages | Handled by |
|---|---|---|
| ca17 acceptable use | e17_meeting_app, e17_data_lookup, e17_shared_login, e17_free_tool | Slice C sentence (required) |
| ca11 misdirected data | e11_wrong_sam_breach, e11_wychbourne_inbound, e11_payroll_notice | Slice C sentence (required): first clause for the first two, last clause for the payroll notice, whose `verifyLine` also says the DPO is half the answer |
| ca15 shadow IT | e15_free_transfer, e15_free_pdf_tool | Optional sentence + wrong-choice carry |
| ca16 insider risk | e16_leaver_favour | Optional sentence + carry |
| ca19 malware | e19_ransom_note | Optional sentence + carry |
| ca08 after the click (both) | e8_reset_confirm, e8b_new_phone, e8b_reset_confirm, e8b_colleague_asks, e8b_client_reply | Optional sentence + carry |
| ca09 passwords | choice cards | Nothing needed (no hint today either) |
| ca12 tailgater | e12_call_tailgater, e12_call_unlocked_desk | Nothing needed (brief "On a call:" line; labels unchanged) |

ca02 is clean: all seven emails carry their tells in the message. ca11's Verify-30 items (`e11_payroll_notice`, `e11_wychbourne_inbound`) are not a bug: each `verifyLine` says the call is half the answer and the DPO the other half.

### Blast radius

- Changes as intended (runner path, awareness skin, no pre/post stage): every CA episode's defend round (ca01 to ca20, attack and defend), `ca_annual_2027_defend`, and the 18 runner test scenarios listed in section 1. Of those 18, eleven have Mission rows (`test_ca01_panel` 310, `test_ca12_fallback` 301, `test_ca_flip_by_global` 311, `test_ca_office_kit` 278, `test_ca_office_kit_defend` 279, `test_ca_step_away` 308, `test_ca_step_aways` 305, `test_ca_step_aways_legacy` 299, `test_ca_world_hold` 313, `test_open_book` 315, `test_social_episode` 84); `test_play_stage`, `test_play_stage_after`, `test_practice_slot`, `test_reply_board`, `test_shared_desk`, `test_sheet_marker` and `test_takeover_clock` have none (read-only query, 2 Dec).
- Proof scripts that drive them: `tools/playtest/ca0_proofs/{openbook,ca03-full-openbook,reply-board,shared-desk,play-stage,takeover-clock,sheet-marker,practice-slot}-proof.mjs` and the SE bridge `p7-episode` (run by `tools/playtest/se/run-suite.sh`). JS tests that load these scenarios (office-kit-quiet-and-stub, social-awareness-office-kit, social-ca12-nudges, social-episode-step-away, social-triage-engine-batch3, validator-social-awareness/play/practice/x2) check episode wiring and the validator, not the verdict row. None depends on the hint text or on timing (grep above). Two are re-run in the live proof, more if AC0 registers rows.
- Unchanged by the default rule: the 28 `ca_pre_*`/`ca_post_*` checks, `lab_social_engineering`, `lab_physical_pentest` (no triage set), and every test scenario whose sets run on a workstation without the skin.
- `ops_unchanged` fixtures inline the rendered scenario and replay server-side (`test/support/ops_unchanged_cases.rb:108-116`); neither the JS change nor slices B/C move them, and no slice-B/C episode has one.
- Hacktivity: its fixtures load `test_objectives` and `test_simple_success` (no triage); its awareness tests are server-side scoring. No hit in Hacktivity `test/` for `e8_colleague_slip`, `verdictHints` or `test_triage_message_globals`; grep again before sending hash B.
- JS tests that import the overlay (33 files) run under `bin/test-js`; the train runs shell-x because minigame JS and CSS change.
- `tools/playtest/se/bridge-e8-full.jsonl` Trusts `e8_colleague_slip` (unchanged, full either way). `ca08-wiring-proof.mjs` retargets (slice B table).

### Risks

- The sticky bar grows when the lines appear and could cover the last body lines on a phone (four buttons with two-line hints at 390 px against `scroll-padding-bottom: 96px`). Not a regression (today's bar is always that tall). Mitigation: un-hide in place without a redraw; live step 1 measures the bar height and checks the last body line can be scrolled clear.
- A referenced pause timer keeping Node test processes alive. Mitigation: the default scheduler unrefs; unit test 4; suite timing before and after.
- Voicemail items: the 20 s pause can fire while a clip plays. Harmless (a definition, not an answer); seen in the ca12 proof.
- A player who never pauses and never errs never sees a definition after the brief. That is the pick's intent; the brief legend stays.

### Open questions for the owner

1. **Pause length.** 20 seconds before the lines appear on a message with no verdict (default), or another figure? Sets can tune it.
2. **Optional brief sentences.** Add the one-line brief rules for ca08, ca15, ca16 and ca19 (table in section 3)? Recommended yes. ca11 and ca17 go in regardless.
3. **Reporting everything (scoring, not built here).** Under awareness scoring Report earns full marks on every genuine item unless a set overrides it, so reporting everything stays a full-marks strategy and never brings the lines back. Should Report on a plainly genuine item cost points more widely (as ca08's everyday items already do), or stay "never wrong"?
4. **ca08 Trust on the colleague's slip.** ca11 marks Trust wrong on `e11_wrong_sam_breach` (a colleague's misdirected HR file; Report and Verify score full). After slice B, ca08 still scores Trust full on `e8_colleague_slip` (the same situation with a claims file). Recommended: align ca08 with ca11 by authoring the item `isPhish: true` with a personal-data-breach tell, so Trust scores 0. Not built here: it changes ca08's three-real/three-genuine mirror and its debrief counts, so it needs its own check of the ca08 debrief and of `bridge-e8-full.jsonl`.
5. **The pre/post checks keep the always-on lines.** The pick says "every CA inbox episode". The 28 `ca_pre_*`/`ca_post_*` checks are assessment, and changing their buttons between the pre and post check would move the measure. Recommended: keep them `always` (as built). Confirm, or say to switch them too (one line in `hintPolicy`).

### Build order (each slice leaves the game working)

1. Slice A part 0: time `MERGE_BATCH=1 bin/test-js -j 8` (baseline); write the capture script, capture `triage_actions_always.json` from the unchanged engine. Commit.
2. Slice A part 1: `hintPolicy`, `verdictHintShown`, `defaultHintSchedule` + tests 1-4. Commit.
3. Slice A part 2: overlay wiring, CSS guard, `getTestState`, tests 5-20, the `social-reuse-triage` case; schema key, validator checks and the validator test; design-05 note. Commit. Run the new and touched files, then the whole suite with timing; record both numbers.
4. Slice A part 3: focused test sets in `test_triage_message_globals`; validator. Commit. Re-run the proof grep. Live proof steps 1-8; fixes as follow-up commits. Hash A to AC0 with the two suite timings.
5. Slice B (any time, own commit): the ca08 edits, the fragment copy, the proof-script retarget; the JSON comparison and the generator before/after check; validator; routes check; live proof. Hash B to AC0.
6. Slice C (after `fix/ca-fictional-copy` lands on main and main is merged here): ca11 and ca17 sentences, plus any of the four the owner approves. Commit. Validator on each touched scenario; live open of each brief. Hash C to AC0 for the same train as A. A must not ship without C's ca11 and ca17 sentences.

## 10. Verification

- Unit: `node test/js/triage-hint-layer.test.mjs`, then `bin/test-js test/js/triage-hint-layer.test.mjs test/js/validator-social-triage-verdict-hints.test.mjs test/js/social-reuse-triage.test.mjs test/js/social-engine-ux1.test.mjs test/js/se-phone-chrome-css.test.mjs test/js/validator-social-schema.test.mjs test/js/social-triage-kinds.test.mjs test/js/social-triage-choice.test.mjs`, then `MERGE_BATCH=1 bin/test-js -j 8` timed before and after (section 4, Suite timing).
- Rails: `bin/rails test test/unit/scenario_schema_test.rb test/unit/schema_walk_test.rb`; `bin/rubocop scripts/validate_social/triage.rb`.
- Validator, `--skip-ink --no-graph`: `test_triage_message_globals`, `ca02_cv_lures`, `ca02_cv_lures_defend`, `ca12_visitor_tailgater_defend`, `ca_pre_general_v2_ab`, `lab_social_engineering`; slice B `ca08_after_the_click` and `ca08_after_the_click_defend` (again after any merge of main); slice C each touched scenario.
- Ink: no ink changes in any slice, so no compile. Slices B and C still run the routes check as a guard: `node scripts/ink_runtime_check/reopencheck.mjs scripts/ink_runtime_check/missions.json ca08_after_the_click ca11_misdirected_data ca11_misdirected_data_defend ca17_acceptable_use_defend` (the missions file comes first, then the mission prefixes; add `ca08_after_the_click_defend`, `ca15_*`, `ca16_*` or `ca19_*` only if an optional sentence touches them), and `node scripts/ink_runtime_check/dialoguelint.mjs scenarios/<ep>/` for each.
- No eventMappings added; still run `tools/check_mapping_index_drift.rb main` before sending hashes B and C (scenario files touched).
- Train gate: `tools/playtest/train-check.sh` (shell-x will run: minigame JS and CSS change).
- Live proof as in section 4, screenshots and the timing file under `tmp/handover/ca0/build/ca02_hint/proof/`.
