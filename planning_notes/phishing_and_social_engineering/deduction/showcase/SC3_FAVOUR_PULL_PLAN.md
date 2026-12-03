# SC3 "Hot Desk": favour pull plan (owner answer sc3_favour_pull = (a))

**Rev 2**, 3 December 2026: answers `showcase/reviews/SC3_FAVOUR_PULL_R1.md` (`f9f3ce468`; 2 blockers, 7
should-fix, 6 minor; the "Response to R1" table is appended to that review). Rev 1 was `6004263bb`. **Plan only**:
nothing in `scenarios/showcase_deduction_favours/` is edited here. Rev 1 read the branch at `e9193f417`; rev 2
re-read the lines it cites at `f9f3ce468`. Line numbers drift, so every packet re-reads a line before it edits it.

**What rev 2 changed.** B1: no close trigger; both pass timers keep `cancelOnGlobal: deduction_closed`, and each timer
action gains `!globalVars.sc3_pass_off`. B2: the price is `revoke_card sc3_it_card` (server-recorded, grow-only), not
`remove_item`; no validator change. S1/S2: the price is named before the fetch (in both asks and in HaX's door line)
and HaX's cancel message names the forum console. S3/S4: HaX's start tip, the second asker's lines and Wren's notes
are true in every order. S5/S6: the sweep's JOBS gain `-checked`, `-backfire-checked` and `-late`; FP-P times door to
call as well as door to book. S7: the locker door is a wave-5 entry condition. The six minors are folded in where
they apply; the review's "Response to R1" table says where each item landed.

**The owner's answer (a).** Leave the 120 s wait alone (`sc3_pass_wait_ms`, `scenario.json.erb:3`). Make favours more
tempting. Give an innocent asker's favour a small cost of its own. This re-answers BLIND_FIXES_R3 Q4 now that BC3 is
in: the wait stays at (a), and the lever is the reward, not the clock (FUN_AUDIT item 5, §6 row "Item 5").

**Sources.** `FUN_AUDIT_2026-12-03.md` item 5 and §2 "Waiting in SC3" and "Favours have a pattern you can learn";
`showcase/reviews/BLIND_CHECK_3.md` SC3 (c), (d) and (e); `showcase/BLIND_FIXES_R3.md` rev 3 §1.2 (three lanes), §1.3,
§6 fun worry 1; `showcase/cases/SC3_CASE_SHEET.md` §18; the built scenario, `ink/sc3_manager.ink`, `ink/sc3_developer.ink`,
`ink/sc3_hax.ink`, `ink/sc3_bookkeeper.ink`; the favour handler `app/models/break_escape/deduction_case.rb:466-506`
and the shared action runner `:557-616`.

**Standing rules.** No red herrings (no line may make an innocent member look guilty; the B1 rule from R3 still
holds: nobody is placed at the front desk PC or in the reception chair on Monday or Tuesday). Parity P-e: both asks
have the same shape, with only the item, place and name tokens different. S4: a favour always pays, and `onBackfire`
runs only for a guilty asker. Every lane reaches the call. The "Keep" list from R3: the favour item was the drop
parcel itself. UK English, plain lines, fun not hard.

---

## 0. Summary

| # | Change | Player problem it fixes | Kind | Switch |
|---|---|---|---|---|
| **FP-1** | The parcel book and the scanner describe Tuesday's `shelf_life` packet the way the charger box looks: "a small box, taped shut" | The near miss lands only in the debrief. The player carries the drop parcel and never connects it in play (R3 §1.1 point 4; BC3 "Best" was a debrief line) | Data | One ERB local, `sc3_parcel_look` |
| **FP-2** | Every asker's reward becomes the parcel book now: "Bring it back and I'll get the reception drawer opened for you." Server reward `unlock_object` on `sc3_reception_drawer`, the same for both. This replaces the cupboard access (Pike's `unlock_door`, Wren's guest card) | The free pass gives the same cupboard 75 s later, so the favour buys nothing the player wants (BC3: "the Temporary IT pass arrives for free, which makes Wren's favour unnecessary") | Data + ink | One commit; the reward arrays |
| **FP-3** | Every favour, whoever asks, has a small price, named in the asker's offer before the fetch and again at the confirm: you are now on that member's say-so, so building IT cancel your day pass (`revoke_card sc3_it_card`), and the IT cupboard and the forum's admin console in it are shut to you (Osei is still clear by count) | Only the guilty asker's favour has a cost, so "a favour that cost me something" means "guilty" (BC3 "Worst"; FUN_AUDIT §2) | Data + ink | One commit; one global, `sc3_pass_off`, and the declared `revoked_card_ids` |

What does **not** change: the 120 s pass, the door-first flow, Osei's check lane, the M4 gate on the call, the
backfire (two torn pages, Pike walks out, Lunt's scanner as the way back), the van clock, the pass-in-kit case for a
waiter who does no favour (a waiter who then does a favour keeps the card, but it is dead), the debrief's Pike lines,
the twist note.

**Order:** FP-1 first (it stands alone and is the safest), then FP-2, then FP-3. FP-3 needs FP-2: without the drawer
reward, losing the cupboard would cost a favour-taker the parcel book.

---

## 1. What the evidence says, and what each change must do

1. **The wait is free, so the favour has no pull** (BC3 SC3 (c), (d); FUN_AUDIT §2 "Waiting in SC3"). The player
   filled the 120 s with the forum and the floor. The favour bought the same door as the pass, about 75 s sooner,
   and nothing else. The owner rules out a longer wait. So the reward must buy something **the wait lane cannot buy as
   fast**, and it must be what the player is already after. HaX's start tip names the goal: "The key to the parcel
   book is behind the IT cupboard door." (`sc3_hax.ink`, `start_tip`). The parcel book is also the M4 gate on the call
   (`verdicts.finalCall.requireGlobal: sc3_parcel_record_seen`). A favour that opens the drawer with the book in it
   is aimed at the player's goal, not at an obstacle on the way.
2. **Only the guilty favour is loaded** (BC3 SC3 (e), "Worst"). Pike's `onBackfire` tears two pages and walks him
   out (`scenario.json.erb:1573-1606`). Wren's favour has no cost at all, so its debrief note "This time it was only a
   keycard" (`:1646`) names a cost that never happened. The fix is a cost in the **`reward`** list, which runs for
   every asker (`deduction_case.rb:502`), so having a cost no longer marks guilt. The guilty asker still pays the
   backfire on top (`:503`). The closing line already teaches this: "a favour's reward is the same whoever asks: it
   could not tell you who was guilty. Only what happened afterwards did." (`:1616`).
3. **The near miss is invisible in play** (R3 §1.1 point 4). The box reads "A small charger box, taped shut."
   (`:880`). The forum says "Small box." (`:1277`). The book says only "the 'shelf_life' packet" (`:741`). R3 added
   "(a small box)" to Pike's cell label (`:1172`), which shows only on the board after the book. Putting the box's own
   words on the book's line puts the match on the page the player is reading, with the item in their kit.

---

## 2. FP-1: the parcel book matches the box (near miss in play)

**Player-facing effect.** A player who reads the book with the charger box in their kit sees "a small box, taped
shut" against Pike's Tuesday signature. The box in their bag says "A small charger box, taped shut." A gambler who
has already handed it over sees the same line in a torn book and knows what they gave back.

**Which line carries it.** **Tuesday's line only** (Pike's): it is never torn. `tamper()` never fades a held cell, and
Pike's cell is always held when his backfire runs (R3 §1.3, case sheet §18.7). Monday's line (Osei, "taking it in")
keeps "small packet". Describing the box on her line too would add weight to an innocent member who already matches
two parts, which is a red-herring risk with no gain.

**Exact data targets** (`scenarios/showcase_deduction_favours/scenario.json.erb`):

| Line now | Field | Change |
|---|---|---|
| `:3` area (new line `:5`) | ERB local | `<% sc3_parcel_look = "a small box, taped shut" %>`; `nil` restores today's text |
| `:741` | `sc3_parcel_book.text`, the Tue line | `Tue: the 'shelf_life' packet<%= sc3_parcel_look ? ", #{sc3_parcel_look}" : "" %>, off the shelf. Sgd. D. Pike.` |
| `:745`, `:749`, `:753`, `:757`, `:765` | the five `textVariants` that keep Tuesday | the same Tue line (`:761` is the Tue-torn variant: no change) |
| `:812` | `sc3_lunt_scanner.text`, the Tue line | `Tue 16:40 post shelf, the 'shelf_life' packet<%= ... %>: D. Pike.` (same local) |
| `:1172` | `sc3_developer_parcel.label` | "Pike: signed for Tuesday's 'shelf_life' packet, off the shelf (a small box, taped shut)" (from the local) |
| `:880` | `sc3_charger_box.observations` | **unchanged**: the match must come from the record, not from a new tell on the item |

The cell `text` and `place` (`:1171`) stay the same, and the label keeps "signed" (DL checks on the profile part).

**No red herring.** The line describes the drop parcel as the person who really took it signed for it. It adds
nothing about any other member, places nobody at the front desk, and agrees with the forum ("Small box.") and the
box. **Leak check:** the book's text ships only with the drawer's contents. Pike's label is withheld until earned
(`apply_deduction_public_view!`, `deduction_case.rb:180-189`; case sheet §18.8). The bridges grep the bootstrap JSON
and the `/container` replies before the drawer opens for "taped shut" next to `D. Pike` or `sc3_developer`. If it
ships early, FP-1 stops and is reported; do not move it to client data.

**Text owner.** The exact wording is opus55's (FP-D below), within these limits: Tuesday only, the box's own words
("small", "box", "taped shut"), and no new fact.

---

## 3. FP-2: a better reward from every asker (the parcel book, now)

**Player-facing effect.** At the locked door both askers offer the same thing: "Bring it back and I'll get the
reception drawer opened for you." When the item is handed over, the drawer is unlocked by the server, the master key
is no longer needed, and the parcel book is one click away. The hand-over still says "you'll see everything about
<Name>" (all of the asker's cells, `deduction_case.rb:496`), so the favour also helps the case directly: helping
Wren clears her at once.

**Why this reward.** It is concrete, it is the player's stated goal, and the wait lane cannot buy it as fast: the
wait lane needs the pass (120 s), the cupboard, the master key and then the drawer. It also gives every lane the same
destination (the book, then the M4 gate), so no lane skips the second half. It grants no cell that the backfire
tears: the drawer is opened, but the book is read afterwards, so the torn pages still show (a reward that granted the
parcel cells directly would make `tamper()` skip them, and the backfire would cost nothing; rejected for that reason).

**Mechanism-neutral wording.** Both askers say "I'll get the drawer opened", never "I have the key". Wren is the
receptionist, so a key of her own would be natural, but Pike holding a reception key would be a tell (only the
guilty member with odd access), and parity rules out giving them different mechanisms. After a backfire the reader
can join "Pike got the drawer opened" and "pages are missing", which is true and the intended sting. No innocent
member is placed at the drawer.

**Exact data targets** (`scenario.json.erb`):

| Line now | What | Change |
|---|---|---|
| `:1538-1543` | `favours.sc3_manager.reward` | `[{ "type": "unlock_object", "objectId": "sc3_reception_drawer" }, { "type": "grant_fact", "fact": "sc3_manager_tip" }]` |
| `:1563-1572` | `favours.sc3_developer.reward` | the same shape: `unlock_object` `sc3_reception_drawer` (replaces `unlock_door` `sc3_it_cupboard`), then `grant_fact` `sc3_developer_tip` |
| `:1239-1250` | `sc3_manager_tip`, `sc3_developer_tip` | `text`: "<Name> got the reception drawer opened for you. The parcel book is inside." `label`: "<Surname>: got the reception drawer opened". Same words, name tokens only (they replace the "master key ... IT cupboard" text, which would be wrong once FP-3 lands) |
| `:449` | Wren's door bark | template: "Locked out? My <item>'s in <place>. Locker room, code 4417. Bring it back and I'll get the reception drawer opened for you. The parcel book's in there." |
| `:495` | Pike's door bark | the same template, his tokens |
| `:465-474` | Wren's `itemsHeld` guest card `sc3_guest_card` | removed (no ink gives it any more; see §7 for the cardholder bridge) |
| `:193` | global `sc3_keycard_returned` | removed if nothing else reads it (the validator decides); otherwise left declared |
| `:1556` | `favours.sc3_manager.debriefLine` | "only a keycard" goes (R1 M1). FP-D's line names the drawer and the pass, e.g. "You fetched Wren Halloway's spare keycard before clearing her. The price was your day pass." It is shown only for a guilty asker, so it never shows today; it is fixed so it is not wrong if the case changes |
| `:1557` | `favours.sc3_manager._why` | drop the last sentence ("Her guest card is a held item given in her hand-over ink (SR1-20)."); say the reward is the server's `unlock_object` |
| `:733` | `sc3_reception_drawer.observations` | drop "Locked; " so the line is true after a remote unlock: "The reception drawer, where the parcel book lives. The master key for the drawers hangs in the IT cupboard." (R1 S3; the drawer itself is untouched) |
| `:170-208` (globals) | new declared client global | `"sc3_drawer_open": false` (R1 S4). Set only on the client, by one HaX `eventMapping`: `"eventPattern": "item_unlocked"`, `"condition": "data.itemId === 'sc3_reception_drawer' && !globalVars.sc3_drawer_open"`, `onceOnly`, `"setGlobal": { "sc3_drawer_open": true }` (the pattern `scenarios/test_access_signin/scenario.json.erb:165` already uses). It catches the master-key opening. It must **not** appear in any favour `reward`: a server write would make it a server global and the client mapping a DL33 error (the R1 B1 fault). The favour's own opening is read from `deduction_favour_sc3_manager` / `_developer`, which the server already writes |

`server unlock_object` exists (`deduction_case.rb:597-598`, `unlock_object!`), and the client effect is handled in
`public/break_escape/js/systems/apply-actions.js:365`. It has never been used on a `safe` container in SC3, so the
first bridge run is the proof (§8).

**Exact ink targets** (one writer per file; the build packet pastes opus55's text):

| File:line now | Knot | Change |
|---|---|---|
| `sc3_manager.ink:23`, `sc3_developer.ink:17` | `start` cue | one template line: "Locked out? I can help with that. Ask me about my <item>." (Pike's "I can sort that" and Wren's version become the same shape) |
| `sc3_manager.ink:59-63`, `sc3_developer.ink:52-56` | `ask_favour` | the reward lines become "Bring it back and I'll get the reception drawer opened for you. The parcel book's in there." (found-already variant: "Hand it over and I'll get the reception drawer opened."). The "forum console lives in there" line goes from both |
| `sc3_manager.ink:72`, `sc3_developer.ink:65` | `code_again` | the bark's template, with the new reward |
| `sc3_manager.ink:88-95`, `sc3_developer.ink:75-78` | `favour_done` | each keeps one thanks line in their own voice (colour, one line each); the next line is the same for both: "Reception drawer's open now. The parcel book's in there." Wren's `~ sc3_keycard_returned`, her `#give_item:keycard` line and "the guest card counts" line go; Pike's "Wren gave me the door app" line goes |
| `sc3_manager.ink:3-4`, `sc3_developer.ink:3` | header comments | updated to say the reward is the drawer, from the server (R1 M1: Wren's lines 3-4 still describe the guest card) |
| `sc3_manager.ink:13` | `VAR sc3_keycard_returned` and its "Synced scenario global" comment | removed with the global (R1 M1) |
| both inks, `start` cue, `ask_favour`, `code_again` | **drawer-already-open variant** (R1 S4) | when `sc3_drawer_open or deduction_favour_sc3_manager or deduction_favour_sc3_developer` (the drawer is open, by the master key or by either favour), the reward clause becomes the same line for both: "Bring it back and I'll owe you one." The favour still pays (all of the asker's cells, S4 holds) and the price still applies (FP-3), so the price clause stays. Both inks declare `VAR sc3_drawer_open = false` and the other asker's `deduction_favour_*` as synced globals. The door bark (`:449`, `:495`) needs no variant: it fires once, on the first door try, before any drawer can open |

The confirm (`hand_over`) is FP-3's. `ask_shelf` (`sc3_manager.ink:45`, `sc3_developer.ink:39`) keeps "the master key's
on the IT cupboard hook": it is still true for the wait lane, and R1 S3 agreed to leave it.

**Parity probe.** Both barks, both `start` cues, both `ask_favour` reward lines (both variants), both `code_again`
lines and the second `favour_done` line differ only by tokens. The packet adds the new `favour_done` line and the
drawer-already-open variant to the probe.

**Pike's offer (R1 M5).** "I'll get the reception drawer opened", from a freelancer, hints at odd access. It points at
the guilty member, so it is a fair hint, not a red herring, and about as strong as today's "door app". It is on §9's
watch list.

**Does this make the gamble too good?** For Wren, no: she is innocent, and the favour gives the book that the wait
gives anyway, just sooner. For Pike, the book comes sooner but torn, and his cell shows the near miss (FP-1). The
R3 §6 fun worry 1 (a careful checker never weighs Pike) is eased a little: an unchecked player now sees two equal and
strong offers, and the confirm still asks "Have you checked <Name>?".

---

## 4. FP-3: every favour costs something small (stated, felt, fair)

**The cost.** When any favour is done, building IT cancel the player's day pass: a pending pass never arrives, and a
pass already in the kit stops working (it stays in the kit as a dead card; HaX says so). The IT cupboard then stays
shut to the player (unless it was already open).
The fiction: the player now comes in on a member's say-so, so the building's own pass is withdrawn. It is the
SC3 lesson again ("a shared login names an account, not a person"): taking a member's shortcut puts you on their
name, and the proper route closes behind you.

**What the player actually loses.** The cupboard's two things: the master key (no longer needed after FP-2) and the
forum admin console, whose one fact is Osei's own-name cell (`sc3_bookkeeper_handle`, the `sc3_board_admin` route).
Osei stays clear **by count**, the mechanic blind players liked best: both `drop_handle` places (count 2, `:1414`)
are the front desk login and desk 7, both on the public forum in the main room. Nothing the call needs is lost in
any lane (§5).

**Why this and not the alternatives.**
- *A little time* (the reward lands 30 to 60 s after the hand-over): the only way to feel time in SC3 is to idle,
  and the owner ruled out waiting as a chore. Rejected.
- *The asker walks out for both*: it removes the "walk-out means guilty" beat, but it costs nothing, since the favour
  has already earned every cell of that asker. It is kept as an option for the owner (OQ2), not as the cost.
- *A torn page for an innocent favour*: torn pages next to an innocent name read as guilt. That is a red herring.
  Rejected.
- *Closing Osei's question or the locker room*: either costs nothing real, or it protects the player from Pike's
  offer, which is a reward, not a cost. Rejected.

**Fair, because it is stated before the choice; felt, because it names something.** R1 S2: the real choice is made at
the offer, and a price first heard at the confirm, after the walk to the locker room, reads as a trick. So the price
is said **before the fetch**, in character, and again at the confirm:

1. **In the asker's offer** (`ask_favour`, both inks, both variants): one shared line after the reward line, e.g.
   "Mind, building IT won't like it. You'd be in on my say-so, so they'll cancel your day pass." This is the one
   place every favour-taker hears before fetching, because the offer can open before or after the door try
   (`sc3_offer_open` is set at the asker's desk, `scenario.json.erb:1505-1527`).
2. **At the door**, in HaX's first `sc3_cupboard_tried` message, the `sc3_offer_open` variant (`:595-602`, message
   `:600`): "...Or take an offer, but IT will cancel the pass if you do. Check their story first: whoever minds the
   post knows who's been in." The no-offer variant (`:604-610`) is unchanged; the ask covers that order.
3. **At the confirm** (`hand_over`), as rev 1 had it.

All three are the same words for every asker and name no one. This is a **recommendation built by default, not an
owner question** (R1's OQ5): it only states a fact the confirm already states, earlier.

R1 S1: rev 1 deleted the "forum console lives in there" line, so the cupboard's loss named nothing the player knew
about. HaX's cancel message now names the console once ("...it won't open the IT cupboard, or the forum's admin console
in there"). It names no member, so §9's Osei watch item stands and the risk does not grow.

It is the same for every asker, so it is never a guilt tell. It also applies when the player has checked first
(OQ1): a safe favour still has a price, and it is still the best lane (the book soonest, Wren clear, no backfire).

**Exact data targets** (`scenario.json.erb`):

| Line now | What | Change |
|---|---|---|
| `:170-208` (globals) | new declared globals | `"sc3_pass_off": false` (server-written once in a `reward`; no client write anywhere) and `"revoked_card_ids": []` (the engine's grow-only revocation list, `game.rb:3404`; the validator wants it declared once `revoke_card` is used, R1 probe 3) |
| `:1538` and `:1563` | both `reward` lists, after `unlock_object` | `{ "type": "set_global", "key": "sc3_pass_off", "value": true }` and `{ "type": "revoke_card", "card_id": "sc3_it_card" }` (R1 B2(a); the pass's `card_id` is `sc3_it_card`, `:388`). **Not** `remove_item sc3_it_pass`: the validator's item map does not count a timer's `give_item`, so that is a DL14 error (R1 B2). No validator change |
| `:376-393`, `:395-406` | `sc3_it_pass_timer`, `sc3_it_pass_notice` | **`cancelOnGlobal` stays `deduction_closed`** (R1 B1). Each timer action gains `"condition": "!globalVars.sc3_pass_off"`: the `give_item` of the pass and the `set_global sc3_it_pass_sent`. Per-action conditions are read at `apply-actions.js:218-228`, `:298`. So a favour before 120 s means the timer fires and does nothing, and a close cancels both timers as today |
| top-level `triggers` | **no new trigger** | rev 1's `t_sc3_pass_off_closed` is dropped: once `sc3_pass_off` is in a favour `reward` it is a server deduction global (`deduction_case.rb:327`, `game.rb:982`), a client write to it is dropped (`game.rb:1000`), and the validator refuses it (DL33). The close needs nothing new: the timers are cancelled by `deduction_closed` |
| `:408-420` | `sc3_van_timer` | unchanged (its `cancelOnGlobal` stays `deduction_closed`) |
| `:621-638` | HaX's two "Building IT sent a pass anyway" mappings | removed: once a favour is done the notice action's condition is false, so `sc3_it_pass_sent` is never set after a favour and they cannot fire. The first mapping (`:612-620`, no favour) stays |
| HaX `eventMappings` | new mapping | `global_variable_changed:sc3_pass_off`, `value === true && !globalVars.deduction_closed`, `onceOnly`, `sendTimedMessage` at 1500 ms: "Building IT have cancelled your day pass: you're in on a member's say-so now. It won't open the IT cupboard, or the forum's admin console in there. That's the price you knew about." (R1 S1, M2: names the console; "the price you knew about" rather than "what the favour cost", which Pike's "pages are missing" contradicts a second later. True whether the pass was pending, held or already used: the card is dead in each case. opus55 polishes; it names no member and says nothing about guilt) |
| `:1640-1651` | Wren's two "helped" debrief notes | worded so they are true for a favour-taker **and** for a waiter who had already used the pass on the cupboard (R1 S4): checked: "You checked Wren Halloway before you helped her. That's how a favour is safe. Building IT still cancelled your day pass."; unchecked: "You helped Wren Halloway before checking her. This time the only price was the day pass building IT cancelled." (replaces "only a keycard", which named a cost that never happened). Both state the cancellation, which always happens, not the cupboard, which may already have been open |
| `:1616` | `closingLine`, last sentence | optional, opus55: "And a favour's reward and its price are the same whoever asks: neither could tell you who was guilty. Only what happened afterwards did." |

**Ink targets.**

- `hand_over` in both inks (`sc3_manager.ink:84`, `sc3_developer.ink:71`): the confirm's second narrator line gains
  one clause, the same for both: "Hand it over and you'll see everything about <Name>, and building IT will cancel
  your day pass. If <Name> is the Collector, this helps the drop. Hand it over now?" The first line ("You take it out.
  Have you checked <Name>?") and both choices stay the same. Wren's `sc3_manager_checked_at_favour` write (`:78-83`)
  stays as it is.
- `ask_favour` in both inks (both the found-already and the bring-it-back branches, and the drawer-already-open
  variant from §3): the shared price line from "Fair" point 1 above, after the reward line.
- `sc3_hax.ink` `start_tip` (`:32-35`; R1 S3): the second line becomes conditional. When `sc3_pass_off or
  sc3_drawer_open`: "Your reception drawer's open: the parcel book is in it." Otherwise today's "The key to the parcel
  book is behind the IT cupboard door." HaX declares `VAR sc3_pass_off = false` and `VAR sc3_drawer_open = false` as
  synced globals (it declares only `sc3_briefed` and `deduction_closed` today, `:4-5`). The line states where the book
  is, not a method or a state readout (FUN_AUDIT item 6).

**Backfire timing.** For Pike, the server runs `remove_item` (the charger box), the reward (drawer, `sc3_pass_off`,
`revoke_card`, tip), and then `onBackfire` (`deduction_case.rb:500-503`). The player sees: the drawer
opened, HaX's pass message at 1.5 s, the two tear toasts, Pike's walk-out, and HaX's "pages are missing" message at
2.5 s. The tear toasts and the "pages are missing" message are the only beats that differ from Wren's favour, and they
are the backfire itself, which R3 wanted felt in play.

**Tell audit.** The cost is in `reward` (server), the confirm clause and the HaX message are the same for both, and
`sc3_pass_off` is a single global that does not name a role. Rule of §17.3 holds: no guilt-specific string in a client
file. The listed difference in §18.4 (Wren's `checked_at_favour` write) is unchanged. The price line in the asks and
HaX's door line are the same for every asker.

**Server teeth (R1 B2, M3, M4).** `revoke_card` is not one of the deduction runner's server actions, so it reaches the
client as an effect (`deduction_case.rb:612`); the client adds `sc3_it_card` to `revoked_card_ids`
(`apply-actions.js:509-530`), and the sync merges it **grow-only** on the server (`game.rb:988-996`), so a later
sync cannot un-revoke it. From then on the server's RFID checks refuse the card (`game.rb:4457-4470`, `:4543`), and
the client unlock path does too (`apply-actions.js:122-138`). The pass is still a declared grant the server will hand
out (R1 probe 2, warning 23), but a re-claimed pass is dead. The remaining gap is a forged client that never syncs the
revocation at all. Best effort, showcase only: FP-B records it in §19's teeth audit. M4 (a pass settling as the favour
lands) is closed twice: the timer action's condition stops a late `give_item`, and a pass that lands anyway is
revoked.

---

## 5. The lanes after the change

Steps by the case sheet's every-confirm rule (§18.5). Times are **estimates** from the R3 lane table and BC3 (fetch
about 45 s; a cupboard trip about 20 s); FP-P measures them from the bridge logs.

| Lane | Route | Steps, bare / with forum | Door to parcel book (est.) | Cost | Feel |
|---|---|---|---|---|---|
| **Wait** (unchanged) | door try, floor plan, pass at 120 s, cupboard, master key, drawer, book, pod (5) | 11 / 14 | about 145 s | none | patient; the free lane, now slower than the others to the book |
| **Check, then help** | door try, floor plan, Osei (3), keypad, lost property, keycard, Wren (3), drawer, book, pod (5) | 18 / 21 (was 20 / 23) | about 90 s | the day pass; Osei clear by count | smart, and now the quickest safe lane |
| **Gamble, Wren** | floor plan, door try, keypad, lost property, keycard, Wren (3), drawer, book, pod (5) | 15 / 18 (was 17 / 20) | about 60 s | the day pass | quick; nothing lost that the call needs |
| **Gamble, Pike** | as above with locker 3 and the box; drawer, torn book; Lunt (3), pedestal, scanner; pod (5) | 20 / 23 (was 22 / 25) | about 60 s (torn) | the day pass, two pages, the drop walks out | quick and stung; the torn book's Tuesday line names the box they just gave back |

Every lane is at or under the plan's cap of 25. Every lane reaches the M4 gate through the book or the scanner. The
pull: a favour gives the book directly, against a price that is stated up front, and reaches it about 85 s sooner.
That gives the "Smart" lane (check, then help) a reason to exist that the wait lane cannot match.

**The saving to the call is smaller (R1 S6).** A waiter does the required reading (floor plan, forum, Osei) during the
120 s; a favour-taker spends about 45 s of the fetch walking and reads afterwards. So the gain from door to **call**
may be well under the 85 s from door to **book**. Most of the pull is the offer naming the goal at the moment the
player is blocked, not the clock. FP-P therefore reports both times per lane (door to book, door to call), and §9
judges the pull as much on what the player says ("I took it to get the book") as on seconds.

**No red herring, re-run.** The new lines are the Tuesday box description (Pike, true), the two reward lines and their
drawer-already-open variant (same words for both, mechanism-neutral), the price line in both asks, HaX's door line and
start tip, the confirm clause, HaX's pass message (names nobody; the console it names belongs to no member) and Wren's
notes (post-close). None places a member at the front desk PC or the reception chair on Monday or Tuesday. None narrows the
Monday login's user (the m2-1 elimination test). Osei's Monday line is not touched.

---

## 6. Packets and model routing

| Packet | Scope | Model | Wave | Owned files | Proof before hand-back |
|---|---|---|---|---|---|
| **FP-D** lines | Exact text for: the FP-1 Tuesday clause (book and scanner) and label; the bark template and both barks; both `start` cues; both `ask_favour` reward lines (the found-already variant and the drawer-already-open variant, "Bring it back and I'll owe you one."); the shared price line in the asks; HaX's door line (offer variant) with the price; HaX's start-tip drawer line; both `code_again` lines (both variants); the shared `favour_done` line and each asker's thanks line; the confirm clause; HaX's pass-cancelled message (names the console, says a held pass is dead, "the price you knew about"); both tip texts and labels; Wren's two notes (true for a waiter too); Wren's `debriefLine`; the optional closing line | opus55 | 1 | `showcase/handovers/FP-D_lines.md` only | Self-check: B1 (R3's front-desk rule), the m2-1 elimination test, P-e (the pairs differ by tokens only), HaX names no member and no job, "favour" is not said again in briefing paths (R3-3.3a), no method or state readout from HaX (FUN_AUDIT item 6), every line true in every order (favour before or after the pass, the cupboard or the drawer) |
| **FP-P0** baseline | Re-run `sc3-favours-declined` on the build **before** FP-B (it is red at 10:39, its fix `4557b7d16` not re-run; R1 S5), so a failure after FP-B is known to be new | Haiku | 1, beside FP-D, after the running sweep | logs in `/data/tmp/scratch/ded-fp/` | Pass count pasted, with the head hash |
| **FP-B** build | FP-1, FP-2, FP-3 as three commits in that order (`FP-1:`, `FP-2:`, `FP-3:`), pasting FP-D's text; the case sheet's new §19 (this design, lane table, DL8 tables, tell audit and the teeth note from §4, switches, the `-cardholder` retirement); the SC3 bridge edits in §8; the SC3 entries of the sweep's JOBS (`tools/playtest/se/run-suite.sh:66`): add `sc3-favours-checked`, `sc3-favours-backfire-checked` and `sc3-favours-late`, leave `-cardholder` out (R1 S5). Re-read the line just before the edit and change the SC3 entries only; if §10.3 of the main plan names another owner for `run-suite.sh`, send that owner the exact line instead | Sonnet | 2, after FP-D and FP-P0 | `scenarios/showcase_deduction_favours/**`, `cases/SC3_CASE_SHEET.md` §19, `tools/playtest/showcase/bridge-sc3-*.jsonl`, the SC3 JOBS entries | Validator `--strict-social --no-graph` on the `.erb` **before each commit** (0 errors; warnings: the shipped file's five plus the two expected from R1 probe 3, the server not reading a `give_item` condition and `sc3_it_card` both granted and revoked, each listed by its text; no DL14, no DL33); ink compile, dialoguelint, inkcheck, loopcheck on both askers' inks and HaX's; the leak grep; door alignment unchanged |
| **FP-P** bridges | Run the SC3 bridges one at a time, a fresh game per job, keyless server on 3043, `-checked`, `-backfire-checked` and `-late` by name; record door-to-book **and door-to-call** times per lane from the logs (R1 S6) | Haiku | 3, after FP-B | logs in `/data/tmp/scratch/ded-fp/` | Pass counts pasted per job; the §8 assertions; both times per lane in the report |
| **FP-R2** review | One review of the three commits against this plan, R3's front-desk rule, P-e and the Keep list | opus55 | 4 | `showcase/reviews/SC3_FAVOUR_PULL_R2.md` | Findings; blockers fixed before the blind re-check |
| **Locker door** (R1 S7) | The `sc3_floor` south door to `sc3_lockers` (DOOR1: 10 px free, 18 px body; `DOOR_LANE_REPORT.md:89`). Either fixed (move the collision, or another room type or door side, as DOOR1 advises) or shown clear by a keyboard-walk probe: held arrow keys through the bridge, no `moveTo` or `enter`, from the floor into the locker room and back, in both directions | Sonnet (probe); fix by the owner's choice (OQ5) | **Entry condition for wave 5** and for any showcase release; it does not block FP-B or FP-P | probe log in scratch | The probe crosses both ways with no pathfinder help, or the validator's DOOR1 warning is gone |
| **Blind re-check** | FUN_AUDIT item 9's SC3 re-check, with this change in | Sonnet plays, opus55 reads the logs | 5, only after the locker-door row is met | logs in scratch | §9's watch list |

Every packet follows `docs/agents/DEDUCTION_BUILD_BRIEF.md`: commit its own paths before tests, `--no-graph`, no
`rm` (use `tools/safe-rm.sh`), `TMPDIR=/data/tmp`, Node 22 on the path, port 3043, and nothing pushed.

---

## 7. Switches (how to flip each change back)

| Change | Switch | Undo |
|---|---|---|
| FP-1 near miss | ERB local `sc3_parcel_look` at the top of `scenario.json.erb` | Set it to `nil`: the book, the scanner and the label return to today's text. No ink involved |
| FP-2 reward | The `FP-2:` commit (reward arrays, tips, barks, Wren's guest card, both inks) | `git revert <FP-2>` after reverting FP-3. It restores Pike's `unlock_door`, Wren's guest card and the cupboard text. The reward arrays are the one data switch, but the ink lines would then promise the wrong thing, so revert the commit, never the array alone |
| FP-3 cost | The `FP-3:` commit; the data switch is the `set_global sc3_pass_off` and `revoke_card sc3_it_card` pair in each reward list | `git revert <FP-3>`. For a quick data-only test: delete both entries from both lists, so the pass is never cancelled and the timer conditions stay true (the price lines would then be untrue, so ship only with the revert). The declared `revoked_card_ids: []` is harmless left in |
| The wait | `sc3_pass_wait_ms` (`:3`), unchanged | As today (Q4's one number) |

---

## 8. Proof: bridge steps

Under `tools/playtest/showcase/`, one job at a time, fresh game per job. All bridges that pin the bark text ("Bring
it back", "let you in", "guest card", eight files) take the new strings from FP-D.

- **`bridge-sc3-favours`** (wait lane): unchanged flow. Add: the leak grep before the drawer opens (bootstrap JSON and
  every `/container` reply: no "taped shut" with `D. Pike` or `sc3_developer`); after the book, its Tue line contains
  the `sc3_parcel_look` words; Pike's earned label ends "(a small box, taped shut)"; `sc3_pass_off` stays false; the
  pass arrives at 120 s as today.
- **`bridge-sc3-favours-checked`** (check, then help; now in JOBS): before the fetch, Wren's `ask_favour` reply
  contains the price line; after the hand-over, assert that the drawer opens with no master key in the kit; the book
  is readable; `sc3_pass_off` is true; HaX's pass-cancelled message appears and names the console; no "Temporary IT
  pass" in the kit at 125 s from the door (the timer fired, its action condition was false); one try at the cupboard
  door is refused; HaX's "Where do I start?" gives the drawer line, not the cupboard key; marking Osei Not an agent and
  calling the case scores as today; the new "checked" debrief note. Replaces today's "the guest card opens the
  cupboard" step. Log the door-to-book and door-to-call times.
- **`bridge-sc3-favours-backfire`** (Pike, no check): **straight after the hand-over** (R1 M6), Pike's board label ends
  "(a small box, taped shut)", before the book is opened; the drawer is open; the book shows Thu and Mon torn; the
  Tue line is intact with the box words; `deduction_faded_sc3_developer_parcel` is false; Pike walks out; HaX's pass
  message and then "pages are missing"; then Wren's `ask_favour` gives the drawer-already-open variant ("I'll owe you
  one"), not the drawer promise; Osei is marked "Not an agent" before the scanner (by count; R1's worst case); the
  scanner recovery works before the van; the call is made and scores.
- **`bridge-sc3-favours-backfire-checked`** (now in JOBS): as today (Mon and Wed torn, Tue intact) with the drawer
  opened by the reward and the Tue line's box words.
- **`bridge-sc3-favours-declined`**: with the box held and no favour done, the Tue line's box words and the label;
  the "parcel was in your bag" note.
- **New `bridge-sc3-favours-late`** (added to JOBS): wait for the pass (held, cupboard not yet opened), then do Wren's
  favour. Assert that the pass **stays in the kit** but `revoked_card_ids` holds `sc3_it_card` on the server (read
  back after a reload, which proves the grow-only merge), the cupboard refuses the pass, HaX's message says the pass
  won't open the cupboard, the drawer is open, Wren's "checked"/"unchecked" note reads true, and the call scores as
  today. Log both times.
- **Master-key order** (in `bridge-sc3-favours`, after the book): open the drawer with the master key, then ask Pike
  about his favour. His reply gives the drawer-already-open variant and the price line; `sc3_drawer_open` is true
  (set by the client mapping, accepted by the sync, since no reward writes it).
- **`-lost`, `-release`**: string updates only; re-timed as today.
- **`-cardholder`**: its card came from Wren's guest card through `window.npcGiveItem('sc3_manager', 'keycard')`
  (line 8), which FP-2 removes. No card can exist before the door in normal play now (the pass starts at the door; no
  favour gives a card). Recommended (OQ3): retire it. The file stays (files are not deleted here); it is left out of
  JOBS and the retirement is recorded in §19, where the sweep's readers look.
- **Parity probe**: both barks, both `start` cues, both `ask_favour` reward lines (both variants) and the price line,
  both `code_again` answers, the shared `favour_done` line and both confirm clauses, compared with the tokens removed.

Static proof (FP-B): validator `--strict-social --no-graph` on the `.erb` before each commit (DL8 opening and door
tables unchanged: FP-2 and FP-3 add no clue route; no DL14, no DL33; the expected warnings as in §6);
`PATH=/home/deploy/.local/node-v22.11.0-linux-x64/bin:$PATH` ink compile, dialoguelint, inkcheck and loopcheck on
`sc3_manager`, `sc3_developer` and `sc3_hax`; grep that "guest card", "door app", "only a keycard" and
`sc3_keycard_returned` are gone from the shipped SC3 files.

---

## 9. What the blind re-check should watch (SC3)

- At the door, does the player weigh an offer unprompted, and do they name the parcel book as the reason? This is the
  main measure of the pull (R1 S6), ahead of the seconds.
- Which lane do they take, and how long from the door to the book (target: a favour-taker at about 60 to 90 s, a
  waiter at about 145 s) and from the door to the call?
- Do they hear the price in the offer, before they fetch (the ask's price line, HaX's door line), and weigh it? How
  do they read HaX's pass message: fair, or a punishment? Do they mind losing the admin console?
- Do they read Pike's "I'll get the reception drawer opened" as odd access, and so as a hint, before the hand-over
  (R1 M5)? A fair hint is fine; note it either way.
- Does anyone get stuck at the locker-room door (R1 S7; a keyboard player, not the bridge's `enter`)?
- Do they still read "a favour that cost me something" as guilt? (Target: no. Both favours cost the pass.)
- With the box in their kit, do they say "the box is the parcel" **before** the debrief?
- Does anyone use the admin console's loss as a reason to suspect Osei? (It must read as a closed route, not a clue.)

---

## 10. Owner questions

| # | Question | Options | Recommendation |
|---|---|---|---|
| **OQ1** | Should the price apply to a favour done **after** checking? | (a) Yes, every favour: a safe favour still costs something. (b) Only unchecked favours: needs a pre-favour snapshot the server can read (the favour earns all the asker's cells before the reward runs, `deduction_case.rb:496`), so it would rest on Wren's client-written `sc3_manager_checked_at_favour` and a matching write for Pike | **(a).** It is simpler, parity-safe and server-run, and it teaches "favours have costs" plainly. The checked lane is still the quickest safe lane |
| **OQ2** | Should both askers also walk out after a favour (today only the backfire does)? | (a) No: the price is the pass. (b) Yes: one bark and `walkOut` for both, so walking out is no longer a guilt beat either | **(a).** A walk-out costs nothing (the favour already earned every cell), and an innocent host who walks off reads oddly. Revisit if the blind re-check still reads the walk-out as the tell |
| **OQ3** | `bridge-sc3-favours-cardholder`: retire it, or keep a test-only guest card on Wren? | (a) Retire: no card can exist before the door. The file stays; it is left out of JOBS and the retirement is recorded in §19. (b) Keep an unused `itemsHeld` card for the guard | **(a).** An unused held card is dead data the validator may flag, and it guards a path the build no longer has |
| **OQ4** | Change the closing line to "a favour's reward and its price are the same whoever asks"? | (a) Yes. (b) Keep today's line | **(a)**, if FP-D's wording keeps it short ("the backfire" is "what happened afterwards", so the line stays true) |
| **OQ5** | The locker-room door (R1 S7): before the wave-5 blind re-check, prove it or fix it? | (a) Keyboard-walk probe first; fix only if it fails. (b) Fix it now (move the collision, or another room type or door side, as DOOR1 advises), whatever the probe says | **(a).** The probe is cheap and decides the question with evidence; a fix moves the room's layout, which reopens the door-alignment and room-dressing checks. Either way the door is an entry condition for wave 5 and any release |

R1's suggested OQ5 (should the price be stated at the door?) is not an owner question in rev 2: stating a price the
confirm already states, earlier, is built by default (§4 "Fair"). Until the owner answers, FP-B builds the recommended
options, and the blind re-check waits on OQ5's route.

## 11. Risks and open items

- **The locker-room door lane** (`sc3_floor` south to `sc3_lockers`: 10 px free, 18 px needed;
  `SHOWCASE_STATUS_2026-12-03.md:22`, `DOOR_LANE_REPORT.md:89`) sits on every favour lane, and this plan makes those
  lanes the likely choice. The bridges cross it with the pathfinder (`-checked` and `-backfire` PASS with `enter`), so
  it does not stop FP-B or FP-P, but a blind player on the same bridge cannot show whether a human gets stuck. Rev 2
  makes it an **entry condition for wave 5 and for any showcase release** (§6 "Locker door" row, OQ5).
- `unlock_object` on a `safe` container, `revoke_card` from a favour reward and the timer action conditions are read
  from the code, not seen live in SC3. `-checked` and `-late` are the first proofs; if either fails, FP-B stops and
  reports rather than working around it. A second favour (or a favour after the master key) re-runs `unlock_object`
  on an open drawer; `unlock_object!` only appends an id not already held (`game.rb:723-725`), so it is a no-op, and
  `-late` and the master-key step cover it.
- The validator must not be changed for this plan (R1 B2 option (b) is not taken). If a validator error appears that
  this plan does not predict, FP-B stops and reports.
- The running bridge sweep: FP-B starts only after it finishes. Several bridge strings change, so a sweep result from
  before FP-B is not evidence for this design; FP-P0's `-declined` baseline is the one pre-FP-B run this plan needs.
