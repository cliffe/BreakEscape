# ENGINE_DELTA_R2: delta review of the respawn checkpoint and showMarked commits

Scope: 1895c47f6 (combat.respawnCheckpoint), aeeffea25 + 55d903c74 (board showMarked, DL14). Read in place on build/deduction. Tests run: respawn-checkpoint, respawn-title-skip, combat-*, npc-respawn-reset, social-deduction-board*, validator-social-deduction* (10 files, all pass; no resume* test file exists).

## Verdicts
| Commit | Verdict |
|---|---|
| 1895c47f6 respawnCheckpoint | FIX (two Major findings; both fixed in 7630533c5; live proof still owed) |
| aeeffea25 showMarked (model) | OK |
| 55d903c74 showMarked (schema, DL14) | OK |

## respawnCheckpoint findings
- RC1 Major, FIXED (7630533c5). The server serves /room/:id only for startRoom, unlockedRooms, the awareness world room and route rooms (games_controller#room, 403 otherwise). A checkpoint room the save never unlocked made the first fetch 403 and create() returned early: a blank game after a KO, with no way out. Now a refused checkpoint room falls back to startRoom and the usual spawn. The server does not accept an arbitrary first room, so there is no bypass either: the checkpoint cannot reach a locked room.
- RC2 Major, FIXED (7630533c5). The start room's NPCs were no longer registered at boot (loadNPCsForRoom ran only for the checkpoint room, and a room's NPCs are not registered again until it is built). In eh_lodge the phone contact ded_l_handler (phoneId player_phone, timedConversation on game_loaded, the plain-reading offer) lives in lodge_foyer, so after a finale KO the player's phone would have lost the handler. The boot now fetches the start room and registers its NPC definitions (no room built). Residual: those definitions are as of boot time; if the player walks back to the foyer much later they are not refreshed (the loader skips a loaded room). Low risk (foyer NPCs are not fought). Needs one live proof: KO in the undercroft, Respawn, check the phone shows the handler.
- RC3 Minor, open (scenario side). room_entered, room_entered:<room> and room_discovered fire for the checkpoint room as a first visit (discoveredRooms resets on every load, same as startRoom today). Any "on entering the room" trigger runs again after a respawn. For the lodge this is wanted (t_lodge_stage_* and the lodge_ward_up mirror), but the author should confirm none of them is a one-shot that double-fires (set_global guards, once flags).
- RC4 Minor, open. The validator checks room existence, x,y bounds and whenGlobal declared, but not (a) that the spot is clear of walls/furniture/hostiles' aggro, (b) that the room is guaranteed unlocked whenever whenGlobal is true. RC1's fallback makes (b) safe at runtime; a validator warning when the checkpoint room is locked and nothing sets it unlocked with whenGlobal would be nicer. The lodge is fine: the same action list runs unlock_door lodge_undercroft before setting lodge_gone_below.
- RC5 Info. Checked and fine:
  - Mark peek: peekRespawnMark() runs before initPlayerHealth and restore() (which use up the mark); the test pins the order. A stale mark cannot leak a checkpoint, because whenGlobal gates it and restore() clears the mark.
  - Layout: still keyed on startRoom (calculateRoomPositions), so every room, door pair and world bound is unchanged. loadRoom of any other room works as in a normal door entry (positions come from the start-room BFS).
  - resumeSpawn: the checkpoint wins; resumeSpawn applies only when no checkpoint is active (a respawn before whenGlobal behaves as today).
  - Doors and fog: there is no fog; rooms are hidden until built. Rooms between start and checkpoint are simply not built until entered, and their door sprites and server unlock state come from their own room load. Transitions out of the checkpoint room load neighbours lazily (doors.js loadRoom).
  - createPlayer places the sprite at the startRoom centre (or 160,144) and game.js then setPosition()s it into the checkpoint room before the camera follows; no frame is drawn between.
  - currentRoom sync: the checkpoint room is in unlockedRooms by the room fetch, so may_sync_current_room? accepts it.
  - Server: nothing changed and nothing needs to.
  - Other missions: no key means respawnCheckpointFor returns null, so the code path is identical, except the new fallback and NPC branches are guarded by checkpoint being non-null. Only eh_lodge sets the key.
- RC6 Missing tests. game.js wiring is pinned by source regexes only (the repo has no Phaser boot harness); a live run is the real proof (KO in the undercroft, Respawn, land in the undercroft with the handler on the phone, walk back to the foyer, KO before lodge_gone_below and land in the foyer). Added regex tests for the fallback and NPC registration. No test for a checkpoint with a fractional x,y or for resume + checkpoint together (covered by reading).

## showMarked findings
- SM1 Info. starOn is computed once per buildDeductionModel call (each board render): one string parse of a short condition, negligible. A malformed or empty condition string evaluates false (star hidden), and DL14 rejects it at validation; a non-boolean non-string value hides the star and the schema rejects it.
- SM2 Info. Only the cell's marked field is gated; the solver, markedAtLeast, matchedClause and the debrief explanations keep the clue's real marked. Debrief and the closed board show marked clues (closed forces starOn), so nothing the player already earned is hidden. The marked wording in rule text (markedOne/markedMany, thresholdText) appears only in the debrief model, not on the open board.
- SM3 Minor, open. The condition reads a client-writable global (as DL14 allows any declared global), so a console user can flip the star on. It is view-only and costs nothing the player could not get from the debrief later; no action.
- SM4 Info. Test bridge: there is no bridge field that reports the cell marked flag; the new tests assert the bridge and full test state do not leak it, and they pass.
- SM5 Missing tests (minor, not added): DL14 for showMarked "" and for a numeric value, and a render-count check. The common cases (absent, false, condition flip, closed, resume, bridge) are covered by 7 model tests plus 9 validator assertions.

## Commits
- 7630533c5 Respawn checkpoint: fall back to startRoom when the checkpoint room is refused; register the start room's NPC definitions; tests.
