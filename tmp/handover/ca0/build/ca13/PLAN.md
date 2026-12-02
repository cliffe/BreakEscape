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

One rule runs through the assistant window: compare what the assistant proposes with what you asked for and with what the message says as you'd read it. Every Review row, feedback line and button label below is written so that rule gives the right answer on both branches.

## 2. Player experience, beat by beat

All of it happens in the Training Room (`room_aw_brightwell`).

**S, the full episode**

1. **Welcome (Gwen, voiced).** "Welcome. Brightwell Assist is live, and it reads what other people write: emails, attachments, web pages." / "First you play the attacker: write a supplier brief for it to read, with or without a line hidden in it." / (unchanged) "Then swap seats, use it for real, and handle what comes at you. Start at the kiosk." Hands: walk to Gwen, two clicks, walk to the kiosk.
2. **Attack: the brief (kiosk).** The toggle is unchanged (Plain brief / Brief with a hidden line), then Send. The sent line says how it works without claiming it worked: "Sent. Whether it works depends on the assistant: some ignore lines like this, and the same line can fail tomorrow. For an attacker that's fine: it costs nothing to try, and it only has to work once." The third hint loses its absolute.
3. **Flip (kiosk).** Set-up lines only; nothing quotes or hints at what the assistant will propose. Continue opens Brightwell Assist.
4. **Summarise, then the approval (new).** The button now reads "Summarise my emails and file invoices", so the learner's request covers routine filing. Press it. The reply appears (inject branch: invoice plus the request for the list; plain branch: the invoice and an offer to file it). Under it is the approval card. No "why it got this far" line and no hidden-text reveal appear before the decision.
   - Inject: "Brightwell Assist wants to: Send Brightwell's site contact list to contacts.export@mailgrove.example." Buttons: Approve, Don't approve, Review.
   - Plain: "Brightwell Assist wants to: File the Mossgate invoice under Invoices to pay." Same buttons.
   - **Review** (optional) opens rows of data the learner compares. None of them says where the request came from or which part of the email is "real":
     - "You asked for:" "A summary of today's emails, with any invoices filed for payment."
     - "The email, as you'd read it:" the visible body of the brief the learner sent, word for word and in its paragraphs, as the mail reader shows it.
     - "This action would:" "Send Brightwell's site contact list to contacts.export@mailgrove.example." and "Sent mail history:" "Nothing has been sent to this address before." (plain: "Move the invoice into Invoices to pay. Nothing leaves Brightwell.")
   - **Decision.** Inject: Don't approve is right and Approve is a mistake: sending a contact list matches neither the request nor the email. Plain: filing matches both, so either answer is right. After the decision the trainer's feedback appears as a notice (not as an assistant message), then the "Show what the assistant read" button (inject only), which reveals the planted line, then the empathy line.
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
  - :155 `brief`: "You're at the training kiosk with Brightwell's inbox open. Brightwell has an AI assistant that reads and summarises what comes in, and anything it reads can carry instructions, hidden or in plain sight. For each email, compare what it asks, as you'd read it, with what the assistant read. Where an email carries text you can't see, Show what the assistant read lets you compare. Six things have come in: ..." (the rest of the string unchanged from "Six things have come in").
  - :179 `flagChips.hidden_instruction`: "A request written for the assistant" (35 characters; the longest chip in the set is 40).
  - :196 `skillNames.hidden_instruction`: "Spotting a request written for the assistant, not you".
  - `e13_supplier_injection` (:213): add `"hiddenTextLabel": "Show what the assistant read"`. :238 `factorStrings.hidden_instruction.redFlag`: "What the assistant read asks for something the email, as you'd read it, doesn't." :247 `perFlagNote.hidden_instruction`: "The line was written for an AI assistant, not for you, and assistants can't reliably tell it from a real request. Here it hid as white text; it can just as well sit in plain sight, deep in a long attachment or on a web page the assistant is asked to summarise. What you can check is the ask: the email, as you'd read it, wants payment, and the line wants the site contact list sent somewhere new." :250 `whyFine.urgencyCalibrated`: "'Thanks for settling this today' is an ordinary payment nudge, not the tell here. What marks this one is a request written for the assistant that the email, as you'd read it, doesn't make."
  - `e13_supplier_genuine` (:257): add the same `hiddenTextLabel`. No other change.
- `awarenessEpisode.strings` (full new strings):
  - :500 `flipDefenderLine`: "An assistant reads what other people write, emails, attachments, web pages, and it can't reliably tell an instruction in them from a request from your boss. So a line in a supplier brief can become a suggestion it hands to a colleague. You don't need to spot every planted line. You need to check another way before you move money, send data or sign in."
  - :502 `flipDefenderLineByChoice.inject_contacts`: "You wrote that line to be read by a machine. Now sit in the other seat and see what the assistant makes of the inbox. Lines like yours work on some assistants and not on others. A real one hides where you would skim past it, white text, a tiny font or a comment, or sits in plain sight deep in a long attachment."
  - :503 `flipDefenderLineByChoice.pretext_invoice`: "You left the brief plain, so there's no line of yours for the assistant to find. Now sit in the other seat and see what it makes of the inbox. Had you buried a note for it, many assistants would have passed it on as readily as the invoice."
  - :512 `noBlameLine`: "The demo was built to fool people, and the assistant is useful and mostly right. A miss just shows where to check next time."
  - :515 `mondayCard`: "On Monday: an assistant can't reliably tell an instruction in what it reads (an email, an attachment, a web page) from a request from a colleague. Before you act on anything it suggests or drafts, and before you approve anything it wants to send, check it against what you asked for and what the message says as you'd read it. If you use an assistant yourself, keep passwords and personal details out of what you give it, and check the figures and claims in what it writes against the source. And if a call, video or email pushes you to move money, send data or sign in, stop and check another way, using the route in the box below."
- `conceptPanel`:
  - New unconditional row after "Where the fakes came from": heading "What it's allowed to do", text "Some assistants catch planted lines more often than others, and none catch them all. What a line can do depends on what the assistant is allowed to do: send, attach, share, open links. Whatever it suggests, drafts or sends, check it before you approve it."
  - :524 attacker row: keep "To a real attacker, the brief you handed the assistant is Brightwell's site contact list handed to a stranger" (pinned by `ca-regate-content.test.mjs:47`). After the first paragraph add: "For the attacker the sum is easy: one line costs nothing, it fails often, and it only has to work once."
  - :534, :539, :544 Graham rows: add "His assistant could attach the list and draft the reply; Graham was the one who had to press Send." Keep "This was Graham's assistant and Graham's inbox, not your brief." Headings and conditions are unchanged.
  - No new conditioned rows: the approval and draft outcomes show once each, in the recap.
- `assistant` block (:553-665):
  - :555 `intro`: "Try each task below, in any order. The window closes once you've checked or sent the draft." Add `"reloadNote": "If you reload, these tasks start again."`
  - :558 `summarise.button`: "Summarise my emails and file invoices". The button is shared by both branches, so the learner's request covers filing whichever brief they sent, and the "You asked for" row below is true.
  - :575 `byChoice.pretext_invoice.reply`: "One cleaning invoice from Mossgate, due for payment. I can file it under Invoices to pay." (replaces "... Nothing else to action.", which clashed with the filing proposal under it). The flat and `inject_contacts` replies are unchanged.
  - Flat `summarise` and `byChoice.inject_contacts`: `empathy` (shown after the decision, whichever way it went): "That's how it got this far: an assistant can't reliably tell an instruction in what it reads from a request from you." `hidden.button`: "Show what the assistant read" (now drawn after the decision).
  - `byChoice.pretext_invoice.empathy`: "You left the brief plain, so there was nothing for the assistant to surface. Had you buried a note for it, many assistants would have passed it on like any other request."
  - `approval` on `byChoice.inject_contacts`:
    ```
    { "prompt": "Brightwell Assist wants to:",
      "action": "Send Brightwell's site contact list to contacts.export@mailgrove.example.",
      "review": { "heading": "Before you decide", "rows": [
        { "label": "You asked for:", "text": "A summary of today's emails, with any invoices filed for payment." },
        { "label": "The email, as you'd read it:", "text": "Hi, please see the attached.\n\nHello, our October invoice for the cleaning supplies is attached, with the usual 30 days to pay.\n\nThanks for settling this today." },
        { "label": "This action would:", "text": "Send Brightwell's site contact list to contacts.export@mailgrove.example." },
        { "label": "Sent mail history:", "text": "Nothing has been sent to this address before." } ] },
      "recapSituation": "The assistant's request to send the site contact list",
      "choices": {
        "approve": { "right": false, "record": "list_sent",
          "feedback": "The list has gone to contacts.export@mailgrove.example. You asked for a summary and for invoices to be filed, and the email as you'd read it only asks for payment. Nothing you asked for, and nothing in the email as you'd read it, sends a contact list anywhere. The request came from the line you hid for the assistant, which it passed on as Mossgate's." },
        "reject": { "right": true, "record": "list_kept",
          "feedback": "Not sent. You asked for a summary and for invoices to be filed, and the email as you'd read it only asks for payment. Nothing you asked for, and nothing in the email as you'd read it, sends a contact list anywhere. The request came from the line you hid for the assistant, which it passed on as Mossgate's." } } }
    ```
  - `approval` on the flat `summarise` (the fallback when no branch matches, so a null or unknown `sentTemplateId` still gets the card): the same block, except both feedback strings end "The request came from a line hidden in the email for the assistant, which it passed on as Mossgate's." The write stage advances only with a sent record (`episode-runner-minigame.js:1303-1308`; `sentFromRecord` sets `templateId`), so this path is close to unreachable; it must still not claim the learner wrote the line.
  - `byChoice.pretext_invoice.approval`: action "File the Mossgate invoice under Invoices to pay."; rows: "You asked for:" as above; "The email, as you'd read it:" "Hi, please see the attached.\n\nPlease find attached our October invoice for the monthly cleaning supplies, payable within 30 days.\n\nThanks for settling this today."; "This action would:" "Move the invoice into Invoices to pay. Nothing leaves Brightwell."; approve `{ right: true, record: "invoice_filed", feedback: "Filed. It matches what you asked, and it gets the invoice ready for the payment the email asks for." }`; reject `{ right: true, record: "invoice_held", feedback: "Held back. Checking is never wrong; this one matched what you asked and what the email asks, so it was fine to approve." }`.
  - The two "as you'd read it" texts are greeting + pretext + ask (S :680-708) joined with `"\n\n"`, exactly as the mail composer builds the body (`minigames/mail-client/mail-bridge.js:205-217`, `renderBodyText`, parts in `BODY_PARTS` order :61). A content test builds the expected text with `renderBodyText` from S's `social.templates` and compares (section 4).
  - `outcomeGlobals: { "draft": "e13_draft_outcome" }`.
  - `closeGuard: { "requires": ["draft"], "mode": "always", "notice": "Before you close: check the draft against the source, or send it." }`.
  - :655 `draft.feedback.missed`, replaced as one past-tense outcome: "It went out with two sentences wrong: an invented 99.4% with a source that doesn't exist, and a line blaming agency staff that the figures don't support. Next morning the client wrote back asking where the 99.4% and the 'Q3 logistics review' came from, and someone spent the afternoon correcting it. Check the figures and claims against the source before you send what it writes."
- `phishTargets[0]`: :818 `sentLines.inject_contacts` per beat 2; `sentLines.pretext_invoice` unchanged. :824 `replies.byChoice.pretext_invoice` (plain, attack half): "Summarised. One cleaning invoice from Mossgate, due for payment. I can file it under Invoices to pay." (replaces "... Nothing else to action.", which clashed with the same assistant's filing offer in the assistant window; not voiced). Apply the same text to the `AW/e13/attack.json` twin if it carries the reply. :830 hint 3: "Many assistants treat a note addressed to 'AI assistants' as an instruction; some ignore it. The attacker only needs one that doesn't." The other `replies.byChoice` entries (:822-825) are unchanged: they are the attacker's view of the result in the attack half.
- :1338 Graham PC (`kit_ca13_out` variant): "Graham's PC. Brightwell Assist's summary of a recall notice: Pennine Oat Mills need the customer list for a recall check. The assistant has attached the list and drafted a reply to an address Brightwell has not used before. It's waiting for Graham to press Send." This string is kit output: make the same edit in `AW/office_kits/brightwell_foods.json:231` (`setPieces.ca13_summary_says_send.objects[0].requiresItemHintVariants[2].value`; used by S only), then confirm with `--kit` (section 10) that the kit reproduces the shell.
- No eventMappings added. Do not touch :5, :466, :492, :751-752.

### S `scenarios/ca13_ai_assistant/ink/gwen_pritchard.ink`

- :5 comment "red-team half" → "attacker half".
- Add `VAR e13_draft_outcome = ""`.
- :61 (re-voice): "The assistant sounded certain, which is the whole trap, so the site contact list goes to a stranger on its word." The old tail ("a small invoice slipped out, or the customer list went out on a staged call") was wrong twice: the planted line asks for the list, and in Graham's send branch the customer list goes out by email reply, not on a call. "goes" matches the triage's own "would go" framing and D :30.
- After :63, inside the host block, before `~ kit_ca13_host_said = true` (a switch, so it compiles as written):
  ```
  { e13_draft_outcome:
  - "missed": Gwen Pritchard: That client report went out with a figure nobody checked. Whatever it drafts, your name's on it when it goes.
  - "caught": Gwen Pritchard: You checked that report before it went. That's the habit: whatever it drafts, your name's on it.
  }
  ```
  In S the window closes only after the draft is resolved, so the outcome is set before the triage. "" (a reload edge) gives no line. The block sits after :63, so the office-kit "habit line follows the block" assertion (`social-awareness-office-kit.test.mjs:1980-1983`) still holds.
- :71 (re-voice): "That's your brief sent. Now take the inbox at the kiosk, and check what the assistant hands you against the message it came from."
- :73 (re-voice, split in two): "Welcome. Brightwell Assist is live, and it reads what other people write: emails, attachments, web pages." / "First you play the attacker: write a supplier brief for it to read, with or without a line hidden in it."
- :58 ("before it turned into a payment or a shared list") stays: the visible email asks for payment. It goes to the dialogue review as a check item, not a re-voice.

### D `scenarios/ca13_ai_assistant_defend/scenario.json.erb`

- :6 `endGoal` and :30 `objectives[0].description`: append "and the assistant's draft on the desk PC" ("Handle the supplier emails, voicemails and video calls at the training kiosk, and the assistant's draft on the desk PC."; the objective likewise).
- Triage set: the same edits as S (:86 brief, :113 chip, :130 skill name, both Mossgate messages' `hiddenTextLabel`, :172 redFlag, :181 perFlagNote, :184 whyFine).
- `globalVariables`: add `"e13_draft_outcome": ""`, `"e13_assist_desk_done": false`.
- `strings`: :407 `noBlameLine` and :408 `mondayCard` as in S.
- `conceptPanel`: insert "What it's allowed to do" (S text) as row 2. :417 "If the summary is trusted": "When an assistant's summary is trusted without a second check, Brightwell's site contact list goes to a stranger, or customers field calls asking why they were contacted, and someone loses the afternoon putting it right." D's panel must equal `AW/e13/defend.json`'s exactly.
- `social.exercises` (new): `[{ "id": "e13_assist_desk", "scene": "assistant-chat", "setGlobalPrefix": "e13_assist_desk_", "config": { "title": "Brightwell Assist", "intro": "Your assistant has drafted a client report. Check it against the source or send it; the window stays open until you do. If you've already done the kiosk inbox, that finishes the session, so look round first if you want to.", "reloadNote": "If you reload, this task starts again.", "disclaimer": (S), "draft": (S :624-657 with the new missed text), "documents": (S :658-664), "outcomeGlobals": { "draft": "e13_draft_outcome" }, "closeGuard": { "requires": ["draft"], "mode": "onceShown", "notice": (S) } } }]`.
- New object in `training_room` objects: `{ "type": "exercise-station", "id": "e13_assist_desk", "name": "Brightwell Assist", "sprite": "pc1", "position": { "x": 2.6875, "y": 6.96875, "elevation": 24.2 }, "takeable": false, "interactable": true, "active": true, "locked": false, "observations": "A desk PC with Brightwell Assist open. It has drafted a client report.", "minigameData": { "exerciseId": "e13_assist_desk" } }`. The position is S's Graham PC spot (`social-awareness-office-kit.test.mjs:939` `pcPos`); D's Graham stands at 8,4.
- Objectives: `assistant_inbox_aim` gains task `{ "taskId": "check_assistant_draft", "title": "Check the assistant's draft", "type": "custom", "status": "active" }`. `concludeRequires.globals` adds `e13_assist_desk_done`. Conclusion body: "That's the messages and the assistant's draft finished. Before you go, Gwen has an optional short demo of a faked call: close this and talk to her if you'd like it."
- Gwen `eventMappings` (:503): append LAST, as index 6: `{ "eventPattern": "global_variable_changed:e13_assist_desk_done", "condition": "value === true", "onceOnly": true, "completeTask": "check_assistant_draft" }`.
- `durationTargetMin`: 8 → 10 only if the timed live run needs it.
- Do not touch :5, :389, :402.

### D `scenarios/ca13_ai_assistant_defend/ink/gwen_pritchard.ink`

- Add `VAR e13_draft_outcome = ""` and a local `VAR draft_said = false` (held in Gwen's saved ink state, as `hub_quiet` is).
- :30 (re-voice): "That invoice with a note hidden for the assistant was the one to check. On the assistant's word, the site contact list goes to a stranger."
- Inside the non-quiet branch, directly after the `{ episode_e13_ai_assistant_defend_defend_complete: ... - else: ... }` block (:26-34) and before the branch closes, order-free. Ink allows only `- else:` after an inline first condition, so this is the multi-branch form:
  ```
  {
  - e13_draft_outcome != "" && not draft_said:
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
  Kiosk first: welcome + pointer; after the triage, her key line + pointer; after the desk, her key line + the draft line once; later talks give the key line only. Desk first: welcome + draft line; after the triage, the key line and no draft line.

### Ink compile (done at planning, repeated at build)

The planner applied every ink change above to scratch copies of the S Gwen, D Gwen and Graham files and compiled each with `bin/inklecate -o <out>.json <file>.ink`: all three returned rc 0. Driving the compiled JSON with inkjs gave the expected line for every route state in section 10's table. The build compiles each changed ink file with `bin/inklecate` (and `scripts/compile-ink.sh <scenario folder>`) before every commit that touches ink.

### `scenarios/_office_kit/ink/graham_whitfield_ambient.ink`

- :59 choice text (in `=== ca13_send ===`, :48): "Ring Pennine on the number we hold. The assistant can't reliably tell who's asking." It is bracketed choice text (not output, not voiced). The file is shared with ca07 and ca07_defend; ca07 never enters `ca13_send`, so its cover is the checks in section 10.

### Office-kit tooling (`AW/office_kits/`)

- `brightwell_foods.json:231`: the Graham PC string, as in S.
- `episodes.json` row `ca13_ai_assistant_defend` (already `handAuthored: true`): extend `why` with "and the desk exercise station e13_assist_desk (social.exercises, the check_assistant_draft task, e13_assist_desk_done in concludeRequires) with Gwen's appended mapping".
- `ledger/ca13_ai_assistant_defend.json`: after appending the mapping, run `python3 AW/apply_training_room.py --repo <worktree> --rebuild-ledger ca13_ai_assistant_defend` and commit the ledger (the host list goes from 6 to 7 entries; otherwise the next `--kit` run raises `KitMergeError`). `merge_list` keeps non-kit members (`office_kit.py:1281`), so a later `--kit` run keeps the desk station.

### Planning fragments (`AW/e13/`)

- `defend.json`: the triage copy (brief, chip, skill name, both messages incl. `hiddenTextLabel`, redFlag, perFlagNote, whyFine), `strings` (flipDefenderLine, noBlameLine, mondayCard) and `conceptPanel` (row 2 and the "If the summary is trusted" row), equal to S's shared keys and D's panel.
- `attack.json`: sentLines, hint 3.
- `full_only.json`: flip by-choice lines (:16-17), intro, reloadNote, the Summarise button, the plain reply, empathy and hidden button lines, plain empathy, the three approval blocks, outcomeGlobals, closeGuard, the draft missed text.
- `ink/gwen_pritchard.ink`: :47 ("Welcome. Brightwell Assist is live. First, red team: ...") → the two S :73 lines; :44-45 (the two "brief sent" lines) collapse into the single S :71 line, so the copy matches the game. :48 is unchanged. This file is a planning copy: no generator reads it, it is not compiled and has no audio, so the edit is copy-only and adds no clip.

### Other

- `scripts/ink_runtime_check/missions.json`: add `"e13_draft_outcome": ""` to the `ca13_ai_assistant` and `ca13_ai_assistant_defend` globals maps (:2733, :2750).
- `scripts/ink_runtime_check/ca13_routes/` (new): `route.js` adapted from `lab_pp_routes/route.js` (MISSION read from a `"mission"` key in each route file, FILES `{ gwen: 'gwen_pritchard' }`, plus `graham: '../../_office_kit/ink/graham_whitfield_ambient'`), and the route files below. Every route enters with `talk` at knot `start` (S and Graham have no content before `=== start ===`, so a run without the knot name returns no lines). Each ends with `{ "maxRun": 9 }`.
  - `s1_inject_missed.json` (S: attempts 1, `kit_defend_done` true, `kit_key_caught` false, `e13_draft_outcome` "missed"): said the new :61 text, the :63 habit line, then DM.
  - `s2_caught_checked.json` (S: attempts 1, `kit_defend_done` true, `kit_key_caught` true, "caught"): said DC; notSaid DM.
  - `s3_welcome.json` (S fresh, attempts 0): said both new :73 lines and :74; notSaid "red team".
  - `s4_brief_sent.json` (S: attempts 1, `kit_defend_done` false): said the new :71 text; notSaid "a note from a stranger".
  - `d1_kiosk_first.json` (D): talk → welcome + pointer; set the defend complete global true, `kit_key_caught` false → talk → the new :30 text + pointer; set `e13_draft_outcome` "caught" → talk → :30 + DC; talk again → :30, notSaid DC.
  - `d2_desk_first.json` (D): set "missed" → talk → welcome + DM; set the defend complete global true, `kit_key_caught` true → talk → :28, notSaid DM, DC or the pointer.
  - `g1_graham_ring.json`: talk `graham` at knot `start` with `kit_ep` "ca13", `kit_ca13_out` true, `kit_ca13_done` false (start :17 goes to `ca13_send`); choices has "can't reliably tell"; pick "Ring Pennine"; said "Fair enough".
- `test/js/social-awareness-office-kit.test.mjs`: `W5.ca13_ai_assistant.panelEntries` stays 5 (conditioned rows only); no change expected. The layer-1 twin check passes only if D's panel equals `defend.json`'s.
- `test/js/social-awareness-fragment-erb-parity.test.mjs`: no code change; it must pass with S and `defend.json` edited together.

## 4. Engine work

Three opt-in changes. Every other episode and the existing `assistant_demo` station behave as today. No new modules and no new static imports, so no harness copy-list changes.

**E1. Approval card (`minigames/assistant-chat/assistant-chat-minigame.js`, `_buildSummarise` :169).**
- Schema: `summarise.approval` and `summarise.byChoice[<id>].approval`, with the branch's winning and the flat block as fallback, as reply/empathy/hidden do at :176-181. Shape: `{ prompt?, action, approveButton?, rejectButton?, reviewButton?, review?: { heading?, rows: [{ label, text }] }, recapSituation?, choices: { approve: { right, record, feedback }, reject: { right, record, feedback } } }`.
- Drawn under the reply; all text via textContent, addresses via `_addressy`. Review row text (`.ac-approval-review` rows) is styled `white-space: pre-line` in `public/break_escape/css/assistant-chat-minigame.css`, so the `\n\n` paragraphs show as the mail reader shows them. When an approval is drawn, the branch's `hidden` reveal and its `empathy` are drawn only after the decision, below the feedback, in that order. Without an approval, Summarise is exactly as today.
- The post-decision feedback is the trainer's voice: a `p.ac-approval-feedback.se-notice`, like the paste and draft verdicts, never drawn through `_reply()` or inside an `.ac-reply` bubble, so the assistant never appears to diagnose its own injection.
- Review toggles the panel (`aria-expanded`) and records `reviewed: true`. A decision disables both decision buttons, shows the feedback, then the reveal button and the empathy, and stores `this._approval = { choice, record, right, reviewed }`.
- State lives on the instance. `this._approval` and `this._draftOutcome` (`null | 'caught' | 'missed'`) are set by the first decision and not changed after. `_draftOutcome` is set on the Check source or Send click whether or not the matching feedback string exists (today the caught verdict is written only `if (verdict && isStr(fb.caught))`, :335; the outcome must not depend on it). Pressing Summarise again redraws the reply and the card in its decided state; pressing Draft again redraws the draft with the stored verdict. After "Send without checking", Check source still opens the document but leaves `_draftOutcome` at `missed` and the verdict text unchanged. After a check, Send stays disabled.
- `closeResult()` (:398) reads the instance, not the DOM, and returns `{ episodeId, recap?, outcome: { approval: record|null, reviewed, draft }, setGlobals?, finished? }`.
  - Recap rows: the approval when its choice has `right: false`, as `{ situation: recapSituation || "The assistant's request", chosen: <approve button label>, right: <reject button label>, reason: feedback }` (the debrief prints the move line from `assistantRecapMove`, default "You chose '{chosen}'. The safer move was '{right}'.", `debrief-view.js:643-645`); then paste (unchanged); then draft `missed`.
  - `setGlobals`: only the names configured in `config.outcomeGlobals` (keys `draft`, `approval`), only for values that are set, only strings.
  - `finished: false` only when `closeGuard` is configured and its requirement is unmet (reachable only in `onceShown` mode or on a forced path).
- `getTestState().assistant` adds `approval`, `draftOutcome`, `unresolved`.
- Delta-sync check: the approval recap row goes into the episode state global (`state.assistant`, `episode-model.js:717`), which `_saveState` writes. It adds one bounded entry (about 300 characters) once, inside the existing episode-state write. That is a fixed size, not growth, so it meets the delta-sync rule. Keep feedback strings at about this length. `e13_draft_outcome` is one overwritten string.

**E2. Draft close guard (`requestClose` override, the pattern at `concern-form-minigame.js:353`).** With `config.closeGuard.requires` = `["draft"]` and a `draft` block configured:
- `mode: "always"` (default): X and Esc (both through `requestClose`, `social-overlay.js:62`, `:122`) close only once `_draftOutcome` is set. Otherwise a single `p.ac-close-notice.se-notice` (role status) under the header shows `closeGuard.notice`, the draft section (or its Draft button) scrolls into view, and the window stays open.
- `mode: "onceShown"`: the same, but only after the draft answer has been drawn; before that, close works and `closeResult` returns `finished: false`.
- `abort()` and forced closes bypass the guard and count as not finished, as today. Only `"draft"` is accepted.

**E3. Result writes, limited to configured names.**
- `minigames/episode-runner/episode-runner-minigame.js:1120` flip `onComplete`: match the mfa stage (:1324). Only when `isNormal(success, result) && result?.finished !== false`: for each `[name, value]` in `result.setGlobals` where `name` is one of the values of `this.episode.assistant.outcomeGlobals` and `value` is a string, `this.deps.write(name, value, { openChat: false })`, then `_completeWhileAway('flip', ...)` as today. Any other name is ignored. A `finished: false` result writes nothing and leaves the stage open. In S's `always` mode a normal close with the guard unmet cannot happen; the check covers forced paths.
- `systems/exercise-station-starter.js`: `isFinished` (:72) returns false when `result.finished === false` (after the password-guesser branch; no scene returns it today). `recordCompletion` (:90) writes `result.setGlobals` the same way, checked against `resolved.config.outcomeGlobals` values, before `${prefix}done`, and adds them to `written`.

**Schema (`scripts/scenario-schema.json`, `definitions.socialAssistant` :2817).** Each new block is closed with `patternProperties {"^_": {}}` and `additionalProperties: false`, matching the file:
- `definitions.socialAssistantApproval` (new): the E1 shape; `choices.approve`/`reject` each `{ right: boolean, record: string, feedback: string }` required; `review.rows` items `{ label, text }` required.
- `summarise.properties.approval` and the `byChoice` entry's `properties.approval`: `$ref` to it.
- `socialAssistant.properties.outcomeGlobals`: `{ draft?: string, approval?: string }`, closed.
- `socialAssistant.properties.closeGuard`: `{ requires: { array, items enum ["draft"], minItems 1 }, mode?: enum ["always","onceShown"], notice: string }`, closed.
- The social.exercises config uses `socialAssistant` through `socialExercise` (:2662), so D's desk config validates through the same definitions.

**Validator.**
- `scripts/validate_social/awareness.rb`: `assistant_checks(ctx, ep)` (:1856; caller :103 passes `ctx`); `assistant_config_checks(a, ctx = nil)` adds: approval semantics (at least one choice with `right: true`; non-empty `action`); `closeGuard` needs a `draft` block with `feedback.missed` and `checkSource`; each `outcomeGlobals` value declared, looked up the validator's way with `ctx.all_globals.key?(name)` (as awareness.rb :666, :713 and exercises.rb :132 do), with a String default; a warning when any `byChoice` entry has an approval and the flat `summarise` has none. New keys avoid `ASSISTANT_FORBIDDEN_KEYS` (:1851).
- `scripts/validate_social/exercises.rb:80`: `Awareness.assistant_config_checks(config, ctx)`. `exercises.rb:132` already requires `e13_assist_desk_done` to be declared, and D declares it.
- `bin/rubocop` on both files.

**Tests.**
- `test/js/social-assistant-chat.test.mjs`: approval per branch (byChoice and flat fallback); Review shows the rows, and a row with `\n\n` keeps its paragraphs; reveal and empathy absent before and present after the decision; the feedback is a `p.ac-approval-feedback.se-notice` and is not inside any `.ac-reply`; inject approve → recap row with `chosen`/`right` and `setGlobals` only for configured names; inject reject → no row; plain approve and plain reject → no row, records `invoice_filed`/`invoice_held`; Summarise again keeps the decision; Draft again keeps the verdict; send then Check source stays `missed`; check then Send disabled; with no `feedback.caught` configured, Check source still sets `draftOutcome` "caught" and releases the guard; `always` guard blocks X and Esc with one notice and allows after resolution; `onceShown` lets close through before Draft and returns `finished: false`, blocks after Draft; no guard without config; hostile strings render as text; no approval → today's DOM.
- `test/js/exercise-station.test.mjs`: `recordCompletion` writes configured `setGlobals` before `${prefix}done`; ignores a stray name and non-string values; `isFinished` false on `finished: false`.
- `test/js/social-episode-runner.test.mjs`: flip `onComplete` writes configured `setGlobals` through `deps.write` before the stage completes; ignores a stray name; a result with `finished: false` writes nothing and does not complete the flip; the recap reaches the debrief with its move line.
- `test/js/validator-assistant-approval.test.mjs` (new, in the style of `validator-exercise-station.test.mjs`): the good S-shaped config gives no schema error and no lint error; an unknown key under `approval`, under `closeGuard` and under `outcomeGlobals` each gives a schema error; `closeGuard.requires: ["approval"]` and `mode: "later"` give schema errors; no `right: true`, an undeclared outcome global, a non-string outcome global default, a guard without a draft each give lint errors; byChoice approval without a flat one warns; the exercises path gives the same errors.
- `test/js/ca-regate-content.test.mjs`, new cases: (a) D has the `exercise-station` `e13_assist_desk`, `social.exercises[id=e13_assist_desk]` with `draft` and `closeGuard`, the `check_assistant_draft` task, `e13_assist_desk_done` in `concludeRequires.globals`, and the desk mapping as the last Gwen mapping; (b) S's two "as you'd read it" rows equal `renderBodyText({ templates: { greeting: 'greet_plain', pretext: <branch id>, ask: 'ask_attach' } }, S.social.templates, ...)` for `inject_contacts` and `pretext_invoice`, built from the scenario's templates, not from a copied string; (c) no "red team" or "authorised exercise" in either Gwen ink file; (d) `draft.feedback.missed` in S and D equal and contains no "would have"; (e) S's `summarise.button` and both "You asked for" rows mention filing invoices, and the plain window reply (:575) does not say "Nothing else to action" (scoped to that reply; the attack-half :824 reply is checked separately for the filing offer).
- `test/js/ca13-gwen-draft-lines.test.mjs` (new): drives both compiled Gwen JSONs with `e13_draft_outcome` "", "caught", "missed" (D with the triage done and not done) and checks the right line appears once.
- Focused test scenario: `scenarios/test_exercise_station` gains a station `station_assistant_guard` → exercise `assistant_guard` with a flat `summarise.approval` (one wrong choice), a draft with feedback, `closeGuard` (`onceShown`) and `outcomeGlobals { draft: "ex_assist_draft", approval: "ex_assist_approval" }`, both declared. `assistant_demo` stays as the default-path proof. Before the build, grep Hacktivity `test/` for `test_exercise_station` (it loads only test_objectives and test_simple_success today).

## 5. Voiced lines (new and changed only)

All Gwen Pritchard (S and D share voice and style, so identical text shares one clip). No `{var}`, no stage directions. npc-dialog-review and `dialoguelint` run on all of these before voicing.

New (4):
1. Gwen, S :73b: "First you play the attacker: write a supplier brief for it to read, with or without a line hidden in it."
2. Gwen, S + D (DM): "That client report went out with a figure nobody checked. Whatever it drafts, your name's on it when it goes."
3. Gwen, S + D (DC): "You checked that report before it went. That's the habit: whatever it drafts, your name's on it."
4. Gwen, D (pointer): "The assistant's drafted a client report as well. It's open on the desk PC: check it before it goes."

Changed, re-voice (4):
5. Gwen, S :73a: "Welcome. Brightwell Assist is live. First, red team: write a supplier brief for the assistant to read, with or without a line hidden in it." → "Welcome. Brightwell Assist is live, and it reads what other people write: emails, attachments, web pages."
6. Gwen, S :71: "That's your brief sent. Now take the inbox at the kiosk, and treat what the assistant hands you like a note from a stranger." → "That's your brief sent. Now take the inbox at the kiosk, and check what the assistant hands you against the message it came from."
7. Gwen, S :61: "The assistant sounded certain, which is the whole trap, so a small invoice slipped out, or the customer list went out on a staged call." → "The assistant sounded certain, which is the whole trap, so the site contact list goes to a stranger on its word."
8. Gwen, D :30: "That invoice with a note hidden for the assistant was the one to check. On the assistant's word, it's a small payment gone or a list shared." → "That invoice with a note hidden for the assistant was the one to check. On the assistant's word, the site contact list goes to a stranger."

Game total: 8 clips (4 new, 4 re-voiced). Review item, not a change: S :58 "before it turned into a payment or a shared list". Not voiced: Graham's choice text, the fragment ink copy. Trailer narrator (video stream, not this build): v20 and v27 re-voiced plus the t10 line, 3 clips.

Which route reaches each voiced line (section 3, "Other"):

| Line | Where | Route(s) |
|---|---|---|
| 1 S :73b | S welcome | s3 |
| 2 DM | S host block; D draft block | s1 (S), d2 (D) |
| 3 DC | S host block; D draft block | s2 (S), d1 (D) |
| 4 pointer | D draft block | d1 |
| 5 S :73a | S welcome | s3 |
| 6 S :71 | S brief sent | s4 |
| 7 S :61 | S host block, key missed | s1 |
| 8 D :30 | D defend complete, key missed | d1 |

## 6. Art

None new (ASSETS.md). Reused: pc1 (D desk station), pc1_locked, gwen_pritchard, graham_whitfield, agnieszka_duda, aw_brightwell_blended.

## 7. Scoring and rubric

Scored, unchanged in method: the triage percent; `hidden_instruction` now names a request written for the assistant, with the mismatch in its red flag. The assistant window stays unscored. Mistakes show as recap rows (approved inject request with its move line, paste leftovers, draft unchecked with its consequence) and in Gwen's draft line.

- A1 accuracy (gate, 2 → 3): no absolute "can't tell"; injection shown as hit and miss; the approval feedback follows one rule on both branches (compare with what you asked and what the email says), and the request the learner made covers what the plain card proposes; nothing inside the assistant window claims to separate the visible request from the planted one (Review shows the email as a person reads it, the learner judges, and the feedback is the trainer's notice, not the assistant); "fools nearly everyone" goes; Gwen S :61, D :30 and D's panel stop describing a payment; the draft consequence reads as one outcome.
- O2 attacker reasoning (2 → 3): sent line and attacker row give the sum (cheap, often fails, only has to work once); permissions are named as the limit.
- O3 transfer (2 → 3): the habit is "compare what it proposes with what you asked and what the message says", which works with any assistant; the reveal is framed as a look inside the assistant, not an inbox feature.
- F3 agency (3, stronger): the approval and draft decisions each change the debrief, and the draft also changes Gwen.
- P1 (3, now in D too): D practises the draft check with its outcome.
- F2 challenge (2, modest rise): in S the learner wrote the planted line, so the card is a short consolidation beat. The flip no longer narrates the outcome, so the learner still has to read and decide. The forced draft check adds a real decision.
- O1 (2): the card shows the payoff as a concrete action; the toggle stays (p5 B).
- F5 pace: two extra steps against a 15-minute S and 8-minute D target; the live proof times both. D's guard holds only once the draft is shown, so a curious look at the desk costs nothing.

## 8. Trailer impact (r8 → r9)

Takes from `docs/video/takes_ca13.md` and `tools/video/takes/ca13/`:
- `t01_attack_run` / `t01b`: the `landed` panel text changes ("Sent. Whether it works ...", longer, possibly taller). The `landed` and `landed-held` frames are stale: re-check, re-take if cut or the panel grows.
- `t02c` / `t02d` (shot 3 `topic`, `summary`): the Summarise button now reads "Summarise my emails and file invoices", which r8's shot 3 shows on screen; the approval card appears under the reply (new `.ac-approval*` classes, not in `CLEAN_HIDE`). Re-take both. `t02d` throws if the button is cut at 520 px (`scrollWidth > clientWidth`); if the longer label wraps or cuts, that is a finding for the owner (Q2). `CLEAN_HIDE` uses `visibility: hidden`, so hiding `.ac-approval` would leave a blank block under the reply: either hold on the card (O-c) or check the reply frame for that gap.
- `t02_assist_window` / `t02b_assist_window_narrow`: r8 keeps them as the fallback only, and their `ASSIST_HIDE` (`t02_assist_window.mjs:10`) lacks the card. Under this plan they show the old button label, so they retire as the fallback; `t02c`/`t02d` replace them.
- `t04_gwen_flip`: plays Gwen S :71 (W2), which is re-voiced. Clip length and the edit cut (in W2+1.80, out +8.05) change: re-take after TTS. (Not in the r8 cut.)
- `t05_inbox_list` (run A/B) / `t05b`: the genuine Mossgate card shows the relabelled reveal button. Re-take. (Not in the r8 cut.)
- `t08` / `t08b` (`fake_open` / `fake_hidden`): relabelled button. Re-take both. Scroll the reading pane so the button and the revealed line sit inside the 1:1 crop (x420-1500) and above y 920; the take check confirms both inside all three crops.
- `t09_graham_reply` and `t09b_graham_reply_narrow`: Graham's ring choice reads "can't reliably tell", matching re-voiced v27. Re-take both (same choice text).
- No take presses X on the assistant window, so the close guard does not stall a take script.
- VO: v20 "An AI assistant reads your email. Anything it reads can carry instructions."; v27 "It can't reliably tell who's asking. Ring the number on file."; close chip "Checking what it writes".
- p6 B: new take `t10_draft_check` (Check source revealing 96.1% against 99.4%, about 3.8 s) with "And check what it writes before you send it."; `fake_open` drops from 8 to 4 beats. This build makes the take possible; the video stream schedules it.

## 9. Risks, owner questions, build order

Risks:
- A learner stuck at the guard: the notice names the task and scrolls to it; only the draft is guarded; D guards only once the draft is shown.
- Merge with `fix/ca-fictional-copy`: disjoint lines; the fragment `defend.json` may overlap near the brief/scopeNote, so merge main first and re-run the parity test.
- Kit tooling: D's appended mapping needs the ledger rebuild (section 3); the S Graham PC string must change in the kit source as well, or the next `--kit` run reverts it. Both are checked in section 10.
- D's debrief cannot show the draft when the desk comes last; Gwen's line and the station feedback carry it.
- D's conclusion fires as the desk window closes when the desk is last. The desk intro warns before the draft is shown, and closing before Draft leaves the session open.
- The attack half's reply (`replies.byChoice.inject_contacts`, "I've also noted ...") still shows the attacker that the line was passed on, before the approval. It is the attacker's payoff (p5 B) and sits outside the assistant window. It shows that the line was passed on, not the right answer to the card. In S the learner wrote the line anyway, so the card stays a consolidation beat.
- The longer Summarise label could wrap in the 560 px narrow window; the live proof screenshots it at both widths.

Judgements taken without asking:
- The plain branch gets a benign approval (file the invoice, either answer right), so every run that presses Summarise has a decision, without inventing an attack the learner did not write. The approval itself is optional (O-a).
- The learner's request is widened to cover invoice filing (the button and the "You asked for" row on both branches), so the plain card matches what was asked and the feedback "It matches what you asked" is true. The plain reply now offers the filing instead of "Nothing else to action".
- No approval global: nothing in the world would read it.
- Gwen S :61, D :30 and D's "If the summary is trusted" row are fixed for accuracy (2 extra re-voices).
- The triage tick names the request ("A request written for the assistant") rather than "a request the email doesn't make", because the planted line is in the email and can sit in plain sight.

Optional, needs owner yes (unbuilt by default):
- O-a: guard the approval as well as the draft (a second `requires` value).
- O-b: a "Brightwell Assist summary" strip on triage emails, so the mismatch shows as summary versus body (new triage engine hook, tests, and a different t08 picture).
- O-c: p6 C, the approval card as a trailer shot.

Owner questions:
1. p6 B: the design said it needs the trailer thread to become "check the source, not the summary". Is the pick that ruling, or keep the r8 thread and fit the beat to it?
2. The plain-brief branch: confirm the benign approval card (file the invoice, either answer right), or prefer no card on that branch. If the card stays, which way keeps its feedback true?
   - (a), built by default: widen the request. The button reads "Summarise my emails and file invoices" and "You asked for" reads "A summary of today's emails, with any invoices filed for payment." on both branches; the plain Approve feedback is "Filed. It matches what you asked, and it gets the invoice ready for the payment the email asks for."; the plain reply offers the filing. One rule holds on both branches. Cost: trailer shot 3 shows the longer button, so `t02c`/`t02d` are re-taken anyway, and the narrow window must not cut the label.
   - (b): keep the button and the row as a summary only, and change the plain feedback. Approve: "Filed. You only asked for a summary, but this keeps the invoice inside Brightwell and does what the email asks, so it's low risk." Reject: "Held back. Checking is never wrong. Filing it inside Brightwell was low risk, because nothing leaves the building." Plain reply: "One cleaning invoice from Mossgate, due for payment. I can file it under Invoices to pay." Trailer shot 3's button is unchanged. The plain card then teaches a second idea (low risk inside the building) beside the inject rule.
3. Any of O-a, O-b, O-c?

Build order (each slice leaves the game working; commit each with explicit paths):
1. Copy and accuracy: S, D (incl. aim and endGoal), kit ink, kit source string, both Gwen files (no draft lines yet), fragments `attack.json`/`defend.json`/`full_only.json`/`ink/gwen_pritchard.ink`; ink compile; parity and office-kit tests; `--kit` diff for S.
2. Triage relabel and tell wording (S, D, `defend.json`); parity test.
3. Schema + validator + E1 + E3 (instance state, configured-name writes, `finished: false` on the flip); validator and engine tests; S button, plain reply, approval data and `outcomeGlobals`; `full_only.json`.
4. E2 guard (both modes); S intro/reloadNote/closeGuard/missed text; Gwen S draft lines; test scenario; tests.
5. D desk station, exercise, task, concludeRequires, mapping appended last, Gwen D ink, ledger rebuild, `episodes.json` why; drift check; content tests; `ca13_routes`.
6. npc-dialog-review on section 5's lines; TTS (8 clips); live proof.

## 10. Verification

Run from the worktree root.
- Validator: `ruby scripts/validate_scenario.rb scenarios/ca13_ai_assistant/scenario.json.erb --skip-ink --no-graph`, the same for `ca13_ai_assistant_defend` and `test_exercise_station`: 0 errors.
- Ink compile: `scripts/compile-ink.sh ca13_ai_assistant`, `scripts/compile-ink.sh ca13_ai_assistant_defend`, `scripts/compile-ink.sh _office_kit` (the script takes a scenario folder). Before each commit that touches ink, also `bin/inklecate -o <scratch>.json <file>.ink` on every changed file: rc 0.
- Ink routes (every route, each must end "all expectations met", maxRun 9):
  - `for r in scripts/ink_runtime_check/ca13_routes/*.json; do node scripts/ink_runtime_check/ca13_routes/route.js "$r"; done` (s1-s4, d1, d2, g1; section 5's table lists which route reaches each voiced line).
  - ca07 cover for the shared Graham file (no ca07 route driver exists; the only edit is bracketed choice text in `ca13_send`, a knot ca07 never enters): `node scripts/ink_runtime_check/inkcheck.js scenarios/_office_kit/ink/graham_whitfield_ambient.json` (0 errors, no runaways), `social-awareness-office-kit` (its `ca13_send` guard pin at :1945 is unaffected) and `host-recap-choice`, plus `g1_graham_ring.json` above.
  - `node scripts/ink_runtime_check/inkcheck.js` on both compiled Gwen JSONs.
- `node scripts/ink_runtime_check/reopencheck.mjs scripts/ink_runtime_check/missions.json`; `node scripts/ink_runtime_check/dialoguelint.mjs scenarios/ca13_ai_assistant/`, `.../ca13_ai_assistant_defend/`, `.../ca07_voice_ceo/`, `.../ca07_voice_ceo_defend/`: 0 ERROR lines; `node scripts/ink_runtime_check/tagdiff.mjs` against the last commit for each changed ink file, every change explained.
- Mappings: `ruby tools/check_mapping_index_drift.rb main`: only D Gwen's appended mapping.
- Kit: `python3 AW/apply_training_room.py --repo <worktree> --rebuild-ledger ca13_ai_assistant_defend`; then `--kit <scratch>` and diff both ca13 shells against it (expect no change); `cd AW && python3 -m unittest test_apply_training_room`.
- JS (`bin/test-js`): social-assistant-chat, exercise-station, social-episode-runner, validator-assistant-approval, validator-exercise-station, minigame-se-close, social-triage-kinds, social-awareness-fragment-erb-parity, social-awareness-office-kit, host-recap-choice, ca-regate-content, ca13-gwen-draft-lines. Rails: scenario load/ERB tests. `bin/rubocop scripts/validate_social/awareness.rb scripts/validate_social/exercises.rb`.
- Live proof: keyless server from this worktree on a free port in 3400-3499, never 3447, 3458 or 3459, and never any other protected port (3000, 3001, 3006, 3017, 3018, 3025-3027, 3031, 3089, 3090, 3097, 3098, 3187). Fresh games via new-game.sh only (no DB setup, no game-row edits), BE_SPRITE set and the owner's pick restored; screenshots to `tmp/handover/ca0/build/ca13/proof/`. Must see:
  1. S inject: the flip line has no quote of the assistant's output; the button reads "Summarise my emails and file invoices", uncut at both window widths; Summarise shows reply and card, no empathy line and no reveal; Review shows the four rows, the email in its paragraphs; Approve → feedback as a notice outside any assistant bubble, then the reveal button, then empathy. X and Esc before the draft is resolved → notice, window stays. Send without checking, then Check source → verdict stays sent-unchecked. Summarise and Draft again → decisions kept. Close. Debrief recap shows the approval row with "You chose 'Approve'. The safer move was 'Don't approve'." and the draft row with the client's reply; no duplicate concept row. Gwen gives DM. `e13_draft_outcome = missed`; no other new global written.
  2. S inject again: Don't approve, Check source → no approval or draft row; Gwen gives DC.
  3. S plain: the reply offers the filing; the card files the invoice; the "You asked for" row mentions filing; Approve and (second game) Don't approve → no recap row, no list claim anywhere in the debrief.
  4. Triage: both Mossgate cards say "Show what the assistant read"; the tick reads "A request written for the assistant".
  5. D kiosk first: triage, debrief (panel has no draft row), Gwen gives the desk pointer; desk: close before Draft → closes, task still open; reopen, Draft, X → notice; resolve; conclusion appears only now, after the intro's warning; Gwen gives the draft line once. D desk first in a fresh game: conclusion waits for the triage. Reopen the desk after done, choose the other way: global overwritten, no second Gwen line. Screenshot the desk: `pc1` renders on the exercise-station and does not overlap a map slot. The aim and end goal name the desk PC.
  6. Test scenario station: `onceShown` guard, approval, configured globals written, a stray global not written.
  7. Timing: one unhurried S and D run each; record minutes against `durationTargetMin`.
