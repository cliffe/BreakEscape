# L7 staged finale, delta review R1 (commits 9dde63833 and be80c6bf9)

Scope: the staged lodge finale (`t_lodge_stage_*` on the `lodge_ko_*` globals), the `markRespawn` engine change, the
lodge-only `playerRegen`, `test/js/lodge-tide-sim.test.mjs`, and the climax's design. Static review plus test runs; no live game.

## Verdict

**Ship, with two small follow-ups (M1 engine, M2 sim).** The stage chain is sound and I found no way for a stage to fail to start
in a reachable run. The one real defect is in the engine change: a respawn mark can go unused and later heal a plain reload.

## Test runs (Node 22, `bin/test-js`)

- PASS: lodge-tide-sim, player-health-persistence, player-regen, engine-fixes-round3, combat-input, combat-room-rule,
  deduction-fight-gate-combat, npc-hostile-config, npc-hostile-stats-when, ko-restart-clarity, npc-ko-sync-soon,
  npc-ko-restore-pose, npc-ko-immune-and-door-event (13 of 13).
- FAIL: app-mode-exit.test.mjs: `Cannot find module .../utils/conditional-text.js imported from systems/apply-actions.js`.
  Not caused by this commit (it only added a `player-health.js` stub line). `apply-actions.js` has imported
  `conditional-text.js` since e366dbea8 and the test's stub folder never copies it. Pre-existing; the test needs that file stubbed or copied.
- Validator (`--no-graph --skip-ink`): 0 errors. Three `||` warnings (triggers[67], [71], [73]), see S1.

## Stage triggers

- **KO global written reliably.** `npc-hostile.js` sets `globalVarOnKO` in the KO path itself (writes `gameState.globalVariables`,
  broadcasts, emits `global_variable_changed:<name>` with `value: true`), after `requestSoon()`. Foes are leashed to the
  undercroft (the sim checks it), so a foe cannot be KO'd while the player is in another room. A respawn does not KO anything.
- **Persistence.** `lodge_ko_*` are ordinary client-writable globals (not server-owned), so they ride the normal sync; the KO itself
  is saved in `npcHostility` and a KO'd foe stays down on reload (`restoreHostility`, `resetHostilesForRespawn` skips `isKO`).
  A trigger's fired flag is written (`writeGlobal`) before its actions and in the same sync, so a reload cannot leave a stage
  half-run in a way that skips it: either the KO and the fired flag both persist or neither does.
  `resetHostilesForRespawn` also resets wounded foes to full HP, so the Dreamer cannot be chipped away across respawns.
- **Pairing logic is right.** `door_1` and `door_2` each require the other's KO global; whichever KO comes last fires, the other's
  condition fails without consuming its `once` (the fired key is written only after the condition passes). Same for `fig_1` and
  `fig_2`; `fig_1` carries `deduction_missed < 2 || ko_figure_2`, so missed = 1 needs only one figure.
- **Server globals reach the client.** `deduction_missed`, `eh_end_a/b` and `lodge_stair_held` are server-written, returned in
  `serverGlobals` on the Finish answer, and `client_visible_global?` does not hide them. The client triggers can read them.
  The triggers never write `lodge_stair_held` (the sim checks it; it is server-owned via onClose).
- **No early entry.** The undercroft is locked until `lodge_gone_below`, the last onClose action, so `t_lodge_stage_open` cannot fire
  before `lodge_stair_held` is set. A stage cannot be spent early.
- **Overlap.** By the stairs, no two stages overlap: each reveal waits on the previous clear. By the **sea door** they do overlap in
  one respect (S2). `stage_open` fires on arrival, so the circle is revealed at once, and with `deduction_missed` = 0 the backfire
  figures come in the same moment. The two doormen are still alive and hostile 4.9 tiles from the sea door (aggro 3.5); they are
  "skipped" only if the player does not drift west.
- **`||`.** `evaluateActionCondition` splits on `||` then `&&` (global-condition.js, header comment); `scenario-triggers.js` calls
  it for the trigger condition and `apply-actions.js` for each action condition. The three validator warnings are the generic
  "most evaluators do not support `||`" line; this evaluator does. Confirmed in code and by the sim, which uses the same function.
  `<` is in the grammar too.

### Findings

- **S1 (low).** Stage globals are not re-derived on load, so if a respawn or reload happens between the last doorman's KO and the circle
  reveal, nothing is lost (both flags persist together). Fine as built; no change needed.
- **S2 (medium, design/sim).** Sea door: the doormen are not removed, only bypassed. A player who fights the circle near x < 7 can wake
  them (3.5 tiles from (4.6, 4.6)), and then four foes are on the player, which is the pile-up the staging was built to avoid.
  Options: also hide the doormen by sea (`reveal_hostiles` has no hide twin, so instead place the doormen outside the sea-side fight,
  or set `lodge_stair_held` false when `eh_by_sea`), or accept it and say so in the plan.
- **S3 (low).** On the stairs route the circle's figures are revealed 1.4 to 2 tiles from the dead doormen and the player, with
  `chaseSpeed` 100 and aggro 6 tiles: contact is immediate. The light dip and hint tell, but there is no walk-in gap. `fig_2` at
  (5.0, 6.6) and `backfire_a` at (6.8, 6.0) are 2.2 and 1.6 tiles from the sleeping Dreamer at (7.0, 7.6), inside its 3-tile wake: a
  player knocked back south-east during stage 2 or 3 wakes the Dreamer early. The sim checks the doormen against the Dreamer's wake
  but not the figures.
- **S4 (low).** The Dreamer is not gated by the stages: a player can outwalk the doormen (100 vs 150) and run to it with them in tow.
  Soft staging by position; acceptable, but the plan should call it "met alone if you fight in order".

## Respawn change (`markRespawn`)

- Full health after Respawn was already the design (`playerHealth.reset()` then sync, m05 E6); the mark only makes the reload
  reliable when the sync is late. It is per game (sessionStorage value is the game id), set after the reset and before the sync
  and the reload (the HP test pins that order).
- **Heal by KO is not a new exploit.** It needs a hostile to KO the player, costs a reload and the KO screen, and resets every
  un-KO'd foe to full HP, while KO'd foes stay down. The only real gain is 60 to 100 HP, at the cost of the Dreamer's HP back to
  full if it was wounded. Not worth abusing.
- **M1 (medium, engine).** The mark is consumed only inside `restorePlayerHealth`, and `game.js` calls that only when
  `gameScenario.savedPlayerHealth` is present. The server withholds it when the saved HP is 0 (`games_controller.rb` ~455). If the
  KO's own sync saved 0 HP and the reset's sync did not land before the reload (the very race the change targets), the mark is
  **left in sessionStorage** and the next plain reload in that tab, at, say, 40 HP, gets full health once. That is the "reload is a
  free full heal" the m05 E6 rule closed. Fix: call `takeRespawnMark()` in `game.js` unconditionally at load (or call `restore`
  even with no saved HP). Add a test that a 0-HP save does not leave a mark behind. The current test covers the restore path
  and the order in the KO screen, not this wiring.
- **Other missions (m0x).** Their KO flow already reset, synced and reloaded; the change makes the reload ignore a stale save for
  that one reload. Nothing else in them reads the mark. The `app-mode-exit` stub is the only other file touched, and its failure
  is the pre-existing one above. A mark set for one game is cleared, not kept, when another game loads (tested).

## playerRegen override

Only `eh_lodge` declares `playerRegen` (grep of `scenarios/`); every other scenario resolves the engine defaults (10 s delay,
1 HP per 2 s, cap 50 %). The lodge numbers (6 s, 1 HP per second, cap 60 %) give a full cap in about 60 s of quiet. It applies for the
whole lodge game, not just the finale, but the lodge has no fights before Finish. Slight kiting cheese (foes are slower, so a player
can break off for 6 s) but the wave and the 3 HP/s ceiling make it modest.

## The sim test

- **Strong:** renders the real ERB, flips each switch, and runs a small model of the real trigger rules (once, `where`, condition,
  chained `set_global`) over every reachable run x end-a/b x stairs/sea (more than 100 cases). It checks the order of groups, the
  Dreamer count, declared stage globals, signposts, the stair arrival clearance (at least 4 tiles; doors 3; Dreamer at least 6 and at
  least wake + 1 from every readable object), the leash, and the damage arithmetic.
- **Weak (M2):** "at most two on the player" is checked as the **size of each revealed group**, never as who is alive at the same
  time. The model kills the whole previous group before the next one, so it cannot show S2 (sea door, doormen alive) or an
  overlap by position (S3). The sea case filters doormen out of the fight by assumption (`bySea && /doorman/`). Add a check that
  at any trigger firing, the number of revealed-and-not-KO'd hostiles within 6 tiles of the arrival point is at most two, and
  clearances for figures and backfire against the Dreamer's wake and the sea door.
- The 4-tile clearances are meaningful for the stair arrival and the doors, but figures and backfire are exempt from the wake test
  (they chase by design), and nothing checks the sea arrival against the doormen except the wake distance (4.9 against 3.5).

## Fun

The order is a good climax and it reads the player's choices: the doormen are the cost of the robes (a two-mistake tide), the circle's
figures are exactly the cultists they failed to name, the robes sent by a backfired favour come last (the favours "paid back"), the
sea door is a reward for finding it (Wrona's favour) that also tells them in a hint, and the Dreamer is met alone with a 2 s ring and a
3-tile wake. Each stage has a tell (light dip and a line) and costs under 30 HP by the arithmetic. Worries: S3's instant contact and
S2's sea-door pile-up are the two places where the staging can feel like the old burst; also a perfect case (no mistakes, no
favours) skips every stage and meets only the dim Dreamer, which is right.

## Recommendations

1. M1: consume the mark at load unconditionally in `game.js`; add a test.
2. M2: make the sim check simultaneous live hostiles near the player, including by the sea door.
3. S2: decide the sea doormen (keep as an option the player can fight, or park them out of reach) and say which in the plan.
4. S3: nudge `fig_2` and `backfire_a` at least 3.5 tiles from (7.0, 7.6) or reveal them with a short head start.
5. Fix the `app-mode-exit` test stub (copy or stub `utils/conditional-text.js`); not part of this change.
