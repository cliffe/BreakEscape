# SC4 "The Vigil": data and ink stubs handover

Built from `cases/SC4_CASE_SHEET.md` into `scenarios/showcase_deduction_tamper/`: `scenario.json.erb`, `mission.json`,
`ink/sc4_{ringer,hax,choir,verger,scholar,treasurer}.ink` and compiled `.json`. Rooms, placements, NPCs, objects (§2.1),
`social.deduction` (§4 verbatim), 12 intel facts with routes (§5), 24 triggers, 6 timers, globals (§7), brief, objectives,
credits and both music endings are as the sheet says. The minutes and ledger texts and their 15 variants each come from an
ERB helper (a lambda at the top of the `.erb`). The ink stubs hold every knot, gate, grant and tag of §11 with draft lines.

## Proof

- `RBENV_VERSION=2.7.8 ruby scripts/validate_scenario.rb scenarios/showcase_deduction_tamper/scenario.json.erb --strict-social --no-graph`:
  **0 errors, 7 warnings, no DL finding** (DL8 at 0/4/0 and DL6 silent, as §12). Warnings, none DL: (1, 2) schema lacks `facts`
  on `deduction_tamper` in stakes (the engine reads `facts`, `apply-actions.js:735-738`; same gap in fixture D); (3) HaX's 2 s
  `timedConversation` delay (sheet); (4) lockpick has no `puzzle_graph_unlocks`; (5) `remove_world_item` names `sc4_chalice`
  "not a droppable item" (see check 3: it works); (6) the two chalices are 0 px apart (the sheet pins them to one tile);
  (7) `sc4_ringer_thanked` is not in Pip's `syncedVars` (the sheet's list of four; it still syncs).
- Evaluator (`DeductionEval.evaluate_all`): (a) two opening facts: all four undetermined; (b) all but the four bell cells:
  Crane guilty, Oakes and Vale clear, **Hale undetermined**; (c) (b) plus the four `meeting` cells: Hale still undetermined;
  (d) all twelve: Crane and Hale guilty, Oakes and Vale clear. Matches §12.
- Ink: all six compile with `bin/inklecate`; `inkcheck.js` clean and `loopcheck.js` clean on `start` and `hub` of each;
  dialoguelint clean; validator ink check passes.
- Door alignment: `check_door_alignment.py` OK on all three joins; `predict_door_sides.py` gives a single LEFT door per side.

## The three checks

1. **Room tiles.** Not rendered in a browser (none available in this session). Static check of each placement tile against
   the room JSON collision rectangles: no listed tile falls inside one, except the post-it on the vestry till, which is
   meant to sit on it. Nothing moved. Eyeball the first playtest screenshot.
2. **Bridge setting a `_go` global.** Yes: `window.stateSync.writeGlobal(name, value)` is exposed (`main.js:164`, from
   `systems/global-writer.js:146`), and it is the writer a timer's `set_global` uses. Bridge jobs can write `sc4_bell_1_go`
   and the like through it. No `__test` method wraps it.
3. **`remove_world_item` on a non-takeable object persists.** `apply-actions.js:532-558` destroys the sprite and calls
   `RoomStateSync.removeItemFromRoom` (`room-state-sync.js:104`), which posts `remove_object`; the server
   (`game.rb` `remove_item_from_room!`, ~1315-1357) accepts any scenario object (`item_in_room?`, ~2404) and writes
   `objects_removed`; `apply_room_state_changes!` (~3170-3178) drops those ids on every room load. Takeability is not
   tested. The wiped twin shows on reload through `revealOnGlobal` (the fade global persists). No fallback needed. The
   validator's "droppable" warning is the only complaint.

## Deviations

1. **Speaker prefixes** are `Pip Arden:` and `Dr Linnet Vale:` (the engine matches displayName); the sheet says `Pip:` and `Dr Vale:`.
   Ink agent: keep them. Lines may still say "Pip" or "Dr Vale".
2. **Initials in the minutes and ledger** drop the "Dr": "L. V." not "Dr L. V." (base text and all variants). DL32 reads "Dr" as a
   name token of "Dr Linnet Vale" and flagged 20 variants (with 'absent', 'vigil', 'paid'). Suggest the validator owner add `dr`
   (and other honorifics) to `TIE_STOPWORDS` (`scripts/validate_social/deduction.rb:23`); the sheet's "initials are fine" holds
   once "Dr" is gone. The letter's variant still says "Dr L. V." (not flagged).
3. HaX's two longest first-call lines are split into two lines each (the 25-word cap).
4. The stall bells carry no `interactionType` (the sheet gives none; `interactions.js:1795` routes on `type`).

## TODO (P10b-E14)

`confirmTitle` and `confirmButtonText` have **not** landed (`git log -- public/break_escape/js/minigames/esd-pushbutton/`
last shows E6 and its review fixes). When it lands, add to each of the four bells' `minigameData` something like
`"confirmTitle": "TOLL THIS BELL?"` and `"confirmButtonText": "TOLL THE BELL"` (the vigil's voice, replacing the fixed
"CONFIRM EMERGENCY SHUTDOWN?" and "CONFIRM - INITIATE SHUTDOWN").

## For the next agents

- Ink agent: write the real dialogue into the stubs; structure, gates and tags are final. Keep lines to 24 words.
- Bridge author: `window.stateSync.writeGlobal` for bell `_go` globals (§13 clock rule); cell ids are `sc4_<role>_<slot>`.
