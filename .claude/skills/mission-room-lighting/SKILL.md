---
name: mission-room-lighting
description: Light a Break Escape mission's rooms with the room lighting system (systems/lighting.js) — which rooms start lit, which are dark until someone walks in (motion sensor), which have a faulty flickering fluorescent, the mission's mood (night shift, day office), extra light sources — then render every room dark and lit and review the screenshots. Starts by looking up whether each room type has already been lit in another mission and reuses that config. Trigger when the user asks to "light this mission", "add lighting", "make the rooms dark", "add motion-sensor lights", "add flicker", "make the server room glow", "the lighting looks wrong", or names a mission and asks about its lights, darkness or atmosphere.
---

# Room lighting

The lighting system is opt-in per scenario. Each room gets an ambient level (dark → lit) on a light map, plus light from ceiling panels, glowing objects (screens, lamps, racks, exit signs, monitors), light spilling through open doors, and the player's phone torch in a dark room. How it works and why: `docs/agents/LIGHTING_LOG.md`. The config reference is the comment at the top of `public/break_escape/js/systems/lighting.js` and the `lighting` entries in `scripts/scenario-schema.json`.

Room config is per scenario room, but the reusable unit is the room **type** (the Tiled map, e.g. `room_hospital_servers`). Size, panel grid, objects and tile coordinates are the same in every mission that uses it. So a lighting block written for one mission usually drops straight into another. Always look first.

## Step 1 — look up what's been lit before

```bash
ruby scripts/lighting_lookup.rb scenarios/<mission>/scenario.json.erb
```

For every room it prints:

- the room type and whether people stand in it (`[people]`);
- the room's own lighting block, if any;
- every other scenario that lights the same room type, and with what;
- the light sources the map places, and objects that look like lights but don't match `EMITTERS`.

`ruby scripts/lighting_lookup.rb <room_type>` looks up one type; `--all` lists every lit room type.

**Reuse rule.** Where another mission lit the same room type in the same role, copy its block as it stands. That includes `lights` tile coordinates, which only make sense for that map. Change it only for a reason you can state, such as a different role (a server room used as a store), people now in it, or a deliberate story beat. Mood (night or day) belongs in the scenario-level `ambient`, not in each room. Then a copied room block stays correct.

## Step 2 — settle the mood

Read the scenario brief and opening (time of day, setting). Pick the scenario-level block:

```json
"lighting": { "enabled": true, "defaultMode": "on", "ambient": "#b8bfce" }
```

| Mood                | `ambient`                       | Used in |
| ------------------- | ------------------------------- | ------- |
| Day office, default | omit (engine default `#c4cad8`) | —       |
| Night shift         | `#b8bfce`                       | m02     |
| Evening office      | `#c6c4c8`                       | m05     |

Keep lit rooms readable: below about `#a8b0c0`, the art starts to look muddy. `darkAmbient` defaults to `#101424`; `#0a0f1c` suits server rooms, where the LEDs carry the room.

## Step 3 — choose each room's mode

Rooms with people in them start lit automatically, even in `motion` mode. Phone contacts and `initiallyHidden` cutscene characters don't count as people. NPCs walking in also trip the motion sensor.

- **`on`** (the default; no block needed): anywhere people work, and anywhere the player reads small clues on arrival.
- **`motion`**: empty corridors, stores, plant and server rooms, staff rooms at night, and offices the player breaks into. These play best: dark through the door, then the tubes strike as you walk in.
- **`dark`**: never switches on. Only use it with a reason the player understands (power cut, broken lights), and never for a room whose puzzle needs reading fine detail. The torch is small.
- **`flicker: true`**: one faulty panel. Use it in one or two rooms per mission, for atmosphere (a neglected store, a back corridor). Avoid it in rooms the player spends long in.
- **`offAfter`** (seconds): only when relighting on return is part of the feel. It replays the strike every time.
- **`lights`**: extra light in tile coordinates within the room, e.g. a window or a lamp the map lacks. `{ "x": 5, "y": 4, "color": "#ffd9a0", "radius": 80, "intensity": 0.8 }`.
- **`variants`**: the room's lighting by game state, for a mission whose time of day or power changes (m03: an afternoon visit, then the same building at night). Each variant is a partial room block with a `condition` (globalVars syntax); the first that holds is merged over the block (`emitters` merge by key, everything else replaces). It is checked at load and as globals change, so a reload keeps it. A change applies at once with no strike, so key it on a global set behind a scene's fade (m03 uses `clone_call_done`, set when the night scene closes, not `mission_phase`, which flips mid-afternoon). Example: `"variants": [ { "condition": "globalVars.clone_call_done === true", "mode": "dark" } ]`.
- **NPC torch** (on the NPC, not the room): `"behavior": { "torch": { "condition": "globalVars.night === true" } }` (or `true`). The NPC carries a beam the way they face, shown only when their room is dim (it scales with the room's current ambient, so it's invisible in a lit office). For guards on night patrol.

## Step 4 — light sources the engine doesn't know

**A mission's own art first goes through the room's `emitters`, not `EMITTERS`.** An entry keyed on the object id or a texture-key prefix (`"qdc_rack_black": { "color": "#6dffb0", "radius": 40, "intensity": 0.45, "effect": "blink", "leds": 0.6 }`) gives it a glow, and `leds` (density 0–1) scatters rack-style blinking status LEDs over its face like the stock racks. A variant can set `"leds": 0` (power cut) or `ledColor`.

**Fire**: `"effect": "fire"` on an emitter gives an irregular warm flicker that leans towards yellow, plus small flame tongues rising across the glow's width (`"flames"`: how many, default 6, 0 none). It is flash-safe (one slow swell under 1 Hz, a quicker wobble under a 10% change, each tongue at most about 1.5 a second) and holds still under `prefers-reduced-motion`. Pair it with `above` and a small `floorTint` in a lit room (m04's vented bank B).

**`above` glows keep their hue in a lit room.** The glow's colour is multiplied into the light map under it before the additive bloom, so a red indicator on pale art reads red, not pink-white. Only saturated colours change much. Set `"hueKeep": false` on a variant to get the old plain additive look.

If the lookup lists a "light-looking" object that really gives off light, add it to `EMITTERS` in `systems/lighting.js`. Match on texture key: screens are cool blue, lamps warm, racks green with `leds`, alarms red `pulse`. This changes every lit mission, so log it and check one other lit mission still looks right. Leave false positives (magazine racks, cylinder racks) alone.

**Atmosphere keys (opt-in, for spooky or outdoor moods).** For weather, dust, shadows, vignette, room grades, sound beds and which effects suit which mission, use the `mission-atmosphere` skill after this one. `playerLantern`, `fog`, `shimmer` and `glow` in a room's `lighting` block (or a variant). Off unless named, so an old room never changes. Limits: fog `alpha` 0 to 0.5 (a ceiling for about three overlapping wisps; keep clues out of anything thicker than 0.25), at most 8 rects per key and 48 wisps or 80 glints a room; shimmer needs `rects` and should name only water; `glow` is at most 32 entries, radius 4 to 160 px, `{ x, y }` in tiles (the top two rows are the back wall) or `{ prefix }` or `{ id }` to follow objects; lantern radius 16 to 200 px. Glows are cut at the room's edge, fade with the back wall and under a character in front of the object they follow, so put them where that is wanted (a glow on a south room's back wall dims when the player walks behind it). Flash safety is built in: the continuous effects stay under 0.83 Hz, a conditional glow is rechecked every 250 ms so it can change at most twice a second (under the three a second limit), and reduced motion holds the lantern and glows steady, freezes fog and stills glints. The validator estimates wisps and glints per room against the 48 and 80 budgets (the engine drops the rest silently) and warns when a glow `prefix` may match nothing (it matches an object's `sprite`, else its `type`). Reference: the `lighting.js` header and `test_lighting_atmosphere` (shoot it dark and lit, and with `atmosphere_off`).

**Room effects: window light, screen light, steam, cold breath.** Four opt-in `atmosphere` keys, set at the top level or in a room's `lighting.atmosphere` (a room object merges over the top level). Each follows the player's Atmosphere setting. Window and screen light are cheap: they stay at Reduced (clouds held still) and go at Off. Steam and cold breath go at Reduced, at Off and under reduced motion. Demo: `scenarios/test_room_effects`.

- `windowLight`: soft daylight patches on the floor below back-wall windows (any sprite with "window" in its name, bottom within 80 px of the room top), striped under blinds, dimmed now and then by a passing cloud. Use it in day rooms with windows. Example: `"windowLight": { "strength": 0.45, "blinds": true }`; for a mission with a night switch, at the top level `"windowLight": { "night": "globalVars.night === true" }`; for windows painted into the wall art, `"windows": [[3, 2]]` (tile x, width). Skip it at night (`night: true`), in windowless rooms (the validator warns) and in rooms lit so bright the patch cannot show. Needs the lighting system.
- `screenLight`: in a dim room, a lit screen tints the face of anyone near it who faces it or stands in front of it. Use it for night offices, server rooms and control rooms. Example: `"screenLight": { "reach": 2 }`. It does nothing in a lit room (ambient luma 0.6 and up), so don't add it to day offices. Screens are the lighting system's own screen emitters, so a variant that sets a screen's `intensity` to 0 switches its tint off. Needs the lighting system.
- `steam`: a few soft puffs above kettles, coffee machines, urns and hot water boilers (found by texture name), or at tile positions for pipes and vents. Use it in kitchens, staff rooms and plant rooms. Example: `"steam": true`, or `"steam": { "at": [[4, 2.5]], "when": "globalVars.boiler_on === true" }`. A hidden prop, or one whose emitter a variant sets to intensity 0, stops steaming. Skip it near clue text or a tap target that sits right above the prop, and in rooms where nothing is hot (the validator warns when no steaming prop is placed and no `at` is set). At most four sources a room.
- `coldBreath`: people and the player breathe out a faint puff every few seconds, each on their own clock, from the side they face. Use it for cold stores, unheated lobbies, outdoor winter yards and freezer rooms. Example: `"coldBreath": { "every": 5 }`. Skip it in heated rooms, and in rooms with a crowd of six or more NPCs: the room shares a pool of six puffs, so most breaths would be skipped.

Steam and breath are drawn under the light map, so a dark room dims them, and they are plain images that never catch a tap. None of the four needs new art.

## Step 5 — validate and render

```bash
ruby scripts/validate_scenario.rb scenarios/<mission>/scenario.json.erb --skip-ink --no-graph
tools/playtest/lighting-tour.sh <mission> <scratch>/<mission>-lighting
```

The tour makes a fresh game on the keyless :3001 server and unlocks every room in that game. It writes `<room>-a.png` for every room, plus `<room>-b.png` with the lights on for rooms that start dark. It moves the camera from the console, so it's a visual check, not a playtest. Pass room ids after the out dir to shoot only those.

Optional flags (the default behaviour is unchanged without them):

- `--close-intro`: close an opening briefing and the tutorial prompt first. While either is open the scene is paused and the light map stops drawing, so every shot shows the briefing (m03 needs this).
- `--globals k=v[,k=v]`: set scenario globals before shooting, for rooms with `variants` or conditional emitters. A night tour of m03: `--globals clone_call_done=true,mission_phase=act2_infiltration`.
- `--show-npc id[,id]`: make hidden NPCs visible (night-only characters).
- `--restore-off`: switch a motion room back off after its lit `-b` shot, so later shots of its neighbours show it dark, as the player would find it.
- `--check`: print each room's mode, active variant, lit ambient and how recently the light map redrew. A redraw that never advances means the scene is paused and the shots are wrong.
- `--player room:tx,ty:facing` (existing): torch and glows over the player.

**Look at every image yourself.** Check:

- **Dark rooms:** the glows read as screens, lamps and LEDs, the doorways are findable, and nothing the player must find is lost in the dark.
- **Lit rooms:** they look like the room, a little moodier, not grey.
- **Faulty-flicker rooms:** they aren't where the main puzzle happens.
- **Neighbours:** a lit room next to a dark one doesn't bleed far through the wall.

To see the strike or the torch, drive a session yourself (`tools/playtest/session-start.sh`, then `enter` a motion room). Take screenshots in quick succession, or call `window.lightingSystem.switchOff('<room>')` then `switchOn('<room>')`.

## Step 6 — record

- Add the mission's room modes and anything new (emitters, a new mood colour) to `docs/agents/LIGHTING_LOG.md`, and the mood to the table above.
- Lighting doesn't touch ink or audio, so no spoken lines change.
- Commit the mission's config on its own. Commit engine edits (`EMITTERS`) separately, first.

## Rules that aren't negotiable

- **Flash safety.** Strikes and flicker are capped at three flashes a second (WCAG 2.3.1) and turn off under `prefers-reduced-motion`. Don't add effects that flash a large area faster, and don't make the faulty dip deeper than `DIP_LEVEL`.
- **Overlays stay above the light map.** Any new marker drawn in the world that must stay readable in the dark (icons, bars, labels) sets its depth through `overlayDepth()` from `utils/constants.js`.
- **WebGL only.** Lighting turns itself off on the Canvas renderer, and players can turn it off with `?lighting=off`. Never make a puzzle need the lighting.

- **A lit prop that changes face needs a base `sprite`.** An object with `spriteVariants` and no `sprite` returns to the map item's picture when it is matched to one, and to its `type` texture when it is placed without a map item (`rooms.js`), so give a lit prop a base `sprite` unless it takes a map slot. Before November 2026 a matched object fell back to its `type` too, which turned m07's video wall and m08's disposition screen into a generic `smartscreen` mid-scene (2026-10-14). A light can't make a prop look lit if the art doesn't: draw the lit face too.

## Known limits

- Light crosses side walls into the next room.
- Glows and LEDs draw over an NPC standing in front of them.
- Emitters match on texture key only, so an object with a scenario `sprite` override is matched on the override.
- A room `light` (and an ADD glow without `above`) can't colour a near-white lit floor; use an emitter with `above` (its hue is kept) or `floorTint`. Lifted 2026-10-16: red `above` glows no longer wash pink in lit rooms, and a mission's own rack art can have blinking LEDs (`leds`).
