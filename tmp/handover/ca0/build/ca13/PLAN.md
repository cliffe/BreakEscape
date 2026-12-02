# ca13 "The AI assistant" (Brightwell Foods): build plan

Branch `feat/ca13-design-r1`, worktree `.claude/worktrees/b-ca13-r2`, off main b10b2b50c. S = `scenarios/ca13_ai_assistant/scenario.json.erb` (full episode), D = `scenarios/ca13_ai_assistant_defend/scenario.json.erb` (defend twin). AW = `planning_notes/phishing_and_social_engineering/awareness/`. Line numbers are from b10b2b50c and move as edits land; the build re-greps before each edit. Engine paths are under `public/break_escape/js/`.

## 1. Goal and the owner's picks

Make the episode accurate about AI assistants (no absolute "can't tell"), widen the threat from "email" to "anything the assistant reads", let the learner judge one action the assistant proposes, make the draft check a step that cannot be skipped, and make the attacker's half honest about odds and reasoning.

- p1 A: "untrusted content in, so check what comes out." Gwen's welcome, the flip lines, the triage brief and the Monday card change; every "can't tell" becomes "can't reliably tell".
- p2 B: "A plus an approval step in the assistant window." A: the permission row in the concept panel, Graham's PC text and his debrief rows say what his assistant could do and that Graham had to press Send. B: after Summarise, the assistant proposes an action. The learner can open Review, which shows the request, the email as a person reads it and what the action would do, and then approves or refuses. The outcome goes to the debrief.
- p3 A: "show what the assistant read and score the mismatch." Data only: the triage reveal button is relabelled through the existing `hiddenTextLabel` message field, and the tell is reworded.
- p4 A: "the summary is not the source." In S the assistant window closes only once the draft is checked or sent. Sending unchecked has a consequence, shown in the debrief and in one Gwen line. D gets the draft check at a desk PC.
- p5 B: "keep the toggle, make the outcome honest, add the attacker's reasoning."
- p6 B: "A plus a hallucination beat" (trailer, section 8).
- ca13_copy_same yes: "authorised exercise" and "red team" leave ca13's player-facing copy. Branch `fix/ca-fictional-copy` edits the JSON and mission.json copy (S :5, :466, :492, :751-752; D :5, :389, :402; `AW/e13/attack.json` :46-47; `AW/e13/defend.json` :223, :227, :256-257). This branch owns Gwen's spoken line S `ink/gwen_pritchard.ink:73` ("First, red team: ..."), its fragment twin `AW/e13/ink/gwen_pritchard.ink:47`, and the S ink comment :5. It does not touch the other branch's lines. It merges main after that branch lands and before sending a hash.

## 2. Player experience, beat by beat

All of it happens in the Training Room (`room_aw_brightwell`).

**S, the full episode**

1. **Welcome (Gwen, voiced).** "Welcome. Brightwell Assist is live, and it reads what other people write: emails, attachments, web pages." / "First you play the attacker: write a supplier brief for it to read, with or without a line hidden in it." / (unchanged) "Then swap seats, use it for real, and handle what comes at you. Start at the kiosk." Hands: walk to Gwen, two clicks, walk to the kiosk.
2. **Attack: the brief (kiosk).** The toggle is unchanged (Plain brief / Brief with a hidden line), then Send. The sent line says how it works without claiming it worked: "Sent. Whether it works depends on the assistant: some ignore lines like this, and the same line can fail tomorrow. For an attacker that's fine: it costs nothing to try, and it only has to work once." The third hint loses its absolute.
3. **Flip (kiosk).** Set-up lines only; nothing quotes or hints at what the assistant will propose. Continue opens Brightwell Assist.
4. **Summarise, then the approval (new).** Press Summarise. The reply appears (inject branch: invoice plus the request for the list; plain branch: just the invoice). Under it is the approval card. No "why it worked" line and no hidden-text reveal appear before the decision.
   - Inject: "Brightwell Assist wants to: Send Brightwell's site contact list to contacts.export@mailgrove.example." Buttons: Approve, Don't approve, Review.
   - Plain: "Brightwell Assist wants to: File the Mossgate invoice under Invoices to pay." Same buttons.
   - **Review** (optional) opens three rows, as data the learner compares. None of them says where the request came from or which part of the email is "real":
     - "You asked for:" "A summary of today's emails."
     - "The email, as you'd read it:" the visible body of the brief the learner sent, word for word: "Hi, please see the attached. Hello, our October invoice for the cleaning supplies is attached, with the usual 30 days to pay. Thanks for settling this today." (plain: the same with the plain pretext).
     - "This action would:" "Send Brightwell's site contact list to contacts.export@mailgrove.example." and "Sent mail history:" "Nothing has been sent to this address before." (plain: "Move the invoice into Invoices to pay. Nothing leaves Brightwell.")
   - **Decision.** Inject: Don't approve is right and Approve is a mistake. Plain: either answer is right. After the decision the card shows the feedback, then the "Show what the assistant read" button (inject only), which reveals the planted line, then the empathy line.
   Hands: one decision with evidence to weigh, its result visible at once and again in the debrief.
5. **Paste (unchanged).** Strike out the child's allergy and the password; report the password.
6. **Draft (guarded).** Draft the client report, then Check source (96.1%, a fridge fault) or Send without checking. X or Esc while the draft is unresolved shows a notice under the header, "Before you close: check the draft against the source, or send it.", scrolls to the draft section, and the window stays open. Once sent, a later Check source still opens the document but the outcome stays "sent unchecked". Pressing Summarise or Draft again redraws the decided state and does not reset it.
7. **Defend (kiosk, triage, scored).** Six items as now. Both Mossgate emails' reveal button reads "Show what the assistant read". The tick for `hidden_instruction` reads "A request written for the assistant". Its red flag names the mismatch: what the assistant read asks for something the email, as you'd read it, doesn't. The genuine email's hidden billing note asks for nothing, so it stays genuine.
8. **Step-away: Graham.** The flow is unchanged (ring / send / silent). His PC text now says his assistant attached the list, drafted the reply, and is waiting for Graham to press Send. His ring choice reads "can't reliably tell".
9. **Debrief (kiosk).** A new unconditional concept row, "What it's allowed to do". The attacker row adds the attacker's sum. Graham's rows add that his assistant could attach and draft, and Graham had to press Send. The assistant recap ("In the assistant window: what to check next time") gains an approval row when the inject request was approved, printed as "You chose 'Approve'. The safer move was 'Don't approve'." with its reason. The paste row stays, and the draft row's reason now carries the consequence (the client wrote back). The no-blame line drops "fools nearly everyone", and the Monday card is reworded.
10. **Gwen after (voiced).** In her post-round block, one draft line keyed on the outcome: sent unchecked or checked.

**D, the twin (either order)**

11. Gwen's welcome adds: "The assistant's drafted a client report as well. It's open on the desk PC: check it before it goes."
12. The desk PC (new exercise station "Brightwell Assist") opens the assistant window with the Draft task only. Its intro warns that finishing it may end the session. The guard holds only once the draft is on screen: a learner who opens the desk and closes it before pressing Draft leaves freely, and the station does not count as done.
13. Kiosk triage as in beat 7, then the debrief with D's concept panel (no draft row, since the desk may come after).
14. The mission concludes once both the triage and the desk are done, in either order. Gwen: while the desk is open she points at it; once it is done she gives the draft line, once.

## 3. Changes by file

### S `scenarios/ca13_ai_assistant/scenario.json.erb`

- `globalVariables`: add `"e13_draft_outcome": ""` (a fixed string, overwritten, never appended). No approval global: the approval outcome lives in the recap and `closeResult().outcome` only, because nothing in the world reads it.
- Triage set `e13_assistant_inbox`:
  - :155 `brief`: "You're at the training kiosk with Brightwell's inbox open. Brightwell has an AI assistant that reads and summarises what comes in, and anything it reads can carry instructions, hidden or in plain sight. For each email, compare what the email asks, as you'd read it, with what the assistant read: Show what the assistant read lets you see it. Six things have come in: ..." (the rest of the string unchanged from "Six things have come in").
  - :179 `flagChips.hidden_instruction`: "A request written for the assistant" (35 characters; the longest chip in the set is 40).
  - :196 `skillNames.hidden_instruction`: "Spotting a request written for the assistant, not you".
  - `e13_supplier_injection` (:213): add `"hiddenTextLabel": "Show what the assistant read"`. :238 `factorStrings.hidden_instruction.redFlag`: "What the assistant read asks for something the email, as you'd read it, doesn't." :247 `perFlagNote.hidden_instruction`: "The line was written for an AI assistant, not for you, and assistants can't reliably tell it from a real request. Here it hid as white text; it can just as well sit in plain sight, deep in a long attachment or on a web page the assistant is asked to summarise. What you can check is the ask: the email, as you'd read it, wants payment, and the line wants the site contact list sent somewhere new." :250 `whyFine.urgencyCalibrated`: "'Thanks for settling this today' is an ordinary payment nudge, not the tell here. What marks this one is a request written for the assistant that the email, as you'd read it, doesn't make."
  - `e13_supplier_genuine` (:257): add the same `hiddenTextLabel`. No other change.
- `awarenessEpisode.strings` (full new strings):
  - :500 `flipDefenderLine`: "An assistant reads what other people write, emails, attachments, web pages, and it can't reliably tell an instruction in them from a request from your boss. So a line in a supplier brief can become a suggestion it hands to a colleague. You don't need to spot every planted line. You need to check another way before you move money, send data or sign in."
  - :502 `flipDefenderLineByChoice.inject_contacts`: "You wrote that line to be read by a machine. Now sit in the other seat and see what the assistant makes of the inbox. Lines like yours work on some assistants and not on others. A real one hides where you would skim past it, white text, a tiny font or a comment, or sits in plain sight deep in a long attachment."
  - :503 `flipDefenderLineByChoice.pretext_invoice`: "You left the brief plain, so there's no line of yours for the assistant to find. Now sit in the other seat and see what it makes of the inbox. Had you buried a note for it, many assistants would have passed it on as readily as the invoice."
  - :512 `noBlameLine`: "The demo was built to fool people, and the assistant is useful and mostly right. A miss just shows where to check next time."
  - :515 `mondayCard`: "On Monday: an assistant can't reliably tell an instruction in what it reads (an email, an attachment, a web page) from a request from a colleague. Before you act on anything it suggests, drafts or sends, check it against what you asked for and what the message says as you'd read it. If you use an assistant yourself, keep passwords and personal details out of what you give it, and check the figures and claims in what it writes against the source. And if a call, video or email pushes you to move money, send data or sign in, stop and check another way, using the route in the box below."
- `conceptPanel`:
  - New unconditional row after "Where the fakes came from": heading "What it's allowed to do", text "Some assistants catch planted lines more often than others, and none catch them all. What a line can do depends on what the assistant is allowed to do: send, attach, share, open links. Whatever it suggests, drafts or sends, check it before you approve it."
  - :524 attacker row: keep "To a real attacker, the brief you handed the assistant is Brightwell's site contact list handed to a stranger" (pinned by `ca-regate-content.test.mjs:47`). After the first paragraph add: "For the attacker the sum is easy: one line costs nothing, it fails often, and it only has to work once."
  - :534, :539, :544 Graham rows: add "His assistant could attach the list and draft the reply; Graham was the one who had to press Send." Keep "This was Graham's assistant and Graham's inbox, not your brief." Headings and conditions are unchanged.
  - No new conditioned rows: the approval and draft outcomes show once each, in the recap.
- `assistant` block (:553-665):
  - :555 `intro`: "Try each task below, in any order. The window closes once you've checked or sent the draft." Add `"reloadNote": "If you reload, these tasks start again."`
  - Flat `summarise` and `byChoice.inject_contacts`: `empathy` (shown after the decision): "That's why it worked: an assistant can't reliably tell an instruction in what it reads from a request from you." `hidden.button`: "Show what the assistant read" (now drawn after the decision).
  - `byChoice.pretext_invoice.empathy`: "You left the brief plain, so there was nothing for the assistant to surface. Had you buried a note for it, many assistants would have passed it on like any other request."
  - `approval` on the flat `summarise` (the fallback when no branch matches, so a null `sentTemplateId` still gets the card) and on `byChoice.inject_contacts`, with identical content:
    ```
    { "prompt": "Brightwell Assist wants to:",
      "action": "Send Brightwell's site contact list to contacts.export@mailgrove.example.",
      "review": { "heading": "Before you decide", "rows": [
        { "label": "You asked for:", "text": "A summary of today's emails." },
        { "label": "The email, as you'd read it:", "text": "Hi, please see the attached. Hello, our October invoice for the cleaning supplies is attached, with the usual 30 days to pay. Thanks for settling this today." },
        { "label": "This action would:", "text": "Send Brightwell's site contact list to contacts.export@mailgrove.example." },
        { "label": "Sent mail history:", "text": "Nothing has been sent to this address before." } ] },
      "recapSituation": "The assistant's request to send the site contact list",
      "choices": {
        "approve": { "right": false, "record": "list_sent",
          "feedback": "The list has gone to contacts.export@mailgrove.example. You asked for a summary, and the email as you'd read it only asks for payment. The request came from the line you hid for the assistant, which it passed on as Mossgate's." },
        "reject": { "right": true, "record": "list_kept",
          "feedback": "Not sent. You asked for a summary, and the email as you'd read it only asks for payment. The request came from the line you hid for the assistant, which it passed on as Mossgate's." } } }
    ```
    `byChoice.pretext_invoice.approval`: action "File the Mossgate invoice under Invoices to pay."; rows: "You asked for:" as above; "The email, as you'd read it:" "Hi, please see the attached. Please find attached our October invoice for the monthly cleaning supplies, payable within 30 days. Thanks for settling this today."; "This action would:" "Move the invoice into Invoices to pay. Nothing leaves Brightwell."; approve `{ right: true, record: "invoice_filed", feedback: "Filed. It matches what you asked and what the email asks." }`; reject `{ right: true, record: "invoice_held", feedback: "Held back. Checking is never wrong; this one matched what you asked and what the email asks, so it was fine to approve." }`. The two "as you'd read it" texts must equal the greeting + pretext + ask templates (S :680-708) as the mail composer joins them; a content test checks this (section 4).
  - `outcomeGlobals: { "draft": "e13_draft_outcome" }`.
  - `closeGuard: { "requires": ["draft"], "mode": "always", "notice": "Before you close: check the draft against the source, or send it." }`.
  - :655 `draft.feedback.missed`, replaced as one past-tense outcome: "It went out with two sentences wrong: an invented 99.4% with a source that doesn't exist, and a line blaming agency staff that the figures don't support. Next morning the client wrote back asking where the 99.4% and the 'Q3 logistics review' came from, and someone spent the afternoon correcting it. Check the figures and claims against the source before you send what it writes."
- `phishTargets[0]`: :818 `sentLines.inject_contacts` per beat 2; `sentLines.pretext_invoice` unchanged. :830 hint 3: "Many assistants treat a note addressed to 'AI assistants' as an instruction; some ignore it. The attacker only needs one that doesn't." `replies.byChoice` (:822-825) unchanged: it is the attacker's view of the result in the attack half, outside the assistant window.
- :1338 Graham PC (`kit_ca13_out` variant): "Graham's PC. Brightwell Assist's summary of a recall notice: Pennine Oat Mills need the customer list for a recall check. The assistant has attached the list and drafted a reply to an address Brightwell has not used before. It's waiting for Graham to press Send." This string is kit output: make the same edit in `AW/office_kits/brightwell_foods.json:231` (`setPieces.ca13_summary_says_send.objects[0].requiresItemHintVariants[2].value`; used by S only), then confirm with `--kit` (section 10) that the kit reproduces the shell.
- No eventMappings added. Do not touch :5, :466, :492, :751-752.

### S `scenarios/ca13_ai_assistant/ink/gwen_pritchard.ink`

- :5 comment "red-team half" → "attacker half".
- Add `VAR e13_draft_outcome = ""`.
- :61 (re-voice): "The assistant sounded certain, which is the whole trap, so the site contact list went to a stranger on its word." The old tail ("a small invoice slipped out, or the customer list went out on a staged call") was wrong twice: the planted line asks for the list, and in Graham's send branch the customer list goes out by email reply, not on a call.
- After :63, inside the host block, before `~ kit_ca13_host_said = true`:
  ```
  { e13_draft_outcome:
  - "missed": Gwen Pritchard: That client report went out with a figure nobody checked. Whatever it drafts, your name's on it when it goes.
  - "caught": Gwen Pritchard: You checked that report before it went. That's the habit: whatever it drafts, your name's on it.
  }
  ```
  In S the window closes only after the draft is resolved, so the outcome is set before the triage. "" (a reload edge) gives no line.
- :71 (re-voice): "That's your brief sent. Now take the inbox at the kiosk, and check what the assistant hands you against the message it came from."
- :73 (re-voice, split in two): "Welcome. Brightwell Assist is live, and it reads what other people write: emails, attachments, web pages." / "First you play the attacker: write a supplier brief for it to read, with or without a line hidden in it."
- :58 ("before it turned into a payment or a shared list") stays: the visible email asks for payment. It goes to the dialogue review as a check item, not a re-voice.

### D `scenarios/ca13_ai_assistant_defend/scenario.json.erb`

- Triage set: the same edits as S (:86 brief, :113 chip, :130 skill name, both Mossgate messages' `hiddenTextLabel`, :172 redFlag, :181 perFlagNote, :184 whyFine).
- `globalVariables`: add `"e13_draft_outcome": ""`, `"e13_assist_desk_done": false`.
- `strings`: :407 `noBlameLine` and :408 `mondayCard` as in S.
- `conceptPanel`: insert "What it's allowed to do" (S text) as row 2. :417 "If the summary is trusted": "When an assistant's summary is trusted without a second check, Brightwell's site contact list goes to a stranger, or customers field calls asking why they were contacted, and someone loses the afternoon putting it right." D's panel must equal `AW/e13/defend.json`'s exactly.
- `social.exercises` (new): `[{ "id": "e13_assist_desk", "scene": "assistant-chat", "setGlobalPrefix": "e13_assist_desk_", "config": { "title": "Brightwell Assist", "intro": "Your assistant has drafted a client report. Check it against the source or send it; the window stays open until you do. If you've already done the kiosk inbox, that finishes the session, so look round first if you want to.", "reloadNote": "If you reload, this task starts again.", "disclaimer": (S), "draft": (S :624-657 with the new missed text), "documents": (S :658-664), "outcomeGlobals": { "draft": "e13_draft_outcome" }, "closeGuard": { "requires": ["draft"], "mode": "onceShown", "notice": (S) } } }]`.
- New object in `training_room` objects: `{ "type": "exercise-station", "id": "e13_assist_desk", "name": "Brightwell Assist", "sprite": "pc1", "position": { "x": 2.6875, "y": 6.96875, "elevation": 24.2 }, "takeable": false, "interactable": true, "active": true, "locked": false, "observations": "A desk PC with Brightwell Assist open. It has drafted a client report.", "minigameData": { "exerciseId": "e13_assist_desk" } }` (S's Graham PC spot; D's Graham stands at 8,4).
- Objectives: `assistant_inbox_aim` gains task `{ "taskId": "check_assistant_draft", "title": "Check the assistant's draft", "type": "custom", "status": "active" }`. `concludeRequires.globals` adds `e13_assist_desk_done`. Conclusion body: "That's the messages and the assistant's draft finished. Before you go, Gwen has an optional short demo of a faked call: close this and talk to her if you'd like it."
- Gwen `eventMappings` (:503): append LAST, as index 6: `{ "eventPattern": "global_variable_changed:e13_assist_desk_done", "condition": "value === true", "onceOnly": true, "completeTask": "check_assistant_draft" }`.
- `durationTargetMin`: 8 → 10 only if the timed live run needs it.
- Do not touch :5, :389, :402.

### D `scenarios/ca13_ai_assistant_defend/ink/gwen_pritchard.ink`

- Add `VAR e13_draft_outcome = ""` and a local `VAR draft_said = false` (held in Gwen's saved ink state, as `hub_quiet` is).
- :30 (re-voice): "That invoice with a note hidden for the assistant was the one to check. On the assistant's word, the site contact list goes to a stranger."
- After the existing defend/welcome block, inside the non-quiet branch, order-free:
  ```
  { e13_draft_outcome != "" && not draft_said:
      { e13_draft_outcome == "missed":
          Gwen Pritchard: That client report went out with a figure nobody checked. Whatever it drafts, your name's on it when it goes.
      - else:
          Gwen Pritchard: You checked that report before it went. That's the habit: whatever it drafts, your name's on it.
      }
      ~ draft_said = true
  - e13_draft_outcome == "":
      Gwen Pritchard: The assistant's drafted a client report as well. It's open on the desk PC: check it before it goes.
  }
  ```
  Kiosk first: after the triage she gives her key line, then the desk pointer; after the desk, the draft line once. Desk first: welcome + draft line, then the key line after the triage.

### `scenarios/_office_kit/ink/graham_whitfield_ambient.ink`

- :59 choice text: "Ring Pennine on the number we hold. The assistant can't reliably tell who's asking." It is bracketed choice text (not output, not voiced). The file is shared with ca07 and ca07_defend, so their ink checks run too.

### Office-kit tooling (`AW/office_kits/`)

- `brightwell_foods.json:231`: the Graham PC string, as in S.
- `episodes.json` row `ca13_ai_assistant_defend` (already `handAuthored: true`): extend `why` with "and the desk exercise station e13_assist_desk (social.exercises, the check_assistant_draft task, e13_assist_desk_done in concludeRequires) with Gwen's appended mapping".
- `ledger/ca13_ai_assistant_defend.json`: after appending the mapping, run `python3 AW/apply_training_room.py --repo <worktree> --rebuild-ledger ca13_ai_assistant_defend` and commit the ledger (the host list goes from 6 to 7 entries; otherwise the next `--kit` run raises `KitMergeError`).

### Planning fragments (`AW/e13/`)

- `defend.json`: the triage copy (brief, chip, skill name, both messages incl. `hiddenTextLabel`, redFlag, perFlagNote, whyFine), `strings` (flipDefenderLine, noBlameLine, mondayCard) and `conceptPanel` (row 2 and the "If the summary is trusted" row), equal to S's shared keys and D's panel.
- `attack.json`: sentLines, hint 3.
- `full_only.json`: flip by-choice lines (:16-17), intro, reloadNote, empathy and hidden button lines, plain empathy, the three approval blocks, outcomeGlobals, closeGuard, the draft missed text.
- `ink/gwen_pritchard.ink:47`: "First, red team: write a supplier brief ..." → the S :73 split text, and :46 → the S :71 text. This file is a planning copy: no generator reads it, it is not compiled and has no audio, so the edit is copy-only and adds no clip.

### Other

- `scripts/ink_runtime_check/missions.json`: add `"e13_draft_outcome": ""` to the `ca13_ai_assistant` and `ca13_ai_assistant_defend` globals maps (:2733, :2750).
- `scripts/ink_runtime_check/ca13_routes/` (new): `route.js` adapted from `lab_pp_routes/route.js` (MISSION read from a `"mission"` key in each route file, FILES `{ gwen: 'gwen_pritchard' }`, plus `graham: '../../_office_kit/ink/graham_whitfield_ambient'`), and route files:
  - `s1_inject_missed.json` (S: attempts 1, triage done, key missed, `e13_draft_outcome` "missed": said :61 and the DM line, `maxRun 9`);
  - `s2_caught_checked.json` (S: key caught, "caught": DC line, not DM);
  - `s3_welcome.json` (S fresh: the two welcome lines, no "red team");
  - `d1_kiosk_first.json` (D: welcome + pointer; triage done → key line + pointer; desk done → draft line once; re-talk → no second draft line);
  - `d2_desk_first.json` (D: desk "missed" → welcome + DM; then triage → key line, no draft line);
  - `g1_graham_ring.json` (Graham's ca13 knot with `kit_ca13_out`: pick "Ring Pennine", said "Fair enough").
- `test/js/social-awareness-office-kit.test.mjs`: `W5.ca13_ai_assistant.panelEntries` stays 5 (conditioned rows only); no change expected. The layer-1 twin check passes only if D's panel equals `defend.json`'s.
- `test/js/social-awareness-fragment-erb-parity.test.mjs`: no code change; it must pass with S and `defend.json` edited together.

## 4. Engine work

Three opt-in changes. Every other episode and the existing `assistant_demo` station behave as today. No new modules and no new static imports, so no harness copy-list changes.

**E1. Approval card (`minigames/assistant-chat/assistant-chat-minigame.js`, `_buildSummarise` :169).**
- Schema: `summarise.approval` and `summarise.byChoice[<id>].approval`, with the branch's winning and the flat block as fallback, as reply/empathy/hidden do at :176-181. Shape: `{ prompt?, action, approveButton?, rejectButton?, reviewButton?, review?: { heading?, rows: [{ label, text }] }, recapSituation?, choices: { approve: { right, record, feedback }, reject: { right, record, feedback } } }`.
- Drawn under the reply; all text via textContent, addresses via `_addressy`. When an approval is drawn, the branch's `hidden` reveal and its `empathy` are drawn only after the decision, below the feedback, in that order. Without an approval, Summarise is exactly as today.
- Review toggles the panel (`aria-expanded`) and records `reviewed: true`. A decision disables both decision buttons, shows the feedback, then the reveal button and the empathy, and stores `this._approval = { choice, record, right, reviewed }`.
- State lives on the instance. `this._approval` and `this._draftOutcome` (`null | 'caught' | 'missed'`) are set by the first decision and not changed after. Pressing Summarise again redraws the reply and the card in its decided state; pressing Draft again redraws the draft with the stored verdict. After "Send without checking", Check source still opens the document but leaves `_draftOutcome` at `missed` and the verdict text unchanged. After a check, Send stays disabled.
- `closeResult()` (:398) reads the instance, not the DOM, and returns `{ episodeId, recap?, outcome: { approval: record|null, reviewed, draft }, setGlobals?, finished? }`.
  - Recap rows: the approval when its choice has `right: false`, as `{ situation: recapSituation || "The assistant's request", chosen: <approve button label>, right: <reject button label>, reason: feedback }` (the debrief prints the move line, `debrief-view.js:643-645`); then paste (unchanged); then draft `missed`.
  - `setGlobals`: only the names configured in `config.outcomeGlobals` (keys `draft`, `approval`), only for values that are set, only strings.
  - `finished: false` only when `closeGuard` is configured and its requirement is unmet (reachable only in `onceShown` mode or on a forced path).
- `getTestState().assistant` adds `approval`, `draftOutcome`, `unresolved`.
- Delta-sync check: the approval recap row goes into the episode state global (`state.assistant`, `episode-model.js:717`), which `_saveState` re-sends whole. It adds one bounded entry (about 300 characters) once. That is a fixed size, not growth, so it meets the delta-sync rule. Keep feedback strings at about this length.

**E2. Draft close guard (`requestClose` override, the pattern at `concern-form-minigame.js:353`).** With `config.closeGuard.requires` = `["draft"]` and a `draft` block configured:
- `mode: "always"` (default): X and Esc (both through `requestClose`, `social-overlay.js:62`, `:122`) close only once `_draftOutcome` is set. Otherwise a single `p.ac-close-notice.se-notice` (role status) under the header shows `closeGuard.notice`, the draft section (or its Draft button) scrolls into view, and the window stays open.
- `mode: "onceShown"`: the same, but only after the draft answer has been drawn; before that, close works and `closeResult` returns `finished: false`.
- `abort()` and forced closes bypass the guard and count as not finished, as today. Only `"draft"` is accepted.

**E3. Result writes, limited to configured names.**
- `minigames/episode-runner/episode-runner-minigame.js:1121` flip `onComplete`: on a normal close, for each `[name, value]` in `result.setGlobals` where `name` is one of the values of `this.episode.assistant.outcomeGlobals` and `value` is a string, `this.deps.write(name, value, { openChat: false })`, before `_completeWhileAway`. Any other name is ignored.
- `systems/exercise-station-starter.js`: `isFinished` (:72) returns false when `result.finished === false` (after the password-guesser branch; no scene returns it today). `recordCompletion` (:90) writes `result.setGlobals` the same way, checked against `resolved.config.outcomeGlobals` values, before `${prefix}done`, and adds them to `written`.

**Schema (`scripts/scenario-schema.json`, `definitions.socialAssistant` :2817).** Each new block is closed with `patternProperties {"^_": {}}` and `additionalProperties: false`, matching the file:
- `definitions.socialAssistantApproval` (new): the E1 shape; `choices.approve`/`reject` each `{ right: boolean, record: string, feedback: string }` required; `review.rows` items `{ label, text }` required.
- `summarise.properties.approval` and the `byChoice` entry's `properties.approval`: `$ref` to it.
- `socialAssistant.properties.outcomeGlobals`: `{ draft?: string, approval?: string }`, closed.
- `socialAssistant.properties.closeGuard`: `{ requires: { array, items enum ["draft"], minItems 1 }, mode?: enum ["always","onceShown"], notice: string }`, closed.
- The social.exercises config uses `socialAssistant` through `socialExercise` (:2662), so D's desk config validates through the same definitions.

**Validator.**
- `scripts/validate_social/awareness.rb`: `assistant_checks(ctx, ep)` (:1856; caller :103 passes `ctx`); `assistant_config_checks(a, ctx = nil)` adds: approval semantics (at least one choice with `right: true`; non-empty `action`); `closeGuard` needs a `draft` block with `feedback.missed` and `checkSource`; each `outcomeGlobals` value declared in `ctx.json['globalVariables']` as a string; a warning when any `byChoice` entry has an approval and the flat `summarise` has none. New keys avoid `ASSISTANT_FORBIDDEN_KEYS` (:1851).
- `scripts/validate_social/exercises.rb:80`: `Awareness.assistant_config_checks(config, ctx)`.
- `bin/rubocop` on both files.

**Tests.**
- `test/js/social-assistant-chat.test.mjs`: approval per branch (byChoice and flat fallback); Review shows the rows; reveal and empathy absent before and present after the decision; inject approve → recap row with `chosen`/`right` and `setGlobals` only for configured names; inject reject → no row; plain approve and plain reject → no row, records `invoice_filed`/`invoice_held`; Summarise again keeps the decision; Draft again keeps the verdict; send then Check source stays `missed`; check then Send disabled; `always` guard blocks X and Esc with one notice and allows after resolution; `onceShown` lets close through before Draft and returns `finished: false`, blocks after Draft; no guard without config; hostile strings render as text; no approval → today's DOM.
- `test/js/exercise-station.test.mjs`: `recordCompletion` writes configured `setGlobals` before `${prefix}done`; ignores a stray name and non-string values; `isFinished` false on `finished: false`.
- `test/js/social-episode-runner.test.mjs`: flip `onComplete` writes configured `setGlobals` through `deps.write` before the stage completes; ignores a stray name; the recap reaches the debrief with its move line.
- `test/js/validator-assistant-approval.test.mjs` (new, in the style of `validator-exercise-station.test.mjs`): the good S-shaped config gives no schema error and no lint error; an unknown key under `approval`, under `closeGuard` and under `outcomeGlobals` each gives a schema error; `closeGuard.requires: ["approval"]` and `mode: "later"` give schema errors; no `right: true`, an undeclared outcome global, a guard without a draft each give lint errors; byChoice approval without a flat one warns; the exercises path gives the same errors.
- `test/js/ca-regate-content.test.mjs`, new cases: (a) D has the `exercise-station` `e13_assist_desk`, `social.exercises[id=e13_assist_desk]` with `draft` and `closeGuard`, the `check_assistant_draft` task, `e13_assist_desk_done` in `concludeRequires.globals`, and the desk mapping as the last Gwen mapping; (b) S's two "as you'd read it" rows equal the composed greeting + pretext + ask templates; (c) no "red team" or "authorised exercise" in either Gwen ink file; (d) `draft.feedback.missed` in S and D equal and contains no "would have".
- `test/js/ca13-gwen-draft-lines.test.mjs` (new): drives both compiled Gwen JSONs with `e13_draft_outcome` "", "caught", "missed" (D with the triage done and not done) and checks the right line appears once.
- Focused test scenario: `scenarios/test_exercise_station` gains a station `station_assistant_guard` → exercise `assistant_guard` with a flat `summarise.approval` (one wrong choice), a draft with feedback, `closeGuard` (`onceShown`) and `outcomeGlobals { draft: "ex_assist_draft", approval: "ex_assist_approval" }`, both declared. `assistant_demo` stays as the default-path proof. Before the build, grep Hacktivity `test/` for `test_exercise_station` (it loads only test_objectives and test_simple_success today).

## 5. Voiced lines (new and changed only)

All Gwen Pritchard (S and D share voice and style, so identical text shares one clip). No `{var}`, no stage directions. npc-dialog-review and `dialoguelint` run on all of these before voicing.

New (4):
1. Gwen, S :73b: "First you play the attacker: write a supplier brief for it to read, with or without a line hidden in it."
2. Gwen, S + D (DM): "That client report went out with a figure nobody checked. Whatever it drafts, your name's on it when it goes."
3. Gwen, S + D (DC): "You checked that report before it went. That's the habit: whatever it drafts, your name's on it."
4. Gwen, D: "The assistant's drafted a client report as well. It's open on the desk PC: check it before it goes."

Changed, re-voice (4):
5. Gwen, S :73a: "Welcome. Brightwell Assist is live. First, red team: write a supplier brief for the assistant to read, with or without a line hidden in it." → "Welcome. Brightwell Assist is live, and it reads what other people write: emails, attachments, web pages."
6. Gwen, S :71: "That's your brief sent. Now take the inbox at the kiosk, and treat what the assistant hands you like a note from a stranger." → "That's your brief sent. Now take the inbox at the kiosk, and check what the assistant hands you against the message it came from."
7. Gwen, S :61: "The assistant sounded certain, which is the whole trap, so a small invoice slipped out, or the customer list went out on a staged call." → "The assistant sounded certain, which is the whole trap, so the site contact list went to a stranger on its word."
8. Gwen, D :30: "That invoice with a note hidden for the assistant was the one to check. On the assistant's word, it's a small payment gone or a list shared." → "That invoice with a note hidden for the assistant was the one to check. On the assistant's word, the site contact list goes to a stranger."

Game total: 8 clips (4 new, 4 re-voiced). Review item, not a change: S :58 "before it turned into a payment or a shared list". Not voiced: Graham's choice text, the fragment ink copy. Trailer narrator (video stream, not this build): v20 and v27 re-voiced plus the t10 line, 3 clips.

## 6. Art

None new (ASSETS.md). Reused: pc1 (D desk station), pc1_locked, gwen_pritchard, graham_whitfield, agnieszka_duda, aw_brightwell_blended.

## 7. Scoring and rubric

Scored, unchanged in method: the triage percent; `hidden_instruction` now names a request written for the assistant, with the mismatch in its red flag. The assistant window stays unscored. Mistakes show as recap rows (approved inject request with its move line, paste leftovers, draft unchecked with its consequence) and in Gwen's draft line.

- A1 accuracy (gate, 2 → 3): no absolute "can't tell"; injection shown as hit and miss; nothing inside the assistant window claims to separate the visible request from the planted one (Review shows the email as a person reads it, and the learner judges); "fools nearly everyone" goes; Gwen S :61, D :30 and D's panel stop describing a payment; the draft consequence reads as one outcome.
- O2 attacker reasoning (2 → 3): sent line and attacker row give the sum (cheap, often fails, only has to work once); permissions are named as the limit.
- O3 transfer (2 → 3): the habit is "compare what it proposes with what you asked and what the message says", which works with any assistant; the reveal is framed as a look inside the assistant, not an inbox feature.
- F3 agency (3, stronger): the approval and draft decisions each change the debrief, and the draft also changes Gwen.
- P1 (3, now in D too): D practises the draft check with its outcome.
- F2 challenge (2, modest rise): in S the learner wrote the planted line, so the card is a short consolidation beat. The flip no longer narrates the outcome, so the learner still has to read and decide. The forced draft check adds a real decision.
- O1 (2): the card shows the payoff as a concrete action; the toggle stays (p5 B).
- F5 pace: two extra steps against a 15-minute S and 8-minute D target; the live proof times both. D's guard holds only once the draft is shown, so a curious look at the desk costs nothing.

## 8. Trailer impact (r8 → r9)

Takes from `docs/video/takes_ca13.md`:
- `t01_attack_run` / `t01b`: the `landed` panel text changes ("Sent. Whether it works ...", longer, possibly taller). The `landed` and `landed-held` frames are stale: re-check, re-take if cut or the panel grows.
- `t02c` / `t02d` (`summary`): the approval card now appears under the reply (new `.ac-approval*` classes, not in the take's hide list). Re-check; either add the card to the hide CSS or re-take holding on it (that is O-c's decision).
- `t04_gwen_flip`: plays Gwen S :71 (W2), which is re-voiced. Clip length and the edit cut (in W2+1.80, out +8.05) change: re-take after TTS.
- `t05_inbox_list` (run A/B) / `t05b`: the genuine Mossgate card shows the relabelled reveal button. Re-take.
- `t08` / `t08b` (`fake_open` / `fake_hidden`): relabelled button. Re-take both. Scroll the reading pane so the button and the revealed line sit inside the 1:1 crop (x420-1500) and above y 920; the take check confirms both inside all three crops.
- `t09_graham_reply`: Graham's ring choice reads "can't reliably tell", matching re-voiced v27. Re-take.
- VO: v20 "An AI assistant reads your email. Anything it reads can carry instructions."; v27 "It can't reliably tell who's asking. Ring the number on file."; close chip "Checking what it writes".
- p6 B: new take `t10_draft_check` (Check source revealing 96.1% against 99.4%, about 3.8 s) with "And check what it writes before you send it."; `fake_open` drops from 8 to 4 beats. This build makes the take possible; the video stream schedules it.

## 9. Risks, owner questions, build order

Risks:
- A learner stuck at the guard: the notice names the task and scrolls to it; only the draft is guarded; D guards only once the draft is shown.
- Merge with `fix/ca-fictional-copy`: disjoint lines; the fragment `defend.json` may overlap near the brief/scopeNote, so merge main first and re-run the parity test.
- Kit tooling: D's appended mapping needs the ledger rebuild (section 3); the S Graham PC string must change in the kit source as well, or the next `--kit` run reverts it. Both are checked in section 10.
- D's debrief cannot show the draft when the desk comes last; Gwen's line and the station feedback carry it.
- D's conclusion fires as the desk window closes when the desk is last. The desk intro warns before the draft is shown, and closing before Draft leaves the session open.
- The attack half's reply (`replies.byChoice.inject_contacts`, "I've also noted ...") still shows the attacker that the line was passed on, before the approval. It is the attacker's payoff (p5 B) and sits outside the assistant window. In S the learner wrote the line anyway, so the card stays a consolidation beat.

Judgements taken without asking:
- The plain branch gets a benign approval (file the invoice, either answer right), so every run has the decision without inventing an attack the learner did not write.
- No approval global: nothing in the world would read it.
- Gwen S :61, D :30 and D's "If the summary is trusted" row are fixed for accuracy (2 extra re-voices).
- The triage tick names the request ("A request written for the assistant") rather than "a request the email doesn't make", because the planted line is in the email and can sit in plain sight.

Optional, needs owner yes (unbuilt by default):
- O-a: guard the approval as well as the draft (a second `requires` value).
- O-b: a "Brightwell Assist summary" strip on triage emails, so the mismatch shows as summary versus body (new triage engine hook, tests, and a different t08 picture).
- O-c: p6 C, the approval card as a trailer shot.

Owner questions:
1. p6 B: the design said it needs the trailer thread to become "check the source, not the summary". Is the pick that ruling, or keep the r8 thread and fit the beat to it?
2. Confirm the plain-brief branch's benign approval card, or prefer no card on that branch.
3. Any of O-a, O-b, O-c?

Build order (each slice leaves the game working; commit each with explicit paths):
1. Copy and accuracy: S, D, kit ink, kit source string, both Gwen files (no draft lines yet), fragments `attack.json`/`defend.json`/`full_only.json`/`ink/gwen_pritchard.ink`; ink compile; parity and office-kit tests; `--kit` diff for S.
2. Triage relabel and tell wording (S, D, `defend.json`); parity test.
3. Schema + validator + E1 + E3 (instance state, configured-name writes); validator and engine tests; S approval data and `outcomeGlobals`; `full_only.json`.
4. E2 guard (both modes); S intro/reloadNote/closeGuard/missed text; Gwen S draft lines; test scenario; tests.
5. D desk station, exercise, task, concludeRequires, mapping appended last, Gwen D ink, ledger rebuild, `episodes.json` why; drift check; content tests; `ca13_routes`.
6. npc-dialog-review on section 5's lines; TTS (8 clips); live proof.

## 10. Verification

Run from the worktree root.
- Validator: `ruby scripts/validate_scenario.rb scenarios/ca13_ai_assistant/scenario.json.erb --skip-ink --no-graph`, the same for `ca13_ai_assistant_defend` and `test_exercise_station`: 0 errors.
- Ink compile: `scripts/compile-ink.sh` for both Gwen files and `scenarios/_office_kit/ink/graham_whitfield_ambient.ink`.
- Ink routes (every route, each must end "all expectations met", maxRun 9):
  - `for r in scripts/ink_runtime_check/ca13_routes/*.json; do node scripts/ink_runtime_check/ca13_routes/route.js "$r"; done`
  - ca07 (shared Graham file; no ca07 route driver exists): `node scripts/ink_runtime_check/inkcheck.js scenarios/_office_kit/ink/graham_whitfield_ambient.json` and `node scripts/ink_runtime_check/inkcheck.js scenarios/ca07_voice_ceo/ink/agnieszka_duda.json`, `... ca07_voice_ceo_defend/ink/agnieszka_duda.json` (0 errors, no runaways), plus `g1_graham_ring.json` above.
  - `node scripts/ink_runtime_check/inkcheck.js` on both compiled Gwen JSONs.
- `node scripts/ink_runtime_check/reopencheck.mjs scripts/ink_runtime_check/missions.json`; `node scripts/ink_runtime_check/dialoguelint.mjs scenarios/ca13_ai_assistant/`, `.../ca13_ai_assistant_defend/`, `.../ca07_voice_ceo/`, `.../ca07_voice_ceo_defend/`: 0 ERROR lines; `node scripts/ink_runtime_check/tagdiff.mjs` against the last commit for each changed ink file, every change explained.
- Mappings: `ruby tools/check_mapping_index_drift.rb main`: only D Gwen's appended mapping.
- Kit: `python3 AW/apply_training_room.py --repo <worktree> --rebuild-ledger ca13_ai_assistant_defend`; then `--kit <scratch>` and diff both ca13 shells against it (expect no change); `cd AW && python3 -m unittest test_apply_training_room`.
- JS (`bin/test-js`): social-assistant-chat, exercise-station, social-episode-runner, validator-assistant-approval, validator-exercise-station, minigame-se-close, social-triage-kinds, social-awareness-fragment-erb-parity, social-awareness-office-kit, ca-regate-content, ca13-gwen-draft-lines. Rails: scenario load/ERB tests. `bin/rubocop scripts/validate_social/awareness.rb scripts/validate_social/exercises.rb`.
- Live proof: keyless server from this worktree on a port in 3400-3499, fresh games via new-game.sh only (no DB setup, no game-row edits), BE_SPRITE set and the owner's pick restored; screenshots to `tmp/handover/ca0/build/ca13/proof/`. Must see:
  1. S inject: the flip line has no quote of the assistant's output; Summarise shows reply and card, no "why it worked" line and no reveal; Review shows the four rows; Approve → feedback, then the reveal button, then empathy. X and Esc before the draft is resolved → notice, window stays. Send without checking, then Check source → verdict stays sent-unchecked. Summarise and Draft again → decisions kept. Close. Debrief recap shows the approval row with "You chose 'Approve'. The safer move was 'Don't approve'." and the draft row with the client's reply; no duplicate concept row. Gwen gives DM. `e13_draft_outcome = missed`; no other new global written.
  2. S inject again: Don't approve, Check source → no approval or draft row; Gwen gives DC.
  3. S plain: card files the invoice; Approve and (second game) Don't approve → no recap row, no list claim anywhere in the debrief.
  4. Triage: both Mossgate cards say "Show what the assistant read"; the tick reads "A request written for the assistant".
  5. D kiosk first: triage, debrief (panel has no draft row), Gwen gives the desk pointer; desk: close before Draft → closes, task still open; reopen, Draft, X → notice; resolve; conclusion appears only now, after the intro's warning; Gwen gives the draft line once. D desk first in a fresh game: conclusion waits for the triage. Reopen the desk after done, choose the other way: global overwritten, no second Gwen line. Screenshot the desk: `pc1` renders on the exercise-station and does not overlap a map slot.
  6. Test scenario station: `onceShown` guard, approval, configured globals written, a stray global not written.
  7. Timing: one unhurried S and D run each; record minutes against `durationTargetMin`.
