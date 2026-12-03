# BOARD_HINT_STRENGTH review, round 1 (2026-12-03)

Reviewed: `missions/BOARD_HINT_STRENGTH.md` (571884f80), against `reviews/LODGE_PERSONA_CAREFUL_1.md`,
`scenarios/eh_lodge/scenario.json.erb` (brief line 58, board config 3736-4210, doom 4615-4660),
`ink/ded_l_handler.ink` (HEAD), and the engine: `minigames/intel-board/deduction-model.js` and `deduction-view.js`,
`ui/scenario-timer-dispatcher.js`, `utils/global-condition.js`, `systems/game-clock.js`,
`app/models/break_escape/deduction_case.rb`, `app/models/break_escape/game.rb` (server-owned globals).

## Verdict: GO with changes

The diagnosis is right. A1 (checklist profiles), A2 (the star) and A4 (the handler names Quayle) do the thinking for
the player, and the counting step should stay. But the proposal builds more than it needs to. Two of its mechanisms
fail against the code as it stands (M1, M2). The time-driven rung 1 would give most careful players the star and
the plain reading before their first call (M3). Two of the three lore rewrites now read to a different rule, or to
none (M4).

Build a smaller version. Rewrite the profiles with the nouns kept, rewrite the handler line, and let the handler
**offer** a plain reading that the player chooses to hear. The offer comes after a wrong call, or after a long
quiet spell. Hearing the plain reading brings the star back. That needs one small engine key (`showMarked`). It
does not need `"pips"`, `countsNamesWhen`, `nudgeWhen`, rung 2 or any stakes edits.

Counts: **5 majors, 10 minors, 3 owner items.**

## Answers to the brief's questions

**Can existing set_global effects and timers drive the ladder?** Yes, with conditions:

- Timers can do it. `timers[]` with `startOnGlobal`, `delayMs`, `condition` and `setGlobal` works. Timer state
  (fired, cancelled, started) is saved by state-sync and comes back on resume. A timer's `setGlobal` emits
  `global_variable_changed:<key>`, so a handler `eventMapping` can react to it. `showCountdown` is opt-in, so a
  hint timer shows nothing on the HUD. Two cautions: the timer's own condition parser is not
  `global-condition.js` (M2), and timers count wall time that does not pause during conversations or minigames
  (`game-clock.js`; M3).
- Stakes `set_global` is the wrong tool here (M1). Every key a stakes list sets becomes a server deduction global
  (`deduction_global_names_in`, `deduction_case.rb:327`), and the server drops client writes to those keys
  (`game.rb:982`). If the stakes rows, the timer and the ink all write one rung key, the timer and ink writes are
  lost on the next sync. Also, `set_global` writes a fixed value, so it cannot add one to a rung.
- The wrong-call trigger is already there. With `reveal: "now"` the server writes `deduction_wrong_calls` and
  `deduction_missed` on every verdict (`deduction_case.rb:384`, `:714`). The handler ink already declares
  `deduction_wrong_calls` as a VAR. The `eh_circle_warned` escalation at wrongCount 1 already fires the handler's
  `circle_warned` knot. So the build needs **no stakes edits**.

**Does countsView need a new `"pips"` value?** No. Today any value other than `"list"` gives the grid with names
(`deduction-model.js:127`, `deduction-view.js:111-115`). Hiding the names would only need a boolean or condition,
`countsNames` (default true), next to `grid`. A new enum value whose meaning depends on a second key is the wrong
shape. Better still, keep the names (M5).

## Majors

**M1. Ladder keys written by stakes become server-owned, so the ladder breaks on reload.** As shown above: if
`onWrongGuilty` or `escalation` set `lodge_hint_rung` (or `_r1`/`_r2`), that key joins
`serverDeductionGlobals`. The timer's and the handler's writes to it then live only in the browser and are dropped
by `merge_global_variables!`. After a reload the rung goes back down. Because the timer is saved as fired, it
does not fire again. **Fix:** stakes never write a hint key. Read `deduction_wrong_calls` and `deduction_missed`
(server-written already) in conditions. The client writes its own keys (`lodge_plain_offered`, `lodge_plain_read`)
from the timer and the ink. Declare both in `globalVariables` as `false`.

**M2. The proposed timer condition misparses.** `scenario-timer-dispatcher.js` `_evaluateCondition` handles `!`
by stripping the literal `!globalVars.`. It has no parentheses and no `||`. So `!(globalVars.lodge_hint_rung >= 1)`
looks up a variable named `"!(globalVars..."`, which is undefined, and the condition is always true. Timer t1 would
then set rung 1 even after the player had reached rung 2, and push them back down. **Fix:** use booleans and the
`!globalVars.x` form that the ca10 and ca16 timers use. Never use a numeric rung.

**M3. Applying rung 1 automatically at 15 minutes defeats the change for most players.** Timers count wall time
from the briefing, and that time keeps running in conversations and the board. The careful run took about 35
minutes, most of it talking. A 15-minute auto-rung would show the star and give the plain reading to nearly every
first-timer before their first call. That fails the proposal's own success test ("careful persona with rung 0 or
1 only, reports I worked it out"). **Fix:** time and wrong calls only *make the offer*. The handler texts once:
"If the profiles read like scripture, ask me. I'll read them plainly." The player chooses to ask, so a stuck
player always has a way out and a careful one keeps the puzzle. Proposed triggers: 20 minutes after
`eh_briefing_done`, or `deduction_wrong_calls >= 1 || deduction_missed >= 1`. Drop the immediate unasked plain
answer. Keep "asking costs nothing" (no tide cost), which is right.

**M4. The lore rewrites are not yet fair. Checked against the five truth rows:** Quayle has vestry, own name,
tattoo and sigil (guilty, Sworn; also fits Tidemarked). Menon has hall, DeepOne and keys (clear). Oduya has hall,
DeepOne and Codex leaf (guilty, Scribe). Wrona has terrace, no forum, tattoo and flask (clear). Hargreaves has
vestry, own name and a Codex photocopy (clear). The rules (`has`, `all`) are *sufficiency* rules: having the clues
makes you guilty.

- **Sworn** ("The sworn keep the Drowned Star about them. None of them would go down to the water without it.")
  states necessity (sworn means you have the Star), not sufficiency. A careful logician can refuse to convict
  Quayle on it. The new brief sentence makes it worse: "A sign alone proves nothing". The sigil is a starred sign,
  and for Sworn it alone *is* the proof. The current brief's "unless a rule above says so" was there for this
  reason. It maps to one rule only if the reader is generous.
- **Scribe** ("...a torn leaf, or a copy made by hand. Words can be lent. The Codex is not.") has two problems.
  "Made by hand" is false: Hargreaves's fact is "a photocopy" (`scenario.json.erb:3638`). And "The Codex is not
  [lent]" reads as "the leaf is the real proof", which points a reader at Hargreaves (leaf copy, no DeepOne). That
  is two readings. It does not map to exactly one rule.
- **Tidemarked** ("The tide marks its own on the skin. When the bell rang at 21:13, one who bears the wave stood at
  the vestry door...") reads first as "the tattoo marks the tide's own", which convicts Wrona (tattoo, terrace).
  The second sentence describes an event ("one who...") rather than a test, and suggests there is exactly one such
  person. This is the most likely wrong call the rewrite would cause, and each one costs +27 tide. It does not map
  to exactly one rule.

**Fix (recommended texts).** Keep every clue noun the board's cell labels use. Put the lore in the verbs and the
framing. State sufficiency ("whoever"). Make every AND explicit.

- Sworn: "The Drowned Star is given only to the sworn. Whoever carries one has taken the circle's oath."
- Scribe: "The circle's scribe writes as DeepOne and keeps a leaf of the Codex, or a copy of one. Others have
  written under that name; it takes the leaf as well."
- Tidemarked: "Whoever wears the wave tattoo and stood at the vestry door when the bell rang at 21:13 belongs to
  the tide. One without the other is not enough."
- Brief, in place of the cult-sign sentence: "Some things here are signs the circle leaves. Hold each person up
  against the whole profile: most profiles need more than one sign."

The proposal's fairness test should grade **verdicts, not rules**. Give each of 3 fresh readers (Haiku) only the
profile text and the five truth rows above. Each must return Quayle and Oduya guilty and the other three clear,
with none of them naming Wrona or Hargreaves. Run it on the old texts as well, as a control.

**M5. A3 (pips without names) cuts the part players liked and adds busywork.** The report calls the count step
"genuine deduction and felt good", and FUN_AUDIT §1 calls it the clearest win. The reasoning is in the pips ("two
leaves, one is Mei Lin's copy, so the other is Menon's or Oduya's"). The names only save the player scanning five
cards. Taking them away adds looking, not thinking. With A3 gone, rung 2 (`countsNamesWhen`, `nudgeWhen`,
summary nudge) has nothing left to do. **Fix:** leave out A3 and rung 2. If a blind run later shows counts are
still too easy, add `countsNames` (bool or condition, default true) then, not `"pips"`.

## Minors

- **m1. The debrief blocker is already fixed.** 9c0b33950 (13:36, two minutes before the proposal) stops the debrief
  saying "matched Sworn, not Tidemarked" when the suspect also fits the marked profile (`deduction-model.js:586-589`,
  plus a test in `social-deduction-board-model.test.mjs`). `lodge_p10_profiles_test.rb` pins Quayle fitting both
  profiles. Remove "fix this first" from §3. The builder only re-runs those two tests.
- **m2. The handler is a man** ("a man in his fifties", `ded_l_handler.ink:2`). §1's "in her voice" is wrong. Keep
  handler lines at 25 words or fewer, with no speaker prefix.
- **m3. Wrong source for the shared-login clue.** "Ravi lent her the login" is Siobhan's line about Delphine
  (`ded_l_secretary.ink:46`), not Quayle's gossip. The portal page also says "Forum name: DeepOne (a shared login)"
  (`scenario.json.erb:4878`), so the clue can be found in two places, which supports cutting it from the profile.
- **m4. Schema line numbers are stale, and the schema file has uncommitted edits by another agent.** `nudge` and
  `countsView` are now at `scenario-schema.json:1989/1991`, and the working tree adds `"list"` and
  `respawnCheckpoint`. Add `showMarked` as its own hunk once that work is committed. Never stage the whole file
  over someone else's changes.
- **m5. Count the vouch as well.** `wrongCount` and `deduction_wrong_calls` count only `wrong_guilty`. A player who
  vouches for a cultist (`missed_guilty`, +27 tide) is just as lost. Offer on
  `deduction_wrong_calls >= 1 || deduction_missed >= 1`.
- **m6. The star in the debrief.** The debrief has no star view of its own; the star only shows on the board, and
  that includes the closed board. For "always in the debrief", the lodge condition must include
  `globalVars.deduction_closed === true`.
- **m7. The test bridge must not leak the hidden star.** `deduction-view.js:740` exposes `cells[].marked` to
  `window.__test`. It has to report the hidden value, or the blind agent runs that check the change will see the
  star anyway.
- **m8. Tide budget: the claim holds, and no sim change is needed.** Start 23, drift to 35, wrong call +27: one
  wrong call reaches 62 (stirs), two reach 89 (robes), and the rite (100) needs three. "One wrong call then the
  ladder, still below the rite" is safe by arithmetic. Re-run `test/js/lodge-tide-sim.test.mjs` as a guard.
- **m9. "About the sigil." still signals the sigil.** The choice appears once the sigil cell is held. That is
  acceptable, because Sworn is a one-clue rule and the cell label already says "Quayle: the Drowned Star sigil".
  The §4 rewrite is the right size: the confirms name her at the moment of commitment, not before.
- **m10. The validator warning for unset globals in conditions is a nice-to-have.** Defer it. Declaring the two new
  globals covers this case.

## What to build (simplest version, in order, for a Sonnet builder)

Read `/data/tmp/scratch/AGENT_RULES.md` first. Stage explicit paths only.

1. **Profiles and brief (data).** In `scenarios/eh_lodge/scenario.json.erb`, replace the three `profiles[].text`
   with the M4 texts. In `scenario_brief` (line 58), replace the three old profile lines with the same texts, and
   the cult-sign sentence with the M4 brief sentence. Leave `rule` alone. Run the validator (0 errors).
2. **Fairness check.** Run the M4 verdict test (3 fresh Haiku readers, new texts, plus the old texts as a control).
   If any reader convicts Wrona, Hargreaves or Menon, or clears Quayle or Oduya, stop and report the wording.
   Do not tune it yourself.
3. **Engine key `showMarked`.** In `deduction-model.js` `buildDeductionModel`, compute
   `const starOn = closed || ded.showMarked === undefined || ded.showMarked === true || (typeof ded.showMarked === 'string' && evaluateActionCondition(ded.showMarked, g));`
   and set the cell's `marked: starOn && c.marked === true`. Change nothing else: `markedAtLeast`, the solver and
   the debrief reasons still read the clue config. Schema: `"showMarked": {"oneOf": [{"type": "boolean"}, {"type": "string"}]}`
   with a description that says absent means true. Add JS tests in `test/js/social-deduction-board-model.test.mjs`:
   absent leaves cells exactly as today, `false` hides the star, a condition hides it until true, and a closed board
   shows it. Confirm the bridge (m7) reports the hidden value. Fixtures A-D and SC1-7 must not change.
4. **Lodge globals and timer.** Add `"lodge_plain_offered": false, "lodge_plain_read": false` to `globalVariables`.
   Add a `timers` block: `{ "id": "lodge_plain_offer_t", "startOnGlobal": "eh_briefing_done", "delayMs": 1200000,
   "condition": "!globalVars.lodge_plain_offered", "setGlobal": { "lodge_plain_offered": true } }`. Board config:
   `"showMarked": "globalVars.lodge_plain_read === true || globalVars.deduction_closed === true"`. Keep
   `countsView: "grid"` and `nudge: false`. **No stakes edits.**
5. **Handler ink (`ded_l_handler.ink`; check `git status` first, because another agent has touched this file
   today).**
   - Add VARs `lodge_plain_offered` and `lodge_plain_read` (both false). `deduction_missed` is already declared.
   - Add a knot `plain_offer`: "If the profiles read like scripture, ask me. I'll read them plainly." Add a handler
     `eventMapping` on `global_variable_changed:lodge_plain_offered` to that knot, copying the
     `eh_circle_warned` mapping at `scenario.json.erb:318`.
   - In `circle_warned`, after the existing line, add `{ not lodge_plain_read: If the profiles are the trouble, ask
     me to read them plainly. }`.
   - Hub choice, after "Where do I start?":
     `+ {not deduction_closed and not lodge_plain_read and (lodge_plain_offered or deduction_wrong_calls > 0 or deduction_missed > 0)} [Read me the profiles plainly.] -> plain_read`
   - Knot `plain_read`: speak the three plain lines from proposal §3 (each 25 words or fewer), end with
     `#set_global:lodge_plain_read:true`, set `~ lodge_plain_read = true`, and add one line: "The board will show
     you their signs now." Then `-> hub.choices`.
   - Sigil knot: apply proposal §4 as written (line, the "Confront whoever carries it." choice, the watch reply).
     The confirms keep her name.
   - Recompile, run dialoguelint, repin any handler bridge assertions, and update the header comment (the sigil
     bullet and d15=b).
6. **Tests.** Under the lock: the JS model and board tests, `lodge-tide-sim`, `validator-social-deduction`,
   `bin/rails test test/controllers/break_escape/lodge_p10_profiles_test.rb` and the other lodge controller tests.
   Add one resume check, by test or in the live bridge: ask for the plain reading, reload, and the star is still
   shown, the choice is gone and the timer does not re-offer.
7. **Blind runs (not the builder; the orchestrator schedules them).** A careful persona and a hasty persona, BC3
   format, next to `LODGE_PERSONA_CAREFUL_1.md`. Success: careful gets 5/5 without asking and reports working it out;
   hasty makes at most one wrong call, takes the offer and finishes; first call at about 15 to 25 minutes. Tune the
   20-minute offer from these runs.

Rollback: remove `showMarked`, the timer and the two globals from the lodge, and revert the texts. The engine
default is unchanged.

Deferred until a blind run asks for them: `countsNames`, `nudgeWhen`, any second rung, and the validator
unset-global warning.

## For the owner (3 items, with my recommendations)

1. **Profile wording.** Approve the M4 texts, which keep the lore voice and the card nouns, in place of the
   proposal's §3. *Recommend: yes.* Riddle-style profiles move the difficulty from deduction into reading
   comprehension and invite wrong calls on Wrona.
2. **A4 against d15=b.** The handler no longer says "it's Harriet Quayle's" before a call. The file leak d15
   accepted is unchanged, and the confirms still name her. *Recommend: yes.*
3. **Scope.** Ship the smaller ladder: the handler offers the plain reading (20 min, or a wrong call or vouch), the
   player asks for it, and the star then returns. That needs one engine key (`showMarked`). Drop `"pips"`,
   `countsNamesWhen`, `nudgeWhen`, rung 2 and auto-applied hints. *Recommend: yes.* It is size S, a Sonnet build
   with one opus55 review, and it can grow later if blind play shows players getting stuck.
