# m08 office life: delta plan to the current standard

Mission `m08_the_mole`. Branch `feat/m08-office-delta`, worktree `.claude/worktrees/m08-office-delta`, base main `93d73a95ee`. A Sonnet agent builds from this plan. Line numbers are `scenarios/m08_the_mole/scenario.json.erb` on the base. Re-find them with `tools/scenario_grep.rb` (pattern first) or the Read tool before each edit, because edits shift them.

m08 office life is already built: room tone in seven rooms and the analyst's bark (November `PLAN.md`, `BUILD_REPORT.md`), then the relief watch, Julian Sallow and Agnieszka Duda, at the ops-floor cooler (`LOG.md`, `LIVE_*.md`). The December story rework came after it. This plan adds only what the current m02/m03 standard asks for and the build lacks. Everything not named here stays as it is.

## 0. Analysis

### What is live and stays

| Item | Where |
|---|---|
| `officePresets: true`, `roomTone: true`, `roomToneTypes` for seven room types (lobby, director, intel `quiet_office`; ops, crypto `it`; servers `server`; break `kitchen`). Archives and interrogation suite unmapped, so silent | `:607` to `:613` |
| `ops_cooler` (capacity 2, use 18 s, chatter `cooler`, `offWhen: ops_watch_ko`) | `:1963` to `:1973` |
| Julian and Agnieszka: seated, thirst, `ops_watch` group, `needsRooms` ops floor, hostile with `leash: true`, `chaseRange: 96`; hidden until `found_badge_audit` | `:1816` to `:1892` |
| Two chatter pools, already in the object form with `requireGlobal: { ops_watch_upset: false }` | `:1840`, `:1883` |
| Three exchanges, each gated on `ops_watch_upset`, both KO globals and their story globals; heard once through `heard_ex_*` (V8 heard_ 3/8) | `:1841` to `:1845`, ink `m08_relief_watch.ink:133` to `:152` |
| Julian's console (`workstation`, `habits.screen`, three text variants) | `:1901` to `:1919` |
| Barks: analyst on first ops-floor entry (`:1812`), Julian on first entry after the audit (`:1855`) | |
| Trouble on the floor: HaX mappings set `ops_watch_upset` on a hit on either officer and on the KO of either officer, the analyst or Vector; `ops_watch_ko` on an officer KO | `:1270` to `:1275` |
| Officer KO before the naming tips the mole off (HaX text, `tipoff_source: "watch"`) | `:1277` to `:1290` |
| Credits: KO lines for every bystander; "struck and left standing" lines for Vector, Phantom, the Director and Nightshade (their `<npc>_hostile` latches) | `:240` to `:296` |

### Cast classes (D78) on the base

From `--office-summary` (V1) on the base (`tmp/m08_delta/v1_summary_base.txt` in the worktree; copy it to `office_life/v1_summary_delta_base.txt` in slice A).

| NPC | Class | Needs now | This pass |
|---|---|---|---|
| Director Netherton | holding (`itemsHeld`: keycard, Leak Inquiry file; `rfidCard`), story-critical, key source; stands at his window, clear of the desk | none | leash (2.2); no need (2.1) |
| Vector, Phantom, Nightshade (interview) | plot-located suspects, key class, fighters | none | leash (2.2) |
| Junior Analyst | ambient, fixed at her desk by her own text, fighter | none | leash (2.2), upset line (6.2) |
| Off-Duty Agent | witness with line of sight (locker catch), break room, fighter | none | leash (2.2) |
| ATHENA (reception), HaX in person | fixed; `aggroDistance: 1`, so they never close in | none | struck latch and credits (4.1); probe only |
| Julian, Agnieszka | ambient, needs | as built | struck latch, HaX text, credits (4.1) |
| Nightshade confrontation, briefing, debrief, HaX phone | cutscene, scripted fight or phone | none | never |

No NPC is free. Nobody gets a new need.

### Gaps against the current standard

1. **Room tone: done.** Seven of nine rooms mapped; m02 maps its staff room (`kitchen`) and IT office (`quiet_office`), and m08 covers both kinds. Archives and the interrogation suite stay silent on purpose (`BUILD_REPORT.md`). No change.
2. **Story-safe movement (D78/D84).** No at-post need is added (2.1). The real gap is the chase: only the two officers carry `leash: true`. Every other fighter follows the player out of its room (`npc-behavior.js:1255` to `:1290`: "an unleashed one follows the player anywhere"). That breaks game copy that is already shipped: HaX tells the player the Director "stays in his office" (`:1055`, `:1061`), the credits say "Knocked down in his own office", "Knocked down in his lab", "Struck on the ops floor", "Knocked out at her desk", "Knocked out in the break room" (`:242` to `:292`), and the KO credit "picked up off his office floor" (`:273`) expects the Director's keycard to drop in his office.
3. **Story re-check against the December `STORY_FACTS.md`: no line changes.**
   - Pool lines: "Nine days. Nobody here has slept." is one of STORY_FACTS' own anchors for the present night (`STORY_FACTS.md:51`). No pool line carries a clock time, a name, a code or a suspect.
   - `ex_relief_handover` and Julian's and Agnieszka's hubs say only what the whole building knows (Level Red, stood down, the log, re-authentication), which matches `nightshade_desk` and the ops board.
   - `ex_lock_it` (after flag 4) is the open-console lesson. After flag 4 the player knows the root log names a terminal and no person; "Long enough for a stranger to be you" sits beside that and gives no answer: the door audit still decides.
   - `ex_the_suite` ("They've taken someone down to the suite. / No name goes in till the Director says.") is gated on `mole_identified` and `all_flags_submitted`, exactly when `nightshade_confrontation` is shown in the suite (`:2456` to `:2469`). It names nobody. True after either fate.
   - The analyst's bark ("for an hour") is a duration, not a clock time; STORY_FACTS only bars clock times.
   - Julian's console owner-away text matches the ops board ("stood down", "investigation: active") and the Level Red re-authentication line.
   - Doc fix only: `STORY_FACTS.md:196` says `ex_the_suite` needs `mole_identified`; the scenario also needs `all_flags_submitted`.
4. **Pool gates (V12): one hole.** Pools and exchanges fall silent on `ops_watch_upset`, but that global is set by a hit on an officer and by a KO on the floor, not by a fight on the floor that ends with someone still standing. If the player punches Vector or the analyst (both on the ops floor) and walks away, the watch go on saying "Nobody talks above a whisper tonight" at the cooler.
5. **Attacks.**
   - A hit on Julian or Agnieszka short of a KO sets `ops_watch_upset` and nothing else: no HaX text (the officers are not in the hostile-text loop at `:1013` to `:1019`), no credits trace.
   - A hit on the analyst, the off-duty agent, ATHENA or HaX in person sends HaX's text, but there is no latch for the analyst, ATHENA or HaX, and no credits line for any of the four short of a KO (the off-duty agent has `offduty_agent_hostile` but no credits line uses it).
   - V4 warns on both needs NPCs; `E1_PROBE_PASSED` is false on every mission, so the live attack runs (10.2) are the evidence.
6. **Maps since the build: no change.** `git log --since=2026-11-21` on `public/break_escape/assets/rooms/room_hq_*.json` is empty. The ops-floor and break-room blocks changed only in text (`171d638b9f`, `fd18d015a4`, `b80484ca5c`, `9b56c68992`), not in positions or declaration order. There is no screen-lock threshold to re-measure: Julian's lock is `habits.screen.lockChance`, not a timed trip, and the cooler trips were proved in `LIVE_COOLER_QUEUE.md` and `LIVE_RETURN_STALL.md`. No measurer is needed for this plan.
7. **Docs.** The November `HANDOVER.md` is a plan-phase handover ("Nothing is built") and is stale. `PLAN.md` predates the December story rework. Both get a pointer to the DELTA files, not a rewrite.

## 1. Aim and tier

Tier stays (room tone, one bark, a two-person relief watch on the ops floor). m08 is a frightened, still building at night; a busier office would add apparent suspects (November `HANDOVER.md` findings 1 to 5, still true). Changes:
- leashes on eight story and witness fighters, with a 96 px chase range for Vector and the analyst, so copy that says where a fight ends is true (2.2);
- a hit on any bystander is latched, gets one HaX text if it has none, and leaves a credits line (4.1);
- a fight on the ops floor silences the watch (4.2);
- one upset line for the analyst (6.2);
- live checks (10).

The lock and key structure does not move. No new rooms, NPCs or objects. One new voiced line, two HaX text mappings carrying one message (written, not voiced), five credits lines. VM flags stay required. `mission.json` stays `"playtest": "not_ready"`.

## 2. People

### 2.1 No at-post need (decided)

- **Director Netherton** is the only holding NPC the player talks to who is not a suspect. He stands at the window, clear of his desk (desk x 3.7 to 6.1, y 2.7 to 4.6; he is at 6.8, 6.2), and his observation and credits line build on that ("stands at his window... his back to the door"; "cloned off his lanyard while he watched the window"). A mug would sit on the desk two tiles away; the `useFrom` trick that kept m05's Owen still would leave the mug visibly out of reach, and a drinking Director breaks the picture the copy paints.
- **Suspects** get no needs: a needs loop on one of three names reads as a behaviour clue.
- **The analyst** ("If I leave this desk...") was considered for a desk mug and dropped: she is not a holder, and the ops floor already gains the relief watch's movement after the audit.

### 2.2 Leashes

Add `"leash": true` to the existing `behavior.hostile` object of each NPC below, as the first key, keeping every other key as it is. `chaseAcrossRooms` stays false, so a leashed NPC gives up when the player leaves its room and walks back to its post (`npc-chase-leash.js`). A leashed NPC without `chaseRange` uses the default from `combat-config.js:99` (400 px), which covers a whole 320 px room, so inside its own room it never gives up. That suits the Director, the three suspects in their own rooms and the break-room agent, whose rooms hold no one else to protect.

Vector and the analyst share the ops floor with the relief watch, so each also gets `"chaseRange": 96` as the second key, as Julian and Agnieszka have. Without it, a leashed Vector (aggro 160 px by default) would follow the player across the floor to the analyst's desk (about 119 px from his post) and to the cooler. With it, he stays within 96 px of his post, and the analyst's desk is outside his reach. The analyst gets the same 96 px so a punched analyst does not chase to the cooler. Julian's and Agnieszka's own 96 px is unchanged. Julian and Agnieszka stand 48 px apart, so a fight with one is within reach of the other's post.

| NPC | Hostile block now |
|---|---|
| `director_netherton` | `:1558` |
| `agent_vector` | `:1752` (also `chaseRange: 96`) |
| `background_analyst` | `:1807` (also `chaseRange: 96`) |
| `agent_phantom` | `:2015` |
| `agent_nightshade` | `:2297` |
| `background_agent` | `:2610` |
| `receptionist_ai` | `:729` (keeps `aggroDistance: 1`) |
| `agent_0x99_person` | `:2583` (keeps `aggroDistance: 1`) |

ATHENA and HaX never close in (`aggroDistance: 1`), so their leash changes nothing today; it is added so a later edit to their aggro cannot send them out of the lobby or the break room. `nightshade_confrontation` is left as it is: the suite is locked and that fight is the story's own.

What the leash fixes, all copy already shipped: "He's slower and stays in his office" (`:1055`, `:1061`); the Director's keycard drops in his office on a KO, where the credits line "picked up off his office floor" (`:273`) and HaX's KO relay expect it; the KO and struck credits that name a room (`:242` to `:292`). A punched NPC stays hostile as before; m08 never calms hostility (comment `:1001` to `:1003`), so the leash closes no route.

Combat golden: `test/fixtures/combat_stats_golden.json` lists m08 fighters. Regenerate it with `node tools/combat-stats-dump.mjs --write` (the way m03 did for Ffion) and check the diff shows only the eight `leash` flips plus `chaseRange` 96 on `agent_vector` and `background_analyst`.

### 2.3 Everyone else

Julian and Agnieszka keep their seats, needs, cooler trips, pools, exchanges, console and leash. The cutscene, phone and confrontation records are not changed.

## 3. Rooms and objects

No object is added, moved or removed. Room tone unchanged (gap 1).

## 4. Levers and trouble

### 4.1 A hit on a bystander is recorded

Five new globals, declared `false` next to the existing hostile latches (`netherton_hostile` to `offduty_agent_hostile`, `:3186` to `:3190`): `julian_hostile`, `agnieszka_hostile`, `analyst_hostile`, `athena_hostile`, `hax_hostile`.

Append as the **last entries** of HaX's phone `eventMappings` (`agent_0x99`, list from `:803`; its last entry today is the locker-breach mapping ending at `:1328`). Never insert in the middle and do not touch the hostile loop at `:1012` to `:1071`: adding ids to `hostile_latch` there would insert mappings mid-list and shift every later index.

Latches, the same set-and-clear pair m08 uses for the Director (`:1029` to `:1040`), one pair per NPC, in this order: `julian_sallow`/`julian_hostile`, `agnieszka_duda`/`agnieszka_hostile`, `background_analyst`/`analyst_hostile`, `receptionist_ai`/`athena_hostile`, `agent_0x99_person`/`hax_hostile`:
```
<%# Office-life delta (office_life/DELTA_PLAN.md 4.1): bystander hostile latches, set on a fight and cleared on a Restart reset, as the Director's. Appended last (index rule). %>
<% [["julian_sallow", "julian_hostile"], ["agnieszka_duda", "agnieszka_hostile"], ["background_analyst", "analyst_hostile"], ["receptionist_ai", "athena_hostile"], ["agent_0x99_person", "hax_hostile"]].each do |id, latch| %>
            { "eventPattern": "npc_hostile_state_changed", "condition": "data.npcId === '<%= id %>' && data.isHostile === true", "cooldown": 0, "setGlobal": { "<%= latch %>": true } },
            { "eventPattern": "npc_hostile_state_changed", "condition": "data.npcId === '<%= id %>' && data.isHostile === false && data.reset === true", "cooldown": 0, "setGlobal": { "<%= latch %>": false } },
<% end %>
```
Then one text for the watch, who have none. Mapping conditions accept only `&&`-joined terms (`safeEvaluateCondition`, `npc-manager.js`; the scenario's own comment at `:1146` says the same), so "either officer" is two mappings, one per officer. Each is `onceOnly` and is blocked when the other officer's latch is already set, so the pair send one text between them whichever is hit first. They go after the ten latch mappings:
```
            { "_comment": "Office-life delta 4.1: the watch get one text between them, from whichever officer is hit first. Written, not voiced.",
              "eventPattern": "npc_hostile_state_changed",
              "condition": "data.npcId === 'julian_sallow' && data.isHostile === true && data.restored !== true && globalVars.agnieszka_hostile !== true",
              "onceOnly": true,
              "sendTimedMessage": { "delay": 1000, "message": "That's the night watch. They're no part of this. They won't follow you off the floor: leave them be." } },
            { "eventPattern": "npc_hostile_state_changed",
              "condition": "data.npcId === 'agnieszka_duda' && data.isHostile === true && data.restored !== true && globalVars.julian_hostile !== true",
              "onceOnly": true,
              "sendTimedMessage": { "delay": 1000, "message": "That's the night watch. They're no part of this. They won't follow you off the floor: leave them be." } },
```
- The text is true at any point after the pair appear (they do not exist before the audit) and claims no tip-off. A KO still sends the existing tip-off text (`:1277` to `:1290`), which comes after this one.
- The analyst, the off-duty agent, ATHENA and HaX already get texts from `:1042` to `:1083`; no second text.
- The other officer's latch is read, not the officer's own, so the order of the latch mappings and the text mappings in one event does not matter.
- Mind the comma after the last existing entry (`:1328`) and none after the new last entry.

Credits, in `m08_credits` (`:224` to `:302`), "ON THE RECORD" section. Each goes directly after the matching KO line; credits are read in order, not by index:
```
{ "text": "A JUNIOR ANALYST: Struck at her desk, and left standing.", "style": "warning", "condition": "globalVars.analyst_hostile && !globalVars.analyst_ko" },
{ "text": "AN OFF-DUTY AGENT: Struck in the break room, and left standing. A witness, not a suspect.", "style": "warning", "condition": "globalVars.offduty_agent_hostile && !globalVars.offduty_agent_ko" },
{ "text": "THE NIGHT WATCH: Struck on duty, and left standing.", "style": "warning", "condition": "(globalVars.julian_hostile || globalVars.agnieszka_hostile) && !globalVars.julian_ko && !globalVars.agnieszka_ko" },
{ "text": "ATHENA: Her reception avatar, struck. She logged it.", "style": "warning", "condition": "globalVars.athena_hostile && !globalVars.athena_ko" },
{ "text": "AGENT HAX: Struck by her own agent in the break room.", "style": "warning", "condition": "globalVars.hax_hostile && !globalVars.hax_ko" },
```
The watch line goes after "TWO NIGHT-DUTY OFFICERS" (`:295`). If one officer is down and the other only struck, the KO line alone prints; that is accepted (the KO is the bigger fact).

A Restart clears `julian_hostile` and the other latches for every calmed officer, so a player who hit Julian, died and restarted sees no "struck" credits line for him (the Director's line behaves the same). `ops_watch_upset` stays true after the same Restart, so "watch silent, no struck line" is the expected pair, not a fault.

Debrief: no change.

### 4.2 A fight on the ops floor silences the watch

Two more HaX mappings, appended after 4.1's:
```
            { "_comment": "Office-life delta 4.2: a fight on the ops floor that leaves someone standing also silences the watch (V12).",
              "eventPattern": "global_variable_changed:vector_hostile", "condition": "value === true", "onceOnly": true, "setGlobal": { "ops_watch_upset": true } },
            { "eventPattern": "global_variable_changed:analyst_hostile", "condition": "value === true", "onceOnly": true, "setGlobal": { "ops_watch_upset": true } }
```
- Between them, 4.2 and the base mappings cover every fight on the ops floor: a hit on either officer (base), a KO of an officer, the analyst or Vector (base), a hit on Vector or on the analyst (these two). Each of the two fires on its latch going true, so one hit is enough.
- `ops_watch_upset` is never cleared (as built). A fight before the audit means the watch arrive already upset: they open on "Not now, Agent" / "I've nothing to say to you", the bark stays off and the pools are silent. That matches what `vector_ko` already does.
- The cooler stays on (`offWhen` is `ops_watch_ko`); trips run silently, as the November build chose.
- `setGlobal` re-emits `global_variable_changed` even when the value does not change. Tests require one false-to-true change of `ops_watch_upset`, not exactly one event.

## 5. Openings

None new.

## 6. Spoken lines

### 6.1 Pools, exchanges, barks

Unchanged (gap 3, gap 4).

### 6.2 The analyst's upset line (one new voiced line)

`m08_background_analyst.ink` does not declare `ops_watch_upset` today (its header says "No globals"), and a scenario global syncs only into a declared `VAR` (`npc-conversation-state.js:503` to `:521`, before the first Continue). The builder adds `VAR ops_watch_upset = false` beside `hub_quiet` and `met`, and updates the header comment (no longer "No globals": it reads `ops_watch_upset`). Her ink never reaches DONE (`back` sets `hub_quiet`, the exit returns to `hub`). There are two guards. The default sits at the top of `start`, so the upset line replaces the opener under trouble, including on a first-ever talk (an unmet analyst would otherwise say "You're the one the Director brought in..." to a player who has just hit Vector 119 px from her desk). A second guard on the first line of `hub` catches trouble that starts after a calm first talk. The knot follows the m05 shape:
```
=== start ===
{ ops_watch_upset:
    ~ met = true
    -> upset
}
{ met: -> hub }
... the existing start, unchanged ...

=== hub ===
{ ops_watch_upset and not hub_quiet: -> upset }
... the existing hub, unchanged ...

=== upset ===
Junior Analyst: I saw that. I'm not saying a word to anyone. Please, just go.
~ hub_quiet = true
#exit_conversation
-> hub
```
- The builder keeps the existing `start` body below the new guard and adds no second `{ met: -> hub }` if `start` already has one. Setting `met = true` in the guard branch stops a reload from replaying the opener over the upset line. The opener holds no clue, so nothing is lost when the upset line replaces it.
- Later talks resume at `hub` (the minigame re-navigates to the saved knot, so ink re-evaluates the hub guard), which is the path for trouble that starts after a calm first talk.
- After the exit the divert reaches `hub` with `hub_quiet` true, which resets it to false and prints nothing, as after the goodbye. The line plays once per talk and on every later talk.
- "I saw that" holds: every cause of `ops_watch_upset` is on the ops floor (a hit on an officer, a KO of an officer or Vector, a hit on Vector), and she is at her desk there (leashed). A hit on her makes her hostile, so she never says it about herself.
- Run `npc-dialog-review` on this line only, then voice it (tts-audio skill; voicing is accepted without asking).

## 7. Sync budget

Five new booleans, false to true and back only on a Restart reset. Fourteen new HaX mappings: ten latch mappings, two watch texts (one per officer), two upset setters. `npc_hostile_state_changed` and `global_variable_changed` are not office-life events, so V8 office-life onceOnly mappings stays 2/10. Nothing new in `player_state`.

## 8. Field names

All existing: `behavior.hostile.leash`, mapping `eventPattern`, `condition`, `cooldown`, `onceOnly`, `setGlobal`, `sendTimedMessage`, credits `{ text, style, condition }`, ink `VAR`, `#exit_conversation`. No engine change.

## 9. Costs and owner calls

- Art: none.
- Voicing: one clip (6.2), after the dialogue review.
- Owner calls: none needed to build (m04 to m10 rule). Notes for the owner are in `DELTA_HANDOVER.md`.

## 10. Test plan

### 10.1 Static, after each slice
- `ruby scripts/validate_scenario.rb scenarios/m08_the_mole/scenario.json.erb`: 0 errors, 33 warnings, as on the base. Any new warning is a fault unless the builder names it and why it is intended. Diff the info lines against `tmp/m08_delta/validator_base.txt`.
- `ruby scripts/lock_key_diff.rb scenarios/m08_the_mole/scenario.json.erb scenarios/m08_the_mole/office_life/baseline_locks.json`: empty.
- `--office-summary` against the base V1: no row changes (the `leash=` column shows only the needs-room leash; the chase leash is asserted by the test below).
- Commit the regenerated m08 dungeon graph. Leave other scenarios' regenerated graphs unstaged; never `git checkout` them.
- Compile the analyst ink; `tools/run-ink-routes.sh` for m08; dialoguelint on the new line and the HaX text.
- **Mapping indexes, a pass condition:** every NPC's existing `eventMappings` keep their indexes; HaX's new mappings are its last entries; `ruby tools/check_mapping_index_drift.rb main` passes.
- New node test `test/js/m08-office-delta.test.mjs` (render the scenario through the validator path, never rails runner): `behavior.hostile.leash === true` on the eight NPCs in 2.2 and not on `nightshade_confrontation`; the five globals declared false; HaX's last fourteen mappings are the 4.1 and 4.2 entries in order (ten latches, two watch texts, two setters); each watch-text condition contains no `||` or parentheses; the five credits lines present with their conditions; the analyst ink compiles with the `upset` knot and the `ops_watch_upset` guard at the top of `start`; each of the five latch setters has `cooldown: 0` and no `onceOnly`, and each has a clearer whose condition is `data.isHostile === false && data.reset === true`.
- Grep `test/js` and `test/` for the eight NPC ids, `ops_watch_upset`, the edited credits and `m08_background_analyst`; run the hits (the m08 tests listed by `grep -rln m08_the_mole test/`); regenerate the combat golden (2.2: `node tools/combat-stats-dump.mjs --write`); check Rails goldens for m08 scenario text. Add any new static import to each harness copy list.

### 10.2 Live proof: small runs

Keyless server from the worktree on port 3903, PID recorded, killed by PID. Fresh game per run (`tools/playtest/new-game.rb`; `--set` skips `global_variable_changed` mappings, so seed `found_badge_audit` by reading the printout or with `--complete-task`), `window.__test.throttleFps(20)`, fixed steps on. Paste `tmp/handover/missions/PROOF_BRIEF_RULES.md` (main checkout) verbatim into every brief under "## Standard rules for every proof and playtest agent (paste verbatim)". Barks and pool lines never reach the driver's `drain`: read them with `window.__test.combat.barkLog()` or `window.npcWorldBubbles.log`. Attacks go through the real `player-combat.js` punch path, not the bridge KO helper. Talks open with a real tap from the front. Each run is one Haiku job of 2 to 4 checks; a Sonnet checks any Haiku FAIL or surprising PASS before a fix. Record in `office_life/DELTA_LIVE.md` (run, game id, commit, result).

| Run | Checks |
|---|---|
| R1 Director leash | (a) hit the Director once, walk into the lobby: he stops at or before the door and walks back to its spawn (6.8, 6.2 tiles) to within 12 px (0.375 tile), read as body position from the bridge (a home return stops inside 12 px, `npc-behavior.js:4016`); (b) HaX's "stays in his office" text arrives once; (c) knock him out in his office: the keycard drops inside `director_office` bounds, HaX's KO relay rings |
| R2 Suspect leashes | (a) hit Vector, leave the ops floor by the lobby door: he does not cross it; (b) fresh game, the same for Nightshade from the crypto lab; (c) fresh game, the same for Phantom from intel. Record each NPC's return position |
| R3 Watch struck | Seed the audit. (a) hit Julian once and leave the floor: `julian_hostile` false to true once, HaX's watch text once. Wait until Julian is back at his seat, then talk to Agnieszka from the side away from Julian (they sit 48 px apart and Julian's leash is 96 px): her talk opens "I've nothing to say to you."; (b) after the hit, 9 min with the player in earshot of the cooler: no pool line and no exchange in `barkLog`. Both officers cannot trip together here (a hostile officer is skipped by the needs system, `npc-needs.js:1143`, `:5151`), and Agnieszka's thirst starts at 85, decays 7 a minute and turns urgent at 40, which is 6.4 min nominal and about 5.1 to 7.7 min with the 20% jitter, before the walk and the 18 s use. Wait 9 min and record whether she goes to the cooler; that is not a pass condition. The pass condition is no pool line and no exchange either way |
| R4 Fight on the floor | Seed the audit. (a) hit Vector only: `ops_watch_upset` false to true once; (b) wait in earshot of the cooler (`overhearRadius` 360 px) for 3 min: no pool line, no exchange. Policy for the run: stay more than 96 px from Vector's post (5.2, 4.8 tiles), where he gives up the chase, and hold block with `window.__test.combat.block(true)` whenever inside 96 px; record health after each check. Verify in the live run that a spot in the cooler's earshot exists outside 96 px of his post (the ops map was not measured for this plan); if none exists, record the nearest spot and its distance and run (b) holding block throughout; (c) the analyst's desk is about 119 px from Vector's post, outside his 96 px chase range, so a talk there is safe. A first-ever talk after the fight (she has not met the player) opens on "I saw that..." and exits, with no opener; a second and a third do the same once each (no loop inside one talk); the check passes only if the first talk plays the upset line. (d) fresh game, a calm first talk (opener and hub), then hit Vector, then a second talk: it reaches "I saw that..." through the `hub` guard. Note for testers: a Restart reset clears `vector_hostile` and `analyst_hostile` while `ops_watch_upset` stays true, as built; do not log that as a fault |
| R5 Bystanders | (a) hit the off-duty agent: he stays in the break room, the locker-catch mapping does not fire on a later pick in view (existing `offduty_agent_hostile` gate); (b) fresh game, hit ATHENA: she does not approach or deal damage in 20 s, `athena_hostile` true; (c) fresh game, hit HaX in person: the same, `hax_hostile` true |
| R6 Credits | Seed the ending through the bridge (`--complete-task` for the main tasks; `--set` does not replay `unlockAim`): (a) analyst and Julian struck, no KO: the analyst and night-watch struck lines, no KO lines; (b) Julian KO and Agnieszka struck: only the night-duty KO line for the watch; (c) nobody touched: none of the five lines; (d) hit Julian, force a Restart (the `__test` respawn path), then at credits: no night-watch struck line, `julian_hostile` false, `ops_watch_upset` true; hit him again and the line prints |
| R7 Watch unchanged | No trouble, audit seeded: Julian's bark once, a cooler trip with a pool line, `ex_relief_handover` once (the base behaviour holds after the leashes and new mappings) |

### 10.3 Sonnet walkthrough

One run from briefing to credits with office life on: the Director's brief, the three interviews, the archives and the audit (the watch appear), flags seeded, the naming, the clone, the suite and a fate, the warned ending, credits. Hit nobody. Nothing blocks or reorders; report drag, confusion and anything that sounds wrong for the night.

## 11. Staged implementation

1. Slice A (data): 2.2 leashes, 4.1 globals, mappings and credits, 4.2 mappings, the combat golden, the node test. Static checks. Commit by explicit path.
2. Slice B (line): 6.2 ink edit, compile, routes, dialogue review, voice. Commit the ink, its compiled JSON and the audio by explicit path.
3. Slice C (live): 10.2 runs R1 to R7, then 10.3. Fixes as follow-up commits.
4. Build reviews per the skill: R1 on opus55, then Sonnet deltas; stop at the first clean round.
5. Docs: a pointer at the top of the November `HANDOVER.md` and `PLAN.md` to the DELTA files. `STORY_FACTS.md` section 4 "ATHENA, Junior Analyst, Julian, Agnieszka": the `ex_the_suite` gate (also `all_flags_submitted`), the watch text, the analyst's upset line; section 6 "Others": the five struck credits lines; line 196 (`ex_the_suite` needs `all_flags_submitted` as well as `mole_identified`) and the `ops_watch_upset` row near line 300, whose causes become: a hit on an officer, a KO of an officer, the analyst or Vector, a hit on Vector or on the analyst (never cleared); section 8: the five new globals. Walkthrough and lab sheet do not change.

**Fallback.** If a leash makes any story fight unwinnable or lets a KO happen outside the NPC's room (R1, R2), drop the leash on that NPC only and record it; if it is the Director, also change HaX's "stays in his office" texts (`:1055`, `:1061`) to drop that claim.

Every commit: stage explicit paths, check `git diff --cached --stat`, no attribution lines, never on main. New eventMappings go last.
