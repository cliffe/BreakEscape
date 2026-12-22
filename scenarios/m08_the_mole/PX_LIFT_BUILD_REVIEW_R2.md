# m08 PX lift: build review R2 (delta)

Commit under review: 181aa8577f (delta 35757db7d1..181aa8577f). Reviewer: R2 subagent. Review only.

## Findings

(appended per check; check 4 first, then the rest in order)

### Check 4: the new unit tests (done)
All 21 m08 test files pass with plain node (px-lift-ownership 12/12). Run against the 35757db7d1 scenario (M08_SCENARIO pointed at a `git archive` copy), 10 of the 12 new tests fail, so they guard the fixes and drive the real NPCManager and dispatcher. Two do not:
- test 10 (decision A) passes on the base too; expected, decision A was already there.
- test 5 ("a reload with him at the desk still gets its beat") passes on the base too. It saves after the arrival, so ns_at_desk is already true and the room_entered beat covers it. The case the reload walk-in exists for (saved mid walk-in, ns_at_desk false, record restored visible) needs the walk stub to emit `npc_arrived` for `arriveIfPresent`; the stub never does, so that path has no test. The test also emits `game_loaded` after `room_entered`, the reverse of the engine order (game.js boots game_loaded before room detection). See m2 below.

### Check 1: R1 findings and live FAILs (done)
Traced through the rendered scenario and the engine (npc-manager.js condition evaluator and delay re-check, npc-walk.js walkIn/walkOut returns).
- M1, M2/L3, M3: closed. Beats now wait on `ns_at_desk` (set by `npc_arrived:nightshade_lobby`, erb:890) with seven twins on its change (erb:891), so a player already in the lobby gets the scene when he sits down; the room_entered copies (guard erb:873) cover a later entry.
- L1, L2, L4: closed. ATHENA's "from this desk" line now needs him at the desk (erb:819, 843) and fires once via `ns_athena_spoke`; the bench copy hides through `ns_bench_gone` (erb:850-857, hiddenIf erb:2649).
- m1, m2, m3: closed by trace. m4: closed; the rendered test_ns_move hiddenIf is `globalVars.ns_move && globalVars.ns_move !== 'done'`, which the evaluator handles (bare truthy plus `!==`).
- L5 and R1 m5: left by the builder as stated; see check 6 for L5. M4 out of scope.

### Check 2: new and changed eventMappings (done)
- Every new mapping on nightshade_lobby, agent_nightshade, nightshade_clearout and agent_0x99_person is appended after the existing ones. On receptionist_ai the two old once-only barks became one setter plus two barks, which shifts indices on this branch only; `tools/check_mapping_index_drift.rb` against main: 1 scenario, 0 failures.
- No `||` anywhere in the delta. Walk and setVisible actions are all on the mapping's own NPC. Delayed mappings (3000/4000/500/1500/6000/15000) all carry conditions that still hold or correctly fail at fire time.
- Lazy NPCs: nightshade_clearout and the lab bench copy have no mappings until their rooms load. Each has a room-entry backstop (break_room done-hide, `room_entered:cryptography_lab` done show), so a phase change while unloaded is picked up on entry.
- No timer whose setGlobal targets are already met.

### Check 3: globals and reload per phase (done)
New globals ns_next "", ns_at_desk, ns_athena_spoke, ns_in_lobby, ns_in_break_room, ns_bench_gone (all false) are declared at erb:3650-3655, and each has a reader. ns_next and ns_at_desk are never reset, which is fine: the lobby phase happens once and ns_next is only read while ns_move is lobby or on game_loaded. Reload (player respawns in main_lobby) traced per phase:
- '' : nothing pending, nothing shown.
- lobby, ns_next '' : the game_loaded walk-in brings him back (arriveIfPresent if the record was already visible), the arrival sets ns_at_desk and the beat fires; if already at the desk, the room_entered beat (4 s) fires.
- lobby, ns_next set (mid walk-out): the game_loaded backstops copy ns_next into ns_move (locker, or done if named). He is not shown twice.
- locker: HaX hidden by hiddenIf, clearout loads with the break room, bench copy hidden by ns_bench_gone.
- done: lobby done-hide, bench copy shown on lab entry, HaX back.
No latch blocks a later beat.

### Check 5: ownership and stalls (done)
Writers of ns_move: the receptionist '' → lobby setters, the npc_left moves (nightshade_lobby → locker/done; clearout → done), KO/hostile → done (lobby, locker), mole_identified in locker → done, suite → done, the locker tidy (erb:814), and the game_loaded copies. Writers of ns_next: the seven beats and their twins, and the clearout close-out ("let").
Stalls: a beat's walkOut can only return 'noop' (no npc_left) if he is hidden, and he is hidden only in suite/done, so no realistic stall. Leaving the room mid-walk: walkOut on an unloaded/dormant home room hides and emits npc_left at once. Reload mid-walk: covered by game_loaded. KO mid-walk: KO → done directly, and the npc_left that follows maps to done too.
Direct writes and doubles:

- **minor (pre-existing) - KO in the lobby can show a second Nightshade at the lab bench.** erb:854. KO of nightshade_lobby during the lobby phase sets ns_move done; the loop at erb:854 then sets ns_bench_gone false (it excludes only the suite flags). If the lab has not been loaded yet (no recorded visibility), the bench copy registers visible at the bench while his KO'd body is in the lobby. Player sees him knocked out in reception and then working in the lab. Fix: add `&& globalVars.nightshade_ko !== true` to the erb:854 condition. Do not add the hostile flag; the hostile reset needs the bench copy back.
- **minor (pre-existing edge) - named during the locker phase with the clearout chat never closed.** erb:2992. If mole_identified fires in the locker with clearout_met true and clearout_outcome '' (chat dropped or never opened), ns_move goes to done directly. The clearout walkOut at erb:2992 needs `clearout_met !== true`, so the clearout copy stays at the locker while the bench copy walks back into the lab after 6 s: two of him in adjacent rooms until the break-room entry hide. Fix: a `global_variable_changed:ns_move` done mapping on nightshade_clearout with `clearout_met === true` (and not KO/hostile) that hides or walks him out.
- The locker tidy direct write (erb:814) is safe while the player is two rooms away; with R1 m5 left open (player in the lab), the clearout walk-out and the 6 s bench walk-in could overlap. Pre-existing, noted only.

### Check 6: the lobby wait (done)
Between the bench copy leaving and the beat, ATHENA is silent until he arrives. What the player sees: the bench copy crossing the lab and walking out through the lobby east door (L5), then the lobby copy walking in from offscreen, then a 3 s pause before the beat (erb:891). The builder's worst case (about 10 s bench walk plus 3 s) leaves out the walk-in from offscreen, so the gap can run past the 8 s limit with only walking on screen.
- **minor - lobby wait can exceed about 8 s with nothing said.** erb:2725, erb:891. Not live-proven here (no browser). Scenario-only shortenings: pass `speed` on the bench copy's walkOut at erb:2725 (npc-walk.js honours `opts.speed`), and cut the twin delay at erb:891 from 3000 to about 1500 ms. A short ATHENA ambient line on `ns_bench_walking` would also fill the gap, if a new voiced line is acceptable.

### Check 7: validator warnings and route count (done)
Validator at HEAD: 0 errors, 51 warnings (base 49). The two new ones:
1. agent_0x99_person hiddenIf with a ns_move event bringing her back. False positive: the hiddenIf stops holding once ns_move leaves 'locker', and `room_entered:break_room` done → setVisible true covers loads.
2. person-chat cutscene without onceOnly on the new `npc_arrived:nightshade_clearout` chat twin. Harmless: guarded by `clearout_outcome` '' and staying, arrival fires once per real walk, and a delayed fire with a chat open waits then drops.
The mole_identified onceOnly warning only changed its index list (new mapping 57).
Ink routes: `tools/run-ink-routes.sh --only m08` at HEAD gives 388 routes, 0 failed. The selection count is 388 at both base and HEAD (81 m08_routes files), and no route file was removed in the delta. The builder's 387 does not reproduce; no coverage lost.

### Check 8: route runner bare room_entered (done)
scripts/ink_runtime_check/m08_routes/route.js:244 now emits bare `room_entered` then `room_entered:<id>`, with `data.roomId`. That matches the engine order and payload (rooms.js:3813-3822). m08 has five bare `room_entered` mappings (ns_in_lobby x2, ns_in_break_room x2, the ns_tidy_hold clear), all reading only `data.roomId`. Older routes cannot be masked: before, those five never fired in routes; now they do, as they do in the game. The runner still does not model reload order or delay re-checks (pre-existing).

### m2 (test gap)
- **minor - the reload-mid-walk-in path has no test.** test/js/m08-px-lift-ownership.test.mjs (test 5). The walk stub never emits `npc_arrived` for `arriveIfPresent`, so a save taken mid walk-in (ns_at_desk false, record visible) is untested, and the test emits game_loaded after room_entered, the reverse of the engine. Fix: have the stub emit `npc_arrived` (how 'already') when arriveIfPresent is set on a visible NPC, add a save-mid-walk-in case, and emit game_loaded first.

## Counts and verdict
Blockers 0, majors 0, minors 4 (two pre-existing doubles, the lobby wait, the test gap). All R1 findings in scope and L1-L4 are closed by trace; L5/m5 left as stated, M4 out of scope.
Verdict: fit for live proof. The four minors can ride with it or follow.

Reviewer note: during check 7 I copied the base erb into this folder as an untracked temp file and then removed it with `rm -f`; it was never staged.
