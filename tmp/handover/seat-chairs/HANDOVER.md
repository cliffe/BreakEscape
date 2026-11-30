# Seat chairs handover (branch fix/seat-chairs-walk, 2026-11-30)

Stopped at the context limit. Code, art and unit tests are done and committed. Live browser proof is NOT done.

## Done (commits on fix/seat-chairs-walk)
- 83d49aae6: fixes 1 and 2.
  - Fix 1: the content of `public/break_escape/assets/objects/chair-darkgray-1-rotate4.png` and `-rotate6.png` is swapped. Frame 4 showed the NE view and frame 6 the NW view. I swapped the files rather than adding a frame-list option because object-physics.js:313-323 spins a chair by stepping through the files in order, so a mapping alone would leave the spin jumping between NE and NW. SWIVEL_SEATS stays 'ccw'. A comment about this is in seating.js near SWIVEL_SEATS. No map references rotate4/6 by name. The office40 seat table is keyed by facing and symmetric (W 23 / E 16, NW 21 / NE 17), so it is unchanged.
  - grey-1 and grey-4: frame 4 has the armrest out to the lower left (NW) and frame 6 to the right (NE). Both are correct and I left them alone. See tmp/handover/seat-chairs/existing_frames.png, which shows the frames before the swap.
  - Fix 2: added `chair-darkgreen-1-rotate1..8.png` and `chair-grey-2-rotate1..8.png`, 40x40, recoloured from the darkgray frames by `tools/recolour_chair_rotation.py`. Only the upholstery is recoloured; the arms and base stay metal grey. grey-2 gets a two-grey value-noise speckle. They are registered in rooms.js STATIC_SWIVEL_PROPS (darkgreen offset -8,-1; grey-2 offset -7,-2; both are bottom-aligned to the static image's bounding box), the game.js preload list, seating.js SWIVEL_SEATS (office40, ccw, south) and the seat-box.js FAMILY_OF regex. Contact sheet: tmp/handover/seat-chairs/contact_sheet.png (each static original, then frames 1-8 labelled with their facing; darkgray, darkgreen and grey-2 rows).
  - Engine-wide: every Tiled map that places chair-darkgreen-1 or chair-grey-2 now gets a swivel chair. Many maps list the tileset, but I did not count the actual placements.
- 2b2cccddd: fix 3, the glide.
  - Root cause: during the mount phase, player.js `updatePlayerMouseMovement` has no click target, so it zeroes the velocity and plays idle every frame. seating's `advanceMount` then re-sets the velocity and `playWalk` restarts `walk-*` at frame 0. The result was a glide with no walk cycle.
  - Fix: the new `seating.drivesPlayer()` (seating.js, near isMounting; true for the mount phase and an unfinished step-off). player.js `updatePlayerMovement` skips the mouse branch and the velocity-0 idle switch while it is true. The step-off after standing had the same bug and is covered by the same fix.
  - NPC seat walks (`npcWalkTick`) have no competing per-frame idle, so I left them unchanged. They are NOT checked live yet.
- Tests: `bin/test-js` on the 16 seat/chair/player test files gave 16 files passed, 0 failed (seating.test.mjs has 101 tests). New tests: frame 4 is NW and frame 6 is NE for all five office40 sets (a minimal PNG reader checks the armrest overhang); facings for the new sets; drivesPlayer during the mount with a single `walk-down` play; a source pin for the player.js guard. seat-box.test.mjs covers the new bases.
- Validator, lab_physical_pentest: 0 errors, 14 warnings. Running it rewrites dungeon_graph.html/.md, because the graph on main is stale; I restored both with git checkout.

## Open: live proof (headless, screenshots into tmp/handover/seat-chairs/)
- The keyless server is up on **:3402** (coordinator: agents use 3400-3499). Game 14695 = lab_physical_pentest (start room briefing_room; sprite pinned to female_office_worker_v2).
- Room ids: briefing_room = room_lw_kitroom (2 darkgreen chairs, about x118/x162 y272). open_plan = room_lw_accounts (5 darkgray). P4 = room_lw_archive (grey-2 at about 145,126). P4 is key-locked behind secure_area.
- Getting to P4 without editing a game row: `PLAYTEST_PORT=3402 tools/playtest/new-game.sh lab_physical_pentest --start-room P4`. This head-start option is applied when the game is created. Check with AC0 if that counts as a game-row edit (memory: no-game-record-edits). open_plan is reachable from the start room by walking (`__test.enterRoom('reception')`, then 'hall', then 'open_plan'), or use `--start-room open_plan`.
- Script pattern: tools/playtest/lab-needs-smoke.mjs (playwright-core require path, chrome-headless-shell EXEC, ?skip_resume=1, tutorial_declined). Use `window.__test.throttleFps(20)`.
- Per chair: `window.seating.setChairFacing(chair, f)` for each of the 8 COMPASS facings, taking a cropped screenshot each time. Seat the player with `window.seating.trySit(chair)` from a few tiles away, then step frames and sample `player.anims.currentFrame?.index` and `player.anims.currentAnim.key` during `isMounting()`. They should advance and not stick at 0. Find chairs through `window.chairs` and the texture key `originalTexture`.
- For the report: darkgray chair at NE and NW in open_plan; darkgreen (briefing) and grey-2 (archive) through all 8 facings with the player sat in at least one per room; walk-frame samples from the final approach. Optionally an NPC sit approach in open_plan (needs NPCs sit there).
- Stop the server afterwards: tools/playtest/stop-keyless-server.sh 3402.
- Do not merge into main. Send the hashes to AC0.

## Live proof done (2026-11-30, second agent)
Scripts: tools/playtest/seat-chairs-boot.mjs, seat-chairs-live-proof.mjs (phases facings / approach / npc). Output in tmp/handover/seat-chairs/live/.
- darkgray accounts (open_plan, chair index 3): NE and NW chair and sitter match (sheet_darkgray_accounts.png).
- darkgreen briefing (chair index 1, 8 facings, sat S, N, SE): sheet_darkgreen_briefing.png.
- grey-2 archive P4: locked (server 403), so the script seeds window.roomDataCache with a bare P4 (type only) and calls loadRoom; 8 facings and sat S, N: sheet_grey2_archive.png.
- Sit approach (walk-left frames 2,3,4,5,1,2,3,4 ... every 100 ms, no idle) and step-off (walk-down frames 1,2,3): approach_appr.json, strip_sit_approach.png, strip_step_off.png.
- NPC seat walks (open_plan): hampshire walk frames cycle 1..6 on the approach (npc_npc.json); the final sit was not isolated.
- Gotchas: isSeated() is true during the mount (use && !isMounting()); trial sits roll chairs about, so do not trial; the hud-info-label overlay hides in the boot.
