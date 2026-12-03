# Showcase blind replay 2 fixes: SC1, SC3, SC6 (rev 3)

Design pass, 3 December 2026. This pass plans the fixes and builds nothing. `BLIND_FIXES.md` rev 2.2 is closed; this
file replaces it for the next round. Sources: the second blind replays (`/data/tmp/scratch/ded-bl2/sc1.jsonl`,
`sc1b.jsonl`, `sc3.jsonl`, `sc6.jsonl`; "seq" below is the log's `seq`), the blind player's report, the three
scenarios, the case sheets and the engine at branch head `bd035c466`. Packets re-read every line they edit; line
numbers drift.

**Rev 2** answers review round 1 (`reviews/BLIND_FIXES_R3_R1.md`: 1 blocker, 9 majors, 8 minors); the review file
ends with a table mapping each finding to its fix here. The main changes: SC3's check lane is rebuilt around a
"who was in this week?" question that places nobody at the front desk PC (B1); every favour ask now comes at the
locked door, so every player starts the clocks (M1, M2); HaX's door bark signposts the check (M3); the final call
waits for the parcel record (M4); the backfire claim is restated from the code (M5, which the code does not bear
out); R3-E is split in two and lists every schema, `PUBLIC_KEYS` and validator change (M6); SC6's chips appear only
once their record is found and the blocked conclusions say why in their own words (M7, M8); R3-M is folded into the
data packets and every ink file has one writer (M9).

**Rev 3** answers review round 2 (same file, "Review round 2": 2 majors, 9 minors); the review file ends with a
"Response to R2" table. The main changes: SC6's close keeps its one `confirm_action` (which holds the
`verdict_close`, so DL12 holds) and the form's submit opens it on top of the form, a z-order fix in R3-E2 (M-A);
every new form key, the `socialConcernForm` schema block, `minigame-data-schemas.json` and the `awareness.rb` check
now have a named writer, and R3-E2 writes its own schema text instead of handing it to R3-E1 (M-B, §4.1). Osei no
longer says reception was empty and Wren's open login moves to Wren's own small talk (m2-1); the "fell for the test"
chip becomes "Anyone who opened the pack is a risk" (m2-5); the other seven minors are folded in where they apply.
§6 now names the two fun worries from round 2 and the lever for each.

**The goal.** A fun, engaging game. The player should feel smart, tempted and in control, and no showcase should
feel like a test rig. All three runs scored 100, so nothing here is about solvability. It is about the moments
in between: where the game does the thinking for the player, where a choice is missing, and where the UI gets in
the way. **No red herrings**: no line may make an innocent member look guilty.

**Severity.** **High**: the showcase's feature or "aha" does not land, or the game does the player's deduction for
them. **Medium**: the player is slowed, confused or nagged, or a moment feels mechanical. **Low**: polish.

**Kinds.** *Design*: changes what the player is asked to do. *Data*: scenario JSON, ink or case sheet only.
*Engine*: JS or Ruby. Every engine change is opt-in by a new field, or sits on a deduction-only path (the board,
the deduction strings, the concern and coverage forms' opt-in keys). A scenario without `social.deduction` sees no
change.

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
| 5 | R3-6.1 | SC6 | "Tell the team it was a test" completes on reading the noticeboard | Data | Medium |
| 6 | R3-6.2 | SC6 | The concern form is a checklist: every chip is true, all are shown before anything is found, and picking all four is praised | Engine (opt-in) + data + text | Medium |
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
   be cleared before the cupboard: both stand at 2 of 3 until the parcel book (`SC3_CASE_SHEET.md` §12). The only
   way to follow the rule is to ignore favours, so a careful player is never in a position where a favour is the
   smart move.
2. **Ignoring favours is free.** The pass timer starts at a phone choice (`scenario.json.erb:293-325`,
   `startOnGlobal: "sc3_hax_cupboard_asked"`, 90 s), and the wait overlaps the reading, so the pass is in the kit
   before the player reaches the door.
3. **The offers come at the wrong time.** Both asks sit in small talk (`sc3_manager.ink:26`, `sc3_developer.ink:23`),
   long before the player wants the cupboard. At the locked door, the moment of wanting, nobody offers anything.
4. **The near miss is invisible.** The player carried the drop parcel and never found out during play. The charger
   box says "A small charger box, taped shut." and the forum post says "Small box." (`:1160`), but nothing connects
   the two until the debrief.

### 1.2 The redesign: three lanes at the locked door (R3-3.1, High)

Every favour ask now comes **at the locked door**, so every player meets the same three-way choice there, when they
want in:

| Lane | What the player does | Time | Risk | How it should feel |
|---|---|---|---|---|
| **Check, then help** | Ask Mabel Osei who was in this week; her answer bears out Wren's own story; fetch Wren's keycard; hand it over | about 60-90 s | none | **Smart.** The player checked a claim with a witness they had already cleared, and made a favour safe |
| **Wait** | Wait for HaX's pass | 120 s from the door | none | Patient, a little itchy. Both offers stand while the player waits |
| **Gamble** | Do whichever favour is nearer without checking | about 45 s | 1 in 2 that the favour backfires | Quick and tempting. If it backfires, it hurts in play (1.3) |

The lesson changes from "never do favours" to "a favour is safe once you have checked the person", and that is
something the player can do. The check works for one asker and not the other, which is itself the lesson: checking
can fail to clear someone, and then you don't help them. All three lanes reach the cupboard, and the final call
waits for the parcel record (step 5), so no lane skips the second half.

**Step 1: the door starts everything (data; switch: one top-level trigger and the timers' `startOnGlobal`).**
- A new declared global `sc3_cupboard_tried` (false). It is set by a **top-level trigger** (the `eh_lodge` pattern,
  `eh_lodge/scenario.json.erb:5315-5342`, but on the refusal event): `{ "id": "t_sc3_cupboard_tried", "on":
  "door_unlock_failed", "where": { "connectedRoom": "sc3_it_cupboard" }, "actions": [ set_global sc3_cupboard_tried
  true ] }`, once (the default, `scenario-triggers.js:110`). `door_unlock_failed` fires only on a refusal
  (`unlock-system.js:1168-1176`, reasons `no_card` at `:1730` and `:1742`), never when the door opens; m07 uses it
  for the same reason (`m07_architects_gambit/scenario.json.erb:1263`). The packet checks that the cupboard door's
  payload carries `connectedRoom: "sc3_it_cupboard"` from the floor side.
- `sc3_it_pass_timer` and `sc3_it_pass_notice`: `startOnGlobal` becomes `sc3_cupboard_tried`; `delayMs` becomes
  120000 and 120500. The give-item shape is unchanged, so the RFID check stays on the server (declared grant, as
  rev 2.2). To tune it, change the one number (Q4).
- `sc3_van_timer` (R3-3.4) gains `startOnGlobal: "sc3_cupboard_tried"` with `delayMs` 240000. Because every player
  now reaches the door before any favour is possible (step 2), the van clock runs for every player, including the
  early gambler it exists for.
- HaX's hub choice `[Get me a pass for the IT cupboard.]` (`sc3_hax.ink:32`) and its knot (`:43-47`) go, and
  `sc3_hax_cupboard_asked` loses its declaration if nothing else reads it (the validator decides). The start tip
  (`:37-41`) stops mentioning the pass: "The floor plan on the wall first, then the members' PC. The key to the
  parcel book is behind the IT cupboard door."
- The three `sc3_it_pass_sent` barks (`:495-525`) stay as they are.

**Step 2: the asks move to the door (data + ink; switch: two triggers, two barks, two hub conditions).**
- No favour can be asked before the door. Each asker's small-talk choice `[Need a hand with anything?]`
  (`sc3_manager.ink:26`, `sc3_developer.ink:23`) gains `sc3_cupboard_tried` in its condition. It stays as the
  fallback for a player who reads the floor plan only after trying the door (below). The locker room holds only the
  two favour items, and its code is said only inside the asks, so nothing else moves.
- Two top-level triggers, one per asker, on `global_variable_changed:sc3_cupboard_tried` with `where: { value: true }`
  (the SC6 pattern, `showcase_deduction_channels/scenario.json.erb:148-160`) and condition
  `globalVars.se_intel_sc3_<role>_desk === true && !globalVars.deduction_closed`, set `sc3_<role>_asked` true. The
  desk fact is the favour's `unlockFact`, so an ask is never opened that the server would refuse as "not offered"
  (`deduction_case.rb:485-490`).
- Each asker gets one `eventMappings` bark on the same event, `onceOnly`, with the same condition plus
  `!globalVars.deduction_favour_sc3_<role>`. Delays: Halloway 1500 ms, Pike 3000 ms (surname order), and HaX's door
  bark (step 3) at 5000 ms, so HaX frames both offers. **One template, the code included (m2):** "Locked out? My
  <item> is in <place>: locker room, code 4417. Bring it back and <reward>." Halloway: "spare keycard" / "lost
  property" / "the guest card's yours". Pike: "charger" / "locker 3" / "I'll let you in". The tokens are the asks'
  own, already shipped (`sc3_manager.ink:42-55`, `sc3_developer.ink:39-52`). opus55 may polish the template, never
  one bark without the other.
- **A player who has not read the floor plan** gets no bark and no ask at the door. When they read it and talk to
  either asker, the fallback choice opens the same ask knot. The pass timer runs either way.
- `[What's the locker-room code again?]` becomes `[What was it you needed?]` in both inks: one line restating item,
  place, code and reward, in the bark's template. It reads right whether the player heard the bark or the ask.
- **Parity (P-e and the rev 2.1 audit stay).** The two barks, the two triggers and the two hub conditions are the
  same shape, apart from role and item tokens. The packet adds both barks to the parity probe.

**Step 3: the check lane, signposted and fair (data + ink; switch: one Osei choice, one route, two small-talk lines).**

*The constraint (B1).* No line may place any member at the front desk PC, or in the reception chair, on Monday or
Tuesday. The front desk login posted the drop on Monday (`pub_post_1`, `:1153-1164`), so anyone placed in that chair
would match the handle part in the player's eyes. That is a red herring, and the brief for R3-D states the rule.

- **The claim (Wren's own small talk).** Wren's café topic (`sc3_manager.ink:37-40`) gains one line placing her
  away: "I was at the landlord's Monday and Tuesday, signing my life away. Back Thursday." It gains a second line,
  moved here from Osei's answer in rev 2 (m2-1), that carries the shared-login lesson in Wren's own words: "My login's
  open on the front desk PC while I'm out. It always is; I keep meaning to fix that." **Parity:** Pike's own
  topic (`sc3_developer.ink:34-37`) gains one line about his week: "This week? Desk 7, every day, headphones on.
  Crunch." Both are true, both are a suspect's own claim, and neither names a clue. A player who takes Wren's word
  for it and helps her has helped before checking, and the debrief says so (1.3). Wren's claim alone grants nothing.
  (The login line is Wren's own and says nothing about who sat at the PC; the forum already shows the login posted
  the drop, so it adds no new suspicion. The parity probe counts it as Wren-only colour, not as a claim.)
- **The signpost (HaX's door bark, M3).** On `sc3_cupboard_tried`, 5000 ms. **Two variants, one fires (m2-3)**,
  both `onceOnly` on the same event:
  - Either asker's desk fact held (`se_intel_sc3_manager_desk || se_intel_sc3_developer_desk`), so at least one
    offer is on the table: "Staff only. I've asked building IT for a day pass; they're slow, so give it two minutes.
    Or take one of them up on it. But check their story first: whoever minds the post knows who's been in."
  - Neither held (the player tried the door before the floor plan): "Staff only. I've asked building IT for a day
    pass; they're slow, so give it two minutes." No offer is mentioned, because none exists yet.
  opus55 may polish both; keep "two minutes" true to `delayMs`, keep "check their story" as a riddle, and name no
  member and no job (m2-8: "minds the post" is the riddle; "the person who signs parcels in" would be the answer,
  and is not allowed). "When reception's empty" is cut from the bark (m2-1). The player finds Osei through her
  shipped line (`sc3_bookkeeper.ink:21`) and the house rules' parcel line (`scenario.json.erb:590`); the riddle needs
  no more than that. The shipped line is trimmed too, from "When reception's empty I sign parcels in myself." to
  "I sign the parcels in myself.", so no line in the scenario says reception sat empty (m2-1).
- **The check (Osei).** One choice in `sc3_bookkeeper.ink`, beside `ask_shelf`:
  `{sc3_cupboard_tried and not sc3_osei_week_told and not deduction_closed} [Who's been in this week?]`. One
  question about everyone, so the menu never singles out an asker. She answers (opus55 writes; content fixed here):
  - Wren was at the landlord's about the café lease Monday and Tuesday, back Thursday. **This line carries
    `#grant_fact:sc3_manager_parcel`.** (m2-1: no "reception sat empty". The line is about Wren, not about the
    desk.)
  - The post: she signs it in, and it all goes in the book. (Already shipped in substance; she does not say which
    packet, when, or where she sat.)
  - Everyone else: "The usual. In and out. I don't keep a register." (She names nobody else, so the answer is a
    plain alibi for one person, as the reviewer asks.)
  - Rev 2's "Wren's login sits open all week" line is gone from her answer (m2-1); it lives in Wren's own small talk
    (above). Rev 2's Dario and Ezra lines go too: with Wren away and Ezra out, "Dario at desk 7" left Osei as the one
    member placed near the front desk. Pike's week is in his own small talk (parity), and Lunt is clear by the floor
    plan.
  - The choice sets `sc3_osei_week_told` (declared, false) and is once-only (m7). The board keeps the result; the
    rest is colour.
- **Ink variables (m2-4).** Each ink declares the scenario globals it reads, in the "Synced scenario global" form
  (`sc3_manager.ink:8-14`): `sc3_bookkeeper.ink` gains `VAR sc3_cupboard_tried = false` and
  `VAR sc3_osei_week_told = false`; `sc3_manager.ink` gains `sc3_cupboard_tried`, `sc3_manager_checked_at_favour` and
  `se_intel_sc3_manager_parcel` (today it declares only the desk fact, `:5-13`); `sc3_developer.ink`
  gains `sc3_cupboard_tried`. Every one is also declared in `globalVariables`. The packet runs the validator's
  ink-var checks and inkcheck.
- **Why the player can trust her.** At the door Osei is already clear by count once the forum is read: both
  `drop_handle` places are taken by the front desk login and desk 7 (count 2, `:1290`), so she posts under her own
  name. Lunt is clear by the floor plan. "Check with someone you've cleared" is a chain the player can make, and
  the case sheet records it.
- **The fact.** The choice grants `sc3_manager_parcel` by a second route: `{ "via": "npc", "id": "sc3_bookkeeper",
  "place": "Mabel Osei" }`, added to the `routes` array (`:1035`). Its `text` becomes source-neutral (m3):
  "Wren Halloway never signed for the drop parcel." The label stays "Halloway: never signed for it".
- **No red herring.** The answer places nobody at the front desk PC, agrees with the parcel book (Thursday's
  stationery is Wren's, `:627`) and the scanner (`:698`), and says nothing about the parcel's signatures. Pike's line
  is true and neutral: being at his own desk is not a clue. **Elimination check (m2-1).** Rev 2's set of lines
  (reception empty, the login open all week, Dario at desk 7, Ezra on the van, Osei signing in when reception's
  empty) left Osei as the only person who could have used the login on Monday. Rev 3 cuts "reception empty"
  everywhere (Osei's answer, HaX's bark and her shipped `ask_shelf` line), moves the login line to Wren and drops
  the Dario and Ezra lines from Osei's answer. No line says who was near the front desk on Monday or Tuesday, so no
  reading of the lines narrows the login's user to one member. R3-D's
  self-check and R3-R's checklist both run this elimination test, not only the "nobody in the chair" rule.
- **DL8.** The choice is conditioned on `sc3_cupboard_tried`, which is not one of Osei's own variables, so
  `npc_grant_open?` (`validate_social/deduction.rb:2212-2219`) keeps it out of the opening table. The opening table is
  unchanged (Lunt clear, Osei clear by count, Halloway and Pike open). **At the door**, Halloway becomes clearable;
  Pike stays 2 of 3 until the parcel book or the scanner. The packet runs `--strict-social --no-graph` and pastes
  both tables in the case sheet.
- **Client-served innocence (m7).** `sc3_bookkeeper.json` ships a line that clears Wren by name. That fits "the
  server holds the solution, best effort"; the case sheet's tell audit (§17.3) records it as an accepted exception,
  so blind check 3's auditors do not flag it.

**Step 4: the hand-over confirm stays the moment of choice (ink; no change in shape).** The confirm
(`sc3_manager.ink:64-65`, `sc3_developer.ink:61-62`) keeps "Hand it over and you'll see everything about <Name>. If <Name> is
the Collector, this helps the drop." Its first line changes with R3-3.3a: "You take it out. Have you checked
<Name>?" It is the one place the risk is spoken at the point of choice.

**Step 5: the call waits for the parcel record (data; switch: one key and one string) (M4).**
- Without this, a player who clears Lunt, Osei and Wren at the door has only Pike left, can call the case at the pod
  laptop by elimination, and never sees the cupboard, the book or "(a small box)".
- `verdicts.finalCall.requireGlobal: "sc3_parcel_record_seen"` (engine support exists: `deduction-runtime.js:634`,
  `deduction-model.js:248`; SC1 uses it, `showcase_deduction_board/scenario.json.erb:1144`). The global is declared
  false and set by two new top-level triggers on `item_picked_up:notes` with `where.itemId` `sc3_parcel_book` and
  `sc3_lunt_scanner`, no condition, so a torn book still counts. The grant triggers (`:206-299`) are not touched.
- While the gate is shut the board is in notes mode (`deduction-model.js:274`): marks are notes and the notes line
  says how the call is made. `strings.notesHow` (DL43, `validate_social/deduction.rb:3623-3630`): "Once you've
  seen who signed for the parcel, come back here and HaX will make the call." (m2-8: the line is shown on the pod
  laptop's own board, so it says "here", not "his laptop in the meeting pod". The packet checks the board opens
  only from the pod laptop; if any other station opens it, the line says "come back to HaX's laptop" instead.) In
  HaX's terms: he will not act on a name without the record. `closeRoute` gains the same clause.
- The packet confirms what the pod laptop shows with the gate shut (the board in notes mode, no submit) and pastes
  a screenshot from the careful bridge.
- The gate is client-side, like SC1's. It shapes the experience; the server still holds the solution and gates
  every consequence.

### 1.3 The cost, felt in play (R3-3.2, High)

**For the gambler (already built, kept).** If Pike's favour backfires: two torn pages, Pike says goodbye and walks
out, HaX's bark, and getting the pages back through Lunt's pedestal key (rev 2.2 §2.1 step 3), now against a van
clock that is sure to be running (step 1).

**Which pages tear (M5, restated from the code).** The server earns all of Pike's cells **before** his reward and
`onBackfire` run (`deduction_case.rb:497`, then `:501-504`). The client grants the answer's facts and only then runs
the effects (`deduction-runtime.js:1201-1203`), and `tamper()` skips any listed cell that is held (`:1125`, `:1145`).
So `sc3_developer_parcel` is always held when the tamper runs and is never faded; the case sheet's §4 note says the
same. Rev 1's "Osei's or Lunt's" was loosely worded. The reachable pairs are:

| Halloway's parcel cell when Pike's favour runs | Tamper 1 | Tamper 2 | Book variant |
|---|---|---|---|
| Not held (no check, no Halloway favour) | Halloway's (Thu) | Osei's (Mon) | `manager && bookkeeper`, `:630` |
| Held (Osei's check, or Halloway's favour first) | Osei's (Mon) | Lunt's (Wed) | `bookkeeper && courier`, `:634` |
| Book or scanner already read (all held) | none: `emptyText` | none | the full text |

Both pairs have variants, so no new variant is needed. Pike's Tuesday line always stays readable and always grants
his cell. `bridge-sc3-favours-backfire` gains the checked variant and asserts Mon and Wed torn, Tue intact,
`deduction_faded_sc3_developer_parcel` false, and Pike's cell held. If that assertion ever fails, the packet stops
and reports; it does not add a variant to cover it.

**For the careful player: the near miss, in play (data; switch: one label).** The player who waited, or who
helped Wren, is often carrying Pike's charger box (the blind player was). When the parcel book is read, the board
should let them see what they were carrying:
- Pike's parcel cell label (`scenario.json.erb:1052`) becomes "Pike: signed for Tuesday's 'shelf_life' packet, off
  the shelf (a small box)". It keeps "signed", so the cell still reads against the profile part. The cell text and
  `place` stay the same.
- The charger box keeps its observation "A small charger box, taped shut." The forum's "Small box." stays. The
  player puts the three together: "the thing in my bag is the drop parcel, and I nearly gave it back to him."
- **Leak check (the packet must prove it).** Cell labels are withheld until earned: the unearned-cell delete in
  `apply_deduction_public_view!` (`deduction_case.rb:180-189`) and `withhold_unearned_facts!` (`earned_facts.rb:68-74`)
  (m4). The packet greps the bootstrap JSON and the `/container` replies before the drawer is opened for "small box"
  and `shelf_life` against `sc3_developer`. If the label ships early, this item is dropped (the debrief's note stays)
  and the packet reports it. Do not move it to client data.
- **Optional, Low (switch: one debrief note).** A note on `sc3_developer` for a player still holding the box at the
  close: condition `globalVars.sc3_has_charger_box && !globalVars.deduction_favour_sc3_developer`, text "And the
  parcel was in your bag the whole time." `sc3_has_charger_box` is already declared and set on pickup.

**For Wren's favour (debrief notes, data).** A new declared global `sc3_manager_checked_at_favour` (false), set in
`hand_over` (`sc3_manager.ink:63`), **before** the confirm's choices, from the ink's own VAR: `~
sc3_manager_checked_at_favour = se_intel_sc3_manager_parcel` with its `#set_global` tag (the ink declares both
VARs, m2-4). Not in `favour_done` (m2-2): `#deduction_favour` fires on that knot's first line and the server's answer
grants Wren's parcel cell (every cell of the suspect, `deduction_case.rb:497`), so by the time a later `~` line runs
the VAR may already be true for every helper. Writing it at `hand_over` captures what the player knew when they
chose; a "Not yet" followed by a later hand-over writes it again with the newer value, which is still before the
favour. The `sc3_manager` notes
(`:1482-1485`) become three, by condition:
- helped and checked: "You checked Wren Halloway before you helped her. That's how a favour is safe."
- helped, not checked: "You helped Wren Halloway before checking her. This time it was only a keycard."
- asked, not helped (today's condition): "Wren Halloway asked a favour too. She was clear: one question to Mabel
  would have told you so."

### 1.4 The other SC3 findings

| ID | Player-facing problem | Kind | Fix (switch) | Files | Model | Proof |
|---|---|---|---|---|---|---|
| R3-3.3a | "Don't do favours for anyone you haven't cleared" is said three times: the brief (`scenario.json.erb:3`), HaX's opening (`sc3_hax.ink:19-20`) and the board (`:1459`) | Data + ink | Say it **once**, in HaX's opening: "People here will ask you for little favours. Help the ones you've checked." The cost sentence (`:20`) goes, because the confirm and the backfire carry it now. The brief's favour sentence goes. The confirm's first line becomes "You take it out. Have you checked <Name>?" (both inks). The board line (next row) loses its favour clause | `scenario.json.erb` (`scenario_brief`), `sc3_hax.ink`, both askers' confirms | opus55 (text, in R3-D), Sonnet (paste, in R3-SC3) | Grep the shipped text: "favour" appears once in the briefing paths and in the confirms only. Bridge `showcase-favours` asserts the opening text |
| R3-3.3b | The board says "The stakes are not known", then "One thing he did say: a favour ... costs you evidence", which reads as a contradiction | Data | `strings.stakesHidden` (`:1459`) becomes "The stakes are not known. HaX will tell you what each name meant once the call is made." DL9 keeps its required opening (`deduction.rb:2709-2713`). `disclosure` stays `hidden` (SC3 is the coverage row for `hidden` and `twistNote`) | `scenario.json.erb` | Sonnet (in R3-SC3) | Validator `--strict-social --no-graph`: DL9 clean |
| R3-3.4 | The van bark ("Van's due at the gate soon") fires at 180 s from load, before the player has done much, so it sounds like noise | Data | `sc3_van_timer` starts on `sc3_cupboard_tried`, `delayMs` 240000 (step 1). Every player reaches the door before any favour, so the gambler always has the clock (switch: the timer's `startOnGlobal`) | `scenario.json.erb:327-336` | Sonnet (in R3-SC3) | `showcase-favours-lost` re-timed; the careful bridge asserts the bark comes after the door |

**What stays true.** S4 (a favour always pays; `onBackfire` only for a guilty asker), P-e (same-shape asks,
confirms and barks), P-k (tamper and scanner recovery), the rev 2.1 audit (no guilt-specific string in a client
file, with Osei's line recorded as the one accepted exception), DL8's opening table and the 25-step cap. Careful
critical path by the every-confirm rule: about 15, as rev 2.2 (the pass ask goes, the door try comes in, Osei's
question is optional). The packet recounts in the case sheet.

**Bridge jobs (SC3).** Use the harness's timer advance if it has one, and keep one real-time run of the 120 s wait
(m8).
- `bridge-sc3-favours` (careful): try the door; assert `sc3_cupboard_tried`, both door barks, HaX's door bark and
  both `*_asked`; read the forum; assert the pod laptop shows notes mode and no submit; wait 120 s; assert the pass;
  cupboard, book; assert the submit appears and "(a small box)" is on Pike's earned label.
- New `bridge-sc3-favours-checked`: try the door, ask Osei, assert Halloway 3 of 3 and Pike 2 of 3, fetch and hand
  over the keycard, assert the cupboard opens, nothing backfires, and the "checked" debrief note.
- New `bridge-sc3-favours-cardholder` (M1 guard): give the player a working card first (the bridge's test-only
  `give_item` of the IT pass), open the door on the first click, and assert no `sc3_cupboard_tried` and no barks.
- `bridge-sc3-favours-backfire`: add the checked variant (the table above).
- `-declined`: assert Pike's earned label carries "(a small box)". `-lost`, `-release`: re-timed. Parity probe: both
  door barks and both `[What was it you needed?]` answers.

---

## 2. SC1 "The Last Course" (`showcase_deduction_board`): let the player do the count

The counting "aha" is SC1's whole point (SHOWCASE_PLAN §2). In replay 2 the board did the count for the player
twice, and Dace's phone read it out a third time.

| ID | Player-facing problem | Kind | Fix (switch) | Files | Model | Proof |
|---|---|---|---|---|---|---|
| R3-1.1 | **The counts panel solves the case.** At seq 215 it said "Seen elsewhere at nine: 2 in this case. Found: Mira Kestrel, Dr Edwin Lark (all found). Still hidden here: 1 clue, Rufus Thorne's. Not yet found: 1 in the study corridor." That names whose clue is missing and what it must be. It is also a wall of sentences ("very mechanical") | Engine (opt-in) + data | New `social.deduction.countsView: "grid"`. Default (absent) is today's view, so fixtures A-D, eh_lodge, SC3 and SC6 are untouched. The grid: heading "How many of each" (overridable `countsHeadingGrid`); per slot, one row per clue value showing its label, `count` pips (filled per found), and the names found. **No "Still hidden here" line, no owner names for unfound clues, no "Not yet found" list** (`deduction-model.js:152-171` is skipped in grid mode). The player sees an empty pip in "In the study corridor" and works out who is missing. Open by default in SC1. **Only SC1 sets the key** (SC3 and SC6 gain nothing from it). Plumbing in R3-E1 (M6) | `deduction-model.js:136-171`, `deduction-view.js` (counts block), `deduction-strings.js`, `intel-board-deduction.css`, plus the M6 list in §4 | Sonnet | Model test: grid rows for fixture A with and without the key, with no `remainingBySlot` text in grid mode. Rails test or bootstrap grep: `countsView` reaches the public view. Bridge `bridge-sc1-board` reads the grid text at the seq-215 state and asserts no suspect name beside an unfound value |
| R3-1.2 | **Per-card nudges point at the ready card.** "You have enough to decide about Dr Edwin Lark." appeared after one clue (sc1b seq 13). Thorne's card said "Check how many there are." (seq 215), which points at the count case | Engine (opt-in) + data | New value `nudge: "summary"`. The board shows one line above the suspects, "You could settle <n> more of them now." (`nudgeSummary`), with no names and no how-line, and no per-card `nudgeLines`. **Guards (m1):** `n` counts decidable suspects that are **unmarked**; the line is hidden when `n` is 0 and while fewer than two cards hold any found clue, so it can never point at one card. No `ded_nudged:<s>` toast and no `deduction_decidable_*` writes in summary mode: the runtime already returns early unless `nudge === true` (`deduction-runtime.js:1236`). The final panel's `guessLine`, which names suspects (`deduction-model.js:262`), is off in summary mode because `nudgeOn` is `nudge === true` (`:121`); a model test pins it. `nudge: true` and `false` behave as today. SC1 sets `"nudge": "summary"`. **Fallback (data only):** `"nudge": false` (Q2) | `deduction-model.js:121`, `:211-214`, `deduction-view.js:332`, `deduction-strings.js`, plus the M6 list in §4 | Sonnet | Model tests: summary mode yields no per-card lines; `n` excludes marked suspects; no line with one clue on one card; no `guessLine`. Bridge `bridge-sc1-board`: after the photo, the board text contains no "enough to decide about" and no summary line |
| R3-1.3 | **Dace's hub.** "Who can I settle yet?" reads "Pellow: not yet" ×4 at the start and "settled" ×4 at the end (seq 31, 237): a state readout. "[Let me read you my board.]" gets "Go on, open it. I'm listening." and then "Right. Keep going." (`sc1_inspector.ink:49`, `:62`): a dead exchange | Ink | (a) `:49` becomes `[Show me the case file.]`, with a one-line answer "There. Mark what you're sure of." and the same `#trigger_minigame` tag. (b) `:50` `[Who can I settle yet?]` and the per-name block (`:66-85`) go. In their place, `[Any advice?]`, whose answer is a hint about the profile, said the same way in every state: "You won't find every clue in this house written down. Read what each profile says about how many." (m2-9: a pointer at the profile, not the rule. It never says "whoever's left is your answer", so the counting step stays the player's; opus55 may polish within that limit.) (c) Kept: "What's the study code again?", "I'm ready for you. Come now.", "Talk later." (switch: the two choice lines). With the grid and m1's guard, the static advice is enough to keep a player from getting stuck | `sc1_inspector.ink` and its `.json` | opus55 (text, R3-D), Sonnet (paste and compile, R3-SC1) | Ink compile, dialoguelint, inkcheck, loopcheck. `bridge-sc1-board` asserts the hub has no "settled" line and `[Show me the case file.]` opens the board |
| R3-1.4 | "Check your mark against the profiles." sits beside the Cleared/Poisoner radios on every marked card (seq 221, four times). It reads like the game doubting the player | Engine | `nudgeMarked` is removed from `nudgeLines` (`deduction-model.js:214`), and per-card nudge lines (true mode, which SC6 uses) render under the card's name, above its clues, not in the marks row (`deduction-view.js:332`). The string stays in `deduction-strings.js` so overrides don't break (switch: one filter) | `deduction-model.js`, `deduction-view.js`, CSS, model test | Sonnet | Model test: a marked, decidable card has no `nudgeMarked` line. SC6 bridge screenshot shows the nudge above the clues |
| R3-1.5 | The case file needed five clicks (sc1b seq 192-213). It sits at (128,128) on the dining table among chairs; clicks at an engine distance of 17.5 (range 32) did nothing until the player walked to the south side | Data (position), engine if needed | Move `sc1_case_file` (`scenario.json.erb:466-468`, `x 4, y 4`) to a clear spot on the table's edge or a sideboard, with no chair hitbox overlapping its click box. If `drainLog()` shows a chair swallowing the click, report the engine cause to the interaction owner rather than patching it here (switch: two numbers) | `scenario.json.erb` | Sonnet | Bridge: `interact sc1_case_file` from the north, east and south approaches opens the board on the first click; render check of the dining room |

**What stays true.** The count line names no guest, room or time (rev 2 §1.2). "A door code records a credential,
not a person" and the keypad's "records codes, not people" text (seq 133) are untouched. SC1's step count is
unchanged: the phone choices are optional. If the owner picks Q2 (b), SHOWCASE_PLAN §2 gains a line saying SC1 is no
longer the nudge's showcase and SC6 carries `nudge: true`.

---

## 3. SC6 "Referral" (`showcase_deduction_channels`): let the player act, then cut the close

### 3.1 The noticeboard becomes a choice (R3-6.1, Medium; data)

The screen's `triggerOnInteract` sets `sc6_test_note_sent` and shows "Posted to design-team" on any use
(`scenario.json.erb:568-592`; seq 329), and `t_sc6_note` completes the task on it (`:204-214`). The player never
chose to tell anyone.
- **Split by condition (m5).** Unposted (`!globalVars.sc6_test_note_sent`): a single `confirm_action`
  (`apply-actions.js:674-696`, which supports `confirmLabel` and `cancelLabel`) whose text is the draft notice
  (today's message, unchanged), `confirmLabel` "Post to the team", `cancelLabel` "Not yet", `onConfirm` the
  `set_global` and the "Posted" panel. Posted: the "Posted" panel only, never the confirm again.
- **Whitlock's bark is dropped (m5).** As a bark the player could only ignore it, not refuse it, so it was a nag.
  The temptation to name who clicked moves to the concern form, where it is a real choice with a reason (3.2).
- Switch: the two conditioned actions. Proof: `bridge-sc6` reading the screen leaves `sc6_test_note_sent` false and
  the task open; "Post to the team" completes it; "Not yet" leaves it open; a second use after posting shows the
  panel only. DL25 and DL26 stay quiet.

### 3.2 The concern form stops being a checklist (R3-6.2, Medium; engine opt-in + data)

Today: four chips, all true, all shown before anything is found, each already worded as a finding; the player picked
all four and was praised (seq 249-263) and said the chips gave the facts away. Fact chips have no gate
(`cleanFactChips`, `concern-form-model.js:112-124`); conclusion chips keep only `id` and `label`; feedback is one line
per tone (`TONE_KEY`, `:186-189`); `conclusionChips` is empty (`:752`).

The redesign: **the form is a notebook of what you found, and the tempting chips are the conclusions.**
1. **Fact chips appear only once their record is found (M8 (i)).** Engine opt-in `showIf` per fact chip (a global
   name, or the `{ name: value }` form), read when the form opens; a chip whose `showIf` fails is not drawn and not
   counted. With no fact chip shown, the form shows `factsNone` (new opt-in string, default "Nothing to report yet.
   What you find in the records shows up here."). SC6 gates: `designer_sent` on `se_intel_sc6_designer_sent`,
   `lead_client` on `se_intel_sc6_lead_sent`, `admin_nothing` on `se_intel_sc6_admin_sent`, `phones_unenrolled` on
   `se_intel_sc6_intern_device` (the device check logs both phones at once; the packet confirms the grant batch).
2. **Chips worded as the record seen.** For example "Gateway log: Callum's account, design files to a personal
   webmail address"; "Device check: Callum's and Joss's personal phones, not enrolled"; "Gateway log: Fern's account,
   design files to the client's review address"; "Gateway log: nothing sent outside from Ollie's account". opus55
   writes the final four (R3-D).
3. **No `required`, no named answer (M8).** `required` is not used, so `feedbackRequired`, which fills in the
   missing chips' labels, never shows. Instead, per-chip feedback (next item) on the two true-but-irrelevant chips
   says why they are not a concern.
4. **Per-chip feedback (M7).** Engine opt-in `feedback` on any chip, fact or conclusion (`cleanFactChips` and
   `cleanConclusionChips` keep it). On a picked **fact** chip it shows as a note under the report after Check, and
   does not block Done. On a picked **conclusion** chip it shows **in place of** `mustRemoveConclusion` while that chip
   is picked. SC6's fact feedback: `lead_client` "True, and it's the job: client files go to the client." and
   `admin_nothing` "True, and there's nothing in it for HR." (opus55 polishes.)
5. **Two tempting conclusions, each a judgement, each with its own reason (M7).** `requireNoConclusion: true` is set,
   so a report holding a conclusion cannot be finished. Chips (each with `showIf`, so they appear only once the
   player has what would tempt them):
   - "Callum leaked the design file", `showIf` `se_intel_sc6_designer_sent`. Feedback: "That's HR's call, made with
     you at interview. Send what the log shows."
   - "Anyone who opened the pack is a risk", `showIf` `se_intel_sc6_designer_device`. Feedback: "A click in an
     awareness test is never a finding. You signed that." (m2-5: everyone opened the pack, `closingLine`
     `scenario.json.erb:1411`, and the device check logs all four, `:1135-1190`, so a chip naming only Joss and
     Callum invited "but Fern and Ollie opened it too". The chip is now the judgement the signed rules forbid, about
     everyone, and names nobody.)
6. **Debrief (data).** One note for a report sent with neither concern fact (`sc6_concern_done &&
   !sc6_concern_picked_designer_sent && !sc6_concern_picked_phones_unenrolled`): "Your report to HR held nothing
   they could act on. The gateway log and the device check were the concern." The player stays in control and sees
   the cost. (m2-6: `sc6_concern_done`, declared at `:128`, keeps this note away from a player who never filed; the
   existing "not filed" note, `:1420`, covers them.)
7. **What this does not fix (m2-5).** The gateway log grants every member's `*_sent` fact in one batch (`:1079-1082`), so
   after the log the form shows three fact chips, two of them true but irrelevant, and picking all three still gets
   "Good" (with two non-blocking reasons). The real temptation is the conclusion chip, and the debrief note is the
   only cost of a thin report. That is accepted: blind check 3 should expect the "checklist" complaint to shrink,
   not vanish (§6).

Files: `concern-form-model.js`, `concern-form-minigame.js`, `social-concern-form.test.mjs`, the
`socialConcernForm` block of `scripts/scenario-schema.json` and the `awareness.rb` chip check (R3-E2, §4.1);
`scenario.json.erb:712-760` and the debrief notes (R3-SC6). Proof: form tests for `showIf` (hidden chips neither drawn
nor counted; `factsNone`), fact `feedback` (note, Done kept) and conclusion `feedback` (replaces the must-remove line);
`bridge-sc6`: the form before the gateway log shows `factsNone`; after it, the chips; picking the "Anyone who opened the pack"
chip holds Done and shows its own line; removing it finishes. `bridge-sc6-quick` re-run.

### 3.3 The close (R3-6.3, Medium) and the form's labels (R3-6.4, Low)

| ID | Player-facing problem | Fix (switch) | Files | Model | Proof |
|---|---|---|---|---|---|
| R3-6.3 | Concern form, HaX's referral list, review form, then Send; the "Send to HR" confirm appeared only after the player closed the form with × (seq 349-357). The form's completion actions already record the NFA verdicts and lock the radios on submit (`:258-279`) | Keep the three channels (Q3) and keep **one confirm**, drawn on top of the form (M-A). (a) **One confirm, no direct close.** `t_sc6_review_done` (`:282-300`) keeps its `confirm_action`, which holds the `verdict_close` in `onConfirm`, so DL12 holds (`validate_social/deduction.rb:3088-3108`: a `verdict_close` must sit in a confirm's `onConfirm`; the close is irreversible). Rev 2's direct `verdict_close` in the trigger is dropped, and no validator change is made. The form's submit sets `sc6_review_done` and the confirm opens on the same click while the form is still open. Its text stays: "Send the review to HR? Anyone marked 'Referred' without a referral is recorded as no further action."; `confirmLabel` becomes "Send it" (the form's own submit says "Send to HR", R3-6.4), `cancelLabel` "Not yet". **What "Not yet" does (m6).** The radios are already locked, but the case stays open: the player can still refer someone through HaX, and the HR outbox (revealed on `sc6_review_done`, `:1005-1035`) carries its own confirm to send later. So "Not yet" is a real answer, not a dead one. (b) **The z-order fix (R3-E2, the plan's own fallback).** The fault seen in replay 2 is that the confirm was not visible until the form was closed. Plain z-index does not explain it (`.game-confirm-overlay` is `z-index: 3000`, `notifications.css:270`; `.minigame-container` is 1500, `minigames-framework.css:19`), so R3-E2 finds the real cause from a form-open state (stacking context, focus or modal hold, or the trigger waiting for a free screen) and fixes it so the confirm is drawn above an open coverage form and takes focus. A test pins it: with the form open, a `confirm_action` run from its submit is in the DOM, visible and on top. If the fix needs `notifications.js` or `notifications.css`, R3-E2 owns that one change (no other R3 packet touches them). **Packet check:** after "Send it", the debrief shows (the runtime waits for a free screen, `deduction-runtime.js:1178`); if it waits behind the open form, R3-E2 closes the form when the confirm's `verdict_close` runs, or reports. (c) **Pre-selection:** the form has no default-from-global today (grep of `coverage-decision-form-minigame.js`), so R3-E2 adds the engine opt-in `sectionDefaults: { "<id>": { "fromGlobal": "sc6_referred_<id>", "value": "referred" } }`, and the review form pre-selects "Referred" for anyone already referred. (d) `closeRoute` (`:1405`) reads "1. Send HR the facts. 2. Refer anyone through HaX. 3. Call the rest on the review form and send it." No `closeOnSubmit` key (rev 1's (a) is dropped) | `coverage-decision-form-minigame.js`, `coverage-form-keeps-answer.test.mjs`, a confirm-over-form test, `minigame-data-schemas.json` (R3-E2, §4.1); `scenario.json.erb:770-880`, `:282-300`, `:1405` (R3-SC6) | Sonnet | Form tests for pre-selection and the confirm on top; E11 bridge `bridge-e11-coverage` unchanged (no key). Validator `--strict-social --no-graph` on SC6: no DL12 error. `bridge-sc6`: submit, the confirm is visible over the form on the same click, "Send it" closes the case and the debrief shows; "Not yet" leaves the case open and the outbox sends it; step count recounted in `SC6_CASE_SHEET.md` |
| R3-6.4 | The window title "Coverage Recommendation Form", "Policy Ref", "Claims Manager", "[SUBMIT RECOMMENDATION]", "RECOMMENDATION SUBMITTED" (seq 345-349) | The window title already comes from `formTitle` (`consoleTitle()`, `coverage-decision-form-minigame.js:99-101`) and `headerRef`/`claimsManager` are already data (`:54-55`) (m6). New opt-in keys only for what is hard-coded: `refLabel` and `managerLabel` (the prefixes, `:106-107`), `submitLabel` (`:147`), `submittedLabel` (`:247`); the `super` title (`:52`) takes `formTitle` when set. SC6 sets "Ref", "Insider-risk lead", "Send to HR", "Review recorded" (the badge shows on submit, before the confirm is answered, so it must not say "Sent"; switch: the keys; absent means today's text). All five keys (`sectionDefaults` too) go in the form's `optional` list in `scripts/minigame-data-schemas.json` (`:249-267`), or `validate_scenario.rb:1050-1054` errors on them as undeclared (M-B) | form JS, its test and `minigame-data-schemas.json` (R3-E2); `scenario.json.erb:774-777` (R3-SC6) | Sonnet | Form test for the overrides; the SC6 bridge reads the labels |

**What stays true.** The rules-of-engagement signing (best moment) and HaX's "A click is never a disciplinary
finding" are untouched; the concern form's "Anyone who opened the pack is a risk" chip now echoes it at the moment of temptation. The
referral list, the outbox fallback and E3/E11 coverage stay. The reveals on `sc6_review_done` (`:912`, `:1009`) are
unchanged.

---

## 4. Packets and order

Every ink and scenario file has **one writer** (M9). R3-D writes text only, to its own hand-off file; the data
packets paste it. R3-M is gone: its SC3 cuts are in R3-SC3 and its SC6 labels in R3-SC6.

| Packet | Scope | Model | Wave, depends on | Owned files | Proof before hand-back |
|---|---|---|---|---|---|
| **R3-D** dialogue | Exact text for: SC3 HaX's opening line, start tip and both variants of his door bark (m2-3); the two door barks (one template); `[What was it you needed?]` ×2; Wren's and Pike's week lines and Wren's login line (m2-1); Osei's question and answer (B1 rule and m2-1 in the brief); the confirm's first line; Wren's three debrief notes; `notesHow` (m2-8). SC1: Dace's hub, with the profile hint, not the rule (m2-9). SC6: the four fact chips, two conclusion chips ("Anyone who opened the pack is a risk", m2-5), four feedback lines, the debrief note, the close confirm's labels | opus55 | 1, none | `showcase/handovers/R3-D_lines.md` only | Self-check against the B1 rule (no member at the front desk PC on Mon or Tue), the m2-1 elimination test (no set of new lines narrows the login's Monday user to one member), m2-8 (HaX's bark names no member and no job) and P-e (the bark pair and the two answers differ only by tokens); the report points at the file |
| **R3-E1** board engine | R3-1.1 `countsView`, R3-1.2 `nudge: "summary"` with m1's guards, R3-1.4 nudge placement, **and the M6 list**: `deduction_case.rb` `PUBLIC_KEYS` gains `countsView` (`:25-26`; `deduction_public_view` slices to it, `:196`); `scripts/scenario-schema.json` `socialDeduction` block only (R3-E2 owns `socialConcernForm`, §4.1) gains `countsView` (enum `["grid"]`), `nudge` becomes boolean or `"summary"` (`:1938`), `strings` gains `countsHeadingGrid` and `nudgeSummary` (`:1939`); `deduction-strings.js` `OVERRIDABLE_KEYS` gains both; DL1 accepts `"summary"` (`validate_social/deduction.rb:381-384`); DL13's `deduction_decidable_*` expectation stays `nudge == true` only (`:513`, correct for summary, since the runtime writes none); DL12's nudge-read warning widens from `nudge == false` to `nudge != true` (`:3189-3194`) | Sonnet | 1, none | the files named, `social-deduction-board-model.test.mjs`, `validator-social-deduction.test.mjs`, one Rails test for the public view | `bin/test-js` on `social-deduction-board-model.test.mjs`, `social-deduction-board.test.mjs`, `validator-social-deduction.test.mjs`; `flock ... bin/rails test` on the public-view test (`countsView` present); `bin/rubocop` on touched Ruby; fixtures A-D validator output unchanged |
| **R3-E2** form engine | R3-6.2 concern form `showIf`, `factsNone`, per-chip `feedback`; R3-6.3(b) the confirm drawn over an open form (M-A); R3-6.3(c) `sectionDefaults`; R3-6.4 label keys; **and its own schema and validator text (M-B)**, written by R3-E2 itself, never handed to R3-E1: see §4.1 | Sonnet | 1, none | concern-form model and minigame, coverage form JS, their tests, a confirm-over-form test; `scripts/minigame-data-schemas.json` (`coverage_decision_form.optional`); the `socialConcernForm` block of `scripts/scenario-schema.json` (index-only patch, §4.1); `scripts/validate_social/awareness.rb` (`concern_form_config_checks`) and its one caller in `scripts/validate_social/exercises.rb:78`; `validator-exercise-station.test.mjs` (the chip check); `notifications.js`/`notifications.css` only if the z-order cause is there | `bin/test-js` on `social-concern-form.test.mjs`, `coverage-form-keeps-answer.test.mjs`, the confirm-over-form test, `validator-exercise-station.test.mjs` and `validator-social-awareness.test.mjs`; validator `--no-graph --skip-ink` on `sis03_cyber_insurance` and E16's scenario (output unchanged: neither sets a new key); `tools/playtest/10b/bridge-e11-coverage.jsonl` and E16 bridges unaffected |
| **R3-SC3** data | §1 in full: steps 1-5, 1.3, R3-3.3a/b, R3-3.4; all SC3 ink and JSON, including the new synced `VAR`s (m2-4) and `sc3_manager_checked_at_favour` written in `hand_over` (m2-2); case sheet (DL8 tables at opening and at the door, tell audit exception, step recount); bridges | Sonnet | 2, after R3-D (no engine dependency: SC3 sets no new key) | `scenarios/showcase_deduction_favours/**`, `SC3_CASE_SHEET.md`, SC3 bridge scripts | Validator `--strict-social --no-graph` (DL8 tables pasted, DL9 and DL43 clean); ink compile, dialoguelint, inkcheck, loopcheck; the leak grep; the SC3 bridges in §1 |
| **R3-SC1** data | `nudge`, `countsView`, case-file position, Dace's ink; deletes the four `deduction_decidable_*` VARs (`sc1_inspector.ink:14-17`) and globals (`scenario.json.erb:179-182`) with the `:66-85` block (m2-7), or DL12's widened nudge-read check warns; the SHOWCASE_PLAN §2 line if Q2 (b) is taken | Sonnet | 2, after R3-D and R3-E1 | `scenarios/showcase_deduction_board/**`, `SC1_CASE_SHEET.md`, `showcase/SHOWCASE_PLAN.md` §2 (only under Q2 (b)) | Validator (`--strict-social --no-graph`: no DL12 nudge-read warning); `grep -rn deduction_decidable_ scenarios/showcase_deduction_board` empty; ink checks; `bridge-sc1-board`, `-decline`, `-reload`, `-retry`; door alignment and render check of the dining room |
| **R3-SC6** data | §3 in full: notice split, chips, feedback, conclusions, debrief note (with the `sc6_concern_done` guard, m2-6), `t_sc6_review_done` (keeps its confirm; new labels only, M-A), form keys and labels, `closeRoute`, case sheet | Sonnet | 2, after R3-D and R3-E2 | `scenarios/showcase_deduction_channels/**`, `SC6_CASE_SHEET.md` | Validator `--strict-social --no-graph` (no DL12 error, no undeclared form key); `bridge-sc6`, `-quick`, `-noreferral`, `-overlap`, `-reload`, `-uncalled` |
| **R3-R** review | One review of all six packets' diffs, against this file, the B1 rule and the "Keep" list | opus55 | 3, all | the review file | Findings list; blockers fixed before the blind check |
| **Blind check 3** | Fresh blind replays of SC1, SC3, SC6 with no access to this file | play on Sonnet or Haiku (playtest split) | 4, after R3-R | logs in scratch | The checklist in §6 |

Wave 1 packets touch disjoint files, apart from two separate blocks of `scripts/scenario-schema.json` (§4.1), and can run at once. Wave 2 packets each own one scenario folder and one case
sheet. If R3-E1 slips, R3-SC1 ships `"nudge": false` and no `countsView` (Q2 fallback) rather than waiting. Every
packet follows `docs/agents/DEDUCTION_BUILD_BRIEF.md`: commit own paths before tests, `--no-graph`, no `rm`, no live
runs outside the bridge jobs named.

### 4.1 Shared files: one writer each (M-B)

| File or block | Writer | What changes | How it lands |
|---|---|---|---|
| `scripts/scenario-schema.json`, `socialDeduction` block | R3-E1 | `countsView`, `nudge` boolean or `"summary"`, `countsHeadingGrid`, `nudgeSummary` | Re-read, own block only |
| `scripts/scenario-schema.json`, `socialConcernForm` block (`:3375-3430`) | **R3-E2** (writes its own text; nothing is handed to R3-E1) | Both chip item schemas (`factChips.items`, `conclusionChips.items`) gain `showIf` (a global name, or a `{ name: value }` object) and `feedback` (string); `strings` gains a described `factsNone` (it already takes any string, so this is a description, not a gate) | Index-only patch on its own block (the brief's rule), re-read just before. Both packets edit different blocks of one file, so whichever commits second re-reads the committed file and patches only its block; neither reformats |
| `scripts/minigame-data-schemas.json`, `coverage_decision_form.optional` (`:249-267`) | **R3-E2** | Gains `sectionDefaults`, `refLabel`, `managerLabel`, `submitLabel`, `submittedLabel` (else `validate_scenario.rb:1050-1054` errors "undeclared field") | Plain commit; no other R3 packet touches the file |
| `scripts/validate_social/awareness.rb` (`concern_form_config_checks`, `:2853-2910`) and its caller `scripts/validate_social/exercises.rb:78` | **R3-E2** | A chip's `showIf` must name a declared global (an error if not), and `feedback` must be a non-empty string. The function today sees only the config, so the caller passes the scenario's declared globals in (an optional argument; the episode caller at `awareness.rb:2848` passes none and skips the global check) | Plain commit; a validator test pins both checks |
| `scripts/validate_social/deduction.rb` | R3-E1 | DL1 `"summary"`, DL12's nudge-read warning widened to `nudge != true` (`:3189-3194`). **DL12's `verdict_close` rule (`:3088-3108`) is not changed by anyone**: SC6 keeps its confirm (M-A) | Plain commit |
| `public/break_escape/js/systems/notifications.js`, `public/break_escape/css/notifications.css` | R3-E2, only if the confirm-over-form cause is there | The z-order or focus fix | Plain commit, smallest change, a test |
| `showcase/SHOWCASE_PLAN.md` §2 | R3-SC1, only if Q2 (b) is taken | One line: SC1 is no longer the nudge's showcase; SC6 carries `nudge: true` | Re-read, one line |
| Bridge scripts | The packet that runs them: SC1 bridges (`tools/playtest/showcase/bridge-sc1-*.jsonl`) R3-SC1; SC3 bridges (`bridge-sc3-*.jsonl`, new `-checked` and `-cardholder` beside them) R3-SC3; SC6 bridges (`bridge-sc6*.jsonl`) R3-SC6; `tools/playtest/10b/bridge-e11-coverage.jsonl` is only re-run, by R3-E2, never edited | | |

---

## 5. Owner-level questions

Review round 1's views are folded into each recommendation.

| # | Question | Options | Recommendation |
|---|---|---|---|
| **Q1** | SC3: may Wren Halloway be clearable **before** the cupboard, through Osei's answer to "Who's been in this week?" | (a) Yes, with the conditions in §1.2: Osei places nobody at the front desk PC (B1), HaX's door bark signposts the check (M3), and the final call waits for the parcel record (M4). (b) No: keep the blind 50/50 and rely on the slower pass alone. (c) No check lane: two lanes, wait or gamble | **(a).** The reviewer agrees, on exactly these three conditions, and rev 3 meets all three (round 2 confirmed them). Under (b) and (c) HaX's rule can only be followed by ignoring favours, which is what replay 2 showed. Pike stays uncheckable before the book, so the gamble is still there. The switch is one conditioned ink choice and one route; removing them gives (c) |
| **Q2** | SC1 is the nudge's showcase (SHOWCASE_PLAN §2). Keep a nudge there, and in what form? | (a) `nudge: "summary"`: one nameless line, "You could settle 2 more of them now", with m1's guards. (b) `nudge: false`; SC6 keeps the coverage of `nudge: true`, and SHOWCASE_PLAN §2 says so. (c) Today's per-card nudge | **(a)**, as the reviewer also recommends, with (b) as the data-only fallback if R3-E1 slips. (c) tells the player which card is ready |
| **Q3** | SC6: the close keeps three channels (concern form, HaX's referral, review form). Fold the referral into the review form? | (a) Keep three channels; the confirm on top of the form at submit, pre-selection, clearer `closeRoute` (R3-6.3). (b) Fold: the review form's "Refer" option is the referral; HaX's list goes | **(a)**, as the reviewer recommends. Rev 3 keeps one confirm (it holds the irreversible close, so DL12 holds) and draws it over the form on the submit click (M-A), so the hidden confirm cannot come back and "Not yet" still means something (the outbox sends later). Revisit (b) only if blind check 3 still calls the close long |
| **Q4** | SC3: is a 120 s wait acceptable in a game that is meant to be "fun, not hard"? | (a) 120 s from the door, with the askers' offers and Osei's question to fill it. (b) 60-90 s. (c) No wait; tempt by reward alone | **(a)**, as the reviewer recommends. The check lane is shorter than the wait, so the wait is the fallback, not the main path, and a temptation needs a price. It now starts in the right place for every player (M1, M2). Tune by one number after blind check 3 |
| **Q5** (new) | SC6: may the concern form hide fact chips until their record is found (`showIf`), and drop `required`? | (a) Yes: chips appear as evidence is found, no named answer, per-chip reasons, a debrief note for a report HR cannot act on. (b) Keep all chips visible from the start, drop `required`, per-chip reasons only | **(a).** It is the real fix for "the chips give the facts away" (M8), and the form reads as the player's notebook. (b) is the fallback if R3-E2's `showIf` slips: one key per chip to remove |

No question blocks wave 1. R3-SC3 needs Q1 and Q4, R3-SC1 needs Q2, R3-SC6 needs Q3 and Q5. Until the owner answers,
packets build the recommended option.

---

## 6. Blind check 3: what to watch

The blind player gets no hint of these goals. The orchestrator reads the logs for:

- **SC3.** Does the player stop at the locked door, and for how long? Which lane do they take? Do they ask Osei who
  was in, and do they say why (HaX's signpost, or Wren's own story)? Does anyone in their notes look guilty who is
  not (Osei especially)? If they gamble and it backfires, do they go after Lunt's key before the van? If they wait,
  do they say something like "the box in my bag is the parcel" before the debrief? Does anyone try to call the case
  before the book, and how does the notes line read to them? Does "favour" read as said once? Target: the player
  names the temptation unprompted, and either names the near miss or is visibly hurt by the backfire.
- **SC1.** Does the player say they counted, and when? No "enough to decide about <name>" on the board, no
  "settled" from Dace, the summary line never points at one card, the case file opens on the first click.
- **SC6.** Does the player choose to post the notice? Do they open the concern form before finding anything, and
  how does the empty form read? Do they try a conclusion chip, and does its own line land? The number of steps
  between the concern form and the final send; the close confirm is seen over the form on the submit click, never
  behind it. Expect the "checklist" complaint to shrink, not vanish (§3.2 item 7).
- **Two fun worries from review round 2 (SC3), with the lever for each.** Neither is changed before the check; the
  logs decide.
  1. *The Pike gamble may be dominated.* The check lane costs one short talk with Osei and clears Wren but never
     Pike, so a player who checks ends with three members clear and one name: helping Pike is then knowingly
     helping the last suspect, not a temptation. The temptation survives only for a player who skips the check,
     and HaX's bark and the confirm's "Have you checked?" both nag that player. Watch: does the player name the
     temptation unprompted, and does anyone who checked still weigh Pike's offer? **Lever:** Q4's one number (a
     longer wait for the pass, e.g. 150-180 s) or a sweeter Pike reward (one reward field), so the gamble buys more
     time against a slower safe lane.
  2. *Elimination names Pike before the book.* The M4 gate stops the call, not the knowledge, so for a player who
     clears three members the parcel book is confirmation rather than discovery. Watch: does the player say "it's
     Pike" before the cupboard, and does the book or "(a small box)" still read as a payoff? **Lever:** gate Osei's
     answer on the forum as well as the door (her choice's condition gains `se_intel_sc3_bookkeeper_handle`, her own
     forum cell, `scenario.json.erb:161` and `:994`; one condition, and it also makes "check with someone you've
     cleared" literal), so Wren clears later and the elimination arrives nearer the book.
- **All.** The three "Keep" moments still come up in the player's own report.
