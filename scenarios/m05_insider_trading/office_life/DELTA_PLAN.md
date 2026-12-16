# m05 office life: delta plan to the current standard

Mission `m05_insider_trading`. Branch `feat/m05-office-delta`, worktree `.claude/worktrees/m05-office`, base main `4fac7e4f53`. A Sonnet agent builds from this plan. Line numbers are `scenarios/m05_insider_trading/scenario.json.erb` on the base; re-find them with `tools/scenario_grep.rb` before each edit, because appends shift them.

m05 office life is already built (November plan `PLAN.md`, build reviews `BUILD_REVIEW_R1.md` to `R5.md`, last office-life commit `4fd967fc43`). The December story rework came after it. This plan adds only what the current m02/m03 standard asks for and the build lacks. Everything not named here stays as it is. Live numbers come from `DELTA_MEASURE_R1.md` (games 24495 to 24505, tested on `c63a73bd64`).

## 0. Analysis

### What is live and stays

| Item | Where |
|---|---|
| `officePresets: true` | `:887` |
| `break_espresso` (capacity 2, use 22 s, `offWhen: qdc_staff_upset`, chatter `coffee`) | `:2234` to `:2241` |
| `qdc_fridge_milk` (tea, Lisa's trip), `break_bins` (tidy, Bernadette), both `offWhen: qdc_staff_upset` | `:2225` to `:2254` |
| `corridor_cooler` (`offWhen: qdc_cooler_off`; preset capacity and pool) | `:2029` to `:2035` |
| Thandiwe Moyo and Niamh Doherty (day pair, seated, caffeine and thirst, `qdc_staff` group, leash) | `:2095` to `:2175` |
| Bernadette Lyons (evening cleaner, appears on `room_entered:server_room`, caffeine and tidy, leash) | `:2180` to `:2220` |
| Lisa Park's tea trip to the fridge (two `room_entered` mappings, gated `!qdc_staff_upset`) | `:2087` to `:2091` |
| Thandiwe goes home on `room_entered:server_room` (four hide mappings) | `:2128` to `:2131` |
| Four exchanges (`ex_whispering`, `ex_collection`, `ex_heading_home` on Niamh; `ex_late_again` on Bernadette), each gated on `qdc_staff_upset: false` | `:2161` to `:2165`, `:2207` to `:2209` |
| Trouble: five HaX mappings set `qdc_staff_upset` (attack on Thandiwe, Niamh, Lisa, Bernadette; Lisa KO); two set `qdc_cooler_off` | `:1640` to `:1646` |
| Credits: "Nobody on staff hurt", "Nobody else on staff hurt", the KO lines | `:289` to `:296` |

### Cast classes (D78) on the base

From `--office-summary` (V1) on the base.

| NPC | Class | Needs now | This pass |
|---|---|---|---|
| Owen Gallagher | holding (`itemsHeld` office keycard, door log, password note; `rfidCard`), story-critical, open office | none | at-post mug (2.1), leash (2.2) |
| Patricia Morgan | holding and key source, story-critical, her office | none | leash (2.2) |
| Dr Ruth Halloran | task, research lab, plot-located | none | leash (2.2) |
| Lisa Park | task (talk_to_lisa), break room, in-room tea trip | tea | leash (2.2) |
| David Torres | plot-located, fighter (data centre) | none | never |
| torres_seen | scripted walk-by in the corridor | none | probe only (4.3) |
| HaX, Netherton, Nightshade, Patricia's phone, Recruiter, briefing, debrief | phone or cutscene | none | never |
| Thandiwe, Niamh, Bernadette | ambient | as built | pool gates (6.1), upset lines (6.2) |

No NPC is free, so no story NPC moves. Owen can take a need only at his post.

### Gaps against the current standard

1. **Room tone is not set.** No `roomTone` or `roomToneTypes` key, and no room authors `ambientSound`. The November plan put it last in slice 6 (`PLAN.md:293`); it was never built. m02 maps its staff room (`kitchen`) and IT office (`quiet_office`).
2. **No at-post need for a holding NPC** (D84; m02 `gary_mug`, m03 `ffion_mug`). Owen is the holder the player spends longest with and his atlas has `pose_drink` frames.
3. **Story re-check: no line changes.** All 21 pool lines, the four exchanges and the three ambient hubs were read against the December `STORY_FACTS.md`:
   - "Is the security person still in?" (`ex_whispering`) fits the cover (external security consultant) and is gated before the server room.
   - "Nobody will say who it's for" (`ex_collection`) fits Lisa's knowledge ("someone on the crypto team"); the staff know nothing of the operation (`STORY_FACTS.md:130`).
   - "Don't let them keep you past seven" (`ex_heading_home`) and "I'll be here till late" match staff leaving about 19:00 and Thandiwe going home at the server room.
   - Thandiwe's "Owen has the office ones. Dr Halloran signs out the lab's." matches `STORY_FACTS.md:109` and `:116`; the player asks for it, so it gives nothing away unasked.
   - Pool lines carry no codes, names or times that the story contradicts. m05 has no readable workstation with an owner-away lock (no `habits` on anyone), so there is no workstation text to re-check.
4. **Pools are plain lists** (`:2117` to `:2120`, `:2155` to `:2158`, `:2204` to `:2206`). Silence after trouble holds only through the stations' `offWhen`; a pair already at the machine when trouble starts can still chatter.
5. **Attacks.**
   - A hit on Owen, Patricia or Halloran short of a knock-out sets nothing: no global, no HaX text, no credits trace.
   - A hit on any ambient or Lisa sets `qdc_staff_upset`, but HaX says nothing and the credits still print "Nobody on staff hurt".
   - Owen, Patricia, Halloran and Lisa have no `behavior.hostile`, so a punched one chases the player out of the room (the m03 Ffion case). A knock-out away from the post drops Owen's or Patricia's held items somewhere HaX's relay does not expect.
   - The ambient ink has no upset opening: after a hit, Thandiwe still says "Can I help? I'm only the office manager."
   - V4 warns on all four needs NPCs; `E1_PROBE_PASSED` (`scripts/validate_office_life.rb:44`) stays `false` on every mission, so the live attack runs (10.2, R2 to R6) are the evidence.
6. **Maps since the build.** Three commits touched m05 room maps after 21 Nov: the vault rack (`dac36d3800`), the open-office copier (`8464f350c2`) and lobby wall fixtures (`5fc1622031`). None touches the break room or corridor. There is no lock threshold to re-measure (gap 3). Lisa's and Niamh's trips were re-measured on the base (`DELTA_MEASURE_R1.md` B) and still pass: Lisa stops 25.6 to 27 px short of post (limit 47), clears Niamh by at least 77 px; Niamh's cooler trip returns within 26.4 px.
7. **Docs.** The November `HANDOVER.md` and `PLAN.md` are superseded in places (seat positions, Bernadette's post and voice, "six mappings" where seven are live). They get a pointer to the DELTA files, not a rewrite.

### The needs clock

1.00 needs-minute per real minute at the proof setting (`throttleFps(20)`, fixed steps on), measured on m03 (`scenarios/m03_ghost_in_the_machine/office_life/MEASURE_R1.md` A) with the same engine; not re-measured here. Owen's first natural sip came 163 s after load (`DELTA_MEASURE_R1.md` A), as the formula predicts (45 to 35 at 4 per minute is 2.5 minutes).

## 1. Aim and tier

Tier 2 stays. Aim: bring m05 to the m02/m03 standard without touching the plot. Changes:
- room tone for four rooms (3.2);
- Owen's at-post mug (2.1);
- leashes for Owen, Patricia, Halloran and Lisa (2.2);
- a hit on any QDC staff member is recorded, gets one HaX text and a credits line (4.1);
- pool gates on the five chatter pools (6.1);
- one upset line each for Thandiwe, Niamh and Bernadette (6.2);
- live checks (10).

The lock and key structure does not move. No new rooms or NPCs. One new object. Three new voiced lines, one HaX text (written, not voiced), one credits line. VM flags stay required. `mission.json` stays `"playtest": "not_ready"`.

## 2. People

### 2.1 Owen's mugs (at-post only, the `ffion_mug` pattern)

Owen sips from his own mug on his desk and never leaves his post.

Fields on `owen_gallagher` (`:2285` onwards), after `taskOnKO` and before `rfidCard`; he has no `eventMappings`, so no index moves:
- `"needsHome": "owen_mug"`
- `"needsRooms": ["open_office_area"]`
- `"swivel": false`
- `"needs": { "thirst": { "initial": 45, "decayPerMin": 4, "urgentAt": 35 } }`

**Why thirst.** Thirst is met by `corridor_cooler` (main corridor) and the mug. `needsRooms: ["open_office_area"]` refuses the cooler, and the mug is `private` to him, so no one else uses it and he never walks. Caffeine would work the same way (the espresso machine is in the break room), but thirst gives `pose_drink` by default and is the measured setting.

New object in `open_office_area.objects`, with an ERB comment naming this plan:
```
{ "type": "dirty_mugs1", "id": "owen_mug", "name": "Owen's Mugs", "takeable": false,
  "position": { "x": 3.75, "y": 4.406, "elevation": 32 },
  "observations": "Owen's mugs. Most of them still half full.",
  "private": true, "owner": ["owen_gallagher"],
  "offWhen": "qdc_staff_struck",
  "affordance": { "satisfies": "thirst", "restores": 30, "useSeconds": 4, "capacity": 1,
                  "useSound": "drink_gulp", "seat": "stand", "useFrom": { "dx": 2.016, "dy": -0.625 } } }
```

**Placement, measured** (`DELTA_MEASURE_R1.md` A, placement 2 of 6, game 24497; moved after Run RM judging, see below):
- Measured spot: the right-hand end of Owen's desk (`zds_desk1`), top-left (184,141). Run RM (`DELTA_LIVE_RM.md`, Sonnet judging) failed it on the picture: it sat inside the map's `dirty_mugs1` pile on the phone, so no single mug read as his and the pile looked the same while he drank. **Moved to the left end of the desk by the monitor**: position x 3.75 (top-left room (120,141)), y and elevation unchanged, so the depth is unchanged. It overlaps the monitor's left foot by a few pixels and is clear of the phone and the pile. This position is not yet measured live: RM re-runs on it.
- Sprite centre now (127.5, 148) px; Owen's body centre (192, 128) px. `useFrom` is (body minus centre) / 32 = (2.016, -0.625), so the approach cell stays (196, 132), 5.7 px from his body centre, and he does not move. The mug is about 64 px from him; he holds a cup in the drink pose (the desk mug is not hidden while he drinks: stations are not hidden on use, only carried items are, npc-needs.js `pickUp`).
- previous measured numbers (still valid for the approach cell): runtime sprite centre (191.5, 148) px;
- approach cell (196, 132), **5.7 px** from his body centre, inside `HOME_EPS` (12 px);
- `elevation: 32`, not 16: at 16 the mug drew under the desk (depth -213 against the desk's -205). The elevated item with `useFrom` makes `approachTarget` return null, so `approachCell` takes the `useFrom` branch.

**Measured behaviour:** 14 forced sips over 600 s: max drift 0.35 px, `npc_left_post` never fired, pose `npc-owen_gallagher-pose_drink-down`, 3.8 to 4.0 s a sip. A talk opened mid-sip freezes him at post (0.11 px) and he finishes after it closes. The RFID clone mid-sip completed (drift 0.17 px). Suspend mid-sip aborts; after resume he sips again (0.20 px). `dirty_mugs1` is not in `DRINKABLE_CUPS`: the player only gets the examine popup.

**offWhen `qdc_staff_struck`.** Owen is not in the break room, so `qdc_staff_upset` (the break room's switch) is the wrong signal for him. `qdc_staff_struck` (4.1) turns true on any hit on staff, Owen included. While he is hostile or knocked out he is unavailable to the needs system anyway.

What does not change: his `itemsHeld`, `rfidCard`, `globalVarOnKO`, `taskOnKO`, ink, HaX's KO relay.

### 2.2 Leashes

Add `"behavior": { "hostile": { "leash": true } }` to `owen_gallagher`, `patricia_morgan`, `dr_halloran` and `lisa_park` (none has a `behavior` block on the base), the same form as Thandiwe (`:2112`) and Niamh (`:2150`). No `chaseRange`; the default comes from `combat-config.js`. A leashed NPC gives up past that range or when the player leaves its room, and walks home. A knock-out then happens in the NPC's own room, where HaX's relays and the item drops expect it. A punched NPC stays hostile (the base behaves the same): it cannot be talked to until the player restarts after a knock-out of their own, so a leash closes no route that was open before.

Side effect, kept on purpose: a `behavior.hostile` block makes each of them an authored fighter (guard, poise, the game-over Story offer). Update their entries in the combat stats golden (`grep -rn "owen_gallagher\|patricia_morgan\|dr_halloran\|lisa_park" test/ test/js` and regenerate the golden the way m03 did for Ffion).

### 2.3 Everyone else

Thandiwe, Niamh and Bernadette keep their needs, seats, breaks, hides and exchanges. Torres, the phone records and cutscene NPCs stay as they are.

## 3. Rooms and objects

### 3.1 Objects

One new object, `owen_mug`. No object moves. The positions diff against `positions_base.txt` shows only `owen_mug` added.

### 3.2 Room tone

Top-level, next to `"officePresets": true` (`:887`):
```
"roomTone": true,
"roomToneTypes": { "room_qdc_break": "kitchen", "room_qdc_open": "quiet_office", "room_qdc_servers": "server", "room_qdc_vault": "server" },
```
- Break room: `kitchen` (bed `kitchen_tone`), as m02's staff room.
- Open office: `quiet_office` (bed `office_ambient` at 0.35, no typing, no spots), as m02's IT office. The game runs from 16:30 with staff leaving about 19:00 and Owen still at his desk, so a low murmur fits; the full `office` profile (typing, copier, phones) would overstate a building emptying for the night.
- Server room and data centre: `server` (bed `server_room_ventilation` at 0.6). The data centre is the racks and the upload terminal.
- Unmapped, carried by the music: reception, main corridor, server hallway, research lab, Torres's office, Patricia's office. The engine has no time-of-day variant (`office-room-tone.js`), and these rooms are either empty or a single person working.
- `roomTone: true` also turns on the stations' `startSound` and `outputSound` presets and the duck under a heard line, which is wanted at the espresso machine.

## 4. Levers

### 4.1 A hit on staff counts

New global `qdc_staff_struck`, declared `false` next to `qdc_staff_upset` (`:843`).

Append five mappings as the last entries of HaX's `eventMappings` (`agent_0x99_handler`, list from `:1115`; its current last entry is the `exposure_call` ring ending at `:1719`). Never insert in the middle: the server keys handlers by index.
```
{ "_comment": "Office-life delta (office_life/DELTA_PLAN.md 4.1): a hit on a story NPC who holds or knows something is recorded. Appended last (index rule).",
  "eventPattern": "npc_attacked:owen_gallagher", "onceOnly": true, "setGlobal": { "qdc_staff_struck": true } },
{ "eventPattern": "npc_attacked:patricia_morgan", "onceOnly": true, "setGlobal": { "qdc_staff_struck": true } },
{ "eventPattern": "npc_attacked:dr_halloran", "onceOnly": true, "setGlobal": { "qdc_staff_struck": true } },
{ "_comment": "Office-life delta 4.1: a hit in the break room (qdc_staff_upset) is also a hit on staff.",
  "eventPattern": "global_variable_changed:qdc_staff_upset", "condition": "value === true", "onceOnly": true, "setGlobal": { "qdc_staff_struck": true } },
{ "_comment": "Office-life delta 4.1: one text, whoever was hit. Written, not voiced.",
  "eventPattern": "global_variable_changed:qdc_staff_struck", "condition": "value === true", "onceOnly": true,
  "sendTimedMessage": { "delay": 2500, "message": "Leave QDC's staff alone. They've done nothing to you." } }
```
- The text says the plain meaning and is true at any point in the mission, before or after the naming. It does not name or gender the insider.
- `npc_attacked` fires before `npc_ko`, so a fight that ends in Patricia's or Owen's knock-out sends this text first and the existing relay after (m02 and m03 do the same).
- Torres (data centre) and `torres_seen` are left out: the Torres fight is the story's own choice and has its own texts and credits.
- `qdc_staff_upset` keeps its meaning (break-room trouble). A hit on Owen, Patricia or Halloran does not silence the break room: the staff there do not see it.
- eventMapping `setGlobal` re-emits `global_variable_changed` even when the value does not change. The `onceOnly` on the last mapping keeps the text to one; tests require one false-to-true change, not exactly one event.

Credits (read in order, not by index):
- Add `&& !globalVars.qdc_staff_struck` to the conditions of "Nobody on staff hurt" (`:289`) and "Nobody else on staff hurt" (`:290`).
- New line after `:294`:
```
{ "text": "QDC STAFF: STRUCK, ON YOUR ACCOUNT", "style": "warning", "condition": "globalVars.qdc_staff_struck && !globalVars.patricia_ko && !globalVars.owen_ko && !globalVars.lisa_ko && !globalVars.halloran_ko && !globalVars.thandiwe_ko && !globalVars.niamh_ko && !globalVars.bernadette_ko" },
```
  A knock-out keeps its own line and no "STRUCK" line; the section never prints a bare heading (one of "Nobody...", "STRUCK" or a KO line always holds).

Debrief: no change. `closing:start` already lowers handler trust for knock-outs; a hit short of one is the credits line and HaX's text.

### 4.2 Owen's mug as a lever

None intended. The mug is life, not an opening: Owen never leaves his post, and his badge clone works mid-sip.

### 4.3 torres_seen

Not changed by this plan unless the probe fails. Run R6 (c) hits him during the walk-by. It fails if he chases out of the corridor, the `walkOut` does not finish, `torres_sighted` is not set, or he can be knocked out (he has no `globalVarOnKO`, and an unconscious Torres in the corridor contradicts the real one waiting in the data centre). On a failure the builder adds `"koImmune": true` to `torres_seen` and re-runs that step: punches then pass over him, he never turns hostile, `npc_attacked` is not emitted and he cannot be knocked out (`npc-hostile.js:563` to `:570`, `player-combat.js:828`). A scripted five-second walk-by is not a fight the story offers. Do not use `disableAttacks`: it is a scenario-level switch (`player-combat.js:17` to `:24`) and would turn off punching for the whole mission, the Torres fight included.

## 5. Openings

None new. m05's office-life openings stay as built.

## 6. Spoken lines

### 6.1 Pool gates

Turn the five pools into the object form, keeping the lines word for word:
```
"chatter": {
  "coffee": { "lines": [ ...the same four lines... ], "requireGlobal": { "qdc_staff_upset": false } },
  "cooler": { "lines": [ ...the same four lines... ], "requireGlobal": { "qdc_staff_upset": false } }
}
```
On Thandiwe (`:2117` to `:2120`), Niamh (`:2155` to `:2158`) and Bernadette (coffee only, `:2204` to `:2206`). `qdc_staff_upset` is declared `false` (`:843`), so the gates open at the start. The object form keeps the TTS cache keys, and V12 checks the gate. The stations' `offWhen` stays: it stops new trips; the gate stops a line from someone already at a machine.

### 6.2 Upset openings (three new voiced lines)

Each ambient ink declares `VAR qdc_staff_upset = false`. The engine syncs scenario globals into any story that declares a VAR of the same name (`npc-conversation-state.js:503` to `:521`) before the first Continue and on a restored story (`person-chat-minigame.js:636` to `:674`); Niamh's ink already reads `owen_knows_cover` this way.

**Ink shape.** m05's ambient inks never reach DONE or END: `goodbye` sets `hub_quiet`, fires `#exit_conversation` and diverts back to `choices`. The upset opening follows the same shape and is guarded by `hub_quiet`, so the divert back to `choices` is silent and does not play the line again:
```
=== choices ===
{qdc_staff_upset and not hub_quiet: -> upset}
... the existing hub, unchanged ...

=== upset ===
Thandiwe Moyo: Stay away from me, please.
~ hub_quiet = true
#exit_conversation
-> choices
```
Do not end the knot with `-> DONE` (it breaks the never-ends structure) or with a bare `-> choices` without setting `hub_quiet` (the line loops). After the exit tag the divert reaches the existing quiet branch, which resets `hub_quiet` to false and prints nothing (as after a goodbye). So every later talk starts at the guard again: the upset line plays once per talk, never twice inside one talk, and keeps playing for the rest of the game. That is intended: a staff member who has seen trouble says the same short brush-off each time.

The three lines:
- `m05_npc_thandiwe_moyo.ink`: `Thandiwe Moyo: Stay away from me, please.` The guard is the first line of `choices`.
- `m05_npc_niamh_doherty.ink`: `Niamh Doherty: Don't come near me. I'm not joking.` The guard goes above her multi-branch block (`hub_quiet` / `owen_knows_cover` / else), as its own line.
- `m05_npc_bernadette_lyons.ink`: `Bernadette Lyons: I know what you did. Keep your distance, love.` (Changed after build review R1 m2: the first wording said "heard", "in here" and "earlier", which is wrong when the hit came after she appeared or in the corridor.) The guard is the first line of `choices`.

**Who hears each line.** A punched NPC turns hostile and stays hostile (only a Restart after the player's knock-out calms it), and a talk tap on a hostile NPC gives the "past talking" toast. So nobody hears their own upset line; it comes from the staff who were not hit:
- Thandiwe's line: after a hit on Niamh or Lisa, before Thandiwe goes home at the server room.
- Niamh's line: after a hit on Thandiwe or Lisa.
- Bernadette's line: she arrives only when the player enters the server room, so she reacts to trouble from earlier in the day (a hit on Thandiwe, Niamh or Lisa). Her line names no place and no time, so it holds whether the hit came before or after she appeared, in her room or in the corridor.

The lines claim nothing that does not happen (no one rings security). The hub's other options are not offered on that talk. Run `npc-dialog-review` on the three new lines only, then voice them (tts-audio skill; voicing is accepted without asking). Lisa's ink (story) and Owen's, Patricia's and Halloran's are not changed.

### 6.3 Exchanges and barks

Unchanged. The four exchanges keep their gates; `torres_seen`'s "Evening." is untouched.

## 7. Sync budget

One new global, `qdc_staff_struck`: boolean, false to true only, set by `onceOnly` mappings. Five new HaX mappings; V8 office-life onceOnly mappings is 3/10 on the base and must stay at or under 10. Owen's needs state follows the same delta path as the ambient staff. Nothing new in `player_state`.

## 8. Field names

All existing: `needsHome`, `needsRooms`, `swivel`, `needs.thirst`, `behavior.hostile.leash`, object `position.elevation`, `private`, `owner`, `offWhen`, `affordance.{satisfies, restores, useSeconds, capacity, useSound, seat, useFrom}`, `roomTone`, `roomToneTypes`, pool `{ lines, requireGlobal }`, mapping `eventPattern`, `condition`, `onceOnly`, `setGlobal`, `sendTimedMessage`, credits `{ text, style, condition }`, conditionally `koImmune` on `torres_seen` (4.3). No engine change.

## 9. Costs and approvals

- Art: none (Owen's pose frames exist; the mug is a catalog sprite).
- Voicing: three clips (6.2), after the dialogue review.
- Owner calls: none needed to build. Notes for the owner are in `DELTA_HANDOVER.md`.

## 10. Test plan

### 10.1 Static, after each slice
- `ruby scripts/validate_scenario.rb scenarios/m05_insider_trading/scenario.json.erb`: 0 errors, 59 warnings: the base's 57, plus V4 on Owen (a needs NPC that can be attacked), plus one objective wiring warning for HaX's two onceOnly mappings on `global_variable_changed:qdc_staff_upset` (the existing trouble relay and the new struck setter), which is intended because both should fire. Any other new warning is a fault. V8 stays "office-life onceOnly mappings 3/10" (`npc_attacked` and `global_variable_changed` are not office-life events). Diff the info lines against `validator_info_lines.txt`.
- `ruby scripts/lock_key_diff.rb scenarios/m05_insider_trading/scenario.json.erb scenarios/m05_insider_trading/office_life/baseline_locks.json`: empty. Commit the regenerated m05 dungeon graph; restore any other scenario's graph.
- Positions diff against `positions_base.txt` (`measurement-recipes.md` section 9): only `owen_mug` added.
- `--office-summary` against the base V1 (`DELTA_HANDOVER.md`): Owen gains a needs row; nothing else changes. The `leash=` column (validate_office_life.rb:325-334) shows only the needs-room leash, never the hostile chase leash, so Patricia, Halloran, Lisa and Owen show `-`. The chase leash shows as class `fights` and is asserted by `test/js/m05-office-delta-credits.test.mjs` (`behavior.hostile.leash === true` on all four).
- V6 office-lines: the stored `office_life/v6_office_lines_base.txt` reads 0 clips, which cannot be right with 21 pool lines and four exchanges. Before slice C, re-run `app:break_escape:tts:office_lines` for m05 on the base, overwrite that file and record the count. After slice C: the count is unchanged (the rake task, lib/tasks/break_escape_tasks.rake:95-133, counts chatter pool lines, exchange and phone-call knot lines and event barks, not person-chat hub knots, so the three upset lines never enter it). Prove the upset lines are voiceable with the tts-audio person-chat coverage check instead: every line of the three `upset` knots has cached audio after voicing.
- Compile the three inks; `tools/run-ink-routes.sh` for m05; dialoguelint on the new lines and the HaX text.
- **Mapping indexes, a pass condition:** every NPC's existing `eventMappings` keep their indexes; HaX's five new mappings are its last five entries; `ruby tools/check_mapping_index_drift.rb main` passes.
- Grep `test/js` and `test/` for `owen_gallagher`, `patricia_morgan`, `dr_halloran`, `lisa_park`, `thandiwe_moyo`, `niamh_doherty`, `bernadette_lyons`, `qdc_staff_upset`, `chatter` shape assumptions on m05, and the credits text "Nobody on staff hurt"; run the hits; update the combat stats golden for the four new fighters. Check Rails goldens for m05 scenario text.
- `bin/rubocop` on any touched Ruby file.

### 10.2 Live proof: small runs

Keyless server from the worktree on a free port (not 3000, 3001, 3085, 3086, 3098), PID recorded, killed by PID. Fresh game per run, `window.__test.throttleFps(20)`, fixed steps on. Paste `tmp/handover/missions/PROOF_BRIEF_RULES.md` verbatim into every brief. Barks and pool lines never reach the driver's `drain`: read them with `window.__test.combat.barkLog()` or `window.npcWorldBubbles.log`. Attacks go through the real `player-combat.js` punch path, not the bridge KO helper. Talks open with a real tap from the front. Each run is one Haiku job of 2 to 4 checks; a Sonnet checks any Haiku FAIL or surprising PASS before a fix. Record in `DELTA_LIVE.md` (run, game id, result).

| Run | Checks |
|---|---|
| R1 Owen's mug | (a) first natural sip within 4 real min of load, pose `drink`; (b) 10 min: drift at most 2 px, no `npc_left_post`, no walk; (c) RFID clone mid-sip completes; (d) a reload mid-sip puts him at post |
| RM Owen's mug, picture | Numbers can pass while the picture fails, so this run needs shots, saved under `tmp/handover/missions/m05_office/`. The Haiku driver takes them (force the sips the way `DELTA_MEASURE_R1.md` A did, so the mid-sip frame is not left to luck); a Sonnet agent then reads the images with the Read tool and gives the verdict, because a Haiku pass on a picture does not count. (a) a shot of Owen at his post, idle, with the mug on the desk beside him; (b) a shot mid-sip (pose `drink`): the mug is on the desk surface (not on the floor, not under the desk), within about one body width of where he stands, and he is plainly at his desk; (c) the mugs read as Owen's, standing on his desk, and not as a pile on the floor next to an empty chair (the m04 failure). The art is the `dirty_mugs1` cluster on the desk's right end, overlapping the desk phone by design; that is accepted. If a shot shows the floor, a mug far from him, or a mug hidden under the desk, re-measure once (Fallback in section 11), and if that does not fix it drop 2.1. |
| R2 Owen leash and trouble | (a) hit Owen once, run into the corridor: he does not follow through the door and walks back; (b) `qdc_staff_struck` false to true once, HaX text once; (c) no `npc_use_started:owen_mug` for 5 min after; (d) break-room pools still speak (`qdc_staff_upset` stays false) |
| R3 Patricia and Halloran | (a) hit Patricia once: leash holds in her office, `qdc_staff_struck` true, text once; (b) fresh game, hit Halloran once: leash holds in the lab, text once; (c) knock Patricia out in her office: HaX relay still rings, items drop in her office |
| R4 Break-room hit | (a) hit Niamh while seated: `qdc_staff_upset` and `qdc_staff_struck` true once each, HaX text once; (b) no `npc_chatted` and no exchange line for 3 min, stations off; (c) Thandiwe's talk opens on "Stay away from me, please." and exits |
| R5 Pair mid-use | (a) Thandiwe and Niamh at the espresso in phase `using`: hit one; the other's next pool line does not play; (b) Lisa hit, not knocked out: leash holds in the break room, text once, a talk tap on Lisa gives the "past talking" toast, and Niamh's talk opens on her upset line and exits; a second talk with Niamh plays the upset line again, once, and exits (no loop inside one talk) |
| R6 Evening and torres_seen | (a) fresh game, enter the server room with no trouble: Bernadette appears, `ex_late_again` plays once; (b) fresh game, hit Thandiwe before the server room, then enter it: Bernadette's talk opens on her upset line and exits, `ex_late_again` does not play; (c) fresh game, hit `torres_seen` mid-walk: record whether he chases, finishes `walkOut`, sets `torres_sighted`, and whether he can be knocked out (4.3) |
| R7 Credits | Seed the ending through the bridge (with `--complete-task` for the main tasks, since `--set` does not replay `unlockAim`): (a) struck, no KO: "QDC STAFF: STRUCK, ON YOUR ACCOUNT", no "Nobody on staff hurt"; (b) Owen KO: the KO line, no "STRUCK"; (c) nobody touched: "Nobody on staff hurt" |
| R8 Room tone | (a) break room `room_tone_started` and `kitchen_tone` plays; (b) open office `office_ambient` low; (c) server room and data centre ventilation bed; (d) reception and corridor: no profile bed |

### 10.3 Sonnet walkthrough

One run from briefing to credits with office life on: Patricia, Owen (clone his badge mid-sip), Lisa, Halloran, naming, server room flags seeded, Bernadette's evening, data centre, a fate, the warned ending, credits. Nothing blocks or reorders; report drag, confusion and anything that sounds wrong for the evening.

## 11. Staged implementation

1. Slice A (data): 3.2 room tone, 6.1 pool gates, 4.1 global, five HaX mappings and the credits changes. Static checks 10.1. Commit by explicit path.
2. Slice B (people): 2.1 Owen's fields and `owen_mug` with the measured values, 2.2 leashes, the combat golden. Render the open office and look at the mug (the visual pass in 10.2 Run RM repeats this live). Static checks. Commit.
3. Slice C (lines): 6.2 three ink edits, compile, routes, dialogue review, voice. Commit inks, compiled JSON and audio by explicit path.
4. Slice D (live): 10.2 runs R1, RM, R2 to R8, then 10.3. Fixes as follow-up commits.
5. Build reviews per the skill: R1 on opus55, then Sonnet deltas; stop at the first clean round.
6. Docs: a pointer at the top of the November `HANDOVER.md` and `PLAN.md` to the DELTA files; in `STORY_FACTS.md` section 4 "Ambient staff", add the upset lines and HaX's struck text; section 6 "Staff harmed", add the struck credits line. Walkthrough and lab sheet do not change.

**Fallback.** If `owen_mug` stops holding on the build (approach cell over 12 px, or any walk in R1 b), re-measure once by `DELTA_MEASURE_R1.md` A's method. If nothing lands within `HOME_EPS`, drop 2.1 (fields and object) and keep the rest.

Every commit: stage explicit paths, check `git diff --cached --stat`, no attribution lines, never on main. New eventMappings go last.
