# Combat plan: fairer, harder, more readable fights (review before build)

Status: PLAN, revision 4 (3 Dec 2026, dodge dropped per the owner; P0 is the first build). Nothing else here is built. Owner brief (punch_knockback,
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
`combat.npcScale: { damage, hp, cooldown }`, applied in systems/hostile-config.js's stat resolution (after
statsWhen, before startHP). The scaling adds no import there: npc-hostile.js's wrapper passes in the preset
table, the scenario's choice and the Story flag (display-settings.js sets no window global today; P1 adds one,
`window.beStoryMode`, set from the toggle on load and on change, and npc-hostile.js reads it, so npc-hostile.js
imports nothing new either). Presets in combat-config.js `difficulty`:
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
- Boss bar: `hostile.bossBar: true` or a title string. Placed as the **first member of the notify lane** in
  ui/hud-lanes.js. computeLanes puts the notify lane's top at topBarBottom + LANE_GAP, and topBarBottom already
  includes the doom bar's horizontal forms and phone strip (TOP_BAR, l.469-470), so the bar sits under them
  and toasts stack below it; with the doom bar's vertical rail it keeps left of rightRailLeft like the rest of
  the lane. computeLanes can shorten the lane through notifyMax, so the boss bar's height plus LANE_GAP is added
  to notifyFloor (today the brief line's height, l.174 and 1020): stackMembers never clips it. Pixel style (pixel-text.js font, square corners, no gradient), its rules in a new
  css/boss-bar.css linked beside hud.css (app/views/break_escape/games/show.html.erb:30). Name set with
  textContent, HP fill, and a dim segment for HP above startHP. Shown while the NPC is hostile and visible.
  boss-bar.css has no media queries (compact-hud-rule.test.mjs scans only objectives.css, ui-themes.css and
  hud.css, l.49; a P1 test asserts boss-bar.css stays free of them). A ui-hud-lanes.test.mjs case covers it with and without the doom strip at 360 px; a screenshot proves it live.
- `hostile.keepDamageOnRespawn`: Restart keeps a hurt NPC's lost HP (resetHostilesForRespawn skips its HP
  reset) and the KO screen (ui/game-over-screen.js) adds "It is still hurt." Default since 21 Dec (BE0, MI1/PX m2:
  a full heal after a KO read as a bug); `false` restores the full reset for a fight meant to restart. Was opt-in
  (`true`) from 11 Dec.

**E3 Poise and committed swings.** Order of rules, highest first:
1. **While attacking** (npcCombat.npcAttacking, set at windup start in performAttack l.207 and cleared by
   endAttack l.104; npc-area-attack's windup holds it too, l.177), an NPC with armouredWindup, or any NPC in a
   scenario with `combat.committedSwing: true`, takes the hit's damage with no push, no hit animation and no
   cancel. Poise is neither spent nor checked. Intended for area windups too: the answer to a ring is stepping
   out or the ward, not punching (today hits already do not cancel an area windup; only their push goes).
2. **While staggered**, hits do damage, no push, and do not extend the stagger.
3. **Otherwise**, `hostile.poise: N` absorbs N hits: damage, no push, no hit animation. Poise refills to N in
   endAttack (npc-combat.js:104), which every punch attack and every area windup ends through
   (npc-area-attack.js:178 releaseNpc), and when a stagger ends; it is never read during an attack (rule 1),
   so refilling at the end is the same as refilling at the start, and npc-area-attack.js needs no edit. Hit N+1 staggers it: pushed (punchKnockbackPx), hit animation, no
   new windup for `staggerMs` (default 600). Absent poise = 0 = today (push and hit animation, no stagger).
4. `combat.committedSwing` also makes the windup-end check attackRange x 1.5, like the landing, and **refunds the
   cooldown** (npcAttackTimers back to its value before the windup) on exactly these cancels, all in
   npc-combat.js: UI pause at windup end (l.259) and at landing (l.337), out of range at windup end (l.280),
   wall at windup end (l.286), the swing animation replaced, and a parry. These **spend** the cooldown as today:
   no player (l.233), sprite destroyed (l.240), player KO (l.249), NPC KO (l.266), no sprite at swing start
   (l.449), a safety timeout while the swing is still playing (l.474-478, 512-516), and whiffs at landing (out of
   range l.326, wall l.331), which keep the punish window after a sidestep.
   "Swing animation replaced" matters for m04 operative_static, the one pauseToAttack: false NPC, whose walk
   can replace the swing. Whether Phaser 3.60 emits animationcomplete when a looping walk replaces the swing is
   pinned first. Phaser is loaded from a CDN (app/views/break_escape/games/show.html.erb:326, phaser@3.60.0)
   and is not in package.json, so this is a Playwright test in a page that loads that build (the CI node job
   has Playwright), not a plain-node unit test. If animationcomplete fires, the refund sits in the interrupted
   branch (l.496-499); if not (3.60 is expected to emit animationstop instead), the cancel arrives at the safety
   timeout (l.474-478), which then refunds only when the sprite's current animation is no longer the swing.
   The same test checks an existing hazard: if a replaced swing never completes, the once('animationcomplete')
   listener attached in playAttackAnimation (npc-combat.js:482) stays attached, and the next swing with the same
   key would fire it too and apply a second hit. P2 removes that listener whenever the attack ends (endAttack
   or the safety timeout), and the test proves one landing per swing. A unit test pins the whole refund/spend
   list.

Worked timeline, from landing times. Brawler under committedSwing, poise 1, windup 500, NPC swing about 500,
cooldown 2000 counted from windup start (Date.now), under P6's settings: chase 120 (the value most P6 rows set;
the parse default is 145, l.750, which shortens each walk-back) and punchKnockbackPx 24 (P6 sets it in all
ten; today only eh_lodge has it, in its top-level combat block). The player mashes F. A player punch lands at
its animationcomplete (player-combat.js:391-398), taken here as about 300 ms after the press for a jab and 500
for a cross (fightProbe measures the real values). An NPC hit knocks the player about 40 px
(utils/knockback.js:8-9: 200 px/s for 200 ms), and the player's hit animation replaces any punch in flight, which
then does nothing (player-combat.js:400-403).

| t (ms) | NPC | Player |
|---|---|---|
| 0 | in reach (32 px between centres), windup starts, poise 1 | presses jab |
| about 300 | winding up | jab lands: rule 1, 10, no push |
| 400 / about 700 | | presses jab / it lands during the swing: rule 1, 10 |
| 500 | windup ends, player within 48 px: swing starts | |
| 800 | swinging | presses cross |
| about 1000 | **swing lands: player takes attackDamage, pushed about 40 px** | the cross is replaced: no damage |
| about 1350 | walks back into reach (40 px at 120 px/s) | presses jab |
| about 1650 | cooling down | jab lands: rule 3, poise 1 to 0: 10, no push |
| 2000 | cooldown over, windup 2, poise refilled | presses jab; it lands about 2300: rule 1 |
| about 3000 | **swing 2 lands** | |

Per 2 s cycle the spammer lands about 30 and takes one hit: a 100 HP brawler goes down in about 7 s after
landing 3-4 hits, about 30 hits taken per minute of spamming. Today (no opt-ins, the default NPC push of 250 px/s
for 250 ms, utils/knockback.js:12-13) the first jab pushes the NPC about 62 px, to about 90 px (computed, not
measured; fightProbe records it), the 500 ms check at 32 px fails, and the spammer takes nothing.

Approach case: the player's reach is feet to any corner of the NPC's body box (player-combat.js:643-677),
longer than the NPC's 32 px centre trigger, so the player hits first as it walks in. Poise 1 absorbs that hit;
a second staggers it (600 ms, pushed 24 px), and further hits do not extend it (rule 2). It refills, walks
back in about 200 ms, the next hit is absorbed again, and by then it is in reach and winds up. So after every
stagger it starts a windup within staggerMs + 1 s. The scripted test and fightProbe both run this case.

**E4 Player defence verbs.**
- Parry: `combat.parry: true`. Pressing block from parryWindowMs before to 100 ms after the telegraph ends
  (the swing start, in scene time, not animationcomplete, which varies by sprite) makes the hit do 0 and
  staggers the attacker for staggerMs whatever its armour or poise. Window from E1's preset (fallback 300).
- No damage gate and no change to systems/player-health.js: the parry check sits in npc-combat.js applyAttackDamage, before
  the blocked and hit paths, so a parried hit never reaches damage(). npc-area-attack.js is untouched (area attacks are
  stepped out of, not parried). utils/combat-debug.js is unaffected.
- Dodge was dropped (owner, 3 Dec: it would need a new animation for every character). No R or C key, no phone button, no
  i-frame gate, no dash.
- A one-time tutorial prompt on the first hostile windup when `combat.parry` is on ("Block just as the ! ends to
  parry"), through the existing tutorial-prompt pattern (built in P2).

**E5 Lunge.** `hostile.attacks: [{ kind: "lunge", range: 3, windUpMs: 900, damage, cooldownMs }]`. It aims a
line for windUpMs (stock frames: idle facing plus the line tell; custom animations are on hold), dashes up to
`range` tiles clamped by knockbackSafeRect and feetClear, and staggers itself for 800 ms on a wall or a miss:
the punish window. windUpMs is at least 800 (a 32 px sidestep at 150 px/s is 213 ms, plus the 500 ms reaction
allowance npc-area-attack uses). `punch` stays implicit; `areaAttack` is unchanged. Projectiles are P8.

**E6 Crowd pacing.** `combat.maxAttackers: N`: a punch or lunge windup needs a token; at most N are out. Others
hold at attackRange + 32, never in a door gap (checked against door gaps; m10's tunnels and the lodge stairs
proved live). Tokens release on landing, cancel, KO, leash return, calm and reload. Area attacks take no token
(they have their own long tell and cooldown). Absent = unlimited (today).

**Sync.** Poise, stagger, tokens and parry timers stay in the client, never saved or synced. Saved state
is unchanged (HP, hostile, KO); keepDamageOnRespawn's HP already round-trips.

Out of scope: projectiles, touch run, picked-up weapons, stamina, NPC healing.

## 5. Eldritch Hacker extension (TBC, not committed)

On the same `attacks` list and the consumables system, only after an owner yes and the lodge redress:
- NPC firearms: `{ kind: "projectile", style: "pistol", damage: 15, windUpMs: 900, cooldownMs: 4000, ammo: 6 }`,
  a laser-line tell, a reload pause after the clip (punish window). No guns in m01-m10.
- NPC spells: the Dreamer's ring already is one; add a slow "bolt" projectile, `summon` (reveals
  initiallyHidden NPCs through a mapping below an HP fraction; the mapping is appended last in its list and
  tools/check_mapping_index_drift.rb is run) and a ward that a parry breaks.
- Player gear as found consumables (systems/consumables.js with a `combatAbility` block): a banishing sign
  (area stagger, once), the existing ward global, a flare pistol (1-3 shots, stagger, low damage).
- Theme rule: a gun or spell ends a fight, never a case.

## 6. m01-m10 rebalance (P6, modest, for the human playtest)

All ten: `combat.punchKnockbackPx: 24`, `combat.committedSwing: true`, `combat.parry: true`,
`combat.difficulty: "standard"`, `combat.maxAttackers: 2`. Every chase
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
| Bosses | voltage_power guarded 14 at 140; quintero_so, _ws, _pr, _hall (raid_copy, erb l.2910-2935: 8 at 120), quintero_lock (l.4255) and quintero_core (l.4505), 8 at 120 | Voltage poise 2, bossBar, numbers kept (stand-still KO in 8 hits). Anchor: 12 at 120 (9 hits), poise 2, bossBar "Anchor" on all six; raid_copy gains an optional per-person hostile override so only Quintero's copies change. Each copy is a separate encounter and its bar starts full; the shared quintero_ko ends them all |
| Heavies | static_power slugger 12 at 135; lock_guard (Sione) slugger 14, 140 HP, at 125 | poise 1; Static gains a lunge |
| Agents and guards | the kowalczyk_* and arakawa_* raid_copy copies (so/ws/pr/hall, 8 at 120, erb l.3142-3864), arakawa_gate, arakawa_blast, minder_blast, minder_post, minder_lock, vector_post, vector_so, phantom_post, tunnel_guard, tunnel_guard_kettle, duty_guard, duty_guard_b, workshop_guard, monitor_guard, farah_guard, the gid and rid guard loops, mercer, victoria_gallery, victoria_threat, vos, wendell, wendell_far | poise 1; numbers kept |
| Cowers | the iid loop (Imran), gary_consultant, gary_tech, asante | flee 110 (today 110) |
| Staff | darren_price, sofia_marchetti (chaseRange 32) | poise 1 |

Cower KOs must stay reachable: live-prove each cower KO'd cornered and in the open, and re-run their routes
(m05 r4, r5, r13, r40, r41; m06 r32, r33; m07 r32) for unchanged outcomes and KO globals.

**Targets** (ratios, measured by fightProbe): a punch-spam player is hit on at least half of the NPC's swing
opportunities (a swing opportunity is a windup started with the player within 48 px); a block-and-punish
player takes full damage on at most a quarter of them; a stand-still player is KO'd by any NPC with a
bossBar in 4-10 landed hits (area-ring landings count), at standard difficulty: hard scales damage x1.4 (Derek 42, a 3-hit KO) and
story x0.6, and the targets are not re-checked there. Checked against the table: Derek 30 = 4, Voltage
(m04) and Nightshade 10 = 10, voltage_power 14 = 8, Anchor 12 = 9. The one exception is eh_lodge's dim
Dreamer (the solved case, 45 HP opening at 30): a deliberately short victory lap, exempt and named as such.
fightProbe also reports hits taken per minute, since staggers can cut swing opportunities while the ratio
looks fine. It runs at full rate (focused tab, no CPU throttle; cooldowns use Date.now, windups scene time,
npc-combat.js:152 vs :220), records fps, fails below 50 fps, and asserts ranges, not exact counts.

**Escape claim.** Chasers at 145 against a walk of 150 is a 3% margin: a live proof walks a phone-sized
viewport away from the fastest chaser by touch hold-to-move and shows the gap does not close.

**Reaching testers.** Scenario data is generated when a game is created (app/models/break_escape/game.rb:53,
before_create generate_scenario_data), so P6 reaches only new games: playtesters start fresh games after P6.

## 7. Tests, harness, proofs

- **P0 hostile-config module.** P0 moves the parse at npc-behavior.js:747-778 into a new module
  systems/hostile-config.js as exported `parseHostileConfig(config, deps)`, and moves the stat resolution in
  npc-hostile.js (configuredHostileStats l.59, createHostileState l.100) into it as exports taking
  (hostileConfig, globals, deps). **hostile-config.js imports nothing**: the COMBAT_CONFIG defaults,
  resolveChaseRange and evaluateGlobalCondition come in through `deps`, passed by thin wrappers in
  npc-behavior.js and npc-hostile.js (as apply-actions.js already avoids importing global-condition.js,
  global-condition.js:128-131). Behaviour-neutral, pinned by the existing hostile tests.
  The moved parse keeps the receiver `config.hostile` (`config.hostile?.<key>`, as today), which the
  READER_BLOCKS regex matches, and **passes through every new hostile key** this plan adds (poise, staggerMs,
  bossBar, keepDamageOnRespawn, attacks) the same way, so P1-P4 read them from the parsed config without
  editing the parse. P0 adds systems/hostile-config.js to READER_BLOCKS['behavior.hostile'].files
  (validator-schema-known-keys.test.mjs l.222-226) and fixes that entry's keys(): it reads
  `hostile.properties`, which is empty because the keys sit under `oneOf` (scripts/scenario-schema.json:5756),
  so the check runs no keys today. keys() becomes the properties of the oneOf member with type "object".
  The 16 declared keys then pass from the moved parse; startHP is read (npc-behavior.js:758, eh_lodge uses it)
  but not declared, and P0.5 declares it.
- **P0 harness edits.** Up to 39 test files to triage (31 mention npc-behavior.js, 14 npc-hostile.js); those
  that load them do so by copying files into a
  temp dir (e.g. npc-patrol-settle.test.mjs:21-29) or by rewriting import specifiers to data: URLs (e.g.
  npc-hostile-config.test.mjs). Each now also needs hostile-config.js; because it imports nothing, each needs
  one more copied file or one more rewritten specifier, with no nested rewrites. P0's first commit lists the
  exact files (grep for the two module names in test/js, then triage which load them) and owns them all.
- **P0 stats golden.** tools/combat-stats-dump.mjs renders each scenario through the validator's ERB rendering
  and resolves every NPC (hostile block or not) with hostile-config.js. test/fixtures/combat_stats_golden.json;
  a test fails on any change. P6 regenerates it on purpose, and its diff is the rebalance review.
- **P0 behaviour baseline.** scenarios/test_combat_arena (one room: one brawler, one guarded, one slugger, one
  cower), loadable like the other scenarios/test_* scenarios. It needs a mission row, so P0 asks BE0 for a
  yes before adding it; if refused, the baseline runs in a fresh m01 game against derek_lawson, kevin_park and
  maya_chen. `fightProbe(npcId, policy)` (stand-still, punch-spam, punch-spam on approach, block-punish)
  reports swing opportunities, hits taken, hits taken per minute, hits landed, staggers and swings cancelled.
  Committed before P1; re-run after each of P1-P4 with no opt-ins: within the recorded ranges.
- **Unit (bin/test-js):** difficulty presets and order; Story toggle override; armour beats poise while
  attacking (area windups included); poise refilled at windup start and at stagger end, stagger on hit N+1,
  hits during a stagger do not extend it; committedSwing: in-swing hit does damage without push or animation,
  windup-end check at 1.5x, cooldown refunded on exactly the listed cancels and spent on the others; the timeline
  and the approach case above as scripted tests; parry window edges and story width, and the parried hit never calls damage(); telegraph radius equals the checked range at each
  stage; lunge windUpMs floor, clamp and wall stagger; token release on every path, area attacks tokenless, no
  hold spot in a door gap; boss bar title by textContent and its lane at 360 px; keepDamageOnRespawn through
  resetHostilesForRespawn; validator cower fleeSpeed warning. New imports go into the copy lists of every test
  that copies a slice of public/break_escape/js into a temp dir; P0 does this for hostile-config.js, and
  later packets do it for their own new modules.
- **Existing tests kept green:** fight-styles, npc-area-attack, knockback-room-clamp, punch-knockback-setting,
  punch-cone, player-regen, player-health-persistence, combat-input, npc-health-bar-*, npc-respawn-reset,
  npc-hostility-persistence, npc-hostile-stats-when, deduction-fight-gate-combat, respawn-checkpoint,
  validator-area-attack, validator-schema-known-keys, compact-hud-rule, hud-lanes-*, pixel-text.
- **Schema known-keys rule.** validator-schema-known-keys.test.mjs has two checks. (a) Every declared key name
  is read somewhere, or is on NO_READER (l.186-195), and a NO_READER entry that gains a reader fails.
  (b) Every behavior.hostile key is read as a property access in the READER_BLOCKS files (l.229-236), once P0
  fixes keys(); NO_READER does not apply. The new hostile keys pass both from P0's pass-through ((a) proves
  nothing for `attacks`, a name other code already reads; (b) is what pins it). `difficulty` stays off
  NO_READER: it is already declared and read elsewhere (schema l.343, 5464, 6748; game.rb:2704), so listing
  it would fail (a). P0.5 puts npcScale, committedSwing, parry and maxAttackers on NO_READER, one line
  each. Their readers: npcScale P1; committedSwing, parry and maxAttackers P2 (the token is in npc-combat.js). Each packet deletes only its own lines, in the commit that adds the reader (one-line deletions, so
  parallel packets merge cleanly). P6's first commit, once NO_READER holds none of them, adds
  READER_BLOCKS['combat'] (receiver `combat|scenarioCombat`) so the new `combat.*` keys stay pinned as
  property accesses. Its files are the reader files of P1-P4 plus the readers of the existing combat keys:
  utils/knockback.js:163 (punchKnockbackPx), systems/npc-attack-guard.js:64 (holdWhileConfirm) and
  core/respawn-checkpoint.js:25 (respawnCheckpoint).
- **Whole-word matches.** Check (a) matches a key's name anywhere in the scanned source, comments included.
  Until the owning packet lands its reader, no other commit may write "parry", "committedSwing",
  "maxAttackers" or "npcScale" in a comment or string under public/break_escape/js, app, lib or scripts (other
  than the schema and validator). A packet that has to mention one deletes that key's NO_READER line in the same
  commit, which then must also add the reader.
- **Validator:** P0.5 adds ranges (poise 0-3, staggerMs 300-1500, lunge range 1-4 tiles and windUpMs 800-3000,
  maxAttackers 1-4, npcScale 0.5-2) and checks in scripts/validate_scenario.rb, with a validator test.
  m01-m10 and eh_lodge stay at 0 errors.
- **Harness:** test-bridge/combat.js adds `__test.combat`: punch, block, parry, hp(npcId), bossBar(),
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
| P0 harness, hostile-config, baselines | systems/hostile-config.js (new, imports nothing), npc-behavior.js (move the parse out only), npc-hostile.js (move the resolvers out only), READER_BLOCKS and its hostile keys() in validator-schema-known-keys.test.mjs, the test/js harnesses that load npc-behavior.js or npc-hostile.js (up to 39 to triage; the exact list in P0's first commit), test-bridge/combat.js (new), test-bridge/index.js (one import), tools/combat-stats-dump.mjs, test/fixtures/combat_stats_golden.json, scenarios/test_combat_arena (after BE0's yes), their tests | - |
| P0.5 schema and validator, keys frozen | scripts/scenario-schema.json (new keys, plus startHP), scripts/validate_scenario.rb, validator tests, NO_READER additions in validator-schema-known-keys.test.mjs | P0 |
| P1 difficulty and readability | systems/hostile-config.js (E1 scaling, no imports), its own NO_READER lines, config/combat-config.js (presets incl. parryWindowMs), npc-hostile.js (keepDamageOnRespawn), attack-telegraph.js (show option, no scale pulse), ui/boss-bar.js (new), css/boss-bar.css (new) and its link in app/views/break_escape/games/show.html.erb, ui/hud-lanes.js (boss bar member) and ui-hud-lanes.test.mjs, ui/npc-health-bars.js, ui/game-over-screen.js, ui/display-settings.js (Story toggle; DEFAULTS gets its key), ui/game-menu.js (the toggle sits near l.176-184 and Reset writes the defaults at l.204; note: the icon board's F1 lands after P1 and also edits game-menu.js and display-settings.js, for its casePopups toggle, so P1 goes first and F1 rebases onto it), css/hud.css and ui/hud.js (#combat-buttons: phone Punch and Block sit 12 px apart on narrow phones and their touch rings overlap, and Punch fires on touchstart, per FABLE_SIDE_NOTES.md (a); widen the gap so the rings do not overlap at 360 px, keep the pixel-art UI rule, add a ui test; move compact-hud-rule.test.mjs's pinned media queries if they change), the KO card hint (one line plus a button or link to the Story toggle, once the toggle exists) | P0.5 |
| P2 poise, committed swing, parry, tokens, parry tutorial prompt | its own NO_READER lines, fight-styles.js, npc-combat.js (rules 1-4, refund, stale animationcomplete listener removed when an attack ends, passes radius and heavy to show, maxAttackers token take and release), player-combat.js, the Playwright Phaser 3.60 swing-replacement test, the parry tutorial prompt (existing tutorial-prompt pattern) | P0.5 (parallel with P1) |
| P4 lunge and hold movement | systems/npc-attack-kinds.js (new), npc-behavior.js hostile tick (lunge, hold spot when no token) | P2 |
| P6 m01-m10 rebalance | READER_BLOCKS['combat'] (first commit), the ten scenario.json.erb files (one agent per mission; m10's raid_copy override is erb-local), golden regen | P1-P4, NO_READER clear |
| P7 eh_lodge finale | scenarios/eh_lodge/scenario.json.erb: Dreamer bossBar, poise, keepDamageOnRespawn, maxAttackers; the waking, risen, stands and fed forms raised from 5-6 punch damage so a stand-still KO takes 4-10 landed hits with ring landings counted (dim form exempt) | P1-P4; after the lodge redress and the cult-penalty fed Dreamer (400 HP) land |
| P8 EH theme (TBC) | projectile pool and kinds, consumable abilities | owner yes, after P4 |

P0 and P1 both touch hostile-config.js and npc-hostile.js, in sequence (P1 starts after P0.5). P1 and P2 share
no files; P2 reads poise and staggerMs from the parsed config that P0 already passes through. P2 reads parryWindowMs from COMBAT_CONFIG.difficulty with a fallback of 300, so it
does not wait for P1; a test after both land checks story gives 450. P2 calls show() with the option; until P1
lands the telegraph ignores it. P3 is retired (dodge dropped; its one remaining item, the parry tutorial prompt, is in P2; nothing needs hud.css, core/player.js, ui/hud.js or combat-input.js any more). Packet numbers are kept so other notes still resolve. Order: P0, P0.5, then P1 and P2 in parallel, then P4, P6, P7. Each packet: unit tests, golden and baseline
unchanged (P0-P4), validator 0 errors, one live proof, a short report, commit by explicit path.

**Slice 4 parry tuning notes (R3).** The steady-tapper cap is 25% of swings everywhere except story touch, which is capped at 31% (measured 29.9% on the real code; the pure sim says 25.2%, so the sim is not a stand-in for that cell). The parry lock is judged at the press, not the landing (kept on purpose). A KO or a fight starting clears the lock. A locked and held block button keeps the cyan bezel with a grey icon.

## 9. Owner questions

Default-on for every mission (visual only): the punch warning circle shrinks from 60 px to the true reach
(32 px, 48 px once the swing starts), stops growing and shrinking, and heavy attacks show "!!".

1. **Parry and dodge in m01-m10 for the playtest?** ANSWERED (3 Dec): "Just Parry (dodge would require a new animation
   for every character)". Dodge is dropped from the plan (E4, P3, the R key, the phone button, the NO_READER line);
   parry stays and is switched on per scenario.
2. **Difficulty: scenario-set or player-chosen?** ANSWERED a (3 Dec): Recommend **scenario-set `standard` for the playtest, plus
   the Story toggle in display settings** (P1) for a stuck player; a start-screen choice later, once KO counts
   are in.
3. **Bystanders and speed.** ANSWERED a (3 Dec): keep defaults. Punched bystanders with no hostile block: keep 10 damage at 145, or turn cower?
   Recommend **keep 10 at 145** (striking a colleague should hurt). Bosses stay at 145 or below for the
   playtest, so phone players (no run) can always walk away; faster bosses wait for a touch run.
