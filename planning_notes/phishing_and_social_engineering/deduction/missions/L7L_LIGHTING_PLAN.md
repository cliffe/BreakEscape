# L7l: the lodge's lighting pass (plan only)

Status: PLAN. Nothing here is applied. `scenarios/eh_lodge/scenario.json.erb` is untouched (a live run uses it and
another agent may write it). The pass lands as one commit that adds the top-level `lighting` block and ten room
`lighting` blocks below, plus one data tidy (section 6). Method: the mission-room-lighting skill (lookup, mood,
modes, emitters, render, record). Inputs read: `EH_LODGE_PLAN.md` (§3 line 224, §10.1 the `stirs` mark, §14, §19
L7l row), `L6_R1.md` M1, `scripts/lighting_lookup.rb` on the lodge, `systems/lighting.js` (header, `EMITTERS`,
`dip()`), `docs/agents/LIGHTING_LOG.md`.

## 1. What the engine does that this plan relies on (checked in code)

- No top-level `lighting` key: `initLighting` sets no system, so every `lighting_dip` is a no-op today (L6 R1 M1).
  Adding the block is what makes the existing dips in the ERB work (they are already authored; section 5).
- `dip()` (`lighting.js:1256`): level clamped 0.2 to 1, `ms` clamped 800 to 4000, skipped under
  `prefers-reduced-motion`, waits for any open minigame or conversation, one pending dip at a time (a second call
  before the first plays replaces it). It sags **ceiling panels, ambient and extra `lights`** in every room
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
| hall (`room_meeting`) | members, Menon | lecture, window | **on**, slightly dimmer (`ambient` `#b6b2b8`, a lecture evening) plus **the green sea-window glow** as a `lights` entry with `deduction_right` variants (§14) | new; m01's conference room was `motion`, a different role (no people) |
| bar (`room_ca20_cafe`) | Kwame, Oduya, Wrona | warm bar, fridge | **on**, warm. Copy ca20's open-cafe lights `(7,3)` and `(3,6)`, its `#d6d0c4` ambient (a lit bar, brighter than the rest), drop its AP emitters and alarm-point entry (no such objects here). Add a cool fridge glow (`undercounter_fridge1` is on the lookup's "light-looking, not in EMITTERS" list, and the fridge is the lever, so it should read). The harbour lamp (`m10_caged_lamp1`) matches `/lamp/` and glows warm by itself | ca20 cafe, role "open and busy" |
| terrace (`room_lw_kitchen`) | Wrona's pipe visits | outdoors at dusk, bench pickup | **motion**, `startOn` false, cool `#a8b2c8` ambient (outside, not a kitchen), P2's single cool light copied as it stands (`(6.5,1.5)`, a window in the kitchen, here the last of the sky). Not dark: the bench pickup needs reading | lab_physical_pentest P2 |
| library (`room_break`) | Quayle, Hargreaves | reading room | **on**, no block (m01's break room: the same, people in it). The lamp glow is the feel | m01 break room |
| office (`room_office`) | none by default (Siobhan's post is private) | locked; the player breaks in | **motion** (plan §3: "motion-sensor office"), with the desk-lamp light from demo_ops_passwords/recon (`(2.3,5.5)`, `#ffd9a0`, 70, 0.8). The `#8f96b0` ambient from that variant is not copied: the drawer note and the roll are read here, so the room takes the scenario ambient | demo_ops office (lamp), m01 main office (motion) |
| cloakroom (`room_archive_1x2gu`) | none | locked hatch, errand items, no evidence | **motion**, plain. Not lit elsewhere, no map lights beyond a lamp and a PC. No flicker (see the flicker budget) | new |
| vestry (`room_closet`) | none (private) | prints, reader panel, robing chest | **motion** with a **cold ambient** and **one faulty tube** (plan §3), candles as `fire` emitters | new |
| sea steps (`room_closet`) | none | wet stair, opened only by the close | **motion**, no panels glow: dark through the door, a cold sea-blue pool on the stair | new |
| undercroft (`room_closet`) | hidden hostiles at the close | the rite, the font, the tide gate | **dark** by design (see 3.3), lit by candles, the font and the player's lamp | new |

### 3.1 Flicker budget

The skill allows one or two faulty rooms and says to avoid them where the player spends long. One: the **vestry**,
because the plan names a "cold flickering vestry" and the player spends only a short, tense stretch there (lift a
print, read the reader log, the robing chest). It uses a gentler custom flicker than the stock one (two dips of
120 to 180 ms, 4 to 9 s apart, to 60%: well inside the three-flashes-a-second cap). The cloakroom stays steady.

### 3.2 Hall window glow (§14)

`lodge_tide_clock` is on the west wall at tile `(3.2, 5.2)` "by the sea window" (plan §3), so the window light sits
on the same wall, about `(1.2, 5.0)`. It is a `lights` entry (sags in a dip: the sea dimming with the room is the
right read), green `#4fbf9a` (the colour the lodge's own `spriteStyle` glow uses for the manifestations), and
`variants` keyed on the server-mirrored `deduction_right` (declared at ERB line 4631) step it down: there are two
cultists, so the right-call count is 0, 1 or 2 (the plan's `>= 1`, `>= 2`). Variants list the highest first (the
first match wins). It does not fade a window to black at 2: the sea does not leave, it loses interest.

A green `lights` entry cannot strongly colour a near-white lit floor (skill, known limits), so the hall's ambient
is set a little lower (`#b6b2b8`) and the light is generous (radius 120). The render check decides; the fallback
is in section 7.

### 3.3 Undercroft: why dark, and how it stays playable

The plan: "undercroft lit by the rite and the player's lamp". `dark` is allowed with a reason the player
understands (a rite held by candlelight) and when no puzzle needs fine reading. The gate is a pushbutton
(`lodge_tide_gate`, `emergency-button`, red glow built in) and the font; the circle's hostiles carry their own
`#4fbf9a` glow and a telegraphed ring. The light comes from, in order of strength:

1. **`lights`** (these sag in a dip, so the finale dip is visible): a teal pool over the font `(6, 3.5)`
   (radius 110), a warm pool over the hook row `(1.8, 3.4)` (the stair foot, where the player arrives and the
   doormen stand), a dimmer red-amber pool over the gate `(7.4, 3.4)`.
2. **Candle emitters** (`spooky-candles`, `spooky-candles2` from the map, `fire`, hold in a dip).
3. The font and gate as emitters (hold).
4. The player's phone torch.

`variants` change it with the tiers: `doom_threshold_rite === true` drives the font light stronger and the room
colder (the Dreamer stands); `deduction_solved === true` weakens the font and warms the candles (the chant is
thin; the circle has gaps). Because variants replace `lights` wholesale, each variant restates the full list.

Fallback if the render shows the doormen or gate lost in the dark: `"mode": "motion"` with `ambient` `#6a7390`
on the undercroft (a ritual hall that is simply dim, still moody). Never lift the font or candles to "fix" it.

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
  "lights": [ { "x": 1.2, "y": 5.0, "color": "#4fbf9a", "radius": 120, "intensity": 0.75 } ],
  "variants": [
    { "condition": "globalVars.deduction_right >= 2",
      "lights": [ { "x": 1.2, "y": 5.0, "color": "#4fbf9a", "radius": 70, "intensity": 0.25 } ] },
    { "condition": "globalVars.deduction_right >= 1",
      "lights": [ { "x": 1.2, "y": 5.0, "color": "#4fbf9a", "radius": 95, "intensity": 0.5 } ] }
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
    "undercounter_fridge": [ { "color": "#e0f0ff", "radius": 46, "intensity": 0.5 } ]
  }
}
```

`lodge_terrace`:

```json
"lighting": {
  "mode": "motion",
  "startOn": false,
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
  "ambient": "#9aa6c0",
  "flicker": { "dips": 2, "dipMs": [120, 180], "gapMs": [4000, 9000], "depth": 0.4 },
  "emitters": {
    "spooky-candles": [ { "color": "#ffb066", "radius": 38, "intensity": 0.6, "effect": "fire", "flames": 4, "above": true, "floorTint": 0.1 } ],
    "lodge_vestry_reader": [ { "color": "#9fd4ff", "radius": 44, "intensity": 0.65, "offsetY": 6, "effect": "screen" } ]
  }
}
```

(The `spooky-candles` key is a prefix, so it also catches `spooky-candles2`. The reader entry only restates the
stock `ops_log_terminal` glow by id so it can be tuned in the tour; drop it if the stock glow reads fine.)

`lodge_sea_steps`:

```json
"lighting": {
  "mode": "motion",
  "ambient": "#7e8aa8",
  "darkAmbient": "#0c1424",
  "lights": [ { "x": 5, "y": 5, "color": "#6fa8c8", "radius": 90, "intensity": 0.45 } ],
  "emitters": {
    "spooky-candles": [ { "color": "#ffb066", "radius": 30, "intensity": 0.45, "effect": "fire", "flames": 3 } ]
  }
}
```

`lodge_undercroft`:

```json
"lighting": {
  "mode": "dark",
  "darkAmbient": "#151b2e",
  "lights": [
    { "x": 6.0, "y": 3.5, "color": "#4fbf9a", "radius": 110, "intensity": 0.6 },
    { "x": 1.8, "y": 3.6, "color": "#ffb066", "radius": 80, "intensity": 0.4 },
    { "x": 7.4, "y": 3.4, "color": "#ff8a5c", "radius": 50, "intensity": 0.3 }
  ],
  "emitters": {
    "spooky-candles": [ { "color": "#ffb066", "radius": 42, "intensity": 0.7, "effect": "fire", "flames": 5 } ],
    "lodge_font": [ { "color": "#4fbf9a", "radius": 54, "intensity": 0.55, "effect": "breathe" } ],
    "lodge_tide_gate": [ { "color": "#ff6a4a", "radius": 28, "intensity": 0.5, "effect": "pulse" } ]
  },
  "variants": [
    { "condition": "globalVars.doom_threshold_rite === true && globalVars.deduction_solved !== true",
      "lights": [
        { "x": 6.0, "y": 3.5, "color": "#5fe0b0", "radius": 140, "intensity": 0.85 },
        { "x": 1.8, "y": 3.6, "color": "#9ab8e0", "radius": 70, "intensity": 0.3 },
        { "x": 7.4, "y": 3.4, "color": "#ff8a5c", "radius": 50, "intensity": 0.35 }
      ] },
    { "condition": "globalVars.deduction_solved === true",
      "lights": [
        { "x": 6.0, "y": 3.5, "color": "#4fbf9a", "radius": 80, "intensity": 0.3 },
        { "x": 1.8, "y": 3.6, "color": "#ffc080", "radius": 90, "intensity": 0.45 },
        { "x": 7.4, "y": 3.4, "color": "#ff8a5c", "radius": 50, "intensity": 0.3 }
      ] }
  ]
}
```

All coordinates for the closet-type rooms (vestry, sea steps, undercroft) and the hall window are **provisional**:
the closet map is shared, the objects are placed by scenario positions (font `(6,3.5)`, hooks `(1.8,3.4)`, gate
`(7.4,3.4)` come from the ERB; the sea-steps pool and the hall window are guesses to be fixed in the tour).
`spooky-candles` positions come from the map, which the lookup lists for all three closet rooms.

## 5. The dips: stirs, the finale, the stage beats

What "good" looks like, given section 1 (one slow dip, no flash, never under 800 ms, never below 20%):

| Moment | Authored today (ERB) | Look | Verdict |
|---|---|---|---|
| `stirs` mark (50) | top-level trigger, `lighting_dip` 0.6, 2500 ms (line 4875) | every lit room sags to 60% over about 0.6 s, holds, recovers: "the lodge breathes in". In the hall the green window light sags too. No flash. Must be visible in the room the player is in at the mark (any room: it is global) | Keep as authored. It lands with this block |
| Close, case solved | `onClose` dip 0.5, 3000 ms, `deduction_solved` (line 3984) | the lodge dims at the close and the player is told "below" | Keep |
| Gate closed (the ending) | `completionActions` dip 0.2, **6000 ms** (line 2763) | engine clamps `ms` to 4000: it plays a 4 s deep sag. In the dark undercroft the sag is carried by the `lights` pools (font, hooks, gate), so the circle goes near black while the candles hold: right for "the sea comes through" | Keep the level. **Tidy**: write `ms` 4000 so the data says what plays (section 6) |
| Dread ring wind-up | `t_lodge_dread_dip`, 0.5, 1500 ms, every wave (line 5906) | a short sag as the ring winds up (2 s wind-up, 7 s cooldown, so dips are at least 7 s apart: no flash concern) | Keep. It reads because the `lights` pools sag while the candles hold |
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
   - **Vestry**: cold, candles flame under `above`, the reader panel glows, the faulty tube dips are gentle
     (watch a few seconds live: dips under 3 a second, the panel pool only, not the whole room).
   - **Sea steps**: the stair is readable by its pool, the door back to the terrace and the door to the
     undercroft are findable. Candles do not look like a second source out of place.
   - **Undercroft**: with the player's torch at the stair foot `--player lodge_undercroft:1,3:right`, the font,
     hooks, gate and doors are findable; the gate's red pulse reads; a hostile standing at the stair foot (the
     doormen post, `(2.0,6.2)` and `(1.6,7.8)`) is visible when revealed; the tier variants look different (rite:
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
- Hall window too weak on the pale floor: put the glow on `lodge_tide_clock` as an `emitters` entry with
  `"above": true`, `"floorTint": 0.3` (hue kept above the map) alongside the `lights` entry.
- Undercroft too dark for the doormen or gate: the motion fallback in 3.3.
- Vestry flicker annoying on a replay: set `"flicker": false` and keep the cold ambient.

## 8. Record (after the pass)

- Add the lodge's room modes and moods to `docs/agents/LIGHTING_LOG.md` and the `#c2bcbc` row to the mood table in
  `.claude/skills/mission-room-lighting/SKILL.md` (the lodge: "evening members' night", `#c2bcbc`).
- Note the lookup gap: `spooky-candles*` (room_closet map) and `undercounter_fridge1` are not in `EMITTERS`. The
  lodge handles them with room emitters, so there is no engine edit. If another mission lights `room_closet`,
  promote the candles to `EMITTERS` (a separate engine commit first, checking one other lit mission).
- Commit the config on its own; commit only the scenario paths (`git reset -q`, `git diff --cached --name-only`,
  then `git commit -- <paths>`). No spoken line changes (lighting touches no ink or audio).
- Re-point §10.1 of `EH_LODGE_PLAN.md`: the `stirs` dip is live once this lands, and L6 R1 M1 can be closed.

## 9. Owner-visible choices

1. Undercroft `dark` (candles, font, torch) against a dim `motion` room: the plan says "lit by the rite and the
   player's lamp", so `dark` is the default here, with the fallback ready.
2. One flickering room only (the vestry). The cloakroom is a plain motion room.
3. The terrace is a motion room at dusk, not dark, so Wrona's bench pickup can be read.
4. The window glow ends at 25% intensity after two right calls, not zero.
