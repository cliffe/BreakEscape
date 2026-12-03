# R3-D lines: SC3, SC1 and SC6 text for the data packets

Packet R3-D of `BLIND_FIXES_R3.md` rev 3 (GO at review round 3, `78b9d384f`). Text only: this file is the hand-off.
R3-SC3, R3-SC1 and R3-SC6 paste these lines into their own files (§4.1: one writer per file). Every line is given
with its speaker, its target (ink knot or scenario key), its condition and its tags. Ink snippets show the shape the
line sits in; the pasting packet owns the final ink and JSON, and re-reads every target before editing (line numbers
drift).

**Rules applied.** UK English. At most 24 words a line (the case sheets' cap, SC1 §11 `:372`, SC3 `:451`, SC6
`:477`). Spoken lines carry no semicolons, dashes or list colons (README_ink_best_practices "Concision"). Phone
lines (HaX, Dace) carry no self-prefix; person lines carry the speaker prefix. No line places any member at the front
desk PC, or in the reception chair, on Monday or Tuesday (B1). No line names an answer before the player has the
record. Word counts are in brackets after each line.

**Two over the bark length.** The style guide caps a bark at 10 words. The two asker door barks (SC3 A3) carry the
item, the place, the code and the reward by the plan's own rule (m2), so they run to 19 and 22 words, under the
24-word line cap. Nothing shorter carries the code.

**Outside the cap.** Three UI strings extend shipped strings that already run past 24 words and are read, not
spoken: SC3's `closeRoute` (A12), SC6's `closeRoute` (C7) and the noticeboard notice (C1, today's text with one new
first line). Every spoken line, bark, text, chip and debrief note is at 24 words or fewer.

---

## R3-SC3 (`scenarios/showcase_deduction_favours/**`)

### A1. HaX's opening (R3-3.3a). `ink/sc3_hax.ink`, knot `start`

Speaker HaX (phone, no prefix). No condition beyond the knot's existing routing. No tags.

Lines 18 to 20 today ("People here will ask you for little favours. They're a friendly lot." / "Don't do favours for
anyone you haven't cleared." / "A favour for the Collector costs you. They'll use it to clean up: pages go missing,
and the drop walks out the door.") become one line:

```ink
People here will ask you for little favours. Help the ones you've checked.
```
(13) The lines before and after it are unchanged. This is the one place the briefing says "favour".

**Also in R3-3.3a:** `scenario.json.erb` `scenario_brief` loses its sentence "Members will ask you for small favours.
Don't do favours for anyone you haven't cleared." (the paragraph and its `\n\n` go; nothing replaces it).

### A2. HaX's start tip (step 1). `ink/sc3_hax.ink`, knot `start_tip`

Speaker HaX. Choice `[Where do I start?]` unchanged. No tags. The knot becomes:

```ink
=== start_tip ===
The floor plan on the wall first, then the members' PC. The forum shows where each post was sent from.
The key to the parcel book is behind the IT cupboard door.
-> hub.choices
```
(20, 12) The pass sentence goes. I kept the shipped forum clause from today's first line; the plan's quoted tip
drops it, and either reads right.

**Removed with it (step 1):** the hub choice `[Get me a pass for the IT cupboard.]`, the knot `cupboard_pass` and
its line "On it. Keep reading; I'll buzz you.", and the `sc3_hax_cupboard_asked` VAR if nothing else reads it.

### A3. The door barks (steps 2 and 3)

All four fire on `global_variable_changed:sc3_cupboard_tried`, `onceOnly: true`, with the event's own
`value === true`. The HaX variants are `sendTimedMessage` on `sc3_hax` (a text, so a colon is fine); the asker barks
are `bark` on the asker's own NPC.

**HaX, variant A: an offer is on the table.** `sc3_hax.eventMappings`, `sendTimedMessage.delay` 5000.
Condition: `value === true && (globalVars.se_intel_sc3_manager_desk || globalVars.se_intel_sc3_developer_desk) && !globalVars.deduction_closed`

> I've asked IT for a pass. Two minutes. Or take an offer, but check their story: whoever minds the post knows who's been in.

(24) Names no member and no job. "Two minutes" matches `delayMs` 120000 from the door (the text lands 5 s in). "Take
an offer" reads true for one offer or two.

**HaX, variant B: no offer yet.** Same event and delay.
Condition: `value === true && !globalVars.se_intel_sc3_manager_desk && !globalVars.se_intel_sc3_developer_desk && !globalVars.deduction_closed`

> I've asked IT for a pass. Two minutes, give or take.

(10) Mentions no offer, because none exists yet.

**Wren Halloway's door bark.** `sc3_manager.eventMappings`, `bark`, `barkDelay` 1500.
Condition: `value === true && globalVars.se_intel_sc3_manager_desk === true && !globalVars.deduction_favour_sc3_manager && !globalVars.deduction_closed`

> Locked out? My spare keycard's in lost property. Locker room, code 4417. Bring it back and you can keep a guest card.

(22)

**Dario Pike's door bark.** `sc3_developer.eventMappings`, `bark`, `barkDelay` 3000.
Condition: `value === true && globalVars.se_intel_sc3_developer_desk === true && !globalVars.deduction_favour_sc3_developer && !globalVars.deduction_closed`

> Locked out? My charger's in locker 3. Locker room, code 4417. Bring it back and I'll let you in.

(19)

**Template (P-e).** "Locked out? My `<item>`'s in `<place>`. Locker room, code 4417. Bring it back and `<reward>`."
Tokens: Halloway `spare keycard` / `lost property` / `you can keep a guest card`; Pike `charger` / `locker 3` /
`I'll let you in`. Nothing else differs. The reward tokens are the asks' own (`ask_favour` in both inks: "you can
keep a guest card for the day", "I'll open the IT cupboard for you"). Add both to the parity probe.

### A4. `[What was it you needed?]` (step 2). Both askers' `hub.topics`

Replaces `[What's the locker-room code again?]` and the knot `code_again` in both inks. Same template as the barks,
so it reads right whether the player heard the bark or the ask.

`ink/sc3_manager.ink`, speaker Wren Halloway:

```ink
+ {sc3_manager_asked} [What was it you needed?] -> code_again

=== code_again ===
{ sc3_manager_asked:
    Wren Halloway: My spare keycard. It's in lost property, locker room, code 4417. Bring it back and you can keep a guest card.
}
-> hub.topics
```
(21)

`ink/sc3_developer.ink`, speaker Dario Pike:

```ink
+ {sc3_developer_asked} [What was it you needed?] -> code_again

=== code_again ===
{ sc3_developer_asked:
    Dario Pike: My charger. It's in locker 3, locker room, code 4417. Bring it back and I'll let you in.
}
-> hub.topics
```
(18) Choice (5). The code stays inside the `{ *_asked: }` block, as today. The knot name can stay `code_again`.

Suggestion, not in the plan: after the favour the question reads oddly ("What was it you needed?" once it is
handed over). R3-SC3 may add `and not deduction_favour_sc3_<role>` to both choice conditions; it keeps parity if
both get it.

### A5. Wren's week and her login (step 3, m2-1). `ink/sc3_manager.ink`, knot `ask_own`

Speaker Wren Halloway. Choice `[How's the café plan going?]` unchanged. No condition, no tags. Append after the two
shipped lines:

```ink
=== ask_own ===
Wren Halloway: A café downstairs. Proper coffee, a long counter, and nobody allowed on a video call at it.
Wren Halloway: The landlord says the lease is the hard part. I say it's the milk frother.
Wren Halloway: I spent Monday and Tuesday at the landlord's, signing my life away. Wasn't back in till Thursday.
Wren Halloway: My login stays open on the front desk PC while I'm out. It always does, and I keep meaning to fix that.
-> hub.topics
```
(17, 22) Four lines in a row, each a new fact. The claim matches Osei's answer ("away until Thursday") and the
parcel book (Wren's Thursday stationery). The login line names an account, not a person, and says nothing about who
sat at that PC.

### A6. Pike's week (step 3, parity). `ink/sc3_developer.ink`, knot `ask_own`

Speaker Dario Pike. Choice `[What are you building?]` unchanged. No condition, no tags. Append after the two
shipped lines:

```ink
Dario Pike: Not that I've touched it this week. Desk 7 every day, headphones on, client crunch.
```
(15) It follows his weekend-game lines, so "it" is the game. True and neutral: the floor plan already puts him at
desk 7. The plan's draft was "This week? Desk 7, every day, headphones on. Crunch."; this says the same and flows
from the topic.

### A7. Osei's question and answer (step 3, B1, m2-1, m7). `ink/sc3_bookkeeper.ink`

Speaker Mabel Osei. New synced VARs (m2-4): `VAR sc3_cupboard_tried = false`, `VAR sc3_osei_week_told = false`, each
under a `// Synced scenario global.` comment.

Choice, in `hub.topics` beside `ask_shelf`:

```ink
+ {sc3_cupboard_tried and not sc3_osei_week_told and not deduction_closed} [Who's been in this week?] -> ask_week
```
(5)

Knot:

```ink
=== ask_week ===
~ sc3_osei_week_told = true
Mabel Osei: Not Wren, for a start. She was at the landlord's Monday and Tuesday, sorting the café lease, and away until Thursday. #set_global:sc3_osei_week_told:true #grant_fact:sc3_manager_parcel
Mabel Osei: Everyone else, the usual comings and goings. I don't keep a register, just the parcel book, and everything goes in that.
-> hub.topics
```
(21, 21) The grant sits on the Wren line, and one more line follows it before the hub (the case sheets' rule for a
granted line). An alibi for Wren alone: it names nobody else, places nobody anywhere, and says nothing about which
packet came, when, or where Osei sat. "Away until Thursday" per review round 3. The second line points at the book
the player already knows about, in her own dry voice.

### A8. Osei's trimmed parcel line (m2-1). `ink/sc3_bookkeeper.ink`, knot `ask_shelf`, line 3

Speaker Mabel Osei. No condition, no tags. "When reception's empty I sign parcels in myself. It all goes in the book."
becomes:

```ink
Mabel Osei: I sign the parcels in. It all goes in the book.
```
(11) The plan's trim is "I sign the parcels in myself." I dropped "myself" as well: next to Wren's "away Monday
and Tuesday", "myself" invites "instead of reception", which is the reading m2-1 removes. The line still answers
HaX's riddle ("whoever minds the post"). If R3-R prefers the plan's words, "I sign the parcels in myself. It all
goes in the book." (13) also passes the elimination test below.

### A9. The hand-over confirm's first line (R3-3.3a, step 4). Both inks, knot `hand_over`, first line

Speaker Narrator. No tags. The second confirm line is unchanged.

```ink
Narrator: You take it out. Have you checked Wren Halloway?
```
(9) in `sc3_manager.ink`, and

```ink
Narrator: You take it out. Have you checked Dario Pike?
```
(9) in `sc3_developer.ink`. Name token only.

In `sc3_manager.ink` only (1.3, m2-2), the capture goes at the top of `hand_over`, before these lines and before the
choices: `~ sc3_manager_checked_at_favour = se_intel_sc3_manager_parcel` with its `#set_global` tag on the first
Narrator line. Ink cannot print the value in a tag, so R3-SC3 picks the shape (for example a two-branch
`{ se_intel_sc3_manager_parcel: ... #set_global:sc3_manager_checked_at_favour:true - else: ... :false }` around the
first line, with the line text identical in both branches).

### A10. Wren's three debrief notes (1.3). `scenario.json.erb`, `social.deduction.debrief.notes`, suspect `sc3_manager`

Replace today's one note ("Wren Halloway asked a favour too. It would have cost nothing: she was clear.").
Debrief text, not voiced.

| Condition | Text |
|---|---|
| `globalVars.deduction_favour_sc3_manager && globalVars.sc3_manager_checked_at_favour` | You checked Wren Halloway before you helped her. That's how a favour is safe. (14) |
| `globalVars.deduction_favour_sc3_manager && !globalVars.sc3_manager_checked_at_favour` | You helped Wren Halloway before checking her. This time it was only a keycard. (14) |
| `globalVars.sc3_manager_asked && !globalVars.deduction_favour_sc3_manager` | Wren Halloway asked a favour too. She was clear: one question to Mabel would have told you so. (17) |

The plan's text, unchanged.

### A11. The near miss, optional (1.3, Low). Same `notes` array, suspect `sc3_developer`

Condition `globalVars.sc3_has_charger_box && !globalVars.deduction_favour_sc3_developer`. Place it straight after
Pike's "asked you a favour too" note, so it reads as that note's last beat:

> And the parcel was in your bag the whole time.

(10) Suggestion for R3-SC3: that earlier note says "Fetching it would have cost you two pages"; for the player this
note is for, who did fetch it, "Handing it over would have cost you two pages of the parcel book, and the drop would
have walked out with him." is the accurate wording.

### A12. The board strings (step 5, R3-3.3b). `scenario.json.erb`, `social.deduction`

**`strings.notesHow`** (DL43, m2-8):

> Once you've seen who signed for the parcel, make the call on HaX's laptop. He won't act on a name without it.

(22) Not "come back here": the board also opens from HaX's phone (`sc3_hax.ink` knot `board`, `#trigger_minigame:case-file|mode=deduction`),
so by the plan's own rule (m2-8) the line names the laptop (`closeRoute` already says where it is). It shows after "Your marks are notes, not calls."
(`notesLine`) and reads true on both stations, before and after the record is seen.

**`closeRoute`** gains the same clause:

> How this case closes: the final call on HaX's laptop in the meeting pod, once you've seen who signed for the parcel. Mark every member first; anyone you mark Not an agent is cleared.

**`strings.stakesHidden`** (the plan's text):

> The stakes are not known. HaX will tell you what each name meant once the call is made.

### A13. The record texts (step 3 m3, 1.3). `scenario.json.erb`, deduction facts

- `sc3_manager_parcel.text` (source-neutral, m3): "Wren Halloway never signed for the drop parcel." Label unchanged
  ("Halloway: never signed for it").
- `sc3_developer_parcel.label`: "Pike: signed for Tuesday's 'shelf_life' packet, off the shelf (a small box)". Text
  and `place` unchanged. Subject to the plan's leak check.

---

## R3-SC1 (`scenarios/showcase_deduction_board/**`)

### B1. Dace's hub (R3-1.3). `ink/sc1_inspector.ink`, `hub.topics`

Speaker Inspector Dace (phone, no prefix). The topics become, in this order:

```ink
= topics
+ {not deduction_closed} [What's the study code again?] -> code
+ {not deduction_closed} [Show me the case file.] -> board
+ {not deduction_closed} [Any advice?] -> advice
+ {sc1_study_seen and not deduction_closed} [I've been in the study.] -> study
+ {not sc1_inspector_here and not deduction_closed} [I'm ready for you. Come now.] -> come_now
+ [Talk later.] -> bye
```
Choices (5, 2). `[Let me read you my board.]` and `[Who can I settle yet?]` go.

**`board`**, one line, same tag as today:

```ink
=== board ===
There it is. Mark what you're sure of. #trigger_minigame:case-file\|mode=deduction
-> hub.topics
```
(8) "Right. Keep going." goes.

**`advice`** (replaces `nudge` and its whole `:66-85` block), said the same way in every state:

```ink
=== advice ===
You won't find every clue in this house written down.
Your case file says how many of each there are. Read that as closely as the profile.
-> hub.topics
```
(10, 17) A pointer, not the rule (m2-9): it never says "whoever's left is your answer", so the count stays the
player's. Why not the plan's "Read what each profile says about how many": SC1's Poisoner profile says nothing about
how many ("Was not seen elsewhere at nine, had the study code, and either inherits ... or gains ..."); the numbers
live in the case file's counts, which the grid heads "How many of each". If R3-R wants the plan's words kept, they
are 8 words and pass the cap.

Delete with the block (m2-7): the four `deduction_decidable_*` VARs (`:14-17`) and the four globals in
`scenario.json.erb`.

### B2. The nameless summary line (R3-1.2). Board string `nudgeSummary`

SC1 sets `"nudge": "summary"` and keeps R3-E1's default: "You could settle `<n>` more of them now." No override.
Guards (R3-E1, m1): `n` counts decidable suspects that are **unmarked**; the line is hidden when `n` is 0 and while
fewer than two cards hold any found clue; no per-card lines, no `guessLine`, no toast, no `deduction_decidable_*`
writes. The line names nobody. The grid's heading also keeps its default, "How many of each" (`countsHeadingGrid`).

---

## R3-SC6 (`scenarios/showcase_deduction_channels/**`)

### C1. The noticeboard (R3-6.1). `sc6_noticeboard.triggerOnInteract`, split by condition (m5)

**Unposted**, condition `!globalVars.sc6_test_note_sent`: one `confirm_action`.

- `text`: "Post this to design-team?\n\nThis week's brand-pack email was our quarterly phishing-awareness test. Nobody is
  in trouble, and nothing was collected but device and enrolment. The pack is real and stays on the intranet; the
  email just came from the test sender."
  The notice itself is today's message, unchanged; only the first line is new. If the confirm box does not render
  `\n\n`, use "Post this to design-team? " and the notice in quotes.
- `confirmLabel`: "Post to the team"
- `cancelLabel`: "Not yet"
- `onConfirm`: the `set_global` (`sc6_test_note_sent` true) and today's panel (title "Posted to design-team", same
  message).

**Posted**, condition `globalVars.sc6_test_note_sent`: today's panel only, never the confirm again.

Whitlock's bark is dropped (m5); no replacement line.

### C2. The concern form's fact chips (R3-6.2 items 1, 2, 4). `sc6_concern_terminal.minigameData.config.factChips`

Chips are worded as the record seen. Ids, `kind` and order unchanged. UI text, not voiced.

| id | `showIf` | `label` | `feedback` |
|---|---|---|---|
| `designer_sent` | `se_intel_sc6_designer_sent` | Gateway log: Callum's account sent design files to personal webmail | none |
| `lead_client` | `se_intel_sc6_lead_sent` | Gateway log: Fern's account sent design files to the client's review address | True, and it's the job: client files go to the client. |
| `phones_unenrolled` | `se_intel_sc6_intern_device` | Device check: Callum's and Joss's personal phones are not enrolled | none |
| `admin_nothing` | `se_intel_sc6_admin_sent` | Gateway log: Ollie's account sent nothing outside | True, and a clean log gives HR nothing to act on. |

(Labels 10, 12, 10, 7 words.) The plan's `admin_nothing` feedback was "True, and there's nothing in it for HR."; mine
says why. Either works. No `required`. `factsNone` keeps R3-E2's default ("Nothing to report yet. What you find in
the records shows up here."); SC6 needs no override.

### C3. The two conclusion chips (R3-6.2 item 5). `config.conclusionChips`, with `requireNoConclusion: true`

| id | `showIf` | `label` | `feedback` (shown in place of `mustRemoveConclusion` while picked) |
|---|---|---|---|
| `designer_leaked` | `se_intel_sc6_designer_sent` | Callum leaked the design files | That's HR's call, made with you at interview. Send what the log shows. |
| `pack_risk` | `se_intel_sc6_designer_device` | Anyone who opened the pack is a risk | A click in an awareness test is never a finding. You signed that. |

The ids are mine; R3-SC6 may rename them. Either way, declare `sc6_concern_picked_designer_leaked` and
`sc6_concern_picked_pack_risk` (false) in `globalVariables` (n3-3: the station writes one `picked_<id>` global per
picked chip). "Files", not "file": the gateway log and the fact text say "design files". The second chip names
nobody, as m2-5 asks, and its line echoes HaX's "A click is never a disciplinary finding."

### C4. The close confirm (R3-6.3 a). `triggers[]` `t_sc6_review_done`, its one `confirm_action`

- `text`: unchanged ("Send the review to HR? Anyone marked 'Referred' without a referral is recorded as no further
  action.")
- `confirmLabel`: "Send it" (was "Send to HR")
- `cancelLabel`: "Not yet" (unchanged)
- `onConfirm`: unchanged (`verdict_close`; DL12 holds).

### C5. The review form's labels (R3-6.4). `sc6_review_pc.minigameData`

| Key | Text |
|---|---|
| `refLabel` | Ref |
| `managerLabel` | Insider-risk lead |
| `submitLabel` | Send to HR |
| `submittedLabel` | Review recorded |

`formTitle`, `headerRef` and `claimsManager` stay as they are. "Review recorded", not "Sent": the badge shows on
submit, before the confirm is answered.

### C6. The thin-report debrief note (R3-6.2 item 6, m2-6). `social.deduction.debrief.notes`, suspect `sc6_designer`

Condition: `globalVars.sc6_concern_done && !globalVars.sc6_concern_picked_designer_sent && !globalVars.sc6_concern_picked_phones_unenrolled`

> Your report gave HR nothing to act on. The facts that mattered were in the gateway log and the device check.

(21) The plan's draft was "Your report to HR held nothing they could act on. The gateway log and the device check
were the concern."; this says the same plainly. The `sc6_concern_done` guard keeps it away from the player who
never filed (today's "never sent HR the facts" note covers them).

### C7. `closeRoute` (R3-6.3 d). `social.deduction.closeRoute`

> How this case closes, in order: 1. Send HR the facts. 2. Refer anyone through HaX. 3. Call the rest on the review form and send it.

Optional, for R3-SC6: `closeHint` today says "Send the review to HR from the review form's confirm"; with the confirm
now on the submit click, "Every member has a call. Send the review from the review form, or from the HR outbox if
you said Not yet." reads true.

---

## Self-checks

**B1 (no member at the front desk PC on Monday or Tuesday).** Every new or changed line, read for a place and a day:
Wren is away Monday to Wednesday (A5, A7); her login line names an account and no sitter (A5); Pike is at desk 7
(A6, his own claim, already on the floor plan); Osei places nobody and says nothing of where she sat (A7, A8); HaX's
barks place nobody (A3). No line puts anyone in the reception chair or at the front desk PC on any day. Pass.

**m2-1 elimination test (no set of new lines narrows the login's Monday user to one member).** Taking every new line
at face value: Wren is out (away). Pike says desk 7, but that is his own claim and desk 7 sits beside the post shelf.
Osei and Lunt are placed nowhere on Monday. "Reception sat empty" is said nowhere (cut from Osei's answer, HaX's bark
and `ask_shelf`), and A8 also drops "myself", so nothing says Osei stood in for reception. At least three members,
plus anyone passing, stay possible. Pass. (With the plan's "myself" kept, Osei, Lunt and Pike still remain; still
a pass, but a weaker one.)

**m2-8 (HaX's bark names no member and no job).** Variant A says "whoever minds the post", the riddle, and never
"the person who signs parcels in". Variant B mentions no offer and no person. Pass.

**P-e (the bark pair and the two answers differ only by tokens).** A3's barks and A4's answers are one template each,
with `<item>`, `<place>`, `<reward>` the only differences; A9's confirm lines differ only by the name. Pass.

**No answer named early.** Osei's answer clears Wren only after the door, as designed (Q1 a). The SC6 leak chip names
Callum only after the gateway log shows his account's send, and its feedback neither confirms nor denies. Dace's
advice points at the counts, not the result. `notesHow` names the record, not a member.

## Line counts

| Packet | New or changed lines | What |
|---|---|---|
| R3-SC3 | 26 | HaX opening 1, start tip 2, HaX door barks 2, asker door barks 2, `[What was it you needed?]` 2 choices + 2 answers, Wren week + login 2, Pike week 1, Osei choice 1 + answer 2, Osei trim 1, confirm first lines 2, Wren debrief notes 3, near-miss note 1, `notesHow` 1, `closeRoute` 1, `stakesHidden` 1 (fact text and label, A13, are the plan's own and not counted) |
| R3-SC1 | 5 | choices 2, `board` 1, `advice` 2 (`nudgeSummary` and the grid heading use R3-E1's defaults) |
| R3-SC6 | 22 | notice confirm text 1 + labels 2, fact chips 4 + feedback 2, conclusion chips 2 + feedback 2, close confirm label 1, form labels 4, debrief note 1, `closeRoute` 1 |
