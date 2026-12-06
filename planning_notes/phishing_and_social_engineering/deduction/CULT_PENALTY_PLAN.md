# Cult penalty plan (owner answer sc3_favour_pull, 3 Dec 2026), final

**Plan, closed for building.** Owner (`OWNER_ANSWERS_2026-12-03b.md`): "Rather than a cost of innocent favours, a more
punishing penalty for helping cultists. If they just guess incorrectly for every NPC, it should be practically impossible to
win ... while an action oriented player is free to skip some of this by guessing." And: "Getting calls wrong and seeing the
doom/tide progress should provide useful feedback." **Owner decisions:** `cp_route` (a), the certain narrative loss, "With a
cut scene involving Dagon's sprite"; `cp_lost_scoring` (a); `cp_right_name_tide` (a); `cp_fed_threshold` (a), at 5;
`lodge_dagon_spot` (b), Dagon in the middle of the undercroft. **Open:** `cp_sc3_price` is being re-asked (§6).

Lines read at `0782f6f5a`. The lodge file moves with every pass, so each cite also names its anchor (an id or key); packets
find the anchor and re-read it before editing. `erb` = `scenarios/eh_lodge/scenario.json.erb`, `sc3` =
`scenarios/showcase_deduction_favours/scenario.json.erb`. New lodge strings take their final wording from
`missions/DAGON_STORY_PLAN.md` §2.9; the fifth stage's name is the ERB local `fed_name`, written `{FED}` (§2.9 C1 proposes
"Father Dagon in full flood"). The undercroft's layout belongs to `LODGE_REDRESS_PLAN.md` rev 3 (in progress).

## 1. Why the worst case is winnable today

- 2 cultists (Quayle, Oduya), 3 innocents (Menon, Wrona, Hargreaves). All-wrong caps the tide and meets the stands tier,
  "at most one KO" (`lodge-tide-sim.test.mjs:1038`). Foes KO'd stay down; only Dagon resets. RECKLESS_1 won on the third try;
  HASTY_2 won by resting in the vestry (`fb_regen`, `erb:57`).
- Every way out of a hard fight is open: retry, rest, reload (`npc-hostile.js:20-40`), shift-run at 225 px/s
  (`constants.js:39-40`), Q-block at 20 % (`combat-config.js:38-45`), free punches through each ring wind-up, and any open
  minigame cancels a landing (`npc-area-attack.js:171`, `:392`; `holdWhileConfirm`, `erb:5082`). A fight cannot be made
  practically impossible without closing all of these, and combat is being reworked. Hence a narrative loss.
- SC3 (FP-3, `7a17f4b34`) charges every favour the day pass. The owner reverses that.

## 2. What costs what

**Verdict mistakes** V = `deduction_wrong_calls` + `deduction_missed` (a cultist vouched, or left unnamed at the close).
**Mistakes** M = V + `eh_end_a` + `eh_end_b` (a favour done for a cultist). Every NPC guessed wrong is V = M = 5.

| Act | Upstairs, at once | Below |
|---|---|---|
| Favour for an innocent | nothing (innocent favours have no `onBackfire`) | nothing |
| Wrong name on an innocent | tide +27 (1.35 ft); that member stops helping | counts 1 |
| Vouch for a cultist | tide **+30** (was 27; 1.5 ft) | a robed figure; counts 1 |
| Cultist unnamed at the close | none (the close guard skips the list; `onMissedGuilty`, `erb:4390-4392`) | a robed figure; counts 1 |
| Favour for a cultist | **no tide**: a rise at the hand-over would show guilt | backfire figure **50 HP / 4** (was 40 / 3); counts 1 |
| A right name | **no tide** (`right_call` dropped: it showed "+0.1 ft" on a correct call) | one fewer voice |
| M >= 5 | the rite confirm warns (§5) | **the fed stage**: the rite is complete (§3) |

**Tide.** Only wrong names and vouches move it (start 23; drift's own rise at most 12; `word_out` 3; `right_clear` -3). The
level clamps at 100 (`doom-model.js:77`). With T tide-bearing mistakes: T = 1 ends at most 23 + 30 + 12 + 3 = **68**, two under
the robes (70); T = 2 ends **74 to 98** (74 when the remaining innocents were cleared first, 23 - 9 + 60): always the robes,
never the rite; T = 3 **always crosses the rite** (every order reaches 100 before or after the falls; a run that rises first
and then clears innocents can end at 94 with the rite latched). An unnamed cultist adds no tide, so M >= 5 does not imply the
rite (1 wrong + 2 unnamed + 2 favours is M = 5 at 65 or less). Everything that depends on M reads `lodge_fed`.

## 3. The fed stage: a certain, short narrative loss with a Dagon cutscene

At M >= 5 the rite is complete when the player goes below. No fight, no chance; the gate never arms.

- **Set-up at the close.** `onClose` sets `lodge_fed` (server-written, server-owned: `deduction_case.rb:318-327`,
  `game.rb:207`). `ded_l_manifest_fed` is {FED}, **not hostile** (no `behavior.hostile`), hidden, at **the middle of the
  undercroft** (owner `lodge_dagon_spot` b). Its post is one ERB local, `dagon_post`, shared with the four tiers, so the
  redress plan moves all five with one edit; until it lands, the room's centre tile. Only the four tiers' `globalVarOnKO`
  write `lodge_dreamer_down` (`erb:3178`, `:3197`, `:3216`, `:3235`) and their rows are gated, so the tide gate (`authVar`,
  `erb:3291`) stays "NOT ARMED". No crowd: every doorman, figure and backfire row and stage trigger is gated (§4).
- **The cutscene beats.** About fifteen seconds, the same for stair and sea door (one room, one trigger):
  1. *Arrival* (`t_lodge_fed_scene`, `room_entered:lodge_undercroft`, condition `globalVars.lodge_fed === true &&
     globalVars.lodge_fed_below !== true`, so once only): `lighting_dip` to 0.3 for 3000 ms (`apply-actions.js:677`), then
     `reveal_hostiles` on `ded_l_manifest_fed` (it only shows a non-hostile NPC, `npc-behavior.js:466-540`, `apply-actions.js:833`, and asks a sync,
     `apply-actions.js:842`). Dagon **rises** in the middle: the reveal plus the tiers' `spriteStyle` ramp at full (glow 4,
     flicker; `npc-sprite-style.js:108-136`). Then `set_global lodge_fed_below` with `syncSoon`.
  2. *The rise held:* a timer `lodge_fed_rise_t` (`startOnGlobal: lodge_fed_below`, 1500 ms) sets `lodge_fed_speaks`, so the
     player sees the sprite before the chat covers the room. No camera action exists in data (the camera follows the player,
     `game.js:2416`); the room is small enough that the middle is on screen from either door (L-A1 screenshots confirm).
  3. *The cutscene* (the m06/m07 pattern, `scenarios/m07_architects_gambit/scenario.json.erb:1755-1770`): an `eventMapping` on
     the fed NPC itself, `global_variable_changed:lodge_fed_speaks`, `value === true`, `onceOnly`, `conversationMode:
     "person-chat"`, `targetKnot: "fed"`, `background` (the undercroft's eye-level background once the room-pov step has run;
     until then the person-chat default), `disableClose: true`, `endingCheck: false`. Its talk portrait is Dagon.
  4. *The knot* `fed` in `ded_l_foes.ink`: {FED}'s line (§2.9 C1); then the **cause line**: Narrator "Dagon has fed on every
     mistake tonight:" and one line per mistake, from synced VARs (`deduction_outcome_<s>`, `eh_end_a`, `eh_end_b`), in board
     order ("Tomasz Wrona, named for nothing.", "Delphine Oduya, vouched for.", "Prof. Harriet Quayle, never named.", "Prof.
     Harriet Quayle's cane, fetched.", "Delphine Oduya's umbrella, fetched."), the same ink for every truth; then the
     **handler line** "Handler: It's done. Get out of there." (a spoken line in ink, voiced in the handler's voice; the speaker
     resolves to `ded_l_handler`'s display name); then `~ lodge_lost = true` and `#exit_conversation`.
  5. *Fade to LOST:* `t_lodge_fed_lost` on `global_variable_changed:lodge_lost` completes `lodge_rite_lost` (E-A1); the LOST
     music event (§4) fades to its closing card and credits.
- **Fallback.** A timer `lodge_fed_end_t` (`startOnGlobal: lodge_fed_below`, 45000 ms, wall time, resumed after a reload by
  `scenario-timer-dispatcher.js`) also sets `lodge_lost`, so a reload mid-cutscene, or a cutscene that fails to open, still
  ends LOST. A reload before `lodge_fed_below` reached the server replays the scene on the next descent.
- **Sprite.** The art is the owner's `lodge_art_page` pick ("Dagon, lovecraftian deep one, fish man"; not generated yet,
  pixellab-character-pipeline then character-talk-animation). Until it lands: the tiers' stand-in, `spriteSheet`
  `male_spy_v2` with the green glow, and `spriteTalk` `assets/characters/male_hacker_hood_v2_talk.png`. The swap is two keys
  on one NPC; the voice entry (§2.9) comes with the TTS top-up.
- **Fair:** told at the briefing, every favour ask, every vouch and the rite confirm (§5); the cutscene names each mistake;
  the debrief and credits name them again. No combat number matters, so the combat rework cannot reopen it.

**Not built: the numbers-wall alternative.** A 400 HP fought {FED} with the retry loops closed (recover on disengage, no hp
saved for reload, unblockable swing, chase 240). Kept as a record only; its engine keys (E-B1, E-B2) are not built.

## 4. Data changes (lodge)

- ERB locals beside `fb_*` (`erb:43-57`): `cp_fed_at = 5`, `cp_vouched = 30`, `cp_backfire_hp = 50`, `fed_name`,
  `dagon_post`, and `cp_fed = true` (`false` renders today's data). `fb_backfire_damage` 3 -> 4. `doom.sources.vouched`
  (`erb:5098`) reads `cp_vouched`; the `onRightGuilty` doom_add (`erb:4384-4386`) and the `right_call` source go.
- `ded_l_manifest_fed` after `ded_l_manifest_stands` (`erb:3227`), as §3. Declare `lodge_fed`, `lodge_fed_below`,
  `lodge_fed_speaks`, `lodge_lost` false in `globalVariables`.
- `onClose` (`erb:4518`), before the Dagon rows: ERB-generated `set_global lodge_fed` rows, one per minimal M >= 5 (w3 m2;
  w3 m1 + a or b; w2 m2 + a or b; w3 m0, w2 m1, w1 m2 + a and b), e.g. `globalVars.deduction_wrong_calls >= 2 &&
  globalVars.deduction_missed >= 2 && globalVars.eh_end_a === true`.
- **Gated on `lodge_fed !== true`.** In `onClose`: the four Dagon rows (`erb:4532-4535`), every "Below" hint (including "The
  chant is thin and ragged", `erb:4537`, which a w3 m0 + a + b case would match), the doorman reveal, the `lodge_stair_held`
  row and the stair and sea-door hints (`erb:4546-4548`). At **trigger level**: `t_lodge_sea_hint` (`erb:6576`; its fed
  variant "The steps are wet and narrow. Below, the chanting has stopped."), `t_lodge_stair_wake` (`erb:6589`), every
  `t_lodge_stage_*` (from `erb:6611`: open, door_1, door_2, circle, fig_1, fig_2, sent). `t_lodge_go_down` (`erb:6599`) is gated
  row by row, so `lodge_find_gate` still completes with the gate tip. `a || b` becomes `globalVars.lodge_fed !== true && a ||
  globalVars.lodge_fed !== true && b` (no parentheses in the grammar). `t_lodge_stage_door_1` has no condition key when
  `fb_doormen` is 1 (`erb:6624`), so the ERB always writes one.
- Task `lodge_rite_lost` in `lodge_stop_the_rite`: manual, `optional: true`, `status: "locked"` (hidden; a winner never sees
  it), with `requireServerGlobal: lodge_fed`, `skipsOnComplete: [lodge_find_gate, lodge_close_gate]`, `endingCheck: false`,
  `scored: false`, `conclusionCredit: false`. `lodge_close_gate` gets `refuseWhenServerGlobal: lodge_fed`.
- The conclusion aim's `conclusionScreen` (`erb:5458`) keeps its opts and gains `deferToMusic: true` (§7).
- **The two ending events are mutually exclusive.** The win (`lodge_ending`, `erb:3326`) gains `&& globalVars.lodge_lost !==
  true`. The LOST event: trigger `global_variable_changed:lodge_lost`, condition `value === true && globalVars.lodge_fed ===
  true && globalVars.lodge_ending !== true`, `outcome: "active"` (THREAT ACTIVE in red, `credits-theme.js:224-240`), its own
  `headerText` (§2.9; draft "THE RITE WAS FINISHED"), `statusText` "LOST", `caseClosedLine: false`, `fade: true`, a
  `closingCard` (C7 "The rite was finished. {FED} took the lodge and everything in it.") and the per-member credits lines.
- New triggers are top-level with ids (`t_lodge_fed_scene`, `t_lodge_fed_lost`). The one new `eventMapping` sits on the new
  NPC's own list, so no existing index moves; run `tools/check_mapping_index_drift.rb` anyway.
- Text: the brief and `briefText` (`erb:59`, `:4382`, kept identical) say "comes in even faster" and add C2; the backfire
  hint (`erb:6685`) adds "and each one weighs on the circle like a wrong name".

## 5. Player-facing feedback

**Before the choice (identical for every member, so no guilt leaks).** The brief sentence (C2). Every favour ask in the five
inks (`ded_l_<s>.ink:132-142`), every time: "Think before you fetch it. A favour for one of the circle weighs below as much as
a wrong name." The vouch confirm adds "the tide comes in harder than for a wrong name." Both rite-confirm variants add C9,
"Every mistake tonight is down there with Dagon." The handler's "ready to go below" warning adds, for everyone, "Make too many
mistakes tonight and there'll be nothing left to stop." Known gap: `eh_end_a`/`eh_end_b` reach the client at the favour
(`game.rb:244-252`), so devtools could read guilt; play cannot.

**At each call** (`verdictBeat: "ink"`): one Narrator line naming the person and the move, and the gauge's delta pill shows
the amount at once (`doom-bar.js:264`; tenths, `doom-bar-ui.js:53-64`, so -3 reads "−0.2 ft"): `right_clear` "<Name> is not
one of the circle. The water draws back a little."; `right_guilty` "<Name> is one of the circle. One fewer voice at the
rite." (no pill); `wrong_guilty` "<Name> was never one of them. The circle has heard, and the tide jumps over a foot.";
`missed_guilty` "<Name> is one of the circle, and you've just vouched for <Name>. The tide jumps a foot and a half." Capped
variants are captured before `#verdict` as `tide_capped` is (`ded_l_quayle.ink:183`, `:196-199`). **Marks speak once, in the
mark toast** (which also covers fight, KO and `word_out` crossings), carrying the legend: stirs "Your handler: \"Past the wave
on your gauge. The tide's turned early: Dagon wakes stronger.\""; robes "...Past the eye: robes on the vestry stairs now.";
rite "...The skull: the rite has begun." **Gauge legend:** mark labels "Wave, 2.5 ft: the circle stirs (Dagon wakes
stronger)", "Eye, 3.5 ft: robes on the stair", "Skull, 5.0 ft: the rite begins" on the card and tooltip
(`doom-bar-ui.js:235, 266`); `doom.description` per C3; the handler's briefing names the glyphs (C10). E-CP2
(`doom.deltaHold`) only if L5 finds the pill hidden under the chat.

## 6. SC3 (price open)

SC3 grades every name at one final call, so guessing all wrong already loses there. Innocent favours become free: Wren's
`reward` (`sc3:1566-1584`) drops `set_global sc3_pass_off` and `revoke_card sc3_it_card`; her `onBackfire` (`sc3:1585-1595`,
never runs) gains `set_global sc3_pass_off` (parity of server globals). **What the guilty asker's favour costs is open**
(`cp_sc3_price`, being re-asked); CP-3 builds the free innocent favour and waits on that answer for Pike's `onBackfire`
(`sc3:1623`), HaX's texts (the door mapping `sc3:601-609` and the three `sc3_pass_off` mappings `sc3:659-686`, edited in place,
slots kept, then the drift tool), the inks' price lines and Wren's debrief notes.

## 7. Engine (opt-in only; absent means today)

**E-A1**, server (`game.rb`) and client:
- `requireServerGlobal: <name>` (task): `complete_task!` (from `:5903`) refuses unless `server_owned_global_name?(name)` at run
  time and the value is true. A `locked` task carrying it may be completed.
- `skipsOnComplete: [ids]` (task): trusted skips after the completion, from `scenario_data` only; the conclusion aim completes
  with gaps (`check_aim_completion`, `:7810`). The answer returns `skippedTasks`; `objectives-manager.js` applies them as
  `deduction-runtime.js:402` does.
- `endingCheck: false` (task): no "You have done what the mission needs" warning (`ending-check.js`).
- `scored: false` (task): out of `total_tasks` (`set_scoring_totals`, `:8401`) and never in `tasks_completed` (`:6030`).
- `conclusionCredit: false` (task): once it is completed, its aim never adds to `objectives_completed`, by whichever path the
  aim completes (the skip, a later completion, `conclude_mission!` at `:8634`) and in either order of the credits' `/conclude`
  (`scenario-music-events.js:251-360`) and the task answer; the score is recomputed at the later one.
- `refuseWhenServerGlobal: <name>` (task): while true, `complete_task!` refuses it and an untrusted `skip_task!` (`:6055`, from
  `/skip_task`, `games_controller.rb:2508`) refuses it; a trusted skip still runs.
- `syncSoon: true` (`set_global` action): calls `stateSync.requestSoon()` (as `apply-actions.js:842` does).
- `caseClosedLine: false` (music event): `withCaseClosedLine` (`conclude-mission.js:231`, used at
  `scenario-music-events.js:78`, `:323`) adds no "Case closed" line for that entry.
- `conclusionScreen.deferToMusic: true`: in `handleMissionConcluded` (`objectives-manager.js:1439`) the aim's screen is skipped
  **only when** `replay` is false **and** a music ending entry (credits or a closing card) whose trigger can still fire in
  this game exists, that is, its trigger global is set or setting and its condition holds. Otherwise the aim's screen opens
  as today: a refused `/conclude` or an ending-check "Keep going" never leaves the player without a screen. On a reload
  (`main.js:244`, `replay: true`) the aim's screen opens and `endingReplayOptions` fills it from the one matching entry, which
  is the win or LOST (they are exclusive), header, status and outcome included.

**Schema** (`scripts/scenario-schema.json`): task properties (beside `skippedLabel`, `:5358`) `requireServerGlobal`,
`skipsOnComplete`, `endingCheck`, `scored`, `conclusionCredit`, `refuseWhenServerGlobal`; `syncSoon` on the `set_global`
action (the action enum is at `:1572`); `deferToMusic` in `conclusionScreen` (`:5280`); `caseClosedLine` on a music event
(`:191-211`). **Validator:** the server-written-global check (DL33, `scripts/validate_social/deduction.rb:857-867`) extends to
`requireServerGlobal` and `refuseWhenServerGlobal` (each must name a global a server list writes), and every
`skipsOnComplete` id must be a task in the scenario. **Known-keys tests** that take the new keys:
`test/js/validator-schema-known-keys.test.mjs`, `validator-retired-keys.test.mjs` (no clash), and
`validator-known-rules.test.mjs` for any new rule id.

**Forgery (best effort, under the cheat policy).** Honest play always loses at M >= 5. `/conclude` is open and
`concludeRequires: {}` is trusted, and `lodge_find_gate` is a client-trusted manual task, so a devtools end without the gate
scores at most **65**; `lodge_close_gate` is refused both ways. Forging `lodge_lost` only loses one's own game.

**Score** (`scoring: "tasks"`; 70 x tasks / 7 + 30 x aims / 2, `game.rb:92-94`; `lodge_rite_lost` out of the count): every call
right **100**; a win with the case lost **90**; LOST **55**, or **65** when the gate tip or touching the gate
(`t_lodge_gate_found`, `erb:6691`) completed "Find the tide gate". Hacktivity may own the score (`host_owns_score?`, `:102`).

## 8. Tests and live proofs

**New sim tests** (`lodge-tide-sim.test.mjs`): (a) the `lodge_fed` rows equal a brute force over all (w, m, a, b) at >= 5, none
at 4; (b) over every combination, exactly one Dagon row matches, and with `lodge_fed` no doorman, figure, backfire, stair, sea
or "Below" row or hint and no gated trigger fires (trigger and action conditions, `fb_doormen` 1 and 2); (c) every all-wrong
order with 0 to 2 cultist favours gives `lodge_fed`; (d) the backfire stage bound `< 35` (34.3), the others `< 30`; (e) no
lodge item heals; (f) `cp_fed = false` renders today's data; (g) the win and LOST music conditions never both hold.

**Existing sim tests that change.** `allRuns` (`:258-275`) includes every all-wrong run; each test that walks it takes a fed
branch (only the fed reveal, no crowd, no stair latch): `:314-317` (`TIER_ROWS` at `:122` gains the prefix and a fed row,
and EH_LODGE_PLAN 10.2 prints the same strings); `:376-382` (a fed run reveals no tier and no doormen, the fed NPC comes from
the scene); `:806-825` and `:838` onward (a fed case: no groups, peak 0, no patrol by stair or sea). The hand-built rite
cases (`:826-835`, `:853-856`, `:868-872`, `:947-950`) are rebuilt on `riteBase(extra)` = `{ ...rite.globals,
deduction_wrong_calls: 0, ...extra }` (latches kept, never fed), each with a fed sibling. Tide bounds (`:282-304`), counting T
(wrong + vouched; unnamed cultists a field of their own): `:282` at most 68; `:288` at most 98; `:293` inverts, two mistakes
never sit under the robes (lowest 74); `:298` and `:303` assert `crossed.includes('rite')` for **every** three-mistake run, and
the `fa.some(!rite)` check inverts to `fa.every(rite)`; the table row at `:152` ("98, the rite never offered") becomes "level
100, rite crossed". `:497` counts 11 undercroft NPCs; `:504` accepts `t_lodge_fed_scene` as the fed NPC's one way in; `:505`'s
name pattern takes `fed_name`. The fed NPC is not hostile, so `:899`, `:907-919` and `:927` are unchanged.

**Cutscene tests.** Validator: the fed NPC's mapping names a knot that exists, `disableClose`, `conversationMode` person-chat,
on its own NPC; every speaker in `fed` resolves (`validate_scenario.rb` speaker check). Ink (inkcheck over every verdict and
favour combination): the cause lines are exactly the run's mistakes in board order, the handler line follows, and every path
sets `lodge_lost` before `#exit_conversation`; dialoguelint and loopcheck clean.

**Engine tests** (Rails, JS, and one focused scenario): each E-A1 key; a forged `lodge_fed` write and a non-server global
refused; a winner's total unchanged; the conclusion share withheld in both orders; `refuseWhenServerGlobal` refuses completion
and an untrusted skip while true, lets a trusted skip run, allows both while false; `syncSoon` only when set, an existing
`set_global` unchanged; `caseClosedLine: false` drops only that line; `deferToMusic` (`objectives-manager` unit test): win and
LOST live in both orders show the event's screen, a reload of a won game and of a LOST game each show the right header and
status, a refused conclude and a "Keep going" still show a screen. **Grep test:** no m01-m10 scenario uses an E-A1 key.

**Live** (Haiku, one game at a time). L-A1 all-wrong, by stair and by sea door: "NOT ARMED"; Dagon rises in the middle, on
screen (screenshot each way); the cutscene plays once, with the cause lines and the voiced handler line; LOST header, "LOST",
THREAT ACTIVE in red, no "Case closed" line, in both race orders; a forged gate press and skip refused; a reload mid-cutscene
still ends LOST (fallback timer); a reload after shows the LOST screen; the score equals §7 for the tasks done. L-W the win in
both orders and after a reload: "CASE CLOSED" / "CLOSED". L3 four mistakes: won. L4 careful: dim. L5 every beat and toast
once, the legend on the card, the pill visible during chat.

| Packet | Model | Owns | Depends |
|---|---|---|---|
| CP-T text | opus55 | `handovers/CP-T_lines.md` (§2.9 strings, the `fed` knot) | none |
| CP-E engine | Sonnet | E-A1, schema, validator, README, tests | none |
| CP-D lodge data and inks | Sonnet | `erb`, the six lodge inks and `ded_l_foes.ink`, `.json` | CP-T, CP-E, the redress plan's undercroft layout for `dagon_post` |
| CP-S sim and plan tables | Sonnet | `lodge-tide-sim.test.mjs`, EH_LODGE_PLAN 10.1/10.2 | CP-D |
| CP-3 SC3 | Sonnet | `sc3`, SC3 inks, bridges | CP-T; Pike's price waits on `cp_sc3_price` |
| CP-A Dagon art | per the pipeline skills | the Dagon sprite and talk portrait | owner art pick; swaps two keys after CP-D |
| CP-L live | Haiku | scratch logs | all |

Then top up TTS for the new lines, {FED}'s voice included (tts-audio skill).
