# Lodge fix plan, wave 1 build: review round 1

Reviewed 3 Dec 2026 against `LODGE_FIX_PLAN.md` rev 3, at `build/deduction` 189a3d952 (the static checks ran there; HEAD
has since moved to 95bdeef0a, a showcase commit that touches no lodge file). Read-only review: no scenario, ink or code was changed.

Commits reviewed: H1 631cacff4; S1 c8466723f, e6a4c4daf, 80a5016a0; X1 44ebac410; D1 73f0a6d33, 7ef689093, 91b666797,
9645623a2, 02c6e0a06, b941f1b31, 33f704a53; E1 f0f65a497, ddf3e004b, fb0d185f1, 189a3d952.

## Proof run

| Check | Result |
|---|---|
| Validator `scenarios/eh_lodge/scenario.json.erb --no-graph` | **0 errors**, 72 warnings; one phone-call "no voice" warning (`ded_l_handler`, accepted until L9); dialoguelint "No dialogue lint findings"; no DL8 lines |
| DL8 walk on the pre-move data (`git show 73f0a6d33:…` into scratch, `--skip-ink`) | 2 DL8 errors ("opening rooms make 1 of 5 suspects guilty", "decide 3 of 5"), plus 4 DL8 one-room warnings: the walk finds F-002 |
| `test/js/lodge-tide-sim.test.mjs` | 66 tests, 66 pass |
| `bin/test-js` on the 17 deduction, lodge and has-type-sync files | 17 passed, 0 failed |
| Rails (flock, `RAILS_ENV=test`): `deduction_*_test.rb` (controllers and models) and `lodge_office_card_test.rb` | 162 runs, 1804 assertions, 0 failures, **1 error** (B1 below); reproduced alone |
| `ink_compiled_staleness_test.rb` | 2 runs, 0 failures |
| `bin/rubocop` on E1's Ruby | 3 files, no offences |
| Wave 1 live proofs (plan "Wave 1 live proofs", port 3100) | **not run yet**: no results in the tree |

## Findings

### Blocker (for the wave-1 train, not for starting wave 2)

**B1. E1's P10 Rails test is red.** `test/controllers/break_escape/deduction_routes_test.rb:293`:
`old.player_state['deduction']['verdicts']…` reads the in-memory `old`, which the verdict request never loaded, so
`player_state['deduction']` is nil (`NoMethodError`). It fails alone and in the run. The first three assertions pass, so
the "old save" branch is untested. Fix: `old.reload` before the delete (E1 follow-up). The train check cannot go GREEN on it.

### Major

**M1. The "right vouch" credits also credit innocents the player never vouched for.** `scenario.json.erb:2848-2852`
use `deduction_outcome_<id> === 'right_clear'`, but an innocent left unnamed is graded `right_clear` at the close
(`deduction_eval.rb` `grade_verdict`: anything but guilty counts as clear). The plan's own happy path (name two, leave
three alone) then ends with "You stood up for Ravi Menon, and you were right to." three times. That is F-087's fault
again, a reason the player did not give. Fix (D1 or D2): add the stored vouch to each of the five rows, for example
`&& globalVars.deduction_verdict_<id> === 'clear'` (a trust verdict is stored as `clear`, `chat-helpers.js:779`;
`deduction_case.rb:704`).

**M2. The vouched greeting is dead in all five suspect inks (it predates wave 1, but wave 2 builds on it).** Each hub tests
`deduction_verdict_<id> == "trust"` (`ded_l_menon.ink:39`, `ded_l_quayle.ink:49`, `ded_l_oduya.ink:40`, `ded_l_wrona.ink:40`,
`ded_l_hargreaves.ink:40`). The `#verdict:trust` tag stores `clear` (`chat-helpers.js:779`), so "My favourite person in the
building" and the other four never play. The five are equal, so it is not a tell, but P8 (wave 2) moves the favour gate
to "open while unnamed or trust", and the same mistake there would close every favour after a vouch. P13's inkcheck
runs with the verdict `trust`, which hides it: S2 should test with `clear`. Fix in S2's wave-2 pass: `== "clear"`.

**M3. Wave 1 leaves no way to get the key-safe code by phone.** X1 moved the pretext into the call knot `desk_call`, and
`start` only hangs up (`ded_l_secretary_line.ink:41-46`). The NPC has no `call` entry yet (`scenario.json.erb`
`ded_l_secretary_line`, :330-335), and nothing sets `lodge_alarm_firm_seen` (the validator also reports `lodge_desk_wary` as set
but never read). Until D2 lands P4's data, the only way into the office is dusting the key safe for prints. The plan
expects this (D2 wires it in wave 2), so it is not a fault, but: (a) D2's P4 data should be D2's **first** commit, (b) no
blind or live run should use a wave-1 tree for the office, and (c) the wave-1 live proofs do not cover it.

**M4. The summary nudge still tells the player when they could decide.** `"nudge": "summary"` (`scenario.json.erb:4161`)
prints the default "You could settle <n> more of them now." (`deduction-strings.js:84`). It names nobody, but it still
counts decisions (signposting budget rule 2), and it says so at the moment Menon becomes clearable by count, which is
the moment §5 wants to be the player's own. P2 asked opus55 to check this string in the lodge's voice; no `nudgeSummary`
override was made. Choose one (H2 or D2): a lodge override that says how to look rather than how many are ready (e.g.
"Something on the board has changed. Check the counts."), or `"nudge": false` now that the grid is there. The grid
itself is right (`countsView: "grid"`, :4160).

### Minor

- **m1. The P10 wording** (`deduction-strings.js:134-135`, `deduction-model.js:519`). `truthGuiltyMany` joins with a comma
  ("matched the Keyholder, Courier profiles"); it should read "the Tidemarked and Sworn profiles" (a last-item "and"
  join). `truthGuiltyCount` contradicts itself: "The evidence says: Cultist (your evidence had not met a profile yet)".
  Suggested: "The evidence says: <noun> (you named them by the count, before a profile was met)", which is what the plan's P10
  asked for ("says which count closed it"). Note too that the Rails test's cold case shows a count can mark a profile
  true with no cell held (`deduction_routes_test.rb:288-289`), so a pure count call can still read "matched the Insider
  profile". That is P10 as specified, but the next blind run should check whether it reads as earned.
- **m2. The plan's lodge-specific P10 proof is missing.** P10 asked for "Quayle named holding tattoo and vestry shows
  Tidemarked only; holding the sigil too shows both"; E1 tested only on fixture A. Add one lodge Rails case (E1 follow-up).
- **m3. The opening call starts on its joke.** For a normal answer, the first line is "Cultists, a rising tide and a bar.
  I've had worse evenings." (`ded_l_handler.ink:77`), before the hook (the bell at 21:13 and the vestry door). The
  callback and slow-answer openers are good. Put the hook first and the joke after the "Go on" beat. Also, the brief is seven spoken
  lines, and :79 has two facts (the cover and the rite), against the six-line budget (rule 5). The stance choice
  ("Who opened it?" / "Go on.") is cosmetic, which is acceptable in a call.
- **m4. Three boards in the foyer.** The brief says "Start at the board" (the case board), the office tip says "try
  the notice board" (`ded_l_handler.ink:216`), and the brass tide board also reads as "the board". The handler's wording
  is already exact. D2's notice-board text split (P4) should keep the notice board's name visible.
- **m5. Hargreaves's tip beat breaks parity.** It is the only one that names its subject: "She leans in and tells you,
  low, about her grandmother's charm. It goes on your board." (`ded_l_hargreaves.ink:117`). The other four say only
  "tells you, low". Use the plain form; the charm is handed over two lines later anyway.
- **m6. The desk line answers after the close.** `give_code` lost its `not deduction_closed` gate (the old
  `eh_called_alarm && not deduction_closed`), so after "We're closing the lodge up for the night" (:53) Siobhan
  will still read the code. That is harmless (nothing in the office matters then, F-085) but it reads oddly. Hide the
  claims when `deduction_closed`.
- **m7. The DL8 walk does not loop back into the route walk** (`scripts/validate_social/deduction.rb:2251-2272`). Cells
  reached through a mailbox are added after the favour and route passes, so a mailbox fact that is a favour's
  `unlockFact` or opens another route is not followed further. Only `seededMessages[].highlights[].grants` is read. This
  is fine for the lodge today; it needs a note in the validator README or a fixed-point loop round both walks.
- **m8. A `"reward"` favour whose reward grants a cell** would be a route the validator no longer counts
  (`routes_of` drops the favour route under `"reward"`). It is not in the lodge; add a check (E2 or later).
- **m9. Tasks on an old save.** `t_lodge_brief_answered` (:5687-5692) fires on a change of `eh_briefing_done`; a save
  that already holds it never ticks "Answer your handler". That matters only for in-flight dev saves.

### Nit

- The right-guilty greetings for Menon, Wrona and Hargreaves (S1, parity) never play in this case; they exist only for line parity, as intended.
- The Quayle cane credit drops "Prof." (`:2858`), unlike every other Quayle line.

## The questions asked

- **The opening call as a hook.** Mostly yes. It rings 1.5 s after `game_loaded`, rings until answered and has a
  callback (:248-255). The bell-and-door hook, the cover and "Nothing else counts" make a clear, short brief that ends on "Start at the board". It would land
  harder with the hook first (m3). It is voiceless until L9, as planned.
- **The board settings and the four tasks.** The grid is right. The summary nudge is still a readiness counter (M4).
  The four tasks (:4893-4918) count nobody and give nothing away. Task 2 keys on the only `case-file` object (:340, :5694),
  task 3 is completed by `onClose` (:4015), and task 4 is optional, so it shows as skipped when the case is not won. With
  the counter cut, the case is less of a worksheet, apart from M4.
- **The tide.** It is visible movement, not pressure. Drift pauses in conversations and minigames (the board too), so
  a typical 25 to 30 minute case gets 10 to 15 unpaused minutes: 1.2 to 1.4 or 1.5 ft, then a stop at 1.8 ft. The real
  pressure is a wrong call (+27, about 1.4 ft at once), and the brief now says exactly that. This is honest to D18; no
  change needed for wave 2. The next blind run should note whether the player sees a tick.
- **The ending keyed on the missed count.** Correct. The close hint uses `deduction_missed === 0` (:4032), and the credits
  and the Codex margin use `eh_lodge_missed === 0` (:2831-2832, :2551). The Dreamer tier, the score task and the lighting dip stay
  on `deduction_solved`. The mixed route shows "gaps" with "Something below is waking", which S1 checked as one beat.
- **Missed cultists walk out.** Yes. There are five `lose_ally` rows of the same shape in `onClose` (:4016-4020), on
  `missed_guilty`, so a cultist left alone goes too. `lose_ally` walks out of view or hides (`apply-actions.js:842-855`). The close effects
  replay on `game_loaded` (`deduction-runtime.js:989-995`), so a reload keeps the posts empty. The five "voice is in the
  chant" hints (:5943-5947) sit under `fb_figures >= 1` (it is 2). The live Escape-dismissal proof is still to run.
- **No free route to Oduya, and DL8.** `onEarn` is on the `where` facts (:4065-4066). Oduya's `where` comes from the
  office door log (`t_lodge_03`) or the selfie on her PIN-locked phone (`t_lodge_08`), and neither is in an open room. DL8 is
  clean at HEAD and fails the pre-move export, so the walk catches F-002.
- **favourGrants and the debrief profiles.** The engine is clean and opt-in (`deduction_case.rb:477, 510-515`). The schema,
  README and validator sites match the plan (`routes_of`, `route_opens?`, DL30, DL14, and the DL14 room warning skipped). The
  lodge does not set it yet (D2). For the wording, see m1.
- **Dialogue parity.** It is real: all five suspect inks have 43 speaker lines, 7 Narrator lines and 21 knots, and
  dialoguelint is clean. Two cracks: Hargreaves's tip beat (m5) and the dead trust greeting in all five (M2).
- **The desk line: pretexting without a how-to.** Yes. The success path is the game's own: a named supplier (read
  off the board) and an on-site reason. Each refusal is a defender's answer (place the caller, check back through the
  contract contact, ring the firm), and Siobhan's "I shouldn't read codes down the phone, but…" marks the lapse. There is
  no technique outside the fiction. It is unreachable until D2 wires it (M3).
- **New give-aways or dead ends.** No new give-aways: Kwame's "the professor's sherry glass" is one pointer to a print source,
  Gwen's line is narrower, and the named greetings tell the player no more than the tide already does after a call. Dead ends:
  M3 is temporary, by plan; M2 is an old dead branch.

## Verdict

**Wave 2 can start.** Nothing in wave 1 blocks wave 2's packets. Before the wave-1 train, and as early as possible in wave 2:

1. E1: fix B1 (`old.reload`), and add the lodge P10 case (m2) and the m1 strings.
2. D1 or D2: M1, the right-vouch credit gate (five conditions).
3. D2: P4's data first (M3), so the desk line works again before any live run touches the office.
4. S2: M2 (`"clear"`, not `"trust"`) in the same pass as P8's gate change, with inkcheck on `clear`.
5. H2 or D2: decide M4 (a lodge `nudgeSummary` override, or `nudge: false`).
6. Run the wave-1 live proofs (plan "Wave 1 live proofs"), which have not been run yet.
