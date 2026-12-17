# m10 Full Disclosure: office-life delta plan

Branch `feat/m10-office-delta`, base `3b1c0a8c4b` (main, 17 Dec 2026). This plan brings the November office-life build (`PLAN.md`, `HANDOVER.md`) up to the m02/m03 standard after the December story rework. It is a delta: nothing built in November is rebuilt. Line numbers are for `scenario.json.erb` at the base unless another file is named.

## 0. Analysis

### 0.1 What is live

| Item | Where |
|---|---|
| Darren Price and Sofia Marchetti, ambient field support, at the yard kettle | `:2656` to `:2715` |
| `fp_kettle` (preset `kettle`, `offWhen: fp_staff_upset`, chatter `kettle_fp`) | `:2924` area |
| Chatter pools, plain lists, four lines each | Darren `:2676`, Sofia (same block, `:2690` onward) |
| Three exchanges on Darren, each gated `fp_staff_upset: false` plus a story window | `:2678` to `:2680` |
| Three mapped kettle breaks on Darren (`cooldown 150000`, `needs.set caffeine 20`), one coupling on Sofia | `:2684` to `:2686`, `:2713` |
| Hostile chase leash, `leash: true, chaseRange: 32`, both | each record |
| Trouble: seven onceOnly HaX mappings set `fp_staff_upset` (hit on Darren or Sofia; KO of Arakawa, Vector, Phantom, Quintero, Kowalczyk) | `:2059` to `:2065` |
| KO globals `fp_darren_ko`, `fp_sofia_ko`; `fp_staff_upset` declared false | `:4880` to `:4882` |
| Credits: Darren (KO, plain); Sofia (KO, upset, plain), twice in `credits_sections.json` (`:93`, `:258`) and twice in the ERB credits heredoc (`:980`, `:1145` area) | as listed |
| Ink `ink/m10_fp_support.ink`: `talk_darren`, `talk_sofia` (quiet-flag hub that never ends), three `ex_` knots | whole file |
| `"officePresets": true` | `:1349` |
| Hidden at `closing_done` via `after_end_json.('forward_post')` | each record |

Validator on the base (`ruby scripts/validate_scenario.rb scenarios/m10_full_disclosure/scenario.json.erb`): exit 0, **77 WARNING lines**. Office-life lines: kettle preset info (167), needs clocks Darren T1 10.0 min / P 23.33 min and Sofia T1 24.0 / P 28.0 (168, 169), V4 on both (174, 175: E1 attack probe not passed), V8 "heard_ globals 3/8; small keys 3/64". No V12 line (plain-list pools have no gate to check). Output kept in the worktree at `tmp/m10delta/validate_base.txt`.

### 0.2 Cast classes (unchanged by this delta)

| Class | NPCs | Office life |
|---|---|---|
| ambient | `darren_price`, `sofia_marchetti` | needs, pools, exchanges, levers (this delta) |
| story, yard | `director_netherton`, `hax_post`, `malhotra_post`, `quintero_post`, `arakawa_*`, `phantom_post`, `minder_post` | none: briefing, whodunit, story fights |
| holding / key | `nightshade_*` (koImmune, key) | none |
| bunker guards and fighters | duty guards, Imran, Haugen, Farah, raid copies, Wren at the core | none: story fights and stealth |
| phones | HaX, Ghost and others | none |

### 0.3 The seven gaps, checked for m10

1. **Room tone: gap, small.** No `roomTone` key anywhere in m10 (scenario_grep, 0 hits); no room authors `ambientSound`. m02, m03 and m05 all set it. m10's room types are bespoke (`room_m10_forward`, `_tunnel`, `_security`, `_workshop`, `_power`, `_hall`, `_gallery`, `_core`), so nothing maps by default. Fix in 3.1.
2. **Story-safe movement (D78/D84) and at-post needs: no gap.** Only Darren and Sofia move for needs; both are leashed and their only trips are to the kettle three tiles away in their own room. No holding NPC has a post where a drink fits: Nightshade is tethered or cuffed, and Netherton is a cutscene-driven director whose talks are opened by mappings throughout the yard phase. An at-post mug for him adds risk to the briefing and split cutscenes for a small gain. Declined.
3. **Spoken lines against the December STORY_FACTS: one gap.** Every pool line, exchange line and talk line was checked against `STORY_FACTS.md` (ambient staff row: "kettle, radios, door open; never name the team, kit or sign-out") and item 22 (keep the UTC clock, cut dawn cues; 06:00 UTC is evening in Montana). None leaks a code, flag, name or movement. Two dawn cues remain:
   - Darren's pool line "Fuel's good till dawn. Probably." (voiced).
   - Darren's plain credits clause "Field support. Kept the generator running till dawn." (four copies; credits are not voiced).
   No readable workstation text belongs to the extras. Fix in 6.1.
4. **Pool gates (V12): gap.** Both pools are plain lists. A line can play from someone already at the kettle after `fp_staff_upset` turns true (the kettle's `offWhen` stops new trips, not a line in progress), and after `release_fired` the yard can still hear "Soup's in the flask" if the player walks back. Fix in 6.2.
5. **Attack reactions: gap.** A hit on Darren or Sofia sets `fp_staff_upset` (kettle off, exchanges off) but HaX says nothing, Darren's credits have no trace short of a KO, and Sofia's upset clause also prints when the trouble was a team KO in the bunker. The ambient ink has no upset opening: after a hit on Darren, Sofia still says "Bitter out here, and we're out of sugar." Hostile bunker NPCs are story fights and out of scope. E1 (attack probe) has not passed on any mission, so V4 stays as a known warning. Fix in 4.1, 4.2 and 6.3.
6. **Maps and dressing since the build: no gap.** No `room_m10_*` map changed after 21 Nov. m10 has no workstations and no screen-lock thresholds, so nothing needs re-measuring. The story rework moved Arakawa's gate call to wait for `flag1_submitted` (`arakawa_call_queued`); Darren's break on `conversation_closed:arakawa_gate` now comes after flag 1 rather than before it. That is harmless (the break is a mapped kettle trip with a 150 s cooldown) and is checked in live run L2.
7. **Docs: gap.** The November `PLAN.md` section 3 says "No officePresets" and "Room tone: None"; the live ERB has `officePresets: true`, and this delta adds room tone. `HANDOVER.md` predates the story rework. Fix in 11, slice E.

New items found while checking:
- The story rework's HaX mappings were appended after the `fp_staff_upset` block (`:2066` to the `ko_power_passed` mapping, `:2090`, which closes the list at `:2091`). New HaX mappings in this delta go after the current last entry, never in the block at `:2059`.
- An existing test pins HaX's last mapping by position: `test/js/m10-ko-checkpoint.test.mjs:26-33` asserts `maps[maps.length - 1]` is the `room_entered:power_room` / `ko_power_passed` row. Appending turns it red, so slice A rewrites it (10.1). The other tests that read HaX's list (`m10-blind-minors.test.mjs:35-47`, `m10-console-task-skipped.test.mjs:34-46`, `m10-hostile-choice-cues.test.mjs:74-80`) match by content or by "next after" and are unaffected.
- No live m10 branch touches the yard staff: of the nine m10 branches, only `feat/m10-erb` is ahead of main, by two merge commits with no content.

### 0.4 Needs clock

Unchanged. Darren first trip at 10.0 min, Sofia at 24.0 min, plus the three mapped breaks. The yard phase (briefing to breach) runs about 15 to 30 minutes, so the player sees at least one kettle trip and normally a paired use.

## 1. Aim and tier

Tier stays as built: a small forward-post treatment. This delta makes the two extras react when hurt, keeps their lines inside the story's clock, gives the bunker's server hall and power room a room-tone bed, and brings the docs up to date. No new NPC, object, room or puzzle. No change to any lock, key, task, flag or VM step.

## 2. People

No change to positions, homes, needs, leashes or chase range. Darren and Sofia keep `leash: true, chaseRange: 32` (a hit NPC fights back about every 2 s inside 32 px and does not follow the player out of the yard).

## 3. Rooms and objects

### 3.1 Room tone

After `"officePresets": true` (`:1349`) add:
```
"roomTone": true,
"roomToneTypes": { "room_m10_hall": "server", "room_m10_power": "server" },
```
- `server_hall` (racks) and `power_room` (switchgear) get the `server` profile: `server_room_ventilation` at 0.6 of ambient volume, no spots.
- `forward_post` stays unprofiled: it is outdoors and none of the seven profiles fits.
- `core`, `gallery`, `security_office`, `workshop_floor` and `blast_tunnel` stay quiet: the finale and the stealth rooms keep their silence.
- What else `roomTone: true` turns on, checked against the engine:
  - Typing loops follow the room's profile `typing` flag (`office-room-tone.js:135-142`). The `server` profile has `typing: false` and unprofiled rooms have no profile, so the seated guards in `security_office` start no typing loop. No profile in use has spots.
  - A profile's bed never bleeds into a neighbouring room (`ambient-choice.js:35-44`; step 3 uses authored `ambientSound` only, and m10 authors none).
  - Under room tone the object's `startSound` plays on `npc_use_started` (`npc-office-visuals.js:335-346`). `fp_kettle` takes the `kettle` preset with `startSound: "kettle_boil"` (`office-presets.json:6`), so the yard gains a kettle boil at the kettle on each trip, and the ambient bed ducks while a chat is open. Both are wanted.
  - Live run L6 checks all of this.

No object changes. Positions diff (section 10.1) must be empty.

## 4. Levers

### 4.1 Struck globals and HaX's text

New globals, declared `false` next to `fp_staff_upset` (`:4880`): `fp_darren_struck`, `fp_sofia_struck`, `fp_struck_said`.

Append six mappings as the **last** entries of HaX's `eventMappings` (the list that holds `:2059`; its current last entry is the `room_entered:power_room` mapping setting `ko_power_passed`), in this order: two setters, two text rows, two clearers. Never insert in the middle: the server keys mappings by index. Add an ERB comment above them, as the other appended blocks have.
```
<%# Office-life delta 4.1: a hit on the yard staff short of a knock-out. Each extra keeps their own struck global for the credits; HaX texts once, whoever was hit; a Restart calms them and clears the record. Appended last so no saved once index moves. %>
{ "eventPattern": "npc_attacked:darren_price", "cooldown": 0, "condition": "globalVars.fp_darren_struck !== true", "setGlobal": { "fp_darren_struck": true } },
{ "eventPattern": "npc_attacked:sofia_marchetti", "cooldown": 0, "condition": "globalVars.fp_sofia_struck !== true", "setGlobal": { "fp_sofia_struck": true } },
{ "eventPattern": "global_variable_changed:fp_darren_struck", "condition": "value === true && !globalVars.fp_struck_said && !globalVars.hax_jammed", "onceOnly": true, "setGlobal": { "fp_struck_said": true }, "sendTimedMessage": { "delay": 2500, "message": "Darren and Sofia are on our side. Leave them be.", "skipIfGlobal": "hax_jammed" } },
{ "eventPattern": "global_variable_changed:fp_sofia_struck", "condition": "value === true && !globalVars.fp_struck_said && !globalVars.hax_jammed", "onceOnly": true, "setGlobal": { "fp_struck_said": true }, "sendTimedMessage": { "delay": 2500, "message": "Darren and Sofia are on our side. Leave them be.", "skipIfGlobal": "hax_jammed" } },
{ "eventPattern": "npc_hostile_state_changed", "cooldown": 0, "condition": "data.npcId === 'darren_price' && data.isHostile === false && data.reset === true", "setGlobal": { "fp_darren_struck": false } },
{ "eventPattern": "npc_hostile_state_changed", "cooldown": 0, "condition": "data.npcId === 'sofia_marchetti' && data.isHostile === false && data.reset === true", "setGlobal": { "fp_sofia_struck": false } }
```
- The setters have no `onceOnly`, `"cooldown": 0` and the `!== true` condition. A hit NPC fights back about every 2 s, so a player can be knocked out by Darren or Sofia in the yard. A Restart then calms them (`npc-hostile.js`, `resetHostilesForRespawn`, emits `npc_hostile_state_changed { npcId, isHostile: false, reset: true }`), and the clearers wipe the struck global so the credits do not charge the player with a fight the game took back. Because the setters are not spent, a second hit after a Restart sets the global again. The `!== true` condition stops every later hit while it is already true from re-emitting `global_variable_changed`. The clearers follow m10's own hall-guard clearers (`scenario.json.erb:1817-1821`); m07 and m09 office-delta branches use the same setter shape.
- Each clearer matches only its own `npcId` and only `reset === true`, so a team KO, another NPC's reset or a non-reset hostility change does nothing.
- The two text rows keep `onceOnly` and the `fp_struck_said` guard, so there is one text per mission however many times the global flips. `onceOnly` is counted only after the condition passes (`npc-manager.js:1951-1955`), so a row skipped while HaX is jammed stays unspent. The clearers emit `global_variable_changed` with `value === false`, which the text rows' `value === true` condition ignores.
- `fp_staff_upset` stays true after a Restart, as built (it has no clearer; the kettle stays off and the upset lines stay). That is intended; testers should not log it.
- If HaX is jammed at the moment of the hit, the text does not come; the credits clause still records the hit. Accepted: the jam is short and a missed text costs nothing.
- The setGlobal-plus-text shape matches the live `release_fired` mapping (`:2073`). The text is written, not voiced (HaX texts are not TTS).
- The two existing onceOnly `npc_attacked` setters for `fp_staff_upset` (`:2059`, `:2060`) stay. The validator's CHECK 5 (`validate_scenario.rb:2685-2689`) warns when a onceOnly handler can pass alongside another handler on the same pattern, so the new non-once setters on `npc_attacked:darren_price` and `npc_attacked:sofia_marchetti` add two intended warnings (one per pattern). Do not make the setters onceOnly to clear them: that undoes the Restart reset. `test/js/m10-office-delta.test.mjs` asserts the two struck setters have no `onceOnly` and `cooldown: 0`.
- Then run `tools/check_mapping_index_drift.rb main`: only appended indices may differ.

### 4.2 Credits

In all four copies (`credits_sections.json` `:93` and `:258`, the ERB heredoc `:980` and its second copy near `:1145`), keeping the heredoc and the JSON the same parsed JSON (the render check at `scenario.json.erb:1236-1240` compares parsed values per key, and the heredoc is indented differently from the JSON file, so byte identity is neither true nor needed; the check skips silently when the JSON file is not reachable from the working directory, so the node test in 10.1 is the real guard):

Darren, clauses in this order:
1. KO clause, unchanged.
2. New: `{ "text": "Field support. Kept the lights on for the agent who went for him.", "condition": "globalVars.fp_darren_struck === true" }`
3. Plain clause, changed: `"Field support. Kept the generator running all night."` (was "till dawn").

Sofia, clauses in this order:
1. KO clause, unchanged.
2. New: `{ "text": "Welfare. Put the kettle away after the agent went for her.", "condition": "globalVars.fp_sofia_struck === true" }`
3. Upset clause, unchanged ("Put the kettle away when the shouting started.").
4. Plain clause, unchanged.

Clause order is the engine's first match (`closing-sequence.js:72`): KO, struck, upset, plain, so a struck clause can never show beside a KO. After a Restart the struck global is false again, so only the upset clause (still true) shows for Sofia and the plain clause for Darren.

No style on the struck clauses (only the KO clauses carry `warning`). The six o'clock ink and the debrief do not change: a hit short of a knock-out is the credits line and HaX's text.

## 5. Openings

None. The extras hold nothing and open nothing.

## 6. Spoken lines

### 6.1 Dawn cue

Darren's pool line "Fuel's good till dawn. Probably." becomes **"Fuel's good for the night. Probably."** Re-voice it (tts-audio skill; voicing is accepted without asking) and prune the old clip by the skill's method. Credits change in 4.2.

### 6.2 Pool gates

Convert both pools to the object form, same lines, same order (the object form keeps the TTS cache keys):
```
"chatter": { "kettle_fp": { "lines": [ ...the four lines... ], "requireGlobal": { "fp_staff_upset": false, "release_fired": false } } }
```
`release_fired` is declared `false` in `globalVariables`, so the gate is open from the start. `requiredGlobalsHold` (`js/systems/npc-needs.js:401-408`) is strict equality on every key. `fp_staff_upset` (`:4880`) and `release_fired` (`:4907`) are both declared false, so both gates are open at the start. `release_fired` is set only by the Seattle timer after flag 4 (`STORY_FACTS.md:419`), well after the breach, so leaving `ex_fp_kettle_on` and `ex_fp_radios` ungated on it is right.

Add `"release_fired": false` to the `requireGlobal` of `ex_fp_door_open` (`:2680`). The other two exchanges close before the breach and need no change.

### 6.3 Upset openings (two new voiced lines)

In `ink/m10_fp_support.ink` declare `VAR fp_staff_upset = false` (the engine syncs scenario globals into any story that declares a VAR of the same name). The file stands alone (no INCLUDE) and already declares the three `heard_ex_fp_*` globals, so this follows existing practice. `CONTRACT.md:300` says no ink file other than `m10_carryover_vars.ink` declares a scenario global: note the exception in the ink header comment and add one line to `CONTRACT.md` in slice E ("`m10_fp_support.ink` stands alone and declares the four office-life globals it reads"). Then:
```
=== talk_darren ===
{fp_staff_upset and not darren_quiet: -> darren_upset}
{darren_quiet: ...existing block unchanged...

=== darren_upset ===
Darren Price: Not now. I'm keeping my head down till this is over.
~ darren_quiet = true
#exit_conversation
-> talk_darren
```
Same shape for Sofia: guard as the first line of `talk_sofia`, knot `sofia_upset`, line **"Sofia Marchetti: The kettle's away. Best leave us to it."**, setting `sofia_quiet`.

- On every reopen person-chat syncs globals, then re-navigates to the knot of the saved choices (`person-chat-minigame.js:636-663`), so the guard at the top of `talk_darren` and `talk_sofia` runs on each talk, restored state included. A first talk goes straight to `currentKnot` (`:630-631`). These NPCs have no separate `start` knot that sets the quiet flag, so the first-talk gap seen in m06 and m08 does not arise: the upset line plays on a first-ever talk after a fight and once per later talk.
- The guard sits above the quiet block, so the divert after the exit tag reaches the quiet branch, which resets the flag and prints nothing. The upset line plays once per talk and never loops inside one.
- Do not end the knot with `-> DONE` (breaks the never-ending hub) or with a bare divert without setting the quiet flag (the line loops).
- Who hears it: a hit NPC turns hostile, and a talk tap on a hostile NPC gives the "past talking" toast. So Sofia speaks her line after a hit on Darren, and both speak theirs after a team KO.
- Both lines fit both causes of `fp_staff_upset` (a hit in the yard, or a team member knocked out and heard over the radio). They claim nothing that does not happen.
- Run `npc-dialog-review` on the two new lines only, then voice them.

### 6.4 Lines that stay

All other pool, exchange and talk lines stay as voiced in November.

## 7. Sync budget

Three new booleans, all delta-synced like every other global; nothing new in `player_state`. `fp_staff_upset` and `fp_struck_said` go false to true once. The two struck globals go true on a hit and back to false on a Restart (one key each time, no growth, and a second hit sets one again). V8 stays at "heard_ globals 3/8": `npc_attacked`, `npc_hostile_state_changed` and `global_variable_changed` are not office-life events.

## 8. Field names

`roomTone`, `roomToneTypes`, `chatter.<pool>.lines`, `chatter.<pool>.requireGlobal`, `exchanges[].requireGlobal`, `eventMappings[].{condition, cooldown, setGlobal}`, `sendTimedMessage.{delay, message, skipIfGlobal}`, credits `clauses[].{text, condition, style}`. All exist in the base or in m02/m05.

## 9. Costs

- Voicing: three clips (one re-voice, two new).
- No art, no PixelLab, no new sounds (the `server_room_ventilation` bed exists).
- Build: one Sonnet agent, slices A to E.

## 10. Test plan

### 10.1 Static checks (the builder runs these)

- Validator: 0 errors. Warning count: 79, the base's 77 plus the two intended CHECK 5 warnings on the `npc_attacked:darren_price` and `npc_attacked:sofia_marchetti` patterns. Any other new warning is a fault. V4 stays on both (E1 not passed). Diff the info lines against `office_life/validator_info_lines.txt`: expect no change to the preset and needs lines.
- `ruby tools/lock_key_diff.rb scenarios/m10_full_disclosure/scenario.json.erb scenarios/m10_full_disclosure/office_life/baseline_locks.json`: empty.
- Positions diff against `office_life/positions_base.txt`: empty.
- `scripts/validate_office_life.rb` `--office-summary` against `office_life/v1_summary_base.txt`: no row changes.
- Ink: compile `m10_fp_support.ink`, then `tools/run-ink-routes.sh` (required for any ink or scenario text edit).
- `ruby tools/check_mapping_index_drift.rb main`: only HaX's six appended indices are new.
- Grep `test/js`, `test/` and the Rails goldens for every edited id and text (`kettle_fp`, `fp_staff_upset`, `ko_power_passed`, "till dawn", "Fuel's good", and `darren_price` and `sofia_marchetti` scoped to m10 only: `m10_full_disclosure`, `m10_fp_support`). `darren_price` is also an awareness-course character id (`test/fixtures/combat_stats_golden.json` ca03 entries, several `test/js/ca*` tests): leave those alone. The golden's m10 entry must not move.
- Rewrite `test/js/m10-ko-checkpoint.test.mjs:26-33` (slice A): find the `ko_power_passed` row with `findIndex` on its content instead of `maps[maps.length - 1]`; keep the onceOnly assert, the `setGlobal` assert and the single-occurrence assert; add an assert that this row sits before the six office-delta rows (append order).
- New node test `test/js/m10-office-delta.test.mjs`, rendering the ERB through the validator (no rails runner): the six HaX mappings are the last six and in the 4.1 order; the two setters have `cooldown: 0`, no `onceOnly` and the `!== true` condition; each clearer matches only its own `npcId`, `isHostile === false` and `reset === true`, and sets only its own global to `false`; the two text rows keep `onceOnly`; the three globals are declared false; both pools are object form with both gate keys; `ex_fp_door_open` carries `release_fired: false`; the credits in `credits_sections.json` and the ERB heredoc are the same parsed JSON for all three keys (`safetynet`, `safetynet_join`, `in_memory`), with the new clauses in order; no "dawn" remains in m10 credits or chatter; `roomToneTypes` maps exactly the two types; both extras keep `behavior.hostile.leash === true`. Add any newly imported engine file to the test harness copy lists.
- Commit the regenerated m10 dungeon graph; restore any other scenario's graph.

### 10.2 Live runs (MI1 briefs these after the build)

Small runs, each one a Haiku can finish, on a keyless server from the worktree on port 3905. Paste `tmp/handover/missions/PROOF_BRIEF_RULES.md` (main checkout) verbatim into every brief. One run at a time; each closes its browser and stops its server by the PID it recorded.

Read barks with `window.__test.combat.barkLog()` or `window.npcWorldBubbles.log`: barks never reach the driver's `drain`. A pass on a global needs one false-to-true change, not exactly one `global_variable_changed` event (eventMapping `setGlobal` re-emits the event even when the value does not change). A hit NPC with `behavior.hostile` fights back about every 2 s: the leash keeps it in the yard, so step out after each hit.

| Run | Checks |
|---|---|
| L1 Hit Darren | (a) one hit, no KO: `fp_darren_struck` and `fp_staff_upset` false to true once each, HaX text once; (b) Darren does not follow through the blast-door gap or off the yard and walks back; (c) Sofia's talk opens on her upset line and exits; a second talk plays it again, once; (d) Restart: with `fp_darren_struck` true, get knocked out by Darren, then Restart. Darren is talkable (his upset line), `fp_darren_struck` is false, `fp_staff_upset` is still true (intended), a second hit sets `fp_darren_struck` true again, and HaX does not text a second time; (e) finish the mission after (d) without a second hit and read the credits: no Darren struck clause |
| L2 Hit Sofia, then Darren | (a) hit Sofia: `fp_sofia_struck` true, text once; (b) then hit Darren: `fp_darren_struck` true, no second text; (c) no `npc_use_started:fp_kettle` for 5 min |
| L3 Pool gates | (a) fresh game, both at the kettle: pool lines play; (b) set `fp_staff_upset` mid-use through the bridge: no further pool line and no exchange for 3 min; (c) fresh game, set `release_fired`, stand at the kettle: no pool line and no `ex_fp_door_open` line |
| L4 Team KO | fresh game, knock Arakawa out in the yard: `fp_staff_upset` true, no HaX struck text, both extras' talks open on their upset lines; no struck clause in the credits |
| L5 Credits | seed the ending through the bridge (with `--complete-task` for the main tasks, since `--set` does not replay `unlockAim`): (a) Darren struck, no KO: Darren's struck clause and Sofia's upset clause; (b) Darren KO: KO clause only for him; (c) nobody touched: "Kept the generator running all night." and "Kept the kettle on all night." |
| L6 Room tone | (a) enter `server_hall`: `room_tone_started:server_hall`, ventilation bed; (b) `power_room` the same; (c) `forward_post`, `core` and `security_office`: no `room_tone_started` and no typing loop; (d) kettle boil heard once per yard trip, at the kettle |
| L7 Re-voiced line | the new "Fuel's good for the night" clip plays from the cache, and the two upset lines play voiced |

Not proven in November and worth folding in if time allows: a real KO of Darren or Sofia giving the credits KO line and the six o'clock line that mentions it.

### 10.3 Sonnet walkthrough

One Sonnet run from briefing to credits on the base route with the yard staff untouched. Report: kettle trips and lines heard in the yard, any line that reads wrong for the moment (dawn, cheer during the Seattle countdown), room tone in the hall and power room, the warned ending then credits, and the credits lines for the two extras. Flags are seeded (VM runs happen elsewhere).

## 11. Staged implementation

- **Slice A, data:** 3.1 room tone; 4.1 globals and the six HaX mappings; 6.2 pool and exchange gates; the `m10-ko-checkpoint.test.mjs` rewrite. Static checks, then commit.
- **Slice B, credits:** 4.2 in all four copies. Render check, then commit.
- **Slice C, lines:** 6.1 pool text; 6.3 ink upset knots; compile, `run-ink-routes.sh`, `npc-dialog-review` on the three changed lines, voice them. Commit (audio included).
- **Slice D, tests:** the node test in 10.1, grep of tests and goldens, rubocop on any touched Ruby. Commit.
- **Slice E, docs:** a pointer at the top of the November `PLAN.md` and `HANDOVER.md` to the DELTA files (and a note in `PLAN.md` section 3 that `officePresets` is true and room tone is now set); `CONTRACT.md` gets the one line about `m10_fp_support.ink` (6.3); `SPOKEN_LINES.md` gets the three lines; `STORY_FACTS.md` ambient staff row gets the upset lines and HaX's struck text, and the credits section the struck clauses. Walkthrough and lab sheet do not change. Commit.
- After the build: a build review, then the live runs in 10.2 and the walkthrough in 10.3.

Fallback: if the room tone bed sounds wrong in the power room on L6, drop `room_m10_power` from the map and keep the hall.
