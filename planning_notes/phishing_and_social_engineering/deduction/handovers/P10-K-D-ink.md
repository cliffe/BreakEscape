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
