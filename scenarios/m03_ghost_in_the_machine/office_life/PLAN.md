# m03 office life: alignment build plan (delta to the m02 standard)

Mission `m03_ghost_in_the_machine`. Branch `feat/m03-office-life`, worktree `.claude/worktrees/m03-office`, base main `5b10c7ab1f`. A Sonnet agent builds from this plan. Line numbers are `scenarios/m03_ghost_in_the_machine/scenario.json.erb` on the base unless a file is named; re-find them with `tools/scenario_grep.rb` before editing, since appends shift them.

m03 office life is already built (November plan `docs/achitechture/M03_OFFICE_LIFE_PLAN.md`, build reviews R1 to R11 in this folder, last office-life commit `b70aff26fd`). This plan adds only what the current standard asks for and the build lacks. Everything not named here stays as it is. Live numbers quoted below come from `MEASURE_R1.md` (commit `d3745516c7`, tested on `96900ff94b`).

## 0. Analysis

### What is live and stays

| Item | Where |
|---|---|
| `officePresets: true`; `reception_coffee` (capacity 2, use 16 s, `offWhen: wh_staff_upset`, chatter `coffee`, radius 360) | `:670` to `:675` |
| `hallway_cooler` (use 20 s, `offWhen: wh_staff_upset`, radius 360) in `main_hallway` | `:1894` to `:1897` |
| `zainab_laptop` readable workstation, five `textVariants`; Zainab's `habits.screen` 24 s | `:676` to `:698`, `:880` |
| Zainab Hussain and Yusuf Demir (awareness cast, own atlases and visemes, seated on sofa and club chair), each with `behavior.hostile.leash` | `:865` to `:950`; leash `:878`, `:924` |
| Five day-only hide mappings each; mapped breaks and couplings | `:899` to `:907`, `:939` to `:947` |
| Three exchanges on Zainab, gated on `wh_staff_upset` and the three KO globals | `:889` to `:893` |
| Trouble globals set on HaX (struck, KO'd, Ffion KO by day, witnessed) and HaX texts | `:1428` to `:1441` |
| Credits and debrief reads of the staff globals | `:225` to `:231`; `ink/m03_closing_debrief.ink:587` |
| 34 office-life clips voiced, 0 uncached (V6) | stage 0 |

The November plan's `patrolOverride` send-home for the day staff was not built; the only `patrolOverride` hits are Terry's (`:2373` to `:2430`). Nothing to remove.

### Cast classes (D78) on the base

| NPC | Class | Needs now | This pass |
|---|---|---|---|
| Ffion Rees | holding (`itemsHeld` visitor badge and staff card, `rfidCard`), story-critical, start room | none | at-post-only need (2.1), chase leash (2.2) |
| Victoria Sterling | key and card source, plot-located | none | none |
| Terry Mott | patrolling guard | none | never |
| Danny Foster | plot-located (his office, night scene) | none | none |
| HaX, briefing cutscene, Netherton, Nightshade, night transition, debrief | phone or cutscene | none | never |
| Zainab Hussain, Yusuf Demir | ambient | caffeine, thirst | unchanged |

No existing NPC is free, so no story NPC moves. Ffion can take a routine only if she never leaves her post.

### Gaps against the current standard

1. Room tone is not set. The engine has no time-of-day variant for a profile (`public/break_escape/js/systems/office-room-tone.js:42` to `:57`; `systems/ambient-choice.js` reads `ambientSound` with no condition).
2. No short routine for a story NPC (D84). Ffion's atlas `public/break_escape/assets/characters/ffion_rees.json` has `pose_drink_*` and seated frames.
3. Ffion has no `behavior.hostile` block, so a punch makes her chase the player anywhere (`npc-behavior.js:1255` to `:1292`: an unleashed hostile follows the player out of the room). A knock-out away from reception drops her badge somewhere other than where HaX's text says it is ("on the floor by her", `:1100` to `:1104`).
4. The four chatter pools are plain lists with no `requireGlobal`. Silence after trouble holds today only through the stations' `offWhen`.
5. A hit on Ffion that does not knock her out sets nothing: the pair chat on, HaX says nothing and the credits forget it. The m02 standard gives an attack short of a knock-out one HaX text and one credits line (m02 `night_staff_attacked`, `patient_assaulted`).
6. No attack probe has been run on m03's needs NPCs. The engine probe `scenarios/test_needs_attack` passed its beats, but `E1_PROBE_PASSED` in `scripts/validate_office_life.rb:44` is still `false`, so V4 warns on every attackable needs NPC on every mission.
7. The reception and hallway maps are unchanged since 18 Nov, but 57 commits touched `npc-needs.js`, `workstation-state.js` and `seating.js` since then. The 24 s lock threshold needs a re-measure.

### The needs clock

Measured on m03 (`MEASURE_R1.md` A): **1.00 needs-minute per real minute**, both at the headless proof setting (`throttleFps(20)`, fixed steps on) and unthrottled at 60 fps (dipping to about 51). Zainab's thirst fell 6.0 per 120 s, three times in each run, and `clockMs` tracked wall time to within one 250 ms tick. The clock pauses while the VM is open (`npc-needs.js` `update()`), so time spent in the VM does not count. Every "N minutes" in this plan is real minutes outside the VM.

### Story re-check against the December story

All 34 office-life lines and the laptop text were read against `STORY_FACTS.md` sections 2 to 6. STORY_FACTS already cites the day-staff lines (`STORY_FACTS.md:24`, `:28`, `:74`, `:75`, `:78`, `:119`).
- Phase 2 (Sterling's clock and escape, Terry's walk, Danny's choice) all happens after the night turn, and the pair is hidden from the clone task onwards. No Phase 2 beat happens by day with them visible.
- "Is Danny back from client sites yet?" / "Evenings only, these days, I hear." and Yusuf's hub line match `STORY_FACTS.md:28` and `:119`.
- Laptop "Thu: Bench room full again. Sofa." matches the Thursday clock (`:37`); the after-hours team and pizza boxes match `:78`.
- Zainab's cooler line "Locked my screen. Old habit, that." matches her laptop locking on the cooler trip.

No contradiction. No existing line changes.

### Dialogue lint flag, `ink/m03_npc_zainab_hussain.ink:76`

"Not our clients. Not our business." hits the two-sentence `not-x-but-y` rule (`scripts/ink_runtime_check/dialoguelint.mjs:62`), which targets a negation followed by a correction ("Not doubt. Irritation."). This line is a doubled refusal with no correcting half: Yusuf closing the topic. The hit is a false positive. The line stays as voiced; no re-voice.

## 1. Aim and tier

Tier 2 stays. Aim: bring m03 to the m02 standard without touching the plot. Five changes and a set of live checks:
- a short at-post routine for Ffion (2.1);
- a chase leash for Ffion (2.2);
- room tone for the server room (3.2);
- a hit on Ffion counts as trouble, with a HaX text and a credits line (4.1);
- pool gates on the four chatter pools (6.1);
- live: attack probe, trip and lock re-measure, Ffion routine proof, room-tone listen (10).

The lock and key structure does not move. No new rooms, NPCs, spoken lines or art. One new HaX phone text (written, not voiced) and one credits line. VM flags stay required. `mission.json` stays `"playtest": "not_ready"`.

## 2. People

### 2.1 Ffion's mug (at-post-only, the m02 `gary_mug` pattern)

Ffion sips from her own mug on the reception counter and never leaves her post. One need, one source, and the source is within reach of where she stands.

Fields on `ffion_rees` (`:765` onwards), added after `globalVarOnKO` and before `eventMappings` (her seven mappings keep their indexes; fields are not indexed):
- `"needsHome": "ffion_mug"`
- `"needsRooms": ["reception_lobby"]`
- `"swivel": false`
- `"needs": { "thirst": { "initial": 45, "decayPerMin": 4, "urgentAt": 35 } }`

**Why thirst, not caffeine.** `reception_coffee` satisfies caffeine and stands in her own room, so with caffeine a busy or unreachable mug would send her to the coffee machine (`npc-needs.js:1996` to `:2002` falls back to the nearest permitted source). Thirst is met only by `hallway_cooler`, in `main_hallway`, which `needsRooms: ["reception_lobby"]` refuses (`_permitted`, `npc-needs.js:1505` to `:1513`, `:1533` to `:1535`, filter `:1953`), and by her mug. The mug is `private` to her, so Zainab and Yusuf never use it (`:1535`). The pose is `drink` by default for thirst.

**Why these numbers.** The player meets Ffion in the first minute and is gone from reception within a few. With 45/4/35 the first sip comes 2.5 minutes after load; a sip restores 30 (35 to 65), so later sips come every 7.5 minutes. Measured with nothing forced: first sip at about 2.5 minutes after load, second about 7.6 minutes after the first (`MEASURE_R1.md` B5). A forced level of 5 gives two sips back to back (5 to 35 to 65, the first stops exactly on `urgentAt`); harmless, and only a test bridge does it.

New object in `reception_lobby.objects`, after `zainab_laptop` (`:698`), with an ERB comment naming this plan:
```
{ "type": "dirty_mugs1", "id": "ffion_mug", "name": "Ffion's Mugs", "takeable": false,
  "position": { "x": 6.55, "y": 2.7, "elevation": 16 },
  "observations": "Ffion's mugs. Builder's tea, every one of them gone cold.",
  "private": true, "owner": ["ffion_rees"],
  "offWhen": "wh_staff_upset",
  "affordance": { "satisfies": "thirst", "restores": 30, "useSeconds": 4, "capacity": 1,
                  "useSound": "drink_gulp", "seat": "stand", "useFrom": { "dx": 0.716, "dy": 1.98 } } }
```

**Sprite.** `dirty_mugs1` is the only mug sprite outside `DRINKABLE_CUPS` (`public/break_escape/js/systems/consumables.js:83` to `:91`), so the player cannot drink it. The reception Tiled map lists it in a tileset (gid 847) but places no instance, and a render shows one sprite. It draws as a cluster of mugs, hence the plural name and the line about every one gone cold: a receptionist who never gets to finish a cup.

**Placement, measured** (`MEASURE_R1.md` B, placement 2 of 6). Ffion's spawn `{ x: 7.5, y: 4.9 }` tiles is her body centre (240, 156.8) px, on open floor below and to the right of the counter's east end. The mug sits on the counter's east end, about two tiles up and left of her:
- runtime sprite centre (217.5, 93) px;
- `useFrom` worked out as m02 did: `dx = (240 - 217.5) / 32 = 0.716`, `dy = (156.8 - 93) / 32 = 1.98`;
- approach cell (244, 156), **4.08 px** from her body centre, inside `HOME_EPS` (12 px), so a use starts where she stands and a `resume` does not walk her home;
- branch: the mug is elevated and has `useFrom`, so `approachTarget` (`npc-needs.js:257` to `:281`) returns null and `approachCell` takes the `useFrom` branch. Without `elevation` the sprite-edge branch runs, the cell lands outside `HOME_EPS` and the mug floats off the counter, so keep `elevation: 16`.
- Render: the mug sits on the counter, not floating, clear of the talk and clone spot; the build's live proof keeps a committed screenshot of it.

**Measured behaviour with these values** (forced sips over 11 needs-minutes; suspend and resume mid-sip): max drift 0.43 px; `npc_left_post` never fired; pose `npc-ffion_rees-pose_drink-left`, about 4 s a sip; after each sip the needs mode shows `returning` for under a second while she is already at her post (0.4 px) and no walk starts. A `suspend` aborts the sip; after `resume` she sips again and ends idle 0.45 px from spawn.

**offWhen.** By day `wh_staff_upset` is the one trouble switch for the whole office: the coffee station and cooler already read it. A receptionist who has just been hit, or seen a colleague hit, does not stand there sipping tea, so her mug reads it too. While she is hostile, knocked out or hidden she is not available to the needs system at all (`isAvailable`, `npc-needs.js:1393` to `:1397`, checked in `_tickNpc` near `:1577`): her thirst decays, but she never acts on it. That covers her night exit (NO-21 hide) and both knock-outs. A night hit sets `receptionist_attacked` but not `wh_staff_upset` (4.1); if she calms down at night she may sip again, which is accepted (the office is empty and she came back for her charger).

What does not change: her `itemsHeld`, `rfidCard`, `globalVarOnKO`, every event mapping (the `card_cloned` count, the night charger bark, the NO-21 and A18 hides, the day-KO latch), her ink, her chat background. No print-by-command: Ffion produces nothing.

### 2.2 Ffion's chase leash

Add `"behavior": { "hostile": { "leash": true } }` to `ffion_rees` (next to the needs fields; if a `behavior` block already exists, merge into it), the same form as Zainab (`:878`) and Yusuf (`:924`). Neither sets `chaseRange`, and neither does Ffion: the default comes from `combat-config.js` (`resolveChaseRange`, `hostile-config.js:81`). A leashed NPC gives up past that range from its post, or as soon as the player leaves its room, and walks home (`npc-behavior.js:1255` to `:1292`). A hit Ffion therefore fights in reception or not at all, and a knock-out drops her badge and card in reception, where HaX's text puts them.

Side effect, kept on purpose: a `behavior.hostile` block also makes Ffion an authored fighter, as Zainab and Yusuf are (guard, poise, and the game-over Story offer; her `combat_stats_golden.json` entry changed for that reason, `scenario.json.erb:797`). She is not "leash only". Needs exception, also deliberate: she holds the visitor badge and staff card (`itemsHeld`, `rfidCard`), which the skill's story-safe check (`SKILL.md:246`) bars from needs keys, but the check allows an at-post need for a holding NPC whose source is in reach of her post and who never walks (the m02 `gary_mug` pattern). 2.1 is that case: one need, one source, `needsHome` on her post, no trips.

### 2.3 Everyone else

No change to the cast. Victoria, Terry, Danny and the phone and cutscene records keep no needs. Zainab and Yusuf keep their needs, breaks, couplings, hides, exchanges and leashes.

## 3. Rooms and objects

### 3.1 Objects

One new object, `ffion_mug` (2.1). No object moves. The positions diff must show only `ffion_mug` added.

### 3.2 Room tone

Top-level, next to `"lighting"` (`:615`):
```
"roomTone": true,
"roomToneTypes": { "room_zds_servers": "server" },
```
- `server_room` gets the `server` profile (`public/break_escape/js/data/room-tones.json`: bed `server_room_ventilation` at level 0.6). It suits day and night, and the server room is played at night. The sound is already loaded (`sound-manager.js:122`).
- Every other m03 room type (`room_zds_reception`, `room_zds_hall`, `room_zds_conference`, `room_zds_hall_exec`, `room_zds_ceo`, `room_zds_office`) stays unmapped. The engine has no night variant, and an office murmur at 23:00 would contradict the closed building; the music carries those rooms, as m02 leaves its unmapped rooms to its playlist.
- The conference room does not take the `meeting` profile: that profile's bed is `null` with no typing and no spots, so the mapping would change nothing audible.
- `roomTone: true` also turns on the stations' `startSound`/`outputSound` presets and the duck under a heard line. That is wanted by day at the coffee station.
- Profile beds do not bleed into a neighbour (`room-tones.json` `_comment`), so the hallway outside the server room stays quiet.

## 4. Levers

### 4.1 A hit on Ffion counts as trouble

New global `receptionist_attacked`, declared `false` next to `receptionist_ko` (`:2766`).

Append two mappings as the last two entries of HaX's `eventMappings` (`agent_0x99`, the list that holds `:1428` to `:1448` and runs on past `:1449`; after its current last entry, never in the middle, because the server keys handlers by index):
```
{ "_comment": "Office-life alignment (office_life/PLAN.md 4.1): any hit on Ffion, day or night, is recorded for the credits and gets one HaX text. Appended last (index rule).",
  "eventPattern": "npc_attacked:ffion_rees", "onceOnly": true,
  "setGlobal": { "receptionist_attacked": true },
  "sendTimedMessage": { "delay": 2500, "message": "Hands off the receptionist. She's a bystander." } },
{ "_comment": "Office-life alignment (office_life/PLAN.md 4.1): by day the staff see it, so a hit on Ffion short of a knock-out upsets them as a day KO does. No text of its own. Appended last (index rule).",
  "eventPattern": "npc_attacked:ffion_rees", "condition": "globalVars.mission_phase !== 'act2_infiltration'", "onceOnly": true,
  "setGlobal": { "wh_staff_upset": true } }
```
- The text is a phone text, written, not voiced, like the other HaX trouble texts. It says the plain meaning (memory: NPCs no riddle talk). It is true by day and at night.
- `npc_attacked` fires before `npc_ko` (`player-combat.js:50` to `:77`), so a fight that ends in a knock-out sends this text first and the knock-out text after. m02 does the same for its night staff (attack text, then KO text), and the two say different things (stop hitting her; her badge is on the floor).
- `wh_staff_attacked` is not set: it drives "Leave the staff alone" and the "SOMEONE STRUCK BY DAY" credits line about Zainab and Yusuf.
- Effect by day: both stations and the mug switch off, the exchanges and (after 6.1) the pools fall silent, Zainab's and Yusuf's ink open on `upset`, the laptop text turns to the snapped-shut variant. All of that already exists for a day KO of Ffion. No plot path reads `wh_staff_upset`.

Credits line, after `:226` (the credits list is read in order, not by index):
```
{ "text": "FFION REES, WHITEHAT RECEPTION: STRUCK AT HER OWN DESK", "style": "warning", "condition": "globalVars.receptionist_attacked === true && globalVars.receptionist_ko !== true" },
```
A knocked-out Ffion keeps the existing "KNOCKED OUT AT HER OWN DESK" line and no other.

### 4.2 The laptop lever

Unchanged, subject to the re-measure in 10.2. If the margins break, change a station's `useSeconds` (the free lever), not the 24 s threshold, and record why in the ERB comment at `:880`.

## 5. Openings

None. m03 has no physical-pentest openings in office life, and this pass adds none.

## 6. Spoken lines

No new spoken lines. No existing line changes. Voicing cost: none. V6 must still show 34 office-life clips and 0 uncached after the build.

### 6.1 Pool gates

Turn each of the four pools into the object form with a gate (NPC_NEEDS_SYSTEM.md 5.6a, `docs/achitechture/NPC_NEEDS_SYSTEM.md:642` onwards), keeping the lines word for word:
```
"chatter": {
  "coffee": { "lines": [ ...the same four lines... ], "requireGlobal": { "wh_staff_upset": false } },
  "cooler": { "lines": [ ...the same four lines... ], "requireGlobal": { "wh_staff_upset": false } }
}
```
On Zainab (`:885` to `:888`) and Yusuf (`:930` to `:933`). `wh_staff_upset` is declared `false` (`:2837`), so the gate opens at the start. The gate is read live (`npc-needs.js:347` to `:383`). The object form keeps the TTS cache keys (`tts_line_extractor.rb:145` to `:156`) and the validators read it (`scenario_bark_validator.rb:37`, `:175` to `:181`; `validate_office_life.rb:346` to `:359`). The stations' `offWhen` stays: it stops the trips; the gate stops a line from a pair already at a machine when trouble starts.

### 6.2 Exchanges and barks

Unchanged. The three exchanges keep their gates. The two barks (`npc_caught_at_post:zainab_hussain`, Yusuf's "Ffion? Ffion!") keep theirs.

## 7. Sync budget

One new global, `receptionist_attacked`: a boolean, false to true only, set once (`onceOnly`). `wh_staff_upset` gains one more writer; it stays monotonic. Ffion's needs state follows the same path as the day staff's. Nothing new in `player_state`.

## 8. Field names

All existing: `needsHome`, `needsRooms`, `swivel`, `needs.thirst`, `behavior.hostile.leash`, object `position.elevation`, `private`, `owner`, `offWhen`, `affordance.{satisfies, restores, useSeconds, capacity, useSound, seat, useFrom}`, `roomTone`, `roomToneTypes`, pool `{ lines, requireGlobal }`, mapping `eventPattern`, `condition`, `onceOnly`, `setGlobal`, `sendTimedMessage`, credits `{ text, style, condition }`. No engine change.

## 9. Costs and approvals

- Art: none (Ffion's pose frames exist; the mug uses a catalog sprite).
- Voicing: none. The HaX text and credits line are written text.
- Owner calls: none needed to build. The open notes for the owner are in `HANDOVER.md`.

## 10. Test plan

### 10.1 Static, after each slice
- `ruby scripts/validate_scenario.rb scenarios/m03_ghost_in_the_machine/scenario.json.erb`: 0 errors. Warnings: 15 (the 13 on the base, plus V4 on Ffion as Gary in m02, plus one wiring warning because the two `npc_attacked:ffion_rees` mappings can pass together, which is intended). Diff the info lines against `validator_info_lines.txt`.
- `ruby scripts/lock_key_diff.rb scenarios/m03_ghost_in_the_machine/scenario.json.erb scenarios/m03_ghost_in_the_machine/office_life/baseline_locks.json`: empty. Commit the regenerated m03 dungeon graph; restore any other scenario's graph.
- Positions diff against `positions_base.txt` (one-liner in `.claude/skills/mission-office-life/references/measurement-recipes.md` section 9): only `ffion_mug` added.
- `--office-summary` against `v1_summary_base.txt`: Ffion gains a needs row; nothing else changes.
- V6 office-lines count: 34 clips, 0 uncached.
- `tools/run-ink-routes.sh` (scenario text edit) and dialoguelint on the new HaX text.
- **Mapping indexes, a pass condition:** Ffion's seven `eventMappings` keep indexes 0 to 6 (the new fields sit outside the list); HaX's two new mappings are the last two entries of its list; `tools/check_mapping_index_drift.rb main` passes.
- Grep `test/js` and `test/` for `ffion_rees`, `zainab_hussain`, `yusuf_demir`, `reception_coffee`, `hallway_cooler`, `receptionist_ko` and `chatter` shape assumptions on m03; run the hits. Check Rails goldens for m03 scenario text (credits list).

### 10.2 Trip and lock re-measure (live)
Keyless server from the worktree on a free port (not 3000, 3001, 3085, 3086, 3098), PID from `ss -ltnp`, killed by PID. Fresh game per run, `window.__test.throttleFps(20)`, fixed steps on (the needs clock runs at real time there too). Recipe: `measurement-recipes.md` section 3.
- Five coffee trips and five cooler trips for Zainab. Record `expectedAwayMs` from the `npc_left_post` payload, real away (`npc_left_post` to `npc_returned_post`), `zainab_laptop_owner_away` and `zainab_laptop_screen_locked`.
- Pass: coffee expected at least 3 s under 24 s and the laptop open on every coffee trip; cooler expected at least 3 s over 24 s and locked on every cooler trip. If either margin breaks, adjust that station's `useSeconds` (4.2) and re-measure. The lock test compares `expectedAwayMs` with the 24 s threshold (`workstation-state.js:168`), not real away time, so "3 s" is a margin to 24 s: coffee at most 21000 ms, cooler at least 27000 ms.

### 10.3 Ffion routine (live)
One fresh game each where a check needs a clean state. Poll for her `using` phase before acting; open the talk with a real tap from the front.
1. Natural rhythm, nothing forced: first sip by 4 real minutes after load (expected 2.5; time it with no conversation or VM work in between), second within 9 minutes of the first (expected 7.5), pose `drink` on each.
2. Over 10 real minutes: drift from spawn at most 2 px, `npc_left_post` never fires, no walk starts. A `returning` mode under one second while she is within `HOME_EPS` of her post is expected (measured); `returning` with a walk, or for over a second, fails.
3. A talk opened mid-sip opens normally and she ends at her post.
4. The RFID clone works mid-sip and `card_cloned` still counts (`reception_badge_cloned` true).
5. `conversation_closed:ffion_rees` still sends Yusuf for coffee (`:945`).
6. At night the charger bark plays and the NO-21 hide still fires; no sip while hidden.
7. A day KO drops the badge and card as before; the mug is never used again.
8. `wh_staff_upset` set (hit Zainab): Ffion stops sipping (no `npc_use_started:ffion_mug` for 10 minutes).
9. A reload mid-sip puts her at her post.

### 10.4 Attack probe (live)
Attacks through the real `player-combat.js` punch path, not the bridge KO helper. Fresh game per step, since each expects one `wh_staff_upset` write.
1. Zainab seated at her laptop: hit, then KO.
2. Zainab on the walk to the cooler, in the north doorway of reception: hit.
3. Yusuf at the coffee machine in phase `using`: KO.
4. Ffion hit once, not knocked out.
5. Zainab and Yusuf mid-exchange at the coffee machine: hit one.
6. Ffion's leash: hit Ffion by day, run into `main_hallway`; she does not follow through the door and walks back to her post. Then hit her in reception until knocked out: she falls in `reception_lobby`, and her badge and card can be picked up there.

For steps 1 to 5: `wh_staff_upset` true once; both stations and the mug off (no new `npc_use_started`); no `npc_chatted` and no exchange line for three minutes after; Zainab's and Yusuf's talk opens on `upset`; the leash holds and nobody chases out of `reception_lobby`/`main_hallway`; a reload keeps the state. HaX "Leave the staff alone" once for steps 1, 2, 3 and 5, not for step 4. Step 4 instead: `receptionist_attacked` true, HaX "Hands off the receptionist. She's a bystander." once, and at the credits the line "STRUCK AT HER OWN DESK" (seed the ending through the bridge). Step 6 after a KO: credits show "KNOCKED OUT AT HER OWN DESK" and not "STRUCK". One night run: hit Ffion after the night turn; `receptionist_attacked` true and the text once, `wh_staff_upset` stays false.
Record step, game id and result in `LIVE_ATTACK.md`. V4 stays a warning after this: the switch is the global `E1_PROBE_PASSED` constant, which this branch does not touch.

### 10.5 Room tone (live)
- Night, enter `server_room` from `main_hallway`: `room_tone_started:server_room` once and the `server_room_ventilation` bed plays. Back in `main_hallway`: that bed stops and no bed plays there.
- Day, `reception_lobby`: no profile bed starts (no `room_tone_started:reception_lobby`), and when the pair use the coffee station its `startSound` plays.
- Night, `reception_lobby`, `executive_wing_hallway` and the conference room: no profile bed.
- Record in `LIVE_TONE.md`.

### 10.6 Walkthrough
Run the m03 critical path once with office life on (clone Ffion's badge mid-sip, interview, night, server room flags seeded, ending). Nothing blocks or reorders.

## 11. Staged implementation

1. Slice A (data): 3.2 room tone, 6.1 pool gates, 4.1 global, two HaX mappings and the credits line. Static checks 10.1. Commit by explicit path.
2. Slice B (Ffion): 2.1 fields and `ffion_mug` with the measured position and `useFrom`, 2.2 leash; render reception and look. Static checks 10.1. Commit.
3. Slice C (live): 10.2, 10.3, 10.4, 10.5, 10.6, each record committed (`LIVE_TRIPS.md`, `LIVE_FFION.md`, `LIVE_ATTACK.md`, `LIVE_TONE.md`). Fixes go in as follow-up commits.
4. Build reviews per the skill: round 1 on opus55, then Sonnet deltas; stop at the first clean round.
5. Docs: update this folder's `HANDOVER.md`; add a line to `STORY_FACTS.md` for Ffion's mugs and the hit text (who sees what by day); the walkthrough and lab sheet do not change.

**Fallback.** If the measured `ffion_mug` values stop holding on the build (approach cell over 12 px, or any walk in 10.3 step 2), re-measure once in the same way (`MEASURE_R1.md` B steps 4 and 5: work out `useFrom` from the runtime sprite centre and her body centre, then read the approach cell and the drift over a forced sip). If no placement lands within `HOME_EPS`, drop 2.1 entirely (fields and object) and keep the rest; Ffion stays without needs, as on the base.

Every commit: stage explicit paths, check `git diff --cached --stat`, no attribution lines, never on main.
