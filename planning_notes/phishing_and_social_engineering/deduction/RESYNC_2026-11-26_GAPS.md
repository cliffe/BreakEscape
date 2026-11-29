# Deduction plan resync 2026-11-26: GAPS

Scope: plan lines 1797–1859 (§5.6–5.8), 1914–1922 (§5.11), 1378–1439 (§5.4 rows lose_ally, reveal_hostiles, fail_mission), 4573–4787 (§11.3), 4380–4394 (§10.2); favour removal via remove_item. Reviewer model: Opus 5.5. Base for drift: 074362dee..HEAD (6d67f6c51).

## Findings

### GAP-1 [major] The engine now turns a hidden `startHostile` NPC hostile on its reveal, loaded or not; §5.7's `deferHostile` / `pendingHostiles` machinery is no longer needed
- Plan: §5.7 lines 1831-1847: `reveal_hostiles` splits on whether the behaviour exists; when not, `deductionRuntime.deferHostile(id, room)` keeps `deduction_state.pendingHostiles`, arms `room_entered:<room>`, re-arms on load; DL14 rejects such a reveal without `social.deduction`. "No change to `npc-hostile.js`."
- Code now: `systems/npc-behavior.js:692-700`: a `behavior.hostile.startHostile` NPC whose sprite is hidden at creation sets `_startHostileOnReveal`; `:517-522`: `setNPCVisible(id, true)` then calls `behavior.setHostile(true)` (skips a KO'd one). `:460-473` records visibility through `npcManager.recordNpcVisibility` (`npc-manager.js:2644-2653`, saved via `exportNpcVisibility` `:2665`) before any behaviour exists, and `npc-manager.js:378-381` applies it when the NPC registers, so the NPC is created visible and `startHostile` applies at init (`npc-behavior.js:691-699`). Reload: `npc-hostile.js:162-216` restores hostility; `npc-behavior.js:671-689` re-announces it, or keeps it pending while hidden. `npc-hostile.js:286-298`: a direct `setNPCHostile(id, true)` on a hidden NPC is recorded and announced at the reveal.
- Effect: built as written, the packet duplicates engine behaviour, adds a growing `pendingHostiles` list to `deduction_state` (against the delta-sync rule, cf. RUN-1), a frame-retry loop, and a DL14 restriction that is no longer needed. A `setNPCHostile` after registration on top of a `startHostile` config also risks a double turn/cue.
- Fix for the plan: rewrite §5.7's per-NPC rule: "an extra foe is placed with `behavior.initiallyHidden: true` and `behavior.hostile: { startHostile: true, ...numbers }`; `reveal_hostiles { npcs: [...] }` calls `window.npcBehaviorManager.setNPCVisible(id, true)` for each, and emits `npc_became_hostile { npcId }` (as `#hostile` does, `chat-helpers.js:358`)." Drop `room` from the action, `deferHostile`, `resolveHostile`, `pendingHostiles` and DL14's deduction-runtime restriction; DL14 instead checks each listed NPC has `initiallyHidden: true` and `hostile.startHostile: true`. Spike P10-F1 then tests both load states through `setNPCVisible` alone, plus a reload before and after the room loads.

### GAP-2 [minor] §5.7 and §5.4 `lose_ally` line pointers have moved
- Plan: §5.7: `npc-lazy-loader.js:95`, `:129`, `:89-95`; `player-combat.js:419-421`; `npc-hostile.js:34-42`, `:208-245`; `chat-helpers.js:276-279`; `npc-behavior.js:157-171`; `core/rooms.js:3015`. §5.4 `lose_ally`: `npc-manager.js:280-283`, `:1379-1386`; `npc-game-bridge.js:748-782`. §5.11: `player-combat.js:15`, `:417-448`.
- Code now: `npc-lazy-loader.js:103`, `:139`; `player-combat.js:16-18` (`attacksDisabled`), `:427-430` (hidden skip), `:437-441` (koImmune skip), `:453-466` (calm-to-hostile turn); `npc-hostile.js:51-59` (`configuredHostileStats`), `:254` (`setNPCHostile(npcId, isHostile, config)`); `chat-helpers.js:332-360` (`#hostile`); `npc-behavior.js:460-538` (`setNPCVisible`); `core/rooms.js:3241`; `npc-manager.js:378-381`, `:2644-2653`; `npc-game-bridge.js:780-813`. `ui/npc-health-bars.js:37-44` unchanged.
- Effect: stale pointers only.
- Fix for the plan: replace each pointer with the one above.

### GAP-3 [minor] §5.6 "nothing reverses an unlock" now has an exception: gate doors with a global-driven pass rule
- Plan: §5.6 lines 1799-1803: no runtime re-lock; nothing reverses an unlock.
- Code now: `systems/door-gates.js:1-60` (added f5529fb3c): an opt-in `gate` on a door entry shuts and relocks; `playerMayPassIf` names a global (`:53`, `:157`) and `activeIf` takes an action condition, so a door can bar the player while a global is false. The room's lock and `unlockedRooms` are untouched.
- Effect: the decision stands for ordinary locks, but the statement is incomplete and misses a ready authored tool for a door route that closes.
- Fix for the plan: append to §5.6: "Where the lost route is a door, a gate door (`systems/door-gates.js`, `gate.playerMayPassIf: "<global>"`) can bar it from a global with no engine change; DL7 must then count a gate's `playerMayPassIf`/`activeIf` as a read of the `closedBy` global (inverted: pass while not lost)."

### GAP-4 [minor] `lose_ally` could use the walk-out that now exists; the scene removal is redundant
- Plan: §5.4 `lose_ally` row: `setNPCVisible(npc, false)` then `NPCGameBridge.removeNpcFromScene(npc)` when registered.
- Code now: `npc-manager.js:1990-2010` and `systems/npc-walk.js:659`: `walkOut` walks the NPC off, then hides and records it; it falls back to `setNPCVisible(false)` without the walk module. `removeNpcFromScene` (`npc-game-bridge.js:780-813`) destroys the sprite and posts `remove_npc_from_scene`; the server records it only when `npc_in_room?` holds (`app/models/break_escape/game.rb:1812-1828`). Saved visibility alone re-hides the NPC on reload (`npc-manager.js:378-381`).
- Effect: both calls still work; an instant vanish is a weaker scene than "she leaves", and the removal adds a server write that is not needed.
- Fix for the plan: `leave` branch becomes "`bm.walkNPCOut(npc, {})` when the NPC is registered and `typeof bm.walkNPCOut === 'function'`, else `bm.setNPCVisible(npc, false)`"; drop `removeNpcFromScene` (or keep it behind an explicit `remove: true`).

### GAP-5 [minor] §5.8's reason "nothing in the validator calls node" is no longer true
- Plan: §5.8 lines 1851-1853: the validator is pure Ruby, nothing calls node (grep 2026-10-22).
- Code now: `scripts/validate_scenario.rb:6706-6720` (`run_dialogue_lint`, commit 319c73cab) runs `scripts/ink_runtime_check/dialoguelint.mjs` through `Open3.capture2(node, ...)`, and skips with a message when no node 16+ is found (`:6678`, `:6708-6711`). House validator tests skip when Ruby is missing (`test/js/validator-action-condition.test.mjs:15`).
- Effect: the decision still holds, but the stated reason is false; and the plan's "CI fails, not skips, when Ruby is missing" departs from the house pattern without saying so.
- Fix for the plan: replace the reason with "the validator's one node call (the dialogue lint) is optional and skips without node; the deduction checks must never skip, so they run in Ruby"; keep the fail-not-skip rule and add "(unlike the other `validator-*` tests, which skip)".

### GAP-6 [major] `remove_item` today removes at once; a "default waits for a minigame" option would change existing scenarios
- Plan: §5.4 line 1389 and §5.5 lines 1750-1760: `remove_item` waits while a minigame is open unless `now: true`; the favour passes `now: true`. ENG-1's fix keeps "`now` (skip the minigame-busy wait; default waits)".
- Code now: `systems/apply-actions.js:355-403`: no busy wait at all; `removeFromInventory` and `sendInventoryRemove` run in the same call (`:388-392`), or after the gated server answer (`:375-386`). Scenarios already use `remove_item` from objects, mappings and `confirm_action` (`npc-manager.js:2012` comment lists it).
- Effect: adding the wait as the default delays every existing `remove_item` fired while a chat or minigame is open (a plant from a PC minigame, a `confirm_action` over a minigame), which breaks the opt-in rule. The favour's `now: true` becomes a no-op flag.
- Fix for the plan: no wait by default (today's behaviour). If any deduction list needs the wait, add an opt-in `wait: true`; drop `now` everywhere (§5.4, §5.5 favour, §11.3 "while a minigame is open the removal waits" and the favour's "`now: true`" bullets). The favour then calls `applyActions([{ type: 'remove_item', item: <id> }])` with no flag.

### GAP-7 [minor] `sendInventoryRemove` takes no `keepalive`
- Plan: §5.5 line 1760 and §11.3 favour bullet: "`remove_item`'s POST is sent with `keepalive: true`".
- Code now: `systems/apply-actions.js:40-74`: options are `usedOn`, `gameId`, `withBody`; the fetch at `:47-55` has no `keepalive`. The house pattern for a keepalive POST is `systems/inventory.js:877-880` (`keepalive: addBody.length < 60000`). Server route: `games_controller.rb:1499-1514` (`when 'remove'`) then `game.rb:870-875` `remove_inventory_item!` (id match only; no check the item is held; refuses only a USB-policy plant when `used_on` is sent).
- Effect: the favour's flush-on-leave guarantee does not exist; P10-E would have to add the option.
- Fix for the plan: P10-E adds `keepalive = false` to `sendInventoryRemove`'s options (passed to `fetch` as `keepalive: keepalive && bodyLength < 60000`, as `inventory.js:880`), a `keepalive` field on the `remove_item` action that reaches it, and the favour sets it. Name `systems/apply-actions.js:40` as the helper and `games_controller.rb:1499` as the route.

### GAP-8 [minor] `window.applyActions` exists; P10-W's extra static import of `apply-actions.js` into `core/game.js` is not needed, and §10.2 does not list it
- Plan: §10.2 lines 4382-4385 name two new static imports in `core/game.js`; P10-W (line 4333) adds a third, `import { applyActions } from '../systems/apply-actions.js'`, saying "there is no `window.applyActions`".
- Code now: `systems/apply-actions.js:768` sets `window.applyActions = applyActions`; `action-menu.js:84` and `left-card-consequence.js:75` already call it. `core/game.js` does not import `apply-actions.js` (68 imports, none of it).
- Effect: the wiring adds an import it does not need, and §10.2's import list is incomplete.
- Fix for the plan: P10-W passes `(...a) => window.applyActions?.(...a)` to `installScenarioTriggers` and adds no `apply-actions.js` import; strike "there is no `window.applyActions`". §10.2 stays at two imports.

### GAP-9 [minor] GAP-1 also reshapes §11.3's `reveal_hostiles` and "Pending foes" cases
- Plan: §11.3 lines 4615-4616 (P10-E `reveal_hostiles`: `setNPCHostile` then the event, else `deferHostile(id, room)`) and lines 4768-4769 (P10-U2 "Pending foes").
- Code now: see GAP-1.
- Fix for the plan (if GAP-1 is taken): P10-E: "`reveal_hostiles`: `setNPCVisible(id, true)` per NPC and one `npc_became_hostile` per NPC; no `setNPCHostile` call, no runtime call". Delete the "Pending foes" bullet. Add to P10-F1's spike: a `startHostile` + `initiallyHidden` foe revealed before its room loads is hostile with a health bar on entry, and after a reload.

### GAP-10 [minor] How node tests load engine modules, stated for the plan's loading rule
- Plan: §5 "Module loading rule" (line 1118) and §10.2: tests copy a fixed list of files into a temp folder.
- Code now: two patterns. (a) Copy into `mkdtemp` and import from there (`grep -ln mkdtempSync test/js/*.mjs | wc -l` = 525); `bin/test-js` retries a temp-dir `ERR_MODULE_NOT_FOUND` up to 3 times but a missing copy fails every time. (b) Read the source and rewrite each static import to a `data:` URL stub before writing it to the temp folder (`test/js/add-capture-action.test.mjs:31-38` does this for all five of `apply-actions.js`'s static imports). A new static import in a pattern-(b) file is not stubbed and resolves against the temp folder: the test fails. Shared helpers exist only for a few areas (`test/js/helpers/`, `test/js/support/`); there is no general copy helper.
- Effect: the plan's rule covers (a) but not (b); a new module with static imports must be listed in both kinds of harness.
- Fix for the plan: add to the loading rule: "A test of a module with static imports either copies each imported file (and theirs) into its temp folder, or rewrites each import to a `data:` URL stub, as `add-capture-action.test.mjs:31-38` does; a new static import in an existing module means grepping `test/js` for that module's path and updating every copier and every rewriter."

## Confirmed (still true)
- §10.2: no test copies or imports `core/game.js`; all read it as text. `grep -lE "['\"/]core/game\.js['\"]" test/js/*.mjs test/js/*/*.mjs` = 32 files: 31 `readFileSync` text checks, 1 writes a stub (`validator-room-types.test.mjs:59`). Text checks near the planned block (`social-game-gating.test.mjs:35-38` on `watchReadinessGlobals`, `social-feed.test.mjs:295-302` on the feed install position) are not disturbed by a new block beside `core/game.js:1906`. So the two new static imports need no copy-list change.
- §10.2: `chat-helpers.js` (16 tests mention it), `intel-board-minigame.js` (8), `forced-minigame-guard.js` (21, the guard is "kept free of imports", `forced-minigame-guard.js:9`) and `apply-actions.js` (31; P10-E adds no import) gain no static import, so no count of copiers is needed beyond P10-G's own list. `main.js` (11 tests, all text) is not touched by the plan.
- §10.2: `global-writer.js` already exists (`systems/global-writer.js:146` `writeGlobal`, `:104` `emitGlobalEvents`), unchanged since 074362dee; `minigame-registry.js:72` `startRegisteredMinigame` exists.
- §11.3 names that exist today: `test/js/person-chat-pending-reply.test.mjs`, `test/js/forced-minigame-guard.test.mjs`, `inventoryBlockedByForcedMinigame` (`systems/forced-minigame-guard.js:14`), `window.endingCheck` with `needsAnswer`, `hasHeld`, `restoreHeld`, `confirm` (`systems/ending-check.js:449-463`), `__ending_held` (ending-check.js), `BondVisualiser.isOpen()` (`music/bond-visualiser.js:2297`), `npcManager._delayedMappings` (`npc-manager.js:269`), `bindInfluenceExternals` / `trackTurns` (`systems/social-influence.js`), `_beginSocialRun` in both chat minigames, `pretextCallId`, `gameConfirm`, `deferEmit`, `se_influence`. §11.3 names no `window.__test` method.
- §5.4 `fail_mission`: writes a global only; no engine call to check.
- §5.7: hidden NPCs cannot be punched — `systems/player-combat.js:427-430`.
- §5.7: the bootstrap strips rooms' `npcs`; an unregistered NPC has no `roomId` (matters only if GAP-1 is not taken).
- §5.11: `disableAttacks` blocks every player attack path (`player-combat.js:16-18`, `:65`, `:99`, `:193`, `:245`); the only other `damageNPC` callers are the test bridge (`systems/test-bridge/index.js:1816`) and `utils/combat-debug.js`; no ink tag or action KOs an NPC, so a KO cannot occur there. With attacks on, a punch on a visible non-koImmune calm NPC turns it hostile (`:453-466`), but now not through a wall (`wallClearFrom`, `:446`). `koImmune` is `npc.koImmune === true` (`npc-hostile.js:339-341`).
- §5.4 `lose_ally`: `setNPCVisible` on an unregistered NPC is recorded and applied on register (`npc-behavior.js:460-497`, `npc-manager.js:378-381`); `removeNpcFromScene` exists (`npc-game-bridge.js:780`).

## Not reached
- Everything in scope was reached. §5.6's ink and trigger gating (`!ded_a_ally_lost`, `!globalVars.deduction_faded_<f>`) was not re-tested beyond the strict-condition point ENG-2 already makes.
