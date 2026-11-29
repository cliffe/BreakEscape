# Deduction plan resync 2026-11-26: VALIDATOR

Scope: plan lines 1846–1859, 1873–1914, 1953–1977, 2745–3028, 4875–5027, 895–935. Reviewer model: Opus 5.5. Base for drift: 074362dee..HEAD (6d67f6c51).

## Findings

### VAL-1 [blocker] `remove_item` already exists, with a different key (`item`, not `itemId`)
- Plan: §5.10 line 1877–1879 adds `remove_item` (and `hint`) to the `triggerOnInteract[].type` enum as new; §5.4 line 1389 specifies it with `itemId`, `text`, `now`; DL14 (line 3004) checks `remove_item.itemId`.
- Code now: `public/break_escape/js/systems/apply-actions.js:355` has `case 'remove_item'` (commit 1dd843566, 7 Nov) reading `action.item` (string or array of type/id/name), with gated removes and plant records; `scripts/action_key_table.json` lists `remove_item: {required: ["item"]}`; `scripts/scenario-schema.json:1156` enum already holds `hint` and `remove_item` (and `grant_fact`, `revoke_card`, `grant_foothold`, `wear`, `take_off`).
- Effect: a second `remove_item` case or a redefinition breaks existing users; any deduction action written `{type:"remove_item", itemId:…}` in an eventMapping `actions` list is a hard `❌ unknown key(s): itemId` plus `missing required key 'item'` (`check_action_keys`, validate_scenario.rb:3305–3370).
- Fix for the plan: reuse the existing action. Write every deduction `remove_item` as `{ "type": "remove_item", "item": "<id>" }`; add `now` and `text` (if still needed) as new optional keys on the existing case and in `action_key_table.json`; DL14 reads `item` (string or array). Drop `hint` and `remove_item` from the "gains" list in §5.10 and anywhere §5.4 calls them new.

### VAL-2 [blocker] New action types need `scripts/action_key_table.json` entries; eventMapping action lists are strict
- Plan: §5.10 line 1882–1883: "top-level `triggers[].actions[].type` is an open string in the schema; DL16 owns the list of known types". No mention of the action key table.
- Code now: `scripts/validate_scenario.rb:3234` loads `ACTION_KEY_TABLE` from `scripts/action_key_table.json`; `check_action_keys` (3305ff) makes an eventMapping `actions` list strict (unknown type, unknown key, missing required key are `❌ ERROR`) and the older lists (`triggerOnInteract`, `onConfirm`, …) warn. `test/js/action-key-table.test.mjs` fails when an `apply-actions.js` `case '<x>':` has no table entry, or a table entry has no case (unless `tableOnly`). `check_interaction_warnings` (3236ff) also takes its known vocabulary from the table.
- Effect: the first engine packet that adds `case 'verdict':` etc. turns `action-key-table.test.mjs` red; any scenario using the new types in an eventMapping fails the run; in `triggerOnInteract` they warn.
- Fix for the plan: in P10-C1 (or whichever packet adds the cases) add entries to `scripts/action_key_table.json` for `grant_facts`, `verdict`, `verdict_close`, `deduction_tamper`, `fail_mission`, `reveal_hostiles`, `lose_ally` (and the new `remove_item` optionals), each `{required, optional}` matching the keys the case reads, in the same commit as the case labels. DL16's "known list" should be `ACTION_KEY_TABLE.keys` (one source), not a second hand-kept list in `triggers.rb`. If `triggers[].actions` is meant to be strict, call `check_action_keys`' `check_list` on it (strict) rather than writing a new key check.

### VAL-3 [major] `known_top_level` is gone; unknown keys are driven from the schema
- Plan: §5.10 line 1893–1895: "`triggers` joins `known_top_level` (the `known_top_level = %w[` array), or every scenario with triggers warns that the key is ignored".
- Code now: no `known_top_level` in `scripts/validate_scenario.rb` (removed by d2de44069, "drive the unknown-key warning from the schema"). `check_unknown_fields` (validate_scenario.rb:928) calls `schema_unknown_key_warnings` (835ff, 1084), which warns on any key the schema node does not declare. Top-level schema has no `additionalProperties: false`, so unknown top-level keys warn, not error.
- Effect: the instruction points at code that no longer exists. Declaring `triggers` in the schema root `properties` (which §5.10 already does) is now the whole job.
- Fix for the plan: replace the sentence with "declaring `triggers` under the schema root `properties` is enough: the unknown-key warning (`schema_unknown_key_warnings`, validate_scenario.rb:835) reads the schema". Same for `social.deduction` (social is closed, `additionalProperties: false`, so an undeclared `deduction` is a `❌ ERROR: SOCIAL: schema:` line, fatal on every run) and `socialIntelFact.deduction`.

### VAL-4 [major] `--strict-social` no longer changes the exit code; every `❌` fails the run
- Plan: §5.10 line 1895–1897: the `--strict-social` exit test (`if options[:strict_social] && json_data.key?('social')`) "also fails a scenario that has `triggers` and a `TRIGGERS` error"; line 1910–1914 says a trigger shape error fails "every validator run, not only `--strict-social`", implying social lints fail only under the flag.
- Code now: hardening step 1 (22e29b9db). `scripts/validate_scenario.rb:9072` "Accepted for older callers (CI). Every ❌ line, social ones included, already fails the run"; 9734–9743 the block only prints a count. Exit 1 on any `❌` not in `scripts/validator_known_failures.json`.
- Effect: editing the strict-social block does nothing; the reasoning about which errors are fatal is wrong (all are).
- Fix for the plan: delete the `--strict-social` change. State instead: every `❌` from `Triggers.check` and `Deduction.check` fails the run through the report's counting writer; they run under `report.run_check('social', …)` (validate_scenario.rb:9613) so they are tagged stage `social` for the known-failures list.

### VAL-5 [major] Message label is `❌ ERROR: <AREA>:` now, and warnings are `⚠️ <AREA>:`
- Plan: §5.10 line 1907–1908: "Triggers messages use the prefix `❌ TRIGGERS:` / `⚠️ TRIGGERS:`"; §8 lints likely use `❌ DEDUCTION:`.
- Code now: hardening step 1 renamed every hard finding to `❌ ERROR:`; social lines are `❌ ERROR: SOCIAL: …` (validate_social.rb:94–96, 132, 156 etc.); warnings stay `⚠️ SOCIAL:` (validate_social.rb:182; dm_app.rb:25).
- Effect: `test/js/validator-known-failures.test.mjs` rejects nothing here, but tests and messages written to the plan's prefix would not match the house label; the plan's own test assertions on `❌ TRIGGERS:` would be written against a non-standard label.
- Fix for the plan: errors `❌ ERROR: TRIGGERS: …` and `❌ ERROR: DEDUCTION: …`; warnings `⚠️ TRIGGERS: …` / `⚠️ DEDUCTION: …`. Update every test assertion in §11.5 that matches the old prefixes.

### VAL-6 [major] §11.5 triggers test asserts exit 0 without `--strict-social`; that is now exit 1
- Plan: §11.5 line 5004–5009: "the same error without `--strict-social` exits 0. The exit rule: any ❌ when the scenario has `social` or `triggers`"; P10-C1 row (line 4310) edits "the `--strict-social` exit test" and the option's help text (`validate_scenario.rb:5252`) and rewrites `validate_social.rb`'s header ("A scenario without one always exits 0", `:14-15`).
- Code now: every unlisted `❌` exits 1 regardless of flags (VAL-4). The help text is at validate_scenario.rb:9072 and already states the rule. The header comment at validate_social.rb:14–15 is stale but is not the plan's to fix.
- Effect: the test as written fails on day one; P10-C1's "four places" in validate_scenario.rb are now two (`ValidateSocial.check` call gains `scenario_dir:`; `check_mission_ending_check` at :572).
- Fix for the plan: triggers test asserts exit 1 with and without `--strict-social` on a `TRIGGERS` error, exit 0 when clean, and a `Result: <n> errors` line. Drop the `known_top_level` and `--strict-social` edits from P10-C1's file list. §11.5 line 5021–5027 (R0 comparison): compare exit code and the `Result:` line for **every** scenario (DL25/DL26 run on all), not only those with `social`, with `--no-graph --skip-ink`.

### VAL-7 [major] DL16's hard-coded action list is stale; reuse `ACTION_KEY_TABLE`
- Plan: §8 DL16 (line ~3006): known list = `set_global` … `show_end_screen` (`apply-actions.js:37-204`) plus the §5.4 types, one constant in `triggers.rb`, reused by DL14.
- Code now: `scripts/action_key_table.json` holds 25 types, including `add_capture`, `set_costume`, `clear_costume`, `wear`, `take_off`, `grant_foothold`, `remove_item`, `remove_world_item`, `revoke_card`, `start_patrol`, `resume_patrol`, `unlock_aim`, `unlock_task`; drift-tested against apply-actions.js case labels.
- Effect: a hand list in `triggers.rb` would call valid actions "unknown" and drift again.
- Fix for the plan: DL16/DL14 known types = `ACTION_KEY_TABLE.keys` (validate_scenario.rb:3234) or a `JSON.parse` of `scripts/action_key_table.json` inside `triggers.rb` (the social files are required without validate_scenario.rb in in-process tests). Key checks per action reuse the table's `required`/`optional`.

### VAL-8 [minor] DL25 and DL26 run on every scenario (not gated on new keys)
- Plan: §8 line 2756–2757, DL25/DL26 rows: `triggers.rb` runs them "over every scenario's objects".
- Code now: corpus check (grep of `scenarios/*/scenario.json.erb`): no scenario has `triggers` or `deduction`; the only `"grant_fact"` is in `test_ops_crack` under `flagRewards`, not `triggerOnInteract`. So both stay silent today. They are ⚠️, which never changes the exit code.
- Effect: none today; a future non-deduction scenario with a locked object granting a fact on touch gets a warning. Acceptable, but it is the only part of the validator work that touches non-opting scenarios, so the "safe opt-in" claim needs it stated. DL20 and DL24 fire only when a deduction board exists; DL16 only with `triggers`; DL1–DL15, DL17–DL23, DL27–DL29 only with `social.deduction` (DL29 also on a trigger holding `verdict`). Every gate checked against the plan text.
- Fix for the plan: one line in §5.10/§8: "DL25 and DL26 are the only lints that run without the new keys; both are ⚠️ and the corpus run shows zero hits".

### VAL-9 [minor] Stale prefix text in §8: Mail.err now gives `❌ ERROR: SOCIAL: deduction: DL<n>:`
- Plan: §8 line ~2785: "so it reads `❌ SOCIAL: deduction: DL6: …`".
- Code now: `scripts/validate_social/mail.rb:60–66`: `err` returns `❌ ERROR: SOCIAL: #{msg}`, `warn_` `⚠️ SOCIAL: #{msg}`. The `/: DL(\d+): /` matcher still works.
- Fix for the plan: change the example to `❌ ERROR: SOCIAL: deduction: DL6: …`; trigger messages per VAL-5.

### VAL-10 [minor] New lints must land with zero known failures and no list entry
- Plan: does not mention `scripts/validator_known_failures.json` or `docs/agents/VALIDATOR_DECISIONS.md`.
- Code now: the list (68 lines) plus decisions file, checked by `test/js/validator-known-failures.test.mjs` (`MERGE_BATCH=1` makes a passed `reviewBy` fail, :165). Each new `❌` on a corpus scenario needs a dated, signed entry.
- Effect: since the lints are gated (VAL-8), the corpus should gain no `❌`; the plan should say so and forbid adding entries for its own fixtures (hardening step 1: "This build's own fixtures are fixed, never listed").
- Fix for the plan: in §11.5 add "the corpus run shows no new `❌`; no entry is added to `validator_known_failures.json`; the four `test_social_deduction_*` scenarios exit 0 with no list entry".

### VAL-11 [minor] `shredder` schema entry: dispatch also by `interactionType: "shredded_document"`
- Plan: §5.13 line 1974 / P10-C1: add a `shredder` entry to `minigame-data-schemas.json`.
- Code now: still missing (keys listed; no `shredder`/`shredded_document`). `systems/interactions.js:1613–1614` opens it for `type === 'shredder'` **or** `interactionType === 'shredded_document'`; `check_minigame_data` (validate_scenario.rb ~1000) matches schema entries by `type` or `interactionType`.
- Fix for the plan: add the entry under `shredder` and a second key `shredded_document` with the same fields (or say fixture D's object uses `type: "shredder"`). `case-file` is now at `minigame-data-schemas.json:291`, not `:95-99` (§4.7); `modes` is `[recon, defender, scope, plan]`, `optional: [mode]`, so `deduction` and `allowSubmit` are still to add.

### VAL-12 [minor] Stale counts and line refs
- `bin/test-js -j 6` "350 files" (line 189, 4286): there are 1136 `test/js/*.test.mjs` today; `-j N` is still valid (`bin/test-js:25`, default 4).
- `validate_scenario.rb:5252` (help text) is now :9072; the strict-social block is :9734.
- Fix for the plan: drop the file count; cite by text, not line.

## Confirmed (still true)
- §5.10: `AREAS` pin in `test/js/validator-social-framework.test.mjs:167–176` is still exactly Mail…Awareness; `AuthenticatorDevice` is a separate hook (validate_social.rb:78, 605); `Exercises.check` and `DmApp.check` still run before `return issues unless json['social'].is_a?(Hash)` (:69–71). The `Deduction`/`Triggers` hook placement still fits.
- §5.10: `ValidateSocial.check` has no `scenario_dir:` yet (validate_social.rb:61); the keyword is still a new addition. `Context` is a keyword Struct (:22).
- §5.10: `split_schema_errors` still partitions `#/social` (validate_social.rb:94); a `#/triggers` error goes to the general schema errors and is fatal.
- §5.10: social schema is closed (`additionalProperties: false`), so `social.deduction` must be declared; top-level `triggers` absent from schema root properties; root not closed.
- §5.10: `check_mission_ending_check(mission, json_data, scenario_dir)` at validate_scenario.rb:572, same behaviour as described.
- §5.8: no node call in the social validator; the Ruby port is still the right choice. `test/js/validator-social-pretext.test.mjs` and `validator-social-options.test.mjs` exist as the models.
- §11.5: `validator-social-schema.test.mjs:97` still pins `Object.keys(base.social)`; adding `deduction` to base.json means extending that list, as the plan says.
- §11.5: validator still takes the `.erb` path; `check_scenario_directory_structure` (:444) wants `mission.json` beside it with `display_name`, `description`, `difficulty_level`.
- Flags `--no-graph`, `--skip-ink`, `--strict-social` (accepted, no effect on exit), `MERGE_BATCH=1` all valid (validate_scenario.rb:9064–9073; validator-known-failures.test.mjs:165).
- §2/§11.8: the dialoguelint `SPEAKER` regex is still ASCII-only (`scripts/ink_runtime_check/dialoguelint.mjs:242`, `[A-Z][\w.'’()-]*`, no `u` flag): the Unicode fix is still needed.
- Ink tags and event names: no allow-list in the validator or social lints (grep for tag/event vocabularies found none), so new `#verdict*`, `#grant_fact`, `#verdict_close`, `#deduction_favour` tags and `door_unlocked_by_npc` events need no registration there.
- `bin/rubocop` exists and `.rubocop.yml` has no `scripts/` exclude: `deduction_eval.rb`, `deduction.rb` and `triggers.rb` must pass `bin/rubocop` before a hash is sent; the plan does not say so (add to P10-B/C1/C2a/C2b proofs).

## Not reached
- Server-side fact withholding (`app/models/break_escape/earned_facts.rb` `withhold_unearned_facts!` walks award sources; whether it should cover `grant_facts` and trigger grants) belongs to the server reviewer; noted only.
