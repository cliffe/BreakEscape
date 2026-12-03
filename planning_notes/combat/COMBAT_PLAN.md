# Combat plan: fairer, harder, more readable fights (review before build)

Status: PLAN, revision 3 (3 Dec 2026). Nothing here is built. Owner brief (punch_knockback,
OWNER_ANSWERS_2026-12-03b): m01-m10 go to human playtest soon; combat is "on the easy side"; build on the
per-NPC settings that exist; a mix of engine updates and scenario settings; Eldritch Hacker may want firearms
and spells (TBC).

Rule for every engine item: **absent key = today's numbers and behaviour**. The one default-on change is the
telegraph's look (section 4, E2), named for the owner in section 9. m01-m10 change only through the
rebalance packet (P6), checked against the stats golden file and the behaviour baseline that P0 commits.
Base: build/deduction, which already has `hostile.startHP` (e37518fdf); P0 builds on it.

## 1. What exists

| Piece | Where | Per NPC / scenario |
|---|---|---|
| Punch combo jab 10 (400 ms), jab, cross 25 (1100 ms); 40 deg cone, 32 px reach | config/combat-config.js, fight-styles.js PUNCH_COMBO, player-combat.js | no |
| Block (Q held): front hits do 20%, no push | combat-config.js `block`, npc-combat.js applyAttackDamage | no |
| Run (Shift held, keyboard only): 1.5 x 150 = 225 px/s; tap/click moves at 150; Space jumps | utils/constants.js:39-40, core/player.js:327-347, 1184, 1440 | no |
| Fight styles brawler / guarded / slugger / cower | systems/fight-styles.js | `hostile.fightStyle` |
| armouredWindup (guarded): hits while winding up or swinging do damage, no push, no hit animation | fight-styles.js:39, npc-combat.js:97-101, player-combat.js:792, 811, 837 | via style |
| Windup telegraph: "!" pulsing red/amber, fixed 60 px circle with a 1.1 scale pulse | systems/attack-telegraph.js:13-17, 46-66 | windupMs via style |
| Area attack (ring tell, step out, ward global), reduced-motion variant | systems/npc-area-attack.js (l.22-26, 129, hitPlayer 198-206) | `hostile.areaAttack` |
| HP, damage, cooldown, range, startHP (partial health), statsWhen | npc-behavior.js:748-775, npc-hostile.js:45-51 | per NPC |
| Punch knockback px, holdWhileConfirm, respawnCheckpoint | utils/knockback.js:162, schema top-level `combat` (closed) | per scenario |
| Regen (+1 per 2 s after 10 s, cap 50%) | player-regen.js | `playerRegen` |
| NPC bars (60x6), damage numbers, KO screen, Restart resets hostiles | ui/npc-health-bars.js, npc-hostile.js resetHostilesForRespawn (l.135-153) | no |

Unauthored NPCs: punching any NPC with no hostile block makes it hostile (player-combat.js:41-49) at the
parse defaults: 10 damage, chase 145, flee 180, 100 HP (npc-behavior.js:750-753, combat-config.js `npc`).

## 2. Why it is easy and dull (evidence)

1. **Hostiles hit like pillows.** Authored m03-m09 fighters are 2-5 damage with the 2000 ms default cooldown:
   about 2 HP/s against 100 HP plus regen. m08 has nine blocks at 3, m09 Sorensen at 2. Only m01 (Derek and
   Kevin at 30), m10 (5-14) and the defaults (leash-only staff, punched bystanders: 10 at 145) matter.
2. **Everyone is slower than you.** Walk 150, run 225. Authored chase speeds in m03-m09 are 60-110 (m08: six
   at 70); even the default 145 is below a walk. Walking away always works, so nothing needs reading.
3. **Stun-lock.** A landed punch plays the NPC's hit animation, which ends its swing with no damage
   (player-combat.js:811-813, npc-combat.js:482-499), and pushes it about 62 px. At windup end the NPC swings
   only if the player is within plain attackRange 32 (npc-combat.js:270-278); during the windup it stands
   still (npc-behavior.js:3015-3020). One jab puts it at 50-56 px even with eh_lodge's 24 px knockback, the
   swing is called off, and its cooldown was already spent at windup start (npc-combat.js:211). Punch-spam
   wins most brawls untouched; less knockback alone does not fix it.
4. **The tell lies.** The circle is a fixed 60 px, but the windup-end check is 32 px between sprite centres;
   1.5 x range (48 px) applies only once the swing has started (npc-combat.js:324). Every attack shows the same
   "!", so a jab, a slugger's cross and a guarded boss read alike.
5. **One verb.** Mash punch; block exists but walking away is strictly better.
6. **No readable boss.** eh_lodge persona reports (missions/reviews/LODGE_PERSONA_*.md):
   CAREFUL_2 "The Dreamer came down in a few punches at full HP after the robes. Easy, not dramatic.";
   HASTY_2 "Dreamer fight teaches nothing: no readable HP", its 140 HP reset on the player's KO unannounced;
   RECKLESS_1 "stand and trade 24 punches, a bit grim", the ring about 190 px; CAREFUL_2 two robes chasing
   at once was the real fight.
7. Combat in m01-m10 is mostly the player's choice (staff turn hostile when struck or provoked). Goal:
   fighting is a **fair but costly** route, never the cheapest way past a social-engineering puzzle.

## 3. Movement policy

Phones cannot run (Shift only), and tap movement is 150 plus path overhead. So for the playtest **every chaser,
bosses included, stays at 145 or below**: walking always keeps or gains distance, on any device. Cowers flee
at 120 or less, so the player can always catch one (m05, m06, m07 and m09 need those KOs, section 6). No
engine speed floor or scaling. Faster bosses wait for a touch run (out of scope here).

## 4. Engine features (all data-driven)

**E1 Difficulty dial.** Top-level `combat.difficulty: "story" | "standard" | "hard"` and optional
`combat.npcScale: { damage, hp, cooldown }`, applied in npc-hostile.js (createHostileState and
configuredHostileStats, after statsWhen, before startHP). Presets in combat-config.js `difficulty`:
story = damage x0.6, hp x0.8, parryWindowMs 450; standard = x1, 300; hard = damage x1.4, hp x1.2,
cooldown x0.85, 300. No speed scaling. A **Story toggle** in display settings (ui/display-settings.js,
localStorage, this browser only) forces story whatever the scenario says: an accessibility option for a stuck
player. The client applies one scalar choice; the server never scales numbers. Absent = standard.

**E2 Readable fights.**
- Telegraph circle radius is whatever the next check uses, centred on the NPC sprite centre (what npc-combat.js
  measures, not the feet/body centre npc-behavior.js uses to approach, l.3038-3054): attackRange during the
  windup, 1.5 x attackRange once the swing starts, and 1.5 x from the windup start under committedSwing (E3).
  The caller passes it: `attackTelegraph.show(npcId, sprite, windup, { radius, heavy })`; without the option
  it falls back to attackRange. The 1.1 scale pulse goes (it drew the zone bigger than it is); the alpha pulse
  stays.
- Heavy attacks (slugger, guarded) get a shape cue, not a colour: "!!" and a thicker ring; red/amber stays.
  Under prefers-reduced-motion: npc-area-attack's pattern (steps, no pulse).
- Boss bar: `hostile.bossBar: true` or a title string. A member of the top lane in ui/hud-lanes.js (so it never
  meets the doom bar or toasts), drawn in the pixel style (pixel-text.js font, square corners, no gradient),
  name set with textContent, HP fill, and a dim segment for HP above startHP. Shown while the NPC is hostile and
  visible. Proven at 360 px wide with the doom bar up (hud-lanes-phone-* tests and a screenshot).
- `hostile.keepDamageOnRespawn: true`: Restart keeps that NPC's lost HP (resetHostilesForRespawn skips its HP
  reset) and the KO screen (ui/game-over-screen.js) adds "It is still hurt." Absent: today's full reset.

**E3 Poise and committed swings.** Order of rules, highest first:
1. **While attacking** (npcCombat.npcAttacking: windup and swing), an NPC with armouredWindup, or any NPC in a
   scenario with `combat.committedSwing: true`, takes the hit's damage with no push, no hit animation and no
   cancel. Poise is neither spent nor checked.
2. **Outside an attack**, `hostile.poise: N` absorbs the first N hits counted since its last windup started
   (reset to N at each windup start): damage, no push, no hit animation. Hit N+1 staggers it: pushed, hit
   animation, no new windup for `staggerMs` (default 600). Absent poise = 0 = today (push and hit animation,
   no stagger timer).
3. `combat.committedSwing` also makes the windup-end check attackRange x 1.5, like the landing, and **refunds the
   cooldown** when a windup or swing is called off (out of range, wall, parry, UI pause): npcAttackTimers goes
   back to its value before the windup, so a cancelled swing costs no cooldown.

Worked timeline, brawler under committedSwing with poise 1 (windup 500, swing animation about 500, cooldown
2000), the player mashing F (jab 0, jab 400, cross 800, jab 1900):

| t (ms) | NPC | Player hit |
|---|---|---|
| 0 | in reach, windup starts, poise reset to 1 | jab: attacking, rule 1: 10 damage, no push |
| 400 | still winding up | jab: rule 1: 10 |
| 500 | windup ends; player at about 32 px, within 48: swing starts | |
| 800 | swinging | cross: rule 1: 25 |
| about 1000 | **swing lands: player takes attackDamage** | |
| 1900 | cooling down, not attacking | jab: rule 2, poise 1 to 0: 10, no push |
| 2000 | windup 2, poise reset to 1 | |
| about 3000 | **swing 2 lands** before the next cross can finish 100 HP | |

So a punch-spammer takes a hit on every swing opportunity. Today (no opt-ins) the 0 ms jab pushes it to 50-56
px and the 500 ms check fails: no hits. P0's fightProbe asserts both.

**E4 Player defence verbs.**
- Parry: `combat.parry: true`. Pressing block from parryWindowMs before to 100 ms after the telegraph ends
  (the swing start, in scene time, not animationcomplete, which varies by sprite) makes the hit do 0 and
  staggers the attacker for staggerMs whatever its armour or poise. Window from E1's preset (fallback 300).
- Dodge: `combat.dodge: true`. Key R (C as an alternative binding); Shift is run and Space is jump. A 64 px dash
  in the move direction; standing still, away from the nearest hostile within 160 px, else the facing
  direction. Works while Q is held and drops the guard. 250 ms of no damage, 900 ms cooldown, through NPCs but
  not walls: the path is clamped by knockbackSafeRect and checked with feetClear (interaction-walls.js), so it
  never ends behind a back wall or in a door frame. On touch, a Dodge button beside Block and Punch
  (ui/hud.js:218-246) dashes away from the nearest hostile.
- The no-damage gate is the first thing in damagePlayer (systems/player-health.js:79), before the HP change
  and before closeMinigameOnDamage: a dodged hit returns false. Both callers check it and skip the grunt, hit
  animation, damage number, knockback and shake: npc-combat.js applyAttackDamage (blocked path l.346-352 and
  hit path l.355-388) and npc-area-attack.js hitPlayer (l.202-206). Nothing needs a dodge to be solvable.
- A one-time tutorial prompt per enabled verb on the first hostile windup ("Block just as the ! ends to
  parry", "R to dodge"), through the existing tutorial-prompt pattern.

**E5 Lunge.** `hostile.attacks: [{ kind: "lunge", range: 3, windUpMs: 900, damage, cooldownMs }]`. It aims a
line for windUpMs (stock frames: idle facing plus the line tell; custom animations are on hold), dashes up to
`range` tiles clamped by knockbackSafeRect and feetClear, and staggers itself for 800 ms on a wall or a miss:
the punish window. windUpMs is at least 800 (a 32 px sidestep at 150 px/s is 213 ms, plus the 500 ms reaction
allowance npc-area-attack uses). `punch` stays implicit; `areaAttack` is unchanged. Projectiles are P8.

**E6 Crowd pacing.** `combat.maxAttackers: N`: a punch or lunge windup needs a token; at most N are out. Others
hold at attackRange + 32, never in a door gap (checked against door gaps; m10's tunnels and the lodge stairs
proved live). Tokens release on landing, cancel, KO, leash return, calm and reload. Area attacks take no token
(they have their own long tell and cooldown). Absent = unlimited (today).

**Sync.** Poise, stagger, tokens, parry and dodge timers stay in the client, never saved or synced. Saved state
is unchanged (HP, hostile, KO); keepDamageOnRespawn's HP already round-trips.

Out of scope: projectiles, touch run, picked-up weapons, stamina, NPC healing.

## 5. Eldritch Hacker extension (TBC, not committed)

On the same `attacks` list and the consumables system, only after an owner yes and the lodge redress:
- NPC firearms: `{ kind: "projectile", style: "pistol", damage: 15, windUpMs: 900, cooldownMs: 4000, ammo: 6 }`,
  a laser-line tell, a reload pause after the clip (punish window). No guns in m01-m10.
- NPC spells: the Dreamer's ring already is one; add a slow "bolt" projectile, `summon` (reveals
  initiallyHidden NPCs through a mapping below an HP fraction) and a ward that a parry breaks.
- Player gear as found consumables (systems/consumables.js with a `combatAbility` block): a banishing sign
  (area stagger, once), the existing ward global, a flare pistol (1-3 shots, stagger, low damage).
- Theme rule: a gun or spell ends a fight, never a case.

## 6. m01-m10 rebalance (P6, modest, for the human playtest)

All ten: `combat.punchKnockbackPx: 24`, `combat.committedSwing: true`, `combat.parry: true`,
`combat.difficulty: "standard"`, `combat.maxAttackers: 2`; `combat.dodge` per owner question 1. Every chase
speed stays at 145 or below. Every cower sets fleeSpeed 120 or less; the validator warns on a cower with
fleeSpeed missing or 150 or more. **Staff** below means: leash-only or numbers-only blocks for people at work;
they get `poise: 1` and otherwise keep what they have (defaults 10 at 145 when unset). NPCs with no hostile
block keep the engine defaults (owner question 3). P6 checks each NPC's story role in its ink first.

| Mission | Every hostile block today (id: damage at chase) | Change |
|---|---|---|
| m01 | derek_lawson guarded 30, 150 HP, at 145; kevin_park slugger 30 at 145; sarah_martinez 10 at 100; fatima_begum, graham_whitfield, maya_chen cower 5 (flee 120) | Derek poise 2, bossBar; Kevin, Sarah poise 1; Sarah 120. Cowers unchanged |
| m02 | ernesto_bautista, hodan_warsame (staff) | poise 1 |
| m03 | zainab_hussain, yusuf_demir (staff); terry_mott 4 at 100 | staff poise 1; Terry slugger, 7 at 125, poise 1 |
| m04 | voltage 8 at 145; operative_cipher 4 at 110, operative_relay 5 at 100, operative_static 4 at 130; security_guard 4 at 100; ibrahim_diallo, joanne_pell 4 at 100 (staff) | Voltage guarded, 10, poise 2, bossBar; operatives 6 at 125, poise 1; guard 6, poise 1; staff poise 1 |
| m05 | thandiwe_moyo, niamh_doherty, bernadette_lyons (staff); david_torres 3, 60 HP, at 75 | staff poise 1; Torres cower, 4, flee 110 (KO opens post_ko_choice via npc_ko:david_torres; torres_ko) |
| m06 | trader_npc (Dani Okonkwo), lerato_dlamini, tomasz_wisniewski (staff); satoshi_minder (Kemal Aydin) 3 at 75 | staff poise 1; Kemal cower, 4, flee 110 (npc_ko:satoshi_minder, erb l.1661) |
| m07 | adaeze_okafor, gwen_pritchard (staff, chaseRange 200); ray_hollis 4 at 100; james_mercer 3 at 70; thomas_park 4 at 80 | staff poise 1; Hollis 7 at 130, poise 1, a lunge; Mercer cower, flee 110 (npc_ko:james_mercer, erb l.1280-1294); Park 6 at 120, poise 1 |
| m08 | agent_vector 3 at 70; agent_phantom 4 at 90; agent_nightshade, nightshade_confrontation 4 at 100; background_analyst, julian_sallow, agnieszka_duda 3 at 70; background_agent 3 at 80; director_netherton 3 at 75; receptionist_ai, agent_0x99_person 3 at 70, aggro 1 | Nightshade (both ids) guarded 10, poise 2, bossBar; Vector, Phantom 7 at 130, poise 1; the four staff cower, flee 110. Unchanged: Netherton (endings key on netherton_hostile and netherton_ko), ATHENA, Agent HaX |
| m09 | noor_haddad 3 at 70; old_coyote 4 at 90; archive_guard (Lyle Dillard) 5 at 85; jesse_tran 4 at 90; sorensen 2 at 60 | Dillard slugger 10 at 130, poise 1; Noor, Coyote, Tran 6 at 120, poise 1; Sorensen cower, flee 100 (npc_ko:sorensen, erb l.289-295) |
| m10 | 34 authored, about 47 rendered blocks, in groups below | see next table |

m10 groups (ids as authored; `<%= %>` ids are erb loops; raid_copy makes quintero_so/_ws/_pr/_hall, l.3144-3865):

| Group | Ids | Change |
|---|---|---|
| Bosses | voltage_power guarded 14 at 140; quintero_so, _ws, _pr, _hall, quintero_lock, quintero_core 8 at 120 | poise 2, bossBar "Anchor" on all six; each copy is a separate encounter and its bar starts full (one shared quintero_ko ends them all). Voltage 140 kept |
| Heavies | static_power slugger 12 at 135; lock_guard (Sione) slugger 14, 140 HP, at 125 | poise 1; Static gains a lunge |
| Agents and guards | arakawa_gate, arakawa_blast, minder_blast, minder_post, minder_lock, vector_post, vector_so, phantom_post, tunnel_guard, tunnel_guard_kettle, duty_guard, duty_guard_b, workshop_guard, monitor_guard, farah_guard, the gid and rid guard loops, mercer, victoria_gallery, victoria_threat, vos, wendell, wendell_far | poise 1; numbers kept |
| Cowers | the iid loop (Imran), gary_consultant, gary_tech, asante | flee 110 (today 110) |
| Staff | darren_price, sofia_marchetti (chaseRange 32) | poise 1 |

Cower KOs must stay reachable: live-prove each cower KO'd cornered and in the open, and re-run their routes
(m05 r4, r5, r13, r40, r41; m06 r32, r33; m07 r32) for unchanged outcomes and KO globals.

**Targets** (ratios, measured by fightProbe): a punch-spam player is hit on at least half of the NPC's swing
opportunities (a swing opportunity is a windup started with the player within 48 px); a block-and-punish
player takes full damage on at most a quarter of them; a stand-still player is KO'd by a boss in 4-10 landed
hits. fightProbe runs at full rate (focused tab, no CPU throttle; cooldowns use Date.now, windups scene time,
npc-combat.js:152 vs :220), records fps, fails below 50 fps, and asserts ranges, not exact counts.

**Reaching testers.** Scenario data is generated when a game is created (app/models/break_escape/game.rb:53,
before_create generate_scenario_data), so P6 reaches only new games: playtesters start fresh games after P6.

## 7. Tests, harness, proofs

- **P0 stats golden.** tools/combat-stats-dump.mjs renders each scenario through the validator's ERB rendering
  and resolves every NPC (hostile block or not) with the engine's code: P0 extracts the parse at
  npc-behavior.js:748-775 into a pure exported `parseHostileConfig` (behaviour-neutral, tested) and imports it
  with npc-hostile.js's stat resolvers. test/fixtures/combat_stats_golden.json; a test fails on any change.
  P6 regenerates it on purpose, and its diff is the rebalance review.
- **P0 behaviour baseline.** test/fixtures/combat_arena (one brawler, one guarded, one slugger, one cower) and
  `fightProbe(npcId, policy)` (stand-still, punch-spam, block-punish) reporting swing opportunities, hits
  taken, hits landed, swings cancelled. Committed before P1; re-run after each of P1-P4 with no opt-ins:
  within the recorded ranges.
- **Unit (bin/test-js):** difficulty presets and order; Story toggle override; armour beats poise while
  attacking; poise reset at windup start and stagger on hit N+1; committedSwing: in-swing hit does damage
  without push or animation, windup-end check at 1.5x, cooldown refunded on each cancel path; the timeline
  above as a scripted test; parry window edges and story width; dodge: damage() returns false inside the
  window and both callers (npc-combat.js, npc-area-attack.js) skip their feedback; dodge direction standing
  still and with Q held; dash clamp never behind a back wall; telegraph radius equals the checked range at each
  stage; lunge windUpMs floor, clamp and wall stagger; token release on every path, area attacks tokenless, no
  hold spot in a door gap; boss bar title by textContent and its lane at 360 px; keepDamageOnRespawn through
  resetHostilesForRespawn; validator cower fleeSpeed warning. New imports go into the copy lists of every test
  that copies a slice of public/break_escape/js into a temp dir.
- **Existing tests kept green:** fight-styles, npc-area-attack, knockback-room-clamp, punch-knockback-setting,
  punch-cone, player-regen, player-health-persistence, combat-input, npc-health-bar-*, npc-respawn-reset,
  npc-hostility-persistence, npc-hostile-stats-when, deduction-fight-gate-combat, respawn-checkpoint,
  validator-area-attack, validator-schema-known-keys, compact-hud-rule, hud-lanes-*, pixel-text.
- **Schema known-keys rule.** validator-schema-known-keys.test.mjs fails on a declared key nothing reads, and on
  a NO_READER entry that has a reader. P0.5 declares every new key and adds each to NO_READER; each packet
  removes its own keys from NO_READER in the commit that adds their reader. P6 starts only when NO_READER has
  none of them left.
- **Validator:** P0.5 adds ranges (poise 0-3, staggerMs 300-1500, lunge range 1-4 tiles and windUpMs 800-3000,
  maxAttackers 1-4, npcScale 0.5-2) and checks in scripts/validate_scenario.rb, with a validator test.
  m01-m10 and eh_lodge stay at 0 errors.
- **Harness:** test-bridge/combat.js adds `__test.combat`: punch, block, parry, dodge, hp(npcId), bossBar(),
  fightProbe.
- **Combat scripts re-run after P2 and P6:** tools/playtest/m07-punch-pair.mjs, m10-hold-proof.mjs,
  m01-ol-attack.mjs and tools/video/takes/m07/t26_park_fight.mjs. Route baselines re-run for unchanged KO
  globals and lethal/nonlethal carry.
- **Live proofs, on the port in the brief:** fightProbe on every NPC P6 changes; normal, heavy and
  reduced-motion tells; m01 Derek parried then punished; the lodge Dreamer's boss bar with partial health and
  the doom bar at phone width; two robes with maxAttackers 2; a lunge into a wall; each cower KO'd cornered and
  in the open. Sonnet/Haiku drive, opus55 reviews.

## 8. Build packets and file ownership

| Packet | Owns (only these files) | After |
|---|---|---|
| P0 harness and baselines | test-bridge/combat.js (new), test-bridge/index.js (one import), npc-behavior.js (extract parseHostileConfig only), tools/combat-stats-dump.mjs, test/fixtures/combat_stats_golden.json, test/fixtures/combat_arena, their tests | - |
| P0.5 schema and validator, keys frozen | scripts/scenario-schema.json, scripts/validate_scenario.rb, validator tests, NO_READER in validator-schema-known-keys.test.mjs | P0 |
| P1 difficulty and readability | config/combat-config.js (presets incl. parryWindowMs), npc-hostile.js, attack-telegraph.js (show option, no scale pulse), ui/boss-bar.js (new), ui/hud-lanes.js (boss bar member), ui/npc-health-bars.js, ui/game-over-screen.js, ui/display-settings.js (Story toggle) | P0.5 |
| P2 poise, committed swing, parry, tokens | fight-styles.js, npc-combat.js (rules 1-3, refund, passes radius and heavy to show, maxAttackers token take and release), player-combat.js | P0.5 (parallel with P1) |
| P3 dodge and tutorial prompts | systems/player-dodge.js (new), core/player.js (R and C keys), ui/hud.js (Dodge button), systems/player-health.js (gate), npc-area-attack.js (return check only), combat-input.js | P2 (P2 owns npc-combat's return check, added in P2 against a stubbed false) |
| P4 lunge and hold movement | systems/npc-attack-kinds.js (new), npc-behavior.js hostile tick (lunge, hold spot when no token) | P2 (parallel with P3) |
| P6 m01-m10 rebalance | the ten scenario.json.erb files (one agent per mission), golden regen | P1-P4, NO_READER clear |
| P7 eh_lodge finale | scenarios/eh_lodge/scenario.json.erb: Dreamer bossBar, poise, keepDamageOnRespawn, maxAttackers | P1-P4; after the lodge redress and the cult-penalty fed Dreamer (400 HP) land |
| P8 EH theme (TBC) | projectile pool and kinds, consumable abilities | owner yes, after P4 |

P1 and P2 share no files. P2 reads parryWindowMs from COMBAT_CONFIG.difficulty with a fallback of 300, so it
does not wait for P1; a test after both land checks story gives 450. P2 calls show() with the option; until P1
lands the telegraph ignores it. P3 and P4 share no files. Each packet: unit tests, golden and baseline
unchanged (P0-P4), validator 0 errors, one live proof, a short report, commit by explicit path.

## 9. Owner questions

Default-on for every mission (visual only): the punch warning circle shrinks from 60 px to the true reach
(32 px, 48 px once the swing starts), stops growing and shrinking, and heavy attacks show "!!".

1. **Parry and dodge in m01-m10 for the playtest?** Parry adds no key (timed block). Dodge adds R, a phone
   button and a second tutorial prompt. With every chaser at 145 or below, walking escapes on any device, so
   dodge is not needed to get away. Recommend **parry now, dodge after the playtest** (built in P3 either way,
   switched on per scenario).
2. **Difficulty: scenario-set or player-chosen?** Recommend **scenario-set `standard` for the playtest, plus
   the Story toggle in display settings** (P1) for a stuck player; a start-screen choice later, once KO counts
   are in.
3. **Bystanders and speed.** Punched bystanders with no hostile block: keep 10 damage at 145, or turn cower?
   Recommend **keep 10 at 145** (striking a colleague should hurt). Bosses stay at 145 or below for the
   playtest, so phone players (no run) can always walk away; faster bosses wait for a touch run.
