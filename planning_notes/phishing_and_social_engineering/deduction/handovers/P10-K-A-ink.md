# P10-K-A ink (checkpoint 2): handover

Fixture A, "Open evening" (plan §9.2). This checkpoint wrote the stories and added the credits music event. The checkpoint 1
data is kept: Dr Ifeoma Okafor, and the coat bark on the neutral globals `a_coatcheck_1` and `a_coatcheck_2`.

## What was built

- **Five suspects** (`ink/ded_a_{okafor,venn,marsh,ishikawa,delacroix}.ink`). All five have the same shape:
  - `start` is a warm opener.
  - `hub` has a re-entry line, with a cold variant once a verdict is given, and then `= topics`.
  - `small_talk` holds one character line and one guarded line.
  - `accuse` gives the fixed warning, gated on `not deduction_decidable_<s>`, or "Once it's said", with a "Not yet" choice.
  - `accuse_go` carries `#verdict:accuse`.
  - `accused` has both arms in the suspect's own voice. The right_guilty arm praises the player's method. The wrong arm says
    what the suspect's reputation costs, then "You've got it wrong". It is followed by the neutral line "We're done here."
  - `leave`.

  The suspects grant nothing. Venn's `code` knot (2291, gated as in §9.2) and her `lectures` knot (flavour) are hers alone.
  Marsh's `ask_favour` names the reward, and her `favour_done` keeps `#deduction_favour` with neutral words.
- **Witnesses** (`ded_a_barstaff.ink`, `ded_a_intern.ink`) follow B's Tomás pattern:
  - The answer comes first, then the charge. The first question is free and later ones cost -15.
  - A tell plays once, on the charge that passes wary.
  - The wary branch opens with a Narrator line and then gives the same vague line every time.
  - The kind word gives +20 once and a flavour hint, with no fact.

  Every `#grant_fact` from the handover is in place: `a_okafor_want`, `a_venn_want`, `a_delacroix_carry_1`, `a_marsh_carry_1`
  (from `ask_glass`, gated on `a_glass_smudged`), `a_marsh_want`, `a_ishikawa_want` and `a_delacroix_want`. Each is followed
  by one more line before the hub (§7.1 timing). The intern's Delacroix line does not lean on the forum handle, so S16 still
  holds: the handle never proves anything alone.
- **HaX** (`ded_a_handler.ink`) is a phone contact. Every line is 21 words or fewer, with no prefix.
  - The briefing has the charm line and "Don't do favours for anyone you haven't cleared."
  - The hub re-offers the key choice and the forced exit.
  - `key_seen` keeps the §9.2 choices and tags.
  - `close_check` ("Go in": `#unlock_door:a_sanctum #verdict_close`) and `thrown_out` ("Get out":
    `#set_global:a_got_out:true #verdict_close`) each have a "Not yet" sibling.
- **Foes** (`ded_a_foes.ink`): one line each. Each knot now ends `-> DONE`. The stub's self-divert ran away under inkcheck.
- **Credits** (`scenario.json.erb`, the `music` block after `creditsOverlay`): one entry on
  `global_variable_changed:a_ending`.
  - It uses playlist `end` (neutral, because A is costly with no loss entry) and `headerText` "CASE CLOSED".
  - The closing card has two lines that are true on every run.
  - Credits: the title "CASE CLOSED" and the subtitle "OPEN EVENING", then these lines:
    - `a_ritual_weakened`;
    - the four key lines, which name the role and never Okafor (§7.10);
    - ten parity lines, walked free and thrown out for all five guests alike;
    - `deduction_wrong_calls >= 1` (the warden);
    - `a_got_out`.

## Changes from the plan, recorded

1. **"Original names only".** The Codex was "the R'lyeh Codex", which is borrowed fiction. It is now "the Velloran Codex" in
   the brief and in the forum post. The forum's "Massachusetts coast" post is now "Cornish coast". No test, atom or
   conformance case held either string (grep).
2. **Key-follow credits line.** §9.2's bridge step A7 expects "You watched Okafor first, then named her.". That line breaks
   text parity (§7.10, DL32(f)). The credits use §9.2's own role line instead: "You watched the keyholder before you moved."
   **T0-A should assert the role line.**
3. **Tone-parity read.** A Sonnet reviewer was given the five suspect files only, with no truth. It guessed 45 to 55 for
   everyone. It flagged five lines, all now reworded:
   - Venn: a right arm that read as menace, a "chequebook" line that hinted at a payer, and a guarded line about fear;
   - Ishikawa: "not tonight", which hinted at a plan;
   - Marsh: a right arm that read as a grievance.

## Proof

- Compile: 9 of 9 compiled.
- dialoguelint: "Totals by rule: none". The 7 blank-reentry warnings from the stubs are gone.
- inkcheck: every story's `start` (and each foe knot) is clean.
- loopcheck: every hub is clean. That covers the five suspects, both witnesses (with wary set and the glass smudged) and HaX
  (with the key sighted and the player thrown out).
- Validator `--strict-social`: exit 1, on 2 ERROR lines, both the known osint.rb "granted by nothing" family
  (`a_marsh_carry_2`, a favour route; `a_marsh_tip`, the `favours.reward` grant). There are no DL findings, so DL8 passes on
  the re-run.
- A probe with "MISSION COMPLETE" in the header made DL9 fire, so the deduction lints do run.
