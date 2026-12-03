# SC3 favour pull plan: review R1

Adversarial review of `showcase/SC3_FAVOUR_PULL_PLAN.md` at `6004263bb`, 3 December 2026. Read against the build
brief, `reviews/BLIND_CHECK_3.md` SC3 (BLIND_CHECK_4 has not landed), `FUN_AUDIT_2026-12-03.md` item 5 and §2,
`BLIND_FIXES_R3.md` rev 3 §1.1-1.3, `cases/SC3_CASE_SHEET.md`, the built scenario and its inks, and the engine. No
live game was run. The FP-2 and FP-3 data was run through the validator on a scratch copy of the `.erb`
(`/data/tmp/scratch/ded-fpr/`, `--no-graph --skip-ink --strict-social`); the copy's only extra error is the
missing `mission.json` that a scratch location always causes.

**Counts: 2 blockers, 7 should-fix, 6 minor.**

**Verdict: approve the direction, with changes before FP-B.** Making the reward the parcel book is the right lever:
the offer arrives at the locked door and names the player's goal, so it can now tempt. FP-1 is safe and makes the near
miss land in play. FP-3 as written fails the plan's own static proof twice (B1, B2), and its cost is stated but
barely felt (S1, S2). Fix B1 and B2 in the plan, take S1 to S4 into FP-D's brief, and make S7 (the locker door) a
precondition of the blind re-check.

---

## Blockers

### B1. The close trigger writes a server-owned global (DL33 error; the sync drops the write)

Plan §4, the `t_sc3_pass_off_closed` row. Once `sc3_pass_off` appears in a favour `reward` as a `set_global`, it is a
server deduction global: `deduction_case.rb:327` adds every deduction `set_global` key to
`serverDeductionGlobals`, and `game.rb:982` puts that list in the sync's read-only set (`:1000` drops the write). A
client trigger that sets it on `deduction_closed` is ignored by the server. The validator refuses it:

> `DL33: global 'sc3_pass_off' is written by the server; a set_global action sets it too, and the server ignores that write`

(probe 1). FP-B's proof "0 errors" cannot pass.

**Fix (no trigger needed).** Leave both pass timers on `cancelOnGlobal: "deduction_closed"` as today and add
`"condition": "!globalVars.sc3_pass_off"` to each timer action (the `give_item` and the `sc3_it_pass_sent`
`set_global`). Per-action conditions are supported (`apply-actions.js:218-228`, `:298`). The dispatcher can cancel a
dormant or running timer at any time (`scenario-timer-dispatcher.js:134-141`), but conditions are enough here. The
validator then warns that the server does not read a `give_item` condition (probe 3, warning 26). That is
acceptable: the pass is already a declared grant (see M3). The mirror image also works: `cancelOnGlobal:
sc3_pass_off` with `!globalVars.deduction_closed` on the actions. The plan's §8 assertion "the pass arrives at 120 s
as today" holds either way.

### B2. `remove_item` of the pass is a DL14 error

Plan §4, both `reward` rows. The validator's item map (`scripts/validate_social/deduction.rb` `items`, built from
room objects, NPC `itemsHeld` and start items; `room_objects` at `:917`) does not include a timer's `give_item`.
`removable` (`:1150-1151`, `:1189-1196`) therefore refuses it:

> `DL14: remove_item names 'sc3_it_pass', which is no item in the scenario`

(probe 1). The engine path itself works (below), so this is a validator gap, not a runtime fault. Choose one:

- **(a) `revoke_card` instead of `remove_item`** (recommended; it fits the fiction "building IT have cancelled your
  day pass"): `{ "type": "revoke_card", "card_id": "sc3_it_card" }`, with `"revoked_card_ids": []` declared in
  `globalVariables`. The validator then reports one error until that array is declared, which is a one-line fix, and
  a warning that the pass's `card_id` is both granted and revoked, which is the intent (probe 3). Revocation is
  enforced on the server and by the RFID unlock path (`apply-actions.js:122-138`, `:509-530`). A door already open
  stays open, which matches "unless it was already open". The pass stays in the kit as a dead card; the HaX line
  should say so.
- **(b) Keep `remove_item`**, and have the validator owner (not FP-B) count timer and `triggerOnInteract`
  `give_item` items in `items(d)`. That puts an engine-tooling change on the critical path, and it needs its own
  test.

Either way, FP-B must run the validator before it commits FP-3. The plan's §11 promise to stop rather than work round
a failure covers this.

---

## The engine paths (verified; no blocker)

- **`unlock_object` on the drawer.** The favour handler appends `reward` after the favour item's `remove_item`
  (`deduction_case.rb:501-502`). The runner calls `unlock_object!` on the server (`:597-598` to `game.rb:717-726`;
  `sc3_reception_drawer` is not a second-step id, `:719`) and still sends the client an effect (`:612`). The client
  emits `object_remotely_unlocked` and skips the persist POST for `deduction_server` (`apply-actions.js:365-379`).
  The listener clears `scenarioData.locked` on loaded rooms (`interactions.js:52-71`); the drawer is in the start
  room `sc3_floor`, so it is always loaded. On a reload, `game.rb:3308-3316` serves it with `locked: false`, and the
  server's container gate reads `unlockedObjects` (`game.rb:3717-3720`). FP-2's data validates clean (probe 2: only
  the scratch-location error, and the same 5 warnings as the shipped file). First live proof: `-checked`.
- **`remove_item` on an item the favour did not ask for.** It is not a server action, so it falls through to the
  client effect (`deduction_case.rb:612`). The client matches the held item by type, id or name (`apply-actions.js:114-120`).
  If nothing matches, it is a logged no-op (`:474-477`). If the item is held, it removes it and POSTs the inventory
  remove with no `used_on` (`:487-494`, `sendInventoryRemove` at `:41-74`). It works at runtime; only the validator
  refuses it (B2).
- **`set_global sc3_pass_off` reaching the client.** The server write rides back in `serverGlobals`
  (`game.rb:226-229`, `:262-264`). The deduction client applies it before it returns (`deduction-runtime.js:243-245`),
  through the shared writer, which emits `global_variable_changed` (`state-sync.js:372-395`). The HaX mapping and the
  timer cancel will see it, as `deduction_closed` does today.
- **Backfire order.** The favour earns all of the asker's cells first (`deduction_case.rb:496`), then runs the
  reward, then `onBackfire` for a guilty asker (`:503`). Pike's parcel cell is therefore always held, and the
  `tamper` steps skip it. The plan's §2 and §4 "Backfire timing" are right.

---

## Should-fix

### S1. The price is stated but not felt: the player does not know what the cupboard holds

FP-2 deletes "The forum console lives in there" from both `ask_favour` blocks (`sc3_manager.ink:60,63`,
`sc3_developer.ink:53,56`). After that, the only thing a favour-taker knows about the cupboard is the master key
(`ask_shelf`, HaX's start tip), and the favour has just made the key unnecessary. "The cupboard's shut to you. That's
what the favour cost." then names the loss of nothing the player knows about. It is fair, because it is stated, and
it removes the BC3 "a cost means guilty" tell. But it will read as flavour, which weakens the lesson "favours have
costs". **Fix (FP-D):** name the console once where the loss is stated, for example "...the cupboard's shut to you,
and the forum's admin console with it." It names no member, so §9's watch item (Osei suspicion) still applies but
the risk does not grow. Alternatively keep one console line in the asks.

### S2. The price is only stated after the fetch

The plan states the cost at the `hand_over` confirm (§4 "Fair, because it is stated before the choice"). The real
choice is made at the offer, and by the confirm the player has already walked to the locker room and back. A price
first heard after the work is done feels like a trick, which is the "punishment" reading §9 wants to avoid. **Fix:**
also state it at the door, in HaX's first `sc3_cupboard_tried` message (the `sc3_offer_open` variant, scenario
`:597-604`, line `:600`), for example "Or take an offer, but you'd be in on their say-so and IT will cancel the pass. Check
their story first: ...". It is the same for every asker and names no one. This needs an owner question (OQ5 below).

### S3. Three pointers send a favour-taker to a door that is now shut

After `sc3_pass_off`, three lines are stale: HaX's `start_tip` ("The key to the parcel book is behind the IT cupboard
door.", `sc3_hax.ink:34`), the drawer's observation ("Locked; the master key for the drawers hangs in the IT
cupboard.", scenario `:733`, unchanged after a remote unlock), and both `ask_shelf` lines (kept on purpose by the plan
§3). A player who re-asks HaX "Where do I start?" is sent to a shut door. **Fix:** gate the tip on `sc3_pass_off`
("Your drawer's open: the parcel book is in it."). Leave `ask_shelf` alone. Leave the drawer observation too, or
drop its second sentence; the one-click open makes it harmless.

### S4. The second asker and the waiter are promised an open drawer, and Wren's note names a cost that did not bite

- After one favour, or after a waiter has opened the drawer with the master key, the other asker's `start` cue,
  `ask_favour`, `code_again` and bark still promise "I'll get the reception drawer opened". That reward is dead. The
  favour still pays ("you'll see everything about <Name>", S4 holds), but the line is false. **Fix:** a variant gated
  on `sc3_parcel_record_seen`, the same for both askers, e.g. "Bring it back and I'll owe you one."
- Wren's new "it only cost you the day pass" note (plan §4, `:1646`) is hollow for a waiter who already used the pass
  on the cupboard. That is the same fault the plan fixes in "only a keycard". **Fix:** FP-D words the note so it is
  true in both cases ("...and building IT cancelled your day pass"), or adds a condition on `sc3_it_pass_sent`.

### S5. The proof jobs the plan relies on are not all in the sweep

`SHOWCASE_STATUS_2026-12-03.md:22`: `-checked`, `-backfire-checked` and `-cardholder` are not in JOBS, and
`-declined` is red (FAIL 10:39, fix `4557b7d16` not re-run). The plan names `-checked` and the new `-late` as the
first live proofs of both engine paths (§11). **Fix:** FP-P runs `-checked`, `-backfire-checked` and `-late` by name.
Before FP-B lands, FP-P re-runs `-declined` on the old build, so a failure afterwards is known to be new.

### S6. "One click versus 145 s" overstates the pull: measure the time to the call as well

BC3 filled the 120 s with required work (floor plan, forum, Osei). A waiter does that work during the wait. A
favour-taker spends the fetch (about 45 s) walking and has to do the reading afterwards. The net saving to the
**call** can therefore be much smaller than the 85 s to the **book** in §5. The pull is real, but most of it comes
from the offer naming the goal at the moment of wanting, not from the clock. **Fix:** FP-P reports the time from
door to book and from door to call for each lane. §9 should judge the pull on what the player says ("I took it to
get the book") as much as on seconds.

### S7. The locker-room door: not a blocker to FP-B, but a precondition of the blind re-check

The validator flags it as a warning (DOOR1: `sc3_floor` south door, 10 px free against an 18 px body; probe 2,
warning 1; `DOOR_LANE_REPORT.md:89`). Every favour item lies behind that door, and FP-2 makes the favour the lane
most players will choose. The bridges cross it with the pathfinder (`test-bridge/index.js:1388-1410`, up to three
`moveTo` tries); `-checked` and `-backfire` PASS with `enter`. So it does not stop FP-B or FP-P. But the check is a
straight lane, and a Sonnet blind player uses the same bridge `enter`, so **the blind re-check cannot show whether a
human gets stuck**. **Ruling:** it is not a must-fix before FP-B. It must be fixed (move the collision, or use another
room type or door side, as DOOR1 advises), or shown clear by a keyboard-walk probe, **before the wave-5 blind re-check
and before any showcase release**. Add it to §6 as a wave-5 entry condition.

---

## Minor

- **M1. Guest-card leftovers the plan does not list.** `sc3_manager.ink:13` (`VAR sc3_keycard_returned`) and the
  header lines 3-4; `favours.sc3_manager.debriefLine` (scenario `:1556`, "only a keycard" again, though the guilty-only
  debrief never shows it) and `_why` (`:1557`, "Her guest card is a held item given in her hand-over ink"). Add them
  to FP-2's targets.
- **M2. "That's what the favour cost."** For Pike, "pages are missing" arrives one second later and contradicts
  the line. FP-D could use "That's the price you knew about." It sets up the backfire without a guilt tell. Wren's
  helpers will feel a moment of doubt, which is the lesson.
- **M3. The cancellation has no server teeth with `remove_item`.** The pass is a declared grant that can be claimed
  from the server at any time (probe 2, warning 23), so a forged request could get it back after FP-3. Best effort,
  showcase only: record it in §19's teeth audit. Option B2(a) gives server-side teeth.
- **M4. A pass already being given when the favour lands.** If the timer's `give_item` is settling as the favour
  reply arrives, the `remove_item` no-ops and the pass lands afterwards. The window is tiny. B1's conditions and
  B2(a)'s revocation both close it.
- **M5. Pike's "I'll get the reception drawer opened".** Coming from a freelancer, this suggests odd access. It is a
  hint towards the guilty member, not a red herring, and about as strong as today's "door app". Add to §9's watch
  list: do players read it as a tell before the hand-over?
- **M6. FP-1 lands earlier than the plan says.** Pike's favour earns all his cells (`deduction_case.rb:496`), so his
  label "(a small box, taped shut)" appears on the board at the hand-over, before the torn book. That is good (the
  sting comes at once), but `-backfire` should check the label straight after the hand-over, not only after the
  book.

---

## The questions asked

- **Fun: does the favour now tempt?** Yes. The offer names the book at the moment the player is blocked, and both
  offers are equal, so the decision becomes "which of these two do I trust?", which is the SC3 lesson. The time gain
  is smaller than §5 says (S6). **Is the cost felt and fair?** Fair once stated at the offer (S2). Not felt as
  written (S1).
- **Pike's backfire and the torn pages.** Both still work. The tear runs in the same request as the drawer unlock,
  before the player can read the book, so the pages show torn. They still matter about as much as before: Pike's
  favour reached the book about as fast in the old design. The van clock and the scanner recovery are unchanged. The
  real sting is still the drop walking out.
- **FP-1.** It lands without giving anything away early. The text appears only in the book, the scanner and Pike's
  withheld label (`deduction_case.rb:180-189`). Before the book, the player has "Small box." from the forum, as
  today. Tuesday-only is correct: on Monday's line the description would add weight to Osei.
- **The check lane (Osei).** Its point is sharper. Before the book, Wren and Pike both stand at 2 of 3. With equal
  reward and price, Osei's one answer (`sc3_bookkeeper.ink`, `ask_week`, grants `sc3_manager_parcel`) is the only
  thing that tells a safe favour from a dangerous one. The checked lane is also the quickest safe lane.
- **The admin console.** Losing it strands nobody. Its only fact is Osei's own name (scenario `:1107-1121`). Both
  `drop_handle` cells are on the public forum in the start room (count 2, `:1414`), so Osei is cleared by count. The
  worst case is a Pike gambler with Monday torn. Osei then has only her desk until the scanner, and her handle comes
  by count alone. Before FP-3, that player could still reach the console through Pike's cupboard reward. It is still
  solvable: `-backfire` should mark Osei "Not an agent" before the scanner and check that the call scores.
- **The owner questions.** OQ1 (a), agree: the price on every favour keeps parity and is run by the server. OQ2 (a),
  agree. OQ3 (a), agree. Files cannot be removed here, so record the retirement where the sweep reads it (JOBS) and
  in §19, not only in a note. OQ4 (a), agree: the "reward and price" wording is right, because the backfire is "what
  happened afterwards". **Missing, OQ5:** should HaX state the price at the door as well as at the confirm (S2)?
  Recommendation: yes.
- **The locker door.** See S7: not a must-fix before FP-B, but a must-fix (or a keyboard proof) before the blind
  re-check.

## Probe files (scratch, not removed)

`/data/tmp/scratch/ded-fpr/`: `patch.rb`, `patch2.rb`, `patch3.rb`, `scenario.json.erb`, `probe.log`, `probe2.log`,
`probe3.log`. Probe 1 is the plan's FP-3 data. Probe 2 is FP-2's rewards. Probe 3 is the B1 and B2(a) alternative.

---

## Response to R1

Answered in `showcase/SC3_FAVOUR_PULL_PLAN.md` rev 2 (3 December 2026). Section numbers are rev 2's.

| Item | Decision | Where in rev 2 |
|---|---|---|
| **B1** close trigger writes a server global | Accepted, as R1's fix. `t_sc3_pass_off_closed` is dropped. Both pass timers keep `cancelOnGlobal: deduction_closed`; each timer action (`give_item` of the pass, `set_global sc3_it_pass_sent`) gains `"condition": "!globalVars.sc3_pass_off"`. The give-item-condition warning is expected and listed | §4 data table (timers, triggers rows); §6 FP-B proof; §8 `-checked` |
| **B2** `remove_item` of the pass is DL14 | Option (a): `revoke_card sc3_it_card`, with `"revoked_card_ids": []` declared. The validator is not changed (option (b) not taken). The pass stays in the kit as a dead card and HaX says so. The grant-and-revoke warning is expected | §4 data table, "Server teeth"; §7; §8 `-late`; §11 |
| **S1** price stated, not felt | Accepted. HaX's cancel message names the forum's admin console | §4 "Fair"; HaX mapping row |
| **S2** price only after the fetch | Accepted, as a recommendation built by default, not an owner question: one shared price line in both asks (the one place every favour-taker hears before fetching, since the offer can open after the door try), HaX's door line (offer variant), and the confirm | §4 "Fair" points 1-3; §6 FP-D; §8 `-checked`; §10 note |
| **S3** stale pointers to the cupboard | HaX's `start_tip` gains a drawer line when `sc3_pass_off or sc3_drawer_open`. `ask_shelf` left alone. The drawer observation drops "Locked; " | §3 data table (`:733`); §4 ink targets |
| **S4** second asker / waiter promised an open drawer; Wren's note | A drawer-already-open variant ("Bring it back and I'll owe you one.") for both askers' `start`, `ask_favour` and `code_again`, on `sc3_drawer_open` (client-only global from an `item_unlocked` HaX mapping, never in a reward, to avoid B1's fault) or either `deduction_favour_*`. The door bark fires before any drawer opens, so needs no variant. Wren's notes state the cancellation, true in both cases | §3 data and ink tables; §4 notes row; §8 master-key step, `-backfire` |
| **S5** proof jobs not in the sweep | FP-B adds `sc3-favours-checked`, `-backfire-checked` and `-late` to JOBS (`tools/playtest/se/run-suite.sh:66`), `-cardholder` left out. New FP-P0 re-runs `-declined` before FP-B | §6 FP-P0, FP-B, FP-P; §8 |
| **S6** time to the call | FP-P logs door-to-book and door-to-call per lane; §9 judges the pull first on what players say | §5 note; §6 FP-P; §9 |
| **S7** locker door | Not a blocker to FP-B or FP-P. Entry condition for wave 5 and any release: fixed, or shown clear by a keyboard-walk probe both ways. Route is OQ5 (recommend probe first) | §6 "Locker door" row; §9; §10 OQ5; §11 |
| **M1** guest-card leftovers | Added: `sc3_manager.ink:13` VAR, header lines 3-4, `debriefLine` `:1556`, `_why` `:1557`; the static grep covers them | §3 tables; §8 static proof |
| **M2** "That's what the favour cost." | Now "That's the price you knew about." | §4 HaX mapping row |
| **M3** no server teeth | Closed mostly by B2(a): the revocation is merged grow-only on the server and the RFID checks refuse the card. The remaining gap (a client that never syncs it) goes in §19's teeth audit | §4 "Server teeth" |
| **M4** pass landing as the favour lands | Closed by the timer condition and by the revocation (by `card_id`, so a late card is dead too) | §4 "Server teeth" |
| **M5** Pike's drawer offer as a hint | On the §9 watch list; a fair hint, not a red herring | §3 "Pike's offer"; §9 |
| **M6** label lands at the hand-over | `-backfire` checks the label straight after the hand-over, before the book; also Osei cleared by count before the scanner | §8 `-backfire` |
| **OQ1-OQ4** | Unchanged, R1 agreed. OQ3 records the retirement in JOBS and §19 | §10 |
| **OQ5 (R1's)** | Not an owner question (built by default, see S2). Rev 2's OQ5 is the locker-door route | §10 |
