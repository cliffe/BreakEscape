# Case sheet template (showcases SC2 to SC6)

Copy the shape of `SC1_CASE_SHEET.md`: the same fifteen sections, in this order, with these headings. A case sheet
is the build contract for the data and ink agents: it leaves them **no design decision**. Anything the plan left
open is settled in the sheet and listed in section 15. Where the sheet and the plan differ, the sheet wins.

## Header

Status line; sources (the plan section, review findings, the fixture it copies); the one-line lesson the debrief
says.

## 1. Identity and scope

A table: scenario id and folder (the plan §1 directory), files, player-facing title, framing and `verdictNoun`,
the features the plan's section lists, cast counts, rooms, the critical-path count (§0.5, at most 25), combat on
or off, the id prefix (`scN_`, `t_scN_`).

## 2. Rooms, doors and placements

- A room table: id, `type` (a key registered in `core/game.js`), size in tiles, `door_sign`, lock fields,
  `connections`. `startRoom` and `startPosition`.
- A placement table: every object and person NPC with a tile `position` inside the walls (10x10: x 1 to 8, y 2 to
  8). Phone NPCs have none.
- 2.1 Objects in full: every field value, every `contents` item, every text the player reads. Clue notes in
  `contents` are `takeable: true, readable: true` with `text` (§0.6, SR5-2).
- The check the data agent runs (render, door alignment, door sides); a blocked tile moves to the nearest free
  tile in the same room and is recorded.

## 3. NPC records

A table: id, `displayName`, `social.people` role, room, `spriteSheet`. Existing sprites with `_talk` and
`_visemes`; **never a starter sprite** (hoods, office worker, guard, telecom). Then each special record in full:
`itemsHeld`, phone records (`avatar`, `timedConversation`, no `spriteSheet`), every `social.characters` block
(influence, thresholds `wary` / `refuses` / `reports`, `channels`, `syncedVars`). Top-level `player`, `narrator`,
`show_scenario_brief`, `disableAttacks`, `startItemsInInventory`.

## 4. The `social.deduction` block

The whole block as JSON, final text: `title`, `verdictNoun`, `suspects`, `guiltyCount` (or say why none),
`slots`, `clues` (labels and `clause`s that the profile text contains, DL23), `profiles` (text, `parts`,
`rule`), `solution`, `brief`, `verdicts` (`allowed`, `when` always stated, `reveal`, `finalCall`), `stakes` (every
list, `rigidity`, `disclosure`, `briefText`, `solvedTask`, `scoreLine`, `retry`, any `at: "verdict"` with
`_why`), `closeHint` and `closeRoute` at deduction level, `nudge` (always stated), `strings` (only keys in
`OVERRIDABLE_KEYS`; the stakes strings begin with the engine text), `onEarn`, `favours`, `markedLabel`,
`debrief` (`closingLine`, `notes`). Then notes on anything left out on purpose.

## 5. Cells and routes

One row per fact: id (`scN_<suspect>_<slot>`, never the clue word), suspect, clue, `label`, `text`, `source`,
and every route with its kind, id, room and `place`. Mark every route that needs a declared `room` (a trigger on
a global, §0.6 SR5-1) and every `closedBy`. State the DL32 shipped-text rule for the case (which strings may
name a suspect).

## 6. Triggers and timers

A table: id, `on`, `where` (the real payload keys: `itemId` for pickups, `value` for globals, `connectedRoom`
for `door_unlocked`, and so on, each with its source line), `condition` (strict grammar), `once` if not the
default, actions. Then `timers[]` in full, each with `cancelOnGlobal`. One trigger per cell for a fadable batch
(§0.6).

## 7. Declared globals

Every global, grouped (intel, server-written case globals, witness, story, `deduction_faded_<cell>` false for
every fadable cell), with defaults.

## 8. The board object

Every `case-file` object: id, room, `"minigameData": { "mode": "deduction" }` (never a top-level `mode`,
DL20b), `allowSubmit`, and the ink or mapping routes that open it for viewing.

## 9. Objectives, credits and ending

The `objectives` JSON; whether Finish concludes in the ordinary way or follows the §0.4 Finish pattern;
`conclusionScreen` (a strict or costly case: `bond_visualiser` with a header free of COMPLETE and SUCCESS);
`creditsOverlay.ticker`; every `music.events` entry with trigger, condition, playlist, `headerText`, closing card
and credits lines.

## 10. `mission.json`

The file in full (`collection: "testing"`, `scoring` matching `scoreLine`). 10.1: the brief verbatim, with the
profile texts, `briefText` and the guilty-count words (DL9(d), DL10).

## 11. Ink: knot lists per NPC

11.0 the rules every story follows (hub convention, prefixes, the `~` rule for in-chat gates, key and code lines
inside a multi-line `{ global: … }` block, VARs, truth only, which verdict tags are allowed). Then one subsection
per story: VARs and externals; a table of knots with purpose, grants and tags, and gates; the influence numbers;
tone notes. **No dialogue**: the gist of each line, never its words, except fixed strings (codes, choice texts
the bridge clicks).

## 12. DL8 and DL6 expectations

Opening rooms, closed places (and why each is closed), opening facts, the DL8 table, the one-place table, the DL6
reasoning, the expected validator result, and the command the data agent runs on stub ink before any ink is
written.

## 13. Bridge-script outline

13.0 the critical path, numbered, with its count. 13.1 each job: file name, steps in order, and the exact
assertion after each step (toasts with place, `decidedBy`, decidable globals, outcome globals, credits).
Include the parity probe (P-a to P-d) and, for every global-change trigger route, the on-board check (§0.6).

## 14. Parity table

P-a to P-l, each "Holds" (with how) or "N/A" (with why), and the section that shows it.

## 15. Settled here

Every difference from the plan and every choice the plan left open, numbered, each with its reason.

## Rules for the sheet itself

- Cite file:line for any engine or lint behaviour the sheet relies on.
- No scenario text that is not final: a placeholder says exactly what the agent writes and within which rule.
- Placeholder, original names only; UK English; plain writing.
- The orchestrator's §0.6 list is ticked in sections 2, 5, 6 and 8.
