# m03 office life, alignment pass: handover

Branch `feat/m03-office-life`, worktree `.claude/worktrees/m03-office`, base main `5b10c7ab1f`. Plan phase only; a Sonnet agent builds from `PLAN.md`. Brief: `tmp/handover/missions/briefs/m03_office_plan_opus55.md` (main checkout).

## Status (2026-12-16, build review R1 fixes, Sonnet)

Build review R1 was clean (B0/M0/m6, `BUILD_REVIEW_R1.md`). Fixes made:
- Finding 1 (recorded, no scenario change): the `behavior.hostile` block makes Ffion an authored fighter like Zainab and Yusuf (guard, poise, game-over Story offer; golden changed for that reason). Her mug is the deliberate at-post needs exception for a holding NPC (`.claude/skills/mission-office-life/SKILL.md:246`, the m02 `gary_mug` pattern). Written into PLAN.md 2.2.
- Finding 2: `ink/m03_closing_debrief.ink:587` "Not cleanly" now includes `or receptionist_attacked` (VAR declared at `:56`). No spoken line changed, no re-voice.
- Findings 3 to 6 and the first proof's corrections: `PROOF_RECIPE.md` rewritten as two runs for one Haiku agent each (Run A: steps 3 and 6; Run B: steps 4 and 5). Step 2 passed in the first proof (PROOF.md) and is not repeated.
- Step 2 margins (decision: soft target, met, no value changed). Measured in game 24437: coffee `expectedAwayMs` 18605 to 18732, cooler 28791 to 28890. The lock test compares `expectedAwayMs` with `lockIfAwayOverSeconds` 24 (`workstation-state.js:168`), so the distance to the threshold is 5.3 s (coffee) and 4.8 s (cooler). The 2.3 s and 1.8 s figures were distances to the recipe's bounds of 21000 and 27000 ms (the plan's 3 s target already subtracted), so the target is met with that much to spare. Real away (22.5 to 23.2 s coffee, 32.5 to 33.0 s cooler) is not what the lock reads. Zainab's and Yusuf's `useSeconds` stay as they are. Spread across the ten trips was under 130 ms.
- Plan 10.1 warning count now reads 15; plan 10.2 says what the 3 s margin is measured against.

## Status (2026-12-16, build agent): slices A and B built, static gates green, live proof recipe written

Built from PLAN.md in order. Commits: `e55a426693` (slice A: server-room tone, four chatter pool gates, `receptionist_attacked`, HaX text and `wh_staff_upset` mappings appended last at HaX indexes 83 and 84, credits "STRUCK" line), `e21efa7d7b` (slice B: Ffion's `needsHome`/`needsRooms`/`swivel`/thirst need, `behavior.hostile.leash`, `ffion_mug`), `c1a6f2529c` (m03 dungeon graph html and md regenerated, `combat_stats_golden.json` regenerated because Ffion moved from `defaultNpcs` to `hostile` with the default numbers, `m03-phase2-s2-mappings.test.mjs` HaX count 16 to 18). Then STORY_FACTS.md (row for `receptionist_attacked`, row 236 widened, one office-life note) and `PROOF_RECIPE.md`.

Static gates on the branch: validator 0 errors, 15 warnings (13 base, plus V4 on Ffion as planned, plus one new wiring warning: the two `npc_attacked:ffion_rees` mappings can pass together, which is intended; the plan counted 13 plus V4 only); lock and key diff empty; positions diff: only `ffion_mug` added; V1 summary: only Ffion changed (needs thirst, leash rooms, post `ffion_mug`); validator info lines: only the Ffion thirst line added; V6 34 clips, 0 uncached; ink compile 10 files, 0 failed; ink routes 1183, 0 failed; `check_mapping_index_drift.rb main` 0 failures (Ffion's seven mappings keep indexes 0 to 6); node tests on the m03, validator-office-life, combat-stats-golden, room-position-golden and ending-checks files pass. `tools/validate_office_life.rb` named in the brief does not exist; the script is `scripts/validate_office_life.rb` (V1 to V9 run through `scripts/validate_scenario.rb`). Live checks 10.2 to 10.6 not run: see `PROOF_RECIPE.md`. Next: a Haiku proof run from the recipe (port 3862), Sonnet checks its claims, write `LIVE_TRIPS.md`, `LIVE_FFION.md`, `LIVE_ATTACK.md`, `LIVE_TONE.md`, then the build review rounds (R1 on opus55). Rails-side tests (`tts_line_extractor_barks_test`, Rails goldens) were grepped, not run: they assert bark text only and V6 passed; the train check covers them.

### Earlier status (third agent): R1 settled, PLAN.md rewritten, plan review R2 next

R1 (B0/M3/m4) is settled; see "R1 outcomes" at the end. Measurements in `MEASURE_R1.md` (`d3745516c7`, Sonnet, port 3860, games 24422 to 24425, server and drivers stopped). `PLAN.md` is rewritten standalone with the measured numbers. Next: Sonnet delta R2 on the PLAN.md diff since `96900ff94b` plus `REVIEW_R1.md`; stop at the first clean round, R3 at most; then the build.

### Earlier status (second agent): PLAN.md written, plan review R1 next

`PLAN.md` is the standalone delta plan; its section 0 holds the analysis (cast classes, gaps checked on the base, story re-check, the lint decision). Gaps 3, 4 and 6 below were checked: story re-check found no contradiction; both stations carry `offWhen` and the plan adds pool gates anyway; room maps unchanged since 18 Nov but the needs engine moved, so trips are re-measured live. Extra gap found: a non-KO hit on Ffion set nothing (plan 4.1). Decided: Ffion gets an at-post thirst mug; room tone maps only the server room (no night variant in the engine); the ink:76 lint hit is a false positive, line kept, no re-voice.

Plan reviews: see "Review rounds" below. The second agent stopped at the context guard after commit `74c486d0cd`, before R1.

Next agent: (1) run plan review R1 on opus55 (fresh read-only reviewer; give it PLAN.md, the skill's reviewer checklist `.claude/skills/mission-office-life/SKILL.md:210` to `:218`, and the scenario; findings tagged B/M/m with file:line). Subagents here may be refused when writing report .md files; have the reviewer return findings in its reply and save them yourself as `REVIEW_R1.md`. (2) Fix every finding in PLAN.md, rewrite it standalone with no review references, fill the table below, commit by explicit path. (3) Sonnet delta R2 (diff plus R1 findings only); stop at the first clean round, R3 at most. Things to verify in review that this agent took from code reading, not a run: thirst plus `needsRooms` keeps Ffion off the coffee station (`npc-needs.js:1949` to `:2002`); pool object form keeps the TTS cache keys (V6 stays 0 uncached); `server_room` is reached through the hallway's north door.

(First agent's notes follow.)

### The key finding: m03 office life is already built and on main

- Plan: `docs/achitechture/M03_OFFICE_LIFE_PLAN.md` (sections: aim and tier, people, rooms, levers, openings, spoken lines, sync, field names, costs, test plan, dependencies, stages), plan reviews `M03_OFFICE_LIFE_PLAN_REVIEW_R1..R5.md`. Build slices 3 to 7 and build reviews R1 to R11 in this folder; last office-life commit `b70aff26fd` (18 Nov). The skill itself calls m03 its "second worked example".
- What is live (`scenario.json.erb:570` to `:950`): `officePresets: true`; `reception_coffee` (capacity 2, use 16 s, `offWhen: wh_staff_upset`, radius 360) and `hallway_cooler` in `main_hallway`; `zainab_laptop` readable workstation with `textVariants` (night, upset, locked, away-and-open) and Zainab's `habits.screen` (`lockIfAwayOverSeconds: 24`, measured: coffee trip stays open, cooler trip locks); Zainab Hussain and Yusuf Demir (awareness cast, own atlases with visemes), day-only, five hide mappings each, mapped breaks, one-way couplings, 4+4 pool lines each, three exchanges on Zainab (`ex_open_door`, `ex_tailgate`, `ex_client_sites`) gated on `wh_staff_upset`/KO globals, `npc_caught_at_post` bark, Yusuf's "Ffion? Ffion!" KO bark. Trouble globals on HaX at `:1428` to `:1438` (`zainab_attacked`, `yusuf_attacked`, `wh_staff_attacked`, `wh_staff_upset`, `wh_staff_witnessed`); KO credits lines near `:227` to `:231`; globals declared near `:2840`.
- Voicing: V6 shows 34 office-life clips, 0 uncached, barks included (`tmp/v6.txt` in the worktree, not committed).
- Lock and key structure vs the November baseline: unchanged except the `victoria_choice_made` task gained `skippedLabel: "she got away"` (story rework). Re-baselined.

### Stage 0 (this commit)

- Validator on `5b10c7ab1f`: 0 errors, 13 warnings. Office-relevant: cooler in `main_hallway` outside home room (Zainab, Yusuf: accepted in the Nov build, mapped break keyed on `previousRoom === 'main_hallway'`); V4 for both (attackable; E1 probe not recorded as passed; `scenarios/test_needs_attack` now exists on main, so the probe can run). Dialogue lint: `m03_npc_zainab_hussain.ink:76` "Not our clients. Not our business." flagged not-x-but-y (voiced line; a change needs the owner's re-voice yes).
- `v1_summary_base.txt` (12 NPCs; was 10 in Nov: Danny and others added by the story rework), `baseline_locks.json` (7 lock nodes, 0 gates), `positions_base.txt` (40 rows), `validator_info_lines.txt` (17 lines) rewritten on this base.

### Gaps found so far (the delta PLAN.md should cover)

1. **Room tone** (skill slice 8) never done: no `roomTone` in m03. m02 shape: `"roomTone": true, "roomToneTypes": {...}` (`m02 scenario.json.erb:706`). Map `room_zds_reception` and the hallway/office types; check `room-hearing.js` profiles. Night variant: quiet.
2. **D78/D84 story-safe movement**: not considered in Nov (D84 is 17 Nov). Cast classes from V1: Ffion (key source, `itemsHeld`: holding, not free), Victoria (key/card source, walks), Terry (patrol, guard: never), Danny (task, walks), HaX/cutscene/phone records (never). Likely "none free". m02 parity option: an at-post-only need for Ffion (a mug on the reception desk, never leaves her post, like m02's `gary_mug`); check her atlas for `pose_drink_*` and that the RFID clone range and her `conversation_closed` break trigger are unaffected. Optional, decide in the plan.
3. **December story re-check** of all 34 lines and the laptop text against `STORY_FACTS.md` (Phase 2: Sterling clock/escape, Terry walks, Danny's office and choice, ZDVM carry-over). Specific: Yusuf "Is Danny back from client sites yet?" (Danny's afternoon whereabouts), laptop "after-hours lot ... pizza boxes", and whether any Phase 2 beat now happens by day while the pair is visible (Victoria "walks" class: where and when).
4. **Pool gates (V12 / NPC_NEEDS_SYSTEM 5.6a)**: pools have no `requireGlobal`; silence after trouble relies on `offWhen` on the coffee station. Confirm `hallway_cooler` carries the same gate; otherwise plan pool gates `{ "wh_staff_upset": false }`.
5. **E1 attack probe** on Zainab and Yusuf (moving, seated, leaving through the door) to clear V4.
6. **Live re-measure** of trip times and the 24 s lock threshold if reception or hallway dressing moved since 18 Nov (`git log --since=2026-11-18 -- ` the m03 room maps and dressing).
7. **Docs**: no PLAN.md, LOG.md or SPOKEN_LINES.md in this folder; the delta PLAN.md should be standalone and point to the November plan for what is built.

## Next steps

1. Check gaps 3, 4 and 6 (STORY_FACTS read by section; scenario_grep for `hallway_cooler` block near `:1895`; git log on room maps).
2. Write `ANALYSIS.md` (short, delta) and `PLAN.md` (m02 section order; tier stays 2; lock/key diff expected empty).
3. Plan review R1 on opus55, then Sonnet deltas; stop at the first clean round, R3 at most. Set `model` on every Agent call.

## Review rounds

| Round | Model | B/M/m | File |
|---|---|---|---|
| R1 | opus55 | B0 / M3 / m4, all settled | `REVIEW_R1.md`, measurements `MEASURE_R1.md` |
| R2 | sonnet (delta) | pending | |

## Open owner calls

None blocking the build. Notes for the owner (not acted on):
- The witnessed-KO HaX text "before anyone rings Sterling" has no in-world follow-through by day (`wh_staff_witnessed` feeds only the debrief and credits). A Sterling reaction would be a story change.
- `E1_PROBE_PASSED` (`scripts/validate_office_life.rb:44`) is still false although `test_needs_attack` passed its beats; flipping it is a global validator call, so V4 stays a warning on every mission.
- A time-of-day room tone (night variant) would let reception and the offices carry a day bed; engine idea.
- Settled this pass: the ink:76 lint hit is a false positive (doubled refusal, no correcting half); line kept, no re-voice.

## R1 outcomes

| Finding | Resolution (PLAN.md section) |
|---|---|
| M1 Ffion's thirst numbers; needs clock not measured | Measured 1.00 needs-min per real min, throttled and unthrottled. Thirst now 45/4/35: first sip measured at about 2.5 min, then every 7.5 min. 10.3 checks restated in real minutes (0 "The needs clock", 2.1, 10.3) |
| M2 no hostile leash on Ffion | `behavior.hostile.leash: true`, default chaseRange as Zainab and Yusuf (neither sets one). No mapping index moves. Live check 10.4 step 6: she stops at the hallway door; KO and badge pickup in reception_lobby (2.2, 10.4) |
| M3 mug placement not measured | Prototype-measured: `dirty_mugs1` (not drinkable, not on the reception Tiled map) at (6.55, 2.7) elevation 16, useFrom (0.716, 1.98), approach cell 4.08 px from her centre (useFrom branch; elevation 0 took the sprite-edge branch, 14.9 px off). Drift 0.43 px, no npc_left_post, sub-second at-post `returning` only. Check reworded to allow that; fallback kept: re-measure once, else drop 2.1 (2.1, 10.3, 11) |
| m4 a hit short of a KO leaves no trace | New global `receptionist_attacked` (monotonic), HaX text "Hands off the receptionist. She's a bystander." (written, not voiced), credits line `receptionist_attacked && !receptionist_ko`; the day `wh_staff_upset` writer split into its own mapping; sync budget updated (4.1, 7) |
| m5 thin room-tone check | 10.5 now asserts the server bed starts in server_room and not in main_hallway, no reception bed by day, the coffee startSound plays, no bed in other rooms at night; 3.2 says why `meeting` is not used (its bed is null) |
| m6 mapping indexes | Ffion's seven mappings keep indexes 0 to 6; HaX's two new mappings go last; `check_mapping_index_drift.rb main` is a pass condition (4.1, 10.1) |
| m7 no offWhen on ffion_mug | `offWhen: "wh_staff_upset"`; hidden, KO'd and hostile NPCs are not ticked for use (`isAvailable`); a night hit leaving her sipping later is accepted (2.1, 10.3 step 8) |
