# KO2 handover (body search, accusation.searchBody)

Brief: /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/tmp/handover/eh1/laptopkey/briefs/KO2-prompt.md
(continues KO1-prompt.md and tmp/HANDOVER_KO1.md; all their rules hold). Tree eh-deduce, branch eh1/lodge-laptop.
Stopped at the 150k context mark.

## Done
- 314b3c5afe Step 1. test/js/body-search.test.mjs (13 tests: module place/remove/tap/dropSkipAngles, same spot for
  either member, option off posts plain settle and no spot, KO lays spot and posts nothing, tap posts one search,
  too_soon retry with one "Searching" line, tap + room leave post once (mutation-checked: drop the searchBusy guard and
  it fails), room leave auto post + pockets line, other room leave nothing, reload in room: two spots each settled
  alone (step 4 browser half), reload elsewhere: one auto post each, member not fighting gets no spot, uninstall).
  unlock-r1-ux.test.mjs: koDropSpots skipAngles test. body-search.js added to 15 runtime harness import chains;
  board-model string count 84 -> 88. All runtime JS tests pass with plain node.
- e686df71d4 Step 2. The lock is the controller's with_game_lock (games_controller.rb:130-135 list, def at ~4013:
  @game.with_lock, which reloads the row FOR UPDATE). Module comment in deduction_accusation.rb now says so.
  test/controllers/break_escape/deduction_body_search_lock_test.rb (non-transactional, threads): tap search held
  inside the lock, leave search (auto) loads the game before the tap writes, must wait; one settle, tide +25 once
  (innocent) / -12 once and four cells once (cultist). Mutation: with_game_lock as a plain yield fails both tests.
- 3b6f024b2a Step 3 part. deduction_settle_before_end! (deduction_accusation.rb, after deduction_settle_down_at_go_below!)
  called in Game#check_mission_conclusion and Game#conclude_mission! (game.rb). Only with searchBody, quests case, no
  stamp; re-entry guard because apply_settle! can skip the solved task -> check_mission_conclusion. NO TEST YET.
- Rails: body_search, body_search_lock, accuse (controllers), grade, case (models): 90 runs, 0 failures. Rubocop clean.

## Ways into an ending (step 3 list)
Server stamp: only do_deduction_go_below! (deduction_accusation.rb ~153), which calls deduction_settle_down_at_go_below!
before building the record/grade. Triggers (deduction_finale_trigger ~340): all_revealed (needs settled beaten, so not
before a search), tide (deduction_tide_full?, doom only moves on applied sources, so no change before a search), seal
(pq_seal, deduction_quests.rb:281), last_bell (pq_last_bell global), wrong_ko (deduction_wrong_ko? reads result
'wronged', so false for both roles before a search). Client: reopenRiteIfDue (deduction-runtime.js:2133), tide watch
(~2136), open_rite action (apply-actions.js ~101/254), wrong_ko global listener (deduction-runtime.js:2303); all go
through rite-screen onGoBelow -> doGoBelow (deduction-runtime.js:2185) -> POST go_below. Other endings: Game#check_mission_conclusion
(game.rb ~9565, from complete_task!/skip_task!/flag credits) and Game#conclude_mission! (game.rb ~10934): now settle
first (3b6f024b2a). The lodge has NO missionConclusion aim (scenario_grep), so it ends only by go below.
deduction_finish is refused for quests cases (KO1 note, not rechecked).

## Open
1. Tests for 3b6f024b2a: (a) conclude_mission route on a test_pq_quests game with an injected
   objectives [{aimId, missionConclusion: true, tasks: []}] and searchBody on, ROSS accused+KO'd unsearched -> after
   POST conclude ROSS is settled/wronged; same for VALE beaten with cells; option off -> untouched. (b) check_mission_conclusion
   via complete_task of the aim's task. (c) the existing go-below test covers the stamp path (deduction_body_search_test
   'go below settles every unsearched KO'). Each must fail without the hook (comment the two calls out to check).
2. Step 4 server half: two members down, neither searched, reload (GET case / bootstrap): both in view['fighting'],
   deduction_settle_due? false, then each settle alone. Browser half is done in body-search.test.mjs.
3. Step 5 leaks with file:line: barks on a KO, drops (do lodge itemsHeld differ by role in the deal? report, do not
   change), room data (deduction_room_data_test exists; finale room only changes after the stamp, game.rb ~4195).
   npc_ko music is role-free (scenario-music-events.js:632, per KO1).
4. Step 6: scenarios/test_body_search (model on test_eh_deduce, head starts to a downed guilty and innocent, two KOs
   in one room, a drop beside a body, the ending). Validate with --no-graph.
5. Step 7: lodge opt-in alone in one commit. Coordinator says 9D is done (commits 2b11a7556a, 1be186da8e). At my last
   check `git status --short scenarios/eh_lodge/` showed the file modified; recheck before touching it.
   Set accusation.searchBody true, strings.searchNothing "Nothing on <name> about the cult."

## Gotchas
- Removing :deduction_settle from the with_game_lock list makes the request fail before the model (Timeout in the
  test), so that is not a usable mutation; use with_game_lock as a plain yield.
- Uncommitted files of others in the tree: container-minigame.js, laptop-apps.test.mjs, eh_lodge scenario. Not mine.
- No processes left running.
