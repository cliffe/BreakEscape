# Cult penalty plan (owner answer sc3_favour_pull, 3 Dec 2026), rev 2

**Plan only.** Owner (`OWNER_ANSWERS_2026-12-03b.md`): "Rather than a cost of innocent favours, a more punishing penalty
for helping cultists. If they just guess incorrectly for every NPC, it should be practically impossible to win ... while an
action oriented player is free to skip some of this by guessing." And: "Getting calls wrong and seeing the doom/tide
progress should provide useful feedback." Lines re-read at `74db9059a`. `erb` = `scenarios/eh_lodge/scenario.json.erb`,
`sc3` = `scenarios/showcase_deduction_favours/scenario.json.erb`. Packets re-read every cited line before editing.

**Story wording:** new lodge strings take their final wording from `missions/DAGON_STORY_PLAN.md` §2.9 (Dagon, not the
Dreamer). The fifth stage's name is a placeholder until the owner answers: ERB local `fed_name`, written `{FED}` below
(§2.9 C1 proposes "Father Dagon in full flood"). Every string that names it reads the local.

## 1. Why the worst case is winnable today

- 2 cultists (Quayle, Oduya), 3 innocents (Menon, Wrona, Hargreaves). All-wrong caps the tide and meets the stands tier;
  the sim's ceiling is "at most one KO" (`lodge-tide-sim.test.mjs:1032-1047`). Foes KO'd stay down; only Dagon resets, on a
  player KO. RECKLESS_1 won on the third try; HASTY_2 won by resting in the vestry (regen to 80 %, `fb_regen`, `erb:57`).
- Every way out of a hard fight is open: retry; rest upstairs; reload (a hurt hostile's HP is saved, `npc-hostile.js:20-40`);
  shift-run at 225 px/s (`constants.js:39-40`, `player.js:1184`) against chases of 100 to 110; Q-block (a front hit does
  20 %, `combat-config.js:38-45`, `npc-combat.js:340-349`); free punches through each 2 s ring wind-up
  (`npc-area-attack.js:28-33`). A numbers wall must close all of these while combat is reworked (combat plan rev 2).
- SC3 (FP-3, `7a17f4b34`) charges every favour the day pass. The owner reverses that.

## 2. What costs what (both routes)

**Verdict mistakes** V = `deduction_wrong_calls` + `deduction_missed` (a cultist vouched, or left unnamed at the close).
**Mistakes** M = V + `eh_end_a` + `eh_end_b` (a favour done for a cultist). Every NPC guessed wrong is V = M = 5.

| Act | Upstairs, at once | Below |
|---|---|---|
| Favour for an innocent | nothing (lodge as today; SC3 drops the FP-3 price, §6) | nothing |
| Wrong name on an innocent | tide +27 (1.35 ft); that member stops helping | counts 1 |
| Vouch for a cultist | tide **+30** (was 27; 1.5 ft) | a robed figure; counts 1 |
| Cultist unnamed at the close | none (the close guard skips the list, `erb:4341-4343`) | a robed figure; counts 1 |
| Favour for a cultist | **no tide**: a rise at the hand-over would show guilt | backfire figure **50 HP / 4** (was 40 / 3); counts 1: a favour weighs as much as a wrong name |
| A right name | **no tide** (owner question iv): today `right_call` +1 shows a rising "+0.1 ft" pill on a correct call | one fewer voice |
| M >= 5 | the rite confirm warns (§5) | **the fed stage**, by route (§3) |

**Tide** (start 23; drift's own rise at most 12; `word_out` 3; `right_clear` -3; no `right_call`). One verdict mistake:
at most 23 + 30 + 12 + 3 = **68**, two under the robes (70): it stirs, never the robes. Two: **74 to 98** (74 is two
mistakes after every remaining innocent was cleared, e.g. 23 - 9 + 60; 98 is two vouches with full drift and `word_out`):
always the robes, never the rite. Three: **at least 104** (23 - 6 + 87, or 23 - 3 + 84, or 23 + 81), so three verdict
mistakes **always** reach the rite; the old "98, rite never offered" row goes. **M >= 5 does not imply the rite**: 1 wrong
+ 2 unnamed + 2 favours is M = 5 at 62 or less. The stage rows (§4) read `lodge_fed`, never the tide, for the fed stage.

## 3. The fed stage: two routes (owner question ii)

**Route A, the narrative loss (recommended).** At M >= 5 the rite is complete. No numbers fight.
- `onClose` sets `lodge_fed` (server). Below, {FED} stands at Dagon's post: `chaseSpeed` 0, `attackDamage` 0, one
  `areaAttack` (radius 4.5 tiles, covering the gate wheel 4.2 tiles away; wind-up 2000; cooldown tuned live; damage 1; no
  `blockedBy`). No crowd: the doorman, figure and backfire rows gain `&& globalVars.lodge_fed !== true`.
- **The one chance**, said on arrival (hint): "The rite is done and the water is coming through the font. Close the tide gate
  before the flood clock runs out. One touch of the flood and it's over." A HUD timer `lodge_flood_t` (`scenario-timer.js`,
  60 s, `startOnGlobal: lodge_fed_below`, set by a trigger on entering the undercroft with `lodge_fed`). The gate is armed
  for this stage (§4). The sea door comes in nearer the gate, so a player who kept Wrona's goodwill has better odds.
- **LOST** when a ring lands (an `eventMapping` on `hostile_area_wave:ded_l_manifest_fed` with `data.outcome === 'hit'`
  sets `lodge_swept`) or when the timer fires. Either completes `lodge_rite_lost` (E-A1), which the server accepts only with
  its own `lodge_fed`; the game concludes with the gate tasks skipped; the credits show LOST (§4).
- Why: it does not rest on HP, damage, block or combo numbers, which the combat rework will move; only ring geometry and
  walking speed. Every foe stays slower than the player, so `lodge-tide-sim.test.mjs:927` (`chaseSpeed < 150`) holds as it
  is. It is short, told up front, and light. Odds tuned in live L-A1: a learnable ring rhythm, one attempt, a human making it
  rarely (target under one try in four by the stair).

**Route B, the numbers wall.** At M >= 5 {FED} is fought, and one life cannot beat it.
- Stats: maxHP 400, attackDamage 8, `fightStyle: "guarded"` (guards between swings at 20 %, armoured wind-up, 1000 ms
  recovery, `fight-styles.js:33-40`), an **unblockable** swing (E-B2), `chaseSpeed` 240 (above shift-run 225),
  `aggroDistance` 480 px (the whole room: engaged everywhere once woken), ring radius 2, 2 rings, damage 15, cooldown 7000,
  wind-up 2000. The crowd as today, with backfire 50 / 4.
- **Retry loops closed:** E-B1 `recoverOnDisengage: { afterMs: 4000 }` (back to maxHP after 4 s with no chase and no hit,
  checked every tick, not only inside aggro range), and such a hostile never records `hp` for reload. A KO resets it
  already. Kiting is closed by the chase speed, resting by E-B1, reloading by E-B1's no-record rule.
- **Maths**, in `dreamerCost`, read from `combat-config.js` and `fight-styles.js` so a combat rework fails the test and
  forces a retune: combo jab 10 / 400 ms, jab 10, cross 25 / 1100 ms, about 21 to 24 dps; guarded gives full damage only in
  its recovery and the ring wind-ups, 20 % otherwise: about 14.5 dps perfect, 10 at 70 %. Kill time 28 s perfect, 39 s
  realistic; unblockable melee at 4 HP/s takes **110 HP perfect** (every ring dodged) and **157 realistic**, plus rings.
  Over the 100 HP bar in every case; "practically" is the knockback margin.
- Test change: `:927` becomes per tier: every foe under 150 **except** `ded_l_manifest_fed`, which must exceed 225.
  Partial health (owner `lodge_solved_finale`): the bar's reference max is the fed 400, so stands (160) shows 40 %.
- Pull out: a trigger on `player_ko` with `lodge_fed` sets `lodge_fed_ko`; a timer (`startOnGlobal`, 3000 ms) rings the
  handler, whose new knot offers "Go again" or "Pull out" (`#ending_confirmed`, then `lodge_rite_lost`). Not on boot or
  `room_entered` (the vestry is the respawn room and may not fire). Option (c): a "Pull out" button on the KO card (engine).

## 4. Data changes (lodge)

- ERB switches beside `fb_*` (`erb:43-57`): `cp_route` ("A", "B", or `nil` for today), `cp_fed_at = 5`, `cp_vouched = 30`,
  `cp_backfire_hp = 50`, `fed_name`; `fb_backfire_damage` 3 -> 4. `doom.sources.vouched` (`erb:5048`) reads `cp_vouched`;
  the `onRightGuilty` doom_add (`erb:4335-4337`) and the `right_call` source go.
- `ded_l_manifest_fed` after `ded_l_manifest_stands` (`erb:3178`): stats by route, `displayName` from `fed_name`, hidden;
  Route B adds `globalVarOnKO: lodge_dreamer_down` (a client write, best effort, as for the other tiers).
- `onClose` (`erb:4469`), before the Dagon rows: ERB-generated `set_global lodge_fed` rows, one per minimal M >= 5 (w3 m2;
  w3 m1 + a or b; w2 m2 + a or b; w3 m0, w2 m1, w1 m2 + a and b), e.g. `globalVars.deduction_wrong_calls >= 2 &&
  globalVars.deduction_missed >= 2 && globalVars.eh_end_a === true`. **Every** Dagon row (`erb:4484-4487`), the three
  tier hints, the crowd rows and the stair hint gain `&& globalVars.lodge_fed !== true`; one row reveals the fed stage.
- Gate (`erb:3232-3255`): `authVar` becomes `lodge_gate_armed`; a trigger on `lodge_dreamer_down` sets it (every tier); in
  Route A the fed arrival trigger sets it too.
- Task `lodge_rite_lost` in `lodge_stop_the_rite` (manual, `optional: true`, `requireServerGlobal: lodge_fed`,
  `skipsOnComplete: [lodge_go_down, lodge_find_gate, lodge_close_gate]`, `endingCheck: false`; E-A1). Its trigger first sets
  `lodge_lost` (client, kept by sync; the end itself is the server's conclusion, which a forged global cannot reach).
- Music event on `global_variable_changed:lodge_lost`, condition `globalVars.lodge_fed === true`: `statusText` "LOST", line
  C7 "The rite was finished. {FED} took the lodge and everything in it.", the per-member lines kept.
- Cause lines on the fed arrival: C6 "Dagon has fed on every mistake tonight:", then one per mistake in board order ("Tomasz
  Wrona, named for nothing." on `deduction_outcome_ded_l_wrona === 'wrong_guilty'`; "Delphine Oduya, vouched for."; "Prof.
  Harriet Quayle, never named."; "Prof. Harriet Quayle's cane, fetched." on `eh_end_a`; "Delphine Oduya's umbrella, fetched."
  on `eh_end_b`). Rows for all five suspects, so the shipped data is the same whatever the truth.
- New triggers go in top-level `triggers` with ids (`t_lodge_fed_*`), each with the close guard where it reads a latch.
- Text fixes: the brief and `briefText` (`erb:59`, `:4333`, kept identical) say "comes in even faster" (not "just as fast")
  and add C2; the backfire hint (`erb:6636`) adds "and each one weighs on the circle like a wrong name"; in Route B the
  stair hint's "step back into the vestry" (`erb:4498`) gets a fed variant ("He'll be whole again when you come back.").

## 5. Player-facing feedback

**Before the choice (identical for every member, so no guilt leaks).** The brief sentence (C2). Every favour ask in the five
inks (`ded_l_<s>.ink:132-142`), every time: "Think before you fetch it. A favour for one of the circle weighs below as much as
a wrong name." The vouch confirm adds "the tide comes in harder than for a wrong name." Both rite-confirm variants add the
same C9 sentence, "Every mistake tonight is down there with Dagon." Known gap, as today: `eh_end_a` and `eh_end_b` reach
the client at the favour (`game.rb:241-246`), so devtools could read guilt; play cannot.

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
- Wren's `reward` (`sc3:1566-1584`): drop `set_global sc3_pass_off` and `revoke_card sc3_it_card`. Her `onBackfire` (never
  runs) keeps `set_global sc3_pass_off`, so both askers name the same server globals (R4-m1 parity).
- Pike: the two actions move to the front of his `onBackfire` (`sc3:1623`). The van timer is unchanged.
- HaX's three `sc3_pass_off` mappings (`sc3:659-686`) are edited in place and stay role-neutral ("You're in on a member's
  say-so, so building IT cancelled your day pass..."); then run `tools/check_mapping_index_drift.rb`. The door line
  (`sc3:603`), the inks' price lines and the confirm clause go; Wren's debrief notes drop the pass sentence.
- **The tell (owner question iii).** A price on the guilty asker's favour only is a guilt signal, which FP-3 was built to
  remove (`SC3_FAVOUR_PULL_PLAN.md:40`, `:263-264`). It lands in the same second as the torn pages and the walk-out, which
  already show it, so it adds no knowledge; a player who checks first never sees it.

## 7. Engine (opt-in only; absent means today)

- **E-A1 (both routes)**, `game.rb` `complete_task!` (`:5896-5990`): a task may carry `requireServerGlobal` (refused
  unless that global is server-written and true), `skipsOnComplete` (trusted skips after the completion, so the conclusion
  aim completes with gaps and `check_mission_conclusion` concludes) and `endingCheck: false` (`ending-check.js`: no "You
  have done what the mission needs" warning for that task). Rails and JS tests.
- **E-B1 (Route B)** `behavior.hostile.recoverOnDisengage: { afterMs }` in the `npc-behavior.js` update loop (not the chase
  branch at `:1210-1222`), and `npc-hostile.js` `recordHostility` skipping `hp` for such an NPC; `parseConfig` copies it.
- **E-B2 (Route B)** `behavior.hostile.unblockable: true`: the block check at `npc-combat.js:340` is skipped.
- **E-CP2 (only if L5 fails)** `doom.deltaHold: "conversation"`. Every key: schema, README line, validator range check.

## 8. Tests and live proofs

**Sim** (`lodge-tide-sim.test.mjs`): vouched 30 and no `right_call` in every row; the EH_LODGE_PLAN 10.1 table re-printed;
one mistake <= 68; two 74 to 98 with the robes; three always the rite. New: (a) the `lodge_fed` rows equal a brute force over
all (w, m, a, b) at >= 5, none at 4; (b) **exactly one Dagon row** matches for every (w, m, a, b, solved, latches)
combination, the fed row only with `lodge_fed`; (c) every all-wrong order, with 0 to 2 cultist favours, gives the fed stage;
(d) the backfire stage bound becomes `< 35` (34.3), the others stay `< 30`, the stands ceiling 126.5 + 15 = 141.5 stays
under two bars; (e) no item in the lodge heals; (f) Route A: `:927` unchanged and the fed ring covers the gate; Route B:
`dreamerCost` with block, combo pace, guard and wind-ups read from the configs is > 100 for a perfect player, `:927` per
tier; (g) `cp_route = nil` renders today's data. **Grep test:** no m01-m10 scenario uses an E-A1 or E-B key. **Engine:** a
focused scenario per key (E-B1: leaving the room, ending the chase inside it, and a reload each restore max HP).

**Live** (Haiku, one game at a time). L-A1 all-wrong, by stair and by sea door: the chance is told, the clock shows, a ring hit
and a timeout each end LOST; a reload shows the ended game; the score is not 100. L-A2 the chance taken: the normal ending.
L-B1 a perfect bot (blocks, punches every opening, dodges rings, shift-runs) never wins in three lives. L-B2 hurt it, then
reload, rest in the vestry, or disengage in the room: 400 each time. L3 four mistakes: won (KOs allowed). L4 careful: dim.
L5 every beat and toast shows once, thresholds arrive before the ink resumes, the legend is on the card, the pill is visible
during chat. L6 SC3 bridges `-checked`, `-late` (Wren: the pass still works), `-backfire` (Pike: pass dead, pages torn),
`-declined`.

| Packet | Model | Owns | Depends |
|---|---|---|---|
| CP-T text | opus55 | `handovers/CP-T_lines.md` (§2.9 strings plus the rest) | owner (ii) |
| CP-E engine | Sonnet | E-A1; E-B1 and E-B2 if Route B; tests, schema, README | owner (ii) |
| CP-D lodge data and inks | Sonnet | `erb`, the six lodge inks and `.json` | CP-T, CP-E |
| CP-S sim and plan table | Sonnet | `lodge-tide-sim.test.mjs`, EH_LODGE_PLAN 10.1/10.2 | CP-D |
| CP-3 SC3 | Sonnet | `sc3`, SC3 inks, bridges, case sheet §19 note | CP-T, owner (iii) |
| CP-L live, CP-R review | Haiku, opus55 | scratch logs, `reviews/CULT_PENALTY_R2.md` | all |

Then top up TTS for the new lines (tts-audio skill).

## 9. Owner questions

- **(ii) How should every-call-wrong fail?** **(A) A narrative loss:** at five mistakes the rite is complete; one short,
  stated chance (close the gate before the flood clock, untouched by the rings), else LOST. **(B) A numbers wall:** a
  400 HP {FED} that no single life can beat, with the retry loops closed by engine keys. **Recommend A:** light,
  predictable, and independent of the combat numbers being reworked; B needs three engine keys and a retune after the rework.
- (i) **Does LOST count as finished on Hacktivity?** (a) It concludes the game (shown as ended on reload), scored by tasks
  with the gate tasks skipped. (b) It ends without concluding (needs a new status). **Recommend (a)**: it reuses the
  conclusion path and still scores below a win.
- (iii) **SC3: a price on the guilty asker's favour only?** (a) Yes, since the backfire shows guilt in the same second. (b) No
  price at all. **Recommend (a).**
- (iv) **Should a right name raise the tide?** (a) No: drop `right_call`. (b) Keep +1. **Recommend (a).**
- (v) **Where the fed stage starts:** M >= 5 (recommended; every-call-wrong always meets it) or M >= 4.
