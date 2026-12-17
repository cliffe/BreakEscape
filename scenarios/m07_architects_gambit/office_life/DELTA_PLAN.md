# m07 office life: delta plan to the current standard

Mission `m07_architects_gambit`. Branch `feat/m07-office-delta`, worktree `.claude/worktrees/m07-office-delta`, base main `93d73a95ee`. A Sonnet agent builds from this plan. Line numbers are `scenarios/m07_architects_gambit/scenario.json.erb` on the base; re-find them with `tools/scenario_grep.rb` before each edit, because appends shift them.

m07 office life is already built (November plan `PLAN.md`, build reviews `REVIEW_BUILD_R1.md` to `R5.md`, last office-life commit `4fd967fc43`). The December story rework came after it (S0 to S7, F1, F3). This plan adds only what the current m02/m03 standard asks for and the build lacks. Everything not named here stays as it is.

## 0. Analysis

### What is live and stays

| Item | Where |
|---|---|
| `officePresets: true` | `:851` |
| Adaeze Okafor and Gwen Pritchard on `operations_floor` (seated, thirst, group `ops_floor`, `needsRooms`, `behavior.hostile.leash` with `chaseRange: 200`, `globalVarOnKO`) | `:2150` to `:2221` |
| Their hides: both leave for good (`ops_staff_gone`) on the first entry to `generator_room` or `scada_control`, re-applied on return | `:2182` to `:2185`, `:2215` to `:2218` |
| Their `architect_contact` barks ("Every screen just went red.", "That isn't ours. Nobody touch anything.") | `:2186`, `:2219` |
| Two exchanges (`ex_last_two`, `ex_going_now`) gated on `ops_staff_upset: false, ops_staff_gone: false` | `:2176`, `:2177` |
| `ops_cooler` (`offWhen: ops_staff_upset`, 22 s use) | `:2312` to `:2319` |
| Upset openings in both ambient inks ("Please keep your distance. We're leaving." / "That's enough. We're leaving, okay?"), `hub_quiet` guard | `ink/m07_npc_adaeze_okafor.ink:36-40`, `ink/m07_npc_gwen_pritchard.ink:28-32` |
| Trouble: HaX `npc_attacked:adaeze_okafor` and `:gwen_pritchard` set `ops_staff_upset` | `:1499`, `:1500` |
| Credits: "OPERATIONS STAFF: Hurt on your way through" (KO), "OPERATIONS STAFF: Struck, left the building" | `:282`, `:283` |
| HaX fight texts for Hollis, Park and Mercer, and the restart reset of their `*_resolved`/`mercer_fate` "ko" latches | `:1265` to `:1315` |

### Cast classes (D78) on the base

From `--office-summary` (V1) on the base (`DELTA_HANDOVER.md` has the run).

| NPC | Class | Needs now | This pass |
|---|---|---|---|
| Ray Hollis | holding (`rfidCard`, badge on KO), key source, patrol with a sight cone, fighter, checkpoint | none | leash (2.2) |
| Elena Rodriguez | task, primary source of the control-room password, server hall backup rack, not a fighter | none | cowering fighter with a leash, attack reaction (2.2, 4.1) |
| James Mercer | task, fighter, control room | none | leash (2.2) |
| Thomas Park | task, fighter, cable vault | none | leash (2.2) |
| HaX, the Architect, briefing, debrief | phone or cutscene | none | never |
| Adaeze, Gwen | ambient | as built | pool gates (6.1), two pool lines and two hub lines reworded (6.2), HaX text (4.1) |

No NPC is free, so no story NPC moves.

**No at-post need this pass (D84).** The only holding NPC is Hollis, and he patrols: his waypoints and sight cone are the evade route at the checkpoint, and a needs trip or sip would pause the patrol and move the cone. Elena (kneeling at the rack, frightened), Mercer (at the console through the cascade) and Park (cutting the backup feed) are met mid-crisis in rooms the player reaches during the clock. A mug there adds nothing the player can use and puts a needs state on a story NPC inside timed scenes. m02's `gary_mug` and m03's `ffion_mug` sit on day-shift office holders; m07 has none.

### Gaps against the current standard

1. **Room tone is not set.** No `roomTone` or `roomToneTypes`, and no room authors `ambientSound`. The November plan put room tone out of scope (`PLAN.md` section 1).
2. **At-post need:** none, see above.
3. **Story re-check against the December `STORY_FACTS.md`.** Four faults, everything else holds:
   - Adaeze's opener "Evening. I'm the grid scheduler..." (`okafor:45`). The player arrives at 03:24 (`STORY_FACTS.md:45`). "Evening" is wrong at half past three in the morning.
   - Adaeze's "The supervisor wrote **his** handover on paper..." (`okafor:53`). The supervisor is D. Halvorsen, "she" (`STORY_FACTS.md:98`, `hollis:181`).
   - The ops-floor operator position (`:2305` observations): "chair pushed back, coffee still warm". The coffee machine is broken (the handover sheet, `ex_last_two`, Adaeze's pool line); the November plan's B1 call made the pair use the cooler for that reason.
   - Adaeze's two cooler lines ignore the red floor. The Architect's first row sets `architect_contact` 5 s after the player first enters `operations_floor` (`:1856-1860`), and from then the floor lights are red (`:2111`, `:2134`) and Adaeze barks "Every screen just went red." (`:2186`), Gwen "That isn't ours. Nobody touch anything." (`:2219`). Adaeze's thirst starts at 40, falls 10 a minute and is urgent at 30 (`:2173`), so her first cooler trip comes about a minute after entry: nearly every pool line and both exchanges play after the red screens. "The load is holding. Don't jinx it." and "Almost there. Almost." read as if nothing had happened. They are reworded (6.2). A gate cannot fix this: `architect_contact` is true from 5 s after entry, so a gate on it being false would close before any line was heard. The other six pool lines (Adaeze's "Cold water again. Great." and "Somebody fix that coffee machine."; Gwen's four) and both exchanges were checked against the red floor and fit it: the coffee machine is still broken, the muster board still lists them as missing, and two operators agreeing to pack up after a hostile takeover is nervous small talk, not a contradiction.
   - Holds: Gwen's "Elena, in the server hall, at the backup rack. She won't come up. And Ray on the gate." and "strange since the contractor renewals in the summer" match `STORY_FACTS.md:25-30` (renewal 16 June, six months bought) and `:94`; the player asks for it, and Elena is on the critical path anyway. Gwen not naming Mercer or Park fits: Mercer works through a remote session and Park went down the riser unseen (Hollis lies that contractors left). Muster board lines match the checkpoint muster board (three unaccounted for). The pool lines carry no codes, names or times. The operator position's second sticky is the F1 in-world password source (`b045b67d90`), intended, not chatter.
   - Doc drift: `STORY_FACTS.md:137` and the two ink headers say the pair leave at the server room or on `ops_staff_upset`; they leave at the generator room or control room, and a struck pair stays (leashed) until then.
4. **Pools are plain lists** (`:2174`, `:2212`). Silence after trouble holds only through `ops_cooler`'s `offWhen`; a pair already at the cooler can still chatter. Nothing quiets them once the cascade clock runs (6.1).
5. **Attacks.**
   - Adaeze or Gwen hit: `ops_staff_upset` set, credits trace, upset ink line, but HaX says nothing.
   - Elena hit short of a knock-out: nothing set, no HaX text, no credits trace. She has no `behavior.hostile`, so a punched Elena chases the player out of the server hall (the m03 Ffion case). Giving her a bare `hostile` block would be worse: `hostile-config.js:54-63` defaults to chase 145 (the player walks at 150), 10 damage a hit and 100 HP, and the PASS 5 tuning says those defaults "made every fight a KO" (`:2577-2579`). Hollis hits for 4, Park for 4 and Mercer for 3. She is a frightened engineer, so she gets the `cower` style (2.2).
   - Hollis, Park, Mercer: no `leash`, so by default they follow the player through doors (`npc-chase-leash.js:4-13`, `hostile-config.js:77-81`). The base's own note records Park chasing a fleeing player from the vault to the control room door (`:2844-2845`). HaX's fight texts promise the opposite: "he won't leave the checkpoint" (`:1275`), "won't follow you out of the vault" (`:1287`), "won't follow you out of the control room" (`:1299`). Game copy is the source of truth, so the behaviour moves to match it. Their hit reactions (HaX's fight texts, the ink `*_resolved` latches) are story-owned and stay.
   - The base comments at `:1262-1264` (the chase "has no leash"), `:2577-2579` (Mercer, "no leash") and `:2843-2845` (Park chased to the control-room door) describe the old behaviour and are updated with the leash (2.2).
   - Hollis after an unprovoked punch: it sets no `hollis_resolved`, so his `challengeOnSight` stays live. With the leash he goes back to patrolling the checkpoint still hostile, and once the combat linger ends his sight cone can fire `player_spotted:ray_hollis` (`npc-sight-challenge.js:226-240`; `npc-manager.js:1529`, `:2002`), opening the `start` knot from a guard who was just fighting the player. Run R3(a) checks it (10.2).
   - V4 warns on Adaeze and Gwen; `E1_PROBE_PASSED` stays `false` on every mission, so the live attack runs (10.2) are the evidence.
6. **Maps since the build.** `git log --since=2026-11-21` on `room_pnw_*` maps and tiles: no commits. No NPC has `habits`, so there is no screen-lock threshold. Nothing to re-measure.
7. **Docs.** The November `HANDOVER.md` ends at "send the hash to AC0"; `PLAN.md` describes the build branch. Both get a pointer to the DELTA files, not a rewrite. `:2949-2953` says the `globalVariables` block must match `CONTRACT.md` exactly, and `CONTRACT.md` lacks the six office-life globals the November build added (`ops_staff_upset`, `ops_staff_gone`, `adaeze_ko`, `gwen_ko`, `heard_ex_last_two`, `heard_ex_going_now`). This pass adds those six and `elena_struck` (step 6).

## 1. Aim and tier

Tier 2 stays. Aim: bring m07 to the m02/m03 standard without touching the plot. Changes:
- room tone for four rooms (3.2);
- leashes on Hollis, Park, Mercer and Elena, with Elena a cowering fighter (2.2);
- a hit on Elena is recorded (and cleared again by a Restart), gets one HaX text and a credits line; a hit on the operators gets one HaX text (4.1);
- pool gates on both pools, and the cascade gate on the exchanges (6.1);
- Adaeze's two cooler lines reworded for the red floor, and two of her hub lines fixed (6.2); one observation fix (3.1);
- doc fixes (11, step 6);
- live checks (10).

The lock and key structure does not move. No new rooms, NPCs or objects. Four re-voiced clips (6.2), two HaX texts (written, not voiced), one credits line. VM flags stay required. `mission.json` stays `"playtest": "not_ready"`.

## 2. People

### 2.1 Operators

Adaeze and Gwen keep their needs, seats, hides, barks and exchanges. Only their pools (6.1) and two of Adaeze's ink lines (6.2) change.

### 2.2 Leashes

Add `"leash": true` inside each existing `behavior.hostile` block, keeping every other field:
- `ray_hollis` (`:1766`): `{ "chaseSpeed": 100, "attackDamage": 4, "pauseToAttack": true, "leash": true }`. He is a patroller: past the leash he resumes his patrol (`npc-chase-leash.js:11-13`).
- `james_mercer` (`:2581`) and `thomas_park` (`:2847`): the same, add `"leash": true`.
- `elena_rodriguez` (`:2356` onwards) has no `behavior` block: add `"behavior": { "hostile": { "leash": true, "fightStyle": "cower", "attackDamage": 2, "fleeSpeed": 120 } }` after `taskOnKO`, before `puzzle_graph_actions`. She has no `eventMappings` index change. `cower` runs from the player and jabs only when cornered (`fight-styles.js:18-19`, `:63-75`), as m01 and m10 already use it; `fleeSpeed` 120 follows m01 (`:1382`) because the default of 180 outruns the player's 150, so the player could never corner and knock her out. No `chaseSpeed` (R2 m1): cower returns before any chase code reads it, so it would be inert.

No `chaseRange` on any of them; the default comes from `combat-config.js`. No `chaseAcrossRooms`. A leashed NPC stops at its room's door or past the range from its post, and walks home or back to its patrol. This makes the three HaX promises true and keeps a punched Elena in the server hall, where her KO drop and `taskOnKO` expect her.

The server hall is the hub: the Kali field console is there (`:2404`) and so are the doors to the control room and the generator hall (`:2350-2354`). A leashed Elena stays in the hall for the rest of the run (until a Restart) and chases again on every crossing (`npc-chase-leash.js:13`). With the engine defaults that would be a 10-damage brawler on the main path. With `cower` at 2 damage she runs from the player and the hub stays passable.

Side effect, kept on purpose: Elena becomes an authored fighter (guard, poise, the game-over Story offer). Hollis, Park and Mercer already are; their stats do not change. Update `test/fixtures/combat_stats_golden.json` for Elena (and for the leash field on the other three if the golden records it) the way m03 did for Ffion and m05 for its four, and record her numbers in the balance note.

The three base comments that describe the old no-leash behaviour (`:1262-1264`, `:2577-2579`, `:2843-2845`) are updated in slice B to name this leash.

**Fight balance check.** The PASS 5 tuning (`:2575-2580`, `:2840-2845`) set chase speeds so "walking away works". A leash only shortens chases, so the three existing fights do not become harder. Elena's numbers (2 damage, flee 120, `cower`) are the lowest in the mission. R3 and R4 (10.2) confirm each one gives up at the door, and that crossing the server hall with a struck Elena costs next to nothing.

## 3. Rooms and objects

### 3.1 Objects

No new object, none moves. One text change: the operator position (`:2305`) observations, "chair pushed back, coffee still warm." becomes "chair pushed back, a paper cup of water still full." The `text` field (the screen and both stickies) does not change. Observations are not voiced. Grep `test/` for the old observation string before the hash.

### 3.2 Room tone

Top-level, next to `"officePresets": true` (`:851`), with an ERB comment naming this plan:
```
"roomTone": true,
"roomToneTypes": { "room_pnw_ops": "quiet_office", "room_pnw_servers": "server", "room_pnw_scada": "server", "room_pnw_genhall": "server" },
```
- Operations floor: `quiet_office` (bed `office_ambient` at 0.35, no typing, no spots), as m02's IT office and m05's open office. Two operators packing up at 03:30 during an evacuation; the full `office` profile (typing, copier, phones) would overstate it.
- Server hall: `server` (bed `server_room_ventilation` at 0.6).
- SCADA control room and backup generation hall: `server`, as m04 maps its control room and plant room. Both are machine rooms.
- Unmapped, carried by the music: the security checkpoint (a guard alone in an emptied lobby) and the cable vault (underground, no fans). `room-tones.json` has no `room_pnw_*` default, so unmapped rooms get no bed.
- `roomTone: true` ducks the bed under a line the player hears (`npc-needs.js:3345`). It adds no sound to the cooler: the cooler preset has `useSound` only, with no `startSound` or `outputSound` (`data/office-presets.json:7`), and those two are the sounds `roomTone` gates (`npc-office-visuals.js:339`, `:355`). The cooler (`:2314`) is the only preset object of those types in m07, so room tone adds no object sounds here.

## 4. Levers

### 4.1 Hits get a reaction

New global `elena_struck`, declared `false` next to `elena_ko` (`:3021`).

Append four mappings as the last entries of HaX's `eventMappings` (`agent_0x99`; its current last entry is the `ko_servers_passed` row ending at `:1662`). Never insert in the middle: the server keys handlers by index.
```
{ "_comment": "Office-life delta (office_life/DELTA_PLAN.md 4.1): a hit on Elena short of a knock-out is recorded. Appended last (index rule).",
  "eventPattern": "npc_attacked:elena_rodriguez", "cooldown": 0, "setGlobal": { "elena_struck": true } },
{ "_comment": "Office-life delta 4.1: one text for a hit on Elena. Written, not voiced.",
  "eventPattern": "global_variable_changed:elena_struck", "condition": "value === true", "onceOnly": true,
  "sendTimedMessage": { "delay": 2500, "message": "Elena wasn't going to fight you. Whatever she knows, she isn't telling you now." } },
{ "_comment": "Office-life delta 4.1: one text when an operator is hit. Written, not voiced.",
  "eventPattern": "global_variable_changed:ops_staff_upset", "condition": "value === true", "onceOnly": true,
  "sendTimedMessage": { "delay": 2500, "message": "Leave the operators alone. They're only trying to get out of the building." } },
{ "_comment": "Office-life delta 4.1: a Restart calms Elena, so the struck record clears with it. Appended last (index rule).",
  "eventPattern": "npc_hostile_state_changed", "condition": "data.npcId === 'elena_rodriguez' && data.isHostile === false && data.reset === true",
  "setGlobal": { "elena_struck": false } }
```
- Both texts say the plain meaning and are true whenever they fire. A hostile Elena gives the "past talking" toast until a Restart, so "isn't telling you now" holds. After a Restart she is calm again and the global clears (the fourth mapping), so a later hit sets it again; the text row's `onceOnly` still keeps the text to one; the control-room password has second sources (flag 2's channel, the operator-position sticky), so the text gives no route away and closes none.
- `npc_attacked` fires before `npc_ko`, so a fight ending in Elena's knock-out sends this text and then whatever her KO already does.
- eventMapping `setGlobal` re-emits `global_variable_changed` even when the value does not change. The `onceOnly` on the text rows keeps each to one; tests require one false-to-true change, not exactly one event.
- The setting row has no `onceOnly` and `"cooldown": 0`, so a second hit after a Restart sets the global again. Without that, a Restart would leave `elena_struck` true (a player who then gets the password from her would still read "Struck at the rack") and a second hit would not set it. The reset follows the pattern of the "ko" latch clears for Hollis, Park and Mercer (`:1308-1315`; engine `npc-hostile.js:259-294`).
- Hollis, Park and Mercer get no new mapping: HaX's fight texts are their reaction and their latches are set from ink.
- Check `tools/check_mapping_index_drift.rb main` passes after the append.

Credits (read in order, not by index), in the Elena rows (`:262` to `:264`):
- Add `&& !globalVars.elena_struck` to "ELENA RODRIGUEZ: Never spoken to..." (`:263`) and "...Spoken to, left at the rack..." (`:264`).
- Add `&& !globalVars.elena_ko && !globalVars.elena_struck` to the turned line (`:260`). A turned Elena stays at the rack (`ink/m07_npc_elena_rodriguez.ink:65-66`), so she can still be struck or knocked out; today turned plus a knock-out prints both `:260` and `:262`.
- New line after `:264`:
```
{ "text": "ELENA RODRIGUEZ: Struck at the rack", "style": "warning", "condition": "globalVars.elena_struck && !globalVars.elena_ko && globalVars.elena_outcome !== 'fled'" },
```
  The text has no tail, so it is true whether or not she had already talked. A knock-out keeps its own line, and a fled Elena keeps hers.

Exactly one Elena line prints in each reachable state: untouched, met, struck, struck then KO, turned, turned then struck, turned then KO, fled. The node test (10.1) lists all eight.

The operators' credits (`:282`, `:283`) stay. Debrief: no change.

## 5. Openings

None new.

## 6. Spoken lines

### 6.1 Pool gates

Turn both pools into the object form (the lines are the four each pool has now, with Adaeze's two reworded in 6.2):
```
"chatter": { "cooler": { "lines": [ ...the same four lines... ], "requireGlobal": { "ops_staff_upset": false, "cascade_armed": false } } }
```
On Adaeze (`:2174`) and Gwen (`:2212`). Both globals are declared `false` (`:3074`, `:3001`), so the gates open at the start. The object form keeps the TTS cache keys, and V12 checks the gate. `ops_cooler`'s `offWhen` stays: it stops new trips; the gate stops a line from someone already at the cooler. The gate is `cascade_armed`, not `architect_contact`: contact is true from 5 s after the player first enters the floor, so a gate on it being false would close before any line played (6.2 handles that beat in the words).

Add `"cascade_armed": false` to both exchanges' `requireGlobal` (`:2176`, `:2177`). The exchange lines themselves are unchanged and were checked against the red floor (section 0, gap 3). Once flag 3 starts the 15-minute clock (`STORY_FACTS.md:51`), two operators idling at the cooler with small talk would undercut it. They stay visible and silent until the player's first entry to the generator room or control room hides them, as now.

### 6.2 Adaeze's lines (re-voiced)

Spoken lines stay in scenario files: the pool lines are NPC JSON `chatter` text and the other two are ink. Nothing is written into engine text. Each line says its plain meaning.

In `scenario.json.erb` (Adaeze's `chatter.cooler`, `:2174`), about the red floor she has just watched go red:
- `The load is holding. Don't jinx it.` becomes `I'm not touching anything on this floor.` (built form after R2 m2: true with or without the red floor, so a line heard through the door before first entry is never wrong)
- `Almost there. Almost.` becomes `I'm only saving my work now.` (R2 m3: no "finish, then out" echo of Gwen's pool line or her own hub opener)
- Hub repeat opener (`okafor:43`) `Still here? I'm nearly done, I promise.` becomes `Still here? I'm leaving, I promise.` (R2 m3: fits the red floor). The first-meeting second line (`:46`, "Last of the load figures...") is left for the dialogue review.

In `ink/m07_npc_adaeze_okafor.ink`:
- `:45` `Adaeze Okafor: Evening. I'm the grid scheduler, if you were looking for one.` becomes `Adaeze Okafor: Hello. I'm the grid scheduler, if you were looking for one.`
- `:53` `...wrote his handover on paper...` becomes `...wrote her handover on paper...`; the rest of the line is unchanged.

Her other two pool lines and all four of Gwen's keep their text and their TTS cache keys.

Fix the header comments of both ambient inks (`okafor:6-7`, `pritchard:6-7`): they leave "once the player first enters the generator room or the control room", and a struck pair stays put. Comments only.

Re-voice five clips: the two pool lines and the three hub lines. Compile the ink, run `tools/run-ink-routes.sh` for m07 (it covers the ink edits), dialoguelint on all four lines and both HaX texts, then `npc-dialog-review` on the four changed lines only, then re-voice them (tts-audio skill; voicing is accepted without asking). Prune the four superseded clips.

### 6.3 Exchanges and barks

Unchanged apart from the cascade gate (6.1).

## 7. Sync budget

One new global, `elena_struck`: boolean, set true by a hit and cleared to false by a Restart (a delta of one key each time, no growth). Four new HaX mappings; V8 office-life onceOnly mappings must stay at or under 10 (`npc_attacked` and `global_variable_changed` are not office-life events). Nothing new in `player_state`.

## 8. Field names

All existing: `behavior.hostile.leash`, `roomTone`, `roomToneTypes`, pool `{ lines, requireGlobal }` with a multi-key object (`npc-needs.js:347-405`), exchange `requireGlobal`, mapping `eventPattern`, `condition`, `onceOnly`, `setGlobal`, `sendTimedMessage`, credits `{ text, style, condition }`. No engine change.

## 9. Costs and approvals

- Art: none.
- Voicing: four clips (6.2), after the dialogue review.
- Owner calls: none needed to build. Notes for the owner are in `DELTA_HANDOVER.md`.

## 10. Test plan

### 10.1 Static, after each slice

- `ruby scripts/validate_scenario.rb scenarios/m07_architects_gambit/scenario.json.erb --office-summary`: 0 errors. The base has 35 warnings (`DELTA_HANDOVER.md`). Expected: the same 35; any new warning is a fault unless the builder explains it in `DELTA_BUILD_LOG.md` and the build review accepts it. V12 must not warn on the two pools. Diff the info lines against `validator_info_lines.txt` (the room-tone lines are the only intended additions).
- `ruby scripts/lock_key_diff.rb scenarios/m07_architects_gambit/scenario.json.erb scenarios/m07_architects_gambit/office_life/baseline_locks.json`: empty. Commit the regenerated m07 dungeon graph; restore any other scenario's graph.
- `--office-summary` against the base V1: Elena gains class `fights`; nothing else changes.
- V6 office-lines: re-run `app:break_escape:tts:office_lines` for m07 on the base first and record the count. After slice C the count is unchanged, and the two reworded pool lines have new cache keys that must be voiced (the other six pool lines keep theirs, so a V6 miss on any other pool line is a fault). The two reworded hub lines are person-chat lines: prove all four are voiced with the tts-audio coverage checks (office lines and person-chat).
- Compile both inks; `tools/run-ink-routes.sh` for m07; dialoguelint on the changed lines and the two HaX texts.
- **Mapping indexes, a pass condition:** every NPC's existing `eventMappings` keep their indexes; HaX's four new mappings are its last four entries, in the 4.1 order; `ruby tools/check_mapping_index_drift.rb main` passes.
- Grep `test/js` and `test/` for `elena_rodriguez`, `ray_hollis`, `thomas_park`, `james_mercer`, `adaeze_okafor`, `gwen_pritchard`, `ops_staff_upset`, `cascade_armed`, m07 `chatter` shape assumptions, "ELENA RODRIGUEZ:" credits text, "coffee still warm" and "Evening. I'm the grid scheduler"; run the hits; update `test/fixtures/combat_stats_golden.json`. Check Rails goldens for m07 scenario text.
- A node test `test/js/m07-office-delta.test.mjs` (render the ERB through the validator, as other m07 node tests do): `leash === true` on the four NPCs; both pools are objects with the two-key gate; both exchanges carry `cascade_armed: false`; exactly one Elena credits line holds for each of these states: untouched, met, struck, struck then KO, turned, turned then struck, turned then KO, fled; HaX's last four mappings are the 4.1 rows in order (the fourth clears `elena_struck` on a reset event with `data.npcId === 'elena_rodriguez'` and does nothing for another NPC or for `reset` false); Elena's hostile block is `leash`, `cower`, 2, flee 120 (no chaseSpeed).
- `bin/rubocop` on any touched Ruby file.

### 10.2 Live proof: small runs

Keyless server from the worktree on a free port (not 3000, 3001, 3085, 3086, 3098), PID recorded, killed by PID. Fresh game per run, `window.__test.throttleFps(20)`, fixed steps on. Paste `tmp/handover/missions/PROOF_BRIEF_RULES.md` (main checkout) verbatim into every brief under "## Standard rules for every proof and playtest agent (paste verbatim)". Barks and pool lines never reach the driver's `drain`: read them with `window.__test.combat.barkLog()` or `window.npcWorldBubbles.log`. Attacks go through the real `player-combat.js` punch path, not the bridge KO helper. Talks open with a real tap from the front (click 12 px right of a seated operator's sprite centre; the chair hit box is a known engine issue). Dismiss HaX's phone bark with `window.__test.dismissBlockingUi()`. Reach the server hall legitimately (badge station via the handover sheet, or Hollis); never set globals in the page except where a run says "seed". Each run is one Haiku job of 2 to 4 checks; a Sonnet checks any Haiku FAIL or surprising PASS before a fix. Record in `DELTA_LIVE.md` (run, game id, result).

| Run | Checks |
|---|---|
| R1 Operator hit | (a) hit Gwen once while seated: `ops_staff_upset` false to true once, HaX operator text once; (b) Adaeze's next pool line does not play for 3 min, no exchange, cooler off; (c) Adaeze's talk opens on "Please keep your distance. We're leaving." and exits |
| R2 Cascade gate and red floor | (a) Enter the ops floor and wait for the red screens (`architect_contact` true, floor lights red); read the first cooler pool line from `barkLog()`: no line says the load is holding or that it is almost done, and Adaeze's lines are the reworded two or her other two; (b) before first entry, stand in the adjacent room: if a pool line is heard through the door before contact, note the line (the reworded first line would then be wrong, so report it); (c) seed `cascade_armed` true with the pair at the cooler in phase `using` (force thirst): no pool line and no exchange line for 3 min after; both stay visible and return to their seats |
| R3 Leashes | Fresh game each: (a) hit Hollis, walk into the ops floor: he does not follow through the door and resumes his patrol; then walk back into his sight cone outside the fight and record whether a chat opens (`player_spotted:ray_hollis`), then use the badge station once with him still hostile. If a chat opens, the smallest fix is an appended `skipIfGlobal` latch set on `npc_hostile_state_changed` for `ray_hollis`; otherwise hand the "no latch on a punch" gap to the story stream; (b) Park in the vault: hit, climb out to the generator hall: he stops at the vault door and walks back; (c) Mercer in the control room: hit, walk into the server hall: he stops and walks back. Record the HaX fight texts fired once each |
| R4 Elena | (a) hit Elena once at the rack, walk into the ops floor: she does not follow, walks back to the rack; `elena_struck` false to true once; HaX Elena text once; (b) a talk tap on her gives the "past talking" toast; (c) the control-room password still comes from flag 2 or the operator sticky (read the sticky; do not print the value); (d) after the hit, cross the server hall twice (ops-floor door to the control-room door, then to the Kali console) and record any damage taken, her distance at closest and whether she closes in (by design she never does); she should stay away and cost at most one 2-damage jab; (e) with `elena_struck` true, trigger a Restart (after a player knock-out): she is talkable and `elena_struck` is false, a second hit sets it true again and the HaX Elena text does not repeat |
| R5 Credits | Seed the ending through the bridge (`--complete-task` for the main tasks, since `--set` does not replay `unlockAim`): (a) Elena struck, no KO: "ELENA RODRIGUEZ: Struck at the rack" and no other Elena line; (b) Elena KO after a hit: the KO line only; (c) untouched, met: the "Spoken to" line only; (d) turned, then struck, and turned, then KO: one Elena line each |
| R6 Room tone | (a) ops floor `room_tone_started`, `office_ambient` low; (b) server hall, control room, generator hall: ventilation bed; (c) checkpoint and cable vault: no profile bed |
| R7 Lines | (a) Adaeze's first talk opens on "Hello. I'm the grid scheduler..." with audio; (b) her sheet answer says "her handover", with audio; (c) the operator position's examine text says "a paper cup of water"; (d) her two reworded pool lines play with audio when she next drinks at the cooler after the red screens |

### 10.3 Sonnet walkthrough

One run from briefing to credits with office life on: briefing and team commit, the checkpoint (Hollis or the badge station), the ops floor (talk to both operators, hear one exchange, the Architect's first call and the red screens), the server hall (Elena, flags), control room, the plant if time allows, the warned ending, credits. Nothing blocks or reorders; report drag, confusion and anything that sounds wrong for 03:30 in an evacuating building.

## 11. Staged implementation

1. Slice A (data): 3.2 room tone, 6.1 pool and exchange gates, 3.1 observation text, 4.1 global, four HaX mappings and the credits changes. Static checks 10.1. Commit by explicit path.
2. Slice B (people): 2.2 leashes and Elena's cower block, the three ERB comment updates, the combat golden, the node test. Static checks. Commit.
3. Slice C (lines): 6.2 pool-line edits in the scenario and the two ink edits, header comments, compile, routes, dialogue review of the four lines, voice four clips, prune four. Commit scenario, inks, compiled JSON and audio by explicit path.
4. Slice D (live): 10.2 runs R1 to R7, then 10.3. Fixes as follow-up commits.
5. Build reviews per the skill: R1 on opus55, then Sonnet deltas; stop at the first clean round.
6. Docs: a pointer at the top of the November `HANDOVER.md` and `PLAN.md` to the DELTA files; in `STORY_FACTS.md`, fix `:137` (they leave at the generator room or control room; struck, they stay leashed and go quiet), add the two HaX texts and the Elena struck credits line, and the corrected Adaeze lines in section 3. In `CONTRACT.md`, add `elena_struck` and the six office-life globals (7 of section 0). Walkthrough and lab sheet do not change.

Every commit: stage explicit paths, check `git diff --cached --stat`, no attribution lines, never on main. New eventMappings go last.
