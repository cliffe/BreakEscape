# m04 office life: delta plan to the current standard (after the December story rework)

Branch `feat/m04-office-delta`, base main `4fac7e4f53`. Line numbers are `scenarios/m04_critical_failure/scenario.json.erb` (`sc`) on that base unless a file is named. This is a delta on the November build (last office-life commit `bbd635f157`, 5 Dec). It is not a rebuild. Section layout follows `scenarios/m03_ghost_in_the_machine/office_life/PLAN.md`.

## 0. Analysis

### What is live and stays

| Piece | Where | State |
|---|---|---|
| Ibrahim Diallo and Joanne Pell, off-rota pair | `sc:1700`-`:1778` | needs (thirst, caffeine), `needsRooms` reception and ops, `needsCompany` `aes_office`, `behavior.hostile` with `leash: true`, `globalVarOnKO` `ibrahim_ko` / `joanne_ko` |
| Coffee pools, five lines each | Ibrahim `:1722`, Joanne `:1765` | plain lists, no gate (gap 4) |
| Exchanges `ex_six_oclock`, `ex_not_on_the_rota`, `ex_stay_out_of_the_halls` | `:1726`-`:1730` | already gated on `aes_staff_off` false and both KO globals |
| Reception cooler, ops kettle | cooler `offWhen` `aes_staff_off` `:1804`; kettle `ops_kettle` `:1913`-`:1921`, `offWhen` `ops_kettle_off` | stay |
| Kettle gate and trouble switches on HaX | `:1541`-`:1553` | stay; comments stale (3.3) |
| Credits "ALL THIRTEEN", "EVERYONE ON SITE", "OFFICE STAFF: hurt" | `:233`, `:234`, `:240` | stay |
| Voicing | `rake app:break_escape:tts:office_lines` on the base: 30 office-life clips, 0 uncached | done; the three R4 rewordings are cached |
| November open items | L8 player KO and Restart: `LIVE_PROOF_8.md` (`8eab4897a6`). KO-route playthrough: to debrief and credits (`e9de2be1a1`). Voicing: done, as above. | all landed; the November `HANDOVER.md` still lists them as open (section 12) |

Validator on the base (`scripts/validate_scenario.rb ... --campaign --office-summary`): 0 errors, 37 warnings, including V4 on Ibrahim and Joanne. `E1_PROBE_PASSED` is still `false` (`scripts/validate_office_life.rb:44`). Flipping it is a validator-wide call, so V4 stays a warning here (as in m03).

Room maps: `git log --since=2026-12-05 -- public/break_escape/assets/rooms/room_aes_*` is empty. No map or dressing has changed since the build, so trip times need no re-measure. m04 has no screen-lock habit (no `lockType: "login"` workstation; Vance's terminal `:1877` has none), so there is no lock threshold to re-check.

### Cast classes (D78) on the base, from the V1 summary

| NPC | Room | Class | Needs | Change in this delta |
|---|---|---|---|---|
| `robert_vance` | ops office | holding (`itemsHeld` keycard, `rfidCard`), pinned by text ("I can't leave the desk") | none | at-post mug (2.1), hit reaction (4.2); no leash (2.2) |
| `security_guard` | reception | holding the gate, LOS witness | none | none; his hit already has the `guard_hostile` flow |
| `ibrahim_diallo`, `joanne_pell` | reception / ops | ambient (free) | thirst, caffeine | pool gates (6.1), hit reaction (4.1) |
| `gareth_price`, `dee_bay`, `sam_whitlock` | Hall 2, bay 2B | plot-located (story rework S2, `c5311a97bb`): walk out on `crew_warned`, hidden on vent, Dee swap | none | `koImmune` plus a hit reaction (4.3) |
| `dee_tied` | SCADA room | plot-located (the Dee swap's captive half) | none | `koImmune`, same reaction (4.3) |
| `operative_cipher`, `operative_relay`, `relay_hunter`, `voltage_floor`, `operative_static`, `voltage` | halls, plant | patrol / hostile / boss | none | none |
| `agent_0x99`, `agent_0x99_debrief`, `agent_nightshade`, `director_netherton`, `opening_briefing_cutscene`, `robert_vance_phone` | phone / cutscene | plot-located | none | HaX gains appended mappings only |

No NPC moves who did not move before. The only new movement is Vance's sip, which stays inside `HOME_EPS` (2.1).

### Gaps against the current standard

1. Room tone unset: `officePresets: true` at `:630`, no `roomTone` / `roomToneTypes` (3.2).
2. D78/D84: Vance, the one holding NPC with a desk post, has no at-post need (m02 `gary_mug`, m03 `ffion_mug`) (2.1). A punched Vance is an unleashed bystander and may follow the player out of the ops office; that is base behaviour, kept on purpose (2.2).
3. Story re-check: no line to change (below). Two stale comments on the kettle gate (3.3).
4. Pool gates (V12): both pools are plain lists (6.1).
5. Attack reactions: `npc_attacked` on Ibrahim, Joanne and Vance (`:1545`-`:1547`) only sets `aes_staff_off`. No own global, no HaX text, no credits trace short of a KO (4.1, 4.2).
6. New in this delta (found here): the S2 crew records are punchable `defaultNpc`s with no `globalVarOnKO`. A knocked-out crew member leaves no trace, and the credits ("ALL THIRTEEN ON SITE WALKED OUT", `:233`) and the debrief ("Thirteen people walked out", `ink/m04_closing_debrief.ink:221`) still say everyone walked out. A KO'd crew body is also still a target for the `walkOut` and Dee-swap mappings (`:2779`-`:2822`) (4.3).
7. Docs: the November `HANDOVER.md` is stale; STORY_FACTS section 3 lacks the crew rows and section 9 item 9 is already fixed in game (section 12).

### The needs clock

1.00 needs-minute per real minute; the clock pauses in the VM (`npc-needs.js` `update()`), as m03 section 0.

### Story re-check against the December story (STORY_FACTS, `c59485e0c6`)

Every office-life spoken line (the 30 clips from the rake task) was checked against STORY_FACTS sections 2 and 4:

- "Twelve contractors at six, all new." / Joanne's inductions at six: matches the "early" row (twelve inductions at six).
- "Third cup, imaging's at forty per cent." / "These desktops take an age to image.": matches "Ibrahim imaging the office desktops (booked after the rota went out)".
- "Robert says keep out of the halls." and the sofa line: matches section 4 ("Robert's leave to use the sofa and his word to keep out of the halls").
- `ex_not_on_the_rota` last line now reads "Inductions today. I'm on nobody's list." (cached). STORY_FACTS section 9 item 9 ("Nobody knows I'm in", CONFIRMED) is out of date: the line was fixed in the November R4 rewording. Docs only (section 12).
- Barks on `crew_warned` and `aes_staff_off` (`:1738`, `:1739`, `:1774`, `:1775`): no clock, place or name claims. No change.
- Readable text: the ops-office notes (`:1885`-`:1911`) are story objects, not office life. Untouched.

No existing spoken line changes, so nothing is re-voiced.

## 1. Aim and tier

Tier stays as built. The lock and key structure does not move. No new rooms, art, spoken (voiced) lines, or player levers. New: one at-post object, three globals, three written HaX texts (phone texts, not voiced), three credits lines (text, not voiced), `koImmune` on four crew records, room tone on two room types, gates on two pools. `mission.json` stays `"playtest": "not_ready"`.

## 2. People

### 2.1 Vance's mug (at-post only, the m02 `gary_mug` / m03 `ffion_mug` pattern)

**DROPPED (16 Dec, after Run M and the live shots).** `vance_mug` drew as a cluster of mugs on the floor beside his empty chair while he stood mid-room. Seating him instead was rejected (the sofa leaves a 14 px gap in front of the chair, so no front talk cell; no live check possible). The scenario no longer has `vance_mug` or his `needsHome`/`needsRooms`/`swivel`/`needs` block. Run A1, the mug parts of A2 and B, C2.3 and T3 are not applicable. The text below is kept as the record.

On `robert_vance` (`:1821`), add after `"taskOnKO"` (`:1850`) and before `"rfidCard"`:

```
"needsHome": "vance_mug",
"needsRooms": ["operations_office"],
"swivel": false,
"needs": { "thirst": { "initial": 45, "decayPerMin": 4, "urgentAt": 35 } },
```

Thirst, not caffeine: the ops kettle satisfies caffeine (`public/break_escape/js/data/office-presets.json:6`) and would walk him across the room. The cooler (thirst) is in `main_entrance`, outside his `needsRooms`, so the mug is his only thirst source.

New object in `operations_office.objects`, after the Budget Cut Memo (`:1911`), before the kettle comment:

```
{
  "type": "dirty_mugs1",
  "id": "vance_mug",
  "name": "Vance's Mugs",
  "takeable": false,
  "position": { "x": <measured>, "y": <measured>, "elevation": 16 },
  "observations": "Vance's mugs. Strong tea, all of it gone cold.",
  "private": true,
  "owner": ["robert_vance"],
  "offWhen": "aes_staff_off",
  "affordance": { "satisfies": "thirst", "restores": 30, "useSeconds": 4, "capacity": 1,
                  "useSound": "drink_gulp", "seat": "stand", "useFrom": { "dx": <measured>, "dy": <measured> } }
}
```

Placement is measured live before slice B (10.1, run M): the mug sprite sits on his desk surface beside him, and the approach cell resolves to within 4 px of his spawn centre, inside `HOME_EPS` 12 px, so he sips without a walk. Keep `elevation: 16` (m03 found the sprite-edge branch misses by about 15 px without it). `dirty_mugs1` is not in `DRINKABLE_CUPS` (`consumables.js:83`-`:91`), so the player cannot drink it.

Cadence: first sip about 2.5 min after the ops office loads, then every 7.5 min, about 4 s each (pose `drink`). `offWhen: "aes_staff_off"` stops the mug after any trouble or the evacuation, which also covers a hit on Vance (4.2).

Why it is safe for a holding NPC: this is a deliberate, logged exception to the story-safe rule that bars holding NPCs from needs keys (`SKILL.md:246`), on the m02 `gary_mug` / m03 `ffion_mug` precedent (m03 `PLAN.md:124`): one need, one private source in reach, no trips. He never leaves `HOME_EPS` and gets no `patrolOverride`. The build log records the exception. Talk mid-sip and the RFID clone mid-sip are proved live (10.3).

Fallback: if no desk cell puts the approach inside `HOME_EPS`, or any walk shows in run M or run B, re-measure once; if it still fails, drop 2.1 entirely (no object, no needs block). Nothing else depends on it.

### 2.2 Vance: no leash

Vance gets no `behavior.hostile` block. Any such block sets `bystander` false (`hostile-config.js:52`, `:151`) and turns him into an authored fighter (poise, guard, difficulty-scaled damage, the game-over Story offer), which would change the live Vance KO route (`robert_vance_ko`, his keycard drop, the "knocked down" credit, the KO closer). Without a leash, a punched bystander follows the player through doors while in aggro distance (`npc-behavior.js:1269`-`:1279`; `npc-chase-leash.js:3`-`:5`; `hostile-config.js:77`-`:82`: unleashed NPCs ignore `chaseRange` and `chaseAcrossRooms`). That is the base behaviour and it stays: the physical keycard leaves him only through his talk route or a KO (which drops it, unchanged); an RFID clone copies the card data and leaves the card with him, and a hit already closes the friendly route's office life (`aes_staff_off`). Run C2 records where he goes as an observation, not a pass/fail. No golden changes.

### 2.3 The night crew

Add `"koImmune": true` to `gareth_price` (`:2765`), `dee_bay` (`:2786`), `sam_whitlock` (`:2807`) and `dee_tied` (`:1958`). A punch then passes over them without damage or hostility and emits `npc_shrugged_off:<id>` (`player-combat.js:828`-`:833`). That keeps the S2 wiring (walk-out, vent, Dee swap) acting on a standing body, and keeps "Thirteen walked out" true. The reaction is in 4.3.

Rejected: a shared `globalVarOnKO` for the crew plus new conditions on `:233`, `:234` and `ink/m04_closing_debrief.ink:218`. It touches story credits and the debrief ink, and leaves the open question of what `walkOut` does with a KO'd body.

### 2.4 Everyone else

Unchanged. The guard keeps his `guard_hostile` flow. Operatives and Voltage are fighters by design.

## 3. Rooms and objects

### 3.1 Objects

One new object, `vance_mug` (2.1). No other object moves. Run the positions diff (10.1).

### 3.2 Room tone

Top level, next to `"officePresets": true` (`:630`):

```
"roomTone": true,
"roomToneTypes": {
  "room_aes_control": "server",
  "room_aes_plant": "server"
},
```

`server` is the only machine-room profile in `public/break_escape/js/data/room-tones.json` (bed `server_room_ventilation`, level 0.6, no typing). It suits the SCADA room and the plant room. The battery halls already set their own `ambientSound` `server_room_ventilation` (`:2298`, `:2572`), and a room's own loop wins over a profile (`ambient-choice.js:31`-`:32`), so mapping them would change nothing; they stay unmapped. Reception, ops office, security office, workshop and dock stay unmapped: it is 04:05 and the engine has no night variant, so the office beds (typing, copier, phones) would be wrong, as m03 decided for its office rooms. Profile beds don't bleed into neighbours; the halls' own loops still bleed at door level as on the base (0.125 with the door open, 0.01 shut). `roomTone: true` also turns on station `startSound` / `outputSound` (`npc-office-visuals.js:335`-`:341`), so the kettle's `kettle_boil` now plays when the pair use it (checked in run T).

### 3.3 Kettle gate: keep, fix comments

The fourth kettle mapping (`:1544`, `guard_admitted` opens `ops_kettle_off`) and Ibrahim's first mapping (`:1736`, caffeine 20 after 12 s) came in `7b2d86a8c7` (18 Nov, "early pair kettle break on guard admission"), after the November plan and before build reviews R3 and R4 and live proofs 7 to 9, which ran on it. Keep it: it puts the pair's walk to the kettle where the player sees it on the way in. The November reason for a late kettle (PLAN 2.7, Vance's meeting and the clone stay private) is now covered by a live check instead (run B, steps B3 and B4: talk to Vance and clone his card with the pair at the kettle).

Fix the stale comments (ERB comments only, no JSON change):
- `:1537`-`:1540`: "opens once Vance is met and his card is in hand" becomes "opens when the guard admits the player (`7b2d86a8c7`), or once Vance is met and his card is in hand".
- `:1912`: same wording.
- `:3567`: same wording.

Ibrahim's `:1736` mapping sits at index 0 (it was inserted, not appended, on 18 Nov). It has been live since then and the November build ran `check_mapping_index_drift.rb`; do not move it now.

## 4. Levers

### 4.1 A hit on Ibrahim or Joanne counts

New global `office_staff_attacked`, declared `false` after `"joanne_ko": false` (`:3574`). Three mappings appended last on `agent_0x99`, after its current last entry at `:1578` (the third `door_unlocked` plant-room warning). The office block at `:1537`-`:1553` is not the end of the list; never insert there.

```
{ "_comment": "m04 office delta 4.1: a hit on the off-rota pair, short of a KO, is recorded.", "eventPattern": "npc_attacked:ibrahim_diallo", "onceOnly": true, "setGlobal": { "office_staff_attacked": true } },
{ "_comment": "m04 office delta 4.1", "eventPattern": "npc_attacked:joanne_pell", "onceOnly": true, "setGlobal": { "office_staff_attacked": true } },
{ "_comment": "m04 office delta 4.1: one text, whoever was hit first.", "eventPattern": "global_variable_changed:office_staff_attacked", "condition": "value === true", "onceOnly": true, "sendTimedMessage": { "delay": 2500, "message": "Those two aren't on tonight's rota and they aren't ENTROPY. Leave them be." } }
```

The existing `:1545`/`:1546` mappings stay (they set `aes_staff_off`). `npc_attacked` fires before `npc_ko` (`player-combat.js:50`-`:77`). The second `setGlobal` re-emits `global_variable_changed` with the same value; the text mapping is `onceOnly`, so it sends once.

Credits, after `:240`:

```
{ "text": "OFFICE STAFF: struck by us, and they'll remember it", "style": "warning", "condition": "globalVars.office_staff_attacked && !globalVars.ibrahim_ko && !globalVars.joanne_ko" },
```

A KO keeps "OFFICE STAFF: hurt, and that's on you" only.

### 4.2 A hit on Vance counts

New global `robert_vance_attacked`, declared `false` after `"robert_vance_ko": false` (`:3456`). One mapping appended last on `agent_0x99`, after 4.1's:

```
{ "_comment": "m04 office delta 4.2: a hit on Vance, short of a KO, is recorded.", "eventPattern": "npc_attacked:robert_vance", "onceOnly": true, "setGlobal": { "robert_vance_attacked": true }, "sendTimedMessage": { "delay": 2500, "message": "Hands off Vance. We need the facility manager on our side, not on the floor." } }
```

The text names no puzzle step and no later story beat (the alarm stays for HaX's anomaly text, STORY_FACTS section 4). "Facility manager" is HaX's word for him (STORY_FACTS section 3). The 4.1 text names nobody and claims only what HaX knows: the rota and the cell. The 4.3 text does not say "night crew", because the player can punch them before HaX has heard of the crew (her crew text follows `anomaly_detected`, STORY_FACTS section 4). Existing `:1547` stays.

Credits, after `:252`:

```
{ "text": "ROBERT VANCE: struck in his own office, by us", "style": "warning", "condition": "globalVars.robert_vance_attacked && !globalVars.robert_vance_ko" },
```

Vance's own ink does not change after a non-KO hit (`ink/m04_npc_robert_vance.ink` reads only `robert_vance_ko`). That is a story question, not office life; it is noted for the story stream in `DELTA_HANDOVER.md`.

### 4.3 A punch on the night crew counts

New global `night_crew_struck`, declared `false` after `"crew_hurt": false` (`:3590`). Five mappings appended last on `agent_0x99`, after 4.2's:

```
{ "_comment": "m04 office delta 4.3: the crew are koImmune; a punch on any of them is recorded.", "eventPattern": "npc_shrugged_off:gareth_price", "onceOnly": true, "setGlobal": { "night_crew_struck": true } },
{ "_comment": "m04 office delta 4.3", "eventPattern": "npc_shrugged_off:dee_bay", "onceOnly": true, "setGlobal": { "night_crew_struck": true } },
{ "_comment": "m04 office delta 4.3", "eventPattern": "npc_shrugged_off:sam_whitlock", "onceOnly": true, "setGlobal": { "night_crew_struck": true } },
{ "_comment": "m04 office delta 4.3", "eventPattern": "npc_shrugged_off:dee_tied", "onceOnly": true, "setGlobal": { "night_crew_struck": true } },
{ "_comment": "m04 office delta 4.3: one text.", "eventPattern": "global_variable_changed:night_crew_struck", "condition": "value === true", "onceOnly": true, "sendTimedMessage": { "delay": 2500, "message": "Those are site workers, not ENTROPY. Keep your hands off them." } }
```

Credits, after the new 4.1 line:

```
{ "text": "NIGHT CREW: one of them took a swing from us", "style": "warning", "condition": "globalVars.night_crew_struck" },
```

## 5. Openings

None new.

## 6. Spoken lines

### 6.1 Pool gates

Object form, lines unchanged, on Ibrahim (`:1722`) and Joanne (`:1765`):

```
"chatter": {
  "coffee": { "lines": [ ...the same five lines... ], "requireGlobal": { "aes_staff_off": false } }
},
```

`aes_staff_off` is declared `false` at `:3571`. The object form keeps the TTS cache keys (`tts_line_extractor.rb:145`-`:156`), so the rake task must still report 30 clips, 0 uncached.

### 6.2 Exchanges and barks

Unchanged (already gated). No new voiced line.

### 6.3 New written text

Three HaX phone texts (4.1, 4.2, 4.3) and three credits lines. None is voiced. Each is plain, gives no code or step, and claims only what HaX knows at that point (STORY_FACTS section 1, rule 1).

## 7. Sync budget

Three new boolean globals (`office_staff_attacked`, `robert_vance_attacked`, `night_crew_struck`), each written false to true by `onceOnly` mappings. Nine new `onceOnly` mappings on HaX. No `player_state` growth beyond those three keys; no new heard_ globals. V8 must stay inside budget (base: heard_ 3/8, onceOnly office mappings 1/10, small keys 4/64).

## 8. Field names

All existing: `needsHome` (object-id string form, `npc-needs.js:4604`-`:4610`), `needsRooms`, `swivel`, `needs`, `private`, `owner`, `offWhen`, `affordance`, `koImmune`, `roomTone`, `roomToneTypes`, pool `requireGlobal`, `npc_shrugged_off:<id>`. No engine change.

## 9. Costs and approvals

No art, no voicing, no engine work, no golden change. No owner calls.

## 10. Test plan

### 10.1 Static, after each slice

- Validator (`scripts/validate_scenario.rb ... --campaign --office-summary`): 0 errors. Warnings 37 on the base, plus one expected V4 for Vance (a needs NPC that can be attacked); any other new warning must be explained in the build log.
- Lock/key diff against `office_life/baseline_locks.json`: empty.
- Positions diff: only `vance_mug`.
- V1 summary diff: Vance gains `needs=thirst`; the four crew records may lose `attackable`; nothing else.
- V6: `rake app:break_escape:tts:office_lines`: 30 clips, 0 uncached.
- `ruby tools/check_mapping_index_drift.rb main`: 0 failures; HaX's new nine are last.
- `tools/run-ink-routes.sh` (scenario text edited): 0 failed.
- `combat_stats_golden.json`: no diff (`tools/combat-stats-dump.mjs` has no `koImmune` field; Vance gets no hostile block).
- Grep `test/js` and `test/` (including the Rails goldens, since credits text changes) for the edited ids and texts (`robert_vance`, `gareth_price`, `dee_bay`, `sam_whitlock`, `dee_tied`, HaX mapping counts). Known hits: `test/js/m04-crew-records.test.mjs`, `test/js/m04-side-npcs.test.mjs` (counts filtered HaX mappings; should hold), `test/js/m04-vance-call.test.mjs`. Update counts that move.
- New node test `test/js/m04-office-delta-credits.test.mjs`: evaluate the three new credits conditions and the unchanged `:233`, `:234`, `:240`, `:252` against tables of globals (only a hit; hit then KO; KO only; crew struck; Vance hit; none), asserting which lines show. Add any new static import to the harness copy lists.

### 10.2 Live proof runs

Write them into `office_life/DELTA_PROOF_RECIPE.md`, with `tmp/handover/missions/PROOF_BRIEF_RULES.md` pasted verbatim at the top. Port 3870, one driver at a time, each run its own game, browser closed and server stopped by PID at the end. Each run is one Haiku agent, 2 to 4 checks. Read barks with `window.__test.combat.barkLog()` or `window.npcWorldBubbles.log`, never `drain`. A global passes when it makes one false-to-true change (a same-value re-emit is expected); never require exactly one event. Use `window.__test.throttleFps(20)`. Never `debugKO`, set-global shortcuts or `control(...,'hit')`: hits go through the real punch path.

**Run M (measure, Sonnet, before slice B).** Vance's spawn centre in px; a desk-surface position for `vance_mug` and a `useFrom` whose approach cell is within 4 px of that centre. Record in `DELTA_MEASURE.md`.

**Run A1 (Vance's mug).** A1.1 force thirst 5 (`window.__test.needs.set('robert_vance','thirst',5)`): he sips within 10 s, `job.phase` reaches `using`, drift from spawn at most 2 px. A1.2 untouched for 10 min after first entering the ops office: at least one sip, drift at most 2 px, `returning` under 1 s allowed. A1.3 reload mid-sip: he is at post after reload.

**Run A2 (Vance talk and clone).** A2.1 talk mid-sip (poll until `job.phase === 'using'`, then `converse` with a real tap from the front): the dialogue opens, he is within 12 px of spawn within 10 s of closing. A2.2 RFID clone mid-sip: the clone completes (`vance_card_cloned` false to true). A2.3 the key route is unchanged: his keycard is given by the existing talk route.

**Run B (kettle pair during Vance).** B1 admit through the guard; within 60 s the pair reach the ops kettle (`ops_kettle_off` false). B2 note the pair's cells at the kettle against Vance's talk spot: neither stands on the cell the player uses to talk to Vance. B3 talk to Vance with the pair at the kettle: dialogue opens and closes normally; no pair bark shows over the dialogue. B4 clone his card with the pair present: clone completes.

**Run C1 (hit Ibrahim).** C1.1 punch Ibrahim once (no KO): `office_staff_attacked` false to true, `aes_staff_off` true, HaX thread (`window.npcManager.getConversationHistory('agent_0x99')`) holds the 4.1 text once. C1.2 punch Joanne too: no second text. C1.3 neither leaves reception/ops (leash). C1.4 both pools silent for 3 min (barkLog shows no pool line).

**Run C2 (hit Vance).** C2.1 punch Vance once: `robert_vance_attacked` false to true, 4.2 text once. C2.2 (observation) the player leaves to reception and waits 60 s: record whether Vance follows, where he ends up, that he still holds the keycard and `vance_card_cloned` is unchanged; after he calms, record whether he returns to post. C2.3 mug stops (`aes_staff_off`): no sip in 10 min.

**Run C3 (punch the crew).** C3.1 punch Sam in Hall 2: HP unchanged, not hostile, `night_crew_struck` false to true, 4.3 text once. C3.2 punch Gareth: no second text. C3.3 sound the alarm through Vance (existing route): the crew still walk out.

**Run T (room tone).** T1 SCADA room and plant room: the `server_room_ventilation` profile bed plays (read `window.soundManager`). T2 reception, ops office, workshop, security, dock: no profile bed (a hall's own loop may bleed through an open door, as on the base). T3 the kettle's `kettle_boil` plays when the pair use it, and does not drown dialogue.

**Run W (Sonnet walkthrough, briefing to credits).** One full play through the default route: nothing blocks or reorders; the mug, kettle pair and tone show; the ending warns before the debrief. One punch on Ibrahim (no KO) early on, so the credits are checked live once: the 4.1 credits line shows, "OFFICE STAFF: hurt" does not, and no other new warning line shows. Credits only run after `conversation_closed:agent_0x99_debrief` (`:213`), so this is the only live credits check; the rest is the node test.

Record each run in `office_life/DELTA_LIVE_<run>.md` and commit it.

## 11. Staged implementation

- **Slice A (data):** 3.2 room tone, 3.3 comments, 6.1 pool gates, 4.1 to 4.3 globals, HaX mappings and credits lines, 2.3 `koImmune`, the credits node test. In the same commit, STORY_FACTS section 8 rows for the three globals and section 6 rows for the three credits lines (its rule 1). Static checks (10.1). Commit.
- **Run M**, then **slice B (Vance):** 2.1 mug and needs. Static checks. Commit.
- **Slice C (live):** runs A1, A2, B, C1, C2, C3, T in that order, then W. Commit each record.
- **Build reviews:** R1 on opus55, later rounds as Sonnet deltas, stop at the first clean round.
- **Docs (section 12).**

Fallback for 2.1 as stated there. If `koImmune` turns out to stop the S2 Dee swap or the crew walk-out (run C3), drop `koImmune` and the 4.3 mappings, and log the crew-KO gap for the story stream instead.

## 12. Docs

- `office_life/DELTA_HANDOVER.md`: status, commits, results, notes for the story stream.
- November `office_life/HANDOVER.md`: add a short header that points to `DELTA_HANDOVER.md` and records that the November open items landed (L8 `8eab4897a6`, KO playthrough `e9de2be1a1`, voicing 30/30 cached). Do not rewrite the rest.
- `STORY_FACTS.md` (beyond slice A's rows): section 3 rows for Gareth Price, Dee Okafor and Sam Whitlock (night crew, bay 2B); section 9 item 9 marked fixed ("I'm on nobody's list."). Section 1's own rules for edits apply.
- Regenerate and commit m04's dungeon graph; restore any other scenario's regenerated graph.
- Keep `mission.json` at `"playtest": "not_ready"`.
