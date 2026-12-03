# EP3 review, round 1 (fresh, adversarial)

Commit under review: `58496b103` "Lodge EP3: opt-in area attack with a telegraph (d20)", on `build/deduction`.
Files: `systems/npc-area-attack.js` (new), `systems/npc-behavior.js` (parseConfig, hostile update),
`core/game.js` (`window.npcAreaAttacks`), `scripts/scenario-schema.json` (`areaAttack`),
`test/js/npc-area-attack.test.mjs` (new). Context: `EH_LODGE_PLAN.md` d20, §15 G21, the Dreamer's tiers
(lines 1366-1391, 1628). Kind of game: the deduction board's lodge (Eldritch Hacker), "fun and educational,
not hard".

Read-only review. Proof run: `bin/test-js test/js/npc-area-attack.test.mjs` 19/19 pass; validator on a
scratch copy of `scenarios/probe_ep3` with bad values; mutation runs on a scratch copy of the JS tree
(`/data/tmp/scratch/ded-EP3R1/mut`). No server started.

**Verdict: not ready for the lodge to use.** One blocker (the ring is drawn under the floor), three majors
(tier numbers, reduced-motion timing cue, the missing validator rule). The opt-in contract itself is clean.

## Severity table

| # | Sev | Finding | Where |
|---|---|---|---|
| B1 | blocker | The telegraph ring and the impact flash are drawn at depth 2, under every floor layer south of y=-64 and always under the light map, so the tell is likely invisible | npc-area-attack.js:161,163,189 |
| M1 | major | The plan's tier numbers break the 15-per-ring / 30-per-cycle cap; risen and stands are not survivable for a non-dodging player | EH_LODGE_PLAN.md:1628 |
| M2 | major | Under reduced motion the only "when does it land" cue is a fill alpha step of 0.28 → 0.36 → 0.46; no landing sound on a miss or block | npc-area-attack.js:165-169, 271 |
| M3 | major | No validator rule (a G21 deliverable): `blockedBy` is not checked as declared or writable; no per-cycle damage cap; schema covers ranges only | scripts/validate_scenario.rb (absent) |
| m1 | minor | `cancel()` is never called outside the test: a KO'd or hidden NPC's ring keeps filling, tinted, for the rest of the wind-up | npc-area-attack.js:314; grep |
| m2 | minor | `sprite.destroyed` is not a Phaser 3.60 GameObject flag (unverified here, no Phaser source on disk); a despawned sprite passes the check and a second ring winds up on it | npc-area-attack.js:247,286,305 |
| m3 | minor | The cooldown runs on `Date.now()` while the wind-up runs on the scene clock: a paused scene still counts down the cooldown | npc-area-attack.js:103, 252 |
| m4 | minor | Holding the NPC through `npcCombat.npcAttacking` has side effects: guard drops, `armouredWindup` styles shrug punches, a recovery window opens at landing. Probably good, but not documented or tested | npc-area-attack.js:118-119; npc-combat.js:89,98,102-105 |
| m5 | minor | A player punch during the wind-up wipes the violet tell tint (`flashTint` ends in `clearTint`) | sprite-effects.js:36-40 |
| m6 | minor | `hitPlayer`'s doc comment promises a knockback; there is none | npc-area-attack.js:136-147 |
| m7 | minor | `specFor` returns the raw block unclamped if it has a `radiusPx` key | npc-area-attack.js:230 |
| m8 | minor | Event names: no lint applies, so no fix needed; but no `:<npcId>` suffix, and a pausing mapping on the wind-up cancels every wave | npc-area-attack.js:272,303; npc-attack-guard.js:61-67 |
| m9 | minor | Test gaps: `AreaTellView`, the reduced-motion shake guard and the hold-in-place are not pinned (mutations pass 19/19) | test/js/npc-area-attack.test.mjs |
| m10 | minor | The dodge time assumes a straight walk out; a ring wider than the room's free floor can't be dodged | npc-area-attack.js:49-51 |
| m11 | minor | Wave count and cooldown are lost on reload (plan G21 listed "restore on reload" as a test). Acceptable for v1; record the deferral | npc-area-attack.js:215 |

Counts: **1 blocker, 3 major, 11 minor.**

## 1. Opt-in (clean)

- `parseConfig` (npc-behavior.js:757-760) yields `areaAttack: undefined` unless `config.hostile.areaAttack` is
  an object; the test runs the real method body (test:257-268). Every other hostile key is unchanged.
- The hostile update (npc-behavior.js:2976-2986) adds one falsy property read for an NPC without the key,
  after the existing `pauseToAttack` early return (2970), so the order of existing branches is unchanged.
- Cost: the behaviour manager throttles updates to every 50 ms (npc-behavior.js:307-310), so `tryStart` runs at
  about 20 Hz for a keyed NPC, not every frame. It does a Map lookup, a WeakMap lookup (the copied block is a
  stable object, so it is normalised once), cheap guards, and `feetClear` only once the player is within the
  ring plus one tile. Fine.
- A hidden NPC's update never runs (npc-behavior.js:328-329), so the lodge's pre-placed hidden tiers cannot
  fire a wave before they are revealed. Good, and worth a line in the plan.
- `npcCombat.update` has no caller (grep), and the hostile update returns before `attemptAttack`
  (npc-behavior.js:3025) during a wind-up, so a wind-up does not spam the "already attacking" log.

## 2. Fairness

**B1: the ring is probably invisible.** `edge`, `fill` and `flash` are `setDepth(2)` (npc-area-attack.js:161,
163, 189). Floor tile layers sit at `roomWorldY + 0.1`, where `roomWorldY = position.y + TILE_SIZE * 2`
(rooms.js:2050, 2086), and the start room is at y=0 (rooms.js:1854). So every floor at or south of the start
room is at depth 64.1 or more and draws over the ring. A room north of the start has a negative floor depth, and
there the ring draws over walls and furniture. In a lit room the light map sits at `LIGHT_DEPTH` = 100000
(constants.js:18), and markers that must stay readable go above it through `overlayDepth()` (constants.js:15-20;
the LOS cone does this at npc-los.js:509). The lodge's undercroft is the darkest room in the mission. The whole
fairness argument ("so it can always be dodged", plan:1386-1387) rests on this ring. **Fix:** draw the ring and
flash at `overlayDepth(<room floor depth> + small)`, or at least above the floor and the light map, and add a
fake-scene test that pins the depth rule. The author's live check should settle this. (Pre-existing: the
melee `dangerCircle` in attack-telegraph.js:54 uses depth 1 and has the same problem. Out of scope, but it
suggests nobody has seen that circle either.)

**Telegraph before damage:** holds. Damage is only applied in `land()`, which only runs from the wind-up timer
(npc-area-attack.js:273, 277-302). The test pins the order and no hit at 1499 ms (test:96-110).

**Dodge time:** `minimumWindUpMs(r) = r·32/150·1000 + 500` (lines 49-51; `TILE_SIZE` 32, `MOVEMENT_SPEED` 150,
constants.js:13,39). For r=3 that is 1140 ms, so the default 1500 leaves 860 ms to react; at r=6 it is 1780 ms.
It is conservative in two ways: the player's feet can't be at the centre (the NPC's body is there), and the
edge test uses the player's body centre, so half a body over the line is safe. Running (×1.5, player.js:1184)
only helps. It is optimistic in one way (m10): it assumes a straight walk out. Furniture inside the ring, or a
room whose free floor is narrower than the ring's 6-tile diameter at r=3, can leave no outside to reach.
Add a validator warning: radius at most (the room's shorter interior side ÷ 2) − 1 tiles.

**No wall between:** `feetClear` (interaction-walls.js:285-292) blocks across rooms unless an open door joins
them, then checks walls. Checked both at the start (line 257) and at landing (line 294). A wave reaches through
an open doorway into the next room, but furniture does not block it. Both are acceptable; say so in the schema
description.

**Stacking with other hostiles:** the wave goes through `playerHealth.damage` like a punch, with no
invulnerability window (player-health.js:75-123), so it stacks freely with robed figures' punches. During the
wind-up the Dreamer itself cannot punch (`npcAttacking` held, npc-combat.js:131), and it resumes after landing.

**M1: the tier numbers.** Plan G21 (line 1628): dim 10 × 1 wave; waking 15 every 9000 ms; risen 20 every 6000;
stands 25 × 2 rings every 4500. At 100 HP (combat-config.js:48), with the Dreamer's punch at the default 10
(combat-config.js:69):

| Tier | Plan per cycle (cycle length) | Missed cycles to KO | Capped: 15/ring, ≤30/cycle |
|---|---|---|---|
| dim | 10, once | never | 10, once (no change) |
| waking | 15 (≈10.5 s) | 7 (≈73 s) | 15, cooldown 9000 (no change) |
| risen | 20 (≈7.5 s) | 5 (≈37 s) | **15**, cooldown 6000-7000 |
| stands | **50** (≈7.5 s: 4.5 s + two 1.5 s wind-ups) | **2 (≈15 s)** | **15 × 2 = 30**, cooldown **≥ 6000** → 4 cycles (≈36 s) |

Stands as planned KOs a player who hasn't learned to dodge in about two cycles, before counting punches or the
robed figures. That breaks "fun, not hard" and "even the worst case is beatable" (plan:1391). With the cap, it
is survivable: each wave is visibly dodgeable (once B1 is fixed), and the ward blocks the first one. **Fix:**
rewrite the G21 numbers to the capped column, and enforce the cap in the validator (M3) so a later mission
can't author 40 × 2.

## 3. Robustness

- **Reload mid-wave (m11):** the state Map is memory only (line 215). On reload a running wind-up vanishes
  (favours the player), the cooldown resets (the next approach starts a wave at once), and `waves` resets, so
  the dim tier's `maxWaves: 1` re-arms one more 10-point wave. The ward clear goes through the normal globals
  sync (`clearGlobal` → `stateSync.requestSoon`, lines 121-129; `merge_global_variables!`, game.rb:967-997),
  so a used ward stays used, unless the global is read-only (see M3). **Acceptable for v1**: the worst case
  is one extra small wave in the solved case. But G21's test list says "restore on reload", so record the
  deferral in the plan and the log, not silently.
- **KO mid-wind-up (m1):** `land()` sees `npcAble` false and fizzles uncounted, clearing the view
  (lines 286-289; test:209-220). But nothing calls `cancel()` (grep finds only test:223), so for the rest of the
  wind-up (up to 5 s) the ring keeps filling and the KO'd body stays violet. Wire `cancel` to `npc_ko:<id>`,
  `npc_hostile_changed` (false) and a hide or despawn (the same three should also cover m2).
- **Player leaves the room:** the landing re-checks `feetClear`, so a player through a closed door is missed.
  A player still in a doorway with the door open can be hit (see above).
- **Paused game:** a Phaser pause freezes the timer and tweens, so the wind-up resumes fairly. The VM/tab-hidden
  pause and pausing minigames make `strikeAllowed` false and the wave fizzles (npc-attack-guard.js:41-82).
  The cooldown runs on `Date.now()` (m3), so a long pause hands the Dreamer a ready wave on resume. Move the
  cooldown to the scene clock.
- **No resume grace:** melee waits `ATTACK_RESUME_GRACE_MS` (800 ms) after a minigame closes
  (npc-combat.js:144-146); the area attack does not. Harmless, because the wind-up (≥1140 ms) is longer.

## 4. Accessibility

- **Reduced motion (M2):** the tween is replaced by two alpha steps on the fill (0.28 → 0.36 → 0.46, lines
  165-169). That is not motion, which is right, but the difference is hard to see, especially in a dark room,
  so a reduced-motion player gets no readable countdown. **Fix:** step the inner disc's *scale* in discrete
  jumps (⅓, ⅔, full). A discrete change is not animation. Keep the stroke solid. The camera shake is correctly
  skipped (line 146), and the 350 ms flash tween becomes a 250 ms static flash (lines 190-194). Good.
- **Colour-only:** the danger is carried by shape (a ring on the floor) plus the creature's tint, so it is
  not colour-only. The violet tint (0x9b3dff) is the one colour cue, and m5 wipes it on a punch. Once B1 is
  fixed, check the ring's contrast on the lodge floor under its lighting. A shape cue over the creature (as the
  melee telegraph does with its "!" at depth 900, attack-telegraph.js:41-43) would make it unmissable.
- **Sound:** the wind-up plays `ui_alert_1`, a generic UI alert also used by ui-sounds.js:75, so it doesn't
  say "wave". Only a hit plays a sound (`hit_impact`, line 143); a miss or a ward block lands silently. Add a
  landing sound for every outcome (and a ward sound) so the rhythm can be learnt by ear. A2's art packet could
  bring a proper wind-up sound.

## 5. Tests

Mutation runs on a scratch copy (results as `pass/fail` of 19):

| Mutation | Result |
|---|---|
| none | 19/0 |
| drop the `maxWaves` guard | 18/1 (caught) |
| `land()` ignores `strikeAllowed` | 18/1 (caught) |
| never release the NPC at landing | 18/1 (caught) |
| the view ignores reduced motion (`if (reduced)` → `if (false)`) | **19/0 (not caught)** |
| the shake ignores reduced motion | **19/0 (not caught)** |
| the hold drops `setVelocity(0, 0)` | **19/0 (not caught)** |

Reverting the behaviour or game.js hunks fails the source-regex wiring tests (test:246-255), and the module's
logic (order, radius, wall, cooldown, rings, ward, fizzle) is well covered. Gaps (m9): `AreaTellView` is never
constructed. Its depth (B1), reduced-motion path, tint save and restore, and `clear` are all unpinned. Add a
fake-scene test (`add.circle` / `tweens.add` / `time.delayedCall` recorders) and assert the depth rule, no
tweens under reduced motion, and the tint restored. Also add a behaviour test that the NPC's velocity is zeroed
while `isWindingUp`.

**Event-name lint:** there is nothing to fix. The only emit-literal lint is office-life V5
(validate_office_life.rb:52-67, enforced by `validator-office-life-events.test.mjs`, which passes), and
`hostile_area_windup` / `hostile_area_wave` match none of its stems. I found no other engine event-name list
in `validate_scenario.rb`. Two suggestions (m8): also emit `hostile_area_wave:<npcId>` (the `npc_ko:<id>`
convention), so a scenario mapping can target one boss or give the ward its own line by outcome. And warn
the lodge build: if "The dark presses in." is wired to `hostile_area_windup` as anything that opens a pausing
minigame or a cutscene (npc-attack-guard.js:61-67), every wave will fizzle. It must be a bark or a
`lighting_dip`.

## 6. Missing validator rule (M3), and whether it must come first

What exists: the schema (scenario-schema.json:5352-5369) already gives range errors and rejects unknown keys.
On a scratch probe, `damage: 500` and `radiusPx: 999` each produced a schema error. What doesn't: the same probe
with `blockedBy: "no_such_global"` and `rings: 2` produced **no** finding. The rule G21 asks for should add:

1. `blockedBy` names a declared global (scenario `globalVariables`) that is **not read-only**. Imported,
   worn, credit and deduction-owned globals are dropped by `merge_global_variables!` (game.rb:976-978), so a
   clear would come back on reload and the ward would block forever.
2. A warning above **15 per ring** or **`damage × rings` > 30**, the lodge's fairness cap.
3. `areaAttack` on an NPC with no `hostile` block, or with `koImmune` (a wave nobody can stop), as a warning.
4. A warning when `windUpMs` is below `minimumWindUpMs(radius)` (the runtime raises it silently; say so).
5. Optional: the room-fit warning from m10.

**Should it come before the lodge uses EP3?** Yes. L7 is the first and only user, and items 1 and 2 are exactly
the mistakes the lodge plan is set up to make (a ward global, and G21's current numbers break the cap). The
rule is small (one check plus a JS-free Ruby test); land it with the B1/M2 fixes as EP3's follow-up, before L7
swaps the stand-in for `areaAttack`.

## Minor detail

- m2: Phaser 3.60 clears `scene` and `active` on destroy. Code across the repo reads `.destroyed`, but it is
  not set on GameObjects as far as I know (not checked against the Phaser source, which is not on disk). Use
  `!sprite.active || !sprite.scene`. On a despawned sprite with `rings: 2`, `land()` would wind up the second
  ring on it (line 305).
- m4: holding the NPC through `npcAttacking` means `isGuarding` sees `attacking: true` (npc-combat.js:89),
  so a guarded Dreamer drops its guard while winding up. `isArmoured` (npc-combat.js:98) makes an
  `armouredWindup` style ignore hit stagger (player-combat.js:767, 786, 812). `endAttack` at landing opens the
  style's recovery window (npc-combat.js:102-105). For a boss that is a good punish window, but decide it,
  document it in the module header, and test it.
- m7: drop the `if (raw.radiusPx) return raw;` shortcut (line 230). The WeakMap already caches.

## Round 1 outcomes

Fixed in `96dbcd1b1` "Lodge EP3: review R1 fixes (visible telegraph, caps, reduced-motion cue, blockedBy lint)".

| # | Outcome |
|---|---|
| B1 | **Fixed in code and unit-tested, not yet confirmed by eye.** The ring and the flash draw at `areaTellDepth()` (npc-area-attack.js): `overlayDepth(890)` with lighting on (above the light map, like damage numbers), else `LIGHT_DEPTH - 10` (above every floor and NPC). A fake-scene test pins both cases. The live check on a probe game was not run: making the probe game was stopped by a safety check, and the question is with the user |
| M1 | Fixed. The runtime caps damage at 15 per ring, rings at 2 (so 30 per missed cycle) and cooldown at 6000 minimum; the schema matches. The plan's G21 row now has the capped tiers for L7: radius 3, wind-up 1500 on every tier; dim 10 × one wave; waking 12 / 9000; risen 15 / 7000; stands 15 / 7000 / `rings: 2` |
| M2 | Fixed. Under reduced motion, the inner disc jumps to ⅓, ⅔, then full, with a tick (`keypad_beep`) at each step: no tweens. Every landing plays a sound (`hit_impact`, `ui_reject` on a miss, `ui_confirm` on a ward block) |
| M3 | Fixed. `scripts/validate_area_attack.rb`, run from `validate_scenario.rb`. Errors: AA1, `blockedBy` is not declared; AA2, `blockedBy` is read-only (imported, worn, credit, deduction-owned or server-owned). Warnings: AA3, a koImmune NPC; AA4, the wind-up is below the minimum for its radius; AA5, the ring is too wide for the room (m10). Tested in `test/js/validator-area-attack.test.mjs` (8 tests) |
| m1 | Fixed. `watch()` (wired in game.js) cancels on `npc_ko`, on `npc_hostile_state_changed` to calm, and on `npc_hidden`. `holding()` cancels when the sprite is gone |
| m2 | Fixed. `spriteGone`: destroyed, `active === false`, or no `scene` |
| m3 | Fixed. The cooldown runs on `scene.time.now` |
| m4 | Documented in the module header (the guard drops, `armouredWindup`, the recovery window as the punish window); the hold is tested |
| m5 | Fixed. `holding()` calls `keepTint`, which puts the tell tint back after a punch flash |
| m6 | Fixed. The comment now says there is no knockback |
| m7 | Fixed. The `radiusPx` shortcut is gone |
| m8 | Also emitted as `hostile_area_wave:<npcId>`. The header and the plan warn that a pausing mapping on the wind-up makes every wave fizzle |
| m9 | Fixed. Tests for `AreaTellView` (depth, the tween versus the reduced steps, the tint saved and restored, `keepTint`), the shake guard, and the hold (velocity 0 even with `pauseToAttack: false`; an NPC without the key never asks). The three surviving mutations now each fail a test |
| m10 | AA5 warning |
| m11 | Deferred, and recorded in the module header and the plan's G21 row: the wave count and cooldown are memory only; a used ward stays used |

Tests: `npc-area-attack.test.mjs` 30/30, `validator-area-attack.test.mjs` 8/8, `validator-office-life-events` green.
Wider run (202 related files, on the fixed tree): "Files: 195 passed, 7 failed, 202 total". On a rerun, 4 of the failed files pass. The other 2 (validator-phone-calls, validator-social-deduction) fail with ENOSPC on `/data/tmp` (/data is 100% full, 31 MB free): an environment failure, not EP3. The 7th failing file was not named in the captured output.

## Round 2 (Opus delta)

Delta review of `96dbcd1b1` against the R1 findings above. Read-only: no live game (the probe game is still
with the user). Proof: `node test/js/npc-area-attack.test.mjs` 30/30, `validator-area-attack.test.mjs` 8/8
(Node 22); 17 revert mutations on a `git archive` export of HEAD (`public/break_escape/js` + the test), one per
fix, each run against the 30 tests; the validator `--no-graph --skip-ink` on 15 shipped and deduction
scenarios. Phaser 3.60.0 sources (the version `games/show.html.erb` loads) fetched to
`/data/tmp/scratch/ded-EP3R2/phaser/` for the clock and destroy checks.

**Verdict: no blockers, no majors. B1 to M3 and m1 to m11 are closed in code, except m3 (not effective,
reopened as a minor, R2-m1). B1 still needs the eyeball check below before L7 relies on the ring.**

### Severity table (round 2)

| # | Sev | Finding | Where |
|---|---|---|---|
| R2-m1 | minor | m3 not effective: `scene.time.now` is real time in Phaser 3.60, so a paused scene still counts the cooldown down; the test name claims what it does not prove | npc-area-attack.js:137-138; test:341-346 |
| R2-m2 | minor | Unlit depth order differs from lit: at `LIGHT_DEPTH - 10` the ring and flash draw over the damage number, the NPC health bar, the LOS cone, bubbles and the combat screen flash | npc-area-attack.js:68-70 |
| R2-m3 | minor | Reduced motion: the disc is full at two thirds of the wind-up, not at the landing, against the header and inline comments and the full-motion cue | npc-area-attack.js:202-210 |
| R2-m4 | minor | `keepTint` cuts a punch's red hit flash on the winding-up NPC to about 50 ms | npc-area-attack.js:229-233; sprite-effects.js:20-46 |
| R2-m5 | minor | AA2 is tested for imported and deduction globals only; worn, credit and server-owned are not | validator-area-attack.test.mjs:54-67 |

Counts: **0 blocker, 0 major, 5 minor** (R2-m1 reopens R1 m3). Trivial, not counted: `watch()` adds three
listeners to the page-lifetime dispatcher (main.js:143) on every `create()`; a stale instance's state is
empty, so its handlers do nothing (other systems do the same).

### 1. B1 by code

`areaTellDepth()` (npc-area-attack.js:68-70) is `overlayDepth(890)` when `window.lightingSystem` exists, else
`LIGHT_DEPTH - 10`. How other readable world effects pick depth:

- `overlayDepth(d)` (constants.js:18-21) is `LIGHT_DEPTH + 10 + d/100` with lighting, else raw `d`. Damage
  numbers use `overlayDepth(1000)` (damage-numbers.js:39), NPC health bars `overlayDepth(850)`
  (npc-health-bars.js:84), interaction indicators `overlayDepth(999)` (interactions.js:631), the combat screen
  flash `overlayDepth(10000)` (screen-effects.js:21).
- The LOS cone (npc-los.js:504-509) uses the same rule written against the light map's own depth:
  `lightMap.depth + 10 + 99.99` lit, `9999` unlit.
- Bubbles: `LIGHT_DEPTH + 3` lit, `8500` unlit (npc-world-bubbles.js:105-109). Light map at `LIGHT_DEPTH`
  (lighting.js:623), glows at +1 and +2 (lighting.js:146-152).

**Lit (the lodge's case):** the ring sits at 100018.9: above the light map (100000), the glows and bubbles,
and the health bars (100018.5); below damage numbers (100020), the LOS cone (100109.99) and the screen flash
(100110). That is the same choice as the cone and the damage numbers, so it is certain to be above every
floor (rooms.js:2050, 2086 put floors at `roomWorldY + 0.1`, from 64.1 up) and unaffected by darkness, by
design. **Unlit:** 99990 is above every floor and world sprite (the highest world depth found is 9999, the
debug hitbox and the cone), so it is visible. Raw `overlayDepth(890)` would not have been (floors south of
y≈826 are higher), so the author was right not to use it unlit. The cost is R2-m2: unlit, the ring is above
all the overlay markers rather than among them.

The B1 test (test:368-382) pins both cases; reverting to `setDepth(2)` fails it, and so does using
`overlayDepth(890)` unlit.

**What code can't settle (the eyeball list, on a lit dark room such as the undercroft and on an unlit room):**

1. The ring and the growing disc read clearly in the darkest room, and the violet (0x9b3dff, fill up to 0.55
   alpha at the landing, npc-area-attack.js:216) has contrast on the lodge floor.
2. The ring draws **over** the player and the Dreamer (it is above every sprite, lit and unlit, as the cone
   is). Check the violet wash doesn't hide the player's feet or swallow the Dreamer's violet tell tint.
3. Near a wall the ring is drawn over the wall top and into the next room, where the wave cannot reach
   (`feetClear`). Check it doesn't read as danger behind the wall.
4. Unlit: the impact flash over the "-15" damage number and the red screen flash (R2-m2).
5. Reduced motion: the three steps and the `keypad_beep` ticks read as a countdown; `ui_reject` (miss) and
   `ui_confirm` (ward) don't sound like menu noise.
6. A punch on the Dreamer mid-wind-up still reads as a hit (R2-m4).

### 2. Each fix

Each revert mutation fails at least one test (pass/fail of 30): depth 2 → 29/1; unlit `overlayDepth(890)` →
29/1; damage cap 40 → 29/1; cooldown floor 1500 → 29/1; rings cap 3 → 29/1; no tick → 29/1; no reduced-motion
scale step → 29/1; no landing sound → 29/1; no `npc_ko` watch → 29/1; no `npc_hidden` watch → 29/1; no
`active === false` in `spriteGone` → 28/2; `now` back to `Date.now()` → 29/1; `keepTint` a no-op → 29/1;
`holding()` without the gone check → 29/1; no `hostile_area_wave:<id>` emit → 29/1; game.js `watch` line
removed → 29/1; behaviour back to `isWindingUp` → 28/2. Unmutated 30/0.

- **B1:** closed in code (above); eyeball pending.
- **M1:** `AREA_ATTACK_LIMITS` (npc-area-attack.js:48-55) caps damage 15, cooldown ≥ 6000, rings 2;
  `normaliseAreaAttack` (91-109) clamps them; the schema matches (scenario-schema.json:5672-5676 at f083cd11b) and is pinned
  (validator test:87-100). 15 × 2 = 30 per missed cycle holds by construction, so no separate "damage × rings"
  rule is needed. Plan G21's tiers are rewritten to the capped numbers. Closed.
- **M2:** steps by scale with a tick (202-210), and every outcome has a sound (`AREA_SOUNDS`, 65; used at the
  landing). Closed, with R2-m3 on the timing.
- **M3:** `validate_area_attack.rb` AA1 to AA5, called from `validate_scenario.rb` (run list, after
  `check_gated_door_credit`). The helpers it guards with `defined?` all exist (`carry_over_import_name`
  validate_scenario.rb:6369, `network_ops_credit_globals` validate_network_ops.rb:258,
  `GATED_SERVER_OWNED_GLOBALS` validate_scenario.rb:7627, `geom_room_dimensions` 6941, `GEOM_VISUAL_TOP` 6845,
  `ValidateSocial::Deduction.server_owned_names` deduction.rb:1677). The `defined?` guards mean a later
  rename would silently empty a read-only kind; R2-m5 covers the untested kinds. Closed.
- **m1:** the three events are real and carry `npcId`: `npc_ko` (npc-hostile.js:451), `npc_hostile_state_changed`
  with `isHostile: false` (npc-hostile.js:134, 306), `npc_hidden` (npc-behavior.js:484, emitted only for a
  conscious hostile, which a winding-up NPC is). `getBehavior` exists (npc-behavior.js:370). Closed.
- **m2:** Phaser 3.60 `GameObject.destroy` sets `active = false` and `scene = undefined`
  (GameObject.js:897-900), so `spriteGone` is right. Closed.
- **m3:** not effective, see R2-m1.
- **m4 to m11:** as the outcomes table says (m11 deferred with a record). Closed.

**R2-m1 detail.** Phaser 3.60 `Clock.update` sets `this.now = time` (Clock.js:353-355), and that `time` is
the loop's `TimeStep.time`, which advances by the real elapsed time ("Real-world timer advance",
TimeStep.js:709-710). `scene.pause()` (game-menu.js:334, hud.js:157) stops the clock's updates, so `now`
freezes and then jumps forward on resume: the paused time still counts against the cooldown, as with
`Date.now()`. The wind-up timer itself is fine (TimerEvents advance by `delta`, which a paused scene doesn't
get). The test (test:341-346) checks only that `deps.now()` returns `scene.time.now`. **Fix:** arm the cooldown
as a `d.delay(cooldownMs, …)` that sets a ready flag (a TimerEvent freezes with the scene), or add up the
behaviour update's `delta`; rename or extend the test. Harm is small: a resumed player still gets a full
wind-up (≥ 1140 ms) before any damage.

**R2-m2 fix:** unlit, put the ring just under the unlit bubbles (e.g. 8400) if world depths stay below that,
or accept and record it. Not a fairness problem: the ring is visible either way.

**R2-m3 fix:** start the disc at 0 (edge only) and step to ⅓ at T/3, ⅔ at 2T/3, with the flash and sound at T,
so it's tick, tick, landing; or correct the comments. Update test:401-415, which pins the current timing.

**R2-m4 fix:** skip `keepTint` while `window.spriteEffects.activeTints` holds the sprite (the flash's
`onComplete` already restores the tint it found, sprite-effects.js:40-43).

### 3. Opt-in

- `npc-behavior.js:2978-2980`: `this.config.hostile.areaAttack && …` is checked first, so `holding()` and
  `tryStart()` are never called for an NPC without the key; the test runs the real method body and throws if
  `holding` is asked (test:438-462). Inert.
- `game.js:2224`: `watch()` registers three listeners; each calls `isWindingUp(id)`, a Map lookup that is false
  when no NPC has the key, so nothing happens. Inert.
- Corpus: no scenario or fixture has `areaAttack` (grep of `scenarios/` and `test/fixtures/`; the lodge's
  `eh_lodge` has none yet). Validator `--no-graph --skip-ink` on m01, m04, m07, m08, m10,
  showcase_deduction_board/verdicts/kit/tamper, test_social_deduction_a/b/c/d, ca12_visitor_tailgater and
  test_phone_calls: all exit 0 with **0 `[AA` lines** and no rule error. (`test/fixtures/deduction_*` are request
  bodies, not scenarios.) Caveat: run on the shared tree, which had other sessions' uncommitted edits to
  `validate_scenario.rb`.

### 4. Anything new

R2-m2 to R2-m5 above. Nothing touches what the server serves or access checks (the ward is an ordinary synced
global, AA2 guards the read-only ones). Per AGENTS.md, a round with no blockers or majors after round 2 ends
the loop: the five minors can go to the lodge's L7 packet or a small EP3 follow-up, and B1 closes on the
eyeball check.

### Round 2 minors: outcomes

- **R2-m1 closed.** `pauseSafeClock(scene)` adds up the scene's `update` delta (a paused scene emits none), and `defaultAreaDeps` uses it for the cooldown; the wind-up timer was already pause-safe. Test: a 15-minute paused gap leaves `now()` unchanged.
- **R2-m2 closed (partly accepted).** Unlit depth is 8400, under the bubbles (8500), LOS cone (9999) and screen flash (10000). Damage numbers (1000) and health bars (850) are raw depths unlit, below far floors, so the ring still draws over them; accepted, as the review allowed.
- **R2-m3 closed.** Reduced motion: the disc starts empty, then a third at T/3, two thirds at 2T/3, full at T (the landing); ticks at the first two. Test pins the three delays and the scales.
- **R2-m4 closed.** `keepTint` skips while `spriteEffects.activeTints` holds the sprite; the flash restores the tell tint itself. Test covers during and after the flash.
- **R2-m5 closed.** AA2 tests now cover worn, creditOnPass and server-owned (`se_captures`) globals.
- Proof: `npc-area-attack.test.mjs` and `validator-area-attack.test.mjs` pass (Node 22).
