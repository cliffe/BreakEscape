# P10-K-D ink: handover

Commits `f1a82bec1` (stories, clue-label parity, final-call warning) and `32ca161f0` (tone-parity fixes).
Scope: plan §9.4, ink half, on top of `P10-K-D-data.md`.

## What was written (`scenarios/test_social_deduction_d/ink/`)

- **Steward** `ded_d_steward.ink`: knots `start`, `topics` (re-entry line, wary and not) with stitch
  `topics.menu`, `ask_sato`, `ask_chen`, `ask_mensah`, `ask_glass` (gated `d_glass_smudged and not
  se_intel_d_devries_carry_1`, the lost-lift fallback, the data handover's line verbatim), `wary` (Narrator
  opener + the same vague line every time), `charge` (−15 from Q2; one tell, in their voice, only on the
  charge that crosses wary, B's `was_wary` pattern), `kind_word` (+20 once), `leave`. Each grant is
  followed by one more line before the hub.
- **Conductor** `ded_d_conductor.ink`: same shape; four clue topics (`ask_sato_pass` "came from the Archive
  reading room", `ask_devries_pass`, `ask_volkov_pass`, `ask_volkov_want`); `kind_word` gives
  `#give_item:key:d_master_key` on its own line above the line it goes with. Influence −15 after his 2nd
  answer as the bridge expects.
- **Guard** `ded_d_guard.ink` (phone, no prefixes): `start`, `hub`/`hub.menu`, `next_stop` (reads
  `d_stop_1..4`), a new `at_stop` (fair warning: a stop takes anything not picked up or asked about),
  `leave`. After stop 4 she warns that the call on the car 5 board is final.
- **Passengers** (`ded_d_sato/chen/devries/volkov/mensah.ink`): identical shape: warm `start`, re-entry
  `hub`, `hub.menu` with small talk ("Long way to the coast?", the guarded line), one object topic with a
  `Narrator:` line, `leave`. Chen, Volkov, Mensah grant their shown item on the Narrator line
  (`#grant_fact:d_chen_carry_2`, `d_volkov_carry_2`, `d_mensah_carry_1`). Sato (`ask_lost`, the empty seat)
  and de Vries (`ask_paper`, the newspaper on the table) grant nothing; their topics are gated on
  `se_intel_d_sato_carry_1` / `se_intel_d_devries_want` so all five behave alike (vanish once the related
  fact is held). No suspect's own word grants anything. Header comments are the same for all five and do
  not state the truth.

## The close

D closes only through the car 5 board's final call (`verdicts.when: "final"`), so there is no
`#verdict_close` in ink. The warning is the case's `strings.finalConfirm` (added,
`scenario.json.erb:2296-2298`): "This closes the case. One wrong or missed call and the ritual completes.";
the board's "Go back" is the "Not yet". The guard's stop-4 line (`ded_d_guard.ink:28-29`) repeats it in voice.

## Data edits (clue-label parity with A, plan §9.4 "take A's labels and clauses")

- `garden` gains A's clause "was in the garden" (`scenario.json.erb:2129`).
- `wants_promotion` label "wants a post in the Archive" → A's "wants a promotion" (`:2139`). The brief's
  wording ("a post in the Archive") and the fact's own label/text (`:1898`) are unchanged: they describe
  de Vries's advert, not the shared clue. All other shared labels/clauses already matched A.

## Tone-parity read

Fresh Sonnet reviewer, truth hidden, five passenger files only. First read: no confident guess (max 30 %),
but it found a structural tell (the two passengers with no object topic used `*` and had no Narrator line),
a shared "work" dodge in two guarded lines, and an apology in one. Fixed in `32ca161f0`: every passenger
now has the same two-topic shape with a Narrator line, guarded lines are spread (work, privacy, a question
back, a personal reason, a long week), no apologies. No line hints at a plan, payer or threat. Not re-run
after the fixes.

## Proof

- Compile: 8/8 compiled, 0 failed.
- `validate_scenario.rb …/scenario.json.erb --strict-social`: exit 0, **0 errors, 4 warnings**
  (`commandBoard`, 2× `fail_mission reason`: queued for the lint fixer; the expected rfid `d_door_release`).
  No SOCIAL/deduction finding, so DL6/DL8/DL9 quiet (DL8 re-run). The data handover's dialogue-lint warning
  is gone.
- dialoguelint: `Totals by rule: none`; max words 21 (cap 30 face to face, 25 phone).
- inkcheck: every story from `start` clean (witnesses also with wary, and wary + `d_glass_smudged`);
  loopcheck clean on every hub (`topics` for the witnesses, also with `d_glass_smudged`; `hub` elsewhere).
- `bin/test-js test/js/social-deduction-eval.test.mjs test/js/validator-social-deduction-eval.test.mjs`: 2 passed.
- No room changes, so door alignment is as the data handover (4/4).

## Notes and open items

1. dialoguelint's channel heuristic labels the steward `[phone]` (it picks the guard's nearby `npcType`,
   `dialoguelint.mjs:1090-1099`). Harmless here (steward lines ≤ 21 words, no phone-prefix finding), but
   a lint-fixer item.
2. The validator writes `dungeon_graph.*` into the fixture dir; moved to `tmp/delete/kd_graph/` to keep
   `git status` clean.
3. The knot list matches the data handover except: the witnesses' menu is the stitch `topics.menu` and the
   passengers' is `hub.menu` (B's re-entry pattern); new knots `ask_lost`, `ask_paper`, `small_talk`, guard
   `at_stop`. Bridges (T0-D) should converse by choice text, not knot.
4. Not checked live in the browser (no bridge yet): the conductor's give_item tag form and the wary tell
   timing rely on the same binding as fixture B.

## Round 1 review deviations (KD_R1)

Plan §9.4 text changes (old -> new), applied to the fixture and to be mirrored in the plan by its owner:
- Brief (KD-R1-7): "wanting the Codex or a post in the Archive," -> "wanting the Codex or a promotion (a post in the Archive, say),". `briefText` unchanged.
- Brief (KD-R1-1): added after the stakes line: "Knocking a passenger out counts as a call too: knock out an innocent and the ritual completes."
- Fact `d_sato_carry_1` (KD-R1-8): "It's the only bag Sato brought aboard." -> "It's the only thing Sato brought aboard."
- Guard log row (KD-R1-6): "Luggage rack, car 3" -> "Seat 3B, car 3" (bridge D3 label check).
- Fact `d_sato_want` text (KD-R1-2): "ask twice whether" -> "ask whether".

## Round 2 review deviations (KD_R1 round 2; orchestrator: parity wins over §9.4's exact routes)

Route changes (old -> new), to be mirrored in plan §9.4 by its owner. DL8 and DL6 re-run (§10.1): the
evaluator over the new routes gives exactly §9.4's hand check (opening 0 of 5 decided; +car 2 clears Chen;
+car 3 convicts Sato and de Vries; +car 4 convicts Volkov, clears Mensah; +car 5 clears Mensah; cars 1-4
decide all five). Validator `--strict-social`: 0 errors, no DL6/DL8 finding. No clue moved room, so no
K-packet clue move was needed.
- `d_chen_carry_2` (notebook): Chen's ink (`ask_reading`, Narrator grant) -> a notes item `d_chen_notebook`
  with `revealsFacts` inside a new locked case `d_chen_case` (car 2, key lock `d_briefcase_lock`, same pins as
  the briefcase, so the lockpick or the conductor's master key opens it); `routes: []`. Also KD-R2-3 (lock parity).
- `d_volkov_carry_2` (ward charm): Volkov's ink -> object `d_volkov_bag` "Bag on seat 4B" (car 4, `triggerOnInteract` grant).
- `d_mensah_carry_1` (umbrella): Mensah's ink -> object `d_mensah_umbrella` "Umbrella by seat 5A" (car 5).
- `d_devries_pass`: the conductor -> object `d_devries_ticket` "Ticket on the table" (car 3). Fact text now
  "Lucas de Vries's ticket is stamped at the lecture hall."
- `d_volkov_pass`: the conductor -> object `d_volkov_ticket` "Ticket on the table" (car 4). Fact text now
  "Dmitri Volkov's ticket is stamped at the garden gate."
- `d_chen_pass`: ticket -> ticket + the conductor (new topic `ask_chen_pass`).
- `d_mensah_pass`: ticket -> ticket + the conductor (new topic `ask_mensah_pass`).
- Result: no passenger's own topic grants anything (each points at something to look at); every passenger's
  pass is on an object in their own carriage (Sato's is the rack label, the stop-1 fade); the conductor's four
  topics are Sato, Chen, Mensah (passes) and Volkov (want), two guilty and two clear. Conductor-only facts
  drop from four to two (Sato's pass after the fade, Volkov's want); his budget is unchanged (four topics,
  kind word). KO of Chen, Volkov or Mensah no longer removes a route (strictly easier).
- Phone `d_devries_phone`: `name` "Phone on the seat" -> "Seat 3B"; `sprite` "phone1" with `spriteVariants`
  on `deduction_faded_d_devries_carry_2` -> "empty_spot1" (new transparent 20x17 asset). The engine has no
  name variant (`resolveObjectField` is only called for observations, sprite and hints), so the name is
  neutral instead of switching.

Knots: conductor `ask_devries_pass` and `ask_volkov_pass` removed; `ask_chen_pass` ("Where did Ms Chen in
carriage 2 board?") and `ask_mensah_pass` ("Where did Mr Mensah in carriage 5 board?") added; menu order Sato,
Chen, Volkov want, Mensah. Passenger knots and choice texts unchanged; `ask_reading`, `ask_charm`,
`ask_umbrella` no longer carry `#grant_fact`. Guard: KO warning added in `next_stop` (before stop 1) and `at_stop`.

### For the shared files (owner of `atoms.js` / `conformance.json`)
`test/js/fixtures/social_deduction/atoms.js` D.atoms, replace:
- `chen_ink` -> `{ id: 'chen_case', room: 'd_car2', facts: ['d_chen_carry_2'], req: car(2) }`
- `volkov_ink` -> `{ id: 'volkov_bag', room: 'd_car4', facts: ['d_volkov_carry_2'], req: car(4) }`
- `mensah_ink` -> `{ id: 'mensah_umbrella', room: 'd_car5', facts: ['d_mensah_carry_1'], req: car(5) }`
- `cond_devries` -> `{ id: 'devries_ticket', room: 'd_car3', facts: ['d_devries_pass'], req: car(3) }`
- `cond_volkov_pass` -> `{ id: 'volkov_ticket', room: 'd_car4', facts: ['d_volkov_pass'], req: car(4) }`
- add `{ id: 'cond_chen', room: 'd_car4', facts: ['d_chen_pass'], req: car(4), witness: 'ded_d_conductor', charged: true }`
  and `{ id: 'cond_mensah', room: 'd_car4', facts: ['d_mensah_pass'], req: car(4), witness: 'ded_d_conductor', charged: true }`
- planStates: in the three bridge states replace `cond_devries`, `cond_volkov_pass` with `devries_ticket`,
  `volkov_ticket` (claims unchanged: same facts held).
`conformance.json`: the D single-room cases hold explicit fact sets; `D opening + d_car3` should add
`d_devries_pass`, and `D opening + d_car4` should drop it and add `d_chen_pass`, `d_mensah_pass`; regenerate
`expect` with `evaluateAll` (my probe gives the same statuses as now). Both tests pass unchanged meanwhile.
