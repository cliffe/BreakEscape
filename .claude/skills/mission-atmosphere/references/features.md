# Atmosphere features: key-by-key reference

Facts here come from `scripts/scenario-schema.json`, `scripts/validate_scenario.rb`, `scripts/validate_atmosphere.rb` and the engine under `public/break_escape/js`. When a fact and the code disagree, the code wins: read the file header named in each section. Paths below are relative to `public/break_escape/js` unless they start with `scripts/`, `tools/` or `test/`.

Test scenarios to try each feature in (open them, they are not missions):

| Feature | Test scenario |
|---|---|
| `atmosphere` block, every effect | `scenarios/test_atmosphere_fx` (rooms `vestry`, `window_office`, `crypt`, `yard_a`–`yard_c`) |
| Lantern, fog, shimmer, glow, variants | `scenarios/test_lighting_atmosphere` (`terrace`, `sea_steps`, `culvert`, `undercroft`) |
| Shared side wall, sloped doors, `sideWallDoorway` | `scenarios/test_side_wall_shared` (`ops_office`, `control_room`) |
| Side doors with gates | `scenarios/test_side_door_gate`, `test_side_door_gate_east_start` |
| Walking behind the back wall | `scenarios/test_behind_wall_fade` |
| Outdoor rooms, open joins | `scenarios/test_outdoor_open_rooms` |
| Scenario colour grade | `scenarios/test_color_grade` |
| Room tone and ambient beds | `scenarios/test_lodge_sound` |
| Wall-top materials | `scenarios/test_wall_tops` |
| Animated props | `scenarios/test_prop_animations` |

## 1. The `atmosphere` block (`systems/atmosphere/`)

**Where it goes.** Top level `"atmosphere": { ... }` sets mission defaults. A room's override goes inside its lighting block, `rooms.<id>.lighting.atmosphere`. A room-level `rooms.<id>.atmosphere` is ignored (validator warning).

**Inheritance** (`registry.js` `effectConfig`):
- Room `lighting.atmosphere: false` turns every effect off in that room. `true` keeps the top level as it is.
- Inside a room object: `false` turns that effect off, `true` turns it on with defaults, an object is merged over the top level's object. An effect the room does not name keeps the top level.
- A room can turn on an effect the top level does not have.
- Lighting `variants` cannot carry `atmosphere` (schema: `additionalProperties: false`), so the effects do not change with story state. `fogParallax` does follow the room's resolved fog, variants included.

**Off by default.** With no `atmosphere` key anywhere, no listener, texture or per-frame work exists. Effects update at 30 Hz from one accumulator; a room holds at most 150 atmosphere sprites across all effects (`SPRITE_CAP`), and extras are destroyed silently. Effects are built for every visible room (the entered room, its open-join partners and anything on screen) and destroyed when the room leaves view.

**Player levels** (Settings, Display; `ui/display-settings.js`, `atmosphereLevel` and `atmosphereOff`): `full`, `reduced`, `off`, plus per-effect switches. The player's choice always wins. `prefers-reduced-motion` caps the level at `reduced`. Reduced builds only the "cheap" effects: `dropShadows`, `vignette`, `roomGrade`. Off builds none. Fog and shimmer (lighting extras) freeze at Reduced and go at Off; prop flame animations run only at Full; the scenario `colorGrade` goes at Off.

**Frame-time governor** (`registry.js` `createGovernor`): records a baseline frame time with no effects, then drops the level (full to reduced, reduced to off) when the median frame time is more than 6 ms over baseline and over 22 ms. A player who sets the level again lifts the cap for 30 s.

| Key | Config, ranges, defaults | Notes |
|---|---|---|
| `dropShadows` | `true` or `{ alpha 0..0.6 (0.35), props, npcs, style, skip }` | Cheap. Soft ellipses under props, NPCs and the player. Skips wall-hung items, rugs and decals, small things on tables, seated and knocked-out characters, props flush with the back wall. A person's oval is centred on the bottom of their feet and, in a room with lights, leans up to 5 px sideways and 1 px up or down away from them, in every style; it stays off the back wall. `skip` lists texture key prefixes that get no shadow (curved desks, tables on legs, where the oval floats clear of the art). Items added after the room builds get none. Schema allows alpha up to 1; engine clamps to 0.6. 48 sprites a room. |
| `vignette` | `true` or `{ strength 0..0.6 (0.35), color "#05080c" }` | Cheap. One camera-fixed darkening; strength follows the player's current room. Needs lighting on (validator warns). |
| `ditherFalloff` | `true` or `{ steps 4..6 (5) }` | Light pools fade in a pixel dither. Read by `lighting.js`. Not cheap: Reduced gives smooth pools. |
| `fogParallax` | `true` or `{ layers 1..3 (2) }` | Extra fog layers inside the room's own fog rects, shifting up to 6 px against the camera. No fog block, no layers. Combined alpha capped at 0.25. |
| `dust` | `true` or `{ rects [[x,y,w,h]] (≤8), count 4..24 (12) }` | Faint motes under 6 px/s, twinkle ≤ 0.5 Hz, dimmed by the dark. Default area is the floor (inset one tile, two at the top). |
| `waterLap` | `{ edges, rects, channels, masks, tint }`, tiles | Animated water over water painted in the sheet. Loops `sea`, `shore`, `channel`, `font`. Door lanes are cut out automatically. Validator checks loops, masks, ellipse width, room bounds, door lanes. Full only. |
| `rain` | `true` or `{ intensity 0..1 (0.5), spray }` | Outdoor rooms only (an `outdoor` block with open sides). Spray sits on the room's `waterLap` edges. Never crosses into a neighbour. Full only. |
| `lightning` | `true` or `{ gapS [lo, hi] (14–40, lo ≥ 8), strength 0..0.2 (0.12) }` | One soft camera flash, rise 120 ms, fall 400 ms, no sound, at least 3 s between flashes. Runs only while the player is in or next to an outdoor room with it set. Full only. Test hook `window.__atmoLightning.force()`. |
| `windowRain` | `true` or `{ intensity 0..1 (0.5) }` | Drops and trickles on window sprites with pane data (`systems/atmosphere/window-panes.js`); up to 8 windows a room. Validator warns when no window has panes. Full only. |
| `roomGrade` | `{ saturation -0.8..0.3, contrast -0.3..0.3 }` | Cheap. A per-room grade on the camera, eased over 600 ms on room change; a room without one returns to the scenario `colorGrade`. |
| `probe` | `true` | Test marker only; validator warns outside `test_` scenarios. |

The wall attack map (picture `threat_map1`, `systems/atmosphere/attack-map.js`) needs no key: it animates wherever it hangs at Full, and is still at Reduced, Off, under reduced motion and in a room with `lighting.atmosphere: false`.

Unknown keys are allowed by the schema, ignored by the engine and warned about by the validator.

**`colorGrade`** (top level, `systems/color-grade.js`): `{ saturation, contrast }`, same ranges. Darkness and tint stay with lighting `ambient`. `?grade=off` or `localStorage breakEscapeGrade=off` turns it off.

## 2. Lighting extras (`systems/lighting.js` header; README "Atmosphere lighting")

All sit in a room's `lighting` block and can sit in a `variants` entry. `null` (or `[]` for `glow`) in a variant turns one off. Coordinates and rects are tiles from the room's top-left; rows 0–1 are the back wall.

- `playerLantern`: `true` or `{ color, radius 16..200, intensity 0..1.5, flicker }`. A warm pool that follows the player, in any mode. The phone torch does not show in a lantern room.
- `fog`: `{ color, alpha 0..0.5, speed 0..40 px/s, direction (deg, 0 east), rects (≤8), above }`. 48 wisps a room. Under the light map unless `above: true`.
- `shimmer`: `{ rects (required, ≤8), color, alpha 0..0.8 }`. 80 glints a room. Name only the water.
- `glow`: up to 32 entries of `{ x, y }`, `{ prefix }` or `{ id }` with `color`, `radius 4..160`, `intensity 0..1`, `effect breathe|pulse|fire`, `offsetX/Y`, `condition`. Above the light map, cut at the room edge, faded behind the back wall and under a character in front. A condition is checked every 250 ms and swells in over 0.4 s.
- `emitters`: per-room changes to object glows (screens, racks, lamps), keyed by object id or texture prefix, as a list of variants with conditions. Fields include `effect screen|blink|pulse|breathe|fire`, `flames` (0–12), `leds` (rack LEDs, 0–1), `above`, `hueKeep`, `floorTint`, `indicators`. Objects with `lockType: "ransomware_display"` glow red while `globalVars.ransomware_deployed` holds.
- `flicker`: `true` or `{ dips 1..3, dipMs [100..600, …], gapMs [2000..60000, …], depth 0.1..0.9 }`. One faulty panel. Clamped for photosensitivity.
- `lights`: extra point lights `{ x, y, color, radius, intensity, switched }`.
- `variants`: the room's lighting by game state; the first whose `condition` holds is merged over the block (emitters by key, the rest replaced). Re-checked as globals change and at load; applied at once with no strike.
- **Brownout**: the `lighting_dip` scenario action or ink tag `#lighting_dip[:level]` (or `lightingSystem.dip({ level, ms })`): one slow dip of the room lights; screens and racks hold. It waits for open conversations and minigames to close and is skipped under reduced motion. Not in the README.
- **NPC torch**: NPC `behavior.torch: true` or `{ condition, color, strength 0..3, length 0.25..2.5 }`. Shows only in a dim room.
- **Wall surfaces**: nothing to author. At Full the engine washes floor pools up the back wall's face instead of drawing a round pool edge on it (`faceWashes`); Reduced and Off keep the plain pools.
- **Contact and moving shadows**: the `dropShadows` effect above; character shadows follow while on screen and fade with the back-wall fade.

Settings, Display, "Room lighting": Full, Steady (as reduced motion), Off (no lighting system from the next load). `?lighting=off` and `?lighting=on` for captures. Lighting conditions use `&&` only: `||` is an error.

## 3. Side walls and the wall you can walk behind

**Shared side wall** (`utils/room-stacking.js`, `core/rooms.js`, validator `check_room_widths`): a room sheet is a multiple of 5 tiles wide, or one more (11, 16, 21). The extra column is shared with the room to the east: the east room owns it, the west room's art is drawn on top, and the east room's column-0 tiles under it are hidden. Draw that column the same in both sheets; check with `tools/eh_art/check_shared_columns.py`. The validator prints one INFO line per such pair; any other width is an error.

**Sloped side doors** (`systems/door-styles.js`, styles `sd2` and `sd2_grey`): a door style on an east/west doorway, taken from the east room's `doorStyle` (or a `doors[]` entry, or the scenario's). Validator `check_sloped_doors` warns, and the door draws flat, when the west room is not on a shared column, the two rooms put the door at different heights, the door is too close to the top, another sloped door on that wall is too near, or the painter room has no visible tile at the door cell.

**Sloped doorway look** (every scenario): the wall top runs unbroken over the sloped doorway and over anyone standing in it, shut or open, from the moment either room is loaded, with black between the slants while the door is open. Nothing fades while someone crosses, and a door restored open stands open. `"sideWallDoorway": "cut"` (top level) keeps the old look, the doorway cut out of the wall top. **`sideWallDoorway: "through"`** adds the crossing fade (the top and wedge ease see-through while someone crosses) and the shared-column rules: any authored object on the shared column draws behind the wall, so the validator errors (`shared_wall_item_errors`) naming the tile column to avoid (the west room's last column, the east room's column 0). Item drops refuse that column too (`systems/item-drop.js`).

**Behind the back wall** (`systems/behind-wall-fade.js`): a south room's top two rows overlap the bottom two rows of the room to its north, and the player can walk into that strip. While they stand there the south room's wall and the objects drawn in those rows fade to 50% (150 ms in, 200 ms back); doors, NPCs and the player never fade. This is the intended 3D effect; block interaction across rooms, not the walk. An outdoor room with its north side open has no back wall to fade.

**Wall tops** (`systems/wall-tops.js`): `wallTop` (top level or room) is a material `stone|brick|oak|plank|plaster|rock|iron` or `{ material, tint }`. Only the room's own sheet is painted. Not in the README.

## 4. Outdoor rooms (`systems/outdoor-rooms.js`; README "Outdoor Rooms")

`"outdoor": { "openSides": [...], "backdrop": "<texture key>", "joinFeatherPx": n }` on a room.
- Each open side loses its wall tiles (art, collision and sight blockers). A corner goes only when every side it belongs to is open. Invisible 8 px void guards stop the player where the wall stood; put scenery or a collision rectangle there too.
- Two rooms that open the facing sides, with one string connection each and no lock, form an open join: no door, the ground carries across, the neighbour loads before contact, event `outdoor_join_opened`. One-sided opens, array connections, locks and `doors[]` entries on a join are validator errors.
- `backdrop` covers the top two rows; it needs north open and no north connection, must be preloaded in `core/game.js`, and is 64 px tall, 320 px wide per 10 tiles.
- `joinFeatherPx` is stored (default 48) and not used yet.
- The neighbour is handshaken into `unlockedRooms` one room ahead, so "room reached" rules must use a position or an object instead.
- **The baked frame trap.** Removing wall tiles does not remove a pale indoor wall cap that was painted into the room's own floor sheet. The m10 yard fix (`tmp/handover/be0-m10-yard/PROOF_RECIPE.md` in the main checkout, with `before/` and `after/` renders) regenerated the sheet without the outer 12 px cap on the open sides and ran the scenery to the edge, leaving the cap only where a closed side meets a neighbour. Render the sheet with `scripts/render_room_preview.py <room type>` and look at every open edge before going live. Then walk into each edge with real input: the player must stop at the same lines as before.
- **Coming**: `outdoor.surround`, scenery beyond the room's edge with parallax, is on a branch and not in main; its contract is `tmp/handover/be0-surround/CONTRACT.md` in the main checkout.

## 5. Sound

- **Ambient bed per room**: `ambientSound` (an audio key) and `ambientVolume` (0–1) on a room.
- **Room tone** (`systems/office-room-tone.js`, table `data/room-tones.json`): top-level `"roomTone": true`. The player's room plays its own `ambientSound`, else its profile bed (by exact room type, or `roomToneTypes` mapping a bespoke type to `office|reception|it|quiet_office|meeting|kitchen|server`), else an adjacent room's authored loop (an open door first), else nothing. Beds crossfade; a typing loop plays while seated NPCs work; background spots (copier, distant phone) where the room allows; the bed ducks under a heard line, call or conversation. Emits `room_tone_started:<roomId>` once per room. Not in the README.
- **Music cues** (`music/scenario-music-events.js`; README "Music System"): `music.events[]` with `trigger`, `playlist`, `track`, `fade`, `condition` (JS over the event data and `globalVars`; `||` works here). Playlists in `music/music-config.js`: `noir`, `threat`, `spy-action`, `cutscene`, `vocals`, `end`, `victory`, `peacefolk`, `silence` and the `eh*` sets. An entry with `credits` or `closingCard` is the ending (README "Closing card and credits").
- **Music dips under speech** (`music/voice-duck.js`): on by default, -6 dB, 200 ms down, 600 ms up, 1.8 s hold. `"voiceDuck": false` inside `music` turns it off.

## 6. Art that changes with the story

There is no "art set" switch at run time. `systems/art-sets.js` only loads held-back room art, props and door styles for scenarios that name them; it decides what is downloaded, not what is shown. To change a room's look with an event, combine:
- `spriteVariants` on an object: `[{ condition, value }]`, first match wins, re-checked when a named global changes. The value is a texture key and must already be loaded (stock art, or art in a set the scenario selects).
- Lighting `variants` and conditional `glow` / `emitters` for the light.
- A conditional `chatBackground` list for the conversation view (`room-pov-background` skill).
- Room tone and music cues for the sound.
Change all four for one beat together, from one global, so a single state flip changes picture, light, conversation background and sound at once.

`propAnimations` (top level; `systems/prop-animations.js`): every sheet in the catalogue animates; `{ "fps": 1..8 }` per texture key, or `false`. Reduced motion holds frame 0; flames run only at Full. Not in the README.

## 7. Story pictures behind narrator lines (README_ink_best_practices.md)

In ink: `Background[path]:` shows a picture and clears the portrait; `Narrator[none]:` speaks over the picture alone; `Narrator[character_id]:` shows that character; `Background[room]:` returns to the conversation's own background; `Background[none]:` is a plain black frame. A `# chat_background:` tag at the top of an ink file sets one background for the file. For a one-off scene opened by an event, the mapping's `waitUntilIdle: true` keeps it from covering what the player has open. New pictures follow the 400x400 chat background pipeline (`tools/pixelate_background.py`). Any new or changed line goes through `npc-dialog-review` before voicing.

## 8. Motion, flashing and frame rate

- Nothing in lighting or atmosphere cycles faster than about 0.83 Hz, except the lightning flash (one, gap ≥ 8 s) and flicker dips (clamped). WCAG 2.3.1 is three flashes a second; stay far under it.
- Under `prefers-reduced-motion`: lantern and glows hold steady, fog freezes, glints stand still at half strength, the brownout is skipped, atmosphere capped at Reduced, prop animations hold frame 0.
- Frame rate: compare `game.loop.actualFps` in the same room and view, effects off then on. Headless runs can use `window.__test.throttleFps(20)` for physics but never judge frame cost or tune difficulty from AI-run timings.
