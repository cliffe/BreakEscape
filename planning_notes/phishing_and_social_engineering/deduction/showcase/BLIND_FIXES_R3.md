# Showcase blind replay 2 fixes: SC1, SC3, SC6 (rev 1)

Design pass, 3 December 2026. This pass plans the fixes and builds nothing. `BLIND_FIXES.md` rev 2.2 is closed; this
file replaces it for the next round. Sources: the second blind replays (`/data/tmp/scratch/ded-bl2/sc1.jsonl`,
`sc1b.jsonl`, `sc3.jsonl`, `sc6.jsonl`; "seq" below is the log's `seq`), the blind player's report, the three
scenarios, the case sheets and the engine at branch head `75ed20f14`. Packets re-read every line they edit; line
numbers drift.

**The goal.** A fun, engaging game. The player should feel smart, tempted and in control, and no showcase should
feel like a test rig. All three runs scored 100, so nothing here is about solvability. It is about the moments
in between: where the game does the thinking for the player, where a choice is missing, and where the UI gets in
the way.

**Severity.** **High**: the showcase's feature or "aha" does not land, or the game does the player's deduction for
them. **Medium**: the player is slowed, confused or nagged, or a moment feels mechanical. **Low**: polish.

**Kinds.** *Design*: changes what the player is asked to do. *Data*: scenario JSON, ink or case sheet only.
*Engine*: JS or Ruby. Every engine change is opt-in by a new field, or sits on a deduction-only path (the board,
the deduction strings, the coverage form's labels). A scenario without `social.deduction` sees no change.

**Easy to flip.** Every fix names its switch: one field, one number, one ink choice or one mapping. Undoing a fix
means removing that switch, never rewriting around it.

**Out of scope (other agents).** SC1's `mission_failed` set after a solve; SC3's duplicate "Cup of coffee" in every
room; SC6's Callum still listed after referral. Harness-only artefacts are not player issues: the SC6 mail "Send"
click at seq 142 hit the inbox row because `clickText("Send")` matched "Simulation sender ready".

**Keep (the best moments; no fix may weaken them).** SC1: "A door code records a credential, not a person." SC3:
the favour item was the drop parcel itself. SC6: signing the rules of engagement, and "A click is never a finding".

---

## 0. Summary, ranked by player impact

| Rank | ID | Showcase | Problem in one line | Kind | Sev |
|---|---|---|---|---|---|
| 1 | R3-3.1 | SC3 | The favour never tempts: the free IT pass opens the same cupboard and arrives before the player needs it | Design + data + ink | High |
| 2 | R3-1.1 | SC1 | The clue-counts panel does the count for the player ("Still hidden here: 1 clue, Rufus Thorne's. Not yet found: 1 in the study corridor") | Engine (opt-in) + data | High |
| 3 | R3-1.2 | SC1 | Per-card nudges say which card is ready ("enough to decide about Dr Edwin Lark" after one clue; "Check how many there are" under Thorne) | Engine (opt-in) + data | High |
| 4 | R3-3.2 | SC3 | The favour's cost is told, not felt: a careful player meets it only in the debrief | Design + data + ink | High |
| 5 | R3-6.1 | SC6 | "Tell the team it was a test" completes on reading the noticeboard | Data + ink | Medium |
| 6 | R3-6.2 | SC6 | The concern form is a checklist: every chip is true and picking all four is praised | Data + ink | Medium |
| 7 | R3-6.3 | SC6 | The close takes four stations and the confirm hides behind the form | Engine (opt-in) + data | Medium |
| 8 | R3-3.3 | SC3 | The favour warning is said three times, and the board's "The stakes are not known" contradicts HaX | Data + ink | Medium |
| 9 | R3-1.3 | SC1 | Dace's phone hub: "Who can I settle yet?" is a state readout, "Let me read you my board" is a dead line | Ink | Medium |
| 10 | R3-1.4 | SC1 | "Check your mark against the profiles" sits beside the Cleared/Poisoner radios like a nag | Engine | Low |
| 11 | R3-1.5 | SC1 | The case file on the dining table needed five clicks | Data (position) | Low |
| 12 | R3-6.4 | SC6 | The review form still reads as an insurance form ("Claims Manager", "SUBMIT RECOMMENDATION") | Engine (opt-in) + data | Low |

---

## 1. SC3 "Hot Desk" (`showcase_deduction_favours`): make the favour a real temptation

### 1.0 What the replay showed

| seq | Time | What happened |
|---|---|---|
| 3-13 | 0 s | HaX's opening says "Don't do favours for anyone you haven't cleared" and, on the next line, what a favour for the Collector costs. The start tip offers the pass and the favour side by side |
| 84-95 | about 120 s | Both askers make their offers during ordinary small talk. Lunt refuses the scanner, as designed |
| 100 | 196 s | The player asks HaX for the pass |
| 154-191 | 265-298 s | Locker room: they pick up **both** favour items (the charger box and the spare keycard) |
| 199 | 312 s | The cupboard opens at once: the pass had arrived about 286 s (asked at 196 s, plus 90 s) |
| 226-257 | 350-371 s | Master key, drawer, parcel book: every cell is earned. Neither item is ever handed over |
| 281 | 408 s | The debrief tells them Pike's box was the drop parcel. Their best moment, and they learned it from the debrief |

The player did not resist the temptation. There was nothing to resist: the pass had already come by the time
they reached the door.

### 1.1 Diagnosis (why the favour cannot tempt)

1. **The rule can't be kept and still used.** HaX says to help only people you have cleared, but neither asker can
   be cleared before the cupboard: both stand at 2 of 3 until the parcel book (`SC3_CASE_SHEET.md`, DL8 table). The
   only way to follow the rule is to ignore favours, so a careful player is never in a position where a favour is
   the smart move.
2. **Ignoring favours is free.** The pass timer starts at a phone choice (`scenario.json.erb:293-325`,
   `startOnGlobal: "sc3_hax_cupboard_asked"`, 90 s), and the wait overlaps the reading, so the pass is in the kit
   before the player reaches the door.
3. **The offers come at the wrong time.** Both asks sit in small talk (`sc3_manager.ink:26`, and the same in Pike's
   ink), long before the player wants the cupboard. At the locked door, the moment of wanting, nobody offers anything.
4. **The near miss is invisible.** The player carried the drop parcel and never found out during play. The charger
   box says "A small charger box, taped shut." (`:766`) and the forum post says "Small box." (seq 115), but nothing
   connects the two until the debrief.

### 1.2 The redesign: three lanes at the locked door (R3-3.1, High)

At the IT cupboard door, every player gets the same three-way choice, when they want in:

| Lane | What the player does | Time | Risk | How it should feel |
|---|---|---|---|---|
| **Check, then help** | Ask Mabel Osei about Wren's week; she clears Wren; fetch Wren's keycard; hand it over | about 60-90 s | none | **Smart.** The player made a favour safe by checking, which is the lesson |
| **Wait** | Wait for HaX's pass | 120 s from the door | none | Patient, a little itchy. Both askers offer again while the player waits |
| **Gamble** | Do whichever favour is nearer without checking | about 45 s | 1 in 2 that the favour backfires | Quick and tempting. If it backfires, it hurts in play (1.3) |

The lesson changes from "never do favours" to "a favour is safe once you have checked the person", and that is
something the player can do. All three lanes reach the cupboard, so no lane is a dead end.

**Step 1: the pass starts at the door (data; switch: the timer's `startOnGlobal` and `delayMs`).**
- A new declared global `sc3_cupboard_tried`. It is set by an `eventMappings` entry (on HaX, who is always loaded)
  on `door_unlock_attempt` for `sc3_it_cupboard` while it is locked (seq 199 shows that event fires). The packet
  checks the event's exact name and payload and writes the condition against them.
- `sc3_it_pass_timer` and `sc3_it_pass_notice`: `startOnGlobal` becomes `sc3_cupboard_tried`; `delayMs` becomes
  120000 and 120500. The give-item shape is unchanged, so the RFID check stays on the server (declared grant, as rev 2).
  To tune it, change the one number: 90 s if blind check 3 finds the wait dull, 150 s if nobody takes a favour.
- HaX's hub choice `[Get me a pass for the IT cupboard.]` (`sc3_hax.ink:32`) and its knot (`:43-47`) go. In their
  place, a bark on `sc3_cupboard_tried`: "Staff only? I've asked building IT for a day pass. They're slow: give it
  two minutes. Or one of the members has a way in." (opus55 may polish; keep "two minutes" true to `delayMs`.)
  The start tip (`:37-41`) stops mentioning the pass: "The floor plan on the wall first, then the members' PC. The
  key to the parcel book is behind the IT cupboard door."
- The three `sc3_it_pass_sent` barks (`:495-525`) stay as they are.

**Step 2: the askers offer at the door, the same way (data + ink; switch: two mappings).**
- Halloway and Pike each get one `eventMappings` bark on `global_variable_changed:sc3_cupboard_tried`, `onceOnly`,
  condition `value === true && !globalVars.deduction_favour_sc3_<role> && !globalVars.deduction_closed`. Same
  shape, same delays (1500 and 3000 ms in surname order), no grant. Halloway: "Locked out? Bring my spare keycard
  back from lost property and the guest card's yours." Pike: "Cupboard? Grab my charger from locker 3 and I'll let
  you in." Each also sets `sc3_<role>_asked` (both declared, as now), so the hand-over choice is open even to a
  player who never asked them about it in conversation.
- A second, identical pair of barks on `sc3_it_pass_timer`'s halfway point is optional (a third timer at 60 s,
  `set_global sc3_pass_waiting`): "Offer stands." / "Still waiting on IT? Your call." Only if blind check 3 shows
  players drifting off during the wait.
- **Parity (P-e and the rev 2.1 audit stay).** The two barks are word-for-word the same shape. Each names only the
  asker's own item, which the asks already name in shipped ink. The rule that every client-served line must be
  identical apart from role and item tokens still holds; the packet adds both mappings to the parity probe.

**Step 3: a way to clear Wren before the cupboard (data + ink; switch: one Osei choice and one route).**
- Mabel Osei gets one conditioned choice in `sc3_bookkeeper.ink` (beside `ask_shelf`, `:14-22`):
  `{se_intel_sc3_manager_handle and not deduction_closed} [The front desk login posted on the forum on Monday. Was Wren in?]`.
  She answers (opus55 to write; content fixed here): Wren was at the landlord's on Monday and Tuesday about the
  café lease. Mabel covered reception and signed in whatever came. Wren didn't touch the parcel book until
  Thursday's stationery. "Her login sits on that front desk PC. Anyone in the chair is 'Wren' as far as the forum knows."
- The line grants `sc3_manager_parcel` ("Halloway: never signed for it") by a second route with `place` "Mabel
  Osei". The `routes` array at `scenario.json.erb:1027-1040` gains it; nothing else changes. It pays off Wren's own
  small talk about the café and the lease (seq 89), so it is a clue the player can follow up, not one dropped from nowhere.
- **No red herring.** The line is true, agrees with the parcel book (`:627`, "Thu: stationery ... Sgd. W.
  Halloway") and points at nobody. It says the same thing as the debrief's closing line about shared logins
  ("names an account, not a person"), a sister to SC1's best moment.
- **DL8.** The choice is conditioned on `se_intel_sc3_manager_handle`, so DL8's `freely_given` does not count it
  as an opening route. The opening table is unchanged (Lunt clear, Osei clear by count, Halloway and Pike open).
  What changes, on purpose, is the table **at the door**: Halloway becomes clearable before the cupboard. Pike
  stays 2 of 3 until the parcel book or the scanner. The packet runs `--strict-social --no-graph` and pastes both tables.
- **Tamper interplay.** Pike's backfire tampers the first unheld parcel cell. If Osei has given Halloway's cell, the
  tamper falls on Osei's or Lunt's, so the scanner recovery still matters. `showcase-favours-backfire` gains a
  variant with Osei asked first.

**Step 4: the hand-over confirm stays the moment of choice (ink; no change in shape).** The confirm
(`sc3_manager.ink:65`, the same in Pike's) keeps "Hand it over and you'll see everything about <Name>. If <Name> is
the Collector, this helps the drop." It is the one place the risk is spoken at the point of choice, which is not
the same as repeating the warning (3.3).

### 1.3 The cost, felt in play (R3-3.2, High)

**For the gambler (already built, kept).** If Pike's favour backfires: two torn pages, Pike says goodbye and walks
out, HaX's bark, and getting the pages back through Lunt's pedestal key (rev 2.2 §2.1 step 3). No change.

**For the careful player: the near miss, in play (data; switch: one label).** The player who waited, or who
helped Wren, is often carrying Pike's charger box (the blind player was). When the parcel book is read, the board
should let them see what they were carrying:
- Pike's parcel cell label (`scenario.json.erb:1052`) becomes "Pike: took Tuesday's 'shelf_life' packet off the
  shelf (a small box)". The cell text and `place` stay the same.
- The charger box keeps its observation "A small charger box, taped shut." (`:766`). The forum's "Small box."
  stays. The player puts the three together: "the thing in my bag is the drop parcel, and I nearly gave it back to
  him." That is the best moment from the replay, now earned during play.
- **Leak check (the packet must prove it).** Cell labels are withheld until earned (`withhold_case_ties!`,
  `deduction_case.rb:228-242`). The packet greps the bootstrap JSON and the `/container` replies before the drawer
  is opened for "small box" and `shelf_life` against `sc3_developer`. If the label ships early, this item is
  dropped (the debrief's dodged-bullet note stays) and the packet reports it. Do not move it to client data.
- **Optional, Low (switch: one debrief note).** A note on `sc3_developer` for a player still holding the box at the
  close: condition `globalVars.sc3_has_charger_box && !globalVars.deduction_favour_sc3_developer`, text "And
  the parcel was in your bag the whole time." `sc3_has_charger_box` is already declared (`:192`) and set on pickup
  (`:769`).

**For the Wren helper (no change).** Her favour is safe once she is checked. The debrief note (`:1483-1484`) is
reworded to fit the new lane: "Wren Halloway asked a favour too, and you checked her first. That's how a favour is
safe." It gets a second condition variant for a player who helped her **without** checking her (Osei's route not
taken and the book not read before the hand-over): "You helped Wren before checking her. This time it was only a
keycard." The packet uses `se_intel_sc3_manager_parcel` at hand-over time to tell them apart. If no such snapshot
global exists, it adds a declared `sc3_manager_checked_at_favour` set in `favour_done` from the ink's own VAR.

### 1.4 The other SC3 findings

| ID | Player-facing problem | Kind | Fix (switch) | Files | Model | Proof |
|---|---|---|---|---|---|---|
| R3-3.3a | "Don't do favours for anyone you haven't cleared" is said three times: the brief (`scenario.json.erb:3`), HaX's opening (`sc3_hax.ink:19-20`) and the board (`:1459`) | Data + ink | Say it **once**, in HaX's opening, as one line: "People here will ask you for little favours. Help the ones you've checked." The cost sentence (`:20`) goes, because the confirm and the backfire carry it now. The brief's favour sentence goes. The board line (next row) loses its favour clause | `scenario.json.erb` (`scenario_brief`), `sc3_hax.ink` | Haiku (cuts), opus55 (the one line) | Grep the shipped text: the word "favour" appears once in the briefing paths and in the confirms only. Bridge `showcase-favours` asserts the opening text |
| R3-3.3b | The board says "The stakes are not known", then "One thing he did say: a favour ... costs you evidence", which reads as a contradiction | Data | `strings.stakesHidden` (`:1459`) becomes "The stakes are not known. HaX will tell you what each name meant once the call is made." DL9 keeps its required opening (`deduction.rb:2737`). `disclosure` stays `hidden` (SC3 is the coverage row for `hidden` and `twistNote`) | `scenario.json.erb` | Haiku | Validator `--strict-social --no-graph`: DL9 clean |
| R3-3.4 | The van bark ("Van's due at the gate soon") fires at 180 s from load, before the player has done much, so it sounds like noise | Data | Anchor `sc3_van_timer` to `sc3_cupboard_tried` with `delayMs` 240000. Lunt's departure then becomes a real clock for the gambler's recovery route, and means nothing to a careful player (switch: the timer's `startOnGlobal`) | `scenario.json.erb:327-336` | Sonnet (with 1.2) | `showcase-favours-lost` re-timed; the careful bridge asserts the bark comes after the door |

**What stays true.** S4 (a favour always pays; `onBackfire` only for a guilty asker), P-e (same-shape asks,
confirms and barks), P-k (tamper and scanner recovery), the rev 2.1 audit (no guilt-specific string in a client
file), DL8's opening table and the 25-step cap. Careful critical path by the every-confirm rule: about 15, the
same as rev 2.2 (the pass ask goes, Osei's question is optional). The packet recounts in the case sheet.

**Bridge jobs (SC3).** `bridge-sc3-favours` (careful): try the door, assert both door barks and HaX's pass bark,
wait 120 s in real time, assert the pass. New `bridge-sc3-favours-checked`: try the door, ask Osei, assert
Halloway 3 of 3, fetch and hand over the keycard, assert the cupboard opens and nothing backfires.
`bridge-sc3-favours-backfire`: add the Osei-first variant (the tamper falls on Osei's or Lunt's cell).
`-declined`: assert Pike's earned label carries "(a small box)". `-lost`, `-release`: re-timed. Parity probe:
both door barks are added.

---

## 2. SC1 "The Last Course" (`showcase_deduction_board`): let the player do the count

The counting "aha" is SC1's whole point (SHOWCASE_PLAN §2). In replay 2 the board did the count for the player
twice, and Dace's phone read it out a third time.

| ID | Player-facing problem | Kind | Fix (switch) | Files | Model | Proof |
|---|---|---|---|---|---|---|
| R3-1.1 | **The counts panel solves the case.** At seq 215 it said "Seen elsewhere at nine: 2 in this case. Found: Mira Kestrel, Dr Edwin Lark (all found). Still hidden here: 1 clue, Rufus Thorne's. Not yet found: 1 in the study corridor." That names whose clue is missing and what it must be. It is also a wall of sentences ("very mechanical") | Engine (opt-in) + data | New `social.deduction.countsView: "grid"`. Default (absent) is today's view, so fixtures A-D and eh_lodge are untouched. The grid: heading "How many of each" (overridable `countsHeadingGrid`); per slot, one row per clue value showing its label, `count` pips (filled per found), and the names found. **No "Still hidden here" line, no owner names for unfound clues, no "Not yet found" list** (`deduction-model.js:152-171` is skipped in grid mode). The player sees an empty pip in "In the study corridor" and works out who is missing. Collapsed state: open in SC1, as counting is the lesson. SC1, SC3 and SC6 set the key | `deduction-model.js:136-171`, `deduction-view.js` (counts block), `deduction-strings.js:36-46`, `intel-board-deduction.css`, `scripts/validate_social/deduction.rb` (allow the key), `social-deduction-board-model.test.mjs` | Sonnet | Model test: grid rows for fixture A with and without the key, with no `remainingBySlot` text in grid mode. Bridge `bridge-sc1-board` reads the grid text at the seq-215 state and asserts no suspect name appears beside an unfound value |
| R3-1.2 | **Per-card nudges point at the ready card.** "You have enough to decide about Dr Edwin Lark." appeared after one clue (sc1b seq 13). Thorne's card said "Check how many there are." (seq 215), which points at the count case | Engine (opt-in) + data | New value `nudge: "summary"`. The board shows one line above the suspects, "You could settle <n> of the <total> now.", with no names and no how-line, and no per-card `nudgeLines`. No `ded_nudged:<s>` toast names a suspect in summary mode. `nudge: true` and `false` behave as today. SC1 sets `"nudge": "summary"` (`scenario.json.erb:1182`). **Fallback (data only):** `"nudge": false`. See owner question Q2 | `deduction-model.js:121`, `:211-214`, `:262`, `deduction-view.js:332`, `deduction-strings.js` (new `nudgeSummary`), validator enum, model test | Sonnet | Model test: summary mode yields no per-card lines and the right `n`. Bridge `bridge-sc1-board`: after the photo, the board text contains no "enough to decide about" |
| R3-1.3 | **Dace's hub.** "Who can I settle yet?" reads "Pellow: not yet" ×4 at the start and "settled" ×4 at the end (seq 31, 237): a state readout that tells the player nothing they can use. "[Let me read you my board.]" gets "Go on, open it. I'm listening." and then "Right. Keep going." (`sc1_inspector.ink:49`, `:62`): a dead exchange | Ink | (a) `:49` becomes `[Show me the case file.]` (the phrase SC3's HaX uses), with a one-line answer "There. Mark what you're sure of." and the same `#trigger_minigame` tag. The remote opener is worth keeping, given R3-1.5. (b) `:50` `[Who can I settle yet?]` and the per-name block (`:66-85`) go. In their place, `[Any advice?]`, whose answer is the count line, said the same way in every state: "You won't find every clue in this house written down. Where the profile says how many did something and you've placed the rest, whoever's left is your answer. Count it." (c) Kept: "What's the study code again?", "I'm ready for you. Come now.", "Talk later." (switch: the two choice lines) | `scenarios/showcase_deduction_board/ink/sc1_inspector.ink` and its `.json` | opus55 | Ink compile, dialoguelint, inkcheck, loopcheck. `bridge-sc1-board` asserts the hub has no "settled" line and that `[Show me the case file.]` opens the board |
| R3-1.4 | "Check your mark against the profiles." sits beside the Cleared/Poisoner radios on every marked card (seq 221, four times). It reads like the game doubting the player | Engine | `nudgeMarked` is removed from `nudgeLines` (`deduction-model.js:214`), and per-card nudge lines (true mode, which SC6 uses) render under the card's name, above its clues, not in the marks row (`deduction-view.js:332`). The string stays in `deduction-strings.js` so overrides don't break (switch: one filter) | `deduction-model.js`, `deduction-view.js`, CSS, model test | Sonnet | Model test: a marked, decidable card has no `nudgeMarked` line. SC6 bridge screenshot shows the nudge above the clues |
| R3-1.5 | The case file needed five clicks (sc1b seq 192-213). It sits at (128,128) on the dining table among chairs; clicks at an engine distance of 17.5 (range 32) did nothing until the player walked to the south side | Data (position), engine if needed | Move `sc1_case_file` (`scenario.json.erb:466-468`, `x 4, y 4`) to a clear spot on the table's edge or a sideboard, with no chair hitbox overlapping its click box. If `drainLog()` shows a chair swallowing the click, report the engine cause to the interaction owner rather than patching it here (switch: two numbers) | `scenario.json.erb` | Sonnet | Bridge: `interact sc1_case_file` from the north, east and south approaches opens the board on the first click; render check of the dining room |

**What stays true.** The count line names no guest, room or time (rev 2 §1.2). "A door code records a credential,
not a person" and the keypad's "records codes, not people" text (seq 133) are untouched. SC1's step count
is unchanged: the phone choices are optional.

---

## 3. SC6 "Referral" (`showcase_deduction_channels`): let the player act, then cut the close

| ID | Player-facing problem | Kind | Fix (switch) | Files | Model | Proof |
|---|---|---|---|---|---|---|
| R3-6.1 | **"Tell the team it was a test" completes on reading the noticeboard.** The screen's `triggerOnInteract` sets `sc6_test_note_sent` and shows "Posted to design-team" (`scenario.json.erb:568-592`; seq 329). The player never chose to tell anyone | Data + ink | The interaction becomes a choice. `triggerOnInteract` is a single `confirm_action` (the warned confirm, `apply-actions.js:634-655`). Its text is the draft notice (the current message, unchanged); `confirmLabel` "Post to the team", `cancelLabel` "Not yet"; `onConfirm`: the `set_global` and the "Posted" panel. **The temptation (optional, Medium; switch: one bark and one choice):** Fern Whitlock, annoyed in deadline week, gets one bark on `sc6_pack_visited`: "When you tell them, name who clicked. Let them feel it." Posting stays the only action at the screen, because the rules forbid naming anyone, and the first "Post" is the right call. HaX's "A click is never a finding" pays off when the player turns her down. No mapping grants anything, and the four reaction barks stay | `scenario.json.erb:568-592`, Whitlock's `eventMappings`, `sc6_lead.ink` only if a reply choice is added | Sonnet (data), opus55 (Whitlock's line) | `bridge-sc6`: reading the screen leaves `sc6_test_note_sent` false and the task open; "Post to the team" completes it; "Not yet" leaves it open. DL25 and DL26 stay quiet |
| R3-6.2 | **The concern form is a checklist.** It showed four chips, all true, each already worded as a finding; the player picked all four and was praised ("Good. A report made of facts...", seq 249-263). The player read the chip list as giving the facts away. `conclusionChips` is empty (`:752`), so the form's "add a conclusion" never comes up | Data + ink | (a) Mark the two facts behind the referral `required` (`designer_sent`, `phones_unenrolled`; engine support exists, `concern-form-model.js:54-57`). (b) Add two **tempting conclusion chips** that the opt-in verdict check blocks (`concern-form-minigame.js:215-224`): "Callum leaked the design file" (a verdict, not a fact: HR decides) and "Joss and Callum clicked the test email" (a breach of the signed rules: "A click is never a finding"). Their feedback lines say why, in HR's voice, and the player takes them out and finishes. (c) The two true but irrelevant chips (Fern's contract, Ollie's nothing) get a mild feedback line, "True, but not a concern", if the model has a per-chip note; otherwise they stay as they are. (d) **Packet check:** find where chips are gated on earned facts (the config at `:726-750` has no gate; the form may filter elsewhere). If they are gated, keep the gate but reword each chip as the record the player saw ("Mail gateway log: Callum's account, three messages with design files to a personal webmail address"), so the list matches the evidence rather than a summary of it (switch: the chip arrays) | `scenario.json.erb:712-760`; debrief notes `:1412-1425` (a note for a report that kept a blocked chip is not needed: it cannot be finished) | opus55 (chip and feedback wording), Sonnet (wiring) | `social-concern-form.test.mjs` unchanged; `bridge-sc6`: picking the "clicked" chip blocks Done and shows the rules line; removing it finishes. `bridge-sc6-quick` re-run |
| R3-6.3 | **The close takes too many steps.** Concern form, HaX's referral list, review form, then Send, and the "Send to HR" confirm appeared only after the player closed the form with × (seq 349-357). The double click the player reported is this hidden confirm | Engine (opt-in) + data | Keep the three channels (they are the showcase; see Q3) and cut the steps between them. (a) **Engine, coverage form, opt-in `closeOnSubmit: true`:** submitting closes the form, so the trigger's `confirm_action` shows straight away. (b) **Data:** the review form pre-selects "Referred" for anyone already referred (a `defaultFromGlobal` per section if the form has it; otherwise an engine opt-in `sectionDefaults: { "<id>": { "fromGlobal": "sc6_referred_<id>", "value": "referred" } }`). The player decides only the members still open. (c) `closeRoute` (`:1405`) reads "1. Send HR the facts. 2. Refer anyone through HaX. 3. Call the rest on the review form and send it." Net: one fewer close, one fewer radio per referral, no hunt for the confirm (switch: two form keys) | `coverage-decision-form-minigame.js:199-247`, `coverage-form-keeps-answer.test.mjs`, `scenario.json.erb:770-880`, `:282-300`, `:1405` | Sonnet | Engine tests: form test for `closeOnSubmit` and pre-selection; E11 bridge `bridge-e11-coverage` unchanged (no key). `bridge-sc6`: the confirm shows without a ×; step count recounted in `SC6_CASE_SHEET.md` |
| R3-6.4 | The review form still wears its insurance clothes: the window title "Coverage Recommendation Form", "Policy Ref", "Claims Manager", "[SUBMIT RECOMMENDATION]", "RECOMMENDATION SUBMITTED" (seq 345-349; `coverage-decision-form-minigame.js:52`, `:106-107`, `:147`, `:247`) | Engine (opt-in) + data | Opt-in label keys: `windowTitle` (defaults to `formTitle` when set), `refLabel`, `managerLabel`, `submitLabel`, `submittedLabel`. SC6 sets "Ref", "Insider-risk lead", "Send to HR", "Sent to HR" (switch: the keys; absent means today's text) | form JS and its test; `scenario.json.erb:774-777` | Sonnet (engine), Haiku (data) | Form test for the overrides; the SC6 bridge reads the labels |

**What stays true.** The rules-of-engagement signing (best moment) and HaX's "A click is never a disciplinary
finding" are untouched. The referral list, the outbox fallback and E3/E11 coverage stay. The reveals on
`sc6_review_done` (`:912`, `:1009`) are unchanged.

---

## 4. Packets and order

| Packet | Scope | Model | Depends on | Proof before hand-back |
|---|---|---|---|---|
| **R3-E** engine | R3-1.1 `countsView`, R3-1.2 `nudge: "summary"`, R3-1.4 nudge placement, R3-6.3(a)(b) form opt-ins, R3-6.4 form labels, validator keys | Sonnet | none | `bin/test-js` on `social-deduction-board-model.test.mjs`, `social-deduction-board.test.mjs`, `validator-social-deduction.test.mjs`, `coverage-form-keeps-answer.test.mjs`, `social-concern-form.test.mjs`; fixtures A-D validator output unchanged |
| **R3-D** dialogue | SC3: HaX's opening line, tip and door bark; both door barks; Osei's question and answer; the Halloway note variants. SC1: Dace's hub (R3-1.3). SC6: Whitlock's bark, the concern chips and their feedback | opus55 | none (text only; wiring is in the data packets) | Ink compile, dialoguelint, inkcheck, loopcheck per scenario; the parity probe text check for the SC3 barks |
| **R3-SC3** data | 1.2 steps 1-4, 1.3, R3-3.3, R3-3.4, case sheet, bridges | Sonnet | R3-D text | Validator `--strict-social --no-graph` (DL8 tables at opening and at the door pasted, DL9 clean); the leak grep in 1.3; the SC3 bridges listed in §1 |
| **R3-SC1** data | `nudge`, `countsView`, case-file position, Dace wiring | Sonnet | R3-E, R3-D | Validator; `bridge-sc1-board`, `-decline`, `-reload`, `-retry`; door alignment and render check of the dining room |
| **R3-SC6** data | Noticeboard confirm, concern chips, form keys, `closeRoute`, case sheet | Sonnet | R3-E, R3-D | Validator; `bridge-sc6`, `-quick`, `-noreferral`, `-overlap`, `-reload`, `-uncalled` |
| **R3-M** mechanical | String cuts and swaps: SC3 `scenario_brief` sentence, `stakesHidden`, SC6 form labels | Haiku | none | Validator `--skip-ink --no-graph` |
| **R3-R** review | One review of all six packets' diffs, against this file and the "Keep" list | opus55 | all | Findings list; blockers fixed before the blind check |
| **Blind check 3** | Fresh blind replays of SC1, SC3, SC6 with no access to this file | per the playtest split (play on Sonnet or Haiku) | R3-R | The checklist in §6 |

R3-E, R3-D, R3-M and R3-SC3 can run at once (SC3 needs no engine change). R3-SC1 and R3-SC6 wait for R3-E.
Every packet follows `docs/agents/DEDUCTION_BUILD_BRIEF.md`: commit own paths before tests, `--no-graph`, no `rm`, no
live runs outside the bridge jobs named.

---

## 5. Owner-level questions

| # | Question | Options | Recommendation |
|---|---|---|---|
| **Q1** | SC3: may Wren Halloway be clearable **before** the cupboard (Osei's testimony, 1.2 step 3)? Rev 2 kept both askers at 2 of 3 at the moment of choice, as "the honest risk" | (a) Yes: the lesson becomes "check, then help", and the player can act on it. (b) No: keep the blind 50/50 and rely on the slower pass alone to tempt | **(a).** Under (b), HaX's rule can only be followed by ignoring favours, which is what replay 2 showed. Pike stays uncheckable before the book, so the gamble is still there for the hasty. The switch is one conditioned ink choice and one route |
| **Q2** | SC1 is the nudge's showcase (SHOWCASE_PLAN §2). Keep a nudge there, and in what form? | (a) `nudge: "summary"`: one nameless line, "You could settle 2 of the 4 now". (b) `nudge: false`; SC6 keeps the coverage of `nudge: true`. (c) Today's per-card nudge | **(a)**, with (b) as the data-only fallback if R3-E slips. (c) tells the player which card is ready and points at the count case |
| **Q3** | SC6: the close keeps three channels (concern form, HaX's referral, review form). Fold the referral into the review form? | (a) Keep three channels and cut the steps between them (R3-6.3). (b) Fold: the review form's "Refer" option is the referral; HaX's list goes | **(a).** The channels are what SC6 shows (coverage rows E3, E11, the referral list). R3-6.3 removes the friction the player felt without losing a channel. Revisit (b) only if blind check 3 still calls the close long |
| **Q4** | SC3: is a 120 s wait acceptable in a game that is meant to be "fun, not hard"? | (a) 120 s from the door, with the askers' offers and Osei's lane to fill it. (b) 60-90 s. (c) No wait; tempt by reward alone | **(a)** for blind check 3, tuned by one number afterwards. The wait is the price of the safe lane, and a temptation needs a price. It is never idle, because checking Wren fills it |

No question blocks the start of R3-E, R3-D or R3-M. R3-SC3 needs Q1 and Q4, and R3-SC1 needs Q2. Until the owner
answers, packets build the recommended option.

---

## 6. Blind check 3: what to watch

The blind player gets no hint of these goals. The orchestrator reads the logs for:

- **SC3.** Does the player stop at the locked door, and for how long? Which lane do they take? Do they ask Osei
  about Wren? If they gamble and it backfires, do they go after Lunt's key? If they wait, do they say something
  like "the box in my bag is the parcel" before the debrief? Does "favour" read as said once? Target: the player
  names the temptation unprompted, and either names the near miss or is visibly hurt by the backfire.
- **SC1.** Does the player say they counted, and when? No "enough to decide about <name>" on the board, no
  "settled" from Dace, the case file opens on the first click.
- **SC6.** Does the player choose to post the notice, and do they mention Whitlock's push? Do they try a
  conclusion chip, and does the rules line land? The number of steps between the concern form and the final send,
  and no hidden confirm.
- **All.** The three "Keep" moments still come up in the player's own report.
