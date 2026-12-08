# Brief 1: POV conversation backgrounds for 3 eh_lodge rooms

You have the BreakEscape repo at current origin/main plus PixelLab MCP and agy (Gemini). Work on a new branch
`vm/deduction-art-lodge-pov` off origin/main, commit with explicit paths, and PUSH that branch to origin when done (the
deduction session on the VM fetches it from there). Never push main.

## Read first
1. .claude/skills/room-pov-background/SKILL.md in the repo. Follow its pipeline exactly; this brief only supplies the room facts.
   Pipeline: `scripts/room_gen/pov_prep.py <room_type> <scratch>/<room> --scenario scenarios/eh_lodge/scenario.json.erb --room <id>`,
   `tools/playtest/lighting-tour.sh eh_lodge ...`, Gemini concept via `tools/agy_image.sh` (one image at a time, look at each; ~2-4 calls
   per room; fall back to nanobanana MCP on exit 3 with aspect_ratio "1:1"), check with `scripts/room_gen/pov_chat_preview.py`, then
   `python3 tools/pixelate_background.py <concept.png> <px_dir> "<prompt>" --strengths 500` (400x400, 1 PixelLab generation; never
   resize pixel art), then `python3 tools/blend_backgrounds.py --only <name>`.
3. Camera: eye level, standing near the south wall looking north at the back wall. Only the middle third of the height and either the
   left or right 57% of the width shows in a chat, so each half must read as the room. No people, no readable text.

## Style references
No eh_lodge room has a chatBackground yet (grep of scenarios/eh_lodge/scenario.json.erb on origin/main and build/deduction: none),
and no lodge background exists, so these three set the lodge look. Settle the vestry first and get the orchestrator's sign-off on its
concept before converting or making the rest (skill rule: first room of a new setting). Format references from other missions (pixel
look, blended output), all in public/break_escape/assets/backgrounds/rooms/:
- m09_loading_dock_blended.png (dim, utilitarian), m09_front_desk_blended.png, aw_brightwell_blended.png.
Lodge art palette: warm oak, iron, brass, dark sea-green, wine red, cold grey stone (see scripts/room_gen/make_lodge_dress_props.py).

## Shared mood
Members' Night at a harbour-town lodge: night, flat calm, fog on the water, NO rain, no storm. Period (1920s-30s) furnishings.
Sigil (when shown): a star sinking UNDER three wavy lines, the waves on top. No NPCs stand in these three rooms in the scenario
(`"npcs": []`), so a chat there only happens when an NPC walks in; do not draw anyone.

## Room 1: lodge_cloakroom (map type room_lodge_cloakroom, 10x6 m, key-locked, W door to the foyer)
Scene: a narrow, shabby cloakroom lit by ONE warm bare bulb (#ffdca0 pool near the centre), the corners falling into brown shadow;
pale scuffed floorboards and a coir boot mat just inside the west door. Along the back wall, left to right: a stick-and-umbrella
stand, a brass rail of four numbered brass hooks with a coat on each (four coats, one dark overcoat among them), a low oak credenza
at the east end with a small tin and a notebook on it. Free-standing out on the floor: an oak-and-iron slatted bench with a walking
cane laid on it, a coat tree east of it, and a wooden LOST PROPERTY crate on the floor near the west side. A black cable trails from a
coat pocket to the floor. Bare floor between the bench and the back wall.
Files: public/break_escape/assets/backgrounds/rooms/eh_lodge_cloakroom_nonpixelart.png (concept, real PNG), eh_lodge_cloakroom.png
(400x400), eh_lodge_cloakroom_blended.png.

## Room 2: lodge_vestry (map type room_lodge_vestry, 10x10 m, biometric lock, door S to the hall, E to the undercroft)
Scene: candlelit ONLY, no ceiling light: warm orange pools round a candle stand and a wall torch on the back wall, a faint screen glow
at the west wall, cold dark corners, pews and far corners dim; cold grey flagstones. Back wall, west to east: a rail of three hooded
sea-green robes on pegs; the tide-bell rope hanging from above; an iron-bound oak robing chest; a wall torch; a carved oak Codex
lectern with a large open book on it; a cluster of lit candles on a stand; a narrow sigil banner showing a star sinking UNDER three
wavy lines, the waves on top. Out on the floor: two rows of short wooden chapel pews, one each side of a wine-red aisle runner, all
facing the lectern, bare floor between the pews and the back wall. West wall: a small oak writing desk with a slim brass-cased
terminal. Keep the north-west corner bare.
Files: .../rooms/eh_lodge_vestry_nonpixelart.png, eh_lodge_vestry.png, eh_lodge_vestry_blended.png.

## Room 3: lodge_sea_steps (map type room_lodge_sea_steps, 10x10 m, outdoors, doors W to the terrace and N to the culvert)
Scene: cold night stone stair at the sea's edge, ambient blue-grey (#626e8c). Two wall torches (warm pools) flank the back wall. A
narrow flight of wet stone steps runs down to a flagged landing and black, flat water; low fog lies on the water and a pale cold
moon-glow band crosses the open sea on the east side. On the landing: an iron mooring post with a rope over the lip into the water,
a wooden crate, a lobster pot, a coil of hemp rope. A tide gauge post (painted scale) stands in the water by the landing. A sodden
sea-green robe lies on the lower treads, and wet footprints lead up the steps from the water. Stone is slick; no rain, no waves.
Files: .../rooms/eh_lodge_sea_steps_nonpixelart.png, eh_lodge_sea_steps.png, eh_lodge_sea_steps_blended.png.

(Naming: skill pattern is <mission>_<room>; the room id already starts "lodge_", so use eh_lodge_<cloakroom|vestry|sea_steps>.)

## scenario.json.erb change (scenarios/eh_lodge/scenario.json.erb)
Add one line right after each room's `"type": ...,` line (anchor on the room key and type; assert uniqueness; the rooms carry ERB
comment blocks between key and type in some cases, so insert after the `"type"` line, not after the key):
- "lodge_cloakroom": `"chatBackground": "assets/backgrounds/rooms/eh_lodge_cloakroom_blended.png",`
- "lodge_vestry":    `"chatBackground": "assets/backgrounds/rooms/eh_lodge_vestry_blended.png",`
- "lodge_sea_steps": `"chatBackground": "assets/backgrounds/rooms/eh_lodge_sea_steps_blended.png",`

## Checks before you commit
- `ruby scripts/validate_scenario.rb scenarios/eh_lodge/scenario.json.erb --skip-ink --no-graph` (no missing-file warning).
- `tools/playtest/chat-background-shot.sh eh_lodge <scratch>/shot <room_id>` per room (one room per run, loop) and look at `<room_id>-chat.png`.
- Commit: 3 x 3 PNGs + the scenario edit only. Keep the commit small; no concept scratch files.
- Report: Gemini call count, PixelLab generations used, anything you could not match (e.g. footprints are not a map object, so draw
  them only if they read; they are optional).
