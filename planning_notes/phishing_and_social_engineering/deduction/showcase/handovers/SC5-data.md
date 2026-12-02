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

## Review R1 fixes (2026-12-02)

See `reviews/SC5_R1.md` "Round 1 outcomes" for the full list. For the bridge writer:

- **Seed row `s5`** is now `Fri 02:14`, `result: "denied"`, listed **after** `s6` (seed rows must ascend in time; id kept).
  Flag label "Flag the swipe that was refused". Tully's cleaner lines now show only after the flag
  (`{ sc5_doorlog_flagged: }`).
- **Mixer board** has `"skipFinalTrace": true`, read since P10b-E15 (`81b80dc6f`). Job 1 step 8 asserts no slot prompt.
- **The four `sc5_port_map_<s>` objects** are now lab Wi-Fi access lists (names "Wi-Fi access list, desk 2F-nn", button
  BLOCK DEVICES). Object ids, rule ids, `severVar`, `rulesReviewedVar`, `auth` vars unchanged. Choice texts changed:
  Tully "Can the site manager sign off a Wi-Fi block?"; HaX "Can Brightwater IT sign off a Wi-Fi block?" and
  "Let <first name>'s devices back on the Wi-Fi."
- **New:** globals `sc5_port_unauth_<s>` ×4 and triggers `t_sc5_port_unauth_<s>` ×4 (sticky; the unauthorised-block debrief
  notes read them). `t_sc5_stores_clone` gains a "Door log" hint. HaX hub gains a line under `{ sc5_wifi_viewed }`.
  Credits line on `sc5_tracker_paired && sc5_cleanup_go`. Cleaner sprite `female_office_worker` (+ talk, visemes).
- Route count is **18 entries over 11 triggers** (sheet corrected). m9 (arc screenshot) still owed by the bridge job.
- SHOWCASE_PLAN.md §6 still says "unless logged" (about line 1036); not edited here because another session has the
  file modified. Its owner should drop the phrase.
