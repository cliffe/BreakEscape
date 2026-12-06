# P10-K-A data (checkpoint 1): handover

Fixture A, "Open evening" (plan §9.2), data half. Commits on `build/deduction`: `b70770720` (the fixture),
`ca7207c24` (validator fixes). Files: `scenarios/test_social_deduction_a/scenario.json.erb`, `mission.json`,
`ink/*.ink` (stubs, compiled to `ink/*.json`).

## What was built

- **Rooms.** `a_hall` (start, `room_office`) north to `a_archive` (PIN 2291), east to `a_cloakroom`
  (key lock `a_cloakroom_lock`, lockpick only, `keyPins`); `a_archive` north to `a_sanctum` (`room_ceo`,
  rfid `a_sanctum_seal`, no card anywhere; HaX opens it). Door alignment: 3 doors OK
  (`scripts/check_door_alignment.py`). The plan's hall had both doors north; an array connection is not
  modelled by the alignment check, so the cloakroom moved to the east wall. No effect on any route.
- **NPCs.** Five suspects in the hall (each holds a plain `Key`; only `a_okafor_key` has
  `revealsFacts: ["a_okafor_carry_1"]`), bar staff `ded_a_barstaff` (Callum Reid) and intern
  `ded_a_intern` (Sunil Mehta), both `koImmune`, with §7.2 thresholds and B's witness globals; HaX
  `ded_a_handler` (phone, `unlockable: ["a_sanctum"]`, briefing `timedConversation` on `a_briefed` with
  `waitForEvent: game_loaded`, mappings for `a_key_sighted` and `a_thrown_out` in `phone-chat` at 600 ms,
  and the "Count what's left." bark); hidden hostiles `ded_a_doorman`, `ded_a_lookout` (hall),
  `ded_a_acolyte`, `ded_a_warden` (sanctum; the warden hits harder). Okafor recast as **Dr Ifeoma Okafor**
  (Adaeze is a recurring character, m07). Sprites are the generic sheets that have `_talk.png`.
- **Objects.** Board `a_board` (deduction mode), wine glass `a_wine_glass` (Marsh's prints, easy), lodge
  laptop `a_lodge_laptop` (`osint-workstation`, `siteIds: ["a_lodge_forum"]`); cloakroom locker with the two
  coats (`textVariants` on `a_lodge_suspicious`), Marsh's phone (`onPickup` sets `has_marsh_phone`), the
  code note; archive badge log (`log_filter_terminal`, `logType: vpn`, 7 rows, the anomaly is the spare
  staff badge at two doors in one minute, completion sets `a_badge_log_done`; `instructionText` left out,
  it is not in the log filter's data schema), camera `a_camera` (`pc`, grant only), reading desk
  (`table`); altar `a_altar` (warned `confirm_action`, completes `a_evening_over`, sets `a_ending`).
- **`social.deduction`** as §9.2: slots, clues, profiles (Courier `parts`), solution, verdicts
  (accuse/ko/act, anytime, reveal now), `closeHint`, `closeRoute`, costly stakes, Venn's `lose_ally`,
  escalation at 2 and 3, `onClose`, `onEarn` (key sighting; plus the two coat globals below), Marsh's
  favour (reward `a_marsh_tip`, backfire lookout + titled hint, `debriefLine`), `tamperText`, all eleven
  `strings`, `nudge: true`, `debrief.closingLine`.
- **Triggers.** `t_a_badge_log`, `t_a_coat_venn`, `t_a_coat_ishikawa`, `t_a_glass`, `t_a_glass_smudged`
  (hint title "A word at the bar"), `t_a_key_dropped`, `t_a_thrown_out_end` (condition `a_got_out`).
- **Sign-off A and S16.** The forum site `a_lodge_forum` ("The Collectors' Shelf"): the handle
  `antiquarius` is a shop account two people post from (a plain note says so). The Codex post's handle
  grants nothing; its "Signed: L. Delacroix, proprietor" field block grants `a_delacroix_want`, and a second
  post under the same handle is signed by the shop manager, with no fact. Delacroix is innocent, so a
  matching handle and a marked want still prove nothing. The fact's `source` is `post_codex_sig` (the
  OSINT lint requires it), its routes the intern and `{ via: osint, id: a_lodge_forum, room: a_hall }`.
- **Changes from §9.2, recorded.** (1) DL32 rejects HaX's mapping reading `se_intel_*`, so the coat bark
  keys on `a_coatcheck_1` / `a_coatcheck_2`, set by `onEarn.a_venn_carry_1` / `onEarn.a_ishikawa_carry_1`,
  each mapping requiring the other. (2) The brief quotes each profile text exactly and says what a marked
  clue is (DL10). (3) Cloakroom on the east wall (above). No clue moved: no DL8 or DL6 finding, which
  matches the hand check, so the K-packet rule was not needed.

## Ink knots checkpoint 2 must keep (and what each grants or sets)

The stubs compile and hold every tag below; rewrite the words, keep the gates and tags.

- **Each suspect** (`ded_a_okafor`, `_venn`, `_marsh`, `_ishikawa`, `_delacroix`): `start`, `hub`,
  `accuse` (fixed warning gated on `not deduction_decidable_<s>`), `accuse_go` (`#verdict:accuse`),
  `accused` (both `right_guilty` and wrong arms in every suspect's voice), `leave`. Tone parity (§7.1).
- **Venn:** `code` (gated `se_intel_a_venn_carry_1 and not ded_a_ally_lost`; gives 2291, sets nothing),
  `lectures` (flavour, no fact).
- **Marsh:** `ask_favour` (gated `se_intel_a_marsh_carry_1 and not deduction_favour_ded_a_marsh and not
  marsh_asked`; sets ink VAR `marsh_asked`), `favour_done` (gated `has_marsh_phone`; `#deduction_favour`).
- **Bar staff:** topics granting `a_okafor_want`, `a_venn_want`, `a_delacroix_carry_1`, and the fourth
  `ask_glass` (gated `a_glass_smudged and not se_intel_a_marsh_carry_1`, grants `a_marsh_carry_1`);
  `wary`, `charge` (−15 after the first), `kind_word` (+20, once, a flavour hint), `leave`.
- **Intern:** topics granting `a_marsh_want`, `a_ishikawa_want`, `a_delacroix_want`; `wary`, `charge`,
  `kind_word`, `leave`.
- **HaX:** `start` (briefing: the charm line and "Don't do favours for anyone you haven't cleared."),
  `hub` (re-offers `[About the key] -> key_seen` and `[They're onto me. Get me out.] -> thrown_out`),
  `key_seen` (sets `a_key_choice` confront/seize/follow; `#verdict:accuse:ded_a_okafor` /
  `#verdict:act:ded_a_okafor`), `close_check` ("Go in": `#unlock_door:a_sanctum #verdict_close`; "Not
  yet"), `thrown_out` ("Get out": `#set_global:a_got_out:true #verdict_close`; "Not yet"), `after_close`.
- **Foes** (`ded_a_foes`): knots `doorman`, `lookout`, `acolyte`, `warden`.
- **Credits** (checkpoint 2): the music event on `global_variable_changed:a_ending`, per §9.2 Stakes.

## Validator (`--strict-social`, exit 1): what remains

16 errors, none from the fixture's own data as far as I can tell; all are validator gaps:

- **DL12** "when anytime needs a closeHint": `deduction.rb:2800` reads `verdicts.closeHint`; the plan
  (§4.1), the schema and DL15 (`:1193`) put `closeHint` at the `deduction` level, where A has it. The
  `trust/` fixture puts it inside `verdicts`, which the schema's closed `verdicts` block would reject.
- **cracking** `a_okafor_carry_1` "awarded by an item and also by a grant_fact" (`validate_cracking.rb:265`):
  §9.2 wants both (KO-drop `revealsFacts`, camera route-form claim). Deduction cells should be exempt.
- **OSINT award lint**, 14 × "granted by nothing" (`validate_social/osint.rb:361`): it runs because A has
  `social.osint`, and it does not see `grant_facts`, ink `#grant_fact`, the favour route, or a
  `favours.reward` grant. Suggest skipping facts with a `deduction` field (DL30 owns them) and reading
  deduction action lists for the rest (`a_marsh_tip`).
- Warnings of the same kind: "unknown field" on `cost`, `npcs`, `npc`, `global` in deduction action lists
  (the engine-wide unknown-field check; §4.1 says the deduction lints key-check these lists themselves);
  "granted only by a grant_fact action" ×3 (the same OSINT lint).
- Expected warnings: no item opens `a_cloakroom_lock` or `a_sanctum_seal`; `a_sanctum` has no
  `puzzle_graph_unlocks`; dialoguelint `blank-reentry` ×7 on the stubs (checkpoint 2).
- No DL6 or DL9 finding (they are still being built, so their silence is provisional).

## For the shared files (orchestrator applies)

- `atoms.js` fixture A: `brass_key` clause `'carries the brass Tesseract key'` → `'carries the brass Society key'`;
  `keyholder` text `'Carries the brass Tesseract key. There is only one.'` → `'Carries the brass Society key. There is only one.'`.
- `conformance.json`, A cases only: the same two replacements (62 occurrences of "brass Tesseract key"
  across A's cases); optionally `"title": "Fixture A"` → `"Open evening"`. No `held`/`expect` change.
- `runtime-A.json` has the same two strings (owner P10-U1b).
- No new atoms: the osint atom and the lost-lift atoms already match what was built.

## Open questions

1. DL12's `closeHint` location (above): which side moves, the validator or the `trust/` fixture?
2. The cracking and OSINT award lints need a deduction-cell exemption from their owners before A can be
   validator-clean.
3. The bark relies on two neutral onEarn globals; if the orchestrator prefers a single global, onEarn
   would need a condition reading the other cell's `se_intel_*`, which the server may not hold.
