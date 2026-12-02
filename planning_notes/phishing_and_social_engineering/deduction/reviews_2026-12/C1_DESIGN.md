# Deduction plan review C1: design, board and fixtures half

Reviewer: C1 (design). Scope: §1, §3 (incl. §3.12, P1-P12, press-a-wary-witness), §6, §7, §9, §13.
Date: 2026-12-02. Plan at HEAD (b256b90f7).

## Findings

Line numbers are the plan's at HEAD b256b90f7. "User decision" says whether the fix needs the user or can be
made by the planner.

### C1-1 (blocker) Outcome-keyed credits lines ship the solution in the bootstrap

Plan lines 4355-4358 (A), 4675-4679 (C), 3.9 "Anything that reads globals can use them" (~587).
`filtered_scenario_for_bootstrap` (`app/models/break_escape/game.rb:2640`) strips no music events, so every
credits line and its `condition` reach the browser at load. A writes credits lines for "each
`deduction_outcome_*` that is `missed_guilty`" (only Okafor and Marsh can be missed, so the lines name the
guilty) and a `wrong_guilty` line for Venn ("thrown out of the lodge for nothing"); C writes "<Full name> was
taken down for nothing." only for Ahmed and Baptiste (the innocents). Any client-visible condition that
compares `deduction_outcome_<s>` with a value only one truth allows (`wrong_guilty`/`right_clear` = innocent,
`right_guilty`/`missed_guilty` = guilty) discloses that suspect's truth before the case does, which breaks S7
("the browser never learns who is guilty before the case discloses it", §1 line 89, §3.1 "Truth"). The same
holds for globals written only by an innocent's per-suspect `onWrongGuilty` and read by visible ink or
conditions (A: `ded_a_ally_lost`, read by Venn's code choice). T10 (§9.5 line 5088; §4.10) checks only
`solution`, action lists and unearned cells, so it would pass while A and C leak.
Fix: an authoring rule plus a lint (extend DL32): every client-visible condition (music/credits, closing
card, eventMappings, triggers, timers, objects' `textVariants`, ink) that tests `deduction_outcome_<s>` against
a value must test that same value for every suspect (dead lines for impossible outcomes are harmless), or
the line moves into a server-held list; per-suspect stake globals read outside the server need the same
parity. Rewrite A's and C's credits lines to parity, and extend T10 to scan music and closing-card conditions.
User decision: no for the parity rule (it is S7's own goal); optional if the planner prefers server-composed
credit lines (a new mechanism).

Outcome (C1 fix, design, 2026-12-02): Fixed (design fixer): the outcome-parity rule (§3.9 "Outcome parity", §7.10, §7.4 ink branches), DL32(c) and (d) (§8), A's and C's credits rewritten for every suspect alike, A's "watched" key lines on the verdict, Venn's `lose_ally` on both lists (§9.2, §9.3), T10 widened to a parity scan over the bootstrap and served ink and a skeleton-key check (§4.10, §9.5, §11.7, §11.5 cases). Also found: A, C and D named cells by clue (`a_okafor_brass_key`, `c_<id>_<clue>`, `d_volkov_key`), which the skeleton ships; renamed by suspect and slot, and DL32(a) now matches word by word (§4.2, §8, §9). Parity over server-composed lines adopted pending the user's confirmation (§13.8).

### C1-2 (major) A tamper toast can name the guilty before disclosure (P12 and press-a-wary-witness)

Plan lines 760-772 (P12), 389-399 (§3.3 press), 3155-3195 (§7.2 sample), 2852 (§6.3 default tamper toast);
`SERVER_SOLUTION_DESIGN.md` §2.2 tamper row. The default toast is "Someone has been at the evidence: <name>,
<slot label>." and the board then shows that suspect's cell as "Evidence destroyed". P12 now says a wrong
accusation "runs `deduction_tamper` on the facts the guilty still want hidden": the toast then names a
guilty suspect straight after a wrong call, under `reveal: "end"` as well (where it is also an outcome
disclosed by consequence). The press pattern's tamper fires before any verdict and does the same if its list
is the guilty's cells. D avoids it by luck of authoring (stop 2 fades Chen's exculpatory charm). Nothing in
§7.6 or §8 asks for a mixed list.
Fix: rule in §3.6/§7.6: a tamper list that can run before disclosure must not hold only guilty suspects'
cells (the opposition also destroys what clears someone, as D's stop 2 does); reword P12 ("on facts that
matter to the case", not "the guilty"); a DL32(c) warning when every fact in such a list belongs to a guilty
suspect. User decision: no.

Outcome (C1 fix, design, 2026-12-02): Fixed: §3.6 and §7.6 rule (the case's pre-disclosure tamper lists together never hold only guilty cells), P12 reworded, DL32(e) with a D mutation (§8).

### C1-3 (major) KO-drop routes cannot pass the server's claim check (fixtures A and D)

Plan lines 4212 (A `t_a_key_drop`, "room none"), 4867 (D `t_d_key_drop`, "room none"), the check at §5.14
lines 2558-2561. A `trigger` route is checked with `player_reached_room?` on the route's room;
`player_reached_room?` returns false for a blank room (`game.rb:569-570`), so the claim is refused. A's
bridge `deduction-a-wrong` A5 ("picking it up grants the key fact") would fail. "An honest client never hits
it, because DL8 places every route" is false for KO drops, which DL8 deliberately places nowhere.
Fix (fixture side, preferred): give the dropped evidence item `revealsFacts: ["<cell>"]` so the server earns
the cell on the inventory add (`add_inventory_item!`, the server-earned route of reversed DL30), and drop the
`t_*_key_drop` trigger route; or define the check for a room-less route (accept when the item is in the
server's inventory record). The second half is §5.14 (reviewer C2's scope). User decision: no.

Outcome (C1 fix, 2026-12-02): Fixed, server half (engine fixer): a `trigger` route whose room is none cannot pass the claim check, and DL30 now errors on it, pointing at the dropped item's `revealsFacts` (§5.14 "Earning a cell"; §8 DL30; §11.5). Fixture half (A `t_a_key_drop`, D `t_d_key_drop` in §9) left to the design fixer.

Outcome (C1 fix, design, 2026-12-02): Fixture half fixed (design fixer): A's and D's KO-dropped keys carry `revealsFacts` for the key cell; the `t_*_key_drop` routes are gone; A keeps `a_key_dropped` on a pickup trigger that grants nothing (§9.2, §9.4).

### C1-4 (major) A close can overtake a pending verdict (fixture C's exit phone, B's report hub)

Plan lines 4651-4655 (C's exit phone `onConfirm`: `set_global c_comms_locked` then `verdict_close`), 4644-4646
(the three `verdict` triggers on `c_comms_locked`), 2222-2230 (§5.5 offline queue). The `verdict` actions run
from triggers fired by the `set_global` and are not awaited; `verdict_close` posts `deduction/close` right
after. If the close is handled first, or a verdict passes its 5 s limit into the offline queue, the server
closes, records `none` for Novak (`missed_guilty`) and later refuses her queued verdict ("case closed"). B's
"Yes, send it" can do the same after a verdict tag that timed out. Before S7 this was one synchronous runtime.
Fix: the runtime sends every deduction request through one ordered queue and a close waits for, or carries,
pending `ded_pv:<s>` verdicts (the close body already has `verdicts`); add a §11.3 case and a C bridge check.
Runtime half is C2's scope; C's proof depends on it. User decision: no.

Outcome (C1 fix, 2026-12-02): Fixed with E4 as one ordered request queue: a verdict enqueued before a close is always sent first, and a close waits until no `ded_pv`/`ded_pf` is left (§5.5 "One ordered queue"; §11.3 case with C's exit-phone shape). C's bridge check (§9.3) left to the design fixer.

Outcome (C1 fix, design, 2026-12-02): Bridge half fixed (design fixer): C's wrong bridge asserts the close request goes after the waiting contacts' verdicts and the close holds Novak's `act` (§9.3).

### C1-5 (major) Truth only (S12, DL31): own-suspect grants in C and D, and a grant on a lie

Plan lines 4521-4526, 4533-4536 (C), 4801-4803 and the D route table (Chen's notebook, Volkov's charm,
Mensah's umbrella), 4683-4685 (C's Novak note "her lie by omission"), §7.1 line ~3075, DL31 line 3848.
C's three "show me your kit" routes and D's three shown items are `npc` routes of the cell's own suspect; no
fixture gives them the `_why` DL31 needs, so DL31 warns in C and D (the §8 lint table and §9.5 present the
fixtures as clean). Worse, C puts Novak's grant on "This is all I carry", which is a lie (the plan itself
calls it one), against §7.1 "Tag a line only when it is true whatever the speaker's motive" and the user's
note "don't grant the clue where the NPC is untrustworthy". D does it right (a `Narrator:` line describing
what the player sees).
Fix: in C, put each kit grant on a `Narrator:` line describing what is shown ("She sets a SAFENET phone on the
table.") and keep Novak's "This is all I carry" as an untagged line; add `_why` to all six routes; say in
§9.5 that every fixture is quiet on DL31. User decision: no.

Outcome (C1 fix, design, 2026-12-02): Fixed: C's kit grants sit on `Narrator:` lines with `_why`, Novak's "This is all I carry" untagged (§9.3); D's notebook, charm and umbrella routes carry `_why` (§9.4); §9.5 row "DL31 and DL33 quiet".

### C1-6 (major) No fixture feeds the end game from the case (S5, the Eldritch Hacker default)

Plan §3.9 lines ~568-605 ("An Eldritch Hacker mission ... wires at least one end-game gate to
`deduction_wrong_calls`"), A's stakes 4335-4350, §9.5 (no row for the S5 globals). The user's stakes answer
("any incorrect call hastens the arrival and stakes of the end game") is the reason for S5, yet A (Eldritch
Hacker, `costly`) reads none of `deduction_wrong_calls`, `deduction_missed`, `deduction_right`,
`deduction_solved`; the counts are tested only in units and §11.9. Related fairness gap: in A a first wrong
call after both coats are held costs nothing in play unless it hits Venn (`a_lodge_suspicious` only closes the
coats), so "every wrong accusation has a cost that changes play" (§3.9) does not hold in A's commonest order.
Fix: A wires its sanctum fight to the count (e.g. `onClose` reveals a stronger pre-placed acolyte variant with
`condition: "globalVars.deduction_wrong_calls >= 1"`, named by role for DL32(b)), which gives every wrong call
a felt cost and proves S5 in a fixture; add a §9.5 row "S5 outcome globals read by a gate". User decision: no.

Outcome (C1 fix, design, 2026-12-02): Fixed: A's `onClose` reveals a pre-placed sanctum warden on `deduction_wrong_calls >= 1` (a server-read action `condition`, §5.14), with a credits line and bridge checks (§9.2); §3.9 names it; §9.5 row "S5 outcome globals read by a gate". C (also `costly`) is `reveal: "end"` and ends at its close, so the public counts cannot gate play there; its in-play cost stays the `at: "verdict"` keycard and the escalation, as the §9.5 row says.

### C1-7 (major) Cross-section: §11.5 DL30 test still enforces the old DL30, and no fixture uses a server-earned cell route

Plan lines 5935-5940 (§11.5: a cell in `revealsFacts`, a `flagRewards` `grant_fact` or a feed post "gives
DL30's error") contradict reversed DL30 (§8 line 3847, §4.2 lines 1004-1016, §13.7 line 6430), which allows
and prefers those routes. §3.2 lines 366-369 says the pickup route is best done by `revealsFacts` and "the
fixtures follow it (B's HR summary ...)", but B grants the HR summary through the client trigger
`t_b_hr_summary` (line 3935); no fixture exercises the server-earned path for a cell.
Fix: §11.5 flips (those three are good cases; the bad case is a cell with no route at all, as §8's own
mutation has). Give B's `hr_summary` `revealsFacts` for its four grievance cells (keep the complaint copy on
`item_picked_up`, so the pickup trigger stays covered) and add a §9.5 row. §11 is C2's scope; the fixture half
is mine. User decision: no.

Outcome (C1 fix, 2026-12-02): Fixed, §11 half (engine fixer): §11.5's DL30 cases flipped (award routes and a declared client route good; undeclared grant, no route, room-less trigger bad). Fixture half (B's `hr_summary` `revealsFacts`, §9.5 row) left to the design fixer.

Outcome (C1 fix, design, 2026-12-02): Fixture half fixed (design fixer): B's `hr_summary` carries `revealsFacts` for the four grievance cells (the server-earned route); `t_b_hr_summary` stays as the batch toast (§9.1); §9.5 row "Server-earned cell route".

### C1-8 (major) Cross-section: the guiltyCount validator case contradicts B's truth

Plan lines 6018-6020: "B with `"guiltyCount": 2` and 'Two of them are working for ENTROPY.' in the brief is
clean (the truth has two guilty)". B's truth has one guilty (line 4031: Okoro only), so that case gives DL5's
error, and the "wrong number" case is backwards. Fix: the clean case is `guiltyCount` 1 with "One of them is
working for ENTROPY."; the DL5/DL10 error case is `guiltyCount` 2. User decision: no.

Outcome (C1 fix, 2026-12-02): Fixed (engine fixer): §11.5's case is now `guiltyCount` 1 with "One of them is working for ENTROPY." clean, `guiltyCount` 2 giving DL5's error and DL10's warning.

### C1-9 (minor) §3.4 line 416: "reward and backfire are both server-run lists that never reach the browser"
Their client effects (`grant_fact`, `unlock_door`, `reveal_hostiles`, toasts) do reach it as `effects`
(§5.14). Say "never ship in the bootstrap; the server runs them and returns only their client effects".

Outcome (C1 fix, design, 2026-12-02): Fixed (§3.4).

### C1-10 (minor) §3.3 vs §7.2 on what pressing costs
§3.3 line 391: "its cost pushes the witness to the `reports` threshold"; §7.2: `#report` "does not change
influence". Reword §3.3: "it forces the witness's report at once (`#report:<reason>`)".

Outcome (C1 fix, design, 2026-12-02): Fixed (§3.3).

### C1-11 (minor) §7.2 "Engine gap to check at build" can be answered now
`report()` latches `reports` and runs that threshold's effects (`systems/social-influence.js:725`, `:733`), and
a `setGlobal` effect writes its global (`:576-577`), so a band flag authored as the threshold's `setGlobal`
effect is written and emits `global_variable_changed`; `npc_reported` is emitted too (`:736`). The tag exists
(`minigames/helpers/chat-helpers.js:741`, `:794`). Keep the trigger on the band flag; note it depends on the
flag being a `setGlobal` effect.

Outcome (C1 fix, design, 2026-12-02): Fixed: the gap note replaced by the checked behaviour (§7.2).

### C1-12 (minor) §7.2 sample tamper ids
Line ~3185 names `b_haddad_badge`, `b_morgan_badge`; B's cells are `b_<s>_access` (and DL32's mutation renames
them). Those cells have one route in B, so a copied sample fails DL7. Use real ids and say the sample assumes
second routes.

Outcome (C1 fix, design, 2026-12-02): Fixed: real ids and a second-route note (§7.2).

### C1-13 (minor) §6.2 byCount `how` list
Line ~2747 lists `'count' | 'pigeonhole' | 'markedForced'`; §5.1 line 1655 and §6.3 line 2862 add
`'guiltyCount'`.

Outcome (C1 fix, design, 2026-12-02): Fixed (§6.2).

### C1-14 (minor) §6.2 cell order
"Cell order within a slot is fact order in `intelFacts`" (line ~2768): with cells withheld, `intelFacts`
holds only earned entries, in merge order. Order by the skeleton (which is in fact order), or a granted cell
jumps position.

Outcome (C1 fix, design, 2026-12-02): Fixed: skeleton order (§6.2).

### C1-15 (minor) §6.3 stated-count strings at k = 1
"The case has 1 guilty ..." and "In this case, 1 of the suspects fit a profile." need singular forms (or "one
suspect fits").

Outcome (C1 fix, design, 2026-12-02): Fixed: k = 1 forms (§6.3).

### C1-16 (minor) §9.5 table drift
"Corporate skin, no marked clues, no combat, success-screen ending" (B is the SAFETYNET framing now). Missing
rows: favour `reward` (A has it, line 4306); press-a-wary-witness (no fixture: say P10b-SC or a validator case);
DL31 and DL33 quiet in all four; `guiltyCount` (unit and validator only). The "clue from what a lock hides"
row leaves D blank, but D's briefcase (lockpick, notes inside) is one.

Outcome (C1 fix, design, 2026-12-02): Fixed: B row reworded; rows for favour reward, press-a-wary-witness, DL31/DL33, guiltyCount; D's briefcase in the lock row (§9.5).

### C1-17 (minor) §13.1 Q12 row is stale
"it does not close the case" (line 6297): Q31 now lets a warned, named device close it. Add "unless it is the
named close of Q31".

Outcome (C1 fix, design, 2026-12-02): Fixed (§13.1 Q12).

### C1-18 (minor) Tattoo example vs the personal-traits rule
§4.3 line 1041 uses a spiral tattoo (the user's example); §7.9 line 3463 bans personal traits in clauses. Say
in §7.9 that a cult tattoo is an operational mark, like a sigil ring, not a trait.

Outcome (C1 fix, design, 2026-12-02): Fixed (§7.9).

### C1-19 (minor) P1 and S16 are rules only
P1 (line 729-733) cites A's lodge laptop, but A's post grants an innocent's `wants_codex`, not a handle clue;
no fixture has a handle as a marked clue shared with an innocent (the `scribe` profile). Fine for Phase 10;
name P10b-SC as where it is shown.

Outcome (C1 fix, design, 2026-12-02): Fixed: P1 says what A proves and names P10b-SC for the shared handle (§3.12).

### C1-20 (minor) "Lying sources" in Out of scope (line 87)
Sits beside the new truth-only rule and reads as if liars were not handled. Say "lying sources as a mechanic
(unreliable witnesses, backlog); liars grant nothing (§3.2)".

Outcome (C1 fix, design, 2026-12-02): Fixed (§1 Out of scope).

### C1-21 (minor) guiltyCount with reveal "now"
After k "Right call" toasts the player knows everyone else is clear, but the board and nudge do not (they
reason from held clues only), and an accusation spree can stop after k rights. Add an authoring note (prefer
`reveal: "end"` or `when: "final"` with `guiltyCount`), or a DL9 advisory.

Outcome (C1 fix, design, 2026-12-02): Fixed: authoring note in §3.1 and a DL9 advisory (§8).

## Sign-off fidelity (Part 1 against the plan)

Landed faithfully: stated count (Q14), always-guilty combinations (Q15), clue from what the lock hides (Q16,
but see C1-7), favour reward (Q17), end-game feed and `costly` default (Q18, but see C1-6), framings not
voices (Q19), server holds the solution (Q20, but see C1-1 to C1-4), B replaced by a SAFETYNET ENTROPY case
(Q21, keeping no combat, `completion`, the forensic tab), three tries (Q22), Phase 10b (Q23; the user's two
answers pull apart, "out of scope at first" and "all before the first real mission", and the plan reconciles
them reasonably), backlog items (Q24), truth only (Q25, but see C1-5), lodge mission with the renamed
society and the needs, pen-test and social-media routes (Q26), nudge required (Q27), build now (Q28), shared
handles (Q29), timelines only where the story has one (Q30), device-only close (Q31), follow the money left to
judgement and kept narrowly (Q32), the main loop in §1 (Q33). Over-reading: none found. The four unanswered
points stay open in §13.8.

## Fixture check summary

- B: decidable; costs `light` and honest about it; S3 pickup yes but by client trigger (C1-7); press pattern
  not used; guiltyCount test wrong (C1-8).
- A: decidable in every listed order; reveal now; leaks via credits (C1-1); KO-drop claim refused (C1-3);
  first wrong call can be free (C1-6).
- C: decidable; costs felt (keycard, pull-out); leaks via credits (C1-1); close race (C1-4); Novak's lying
  grant (C1-5).
- D: decidable; strict and fair; tamper list mixed (good); KO-drop route (C1-3, not deciding); own-suspect
  grants without `_why` (C1-5).

## Verdict

Not ready to build the fixtures as written. The design half is sound and the sign-off answers landed, but
S7's promise fails in two fixtures (C1-1) and three fixture routes or flows break under the server design
(C1-3, C1-4, C1-7). All fixes are planner-level; only C1-1's choice of mechanism might go to the user.

Counts: blocker 1, major 7, minor 13.
