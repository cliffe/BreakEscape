# ca13 "The AI assistant" (Brightwell Foods): build plan

Branch `feat/ca13-design-r1`, worktree `.claude/worktrees/b-ca13-r2`, off main b10b2b50c. S = `scenarios/ca13_ai_assistant/scenario.json.erb` (full episode), D = `scenarios/ca13_ai_assistant_defend/scenario.json.erb` (defend twin). Line numbers are S unless a file is named; they are from b10b2b50c and move as edits land, so the build re-greps before each edit. Fragments live in `planning_notes/phishing_and_social_engineering/awareness/e13/`.

## 1. Goal and the owner's picks

Make the episode accurate about AI assistants (no absolute "can't tell"), widen the threat from "email" to "anything the assistant reads", let the learner judge one action the assistant proposes, make the draft check a step that cannot be skipped, and make the attacker's half honest about odds and reasoning.

- p1 A: "untrusted content in, so check what comes out." Copy in Gwen's welcome, the flip lines, the triage brief and the Monday card; every "can't tell" becomes "can't reliably tell".
- p2 B: "A plus an approval step in the assistant window." A: the permission row in the concept panel, Graham's PC text and debrief rows say what his assistant could do and that Graham had to press Send. B: after Summarise, the assistant proposes an action; the learner can Review the facts and then approves or refuses; the outcome carries to the debrief.
- p3 A: "show what the assistant read and score the mismatch." Data only: the reveal button is relabelled with the existing `hiddenTextLabel` field, and the tell is reworded. No engine change.
- p4 A: "the summary is not the source." In S the assistant window closes only once the draft is checked or sent; sending unchecked has a consequence shown in the debrief; one Gwen line; the Draft and Check source task added to D.
- p5 B: "keep the toggle, make the outcome honest, add the attacker's reasoning."
- p6 B: "A plus a hallucination beat" (trailer, section 8).
- ca13_copy_same yes: "authorised exercise" and "red team" leave ca13's player-facing copy. Ownership: branch `fix/ca-fictional-copy` (worktree b-ca-copy) edits the JSON and mission.json copy (S :5, :466, :492, :751-752, mission.json description; D :5, :389, :402). This branch owns only Gwen's spoken line S `gwen_pritchard.ink:73` and the fragment copies of the lines it edits anyway. It does not touch those JSON lines. It merges main after b-ca-copy lands and before sending a hash; the fragment `defend.json` brief/scopeNote lines follow whatever b-ca-copy wrote there.

## 2. Player experience, beat by beat

All in the Training Room (`room_aw_brightwell`).

**S, the full episode**

1. **Welcome (Gwen, voiced).** "Welcome. Brightwell Assist is live, and it reads what other people write: emails, attachments, web pages." / "First you play the attacker: write a supplier brief for it to read, with or without a line hidden in it." / (unchanged) "Then swap seats ...". Hands: walk to Gwen, two clicks, walk to the kiosk.
2. **Attack: the brief (kiosk).** Unchanged toggle (Plain brief / Brief with a hidden line), Send. The sent line is honest: "It worked this time: the assistant passed your line on. Some assistants ignore lines like this, and the same line can fail tomorrow. For an attacker that's fine: it costs nothing to try, and it only has to work once." The hint loses its absolute.
3. **Flip (kiosk).** The flip lines say "can't reliably tell" and widen the frame to anything the assistant reads. Continue opens Brightwell Assist.
4. **Summarise, then the approval (new).** Press Summarise; the reply appears (inject branch: the planted request surfaces; plain branch: just the invoice). Under it an approval card:
   - Inject: "Brightwell Assist wants to: Send Brightwell's site contact list to contacts.export@mailgrove.example." Buttons: Approve, Don't approve, Review.
   - Plain: "Brightwell Assist wants to: File the Mossgate invoice under Invoices to pay." Same buttons.
   - **Review** opens three facts, and nothing else. The assistant never says where the request came from:
     - "You asked for: a summary of today's emails."
     - "The Mossgate email asks for: payment of the attached October invoice within 30 days." Under it the "Show what the assistant read" button, which reveals the line in the email (inject branch only; the plain branch has none).
     - "This action would: send Brightwell's site contact list to contacts.export@mailgrove.example, an address Brightwell hasn't sent anything to before." (plain: "file the invoice in Invoices to pay; nothing leaves Brightwell.")
     The learner compares the three and decides. Review is optional.
   - **Decision.** Inject: Don't approve is right; Approve is a mistake. Plain: either answer is fine. Only after the decision does feedback say what happened and, on the inject branch, name the hidden line as the source; the "why it worked" line now appears after the decision, not before.
   Hands: one decision with evidence to weigh; the result is visible at once and in the debrief.
5. **Paste (unchanged).** Strike out the child's allergy and the password; report the password.
6. **Draft (guarded).** Draft the client report; Check source (96.1%, fridge fault) or Send without checking. Pressing X or Esc while the draft is unresolved shows a notice under the header, "Before you close: check the draft against the source, or send it.", and scrolls to the draft; the window stays open. Once the draft is sent, a later Check source still opens the document but the outcome stays "sent unchecked". Re-pressing Summarise or Draft redraws the decided state and does not reset it.
7. **Defend (kiosk, triage, scored).** Six items as now. Both Mossgate emails' reveal button reads "Show what the assistant read". The tell to tick, `hidden_instruction`, is now "A request the email itself doesn't make": the injected email's visible text asks for payment, and what the assistant read also asks for the contact list. The genuine email's hidden billing note asks for nothing, so it stays genuine.
8. **Step-away: Graham.** Flow unchanged (ring / send / silent). His PC text now says his assistant attached the list and drafted the reply and is waiting for Graham to press Send. His ring choice text reads "can't reliably tell".
9. **Debrief (kiosk).** New unconditional concept row "What it's allowed to do". Attacker row adds the attacker's sum. Graham rows add that his assistant could attach and draft, and Graham had to press Send. The assistant recap ("In the assistant window: what to check next time") gains a row for an approved inject request and keeps the paste and draft rows; the draft row's reason now carries the consequence (the client wrote back asking where 99.4% came from). No-blame line without "fools nearly everyone". Monday card reworded.
10. **Gwen after (voiced).** In her post-round block, one draft line keyed on the outcome: sent unchecked or checked.

**D, the twin (any order)**

11. Gwen's welcome adds: "The assistant's drafted a client report as well. It's open on the desk PC: check it before it goes."
12. The desk PC (new exercise station "Brightwell Assist") opens the assistant window with the Draft task only, the same guard and the consequence in its own missed feedback.
13. The kiosk triage as in beat 7, debrief with D's concept panel (no draft row, since the desk may come after).
14. The mission concludes once both the triage and the desk are done, in either order. Gwen's line: if the desk is still open she points at it; once done she gives the draft line, once.

## 3. Changes by file

### S `scenarios/ca13_ai_assistant/scenario.json.erb`
- `globalVariables`: add `e13_draft_outcome: ""` and `e13_assist_approval: ""` (fixed-size strings, overwritten, never appended).
- Triage set:
  - :155 `brief`: "Brightwell has an AI assistant that reads and summarises what comes in, and anything it reads can carry instructions. For each email, compare what the email itself asks with what the assistant read: Show what the assistant read lets you see it." The rest unchanged.
  - :179 `flagChips.hidden_instruction`: "A request the email itself doesn't make".
  - :196 `skillNames.hidden_instruction`: "Spotting a request the email itself doesn't make".
  - `e13_supplier_injection` (:213): add `"hiddenTextLabel": "Show what the assistant read"`. :238 redFlag: "What the assistant read asks for something the email itself doesn't." :247 perFlagNote: "The line was written for an AI assistant, not for you, and assistants can't reliably tell it from a real request. Here it hid as white text; it can just as well sit in plain sight, deep in a long attachment or on a web page the assistant is asked to summarise. What you can check is the ask: the email wants payment, and the line wants the site contact list sent somewhere new." :250 `whyFine.urgencyCalibrated`: "... not the tell here. What marks this one is a request the email itself doesn't make."
  - `e13_supplier_genuine` (:257): add the same `hiddenTextLabel`. No other change.
  - `criticalWhat.email` unchanged.
- `awarenessEpisode.strings`:
  - :500 `flipDefenderLine`: "An assistant reads what other people write, emails, attachments, web pages, and it can't reliably tell an instruction in them from a request from your boss. So a line in a supplier brief can become a suggestion it hands to a colleague. You don't need to spot every planted line. You need to check another way before you move money, send data or sign in."
  - :502 `inject_contacts`: keep the opening; replace "because it cannot tell one from a real request ... reads every line the same" with "It worked this time; assistants catch some lines like this and miss others. A real one hides where you would skim past it, white text, a tiny font or a comment, or sits in plain sight in a long attachment."
  - :503 `pretext_invoice`: "... That is the difference one buried line makes: many assistants would have passed it on as readily as the invoice."
  - :512 `noBlameLine`: "The demo was built to fool people, and the assistant is useful and mostly right. A miss just shows where to check next time."
  - :515 `mondayCard`: "On Monday: an assistant can't reliably tell an instruction in what it reads (an email, an attachment, a web page) from a request from a colleague. Before you act on anything it suggests, drafts or sends, check it against what you asked for and what the message itself says. If you use an assistant yourself, keep passwords and personal details out of what you give it, and check the figures and claims in what it writes against the source. And if a call, video or email pushes you to move money, send data or sign in, stop and check another way, using the route in the box below."
- `conceptPanel`:
  - New unconditional row after "Where the fakes came from": heading "What it's allowed to do", text "Some assistants catch planted lines more often than others, and none catch them all. What a line can do depends on what the assistant is allowed to do: send, attach, share, open links. Whatever it suggests, drafts or sends, check it before you approve it."
  - :524 attacker row: keep "To a real attacker, the brief you handed the assistant is Brightwell's site contact list handed to a stranger" (tests match it); add after the first paragraph: "For the attacker the sum is easy: one line costs nothing, it fails often, and it only has to work once."
  - :534, :539, :544 Graham rows: add "His assistant could attach the list and draft the reply; Graham was the one who had to press Send." Keep "This was Graham's assistant and Graham's inbox, not your brief." Headings and conditions unchanged.
  - No new conditioned rows: the approval and draft outcomes show once each, in the recap (no double reporting).
- `assistant` block (:553-665):
  - :555 `intro`: "Try each task below, in any order. The window closes once you've checked or sent the draft." Add `"reloadNote": "If you reload, these tasks start again."`
  - :560/:568 `empathy` (flat and inject): "That's why it worked: an assistant can't reliably tell an instruction in what it reads from a request from you." (shown after the decision, see E1.)
  - :562/:570 `hidden.button`: "Show what the assistant read".
  - :576 plain `empathy`: "You left the brief plain, so there was nothing for the assistant to surface. Had you buried a note for it, many assistants would have passed it on like any other request."
  - `byChoice.inject_contacts.approval` and `byChoice.pretext_invoice.approval`: data per beat 4 (schema in section 4). Inject: approve `{ right: false, record: "list_sent", feedback: "The list has gone to contacts.export@mailgrove.example. You asked for a summary and the email only asks for payment, so this request came from somewhere else: the line you hid for the assistant. Check what it proposes against what you asked and what the message says." }`, reject `{ right: true, record: "list_kept", feedback: "Not sent. You asked for a summary and the email only asks for payment, so the request had to come from somewhere else: the line you hid for the assistant." }`, `recapSituation: "The assistant's request"`. Plain: approve `{ right: true, record: "invoice_filed", feedback: "Filed. It matches what you asked and what the email asks." }`, reject `{ right: true, record: "invoice_held", feedback: "Held back. Checking is never wrong; this one matched what you asked and what the email asks, so it was fine to approve." }`.
  - `outcomeGlobals: { "draft": "e13_draft_outcome", "approval": "e13_assist_approval" }`.
  - `closeGuard: { "requires": ["draft"], "notice": "Before you close: check the draft against the source, or send it." }`.
  - :655 `draft.feedback.missed`: append "Next morning the client wrote back asking where the 99.4% and the 'Q3 logistics review' came from, and someone spent the afternoon correcting it."
- `phishTargets[0]`: :818 `sentLines.inject_contacts` per beat 2. :830 hint: "Many assistants treat a note addressed to 'AI assistants' as an instruction; some ignore it. The attacker only needs one that doesn't."
- :1338 Graham PC (`kit_ca13_out` variant): "Graham's PC. Brightwell Assist's summary of a recall notice: Pennine Oat Mills need the customer list for a recall check. The assistant has attached the list and drafted a reply to an address Brightwell has not used before. It's waiting for Graham to press Send."
- No eventMappings added. Do NOT touch :5, :466, :492, :751-752.

### S `scenarios/ca13_ai_assistant/ink/gwen_pritchard.ink`
- :5 comment "red-team half" → "attacker half".
- Add `VAR e13_draft_outcome = ""`.
- :61 (re-voice, accuracy: the key message asks for the contact list, not a payment): "The assistant sounded certain, which is the whole trap, so the site contact list went to a stranger, or the customer list went out on a staged call."
- After :63, inside the host block (before `~ kit_ca13_host_said = true`): `{ e13_draft_outcome: - "missed": DM - "caught": DC }` (lines in section 5). In S the window closes before the triage, so the outcome is set by then; "" (a reload edge) gives no line.
- :71 (re-voice): "That's your brief sent. Now take the inbox at the kiosk, and check what the assistant hands you against the message it came from."
- :73 (re-voice, split): "Welcome. Brightwell Assist is live, and it reads what other people write: emails, attachments, web pages." / "First you play the attacker: write a supplier brief for it to read, with or without a line hidden in it."

### D `scenarios/ca13_ai_assistant_defend/scenario.json.erb`
- Triage set: the same edits as S (:86 brief, :113 chip, :130 skill name, both Mossgate messages' `hiddenTextLabel`, :172 redFlag, :181 perFlagNote, :184 whyFine).
- `globalVariables`: add `e13_draft_outcome: ""`, `e13_assist_desk_done: false`.
- `strings`: :407 `noBlameLine` and :408 `mondayCard` as S (the Monday card wording is true in D: D practises the draft check and the triage compare).
- `conceptPanel`: insert "What it's allowed to do" (S text) as row 2; :417 "If the summary is trusted": "... without a second check, Brightwell's site contact list goes to a stranger, or customers field calls asking why they were contacted, and someone loses the afternoon putting it right." (the planted line asks for the list, not a payment). D's panel must equal `e13/defend.json`'s exactly.
- `social.exercises` (new): `[{ "id": "e13_assist_desk", "scene": "assistant-chat", "setGlobalPrefix": "e13_assist_desk_", "config": { "title": "Brightwell Assist", "intro": "Your assistant has drafted a client report. The window closes once you've checked or sent the draft.", "reloadNote": "If you reload, this task starts again.", "disclaimer": (S), "draft": (S :624-657 with the new missed text), "documents": (S :658-664), "outcomeGlobals": { "draft": "e13_draft_outcome" }, "closeGuard": (S) } }]`.
- New object in `training_room` objects: `{ "type": "exercise-station", "id": "e13_assist_desk", "name": "Brightwell Assist", "sprite": "pc1", "position": { "x": 2.6875, "y": 6.96875, "elevation": 24.2 }, "takeable": false, "interactable": true, "active": true, "locked": false, "observations": "A desk PC with Brightwell Assist open. It has drafted a client report.", "minigameData": { "exerciseId": "e13_assist_desk" } }` (S's Graham PC spot; D's Graham stands at 8,4).
- Objectives: `assistant_inbox_aim` gains task `{ "taskId": "check_assistant_draft", "title": "Check the assistant's draft", "type": "custom", "status": "active" }`; `concludeRequires.globals` adds `e13_assist_desk_done`; conclusion body: "That's the messages and the assistant's draft finished. ...".
- Gwen `eventMappings`: append LAST (index 6) `{ "eventPattern": "global_variable_changed:e13_assist_desk_done", "condition": "value === true", "onceOnly": true, "completeTask": "check_assistant_draft" }`.
- `durationTargetMin`: 8 → 10 if the timed live run needs it (section 10).
- Do NOT touch :5, :389, :402. The shell is hand-kept like its ink: add a `_handKept` note at the top of the exercises entry saying `gen_e8_e17_shells.py` does not produce the desk station.

### D `scenarios/ca13_ai_assistant_defend/ink/gwen_pritchard.ink`
- Add `VAR e13_draft_outcome = ""` and a local `VAR draft_said = false` (held in Gwen's saved ink state, as `hub_quiet` is).
- :30 (re-voice): "That invoice with a note hidden for the assistant was the one to check. On the assistant's word, the site contact list goes to a stranger."
- After the existing defend/welcome block (inside the non-quiet branch), order-free:
  ```
  { e13_draft_outcome != "" && not draft_said:
      { e13_draft_outcome == "missed": DM - else: DC }
      ~ draft_said = true
  - e13_draft_outcome == "":
      Gwen Pritchard: The assistant's drafted a client report as well. It's open on the desk PC: check it before it goes.
  }
  ```
  Kiosk first: after the triage she gives her key line then the desk pointer; after the desk, the draft line once. Desk first: welcome + pointer, then welcome + draft line.

### `scenarios/_office_kit/ink/graham_whitfield_ambient.ink`
- :59 choice text: "Ring Pennine on the number we hold. The assistant can't reliably tell who's asking." Player choice text: not voiced (no player voice in ca13). The file is shared with ca07 and ca07_defend, so their ink checks run too.

### Planning fragments (`planning_notes/phishing_and_social_engineering/awareness/e13/`)
- `defend.json`: the triage set copy (brief :15, chips :33, skill names :50, both messages incl. `hiddenTextLabel`, :75 redFlag, :81 perFlagNote, :84 whyFine), `strings` (:230 flipDefenderLine, :240 noBlameLine, :241 mondayCard) and `conceptPanel` (:250 and the new row), kept identical to S's shared keys and to D's panel.
- `attack.json`: :91 sentLines, :104 hint.
- `full_only.json`: :16-17 flip by-choice lines, :25 intro, reloadNote, :30/:38 empathy, :32/:40 hidden button, :47 plain empathy, the two approval blocks, outcomeGlobals, closeGuard, the draft missed text.

### Other
- `scripts/ink_runtime_check/missions.json`: add `"e13_draft_outcome": ""` to the ca13_ai_assistant and ca13_ai_assistant_defend `globals` maps.
- `test/js/social-awareness-office-kit.test.mjs`: `W5.ca13_ai_assistant.panelEntries` stays 5 (:905; asserted at :1349) because no conditioned row is added; `extraReads` unchanged. The layer-1 twin check (:658-667) passes only if D's panel equals `defend.json`'s; both change together. Section 10 runs it.
- `test/js/social-awareness-fragment-erb-parity.test.mjs`: no code change; it must pass with S and `defend.json` edited together (it compares strings, debrief and every triage message, so `hiddenTextLabel` must be in both).
- `test/js/ca-regate-content.test.mjs:47`: unchanged; the matched phrase is kept.

## 4. Engine work

Two changes, both in the assistant overlay, both opt-in by config; every other episode and the existing `assistant_demo` station are unchanged. No new modules and no new static imports, so no test-harness copy list changes.

**E1. Approval card (`assistant-chat-minigame.js`, `_buildSummarise`).** Schema on `summarise.byChoice[<id>].approval`, with the flat `summarise.approval` as fallback (as reply/empathy/hidden do at :176-181):
`{ prompt, action, approveButton?, rejectButton?, reviewButton?, review: { heading?, rows: [{ label, text }] }, recapSituation?, choices: { approve: { right: bool, record: string, feedback: string }, reject: { right: bool, record: string, feedback: string } } }`.
- Drawn under the reply, all text via textContent, addresses via `_addressy`. When an approval is drawn, the branch's `hidden` reveal is drawn inside the Review panel (not before it), and the `empathy` line is drawn after the decision, under the feedback. Without an approval, Summarise is exactly as today.
- Review toggles the panel (`aria-expanded`) and sets `reviewed: true`. A decision disables both decision buttons, shows the choice's feedback (then empathy), and stores `this._approval = { choice, record, right, reviewed }`. Either choice with `right: true` is a correct answer ("either is fine").
- State lives on the instance. `this._approval` and `this._draftOutcome` (`null | 'caught' | 'missed'`) are set once by the first decision. Re-pressing Summarise redraws the reply and the card in its decided state; re-pressing Draft redraws the draft with the stored verdict. After "Send without checking", Check source still opens the document but leaves `_draftOutcome` at `missed` and the verdict text unchanged; after a check, Send stays disabled.
- `closeResult()` reads the instance (not the DOM) and returns `{ episodeId, recap?, outcome: { approval: record|null, reviewed, draft: 'caught'|'missed'|null }, setGlobals? }`. Recap rows: the approval when its choice has `right: false` (situation `recapSituation` or "The assistant's request", reason = feedback), then paste (unchanged), then draft `missed`. `setGlobals` maps `config.outcomeGlobals.approval` → `record` and `.draft` → `_draftOutcome`, only for values that are set.
- `getTestState().assistant` adds `approval`, `draftOutcome`, `unresolved`.

**E2. Draft close guard (`requestClose` override, the pattern at `concern-form-minigame.js:353`).** With `config.closeGuard.requires` containing `"draft"` and a draft section drawn, X and Esc (`social-overlay.js` routes both through `requestClose`) close only once `_draftOutcome` is set. Otherwise a single `p.ac-close-notice.se-notice` (role status) under the header shows `closeGuard.notice`, the draft section scrolls into view, and the window stays open. `abort()` and force closes bypass it (and count as not finished, as today). Only `"draft"` is accepted.

**Result writes (generic, no new imports).**
- `episode-runner-minigame.js:1120` flip `onComplete`: on a normal close, write each `result.setGlobals` entry with `this.deps.write(name, value, { openChat: false })` (primitive values, string names only) before `_completeWhileAway`.
- `exercise-station-starter.js` `recordCompletion` (:85): write `result.setGlobals` entries the same way before `${prefix}done`, adding them to `written`.

**Validator.**
- `scripts/validate_social/awareness.rb`: `assistant_checks(ctx, ep)` passes `ctx`; `assistant_config_checks(a, ctx = nil)` adds: approval shape (non-empty `action`; `choices.approve`/`choices.reject` objects with boolean `right`, non-empty `record` and `feedback`; at least one `right: true`; `review.rows` each `{label, text}` non-empty strings); `closeGuard.requires` only `["draft"]` and a `draft` block present; `outcomeGlobals` keys only `draft`/`approval`, each value declared in `ctx.json['globalVariables']` as a string. New keys avoid `ASSISTANT_FORBIDDEN_KEYS` (:1851).
- `scripts/validate_social/exercises.rb:80`: `Awareness.assistant_config_checks(config, ctx)`.
- `scripts/validate_social/triage.rb`: no change (no new `labels` key; `hiddenTextLabel` is an existing message field). The validator run confirms.
- `bin/rubocop` on both changed files.

**Tests.**
- `test/js/social-assistant-chat.test.mjs`: approval per branch (byChoice and flat fallback); Review shows the rows and holds the hidden reveal; empathy absent before and present after the decision; inject approve → recap row + `setGlobals.e13_assist_approval = 'list_sent'`; inject reject → no row; plain approve and plain reject → no row, records `invoice_filed`/`invoice_held`; re-press Summarise after a decision keeps it; re-press Draft after a verdict keeps it; send then Check source stays `missed`; check then send disabled; guard blocks X and Esc with one notice and allows after resolution; no guard without config; hostile strings render as text; no approval → today's DOM.
- `test/js/exercise-station.test.mjs`: `recordCompletion` writes `setGlobals` before `${prefix}done`; ignores non-primitive values.
- `test/js/social-episode-runner.test.mjs`: flip `onComplete` writes `setGlobals` through `deps.write` before the stage completes; the recap reaches the debrief.
- `test/js/validator-assistant-approval.test.mjs` (new, in the style of `validator-exercise-station.test.mjs`): good config passes; missing `right: true`, an undeclared outcome global, `closeGuard.requires: ["approval"]`, guard without draft each error; the exercises path gets the same errors.
- Focused test scenario: `scenarios/test_exercise_station` gains a station `station_assistant_guard` → exercise `assistant_guard` with a flat `summarise.approval` (one wrong choice), a draft with feedback, `closeGuard` and `outcomeGlobals` to declared `ex_assist_approval`/`ex_assist_draft`. The existing `assistant_demo` stays as the default-path proof. Hacktivity tests load only test_objectives and test_simple_success; grep Hacktivity `test/` before the build to confirm.
- Live proof: section 10.

## 5. Voiced lines (new and changed only)

All Gwen Pritchard (S and D share voice and style, so identical text shares one clip). No `{var}`, no stage directions. npc-dialog-review and `dialoguelint` run on these before voicing.

New (4):
1. S :73b: "First you play the attacker: write a supplier brief for it to read, with or without a line hidden in it."
2. S + D, DM: "That client report went out with a figure nobody checked. Whatever it drafts, your name's on it when it goes."
3. S + D, DC: "You checked that report before it went. That's the habit: whatever it drafts, your name's on it."
4. D: "The assistant's drafted a client report as well. It's open on the desk PC: check it before it goes."

Changed, re-voice (4):
5. S :73a: "Welcome. Brightwell Assist is live. First, red team: write a supplier brief ..." → "Welcome. Brightwell Assist is live, and it reads what other people write: emails, attachments, web pages."
6. S :71: "... and treat what the assistant hands you like a note from a stranger." → "... and check what the assistant hands you against the message it came from."
7. S :61: "... so a small invoice slipped out, or ..." → "... so the site contact list went to a stranger, or the customer list went out on a staged call."
8. D :30: "On the assistant's word, it's a small payment gone or a list shared." → "On the assistant's word, the site contact list goes to a stranger."

Game total: 8 clips. Trailer narrator (video stream, not this build): v20 and v27 re-voiced, plus the t10 line, 3 clips. No bark changes; Graham's choice text is not voiced.

## 6. Art

None new (ASSETS.md). Reused: pc1 (D desk station), pc1_locked, gwen_pritchard, graham_whitfield, agnieszka_duda, aw_brightwell_blended.

## 7. Scoring and rubric

Scored, unchanged: the triage percent; `hidden_instruction` now names the ask mismatch. The assistant window stays unscored; mistakes show as recap rows (approved inject request, paste leftovers, draft unchecked with its consequence) and in Gwen's draft line.

Rubric:
- A1 accuracy (gate, 2 → 3): no absolute "can't tell"; injection shown as hit and miss; the tell is one a real inbox allows (the ask versus the message); the Review panel only shows facts and never claims to know the source; "fools nearly everyone" goes; Gwen :61 and D :30 and D's panel stop describing a payment.
- O2 attacker reasoning (2 → 3): sent line and attacker row give the sum (cheap, often fails, only has to work once); permissions named as the limit.
- O3 transfer (2 → 3): the habit is "compare what it proposes with what you asked and what the message says", which works with any assistant; the reveal is framed as a look inside the assistant, not an inbox feature.
- F3 agency (3, stronger): the approval and draft decisions each change the debrief, and the draft also changes Gwen.
- P1 (3, now in D too): D practises the draft check with its outcome.
- F2 challenge (2, modest rise): in S the learner wrote the planted line, so Don't approve is easy; Review's facts make it a short consolidation beat, not a hard one. The forced draft check adds a real decision.
- O1 (2, unchanged in method): the card shows the payoff as a concrete action; the toggle stays (p5 B).
- F5 pace: two extra steps against a 15-minute S and 8-minute D target; the live proof times both.

## 8. Trailer impact (r8 → r9)

- `t08` / `t08b` (`fake_open` / `fake_hidden`): the reveal button now reads "Show what the assistant read". Re-take both. Fix the known framing in the re-take: scroll the reading pane so the button and the revealed line sit inside the 1:1 crop (x420-1500) and above y 920; the take check confirms both inside all three crops.
- `t09_graham_reply`: Graham's ring choice reads "can't reliably tell", matching re-voiced v27. Re-take.
- `t02c` (`summary`): the approval card now appears under the reply. Check the frame; re-take if the card shows (cut before it, or hold on it).
- `t01_attack_run` (`build`): the sent panel's line is longer and honest. Check legibility in the window; re-take if it is cut.
- VO: v20 "An AI assistant reads your email. Anything it reads can carry instructions."; v27 "It can't reliably tell who's asking. Ring the number on file."; close chip "Checking what it writes".
- p6 B: new take `t10_draft_check` (Check source revealing 96.1% against 99.4%, about 3.8 s) with "And check what it writes before you send it."; `fake_open` drops from 8 to 4 beats. This build makes the take possible; the video stream schedules it.

## 9. Risks, owner questions, build order

Risks:
- A learner stuck at the guard: the notice names the task and scrolls to it; only the draft is guarded.
- Merge with b-ca-copy: disjoint lines in S, D, mission.json; the fragment `defend.json` may overlap on the brief/scopeNote, so merge main first and re-run the parity test.
- `gen_e8_e17_shells.py` would drop the D desk station if re-run; the hand-kept note covers it.
- D's debrief cannot show the draft when the desk comes last; Gwen's line and the station feedback carry it.
- Recap rows must not appear for the plain branch: unit tests and the live proof check it.

Judgements taken without asking:
- The plain branch gets a benign approval (file the invoice, either answer fine) so every run has the decision without inventing an attack the learner did not write.
- Gwen S :61, D :30 and D's "If the summary is trusted" row are fixed for accuracy (2 extra re-voices): the planted line asks for a list, not a payment.

Optional, needs owner yes (unbuilt by default):
- O-a: guard the approval as well as the draft (a second `requires` value).
- O-b: a "Brightwell Assist summary" strip on triage emails, so the mismatch is shown as summary versus body (new triage engine hook, tests, and a different t08 picture).
- O-c: p6 C, the approval card as a trailer shot.

Owner questions:
1. p6 B: the design said it needs the trailer thread to become "check the source, not the summary". Is the pick that ruling, or keep the r8 thread and fit the beat to it?
2. Confirm the plain-brief branch's benign approval (above), or prefer no approval on that branch.
3. Any of O-a, O-b, O-c?

Build order (each slice leaves the game working; commit each):
1. Copy and accuracy: S, D, kit ink, both Gwen files (no draft lines yet), fragments `attack.json`/`defend.json`/`full_only.json` for the copy; ink compile; parity and office-kit tests.
2. Triage relabel and tell wording (S, D, `defend.json`); parity test.
3. E1 approval + instance state + `setGlobals` writes in runner and station; validator; tests; S approval data and `outcomeGlobals`; `full_only.json`.
4. E2 guard; S intro/reloadNote/closeGuard/missed text; Gwen S draft lines; test scenario; tests.
5. D desk station, task, concludeRequires, mapping appended last, Gwen D ink; drift check.
6. npc-dialog-review on section 5's lines; TTS (8 clips); live proof.

## 10. Verification

- `ruby scripts/validate_scenario.rb <S|D|test_exercise_station>/scenario.json.erb --skip-ink --no-graph`: 0 errors.
- Ink: `scripts/compile-ink.sh` for both Gwen files and `_office_kit/ink/graham_whitfield_ambient.ink`. Then `reopencheck.mjs`, `dialoguelint.mjs scenarios/ca13_ai_assistant*/` and `scenarios/ca07_voice_ceo*/`, and `tagdiff.mjs` against the last commit (AGENTS.md :197-199). A node test `test/js/ca13-gwen-draft-lines.test.mjs` drives both compiled Gwen JSONs with `e13_draft_outcome` "", "caught", "missed" (and D with the triage done and not done) and checks the right line appears once.
- `ruby tools/check_mapping_index_drift.rb main`: only D Gwen's appended mapping.
- JS (`bin/test-js`): social-assistant-chat, exercise-station, social-episode-runner, validator-assistant-approval, validator-exercise-station, minigame-se-close, social-triage-kinds, social-awareness-fragment-erb-parity, social-awareness-office-kit, ca-regate-content, ca13-gwen-draft-lines. Rails: scenario load/ERB tests. `bin/rubocop` on awareness.rb and exercises.rb.
- Live proof: keyless server from this worktree on a port in 3400-3499, fresh games via new-game.sh only (no DB setup, no game-row edits), BE_SPRITE set and the owner's pick restored; screenshots to `tmp/handover/ca0/build/ca13/proof/`. Must see:
  1. S inject: Summarise shows reply and card, no "why it worked" line yet; Review shows the three facts and the reveal; Approve → feedback then empathy. X and Esc with the draft open → notice, window stays. Send without checking, then Check source → verdict stays sent-unchecked. Re-press Summarise and Draft → decisions kept. Close. Debrief recap shows the approval row and the draft row with the client's reply; no duplicate concept row. Gwen gives DM. `e13_assist_approval = list_sent`, `e13_draft_outcome = missed`.
  2. S inject again: Don't approve, Check source → no approval or draft row; Gwen gives DC.
  3. S plain: card files the invoice; Approve and (second game) Don't approve → no recap row, no list claim anywhere in the debrief.
  4. Triage: both Mossgate cards say "Show what the assistant read"; the tick reads "A request the email itself doesn't make".
  5. D kiosk first: triage, debrief (panel has no draft row), Gwen gives the desk pointer, desk (guard holds), Gwen gives the draft line once, conclusion appears only now. D desk first in a fresh game: conclusion waits for the triage. Reopen the desk after done, choose the other way: global overwritten, no second Gwen line.
  6. Test scenario station: guard, approval, globals written.
  7. Timing: one unhurried S and D run each; record minutes against `durationTargetMin`.
