# SC3 "Hot Desk": data and ink stubs handover

Built from `cases/SC3_CASE_SHEET.md` into `scenarios/showcase_deduction_favours/`: `scenario.json.erb`,
`mission.json`, `ink/sc3_{manager,developer,bookkeeper,courier,hax}.ink` and compiled `.json`. Rooms, PIN and RFID
doors, placements, objects (sheet 2.1), `social.osint`, the `social.deduction` block (sheet 4), 12 cell facts and 2
tips, 5 triggers, one timer, globals, board object, objectives, credits and both music entries are as the sheet says.
Ink carries every knot, tag and conditioned line of sheet 11 with full short lines (the ink agent may polish).

## Proof

- `RBENV_VERSION=2.7.8 ruby scripts/validate_scenario.rb scenarios/showcase_deduction_favours/scenario.json.erb --strict-social --no-graph`:
  **0 errors, 7 warnings, no DL finding of any kind** (DL8 and DL6 silent, as sheet 12 predicts; the opening does not make Pike guilty).
- DL8 opening (read through `ValidateSocial::Deduction.opening` / `opening_facts`): opening rooms `sc3_floor, sc3_pod`;
  no opened containers; opening facts `sc3_bookkeeper_desk, sc3_courier_desk, sc3_courier_handle, sc3_developer_desk, sc3_manager_desk`.
- Warnings left (none DL): 1 s `timedConversation` delay note (sheet value); `setVisible` pop note on Lunt's
  `room_entered:sc3_floor` mapping (sheet-mandated reload re-hide); concludeRequires suggestion; generic suggestions.
- Ink: all five compile with `bin/inklecate` (scripts/compile-ink.sh); `inkcheck.js` and `loopcheck.js` clean on `start` and `hub` of every story; validator ink checks pass.
- Door alignment: `check_door_alignment.py` OK on all three joins (east join reads 304 vs 336, the same offset m01's `room_it` shows). `predict_door_sides.py` cannot predict `room_it` (it looks for a `room_it` map; the file is `room_IT.json`, the engine maps it: `core/game.js:127`), the same tool gap as in m01.
- Container check: an unlocked `safe` with `contents` opens the container screen. `interactions.js:1957` routes any object with `data.contents` to `handleUnlock(sprite,'item')`, whose unlocked branch starts the container minigame (`:2381-2390`); fixture A's `a_locker` is the precedent. No browser render here, so a static check only: the sheet's tiles came from the maps; none was moved. Eyeball in the first playtest.

## Deviations from the sheet (all forced by the validator, no DL)

1. **Osint fact `source` is the awarding block id**, not `sc3_admin_console` / `sc3_members_pc`: `sc3_manager_handle` source `adm_src_front`, `sc3_developer_handle` `adm_src_desk7`, `sc3_bookkeeper_handle` `adm_src_osei`, `sc3_courier_handle` `pub_lunt_sig` (error otherwise).
2. **`sc3_courier_handle` has one award path.** `adm_src_lunt` is kept as a block but no longer carries `"fact"`, and the fact's admin route is dropped (an OSINT fact with two awarding blocks is an error). Sheet 15.15's second route is gone; DL8 unchanged (the public board is the route).
3. **Parcel book wording (DL32 on `textVariants`)**: `Signed` becomes `Sgd.`; `Parcel book, this week.` becomes `Post book, this week.`; Tuesday's `small parcel` becomes `small packet`. Applied to the default text and all three variants, so they match. The scanner text is as the sheet (it has no variants). The object name stays "Parcel book". Ink agent: the debrief and tips still say "parcel book"; fine, DL32 reads only shipped object text.
4. Lockpick gets `puzzle_graph_unlocks: [sc3_reception_drawer, sc3_corner_pedestal]` (metadata warning).
5. Pike's guarded line reworded to "what's not on my desk is not my problem" (not-x-but-y lint).
6. HaX (phone) is listed in `sc3_floor`'s `npcs` (the start room), as the engine needs; he has no position.

## For the next agents

- Bridge scripts: fact id and ink names as the sheet; `adm_src_lunt` selects nothing now. Book text in variants uses `Sgd.`.
- Not generated: dungeon graph files (`--no-graph`), TTS, `run-suite.sh` wiring.
