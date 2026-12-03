# L7l: the lodge's lighting pass (plan only)

Status: PLAN, **rev 2** (answers every finding in `reviews/L7L_LIGHTING_R1.md`; the table at the end of that file maps each finding to the change). Nothing here is applied. `scenarios/eh_lodge/scenario.json.erb` is untouched (a live run uses it and
another agent may write it). The pass lands as one commit that adds the top-level `lighting` block and eight room
`lighting` blocks (foyer and library take none) below, plus one data tidy (section 6). Method: the mission-room-lighting skill (lookup, mood,
modes, emitters, render, record). Inputs read: `EH_LODGE_PLAN.md` (§3 line 224, §10.1 the `stirs` mark, §14, §19
L7l row), `L6_R1.md` M1, `scripts/lighting_lookup.rb` on the lodge, `systems/lighting.js` (header, `EMITTERS`,
`dip()`), `docs/agents/LIGHTING_LOG.md`.

## 1. What the engine does that this plan relies on (checked in code)

- No top-level `lighting` key: `initLighting` sets no system, so every `lighting_dip` is a no-op today (L6 R1 M1).
  Adding the block is what makes the existing dips in the ERB work (they are already authored; section 5).
- `dip()` (`lighting.js:1256`): level clamped 0.2 to 1, `ms` clamped 800 to 4000, skipped under
  `prefers-reduced-motion`, waits for any open minigame or conversation, one pending dip at a time (a second call
  before the first plays replaces it; the replacing dip restarts at full light and sags again, so two dips close
  together show a one-off jump back up, inside the WCAG limit but worth one live look). It sags **ceiling panels, ambient and extra `lights`** in every room
  (`:1384-1395`); **emitters (screens, candles, glows) hold**. So a dip is only visible where the room's light comes
  from panels, ambient or `lights`.
- A room with people in it starts lit even in `motion`. NPCs walking in trip the sensor. Rooms load only when
  first opened (§3 "What is loaded"), so a motion room is judged when it first loads.
- A room `lights` entry is replaced wholesale by a matching `variants` entry; `emitters` merge by key.

## 2. Mood: an evening members' night

Scenario-level, one place, so every copied room block stays correct:

- `ambient` `#c2bcbc`: between m05's evening office (`#c6c4c8`) and m02's night shift (`#b8bfce`), and a touch
  warmer than both (lamps, brass, panelling; the 21:13 tide bell is an evening, not a night shift). Above the
  `#a8b0c0` muddy floor, so reading clues in lit rooms stays easy.
- `darkAmbient` `#151b2e`: a little lifted from the `#101424` default. The finale fights happen in a dark room
  (the undercroft) and the ring's tell must be readable; the lift costs nothing elsewhere.
- `defaultMode` `on`: the unmarked rooms are the public rooms.

## 3. Room by room (reuse first)

Lookup results and the decision per room. "Reuse" means the block is copied from the named mission as it stands,
except for the stated reason.

| Room (type) | People | Role | Mode and feel | Source |
|---|---|---|---|---|
| foyer (`room_reception`) | Gwen | start room, reading desk items | **on**, no block. The map's lamp and laptop glows are enough; m01's phone-blink emitter is skipped (the lodge phone is `lodge_phone`, `phone3`, and its ring is not a lighting beat) | m02 reception also unblocked |
| hall (`room_meeting`) | members, Menon | lecture, window | **on**, slightly dimmer (`ambient` `#b6b2b8`, a lecture evening) plus **the green sea-window glow**: an `above` + `floorTint` emitter on `lodge_tide_clock` (hue kept on the pale floor; first attempt) with a `lights` entry for the dip sag, both stepped down by `deduction_right` variants (§14) | new; m01's conference room was `motion`, a different role (no people) |
| bar (`room_ca20_cafe`) | Kwame, Oduya, Wrona | warm bar, fridge | **on**, warm. Copy ca20's open-cafe lights `(7,3)` and `(3,6)`, its `#d6d0c4` ambient (a lit bar, brighter than the rest), drop its AP emitters and alarm-point entry (no such objects here). Add a cool fridge glow with `above` and a small `floorTint` (`undercounter_fridge1` is on the lookup's "light-looking, not in EMITTERS" list, and the fridge is the lever; the bar is the brightest room, so a plain glow would fade to about a quarter under the map and not read). The harbour lamp (`m10_caged_lamp1`) matches `/lamp/` and glows warm by itself | ca20 cafe, role "open and busy" |
| terrace (`room_lw_kitchen`) | Wrona's pipe visits | outdoors at dusk, bench pickup | **motion**, cool `#a8b2c8` ambient (outside, not a kitchen; mode and ambient are new here), P2's single cool light (its only entry) copied as it stands (`(6.5,1.5)`, a window in the kitchen, here the last of the sky). No `startOn`: no NPC is placed here, so it would do nothing. Not dark: the bench pickup needs reading | lab_physical_pentest P2 |
| library (`room_break`) | Quayle, Hargreaves | reading room | **on**, no block (m01's break room: the same, people in it). The lamp glow is the feel | m01 break room |
| office (`room_office`) | Siobhan (`ded_l_secretary`, placed at (4.0,4.4), ERB 2083 to 2092, not hidden) | locked; the player breaks in | **motion** (plan §3: "motion-sensor office"). A room with a present NPC starts lit and stays lit while she is in it (lighting.js:746), so the dark break-in beat happens only once she has walked off (she has needs and `needsRooms`); `startOn` has no effect while she is there, so none is set. Accepted: lit while Siobhan is at her desk, dark and striking when she is away. The desk-lamp light is from demo_ops_passwords/recon (`(2.3,5.5)`, `#ffd9a0`, 70, 0.8). The `#8f96b0` ambient from that variant is not copied: the drawer note and the roll are read here, so the room takes the scenario ambient | demo_ops office (lamp), m01 main office (motion) |
| cloakroom (`room_archive_1x2gu`) | none | locked hatch, errand items, no evidence | **motion**, plain. Not lit elsewhere, no map lights beyond a lamp and a PC. No flicker (see the flicker budget) | new |
| vestry (`room_closet`) | none (private) | prints, reader panel, robing chest | **motion** with a **cold ambient** (`#a8b0c0`, the readability floor, luma about 175) and **one faulty tube** (plan §3), candles and the wall torches as `fire` emitters | new |
| sea steps (`room_closet`) | none | wet stair, opened only by the close | **motion**, `panels:false`: no tube strike, the room switches on instantly when entered. Off, it is not black: its `lights` pool still draws at 0.6 (lighting.js:1395), so the sea-blue stair pool is visible through the door before entry, which is wanted. Candles and a wall torch as `fire` emitters | new |
| undercroft (`room_closet`) | hidden hostiles at the close | the rite, the font, the tide gate | **on**, `panels:false`, a low ambient (`#4a526e`), lit by pools spread over the whole floor, candles, the three wall torches, the font and the player's lamp (see 3.3) | new |

### 3.1 Flicker budget

The skill allows one or two faulty rooms and says to avoid them where the player spends long. One: the **vestry**,
because the plan names a "cold flickering vestry" and the player spends only a short, tense stretch there (lift a
print, read the reader log, the robing chest). It uses a gentler custom flicker than the stock one (two dips of
120 to 180 ms, 4 to 9 s apart, to 60%: well inside the three-flashes-a-second cap). The cloakroom stays steady.

### 3.2 Hall window glow (§14)

`lodge_tide_clock` is on the west wall at tile `(3.2, 5.2)` "by the sea window" (plan §3). The west wall's door gap
(to the library) is rows 3 to 6 of the doors layer, so a pool at y 5.0 would read as door spill. The window pool goes
on the west wall below the gap, at `(1.2, 7.3)` (alternative `(1.2, 2.7)`; the tour decides). Two parts, both
green `#4fbf9a` (the colour the lodge's own `spriteStyle` glow uses for the manifestations):

- **First attempt: an `above` emitter with `floorTint` on `lodge_tide_clock`.** A green `lights` entry cannot colour
  a near-white lit floor (skill, known limits), but an `above` glow keeps its hue and `floorTint` tints the floor in
  front of the object, so the hue (the point of the beat) is carried by the emitter. Emitters hold in a dip.
- **A `lights` entry at the window**, kept so the glow sags with the room in a dip (the sea dimming with the lodge is
  the right read).

`variants` keyed on the server-mirrored `deduction_right` (declared at ERB line 4631) step both down: there are two
cultists, so the right-call count is 0, 1 or 2 (`>= 1`, `>= 2`; variants list the highest first, the first match
wins, and a missing `deduction_right` compares false so the base block applies). Emitters merge by key and `lights`
are replaced wholesale. It does not fade to black at 2: the sea does not leave, it loses interest.

The hall's ambient is set a little lower (`#b6b2b8`) so the tint shows. The render check decides; the fallback is in
section 7.

### 3.3 Undercroft: `on` with no panels, a low ambient and pools through the middle

R1 F1 showed the earlier `dark` design did not work: a `dark` room is never on, so `lights` draw at 0.6 of their
intensity (lighting.js:1395); every pool sat on the top wall (y 3.4 to 3.6) while the hostiles stand at y 4.6 to 8.4;
and a `dark` room does not sag its ambient in a dip. Of the hostiles, **only the Dreamer carries its own glow**
(`spriteStyle` `#4fbf9a`, ERB 2639, 2658, 2677, 2696); the doormen, the circle's figures and the backfire figures are
plain hooded sprites, so they must be lit by the room. The ring tell is drawn at `overlayDepth` above the light map
(`npc-area-attack.js:74`) and is readable however dark the room is.

Baseline: `"mode": "on"`, `"panels": false`, `"ambient": "#4a526e"` (luma about 82: dim, but the whole floor and the
south half carry some light; tune in the tour). With no panels the room is simply on (no strike), the ambient sags
fully in a dip, and `lights` draw at full intensity. Where the hostiles stand (ERB, `fb_sea_hold` is `true`):

| Who | Position | Lit by |
|---|---|---|
| doormen (patrol up towards (2.4,3.4) and (2.2,4.4)) | (2.0,6.2) and (1.6,7.8) (fb_sea_hold false: (4.6,4.6) and (3.6,6.0)) | south-west pool (2.4,7.0), hook pool, torch-left |
| circle figures | (5.2,4.2) and (5.6,2.4) | middle pool (4.6,5.4), font pool |
| backfire figures | (3.4,7.2) and (3.4,8.4) | south-west pool, middle pool edge |
| the Dreamer | (7.0,7.6) | south-east pool (6.8,7.2), its own glow, torch-right |

The light comes from, in order of strength:

1. **`lights`** (sag in a dip, so the finale dip is visible): a teal pool over the font `(6, 3.5)` (radius 110), a
   warm pool over the hook row `(1.8, 3.6)` (the stair foot, where the player arrives), a dimmer red-amber pool over
   the gate `(7.4, 3.4)`, and three new pools through the room: middle `(4.6, 5.4)`, south-west `(2.4, 7.0)` and
   south-east `(6.8, 7.2)`.
2. **Wall torches** (F2): `room_closet` places `torch-1` (about (4.9,1.5)), `torch-left` ((0.5,5.0), at the stair the
   player arrives by) and `torch-right` ((9.1,5.0)) in every closet room, and `EMITTERS` has no `torch` entry, so
   they are unlit props today. A `torch-` prefix `fire` emitter lights all three (hold in a dip).
3. **Candle emitters** (`spooky-candles`, `spooky-candles2`; map positions about (4.2,6.0), (5.9,3.5), (2.6,3.4);
   `fire`, hold). The candle at (5.9,3.5) sits on the font and (2.6,3.4) beside the hooks, so those spots already
   stack; the new pools are what lights the rest of the room.
4. The font and gate as emitters (hold), and the player's phone torch.

`variants` change it with the tiers: `doom_threshold_rite === true` drives the font and the Dreamer's pool stronger
and the room colder (the Dreamer stands); `deduction_solved === true` weakens the font and warms the candles (the
chant is thin; the circle has gaps). Because variants replace `lights` wholesale, each variant restates the full list.

Fallback if the tour still shows a hostile lost: lift the ambient (`#5a6482`-ish) or add a pool. Never lift the font
or candles to "fix" it, and do not go back to `motion` with panels: that would strike fluorescent tubes in a candlelit
rite hall (R1 F1.5).

## 4. The block, ready to paste

### 4.1 Top level (beside `startRoom`, before `rooms`)

```json
"lighting": {
  "enabled": true,
  "defaultMode": "on",
  "ambient": "#c2bcbc",
  "darkAmbient": "#151b2e"
},
```

### 4.2 Per room (each goes inside that room's object, beside `type`)

`lodge_foyer`, `lodge_library`: nothing (default `on`).

`lodge_hall`:

```json
"lighting": {
  "ambient": "#b6b2b8",
  "lights": [ { "x": 1.2, "y": 7.3, "color": "#4fbf9a", "radius": 120, "intensity": 0.75 } ],
  "emitters": {
    "lodge_tide_clock": [ { "color": "#4fbf9a", "radius": 70, "intensity": 0.6, "above": true, "floorTint": 0.3 } ]
  },
  "variants": [
    { "condition": "globalVars.deduction_right >= 2",
      "lights": [ { "x": 1.2, "y": 7.3, "color": "#4fbf9a", "radius": 70, "intensity": 0.25 } ],
      "emitters": { "lodge_tide_clock": [ { "color": "#4fbf9a", "radius": 44, "intensity": 0.25, "above": true, "floorTint": 0.12 } ] } },
    { "condition": "globalVars.deduction_right >= 1",
      "lights": [ { "x": 1.2, "y": 7.3, "color": "#4fbf9a", "radius": 95, "intensity": 0.5 } ],
      "emitters": { "lodge_tide_clock": [ { "color": "#4fbf9a", "radius": 56, "intensity": 0.42, "above": true, "floorTint": 0.2 } ] } }
  ]
}
```

`lodge_bar`:

```json
"lighting": {
  "ambient": "#d6d0c4",
  "lights": [
    { "x": 7, "y": 3, "color": "#ffe2b0", "radius": 110, "intensity": 0.45 },
    { "x": 3, "y": 6, "color": "#fff1d6", "radius": 100, "intensity": 0.4 }
  ],
  "emitters": {
    "undercounter_fridge": [ { "color": "#e0f0ff", "radius": 46, "intensity": 0.5, "above": true, "floorTint": 0.15 } ]
  }
}
```

`lodge_terrace`:

```json
"lighting": {
  "mode": "motion",
  "ambient": "#a8b2c8",
  "lights": [ { "x": 6.5, "y": 1.5, "color": "#d6e6ff", "radius": 100, "intensity": 0.85 } ]
}
```

`lodge_office`:

```json
"lighting": {
  "mode": "motion",
  "lights": [ { "x": 2.3, "y": 5.5, "color": "#ffd9a0", "radius": 70, "intensity": 0.8 } ]
}
```

`lodge_cloakroom`:

```json
"lighting": { "mode": "motion" }
```

`lodge_vestry`:

```json
"lighting": {
  "mode": "motion",
  "ambient": "#a8b0c0",
  "flicker": { "dips": 2, "dipMs": [120, 180], "gapMs": [4000, 9000], "depth": 0.4 },
  "emitters": {
    "spooky-candles": [ { "color": "#ffb066", "radius": 38, "intensity": 0.6, "effect": "fire", "flames": 4, "above": true, "floorTint": 0.1 } ],
    "torch-": [ { "color": "#ffb066", "radius": 40, "intensity": 0.5, "effect": "fire", "flames": 3 } ]
  }
}
```

(The `spooky-candles` key is a prefix, so it also catches `spooky-candles2`; `torch-` catches `torch-1`,
`torch-left` and `torch-right`. The `lodge_vestry_reader` entry of rev 1 is dropped: it only restated the stock
screen glow. If the tour shows the torch sprites already draw their own flame, keep the glow small.)

`lodge_sea_steps`:

```json
"lighting": {
  "mode": "motion",
  "panels": false,
  "ambient": "#7e8aa8",
  "darkAmbient": "#0c1424",
  "lights": [ { "x": 5, "y": 5, "color": "#6fa8c8", "radius": 90, "intensity": 0.45 } ],
  "emitters": {
    "spooky-candles": [ { "color": "#ffb066", "radius": 30, "intensity": 0.45, "effect": "fire", "flames": 3 } ],
    "torch-": [ { "color": "#ffb066", "radius": 36, "intensity": 0.4, "effect": "fire", "flames": 3 } ]
  }
}
```

`lodge_undercroft`:

```json
"lighting": {
  "mode": "on",
  "panels": false,
  "ambient": "#4a526e",
  "lights": [
    { "x": 6.0, "y": 3.5, "color": "#4fbf9a", "radius": 110, "intensity": 0.6 },
    { "x": 1.8, "y": 3.6, "color": "#ffb066", "radius": 80, "intensity": 0.4 },
    { "x": 7.4, "y": 3.4, "color": "#ff8a5c", "radius": 50, "intensity": 0.3 },
    { "x": 4.6, "y": 5.4, "color": "#ffc080", "radius": 100, "intensity": 0.4 },
    { "x": 2.4, "y": 7.0, "color": "#ffb066", "radius": 90, "intensity": 0.4 },
    { "x": 6.8, "y": 7.2, "color": "#4fbf9a", "radius": 100, "intensity": 0.35 }
  ],
  "emitters": {
    "spooky-candles": [ { "color": "#ffb066", "radius": 42, "intensity": 0.7, "effect": "fire", "flames": 5 } ],
    "torch-": [ { "color": "#ffb066", "radius": 56, "intensity": 0.6, "effect": "fire", "flames": 4 } ],
    "lodge_font": [ { "color": "#4fbf9a", "radius": 54, "intensity": 0.55, "effect": "breathe" } ],
    "lodge_tide_gate": [ { "color": "#ff6a4a", "radius": 28, "intensity": 0.5, "effect": "pulse" } ]
  },
  "variants": [
    { "condition": "globalVars.doom_threshold_rite === true && globalVars.deduction_solved !== true",
      "ambient": "#444e72",
      "lights": [
        { "x": 6.0, "y": 3.5, "color": "#5fe0b0", "radius": 140, "intensity": 0.85 },
        { "x": 1.8, "y": 3.6, "color": "#9ab8e0", "radius": 70, "intensity": 0.3 },
        { "x": 7.4, "y": 3.4, "color": "#ff8a5c", "radius": 50, "intensity": 0.35 },
        { "x": 4.6, "y": 5.4, "color": "#9ab8e0", "radius": 100, "intensity": 0.4 },
        { "x": 2.4, "y": 7.0, "color": "#9ab8e0", "radius": 90, "intensity": 0.35 },
        { "x": 6.8, "y": 7.2, "color": "#5fe0b0", "radius": 120, "intensity": 0.55 }
      ] },
    { "condition": "globalVars.deduction_solved === true",
      "ambient": "#4e5470",
      "lights": [
        { "x": 6.0, "y": 3.5, "color": "#4fbf9a", "radius": 80, "intensity": 0.3 },
        { "x": 1.8, "y": 3.6, "color": "#ffc080", "radius": 90, "intensity": 0.45 },
        { "x": 7.4, "y": 3.4, "color": "#ff8a5c", "radius": 50, "intensity": 0.3 },
        { "x": 4.6, "y": 5.4, "color": "#ffc080", "radius": 100, "intensity": 0.4 },
        { "x": 2.4, "y": 7.0, "color": "#ffc080", "radius": 90, "intensity": 0.4 },
        { "x": 6.8, "y": 7.2, "color": "#4fbf9a", "radius": 90, "intensity": 0.25 }
      ] }
  ]
}
```

All coordinates for the closet-type rooms (vestry, sea steps, undercroft) and the hall window are **provisional**:
the closet map is shared, the objects are placed by scenario positions (font `(6,3.5)`, hooks `(1.8,3.4)`, gate
`(7.4,3.4)` come from the ERB; the sea-steps pool, the three new undercroft pools and the hall window are guesses to
be fixed in the tour; the sea steps have no stair art in the map).
`spooky-candles` positions come from the map, which the lookup lists for all three closet rooms.

## 5. The dips: stirs, the finale, the stage beats

What "good" looks like, given section 1 (one slow dip, no flash, never under 800 ms, never below 20%):

| Moment | Authored today (ERB) | Look | Verdict |
|---|---|---|---|
| `stirs` mark (50) | top-level trigger, `lighting_dip` 0.6, 2500 ms (line 4875) | every lit room sags to 60% over about 0.6 s, holds, recovers: "the lodge breathes in". In the hall the green window light sags too. No flash. Must be visible in the room the player is in at the mark (any room: it is global) | Keep as authored. It lands with this block |
| Close, case solved | `onClose` dip 0.5, 3000 ms, `deduction_solved` (line 3984) | the lodge dims at the close and the player is told "below" | Keep |
| Gate closed (the ending) | `completionActions` dip 0.2, **6000 ms** (line 2763) | engine clamps `ms` to 4000: it plays a 4 s deep sag. In the undercroft the whole ambient and the `lights` pools sag (it is an `on` room), so the circle goes near black while the candles and torches hold: right for "the sea comes through" | Keep the level. **Tidy**: write `ms` 4000 so the data says what plays (section 6) |
| Dread ring wind-up | `t_lodge_dread_dip`, 0.5, 1500 ms, every wave (line 5906) | a short sag as the ring winds up (2 s wind-up, 7 s cooldown, so dips are at least 7 s apart: no flash concern) | Keep. It reads because the ambient and pools sag while the candles and torches hold |
| Staging dips | 0.6, 1200 ms, twice (lines 5856, 5888) | a quick sag as the circle then the favours' figures step out | Keep. They are deliberately shorter than the `stirs` breath |

Two things to confirm in the live look (not blockers): (a) a dip never plays while a conversation or minigame is
open, it waits (`dipFactor`), so the gate's confirm and the close debrief delay the sag, which is fine; (b) a
pending dip is replaced by a later one, so two dips fired in the same frame (the stage beat after a dread ring)
show one. Neither beats the 3 Hz cap.

## 6. One data tidy (optional, in the same commit)

`"lighting_dip", "level": 0.2, "ms": 6000` at ERB line 2763: set `"ms": 4000` (the engine's maximum). No behaviour
change; it stops the data promising 6 s. Re-read the line first (line numbers drift).

## 7. Render-and-review checklist (the skill's Step 5, for the lodge)

Setup (all JS commands with Node 22 on the PATH; keyless server on **3043** for this worktree, never 3001, the
skill's default):

1. `ruby scripts/validate_scenario.rb scenarios/eh_lodge/scenario.json.erb --skip-ink --no-graph` (the brief:
   always `--no-graph`): schema passes, no lighting warnings. Door alignment unchanged (no layout change).
2. `tools/playtest/lighting-tour.sh eh_lodge /data/tmp/scratch/ded-l7l/lodge-lighting --close-intro --restore-off --check`
   (the briefing is open at load, so `--close-intro`; `--restore-off` so the neighbours of a motion room are shot
   dark as the player finds them; `--check` shows the redraw ticking). **The script hardcodes the :3001 server**
   (`lighting-tour.sh:61,65`), which this worktree must not use (the brief: port 3043 only). Run a copy of the
   script with 3001 changed to 3043 in the scratch folder (do not edit the shared script), start the 3043 keyless
   server with `PLAYTEST_PORT=3043 tools/playtest/start-keyless-server.sh`, and let the L7l packet decide whether
   to make the port a variable in the tour as a separate commit.
3. Second tour with globals to see variants: `--globals deduction_right=1`, then `deduction_right=2`, then
   `doom_threshold_rite=true`, then `deduction_solved=true` (shoot hall for the first two, undercroft for the rest).
4. Look at every image (the skill: do not trust the script). Tick each:
   - **Lit rooms (foyer, hall, bar, library)**: look like the room, a little moodier, not grey; the bar is the
     warmest; the hall's window pool reads green on the floor/wall (else use the hall fallback below).
   - **Hall variants**: the green steps down visibly at 1 and at 2 right calls.
   - **Motion rooms (terrace, office, cloakroom, vestry, sea steps)**: `-a` shot dark but doorway findable, `-b`
     strike lit. Terrace bench readable when lit. Office lamp pool on the desk, the drawer and the PC legible.
   - **Vestry**: cold, candles flame under `above`, the wall torches glow, the reader panel glows (stock), the faulty tube dips are gentle
     (watch a few seconds live: dips under 3 a second, the panel pool only, not the whole room).
   - **Sea steps**: the pool shows through the door before entry, no tube strike on entry, the stair is readable by
     its pool, the door back to the terrace and the door to the undercroft are findable. Candles and the torch do not
     look like a second source out of place.
   - **Undercroft**: shoot with the player at `(1,3)` (`--player lodge_undercroft:1,3:right`), at the room centre
     and at the stair foot. The font, hooks, gate and doors are findable; the gate's red pulse reads; the doormen
     `(2.0,6.2)` and `(1.6,7.8)`, the figures `(5.2,4.2)` and `(5.6,2.4)`, the backfire figures `(3.4,7.2)` and
     `(3.4,8.4)` and the Dreamer `(7.0,7.6)` are each visible when revealed (show them with `--show-npc`); the three
     torches glow; the tier variants look different (rite:
     colder and brighter font; solved: weak font, warm candles).
   - **Neighbours**: the dark undercroft does not bleed over the lit vestry wall and vice versa; the lit hall does
     not wash the vestry's south wall (the known two-tile overlap fix applies).
   - **Nothing a puzzle needs is lost**: the vestry print lift, the reader log, the robing chest, the office
     drawer note, the bar fridge, the terrace bench.
5. Live dip check (the plan row's proof: "the `stirs` crossing seen live to dip the lights once"): start a game
   with `tools/playtest/session-start.sh`-style flow on 3043, then cross the mark (set `doom_level` past 50
   through the usual test path, or fire `window.lightingSystem.dip({level:0.6, ms:2500})` first to see the shape
   and the real mark second). Capture frames across about 3 s: the lit rooms sag and recover once, no flash, the
   emitters hold.
6. Finale: run the gate-closed dip (`dip({level:0.2, ms:4000})` in the undercroft) and the dread-ring dip
   (`{level:0.5, ms:1500}`): the circle nearly goes out while the candles hold; the ring's tell is still visible.
7. Reduced motion: with `prefers-reduced-motion`, confirm no flicker and no dips (a sag skipped), and that the
   dread ring still has its own visible tell so no dip is needed.
8. `?lighting=off`: the case, the doors and every puzzle still work (the plan: never make a puzzle need the
   lighting).

Fallbacks, in order, if a check fails:
- Undercroft too dark for the doormen, figures or Dreamer: lift the ambient or add or move a pool (3.3). Not `motion`.
- Hall tint too weak even with the emitter: raise `floorTint`, or move the window pool to `(1.2, 2.7)`.
- Vestry flicker annoying on a replay: set `"flicker": false` and keep the cold ambient.

## 8. Record (after the pass)

- Add the lodge's room modes and moods to `docs/agents/LIGHTING_LOG.md` and the `#c2bcbc` row to the mood table in
  `.claude/skills/mission-room-lighting/SKILL.md` (the lodge: "evening members' night", `#c2bcbc`).
- Note the lookup gap: `spooky-candles*` and `torch-*` (room_closet map) and `undercounter_fridge1` are not in `EMITTERS`. The
  lodge handles them with room emitters, so there is no engine edit. If another mission lights `room_closet`,
  promote the candles and torches to `EMITTERS` (a separate engine commit first, checking one other lit mission).
- Commit the config on its own; commit only the scenario paths (`git reset -q`, `git diff --cached --name-only`,
  then `git commit -- <paths>`). No spoken line changes (lighting touches no ink or audio).
- Re-point §10.1 of `EH_LODGE_PLAN.md`: the `stirs` dip is live once this lands, and L6 R1 M1 can be closed.

## 9. Owner-visible choices

1. Undercroft: `on` with `panels:false` and a low ambient, pools through the middle, wall torches (rev 2). It is not
   `dark`: R1 F1 showed `dark` left the doormen, figures and Dreamer unlit and sagged only the pools.
2. One flickering room only (the vestry). The cloakroom is a plain motion room.
3. The terrace is a motion room at dusk, not dark, so Wrona's bench pickup can be read.
4. The office is lit while Siobhan is at her desk (she is a present NPC); it strikes only when she is away.
5. The window glow ends at about 25% intensity after two right calls, not zero.

## 10. Results (applied 2026-12-03)

Applied as written in section 4 (top-level block plus eight room blocks); the gate dip already read `ms` 4000 in the ERB, so section 6 needed no edit. Validator: 0 errors, no lighting warnings. Lodge JS tests (`test/js/lodge-*`) pass. Rendered with the tour (copy pointed at the playtest port, game made with `swap-scenario-game.rb` because `eh_lodge` has no Mission row), every room dark and lit, plus the rite and solved undercroft variants and hall at `deduction_right=2`; every image was looked at. Coordinates were not changed from the plan.

| Room | Look |
|---|---|
| foyer, library | lit, default; unchanged feel |
| hall | lit, slightly dimmer; green tide-clock glow reads on the floor beside the clock; at two right calls it is weaker but still visible |
| bar | brightest, warm; fine |
| terrace | motion; dark shot is a cool wash from the door end, chairs and bin dim; lit shot readable |
| office | lit in the render (Siobhan is at her desk, as planned); lamp pools show |
| cloakroom | motion; dark with two warm desk-lamp pools, readable; lit fine |
| vestry | motion, cold; candles and torches glow warm; strike lit is readable; faulty tube dips are gentle |
| sea steps | motion, no strike; candles and torches hold the dark view, central pool visible |
| undercroft | on, low ambient; torches, candles, font and gate glow; rite variant is colder and brighter at the font; solved is warmer |

Dips: sampled live in the vestry, a 4000 ms level 0.2 dip sags to 0.2 in about 0.5 s, holds about 1 s, and recovers by about 3.5 s; candles and torches hold, objects and the player stay readable at the bottom. A game started in the vestry (the respawn checkpoint, 8.0, 2.5) shows the room already lit (the player is in it, so the sensor trips), so the checkpoint is not dark. The real `stirs`, close and wave dips were not driven through story play; only `dip()` was called.

Needs owner taste:
1. Terrace in the dark is quite dim; the bench pickup is barely visible until the strike (it is lit on entry).
2. Undercroft ambient `#4a526e` is dim but the room reads; the hostiles were not shown in the tour (no NPC ids passed), so the doormen, figures and Dreamer positions were not checked in the render.
3. Hall tint difference between 0, 1 and 2 right calls is subtle in a still; judge it live.
4. Not rendered: `?lighting=off`, reduced-motion.

Deviation: the undercroft rite variant is keyed on `globalVars.eh_lodge_tide >= 3 && globalVars.deduction_solved !== true`, not `doom_threshold_rite === true`. The lodge tide sim's checklist 18 test (`lodge-tide-sim.test.mjs`) fails any condition outside the allowed places that reads a `doom_threshold_` global without the close guard, and the guard would be false in the undercroft after the close. `eh_lodge_tide` is the scenario's own mirror of the tier (3 at the rite), set at the close. The render of the rite look was taken with `doom_threshold_rite=true` before this change; the condition swap itself was not re-rendered.
