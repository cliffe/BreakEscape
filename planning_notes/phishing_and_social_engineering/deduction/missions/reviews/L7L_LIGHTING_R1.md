# L7l lighting plan: review R1

Plan reviewed: `missions/L7L_LIGHTING_PLAN.md` at fd0dfe5bf. Method: brief and mission-room-lighting skill read; every
claim checked against `public/break_escape/js/systems/lighting.js`, `scripts/scenario-schema.json`,
`scripts/lighting_lookup.rb`, the closet/meeting/cafe maps and `scenarios/eh_lodge/scenario.json.erb`. Nothing was run
live and no file but this one was touched.

## Verdict: FIX FIRST (three items), then GO

The engine claims, the JSON and the ERB line references are sound. The finale lighting is not: as written, the
undercroft puts its light along the top wall, gives the player and doormen less light than the plan thinks, and ignores
three torches the map already places. Fix F1 to F3 before applying; F4 to F8 can be folded into the same edit.

## What checks out

- **JSON parses.** All 9 fenced blocks are valid JSON (the top-level block ends in a comma by design, for pasting).
- **Schema.** Every key used is in `scenario-schema.json`: scenario-level `enabled/defaultMode/ambient/darkAmbient`;
  room `mode/startOn/flicker{dips,dipMs,gapMs,depth}/ambient/darkAmbient/lights/emitters/variants`; emitter
  `color/radius/intensity/effect(fire|screen|pulse|breathe)/flames/above/floorTint/offsetY`. Variants allow
  `lights`/`emitters`/`mode`/`ambient`/`flicker` (they do not take `startOn`, and the plan does not put it there).
- **Flicker.** `resolveFlicker` (lighting.js:369) keeps dips 2, dipMs [120,180], gapMs [4000,9000]; `depth 0.4` becomes
  level 0.6 (clamp 0.1 to 0.9). Dip starts are at least 550 ms apart: under 2 a second, inside WCAG.
- **Dip.** `dip()` at :1256 clamps level to 0.2 to 1 and ms to 800 to 4000, returns false under reduced motion, waits for
  a minigame (plus 700 ms), and a second call replaces the pending one. Sag shape is quarter in, hold, half out, so the
  "0.6 s" sag for 2500 ms is right. Panels, ambient and `lights` sag (:1386 to :1395); emitters stamp with no dip factor
  and hold. ERB line numbers 2763, 3984, 4631, 4875, 5856, 5888, 5906 all match. Level 0.2 is the legal minimum; the
  6000 ms tidy to 4000 is right.
- **Variants.** `resolveRoomLighting` (:467) merges emitters by key and replaces `lights` wholesale, first match wins.
  The condition grammar (`conditional-text.js`) supports `>=`, `===`, `!==` and `&&` (no `||`; none used). A missing
  `deduction_right` compares false, so the hall block is the base. Variants re-resolve every 250 ms and apply with no
  strike (:809). `startOn:false` is honoured (:746, :1845) but only matters for a room that has a present NPC.
- **Emitters keyed on ids.** `lodge_font`, `lodge_tide_gate`, `lodge_vestry_reader` exist as object ids; a variant with
  `color`+`radius` makes an unknown object glow (:901), and an id entry on the stock `emergency-button` merges over it.
  `spooky-candles` prefix catches `spooky-candles2` (longest-prefix, :881). `undercounter_fridge` prefix matches
  `lodge_bar_fridge`'s sprite `undercounter_fridge1`. `m10_caged_lamp1` matches `/(lamp)/`, so the harbour lamp glows.
- **Ring tell.** `npc-area-attack.js:74` draws the ring at `overlayDepth`, above the light map, so the ring stays
  readable however dark the room is and under reduced motion (no dip). Good; that part of the finale is safe.
- **Reuse.** Bar (ca20 `ca20_cafe_open` variant: `#d6d0c4`, lights (7,3) and (3,6)), terrace (P2 light) and the
  office lamp (2.3,5.5) are copied exactly from the lookup. All rooms are 10x10 tiles (cloakroom 10x6), floor x 1 to 8,
  y 2 to 8, so every stated coordinate is inside its room.
- **Mood.** `#c2bcbc` sits between m05 (`#c6c4c8`) and m02/m07 to m10 (`#b8bfce`), a little warmer; the clock starts
  Fri 21:30, so "evening members' night" is fair. The lit rooms stay above the luma-175 floor (hall `#b6b2b8` 179,
  terrace `#a8b2c8` 177, foyer/library about 187). `darkAmbient #151b2e` is a mild lift and harmless.

## Findings

### F1 (major): the undercroft is under-lit for the finale, and the plan's numbers are optimistic

1. **`lights` are drawn at 0.6 of their intensity in a room that is not on** (lighting.js:1395,
   `intensity * (state.on ? 1 : 0.6)`). A `dark` room is never on, so the three pools are effectively 0.36 (font), 0.24
   (hooks) and 0.18 (gate), over an ambient of about 0.1. The plan's §3.3 reasons with the unscaled numbers.
2. **All three pools sit on the top wall row (y 3.4 to 3.6), and the hostiles do not.** Hook pool radius 80 px (2.5
   tiles) reaches y about 6; font pool radius 110 reaches y about 7, and the falloff is steep (`(1-t^2)^2.7`, about 0.46
   at half radius). Against the ERB positions:
   - default doormen (4.6,4.6) and (3.6,6.0): the first is inside the font pool's outer half; the second is outside
     both pools, so it is at ambient only (about 10 %);
   - `fb_sea_hold` doormen (2.0,6.2) and (1.6,7.8): about 2.6 and 4.2 tiles from the hook pool, outside it;
   - backfire figures (3.4,7.2), (3.4,8.4): outside every pool;
   - the Dreamer (7.0,7.6): 4.2 tiles (about 135 px) from the font, outside it except in the rite variant (radius 140,
     at the very edge). It does carry its own `#4fbf9a` `spriteStyle` glow.
3. **The plan says the hostiles carry their own glow; only the Dreamer does.** `spriteStyle.glow` is on lines 2639,
   2658, 2677, 2696 (the four Dreamer tiers) and nowhere on the doormen, figures or backfire figures. So the doormen
   and the circle are plain hooded sprites in the dark. The ring tell is safe (above), but "the doormen ... visible"
   (§7) is not supported by the config.
4. **A `dark` room does not sag its ambient in a dip** (`lv = state.level * dip`, level 0), so only the pools and
   nothing else dims. That still reads, but it is a weaker finale dip than an `on` room (whose whole ambient sags).
5. **The §3.3 fallback is wrong for this room.** `motion` with `ambient #6a7390` and the default panels would strike
   fluorescent tubes (a lit "ceiling" strike) in a candlelit rite hall, and the undercroft has no present NPC (all
   hostiles are `initiallyHidden`), so it would start dark and strike on entry. If a lifted fallback is wanted, use
   `"mode": "on", "panels": false, "ambient": "#5a6482"`-ish: with no panels the room reads on/off with no strike
   (`:1146`), the ambient sags fully in the dips, and the 0.6 factor goes away.

Fix: (a) before the tour, decide the undercroft's baseline now rather than leaving it as a fallback: I recommend
`mode: "on"`, `panels: false`, a low `ambient` (about `#4a526e`, tune in the tour) so the room is dim but the whole
floor and the south half carry some light, with the pools kept as accents; or, if `dark` is kept, double the pool
intensities and move or add pools towards the middle (e.g. (4.6,5.2) and (3.4,7.5)), and cover the south-east for the
Dreamer. (b) Correct the "hostiles carry their own glow" sentence. (c) Light the map torches (F2).

### F2 (major): the closet map's three wall torches are not in the plan

`room_closet.json` `items` layer places, in every closet room (vestry, sea steps, undercroft), `torch-1` at about
tile (4.9,1.5), `torch-left` at (0.5,5.0), `torch-right` at (9.1,5.0), plus three `spooky-candles` at about (4.2,6.0),
(5.9,3.5), (2.6,3.4). The lookup lists the candles as "light-looking, not in EMITTERS" but not the torches (it only
flags a few patterns), and `EMITTERS` has no `torch` entry, so they are unlit props in a dark room. They are the
natural way to light the side walls and the south half of the undercroft, and torch-left is at the stair the player
arrives by. Add `"torch-": [ { "color": "#ffb066", "radius": 56, "intensity": 0.6, "effect": "fire", "flames": 4 } ]`
(prefix key; `torch-1`, `torch-left`, `torch-right` all match) to the undercroft, and a smaller one in the vestry and
sea steps, or confirm in the tour that the sprites already draw their own flame and need only the glow. Note the
candle at (5.9,3.5) sits exactly on the font (6.0,3.5) and the candle at (2.6,3.4) beside the hooks, so the font and
hook "pools" and the candle glows stack in the same place; that is why more of the room needs light, not those spots.

### F3 (major): the §3 table and §3.3 text contradict the ERB

- **Office.** The table says "none by default (Siobhan's post is private)". `ded_l_secretary` is placed in the office at
  (4.0,4.4) (ERB 2083 to 2092), not hidden, so the office has a present NPC and, per lighting.js:746, a `motion`
  office **starts lit** and stays lit while she is in it (and the server's `hasPresentNpc` says so for door spill). The
  "dark until the player breaks in" beat only happens when she has walked off (she has needs and `needsRooms`). Either
  accept that (reword the row: motion room, lit while Siobhan is at her desk) or add `startOn:false` (it is
  documented as the override, :746) if the intent is a dark break-in. Decide in the plan, not in the tour.
- **Where the doormen stand.** §3.3 says the hook pool at (1.8,3.4) is "where the player arrives and the doormen stand".
  Doormen are at (4.6,4.6) and (3.6,6.0) (or (2.0,6.2) and (1.6,7.8) with `fb_sea_hold`), nowhere near y 3.4. §7 has
  the sea-hold coordinates, so the plan disagrees with itself. The hook pool is also written at y 3.4 in the text and
  3.6 in the JSON.
- **"Ten room blocks".** The header says the pass adds "ten room `lighting` blocks"; there are eight (foyer and library
  take none). Fix the count.

### F4 (minor): sea steps "no panels glow" is not what the block does

The table says "no panels glow: dark through the door, a cold sea-blue pool". The block sets no `panels:false`, so on
entry the closet's panel grid strikes like any motion room, at ambient `#7e8aa8` (luma about 136). If the intent is a
pool-only stair, add `"panels": false` (the room then switches on instantly, no strike). Also note that a motion room
with `lights` is not fully dark when off: the pool still draws at 0.6 (same line 1395), so the sea-blue pool is
visible through the door before entry (probably desirable; say so). Sea steps has `objects: []`, so nothing needs
reading there; the dark ambient `#0c1424` is fine as a pass-through. Its coordinates ((5,5), "the stair") are a guess,
as the plan admits; the closet map has no stair art.

### F5 (minor): vestry ambient is below the project's readability floor

`#9aa6c0` is luma about 165; the LIGHTING_LOG rule is about 175 (the skill's `#a8b0c0` is 175.5). The vestry is where
the reader log, the reader display and the robing chest are read, and its one faulty panel dips to 60 %. The log is a
minigame overlay (unaffected), but the display and chest text are world reads. Raise to about `#a8b0c0` (still cold),
or accept it and keep the tour check. The flicker itself is well within the limits and is one room, as budgeted.

### F6 (minor): hall window placement and hue

- The west wall of `room_meeting` has its door gap on rows 3 to 6 (doors layer); the window pool at (1.2,5.0) lands in
  the library doorway, so it will read as door spill, not a window. The tide clock is at (3.2,5.2), which is 2 tiles
  off the wall, so "on the same wall" is loose. Use y about 7.3 or 2.7 on the west wall, or put it on the north wall
  between the door cols, and let the tour decide.
- The plan acknowledges a green `lights` entry cannot colour a lit floor (skill, known limits). Since the hue is the
  point of the beat, I would make the `above` + `floorTint` emitter on `lodge_tide_clock` the first attempt, not the
  fallback. Emitters hold in a dip, so keep the `lights` entry too if the sag is wanted.
- The window lowers only on right calls, which is a good read; the step-down order (highest first) is correct.

### F7 (minor): bar fridge glow will barely show

The bar is the brightest room (`#d6d0c4`, above the engine default), so `glowLitFade` is 1 and an ordinary glow in a
lit room is faded to about 0.25 alpha under the map (:1415 area). "Reads cool" is unlikely without `"above": true`
(and a small `floorTint`). Add them; the fridge is a lever the player must find.

### F8 (minor): small text and process points

- Terrace row says P2's block is "copied as it stands"; P2 has only the `lights` entry, so mode, `startOn:false` and
  the cool ambient are new here (reasoned, fine). `startOn:false` is a no-op on the terrace (no NPCs listed) and can go.
- A second dip fired while one is active restarts at full light (new `activeDip`, factor jumps back to 1 and sags
  again). Dips here are at least 7 s apart except the staging pair and a stage dip landing on a `stirs` dip; the jump is
  a one-off and under the WCAG limit, but it can look like a flicker. Worth one live look (the plan's step 5 and 6
  already cover it).
- The `lodge_vestry_reader` emitter only restates the stock screen glow; drop it unless the tour wants to tune it.
- Lighting tour script is hardcoded to :3001; the plan's copy-to-3043 workaround is right per the brief.
- Candles in the sea steps (a wet stair open to the sea) are a story stretch; fine if they read as wall sconces.
- Section references (`§3 "What is loaded"`, `EH_LODGE_PLAN.md §14, §19`) were not re-verified; the lighting line the
  plan quotes (plan line 224, "warm hall and bar, motion-sensor office, cold flickering vestry, undercroft lit by ...")
  does exist.

## Mood against other missions

Consistent with the family: night missions (m02, m07 to m10) use `#b8bfce`, m05's evening is `#c6c4c8`, ca20's open bar
is `#d6d0c4`. The lodge's warmer `#c2bcbc` with a brighter bar and dimmer hall/vestry follows the log's rule of thumb
(busiest spaces near full, moodier side rooms). Motion in the cloakroom, office, terrace and the three closet rooms
matches how other missions treat empty or private rooms. No concern.

## Finale readability summary

- Ring tell: safe (overlay above the light map, no dependence on dips or reduced motion).
- Gate: safe enough: it has its own red pulse emitter and a pool; fix F1/F2 anyway.
- Doormen and circle: not safe as written (F1.2, F1.3); this is the item that must change.
- The gate-close dip (0.2 for 4 s) is legal and, in a dark room, drops the pools to near nothing while candles and
  torches hold: the intended read, provided the torches (F2) exist to hold.

## Checklist before applying

1. Decide the undercroft baseline (F1) and add torch emitters (F2).
2. Fix the table and text errors (F3, count, doormen positions, office NPC).
3. Apply F4 to F7 in the same edit; the rest are tour checks already in §7.
4. After applying, run the plan's §7 tour with `--close-intro --restore-off --check` and look at undercroft shots
   with the player at (1,3) and at the room centre, as well as the stair foot.

## Response to R1 (plan rev 2)

| Finding | Response | Where in the plan |
|---|---|---|
| F1 (undercroft under-lit) | Accepted. Undercroft is now `mode: on`, `panels: false`, ambient `#4a526e`; three pools added (middle (4.6,5.4), south-west (2.4,7.0), south-east (6.8,7.2)) so doormen, figures, backfire figures and the Dreamer are lit; variants restate all six pools. The "hostiles carry their own glow" sentence is corrected (only the Dreamer does). The `motion` fallback is removed and replaced by "lift ambient or add a pool". | 3.3, 4.2 undercroft, 7, 9 |
| F2 (torches) | Accepted. `torch-` prefix `fire` emitter added to the vestry, sea steps and undercroft (largest in the undercroft). The tour checks whether the sprites already draw a flame. The reader emitter was dropped (F8). | 3.3, 4.2, 7 |
| F3 (table and text) | Accepted. Office row now says Siobhan is placed there, the room is lit while she is in it, and no `startOn` is set. Real doormen positions given (fb_sea_hold is true: (2.0,6.2), (1.6,7.8); the false-case posts noted). Hook pool y unified at 3.6. Header says eight room blocks. | header, 3 table, 3.3 |
| F4 (sea steps panels) | Accepted. `panels: false` added; the pool is visible through the door before entry and that is noted as wanted. | 3 table, 4.2, 7 |
| F5 (vestry ambient) | Accepted. Raised to `#a8b0c0`. | 3 table, 4.2 |
| F6 (hall window) | Accepted. First attempt is an `above` + `floorTint` emitter on `lodge_tide_clock` (stepped down by variants), with the `lights` entry kept for the sag; the pool moved to (1.2,7.3) clear of the door gap (alternative (1.2,2.7)). | 3.2, 4.2 hall, 7 |
| F7 (bar fridge) | Accepted. `above: true` and `floorTint: 0.15` added. | 3 table, 4.2 bar |
| F8 (small points) | Terrace `startOn` dropped and wording corrected (P2 has only the `lights` entry; mode and ambient are new). `lodge_vestry_reader` emitter dropped. The dip restart behaviour (a second dip restarts at full light) is noted with a live look in the tour. Port workaround and candle wording kept as they were. | 1, 3 table, 4.2, 7 |

Every fenced JSON block in rev 2 was re-parsed (9 blocks, all valid).
