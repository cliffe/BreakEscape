# BOARD_PROFILE_FAIRNESS, round 1 (2026-12-03)

Tests the replacement profile texts from `reviews/BOARD_HINT_R1.md` (M4, recommended texts and brief sentence)
against the five board facts from `scenarios/eh_lodge/scenario.json.erb`. Three fresh Haiku readers, identical
prompt, no tools, no rules, no scenario file. Each got the three profile texts, the new brief sentence, and the
board facts per member (labels as a player sees them). Grading is on verdicts (guilty/clear), with the profile
matches recorded alongside.

Intended answer (solution block, erb ~3886): Quayle = Sworn, Oduya = Scribe, Menon / Wrona / Hargreaves = none.
Guilty: Quayle, Oduya. Clear: Menon, Wrona, Hargreaves.

## Reader rules

| Reader | Sworn | Scribe | Tidemarked |
|---|---|---|---|
| A (a6e8) | carries the Drowned Star sigil | posts as DeepOne AND holds a Codex leaf or copy | wears the wave tattoo AND was at the vestry door at 21:13 |
| B (af55) | carries the Drowned Star sigil | posts as DeepOne AND holds a Codex leaf or copy; "neither alone is enough" | wears the wave tattoo AND at the vestry door; "one without the other is not enough" |
| C (a545) | carries the Drowned Star sigil | posts as DeepOne and also has a Codex leaf (original or photocopy); DeepOne alone not enough | wears the wave tattoo and was at the vestry door at 21:13; either alone not enough |

All three rules are the intended rules.

## Reader verdicts (profile matches)

| Member | Intended | A | B | C |
|---|---|---|---|---|
| Prof. Harriet Quayle | guilty (Sworn) | Sworn, Tidemarked: guilty | Sworn, Tidemarked: guilty | Sworn, Tidemarked: guilty |
| Ravi Menon | clear | none: clear | none in result, but line opens "Scribe" and reasons it out: clear | none: clear |
| Delphine Oduya | guilty (Scribe) | Scribe: guilty | Scribe: guilty | Scribe: guilty |
| Tomasz Wrona | clear | none: clear | none: clear | none: clear |
| Mei Lin Hargreaves | clear | none: clear | none: clear | none: clear |

Verdicts: 15 of 15 match the intended guilty/clear answer across the three readers. Profile matches: 14 of 15
exact on the first pass. Quayle's extra Tidemarked match is by the rule as written (wave tattoo and vestry
door), so it is an extra match, not a wrong verdict.

## Where they agree or disagree with the intended answer

- Agree on all five verdicts, all three readers. No reader convicts Wrona or Hargreaves, and no reader clears
  Quayle or Oduya.
- Quayle matches Tidemarked as well as Sworn in all three readers. The solution lists only Sworn. The rule is
  satisfied by the board, so this is a data/wording point (the same overlap the review noted), not a miss.
- Reader B first wrote Menon as "Scribe", then reasoned that he lacks the Codex leaf and returned "none". The
  verdict is right, but the first pass was wrong. The phrase "Others have written under that name; it takes the
  leaf as well" is the likely cause: a reader can take "the leaf as well" as a second clause and stop at the name.
- Reader C says Hargreaves "posts under her own name, not DeepOne", so she is not Scribe. This is correct, and
  the reason is given from the board fact, not the profile wording.

## Misses and suggested tweaks

No verdict miss in this round. The two weak points are wording points, not misses:

1. **Scribe (reader B slip).** Suggested tweak: "The DeepOne login is shared, so the name alone proves nothing;
   the leaf must be held as well." This makes the two-part rule explicit in one sentence, with no "it takes the
   leaf as well" to misread.
2. **Quayle on two profiles.** Suggested tweak, optional: give Tidemarked "belongs to the tide" as its own clause and
   keep the vestry door as a clear test. This does not change Quayle's verdict. It only matters if the debrief
   should name one profile. Left as is in this round.

## Not done

- The control run on the old profile texts (BOARD_HINT_R1 asks for it) was not in this brief, so it is not
  reported here.
- Three readers is a small sample. A blind run with the owner's build is still needed (BOARD_HINT_R1 step 7).
