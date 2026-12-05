# SC2 "Lamplight": data and ink stubs handover

Built from `cases/SC2_CASE_SHEET.md` into `scenarios/showcase_deduction_verdicts/`: `scenario.json.erb` (plain JSON
under an ERB comment, as SC1), `mission.json` (collection `testing`, scoring `tasks`, `endingCheck` false) and seven
ink stubs with compiled `.json`. Rooms, placements, objects (sheet §2.1), NPC records, `social.deduction` (§4 copied
verbatim, `_why` keys kept), 12 cells, 18 triggers, declared globals, board, objectives, credits and both music events
are as the sheet says. Generator is scratch (not committed).

## Proof

- `RBENV_VERSION=2.7.8 ruby scripts/validate_scenario.rb scenarios/showcase_deduction_verdicts/scenario.json.erb --strict-social --no-graph`:
  **0 errors, 17 warnings.**
- DL8 derived sets (via `ValidateSocial::Deduction.opening` / `opening_facts`): opening rooms `sc2_foyer,
  sc2_reading_room`; no opened containers; opening facts **`sc2_collector_where`, `sc2_lecturer_sign`,
  `sc2_lecturer_where`**. The sheet (§12) predicts Dunmore's four `where` cells too: `sc2_archivist_where` and
  `sc2_caretaker_where` are NOT derived as opening. No DL8 or DL6 finding results.
- **Unpredicted findings (the sheet's §12 says any other DL finding is a stop):**
  1. DL12 x2: "close route in knot 'close_check' / 'found_out' leaves no way to the ending". The ending is the
     lantern's last seal in HaX's ink, which the validator does not trace from `onClose` (`deduction.rb:3100-3112`).
  2. DL32(e): "the tampering before disclosure fades only guilty suspects' cells (sc2_collector_sign)". The validator
     drops opening facts from the tamper list, and `sc2_lecturer_sign` is one (the loose flyer), leaving only Quist's
     guilty cell (`deduction.rb:1538-1553`). Sheet §15.3 and P-h claim the list mixes clear and guilty.
  3. Non-DL note: `sc2_curator.ink` declares `sc2_curator_thanked`, which `syncedVars` (sheet-exact four) does not list.
- Other warnings (as SC1, none DL): `grant_facts`/`deduction_tamper` `facts`/`place` unknown to the generic action
  schema; 60 s style `timedConversation` 1500 note; lockpick has no `puzzle_graph_unlocks`; "No item opens"
  `sc2_undercroft` (expected); `||` in rite/seal trigger conditions (the sheet's grammar; DL34 is quiet); foes have no
  `spriteVisemes` (sheet lists none); `sc2_vouched_*` set but not read except `sc2_vouched_lecturer` (HaX).
- Ink: all seven compile with `bin/inklecate`; `inkcheck.js` clean on all; `loopcheck.js` clean on `start` and `hub`
  of curator, HaX and the four members; dialoguelint: none; validator ink check: 0 errors.
- Door alignment: `check_door_alignment.py` OK on all four joins; `predict_door_sides.py`: foyer north=LEFT east=TOP,
  reading north=RIGHT south=LEFT west=TOP. Grid cells (0,0), (0,-1), (2,0), (-2,-1), (0,-3): the 10x10 Society
  office sits at (-2,-1) west of the 10x6 reading room and overlaps nothing.
- Render-check: not done in a browser. Static check of each placement against the room JSON's `tables`, `items` and
  collision rectangles: every tile is on the floor; desk objects sit on desk footprints (case notes, sign-in sheet,
  CCTV). Nothing moved. To eyeball: shift notes (security 5,4) sits between the two desks; Society PC (office 4,4) is
  not on a listed table (the nearest item rectangle starts at x 4.6); lantern (Undercroft 5,3) sits just below a
  large furniture collision (y 2.1-3.0).

## Deviations

1. `reveal_hostiles` uses key `npcs` (the validator and fixture A), not `npcIds` as the sheet's trigger table implies.
2. `mission_failed` starts `""` (DL13), as SC1.
3. HaX stub lines carry no prefix and no "Placeholder:" word (the validator reads it as a speaker); the curator and
   member stubs are marked "Placeholder" inside lines. The ink agent replaces every one.
4. HaX's `board` stub tag is written `#trigger_minigame:case-file\|mode=deduction`, as SC1.
5. Foes have no `spriteTalk` or `spriteVisemes` (sheet §3 gives them none).

## Ink knots in the stubs

All knots, grants, gates and tags of sheet §11 are present: curator (`start`, `hub`, `hub.topics`, `ask_hall`,
`ask_stair`, `ask_society`, `wary`, `charge`, `kind_word`, four `vouch_*`, `leave`); four members (`start`, `hub`,
`hub.topics`, `ask_night`, `ask_own`, `accuse_check`, `accuse`, `leave`); HaX (`start`, `hub`, `hub.choices`,
`hub_wait`, `board`, `nudge`, `ring_seen`, `ring_after`, `close_check`, `found_out`, `after_close` with `rest`,
`signing_off`, `lantern`, `lantern_choices`, `lantern_done`); foes (`acolyte`, `lamplighter`).
