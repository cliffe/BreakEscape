# Implementation plan: the deduction board

Status: plan, 2026-10-23, rounds 1 to 4 folded in (twelve reviews), R5 (workflow review, 82 confirmed
findings, `deduction/REVIEW_R5_CONSOLIDATED.md`) and R6 (engine, integration, fixture-simulation reviews
and the sidecar/gap integration, `deduction/integration/FOLD_LEDGER.md`) applied, and R7 (confirmation
reviews: engine, integration, fixtures by simulation; 32 findings, all fixed) and R8 (confirmation
reviews; 14 findings, 4 majors, all fixed) applied, and R9 (final review: every R8 fix holds; 5 minors
fixed; the ink-text and code-given rules written into §8) applied (§14); the user's answers of 2026-10-22
(Q1 to Q9) are in §13.1. Then (2026-11-03) stage M1 of the main resync and minigame fold: the drift
check against main (`deduction/DRIFT_2026-11.md`, DR-1 to DR-23), the catalogue's two Phase 10 items
(`deduction/minigames/CATALOGUE.md` §4: E1 as S24, E2 as S25) and the user's answers Q10 to Q13 (§13.1)
applied (§14 "Main resync and minigame fold, stage M1"), then stage M2: the catalogue's clue routes (§3.2),
minigame roles and patterns P1 to P12 (§3.12, §7.11), lints DL26 to DL29, the optional Phase 10b packets
(§10.4) and the fixture changes (A's lodge laptop, B's device list terminal, D's guard's log; C's badge
re-key deferred to 10b) (§14 "stage M2"), then the narrow confirmation review of M1 and M2 (§14
"Confirmation review (M1+M2)": 2 majors and 10 minors fixed, 1 recorded, no blockers). Then the plan was
resynced with main on 2026-11-26 at commit `6d67f6c51` (review files `deduction/RESYNC_2026-11-26_*.md`). It
is **ready to build** from wave 0. Nothing is built.

This file wins over `designs/12_deduction_board.md` where they differ. Until packet P10-X1 copies its
contract into `designs/00_data_contract.md`, this file is also the data contract for deduction. It is
meant to be read on its own: a builder needs this file, the shared SE build brief (`docs/agents/SE_BUILD_BRIEF.md`) and the
inputs each packet lists.

Paths are under `public/break_escape/js/` unless they start with `app/`, `scripts/`, `test/`,
`tools/`, `scenarios/`, `planning_notes/`, `docs/` or a dot. Line numbers were read from the working
tree on 2026-10-22; the drift check of 2026-11-03 found 67 of 158 moved (DR-15), and stage M1 replaced
the ones it touched with function or heading names where it could. They were last checked on 2026-11-26
and remain pointers only: find the function by name and re-read the code before editing, since other
agents are editing the same tree.

## 1. Purpose, scope and status

**What it adds.** A suspect-deduction layer for missions. A small cast of suspects; a public profile
(or several) that says what makes someone an ENTROPY agent, a cultist or an insider; evidence about each
suspect that the player uncovers through systems the game already has; and verdicts with stakes the
mission defines. The player reasons from stated criteria, not from a hunch, and the debrief shows them
which clue would have settled each call.

**Kind of game.** An engine feature for the social-engineering strand. First users:

- **Incident Simulations: Critical Cases** (corporate, no combat, `"disableAttacks": true`): use case B.
- **SAFETYNET: Eldritch Hacker** (browser-only social engineering, pulp cosmic horror, combat allowed):
  use cases A, C and D. Its narrative is provisional until the universe-bible pass, so every fixture
  here uses placeholder names.

Never Licence to Hack m01–m10. Standing rule: **fun and educational, not hard.** No runtime LLMs: all
text is authored data or ink (`designs/00_data_contract.md` §7 "No generated text"). UK English, plain
writing. Put the kind of game and its aim in every writer's and reviewer's prompt (AGENTS.md "Kinds of
game").

**In scope (engine stage, now).**

- `social.deduction` data and the `deduction` field on `social.intelFacts` entries.
- A pure evaluator and grader (`systems/social-deduction.js`) and a Ruby port for the validator, held
  in step by shared conformance fixtures.
- A scenario-level `triggers` block (event → actions), so lockpicking, PIN, dusting, RFID, container
  pickups, log filters and any global change can grant clues.
- New ink tags (`#grant_fact`, `#verdict`, `#verdict_close`, `#deduction_favour`) and new
  `applyActions` cases (`verdict`, `verdict_close`, `grant_facts`, `deduction_tamper`, `fail_mission`,
  `reveal_hostiles`, `lose_ally`), each with a row in `scripts/action_key_table.json` in the same commit as
  its `case`. The existing `remove_item` action is used as it is, with the key `item`; Phase 10 adds no
  `remove_item` case and changes nothing in the existing one.
- The deduction runtime (`systems/deduction-runtime.js`): verdicts from every delivery route including
  a knockout, grading, stakes, tampering, favours, persistence, the nudge, the debrief.
- A `deduction` mode on the intel board, with marks, the profile card, the stakes line, the final call
  and the debrief view.
- Validator lints (`scripts/validate_social/deduction.rb`, `scripts/validate_social/triggers.rb`),
  including DL30 (an error: a fact with a `deduction` field must not be awarded by an item's `revealsFacts`,
  a `flagRewards` `grant_fact` or a feed post, because the server withholds those until earned), and schema
  entries.
- One small server packet, P10-S: `filtered_scenario_for_bootstrap` removes `social.deduction.solution`
  from the bootstrap. It is built once the user approves AP-1, and it is required before any real mission
  sets a scored `solvedTask`; the fixtures do not depend on it.
- The opt-in contract of §4.10: two switches only (`social.deduction` and a non-empty top-level
  `triggers`), with invariants and tests T0 to T9 proving that a scenario without them behaves exactly as
  before.
- Four test fixtures (`scenarios/test_social_deduction_a` to `_d`, collection `testing`), one per use
  case, with bridge scripts and playtests, built in the order B, A, C, D.

**Out of scope.**

- Real missions. Use case B can follow as an Incident Simulations mission after this stage; A, C and D
  wait for the universe-bible pass (with P9-deferred in `IMPLEMENTATION_PLAN.md`).
- Profiles found as evidence mid-mission (a later option on the same data; reserved, rejected by the
  validator for now, see §4.2).
- Seeded randomisation of the case (design 12 "Randomisation"; open question 3 there, left open).
- Runtime re-locking of doors or objects, and runtime NPC spawning. Neither is needed by the four use
  cases (§5.6 and §5.7 explain the authored alternatives).
- A server verdict route. Grading stays in the browser; the server only withholds the answer key (P10-S).
- A retry beyond the one opt-in "try the call again" of §5.5 (user, 2026-10-22: off by default).
- Bringing a knocked-out innocent round (user, 2026-10-22: a KO is final).
- Any score change beyond skipping the solved task (user, 2026-10-22). Under a mission's `completion` or
  `partial_then_complete` scoring mode that skip costs nothing (§3.9).
- Two opposition groups with their own nouns in one case (R1D-22, deferred until a mission needs it).
  Lying sources, relational rules and changing display names wait with it.
- `favours.<s>.grants` and `onThanks`, until the first corporate "comply with a request" case.
- People-only suspects with no NPC, OSINT `hideIf`, and OSINT `showIf` / `unlockedBy` tracing in DL8,
  until the first online case.
- "At risk" cells, a `deduction_stage` music global, a staged debrief reveal, symmetric witness costs and
  unique-item trades, a per-state decision curve, and `sourceKind` corroboration.
- Art beyond placeholder sprites already in `assets/` (no image generation inside any packet), voice
  audio, lab sheets.

**Status of the parts it builds on (checked in the code, 2026-11-26).**

| Part | State | Evidence |
|---|---|---|
| Intel facts and `grantFact` | Built, flip-only, emits `intel_collected` | `grantFact` in `systems/social-intel.js` |
| `grant_fact` action | Built (`00` S15); its ready toast title now comes from `readyToastTitle()` (DR-14) | the `grant_fact` case in `systems/apply-actions.js`; `readyToastTitle` in `systems/social-intel.js` |
| Intel board with modes from `minigameData.mode` | Built: `recon`, `defender`, `scope`, `plan` | `minigames/intel-board/intel-board-minigame.js:53`, `:139-145`; starter `startIntelBoardMinigame` in `systems/minigame-starters.js` (no `allowSubmit`, no `options.mode`/`view` yet) |
| Minigame launch registry (three routes: a placed object, `#trigger_minigame:<type>[\|k=v…]`, an eventMapping `openMinigame`) | Built since 2026-10-22 (`d3d8dd9c0`, `120a9e850`); `case-file` maps to `startIntelBoardMinigame`; `asObjectLike` wraps a bare `{ minigameData }`; the ink route resumes the chat on close | `systems/minigame-registry.js` (`startRegisteredMinigame`, `asObjectLike`); `systems/ink-minigame-launch.js`; `systems/mapping-minigame.js` |
| Engine-wide ending warning (`completeTask` on a concluding task, credits/closing-card music entries, `#ending_check`, eventMapping `endingCheck: true`; held endings persist in `__ending_held` and are restored on `game_loaded`; a validator warning) | Built since 2026-10-22 (`5f077e21d`, `965a3422f`, `fae6ec305`) | `systems/ending-check.js` (`confirmEnding`, `holdEnding`, `restoreHeldEnding`); `completeTask` in `systems/objectives-manager.js`; `main.js` (`game_loaded` → `endingCheck.restoreHeld`); `scripts/validate_scenario.rb` (`scenario_has_ending_check_mapping?`); `README_scenario_design.md` "The engine's ending warning" |
| Influence service, thresholds, `reports` | Built | `systems/social-influence.js:715-737` (`report`), `:575` (`_runEffect`) |
| Scenario timers running `applyActions` | Built, resume after reload | `ui/scenario-timer-dispatcher.js` (the calls to `applyActions`) |
| NPC `eventMappings` running `actions[]` | Built (E4): a mapping's `actions` run through `applyActions` (source `event_mapping`) after its own condition, once-only, cooldown and `delayMs`, so a mapping can grant a fact. Mappings stay NPC-scoped (§5.2) | `_handleEventMapping` in `systems/npc-manager.js` |
| Action key table | Built (E4): `scripts/action_key_table.json` lists the keys each action type reads; `test/js/action-key-table.test.mjs` fails when a `case` label in `apply-actions.js` has no row; `check_action_keys` in `scripts/validate_scenario.rb` walks every action list it knows and flags an unknown type or key (an error in an eventMapping's `actions`, a warning elsewhere) | `scripts/action_key_table.json`; `test/js/action-key-table.test.mjs` |
| Server withholds unearned facts | Built since 2026-11-24: `filtered_scenario_for_bootstrap` deletes from `social.intelFacts` every entry that an item's `revealsFacts`, a `flagRewards` `grant_fact` or a feed post awards, until the player earns it. Facts granted only by a `grant_fact` action or `#grant_fact` tag ship in the bootstrap (§4.2, lint DL30) | `withhold_unearned_facts!` in `app/models/break_escape/earned_facts.rb`; `withhold_feed_facts!`; the bootstrap filter in `app/models/break_escape/game.rb` |
| KO events | `npc_ko` and `npc_ko:<id>` emitted after items drop (client side; the server add of each drop now waits for the KO sync, `dropNPCItems(npcId, koSynced)`) | `dropNPCItems` and its caller in `systems/npc-hostile.js` |
| Punching a calm NPC turns it hostile; hidden and `koImmune` NPCs are skipped | Built | `systems/player-combat.js:425-461` |
| NPC visibility toggle, saved over reloads | Built | `systems/npc-manager.js` (`_npcVisibility`, applied on register; `setVisible`) |
| Hostility saved over reloads | Built | `restoreHostility` in `systems/npc-hostile.js`; the `npcHostility` section of `state-sync.js` |
| Server-side inventory remove | Built (`action_type: 'remove'`) | the `when 'remove'` branch of the inventory action in `app/controllers/break_escape/games_controller.rb`; client pattern: the consume path in `systems/consumables.js` (`removeFromInventory`, then the remove POST) |
| `remove_item` action | Built: `{ "type": "remove_item", "item": "<type\|id\|name>" }`, `item` a string or an array, with the plant gate, the in-flight guard and `used_on`; seven shipped scenarios use it. Phase 10 adds no case and changes nothing in it; the favour hand-over calls it | the `remove_item` case and the exported `sendInventoryRemove` in `systems/apply-actions.js`; its row in `scripts/action_key_table.json` |
| Remove an NPC from the scene, persisted | Built | `removeNpcFromScene` in `systems/npc-game-bridge.js` |
| Mission conclusion and credits with conditions | Built; credits roll from a music event that also asks the server to conclude; a credits or closing-card entry asks first when an optional objective is open (ending warning, above); an unanswered conclude still rolls the credits, marked "not recorded yet", and retries in the background | `systems/objectives-manager.js` (the conclusion check that emits `mission_concluded`); `music/closing-sequence.js:11-38`; `concludeMission()` and the entry handler in `music/scenario-music-events.js`; `music/conclude-mission.js`; `README_scenario_design.md` "The ending convention" (rules 1 to 4), "The engine's ending warning", and the closing-card section |
| Skipping a task (lost share of the score under the default `tasks` scoring; its aim still completes) | Built, client and server | `skipTask` in `systems/objectives-manager.js`; `def skip_task!` in `app/models/break_escape/game.rb` |
| Per-mission scoring modes (`tasks`, `completion`, `partial_then_complete`) | Built (commit 76cb7432) | `mission.json` `"scoring"`; `app/models/break_escape/mission.rb` `scoring_mode`; `game.rb` `calculate_task_score` |
| Ink `#give_item` from an NPC's `itemsHeld`, emitting `item_picked_up` | Built | the `#give_item` handling and the notes gifts in `systems/npc-game-bridge.js`; the `item_picked_up` emit in `systems/inventory.js` |
| `npc_attacked:<id>` with `wasFriendly` when a calm NPC is punched | Built | `systems/player-combat.js:461` |
| Global condition evaluators (no imports) | Built: `evaluateGlobalCondition` (the lenient timer syntax) and `evaluateActionCondition` (a strict grammar, a malformed condition is false; every action may carry such a `condition`, which `applyActions` honours and the validator checks with `action_condition_problem`) | `utils/global-condition.js` |

**Phase 10 is a number, not a place in a queue.** The engine stage runs now, as one side session on its own
branch (§2), alongside the other sessions the integrator (AC0) merges, under the shared-file rules of
§10.3. The tree is shared with those sessions, and `docs/agents/RESUME.md` holds what is in flight. Before
wave 0 the orchestrator asks AC0 which sessions have open work on any §10.3 file (the files others edit
most are `apply-actions.js`, `chat-helpers.js`, `core/game.js`, `npc-manager.js`, `scenario-schema.json`,
`validate_scenario.rb` and `README_scenario_design.md`), records the answer in the build log, and
coordinates with those sessions directly. Every question for the user goes to AC0 for its decision form,
never to AskUserQuestion. The SE build of `SE_BUILD_LOG.md` has been quiet since 2026-10-22, so that log
does not hold the live status. Nothing in waves 1 to 5 waits on SE work. It was numbered after Phase 7
because 8 and P9-deferred are taken. Real missions built on it come later.

**First real missions (sketches, not in scope).** Using the patterns of §3.12:

- *Eldritch Hacker*, an open evening at the Tesseract Institute, both layers: the board; person-chat
  witnesses with pretext-prep before the gatekeeper (P10); osint-browser on members' posts with a forum
  handle as the marked clue (P1); `social` DMs and the Institute's mail (P2); dusting with a biometric
  reader on the vestry door (P4); lockpicking, containers and notes for the carry slot; a midnight tamper
  with shredded-document recovery (P5); mixer-match on the tithes (P7); the seal lever as the `act`
  verdict (P9). A lodge door log uses ops-log (P3); no log filter in the cult layer until E8 gives it a
  ledger look (Q11), and no sector minigame (Q10).
- *Incident Simulations*, an insider data leak ("Refer to HR" / "No further action", no combat,
  `completion` scoring): ncsc-brief as the advisory; log-filter on VPN sign-ins with per-record lookups
  (E7, P3); mail-client highlights on a forwarded spreadsheet (P2); a claims terminal as each person's HR
  file; forensic-data-platform for the DLP export; backup-recovery for the purged mailbox (P6);
  command-board as the incident timeline (P11); witnesses in person-chat; the concern form or a
  per-suspect coverage form as the report (P8, after E3 or E11). Network isolation (P9) only if the case
  escalates to containment.

## 2. How this plan is run

Adapted from `IMPLEMENTATION_PLAN.md` "How this plan is run" and AGENTS.md.

- **Kind of game** in every prompt (§1). Fixture text is placeholder and corporate-neutral for B,
  pulp-horror-neutral for A, C and D. No real organisations, no board-game terms (§3.11).
- **Brief, log, resume note.** The brief is a standalone `docs/agents/DEDUCTION_BUILD_BRIEF.md`, not a
  block in the SE brief: the kind of game, AGENTS.md as the process rule book, the branch, port and AC0
  rules of this section, and a pointer to the SE brief's engine sections only (the SE brief's own process
  rules predate the train, the routing and the round rules). Decisions and review rounds go in a log beside
  this plan: `planning_notes/phishing_and_social_engineering/deduction/DEDUCTION_BUILD_LOG.md` (created by
  the orchestrator when building starts). The resume pointer goes at the **top** of `docs/agents/RESUME.md`
  and in `deduction/RESUME.md`, which the orchestrator rewrites as the build's resume note; both are kept
  current after every packet. `SE_BUILD_LOG.md` "Resume" gains a one-line pointer to the deduction log
  (still useful, though that log does not hold the live SE status, §1). The brief, the log and the
  pointers are made by the orchestrator before wave 0 (§10.1, §10.3). This plan creates none of them.
- **Context budget and handovers** (AGENTS.md, DR-5). Every packet brief carries this line: "At about
  150k tokens or about 80 tool calls, finish the current step, commit your own files (below), write a
  handover note to `deduction/handovers/<packet>.md`, report and stop." A handover has two parts: the
  full note, for the next agent, and a report to the orchestrator of **at most 15 lines** with no scenario
  or attack text. Context limits (`.claude/hooks/subagent-context-guard.py`): Opus reviewers get a soft
  note at 200k and a firm stop at 300k; builders and Sonnet delta reviews get 150k and 200k. The
  orchestrator chains fresh agents itself (no sub-orchestrators), splits generation
  from checking when it writes a brief, and uses SendMessage only within minutes of an agent's last turn.
  The large packets are split in the brief, not mid-run (§10.1 names the parts): P10-U1 and P10-U2,
  P10-H2, P10-C2b, and each P10-K-x (data, then ink), and each T0 packet's bridge writing from its
  bridge runs. Long background waits (B0's suite, the T0 runs, Q0 and Q) are started, handed over, and
  checked by a fresh agent.
- **Loops.** This is engine work, so it runs the mission loop's implementation half: spikes first,
  implement, static checks, a fresh `opus55` implementation review, bridge checks and playtests (models
  below), fix, confirm. Reviews run as review loops (named in §10.1): after each wave and after each
  fixture's K packet, a fresh `opus55` review whose description contains "review" and whose findings file
  `deduction/reviews/<wave>_R<n>.md` is created within five calls and appended after each check, 2 to 5
  rounds. Once an Opus round is clean, or from round 4, the rounds are Sonnet delta reviews, with
  AGENTS.md's exceptions (a Sonnet major, secret, server or access deltas, a new design decision go back to
  Opus). The owning packet's agent fixes (resumed only within minutes, else a fresh agent from its
  handover). The plan itself went through four adversarial review rounds, a fifth, workflow-run round and a
  sixth round with the integration fold before any building (§14).
- **Models** (AGENTS.md "Choosing a model"). Builds that need design judgement (P10-A, E, U1, U2, H2, C2b,
  F3, every K-x ink: the evaluator semantics, the runtime, the new `applyActions` cases, the board's views
  and debrief, the lints that derive sets or parse ink, fixture ink) and every first review run on the
  `opus55` agent type. Well-specified builds (P10-B, C1, C2a, D, G, H1, I1, W, X1, X2, K-x data, T0-x
  write: the baseline and the other spikes, the Ruby port, the schema and the triggers lints, the plain
  deduction lints, the board's pure model, the triggers module, tag cases, wiring, docs and bridge scripts)
  run on Sonnet. **Scripted runs** run on Haiku 5.5: P10-B0, P10-Q0, P10-Q, every T0-x run, every T-x
  regression playtest and every live proof; a Haiku "stuck" or "blocked" claim is re-run on Sonnet before
  it counts. Blind and persona runs (P10-BL, T-C's newcomer) run on Sonnet. §10's model column follows
  this list, and every Agent call sets its model or agent type. Haiku for searches and mechanical edits.
  The fixtures are deduction mysteries, not phishing or pretexting material, so nothing goes to `opus48`
  by default. **Classifier fallback:** the witness-pressure, favour and tampering ink sits close to SE
  material, which the safeguard over-flags; a packet a safeguard stops is retried once on `opus48` with the
  same prompt, the stop recorded in the build log, then AGENTS.md's stop-and-offer rule applies. Spawn
  independent packets together.
- **Static checks before any hand-back.** `bin/test-js test/js/<file>.test.mjs` on each touched test
  file and on every existing test the packet's row names (one process per file with a retry on the
  runner's IPC error; see the header of `bin/test-js`); `bin/rails test` only
  if a packet touches `app/`; a Ruby packet also runs `RBENV_VERSION=2.7.8 bin/rubocop <touched .rb
  files>` with no offences; for a fixture, `ruby scripts/validate_scenario.rb scenarios/<f>/scenario.json.erb
  --strict-social --no-graph --skip-ink` (the validator takes the `.erb` path, never the folder) plus an ink compile into the packet's scratch folder first, then into the
  fixture's own `ink/` folder once it compiles clean (§7 intro);
  `node scripts/ink_runtime_check/dialoguelint.mjs scenarios/<f>/` (it must report a non-zero line count
  for every story: until §11.8's Unicode `SPEAKER` fix lands, a speaker name with an accented letter makes
  it skip that NPC's lines); inkcheck and loopcheck over the fixture's state matrix;
  `python3 scripts/check_door_alignment.py scenarios/<f>/scenario.json.erb`; `git diff --stat` limited to the
  packet's own files. Never the bare validator on a scenario someone else is editing. The suite is
  1,144 `test/js` files today, so a whole-suite run is the train check's job, not a packet's. Before any
  hash goes to AC0, `tools/playtest/train-check.sh <worktree> <scratch>/train <free port>` must end
  `GREEN` (it takes the shared test lock; never `TESTS_LOCK=none`). Any new entry in
  `scripts/validator_known_failures.json` or `test/fixtures/files/payload_scan_exceptions.json` gets a
  dated, signed section in `docs/agents/VALIDATOR_DECISIONS.md`.
- **Exit gate for each wave** (§10.1). Unit tests; the focused test scenario (the fixtures); a live
  browser proof on Haiku through the real path; the delta-sync size check; the opt-in tests T0 to T9 that
  the wave owns (§4.10); and the train check GREEN on the hash sent to AC0.
- **Playtests** on a keyless server (`tools/playtest/start-keyless-server.sh [PORT]`), never the user's
  :3000. The orchestrator assigns each Phase 10 worktree one port (never 3000, 3085 or 3086; not 3001 or
  3002, which other sessions use) and records it in the build log; `PLAYTEST_PORT=<port>` goes on
  `start-keyless-server.sh`, `new-game.rb` and `run-suite.sh`. Before a fixture lands, live proofs make
  games with `tools/playtest/swap-scenario-game.rb`, which needs no Mission row. The fixture's row is
  created once, after AC0 agrees (the orchestrator asks once per fixture batch and records it in the build
  log), with `BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/ensure-mission-rows.rb --apply
  test_social_deduction_<x>` (dry run first); `run-suite.sh` jobs for the fixture are added only after
  that. No packet runs a global `db:seed`. Games come from
  `PLAYTEST_PORT=<port> BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/new-game.rb <fixture>`.
  A run counts only once `BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/verify-run.rb
  <game_id>` shows progress. Testers keep an earned-secrets table. Models as in "Models" above (Haiku
  for scripted regression, Sonnet for blind, persona and dialogue runs and for checking a Haiku "stuck"
  claim).
- **The dev database is shared** (DR-18). Every brief that starts a server or seeds carries this line:
  "Every checkout shares one Postgres dev database: never run `db:create`, `db:schema:load`,
  `db:migrate`, `db:reset`, `db:drop` or `db:setup`, and no global `db:seed`; mission rows come only as
  the Playtests bullet says." Deleting means moving to `tmp/delete/`, never `rm`.
- **Branch and worktree.** Phase 10 runs on branch `build/deduction` in a worktree the orchestrator makes
  by hand in this repo (`git worktree add .claude/worktrees/p-deduction -b build/deduction main`;
  isolation worktrees can land in the wrong repo), says so in each brief, and keeps it from cleanup with
  `CLEAN_KEEP` or `touch <worktree>/tmp/in-use`. A long wave may use one branch per wave
  (`build/deduction-w<n>`) cut from `build/deduction`. Nothing is committed on main. No `git stash`,
  `checkout --` or `reset`. Each agent gets its own scratch folder,
  `/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/<session>/scratchpad/ded-<packet>/`,
  with the full path in its prompt.
- **Shared files.** Only the packet named as owner in §10.3 edits a shared file, adding its own block
  and re-reading the file just before the edit, changing its own block only and never reformatting. A
  packet that needs a change elsewhere puts the exact addition in its report for the owner.
- **Commits** (AGENTS.md "Housekeeping"). **Each packet commits its own files on the branch before it
  runs its tests, bridges or live checks**: `git diff --cached --stat` first, then `git commit -m
  "<packet>: …" -- <explicit paths>`. Review and test fixes go in follow-up commits; nothing is held
  uncommitted until after a review. No attribution lines.
- **Landing.** At each milestone (the end of wave 1, wave 3's first engine milestone, each fixture's T0,
  wave 5) the orchestrator sends the branch head hash to AC0 for a train; AC0 runs
  `tools/playtest/train-check.sh` and fast-forwards main only to that hash. Small landings are paired into
  one train. `bin/rubocop` runs on touched Ruby before a hash is sent. The orchestrator keeps **one review
  gate**: it does not start wave 4 until P10-Q0's regression is clean, the first engine milestone's train
  is GREEN and the wave's review loop has been briefed on the engine commits so far (§10.1).
- **Merging main.** Main is merged into the branch after every train lands and at least daily, at a pause
  between agent runs. A conflict in a file another session owns is settled with that session directly,
  with a one-line note to AC0.
- **Guard for the validator.** a `require_relative` of a half-written `deduction.rb` must never reach
  `HEAD`. So P10-C2a commits `scripts/validate_social/deduction.rb` with its own rules and the
  `Deduction` registration (as a separate hook beside `AuthenticatorDevice`, or in `AREAS` with the pin
  test updated, §5.10), every rule it ships complete and tested; P10-C2b's rules land in that file in
  their own commits, each with its cases green. Nothing commits a rule that is stubbed half-way.
- **Planning docs are committed first.** Done: `designs/12_deduction_board.md` and the whole `deduction/`
  folder are in `HEAD` (DR-21), apart from the resync review files. Each later edit to them is committed
  by explicit path on the branch as it lands.
- **Image generation** never inside a packet. Fixtures use existing sprites.
- **Check claimed fixes.** Before accepting a report, grep or read the line for every claim that
  matters (AGENTS.md "Verifying work").

## 3. Design summary (design 12 as amended)

### 3.1 The case

- **Suspects.** One to six NPCs; the fixtures use three to five (design 12 open question 1). Each is
  an ordinary NPC in some room's `npcs`, listed by id in `social.deduction.suspects`.
- **Clue slots.** Every suspect has the same slot types (for example "Where they were", "What they
  want", "What they carry"). A slot is `exactlyOne` or `oneOrMore`.
- **Cells.** Each suspect has a fixed, **public** number of cells in each slot. The board shows every
  cell from the start, face down ("Hidden"), so the player always knows how much is left to learn about
  someone. A cell is one clue fact. The number of cells is not authored separately: it is the number of
  clue facts for that suspect and slot. ("Cell" is internal and in the authoring docs only; the player
  sees "clue". Authors should not confuse it with an ENTROPY cell.) Cell numbers must not line up with
  guilt: give at least one innocent as many cells as a guilty suspect in the same slot (lint DL21 warns).
- **Clues.** A clue type (`brass_key`, `ward_charm`) has a slot, a label, a `marked` flag and a public
  `count`: how many cells in the whole case hold it. The board's profile card lists each count and who
  it has been found on, under "Clues in this case (guilty or not)" ("Brass key: 1 in this case. Found:
  none yet."), because counts allow elimination.
- **Marked clues.** A clue type can carry the opposition's mark (a sigil, a forum handle, a ritual
  date). The board shows it with a symbol and the word "marked", never colour alone.
- **Profiles.** One or more public rules for who is guilty, stated in the mission brief and repeated on
  the board. Rules are data: `has`, `not`, `all`, `any`, `markedAtLeast`. A suspect is guilty when any
  profile matches. Any number of suspects can be guilty, including none (the validator warns at none).
- **No stated number of guilty.** A brief must not say how many suspects are guilty ("exactly one fits",
  "one of them is a sleeper"). The evaluator does not reason from such a number, so stating it would let
  the player decide things the board and the nudge cannot follow. Lint DL10 warns on the common
  phrasings. A mission that needs it later adds a `guiltyCount` to the evaluator; nothing here needs it.
- **Truth.** The truth is the evaluator run with every clue known. `solution` is authored for reviewers
  and checked by the validator; the runtime never reads it.

### 3.2 Where clues come from

Every clue is a fact granted through `grantFact`, so it persists, reaches ink and shows on the board.
"Today" below means with Phase 10's triggers (S18), tags (S19) and actions (S20) in place and no change to
the minigame; a trigger `where` is plain equality on top-level payload keys (§5.2) and `condition` reads
globals only. §3.12 lists which minigame does which job; `minigames/CATALOGUE.md` has the evidence per
minigame. The routes, by the job they do in a case:

| Role | Minigames and objects | Engine route today |
|---|---|---|
| Witness (any slot) | person-chat, phone-chat (the `social` app theme for a cult's DMs) | `#grant_fact:<id>` in the witness's ink, with influence costs on repeat questions (§3.3). A witness talks about other people; a suspect's own word clears nobody (design 12 "Witnesses, not confessions"). A suspect may show what the player can see ("show me your kit"). A pretext call (pretext-prep, then the chat) grants through its own `pretext_ask` (`applyGrants`) |
| Held item (carry, want) | `#give_item` from an NPC's `itemsHeld`; a KO drop where combat is on; container, notes, text-file pickups | `item_picked_up:<type>` with `where: { itemId }` (give every evidence item an `id`); a trade, favour or request in ink (`#give_item`, `systems/npc-game-bridge.js`) works with no combat and is the route for Incident Simulations |
| Read or seen (any slot, often marked) | osint-browser (a post's metadata field), mail-client (a reader highlight `grants: <fact>`) | The minigame calls `grantFact` itself (`selectBlock` in `osint-browser-minigame.js`; the highlight handler in `mail-client-minigame.js`). The route is `via: "osint"` or `"mail"`, which the validator cannot trace: set its `room` (§4.2, DL8) |
| Plain object (any slot) | examine objects, a camera monitor, a desk, a ticket | `triggerOnInteract: [{ "type": "grant_fact" }]` on an **unlocked, non-takeable object with no `contents` and no minigame**: `triggerOnInteract` runs and returns before the lock check, the container, a pickup and any minigame launch (`systems/interactions.js`, the `triggerOnInteract` branch near the top of `handleObjectInteraction`), so a grant on a locked object fires on the first click and the lock is never offered (DL25), and one on a container, a takeable item or a minigame object replaces the scene or the pickup (DL26). Locked evidence sits in `contents` |
| Physical kit (where, carry) | dusting, biometric reader, RFID, lockpicking, PIN, password, combination, cryptex, ble-scanner | Triggers on `fingerprint_identified:<owner>` (`where: { objectId }`, first object only) or `fingerprint_collected:<owner>` (`where: { objectId, identified: true }`, any later one; §7.7); `biometric_scan` (`where: { targetId, result: "accepted", owner }`); `card_cloned` / `card_emulated` (`where: { cardName }`, plus the trigger's `room`: `card_cloned` carries no card id and neither names the reader until E4; every `card_emulated` emit already carries `cardId` and `success`, `rfid-minigame.js`); `door_unlocked` / `item_unlocked`; `global_variable_changed:<onPairSetGlobal key>` for a paired wearable. The gates grant nothing themselves: the clue is what is inside |
| Logs and records (where; some carry) | log-filter, forensic-data-platform, claims-management-system, command-board (display only) | `global_variable_changed:<g>` on the global the minigame writes: a log filter's `completionActions` `set_global` (one completion grants every row's fact at once until E7), the forensic platform's `reviewedVar` (first open) or `confirmedVar`, a claims terminal's `stateWrites[<section>]` |
| Money trail (want, marked) | blockchain-explorer, `mixer_match` mode | `global_variable_changed:<stateWrites.onTraced>` → `grant_facts`; one trace grants every depositor until E10 |
| Recovery route | shredded-document, backup-recovery, a second witness | `global_variable_changed:<stateWrites.onComplete>` (shredded document); `global_variable_changed:backup_restore_initiated` with a `condition` on `backup_recovery_source` (backup recovery, fixed global names, one restore per game; declare `network_isolated: true`, §5.13) |
| Gate that signals only | inbox-triage, ncsc-brief, landing-page-builder, concern-form | `global_variable_changed:<prefix>pass` (inbox-triage writes only `<prefix>percent`, `reportRate`, `complete` and `pass` per round, `systems/triage-starter.js`: a **round gate, never a clue source**; there is no per-message write); `<reviewedVar>` (brief); `landing_<pageId>_built` (builder). **concern-form** runs as an `exercise-station` scene: `recordCompletion` in `systems/exercise-station-starter.js` writes `<prefix>done` and emits `concern_form_completed` `{ exerciseId, scene, prefix, result }`, with the picked `factIds` and `conclusionIds` nested in `result` (`concernRecord` in `concern-form-model.js`), so a `where` can tell only which station finished, not who was named: it can open a step, but cannot record a verdict until E3 (Phase 10b) |
| Favours | the errand's own minigame (fetch, open, copy, reassemble) | `#deduction_favour:<suspect>` reveals every clue on that suspect, after a real errand (§3.4) |
| Timers | an informant's message | A timer's `actions` (rare) |

**Launch routes.** The registry (`systems/minigame-registry.js` `BUILT_IN`) covers nine types: `case-file`,
`osint-workstation`, `triage-workstation`, `authenticator-device`, `kiosk`, `page-builder`,
`report-workstation`, `mail_terminal`, `exercise-station`. `#trigger_minigame` and `openMinigame` reach only
these; a log filter, forensic platform, coverage form, shredded document or any other scene opens from a
placed object only.

### 3.3 Pushing a witness

A witness conversation offers topics (where people were, what they want, what they carry) and, where
the cast is large, a group to ask about. Each answer grants one clue. **The first question is free; each
question after it costs influence** (15 is the default step; see §7.2). The character's `06` thresholds
do the work of the board game's bag: `wary` makes the ink give a vaguer answer that grants nothing (the
ink branches on the band flag), `refuses` ends the talk, `reports` tells the opposition someone is
asking, which triggers one tampering event (§3.6). A witness has at least three topics, so that pushing
past `wary` is a real choice. Recovering influence uses the usual `06` routes. No new meter.

### 3.4 Favours

A suspect with a favour asks the player for something once the clue named by the favour's `unlockFact` is
known: any clue about that suspect, chosen by the author (the ink gates the ask on that fact's
`se_intel_<id>` global). The favour is a **real errand**: fetching an item
from somewhere the player has to reach, gated on holding that item (`#give_item` back to the suspect, or
a check on the item in ink). Doing it runs `#deduction_favour:<suspect>`: every clue on that suspect is
granted at once. If the suspect is guilty, the runtime also runs the favour's `onBackfire` actions (the
door you opened was the one they needed). The ink plays out the story; the engine applies the cost, so
the author states the truth in one place only. A favour stays on offer after a verdict on its suspect
other than a KO (accused, reported, acted on, vouched for). A knocked-out suspect can't be talked to, so a
KO ends it. The brief or the handler gives one general warning ("Don't
do favours for anyone you haven't cleared."), so breaking the rule is the player's choice. The debrief
names every favour done for a guilty suspect.

### 3.5 Verifying before acting: the unique item

When a clue with `count: 1` turns up through a **non-verdict sighting** (a camera, a witness, an item
seen), the mission can offer a moral choice in the house style (confront the owner now, watch where they
go, have it seized later). This is authored ink with `set_global` and ordinary consequences. The choice is
offered only while the owner has no verdict (`deduction_verdict_<s> == ""`), and a confrontation from a
handler's call names the suspect (`#verdict:accuse:<suspect>`). Every option that deals with the owner is a
verdict (confront: `accuse`; have it seized: `act`); an option that defers says so ("she still needs
naming"). The engine adds nothing for it. §7.8 gives the pattern and fixture A proves it.

### 3.6 Tampering

At authored beats (a timer, a stop on a train, a witness's `reports` threshold) the opposition destroys
evidence. A `deduction_tamper` action names a list of clue facts and fades the first one the player does
not already hold: it writes `deduction_faded_<fact>` = true and the board shows that cell as "Evidence
destroyed". The faded route is closed by authored gating: the source that would have granted the fact
checks `!globalVars.deduction_faded_<fact>` (a trigger condition) or the ink checks the variable. Every
fadable fact must have a second route that is not gated (lint DL7), usually a recovery minigame (shredded
document, backup recovery) or a second witness. Recovering it grants the fact as usual and the cell
shows the clue again. A tamper never removes a held clue.

### 3.7 The board

The intel board gains a `deduction` mode (one `case-file` object with `minigameData.mode: "deduction"`).
It shows:

1. **The profile card**, visible from the start: each profile's label and text, each clue's count and how
   many are found, and the stakes line (§3.9).
2. **One card per suspect**: headshot, name, each slot with its cells (clue label, "marked", "Hidden" or
   "Evidence destroyed"), the player's mark, and the verdict once one is given.
3. **Marks**, the player's own notes: Undecided, `<guilty noun>`, `<clear noun>`. Marking someone guilty
   asks which profile; marking someone clear can record which held clues rule them out. Marks are notes,
   not verdicts, until something commits them. The debrief shows them back (§3.10).
4. **The nudge** (on by default, `nudge: false` turns it off): "You have enough to decide about Venn."
   once the held clues decide a suspect either way, with one more line saying how: "Check the counts."
   when a count decided it, else "Check what's on their card.". Never which way. The same line shows once as a toast
   at the grant that made the suspect decidable.
5. **The final call**, only on a board object with `allowSubmit: true` in a `when: "final"` case: "Make
   the call" commits every mark as a verdict after a confirm step with "Go back".

### 3.8 Verdicts

A verdict is a recorded act against one suspect: `guilty` or `clear`, with a kind. The first verdict on
a suspect stands; later ones are ignored. Every kind records `guilty` except `trust`, which records
`clear`; the final call records each suspect's mark, and the close records `clear` for anyone left without
a verdict.

| Kind | What the player does | Route |
|---|---|---|
| `accuse` | Confronts the suspect in conversation | `#verdict:accuse` in the suspect's ink, or `#verdict:accuse:<suspect>` from another conversation |
| `report` | Names names to SAFETYNET or a manager | `#verdict:report:<suspect>` in a phone or person chat |
| `ko` | Knocks the suspect out | `npc_ko`, whenever attacks are on (§5.11) |
| `act` | Uses the knowledge (locks them in, feeds them a fake, pulls a seal lever, isolates their machine) | `{ "type": "verdict", "kind": "act", ... }` from an object, trigger or timer, or `#verdict:act:<suspect>`. A **device** may record it with no conversation (§13.1 Q12), after a warned confirm: the object's `triggerOnInteract` is a `confirm_action` whose `onConfirm` holds the `verdict` (with the device's own effect), or the `verdict` sits in a minigame's completion actions (or a trigger on the minigame's completion event or global) when that minigame warns before it commits |
| `trust` | Vouches for or protects the suspect (a clear verdict) | `#verdict:trust` in the suspect's own story, `#verdict:trust:<suspect>` from another conversation, or `{ "type": "verdict", "value": "clear", ... }` |
| `final` | Commits every mark at a set point | the board's "Make the call" |

`verdicts.when` is `anytime` (verdicts land as they happen) or `final` (only the final route and
`report` commit; `accuse`, `act` and `trust` tags are ignored with a console warning, and the validator rejects
them, DL12). **A knockout always counts** (the user's rule that a KO acts like an accusation): under
`final` it is recorded as a `ko` verdict at once, locks that suspect's mark as guilty, and is judged with
everything else at the final call. A KO is final: the suspect is not brought round (user, 2026-10-22). The
first punch on a calm suspect shows a one-time warning: "Knocking out a suspect counts as accusing them."
In a strict case it adds "A wrong one loses the mission." A strict case must use `when: "final"` (DL9), so a
losing verdict never closes the case on its own.

A device verdict is an ordinary `act` verdict: it needs `when: "anytime"` and `act` in `allowed` (under
`final` every `verdict` action is an error, DL12), it is graded and runs its stakes like any other, and it
does not close the case.

**Closing the case.** The case closes only through a **warned** route, in line with the house ending
rule (`README_scenario_design.md` "The ending convention", rule 1 "Warn before the point of no return",
with a "Not yet" option):
`#verdict_close` on the line after a choice whose sibling is "Not yet" (lint DL12), the `verdict_close`
action inside a `confirm_action`, or the final call's confirm step. When every suspect has a verdict the
case does not close by itself: the runtime shows the authored `closeHint` (A's: "Every guest has a
verdict. Message HaX when you're ready for the sanctum.") and waits. An optional authored `closeRoute` says from the start
how the case closes; the board footer shows it until every suspect has a verdict, then `closeHint` replaces
it. A report or a final call can name any number of suspects;
nothing in the interface may imply how many are guilty (§3.1). On close, every suspect with no verdict is ruled
`clear` with kind `none` ("Not named"). A guilty suspect left without a verdict is a missed guilty.

**Outcomes.** Each verdict is graded against the truth: `right_guilty`, `wrong_guilty` (an innocent
accused), `missed_guilty` (a guilty suspect ruled clear, or never named) or `right_clear`. `reveal: "now"`
tells the player at once (a toast and the board); `reveal: "end"` holds it for the debrief.

### 3.9 Stakes and disclosure

Each outcome has a list of actions (§5.4): `onRightGuilty`, `onWrongGuilty`, `onMissedGuilty`,
`onRightClear`, plus optional per-suspect lists that run as well, `escalation` (lists that run once when
the number of wrong accusations reaches a set number), `solvedTask` (a task completed at close when every
outcome is right and skipped otherwise, so a wrong call costs its share of the score; host reports count
the skip too, since `Game#score_breakdown` now lists skipped tasks per game, DR-19) and `onClose` (at
close, always). They cover the four kinds of consequence the user asked for,
alone or combined:

| Consequence | Actions |
|---|---|
| Mission lost | `fail_mission`: the debrief, then the mission's normal credits with the loss in the title, the music and the closing card; the solved task is skipped. The mission still concludes (user, 2026-10-22); under the default `tasks` scoring the skipped solved task lowers the score, under `completion` or `partial_then_complete` it does not. Never a blocking card, never "MISSION COMPLETE" or a victory cue on a loss (DL9) |
| Harder fight | `reveal_hostiles` (pre-placed hidden NPCs turn visible and hostile), or a `set_global` that an encounter reads |
| Loss of a resource | `remove_item`, `lose_ally`, `set_global` on a route's gate (§5.6) |
| Story and debrief cost | `set_global` read by ink and by credits `condition`s |

Each action runs at the verdict when `reveal` is `now` and at close when `reveal` is `end`; an action can
override with `"at": "verdict"` or `"at": "close"`. The keys `at` and `cost` are legal only inside
`social.deduction` action lists, and the deduction lints key-check those lists themselves. Close-time
actions run from the debrief's Finish
(§5.5), so the debrief always comes first.

**Wrong calls must cost something the player can feel** where verdicts can land at any time. Under
`reveal: "end"`, a cost meant to bite during play (a `cost: true` global, an escalation step) needs
`"at": "verdict"`, or it runs only at Finish (DL9(i)). Otherwise
accusing everyone beats deducing. Each fixture that allows `anytime` verdicts gives every wrong accusation
a cost that changes play (a witness stops talking, a route closes, a fight starts) and escalates on a
second wrong call. Lint DL9 warns when an innocent's wrong-guilty outcome has no such effect.

**What a loss costs in score.** A wrong or missed call skips `solvedTask`. Whether that costs anything
depends on the mission's scoring mode (`mission.json` `"scoring"`, `app/models/break_escape/mission.rb`
`scoring_mode`; `game.rb` `calculate_task_score`):

- **`tasks`** (the default): the player loses that task's share. In fixture D, with two tasks in one
  aim, a lost run scores (1/2 × 70) + 30 = 65 %.
- **`completion`** (every awareness mission) and **`partial_then_complete`** (the lab games): a concluded
  game scores 100, and a deduction case always concludes, win or lose, so a lost case scores 100. The
  loss shows through the debrief, the credits and the story only.

The user accepted the skipped task as the whole score cost and no other scoring change (Q3, 2026-10-22).
So the stakes line and `briefText` claim a score cost only under `tasks` (§6.3, DL9), and under the other
modes a `costly` case needs a cost the player feels in play. Fixture B, the Incident Simulations
template, uses `completion`; A, C and D leave the default.

**Retry** is opt-in per mission (`stakes.retry: 1`; default 0, user 2026-10-22), only for `when: "final"`
cases with `final` allowed, and only when some outcome is `wrong_guilty` or `missed_guilty`. It is offered
before the debrief shows anything, as "Some of your calls were not right. Try again once, or see the
debrief.", naming no suspect and no outcome, and never when a wrong or missed
outcome rests on a verdict the retry cannot clear (a KO, a report).

**Disclosure.** `stakes.rigidity` is `strict` (any wrong call loses the mission), `costly` (a wrong call
changes what the player can do next) or `light` (a wrong call changes only the story and the debrief).
The validator derives the rigidity from the actions and rejects a mismatch (DL9). `costly` must rest on an
effect that changes play: a `set_global` counts only when a gate reads it (a trigger or timer condition, an
`eventMappings` condition, an ink choice condition, an aim `unlockCondition`), not when only credits or
the debrief read it. With `disclosure: "brief"` the brief carries `briefText` and the board shows it with
the standard rigidity line. With `disclosure: "hidden"` the scenario must give a `twistNote` for
reviewers; the board shows "The stakes are not known."

### 3.10 The debrief

Shown when the case closes, before any close-time stake or ending runs (and reopenable from the board
afterwards). One card per suspect:

- the truth in the mission's own nouns, worded as §6.3's truth line ("The evidence says: Cultist (matched
  the Keyholder profile)" or "The evidence says: Not a cultist (matched no profile)");
- the player's verdict and how it was given, or "Not named";
- the player's own mark and reasons ("Your note: Not a cultist, because of the ward charm");
- the outcome in words; any authored note for that suspect whose condition holds (`debrief.notes`, for a
  story beat the engine cannot see, such as a contact sent to wait and let go);
- the clues the player held;
- **why, on every card, right or wrong**: for a guilty suspect, the clause that matched ("Keyholder: yes,
  carries the brass Tesseract key"; for a threshold, "Devotee: yes, 3 marked clues (<labels>)", the §6.3
  forms); for a clear suspect, the clause each
  profile fails ("Courier: no, carries a ward charm"), naming the absence or presence clue for a negative
  clause; for an innocent left "Not named" while still undetermined at close, "This would have ruled them
  out: <label>, from <place>.";
- for a wrong or missed call, one of two lines. If the clues already held decided the suspect when the
  verdict was given (or, for a missed guilty never named, at close): "You already held what settled it:
  <labels>", naming the profile clause. Otherwise: "The clue that would have settled it: <label>, from
  <place>", using the smallest settling set and, for each clue, the place of its first route that was not
  destroyed (the route's authored `place`, §4.2);
- for any verdict given while the suspect was still undetermined (`decidedAtVerdict` false): on a wrong
  call, "You named them before the evidence decided it." for a guilty verdict, "You cleared them before
  the evidence decided it." for a clear one (a `trust` verdict, or a clear mark at the final call), with
  its settling line; on a right call, "Right call, made before the evidence settled it. <label>, from
  <place>, would have.", naming the smallest settling set on the clues held at the verdict. A lucky right
  call is still a right call, but it is not shown as a deduction;
- where a clue was decided by an exhausted count, the fixed count line of §6.3 ("<Label>: both were found
  elsewhere, so <name> could not have one."; "<Label>: the only one was found on someone else…" for a
  clue with count 1).

These lines name clues the player never held, so the browser must hold every cell fact from the start. It
does: the server withholds only facts awarded by an item's `revealsFacts`, a `flagRewards` `grant_fact` or
a feed post, and lint DL30 keeps cell facts off those routes.

Then any favour done for a guilty suspect, any evidence destroyed and recovered, the mission's closing
line, and a no-blame line chosen by case (§6.3). The summary counts right calls, separately the right calls
made before the evidence decided them, and separately the suspects the player cleared with a reason. No
blame wording: never "You failed to".

### 3.11 Player-facing vocabulary

Use: suspect, clue, evidence, profile, "what to look for", mark, marked, verdict, accuse, report, vouch, "make
the call", "evidence destroyed", "hidden", favour, debrief, "not named", and the mission's own nouns from
`verdictNoun` ("Cultist" / "Not a cultist", "Insider" / "Not an insider"; real Incident Simulations
missions use "Refer to HR" / "No further action", which name the proportionate next step rather than
labelling a colleague (user Q8, 2026-10-22)). A case may replace the word "marked" with its own
`markedLabel` ("cult sign"). Never "the <noun>": it implies one.

**Banned in anything the player sees** (lint DL15, case-insensitive, whole words): `token`, `tokens`,
`mystic`, `fez`, `fez council`, `quest card`, `quest cards`, `elder sign`, `fade to black`. Warnings,
not errors: `quest` (a common word), `arkham` (a board-game title word; real missions take place names
from the universe bible), and `herald`, `zealot`, `chosen` used as profile labels. Internal
ids, function names and file names use clue, profile, suspect, mark and verdict too; the review greps the
new player-facing strings for the banned words (§11.8).

### 3.12 Minigames in a case

Built from `minigames/CATALOGUE.md` (54 minigames, 34 with a working role, counted on 2026-11-03; ops-log
and the other ops-layer scenes added since are placed below). A minigame's
primary role is the one it does best; it can take another in a different case.

**Roles.** *Clue source* (where they were, what they want, what they carry; a *marked clue* is any of
these whose clue type carries the mark, so the minigame does nothing special, but some show a mark
naturally: a handle on a post, a sigil on a ring). *Evidence gate* (a lock, code or reader; it grants
nothing, the thing inside is the clue). *Tamper target* (something the opposition destroys, or whose
failure counts as destruction; needs an ungated second route, DL7). *Recovery route* (the ungated second
route that puts a faded fact back). *Verdict channel* (`accuse`, `report`, `act`, `trust`, `final`).
*Favour errand* (the real errand behind `#deduction_favour`). *Stakes carrier* (makes a cost visible: a
lamp, a countdown, a watcher). *Unique-item sighting* (a non-verdict sighting of a `count: 1` clue, §3.5).
*Case display* (shows held clues, destroyed evidence or stakes outside the board). *Debrief / close*.
*Approach gate* (pretext prep: assemble held facts before a conversation). *No fit*.

**Skins.** EH-C is Eldritch Hacker's cult layer (members' posts, forum, DMs, rituals, physical kit); EH-I
its Institute layer (the Tesseract Research Institute's staff mail, sign-ins, records); IS is Incident
Simulations. **No sector minigame (clinical, industrial, insurance, network segmentation) appears in an
Eldritch Hacker case** (user Q10): they stay in Incident Simulations and sector missions. Gaps E3 to E8, E10, E11 and E12
(nsm only) are Phase 10b (§10.4); E1 and E2 are Phase 10 (S24, S25); E9 and E13 to E17 are backlog.

| Role | Minigames (skin) |
|---|---|
| Case display, `final`, debrief | intel-board (EH, IS: the board itself); command-board (EH, IS: a timeline of held clues, P11); alarm-panel (EH, IS: lamps on `deduction_faded_*`) |
| Witness, `accuse` / `trust` / `report`, favour ask | person-chat (EH, IS); phone-chat (EH-C DMs in the `social` theme, EH-I, IS) |
| Clue source: read or seen | osint-browser (EH-C posts and forum, EH-I staff pages, IS press and profiles); mail-client (EH-I, IS; the sender header is a natural marked clue) |
| Clue source: physical | dusting (EH; IS rarely); container, notes, text-file, examine (EH, IS); ble-scanner (EH, IS); rfid as a clone (EH, IS) |
| Clue source: logs and records | ops-log `door_controller` (EH-I, IS, and EH-C for a lodge door; server-held rows, needs a `gameClock`, one anomaly flag only); log-filter (IS strong, EH-I; EH-C only once E8 gives it a ledger look, Q11); forensic-data-platform (EH, IS); claims-management-system (EH-I HR files, EH-C a membership roll, IS) |
| Clue source: money | blockchain-explorer `mixer_match` (EH, IS) |
| Evidence gate | biometric reader, rfid, lockpicking, pin, password, combination, cryptex (EH; IS for pin, password, rfid) |
| Tamper target | dusting (a smudge), password (three wrong tries), log-filter (`stateOverrides`), notes and examine (`textVariants`, `observationVariants` show the loss) |
| Recovery route | shredded-document (EH, IS: best); backup-recovery (EH, IS); forensic-data-platform (`showIf` on the recovered fact) |
| Verdict `report` | phone-chat (the handler's thread); concern-form (IS, EH-I HR; after E3); coverage-decision-form (IS; EH-I once E11 makes the header a key) |
| Verdict `act` (a device, Q12) | esd-pushbutton (EH-C a seal lever, IS isolate a host); network-segmentation-map (IS only, Q10; after E12) |
| Approach gate | pretext-prep (EH, IS); inbox-triage as a warm-up round (EH-I, IS); landing-page-builder (EH-C, a forged invitation) |
| Case display: what to look for | ncsc-brief (EH-C a field brief on the Cabal's tells, IS an advisory) |
| No fit or not worth wiring | episode-runner, password-guesser, privacy-panel, sort-drill, assistant-chat, engagement-report (outside the SE lab), authenticator (flavour only), bluetooth (emits nothing), dual-auth (unregistered), the sector minigames (sis-config-threshold, scada-historian, siem, drug-library-integrity, ehr-terminal, infusion-pump, ransomware-display, warranty-checklist, network-architecture), flag-station and vm-launcher (VM), the ops-layer access tools (code-device, authenticator-live, helpdesk-request, ops-cracker, capture-log, network-view, patch-panel, rogue-ap) |

**Case patterns.** Each is a reusable shape: what it uses, the slot it teaches, the Cyber Security lesson
the debrief or handler can make in one line, and the risk an author must design out (the rules are in
§7.11).

- **P1 Who posted it.** osint-browser (a post's metadata field is the clue), optionally a second site and
  phone-chat DMs. Slot: what they want, marked. Lesson: handles get reused across sites, which is how
  investigators link them, and a shared or stolen handle is why one match is not proof. Risk: a handle that
  maps one-to-one to a guilty suspect decides too much; make it one marked clue of several, or give it to
  an innocent too. Fixture A's lodge laptop (§9.2).
- **P2 The cult's DMs.** mail-client highlights (Institute), phone-chat `social` DMs with `#grant_fact` on a
  shown line (cult), inbox-triage as a warm-up gate. Slot: carry or want. Lesson: reading a message for
  its tells (sender authentication; grooming pressure). Risk: inbox-triage cannot grant per message; keep
  triage the gate and the reader the source.
- **P3 Badge trail.** rfid (clone in conversation, emulate at a reader), an ops-log door log (preferred) or
  log-filter with the suspects' rows, optionally a printed door log. Slot: where they were. Lesson: an
  access log records a card, not a person. Risks: a log's single flaggable anomaly (the log filter's, or
  ops-log's `anomaly.rowId`) points at one person, so it must be a non-suspect row; one completion grants
  every row, so a log carries no carry or want clue (E7 lets each log-filter lookup grant its own row;
  ops-log has no per-row grant). Fixtures A and C.
- **P4 Prints on the chalice.** dusting, a fallback witness topic, optionally a biometric reader. Slot: what
  they carry, or where they were. Lesson: biometrics are not secrets; a reader that accepts a lifted print
  shows why. Risk: an excellent lift logged as unidentified ends that surface for good, so every dusting
  clue needs the `identified: false` fallback or a second surface (DL28). Fixtures A and D.
- **P5 Shredded minutes.** `deduction_tamper` at a beat, the original's `textVariants` reading "burned",
  shredded-document as the ungated recovery. Slot: any. Lesson: data remanence; disposal is a control and
  recovery is part of incident response. Risk: low; keep two minutes or more between beats and 8 to 10
  strips. Fixture D.
- **P6 Restore the backup.** backup-recovery with one clean source, one compromised and an item-backed key
  slot. Slot: the faded fact's. Lesson: backups the attacker can reach are not backups. Risks: one restore
  per game, and a clean restore reinfects after 30 s unless the scenario declares `network_isolated: true`;
  a compromised pick costs a second tamper or a closed route, never the case. Fixture D.
- **P7 Follow the money.** blockchain-explorer `mixer_match`; `onTraced` grants the senders' facts. Slot:
  what they want, marked. Lesson: pseudonymous is not anonymous. Risk: one trace grants every depositor and
  can decide two or three suspects at once; include an innocent depositor, keep the trace to the want slot,
  or wait for E10.
- **P8 Report it properly.** phone-chat `#verdict:report`; concern-form (IS, after E3); a per-suspect
  coverage form (after E11). Slot: none, it is the verdict. Lesson: report through the right channel, with
  facts, proportionately ("Refer to HR"). Risks: one radio group "Who did it?" implies one guilty (§3.1);
  the coverage form reopens blank and re-runs its actions until E11, so its triggers stay `once`. The
  concern form's own feedback is the only place its conclusion lesson lands (Q13).
- **P9 Pull the plug.** esd-pushbutton (`authVar` gate, confirm, `completionActions` with a `verdict` of
  kind `act`); network-segmentation-map (IS). Slot: none, it is the verdict (Q12). Lesson: containment is a
  decision with costs and needs authority. Risks: irreversible, so it names one suspect and carries the
  stakes like any verdict; never arm it from `deduction_decidable_*` (DL29); author a `set_global` of
  `activatedVar` until E6, or the button can be pressed twice.
- **P10 Prep before you ask.** pretext-prep (blanks pick from held facts only), then the chat. Slot: what the
  witness holds. Lesson: pretexting runs on facts the caller already holds, so verify before sharing.
  Risk: the pretext call's suspicion meter and the witness's influence on one topic read as double
  jeopardy; use one meter per topic.
- **P11 Case timeline.** command-board `timeline` entries on `se_intel_<f>`, `statusRows` on
  `deduction_faded_<f>` and stakes globals; alarm-panel lamps for a small case. Slot: none; it reorders held
  clues by time. Lesson: building an incident timeline, and the gap between when something happened and
  when you learned it. Risks: the board stamps discovery time, so event time goes in the text; conditions
  read only held facts and public globals, never a grade (DL27). Fixture D's guard's log (§9.4).
- **P12 Three tries.** a password-locked laptop holding a text-file; `password_failed:<id>` with
  `where: { attemptsRemaining: 0 }` runs `deduction_tamper`; the second route is a witness who knows what
  the password means, or the post-it. Slot: the file's. Lesson: lockout exists to stop guessing; the route
  to a locked device is the people who hold the credential. Risk: it needs the second route (DL7), and the
  file sits in `contents`, never on the laptop's `triggerOnInteract` (DL25).

