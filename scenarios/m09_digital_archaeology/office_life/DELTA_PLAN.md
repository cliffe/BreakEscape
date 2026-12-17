# m09 office life: delta plan to the current standard

Mission `m09_digital_archaeology`. Branch `feat/m09-office-delta`, worktree `.claude/worktrees/m09-office-delta`, base main `93d73a95ee` (branch head at plan time `3b1c0a8c4b`, Train 985). A Sonnet agent builds from this plan. Line numbers are `scenarios/m09_digital_archaeology/scenario.json.erb` at plan time; re-find them with `tools/scenario_grep.rb` (or the Read tool for the ERB header, which scenario_grep masks) before each edit.

m09 office life is already built: November `PLAN.md` (Tier 0 for people plus `"roomTone": true`, no `roomToneTypes`), build reviews closed (`HANDOVER.md`), key live at `:609`. The December story rework (S0 to S10, wipe race, Tran hostile on refusal, Old Coyote's sight challenge off once the race starts) came after it. This plan adds only what the current m02/m03/m04/m05 delta standard asks for and m09 lacks. Everything not named here stays as it is.

## 0. Analysis

### What is live and stays

| Item | Where |
|---|---|
| `"roomTone": true`, no `roomToneTypes` | `:609` |
| Authored loops, all `server_room_ventilation`: open stacks 0.15, server closet 0.4, restricted stacks 0.4, cage 0.5, tape room 0.35, salvage cage 0.6 | room blocks (`:1468`, `:1657`, `:2046` ...) |
| No needs NPC, no objects with affordances, no chatter, no exchanges, no `officePresets` | V1 summary, `delta_v1_summary_base.txt` |
| KO globals and texts: `noor_ko` (`:1400`), `old_coyote_ko` (`:1495`), `archive_guard_ko` (`:1582`); HaX `npc_ko:sorensen` (fate, save, texts), `npc_ko:old_coyote` "I asked you not to.", `npc_ko:noor_haddad` "She files deeds, 0x00.", `npc_ko:jesse_tran` sets `tran_outcome` (`:289` to `:311`) | ERB header `hax_maps` |
| Credits per person with first-match clauses (`closing-sequence.js:72`): Noor `:726` to `:731`, Old Coyote `:732` to `:736` | `:699` onwards |

### Cast classes (D78) on the base

From `--office-summary` (V1) on the base, saved as `office_life/delta_v1_summary_base.txt` (22 records; the November count of 21 predates `tesseract_line`).

| NPC | Class | Hostile block now | This pass |
|---|---|---|---|
| Noor Haddad | holding (`itemsHeld` staff card, `rfidCard` clone source), task (`taskOnKO meet_the_clerk`), bystander | yes, no leash (`:1402`) | leash (2.2), hit recorded (4.1) |
| Cody Old Coyote | holding (dock office key), patrol, sight challenge, bystander | yes, no leash (`:1511`) | leash (2.2), hit recorded (4.1) |
| Margaret Sorensen (`sorensen`) | holding (stacks card), story-critical antagonist at the shredder | yes, no leash (`:2073`) | leash (2.2) only |
| Jesse Tran | story antagonist, the "only force will" fight, wipe-race obstacle | yes | none (2.3) |
| Lyle Dillard (`archive_guard`) | story fighter, turns hostile by his own ink tag | yes | none (2.3) |
| `sorensen_hatch`, `sorensen_door`, `alpha_recording`, cutscenes, phones | never | n/a | none |

No NPC is free.

### Gap list (brief items 1 to 7, checked)

1. **Room tone: no change.** Set and built in November. m02 maps a kitchen (`kitchen`) and an IT office (`quiet_office`); m09 has neither an occupied office nor a kitchen. The December rework added no room (still 11) and changed no `ambientSound` (`git log -S ambientSound --since=2026-11-21` on the scenario: no hits). Mapping the loop rooms to `server` adds nothing (step 1, own loop, wins); mapping `front_desk`, `staff_passage` or `sorensen_office` to any office profile would play an occupied-office murmur in an archive the director has emptied (`noor` "We're closed."). The validator's warning "roomTone is true but no room resolves to a room tone profile" stays accepted (31 warnings on the base). The November listen check (Q3) and the front desk and staff passage silence readings are still open in `HANDOVER.md`; they are not this pass's work.
2. **At-post need: none (recommended call).** Noor is the only holding NPC who stands still in a room with drink sources, but she stands mid-floor "by the trolleys" (`:1364`, `:1407`), not at a desk, and her clone choice reads that spot ("Lean in over her list"). A mug there would sit on a trolley or the floor beside her, which is exactly how m04's `vance_mug` failed its live shots and was dropped (m04 `DELTA_PLAN.md` 2.1). Old Coyote patrols (a needs NPC may not patrol); Sorensen is fixed at the shredder feed. The November `QUESTIONS.md` Q2 already declined Noor's cooler trip. No needs key is added.
3. **Spoken lines against the December STORY_FACTS: nothing to re-check.** m09 has no office-life pool, exchange, bark, habit or readable workstation. The one new text (4.1) was checked against `STORY_FACTS.md` section 4: HaX already told the player the guard is "Not ours, not theirs" and, on his knock-out, says "I asked you not to."; Noor "files deeds". The new text claims no event that does not happen.
4. **Pool gates (V12): not applicable.** No chatter pools and no stations.
5. **Attack reactions: the real gap.**
   - A hit on Noor or Old Coyote short of a knock-out sets nothing: no global, no HaX text, no credits trace.
   - Neither has a leash. Both already have `behavior.hostile`, so a punched one chases the player through doors anywhere (`hostile-config.js:77` to `:82`; unleashed NPCs ignore `chaseRange`). A knock-out away from the post drops Noor's staff card or Old Coyote's dock office key in another room. Old Coyote chasing through the open stacks' doors can follow into the reading room, the dock or the server closet, including during the wipe race.
   - Sorensen likewise has no leash: punched, she can follow the player out of the cage, and her stacks card drops wherever she falls.
   - V4 (attack probe, `E1_PROBE_PASSED`) does not apply: m09 has no needs NPC, so V4 has nothing to warn on. The live runs in 10.2 are the evidence.
6. **Room maps since the build:** one commit, `8fbbb841ad` (rubber stamp one tile west at the hatch counter). m09 has no trips and no screen-lock threshold, so there is nothing to re-measure. No live measurer is needed for planning.
7. **Docs:** November `HANDOVER.md` and `PLAN.md` are current for room tone but predate this pass; they get a pointer to the DELTA files, not a rewrite (11, step 5).

## 1. Aim and tier

Tier 0 for people stays, with room tone. Aim: a punch on archive staff counts, and every holding NPC who is punched stays at their post. Changes:
- leashes for Noor, Old Coyote and Sorensen (2.2);
- a hit on Noor or Old Coyote is recorded (and cleared again by a Restart), gets one HaX text and a credits clause (4.1);
- live checks (10).

The lock and key structure does not move. No new rooms, NPCs, objects, ink or voiced lines. One HaX text (written, not voiced), two credits clauses, six HaX mappings. VM flags stay required. `mission.json` stays `"playtest": "not_ready"`.

## 2. People

### 2.1 No needs

See gap 2. No `needs`, `needsHome`, `needsRooms` or object.

### 2.2 Leashes

Add `"leash": true` inside the existing `behavior.hostile` object of:
- `noor_haddad` (`:1402`): `{ "chaseSpeed": 70, "attackDamage": 3, "pauseToAttack": true, "leash": true }`
- `old_coyote` (`:1511`): same addition. Two cases:
  - On his normal round he is a single-room patroller, so the engine leashes him to his route (nearest waypoint, `npc-behavior.js:1340`), not his spawn; `test_leash_patrol` covers that engine path.
  - After flag 1 on the `m01_maya_ko` branch (`:1548-1559`), `patrolOverride` sends him to the tile (3.5, 4.2). On arrival the engine sets `patrol.enabled = false` and `homePosition` to that tile (`npc-behavior.js:4284`, `:4299`), so a struck Coyote leashes as a stationary NPC and walks back to that tile beside the reading-room door, which is where the plot wants him. His credits clause (4.1) says "on his shift", which is true in both cases.
- `sorensen` (`:2073`): same addition.

No `chaseRange`; the default comes from `combat-config.js` (400 px). A leashed NPC gives up past that range or when the player leaves its room and walks home, so a knock-out happens in its own room, where the item drops and HaX's relays expect it. Old Coyote's waypoints run from x 5 to 17 tiles, so 400 px from the nearest one covers the whole open stacks: in practice his leash only stops him at the doors. Compared with the base, where a struck Coyote follows into the server closet, the wipe race cannot get harder, and a race knock-out Restarts him calm (4.1). A chase inside the stacks during the race is not a regression. All three already have a `behavior.hostile` block, so none changes from bystander to fighter: guard, poise and damage are unchanged. `test/fixtures/combat_stats_golden.json` carries a `leash` field and entries for all three; regenerate it the way the golden test's header says and check that the only diff is `leash` false to true on these three.

A punched NPC stays hostile (base behaviour): Noor's clone talk and Sorensen's cage talk close until a restart. The leash closes no route that was open before: Noor's card still drops on a knock-out (route A), and route B to the reading room does not need her.

### 2.3 Left out on purpose

- **Jesse Tran**: the fight is the story's own choice ("Only force will.", S3b) and the wipe race was tuned with a hostile Tran on the route (LP-3). A leash would change race balance; that is a story call, not office life. Noticed, not acted on.
- **Lyle Dillard**: turns hostile by his own `#hostile:archive_guard` line; a story fighter.
- Neither gets a struck global, text or credits clause.

## 3. Rooms and objects

No change. The positions diff against `positions_base.txt` must be identical.

## 4. Levers

### 4.1 A hit on archive staff counts

Two new globals, declared `false` beside `"noor_ko": false` and `"old_coyote_ko": false` (`:2846`, `:2847`): `"noor_struck": false`, `"old_coyote_struck": false`.

Append six entries to the **end of `hax_maps`** in the ERB header: after the last `hax_maps <<` (the 15 s uplink pointer, `:545` to `:546`) and before `rec_maps = []` (`:548`). Never insert earlier: the server keys handlers by index. `text_map` (`:113`) sets `onceOnly` by default and puts the message in `sendTimedMessage`.

```ruby
# Office-life delta (office_life/DELTA_PLAN.md 4.1): a hit on the two archive staff is recorded,
# with one HaX text whoever is hit first, and a Restart clears the record. Appended last (mapping indexes).
hax_maps << { "eventPattern" => "npc_attacked:noor_haddad", "cooldown" => 0,
              "condition" => "globalVars.noor_struck !== true", "setGlobal" => { "noor_struck" => true } }
hax_maps << { "eventPattern" => "npc_attacked:old_coyote", "cooldown" => 0,
              "condition" => "globalVars.old_coyote_struck !== true", "setGlobal" => { "old_coyote_struck" => true } }
hax_maps << text_map("global_variable_changed:noor_struck", "value === true && !globalVars.old_coyote_struck",
                     "Leave the staff alone, 0x00. They only work here.", msg_delay: 2500)
hax_maps << text_map("global_variable_changed:old_coyote_struck", "value === true && !globalVars.noor_struck",
                     "Leave the staff alone, 0x00. They only work here.", msg_delay: 2500)
hax_maps << { "eventPattern" => "npc_hostile_state_changed", "cooldown" => 0,
              "condition" => "data.npcId === 'noor_haddad' && data.isHostile === false && data.reset === true",
              "setGlobal" => { "noor_struck" => false } }
hax_maps << { "eventPattern" => "npc_hostile_state_changed", "cooldown" => 0,
              "condition" => "data.npcId === 'old_coyote' && data.isHostile === false && data.reset === true",
              "setGlobal" => { "old_coyote_struck" => false } }
```

- **When `npc_attacked` fires.** Only on the punch that turns a calm NPC hostile (`player-combat.js:61-73`), not on every punch. The setters want exactly that first hit. After a Restart the NPC is calm again, so the next hit fires it again.
- **Setters have no `onceOnly`** and `"cooldown": 0`, with a `!== true` condition, so they can set the global again after a Restart. The text rows keep `onceOnly`, so each person's text can send once. Within one run of the mission that is one text; after a Restart the second person's row is still unconsumed and can repeat the same line (see the next bullet).
- **Restart clears the record.** `resetHostilesForRespawn` (`npc-hostile.js:257-300`) turns every hostile, non-KO NPC calm and emits `npc_hostile_state_changed { npcId, isHostile: false, reset: true }` (event name from `combat-events.js:4`). Noor and Old Coyote can then be talked to again, so without the two reset rows a struck-then-told NPC would still read struck. A knocked-out NPC is skipped by the reset and stays struck, but the KO clause comes first in the credits. In m09 a Restart is common: a knock-out during the wipe race respawns the player in the loading dock (`STORY_FACTS.md` 7b).
- **One text per first hit of each person; the second person's can repeat it after a Restart.** Without a Restart, whichever global turns true first sends the text and the other's condition then fails. Sequence that repeats it: hit Coyote (his row fires and is consumed), Restart (`old_coyote_struck` cleared), hit Noor: her row is unconsumed and its condition now passes, so the same line arrives a second time (and the other way round). Harmless, accepted; run B(c) counts it. A false write (the reset rows) fails `value === true`. Noor and Old Coyote are in different rooms, so one punch cannot hit both, and each text's condition is read when its own `global_variable_changed` fires, after that global's setter, so a second hit's text finds the first global true.
- `npc_attacked` fires before `npc_ko`, so a fight that ends in a knock-out sends this text first and the existing KO text ("She files deeds, 0x00." / "I asked you not to.") after it, as m02, m03 and m05 do.
- eventMapping `setGlobal` re-emits `global_variable_changed` even when the value does not change; tests require one false-to-true change per hit, not exactly one event.
- HaX (`agent_0x99`) is a phone NPC in the loading dock (`:979`), which is always loaded, so the mappings hear hits and resets in any room.
- Plain meaning, no riddle, true at any point in the night, names nobody.

**Credits** (first matching clause wins, `public/break_escape/js/music/closing-sequence.js:70-75`). The order in each list is: knock-out, told, (Noor only) warned, struck, default. Insert the struck clause directly above the default clause:
- Noor (between `:729` and `:730`): `{ "text": "Hit at her own desk. Went home anyway.", "condition": "globalVars.noor_struck" }`
- Old Coyote (between `:734` and `:735`): `{ "text": "Hit on his shift. Finished it anyway.", "condition": "globalVars.old_coyote_struck" }`

Why this order:
- A knock-out keeps its own clause (it comes first).
- A told NPC's line wins whatever the order of events. After a Restart a struck NPC is calm and can be told (a witness in Great Falls, or Old Coyote in his truck), and "Went home anyway" would then be untrue.
- Noor's warned-in-October clause (`:729`, the m05 carry-over) beats the struck clause. That clause pays off a choice made a mission earlier. A punch at the front desk is a smaller fact, and on the warned branch Noor hands over her card, so a hit there is unprovoked. Both lines still say she went home.

Run `npc-dialog-review` (credits and text only) on the three new strings before the hash; adjust wording there if it asks.

Debrief: no change. `closing:the_archive` keeps reading the KO globals only; a hit short of a knock-out is the credits clause and HaX's text.

## 5. Openings

None.

## 6. Spoken lines

None voiced. The HaX text is a written phone message (as m05's struck text). V6 office-lines count stays 0.

## 7. Sync budget

Two new globals, boolean. Each changes by a one-key delta per change (true on a first hit, false on a Restart), so nothing grows. Six new HaX mappings. `npc_attacked` and `npc_hostile_state_changed` are in `OFFICE_LIFE_EVENT_EXCLUSIONS` (`scripts/validate_office_life.rb:64-66`), so V8 is unchanged and the corpus test's m09 count of 0 (`validator-office-life.test.mjs:460-472`) holds. Nothing new in `player_state`.

## 8. Field names

All existing: `behavior.hostile.leash`; mapping `eventPattern`, `condition`, `onceOnly`, `setGlobal`, `sendTimedMessage` (through `text_map`); credits clause `{ text, condition }`; top-level `globalVariables`. No engine change.

## 9. Costs and approvals

No art, no voicing, no engine work. Owner calls: none (m04 to m10 rule; the recommended calls are taken and listed in `DELTA_HANDOVER.md`).

## 10. Test plan

### 10.1 Static, after the slice

- `ruby scripts/validate_scenario.rb scenarios/m09_digital_archaeology/scenario.json.erb --office-summary`: 0 errors, 31 warnings (the base's). The new mappings sit on events no other HaX mapping uses, so no new onceOnly-pair warning is expected; any new warning is a fault to explain. V1 against `delta_v1_summary_base.txt`: identical (the `leash=` column shows the needs leash only, so it stays `-`).
- `ruby scripts/lock_key_diff.rb scenarios/m09_digital_archaeology/scenario.json.erb scenarios/m09_digital_archaeology/office_life/baseline_locks.json`: empty. Commit m09's regenerated dungeon graph only; restore any other scenario's graph.
- Positions diff against `positions_base.txt`: identical.
- **Mapping indexes, a pass condition:** every NPC's existing `eventMappings` keep their indexes; HaX's six new mappings are its last six, in the 4.1 order; `ruby tools/check_mapping_index_drift.rb main` passes.
- `tools/run-ink-routes.sh` for m09 (scenario text edit rule), all routes pass.
- Grep `test/js` and `test/` for `noor_haddad`, `old_coyote`, `sorensen`, `noor_struck`, the credits strings "Knocked down at her own desk", "Knocked down on his round", "Walked his round", and any count of m09 HaX mappings or globals (the S0 wiring test, `m09-debrief-echoes`, `m09-e0-engine-probe`); run each hit. Run `test/js/m09-s4-wipe-race.test.mjs` before the hash: see the next bullet.
- **`test/js/m09-s4-wipe-race.test.mjs:47-65` breaks on any HaX append.** It slices HaX's last 8 rows (`maps.slice(-8, -6)`) to find the S4-10 pair, rebuilds the list with `maps.slice(0, -8)` and `maps.slice(-6)` for its swap mutation check, asserts the live 15 s uplink pointer is `maps.length - 1`, and asserts the retired entry's index is below `maps.length - 8`. Six rows after the pointer fail all of these. The builder rewrites the tail check by content, not by position: find the pair by `eventPattern` (`global_variable_changed:beta_uplink_cut` then `global_variable_changed:beta_wiped`); find the live pointer as the row with `eventPattern` `global_variable_changed:beta_wipe_started` and delay 15000; with `p` the pointer's index, pin these offsets: the S4 pair (`beta_uplink_cut` then `beta_wiped`) at `p-7` and `p-6`; the mid-race reload pointer at `p-5`; the four post-race reload texts at `p-4` to `p-1`; the pointer at `p`; the six office-delta rows are exactly `maps.slice(p+1)`, matched by `eventPattern` and index in the 4.1 order (`npc_attacked:noor_haddad`, `npc_attacked:old_coyote`, `global_variable_changed:noor_struck`, `global_variable_changed:old_coyote_struck`, then two `npc_hostile_state_changed`); the swap mutation is `[...maps.slice(0, p-7), tail[1], tail[0], ...maps.slice(p-5)]` with `tail` the pair; the retired-entry assertion is `indexOf(retired) < p-7`; keep the mutation check. Check Rails goldens for m09 scenario text. Regenerate and check `combat_stats_golden.json` (2.2).
- New unit test `test/js/m09-office-delta.test.mjs` (render the ERB the way the S0 wiring test does, plain Ruby): the three leashes are `true`; the two globals are declared `false`; HaX's last six mappings are the 4.1 entries in order (the two reset rows clear their own global only for `data.npcId` of that NPC with `isHostile === false` and `reset === true`, and do nothing for another NPC or for `reset` false; the setters do nothing when the global is already true); the credits clause order is KO, told, (Noor) warned, struck, default, and a node check of the first-match rule over these states picks exactly one line: untouched, struck, struck then told, struck then KO, warned, warned then struck, told, KO; Tran and Dillard have no `leash`. Add any new static import to the harness copy lists.
- `bin/rubocop` on any touched Ruby file.

### 10.2 Live proof: small runs

Keyless server from the worktree on port 3904, PID recorded, killed by PID. Fresh game per run, `window.__test.throttleFps(20)`, fixed steps on. Paste `tmp/handover/missions/PROOF_BRIEF_RULES.md` (main checkout) verbatim into every brief under "## Standard rules for every proof and playtest agent (paste verbatim)". Attacks go through the real `player-combat.js` punch path, never the bridge KO helper. Talks open with a real tap from the front. HaX texts: read the phone message log (not `drain`); barks, if any, only through `window.__test.combat.barkLog()` or `window.npcWorldBubbles.log`. VM flags seeded through `new-game.rb` FLAGS_XML and `session-start.sh --flags`; no game-row edits. Each run is one Haiku job of 2 to 4 checks; a Sonnet checks any Haiku FAIL or surprising PASS before a fix. Record in `DELTA_LIVE.md` (run, game id, commit, result).

| Run | Checks |
|---|---|
| A Noor | Route A (lockpick the dock west door). (a) hit Noor once, walk back into the dock: she does not follow through the door and returns to within 16 px of (6.5, 5.5) tiles; (b) `noor_struck` false to true once, HaX text once, within 5 s; (c) re-enter and knock her out in `front_desk`: `noor_ko` true, the staff card drops in `front_desk`, "She files deeds, 0x00." arrives, no second struck text; (d) fresh game, Restart case: hit her (`noor_struck` true), get knocked out by her, choose Restart: `noor_struck` is false, she is calm and talkable, a second hit sets it true again and the HaX text does not repeat |
| B Old Coyote | (a) answer his sight challenge with a cover (not truth), hit him once, step into the reading room or the dock: he does not follow through, and resumes his round within 20 s; (b) `old_coyote_struck` once, HaX text once; (c) fresh game: hit Noor first, then Coyote: exactly one struck text in the log, both globals true; then a second fresh game: hit Coyote, Restart, hit Noor: the text count is 2 (expected, the unconsumed row repeats it after a Restart); (d) override case: seed the `m01_maya_ko` branch with flag 1 submitted and `tran_outcome` `left`, hit him at the (3.5, 4.2) door tile, leave: he walks back to that tile; (e) after the leash return, re-enter the open stacks with him in sight: only a chase, no `challenge` knot (if one opens, add `old_coyote_struck` to `challengeOnSight.skipIfGlobal` (`:1537`), which the reset rows also clear); (f) Restart case as in A(d) for `old_coyote_struck` |
| C Sorensen | Sonnet, flags 1 and 2 seeded, real progress into the cage. (a) hit Sorensen once, step into `restricted_stacks`: she does not follow and returns to the feed; (b) no struck text and no struck global; (c) knock her out in the cage: `sorensen_fate` `ko`, her card drops in the cage, existing texts unchanged |
| D Credits | Seed the ending through the bridge (`--complete-task` for the main tasks; `--set` does not replay `unlockAim`). (a) `noor_struck` only: Noor's line "Hit at her own desk. Went home anyway."; (b) `noor_struck` and `noor_ko`: the KO line; (c) `old_coyote_struck` only: "Hit on his shift. Finished it anyway."; (d) nothing set: the default lines; (e) `noor_struck` and `noor_told`: the told line; (f) `noor_struck` and the warned-in-October state: the warned line; (g) `old_coyote_struck` and `old_coyote_told`: the told line |
| E Wipe race with a struck guard | Sonnet, flags 1 to 4 seeded. Hit Old Coyote before flag 3, then run the race from the salvage cage to the server closet: he does not leave the open stacks; record whether the leashed chase inside the stacks costs the race (observation, not pass/fail; the base has the same guard on the route, and the leash only stops him at the doors, so a chase inside the open stacks is not a regression). A race knock-out Restarts him calm and clears `old_coyote_struck` |

### 10.3 Sonnet walkthrough

One run from briefing to credits with the change in, no hits: route B, cage, Recruiter, office, tape room, salvage cage, flags 3 and 4, Tesseract's call, the race (cut the uplink), the warned ending, credits. Nothing blocks or reorders; the credits show the default Noor and Old Coyote lines; report drag, confusion and anything that sounds wrong.

## 11. Staged implementation

1. Slice A: 4.1 globals, the six HaX mappings, the two credits clauses; 2.2 leashes; the combat golden; the new unit test. Static checks 10.1. Commit by explicit path, with no attribution lines.
2. `npc-dialog-review` on the three new strings (text and two clauses). Fix as a follow-up commit.
3. Slice B (live): runs A to E, then 10.3. Fixes as follow-up commits.
4. Build reviews per the skill: R1 on opus55, then Sonnet deltas; stop at the first clean round, R3 at most.
5. Docs: a one-line pointer at the top of the November `HANDOVER.md` and `PLAN.md` to the DELTA files; in `STORY_FACTS.md` section 6 (Outcomes, Noor and Old Coyote rows) add the struck clauses, section 8 add `noor_struck` and `old_coyote_struck`. Walkthrough and lab sheet do not change.

Every commit: stage explicit paths, check `git diff --cached --stat`, never on main. New eventMappings go last.
