# Sprite System Documentation

## Overview

The game now supports two sprite formats:
1. **Legacy Format** - 64x64 frame-based sprites (old system)
2. **Atlas Format** - 80x80 JSON atlas sprites (new PixelLab characters)

## Available Characters

### New Atlas-Based Characters (80x80)

All atlas characters support 8-directional animations with the following types:
- **breathing-idle** - Idle breathing animation
- **walk** - Walking animation  
- **cross-punch** - Punch attack
- **lead-jab** - Quick jab
- **falling-back-death** - Death animation
- **taking-punch** - Getting hit (some characters)
- **pull-heavy-object** - Pushing/pulling (some characters)

#### Female Characters

| Key | Description | Animations |
|-----|-------------|-----------|
| `female_hacker_hood` | Hacker in hoodie (hood up) | 48 animations, 256 frames |
| `female_hacker` | Hacker in hoodie | 37 animations, 182 frames |
| `female_office_worker` | Office worker (blonde) | 32 animations, 152 frames |
| `female_security_guard` | Security guard | 40 animations, 208 frames |
| `female_telecom` | Telecom worker (high vis) | 24 animations, 128 frames |
| `female_spy` | Spy in trench coat (renamed `agent_hax`, 2026-10-12; now Agent HaX only) | 40 animations, 208 frames |
| `female_scientist` | Scientist in lab coat | 30 animations, 170 frames |
| `woman_bow` | Woman with bow in hair | 31 animations, 149 frames |

#### Male Characters

| Key | Description | Animations |
|-----|-------------|-----------|
| `male_hacker_hood` | Hacker in hoodie (obscured face) | 40 animations, 208 frames |
| `male_hacker` | Hacker in hoodie | 40 animations, 208 frames |
| `male_office_worker` | Office worker (shirt & tie) | 40 animations, 224 frames |
| `male_security_guard` | Security guard | 40 animations, 208 frames |
| `male_telecom` | Telecom worker (high vis) | 37 animations, 182 frames |
| `male_spy` | Spy in trench coat | 40 animations, 208 frames |
| `male_scientist` | Mad scientist | 30 animations, 170 frames |
| `male_nerd` | Nerd (red t-shirt, glasses) | 40 animations, 208 frames |

### Legacy Characters (64x64)

| Key | Description |
|-----|-------------|
| `hacker` | Original hacker sprite |
| `hacker-red` | Red variant hacker |

## Using in Scenarios

### Atlas Character Configuration

```json
{
  "id": "npc_id",
  "displayName": "NPC Name",
  "npcType": "person",
  "position": { "x": 4, "y": 4 },
  "spriteSheet": "female_hacker_hood",
  "spriteTalk": "assets/characters/custom-talk.png",
  "spriteConfig": {
    "idleFrameRate": 8,
    "walkFrameRate": 10
  }
}
```

### Legacy Character Configuration

```json
{
  "id": "npc_id",
  "displayName": "NPC Name", 
  "npcType": "person",
  "position": { "x": 4, "y": 4 },
  "spriteSheet": "hacker",
  "spriteConfig": {
    "idleFrameStart": 20,
    "idleFrameEnd": 23
  }
}
```

## Configuration Options

### Atlas Format (`spriteConfig`)

- `idleFrameRate` - Frame rate for idle animations (default: 8)
- `walkFrameRate` - Frame rate for walk animations (default: 10)
- `attackFrameRate` - Frame rate for attack animations (default: 8)

### Legacy Format (`spriteConfig`)

- `idleFrameStart` - Starting frame for idle animation (default: 20)
- `idleFrameEnd` - Ending frame for idle animation (default: 23)
- `idleFrameRate` - Frame rate for idle animation (default: 4)
- `walkFrameRate` - Frame rate for walk animation (default: 10)
- `greetFrameStart` - Starting frame for greeting animation
- `greetFrameEnd` - Ending frame for greeting animation
- `talkFrameStart` - Starting frame for talking animation
- `talkFrameEnd` - Ending frame for talking animation

## Technical Details

### How It Works

1. **Loading**: Only the atlases a scenario uses are loaded, by key, from `characters/<key>.png` and `<key>.json` (`js/systems/character-textures.js`). The server sends the keys as `characterSprites` in the bootstrap scenario (`Game#filtered_scenario_for_bootstrap`), and `game.js` preload queues them in the same loader pass as the scenario JSON. If a room's NPC uses a key the list missed, `NPCLazyLoader` loads it before the room is built and logs a `was not preloaded` warning. Each atlas costs about 7 MB of texture memory once decoded, which is why they aren't all preloaded.
2. **Detection**: The system automatically detects whether a sprite is atlas-based or legacy
3. **Animation Setup**: 
   - Atlas characters use `setupAtlasAnimations()` which reads animation metadata from JSON
   - Legacy characters use frame-based animation generation
4. **Direction Mapping**: Atlas directions (east/west/north/south) map to game directions (right/left/up/down)

### Animation Key Format

Atlas animations are automatically mapped to the game's animation key format:

**Atlas Format**: `breathing-idle_east`, `walk_north`, etc.  
**Game Format**: `npc-{npcId}-idle-right`, `npc-{npcId}-walk-up`, etc.

### 8-Directional Support

All atlas characters support 8 directions:
- **Cardinal**: north (up), south (down), east (right), west (left)
- **Diagonal**: north-east, north-west, south-east, south-west

## Portrait Images (`spriteTalk`)

The `spriteTalk` field specifies a separate larger image used in conversation scenes. This is independent of the sprite sheet format and works with both atlas and legacy sprites.

```json
"spriteTalk": "assets/characters/custom-talk-portrait.png"
```

If not specified, the portrait path is derived from the sprite sheet name using the
`assets/characters/{spriteSheet}_talk.png` convention (the legacy `hacker` and `hacker-red`
sprites map to `hacker-talk.png` / `hacker-red-talk.png`). If that file is missing the loader
tries `{spriteSheet}_headshot.png`, and only then falls back to rendering a sprite sheet frame.
So a character only needs an explicit `spriteTalk` when its portrait is named off-convention.

A `spriteTalk` that is a square sheet of 256px or more is read as a 2×2 grid: frame 0 is the
closed mouth, and frames 1–3 cycle while TTS audio is playing.

## Lip-sync Portraits (`spriteVisemes`)

`spriteVisemes` is optional and turns on lip-sync mode. While a line plays, the portrait shows
mouth shapes worked out from the line's text (see `js/minigames/person-chat/lip-sync.js`), and shows
`rest` when silent. The TTS manager decodes each line's audio and `alignToEnvelope` fits the shapes
to its loudness curve: open vowels on loud stretches, closed lips and f/v/s in the dips, punctuation
on silences, and anything near-silent at rest. An "a" shows `wide_open` only on the line's loudest
peaks (`WIDE_OPEN_MIN`), otherwise `medium_open`: most are unstressed, and wide is the shape most
likely to look overdone. Until that is ready (a few ms), or if decoding fails,
the shapes are spread evenly over the line, held at least 100 ms, and closed whenever the live level
drops. If the field is absent or either file
fails to load, the portrait falls back to `spriteTalk` as above.

```json
"spriteVisemes": "assets/characters/bernie_nwosu_visemes.png"
```

Asset format (produced by `tools/pixellab_pipeline.py`):

- `<key>_visemes.png`: one row of `frameSize`×`frameSize` cells (128px, transparent), each the
  full bust with one mouth shape; the body is identical in every cell.
- `<key>_visemes.json` beside it: `{"frameSize": 128, "visemes": ["rest", "closed", "small_open",
  "medium_open", "wide_open", "round", "teeth"]}`, where `visemes[i]` names column `i`. Smaller
  or differently named sets work too; missing shapes fall back to the nearest one, then `rest`
  (Bernie's sheet has no `closed`: her resting mouth is already closed lips).
- An optional `blink` column (eyes shut, mouth at rest) makes the portrait blink for 130 ms every
  2–6 s whenever the mouth is resting, including pauses mid-line. Each NPC's id seeds its own
  schedule, so two portraits never blink in step.

## Portrait Gestures (`spriteGestures`)

`spriteGestures` is optional and needs `spriteVisemes`. It lets the portrait play a short body
gesture, such as holding an item out to the camera, while lip sync and blinks carry on. Ink asks
for one with a tag on the NPC line that should carry it:

```ink
#give_item:keycard
#gesture:give
Here, take my keycard.
```

The gesture starts with the next NPC line shown, plays in to its `hold` frame, holds while the
line's audio plays (at least 900 ms), then plays back out to rest. Each frame draws the gesture
cell, then the current viseme column clipped to `faceRect`, so the mouth and eyes keep moving.
An unknown name or a missing sheet does nothing.

```json
"spriteGestures": "assets/characters/kevin_park_gestures.png"
```

Asset format (`tools/pixellab_gestures.py build`): `<key>_gestures.png`, one row of 128px cells
with column 0 the viseme rest frame, and `<key>_gestures.json`:
`{"frameSize":128,"faceRect":[x,y,w,h],"gestures":{"give":{"frames":[1,..,7],"fps":8,"hold":3}}}`.
Every cell is the rest frame except the moving limb below the neck (the build "lock"), so the
head matches the viseme sheet pixel for pixel. A `portraitVariants` entry that swaps
`spriteVisemes` must bring its own `spriteGestures`, or the variant has none.

### Adding a "give" gesture to an NPC who hands over items

About 2 PixelLab generations per take; budget 2 takes per NPC.

1. `python3 tools/pixellab_gestures.py gen <key> give --takes 2 --start "the trouser pocket"`.
   The built-in prompt is the recipe that worked for Kevin (notes in the tool). Set `--start` to
   where the rest pose has the hand: "the desk", "the folded arms", "his side".
2. Look at `tmp/pixellab/<key>/gestures/contact_give_tNN.png`. Pick a take where the hand comes
   toward the camera palm up with the item showing, stays below the chin and smaller than the
   face, and does not read as a punch.
3. `python3 tools/pixellab_gestures.py build <key> --pick give=give_tNN:1,2,3,4,5,6,7 --hold give=3`
   (the frames to keep, from the take's own numbering; `hold` indexes that list, normally the peak).
4. `python3 tools/gesture_preview_gif.py <key> give tmp/<key>_give.gif --bg assets/backgrounds/rooms/<room>.png`
   to check it talking; the head must not jump between frames.
5. Add `spriteGestures` to the NPC and `#gesture:give` after each `#give_item` tag in its ink, then
   compile the ink, run the mission's ink routes, and refresh the goldens that copy NPC fields
   (deduction_t5 rooms, ops-unchanged).

## Alternative Portraits (`portraitVariants`)

An NPC can carry a second (or third) dialogue portrait, such as m05's David Torres slumped and
bleeding after a knockout (`david_torres_ko`). Each entry swaps any of `spriteTalk`,
`spriteVisemes` and `avatar`; fields it leaves out keep the NPC's own value.

```json
"portraitVariants": [
  {
    "name": "ko",
    "ko": true,
    "spriteTalk": "assets/characters/david_torres_ko_talk.png",
    "spriteVisemes": "assets/characters/david_torres_ko_visemes.png"
  },
  { "name": "night", "condition": "globalVars.night_shift === true", "spriteTalk": "..." }
]
```

- `ko: true` holds while the NPC is knocked out (the combat state, which is set before
  `npc_ko` fires, or its `globalVarOnKO` global, which survives a reload); `ko: false` while it
  isn't.
- `condition` uses the globalVars syntax of `utils/global-condition.js` (`!`, `===`, `!==`,
  `<`, `>`, `&&`, `||`, no parentheses). With `ko` as well, both must hold.
- The first entry whose gates hold wins. With none, the NPC's own fields are used.
- Person-chat checks the list each time it draws this NPC, so a global set mid-conversation
  (or the KO itself) shows from the next line. Phone chats use the matching `avatar` in the
  contact list and conversation header.
- In ink, `# portrait:<name>` forces the named entry for the rest of the conversation, and
  `# portrait:base` goes back to the NPC's own fields. `# portrait:<npc_id>:<name>` does the
  same for another character in the scene. Tags take effect at the next block of lines shown.
  An entry with a `name` and no gate is reachable only this way.

The code is `js/utils/portrait-variants.js`. The validator checks field names, that the images
exist, that condition globals are declared, and that each `# portrait:` tag in the NPC's ink
names one of its entries.

## Holograms and ghosts (`spriteStyle`)

An NPC can be drawn see-through, glowing and flickering without new art. The engine lays the look over the normal frames (`systems/npc-sprite-style.js`), so it holds through idle, walk, `taking-punch` and `falling-back-death`, and through a knockout and a reload.

```json
"spriteSheet": "athena",
"spriteStyle": { "alpha": 0.8, "glow": "#7fe8ff", "flicker": true }
```

| Key | Default | Effect |
| --- | --- | --- |
| `alpha` | 1 | See-through amount, 0.3-1 (lower is clamped so the NPC stays visible and clickable). It multiplies the alpha the engine sets itself (0 when hidden, 1 when revealed, any fade), so it never fights those. |
| `glow` | none | Outline glow colour. Phaser `postFX.addGlow` on the sprite (WebGL only; the Canvas renderer gets alpha and flicker only). |
| `glowStrength` | 2 | Outer glow strength, 0.5-6. |
| `flicker` | false | Every 2.5-7 s a 170 ms two-step dip (to 50% then 70%), plus a slow shimmer of the glow strength. At most two flashes in any second, and none under `prefers-reduced-motion`. |
| `light` | true with a glow | The NPC lights the room's light map in the glow colour: a soft pool on the floor and a brighter core over the figure. |

**Lighting.** Room lighting (`systems/lighting.js`) multiplies a light map over the whole world, so a sprite drawn under it, glow included, is darkened in a dim room. `light` handles that: `stampNpcGlows` adds the glow colour into the map round the NPC (in their own room only, like an NPC torch), so the figure stays bright in the dark and casts a cyan pool. In a lit room the map is already near white there, so the light only adds a faint tint. A knocked-out hologram still glows at half strength; a hidden one gives no light.

## Adding New Characters

### From PixelLab (API, preferred)

```bash
python3 tools/pixellab_pipeline.py animate <pixellab.ai character URL>          # fill in the standard six animations
python3 tools/pixellab_pipeline.py import <URL> --key <spriteSheet key>
```

`import` downloads the character ZIP, renames web-UI animation folders to template ids, reapplies committed frame fixes from `tools/pixellab_overrides/`, pads 60×60 Pro frames to 80×80 (feet on row 69, to match the collision box), and writes `<key>.png/.json/_headshot.png`. Nothing needs adding to `game.js`: use `"spriteSheet": "<key>"`. See `.claude/skills/pixellab-character-pipeline/SKILL.md` for reviewing and repairing bad frames (`qa`, `fix`).

### From PixelLab (manual ZIP download)

1. Export character animations from PixelLab
2. Run the conversion script:
   ```bash
   python tools/convert_pixellab_to_spritesheet.py \
       ~/Downloads/characters \
       ./public/break_escape/assets/characters
   ```
3. Use in scenario with `"spriteSheet": "character_key"`, where `character_key` is the file name without extension. Nothing needs adding to `game.js`.

### Custom Sprites

For custom sprites, use the legacy format with frame-based configuration:

1. Create a sprite sheet with consistent frame size (e.g., 64x64)
2. Load in `game.js`:
   ```javascript
   this.load.spritesheet('custom_sprite', 'characters/custom.png', {
       frameWidth: 64,
       frameHeight: 64
   });
   ```
3. Configure frame ranges in scenario JSON

## Migration Guide

To migrate NPCs from legacy to atlas format:

1. Choose an appropriate atlas character from the available list
2. Update `spriteSheet` value to the atlas key
3. Replace frame-based config:
   ```json
   // Old
   "spriteConfig": {
     "idleFrameStart": 20,
     "idleFrameEnd": 23
   }
   
   // New
   "spriteConfig": {
     "idleFrameRate": 8,
     "walkFrameRate": 10
   }
   ```

## Character Assignment Examples

Based on M01 First Contact scenario:

- **Agent 0x00** (Player) → `female_hacker_hood` - Main protagonist, mysterious hacker
- **Agent 0x99** (Briefing) → `male_spy` - Handler/coordinator
- **Sarah Martinez** → `female_office_worker` - Corporate office worker
- **Kevin Park** → `male_nerd` - IT support/nerdy character
- **Maya Chen** → `female_scientist` - Research scientist
- **Derek Lawson** → `male_security_guard` - Security personnel

## Troubleshooting

### Sprite Not Loading

- Check that the scenario's `spriteSheet` matches the file name exactly (`<key>.png` and `<key>.json`); the validator reports a key that doesn't resolve
- Verify PNG and JSON files exist in `public/break_escape/assets/characters/`
- A `was not preloaded; loading on demand` warning means the key wasn't in the scenario's `characterSprites` list (for example an NPC added outside `rooms[*].npcs`)
- Check browser console for texture loading errors

### Animations Not Playing

- Verify `spriteConfig` uses correct format (frameRate vs frameStart/frameEnd)
- Check console for animation creation logs
- Ensure JSON atlas includes animation metadata

### Wrong Direction/Animation

- Atlas format uses automatic 8-directional mapping
- Check that the atlas JSON includes all required directions
- Verify direction mapping in `npc-sprites.js`

## Performance

Atlas sprites provide better performance:
- ✅ Single texture per character (efficient GPU usage)
- ✅ Pre-defined animations (no runtime generation)
- ✅ Optimized frame packing (2px padding prevents bleeding)
- ✅ 16 characters = 16 requests vs 2500+ individual frames
