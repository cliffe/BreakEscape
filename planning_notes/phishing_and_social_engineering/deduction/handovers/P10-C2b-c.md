# P10-C2b handover (part c: DL6, DL9, strict/ and trust/ done; after_wrong/, opening/, favour/ left)

Branch `build/deduction`. Part c commits: 71d247116 (DL6), 6994b0a13 (DL9), 5fc0c8368 (strict/), 56fb2e7f2 (trust/),
12ca18013 (NO_READER drops twistNote). Parts a and b: `P10-C2b.md`, `P10-C2b-b.md`.

## Done

- **Derived sets** (deduction.rb, "*reachable facts* and *after a wrong call*" and "*progress topic* …" sections
  before DL12): `beyond_close`, `reach(d, w)` (reachable + KO-only facts, favour routes in a second pass, item
  `revealsFacts` through `ROUTES.revealing_items`), `after_wrong(d, accused)` (globals set true, `remove_item`,
  `lose_ally` global and `leave`), `gate_fails?` (a conjunct naming only wrong-call globals is false), `room_shut?`
  (a door whose only opener was removed, no NPC unlock left but the accused's), `gate_readers`, `topic_flow`,
  `charged_topics` (clue / progress), `recovery_lift`. `parse_ink` records `star` (once-only choice).
- **DL6**: the error / KO ⚠️ (message lists `deciders`, else `settling_facts`); the witness budget (first question
  free, 15 each, `wary.at`, `rearmMargin` default 10, `clearOnRearm`); the progress-topic ⚠️ (`*` choice, or a wary
  test before the global write in the topic flow); after a wrong call; the KO-witness ⚠️; the `#remove_npc` /
  `lose_ally` ⚠️. Conformance gains "B DL6 mutation, attacks on: the two KO drops added" (statuses from
  social-deduction.js); the DL6 test ties its message to the conformance deciders.
- **DL9** (a)-(k), the string prefixes, the guiltyCount advisory. (c) reads "when anytime AND accuse/act/ko allowed"
  (§11.5's B `when: "anytime"` note and DL11's co-fire list need the AND; the §8 row's wording is ambiguous).
- Staged co-fires on: DL14 `remove_item b_cabinet_key` -> DL9(a); DL14 `reveal_hostiles` on Okoro -> DL9(a).
  `AFTER_C2B` is empty.
- **strict/** (clean; one case per (e), (h), (i), (j), scoreLine piece) and **trust/** (clean; DL12 trust tag
  removed / under final, DL14 `kind: act` clear verdict, DL9(c) with accuse, DL10 closeRoute and debrief note).

## Left

- Small fixtures `after_wrong/`, `opening/`, `favour/` (the DL6, DL8 and DL14 favour cases they would hold are
  tested today as inline B mutations in validator-social-deduction.test.mjs).
- On `trust/`: DL10's marked-brief variant (`personal_device` marked + a `carrier` profile; its truth changes).
- On `opening/`: DL14 `unlockable` (tested on B inline in the DL8 NPC-unlock case), DL16's `door_unlocked` cases.
- After a wrong call: a code whose only gate holds is not re-read as given freely (only doors needing a removed
  item close).
- DL8 gap: a global-writer trigger's object inside a closed container is not detected as closed.

## For the plan owner

- §8 DL6 row: its mutation also fires DL32 (two "the only phone/laptop names its holder" errors); the row says
  "co-fires: none". The test lists them.
- §8 *room of a route*, "or the first entry for a bare `#give_item`": stale since d8d07e130.
- DL9 has no message text in §8 for most clauses; the messages are the validator's (see the tests).
