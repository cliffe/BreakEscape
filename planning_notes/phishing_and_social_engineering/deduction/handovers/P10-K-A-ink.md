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

## Review round 2 fixes (P10-K-A, KA_R1.md "Round 2")

Commits on `build/deduction`: `4dd8047d2` and the follow-up commit "P10-K-A: review R2 fixes (blind-read tweaks, notes)".

### Deviation from §9.2, recorded (KA-R2-3)

In §9.2 the only guest who volunteers help (Venn, with the code) is clear, and the only guest who asks a favour (Marsh) is
guilty. A blind reader read both in the truth's direction. Parity wins over §9.2's exact routes, so two changes make help and
favours independent of guilt:

- **Delacroix (clear) now asks a favour of Marsh's shape.** The data is `favours.ded_a_delacroix`:
  - `unlockFact: "a_delacroix_pass"` (the badge log);
  - `room: "a_cloakroom"`, `item: "a_delacroix_catalogue"`;
  - reward `grant_fact a_delacroix_tip`, which is flavour, true, and opens nothing;
  - no `onBackfire`, and a `debriefLine`.

  New globals: `deduction_favour_ded_a_delacroix`, `has_delacroix_catalogue`, `se_intel_a_delacroix_tip`. New object:
  `a_delacroix_catalogue` (`book1`, cloakroom at (5, 4), `onPickup.setVariable`). New intel fact: `a_delacroix_tip`.

  Why Delacroix, and why that gate:
  - Ishikawa was tried first. DL14 warned that every room holds one of her routes, so the errand was no detour.
  - Delacroix has no route in the cloakroom, so DL14 stays quiet.
  - Gating the ask on his archive pass keeps DL8: hall plus cloakroom still leaves Delacroix open, because DL8 reads the
    `unlockFact`.
- **Okafor (guilty) now volunteers true help.** Her new `advice` topic is gated on `se_intel_a_okafor_want` and on no
  verdict for her yet, which mirrors Venn's `code`. She says where the attendant's code note is. It grants and opens nothing.

K-packet rule:
- DL8 and DL6: the validator `--strict-social` reports no DL finding, and the warnings are the same four as R2.
- The state claims are unchanged, so §9.2's hand check still holds.

### For the shared files (owner applies)

- **`atoms.js` fixture A** (optional; it models the new route). Insert this before the `code_note` atom:
  ```js
  { id: 'catalogue', room: 'a_cloakroom', facts: [], progress: true, req: () => true },
  { id: 'favour_delacroix', room: 'a_cloakroom', favour: 'ded_a_delacroix', facts: ['a_delacroix_pass', 'a_delacroix_want', 'a_delacroix_carry_1'],
    req: (S, m) => S.has('catalogue') && S.held('a_delacroix_pass') && present(m, 'ded_a_delacroix'), place: "Delacroix's favour" },
  ```
  With this in a scratch copy, `social-deduction-eval.test.mjs` passes 85 of 85. That includes `verdictStrands('A')` still at
  24 (the KO-Marsh rows) and every `planStates` claim.
- **`conformance.json`:** no change. Every A held set is still reachable, and the statuses are unchanged.

### Changed or new for T0-A (choices, knots, cells, routes)

- **HaX** (`ded_a_handler`):
  - `hub.choices` order is now "Nothing for now." first, then the key, "Get me out", and "I'm ready for the sanctum."
    (bridge run: an autoBrief that took the first choice could close the case).
  - `key_seen` starts with `{ deduction_closed: -> after_close }`.
- **Data:**
  - The `a_key_sighted` and `a_thrown_out` mapping conditions and the `onEarn.a_okafor_carry_1` condition now each add
    `&& !globalVars.deduction_closed`.
  - `a_board` has `minigameData: { mode: "deduction" }`; the old top-level `mode` is gone.
  - The STAFF 07 role is now "Not signed out tonight".
  - The Lookout sprite is `hacker-red`; it was `male_hacker_hood`.
- **Okafor:** new choice "The bar staff say you're keen on the Codex." leads to the new knot `advice`.
- **Marsh:**
  - Both favour choices also need `not deduction_closed` (new `VAR deduction_closed`).
  - The `oddest` line is reworded.
- **Delacroix:**
  - New choices "Do you need anything?" (to `ask_favour`) and "Give Delacroix his catalogue" (to `favour_done`, with
    `#deduction_favour`).
  - New VARs `se_intel_a_delacroix_pass`, `deduction_favour_ded_a_delacroix`, `has_delacroix_catalogue`,
    `delacroix_asked`, `deduction_closed`.
- **All five suspects:** the post-verdict `hub` line and the `wrong_guilty` arm are reworded in each guest's own voice. Each
  arm still ends "You've got it wrong.". Venn's `lectures` line is reworded. Knot names, tags and cell ids are otherwise
  unchanged.

### Engine notes (not fixture data)

- **The forum signature shows no "Noted:".** In `osint-browser-minigame.js:912-930`, `selectBlock` handles `res.granted` and
  "already held" only. For a withheld deduction cell, `grantFact` returns `{ granted: false, pending: true }`
  (`social-intel.js:210-218`), so the browser shows the "nothing" text while the server claim lands asynchronously. This is an
  engine gap, for the owner of the OSINT browser or runtime.
- The Acolyte and the Warden wear `male_hacker_hood_down_v2` and `female_hacker_hood_down_v2`. These are not in
  `PlayerPreference::HOOD_STARTERS` (`player_preference.rb:51`). In fixtures B, C and D, only the player uses a starter hood;
  no NPC does.

## Review round 3 fixes (P10-K-A, KA_R1.md "Round 3")

Commit `P10-K-A: review R3 fixes`. Proof: validator `--strict-social --no-graph` 0 errors, the same 4 warnings, no DL
finding (DL6 and DL8 clean); 9 of 9 ink compile; dialoguelint "Totals by rule: none"; inkcheck and loopcheck clean
(matrix in KA_R1.md "Round 3 outcomes"); door alignment OK.

### First-available hall menus (inkjs, the five guests at `start`)

| Stage | Okafor | Venn | Marsh | Ishikawa | Delacroix |
|---|---|---|---|---|---|
| Hall only | 4 | 4 | 4 | 4 | 4 |
| After the cloakroom | 5 (`advice`) | 5 (`code`) | 4 | 4 | 4 |
| After the badge log | 5 | 5 | 5 (ask) | 4 | 5 (ask) |

Each new choice is the second in its menu. Each stage adds one guilty and one clear guest.

### Changed for T0-A (gates, choice order, knots, cells, globals)

- **Marsh:** "Do you need anything?" is now gated on `se_intel_a_marsh_pass` (badge log), not `se_intel_a_marsh_carry_1`.
  VAR `se_intel_a_marsh_carry_1` is replaced by `se_intel_a_marsh_pass`. Data: `favours.ded_a_marsh.unlockFact` is now
  `a_marsh_pass`. The favour can't be done before the archive now.
- **Okafor:** `advice` also needs the new global `a_in_cloakroom` (new VAR). It is now the **second** choice, before "What do
  you make of the Codex?".
- **New global and trigger:** `a_in_cloakroom` (false), set by `t_a_in_cloakroom` (`room_entered:a_cloakroom`, once), the
  same shape as fixture D's `t_d_in_car2`.
- **HaX:** the reversible choice is now **first** in `key_seen` ("Leave her be and watch where she goes", then confront,
  then seize), `close_check` ("Not yet, I want to check something", then "Go in") and `thrown_out` ("Not yet", then the
  labelled `get_out` "Get out"). `thrown_out` was not in the review, but it is also an unasked prompt.
- **Delacroix:** the ask now says "a secret about the sanctum". `favour_done` says that nobody comes back out of the sanctum
  to ask questions. Cell `a_delacroix_tip`: the id is unchanged. The text is new, and the label is "Delacroix: a tip about the sanctum".
- **Data:** `favours.ded_a_delacroix` keeps its `debriefLine` and adds a `_why` (KA-R3-4). It is not public
  (`PUBLIC_FAVOUR_KEYS`, `deduction_case.rb:28`).
- No knot was renamed or removed.

### For the shared files (owner applies)

- **`atoms.js` fixture A** (`test/js/fixtures/social_deduction/atoms.js:157-158`): the Marsh favour atom now needs the pass.
  ```js
    req: (S, m) => S.has('phone') && S.held('a_marsh_pass') && marshFavourOpen(m), place: "Marsh's favour" },
  ```
  Also update the comment on `:156` to "ask gated on her pass fact (KA-R3-1: unlockFact a_marsh_pass, from the badge log)".
  With this line in a scratch copy, `social-deduction-eval.test.mjs` passes 87 of 87.
  - The plan states `H+C+F`, `H+F` and `H+C+F (byCount/decidedBy case)` (`:174`, `:177`, `:180`) are no longer reachable in
    play, because the favour now comes after the badge log. Their claims still hold as fact sets, which is why the test
    passes.
  - The owner should drop these states or add `badge_log` and `code_note` to them. The plan's §9.2 hand check (the lines
    those states cite) needs the same note.
- **`conformance.json`:** no change.
