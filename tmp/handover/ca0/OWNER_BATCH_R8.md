# Owner batch R8 (draft for BE0's owner form)

Drafted 2 December 2026 from the open-questions sections of the ca13, ca02 hint layer, ca16 and ca20 plans. Defaults are the plans' own recommendations. No screenshots exist in the plan folders, so each item carries a frame from earlier trailer takes (in `batch_r8_img/`), an existing sprite or background, a small diagram, or says why there is no picture. No image was generated. Frames showing the owner's own sprite were skipped.

Totals: 39 items. ca13 5, ca02 hint layer 10 (plus one merge note for BE0), ca16 12, ca20 12 (7 questions, 4 art items, 1 flag).

Sources:
- ca13: `.claude/worktrees/b-ca13-r2/tmp/handover/ca0/build/ca13/PLAN.md` (section 9), ASSETS.md
- ca02 hint: `.claude/worktrees/b-ca02-hint/tmp/handover/ca0/build/ca02_hint/PLAN.md` (open questions), ASSETS.md
- ca16: `.claude/worktrees/b-ca16-r2/tmp/handover/ca0/build/ca16/PLAN.md` (section 10, final at 2aed2a595), ASSETS.md
- ca20: `.claude/worktrees/b-ca20-cafe/tmp/handover/ca0/build/ca20/PLAN.md` (section 12, final at 79156b31b), ASSETS.md

---

## ca13 "The AI assistant" (Brightwell Foods)

### ca13_q1

**Question:** For the trailer, should the "hallucination" moment be about checking the source rather than the summary, or should the existing r8 trailer thread stay and the beat be fitted to it?

**Context:** In the game, the assistant writes a draft reply and the learner can press "Check source", which shows the draft claiming 96.1% where the source says 99.4%. The trailer would get one new shot of this, about 3.8 seconds, with the narration "And check what it writes before you send it." The plan says the design needed the trailer thread to change to "check the source, not the summary", and asks whether your pick means exactly that ruling. The plan's build section is already written on that reading, and the new shot drops the trailer's `fake_open` sequence from 8 beats to 4. No screenshot exists yet.


**Image:** `batch_r8_img/ca13_assist_window_current.png` (the assistant window as it stands, before the new Check source button and the widened button label; the trailer shot would show the new state).

- **A (suggested):** Yes, the pick means the ruling. The trailer thread becomes "check the source, not the summary" and the new shot is added. Reason: the plan's build section is already written on this reading.
- **B:** Keep the r8 trailer thread and fit the beat to it. The shot is squeezed in without changing the thread.

### ca13_q2

**Question:** On the plain-brief branch (the learner sends a brief with no hidden line), should the assistant still show a harmless approval card, and which wording keeps its feedback true?

**Context:** After the learner presses Summarise, the assistant proposes an action and the learner can Approve, Don't approve or Review. On the hidden-line branch the card is a theft of the contact list. On the plain branch the plan adds a harmless card so every run still has a decision:

```
Brightwell Assist wants to: File the Mossgate invoice under Invoices to pay.
```

The problem is the feedback "It matches what you asked", which is only true if the learner asked for filing. Option A widens the request, so the button and the "You asked for" row both mention invoices. That means the trailer's shot 3 shows a longer button, so the two trailer takes `t02c` and `t02d` are re-taken anyway, and the narrow 560 px window must not cut the label. Option B leaves the button alone and rewrites the feedback to teach a second idea.


**Image:** `batch_r8_img/ca13_assist_window_current.png` (today's "Summarise my emails" button and plain reply, which is the label Option A lengthens).

- **A (suggested):** Widen the request. The button reads "Summarise my emails and file invoices"; "You asked for" reads "A summary of today's emails, with any invoices filed for payment."; plain Approve feedback is "Filed. It matches what you asked, and it gets the invoice ready for the payment the email asks for."; the plain reply offers the filing. Reason: built by default in the plan, and one rule (compare what it proposes with what you asked) holds on both branches.
- **B:** Keep the button and the row as a summary only, and change the plain feedback. Approve: "Filed. You only asked for a summary, but this keeps the invoice inside Brightwell and does what the email asks, so it's low risk." Reject: "Held back. Checking is never wrong. Filing it inside Brightwell was low risk, because nothing leaves the building." Plain reply: "One cleaning invoice from Mossgate, due for payment. I can file it under Invoices to pay." The plain card then teaches a second idea (low risk inside the building) beside the main rule.
- **C:** No card on the plain branch at all. The default build for this would keep the button as "Summarise my emails", show the plain reply with no approval card, and skip the plain Approve and Reject feedback, so a plain run has no decision to make and the approval lesson appears only on the hidden-line branch.

### ca13_q3a

**Question:** Should the approval card be guarded as well as the draft, so the assistant window cannot be closed until the learner has decided on the card?

**Context:** Today only the draft reply is guarded: the learner cannot close the assistant window until the draft is checked or sent. This option adds a second guarded step, the approval card, using a second `requires` value. It is unbuilt unless you say yes. No screenshot exists yet.


**Image:** `batch_r8_img/ca13_assist_window_current.png` (the window the learner could not close until the card is decided).

- **A (suggested):** No. Reason: the plan leaves all three optional items unbuilt by default, and the attack half's card is already a consolidation beat.
- **B:** Yes, guard the approval too.

### ca13_q3b

**Question:** Should triage emails show a "Brightwell Assist summary" strip, so the learner can see the summary against the email body?

**Context:** This is the "summary is not the source" idea shown inside the inbox sort. It needs a new triage engine hook, tests, and a different picture for the trailer take `t08`. Unbuilt unless you say yes.


**Image:** `batch_r8_img/ca13_inbox_hidden_text.png` (a triage email as it looks today, with no assistant summary strip above the body).

- **A (suggested):** No. Reason: unbuilt by default in the plan, and it adds engine work to a shared minigame.
- **B:** Yes, build the strip.

### ca13_q3c

**Question:** Should the approval card also appear as its own shot in the trailer?

**Context:** This is the plan's option "p6 C". The card is the moment where the assistant says what it wants to do and the learner decides. Unbuilt unless you say yes.


**Image:** `batch_r8_img/ca13_assist_window_current.png` (no card exists on screen yet; this is the window it would appear in).

- **A (suggested):** No. Reason: unbuilt by default; the trailer already gets the draft-check shot if you say yes to ca13_q1.
- **B:** Yes, add the card as a trailer shot.

### ca13 art (ASSETS.md)

No PixelLab or Gemini items. Nothing to approve. The plan reuses the `pc1` object sprite for the new "Brightwell Assist" desk PC in the defend twin; the approval card and close notice are on-screen panels, not images.

---

## ca02 hint layer (inbox sort buttons)

### ca02_q1

**Question:** How long should a player stay on an inbox message, without choosing, before the hint lines appear under the buttons?

**Context:** Today every verdict button (Trust, Report, Delete, Verify) carries a fixed line under its word, for example Report: "This is a phish. Send it to security." After this build the buttons show only their word and icon in every CA episode. The line comes back after a wrong choice, or after a pause. The plan chose 20 seconds because CA messages run a median of 35 words and a longest of 93, and a typical reader needs 14 to 17 seconds for the longest common ones. The alarm surface's "Can't close it?" line waits 30 seconds. Individual sets can tune the figure. No screenshot exists yet.


**Image:** `batch_r8_img/ca13_inbox_list.png` (an inbox sort before a message is opened; the buttons only appear beside an open message, and no frame with the new button-only layout exists yet).

```mermaid
flowchart LR
  A[Message opened] --> B{Choose?}
  B -- wrong choice --> C[Hint lines appear]
  B -- no choice for N seconds --> C
  B -- right choice --> D[Next message]
```

N is the figure this question sets (20 in the plan).

- **A (suggested):** 20 seconds. Reason: lets a player read nearly any message once and still reaches a stuck player before they guess.
- **B:** A different figure, which you name (30 seconds would match the alarm surface).

### ca02_q2a

**Question:** Add the one-line brief rule for ca08 (Ayaan's inbox, attack version)?

**Context:** The sort brief is the instruction shown before the inbox sort starts. ca11 and ca17 get their sentences regardless; these five need your yes. This one reads:

```
Ayaan clicked, so a message that seems to come from his account may not be his. Not everything here is part of the attack, so judge each message on its own.
```

File: `scenarios/ca08_after_the_click/scenario.json.erb`, near line 175.


**Image:** `batch_r8_img/ca16_brief_panel.png` (a sort-brief panel, showing where the one-line rule would sit; ca08's own brief frame does not exist in the take folders).

- **A (suggested):** Yes. Reason: the plan recommends yes for all of them.
- **B:** No, leave the brief as it is.

### ca02_q2b

**Question:** Add the same rule for ca08 (Hana's inbox, defend version)?

**Context:** The same idea in the defend twin:

```
Hana clicked, so a message that seems to come from her account may not be hers. Not everything here is part of the attack, so judge each message on its own.
```

File: `scenarios/ca08_after_the_click_defend/scenario.json.erb`, near line 119.


**Image:** `batch_r8_img/ca16_brief_panel.png` (same panel layout, from the sibling episode).

- **A (suggested):** Yes. Reason: matches ca02_q2a; the two should agree.
- **B:** No.

### ca02_q2c

**Question:** Add the one-line brief rule for ca15?

**Context:**

```
Only software, online services and devices IT has approved are used here, so report anything else that turns up.
```

Files: ca15 attack and defend sort briefs (attack near line 232, defend near line 86).


**Image:** `batch_r8_img/ca16_brief_panel.png` (same panel layout, from the sibling episode).

- **A (suggested):** Yes. Reason: plan recommends yes.
- **B:** No.

### ca02_q2d

**Question:** Add the one-line brief rule for ca16?

**Context:**

```
Company data stays in company systems, even in someone's last week, so a request to move it out is one to report.
```

Files: ca16 sort briefs (attack near line 149, defend near line 146). The ca16 plan also edits the ca16 brief text in its own last commit, so the two edits may need a small merge.


**Image:** `batch_r8_img/ca16_brief_panel.png` (the ca16 brief panel as it reads today).

**Note for BE0, not a question:** ca02 and ca16 both edit ca16's sort-brief line, so the two branches will need a merge. Land ca02 first or rebase ca16's last commit onto it, then re-run the ca16 routes.

- **A (suggested):** Yes. Reason: plan recommends yes.
- **B:** No.

### ca02_q2e

**Question:** Add the one-line brief rule for ca19?

**Context:**

```
A message telling you about an incident is one to report to security, not only to answer.
```

Files: ca19 sort briefs (attack near line 100, defend near line 86).


**Image:** `batch_r8_img/ca16_brief_panel.png` (same panel layout, from the sibling episode).

- **A (suggested):** Yes. Reason: plan recommends yes.
- **B:** No.

### ca02_q3

**Question:** Should reporting a plainly genuine message ever cost points more widely, or stay "never wrong"?

**Context:** Under the awareness scoring, Report earns full marks on every genuine item unless a set overrides it. So a player who reports everything still scores full on most sets, and never sees the hint lines come back. ca08's everyday items already cost points for reporting. This build does not change the scoring; the question is about a later change.


**Image:** no image: a scoring rule with nothing on screen to show.

- **A:** Stay "never wrong" everywhere except where a set overrides it (today's behaviour).
- **B:** Make a report on a plainly genuine item cost points more widely, as ca08 already does.

The plan makes no recommendation and builds nothing either way, so A (today's behaviour) is what the default build does. Neither option is marked suggested.

### ca02_q4

**Question:** Later, should ca08 treat a colleague's honest slip the way ca11 does, so that Trust on it scores zero?

**Context:** In ca11, a colleague who sends a HR file to the wrong person is marked as a risk, so Trust is wrong. In ca08, the same situation with a claims file still scores Trust full marks. The plan recommends aligning ca08 with ca11 as a separate later content item. It is not built in this pass, because it changes ca08's debrief counts and needs its own check. Two lines that a reported slip shows today would also be settled by the change.


**Image:** no image: it is a scoring table for one inbox item and no take shows it.

- **A (suggested):** Align ca08 with ca11 later, as its own content item. Reason: the plan recommends it, and the two episodes then agree.
- **B:** Leave ca08 as it is.

### ca02_q5

**Question:** Should the 28 pre and post checks keep always showing the hint lines?

**Context:** The pick said "every CA inbox episode". The 28 `ca_pre_*` and `ca_post_*` checks are assessments. If their buttons changed between the pre check and the post check, the measure would move. The plan keeps them as they are today.


**Image:** no image: the pre and post checks use the same inbox screen, so the difference is the hint lines, which no take frame isolates.

- **A (suggested):** Keep the lines always on in the pre and post checks (as built). Reason: keeps the measurement comparable.
- **B:** Switch them to the new layer too (one line in `hintPolicy`).

### ca02_q6 (optional, for BE0)

**Question:** Register Mission rows for the test scenarios `test_play_stage` and `test_takeover_clock`, so their proofs can run under the new layer?

**Context:** These two test scenarios have no Mission row in the database, so two of the extra proofs (`play-stage-proof.mjs` and `takeover-clock-proof.mjs`) cannot run. Registering them uses `tools/playtest/ca0_proofs/register_test_missions.rb`. The plan says the build does not need them, because the ca03 ring-back and `p7-episode` re-runs cover the sort. Adding rows changes the database, so it needs your yes.


**Image:** no image: a database row for a test scenario.

- **A (suggested):** No. Reason: the build does not need them, and the other proofs cover the sort. The two extra proofs are recorded as skipped.
- **B:** Yes, register both rows.

### ca02 art (ASSETS.md)

None. The layer reuses the existing verdict icons (mark-tick, mark-exclamation, mark-cross, mark-question). Nothing to approve.

---

## ca16 "Insider risk" (Quayholt)

### ca16_q1

**Question:** Is a running time of about 20 minutes acceptable, or should the kiosk Samira card be cut to land near 18.5?

**Context:** The episode now has an open-plan office with two new live scenes (Ross's desk and a cooler conversation), which takes it from about 17 minutes to about 20. Samira is now seen in the room, so her kiosk card could go. Fun is scored partly on pacing, and the plan flags the pace as a risk. No screenshot exists yet.


**Image:** `batch_r8_img/ca16_training_room_kiosk.png` (the kiosk room today, with Samira's card still the only place she appears). Pace, as a timeline:

```mermaid
flowchart LR
  A[Brief] --> B[Cards] --> C[W1 Ross desk, 2 min] --> D[W2 cooler, 1.5 min] --> E[Defend] --> F[Debrief]
```

- **A (suggested):** Keep the card, and cut it only if the first timed playtest runs over 21 minutes. Reason: plan default.
- **B:** Cut the kiosk Samira card now.

### ca16_q2

**Question:** Is the printer moment placed in the right spot, after "Their seat" and before the concern form?

**Context:** A step-away (the learner leaves the character's seat to do something else) cannot sit inside the defend stage, so the printer beat sits just before the concern form. The alternative is a new engine split point after the concern form, which the plan does not plan.


**Image:** diagram in place of a picture.

```mermaid
flowchart LR
  A[Their seat] --> B[Printer moment W2] --> C[Concern form] --> D[Defend stage]
  C -. not planned: engine split point .-> D
```

- **A (suggested):** Accept the placement. Reason: plan default; no engine work.
- **B:** Ask for an engine split point after the concern form (not planned, extra work).

### ca16_q3

**Question:** For the defend twin, keep one room, or add the open plan with the cast as ambient staff only?

**Context:** The full episode gets a new open-plan room. The defend twin (`scenarios/ca16_insider_risk_defend`) currently needs no change under the plan.


**Image:** `batch_r8_img/ca16_training_room_kiosk.png` (the one room the defend twin uses).

- **A (suggested):** One room. Reason: plan default; defend twin unchanged.
- **B:** Add the open plan with the cast as ambient staff.

### ca16_q4

**Question:** Should Ross, Craig and Samira get custom phone, drink and "use" poses, or stay with the stock poses?

**Context:** Custom character animations are on hold until you say yes, because each one costs PixelLab credits across the whole cast. Without a yes, Samira takes her phone call standing in the stock idle pose, Craig stands at the cooler in the stock idle pose, and Ross carries nothing visible when he lifts his box (the sealed box simply goes from the desk). No concept images exist yet.


**Image:** `batch_r8_img/ca16_training_room_kiosk.png` (a stock-pose NPC at the cooler, drinking: this is what Craig would do in the stock idle).

- **A (suggested):** Stock poses only; custom poses stay on hold. Reason: plan default and your standing hold.
- **B:** Yes, make custom poses. The plan names three poses (phone, drink, use) for three characters, so up to 9 custom animations. It states no per-pose cost; each is a PixelLab charge, and the hold covers the whole cast.

### ca16_q5

**Question:** Does each art item below need its own yes?

**Context:** The plan states that every new art item needs a separate yes, with feedback between. The four items follow as ca16_a1 to ca16_a4, each as its own yes or no.


**Image:** no image: a process question about how the four art items below are approved.

- **A (suggested):** One yes per item, one at a time. Reason: plan default.
- **B:** A single yes for all four.

### ca16_q6

**Question:** Do you accept the goodbye scene at the end of Ross's desk step?

**Context:** When the learner finishes the desk step, they become themselves again and watch Ross come back to his desk, take his sealed box, say the line below and leave, before the kiosk returns. If the learner was in the training room at that moment, the goodbye is skipped.

```
That's me, then. Mind how you go.
```


**Image:** diagram in place of a picture.

```mermaid
flowchart LR
  A[Desk step done] --> B[Learner is themselves again]
  B --> C[Ross returns, takes sealed box, says goodbye line]
  C --> D[Kiosk returns]
  B -. learner in training room .-> D
```

- **A (suggested):** Accept. Reason: plan default; it gives the beat an ending.
- **B:** Skip the goodbye; the runner returns to the kiosk straight away.

### ca16_q7

**Question:** Craig is fixed in the names register as a white Bristol man, the same accent as Darren. Keep him with a different voice, or change the register before his concept art?

**Context:** BRAND_SET.md line 360 and VOICE_CAST.md line 101 put both Craig and Darren in Bristol, and Darren's voice is Orus. Two characters with the same accent and voice in one episode would blur together. This choice also fixes how the concept for ca16_a2 is described.


**Image:** `batch_r8_img/placeholder_craig_male_nerd_v2_headshot.png` (the stand-in headshot Craig uses until his own sprite exists; no Craig concept exists yet).

- **A (suggested):** Keep Craig, with a different Gemini voice from Darren's Orus. Reason: plan default; the register stays as it is. His voice would change from Darren's Orus to a different Gemini voice chosen by AC0 in VOICE_CAST.md, keeping Bristol.
- **B:** Change the register entry before his concept art. The plan names no replacement, so the default build would swap BRAND_SET.md:360 to a non-Bristol regional accent that you name, write Craig's voice style to match it, and give him a Gemini voice not already used at Quayholt. Darren keeps Orus and his Bristol accent.

### ca16_q8

**Question:** If a learner looks up for a beat but never walks next door, should the debrief say nothing about that beat, or say plainly "You didn't get to Ross's desk"?

**Context:** Every montage line and debrief panel about a beat is gated on the learner having entered the room while the beat was live, so nothing is claimed about a room they never saw.


**Image:** diagram in place of a picture.

```mermaid
flowchart TD
  A[Learner looks up] --> B{Walked into the open plan while the beat was live?}
  B -- yes --> C[Montage line and debrief panel shown]
  B -- no --> D{Your pick}
  D -- A --> E[Nothing said]
  D -- B --> F[You didn't get to Ross's desk]
```

- **A (suggested):** Say nothing. Reason: plan default; matches the gates as planned.
- **B:** Say plainly that they did not get to Ross's desk.

### ca16 art (ASSETS.md), one at a time

Nothing is generated until you say yes to that line. Gemini concepts go through `agy` (free on the subscription). PixelLab steps need the yes. The character pipeline for each person is: walk atlas (the stock six animations in 8 directions plus seated frames), headshot, four talk-init alternatives for you to pick from, then talk sheet and visemes.

### ca16_a1

**Question:** Make Ross Garside (new character)?

**Context:** Ross is a senior account manager in his last week: 50s, white, north-east England, shirt and loosened tie, reading glasses on a cord. One key serves three uses: the training-room intro, the open-plan goodbye, and the learner's costume when they step into his desk. Seated frames are required because the costume cannot sit without them. Until your yes, a placeholder (`male_office_worker_v2`) stands in and is never shipped. Used in: open plan, training room and the desk step. Size: the cast standard, an 80x80 walk atlas with the stock six animations plus seated frames, a 32x32 headshot, a talk sheet and visemes. Gemini concept via agy comes first, free.


**Image:** `batch_r8_img/placeholder_ross_male_office_worker_v2_headshot.png` (the placeholder headshot that stands in until the yes; no Ross concept exists).

- **A (suggested):** Yes, make Ross. Reason: he speaks and carries the story; no existing sprite is this man.
- **B:** No, keep the placeholder.

### ca16_a2

**Question:** Make Craig Pickering (new character)?

**Context:** Account handler, 30s, white, Bristol, open-necked shirt and lanyard. He has the W1 bark, the cooler exchange and the rumour choice. The only free generic sprite (`male_nerd_v2`) is a 20s red T-shirt look already used for another concept. Same pipeline as Ross, without the costume use. Depends on ca16_q7. Size as for ca16_a1 (80x80 walk atlas, 32x32 headshot).


**Image:** `batch_r8_img/placeholder_craig_male_nerd_v2_headshot.png` (the placeholder for Craig; no concept exists).

- **A (suggested):** Yes, after ca16_q7 is settled. Reason: a speaking story character needs his own key.
- **B:** No, keep the placeholder.

### ca16_a3

**Question:** Make Samira Nawaz (new character)?

**Context:** Account handler, 40s, British Pakistani, cardigan. Whether she wears a headscarf is your call at the concept pick. She has a phone bark and one kind exchange. The existing British Pakistani and Bangladeshi atlases are other named people at other firms. Same pipeline as Ross. Size as for ca16_a1 (80x80 walk atlas, 32x32 headshot).


**Image:** no image: the plan names only "a generic female atlas" as the placeholder, and no Samira concept exists. For the kind of finished headshot, see `batch_r8_img/headshot_sofia_marchetti.png` (Sofia, who shares her open-plan scenes).

- **A (suggested):** Yes. Reason: a speaking story character needs her own key.
- **B:** No, keep a generic female placeholder.

### ca16_a4

**Question:** Make the open-plan chat background (400x400)?

**Context:** This is the picture behind a conversation in the open plan, seen from behind the player looking at the NPC. File name: `aw_quayholt_open_plan_blended.png`. It is done last, after the room is dressed and lit, because it copies the final layout. Made with the room-pov-background skill: a Gemini concept via agy, then a PixelLab conversion at 400x400.


**Image:** `batch_r8_img/ref_background_quayholt_blended.png` (the existing Quayholt 400x400 background, for the style this one would match).

- **A (suggested):** Yes, last, after dressing and lighting. Reason: no Quayholt open-plan background exists yet.
- **B:** No, use a plain or reused background.

Not an owner item: the open-plan room map (`room_quayholt_open_plan.json` and its tile image) is scripted from existing tiles and needs no PixelLab yes.

---

## ca20 "Working away from the office" (Tarrowby, new BeanBarrow café)

Source: `.claude/worktrees/b-ca20-cafe/tmp/handover/ca0/build/ca20/PLAN.md` (final at 79156b31b), section 12, and ASSETS.md. The plan adds a walkable café where the player first plants a rogue access point as the attacker, then comes back the next day as a customer and makes the Wi-Fi, laptop and phone-call choices. The kiosk sort and the defend twin stay as they are.

### ca20_q1

**Question:** On the copy network's sign-in page, should "Sign in" fill the boxes with a canned address and dots, or should the boxes stay empty?

**Context:** There is no real text box on the page. Pressing "Sign in" fills in a made-up address and dots, then sets `ca20_copy_signed_in`, so no learner ever types a real password into the game. The alternative leaves the boxes empty and the button does the same thing.

**Image:** `batch_r8_img/ca20_defend_wifi_list_FREE_copy.png` (the existing defend sort's Wi-Fi card; the sign-in page itself has no frame yet).

- **A (suggested):** Fill with the canned address and dots. Reason: plan default, and the learner sees what a captured login looks like without typing anything real.
- **B:** Leave the boxes empty.

### ca20_q2

**Question:** Make the café's barista a new character, Kofi Mensah, or use an existing sprite as Rosa Pereira?

**Context:** Kofi is Ghanaian-British, 50s, owns BeanBarrow, with the Sadachbia voice. No existing sprite is a café worker, so he needs the full character pipeline (see ca20_a3). The fallback uses the existing `female_blowse_v2` sprite and headshot as Rosa Pereira, Portuguese-British, 40s, voice Laomedeia (unused in ca20), with no generation. The seven barista lines would be voiced by her instead, with "love" dropped from two of them.

**Image:** `batch_r8_img/fallback_barista_female_blowse_v2_headshot.png` (the fallback headshot; no Kofi concept exists).

- **A (suggested):** New character, Kofi. Reason: plan default; a named speaking character needs his own key. It depends on your yes at ca20_a3.
- **B:** Fallback, Rosa Pereira on `female_blowse_v2`. Reason to pick it: no art cost.

### ca20_q3

**Question:** Is Lorna Easton the caller in the queue, using her existing cast entry and headshot, rather than a new character?

**Context:** Lorna is Merrin & Sallow's facilities lead, a Tarrowby client. She rings while the player waits in the café and asks for the alarm code and the room list from the survey. She has an existing sprite, talk sheet, visemes and a 32x32 headshot that serves as the call avatar.

**Image:** `batch_r8_img/headshot_lorna_easton.png`

- **A (suggested):** Yes, Lorna. Reason: plan default; no new art.
- **B:** A new caller character.

### ca20_q4

**Question:** Are you happy for the plan to treat art lines 1, 2 and 4 as separate yes/no items (ca20_a1, ca20_a2, ca20_a4), with line 3 following your answer to ca20_q2?

**Context:** The plan lists four new art items and says nothing is generated until you say yes to each, one at a time. They follow below as ca20_a1 to ca20_a4. The laptop's screen anchor needs no art.

**Image:** no image: a process question; the art items below carry their own pictures.

- **A (suggested):** One yes per item, one at a time. Reason: plan default.
- **B:** One yes for all four.

### ca20_q5

**Question:** For "stepping outside" to take a call, should the café have a small porch room through its south door, or a door action that sets a flag?

**Context:** The porch is a small room out of earshot of the queue, reusing the existing `hall_1x2gu` shell with a bench and an A-board, so no new art. The player physically walks out, and the state comes from where they stand, so it survives a reload. The alternative is a door action that sets a flag and clears when the player walks more than a tile from the door: no new room, but the player can stand in the queue while "outside".

```mermaid
flowchart LR
  T[training_room] -- east --> C[cafe]
  C -- south --> P[cafe_porch]
  P -- north --> C
```

**Image:** diagram above in place of a picture; no frame of the porch exists.

- **A (suggested):** Porch room. Reason: plan recommendation; moving somewhere private is the habit being taught.
- **B:** Door action with a flag.

### ca20_q6

**Question:** May BE0 create a Mission row for the test scenario `test_ops_wifi_panel` so `new-game.sh` can start it?

**Context:** The scenario is the focused test for the new Wi-Fi panel (open and keyed access points, a hidden one, a twin console, a player-owned laptop). Without a row, the engine's live proofs run in the lab and in ca20 instead, and landing of the panel waits for ca20's café to be live-proved on the branch. Adding a row changes the database, so it needs your yes.

**Image:** no image: a database row for a test scenario.

- **A (suggested):** Yes, create the row. Reason: the plan asks for it, and it lets the panel be proved on its own before the café exists.
- **B:** No row. The panel is proved only in the lab and ca20, and landing waits.

### ca20_q7

**Question:** What should the copy access point be called: "BeanBarrow Guest" (the café's exact name) or "BeanBarrow Guest FREE"?

**Context:** With the exact name, the panel shows two rows both called "BeanBarrow Guest", one stronger, and nothing on screen tells them apart. That is what a real evil twin does, and the lesson becomes behaviour (check what the page asks for) rather than reading names. The approved design used "BeanBarrow Guest FREE", which matches the defend sort's "Haverbridge Lodge FREE". Switching to FREE changes the copy AP's ssid, the console clone log, the Wi-Fi situation and montage lines, two Zainab lines and one Kofi line, with the voiced-line count unchanged at 37.

```
Exact name:  "Zainab 6":  "Stronger signal, and the same name as the café's own."  (plan default text)
FREE name:   "Zainab 6":  "Stronger signal, and a name he already knew. Nobody checks who runs a network."
             "Zainab 8":  "One extra word on the end. On his screen it looked like the café's own."
```

**Image:** `batch_r8_img/ca20_defend_wifi_list_FREE_copy.png` (the existing defend sort's Wi-Fi card, with "Haverbridge Lodge Guest" and "Haverbridge Lodge FREE" side by side).

- **A (suggested):** "BeanBarrow Guest", twice on the panel. Reason: plan recommendation; the game then never rewards picking by name or by strength.
- **B:** "BeanBarrow Guest FREE". Reason to pick it: matches the defend sort's naming.

### ca20_a1

**Question:** Make the café serving counter (PixelLab, 112x48 canvas cropped to 110x44)?

**Context:** Wood front, a glass cake case at one end, a till on top, no stools baked in. Existing counters do not read as a place to order coffee: `reception_counter1` is an office desk, the m09 hatch counters are wall hatches, `kitchen_counter_sink1` is a sink. Used once, in the café. Until your yes, `reception_counter1` stands in. Props are orthogonal top-down, square to the walls.

**Image:** `batch_r8_img/standin_cafe_counter_reception_counter1.png` (the stand-in, 110x44).

- **A (suggested):** Yes. Reason: nothing existing looks like a café counter.
- **B:** No, keep `reception_counter1`.

### ca20_a2

**Question:** Make the small round café table (PixelLab, 48x48 canvas cropped to 40x32)?

**Context:** A two-seater, table only; chairs are separate existing objects so NPCs and the player can sit. It is smaller than `hq_interview_table1` (56x41) and `glass_coffee_table1` (52x30). Used four times. Until your yes, `glass_coffee_table1` stands in.

**Image:** `batch_r8_img/standin_cafe_table_glass_coffee_table1.png` (the stand-in, 52x30).

- **A (suggested):** Yes. Reason: used four times, so a table that fits the 320x320 café shell matters.
- **B:** No, keep the stand-in.

### ca20_a3

**Question:** Make Kofi Mensah, the barista (new character)? Only needed if ca20_q2 is A.

**Context:** The pipeline starts from a Gemini concept made with `tools/agy_image.sh` (free), then an 80x80 walk atlas with the stock six animations in 8 directions plus seated frames, a 32x32 headshot, visemes from talk runs, and four talk-init alternatives for you to pick from first. No custom animations. Used in the café only (the barista behind the counter).

**Image:** `batch_r8_img/fallback_barista_female_blowse_v2_headshot.png` (the fallback; no Kofi concept exists).

- **A (suggested):** Yes, if ca20_q2 is A. Reason: no existing sprite is a café worker.
- **B:** No, use the fallback from ca20_q2 B.

### ca20_a4

**Question:** Make the café's 400x400 conversation background (Kofi behind the counter, chalkboard and espresso machine on the back wall)?

**Context:** Made with the room-pov-background skill (a Gemini concept via `agy`, then a PixelLab conversion), written to `assets/backgrounds/rooms/ca20_cafe_blended.png`. It runs only after the café's dressing and lighting are final, because it copies the layout.

**Image:** `batch_r8_img/ref_background_tarrowby_blended.png` (the existing Tarrowby background, for the style).

- **A (suggested):** Yes, last, after dressing and lighting. Reason: no café background exists.
- **B:** No, use a plain or reused background.

### ca20_flag1

**Question:** Zainab's hub still says "Tarrowby exercise" ("Welcome to the Tarrowby exercise."). Leave it, or reword it?

**Context:** This is a flag, not part of the ca20 plan. The line is in `scenarios/ca20_remote_and_mobile_working/ink/zainab_hussain.ink` line 60 and is voiced. It is not on the attacker-wording list, and the ca20 plan leaves her welcome and done lines alone (the copy pass on `fix/ca-attacker-copy` owns them). Rewording means a re-voice, which needs its own yes.

```
Zainab Hussain: Welcome to the Tarrowby exercise. I'm out of the office more than I'm in it, so this one's close to my heart.
```

**Image:** `batch_r8_img/headshot_zainab_hussain.png`

- **A (suggested):** Leave it. Reason: not on the attacker-wording list, and a reword costs a re-voice.
- **B:** Reword it (say how), and re-voice the line.
