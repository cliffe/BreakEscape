---
name: mission-room-dressing
description: Review and improve how a Break Escape mission's rooms look — furniture layout, props, wall fixtures, where scenario objects land, and new or replacement object/background art — in a loop of render, critique, fix and playtest. Trigger when the user asks to "improve the rooms", "make the <mission> rooms look better", "dress/redecorate a room", "fix the layout", "add props/furniture/a kitchenette", "replace an out-of-place object", "things are landing in random places", "make an object pushable", "add a background", "the floor doesn't meet the doors", "the wall is the wrong height", or to keep iterating on a mission's look and assets.
---

# Mission room dressing

Make a mission's rooms look like the place they're meant to be, and make every scenario object land somewhere sensible. Work in rounds: **survey → critique → fix → verify**, then report and go round again if asked. The tools live in `scripts/room_gen/` and `scripts/generate_rooms.py`; this file says how to use them and what to look for.

Standing rules:

- North walls are always 2 tiles high: the floor starts at y=64, level with the bottom of north doors. Never build on a sheet or map that fails `check_room_walls.py` (see Room geometry).
- Never rescale pixel art, up or down. If a sprite is the wrong size, regenerate it at the right size (memory: no-downscaling-pixel-art).
- Ask before spending about 20 PixelLab generations or more (a real props batch has cost 20–30+). Prefer PixelLab over Gemini. Check `python3 tools/pixellab_pipeline.py balance` before and after every batch: other agents may be spending from the same account.
- Never send images to the PixelLab MCP as base64; the scripts below upload over REST.
- Don't commit unless asked. Keep assumptions in the user's assumptions-log format.

Shared side walls (11/16/21-wide sheets, sloped `sd2` doors, `sideWallDoorway`), outdoor open sides (and the pale wall cap baked into a sheet), weather, shadows and room sound are covered in the `mission-atmosphere` skill (`references/features.md`).

## 0. Scope the mission

```bash
python3 scripts/room_gen/slot_audit.py --verbose scenarios/<mission>/scenario.json.erb
python3 scripts/room_gen/check_room_walls.py --scenario scenarios/<mission>/scenario.json.erb   # every map should read 64
```

The verbose audit lists each scenario room, its map `type`, and which map sprite each object takes. Then work out, for each room type, how it's maintained:

- **Builder rooms**: listed in the `builders` dict at the bottom of `scripts/generate_rooms.py`. Edit the builder function, then `python3 scripts/generate_rooms.py <room>` (regenerates .json via Tiled and .tmj, and validates). Only name the rooms you mean: with no arguments it regenerates every builder room.
- **Hand-maintained rooms**: no builder, or a builder that must not be re-run (e.g. room_hospital_office and its _it, _cto and _security copies, cto_office, meeting, reception, ward). Edit with `scripts/room_gen/room_edit.py`, never by re-dumping the JSON.
- `grep -l '"type": "<room type>"' scenarios/*/scenario.json.erb` shows which other scenarios share a room type. Changes reach all of them, so re-audit and re-validate those too.

## 1. Survey

```bash
python3 scripts/render_room_preview.py 'room_hospital_*' --sheet --out <scratch>/rN     # contact sheet of every room
python3 scripts/render_room_preview.py room_hospital_ward --grid --scale 2 --out <scratch>/rN   # one room, 32px grid
python3 scripts/room_gen/room_edit.py room_hospital_ward list [substr]   # layer, id, sprite, x, y, size
```

The preview draws every map sprite, conditional slots included, but **not** scenario `sprite` overrides, NPCs or doors. For those, use in-game screenshots (step 4). Read every image yourself; don't infer a layout from coordinates alone.

## 2. Critique

Look at each room as a visitor would. Things the user has flagged in past rounds (hospital, September 2026) — check for each:

- **Theme fit.** Objects must belong in that kind of room: no garden-style lamp stands, school chalkboards on easels, glass drugs cabinets in offices or server rooms, or plants in clinical areas. Replace, don't just delete: bookcases/filing cabinets in offices, a second rack row in a server room, a whiteboard for a handover board.
- **Floor meets the doors.** The floor line must sit at the bottom of every north door (rows 62–63, floor from 64). A strip of wall or skirting between a door's base and the floor, or a second lower line under the first, means the room sheet is off the standard: fix the sheet with `raise_back_wall()` (Room geometry), never by moving doors or props.
- **Wall items stay on the wall face.** Every room is edged by a white frame with a black border (x or y 0–11 in room pixels). Nothing hung on a wall may overlap it. Back-wall hangings (posters, boards, signs, clocks) fit between the frame and the skirting where the wall meets the floor: top y ≥ 12, bottom y ≤ 59. Side-wall items fit in the green strip between the frame and the floor edge: x 12–30 on the west wall, and from `width − 30` to `width − 12` on the east. Anything wider than about 18px, such as an exit sign, goes on the back wall. `--check` reports "overlaps the wall frame" and "hangs over the skirting".
- **Square to the walls, not isometric** (user, 2026-10-13). The game is top-down orthogonal, so furniture and fittings should face straight on: square to the walls, seen from the front or from above. Avoid three-quarter and isometric sprites, above all for kitchen cabinets, counters, desks, shelving, racks and anything else that lines a wall; an angled counter against a straight wall reads as broken. A few well-placed angled items (an armchair, a plant, a chair turned towards a table, a pallet truck) can add variety and look good, so keep them to one or two a room. When a sprite comes back three-quarter, swap it for a straight-on one or regenerate it.
- **Against the wall.** Vending machines and bookcases stand flat against the north wall, their feet just below the floor line (y≈64 or more), unless they deliberately divide a space (two bookcases forming a nook). Wall-hung fixtures that reach the floor (clinical sinks on a pedestal) go the same way: feet a few pixels below the floor line (y≈72–76), the basin and splashback up the wall. A sink with its feet out on the floor reads as floating in the room.
- **Seating faces its table or desk.** Use the facing variants (`hospital_chair1` faces W, `hospital_chair2` E, `hospital_chair_south`, `hospital_chair_north`). Waiting areas get at least one back-to-back double row.
- **Kit faces what it serves.** e.g. bedside monitors turned towards their beds; a back view reads as clutter.
- **Realistic detail**, sparingly: fire alarm call point with an extinguisher under it, exit sign, sanitiser dispensers by doors, notice boards, bins of the right kind (clinical waste, pedal, yellow).
- **Kitchens and counters.** Put counters and fridges in the **tables** layer so mugs and microwaves (table_items) group with them and draw on top.
- **Keep clear:** the back-wall corners where N doors are drawn, side-door rows (y 64–100), the line a player walks in from each door, the walkway, and the bottom two rows (covered by the room to the south, if there is one). Nothing on the floor may stand in front of a wall fixture the player has to read: a fire extinguisher in front of the server room's UPS panel kept the player more than 32px away, so the panel never opened.
- **NPC placement.** (user, 2026-10-11): NPCs look best roughly centred in the room, towards the top right, on clear floor (in tiles: about two-thirds across and a third to a half of the way down). Keep a clear gap from furniture, so the sprite doesn't overlap a counter or fridge, and don't put them behind a desk or counter that the room's conversation background shows across them. `position` is the sprite's centre in tiles; the feet sit about a tile lower. Check with `tools/playtest/lighting-tour.sh <mission> <out> <room>`. Story moves (patrol targets, a nurse at a bedside) take priority.
- **NPCs against furniture.** Check each NPC's `position` and patrol `waypoints` (tiles; ×32 gives x and the feet y) against the map. m02's conference supervisor stood on a bin; move the prop (a map edit) rather than the NPC where you can, since NPC positions may be referenced by the story.
- **Interactables need room.** A tap gathers every in-reach interactable whose bounds contain it or whose `x,y` (the sprite's top-left, for map slots) is within 32px, and more than one opens a pick-one menu. Two readable papers side by side, or a note tucked beside a PC, read as one click that asks a question. Space them so each top-left is 32px or more from the others' centres; on a crowded desk move a prop elsewhere (m02's planted device went onto the IT workbench). Pairs that belong together, such as a note pinned on a board, can share a menu. Two traps from m08 (2026-10-14): an NPC's tap area is its whole 80x80 frame, so an NPC standing in front of a screen or printer turns every tap on it into a menu; and reach is measured from a sprite's top-left, so a tall wall-standing interactable (over about 56px) can't be reached from its foot. Keep NPCs off interactables' faces and keep tall interactables short or split.
- **Every scenario object has a proper slot** (below). An object with no slot lands at a random spot, which looks like dropped clutter.
- **How each thing reads when used.** Only loose papers should be plain notes. Go through every `"type": "notes"` object in the mission and ask what it is in the room: a sheet of paper, a fixture on the wall, a device, or a piece of furniture. `slot_audit.py --notes` lists the ones to look at: FIXED (lands on a non-notes fixture but opens as a notebook page, or is takeable), OPEN (a note describing furniture you'd open) and LIVE (a changing display still copied into notes). These are prompts to judge, not errors: a name like "Board Liability Email" or "Safety Case" isn't furniture. Past fixes in m02: the plaque, whiteboards, ops board, noticeboard, UPS panel and key cabinet read in place; the storage room's supply cabinet became a container holding a first aid kit, gloves and a stock sheet.
  - A readable `notes` object opens as a notebook page and is saved to notes, which is right for loose papers. Fixed things you read in place (signs, directories, whiteboards, plaques, device panels) get `"readDisplay": "gameDisplay"`: a modal with the observation and text, plus a quiet copy in notes.
  - Add `"addToNotes": false` for flavour, or for live displays whose `textVariants` change, so no stale snapshot is kept.
  - Keep them `"takeable": false`.
  - Furniture you'd open (cabinets, lockers, drawers) should be a container, `"contents": [...]` with `"locked": false` if it's open, not a note describing its contents. Fill it with takeable items that have their own sprite, `"type": "<object name>"` such as `first_aid_kit1`, plus an `id` each. Don't add puzzle shortcuts without checking the mission's puzzle graph.
- **Pushable props.** A wheelchair or cart can roll and spin when pushed: add it to `STATIC_SWIVEL_PROPS` in `public/break_escape/js/core/rooms.js` (8 rotation frames `<key>-rotate1..8`, order S, SW, W, NW, N, NE, E, SE, loaded in `game.js`; see `wheelchair1`).
- **Fixed chairs (Tiled property `fixed`).** A swivel chair (`chair-*-rotateN`) rolls by default: bumps, kicks, standing up from it and seat moves all shift it. Put the bool property `fixed = true` on the chair's map object (in the generator: `r.item("chair-exec-rotate3", x, y, fixed=True)`) to pin it. A fixed chair never moves: not by a punch or kick, a stand-up push, the player rolling it (the player can still sit on it), a needs NPC fetching it, or the seating pull-to-desk and tuck-in glides. The sitter snaps to the chair instead, so **place the chair exactly where its sitter should end up** (including the contact with the desk) and set the NPC's coordinate `needsHome` within about 25 px of the chair's foot, offset mainly along the facing (the sitter takes the home's `facing`, but the walk to the chair is a direct line). Two placement rules: (1) the straight line from the `needsHome` to the chair foot must be clear of solid bodies (desks, copiers, cabinets), because the NPC walks onto a fixed chair directly, not by path, and gives up as `mount_stuck` if blocked more than 6 px short; (2) a chair whose foot is within 36 px of another needs NPC's post and nearer that post than its own sitter's home counts as theirs and is never taken (`chairAtOtherPost`), so with two fixed chairs close together, keep each home clearly nearer its own chair. It is still a solid body for the player and NPCs, so keep it out of lanes and doorways. Also in `docs/achitechture/NPC_NEEDS_SYSTEM.md` (`needsHome`).

## 3. Fix

### Moving and swapping furniture

Coordinates: `x` = left edge, `y` = feet (bottom), room pixels. Frame y 0–11, back wall face y 12–58, skirting y 59–61, floor line y 62–63, floor from y 64 (level with the base of north doors; see Room geometry).

- Builder room: edit the builder (`make_obj(layer, name, x, y, oid)`, `place_on_table(table, name, x_frac, surface_frac)`), then regenerate that room and diff the object list if the builder hasn't been run for a while (someone may have hand-edited the output).
- Hand room, one change: `room_edit.py ROOM move|sprite|add|delete|relayer|floor ...`. Several changes: import `Room` in a short script and call `save()` once. Untouched bytes stay identical; a missing tileset (or an embedded copy older than a new tile) is added or refreshed automatically.
- `room_edit.py` handles Tiled's multi-line object blocks and the one-object-per-line entries in some hand-edited maps (room_hospital_office, _reception).
- Then `python3 scripts/generate_rooms.py --check ROOM` for hand rooms. Warnings about door corners, overlaps and the bottom rows are hints: fix the ones that show, and say why you left the rest.

### Room geometry: the north wall is 2 tiles

Every room sheet and map follows one standard, taken from m01's office sheet (`tiles/rooms/room1.png`): the back wall fills rows 0–63, the dark floor line is on rows 62–63, and the floor starts at y=64, exactly where a north door's 32×64 sprite ends. `scripts/room_gen/room_geometry.py` holds the numbers and `raise_back_wall()`, which moves a sheet's wall foot up to the standard without rescaling (room6 and the hospital sheets were drawn 6px low and were fixed this way; `make_hospital_tileset.py` raises room6's geometry before painting, so every hospital variant is correct by construction).

- `python3 scripts/room_gen/check_room_walls.py [glob | --scenario FILE]` rebuilds each map's top tiles and reports where the floor starts; every map should read 64. `generate_rooms.py --check` and each builder run warn when a map is off.
- A new room sheet: check it with `sheet_floor_top()` (or the checker) before building maps on it; if it reads more than 64, raise it with `raise_back_wall()` rather than hand-editing rows.
- Mixing sheets (one sheet's wall row above another's floor row) is where a second, lower line creeps in: the checker looks through the wall for that case.

### Floors

Hospital floors are recolours of room6 with the same tile layout, made by `scripts/room_gen/make_hospital_tileset.py`: clinical vinyl (`room_hospital`), `_carpet` (offices, conference room), `_exec` (carpet with a rug under Dr Kim's desk), `_raised` (server room, perforated cold aisle) and `_kitchen` (staff room). A 10×10 room lays the 320px sheet out 1:1, so a rug or mark painted into a variant lands at the same room pixels and draws under every sprite; that is how to add a floor decal without depth problems. Builder rooms pick a variant in `HOSPITAL_FLOOR_VARIANTS` (`generate_rooms.py`); hand rooms with `room_edit.py ROOM floor NAME`. A new variant also needs its `this.load.image` line in `game.js`. `room_edit.py floor` only works on rooms whose floor tileset is room6 or a `room_hospital*` sheet (not the ward, which uses room1).

### One map type, several rooms

When one map type serves several scenario rooms that should look different (m02 used room_hospital_office for IT, Dr Kim and security), split it into per-room map types rather than piling up conditional fixtures: copy the .json and .tmj, then register the new type in `game.js` (`tilemapTiledJSON`), the room-type enum in `scripts/scenario-schema.json`, the room table in `README_scenario_design.md`, and the hand-maintained list above `builders` in `generate_rooms.py`. Point the scenario room's `type` at it.

### Where scenario objects land (rooms.js `TiledItemPool`)

- A scenario object claims an unreserved map sprite whose **base type** (image name minus trailing digits) equals its `type`. Map sprites nobody claims are drawn as decor; unclaimed *conditional* sprites are not drawn.
- Layer search order: `items`, `table_items`, `conditional_items`, `conditional_table_items`. Within a layer, **array order** decides: the first unreserved sprite wins. To make a particular sprite the one that gets claimed, move the others later (`room_edit.py relayer ID items` appends to the end).
- **`"position": "as-type:X"`** claims a sprite of base type X instead: the best way to make a readable object *be* a real fixture. m02's ward: the ventilator panel is `as-type:vitals-monitor` (the monitor by bed 4), the ops board `as-type:rota_board`, the staff noticeboard `as-type:notice_board`, the corridor directory `as-type:directory_sign`; elsewhere `whiteboard`, `plaque`, `key_cabinet` and `power_panel`. Add a decor sprite to the map if there isn't one; if only one scenario room sharing that map should show it, put it in `conditional_items` (m02's key cabinet did this until the offices got separate maps).
- **`"sprite": "K"`** tries K as a base-type key, then falls back to `type`, and swaps the texture. It is drawn from the **slot's top-left**, so a texture taller than the slot hangs down (a 56px chalkboard on a 32px notes slot stood on the floor). Prefer as-type onto a real sprite; if you do override, make the slot the same sprite.
- Explicit `"position": {"x": tiles, "y": tiles}` moves an object after matching.
- An unclaimed decor sprite is hidden when another sprite with the **same image name** was claimed, so a second visible copy needs a distinct image (a mirrored or recoloured variant, registered as a new object).
- A flavour object claims a sprite without adding a puzzle step: `"takeable": false`, the sprite's base type as `type` (or `as-type:`), and either `observations` only or `readDisplay: "gameDisplay"` with `"addToNotes": false`. Use one to give a fixture a name and a line of description (m02: the security office's spare monitor, Val's chair), or to make a `conditional_items` sprite appear in just the one scenario room that has it.
- `tableItems` of a `type: "table"` object never land at random: unmatched ones are laid out on their table.
- All back-wall items share one base depth, so overlapping wall items tie-break by feet y (0.001/px): to pin a note over a board, give the note a lower `y` bottom edge than the board's (feet 54 over a board at 52).

`slot_audit.py` checks all of this statically (NO SLOT and SIZE lines); run it after every change to a map or scenario.

### New or replacement art

Before making anything, search what exists: `scripts/room_gen/catalog.json` (every placeable object with size) and `public/break_escape/assets/objects/`. Then pick the cheapest way that looks right:

| Need                                               | How                                                                                                                                                                                                                                           | Cost          |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| Flat, simple wall item (taped note, sign, label)   | Draw it by hand with PIL at native size, using the palette and outline of neighbouring sprites (sample with `getcolors`). Check at 8× next to its neighbours; small arrowheads need 2px arms or they read as crosses.                         | free          |
| Real prop or furniture                             | `pixellab_props.py props OUT --canvas N --refs a,b --items items.json` (dry-run first). Ask for a "straight-on flat front view, square to the wall": without it PixelLab tends to return three-quarter views (m06's first batch did). Batch items of similar size on one canvas; 2 phrasings each. Read `contact.png`, pick frames, install with `import_pixellab_objects.py` (trims only). | ~20 per batch |
| Conversation background (person-chat `background`) | Scene-setters that aren't a game room (HQ, exteriors): a Gemini concept → `tools/pixelate_background.py`, 400×400. For a game room's own eye-level background, use the `room-pov-background` skill **after** this skill and lighting are finished. | ~1 each |
| Pushable 8-direction prop                          | 8 rotation frames at the prop's size, then `STATIC_SWIVEL_PROPS` (above).                                                                                                                                                                     | varies        |
| Character portraits, walk sprites                  | Use the pixellab-character-pipeline / character-talk-animation skills.                                                                                                                                                                        |               |

Register every new object in one step:

```bash
python3 scripts/room_gen/register_object.py [--wall] name1 name2     # --dry-run to preview
```

This does catalog.json, tilesets_ref.json, `objects_hospital_extras.tsx` (the general-purpose extras tileset, firstgid 801), the `game.js` preload, and with `--wall` the validator's `WALL_MOUNTED_EXTRAS`. A name starting `notes` counts as a notes slot for any scenario `"type": "notes"`.

## 4. Verify

1. `python3 scripts/generate_rooms.py --check <hand rooms>` and re-render the changed rooms; look at them.
   Run `python3 scripts/room_gen/check_room_walls.py --scenario scenarios/<mission>/scenario.json.erb` if you touched a room sheet or a map's tile layers.
2. `python3 scripts/room_gen/slot_audit.py --notes scenarios/<mission>/scenario.json.erb` → 0 problems, and each notes prompt either fixed or left for a reason you can state. (`--all` shows old problems in other scenarios; report them but leave them unless asked.)
3. `ruby scripts/validate_scenario.rb` on the mission and on every scenario sharing a changed room type. Restore unrelated files the validator rewrites.
4. JS changes: copy the file to `<scratch>/x.mjs` and `node --check` it (the game files are ES modules).
5. In game: spawn a playtest subagent with `model: "sonnet"` that follows the playtest-scenario skill. Tell it to:

   - write only in the scratchpad
   - edit nothing in the repo
   - stop only processes it started, by PID (a broad `pkill` once killed another session)
   - screenshot each changed room
   - report world x,y, texture key and depth for the objects you care about
   - list console errors and 4xx/5xx requests
   - scan for duplicate sprites and "No Tiled item found" logs
   - try walking through doors you changed

   Earlier prompts are in the scratchpad history; the useful pattern is a numbered checklist with pass/fail and evidence per item.

   Harness quirks seen in the hospital rounds: `interact` clicks the sprite's top-left, so it can raise a menu a player tapping the middle would not; a gameDisplay modal can open after `interact` reports `no-effect-confirmed`, so check `blockingUi`; reading a note removes it from that saved game, so re-check a desk layout in a fresh game; the maps are loaded when the page opens, so restart the session after a map edit. For a layout check, unlock every room server-side and say so in the report.

## 5. Report

Per room: what changed and why, one line each. Then new assets, including spend and balance. Then what's left, with the reason: unfixed validator warnings, harness quirks, and problems seen in other scenarios. Finish with the assumptions log. Nothing is committed unless the user asked.
