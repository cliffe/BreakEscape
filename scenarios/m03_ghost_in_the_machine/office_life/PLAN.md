# m03 office life: alignment build plan (delta to the m02 standard)

Mission `m03_ghost_in_the_machine`. Branch `feat/m03-office-life`, worktree `.claude/worktrees/m03-office`, base main `5b10c7ab1f`. A Sonnet agent builds from this plan. Line numbers are `scenarios/m03_ghost_in_the_machine/scenario.json.erb` on the base unless a file is named; re-find them with `tools/scenario_grep.rb` before editing, since appends shift them.

m03 office life is already built (November plan `docs/achitechture/M03_OFFICE_LIFE_PLAN.md`, build reviews R1 to R11 in this folder, last office-life commit `b70aff26fd`). This plan adds only what the current standard asks for and the build lacks. Everything not named here stays as it is.

## 0. Analysis

### What is live and stays

| Item | Where |
|---|---|
| `officePresets: true`; `reception_coffee` (capacity 2, use 16 s, `offWhen: wh_staff_upset`, chatter `coffee`, radius 360) | `:670` to `:675` |
| `hallway_cooler` (use 20 s, `offWhen: wh_staff_upset`, radius 360) in `main_hallway` | `:1894` to `:1897` |
| `zainab_laptop` readable workstation, five `textVariants`; Zainab's `habits.screen` 24 s | `:676` to `:698`, `:880` |
| Zainab Hussain and Yusuf Demir (awareness cast, own atlases and visemes, seated on sofa and club chair) | `:865` to `:950` |
| Five day-only hide mappings each; mapped breaks and couplings | `:899` to `:907`, `:939` to `:947` |
| Three exchanges on Zainab, gated on `wh_staff_upset` and the three KO globals | `:889` to `:893` |
| Trouble globals set on HaX (struck, KO'd, Ffion KO by day, witnessed) and HaX texts | `:1428` to `:1441` |
| Credits and debrief reads of the staff globals | `:227` to `:231`; `ink/m03_closing_debrief.ink:587` |
| 34 office-life clips voiced, 0 uncached (V6) | stage 0 |

The November plan's `patrolOverride` send-home for the day staff was not built; the only `patrolOverride` hits are Terry's (`:2373` to `:2430`). Nothing to remove.

### Cast classes (D78) on the base

| NPC | Class | Needs now | This pass |
|---|---|---|---|
| Ffion Rees | holding (`itemsHeld` visitor badge and staff card, `rfidCard`), story-critical, start room | none | at-post-only need (2.1) |
| Victoria Sterling | key and card source, plot-located | none | none |
| Terry Mott | patrolling guard | none | never |
| Danny Foster | plot-located (his office, night scene) | none | none |
| HaX, briefing cutscene, Netherton, Nightshade, night transition, debrief | phone or cutscene | none | never |
| Zainab Hussain, Yusuf Demir | ambient | caffeine, thirst | unchanged |

No existing NPC is free, so no story NPC moves. Ffion can take a routine only if she never leaves her post.

### Gaps against the current standard

1. Room tone is not set. The engine has no time-of-day variant for a profile (`public/break_escape/js/systems/office-room-tone.js:42` to `:57`; `systems/ambient-choice.js` reads `ambientSound` with no condition).
2. No short routine for a story NPC (D84). Ffion's atlas `public/break_escape/assets/characters/ffion_rees.json` has `pose_drink_*` (four directions) and seated frames.
3. The four chatter pools are plain lists with no `requireGlobal`. Silence after trouble holds today only through the stations' `offWhen`.
4. A hit on Ffion that does not knock her out sets nothing, so the pair would chat on after the player punches the receptionist in front of them.
5. No attack probe has been run on m03's needs NPCs. The engine probe `scenarios/test_needs_attack` passed its beats (its README table), but `E1_PROBE_PASSED` in `scripts/validate_office_life.rb:44` is still `false`, so V4 warns on every attackable needs NPC on every mission.
6. The reception and hallway maps are unchanged since 18 Nov (no commits on `room_zds_reception.*` or `room_zds_hall.*`), but 57 commits touched `npc-needs.js`, `workstation-state.js` and `seating.js` since then. The 24 s lock threshold needs a re-measure.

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

Tier 2 stays. Aim: bring m03 to the m02 standard without touching the plot. Four changes and three live checks:
- a short at-post routine for Ffion (2.1);
- room tone for the server room (3.2);
- pool gates on the four chatter pools (6.1);
- a hit on Ffion counts as trouble (4.1);
- live: attack probe, trip and lock re-measure, Ffion routine proof, room-tone listen (10).

The lock and key structure does not move. No new rooms, NPCs, spoken lines, art or voicing. VM flags stay required. `mission.json` stays `"playtest": "not_ready"`.

## 2. People

### 2.1 Ffion's mug (at-post-only, the m02 `gary_mug` pattern)

Ffion sips from her own mug on the reception counter and never leaves her post. One need, one source, and the source is at her feet.

Fields on `ffion_rees` (`:765` onwards), added after `globalVarOnKO` and before `eventMappings` so no mapping index moves:
- `"needsHome": "ffion_mug"`
- `"needsRooms": ["reception_lobby"]`
- `"swivel": false`
- `"needs": { "thirst": { "initial": 70, "decayPerMin": 3, "urgentAt": 30 } }`

Why thirst, not caffeine: `reception_coffee` satisfies caffeine and stands in her own room, so with caffeine a busy or unreachable mug would send her to the coffee machine (`npc-needs.js:1996` to `:2002` falls back to the nearest source). With thirst and `needsRooms: ["reception_lobby"]`, the only permitted thirst source is her mug: `hallway_cooler` is in `main_hallway` and the room leash refuses it (`_permitted`, `npc-needs.js:1953`). A tea mug as a thirst source reads fine. The pose is `drink` by default for thirst (schema, affordance `pose`).

New object in `reception_lobby.objects`, after `zainab_laptop` (`:698`), with an ERB comment naming this plan:
```
{ "type": "<mug sprite>", "id": "ffion_mug", "name": "Ffion's Mug", "takeable": false,
  "position": { "x": <on the counter, beside her>, "y": <...> },
  "observations": "<one short line, no secret, no route>",
  "private": true, "owner": ["ffion_rees"],
  "affordance": { "satisfies": "thirst", "restores": 30, "useSeconds": 4, "capacity": 1,
                  "useSound": "drink_gulp", "seat": "stand", "useFrom": { "dx": <..>, "dy": <..> } } }
```
- Sprite: a single mug that suits a smart front desk, from the object catalog, and not in `DRINKABLE_CUPS` (`public/break_escape/js/systems/consumables.js:78` to `:86`), so the player cannot drink it. `dirty_mugs1` (m02) is the fallback if no single-mug sprite is outside that list.
- `useFrom` aims at Ffion's body centre at her spawn `{ x: 7.5, y: 4.9 }` (tiles), within `HOME_EPS` 12 px, so the use job starts where she stands. Work out `dx`/`dy` from the mug's final position as m02 did (`scenarios/m02_ransomed_trust/office_life/PLAN.md:43` to `:61`).
- Position: on the counter top, within reach, not on the clone or talk spot, clear of the `reception_counter` emitter look. Render reception after placing it and look.
- Observation line: written text, not spoken, plain and short (for example "Ffion's mug. Builder's tea, gone cold."). It must not hint at the badge.

What does not change: her `itemsHeld`, `rfidCard`, `globalVarOnKO`, every event mapping (the `card_cloned` count, the night charger bark, the NO-21 and A18 hides, the day-KO latch), her ink, her chat background. No print-by-command: Ffion produces nothing.

Checks this routine must pass (live, 10.3): she stays within 2 px of spawn for 10 needs-minutes; at least two sips show `pose_drink`; a talk opened mid-sip opens normally and she ends at her post; the RFID clone works mid-sip and `card_cloned` still counts; `conversation_closed:ffion_rees` still sends Yusuf for coffee (`:945`); at night the charger bark plays and the NO-21 hide still fires; a day KO drops the badge and card as before and the mug is never used again; a reload mid-sip puts her at her post.

### 2.2 Everyone else

No change to the cast. Victoria, Terry, Danny and the phone and cutscene records keep no needs. Zainab and Yusuf keep their needs, breaks, couplings, hides and exchanges.

## 3. Rooms and objects

### 3.1 Objects

One new object, `ffion_mug` (2.1). No object moves. The positions diff must show only `ffion_mug` added.

### 3.2 Room tone

Top-level, next to `"lighting"` (`:615`):
```
"roomTone": true,
"roomToneTypes": { "room_zds_servers": "server" },
```
- `server_room` gets the `server` profile (`public/break_escape/js/data/room-tones.json`: `server_room_ventilation` at 0.6). It suits day and night, and the server room is played at night.
- Every other m03 room type (`room_zds_reception`, `room_zds_hall`, `room_zds_conference`, `room_zds_hall_exec`, `room_zds_ceo`, `room_zds_office`) stays unmapped. The engine has no night variant, and an office murmur at 23:00 would contradict the closed building. The music carries those rooms, as m02 leaves its unmapped rooms to its playlist.
- `roomTone: true` also turns on the stations' `startSound`/`outputSound` presets and the duck under a heard line. That is wanted by day at the coffee station.
- Profile beds do not bleed into a neighbour (`room-tones.json` `_comment`), so the hallway stays quiet.

## 4. Levers

### 4.1 A hit on Ffion counts as trouble

Append one mapping as the last entry of HaX's `eventMappings` (`agent_0x99`, the list that holds `:1428` to `:1444`; append after the current last entry, never in the middle, because the server keys handlers by index):
```
{ "_comment": "Office-life alignment (office_life/PLAN.md 4.1): a hit on Ffion by day, short of a knock-out, upsets the day staff too. Text only, no line. Appended last (index rule).",
  "eventPattern": "npc_attacked:ffion_rees", "condition": "globalVars.mission_phase !== 'act2_infiltration'", "onceOnly": true,
  "setGlobal": { "wh_staff_upset": true } }
```
- No HaX text: the day-KO mapping already sends one, and a hit then KO must not send two.
- Not `wh_staff_attacked`: that global drives HaX's "Leave the staff alone" text and a credits line about the day staff.
- Effect: both stations switch off, the exchanges and (after 6.1) the pools fall silent, Zainab's and Yusuf's ink open on `upset`, the laptop text turns to the snapped-shut variant. All of that already exists for a day KO of Ffion.
- Run `tools/check_mapping_index_drift.rb main` after the append.

### 4.2 The laptop lever

Unchanged, subject to the re-measure in 10.2. If the margins break, change a station's `useSeconds` (the free lever), not the 24 s threshold, and record why in the ERB comment at `:880`.

## 5. Openings

None. m03 has no physical-pentest openings in office life, and this pass adds none.

## 6. Spoken lines

No new lines. No existing line changes. Voicing cost: none. V6 must still show 34 office-life clips and 0 uncached after the build.

### 6.1 Pool gates

Turn each of the four pools into the object form with a gate (NPC_NEEDS_SYSTEM.md 5.6a, `docs/achitechture/NPC_NEEDS_SYSTEM.md:642` onwards), keeping the lines word for word:
```
"chatter": {
  "coffee": { "lines": [ ...the same four lines... ], "requireGlobal": { "wh_staff_upset": false } },
  "cooler": { "lines": [ ...the same four lines... ], "requireGlobal": { "wh_staff_upset": false } }
}
```
On Zainab (`:885` to `:888`) and Yusuf (`:930` to `:933`). `wh_staff_upset` is declared `false` (`:2837`), so the gate opens at the start. The stations' `offWhen` stays: it stops the trips, the gate stops a line from a pair already at a machine when trouble starts.

### 6.2 Exchanges and barks

Unchanged. The three exchanges keep their gates. The two barks (`npc_caught_at_post:zainab_hussain`, Yusuf's "Ffion? Ffion!") keep theirs.

## 7. Sync budget

No new global. `wh_staff_upset` gains one more writer (4.1); it stays monotonic. Ffion's needs state follows the same path as the day staff's. Nothing new in `player_state`.

## 8. Field names

All existing: `needsHome`, `needsRooms`, `swivel`, `needs.thirst`, object `private`, `owner`, `affordance.{satisfies, restores, useSeconds, capacity, useSound, seat, useFrom}`, `roomTone`, `roomToneTypes`, pool `{ lines, requireGlobal }`, mapping `eventPattern`, `condition`, `onceOnly`, `setGlobal`. No engine change.

## 9. Costs and approvals

- Art: none (Ffion's pose frames exist; the mug uses a catalog sprite).
- Voicing: none.
- Owner calls: none needed to build. The open notes for the owner are in `HANDOVER.md`.

## 10. Test plan

### 10.1 Static, after each slice
- `ruby scripts/validate_scenario.rb scenarios/m03_ghost_in_the_machine/scenario.json.erb`: 0 errors. Warnings: the 13 on the base, plus V4 on Ffion (expected, as Gary in m02) and nothing else new. Diff the info lines against `validator_info_lines.txt`.
- `ruby scripts/lock_key_diff.rb scenarios/m03_ghost_in_the_machine/scenario.json.erb scenarios/m03_ghost_in_the_machine/office_life/baseline_locks.json`: empty. Commit the regenerated m03 dungeon graph; restore any other scenario's graph.
- Positions diff against `positions_base.txt` (one-liner in `.claude/skills/mission-office-life/references/measurement-recipes.md:107` to `:115`): only `ffion_mug` added.
- `--office-summary` against `v1_summary_base.txt`: Ffion gains a needs row; nothing else changes.
- V6 office-lines count: 34 clips, 0 uncached.
- `tools/run-ink-routes.sh` (scenario text edit), dialoguelint, `tools/check_mapping_index_drift.rb main`.
- Grep `test/js` and `test/` for `ffion_rees`, `zainab_hussain`, `yusuf_demir`, `reception_coffee`, `hallway_cooler` and `chatter` shape assumptions on m03; run the hits. Check Rails goldens for m03 scenario text.

### 10.2 Trip and lock re-measure (live)
Keyless server from the worktree on a free port (not 3000, 3001, 3085, 3086, 3098), PID from `ss -ltnp`, killed by PID. Fresh game per run, `window.__test.throttleFps(20)`, fixed steps on. Recipe: `measurement-recipes.md:45` to `:66`.
- Five coffee trips and five cooler trips for Zainab. Record `expectedAwayMs` from the `npc_left_post` payload, real away (`npc_left_post` to `npc_returned_post`), `zainab_laptop_owner_away` and `zainab_laptop_screen_locked`.
- Pass: coffee expected at least 3 s under 24 s and the laptop open on every coffee trip; cooler expected at least 3 s over 24 s and locked on every cooler trip. If either margin breaks, adjust that station's `useSeconds` (4.2) and re-measure.

### 10.3 Ffion routine (live)
The checks listed at the end of 2.1, one fresh game each where a check needs a clean state (clone mid-sip, day KO, night). Poll for her `using` phase before acting; open the talk with a real tap from the front.

### 10.4 Attack probe (live)
Attacks through the real `player-combat.js` punch path, not the bridge KO helper. Fresh game per step, since each expects one `wh_staff_upset` write.
1. Zainab seated at her laptop: hit, then KO.
2. Zainab on the walk to the cooler, in the north doorway of reception: hit.
3. Yusuf at the coffee machine in phase `using`: KO.
4. Ffion hit once, not knocked out (4.1).
5. Zainab and Yusuf mid-exchange at the coffee machine: hit one.
For each: `wh_staff_upset` true once; both stations off (no new `npc_use_started`); no `npc_chatted` and no exchange line for three minutes after; Zainab's and Yusuf's talk opens on `upset`; HaX "Leave the staff alone" text once for steps 1, 2, 3 and 5 and not for step 4; the leash holds (`hostile.leash`) and nobody chases out of `reception_lobby`/`main_hallway`; a reload keeps the state. Record step, game id and result in `LIVE_ATTACK.md`.
V4 stays a warning after this: the switch is the global `E1_PROBE_PASSED` constant, which this branch does not touch.

### 10.5 Room tone (live)
Enter `server_room` at night: `room_tone_started:server_room` once and the ventilation bed plays. Reception, hallway and the executive rooms start no profile bed, day or night. By day the coffee station's start sound plays when a pair uses it. Listen through the server room's south door from the hallway: the bed does not bleed.

### 10.6 Walkthrough
Run the m03 critical path once with office life on (clone Ffion's badge mid-sip, interview, night, server room flags seeded, ending). Nothing blocks or reorders.

## 11. Staged implementation

1. Slice A (data): 3.2 room tone, 6.1 pool gates, 4.1 Ffion-hit mapping. Static checks 10.1. Commit by explicit path.
2. Slice B (Ffion): 2.1 fields and `ffion_mug`, render reception and look. Static checks 10.1. Commit.
3. Slice C (live): 10.2, 10.3, 10.4, 10.5, 10.6, each record committed (`LIVE_TRIPS.md`, `LIVE_FFION.md`, `LIVE_ATTACK.md`, `LIVE_TONE.md`). Fixes go in as follow-up commits.
4. Build reviews per the skill: round 1 on opus55, then Sonnet deltas; stop at the first clean round.
5. Docs: update this folder's `HANDOVER.md`; add a line to `STORY_FACTS.md` only if a fact changed (none expected); the walkthrough and lab sheet do not change.

Every commit: stage explicit paths, check `git diff --cached --stat`, no attribution lines, never on main.
