# Lint and schema items collected by the orchestrator (for the lint fixer, beside lints_R1.md)

Each is a finding against the validator or schema found while building fixtures or docs. Severity is the orchestrator's.

| # | Sev | Item | Source | Fix |
|---|---|---|---|---|
| X1 | major | `social.deduction.verdicts.when` has no default and is not required. The runtime treats absent as `anytime` (`deduction-runtime.js:130`), the server acts only on the literal (`deduction_case.rb:344`): browser and server diverge silently | X2_R1 N1 | Make `when` required: schema `required` + a DL1 error; update the good/ fixtures and any case missing it |
| X2 | major | `socialDeductionActions` schema types `remove_item.item` as an object, but the action takes an item id string | K-C data (`scenario-schema.json:1208`) | Type it as a string (check apply-actions.js and deduction_case.rb for the accepted shape) |
| X3 | major | DL12 reads `closeHint` under `verdicts` (`deduction.rb:2800`); plan §4.1, the schema and the board keep it at the deduction level | K-C data | Read it where the schema puts it; test both |
| X4 | minor | DL32 flags a shared phrase on stopwords ("the"): "has left the network" twice | K-C data | Skip stopwords in DL32's phrase/term matching; test |
| X5 | minor | Engine-wide "unknown field `at`/`cost`" warnings on deduction action lists | K-C data | Allow `at` and `cost` on actions inside deduction lists in the schema (they belong to the runtime, §5.4) |
| X6 | major | `validate_cracking.rb` R2-4 false positive on a deduction cell with two declared routes | K-B data | Being fixed by its own agent (commit "validate_cracking R2-4 skips deduction cells") |
| X7 | minor | Unknown-field warnings: `commandBoard` on a log object, `reason` on `fail_mission` (fixtures D and strict/) | K-D data | Teach the validator field lists these keys (check where they are read) |
| X8 | major | `validate_social/osint.rb:361` "granted by nothing" (14 errors on fixture A, which has an OSINT site) does not see deduction routes (`social.deduction` cells granted by triggers/ink/routes) | K-A data | Count deduction routes as sources for cell facts in that check, deduction scenarios only (invariant 6); test |
| X9 | minor | `scripts/ink_runtime_check/dialoguelint.mjs:1090-1099` labels some person NPCs as phone characters (fixture B Haddad, fixture D steward), so the 25-word phone cap applies wrongly | K-B ink, K-D ink | Fix the phone/person detection (engine-wide tool: corpus dialoguelint ERROR/WARN counts must not change for shipped missions); test |

## Outcomes (lint fixer, P10-C2b)

| # | Outcome | Where |
|---|---|---|
| X1 | Fixed: `verdicts.required: ["when"]` in the schema and a DL1 error. Every fixture under `test/js/fixtures/social_deduction/` (five small fixtures, runtime-*.json) and the four shipped fixtures already set `when`, so none needed a change | `scenario-schema.json:1504`; `deduction.rb:366`; test 1133 |
| X2 | Fixed: the action's `item` is any of an item object (give_item), an id string or a list of ids (remove_item; apply-actions.js and deduction_case.rb read ids) | `scenario-schema.json:1208`; test 1140 |
| X3 | Fixed with F5 (see lints_R1.md outcomes) | `deduction.rb:2882` |
| X4 | Fixed with F4: "the", "has", "left" and other function words never tie a suspect to a clue | `deduction.rb:24`, `:1568`; test 1018 ("has left the building") |
| X5 | Fixed: the action schema declares `at` (verdict, close) and `cost`, and the action-key check allows them on lists under `social/deduction/` only. The same pass declared the deduction actions' own keys the engine reads but the schema missed: `npcs` (reveal_hostiles), `npc`, `global`, `leave` (lose_ally), `reason` (fail_mission) | `scenario-schema.json:1216-1222`; `validate_scenario.rb:3364`; test 1140 |
| X6 | Not mine (validate_cracking.rb, its own agent). The R2-4 lines no longer print on A or B at this head | |
| X7 | Fixed: `commandBoard` declared on the item definition as free data (command-board-minigame.js:56 reads `scenarioData.commandBoard`); `reason` on fail_mission as in X5 | `scenario-schema.json:6092`; test 1140 |
| X8 | Fixed: the OSINT "granted by nothing" check skips a fact the deduction case awards (a cell with routes, a cell whose suspect has a favour, or a fact a grant_fact / grant_facts inside `social.deduction` names, such as a favour reward). Without `social.deduction` it is unchanged (invariant 6) | `osint.rb:339` (deduction_routed?); test 1193 (a routed cell is quiet; a non-cell fact still errors, with or without the case) |
| X9 | Fixed: scenarioInfo read the next NPC's npcType (the 1500-char look-ahead crossed the object end), so a person listed before a phone NPC read as phone (Haddad, steward) and, conversely, ca03 leila_servicedesk read as person (0 lines linted, now phone, 24 lines, no new findings). The look-ahead now stops at the NPC's own closing brace. Corpus diff over 242 scenario folders: only those 3 classification lines change, rule totals unchanged | `dialoguelint.mjs:1083`, `:1107`; test 'X9' in dialoguelint.test.mjs |
| X10 | major | A case-board object with `"mode": "deduction"` at the object top level (fixtures A and C did this) opens in recon mode: the engine reads only `minigameData.mode` (`minigame-starters.js:1236`). Lint it: an `intel-board`/case-file object in a deduction scenario whose `mode` is outside `minigameData` is an error | T0-A run | add to DL-lints with a test |

**X10 outcome (P10-C2b):** fixed as DL20b in `scripts/validate_social/deduction.rb` (`dl_x10`): with `social.deduction` present, a `case-file` or `intel-board` object with `mode` at its top level (and not matching `minigameData.mode`) is an error. Without `social.deduction` nothing changes. Test: 'X10 (DL20b)' in validator-social-deduction.test.mjs. Fixtures strict/, trust/, opening/, favour/ and after_wrong/ moved `mode` into `minigameData` (C's erb was already fixed in the tree; good/, final_call/ and layout/ already had it inside).
| X11 | major | DL8 counts a clue that sits **on** a locked phone or laptop (the device object itself, not inside it) as open from the start: a validator bug (EH lodge R3 r5) | EH lodge R3 | Treat the device's own lock as closing its object routes; test |
| X12 | minor | New lint (EH lodge build condition 5): an NPC `#unlock_door`/`unlockable` that opens an end-game room must be inside the close knot, or the room must be unlocked from `stakes.onClose`; promote DL8's single-place warning to stop the build for missions that opt in (condition 6) | EH lodge R3 | design with the lodge build |
