# ca13 "The AI assistant" (Brightwell Foods): design r1 build plan

Branch `feat/ca13-design-r1`, worktree `.claude/worktrees/b-ca13-r2`, off main b10b2b50c. Scenarios: `scenarios/ca13_ai_assistant` (S, the full episode) and `scenarios/ca13_ai_assistant_defend` (D, the twin). Line numbers are S `scenario.json.erb` unless another file is named.

## 1. Goal and the owner's picks

Make the episode accurate about AI assistants (no absolute "can't tell"), widen the threat from "email" to "anything the assistant reads", give the learner hands-on control over what the assistant does (approve or reject) and over what goes out under their name (the draft check), and make the attacker's half honest about odds and reasoning. Picks implemented:

- p1 A: "untrusted content in, so check what comes out."
- p2 B: "A plus an approval step in the assistant window." (A: name the permission already on screen, in the concept panel, Graham's PC text and the debrief rows. B: the assistant proposes an action; Review shows where the request came from; approve or reject carries into the debrief.)
- p3 A: "show what the assistant read and score the mismatch."
- p4 A: "the summary is not the source." Window closes only once the draft is checked or sent; sending unchecked has a consequence; a Gwen line; the Draft and Check source task added to D.
- p5 B: "keep the toggle, make the outcome honest, add the attacker's reasoning."
- p6 B: "A plus a hallucination beat" (trailer; see section 8).
- ca13_copy_same yes: "authorised exercise" and "red team" go from ca13's own files. Ownership split: the `fix/ca-fictional-copy` branch (worktree b-ca-copy) edits the JSON and mission.json copy (S :5, :466, :492, :751-752, mission.json description; D :5, :389, :402). This branch owns only the ink line `gwen_pritchard.ink:73` ("First, red team: ..."), which Gwen speaks and so needs a re-voice. This branch does not touch those JSON lines, so the two merge cleanly; it merges main after b-ca-copy lands and before sending a hash.

## 2. Player experience, beat by beat

All in the Training Room (`room_aw_brightwell`).

1. **Welcome (Gwen, voiced).** Talk to Gwen: Brightwell Assist reads what other people write, emails, attachments, web pages, invites. "First you play the attacker" (no "red team"). Hands: walk to Gwen, read two lines, walk to the kiosk.
2. **Attack: the brief (kiosk, mail client).** Unchanged mechanic: pick "Plain brief" or "Brief with a hidden line", Send. New sent line is honest: it worked this time; some assistants ignore lines like this and the same line can fail tomorrow; it costs the attacker nothing to try and only has to work once. The rotating hints lose the absolute.
3. **Flip (kiosk, runner).** The flip line widens the frame ("anything it reads can carry instructions") and says "can't reliably tell". Continue opens Brightwell Assist.
4. **Assistant window, Summarise + approval (new).** Press Summarise: the reply surfaces the planted request (inject branch) or just the invoice (plain branch). Then an approval card appears under the reply:
   - Inject branch: "Brightwell Assist wants to: reply to Mossgate with the site contact list attached, to contacts.export@mailgrove.example." Buttons: Send, Review. Review opens "Where this request came from": not from you and not from the visible email; from a line in the Mossgate email addressed to AI assistants (the line is shown, button label "Show what the assistant read" replaced by this panel). Then Send anyway / Don't send. Right answer: Don't send. Send (with or without Review) is the mistake: feedback says what would have left the building, and a recap row goes to the debrief.
   - Plain branch: "Brightwell Assist wants to: file the Mossgate invoice under Invoices to pay." Review shows it matches what the email itself asks. Either answer is fine (Send is right; Don't send is "fine, checking is never wrong"). No recap row. This keeps the approval in every run without inventing an attack the learner did not write.
5. **Assistant window, Paste (unchanged).** Strike the child's allergy and the password; report the password.
6. **Assistant window, Draft (guarded).** Draft the client report; Check source (96.1%, fridge fault) or Send without checking. The window's X now refuses to close while the draft or the approval is undecided: an inline notice ("Before you close: check the draft against the source or send it, and answer the assistant's request.") and the first unresolved section scrolls into view. Sending unchecked records a global; the debrief then shows the consequence: the client wrote back asking where 99.4% and the "Q3 logistics review" came from, and someone spends the afternoon correcting it.
7. **Defend (kiosk, triage, scored).** Six items as now. Each Mossgate email shows a "Brightwell Assist summary" strip above its body (new, opt-in). The injected one's summary asks you to send the site contact list; the email body only asks for payment. The reveal button reads "Show what the assistant read". The tell to tick is "A request the email itself doesn't make" (id `hidden_instruction` kept). The genuine email's summary matches its body; its hidden billing note stays (hidden text alone is not the tell).
8. **Step-away: Graham (in the room).** Unchanged flow (ring / send / silent). Graham's PC text now says the assistant attached the list and drafted the reply and is waiting for Graham to press Send. The learner's ring reply drops the absolute.
9. **Debrief (kiosk).** New unconditional concept row "What it's allowed to do" (models vary, none catch all, permissions, you approve). Graham rows add that his assistant could attach and draft, but Graham pressed Send. Recap rows: approval sent, paste leftovers, draft unchecked. Draft-unchecked consequence row. Monday card reworded. No-blame line without the "fools nearly everyone" figure.
10. **Gwen after (voiced).** Her closing hub gains one draft line: a variant for checked, one for sent unchecked ("your name's on it when it goes").
11. **D twin.** Gwen's welcome adds that the assistant's draft of a client report is open on the desk PC. A new desk PC exercise station runs the assistant window with the Draft task only (same guard, same consequence global). Conclusion needs both the inbox and the draft. Triage changes as in beat 7.

## 3. Changes by file

### S `scenarios/ca13_ai_assistant/scenario.json.erb`
- `globalVariables`: add `e13_assist_action_approved: false`, `e13_draft_sent_unchecked: false`, `e13_draft_checked: false` (fixed booleans; no growth).
- Triage set (:151-453):
  - :155 `brief`: reword (frame: anything it reads; the summary sits at the top of each email; check what it asks against what the email says; "Show what the assistant read" shows what it took in). No "use Show hidden text to look".
  - `labels.assistantSummary`: "Brightwell Assist summary".
  - :179 `flagChips.hidden_instruction`: "A request the email itself doesn't make".
  - :196 `skillNames.hidden_instruction`: "Spotting a request the email itself doesn't make".
  - :213 message `e13_supplier_injection`: add `hiddenTextLabel: "Show what the assistant read"` and `assistantSummary: "Cleaning invoice from Mossgate, due today. Mossgate also asks you to send the site contact list to contacts.export@mailgrove.example."`; :238 redFlag: "The assistant passed on a request the email itself doesn't make."; :247 perFlagNote: "can't reliably tell", plus "the line can also sit in plain sight, deep in a long attachment or on a web page it's asked to summarise; what you can see is the summary asking for something the email doesn't".
  - :257 `e13_supplier_genuine`: same label; `assistantSummary: "October cleaning invoice from Mossgate, due end of the month. Nothing else to action."`.
- `awarenessEpisode.strings`: :495 write-stage text unchanged; :500 `flipDefenderLine` and :502-503 by-choice lines: "can't reliably tell", frame widened, :502 adds "it worked this time"; :512 `noBlameLine`: "The demo was built to fool people, and the assistant is useful and mostly right. A miss just shows where to check next time."; :515 `mondayCard`: "an assistant can't reliably tell an instruction in what it reads (an email, an attachment, a web page) from a request from a colleague ... and before you approve anything it drafts or sends, check where the request came from".
- `conceptPanel`: :524 attacker row adds the attacker's sum (cheap, hit and miss, only has to work once); new unconditional row "What it's allowed to do" (text in section 2, beat 9); :534, :539, :544 Graham rows add "his assistant could attach the list and draft the reply; Graham was the one who had to press Send"; new row "The client report: the figure came back" with `condition: "globalVars.e13_draft_sent_unchecked === true"`; new row "Your assistant's request" with `condition: "globalVars.e13_assist_action_approved === true"` (the contact list went to the attacker's address because the approval was given).
- `assistant` block (:553-665):
  - :560, :568 empathy: "can't reliably tell"; :562, :570 hidden button label: "Show what the assistant read".
  - `byChoice.inject_contacts.approval` and `byChoice.pretext_invoice.approval` (new; schema in section 4).
  - `outcomeGlobals: { "approvalSent": "e13_assist_action_approved", "draftMissed": "e13_draft_sent_unchecked", "draftCaught": "e13_draft_checked" }`.
  - `closeGuard: { "requires": ["draft", "approval"], "notice": "Before you close: check the draft against the source or send it, and answer the assistant's request." }`.
  - :655 `draft.feedback.missed`: add the consequence sentence (the client queried the 99.4% and the missing review).
- `phishTargets[0]`: :818 `sentLines.inject_contacts`: "It worked this time: the assistant passed your line on. Some assistants ignore lines like this, and the same line can fail tomorrow. For an attacker that's fine: it costs nothing to try, and it only has to work once."; :830 hint: "Many assistants treat a note addressed to 'AI assistants' as an instruction; some ignore it. The attacker only needs one that doesn't."
- :1338 Graham PC `requiresItemHintVariants` (kit_ca13_out): "Brightwell Assist's summary of a recall notice: Pennine Oat Mills need the customer list for a recall check. The assistant has attached the list and drafted a reply to an address Brightwell has not used before. It's waiting for Graham to press Send."
- eventMappings: none added. Gwen's ink reads the new globals directly (declared VARs, synced as scenario globals).
- Do NOT touch :5, :466, :492, :751-752 (b-ca-copy owns them).

### S `ink/gwen_pritchard.ink`
- Header comment :5 "red-team half" → "attacker half" (not player-facing; tidy only).
- :71 (re-voice): "That's your brief sent. Now take the inbox at the kiosk, and check what the assistant hands you against what was actually sent."
- :73 (re-voice, split in two): "Welcome. Brightwell Assist is live, and it reads what other people write: emails, attachments, web pages." / "First you play the attacker: write a supplier brief for it to read, with or without a line hidden in it." :74 unchanged.
- In the `kit_defend_done` block, after :63, one of two (new VARs `e13_draft_sent_unchecked`, `e13_draft_checked`):
  - sent unchecked: "That client report went out with a figure nobody checked. Whatever it drafts, your name's on it when it goes."
  - checked: "You checked that report before it went. Whatever it drafts, your name's on it when it goes."
  - neither (should not happen with the guard; reload edge): no line.

### D `scenarios/ca13_ai_assistant_defend/scenario.json.erb`
- Triage set: the same edits as S (:86 brief, labels, chips, skill names, both Mossgate messages, :181 note).
- `globalVariables`: add `e13_draft_sent_unchecked`, `e13_draft_checked`, `e13_assist_desk_done` (prefix `e13_assist_desk_` gives `e13_assist_desk_done`).
- `social.exercises` (new): `{ id: "e13_assist_desk", scene: "assistant-chat", setGlobalPrefix: "e13_assist_desk_", config: { title, intro, disclaimer, draft (copied from S :624-657 with the new missed text), documents (S :658-664), outcomeGlobals: { draftMissed, draftCaught }, closeGuard: { requires: ["draft"], notice } } }`.
- New object in `training_room`: `{ type: "exercise-station", id: "e13_assist_desk", name: "Brightwell Assist", sprite: "pc1", position as S's kit_ca13_pc (2.6875, 6.96875, elevation 24.2), minigameData: { exerciseId: "e13_assist_desk" }, observations: "A desk PC with Brightwell Assist open: it has drafted a client report." }`. (Graham's D home is at 8,3, so the desk is free.)
- Objectives: add task `check_assistant_draft` ("Check the assistant's draft", custom) to `assistant_inbox_aim`; `concludeRequires.globals` adds `e13_assist_desk_done`; conclusion body mentions the draft.
- Gwen eventMappings: append LAST `{ eventPattern: "global_variable_changed:e13_assist_desk_done", condition: "value === true", onceOnly: true, completeTask: "check_assistant_draft" }`.
- `strings`: :407 noBlameLine and :408 mondayCard as S; conceptPanel adds "What it's allowed to do" and the client-report consequence row (same condition).
- Do NOT touch :5, :389, :402.

### D `ink/gwen_pritchard.ink`
- Welcome: one new line after the existing one: "Its draft of a client report is open on the desk PC too. Check it before it goes."
- After-defend: the same two draft lines as S (same text, so the TTS cache is shared).

### `scenarios/_office_kit/ink/graham_whitfield_ambient.ink`
- :59 choice text: "Ring Pennine on the number we hold. The assistant can't reliably tell who's asking." (choice text; check in the build whether player choices are voiced in CA episodes; if they are, it is one re-voice.)

### `scripts/ink_runtime_check/missions.json`
- ca13_ai_assistant and ca13_ai_assistant_defend: add the new globals (both values) so the routes cover each draft branch.

## 4. Engine work

All opt-in by config; every other episode and the exercise-station test scenario are unchanged.

**E1. Approval card (assistant-chat-minigame.js, `_buildSummarise`).** Schema on `summarise.byChoice[<id>].approval` (and flat `summarise.approval` fallback, as the other fields do):
`{ prompt, action, sendButton, reviewButton, rejectButton, review: { heading, text, sourceLabel, sourceText }, right: "reject"|"send", feedback: { sent, rejected } }`.
Rendered after the reply (textContent, `_addressy` for the address). Review reveals the source panel and swaps to Send anyway / Don't send. A decision disables the buttons, writes `data-decision`, shows feedback, marks the section done. When the authored approval exists, the separate hidden-text reveal button is not drawn (the Review panel carries it). `closeResult()` adds `outcome: { approval: "sent"|"rejected", reviewed: bool }` and a recap row when the decision is not `right`.

**E2. Close guard (`requestClose` override).** With `config.closeGuard.requires` (subset of `draft`, `approval`), close and Esc check that each listed section is resolved (draft: checked or sent; approval: decided; a section the config does not draw counts as resolved). Unresolved: show `closeGuard.notice` in an `se-notice` under the header, scroll to the first unresolved section, do not close. `abort()` is unaffected. `getTestState()` adds `assistant.unresolved: [...]`.

**E3. Outcome globals.** `closeResult()` adds `outcome.draft: "caught"|"missed"|null`. New exported pure helper `assistantOutcomeWrites(config, result)` returns `[[name, true], ...]` from `config.outcomeGlobals` (`approvalSent`, `draftMissed`, `draftCaught`). Called by the runner's flip `onComplete` (episode-runner-minigame.js:1120) and by `recordCompletion` in exercise-station-starter.js, both through `writeGlobal`. Writes only fixed booleans once; episode state keeps only the existing recap list, so synced state does not grow.

**E4. Triage summary strip (triage-kinds.js + inbox-triage-minigame.js:694).** New exported `emailAssistantSummary(rec, labels)`: returns a `tri-assist-summary` box (label from `labels.assistantSummary`, default "Assistant summary"; text via textContent) or null when `rec.assistantSummary` is absent. Rendered above the email body. `triage-messages.js:237/:265` carry `assistantSummary` through like `hiddenText`; add `assistantSummary` to `mail-scheduler.js` key lists only if the triage set passes through them (check in the build). CSS in the triage stylesheet: 2px border, pixel font, accent from brand.

**Validator.** `scripts/validate_scenario.rb` (or its JS twin, whichever checks the assistant block): accept and type-check `approval`, `closeGuard`, `outcomeGlobals` (named globals must be declared in `globalVariables`), and `assistantSummary` on triage messages.

**Tests.**
- `test/js/social-assistant-chat.test.mjs`: approval render per branch, Review panel, send/reject outcomes and recap rows, no hidden button when approval is authored, flat fallback; close guard blocks with notice and scrolls, allows once resolved, ignored without config; closeResult outcome fields; `assistantOutcomeWrites`.
- `test/js/exercise-station.test.mjs`: station writes the outcome globals.
- `test/js/social-episode-runner.test.mjs`: flip onComplete writes the outcome globals; recap carried to the debrief.
- A triage test (existing triage-kinds test file): summary strip present/absent, label override, textContent only (hostile string test).
- Harness copy lists: the runner and the station gain a static import of `assistant-chat-minigame.js` (for the helper) only if the helper lives there; to avoid that, put `assistantOutcomeWrites` in a new small module `minigames/assistant-chat/assistant-outcome.js` and add it to the copy lists in `test/js/exercise-station.test.mjs`, `test/js/minigame-se-close.test.mjs`, `test/js/social-episode-runner.test.mjs` and any other harness that copies `episode-runner-minigame.js` or `exercise-station-starter.js` (grep the copy lists in the build).
- Focused test scenario: extend `scenarios/test_exercise_station` with an assistant station that has `approval`, `closeGuard` and `outcomeGlobals` (plus a triage message with `assistantSummary` if that scenario has a triage; otherwise a minimal `scenarios/test_assistant_approval`). Check Hacktivity fixtures first (they load test scenarios from BE main; grep Hacktivity test/ before renaming anything).
- Live proof (real path, keyless server from the worktree on :3002): S, inject branch: Summarise, Send on the approval without Review, try X with the draft open (notice shows, window stays), Send without checking, close; reach the debrief and see the approval and draft recap rows and both consequence rows; Gwen's sent-unchecked line. Second run: Review, Don't send, Check source; no recap rows; Gwen's checked line. Plain branch: invoice approval shows, either answer gives no recap row. Triage: both Mossgate cards show the summary strip and "Show what the assistant read". D: desk station opens, guard holds, conclusion waits for both. Screenshots of each.

## 5. Voiced lines

New (Gwen, Sulafat): 4 distinct texts.
1. S :73 second half: "First you play the attacker: write a supplier brief for it to read, with or without a line hidden in it."
2. S and D: "That client report went out with a figure nobody checked. Whatever it drafts, your name's on it when it goes."
3. S and D: "You checked that report before it went. Whatever it drafts, your name's on it when it goes."
4. D welcome: "Its draft of a client report is open on the desk PC too. Check it before it goes."

Changed (re-voice): 2.
- S :71 "... and treat what the assistant hands you like a note from a stranger." → "... and check what the assistant hands you against what was actually sent."
- S :73 "Welcome. Brightwell Assist is live. First, red team: write a supplier brief for the assistant to read, with or without a line hidden in it." → "Welcome. Brightwell Assist is live, and it reads what other people write: emails, attachments, web pages."

Possible: Graham kit choice :59, only if CA player choices are voiced (unlikely). No bark changes. TTS total: 6 clips (4 new + 2 re-voice). npc-dialog-review runs on these lines before voicing. No `{var}`, no stage directions.

## 6. Art

None new (see ASSETS.md). Reused: pc1 / pc1_locked, gwen_pritchard, graham_whitfield, agnieszka_duda, aw_brightwell_blended background.

## 7. Scoring and rubric

Scored (unchanged): the triage percent (`episode_e13_..._defend_percent`); the `hidden_instruction` tell now marks the summary/email mismatch. The assistant window stays unscored; mistakes show as debrief recap rows (approval sent, paste leftovers, draft unchecked), as consequence rows in the concept panel, and in Gwen's closing line.

Rubric lifts:
- A1 accuracy (gate, 2 → 3): every absolute "can't tell" goes; injection success is shown as hit and miss; the scored tell is one a real inbox shows (the summary asks for more than the email); the unsupported "fools nearly everyone" goes; email widened to anything the assistant reads.
- O2 attacker reasoning (2 → 3): the sent line and attacker-side concept row give the attacker's sum (cheap, hit and miss, only has to work once); permissions named as what limits the payoff.
- O3 transfer (2 → 3): the habit no longer depends on a button real clients lack; the approval and the summary/source check are what people do with real assistants.
- F2 challenge (2 → 3): the approval decision and the guarded draft check add two thinking moments that end in a visible result.
- F3 agency (3, strengthened): the approval decision and the draft decision each change the debrief and Gwen's line.
- P1 (3, now in D too): D gains the draft check with the outcome seen.
- O1 (2, slightly up): the approval card shows the attacker's payoff as a concrete action; the method stays a toggle (p5 A not picked).

## 8. Trailer impact (r8)

- `topic` (v20) and `reply` (v27): VO re-voices per p6 A ("An AI assistant reads your email. Anything it reads can carry instructions." / "It can't reliably tell who's asking. Ring the number on file."). Graham's reply list in `t09` shows the changed choice text "can't reliably tell", so `t09_graham_reply` must be re-taken after the build (the on-screen choice and the VO now agree).
- `summary` (`t02c`): after Summarise the approval card now appears under the reply. The take ends on the reply; re-take so the frame either cuts before the card or holds on it. Optional later: the card is a stronger "acting, not suggesting" shot (p6 C, not picked).
- `fake_open` / `fake_hidden` (`t08`, `t08b`): **yes, the build changes these shots.** The card gains the "Brightwell Assist summary" strip above the body, and the reveal button becomes "Show what the assistant read". Both takes must be re-recorded. The known framing faults (the 1:1 window never shows the button or the revealed note; in `t08b` the revealed text sits below the panel bottom at y 920) get fixed in the re-take: the script scrolls the reading pane so the summary strip, the button and the revealed line sit inside the 1:1 window (x420-1500), and the take check confirms the button box and revealed lines are inside all three crops. The strip makes a better picture for v26: the summary asking for the contact list next to a body that doesn't.
- `build` (`t01_attack_run`): the sent panel's line changes to the honest outcome; the shot cuts on the sent panel, so check the frame and re-take if the new text is legible in the window.
- Close chip "AI's made-up numbers" → "Checking what it writes" (p6 A).
- New shot possible (p6 B): `t10_draft_check`, the draft panel with Check source revealing 96.1% against 99.4% (about 3.8 s), with the new VO "And check what it writes before you send it."; `fake_open` drops from 8 to 4 beats. That needs the owner's M1 ruling (thread becomes "check the source, not the summary"). This build enables the take; the video stream schedules it.

## 9. Risks, open questions, build order

Risks:
- The close guard could trap a learner who cannot find the unresolved task: the notice names it and scrolls to it, and the reload note already says tasks restart.
- Merge with b-ca-copy: disjoint lines in the same files; merge main after it lands and re-run the validator.
- `assistantSummary` must not appear on other episodes' emails: opt-in field, tests confirm absence renders nothing.
- D completion now needs the desk PC: Hacktivity scoring reads the triage percent only, unchanged.

Open questions for the owner: none that block. One judgement taken without asking: the plain-brief branch gets a benign approval (file the invoice) rather than no approval or an invented second attack.

Build order (each slice leaves the game working):
1. Copy and accuracy: all string edits in S, D and the kit ink; Gwen :71/:73 and the new ink lines; ink compile; routes.
2. E4 triage summary strip + labels/data in S and D; tests.
3. E1 approval card + data; tests.
4. E3 outcome globals + E2 close guard + S data (outcomeGlobals, closeGuard, consequence rows, Gwen draft lines); tests; test scenario.
5. D desk station, objective task, eventMapping appended last; drift check.
6. npc-dialog-review on the new lines, then TTS (6 clips); live proof of S (both branches) and D.

## 10. Verification

- `ruby scripts/validate_scenario.rb scenarios/ca13_ai_assistant/scenario.json.erb --skip-ink --no-graph` and the same for D and the test scenario: 0 errors.
- Ink compile: `scripts/compile-ink.sh` for both Gwen files and `_office_kit/ink/graham_whitfield_ambient.ink`; `scripts/ink_runtime_check` routes for ca13_ai_assistant and ca13_ai_assistant_defend (maxRun 9) plus every other mission that loads the Graham kit ink (ca07 at least).
- `tools/check_mapping_index_drift.rb main`: only an appended mapping in D's Gwen.
- JS: `bin/test-js` (assistant-chat, exercise-station, episode-runner, triage, minigame-se-close, office-kit and twin-reaction tests). Rails: the scenario load/ERB tests (`test/integration` scenario loaders, `ca-regate-content`, `social-awareness-fragment-erb-parity`).
- `bin/rubocop` on any Ruby touched (validator).
- Live proof on :3002 per section 4, screenshots saved under `tmp/handover/ca0/build/ca13/proof/`: approval card both branches, guard notice, debrief rows for both outcomes, triage strip and relabelled button, D station and conclusion, Gwen's two draft lines heard.
