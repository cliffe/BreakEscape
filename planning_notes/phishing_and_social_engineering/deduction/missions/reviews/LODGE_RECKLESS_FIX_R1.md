# Lodge reckless fix plan: review R1

Reviews `LODGE_RECKLESS_FIX_PLAN.md` (rev 1, f279894dc) against `LODGE_PERSONA_RECKLESS_1.md` and
`LODGE_PERSONA_CAREFUL_1.md`. Code read at the working tree of `build/deduction` (HEAD f279894dc). JS paths are under
`public/break_escape/js/`; `erb` = `scenarios/eh_lodge/scenario.json.erb`.

## Verdict: GO with changes

The diagnosis is right and most of the fixes are data and ink. The plan's line references check out (table below).
But it adds about eight engine keys where three are enough. Two of its ideas would hurt: a caution line that tells the
player who is ready to be judged, and a forced close that the validator rejects. One wiring step is missing: the client
never sees a new `social.deduction` key unless the server lets it through. Cut five keys, fix the three majors, and the
build gets smaller and still gives the hasty player most of the benefit.

Counts: **5 majors, 12 minors.**

## Engine claims checked

| Plan claim | Code | Result |
|---|---|---|
| Outcome toasts are `info` and wait while a chat is open | `notifications.js:18-25` (HOLDABLE_TYPES), `deduction-runtime.js:181-186, 371-378` | True |
| `#verdict` is awaited, so the next line can read `deduction_outcome_<s>` | `minigames/helpers/chat-helpers.js:768-785` | True. The outcome global is a server write at `deduction_case.rb:382-383` (reveal `now`, `erb:3929-3930`) |
| `deduction_decidable_<s>` is written only with `nudge: true` | `deduction-runtime.js:1285-1296`; the lodge has `nudge: false` (`erb:4233`) | True |
| The solved task is skipped only at Finish; a client skip is refused | `deduction-runtime.js:949-951`; `deduction_case.rb:887-888`; `game.rb:6064` | True |
| Verdict path for a server skip | `deduction_case.rb:378-387` | True |
| `toast: false` on a doom source exists | `doom.rb:60-63`, `doom-bar.js:266-267` | True |
| A threshold's `toast` text is read by the server | `doom.rb:240-241`, shown by `doom-bar.js:168-170` | True |
| Each crossed mark toasts | `doom-bar.js:272-286` | True. Rises already fold (`doom-bar.js:154-164`) |
| `verdict_close` action | `apply-actions.js:748-751` | True, but see M2 (DL12) |
| `reveal_hostiles` | `apply-actions.js:826-837` | True |
| KO cause name | `player-health.js:66-75` (`normaliseDamageSource`) | True |
| Hostile parse and aggro check | `npc-behavior.js:739-765`, `:1206` | True |
| Ring 3 tiles in all four tiers | `erb:2743, 2762, 2781, 2800` | True |
| Regen caps at 60 % | `erb:56`, `player-regen.js:25-31` | True. The reckless run's "no regen at 60 HP" was the cap, not a bug |
| Rite mark at the cap | `erb:4683-4692` | True |
| Timer parser has no parentheses and no `\|\|` | `ui/scenario-timer-dispatcher.js:255-259`, BOARD_HINT_R1 M2 | True; the plan's form `!globalVars.deduction_closed` parses |

Note for the packet list: the brief's "deduction-model.js" is `systems/social-deduction.js`. The other agent's work on
the debrief's settling clue is in the tree now, uncommitted: `social-deduction.js`, `lib/break_escape/deduction_eval.rb`
and their tests. `deduction_case.rb:696` (`settling_facts`) is the obvious next file for that agent.

## Majors

**M1. The caution line (1b) tells the player whether their evidence settles each suspect.** A player can open the
vouch or accuse confirm, read whether the caution shows, and pick "Not yet". Repeat that for all five and you get a
free readiness check. That is the nudge the lodge turned off (`erb:4233`). It also breaks the rule in
`BOARD_HINT_STRENGTH.md` §1: "The board never names who is ready." The careful player is the one who gains here: they
can probe every name before a call, which takes the last step of the deduction off them. **Fix:** make the caution the
same every time, with no condition. 1a already says "it's final" in the confirm, so 1b can be cut completely. That
also cuts `decidableGlobals`, the five new VARs and the install pass.

**M2. The forced close (§4) fails the validator, and it is too harsh for what it protects.** The trigger runs
`verdict_close` outside a `confirm_action`. DL12 makes that an error (`scripts/validate_social/deduction.rb:3163-3168`).
Closing the case also opens the debrief over whatever the player is doing. The timer counts wall time, including time
spent in a chat (BOARD_HINT_R1 M3). What it protects against is small. The rite needs three tide calls of 27 from
24 (`erb:4663-4664`, `drift.until` 35). Unjudged cultists are left at the cap only after three wrong names, or one
vouched cultist and two wrong names. Naming them then is recovery, and recovery is the fun the reckless player missed.
A wrong name past the cap still costs a wrong call in the debrief, the score and the ending log. **Fix:** keep the two
rite rows, without the deadline. Unjudged: "Go below" / "Name someone first", with the text "The tide can't rise any
further. Anyone of the circle you haven't named will be standing in it." Everyone judged: "Go below" / "One moment",
with the text "Every member has a verdict. Nothing up here can change now." Drop `lodge_rite_close_t`,
`lodge_rite_overdue` and the trigger. The handler's hub line drops "I'm calling it in two minutes".

**M3. New `social.deduction` keys never reach the browser.** The client gets the case through
`deduction_public_view`, which keeps only `PUBLIC_KEYS` (`deduction_case.rb:25-26, 195-196`). A `verdictBeat` (or
`decidableGlobals`) in the erb would be stripped, and the runtime would keep toasting. **Fix:** E1 adds `verdictBeat`
to `PUBLIC_KEYS`, with a Rails test. That makes E1 edit `deduction_case.rb`, which the settling-clue agent may also
touch. See the packets.

**M4. Arrival lines keyed only on `deduction_verdict_<s>` would put innocents in robes.** In the reckless run Menon
and Hargreaves were vouched (`'clear'`), and the plan's "vouched" line would make them step out of the circle. A
`none` close writes no verdict global (`deduction_case.rb:704`), so "left alone" (`''`) is right for unjudged
suspects. Each line must also hold `deduction_outcome_<s> === 'missed_guilty'`. The five rows already exist and name
the person ("…'s voice is in the chant.", `erb:6202-6206`, outcome-keyed). **Fix:** rewrite those five rows into the
plan's two arrival lines, ten rows in all, each with a `&&` condition (the server grammar takes `&&`, and no
parentheses are needed). This is data only. It cuts `displayName`, the synced `npc_display_name_<id>`, and the
k-th-missed figure rows, which would need disjunctive conditions without parentheses. Fairness: these rows run only
after disclosure (`deduction_closed`), so they spoil nothing. All five suspects get rows, as today.

**M5. `verdictBeat: "ink"` silences every ink verdict, but the plan writes beats for only some of them.** There are
nineteen `#verdict` lines. The plan covers the ten suspect lines (`ded_l_<s>.ink` ~150 and ~176) and the five handler
reports (`ded_l_handler.ink:301-357`). It misses the handler's two sigil calls on Quayle (`:387` accuse, `:395` act).
It also has no plan for the `else` branch (the outcome is not back yet, for example offline, `ded_l_oduya.ink:155`).
**Fix:** I2 adds beats at `:387` and `:395`. In `else`, every beat stays silent: the runtime's offline "noted" toast
(`deduction-runtime.js:434`) still covers that case. The validator check (m7) catches any it misses.

## Minors

- **m1.** `toastRightEarly` with `<name>` changes the string in every mission, and SC1 to SC7 assert it
  (`test/js/social-deduction-board-model.test.mjs`). Under `verdictBeat: "ink"` the lodge never shows it from an ink
  call. Cut it, and cut the `OVERRIDABLE_KEYS` growth (`deduction-strings.js:16-24`): nothing in the lodge uses it.
- **m2.** `foldMarks`: once the handler hints move into the marks' `toast` text (data), Wrona's double crossing shows
  two mark warnings instead of seven toasts. That is enough. Cut the key.
- **m3.** `openingGraceMs`: the doormen hit for 2 (`erb:46`) and chase at 100 against the player's 150 (`erb:49`). The
  16 HP in the run was harness lag, about 8 hits over a minute. Cut the key.
- **m4.** `markGaps`: a "Members' Night" tick with a "lost" task under it reads fine, since the night did happen. Cut it.
  `skippedLabel` (`objectives-panel.js:463`) is one cheap line. Keep it only if `solvedTaskLost` ships.
- **m5.** 1c ("A favour is only a favour…") would show five times to a careful player who does every favour. Show it
  on the first favour only (one shared client global, set in ink, not in a stakes list).
- **m6.** Past the cap the tide does not move. The beats, and the vouch and accuse confirms (1a) say "the tide comes in hard". In
  each, branch on `doom_threshold_rite` and say "The water can't rise any higher, but the circle has one more voice."
  (or "…has heard."). Declare `doom_threshold_rite` in the five suspect inks.
- **m7.** Keep the validator beat check, as a warning, not an error. It is narrow: a `#verdict` line with no
  `deduction_outcome_<s>` branch within the same knot, only under `verdictBeat: "ink"`.
- **m8.** Dropping the `lose_ally` `text` (`erb:3960-4055`) also drops it for fight verdicts, which have no ink beat. The
  fight's verdict toast still names the outcome, so accept that, or keep the text on a `condition` that only a fight
  meets. Accepting it is simpler.
- **m9.** Doormen hint: "Every wrong name tonight put robes on these steps" ignores vouched cultists, which also raise
  the tide (`erb:4664`). Use "Every bad call tonight…".
- **m10.** Missed-guilty beat wording: change "vouched her down to it" to "and you've just vouched for her".
- **m11.** Rite rows: the confirm's condition runs on the server (`doom.rb:240-243` → `run_server_actions!`, conditions
  evaluated before the effect is sent). Write "judged" as `globalVars.deduction_verdict_<s> !== ''` joined by `&&`, and
  "unjudged" as the five `=== ''` joined by `||`. The crossing verdict's own global is already written
  (`deduction_case.rb:704` runs before the doom_add at `:378`). A KO writes `'guilty'`, so it counts as judged.
- **m12.** The ring at radius 2 also shortens the careful player's dim-tier fight (KO'd twice there), which is
  welcome. Update the `fb_dreamer_aggro` comment (`erb:53`), which says "the ring's radius". `minimumWindUpMs(2)` is
  about 0.6 s against the 2000 ms wind-up (`npc-area-attack.js:90-93`).

## Fun and fairness

- **The caution line** gives away too much while it is conditional (M1). With no condition, plus "it's final" in the
  confirm, the hasty player learns the stake, and the careful player loses nothing.
- **The two-minute forced close** is too harsh and not needed (M2). After three bad calls, the only good play left is
  to investigate and name the rest. A deadline punishes that. A no-deadline prompt that tells the truth is enough.
- **Named robes**: the existing chant rows already name the missed cultists, and only after disclosure, so they spoil
  nothing. The new arrival lines are fair for all five once each is keyed on outcome and verdict together (M4). Names
  in the KO card are not worth an engine key and a synced global.
- **The per-call beat**: one Narrator line in the chat, with the name and the tide, is the single clearest fix for the
  hasty player. It replaces the late toast stack, so it is less noisy overall. The careful player hears one line per
  correct call (the handler's own voice on a report, never two voices). Watch m6 at the cap.
- **The rest** is a plain gain for both players and needs no new key: "final" in the confirm, the 1e close hint, the
  data-only toast trims, the 8000 ms phone delay, the ring at 2 tiles, and regen at 2 HP/s up to 80 %.

## Save/resume and server-owned globals

| Item | Owner | Resume | Note |
|---|---|---|---|
| Ink beats read `deduction_outcome_<s>`, `deduction_wrong_calls`, `deduction_missed` | server (`deduction_case.rb:287-288, 325, 382-383`) | stored globals | read only; never write them in ink |
| `doom_threshold_rite` read in ink (m6) | server (`doom.rb:84-94`) | stored | read only |
| Favour-once flag (m5) | client | synced global | never put it in a stakes or doom `set_global`, or the server drops the client write (`game.rb:977`, BOARD_HINT_R1 M1) |
| Solved task skipped at verdict | server `objectivesState` | stored; at Finish the skip again returns "Already skipped" (`game.rb:6055`) | the client skip loop also gets "Already" |
| Rite rows | server (doom actions) | a crossed mark latches; it is silent after close (`doom-bar.js:281`) | no timer left to save |
| Cut: `deduction_decidable_*`, `npc_display_name_*`, `lodge_rite_overdue` and its timer | — | — | these would have resumed (monotonic: tamper fades only unheld cells, `deduction-runtime.js:1195`; timers via `scenario-timer-dispatcher.js:57-118`), but they are no longer needed |

## The simplest build

Engine keys: **`verdictBeat`** (required), plus **`stakes.solvedTaskLost`** and **`skippedLabel`** (optional, owner
Q3). Cut: `decidableGlobals`, `markGaps`, `foldMarks`, `displayName`, `openingGraceMs`, the `toastRightEarly` name and
the `OVERRIDABLE_KEYS` growth. The regen settings are existing data. The timer is cut.

What the hasty player gets: confirms that say "final", one named beat per call in the chat, no late toast stack, a
"there's no getting every call right now" line on the first error, the missed cultists named as they step out, a ring
they can leave, regen up to 80 %, and an honest rite prompt.

## Packets (corrected)

| Packet | Owns (alone) | Work | Starts |
|---|---|---|---|
| **E1** deduction engine | `systems/deduction-runtime.js`, `app/models/break_escape/deduction_case.rb`, `ui/objectives-panel.js`, `scripts/validate_social/deduction.rb`, `scripts/scenario-schema.json`, README index block, their tests | `verdictBeat` (silence ink-source outcome toasts; KO/fight toast as `warning`); `PUBLIC_KEYS` += `verdictBeat` (M3); the validator warning (m7). Optional (Q3): `solvedTaskLost` in the verdict path, `skippedTasks` in the answer, the runtime's skip loop in `applyVerdictAnswer`, `skippedLabel` | **Wave A, but only after the settling-clue agent has committed, or has confirmed it will not edit `deduction_case.rb`.** Do not touch `social-deduction.js` or `deduction_eval.rb` |
| **I1** suspect inks | five `ded_l_<s>.ink` and their compiled `.json` | 1a choice and confirm (with m6), 1c first favour only (m5), 2a beats (m6, m10, silent `else`), the first-error line; `inkcheck`/`loopcheck` per suspect; dialoguelint counts equal across the five | Wave A |
| **I2** handler ink | `ded_l_handler.ink` and its `.json` | named report beats; beats at `:387` and `:395` (M5); hub rite line with no deadline; `close_check` "One moment" | Wave A |
| **D1** data, no new keys | `erb` | 1e; 2b `toast: false` on three sources, drop the `onMissedGuilty` hint and the ten `lose_ally` texts; 2c handler hints into the stirs/robes `toast`, delete the hint actions, delay 8000; 3a ten arrival rows replacing `erb:6202-6206` (M4), doormen (m9) and stands hints; 3b ring 2 (m12); 3c regen; §4 two rite rows, no timer (M2, m11); validator at 0 errors; `lodge-tide-sim.test.mjs` | Wave A |
| **D2** data, new keys | `erb` | `verdictBeat: "ink"`; optional `solvedTaskLost: "verdict"` and `skippedLabel: "lost"` | Wave B, after E1, I1, I2 and D1 |
| **L** live proof | none | reckless replay, finale, careful regression, mixed (the plan's four checks, minus the cut keys and the two-minute close) | after D2; then top up TTS |

E3 is folded into E1: there are at most three keys. Every wave-A packet owns its files alone. The only file shared with
the outside agent is `deduction_case.rb`, so E1 waits for that agent.

## Owner questions

1. **Should the caution line depend on what the player holds?** Recommend **no**. Show it the same way every time,
   and say "final" in the confirm. A conditional line gives a free readiness check (M1).
2. **Should the case close by force two minutes after the rite?** Recommend **no**. Use an honest prompt with
   "Name someone first" and no deadline. Naming the rest at that point is recovery, and a wrong name still costs on
   the score and in the debrief (M2).
3. **Should the "Get every call right" task show as lost at the moment of the first wrong call?** Recommend **yes,
   but in the second step**: ship the ink line now, and add `solvedTaskLost` and `skippedLabel` in E1 once
   `deduction_case.rb` is free. Skip `markGaps`.
