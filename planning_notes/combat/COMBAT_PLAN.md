# Combat plan: fairer, harder, more readable fights (review before build)

Status: PLAN, revision 2 (3 Dec 2026). Nothing here is built. Owner brief (punch_knockback,
OWNER_ANSWERS_2026-12-03b): m01-m10 go to human playtest soon; combat is "on the easy side"; build on the
per-NPC settings that exist; a mix of engine updates and scenario settings; Eldritch Hacker may want firearms
and spells (TBC).

Rule for every engine item: **absent key = today's numbers and behaviour**. The only default-on changes are
the visual telegraph fixes in E2, listed as an accepted exception. m01-m10 change only through the rebalance
packet (P6), checked against the stats golden file and the behaviour baseline that P0 commits.

## 1. What exists

| Piece | Where | Per NPC / scenario |
|---|---|---|
| Punch combo jab 10 (400 ms), jab, cross 25 (1100 ms); 40 deg cone, 32 px reach | config/combat-config.js, fight-styles.js PUNCH_COMBO, player-combat.js | no |
| Block (Q held): front hits do 20%, no push | combat-config.js `block`, npc-combat.js applyAttackDamage | no |
| Run (Shift held): 1.5 x 150 = 225 px/s; Space jumps | utils/constants.js:39-40, core/player.js:327-347, 1184 | no |
| Fight styles brawler / guarded / slugger / cower | systems/fight-styles.js | `hostile.fightStyle` |
| Windup telegraph: "!" pulsing red/amber, fixed 60 px red circle | systems/attack-telegraph.js:13-17, 46-53 | windupMs via style |
| Area attack (ring tell, step out, ward global), reduced-motion variant | systems/npc-area-attack.js (l.22-26, 129) | `hostile.areaAttack` |
| HP, damage, cooldown, range, startHP (partial health), statsWhen | npc-behavior.js:748-775, npc-hostile.js:45-51 | per NPC |
| Punch knockback px, holdWhileConfirm, respawnCheckpoint | utils/knockback.js:162, schema top-level `combat` (closed object) | per scenario |
| Regen (+1 per 2 s after 10 s, cap 50%) | player-regen.js | `playerRegen` |
| NPC bars (60x6), damage numbers, KO screen, Restart resets hostiles | ui/npc-health-bars.js, npc-hostile.js resetHostilesForRespawn (l.135-153) | no |

Unauthored NPCs: punching any NPC with no hostile block makes it hostile (player-combat.js:41-49) at the
parse defaults: 10 damage, chase 145, flee 180, 100 HP (npc-behavior.js:750-753, combat-config.js `npc`).

## 2. Why it is easy and dull (evidence)

1. **Hostiles hit like pillows.** Authored m03-m09 hostiles are 2-5 damage with the 2000 ms default cooldown:
   about 2 HP/s against 100 HP plus regen. m08 has eight at 3, m09 Sorensen at 2. Only m01 (Derek and Kevin at
   30), m10 (5-14) and the defaults (m02 Ernesto and Hodan, and any punched bystander: 10 at 145) matter.
2. **Everyone is slower than you.** Walk 150, run 225. Authored chase speeds in m03-m09 are 60-110 (m08: six at
   70); even the default 145 is below a walk. Walking away always works, so nothing needs reading.
3. **Stun-lock.** A landed punch plays the NPC's hit animation, which ends its swing with no damage
   (player-combat.js:811-813, npc-combat.js:482-499), and knocks it about 62 px. When the windup ends the NPC
   swings only if the player is within plain attackRange 32 (npc-combat.js:270-278); during the windup it stands
   still (npc-behavior.js:3015-3020). One jab puts it at 50-56 px even with eh_lodge's 24 px knockback, the
   swing is called off, and its cooldown was already spent at windup start (npc-combat.js:211). Punch-spam
   therefore wins most brawls untouched. Less knockback alone does not fix this.
4. **The tell lies.** The circle is a fixed 60 px, but the windup-end check is 32 px between sprite centres;
   1.5 x range (48 px) applies only once the swing has started (npc-combat.js:324). Every attack shows the same
   "!", so a jab, a slugger's cross and a guarded boss read alike.
5. **One verb.** Mash punch; block exists but walking away is strictly better.
6. **No readable boss.** eh_lodge persona reports (missions/reviews/LODGE_PERSONA_*.md):
   - CAREFUL_2: "The Dreamer came down in a few punches at full HP after the robes. Easy, not dramatic."
   - HASTY_2: "Dreamer fight teaches nothing: no readable HP"; its 140 HP reset on the player's KO unannounced.
   - RECKLESS_1: "stand and trade 24 punches, a bit grim"; the ring is about 190 px.
   - CAREFUL_2: two robes chasing at once was the real fight.
7. Combat in m01-m10 is mostly the player's choice (staff turn hostile when struck or provoked). Goal:
   fighting is a **fair but costly** route, never the cheapest way past a social-engineering puzzle.

## 3. Movement policy

Walking (150) keeps the gap from anyone at 150 or less; running (225) escapes everyone. The rebalance keeps
every chaser at 145 or below, so walking still escapes all NPCs; bosses at 150 (only running or a door gains
distance) is owner question 3. Cowers flee at 120 or less, below a walk, so the player can always catch one:
m05, m06, m07 and m09 routes need those KOs (section 6). No engine speed floor or scaling.

## 4. Engine features (all data-driven)

**E1 Difficulty dial.** Top-level `combat.difficulty: "story" | "standard" | "hard"` and optional
`combat.npcScale: { damage, hp, cooldown }`. Applied in npc-hostile.js (createHostileState and
configuredHostileStats, after statsWhen, before startHP). Presets: story = damage x0.6, hp x0.8;
standard = x1; hard = damage x1.4, hp x1.2, cooldown x0.85. No speed scaling (speed is per NPC, section 3).
It is one scalar choice applied in the client; the server never scales numbers. Absent = standard.

**E2 Readable fights.**
- Telegraph circle drawn at `attackRange`, centred on the NPC sprite centre, which is what the windup-end check
  measures (not the feet/body centre npc-behavior.js uses to approach, l.3038-3054). When the swing starts the
  circle steps out to 1.5 x range for the animation (what npc-combat.js:324 checks).
- Heavy attacks (slugger, guarded) get a different shape, not a colour: a double "!!" and a thicker ring. The
  red/amber pulse stays. Under prefers-reduced-motion it follows npc-area-attack's pattern (steps, no pulse).
- Boss bar: `hostile.bossBar: true` or a title string. A top-of-screen bar in the pixel-art UI style (pixel
  font, hard edges, no gradients): name set with textContent, HP fill, and a dim segment for the HP above
  startHP, so a weakened monster reads at once. Shown only while the NPC is hostile and visible.
- `hostile.keepDamageOnRespawn: true`: Restart keeps that NPC's lost HP (resetHostilesForRespawn skips its HP
  reset) and the KO screen (ui/game-over-screen.js) adds "It is still hurt." Absent: today's full reset.
- Accepted exception: the circle size, centre and heavy shape change in every mission. Visual only; tests pin
  that the drawn radius equals the checked range at both stages.

**E3 Poise and committed swings.**
- `hostile.poise: N`: the first N hits since its last swing do damage but no knockback and no hit animation,
  so its swing carries on. Hit N+1 staggers it: `staggerMs` (default 600) open, pushed, attack cancelled.
  Absent = 0 = today.
- `combat.committedSwing: true` (scenario): the windup-end check uses attackRange x 1.5, as the landing does,
  and once the swing animation starts a player hit cannot cancel it. Absent = today.
- Together they end punch-spam. P0's fightProbe must show a punch-spam player taking damage from a poise-1
  brawler under committedSwing, and none from a poise-0 brawler without it (today).

**E4 Player defence verbs.**
- Parry: `combat.parry: true`. Pressing block from 300 ms before to 100 ms after the telegraph ends (the swing
  start, in scene time, not animationcomplete, which varies by sprite) makes the hit do 0 and staggers the
  attacker through its poise. Story difficulty widens it to 450 ms.
- Dodge: `combat.dodge: true`. Its own key, R (P3 confirms it is free; fallback C), not Shift (run) or Space
  (jump): a 64 px dash in the move direction, 250 ms of no damage, 900 ms cooldown, through NPCs but not
  walls, clamped by knockbackSafeRect. On touch, a Dodge button beside Block and Punch (ui/hud.js:218-246)
  dashes away from the nearest hostile. The no-damage gate sits in playerHealth.damage, so it covers punches
  and the area wave (npc-area-attack.js:202) alike. Nothing needs a dodge to be solvable.
- A one-time tutorial prompt per verb, on the first hostile windup in a scenario that enables it ("Block just
  as the ! ends to parry", "R to dodge"), through the existing tutorial-prompt pattern.

**E5 Lunge.** `hostile.attacks: [{ kind: "lunge", range: 3, windUpMs: 900, damage, cooldownMs }]`. It aims a
line for windUpMs (stock frames only: idle facing plus the line tell; custom animations are on hold), dashes up
to `range` tiles clamped to the room by knockbackSafeRect, and staggers itself for 800 ms if it hits a wall or
misses: the punish window. `punch` stays implicit; `areaAttack` keeps working unchanged. Projectiles are P8.

**E6 Crowd pacing.** `combat.maxAttackers: N`: only N hostiles may wind up at once; the rest hold at
attackRange + 32. Tokens release on KO, leash return, calm and reload. A holding NPC must not stand in a door
gap (check m10's tunnels and the lodge stairs): a hold spot in a doorway moves into the room. Absent =
unlimited (today).

**Sync.** Poise, stagger, tokens, parry and dodge timers stay in the client and are never saved or synced.
Saved state is unchanged (HP, hostile, KO); keepDamageOnRespawn's HP already round-trips.

Out of scope: projectiles, picked-up weapons, stamina, NPC healing.

## 5. Eldritch Hacker extension (TBC, not committed)

On the same `attacks` list and the consumables system, built only after an owner yes and the lodge redress:
- NPC firearms: `{ kind: "projectile", style: "pistol", damage: 15, windUpMs: 900, cooldownMs: 4000, ammo: 6 }`,
  a laser-line tell, a reload pause after the clip (punish window). No guns in m01-m10.
- NPC spells: the Dreamer's ring already is one; add a slow "bolt" projectile, `summon` (reveals
  initiallyHidden NPCs through a mapping below an HP fraction) and a ward that a parry breaks.
- Player gear as found consumables (systems/consumables.js with a `combatAbility` block): a banishing sign
  (area stagger, once), the existing ward global, a flare pistol (1-3 shots, stagger, low damage).
- Theme rule: a gun or spell ends a fight, never a case.

## 6. m01-m10 rebalance (P6, modest, for the human playtest)

All ten: `combat.punchKnockbackPx: 24`, `combat.committedSwing: true`, `combat.parry: true`,
`combat.difficulty: "standard"`, `combat.maxAttackers: 2`; `combat.dodge` per owner question 1. Every
non-cower NPC in the table that fights gets `poise: 1` (bosses 2). NPCs with no hostile block keep the
defaults unless owner question 3 says cower. Every cower sets `fleeSpeed` 120 or less (m01 already uses 120).
P6 checks each NPC's story role in its ink before changing it.

| Mission | NPCs today (id: damage at chase) | Change |
|---|---|---|
| m01 | derek_lawson guarded 30, 150 HP; kevin_park slugger 30; sarah_martinez 10 at 100; fatima_begum, graham_whitfield, maya_chen cower 5 (flee 120) | Derek poise 2, bossBar; Kevin poise 1; Sarah poise 1, 120. Damage kept |
| m02 | ernesto_bautista, hodan_warsame (leash only: defaults 10 at 145) | poise 1 only |
| m03 | terry_mott 4 at 100 | slugger, 7 at 125, poise 1 |
| m04 | voltage 8 at 145; operative_cipher 4 at 110, operative_relay 5 at 100, operative_static 4 at 130; security_guard 4 at 100 | Voltage guarded, 10 at 145, poise 2, bossBar; operatives 6 at 125, poise 1; guard 6, poise 1 |
| m05 | david_torres 3, 60 HP, at 75 | cower, 4, fleeSpeed 110 (KO opens post_ko_choice via npc_ko:david_torres; torres_ko) |
| m06 | satoshi_minder (Kemal Aydin) 3 at 75 | cower, 4, fleeSpeed 110 (npc_ko:satoshi_minder mapping, erb l.1661) |
| m07 | ray_hollis 4 at 100; james_mercer 3 at 70; thomas_park 4 at 80 | Hollis 7 at 130, poise 1, a lunge; Mercer cower, fleeSpeed 110 (npc_ko:james_mercer, erb l.1280-1294); Park 6 at 120, poise 1 |
| m08 | agent_vector, agent_phantom, agent_nightshade, nightshade_confrontation 4 at 90-100; background_analyst, julian_sallow, agnieszka_duda, background_agent 3 at 70-80; director_netherton 3 at 75; receptionist_ai; agent_0x99_person | Nightshade (both ids) guarded 10, poise 2, bossBar; Vector, Phantom 7 at 130, poise 1; the four staff cower, fleeSpeed 110. Unchanged: Netherton (endings key on netherton_hostile and netherton_ko), ATHENA (aggro 1), Agent HaX |
| m09 | noor_haddad 3 at 70; old_coyote 4 at 90; archive_guard (Lyle Dillard) 5 at 85; jesse_tran 4 at 90; sorensen 2 at 60 | Dillard slugger 10 at 130, poise 1; Noor, Coyote, Tran 6 at 120, poise 1; Sorensen cower, fleeSpeed 100 (npc_ko:sorensen mappings, erb l.289-295) |
| m10 | 34 authored hostile blocks, about 47 once rendered (raid_copy makes quintero_so/_ws/_pr/_hall, erb l.3144-3865); voltage_power guarded 14; static_power slugger 12; lock_guard (Sione) slugger 14, 140 HP; guards 8-12 | Voltage poise 2, bossBar; Anchor's six fighting ids (quintero_so, _ws, _pr, _hall, _lock, _core; one shared quintero_ko) poise 2 and the same bossBar title; Static a lunge; guards poise 1; damage kept |

Cower KOs must stay reachable: live-prove each cower KO'd both cornered and in the open, and re-run their
routes (m05 r4, r5, r13, r40, r41; m06 r32, r33; m07 r32) for unchanged outcomes and KO globals.

Targets, counted in hits not seconds (cooldowns run on Date.now, windups on scene time: npc-combat.js:151 vs
:220): a punch-spam player takes at least 3 hits from a poise-1 brawler before KO'ing it; a block-and-punish
player beats any single non-boss taking 2 hits or fewer; a stand-still player is KO'd by a boss in 4-10 hits.
If the playtest says a mission is too hard, set it to `"story"`.

**Reaching testers.** Scenario data is generated when a game is created (app/models/break_escape/game.rb:53,
before_create generate_scenario_data), so P6 reaches only new games. Playtesters start fresh games after P6
lands, and the playtest brief says so.

## 7. Tests, harness, proofs

- **P0 stats golden.** tools/combat-stats-dump.mjs renders each scenario through the validator's ERB rendering
  and resolves every NPC (hostile block or not) with the engine's own code: P0 extracts the parse at
  npc-behavior.js:748-775 into a pure exported `parseHostileConfig` (behaviour-neutral, tested) and imports it
  with npc-hostile.js's stat resolvers. Output: test/fixtures/combat_stats_golden.json; a test fails on any
  change. P6 regenerates it on purpose, and its diff is the rebalance review.
- **P0 behaviour baseline.** A fixed arena scenario (test/fixtures/combat_arena: one brawler, one guarded,
  one slugger, one cower) and `fightProbe(npcId, policy)` with stand-still, punch-spam and block-punish
  policies, reporting hits taken, hits landed and swings cancelled. Committed before P1; re-run after each of
  P1-P4 with no opt-ins set: counts unchanged.
- **Unit (bin/test-js):** difficulty presets and order; poise and stagger; committedSwing ranges; parry window
  edges and story width; the dodge no-damage gate in playerHealth.damage (punch and area wave); telegraph
  radius equals checked range at both stages; lunge clamp and wall stagger; token release on KO, leash, calm
  and reload; no hold spot in a door gap; boss bar title by textContent; keepDamageOnRespawn through
  resetHostilesForRespawn. New imports go into the copy lists of every test that copies a slice of
  public/break_escape/js into a temp dir.
- **Existing tests kept green:** fight-styles, npc-area-attack, knockback-room-clamp, punch-knockback-setting,
  punch-cone, player-regen, player-health-persistence, combat-input, npc-health-bar-*, npc-respawn-reset
  (pins resetHostilesForRespawn), npc-hostility-persistence, npc-hostile-stats-when,
  deduction-fight-gate-combat, respawn-checkpoint, validator-area-attack.
- **Validator:** P0.5 adds every key to the schema with ranges (poise 0-3, staggerMs 300-1500, lunge range
  1-4 tiles, windUpMs at least the walk-out time, maxAttackers 1-4, npcScale 0.5-2) and checks in
  scripts/validate_scenario.rb, with a validator test. m01-m10 and eh_lodge stay at 0 errors.
- **Harness:** test-bridge/combat.js adds `__test.combat`: punch, block, parry, dodge, hp(npcId), bossBar(),
  fightProbe.
- **Combat scripts re-run after P2 and P6:** tools/playtest/m07-punch-pair.mjs, m10-hold-proof.mjs,
  m01-ol-attack.mjs and tools/video/takes/m07/t26_park_fight.mjs. Route baselines (which do not exercise the
  fight itself) re-run for unchanged KO globals and lethal/nonlethal carry.
- **Live proofs, on the port in the brief:** fightProbe on every NPC that P6 changes; screenshots of normal and
  heavy tells and of reduced motion; m01 Derek parried then punished; the lodge Dreamer's boss bar with partial
  health; two robes with maxAttackers 2; a lunge hitting a wall; each cower KO'd cornered and in the open.
  Sonnet/Haiku drive, opus55 reviews.

## 8. Build packets and file ownership

| Packet | Owns (only these files) | After |
|---|---|---|
| P0 harness and baselines | test-bridge/combat.js (new), test-bridge/index.js (one import), npc-behavior.js (extract parseHostileConfig only), tools/combat-stats-dump.mjs, test/fixtures/combat_stats_golden.json, test/fixtures/combat_arena, their tests | - |
| P0.5 schema and validator, keys frozen | scripts/scenario-schema.json, scripts/validate_scenario.rb, validator test | P0 |
| P1 difficulty and readability | config/combat-config.js, npc-hostile.js, attack-telegraph.js, ui/boss-bar.js (new), ui/npc-health-bars.js, ui/game-over-screen.js | P0.5 |
| P2 poise, committed swing, parry | fight-styles.js, npc-combat.js, player-combat.js | P0.5 (parallel with P1) |
| P3 dodge and tutorial prompts | systems/player-dodge.js (new), core/player.js (key), ui/hud.js (button), systems/player-health.js (no-damage gate), combat-input.js | P2 |
| P4 lunge and crowd pacing | systems/npc-attack-kinds.js (new), npc-behavior.js hostile tick | P2 (parallel with P3) |
| P6 m01-m10 rebalance | the ten scenario.json.erb files (one agent per mission), golden regen | P1-P4 |
| P7 eh_lodge finale | scenarios/eh_lodge/scenario.json.erb: Dreamer bossBar, poise, keepDamageOnRespawn, maxAttackers | P1-P4; after the lodge redress and the cult-penalty fed Dreamer (400 HP) land |
| P8 EH theme (TBC) | projectile pool and kinds, consumable abilities | owner yes, after P4 |

P1 and P2 share no files (P2 keeps its constants in fight-styles.js). P3 and P4 share no files. P6's ten
missions are parallel. Each packet: unit tests, golden and baseline unchanged (P0-P4), validator 0 errors,
one live proof, a short report, commit by explicit path.

## 9. Owner questions

1. **Parry and dodge in m01-m10 for the playtest?** Parry adds no key (it is timed block). Dodge adds the R
   key, a phone button and a second tutorial prompt. Recommend **parry now, dodge after the playtest**, unless
   the first testers find the harder numbers unfair; dodge is built (P3) either way and switched on per
   scenario.
2. **Difficulty: scenario-set or player-chosen?** Recommend **scenario-set `standard` for the playtest**, plus
   a **Story toggle in display settings** as an accessibility option for a stuck non-gamer (one scalar,
   client only), and a start-screen choice later once KO counts are in.
3. **Who can catch a walking player?** (a) Punched bystanders with no hostile block: keep 10 damage at 145,
   or become cowers? (b) Bosses: chase at 150, so only running or a door escapes them? Recommend **(a) keep 10
   at 145** (striking a colleague should hurt) and **(b) yes, bosses at 150**, everyone else 145 or below.
