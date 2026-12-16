# m04 office life: delta pass handover

## 16 Dec: Vance's mug DROPPED (option B)

Option A (seat Vance at his desk chair) was not taken. The atlas has `sit_*` frames, but the sofa (tmj id 15) leaves a 14 px gap in front of the chair, so no front talk cell exists; a seated NPC sipping a desk mug (the desk's own cup is room-map dressing, tmj table_items id 24, left alone) has no precedent in m02/m03 (both stand) and cannot be proved without a browser; and the kettle pair, RFID clone, keycard talk and alarm routes would all need a live re-measure. Removed `vance_mug` and Vance's `needsHome`/`needsRooms`/`swivel`/`needs` block (nothing else referenced them). Validator now 0 errors, 40 warnings (the V4 for Vance went). `DELTA_PLAN.md` 2.1 and `DELTA_PROOF_RECIPE.md` (Run M, A1, A2, B2, C2.3, T3) updated. Vance spawn unchanged, grid (5,7), world (160, 480).

Branch `feat/m04-office-delta`, worktree `.claude/worktrees/m04-office`, base main `4fac7e4f53`. Brief: `tmp/handover/missions/briefs/m04_office_delta_plan_opus55.md` (main checkout). Scope: a DELTA plan to the m02/m03 standard after the December story rework. Not a rebuild. Plan phase only; a Sonnet agent builds.

## Status (agent 3, Sonnet build): BUILT; live proof pending

Commit `7ad961e63f` (scenario, STORY_FACTS, regenerated dungeon_graph.html/.md, `test/js/m04-office-delta-credits.test.mjs`, one assertion update in `m04-side-npcs.test.mjs`), then the recipe and docs commit. Built in plan order: Vance's at-post mug (2.1), room tone for `room_aes_control` and `room_aes_plant` (3.2), pool gates on Ibrahim and Joanne (6.1), globals `office_staff_attacked`, `robert_vance_attacked`, `night_crew_struck`, nine HaX mappings appended last (4.1 to 4.3), `koImmune` on `dee_tied`, `gareth_price`, `dee_bay`, `sam_whitlock`, three credits lines, stale kettle-gate comments fixed (3.3). The `ex_not_on_the_rota` line was already fixed, docs only.

Gates: ink compile 14 ok, 0 failed; validator 0 errors, 41 warnings (base 37 + 1 expected V4 for Vance + 3 "two onceOnly handlers on the same event pair" notes for `npc_attacked:ibrahim_diallo`, `joanne_pell`, `robert_vance`; plan-dictated, the existing mapping sets `aes_staff_off`, the new one sets the new global); `check_mapping_index_drift.rb main` 0 failures; `run-ink-routes.sh` 1183 routes, 0 failed; credits test 8/8; affected m04 node tests 216 pass after the assertion fix; room-position and combat-stats goldens unchanged and passing. Golden grep: only `m04-side-npcs.test.mjs` needed an edit (it asserted every mapping after the Relay-down one was `door_unlocked`); no Rails golden matches. `dungeon_graph.json` unchanged (lock/key structure the same).

Deviations and open points:
- Mug position (6.25, 4.94), `useFrom` (-1.484, 1.844) is an ESTIMATE from the room tmj (no browser allowed). Run M in `DELTA_PROOF_RECIPE.md` measures it; the drop rule applies.
- V6 (`rake app:break_escape:tts:office_lines`) not run (needs rails and the DB). No spoken lines changed, so nothing new to voice.
- Story stream: Vance's ink does not react to a non-KO hit; Gareth Price's voice (Schedar) is shared with the guard.

Files: `DELTA_PROOF_RECIPE.md` (runs M, A1, A2, B, C1, C2, C3, T, W), `DELTA_SPOKEN_LINES.md`. Live records go to `DELTA_LIVE_<run>.md`.

## Status (agent 2): DONE. DELTA_PLAN.md reviewed clean at R3; ready for the Sonnet builder

Agent 2 checked the open items: room maps unchanged since 5 Dec (empty git log); `E1_PROBE_PASSED` still false (V4 stays a warning); November open items all landed (L8 `8eab4897a6`, KO playthrough `e9de2be1a1`, voicing 30 clips 0 uncached by the rake task, the rota line already reads "I'm on nobody's list."); kettle gate change is `7b2d86a8c7` (18 Nov), kept, comments fixed. Validator on base: 0 errors, 37 warnings. New gap found: the S2 crew are punchable with no KO trace (plan 2.3/4.3, koImmune). R1 (opus55): 0 B / 3 M / 7 m, all taken (`DELTA_REVIEW_R1.md`); Vance leash dropped. R2 (Sonnet delta): 0 B / 1 M / 0 m, taken (`DELTA_REVIEW_R2.md`): a hit Vance may chase, kept as base behaviour. R3 (Sonnet delta): 0 B / 0 M / 1 m, clean, minor taken (`DELTA_REVIEW_R3.md`). Story-stream notes: Vance's ink does not react to a non-KO hit; Gareth Price's voice (Schedar, `sc:2769`) is the security guard's voice too.

## Status (handover 1: context limit reached during the read)

Reading done; no `DELTA_PLAN.md` yet; no review rounds run. The next agent writes `DELTA_PLAN.md` from the findings below (use `scenarios/m03_ghost_in_the_machine/office_life/PLAN.md` as the section template, and its `PROOF_RECIPE.md` as the proof-run template), then runs R1 on opus55.

Read so far: the brief; `tmp/handover/be0/AGENT_RULES_1212.md`; `tmp/handover/OFFICE_LIFE_SKILL_DIGEST.md` (main checkout, gitignored; the brief's `docs/` path does not exist); m03 `PLAN.md` and `PROOF_RECIPE.md`; m04 `office_life/PLAN.md` and `HANDOVER.md`; m04 `STORY_FACTS.md`; the office-life parts of `scenario.json.erb`. Not yet read: m03 `HANDOVER.md`; the m04 ink of the two newcomers; the new crew NPC records; the skill's SKILL.md sections on D78/D84 and V4/V12.

## Findings so far (line numbers are `scenarios/m04_critical_failure/scenario.json.erb` on 4fac7e4f53)

1. **Room tone: gap applies.** `officePresets: true` at `:630`, no `roomTone`/`roomToneTypes` anywhere. Room types: `room_aes_reception` (`:634`), `room_aes_ops` (`:1811`), `room_aes_control` (`:1926`), `room_aes_workshop` (`:2015`), `room_aes_security` (`:2176`), `room_aes_hall1` (`:2267`), `room_aes_hall2` (`:2515`), `room_aes_plant` (`:2871`), `room_aes_dock` (`:3154`). Candidates to weigh: `server` for SCADA/halls/plant, `reception` for reception, `office` for ops. Night setting (04:05): m03 kept office rooms unmapped at night; check `public/break_escape/js/data/room-tones.json` profiles before choosing.
2. **Cast has changed since the November build.** Story rework S1/S2 (c5311a97bb, 14 Dec) added crew records and twins: `dee_tied` (`:1958`, SCADA room), `operative_cipher` (`:2307`), `operative_relay` (`:2580`), `relay_hunter` (`:2677`), `voltage_floor` (`:2734`), `gareth_price` (`:2765`), `dee_bay` (`:2786`), `sam_whitlock` (`:2807`), all in the halls; ink `m04_npc_gareth_price.ink`, `m04_npc_dee_okafor.ink`. STORY_FACTS section 3 does not list Gareth, Dee or Sam yet. They need a D78 class row each (expected: plot-located / cutscene-like crew, no needs). The November plan's section 2A cast table is stale.
3. **Holding NPCs:** Vance holds `vance_level1_keycard`, pinned by "I can't leave the desk". An at-post need (m02 `gary_mug`, m03 `ffion_mug`) is possible only if a mug-type source sits within `HOME_EPS` of his post `{x:5,y:7}` (`:1826`) and is private to him; the guard is a LOS witness (no). Decide and measure; fallback is no change.
4. **Kettle gate changed in the story rework.** `agent_0x99` now has a fourth kettle mapping at `:1544`: `guard_admitted` opens `ops_kettle_off` (no Vance or card condition), and Ibrahim has a new first mapping at `:1736` (`guard_admitted`, 12 s, caffeine 20). So the kettle opens as soon as the guard admits the player, which undoes the November reason (Vance's meeting and the clone stay private, November PLAN 2.7). The comment at `:1912` ("Off until Vance is met and his card is in hand") and the ERB comment at `:1537` are stale. Find the commit that added it (`git log -S'guard_admitted' -- scenarios/m04_critical_failure/scenario.json.erb`) and its reason before deciding; at least fix the comments and re-check that the pair at the kettle cannot stand in the clone talk spot.
5. **Pool gates (V12): gap applies.** Both pools are plain lists (Ibrahim `:1722`, Joanne `:1765`, five lines each) with no `requireGlobal`. Stations use `offWhen` (`reception_cooler` `aes_staff_off` `:1804`; `ops_kettle` `ops_kettle_off` `:1919`). Gate both on `{ "aes_staff_off": false }` (declared `false` at `:3571`), as m03 6.1.
6. **Attack reactions: gap applies.** `npc_attacked:ibrahim_diallo` / `joanne_pell` (`:1545`, `:1546`) only set `aes_staff_off`. No own global, no HaX text, no credits line short of a KO (credits `:240` reads only `ibrahim_ko || joanne_ko`). The non-struck partner barks (`:1739`, `:1775`). Add `office_staff_attacked` (or per-person globals), one HaX text once, a credits line conditioned `attacked && !ko`, appended last on `agent_0x99`. Run `tools/check_mapping_index_drift.rb main`. V4/E1 probe status still to read (`scripts/validate_office_life.rb` `E1_PROBE_PASSED`).
7. **Story re-check (gap 3).** STORY_FACTS section 9 item 9 flags `ex_not_on_the_rota` "Inductions today. Nobody knows I'm in." against Joanne's "Robert said I could use the sofa"; suggested "I'm not on anyone's list." Check the ink at head (commit b7f562245f touched an Ibrahim exchange line) and the barks at `:1738`, `:1739`, `:1774`, `:1775` against STORY_FACTS section 4 ("Joanne has Robert's leave to use the sofa and his word to keep out of the halls"). A changed voiced line needs re-voicing (allowed without asking from 22 Nov, per memory).
8. **Room maps (gap 6):** not yet checked. Run `git log --since=2026-12-05 --oneline -- public/break_escape/assets/rooms/room_aes_*`. m04 has no screen-lock habit (no workstation), so only trip times and the kettle and cooler cells matter if a map changed.
9. **Docs (gap 7):** November `HANDOVER.md` is stale: branch `build/ol-m04`, open items from 18 Nov (KO-route playthrough, L8 Restart, voicing of 24 clips). Check which landed (git log for `ibrahim_diallo` TTS clips, `LIVE_PROOF_8.md`/`LIVE_PROOF_9.md`) and say so in the delta plan's docs section; do not overwrite the November files.

## Lessons to put in the plan (from the brief)

Small proof runs (2 to 4 checks each, Haiku) plus one Sonnet walkthrough; barks read from `window.__test.combat.barkLog()` or `window.npcWorldBubbles.log`, never `drain`; a pass needs one false-to-true change, not exactly one event; hit NPCs with `behavior.hostile` fight back about every 2 s, so leash; new eventMappings go last.

## Files of this pass

- `DELTA_HANDOVER.md` (this file)
- `DELTA_PLAN.md`, `DELTA_REVIEW_R<n>.md` (to come)

## Owner calls

None found so far.
