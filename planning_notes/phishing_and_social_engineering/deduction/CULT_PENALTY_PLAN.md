# Cult penalty plan (owner answer sc3_favour_pull, 3 Dec 2026), rev 5

**Plan only.** Owner (`OWNER_ANSWERS_2026-12-03b.md`): "Rather than a cost of innocent favours, a more punishing penalty
for helping cultists. If they just guess incorrectly for every NPC, it should be practically impossible to win ... while an
action oriented player is free to skip some of this by guessing." And: "Getting calls wrong and seeing the doom/tide
progress should provide useful feedback." Lines re-read at `d2ba71560`
(the lodge file moves often; the numbers below are at that commit). `erb` = `scenarios/eh_lodge/scenario.json.erb`, `sc3` = `scenarios/showcase_deduction_favours/scenario.json.erb`.
Packets re-read every cited line before editing.

**Story wording:** new lodge strings take their final wording from `missions/DAGON_STORY_PLAN.md` §2.9. The fifth stage's
name is a placeholder until the owner answers: ERB local `fed_name`, written `{FED}` below (§2.9 C1 proposes "Father Dagon
in full flood"). Every string that names it reads the local.

## 1. Why the worst case is winnable today

- 2 cultists (Quayle, Oduya), 3 innocents (Menon, Wrona, Hargreaves). All-wrong caps the tide and meets the stands tier;
  the sim's ceiling is "at most one KO" (`lodge-tide-sim.test.mjs:1038`). Foes KO'd stay down; only Dagon resets, on a
  player KO. RECKLESS_1 won on the third try; HASTY_2 won by resting in the vestry (regen to 80 %, `fb_regen`, `erb:57`).
- Every way out of a hard fight is open: retry; rest upstairs; reload (a hurt hostile's HP is saved, `npc-hostile.js:20-40`;
  a ring's wind-up is not, `npc-area-attack.js:41`); shift-run at 225 px/s (`constants.js:39-40`, `player.js:1184`) against
  chases of 100 to 110; Q-block (a front hit does 20 %, `combat-config.js:38-45`, `npc-combat.js:340-349`); free punches
  through each 2 s ring wind-up (`npc-area-attack.js:28-33`); and any open minigame cancels a landing
  (`npc-area-attack.js:171`, `:392`; the lodge holds attacks while a confirm is open, `erb:5084`). A fight the player can
  win sometimes cannot be made "practically impossible" without closing all of these, and combat is being reworked.
- SC3 (FP-3, `7a17f4b34`) charges every favour the day pass. The owner reverses that.

## 2. What costs what (both routes)

**Verdict mistakes** V = `deduction_wrong_calls` + `deduction_missed` (a cultist vouched, or left unnamed at the close).
**Mistakes** M = V + `eh_end_a` + `eh_end_b` (a favour done for a cultist). Every NPC guessed wrong is V = M = 5.

| Act | Upstairs, at once | Below |
|---|---|---|
| Favour for an innocent | nothing (innocent favours have no `onBackfire`; SC3 drops the FP-3 price, §6) | nothing |
| Wrong name on an innocent | tide +27 (1.35 ft); that member stops helping | counts 1 |
| Vouch for a cultist | tide **+30** (was 27; 1.5 ft) | a robed figure; counts 1 |
| Cultist unnamed at the close | none (the close guard skips the list, `erb:4392-4394`) | a robed figure; counts 1 |
| Favour for a cultist | **no tide**: a rise at the hand-over would show guilt | backfire figure **50 HP / 4** (was 40 / 3); counts 1: a favour weighs as much as a wrong name |
| A right name | **no tide** (owner question iv): today `right_call` +1 shows a rising "+0.1 ft" pill on a correct call | one fewer voice |
| M >= 5 | the rite confirm warns (§5) | **the fed stage**, by route (§3) |

**Tide.** Only wrong names and vouches move it (start 23; drift's own rise at most 12; `word_out` 3; `right_clear` -3; no
`right_call`). Counting only those **tide-bearing mistakes** T: T = 1 reaches at most 23 + 30 + 12 + 3 = **68**, two under the
robes (70); T = 2 is **74 to 98** (74 when the remaining innocents were cleared first, e.g. 23 - 9 + 60; 98 for two vouches
with full drift and `word_out`): always the robes, never the rite; T = 3 is **at least 104** (23 - 6 + 87, 23 - 3 + 84, or
23 + 81), so it always reaches the rite; the old "98, rite never offered" row goes. An unnamed cultist adds no tide, so
1 wrong + 1 unnamed is at most 65, and M >= 5 does **not** imply the rite (1 wrong + 2 unnamed + 2 favours is M = 5 at 65 or
less, under the robes). So everything below that depends on M reads `lodge_fed`, never the tide.

## 3. The fed stage: two routes (owner question ii)

**Route A, a certain, short narrative loss (recommended).** At M >= 5 the rite is complete and cannot be stopped.
- `onClose` sets `lodge_fed` (server) and reveals `ded_l_manifest_fed`: {FED} at Dagon's post, **not hostile** (no
  `behavior.hostile`: no fight, no ring, no KO). A reveal of a non-hostile NPC only shows it (`npc-behavior.js:466-540`
  turns hostile only an NPC marked to start hostile; nothing listens for the `npc_became_hostile` that `apply-actions.js:833`
  emits), so no threat music and no health bar. Only the four Dagon tiers' `globalVarOnKO` write `lodge_dreamer_down`
  (`erb:3180`, `:3199`, `:3218`, `:3237`), and their rows are gated, so the gate (`authVar`, `erb:3293`) stays unarmed:
  "NOT ARMED" is the true answer. No crowd: every doorman, figure and backfire row and stage trigger is gated (§4).
- **The scene** (`t_lodge_fed_scene`, `room_entered:lodge_undercroft`, condition `globalVars.lodge_fed === true &&
  globalVars.lodge_fed_below !== true`, so it plays once even if the player steps out and back; the sea door is the same
  room and the same trigger): a `lighting_dip`, the cause line (§4), then `set_global lodge_fed_below`, synced at once
  (`syncSoon`, E-A1). The handler's line is spoken, so it lives in ink: a new mapping on `ded_l_handler`,
  `global_variable_changed:lodge_fed_below`, `value === true`, `onceOnly`, `sendTimedMessage` (1500 ms, "It's done. Get
  out of there.", `targetKnot: fed_below`), whose knot in `ded_l_handler.ink` carries the voiced line. A timer `lodge_fed_end_t` (`startOnGlobal:
  lodge_fed_below`, 8000 ms, wall time; resumed after a reload, `scenario-timer-dispatcher.js`) sets `lodge_lost`; a trigger
  `t_lodge_fed_lost` on `global_variable_changed:lodge_lost` completes `lodge_rite_lost` (E-A1). The LOST credits roll (§4).
  About ten seconds from the stair to the credits. A reload before `lodge_fed_below` reached the server waits for the next
  descent (the player wakes upstairs), which is fine.
- Eerie and fair: the player was told at the briefing, at every favour ask, at every vouch and at the rite confirm (§5) what
  mistakes do; the scene names each of theirs; the debrief and credits name them again.
- Why: no combat number matters, so the combat rework cannot reopen it. Ring timing, aggro geometry, the minigame cancel and
  the sea-door distance are moot: there is no chance to take. The fed NPC is not a hostile, so the hostile-only sim checks
  (`lodge-tide-sim.test.mjs:899`, `:907-919`, `:927`) are unchanged; the other test edits are in §8.

**Route B, a numbers wall you might beat.** At M >= 5 {FED} is fought, and one life should not beat it.
- Stats: maxHP 400, attackDamage 8, `fightStyle: "guarded"` (guards between swings at 20 %, armoured wind-up, 1000 ms
  recovery, `fight-styles.js:33-40`), an **unblockable** swing (E-B2), `chaseSpeed` 240 (above shift-run 225), ring radius
  2, 2 rings, damage 15, cooldown 7000, wind-up 2000. Revealed by the last stage trigger (after the circle and the favours'
  figures are down, or at once if there are none), then `aggroDistance` 480 px: engaged across the whole room. The crowd as
  today, with backfire 50 / 4. `globalVarOnKO: lodge_dreamer_down` (a client write, best effort, as for every tier).
- **Retry loops closed:** E-B1 `recoverOnDisengage: { afterMs: 4000 }` (back to maxHP after 4 s with no chase and no hit,
  checked every tick, not only inside aggro range), and such a hostile never records `hp` for reload. A KO resets it
  already. Kiting is closed by the chase speed, resting by E-B1, reloading by E-B1's no-record rule.
- **Maths**, in `dreamerCost`, read from `combat-config.js` and `fight-styles.js`, so the combat rework fails the test and
  forces a retune: combo jab 10 / 400 ms, jab 10, cross 25 / 1100 ms, about 21 to 24 dps; against the guard, about 14.5 dps
  perfect and 10 at 70 %. Kill time 28 s and 39 s; unblockable melee at 4 HP/s takes **110 HP perfect** (every ring dodged)
  and **157 realistic**, plus rings. Over the 100 HP bar either way; "might beat" is the knockback and minigame margin.
- Partial health (owner `lodge_solved_finale`): the bar's reference max is the fed 400, so stands (160) shows 40 %.
- Pull out: a top-level trigger `t_lodge_fed_ko` on `player_ko`, condition `lodge_fed === true`, sets `lodge_fed_ko`; a
  timer (`startOnGlobal`, 3000 ms) rings the handler, whose new knot offers "Go again" or "Pull out" (`#ending_confirmed`,
  then `lodge_rite_lost`). Not on boot or `room_entered` (the vestry is the respawn room and may not fire). Option (c): a
  "Pull out" button on the KO card (engine).

## 4. Data changes (lodge)

- ERB switches beside `fb_*` (`erb:43-57`): `cp_route` ("A", "B", or `nil` for today), `cp_fed_at = 5`, `cp_vouched = 30`,
  `cp_backfire_hp = 50`, `fed_name`; `fb_backfire_damage` 3 -> 4. `doom.sources.vouched` (`erb:5100`) reads `cp_vouched`;
  the `onRightGuilty` doom_add (`erb:4386-4388`) and the `right_call` source go.
- `ded_l_manifest_fed` after `ded_l_manifest_stands` (`erb:3228-3246`): hidden, `displayName` from `fed_name`; Route A no
  `behavior.hostile`, Route B the stats in §3.
- Declare `lodge_fed`, `lodge_fed_below`, `lodge_lost` (and Route B `lodge_fed_ko`) as false in `globalVariables`.
- `onClose` (`erb:4520`), before the Dagon rows: ERB-generated `set_global lodge_fed` rows, one per minimal M >= 5 (w3 m2;
  w3 m1 + a or b; w2 m2 + a or b; w3 m0, w2 m1, w1 m2 + a and b), e.g. `globalVars.deduction_wrong_calls >= 2 &&
  globalVars.deduction_missed >= 2 && globalVars.eh_end_a === true` (server-run; `lodge_fed` joins the server-written
  globals, `deduction_case.rb:318-327`, and is server-owned, `game.rb:207`).
- **Gated on `lodge_fed`.** In `onClose`: the four Dagon rows (`erb:4534-4537`), every "Below" hint after them (including
  "The chant is thin and ragged" on `deduction_missed === 0`, `erb:4539`, which a w3 m0 + a + b fed case would match), the
  doorman reveal, the `lodge_stair_held` row and the stair and sea-door hints (`erb:4548-4550`). At **trigger level**:
  `t_lodge_sea_hint` (`erb:6578`; "the chanting ... faces the other way" is wrong after the rite; its fed variant, "The steps
  are wet and narrow. Below, the chanting has stopped."), `t_lodge_stair_wake` (`erb:6591-6599`), every `t_lodge_stage_*`
  (`erb:6613-6691`: open, door_1, door_2, circle, fig_1, fig_2, sent). `t_lodge_go_down` (`erb:6601-6612`) is gated **row
  by row** on its ward and arrival hints, so `lodge_find_gate` still completes with the gate tip. A condition with `||`
  becomes `globalVars.lodge_fed !== true && a || globalVars.lodge_fed !== true && b` (`&&` binds first; no parentheses in
  the grammar). `t_lodge_stage_door_1` has no condition key when `fb_doormen` is 1 (`erb:6626`), so the ERB always writes
  one: `lodge_fed !== true`, plus `&& lodge_ko_doorman_2 === true` when there are two. In Route B the last stage reveals the
  fed tier instead of ending the staging.
- Task `lodge_rite_lost` in `lodge_stop_the_rite`: manual, `optional: true`, `status: "locked"` (hidden from the panel, so a
  winner never sees it), with the E-A1 keys `requireServerGlobal: lodge_fed`, `skipsOnComplete: [lodge_find_gate,
  lodge_close_gate]`, `endingCheck: false`, `scored: false`, `conclusionCredit: false`.
- The conclusion aim's `conclusionScreen` (`erb:5460`) keeps its opts and gains `deferToMusic: true` (E-A1): when a music
  event owns the ending (the win's `lodge_ending`, `erb:3328-3335`, or the LOST event), a `missionConcluded` answer does not
  open the aim's own screen, so neither "CLOSED" over LOST nor a bare "MONITORING" visualiser can show, whichever of the
  task answer and the credits' `/conclude` lands first.
- Music event on `global_variable_changed:lodge_lost`, condition `value === true && globalVars.lodge_fed === true` (as the
  win event checks `value === true`), `outcome: "active"` (so THREAT reads ACTIVE in red, `credits-theme.js:224-240`; a
  header without FAILED would read CONTAINED), its own `headerText` (§2.9 wording; draft "THE RITE WAS FINISHED"),
  `statusText` "LOST", `caseClosedLine: false` (E-A1: no "Case closed. Exit when you're ready." appended,
  `conclude-mission.js:231`), a `closingCard` (C7 "The rite was finished. {FED} took the lodge and everything in it.") and
  the per-member credits lines.
- The cause line, one hint per mistake in `t_lodge_fed_scene` (Route A) or on the fed reveal (Route B), built by ERB from rows
  for all five suspects so the shipped data is the same whatever the truth: C6 "Dagon has fed on every mistake tonight:"
  then, in board order, "Tomasz Wrona, named for nothing." (`deduction_outcome_ded_l_wrona === 'wrong_guilty'`), "Delphine
  Oduya, vouched for.", "Prof. Harriet Quayle, never named.", "Prof. Harriet Quayle's cane, fetched." (`eh_end_a`),
  "Delphine Oduya's umbrella, fetched." (`eh_end_b`). At most seven short lines.
- All new triggers are top-level `triggers` with ids (`t_lodge_fed_scene`, `t_lodge_fed_lost`, Route B `t_lodge_fed_ko`).
  The one new `eventMapping` (the handler's `fed_below` message) is appended **last** in `ded_l_handler`'s list, so no
  existing index moves; run `tools/check_mapping_index_drift.rb` after the edit.
- Text fixes: the brief and `briefText` (`erb:59`, `:4384`, kept identical) say "comes in even faster" (not "just as fast")
  and add C2; the backfire hint (`erb:6687`) adds "and each one weighs on the circle like a wrong name"; in Route B the
  stair hint's "step back into the vestry" (`erb:4549`) gets a fed variant ("He'll be whole again when you come back.").

## 5. Player-facing feedback

**Before the choice (identical for every member, so no guilt leaks).** The brief sentence (C2). Every favour ask in the five
inks (`ded_l_<s>.ink:132-142`), every time: "Think before you fetch it. A favour for one of the circle weighs below as much as
a wrong name." The vouch confirm adds "the tide comes in harder than for a wrong name." Both rite-confirm variants add the
same C9 sentence, "Every mistake tonight is down there with Dagon." Route A adds, to the handler's "ready to go below"
warning, the same sentence for everyone: "Make too many mistakes tonight and there'll be nothing left to stop." Known gap, as
today: `eh_end_a` and `eh_end_b` reach the client at the favour (`game.rb:244-252`), so devtools could read guilt; play cannot.

**At each call** (`verdictBeat: "ink"`). One Narrator line per outcome in the chat, naming the person and the move; the
gauge's delta pill shows the amount at once (quiet sources still emit `doom_changed`, `doom-bar.js:264`; the pill rounds to
tenths, `doom-bar-ui.js:53-64`, so -3 reads "−0.2 ft"):
- `right_clear` "<Name> is not one of the circle. The water draws back a little."; `right_guilty` "<Name> is one of the
  circle. One fewer voice at the rite." (no tide, so no pill)
- `wrong_guilty` "<Name> was never one of them. The circle has heard, and the tide jumps over a foot."
- `missed_guilty` "<Name> is one of the circle, and you've just vouched for <Name>. The tide jumps a foot and a half."
- Capped variants, captured before `#verdict` as `tide_capped` is today (`ded_l_quayle.ink:183`, `:196-199`):
  `wrong_guilty` "...The water can't rise any higher, but the circle has heard."
- **Marks speak once, in the mark toast, not the beat** (the toast also covers fight, KO and `word_out` crossings). The
  toasts carry the legend: stirs "Your handler: \"Past the wave on your gauge. The tide's turned early: Dagon wakes
  stronger.\"" (C8's words move here); robes "...Past the eye: robes on the vestry stairs now."; rite, new, "...The skull: the
  rite has begun." `foldMarks` keeps one toast per update.

**The gauge legend** (HASTY_2). Mark labels carry the consequence, shown on the card and tooltip (`doom-bar-ui.js:235, 266`):
"Wave, 2.5 ft: the circle stirs (Dagon wakes stronger)", "Eye, 3.5 ft: robes on the stair", "Skull, 5.0 ft: the rite
begins". `doom.description` per C3. The handler's briefing names the three glyphs (C10). E-CP2 only if L5 finds the pill
hidden under the chat.

## 6. SC3

SC3 grades every name at one final call, so guessing all wrong already loses; the change is the favour price.
- Wren's `reward` (`sc3:1566-1584`): drop `set_global sc3_pass_off` and `revoke_card sc3_it_card`. Her `onBackfire`
  (`sc3:1585-1595`, never runs) **gains** `set_global sc3_pass_off`, so both askers name the same server globals (R4-m1).
- Pike: the two actions move to the front of his `onBackfire` (`sc3:1623`). The van timer is unchanged.
- HaX's mappings keep their slots; only text changes, in place. The door mapping (`sc3:601-609`) loses "but costs the
  pass" ("An offer's quicker."). The three `sc3_pass_off` mappings (`sc3:659-686`) keep their role-neutral text ("You're in on
  a member's say-so, so building IT cancelled your day pass..."). No mapping is added or removed; run
  `tools/check_mapping_index_drift.rb` after the edit anyway. The inks' price lines and the confirm clause go; Wren's debrief
  notes drop the pass sentence.
- **The tell (owner question iii).** A price on the guilty asker's favour only is a guilt signal, which FP-3 was built to
  remove (`SC3_FAVOUR_PULL_PLAN.md:40`, `:263-264`). It lands in the same second as the torn pages and the walk-out, which
  already show it, so it adds no knowledge; a player who checks first never sees it.

## 7. Engine (opt-in only; absent means today)

- **E-A1 (both routes)**, `game.rb` `complete_task!` (from `:5903`), scoring and `objectives-manager.js`:
  - `requireServerGlobal: <name>`: refused unless `server_owned_global_name?(name)` (`game.rb:207`) at run time **and** the
    stored value is true; the validator flags a name no server list writes. A `locked` task carrying it may be completed.
  - `skipsOnComplete: [ids]`: trusted skips after the completion, read only from `scenario_data`; the conclusion aim then
    completes with gaps inside `skip_task!` (`game.rb:7810-7837`). The answer returns `skippedTasks`, and
    `objectives-manager.js` applies them as the verdict path does (`deduction-runtime.js:402`), so the panel never shows the
    gate tasks as active.
  - `endingCheck: false`: `ending-check.js` shows no "You have done what the mission needs" warning for that task.
  - `scored: false`: left out of `total_tasks` (`set_scoring_totals`, `game.rb:8401-8407`) and never added to
    `tasks_completed` (`:6030`), so a winner's maximum stays 100.
  - `conclusionCredit: false`: once this task is completed, the aim that holds it never adds to `objectives_completed`,
    whichever path completes the aim (the skip inside `skip_task!`, a later `complete_task!`, or the check in
    `conclude_mission!`), and whichever order the credits' `/conclude` and the task answer arrive in (the credits post
    `/conclude` themselves, `scenario-music-events.js:251-360`, and `concludeRequires: {}` is trusted, `game.rb:8634-8664`).
    The score is recomputed at whichever of the two lands last.
  - `refuseWhenServerGlobal: <name>` (recommended): while that server-owned global is true, `complete_task!` refuses the
    task, and so does an untrusted `skip_task!` (`game.rb:6055`, reached from `/skip_task`, `games_controller.rb:2508`); a
    trusted skip (the `skipsOnComplete` of the LOST path) still runs. The lodge puts `refuseWhenServerGlobal: lodge_fed` on
    `lodge_close_gate`.
  - `syncSoon: true` on a client `set_global` action: the action asks `stateSync.requestSoon()` (as `reveal_hostiles` does,
    `apply-actions.js:835`).
  - Client: `conclusionScreen.deferToMusic: true` (`objectives-manager.js` `handleMissionConcluded`, from `:897`) and a
    music event's `caseClosedLine: false` (`scenario-music-events.js:78`, `:323`, around `withCaseClosedLine`).
- **E-B1 (Route B)** `behavior.hostile.recoverOnDisengage: { afterMs }` in the `npc-behavior.js` update loop (not the chase
  branch at `:1210-1222`), and `npc-hostile.js` `recordHostility` skipping `hp` for such an NPC; `parseConfig` copies it.
- **E-B2 (Route B)** `behavior.hostile.unblockable: true`: the block check at `npc-combat.js:340` is skipped.
- **E-CP2 (only if L5 fails)** `doom.deltaHold: "conversation"`. Every key: schema, README line, validator check.

**Forgery limits (best effort, under the cheat policy).** Honest play always loses at M >= 5. A devtools player can still
reach an end: `/conclude` is open to any client (`concludeRequires: {}` is trusted), and `lodge_find_gate` is a client-trusted
manual task. `requireServerGlobal` guards only the loss, and forging `lodge_lost` only loses one's own game. With
`refuseWhenServerGlobal` on `lodge_close_gate` (completion and untrusted skip both refused), the conclusion aim cannot
complete, so a forged end scores at most **65** (five tasks, Members' Night only); without it, a forged skip gives 80 and a
forged gate press 90. Nothing beyond that is worth more engine.

**Score** (`scoring: "tasks"`, `mission.json:7`; raw = 70 x tasks / 7 + 30 x aims / 2, `game.rb:92-94`, with
`lodge_rite_lost` out of the count): every call right and the gate closed **100**; a win with the case lost **90**; Route A
LOST with the four tasks every loser has (answer, read, ready, go down) and only Members' Night credited **55**, or **65**
when the gate tip or touching the gate in the 8 s (`t_lodge_gate_found`, `erb:6693`) completed "Find the tide gate". A gate
press after the skip cannot re-complete `lodge_close_gate` (`refuseWhenServerGlobal`). Hacktivity may own the score
(`host_owns_score?`, `game.rb:102`); owner question (i).

## 8. Tests and live proofs

**Sim** (`lodge-tide-sim.test.mjs`): vouched 30 and no `right_call` in every row; the EH_LODGE_PLAN 10.1 table re-printed;
bounds on tide-bearing mistakes T: T = 1 <= 68, T = 2 74 to 98 with the robes, T = 3 the rite. New: (a) the `lodge_fed` rows
equal a brute force over all (w, m, a, b) at >= 5, none at 4; (b) over every (w, m, a, b, solved, latches) combination,
**exactly one** Dagon row matches, and with `lodge_fed` no doorman, figure, backfire, stair, sea or "Below" row or hint and
no `t_lodge_stage_*`, `t_lodge_stair_wake`, `t_lodge_sea_hint` or arrival hint fires (each at its trigger condition and its
action condition, with `fb_doormen` 1 and 2); (c) every all-wrong order, with 0 to 2 cultist favours, gives `lodge_fed`;
(d) the backfire stage bound becomes `< 35` (34.3), the others stay `< 30`, the stands ceiling 126.5 + 15 = 141.5 stays
under two bars; (e) no item in the lodge heals; (f) `cp_route = nil` renders today's data.

**Existing tests that change.** `allRuns` (`:258-275`) includes every all-wrong run, so each test that walks it takes a fed
branch (when `g.lodge_fed`: only the fed reveal, no crowd, no stair latch):
- `:314-317`: `TIER_ROWS` (`:122`) gains the `lodge_fed !== true &&` prefix on the four tiers and a fed row; the
  EH_LODGE_PLAN 10.2 table prints the same strings (CP-S edits both).
- `:376-382` (`runOnClose` over every run): a fed run reveals `[ded_l_manifest_fed]`, no doormen, and `lodge_stair_held`
  stays false; the rest as today.
- `:806-825` (staged finale over `CASES`) and `:838` onward (walking past, over `CASES`): a fed case expects `groups` `[]`,
  the one fed NPC, peak 0, and `patrolling` `[]` by stair and by sea (`t_lodge_stair_wake` is gated).
- The hand-built rite cases take `{ ...rite.globals, deduction_missed: 2 }`, but the first rite run has three wrong names, so
  that is V = 5 and fed. A helper `riteBase(extra)` returns `{ ...rite.globals, deduction_wrong_calls: 0, ...extra }` (the
  latches kept, M = 2 plus favours, so never fed), and each case is rebuilt on it: p5 and the sea case (`:826-835`), the
  walk-past gap (`:853-856`), the fewer-switches cases x, y and z (`:868-872`) and the S2 sea hold (`:947-950`). Each gains a
  fed sibling on `{ ...rite.globals, deduction_missed: 2 }` asserting the fed branch (no groups, no patrol, peak 0).
- The tide-bound tests (`:282-304`) count tide-bearing mistakes T (wrong + vouched; the sim's `mistakes` becomes T, unnamed
  cultists a field of their own): `:282` one mistake at most START + 30 + 12 + 3 = 68 (was 67 with `right_call`); `:288`
  two at most 98 (was 94); `:293` inverts: two mistakes never sit under the robes, the lowest is 74 (was 68, robes
  latched); `:298` inverts: three always reach the rite, the lowest 104 (was 94, and 98 falls first without the rite);
  `:303` three wrong names reach at least 104 (was 94).
- `:497` counts 11 undercroft NPCs; `:504` takes the fed NPC as an `onClose` reveal in Route A (a staged one in Route B);
  the name pattern at `:505` takes `fed_name`.
- Route A only: the fed NPC has no hostile block, so `:899` (10 hostiles), `:907-919` and `:927` are unchanged. Route B
  only: `:899` counts 11; the fed tier joins the staged skip at `:907` and is exempt from the manifest spacing at
  `:913-919` (its 480 px aggro is meant); `:927` becomes per tier, every foe under 150 except the fed tier, which must
  exceed 225; and `dreamerCost` with block, combo pace, guard and wind-ups read from the configs is > 100 perfect.

**Grep test:** no m01-m10 scenario uses an E-A1 or E-B key. **Engine:** a Rails test, a JS test and a focused scenario per
E-A1 key: a forged `lodge_fed` sync write and a non-server global both refused; a winner's total unchanged; the conclusion
aim's share withheld in both arrival orders; the locked task hidden in the panel; `skippedTasks` applied;
`refuseWhenServerGlobal` refuses completion and an untrusted skip while the global is true, lets a trusted skip run, and
allows both while it is false, in Route A and Route B data; `syncSoon` requests a sync only when set, an existing
`set_global` is unchanged, and no state is added; `deferToMusic` opens no aim screen in either order; `caseClosedLine: false`
drops only that line. E-B1 the same (leaving the room, ending the chase inside it, and a reload each restore max HP).

**Live** (Haiku, one game at a time). L-A1 all-wrong, by stair and by sea door: the gate says "NOT ARMED"; the scene and
cause lines show once, also after stepping out and back; the handler's `fed_below` line is voiced; the end screen reads the
LOST header, "LOST" and THREAT ACTIVE in red, with no "Case closed" line, never "CASE CLOSED" or the theme default, in **both
race orders** (the task answer before the credits' `/conclude`, and after); a forged gate press and a forged skip are
refused; a reload mid-scene still ends LOST; a reload after shows the ended game; the score equals the §7 figure for the
tasks that game completed. L-W the win, in both race orders: "CASE CLOSED" / "CLOSED" from the `lodge_ending` event, never a
bare "MONITORING" visualiser. L-B1 a perfect bot (blocks, punches every opening, dodges rings, shift-runs) never wins in three lives. L-B2 hurt
it, then reload (also mid-wind-up), rest in the vestry, or disengage in the room: 400 each time. L3 four mistakes: won (KOs
allowed). L4 careful: dim. L5 every beat and toast shows once, thresholds arrive before the ink resumes, the legend is on
the card, the pill is visible during chat. L6 SC3 bridges `-checked`, `-late` (Wren: the pass still works), `-backfire`
(Pike: pass dead, pages torn), `-declined`.

| Packet | Model | Owns | Depends |
|---|---|---|---|
| CP-T text | opus55 | `handovers/CP-T_lines.md` (§2.9 strings plus the rest) | owner (ii) |
| CP-E engine | Sonnet | E-A1; E-B1 and E-B2 if Route B; tests, schema, README | owner (ii) |
| CP-D lodge data and inks | Sonnet | `erb`, the six lodge inks and `.json` | CP-T, CP-E |
| CP-S sim and plan tables | Sonnet | `lodge-tide-sim.test.mjs`, EH_LODGE_PLAN 10.1/10.2 | CP-D |
| CP-3 SC3 | Sonnet | `sc3`, SC3 inks, bridges, case sheet §19 note | CP-T, owner (iii) |
| CP-L live, CP-R review | Haiku, opus55 | scratch logs, `reviews/CULT_PENALTY_R4.md` | all |

Then top up TTS for the new lines (tts-audio skill).

## 9. Owner questions

- **(ii) How should every-call-wrong end?** **(A) A certain, short narrative loss at M >= 5:** the rite is already
  complete when the player goes below; a ten-second told scene names every mistake, then LOST. No fight, no chance.
  **(B) A numbers wall you might beat:** a 400 HP {FED} that a single life should not beat, with the retry loops closed by
  two new engine keys and the numbers to be retuned after the combat rework. **Recommend A:** fair because it is told at
  every step, light, and untouched by the combat rework.
- (i) **Does LOST count as finished on Hacktivity?** (a) It concludes the game (shown as ended on reload), scored 55 to 65
  against 90 to 100 for a win. (b) It ends without concluding (needs a new status). **Recommend (a).**
- (iii) **SC3: a price on the guilty asker's favour only?** (a) Yes, since the backfire shows guilt in the same second. (b) No
  price at all. **Recommend (a).**
- (iv) **Should a right name raise the tide?** (a) No: drop `right_call`. (b) Keep +1. **Recommend (a).**
- (v) **Where the fed stage starts:** M >= 5 (recommended; every-call-wrong always meets it) or M >= 4.
