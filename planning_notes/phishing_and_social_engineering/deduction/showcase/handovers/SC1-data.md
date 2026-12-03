# SC1 "The Last Course": data and ink stubs handover

Built from `cases/SC1_CASE_SHEET.md` into `scenarios/showcase_deduction_board/`:
`scenario.json.erb`, `mission.json` (collection `testing`, `secgen_scenario` null, scoring `tasks`), `ink/sc1_*.ink`
and compiled `.json` (six stories). Rooms, placements, NPC records, objects (sheet §2.1 verbatim, long texts
included), `social.deduction` (sheet §4 block copied verbatim), 12 intel facts, 8 triggers, one timer, all declared
globals, the board object, objectives, credits and both music endings are as the sheet says. Generator (scratch,
not committed): rebuild by hand-editing the `.erb`.

## Proof

- `RBENV_VERSION=2.7.8 ruby scripts/validate_scenario.rb scenarios/showcase_deduction_board/scenario.json.erb --strict-social --no-graph`:
  **0 errors, 5 warnings, no DL finding of any kind** (DL8 and DL6 silent, as §12 predicts).
- DL8 derived sets (read through `ValidateSocial::Deduction.opening` / `opening_facts`): opening rooms
  `sc1_dining, sc1_kitchen, sc1_library`; no opened containers; opening facts `sc1_cook_door`, `sc1_doctor_at_nine`,
  `sc1_niece_at_nine`, `sc1_niece_gain` (the sheet's four, with the rename below).
- Remaining warnings (none DL): (1) `grant_facts` `facts`/`place` flagged "unknown field" inside `sc1_keypad_log`'s
  `triggerOnInteract`: the validator's generic `action` schema (`scripts/scenario-schema.json` ~line 1187) lacks
  those two keys; the engine handles them (`apply-actions.js`). Owner of the schema should add them. (2) 60 s
  `timedConversation` delay note (deliberate). (3) lockpick has no `puzzle_graph_unlocks` (sheet gives the item's
  fields exactly; add it if wanted). (4) phone-call note on Dace's goodbye line (the sheet gives her no `ring`).
  (5) generic suggestions.
- Ink: all six compile with `bin/inklecate`; `inkcheck.js` clean on each; `loopcheck.js` clean on `start` and `hub`
  of every story; dialoguelint reports nothing; validator ink check passes (speaker prefixes, word cap 25/30).
- Door alignment: `check_door_alignment.py` OK on all three joins; `predict_door_sides.py` gives north=LEFT /
  south=LEFT, a single door per side.
- Render-check: **not done in a browser** (no game render in this session). Static check instead: each placement tile
  against the room JSON's table and collision rectangles (`public/break_escape/assets/rooms/room_*.json`). No listed
  tile sits on a collision rectangle or off the floor; case file, tablet and sticky note fall on table footprints as
  the sheet says; nothing was moved. The briefcase (library 8,6) sits just above a furniture base (collision at
  y 7.3-7.6) and the desk drawer (2,3) and keypad (6,2) touch large library furniture sprites by a few pixels: these
  three are the ones to eyeball in the first playtest screenshot.

## Deviations (smallest sensible choices)

1. **Cell ids `sc1_<role>_door`, not `sc1_<role>_door_code`.** DL32 warns (8 warnings) that an id containing "code"
   names the clues `had_code` / `no_code`. The slot id and the clue ids are unchanged. Anywhere the sheet says
   `sc1_<role>_door_code` (facts, `se_intel_*`, keypad grant list, ink VARs, bridge scripts) read `sc1_<role>_door`.
2. **`mission_failed` starts as `""`** (DL13 errors on `false`; sheet §7 says false). Fixture D does the same.
3. **Dr Lark's speaker prefix in ink is `Dr Edwin Lark:`**, because his `displayName` is "Dr Edwin Lark" (§3) and the
   engine matches prefix to displayName; §11.0 says `Dr Lark:`. Ink agent: use `Dr Edwin Lark:`. Lines may still say
   "Dr Lark" in words.
4. `sc1_last_letter` text (51 words) names no guest; sheet left it to the data agent.
5. Dace stub lines carry no prefix (phone rule); the ink `#trigger_minigame` tag is written
   `#trigger_minigame:case-file\|mode=deduction` (the pipe is escaped in ink; it compiles to `|`).
6. `VAR sc1_dace_briefed` and `VAR sc1_inspector_here` in Dace's ink carry the `// Synced scenario global.` comment
   the validator asks for (they are scenario globals).

## NPC knots (the ink agent writes the dialogue; every knot, grant, tag and gate below is already in the stub)

All guest and Dace stories follow fixture B's hub convention (`start` then `hub.topics`; re-entry line in `hub`;
exits are reply lines with `#exit_conversation` then `-> hub.topics`). At most 25 words a line (validator cap 25/30).

**`sc1_housekeeper` (Mrs Ashdown, witness; `EXTERNAL se_influence`).**
- `start`; `hub` (cooler variant when `sc1_housekeeper_wary`); `hub.topics`: ask_upstairs, ask_code, ask_gain each
  `+ {not se_intel_<its fact>}`, kind_word `+ {not sc1_housekeeper_kind_given}`, leave ungated.
- `ask_upstairs`: wary check, then `#grant_fact:sc1_niece_at_nine`, plus one neutral line naming Thorne, Cook, Lark
  (and the unseen second person on the landing); `-> charge`.
- `ask_code`: wary check, `#grant_fact:sc1_cook_door`, neutral lines for the other three, pointer to the keypad panel
  in the study; `-> charge`.
- `ask_gain`: wary check, `#grant_fact:sc1_niece_gain`, neutral lines (Thorne's papers; Cook and doctor spoken well
  of), the desk-key hook; `-> charge`.
- `wary`: `Narrator:` stiffening line then identical refusal; grants and costs nothing. `charge`: fixture B's (first
  question free, then `se_influence(-15, "pressed")`, tell once when wary is crossed).
- `kind_word`: `~ sc1_housekeeper_kind_given = true`, `se_influence(15, "kind_word")`, `~ sc1_ashdown_thanked = true`;
  a line tagged `#set_global:sc1_ashdown_thanked:true`; then the block `{ sc1_ashdown_thanked: ... }` holding the key
  line with `#give_item:key`; one more line. `leave`: `#exit_conversation`.
- The stub's three grant lines are the first line of each pair; keep each grant followed by a second line.

**`sc1_niece`, `sc1_partner`, `sc1_cook`, `sc1_doctor` (suspects; no VARs, no tags but `#exit_conversation`, no grants).**
`start` (warm), `hub`, `hub.topics` (exactly "Where were you at nine?" / their warm topic / "Leave it there."),
`ask_nine` (guarded, then one more line), `ask_own` (warm topic; the stub's choice text per guest: garden and camera,
the first office above a chip shop, the fish course and port sauce, Sir Aubrey as a patient), `leave`. Guarded
shapes per sheet §11.2: Thorne and Lark share a construction (vague place, then a short rule).

**`sc1_inspector` (Dace, phone, no self-prefix).** `start` router (deduction_closed to `after_close`; briefed to
`hub`; else `first_call`); `first_call` (`~ sc1_dace_briefed = true`, line tagged `#set_global:sc1_dace_briefed:true`,
the wrong-guest warning, code 1847 inside `{ sc1_dace_briefed: ... }`); `hub`; `hub.topics` (order and gates per
§11.3); `code` (re-askable, code in a block); `board` (`#trigger_minigame:case-file\|mode=deduction`, then a resume
line); `nudge` (four per-guest `{deduction_decidable_<s>: can be settled - else: don't name on a hunch}` blocks, one
closing line); `study`; `come_now` (`~ sc1_inspector_here = true` then line tagged `#set_global:sc1_inspector_here:true`);
`bye` (`#exit_conversation`); `after_close` (one line, one "Goodnight, Inspector." choice with `#exit_conversation`,
back to `after_close`). VARs: the seven globals §11.3 lists, all with scenario defaults.

## For the next agents

- Validator owner: add `facts` and `place` to the generic `action` schema (warning 1 above).
- Bridge-script author: use the renamed fact ids (`sc1_*_door`); `mission_failed` starts `""`.
