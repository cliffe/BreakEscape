# m08 office-life delta plan: review R2 (sonnet 5.5)

Plan at 4c40091c89 (diff against 101d721caa read). Reviewer read-only; no compile, validator, server or browser run.

Counts: B=0 M=1 m=4

## R1 findings: status

| R1 | Status | Evidence |
|---|---|---|
| B1 (`||` in watch text) | Fixed | `safeEvaluateCondition` (npc-manager.js:25-131) splits on `&&` only; the two new conditions use `&&` and `!==` only. A failed condition does not consume `onceOnly` (`_mappingWouldFire`, npc-manager.js:1731-1790: the count only rises when a handler fires). `setGlobal` writes `globalVariables` synchronously and emits `global_variable_changed:<name>` (npc-manager.js:2003-2020), so the latch mapping earlier in the list is already set when the text mapping reads the other officer's latch. First officer hit sends the text, the second is blocked; mapping count 14 is consistent (10 + 2 + 2). |
| M1 (`VAR ops_watch_upset`) | Fixed in the plan | Analyst ink (`ink/m08_background_analyst.ink:1-7`) declares only `hub_quiet`, `met`; sync only reaches declared VARs (npc-conversation-state.js:503-521). The plan now tells the builder to add the VAR and the header edit. See M1 below for the first-talk behaviour. |
| M2 (7-minute cooler rule) | Fixed, with a small overclaim | Hostile NPCs are skipped by the needs system (npc-needs.js:1143, 1397, 5151, 5193). Plan no longer asserts "both trip". See m1. |
| M3 (chaseRange 96) | Fixed | `combat-config.js:99` default is 400. Positions in the scenario: Vector (5.2, 4.8), analyst (8.2, 7.0) tiles, distance 3.72 tiles = 119 px, as the plan says; Julian/Agnieszka 1.5 tiles = 48 px. `chaseRange` is measured from the post (npc-chase-leash.js:25-37), so 96 keeps the analyst's desk out of Vector's reach and the reverse. |
| m5 (12 px) | Fixed | `npc-behavior.js:4016` uses 12. |
| m6 (credits wording) | Fixed | "Struck on duty, and left standing." |
| m7 (STORY_FACTS :196, :300) | Fixed | Docs slice lists both. |
| m8 (golden command) | Fixed | `tools/combat-stats-dump.mjs` exists. |
| m9 (Restart note) | Fixed | R4 carries the note. |

Cited scenario lines re-checked: hostile blocks at :729, :1558, :1752, :1807, :2015, :2297, :2583, :2610; last HaX mapping ends :1328 with `]` at :1329; globals at :3186-3190; "stays in his office" texts at :1055, :1061. All match.

## Restart check (coordinator's extra question)

The plan handles it for the five new latches. `resetHostilesForRespawn` (npc-hostile.js:269-300) emits `npc_hostile_state_changed { isHostile: false, reset: true }` for each calmed, non-KO NPC. The plan's five latch pairs copy the Director's set-and-clear pair: setters with `cooldown: 0` and no `onceOnly`, clearers on `reset === true`, all appended last. That is the m07 `elena_struck` pattern (m07 DELTA_PLAN lines 122-141). Credits struck lines are each gated `!<npc>_ko`, so exactly one line per NPC prints (no told-clause ordering issue here, since m08's new lines have no "told" sibling). The one global that stays true after a Restart is `ops_watch_upset`, deliberately never cleared (as built, already in R4's tester note). That is acceptable: the watch saw the fight, and the analyst's "I saw that" stays true. Two small gaps, see m4.

## MAJOR

### M1. The analyst's upset line is heard only from the second talk (R4(c)); move the guard into `start`

DELTA_PLAN 6.2 (guard on the first line of `hub`) and R4(c). Verdict on the fixer's call: moving the guard into `start` is better, and it should be the plan's default, not an "if the dialogue review prefers" option.

Why: on a first talk, `start` sets `met`, plays the opener and dives through `back`, which sets `hub_quiet = true` (ink:11-18). The hub guard `ops_watch_upset and not hub_quiet` is therefore false on that pass, so an unmet analyst says "You're the one the Director brought in. Don't tell me anything... Everyone's watching the door." to a player who has just punched Vector 119 px from her desk. That is the same flaw as m06's first-talk Major, and it is the common path: a player who fights on the floor usually has not met her (she has no task, no clue, and the opener is her only first-meeting content). The cost of fixing it is small, and the opener has no clue in it.

Fix (6.2 and R4(c)):
```
=== start ===
{ ops_watch_upset:
    ~ met = true
    -> upset
}
{ met: -> hub }
...
```
Keep the `hub` guard as well. Later talks resume at `hub` (person-chat-minigame.js:620-650 re-navigates to the saved knot so ink re-evaluates), and trouble that starts after a calm first talk is only caught there. Setting `met = true` in the start branch stops a reload from replaying the opener over the upset line. Update R4(c): the first talk, met or not, opens on "I saw that..." and exits; a second and third do the same once each; and add (d): a calm first talk, then a fight, then a second talk, reaching the upset line through the `hub` guard. Update the dialogue-review note so it says the line replaces the opener under trouble.

## MINOR

### m1. R3(b) "7 min covers one full trip by her alone" is an overclaim
DELTA_PLAN 10.2 R3. Agnieszka starts at thirst 85, decays 7/min, urgent at 40 (scenario.json.erb:1884): 6.4 min nominal, but `jitterPct: 20` moves that to about 5.1 to 7.7 min, and the walk plus 18 s use come after. Fix: say "record whether she goes in 9 min; not a pass condition", or drop the sentence. The assertion that matters (no pool line, no exchange) holds either way, because `ops_watch_upset` silences both.

### m2. R4(b) policy uses the wrong radius, and a spot is unverified
DELTA_PLAN 10.2 R4(b). With `chaseRange: 96`, Vector gives up once the player is more than 96 px from his post (npc-behavior.js:1255-1290, npc-chase-leash.js). The 160 px aggro radius no longer decides when he stops. Fix: state the policy as "stay more than 96 px from his post, and hold block inside it". Also check that a spot in the cooler's earshot (`overhearRadius` 360, scenario.json.erb:1971) exists outside 96 px of (5.2, 4.8) tiles: the cooler position is in the ops room map, which this review did not read. If none exists, R4(b) cannot run as written.

### m3. R1(a) mixes units
DELTA_PLAN 10.2 R1(a): "(6.8, 6.2) to within 12 px". The coordinates are tiles (scenario.json.erb position), the tolerance is px. Fix: "within 12 px (0.375 tile) of the spawn, read as body position from the bridge".

### m4. Restart: say what the credits do, and test the clear mappings
DELTA_PLAN 4.1 and 10.1/R6. A Restart clears `julian_hostile` etc. for every officer who was calmed, so a player who hit Julian, died and restarted sees no "struck" credits line (the Director's line behaves the same today). That is consistent with the m08 and m07 precedent, but the plan does not say it, and `ops_watch_upset` staying true after the same Restart means "watch silent, no credits line" is the expected pair. Fixes:
- Add a line to 4.1 stating the credits consequence.
- Node test (10.1): assert each of the five latch setters has `cooldown: 0` and no `onceOnly`, and each has a clearer on `data.isHostile === false && data.reset === true`.
- R6: add (d) hit Julian, force a Restart (`__test` respawn path), then at credits: no watch struck line, `julian_hostile` false, `ops_watch_upset` true; hit again, the line prints.

## Checked, no finding

Append-only index safety (new mappings after :1328, hostile loop untouched). Setter-then-reader order within one event (reads the other officer's latch). 4.2 chain (`setGlobal` emits `global_variable_changed`, npc-manager.js:2017). Existing Vector credits line already uses `vector_hostile` (scenario.json.erb:243), so no duplicate. The `||` in credits conditions is fine (credits are evaluated with `new Function`, per R1). Synced `player_state` does not grow: five booleans, set and cleared as deltas.
