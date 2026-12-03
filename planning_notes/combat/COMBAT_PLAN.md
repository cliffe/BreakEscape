# Combat plan: fairer, harder, more readable fights (review before build)

Status: PLAN for review (3 Dec 2026). Nothing here is built. Owner brief (punch_knockback, OWNER_ANSWERS_2026-12-03b):
m01-m10 go to human playtest soon; combat is "on the easy side"; build on the per-NPC settings that exist; a mix
of engine updates and scenario settings; Eldritch Hacker may want firearms and spells (TBC).

Rule for every engine item below: **absent key = today's behaviour**. m01-m10 change only through the explicit
rebalance packet (P6), which is checked against a committed per-NPC stats golden file (P0).

## 1. What we have (more than it looks)

| Piece | Where | Per NPC / scenario |
|---|---|---|
| Punch combo jab 10 (400 ms), jab, cross 25 (1100 ms); 40 deg cone, 32 px reach | config/combat-config.js, fight-styles.js PUNCH_COMBO, player-combat.js | no |
| Block (Q): front hits do 20%, no push | combat-config.js `block`, npc-combat.js applyAttackDamage | no |
| Fight styles brawler / guarded / slugger / cower (windup, recovery, guard, armoured windup, flee) | systems/fight-styles.js | `hostile.fightStyle` |
| Telegraph: "!" plus a red circle for the windup | systems/attack-telegraph.js | via style windupMs |
| Area attack: ring tell, step out to dodge, ward global blocks it | systems/npc-area-attack.js | `hostile.areaAttack` |
| HP, damage, cooldown, range, chase, aggro, leash; stats by condition | npc-behavior.js parse (l.748-775), npc-hostile.js `statsWhen` | per NPC |
| Punch knockback distance, hold attacks behind confirms, respawn checkpoint | utils/knockback.js `punchKnockbackFor`, schema `combat` | per scenario |
| Regen out of combat (+1 per 2 s after 10 s, cap 50%) | player-regen.js | `playerRegen` |
| NPC bars (60x6, no number), damage numbers, KO screen and respawn | ui/npc-health-bars.js, damage-numbers.js, player-health.js | no |

Tests that already cover it: test/js fight-styles, npc-area-attack, knockback-room-clamp, punch-knockback-setting,
player-regen, player-health-persistence, combat-input, npc-health-bar-*, validator-area-attack (run with bin/test-js).

## 2. Why it is easy and dull (evidence)

1. **Hostiles hit like pillows.** m02-m09 hostile NPCs are authored at `attackDamage` 2-5 with the default 2000 ms
   cooldown: about 2 HP/s against 100 HP and regen. m08 has eight NPCs at 3, m09 Sorensen at 2. Only m01
   (Derek 30, Kevin 30) and m10 (5-14) hit hard enough to matter.
2. **Everyone is slower than you.** Player MOVEMENT_SPEED is 150 (utils/constants.js). m05-m09 chaseSpeed is 60-100
   (m08 six at 70). Walking away always works, so there is no reason to block, time or read anything.
3. **Stun-lock by default.** A player punch knocks a non-armoured NPC back about 62 px, almost twice the 32 px
   reach, and the hit animation cancels its swing (player-combat.js 810-840). NPC damage lands only if the player
   is within attackRange x 1.5 = 48 px (npc-combat.js 323). Brawlers (every m02-m09 hostile) whiff after a punch.
   Only eh_lodge sets `combat.punchKnockbackPx: 24`.
4. **The tell lies.** The telegraph circle is a fixed 60 px radius (attack-telegraph.js) while a punch reaches
   48 px; every attack has the same "!", so a jab, a slugger's cross and a ring wind-up read the same.
5. **One verb.** Mash punch; block exists but walking away is strictly better. No dodge, no punish window
   except the guarded style's recovery.
6. **No readable boss.** Persona reports on the eh_lodge finale (missions/reviews/LODGE_PERSONA_*.md):
   - CAREFUL_2: "The Dreamer came down in a few punches at full HP after the robes. Easy, not dramatic."
   - HASTY_2: "Dreamer fight teaches nothing: no readable HP, no cue that stepping back to the vestry heals you",
     its 140 HP reset on the player's KO unannounced; "Hit-and-run was the unlock".
   - RECKLESS_1: "stand and trade 24 punches, a bit grim"; the ring is about 190 px and "you cannot punch from
     outside it"; two robes chased at once (CAREFUL_2) was the real fight.
   - CAREFUL_1: the dim stage was "fight now"; the step-in/step-out rhythm was moot because it was so short.
   The owner also asked (lodge_solved_finale) that the finale show partial health, so a weakened monster reads.
7. Combat in m01-m10 is mostly the player's choice (staff turn hostile when attacked or provoked). Design goal:
   fighting should be a **fair but costly** route, never the cheapest way past a social-engineering puzzle.

## 3. Engine features (six, all data-driven)

**E1 Difficulty dial per scenario.** `combat.difficulty: "story" | "standard" | "hard"` and optional
`combat.npcScale: { damage, hp, cooldown, chaseFloor }`. Applied once in npc-hostile.js createHostileState /
configuredHostileStats, after `statsWhen`. Presets: story = damage x0.6, hp x0.8; standard = x1 (today);
hard = damage x1.4, hp x1.2, cooldown x0.85, chaseFloor 130. Absent = x1, no floor. One dial for the playtest.

**E2 Readable fights.**
- Telegraph draws the true hit zone: radius = attackRange x 1.5 (not 60), arc toward the player for punches.
  Visual-only default change; tested that drawn radius equals the damage check.
- Telegraph per attack kind: "!" punch (red), "!!" heavy (slugger, amber, longer), line for lunge/shot (E5),
  ring for area (exists). Colour-blind safe shapes, sound per kind.
- Boss bar: `hostile.bossBar: true` (or a title string) shows a top-of-screen bar with name, HP, and a ghost
  segment for HP the NPC did not start with (lodge partial-health ask). Normal bars stay as they are.
- `hostile.keepDamageOnRespawn: true`: a boss keeps lost HP over a player KO and respawn, with a one-line toast
  ("It is still hurt."). Absent: today's reset.

**E3 Poise and stagger.** `hostile.poise: N` = hits it absorbs (no knockback, no swing cancel) before it
staggers; a stagger is `staggerMs` (default 600) open time and a push. Poise refills when it attacks.
Absent = today (every non-armoured hit staggers). `guarded` and `slugger` get poise only when a scenario says so.

**E4 Player defence verbs.**
- Parry: raising block within `parryWindowMs` (default 180) of a swing landing takes 0 and staggers the
  attacker (ignores poise). Opt-in `combat.parry: true`.
- Dodge: double-tap a direction or Shift (on-screen button on touch): a 64 px dash with 250 ms of no-damage,
  900 ms cooldown, through NPCs not walls (reuse the knockback room clamp). Opt-in `combat.dodge: true`.
  Ring and lunge tells are timed so a dodge or a walk clears them; nothing requires dodge to be solvable.

**E5 Enemy attack kinds** on one list, `hostile.attacks: [ ... ]`, picked by range and cooldown, each with its
own tell. Kinds: `punch` (today's, implicit when absent), `lunge` (charge: aims a line for windUpMs, dashes up to
N tiles, staggers itself on a wall: a punish window), `projectile` (a thrown or fired shot along a telegraphed
line, sidestep or block it; walls stop it), `area` (the existing areaAttack, aliased). New file
systems/npc-attack-kinds.js plus a small projectile pool; the `areaAttack` key keeps working unchanged.

**E6 Crowd pacing.** `combat.maxAttackers: N`: only N hostiles may wind up at once; the rest circle at
`attackRange + 32`. Absent = unlimited (today). Fixes "two robes at once" without weakening each robe.

Out of scope: weapons the player picks up, stamina, combo trees, NPC healing.

## 4. Eldritch Hacker extension (TBC, not committed)

Same framework, no extra engine model: everything is an E5 attack kind or a player consumable.
- **NPC firearms**: a cultist or Order agent with `attacks: [{ kind: "projectile", style: "pistol", damage: 15,
  windUpMs: 900, cooldownMs: 4000, ammo: 6 }]`. The tell is a laser-line for 0.9 s, so it is a reading test.
  Low ammo then a reload pause (punish window). Grounded SAFETYNET missions m01-m10 get no guns.
- **NPC spells**: the Dreamer's ring is already a spell. Add `projectile` style "bolt" (slow, homing 15 deg),
  `summon` (reveals initiallyHidden NPCs through an existing mapping when HP drops below a fraction) and
  `ward` (NPC guard that breaks on a parry).
- **Player spells and gear**: items, not stats. A "Sign of Banishing" chalk (consumable: area stagger radius 2,
  once), the existing Hargreaves ward (`blockedBy` global), a flare pistol (`projectile`, 1-3 shots, staggers,
  low damage). Uses the inventory's existing consumables (systems/consumables.js) with a `combatAbility` block.
- Theme rule: a gun or spell solves a fight, never a case; deduction and SE remain the way to win.

## 5. m01-m10 rebalance (P6, modest, for the human playtest)

All missions: `combat.punchKnockbackPx: 24` (no stun-lock), `combat.parry: true`, `combat.dodge: true`,
`combat.difficulty: "standard"`, `combat.maxAttackers: 2`. Bystander staff with leash-only hostile blocks keep
engine defaults. Roles below are from displayName: P6 checks each NPC's story role in its ink before changing it.

| Mission | NPCs (today) | Change |
|---|---|---|
| m01 | Derek guarded 30/150 HP; Kevin slugger 30; Sarah 10 at 100 speed; three cower | Derek `poise: 2`, `bossBar`; Sarah speed 120. Already the hardest; keep damage |
| m02 | Ernesto, Hodan (leash only, defaults 10) | knockback/parry/dodge only |
| m03 | Terry Mott 4 at 100 | 7 at 125, slugger (teaches the long tell) |
| m04 | Voltage 8 at 145; Cipher, Relay 4-5; Static 4 at 130; guard 4 | Voltage guarded, `poise: 2`, 10, `bossBar`; operatives 6 at 125; guard 6 |
| m05 | Torres 3, 60 HP, at 75 | cower, 4: he is not a fighter; fleeing is the read |
| m06 | Kemal Aydin 3 at 75 | cower, 4 |
| m07 | Ray Hollis 4 at 100; Mercer 3 at 70; Thomas Park 4 at 80 | Hollis 7 at 130 with a `lunge`; Mercer cower; Park 6 at 120 |
| m08 | eight at 3, speed 70-100; Nightshade confrontation 4 | Nightshade guarded 10, `poise: 2`, `bossBar`; Phantom, Vector 7 at 130; ATHENA unchanged (aggro 1); office staff cower |
| m09 | Lyle Dillard (archive guard) 5 at 85; Sorensen 2 at 60; two at 4 | Dillard slugger 10 at 130; Sorensen cower; others 6 at 120 |
| m10 | 34 hostiles, 5-14; Voltage guarded, Static and Sione slugger | Voltage, Anchor `poise: 2`, `bossBar`; Static adds a `lunge`; guards unchanged; `maxAttackers: 2` |

Targets (measured by the P0 probe, recorded in the golden file): a player who stands still is KO'd by a boss in
20-40 s and by a brawler in 40-70 s; a player who blocks and punishes beats any one NPC above 50 HP; walking away
still escapes cower and bystanders. If the playtest says too hard, flip one mission to `"story"`.

## 6. Tests, harness, proofs

- **Unit (bin/test-js, new files only):** difficulty-scale (presets, absent = x1, after statsWhen), poise
  (absent = stagger every hit, refill), parry window edges, dodge no-damage window and room clamp, telegraph
  radius equals the damage check, attack-kind picker and projectile line-vs-wall, maxAttackers token release on
  KO/leash/reload, boss bar ghost segment, keepDamageOnRespawn round trip through player-health persistence.
- **No-change guard:** tools/combat-stats-dump.mjs renders each scenario's erb and prints every hostile's resolved
  numbers (damage, HP, cooldown, speed, style, poise, attacks) plus scenario `combat`. P0 commits
  test/fixtures/combat_stats_golden.json; a JS test fails if engine packets change it. P6 regenerates it on
  purpose, and the diff is the rebalance review.
- **Validator:** scripts/validate_scenario.rb checks the new keys (ranges like AREA_ATTACK_LIMITS: poise 0-5,
  damage per kind 1-30, windUpMs >= walk-out time) with a validator test; m01-m10 and eh_lodge stay at 0 errors.
- **Harness:** add `__test.combat` (test-bridge/combat.js): punch, block, parry, dodge, hp(npcId), boss bar state,
  and a `fightProbe(npcId, policy)` that runs stand-still, punch-only and block-punish policies and reports time to
  KO and HP left. Used by the probe and by playtest-scenario runs.
- **Route baselines:** re-run the fight routes in build_log/baselines/routes (m02_r3, m04_r2, m05_r4/r5/r13/r40/r41,
  m06_r32/r33/r42/r43, m07_r32/r34) after P6; outcomes (KO globals, lethal/nonlethal carry) must not change.
- **Live proofs (one per packet, port from the brief):** screenshots of each tell kind; m01 Derek: parry then
  punish combo; lodge Dreamer risen with partial-health boss bar; a two-robe fight with maxAttackers 2; a lunge
  hitting a wall and staggering. Sonnet/Haiku drive, opus55 reviews.

## 7. Build packets and file ownership

| Packet | Owns (only these files) | After |
|---|---|---|
| P0 harness + golden | test-bridge/combat.js (new), test-bridge/index.js (one import), tools/combat-stats-dump.mjs, test/fixtures/combat_stats_golden.json, its test | - |
| P1 difficulty + readability | config/combat-config.js, npc-hostile.js, attack-telegraph.js, ui/boss-bar.js (new), ui/npc-health-bars.js, player-health.js (respawn keep) | P0 |
| P2 poise + parry | fight-styles.js, npc-combat.js, player-combat.js | P0 (parallel with P1) |
| P3 dodge | systems/player-dodge.js (new), combat-input.js, ui touch button file | P2 (reads npc-combat no-damage hook P2 adds) |
| P4 attack kinds + crowd | systems/npc-attack-kinds.js (new), projectile pool (new), npc-behavior.js hostile parse and tick, npc-area-attack.js alias only | P2 |
| P5 schema + validator | scripts/scenario-schema.json, scripts/validate_scenario.rb, validator test | P1-P4 (keys frozen) |
| P6 m01-m10 rebalance | the ten scenario.json.erb files, one agent per mission, plus golden regen | P5 |
| P7 eh_lodge finale | scenarios/eh_lodge/scenario.json.erb (Dreamer bossBar, poise, keepDamageOnRespawn, maxAttackers) | P5; coordinate with the lodge redress owner |
| P8 EH theme (TBC) | only after an owner yes | P4 |

P1 and P2 are parallel-safe (no shared files; P2 keeps its constants in fight-styles.js). P3 and P4 are parallel
after P2. P6's ten missions are parallel. Each packet: unit tests, golden unchanged (P0-P5), validator 0 errors,
one live proof, a short report, commit by explicit path (AGENT_RULES).

## 8. Owner questions (max three)

1. **Dodge and parry in m01-m10 for the playtest?** Recommend **yes, both on in all ten** (P6): they give the
   harder numbers a fair answer and teach a second verb; both are opt-in engine-wide, so other scenarios are
   untouched.
2. **Difficulty: scenario-set or player-chosen?** Recommend **scenario-set (`standard`) for the human playtest**,
   with a Story/Standard/Hard choice on the start screen later once playtest KO counts are in.
3. **Eldritch Hacker firearms and spells: who gets them?** Recommend **NPC firearms and spells, player spells
   and one flare pistol as found consumables, no player handgun**: fights stay short and readable, and the case
   (deduction, SE, OSINT) stays the main game. Build only after the lodge redress lands.
