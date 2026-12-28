---
name: mission-atmosphere
description: Give a Break Escape mission's rooms mood without touching their puzzles — the scenario `atmosphere` block (drop shadows, vignette, dithered falloff, dust, fog depth, water, rain, lightning, rain on windows, room grade), the lighting extras (lantern, fog, shimmer, glows with conditions, flicker, brownouts, NPC torches), shared side walls and sloped side doors, outdoor rooms with open sides, room tone and ambient beds, music that follows events and dips under speech, art that changes with the story, and story pictures behind narrator lines. It plans one line of mood per story beat, picks a few effects per room, builds, renders, and checks reduced motion and frame rate. Trigger when the user asks to "add atmosphere", "make m0X feel moodier", "bring the Eldritch Hacker atmosphere to m0X", "add rain/fog/dust/shadows", "make the night scene feel like night", "add room tone", "the outdoor area looks boxed in", "rooms should share a wall", or "the music should react".
---

# Mission atmosphere

Atmosphere is the layer on top of a finished room: light, weather, air, sound and the odd changed picture. It came out of the Eldritch Hacker missions and works in any mission. Every feature here is opt-in: a scenario that leaves the key out looks and plays exactly as before.

Full key-by-key reference with ranges, defaults and code paths: `references/features.md`. Read the section you need, not the whole file.

## When to use this, and when another skill owns the work

| Job | Skill |
|---|---|
| Which rooms are lit, dark or motion-lit; panel flicker; screen and rack glows; dark/lit render tour | `mission-room-lighting` (do it first: atmosphere sits on its result) |
| Furniture, props, wall fixtures, new room or object art, wall heights, floor meeting doors | `mission-room-dressing` |
| Staff routines, chatter, needs, the office's own sounds through affordances | `mission-office-life` |
| The eye-level picture behind a conversation (`chatBackground`) | `room-pov-background` |
| Voicing narrator or NPC lines | `tts-audio` (after `npc-dialog-review`) |

This skill decides the mood per beat, picks the effects, and adds the atmosphere keys, side walls, outdoor edges, sound beds, music cues and story pictures. If a room needs new furniture or art to carry the mood, hand that part to `mission-room-dressing`.

## Order of work

1. **Look at every room first.** Run the lighting tour on the mission as it is (`tools/playtest/lighting-tour.sh <scenario> <out_dir>`, add `--globals` for a later story state and `--close-intro` when a briefing opens). Keep these as the "before" set. Note per room: size, doors, what the player must find there, where the light already is. List the room tone, ambient beds and music cues the mission already has, so you add to them and don't double them.
   The tour doesn't show the vignette or room grade as the player sees them: for those, take pictures in a live game with the player standing in the room, at 1280x720 and 844x390 (`playtest-session.js --vw --vh`).
   **Clutter**: judge at the same time whether each room looks lived in, from the lit picture at full size. Bare corners and empty desks can take a few small props. Open floor in a hub room, or between a door and something clickable, is a walkway and stays clear. Hand additions to `mission-room-dressing`. "Nothing needed" is a fine answer (m01 and m02 needed none).
2. **One line of mood per story beat.** Read the mission's objectives and room list (not its ink) and write, per beat: where the player is, what time it is, what the weather is, one word for the feeling. Example for a test mission: "Beat 2, back office after hours, dry, *watched*." Beats, not rooms: the same room can be calm at noon and tense at midnight.
3. **Pick effects per room** from the table below, at most two or three per room, and leave some rooms plain. Write each pick down with its reason. Rooms that carry a hard clue get the lightest touch.
4. **Build** in this order: top-level `atmosphere` defaults, then per-room `lighting.atmosphere` overrides, then lighting extras and variants, then sound (room tone, ambient beds, music cues), then story pictures and art that changes with the story. Validate after each step.
5. **Render**: the lighting tour again, same framing, plus the `--globals` states for each beat. Compare before and after side by side.
6. **Live check** in a real session: desktop and phone landscape, Full, Reduced and Off, reduced motion, frame rate before and after (see Checks).

## Picking effects

Rows are features; columns say where each one belongs in four kinds of mission. A dash means leave it out.

| Feature | Good for | Spy thriller (offices, hospital, night) | Lab or tutorial | Serious game | Horror | Keep it out of |
|---|---|---|---|---|---|---|
| `dropShadows` | grounding props and people | every mission, about 0.3 | yes | yes | yes | desks on legs and big curved desks: list them in `dropShadows.skip`, or a dark oval floats under them. On a pale floor a wide solid reception desk needs skipping too: look at every room |
| `vignette` | focus, unease | night scenes, interrogation, 0.2–0.3 | – | sparingly | yes, up to 0.5 | **any room with pale walls or floor**: it shows as a checkerboard there. Dark rooms only (m03's blue-grey server room speckled at 0.2); needs lighting on |
| `ditherFalloff` | pixel-art light pools | dark rooms, car parks | – | optional | yes | **pale walls and floors**, where the dots read as dirt |
| `roomGrade` / `colorGrade` | a room's temperature | cold server room, washed-out hospital ward | – | one or two rooms | yes | a room where colour is a clue |
| `dust` | old, still air | archive, store room, plant room | – | – | yes | clean modern offices, server rooms |
| `fog` + `fogParallax` | mist, steam, smoke | a car park at night, a steam pipe, never an office | – | rarely | yes | any room with floor clues under it |
| `shimmer`, `waterLap` | water | a dock, a fountain, a flooded basement | – | – | yes | rooms with no painted water |
| `rain`, `lightning` | weather outside | an outdoor yard or roof at night | – | rarely | yes | indoor rooms (the engine ignores them there) |
| `windowRain` | weather seen from inside | night offices with pane windows | – | yes | yes | rooms with no pane windows |
| `playerLantern` | a carried light | a power cut, a blackout search | – | – | yes | lit offices (the phone torch already exists) |
| `glow` with `condition` | a state you can see | alarm panel turning red, a screen waking | yes, to show progress | yes | runes, eyes | anything that would give an answer away |
| `flicker`, brownout (`lighting_dip`) | neglect, tension | one back corridor; a dip when the attack lands | – | once | yes | rooms with screens to read, more than two rooms |
| NPC `torch` | guards on patrol | night security rounds | – | – | yes | lit rooms (it only shows when dim) |
| Shared side walls, `sd2` doors | rooms that feel joined | open-plan floors, ward corridors | yes | yes | yes | rooms whose width cannot change |
| Outdoor `openSides` | yards, roofs, docks | car park, roof, loading bay | – | yes | yes | rooms meant to feel enclosed |
| `roomTone`, `ambientSound` | the room's air | every office mission | quiet | yes | drips, wind | silence that is part of a beat |
| Music `events` | pace and threat | briefing, infiltration, alarm, debrief | light | yes | yes | every minor event |
| Art that changes with the story | consequences you can see | a screen after the hack, a room after the raid | progress | yes | yes | anything already shown by text |
| Story pictures (`Background[...]`, `Narrator[none]`) | establishing shots | an exterior before an infiltration | – | yes | yes | mid-puzzle; every conversation |

For a spy thriller the usual set is: shadows everywhere, a grade on one or two rooms (server room, ward), room tone on, a music cue at each act change, one or two conditional glows that show the player's impact, and one story picture where the mission changes location. Rain on the windows at night would suit it too, but no office or hospital window has pane data yet.

**Show the player's impact at a glance.** Lights that change with the story are the best use of this skill. Make each state plainly different from the starting one, side by side: m01's racks first turned "green after the abort", which looked the same as before it. Brighter and steady for a success, red with a slow swell for a failure.

## Restraint rules

- **Never hide** a clue, a door, a key, an NPC or an interactive object. No fog, dust, vignette or darkness over anything the player must see. The player can switch lighting and atmosphere off (Settings), so no puzzle may depend on a room being dark, a light flickering or an effect showing.
- **Never give a secret away.** A glow that comes on at the right drawer, or a grade that changes when the player is near the answer, is a hint. Effects follow the story state, never the solution.
- **Never slow the player.** No effect changes movement, timing, collision or input. Do not add waits for an effect to play.
- **Not every room.** At least a third of the rooms stay plain, so the moody ones read. One flickering room per mission is usually right, two at most.
- **Geometry stays.** Room sizes, doors, connections, collisions, item positions and puzzles stay as they are. A shared side wall that needs a room one tile wider is a layout change: check with the owner first.
- **Reuse art first.** Existing windows with pane data, existing water sheets, existing chat backgrounds and story pictures. New art (a backdrop, a story picture, a room sheet) needs a count and the owner's yes before any generation; then hand it to `mission-room-dressing` or `room-pov-background`.
- **Flashing limits.** Nothing may flash more than three times a second. The engine clamps flicker (dips 100–600 ms, gaps 2–60 s, depth 0.1–0.9), lightning (gap at least 8 s, strength at most 0.2) and glows (checked every 250 ms). Stay well inside those limits, not on them.

## Small examples (checked against `scripts/scenario-schema.json`)

Scenario defaults, with lighting on:

```json
"lighting": { "enabled": true, "defaultMode": "on" },
"atmosphere": { "dropShadows": { "alpha": 0.3, "skip": ["my_desk_on_legs"] } }
```

A night office: rain on its windows (needs pane data), a colder grade:

```json
"lighting": {
  "mode": "motion",
  "atmosphere": { "windowRain": { "intensity": 0.4 }, "roomGrade": { "saturation": -0.25 } }
}
```

The same room by day and night, and a panel that shows the player's impact:

```json
"lighting": {
  "mode": "on",
  "variants": [ { "condition": "globalVars.night_shift === true", "mode": "motion", "ambient": "#8a94ac" } ],
  "glow": [ { "id": "alarm_panel", "color": "#ff5050", "radius": 24, "effect": "pulse", "condition": "globalVars.alarm_on === true" } ]
}
```

An outdoor yard in the rain (rain and lightning work only in a room with open sides):

```json
"outdoor": { "openSides": ["east", "south"] },
"lighting": { "atmosphere": { "rain": { "intensity": 0.4 }, "lightning": { "gapS": [20, 45], "strength": 0.08 } } }
```

Rooms sharing a wall with sloped side doors (scenario level, then on the east room):

```json
"sideWallDoorway": "through",
"doorStyle": "sd2_grey"
```

Room tone, a music cue and a duck setting:

```json
"roomTone": true,
"roomToneTypes": { "room_my_ward": "quiet_office" },
"music": { "voiceDuck": true, "events": [ { "trigger": "global_variable_changed:alarm_on", "condition": "value === true", "playlist": "threat", "fade": true, "restoreOnReload": true } ] }
```

An object whose picture changes with the story:

```json
{ "id": "lobby_screen", "type": "monitor", "name": "Lobby screen", "spriteVariants": [ { "condition": "globalVars.site_defaced === true", "value": "monitor_defaced" } ] }
```

A story picture in ink, before a scene:

```
Background[assets/backgrounds/my_exterior_night.png]:
Narrator[none]: Rain on the car park. One light on, fourth floor.
Background[room]:
```

## Checks

1. **Validator**: `ruby scripts/validate_scenario.rb scenarios/<id>/scenario.json.erb`. Read every warning from `check_atmosphere`, `check_lighting_atmosphere`, `check_water_lap`, `check_outdoor_rooms`, `check_room_widths`, `check_sloped_doors` and `check_color_grade`; none may be left unexplained.
2. **Ink**: if you added `Background[...]` or `Narrator[...]` lines, run `tools/run-ink-routes.sh` and the `npc-dialog-review` pass on the new lines before voicing.
3. **Tests** for engine-adjacent changes only (a pure scenario edit needs none beyond the validator): `bin/test-js test/js/atmosphere-*.test.mjs test/js/lighting-*.test.mjs`, and `bin/rails test test/unit/validate_atmosphere_test.rb test/unit/validate_lighting_atmosphere_test.rb test/unit/validate_outdoor_rooms_test.rb`. Grep `test/` for any room id or text you changed.
4. **Screenshots** at 1280x720 and phone landscape 844x390, each beat's state (`--globals`). Look for: every clue, door and interactive object still plain to see; no pale wall frame on an open side; no hard black edge on an outdoor room you can see past; side-wall seams that match; glows that stop at the room edge; rain only in outdoor rooms; text on screens and papers still readable through grade and vignette.
5. **Player settings**: Settings, Display: atmosphere Full, Reduced, Off, and Room lighting Full, Steady, Off. Then the operating system's reduced motion (Playwright `emulateMedia({ reducedMotion: 'reduce' })`). Reduced keeps only shadows, vignette and room grade; fog and shimmer freeze; rain, lightning, dust, water and window rain go. The room must still play and read at every level.
6. **Frame rate** before and after, same room, same view: read `game.loop.actualFps` over 10 s in a headed or headless session, at Full. A drop over a few frames a second on a desktop is too much. The atmosphere governor drops the level by itself when frame time climbs; if a playtest log shows that, cut effects.

## Known traps

- **Music mood lost on a reload.** Only `game_loaded` cues run after a reload, so a crisis comes back calm. Put `"restoreOnReload": true` on the cue that starts the mood and on the one that ends it, with the ending listed after the start. Then check it live: close the briefing by hand, reload during the crisis and after it.
- **Things against the north edge of an outdoor room.** With "north" in `openSides`, an object whose bottom edge is in the top two tiles is drawn under the floor and can't be seen. Leave north as a back wall there.
- **Tests that pin music.** Some tests check the exact music entries of an ending: grep `test/js` for the mission id before changing cues.
- **Atmosphere block on the room itself.** A room's `atmosphere` key is ignored: it belongs inside the room's `lighting` block (`lighting.atmosphere`). The validator warns.
- **Vignette shows nothing.** It needs the lighting system; with no `lighting.enabled` there is no vignette (it draws above the light map).
- **Rain or lightning in an indoor room.** Both build only for rooms with an `outdoor` block and open sides. The schema accepts them anywhere and the validator says nothing, so a roofed room stays dry.
- **Window rain shows nothing.** It needs window sprites with pane data (`systems/atmosphere/window-panes.js`); the validator warns when a room has none.
- **`||` in a lighting or chatBackground condition.** That evaluator only joins with `&&`: `a || b` reads as `a`. Use one variant per branch (validator error).
- **Lighting variants cannot carry `atmosphere`.** A variant changes lights, fog, shimmer and glows; the atmosphere effects come from the static block. Change mood by state through variants (fog follows them, and `fogParallax` rebuilds with them) and glows with conditions.
- **Pale frame on an outdoor edge.** Opening a side removes the wall tiles, but a room sheet drawn as an indoor room can have its pale wall cap painted into the floor art itself. The fix is in the sheet, not the scenario: regenerate it without the cap on open sides (see the m10 yard proof recipe in `references/features.md`).
- **Item under a shared wall.** With `sideWallDoorway: "through"` the shared column draws over both rooms, so an object on it is hidden. The validator errors with the tile column to avoid; drops are refused there too.
- **Shared wall needs the right width.** Only a west room one tile over a multiple of 5 (11, 16, 21) shares its last column with the east room; any other width gives a flat sloped door and a warning.
- **Glow outside the light.** Glows stop at their own room's edge and fade when the player walks behind the back wall; a big glow will not light a dark neighbour.
- **Fog over a clue.** Even at alpha 0.5 the wisps never fully hide anything, but they make small objects hard to spot on a phone. Keep fog rects off clue tiles, alpha 0.25 or less.
- **Effects past their budget are dropped silently**: 48 fog wisps, 80 glints, 32 glows, 150 atmosphere sprites per room. The validator warns for fog, shimmer and glows.
- **`dropShadows.alpha` above 0.6.** The schema accepts up to 1; the engine clamps at 0.6.
- **`joinFeatherPx`** on an outdoor room is stored and does nothing yet.
- **A dip or flicker during a reading task.** The brownout waits for conversations and minigames to close. Keep panel flicker out of rooms where the player reads screens or papers.
