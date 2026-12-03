# S4FIX and lodge lighting: delta review R1

Scope: 0fad5593e, 1acba8ea8, 5c879d8f8, fa05c1dc2, 21e526eb2. JS tests (lodge-*, conclude-*, respawn-*, ko-*, title-*, npc-area-attack*, validator-schema*, validator-strict*): 15 files, all pass. eh_lodge validator: 0 errors, no lighting warnings.

## 0fad5593e eh_lodge lighting: ACCEPT, no change needed

Rite variant keyed on `globalVars.eh_lodge_tide >= 3 && globalVars.deduction_solved !== true`.

- `eh_lodge_tide` is not the doom level (0-100) and not a running count. It is a 0-3 tier mirror, written once by `stakes.onClose` at the debrief Finish (0 none, 1 stirs, 2 robes, 3 rite; initial value 0). Tier 3 is set exactly when `doom_threshold_rite === true`.
- The undercroft is unlocked by that same `onClose` and entered only after it, and every doom_add is guarded by `deduction_closed !== true`, so the rite latch cannot change after Finish. The mirror is therefore equivalent to `doom_threshold_rite` at every moment the undercroft can be loaded. `>= 3` matches the moment the rite has begun.
- A bare `doom_threshold_rite === true && deduction_closed !== true` would be wrong: `deduction_closed` is true in the undercroft, so the variant would never apply. The guard cannot be satisfied there, which is why checklist 18 (guard on every doom_threshold_ read outside onClose and the exempt go-down rows) forces a mirror. The swap is the right design; no condition change.
- Client check: resolveRoomLighting with tide 0, 3 (unsolved), 3 (solved), 2 gives variant -1, 0, -1, -1. The solved variant (`deduction_solved === true`) still wins as the later entry. `>=` is in the global-condition grammar.
- Motion rooms (terrace, cloakroom, vestry, sea steps): the lights strike when the player enters (sensor, `offAfter`), so any object the player can act on is lit at that moment. The respawn checkpoint room (vestry) is lit because the player is in it. No needed object is hidden. Only the undercroft is `on`; none is `dark`.
- Residual (owner already noted in the results section): the rite look was rendered with the old condition, not re-rendered. The condition is logically identical, so risk is low; one live look is enough.

## 1acba8ea8 conclude refusal routing: ACCEPT

Only 410, a 4xx body with `refused: true`, or a 404 with our JSON error body counts as refused. 403 and other 4xx retry and queue. The server (`conclude_mission`) answers refusals as 200 with `missing`, so no real path regresses. Nit, no fix: the 422 branch reads the body, then the 4xx branch reads it again (null), so a 422 with `refused:true` would be retried. The server never sends that. Missions are unaffected: the same client path, same outcomes for 200/410/404.

## 5c879d8f8 respawn auto-continue: ACCEPT

`loadFollowsRespawn` is now true only when `respawnCheckpointFor` applies, and is cleared if the checkpoint room is refused. The title card asks `respawnMayAutoContinue` at `game_loaded` (checkpoint applies and `navigator.userActivation.hasBeenActive`), otherwise keeps its click (audio unlock). Normal loads: unchanged (flag false, click kept). Missions without `combat.respawnCheckpoint`: after a KO respawn the card now keeps its click and the Mission Brief may reopen. That is the intended change (previously it skipped the click on any respawn), not a regression for fresh loads. The Mission Brief gate in helpers.js reads the same flag.

## fa05c1dc2 KO lowercase and roleLabel: ACCEPT with one fix

Logic correct: "The" and "One of" always lowered; "A"/"An" only with `roleLabel: true`, which attackerSource, hitPlayer and normaliseDamageSource pass through (registerNPC keeps scenario keys by Object.assign). No existing scenario has a displayName starting "A " or "An ", so nothing changes today. Gap fixed: `roleLabel` was missing from the NPC schema, so the validator warned "unknown field 'roleLabel' ... will be ignored". Added `roleLabel` (boolean) to definitions.npc in scripts/scenario-schema.json. Verified the warning is gone on a temp copy.

## 21e526eb2 NPCAreaAttacks only when used: ACCEPT

`scenarioHasAreaAttack` walks rooms and npcs to depth 8; the real path rooms.X.npcs[i].behavior.hostile.areaAttack sits at depth 5. npc-behavior.js already guards on `window.npcAreaAttacks`, and it is the only other reader. Missions with no areaAttack no longer get the system, with no behaviour difference. A mission that adds an NPC with areaAttack only at runtime (not in the scenario) would lack the system; none exists.
