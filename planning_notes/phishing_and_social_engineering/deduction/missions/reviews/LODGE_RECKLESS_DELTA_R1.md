# Lodge reckless fix: delta review R1

Reviews the build of `LODGE_RECKLESS_FIX_PLAN.md` against `reviews/LODGE_RECKLESS_FIX_R1.md` on `build/deduction`
(tree at 3f2f191af plus two fix commits below). Commits: 2613b6ac1 (D1), 22b60179a (I2), 798301f18 (I1),
dc328b85c, 9faa9bb81, 2f864c346 (E1), 46da39fac (D2), 027068ea0 (debrief settling clue).

## Verdicts

| Commit | Packet | Verdict |
|---|---|---|
| 2613b6ac1 | D1 erb data | **GO** (D-m1, D-m2 minor). Tide-sim test update pending, see Tests. |
| 22b60179a | I2 handler ink | **GO** (one wording fix landed, I2-m1). |
| 798301f18 | I1 five suspect inks | **GO** (one wording fix landed, I1-m1). |
| dc328b85c | E1 engine | **GO** (E-m1 minor). |
| 9faa9bb81 | E1 objectives panel, finish test | **GO** |
| 2f864c346 | E1 validator, schema, README | **GO** (E-m1 minor). |
| 46da39fac | D2 key wiring | **GO** |
| 027068ea0 | debrief settling clue | **GO** |

No majors. 0 blockers. Six minors, two fixed here.

## R1 majors

| Id | Status | Evidence |
|---|---|---|
| M1 caution line | **Fixed** | The vouch and accuse confirms are conditionless in all five inks. They key only on `doom_threshold_rite`, which is public tide state, never on what the player holds. No `decidable` key or VARs exist. |
| M2 forced close | **Fixed** | No `lodge_rite_close_t`, `lodge_rite_overdue` or timer (grep 0 in erb and ink). Two rite rows ("Go below" with "Name someone first" or "One moment"), no deadline. The handler hub line has no deadline. |
| M3 PUBLIC_KEYS | **Fixed** | `verdictBeat` is in `PUBLIC_KEYS` (dc328b85c), and still is after the `showMarked` merge (`deduction_case.rb:25-26`). A Rails test checks it is present when set and absent otherwise. |
| M4 arrival rows | **Fixed** | Ten rows, two per suspect. Each is `outcome === 'missed_guilty'` joined with `&&` to `verdict === 'clear'` ("You spoke for them upstairs") or `verdict === ''` ("Nobody named them upstairs"). `missed_guilty` is true only of a guilty suspect, so no innocent is robed. Only these two verdict values can precede a miss: a KO writes `guilty` and its outcome is `right_guilty`. The rows run after disclosure. |
| M5 beats | **Fixed** | The handler has 7 `#verdict` lines (5 reports, 2 sigil calls), each with a beat. The suspects have 2 each (10). Every `else` is silent. The DL12 validator on eh_lodge shows no beat warning. |

## Checks asked for

**Handler and suspect parity.** The facts agree (name, outcome, tide). The wording differs by voice: the handler says
"Watch the tide", the suspects' Narrator says "the tide comes in hard". I judge that acceptable (a phone handler
advises, the Narrator describes) and left it, so this is not a finding. The first-error line was "No getting every call
right now" in the handler and "There's no getting every call right now" in the suspects. Fixed to the suspects' form
(I2-m1).

**Can a player hear the first-error line twice?** No. Both sites read `deduction_wrong_calls + deduction_missed == 1`
straight after the awaited verdict. The server writes the count in the same request as the outcome
(`deduction_case.rb:382-383`), and the count only grows. The second error makes it 2. The line needs a wrong outcome at
count 1, so it fires on exactly the first error, from whichever of the handler or a suspect made the call. If the first
error is a fight KO (no ink beat), the player hears it from neither. That is a gap, but it is only silence (see F-n1).

**Guilt leak.** I compared the added lines of the five suspect inks after normalising names and pronouns. They are
identical except for each file's own `deduction_favour_*` VAR list. The vouch choice text is now one string ("Vouch
for her. That's my call on her.") where the old five differed. Confirms and the "favour is only a favour" line
carry no evidence-dependent text. The outcome-keyed beats run only after the verdict is recorded.

**Favour line once-only and blind spot.** The line shows if this suspect has no verdict and none of the other four
`deduction_favour_*` is set. The own flag is rightly excluded, because the server writes it on `#deduction_favour` in
the same knot. The blind spot (F-n2, accepted): if the player's first favour is for a suspect who already has a verdict,
the line is skipped and the flag is then set, so it never shows. This is rare, because a verdict on a suspect ends
that suspect's favour route. It costs a missed reminder, never a wrong statement.

**Cap branch.** Each suspect does `~ temp tide_capped = doom_threshold_rite` before `#verdict`, so the beat describes
the tide as it was when the player chose. The server writes `doom_threshold_rite` while running the outcome actions,
before the awaited tag returns, so reading it after would give the post-call value. That would flip the crossing call
to the "can't rise any higher" wording. The temp prevents it, so the crossing call correctly says "comes in hard". The
handler reads the flag after the verdict. For the crossing call it says "The tide's at the top now", which is true.
Past the cap it says the same, still true. The two readings give the right sentence in each case.

**Rite rows in the server grammar.** `ActionCondition` splits on `||` first, then `&&`, with no parentheses. Row 1 is
five `closed !== true && verdict_s === ''` alternatives. Row 2 is a single `&&` chain of `!== ''`. Both parse
(`''` matches the literal regex). `deduction_verdict_*` is seeded `""` in `globalVariables` (erb:4755). The crossing
verdict's own global is stored before the doom action runs. Exactly one row matches, with the case open.

**Engine keys opt-in.** `verdictBeat` is read as `deduction.verdictBeat === 'ink'` and `solvedTaskLost` as
`=== 'verdict'`. `skippedLabel` falls back to "skipped". No other scenario sets any of them (grep). SC1-SC7 (the
board-model test) pass. The README, schema and validator carry all three.

**solvedTaskLost with the client skip.** The server skip is trusted, and the runtime then calls `skipTask`. That POST
gets "Already skipped" with `success: true` (`game.rb:6055`, before the server-only guard), so the client does not
revert the task. Good.

## Tests

- JS: `social-deduction-runtime-events`, `objectives-skip`, `validator-social-deduction`, `social-deduction-eval`,
  `social-deduction-board-model` pass. `lodge-delta-r1` and `lodge-plain-hint` pass.
- `lodge-tide-sim.test.mjs`: 6 failures (tests 23, 24, 40, 45, 52, 57). These are D1's intended changes (ring radius
  2, `toast: false` sources, the new rite rows, arrival rows). **Not edited, as instructed.** They await the owner.
- eh_lodge validator: 0 errors, 87 warnings (none from verdictBeat or solvedTaskLost).
- inkcheck and loopcheck: clean on handler, quayle, menon, wrona. Freshly compiled JSON is identical to the committed
  JSON for all six inks. dialoguelint reports no rule hits.
- Rails under the flock: `deduction_case_test`, `deduction_finish_test` and `deduction_eval_test` pass, 92 runs, 0
  failures.

## Findings

| Id | Sev | Finding | Status |
|---|---|---|---|
| I1-m1 | minor | "Prof. Harriet Quayle is clean." reads as a hygiene or police-record word, and on a vouch it asserts more than the game knows. It also clashes with the accuse beat ("is one of the circle") and the verdict noun "Not a cultist". | **Fixed** (90162c223): "X is not one of the circle. The water draws back a little." in all five. |
| I2-m1 | minor | Handler first-error line "No getting every call right now" differed from the suspects' "There's no getting...". | **Fixed** (da9410c40). |
| F-n1 | minor | A fight or KO verdict that is the first error gets no first-error line. It still toasts (warning), so the player is told. | Accepted. |
| F-n2 | minor | Favour line skipped if the first favour is for an already-judged suspect. | Accepted. |
| D-m1 | minor | The "stirs" and "robes" mark toasts lost the `eh_briefing_done` and `deduction_closed` guards the old hints had. The tide cannot reach 50 before the briefing in practice, and a crossed mark is silent after close (`doom-bar.js:281`). | Accepted. |
| E-m1 | minor | The validator does not warn when `verdictBeat: "ink"` is set without `verdicts.reveal: "now"`. The outcome global is then never written and every ink beat's branches are dead, with the toast silenced. The lodge uses `now`. | Open: a one-line warning in `scripts/validate_social/deduction.rb` (`dl12_beats`). Not fixed here; E1's owner. |
| T-1 | note | Six `lodge-tide-sim` failures await the owner's go-ahead. | Open. |
| T-2 | note | The five suspects' "is not one of the circle" line and the handler's first-error line are new text. If the handler or Narrator lines are voiced, top up TTS (not checked).. | Open: check `tts_cache`. |

Another agent is editing `deduction_case.rb` `PUBLIC_KEYS` and an erb hunk for the offer conditions. I did not touch
either.
