# C2 review: design, board and fixtures half

Round C2, 2026-12-02. Scope: plan §1, §3, §6, §7, §9, §13, lint DL32(c) to (e), T10 leak cases.
Inputs: the plan at HEAD, C1_DESIGN.md / C1_ENGINE.md outcome lines, `git diff be122e902 HEAD`, SIGNOFF_ANSWERS_2026-12-02.md Part 1.
Read-only review; findings appended as found.

## Findings

Line numbers are the plan's at HEAD (6593d7fd tree). "User" says whether the fix needs the user.

### C2-D1 (blocker) `debrief.closingLine` ships in the bootstrap and names the solution in A, B and C

**Outcome (round C2 fix, engine and minors):** not fixed here: a leak fix, owned by the opus55 fixer working in the plan at the same time.
**Outcome (round C2 fix, leaks):** fixed (plan §4.1, §4.10 invariant 10 and T10, §6.7, §7.10, §11.9): `debrief.closingLine` moves from Kept to Removed and is sent in `deductionReveal`; T10 asserts it is absent before disclosure and present in the reveal. No fixture text changes.

§4.1 "What the browser receives" (plan ~959-963) keeps `debrief.closingLine` "as authored" in the public
view, and T10 (§4.10 invariant 10, ~1516-1521) does not list it among the removed keys. The fixtures'
closing lines are true-on-every-run summaries of the answer:
- B (§4.9, line 1381): "... Okoro fitted all three." (names the guilty);
- A (§9.2, ~4561): "The key had one owner, and Marsh's marks added up to three. A ward charm cleared
  Ishikawa, and the badge log cleared Delacroix." (Marsh guilty by Devotee; two innocents cleared);
- C (§9.3, ~4883): "Novak's bag held the burner. ... The door log cleared Ahmed, and Baptiste never went"
  (the whole solution).
D's is neutral. So the browser holds the answer at load in three of four fixtures, and T10's Rails, node
and live checks would all pass (they scan conditions, removed keys and the skeleton, not this string).
Fix: move `debrief.closingLine` from "Kept" to "Removed" in §4.1 and send it in `deductionReveal`; add it to
invariant 10 and T10's removed-key list; §6.7 reads it from the reveal. No fixture text needs to change.
User: no.

### C2-D2 (major) DL32(c) as worded misses the two-of-three leak that C1-1 found in C

**Outcome (round C2 fix, engine and minors):** fixed (plan §8 DL32(c), §11.5): the same finding as C2E-3.

§8 DL32(c) (line 4034) fires only "when no shipped condition or ink conditional tests that same value for
**some other** suspect". C1-1's original C leak was "<Full name> was taken down for nothing." written for
Ahmed and Baptiste only: each has another suspect testing `wrong_guilty`, so the lint is quiet, and the
missing suspect is the guilty one. The rule in §3.9 (~622-626) and §7.10 says "for every suspect"; T10's
scan (~1549, "the set of values tested ... is the same for every suspect") is right, so only the lint is
short. §11.5 (~6247-6251) has only the one-suspect mutation (A's Venn-only line), which both wordings catch.
Fix: DL32(c) fires when some suspect lacks a test of a value that another suspect's condition tests (the
set of tested values must be equal across suspects, as T10 says). Add a §11.5 case: C's credits with
Novak's "taken down for nothing" line removed (two of three) gives the error. User: no.

### C2-D3 (major) Shipped text, not only conditions, names who holds a deciding clue

**Outcome (round C2 fix, engine and minors):** not fixed here: a leak fix, owned by the opus55 fixer.
**Outcome (round C2 fix, leaks):** fixed (plan §3.9 "Text parity" beside outcome parity, §7.10, §8 DL32(f) warning on a suspect's name next to a clue word in shipped strings, §11.5 cases). A's key credits lines name the role ("the keyholder"), and their conditions read only the player's choice or a neutral global; C's reader hint is dropped from the trigger, and the cell's own text, sent with the claim, says it (the P10b-E4 re-key stays a 10b follow-up). The dialogue review covers what the lint cannot see.

Outcome parity (§3.9, §7.10, DL32(c), T10) checks what a condition tests. Line text that ships whole is not
checked, and two fixtures put a deciding clue in it:
- A's credits key lines (§9.2, ~4517-4521), in the bootstrap's music entry from load: "You faced Okafor down
  in the hall, key and all.", "The key was taken off Okafor at the door.", "You watched Okafor, and she
  walked out with the key.", "The key came off Okafor in the hall." The brass key has count 1 and the
  Keyholder profile is `has brass_key`, so any one of these says Okafor is guilty. Their conditions read
  the player's choice (the C1 fix), but the text still names her.
- C's `t_c_badge` (§9.3 route table, ~4719): a top-level trigger (bootstrap) whose `hint` reads "Reader:
  last used 03:40, the night of the leak, with this badge." with `where: { cardName: "Novak's badge" }`.
  That is Novak's `no_alibi` cell in words. In state O her quarry trip is already T by the pigeonhole step
  (§9.3 hand check), so bootstrap plus the opening room convicts her through the profile's second branch.
Fix: a rule in §3.9/§7.10 beside parity: shipped text (credits and closing-card lines, trigger and timer
`hint`/toast messages, `eventMappings` barks) must not state an unearned cell's clue for a named suspect;
write it neutrally ("You faced the keyholder down in the hall." / "The key changed hands in the hall.") or
keep the line server-held. C's reader hint can drop the badge's owner from the shipped data by keying on
the reader rather than the card (P10b-E4's `targetId` re-key, already planned) and saying "with a copied
badge" only, or move the hint into the door log the player reads. A DL32(f) warning can match a suspect's
name or id next to a marked clue's label in shipped strings; the dialogue review covers the rest. User: no.

### C2-D4 (major) Room payloads carry clue content and the unique-item hook; T10 and §13.8 do not cover them

**Outcome (round C2 fix, engine and minors):** not fixed here: a leak fix needing the user's choice; owned by the opus55 fixer.
**Outcome (round C2 fix, leaks):** fixed with option (a), adopted by the orchestrator pending the user's confirmation (plan §4.1 "Room and NPC data in a case", §5.14, §13.8). `withhold_case_ties!` in `deduction_case.rb`, at the end of `filtered_room_data`, on `GET /container` and in the public-view step, strips unearned cells' `revealsFacts` ids (the server earns from its stored copy; the add answer's `facts` drive the client grant), rewrites cell grants in shipped actions to a route form the server resolves (`deduction/fact` with no `fact`), drops hooks on `se_intel_<cell>` (authored as server-run `onEarn` writing a neutral global; A's HaX call uses it), and drops text-form timeline entries on a cell (fact form, text in the cell's `timeline`, packet P10-CB; D's guard log). NPC inventories ship, under a comparable-items rule (A and D: every guest or passenger holds a neutral "Key"). T10 gains a room scan; §1 is softened; §13.8 lists the best-effort limits. Non-case payloads stay byte-identical (invariant 6, golden room answers in §11.9).

`GET /room/:id` serves `filtered_room_data` (`app/models/break_escape/game.rb:3004-3041`), which strips
`requires`, locked contents, networks and author notes, but keeps NPC `itemsHeld` (with each item's id,
name and `revealsFacts`), objects' `triggerOnInteract` texts, `commandBoard` configs and NPC
`eventMappings` (the controller only annotates stations, `games_controller.rb:4575-4610`). In the fixtures:
- A, start room `a_hall`: Okafor's `itemsHeld` holds `brass_tesseract_key` with `revealsFacts:
  ["a_okafor_carry_1"]` (the C1-3 fix adds that list; the key was there before). HaX's `eventMappings` on
  `global_variable_changed:se_intel_a_okafor_carry_1` (the unique-item hook, §7.8) is in the same payload.
  Either says Okafor is the Keyholder at load. HaX's served ink says it too ("Only one of those keys
  exists, and Okafor has it."), which §13.8 accepts as "ink is served whole", but the room payload is not
  ink and is not in that acceptance.
- D, car 3 (opens at stop 2): the guard's log `timeline` has one entry per cell, each text the cell's clue
  ("the K packet writes one per remaining cell", §9.4 ~5100), so Volkov's brass key and de Vries's ring and
  SIM ship before they are found. Volkov's dropped key (car 4) is the same as A's.
§1 (line 79) says "the browser never learns who is guilty before the case discloses it", with best effort
limited to ink and the light claim check; T10 scans the bootstrap and the served ink only.
Fix options (the user picks how far "best effort" goes):
(a) withhold: strip a suspect's held evidence items (those whose `revealsFacts` name a cell, or whose
   `itemsHeld` entry is a cell's KO drop) from the room payload until the KO, as `DeclaredGrants`
   withholds a grant's contents today (`game.rb:2768-2771`), and serve command-board timeline entries
   for cells only once the cell is earned; drive the unique-item call from a server-returned effect on
   the cell's earn instead of a shipped `eventMappings` entry;
(b) accept: add "room payloads (held items, object texts, command-board timelines, NPC mappings)" to
   §13.8's best-effort list and to §1, and soften §1's "never learns".
Either way the cheap part is needed now: D's guard-log timeline entries should be written only for cells
that are fadable or already granted from the same room (or carry the text in the fact, which is withheld),
and T10's live check should also read a room payload. User: yes (a or b).

### C2-D5 (major) DL6 and the reachable-facts set no longer model a KO drop after C1-3

**Outcome (round C2 fix, engine and minors):** fixed (plan §8 *Room of a route*, *Reachable facts*, DL6 and its mutation): a held item whose `revealsFacts` names a cell, with no `#give_item` of it, is a room-none KO drop; DL6's mutation now puts `revealsFacts` on Haddad's items with no triggers and says DL30 stays quiet.

C1-3 moved KO drops from room-less `trigger` routes to the dropped item's `revealsFacts`, and DL30 now
errors on a room-less trigger route (§8 line 4032). But DL6 (line 4008) and *Reachable facts* (~3874-3877)
still find KO drops only as routes whose room is **none**, which a legal scenario can no longer have, and
*Room of a route* (~3855-3871) has no rule for a `revealsFacts` item held by an NPC with no `#give_item`.
So DL6's "undecided only until the KO-drop routes are added" warning can never fire, and DL6's own §8
mutation (B with `t_b_ko_1`/`t_b_ko_2` on `item_picked_up` for Haddad's held items) now also gets DL30's
room-less-trigger error while the row says "co-fires: none". No fixture's result changes (A and D both
have non-KO routes to their held keys), so this is validator wording, cross-section with the engine half.
Fix: treat an item in an NPC's `itemsHeld` whose `revealsFacts` names a cell, with no `#give_item` that
hands it over, as a server-earned route of room **none** (KO-only) for DL6 and the reachable set; rewrite
DL6's mutation to put `revealsFacts` on Haddad's held items (no triggers). User: no.

### C2-D6 (minor) Wrong file:line for the inventory stamp
§9.1 (line 4104) and §9.2 (line 4404) cite `games_controller.rb:4524` for `add_inventory_item!(item,
fact_source: true)`. That line is the flag-station reward path. The take, NPC give and KO-drop pickup go
through the inventory `add` action, `games_controller.rb:1500-1502`, where `fact_source` is true unless the
item's location is a declared grant. Cite that.

**Outcome (round C2 fix, engine and minors):** fixed (plan §9.1, §9.2): cites the inventory `add` action, `games_controller.rb:1500-1502`.

### C2-D7 (minor) §9.2 says the server reads the warden's `condition`; it is a client effect
`reveal_hostiles` is browser-run (§4.1 table ~991; §5.14 ~2741: only a server-run action's condition is
read by `ActionCondition`), so the browser's `applyActions` evaluates `deduction_wrong_calls >= 1`. It works
(the counts are applied before effects run), but §9.2 (~4545) and §3.9 should say "the browser reads it
after the server's writes"; C1-6's outcome line repeats the error.

**Outcome (round C2 fix, engine and minors):** fixed (plan §9.2): the warden's `condition` is read by the browser's `applyActions` after the server's writes. §3.9 carries no such claim in the text I found, so it is unchanged.

### C2-D8 (minor) T10 / invariant 10 contradicts C's `at: "verdict"` costs
Invariant 10 (~1516-1518) and T10 say that under `reveal: "end"` a wrong verdict writes no outcome-based
global before close. C writes `c_keycard_revoked` and `c_pull_out` at the verdict by design (§3.9 allows
`at: "verdict"`; C's `twistNote`). A T10 author would fail C or weaken the check. Say "no `deduction_*`
outcome or count global, and no global outside an `at: "verdict"` action". The C-wrong bridge's "no outcome
shown" (~4919) means "no outcome text", since the keycard loss is the outcome shown.

**Outcome (round C2 fix, engine and minors):** fixed (plan §4.10 invariant 10 and T10): no `deduction_*` outcome or count global and no global outside an `at: "verdict"` action under `reveal: "end"`. C's "no outcome shown" bridge wording is left as is.

### C2-D9 (minor) DL32(e) is satisfied by a list whose innocent cell is always already held
A tamper fades the first unheld fact, so a list `[<innocent opening fact>, <guilty cell>]` passes DL32(e)
yet every toast in play names the guilty suspect. Count only cells that are not opening facts. Also the
§7.2 sample (~3356-3361): its text "A badge record has gone missing." is wrong when Haddad's access is held
and `b_okoro_device` fades; make the text neutral ("A record has gone missing.").

**Outcome (round C2 fix, engine and minors):** fixed (plan §8 DL32(e) counts only cells that are not opening facts; §7.2 sample reads "A record has gone missing.").

### C2-D10 (minor) §7.4 sample accusation names the clue in Okafor's ink only
"Narrator: You tell Okafor what you know about the key. #verdict:accuse" sits directly above the rule
that every suspect's accusation is written alike. As a copied sample it puts the brass key in Okafor's
served ink alone. Use a line every suspect can share ("You tell Okafor what you've found.").

**Outcome (round C2 fix, engine and minors):** fixed (plan §7.4 sample): "You tell Okafor what you've found."

### C2-D11 (minor) In C, a first wrong call is a shortcut to the office
Before a wrong call the office code comes from Baptiste's bag (bedroom by keycard, then a lockpicked
drawer). After one, HaX gives the code at once (§9.3 ~4706-4708), and Baptiste is still decided by the
travel log's count. So the keycard loss closes only redundant routes and opens a shorter one: the felt
in-play cost of a first wrong call is a toast and a story beat; the second brings the pull-out offer;
the real cost is the skipped solved task (`tasks` scoring). DL9 counts it as `costly` correctly. If C is to
show "a wrong call changes what you can do next", gate HaX's code on the bedroom being unreachable (no
contact left to open it) or make it cost something (HaX's trust line). Planner's call. User: no.

**Outcome (round C2 fix, engine and minors):** not fixed: the reviewer calls it the planner's call (gate HaX's code on the bedroom being unreachable, or add a trust cost); it needs a design decision on C's fixture, not a text edit.
**Outcome (round C2 fix, leaks):** fixed (plan §9.3, §8 derived sets, C's wrong bridge, §13 row): HaX's office code is gated on the keycard being revoked and both contacts who could open the bedroom being out of the scene (sent to wait or knocked out); the contacts' bedroom offer is a charged ask (15 influence, can meet a wary refusal). A first wrong call now costs the keycard plus a contact's favour; HaX's code is only the safety net. DL6 still passes through the contact's door and the bag's code.

### C2-D12 (minor) §13.8's parity item: clear enough to decide, but say what parity does not cover
The item states the trade well (shared sentences vs a server-composed list). Add one sentence: parity
covers conditions only; line texts (C2-D1, C2-D3) and room payloads (C2-D4) need their own rule, so the
user does not read "outcome parity" as closing every leak. Its jargon "a per-suspect stake global is
written on both outcomes of the verdict" could read "a consequence for accusing one suspect happens
whether or not they were guilty".

**Outcome (round C2 fix, engine and minors):** fixed (plan §13.8 parity item): one sentence that parity covers conditions only, and the jargon clause is spelled out.

### C2-D13 (minor) Fixture item id keeps "tesseract"
A's dropped key is `brass_tesseract_key`; the user asked to rename the Tesseract Institute (Part 1, "First
real missions"). Fixture-only, but the id is copied into triggers and bridges; rename now (`a_brass_key`).

**Outcome (round C2 fix, engine and minors):** fixed (plan §9.2): the item id is `a_brass_key` everywhere.

## C1 findings in scope: re-check

| C1 | Status at C2 |
|---|---|
| C1-1 | Fixed for conditions (A's ten all-guest lines, C's per-contact lines, Venn's `lose_ally` on both lists, T10 scan). Lint wording short (C2-D2); texts not covered (C2-D1, C2-D3) |
| C1-2 | Fixed (§3.6, §7.6, P12, DL32(e), D's mixed stops). Lint weakness C2-D9 |
| C1-3 | Fixed in fixtures (A, D `revealsFacts`, no room-less route). Citation C2-D6; DL6 model gap C2-D5; the held item itself leaks (C2-D4) |
| C1-4 | Fixed (C's wrong bridge asserts request order and Novak's `act`) |
| C1-5 | Fixed (C's kits on `Narrator:` lines with `_why`; Novak's lie untagged; D's three routes with `_why`) |
| C1-6 | Fixed (A's warden on `deduction_wrong_calls >= 1`; §9.5 row). Claim about who reads the condition, C2-D7 |
| C1-7 | Fixed (B's `hr_summary` `revealsFacts`, trigger kept for the toast; §9.5 row) |
| C1-9 to C1-21 | Spot-checked; all landed as their outcome lines say |

## Fixture check

- **B**: decidable in the order of §9.1's bridges; the four grievance cells now earn on the server from a
  container the PIN guards (contents ship only after unlock), and the trigger's claim works in either
  order. Leak: C2-D1 only. `light` and honest.
- **A**: decidable in every state of the hand check; the warden makes a wrong call after the coats cost
  something (a harder end fight). Leaks: C2-D1, C2-D3, C2-D4 (Okafor named three ways from the start room).
- **C**: decidable; Baptiste by the gossip or the travel log count. Leaks: C2-D1, C2-D3 (Novak). Felt cost
  of a first wrong call is weak (C2-D11).
- **D**: decidable and fair; tamper stops mixed. Leak: C2-D4 (the guard log's timeline, once car 3 opens).
- §9.5 still matches what each fixture proves, except that the T10 row cannot pass honestly for A, B and C
  until C2-D1 and C2-D3 are fixed (it passes vacuously as T10 is written).

## Verdict

Not ready: the C1 parity fixes are sound for conditions, but the answer still ships in the bootstrap
through `debrief.closingLine` in three fixtures (C2-D1) and through line text in A and C (C2-D3), and room
payloads leak the deciding items in A and D (C2-D4, which needs the user's call on how far "best effort"
goes). The lint gap (C2-D2) and the DL6 model gap (C2-D5) are planner fixes. Fixture solvability and the
routes the server accepts are fine.

Counts: blocker 1, major 4, minor 8.
