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

---

# Review round 2 (delta review of plan rev 2, `3a4130312`)

3 December 2026. Read: the build brief, rev 2 of `showcase/SC3_FAVOUR_PULL_PLAN.md`, the Response to R1 table above,
and the engine and scenario lines cited below (file:line at `3a4130312`). No live game was run, nothing was edited
but this file. R1's probe 3 log (`/data/tmp/scratch/ded-fpr/probe3.log`) was reused for the validator's view of
`revoke_card` (2 errors: the scratch-location one and the undeclared `revoked_card_ids`, which rev 2 declares; 7
warnings, which is the shipped five plus the two rev 2 lists).

**Counts: 0 blockers, 0 majors, 3 should-fix, 5 minor.**

**Verdict: GO.** Every R1 blocker and should-fix is resolved in the plan and the engine claims hold in code. The
three new should-fix items are one-line data or ink edits that FP-D and FP-B can take from this review; none changes
the design. Fold R2-1 and R2-2 into the plan's §4 tables before FP-B starts, because both are visible to every
favour-taker.

## R1 findings: resolved?

| R1 | Resolved? | Evidence |
|---|---|---|
| **B1** close trigger writes a server global | Yes | No new trigger. `deduction_case.rb:325-327` puts each deduction `set_global` key in the server's names, so `sc3_pass_off` in a reward is server-owned and a client write would be dropped (`game.rb:982`) and refused (DL33). Rev 2 writes it only from the reward. `cancelOnGlobal: deduction_closed` is still valid on a timer (`scenario-timer-dispatcher.js:262-272`, the handler fires on any truthy value). Per-action `condition` is read when the action is reached (`apply-actions.js:296-299`, strict grammar, `!globalVars.x` is in it), and the server runs `ActionCondition.evaluate` on reward actions too (`deduction_case.rb:577`). **But the timer has a third action the plan does not condition: R2-1** |
| **B2** `remove_item` DL14 | Yes | `revoke_card` is not a server-run action, so the runner returns it as a client effect (`deduction_case.rb:575-612`, the `else` falls to `client << effect`). The client appends the id to `revoked_card_ids` and calls `stateSync.sync()` (`apply-actions.js:509-530`). The server merges it grow-only (`game.rb:988-997`, the branch runs before the read-only check, so it is not dropped). The cupboard door is `lockType: rfid`, `requires: sc3_it_card` (`scenario.json.erb:927-928`), so the server's `held_rfid_cards` and `rfid_requires_card` exclude a revoked id (`game.rb:4457-4470`, `:4543-4548`), and the client path refuses it (`unlock-system.js:112`, `:168`). A door already open stays open. Probe 3 already ran `revoke_card` with the grant: only the missing declaration errored. See R2-4 for one wording point |
| **S1** price not felt | Yes, with R2-3 | The cancel message names the console. The loss is still only named after the hand-over (R2-5) |
| **S2** price after the fetch | Yes | Coverage is complete in both orders, by two routes together, not by one (R2-5). Door-first: the bark carries item, place and code (`:449-454`) but no price; HaX's offer-variant line fires on the same event (`sc3_cupboard_tried`, `:595-602`) and carries it. Desk-first: the `start` cue says only "ask me", and the item, place and code are in `ask_favour` (`sc3_manager.ink:59-66`), so the price line there is heard before any fetch. `hand_over` needs `sc3_manager_asked`, which only `ask_favour` sets, so the confirm can never be reached unasked |
| **S3** stale pointers | Yes | `start_tip` gated on `sc3_pass_off or sc3_drawer_open`; drawer observation loses "Locked; ". Every favour sets `sc3_pass_off` and every master-key opening sets `sc3_drawer_open` (below), so the `or` covers every order |
| **S4** second asker, waiter, Wren's notes | Mostly | The `sc3_drawer_open` design works (below). The variant keeps the price clause, which is false for the second favour: **R2-2**. Wren's two notes now state the cancellation, which always happens: good |
| **S5** JOBS and `-declined` | Yes | FP-P0 re-runs `-declined` before FP-B; FP-B adds the three jobs and leaves `-cardholder` out |
| **S6** time to the call | Yes | FP-P logs both times; §9 puts what the player says first |
| **S7** locker door | Yes | Wave-5 entry condition; OQ5 (probe first) is the right route |
| **M1-M6** | Yes | Each is in the Response table and in the tables it names. M6's early label is correct: the favour earns every cell of the asker before the reward (`deduction_case.rb:496`) |

## The engine questions

**`sc3_drawer_open` and `item_unlocked`.**
- **Master key: fires.** The drawer is `type: safe`, `lockType: key`, `requires: sc3_master_lock`
  (`scenario.json.erb:726-777`), it has `contents`, so a key opening runs `unlockTarget` (`unlock-system.js:1863`),
  the `scenarioData` branch, which emits `item_unlocked` with `itemId: lockable.scenarioData.id`
  (`unlock-system.js:1906-1913`; the no-`scenarioData` branch at `:1948` uses `lockable.id`). The id is
  `sc3_reception_drawer`, so the mapping condition `data.itemId === 'sc3_reception_drawer'` matches. The same
  pattern is in use at `scenarios/test_access_signin/scenario.json.erb:165`.
- **Favour `unlock_object`: does not fire.** The client effect emits only `object_remotely_unlocked`
  (`apply-actions.js:365-372`), and that event's one listener just clears `locked` (`interactions.js:52-71`). So
  `sc3_drawer_open` stays false after a favour, by design. That is safe, because every favour writes
  `deduction_favour_<id>` and `sc3_pass_off`, and the plan's gates read those too (`start_tip`, the variant). The plan
  should say this in one line so FP-B does not "fix" it by adding a write to a reward (that is B1 again).
- **Server never reads it.** The sync's read-only set is built from deduction rewards' `set_global` keys, the fixed
  names and the credit globals (`game.rb:982-986`; `deduction_case.rb:318-328`). `sc3_drawer_open` is in none, so the
  client mapping's write is accepted and persists. Nothing server-side evaluates it today: not the book's
  `textVariants`, not `finalCall.requireGlobal`, not any reward `condition` (those are read by the server at
  `deduction_case.rb:577`). Guard for FP-B: a grep that `sc3_drawer_open` appears only in the globals list, the HaX
  mapping and the inks. If it ever goes in a reward condition, a container `textVariant` or a verdict gate, the server
  would read false after a key opening and disagree with the client (R2-6).
- **Inks can read the new globals.** `syncGlobalVariablesToStory` copies every scenario-declared global that the
  story also declares as a `VAR` (`npc-conversation-state.js:462-520`). Both new globals are declared in
  `globalVariables`, so each ink needs its own `VAR` line. `deduction_favour_sc3_developer` is **not** declared in
  `sc3_manager.ink` today (only `_manager` is, `:7`), and the reverse for the developer ink; rev 2 says both
  inks declare both. `sc3_pass_off` is server-written and reaches the client before the favour reply returns
  (`deduction-runtime.js:243-245`), the same path as `deduction_closed`, which HaX's ink already reads.

**Timer actions and `cancelOnGlobal`.** Confirmed as above. A timer whose action conditions fail still counts as
fired (`gives` is empty, so `_markFired` runs). The give-item path is client-initiated, so a skipped action asks the
server for nothing. The validator's "server does not read a `give_item` condition" warning is correct and listed.

## New findings

### Should-fix

**R2-1. The pass timer's third action, the "pass sent" hint, is not conditioned.**
`sc3_it_pass_timer` has three actions, not two: `give_item`, then `hint` ("Building IT have sent you a Temporary IT
pass ... it is in your kit.", `scenario.json.erb:376-393`). Rev 2 conditions the `give_item` and the notice timer's
`set_global` only. A favour finished before 120 s (the normal favour-taker, door to book is 60 to 90 s in the plan's
own table) leaves the timer to fire, and the player gets a toast saying the pass is in their kit, with no pass, after
HaX has said it is cancelled. **Fix:** add `"condition": "!globalVars.sc3_pass_off"` to the `hint` too (§4's timer
row says "each timer action"; make it three, name it). Add to `-checked`: no "Temporary IT pass" toast either.

**R2-2. The price lines are stale for the second favour.** After the first favour `sc3_pass_off` is true and the pass
is already dead. The drawer-already-open variant "keeps the price clause" (§3, last row), and the confirm clause is
unconditional, so the second asker says "they'll cancel your day pass" and the narrator at `hand_over` says "building
IT will cancel your day pass" about a pass that is already cancelled. HaX will not repeat it (the mapping is
`onceOnly`, and a second `set_global` of the same value is no change). This is the path `-backfire` walks (Pike, then
Wren's `ask_favour`). **Fix:** gate the price clause in `ask_favour` and the confirm clause on `not sc3_pass_off`;
when it is true, either say nothing or one short line ("Your pass is already gone, so there's nothing more to lose.").
Both manager and developer inks then declare `VAR sc3_pass_off = false` too; add to the parity probe. The second
favour is then free apart from the unfinished business, which is true and does not tempt anyone to do it for the
price.

**R2-3. The cancel message is "true in every case" only for the pass.** It says the pass "won't open the IT cupboard,
or the forum's admin console in there" and "That's the price you knew about." A waiter who already opened the
cupboard keeps it open (the plan says so itself, §4 first paragraph), so the console is not lost to them, and the
console was never named before the hand-over, so it was not "the price you knew about". **Fix (FP-D):** make the
sentence true without a state check: "Building IT have cancelled your day pass: you're in on a member's say-so
now. It won't open the IT cupboard again." Name the console in the *pre-fetch* price (R2-5), not only afterwards.

### Minor

- **R2-4. "Server-recorded" overstates the revocation.** The plan's summary and §0 call `revoke_card` "server-recorded".
  The runner hands it to the client (`deduction_case.rb:612`); the server holds it only after the client's
  `stateSync.sync()` (`apply-actions.js:525`; `game.rb:988-997`). Teeth: a forged client that never syncs it keeps the
  pass working on the server. §4 "Server teeth" already says this; change the summary words to "recorded on the next
  sync, then grow-only". `-late` (read back after a reload) is the right proof.
- **R2-5. Pre-fetch price coverage is two routes, not "the one place".** §4 "Fair" point 1 says the ask is "the one
  place every favour-taker hears before fetching". It is the desk-first route; the door-first route hears it from HaX
  (the bark has the item and code but no price). Say so. Also, it is four statements by the end (ask, HaX door line,
  confirm, HaX cancel message), plus Wren's note. Over-explaining risk: keep the ask line and the confirm clause as
  written, keep the HaX door line to the price only (it already is), and let the cancel message be the short
  R2-3 version. The price line "your day pass" assumes the pass is known: if the ask happens before the door try, HaX
  has not mentioned a pass yet. FP-D can say "building IT's day pass" in the ask, or gate the clause on
  `sc3_cupboard_tried` (it is already in the ask's gate for the desk-first route, `:30-31`), which makes the
  door-first order the only one that carries the price; the desk-first order should keep "the day pass IT are sending".
- **R2-6. Guard the client-only global.** Add one static check to FP-B: `sc3_drawer_open` is written only by the
  mapping, and read only by the inks and HaX. No reward, container `textVariant`, `requireGlobal` or reward
  `condition` may name it. Add a one-line comment at its declaration ("client-only: do not put in any server read").
- **R2-7. HaX's door messages after a favour.** The two `sc3_cupboard_tried` mappings (`:595-610`) promise "I've asked
  IT for a pass" even if the favour was done before the first door try (the asker's desk opens the offer,
  `:1508-1527`, and nothing forces the door first). Rare, because the start tip sends everyone to the door; add
  `&& !globalVars.sc3_pass_off` to both conditions so the line is never false.
- **R2-8. The drawer variant's "I'll owe you one" after a master-key opening still takes the price** (the pass
  is pending or held, so the price is real in that order). That is consistent with R2-2: gate the price on
  `not sc3_pass_off`, not on the drawer variant, so the master-key-then-favour order keeps it and the
  favour-then-favour order loses it.

## Checks on the S4 design addition, summarised

- A client-only global in a server-evaluated condition: none today (above); R2-6 keeps it so.
- Does it persist and sync? Yes, as any non-read-only global.
- Race: the mapping is `onceOnly` with `!globalVars.sc3_drawer_open`, so a second key opening writes nothing.
- Order coverage: key then favour (variant on `sc3_drawer_open`), favour then key (the key is no longer needed; the
  second route is not used), favour then favour (variant on `deduction_favour_*`; R2-2). No order leaves a line that
  promises an open drawer.

## What FP-B and FP-D should take

FP-B: R2-1 (condition the `hint`), R2-6 (the grep), R2-7 (two conditions). FP-D: R2-2, R2-3, R2-5 wording, and add
`VAR sc3_pass_off` to both askers' inks. Plan owner: R2-4's summary wording and one sentence on why the favour route
does not set `sc3_drawer_open`. None of this reopens the design, so no round 3 is needed unless FP-R2 finds a
new problem in the build.

## FP-P live run

HEAD 95bdeef0a (keyless server on :3101, one job at a time, fresh game per job). Logs in
/data/tmp/scratch/sc3-fp-live/. Run stopped after job 1 failed, per the run order.

| # | Job | Pass count | First failure | LANE_TIMES (door to book / door to call) |
|---|---|---|---|---|
| 1 | sc3-favours-checked | 28/29 FAIL | line 139 (seq 139): the "Where do I start" hub check (bridge line 69) returned false; no DIAG line is emitted by the harness or check-bridge | door_to_book_ms=54335 door_to_call_ms=133673 |
| 2 | sc3-favours-late | not run (stopped after job 1 failed) | - | - |
| 3 | sc3-favours-backfire | not run | - | - |
| 4 | sc3-favours-backfire-checked | not run | - | - |
| 5 | sc3-favours-declined | not run | - | - |
| 6 | sc3-favours-lost | not run | - | - |
| 7 | sc3-favours | not run | - | - |
| 8 | sc3-favours-release | not run | - | - |

### FP-P live run: seq 139 diagnosis and fix

Cause: a stale bridge assertion, not a game bug. The HaX phone chat keeps the whole transcript, so
after the favour the container text still held the first visit's "The key to the parcel book is behind
the IT cupboard door." above the new tip. The eval joined every snapshot and failed its negative match.
A diagnostic run on :3101 showed `sc3_pass_off` true, the new tip "The reception drawer's open now.
That's where the parcel book is kept." shown, and the old line only in the history. VAR declaration,
sync and start-tip knot are correct. Fix: `bridge-sc3-favours-checked` line 69 and `-late` line 70 read
only the text after the last "Where do I start?" prompt of the final snapshot; test
`test/js/sc3-start-tip-bridge.test.mjs`. Re-run of sc3-favours-checked on :3101: 29/29 PASS (logs in
/data/tmp/scratch/sc3-fp-fix/).

## FP-P live run 2

HEAD b7f0441fe3d30e2d94b4314b21e359de34d1bf45 at run start. Keyless server on :3101 at that commit (the shared
tree also held 22 uncommitted edits from other sessions, unchanged by this run). One job at a time, a fresh game
per job, `ONLY=<job> PLAYTEST_PORT=3101 tools/playtest/se/run-suite.sh`. Logs in
/data/tmp/scratch/sc3-fp-live2/ (one folder per job). Order as run: late first; its PASS allowed the rest.

| # | Job | Pass count | First failure | LANE_TIMES (door to book / door to call) |
|---|---|---|---|---|
| 1 | sc3-favours-late | 36/36 PASS | none (three non-failing waitFor warnings) | door_to_book_ms=182266 door_to_call_ms=193228 |
| 2 | sc3-favours-backfire | 26/38 FAIL | line 163 (seq 163): the minigame-open wait (`currentMinigame`) returned false; 12 assertions failed in all | none noted |
| 3 | sc3-favours-backfire-checked | 22/22 PASS | none | none noted |
| 4 | sc3-favours-declined | 30/30 PASS | none | none noted |
| 5 | sc3-favours-lost | 23/23 PASS | none | none noted |
| 6 | sc3-favours | 50/50 PASS | none | none noted |
| 7 | sc3-favours-release | 35/35 PASS | none | none noted |

Only sc3-favours-late wrote a LANE_TIMES note into its log. The other jobs' logs and check files contain none.
sc3-favours-backfire failed on the first run after late passed; per the run order only a late failure was a stop, so the
rest ran. Disk stayed above 800 MB free on both / and /data before every job.

## FP-P live run 2: sc3-favours-backfire diagnosis and fix

Cause: two stale bridge steps, no scenario, ink or engine bug. (1) After marking Osei Not an agent with a reason, the
reason popover was still open, so the bridge's single `mg close` (Escape) closed only the popover and the intel board
stayed open (`stillOpen:true`); every later move, interact and the drawer open were refused as `minigame-active`, which
is why the wait at line 163 returned false and 12 assertions followed. Fixed by closing with `__s.closeAny()`.
(2) Line 163 itself asserted `sc3_drawer_open===false`, but the favour reward unlocks the drawer, which fires
`item_unlocked` and sets `sc3_drawer_open` true by design (the ink reads `sc3_drawer_open or deduction_favour_*`). Live
value read at that step: master key absent, `sc3_drawer_open=true`. Assertion now `===true` (still no master key).
Re-run on :3101 (game 1649): sc3-favours-backfire 39/39 PASS. Server on :3101 stopped after.
