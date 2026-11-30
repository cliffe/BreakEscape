### 10.2 Static-import wiring order

`core/game.js` imports `systems/scenario-triggers.js` and `systems/deduction-runtime.js` statically, so
P10-W runs only after both files exist with passing tests; an import of a missing file would break every
game, including every m01–m10 playtest (`IMPLEMENTATION_PLAN.md` §4 note). Those are the only two new
static imports in an existing engine file. No test copies `core/game.js`: tests read it as text, and the one
test that stubs it (`validator-room-types.test.mjs`) needs nothing. `deduction-runtime.js` never imports
`apply-actions.js` statically; it calls `window.applyActions`. It imports only
`social-deduction.js`, `deduction-strings.js`, `global-writer.js` and `social-intel.js` statically, and
loads the rest with `import()`, so P10-U1 runs after P10-H1 (which owns `deduction-strings.js`).
`chat-helpers.js`, `intel-board-minigame.js`, `forced-minigame-guard.js` and the two chat minigames gain
no static import (§5 "Module loading rule"; the guard reads `window.deductionRuntime`).
`deduction-model.js` imports `social-deduction.js`, `deduction-strings.js` and `utils/global-condition.js`,
so P10-H1 runs after P10-A. `deduction-view.js` imports `utils/npc-headshot.js` statically, so P10-H2 adds
that file to the copy list in `social-deduction-board.test.mjs`. `minigames/index.js`
is not touched: the board is already registered (`registerScene('intel-board', IntelBoardMinigame)`).

**Copy lists.** Any packet that adds a static import to an existing engine module greps
`grep -rlF '<module path>' test/js`, extends the copy list of every test that copies that module (and the
module's own static imports), and, for a test that rewrites static imports to `data:` stubs (the
`add-capture-action.test.mjs` pattern), stubs the new path. A new test file copies the full static closure of
what it loads. Tests that only read a file as text need nothing.

### 10.3 Shared-file owners

| File | Owner |
|---|---|
| `systems/apply-actions.js` | P10-E |
| `scripts/action_key_table.json` | P10-E |
| `app/models/break_escape/game.rb` (`filtered_scenario_for_bootstrap` only) and its Rails test | P10-S (built only once AP-1 is approved) |
| `minigames/helpers/chat-helpers.js` | P10-G |
| `minigames/intel-board/intel-board-minigame.js` | P10-H2 |
| `systems/deduction-runtime.js` | P10-U1, then P10-U2 (its own section) |
| `systems/deduction-strings.js` | P10-H1 |
| `systems/forced-minigame-guard.js` (one check of `window.deductionRuntime?.blockingInventory`) | P10-U1 |
| `minigames/person-chat/person-chat-minigame.js` (the `_beginSocialRun` hunk only) | P10-I1 |
| `minigames/phone-chat/phone-chat-minigame.js` (the `_beginSocialRun` hunk only) | P10-I1 |
| `scripts/scenario-schema.json`, `scripts/minigame-data-schemas.json` (the `case-file` additions and the new `shredder` entry, S25), `scripts/validate_scenario.rb` (two places: the `ValidateSocial.check` call and `check_mission_ending_check`'s deduction exemption, DR-1), `scripts/validate_social.rb`, `scripts/validate_social/triggers.rb` (DL16, DL25), `test/js/validator-social-schema.test.mjs`, `test/js/validator-social-triggers.test.mjs`, `test/js/fixtures/social_schema/base.json` | P10-C1 (then P10-C2a for the `Deduction` hook line in `validate_social.rb`) |
| `test/js/validator-social-framework.test.mjs` (its `AREAS` pin) | nobody by default: `Deduction` is a hook, not an `AREAS` entry (§5.10, DR-10); P10-C2a only if a builder appends it to `AREAS` instead |
| `test/js/fixtures/social_deduction/conformance.json` | P10-A; each P10-K-x edits only its own fixture's cases |
| `test/js/fixtures/social_deduction/atoms.js` (the whole-fixture checks' acquisition atoms, ported from `deduction/sim/fixtures.js`) | P10-A; each P10-K-x edits only its own fixture's atoms |
| `test/js/fixtures/social_deduction/good/` | P10-C2a; P10-K-B mirrors fixture B's data and tag placement into it (not dialogue) |
| `test/js/fixtures/social_deduction/runtime-*.json` | P10-U1 |
| `test/js/validator-social-deduction.test.mjs` | P10-C2a, then P10-C2b (its own cases, plus turning on C2a's "after C2b" co-fire assertions, §8) |
| `test/js/fixtures/social_deduction/final_call/`, `layout/` (DL17 and DL21 bad-case fixtures) | P10-C2a; P10-K-B mirrors fixture B's data and tag placement into them |
| `test/js/fixtures/social_deduction/after_wrong/`, `opening/`, `strict/`, `favour/` (§11.5's extra DL6, DL8, DL9 and DL14 favour cases) | P10-C2b |
| `test/js/fixtures/social_deduction/trust/` (DL12's trust cases) | P10-C2b |
| `scripts/validate_social/deduction.rb` (DL30 is C2a's) | P10-C2a, then P10-C2b (its own section, and fixes in C2a's that its small-fixture cases find, §8 "Who builds what") |
| `scenarios/test_social_deduction_spike/` (untracked, never committed) | P10-F1 makes it; F2, F3 and F4 use it; the orchestrator deletes it after wave 0 (the folder moves to `tmp/delete/`; the spike mission row is removed alone, §10.1, never by a `bin/rails runner` destroy and never by the global seed prune) |
| `core/game.js`, `systems/minigame-starters.js` (`startIntelBoardMinigame` only; S24), `app/views/break_escape/games/show.html.erb` | P10-W |
| `systems/minigame-registry.js`, `systems/ink-minigame-launch.js`, `systems/mapping-minigame.js`, `systems/ending-check.js` | nobody in Phase 10: read only (the runtime imports the registry lazily and calls `window.endingCheck`) |
| `scripts/ink_runtime_check/dialoguelint.mjs` (the `SPEAKER` regex and `scenarioInfo`'s `npcType` lookup only), its new case in `test/js/dialoguelint.test.mjs` | its own hash (§8, D9), landed after a corpus run shows no new dialogue-lint ERROR line; not on P10-K-B's critical path (§11.8) |
| `tools/playtest/se/run-suite.sh` | P10-B0 (the `PORT` line only), then each T0 packet its own `JOBS` entries |
| `tools/playtest/se/SUITE_RESULTS.md` | orchestrator, append only, from the reports of P10-B0, the T0 packets, P10-Q0 and P10-Q (other SE agents append too) |
| `designs/00_data_contract.md`, SE `README.md`, `IMPLEMENTATION_PLAN.md`, `designs/12_deduction_board.md`, `docs/test-bridge.md` (the deduction board row only) | P10-X1 |
| `README_scenario_design.md`, `README_ink_best_practices.md` (its deduction-tags section only) | P10-X2 |
| `docs/agents/SE_BUILD_BRIEF.md` (Phase 10 block), `SE_BUILD_LOG.md` (Resume pointer), `docs/agents/RESUME.md` (the deduction pointer at its top), `deduction/RESUME.md`, `deduction/handovers/`, `DEDUCTION_BUILD_LOG.md`, this plan | orchestrator (each packet writes only its own handover note) |

Phase 10 runs on its own branch (`build/deduction`, in a hand-made worktree). Before each edit re-read the
file, change only the packet's own block, never reformat, and merge main into the branch after each landing.
Before wave 1 the orchestrator asks AC0 and the owning session whether an engine batch is open on
`chat-helpers.js`, `apply-actions.js`, the chats, `npc-manager.js` or the schema (§10.1), and asks again
before any packet that owns one of them starts. Nobody in Phase 10 edits `systems/interactions.js`,
`minigames/index.js`, `systems/npc-hostile.js`, `systems/npc-manager.js`, `systems/social-intel.js`,
`systems/social-influence.js`, `ui/scenario-timer-dispatcher.js`, any minigame other than the intel board
(except P10-I1's `_beginSocialRun` hunks in the person and phone chats, above), or any shipped mission. `minigames/person-chat/person-chat-pending-reply.js` is read, not edited (§5.3).

### 10.4 Phase 10b: optional minigame packets

**When.** Phase 10b runs **after the Phase 10 core passes** (P10-R2 clean and P10-Q green). That is the
default; the timing is still open with the user (sign-off page question `q_10b`), and the orchestrator
follows the answer once it is given. Nothing in Phase 10 waits on 10b: every pattern of §3.12 that needs a
gap has a Phase 10 workaround (§7.11). The `ops-log` minigame (object type `ops_log_terminal`, with a
`door_controller` source of `badge_swipe` rows, held on the server, needing the game clock) supplies a real
door log, so E8 is needed only if a visitor or ledger log in log-filter is still wanted; otherwise it moves
to the backlog. The user's Q11 answer is not changed here; the question stays open in §13.8.

**Rules.** Each packet is one small change (about 15 lines or fewer) to one minigame or system, made
backward compatible (new payload keys and new optional config only; no rename, no removed key), with its
own unit test and a re-run of the shipped scenarios that already use that minigame. They are the one
exception to §10.3's "nobody edits a minigame or `systems/interactions.js`": each packet owns only the
files in its row, and the shared-file procedure of §10.3 applies (own branch, merge main after each landing,
own hunk only). Packets with different files may run in parallel; E7 runs before E8 (same file).
Model: Sonnet for every packet (well-defined); the re-run playtests on Haiku 5.5, with any stuck claim
re-run on Sonnet (§2). **Re-run** means: `scripts/validate_scenario.rb` on each named scenario with no new
issue against the packet's own baseline taken before its edit, the minigame's existing unit tests, and the
existing bridge job or scripted playtest step that drives that minigame in each scenario (grep the
scenario for the object type at build time; the list below is from 2026-11-03). A docs line in
`README_scenario_design.md` for each new key goes through P10-X2's owner (the orchestrator, after Phase 10).

| Id | Scope | Owns | Inputs and interfaces | Model | After | Proof (gate) |
|---|---|---|---|---|---|---|
| **P10b-E3** concern-form verdict hook | `recordCompletion` in `systems/exercise-station-starter.js` writes, for a `concern-form` scene, `<prefix>picked_<chipId>` = true for each picked fact and conclusion chip (`result.factIds`, `result.conclusionIds`), **before** `<prefix>done`, so a trigger on `global_variable_changed:<prefix>done` with `condition: "globalVars.<prefix>picked_<chip>"` can run `{ "type": "verdict", "kind": "report", "suspect": "<s>" }`. No change to the scene; the deduction debrief adds no concern-form line (Q13) | `systems/exercise-station-starter.js` (`recordCompletion` only), its test file | `concernRecord` in `concern-form-model.js` (read only). Provides the `<prefix>picked_<chipId>` globals (bool; a scenario declares the ones it reads) | Sonnet | Phase 10 core | Unit test: the picked globals are written before `<prefix>done` and before the emit, only for a concern-form scene, and a reopen writes nothing new; re-run `test_exercise_station`. Follow-up **P10b-E3f** (Opus K, Sonnet T0): fixture B gains a concern-form station beside Nair's call as a second report route, and a bridge job `deduction-b-form` names Okoro on the form, checks one `report` verdict, and that a later call to Nair records no second one |
| **P10b-E4** RFID ids in the payloads | `card_cloned` gains `cardId` (`cardData.card_id`) and `cardOwner` (`card_emulated` already carries `cardId`); each `card_emulated` emit gains `targetId` (the door's `connectedRoom`, else the object id) | `minigames/rfid/rfid-minigame.js` (the `card_cloned` emit and the five `card_emulated` emits) | Payload keys only; `where` matches them by equality (§5.2) | Sonnet | Phase 10 core | Unit test on each emit's payload; re-run m05 and m07 (RFID clone and emulate). Follow-up: C's `t_c_badge` re-keyed on `where: { cardId: "c_novak_badge", targetId: "c_garage", success: true }` (§9.3), re-running C's badge bridge step only |
| **P10b-E5** How a lock opened | `unlockTarget` passes `method` (`key`, `lockpick`, `pin`, `password`, `rfid`, `biometric`, `npc`, …, whatever the caller already knows) into the `door_unlocked` and `item_unlocked` payloads | `systems/unlock-system.js` (`unlockTarget` and the two emits) | Payload key `method`; enables stakes on a picked lock (`where: { method: "lockpick" }`) | Sonnet | Phase 10 core | Unit test for both payloads with each method the callers pass; re-run m01 and m02 (lockpicking and PIN doors) and `lockpick_gauntlet` |
| **P10b-E6** esd-pushbutton writes `activatedVar` | One `writeGlobal(activatedVar, true)` in `applyEsdOutcome`, so a reopened button stays pressed without the author's `set_global` (§7.11) | `minigames/esd-pushbutton/esd-pushbutton-minigame.js` | `systems/global-writer.js` (`writeGlobal`); the existing `activatedVar` key | Sonnet | Phase 10 core | Unit test: confirm writes the global once and a reopen starts in the activated state; re-run m04 and sis02 (their buttons, with any authored `set_global` of the same global still harmless) |
| **P10b-E7** Per-record writes | log-filter: a `threatIntel` / `accountHistory` record may carry `onOpen: { key, value }`, written through `writeGlobal` when that record is looked up, anomaly or not; forensic-data-platform: an optional `tab.onView` global written in `_onTabClick`, and `showIf` read through `utils/global-condition.js` so `"!globalVars.deduction_faded_x"` hides a block (a bare global name keeps today's meaning) | `minigames/log-filter/log-filter-minigame.js` (the record lookup only), `minigames/forensic-data-platform/forensic-data-platform-minigame.js` (`_onTabClick`, `_renderBlocks`'s `showIf`) | `writeGlobal`; `evaluateGlobalCondition` | Sonnet | Phase 10 core | Unit tests for a record's `onOpen`, a tab's `onView`, a negated `showIf` and an old bare-name `showIf`; re-run sis01 and sis02 (log filters) and sis03 (forensic platform) |
| **P10b-E8** Log-filter columns | Optional `columns[]` and `filters[]` overrides for `LOG_FIELDS` / `FILTER_CATEGORIES`, so a visitor or ledger log reads right (the plan's "badge log type" backlog item). Optional: only if such a log is wanted in log-filter (the `ops-log` minigame covers a door log) | `minigames/log-filter/log-filter-minigame.js` (the field and filter tables only) | Config keys `columns`, `filters`; defaults unchanged | Sonnet | P10b-E7 | Unit test: a door log with its own columns renders and filters; with no override the VPN log is byte-identical; re-run sis01 and sis02 |
| **P10b-E10** Mixer-match per deposit | `stateWrites.onMatched: { <depositId>: <global> }`, written in `tryLink` after a correct link, so each match can grant its own sender (P7) | `minigames/blockchain-explorer/mixer-match-board.js` (`tryLink`) | `writeGlobal` (already imported there) | Sonnet | Phase 10 core | Unit test: a correct link writes its deposit's global once, a wrong link writes nothing, `onTraced` unchanged; re-run m06 and `test-blockchain-explorer` |
| **P10b-E11** Coverage form keeps its answer | Restore `_submitted` and the radios from a `submittedVar` global, so a reopen neither blanks the form nor re-runs its actions; a `headerOrg` key replaces the hard-coded insurer name | `minigames/coverage-decision-form/coverage-decision-form-minigame.js` | Config keys `submittedVar`, `headerOrg` | Sonnet | Phase 10 core | Unit test: submit, reopen, the answers shown read-only and no second action run; without `headerOrg` the header is unchanged; re-run sis03 |
| **P10b-E12** nsm writes through the writer | The network-segmentation-map's local `setGlobal` helpers (the sever path's, which writes `auth.resultVar` and `severVar`, and the second one below it) call `writeGlobal` (`systems/global-writer.js`), as mixer-match does, so ink sees its globals live. nsm only; siem and scada stay in the backlog | `minigames/network-segmentation-map/network-segmentation-map-minigame.js` (those helpers only) | `writeGlobal` | Sonnet | Phase 10 core | Unit test: a sever writes through the writer and emits `global_variable_changed:<severVar>` once; re-run sis01 and `test-network-segmentation-plan` (the two scenarios with a `network-segmentation-map` object; sis02 has none) |

E9 and E13 to E17 stay in the backlog (`docs/IDEAS_BACKLOG.md`, catalogue §4): phone calls and the
concern form cover reporting, triggers do what an `applyActions` delegation would, and nothing in a case
needs the rest.

