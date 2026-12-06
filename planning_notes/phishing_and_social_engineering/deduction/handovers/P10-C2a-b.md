# P10-C2a part b handover (the rest of the plain deduction lints)

Branch `build/deduction`. Commits: 3f2acf671 (NO_READER), 78f267cf1 (the two mirrors), 5c6bb6e3c (DL10, DL14,
DL15, DL22, DL30, DL31, DL32).

## Done

- `test/js/validator-schema-known-keys.test.mjs`: the 11 keys `deduction_case.rb` reads left `NO_READER`
  (`allowEarly`, `maxGuilty`, `minOpen`, `twistNote` stay).
- Mirrors: `ValidateSocial::Deduction.server_owned_names(json)` returns the case's server globals and tasks, as
  `DeductionCase.deduction_global_names_in` / `deduction_task_ids_in` build them (`[[], []]` without a
  `social.deduction` Hash). `check_gated_door_credit` adds the globals to its server-owned set and the tasks to
  the server-completed set (its own warning for a client `completeTask` of a case task);
  `generate_dungeon_graph.rb` adds the globals to `DG_SERVER_OWNED_GLOBALS` (it now `require_relative`s
  `validate_social/deduction`). Cases: the last two tests of `validator-social-deduction.test.mjs`.
- The nil/false/0/'' pass rule of `credit_via_pass_on_sync!` (9b0db2cd3) needs no mirror: both mirrors decide
  only whether a gate splits (structure); neither reads a pass value.
- Derived sets in `deduction.rb`: *ink text* (`ink_text_lines`, `story_text`, one "no ink source" warning per
  story), *the ending* (`credits_globals`: a `music.events[]` entry on `global_variable_changed:<g>` with
  non-empty `credits` or a `closingCard`; else the conclusion aims' tasks bar `solvedTask`).
- DL30 co-fires on both the DL25 and the DL26 B cases (each grants a cell from an undeclared
  `triggerOnInteract`). The DL1 (`guiltyCount` 5), DL4 (`markedAtLeast` 4) and DL27 (outcome condition) cases
  now list DL10's and DL32(c)'s co-fires.

## Deviations and open points

- DL32 is an error only when the scenario folder name starts with `test_social_deduction` (the four fixtures);
  the showcase scenarios are not named yet, so they get the warning. Add their folder names when they exist.
- DL32(e) and (f) count every tampered or tied cell: *opening facts* is C2b's set; once it lands, drop opening
  facts from both (`dl32_tamper`, `dl32_hooks`, `dl32_items`).
- DL32(f) matches a suspect by id, people name, given name and family name (the plan says given name; text
  names people by surname, as the plan's own "taken off Okafor" example does).
- DL14's favour-room warning is C2b's (needs *room of a route*), as §8 says.
- DL10 reads an ink brief from `brief.file` relative to `ctx.scenario_dir`.

## Proof

- `bin/test-js test/js/validator-social-deduction.test.mjs`: 24 tests pass.
- Corpus (`scratchpad/ded-C2a/corpus.sh` against ded-B0/t0): see the report.
