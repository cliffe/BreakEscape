# P10-C2b handover (part b: DL8 and the opening sets done; DL6, DL9 and the fixtures left)

Branch `build/deduction`. Part b commits: d8d07e130 (P10-B: bare `#give_item` gives nothing), 12cb60346 (DL30 KO drop
through `route_room`), 7d72cddbc (DL8), 72569f63b (DL32(e)/(f) leave out opening facts). Part a's notes are in
`P10-C2b.md`.

## Done

- **P10-B port**: `DeductionRoutes.given_entry` returns nil for a bare `#give_item` (chat-helpers.js:155 refuses
  it); its Rails test now expects room none. The validator's `BARE_GIVE_ITEM` strip is gone (redundant).
  Plan §8 *room of a route* (plan line ~4237, "or the first entry for a bare `#give_item`") is now stale: for the
  plan owner.
- **DL30**: the KO-drop check calls `route_room` (ink, not the NPC record) and fires when the room is
  `ROUTES::NONE` (it fired on nil before, contrary to the DL30 row). New case: Lindqvist's `#give_item:notes`
  made bare gives "trigger route 't_b_complaint_copy' has no room (a KO drop)".
- **parse_ink** now records each choice's `cond` (its leading `{…}`s) and each line's `blocks` (open block heads),
  and strips inline `//` comments. DL12 is unaffected.
- **Derived sets** (deduction.rb, "free ink lines" and "opening rooms" sections before DL12): `free_lines(structure,
  ok)` (a knot is free when nothing diverts to it or a free line does; a line is free when every choice and block
  condition passes `ok`), `said_text`, `opening(d)` (rooms + containers open from the start, fixed point over start
  items, loose items, free NPC gifts, free codes, free `#unlock_door` with `unlockable`), `code_given?`,
  `route_place` (room + the outermost closed container around an object/trigger item), `npc_grant_open?`
  (conditions only on the fact's own `se_intel_*`, the witness's influence global, `<npc>_questions`,
  `<npc>_wary`), `facts_at(d, rooms, containers)` (favour routes in a second pass, once `unlockFact` is held),
  `opening_facts(d)`.
- **DL8**: (a) maxGuilty, (b) minOpen, `allowEarly` needs `ded._why`, the NPC-unlockable ⚠️, the one-closed-place
  ⚠️ (rooms holding routes that are not opening, plus closed containers in opening rooms). Cases: the §8 bad case
  ("decide 3 of 4", as the plan's message), allowEarly with/without `_why`, start keycard, loose key vs key in a
  locked safe, free code vs gated choice / gated block / tag / longer number, container whose code is free vs
  needs work (a code note inside), NPC unlock with and without `unlockable` (DL14 co-fire), two closed places.
- `AFTER_C2B` is now `[6, 9]`. New DL8 co-fires asserted on C2a cases (not in the plan's list): DL4
  unsatisfiable `markedAtLeast 4` ("decide 4 of 4") and DL5 `guiltyCount: 2` ("make 2 of 4 suspects guilty",
  "decide 4 of 4").
- **DL30's staged DL8 co-fire is not reproduced**: removing `b_okoro_access`'s routes does not move the opening
  facts (the badge log was never opening), so DL8 stays quiet; the test comment says so. For the plan owner.
- **DL32(e)/(f)** skip opening facts (tamper list, text ties, comparable items). The memo case now ties Okoro to
  `access_out_of_role` ("out"); new quiet cases for an opening-fact tie and an opening-fact tamper.

## Left

- **DL6** (all clauses), its derived sets *reachable facts*, *after a wrong call*, *recovery choice*, *progress
  topic*/*topic flow*, *clue topic*; DL6's statuses in `conformance.json` (KO-drop mutation, §8 DL6 row).
- **DL9** (a)-(k) with *gate readers*; then the staged co-fires DL14 `remove_item b_cabinet_key` → DL9
  (test line ~453) and §11.5's DL14 `reveal_hostiles` → DL9(a).
- Small fixtures `after_wrong/`, `opening/`, `strict/`, `favour/`, `trust/` and the C2a clauses tested only on
  them (DL10 marked-brief and `closeRoute` on `trust/`, DL14 `trust` value kind, DL14 `unlockable` on `opening/`).
- Not done in DL8: a global-writer trigger's object inside a closed container is not detected as closed (only
  `object` routes and trigger `where.itemId/objectId` are); after-a-wrong-call re-reading of codes (DL6's view).

## Proof

- `bin/test-js test/js/validator-social-deduction.test.mjs`: 38 pass, 0 fail.
- Rails (deduction_eval, deduction_route_rooms, deduction_case, deduction_finish) under the lock: 99 runs, 0
  failures. JS `validator-social-deduction-eval`, `action-condition-conformance`: pass.
- `RBENV_VERSION=2.7.8 bin/rubocop` on deduction.rb, deduction_routes.rb and its test: no offences.
- Corpus and the full validator JS set: see the part-b report.
