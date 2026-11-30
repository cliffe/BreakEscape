# ca13 "The AI assistant": design review R1 (scenario and trailer)

30 Nov 2026. Read-only review of `scenarios/ca13_ai_assistant/`, `scenarios/ca13_ai_assistant_defend/`, `scenarios/_office_kit/ink/graham_whitfield_ambient.ink` (ca13 knots) and `docs/video/scripts/ca13_trailer_script_r8.md`, against `tmp/handover/ac0/CA_FUN_USP_RUBRIC.md`. This responds to the owner's Revise note, which asks four things: is "untrusted data reaching an assistant" (web pages included) the right frame; do differences between models (and the common assistant-in-email case) change it; should hallucination and checking outputs be covered; and what follows for the game and the trailer. Line refs are `scenario.json.erb` unless another file is named. `S:` is the full episode, `D:` the defend twin.

## Current state

- **Attack half (S):** Gwen's welcome (`gwen_pritchard.ink:73`), then the brief builder. The only real choice is one toggle, "Plain brief" or "Brief with a hidden line" (`:697-701`). "Your first Send is final" (`:495`). The hidden line always lands: "It landed. The assistant acted on it." (`:818`).
- **Flip (S):** the player's brief shown through Brightwell Assist (`:500-503`). Then the assistant window (`:552-665`) with three tasks:
  - Summarise, which shows the injected request.
  - Paste, where the player strikes out a child's health detail and a password before pasting a log.
  - Draft, a hallucination check: two sentences are wrong (an invented 99.4% with a fake source, and an unsupported claim blaming agency staff), and "Check source" shows the real figures (`:617-657`).
  The window can be closed at any time, since close is a normal exit (`assistant-chat-minigame.js:36`). Wrong outcomes go to the debrief recap (`:398-407`).
- **Defend (S and D):** a triage of six items: two Mossgate emails (one injected, one genuine with a harmless hidden billing note, `:222`, `:266`), two voicemails (cloned Tom vs genuine) and two video calls (faked CEO vs genuine).
  - On the email items, the tell is found with the game's own "Show hidden text" button (`:155`, `triage-kinds.js:1156`).
  - Then Graham's step-away (`graham_whitfield_ambient.ink:55-72`): his assistant says a supplier needs the customer list for a recall, and the reply is drafted with the list attached (`:1338`). Ring, send or silent changes his PC (`:1330-1338`) and the debrief (`:533-545`).
  - Optional faked-call demo by Gwen (`gwen_pritchard.ink:92-114`).
- **Twin (D):** triage and Graham only. There is no assistant window (no Paste, no Draft or Check source), yet its Monday card still tells the learner to "check the figures and claims in what it writes against the source" (D `:408`).
- **Trailer r8 (FINAL, not captured):** 74.5 s. The thread: "An AI assistant cannot tell who is asking, so a line hidden in an invoice email becomes a request it hands to a colleague."
  - Narrator lines: v20 "An AI assistant reads your email, and anyone can email it instructions."; v23 "The assistant asks staff to send you their contacts."; v26 "There's a line in it you can't see."; v27 "It can't tell who's asking. Ring the number on file."
  - Hallucination appears only as a silent close chip, "AI's made-up numbers" (r8 `:197`).
- **Vendors and cases:** nothing in the game or the script names a product or a real incident. It is a generic, fictional "Brightwell Assist". Keep it that way.

## Rubric scores (full episode; F5 and F6 not observed, so unscored; A1 and A2 are gates)

| Item | Score | Evidence |
|---|---|---|
| F1 hook | 2 | A clear task within the first minute (`gwen_pritchard.ink:73-74`), but it opens on a long brief (`:5`) |
| F2 challenge | 2 | The attack half is one toggle (`:697-701`). The triage and the three assistant tasks carry the thinking |
| F3 agency | 3 | The brief choice changes the summary and debrief (`:566-578`, `:524/:529`). Graham's ring, send or silent changes his PC and the debrief (`:1330-1338`, `:533-545`). The demo has 3 answers (`gwen_pritchard.ink:94-111`) |
| F4 world | 2 | Graham's ask and his PC change are good. The D254 R1 playtest saw the ask missed (usefulness log) |
| O1 attacker shown | 2 | Goal and payoff shown (`:502`, `:524`: list, then calls in a trusted voice). The method is a pre-written toggle: no choice of what the assistant reads or what to ask for |
| O2 attacker reasoning | 2 | "Sounded certain, which is the whole trap" (`gwen_pritchard.ink:61`). "Why" rests on an absolute ("can't tell"), with nothing on why it is worth an attacker's try (cheap, works some of the time) or why permissions matter |
| O3 transfer | 2 | The Monday card is concrete (`:515`). The scored email tell depends on a button real inboxes don't have (`:155`) |
| O4 tone | 3 | No blame (`:512`, `gwen_pritchard.ink:68` "Nobody's ever in trouble for checking") |
| A1 accuracy (gate) | 2: fails the bar | Absolute claims and a habit that doesn't transfer (see below) |
| A2 safe takeaway (gate) | 3 | Pattern level; address masked in the trailer; proportionate advice |
| P1 practice and outcome | 3 | Graham is a new email from a new supplier, applied without a prompt, with the outcome seen (PC; the attacker writes back for direct lines, `:539`). Draft and Check source applies the output check |
| **Total** | **26 / 33** | Over two thirds on the scored items; held by the A1 gate |

The three points the owner asked about:
- **Varied mechanics:** yes in S (builder, triage with verdicts and tells, redaction, fact-check against a source, colleague conversation, video call). The twin drops the two assistant-use mechanics.
- **Attacker side:** brief and thin, a single toggle with a guaranteed result.
- **Defence put into effect:**
  - Yes: Verify, Graham's "Ring Pennine", the strike-outs, Check source.
  - But Check source can be skipped by closing the window.

## Accuracy issues in current content

1. **Absolute "can't tell" claims.** Assistants are built and trained to resist injected instructions, and they catch some. None catch them all, and how often they fail varies by product, setup and what they can reach. "Can't reliably tell" is accurate. "Can't tell" is not.
   - `:500` "An assistant can't tell an instruction in an email from a request from your boss"
   - The same wording at `:560`, `:568` and `:515`
   - `:247` "an assistant can't tell it from a real request"
   - `:830` "a note addressed to 'AI assistants' is read as an instruction, not ignored". Sometimes it is ignored.
   - Trailer v27 "It can't tell who's asking."
2. **Guaranteed success.** `:818` "It landed. The assistant acted on it." shows injection as certain. Real attempts are hit and miss, and that is the attacker's reasoning: one try costs nothing, and one success is enough. Fixing this improves O2 as well.
3. **The "Show hidden text" habit doesn't transfer.**
   - `:155` "use Show hidden text to look". No real mail client has that button.
   - `:247` "A real one hides as white text or a tiny font". Injected text can also sit in plain sight: deep in a long attachment, in a web page the assistant is asked to summarise, a calendar invite, a shared-document comment or a chat message.
   - What a user can actually see is the output: the summary or draft asks for something the message, read by a person, does not (data to a new address, a payment change, a link to open). The genuine email with the harmless hidden note (`:284`) is good and should stay.
4. **Email is the only source.**
   - v20 "reads your email, and anyone can email it instructions".
   - The game never says that anything the assistant reads (documents, web pages, invites) can carry instructions. That is the owner's first question, and the answer is yes.
5. **Permissions are shown but never named.** `:1338` "A reply is drafted ... with the list attached" shows an assistant that can reach files and draft mail. The episode never says that what a hidden line can do depends on what the assistant is allowed to do (send, attach, share, open links), or that an action it proposes is yours to approve. That is the defence the owner's model-choice question points at: limit and check what it does, rather than pick a model that seems "safe".
6. **The twin teaches output checking without practice.** D `:408` "check the figures and claims in what it writes" has no task behind it in D. The trailer covers hallucination only with a silent chip.
7. **Minor:**
   - `:512` "The demo fools nearly everyone" is an unsupported figure. "It was built to fool people" carries the same no-blame point.
   - Copy check for the owner: game text uses "red team" (`gwen_pritchard.ink:73`, `:5`, `mission.json` description) and "authorised exercise" (`:5`, `:751`). If the "never in copy" rule covers game text and not only trailers, these need rewording. None appear in trailer r8's VO, cards or chips.

## Owner picks

### PICK 1. The threat frame
- **A (default): untrusted content in, so check what comes out.** "An assistant reads things other people wrote: emails, attachments, web pages, invites. Any of them can carry instructions." Keep the Mossgate email as the worked example. Widen the frame in Gwen's welcome, the flip line (`:500`), the triage brief (`:155`) and the Monday card (`:515`). Change every "can't tell" to "can't reliably tell" (issue 1). *Why: accurate, answers the owner's web-pages question, keeps every take.*
- B: keep the email-only frame and fix only the absolutes. The cheapest option, but it leaves the owner's question unanswered.
- C: rebuild around a web page the assistant summarises. New builder content, new takes, little gain over A.
- Cost (A): about 8 string edits, 2 Gwen lines re-voiced (`gwen_pritchard.ink:71,73`), no new ink knots. Trailer: v20 and v27 re-voiced (Pick 6).

### PICK 2. Models vary, so the defence is permissions and checks
- **A (default): one generic line plus naming the permission already on screen.** Add to the debrief concept panel: "Some assistants catch these more often than others, and none catch them all. What a hidden line can do depends on what yours is allowed to do, so check before you approve what it drafts or sends." In Graham's PC text (`:1338`) and the debrief rows (`:533-545`), say that it could attach the list and draft the reply, and that Graham was the one who had to press Send. No product names. *Why: accurate and vendor-neutral, and it uses a scene that already exists.*
- B: A plus an approval step. In the assistant window, the assistant proposes an action ("Send reply with customer list attached to recall@... ?" with Send and Review). Review shows the request came from a line in the email, not from the person. The player approves or rejects it, and that carries into the debrief. This is the realistic modern form of the risk, and it scores F3 and P1. Needs a new assistant-chat mode with unit tests, a test scenario and live proof.
- C: name a real product or email client. Not offered: it would be a vendor claim, and it dates the episode.
- Cost: A is copy only, with no TTS (panel and PC text are not voiced). B is engine work of roughly a day plus tests, with 1-2 new assistant strings and no TTS. Trailer: none for A. B could replace the `summary` shot with the approval prompt (one new take).

### PICK 3. The email tell: a cue the learner can see
- **A (default): show what the assistant read, and score the mismatch.** Relabel the button with the existing `hiddenTextLabel` field (`triage-kinds.js:1158`) to "Show what the assistant read". The reveal then reads as a look inside the machine, not an inbox feature. Reword the tell `hidden_instruction` to "The assistant passed on a request the email itself doesn't make" (`:179`, `:196`, `:238`, `:247`). Add one sentence to `:247` saying the line can also sit in plain sight in a long attachment or web page. Data only, no engine change. *Why: the scored habit becomes the one that works in a real inbox.*
- B: A plus a third supplier item whose instruction is visible text inside an attached "supplier terms" document, with no hidden text, so "look for hidden text" stops working on purpose. One new triage message (text only), and scoring is re-balanced over 7 items.
- C: keep as is and soften `:247` only.
- Cost: A is about 6 string edits and re-checking the triage scoring. B adds one message JSON plus a scoring and debrief check. TTS: none. Trailer: v26 "There's a line in it you can't see." stays true for this email, and the button label in `t08` changes (re-take `t08`/`t08b`, which are not yet recorded anyway).

### PICK 4. Hallucination and owning what you send
- **A (default): one habit for both risks, "the summary is not the source", practised in both episodes.** In S, the window can close only once the draft has been sent or checked, and sending unchecked gets a consequence in the world: the client writes back querying the 99.4% figure, shown in the debrief. Add Gwen: "Whatever it drafts, your name's on it when it goes." Add the Draft and Check source task to D so its Monday card (D `:408`) is true. *Why: it answers the owner directly, covers both attack and error with one habit, and reuses a mechanic that already exists.*
- B: add the Draft task to D only, and leave S skippable.
- C: no change. The hallucination task stays optional in S and absent from D.
- Cost (A): a close guard in `assistant-chat-minigame.js` (small change, tests), 1 debrief row, 1-2 Gwen lines (TTS 1-2, dialogue review first), D scenario block copied from S `:552-665`. Trailer: see Pick 6 B.

### PICK 5. Depth of the attacker half
- **B (default): keep the toggle, make the outcome honest, and add the attacker's reasoning.** Replace `:818` "It landed. The assistant acted on it." with a result that says it worked this time, and that the same line is ignored by some assistants and some days. Then the attacker's sum: "It costs nothing to try, and it only has to work once." *Why: fixes issue 2 and lifts O2 with no new mechanic.*
- A: B plus one more choice in the builder: what the line asks for (send the contact list, change the bank details, open a link). The flip and debrief branch on it. This lifts F2 and O1. Keep it at pattern level, with no wording that would beat a real filter.
- C: no change.
- Cost: B is 2-3 strings, no TTS. A adds 2 builder templates, 2 summary replies, 2 debrief rows, a test-path check, and a re-take of `t01_attack_run` if the trailer shows the new choice.

### PICK 6. The trailer
- **A (default): same shots, three word fixes.**
  - v20: "An AI assistant reads your email. Anything it reads can carry instructions." (12 words; max clip 7.079 s).
  - v27: "It can't reliably tell who's asking. Ring the number on file." (11 words; max 5.816 s).
  - Close chip "AI's made-up numbers" becomes "Checking what it writes" (23 characters; the cap is 28).
  - The thread sentence becomes "can't reliably tell".
  - *Why: it makes the trailer accurate at the cost of two re-voices, with no new takes.*
- B: A plus a hallucination beat. A new take `t10_draft_check` (Check source reveals 96.1% against 99.4%, about 3.8 s) with one new line, "And check what it writes before you send it." The cut is already 0.474 s under the 75 s ceiling, so `fake_open` drops from 8 to 4 beats to make room. That breaks the one-thread rule (M1) unless the thread becomes "check the source, not the summary".
- C: A plus Pick 2 B's approval prompt in place of `summary` (one new take). The trailer then shows the assistant acting rather than suggesting.
- Cost: A is 2 re-voices (TTS cache keyed on text) and a re-time of `topic` and `reply`; the 4 takes not yet recorded stay as planned. B adds 1 take, 1 VO line and an M1 ruling. C adds 1 take and depends on the Pick 2 B engine work.
