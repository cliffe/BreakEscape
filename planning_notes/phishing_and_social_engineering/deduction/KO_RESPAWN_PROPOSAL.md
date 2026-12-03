# KO respawn: keep momentum in a finale

Source: LODGE_PERSONA_CAREFUL_1.md (two finale knock-outs; each cost a title screen and a 4-room walk).

## How it works now
- ui/game-over-screen.js `restart()`: resets HP, calms non-KO'd hostiles, syncs, `markRespawn()`, then `window.location.href = ...?skip_resume=1` (a full page reload). Deliberate: all state (hostility, HP, globals, rooms) is rebuilt from the server save, so a reload is the one proven way to get a clean world. Every mission relies on it; no scenario can opt out.
- On reload main.js always shows the title screen (needs a "Continue?" click once the world is built), then core/game.js builds the world from `startRoom`. The player spawns at `startPosition`, or at `resumeSpawn` (core/resume-spawn.js; opt-in, used by ca13) - but only in `startRoom`, because the room layout origin (core/rooms.js calculateRoomPositions) and the first room load are keyed on `startRoom`.
- There is no per-scenario checkpoint; progress is kept only in the sense that globals/inventory/hostility are saved.

## Built (small, safe, all missions)
After Respawn the title card no longer waits for a "Continue?" click: it closes as soon as the world is built (`autoContinue`, set in main.js from `peekRespawnMark()`). A normal reload or first load is unchanged.

## Proposed, not built: respawn checkpoint in another room
`combat.respawnCheckpoint: { "room": "undercroft", "x": 5, "y": 6, "whenGlobal": "<finale_started_global>" }`.
Needs: game.js to load and create that room (not `startRoom`) at boot, place the player, reveal it, and cope with neighbour rooms/fog and NPC lazy-load for a room entered without a door transition. That touches the boot path and cannot be proven without live runs, so it was not built blind. Estimate: one slice plus a live proof.

## Cheap scenario-side alternatives today (no engine change)
- `resumeSpawn` can put the player at the foyer end nearest the undercroft door (`{x,y,whenGlobal}`), shortening the walk a little.
- Place the finale's entry closer to `startRoom`, or add a shortcut door/lift unlocked by the same global that opens the undercroft.
- If the finale lived in `startRoom`, `resumeSpawn` with `whenGlobal` = finale-started global would already be the full fix.

## What the lodge should set now
Nothing is required for the title-screen fix. Optionally `"resumeSpawn": {"x": <tile>, "y": <tile>, "whenGlobal": "<global set when the undercroft opens>"}` to start the walk at the door side of the foyer.
