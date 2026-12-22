# hiddenIf R1 build review (a368aa9740 on 16c8f12c8d)

Counts: B 0, M 2, m 7.

The engine change is sound. Points 1-5 are below the findings. The two majors are a demo brief that its own engine contradicts, and a state-hide vs event-reveal pairing that the docs and demo encourage and that can hide an NPC for good.

## M1 Demo brief contradicts register-only semantics (steps 1->2 and 4)
scenarios/test_hidden_if/scenario.json.erb:4 (brief), :97 (Ana's mapping)
- Steps 1->2: step 1 loads the annex, so Sam and Ana register visible. Rooms do not unload when the player leaves (the only unregister path is room-dormancy discardRoom -> npc-manager.js discardRoomNpcs, on a failed preview). hiddenIf is never re-read, so in step 2 both are still standing in the annex until a reload. A live proof that follows the brief will either "fail" or get waved through.
- Step 4 ("flip recall before move, visit the annex: both are still there"): Sam has moved === true, so he is hidden. Ana's `global_variable_changed:recalled` mapping is not registered while the annex is unloaded (and is fireOnlyWhenLoaded anyway), so nothing is recorded and she is hidden too. Both are gone, the opposite of what the brief says.
- Fix: step 1 should only say "do not enter the annex yet", or step 2 should say "reload, then look". Rewrite step 4 to show the real outcome, or (better, see M2) give Ana `hiddenIf: "globalVars.moved === true && !globalVars.recalled"` and drop the mapping, which makes step 4 true.

## M2 State-based hide plus event-based reveal can hide an NPC for good (builder's open point)
npc-manager.js:433-442, README_scenario_design.md:1859, demo Ana
- Without hiddenIf, a setVisible true mapping that is missed because the NPC's room never loaded is already lost (lazy NPCs have no listeners). That is pre-existing for initiallyHidden.
- hiddenIf makes it worse in one specific way. Before, an NPC with no initiallyHidden was visible by default, so a missed reveal did no harm. Now the hide is re-derived from state at every register, but the reveal is a one-off event. If the reveal fires while the room is unloaded, the NPC is hidden permanently. The README wording ("a later setVisible: true mapping still shows the NPC") and the demo's Ana both teach this pattern.
- Scenario: m08-style. Record A has hiddenIf moved, plus a mapping that brings him back on `global_variable_changed:x`. The player is never in the lab when x flips, so A never comes back.
- Fix: README and schema should say to put any return in the condition itself (`globalVars.moved && !globalVars.back`), and that a setVisible true mapping only works if the room is loaded when it fires. Optionally, the validator could warn on an NPC that has hiddenIf and also a setVisible true / walkIn mapping on a `global_variable_changed:` trigger, suggesting the global be folded into hiddenIf.

## m1 Docs do not say "register only" outright; example global does not exist
README_scenario_design.md:1859; scripts/scenario-schema.json (hiddenIf description)
- Neither says that a global changing after the NPC has registered does nothing, either way: it will not hide a shown NPC or show a hidden one. An author will expect `revealOnGlobal`-style live behaviour (objects re-check live, rooms.js:3637-3675). Fix: add "Read once, when the NPC registers; later changes to the global do nothing while the room is loaded."
- The README example `globalVars.nightshade_moved` does not exist in m08 (0 hits in scenarios/m08_the_mole/scenario.json.erb). Use a neutral name or the real global once m08 is wired.

## m2 Validator accepts a term the runtime rejects
scripts/validate_scenario.rb:8976
- The regex allows `globalVars.x.includes('a') === true` (includes followed by a comparison). safeEvaluateCondition (npc-manager.js:88-112) has no form for that: the includes regex is anchored at `)$`, and the compare regex's left-hand side cannot contain `(`. It logs "unsupported" and returns false, so the NPC always shows, and the validator says nothing. Probe output: `"globalVars.tags.includes('a') === true" -> []`.
- Fix: make the includes group and the comparison group alternatives, not sequential: `(globalVars(\.\w+)+(\.includes\(..\)|\s*(op)\s*\S.*)?)`.

## m3 An unreadable term is only a warning
scripts/validate_scenario.rb:8977
- `globalVars.moved == true` or `globalVars.moved = true` never holds at runtime, so the NPC always shows. That is exactly the two-copies glitch the field exists to prevent, and it gets through as a warning. Under negation it goes the other way: `!globalVars.moved = true` -> !false -> the NPC is always hidden.
- Fix: make it an ERROR, as item_condition_problem effectively does (validate_scenario.rb:8527-8537), or reuse a shared term regex.

## m4 Undeclared-global warning is wrong under negation
scripts/validate_scenario.rb:8982
- `!globalVars.gone` -> undefined -> the term holds, so the NPC is always hidden. The message says "the NPC is never hidden by it". Fix: word it neutrally ("is never set, so the term is fixed"), or work out the direction from a leading `!`.

## m5 check_action_conditions' doc comment is now detached
scripts/validate_scenario.rb:8944-8951
- The new function went in between check_action_conditions' comment block ("...completionActions and conditionalActions[].actions, and flagRewards...") and its `def` (now :8989). That comment now reads as the head of check_npc_hidden_if. Fix: move check_npc_hidden_if (and its comment) above line ~8940 or below check_action_conditions.

## m6 A hidden-by-hiddenIf NPC still counts as present for motion-sensor lighting
public/break_escape/js/systems/lighting.js:1336, app/models/break_escape/game.rb:3447
- Both exclude only behavior.initiallyHidden. A room whose only NPC is a hiddenIf copy that has moved away is treated as occupied, so a motion-sensor room lights up for nobody. This is pre-existing for setVisible-hidden NPCs, so it is not a regression, but hiddenIf's purpose ("he has left this room") makes it more visible. Fix (optional): the client could also skip `npcManager.getNPC(id)?.isVisible === false`. The server cannot see globals cheaply, so leave game.rb alone.

## m7 walkOut on a hiddenIf-hidden NPC is a silent noop (advice for the m08 wiring)
public/break_escape/js/systems/npc-walk.js:1094
- `if (!cur && (!sprite.visible || isHiddenByMapping)) return settled('noop')` emits no `npc_left:<id>`. If m08 sets the hiding global at the walk trigger and a reload part-way through replays a chain that waits on `npc_left:` for record A, the chain stalls. Fix: when wiring m08, set the global at walk completion, or chain on B's arrival rather than A's departure. Then prove a reload part-way through the walk live.

## Tests / proof gap (folded into m7's advice, not counted)
test/js/npc-hidden-if.test.mjs covers the manager only. Sprite creation goes through the existing `npc.isVisible === false` branch (npc-sprites.js:251-258), which is fine, but no test or live proof shows the m08 symptom gone. m08 is not wired in this commit. Per house rules, a live proof is needed before the m08 fix is claimed.

## Conditions checked and passing
1. No existing equivalent. initiallyHidden is unconditional, `isVisible` is a static default, and `revealOnGlobal` exists for objects only (rooms.js:3637-3728, with live listeners). Neither npc-lazy-loader.js nor the office-life away states has a conditional spawn. A new NPC field is reasonable. test_npc_visibility could have hosted the demo, but this is style only.
2. Reload order (game.js): defaults 1992, saved globals merged 2019-2021, restoreNpcVisibility 2101, start-room registration 2556/2570, headless records 2579. hiddenIf therefore reads the restored globals. Re-registration: loadNPCsForRoom is deduped (loadedRooms plus inFlightRooms), and a failed-preview discard unregisters first, so a fresh register re-reads the condition (consistent). registerHeadlessRecords skips existing ids. Phone NPCs: isVisible false has no effect on contacts. Top-level `npcs`/`phoneNPCs` are not registered from scenario data, so hiddenIf there is inert (harmless).
3. Precedence: `_npcVisibility.has()` is checked first, both directions. Tests cover true-over-hide, false-over-no-hide, and a saved true after reload.
4. Validator: accepts the field, errors on non-string/empty/`||`/parentheses, and warns on undeclared globals. Mismatches are in m2-m4. The demo validates with 0 errors and 2 unrelated warnings.
5. No new engine import, so no harness copy-list change is needed. combat_stats_golden has the new scenario entry and no other golden lists scenarios. `node test/js/npc-hidden-if.test.mjs`: 7/7 pass.
- Collision/physics/interaction: entry.isVisible false takes npc-sprites.js:251 (setVisible(false), body.enable = false), the same as a restored setVisible false. Interaction is gated on sprite.visible (interactions.js:425). The behaviour update returns early on a disabled body (npc-behavior.js:1221), so there are no patrols or bumping. Needs/office life treat him as hidden via body.enable (npc-needs.js:6163). LOS cone suppressed (npc-los.js:347). Health bar follows sprite.visible. A startHostile hiddenIf NPC waits for reveal (npc-behavior.js:819). The music hostile count is the same as initiallyHidden.
- Later reveal: walkIn proceeds because `isVisible !== false` fails (npc-walk.js:866), and setNPCVisible(true) re-enables the body and records true, which then wins on every later register and reload.
- Server: hiddenIf hides are not recorded or synced. The server's npc_states isVisible only gets written alongside a recorded setVisible, so client and server agree. The server never reads NPC visibility for gating, apart from hasPresentNpc (m6). The WITHHELD_NPC_KEYS blacklist does not strip hiddenIf.
- No existing NPC is affected: the branch runs only when hiddenIf is a non-empty string, and no scenario other than test_hidden_if uses it.
