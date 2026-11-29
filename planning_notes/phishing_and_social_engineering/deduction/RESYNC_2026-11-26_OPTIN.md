# Deduction plan resync 2026-11-26: OPT-IN SAFETY

Scope: plan lines 623–935, 1112–1130, 1230–1439, 1439–1797 (grep hits), 1873–2006, 5059–5105, plus grep
hits for opt-in terms. Reviewer model: Opus 5.5. Base for drift: 074362dee..HEAD (6d67f6c51).

Question: if built exactly as written, does a scenario that declares none of the new keys (and every
saved game and stored game row) behave exactly as today, on client, server, validator and tests?

## Findings

### OPT-1 [blocker] `remove_item` already exists in `applyActions`, with a different parameter and live users
- Plan: §5.4 line 1389 adds a new `remove_item` case (`itemId`, `text?`, `now?`, waits for a minigame to
  close, POSTs the remove itself); §5.10 line 1879 adds it to the `triggerOnInteract` type enum; §11.7
  item 12 (line 5066) says no shipped scenario uses the new names; §4.8 line 922 lists it as an addition.
- Code now: `public/break_escape/js/systems/apply-actions.js:347-398` already has `case 'remove_item'`
  (added 1dd843566, 2026-11-07) taking `item` (type, id or name, or an array), with the plant gate
  (`pcPolicy.gatedRemove`, `sendGatedRemove`), the in-flight guard and `used_on`. The schema enum
  already lists it (`scripts/scenario-schema.json:1156`). Seven scenarios use it: `test_remove_item`,
  `test_ops_lock_step`, `test_capture_log`, `test_ops_privilege` (twice), `demo_ops_passwords`,
  `test_wearable` (`scenario.json.erb:68`, `:292`, `:320`, `:509`/`:590`, `:457`, `:170`).
- Effect: a second `case 'remove_item'` in the same switch is legal JS, so it does not fail loudly. If it
  goes after the existing one it is dead code and the favour removal never runs; if it goes before, every
  existing `{ "type": "remove_item", "item": … }` reads `itemId` as undefined and becomes a no-op, which
  breaks the ops, wearable and plant scenarios. Either way opt-in safety is broken or the feature is.
- Fix for the plan: drop `remove_item` from the new-action list (§4.8, §5.4, §5.10 enum, §11.7 item 12,
  DL14, DL16's known list already has it via the shared constant). The runtime's favour removal calls the
  existing action as `{ "type": "remove_item", "item": "<favour item id>" }`. If the favour needs the
  `now` and busy-wait behaviour, or a `text` toast, add them as optional keys on the existing case whose
  absence leaves today's path byte-for-byte as it is, and add a regression case to the existing
  `test/js` remove_item tests (grep `remove_item` in `test/js` at build time) that runs all seven
  scenarios' shapes unchanged. Also drop `hint` from the enum additions in §5.10: it is already there
  (`scenario-schema.json:1156`).

### OPT-2 [major] There is no single stated gate; it has to be inferred packet by packet, and some parts have none
- Plan: §5 intro line 1114-1116 ("a no-op without `social.deduction` (or, for the engine-wide items,
  without the key that switches it on)"); §4.6 line 877 ("engine-wide, opt-in"); §4.8 line 914; §11.7
  item 9.
- Code now / plan as written: four different switches are in play: (a) `social.deduction` installs the
  runtime (§5.5 line 1441); (b) a non-empty top-level `triggers` installs the triggers module (§5.2
  line 1256); (c) a deduction-mode board by any route switches on DL20/DL24 (§5.10 line 1900); (d)
  nothing at all for the new `applyActions` cases, the `#grant_fact` tag, `grant_facts`, `fail_mission`,
  `lose_ally` and `reveal_hostiles` (§4.8 line 921-923 says "usable without `social`"), the
  `forced-minigame-guard.js` check (§5.5 line 1599-1602), the case-file starter change (§5.12 line
  1933-1938), the validator's `Deduction` and `Triggers` hooks (run on every scenario, §5.10 line
  1898-1908, §8 line 2757), and the dialoguelint `SPEAKER` fix (§11.8 line 5087).
- Effect: "no-op" is true for (a) and (b) but (d) is a set of engine-wide changes that are inert only
  because no shipped content uses the new names, which the plan proves for some (§11.7 item 12) and not
  others (it missed `remove_item`, OPT-1). Nobody can check "opt-in" against one rule.
- Fix for the plan: add the opt-in contract section at the end of this file (§4.10 or §5.0) and point
  §5 intro, §4.6, §4.8 and §11.7 at it. Classify every change as gated (a/b), dormant (new name, inert
  until authored) or engine-wide (changes behaviour for everyone), and require proof per class.

### OPT-3 [major] Install pattern for the two new modules is loosely specified; copy `watchReadinessGlobals`, pin the gate
- Plan: §5.2 line 1256 "returns a no-op handle when scenario.triggers is absent" and line 1314 "the
  handle is kept on `window.scenarioTriggers`"; §5.5 line 1441-1449 "exposes `window.deductionRuntime`
  only when … exists"; §5.5 line 1779-1781 creates two hidden aria-live nodes "on install"; §5.9 line
  1862 adds `public/break_escape/css/intel-board-deduction.css`.
- Code now: the best precedent is `watchReadinessGlobals` (`public/break_escape/js/systems/social-intel.js:116-141`):
  it computes its config first and returns `[]` before touching the dispatcher, so a scenario without the
  key gets no listener, no window property and no state write. Its `create()` call site is
  `core/game.js:1904-1906`, and `test/js/social-game-gating.test.mjs:1-40` pins that gate by lifting the
  expression out of `core/game.js` and evaluating it. `initLighting` (`systems/lighting.js:1923-1925`)
  is the pattern NOT to copy: it writes `window.lightingSystem = null` even when off.
- Effect: as written, `window.scenarioTriggers` may be set to a no-op handle for every scenario (a new
  window property everywhere), and nothing says the static imports added to `core/game.js` must have no
  top-level side effects, or how the new CSS file is loaded (a stylesheet linked in the layout would
  apply to every game).
- Fix for the plan: state in §5.2 and §5.5 that with the gate absent the installer returns `null` before
  any `dispatcher.on`, any `window.*` write, any DOM node, any `writeGlobal` and any `import()`; that
  `window.scenarioTriggers` and `window.deductionRuntime` stay `undefined`; that neither module (nor
  `social-deduction.js`, `deduction-strings.js`) does anything at import time beyond defining
  exports; that the deduction CSS is loaded by the board's deduction branch only (or every selector sits
  under a `.intel-board--deduction` root); and add a pin test in the style of
  `social-game-gating.test.mjs` for both install calls in `core/game.js`.

### OPT-4 [major] The dialoguelint `SPEAKER` fix can turn the train red on content Phase 10 may not edit
- Plan: §11.8 line 5087-5103: the fix makes `ca11_misdirected_data` and `_defend` lines visible; "any
  new warning there … is reported to the Cyber Aware owner, never fixed by Phase 10".
- Code now: `tools/playtest/train-check.sh:262-283` runs `validate_scenario.rb` (with ink, so
  dialoguelint) over every scenario and counts every dialogue-lint `ERROR` line against green
  (`dl … RED+=("dialogue-lint ERROR lines $dl")`).
- Effect: if a newly read ca11 line breaks a word cap or a house rule, the train goes red on a scenario
  that did not opt in, and the packet is forbidden to fix it. This is the one plan change that alters
  validator output for existing content by design.
- Fix for the plan: P10-K-B lands as its own hash, after a corpus run with the fix shows zero new `ERROR`
  lines; if any appear, the hash goes to the integrator with the list so the Cyber Aware session fixes
  those lines first (or the fix waits). State it as an engine-wide change in the contract section.

### OPT-5 [major] The server now withholds unearned facts from the bootstrap, so some cells can vanish client-side
- Plan: §5.5 line 1790-1792 ("the answer is derivable from `intelFacts` anyway"); §4.3's evaluator needs
  every cell (`cells(s, y)`) to count hidden cells.
- Code now: `withhold_unearned_facts!` (`app/models/break_escape/earned_facts.rb:49-56`, commit
  d8b4fffda, 2026-11-24), called from `filtered_scenario_for_bootstrap` (`game.rb`, the bootstrap filter),
  deletes from `social.intelFacts` every fact named by any `revealsFacts` or flag-reward `grant_fact`
  until the player earns it; the entry arrives later with the earning answer
  (`earned_fact_entries`, `earned_facts.rb:61-73`).
- Effect: no effect on scenarios that do not opt in. For a case, a cell whose fact is also awarded by an
  item's `revealsFacts` is missing from the client's cell table until earned, so `hidden(s, y)` is too low
  and the evaluator can return F (clear) where the truth is guilty: the soundness claim of §4.3 breaks.
- Fix for the plan: a new lint (DL30, error): a fact with a `deduction` field must not be named by any
  `revealsFacts` or `flagRewards` `grant_fact` (use an `item_picked_up` trigger instead); strike "derivable
  from `intelFacts` anyway" from §5.5; P10-U1 adds a case that boots fixture B's bootstrap-shaped scenario
  through the real filter and asserts every cell fact is present.

### OPT-6 [major] The answer key reaches the client; with a scored solved task the server should hold it back
- Plan: §5.5 line 1790-1792 files the strip as AP-1 and ships `solution`.
- Code now: the bootstrap keeps `social` whole apart from the fact withholding
  (`game.rb` `filtered_scenario_for_bootstrap`); `AuthorNotes.strip_notes!` removes only `_` keys
  (`lib/break_escape/author_notes.rb:57-73`, called at `games_controller.rb:333`). The cheat-resistance
  rule (owner, 2026-11-12) hard-enforces secrets and keys and lets control-flow steps stay best effort.
  A verdict is a judgement, so a client-held key is within the rule for fixtures; but `solvedTask` with
  `scoreLine` under `scoring: "tasks"` (§4.1 line 679-681) turns the key into score, which honest play
  cannot shortcut.
- Effect: none for scenarios without the key. For a scored case, reading `solution` in dev tools is a
  free right answer.
- Fix for the plan: the runtime computes truth from the evaluator with every fact held and never reads
  `solution` (§5.5 says so), so stripping costs nothing: `filtered_scenario_for_bootstrap` deletes
  `filtered.dig('social', 'deduction')&.delete('solution')` (nil-safe; a scenario without the key is
  untouched), with a Rails test that a scenario without `social.deduction` gives a byte-identical
  bootstrap before and after. Make it a precondition for any real mission that sets `solvedTask`; it may
  stay AP-1 for the fixtures.

### OPT-7 [minor] `confirm_action` labels and the `hint` enum entry already exist
- Plan: §5.4 line 1394-1395 adds `confirmLabel`/`cancelLabel` to `confirm_action`; §5.10 line 1877 adds
  `hint` to the `triggerOnInteract` enum.
- Code now: `systems/apply-actions.js:591-593` already passes both labels and `closeX`;
  `scripts/scenario-schema.json:1156` already lists `hint` (and `remove_item`, `revoke_card`, etc.).
- Effect: none on safety; a packet would re-do built work.
- Fix for the plan: drop both, cite the lines as built. Prefer `closeX: true` on the case's confirms (UI
  rule: X closes, no Cancel).

### OPT-8 [minor] The case-file starter change alters one edge for every scenario
- Plan: §5.12 line 1934: `mode` is `options.mode ?? data.mode ?? 'recon'`.
- Code now: `systems/minigame-starters.js:1239` uses `data.mode || 'recon'`.
- Effect: a case-file with `"mode": ""` opens `recon` today and would get mode `""` after.
- Fix for the plan: `options.mode || data.mode || 'recon'`; `view`, `allowSubmit` added only as new keys
  whose absence leaves the `startMinigame` params as today (P10-W test: an existing recon board's params
  deep-equal before and after).

### OPT-9 [major] §11.7 and §11.8 do not prove opt-in safety for the whole corpus
- Plan: §11.7 item 9 relies on two "not installed" unit cases and one m01 load; §11.5 line 5018 diffs the
  validator only for scenarios that have a `social` key; §11.8 replays a chosen list of loads.
- Code now: about 1,144 files in `test/js`; about 30 read `core/game.js` as text (grep at 6d67f6c51,
  e.g. `npc-reports-load-order.test.mjs`, `social-game-gating.test.mjs`); the train check
  (`tools/playtest/train-check.sh`) runs the whole validator corpus and counts unknown `ERROR` lines.
- Effect: the `Triggers` and `Deduction` validator hooks run on every scenario, but only `social` ones are
  diffed; the bootstrap payload, the gate expression and "no listener" are not checked on a real
  scenario.
- Fix for the plan: the test list in the contract section below (baseline packet, corpus validator diff
  over every scenario, a boot test with no gate, a bootstrap identity test, the gate pin, full suites,
  train check).

## Confirmed (still true)
- §5.2 line 1317: no shipped scenario has a top-level `triggers` key — grep of `scenarios/` at 6d67f6c51.
- §11.7 item 12: no shipped ink uses `#grant_fact`, `#verdict`, `#verdict_close` or `#deduction_` tags;
  no scenario uses `verdict`, `verdict_close`, `deduction_tamper`, `fail_mission`, `reveal_hostiles`,
  `lose_ally` or `grant_facts`; no `deduction_`, `scenario_triggers_` or `mission_failed` global; no
  `"deduction"` key; no `mode: deduction` — grep of `scenarios/` and `public/break_escape/js` (the only
  `#mission_failed` is a validator suggestion string, `scripts/validate_scenario.rb:1633`).
  Exception: `remove_item` (OPT-1).
- §5.3: unknown tags fall to `default` in `processGameActionTags` (`chat-helpers.js:745`); unknown actions
  log a warning in `applyActions` (`apply-actions.js:630-631`). New cases change nothing for old content.
- DL25/DL26 "over every scenario's objects": no shipped scenario has `grant_fact`/`grant_facts` in a
  `triggerOnInteract` (grep), so they add no warning to the corpus today.
- Server: unknown scenario keys pass the bootstrap untouched (only listed keys are deleted,
  `game.rb` `filtered_scenario_for_bootstrap`; notes stripped by `_` prefix, `author_notes.rb:18-25`);
  there is no server-side schema validation of scenarios (grep for a schema validator in `app/`, `lib/`).
  The schema is loaded server-side for note classification only, so P10-C1's additions change nothing
  for scenarios without the new keys.
- Server globals: `merge_global_variables!` (`game.rb:958-994`) accepts any non-server-owned global; no
  allow-list entry is needed for `deduction_*`, `scenario_triggers_fired` or `mission_failed`. Sync is
  per key with `stableJson` (`state-sync.js:43`, `:79`), so a scenario that never writes them sends
  nothing new; the delta rule holds. `deduction_state` is resent whole on each change (bounded, about
  4 KB), acceptable under the rule because it is one key, not the whole state.
- Saved state: game rows keep their own scenario copy, so an old row never gains the keys and never
  installs anything; nothing in the plan writes player state without a gate.
- Validator: `--strict-social` exit changes only for scenarios with `triggers`; a `triggers` shape error
  is a schema error under `#/triggers`, absent everywhere today; `check_mission_ending_check` gains a
  route only when `social.deduction` exists.
- Module loading: no test copies `core/game.js` (all read it as text), so its new static imports need no
  harness copy-list entry; the new modules' own imports are not copied by existing tests.
- Hacktivity: `test/fixtures/break_escape_missions.yml` and `test/lib/awareness_event_seed_test.rb` name
  BE scenarios; Hacktivity loads `test_objectives` and `test_simple_success` by name. The plan renames
  neither and adds only `test_social_deduction_*`, which nothing in Hacktivity enumerates.
- Hot paths: with no gate there are no listeners, so no per-event cost; with a gate, a trigger on a
  prefix such as `global_variable_changed:*` runs on every global write (acceptable; DL16 could warn on
  a bare `*`).

## Not reached
- How `intel-board-minigame.css` is loaded today (layout link or lazy), which decides how the new CSS
  must be scoped (OPT-3 states the rule either way).
- §5.5 lines not hit by the grep (retry, nudge internals); §6.2 onwards.
- Whether `complete_task` for a `solvedTask` is server-checked in any way (OPT-6 assumes not).

## Proposed plan text: the opt-in contract

### 4.10 The opt-in contract

**The gate.** Phase 10 has two switches, both read from the game's stored scenario: `social.deduction`
(an object) installs the deduction runtime, and a non-empty top-level `triggers` array installs the
triggers module. A deduction-mode case file is legal only with `social.deduction` (DL20). Everything
else Phase 10 adds is either dormant (a new action type, ink tag or schema key that does nothing until a
scenario names it) or one of the engine-wide changes listed below. A scenario with neither switch and none
of the new names behaves exactly as before on the client, on the server, in the validator and in every
test suite. Because game rows keep their own copy of the scenario, a game created before a scenario
opts in never gains the feature.

**Invariants.** Each is checked by the test named after it.

1. With no switch, `core/game.js` `create()` registers no new dispatcher listener, sets no new `window`
   property (`window.deductionRuntime` and `window.scenarioTriggers` stay `undefined`), adds no DOM
   node, writes no global and starts no `import()`. (T2, T3)
2. The new modules do nothing at import time beyond defining exports: no `window` writes, no listeners,
   no DOM, no CSS. (T3)
3. The deduction CSS is loaded only by the board's deduction branch, or every selector in it sits under
   the deduction root class, so no existing screen's styling changes. (T6)
4. Every new action type and ink tag is a new `case` label with a name no shipped scenario or ink uses;
   no existing case changes behaviour. The favour item removal uses the existing `remove_item`
   (`{ "type": "remove_item", "item": "<id>" }`); any new option on it is optional and its absence keeps
   today's path. (T1, T4)
5. Shared functions keep their behaviour when the new inputs are absent: the case-file starter
   (`options.mode || data.mode || 'recon'`, new params only when given),
   `inventoryBlockedByForcedMinigame` (the new check reads a flag that is `undefined` without the
   runtime), `readyToastTitle` (reused, unchanged). (T4)
6. The server needs no allow-list entry; it serves the new keys as authored, except that
   `filtered_scenario_for_bootstrap` removes `social.deduction.solution` with a nil-safe lookup. A
   scenario without `social.deduction` gets a byte-identical bootstrap payload. (T5)
7. Saved state: nothing is written to player state without a switch. With one, the runtime treats a
   missing `deduction_state` or missing new global as its declared default, so a game saved before its
   first verdict loads cleanly. No new state section is added; every write goes through `writeGlobal`
   and syncs as a per-key delta. (T2, T3)
8. Validator: for every scenario without the new keys, `validate_scenario.rb` output is identical before
   and after, line for line, with and without `--strict-social`. The new hooks return `[]` at once when
   their key is absent. (T7)
9. Engine-wide changes are only these, each with its own proof: the dialoguelint `SPEAKER` fix (lands as
   its own hash after a corpus run shows no new `ERROR` line), the `case-file` schema additions and the
   `shredder` schema entry (no shipped object fails them), and DL25/DL26 over every scenario's objects
   (no shipped scenario triggers them). Any change not on this list that alters behaviour for a
   scenario without the switches is a defect. (T7, T8)

**Pattern for new modules.** Copy `watchReadinessGlobals` (`systems/social-intel.js`): read the config
first and return `null` before touching the dispatcher, `window`, the DOM or the globals. Install from
`core/game.js` with one call whose gate expression a test can lift and evaluate, as
`test/js/social-game-gating.test.mjs` does. Do not copy `initLighting`'s `window.lightingSystem = null`
when off.

**Answer key.** The runtime never reads `solution`; it computes the truth from the evaluator with every
fact held. The server strips `solution` from the bootstrap. A real mission that scores a solved task
needs that strip in place first. A fact that is a cell must not also be awarded by `revealsFacts` or a
flag reward, because the server withholds such facts until earned and the evaluator would lose the cell
(DL30, error).

**Tests that prove it.**

| Test | Proves | Owner |
|---|---|---|
| T0 Baseline: at the pre-Phase-10 `HEAD`, record the validator output (`--no-graph --skip-ink`, and with `--strict-social`) for every `scenarios/*/scenario.json.erb`, the dialoguelint counts, the full node suite (`bin/test-js`) and Rails suite results, and the train check summary | the "before" for T7 and T8 | P10-B0 |
| T1 Grep over `scenarios/` (json, erb, ink) for every new action type, tag, global prefix, top-level key and `mode: deduction`, excluding the fixtures; empty, and `remove_item` used only in its existing form | invariant 4 | P10-B0, again in P10-Q0 and P10-Q |
| T2 Node boot test: a scenario with no switch through the installers with a recording dispatcher; zero listeners, zero `window` keys added, zero `writeGlobal` calls, zero DOM nodes; the same with a saved game whose globals lack every new name | invariants 1, 7 | P10-U1 and the triggers packet |
| T3 Import test: import every new module in a bare context and assert no `window`, DOM or dispatcher change | invariant 2 | P10-U1 |
| T4 Shared-function regressions: an existing recon case-file's starter params deep-equal before and after; `inventoryBlockedByForcedMinigame` unchanged with no runtime (`forced-minigame-guard.test.mjs` unchanged and green); the existing `remove_item` tests and all seven scenarios' shapes unchanged | invariants 4, 5 | P10-W, P10-U1, P10-E |
| T5 Rails: the bootstrap for `test_simple_success`, m01 and sis01 is byte-identical before and after; a deduction fixture's bootstrap has no `solution`; every cell fact is present | invariant 6 | the server packet that owns the strip |
| T6 CSS check: the deduction stylesheet is not linked by the layout, or every selector starts with the deduction root class | invariant 3 | P10-H2 |
| T7 Corpus diff: T0's validator runs repeated after each wave on the same `scenarios/` content (the R0 method of `IMPLEMENTATION_PLAN.md` §2.4), over every scenario, not only those with `social`; zero changed lines outside the fixtures | invariants 8, 9 | P10-C1, P10-C2a, P10-C2b, P10-Q |
| T8 Full suites and the train check (`tools/playtest/train-check.sh`, with its m01, sis01 and sis02 smoke) green at each landing hash, compared with T0; the dialoguelint fix shows count changes only on non-ASCII speaker lines and no new `ERROR` line | invariant 9 | each landing packet, P10-K-B, P10-Q |
| T9 Gate pin: the two install calls in `core/game.js` are lifted and evaluated: `{}` and `{ social: {} }` install nothing; `{ social: { deduction: {} } }` installs the runtime; `{ triggers: [] }` installs nothing; `{ triggers: [{…}] }` installs triggers | invariant 1 | P10-U1 |
