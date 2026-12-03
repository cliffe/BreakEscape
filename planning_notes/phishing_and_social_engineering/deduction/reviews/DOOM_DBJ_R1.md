# Doom DB-J review, round 1: `7513c403d` "Doom DB-J: hostile statsWhen"

Spec: `DOOM_BAR_DESIGN.md` §4.1, the DB-J row (§7), DB19 (§6), DT4. Reviewer: read-only, no code edited, no live games.

## Verdict: CLOSED (0 blockers, 0 majors, 5 minors)

## Proof run (Node 22, `bin/test-js`)

- `npc-hostile-stats-when`, `npc-hostile-config`, `combat-input`, `combat-room-rule`, `deduction-fight-gate`, `deduction-fight-gate-combat`, `doom-model`, `doom-bar`, `doom-bar-ui`, `validator-doom`, `validator-schema-known-keys`: 11 of 11 PASS.
- The other nine files the commit touched (`engine-fixes-round6`, `hostiles-hidden-music`, `npc-hostility-persistence`, `npc-ko-drop-retry`, `npc-ko-immune-and-door-event`, `npc-ko-sync-soon`, `npc-respawn-reset`, `unlock-r1-ux`; `npc-hostile-config` and `combat-room-rule` are counted above): 8 of 8 PASS.

## Checked and correct

1. **Applied at turn-hostile and on restore.** `configuredHostileStats` (`npc-hostile.js:52-68`) feeds all four call sites: `setNPCHostile` creating a state (`:275`), `setNPCHostile` on an existing state (`:280`), `applyRestoredStats` (`:245`) and `announceRestoredHostile` (`:259`). `npc-behavior.js:747-749` copies the key, as §4.1 requires (`parseConfig` rebuilds `hostile` from a fixed list). Both restore callers (`npc-behavior.js:675`, `:684`, `:486`) pass the behavior config, which is what the function reads.
2. **HP handling on a reload that reads a different row.** `restoreHostility` first sets the saved `hp`/`maxHP` (`:197-199`), then `applyHostileStats` (`:77-85`) runs with the new max.
   - Unhurt (`hp >= max`): takes the new max (full to full, no gain).
   - Hurt: keeps its HP, capped at the new max. Moving to a higher max does not heal. Moving to a lower max cuts HP to at most the new max, never below 1 from this code, so no instant death.
   - KO: skipped by `!state.isKO`, so HP stays 0.
   - Load order is right: `gameState.globalVariables` is filled and the saved globals merged (`game.js:1765-1793`) before `restoreHostility` (`game.js:2213`) and before any behavior exists. A restore does not read an empty globals object.
3. **Globals source.** `window.gameState.globalVariables` is the store `applyServerWrites` and every other client reader use (`state-sync.js:390`, `game.js:94`). `evaluateGlobalCondition` is the same evaluator the scenario timers use, and it fails closed (a bad or missing condition is false).
4. **Key absent, base path unchanged.** `matched` stays `{}`, and the `find` list `[matched[key], fromBehavior[key], config?.[key]]` degrades to the old `[fromBehavior[key], config?.[key]]`. `statsWhen: undefined` from `parseConfig` is harmless. The test's DT4 row (`foe5`, `foe6`) pins this, and the unchanged 8 files above pass.
5. **Harness stubs.** All 12 files that load `npc-hostile.js` through data URLs now inline the real `utils/global-condition.js`. That file has no imports (checked), so nothing it needs is stubbed out, and the evaluator is real rather than a no-op. The `.split("'../utils/global-condition.js'")` string matches the single-quoted import exactly, so the replacement does take effect. `npc-sprites.js` stays a stub as before, and `interaction-walls.js` is real in the new test. `validator-schema-known-keys` only reads text. I found no file that loads `npc-hostile.js` and was missed (grep of `test/js`).
6. **DB19 warnings.** Each message matches the code: not a list, no condition string (also blank), no positive numeric stat. The validator test covers all three, plus a well-formed row that raises nothing.

## Minor findings

**m1. A foe can be healed by a fall then a rise (`npc-hostile.js:77-85`).** Scenario: a foe at 150/200 (level 85). A later `setNPCHostile(id, true)`, a reload, or a reveal re-reads the condition at level 55 and the max becomes 120, so HP is cut to 120 and it counts as unhurt (`currentHP >= maxHP`). When the level climbs back to 85 and the stats are re-applied, it becomes 200/200: a free heal. It needs the level to fall, which §4.1 says is rare, and the design accepts a re-read after a rise. Not a defect against the spec, but the test comment ("accepted") does not mention this one. Suggest either a one-line note in §4.1 or tracking "damage taken" instead of "unhurt".

**m2. Untested restore HP cases (`test/js/npc-hostile-stats-when.test.mjs:81-93`).** The restore test uses a saved entry with no `hp`/`maxHP`, so the hurt-foe and lower-max cases in point 2 above are correct by reading but not pinned. Suggest one test: `restoreHostility({ foe: { hostile: true, ko: false, hp: 100, maxHP: 200 } })`, then a level that selects a 120 row (expect 100/120), and one with no match (expect 60/60 cap).

**m3. DB19 does not check that the condition parses, or where the key sits (`scripts/validate_social/doom.rb:735-758`).** `evaluateGlobalCondition` returns false for any form it does not know, so `"doom_level >= 60"` (no `globalVars.`) or `"globalVars.a == 1"` passes DB19 and silently never matches. `each_hash` also accepts `statsWhen` on any hash (the existing test mutates `rooms.hall.objects[0]`), while the engine reads only `npc.behavior.hostile.statsWhen`; a misplaced key raises no warning. Also, a row with a typo key (`maxHp`) plus one valid key passes. The strict grammar helper already exists (`parseActionCondition` / `action_condition_problem`); reuse it, or at least require `globalVars.` in the string.

**m4. Schema accepts more than valid shapes (`scripts/scenario-schema.json:5682-5695`).** It accepts an empty `condition` string (no `minLength`), negative or zero stat numbers (no `minimum`; the engine drops them, the validator catches them only as "changes nothing"), and unknown row keys (no `additionalProperties: false`). It does reject a non-array `statsWhen`, a row with no `condition`, and non-number stats. This is in line with the loose neighbours (`maxHP`, `attackRange` carry no `minimum` either), hence minor. Adding `"minLength": 1` and `"exclusiveMinimum": 0` is cheap.

**m5. Design doc left inconsistent (`DOOM_BAR_DESIGN.md`).** (a) The DB-J row at line 1223 has a stray extra `|` ("...without the key| **Done..."), so it renders with 6 cells in a 5-column table; the "Done" note needs its own sentence in the Proof cell. (b) Stale text still says `statsWhen` is not available: line 105 ("`statsWhen` is not in v1"), line 1033 ("**`statsWhen` is not in v1.**"; §4.1 also still says DB-J "would add"), line 1255 ("v1 has no `statsWhen`"), and line 1356. Line 6 of `validate_social.rb:75` and `doom.rb:6` comments still call `statsWhen` an inert trigger, which is fine. The D8 line 1085 invariant still reads correctly.

## Counts

Blockers 0, majors 0, minors 5. Verdict CLOSED.

## Fixes (round 1)

- **m1.** Accepted as intended, no code change. `DOOM_BAR_DESIGN.md` section 4.1 now says a fall then a rise heals an unhurt foe (an unhurt foe takes the current max whenever stats are re-applied); the test comment points there.
- **m2.** Two tests added to `npc-hostile-stats-when.test.mjs`: a hurt foe restored with saved hp 100 / maxHP 200 keeps 100/200 under a 200 row; a lower max caps HP (150 saved, row max 120 gives 120; no match, base 60 gives 60, never 0).
- **m3.** DB19 (`scripts/validate_social/doom.rb`) now also warns when a row's condition is not read by the client's `evaluateGlobalCondition` rules (mirrored term by term: `!`, `===`/`!==`, `globalVars.x OP value`, bare `globalVars.x`, joined by `&&`/`||`), when a row has an unknown key, and when `statsWhen` sits anywhere but `npc.behavior.hostile`. `validator-doom` tests moved onto an NPC fixture and gained cases for a bare name, `==`, a stray `&&`, a typo key, a misplaced key (object, and `behavior` without `hostile`), and a clean row with `&&`/`||`/`!`.
- **m4.** Schema: `condition` has `minLength: 1`, the four stats `exclusiveMinimum: 0`, and rows `additionalProperties: false`. `scenario_schema_test` and `scenario_schema_boot_test`: 14 runs, 0 failures.
- **m5.** `DOOM_BAR_DESIGN.md`: stray `|` in the DB-J row removed (the table has 4 columns; the note joins the Proof cell); the four stale "not in v1" lines (105, 1033, 1255, 1356) and the "would add" wording in section 4.1 now say DB-J landed; the DB19 row lists the new checks.
