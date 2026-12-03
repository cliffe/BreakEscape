# Showcase blind-playtest fixes: SC1, SC3, SC6 (rev 2.2)

Design pass, 3 December 2026. This pass plans the fixes; it builds nothing. The sources are the three blind runs
(`/data/tmp/scratch/ded-bl/{sc1,sc3,sc6}/session.jsonl`, all calls right), `SHOWCASE_PLAN.md` §0, §2, §4 and §7,
the case sheets, the scenarios and the engine. Rev 2 answers review round 1 (`reviews/BLIND_FIXES_R1.md`,
d6dd18fb3); rev 2.1 answers round 2 (the "Round 2 (delta)" section, 85ccdfd9f); rev 2.2 answers round 3 (the "Round 3 (delta)" section, fa3f2acf2). Every line number in rev 2 was re-checked at branch head `ed23cb2d1`; packets re-read before they edit.

**The goal.** Each showcase must show its feature so that a newcomer feels it. SC1 is the board and counting, SC3 is
favours, and SC6 is the reporting channels. Fun and clear, not hard.

**Severity.** **High**: the feature or lesson does not land, or the game leaks the answer. **Medium**: the player
is confused or slowed, or the showcase feels unfinished. **Low**: polish.

**Rule kept.** Every engine change below is opt-in by a new field, or sits on a deduction-only path (the board, the
deduction strings, the debrief, the deduction lints). Scenarios without `social.deduction` see no change. Rev 2
changes **no server output**: the one server change in rev 1 (E2-e) is now scenario data (§2.1 step 4).

**Step counts.** Rev 2 counts every critical path by `SHOWCASE_PLAN.md` §0.5 (`:201-203`: talk, read, open, pick
up; a minigame is one plus its own steps) and, as SC2's sheet does (`SC2_CASE_SHEET.md:25`), **every confirm
counts**. The cap is 25.

---

## What changed in rev 2.2

Review round 3 (delta): 0 blockers, 3 majors, 5 minors. All data and ink; **no engine change**. The one server-side
data change is a `set_global` in Pike's `onBackfire`, which is scenario data and stays on the server.

| Finding | Rev 2.2 change | Where |
|---|---|---|
| **R3-M1** the taped-box credits line ships with `music.events` and names Pike's item | Both endings' line becomes "The drop parcel left the building with a member you helped." The packet audit now counts an item-specific line in **any** shipped field, conditioned or not | 2.1 step 3 audit, step 4 |
| **R3-M2** HaX's "that box" and Lunt's "a parcel" fit only Pike's item | Both name the event: HaX "The member you helped has just walked out, and pages are missing from the parcel book..."; Lunt's choice "[Someone I helped has just walked out, and the parcel book's been torn...]". Audit greps `box`, `charger`, `taped`, `keycard`, `card`, `parcel` | 2.1 step 3 |
| **R3-M3** the `favour_done` branch raced the unawaited favour tag | `sc3_developer_left` is set by Pike's server-only `onBackfire`. The client ink branch, `sc3_drop_walked` and the `sc3_drop_away` `VAR` in the askers' ink are removed. Halloway's `sc3_manager_left` is declared and mapped identically and never set (neither walk-out is client-driven). Packet checks whether `setVisible` fires while a chat is open | 2.1 step 3 |
| R3-m1 parity probe fails on the reward difference | Parity is "identical after swapping role and item tokens", with Halloway's guest-card hand-over the one accepted difference | bridge jobs |
| R3-m2 Lunt's key line repeatable; ink lacks the VAR | Once-guard `not sc3_pedestal_key_given`; `sc3_courier.ink` declares `VAR sc3_drop_away` and the guard | 2.1 step 3 |
| R3-m3 shelf variant contradicts the story | Variant cut | 2.1 step 3 |
| R3-m4 HaX pass barks lacked a named condition | Conditioned on `!globalVars.deduction_favour_sc3_manager && !globalVars.deduction_favour_sc3_developer` and its negation | 2.1 step 1 |
| R3-m5 Halloway's note lacked `globalVars.` | Prefix added | 2.1 step 4 |

---

## What changed in rev 2.1

Review round 2 (delta): 0 blockers, 2 majors, 6 minors. Everything below is data and ink; **no engine change and no
server change**.

| Finding | Rev 2.1 change | Where |
|---|---|---|
| **R2-M1** Pike's guilt shipped to the client, askers differ in shape | Both favour-askers get **identical data**: the same `favour_done` branch (`VAR sc3_drop_away`, `VAR sc3_drop_walked`), the same `setVisible` pair and the same declared globals, keyed on the NPC's own role (`sc3_manager_left`, `sc3_developer_left`), never on who is guilty. The branch fires for whichever favour the player took, and only if the drop has walked and nobody has left yet (`sc3_drop_away and not sc3_drop_walked`), so it is a runtime fact, not a data tell. Lunt's choice and reply and HaX's bark name nobody. A packet audit greps every client-served SC3 file for guilt-revealing strings, and the parity probe asserts identical shape | 2.1 step 3 (rewritten), bridge jobs |
| **R2-M2** the pedestal is a dead lead on the careful path | Lunt gets a refusal **before** the drop: `{not sc3_drop_away and not deduction_closed} [Can I see your scanner?]` leads to "Company kit. It stays docked unless something goes missing on my watch." After the drop the same slot becomes the neutral key line. Both are conditioned, so DL8 is unchanged. The careful bridge asserts the refusal | 2.1 step 3 |
| R2-m1 "lost" is softer | 2.1 step 3 says a lost Lunt leaves Halloway's favour as a second gamble under hidden stakes; `showcase-favours-lost` asserts her favour still clears her | 2.1 step 3, bridges |
| R2-m2 note condition, four tellings | The drop-away note gains `&& globalVars.deduction_outcome_sc3_developer === 'right_guilty'` and shrinks to "You named him, but too late". Pike's `debriefLine` and the credits line carry the rest; the `twistNote` stays | 2.1 step 4 |
| R2-m3 path table omits the locker trip | The table's Time column and the "pull" are corrected; if the blind replay shows nobody takes a favour, lengthen the pass to about 120 s (van at 180 s) | 2.1 table, §5 |
| R2-m4 IT pass data | New globals declared; the timer action is in the declared-grant shape; HaX's "sent you a pass" bark is conditioned on the cupboard still being locked | 2.1 step 1 |
| R2-m5 Halloway's note | Added, so the debrief notes are symmetric | 2.1 step 4 |
| R2-m6 3.1(f) wording | "[Not yet. I'll come back to it.]" lives in `referrals` (the hub entry shows it too) | 3.1(f) |
| Anything new | BF-SC3 greps its bridges and the case sheet for `lockpick`, including HaX's `start_tip` | §5 |

---

## What changed in rev 2

| Finding | Rev 2 change | Where |
|---|---|---|
| **B1** SC6 reveal never fires | The outbox and the status screen reveal on `sc6_review_done` (the boolean the form sets, `channels/scenario.json.erb:866-867`), not `sc6_review_form` (the answers object, `:138`, `:774`; `revealOnGlobal` needs `=== true`, `core/rooms.js:3081`, `:3094`). Bridge job 1 gains a "Not yet, then the outbox" variant | 3.1(c) |
| **M1** timer `unlock_door` is client-only | HaX's slow route gives a **temporary IT pass** by a timer `give_item` (a declared grant, `lib/break_escape/declared_grants.rb:12-14`), so the RFID check stays on the server. No timer `unlock_door` | 2.1 step 1 |
| **M2** favour cost told, not felt | The guilty favour now **costs effort and can lose evidence**: the torn pages come back only through Ezra Lunt's own pedestal key, which he hands over only once the drop has walked, and not at all once he has gone. The ending changes: the clean win needs the parcel caught. `noBlameAllRight` no longer claims "The drop is shut down". Waiting is made fair (asked from the first tip, 90 s, overlapping the reading) | 2.1 steps 1, 3, 4 |
| **M3** E2-b clashes with DL9 | E2-b dropped. SC3's `stakesHidden` keeps DL9's required opening "The stakes are not known." (`scripts/validate_social/deduction.rb:2734`, checked at `:2778-2785`). Engine default, `STAKES_TEXT`, fixtures A and C and the model test are untouched | 2.2 |
| **M4** `countOnly` leaks Thorne | `countOnly` dropped, and no derived board marker either. The player counts; Dace's nudge says so in one line that names no one and is said in every state. Only the post-close debrief changes | 1.2, E2-d |
| **M5** DL44 too wide | DL44 fires only when a menu of two or more suspects' verdict choices hides names by verdict **and** a JSON trigger or event mapping writes a verdict of the other kind for those suspects. Fixtures A to D, the six showcases and eh_lodge were each checked; only SC6 matches today | §4 DL44 |
| **M6** no implementation review | New step 2: one Opus review (opus55) of BF-E1, BF-E2 and BF-L before the showcase packets | §5 |
| m1 DL42 scope | DL42 covers grants with no hint and does not exempt readable text; hit list and owners given; SC6's list fixed (`sc6_contract_board` in; the noticeboard is a choice) | §4 DL42, 3.3 |
| m2 DL43 on fixture D | Named in BF-L's proof as a true positive, handed to fixture D's owner | §4 DL43 |
| m3 E1-a string owner | The string lives in `deduction-strings.js`, added by BF-E2; BF-E1 reads it with a literal fallback | §4 E1-a |
| m4 E1-a ordering | Pre-scan the list before its grants run; tests for click 1 and click 2 | §4 E1-a |
| m5 SC1 keypad text | The outside panel gets an `observationVariants` entry; the log names no code for either entry | 1.3(b) |
| m6 SC1 kind word | The desk's and cases' locked text points at Mrs Ashdown | 1.3(a) |
| m7 SC3 lopsided pointers | Halloway and Pike say the same line about the same record | 2.5 |
| m8 SC3 `start_tip` | "The key to those records is behind the IT cupboard door" | 2.1 step 1 |
| m9 `declinedLine` "asked too" | Now a debrief note gated on `sc3_developer_asked` (set by Pike's ask, `sc3_developer.ink:40`) | 2.1 step 4 |
| m10 Pike vanishes mid-line | Pike says goodbye and ends the conversation before he is hidden; the bridge asserts the order | 2.1 step 3 |
| m11 SC6 is 26 | One step trimmed: HaX's concern reply opens the list directly (back to 25). SC1 is 18 with the call's confirm counted | 3.1(f), §1 |
| m12 blind replay model | Sonnet | §5 |
| m13 SC3 wait | Offered from `start_tip`, 90 s, overlapping the PC and floor plan; the van timer and the real-time bridge wait recorded | 2.1 step 1 |
| m14 drift, simpler E2-a | Lines re-cited at `ed23cb2d1` (here DL41 is at `:3552` and DL40 at `:3575-3596`). E2-a rewrites `boardIntro` and shows it only when the call can be made | 1.5, §4 |
| m15 shared `deduction_case.rb` | No BF packet edits it now. If the owner restores rev 1's E2-e, BF-E2 uses the brief's index-only patch | §4 E2 |

---

## 1. SC1 "The Last Course" (`showcase_deduction_board`)

What the run showed (seq numbers are from the SC1 session). The tester marked from the board, read the keypad log,
the tablet photo and the vanity case, and never opened the briefcase. They finished on "10 of 12". The missing two
were Thorne's `in_corridor` and his `business_gain`. The inspector's car arrived on its timer at seq 235. The board
was then opened at seq 245, and it showed "Make the call" under an intro line that said "Your marks are notes;
nothing counts until you act on it".

| # | Finding | Real or by design | Smallest fix | Sev |
|---|---|---|---|---|
| 1.1 | "Poisoner (Poisoner)" | Being fixed in the engine (`sameWord`, `deduction-model.js:264`) | None here | — |
| 1.2 | "10 of 12", felt unfinished | **By design, but nothing signals it.** Thorne's `in_corridor` (`board/scenario.json.erb:817-831`) has only Dace's after-close route (`sc1_inspector.ink:113-115`), so before the close it can only be worked out by count. That count is the headline "aha" (plan §2). `business_gain` *is* findable (the briefcase route, place "the agreement in the briefcase", `:976-978`), but the count had already settled it | **Rev 2: no board marker of any kind.** A declared `countOnly` flag would tell the client, before close, which unearned cell has no record, and in SC1 that cell is the poisoner's (R1 M4). A derived "worked out by count" marker would do the count for the player and point at the same cell. So the player counts. **Ink:** Dace's nudge knot (`sc1_inspector.ink:66-88`, rewritten by 1.6) ends with one line, said in every state, naming no guest, room or time: "One more thing. You won't find every clue in this house written down. Where the profile says how many did something and you've placed the rest, whoever's left is your answer. Count it." Her phone hub's `[Who can I settle yet?]` answer (1.6) says the same line. It must not mention the landing, the corridor or nine o'clock (rev 1's "Nobody saw who was on that landing" leaned on the one unwitnessed corridor cell). **Engine (E2-d, debrief only):** see §4 | Medium |
| 1.3 | The keypad, tablet and study codes are handed over in the open, so the locks felt decorative | **Partly by design.** SC1 teaches the board, not locks. The gates exist for DL8 and to put the study before the tablet. But two things make them hollow: the start lockpick (`:39-48`) opens the desk and both cases, so Ashdown's kind word, the one witness-influence lever, never matters; and the code from Dace is used without any consequence | **Data.** (a) Remove the lockpick from `startItemsInInventory`. The desk key from Ashdown's kind word (`sc1_housekeeper.ink:40`, `:91-101`) becomes the only route to the desk and the cases. No clue is lost: Ashdown also gives Pellow's `in_corridor`, and the briefcase clue is count-decidable. The kind word is always offered and never blocks progress (R1 m6), so the desk's and both cases' `lockedMessage` points at her: "Locked. Mrs Ashdown keeps the house keys." (b) The study code teaches that a log records *when*, not *who*. The keypad log's message (`:665`) ends: "Last used before you: 21:01. Then 21:14: you. The panel keeps times only: not which code, and not who typed it." Neither entry names a code, so nothing invites "whose code was 21:01?" (R1 m5). The outside panel's text (`:631`) stays for the first look, and gains an `observationVariants` entry on `sc1_study_seen` (`:202`, set by `t_sc1_study_seen`, `:290-295`): "The keypad's little screen: 'Last code used: 21:14'. That was you." (c) The sticky note stays. Dace's "that's how half my burglaries start" (`sc1_inspector.ink:92`) is the joke and the lesson | Medium |
| 1.4 | The kettle and the tray are pointless pickups | **Real.** They are room-map decor cups and a kettle dispenser (`core/rooms.js:2936-2955`, `systems/dispensers.js:35-41`, `consumables.js:83-91`). In a `disableAttacks` mystery they look like leads and do nothing | **Engine (E1-c):** an opt-in scenario key `"ambientConsumables": false`, read where the decor cup is placed (`rooms.js:2939-2944`; the cup stays scenery with no pickup) and by the dispenser setup (the kettle is plain scenery). **Data:** SC1, SC3 and SC6 set it (the SC3 tester also tried `sc3_floor_office-misc-cup_9`) | Low |
| 1.5 | "Make the call" appears before Dace arrives, then a second "Confirm the call", with no gating text | **Real, three gaps.** (a) Before the car, the board falls back to the generic `notesHowFinal`, "The call comes later" (`deduction-strings.js:88`), and never says it waits for Dace. (b) After the car, the intro still says "nothing counts until you act on it" (`boardIntro`, `:121`, chosen at `deduction-model.js:274`) right above a live button. `boardIntro` is shown only outside notes mode, so that wording is wrong everywhere it appears (R1 m14). (c) The arrival is a toast only (`t_sc1_car`). The two-step make-then-confirm is **by design** (the warned confirm, P-l), but `makeCall` and `confirmCall` are not in `OVERRIDABLE_KEYS` (`deduction-strings.js:16-21`) | **Data:** `strings.notesHow`: "The call is made here once Inspector Dace arrives. Until then your marks are notes." The task title becomes "Make the call when the inspector arrives". `makeCall` "Name the poisoner", `confirmCall` "Give Dace the names". **Engine (E2-a):** `boardIntro` is rewritten to "Check each suspect against what to look for. Mark everyone, then make the call below." and shown only when the call can be made (`canSubmit`); a closed board shows no intro line. `makeCall` and `confirmCall` join `OVERRIDABLE_KEYS`. **Lint DL43** (§4) | Medium |
| 1.6 | Dace's phone options are oddly phrased | **Real.** "Read me what's on your board." (`sc1_inspector.ink:49`) is the player asking Dace to read *their* board. "I'm ready. Get here as fast as you can." (`:52`) reads oddly when she is already on her way. The nudge gives four near-identical "Don't name X on a hunch" lines (`:66-88`) | **Ink:** `:49` becomes "[Let me read you my board.]". `:50` becomes "[Who can I settle yet?]". `:52` becomes "[I'm ready for you. Come now.]". `:53` becomes "[Talk later.]". The nudge says one short line per guest ("Pellow: settled." / "Pellow: not yet."), always in the same guest order, then 1.2's count line | Low |

Also from SC1's debrief (seq 271): "Rightly left alone: 3, 0 with a reason" reads like missed homework. See E2-c.

**SC1 step count:** 18 (the sheet's 17 plus the call's confirm, by the every-confirm rule). 1.3(a) adds nothing:
the kind word and the desk key were already on the path.

---

## 2. SC3 "Hot Desk" (`showcase_deduction_favours`): make a favour matter

What the run showed (seq 198-312). The tester **lockpicked the reception drawer at once** (the start lockpick,
`favours/scenario.json.erb:31-40`, which HaX recommends at `sc3_hax.ink:33-37`). That read the parcel book and
cleared Halloway by records. They then did Halloway's favour, which by then cost nothing and told them nothing new.
Pike's favour, the only one that backfires, was never on the table. The master key, the drawer and the pedestal
went unused, so they went unexplained.

### 2.1 The redesign (finding 1, **High**)

The owner's S4 rule: a favour always pays its reward, and `onBackfire` runs only for a guilty suspect
(`deduction_case.rb:500-503`). The reward already tempts: `#deduction_favour` earns **every cell of the asker**
(`:496`), so a favour settles that person at once. Rev 2 makes it a real gamble:

| Path | Time | What it costs |
|---|---|---|
| **Wait** for HaX's IT pass | about 90 s, asked at the start, overlapping the PC and floor plan | nothing; the slow, safe way |
| **Halloway's favour** (she is clear) | no wait, but a trip to the lockers for the item (`sc3_spare_keycard`) | nothing |
| **Pike's favour** (he is guilty) | no wait, but a trip to the lockers for the item (`sc3_charger_box`) | two torn pages; getting them back takes a walk, a talk and a key from Lunt, and is impossible once Lunt has gone; the drop walks out; the clean win is lost |

At the moment of choice Halloway and Pike look the same on the board (DL8 table, `SC3_CASE_SHEET.md:554`: both
open at 2 of 3). That is the honest risk, and the verdict stakes stay **hidden**.

**What the pull is (R2-m3).** Both favours need a locker trip, and the wait overlaps the reading, so a favour saves
little or no time. The pull is the asker's whole card at once (`deduction_case.rb:477`, `:496`), and the confirm says
so ("you'll see everything about <Name>"). The blind replay records whether the tester takes a favour; if nobody
does, lengthen the pass wait to about 120 s (the van timer is at 180 s).

1. **Make waiting fair, and the favour the fast way in (data).**
   - Remove the lockpick from `startItemsInInventory` (`:31-40`). The drawer opens only with the master key in the
     IT cupboard (`:707-720`).
   - The cupboard (`requires: "sc3_it_card"`, `:683`) has three ways in: Halloway's guest card (`:330-338`),
     Pike's server-run `unlock_door` reward (`:1274-1278`, run by `deduction_case.rb:580`), and HaX's **temporary IT
     pass**.
   - **The IT pass (R1 M1).** A timer `unlock_door` is client-only and the server would refuse the room
     (`apply-actions.js:349-371`; `games_controller.rb:600-616`). Instead, a new timer `sc3_it_pass_timer`:
     `startOnGlobal: "sc3_hax_cupboard_asked"`, `delayMs: 90000`, `cancelOnGlobal: "deduction_closed"`, actions
     `{ "type": "give_item", "item": { "type": "keycard", "id": "sc3_it_pass", "name": "Temporary IT pass",
     "takeable": true, "opens_lock": "sc3_it_card", "observations": "A day pass from building IT. Opens the IT cupboard." } }`
     (the declared-grant shape, `declared_grants.rb:48-56`; R2-m4), then
     `set_global sc3_it_pass_sent true`. A timer `give_item` is a declared grant the server accepts
     (`declared_grants.rb:12-14`, `games_controller.rb:3968-3982`), so the RFID check stays on the server. HaX gets a
     phone bark mapping on `sc3_it_pass_sent`: "Building IT have sent you a pass for the cupboard. It's in your kit."
     The bark is conditioned on `!globalVars.deduction_favour_sc3_manager && !globalVars.deduction_favour_sc3_developer`
     (no favour taken yet: both favours open the cupboard; R3-m4); with that false, the bark says "Building IT sent a pass
     anyway. It's in your kit, if you need it." `sc3_hax_cupboard_asked`,
     `sc3_it_pass_sent`, `sc3_drop_away`, `sc3_manager_left` and `sc3_developer_left` are all
     declared in `globalVariables` (R2-m4).
     The 90 s wait is enforced by the client only (a declared grant can be claimed early); the case sheet records
     that this is accepted under the cheat policy.
   - **Asked from the first tip (R1 m13).** HaX's `start_tip` (`sc3_hax.ink:33-37`) loses the lockpick line and says:
     "The floor plan on the wall first, then the members' PC. The key to those records is behind the IT cupboard door
     (R1 m8). I can get building IT to send you a pass; it takes a minute or two. Or someone here will open it for a
     favour." A new hub choice `[Get me a pass for the IT cupboard.]`, offered from the start and hidden once asked,
     sets `sc3_hax_cupboard_asked` ("On it. Keep reading; I'll buzz you."). So the wait runs while the player reads
     the floor plan and the PC.
   - The van timer (`:293-305`, 180 s) lands soon after the pass; that tension is good, and the sheet records it.
   - DL8 is unchanged: the lockpick never counted (`lock_open?` matches `id`, `key_id` and `card_id`,
     `deduction.rb:2077-2088`), and timers are outside `opening_items` (`:2045-2054`). The packet re-runs
     `--strict-social --no-graph` and pastes the opening table.
2. **Make the cost visible before the choice (ink and data).**
   - HaX's warning (`sc3_hax.ink:16-17`) names the price: "A favour for the Collector costs you. They'll use it to
     clean up: pages go missing, and the drop walks out the door."
   - Both hand-over confirms (`sc3_manager.ink:60-64`, `sc3_developer.ink:57-61`, same shape, P-e) say what the
     player gets and what they risk: "Hand it over and you'll see everything about <Name>. If <Name> is the
     Collector, this helps the drop. Hand it over now?" The safe "Not yet." stays first.
   - Each ask names its reward (SO-S4): "and the master key for the drawers hangs in there".
   - `disclosure` stays **`hidden`** (`:1233`). SC3 is the only showcase that covers `hidden` and `twistNote`
     (coverage table, plan §8). The verdict stakes stay hidden; only the favour's price is told, in the story.
3. **Make the cost felt when it lands (data and ink).**
   - **Torn pages (unchanged).** The `onBackfire` list (`:1284-1311`) keeps its two tampers. Because the favour has
     just earned Pike's own parcel cell, both fall on innocents' parcel cells (first unheld; the list puts Halloway's
     and Osei's first).
   - **Getting them back costs real effort, and can be lost (R1 M2).** Today the scanner sits in the corner pedestal
     (`:556-590`) behind the same master key on the same floor, so recovery is one click. Rev 2 gives the pedestal
     its own lock: `requires` (`:577`) becomes `sc3_pedestal_lock`, and Ezra Lunt carries the only key
     (`itemsHeld`: `{ "type": "key", "id": "sc3_pedestal_key", "name": "Ezra's pedestal key", "opens_lock":
     "sc3_pedestal_lock", "takeable": true }`). In `sc3_courier.ink`, a choice
     `{sc3_drop_away and not sc3_courier_released and not sc3_pedestal_key_given and not deduction_closed} [Someone I helped has just walked out, and the parcel book's been torn. Can I see your scanner?]`
     leads to "Torn? I signed half of that book in. Here, my pedestal key. The scanner logs every signature."
     `#give_item:key` (Halloway's hand-over shape, `sc3_manager.ink:71`). It names no one and genders no one (R2-M1).
     The line is **conditioned**, so DL8's
     `freely_given` (`deduction.rb:2064-2075`) does not count the pedestal as an opening room. Before the drop,
     Lunt's `ask_shelf` pointer (2.5) names the scanner, and the pedestal's locked text says "Ezra's pedestal. His
     key, not the master." So: a careful player never needs the scanner (the parcel book does it); a player who
     backed Pike must find Lunt, ask, take the key, open the pedestal and take the scanner (about five
     interactions); and a player who already let Lunt go (`release_go`, `sc3_courier.ink:46-48`) has lost that
     record, but not the game: Halloway's favour still earns her whole card (`fade_check: false`,
     `deduction_case.rb:496`), so settling her is a second gamble under hidden stakes (no `guiltyCount`;
     `signed_drop` and `drop_handle` both count 2, R2-m1). The cost is real, and there is a way out. `t_sc3_scanner`
     (`:273-290`) and its four-cell grant are unchanged; its `place` becomes "Ezra Lunt's scanner". P-k holds:
     the tamper's recovery route is still the scanner.
   - **No dead lead on the careful path (R2-M2).** Lunt's pointer and the pedestal's text tell the careful player
     there is a key, so Lunt must answer when asked. Before the drop he gets one more choice, conditioned
     `{not sc3_drop_away and not deduction_closed} [Can I see your scanner?]`, that refuses and says why: "Company
     kit. It stays docked unless something goes missing on my watch." That closes the lead and foreshadows the
     unlock. After the drop the same slot is the neutral key line above (the two conditions are exclusive, so only
     one shows). Both are conditioned and grant nothing, so DL8 is unchanged. The careful bridge asserts the
     refusal.
   - **Whoever's favour backfires leaves, set on the server (R1 m10, R2-M1, R3-M3).** The server withholds
     `onBackfire` because it says who is guilty (`deduction_case.rb:484-486`, `PUBLIC_FAVOUR_KEYS`, `:28`), but ink,
     `eventMappings` and globals are client files. So the client data is the same for both askers and keyed on **the
     NPC's own role**, never on guilt, and **no client-side ink decides who leaves** (rev 2.1's `favour_done` branch
     raced the unawaited `#deduction_favour` tag, `chat-helpers.js:799-806`, and a slow answer could send the innocent
     asker out):
     - Pike's `onBackfire` (server-only) gains `{ "type": "set_global", "key": "sc3_developer_left", "value": true }`
       beside `sc3_drop_away`. The server sets it only for the favour that backfired. Halloway's favour never backfires,
       so her `sc3_manager_left` is declared, mapped and never set: identical client shape, and the walk-out is
       server-driven for both or for neither. Nothing is awaited by the client.
     - **No** `VAR sc3_drop_walked`, **no** `sc3_drop_away` `VAR` and **no** walk-out branch in either `favour_done`
       knot: the two knots stay as they are apart from the reward lines.
     - Both NPCs get the same farewell bark mapping on their own `sc3_<role>_left` ("Cheers. I'll be off, then.") and the
       same `setVisible: false` pair: on the global change once the chat has closed, and on `room_entered:sc3_floor`
       with that condition. Both globals are declared. **Packet check:** whether a mapping's `setVisible` on a global
       change fires while the asking chat is open (effects run with it open, `deduction-runtime.js:967-969`). If it
       does, hide only on the next `room_entered` and on the conversation's end, and the bridge asserts the farewell
       shows before the NPC goes.
     - What a file-reader learns is only that a favour can let the drop loose, which the HaX warning already says. Who
       it happens for is a runtime fact (what the server's `onBackfire` set).
   - **HaX's bark (R3-M2)** on each `_left` global (two mappings, the same text) names the event, not the item or
     anyone: "The member you helped has just walked out, and pages are missing from the parcel book. Ezra's scanner
     keeps its own record, if he's still about." **Lunt's choice** reads "[Someone I helped has just walked out, and the
     parcel book's been torn. Can I see your scanner?]" and he answers "Torn? I signed half of that book in. Here, my
     pedestal key. The scanner logs every signature." This replaces the earlier "walked out with a parcel" wording, which
     only Pike's item fitted. Lunt's key line carries a once-guard `not sc3_pedestal_key_given` (a declared global set on
     the line), so it cannot be taken twice (R3-m2), and `sc3_courier.ink` declares `VAR sc3_drop_away` and
     `VAR sc3_pedestal_key_given`.
   - **The shelf variant is cut (R3-m3).** The shelf is "Empty today" (`erb:552`) and the parcel left it on Tuesday, so
     "a parcel sat here a minute ago" would be false. HaX's bark already says what happened.
   - **Packet audit (R2-M1, R3-M1).** Grep every client-served SC3 file, **conditioned or not** (the story JSON, ink
     JSON, `eventMappings`, `globalVariables`, observations, `itemsHeld`, `music.events` and their credits, both endings),
     for a string or condition that only one asker can reach, or that names a suspect or an item that only one asker
     carries. **An item-specific line in any shipped field counts as a tell**: a condition hides a line at runtime, never
     its text, and the bootstrap filters only `flags`, `acknowledgedClues`, `accountProfiles`, `roles` and `credentials`
     (`game.rb:2745-2766`). Grep the shipped SC3 text for `box`, `charger`, `taped`, `keycard`, `card` and `parcel` near
     `_left` or `sc3_drop_away`. Item-specific telling lives only in server-only fields (Pike's `debriefLine`,
     `debrief.notes`, `closingLine`).
4. **The ending reflects it (data, no engine change).**
   - `strings.noBlameAllRight` (`:1319`) loses "The drop is shut down": drop the override, so the engine default
     "Every call matched the evidence." (`deduction-strings.js:205`) shows on both paths.
   - Two `debrief.notes` on `sc3_developer` (notes are filtered on the server by their condition,
     `deduction_case.rb:152-154`, and shown on that suspect's row, `deduction-model.js:555`):
     - `globalVars.sc3_drop_away && globalVars.deduction_outcome_sc3_developer === 'right_guilty'` (the outcome
       value, `deduction_eval.rb:464`; R2-m2): "You named Dario Pike, but too late." The rest is told once each, by
       Pike's `debriefLine` (`scenario.json.erb:1312`, shown as a backfired favour, `deduction-model.js:602-610`) and
       the credits line, so the note is only the outcome-specific half.
     - `!globalVars.sc3_drop_away && globalVars.deduction_outcome_sc3_developer === 'right_guilty'`: "You named Dario
       Pike before the parcel moved. The drop is shut down."
   - **The dodged bullet (rev 1's `declinedLine`, now data; R1 m9).** A third note on `sc3_developer`, condition
     `globalVars.sc3_developer_asked && !globalVars.deduction_favour_sc3_developer` (the ask sets the first,
     `sc3_developer.ink:40`; the server writes the second on a favour, `deduction_case.rb:497`): "Dario Pike asked
     you a favour too. His charger box was the drop parcel. Fetching it would have cost you two pages of the parcel
     book, and the drop would have walked out with him." A player who never met Pike sees nothing. Notes come only
     in the post-close reveal (`deduction_case.rb:144-161`), so nothing leaks, and no engine change is needed.
   - **Halloway's note (R2-m5).** On `sc3_manager`, condition `globalVars.sc3_manager_asked && !globalVars.deduction_favour_sc3_manager` (the `globalVars.` prefix, as the other notes; R3-m5):
     "Wren Halloway asked a favour too. It would have cost nothing: she was clear." With Pike's, this completes the
     closing line's lesson and keeps the notes symmetric. `sc3_manager_asked` is declared and set by her ask, as
     `sc3_developer_asked` is.
   - Credits (`:100-113`): "Every call was right." gains `"condition": "!globalVars.sc3_drop_away"`; with the drop
     away it reads "You named the Collector. The parcel was already gone." The taped-box credits line (`:110-113`, `:151-154`) goes: in both endings, with the drop away, it reads "The drop parcel
     left the building with a member you helped." (R3-M1; it names no item.)
   - `twistNote` (`:1234`) becomes "A favour for the wrong member cost you two pages of the parcel book, and the drop
     walked out with him."
   - `closingLine` (`:1322`), last sentence (R1 M2): "And a favour's reward is the same whoever asks: it could not
     tell you who was guilty. Only what happened afterwards did."

**What stays true.**
- P-e: both asks open on the floor-plan batch, both rewards reach the cupboard, and the confirms have the same shape.
- P-k: the tamper list and the recovery through the scanner stand; only the scanner's lock and who holds the key
  change.
- DL8: the opening table (Lunt clear, Osei clear by count, Halloway and Pike open) and the accepted one-place warning
  on the reception drawer (`SC3_CASE_SHEET.md:563`) stand. Lunt's key is on a conditioned line.
- Critical path, careful route: about 15 by the every-confirm rule (the lockpick's pick goes; HaX's pass ask and
  picking up the pass come in). The packet recounts in the sheet.
- Bridge jobs: `showcase-favours` (careful) asks HaX at the first tip, waits for the pass **in real time**
  (there is no timer fast-forward in the bridge), and asserts Lunt's refusal before the drop (R2-M2); a **parity
  probe** asserts that both askers' ink is identical after swapping the role and item tokens, with Halloway's guest-card hand-over (`sc3_manager.ink:66-72`, `sc3_has_spare_keycard`, `sc3_keycard_returned`) the one listed, accepted difference (the reward differs by NPC, not by guilt; R3-m1), and and that both have
  the same `setVisible` and bark mapping shapes, as SC6's job 1 step 2 does (`SC6_CASE_SHEET.md:602`; R2-M1); `showcase-favours-backfire` asserts the farewell line, then Pike
  hidden (whether the hide waits for the chat to close, per the `setVisible` check), the bark, Lunt's key line (once only) and the recovery, and the drop-away debrief note and credits
  line; a new `showcase-favours-lost` releases Lunt first, takes Pike's favour, and asserts Lunt's key line is
  absent, then takes Halloway's favour and asserts it still clears her (R2-m1); a new `showcase-favours-declined` asks Pike, does not fetch, and asserts the dodged-bullet note.

### 2.2 The other SC3 findings

| # | Finding | Real or by design | Smallest fix | Sev |
|---|---|---|---|---|
| 2.2 | "The stakes are not known" read as a placeholder | **Real.** The override (`:1316`) opens with the engine default (`deduction-strings.js:50`), which DL9 requires as its prefix (`deduction.rb:2734`, `:2778-2785`) | **Data only (R1 M3):** `stakesHidden` becomes "The stakes are not known. HaX is keeping them quiet until the end. One thing he did say: a favour for the Collector costs you evidence." The engine default is unchanged (fixtures A and C and `social-deduction-board-model.test.mjs` keep passing) | Medium |
| 2.3 | The floor plan grants its clue silently | **Real.** It is a `notes` object with `readable: false` whose `triggerOnInteract` (`:424-450`) runs and returns (`interactions.js:1203-1205`). The text is a hint toast that fades (`apply-actions.js:372-384`), and re-clicking shows no panel | **Engine (E1-a)** and **lint DL42** (§4). **Data:** its hint gets `"display": "panel"` | Medium |
| 2.4 | The master key, the locked drawer and the pedestal are never explained | **Real.** The only explanation is the favour reward's tip (`:994-1000`), and it arrives after the player has used it | **Data:** the drawer's `observations` becomes "The reception drawer, where the parcel book lives. Locked; the master key for the drawers hangs in the IT cupboard." The pedestal's becomes "Ezra's corner pedestal. His courier scanner docks here and logs every signature. Locked: his own key, not the master." Noticeboard rule 1 adds "...booked in the parcel book in the reception drawer". 2.1's asks name the master key | Medium |
| 2.5 | "Seen anything odd on the post shelf?" is a dead end on every NPC | **Real.** Each `ask_shelf` is a guarded line that goes nowhere (`sc3_manager.ink:31`, `sc3_developer.ink:28`, `sc3_bookkeeper.ink:18`, `sc3_courier.ink:30`) | **Ink:** keep one guarded line each (P-g), then one **non-granting pointer to a record** (SO-S12). **Halloway and Pike say the same line about the same record (R1 m7):** "Ask the parcel book. It's in the reception drawer, and the master key's on the IT cupboard hook." Osei: "When reception's empty I sign parcels in myself. It all goes in the book." Lunt: "My scanner logs every signature. It's docked in my pedestal; I keep the key." None grants a cell, so P-b holds | Low |
| 2.6 | The optional "What rules them out?" field felt unfinished | **Real.** The fieldset renders even when the cleared suspect has no shown cells (`deduction-view.js:303-315`). Nothing says what it is for | **Engine (E2-c):** no fieldset when `held` is empty. The legend becomes "Which clues clear them? (optional: your debrief checks them)" (`deduction-strings.js:70`). The summary drops ", <reasoned> with a reason" when the count is 0 (`:139`) | Low |

---

## 3. SC6 "Referral" (`showcase_deduction_channels`)

What the run showed (seq 300-490).
- The tester submitted the **review form before the concern**. That wrote three trust verdicts. They said "Not yet",
  then filed the concern, then opened HaX's list, which now offered only Callum.
- They tried the outbox, the status screen and the board marks, and needed about 15 steps to find the close.
- They pressed POST on the simulation console, and nothing happened.
- They re-clicked the gateway and read only toasts.

| # | Finding | Real or by design | Smallest fix | Sev |
|---|---|---|---|---|
| 3.1 | The close flow has too many overlapping steps | **Real.** Five surfaces can be used in any order: board marks (notes), the concern form, HaX's list, the review form and the outbox, plus a status screen. The footer `closeRoute` (`:1395`) points at the outbox, which is the fallback | **Data: one ordered pipeline**, enforced and signposted. (a) The review PC (`:758-775`) gets `minigameData.requiresGlobal: "sc6_referrals_done"` with `lockedMessage` "HR wants the facts and your referrals first: the concern form, then HaX's list." Engine one-liner **E1-d**: the `coverage_decision_form` branch (`interactions.js:1785`) returns before the generic gate (`:1907-1918`), so it gets a copy of that gate. (b) HaX's `ref_close` (`sc6_handler.ink:136-138`) sets `sc6_referrals_done` (VAR plus a scenario global). (c) **(R1 B1)** The outbox (`:996-1016`) and the status screen (`:898-902`) get `revealOnGlobal: "sc6_review_done"`, the boolean the form sets (`:866-867`), so they appear once the form is in, as the fallback after "Not yet" (the form's own confirm, `t_sc6_review_done`, `:281-297`, fires only on a change and does not come back). Not `sc6_review_form`, which holds the answers object (`:138`, `:774`) and never equals `true` (`core/rooms.js:3081`, `:3094`). (d) `closeRoute` becomes "How this case closes, in order: 1. Send HR the facts on the concern form. 2. Refer names through HaX. 3. The review form for everyone else, then Send to HR." `closeHint` (`:1394`) points at the review form's confirm, and adds "or the outbox, if you said Not yet". (e) `strings.notesHow`: "Calls go through HR: facts on the concern form, names through HaX, the rest on the review form." (f) **(R1 m11)** The path was 26, not 25: "Yes, refer Callum" (`sc6_handler.ink:84`) is a confirm the sheet did not count. Trim one step: HaX's `concern_reply` (`:66-71`) opens the name list directly, with "[Not yet. I'll come back to it.]" as the list's first choice (safe first; R2-m6: it lives in `referrals`, so the hub entry shows it too, which is fine; a diverted knot cannot add a choice for one entry without a flag), so "Go through the names." goes. Back to **25**: 16 Refer Callum, 17 Yes, 18 That's everyone | **High** |
| 3.2 | HaX's name menu offered only Callum, so the answer showed before the commitment | **Real (a sequencing leak).** Each name is hidden once `deduction_verdict_<s>` is set (`sc6_handler.ink:75-78`). The review form had already written three trust verdicts (its triggers, `:229-279`), so the one name left read as the game's answer | **Data:** 3.1(a) puts the referral list before any other verdict channel. **Ink:** keep all four names visible (conditioned only on `not deduction_closed`). A name already called diverts to "<Name>'s call is already with HR." (checked in the target knot on `sc6_referred_<s>` or a verdict set). **Lint DL44** (§4) | **High** |
| 3.3 | The gateway console and the contract pinboard grant by toast only; no readable text, and re-clicking shows nothing | **Real.** The same pattern as 2.3: `sc6_gateway` (`:1048-1075`) and `sc6_contract_board` (`SC6_CASE_SHEET.md:80`) grant through a hint toast. The noticeboard (`:567-592`) grants nothing (it sets `sc6_test_note_sent`), so DL42 does not flag it (R1 m1) | **Engine (E1-a)** and **lint DL42**. **Data:** the gateway's and the contract pinboard's hints get `"display": "panel"`. The noticeboard's hint gets it too, by choice, so a player can re-read what the team was told | Medium |
| 3.4 | Joss says "Is this about the email?" before any email is sent | **Real.** `ask_week` is unconditioned (`sc6_intern.ink:27-30`) | **Ink:** the line sits under `{ sc6_pack_visited: ... }` (declare the VAR). Before the send, Joss says "Busy! I'm learning the brand guide. It has rules about the rules." | Low |
| 3.5 | Every NPC gives the same "I don't count my emails" line | **Real, over-applied P-g.** P-g asks one shared construction between a clear and a guilty suspect, not all four (`sc6_designer.ink:28`, `sc6_admin.ink:29`, `sc6_lead.ink:29`, `sc6_intern.ink:29`) | **Ink:** keep it for Reyes and Baird only (P-g holds). Whitlock gets "Mostly the client. I send them more than I send my mum." (true, and no tell: her contract explains it). Joss gets 3.4's lines | Low |
| 3.6 | The simulation console's POST button seemed to do nothing | **Real.** `command_board` always draws the incident timeline and a free-text "LOG ACTION / POST" bar (`command-board-minigame.js:275-303`). A status-only board has nothing to post to | **Engine (E1-b):** `commandBoard.statusOnly: true` hides the timeline column and the entry bar, and the status list takes the full width. Inert unless set. **Data:** the console (`:620`) and the status screen set it | Low |
| 3.7 | The "Not yet" confirm mentions HaX before the player can refer through him | **Real.** The review form's confirm text (`:289-292`) assumes the referral step; it could fire first | **Data:** fixed by 3.1(a) (the form opens only after referrals). The text is also tightened: "Send the review to HR? Anyone marked 'Referred' without a referral is recorded as no further action." The outbox's text (`:1011`) is unchanged | Medium |

**SC6 bridges.** Job 1's order becomes concern, then HaX (straight to the list), then the form. Job 1 gains a
"Not yet" variant (R1 B1): submit the form, decline its confirm, assert the outbox and the status screen appear, and
close from the outbox. `-overlap` and `-uncalled` follow the gate.

---

## 4. Engine-wide fixes and lints

**E1, world (one Sonnet packet; `interactions.js`, `apply-actions.js`, `command-board-minigame.js`, `rooms.js`,
`dispensers.js`).**
- **E1-a. A clue object must stay readable.** An **opt-in panel plus a lint**, not an always-on engine readout.
  - A `hint` action gains `"display": "panel"`. With it, the hint opens the examine layout that `readDisplay` and
    `observationDisplay: "gameDisplay"` already share (`gameDisplayParts`, `interactions.js:836-850`, `:887-888`),
    titled with the hint's `title`, with the object's `observations` and the hint's `message`. It is not a toast
    (`apply-actions.js:372-384`).
  - Because `triggerOnInteract` re-runs on every click (`interactions.js:1203-1205`), re-interacting re-shows the
    panel. When every fact the same list grants was **already held before this click**, the panel adds one line.
  - **Ordering (R1 m4).** The `hint` case sees only its own action. So `applyActions` pre-scans the list for
    `grant_fact` / `grant_facts` **before** any action in it runs, records whether all were already held, and
    passes that to the hint. Tests: on click 1 the panel has no "already" line and the "Noted: n clues" toast shows
    (`deduction-strings.js:62-65`); on click 2 the line shows and no grant toast does.
  - **String owner (R1 m3).** The line, `clueAlreadyHeld: 'Noted: already in your case file.'`, lives in
    `deduction-strings.js` and is added by **BF-E2** (that file's only editor). BF-E1 reads it through the strings
    module with that literal as a fallback, so the two packets still run in parallel.
  - Why opt-in: an always-on change would turn every `hint` in every mission into a modal. A plain toast is right
    for many beats (SC1's car, HaX's barks).
- **E1-b.** `commandBoard.statusOnly` (3.6).
- **E1-c.** The scenario key `ambientConsumables: false` (1.4). Default true, so every other mission is unchanged.
- **E1-d.** The `requiresGlobal` / `lockedMessage` gate on the `coverage_decision_form` branch (3.1). Inert unless set.

**E2, board (one Sonnet packet; `deduction-strings.js`, `deduction-model.js`, `deduction-view.js`). Client only:
rev 2 changes no server code and no server output (R1 m15: no edit to the shared `deduction_case.rb`).**
- **E2-a.** `boardIntro` rewritten and shown only when `canSubmit`; `makeCall` / `confirmCall` made overridable
  (1.5). Update the model test's intro expectations.
- **E2-b.** *Dropped (R1 M3).* The `stakesHidden` default, `STAKES_TEXT` and fixtures A and C stay as they are.
- **E2-c.** The reasons fieldset and the summary clause (2.6).
- **E2-d. Debrief only (R1 M4).** No `countOnly`, no board marker, no change to the bootstrap or to the progress
  line. In the debrief, an unearned cell settled by pigeonhole (`deduction-model.js:437`) reads its place from the
  reveal's `facts` (every cell's full entry, routes included, sent only after close, `deduction_case.rb:158-160`):
  the `place` of its first route whose `via` is `trigger`, `object` or `item` (a record). With one,
  `pigeonholeUnfound` (`deduction-strings.js:195`) becomes "<Label>: only <name> had room left for it. You worked
  this out by count; <place> would have shown it directly." Without one, a new `pigeonholeNoRecord`: "<Label>: only
  <name> had room left for it. No record showed it: counting was the only way." In SC1, Thorne's `in_corridor` (an
  `npc` route only) gets the second line and `business_gain` names "the agreement in the briefcase". A model test
  covers both, and a T10 check confirms the bootstrap is unchanged before close.
- **E2-e.** *Moved to data (R1 m9).* SC3's dodged-bullet line is a conditional `debrief.notes` entry (2.1 step 4).
  If the owner prefers rev 1's engine field `favours[s].declinedLine`, it returns here with a Rails test, a T10
  check and an index-only patch on `deduction_case.rb`, and the step 2 review below covers the server change.

**L, lints (one Sonnet packet, `scripts/validate_social/deduction.rb`, after DL41 at `:3552-3573`). Deduction
scenarios only. No DL42 to DL44 exists yet in `scripts/` (checked).**
- **DL42 (warn). A clue object whose text can be read only once (R1 m1).** A non-takeable object whose
  `triggerOnInteract` holds `grant_fact` or `grant_facts`, and which has no `hint` in that list with
  `display: "panel"`. Readable `text` does **not** exempt it: the trigger branch returns before the readable branch
  (`interactions.js:1203-1205` before `:2141`). A list with **no** hint is covered too: it shows only the "Noted"
  toast, and its `observations` are lost. Messages: "'<id>' grants case facts but shows its text only as a toast;
  give its hint `display: \"panel\"`." and, with no hint, "'<id>' grants case facts with no text to read; add a hint
  with `display: \"panel\"`." Expected hits today (R1's probe), with owners:
  - SC1 `sc1_keypad_log`, SC3 `sc3_floor_plan`, SC6 `sc6_gateway` and `sc6_contract_board`: fixed by their packets.
  - Fixture A (`a_camera`, `a_reading_desk`), fixture D (`d_newspaper`, the tickets, the bag and the umbrella, 7 in
    all) and SC2 (`sc2_cctv`, `sc2_flyer`): **not fixed here** (no blind run covered them). BF-L lists them with this
    reason and hands each owner, through the orchestrator, the exact data change (`"display": "panel"` on the hint,
    or a hint added). Their warnings are recorded as known until then.
- **DL43 (warn). A final call that waits silently.** `verdicts.finalCall.requireGlobal` is set and
  `strings.notesHow` is not. Message: "the board can't say what the call waits for; set strings.notesHow."
  Expected: SC1 quiet after 1.5; **fixture D fires** (`requireGlobal: "d_last_stop"`,
  `test_social_deduction_d/scenario.json.erb:2404`, no `notesHow`; R1 m2). A true positive: BF-L lists it and hands
  the fixture's owner a `strings.notesHow` line.
- **DL44 (warn). A verdict menu that narrows when a bulk channel writes calls (R1 M5).** Fires only when all of these
  hold:
  1. one ink choice point holds choices that lead to a `#verdict` line (by the DL40 walk, `:3575-3596`) for **two
     or more distinct suspects**;
  2. each of those choices is conditioned on that suspect's `deduction_verdict_<s> == ""` (or `!= ""`);
  3. a **JSON** trigger or event mapping writes a `verdict` action for at least two of those suspects, of the other
     kind (a `trust` or clear verdict against a `report`, `accuse` or `act` menu, or the reverse). Per-suspect ink
     `#verdict` lines are not a bulk channel: each sits behind its own confirm (DL40), so the menu only reflects calls
     the player made one at a time.
  Single-suspect guards are excluded by (1). DL37 checks JSON conditions only (`deduction.rb:3454-3478`), so there is
  no double report. Message: "the menu hides <names> once a call lands from <trigger ids>, so the last name left
  reads as the answer. Keep every name and divert an already-called one to a line that says so, or gate the other
  channel after this menu." **Each scenario checked against these rules:**
  - **SC6:** fires today (HaX's report list, `sc6_handler.ink:75-78`, against the four form triggers' `trust`
    verdicts, `channels/scenario.json.erb:229-279`); quiet after 3.2 (names unconditioned).
  - **eh_lodge:** quiet. Its report list (`ded_l_handler.ink:196-200`) is hidden by verdict, but the other channel is
    each suspect's own ink (`ded_l_menon.ink:114`, `ded_l_wrona.ink:120`, ...), and the scenario has no JSON
    `verdict` action. That narrowing shows only the player's own confirmed calls: not the SC6 problem.
  - **SC2:** quiet. The curator's vouch list (`sc2_curator.ink:65-68`) narrows on HaX's act and accuse, but those are
    ink lines behind their own confirms (`sc2_hax.ink:114-159`), and there is no JSON `verdict` action. HaX's own
    guards are single-suspect.
  - **Fixture A:** quiet. Its handler checks (`ded_a_handler.ink:119-131`) are text conditions, not choices, and
    `:157` is a single-suspect choice; no JSON `verdict`.
  - **Fixture B:** quiet. Its four-name list (`ded_b_security_manager.ink:42-45`) is the only verdict channel (no other
    story has `#verdict`, no JSON `verdict`).
  - **Fixture C** (3 JSON `verdict` actions) and **SC4** (4): no ink menu for two or more suspects conditioned on
    verdicts (SC4's are one guard per story); quiet. **SC1, SC3, SC5 and fixture D:** no such menu; quiet.
  BF-L pastes the actual result per scenario; any surprise is decided in its report, not silenced.
- Each new lint needs a passing and a failing case in the validator tests. Fixtures A to D, the six showcases and
  eh_lodge are re-run with `--strict-social --no-graph` (eh_lodge read-only: another session has uncommitted edits
  in its ink).

**Not engine-wide, on purpose.** The SC3 favour redesign, the SC6 pipeline order and SC1's lockpick removal are
scenario choices. The engine already offers the parts (timers with `startOnGlobal` and a declared `give_item`,
`eventMappings` with `setVisible`, conditional `debrief.notes`, `revealOnGlobal`, `requiresGlobal`).

---

## 5. Packets and order

| Order | Packet | Model | Scope | Proof |
|---|---|---|---|---|
| 1 | **BF-E1** world | Sonnet | E1-a to E1-d | JS tests for the hint panel (click 1 and click 2), `statusOnly`, the consumables flag and the form gate; the existing interactions, command-board and consumables tests; one live check that a non-deduction mission's hint is still a toast |
| 1 | **BF-E2** board | Sonnet | E2-a, E2-c, E2-d, and the `clueAlreadyHeld` string | `social-deduction-board-model.test.mjs` and the strings tests (both pigeonhole lines; the intro only when `canSubmit`); T10: bootstrap unchanged before close |
| 1 | **BF-L** lints | Sonnet | DL42 to DL44 | Validator unit cases (pass and fail each); fixtures A to D, SC1 to SC6 and eh_lodge re-run with `--strict-social --no-graph`; every warning listed with an owner or a reason (§4's expected lists) |
| 2 | **BF-R** implementation review | Opus (`opus55`), read-only | BF-E1, BF-E2 and BF-L together, against this plan: interaction dispatch and the hint panel (E1); what the debrief derives from the server's reveal, and that nothing new reaches the client before close (E2); DL44's scope on the scenarios above (L). If E2-e is restored to the engine, its server change is in scope. Findings go back to each packet's fixer (R1 M6) | Severity table with file:line; no blockers or majors left before step 3 |
| 3 | **BF-SC1** | Sonnet | 1.2 (ink), 1.3 to 1.6, `display: "panel"` on the keypad log; case sheet (count 18) and bridges `bridge-showcase-board*.jsonl` | Validator, ink compile, dialoguelint, inkcheck, loopcheck; bridge jobs 1 to 3 green; DL42 and DL43 quiet; the debrief shows `pigeonholeNoRecord` for Thorne's corridor cell |
| 3 | **BF-SC3** | Sonnet | 2.1 (whole redesign), 2.2 to 2.6; case sheet §§ for favours, DL8, the walkthrough and count, the cheat-policy note on the pass; bridges `showcase-favours`, `-backfire`, `-release`, plus `-lost` and `-declined` | Validator (DL8 table and DL9 quiet, numbers pasted); ink checks; bridges green; P-e and P-k re-checked |
| 3 | **BF-SC6** | Sonnet | 3.1 to 3.7; case sheet's close section and critical path (25, recounted with confirms); bridges `showcase-channels*` (job 1's new order and its "Not yet, then the outbox" variant) | Validator; ink checks; all SC6 bridges green; DL42 and DL44 quiet |
| 4 | **Blind replay** | Sonnet (R1 m12: AGENTS.md:100 puts blind playtests on Sonnet) | One fresh blind run per showcase on the built branch, same brief as before | Each finding above is closed or re-filed |

**Why this order.** The three engine and lint packets touch separate files and run in parallel. The Opus review sits
between them and the showcase packets, as AGENTS.md's loop puts an implementation review after building and before
playtests. The showcase packets need E1 (`display: "panel"`, `statusOnly`, `ambientConsumables`, the form gate), E2
(the new intro, the overridable button labels, the debrief lines) and the lints (so they prove themselves quiet).
BF-SC3 first greps its bridges and the case sheet for `lockpick` (HaX's `start_tip` and every bridge that uses it; R2 anything-new). Ink-only items (1.6, 2.5, 3.4, 3.5) may start before step 1 lands, if a packet wants the head start.

**Shared files.** `SHOWCASE_PLAN.md` §0.5, §2, §4 and §7 need matching text: SC1's lockpick, keypad and count line
and its count of 18; SC3's three-way cupboard, the IT pass, Lunt's pedestal key and the debrief notes; SC6's pipeline
and its recount. Each showcase packet hands its exact text to the plan's owner. Packets do not edit the plan.
