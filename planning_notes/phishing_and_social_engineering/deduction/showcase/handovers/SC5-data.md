# SC5 "Access Review": data and ink stubs handover

Built from `cases/SC5_CASE_SHEET.md` into `scenarios/showcase_deduction_kit/`: `scenario.json.erb`, `mission.json`
(collection `testing`, scoring `completion`), `ink/sc5_*.ink` and compiled `.json` (six stories, every knot and tag of
sheet 11). Rooms, placements, objects (sheet 2.1), `social.deduction` (sheet 4, parsed straight from the sheet),
12 facts, 19 triggers, 2 timers, globals, case file, objectives, credits and the music ending are as the sheet says.
Generator is scratch, not committed.

## Proof

- `RBENV_VERSION=2.7.8 ruby scripts/validate_scenario.rb scenarios/showcase_deduction_kit/scenario.json.erb --strict-social --no-graph`:
  **0 errors, 4 warnings, no DL finding** (DL8, DL6, DL23 silent; the drawers decide Ferro, so no "no one decided" note).
- Opening (via `ValidateSocial::Deduction.opening`): rooms `sc5_office, sc5_security` (the start visitor keycard opens the
  office, as the sheet allowed); no open containers; opening facts the four `*_badge` cells.
- Warnings, none DL: 20 s `timedConversation` delay; lockpick has no `puzzle_graph_unlocks`; `||` in trigger
  `t_sc5_wifi_part`'s condition (sheet-mandated, the strict grammar reads it); a sprite suggestion for the cleaner.
  Dialoguelint: one advisory (`call-in-text-thread`) on HaX's "get their IT security on the line" in `signoff` (sheet's
  words; the ink agent may reword or mark the knot).
- Ink: six compile (`scripts/compile-ink.sh`); `inkcheck.js` clean; `loopcheck.js` clean on `start` and `hub` of all six.
- Door alignment: `check_door_alignment.py` OK on all four joins; `predict_door_sides.py`: security north/south LEFT,
  east/west TOP, each spoke one door.
- The three checks: (1) forensic callout keys: the renderer reads `style`, `title` (evidence-gap only) and **`body`**,
  not `html` (`forensic-data-platform-minigame.js:165-180`), so the callout uses `body` with the sheet's text; `p`
  blocks use `html`. (2) DL23: both profile texts contain their clues' `clause` words; no warning. (3) Placements: **not
  rendered in a browser** (none in this session); the NSM arc screenshot is **not taken**. Both are for the first
  playtest.

## Deviations

1. **Seed row `s5` `as`**: the validator errors on `"as": "cleaner"` ("not an NPC id, only a signin_* row can name a
   typed username"). Fixed by a hidden, positionless-in-play NPC `sc5_cleaner` ("Night cleaner", `initiallyHidden`,
   in `sc5_cleanroom`, no story) so the row prints "Night cleaner". Sheet 2.1 says "plain username"; correct the sheet.
   Note the NPC is not in `social.people`.
2. Callout `body`, not `html` (above). HaX NPC is in `sc5_security`'s `npcs`, no position (as SC1's Dace).
3. Stub dialogue is placeholder in the sheet's shapes; the ink agent rewrites it. Tully's knot has no `#set_global` on
   the clone line other than `#clone_keycard`.
