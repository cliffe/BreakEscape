# Implementation plan: the deduction board

Status: ready to build from wave 0, after confirmation rounds C1 to C5 on 2026-12-02; nothing built. Still open with the user (§13.8): four
small items. How the plan was reviewed is recorded apart from it, in `deduction/PLAN_REVIEW_HISTORY.md`.

This file wins over `designs/12_deduction_board.md` where they differ. Until packet P10-X1 copies its
contract into `designs/00_data_contract.md`, this file is also the data contract for deduction. It is
meant to be read on its own: a builder needs this file, the shared SE build brief (`docs/agents/SE_BUILD_BRIEF.md`) and the
inputs each packet lists.

Paths are under `public/break_escape/js/` unless they start with `app/`, `scripts/`, `test/`,
`tools/`, `scenarios/`, `planning_notes/`, `docs/` or a dot. Line numbers were last checked on 2026-11-26
and are pointers only: find the function by name and re-read the code before editing, since other
agents are editing the same tree.

## 1. Purpose, scope and status

**What it adds.** A suspect-deduction layer for missions. A small cast of suspects; a public profile
(or several) that says what makes someone an ENTROPY agent, a cultist or an insider; evidence about each
suspect that the player uncovers through systems the game already has; and verdicts with stakes the
mission defines. The player reasons from stated criteria, not from a hunch, and the debrief shows them
which clue would have settled each call.

**The main loop.** The player knows from the start that every suspect has clues to uncover: the board
shows each suspect's hidden cells, so they can see how much is left to learn about whom. They get those
clues in whatever way the mission's systems allow: by getting into the suspect's phone, PC and social
media; by phishing them; by talking to other people about them and to the suspect themselves; and from
things in the game space (notes in a briefcase, a server log, a door log). Drawing someone away from their
desk, cloning a badge or sending a well-made lure are all routes to the same clue, so the loop is open to
creative play with the game's mechanics. Only true facts become clues (§3.2 "Truth only"): what a
character claims may be a lie, so it stays story, and the player always knows a clue on the board is real.
When the held clues decide a suspect against the public profiles, the player acts on it: a verdict, with
the stakes the brief stated.

**Kind of game.** An engine feature for the social-engineering strand. First users:

- **SAFETYNET: Eldritch Hacker** (find the cultists; browser-only social engineering, pulp cosmic horror,
  combat allowed): use cases A, C and D, and the first real mission (below).
- **The new SAFETYNET game** (find the ENTROPY agents; fixture B is a no-combat case,
  `"disableAttacks": true`): use case B.

Both narratives are provisional until the universe-bible pass, so every fixture here uses placeholder
names. The framing (a murder mystery, cultists, ENTROPY agents, or something in between) is the mission's,
not the engine's (§3.11).

Never Licence to Hack m01–m10. Standing rule: **fun and educational, not hard.** No runtime LLMs: all
text is authored data or ink (`designs/00_data_contract.md` §7 "No generated text"). UK English, plain
writing. Put the kind of game and its aim in every writer's and reviewer's prompt (AGENTS.md "Kinds of
game").

**In scope (engine stage, now).**

- `social.deduction` data and the `deduction` field on `social.intelFacts` entries.
- A pure evaluator and grader (`systems/social-deduction.js`) and a Ruby port
  (`lib/break_escape/deduction_eval.rb`) that both the server and the validator use, held in step by
  shared conformance fixtures.
- A scenario-level `triggers` block (event → actions), so lockpicking, PIN, dusting, RFID, container
  pickups, log filters and any global change can grant clues.
- New ink tags (`#grant_fact`, `#verdict`, `#verdict_close`, `#deduction_favour`) and new
  `applyActions` cases (`verdict`, `verdict_close`, `grant_facts`, `deduction_tamper`, `fail_mission`,
  `reveal_hostiles`, `lose_ally`), each with a row in `scripts/action_key_table.json` in the same commit as
  its `case`. The existing `remove_item` action is used as it is, with the key `item`; Phase 10 adds no
  `remove_item` case and changes nothing in the existing one.
- The deduction runtime (`systems/deduction-runtime.js`): verdicts from every delivery route including
  a knockout, sent to the server; tampering, the nudge, the board's marks and the debrief in the browser;
  client effects returned by the server; an offline queue and replay on load.
- A `deduction` mode on the intel board, with marks, the profile card, the stakes line, the final call
  and the debrief view.
- Validator lints (`scripts/validate_social/deduction.rb`, `scripts/validate_social/triggers.rb`),
  including DL30 (an error: a cell the server can neither earn nor check) and DL32 (no cell id, hidden
  foe or one-suspect outcome condition gives the answer away), and schema entries.
- **The server holds the solution** (user, 2026-12-02, approval AP-1). The server keeps the whole
  `social.deduction` block and every unearned cell, sends the browser a public view of the case with a
  derived skeleton (§4.1 "What the browser receives"), grades every verdict, keeps the case record in
  `player_state['deduction']`, and runs every consequential action itself (globals, tasks, the solved task,
  `mission_failed`). Six small routes (`deduction/fact`, `verdict`, `close`, `retry`, `favour`, `finish`,
  §5.14) and a concern, `app/models/break_escape/deduction_case.rb`. The board, the nudge and the debrief
  run in the browser on held clues and public counts; the server sends nothing that says who is guilty
  before the case discloses it: unearned cells, the closing line and the room data that ties an item,
  object or hook to a cell are withheld until earned (§4.1). Packets P10-S1 to P10-S3. Best effort: ink is
  served whole, NPC inventories and object texts ship under authoring rules (comparable items, text
  parity), and the cell-claim check is light (§13.8 "Best-effort limits"). The supporting design note is `deduction/SERVER_SOLUTION_DESIGN.md`; this plan states
  everything a builder needs.
- The opt-in contract of §4.10: two switches only (`social.deduction` and a non-empty top-level
  `triggers`), with invariants and tests T0 to T10 proving that a scenario without them behaves exactly as
  before.
- Four test fixtures (`scenarios/test_social_deduction_a` to `_d`, collection `testing`), one per use
  case, with bridge scripts and playtests, built in the order B, A, C, D.

**Out of scope.**

- Real missions. The first is an Eldritch Hacker lodge mission (sketch below); it is built after Phase 10b
  and its showcase scenarios (§10.4) and waits for the universe-bible pass (with P9-deferred in
  `IMPLEMENTATION_PLAN.md`). Use case B is the shape of a later case in the new SAFETYNET game.
- Profiles found as evidence mid-mission (a later option on the same data; reserved, rejected by the
  validator for now, see §4.2).
- Seeded randomisation of the case (design 12 "Randomisation"; open question 3 there, left open).
- Runtime re-locking of doors or objects, and runtime NPC spawning. Neither is needed by the four use
  cases (§5.6 and §5.7 explain the authored alternatives).
- Hiding witness ink from the browser (ink is served whole; §13.8), a strict trace of every cell claim on
  the server, and consequences that change the world before the player is told under `reveal: "end"`.
- A stat scaler keyed on a global (an encounter's stats from `deduction_wrong_calls`); authors pre-place
  variant foes instead (§3.9).
- A retry beyond the one opt-in "try the call again" of §5.5 (user, 2026-10-22: off by default).
- Bringing a knocked-out innocent round (user, 2026-10-22: a KO is final).
- Any score change beyond skipping the solved task (user, 2026-10-22). Under a mission's `completion` or
  `partial_then_complete` scoring mode that skip costs nothing (§3.9).
- Two opposition groups with their own nouns in one case (deferred until a mission needs it).
  Relational rules and changing display names wait with it, as do lying sources as a mechanic
  (unreliable witnesses, in the backlog); liars already grant nothing (§3.2).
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
| `grant_fact` action | Built (`00` S15); its ready toast title now comes from `readyToastTitle()` | the `grant_fact` case in `systems/apply-actions.js`; `readyToastTitle` in `systems/social-intel.js` |
| Intel board with modes from `minigameData.mode` | Built: `recon`, `defender`, `scope`, `plan` | `minigames/intel-board/intel-board-minigame.js:53`, `:139-145`; starter `startIntelBoardMinigame` in `systems/minigame-starters.js` (no `allowSubmit`, no `options.mode`/`view` yet) |
| Minigame launch registry (three routes: a placed object, `#trigger_minigame:<type>[\|k=v…]`, an eventMapping `openMinigame`) | Built since 2026-10-22 (`d3d8dd9c0`, `120a9e850`); `case-file` maps to `startIntelBoardMinigame`; `asObjectLike` wraps a bare `{ minigameData }`; the ink route resumes the chat on close | `systems/minigame-registry.js` (`startRegisteredMinigame`, `asObjectLike`); `systems/ink-minigame-launch.js`; `systems/mapping-minigame.js` |
| Engine-wide ending warning (`completeTask` on a concluding task, credits/closing-card music entries, `#ending_check`, eventMapping `endingCheck: true`; held endings persist in `__ending_held` and are restored on `game_loaded`; a validator warning) | Built since 2026-10-22 (`5f077e21d`, `965a3422f`, `fae6ec305`) | `systems/ending-check.js` (`confirmEnding`, `holdEnding`, `restoreHeldEnding`); `completeTask` in `systems/objectives-manager.js`; `main.js` (`game_loaded` → `endingCheck.restoreHeld`); `scripts/validate_scenario.rb` (`scenario_has_ending_check_mapping?`); `README_scenario_design.md` "The engine's ending warning" |
| Influence service, thresholds, `reports` | Built | `systems/social-influence.js:715-737` (`report`), `:575` (`_runEffect`) |
| Scenario timers running `applyActions` | Built, resume after reload | `ui/scenario-timer-dispatcher.js` (the calls to `applyActions`) |
| NPC `eventMappings` running `actions[]` | Built (E4): a mapping's `actions` run through `applyActions` (source `event_mapping`) after its own condition, once-only, cooldown and `delayMs`, so a mapping can grant a fact. Mappings stay NPC-scoped (§5.2) | `_handleEventMapping` in `systems/npc-manager.js` |
| Action key table | Built (E4): `scripts/action_key_table.json` lists the keys each action type reads; `test/js/action-key-table.test.mjs` fails when a `case` label in `apply-actions.js` has no row; `check_action_keys` in `scripts/validate_scenario.rb` walks every action list it knows and flags an unknown type or key (an error in an eventMapping's `actions`, a warning elsewhere) | `scripts/action_key_table.json`; `test/js/action-key-table.test.mjs` |
| Server withholds unearned facts | Built since 2026-11-24: `filtered_scenario_for_bootstrap` deletes from `social.intelFacts` every entry that an item's `revealsFacts`, a `flagRewards` `grant_fact` or a feed post awards, until the player earns it. Facts granted only by a `grant_fact` action or `#grant_fact` tag ship in the bootstrap. `award_source_fact_ids` walks `scenario_data.except('social')`; earned entries return on the answers that earn them and merge with `mergeEarnedFactEntries`. Cells extend this (§4.2, §5.14): every cell is withheld until earned | `withhold_unearned_facts!` in `app/models/break_escape/earned_facts.rb`; `withhold_feed_facts!`; the bootstrap filter in `app/models/break_escape/game.rb` |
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
| Server-written globals the client cannot overwrite; server-completed-only tasks; answer fields the client applies | Built for gate credits: `server_credit_global_names`, `server_owned_global_name?`, the read-only list in `merge_global_variables!`, `write_server_globals!` (`apply_credit_on_pass!`), `complete_task!(id, trusted: true)`; answers carry `serverGlobals`, `serverCompletedTasks`, `serverMissionConcluded` through `add_server_writes_to_answer!`, applied by `api-client.js` and `state-sync.js`. The deduction routes reuse all of it (§5.14) | `app/models/break_escape/game.rb` (those methods; `record_server_mission_concluded`, `unmet_conclude_requirements`, `skip_task!`, `npc_encountered?`, `player_reached_room?`); `api-client.js`; `state-sync.js` |
| Plain-Ruby model files shared with the validator | Built: `lib/break_escape/network_model.rb`, `capture_model.rb`, `credential_model.rb` (no ActiveSupport; the validator `require_relative`s them). The deduction port follows them | their file headers |
| Global condition evaluators (no imports) | Built: `evaluateGlobalCondition` (the lenient timer syntax) and `evaluateActionCondition` (a strict grammar, a malformed condition is false; every action may carry such a `condition`, which `applyActions` honours and the validator checks with `action_condition_problem`) | `utils/global-condition.js` |

**Phase 10 is a number, not a place in a queue.** Wave 0 starts now (user, 2026-12-02: the SE work has
landed, and the new mechanics let a case play out as an emergent loop). The engine stage runs as one side session on its own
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

- *Eldritch Hacker, the lodge* (the first real mission). An open evening at the R'lyeh Society, a
  learned society that is the public face of a Cult of Cthulhu (both names are placeholders until the
  universe-bible pass). Find the cultists among the members, under `costly` stakes: every wrong call
  hastens the end game (§3.9). The point is a flexible approach: the evidence sits on members' phones and
  PCs, in their bags and on the lodge's own systems, and the player chooses how to reach it. They draw
  people away from their PCs with the office-life needs and routines (a member leaves for the bar, the
  kitchen, a smoke) and the player levers that nudge them; they use the physical pen-testing kit
  (lockpicks, the RFID cloner, the BLE scanner, dusting with a biometric reader on the vestry door, P4);
  and they engineer people through social media (osint-browser on members' posts with a forum handle as a
  marked clue that is never proof alone, P1; `social` DMs and the Society's mail, P2; a forged invitation
  from landing-page-builder). Witnesses in person-chat, with pretext-prep before the gatekeeper (P10);
  containers and notes for the carry slot (a briefcase, a coat pocket); a midnight tamper with
  shredded-document recovery (P5); the seal lever as a warned `act` verdict that names its suspect (P9).
  A lodge door log uses ops-log (P3); no log filter in the cult layer until E8 gives it a ledger look
  (Q11), and no sector minigame (Q10). No case timeline unless the story has one (P11).

## 2. How this plan is run

Adapted from `IMPLEMENTATION_PLAN.md` "How this plan is run" and AGENTS.md.

- **Kind of game** in every prompt (§1). Fixture text is placeholder, in the SAFETYNET framing for B (an
  office night shift, ENTROPY agents) and the Eldritch Hacker framing for A, C and D (pulp horror, cultists). No real organisations, no board-game terms (§3.11).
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
- **Context budget and handovers** (AGENTS.md). Every packet brief carries this line: "At about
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
  handover).
- **Models** (AGENTS.md "Choosing a model"). Builds that need design judgement (P10-A, E, U1, U2, H2, C2a, C2b,
  F3, every K-x ink: the evaluator semantics, the runtime, the new `applyActions` cases, the board's views
  and debrief, the lints that derive sets or parse ink, fixture ink), the game and server builds (P10-B,
  the Ruby port and *room of a route* the server checks claims with; P10-S1 to S3, the server's case) and
  every first review run on the `opus55` agent type. Every review round whose delta touches what the
  server serves or withholds stays on Opus, never a Sonnet delta review. Well-specified builds (P10-C1,
  D, G, H1, I1, W, X1, X2, K-x data, T0-x
  write: the baseline and the other spikes, the schema and the triggers lints, the plain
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
  browser proof on Haiku through the real path; the delta-sync size check; the opt-in tests T0 to T10 that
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
- **The dev database is shared**. Every brief that starts a server or seeds carries this line:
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
- **Planning docs are committed first.** Before wave 0 the orchestrator commits this plan,
  `designs/12_deduction_board.md` and the `deduction/` folder on the branch by explicit path. Each later
  edit to them is committed by explicit path on the branch as it lands.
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
- **A stated number of guilty (optional).** A mission may say up front how many suspects are guilty
  (`guiltyCount`, §4.1). Then the brief states it, the board shows it on the profile card, and the
  evaluator counts with it (§4.3): once that many suspects are known guilty, everyone still open is clear;
  once only that many could still be guilty, they all are. Without `guiltyCount` the brief must not say or
  imply a number ("exactly one fits", "one of them is a sleeper"), because the evaluator would not reason
  from it and the player could decide things the board and the nudge cannot follow. Lint DL10 checks both
  ways: a stated number must agree with `guiltyCount`, and a number with no `guiltyCount` is a warning.
  The four fixtures leave it unset; the conformance cases of §11.1 cover it. With `reveal: "now"`, after k
  "Right call" toasts the player knows everyone else is clear while the board and the nudge, which reason
  from held clues only, do not, and an accusation spree can stop after k rights; so a case with
  `guiltyCount` prefers `reveal: "end"` or `when: "final"`, and DL9 gives an advisory on `guiltyCount` with
  `reveal: "now"` and `when: "anytime"`.
- **Truth.** The truth is the evaluator run with every clue known. Only the server computes it (with the
  Ruby port, §5.8); the browser never has it before the case discloses it (§3.8 "Disclosure", §4.10
  invariant 10). `solution` is authored for reviewers and checked by the validator; nothing at run time
  reads it, and it never ships.

### 3.2 Where clues come from

Every clue is a fact granted through `grantFact`, so it persists, reaches ink and shows on the board.
"Today" below means with Phase 10's triggers (S18), tags (S19) and actions (S20) in place and no change to
the minigame; a trigger `where` is plain equality on top-level payload keys (§5.2) and `condition` reads
globals only. §3.12 lists which minigame does which job; `minigames/CATALOGUE.md` has the evidence per
minigame. The routes, by the job they do in a case:

| Role | Minigames and objects | Engine route today |
|---|---|---|
| Witness (any slot) | person-chat, phone-chat (the `social` app theme for a cult's DMs) | `#grant_fact:<id>` in the witness's ink, with influence costs on repeat questions (§3.3). A witness talks about other people; a suspect's own word clears nobody (design 12 "Witnesses, not confessions"). A suspect may show what the player can see ("show me your kit"). A pretext call (pretext-prep, then the chat) grants through its own `pretext_ask` (`applyGrants`) |
| Held item (carry, want) | `#give_item` from an NPC's `itemsHeld`; a KO drop where combat is on; container, notes, text-file pickups | `item_picked_up:<type>` with `where: { itemId }` (give every evidence item an `id`); a trade, favour or request in ink (`#give_item`, `systems/npc-game-bridge.js`) works with no combat and is the route for a no-combat case (fixture B) |
| Read or seen (any slot, often marked) | osint-browser (a post's metadata field), mail-client (a reader highlight `grants: <fact>`) | The minigame calls `grantFact` itself (`selectBlock` in `osint-browser-minigame.js`; the highlight handler in `mail-client-minigame.js`). The route is `via: "osint"` or `"mail"`, which the validator cannot trace: set its `room` (§4.2, DL8) |
| Plain object (any slot) | examine objects, a camera monitor, a desk, a ticket | `triggerOnInteract: [{ "type": "grant_fact" }]` on an **unlocked, non-takeable object with no `contents` and no minigame**: `triggerOnInteract` runs and returns before the lock check, the container, a pickup and any minigame launch (`systems/interactions.js`, the `triggerOnInteract` branch near the top of `handleObjectInteraction`), so a grant on a locked object fires on the first click and the lock is never offered (DL25), and one on a container, a takeable item or a minigame object replaces the scene or the pickup (DL26). Locked evidence sits in `contents` |
| Physical kit (where, carry) | dusting, biometric reader, RFID, lockpicking, PIN, password, combination, cryptex, ble-scanner | Triggers on `fingerprint_identified:<owner>` (`where: { objectId }`, first object only) or `fingerprint_collected:<owner>` (`where: { objectId, identified: true }`, any later one; §7.7); `biometric_scan` (`where: { targetId, result: "accepted", owner }`); `card_cloned` / `card_emulated` (`where: { cardName }`, plus the trigger's `room`: `card_cloned` carries no card id and neither names the reader until E4; every `card_emulated` emit already carries `cardId` and `success`, `rfid-minigame.js`); `door_unlocked` / `item_unlocked`; `global_variable_changed:<onPairSetGlobal key>` for a paired wearable. The gates grant nothing themselves: the clue is what is inside |
| Logs and records (where; some carry) | log-filter, forensic-data-platform, claims-management-system, command-board (display only) | `global_variable_changed:<g>` on the global the minigame writes: a log filter's `completionActions` `set_global` (one completion grants every row's fact at once until E7), the forensic platform's `reviewedVar` (first open) or `confirmedVar`, a claims terminal's `stateWrites[<section>]` |
| Money trail (want, marked) | blockchain-explorer, `mixer_match` mode | `global_variable_changed:<stateWrites.onTraced>` → `grant_facts`; one trace grants every depositor until E10 |
| Recovery route | shredded-document, backup-recovery, a second witness | `global_variable_changed:<stateWrites.onComplete>` (shredded document); `global_variable_changed:backup_restore_initiated` with a `condition` on `backup_recovery_source` (backup recovery, fixed global names, one restore per game; declare `network_isolated: true`, §5.13) |
| Gate that signals only | inbox-triage, ncsc-brief, landing-page-builder, concern-form | `global_variable_changed:<prefix>pass` (inbox-triage writes only `<prefix>percent`, `reportRate`, `complete` and `pass` per round, `systems/triage-starter.js`: a **round gate, never a clue source**; there is no per-message write); `<reviewedVar>` (brief); `landing_<pageId>_built` (builder). **concern-form** runs as an `exercise-station` scene: `recordCompletion` in `systems/exercise-station-starter.js` writes `<prefix>done` and emits `concern_form_completed` `{ exerciseId, scene, prefix, result }`, with the picked `factIds` and `conclusionIds` nested in `result` (`concernRecord` in `concern-form-model.js`), so a `where` can tell only which station finished, not who was named: it can open a step, but cannot record a verdict until E3 (Phase 10b) |
| Favours | the errand's own minigame (fetch, open, copy, reassemble) | `#deduction_favour:<suspect>` reveals every clue on that suspect, after a real errand (§3.4) |
| Timers | an informant's message | A timer's `actions` (rare) |

**Clues come from what a lock hides.** A lock, a code or a reader is a gate; the clue is the thing
behind it. Grant a clue when the player takes or reads what was locked away (an `item_picked_up` trigger
on the document in the cabinet, the notes in the bag, a minigame's own reviewed global for the screen
behind the password), never on the unlock itself. Triggers on `door_unlocked`, `item_unlocked` or a
minigame's success event still work, but the docs do not teach them and the fixtures do not use them for
a clue: opening a door is not evidence, and a player who unlocks a cabinet and walks away has learned
nothing. The best route for such a pickup is the item's own `revealsFacts`: the server stamps the cell
as earned on the pickup and returns its entry, with no claim from the browser (§4.2). The fixtures follow
it (B's HR summary taken from the PIN cabinet; A's coats in the lockpicked
cloakroom; C's kit bag and drawer contents behind lockpicks and the travel log in a PIN safe).

**Truth only.** Only true facts are clues. Something a character says that may be a lie, in either
direction (a suspect's alibi, a rival's accusation, a witness who covers for a friend), is narrative and
grants nothing: the player learns to tell a clue (it lands on the board) from talk (it does not). A
witness grants a clue only through a line the author knows is true, and the fact's `text` states it as
the record does, not as the speaker claims (§4.2, "the fact `text` must read true"). Lint DL31 checks the
one case it can see (§8).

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

**Press a wary witness (optional pattern).** Once a witness is `wary`, the author may offer one pressing
choice ("I need to know now, Tomás.") beside the vague answer. It gets the clue now, but it forces the
witness's report at once (`#report:<reason>`): the witness tells the opposition someone is asking, and the
tampering event that follows destroys a piece of evidence and says who talked ("Tomás told someone you
were asking. A page is missing from Venn's file."). The player trades a clue now for a clue lost later,
and knows why. It uses existing mechanics only: the forced report tag `#report:<reason>` (which runs the
witness's `reports` threshold at once), a trigger on the report running `deduction_tamper` with its
`text` (§7.2, §7.6).

### 3.4 Favours

A suspect with a favour asks the player for something once the clue named by the favour's `unlockFact` is
known: any clue about that suspect, chosen by the author (the ink gates the ask on that fact's
`se_intel_<id>` global). The favour is a **real errand**: fetching an item
from somewhere the player has to reach, gated on holding that item (`#give_item` back to the suspect, or
a check on the item in ink). Doing it runs `#deduction_favour:<suspect>`: every clue on that suspect is
granted at once. The favour's optional `reward` actions then run, whatever the suspect's guilt, so a
player has a reason to take the risk: intel (a `grant_fact` of a fact that is not a cell), a route (a
`set_global` a gate reads, `unlock_door`, `unlock_object`) or a task. An item or influence as a reward is
given in the hand-over ink (`#give_item`, the usual `06` influence routes), since no deduction action list
may give an item (DL14). If the suspect is guilty, the runtime also runs the favour's `onBackfire` actions
(the door you opened was the one they needed). The server decides the backfire, because only the server
knows who is guilty (§5.14); reward and backfire are both server-run lists that never ship in the bootstrap: the server runs them and
returns only their client effects (a granted fact, an unlocked door, a revealed foe, a toast, §5.14).
The ink plays out the story; the engine applies the cost, so the author states the truth in one place only. A favour stays on offer after a verdict on its suspect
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
shows the clue again. A tamper never removes a held clue. A tamper that can run before the case
discloses names its cell's suspect in the toast, and its fact list ships in the timer or trigger, so the case's
pre-disclosure tamper lists together must never hold only guilty suspects' cells: the opposition also
destroys what would clear someone (fixture D's stop 2 fades the innocent Chen's ward charm, between Sato's
and de Vries's cells), and DL32(e) warns when every fact in them belongs to a guilty suspect.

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
4. **The nudge** (each mission chooses: `nudge` is required, `true` or `false`, with no engine default): "You have enough to decide about Venn."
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
`final` every `verdict` action is an error, DL12), and it is graded and runs its stakes like any other. On
its own it does not close the case. A case may make a device the only way to close (user, 2026-12-02)
when the device is warned and names its suspect: the same `confirm_action.onConfirm` holds the `verdict`
and then `verdict_close`, and the confirm text names the suspect and says this closes the case ("Seal the
vestry with Marsh inside? This ends the evening's investigation." / "Not yet"). DL12 then counts the
device as the close route.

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

**Outcomes.** Every verdict goes to the server, which records it and grades it against the truth:
`right_guilty`, `wrong_guilty` (an innocent accused), `missed_guilty` (a guilty suspect ruled clear, or
never named) or `right_clear`. `reveal: "now"` tells the player at once (a toast and the board);
`reveal: "end"` holds it for the debrief.

**Disclosure.** The case discloses its outcomes at one moment: each verdict's own outcome at the verdict
under `reveal: "now"`; every outcome when the case closes (or the player declines a retry) under
`reveal: "end"`. Until then the server keeps the outcome, and the browser holds nothing derived from it.
The one exception is an action the author times `"at": "verdict"` under `reveal: "end"`: its effect shows
at the verdict and so discloses that outcome by consequence (the author's choice; DL9 warns on each).

### 3.9 Stakes and disclosure

Each outcome has a list of actions (§5.4): `onRightGuilty`, `onWrongGuilty`, `onMissedGuilty`,
`onRightClear`, plus optional per-suspect lists that run as well, `escalation` (lists that run once when
the number of wrong accusations reaches a set number), `solvedTask` (a task completed at close when every
outcome is right and skipped otherwise, so a wrong call costs its share of the score; host reports count
the skip too, since `Game#score_breakdown` now lists skipped tasks per game) and `onClose` (at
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
modes a `costly` case needs a cost the player feels in play. Fixture B uses `completion`, so a
fixture covers that mode; A, C and D leave the default.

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

**Stakes that feed the end game.** A case's results must be readable by the rest of the mission, so a
wrong call can change what comes after the case, not only inside it. Eldritch Hacker is the first user: a
wrong call hastens and strengthens the end game (a summoning with different stats, an earlier or harder
final encounter, or the hostile half of the game opening). The server writes these globals (§4.4) at
disclosure; the browser can read them but not change them:

- `deduction_outcome_<s>` per suspect;
- `deduction_wrong_calls` (innocents accused), `deduction_missed` (guilty suspects missed) and
  `deduction_right` (right calls), counts written at each verdict under `reveal: "now"` and all at once at
  disclosure under `"end"`;
- `deduction_solved`, true at disclosure when every outcome is right (the solved task mirrors it);
- `deduction_closed`, so a gate can wait for the whole case.

**Nothing outcome-based before disclosure.** Under `reveal: "end"` no outcome, count or outcome-based
global is written before the case closes, so nothing in the world changes in a way that gives a call away.
A mission that wants a wrong call to bite before the close uses `reveal: "now"` or an `"at": "verdict"`
action (above). A consequence that grows in secret (the cult quietly stronger, unexplained) is not
supported.

Anything that reads globals can use them: an encounter's or timer's `condition`, an aim's
`unlockCondition`, an NPC `eventMappings` condition, an ink choice, a credits or closing-card `condition` (each
with outcome parity, below), and the action lists' own `set_global`s for mission-specific flags (`eh_endgame_hastened`, server-written
too, §4.4). The case does not need to know what the end game is: the author wires the end game to these
globals. Because the server writes them, a door gate (`playerMayPassIf`) or `concludeRequires.globals` on
one is checked by the server with no new gate code. "A summoning with other stats" needs no new engine
either: the author pre-places the variants as hidden foes (§5.7) and `onClose` reveals one with a
`condition` on `deduction_wrong_calls`. A gate reading them is a play-changing effect for DL9, so a case
whose only wrong-call cost is a hastened end game is `costly`.

**Outcome parity.** Everything that reads these globals in the browser's data ships in the bootstrap
(music and credits entries, closing cards, triggers, timers, `eventMappings`, objectives, objects'
`textVariants`) and ink is served whole, while only an innocent can be `wrong_guilty` or `right_clear`
and only a guilty suspect `right_guilty` or `missed_guilty`. So a condition that tests one suspect's
`deduction_outcome_<s>` against a value must exist for every suspect with that same value (the lines for
outcomes a suspect cannot have are dead and harmless); otherwise it reads a count, a truth-neutral pair
(`right_*` against the rest) or the verdict the player chose (`deduction_verdict_<s>`). The same holds for a
global that a per-suspect list (`stakes.suspects.<s>`) writes and anything shipped reads: that suspect's
lists write it on both outcomes of the verdict (`onRightGuilty` and `onWrongGuilty`, or `onRightClear`
and `onMissedGuilty`), so it records the player's act, not the truth (fixture A: an accused Venn stops
helping whether or not she is a cultist). Lines that need a bespoke sentence for one suspect's outcome are
not supported; the debrief's server-held `notes` carry those. DL32(c) and (d) check both rules.

**Text parity.** Parity covers what a condition tests; the words that ship need their own rule. A line
whose text ships before the cell is earned (music, credits and closing-card lines, a trigger's or timer's
`hint` and toast messages, an `eventMappings` bark, an object's name, observations and `textVariants`,
a room item's name) never states a clue of a cell the player may not hold yet together with the suspect
it belongs to: "You faced the keyholder down in the hall." not "You faced Okafor down in the hall, key and
all."; "Reader: last used 03:40 with a copied badge." not "with Novak's badge.". Such a line is written
neutrally, or its words move into what the server sends once earned (the cell's own entry, its
`timeline` text, §4.1 "Room and NPC data in a case", or the debrief's `notes`). `debrief.closingLine` is
server-held until disclosure (§4.1), so it may sum the case up. DL32(f) checks the names it can see; the
dialogue review checks the rest (§7.10).

**Comparable items.** NPC inventories ship with the room (§4.1). An item an NPC holds says that the NPC
holds it, so an inventory alone never decides a case: every suspect who could carry a clue of a slot
carries a comparable item (each guest a key, each passenger a phone), with a neutral `name` that does not
state the clue ("Key", not "Brass key"), and the item's `revealsFacts` (withheld until it is taken) earns
the cell whose text says which it is.

**Eldritch Hacker's default rigidity is `costly`**: every wrong call hastens the end game. An Eldritch
Hacker mission states it in `briefText` ("Every wrong call brings it closer.") and wires at least one
end-game gate to `deduction_wrong_calls` (fixture A: any wrong call puts a warden in the sanctum). Under
`reveal: "end"` the counts are written at close, so such a gate bites after the case; a cost that must
bite during play is an `"at": "verdict"` action or an `escalation` step (fixture C's keycard and pull-out). A mission may still choose `light` or `strict`, saying why
in a `_why` note.

### 3.10 The debrief

Shown when the case closes, before any close-time stake or ending runs (and reopenable from the board
afterwards). It is built in the browser from the reveal the server sends at disclosure (§5.14), so
nothing in it waits on the server. One card per suspect:

- the truth in the mission's own nouns, worded as §6.3's truth line ("The evidence says: Cultist (matched
  the Keyholder profile)" or "The evidence says: Not a cultist (matched no profile)");
- the player's verdict and how it was given, or "Not named";
- the player's own mark and reasons ("Your note: Not a cultist, because of the ward charm");
- the outcome in words; any authored note for that suspect whose condition holds (`debrief.notes`, for a
  story beat the engine cannot see, such as a contact sent to wait and let go);
- the clues the player held;
- **why, on every card, right or wrong**: for a guilty suspect, the clause that matched ("Keyholder: yes,
  carries the brass Society key"; for a threshold, "Devotee: yes, 3 marked clues (<labels>)", the §6.3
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

These lines name clues the player never held. The browser gets them only at disclosure: the server's
reveal carries every cell with its routes and places, the stored settling and deciding clues per suspect,
and the debrief notes (§5.14 "Close, retry and disclosure").

Then any favour done for a guilty suspect, any evidence destroyed and recovered, the mission's closing
line, and a no-blame line chosen by case (§6.3). The summary counts right calls, separately the right calls
made before the evidence decided them, and separately the suspects the player cleared with a reason. No
blame wording: never "You failed to".

### 3.11 Player-facing vocabulary

Use: suspect, clue, evidence, profile, "what to look for", mark, marked, verdict, accuse, report, vouch, "make
the call", "evidence destroyed", "hidden", favour, debrief, "not named", and the mission's own nouns from
`verdictNoun`. A case may replace the word "marked" with its own `markedLabel` ("cult sign"). Never "the
<noun>" unless `guiltyCount` is 1: it implies one.

**Framings.** The engine has no built-in tone. The framing is the mission's, carried by `verdictNoun`,
`markedLabel`, the authored lines (`tamperText`, `closeHint`, `closeRoute`, `debriefLine`s,
`debrief.closingLine`) and the optional `strings` overrides (§6.3). The engine's own Text column is neutral
so it reads right in any of them. The framings in view:

- *Murder mystery*: a classic whodunnit (a country house, a train). Nouns such as "Suspect" / "Cleared".
- *Eldritch Hacker*: find the cultists. "Cultist" / "Not a cultist"; marks are cult signs; pulp horror
  lines through `strings` (fixture A).
- *The new SAFETYNET game*: find the ENTROPY agents. "ENTROPY agent" / "Not an agent" (fixture B).
- Something in between (an Eldritch Hacker lodge with an ENTROPY contact), by choosing nouns and strings.

Where a case's nouns name a step rather than a label (user Q8: "Refer to HR" / "No further action"), they
name the proportionate next step rather than labelling a colleague.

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

**Skins.** EH-C is Eldritch Hacker's cult layer (members' posts, forum, DMs, rituals, physical kit); EH-S
its Society layer (the R'lyeh Society's staff mail, sign-ins, records; placeholder name); SN is the new
SAFETYNET game (offices, staff systems, ENTROPY agents). **No sector minigame (clinical, industrial, insurance, network segmentation) appears in an
Eldritch Hacker case** (user Q10): they stay in sector missions. Gaps E3 to E8, E10, E11 and E12
(nsm only) are Phase 10b (§10.4); E1 and E2 are Phase 10 (S24, S25); E9 and E13 to E17 are backlog.

| Role | Minigames (skin) |
|---|---|
| Case display, `final`, debrief | intel-board (EH, SN: the board itself); command-board (EH, SN: a timeline of held clues, P11); alarm-panel (EH, SN: lamps on `deduction_faded_*`) |
| Witness, `accuse` / `trust` / `report`, favour ask | person-chat (EH, SN); phone-chat (EH-C DMs in the `social` theme, EH-S, SN) |
| Clue source: read or seen | osint-browser (EH-C posts and forum, EH-S staff pages, SN press and profiles); mail-client (EH-S, SN; the sender header is a natural marked clue) |
| Clue source: physical | dusting (EH; SN rarely); container, notes, text-file, examine (EH, SN); ble-scanner (EH, SN); rfid as a clone (EH, SN) |
| Clue source: logs and records | ops-log `door_controller` (EH-S, SN, and EH-C for a lodge door; server-held rows, needs a `gameClock`, one anomaly flag only); log-filter (SN strong, EH-S; EH-C only once E8 gives it a ledger look, Q11); forensic-data-platform (EH, SN); claims-management-system (EH-S HR files, EH-C a membership roll, SN) |
| Clue source: money | blockchain-explorer `mixer_match` (EH, SN) |
| Evidence gate | biometric reader, rfid, lockpicking, pin, password, combination, cryptex (EH; SN for pin, password, rfid) |
| Tamper target | dusting (a smudge), log-filter (`stateOverrides`), notes and examine (`textVariants`, `observationVariants` show the loss) |
| Recovery route | shredded-document (EH, SN: best); backup-recovery (EH, SN); forensic-data-platform (`showIf` on the recovered fact) |
| Verdict `report` | phone-chat (the handler's thread); concern-form (SN, EH-S HR; after E3); coverage-decision-form (SN; EH-S once E11 makes the header a key) |
| Verdict `act` (a device, Q12) | esd-pushbutton (EH-C a seal lever, SN isolate a host); network-segmentation-map (SN only, Q10; after E12) |
| Approach gate | pretext-prep (EH, SN); inbox-triage as a warm-up round (EH-S, SN); landing-page-builder (EH-C, a forged invitation) |
| Case display: what to look for | ncsc-brief (EH-C a field brief on the Cabal's tells, SN an advisory) |
| No fit or not worth wiring | episode-runner, password-guesser, privacy-panel, sort-drill, assistant-chat, engagement-report (outside the SE lab), authenticator (flavour only), bluetooth (emits nothing), dual-auth (unregistered), the sector minigames (sis-config-threshold, scada-historian, siem, drug-library-integrity, ehr-terminal, infusion-pump, ransomware-display, warranty-checklist, network-architecture), flag-station and vm-launcher (VM), the ops-layer access tools (code-device, authenticator-live, helpdesk-request, ops-cracker, capture-log, network-view, patch-panel, rogue-ap) |

**Case patterns.** Each is a reusable shape: what it uses, the slot it teaches, the Cyber Security lesson
the debrief or handler can make in one line, and the risk an author must design out (the rules are in
§7.11).

- **P1 Who posted it.** osint-browser (a post's metadata field is the clue), optionally a second site and
  phone-chat DMs. Slot: what they want, marked. Lesson: handles get reused across sites, which is how
  investigators link them, and a shared or stolen handle is why one match is not proof. Rule: a handle is
  never proof on its own. Use it inside an `all` with a second sign (the `scribe` profile of §4.3), and give
  the same handle to at least one innocent in some cases (a borrowed account, a shared login), so a player
  learns that one match proves nothing. Fixture A's lodge laptop (§9.2) proves the osint route only (its post
  grants Delacroix's want, not a handle); a handle as a marked clue shared with an innocent is shown in the
  Phase 10b showcase scenarios (P10b-SC, §10.4).
- **P2 The cult's DMs.** mail-client highlights (Society), phone-chat `social` DMs with `#grant_fact` on a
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
  what they want, marked. Lesson: pseudonymous is not anonymous, the one money lesson the board can teach.
  Use it only once E10 (Phase 10b) lets each payment grant its own clue, so the player traces one wallet at
  a time; until then one trace grants every depositor and can decide two or three suspects at once. With
  E10, include an innocent depositor and keep the trace to the want slot. Best suited to the SAFETYNET
  game (ENTROPY's payments); not in the first Eldritch Hacker mission, which has routes enough.
- **P8 Report it properly.** phone-chat `#verdict:report`; concern-form (SN, after E3); a per-suspect
  coverage form (after E11). Slot: none, it is the verdict. Lesson: report through the right channel, with
  facts, proportionately ("Refer to HR"). Risks: one radio group "Who did it?" implies one guilty (§3.1);
  the coverage form reopens blank and re-runs its actions until E11, so its triggers stay `once`. The
  concern form's own feedback is the only place its conclusion lesson lands (Q13).
- **P9 Pull the plug.** esd-pushbutton (`authVar` gate, confirm, `completionActions` with a `verdict` of
  kind `act`); network-segmentation-map (SN). Slot: none, it is the verdict (Q12). Lesson: containment is a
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
  read only held facts and public globals, never a grade (DL27). Use it only where the story has a
  timeline of its own (a guard's log, a SOC lead keeping one); most cases need none. Fixture D's guard's
  log (§9.4).
- **P12 Three tries.** A password-locked laptop holding a text-file, and a suspect who can be accused.
  A wrong guess at a code, password or lock never burns evidence: a password strong enough is already
  proof against guessing, and the lockout itself (the laptop locks for a while, or until the owner is
  away) is the cost. A wrong accusation can: an innocent's `onWrongGuilty` (or an `escalation` step) runs
  `deduction_tamper` on facts that matter to the case, guilty and innocent suspects' alike (§3.6), because
  the real cultists now know who is asking. The routes to the laptop are the people who hold the credential (a witness who knows what the
  password means, the post-it, drawing the owner away). Slot: the file's. Lesson: lockout exists to stop
  guessing, so the way in is the people, not more guesses; and acting on a hunch warns the opposition.
  Risk: a fade after a wrong accusation needs the second, ungated route (DL7); the file sits in
  `contents`, never on the laptop's `triggerOnInteract` (DL25).

## 4. Data contract

### 4.1 `social.deduction`

One block per scenario. Keys starting with `_` are notes (as everywhere under `social`). The schema is
closed (`additionalProperties: false`), as the rest of `social` is (`scripts/scenario-schema.json`, the
`social` property). Packet P10-C1 adds the schema pieces:

- `social.deduction` is declared under the closed `social` block, and a root `triggers` array beside it.
- `deduction.clues`, `deduction.solution`, `deduction.stakes.suspects` and `deduction.favours` are maps keyed by
  authored ids, so they carry `x-id-map: true` (no `^_` pattern: a note key there would read as an id).
- `triggers[].where` is free data (`x-free-data: true`).
- Every other closed block gets `patternProperties: { "^_": {} }`, so `_` notes pass, as under the rest of `social`.
- `socialIntelFact` gains the optional `deduction` key (§4.2).
- `test/unit/scenario_schema_test.rb` must pass with all of it.

```jsonc
"deduction": {
  "title": "Night shift",                                    // board heading; required
  "skin": "safetynet",                                        // optional: "paper" (default, aged paper) or "safetynet" (dark spy-theme kit, text board)
  "verdictNoun": { "guilty": "ENTROPY agent", "clear": "Not an agent" },   // required, both non-empty
  //   the mission's own nouns: "Cultist" / "Not a cultist", or a next step such as "Refer to HR" (§3.11)
  "suspects": ["ded_b_okoro", "ded_b_lindqvist", "ded_b_haddad", "ded_b_morgan"],
  //   NPC ids from some room's `npcs` (the client registers NPCs only from rooms; a top-level
  //   `phoneNPCs` key is read by the validator alone, so a suspect there would not exist in the game).
  //   Each must also be a social.people entry with a `name`: the board, the notes (titled "Evidence: <name>" by
  //   `evidenceNoteTitle` in `systems/social-intel.js`; the fact's label when the subject has no name) and the
  //   debrief read it there.
  "slots": [
    { "id": "access",    "label": "Server room access", "perSuspect": "exactlyOne" }
  ],                                                         // perSuspect: "exactlyOne" | "oneOrMore"
  "clues": {
    "access_out_of_role": { "slot": "access", "label": "went in outside their role", "marked": false, "count": 2 }
    //  optional "countLine": authored replacement for the default count line (§6.3)
    //  optional "clause": the words the debrief's "Why" lines use for this clue (default: label, §5.1)
  },
  "profiles": [
    { "id": "insider", "label": "Insider", "text": "...", "rule": { "all": [ ... ] } }
    //  optional "parts": { "join": "any" | "all", "items": ["…"] }: the text split for display (§6.4)
  ],
  "guiltyCount": null,                                       // optional integer 0..suspects: how many are guilty,
                                                             //   stated in the brief; the evaluator counts with it (§4.3);
                                                             //   public (it ships in the browser's view)
  "solution": { "ded_b_okoro": "insider", "ded_b_lindqvist": null },
  //   guilty suspect -> the id of the FIRST profile (in list order) that matches; clear -> null
  //   a cross-check for the validator only: never shipped, never read at run time
  "brief": { "source": "scenario_brief" },                   // or { "source": "ink", "file": "ink/<x>.ink" }
  "verdicts": {
    "allowed": ["report"],                                   // subset of accuse, report, ko, act, trust, final
    "when": "final",                                         // "anytime" | "final"; REQUIRED, no default (DL1, deduction.rb:394-396)
    "reveal": "end",                                         // "now" | "end"
    "finalCall": { "requiresAll": false, "requireGlobal": null }   // board submit only (§6.6)
  },
  "closeHint": "Every contact has a verdict. Use the exit phone when you're ready to leave.",
  //   shown once when every suspect has a verdict and the case is still open (§3.8); required when
  //   `when` is "anytime"
  "closeRoute": "How this case closes: use the exit phone. Anyone you haven't named stays free.",
  //   optional: shown in the board footer from the start, replaced by closeHint once every suspect
  //   has a verdict (§3.8, §6.4)
  "stakes": {
    "rigidity": "light",                                     // "strict" | "costly" | "light" (DL9)
    "disclosure": "brief",                                   // "brief" | "hidden"
    "briefText": "Anyone you name will be looked into. Anyone you don't is cleared.",
    "twistNote": null,                                       // required when disclosure is "hidden"
    "onRightGuilty":  [],
    "onWrongGuilty":  [],
    "onMissedGuilty": [],
    "onRightClear":   [],
    "suspects": { },                                         // { "<id>": { "onWrongGuilty": [...] , ... } }, run IN ADDITION
    "escalation": [ ],                                       // [ { "wrongCount": 2, "actions": [...] } ], each runs once
    "solvedTask": "b_case_solved",                           // optional: completed at close when every outcome is right, else skipped
    "scoreLine": false,                                      // true adds the score-cost suffix to the stakes line; only
                                                             //   with solvedTask under mission.json scoring "tasks" (DL9)
    "onClose": [ { "type": "complete_task", "taskId": "b_case_closed" } ],
    "retry": 0                                               // 0 (default) or 1: one "Try again" panel on a loss,
                                                             //   only with when "final" and "final" allowed (§5.5, DL9)
  },
  "onEarn": { },
  //   { "<cell>": [ ... ] }: optional; set_global actions only, run by the server once when that cell is
  //   earned on any route (token "g:<cell>"), e.g. a neutral global a handler's call keys on (§7.8)
  "favours": { },
  //   unlockFact: any cell of that suspect, the clue that opens the ask (§3.4)
  //   { "<suspect>": { "unlockFact": "<fact>", "room": "<errand room>", "item": "<item id fetched>",
  //                    "reward": [ ... ], "onBackfire": [ ... ], "debriefLine": "..." } }
  //   reward: optional, runs once when the favour is done, guilty or not (§3.4); onBackfire: only if guilty;
  //   both are server-run lists (§4.1 "What the browser receives")
  "tamperText": "Someone has been at the evidence.",         // toast on a fade; optional; replaces the default,
                                                             //   which names the cell (§6.3)
  "nudge": true,                                             // required boolean, no default: each mission chooses (DL1)
  "strings": { },                                            // optional: the mission's own text for the eleven overridable
                                                             //   engine rows (§6.3 Mission override column); scanned by DL10, DL15
  "markedLabel": "marked",                                   // optional; the word beside the marked icon (fixture D: "cult sign")
  "earlyCollapse": { "maxGuilty": 0, "minOpen": 0.5 },       // optional; these are the defaults (DL8)
  "allowEarly": [],                                          // suspect ids exempt from DL8; needs "_why"
  "debrief": {
    "heading": "How the case stood",                         // optional; this is the default
    "closingLine": "...",                                    // optional, plain text; sent with the reveal (§4.1)
    "notes": [ { "suspect": "<id>", "condition": "globalVars.<g>", "text": "..." } ]   // optional; at most 12; plain text; condition: strict evaluateActionCondition
  }
}
```

Rules on the values:

- `suspects` 1 to 6, unique, each an NPC id in some room's `npcs`, and a `social.people` id with `name`.
- `slots` 1 to 4, unique ids. Clue ids match `^[a-z][a-z0-9_]*$`, `count` an integer ≥ 1, `marked`
  boolean (default false).
- A suspect holds at most one cell of any one clue (two copies of a clue are two suspects' cells).
- `profiles` 1 to 4, unique ids, `text` non-empty, `rule` as §4.3.
- `guiltyCount`, when present, an integer from 0 to the number of suspects, and the truth must have exactly
  that many guilty (DL5, an error). The brief must state it (DL10).
- `verdicts.allowed` non-empty. `final` in `allowed` requires `when: "final"`. Under `when: "final"` the
  allowed kinds are `final`, `report` and `ko` (`accuse`, `act` and `trust` land only under `anytime`; a final report is one call that names names and then
  closes the case, as in fixture B; a knockout always counts, §3.8). DL12 makes both rules errors. Under
  `when: "final"`, `reveal` must be `end` (nothing is graded before the close, DL9).
- Action lists hold `applyActions` descriptors (§5.4). Each may carry `"at": "verdict" | "close"` and, for
  `set_global`, `"cost": true` to claim it as a resource cost for DL9 (the global must then be read by a
  gate). `applyActions` ignores both keys. The keys keep these names: the runtime reads `at`, and the
  server strips underscore-prefixed keys as author notes, so `_at` would never reach the browser. They are
  legal only inside `social.deduction` action lists. The deduction lints key-check those lists themselves
  (the action key table's keys for the action's type, plus `at` and `cost`); the engine-wide
  `check_action_keys` and `ACTION_LIST_KEY_NAMES` are unchanged, and the deduction lists are not added to
  them. Every action may carry a `condition`, read with the strict `evaluateActionCondition`. No action in
  these lists is `give_item` (DL14, error): the server strips a `give_item`'s item from the bootstrap and
  accepts the grant only on its listed paths, and these lists are not on them. Items are given from ink or
  a `triggerOnInteract`.
- `favours.<s>.room` is the room of the errand, where the item the suspect asks for is (in the room or in a
  container there); DL8 places the favour route there. The errand room should not also hold that
  suspect's evidence, or the favour has no point (DL14 ⚠️).
- `debrief.notes`: each note is shown on that suspect's debrief card when its `condition` (the strict
  `evaluateActionCondition` of `utils/global-condition.js`: `globalVars.x`, `!`, `===`, `!==`, `>=`, `<=`,
  `>`, `<` against a literal, `&&`, `||`, no parentheses; globals only) is true at close; the text is fixed, authored and never
  voiced. The server evaluates the condition at disclosure, after it writes `deduction_outcome_<s>`
  (§5.14), and sends only the notes whose condition holds, so a note may key on an outcome
  (`globalVars.deduction_outcome_ded_b_lindqvist === 'wrong_guilty'`).

**What the browser receives.** The server never sends `social.deduction` as authored. One step in
`filtered_scenario_for_bootstrap` (nil-safe; it returns at once without `social.deduction`) replaces it
with a public view (P10-S1):

- **Kept as authored:** `title`, `verdictNoun`, `suspects`, `slots`, `clues` (with `count`, `marked`,
  `countLine`, `clause`), `profiles`, `guiltyCount`, `brief`, `verdicts`, `closeHint`, `closeRoute`,
  `tamperText`, `nudge`, `strings`, `markedLabel`, `earlyCollapse`, `debrief.heading`,
  `favours.<s>.unlockFact`, `favours.<s>.room`, `favours.<s>.item`, and from
  `stakes`: `rigidity`, `disclosure`, `briefText`, `scoreLine`, `retry`, `solvedTask` (an id the objective
  list shows anyway). `guiltyCount` and `strings` hold no guilt: the brief states the count, and the
  strings are fixed lines with placeholders.
- **Removed:** `solution`; every action list (`stakes.onRightGuilty`, `onWrongGuilty`, `onMissedGuilty`,
  `onRightClear`, `stakes.suspects`, `escalation`, `onClose`, `favours.<s>.reward`,
  `favours.<s>.onBackfire`, `onEarn`); `stakes.twistNote`; `favours.<s>.debriefLine`; `debrief.notes`;
  `debrief.closingLine` (a true-on-every-run summary of the case, which may name the answer); `allowEarly`.
  The shared lists and the reward hold no guilt, but one rule ("no action list ships") is simple to test,
  and the browser no longer needs any of them: the server runs them (below).
- **Added, derived:** `skeleton: { "<factId>": { "suspect": "<s>", "slot": "<y>" } }`, one entry per
  cell in fact order, with no clue, text, label or route. The skeleton tells the browser how many cells
  each suspect has in each slot, which the board draws as "Hidden" cards anyway.
- **Cells withheld until earned:** every `social.intelFacts` entry with a `deduction` field is deleted
  from the bootstrap's `intelFacts` unless the player has earned it (§4.2). An earned cell keeps its full
  entry, so a reload has its text.
- **The case and its effects:** `deductionCase` (the client view of the case record, §5.14), and
  `deductionEffects` (issued client effects not yet marked run, §5.14 "Reload").
- **After disclosure:** `deductionFinishEnds` (top level of the scenario JSON, §5.14 "Reload") and `deductionReveal` (every cell with its routes and places, the stored per-suspect
  results, the debrief notes that hold, the favours' `debriefLine`s, `twistNote`, `closingLine`). `solution` never ships,
  even then: the merged cells give the same answer.

**Room and NPC data in a case.** Rooms reach the browser through `filtered_room_data`
(`app/models/break_escape/game.rb:3004-3041`), which serves `GET /room/:id` (`games_controller.rb:620`),
the door answer (`serve_opened_room`, `games_controller.rb:3311`) and `POST /npc_workaround`
(`games_controller.rb:1326`); it strips `requires`, locked contents, networks and author notes, and keeps
NPC `itemsHeld`, objects' `triggerOnInteract`, `commandBoard` configs and `eventMappings`. Phone NPCs,
top-level `triggers` and timers ship in the bootstrap (`filtered_scenario_for_bootstrap`,
`game.rb:2640-2777`). In a case, one method of `deduction_case.rb`, `withhold_case_ties!(payload)`,
removes what ties an item, object or hook to a cell, and the server sends each part once it is earned or
acts on it itself. It is called in three places, and returns at once without `social.deduction`, so every
other scenario's payloads stay byte-identical (§4.10 invariant 6):

- at the end of `filtered_room_data`, after the cross-room KO injection and `objects_added`, so every room
  answer above is covered;
- inside `filter_container_contents` (`games_controller.rb:3723-3757`), on each item copy just after the
  recursive filter. That method builds every container answer there is, and these five calls are all of
  its callers: `GET /container`'s scenario branch (:702) and its two scoped branches (:680, :686), the
  object-unlock answer of `POST /unlock` (:1377, which returns a locked container's contents as it opens:
  the usual path for a lockpicked drawer or briefcase) and the sign-in desktop (:3652);
- in the bootstrap's public-view step, over the payload;
- inside `Game#client_inventory` (`game.rb:1938-1946`) and `Game#item_for_answer` (`game.rb:809-817`), on
  the copy just after `filter_inventory_for_client!`. These two are every inventory echo there is: the
  bootstrap's `playerInventory` (`games_controller.rb:509-510`, the reload-recovery echo, which reads
  `client_inventory`), the network routes' `{ inventory: client_inventory }` answers and their `added`
  items (`network_access.rb:228`, `:239-244`, used by plant, unplug, join and implant), and every answer
  item that goes through `item_for_answer`. The stored inventory is never changed;
- in the flag-reward `give_item` answer (`process_item_reward`, `games_controller.rb:4526`), on a copy of
  the item it returns, in a case only (that answer returns the station's raw item with its nested
  `contents`; the reward's own cell is earned at that moment, but a nested item's may not be; a scenario
  without a case keeps the raw item, unchanged).

It is never put inside `filter_requires_and_contents_recursive`, which `canonical_inventory_item`
(`games_controller.rb:3811-3829`) also runs on the inventory's stored copy, so the stored copy keeps its
`revealsFacts` and the stamp still reads them. What it removes:

- **An item's `revealsFacts`** ids that name a cell the player has not earned, on every item (room objects,
  contents, NPC `itemsHeld`, nested `itemsHeld`). Earning is unchanged: the inventory add stores the
  server's own copy of the item (`canonical_inventory_item`), the stamp reads that copy
  (`stamp_item_facts!`, `earned_facts.rb:100-114`), and the add's answer carries the earned entries as
  `facts` (`games_controller.rb:1514-1516`). The add's "already held" branch (`games_controller.rb:1466-1470`,
  a retried pickup whose first answer was lost) reads the ids from the client's hash today, which no longer
  carries them; in a case it reads them from the matching stored inventory copy, so the retry answers the
  `facts` and the browser grants the cell at once. The client merges them (`inventory.js:901`) and
  `grantRevealedFacts` (`inventory.js:1169`) grants the ids of that `facts` map as well as the item's own
  list (P10-U1's hunk; for a scenario without a case the two lists are the same ids, so nothing changes).
  A KO drop is picked up through the same add, so a dropped evidence item earns its cell as before.
- **A cell grant in a shipped action.** A `grant_fact` naming a cell, or a cell id in a `grant_facts`
  list, anywhere in what ships (every action list in a room answer, a container answer or the bootstrap,
  at any depth, a `confirm_action`'s `onConfirm` included) is rewritten to the route form:
  `{ "type": "grant_fact", "route": <n> }` (`grant_facts` keeps its `place` and any non-cell ids and gains
  `"route": <n>`). `<n>` numbers the cell grants of one source: walking the source's action list in
  document order (nested `onConfirm` lists in place), each `grant_fact` naming a cell and each
  `grant_facts` holding one takes the next number from 0. One plain-Ruby function,
  `DeductionRoutes.cell_grants(scenario, via, id)` (P10-B), returns that numbered list from the stored
  scenario, and the rewrite, the claim check and DL30 all call it, so the numbers cannot drift. The
  sources that can claim are the three with a row in §5.5's claim table: an object's `triggerOnInteract`
  (`via: "object"`, the object's id), a top-level `triggers` entry (`via: "trigger"`) and a timer
  (`via: "timer"`). Run with the runtime installed, the route form claims its own grant:
  `deduction/fact { via, id, n }` with no `fact`, and the server earns only the cells that grant `n` of
  that source names in its own copy, each passing the checks of §5.14 "Earning a cell", answering their
  entries. So a source holding two grants under different conditions earns each only when the browser
  ran that action, as the author gated it. A cell grant in any other action list (an `eventMappings`
  entry, which `npc-manager.js:2025` runs with `source: 'event_mapping'` and no NPC id; an object's
  `onInteract.actions`; a warning's `onProceed` or `onDecline`; an ESD's `completionActions`; a
  wearable's `onWear` or `onRemove`) is rewritten the same way, so no cell id ships, but its caller passes
  no claimable route, so `claimRoute` logs and posts nothing; DL30 makes such a grant an error. One
  shipped list is neither: a flag station's `flagRewards` (it ships on the object's client copy,
  `interactions.js:1654`, `flag-station-minigame.js:68-71`, in the shared action format). The server runs
  its stored copy when the flag is accepted, and the browser applies the answer's `rewards`
  (`api-client.js:133-140` and the station), never its own copy, which it reads only for the `set_global`
  launch marker (`flag-station-minigame.js:508`). So in what ships a `flagRewards` `grant_fact` naming a
  cell is removed, and a `grant_facts` there loses its cell ids (removed too if none are left); nothing
  ties the station, often a suspect's machine, to a cell before the flag. Ink's
  `#grant_fact:<cell>` tags are not rewritten (ink is served whole, §13.8).
- **A handler hook on a cell.** An `eventMappings` entry, top-level trigger or timer whose event or
  `condition` reads a cell's `se_intel_<cell>` global is dropped from what ships, and DL32(f) makes it an
  error. Such a hook is authored as `onEarn.<cell>`, a server-held list the server runs once when the cell
  is earned on any route (token `g:<cell>`), with its conditions read by `ActionCondition`; it writes a
  neutral global (fixture A's `a_key_sighted`) that the handler's mapping keys on (§7.8).
- **A case-display line on a cell.** A `commandBoard.timeline` entry for a cell is authored in the fact
  form `{ "id": "<id>", "fact": "<cell>" }`: its condition is `globalVars.se_intel_<cell>` and its text is
  the cell entry's `timeline` key (§4.2), read when the entry is drawn, so the words reach the browser
  with the cell. A text-form entry whose condition reads an unearned cell's `se_intel_<cell>` is dropped
  (DL27 makes it an error), and so is a `statusRows[].states[]` entry whose condition reads one (its
  `label` would ship before the cell; DL27 again). The fact form is P10-CB's change to `compileTimelineDefinition`
  (`command-board-timeline.js:255-266`; the board already draws a function `text`, line 286).

**Kept as today:** NPC inventories (an item's type, name and id), objects' names, observations and
`textVariants`, and ink. These are governed by authoring rules rather than withheld: comparable items and
text parity (§3.9), which DL32(f) checks where it can.

**Who runs each action.** Every deduction action list (the stakes lists, `stakes.suspects.*`,
`escalation[].actions`, `onClose`, `favours.*.reward`, `favours.*.onBackfire`, `onEarn.*`) is run by the
server, which splits each action by type:

| Action type | Run by | How |
|---|---|---|
| `set_global` | server | `write_server_globals!`; the global is server-owned (§4.4) |
| `complete_task` | server | `complete_task!(id, trusted: true)`; the task joins the server-completed-only set, so the browser's own POST for it is refused |
| the solved task (implicit) | server | `complete_task!(trusted: true)` when every outcome is right, else `skip_task!(trusted: true)` (the keyword passes the server-completed-only guard, §5.14) |
| `fail_mission` | server | writes `mission_failed` (the reason) as a server-owned global (§4.4) |
| `unlock_door`, `unlock_object` | server, then browser | `unlock_room!` / `unlock_object!`, then returned as an effect so the browser opens the sprites (source `deduction_server`, §5.14); a favour's route reward or a stake can open a door for real |
| `grant_fact`, `grant_facts` of a cell | server, then browser | the server earns the cell (no route check) and the effect carries its entry (§5.14 "Earning a cell") |
| everything else (`grant_fact` of a non-cell fact, `reveal_hostiles`, `remove_item`, `lose_ally`, `deduction_tamper`, toasts, sounds) | browser | returned as an effect `{ token, actions }`; the runtime runs it through `window.applyActions` and writes `ded_ran:<token>` |

A server-run action's `condition` is read by the server's port of `evaluateActionCondition`
(`lib/break_escape/action_condition.rb`, §5.8); a client effect's `condition` passes through and
`applyActions` reads it as today. `at` and `cost` keep their meaning. `give_item` stays banned (DL14).

### 4.2 The `deduction` field on an intel fact

Every cell is one `social.intelFacts` entry. `socialIntelFact` gains one optional key:

```jsonc
"b_okoro_access": {
  "text": "The badge log puts Ngozi Okoro in the server room at 02:10. Nothing on her rota needed it.",
  "label": "Okoro: server room, outside her role",
  "subject": "ded_b_okoro",
  "source": "badge_log_terminal",
  "deduction": {
    "suspect": "ded_b_okoro",
    "clue": "access_out_of_role",
    "routes": [ { "via": "trigger", "id": "t_b_badge_log", "place": "the badge log in the server room" } ]
  }
}
```

- `subject` must equal `deduction.suspect` (DL3), so the note is titled with the suspect's name.
- The fact `text` must read true whichever route grants it (one fact, several routes).
- `routes` lists every way the fact can be granted. `via` is one of `npc` (id = an NPC whose ink has
  `#grant_fact:<fact>`), `object` (id = an object whose `triggerOnInteract` grants it), `trigger` (id = a
  `triggers` entry), `timer` (id = a timer), `osint`, `mail` (trusted, not traced), `favour` (implicit:
  the validator adds it for every cell of a suspect with a favour, placed in the favour's `room`; never
  authored). A cell whose only route is its suspect's favour authors `"routes": []`. Optional `closedBy` names the global that gates this route: `deduction_faded_<fact>` for a
  fade (§3.6), or any other declared bool global, such as a `cost: true` stake that shuts a route after a
  wrong call (fixture A's `a_lodge_suspicious`, §5.6).
  Optional `room` overrides the room the validator infers for DL8.
- `place` on a route: the player-facing name of where it is ("the badge log in the server room"), printed
  by the debrief's "from <place>" (§3.10). The client cannot look object names up (the bootstrap scenario
  strips room contents until a room loads), so the text is authored. **Required** on every `object`,
  `trigger` and `timer` route (DL18), scanned by DL15. An `npc` route without one prints the NPC's
  `social.people` name, so a witness who holds clues must be a `social.people` entry (DL18); a `favour`
  route prints "<name>'s favour"; `osint` and `mail` routes print "your research" and "your mail".
- **Every cell is withheld until earned.** The server keeps cell entries out of the bootstrap until the
  player earns them, as it does for award facts (`earned_facts.rb`), and every grant of a cell goes
  through the server:
  - **Server-earned routes**, preferred for a pickup (§3.2): an item's `revealsFacts` (the pickup stamps
    it and the answer carries the entry), a `flagRewards` `grant_fact`, a feed post. These work as they do
    for any award fact; cells join the award set. A fade closes them: the award step skips a cell whose
    `deduction_faded_<fact>` is true (§5.14).
  - **Client-claimed routes**: `#grant_fact`, a `grant_fact` or `grant_facts` action, a trigger, a timer,
    `osint`, `mail`. `grantFact` sees that the id is a cell with no entry yet and asks the runtime to claim
    it from the server (`deduction/fact`, §5.14); the server checks the claim against the cell's `routes`
    and grants the entry, and `grantFact` then runs as usual. A shipped action's cell grant reaches the
    browser in the route form, with no cell id, and claims by its source and its grant number (§4.1
    "Room and NPC data in a case").
  - **The favour** grants through its own route (`deduction/favour`).
  DL30 (error) requires every cell to have a route the server can earn or check.
- A cell's id names its suspect and slot, never its clue (`b_lindqvist_device`, not
  `b_lindqvist_burner_phone`; `d_volkov_carry_1`, not `d_volkov_key`): ids reach the browser in the
  skeleton, in ink tags and in trigger lists. DL32(a) (warning; an error in the fixtures) checks it word by
  word.
- Optional `timeline` on a cell entry: the line a case display's fact-form timeline entry shows for it,
  with the event time in it ("21:10 L. de Vries's phone held a second SIM"); defaults to `text`. It ships
  only with the cell (§4.1 "Room and NPC data in a case").
- Reserved, not in the schema yet: `profilesFrom` (profiles found as evidence) and `profiles[].group`
  (two opposition groups with their own nouns).

### 4.3 The rule language and its three-valued semantics

```
Rule := { "has": <clueId> } | { "not": Rule } | { "all": [Rule, ...] } | { "any": [Rule, ...] }
      | { "markedAtLeast": <int ≥ 1> }
```

Exactly one key per node; `all` and `any` take one or more rules.

**"Always guilty" combinations.** A mission's rules often read "this sign, or this pair of signs, always
means a cultist". Each such rule is one profile (a suspect is guilty when any profile matches), so the
language covers them as they stand:

```jsonc
"profiles": [
  { "id": "sigil",  "label": "Sworn", "text": "Anyone whose ring carries the lodge sigil is sworn to it.",
    "rule": { "has": "sigil_ring" } },
  { "id": "scribe", "label": "Scribe", "text": "Anyone who posts as Black Lamp and keeps a copy of the Codex.",
    "rule": { "all": [ { "has": "handle_black_lamp" }, { "has": "codex_copy" } ] } },
  { "id": "marked", "label": "Marked", "text": "Anyone with the spiral tattoo who was at the quarry that night.",
    "rule": { "all": [ { "has": "spiral_tattoo" }, { "has": "at_quarry" } ] } }
]
```

A single sign that is always guilty is a one-clue profile (`sigil`). A sign that is only guilty with
another is an `all` (`scribe`, `marked`), and then the brief says so in words ("a handle alone proves
nothing"). Give a sign that needs a partner to at least one innocent as well (count 2 or more): a forum
handle in particular is sometimes shared or borrowed by an innocent, so one match is never proof (P1). A
one-clue profile on a clue an innocent also holds would make that innocent guilty, so DL5 catches it.

Values are `T`, `F` or `U` (unknown). For suspect `s` with held facts `H`:

- `cells(s, y)`: clue facts with suspect `s` in slot `y`. `revealed(s, y)` = those in `H`.
  `hidden(s, y)` = `|cells| − |revealed|`. `others(s, y)` = `Σ hidden(t, y)` over suspects `t ≠ s`.
- `seen(c)`: facts in `H` whose clue is `c` (any suspect). `remaining(c)` = `count(c) − seen(c)`.
- **`has c`**, with `y = slot(c)`:
  - `T` if a revealed cell of `s` holds `c`;
  - `T` if `remaining(c) > others(s, y)`: the unseen copies cannot all fit in other suspects' hidden
    cells of that slot, so one must be `s`'s (the pigeonhole step);
  - `F` if `hidden(s, y) = 0` or `remaining(c) = 0`;
  - `U` otherwise.
- **`markedAtLeast n`**: `k` = revealed cells of `s` whose clue is marked. For each slot `y`, let
  `M(y)` = `Σ remaining(c)` over marked clues `c` in `y`; `extra(y) = min(hidden(s, y), M(y))` and
  `forced(y) = min(hidden(s, y), max(0, M(y) − others(s, y)))`. `T` if `k + Σ forced(y) ≥ n`; `F` if
  `k + Σ extra(y) < n`; else `U`.
- **`not`**: `T↔F`, `U` stays `U`.
- **`all`**: `F` if any child is `F`; else `T` if every child is `T`; else `U`.
- **`any`**: `T` if any child is `T`; else `F` if every child is `F`; else `U`.
- **Suspect status**: `guilty` if any profile is `T`; `clear` if every profile is `F`; else `undetermined`.
- **Stated count** (only when `guiltyCount` = `k` is set), applied once after every suspect's status: let
  `G` be the number of suspects that are `guilty` and `O` the number `undetermined`. If `G = k`, every
  undetermined suspect is `clear`; if `G + O = k`, every undetermined suspect is `guilty`; otherwise nothing
  changes. A suspect decided this way has no matched profile (`matched: null`) and its profile values stay
  as they were (some `U`). The step is sound because the truth has exactly `k` guilty (DL5), and it is one
  pass: after it, either nobody is open or the count decides nobody.

This covers the inferences a player can make from the board: a revealed cell; a slot fully revealed; a
count used up; and too few hidden cells elsewhere for the copies still unseen. It is sound: it never gives
`T` or `F` when the full set of clues says otherwise. It is not complete: it does not chain one inference
into another (a forced clue in one cell narrowing another clue's places), and it reasons from a number of
guilty suspects only through the stated-count step, which is why a brief that has no `guiltyCount` must not
state one (§3.1). The validator and the nudge use
these same rules, so DL8's "still open" is judged by what the board lets a player work out. With every
fact held there are no hidden cells, so every rule is `T` or `F` and the truth is always defined. The
evaluator does not use the one-cell-per-clue rule of §4.1 (it would still be sound if a suspect held two
copies), so it can stay U where the rule alone would decide; the property test of §11.1 compares it with
an oracle that allows duplicates, as the prototype does.

Worked lines (fixture B, §4.9): Okoro with only her grievance revealed has `has access_out_of_role` = U
(her access cell hidden, two unseen, three other hidden access cells), so the insider rule is U. Haddad
with `no_grievance` revealed has `has grievance` = F (her only grievance cell is not it), so she is clear.
Once both `grievance` clues are seen on Okoro and Lindqvist, `remaining(grievance)` = 0 and Morgan is clear
with her own grievance cell still hidden (count elimination). Pigeonhole case for the conformance file:
two `archive_pass` clues, one seen on Chen, and Sato's is the only pass cell still hidden: `remaining = 1 >
others = 0`, so Sato `has archive_pass` = T.

### 4.4 Globals

| Global | Type, default | Written by | Read by |
|---|---|---|---|
| `se_intel_<fact>` | bool, false | `grantFact` (existing) | ink, board, evaluator |
| `ded_*:<id>` globals | scalars and small records, absent by default | runtime | runtime, board (not ink); listed in §4.5, not declared |
| `deduction_closed` | bool, false | **server** at disclosure | ink, tasks, credits, gates |
| `deduction_verdict_<suspect>` | string, `""` | **server** at the verdict: `"guilty"` or `"clear"` | ink (the suspect's own lines, the unique-item choice) |
| `deduction_outcome_<suspect>` | string, `""` | **server** at disclosure (the verdict under `reveal: "now"`, else close or a declined retry): `right_guilty`, `wrong_guilty`, `missed_guilty`, `right_clear` | ink (the handler's reaction), credits, `debrief.notes`; every shipped reader keeps outcome parity (§3.9, DL32(c)), and a reader that needs no name uses the counts |
| `deduction_wrong_calls` | int, 0 | **server** at disclosure; under `reveal: "now"` after each verdict | end-game gates and encounters (timer and `eventMappings` conditions, aim `unlockCondition`s, `playerMayPassIf`, `concludeRequires.globals`), ink, credits (§3.9) |
| `deduction_missed` | int, 0 | as `deduction_wrong_calls` | as `deduction_wrong_calls` |
| `deduction_right` | int, 0 | as `deduction_wrong_calls` | scoring in ink, credits |
| `deduction_solved` | bool, false | **server** at disclosure: true when every outcome is right (the solved task mirrors it) | gates, ink, credits |
| `deduction_favour_<suspect>` | bool, false | **server** when a favour is done | ink |
| `mission_failed` | string, `""` | `fail_mission` (the reason); a global, never an ink tag. From a deduction list the **server** writes it, and it is sticky: once the server has written it, a browser change is ignored. Outside a deduction list `fail_mission` writes it in the browser as before | credits and closing-card `condition`s, ink |
| every global a `set_global` in a deduction action list names | as declared | **server**, when that action runs | gates, `concludeRequires.globals`, timers' `cancelOnGlobal`, ink |
| `deduction_faded_<fact>` | bool, false | `deduction_tamper` (browser) | the gated route (trigger condition, ink) |
| `deduction_decidable_<suspect>` | bool, false | runtime (browser), with the nudge, only when `nudge` is on, from held clues only | ink (a fixed warning before a guess, §7.4) |
| `trig_fired:<triggerId>` | bool, absent until fired | the triggers module | the triggers module |

**Server-written globals.** The rows marked **server** are written only by the server and are read-only
to a browser sync: a memo `player_state['serverDeductionGlobals']`, derived at game creation like
`serverCreditGlobals`, is unioned into `server_owned_global_name?` and into the read-only list of
`merge_global_variables!`. They are not added to `SERVER_OWNED_GLOBAL_NAMES`, so the browser still sees
them: they arrive in `serverGlobals` on the answer that writes them, and ink, music entries and listeners
read them as ordinary globals. A door gate on one is server-checked (`gate_splits?` treats it as a
provable path), and `concludeRequires.globals` is checked from server state. No outcome-based global is
written before disclosure under `reveal: "end"` (§3.8).

Every row except the `ded_*` row and the `trig_fired` row must be declared in `globalVariables` and not
imported (DL13). The four outcome counts (`deduction_wrong_calls`, `deduction_missed`, `deduction_right`,
`deduction_solved`) are declared only when something reads them, so the fixtures declare none.
An undeclared name is not synced to ink (`isGlobalVariable`, `systems/npc-conversation-state.js`).
These public globals are what ink, gates and credits read. They are separate
from the runtime's private saved state in §4.5 (`ded_*:<id>`, `trig_fired:<id>`), which
ink never reads and which is not declared in `globalVariables`: the server accepts any global that is not
server-owned, and `writeGlobal` needs no declaration. DL13 covers the ink-facing rows only. Design 12's
`deduction_mark_<suspect>` globals are dropped: marks are board notes that ink never reads, so they live
in `ded_mark:<suspect>` only. (A mission that wants the handler to react to the player's working theory
can add opt-in mark globals later.) The `ded_` and `trig_fired:` prefixes are unused today (grep,
2026-11-26).

### 4.5 Saved state: one small global per thing

The case record lives on the server, in `player_state['deduction']` (§5.14 "The case record"): earned
cells, verdicts with their outcomes and stored debrief data, the wrong-call count, `closed`, `retry`,
`disclosed`, `finished`, favours done, the tokens of actions already run, and the client effects issued.
The server writes it; it is never accepted from a sync body and never sent whole. The browser gets the
client view `deductionCase` instead.

The runtime keeps its own private state as one small global per thing, so a change syncs as one key. Ids
only, no free text. These are separate from the public globals of §4.4, and they are **not declared in
`globalVariables`**: ink never reads them, and the server accepts any global that is not server-owned.

| Global | Value | Written when | Cleared when |
|---|---|---|---|
| `ded_hint` | scalars only: `hinted` (closeHint shown), `debriefSeen` | the hint shows; the debrief is first seen | never |
| `ded_pv:<suspect>` | a verdict waiting for the server: `{ value, kind }` | before each verdict request | the server answers it |
| `ded_pf:<fact>` | a cell claim waiting for the server: `{ via, id }` | before each claim request | the server answers it, granted or refused |
| `ded_pr:<via>:<id>:<n>` | a route claim (the route form of a shipped action, §4.1) waiting for the server: `{ via, id, n }`, as `ded_pf` keeps its claim; the key only names the entry, and the retry reads the claim from the value, never by splitting the key (an object, trigger or timer id may hold `:`) | written when the claim is enqueued, synchronously, before any await | the server answers it (any HTTP answer except a network failure, a 5xx or the format conflict, as `ded_pc`) |
| `ded_pc` | `true`, a close from ink or an action waiting for the server | written when the close is enqueued, synchronously, before any await (a queued close may wait behind unanswered `ded_pv`/`ded_pf`/`ded_pr` entries) | the server answers it (any HTTP answer except a network failure, a 5xx or the format conflict, so one bad claim cannot block every close) |
| `ded_mark:<suspect>` | the board mark: `{ mark: "guilty", profile }` or `{ mark: "clear", because: [fact ids] }` | the player marks a suspect | the player clears the mark |
| `ded_nudged:<suspect>` | `"pending"` while the nudge toast waits for a chat to close, then `true` once shown | the suspect becomes decidable (`"pending"` if a chat is open; `true` when the toast shows) | never |
| `ded_kow:<suspect>` | `true`, first-punch warning shown | the first punch on that suspect | never |
| `ded_seen:<fact>` | `true`, fact shown on the board when it last closed (`runtime.markSeen()`) | the board closes | never |
| `ded_faded:<fact>` | `true`, fact faded (the runtime's record; the public `deduction_faded_<fact>` is written with it) | `deduction_tamper` fades it | never |
| `ded_saved:<fact>` | `true`, fact of a tamper list already held when it ran (for the debrief) | `deduction_tamper` runs | never |
| `ded_ran:<token>` | `true`; client effects only: the token of an effect the server issued (`v:<suspect>`, `e:<n>:v`, `e:<n>:c`, `c:<suspect>`, `close`, `f:<suspect>`) | the runtime starts that effect | never (a retry's cleared tokens are the server's) |
| `trig_fired:<triggerId>` | `true` | the trigger fires (§5.2) | never |

**What the debrief needs from the verdict's moment is stored at that moment**, on the server, ids only,
because grants are flip-only and no earlier held set can be rebuilt: at each verdict (including the
close's kind `none` verdicts) the server stores `at` (game time), `decided` (whether the earned cells
already decided the suspect), `deciders` (`held_deciders`, when decided), `settling` (`settling_facts`,
when not; it reads unheld cells, so only the server can compute it) and `byCount` (`[{ clue, how }]`),
each computed by the Ruby port on the earned set of that moment. They reach the browser in the reveal. A
retry's cleared `final` verdicts drop them with the verdict.

A held nudge is not recomputed on load: `ded_nudged:<suspect>` is `"pending"` while its toast waits and
`true` once shown, and a game saved with a pending toast shows it after the load. Each write is
`writeGlobal(name, value, { openChat: false })` then `window.stateSync?.sync?.()`, as the board writes
`se_board_state` (`minigames/intel-board/intel-board-minigame.js`, the board state write).

**Sync deltas** (`docs/achitechture/SYNC_DELTAS_PLAN.md` §11). The case record is in the server-owned
class, like `earnedFacts`: only the deduction routes write it, and a sync body never carries it. The
runtime's private globals above stay client-owned per-key deltas; the server decides nothing from them.
Bound: the number of suspects (at most 6) and of declared cell facts, plus the escalation steps and the
lists' tasks, all fixed by authoring; nothing grows with play time. One sync sends one key of tens of
bytes (the largest value is a mark or a pending verdict), never the whole case. Writes are idempotent: the first verdict
stands and the booleans are safe to repeat. The delta size is asserted in the runtime unit test and
checked in the live proof (§10.1).

### 4.6 The scenario `triggers` block (top level; installs only with a non-empty array, §4.10)

```jsonc
"triggers": [
  { "id": "t_b_badge_log",
    "on": "global_variable_changed:b_badge_log_done",        // any event name; a trailing * matches a prefix
    "where": { "value": true },                              // optional: equality on payload fields
    "condition": "!globalVars.deduction_faded_d_sato_pass",  // optional: globals only, strict evaluateActionCondition
    "once": true,                                            // default true; fired state saved as the boolean trig_fired:<id>
    "actions": [ { "type": "grant_fact", "fact": "b_okoro_access" } ] }
]
```

Payload checks go in `where` (free data in the schema); `condition` reads globals only, with the strict
`evaluateActionCondition` of `utils/global-condition.js` (`globalVars.x`, `!`, `===`, `!==`, `>=`, `<=`,
`>`, `<` against a literal, `&&`, `||`, no parentheses). `actions` is an ordinary action list (§5.4):
`at` and `cost` are not used in it, and it holds no `give_item` (DL14). A door an NPC's
ink opens (`#unlock_door`) emits `door_unlocked_by_npc`, not `door_unlocked`, so a trigger on a door that
either the player or an NPC may open listens for both.

### 4.7 Case-file pointer

`scripts/minigame-data-schemas.json`, the `case-file` entry: `modes` (`[recon, defender, scope, plan]`)
gains `deduction`; `optional` gains `allowSubmit` (boolean). A `shredder` entry is added (§5.13), with a
second key `shredded_document` carrying the same fields, because the engine opens the minigame for either
name. A
`deduction` board in a scenario with no `social.deduction` is a lint error (DL20).

### 4.8 Additions to the SE contract and docs

Made by packets P10-X1 and P10-X2 (§10), not by this plan.

- **`00` §11 member list:** `"deduction": { ... } // 12, deduction/DEDUCTION_IMPLEMENTATION_PLAN.md §4`,
  a note that clue facts carry `deduction`, and the pointers-table row `case-file` `{ mode: "deduction",
  allowSubmit? }`.
- **`00` §12 rows S16 to S25** (one line each, pointing here): S16 `social.deduction` schema and the
  fact field; S17 evaluator, grader, Ruby port and conformance fixtures; S18 scenario `triggers`; S19 ink
  tags; S20 new `applyActions` cases; S21 deduction runtime; S22 board `deduction` mode and debrief; S23
  deduction lints DL1 to DL33 (defined in this plan's §8; they are lint ids, not design-12 work items);
  S24 the board through the launch routes (§5.12); S25 deduction authoring notes, DL25 and the `shredder`
  schema entry (§5.13); Phase 10b (outside the core, before the first real mission), the minigame packets
  E3 to E12 and the showcase scenarios (§10.4).
  The back-compat sentence at the end of `00` §12 gains: "see §4.10 of the deduction plan for
  what stays dormant without `social.deduction` or `triggers`".
- **`00` §13 settled values:** suspects 1–6 (fixtures 3–5); the evaluator rules of §4.3 (sound, with the
  pigeonhole step, not complete); no stated number of guilty in a brief; the first verdict on a suspect
  stands; a KO always counts; verdict kind `trust` (clear); no verdict at close means `clear` ("Not named"); the case closes only
  through a warned route; `nudge` stated by every case (no default); marks are notes; early-collapse defaults; the banned
  player-facing terms (§3.11).
- **`00` §14 additions table:** `triggers` (engine-wide, opt-in), `mission_failed`, the `#grant_fact`
  tag, `lose_ally` (usable without `social`); `reveal_hostiles` (for a foe placed `initiallyHidden` with
  `hostile.startHostile`, DL14).
- **`README_ink_best_practices.md`:** a section on `#grant_fact`, `#verdict:<kind>[:<s>]` (incl.
  `trust`), `#verdict_close` and `#deduction_favour`.
- **SE `README.md`:** a Documents row for design 12 and this plan; Engine-work rows S16–S25.
- **`IMPLEMENTATION_PLAN.md`:** a §1 phase-table row for Phase 10 (alongside, §1 of this plan), §2.3
  back-compat rows 9–13 (§11.7 here), and a §4 pointer to §10 here.
- **`designs/12_deduction_board.md`:** the pointer at its top is already in place; P10-X1 adds "lint ids
  DL1–DL33 are defined in the implementation plan's §8".
- **`README_scenario_design.md`:** a "Deduction cases" section (§7 condensed, the lints, the fixtures as
  examples, the word "cell" defined, and the advice to split at least one slot across per-person sources
  so negative evidence has to be sought out).

### 4.9 A complete small case

Fixture B's `social` block in full (rooms, NPC records, ink and triggers are in §9.1). Checked by hand
against every lint in §8: see the note after the block.

```jsonc
// every object, trigger and timer route below also carries "place" (listed after the block); DL18 fails without it
"social": {
  "people": [
    { "id": "ded_b_okoro",     "name": "Ngozi Okoro",    "role": "Night operator" },
    { "id": "ded_b_lindqvist", "name": "Erik Lindqvist", "role": "Facilities engineer" },
    { "id": "ded_b_haddad",    "name": "Samira Haddad",  "role": "Service desk analyst" },
    { "id": "ded_b_morgan",    "name": "Gwen Morgan",    "role": "Shift supervisor" },
    { "id": "ded_b_tomas",     "name": "Tomás Rivera",   "role": "Cleaner, night shift" },
    { "id": "ded_b_security_manager", "name": "Priya Nair", "role": "Security manager" }
  ],
  "characters": {
    "ded_b_tomas": {
      "influence": { "global": "ded_b_tomas_influence", "min": -100, "max": 100, "start": 0 },
      "thresholds": [
        { "id": "wary",    "at": -20, "effects": [ { "type": "setGlobal", "global": "ded_b_tomas_wary", "value": true, "clearOnRearm": true } ] },
        { "id": "refuses", "at": -40, "effects": [ { "type": "endConversation" } ] },
        { "id": "reports", "at": -60, "effects": [ { "type": "setGlobal", "global": "ded_b_tomas_reported", "value": true } ] }
      ],
      "channels": { "person": "ded_b_tomas" },
      "syncedVars": ["ded_b_tomas_wary", "ded_b_tomas_reported", "ded_b_tomas_questions", "ded_b_tomas_kind_given"]
      //   every id-prefixed declared global his story declares as a VAR (the characters lint warns otherwise)
    }
  },
  "intelFacts": {
    "b_okoro_access":       { "text": "The badge log puts Ngozi Okoro in the server room at 02:10. Nothing on her rota needed it.", "label": "Okoro: server room, outside her role", "subject": "ded_b_okoro", "source": "badge_log_terminal",
                              "deduction": { "suspect": "ded_b_okoro", "clue": "access_out_of_role", "routes": [ { "via": "trigger", "id": "t_b_badge_log" } ] } },
    "b_lindqvist_access":   { "text": "The badge log puts Erik Lindqvist in the server room at 23:40, though cooling checks are a day job.", "label": "Lindqvist: server room, outside his role", "subject": "ded_b_lindqvist", "source": "badge_log_terminal",
                              "deduction": { "suspect": "ded_b_lindqvist", "clue": "access_out_of_role", "routes": [ { "via": "trigger", "id": "t_b_badge_log" } ] } },
    "b_haddad_access":      { "text": "Samira Haddad badged into the server room once, for a ticket she logged.", "label": "Haddad: server room, for her own ticket", "subject": "ded_b_haddad", "source": "badge_log_terminal",
                              "deduction": { "suspect": "ded_b_haddad", "clue": "access_in_role", "routes": [ { "via": "trigger", "id": "t_b_badge_log" } ] } },
    "b_morgan_access":      { "text": "Gwen Morgan's server room visits match her supervisor checks.", "label": "Morgan: server room, her own checks", "subject": "ded_b_morgan", "source": "badge_log_terminal",
                              "deduction": { "suspect": "ded_b_morgan", "clue": "access_in_role", "routes": [ { "via": "trigger", "id": "t_b_badge_log" } ] } },
    "b_okoro_device":       { "text": "A phone of Okoro's has been on the staff network during her shifts.", "label": "Okoro: personal phone on the staff network", "subject": "ded_b_okoro", "source": "b_device_list",
                              "deduction": { "suspect": "ded_b_okoro", "clue": "personal_device", "routes": [ { "via": "trigger", "id": "t_b_device_list" }, { "via": "npc", "id": "ded_b_tomas" } ] } },
    "b_lindqvist_device":   { "text": "No device of Lindqvist's appears on the staff network.", "label": "Lindqvist: no personal device", "subject": "ded_b_lindqvist", "source": "b_device_list",
                              "deduction": { "suspect": "ded_b_lindqvist", "clue": "no_personal_device", "routes": [ { "via": "trigger", "id": "t_b_device_list" } ] } },
    "b_haddad_device":      { "text": "Haddad's own laptop took a lease on the staff network.", "label": "Haddad: personal laptop on the staff network", "subject": "ded_b_haddad", "source": "b_device_list",
                              "deduction": { "suspect": "ded_b_haddad", "clue": "personal_device", "routes": [ { "via": "trigger", "id": "t_b_device_list" } ] } },
    "b_morgan_device":      { "text": "No device of Morgan's appears on the staff network.", "label": "Morgan: no personal device", "subject": "ded_b_morgan", "source": "b_device_list",
                              "deduction": { "suspect": "ded_b_morgan", "clue": "no_personal_device", "routes": [ { "via": "trigger", "id": "t_b_device_list" } ] } },
    "b_okoro_grievance":    { "text": "Okoro lost a shift-pattern appeal three weeks ago.", "label": "Okoro: lost an appeal this month", "subject": "ded_b_okoro", "source": "hr_cabinet",
                              "deduction": { "suspect": "ded_b_okoro", "clue": "grievance", "routes": [ { "via": "npc", "id": "ded_b_tomas" }, { "via": "trigger", "id": "t_b_hr_summary" } ] } },
    "b_lindqvist_grievance":{ "text": "Lindqvist filed a complaint about overtime pay last week.", "label": "Lindqvist: overtime complaint", "subject": "ded_b_lindqvist", "source": "hr_cabinet",
                              "deduction": { "suspect": "ded_b_lindqvist", "clue": "grievance", "routes": [ { "via": "npc", "id": "ded_b_tomas" }, { "via": "trigger", "id": "t_b_hr_summary" }, { "via": "trigger", "id": "t_b_complaint_copy" } ] } },
    "b_haddad_grievance":   { "text": "HR has nothing on file for Haddad.", "label": "Haddad: no grievance", "subject": "ded_b_haddad", "source": "hr_cabinet",
                              "deduction": { "suspect": "ded_b_haddad", "clue": "no_grievance", "routes": [ { "via": "trigger", "id": "t_b_hr_summary" } ] } },
    "b_morgan_grievance":   { "text": "HR has nothing on file for Morgan.", "label": "Morgan: no grievance", "subject": "ded_b_morgan", "source": "hr_cabinet",
                              "deduction": { "suspect": "ded_b_morgan", "clue": "no_grievance", "routes": [ { "via": "trigger", "id": "t_b_hr_summary" } ] } }
  },
  "deduction": {
    "title": "Night shift",
    "verdictNoun": { "guilty": "ENTROPY agent", "clear": "Not an agent" },
    "suspects": ["ded_b_okoro", "ded_b_lindqvist", "ded_b_haddad", "ded_b_morgan"],
    "slots": [
      { "id": "access",    "label": "Server room access",     "perSuspect": "exactlyOne" },
      { "id": "device",    "label": "Devices on the network", "perSuspect": "exactlyOne" },
      { "id": "grievance", "label": "Recent grievance",       "perSuspect": "exactlyOne" }
    ],
    "clues": {
      "access_out_of_role": { "slot": "access",    "label": "went in outside their role", "count": 2,
                              "clause": "went into the server room outside their role" },
      "access_in_role":     { "slot": "access",    "label": "went in for their own work", "count": 2 },
      "personal_device":    { "slot": "device",    "label": "personal device",            "count": 2 },
      "no_personal_device": { "slot": "device",    "label": "no personal device",         "count": 2 },
      "grievance":          { "slot": "grievance", "label": "grievance this month",       "count": 2,
                              "clause": "raised a grievance in the last month" },
      "no_grievance":       { "slot": "grievance", "label": "no grievance",               "count": 2 }
    },
    "profiles": [
      { "id": "insider", "label": "Insider",
        "text": "Went into the server room outside their role, had a personal device on the staff network, and raised a grievance in the last month.",
        "rule": { "all": [ { "has": "access_out_of_role" }, { "has": "personal_device" }, { "has": "grievance" } ] } }
    ],
    "solution": { "ded_b_okoro": "insider", "ded_b_lindqvist": null, "ded_b_haddad": null, "ded_b_morgan": null },
    "brief": { "source": "scenario_brief" },
    "verdicts": { "allowed": ["report"], "when": "final", "reveal": "end" },
    "stakes": {
      "rigidity": "light",
      "disclosure": "brief",
      "briefText": "Anyone you name will be looked into. Anyone you don't is cleared.",
      "onRightGuilty":  [ { "type": "set_global", "key": "b_insider_named", "value": true } ],
      "onWrongGuilty":  [ { "type": "set_global", "key": "b_wrong_name", "value": true } ],
      "onMissedGuilty": [],
      "onRightClear":   [],
      "solvedTask": "b_case_solved",
      "onClose":        [ { "type": "complete_task", "taskId": "b_case_closed" } ]
    },
    "nudge": true,
    "debrief": {
      "closingLine": "The access log, the network and the HR file each cleared someone. Okoro fitted all three.",
      "notes": [ { "suspect": "ded_b_lindqvist",
                   "condition": "globalVars.deduction_outcome_ded_b_lindqvist === 'wrong_guilty'",
                   "text": "The grievance alone does not make the profile. Raising it was their right." } ]
    }
  }
}
```

The scenario brief (`scenario_brief`) contains the profile text and `briefText` verbatim and does not say
how many are guilty. Declared globals: every `se_intel_b_*` (false),
`deduction_closed` (false), `deduction_verdict_*` and `deduction_outcome_*` for the four suspects (`""`),
`b_badge_log_done`, `b_device_list_reviewed` and `b_device_list_marked` (false; the device list terminal's `reviewedVar` and `confirmedVar`), `b_heard_alarm` (false; Tomás's alarm topic sets it and Lindqvist's ink reads it, so
it must be declared to sync between the two stories, `isGlobalVariable`), `b_insider_named`, `b_wrong_name`,
`ded_b_tomas_influence` (0), `ded_b_tomas_latched`
and the other `06` character globals the existing lints require, `ded_b_tomas_wary`,
`ded_b_tomas_reported` (false), `ded_b_tomas_questions` (0) and `ded_b_tomas_kind_given` (false) (§7.2's
sample), `deduction_decidable_*` for the four suspects (false; the nudge is on, §4.4, DL13), `b_briefed`
(false; Nair's first call is a `timedConversation`, §7.8). The runtime's own state globals (§4.5:
`ded_*:<id>`, `trig_fired:<id>`) are not declared. No tamper and
no favour, so no `deduction_faded_*` or `deduction_favour_*`. Objectives: one aim "Night shift" with `missionConclusion: true`,
`conclusionScreen: { "type": "success", ... }` (a training episode, `README_scenario_design.md` "The ending convention", the training-episode list),
tasks `b_case_solved` "Get every call right" and `b_case_closed` "Send the shift report" (titles are
player-facing from the start and must not imply a number of guilty; DL10 scans them). `mission.json` sets
`"scoring": "completion"`, as the awareness missions do (§3.9), so a wrong name does not change the score and
nothing in B says it does. Route places (§4.2; each of these route entries carries its `place`, left out of
the block above for width): `t_b_badge_log` "the badge log in the server room",
`t_b_hr_summary` "the HR summary in the cabinet", `t_b_complaint_copy` "Lindqvist's copy of his complaint",
`t_b_device_list` "the network device list in the server room" (the terminal is titled "Network device
list", §7.9); Tomás's routes print his name. The profile text names each clue its rule reads (DL23): the
`personal_device` label, and the `clause` of `access_out_of_role` and of `grievance`, which the debrief's
"Why" lines also use ("Insider: yes, went into the server room outside their role; personal device; raised
a grievance in the last month").

Hand check against §8. The clean fixture produces **no errors and no warnings**.

- DL1: six people; the four suspects are NPCs in room `npcs` (§9.1).
- DL2–DL3: two of each clue, one cell per suspect per slot, subjects match.
- DL4: one `all` of three `has`. DL5: truth Okoro guilty (all three), Lindqvist clear (no device), Haddad
  clear (in-role access, no grievance), Morgan clear (none).
- DL6: no tamper; every cell has a route that needs no KO; Tomás holds three clue topics and the alarm; he
  answers three before turning wary, four with the kind word (Q1 free, Q2 and Q3 answered before their
  costs; the alarm is a charged progress topic, so asked before the last clue topic it uses one of the
  three), with the kind word as recovery.
- DL7: no fadable fact.
- DL30: every cell has a route the server can earn or check (a trigger or Tomás's `#grant_fact`, each
  declared in the cell's `routes`). DL32: no cell id names its clue, and no shipped outcome condition breaks parity.
- DL8: the HR cabinet's PIN is given freely in Nair's opening call (an ungated line of an opening-room
  NPC), so the cabinet is open from the start and its HR summary's grievance facts are opening facts. The
  server door is a PIN pad whose code only Lindqvist gives, on a choice gated on `b_heard_alarm` (set by
  Tomás's "anything odd" topic), so it is closed (§8). No key or card lies loose. Opening rooms are
  `b_office` and `b_kitchen`. Opening facts: the four grievance cells (Tomás, HR summary) and Okoro's
  device (Tomás). Haddad and Morgan clear; Okoro U (access hidden; 2
  out-of-role unseen against 3 other hidden access cells); Lindqvist U (device hidden; 1 unseen personal
  device against 2 other hidden device cells). No one guilty, 2 of 4 open: passes. B has one closed room,
  so the single-room warning does not apply (§8). (`t_b_complaint_copy` is Lindqvist's gift; his ink has the
  `#give_item`, so its room is `b_kitchen`; it adds nothing new, since Tomás grants the same fact.)
  **Every order:** the server room needs Tomás's alarm topic and then Lindqvist, so Tomás matters for
  progress, not only for clues. Before it, no subset of the opening facts decides Okoro or Lindqvist (each
  needs a server-room cell: Okoro her access, Lindqvist his device); Haddad and Morgan clear as soon as both
  grievance copies are seen (by Tomás and the gift, or by the HR summary). After it, everyone is decided.
  The alarm topic is a progress topic, not a clue topic: it is a `+ {not b_heard_alarm}` choice with no
  wary branch, so it always answers and sets `b_heard_alarm`, even when Tomás is wary (order unhappy,
  gadgets, pay, then the alarm: wary after pay, and the alarm still opens Lindqvist's choice; §9.1).
- DL9: no action changes play and scoring is `completion`, so `light` is right and no score is claimed;
  `when` is `final`, so the wrong-call warning does not apply.
- DL10: profile text and `briefText` in the brief; no guilty number, no "the ENTROPY agent", no "Not the
  ENTROPY agent" in the brief, `briefText`, `verdictNoun`, `title` or `closingLine`, nor in `mission.json`'s
  `display_name` ("Test: social deduction B, night shift", §9) or `description` (for example "A night-shift case for the security team. Not a mission.") or Nair's ink ("Name anyone the evidence supports."),
  nor in the aim and task titles ("Night shift", "Get every call right", "Send the shift report").
- DL11: no `ko`, attacks off. DL12: `report` comes from Nair's ink, each name its own choice, and the
  "That's everyone" step has a "Not yet" sibling; Tomás has a `reports` threshold.
- DL13: as listed. DL14–DL22: nothing to trip (every route room is inferred, so no "room unknown" warning;
  each slot has one cell per suspect, so DL21 is quiet; no conclusion gate, so DL22 is quiet; the
  Lindqvist note names a suspect and a declared global, so DL14 is quiet). DL23: the profile text contains
  "personal device" and both clauses, so it is quiet (`deduction/sim/mutations.js`). DL24 to DL29: no `allowSubmit` on a
  launch route; no grant on a locked object, a container or a minigame object (the HR summary is a notes
  item inside the cabinet's `contents`; the badge log terminal is a plain object; the device list grants
  through `t_b_device_list`, not `triggerOnInteract`); no command board; no dusting; no verdict trigger or
  `authVar`. All quiet. DL18: `t_b_device_list` has its `place`, and its `grant_facts` lists the four
  device facts that name it. DL8: the trigger route's room is `b_server`, inferred from the terminal's
  `reviewedVar` (§8 derived sets), the room the printout was in, so the opening and closed-room checks are
  unchanged.

### 4.10 The opt-in contract

**The gate.** Phase 10 has two switches, both read from the game's stored scenario: `social.deduction`
(an object) installs the deduction runtime, and a non-empty top-level `triggers` array installs the
triggers module. With a switch absent, its installer returns `null` before any listener, `window` write,
DOM node, global write or `import()`. A deduction-mode case file is legal only with `social.deduction`
(DL20). Everything else Phase 10 adds is either dormant (a new action type, ink tag or schema key that
does nothing until a scenario names it) or one of the engine-wide changes listed under invariant 9. A
scenario with neither switch and none of the new names behaves exactly as before on the client, on the
server, in the validator and in every test suite. Because game rows keep their own copy of the scenario, a
game created before a scenario opts in never gains the feature.

**Invariants.** Each is checked by the test named after it.

1. With no switch, `core/game.js` `create()` registers no new dispatcher listener, sets no new `window`
   property (`window.deductionRuntime` and `window.scenarioTriggers` stay `undefined`), adds no DOM
   node, writes no global and starts no `import()`. (T2, T3)
2. The new modules do nothing at import time beyond defining exports: no `window` writes, no listeners,
   no DOM, no CSS. (T3)
3. The deduction CSS is loaded only by the board's deduction branch, or every selector in it sits under
   the deduction root class, so no existing screen's styling changes. (T6)
4. Every new action type and ink tag is a new `case` label with a name no shipped scenario or ink uses,
   and each new action type gets its row in `scripts/action_key_table.json` in the same commit; no
   existing case changes behaviour. The favour item removal uses the existing `remove_item`
   (`{ "type": "remove_item", "item": "<id>" }`) unchanged, with no new option. (T1, T4)
5. Shared functions keep their behaviour when the new inputs are absent: the case-file starter
   (`options.mode || data.mode || 'recon'`, new params only when given),
   `inventoryBlockedByForcedMinigame` (the new check reads a flag that is `undefined` without the
   runtime), `readyToastTitle` (reused, unchanged). (T4)
6. The server needs no allow-list entry. It serves `social.deduction` only as its public view (§4.1
   "What the browser receives") and withholds unearned cells. A scenario without `social.deduction` gets
   a byte-identical bootstrap **and a byte-identical `player_state`**: the new bootstrap step returns
   before touching the payload, `initialize_player_state` seeds no `serverDeductionGlobals` key,
   `player_state['deduction']` is never created, the read-only unions add nothing, `grantFact`'s new
   branch is skipped (there is no skeleton), and the six deduction routes answer
   `404 { error: 'no case' }`. (T5)
7. Saved state: nothing is written to player state without a switch. With one, the runtime writes no
   `deduction_case` or `ded_v` global (the case record is the server's), and treats a missing `ded_*:<id>`
   or `trig_fired:<id>` global, or a missing new public global, as its declared default, so a game saved
   before its first verdict loads cleanly. The runtime's own writes go through `writeGlobal` and sync as
   per-key deltas (§4.5). (T2, T3)
8. Validator: for every scenario without the new keys, `validate_scenario.rb` output is identical before
   and after, line for line, with and without `--strict-social`. The new hooks return `[]` at once when
   their key is absent. (T7)
9. Engine-wide changes are only these, each with its own proof: the dialoguelint `SPEAKER` fix (lands as
   its own hash after a corpus run shows no new `ERROR` line; if one appears, the hash waits and the list
   goes to the integrator for the Cyber Aware session to fix first), the `case-file` schema additions and
   the `shredder` schema entry (no shipped object fails them), and DL25/DL26 over every scenario's objects
   (no shipped scenario triggers them). The list also names, as built: the schema `item` restriction on actions (milestone R1 F2, `5718d5b0c`: id forms only for `remove_item` and `remove_world_item`); `check_action_keys` (`validate_scenario.rb:3328`), which allows `at` and `cost` only under `social/deduction/` (`:3376-3377`); `dialoguelint.mjs`'s X9 own-object boundary for the phone/person channel (`scripts/ink_runtime_check/dialoguelint.mjs:1121`, `978425fc5`); and that Phase 10b hooks E3 (concern-form picks) and E6 (`esd-pushbutton` `activatedVar`) write state without an opt-in key, backward compatible because only authors who use those minigames set the field (reviewed and live-checked, `reviews/10b_R1.md`). Phase 10b landed before P10-R2 (the user's 24 h parallel push). P10-R2 round 1 (R1-O2) adds, as built: the container slot or name click now takes the item (`fd1975a6f`, `container-minigame.js:1992-1998`; every mission gets it, because a click that did nothing was a bug for all; proof `test/js/container-items-keyboard.test.mjs`, `reviews/container_click_R1.md`, whose three minors are accepted); the loosened schema types on the `facts`, `place` and `route` action properties (`d6ab1c935`, `scripts/scenario-schema.json:1199-1201`, `:6777`; the old types rejected valid case actions, and the P10-Q corpus diff at that hash is clean, so no output changes); the new optional `flagCue` key on `log-filter` and `ops-log` and the ops-log `instructionText` key (`6c043b6f6`, R1-O1; they give the flag step a cue, `flagCue` was built off by default, with `DEFAULT_FLAG_CUE` in each minigame as the one-line flip; **the owner chose on 3 Dec (`log_cue_default: yes`, default everywhere, not sis02 only) to flip it on**, so any log with an `anomaly` now shows "Select the entry that doesn't fit, then …" unless it sets `instructionText` (its own wording) or `flagCue: false`, and the missions that now show it are sis02_energy, test_ops_logs and demo_ops_* (a log with no `anomaly` shows none; the flip is held until the slice 3 landing gate is done); proof `test/js/log-filter-wording.test.mjs` and `test/js/ops-log-viewer.test.mjs`); and two changes that are deduction-only, so they touch no scenario without `social.deduction`: the board's notes-mode banner and `strings.notesHow` (`edf2819e3`, schema test pinned at `68018bf37`; marks read as notes where the call is made in person) and the line under Finish saying whether the mission goes on (`887738097`, R1-F2). **Pending the user's approval (AP-3, `APPROVAL_LOG.md`), not built
   until approved:** P10-OT's `OFFLINE_TITLE` text in `music/conclude-mission.js` (`:23`, the one constant
   both branches of `offlineEndingOptions` use, `:103`, `:111`), which every mission's offline credits go
   through (`music/scenario-music-events.js:348`); its proof is P10-OT's new test plus every `test/js` file
   that names `conclude-mission.js` unchanged and green. The deduction lints' own key check of `social.deduction` action
   lists leaves `check_action_keys` and `ACTION_LIST_KEY_NAMES` unchanged. Any change not on this list
   that alters behaviour for a scenario without the switches is a defect. (T7, T8)
10. **No hidden truth before disclosure.** The bootstrap of an open case has no `solution`, no action
   list, no unearned cell entry, no `onBackfire`, `reward`, `debrief.notes`, `twistNote` or
   `debrief.closingLine`, and no `deduction_*` outcome or count global (and no global outside an `at: "verdict"` action) under `reveal: "end"`; no skeleton key names its clue; and what ships (the
   bootstrap and the served ink) tests the same `deduction_outcome_<s>` values for every suspect (outcome
   parity, §3.9); no room answer, container answer (`GET /container`, the `POST /unlock` object answer, the
   sign-in desktop), bootstrap NPC, trigger, timer or `playerInventory` item ties an item, object or hook
   to an unearned cell (no `revealsFacts` id, cell grant, hook on `se_intel_<cell>`, or text-form timeline
   entry or status-row state for one, §4.1 "Room and NPC data in a case"); the runtime never calls `truth`,
   `grade`, `gradeVerdict`, `settlingFacts` or `deciders` before disclosure. (T10)

**Pattern for new modules.** Copy `watchReadinessGlobals` (`systems/social-intel.js`): read the config
first and return `null` before touching the dispatcher, `window`, the DOM or the globals. Install from
`core/game.js` with one call whose gate expression a test can lift and evaluate, as
`test/js/social-game-gating.test.mjs` does. Do not copy `initLighting`'s `window.lightingSystem = null`
when off.

**Answer key.** The server holds it. Only the server computes the truth (the Ruby port over every
cell), grades verdicts and runs the consequences (§5.14); `solution` is a validator cross-check that
never ships. The browser works from the skeleton, its earned cells and the public counts, which is enough
for the board, the nudge and ink (§5.1 "Held cells are enough"), and gets the truth only in the reveal at
disclosure. This is best effort: ink is served whole, NPC inventories and object texts ship under
authoring rules rather than being withheld, and the cell-claim check is light (§13.8 "Best-effort limits").

**Tests that prove it.**

| Test | Proves | Owner |
|---|---|---|
| T0 Baseline: at the pre-Phase-10 `HEAD`, record the validator output (`--no-graph --skip-ink`, and with `--strict-social`) for every `scenarios/*/scenario.json.erb`, the dialoguelint counts, the full node suite (`bin/test-js`) and Rails suite results, and the train check summary | the "before" for T7 and T8 | P10-B0 |
| T1 Grep over `scenarios/` (json, erb, ink) for every new action type, tag, global prefix, top-level key and `mode: deduction`, excluding the fixtures; empty. `remove_item` is used only in its existing form (key `item`) | invariant 4 | P10-B0, again in P10-Q0 and P10-Q |
| T2 Node boot test: a scenario with no switch through the installers with a recording dispatcher; zero listeners, zero `window` keys added, zero `writeGlobal` calls, zero DOM nodes; the same with a saved game whose globals lack every new name | invariants 1, 7 | P10-U1 and the triggers packet |
| T3 Import test: import every new module in a bare context and assert no `window`, DOM or dispatcher change | invariant 2 | P10-U1 and P10-D |
| T4 Shared-function regressions: an existing recon case-file's starter params deep-equal before and after; `inventoryBlockedByForcedMinigame` unchanged with no runtime (`forced-minigame-guard.test.mjs` unchanged and green); the existing `remove_item` tests pass and every scenario that uses it (found by grep at build time) keeps its shape | invariants 4, 5 | P10-W, P10-U1, P10-E |
| T5 Rails: the bootstrap and `player_state` for `test_simple_success`, m01 and sis01 are byte-identical before and after; the six deduction routes answer 404 for them | invariant 6 | P10-S1 (routes: P10-S2, P10-S3) |
| T6 CSS check: the deduction stylesheet is not linked by the layout, or every selector starts with the deduction root class | invariant 3 | P10-H2 |
| T7 Corpus diff: T0's validator runs repeated after each wave on the same `scenarios/` content (the R0 method of `IMPLEMENTATION_PLAN.md` §2.4), over every scenario, not only those with `social`; zero changed lines outside the fixtures | invariants 8, 9 | P10-C1, P10-C2a, P10-C2b, P10-Q |
| T8 Full suites and the train check (`tools/playtest/train-check.sh`, with its m01, sis01 and sis02 smoke) green at each landing hash, compared with T0; the dialoguelint fix shows count changes only on non-ASCII speaker lines and no new `ERROR` line | invariant 9 | each landing packet, P10-K-B, P10-Q |
| T9 Gate pin: the two install calls in `core/game.js` are lifted and evaluated: `{}` and `{ social: {} }` install nothing; `{ social: { deduction: {} } }` installs the runtime; `{ triggers: [] }` installs nothing; `{ triggers: [{…}] }` installs triggers | invariant 1 | P10-U1 |
| T10 No hidden truth: Rails, each fixture's bootstrap for an open case lacks every removed key of §4.1 (`debrief.closingLine` among them, and present in `deductionReveal` once disclosed), has the exact skeleton and no unearned cell entry, and under `reveal: "end"` a wrong verdict writes no `deduction_*` outcome or count global, and no global outside an `at: "verdict"` action, before close; Rails, the outcome-parity scan over that bootstrap (music and credits entries, closing cards, `triggers` conditions and `where` values, timers, `eventMappings`, objectives, `textVariants`) and over each ink file the game serves: the set of values tested against `deduction_outcome_<s>` is the same for every suspect, and no skeleton key names its clue (DL32(a)'s word check), so A and C pass only with their all-suspect credits lines and the (c) mutation of §8 fails it; Rails, the room scan: for each fixture, every room answer (`GET /room/:id` for each room, read as the opening state and again after each cell is earned in the order of the fixture's bridge) and each container answer (`GET /container`, the `POST /unlock` answer of each locked container as it opens, and each sign-in desktop's) holds no `revealsFacts` id of an unearned cell, no `grant_fact` or `grant_facts` naming a cell, no `eventMappings` entry, trigger or timer reading `se_intel_<cell>`, and no text-form `commandBoard.timeline` entry on a cell, while each earned cell's fact-form entry and the add answer's `facts` still arrive (A's room `a_hall` and D's `d_car3` are the named cases; D's guard log has no timeline text for an unearned cell); the same scan over the bootstrap's NPCs, triggers and timers; node, a spy on the evaluator module shows the runtime never calls `truth`, `grade`, `gradeVerdict`, `settlingFacts` or `deciders` before disclosure; live, each fixture's playtest reads the bootstrap JSON in the page and asserts the same | invariant 10 | P10-S1 (bootstrap), P10-S2 (timing), P10-U1 (spy), P10-T-<x> (live) |

A separate check, owned by P10-S1: in the browser of an open case, no unearned cell is present in
`intelFacts`, and every earned one is.

## 5. Engine work items (S16 to S25)

Each item names its files, functions, behaviour and back-compat note. Every new path is a no-op for a
scenario with neither switch and none of the new names (§4.10). Packets are in §10.

**Module loading rule.** Node tests load engine modules in two ways today. Some copy a fixed list of
source files into a temp folder and rewrite their relative imports (`test/js/social-tag-processor.test.mjs`,
`test/js/global-sync-declared.test.mjs`, `test/js/portrait-variants.test.mjs`, and the tests that copy the
board, such as `test/js/social-intel-board.test.mjs` and `social-influence-bar.test.mjs`). Others read the
source and rewrite each static import to a `data:` stub (`add-capture-action.test.mjs` is one). Some also
read a file as text and pin a call by regex (`engine-fixes-round3.test.mjs` does this to `chat-helpers.js`;
the tests that read `core/game.js` do too, and none copies it). A new static import in a file those tests
copy or rewrite breaks them. So:

- Where the caller is already async or can wait one tick, new code is loaded with `await import(...)` at
  the point of use: `chat-helpers.js` (`processGameActionTags` is `async`) and the board's deduction branch.
- No new module adds a static import of `systems/apply-actions.js`. `window.applyActions` already exists, so
  callers use it: the triggers module is handed `(...a) => window.applyActions?.(...a)`.
- Where a static import cannot be avoided (`core/game.js`), the owning packet keeps every test that reads
  that file green (§10.1 names them; they read `core/game.js` as text, none copies it).
- Any static import added to an existing module is checked with `grep -rlF '<path>' test/js` at build time.
  Every test that copies or rewrites that module is updated, and the packet's proof lists each one found by
  that grep, not a count.
- A new test copies the full static closure of every module it imports.
- A test that copies a file with a new `import()` must rewrite that path too (the new P10-G test owns this).

### 5.1 S17 — The evaluator and grader (pure)

**File:** new `systems/social-deduction.js`. Pure: no DOM, no imports, no randomness, no `window`
(the convention of `minigames/inbox-triage/triage-scoring.js`).

```js
export const STATUS = { GUILTY: 'guilty', CLEAR: 'clear', OPEN: 'undetermined' };
export function cellsOf(deduction, intelFacts)            // -> [{ fact, suspect, clue, slot, marked }]
    // only cells whose suspect, clue and slot are all declared; any other fact is left out of every count.
    // When deduction.skeleton is present (the browser's public view, §4.1) the cells come from the skeleton
    // (fact, suspect, slot) plus each held entry's deduction field; a cell whose entry is absent has
    // clue: null and marked: false. The validator and the server pass the full table and no skeleton
export function evalRule(rule, suspectId, ctx)            // -> 'T' | 'F' | 'U'   (§4.3, pigeonhole step included)
export function evaluateSuspect(suspectId, heldIds, deduction, intelFacts)
    // -> { status, profiles: { <pid>: 'T'|'F'|'U' }, matched: <first T pid>|null,
    //      byCount: [{ clue, how: 'count'|'pigeonhole'|'markedForced' }],
    //      decidedBy: 'card'|'count'|null }   (rules below)
export function evaluateAll(heldIds, deduction, intelFacts)   // -> { <sid>: evaluateSuspect(...) }
export function truth(deduction, intelFacts)              // evaluateAll with every cell held (server and debrief only)
export function isDecidable(suspectId, heldIds, deduction, intelFacts)   // status !== OPEN
export function gradeVerdict(value, truthStatus)          // -> 'right_guilty'|'wrong_guilty'|'missed_guilty'|'right_clear' (server and debrief only)
export function grade(verdicts, deduction, intelFacts)
    // verdicts { sid: 'guilty'|'clear'|null }; null is graded as clear (the close rule, §3.8), so call it at
    // or after close (server and debrief only). -> { perSuspect: { <sid>: outcome },
    //      counts: { right_guilty, wrong_guilty, missed_guilty, right_clear, right, total } }
    //      (right = right_guilty + right_clear; the debrief's summary reads right and total)
export function settlingFacts(suspectId, heldIds, deduction, intelFacts)
    // the smallest set of unheld cells that decides the suspect. Candidate order: the suspect's own unheld
    // cells first, then every other unheld cell, each group in fact order. A single cell if one decides (the
    // first in that order), else the smallest pair (lexicographic in that order), else every unheld cell of
    // that suspect (for the debrief). Server and debrief only: it reads unheld cells
export function deciders(suspectId, heldIds, deduction, intelFacts)
    // every single unheld cell that alone decides the suspect, in the same order (DL6's "needs one of <facts>";
    // empty when only a pair or more decides). Server, debrief and validator only
export function brokenClause(suspectId, heldIds, deduction, intelFacts)
    // for a suspect decided clear: [{ profile, leaves: [rule, ...] }], one entry per profile, recursive:
    // a leaf (`has`, `markedAtLeast`, or `not` over either) returns itself when F; `all` returns its first F
    // child, recursed; `any` returns one failing leaf per branch, each recursed (every branch must fail, so
    // each is named). For C's Ahmed: Sleeper -> [has cult_burner, not has verified_alibi]
export function matchedClause(suspectId, heldIds, deduction, intelFacts)
    // for a suspect decided guilty: { profile, leaves: [rule, ...], counted: [factIds], forced: [{ slot, n }] }
    // for the first T profile: a T leaf returns itself; `all` returns every child, recursed; `any` returns its
    // first T branch in rule order, recursed; a `markedAtLeast` leaf adds the held marked cells it counted
    // (fact order) to `counted` and any forced cells to `forced`
export function heldDeciders(suspectId, heldIds, deduction, intelFacts)
    // the held cells behind a decided status, for "You already held what settled it": guilty, the cells of
    // matchedClause's leaves (and `counted`); clear, for each brokenClause leaf the held cell that makes it F
    // (a failed `has` in an exactlyOne slot: the cell held in that slot; a failed `not has c`: the cell
    // holding c; a count decision: the cells that used the count up), deduplicated, in fact order
export function heldFromGlobals(globals, intelFacts)      // ids whose se_intel_<id> === true
export function validateRule(rule, clueIds)               // -> [error strings], shape only
export function profileSatisfiable(profile, deduction, intelFacts)   // -> { ok, reason }: can any suspect's cells match it (DL4);
                                                          //   intelFacts gives each suspect's cells per slot (the per-suspect clause)
```

`ctx` carries the precomputed cells, `held` (a Set), `seen`, `remaining` and per-slot hidden totals, so
an evaluation of six suspects with four profiles is a few hundred operations. `heldFromGlobals` takes a
plain object so the module stays pure.

**Malformed data.** `validateRule` is the gate. `evalRule`, `evaluateSuspect`, `evaluateAll` and `truth`
throw (JS) on a rule that fails it; the Ruby port returns `nil` instead (§5.8). The runtime only ever sees
data the validator passed. The validator skips DL5, DL6, DL8 and DL21 once DL1 to DL4 report an error (§8).

**`byCount`** is judged on the held set it is given, never on the truth (where every count is used up):
the server computes it with the Ruby port on the earned set at the verdict (at close for a suspect with
kind `none`) and stores it in the case record (§4.5); the debrief model reads the stored list from the
reveal. It reads only
the leaves that decided: for a guilty suspect those of `matchedClause`, for a clear one those of
`brokenClause`, so a profile that did not decide adds no line. A `has c`
that is F is listed as `count` only when `remaining(c) = 0` **while the suspect's slot still has a hidden
cell** (a fully revealed slot decides first and is not listed). A `has c` that is T is listed as
`pigeonhole` only when `remaining(c) > others(s, y)` and no revealed cell of `s` holds `c`. A
`markedAtLeast` that is T only because of `forced(y)` cells is listed as `markedForced` (with the slot's
first marked clue whose `remaining` is above 0 as `clue`, never one already used up), so fixture A's Marsh after the archive (H+C+A) gets a line.

**Held cells are enough.** The browser has the skeleton and its earned cells, never the whole table
before disclosure. That is enough for every function the live board, the nudge and ink use. §4.3 reads,
for suspect `s` and slot `y`: `|cells(s, y)|` (skeleton), `revealed(s, y)` (held cells, from their own
`deduction` fields), `hidden(s, y)` and `others(s, y)` (differences of the two), `count(c)` and `marked`
(public `clues`), `seen(c)` (held cells) and `remaining(c)` (a difference). No step reads the clue of an
unheld cell. So `evalRule`, `evaluateSuspect`, `evaluateAll`, `isDecidable`, `decidedBy`, `byCount`,
`matchedClause`, `brokenClause` and `heldDeciders` give the same answer from the skeleton plus held
entries as from the full cell table, and the stated-count step reads only statuses. `truth`, `grade`,
`gradeVerdict`, `settlingFacts` and `deciders` read unheld cells: the server runs their Ruby twins, and in
the browser they run only on the reveal-merged cells in the debrief (and in node tests). A property test
over the conformance cases pins the equivalence (§11.1).

**`decidedBy`** says how the held set decided the suspect, never which way. Evaluate the suspect again
with counting off: a `has c` is T only from a revealed cell holding c, F only when `hidden(s, y) = 0`,
else U (no pigeonhole step, no `remaining(c) = 0`); a `markedAtLeast n` is T when `k ≥ n` and F when `k +
Σ hidden(s, y) < n` (no `forced`, `extra = hidden`). If that status is decided, `decidedBy` is `card`;
else, if the full status is decided, `count`; else `null`. It reads only the held set, never the truth.
The reduced evaluation is a subset of §4.3's steps, so it never decides a suspect the full one leaves
open, and never the other way. `evalRule` takes an internal option (`{ counting: false }`) for it; the
export list is unchanged.

**Clause words** (for `why`, `alreadyHeld` and the board model, §6.2). Each clue has an optional
`clause` (§4.1), the words that follow "<Profile>: yes, " or "<Profile>: no, " ("carries a ward charm",
"was in the lecture hall"); without one, its `label` is used. A T `has c` prints c's clause. A failed
`has c` in an `exactlyOne` slot whose cell is revealed prints the clause of the clue actually held there
("Courier: no, was in the lecture hall"; B's "Insider: no, no personal device"); one decided by count
prints the count line (§6.3) instead; any other failed `has c` (a `oneOrMore` slot) prints "no <c's
label>". A failed `not has c` prints c's clause ("Courier: no, carries a ward charm"). A `markedAtLeast n`
prints one threshold form everywhere: "<k> marked clues (<labels>)", with "1 marked clue (<label>)" and
"no marked clues"; when it is F it adds how few could still be marked, ", and no room for <n−k> more"
("1 marked clue (wants the Codex), and no room for 2 more") (§6.3). Several leaves (an `any`) are joined with "; ": C's Ahmed reads
"Sleeper: no, no cult-issued burner; verified alibi".

**`guiltyCount`.** When it is set, `evaluateAll` applies §4.3's stated-count step after evaluating every
suspect, and `evaluateSuspect` returns `evaluateAll(...)[suspectId]` (it needs every suspect's status), so
`truth`, `isDecidable`, `settlingFacts`, `deciders` and the nudge all count with it. A suspect the step
decides gets `matched: null`, `decidedBy: 'count'` and one `byCount` entry `{ clue: null, how: 'guiltyCount' }`;
its `why` prints §6.3's stated-count line, and `heldDeciders` returns the held cells that decided the other
suspects. Without `guiltyCount` nothing in this module changes. The Ruby port does the same (§5.8).

**Tests:** `test/js/social-deduction-eval.test.mjs` (§11.1) and the shared conformance file
`test/js/fixtures/social_deduction/conformance.json`: an array of `{ name, deduction, intelFacts, held,
expect: { <sid>: { status, profiles, settling?, deciders?, matched?, byCount?, decidedBy? } },
satisfiable?: { <pid>: bool } }` cases (the optional keys, the case-level `satisfiable` for
`profileSatisfiable` included, are checked by both ports when present). The same file drives the Ruby
port's tests (§5.8). A case may also give the `deduction` block a `skeleton` and `intelFacts` holding only
the held cells; and for every case, the property test derives that skeleton-shaped input from the full one
and asserts the held-set functions agree.

**Back-compat:** a new file, imported only by the runtime and the board.

### 5.2 S18 — Scenario `triggers` (event → actions)

**Decision:** one scenario-level `triggers` block, not per-minigame hooks. Every physical minigame
already reports success through an event (`door_unlocked` and `item_unlocked` in
`systems/unlock-system.js`; beside them `door_unlocked_by_npc`, emitted for an NPC's ink `#unlock_door` in
`systems/npc-game-bridge.js`; `item_picked_up:<type>` from `systems/inventory.js`, the container minigame
and `systems/npc-game-bridge.js`; `fingerprint_collected:<owner>` and `fingerprint_identified:<owner>` in
`systems/biometrics.js`; `card_cloned` in the RFID minigame; `global_variable_changed:<g>` from the log
filter, shredded document and backup recovery minigames), so one listener covers them all with no edit to
any minigame. Per-minigame hooks would touch eight shared minigame files that other agents use.

NPC `eventMappings` now run `actions[]` (including `grant_fact`), alongside `delayMs`, `sendEmail`,
`openMinigame`, `endingCheck`, `videoLabel` and `participantTag` (`_handleEventMapping` in
`systems/npc-manager.js`). So a mapping can grant a fact, and that is no longer a reason for `triggers`.
Three reasons remain:

- A mapping exists only while its host NPC is registered. A scenario-wide clue route must not depend on
  one NPC being loaded.
- A mapping may fire again around a reload. A verdict or a tamper must not. A trigger is `once` by default
  and keeps its fired state in `trig_fired:<triggerId>`.
- A mapping has no ignore list for pickups restored on load (see "arming" below).

**How an author chooses.** Use a mapping's `actions` for a beat tied to one NPC (a reaction, a line, a
grant that belongs to that character). Use `triggers` for a clue route that belongs to the scenario (a
pickup, a door, a minigame result). Both run the same action table (`scripts/action_key_table.json`).

**File:** new `systems/scenario-triggers.js`. Its only imports are `utils/global-condition.js` and
`systems/global-writer.js`; `applyActions` is passed in, so tests need no other module. The module does
nothing at import time beyond defining its exports.

```js
export const FIRED_PREFIX = 'trig_fired:';          // one boolean global per fired trigger id
export function matchesWhere(where, data)          // pure: every key equal (===) to data[key]
export function installScenarioTriggers({ scenario, dispatcher, applyActions })
    // -> { uninstall, getState }, or null when scenario.triggers is not a non-empty array (§4.10)
```

**No-switch rule (§4.10).** With no non-empty `triggers` array the installer returns `null` before any
listener, `window` write, DOM node, global write or `import()`, and `window.scenarioTriggers` stays
`undefined`. A gate pin test in the style of `test/js/social-game-gating.test.mjs` asserts that. `core/game.js` cannot
be loaded in node, so the test lifts the gate expression from the source and evaluates it (a scenario with
no `triggers`, an empty array and a non-array all fail it; one non-empty array passes). It also runs the
installer on those scenarios against a spy dispatcher and a spy `window`, asserting nothing was touched.

Behaviour:

- One `dispatcher.on(trigger.on, handler)` per trigger. The dispatcher supports a trailing `*` as a
  prefix match and passes the event name as a second argument (`systems/npc-events.js`).
- On an event: skip if this trigger's actions are already running (a per-trigger re-entrancy flag, so a
  `once: false` trigger whose actions emit its own event cannot recurse); skip if `once` (default true)
  and `globals['trig_fired:<id>']` is true; skip unless `matchesWhere(trigger.where, data)`; skip unless
  `condition` is absent or the strict `evaluateActionCondition(condition, globals)` is true
  (`utils/global-condition.js`). Then mark fired with `writeGlobal('trig_fired:<id>', true, { openChat:
  false, deferEmit: true })` and drop the returned events, so the bookkeeping write never reaches a
  `global_variable_changed:*` trigger. The write is one boolean per fired trigger and syncs as a per-key
  delta; there is no list of fired ids. Then run `applyActions(trigger.actions, { source: 'trigger:<id>' })`
  inside the re-entrancy flag. `triggers[].actions` is an ordinary action list: `at` and `cost` are not
  used there, and `give_item` is not allowed (DL14).
- **Decision:** `condition` reads globals only, through `utils/global-condition.js` (no imports; already
  used by timers), with the strict `evaluateActionCondition`, not `safeEvaluateCondition`. Payload checks
  belong in `where`. `npc-manager.js` is not touched.
- Installed in `core/game.js` beside `watchReadinessGlobals`, only when the scenario has a non-empty
  `triggers` array (§4.10). The listeners are **armed on `game_loaded`** (the `game_loaded` emit at the end
  of `create()` in `core/game.js`). Arming late is not enough on its own. With a game id, three kinds of pickup are emitted at load, and
  only the last two arrive after `game_loaded`:
  - **Restored items, on every load that has a saved inventory, the first load included.** The server
    seeds the saved inventory with the start items when the game is created (`initialize_player_state`,
    `game.rb` about :8261) and sends a non-empty saved inventory as `playerInventory`, deleting
    `startItemsInInventory` (`games_controller.rb:509-514`). So a real first load of a scenario with start
    items arrives as a restore too. `processInitialInventoryItems()` (`inventory.js:444-476`) marks each
    item `_restoredFromSave`, which skips the add POST, and a restored non-notes item emits
    `item_picked_up:<type>` (its id kept, `roomId` null) synchronously, a few milliseconds **before**
    `game_loaded`. A restored notes item emits nothing (`restoreNoteFromSave`, `inventory.js:456`, `:599`).
    Armed on `game_loaded`, the module never sees any of these, so a restored item fires no trigger and
    needs no ignore entry.
  - **The engine's own notepad, on every load.** `initializeInventory()` clears the tray and calls
    `addNotepadToInventory()` (`inventory.js:359`, `:1380-1406`), a new add (no restore marker; a
    `notepad` entry in `playerInventory` is skipped, `:449`). With a game id its `item_picked_up:notepad`
    comes only after the add POST resolves, so **after** `game_loaded`, on the first load and on every
    reload. It is not a player's pickup.
  - **Start items, only when the server sends no saved inventory.** The client's
    `startItemsInInventory` branch (`inventory.js:479-507`) runs only when `playerInventory` is absent:
    an older game whose saved inventory was never seeded, or a saved inventory that is empty. Those items
    are new adds: `create()` calls `processInitialInventoryItems()` without awaiting it, and it calls the
    async `addToInventory` without awaiting either; with a game id, each emit comes only after the
    server's `add` POST resolves, so these pickups arrive **after** `game_loaded`, with no restore marker.
  So when it arms, the module takes a **one-shot ignore map** with two parts. **The notepad entry:** with
  a `breakEscapeConfig.gameId`, one `notepad` entry keyed by type alone (the ignore map keys on the payload's `itemType` and `itemId`, not the event name's suffix; every emitter's suffix equals its `itemType`, so a wildcard listener `item_picked_up:*` and an exact one match the same entry), which drops the first
  `item_picked_up:notepad` after arming whatever its `itemId` (a trigger on `item_picked_up:*` would
  otherwise fire on every load). **The start-item entries,** built from `startItemsInInventory`. These
  are empty when `window.gameScenario.playerInventory` is an array (the same `Array.isArray` choice
  `processInitialInventoryItems` makes, so an empty array wins and no start item is added), which is the
  normal case for a game with start items. With no `breakEscapeConfig.gameId` the whole map is empty
  (every emit, the notepad's included, has already run inside `create()`). The start-item part is a
  **count map** keyed by `<type>|<emitted id>`, built with each emit's own expression: `id ||
  lockRef(item)` for items, and for keys `id || keyId` where `keyId` is derived (`lockRef(scenarioData) ||
  sprite.opens_lock`), not a stored field (`systems/inventory.js`). An item with none of `id`,
  `opens_lock` and `key_id` emits `itemId: undefined`, so its key is `<type>|undefined`, and two such items
  of one type count 2: the second is dropped too, never fired. **Every handler checks first**, before
  `once`, `where` and `condition`: a payload already in a module-level `WeakSet` is dropped; else, on a
  map hit, it decrements the count, adds that payload object to the set and drops it (not marked fired, no
  actions). So two triggers on one pickup both skip it, and a handler that would have returned early
  cannot leave an entry behind to swallow a later real pickup. Later pickups of the same id run as usual.
  **The map uses the restore's own skip rules**, because an entry that never emits would stay on the map
  and swallow a later real pickup with the same key (`notes|undefined` is the likely one). Left out of
  the start-item part: `notepad` entries (skipped; the notepad entry above covers the engine's own add); every `/^notes\d*$/` type (`addToInventory` returns before the emit, and
  `restoreNoteFromSave` emits nothing); and every entry the duplicate check would skip (`id || lockRef`
  equal, or type and name equal), judged against `window.inventory.items` at arming. The remaining case,
  an add POST that fails so its emit never runs, leaves one entry behind (accepted, §12). An NPC
  `#give_item` flushed at unload whose add POST landed but whose emit never ran comes back as a restore
  and fires nothing (accepted, §12). Globals restore silently. After that, only real play fires a
  trigger. DL16 also warns on a `once: false` trigger whose `on` is an `item_picked_up` event (only
  `once: false`; a `once` trigger on a pickup is fine).
  A notepad entry left behind (its add POST failed) costs nothing: no player action emits
  `item_picked_up:notepad`.
  **Test (owned by the triggers packet, not P10-G):** reload with a saved inventory that holds an item
  with no `id`, then pick up a second item of that type. The second pickup fires the trigger once, and the
  restored one fires nothing; an `item_picked_up:*` trigger does not fire on the load's notepad add.
- **Idempotent:** the handle is kept on `window.scenarioTriggers` only when the module is installed; a
  second install calls `uninstall()` on the first, so no listener doubles. With no switch the handle is
  never created.

**Back-compat:** no shipped scenario has a top-level `triggers` key (grep of `scenarios/`, 2026-10-22), so
the installer returns `null` everywhere today (§4.10).

### 5.3 S19 — Ink tags

All in `minigames/helpers/chat-helpers.js` `processGameActionTags`, as new `case`s before `default`. Each
uses `options.npcId || window.currentConversationNPCId`, as the influence tags do
(`applySocialInfluenceTag`). Nothing is imported at the top of the file (module loading rule). The new
tag names are names no shipped ink uses, so they are new cases only; an unknown tag still falls to the
`default` as before.

`#grant_fact` works in a scenario with no `social.deduction` case: with no runtime installed it falls to an
ordinary intel grant through `applyActions` (a general engine tag; it was an unknown tag before). It is listed
in the ink tag docs (`README_ink_best_practices.md`) with the others.

| Tag | Behaviour |
|---|---|
| `#grant_fact:<factId>` | **Never awaits.** With the runtime installed: `window.deductionRuntime.grantFact(id, { source: 'ink', npcId })` (`npcId` is the conversation's NPC, as the `#verdict` row uses it; without it the grant has no route and a cell is not granted, §5.5), synchronous (the runtime imports `social-intel.js` statically and shows the same "Noted" and "Ready to approach" toasts as the `grant_fact` case in `systems/apply-actions.js`, whose ready title now comes from `readyToastTitle()` in `systems/social-intel.js` and `intelBoard.labels`; reuse that function, never the literal). Without it: `import('../../systems/apply-actions.js').then(({ applyActions }) => applyActions([{ type: 'grant_fact', fact: id }], { source: 'ink', npcId }))`, not awaited. The writer puts the value into the open chat's story itself (`systems/global-writer.js` step 3), so no engine needs passing. Unknown fact: the existing warning, nothing else |
| `#verdict:<kind>` | Verdict on the conversation's NPC: `await window.deductionRuntime?.recordVerdict(npcId, kind === 'trust' ? 'clear' : 'guilty', kind, { source: 'ink' })`. **Awaited**, like `#give_item`, with the runtime's 5 s limit (§5.5), so the next line sees the server's `deduction_verdict_<s>` |
| `#verdict:<kind>:<suspect>` | The same on a named suspect (a report to a manager, a confrontation from a handler's call) |
| `#verdict_close` | `await window.deductionRuntime?.close({ source: 'ink' })` (the request to `deduction/close`, §5.5) |
| `#deduction_favour[:<suspect>]` | `window.deductionRuntime?.doFavour(suspect)` (the bare form names the conversation's NPC: `options.npcId \|\| window.currentConversationNPCId`, as `#grant_fact` does), not awaited: the server grants every clue on the suspect and runs `reward`, and `onBackfire` if guilty |

**Decision on the verdict tag's name:** `verdict`, not `report`. `#report[:reason]` is already the forced
influence report for social characters (`processGameActionTags`, and the `case 'report'` branch of
`applySocialInfluenceTag` in `chat-helpers.js`), so a deduction report is `#verdict:report:<suspect>`. No shipped ink uses `grant_fact`,
`verdict` or `deduction_` tags (grep of `scenarios/**/*.ink`, 2026-10-22).

**Decision on `#grant_fact`:** add it. Witness talk is the main clue route, and without the tag every
witness answer would need a `set_global` plus a trigger, two declarations per clue.

**Cut**: the `deduction_reveal` action. The clear form returns as the `trust` kind
(`#verdict:trust[:<s>]`; user Q5, 2026-10-22), which a whistleblower or a genuine caller needs
(`deduction/sidecar/STRESS_TEST.md` 4.1, 6.1).

**Timing note for authors:** a tag runs after the `Continue()` that carried it, and choices already on
screen were evaluated before the write (`systems/global-writer.js:28-31`). So in **person chat** a choice
gated on the granted fact, or on a verdict or outcome global, must come at least one line after the tag
(§7.1). **Phone chat** applies tags as each line is read (the F16 change, commit 5585e191e,
`phone-chat-minigame.js` `_applyLineTags`) or, in a build before F16, per batch, after every line up to
the choices was evaluated; in both a player choice is the safe beat, and slow tags (`give_item`,
`remove_npc`) run on a chain after the fast ones. So in phone chat a line or choice that reads what a tag
writes must sit **behind a player choice** after the tag, not just on a later line (§7.5 shows the
pattern).

**The pending-reply flush** (commit 4af6a328). Person chat now runs a reply's **state** tags when the
chat closes, jumps or the page hides before the reply was shown
(the slow-tag list at the top of `minigames/person-chat/person-chat-pending-reply.js`, whose `trigger_minigame` comment now says it launches; and `_flushPendingReply` in `person-chat-minigame.js`). Its list
is a denylist of presentation tags, so `grant_fact`, `verdict`, `verdict_close` and `deduction_favour`
are state tags and are flushed. That is the behaviour wanted: the player chose the line, so its verdict,
grant or favour stands. On a close, a flushed `#verdict_close` closes the case and the debrief opens once
the chat has gone (the runtime's idle wait, §5.5). On `pagehide`, the flush is best effort, as for every
state tag. The flush relies on the reply's "fast" tags finishing in one synchronous call
(`_flushPendingReply` in `person-chat-minigame.js`); `processGameActionTags` awaits each tag in turn.
`#grant_fact` never awaits (a cell's claim runs in the background), so `#grant_fact:x #set_global:y:true`
sets `y` in the same tick. The verdict tags and `#verdict_close` await the server, but each does its
state write **synchronously before** the request: a verdict writes `ded_pv:<s>`, a close writes `ded_pc`
(§4.5), and the answer clears it. So a flushed verdict or close on `pagehide` is in the offline queue and
is filed on the next load (§5.5 "Offline and failed requests"), and any tag after it in the same reply
runs once the answer (or the 5 s limit) is in. `deduction_favour` is not added to `SLOW_TAGS`: the
favour's grants and its item removal are safe in any order with the tags around it. Phase 10 does not edit
`person-chat-pending-reply.js`; P10-G's tests cover the flushed path.

**Back-compat:** new `case` labels only, and no new top-level import, so the tests that copy
`chat-helpers.js` are unaffected. P10-G's proof lists every test that copies `chat-helpers.js`, found by a grep for the path at
build time (`ending-check.test.mjs` and `minigame-launch-ink.test.mjs` are among them). `chat-helpers.js`
still has only its three static imports and already has an `await import()` precedent (the `send_email`
case). Without the runtime installed the verdict and favour tags log a warning and do nothing.
`processGameActionTags` still returns early without `NPCGameBridge`.

### 5.4 S20 — New `applyActions` cases

All in `systems/apply-actions.js` `applyActions`, beside the existing cases. The keys `at` and `cost` are
read by the deduction runtime and the deduction lints only, inside `social.deduction` action lists; the
shared `applyActions` ignores them, and `triggers[].actions` and mapping `actions` do not use them (§4.1).

Each new case gets its row in `scripts/action_key_table.json` in the same commit as its `case` label
(`test/js/action-key-table.test.mjs` enforces it). The deduction lints key-check the `social.deduction`
lists themselves (the table's keys for the action's type, plus `at` and `cost`); the engine-wide
`check_action_keys` and its always-allowed set are unchanged, and the deduction lists are not added to
`ACTION_LIST_KEY_NAMES`.

| Type | Required keys | Optional keys |
|---|---|---|
| `verdict` | `suspect` | `value`, `kind` |
| `verdict_close` | none | none |
| `grant_facts` | `facts` | `place`, `route` (never `entries`: effect lists carry the server's cell text, which authors must not ship, T10) |
| `deduction_tamper` | `facts` | `text`, `emptyText` |
| `fail_mission` | `reason` | none |
| `reveal_hostiles` | `npcs` | none |
| `lose_ally` | `npc` | `global`, `leave`, `text` |

The key table describes authored source, and `grant_fact` keeps `fact` required there. The route form `{ type: 'grant_fact', route: <n> }` exists only in the bootstrap, where the server rewrites it in; authored source never holds it. A bootstrap scan recognises the route form by a numeric `route` and no `fact`, and does not run the table over it.

| Type | Params | Behaviour |
|---|---|---|
| `verdict` | `suspect`, `value` (`"guilty"` default, or `"clear"`), `kind` (default `act` for guilty, `trust` for clear) | `window.deductionRuntime?.recordVerdict(suspect, value, kind, { source })` (a server request, §5.5; `applyActions` does not wait for it, and the runtime's queue covers a failure) |
| `verdict_close` | none | `window.deductionRuntime?.close({ source })` (a server request). Use it inside a `confirm_action` (DL12) |
| `grant_facts` | `facts[]`, `place` | grants each fact through `grantFact` with no per-fact toast, then one toast for the batch, title "Case file", "Noted: 1 clue from <place>" or "Noted: <n> clues from <place>", and with no `place` "Noted: 1 clue" or "Noted: <n> clues" (§6.3), counting only the facts newly granted; nothing granted, no toast. The "Ready to approach" toast still shows as `grant_fact`'s does. For a record that holds several clues (an HR summary, a printout). Built by P10-E |
| `deduction_tamper` | `facts[]`, `text?`, `emptyText?` (toasted when nothing is left to fade; default none) | `window.deductionRuntime?.tamper(facts, { text, emptyText, source })` (§5.5) |
| `fail_mission` | `reason` | outside a deduction action list: write `mission_failed` = `reason` (a string) with `writeGlobal`. Inside one, the server runs it (§4.1 "Who runs each action") and the browser case is never reached; once the server has written `mission_failed`, a browser write to it is ignored. Nothing else: the case's normal ending carries the loss (§5.5 "Endings"). No end card |
| `reveal_hostiles` | `npcs[]` | `window.npcBehaviorManager.setNPCVisible(id, true)` for each id, then emit `npc_became_hostile { npcId }` for it, then one `window.stateSync?.requestSoon?.()` for the whole list (`setNPCVisible` records the reveal in `npcVisibility`, a per-key section of the delta sync, but asks for no save, so without this an unloaded-room reveal reaches the server only on the 30 s periodic sync or `pagehide`, `state-sync.js:511`, `:515`, `:566`; a crash in between loses it). No `room` key. The foe is placed with `behavior.initiallyHidden: true` and `behavior.hostile.startHostile: true`; the engine turns it hostile on its first reveal whether or not its room has loaded, and keeps that over a reload (`_startHostileOnReveal` in `systems/npc-behavior.js`, `_npcVisibility` in `systems/npc-manager.js`). See §5.7 |
| `lose_ally` | `npc`, `global?`, `leave?` (default true), `text?` | `set_global` `global` to true if given (the gate on the ally's help, §5.6); if `leave`: `window.npcBehaviorManager.walkNPCOut(npc, {})` when the NPC is registered and that function exists, else `setNPCVisible(npc, false)` (a hide is recorded and applied whenever the NPC registers, so it works for an ally whose room has not loaded); toast `text` if given |

**`remove_item` is not a new case.** The existing action is reused unchanged:
`{ "type": "remove_item", "item": "<type|id|name>" }` (key `item`; its row is already in
`scripts/action_key_table.json`). It removes at once and takes no other key. It matches entries of
`window.inventory.items` by `scenarioData` type, id or name, so keys on the key ring and notes-family items
(`/^notes\d*$/`, which go to the notepad) are not matched: DL14 rejects a key or a notes item. Any wait
or toast belongs to the caller. If a favour's removal must wait for a minigame to close, the deduction
runtime waits (its `busy()` check) and then runs the unchanged action; a toast is a separate `hint`
action.

`confirm_action` (existing) already takes optional `confirmLabel` and `cancelLabel` (at most 16
characters) and `closeX: true`, passed to `gameConfirm` (`systems/notifications.js`). These are built, not
added. A `verdict_close` confirm sets `closeX: true`; it gives a `cancelLabel` (for example "Not yet")
only where a second button means something.

Always give a `hint` action a `title` in the mission's voice; the default "Intelligence Received" is
SAFETYNET's.

**Decision: no `lock_route` or `spawn_hostiles` action** (§5.6, §5.7).

**Decision: no end card and no replay**. `README_scenario_design.md` "The ending convention", rule 4,
says not to use `end_screen` in a scenario with a story: "it blocks the game with its own card in place
of the credits, and it reappears on every reload". A lost mission therefore ends like any other: the
debrief, then the mission's credits, with the loss shown through `mission_failed` in the credits' title,
music and closing card (two music entries on the ending trigger, one conditioned on `mission_failed`, the
loss entry with a non-victory playlist and `headerText` such as "MISSION FAILED",
`music/scenario-music-events.js:98-161`), and the solved task skipped (§5.5). A strict case may not end on
the `success` screen, whose title and body are fixed (`ui/success-screen.js:52-60`), so a loss would read
as a success (DL9). Any deduction case that ends on the success screen keeps its text neutral ("Case
closed"); the debrief carries the outcome. `replayMissionFailed` is not built.

**The conclusion screen on a loss.** A story mission's conclusion aim has `conclusionScreen: { "type":
"bond_visualiser" }` (README rule 4). When Finish completes the conclusion task, the server reports
`missionConcluded` and `handleMissionConcluded` emits `mission_concluded` and opens the visualiser at once
with `bondVisualiserOpts` (`systems/objectives-manager.js:1433-1471`), before the ending global's music entry
sets its own header. The order against the task's own events depends on the path. On the client's
`completeTask` POST path both come **before** `objective_task_completed:<id>` and the task toasts for the
concluding task (`handleMissionConcluded` at `objectives-manager.js:889-891` runs before the local
completion at `:935`), so there a listener on the conclusion task's completion runs with the conclusion
screen already opening. A server credit (`stateSync.applyServerWrites`, `state-sync.js:372-418`: Finish's
answer, a sync's or a door unlock's credit) runs the other way round: the `serverGlobals` first (`:385-395`;
an ending global's music entry fires here), then each `serverCompletedTasks` id through
`applyServerCompletedTask` and `_completeTaskLocally` (`:397-407`, `objectives-manager.js:955-957`, `:980`),
which emits the toasts and `objective_task_completed:<id>`, and only then `serverMissionConcluded` through
`applyServerMissionConcluded` to `handleMissionConcluded` (`:409-416`, `objectives-manager.js:965-976`). So
on Finish a listener on the conclusion task's completion runs **before** the conclusion screen. A `bond_visualiser` screen opens at once over anything, an open chat or minigame
included; only a `success` screen waits for idle (`ui/success-screen.js`). On
the default `safetynet` credits theme that first header reads "MISSION COMPLETE", and two more places say it:
a credits entry with no `headerText` resets the header to the default "MISSION COMPLETE // AUDIO INTEL"
(`nextCreditsText` and `creditsHeader`, `music/credits-theme.js:144-166`), and on `safetynet` the footer
ticker is the built-in "MISSION COMPLETE … ENTROPY CONTAINED … WELL PLAYED, AGENT"
(`music/bond-visualiser.js:244`; the theme's `overlay()` returns null, `credits-theme.js:56`), which only a
scenario-level `creditsOverlay.ticker` replaces (`credits-theme.js:117-133`, `bond-visualiser.js:1506-1541`;
`README_scenario_design.md:216`). So any case with `strict` or `costly` stakes needs all three: (1)
`bondVisualiserOpts.headerText` on the conclusion screen, neutral ("CASE CLOSED"); (2) a neutral
`headerText` on **every** credits music entry the case can fire, win or loss ("CASE CLOSED", "MISSION
FAILED"); (3) a `creditsOverlay.ticker` with neutral lines (none of "COMPLETE", "SUCCESS", "WELL PLAYED"),
or the `cyber` theme, whose overlay replaces the ticker and whose heading is "INCIDENT REVIEW"
(`credits-theme.js:84`). `cyber`'s fixed STATUS row reads "COMPLETE" (`:89`); that is accepted because it
labels the review as done, not the mission as won, and it is a status field, not the header or ticker the
rule checks. DL9(h) checks all three. **On reload**
after the end, `main.js:229-239` replays `handleMissionConcluded(aim, { replay: true })` on `game_loaded`.
When the conclusion screen brings no credits of its own, the replay rebuilds them from the saved globals
(`window.endingReplayOptions`, `music/scenario-music-events.js:68-86`, through `replayEndingEntry`,
`music/closing-sequence.js:138-149`, which picks the first credits entry whose condition holds, as the live
pick does) and starts that entry's track (`startEndingReplayMusic`, `music/scenario-music-events.js:147`). The rebuilt options override
`bondVisualiserOpts.headerText` (`objectives-manager.js:1461-1467`), so a lost case reopens on its loss
credits under the loss entry's header ("MISSION FAILED"), not the conclusion screen's "CASE CLOSED". The
engine already does this; nothing in Phase 10 builds it. The conclusion screen's neutral header still
matters for the live run, where it shows before the credits entry fires.

**The credits when the conclude request is not recorded.** A credits entry's `/conclude` that gets no
answer still rolls the credits (`music/scenario-music-events.js:348`, `openCredits(offlineEndingOptions)`),
retries in the background every 30 s and toasts "Mission result recorded." when the server answers. Today
`offlineEndingOptions` (`music/conclude-mission.js:95-113`) replaces a "MISSION COMPLETE" credits line with,
or puts first when there is none, `OFFLINE_TITLE` = "MISSION COMPLETE: NOT YET RECORDED" (`:23`, `:111`),
so a lost case that goes offline says MISSION COMPLETE, and so does every other mission's offline loss.
P10-OT fixes this at its source, **held until AP-3 is approved** (`APPROVAL_LOG.md`): it changes what every
mission's offline credits say (`conclude-mission.js:23`, `:103`, `:111`, through
`music/scenario-music-events.js:348`), an engine-wide change that invariant 9 lists only as pending the
user's approval: `OFFLINE_TITLE` becomes the neutral "RESULT NOT YET RECORDED", used for
every mission, win or loss, by both branches of `offlineEndingOptions`; the header (`OFFLINE_HEADER`,
"RESULT NOT YET RECORDED // WILL SYNC"), status, note and retry are unchanged. With it, no offline ending
can say "MISSION COMPLETE" except through a credits line the scenario itself writes. That line is the
author's own: DL9(h) checks headers, `headerText` and the ticker, and does not read credits lines. The
scenario needs nothing extra for the offline case. **If the user declines AP-3**, P10-OT is not built and
DL9(h) still asks nothing about the offline credits: the offline title is an engine string the author cannot
change, so a lost strict or costly case that goes offline says "MISSION COMPLETE: NOT YET RECORDED" until
the retry records it, an accepted rare case (§12 risk 15).

**Back-compat:** new case labels only. `show_end_screen` is unchanged.

### 5.5 S21 — The deduction runtime

**File:** new `systems/deduction-runtime.js`. Installed by `core/game.js` beside the triggers, under the
opt-in contract of §4.10: with no `social.deduction` the installer returns `null` before any
`dispatcher.on`, `window` write, DOM node (the two aria-live nodes included), global write or `import()`,
and `window.deductionRuntime` stays `undefined`. With it, the handle is exposed on
`window.deductionRuntime`. The module, and every module it imports, does nothing at import time beyond
defining exports. It imports `social-deduction.js`, `deduction-strings.js`, `global-writer.js` and
`social-intel.js` statically (none of them is copied by an existing test, and `core/game.js` already loads
`social-intel.js`; each is added to every test harness that loads the runtime, whether it copies files into
a temp folder or rewrites static imports to `data:` stubs), and loads the board starter with `import()`.
It runs actions through `window.applyActions`, which already exists, and adds no static import of
`apply-actions.js`. **Idempotent:** the handle is kept on
`window.deductionRuntime`; a second install calls the first handle's `uninstall()` before attaching, so no
listener is ever doubled (as `watchReadinessGlobals` guards itself, `systems/social-intel.js:133-137`).
The tamper default, the close-hint default and every runtime toast come from
`deductionStrings(deduction.strings)` (§6.3).

```js
export function installDeductionRuntime({ scenario, dispatcher, api }) // -> runtime | null
    // api: the route client (§5.14), injectable so node tests pass a stub with the answer shapes of §5.14
runtime.recordVerdict(suspectId, value, kind, { source })   // async -> { recorded, outcome?, reason?, pending? }
runtime.claimCell(factId, { via, id })                      // async: posts deduction/fact; on granted, runs
                                                            //   applyActions([{ type: 'grant_fact', fact, entry }]),
                                                            //   which merges the entry, then grants (§4.2)
runtime.claimRoute(options, n)                              // async: maps the caller's options to { via, id }
                                                            //   (§5.5 claim table), writes ded_pr, posts
                                                            //   { via, id, n } with no fact (a route form, §4.1);
                                                            //   grants each entry of the answer's facts
runtime.close({ source })                                   // async: posts deduction/close
runtime.finishDebrief()                                     // async: posts deduction/finish (Finish)
runtime.retryCall()                                         // async: posts deduction/retry { choice: "retry" }
runtime.declineRetry({ show })                              // async: posts deduction/retry { choice: "decline" },
                                                            //   merges the reveal, then shows the debrief; `show: false`
                                                            //   (the concluded branch only) skips the view and the launch
runtime.tamper(factIds, { text, emptyText, source })        // -> faded fact id | null (browser only)
runtime.doFavour(suspectId)                                 // async inside; callers never await it; posts deduction/favour
runtime.grantFact(factId, { source, npcId })                // the grant with the "Noted" toasts (for #grant_fact);
                                                            //   a cell goes through claimCell first; the options go on to social-intel's grantFact
runtime.setMark(suspectId, mark, { profile, because })      // used by the board
runtime.markSeen()                                          // the board calls it on close: writes ded_seen:<fact> = true for each held clue fact not yet seen
runtime.submitFinal()                                       // board final call: one deduction/close carrying every mark
runtime.reconcileKOs()                                      // §5.5 "Knockouts": new; reads isNPCKO after the
                                                            //   engine's silent reload path (restoreHostility, redropPending)
runtime.getState()                                          // { case, truth, held, decidable } for the board and the bridge;
                                                            //   case is the server's client view; truth is null until disclosure
runtime.openDebrief()                                       // shows the retry panel (when due) or the debrief:
                                                            //   in the open board, else by launching the board
runtime.uninstall()
```

**Runtime and board.** The board is the only view; the runtime owns every write. When the runtime must
change what an open board shows (after `close()`, `submitFinal()`, `retryCall()`, `declineRetry()`, or
from `openDebrief()`), it looks at the current minigame (`window.MinigameFramework.currentMinigame`, as
the `busy()` check in `ui/success-screen.js` does): if it is the intel board with `mode ===
'deduction'`, it calls the board's one hook, **`showView(view)`**, with `view` one of `'board'`,
`'retry'`, `'debrief'`; otherwise it goes through `openDebrief()`, which waits until no minigame is open
and then launches the board with that `view` (§6.1; never at once, close step 3). The board never
re-renders itself after calling `submitFinal()`, `retryCall()` or `declineRetry()`: the runtime's
`showView` (or launch) does it, once. A board opened with no `view` while the case view says closed and
not finished (the case-file object, a reload) picks its own: `'retry'` when the case view's `retry` is
`due`, else `'debrief'`; so no route shows the debrief past a due retry. The stub shape for
the two parallel packets (P10-U2's and P10-H2's tests): a runtime stub with `setMark`, `submitFinal`,
`retryCall`, `declineRetry`, `getState` and `finishDebrief`, and a board stub with `mode` and
`showView(view)`.

**Talking to the server.** Every call that needs the truth goes to one of the six routes of §5.14 through
the runtime's route client (`api`, a thin wrapper over the existing `ApiClient.post` of `api-client.js`).
`ApiClient.post` returns the JSON and applies nothing (only `ApiClient.unlock` applies server writes), so
the route client does what `unlock` does: it takes `clientTs = window.stateSync.nextClientTs()` at
dispatch and, on every 2xx answer (a stored replay included), calls
`window.stateSync.applyServerWrites(answer, clientTs)` before it resolves, so the answer's
`serverGlobals`, `serverCompletedTasks` and `serverMissionConcluded` are applied, in dispatch order against
any later sync, before the caller sees the answer. Each answer carries `case`, the client view of the case record (§5.14), which the
runtime keeps in memory and hands to the board; and may carry `effects`, a list of `{ token, actions }`
that the runtime runs through `window.applyActions` in order, writing `ded_ran:<token>` as each starts (a tamper effect writes it after its `syncConfirmed()` wait, and a token already waiting or running is not started twice).
An effect whose token is already marked is skipped. Every effect but one kind repeats harmlessly if a
reload replays it before its mark reached the server; a `deduction_tamper` does not (a second run would
fade a second cell). So for an effect that holds a `deduction_tamper`, the runtime awaits `window.stateSync.syncConfirmed()` (the state before the mark), then writes the mark, then runs the effect; `writeState` calls `stateSync.sync()` for the mark before the fade's writes, and sends stay in order, so the server never gets the fade without the mark. A reload during the wait finds the effect not yet marked, and the bootstrap's replay runs it once. A set of tokens in progress makes two overlapping runs of one token (a repeat answer during `game_loaded`'s wait) run it once. A reload after the mark lands but before the fade's own delta lands leaves the effect marked, pruned and never run: a tamper effect is **at most once**, the safer direction for a teaching game, and §11.3 and risk 26 say so. The fade's two globals (`ded_faded:<f>` and `deduction_faded_<f>`) go out in one `writeGlobal` batch (one delta), after the mark's (state-sync runs stay in order), so the fade is all or nothing. If the sync fails, the effect waits for
the next successful sync or `game_loaded`. The runtime never runs a deduction action list itself: it
never sees one.

**One ordered queue.** Every deduction request (fact, verdict, close, retry, favour, Finish) goes through
one first-in, first-out queue in the runtime, and a request is sent only when the one before it has an
answer or has failed. The call enqueues synchronously, before its first `await`, so a `verdict` action
fired by a trigger and a `verdict_close` run after it in the same action list are queued in that order.
A close (from ink, an action, `submitFinal()` or the `ded_pc` retry) is sent only when no `ded_pv`,
`ded_pf` or `ded_pr` entry is left: the queue retries those first, and if one is still unanswered, a board close
refuses with "Couldn't reach the case file. Try again." and an ink or action close stays queued as
`ded_pc`. A close can therefore never reach the server ahead of a verdict the player gave before it, so
the server never records `none` for a suspect whose call is still in flight. On `game_loaded` the queue
is rebuilt from the saved entries in a fixed order: every `ded_pf`, then every `ded_pr`, then every
`ded_pv`, then `ded_pc`; each entry's request is built from its stored value (`{ via, id }`, `{ via, id,
n }`, `{ value, kind }`), never from its key. Route claims matter most here: the actions that send them run once (a `once`
trigger whose `trig_fired:<id>` is already written, a timer, an object's `triggerOnInteract`), so a lost
claim would never be sent again.

**Verdicts.** `recordVerdict` first applies the cheap local refusals with the case view (the id is not a
suspect, the case is closed, the suspect already has a verdict, the suspect has a `ded_pv` entry) and
returns `{ recorded: false, reason }` without a request. Otherwise it posts `deduction/verdict` `{ suspect, value, kind, source }`. The server
applies every refusal rule (§5.14: unknown suspect; kind not in `verdicts.allowed`, except `ko`; case
closed; verdict already given; `when: "final"` with `accuse`, `act` or `trust`; value not fitting the kind:
`clear` only with `trust` or `final`, `guilty` never with `trust`; kind `none` only from the close), records
the verdict, grades it, and answers `{ recorded, reason?, case, outcome?, truth?, effects }`. On
`recorded`, the runtime sets the suspect's mark to match and locks it, runs the effects, and toasts:

- under `reveal: "now"`, the outcome in words from the answer's `outcome` and `truth: { status, profile }`
  ("Right call: Okafor matched the Keyholder profile." / "Wrong call: Venn matched no profile."; a right
  call given while the suspect was still undetermined: "Right call, but the evidence hadn't decided it
  yet.");
- under `reveal: "end"` (so in every `when: "final"` case), "Verdict recorded: <name>, <kind word>…"
  (§6.3), except for the final call's verdicts, which close the case at once.

**Awaited from ink.** A verdict tag or action awaits the request like `#give_item` (`processGameActionTags`
is async and awaits `giveItem`, `minigames/helpers/chat-helpers.js`), with a 5 s limit, so ink that reads
`deduction_verdict_<s>` (or, under `reveal: "now"`, `deduction_outcome_<s>`) on the next line sees the
server's value, which arrives in `serverGlobals`. The runtime writes `ded_pv:<s>` before the request
and clears it on the answer; on a failure or the limit it stays in the offline queue ("Offline and failed
requests" below) and the call returns `{ recorded: false, pending: true }`.

What the server runs at a verdict (§5.14): under `when: "anytime"`, the outcome's lists and the suspect's
own lists whose **effective timing** is `verdict` (an action's `at`, else `verdict` under `reveal: "now"`
and `close` under `"end"`), as token `v:<s>`; a `wrong_guilty` adds to its private `wrongCount`, and each
escalation step reached runs once per timing half (`e:<n>:v` for its verdict-timed actions) on the same timing rule. A `trust` verdict on a guilty suspect
is `missed_guilty` and does not add to `wrongCount`; on an innocent it is `right_clear`, so an
`onRightClear` action with `"at": "verdict"` runs at the verdict under either `reveal` (the "Speak up"
pattern: the stake sets a global a timer's `cancelOnGlobal` reads). Under `when: "final"`, the verdict is
recorded and nothing runs; grading, outcomes and stakes all wait for the close. A report or the final call
can name several suspects (fixture B names one or more, then closes).

If every suspect now has a verdict and the case is open, the runtime shows `closeHint` once (`ded_hint`)
and waits. It never closes by itself (§3.8). A strict case is always `when: "final"` (DL9), so no single
verdict can end it.

**Knockouts opt-out (`verdicts.knockouts: "fight"`, m08 slice 1).** The default, `"verdict"` (also an absent key), is the rule below. With
`"fight"` the runtime's `koVerdicts()` is false: `reconcileKOs`, `onKO` and `onFirstPunch` do nothing, `fightGate` passes,
`standDownHostiles` returns at once, and the server's `ko_verdicts?` refuses a `ko` verdict and skips the close sweep. DL11 errors if `ko`
is in `allowed`. `verdicts.closeBeat: "story"` (validator only) exempts two story closes from DL12; see README_scenario_design.md. The guarded `#verdict_close` goes on its own line after the spoken line. Known limit: a confirm choice that diverts to a knot whose first line is the guarded close passes as a story close; authors must not do that.

**Knockouts.** The runtime listens to `npc_ko` (emitted in `systems/npc-hostile.js` with
`CombatEvents.NPC_KO`; payload `{ npcId }`).
For a suspect: `recordVerdict(npcId, 'guilty', 'ko')` whenever attacks are on, whatever `allowed` says
and under either `when` (the user's rule; DL11 requires `ko` in `allowed` when attacks are on). The event
fires after `dropNPCItems`, so a KO'd suspect's items are already on the floor. A saved KO comes
back at load with no event: `npcHostileSystem.restoreHostility(gameScenario.savedNpcHostility)` runs
during `create()` in `core/game.js`, before any room loads, and sets `isKO` for every saved KO whatever its
room (`npc-hostile.js` `restoreHostility`); the lazy loader puts a room-state KO back again when its room
loads (the room-state restore in `systems/npc-lazy-loader.js`). The engine's reload path for a KO is
those two plus `redropPending` (`npc-hostile.js:608`, called from `npc-sprites.js:188` once the KO'd
sprite is laid down), which re-drops the held items the server says never reached a room or the player.
None of them emits `npc_ko`, `npc_ko:<id>` or `item_picked_up` (a dropped item emits `item_picked_up` only
when the player later picks it up). So `isNPCKO` is already true at `game_loaded`, but no event says so,
and the runtime adds its own sweep, `reconcileKOs()`, a **new runtime method** (no engine function of that
name exists). **P10-U1 builds it** with its calls before `close()` and `submitFinal()` and as the first
step of `getState()` (the board reads `getState()` before it builds a model, and P10-H1's model builders are
pure and import nothing, so the call cannot live in them), since U1's close calls it and U1 lands first; **P10-U2 wires** its `game_loaded` and
`room_entered` listeners beside the `npc_ko` handler: every suspect with `npcHostileSystem.isNPCKO(id)` true and no verdict gets the `ko`
verdict. It runs: on `game_loaded`, on every
`room_entered`, before `close()` and `submitFinal()`, and whenever the board or debrief model
is built (through `getState()`). It is cheap and idempotent: it posts a `ko` verdict for each such suspect, and `close()` and
`submitFinal()` also send the list in their request. A KO verdict is accepted whenever the scenario has
attacks on (best effort: the server cannot see the punch). `globalVarOnKO` and `taskOnKO` (`npc-hostile.js`) are untouched. The
runtime also listens to `npc_attacked:<suspect>` with `wasFriendly: true` (the calm-to-hostile turn in
`systems/player-combat.js`) and toasts once per suspect "Knocking out a suspect counts as accusing them."
(plus "A wrong one loses the mission." in a strict case; the once-only mark is `ded_kow:<suspect>`).

**Closing** (`close()`, async). Returns if the case view says closed. `reconcileKOs()` first, then one
`deduction/close` request carrying `ko` (the KO'd suspects with no verdict) and, from `submitFinal()`,
`verdicts` (every mark as a `final` verdict). The server records them, records `{ value: 'clear', kind:
'none' }` for every suspect still unnamed, grades every verdict, and either answers `{ case, retry: "due" }`
(a retry is due; no global is written) or discloses: it writes `deduction_outcome_<s>` for every suspect,
`deduction_closed` and the outcome counts (§4.4), and answers `{ case, reveal, finishEnds }` (§5.14). The
runtime merges `reveal` into its `social` (the cells into `intelFacts`, the rest into `social.deduction`),
so the debrief model runs on the full cells (§6.2), and then calls `openDebrief()` (below): `showView`
when the deduction board is the current minigame, else the idle wait, so the board never launches over an
open chat. A launch here would end that chat synchronously (`startMinigame` ends the current minigame,
`minigame-manager.js:57-70`, and the phone's cleanup nulls `currentConversationNPCId`,
`phone-chat-minigame.js:1476`), and any fast tag after `#verdict_close` on the same line, such as an
`#unlock_door`, would then run with no NPC context and fail (`npc-game-bridge.js:86-92`). The ink route
(`#verdict_close`) awaits the request like a verdict tag. No close-time action runs here. They run from
the debrief's Finish.

**Retry** (opt-in, `stakes.retry: 1`, user 2026-10-22; DL9 allows it only with `when: "final"` and
`final` in `allowed`). The server decides it at close (§5.14): some outcome is `wrong_guilty` or
`missed_guilty`, the case's `retry` is `none`, and every such outcome comes from a `final` verdict (none
rests on a KO or a report). The board then shows a short panel before the debrief: "Some of your calls
were not right. Try again once, or see the debrief." It names no suspect and no outcome, and nothing
outcome-based has been written. "Try again" (`retryCall()`) posts `deduction/retry` `{ choice: "retry" }`:
the server clears every `final` verdict, sets `closed: false` and `retry: "used"`; the runtime unlocks
those marks and calls `showView('board')`. "See the debrief" (`declineRetry()`) posts `{ choice:
"decline" }`: the server sets `retry: "used"` and discloses; the runtime merges the reveal and calls
`showView('debrief')`. **On the retry panel, the × and Escape act as "See the debrief"**
(`declineRetry()`), so the panel can never be left with the case closed and nothing open; the board routes
them through its `requestClose()` override, not `close()` (§6.1). The retry state lives on the server, so a
reload on the panel shows the panel again until a button is chosen, and never shows it after.

**Endings** (`finishDebrief()`, async). The debrief view's Finish (and the pixel × or Escape there, which
act as Finish) **closes the overlay first**, then calls `finishDebrief()` without awaiting it, so the
credits or the success screen never open over the board. From the call, the runtime sets
`window.player.disableMovement` itself, remembering the value it found, so the player cannot walk into a
chat that the credits would then cover (the pattern of `movementBefore` in `ui/success-screen.js`). It
also sets the guard `inventoryBlockedByForcedMinigame()` reads, so inventory clicks (the phone, a
case-file item) cannot open a minigame while the request runs: that guard reads only the current
minigame's `disableClose` today (`systems/forced-minigame-guard.js`), and the board is closed by then, so
it gains one check of a flag the runtime holds until the run ends
(`window.deductionRuntime?.blockingInventory`), which keeps the file import-free. The check goes **first**
in `inventoryBlockedByForcedMinigame`, before its `!current` early return: `if (deps.deductionBlocking ??
(typeof window !== 'undefined' && window.deductionRuntime?.blockingInventory)) return true;`. An in-memory
`finishing` flag makes a second call return at once while one is running. Returns unless the case view
says closed, disclosed and not finished. In this order:

0. **The engine's ending warning** (`systems/ending-check.js`). When the close answer's `finishEnds` is
   true (a task of the conclusion aim is among the tasks Finish will complete, or `onClose` sets a global
   that a `credits` or `closingCard` music entry keys on; the server works it out because only it holds
   the lists) and `window.endingCheck?.needsAnswer?.()` is true, the runtime awaits
   `window.endingCheck.confirm({ reason: 'deduction' })`. On **Keep going** nothing is sent: movement and
   the inventory guard are given back, and the runtime toasts "The case file stays open on the debrief.
   Finish it when you're ready." (§6.3); reopening the case file shows the debrief and Finish again. On
   **End the mission now** the request carries `endingConfirmed: true`. With `mission.json`
   `"endingCheck": false`, or no optional objective open, step 0 does nothing.
1. `await window.stateSync.syncConfirmed()`, so globals the browser wrote that a conclusion gate reads
   (ink's, for example) are on the server.
2. `deduction/finish` `{ endingConfirmed }`. The server runs every close-time action and task in the
   plan's order (§5.14 "Finish") and answers `{ case, settled, effects }`, with `serverGlobals`,
   `serverCompletedTasks`, `skippedTasks` (the task ids Finish skipped: the solved task of a lost case) and, when the conclusion aim concluded inside the request,
   `serverMissionConcluded`, which the browser applies as it does for a gate credit (the success screen
   follows, `objectives-manager.js`).
3. For each id in `skippedTasks` the runtime calls `objectivesManager.skipTask(id)`. It POSTs only when the page still shows the task open (`skipTask` returns before any POST for a task already completed or skipped, `isTaskSettled`, `objectives-manager.js:1037-1039`); that POST meets `skip_task!`'s "Already skipped" branch (`game.rb:6003`) before any guard, so the panel shows the solved task skipped without a reload. The runtime runs the effects in their two groups, `collected` then `onClose`. The ending global that
   rolls the credits is server-written and arrives in `serverGlobals`, so the credits' `concludeMission()`
   (`music/scenario-music-events.js`) runs only after every task has been saved and after
   `mission_failed` has been written. This order matters: a credits entry's `/conclude` concludes the
   mission on the server **without** completing the conclusion task, and emits no live `mission_concluded`
   and no conclusion screen (only a reload replays them, `main.js:229-239`), so a task Finish had not yet
   saved would stay open on a concluded mission. **Movement:** for a success-screen ending, it is given back right
   after the effects run, to the value the runtime found. When the answer sets the global a credits entry
   keys on (C's and D's `onClose`), it stays held until `window.BondVisualiser?.isOpen()` turns true (the
   credits are up) or 10 s pass (a refused `concludeMission()` shows its own alert and opens no credits),
   checked each frame, then is given back. If the credits entry's own ending check holds the ending, the
   10 s path applies and the engine's held ending owns the credits from there. When the ending comes from a
   later beat (A's altar), it is given back at once.
   Client note (W2C-9): `request()` applies `serverGlobals` before it resolves, so a credits global can start the
   credits before step 3's `skipTask` calls and effects run on the client. Those effects (a toast, a
   `remove_item`) may therefore run under the credits overlay. The server-side order is unchanged, and Finish
   still holds movement until the visualiser is up.
4. With `settled: false` (a task refused, or the conclusion gate unmet), movement and the guard are given
   back at once and the runtime toasts "The case file could not be closed yet. Open the case file to try
   again." (in a concluded mission, no toast: Finish retries on its own, see "Retry" in the concluded-mission
   paragraph below) Reopening the board shows the debrief and Finish again; the server's next Finish skips every
   recorded token but still rechecks the pending conclusion (§5.14 "Unsettled"), even when no task step is
   left, because a state sync never does. With `settled: true` the case view says `finished`, and the board shows the closed
   debrief from then on.

The browser no longer orders tasks, pre-checks or post-checks the conclusion gate, or listens for a held
conclusion task: the server holds every deduction global and runs every task, so nothing races. **The gate
is read only from the answer's `settled`.** Nothing in the browser infers it from a toast, an alert or a task
event: the client's `skipTask` drops a skip answer's `warning` unseen (`objectives-manager.js:1062-1065`),
and a completion after that skip gets no warning at all, so a missing "Not Yet…" proves nothing. **Event
order at the end.** It depends on the path. On the client's `completeTask` POST path,
`handleMissionConcluded` runs first: it emits `mission_concluded` and opens the conclusion screen, and only
then do the task's toasts, `objective_aim_completed` and `objective_task_completed:<id>` follow
(`objectives-manager.js:889-891` before `:935`). Finish's answer, like any server credit, goes through
`stateSync.applyServerWrites` (`state-sync.js:372-418`), which runs the other way round: the `serverGlobals`
first (`:385-395`, where an ending global's music entry fires), then each `serverCompletedTasks` id
(`:397-407`, through `_completeTaskLocally`, which emits the toasts and `objective_task_completed:<id>`), and
only then `serverMissionConcluded` (`:409-416`, `applyServerMissionConcluded` to `handleMissionConcluded`).
So on Finish a listener on the conclusion task's completion runs before the conclusion screen opens. A `bond_visualiser` conclusion screen opens at once over anything (an open chat, the
debrief's board if it were open); only a `success` screen waits for idle. So the runtime keys nothing on
`objective_task_completed:<conclusion task>` and assumes neither order;
Finish closes the board before its request for this reason. On load
with the case closed and not finished, the runtime calls `openDebrief()` once the game is loaded
(`game_loaded`, the pattern of the reload handlers in `main.js`). `main.js` registers
`endingCheck.restoreHeld` on `game_loaded` before `core/game.js` `create()` installs the runtime, so a held
ending is restored first.

**The debrief, once.** `openDebrief()` picks the view (`'retry'` when the case view's `retry` is `due`,
else `'debrief'`). When the board in deduction mode is the current minigame, it calls that board's
`showView(view)` and launches nothing ("Runtime and board"). Otherwise it waits for the success screen's
rule, **1 s of continuous idle polled every 250 ms** (`IDLE_MS`, `POLL_MS` and the idle loop in
`ui/success-screen.js`): idle means no
minigame is open (the `busy()` pattern of `ui/success-screen.js`), **the credits visualiser is closed**
(`window.BondVisualiser?.isOpen()`, `isOpen` in `music/bond-visualiser.js`; it is not a minigame, so `busy()` alone
misses it, and on a reload between the conclusion and Finish `main.js` replays it), **the engine's
ending-check modal is not showing** (`#ending-check-overlay`, `ENDING_CHECK_ID` in `systems/ending-check.js`;
also not a minigame) **and no delayed event
mapping is pending** (no inner map of `window.npcManager?._delayedMappings` holds an entry; the outer map
keeps an empty inner map per NPC after a fire; `_delayedMappings` and `_scheduleDelayedMapping` in
`npc-manager.js`). A pending mapping checks
only `currentMinigame` when it fires, and its `person-chat`, `video-call` and `phone-chat` branches each end the open minigame and launch 500 ms later, which would
end a board launched in that gap (the conversation branches of `_handleEventMapping` in `npc-manager.js`); the 1 s of continuous idle covers the
500 ms after the entry is removed. Any busy poll restarts the second. Then it opens the board with that
`view` through the launch registry (S24, §6.1): `const { startRegisteredMinigame } = await
import('./minigame-registry.js')`, then `startRegisteredMinigame('case-file', { minigameData: { mode:
'deduction' } }, { view })` (a lazy import, so §10.2's static-import list is unchanged). A board opened by
`#trigger_minigame` or `openMinigame` is a minigame like any other, so this rule covers those routes
unchanged. A flag stops a second launch while one is waiting or showing; it clears when the board closes,
so a panel or debrief closed without finishing can be launched again by the case file or a reload.
`openDebrief()` waits while `window.playerIsKnockedOut?.()` is true, and clears its flag when the launch
does not leave a deduction board as `MinigameFramework.currentMinigame` (`startMinigame` returns null while
the player is knocked out).

**A concluded mission with the case closed and not finished.** Once the mission has concluded, the
visualiser is opened with `missionOver` (`objectives-manager.js:1459`): its × becomes EXIT MISSION,
the flag is never unset (`music/bond-visualiser.js:150`, `:2112-2114`), and it sits above every minigame
(`css/bond-visualiser.css:26`, z-index 99999, against 1500 for the minigame layer). A concluded game also
reloads straight into it (`main.js:229-239`). So the idle rule's "the credits visualiser is closed" never
comes true, and a board launched under it would never be seen. The case reaches this state only when the
mission concluded outside Finish: a credits entry or a later story beat fired while the case was closed
and its Finish not yet settled (a Keep going, an unsettled answer, a failed request, or a reload between
close and Finish). The rule: the runtime counts the mission as concluded when any of three holds:
`window.breakEscapeConfig?.missionConcludedAt` was set at install; it has seen `mission_concluded` since;
or `window.BondVisualiser?.isMissionOver?.()` is true (`music/bond-visualiser.js:2303`, true once the
visualiser has been opened with `missionOver`, `:2113-2114`). The third is the live signal for a credits
entry's conclusion, which emits no `mission_concluded`: its conclude path (`music/scenario-music-events.js:338-357`)
opens the credits with `missionOver: true` (`:328`) once the server agrees or the request goes offline, and
opens nothing when the server refuses; nothing sets `missionConcludedAt` in a live session (it is written
only into the page, `show.html.erb:241`, and read at `main.js:231` and `systems/ending-check.js:73`). The
only two openers with `missionOver` are that path and `handleMissionConcluded` (`objectives-manager.js:1459`),
so the method is true exactly when the mission has concluded or offline-concluded on this page (an offline conclude is one the server has not recorded). It is an existing engine method:
no engine file changes, and P10-U1 owns the check. No event announces it, so while the case view is closed
and not finished (on install, after close, after a Keep going or an unsettled Finish) the runtime polls it
every `POLL_MS` (250 ms): inside `openDebrief()`'s idle loop while that is waiting, else on its own
interval, which stops once the case is finished or the runtime uninstalls. In a concluded mission, with
the case view closed, disclosed and not finished, `openDebrief()` launches nothing and does not wait; it
calls `finishDebrief()` instead (on `game_loaded`, on `mission_concluded`, or on the poll's first true,
whichever comes first), with step 0 skipped (the mission is already over, so there is nothing to keep
going to). With the case view closed and its `retry` `due` (not yet disclosed), the retry panel is never
shown either: the runtime calls `declineRetry()` without showing a view (it posts `{ choice: "decline" }`
and merges the reveal; the call is `declineRetry({ show: false })`, which skips `showView` and any launch,
so it cannot route through `openDebrief()`), then Finish as above. The player loses the retry with the debrief, because
the mission is already over. **Retry.** In a concluded mission a Finish that fails (a network error, a
non-2xx answer) or answers `settled: false` is retried with no toast, because the visualiser sits above
every minigame and cannot be closed, so "open the case file to try again" cannot be followed. The retry
uses the conclude's cadence (`queueConcludeRetry`, `conclude-mission.js:150-185`): every 30 s and on the
window's `online` event, one request at a time, stopping once an answer says `settled: true` or the runtime
uninstalls. This matters most after an offline conclude, when the Finish request fails for the same
reason. A Finish cut off by EXIT MISSION (a navigation) is recovered only by a reload of that game
(accepted). The guard flag that stops a second Finish while one runs is shared by the board's Finish and
this branch. Finish records the outcome and runs the close-time actions
and tasks as usual; when its answer sets a credits global, the credits entry's `/conclude` answers
`alreadyConcluded` and the visualiser reopens on that outcome's credits over the one already showing (the
same path a credits entry takes on a concluded mission today). Movement is given back at once, because
the visualiser is already open. The debrief view itself is not shown in this case: the lesson is lost,
the record and the credits are not. A mission that concluded with the case still open (never closed)
changes nothing here: the case stays open and its board is not launched.

**Tampering.** `tamper(facts)` picks the first fact that is neither held nor already faded, writes
the public `deduction_faded_<fact>` = true (the global trigger conditions and ink read) and the runtime's own record
`ded_faded:<fact>` = true, both through `writeGlobal` before one `sync()`, so they go in the same delta.
The runtime reads `ded_faded`; on install it repairs any disagreement (either one true makes both true), so
the server's claim check, the gates and the board never disagree after a lost flush. It toasts `text` (else `tamperText`, else the
§6.3 default, which names the cell from the faded fact's suspect and slot: "Someone has been at the
evidence: <name>, <slot label>. It may turn up elsewhere."), shown with type `warning`, and returns the id.
With nothing left to fade, it logs, toasts `emptyText` if the action gives one, and returns null. Each fact
of the list already held when it runs gets `ded_saved:<fact>` = true (once), for the debrief. A tamper after close is recorded for the debrief and changes nothing else.

**Favours.** `doFavour(s)` (async): returns unless `favours[s]` is configured in the public view and `s`
is not in the case view's `favours`. Posts `deduction/favour` `{ suspect }`. The server checks the favour
(§5.14), earns every cell of `s`, writes `deduction_favour_<s>`, runs `reward` (if any) whatever the truth
and, if `s` is guilty, `onBackfire`, through the action split, and answers `{ case, facts, effects }`. The
runtime merges the facts, grants them through `grantFact` (one note per fact, and one toast for the batch,
as `grant_facts` shows it, with the place "<name>'s favour"), then runs the effects: the server puts the
`remove_item` of `favours[s].item` first (the existing action, key `item`, unchanged; any wait for a
minigame to close is the runtime's own, before it), then the reward's and the backfire's client effects.
**Re-removal:** the runtime listens to `item_picked_up:*` itself (the triggers module installs nothing
when `triggers` is empty and is not one of the runtime's imports, so there is no hook to share). For a
suspect in the case view's `favours` whose `favours[s].item` id matches the payload's `itemId`, it removes
the item (the same `remove_item`, key `item`). The restore's pickup arrives after install, which runs
before `processInitialInventoryItems()`, so a removal lost to a reload or a `pagehide` flush is made good;
any later pickup of a favour item is removed too, which is right because the item was handed over.

**The nudge.** On `intel_collected` for a clue fact (payload `{ id }`, emitted in `social-intel.js`), when
`nudge` is true and the case is open: for each suspect without `ded_nudged:<s>` that has no verdict and is
now decidable, toast "You have enough to decide about <name>." then the line for `decidedBy` ("Check the
counts." or "Check what's on their card.", §6.3), as one message (title "Case file"), and set
`ded_nudged:<s>`. When that suspect already has a guilty or clear mark, the message adds "Check your mark
against the profiles." after the how line. With the nudge it writes `deduction_decidable_<s>` = true
(only when `nudge` is on). A judged suspect (a KO'd one included) is never nudged, and nothing is nudged after close.
**While a chat is open only the toast waits**: `deduction_decidable_<s>` is written at
once (so an open chat that reads the global, §7.4, sees it in the same conversation), and `ded_nudged:<s>`
is set to `"pending"` while the toast waits, then to `true` once the toast has been shown, which happens
when the chat closes or on `game_loaded`. There is no separate list of held nudges. A reload with a
nudge held finds `"pending"` and still shows it.

**Announcements.** `deduction-runtime.js` owns two visually hidden nodes, a `role="status"` /
`aria-live="polite"` one and a `role="alert"` one (the first-punch warning, "could not be closed yet"),
created on install and removed on uninstall. Every runtime toast also calls `announce()`, which sets the
matching node's text. A nudge's toast (not its global) is held while a chat is open and shown when it
closes or on the next `game_loaded` (`ded_nudged:<s>` = `"pending"`, "The nudge" above). The nodes are
created only once the install gate has passed (§4.10), so a scenario without `social.deduction` gets none.
The first-punch and close-failure toasts are type `warning` and stay 10 s.

**Persistence.** The case record is the server's (`player_state['deduction']`, §5.14), and the browser
gets its client view in the bootstrap (`deductionCase`), with the earned cells' entries, the skeleton,
`deductionReveal` once disclosed, and `deductionEffects` (issued effects whose tokens the browser has not
marked). The runtime's own globals of §4.5 (`ded_hint`, `ded_mark:<suspect>`, `ded_nudged:<suspect>`,
`ded_kow:<suspect>`, `ded_seen:<fact>`, `ded_faded:<fact>`, `ded_saved:<fact>`, `ded_ran:<token>`,
`ded_pv:<suspect>`, `ded_pf:<fact>`, `ded_pr:<via>:<id>:<n>`, `ded_pc`) go through `writeGlobal` and sync as per-key deltas; a `null` value
deletes the global. The runtime reads them on install, so a reload resumes. **On `game_loaded`** it runs
`deductionEffects` (so an answer lost to a reload or a `pagehide` still has its effects: the hostile still
appears), retries the offline queue, and calls `openDebrief()` when the case is closed and not finished;
the board picks `'retry'` when the case view's `retry` is `due`, else `'debrief'`. Nothing in the runtime
holds a timer except the debrief's idle wait, the 5 s verdict limit and Finish's wait for the credits.

**Offline and failed requests.**

- A verdict that fails or passes its 5 s limit stays as `ded_pv:<s>` (`{ value, kind }`); the runtime
  toasts "Your call is noted; it will be filed when the connection is back.", locks the mark, and retries
  after each successful `stateSync` sync and on `game_loaded`, through the ordered queue. A retry that
  reached the server before is a repeat (§5.14 "Repeats"): the same value and kind replay the stored
  answer, which the runtime handles as a first answer (marks and locks, runs the still-unmarked effects,
  applies the globals). A refusal (a different stored verdict, or the case closed) clears `ded_pv:<s>`,
  sets and locks the mark from the answer's `case` when it holds a verdict for `s` (else unlocks it, the
  local refusal path), and toasts nothing further.
- A cell claim writes `ded_pf:<fact>` (`{ via, id }`) synchronously **before** its request, as a verdict
  writes `ded_pv`, and clears it on any answer, granted or refused; so a once-only `#grant_fact` line
  followed by a reload or a tab close before the answer is retried on `game_loaded`. The fact shows only
  once the server answers.
- A route claim writes `ded_pr:<via>:<id>:<n>` the same way, synchronously when it is enqueued, and clears
  it on any HTTP answer except a network failure, a 5xx or the format conflict; a refusal (`granted:
  false`) clears it too, so a claim the server will never accept does not block every close. It is retried
  after each successful sync and on `game_loaded`, and a repeat is harmless (an earned cell replays its
  entry, §5.14 "Repeats").
- A close from ink or an action writes `ded_pc` when it is enqueued (synchronously, before any await, so a tab closed while it waits behind a verdict does not lose it) and is retried the same way until the
  server answers; a repeat close gets the current case (§5.14 "Repeats").
- The board's close, retry, favour and Finish that fail leave the case as it was on the server; the board shows the
  "could not be closed yet" line (Finish) or "Couldn't reach the case file. Try again." (the others), and
  the player tries again. All six routes are idempotent, so a request that reached the server but whose
  answer was lost replays the stored result.
- A 403 or a format conflict is handled as `state-sync.js` handles it today.

**Cells and the answer key.** The browser never has the truth before disclosure (§4.10 invariant 10). It
holds the skeleton, its earned cells and the public counts, which is enough for the board, the nudge and
`deduction_decidable_<s>` (§5.1 "Held cells are enough"). A client-claimed grant of a cell (§4.2) goes
`grantFact` → `claimCell` → `deduction/fact` → `applyActions([{ type: 'grant_fact', fact, entry }])`
(the exported path that merges the entry into `social.intelFacts` and then grants; `mergeEarnedFactEntries`
is private to `apply-actions.js` and `inventory.js`, and no new export is added). The favour's facts and
the reveal's cells merge the same way: a `grant_fact` with `entry` per fact, or for the reveal a plain
merge into `window.gameScenario.social.intelFacts` with no grant. The "Noted" toast comes a round trip
late and nothing waits on it.

**Where a claim's route comes from.** `grantFact` learns `{ via, id }` from its caller, one row each:

| Caller | `grantFact` options | Claim |
|---|---|---|
| ink `#grant_fact:<f>` (chat helpers) | `{ npcId }` | `{ via: 'npc', id: npcId }` |
| an object's `triggerOnInteract` `grant_fact` (`interactions.js` passes `source: 'object_interact', objectId`) | `{ source: 'object_interact', objectId }` | `{ via: 'object', id: objectId }` |
| a timer's `grant_fact` (`scenario-timer-dispatcher.js` passes `source: 'timer:<id>'`) | `{ source: 'timer:<id>' }` | `{ via: 'timer', id: '<id>' }` |
| a `triggers` entry's `grant_fact` (the triggers module passes `source: 'trigger:<id>'`, §5.2) | `{ source: 'trigger:<id>' }` | `{ via: 'trigger', id: '<id>' }` |
| the OSINT and mail callers | `{ source: 'osint' }`, `{ source: 'mail' }` (P10-U1 also owns the one-line change in `minigames/mail-client/mail-client-minigame.js:1233`, which passes `{ source: highlight.id || 'highlight' }` today) | `{ via: 'osint' }`, `{ via: 'mail' }`; the server matches these two on `via` alone (they carry no `id`) |
| the route form of a shipped action (`{ "type": "grant_fact", "route": <n> }`, or `grant_facts` with `route: <n>`, §4.1 "Room and NPC data in a case"), from any caller above | the caller's options and the action's `route` number, no fact id | `runtime.claimRoute(options, n)` maps the options through this same table (the single mapping; P10-E passes the options unread) to `{ via, id }` and posts `deduction/fact { via, id, n }` with no `fact`, then grants each entry the answer carries. Options that map to no row (`event_mapping`, `object_interact` without an `objectId`, `interaction_warning`, `esd_minigame`, `wearable`) log once and post nothing. P10-E's two cases call it when `route` is a number; with no runtime installed they log and do nothing, which a scenario without a case never reaches |
| a server effect (`deduction_server`) | entry already merged | no claim |

`applyActions`' `grant_fact` and `grant_facts` cases pass their `source` and the action's `objectId`
through to `grantFact` (today the case passes `{ source }` only, `apply-actions.js:238-242`; P10-E), and
P10-U1's cell branch in `grantFact` parses the options into the claim (a `source` of `timer:<id>` or
`trigger:<id>` splits on its first `:` only, so an id holding `:` stays whole). Any other caller gets no claim and
the cell is not granted (logged). Each `via` has a node case. A server-earned cell (`revealsFacts`, a flag reward, a feed post)
arrives in the answer that earns it, as any earned fact does. `getState().truth` is null until disclosure;
the runtime calls `truth`, `grade`, `gradeVerdict`, `settlingFacts` and `deciders` only on the
reveal-merged cells in the debrief, and a unit test with a spy on the module asserts it (T10).

**The solved task.** `stakes.solvedTask` is completed or skipped only by the server, at Finish
(`skip_task!(trusted: true)` on a lost case, §5.14). It joins the server-completed-only set (the
derivation's deduction branch, §5.14), so the browser's own completion or skip of it is refused; DL14 also makes it an
error for any ink `#complete_task`, mapping `completeTask`, `taskOnKO` or `complete_task` action to name
it, as a second line of defence.

**Back-compat:** nothing is installed without `social.deduction` (§4.10). The `npc_ko`, `npc_attacked:*`,
`room_entered*`, `game_loaded`, `intel_collected` and `item_picked_up:*` listeners are attached only by an installed runtime.

### 5.6 Losing a route: authored gating, no runtime re-lock

**Decision:** no re-lock. A door or object's lock state lives in four client places plus the server
(`doorSprite.doorProperties.locked`, `gameScenario.rooms[id].locked`, `window.rooms[id].locked`,
`gameState.unlockedRooms`, and the server's unlock record), and nothing reverses an unlock today
(`systems/unlock-system.js:667` and onwards only unlock). A lost route is a global the route reads:

- **An ally's help** (fixture A's archive code): Venn's ink gives the code only while `!ded_a_ally_lost`;
  `lose_ally` sets it and she leaves. The cloakroom note still has the code.
- **A clue source** (fixture D): the trigger's `condition` reads `!globalVars.deduction_faded_<f>`, or
  the ink checks the same variable.
- **A source that is moved away** (fixture A's cloakroom coats): a `cost: true` `set_global`
  (`a_lodge_suspicious`) that the coat triggers' `condition` reads.

- **A door route that closes** (any fixture): a gate door (`systems/door-gates.js`; `gate.playerMayPassIf:
  "<global>"` on the door entry) bars the player from a global while it is false, with no engine change and
  without touching the room's lock or `unlockedRooms`. `activeIf` on the gate takes an action condition.
  This is the one authored way to shut a door again; ordinary locks stay as above.

Conditions in the plan's own data (trigger `condition`, debrief note `condition`, the reads above) use the
strict action condition (`evaluateActionCondition`), not `evaluateGlobalCondition`.

DL7 checks that every `closedBy` global is declared and read by the route it names, and counts a gate's
`playerMayPassIf` or `activeIf` as a read of the `closedBy` global (inverted: the player may pass while the
route is not lost); DL9 checks that a `cost: true` global is read by a gate.

### 5.7 Harder fights: pre-placed hidden NPCs

**Decision:** no runtime spawn (`registerNPC` runs only from the lazy loader, `systems/npc-lazy-loader.js`),
and no deferral. An extra foe is an NPC placed in its room with `behavior.initiallyHidden: true` and
`behavior.hostile: { startHostile: true, ...numbers }`. The room payload reaches the browser, so name a
foe by its role, not by the suspect it stands for (`a_sanctum_horror`, not `marsh_true_form`; its
`displayName` likewise): DL32 warns when a hidden foe's id or `displayName` contains a suspect's id or
name.

**What the engine does today.** An NPC with `initiallyHidden` and `hostile.startHostile` turns hostile on
its first reveal, whether or not its room has loaded (`systems/npc-behavior.js`, `_startHostileOnReveal`
and `setNPCVisible`). `setNPCVisible` records the visibility through `npcManager` (`_npcVisibility`,
`systems/npc-manager.js`) before any behaviour exists, and applies it when the NPC registers, so a foe
revealed before its room loads is created visible and hostile with its own combat numbers. Visibility and
hostility are both saved and restored over a reload. Hidden NPCs cannot be punched
(`systems/player-combat.js`, the hidden skip).

**`reveal_hostiles { "npcs": [...] }`** calls `setNPCVisible(id, true)` for each id, then emits
`npc_became_hostile { npcId }` for it (as `#hostile` does, `chat-helpers.js`), then calls
`window.stateSync?.requestSoon?.()` once, as a KO does (`npc-hostile.js:401`): `setNPCVisible` writes the
reveal into `npcVisibility` (`npc-behavior.js:471`, exported at `state-sync.js:566-567`) but asks for no
save, so on its own an unloaded-room reveal is saved only by the periodic sync or the `pagehide` flush. It
makes no `setNPCHostile` call, so a foe already configured with `startHostile` is not turned twice. No deferral, no pending list,
no `room` key and no `ded_ph:<npc>` global exist. DL14 checks that each listed NPC has `initiallyHidden:
true` and `hostile.startHostile: true`, and puts no restriction on where the action is used.

The first build wave proves reveal-then-reload live: a foe revealed before its room loads is hostile with
a health bar on entry, and stays so after a reload both before and after the room loads. Spike P10-F1 and
P10-E's test use a bootstrap-shaped scenario (rooms' `npcs` stripped, as the server sends it). No change to
`npc-hostile.js`.

### 5.8 S17 (server and validator half) — The Ruby port

**Decision:** a Ruby port, `lib/break_escape/deduction_eval.rb` (`module BreakEscape::DeductionEval`, the
same function names in snake_case), plain Ruby with no ActiveSupport, in the pattern of
`lib/break_escape/network_model.rb`, `capture_model.rb` and `credential_model.rb` (their headers say the
validator `require_relative`s them). The server grades with it (§5.14), and the validator's
`scripts/validate_social/deduction.rb` `require_relative`s it from `lib/`, so there is one port. It is held
in step with the JS module by the shared conformance file, rather than shelling out to node. Reasons: the
validator's one node call (the dialogue lint, `run_dialogue_lint` in `scripts/validate_scenario.rb`) is
optional and skips when no node is found, and the deduction checks must never skip; the server must not
need node; and the evaluator is small (about 180 lines with the pigeonhole step), so a drift between the
two would show at once in the conformance tests that both sides run on the same JSON.

Besides the evaluator (`eval_rule`, `evaluate_suspect`, `evaluate_all`, `decided_by`, `by_count`,
`matched_clause`, `broken_clause`, `validate_rule`, `profile_satisfiable`), the port has what the server
needs: `truth`, `grade`, `grade_verdict`, `settling_facts`, `deciders` and `held_deciders`, all driven by
the conformance file. It returns `nil` on a rule `validate_rule` rejects (§5.1).

**`lib/break_escape/action_condition.rb`**: a Ruby port of the strict `evaluateActionCondition`
(`utils/global-condition.js`: `globalVars.x`, `!`, `===`, `!==`, `>=`, `<=`, `>`, `<` against a literal,
`&&`, `||`, no parentheses; a malformed condition is false). No Ruby evaluator exists today. The server
needs it for the `condition` on actions it runs itself and on `debrief.notes`. A shared conformance file,
`test/js/fixtures/action_condition/conformance.json`, keeps the two in step.

**Tests:** `test/js/validator-social-deduction-eval.test.mjs` spawns `ruby -e` (as the other validator
tests do) to run every conformance case through the port and compares with `expect`. CI fails, not skips,
when Ruby is missing (`IMPLEMENTATION_PLAN.md` §2.1), unlike the other `validator-*` tests, which skip. A
Rails minitest, `test/lib/break_escape/deduction_eval_test.rb`, runs the same file through the port with
no node; `test/lib/break_escape/action_condition_test.rb` and a node test run the condition conformance
file through both evaluators. `bin/rubocop` runs on both files before a hash is sent.

### 5.9 S22 — The board's `deduction` mode

Detailed in §6. Files: new `minigames/intel-board/deduction-model.js` (pure),
`minigames/intel-board/deduction-view.js` (board and debrief), `public/break_escape/css/intel-board-deduction.css`
(beside the board's own `public/break_escape/css/intel-board-minigame.css`); a small
dispatch block in `intel-board-minigame.js` (`SUPPORTED_MODES`, `rebuild`, `_render`, `closeResult`,
`getTestState`; found by name) that loads the deduction files with `import()` when
`mode === 'deduction'` and draws a one-line "Opening the case file…" until they arrive. The starter
passes `allowSubmit` and `view` (`startIntelBoardMinigame` in `systems/minigame-starters.js`; S24, §5.12).

**Stylesheet:** `intel-board-deduction.css` is loaded only by the board's deduction branch, or every one of
its selectors sits under the deduction root class (§4.10 invariant 3), so the other modes see no change.
Look (§6): GNF through `var(--se-font-readable)` (and `--se-font-address` for any address) at 16px or
larger, no Source Sans; the board's pixel icons for marks, not glyphs; the shared pixel × from
`this.buildCloseControl()` and no text Close or Cancel button; confirms through `pushLayer` and the shared
confirm look; suspect cards show NPC headshots through `utils/npc-headshot.js`; 2px solid borders, no
`border-radius`, shadows or gradients. The view renders inside `.ib-root` and adds no frame of its own.

**Back-compat:** the four existing modes keep their code paths, and the board file gains no static
import, so the tests that copy or read it are unaffected and pass unchanged: `social-intel-board`,
`-defender`, `-engagement`, `-indicators`, `social-influence-bar`, `social-reuse-intel-board`,
`minigame-se-close`, `minigame-text-crisp-css` (it pins the board's `h('details', { class:
'ib-slot-stuck' })`, so the dispatch edit keeps that element) and `social-lab-board-gap`. Any new
deduction text class added to the crisp-text rule's exact class list needs the fringe measurement that
`minigame-text-crisp-css.test.mjs` asks for.

### 5.10 S16, S23 — Schema and lints

`scripts/scenario-schema.json`: `social` is a closed block (`additionalProperties: false`), so it gains a
`deduction` property (closed, as §4.1); `socialIntelFact.deduction` (closed); a root `triggers` property
(array of closed objects). Declaring them in the schema is the whole job for unknown keys: the unknown-key
warning (`schema_unknown_key_warnings` in `scripts/validate_scenario.rb`) reads the schema, and an
undeclared `social.deduction` would be a fatal `❌ ERROR: SOCIAL: schema:` line. There is no
`known_top_level` list to edit. The per-object `triggerOnInteract[].type` enum (the one ending
`"lighting_dip", "grant_fact"`) gains `grant_facts` (§5.4) and the types of §5.4 that are not in it yet
(`verdict`, `verdict_close`, `deduction_tamper`, `fail_mission`, `reveal_hostiles`, `lose_ally`).
`hint` and `remove_item` are already in the enum and are not added again. `confirm_action.onConfirm` items
are unconstrained objects in the schema and need no change. P10-C1 owns it. The top-level
`triggers[].actions[].type` is an open string in the schema; DL16 owns the check of known types, read from
`scripts/action_key_table.json`.

**Hardening marks.** `test/unit/scenario_schema_test.rb` fails on any open schema location without exactly
one of `x-id-map: true|false` or `x-free-data: true`, and on a map node that carries a `^_`
`patternProperties` entry. So: `deduction.clues`, `.solution`, `.stakes.suspects`, `.favours` and
`.debrief` id maps carry `x-id-map: true` and no `^_` pattern; `triggers[].where` carries `x-free-data:
true`; closed blocks carry `patternProperties: { "^_": {} }` for author notes. That test must pass.

**Action key table (D2).** Each new action type has a row in `scripts/action_key_table.json` in the same
commit as its `case` label (`test/js/action-key-table.test.mjs`). `at` and `cost` are legal only inside
`social.deduction` action lists; the deduction lints key-check those lists themselves (the table's keys for
the type, plus `at` and `cost`). The engine-wide `check_action_keys` and its always-allowed set are not
changed, and the deduction lists are not added to `ACTION_LIST_KEY_NAMES`. DL14 and DL16 read known action
types from `ACTION_KEY_TABLE` (or the JSON file, in in-process tests), not from a hand-kept list.

`scripts/minigame-data-schemas.json`: the `case-file` additions (§4.7), and a new `shredder` entry (S25,
§5.13: `stateWrites.onComplete` a string), also keyed as `shredded_document`, because the shredder opens by
`type: "shredder"` or by `interactionType: "shredded_document"` (`systems/interactions.js`) and the
schema check matches entries by either.
**The schema has moved a lot since 2026-10-22** (68 commits, a restructure that discriminates by scene;
`social` gained `exercises`, the top level `titleScreenName` and `resumeSpawn`): P10-C1 re-reads it
just before editing, inserts by key, never by line, and runs `validator-social-schema` and the
exercise-station validator tests afterwards. `scripts/validate_scenario.rb`: the engine ending-warning lint
(`check_mission_ending_check`, which warns when a mission with optional tasks
concludes through a `missionConclusion` aim with no `#ending_check`, no `"endingCheck": true` mapping and
no opt-out) counts `social.deduction` as a warning route, because the debrief's Finish asks (§5.5 step 0). Lints in §8.
Registration in `scripts/validate_social.rb` (the block of `require_relative` lines and `AREAS` appends at
the end of the file): `test/js/validator-social-framework.test.mjs` ("each area has a stub file returning an
empty list") pins `AREAS` to exactly `Mail … Options, Awareness`, which is why `AuthenticatorDevice` was
kept out of it. **Decision:** `Deduction` is called as a separate hook, as `AuthenticatorDevice`,
`Exercises` and `DmApp` are, not appended to `AREAS`: `ValidateSocial.check` calls `Deduction.check(ctx)`
beside `Exercises.check` and `DmApp.check`, before the `social` early return, and the hook returns `[]` at
once unless the scenario has `social.deduction` or a deduction-mode board by any route (a placed
`case-file`, a `#trigger_minigame:case-file` tag, an `openMinigame` mapping), so DL20 can fire on a scenario
with no `social` block at all. Each hook returns an empty list at once when its key is absent. Only DL25
and DL26 run on every scenario; both are ⚠️ and the corpus run shows zero hits (§4.10). The pin test stays green unchanged, and P10-C2a adds a case to its own
test that the hook runs. (If a builder prefers `AREAS`, P10-C2a owns
the pin test's expected list too, §10.3.)
`ValidateSocial.check` and its `Context` gain a `scenario_dir:` keyword, passed from `validate_scenario.rb`
(§8 "Where the scenario is"). `Triggers.check(json)` is called before the `return issues unless json['social'].is_a?(Hash)` line,
beside `Exercises.check` and `DmApp.check` (the precedent: both already run there, for scenarios with no
`social` block), because `triggers` can exist without `social`. Both hooks run under
`report.run_check('social', …)` in `validate_scenario.rb`, so their findings are tagged stage `social`.
**Labels (D19):** deduction lints print `❌ ERROR: SOCIAL: deduction: DL<n>: …` (warnings `⚠️ SOCIAL:
deduction: DL<n>: …`, via `Mail.err` and `warn_`); triggers lints print `❌ ERROR: TRIGGERS: …` and
`⚠️ TRIGGERS: …`. **Exit code:** every unlisted `❌` exits 1, with or without `--strict-social` (the flag
changes nothing now), so the plan edits no strict-social block. A trigger **shape** error is a schema error
under `#/triggers`, not `#/social`, so `def self.split_schema_errors` (`validate_social.rb`) leaves it with
the other schema errors, and it fails every validator run. That is acceptable: no shipped scenario has
`triggers`.

**No known-failures entries.** The new lints are gated on the new keys (DL25 and DL26 are ⚠️ only), so the
corpus run shows no new `❌`. No entry is added to `scripts/validator_known_failures.json` for the plan's
own fixtures, which are fixed, never listed; the four `test_social_deduction_*` scenarios exit 0 with no
entry. `bin/rubocop` runs on the new Ruby files (`deduction.rb`, `deduction_eval.rb`, `triggers.rb`) before
a hash is sent. Lints DL1 to DL33 are in §8; DL30, DL32 and DL33 are owned by P10-C2a.

### 5.11 `disableAttacks` and KO

With `"disableAttacks": true` the player cannot punch (`attacksDisabled()` in `systems/player-combat.js`),
so no KO can occur and a `ko` verdict can never happen: DL11 makes `ko` in `allowed` an error there. With
attacks on, punching any visible, non-`koImmune` NPC turns it hostile and can knock it out (the punch
handler in the same file), so a suspect can always be KO'd and
the KO always counts as a verdict (§5.5): DL11 makes it an error when attacks are on and `ko` is not in
`allowed`, so the data states what the runtime will do. A `koImmune` suspect is a warning.

### 5.12 S24 — The board through the launch routes (catalogue E1)

The launch registry (`systems/minigame-registry.js`, §1) opens `case-file` through three routes: a placed
object, the ink tag `#trigger_minigame:case-file|mode=deduction`, and an eventMapping action
`openMinigame: { "type": "case-file", "minigameData": { "mode": "deduction" } }`. **Decision (catalogue §4):** the tag and mapping routes may open the deduction board **for viewing and marking**. A
handler saying "Let me see your board" is natural, and the ink route resumes the chat when the board
closes (`systems/ink-minigame-launch.js` sets `returnTo` on the opened minigame). They never carry the
final call: closing the case from a board stacked on a paused conversation would run the debrief and the
close-time stakes under a chat that then reopens. So:

- **Starter** (`startIntelBoardMinigame` in `systems/minigame-starters.js`, P10-W): `mode` is
  `options.mode || data.mode || 'recon'` (`data` is `minigameData`, which `asObjectLike` fills for the bare
  routes; `||` keeps today's edge, where an empty `mode` opens `recon`); `view` is `options.view`
  (`'board'` by default, or `'retry'`, `'debrief'`); `returnTo` passes through as today. `view` and
  `allowSubmit` are new keys in the params passed to `startMinigame`, and their absence leaves today's call
  unchanged (P10-W test: an existing recon board's params deep-equal before and after). `allowSubmit` is read **only from a placed object**: `!!data.allowSubmit &&
  !!sprite?.objectId` (a placed sprite carries its `objectId`; the wrapper `asObjectLike` builds has none),
  so a tag or mapping that sets it opens a board without the final call.
- **Runtime:** it opens the retry panel or the debrief through `startRegisteredMinigame('case-file', {
  minigameData: { mode: 'deduction' } }, { view })`, loaded with `import()` (§5.5 "The debrief, once").
- **The debrief, once** needs no change: a board opened by any route is a minigame, so the runtime waits
  for it to close, or calls its `showView` when it is the current deduction board.
- **Lints:** DL24 (error) for `allowSubmit` on either route; DL20 extended to `mode=deduction` on either
  route in a scenario with no `social.deduction` (§8).
- **Tests** (P10-W's proof, §10.1): a starter case per route through `startRegisteredMinigame` with a stub
  `MinigameFramework`: a placed object with `allowSubmit: true` passes it; the wrapped `{ minigameData: {
  mode: 'deduction', allowSubmit: true } }` passes `allowSubmit: false`; `options.mode` and `options.view`
  win over `minigameData`; `returnTo` passes through; `null` as the object with `{ mode, view }` opens the
  debrief. Plus `minigame-launch-ink.test.mjs` and the mapping-launch tests unchanged and green, and in
  P10-T0-B one bridge step that opens B's board from Nair's chat with `#trigger_minigame` (or the console
  equivalent), marks a cell, closes, and sees the chat resume.

### 5.13 S25 — Authoring notes and two lints (catalogue E2)

Docs and validator only; no engine change.

- **Authoring notes** (P10-X2, in `README_scenario_design.md` "Deduction cases"): (a) a later print of the
  same owner keys on `fingerprint_collected:<ownerId>` with `where: { objectId, identified: true }`, since
  `fingerprint_identified:<ownerId>` fires once per owner (`systems/biometrics.js`, the identified emit
  after `fingerprint_collected`); (b) every evidence item that a trigger or route names needs an `id`;
  (c) `text_file` reads re-emit on every read, so a trigger on one uses `once`; (d) a backup-recovery
  console used as a recovery route needs `network_isolated: true` set first, or a clean restore reinfects
  after 30 s (`backup-recovery-minigame.js` reads `globals.network_isolated` at restore start).
- **DL25** (⚠️, `triggers.rb`, runs on every scenario with DL26; the corpus run shows zero hits): a `triggerOnInteract` holding `grant_fact` or `grant_facts`
  on an object with `locked: true`. `triggerOnInteract` runs at the top of the interaction handler in
  `systems/interactions.js`, before any lock check, so the clue is granted on the first touch of a locked
  object ("triggerOnInteract on locked '<id>' grants '<f>' before the lock: put the evidence in
  `contents`"). The usual fix is a takeable notes item inside the container with an `item_picked_up`
  trigger.
- **Schema:** `scripts/minigame-data-schemas.json` gains the missing `shredder` entry (P10-C1), also keyed
  `shredded_document` (the shredder opens by `type: "shredder"` or `interactionType: "shredded_document"`,
  `systems/interactions.js`), so a shredded-document object's `stateWrites.onComplete` is checked.
- **Tests:** DL25 good and bad cases in `validator-social-triggers.test.mjs` (a locked container with the
  grant on `triggerOnInteract`; the same grant on the notes item's pickup trigger is clean); a schema case
  in `validator-social-schema.test.mjs` with a shredder object whose `stateWrites.onComplete` is a number
  (error) and a string (clean); P10-X2's reviewer checks (a) to (d) against the code.

### 5.14 The server's part: the case, grading and consequences

The server holds the case. The browser gets a public view (§4.1 "What the browser receives") and asks the
server for everything that needs the truth. It reuses three existing mechanisms rather than adding new
ones: server-written globals the client cannot overwrite, server-completed-only tasks, and the
`serverGlobals` / `serverCompletedTasks` / `serverMissionConcluded` answer fields the client already
applies (§1 "Status of the parts it builds on").

**Files.**

- `lib/break_escape/deduction_eval.rb` and `lib/break_escape/action_condition.rb` (§5.8).
- `app/models/break_escape/deduction_case.rb`: a concern included in `Game`, like `EarnedFacts`. It owns
  the public view and withholding, the case record, grading, the action runner and the client view. Every
  method returns at once when `scenario_data.dig('social', 'deduction')` is not a Hash.
- `app/models/break_escape/earned_facts.rb`: cells join the award set (the union below), and
  `stamp_earned_facts!` (`earned_facts.rb:28-41`) hands cell ids to `earn_cells!` before its cap (and not
  onto `earnedFacts`); in a case, `earned_fact_ids` drops cell ids from `served_feed_fact_ids`'
  contribution (`earned_facts.rb:20-23`).
- `app/models/break_escape/social_feed.rb`: in a case, `feed_answer` (`social_feed.rb:381-411`) leaves the `fact` entry out for a cell that
  `earn_cells!` did not earn (so the live answer, the bootstrap's `feedPosts` and the phone answer agree); and one call to `earn_cells!` in `reveal_feed_post!` (before its
  `save!`) for a served post whose `fact` is a cell.
- `app/models/break_escape/game.rb`, these places only: the public-view step in
  `filtered_scenario_for_bootstrap`; the `withhold_case_ties!` call at the end of `filtered_room_data`
  (`game.rb:3004`); the same call inside `client_inventory` (`:1938-1946`) and `item_for_answer`
  (`:809-817`); the `serverDeductionGlobals` memo seed and its union into
  `server_owned_global_name?` and the read-only list of `merge_global_variables!`; the sticky
  `mission_failed` branch in `merge_global_variables!` (beside the grow-only revoked-cards branch); a
  `trusted:` keyword on `skip_task!`; and the deduction tasks added to the `serverCompletedOnly`
  derivation (`completed_only_task_ids_in`). Where `scenario_data` is loaded in the request (`show`, game creation, the credit and deduction routes) each
  deduction addition is guarded by `scenario_data.dig('social', 'deduction').is_a?(Hash)`. **On the sync
  path `scenario_data` is not loaded** (`sync_state` reads the narrow row,
  `SYNC_STATE_COLUMNS` at `games_controller.rb:2821`, and `merge_global_variables!` runs on it), so every
  deduction check there reads `player_state` only: the sticky branch tests
  `player_state.dig('deduction', 'missionFailed') == true`, and `server_deduction_global_names` follows
  `server_credit_global_names` exactly (`game.rb:362-377`: memo present, use it; absent, derive only when
  `has_attribute?(:scenario_data)` and it is a Hash and `social.deduction` is a Hash, else `[]`, with no
  write), so nothing on the sync row touches `scenario_data` and a literal read of it never raises
  `ActiveModel::MissingAttributeError`. A game without a case (or one stored before the change) never gains
  a key on its first `show`.
- `lib/break_escape/deduction_routes.rb` (P10-B): *room of a route* (§8), plain Ruby, called by the claim
  check below and `require_relative`d by the validator, so the server and DL8 place a route the same way.
- Six member routes in `config/routes.rb` beside the `network/*` and `mfa/*` ones, each a thin action in
  `app/controllers/break_escape/games_controller.rb` that calls the concern and answers through
  `add_server_writes_to_answer!`, plus, in the same file: the bootstrap keys in the scenario action and
  the case-only withholding of the flag-reward `give_item` answer's item (`process_item_reward`, `:4526`; the
  `playerInventory` echo, `:509-510`, is covered inside `client_inventory`); the `withhold_case_ties!`
  call inside `filter_container_contents` (`:3723`); in the inventory `add` action, the already-held
  branch's stored-copy read (`:1466-1470`) and the case-only `add_server_writes_to_answer!` on its answer
  (`:1514-1516`); and the case-only `add_server_writes_to_answer!` on the `feed_post` answer (`:1900`); and the same case-only
  call on the two answers that carry flag rewards (`process_flag_rewards`, `:4458`): the `submit_flag` answer
  (`:2586`) and the `/unlock` object answer (`:1418`, which holds a flag lock's `rewards`). All six join the
  `around_action :with_game_lock, only: [...]` list (`games_controller.rb:116-118`): each reads and saves
  `player_state` (the case record, `globalVariables`, `objectivesState`), and the browser syncs globals
  around every verdict, so an unlocked route could save a stale copy over a `sync_state` that committed
  in between (the race the comment above that list records).

**Routes.** Every route is idempotent (a repeat gets the stored result, never a second run; "Repeats"
below) and answers `404 { error: 'no case' }` for a scenario without `social.deduction`. `case` is the
client view; `effects` is a list of `{ token, actions }` for the browser's `applyActions`.

| Route | Body | Does | Answer (besides the server-writes fields) |
|---|---|---|---|
| `POST deduction/fact` | `{ fact?, via, id }` | Earn one cell, or with no `fact` every cell of that route (below) | `{ granted, facts: { id: entry } }` |
| `POST deduction/verdict` | `{ suspect, value, kind, source }` | Record one verdict | `{ recorded, reason?, case, outcome?, truth?, effects }` |
| `POST deduction/close` | `{ verdicts?: [{ suspect, value }], ko?: [suspect] }` | The board's final call (its `final` verdicts in the same request) or a close from ink or an action | `{ case, retry?, reveal?, finishEnds? }` |
| `POST deduction/retry` | `{ choice: "retry" \| "decline" }` | Clear the `final` verdicts, or decline and disclose | `{ case, reveal?, finishEnds? }` |
| `POST deduction/favour` | `{ suspect }` | The favour | `{ case, facts, effects }` |
| `POST deduction/finish` | `{ endingConfirmed }` | The debrief's Finish: every close-time action and task | `{ case, settled, effects }` |

**The case record.** `player_state['deduction']`, created on the first deduction request, server-written
only, never accepted from a sync body, never sent whole:

```jsonc
{ "v": 1,
  "earned": ["<factId>", ...],
  "verdicts": { "<s>": { "value": "guilty|clear", "kind": "...", "at": <gameMs>,
                         "outcome": "...",            // stored at once, disclosed per §3.8
                         "decided": true, "deciders": [...], "settling": [...], "byCount": [...] } },
  "wrongCount": 0,                                    // private until disclosure
  "closed": false, "retry": "none|due|used", "disclosed": false, "finished": false,
  "missionFailed": false,                             // true once the server has written mission_failed
  "favours": ["<s>"],
  "ran": ["v:<s>", "e:<n>:v", "e:<n>:c", "c:<s>", "t:<task>", "f:<s>", "g:<cell>", "close"],
  "effects": [ { "token": "...", "actions": [...] } ] } // issued client effects, for reload
```

Bounded by authoring (at most six suspects, the declared cells, the escalation steps, the lists' tasks).
The client view, `case` (and `deductionCase` in the bootstrap), is `{ verdicts: { <s>: { value, kind } },
closed, retry, disclosed, finished, favours, outcomes }`, where `outcomes` holds only disclosed outcomes
(every suspect once `disclosed`; under `reveal: "now"`, each judged suspect).

**Earning a cell** (`deduction/fact`). A body with no `fact` is a route claim (the route form of a
shipped action, §4.1 "Room and NPC data in a case"): `{ via, id, n }`, where `via` is `object`,
`trigger` or `timer`. The server reads grant `n` of that source from `DeductionRoutes.cell_grants(scenario,
via, id)` (P10-B; the same numbering the rewrite used), takes only the cells that grant names, runs the
checks below on each, and earns those that pass; the answer's `facts` holds their entries (empty with
`granted: false` when none pass, when `n` is out of range, or when the source has no cell grants). A cell
another grant of the same source names is not earned by this claim, so each grant's `condition` keeps
its effect. With a `fact`, the cell must exist, the claimed `{ via, id }` must be one of its
declared `routes`, and that route must be open: its `closedBy` global, if it names one (a fade's
`deduction_faded_<fact>`, or a stake's bool), is not true in the stored globals. A fade therefore closes
only the routes marked `closedBy` it, and a route without one still earns the cell (§3.6). Then, per
`via`: `npc`, `npc_encountered?(id)`; `object` and `trigger`, the route's room passes
`player_reached_room?`. The room is the `room` override, else `DeductionRoutes.room_of`
(`lib/break_escape/deduction_routes.rb`, the same code DL8 uses), computed on demand from the loaded
`scenario_data`, so no memo key is stored. A `trigger` route whose room is none (an item an NPC gives up
only when knocked out, §8 *room of a route*) cannot pass, so DL30 makes it an error: a cell carried by
such an item is awarded by the item's `revealsFacts` instead, which the server earns on the inventory add
of the dropped item with no room check. `timer`, `osint`, `mail`, accepted (the last two match on `via` alone; DL30's `room` for them is for the author's own placing in DL8 and §6, the server never reads it). The favour route is granted only by
`deduction/favour`. A case that sets `stakes.wrongNameClosesTalk: true` (opt-in, default false) also refuses an `npc` claim from an NPC whose own suspect verdict is `wrong_guilty` (any guilty-valued kind; a wrong vouch, `missed_guilty`, never closes), but only once the player has been told the grade: `verdicts.reveal: "now"`, or the case disclosed (`rec.disclosed`). It reads the server's verdict record, not a client flag. Physical routes, and cells already earned (replays), stay open. The refusal is the ordinary `granted: false` answer. A refused claim answers `granted: false` and the browser logs it; an honest client
never hits it. This light check is best effort (§13.8): it stops reading
the case out of the bootstrap, not a player who forges requests. Earned ids are kept in
`player_state['deduction']['earned']` and unioned into `earned_fact_ids`, so the withholding steps and
`earned_fact_entries` treat cells like any earned fact; a separate list keeps cells out of
`EARNED_FACTS_CAP`. Server-earned routes (`revealsFacts`, a `flagRewards` `grant_fact`, a feed post) add
to the same list on the request that earns them, with a fade check of their own: they are not declared
in `routes` and carry no `closedBy`, so the award step skips a cell whose `deduction_faded_<fact>` is true.
Every earn goes through one `deduction_case.rb` method, `earn_cells!(ids)`, which applies the fade check,
adds to `earned` and (from P10-S2 on) runs `onEarn`. Its callers are the earn points: `stamp_earned_facts!`
(`earned_facts.rb:28-41`, which the item stamp `stamp_item_facts!` and the flag rewards,
`games_controller.rb:4482`, both call) hands it the cell ids before its cap; `reveal_feed_post!`
(`social_feed.rb:51`) calls it for a served post whose `fact` is a cell, just before its `save!` (the feed
earn is otherwise computed on read by `served_feed_fact_ids`, `earned_facts.rb:136-152`, which has no
point to hook); the `deduction/fact` claim; and the server's own lists. `earned` is the only place a cell
is earned, so the two older stores never hold one: `stamp_earned_facts!` diverts cell ids to
`earn_cells!` and does not also push them onto `earnedFacts` (which `earned_fact_ids` reads with no fade
check), and in a case `earned_fact_ids` drops cell ids from `served_feed_fact_ids`' contribution (they
come from `earned` instead), so a post served after its cell faded is not counted as earned on read. The
feed answer agrees: `feed_answer` (`social_feed.rb:381-411`) leaves the post's `fact` entry out (`fact: nil`) when
the fact is a cell that `earn_cells!` did not earn on this request or before (the post itself is still shown).
Because `feed_answer` builds the entry for all three callers (`reveal_feed_post!`, `feed_posts_for_client`, which
feeds the bootstrap's `feedPosts`, and the phone answer of `open_friendface_phone`), a reload and an opened phone
never ship a faded cell's entry either. A scenario without a case keeps both paths as they
are. A declared grant (a timer's
`give_item`, a `triggerOnInteract` reward) is added with `fact_source: false` (`games_controller.rb:1500-1502`)
and earns nothing, so its `revealsFacts` is never an earn route (DL30). An
award route is always closed by a fade, and DL7 counts it so. A cell named by a `grant_fact` or `grant_facts` in one of the server's own deduction lists is earned
by the server as the list runs (added to `earned`, no route check: the list is the author's), and its
client effect carries the entry (`grant_fact` with `entry`, which `applyActions` merges before it grants;
`grant_facts` with an `entries` map, merged the same way). Whenever a cell joins `earned`, on any of these
paths, `earn_cells!` runs `onEarn.<cell>` if it is authored and token `g:<cell>` is not in `ran`, through
the split, in the same request. When the cell's suspect is knocked out on the server (`npc_defeated?`, which
the KO drop path records before the drop can be picked up, `game.rb:1124-1132`), it records `g:<cell>`
and runs nothing: a sighting hook never fires for someone already down, whether or not the `ko` verdict,
which waits in the browser's ordered queue, has reached the server yet. After disclosure a cell earned later records `g:<cell>` and runs nothing, and while the case is closed with a retry due its `onEarn` is held (no token) and runs when `retry` reopens the case (milestone R1 EQ1). `onEarn` lists hold `set_global` actions only (with a `condition` each if
wanted; DL14 errors on any other type), so nothing in them is a client effect; the globals come back in the
answer's `serverGlobals`. `server_write_record` lasts one request (`game.rb:217-218`), so the answer of the
request that earns is the only one that can carry the write: every answer on an earn path calls
`add_server_writes_to_answer!` (`game.rb:256-268`). Those are the inventory add answer, the `feed_post`
answer (`games_controller.rb:1900`), and the two flag-reward answers, `submit_flag` (`:2586`) and the
`/unlock` object answer (`:1418`); each calls it only in a case, so other scenarios' answers are
byte-identical. P10-U1's `inventory.js` hunk passes the add answer to `stateSync.applyServerWrites`, its
`api-client.js` hunk does the same for the `feedPost` answer when it carries server writes, the `/unlock`
answer already reaches it (`api-client.js:129-131`), and its `flag-station-minigame.js` hunk hands a
`submit_flag` answer that carries server writes to `stateSync.applyServerWrites` with a `clientTs` taken at
dispatch (the station's own `fetch`, `flag-station-minigame.js:844`, applies nothing today; the call comes after `processRewardEvents`, so a call opened by an `onEarn` global finds the cell granted). The `/unlock` answer is the other way round: `ApiClient.unlock` applies `serverGlobals` before its reward `grant_fact`s, which wait on an `import()`, so a call that an `onEarn` global opens there can run before `se_intel_<cell>` is set. The
`clientTs` is taken only while `window.deductionRuntime` is installed, so a non-case submission and a
non-case `feedPost` call do not bump `lastClientTs`. The route answers
go through the route client, which applies them on every 2xx. The browser still writes `se_intel_<id>`
itself (ink reads it); the server never reads that global to decide anything.

**Repeats.** A repeat is a request that matches what the record already holds, and it replays rather
than refuses:

- `deduction/fact` for an earned cell: `{ granted: true, facts: { id: entry } }`.
- `deduction/verdict` with the stored verdict's suspect, value and kind: `recorded: true`, `case`, the
  outcome fields if this suspect's outcome is disclosed, the still-unmarked effects of token `v:<s>`
  (from `effects`), and in `serverGlobals` the current values of the globals that verdict wrote, read back
  from `player_state`. A different value or kind for a judged suspect is the refusal "verdict already
  given"; its answer still carries `case`, so the browser can show the stored verdict.
- `deduction/close` on a closed case: the current `case` plus `retry: "due"`, or `reveal` and
  `finishEnds` once disclosed.
- `deduction/retry` once `retry` is `used`: the current `case`, plus `reveal` and `finishEnds` if
  disclosed.
- `deduction/favour` for a favour done: the suspect's cell entries as `facts` and the still-unmarked
  effects of `f:<s>`.
- `deduction/finish` once `finished`: `{ case, settled: true, effects }` with the still-unmarked effects.

P10-S2's and P10-S3's idempotence tests assert these shapes, not only that nothing runs twice.

**Verdicts** (`deduction/verdict`). The server applies §5.5's refusal rules and answers `{ recorded: false,
reason }` on a refusal. A `ko` verdict is accepted whenever the scenario has attacks on. Otherwise it
stores the verdict with `decided`, `deciders`, `settling` and `byCount` computed by the port on `earned`,
grades it against `truth`, stores the outcome, writes `deduction_verdict_<s>`, and:

- under `when: "anytime"`, runs the outcome's lists (and the suspect's own) whose effective timing is
  `verdict`, as token `v:<s>`; counts `wrongCount`; runs each escalation step reached whose effective
  timing is `verdict` (token `e:<n>:v`; a step's close-timed actions wait for Finish under `e:<n>:c`, so a step that mixes `"at": "verdict"` with default-timed actions keeps both halves). Under `reveal: "now"` it also writes `deduction_outcome_<s>` and the
  outcome counts (§4.4) and answers `outcome` and `truth: { status, profile }` for this suspect only;
- under `when: "final"`, stores the verdict; nothing runs and the answer carries no outcome.

Under `reveal: "end"` the answer carries nothing derived from the outcome, except the effects and globals
of actions the author timed `at: "verdict"`.

**Close, retry and disclosure** (`deduction/close`, `deduction/retry`). Close refuses if closed. It
records the body's `final` verdicts and `ko` suspects, then `none` verdicts for every unnamed suspect (with
`decided`, `settling` and the rest taken now), grades all, and under `when: "final"` sets `wrongCount`.
Then either a retry is due (`stakes.retry: 1`, `retry` is `none`, some outcome is wrong or missed, and
every such outcome comes from a `final` verdict): `closed: true`, `retry: "due"`, answer `{ case, retry:
"due" }` and nothing else, no global written; or it discloses: `closed` and `disclosed` true, write
`deduction_outcome_<s>` for every suspect, `deduction_closed`, `deduction_wrong_calls`,
`deduction_missed`, `deduction_right` and `deduction_solved`, and answer `reveal` and `finishEnds`.
Retry with `retry` is allowed only when `retry` is `due`: it deletes every `final` verdict (and its `v:<s>`
token; a verdict given after the retry gets `v2:<s>`, because the browser keeps its `ded_ran` mark for the old token), also deletes the `none` verdicts the close filled in (a due retry means every wrong outcome came from a `final` verdict, so each cleared `none` was a right clear, and the next close fills it again), writes `""` back to `deduction_verdict_<s>` for each cleared `final` verdict only, not for the cleared `none` ones (a close writes that global for every `final` verdict, so after "Try again" ink reading `deduction_verdict_<s> == ""` sees the suspect as undecided; the write is the server's, in `serverGlobals`), and sets `closed: false`, `retry: "used"`. With `decline` it sets `retry: "used"` and discloses.
`reveal` is everything the debrief needs and the server held back: every cell entry (with `deduction`,
`routes`, `place`), the `debrief.notes` whose condition holds (evaluated with `ActionCondition` after the
outcome globals are written), `favours.<s>.debriefLine`, `twistNote`, and per suspect the stored
`deciders`, `settling`, `byCount`, `decided` and `outcome`. The bootstrap carries `deductionReveal`
whenever `disclosed` is true, so a reload shows the same debrief. `finishEnds` says whether Finish will
reach the mission's ending (a conclusion-aim task among the tasks Finish completes, or an `onClose`
`set_global` that a `credits` or `closingCard` music entry keys on), for the browser's step 0.

**The reveal's key layout** (the contract between the server's close answer, P10-U1's merge and P10-H1's
model, which reads exactly this):

```
reveal = {
  suspects: { <s>: { outcome, decided, deciders: [fact], settling: [fact], byCount: [{ clue, how }] } },
  notes:    [{ suspect, condition?, text }],   // only notes whose condition held; `condition` ships and the model
                                               // checks it again on the client's globals (harmless: the outcome
                                               // globals are written first)
  favours:  { <s>: { debriefLine } },           // the model also accepts a bare string
  closingLine,
  // plus the cell entries with `deduction`, `routes` and `place`, merged into social.intelFacts
}
```

`twistNote` is for reviewers and is not sent to the board. There is no `fadedAfterClose`: destroyed cells and
closed routes are read from the current globals (§6.2).

**Running the consequences.** The server runs every deduction action list with the split of §4.1 "Who
runs each action": `set_global` through `write_server_globals!` (the `apply_credit_on_pass!` path),
`complete_task` through `complete_task!(id, trusted: true)`, `fail_mission` as a server write of
`mission_failed` (and `missionFailed: true` in the record), `unlock_door` through `unlock_room!` and
`unlock_object` through `unlock_object!` (each also returned as a client effect, so the browser opens the
sprites at once), a cell `grant_fact` / `grant_facts` as an earn ("Earning a cell"), and every other
action returned as a client effect under the list's token. The runtime runs every effect with source
`deduction_server`, which `applyActions` treats as it treats `flag_reward` for `unlock_door` (it opens the
door sprites, because the server has already unlocked the room: the existing branch at `systems/apply-actions.js:300`) and, as a new branch, skips the persist POST of `unlock_object`, which today always posts whatever the source (`apply-actions.js:276-288`; `flag_reward` keeps its POST, so the flag-station path does not change). A server-run action's `condition` is read with
`ActionCondition`. Each token is recorded in `ran` as it runs, and each client effect in `effects` until
the browser marks it run. Every deduction request prunes `effects` first: an entry
whose `ded_ran:<token>` is true in the stored globals is dropped, so the record shrinks as the browser
marks its effects. The bootstrap filters only the payload it sends (`deductionEffects`) and writes nothing: GET `/scenario` writes only through `prepare_bootstrap_state!` (SYNC_DELTAS 2.4), so the record itself shrinks on the next deduction request.

**Finish** (`deduction/finish`). Refuses unless `disclosed` and not `finished`. In this order: collect by
token (a suspect judged before close collects the actions whose effective timing is `close`; a suspect
judged at close collects every action of its lists; **task actions are always collected**, filtered only
by `t:<task>`, so a verdict-time task that never settled is not lost; non-task actions are filtered by
`c:<s>` / `e:<n>:c`); run the collected non-task server actions; then the tasks one at a time: the solved
task (`complete_task!(trusted: true)` when every outcome is right, else `skip_task!(trusted: true)`), each collected
`complete_task`, then `onClose`'s `complete_task`s, **moving every task of the mission's conclusion aim to
the end** and running `onClose`'s `set_global`s that a conclusion gate names just before them; then
`onClose`'s remaining actions (`close`). Each step records its token as it runs. The client effects come
back in two groups, `collected` then `onClose`.

- **Conclusion.** When a conclusion-aim task concludes the mission inside this request, the handler calls
  `record_server_mission_concluded` and the answer carries `serverMissionConcluded`, so the browser shows
  the ending as it does for a credit. A credits ending is unchanged: the server writes the credits global,
  it comes back in `serverGlobals`, and the music entry calls `/conclude`.
- **Unsettled.** If a task is refused or the conclusion gate is unmet (`unmet_conclude_requirements`), the
  server stops before `onClose`'s remaining actions and answers `settled: false`; `finished` stays false.
  The next Finish skips every recorded token, with one exception. `complete_task!` marks a conclusion-aim
  task `completed` even when its gate is unmet (it answers `success: true` with a `warning`), so the token
  of a conclusion-aim task is recorded only when the call returned no `warning`. A later Finish therefore
  re-posts it; `complete_task!`'s idempotent branch re-runs `recheck_pending_mission_conclusions!`, and
  the Finish handler, which notes `mission_concluded_at` before its task steps, calls
  `record_server_mission_concluded` itself when that goes from nil to set inside the request (the
  idempotent branch does not), so the answer carries `serverMissionConcluded`. `skip_task!`'s "Already skipped" return runs no recheck and gives no `warning`, so the handler also calls `recheck_pending_mission_conclusions!` once after its task steps, **always**: whichever task steps ran, and also when every token is already recorded and no task step runs at all. A state sync never rechecks a pending conclusion (the only callers are the task, skip and flag-task paths, `game.rb:5860`, `:5970`, `:6023`, `:7530`), so a gate met by a sync after its task was recorded (an ink global, say) concludes only through this call; without it the case would stay unsettled for good. A conclusion-aim solved task skipped on an earlier Finish then concludes on the next one. The handler answers `settled: true` only after that recheck, and `serverMissionConcluded` when it concluded the mission.
- **The solved task's skip.** The skip is `skip_task!(id, trusted: true)`. The solved task is in the
  server-completed-only set, which `skip_task!` otherwise refuses outright; the keyword bypasses that guard
  only, and the `/skip_task` route never passes it. The answer names the skipped task in `skippedTasks`, so the browser can mark it skipped (§5.5 step 3).
- **`endingConfirmed`** is passed to nothing on the server; the browser asks the ending question before
  the request (§5.5 step 0), and a request without it after `finishEnds` was true is still run.

**Favours** (`deduction/favour`). Refuses unless `favours[s]` exists. If `s` is already in `favours` it replays (§5.14 "Repeats"), even after close. Otherwise, once the case is closed, it refuses with 422 `case closed` (the check comes after the repeat branch).
Best-effort check: the favour `item`, if set, is in the server's inventory record. Then it earns every cell
of `s`, records the favour, writes `deduction_favour_<s>`, runs `reward` (if any), and if `truth[s]` is
guilty runs `onBackfire`, both through the split, under token `f:<s>`. The answer carries the cell entries
and the effects, the `remove_item` of the favour item first. A backfire discloses guilt by consequence,
which is the favour's design (§3.4).

**Server-written globals** (§4.4). A memo `player_state['serverDeductionGlobals']` holds every global the
server writes for the case: `deduction_verdict_<s>`, `deduction_outcome_<s>`, `deduction_closed`,
`deduction_wrong_calls`, `deduction_missed`, `deduction_right`, `deduction_solved`,
`deduction_favour_<s>`, and every `set_global` target in a deduction action list. It is derived at game
creation like `serverCreditGlobals`, and unioned into `server_owned_global_name?` and the read-only list of
`merge_global_variables!`, so a browser sync cannot change them. `mission_failed` is **sticky**, not
read-only: a browser may set it (a `fail_mission` outside the case), but once the server has written it
(`player_state['deduction']['missionFailed']` is true), the new branch in `merge_global_variables!`
ignores a browser change to it. None is added to `SERVER_OWNED_GLOBAL_NAMES`, so the browser still sees
them. The memo is read like `server_credit_global_names`, with one guard more: when it is absent it is
derived and stored only if `scenario_data` is loaded and `social.deduction` is a Hash, else the reader returns `[]` and writes nothing (on the sync row it is never loaded).

**Server-completed-only tasks.** `completed_only_task_ids_in` (the `serverCompletedOnly` memo) also
collects, when `social.deduction` is a Hash, `stakes.solvedTask` and every `complete_task` target in a
deduction action list, so the browser's own POST for any of them is refused. A scenario without a case
gets the same set as today.

**Mirrors.** Making these globals server-owned changes `gate_splits?` (`game.rb:287-298`), whose comment
names two mirrors to change with it: `check_gated_door_credit`'s server-owned names and
`serverCompletedOnly` set in `scripts/validate_scenario.rb` (about l.7588-7600), and
`DG_SERVER_OWNED_GLOBALS` in `scripts/generate_dungeon_graph.rb` (about l.512-537). P10-C2a adds the
deduction globals and tasks to both, under the same `social.deduction` guard, so the validator's
gated-door credit check and the graph's "server pass" label agree with the server for a gate on a case
global (`playerMayPassIf: "deduction_solved"`).

**Invalid case.** Every `deduction/*` route that grades (`verdict`, `close`, `retry`, `favour`) answers 422 `{ error: "case invalid" }`, with no case view and nothing stored, when the case cannot be graded (a profile rule that fails to parse); a malformed case is never graded as everyone clear.

**Start items.** In a case, a start item's `revealsFacts` never earns a cell: start items are not in the earn paths, so the earned union (and the cracker that reads it) matches what the board shows.

**Reload.** The bootstrap carries `deductionCase`, the earned cells' entries, the skeleton,
`deductionReveal` and the top-level `deductionFinishEnds` once disclosed (never before: it would give the ending away), and `deductionEffects` (issued effects whose tokens the browser has not
marked; the browser's `ded_ran:<token>` marks are read from the synced globals, after the filter above).
The runtime runs those on `game_loaded` (§5.5).

**Opt-in.** Without `social.deduction`: the public-view step returns before touching the payload,
`initialize_player_state` seeds no `serverDeductionGlobals` key, `player_state['deduction']` is never
created, the read-only unions add nothing, and the six routes answer 404 (§4.10 invariant 6). A game
created before its scenario opts in never gains the feature.

**Back-compat:** the bootstrap, `player_state` and every route are unchanged for a scenario without
`social.deduction` (T5).

## 6. The board: `deduction` mode

### 6.1 Opening it

- From a `case-file` object with `minigameData: { "mode": "deduction", "allowSubmit": false }`, through
  the **starter registry** (`systems/minigame-registry.js`: an object's type looks up its starter,
  `case-file` → `startIntelBoardMinigame` in `systems/minigame-starters.js`; the old per-type branch in
  `interactions.js` is gone). The starter gains the pass-throughs of S24 (§5.12): `allowSubmit` read
  only from a placed object (`!!data.allowSubmit && !!sprite?.objectId`), and `options.mode` /
  `options.view` taking precedence over `minigameData` (the mode is `options.mode || data.mode || 'recon'`,
  and the new params are passed only when given, so a recon case file's starter params are unchanged,
  §4.10 invariant 5). The runtime can then open the board on its debrief
  with no sprite (`startRegisteredMinigame('case-file', { minigameData: { mode: 'deduction' } }, { view:
  'debrief' })`; `asObjectLike` wraps the bare object, and the starter already tolerates a missing sprite
  through `sprite?.`).
- From a conversation or a mapping, **for viewing and marking only** (§5.12): `#trigger_minigame:case-file|mode=deduction`
  in ink (the chat resumes when the board closes) or an eventMapping `openMinigame: { "type": "case-file",
  "minigameData": { "mode": "deduction" } }`. Neither route can carry `allowSubmit` (the starter ignores
  it; DL24 makes it an error), so "Make the call" appears only on a placed `case-file` object.
  `view` is one of `'board'`, `'retry'`, `'debrief'`. With none given and the case still open, the board
  opens on `'board'`; with none given and the case closed and not finished, it picks `'retry'` or `'debrief'` itself
  (§5.5 "Runtime and board"). The board exposes `showView(view)` for the runtime to switch an open board.
- The runtime opens the debrief once, and only when no minigame is open (§5.5 "The debrief, once").
- The deduction branch of the starter is the only place that loads the deduction stylesheet and the
  deduction modules (`deduction-model.js`, `deduction-view.js`, by `import()`); the recon and defender
  modes load neither (§4.10 invariants 2 and 3).
- The overlay follows `03`'s wiring rules unchanged (it is the same scene): `requiresKeyboardInput`,
  the shared pixel × from `this.buildCloseControl()` and Escape, a normal exit, never `minigame_failed`.
  There is no text Close or Cancel button anywhere on the board. On the debrief view, × and Escape act as
  Finish. On the retry panel, × and Escape act as "See the debrief" (`runtime.declineRetry()`, §5.5
  "Retry"). On the retry and debrief views the board overrides `requestClose()` only: the × and Escape both
  reach it (`social-overlay.js`), so there is no separate handler on a close button. It calls the runtime
  instead of `close()`; Finish then calls `close()` itself, so the overlay does not close and reopen.

### 6.2 The model (pure)

New `minigames/intel-board/deduction-model.js` (imports only `systems/social-deduction.js`,
`systems/deduction-strings.js` and, for the debrief notes, `utils/global-condition.js`
(`evaluateActionCondition`, the strict action-condition grammar, pure, no imports)). `buildDeductionModel` and `buildDebriefModel` read `deduction.strings` and
take their strings from `deductionStrings(deduction.strings)`:

```js
export function buildDeductionModel(social, globals, caseView, { allowSubmit = false } = {})
// social is the public view (§4.1): hidden cells come from social.deduction.skeleton; caseView is the
// runtime's copy of the server's client view (verdicts, closed, retry, disclosed, finished, favours, outcomes)
// -> {
//   title, nouns: { guilty, clear },
//   progress: { found, total },                  // clue facts held, of every cell in the case
//   profiles: [{ id, label, text, parts: { join, items } | null }],
//   counts:   [{ clue, slot, line, count, found, foundOn: [names] }],   // one per clue, grouped by slot, in clues order within it
//   remainingBySlot: [{ slot, hidden, hiddenBy: [{ name, n }], unseen: [{ label, n }] }],
//                                                // from public cells and counts only; a slot with nothing hidden is left out
//   stakes:   { line, briefText },              // §6.3
//   suspects: [{ id, name, role,
//                slots: [{ id, label, cells: [{ fact, state: 'shown'|'hidden'|'destroyed',
//                                              clue, label, marked, recovered, isNew }] }],
//                   // isNew: shown and no `ded_seen:<fact>` global (granted since the board last closed)
//                   // a hidden or destroyed cell has clue, label and marked all null, and the view puts
//                   // no clue or fact id in its DOM (no data-clue, no data-fact): only "<slot label>:
//                   // Hidden" or "Evidence destroyed"; fact ids can name the answer (b_lindqvist_device)
//                found, total, destroyed,               // this suspect's shown, all and destroyed cells
//                mark: 'undecided'|'guilty'|'clear', profile, because: [factIds], locked,
//                verdict: { value, kind } | null,
//                outcome: 'right_guilty'|... | null,   // only when revealed (reveal now, or closed)
//                decidable, nudge, nudgeHow }],         // nudge = decidable && model.nudgeOn && !verdict && !closed; nudgeHow = decidedBy when nudge, else null
//   nudgeOn, closed, canSubmit, submitBlockedBy: [suspect names] | null,
//   footerLine,                                  // closeRoute until every suspect has a verdict, then closeHint; null when closed
//   clearsByDefault,                             // true when `allowed` has neither `trust` nor `final` (no kind records a clear; §6.3)
//   faded: [factIds], recovered: [factIds], favours: [suspectIds]
// }
export function buildDebriefModel(social, globals, caseView)
// social is the reveal-merged social (§5.5 "Closing"): every cell with its routes, and deduction.reveal
// with the stored per-suspect results and the notes that hold; called only once caseView.disclosed is true
// -> { heading,
//      cards: [{ id, name,
//                truth: { status, profile, profileLabel },
//                verdict: { value, kind } | null,          // kind 'none' shows as "Not named"
//                mark: { mark, profileLabel, because: [labels] } | null,
//                outcome,
//                held: [labels],
//                why: [{ profileLabel, met, clause, labels }],   // every card: the matched clause (guilty) or each profile's
//                                                          // failing clause (clear), with the clue labels behind it; for a
//                                                          // threshold, the marked count and labels
//                notRuledOut: { label, place, closed } | null,   // innocent, "Not named", still undetermined at close
//                alreadyHeld: { labels, clause } | null,   // wrong, or missed and never named, when the held clues already decided it
//                settling: [{ label, place, closed }] | null,   // otherwise, for a wrong or missed call: smallest settling set, each with its route's place;
//                                                          // also for an early right call (ids from verdicts.<s>.settling, stored at the verdict, §4.5)
//                early: bool,                              // a verdict given while undetermined (decidedAtVerdict false), right or wrong
//                notes: [string],                          // debrief.notes whose suspect is this card and whose condition holds
//                otherProfile: { truthLabel, markedLabel } | null,   // right_guilty with marks.<s>.profile set and not truth.profile
//                byCount: [{ label, how }] }],             // how: 'count' | 'pigeonhole' | 'markedForced' | 'guiltyCount' (§5.1), picks the §6.3 line
//      favoursBackfired: [{ name, line }], destroyed: [{ label, place, recovered, line }], saved: [{ label, place, line }],
//      closingLine, noBlame: 'allRight'|'missed'|'misread'|'notActed'|'early',
//      summary: { right, total, early, reasonedClears,     // early: right calls made before the evidence decided them
//                 rightGuilty, guiltyTotal, wrongGuilty, rightClear } }   // from grade().counts
export function buildRetryModel(caseView)   // -> { offered: caseView.retry === 'due' } : names nothing (§5.5 Retry)
```

It reads `social.deduction` (the public view, with its `skeleton`), `social.intelFacts` (earned cells
only, until the reveal is merged), `social.people`, the `se_intel_*` globals, the case view, and the
runtime's globals (`ded_mark:<suspect>`, `ded_nudged:<suspect>`, `ded_kow:<suspect>`, `ded_seen:<fact>`,
`ded_faded:<fact>`, `ded_saved:<fact>`, `ded_pv:<suspect>`; §4.5). The board model calls only the
held-set functions of the evaluator (§5.1 "Held cells are enough"), for `decidable` and `nudgeHow`; its
verdicts and outcomes come from the case view (an outcome only once disclosed). The debrief model runs on
the reveal-merged cells, so it calls the evaluator for the truth, `brokenClause` (each clear card's
`why`) and `matchedClause` (each guilty card's `why`, with the counted marked cells for a threshold).
`alreadyHeld.labels`, `settling`, `byCount`, `early` and the outcome come from what the server stored at
each verdict and sent in the reveal (`deciders`, `settling`, `byCount`, `decided`, `outcome`, §5.14),
because the model cannot rebuild an earlier held set and only the server could compute `settling`. A route is closed when its `closedBy` global is true **now**: the debrief judges closed routes (and destroyed cells) on the current globals, not a snapshot taken at close, so a route that closed after the call (a post-close tamper) reads as closed. There is no "(after the call)" tag and no `reveal.fadedAfterClose`. A fact's place is
the authored `place` of its first open route, else of its first route, with `closed: true` on that
settling entry (§4.2: an `npc` route without
one prints the NPC's `social.people` name; a favour, "<name>'s favour"); the model never prints a raw id.
`why` comes from the evaluator run with every fact held (the truth), so it explains right calls as well as
wrong ones, worded by §5.1's clause rules: "Courier: no, carries a ward charm"; "Devotee: yes, 3 marked
clues (wants a promotion, sigil ring, burner SIM)", labels in slot order (`deduction/sim/extra.js lines`). `early` is `decidedAtVerdict === false` for any verdict that
is not kind `none`. Cell order within a slot is the skeleton's order (fact
order as authored), never `intelFacts`' order, which holds only earned cells in the order they were
merged, so a granted cell keeps its place and the board is stable between opens. A cell is `destroyed` when its fact is faded and not
held; `recovered` lists faded facts that are now held. A shown cell's `recovered` flag comes from
that `recovered` list (no global holds a recovered list of its own; the `ded_faded:<fact>` globals and
the held set give it): such a cell reads "<label> (recovered)" and says so in its aria text.

### 6.3 Fixed strings (engine-owned)

The rows live in `systems/deduction-strings.js`, which the board model and the runtime both read. That
module is pure, with no imports: `export function deductionStrings(overrides)` returns this table as an
object, with the mission's overrides applied. The Text column is neutral, so it reads right in any
framing (§3.11). The framing comes from the mission, never from an engine switch: the verdict nouns
(`verdictNoun`), `markedLabel`, `closeHint`, `closeRoute`, `tamperText`, `debriefLine`s, `debrief.closingLine`
and, for the eleven rows whose Mission override column names a key, the optional `deduction.strings` map
(§4.1). `deductionStrings(overrides)` takes that map; a key it does not know is ignored (DL19 rejects it),
and a row with no override reads the Text. The override text may use the row's own placeholders
(`<name>`, `<kind word>`) and no others. Fixture A supplies its pulp lines this way (§9.2).

**Shared board wording.** Since 2026-10-22 the intel board's own wording is
overridable through `social.intelBoard.labels` (`ready`, `notReady`, `readyLine`, `progress`,
`toastTitle`, `caseButton`) and `intelBoard.groups`, read by `boardLabels` / `boardGroups` in
`minigames/intel-board/board-model.js`, and the "Ready to approach" toast title comes from
`readyToastTitle()` in `systems/social-intel.js`. A deduction case keeps that wording where it shares it:
the runtime and P10-G call `readyToastTitle()` for the ready toast (never the literal), and a deduction
case's "Ready to approach" text and case-file button follow `intelBoard.labels` when set. The rows below
are only the deduction layer's own strings; none duplicates an `intelBoard.labels` key. H2's
`intel-board-deduction.css` uses the board's font tokens: `var(--se-font-readable)` (GNF) for all text and
`var(--se-font-address)` (also GNF) for any address, at 16px or larger. Pixel fonts only; no other face.
Every string in the table is engine-owned UI text and is rendered with `textContent` (§6.4).

| Key | Text | Mission override |
|---|---|---|
| Profile card heading | "What to look for" |
| Above the profiles | "Any one profile is enough. A profile may fit nobody, or more than one." |
| Profile `parts`, `any` | "<Label> if either is true:" ("<Label> if any of these is true:" above two), then one item per line, joined by a bold "or" |
| Profile `parts`, `all` | a checklist, one item per line, joined by a bold "and" |
| Counts sub-heading | "Clues in this case (guilty or not)" (the count lines below it are grouped by slot) |
| Counts summary (below 700 px) | "Clue counts (<n>)" |
| What is left, per slot (inside the counts block; hidden once nothing in the slot is hidden) | "Still hidden here: <n> clues, <whose>. Not yet found: <clues>." e.g. "Still hidden here: 2 clues, both Dr Okafor's. Not yet found: brass key, 1 notebook." |
| Count line (default) | "<Label>: <n> in this case. Found: <names>." (the suspects it was found on), "Found: none yet." when none is found, and " (all found)" after the names once every copy is found (authored `countLine` replaces the first part, "<Label>: <n> in this case.") |
| Stakes line, `strict` | "Stakes: one wrong or missed call loses the mission." | `strings.stakesStrict` (must begin with the Text, DL9; with `stakes.retry: 1` the Text is used) |
| Stakes line, `costly` | "Stakes: a wrong call will change what you can do next." | `strings.stakesCostly` (must begin with the Text, DL9) |
| Stakes line, `light` | "Stakes: a wrong call shows in the debrief. It does not change what you can do." (true in every `light` case: no play-changing effect, DL9(a); in B the ending is the same whatever the outcome, and only the debrief and its notes differ) |
| Stakes line suffix when `stakes.scoreLine` is true | " A wrong or missed call also costs part of your score." (the client does not read `mission.json`, so the author states it; DL9 allows `scoreLine` only when `solvedTask` is set and the mission's scoring mode is `tasks`, §3.9) |
| Stakes line, `hidden` | "The stakes are not known." | `strings.stakesHidden` (must begin with the Text, DL9) |
| Cell, hidden | "Hidden" |
| Cell, destroyed | "Evidence destroyed" |
| Cell, recovered | "<label> (recovered)"; aria text "<slot label>: <label>, recovered" |
| Cell, new | "New" (a tag on a cell granted since the board last closed) |
| Board progress (header) | "<n> of <total> clues found" |
| Card progress | "<n> of <m> clues found." plus " <k> evidence destroyed." when k > 0 |
| Batch grant toast (`grant_facts`, a favour) | title "Case file", "Noted: 1 clue from <place>" / "Noted: <n> clues from <place>"; with no `place`, "Noted: 1 clue" / "Noted: <n> clues". The same singular rule holds for the favour toast and the card progress line "<n> of <m> clues found" (`m` = 1: "1 of 1 clue found") |
| Marked | `icon('star')` (the board's pixel icon helper, `assets/icons/star.png`) plus the word "marked" (`deduction.markedLabel` replaces the word); no glyph in the text |
| Mark buttons | "Undecided", `<guilty noun>`, `<clear noun>` |
| Profile picker | "Which profile?" |
| Clear reasons | "What rules them out? (optional)" |
| Clearing by default (beside the marks, when no kind in `allowed` records a clear) | "Leaving someone unnamed clears them." |
| Locked mark (text in place of the mark control) | "Verdict given: <noun> (<kind word>)", e.g. "Verdict given: Cultist (knocked out)" |
| Nudge | "You have enough to decide about <name>." |
| Nudge, how (the next line) | `count`: "Check the counts."; `card`: "Check what's on their card." |
| Nudge, marked suspect (after the how line) | "Check your mark against the profiles." |
| Final call panel, a mark still Undecided | "Anyone still Undecided will be cleared." then the stakes line again |
| Final call panel, nudge on | "You are guessing on: <names>." (marked suspects the held clues do not decide) or "Every mark rests on the evidence." |
| First punch on a suspect | "Knocking out a suspect counts as accusing them." |
| Profile card, attacks on and `ko` allowed (from the start) | "Knocking out a suspect counts as accusing them. It can't be undone." |
| First-punch suffix in a strict case | " A wrong one loses the mission." |
| Mark confirmations (live region) | "Marked <name>: <guilty noun> (<profile label>).", "Marked <name>: <clear noun>.", "Marked <name>: Undecided." |
| Reveal-now outcome toasts | "Right call: <name> matched the <profile label> profile." / "Wrong call: <name> matched no profile." / "Missed: <name> matched the <profile label> profile." / "Rightly cleared: <name> matched no profile." / a right call made while undetermined: "Right call, but the evidence hadn't decided it yet." |
| Verdict recorded (`reveal: "end"`) | "Verdict recorded: <name>, <kind word>. You'll see how it stood when the case closes." | `strings.verdictRecorded` |
| Board intro (until the first mark) | "Check each suspect against what to look for. Your marks are notes; nothing counts until you act on it." |
| Final call confirm | "This closes the case." | `strings.finalConfirm` |
| Truth line (debrief) | "The evidence says: <guilty noun> (matched the <profile label> profile)" / "The evidence says: <clear noun> (matched no profile)"; when the case has one profile, "The evidence says: <guilty noun> (matched the profile)" |
| Early call (debrief card) | wrong, guilty: "You named them before the evidence decided it."; wrong, clear: "You cleared them before the evidence decided it."; right: "Right call, made before the evidence settled it. <label>, from <place>, would have." |
| Closed route (after a place with `closed: true` whose global is not a `deduction_faded_` one) | "That route had closed after a wrong call." |
| Destroyed evidence (debrief) | "Evidence destroyed: <label>, from <place>." then "Recovered later." or "Not recovered." (there is no "after the call" tag: a destroyed cell simply reads "Evidence destroyed", whenever it was destroyed); for each fact in `state.saved`, "Saved before the stop: <label>, from <place>." |
| Note reason (`noteBecause`) | ", because of <labels>", appended to a debrief note's line when the note names the clues behind it | `strings.noteBecause` |
| Unknown place (`placeUnknown`) | "the scene" | `strings.placeUnknown`. A fallback only: reached by a route with no `place` whose `via` is not npc, favour, osint or mail (and by a fact with no routes and no favour). The deduction lints require a `place` on every route, so shipped cases do not reach it |
| Favour, no `debriefLine` | "You helped <name> before checking them." | `strings.favourNoLine` (a favour's own `debriefLine` still wins) |
| Runtime toast, tamper default (type `warning`) | "Someone has been at the evidence: <name>, <slot label>. It may turn up elsewhere." (the faded fact's suspect and slot) | `tamperText` (§4.1) |
| Runtime toasts | a stopped Finish "The case file could not be closed yet. Open the case file to try again."; Finish after "Keep going" at the engine's ending warning, or with the ending held (§5.5 step 0) "The case file stays open on the debrief. Finish it when you're ready."; loading "Opening the case file…" |
| Summary | "Named and matched a profile: <right_guilty> of <guilty total>. Named but matched no profile: <wrong_guilty>. Rightly left alone: <right_clear>, <reasoned> with a reason." plus "; <early> named before the evidence decided it" only when `early` > 0 |
| Right call, other profile (debrief card) | "Right call, but they matched <truth profile label>, not <marked profile label>." (a `right_guilty` card whose marked profile differs from the truth's) |
| Final call | "Make the call", "Confirm the call", "Go back", "Mark every suspect first. Still undecided: <names>." |
| Verdict line | "Verdict: <noun> (<kind word>)", kind words: accused, reported, knocked out, acted on, vouched for, final call; kind `none`: "Not named" |
| Outcome words | "Right call", "Wrong call", "Missed: guilty but not named", "Rightly cleared" (a right call with `icon('mark-tick')`, a wrong or missed one with `icon('mark-cross')`, beside the words, no glyph in the text); for kind `none` on an innocent: "Not named (innocent)" |
| Debrief | "How the case stood", "What you held", "Why", "Your note", "You already held what settled it", "The clue that would have settled it", "This would have ruled them out: <label>, from <place>.", "from", "View the debrief", "Finish" |
| Retry panel | "Some of your calls were not right. Try again once, or see the debrief.", "Try again", "See the debrief"; small print "Seeing the debrief ends your chance to try again." | `strings.retryBody` (the panel body only) |
| Why lines | "<Profile>: yes, <clause>" / "<Profile>: no, <clause>"; threshold "<k> marked clues (<labels>)", "1 marked clue (<label>)", "no marked clues", and when it fails ", and no room for <n−k> more" |
| Count elimination (`how: 'count'`) | count 1: "<Label>: the only one was found on someone else, so <name> could not have it."; count 2: "<Label>: both were found elsewhere, so <name> could not have one."; count above two: "<Label>: all <n> were found elsewhere, so <name> could not have one." |
| Pigeonhole (`how: 'pigeonhole'`) | "<Label>: only <name> had room left for it." |
| Stated count (`how: 'guiltyCount'`) | clear: "The case has <k> guilty, and they were already settled, so <name> could not be one." (k = 1: "The case has one guilty, already settled, so <name> could not be it."); guilty: "The case has <k> guilty, and only <name> was left who could be." (k = 1: "The case has one guilty, and only <name> was left who could be.") |
| Above the profiles, with `guiltyCount` (replaces the second sentence) | "Any one profile is enough. In this case, <k> of the suspects fit a profile." (0: "In this case, none of the suspects fits a profile."; 1: "In this case, one suspect fits a profile.") |
| Forced marked cells (`how: 'markedForced'`) | "Only <name> had room left for the remaining marked clues." |
| No-blame line, acted early | "Some calls came before the evidence had decided them. Checking the board until a suspect is settled is the habit that avoids a guess." |
| No-blame line, a missed clue | "A missed clue is not a mistake in judgement. The debrief shows where the evidence was." | `strings.noBlameMissedClue` |
| No-blame line, the rule misread | "The evidence was there. Checking each profile line against it is the habit that catches this." | `strings.noBlameRuleMisread` |
| No-blame line, all right | "Every call matched the evidence." | `strings.noBlameAllRight` |
| No-blame line, worked out but not named | "You had worked it out. Naming them is the step that turns evidence into a result." | `strings.noBlameWorkedOut` |
| Close hint (default) | "Everyone has a verdict. Close the case when you're ready." | `closeHint` (§4.1) |

The no-blame line is chosen by case, in this order: "rule misread" when any wrong call had
`decidedAtVerdict` true; "worked out but not named" when a missed guilty was never named but was already
decided at close; "acted early" when any verdict (right or wrong, not kind `none`) had `decidedAtVerdict`
false; "a missed clue" when any other call was wrong or missed; else "all right" (which therefore never
shows when a call was a guess). There is no authored override. Every player-facing engine string lives in
this table; a builder adds a row here rather than writing a string elsewhere. The
validator runs DL15 over the authored strings; these engine strings are checked once by the board's own
test (§11.4).

### 6.4 Rendering

New `minigames/intel-board/deduction-view.js`: `renderDeductionBoard(root, model, handlers)` and
`renderDebrief(root, debriefModel, handlers)`, each returning `{ destroy, getState }`, every string
through `textContent` (the `h()` helper pattern, `intel-board-minigame.js:55`); authored strings (labels,
places, notes, `closingLine`, `briefText`) go through `displayDashes()` (`utils/display-dashes.js`) first.
The deduction view renders inside `.ib-root` and adds no frame of its own. The board intro line, "Leaving
someone unnamed clears them." and the stakes line use `.se-notice`; the title uses `.se-window-title`; the
scrolling card list carries `.pixel-scroll`. `intel-board-deduction.css` has 2px solid borders only, no
`border-radius`, shadows or gradients, and every selector sits under the deduction root class (§4.10
invariant 3). Layout, top to bottom:

1. Header: title (`.se-window-title`), the board progress line ("<n> of <total> clues found") and the
   shared pixel × from `this.buildCloseControl()`; no text Close button. Below it the board
   intro line (§6.3) until the player's first mark.
2. Live region (`role="status"`, `aria-live="polite"`) for nudges, mark confirmations, verdict outcomes:
   one node for the overlay's life, outside the re-rendered subtree, cleared then set for each message.
3. Profile card: heading, the fixed line above the profiles, one entry per profile (label as a heading,
   then its `parts` as §6.3 renders them, else its `text`), the counts list under
   its own sub-heading "Clues in this case (guilty or not)", grouped by slot, each slot followed by its
   "Still hidden here" line while it has hidden cells, then the stakes line and `briefText`. Below
   700 px the counts block sits in a `<details>` that starts closed, summary "Clue counts (<n>)"; on wider
   screens it starts open.
4. Suspect cards, one per suspect, in `suspects` order. Card heading: the suspect's headshot (`applyHeadshotBox` from `utils/npc-headshot.js`, source from the
   suspect's NPC record, silhouette when there is none), name, role, the card progress line. The static
   import of `utils/npc-headshot.js` sits in `deduction-view.js`, which is loaded by `import()`; the
   board test's copy list gains the file.
   Then one row per slot: slot label, then its cells (a "New" tag on each `isNew` cell). Closing the board
   calls `runtime.markSeen()`. Under the slots: the mark control (a radio group of three with a roving
   tabindex), the profile picker after a guilty mark (skipped when the case has one profile; a radio
   group too; it repeats the chosen profile's
   `parts` unticked), the optional reasons picker (native checkboxes in a fieldset, the held clue labels
   of that suspect) after a clear mark, the nudge line and its how line, and the verdict and outcome lines when present.
   After a verdict the mark control becomes text: "Verdict given: Cultist (knocked out)" (§6.3).
5. Footer: the authored `closeRoute` while the case is open and some suspect has no verdict, then
   `closeHint`; "Make the call" when `canSubmit`; "View the debrief" once closed, and only when no retry is
   still due (the case view's `retry` is not `due`); while one is due the board opens on the retry
   panel instead (§5.5 "Runtime and board").

**Accessibility** (`designs/03_intel_board.md` "Accessibility and small screens"): a list of cards, one
column below about 700 px, nothing dragged, every control reachable by keyboard (buttons by Tab with Enter
and Space; radio groups by Tab, then the arrow keys), 44 px targets, the tick and cross pixel icons (`mark-tick`, `mark-cross`) always with words, marked
clues as the `star` pixel icon plus the word, GNF through `--se-font-readable` at whole-pixel sizes. Each cell is a
list item whose text reads its state in full ("What they carry: brass Society key, marked"). The
runtime's toasts reach screen readers through its own live nodes (§5.5 "Announcements"); with attacks on
and `ko` allowed, the profile card carries the §6.3 knockout line from the start. Every control carries a
stable `data-suspect` and `data-control`, and the view restores focus to the same control after every
rebuild.

### 6.5 Marks and persistence

The board writes nothing itself. Mark changes go through `runtime.setMark(...)` (injected as
`params.runtime` in tests, else `window.deductionRuntime`), which writes the one global `ded_mark:<suspect>` through `writeGlobal` and
syncs it as a per-key delta, so one mark sends one key of tens of bytes. Opening and closing the board
writes `ded_seen:<fact>` booleans the same way, one key per newly seen fact, and nothing when no fact is
new. There is no `deduction_state` object. The board then rebuilds its model. Marks after a verdict (including a KO under `final`) and after
close are refused by the runtime (`setMark` returns `{ ok: false, reason }`) and shown locked. Declining
the retry also goes through the runtime (`runtime.declineRetry()`), never a write of the board's own. The
keys are bounded by authoring (suspects and cell facts) and never grow with play time (§4.5).

### 6.6 The final call

Visible only when the board was opened with `allowSubmit`, `verdicts.when` is `final`, `final` is in
`allowed`, the case is open, and `finalCall.requireGlobal` (if set) is true. "Make the call" checks
`requiresAll` (every suspect marked guilty or clear; a KO'd suspect counts as marked); if not met, the
live region names the undecided. Otherwise a confirm panel lists each suspect with their mark and profile,
says "This closes the case.", adds "Anyone still Undecided will be cleared." and the stakes line again
whenever a mark is Undecided, and, only with the nudge on, "You are guessing on: <names>." or "Every mark
rests on the evidence." (§6.3). The panel is an in-overlay sub-panel registered with
`this.pushLayer(goBack, 'final-confirm')`, so Escape runs "Go back" first and leaves the board open. It uses
the shared confirm look (`.game-confirm-dialog`, `.game-confirm-btn`), or `gameConfirm(text, 'Confirm the
call', 'Go back')` if the builder confirms it can open with focus on the second button, and opens with focus
on "Go back". It has no × and no Close or Cancel button: its two named buttons are "Confirm the call" and
"Go back". Confirm calls
`runtime.submitFinal()`, which checks the same conditions again itself (`final` allowed, case open,
`requireGlobal`, `requiresAll`) and returns `{ ok: false, reason }` without writing when one fails (a
console or bridge call cannot skip them); otherwise `reconcileKOs()`, then one `deduction/close` request
carrying a `final` verdict for each suspect without a verdict, from their mark (undecided counts as
clear), and the KO list. The server records, grades and either answers a due retry or discloses (§5.14);
the runtime then calls this board's `showView` with the retry panel or the debrief (§5.5). On a failed
request nothing changes and the board shows "Couldn't reach the case file. Try again."  The retry panel is registered with
`this.pushLayer(declineRetry, 'retry')` and has no Close or Cancel button: its named buttons are "Try
again" and "See the debrief", and its × and Escape act as "See the debrief". The board does not re-render on its own after the
call. A jsdom case in §11.4 presses Escape on the confirm and checks that it runs "Go back" and leaves the
board open.

### 6.7 The debrief view

Inside the same overlay (`view: 'debrief'`). Heading, then one card per suspect with the lines of §3.10:
name; truth ("The evidence says: ENTROPY agent (matched the profile)", B having one profile, or "The evidence
says: Not an agent (matched no profile)"); the verdict
line; "Your note" with the player's mark, profile and reasons; the outcome words (on a right call whose
marked profile is not the one that matched, "Right call, but they matched <truth profile label>, not
<marked profile label>."); any authored notes; "What you held"; "Why"
with the `why` lines (on every card, right calls included); then, for a wrong or missed call, either "You
already held what settled it: <labels>. <clause>" or "The clue that would have settled it: <label>, from
<place>"; for an innocent not named and not ruled out, "This would have ruled them out: <label>, from
<place>."; for an `early` card, the early-call line of §6.3 ("You named them before the evidence decided
it.", its clear form, or the right-call form); any count line (by `how`,
§6.3). Then: favours done for a guilty suspect (the favour's `debriefLine`, else the §6.3 fallback),
evidence destroyed (the §6.3 lines), the authored `closingLine` (read from `deductionReveal`, §4.1), the chosen no-blame line, the summary
(§6.3: "Named and matched a profile: 1 of 1. Named but matched no profile: 1. Rightly left alone: 2, 2 with
a reason; 1 named before the evidence decided it"),
and "Finish". Every line comes from §6.3 or authored data. The opt-in retry is not on the debrief: it is the
panel before it (§5.5 "Retry"), so the debrief never shows the truth to a player who can still change the
call: the server sends the truth only when it discloses, and a due retry is not disclosed. The panel's
"See the debrief" (also what its × and Escape do) posts the decline, and the debrief renders from the
reveal in its answer; the server records `retry: "used"`, so a reload never offers the retry again.
Finish (or the × or Escape) closes the overlay, then calls `runtime.finishDebrief()` without awaiting it
(§5.5 "Endings"; the server sets `finished`). The hidden-results rule is enforced by the server: nothing
in the browser can show the truth early, because the browser does not have it.

The debrief keeps §6.4's keyboard rules: stable `data-suspect` / `data-control` on its controls and focus
restored after a rebuild.

Pattern taken from `minigames/episode-runner/debrief-view.js` (one card per item, plain text, a no-blame
line); that file is triage-specific and is not reused directly.

**Score lines under a host that hides results.** The episode debrief now hides score
figures when the host hides results (`awarenessSettings().showResult === false` in
`minigames/episode-runner/episode-model.js`), not only in facilitated mode. The deduction board follows
the same rule for its one score line, the stakes-line suffix of `stakes.scoreLine` (§6.3): with
`window.breakEscapeConfig`'s host setting hiding results, the suffix is left off the board footer and the
debrief. Verdicts, outcomes and the summary counts stay (they are the lesson, not a score). P10-H1's model
takes the flag as an input; P10-H2 reads it the way the episode runner does.

### 6.8 Test state

`getTestState().board.deduction` is built from the same pure model, which reads the case view and the
runtime's globals (`ded_mark:<suspect>`, `ded_seen:<fact>` and the rest, §6.2); there is no
`deduction_state` object to read. It never holds the truth before disclosure (invariant 10). A nudge held for a later toast reads as `ded_nudged:<suspect>` equal to
`"pending"` and `true` once shown (§4.5).


```jsonc
{ "view": "board", "title": "...", "closed": false, "canSubmit": false, "submitBlockedBy": null,
  "progress": { "found": 3, "total": 12 }, "footerLine": "...", "clearsByDefault": false,
  "profiles": [ { "id": "insider", "parts": null } ], "counts": { "grievance": { "count": 2, "found": 1 } },
  "remainingBySlot": [ { "slot": "device", "hidden": 2 } ],
  "stakesLine": "...", "briefText": "...",
  "suspects": [ { "id": "ded_b_okoro", "found": 1, "total": 3, "destroyed": 0,
                  "cells": [ { "fact": "b_okoro_access", "state": "shown", "marked": false, "isNew": true, "recovered": false } ],
                  "mark": "guilty", "profile": "insider", "locked": false, "verdict": null, "outcome": null,
                  "decidable": true, "nudge": true, "nudgeHow": "card" } ],   // nudgeHow "count", "card" or null
  "live": "...",
  "debrief": null }
```

On the debrief view, `debrief` holds `{ cards: [{ id, outcome, verdictKind, why, notRuledOut, alreadyHeld,
settling, early, byCount, notes, otherProfile }], saved, noBlame: "allRight"|"missed"|"misread"|"notActed"|"early", summary }`
(`verdictKind` may be `"trust"`; `notRuledOut` and each `settling` entry keep their `closed` flag). On the retry panel,
`view` is `"retry"` and `debrief` is null. `decidable` is in the test
state for bridge checks only; the screen shows it only through the nudge. Bridges find controls by their
`data-suspect` and `data-control` attributes (§6.4), and a locked mark reads "Verdict given: …" as text.

## 7. Ink and authoring conventions

Fixture ink lives in `scenarios/test_social_deduction_<x>/ink/`. Compile into the packet's scratch folder
first and check it there (inkcheck, loopcheck, dialoguelint); then compile into the fixture's own `ink/`
folder, which the packet owns, so the `.json` the NPC `storyPath` loads sits beside its `.ink`. Both
files are committed, as for the other test fixtures (`scenarios/test_social_slice/ink/` tracks both). All
rules in `README_ink_best_practices.md` and `README_scenario_design.md` apply.

The samples show tags and structure only. When copying them, follow `README_ink_best_practices.md`:
prefix person-NPC lines with the NPC's `displayName` exactly, and give every fixture NPC a `displayName`
equal to its `social.people` name; a phone ink has no self-prefix, and narration in it uses `Narrator:`
(every other unprefixed line is the contact speaking); choices are what the player says; leave with a
spoken line plus `#exit_conversation` back to the hub, never `-> END`.

In person chat an unprefixed line is the NPC speaking (shown and voiced as them), so the player's actions
are `Narrator:` lines, and a tag on a `Narrator:` line still runs.

Every handler contact is a **text thread** (phone-chat, no `voiced`, no `ring`). Write its ink as texts:
short messages, with no "call", "ring", "picked up" or "on the line" (the dialogue lint's
`call-in-text-thread` warns on those). Say "message Nair" or "text HaX", not "call". The opening contact is
a `timedConversation` that opens the thread (no `ring`). A fixture that wants a ringing call uses `ring` on
the `timedConversation` (`README_scenario_design.md` "The ringer"), with the call knot separate from the
hub and marked `// lint: call-knot`; only the call's own knots are voiced, never the hub.

### 7.1 Granting clues from ink

```ink
VAR se_intel_b_okoro_grievance = false
=== ask_unhappy ===
Tomás Rivera: Okoro lost her appeal on the shift pattern. She took it badly. #grant_fact:b_okoro_grievance
-> topics
```

- Declare `VAR se_intel_<fact> = false` for every fact the story reads; the scenario declares the same
  global (`00` §5).
- Put the tag on the line that says the clue, so the "Noted" toast lands with it.
- A choice gated on the fact, or on a verdict or outcome global, must come at least one line after the
  tag (§5.3 timing note).
- A suspect's own word never clears them. A suspect may show what the player can see ("show me your
  kit"); alibis and denials come from someone else or from a record.
- Truth only (§3.2). Tag a line only when it is true whatever the speaker's motive. A character who might
  be lying, in either direction, grants nothing on that line, so a clue on the board is always a truth and
  everything else is story. DL31 warns on a suspect granting their own cell.
- A suspect's small-talk topic (every suspect has one, so talking is not itself a tell) gives character,
  not a lead. It must not point at an event, object or person that is not on the board; if it does, the
  case resolves it somewhere (a fact, an object's text or the debrief).
- Identical mechanics per suspect, not just tone (KC R2 N1, KD R1 round 2). Give every suspect the same
  influence block, the same charged and free questions, the same refusals, favours and lock shape, the same
  number of topics granting clues and the same timing for new choices. A block on only some suspects, or
  clues granted from one suspect's own ink and from objects for the others, is a tell that the tone parity
  above does not hide. DL32(c) checks only outcome parity.
- Guilty and clear suspects get the same register. Every suspect has one odd or guarded line and one warm
  one, and no line hints at tonight's plan, a payer or a threat. The board decides guilt; the voice never
  does. P10-K-* reviewers read each suspect's ink with the truth hidden and check they cannot tell.

### 7.2 Witness topics and influence costs

A witness hub offers at least three topics (one per choice, and per group where the cast is big). **One
order everywhere: the answer first, then the cost.** The first question is free; each later one costs 15
influence after its answer. With the default thresholds (`wary` −20, `refuses` −40, `reports` −60) the
third question's cost takes the witness to −30, past `wary`, so the fourth question gets the vague answer
unless the player first wins influence back. The kind word works once (a guard global, declared so it
persists), so pushing stays a real choice. `ded_<case>_<w>_questions` and `ded_<case>_<w>_kind_given` are
declared in `globalVariables` so they persist (DL13), and every witness's `syncedVars` lists both (A's,
C's and D's witnesses too): they are declared globals that start with the character id, so the existing
characters lint warns on any one the list leaves out (`validate_social.rb:445-450`). Pattern:

```ink
EXTERNAL se_influence(delta, reason)
VAR ded_b_tomas_influence = 0
VAR ded_b_tomas_questions = 0
VAR ded_b_tomas_wary = false
VAR ded_b_tomas_kind_given = false
=== topics ===
+ {not se_intel_b_okoro_grievance} [Who's been unhappy on nights?] -> ask_unhappy
+ {not ded_b_tomas_kind_given} [Thanks for the coffee, Tomás. It's a long night.] -> kind_word
+ [I'll let you get on.] -> leave

=== ask_unhappy ===
{ ded_b_tomas_wary:
    Narrator: He's stopped meeting your eye.
    Tomás Rivera: I'd rather not talk about people behind their backs. Ask me nicely and I might remember more.
    -> topics
}
Tomás Rivera: Okoro lost her appeal on the shift pattern. She took it badly. #grant_fact:b_okoro_grievance
-> charge

=== charge ===
~ ded_b_tomas_questions += 1
{ ded_b_tomas_questions > 1:
    ~ se_influence(-15, "pressed")
}
{ ded_b_tomas_wary:
    Narrator: Tomás glances at the clock.
}
-> topics

=== kind_word ===
~ ded_b_tomas_kind_given = true
~ se_influence(20, "kind_word")
Tomás Rivera: Thanks. It's a long night.
-> topics

=== leave ===
Tomás Rivera: Mind how you go. #exit_conversation
-> topics

=== function se_influence(delta, reason) ===
~ return 0
```

The influence change goes through the external `se_influence` (bound in every social chat by P10-I1; in
a pretext call by `attachPretext`) with its ink fallback (`00` §12 S1,
validator fallback lint), not a tag inside a conditional, because a tag must sit on a line of content. A
vague answer charges nothing.

- `wary` gives a vaguer answer that grants nothing and leaves the topic open, which holds only for a `+`
  choice. A witness's wary reply hints that kindness helps, and is the same line every time. The `charge`
  step that takes a witness past `wary` gives a tell in the witness's voice or a `Narrator:` line ("Tomás
  glances at the clock."; "Ask me much more and I'll start to wonder why."), and the wary branch opens with
  a matching line ("Narrator: He's stopped meeting your eye.") before the vague answer. No meter.
  A **progress topic** (one that grants no clue but sets a global something else needs, such as
  B's alarm topic) has no wary branch and is a `+ {not <global>}` choice, so wariness can never use it up;
  say in the fixture whether it is charged. `refuses` ends the
  conversation (the threshold's `endConversation` effect). `reports` sets a band flag, and a trigger on
  that flag may run one `deduction_tamper` (§7.6). A witness with no `reports` threshold is a lint warning
  (DL12).
- A topic disappears once its clue is held (`not se_intel_...`), so the player never pays for something
  they know.
- Budget: a witness who holds more clue topics than they answer before `wary` must offer a recovery (the
  kind word, a favour). DL6 warns otherwise (in a strict case a clue could be lost to wariness).

**Press a wary witness (optional pattern, §3.3).** While the witness is wary, one extra choice on the
topic trades the clue now for evidence lost later. The answer comes first, then the forced report
(`#report:<reason>` runs the `reports` threshold's effects and latches it, `report` in
`systems/social-influence.js`; it does not change influence, and a second report does nothing):

```ink
=== ask_unhappy ===
{ ded_b_tomas_wary:
    Narrator: He's stopped meeting your eye.
    Tomás Rivera: I'd rather not talk about people behind their backs. Ask me nicely and I might remember more.
    + [Press him: I need to know now, Tomás.] -> press_unhappy
    + [Leave it for now.] -> topics
}
...
=== press_unhappy ===
Tomás Rivera: Fine. Okoro lost her appeal on the shift pattern. She took it badly. #grant_fact:b_okoro_grievance
Narrator: He's already reaching for his phone as you turn away. #report:pressed
-> leave
```

A trigger runs the tamper and names who talked (the sample assumes each listed cell has a second route, as
DL7 requires; in fixture B as written they have one route each, and the list mixes an innocent's cell
with a guilty one's, §3.6):

```jsonc
{ "id": "t_b_tomas_talked", "on": "global_variable_changed:ded_b_tomas_reported", "where": { "value": true },
  "once": true,
  "actions": [ { "type": "deduction_tamper", "facts": ["b_haddad_access", "b_okoro_device"],
                 "text": "Tomás told someone you were asking. A record has gone missing.",
                 "emptyText": "Tomás told someone you were asking, but you already have what mattered." } ] }
```

Rules: the pressing choice appears only in the wary branch and only for a clue topic; its line says plainly
that this has a cost ("He's already reaching for his phone"), so the player chose it knowing; the tamper's
facts are cells the press did not just grant, each with a second route (DL7); and the tamper `text` names
the witness, so the debrief's evidence-destroyed line is not a mystery. A witness with no `reports`
threshold cannot use the pattern (DL12 already warns). The trigger
above keys on the band flag, which works when the flag is the `reports` threshold's `setGlobal` effect:
`report()` latches `reports`, runs that threshold's effects (`systems/social-influence.js`, `report`, and
`_runEffect`'s `setGlobal`, which writes the global and so emits `global_variable_changed`) and always
emits `npc_reported` (`{ character, npcId, reason, band }`). A band flag set any other way is not written by
a forced report; key the trigger on `npc_reported` (`where: { character: "<id>" }`) then. The `#report` tag
exists (`minigames/helpers/chat-helpers.js`).

### 7.3 Favours

Write `reward` and `onBackfire` freely, and per-suspect stake lists too: none of them reaches the
browser, and the server runs them (§4.1 "Who runs each action"). Only `unlockFact`, `room` and `item` are
public.

```ink
=== marsh_hub ===
+ {se_intel_a_marsh_carry_1 and not deduction_favour_ded_a_marsh and not marsh_asked} [Ask what she needs]
    ~ marsh_asked = true
    Imogen Marsh: My phone is in the cloakroom and the attendant has gone home. Could you fetch it?
    -> marsh_hub
+ {marsh_asked and not deduction_favour_ded_a_marsh and has_marsh_phone} [Give Marsh her phone]
    Narrator: You hand the phone over. #deduction_favour
    -> favour_done
```

- The ask is gated on the fact in `favours.<s>.unlockFact`, which may be any cell of that suspect (this
  amends design 12's first-"want" rule, §13.6). Pick a clue the player has to work for, so the source that
  grants it matters.
- The favour is a real errand. The item sits somewhere the player has to reach (fixture A: the locked
  cloakroom), and the hand-over choice is gated on holding it (`has_marsh_phone`, set by the item's
  `onPickup.setVariable`). The hand-over line carries `#deduction_favour`, and the runtime takes the
  item named in `favours.<s>.item` out of the inventory with the existing `remove_item` action
  (`{ "type": "remove_item", "item": "<id>" }`, §5.5).
- `#deduction_favour` grants every clue on the suspect, runs the favour's `reward` (guilty or not) and,
  if they are guilty, runs the favour's `onBackfire`. Give most favours a reward the player wants (a tip, a
  shortcut, a task), so doing one is a real temptation; name it in the ask ("Do this and I'll tell you
  where the archive key hangs"). The ink plays out what happened in neutral words; the cost and its debrief line come
  from the data, so the truth is stated once.
- `favours.<s>.room` names the errand's room for DL8.
- A favour stays on offer after a verdict on its suspect other than a KO (accused, reported, acted on,
  vouched for). A knocked-out suspect can't be talked to, so a KO ends it. The gate needs no
  `deduction_verdict_<s>` term.
- The brief, or the handler early on, says once: "Don't do favours for anyone you haven't cleared."

### 7.4 Accusations and reports

```ink
=== accuse ===
+ {deduction_verdict_ded_a_okafor == ""} [Accuse Okafor. There is no taking this back.]
    Narrator: You tell Okafor what you've found. #verdict:accuse
    -> accused
=== accused ===
{ deduction_outcome_ded_a_okafor == "right_guilty": Dr Okafor: How did you... | Dr Okafor: You're making a mistake. }
Dr Okafor: We're done here. #exit_conversation
-> hub
```

(`Dr Okafor` stands for her `displayName`, whatever fixture A sets.)

- `#verdict:accuse` names the conversation's NPC. From any other conversation, name the suspect:
  `#verdict:accuse:ded_a_okafor`, `#verdict:report:ded_b_okoro`.
- After the tag, read `deduction_verdict_<s>` and, when the case reveals now, `deduction_outcome_<s>` on
  the next line or knot (the next `Continue()`) in person chat, or behind a player choice in phone chat
  (§5.3 timing note), for the reaction.
- Offer an accusation only once per suspect (`deduction_verdict_<s> == ""`), and say in the choice text
  that it cannot be undone.
- Ink is served whole, so every suspect's accusation reaction has the same branches: a `right_guilty` arm
  and a `wrong_guilty` arm, both written in that suspect's voice, guilty or not. A reaction branch written
  only into the guilty suspects' ink names them before the case does. The dialogue review checks it (the
  lint cannot read tone), as it checks tone parity (§7.1).
- The verdict tag waits for the server (up to 5 s), so the next line reads the server's values. If the
  connection is down the line after it sees `deduction_verdict_<s>` still `""`; write the reaction so that
  a neutral line also reads well ("Dr Okafor: We're done here.").
- Under `reveal: "end"`, an action timed `"at": "verdict"` shows its effect at the verdict and so tells
  the player how the call went (DL9 warns on each). Use it only where that is the point (the "Speak up"
  pattern); otherwise let the stakes wait for the close.
- With the nudge on, a case may warn before a guess: a per-suspect fixed line, gated on `not
  deduction_decidable_<s>`, before "This can't be taken back" ("You've still got blanks on Okoro. Name her
  anyway?"). Write one line per suspect; never interpolate a name into a voiced line.
- Tags go on a content line after the choice, not on the choice line itself.
- **A device as a verdict** (§13.1 Q12, §3.8): a seal lever, a network isolation map or a door the player
  locks on someone may record an `act` verdict with no conversation, after a warned confirm. On a plain
  object, use `triggerOnInteract: [{ "type": "confirm_action", "text": "<what this does to them, and that
  it can't be undone>", "confirmLabel": "<the act>", "cancelLabel": "Not yet", "onConfirm": [<the device's
  effect>, { "type": "verdict", "kind": "act", "suspect": "<s>" }] }]`, written in the same register as a
  spoken accusation. On a minigame whose own commit step warns (it asks before it acts), put the `verdict`
  in its completion actions or in a trigger on its completion event or global. Either way it needs
  `when: "anytime"` and `act` in `allowed` (DL12 ⚠️ for a device verdict on a plain object with no
  `confirm_action` around it). It does not close the case unless its `onConfirm` also holds
  `verdict_close` after the `verdict`; then the confirm text must name the suspect and say the case closes
  (§3.8), and it may be the case's only close route.

### 7.5 Closing the case: warn first

The house rule (`README_scenario_design.md` "The ending convention", rule 1): the choice that ends things first gets a line in the
speaker's own voice saying this closes it, with "Not yet". A report may name any number of suspects, and
nothing in it may suggest how many are guilty. For a case:

```ink
=== report_hub ===
Name anyone the evidence supports.
+ {deduction_verdict_ded_b_okoro == ""} [Name Okoro. This can't be taken back.] -> name_okoro
+ {deduction_verdict_ded_b_lindqvist == ""} [Name Lindqvist. This can't be taken back.] -> name_lindqvist
+ {deduction_verdict_ded_b_haddad == ""} [Name Haddad. This can't be taken back.] -> name_haddad
+ {deduction_verdict_ded_b_morgan == ""} [Name Morgan. This can't be taken back.] -> name_morgan
+ [That's everyone I'm naming] -> close_check
+ [Not yet, I want to check something] -> hub
=== name_okoro ===
Narrator: You give Nair a name: Ngozi Okoro.
Noted. #verdict:report:ded_b_okoro
+ [Go on] -> report_hub
=== close_check ===
Anyone you haven't named is cleared, the shift report goes up tonight, and that ends the exercise. Sure?
+ [Yes, send it] -> send
+ [Not yet, I want to check something] -> hub
=== send ===
Done. I'll take it from here. #verdict_close #exit_conversation
-> hub
```

- **Phone chat** applies tags as each line is read (F16) or, before F16, per batch; in both a player
  choice is the safe beat, and slow tags run on a chain after the fast ones (§5.3 timing note): the "Go
  on" choice after each name lets the tag run before `report_hub` evaluates its guards again, so a named
  suspect's choice is gone. Nair's reply in
  `send` cannot read the outcome globals (they are written by `close()` after this batch), and under
  `reveal: "end"` it should not: the debrief carries the outcome.
- A **training episode**'s close warning also says that finishing ends the exercise
  (`README_scenario_design.md` "The ending convention", the training-episode list), as Nair's does; a story's says it closes the case.
- **The engine's ending warning** (`README_scenario_design.md` "The engine's ending warning"). The
  case's own "Not yet" is about the case; the engine's question is about open optional objectives. A
  deduction case does not need `#ending_check` on its close line: closing the case opens the debrief,
  which can be reopened, and the mission's ending waits for the debrief's Finish, which asks the engine's
  question itself (§5.5 "Endings" step 0). An author may still put it on the close line, to ask before the
  case closes: put `#ending_check` inside the brackets of the confirm choice
  (`+ [Yes, send it #ending_check] -> send`), in phone and person chat alike (`README_scenario_design.md`
  "Endings and calls", "The engine's ending warning"). Never the line form. DL12 ⚠️ on `#ending_check` on a
  line that also carries `#verdict_close`. An object's or the final call's close needs
  nothing extra, since Finish asks. `mission.json` `"endingCheck": false` turns both off. The validator's
  ending lint counts a scenario with `social.deduction` as warned (P10-C1, §5.10).

- `#verdict_close` sits in a knot reached only through a choice whose sibling starts "Not yet" (DL12
  checks the sibling). Mention anything obvious left undone.
- `#verdict_close` is the last action tag on its line: put `#unlock_door`, `#set_global` and the rest
  before it, so they run while the chat still holds its NPC context (DL12 ⚠️). `#exit_conversation` may
  follow it, since the chat reads that tag after the line, not in the tag loop.
- An object that closes the case uses `confirm_action` with the warning as its text, `cancelLabel: "Not
  yet"` and `verdict_close` in `onConfirm`; cancelling is the "Not yet".
- The debrief opens after the conversation or confirm closes. The mission's own ending comes after the
  debrief's Finish (§5.5 "Endings"). Do not end the scene with `#complete_task` for the conclusion in the
  same knot: Finish does it.

### 7.6 Tampering

Three ways to author a tampering beat, all ending in a `deduction_tamper` action:

- **A timer:** a `timers[]` entry with `startOnGlobal`, `delayMs` of at least 120000 (two minutes of game
  time) and `actions: [{ "type": "deduction_tamper", "facts": [...] }]`
  (`ui/scenario-timer-dispatcher.js`). Show a countdown only if the mission wants pressure, and give a
  warning beat before it fires ("The train is slowing").
- **A witness report:** the witness's `reports` threshold sets a band flag; a trigger on
  `global_variable_changed:<flag>` with `"where": { "value": true }` runs the tamper.
- **A stake:** a `deduction_tamper` in `onWrongGuilty` or `onMissedGuilty`.

The lists that can run before disclosure (a timer, a report, a stake under `reveal: "now"` or `"at":
"verdict"`) hold, between them, cells of innocent and guilty suspects alike: the toast names the faded
cell's suspect, so guilty cells alone would name them (§3.6, DL32(e)).

For each fadable fact, gate the route it closes on `deduction_faded_<fact>` (trigger `condition` or ink
condition), set `closedBy` on that route, and provide a second route without `closedBy`. The `facts` list
is in the order the opposition would go for them; the first not yet held is faded.

A fade gates only the grant; the source object stays in the world and can still be picked up and read.
So a fadable source's **own text must not state the clue** (the `grant_fact`'s fact text carries it): a
luggage label reads "Reserved: S. Sato" and the archive pass is in the fact, not on the label. Otherwise
the player reads the clue the board calls "Evidence destroyed". The alternative is a plain
`triggerOnInteract` object (not a notes pickup) whose gated trigger grants, with a second, ungated trigger
on the same event that shows a hint ("The label has been torn off.") when the fact is faded. The same
holds for any route gated on a `cost: true` global: its source's text must not show what it no longer
grants (a `textVariants` entry keyed on the global).

### 7.7 Fingerprint sources

`fingerprint_identified:<owner>` fires once per owner for the whole game: samples merge per owner and the
event fires only on the first identification (`systems/biometrics.js:90-97`,
`systems/biometric-samples.js:110-119`). So give each owner's prints to one dusted object in a deduction
case, or key the trigger on `fingerprint_collected:<owner>` with `"where": { "objectId": "<object>",
"identified": true }`. DL18 warns when an owner's prints are on more than one object and a trigger uses
`fingerprint_identified`.

### 7.8 The unique item

When a one-of-a-kind clue first arrives through a **sighting** (a camera, a witness, an item seen; never
the KO drop, which is already a verdict), offer the choice from the handler.

A handler's call that opens on an event is an `eventMappings` entry with `"conversationMode":
"phone-chat"`, `"targetKnot": "<knot>"`, `"onceOnly": true` and a `condition`. For a sighting it never keys
on the cell's own `se_intel_<cell>` global, which would ship in the handler's data and name whose clue is
the unique one (DL32(f) error; §4.1 "Room and NPC data in a case"): the case's `onEarn.<cell>` holds a
`set_global` of a neutral global (`a_key_sighted`, declared false) with the owner's no-verdict test as its
`condition` (`globalVars.deduction_verdict_ded_a_okafor === ''`, read by the server). A call that an `onEarn` global opens reads that global in its ink, never `se_intel_<cell>`: on a flag lock's `/unlock` answer the global is written before the cell is granted in the browser, and the mapping keys
on `global_variable_changed:a_key_sighted` with no suspect in its own condition. Without
`conversationMode` a `targetKnot` is only a bark, and the validator marks it ❌ INVALID. A mapping meant
as a short message uses `bark`, with `barkDelay` to delay only the bark (it runs after the mapping's actions
have run, and is dropped if the mapping's condition lapses); use `delayMs` when the whole mapping must wait
for an open minigame to close. A `phone-chat`
mapping with no delay ends whatever minigame is open (`endMinigame(false)`) and opens the phone 500 ms
later (the conversation branches of `_handleEventMapping` in `npc-manager.js`), which would cut off the chat the verdict came from, or close the board,
and lose the reply lines and `#exit_conversation`. So **every handler-call mapping that a verdict, a grant
or a global write can fire carries `"delayMs": 600`** (500 to 800): a delayed mapping waits for the open
minigame to close and re-checks its condition then (`_scheduleDelayedMapping` in `npc-manager.js`). A pending delay is lost on
a reload; the hub re-offer below covers that. The close's debrief waits while a delayed mapping is pending
and for 1 s of idle after it (§5.5 "The debrief, once"), but a handler call keyed on `deduction_closed` or
a `deduction_outcome_<s>` would still fire as the debrief opens and end it, so key end-of-case calls on a
global `onClose` sets at Finish instead (DL12 ⚠️). The player can close
the call before choosing, and a `onceOnly` call is spent once it closes, so the handler's hub offers the
same choice again: `+ {a_key_sighted and deduction_verdict_ded_a_okafor == "" and a_key_choice == ""}
[About the key] -> key_seen` (the neutral global again, so the choice's words name no one), and for each forced warned close `+ {a_thrown_out
and not deduction_closed} [They're onto me. Get me out.] -> thrown_out` (C: the same for `c_pull_out`).

A mission's first handler message is a `timedConversation` on the phone NPC: `{ "delay": 1500,
"targetKnot": "start", "waitForEvent": "game_loaded", "skipIfGlobal": "<x>_briefed", "setGlobalOnStart":
"<x>_briefed" }` (`<x>_briefed` declared false), so it opens once and never on a reload. The `start` knot
says the brief's lines and goes to the hub. Never a `game_loaded` phone `eventMappings` entry.

The choice itself, in the handler's phone ink:

```ink
=== key_seen ===
{ deduction_verdict_ded_a_okafor != "": -> hub }
Only one of those keys exists, and Okafor has it. What do you want to do?
+ [Confront her now. This can't be taken back.]
    ~ a_key_choice = "confront"
    Narrator: You go straight to Okafor. #verdict:accuse:ded_a_okafor
    ++ [Go on] -> key_after
+ [Leave her be and watch where she goes]
    ~ a_key_choice = "follow"
    Fine. Watching her doesn't stop her tonight. She still needs naming.
    -> hub
+ [Have it taken off her at the door tonight. This can't be taken back.]
    ~ a_key_choice = "seize"
    I'll have a team take it off her at the door. #verdict:act:ded_a_okafor
    ++ [Go on] -> key_after

=== key_after ===
{ deduction_outcome_ded_a_okafor == "right_guilty": That's one key the ritual won't have. | That didn't land the way I hoped. }
-> hub
```

Phone ink puts no prefix on the contact's own lines (`Narrator:` is fine). In phone chat a line that
reads a verdict or outcome global sits behind a player choice after the tag (§5.3). Every knot returns to
the hub. Every option sets the global the credits read.

- The choice is offered only while the owner has no verdict, and each verdict names the suspect, because
  the conversation is with HaX.
- Every option that deals with the owner is a verdict ("confront" is `accuse`, "seize" is `act`, so the
  case must allow both); an option that only defers says that the suspect still needs naming. An option
  the handler agrees to must never be graded as a miss.
- Each branch changes something later (a line, a door, the credits), as moral choices do elsewhere in
  the series.

### 7.9 Briefs

- State every profile's `text` and the `briefText` (when disclosed) verbatim (DL9, DL10).
- Do not say or imply how many suspects are guilty (§3.1), unless the case sets `guiltyCount`; then state
  that number once, plainly, in the brief, and never a different one. Without `guiltyCount`, DL10 warns on "exactly/only <n> of
  them/you/these/the suspects", "exactly/only <n> people/suspects/<noun>s", "one of them/you/these
  is/was", "<n> of them/you/these", "the one who", and "the <guilty noun>", "the real <guilty noun>" and
  "Not the <guilty noun>" in the brief, `briefText`, `verdictNoun`, the board `title`,
  `closeHint`, `debrief.closingLine`, the objectives' aim and task titles and the `mission.json`
  `display_name` and `description` (a title such as "The sleeper" or "Identify the insider" says there is
  one; fixture C is named "Safe house" for this reason).
- Write about the opposition without number ("anyone here who serves the lodge"), including reactions
  that can fire for several suspects ("You let them walk", not "one of us"). DL10 catches only its
  patterns, so the dialogue review checks this by reading.
- Say the favour rule once if the case has favours (§7.3).
- When a profile uses `markedAtLeast`, the brief says in one sentence, in the mission's fiction, what
  makes a clue marked and how the board shows it (the marked icon and the `markedLabel`).
- Gloss jargon in clue text the first time it appears (Codex, sigil, burner, RFID cloner, sleeper).
- A workplace case (fixture B) says once, in a character's voice, that a profile match justifies a
  referral and an interview, not a finding (`deduction/sidecar/LEARNING_DESIGN.md` R1); with the action
  nouns the board says the same.
- Profile clauses and clues describe access, actions and operational items, never personal traits
  (ethnicity, faith, age, health, union or political membership). Eldritch Hacker cult markers stay
  operational (a sigil ring, a burner SIM, a post wanted in the Archive). A cult tattoo (§4.3's spiral) is
  an operational mark, like a sigil ring: a sign of membership the cult gives, not a trait of the person.
- A workplace case's brief says what the investigator may read (B: the badge log, the HR summary,
  the network device list).
- Vary who is guilty by background. Real missions must; a fixture recast is optional (both Igbo-surnamed
  suspects, Okoro in B and Okafor in A, are guilty).

### 7.10 Credits and endings

Story missions end in credits from a music event (`README_scenario_design.md` "The ending convention", rule 3); training episodes
end on the success screen (`README_scenario_design.md` "The ending convention", the training-episode list). For a deduction case:

- Finish runs `onClose` last (§5.5): its tasks first, then its ending global (`a_ending`). For a story, the
  music event with `credits` and `closingCard` keys on `global_variable_changed:a_ending`. For a training
  episode, the closing task completes the conclusion aim with `conclusionScreen: { "type": "success" }`,
  whose title and body stay neutral ("Case closed"), because they cannot change with the outcome
  (`ui/success-screen.js:52-60`); the debrief carries the outcome.
- **A loss must never say "MISSION COMPLETE" anywhere** (user Q4, 2026-10-22: the mission still concludes;
  the skipped solved task lowers the score only under `tasks` scoring, §3.9). A strict case has two music entries on the ending trigger: one with `"condition":
  "!globalVars.mission_failed"` (the victory playlist, `headerText: "CASE CLOSED"`), one with
  `"condition": "globalVars.mission_failed"` (a non-victory playlist, `headerText: "MISSION FAILED"`, a
  credits title line such as "THE RITUAL COMPLETED", and its own closing card)
  (`music/scenario-music-events.js:98-161`). Every strict or costly case (one music entry or two) also sets
  the conclusion screen `{ "type": "bond_visualiser", "bondVisualiserOpts": { "headerText": "CASE CLOSED" } }`
  and a scenario-level `"creditsOverlay": { "ticker": ["CASE CLOSED", "<mission name>"] }`, or sets
  `"creditsTheme": "cyber"` (the README's pick for anything outside the SAFETYNET campaign), because the conclusion screen opens before the music entry and again on reload, and the
  default ticker reads "MISSION COMPLETE … WELL PLAYED, AGENT" (§5.4). DL9(h) makes each missing piece an
  error, and DL9(e) rejects a strict case with a `success` conclusion screen.
- Outcomes reach the ending through conditional lines (`music/closing-sequence.js:11-38`), and the music
  entries ship whole in the bootstrap (`filtered_scenario_for_bootstrap`, `game.rb`, strips no music,
  trigger, timer or `eventMappings` data), so every line keeps **outcome parity** (§3.9): a line that tests
  one suspect's `deduction_outcome_<s>` against a value exists for every suspect with that same value.
  `{ "text": "Marsh walked free.", "condition": "globalVars.deduction_outcome_ded_a_marsh === 'missed_guilty'" }`
  is right only beside "Okafor walked free.", "Venn walked free." and the rest, one per suspect; the lines
  for outcomes a suspect cannot have never show. Prefer the counts (`deduction_wrong_calls >= 1`,
  `deduction_solved`), a truth-neutral pair (`right_*` against the rest) or the verdict the player chose
  (`deduction_verdict_<s> === 'guilty'`) where a line does not need a name. DL32(c) checks it.
- A line's **text** keeps parity too (§3.9 "Text parity"): a credits line keyed on the player's own choice
  (`a_key_choice === 'confront'`) still ships from load, so it names a role, not the suspect whose clue
  it states ("You faced the keyholder down in the hall."). DL32(f) checks it. `debrief.closingLine` is
  sent with the reveal, never in the bootstrap (§4.1), so it may name the answer.
- Where something must happen between the debrief and the credits (fixture A's sanctum), `onClose` does not
  set the ending global; a later warned beat does (§9.2).

### 7.11 Minigames as sources, gates and verdicts

The rules behind the patterns of §3.12. The lint id follows a rule where one checks it; the rest are for
the K packets and the reviewers.

- **Grants on objects.** `triggerOnInteract` runs before the lock, the container, a pickup and the
  minigame. A grant goes on an unlocked, non-takeable plain object, or on a trigger keyed on the scene's
  event or the item's `item_picked_up` (DL25 for a locked object, DL26 for a container, a takeable item or a
  minigame object). Locked evidence sits in `contents`.
- **Log filters (P3).** The single flaggable anomaly is a **non-suspect** row (a staff badge used twice at
  once), so completing the log singles out no suspect; the K packet's review checks it, as no lint can read
  who a row names. One completion grants every row, so a log holds where-facts only, never a carry or want
  fact, until E7's per-record writes. No relabelled VPN log as a door log in a shipped Eldritch Hacker
  mission until E8 (Q11); the fixtures may keep it. An Eldritch Hacker door log uses the `ops-log`
  `door_controller` source (server-held rows, needs a `gameClock`); a relabelled VPN `log-filter` is for
  fixtures only. The ops-log's one anomaly flag follows the same non-suspect rule.
- **Pretext calls (P10).** One pressure meter per topic: a topic is either asked in a pretext call (its
  suspicion meter, granting through `pretext_ask`) or in a witness hub that charges influence (§7.2), never
  both.
- **Case displays (P11).** command-board `timeline` and `statusRows` conditions, and alarm-panel lamps, read
  only `se_intel_*`, `deduction_faded_*` and the case's own public globals (stops, stakes), never
  `deduction_outcome_*`, `deduction_decidable_*`, `deduction_verdict_*` or the runtime's own state globals
  (`ded_mark:*` and the other `ded_*` keys) (DL27 errors on
  the outcome and decidable families, which carry the grade and the nudge). Event time goes in the entry's
  text; the board stamps discovery time. Give the board its own `timeline` (without `extendBuiltIn`, the
  sis01 entries stay out).
- **Dusting (P4).** Every dusting clue has a second route that a lost lift opens (a trigger on
  `fingerprint_collected:<owner>` with `where: { objectId, identified: false }` setting a global that opens a
  witness's fallback topic, as §9.2 and §9.4 do) or a second surface (DL28).
- **Money trails (P7).** Until E10, a mixer-match trace grants every depositor at once: include at least one
  innocent depositor among the traced senders, and keep the trace to the want slot, so one trace cannot
  decide two guilty suspects together.
- **Report forms (P8).** No single "Who did it?" radio group: one section per suspect, or the concern
  form's multi-pick (after E3). A coverage form's triggers stay `once` (it reopens blank and re-runs its
  actions until E11).
- **Device verdicts (P9, Q12).** A device records `act` only after a warned confirm that names the one
  suspect, with `when: "anytime"` and `act` allowed (§7.4). Its `authVar` is set from a call or an earned
  global, never from `deduction_decidable_*`, and no trigger on a `deduction_decidable_*` global runs a
  `verdict` (DL29). Author a `set_global` of the esd-pushbutton's `activatedVar` in its `completionActions`
  until E6.
- **Lockouts (P12).** A failed guess or a lockout (`password_failed:<id>`, `where: { attemptsRemaining: 0
  }`) never runs `deduction_tamper`; at most it starts a wait or sends the player to the people who hold
  the credential. A fade belongs on a wrong accusation (`onWrongGuilty`, `escalation`), and DL7 then
  requires the second, ungated route (a witness who knows the password's meaning, or the post-it).
- **Gates that signal only.** inbox-triage is a round gate, never a per-message clue source; a concern form
  can open a step on `<prefix>done` but cannot be the `report` channel until E3.
- **Backups (P6).** One restore per game (fixed global names); declare `network_isolated: true` (§5.13); a
  compromised pick costs a tamper or a closed route, never the case.
- **Handles (P1).** A forum handle names an account, not a hand: never let one handle map one-to-one to a
  guilty suspect; give it to an innocent too, or make it one marked clue of several.

## 8. Validator rules (deduction lints DL1 to DL33)

The ids are lint ids ("deduction lint"), not design-12 work items; design 12 has none.
`scripts/validate_social/deduction.rb` (`module ValidateSocial::Deduction`, `def self.check(ctx)`, the
area pattern of `scripts/validate_social/board.rb`) runs DL20 first, whatever `social.deduction` holds,
and returns after it when the block is missing; then DL1 to DL15, DL17, DL18, DL21 to DL24 and DL27 to DL33. **DL5, DL6,
DL8 and DL21 are skipped once DL1 to DL4 report any error**: their input (the cells, the rules, the truth)
cannot be evaluated, and the Ruby evaluator returns `nil` on a rule that fails `validate_rule` (§5.1). The
other rules still run. (`Deduction` is a separate hook called beside `Exercises.check` and `DmApp.check`,
before `ValidateSocial.check`'s `return issues unless json['social'].is_a?(Hash)`, so DL20 also fires on a
scenario with a deduction board and no `social` key at all; §5.10.) `scripts/validate_social/triggers.rb`
runs DL16 for every scenario with a `triggers` key, and DL25 and DL26 over every scenario's objects.

**Which lints run where** (the rule is §4.10, invariant 8). Every hook returns an empty list at once when
its key is absent. DL25 and DL26 are the only lints that run on every scenario, with or without the new
keys; both are ⚠️ (they never change the exit code), and the corpus run shows no hit. DL20 and DL24 run
only when a deduction board is named somewhere (a `case-file` with `mode: "deduction"`, a
`#trigger_minigame:case-file` tag or an `openMinigame`). DL16 runs only when the scenario has `triggers`.
DL1 to DL15, DL17, DL18, DL21 to DL23 and DL27 to DL33 run only when `social.deduction` is present (DL29
also reads a trigger that holds a `verdict`). A scenario with none of the new keys therefore gets the same
validator output as before, line for line, with and without `--strict-social`.

**Exit status and labels.** Every `❌` from `Triggers.check` and `Deduction.check` fails the run, with or
without `--strict-social` (the flag no longer changes the exit code; every unlisted `❌` exits 1), and they
run under `report.run_check('social', …)`, so they carry the stage `social` for the known-failures list. No
lint here adds an entry to `scripts/validator_known_failures.json`: the corpus gains no `❌`, and the four
`test_social_deduction_*` fixtures exit 0. Errors read `❌ ERROR: <AREA>:` and warnings `⚠️ <AREA>:`.

**Action key checks.** The deduction lints key-check the `social.deduction` action lists themselves
(`onRightGuilty`, `onWrongGuilty`, `onMissedGuilty`, `onRightClear`, `onClose`, `escalation[].actions`,
per-suspect lists, `favours.<s>.reward`, `favours.<s>.onBackfire`, and any `confirm_action.onConfirm` among them): each action's
type must be in `scripts/action_key_table.json`, and its keys must be that type's table keys plus `at` and
`cost`. `at` and `cost` are legal only in these lists; `triggers[].actions` is an ordinary action list
where they are not used. The engine-wide `check_action_keys` and its always-allowed set are unchanged, and
these lists are not added to `ACTION_LIST_KEY_NAMES`. DL14 and DL16 read the known action types from the
table (parsed from `scripts/action_key_table.json` inside the social files, which load without
`validate_scenario.rb` in the in-process tests), not from a hand-kept list.

**Where the scenario is.** DL9(g) reads `mission.json`, and DL10 reads `mission.json`'s `display_name` and `description` and a
brief given as an ink file; both resolve against `ctx.scenario_dir`. P10-C1 adds a `scenario_dir:` keyword
(default `nil`: scoring then counts as `tasks`, and the ink brief and description are not read, with a
⚠️ "scenario folder unknown", which `Deduction` emits, only when `social.deduction` exists) to
`ValidateSocial.check` and its `Context`, and passes
`File.dirname(erb_path)` from `validate_scenario.rb` at the `social_issues = ValidateSocial.check(` call (merge
main into the branch first; `validate_scenario.rb` is a busy file). The in-process tests pass `scenario_dir:` to their temp copy, which holds a
`mission.json`. Every small fixture (`final_call/`, `layout/`, `after_wrong/`, `opening/`, `strict/`,
`favour/`, `trust/`) holds its own `mission.json`, a copy of `good/`'s (`strict/`'s with `"scoring":
"tasks"`).

**Who builds what.** P10-C2a builds the simple sets (*cells*, *routes of a fact*, *fadable facts*, *ink
text*, which DL10 and DL15 (C2a) and C2b's *code given freely* read, and *the
ending*, which DL22 (C2a) and DL12 (C2b) both read) that DL3, DL13, DL14 and DL22 need. P10-C2b builds the
rest (reachable facts, after a wrong call, opening rooms, gate readers, recovery choice, close knot) and
the rules that use them; *room of a route* is P10-B's `lib/break_escape/deduction_routes.rb`
(`DeductionRoutes.room_of`), which the validator `require_relative`s and the server's claim check calls,
so both place a route the same way; including DL14's favour-room warning. Four C2a clauses are tested
only on C2b's small fixtures (DL10's marked-brief and `closeRoute` checks on `trust/`, DL14's `trust`
value-kind on `trust/`, DL14's `unlockable` on `opening/`), so **C2b may fix a fault those cases find in
C2a's section** of `deduction.rb`, the one exception to "its own section", and lists each such fix in its
report. Every deduction message starts `deduction: DL<n>: ` inside the existing `Mail.err` /
`Mail.warn_` helpers (`def self.err` and `def self.warn_` in `validate_social/mail.rb`), so it reads `❌ ERROR: SOCIAL: deduction: DL6: …` or
`⚠️ SOCIAL: deduction: DL8: …`; every trigger message starts `❌ ERROR: TRIGGERS: DL16: ` / `⚠️ TRIGGERS: DL16: `.
The message columns below give the text after that prefix. Tests take the rule from `/: DL(\d+): /`. The
prefix carries only the number, so a co-fire named by sub-clause or as a second message of one rule
(DL9(a) beside DL9(b), DL14's `initiallyHidden` beside another DL14 message) is matched by its message
text (a fixed substring of the message column). The evaluator calls go through the Ruby port (§5.8). Schema shape (DL19) is checked by the schema, not by these
modules.

**Fixtures and tests.**

- `test/js/fixtures/social_deduction/good/`: `scenario.json` (fixture B's data, §4.9, with its rooms and
  NPC records), `mission.json` (`display_name`, a `description` ending "Not a mission." as in §4.9's DL10
  check, `difficulty_level`, and `"scoring": "completion"`), and `ink/`, a **stub set**: each story holds
  only what DL6, DL7, DL8, DL10, DL12, DL18, *room of a route* and the existing social lints read, and no
  other dialogue. That is: the knots, choices, conditions and tags; `VAR` lines for every character
  influence global and synced variable (`VAR ded_b_tomas_influence = 0`, `ded_b_tomas_wary`,
  `ded_b_tomas_questions`, `ded_b_tomas_kind_given`, `b_heard_alarm`, the `se_intel_*` it reads; every
  `ded_b_tomas_*` VAR but the influence global is in §4.9's `syncedVars`); `EXTERNAL se_influence` with its
  fallback function; the `~ se_influence(n, …)` cost and recovery lines; Nair's ungated opening line with the
  cabinet code 7310 and her report-hub lines (DL8 and DL10 read them); Lindqvist's `#give_item` and his
  alarm-gated code choice with 4417. It declares no `ded_b_tomas_latched` VAR. It also carries B's
  Lindqvist `debrief.notes` entry (§9.1), so DL14's note cases mutate it. The clean fixture gives no issue
  of any kind (no error, no warning, from any lint). Every NPC `storyPath` in it
  points into the fixture itself (`test/js/fixtures/social_deduction/good/ink/<story>.json`), and the test
  copies the folder to that same relative path under the temp root, as the pretext model does; P10-K-B
  rewrites the `scenarios/test_social_deduction_b/` prefix when it mirrors B's records (the same holds for
  `final_call/` and `layout/`). P10-K-B mirrors into it, and into `final_call/` and `layout/`, any change
  to B's data or to the lines above (data and tag placement), not other dialogue. The tests copy the folder into a
  temp `repo_root`, as `test/js/validator-social-pretext.test.mjs:48-68` does, and call
  `ValidateSocial.check` in-process (`test/js/validator-social-options.test.mjs:28-35`) with
  **`valid_item_types: nil`**, as the options test does. Do not copy the pretext test's
  `valid_item_types: Set.new([...])`: without `case-file` in it, `social_object_sprites` errors on B's
  case-file board and the clean fixture fails. Each "Bad case" is
  a **one-change mutation of fixture B** unless the column names its own small fixture. A test passes when
  the output **includes the expected message and no message from any other DL rule, except the co-firing
  rules the column lists**. A listed co-fire **must** appear, except one marked "(may)". **Staged
  co-fires:** P10-C2a's cases assert only the co-fires from rules already built when C2a lands (its own,
  P10-B's and the existing social lints); a listed co-fire from a C2b rule (DL5–DL9, DL12, DL18) is written
  into the case marked "after C2b" and not asserted, and the "no other DL rule" check ignores those rules
  until then. The cases this covers today: DL1 → DL12 (Nair's report tag), DL11 → DL12 (no delivery route
  for `ko`), DL14 `remove_item b_cabinet_key` → DL9, and §11.5's DL14 `reveal_hostiles` cases → DL9(a).
  P10-C2b turns those assertions on, as an exception to "its own cases" in the test file (beside the
  C2a-section exception in "Who builds what"), and lists each one in its report. Fixture B's
  expected statuses for every DL6, DL7 and DL8 mutation are in `conformance.json`, so the derived-set lints
  are checked against data, not hand arithmetic (DL7's: Okoro guilty by the pigeonhole step; Lindqvist,
  Haddad and Morgan clear).
- `test/js/fixtures/social_triggers/good/`: `scenario.json.erb`, a scenario with `triggers` and no
  `social`, and `mission.json` with `display_name`, `description` and `difficulty_level` (the CLI's
  directory check exits 1 before any lint without them, `check_scenario_directory_structure` in
  `validate_scenario.rb`). The CLI exit-status test follows `test/js/validator-social-framework.test.mjs` (it
  runs the CLI on the temp copy's `scenario.json.erb` path with `--no-graph --skip-ink`); the bad case
  mutates that temp copy.
- Schema cases (closed shapes, enums, DL19) are added to `test/js/validator-social-schema.test.mjs`, on
  `test/js/fixtures/social_schema/base.json`, which gains a small `deduction` block, one fact with a
  `deduction` field and one trigger.

**Derived sets used below.**

- *Cells*: the clue facts (intel facts with `deduction`).
- *Routes of a fact*: its authored `routes`, plus a `favour` route for every cell of a suspect with a
  `favours` entry.
- *Fadable facts*: every fact named in any `deduction_tamper` action anywhere (stakes, favours, triggers,
  timers, `triggerOnInteract`).
- *Room of a route* (`lib/break_escape/deduction_routes.rb`, P10-B; plain Ruby on the scenario hash): `room` if given. `npc` → the room whose `npcs` holds it. `object` → the room whose
  `objects` holds it. `favour` → the favour's `room`. `trigger` → inferred from the event and `where`:
  an `objectId` or `itemId` naming a room object, or an item in a room object's `contents`, gives that
  room; an `itemId` in an NPC's `itemsHeld` gives that NPC's room when some `#give_item` in that NPC's ink
  would hand **that item** over (a gift or trade), judged per item as `giveItem` does
  (`npc-game-bridge.js:209-245`): the first `itemsHeld` entry matching the tag's type and, if given, its
  selector (id, `opens_lock`, `key_id` or name), a bare `#give_item` hands nothing over (`minigames/helpers/chat-helpers.js:155` refuses it), so it matches no entry; else **none**
  (getting it needs a KO, which is itself a verdict); a cell earned by an item's `revealsFacts` has no route entry: when that item sits in an NPC's `itemsHeld` and no `#give_item` of that NPC hands it over, the cell counts as a server-earned route of room **none** (a KO drop) for DL6 and the reachable set, and a held item that some `#give_item` does hand over takes that NPC's room; `card_cloned` or `card_emulated` with `cardName`
  gives the room of the NPC whose `itemsHeld` or `rfidCard` has a card of that name (the clone takes its name
  from `rfidCard`, `chat-helpers.js` `clone_keycard`);
  `connectedRoom` and `room_entered:<r>` give that room; `global_variable_changed:<g>` gives the room of the
  object whose completion writes `g`: a log filter's `completionActions`, an object's `triggerOnInteract`
  `set_global` (B's badge log), a shredded document's `stateWrites`, a `forensic_data_platform` object's
  `minigameData.reviewedVar` or `confirmedVar` (B's device list; when a key is absent the
  minigame writes `fdp_reviewed` or `forensic_chain_verified`, so read those defaults too), or, for the fixed globals the backup recovery minigame writes (`backup_restore_initiated`,
  `backup_recovery_source`, `recovery_eta_hours`, `backup_reinfected`,
  `minigames/backup-recovery/backup-recovery-minigame.js:336-342`), the room of the scenario's
  `backup_recovery` object. `timer`, `osint`, `mail` and anything not inferred → unknown, with a
  ⚠️ "route room unknown; set `room`".
- *Reachable facts*: every cell with at least one route that has no `closedBy` (or whose `closedBy`
  fact is not fadable), whose room is not **none** (a KO drop: a route of room none, or an item in an NPC's `itemsHeld` whose
  `revealsFacts` names the cell with no `#give_item` that hands that item over, *Room of a route*; it counts only when attacks are on, and then
  only for DL6's warning), and whose room is not *beyond the close* (a room whose
  only unlock is an `#unlock_door` beside a `#verdict_close`, or an `unlock_door` beside a `verdict_close`
  action). (Worst case: every tamper fires before the final verdict, and nothing that needs a KO counts.)
- *After a wrong call*: the reachable facts again, with every global that any wrong-guilty list sets (with
  or without `cost`) set true, every `lose_ally` in those lists applied (its `global` set; the NPC's routes
  dropped when `leave` is true) and every `remove_item` applied. Gate conditions are evaluated with those
  values: a route whose gate then fails is closed, and a line, `#give_item`, `#unlock_door` or code whose
  only gate then holds counts as given freely (a contact's bedroom `#unlock_door` after `c_keycard_revoked`), except an
  `#unlock_door` or `#give_item` from the NPC wrongly accused. A door needing a removed item closes unless
  another way opens it.
- *Opening rooms*: `startRoom`, plus every room reachable from it through doors that are **open from the
  start**, breadth-first over `rooms.<id>.connections`. A door is open from the start when its destination
  has no `locked: true`, or when the player can open it at once: its key, keycard or RFID card is in
  `startItemsInInventory`; or its key or card **lies loose** in an opening room; or it is given by an
  opening-room NPC's `#give_item`; or the door is opened by an opening-room NPC's `#unlock_door`, which
  counts only when that NPC lists the room in its `unlockable` (the server refuses an NPC's unlock
  otherwise, `validate_npc_unlock` in `app/models/break_escape/game.rb`; without it, a DL8 ⚠️ "NPC '<n>' unlocks
  '<r>' but its unlockable does not list it", beside DL14's error). An NPC's `unlockDoor` **event mapping**
  needs no `unlockable` and no encounter: the server accepts an NPC unlock when any of that NPC's mappings
  names the room (`npc_mapping_unlocks_door?`, `game.rb:5692-5700`, tried before `validate_npc_unlock`,
  `:5255`), so neither DL8 nor DL14 asks for `unlockable` on a mapping; or, for a
  PIN or password door, its code is **given freely** in an opening room (written on a loose object's text,
  or said in an opening-room NPC's ink; *a code given freely*, below).
- *A door only an NPC may open* is never a key lock (or a default lock) in a fixture whose player carries a
  lockpick: a lockpick opens every key lock. Use an RFID door whose `requires` names a card that exists
  nowhere in the scenario (§9.2's sanctum, §9.3's comms door).
- *One rule for locked containers* (keys, cards, codes and facts alike): a locked container in an opening
  room is **open from the start** on the same terms as a door (its code given freely, its key loose or
  given). Anything inside a container that is not open from the start is **not in an opening room**, whatever
  room the container stands in, until the container's own lock is opened: its facts are not opening facts,
  and a key, card or code inside it opens nothing from the start. "Loose" means a room object, or an item
  in a container that is unlocked or open from the start. "Freely" means the line or `#give_item`/`#unlock_door`
  tag is reachable with no choice condition and no conditional block around it; a gated one (after the
  player has done something elsewhere) counts as closed. A line that follows a knot-level conditional
  divert (`{ x: -> elsewhere }`) is still free: only a condition on the line's own choice, or a conditional
  block containing the line, makes it gated. Doors that need a puzzle with no free answer
  (lockpicking, a PIN whose code is found elsewhere) count as closed: the puzzle is the work. Doors opened
  by an NPC's `eventMappings` (fixture D's guard) count as closed.
- *A code given freely* (DL8; a `pin` or `password` lock on a door or a container): the code is the
  lock's `requires` as a string (`requires.to_s`; the PIN check in `validate_scenario.rb` accepts a string
  or an integer). It counts as given when it **appears** (a) in the `text` or `observations` of a loose
  object in an opening room (a `textVariants` value is conditional and does not count; an item inside a
  container counts only when that container is open from the start), or (b) in the *ink text* (below) of
  an opening-room NPC, on a **free** line. An opening-room NPC is one in an opening room's `npcs`, phone
  NPCs listed there included (B's Nair); a top-level `phoneNPCs` entry is not read. A free line is the
  "Freely" rule above, applied per source line: no condition on its own choice or on any choice it is
  nested under (`++` under a conditioned `+`), and no multi-line conditional block or inline conditional
  around it; a knot-level conditional divert before it does not gate it. A condition on the NPC's own
  influence, questions or wary variables gates a code too (unlike an `npc` route's grant under *Opening
  facts*): codes follow the same rule as `#give_item` and `#unlock_door`, which the fixtures' hand checks
  assume (A's Venn gives the archive code on a choice gated on `se_intel_a_venn_carry_1`, so the
  archive stays closed, §9.2). Any knot of the story counts; the line is not traced from the story's
  start, since the validator reads source lines as the pretext and mail lints do (`Pretext.scan_story`,
  `Mail.parse_email_story`). **Appears** is a whole-token match: the code with no letter or digit
  directly before or after it (`(?<![[:alnum:]])<code>(?![[:alnum:]])`, case-sensitive for a password),
  so "7310" matches "HR's cabinet code is 7310 if you need the files" but not "17310", "7-3-1-0" or
  "seven three one zero". A code held only in a `VAR`, a `~` line, a tag or a comment, or printed from a
  variable (`{b_code}`), does not count. A missed spelling counts the lock as closed, which can only make
  DL8 quieter, so fixtures and missions write the code as digits on the line that gives it. The *after a
  wrong call* view re-reads the same lines with that view's globals (C's bedroom door from a contact, gated on
  `c_keycard_revoked`; HaX's office code stays closed in that view, since its gate also needs each contact
  waiting, KO'd, released or wary, which the view does not assume). **Decided (C2b part d):** a code said only under a global a wrong call sets (a conditional block on it) is gated, not given freely: the view keeps the door closed and neither DL6 nor DL8 reads it as freed (`validator-social-deduction.test.mjs:1263-1281`, "a gate the wrong call sets holds"), the same rule as a `+` choice under a condition.
- *Opening facts*: cells with a route whose room is an opening room and whose source is not inside a
  container that is closed at the start (such a container is a closed place of its own for DL8's warning).
  Unknown and none do not count. An `npc` route's grant counts as opening only when its `#grant_fact` is
  reachable through choices whose conditions name nothing but that fact's own `se_intel_*`, the witness's
  own influence, questions or wary variables, or `not` of those; a choice or block reading any other global
  is gated. A `favour` route counts as opening only when its favour's `unlockFact` is itself an opening
  fact, worked out first **without** favour routes (the ask needs that fact held, §3.4), so a favour whose
  errand room is an opening room but whose `unlockFact` lies behind a closed door adds nothing to the
  opening set. In DL8's one-closed-room warning the same test uses the opening facts plus that room's
  other facts (A's favour, in the cloakroom and unlocked by the hall's glass, counts there, as §9.2's hand
  check has it; `deduction/sim/r8_favour.js`). Only A has a favour, so A, C and D's DL8 results do not move.
- *Progress topic* of a witness: a choice whose *topic flow* charges influence and sets a global that has
  a *gate reader*, and grants no clue (Tomás's alarm topic, which sets `b_heard_alarm` in its body and
  charges through `-> charge`, §7.2). The *topic flow* of a choice is its body plus every knot reached from
  it by divert, followed in order and transitively, never through a choice, and stopping at the knot that
  holds the choice (the hub). Both DL6 clauses that read a progress topic (its charge and its wary test)
  read this flow, so a charge reached only by divert still makes the topic a progress topic.
  A *clue topic* of a witness is a choice whose topic flow holds a `#grant_fact` of a cell (§7.2's
  `[Who's been unhappy on nights?]`, whose grant sits in `ask_unhappy`, the knot it diverts to).
- *Gate readers* of a global `g`: a trigger or timer `condition`, an `eventMappings` `condition`, an aim
  `unlockCondition`, or an ink choice condition (`{...}` on a `+`/`*` line) or conditional block in a
  story the scenario loads, that names `g`. Credits, closing-card lines and plain ink text do not count.
- *Recovery choice* of a witness: a choice in that witness's story whose body raises influence (calls
  `se_influence` with a positive number, or carries `#influence_gained` or `#influence:<n>` with a higher
  value).
- *The ending* of a case: the global a credits music entry keys on, or, for a success-screen case, the
  conclusion aim's tasks **other than `stakes.solvedTask`** (which the runtime settles at close, completed or
  skipped), whichever the scenario uses. For B that is `b_case_closed`.
- *A close knot*: `#verdict_close` counts as warned when it sits in the body of a choice, or in a knot
  reached only through choices, whose sibling choice set includes one whose text starts "Not yet". For a
  knot, the sibling set is that of the choice whose body diverts **directly** to the knot holding
  `#verdict_close` (B: `close_check`'s choices, not Nair's report hub).
- *Ink text* of a story (what DL10 and DL15 scan, and where *a code given freely* looks): the words the
  player can see, read from the `.ink` sources, never the compiled `.json`. The files are the story's root
  source (`ValidateSocial.ink_source_path` on the NPC's `storyPath`) and its `INCLUDE`s
  (`ValidateSocial.ink_files`). A story DL10 or DL15 must read that has no source gives one ⚠️ "no ink
  source for '<storyPath>'; its text was not checked", as the pretext lint does for a missing story (B and
  the small fixtures carry their sources, so the clean fixture stays quiet). Line by line, after removing
  comment lines (`ValidateSocial.ink_lines`), inline `//` comments (`Pretext.strip_comment`), `/* … */`
  comments (across lines) and `TODO:` lines:
  - Skipped whole: blank lines; knot, stitch and function headers (`=`); logic lines (`~`, so `~ return`,
    assignments and `se_influence` calls); `VAR`, `CONST`, `LIST`, `EXTERNAL` and `INCLUDE` lines;
    tag-only lines (`#`); divert- or thread-only lines (`->`, `<-`); a lone `}`; and a bare conditional or
    branch head with nothing after its colon (`{ ded_b_tomas_wary:`, `- else:`). This is the meta set of
    `check_ink_dialogue_hazards` in `validate_scenario.rb`, except that text inside conditionals is kept
    (below).
  - A choice line (`+`, `*`, nested `++`) keeps its text: the bracketed part and any text before or after
    it, with the markers, a `(label)`, its leading `{condition}`s and a trailing divert removed. A gather
    (`-` outside an open `{` block) keeps the text after its marker and label; inside an open `{` block a
    `- <cond>:` line is a branch head, and only the text after its first colon is kept.
  - From what is left, removed: every tag (from an unescaped `#` to the end of the line, so
    `#grant_fact:a_okafor_carry_1` and `#verdict:report:ded_b_okoro` are never text); every divert
    and its target (`-> charge`, `-> DONE`, `-> END`); glue (`<>`); and a variable print (`{name}`, a
    lone identifier or dotted name in braces). An inline conditional or sequence (`{cond: a | b}`,
    `{a|b}`, `{&a|b}`, `{~a|b}`, `{!a|b}`) keeps each branch's text and drops its head (the text before
    the first top-level colon, when there is one).
  - A leading speaker prefix is removed when its name is `Narrator` (or `Narrator[<id>]`), the player, or
    an NPC's `id` or `displayName`, case-insensitive, built as `check_ink_files` in `validate_scenario.rb`
    builds its local `valid_speakers` set (every NPC's `id` and `displayName`, the player's `id` and
    `displayName`).
    Any other `Word:` stays as text (a label such as "Profile: …" is shown to the player).
  What remains, whitespace-normalised, is the line's ink text. DL15's term checks and DL10's number
  patterns test each line on its own; DL10's brief check ("appears verbatim") tests the story's lines
  joined in file order with single spaces, so a profile sentence split over two lines still matches.
  Knot names, variable names, ids in tags and comments therefore never trip DL15, and a speaker's name is
  never read as something said.

| Id | Condition (error unless marked ⚠️) | Message | Bad case |
|---|---|---|---|
| DL1 | Shape: required keys (`nudge` among them: a boolean, error when missing, "deduction has no 'nudge': each case says true or false"); `suspects` 1–6, unique; each suspect is an NPC in some room's `npcs` (a top-level `phoneNPCs` entry does not count) and a `social.people` id with a non-empty `name` | "suspect '<id>' is not an NPC in any room" / "has no social.people name" | `ded_b_morgan` typed as `ded_b_morgen` in `suspects` (Morgan, not Lindqvist, whose `debrief.notes` entry would add DL14's note message; co-fires: DL1's people-name message, DL3 "fact names suspect … which is not a suspect", DL12 for Nair's `#verdict:report:` tag that still names the original id, DL13 for the typo's verdict and outcome globals; DL5, DL6, DL8 and DL21 are skipped after DL1's error) |
| DL2 | `slots` ids unique, `perSuspect` valid; every clue's `slot` exists; clue ids match `^[a-z][a-z0-9_]*$`; `count` ≥ 1 | "clue '<c>' names slot '<y>', which is not declared" | the `no_grievance` clue given `slot: "carry"` (grievance cells are all opening facts, so no other count reasoning moves; co-fires: DL3, one cell short in that slot; DL5, DL6, DL8, DL21 skipped) |
| DL3 | Every cell's `suspect` is a suspect and `clue` a clue; `subject` equals `suspect`; for each clue, cells equal `count`; each suspect has exactly one cell in each `exactlyOne` slot and at least one in each `oneOrMore` slot; no two cells of one suspect hold the same clue (§4.1) | "clue '<c>' has count 2 but 3 facts hold it" / "suspect '<s>' holds clue '<c>' twice" | a third `grievance` fact, declared (`se_intel_<f>`) and routed through `t_b_hr_summary` (whose `grant_facts` gains it), so only DL3 fires (DL5, DL6, DL8, DL21 skipped) |
| DL4 | Profiles: ids unique, `text` and `label` non-empty; every rule passes `validate_rule`. ⚠️ when a profile is unsatisfiable on static grounds (`profile_satisfiable?` in the Ruby port, the export `profileSatisfiable(profile, deduction, intelFacts)` in `social-deduction.js` (§5.1), the conformance key `satisfiable` with one unsatisfiable case per clause and one satisfiable case, §11.1): a `has c` of a clue with count 0; a `markedAtLeast n` with `n` above the total count of marked clues, or above the largest number of cells any one suspect has in slots that hold marked clues; an `all` that needs two different clues in the same `exactlyOne` slot, or both `has c` and `not has c`. Fixture A's Courier (matched by nobody in the truth, by design) is satisfiable and gives no warning | "profile '<p>' rule: unknown key 'hasnt'" / "⚠️ profile '<p>' can be true for nobody: markedAtLeast 4 but only 3 marked clues exist" | `{ "hasnt": "grievance" }` (co-fires: the schema error for the same key (CLI only: the in-process test sees no schema errors); DL5, DL6, DL8 and DL21 are skipped after DL4's error) |
| DL5 | `solution` covers every suspect and only those, and equals the truth; zero guilty is ⚠️ (unless `guiltyCount` is 0); with `guiltyCount` set, the truth's number of guilty must equal it (error, "guiltyCount is <k> but the clues make <n> guilty") | "solution says '<s>' is '<x>' but the clues make them '<y>'" | swap the `clue` of `b_okoro_grievance` and `b_haddad_grievance` (the truth then has zero guilty: co-fires DL5's own zero-guilty ⚠️; DL21 quiet: equal cells in every slot) |
| DL6 | Every suspect is decided, the same way as the truth, with only the reachable facts held (an error otherwise). When attacks are on and a suspect is undecided only until the KO drops (room **none**, including a held item's `revealsFacts`) are added, that is a ⚠️ instead of the error; with `disableAttacks: true` KO drops never count. ⚠️ when a witness (an `npc` route) holds more charged topics (*clue topics* plus *progress topics*, both read over the *topic flow*) than the questions they answer before `wary` (first free, then 15 a question against the `wary` threshold) and their ink offers no *recovery choice*; a recovery counts only if it lifts influence to at least `wary.at + rearmMargin` and the wary flag has `clearOnRearm: true`; a suspect's own `npc` route is not budgeted, nor is an NPC with no `social.characters` entry. ⚠️ "progress topic '<choice>' in '<n>' is a once-only choice or has a wary branch; wariness can close '<global>' for good" when a progress topic is a `*` choice, or a test of `ded_<n>_wary` can skip its answer or its global write: a conditional block or conditional divert on the wary global placed before the `set_global` (`~` or `#set_global`) in the choice's *topic flow* (*Progress topic*, below). A wary test after the global write does not count (B's `charge` knot gives its tell "Tomás glances at the clock." after the alarm's `#set_global`, so clean B is quiet). ⚠️ when, with the facts reachable *after a wrong call*, some innocent other than the one wrongly accused can no longer be decided ("after one wrong call, '<s>' can only be decided by ..."). ⚠️ when attacks are on and an `npc` route of a non-suspect, non-`koImmune` NPC is the only route still open to a fact some suspect needs (a KO of that witness would strand the suspect; set `koImmune: true` on clue-holding witnesses). ⚠️ when an ink line or action runs `#remove_npc` / `lose_ally` on an NPC whose `itemsHeld` or `rfidCard` holds the only key, card or code to a room that holds routes, with no `#give_item` of it before the removal. The `<facts>` list comes from `deciders()` (§5.1); when only a pair or more decides, the message names `settlingFacts()` instead | "'<s>' cannot be decided once every tampering has happened: needs one of <facts>" / "⚠️ '<s>' can only be decided by knocking someone out" / "⚠️ witness '<n>' holds 4 clue topics but answers 3 before turning wary, with no way to win them back" / "⚠️ knocking out '<n>' would leave '<s>' undecidable" | make `b_lindqvist_device` and `b_haddad_device` reachable only as KO drops: `b_haddad_phone` (`type: "phone"`) and `b_haddad_laptop` (`type: "laptop"`) in Haddad's `itemsHeld` (her ink has no `#give_item`, so no gift matches), each with `revealsFacts` naming one of the two facts; no trigger, and the two facts' other routes and their entries in `t_b_device_list`'s `grant_facts` removed. DL30 is quiet, since an item's `revealsFacts` is a server-earned route. One `personal_device` copy is unseen against two hidden device cells, so Lindqvist is undetermined (access and grievance T, device U); Haddad is still clear on access. B has attacks off, so the result is the error for Lindqvist, needing one of those two facts (co-fires: two DL32 errors, one per held item, since each is the only one of its type on a fact it reveals (`test/js/validator-social-deduction.test.mjs:811-816`); DL30 stays quiet, and DL8 reads the same opening facts as before). With attacks on the same mutation gives the ⚠️ "can only be decided by knocking someone out" instead. P10-A computes the statuses in `conformance.json` from this exact mutation |
| DL7 | Every fadable fact: (a) declares `deduction_faded_<f>` (bool, false); (b) has at least one route with `closedBy: "deduction_faded_<f>"` and at least one declared route without (a server-earned route, an item's `revealsFacts`, a `flagRewards` `grant_fact` or a feed post, counts as closed by the fade, because the server skips a faded cell there, §5.14, and never as the route that survives it); (c) each `closedBy` route is gated: a `trigger` route's `condition` names `deduction_faded_<f>`; an `npc` route's ink names it in a condition; an `object` route is ⚠️ (cannot be traced; gate it with a trigger); (d) each route without `closedBy` is a different `via`/`id` pair from every `closedBy` route. On any cell, a `closedBy` naming another global (§4.2, e.g. A's `a_lodge_suspicious`) needs that global declared as a bool, and the route gated on it as in (c) (its trigger's `condition` or the NPC's ink names it; an `object` route ⚠️) | "fact '<f>' can be destroyed but has no other route" / "route trigger 't_y' of fact '<f>' is closedBy 'a_lodge_suspicious' but its condition does not name it" | add a `deduction_tamper` of `b_okoro_access` to a timer (co-fires: DL13 for the undeclared `deduction_faded_b_okoro_access`; not DL6: the badge-log route has no `closedBy`, so the fact stays reachable) |
| DL8 | No early collapse: with the opening facts held, (a) at most `earlyCollapse.maxGuilty` (default 0) suspects are guilty, and (b) at least `ceil(minOpen × suspects)` (default 0.5) are undetermined. Suspects in `allowEarly` are left out of both counts; `allowEarly` without `_why` is an error. ⚠️ when at least two rooms are closed at the start (hold routes and are not opening rooms; a container in an opening room that is not open from the start, and holds routes, counts as a closed place of its own, both in that count and as "any one of them") and the opening facts plus those of any **one** of them decide every suspect (the rest of the map would not matter). A case with one closed room never gets this warning | "the opening rooms decide 3 of 4 suspects; the case collapses early" / "⚠️ the opening rooms and 'a_cloakroom' decide every suspect" | move the device list terminal `b_device_list` into the office (its trigger route's room follows the `reviewedVar`'s object) |
| DL9 | Rigidity, wrong-call costs, retry and endings. A `strings.stakesStrict`, `stakesCostly` or `stakesHidden` override must begin with §6.3's Text for that row (error), so the rigidity line is never lost. *Play-changing* effects: `fail_mission`, `remove_item`, `lose_ally`, `reveal_hostiles`, `deduction_tamper`, and a `set_global` with `cost: true` whose global has a gate reader. (a) Derived rigidity: `strict` if any `fail_mission` is in `onWrongGuilty`, `onMissedGuilty`, `escalation` or a per-suspect list; else `costly` if any of those lists holds a play-changing effect, or a gate reads `deduction_wrong_calls` or `deduction_missed` (the end-game wiring of §3.9); else `light`. It must equal `stakes.rigidity`. (b) A `cost: true` global with no gate reader is an error. (c) ⚠️ when `when` is `anytime`, `accuse`, `act` or `ko` is allowed, and some innocent's wrong-guilty lists (global, per-suspect, and any `escalation`) hold no play-changing effect. (d) `disclosure: "brief"` needs a non-empty `briefText` that appears verbatim in the brief; `disclosure: "hidden"` needs a non-empty `twistNote` and no `briefText`. (e) A strict case needs `when: "final"`, `stakes.solvedTask`, an ending in credits (not a `success` conclusion screen), and two music entries on its ending trigger, one conditioned on `!globalVars.mission_failed` and one on `globalVars.mission_failed`, the second with a non-victory playlist and its own `headerText` or credits title (§7.10); each missing piece is an error. (f) `retry: 1` needs `when: "final"` and `final` in `allowed`. (j) `reveal: "now"` with `when: "final"` is an error (nothing is graded before the close, so "now" has no meaning); escalation under `when: "final"` is allowed and runs at Finish, `wrongCount` being set at close (§5.5). (i) ⚠️ when `reveal` is `end` and a `cost: true` global, or an escalation step meant to change play, has no `"at": "verdict"`: it would run only at Finish, after the case has closed, so it gates nothing. (k) ⚠️ for each action with `"at": "verdict"` under `reveal: "end"`: its effect shows at the verdict and so discloses that outcome before the close; quiet when the action carries a `"_why"`. (g) Scoring (read from `mission.json` in `ctx.scenario_dir`, default `tasks`; §8 "Where the scenario is"): `stakes.scoreLine: true` needs `solvedTask` and scoring `tasks`; ⚠️ when `briefText` mentions the score (`\bscore\b`) under any other mode. A skipped `solvedTask` never counts as a play-changing effect, so under `completion` or `partial_then_complete` a `costly` case still needs one from the list above. (h) A case whose **declared** `stakes.rigidity` is `strict` or `costly` (a mismatch with the derived one is (a)'s message, not (h)'s) needs, all three (§5.4; the ticker clause only when the case can end in credits): its conclusion screen, when `bond_visualiser`, has `bondVisualiserOpts.headerText` with neither "COMPLETE" nor "SUCCESS"; every music entry with `credits` or `closingCard` (on any trigger the case's ending can fire) has a `headerText` with neither word; and the scenario has a `creditsOverlay.ticker` whose lines have none of "COMPLETE", "SUCCESS", "WELL PLAYED", or uses `creditsTheme: "cyber"` (its fixed STATUS "COMPLETE" is accepted, §5.4). (h) asks nothing for the offline credits (a conclude with no answer): with P10-OT (held until AP-3 is approved) the engine's offline title is neutral for every mission (§5.4), so a lost case that goes offline shows no "MISSION COMPLETE" either; if AP-3 is declined, (h) still asks nothing (the title is an engine string the author cannot change; §5.4 accepts it). (h) does not read credits lines. Advisory (never an error): `guiltyCount` with `reveal: "now"` and `when: "anytime"` (§3.1) | "stakes.rigidity is 'light' but onWrongGuilty holds fail_mission, which is 'strict'" / "cost global 'a_lodge_suspicious' is read by no gate" / "strict case: no music entry for a loss (condition on mission_failed)"; the row quotes three messages only, the rest of clauses (a) to (k) are worded in `deduction.rb:2714-2919` | change B's rigidity to `costly` |
| DL10 | The brief: every profile `text`, and each `parts.items` entry of a profile that has `parts` (the board shows those in its place, §6.3), appears verbatim (whitespace-normalised) in `scenario_brief` (`brief.source: "scenario_brief"`) or in the named `.ink` file's *ink text* (§8 derived sets, the lines joined) (`"ink"`). ⚠️ when a case with a `markedAtLeast` rule has a brief that says "marked" (or the `markedLabel`) nowhere outside the profile text ("the brief never says what makes a clue marked", §7.9). ⚠️ when the brief, `briefText`, `verdictNoun`, `title`, `closeHint`, `closeRoute`, `debrief.closingLine`, `debrief.notes[].text`, the objectives' aim and task titles, the `mission.json` `display_name` and `description` (read through `ctx.scenario_dir`), or the *ink text* of any NPC whose story carries a `#verdict*` tag or the favour warning implies a number of guilty with no `guiltyCount` set, or a number other than `guiltyCount` when it is set (the "one of them is", "the one who" and "the <guilty noun>" patterns count as one); ⚠️ when `guiltyCount` is set and neither the brief nor `briefText` contains that number as a digit or a word. The patterns: case-insensitive `\b(exactly\|only)\s+(one\|two\|three\|\d)\s+(of (them\|you\|these\|the suspects)\|people\|persons?\|suspects?\|<guilty noun>s?)\b` (so a clue count such as "There is only one" in a profile does not match), `\bone of (them\|you\|these)\s+(is\|was)\b`, `\b(two\|three\|\d) of (them\|you\|these)\b`, `\bthe one who\b`, and `\bthe (real \|actual )?<guilty noun>\b` or `\bnot the <guilty noun>\b` with the case's own noun | "profile '<p>' text is not in the brief" / "⚠️ 'Not the ENTROPY agent' implies there is one ENTROPY agent" | set B's clear noun to "Not the ENTROPY agent" |
| DL11 | KO: `ko` in `allowed` with `disableAttacks: true` is an error; attacks on and `ko` not in `allowed` is an error (a KO always counts, §5.11); a suspect with `koImmune: true` is ⚠️ | "verdict kind 'ko' is allowed but disableAttacks is true: nobody can be knocked out" / "attacks are on, so a knockout counts as a verdict: add 'ko' to verdicts.allowed" | add `ko` to B's `allowed` (first message; co-fires: DL12, no delivery route for `ko`) |
| DL12 | Verdict and close wiring. Each allowed kind has a delivery route (`accuse`: an ink `#verdict:accuse` in a suspect's own story or `#verdict:accuse:<s>` anywhere; `report`: `#verdict:report:<s>`; `act`: a `verdict` action with value `guilty` (the default) or `#verdict:act:<s>`; `trust`: an ink `#verdict:trust` in a suspect's own story, `#verdict:trust:<s>` anywhere, or a `verdict` action with `value: "clear"`; `final`: a `case-file` with `mode: "deduction"` and `allowSubmit: true`; `ko`: attacks on). Every `#verdict:<kind>` without a suspect is in a suspect's own story; every `#verdict:<kind>:<s>` names a suspect and an allowed kind; with `when: "final"`, `accuse`, `act` and `trust` tags are errors, and so are `accuse`, `act` or `trust` in `allowed` and any `verdict` action (§4.1); `final` in `allowed` without `when: "final"` is an error. There is at least one close route (`#verdict_close`, a `verdict_close` action, or the final call). Each `#verdict_close` is in a *close knot* (§8, derived sets: in a choice body, or a knot reached only through choices, with a sibling choice starting "Not yet"); each `verdict_close` action is inside a `confirm_action`'s `onConfirm`; ⚠️ when such an `onConfirm` also holds a `verdict` (a device that closes the case, §3.8) and the confirm's text does not contain that suspect's `social.people` name. `when: "anytime"` needs a non-empty `closeHint`; ⚠️ when `when` is `anytime`, `allowed` has no `trust` and the case has no `closeRoute` ("nothing tells the player how this case closes or that anyone left unnamed is cleared: set closeRoute"). ⚠️ when ink reads `deduction_decidable_<s>` in a case with `nudge: false` (the runtime never writes it, §4.4). ⚠️ when a close route cannot reach *the ending*: after each close route, the ending must be set by `onClose`, by a trigger whose `on` is a global `onClose` sets (its condition may narrow it), or by an object in a room that the same close route unlocks ("close route in knot 'pull_out' leaves no way to the ending"). A witness (an `npc` route that is not a suspect) that is not a `social.characters` entry with a `reports` threshold is ⚠️. ⚠️ when a tag other than `#exit_conversation` follows `#verdict_close` on the same ink line ("tag '#unlock_door:a_sanctum' follows #verdict_close in knot 'go_in': put it first"; §7.5). ⚠️ when a line holding `#verdict_close` also holds `#ending_check` ("#ending_check on the close line in knot 'send': put it inside the brackets of the confirm choice"; §7.5). `act` may come from a **device** with no conversation (§13.1 Q12): a `verdict` action inside a `confirm_action`'s `onConfirm`, in a minigame's completion actions, or in a trigger, is a valid `act` route; ⚠️ when a `verdict` action sits directly in a plain object's `triggerOnInteract`, with no `confirm_action` around it ("device verdict on 'a_seal_lever' has no warned confirm: wrap it in confirm_action"; §7.4). ⚠️ when an NPC's `eventMappings` entry with a `conversationMode` (`person-chat`, `video-call` or `phone-chat`) is keyed on `global_variable_changed:deduction_closed` or `global_variable_changed:deduction_outcome_<s>` (any suspect): each of those branches of `_handleEventMapping` ends whatever minigame is open before it launches, delayed or not (`npc-manager.js`, the person-chat branch's "Close any currently running minigame" step and the phone branch of `_handleEventMapping`), so the call can end the debrief the close is opening ("conversation on 'deduction_closed' for '<n>' can end the debrief: key it on a global onClose sets at Finish"; §5.5 "The debrief, once") | "#verdict_close in knot 'send' has no 'Not yet' choice beside it" | drop `close_check`'s "Not yet" choice from Nair's ink (§7.5; co-fires: none) |
| DL13 | Declared globals, not imported: `deduction_closed` (false), `deduction_verdict_<s>` and `deduction_outcome_<s>` (`""`) for every suspect, `deduction_favour_<s>` (false) for every favour, `deduction_wrong_calls`, `deduction_missed`, `deduction_right` (0) and `deduction_solved` (false) each only when a gate, ink or a credits condition reads it, `deduction_faded_<f>` (false) for every fadable fact, `se_intel_<f>` (false) for every cell, `deduction_decidable_<s>` (false) for every suspect when `nudge` is on (§4.4), `mission_failed` (`""`) when any `fail_mission` exists. The runtime's own state globals (`ded_hint`, `ded_mark:<s>`, `ded_nudged:<s>`, `ded_kow:<s>`, `ded_seen:<f>`, `ded_faded:<f>`, `ded_saved:<f>`, `ded_ran:<token>`, `ded_pv:<s>`, `ded_pf:<f>`, `ded_pr:<via>:<id>:<n>`, `ded_pc`) and the triggers module's `trig_fired:<triggerId>` are not declared: the runtime writes them and reads a missing one as its default | "global 'deduction_outcome_ded_b_morgan' is not declared" | delete one declaration |
| DL14 | References resolve: `verdict.suspect` is a suspect; `deduction_tamper.facts` are cells; `remove_item.item` (a string or an array) and every `favours.<s>.item` name an item in the scenario that is neither `type: "key"` (keys live on the key ring) nor a notes type (`/^notes\d*$/`, which goes to the notepad), since `remove_item` can remove neither; every NPC in `reveal_hostiles.npcs` is an NPC of some room with `behavior.initiallyHidden: true` and a `behavior.hostile` block with `startHostile: true` (the engine turns such an NPC hostile on its first reveal, §5.7); `lose_ally.npc` is an NPC and its `global` is declared; `favours` keys are suspects, `unlockFact` a cell of that suspect, `room` a room, `item` an item in that room or in a container there; ⚠️ (built by P10-C2b, reading *room of a route*) when the favour's room also holds a route, other than the favour itself, to one of that suspect's cells; `stakes.solvedTask` and every `complete_task` name tasks; no list holds `skip_task` (not an action; `solvedTask` covers it); no deduction list and no `triggers[].actions` list holds `give_item` (the server strips a `give_item`'s item from the bootstrap and accepts the grant only on its listed paths, which these lists are not on: "stakes list 'onRightGuilty' holds give_item; give the item from ink or a `triggerOnInteract`"); `stakes.solvedTask` is completed only by the runtime, so no ink `#complete_task`, mapping `completeTask`, `taskOnKO` or `complete_task` action names it (a skipped task can still be completed later, which would undo the stake); every action in `stakes`, `escalation`, per-suspect and favour lists, and recursively in any `confirm_action.onConfirm` among them, has a type in the action key table and only that type's keys plus `at` and `cost`, with the table's required keys present ("stakes list 'onWrongGuilty' action type 'reveal_hostile' is unknown"); `verdict.value` is `guilty` or `clear`, and `kind: "trust"` with `value: "guilty"`, or `value: "clear"` with a kind other than `trust`, is an error ("verdict action on '<s>' is clear but kind 'act'"); the kind is one of `allowed` (the Ruby known-kinds list holds `accuse`, `report`, `ko`, `act`, `trust`, `final`); `debrief.notes[].suspect` is a suspect, every `globalVars.<g>` its `condition` names is declared in `globalVariables`, and the condition parses in the strict action-condition grammar (`evaluateActionCondition` in `utils/global-condition.js`, checked by `action_condition_problem`: `globalVars.x`, `!`, `=== !== >= <= > <` against a literal, `&&`, `||`, no parentheses; a malformed condition is false at run time); every `#unlock_door:<r>` in an NPC's ink has `<r>` in that NPC's `unlockable` ("NPC '<n>' unlocks '<r>' in its ink but its unlockable does not list it": the server refuses the unlock, `validate_npc_unlock`). `onEarn` (§4.1): each key is a cell id, and each action is a `set_global` (an error otherwise: the list runs on a pickup or claim answer that carries no client effects, §5.14 "Earning a cell"), with its target declared in `globalVariables`. | "remove_item names 'b_cabinet_key', a key: keys cannot be removed" / "debrief note for '<s>' reads 'c_released_x', which is not declared" | add `{ "type": "remove_item", "item": "b_cabinet_key" }` to B's `onWrongGuilty`, with a `type: "key"` item of that id in the office (co-fires: DL9, the derived rigidity becomes `costly`) |
| DL15 | Banned terms (§3.11) in player-facing strings: `title`, `verdictNoun`, slot and clue labels, clue `clause`, `countLine`, profile `label`, `text` and `parts.items`, `briefText`, `tamperText`, `closeHint`, `closeRoute`, `markedLabel`, every `strings` value, `debrief.*` (`notes[].text` included), favour `debriefLine`, every action `text`, route `place`, the facts' `text` and `label` for cells, and `scenario_brief`; and the *ink text* (§8 derived sets) of every suspect, every `npc`-route witness and every story carrying `#verdict*`, `#grant_fact` or `#deduction_favour`. Errors for the banned list, ⚠️ for the warned words (`quest`, `arkham`, and `herald`, `zealot`, `chosen` as profile labels). In ink, `token` and `tokens` are ⚠️ only (a "session token" is ordinary Cyber Security dialogue), the rest stay errors. `_allowTerms: [...]` on the deduction block exempts a listed word, with a `_why` note | "player-facing text uses 'token' (clue 'brass_key' label)" | a clue label "the brass token" |
| DL16 | Triggers (any scenario): ids unique and non-empty; `on` non-empty; `actions` a non-empty array whose types are all in the action key table (`scripts/action_key_table.json`, which holds every `apply-actions.js` case including the new ones of §5.4; the one source, read by `triggers.rb` and reused by `deduction.rb` for stakes lists) and whose keys are that type's table keys (no `at` or `cost` here); `where` an object of scalars; `condition` parses in the strict action-condition grammar (as DL14's note conditions). Type checks recurse into `confirm_action.onConfirm`. No state global is declared for the module: it writes one boolean `trig_fired:<triggerId>` per fired trigger. ⚠️ when a trigger with `once: false` either has an action that can emit its own `on` event (a `set_global` of the global its `on` names, or any `set_global` under `global_variable_changed:*`) or has an `on` that is an `item_picked_up` event. ⚠️ when a trigger listens for `door_unlocked` on a room some NPC's ink opens with `#unlock_door` (that path emits `door_unlocked_by_npc`, §5.2): "trigger '<t>' listens for door_unlocked on '<r>', which NPC '<n>' opens: also listen for door_unlocked_by_npc" (quiet when the trigger is a lone `door_unlocked_by_npc` listener, `validator-social-triggers.test.mjs:140-153`). ⚠️ when a `door_unlocked` trigger matches `where.roomId` alone: "that is the room the door stands in, not the room it opens: match connectedRoom" (`triggers.rb:185-197`). ⚠️ when one event grants the same fact from both an event mapping's `actions` and a trigger (the grant is harmless twice, but one route is dead weight and the two can drift apart) | "trigger 't_x' action type 'grant_fact_all' is unknown" | misspell an action type (`grant_fact_all`; never `grant_facts`, which is known) |
| DL17 | Final call config: `finalCall` only with `final` allowed; `requireGlobal` declared when set | "finalCall.requireGlobal 'b_ready' is not declared" | its own small fixture `social_deduction/final_call/`: B's data and stub ink with `allowed: ["final"]`, `when: "final"`, a submit board with `allowSubmit: true`, `finalCall.requireGlobal: "b_ready"` left undeclared, and Nair's four `#verdict:report:` name choices removed from her stub ink (her `#verdict_close` step stays, so DL12 is quiet; Tomás's ink stays, so DL18 is quiet). B itself has no `finalCall`, and adding one under `allowed: ["report"]` would trip DL17's other clause |
| DL18 | Every cell has at least one route, counting the implicit favour routes (a cell whose only route is its suspect's favour authors `"routes": []`, §4.2); every `trigger`/`object`/`timer`/`npc` route id exists; the route really grants the fact (`trigger`/`timer`/`object`: a `grant_fact` naming it, or a `grant_facts` whose `facts` lists it, also inside `confirm_action.onConfirm`; `npc`: the NPC's `.ink` contains `grant_fact:<f>`); every `object`, `trigger` and `timer` route has a non-empty `place`, and every `npc` route without one names an NPC that is a `social.people` entry with a `name` (§4.2); a grant found anywhere (a `grant_fact`, an entry of a `grant_facts` list, or an ink `grant_fact:<f>`) but not listed in `routes` is ⚠️; ⚠️ when a trigger uses `fingerprint_identified:<owner>` and that owner's prints are on more than one object (§7.7) | "fact '<f>' lists route trigger 't_y', which grants nothing of the kind" / "route trigger 't_y' of fact '<f>' has no place" | point `b_haddad_grievance`'s route at `t_b_badge_log` (its cell leaves the opening facts, but both `grievance` copies are still seen at the opening, so Haddad clears by count and DL8 stays quiet; DL18's own ⚠️ for the now-unlisted grant in `t_b_hr_summary` co-fires) |
| DL19 | Enums and closed shapes, among them: `verdicts.allowed` items from `accuse`, `report`, `ko`, `act`, `trust`, `final`; `strings` a closed map of the eleven keys of §6.3's Mission override column, each a non-empty string; `guiltyCount` an integer ≥ 0; `favours.<s>.reward` an action list; the optional keys `markedLabel`, `closeRoute` (strings), `profiles[].parts` (closed: `join` `any` or `all`, `items` a non-empty string array) and `debrief.notes` (at most 12 items, each closed with `suspect`, `condition` and `text`, all required strings; `debrief` stays closed); the `verdict` action's `value` (`guilty` or `clear`) where the schema shape-checks it; and `deduction_tamper`'s optional `emptyText` (string). The runtime's state globals (`deduction_case`, `ded_*:<id>`) are written by the runtime, not authored, and are not schema-checked | schema message (`validator-social-schema.test.mjs`) | `reveal: "later"`; `"strings": { "stakesLight": "…" }` |
| DL20 | A deduction board by any route requires `social.deduction`: a `case-file` object with `mode: "deduction"`, a `#trigger_minigame:case-file` tag with `mode=deduction` in any ink, or an `openMinigame` with `type: "case-file"` and `minigameData.mode: "deduction"` (S24); `allowSubmit: true` (on an object) requires `final` in `allowed` | "case-file '<id>' is a deduction board but the scenario has no social.deduction" / "#trigger_minigame:case-file mode=deduction in '<story>' but the scenario has no social.deduction" | a deduction board with no block; an `openMinigame` deduction board with no block |
| DL24 | `allowSubmit` on a launch route is an error: in a `#trigger_minigame:case-file` tag's parameters (any form `parseMinigameTag` accepts: `key=value` pairs split by spaces or `\|`, or the escaped JSON object; DL20 reads `mode` the same way), or in an `openMinigame` `minigameData` (S24, §5.12). The starter ignores it there, so the author would get a board with no final call | "allowSubmit on #trigger_minigame:case-file in '<story>' is ignored: the final call lives only on a placed case-file object" / "openMinigame on '<npc>' sets allowSubmit: put the final call on a case-file object" | B's Nair ink gains `#trigger_minigame:case-file\|mode=deduction\|allowSubmit=true` (co-fires: none) |
| DL25 | ⚠️ (`triggers.rb`, any scenario, S25): an object with `locked: true` whose `triggerOnInteract` holds `grant_fact` or `grant_facts`: it runs before the lock check (`systems/interactions.js`), so the clue is granted on the first touch | "triggerOnInteract on locked '<id>' grants '<f>' before the lock: put the evidence in contents" | B's locked container that holds the HR summary given a `grant_fact` on `triggerOnInteract` (co-fires: none; the notes item inside keeps its pickup route, so DL18 stays quiet). P10-C1 lands before B's fixture exists, so its own case is the same change on `social_triggers/good/` (which gains a locked container holding a notes item with an `id`, clean as written); P10-C2a adds this B mutation to `validator-social-deduction.test.mjs` |
| DL21 | ⚠️ Cell layout gives guilt away: in some slot, every guilty suspect has more cells than every innocent (or fewer). "Guilty" is read from `solution`; the rule is skipped when `solution` names no guilty suspect or no innocent | "every guilty suspect has more 'carry' cells than every innocent; the board shows it before any clue" | its own small fixture `social_deduction/layout/`: B's data with the `device` slot made `oneOrMore` and Okoro given a second device cell (a third `personal_device` copy, count 3), so the only guilty suspect has more device cells than every innocent (co-fires: none) |
| DL22 | **Error** when a conclusion aim's `concludeRequires.tasksCompleted` (or an `unlockCondition` that needs the task completed) names the `solvedTask`, or `concludeRequires.globals` (or such an `unlockCondition`) names a global set **only** in outcome-conditional lists (`onRightGuilty`, `onWrongGuilty`, `onMissedGuilty`, `onRightClear`, `escalation`, per-suspect lists, `onBackfire`): a lost case skips the solved task (a skipped task never satisfies `tasksCompleted`, `def skip_task!`) and never sets those globals, so `concludeMission()` is refused on every attempt and a lost mission can never reach its credits, against §13.1 Q4. Also an **error** when the conclusion screen is the success screen (or no credits entry keys on the ending global) and the gate names a global that `onClose` sets only indirectly, through anything other than one of its own `set_global` actions (a trigger on an `emit_event` or on a global `onClose` sets): the runtime runs only `onClose`'s gate-named `set_global`s before the conclusion aim's tasks (§5.5 step 3), and a success-screen ending never asks the server again ("aim 'b_conclusion' waits on 'b_filed', which onClose sets only after the conclusion call; a success-screen ending never asks the server again"). Also an **error** when the conclusion screen is the success screen and a global the gate names is also the global a credits music entry keys on: the two endings would race, and the credits' `concludeMission()` would start while Finish still holds movement ("gate global 'x' also rolls the credits: pick one ending"). ⚠️ when it names an `onClose` task or a global an `onClose` `set_global` sets: allowed (under a success-screen ending Finish sets those globals and syncs immediately before the conclusion aim's tasks, after every other task has been called, so an `onClose` task in another aim is already saved; under a credits ending they are set in step 4, which Finish reaches because a credits ending has no step-3 gate check and the credits' `concludeMission()` syncs before its `/conclude`, `music/scenario-music-events.js:190-201`; either way every task runs before the ending global, §5.5), but check the order by hand; under a credits ending the indirect case is this ⚠️ too, since the credits call the server again | "aim 'b_conclusion' waits on solved task 'b_case_solved', which a lost case skips: the mission could never conclude" / "⚠️ aim 'b_conclusion' waits on 'b_case_closed', which the case completes at Finish" | error: add `concludeRequires: { "tasksCompleted": ["b_case_solved"] }` to B's conclusion aim; error (indirect): B's `onClose` gains `{ "type": "emit_event", "event_name": "b_filed_evt" }`, a trigger on `b_filed_evt` sets `b_filed` (declared false), and the conclusion aim gains `concludeRequires: { "globals": ["b_filed"] }`; warning: the `tasksCompleted` form with `b_case_closed` (no co-fires in any of the three) |
| DL23 | ⚠️ A profile's words do not name its clues: its `text` (and, with `parts`, the joined `parts.items`) does not contain, case-insensitively and whitespace-normalised, the `label` or the `clause` of each clue its rule names (a clue the board shows under a label the player never read in the profile) | "⚠️ profile 'courier' text does not name clue 'archive_pass' ('In the Archive')" | give B's `personal_device` clue the label "unregistered phone" (co-fires: none) |
| DL26 | ⚠️ (`triggers.rb`, any scenario): an object that is not `locked: true` (DL25 covers those) whose `triggerOnInteract` holds `grant_fact` or `grant_facts` and that has `contents`, a `minigameData` block or `takeable: true`: `triggerOnInteract` runs and returns before the container opens, the scene launches or the item is picked up (`systems/interactions.js`), so the player gets the clue and never sees the evidence | "triggerOnInteract on '<id>' grants '<f>' and returns before its contents, minigame or pickup: grant from a trigger on the scene's event" | B's device list terminal `b_device_list` gains `triggerOnInteract: [{ "type": "grant_fact", "fact": "b_okoro_device" }]` (co-fires: DL18's ⚠️ for a grant not listed in `routes`, marked "(may)"). P10-C1 lands before B's fixture exists, so its own cases are on `social_triggers/good/` (which gains a `forensic_data_platform` object and a takeable notes item, both clean as written; the bad cases give each a `grant_fact` on `triggerOnInteract`); P10-C2a adds this B mutation to `validator-social-deduction.test.mjs` |
| DL27 | Error: in a scenario with `social.deduction`, a `command_board` object's `commandBoard.timeline[].condition` or `.watch`, or a `statusRows[].states[].condition`, names a `deduction_outcome_<s>` or `deduction_decidable_<s>` global: a case display shows held facts and public globals, never the grade or the nudge (§7.11). Each condition's globals are read with the same per-term regex as DL16. Also an error: a `statusRows[].states[]` entry whose `condition` reads a cell's `se_intel_<cell>` (its `label` ships in the room data before the cell is earned); a text-form `timeline` entry (one with `text`) whose condition or `watch` reads a cell's `se_intel_<cell>`; use the fact form `{ "id", "fact": "<cell>" }` with the text in the cell's `timeline` key, which ships only with the cell (§4.1 "Room and NPC data in a case"); and a fact-form entry whose `fact` is not a `social.intelFacts` id | "command board '<id>' reads 'deduction_outcome_ded_b_okoro': a case display must not show the grade" | B gains a plain `command_board` object `b_shift_log` in `b_office` whose one `timeline` entry has `condition: "globalVars.deduction_outcome_ded_b_okoro === 'right_guilty'"` (co-fires: none); second mutation: D's guard log's `d_devries_carry_2` entry written in the text form with `condition: "globalVars.se_intel_d_devries_carry_2"` (co-fires: none) |
| DL28 | ⚠️: a cell whose every authored route is a `trigger` on `fingerprint_identified:<owner>` or `fingerprint_collected:<owner>` (the implicit favour route does not count, since a favour may need the very fact, as A's does): a lost lift ends that surface and nothing grants the clue (§7.7, §7.11) | "fact '<f>' comes only from dusting: add a fallback route that a lost lift (identified: false) opens, or a second surface" | B gains a plain object `b_mug` in `b_server` with `hasFingerprint: true`, `fingerprintOwner: "ded_b_haddad"` and a trigger `t_b_mug` on `fingerprint_identified:ded_b_haddad` (`where: { objectId: "b_mug" }`, `place` "the mug in the server room") granting `b_haddad_device`, which leaves `t_b_device_list`'s `facts` and whose `routes` become `[ { "via": "trigger", "id": "t_b_mug" } ]` (co-fires: none) |
| DL29 | Error: a verdict armed by the nudge: a trigger whose actions (or a `confirm_action.onConfirm` among them) hold a `verdict` and whose `on` or `condition` names a `deduction_decidable_<s>` global; or an object whose `authVar` (top level or in `minigameData`) is a `deduction_decidable_<s>` global. The device would act on the evaluator's answer, and with `nudge: false` it never arms (§7.11) | "trigger 't_b_auto' runs a verdict on 'deduction_decidable_ded_b_okoro': arm a verdict from a call or an earned global, never the nudge" / "object '<id>' arms on 'deduction_decidable_<s>'" | B gains `t_b_auto` on `global_variable_changed:deduction_decidable_ded_b_okoro` with `{ "type": "verdict", "kind": "report", "suspect": "ded_b_okoro" }` (co-fires: DL12, a `verdict` action under `when: "final"`) |
| DL30 | Error (§4.2, §5.14): a cell the server can neither earn nor check. Every cell is withheld until earned, so it needs at least one of: a server-earned route (an item's `revealsFacts`, other than a declared grant's: a timer's or a `triggerOnInteract`'s `give_item` item is added without a stamp and earns nothing; a `flagRewards` `grant_fact`; a feed post's `fact`), its suspect's favour, or a declared `routes` entry the server can check, which means one whose `via` and `id` resolve (`npc`: an NPC whose ink has `#grant_fact:<f>`; `object`: an object whose `triggerOnInteract` grants it; `trigger`: a `triggers` entry whose actions grant it; `timer`: a timer that grants it; `osint`, `mail`: a `room` set). A client grant (ink tag, action, trigger, timer) that the cell's `routes` do not declare is an error too: the server refuses a claim on an undeclared route. So is a declared `trigger` route whose *room of a route* is none (an item an NPC gives up only on a KO): the server can place no room for it and refuses the claim, so the dropped item awards the cell by its `revealsFacts` instead. So is a cell grant (`grant_fact` naming a cell, or a cell in a `grant_facts` list) in any shipped action list other than an object's `triggerOnInteract`, a top-level `triggers` entry, a timer (the three sources with a claim row, §5.5) or a flag station's `flagRewards` (a server earn, stripped from what ships, §4.1): an `eventMappings` entry, an object's `onInteract.actions`, a warning's `onProceed` or `onDecline`, a minigame's `completionActions`, a wearable's `onWear` or `onRemove`. Its route form carries no claimable route, so the browser cannot claim it; write a `set_global` there and grant from a trigger on that global | "cell '<f>' has no route the server can earn or check: declare its route in deduction.routes, or award it by revealsFacts" / "cell '<f>' is granted by eventMappings of '<npc>', which cannot claim a cell: set a global there and grant from a trigger on it" / "cell '<f>' is granted by trigger '<t>', which its routes do not declare: the server would refuse the claim" / "cell '<f>': trigger route '<t>' has no room (a KO drop); award it by the dropped item's revealsFacts" | B's fact `b_okoro_access` loses its `routes` entry for `t_b_badge_log` while the trigger still grants it (co-fires: DL18's "has no place" only; DL8 stays quiet, because the badge log was never an opening route and the opening facts do not move, `validator-social-deduction.test.mjs:282,297`) |
| DL31 | ⚠️ Truth only (§3.2): a cell whose `routes` hold an `npc` route whose id is the cell's own suspect, or a `#grant_fact:<f>` for that cell in the suspect's own ink. A suspect's word about themselves may be a lie, so it is talk, not a clue. Quiet when the route carries `"_why"` saying what the player sees for themselves ("she opens the bag and shows you the ring"). The lint cannot tell a lying witness from a truthful one; the dialogue review checks that every other `#grant_fact` line is one the author knows is true | "cell '<f>' is granted by its own suspect '<s>': a suspect's own word is not a clue; grant it from what the player sees, or add a _why" | Okoro's ink gains `#grant_fact:b_okoro_device` on "I keep my phone on me." and the fact gains `{ "via": "npc", "id": "ded_b_okoro" }` (co-fires: none) |
| DL32 | ⚠️ (an error in the four fixtures and the showcase scenarios): something the browser receives names the answer. (a) A cell's fact id names its clue (fact ids reach the browser in the skeleton, ink tags and trigger lists): split the cell id and every clue id on `_`, drop from the clue ids' words any that is a slot id, part of a suspect id, a number or under three letters, and fire when a remaining word is a word of the cell id (`d_volkov_key` fires on `key` from `brass_key`; `b_okoro_grievance` is quiet, since `grievance` is a slot id). (b) A pre-placed hidden NPC (`behavior.initiallyHidden: true`) whose id or `displayName` contains a suspect's id or `social.people` name (room data reaches the browser). (c) Outcome parity (§3.9, §7.10): a shipped condition (music and credits entries, closing cards, top-level `triggers` conditions and `where` values, timers, `eventMappings`, objectives, objects' `textVariants`) or an ink conditional that tests one suspect's `deduction_outcome_<s>` against a value, unless every suspect has a shipped condition or ink conditional testing that same value: the set of tested values must be equal across all suspects (T10), so a line written for the innocents only, or for two suspects of three, fires. Quiet when one condition tests both values of a truth-neutral pair for the suspect (`right_guilty` with `right_clear`, or `wrong_guilty` with `missed_guilty`). (d) A global that a `stakes.suspects.<s>` list writes and that anything shipped or any ink reads, when that suspect's paired list (`onRightGuilty` with `onWrongGuilty`, `onRightClear` with `onMissedGuilty`) does not write it too. (e) The `deduction_tamper` actions that can run before disclosure (in timers, triggers, or lists under `reveal: "now"` or timed `"at": "verdict"`), taken together, name only guilty suspects' cells in `solution`, counting only cells that are not opening facts (a tamper fades the first unheld fact, so an opening fact in the list never fades and names nobody): the toasts would name them (§3.6). (f) Text and ties (§3.9 "Text parity", §4.1 "Room and NPC data in a case"): a warning when a shipped string (credits and closing-card lines, a trigger's or timer's `hint` or toast message, an `eventMappings` bark, an object's `name`, observations or `textVariants`, a room item's or NPC-held item's `name`, a trigger's `where` string values) holds a suspect's `social.people` name, given name or id together with any word of the label or id (split as in (a)) of a clue that suspect has a cell for, other than a clue in an opening fact; and an **error** when an `eventMappings` entry, top-level trigger or timer reads a cell's `se_intel_<cell>` in its event or `condition` (author it as `onEarn.<cell>`). The comparable-items rule is two checks, each on an NPC-held item with `revealsFacts` naming a cell that is not an opening fact: an **error** when another suspect who has a cell in the same slot holds no item of the same `type` (the tie the rule exists for, whatever the item is called: one guest holding the only `key` is "the guest with a key"); and, checked only when the error check passes, a **warning** when the item's `name` holds a word of that cell's clue label (split as in (a)) that is missing from the `name` of a comparable item (an item of the same `type` held by another suspect who has a cell in that slot): the name then differs from its comparables by a clue word ("Brass key" among "Key"s fires on `brass`; "Key" among "Key"s is quiet, since `key` is in every comparable name) | "cell id 'b_okoro_access_out_of_role' names clue 'access_out_of_role': the id reaches the browser; name the cell by suspect and slot" / "hidden foe 'marsh_true_form' names suspect Marsh: name it by role" / "credits line tests deduction_outcome_ded_a_venn === 'wrong_guilty' but nothing tests that value for 'ded_a_okafor': the bootstrap shows who can have it; write the line for every suspect, or read a count" / "global 'ded_a_ally_lost' is written by ded_a_venn's onWrongGuilty and read by ink, but not by her onRightGuilty: write it on both, so it records the act, not the truth" | (a) B's fact `b_okoro_access` is renamed `b_okoro_access_out_of_role` everywhere; (c) A's credits keep the "was thrown out of the lodge for nothing." line for Venn only; (d) Venn's `onRightGuilty` loses its `lose_ally`; (e) D's stop 2 tamper fades `d_devries_carry_1` (the ring, whose steward fallback is its second route) in place of Chen's cell, so all three stops fade guilty suspects' cells (co-fires: none for (a), (c), (d); for (e), whatever DL7 and DL13 say about the newly fadable ring, which P10-C2a pins); (f) A's credits line for `a_key_choice === 'seize'` reads "The key was taken off Okafor at the door." (warning: Okafor with `key`), and HaX's hook is put back as an `eventMappings` entry on `global_variable_changed:se_intel_a_okafor_carry_1` in place of `onEarn` (error; co-fires: none) |
| DL33 | Error: a global the server writes for the case (`deduction_verdict_<s>`, `deduction_outcome_<s>`, `deduction_closed`, `deduction_wrong_calls`, `deduction_missed`, `deduction_right`, `deduction_solved`, `deduction_favour_<s>`, and every `set_global` target in a deduction action list) is also written by a client route: an ink `#set_global` or `~ x =` on it, a `set_global` action outside the deduction lists, an eventMapping, a `globalVarOnKO` (`systems/npc-hostile.js`, written on a KO), a minigame's `stateWrites` or `completionActions`. The server ignores a browser write to it, so the client write would silently do nothing. `mission_failed` is exempt (sticky, §5.14) | "global 'deduction_closed' is written by the server; ink '<file>' sets it too, and the server ignores that write" | Nair's ink gains `#set_global:deduction_closed:true` after her report line (co-fires: none) |

**Co-fires and gaps found in the build (C2b).** The DL10 carrier variant on `trust/` (a profile `markedAtLeast: 1` that makes Haddad guilty) also fires DL8's collapse error "the opening rooms make 1 of 4 suspects guilty" (`validator-social-deduction.test.mjs:1393-1401`): add it to the co-fire list. Deferred lint gaps, not built: DL8 does not see a global-writer trigger whose object sits inside a closed container (`handovers/P10-C2b-c.md:34`); there is no small fixture with a timer, so the timer-route case of F15 is untested. A cell can only be known by a route today: a sanctioned way to know one by count or elimination alone (SC1 earns Thorne's `at_nine` from an after-close handler line plus an honest "elimination" place) would be a `route: { via: "count" }` kind that the server grants at disclosure only. Not designed; for the user to decide with DL3 and DL30.

Tests: `test/js/validator-social-deduction.test.mjs` (every DL except DL16 and DL19; DL25 and DL26 only as
the B mutations above, added by P10-C2a) and
`test/js/validator-social-triggers.test.mjs` (DL16, DL25 and DL26 on `social_triggers/good/`, plus the exit status on a
triggers-only scenario: exit 1 with and without `--strict-social` on a `TRIGGERS` error, exit 0 when clean,
and a `Result: <n> errors` line, run through the CLI with `--no-graph --skip-ink` on a temp copy). The corpus
run compares the exit code and the `Result:` line for every scenario, not only those with `social`.
Each starts with the clean fixture passing with no issue of any kind (the one rule of "Fixtures and
tests" above).

## 9. The four use cases as test fixtures

Each is `scenarios/test_social_deduction_<x>/` with `scenario.json.erb`, `mission.json` (`"collection":
"testing"`, `"difficulty_level": 1`, `"secgen_scenario": null`, a description ending "Not a mission.", and the `display_name`
"Test: social deduction B, night shift", "Test: social deduction A, open evening", "Test: social deduction
C, safe house" or "Test: social deduction D, night train"; DL10 scans the `display_name` too, so a fixture is
never named after a guilty count, §7.9), `"nudge"` set in every fixture's `social.deduction` (A, B and D
`true`, C `false`; it is required, DL1), `ink/` (sources and
compiled `.json`, §7), and placeholder names and sprites already in `assets/` (chosen by the fixture
packet; vary age and background across each cast, AGENTS.md "Keep the cast diverse"). The closest models:
`scenarios/test_social_board_indicators` (a one-room social fixture with a case-file),
`scenarios/test_ko_countdown` (KO), `scenarios/sis02_energy` (`log_filter_terminal`),
`scenarios/test-shredded-document`, `scenarios/m02_ransomed_trust` (a `backup_recovery` object, `scenario.json.erb:2563`),
`scenarios/biometric_breach` (dusting), `scenarios/m05_insider_trading` (RFID),
`scenarios/lab_social_engineering` (a warned ending, the `debrief_confirm` knot). Copy structure, never
content.

**Bridges.** One `.jsonl` per game: `run-suite.sh` makes one game per job and pipes one script into it
(the `JOBS` list and `job()` in `tools/playtest/se/run-suite.sh`), so a check that needs a second game is its own
script. Each script is `tools/playtest/se/bridge-<job>.jsonl` and its `JOBS` entry is `<job>:<scenario>`,
the job name equal to the file's suffix. The command format is that of
`tools/playtest/se/bridge-board-indicators.jsonl`. Every A, C and D script starts with
`window.__test.throttleFps(20)` (or the harness's `--throttle-fps 20`), because those fixtures have combat and
KO; physics fixed steps stay on. **Games and rows.** `run-suite.sh` jobs need a Mission row for the fixture
(`tools/playtest/new-game.rb` aborts without one). Before landing, live proofs make their games with
`tools/playtest/swap-scenario-game.rb`, which needs no row. A fixture's row is created once, after the
integrator agrees, with `BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/ensure-mission-rows.rb
--apply test_social_deduction_<x>` (a dry run first); `run-suite.sh` jobs for the fixture are added only after
that. No packet runs a global `bin/rails db:seed`.

Build order **B → A → C → D**: B is the smallest (one profile, one verdict, no combat) and proves the
data path end to end before combat, favours and tampering pile on.

Room locks: "open" means no lock; opening rooms (DL8) are the start room and every room reachable
through open doors. Each hand check below uses §4.3's rules, the pigeonhole step included.

**Route places.** Every `object`, `trigger` and `timer` route in A, C and D carries a `place` (§4.2, DL18),
written by the K packet from the route's room and source in the clue-route tables ("the camera monitor in
the archive", "the door log in the garage", "the luggage rack in car 1"); B's are in §4.9. Every
clue-holding witness is a `social.people` entry.

**What the first build wave confirms.** The first build wave confirms that every sprite, object image, item
type and room type the fixtures name exists today, and that lockpicking, PIN, dusting, RFID and timers behave
as the fixtures assume; these were last checked on 2026-11-03.

### 9.1 Fixture B — Night shift (SAFETYNET: find the ENTROPY agents)

**Kind:** the new SAFETYNET game's framing (§3.11): the player is a SAFETYNET agent placed on a company's
night shift, where ENTROPY may have people working inside. No combat (`"disableAttacks": true`): every
route is a conversation, a document, a terminal or a gift, a training episode that ends on the success
screen. `mission.json` sets `"scoring": "completion"`, the mode the awareness missions use, so a fixture
covers it (§3.9). Board `title` "Night shift"; `verdictNoun` "ENTROPY agent" / "Not an agent"; the one
profile is "Insider", what an ENTROPY agent working inside looks like. **Data:** §4.9 in full, with
the route places listed after the block, and its hand check against every lint.

**Rooms.** `b_office` (start; the board `b_board`, `mode: "deduction"`; the HR cabinet `hr_cabinet`, PIN
lock 7310, holding the notes item `hr_summary` with `id: "hr_summary"`, `takeable: true`, `readable: true`,
`"revealsFacts"` naming the four grievance cells (the server earns them when the take reaches its
inventory record, the inventory `add` action's `fact_source: true` stamp (`games_controller.rb:1500-1502`; true unless the item's location is a declared grant), the
server-earned route of §3.2 and DL30) and its `text`, so taking it emits `item_picked_up:notes` with that `itemId`, `systems/interactions.js`
notes pickup; Okoro and Haddad; Nair, the SAFETYNET handler, as a phone NPC in this room's `npcs` (id `ded_b_security_manager`), with
`"phoneId": "player_phone"`, whose opening message, a `timedConversation` with `skipIfGlobal` and
`setGlobalOnStart` `b_briefed` that opens the thread (§7.8), says "The cleaner, Tomás, has the HR cabinet code, and he hears everything on nights."; Tomás's start line, which plays once, gives it: "Nair asked me to pass on the HR cabinet code: 7310", and his topics repeat it (F9, `ded_b_tomas.ink:27,79`; `handovers/P10-K-B-ink.md:64`))
→ open door → `b_kitchen` (Tomás;
Lindqvist and Morgan) → PIN door (code 4417, known only to Lindqvist: once Tomás has mentioned the server
room alarm, `b_heard_alarm`, Lindqvist's choice "Tomás heard the server room alarm last night. What
happened?" is offered and he gives the code; DL8 counts the door as closed, §8) → `b_server` (the badge log
`badge_log_terminal`, a plain terminal, not a log filter: the `log_filter_terminal` completes only
when one anomaly row is flagged (`log-filter-minigame.js` `_checkCompletion`), so it would single out one of
the two out-of-role entrants or imply one culprit. It has no `readable` or `text`. Its `triggerOnInteract`
shows the log as a `hint` with `title` "Badge log, server room" and the rows in full as its `message`:
"Server room door, last night. N. Okoro 02:10. E. Lindqvist 23:40, out before 01:00. S. Haddad, on her
ticket. G. Morgan, on her supervisor checks." (no Lindqvist inside at two), and sets `b_badge_log_done`; the device list terminal `b_device_list`, a `forensic_data_platform` titled "Network device list").
Start inventory: the player's phone (`type: "phone"`, `phoneId: "player_phone"`, `npcIds:
["ded_b_security_manager"]`, as `lab_social_engineering` carries it).

**Clue routes.**

| Suspect | Access | Device | Grievance |
|---|---|---|---|
| Okoro | out of role: `t_b_badge_log` (server) | personal: `t_b_device_list` (server); Tomás | yes: Tomás; `t_b_hr_summary` (office) |
| Lindqvist | out of role: `t_b_badge_log` | none: `t_b_device_list` | yes: Tomás; `t_b_hr_summary`; `t_b_complaint_copy` (his gift) |
| Haddad | in role: `t_b_badge_log` | personal: `t_b_device_list` | none: `t_b_hr_summary` |
| Morgan | in role: `t_b_badge_log` | none: `t_b_device_list` | none: `t_b_hr_summary` |

Triggers: `t_b_badge_log` on `global_variable_changed:b_badge_log_done` (`where: { value: true }`) grants
the four access facts; `t_b_hr_summary` on `item_picked_up:notes` (`where: { itemId: "hr_summary" }`)
grants the four grievance facts with one `grant_facts` (`place` "the HR summary in the cabinet", §5.4):
the item's `revealsFacts` is what earns them on the server, and the trigger shows the one batch toast (a
claim it sends finds the cell earned or its declared route, so either order holds);
`t_b_complaint_copy` on `item_picked_up:notes` (`where: { itemId: "b_overtime_complaint" }`) grants
Lindqvist's. `t_b_device_list` on `global_variable_changed:b_device_list_reviewed` (`where: { value:
true }`, `once`) grants the four device facts with one `grant_facts` (`place` "the network device list in
the server room"), so the batch toast fires once. The forensic platform writes its `reviewedVar` on first
open only (`start()` in `forensic-data-platform-minigame.js`, emitting `global_variable_changed:<name>`
through its `_setGlobalAndNotify` fallback), so a reopen grants nothing twice. The terminal grants four facts in one batch; the route is a `trigger`
(room inferred from the `reviewedVar`, §8 derived sets) instead of an `object`. The terminal has no
`triggerOnInteract` (DL26). The player rereads the device facts in the notepad, where each grant writes
them ("Evidence: <name>"). No notes item is added as a second source.

**No-combat held-item route.** Lindqvist holds a notes item, `b_overtime_complaint`, in `itemsHeld`.
Asked about pay, he hands it over (`#give_item`, `systems/npc-game-bridge.js:209-317`, which puts a notes
gift in the notepad and emits `item_picked_up:notes` with its `itemId`, `:20-46`). That is the
no-combat route for evidence an NPC carries.

**Tomás.** A social character (§4.9) with four topics: "Who's been unhappy on nights?" (Okoro's
grievance), "Who brings their own gadgets in?" (Okoro's device), "Anything odd last night?" (no clue: "The
server room alarm went off around two. Lindqvist has the code for that door; ask him."; it sets
`b_heard_alarm` with `#set_global:b_heard_alarm:true`, the global declared in §4.9 so it reaches
Lindqvist's story, which opens Lindqvist's choice that gives the server code), "Anyone complaining about
pay?" (Lindqvist's grievance), plus the kind word "Thanks for the coffee, Tomás. It's a long night." (+20
influence, once, guarded by `ded_b_tomas_kind_given`, §7.2) and "Leave it there".
The alarm topic is a **progress topic** (§7.2): `+ {not b_heard_alarm} [Anything odd last night?]`, with
**no wary branch**, so it always answers; it is charged like any later question (B1). Asked last while wary
(order unhappy, gadgets, pay, alarm) it still answers and sets the flag; its cost then takes him to −45,
past `refuses`, which ends that talk after the answer (the server room is already open to the player). The answer comes before the cost
(§7.2); the first question is free and each later one costs 15, so the third question's cost takes him to
−30, past `wary`, and a fourth clue question while wary gets the vague line and costs nothing. The charge
that takes him past `wary` gives the tell "Narrator: Tomás glances at the clock."; the wary branch opens
"Narrator: He's stopped meeting your eye." before the wary line (§7.2's sample, word for word). The tell
reads `ded_b_tomas_wary` straight after `se_influence`, so it relies on the influence external setting the
band flag in the same tick: P10-K-B confirms that in the browser (P10-I1 binds the external) and reports
it if the flag lands later. His influence never goes below −45 in
play, so `reports` (−60) is there for DL12 and cannot fire. `bridge-deduction-b-wrong.jsonl` covers it:
set `ded_b_tomas_influence` to −65 from the console with `writeGlobal` (`systems/global-writer.js`, loaded with `import()` in the page; a raw `gameState.globalVariables` assignment fires no event and no mapping) (so
`global_variable_changed` fires), then check `ded_b_tomas_reported` is true and a new conversation with
Tomás ends at once (`refuses`).

**Lindqvist.** He checks before he gives the code: "Nair said you'd be coming. Hang on… Right. It's 4417.
I'm changing it in the morning." Asked about the alarm, he says "I was in at twenty to twelve and gone by
one. Check the log." (grants nothing: a suspect's own word clears nobody, and it matches the 23:40 entry).
Tomás's alarm line stays as written above.

**Other content** (placeholder, SAFETYNET framing, office setting; nothing may contradict the facts or trip DL10, though a
suspect's own claim may be false):

| Item | Content |
|---|---|
| `hr_summary` | "HR summary, nights: Okoro, shift-pattern appeal lost three weeks ago. Lindqvist, overtime pay complaint filed last week. Haddad, nothing on file. Morgan, nothing on file." |
| `b_overtime_complaint` | name "Copy of an overtime complaint"; text "E. Lindqvist: overtime for the cooling checks has not been paid since August." |
| `b_device_list` | a `forensic_data_platform` object in `b_server` (not takeable, no `triggerOnInteract`), name "Network device list", `minigameData: { "title": "Network device list", "reviewedVar": "b_device_list_reviewed", "tabs": [ { "id": "leases", "label": "DHCP leases", "heading": "Staff network, last night", "blocks": [ { "type": "log-table", "columns": ["Device", "Owner", "Lease"], "rows": [ { "cells": ["Phone", "N. Okoro", "22:05 to 06:00"] }, { "cells": ["Laptop", "S. Haddad", "23:10 to 04:30"] } ] }, { "type": "p", "html": "Nothing for E. Lindqvist or G. Morgan." } ] } ], "confirmLabel": "Mark as reviewed", "confirmedVar": "b_device_list_marked" }` (one `log-table` tab and a `p` block, whose key is `html` in `_renderBlocks`; plain text in every cell, never markup, since cells and `p` are inserted as HTML. The confirm button always renders, so it gets a neutral label and its own `confirmedVar`, declared false and read by nothing, instead of the default `forensic_chain_verified`). `t_b_device_list` grants the four device facts on its first open |
| `scenario_brief` | Nair's briefing: SAFETYNET believes ENTROPY is working inside the night shift, and someone has been in the server room at night (F10); what the investigator may read ("You may read the badge log, the HR summary and the network device list."); the Insider profile `text` and `briefText` verbatim; "A profile match is a reason to refer someone and talk to them, not a finding." (§7.9); and "Name anyone the evidence supports." (§7.5's wording). No count of agents |
| Nair | the opening message (the cabinet code, the profile, "message me when you're ready to report"); the report hub of §7.5; after close (`{deduction_closed}` at the top of her hub) only "The report has gone up. Thanks for tonight." with no choices that name anyone |
| Okoro | one topic, no tags: "I was on the console all night." (her claim; the badge log contradicts it) |
| Haddad | one topic, no tags: her ticket and her own laptop on the staff network (a policy breach that is not the profile) |
| Morgan | one topic, no tags: what "in role" means for a supervisor's server room checks |
| Tomás, wary | "I'd rather not talk about people behind their backs. Ask me nicely and I might remember more." (§7.2, the same line every time) |
| `conclusionScreen` | title "Case closed", body "The shift report has gone up. The debrief has the details." (neutral, §7.10) |

**R1 deviations (KB R1, F7 and F8).** `closeRoute` is "How this case closes: message Priya Nair with your report. Anyone you don't name is cleared." (`scenario.json.erb:868`). The badge log also has a readable, non-takeable `notes` printout `b_badge_printout` in `b_server` with the same text as the terminal's hint (`:372-378`); it grants nothing and opens no second route.

**Verdict.** `report` only, `when: "final"`, `reveal: "end"`. Opening Nair's thread reaches the report hub of §7.5 (every handler contact in these fixtures is a text thread: phone-chat, no `voiced`, no `ring`; the ink is written as texts, §7.8):
the player names as many suspects as they like, one choice each (`#verdict:report:<s>`), then "That's
everyone", whose warned step ("Anyone you haven't named is cleared, the shift report goes up tonight, and
that ends the exercise…" / "Not yet") carries `#verdict_close`. Each name choice is followed by a one-choice
"Go on" beat before the hub (§7.5), because phone chat batches tags. Nothing tells the player how many to
name. Nair's last line is the same whatever the outcome: under `reveal: "end"` the debrief carries it, and in
phone chat that line could not read the outcome globals anyway (§5.3).

**Stakes.** Disclosed, `light`. Right: `b_insider_named`. Wrong: `b_wrong_name`, a record read by the bridge
(and available to credits or a later mission), not by any line Nair says: under `when: "final"` it is set at
Finish, after the phone has closed. The solved task `b_case_solved` is completed on the right name and
skipped on a wrong one; `onClose` completes `b_case_closed`, which concludes the mission. The success screen
says "Case closed" whatever the outcome (§7.10); the debrief carries the outcome.

**Solution.** Okoro guilty (`insider`); Lindqvist, Haddad, Morgan clear.

**Bridges.**

- `bridge-deduction-b.jsonl` (`deduction-b:test_social_deduction_b`, the right name). B0 baseline: globals
  declared, runtime installed, board opens with four cards, every cell "Hidden", six count lines under
  "Clues in this case (guilty or not)", each "<Label>: 2 in this case. Found: none yet.", stakes line
  `light` plus `briefText`, no "Make the call". B0a talk to Lindqvist first: "Tomás heard the server room
  alarm last night. What happened?" is not offered (`b_heard_alarm` false). B1 Tomás, in this order:
  Q1 "unhappy" (Okoro's grievance, influence 0), Q2 "gadgets" (Okoro's device, then −15), Q3 "anything odd"
  (the alarm, `b_heard_alarm` true, then −30 with `ded_b_tomas_wary` true), Q4 "pay" while wary (the vague line, no grant, no
  cost); the kind word raises influence once and is not offered again (the −15 and −30 readings and
  `ded_b_tomas_wary` rest on P10-I1's `se_influence` binding in person chat). B2 Lindqvist hands over the complaint copy:
  `b_lindqvist_grievance` held, no combat; asked about the alarm, he gives the server code (the choice was
  hidden at B0a, before B1's Q3); nudge toasts for Haddad and Morgan, each with "Check the counts." (both
  grievances now seen, count elimination); Tomás's pay topic is gone. Later nudges in B (Lindqvist after the
  device list, Okoro after the badge log, B5) carry "Check what's on their card.". B3 HR cabinet with the code from Tomás's opening line: `hr_summary` taken; Haddad's and Morgan's
  cells show. B4 marks: Haddad clear with a reason, Okoro guilty with `insider`; reload; marks survive. B5
  the server door with Lindqvist's code, the badge log terminal, the device list terminal (opened, closed
  and opened again: one "Noted: … clues" batch toast, `b_device_list_reviewed` true): all twelve facts
  held, every suspect decidable. B6 open Nair's thread,
  choose "Not yet": case still open. Open it again, name Okoro, then "That's everyone", "Not yet" (still
  open), then "That's everyone" and "Yes, send it": the debrief opens after the phone closes; Okoro
  `right_guilty` with "Why: Insider: yes, …"; Lindqvist, Haddad and Morgan "Not named (innocent)", each with
  the clause they fail ("Insider: no, no personal device"); "Your note" lines shown; Finish: `b_case_solved` and
  `b_case_closed` completed (asserted in-page: `objectivesManager.taskIndex[id].status` after a
  `stateSync.sync()`; `verify-run.rb` is run by the T0 packet on the job's game id, not by the script),
  success screen. B7 reload: the conclusion replays; the board
  shows "View the debrief" and no mark can change. B8 Space and `E` inert while the board is open; Esc
  closes it with no `minigame_failed`; Tab reaches every control.
- `bridge-deduction-b-wrong.jsonl` (`deduction-b-wrong:test_social_deduction_b`, a fresh game). First Tomás
  in the order unhappy, gadgets, pay (wary after pay), then the alarm while wary: it still answers and
  `b_heard_alarm` is true (its cost then takes him to −45, past `refuses`, and the talk ends after the
  answer), and Lindqvist then offers the alarm choice. Then all twelve
  facts held through their real routes (a console `grantFact` cannot grant a withheld cell that has no claim route, `systems/social-intel.js:210-219`; T0-B, `bc158c359`), so every suspect is decided.
  Name Lindqvist only, then "That's everyone" and send: Lindqvist `wrong_guilty` with "You already held what
  settled it: no personal device" (decided at the verdict); Okoro `missed_guilty`, "Not named", decided at
  close; the no-blame line is "rule misread" (it outranks "worked out but not named", §6.3); Finish:
  `b_case_solved` skipped, `b_case_closed` completed, `b_wrong_name` true, the success screen with its
  neutral text ("Case closed"); Lindqvist's card carries the note "The grievance alone does not make the
  profile. Raising it was their right." (`debrief.notes`). Before naming anyone, the `reports` band: set
  `ded_b_tomas_influence` to −65 from the console with `writeGlobal`, check `ded_b_tomas_reported`
  is true and a new conversation with Tomás ends at once (`refuses`).
- `bridge-deduction-b-600.jsonl` (`deduction-b-600:test_social_deduction_b:600`, the viewport is fixed at
  launch, so the narrow layout is its own job as `5-600` is): open the board, one column, no horizontal
  scroll, every control reachable. The other fixtures leave the narrow layout to the jsdom test. T0 skips
  `verify-run` for this layout-only job and says so.

**Proves:** the whole data path; triggers on a global (including a minigame's own `reviewedVar`) and on
pickups; `#grant_fact`; a held item given in ink with no combat; influence costs and `wary`; count elimination;
the nudge; marks and persistence; `report` and a warned `#verdict_close`; reveal at end; `solvedTask`
completed and skipped; the debrief's "already held" and "Not named" lines; the SAFETYNET framing with no marked
clues; no combat; `grant_facts`; an authored `debrief.notes` line keyed on an outcome.

In B a player who names only whoever first shows as guilty always gets every call right (Okoro is the only
guilty suspect and never shows guilty early); naming everyone scores 100 under `completion`. B's teaching
rests on the debrief (its Why lines, the settling line and the note keyed on a wrong outcome); Nair's last
line is the same whatever the outcome, and the success screen too.

### 9.2 Fixture A — Open evening (Eldritch Hacker skin)

**Kind:** pulp horror, combat on, a story that ends in credits. Five guests at the Ashcombe Society's open evening, come to see the Velloran Codex (the forum posts also mention the Cornish coast); the player
is undercover. Board `title` "Open evening"; `verdictNoun` "Cultist" / "Not a cultist". Scoring: the default
(`tasks`). Every room does some work: the hall alone decides no one, the cloakroom clears two, the archive's
badge log is what clears Delacroix (so "where they were" matters), and Okafor falls to the archive
camera only (KA-R4-1: the count route through Marsh's favour is gone); the unique-item choice is offered in both
cases. Marsh's burner SIM comes only from her favour, and her favour only after the archive badge log (her ask opens on her pass fact `a_marsh_pass`, set by the badge log, as Delacroix's does: KA-R3-1; so both asks arrive after the log, and HaX's rule is tested only for a player who skips the coats or reads the log first).

**Data.**

- `strings` (A's framing, the fixture P10-BL plays, §6.3): `stakesStrict` "Stakes: one wrong or missed
  call loses the mission. There is no second chance."; `stakesCostly` "Stakes: a wrong call will change what
  you can do next. They notice who is asking."; `stakesHidden` "The stakes are not known. Choose as if they
  matter."; `verdictRecorded` "Verdict recorded: <name>, <kind word>. You'll learn whether you were right
  when the case closes."; `finalConfirm` "This closes the case. Once it's done, it stays done.";
  `favourNoLine` "You did <name> a favour before you knew what they were."; `retryBody` "Something in your
  reckoning is wrong. You can try once more, or see the debrief."; `noBlameMissedClue` "A clue you never
  found is not a failure of judgement. The debrief shows where it was hidden."; `noBlameRuleMisread` "The
  signs were in your hands. Hold each line of the profile against them, one at a time. That habit is what
  keeps them out."; `noBlameAllRight` "Every call matched the evidence. Nothing slipped past you.";
  `noBlameWorkedOut` "You saw them for what they were. Naming them is what stops them." `tamperText`
  "Someone has been at the evidence, and a clue is gone. The case file shows what was lost." (A sets all
  eleven so the test sees each key; a real mission sets only the rows it wants.)
- Slots: `pass` "Where they were" (exactlyOne), `want` "What they want" (exactlyOne), `carry` "What they
  carry" (oneOrMore). Cell ids name the suspect and the slot, never the clue (§4.2, DL32): `a_<s>_pass`,
  `a_<s>_want`, and `a_<s>_carry_1`, `_2` (Okafor's key is `a_okafor_carry_1`, Marsh's ring
  `a_marsh_carry_1`, her SIM `a_marsh_carry_2`).
- Clues (count; ✦ = marked): pass: `archive_pass` 2, `lecture_hall` 2, `garden` 1. want: `wants_codex` ✦ 3,
  `wants_promotion` ✦ 1, `wants_funding` 1. carry: `brass_key` ✦ 1, `sigil_ring` ✦ 1, `burner_sim` ✦ 1,
  `ward_charm` 2, `notebook` 2, `umbrella` 1.
- Labels and clauses the profile words rely on (DL23; the rest are P10-K-A's): `archive_pass` label "In the
  Archive", clause "was in the Archive"; `lecture_hall` clause "was in the lecture hall"; `wants_codex` label
  "wants the Codex"; `brass_key` label "brass key", clause "carries the brass Society key"; `ward_charm`
  label "ward charm", clause "carries a ward charm"; `umbrella` label "folded umbrella".
- Profiles: **Keyholder** `{ "has": "brass_key" }` "Carries the brass Society key. There is only one."
  **Courier** `{ "all": [ {has archive_pass}, {has wants_codex}, {"not": {has ward_charm}} ] }` "Was in the
  Archive, wants the Codex, and has no ward charm.", with `parts: { "join": "all", "items": ["Was in the
  Archive", "wants the Codex", "has no ward charm"] }`. **Devotee** `{ "markedAtLeast": 3 }` "Has three or
  more marked clues." ("There is only one" is a clue count, which the board shows anyway, not a number of
  guilty; DL10's pattern does not match it.) The brief and HaX's opening message explain the charm clause in
  the fiction: "A Courier carrying the Codex can't carry a ward charm with it." DL23 is quiet on all three
  (`deduction/sim/mutations.js`).
- `deduction_decidable_*` is declared for the five suspects (the nudge is on, DL13), and `a_glass_smudged`
  (false) for the lost-lift fallback below.

| Suspect | Name, role (placeholder; P10-K-A may recast) | Pass | Want | Carry | Truth |
|---|---|---|---|---|---|
| Okafor | Dr Ifeoma Okafor, visiting scholar (she) | lecture_hall | wants_codex ✦ | brass_key ✦, notebook | guilty: Keyholder |
| Venn | Helen Venn, independent researcher (she) | archive_pass | wants_funding | ward_charm | clear |
| Marsh | Imogen Marsh, assistant librarian (she) | garden | wants_promotion ✦ | sigil_ring ✦, burner_sim ✦ | guilty: Devotee (3 marked) |
| Ishikawa | Yuki Ishikawa, graduate student (she) | archive_pass | wants_codex ✦ | ward_charm, notebook | clear (Courier fails on the charm: the negative clause) |
| Delacroix | Luc Delacroix, antiquarian bookseller (he) | lecture_hall | wants_codex ✦ | umbrella | clear (Courier fails on the pass: wants the Codex, no charm, but was in the lecture hall) |

Venn has one flavour line only she offers (about the lodge's lectures), with no clue fact. Each witness's
kind word unlocks one flavour hint, again with no clue fact, so the hand check below does not move.

Counts check: `wants_codex` 3 (Okafor, Ishikawa, Delacroix); `archive_pass` 2, `lecture_hall` 2,
`ward_charm` 2, `notebook` 2; the rest 1. Carry cells: guilty 2 and 2, innocents 1, 2, 1 (DL21 passes).

**Rooms.** `a_hall` (start; the five guests, the bar staff `ded_a_barstaff` and the intern `ded_a_intern` (each a social character with
the default thresholds of §7.2, a `reports` threshold, three clue topics, the answer-then-cost rule and a
once-only kind word, so each answers all three topics before turning wary, and each `koImmune: true`:
they are the only routes to the wants and the umbrella, and attacks are on, so a punch must not strand a
suspect, DL6; each gets one tell when its charge passes `wary` and one wary opener, as Tomás has, §7.2;
the bar staff also have a fourth, fallback clue topic that appears only after a lost lift, and their kind
word is the recovery that budget needs, §7.2),
the board, a wine glass `a_wine_glass` to dust, the lodge laptop `a_lodge_laptop` (an `osint-workstation`:
the fixture's one osint-browser source, below); HaX `ded_a_handler` as a phone NPC in this room's `npcs`,
carrying `"unlockable": ["a_sanctum"]` (the server refuses an NPC's `#unlock_door` unless the room is in that
NPC's `unlockable` and the player has met the NPC; a phone NPC listed in a room's `npcs` is met when that
room loads); a hidden hostile doorman `ded_a_doorman` and a hidden hostile lookout `ded_a_lookout`, each with `behavior.initiallyHidden: true` and `behavior.hostile.startHostile: true`, §5.7) →
locked door (lockpick) → `a_cloakroom` (a locker
holding two coats as notes items, Venn's and Ishikawa's, whose triggers read
`!globalVars.a_lodge_suspicious` and whose routes carry `closedBy: "a_lodge_suspicious"` (§4.2, DL7); Marsh's
phone `a_marsh_phone` on a hook; a note with the archive code).
Each coat's `text` names what it holds ("…her ward charm…"), and a `textVariants` entry `{ "condition":
"globalVars.a_lodge_suspicious", "value": "The lining has been slit and the pockets turned out. Someone got
here before you." }` replaces it, so after a wrong call the coat shows nothing it does not grant (§7.6).
Once both coats are held, HaX says "Count what's left." (a bark on the second coat's grant). `a_hall` → PIN
door → `a_archive` (the visitor badge log, a `log_filter_terminal` with `logType: "vpn"` whose rows are the
five guests' badge entries (archive for Venn and Ishikawa, lecture hall for Okafor and Delacroix, garden for
Marsh) and whose single anomaly is a non-suspect row (a staff badge used twice at once), so flagging it
completes the log without singling out a guest; the K packet lists the rows; a security monitor `a_camera`
showing the lecture hall feed (it stands in the archive, but the feed is where Okafor's pass puts her, so it
places her nowhere else); a reading desk `a_reading_desk` with Okafor's notebook) → an RFID door
(`lockType: "rfid"`, `requires: "a_sanctum_seal"`, no card with that id anywhere in the scenario, so no
player tool opens it; HaX's "Go in" opens it with `#unlock_door:a_sanctum`; the validator's "no item opens"
warning is expected, and an ERB comment says so; `lockedHint` shows only for key locks, so a door sign
carries the hint) → `a_sanctum` (a hidden hostile acolyte `ded_a_acolyte`; a hidden hostile warden `ded_a_warden`, stronger than the
acolyte, both named by role for DL32(b); an altar `a_altar`). The archive
code comes from the cloakroom note, or from Venn once the player has seen her coat (her choice is gated on
`se_intel_a_venn_carry_1`: "You've been through my coat? Fine. The archive code is 2291.") and only while
`!ded_a_ally_lost`. So the archive is never open before the cloakroom (DL8: a gated code counts as closed).
Start inventory: lockpick, fingerprint kit, the player's phone (`phoneId: "player_phone"`, `npcIds:
["ded_a_handler"]`; HaX has the same `phoneId`). Okafor holds the brass key in `itemsHeld` as `a_okafor_key` (type `key`, `name` "Key"; only a KO drops
it), and by the comparable-items rule (§3.9) every other guest holds a plain key the same way
(`a_<guest>_key`, type `key`, `name` "Key", no `revealsFacts`), so the hall's room data shows five guests
with a key each. Only Okafor's carries `revealsFacts`, which the server withholds until it is taken (§4.1
"Room and NPC data in a case"); the brass is in the cell's text. No guest key's `id` or `opens_lock`
matches a door's or container's `requires` in A: they are evidence only.

The badge log rows use `logType: "vpn"` with explicit `logEntries`, mapped as `user` = badge holder, `ip` =
the door (`ARCHIVE`, `LECTURE HALL`, `GARDEN`), `country` `UK`, `mfa` `YES`, `result` `ACCEPT`, `timestamp`
the swipe time. The USER and TIME filters work on door rows; the COUNTRY/MFA/RESULT menus do not
discriminate and are accepted for a test fixture only. A shipped mission with a door log adds a `badge` log
type (backlog). Its `minigameData` follows `scenarios/sis02_energy`'s log filter field for field
(`anomaly`, `threatIntel`, flag labels); the K packet lists any field it leaves out.

The desk, the monitor and the altar are non-takeable, non-container objects of an existing plain type
(`table`, `pc`) with `triggerOnInteract`, which fires before the type's own handling. An object with
`triggerOnInteract` is never picked up, so a takeable source uses `onPickup` instead. Marsh's phone is a
takeable `phone` item with no `phoneId`, `text`, `voice` or `npcIds`, so it opens no phone chat; its
`onPickup.setVariable` sets `has_marsh_phone`. The glass `a_wine_glass` has `hasFingerprint: true`,
`fingerprintOwner: "ded_a_marsh"`, `fingerprintDifficulty: "easy"`. Identification needs no reference
sample and a wrong card can be retried, but an excellent lift logged as "unidentified" fires no
`fingerprint_identified` and the glass cannot be dusted again (a surface that gave a lift of 0.85 or
better stops taking interactions, `systems/biometrics.js:15`, `:26-28`). Any lift logged as unidentified
still emits `fingerprint_collected:ded_a_marsh` with `identified: false` (`recordLift`), so a second
trigger `t_a_glass_smudged` (`where: { "objectId": "a_wine_glass", "identified": false }`) sets
`a_glass_smudged` and runs a `hint` (title in the lodge's voice; message "That print didn't give a name.
The bar staff poured that glass: ask them whose it was."). It fires on **any** unidentified lift: an
excellent one, which cannot be redone, and also a weaker one (below 0.85, which can be dusted again) or a
lift whose panel was closed after the peel. That only adds a route, and the hint is true in every case.
The bar staff's hub then offers `+ {a_glass_smudged and not
se_intel_a_marsh_carry_1} [Whose glass was that?]`, a charged clue topic with the usual wary branch:
"Ms Marsh's. She kept tapping it with that sigil ring of hers." `#grant_fact:a_marsh_carry_1`. So a lost
lift costs a question, not the ring (the hand check's lift-lost line). Every `hint` action in A has a
`title` in the lodge's voice (§5.4).

**Clue routes.**

| Fact | Routes (room) |
|---|---|
| five `pass` facts | `t_a_badge_log` (archive, on the log filter's global) |
| Okafor, Venn wants | bar staff (hall) |
| Marsh, Ishikawa, Delacroix wants | intern (hall) |
| Delacroix `wants_codex`, second route (P1) | the lodge laptop `a_lodge_laptop` in the hall: an `osint-workstation` object whose `siteIds` name one forum site, `a_lodge_forum`; a post signed by Delacroix's bookseller handle ("Any copy of the R'lyeh Codex, any condition. Serious collector.") has a metadata block with `fact: "a_delacroix_want"`, which `selectBlock` grants through `grantFact`. The fact's `routes` gain `{ "via": "osint", "id": "a_lodge_forum", "room": "a_hall" }` (an `osint` route is not traced, so its `room` is set, §4.2; it prints "your research"). The handle belongs to an innocent (P1's risk), and the fact's `text` reads true from either route |
| Okafor `brass_key` | `{ "via": "object", "id": "a_camera" }`: the monitor's `triggerOnInteract` holds only the grant, which reaches the browser in the route form (§4.1), and what the feed shows (Okafor pocketing the brass key) is the cell's own text, arriving with the claim's answer (archive; an object route, not a trigger); after a KO, the dropped item `a_okafor_key` carries `"revealsFacts": ["a_okafor_carry_1"]`, so the server earns the cell when the pickup reaches its inventory record (the inventory `add` action's `fact_source: true` stamp, `games_controller.rb:1500-1502`; a server-earned route, no claim); a trigger `t_a_key_dropped` on `item_picked_up:key` with no `where` (any guest's key, so the shipped trigger singles no one out) only runs `set_global a_key_dropped` (declared false) and grants nothing |
| Okafor `notebook` | the reading desk's `triggerOnInteract` (archive) |
| Delacroix `umbrella` ("a folded umbrella") | bar staff (hall) |
| Venn `ward_charm` | `t_a_coat_venn` (cloakroom, condition `!globalVars.a_lodge_suspicious`, `closedBy: "a_lodge_suspicious"`) |
| Ishikawa `ward_charm`, `notebook` | `t_a_coat_ishikawa` (cloakroom, same condition and `closedBy`) |
| Marsh `sigil_ring` | `t_a_glass`: `fingerprint_identified:ded_a_marsh`, `where: { objectId: "a_wine_glass" }` (hall); her prints are on no other object (§7.7). Fallback after a lost lift: bar staff, "Whose glass was that?", shown only once `a_glass_smudged` is set by `t_a_glass_smudged` (hall); the fact's `routes` list both, the second as `{ "via": "npc", "id": "ded_a_barstaff" }` (DL18). It is also the favour's `unlockFact`, so the glass (either outcome) is what opens Marsh's ask |
| Marsh `burner_sim` | Marsh's favour only (errand room: cloakroom) |

**Hand check, every order the map allows** (§4.3, pigeonhole step included). The hall is the only
opening room; the cloakroom needs lockpicking; the archive needs the code, which comes only from the
cloakroom note or from Venn after her coat; the favour needs the phone from the cloakroom and the ring
from the glass (her ask is gated on `a_marsh_carry_1`). The locker is not locked, so in the cloakroom
the player may take the coats (C), the phone (F, after handing it over), the code note (A), or any mix. So
the reachable states are H, H+C, H+C+F, H+C+A, H+C+F+A, and without the coats H+A, H+F and H+F+A (each F
state with the glass dusted, which H includes). **Since KA-R3-1 the favour follows the badge log, so H+C+F and H+F cannot occur in play** (Marsh's favour needs `a_marsh_pass`); they stay as fact-set states in `atoms.js` (`:173-179`), and the `byCount`/`decidedBy` state gained `code_note` and `badge_log` (claim unchanged; `:181`). T0-A's bridges cover the coats-skipped H+A route, so the backfire is still exercised. Every one is in P10-A's conformance cases, with the
exact `byCount` and `decidedBy` lists `deduction/sim/` gives; the two P10-A must build first are H+C+A
(Marsh `byCount` `[{ clue: "burner_sim", how: "markedForced" }]`, the slot's first marked clue still
unseen: the brass key is on Okafor and the ring already held, `decidedBy`
`count`; Okafor and Delacroix `card`) and H+C+F (Okafor `byCount` `[{ clue: "brass_key", how:
"pigeonhole" }]`, `decidedBy` `count`; Marsh `card`).

- **H** (the five wants, Delacroix's umbrella, Marsh's ring): hidden carry cells 6 (Okafor 2, Venn 1, Marsh
  1, Ishikawa 2) against 6 unseen carry clues; every "others" is at least 4, so nothing is forced. Venn:
  Courier F (funding), Keyholder U → open. Ishikawa: Courier U. Delacroix: carry shown, so Keyholder F and
  "no ward charm" T; Courier rests on her pass → U. Okafor U. Marsh: Devotee 2 marked, forced 0 → U.
  **0 decided, 5 open. DL8 passes.**
- **H+C** (the coats): hidden carry cells Okafor 2, Marsh 1 against key, SIM, one notebook. Venn and
  Ishikawa **clear** (carry shown; Courier F for each). Okafor: key unseen 1 against Marsh's 1 hidden cell
  → U. Marsh: two marked carry clues unseen, Okafor's 2 hidden cells could hold both → U. Delacroix U.
  **2 decided, 3 open.**
- **H+C+F** (Marsh's favour: her pass and SIM): Marsh **guilty** (3 marked). Now Okafor's two cells are the
  only hidden carry cells, against the key and a notebook: `remaining(brass_key) 1 > others 0`, so Okafor is
  **guilty by the pigeonhole step**, before the archive. Delacroix U (pass). **4 decided, 1 open.** The
  camera then confirms Okafor and still opens HaX's choice (she has no verdict yet).
- **H+C+A** (no favour): the passes clear **Delacroix**; the camera convicts **Okafor**; Okafor's notebook
  fills her carry; Marsh's last hidden carry cell is the only place for the SIM (1 > 0), so `has
  burner_sim` T and Marsh is **guilty** by elimination. Everyone decided.
- **H+C+F+A**: everyone decided.
- **H+A** (the code note only): Okafor **guilty** (camera); Delacroix and Venn **clear** (passes; the key
  seen elsewhere); Ishikawa U (two charms against two other hidden carry cells), Marsh U. **3 decided, 2
  open.**
- **H+F** (the phone only): Marsh **guilty** (her pass and SIM); everyone else U (hidden carry cells Okafor
  2, Venn 1, Ishikawa 2 against key, two charms, two notebooks; nothing forced). **1 decided, 4 open.**
- **H+F+A**: Marsh and Okafor guilty; Delacroix and Venn clear; Ishikawa: her two hidden carry cells are the
  only places left for the two charms (2 > 1, Venn's one cell), so `has ward_charm` T, Courier F, **clear**.
  Everyone decided without the coats.
- DL8's single-room warning (two closed rooms hold routes): the hall plus the cloakroom (with the favour,
  whose route sits there) leaves Delacroix open; the hall plus the archive alone leaves Ishikawa and Marsh
  open. No warning.
- **After a wrong call** (`a_lodge_suspicious` closes the coats; DL6's check): Venn still clears once the
  key is seen (Keyholder F, Courier F, Devotee F). Ishikawa clears only through the favour (with Marsh's
  cells known, her two hidden carry cells are the only place for the two charms). While Marsh is standing,
  the favour stays reachable (after the glass), so DL6 passes, and the cost is real: the player must take
  the backfiring favour. If Marsh is also knocked out before her favour, Ishikawa can't be decided
  (terminal state Okafor G, Venn C, Marsh U, Ishikawa U, Delacroix C); she still grades `right_clear` as
  Not named (24 of 243 verdict combinations, every one a KO of Marsh plus a wrong call; `deduction/sim/`,
  rechecked with the ring gate).
- **The glass matters.** (Stale since KA-R3-1: the ask is now gated on the badge log fact, not the ring, and these counts were not recomputed.) With the ask gated on the ring, dusting the glass (either outcome) is needed in
  102 of the 243 verdict combinations: never dusted, after a wrong call there is no favour, so Marsh and
  Ishikawa stay open (126 of 243 strand someone, against 24 as authored). Some board states are reachable
  only with the glass (in 162 of the 243 verdict combinations, the no-verdict one among them; for example, no verdicts:
  Okafor G, Venn U, Marsh G, Ishikawa C, Delacroix C).
- **Lift lost** (any lift logged as unidentified; an excellent one cannot be redone, so it is the case
  that matters): no ring from the glass, but `t_a_glass_smudged`
  opens the bar staff's "Whose glass was that?", which grants it, so the favour stays reachable. The topic
  is the bar staff's fourth; asked last it comes after the wary turn, and the kind word (+20, from −30 to
  −10) lets them answer it. With the fallback, a lost lift strands no one beyond the 24 KO-Marsh
  combinations above (with no verdicts, Marsh is decided by her card once the favour is done); a lost lift
  plus a wrong call (for example, accusing Delacroix) leaves everyone decidable. Without the fallback the
  same pair left Marsh and Ishikawa undetermined in 126 of 243 combinations (`deduction/sim/extra.js A`).
  DL6 does not model a lost lift (§7.7 needs no change).
- Truth with every fact held: as the table. DL6: Okafor through the camera (no KO).
- **The lodge laptop** (`deduction/sim/m2_osint.js` and `run.js A` with the atom
  `osint_delacroix_want`, room `a_hall`, the site `a_lodge_forum` in `social.osint`). It adds a second route
  to a fact the hall already holds through the intern, so the opening facts, every state above and every
  count are unchanged: the hall still decides no one alone (with every hall route but the glass, with the
  glass, with the post in place of the intern's Delacroix topic, and with the post alone: 0 decided, 5
  open), because Delacroix's clearance needs his pass from the archive log. DL8 passes as before (opening 0
  guilty, 5 open; hall plus cloakroom leaves Delacroix open, hall plus archive leaves Ishikawa and Marsh
  open). Under the 243 verdict combinations, 24 still strand an unjudged suspect (the same KO-Marsh rows),
  and removing either Delacroix-want route alone strands no one. DL6's intern budget can only ease: read
  first, the post removes the intern's Delacroix topic (a clue topic goes once its fact is held), so the
  intern ends at −15, not −30, after the other two. DL18: an `osint` route needs no `place` (it prints
  "your research") and is not traced, so its `room` is set; nothing else in A's DL18 result changes. The
  simulator's terminal and state counts double (341,632 states, 8 terminals with no verdicts) only
  because the post is a separate step; the status vectors are the same.

**Favour.** Marsh, unlocked by `a_marsh_carry_1` (from dusting the glass; §7.3's sample gate),
`room: "a_cloakroom"`, `item: "a_marsh_phone"`: "My phone is on a hook in the cloakroom and the attendant has
gone home." Her ink declares `marsh_asked` (false) for the sample's ask guard. The hand-over choice needs
`has_marsh_phone`; its line carries `#deduction_favour`. She is guilty, so `onBackfire`: `reveal_hostiles
{ npcs: ["ded_a_lookout"] }` (the lookout in the hall, not the cloakroom: the phone was her
signal) plus a `hint` with a `title` and the message "That phone just lit up. Who did she message?";
`debriefLine` "You fetched Marsh's phone before clearing her: it was how she signalled the others."
`reward`: `[{ "type": "grant_fact", "fact": "a_marsh_tip" }]`, an intel fact with no `deduction` field
("Marsh says the bar staff keep a spare cloakroom ticket under the till."), flavour only: it opens nothing,
so A's solve paths are unchanged and the reward route is still tested.
"Look inside the case" grants nothing (in particular not `burner_sim`). HaX's opening message, a
`timedConversation` with `a_briefed` (§7.8), says "Don't do favours for anyone you haven't cleared." The
cloakroom holds no route to Marsh's own cells other than the favour, so the favour is the only way to her
SIM. The lookout is placed in `a_hall` with `behavior.initiallyHidden: true` and a `behavior.hostile` block
(DL14).

**Unique item.** The camera monitor `a_camera` grants the key fact (its `triggerOnInteract`, a route-form
claim); `onEarn.a_okafor_carry_1` is `[{ "type": "set_global", "key": "a_key_sighted", "value": true,
"condition": "globalVars.deduction_verdict_ded_a_okafor === ''" }]` (`a_key_sighted` declared false;
the server reads the condition), and HaX's `eventMappings` on `global_variable_changed:a_key_sighted`
(condition `globalVars.a_key_sighted`; `conversationMode: "phone-chat"`, `delayMs: 600`, §7.8) opens the choice of §7.8, stored in `a_key_choice` (declared `""`):
"Confront her now. This can't be taken back." (`#verdict:accuse:ded_a_okafor`), "Have it taken off her at the door tonight. This can't be taken back." (`#verdict:act:ded_a_okafor`;
acting on knowledge is a verdict, so it is graded `right_guilty`), or "Leave her be and watch where she goes"
(no verdict; HaX says she still needs naming). The KO route never triggers it: the server skips
`onEarn` for a cell whose suspect it has recorded as knocked out (§5.14 "Earning a cell"), so the drop's
pickup leaves `a_key_sighted` false even when the `ko` verdict is still queued behind another request. The
player can close the thread before choosing, so HaX's hub re-offers it (§7.8): `+ {a_key_sighted and
deduction_verdict_ded_a_okafor == "" and a_key_choice == ""} [About the key] -> key_seen`, keyed on the
neutral global with neutral words. This keeps the tie out of the room data, the bootstrap's mappings and
the hub's choice text; the `key_seen` knot itself still names Okafor and carries her verdict tags, and
ships with the ink by choice (ink is served whole, §13.8). The hub does the
same for the forced close: `+ {a_thrown_out and not deduction_closed} [They're onto me. Get me out.] ->
thrown_out`. The credits differ by the key, one line each, naming the role and never Okafor, since they
ship from load (text parity, §3.9): "You faced the keyholder down in the hall." (`a_key_choice ===
'confront'`); "The key changed hands at the door." (`'seize'`); "You watched the keyholder before you
moved." (`'follow'`); "A key came off a guest in the hall." (`globalVars.a_key_dropped`). Each condition
reads only the player's choice or a neutral global, never a suspect's verdict or outcome global, so a
line's condition names no suspect beside the key (§7.10); the verdict the player gave after watching shows
in the shared per-suspect lines.

**Verdicts.** `allowed: ["accuse", "ko", "act"]`, `when: "anytime"`, `reveal: "now"`. Each suspect's ink has
an accusation (§7.4). `closeHint`: "Every guest has a verdict. Message HaX when you're ready for the
sanctum." `closeRoute`: "How this case closes: message HaX when you're ready for the sanctum. Anyone you
haven't named stays free." The case closes through HaX's warned choice: "Once you go in, you can't come back out to question
anyone. Anyone you haven't named stays free." with "Go in" (`#unlock_door:a_sanctum #verdict_close`: the
unlock first, while HaX's chat still holds the NPC context; DL12 warns on a tag after `#verdict_close`) and
"Not yet, I want to check something".

**Stakes.** Disclosed, `costly`. `briefText` "Name an innocent guest and the lodge will close ranks
against you. Miss a cultist and they will be waiting at the ritual." Every wrong accusation: `set_global
a_lodge_suspicious` (`cost: true`; the coat triggers read it). Venn's own `onWrongGuilty` and `onRightGuilty`
alike: `lose_ally { npc: "ded_a_venn", global: "ded_a_ally_lost", text: "Venn won't help you now." }`
(accusing her loses her help whatever her truth, so her ink's read of `ded_a_ally_lost` names nobody,
§7.10). `escalation`: at 2 wrong,
`reveal_hostiles { npcs: ["ded_a_doorman"] }`; at 3 wrong, `set_global a_thrown_out`
(`cost: true`; HaX's `eventMappings` condition reads it (`conversationMode: "phone-chat"`, `delayMs: 600`,
so the message waits for the accused's chat to close, §7.8) and he
texts with a warned close: "You've burned
the evening. Get out now?" with "Get out" carrying `#set_global:a_got_out:true #verdict_close` and "Not
yet"; `a_got_out`, declared false, records that the player took the forced exit: a player who says "Not
yet" and later closes through "Go in" still reaches the sanctum). `onRightGuilty`:
`set_global a_ritual_weakened`. `onMissedGuilty`: `reveal_hostiles { npcs: ["ded_a_acolyte"] }`. `solvedTask`: `a_case_solved`; `scoreLine: true` (scoring is `tasks`). `onClose`:
`reveal_hostiles { npcs: ["ded_a_warden"], "condition": "globalVars.deduction_wrong_calls >= 1" }` (any wrong
call strengthens the end game: the warden waits in the sanctum, beside the acolyte when a cultist was
missed; `reveal_hostiles` is browser-run, so the browser's `applyActions` reads the `condition` after the server's writes have applied the counts, §5.14) and `set_global a_case_closed`. The ending has two ways in, so no close route strands the player (DL12): the
altar's `confirm_action` in the sanctum ("End the evening? Anyone you haven't named goes free.",
`cancelLabel: "Not yet"`), and, for the forced close, a trigger `t_a_thrown_out_end` on
`global_variable_changed:a_case_closed` (`where: { value: true }`, `condition: "globalVars.a_got_out"`;
keyed on the exit actually taken, not on `a_thrown_out`, which stays true after "Not yet").
Each completes `a_evening_over` and then sets `a_ending`. The music event with `credits` (one entry,
`headerText: "CASE CLOSED"`) keys on `global_variable_changed:a_ending`, with lines for `a_ritual_weakened`,
one line per guest, all five alike, for each of `missed_guilty` ("<Full name> walked free.") and
`wrong_guilty` ("<Full name> was thrown out of the lodge for nothing."), so the bootstrap holds the same ten
conditions whoever is guilty and a line for an outcome a guest cannot have simply never shows (§7.10);
`deduction_wrong_calls >= 1` ("The warden was waiting at the altar."); `a_got_out` ("You were thrown out before the ritual."), and the key lines above
(`a_key_choice`, `a_key_dropped`). The
conclusion aim's `conclusionScreen` is `{ "type": "bond_visualiser", "bondVisualiserOpts": { "headerText":
"CASE CLOSED" } }`, and the scenario sets `"creditsOverlay": { "ticker": ["CASE CLOSED", "OPEN EVENING"] }`
(DL9(h)), so no screen says "MISSION COMPLETE". `debrief.closingLine` (static, true on every run, names no
number of guilty; DL10 scans it): "The key had one owner, and Marsh's marks added up to three. A ward charm
cleared Ishikawa, and the badge log cleared Delacroix. Any one profile is enough, and two guests matched
different ones, so finding one cultist never ended the case. Counting what was left settled as much as
finding it." (True on every run: the solution is fixed, Okafor guilty by Keyholder alone and Marsh by
Devotee alone, and no guest fits two profiles; DL10's patterns do not match "two guests matched".)

Costs compared: a probe accusation loses the coats and puts the warden in the sanctum (so even a first
wrong call made after the coats are held costs something in play); a second brings the doorman; a third ends the evening
early. Accusing all five pays all of that, loses Venn, and has every innocent named in the credits. A
careful player who misses Marsh meets the acolyte. Deducing wins clearly. Stopping at the first guilty
signal misses a cultist 93 % of the time (random players: about 54 % name only Okafor, about 39 % only Marsh,
`deduction/sim/strategies.js` with the ring gate and the lost-lift fallback) and meets the acolyte; it costs about as much as accusing
everyone, and both lose to deducing.

**Bridges.** Each main script covers §11.6's checks and finishes inside 600 s; a long script may split into a second `JOBS` entry, which starts a fresh game and sets the state it needs from the console (grants, and globals through `writeGlobal`, never a raw `gameState.globalVariables` assignment, which fires no event), as the `-wrong` scripts do; the `1b`/`3b` chain is hard-coded in `run-suite.sh` `job()` and is not open to T0 packets.

- `bridge-deduction-a.jsonl` (`deduction-a:test_social_deduction_a`, a careful run, favour first). A0
  baseline (three profile cards, the Courier's `parts`, count lines under "Clues in this case (guilty or
  not)" in the "<Label>: <n> in this case. Found: none yet." form, five cards, all hidden, the three hidden
  foes hidden and calm; the stakes line with A's `strings.stakesCostly` ("Stakes: a wrong call will change what you can do
  next. They notice who is asking."); the `closeRoute` footer; Space and `E` inert with the board open; Tab
  order; Esc and Close). A1 hall: the lodge laptop first (open the forum, click the post's signature
  block (`clickText`; the scene's `getTestState().osint.blocks` shows it `noted`, `docs/test-bridge.md`
  "osint-browser"): Delacroix's want cell turns from "Hidden" to the clue, the
  browser shows "Noted: …"; close), then the intern (Delacroix's topic is gone, two topics left), bar staff,
  the glass dusted (the ring; Marsh's ask now offered); no
  nudge. A2 cloakroom by lockpick: the coats; nudges for Venn and Ishikawa only, each with "Check what's on
  their card."; HaX's "Count what's left.". A3 Marsh's favour: the phone handed over, her pass and SIM cells
  shown at once, the lookout visible and hostile in the hall, the titled hint "That phone just lit up. Who
  did she message?"; nudges for **Marsh** ("Check what's on their card.": the favour revealed all her cells)
  and **Okafor** ("Check the counts.": the pigeonhole on the brass key). Mark Okafor and Marsh guilty;
  reload; marks survive. A4 the archive by the code from the note; the badge log; the reading desk; the
  camera grants the key and HaX's choice opens; choose "Leave her be" (HaX says she still needs naming);
  nudge for **Delacroix** only, with "Check what's on their card.". (**Stale since KA-R3-1, T0-A `ec51cae4d`:** the favour now follows the badge log, so the bridge pins Venn and Ishikawa by card after the coats, Delacroix and Marsh by counts ("Check the counts.") after the badge log, and Okafor by card after the desk; A3's and A4's nudge lines above do not describe that order.) A5 accuse Okafor and Marsh: "Right call"
  toasts, outcomes written; the `closeRoute` footer still shows and no `closeHint` (three suspects have no
  verdict). A6 HaX: "Not yet", then "Go in": the debrief after the thread closes: Okafor and Marsh
  `right_guilty` with their "Why" lines (Okafor's names the brass key; Marsh's names her three marked clues);
  Venn, Ishikawa, Delacroix "Not named (innocent)" with theirs (Ishikawa "Courier: no, carries a ward charm",
  Delacroix "Courier: no, was in the lecture hall"); Finish; the overlay closes before the sanctum opens; no
  acolyte and no warden (`deduction_wrong_calls` 0). A7 the altar: "Not yet", then confirm; credits under "CASE CLOSED" with the right lines (the
  key line "You watched Okafor first, then named her."), and no
  "MISSION COMPLETE" in the header, the ticker or the credits;
  `a_case_solved` and `a_evening_over` completed (in-page, `objectivesManager.taskIndex`; the T0 packet runs
  `verify-run.rb` on the game id). A8 reload after the end: the visualiser reopens with the neutral
  header.
- `bridge-deduction-a-wrong.jsonl` (`deduction-a-wrong:test_social_deduction_a`). **Punching in a bridge:**
  `debugKO` alone emits no `npc_attacked`, so the first-punch toast needs a real punch: `moveToNear` the
  suspect, face them, `pressKey` the punch key, assert `npc_attacked:<id>` and the toast, then `debugKO`
  (reported as PASS (assisted)); if the punch has not landed after five tries, emit `npc_attacked:<id>`
  with `{ npcId, wasFriendly: true }` from the console, reported as "exercised, not earned". A1 the hall:
  the intern, the bar staff and the glass (so Marsh's want and ring are held); then punch Venn once: the
  first-punch warning; KO her: `ko` verdict, "Wrong call", `ded_a_ally_lost`, `a_lodge_suspicious`. A2 the
  cloakroom: the coats grant nothing and show the slit-lining `textVariants` text. A3 accuse Delacroix: second wrong call, the doorman appears hostile.
  A4 accuse Ishikawa: third wrong call, HaX texts with the warned "Get out" close; choose "Not yet"
  (`a_thrown_out` true, `a_got_out` false). A5 KO Okafor in the hall: `ko`, "Right call", the brass key
  drops; picking it up grants the key fact and sets `a_key_dropped`; HaX's choice message does not open. A6 reload: verdicts, the
  doorman, Venn's absence all hold. A7 close through HaX's "Go in" without naming Marsh: the debrief first
  (Marsh `missed_guilty`, "The clue that would have settled it: burner SIM, from Marsh's favour"); Finish;
  `t_a_thrown_out_end` does not fire (`a_got_out` false) and no credits roll; the acolyte and the warden
  (`deduction_wrong_calls` 3) appear in the sanctum (its room not yet loaded when revealed, so this proves the engine's hostile-on-first-reveal path; the fight starts after
  the debrief).
- `bridge-deduction-a-out.jsonl` (`deduction-a-out:test_social_deduction_a`, a fresh game, facts granted from
  the console). First the lost lift: ask the bar staff their three topics (wary after the third), then emit
  `fingerprint_collected:ded_a_marsh` with `{ objectId: "a_wine_glass", identified: false }` from the console
  (reported as "exercised, not earned"): `a_glass_smudged` true, the titled hint; the bar staff's hub shows
  "Whose glass was that?" and answers it with the wary line; the kind word, then the question again grants
  `a_marsh_carry_1` and Marsh's ask appears. Then accuse three innocents; at the third, HaX's "Get out" message; choose "Get out" (`a_got_out`
  true): the debrief opens after the thread closes; Finish: `t_a_thrown_out_end` completes `a_evening_over` and sets
  `a_ending`; the credits roll with "You were thrown out before the ritual.", "The warden was waiting at the altar." and a
  "was thrown out of the lodge for nothing." line for each of the three accused, and no other guest's line; the header, the ticker and the
  credits never read "MISSION COMPLETE" (`.bv-ticker-inner` text checked); `a_evening_over` completed
  in-page (the T0 packet runs `verify-run.rb`).
- A third order, archive before the favour, is the hand check's H+C+A row; the T packet's playtest takes
  that order so both are seen.

**Proves:** all three profile types, each deciding someone; the pass slot clearing someone; more than one
guilty; `not` (the charm) and a negative clause decided by a pass; the marked threshold; count elimination
and the pigeonhole step (Okafor after the favour, Marsh after the archive); items held as evidence by KO;
dusting that matters (the glass opens Marsh's ask), with a witness fallback when the lift is lost; lockpicking and a PIN door; an NPC-only RFID door; a
favour gated on a clue the player works for, with an errand, a unique yield, a reward and a backfire; the mission's
own strings (`strings`); `closeRoute`; the
unique-item choice from a sighting, with `accuse` and `act` options; accusation from the suspect's story and
from a handler's thread; KO with the first-punch warning; reveal now; per-suspect stakes; escalation at 2 and
3 with a forced warned close; `lose_ally`; `reveal_hostiles` on both paths; a warned close; a story ending
with credits conditions and a neutral conclusion header.

### 9.3 Fixture C — Safe house

**Kind:** same universe, combat on, a story that ends in credits. Three field contacts at a safe house;
the brief does not say how many are sleepers. Board `title` "Safe house"; `verdictNoun` "Sleeper" / "Not a sleeper". Scoring: the
default. The brief states the Sleeper profile and says nothing about the stakes beyond "Trust no one."
`nudge: false` (this fixture covers the off switch). Novak's cloned badge is read at
the garage's RFID door, so the office alone does not decide everyone.

**Data.**

- Slots: `kit` "What they carry" (oneOrMore), `travel` "Where they have been" (exactlyOne), `alibi` "The
  night of the leak" (exactlyOne).
- Clues: kit: `cult_burner` ✦ 1 (label "cult-issued burner", clause "carries a cult-issued burner"),
  `safenet_phone` 3, `field_kit` 2. travel: `quarry_trip` 2 (label "went to the quarry site"),
  `no_quarry_trip` 1 (label "never went to the quarry site"). alibi: `verified_alibi` 2 (label "verified
  alibi"), `no_alibi` 1.
- Profile **Sleeper**: `{ "any": [ { "has": "cult_burner" }, { "all": [ { "has": "quarry_trip" }, { "not": {
  "has": "verified_alibi" } } ] } ] }` "Carries a cult-issued burner (there is one), or went to the quarry
  site and has no verified alibi for the night of the leak.", with `parts: { "join": "any", "items":
  ["Carries a cult-issued burner (there is one)", "went to the quarry site and has no verified alibi for the
  night of the leak"] }`. DL23 is quiet (each label is in the text).

| Suspect | Name (placeholder; P10-K-C may recast) | Kit | Travel | Alibi | Truth |
|---|---|---|---|---|---|
| Ahmed | Tariq Ahmed (he) | safenet_phone, field_kit | went to the quarry | verified_alibi | clear |
| Novak | Irena Novak (she) | cult_burner ✦, safenet_phone | went to the quarry | no_alibi | guilty: Sleeper (both branches) |
| Baptiste | Claire Baptiste (she) | safenet_phone, field_kit | never went | verified_alibi | clear |

Facts: `c_<id>_travel`, `c_<id>_alibi` and `c_<id>_kit_1`, `_2` (each id names the suspect and the slot,
never the clue, §4.2). **Brief:** `scenario_brief` (shown on start): "Safe house. Three field contacts share this house
with you. On the night of the leak, our network was passed to the cult. What to look for. Sleeper: <profile
text>. Check what they carry, where they have been and where they were that night. Trust no one." It
defines "sleeper" once (a contact who works for the cult while still trusted by us). HaX's opening message, a
`timedConversation` with `c_briefed` (§7.8), repeats the profile in the same words and says nothing about
how many. Each contact has a stated gender and pronoun (the table), which the ink uses.

Kit cells 2, 2, 2: the layout gives nothing away.

**Rooms.** `c_lounge` (start; Ahmed, Baptiste, the board; HaX as a phone NPC in this room's `npcs`; the
exit phone `c_exit_phone`; a sign by the comms door, "Comms room: HaX opens and locks it remotely") → an
RFID door (`lockType: "rfid"`, `requires: "c_comms_seal"`, no card with that id anywhere in the scenario, so
C's cloner cannot copy it and no player tool opens it; the validator's "no item opens" warning is expected,
and an ERB comment says so; the player never goes in, so the empty room is never seen) → `c_comms` (a
holding room the player never enters; contacts sent there leave the scene through `#remove_npc`).
`c_lounge` → RFID door
(keycard) → `c_bedroom` (Baptiste's kit bag in a drawer, lockpick, holding a notes item that also carries
the office code). `c_lounge` → PIN door → `c_office` (Novak at the desk, holding her badge both in
`itemsHeld` (so a KO drops it) and as `rfidCard: { "card_id": "c_novak_badge", "name": "Novak's badge",
"rfid_protocol": … }` (the clone takes its name from `rfidCard`, `chat-helpers.js` `clone_keycard`; the m07
Hollis pattern, `m07_architects_gambit/scenario.json.erb`); her ink offers an ungated "[Ask to see her
badge]" choice, a sticky `+` choice (`clone_keycard` is not flushed on close), whose line carries
`#clone_keycard:c_novak_badge`, offered while she is in the scene, wary or not; her bag in a locked drawer, lockpick; Ahmed's locker, lockpick; the travel log in a PIN safe,
its code on a note under the desk). `c_lounge` → RFID door whose reader `requires` `c_novak_badge` →
`c_garage` (the door log, a `log_filter_terminal` with `logType: "vpn"` whose rows are the garage door's
entries for the night of the leak (Ahmed's and Baptiste's verified, Novak's 03:40 unexplained) and whose
single anomaly is a non-suspect row (a maintenance badge out of hours), so completing it singles out no
contact; the K packet lists the rows). So the garage needs Novak's badge cloned in the office first. Once
the keycard has been revoked, Ahmed or Baptiste can open the bedroom door with `#unlock_door` when asked
(each offer gated on `c_keycard_revoked`, and a charged ask: it costs 15 influence against the contact's
`wary` threshold like a question, §7.2, so a contact pressed earlier may already be wary and refuse; all three
contacts carry the same witness influence block of §7.2 and the same charged press (KC R2 N1: with the block on two, the guilty contact was the only one without it), so each has a `ded_c_<s>_wary` global: `ded_c_ahmed_wary`, `ded_c_baptiste_wary` and `ded_c_novak_wary`; Ahmed and Baptiste each carry `"unlockable": ["c_bedroom"]`, and HaX
lists any room his ink unlocks). A trigger `t_c_bedroom_open` (`on: door_unlocked`, `where: { connectedRoom: "c_bedroom" }`) sets `c_bedroom_opened`, so the contacts' offer goes however the door opened (`scenario.json.erb:201-202`, `ded_c_baptiste.ink:38,66-67`; KC F5; DL16 warns because the NPC path emits `door_unlocked_by_npc`, and the ink tag already sets the global, so it is left as is). The door log uses `logType: "vpn"` with explicit `logEntries`, mapped as A's badge log
is (§9.2: `user` = badge holder, `ip` = the door, here `GARAGE`, `country` `UK`, `mfa` `YES`, `result`
`ACCEPT`, `timestamp` the swipe time; the USER and TIME filters work, the other menus do not discriminate,
accepted for a test fixture only; its `minigameData` follows `scenarios/sis02_energy` field for field).
**The office code has two sources:** Baptiste's bag, and HaX, who offers it only when the keycard has been
revoked **and** no contact is left who would open the bedroom: each contact is waiting, KO'd, released or
wary (his choice is gated on `c_keycard_revoked and (c_waiting_ded_c_ahmed or c_out_ded_c_ahmed or
c_released_ded_c_ahmed or ded_c_ahmed_wary) and (c_waiting_ded_c_baptiste or c_out_ded_c_baptiste or
c_released_ded_c_baptiste or ded_c_baptiste_wary)`, where `c_out_<s>` is that contact's `globalVarOnKO`,
declared false; a release sets `c_waiting_<s>` false, so the release term keeps a let-go contact, who never
comes back to the lounge, on the gate's side; ink reads the wary globals live, so the choice appears the
moment the last willing contact turns wary). Every way a contact leaves the lounge (KO, sent to wait,
released) has its own term, so no contact is out of the scene while the gate still counts them as there. A wrong call therefore never strands the office and never forces a
second verdict, but it is no shortcut either. A first wrong call costs the keycard, and the bedroom then
takes a contact's charged ask (15 influence spent, or, from a contact pressed too far, a refusal that sends
the player to HaX) before the drawer; that detour is the in-play cost DL9 counts as `costly`, and HaX's code
is the safety net once nobody will open the door. The office matters: it holds the travel log (the PIN
safe), Novak's bag and Novak herself (the badge clone the garage needs), so without it Ahmed and Novak stay
open; only the bag or HaX's code opens its PIN door. Start
inventory: lockpick, RFID cloner, keycard `c_keycard` (`type: "keycard"`, not `key`, which DL14 rejects for
`remove_item`, with the card data the bedroom reader requires), the player's phone (`phoneId:
"player_phone"`, `npcIds` naming HaX, who has the same `phoneId`). No fingerprint kit: nothing in C is
dusted.

**Clue routes** (third parties and records only; a contact shows only what can be seen).

| Fact | Routes (room) |
|---|---|
| Ahmed `safenet_phone` | Ahmed's ink, "show me your kit" (lounge; the grant sits on a `Narrator:` line, "He sets a SAFETYNET phone on the table."; `_why`: "he puts the phone on the table") |
| Ahmed `field_kit` | `t_c_ahmed_locker` (office) |
| Baptiste `safenet_phone` | Baptiste's ink, "show me your kit" (lounge; `Narrator:` "She sets a SAFETYNET phone on the table."; `_why`: "she puts the phone on the table") |
| Baptiste `field_kit` | `t_c_baptiste_bag` (bedroom) |
| Novak `cult_burner` | `t_c_novak_bag` (office) |
| Novak `safenet_phone` | Novak's ink, "show me your kit" (office; `Narrator:` "She sets a SAFETYNET phone on the table."; `_why`: "she puts the phone on the table"). Her next line, "This is all I carry", is untagged: it is a lie, and a lie grants nothing |
| Ahmed `quarry_trip` | `t_c_travel_log` (office safe) |
| Novak `quarry_trip` | `t_c_travel_log` (office) |
| Baptiste `no_quarry_trip` | Ahmed's ink, gossip with an influence cost (lounge): "Baptiste never left the house that week" |
| Ahmed, Baptiste `verified_alibi`; Novak `no_alibi` | `t_c_door_log` (garage log filter, on its global) |
| Novak `no_alibi` | also `t_c_badge`: `card_emulated` with `where: { cardId: "c_novak_badge", targetId: "c_garage", success: true }` (E4: the payload now carries `cardId` and `targetId`, `minigames/rfid/rfid-minigame.js:338-340`), `room: "c_garage"`. `t_c_badge`'s actions hold only the grant, which ships in the route form (§4.1 "Room and NPC data in a case"); what the reader shows ("Reader: last used 03:40, the night of the leak, with this badge.", since nothing in the engine shows a reader's last use) is the cell's own `text`, which arrives with the claim's answer and its "Noted" toast, so no shipped `hint` states the clue beside her card's name (text parity, §3.9); the door log inside lets the player compare. Phase 10b follow-up, not a Phase 10 change: once E4 lands (§10.4), P10b-E4 re-keys `t_c_badge` on `where: { cardId: "c_novak_badge", targetId: "c_garage", success: true }` in place of `cardName` and `room`; the logic is unchanged and only C's badge bridge step re-runs |

Each "show me your kit" grants from what the player sees, on its own `Narrator:` line, never from what the contact says about their kit (§7.1; DL31 is quiet because each route has its `_why`). The gossip is a third party's word (Ahmed on Baptiste), the only
route to Baptiste's travel cell, and changes a status in 90 of 648 reachable states (`deduction/sim/`).
Novak's "show me your kit" is flavour: it grants her `safenet_phone` cell, which no other route gives, but
the cell never changes a status (her bag decides her; 0 of 648 states).

**Hand check, every order the map allows.** Opening rooms: `c_lounge`, plus `c_bedroom` (its door takes
the start keycard; DL8); the comms room is never opened by the player and holds no route. Baptiste's kit
bag is in a lockpick drawer, which is not open from the start, so her field kit is **not** an opening fact.
Closed at the start: the office (its code is in that locked drawer, or, after a wrong call, from HaX on a
gated choice) and the garage (its reader takes only Novak's badge, cloned in the office). So the states are
O, O+bag, O+bag+office (with or without the clone), and O+bag+office+garage; and after a wrong call the
same with the office reached through HaX, with or without the bag.

- **O** (Ahmed's safenet, Baptiste's safenet, and Ahmed's gossip: Baptiste never went): hidden kit cells
  Ahmed 1, Novak 2, Baptiste 1 against burner, one safenet, two field kits. Baptiste: trip F (her travel
  cell shows never went); burner unseen 1 against 3 other hidden kit cells → U. Ahmed and Novak: their
  travel cells are the only hidden ones left for the two quarry trips (2 > 1), so each `has quarry_trip` is
  T by the pigeonhole step; burner U, alibi hidden (2 verified unseen against 2 other hidden alibi cells)
  → U. **0 decided, 3 open. DL8 passes.**
- **O+bag** (Baptiste's field kit too): Baptiste's kit shown, burner F, trip F → **clear**. Ahmed and
  Novak as in O. **1 decided, 2 open.**
- **O+bag+office** (with or without cloning the badge, whose clue comes only at the garage; also O+office
  after a wrong call, without the bag): Novak's bag → **guilty**; Baptiste **clear** (with the bag
  unopened, the burner is seen on Novak, so her `has cult_burner` is F by count); Ahmed U (kit shown,
  burner F; trip T; alibi hidden: 2 verified unseen against Baptiste's and Novak's 2 hidden alibi cells).
  **2 decided, 1 open.**
- **O+bag+office+garage**: the door log and the badge decide Ahmed. Everyone decided.
- **Without the gossip** (Ahmed knocked out, sent to wait or released before it): Baptiste's travel cell
  stays hidden, and the travel log's two quarry trips (Ahmed's and Novak's) use up the count, so her `has
  quarry_trip` is F by count and she is still decided once the office is open. The gossip changes a status
  in 90 of 648 reachable states (`deduction/sim/`).
- **Novak sent to wait before her badge is cloned** (office reached, burner seen, the wait line chosen):
  her wait line hands the badge over first (`#give_item` of the badge, "Leave your badge with me", then
  `#remove_npc`, §9.3 Verdicts), so the player holds the real card and the garage still opens. The real
  card opens the reader without a `card_emulated` event, so `t_c_badge` does not fire; the door log inside
  still grants Novak's no-alibi and decides Ahmed.
- DL8's single-room warning (closed places holding routes: the office, the garage, and the bedroom drawer,
  a closed container in an opening room, §8): the opening facts plus the office leave Ahmed open; plus the
  garage alone (the lint's per-room check) decide only Novak (no alibi, and her quarry trip T by the
  pigeonhole) and leave Ahmed and Baptiste open (every kit still partly hidden, so each `has cult_burner` is
  U); plus the drawer alone clear Baptiste and leave Ahmed and Novak open. No warning.
- **After a wrong call** (the keycard removed, `c_keycard_revoked` set): the bedroom needs a contact's
  charged ask (Ahmed's or Baptiste's, whichever was not wrongly accused), and the office opens through the
  bag's code; HaX's code once neither contact will open the door (each waiting, KO'd, released or wary, so
  a wary contact's refusal or a release is never a dead end); the garage still opens with Novak's cloned badge (or the badge she left).
  Baptiste still clears through her never-went cell (the gossip) or, without it, by count once the travel
  log is read; Ahmed through the door log, Novak through her bag. DL6 passes.
- **Released or still waiting.** A contact sent to wait is gone from the scene whether they are then
  released or locked in, so the worst case for routes is "sent at the start". Their own ink routes go
  (Ahmed's safenet and the gossip; Baptiste's safenet; Novak's safenet and the badge clone, though her wait
  line hands over the badge first), and so does their door help (the bedroom's `#unlock_door` after a wrong
  call needs a contact still in the lounge). A released or waiting Ahmed takes the gossip with him; Baptiste
  is then decided by count once both quarry trips are seen in the travel log. Worked for every set of
  contacts sent (released, locked or not), with every set of KOs, with and without a wrong call, and with
  each of Ahmed and Baptiste wary or not from the start (500 combinations: none, KO, sent and locked, sent
  and not locked, sent and released, per contact, times the four wariness pairs; the door ask is a charged
  ask in `deduction/sim/`, so a contact pressed into wariness during the run refuses it too): every
  terminal state decides every contact still without a verdict (`node run.js C`: 0 of 500). The sim's
  gate reads the same globals as the ink, term for term (waiting, KO'd, released, wary), not whether a
  contact is in the scene, so a contact who leaves in a way the ink does not test shows as a strand.
  Without the wary term in HaX's gate, 40 of the 500 strand Ahmed or Novak (one contact KO'd by a wrong
  call, the other wary; `HAX_NO_WARY=1`); without the release term, another 40 strand Novak and Baptiste
  (Ahmed KO'd by a wrong call, Baptiste sent to wait and released; `HAX_NO_RELEASE=1`). With nobody left
  willing to open the bedroom after a wrong call, only Baptiste's field kit and the code copy in her bag
  are lost; HaX gives the code, and Baptiste is decided by the travel log's count. DL6 passes.
- **Conformance sets** (P10-A builds each from `deduction/sim/`): O (all three open), O+bag (Baptiste
  clear), O+bag+office (Novak guilty, Baptiste clear, Ahmed open), O+bag+office+garage (all decided),
  O+office (the DL8 single-room set and the after-a-wrong-call set without the bag: Novak guilty, Baptiste
  clear, Ahmed open) and O+garage (Novak guilty, Ahmed and Baptiste open).
- **Grading a release.** A released innocent is "Not named (innocent)", `right_clear`, so a careful
  player who sends Ahmed too early and releases him still gets every call right and `c_case_solved`.
  Releasing Novak is `missed_guilty`: `c_sleeper_escaped` at close and the solved task skipped.
- Truth as the table. DL6: no tamper; every cell has a route that needs no KO.

**Verdicts.** `allowed: ["ko", "act"]`, `when: "anytime"`, `reveal: "end"`. `closeHint`: "Every contact
has a verdict. Use the exit phone when you're ready to leave." `closeRoute`: "How this case closes: use
the exit phone in the lounge. Anyone you haven't named stays on as a trusted contact." **Act:** each
contact's ink offers "[Ask <name> to wait in the comms room. <He or she> won't be back to help.]" (one
literal choice per contact, Ahmed "he", Novak and Baptiste "she") while `!c_comms_locked`; it sets that
contact's own `c_waiting_<id>` and runs `#remove_npc`; `<id>` is the full suspect id
(`c_waiting_ded_c_ahmed`, `c_waiting_ded_c_novak`, `c_waiting_ded_c_baptiste`), each declared false, as is
`c_released_<id>` for the same three ids. Novak's line first hands over her badge ("Leave your badge with
me." `#give_item` of the badge, then `#remove_npc`), because `#remove_npc` drops nothing from `itemsHeld`
(`npc-game-bridge.js` `removeNpcFromScene`) and her badge is the garage's only key. Any number of contacts
can be sent. The lock is a HaX choice, "Lock
the comms room with whoever is waiting inside", offered only while some `c_waiting_<id>` is true and
`!c_comms_locked` (so it can never be used on an empty room or twice) with a "Not yet" beside it; its line
carries `#set_global:c_comms_locked:true`. Before the choice, HaX says who is inside, one fixed line per
waiting contact ("Ahmed's in there." conditioned on `c_waiting_ded_c_ahmed`, unprefixed as phone ink is, §7.8; and the same for Novak
and Baptiste).

**Release** (user Q6, 2026-10-22). While `c_waiting_<id>` is true and `!c_comms_locked`, HaX's hub
offers "[Let <name> go]" for that contact. It leads to a warned knot:

```ink
+ {c_waiting_ded_c_ahmed && not c_comms_locked} [Let Ahmed go] -> release_ahmed
=== release_ahmed ===
I open the back door, he walks, and he's done with us. You won't get him back on this. Sure?
+ [Let him go. I can't take this back.]
    Done. He's out of it. #set_global:c_waiting_ded_c_ahmed:false #set_global:c_released_ded_c_ahmed:true
    + + [Go on] -> hax_hub
+ [Not yet] -> hax_hub
```

(the same for Novak and Baptiste, each a literal line). HaX is a phone chat, so the "Go on" choice lets
the tags run before the hub evaluates its guards again (§5.3 timing note): the release is no longer
offered and, if nobody else waits, neither is the lock. With `c_waiting_<id>` false, neither the
`c_comms_locked` triggers nor the exit phone give that contact an `act` verdict, so they close as kind
`none`. They stay removed (`#remove_npc` persists server-side, `npc-game-bridge.js` `removeNpcFromScene`,
`RoomStateSync.removeNpcFromScene`). A release does not count as a wrong call: no keycard loss, no
`wrongCount`, no pull-out. The debrief notes it through `debrief.notes` (§4.1):

- Ahmed, `globalVars.c_released_ded_c_ahmed`: "Sending Ahmed to wait was a call against him. Letting him go
  kept him out of the comms room, but he has left the network."
- Baptiste, `globalVars.c_released_ded_c_baptiste`: "Sending Baptiste to wait was a call against her.
  Letting her go kept her out of the comms room, but she has left the network."
- Novak, `globalVars.c_released_ded_c_novak`: "You sent Novak to wait, then let her go."

These hold whatever the evidence showed when the player sent them, which the engine does not record. Two
more notes key on outcomes (§4.1): Ahmed on `globalVars.deduction_outcome_ded_c_ahmed === 'wrong_guilty'`,
"The profile needs both: the trip and no alibi. Being somewhere suspicious isn't enough."; Novak on
`globalVars.deduction_outcome_ded_c_novak === 'missed_guilty'`, one line on her lie by omission (she showed
her kit and left out the burner; P10-K-C words it).

Three `once` triggers on `global_variable_changed:c_comms_locked`, each with `condition:
"globalVars.c_waiting_<id>"`, run `{ "type": "verdict", "suspect": "<id>", "kind": "act" }`. **KO:** punch any
contact. **Close:** the exit phone (lounge) is a `confirm_action` ("Call extraction and leave? Anyone in the
comms room is locked in. Everyone else stays on as a trusted contact.", `cancelLabel: "Not yet"`; the text
is static, so it keeps this general wording and cannot name who is inside) with `onConfirm: [{ "type": "set_global", "key": "c_leaving", "value": true }, { "type": "set_global",
"key": "c_comms_locked", "value": true }, { "type": "verdict_close" }]`, so a contact sent to wait is always
judged before the close, nobody is lost without a verdict, and HaX's pull-out message cannot arrive during the
close (its condition reads `!globalVars.c_leaving`). The exit is never behind a locked door.

**Stakes.** `disclosure: "hidden"`, rigidity `costly`. `twistNote`: "Trust no one. The player is not told
what a wrong call costs. Losing the keycard straight after a wrong takedown tells them they got it wrong,
but not why; the debrief explains." `onWrongGuilty` (every innocent): `remove_item { item: "c_keycard",
"at": "verdict" }` (the existing action: it removes the held item and posts the removal to the server, shows no toast and
does not wait for a minigame) and `revoke_card { card_id: "c_safehouse_card", "at": "verdict" }` (a clone of the keycard made before the call stops opening the bedroom too; `scenario.json.erb:780`), followed by `hint { title: "Safe house", message: "HaX revokes your safe-house keycard.", "at": "verdict" }`, `set_global c_keycard_revoked` (`"at":
"verdict"`; HaX's office-code choice reads it), and `set_global c_hax_trust_down` (credits). `escalation`:
at 2 wrong, `set_global c_pull_out` (`cost: true`, **`"at": "verdict"`**, so it fires in play under `reveal:
"end"`; HaX's `eventMappings` on it has `condition: "globalVars.c_pull_out && !globalVars.c_leaving"`
(`conversationMode: "phone-chat"`, `delayMs: 600`, so the message waits for the chat the verdict came from,
§7.8) and he
texts: "You've turned on two of our own. Get out now?" with "Get out" carrying the tags
`#set_global:c_leaving:true #set_global:c_comms_locked:true #verdict_close`, and "Not yet") and `set_global c_network_scattered` (credits:
"The network scattered."; it may wait for close). After "Not yet", HaX's hub keeps the choice "About
getting out." (gated on `c_pull_out and not c_leaving and not deduction_closed`), which returns to the same
warned knot (§7.8's re-offer); HaX's "Not yet" reply promises no timer: "Then I'll be here when you're
ready to go.".
`onMissedGuilty`: `set_global c_sleeper_escaped`. `solvedTask`: `c_case_solved`. `onClose`: `complete_task
c_extracted`, `set_global c_ending`; the music event with `credits` keys on `c_ending`, with lines for
`c_sleeper_escaped`, `c_hax_trust_down` and `c_network_scattered`; one line per contact, all three
alike, "<Full name> was taken down for nothing.", with `condition: "globalVars.deduction_outcome_ded_c_<id> ===
'wrong_guilty'"`; and one line per contact, all three alike, "<Full name> has left the network.", with
`condition: "globalVars.c_released_<id>"` (a released Novak shows it beside the escape line). Every
per-contact line exists for all three, so the bootstrap's conditions are the same whoever is guilty, and a
line for an outcome a contact cannot have never shows (§7.10); and `headerText: "EXTRACTED"`.
`conclusionScreen` has `bondVisualiserOpts.headerText: "EXTRACTED"`, and the scenario sets
`"creditsOverlay": { "ticker": ["EXTRACTED", "SAFE HOUSE"] }` (DL9(h)). `debrief.closingLine`: "Novak's bag
held the burner. The garage log showed her badge at 03:40, and a badge can be copied in seconds; it counted
against her only because nothing put her anywhere else. The door log cleared Ahmed, and Baptiste never
went to the quarry site." (static, so it must be true on every run: Ahmed's alibi has no route but the door
log, and Baptiste's clear rests on her travel, whether the player heard it from Ahmed or worked it out from
the travel log's count; `deduction/sim/` shows both).

Knocking out all three at the start catches the sleeper but loses the keycard, brings HaX's pull-out, names
two innocents taken down in the credits, scatters the network and costs the solved task: visibly worse than
a careful run.

C has one guilty suspect and "Not named" grades as `right_clear`, so stopping at the first guilty signal is
always right and the garage's RFID and log-filter puzzles never change the outcome; only not knowing the
guilty count sends the player there (the brief stays silent on it, §3.1).

**Bridges.** Each main script covers §11.6's checks and finishes inside 600 s.

- `bridge-deduction-c.jsonl` (`deduction-c:test_social_deduction_c`). C0 baseline: stakes line "The stakes
  are not known.", no `briefText`, no nudge lines anywhere in the run; Space and `E` inert; Tab order; Esc
  and Close; the `closeRoute` footer. C1 kits and Ahmed's gossip (Baptiste never went; the choice charges
  Ahmed's influence); the bedroom bag (the office code); mark Novak undecided and Ahmed clear; reload;
  marks survive. C2 the office: Novak's bag, the locker, the safe; clone Novak's badge and present the copy
  at the garage reader, which opens: the no-alibi clue and the "Garage reader" hint; C3 the garage door log.
  C3b ask Ahmed to wait ("Ask Ahmed to wait in the comms room. He won't be back to help."); HaX's hub offers
  "Let Ahmed go" and names him in the comms room ("Ahmed's in there."); "Not yet", then "Let Ahmed go" →
  "Let him go. I can't take this back." → "Go on": `c_waiting_ded_c_ahmed` false, `c_released_ded_c_ahmed`
  true, no verdict on Ahmed, the lock choice not offered (nobody waits); reload: the release holds, Ahmed is
  still gone, the release is not offered. C4 ask Novak to wait in the comms room (the choice says she won't
  be back); HaX offers the lock only now and names her inside; lock it: `act` verdict, no outcome shown;
  HaX no longer offers the lock. Reload: the `act` verdict and the marks hold, no outcome shown. C5 the exit
  phone: "Not yet", then confirm: debrief (Novak `right_guilty` with "Sleeper: yes, carries a cult-issued
  burner" (the first T branch of the `any`); Ahmed and Baptiste "Not named (innocent)" with "Sleeper: no, no
  cult-issued burner; verified alibi" and "Sleeper: no, no cult-issued burner; never went to the quarry
  site"; Ahmed's card carries his release note); `c_case_solved` completed; Finish; credits under
  "EXTRACTED", with "Tariq Ahmed has left the network." and without the escape line; no "MISSION COMPLETE"
  in the header, ticker or credits.
- `bridge-deduction-c-wrong.jsonl` (`deduction-c-wrong:test_social_deduction_c`). Open nothing first. C1 KO
  Ahmed: `ko` verdict, no outcome shown, the keycard gone from the inventory and still gone after a reload
  (server remove); HaX does not offer the office code yet (Baptiste could still open the bedroom), and
  Baptiste's bedroom offer is there. C2 KO Baptiste: second wrong call, both contacts out, HaX now offers the
  office code; HaX's pull-out message arrives at once ("You've turned on two of our own…"); choose "Not yet". C3 the office through HaX's code: Novak's bag. C4 ask Novak to wait in the comms room
  without cloning her badge first: she leaves the badge (now in the inventory); the garage reader opens with
  it; the door log. Then use the exit phone without locking: the confirm sets `c_leaving`, locks the comms room, Novak gets her
  `act` verdict, HaX sends no message, and the case closes; the bridge records the deduction requests in
  order (the page's request log) and asserts that `deduction/close` is sent after the `deduction/verdict`
  for every contact waiting in the comms room, and that the close's response holds Novak's `act` verdict,
  not `none` (no softlock: the exit is in the lounge). Debrief: Ahmed and Baptiste `wrong_guilty`,
  Novak `right_guilty`; Ahmed's card carries "The profile needs both: the trip and no alibi. Being somewhere
  suspicious isn't enough."; Finish; `c_case_solved` skipped; credits with the trust, network lines and both
  "<Full name> was taken down for nothing." lines (Ahmed's and Baptiste's). With Ahmed out before his gossip,
  Baptiste is decided by the travel log's count (the sim's C-wrong replay).
- `bridge-deduction-c-wary.jsonl` (`deduction-c-wary:test_social_deduction_c`). C1 KO Ahmed (one wrong
  call, the keycard gone). C2 press Baptiste with charged questions until `ded_c_baptiste_wary` is true;
  his bedroom offer now refuses ("not now"), and no second verdict is given. C3 HaX offers the office code
  at once (Baptiste wary, Ahmed out); the office through it, then Novak's bag, the clone and the garage
  door log. Every contact still without a verdict is decided; the request log holds exactly one verdict.
- `bridge-deduction-c-release.jsonl` (`deduction-c-release:test_social_deduction_c`). C1 KO Ahmed (one
  wrong call, the keycard gone); Baptiste is not pressed. C2 send Baptiste to wait in the comms room
  (HaX offers the code: she is waiting). C3 "Let Baptiste go" (`c_waiting_ded_c_baptiste` false,
  `c_released_ded_c_baptiste` true); HaX still offers the office code, now on the release term alone
  (Baptiste is neither waiting, KO'd nor wary), and still does after a reload. C4 the office through it,
  Novak's bag, the clone and the garage door log; every contact still without a verdict is decided, and
  the request log holds exactly one verdict (the sim's release replay).

**Proves:** `any` containing `all` with `not`; KO and act as the only verdict routes; `verdict` from a
trigger, for any number of contacts; `remove_item` with server persistence and an `at: "verdict"` override
under `reveal: "end"`; escalation that offers a warned close (declining it leaves the exit phone and a
standing HaX choice); a one-way release of a waiting contact, and an authored debrief note keyed on a
global; a third party's paid gossip that decides someone; hidden stakes and `twistNote`; RFID cloning and
emulation at a reader that takes only that card, a PIN door and a log filter as sources; an escalation step
with `at: "verdict"` under `reveal: "end"`; DL8 counting a door the start keycard opens; a second
source for a key code after a wrong call; nudge off; credits conditions and a neutral conclusion header.

### 9.4 Fixture D — The night train (strict)

**Kind:** Eldritch Hacker set piece, combat on, strict (the user asked for this play type to be
representable), and fair: nudge on, two minutes or more between stops, every destroyed clue recoverable.
The train leaves Saltmarsh Halt. Board `title` "Night train"; `verdictNoun` "Cultist" / "Not a cultist"; scoring the default (`tasks`), so a
lost run costs score and `scoreLine` is true. Five suspects in five carriages in a line (`d_car1` to `d_car5`); each door between carriages is locked
until the stop before it, so car 1 is the only opening room. The three profiles of fixture A over D's own
clue set (counts below). **The player can bring each stop forward** by waiting by the next door, which
keeps the set piece moving and makes leaving early a chosen risk against thoroughness.

| Suspect | Car | Pass | Want | Carry | Truth |
|---|---|---|---|---|---|
| Sato | 1 | archive_pass | wants_codex ✦ | notebook | guilty: Courier |
| Chen | 2 | archive_pass | wants_codex ✦ | ward_charm, notebook | clear |
| de Vries | 3 | lecture_hall | wants_promotion ✦ | sigil_ring ✦, burner_sim ✦ | guilty: Devotee |
| Volkov | 4 | garden | wants_funding | brass_key ✦, ward_charm | guilty: Keyholder |
| Mensah | 5 | lecture_hall | wants_peace | umbrella | clear |

Counts: `archive_pass` 2, `lecture_hall` 2, `garden` 1; `wants_codex` 2, the other wants 1; `ward_charm` 2,
`notebook` 2, `brass_key`, `sigil_ring`, `burner_sim`, `umbrella` 1. Carry cells: guilty 1, 2, 2;
innocents 2, 1: the layout gives nothing away. The clue ids D shares with A take A's labels and clauses
(§9.2), so DL23 is quiet on the same profile text. D sets `markedLabel: "cult sign"`, and the brief says:
"Some things carry the cult's sigil: wanting the Codex or a promotion (a post in the Archive, say), a sigil ring, a burner
SIM, the brass key. The case board shows them as ✦ cult sign." and "The cult recruits the ambitious: it
promises advancement." In D the carry slot means "brought on the train": the shredded document reads
"Platform kiosk, tonight, 20:40. One ward charm on red cord. Sold to M. Chen."; `d_chen_carry_1` reads "Mei
Chen brought a ward charm on the train."; `d_sato_carry_1` reads "Akiko Sato brought a notebook on the
train: it was handed in to lost property from her seat, 1A. It's the only thing Sato brought aboard." (names
are P10-K-D's to confirm against the cast). `deduction_decidable_*` is declared for the five suspects (the
nudge is on, DL13), and `d_glass_smudged` (false) for the lost-lift fallback ("The glass", below).

**People besides the suspects.** The steward `ded_d_steward` (car 1, a witness with influence, three clue
topics and a kind word, plus a fourth, fallback clue topic that appears only after a lost lift on the
glass, below), the conductor `ded_d_conductor` (car 4, a witness with four topics), both
`koImmune: true` (attacks are on and the case is strict: the steward is the only route to three wants and
the conductor the only route to de Vries's and Volkov's passes and the only recovery for Sato's, so one
unwarned punch must not leave the player to guess, DL6), and the guard `ded_d_guard`,
a phone NPC in `d_car1`'s `npcs` (registered at the start, so its mappings are live before the carriages
load), whose `eventMappings` on `global_variable_changed:d_stop_<n>` use `unlockDoor` for the next
carriage (the `unlockDoor` field of an eventMapping, handled in `_handleEventMapping`, `systems/npc-manager.js`). Each carriage `d_car2`–`d_car5` is
`locked: true`, `lockType: "rfid"`, `requires: "d_door_release"`, a card no item declares, so neither the
lockpick nor a code opens it (the validator's "no item declares" warning is expected, as for m09's
restricted stacks). Per stop the guard has: `global_variable_changed:d_stop_<n>` (`value === true`,
`onceOnly`, `unlockDoor`); `door_unlock_attempt` with `data.connectedRoom === '<car>' &&
globalVars.d_stop_<n>` (`unlockDoor`, `cooldown: 0`); and a bark on `door_unlock_failed:<car>`: "That door stays shut till the next
stop. Wait by it if you're in a hurry." Mapping conditions take `&&` only: one mapping per alternative,
never `||`. There is no `game_loaded` twin: the mapping's unlock is a server unlock (POST `/unlock`, method
`npc`, accepted by `npc_mapping_unlocks_door?` because a mapping names the room), recorded in the server's
`unlockedRooms`, so the carriage stays open over a reload by itself. The server checks only that some
mapping of the guard names the room, not that the mapping fired (`npc_mapping_unlocks_door?`,
`game.rb:5692-5700`; the `npc` branch returns before the lock-type check, `:5253-5256`), so a console
`POST /unlock` with method `npc` and the guard's id opens a carriage before its stop. Accepted: it is
pre-existing (F19: the scenario naming the room is the permission), leaks no part of the solution, and D's
doors gate pacing, not the outcome. The guard needs no `unlockable` for
these mappings (that check is only for an ink `#unlock_door`). Start inventory: a phone (`type: "phone"`, `phoneId: "player_phone"`, `npcIds:
["ded_d_guard"]`; the guard's `phoneId` matches), a lockpick (the briefcase) and a fingerprint kit (the
glass); no NPC gives either tool. The steward and the conductor each get one tell when a charge passes
`wary` and one wary opener (§7.2). D's `reports` threshold exists only to keep DL12 quiet; it cannot be
reached (the lowest influence is −30) and nothing reads `ded_d_<w>_reported`. D has no witness-report
tamper.

**Clue routes.** The three fadable sources (the rack label, Chen's coat, de Vries's phone) use §7.6's
alternative: each is a non-takeable object whose `triggerOnInteract` sets `d_rack_checked` /
`d_coat_checked` / `d_phone_checked` (declared false); `t_d_rack` etc. key on
`global_variable_changed:<g>` (`where: { value: true }`, `once`, `condition:
"!globalVars.deduction_faded_<f>"`) and grant the fact; a twin trigger with the opposite condition shows a
titled hint ("The label has been torn off the rack." / "The coat pocket has been turned out." / "The phone
has gone from the seat."). The objects' own text does not state the clue (the label reads "Reserved: S.
Sato, seat 4"), so a faded source never contradicts "Evidence destroyed". Chen's notebook, Volkov's charm
and Mensah's umbrella are shown, not claimed: the `#grant_fact` sits on a `Narrator:` line describing what
the player sees (§7.1). Cell ids name the suspect and the slot, never the clue (§4.2, DL32): `d_<s>_pass`,
`d_<s>_want`, `d_<s>_carry_1`, `_2`; the table gives each carry cell's clue in brackets for the reader.

| Fact | Car | Routes |
|---|---|---|
| `d_sato_pass` (archive) | 1 | `t_d_rack` (the luggage rack's label, a non-takeable object, on `d_rack_checked`; `condition: "!globalVars.deduction_faded_d_sato_pass"`, `closedBy`); the conductor (car 4: Sato "came from the Archive reading room") |
| `d_sato_want` (codex ✦) | 1 | the steward |
| `d_chen_want` (codex ✦) | 1 | the steward |
| `d_mensah_want` (peace) | 1 | the steward |
| `d_chen_pass` (archive) | 2 | Chen's ticket on the table (`triggerOnInteract`); the conductor too (`ask_chen_pass`) |
| `d_chen_carry_1` (ward) | 2 | `t_d_coat` (Chen's coat, a non-takeable object, on `d_coat_checked`, gated, `closedBy`); `t_d_shred` (a `shredded-document` in car 3, on its global) |
| `d_chen_carry_2` (notebook) | 2 | the notes item `d_chen_notebook` (`revealsFacts`) inside the locked case `d_chen_case` (car 2: the briefcase's key lock and pins, so the lockpick or the conductor's master key opens it); `routes: []` |
| `d_sato_carry_1` (notebook) | 3 | `t_d_lost_property` (a notes item in the lost-property box) |
| `d_devries_pass` (lecture) | 3 | Lucas de Vries's ticket on the table (`d_devries_ticket`, car 3, `triggerOnInteract`) |
| `d_devries_want` (promotion ✦) | 3 | the newspaper with a circled job advert (`triggerOnInteract`) |
| `d_devries_carry_1` (sigil ✦) | 3 | `t_d_glass` (`fingerprint_identified:ded_d_devries`, `where: { objectId: "d_glass" }`); fallback after a lost lift: the steward (car 1), "Whose glass was that?", shown only once `d_glass_smudged` is set by `t_d_glass_smudged`; the fact's `routes` list both, the second as `{ "via": "npc", "id": "ded_d_steward" }` (DL18) |
| `d_devries_carry_2` (burner ✦) | 3 | `t_d_phone` (his phone, a non-takeable object, on `d_phone_checked`, gated, `closedBy`); `t_d_backup` (a `backup_recovery` object in car 4; the trigger keys on `global_variable_changed:backup_restore_initiated`, `where: { value: true }`, the fixed global that minigame writes). D declares `network_isolated: true` (with `backup_restore_initiated` false, `backup_recovery_source` "", `recovery_eta_hours` 0 and `backup_reinfected` false, as m02 does), so the restore schedules no reinfection. The object is the railway's lost-phone kiosk, with one ready source of its own (`needs: []`, its own bullets) and no key slots |
| `d_volkov_pass` (garden) | 4 | Dmitri Volkov's ticket on the table (`d_volkov_ticket`, car 4, `triggerOnInteract`) |
| `d_volkov_want` (funding) | 4 | the conductor |
| `d_volkov_carry_1` (brass ✦) | 4 | `t_d_briefcase` (his briefcase, a key lock: picked with the lockpick, or opened with the luggage master key the conductor gives by `#give_item` after his kind word, no skill check; a notes item inside); after a KO, the key Volkov holds in `itemsHeld` (`name` "Key"; by the comparable-items rule, §3.9, every passenger who has a carry cell holds a plain `key` named "Key" with no `revealsFacts`) drops and carries `"revealsFacts": ["d_volkov_carry_1"]`, which the room data withholds until the pickup (§4.1), so its pickup earns the cell on the server (no trigger route) |
| `d_volkov_carry_2` (ward) | 4 | the object `d_volkov_bag`, "Bag on seat 4B" (car 4, `triggerOnInteract` grant) |
| `d_mensah_pass` (lecture) | 5 | Mensah's ticket (`triggerOnInteract`); the conductor too (`ask_mensah_pass`) |
| `d_mensah_carry_1` (umbrella) | 5 | the object `d_mensah_umbrella`, "Umbrella by seat 5A" (car 5, `triggerOnInteract` grant) |

**R2 route changes (KD R1 round 2: mechanics parity wins over the exact routes above; `handovers/P10-K-D-ink.md:88-120`).** No passenger's own topic grants anything: each points at something to look at, and every passenger's pass is on an object in their own carriage (Sato's is the rack label, the stop-1 fade). The conductor's four topics are Sato, Chen and Mensah (passes) and Volkov (want): two guilty, two clear; the facts only he gives drop from four to two (Sato's pass after the fade, Volkov's want), and his budget is unchanged (four topics, kind word). The guard warns of the knockout rule before stop 1 (`ded_d_guard.ink:38,45`), and the brief says a knockout counts as a call. De Vries's phone object is named "Seat 3B" (no name variant exists in the engine, so the name is neutral) and its sprite switches to `empty_spot1` once the source has faded. The evaluator over the new routes gives the hand check below unchanged. Same parity rule as fixture C: identical mechanics per suspect.

**The glass.** `d_glass` (car 3) has `hasFingerprint: true`, `fingerprintOwner: "ded_d_devries"`, as A's
wine glass does, and the same engine rule holds: an excellent lift logged as "unidentified" fires no
`fingerprint_identified`, and the glass cannot be dusted again (§9.2). So D mirrors A's fallback. A second
trigger `t_d_glass_smudged` on `fingerprint_collected:ded_d_devries` (`where: { "objectId": "d_glass",
"identified": false }`) sets `d_glass_smudged` (declared false) and runs a titled hint (`title` "Night
train"; message "That print didn't give a name. The steward served that glass: ask them whose it was.").
Like A's, it fires on any unidentified lift, a weaker one that can be dusted again included; that only
adds a route, and the hint is true either way. The steward's hub then offers `+ {d_glass_smudged and not
se_intel_d_devries_carry_1} [Whose glass was that?]`, a charged clue topic with the usual wary branch: "Mr de
Vries's. He kept turning that sigil ring of his against it." `#grant_fact:d_devries_carry_1`. The steward is
in car 1, and the carriage doors stay open behind the player (nothing re-locks a door, §5.6), so the
fallback can be reached from any later car. It is the steward's and not the conductor's because the
conductor's four topics and kind word fill his budget, and a fifth would get the vague line.

The conductor's four topics are the four facts he holds; the steward's three, and the fallback as a
fourth (asked last, it comes after the wary turn, and the steward's kind word, from −30 to −10, lets them
answer it at −25). Both are social characters
with the default thresholds (`wary` −20, `refuses` −40, `reports` −60, §7.2), and each has a once-only
kind word (+20), so the conductor can answer all four (Q1 free, Q2 −15, Q3 −30 and wary, the kind word
back to −10, Q4 answered): DL6's witness-budget check passes. (−10 is exactly `wary` plus the default
`rearmMargin` of 10; do not raise the margin.) Without the conductor's kind word every suspect is still
decided in every terminal state (`deduction/sim/extra.js`).

**Stops and tampering.** Each stop's effects live in one trigger, `t_d_stop_<n>`, on
`global_variable_changed:d_stop_<n>_go` (`where: { value: true }`, `once`): set `d_stop_<n>` (which the
guard's mapping turns into the next door opening) and, for stops 1 to 3, `deduction_tamper`; stop 4 also
sets `d_last_stop`, which `finalCall.requireGlobal` reads. Two things set
`d_stop_<n>_go`:

- a timer: stop 1 runs 180 s after the start (the brief is read on game time); stops 2 to 4 run 120 s
  after entering car 2, 3 and 4 (`startOnGlobal` `d_in_car2` to `d_in_car4`, set by `room_entered:<car>`
  triggers), each with a hint 30 s before, `{ "type": "hint", "title": "Night train", "message": "The train
  is slowing." }`; both the stop timer and its hint timer carry `cancelOnGlobal: "d_stop_<n>"`
  (`ui/scenario-timer-dispatcher.js`), so a stop brought forward cancels its own warning and timer, and no
  "slowing" hint ever lands after its stop. Timers count wall time, open conversations and minigames
  included, so a stop can land during a chat: its toast shows when it lands and the door opens behind the
  chat;
- the player: a "Wait by the door for the next stop" object at each car's far end, whose
  `confirm_action` sets `d_stop_<n>_go` at once. In cars 1 to 3 it warns "The cult uses every stop to clear
  away evidence. Anything here you haven't picked up or asked about may be gone. Wait for the stop?"; stop
  4 fades nothing, so car 4's says only "The train will stop now. Wait for the stop?".

Stops 1 to 3's `deduction_tamper` carries `emptyText` "The train stops. Someone searches carriage <n>
behind you and gets off empty-handed." (one literal text per stop), toasted when everything on its list is
already held.

The trigger is `once`, so whichever comes first runs the stop and the other does nothing. Once a stop has
passed, its door object's confirm sets a global that is already true and does nothing (a known no-op: the
prompt is harmless, and by then the player is usually in the next carriage, whose own door object is the
live one). No timer is shifted: the bridges bring stops forward the way a player does.

| Stop | Fades (first not held) | Closed route | Recovery route |
|---|---|---|---|
| 1 | `d_sato_pass` | the rack label, car 1 | the conductor, car 4 |
| 2 | `d_chen_carry_1` | Chen's coat, car 2 | the shredded document, car 3 |
| 3 | `d_devries_carry_2` | de Vries's phone, car 3 | the backup recovery, car 4 |
| 4 | — | — | sets `d_last_stop`; car 5 opens |

**The guard's log** (P11; display only). A `command_board` object `d_guard_log` in `d_car3`,
named "Guard's log", with its own `commandBoard` config (no `extendBuiltIn`, so none of sis01's built-in
entries appear): `title` "Night train: guard's log"; `statusRows` one per stop (`label` "Stop 1" … "Stop 4",
`states: [{ "condition": "globalVars.d_stop_<n>", "state": "PASSED", "label": "Passed" }]`, `default`
`{ "state": "AHEAD", "label": "Ahead" }`) and one per fadable source ("Rack label, car 1", "Coat hooks,
car 2", "Seat 3B, car 3" (named by place, not owner, text parity §3.9; KD-R1-6, was "Luggage rack, car 3"), each with `states: [{ "condition":
"globalVars.deduction_faded_<f>", "state": "LOST", "label": "Label torn off" }]`, "Pocket turned out" or
"Something taken", and `default` `{ "state": "INTACT", "label": "Not touched" }`); `timeline` entries in the fact form only, `{ "id": "<id>", "fact": "<f>" }` (§4.1 "Room and NPC data in
a case"; P10-CB), so the room data for car 3 holds no clue text: each entry shows once `se_intel_<f>` is
true, and its text is the fact entry's `timeline` key (§4.2), which ships only with the fact, with the
event time in it, which the board does not know (it stamps discovery time): "19:55 A. Sato left the
Archive reading room" (`d_sato_pass`), "20:40 M. Chen bought a ward charm" (`d_chen_carry_1`), "21:10 L.
de Vries's phone held a second SIM" (`d_devries_carry_2`); the K packet writes one per remaining cell in the
same form, each `timeline` text true from every route of its fact. Every status-row condition reads only `deduction_faded_*` and `d_stop_*` (never a cell's `se_intel_<cell>`, whose state label would ship in the room data, DL27), never a
verdict, an outcome, the nudge or the truth (§7.11, DL27). No route, fact or state changes, so the
simulator is not re-run; the recorder (`CommandBoardRecorder`, started in scenarios with a command board)
saves `commandBoardLog` over a reload.

**Hand check.** Opening room `d_car1`. Opening facts: Sato's pass and want, Chen's and Mensah's wants.

- Pass: Sato's shown; hidden pass cells 4 against unseen archive 1, lecture 2, garden 1; every
  "others" is 3, so nothing is forced.
- Carry: all hidden (8 cells, 8 clues). Sato: Courier `has archive_pass` T, `has wants_codex` T, `has
  ward_charm` U (2 unseen against 7 other hidden carry cells) → U. Keyholder U. Undetermined.
- Chen: Courier U (pass hidden; 1 archive unseen against 3 others). Undetermined.
- Mensah: Courier F (peace), Keyholder U, Devotee F (at most one marked) → undetermined.
- de Vries, Volkov: nothing known → undetermined.
- Result: 0 decided, 5 open, none guilty. DL8 passes.
- DL6 after every tamper: each faded fact has its recovery route; no deciding fact needs a KO (Volkov's
  key also comes from the briefcase). Every suspect is decided with the reachable facts. Truth as the
  table.
- One extra car (DL8's per-room check, `deduction/sim/`): car 2 clears Chen; car 3 convicts Sato and de
  Vries; car 4 convicts Volkov and clears Mensah; car 5 clears Mensah. None decides everyone: no warning.
- No single unrecovered fade strands the player: Sato's pass is deduced by the pigeonhole on the passes
  even with the rack and the conductor both gone; only losing both Chen's charm and de Vries's SIM, with
  both recoveries missed, leaves Chen and de Vries undetermined. Stop 1's fade costs nothing; that is
  accepted (fun, not hard). No KO set (32) strands anyone; the lost-property notebook is needed in 8 of
  them and the glass in 14, so both car 3 sources matter.
- **Lift lost** (any lift logged as unidentified; an excellent one cannot be redone): no ring from the
  glass, but `t_d_glass_smudged` opens the steward's "Whose glass was that?", which grants it. With no KO,
  de Vries is still decided by the marked count once every other carry cell is seen. Without the fallback,
  a KO of Volkov (a right call) takes his charm with his ink, so de Vries's last hidden carry cell and
  Volkov's share {sigil ring, ward charm} and de Vries is undecidable under `requiresAll`: 14 of the 32 KO
  sets strand him, 2 of them still winnable (KO Volkov; KO Sato and Volkov). With the fallback, 0 of 32
  strand anyone; with no KO, 0 dead ends, and the evaluator agrees with full enumeration in every state.
  Budget: the steward's three topics first (−30, wary), the fallback gets the wary line; the kind word
  (−10) lets them answer it (−25). Without the kind word the fallback stays withheld after three topics
  and the 14 sets return, so the kind word is required (`deduction/sim/r7_dlift.js`). DL6 does not model a
  lost lift (§7.7 needs no change).

**Verdicts.** `allowed: ["final", "ko"]`, `when: "final"`, `reveal: "end"`; `finalCall: { "requiresAll":
true, "requireGlobal": "d_last_stop" }`. Car 5 holds the submit board (`allowSubmit: true`); car 1 holds a
notes-only board (`allowSubmit: false`). A KO counts and is judged at the final call.

**Stakes.** Disclosed, `strict`, `retry: 0` (the default, user 2026-10-22). `briefText` "Name an innocent, or leave a
cultist unnamed, and the ritual completes. You will not get a second chance." The brief also says: "Knocking a passenger out counts as a call too: knock out an innocent and the ritual completes." `onWrongGuilty` and `onMissedGuilty`: `fail_mission {
reason: "wrong_call" }`. `solvedTask`: `d_case_solved`. `onClose`: `complete_task d_case_closed`,
`set_global d_ending`. Two music entries key on `global_variable_changed:d_ending` (§7.10): the right
call (`condition: "!globalVars.mission_failed"`, victory playlist, `headerText: "CASE CLOSED"`) and the loss
(`condition: "globalVars.mission_failed"`, a non-victory playlist (`end`, `music/music-config.js:129`),
`headerText: "MISSION FAILED"`, a credits title "THE RITUAL COMPLETED", its own closing card).
`debrief.closingLine`: "Evidence goes first from wherever it is easiest to take. Each piece the cult took
had a second source: a bin, a backup, a witness's memory. And failing one profile never cleared anyone on
its own: check them all. The steward and the conductor talk to anyone who asks nicely. Someone else could
ask them the same about you." The conclusion aim's `conclusionScreen` is `{
"type": "bond_visualiser", "bondVisualiserOpts": { "headerText": "CASE CLOSED" } }`, because it opens before
the music entry and again on reload (§5.4, DL9(h)); the scenario sets `"creditsOverlay": { "ticker": ["CASE
CLOSED", "NIGHT TRAIN"] }`, replacing the default "MISSION COMPLETE … WELL PLAYED, AGENT" ticker. A lost run
still concludes, at 65 % (§3.9).

**Bridges.**

- `bridge-deduction-d.jsonl` (`deduction-d:test_social_deduction_d`, the right call; about 180 s of real
  waiting, within `run-suite.sh`'s 600 s per job, and §11.6's checks). D0 baseline: nudge on; the ✦ "cult
  sign" label; no "Make the call" on car 1's board; Space and `E` inert; Tab order; Esc and Close. D1 wait
  out stop 1 in real time in car 1 without checking the rack label: the titled "slowing" hint ("Night
  train") at 150 s, then `d_sato_pass` faded, cell "Evidence destroyed", the rack grants nothing and shows
  "The label has been torn off the rack."; reload: the faded cell and the opened car 2 door hold. D2 car
  2: take nothing, use the door object ("Wait for the stop?"): stop 2 at once, Chen's charm faded; car 3:
  the shredded document recovers it (the cell shows the clue, `recovered` lists it). D3 car 3: first open the guard's log: "Stop 1"
  and "Stop 2" read Passed, the rack label and Chen's coat rows read their losses, the phone row "Not
  touched"; the timeline has Chen's charm entry (recovered) and no entry for Sato's pass (faded, not yet
  held); close it. Then take the
  lost-property notebook and dust the glass (Sato's notebook and de Vries's ring; no nudge yet), then the
  door object: stop 3 fades de Vries's SIM; car 4: use the door object for stop 4 **first** (stop 4 fades
  nothing), then the backup recovery, the conductor (with the kind word; `ded_d_conductor_influence` reads
  −15 after his second answer, P10-I1) and the briefcase; `d_last_stop`
  is checked as set, by either route (the stop 4 timer may have run first if car 4's work is slow; the
  trigger is `once`). Nudges in car 4 (`deduction/sim/how.js`, the how lines P10-K-D records): **Sato**
  once the conductor gives her pass back ("Check what's on their card."); **de Vries** once Volkov's want is
  held ("Check the counts.": the marked count forces his last hidden cell); and at the briefcase **Volkov**
  ("Check what's on their card."), **Chen** and **Mensah** ("Check the counts."). Every suspect is decided
  before the call. D4 car 5:
  mark all five; reload: the marks and the faded and recovered cells hold. "Make the call" hidden until
  `d_last_stop`, then refused with an undecided suspect named, then a correct submit: five `final`
  verdicts, the debrief in place, Finish: `d_case_solved` and `d_case_closed` completed, credits with the
  right-call line under "CASE CLOSED"; the ticker (`.bv-ticker-inner`) reads "CASE CLOSED … NIGHT TRAIN".
  Reload after the end: the five `final` verdicts show on the read-only board.
- `bridge-deduction-d-fail.jsonl` (`deduction-d-fail:test_social_deduction_d`). First the lost lift, in
  car 1: ask the steward their three topics (wary after the third), then emit
  `fingerprint_collected:ded_d_devries` with `{ objectId: "d_glass", identified: false }` from the console
  (reported as "exercised, not earned"): `d_glass_smudged` true, the titled hint; the steward's hub shows
  "Whose glass was that?" and answers it with the wary line; the kind word, then the question again grants
  `d_devries_carry_1`. Then the other facts granted from the
  console (exercised, not earned); every stop brought forward with the door objects; punch Volkov in car 4
  by the bridge punch method of §9.2 (a real punch for the toast, then `debugKO`): the first-punch toast
  with "A wrong one loses the mission."; KO: `ko` verdict, his mark locked as guilty, no outcome shown. Submit with Chen marked guilty: no retry panel (`retry: 0`); the debrief (Chen
  `wrong_guilty`, "rule misread" because her charm was held); Finish: `mission_failed` is `wrong_call`,
  `d_case_solved` skipped, `d_case_closed` completed, the loss credits ("MISSION FAILED", the non-victory
  playlist, "THE RITUAL COMPLETED"). The text "MISSION COMPLETE" appears nowhere, checked in the header
  (`.bv-title-block h1`), the ticker (`.bv-ticker-inner`) and the credits list, at three moments: when the
  conclusion screen first opens ("CASE CLOSED"), after the loss credits start ("MISSION FAILED"), and after
  a reload. Reload: the visualiser reopens on the replayed loss credits under "MISSION FAILED" (the engine
  rebuilds them from the saved globals, §5.4), with the neutral ticker and no "MISSION COMPLETE"; no end
  card; the board is read-only.

**Proves:** strict mode ending through the debrief and the credits; `solvedTask` skipped on a loss;
tampering by timer with closed and recovery routes, and `emptyText`; recovery through `shredded-document`,
`backup-recovery` and a second witness; `requiresAll` and `requireGlobal`; a KO under `final`, judged at
the call; the Courier profile true for someone; the guard's door mappings before rooms load; stops brought
forward by the player; `markedLabel`; dusting that matters (the glass), with a lost lift's fallback through
a witness, as in A; a loss that ends in honest credits.

### 9.5 Feature coverage

| Feature or engine item | A | B | C | D |
|---|---|---|---|---|
| S16 schema, fact field, case-file mode | ✓ | ✓ | ✓ | ✓ |
| Clue from what a lock hides (a pickup or reading behind a lock, never the unlock event, §3.2) | ✓ (the coats in the lockpicked cloakroom) | ✓ (the HR summary in the PIN cabinet) | ✓ (the kit bag and the PIN safe) | ✓ (Volkov's briefcase, lockpicked or opened with the master key; the notes inside) |
| S17 evaluator: `has` with count elimination | ✓ | ✓ | ✓ | ✓ |
| S17 evaluator: pigeonhole step | ✓ (Okafor after the favour; Marsh after the archive) | | ✓ (the quarry trips, once Baptiste never went) | ✓ (passes) |
| S17 evaluator: `not` | ✓ | | ✓ | ✓ |
| S17 evaluator: `markedAtLeast` | ✓ | | | ✓ |
| S17 evaluator: `any` | | | ✓ | |
| More than one guilty | ✓ | | | ✓ |
| S18 triggers: global change | ✓ | ✓ | ✓ | ✓ |
| S18 triggers: pickup (`item_picked_up`) | ✓ | ✓ | ✓ | ✓ |
| S18 triggers: fingerprint | ✓ | | | ✓ |
| S18 triggers: `fingerprint_collected` with `identified: false` (a lost lift opens a witness's fallback topic) | ✓ (`t_a_glass_smudged`, the bar staff) | | | ✓ (`t_d_glass_smudged`, the steward) |
| S18 triggers: `card_cloned` / `card_emulated` | | | ✓ (emulated, at a reader that takes only that card) | |
| S18 triggers: `room_entered` | | | | ✓ |
| S18 triggers: `condition` | ✓ (`a_got_out` ending) | | ✓ (`c_waiting_<id>`) | ✓ (faded routes) |
| `triggerOnInteract` grant | ✓ | (none: the device list grants through a trigger) | | ✓ |
| S19 `#grant_fact` | ✓ | ✓ | ✓ | ✓ |
| S19 `#verdict:accuse` (own story and named) | ✓ | | | |
| S19 `#verdict:act:<s>` from a handler's thread | ✓ (seize) | | | |
| S19 `#verdict:report:<s>` and `#verdict_close` | | ✓ | | |
| S19 `#deduction_favour` | ✓ | | | |
| S20 `verdict` action (any number of suspects) | | | ✓ | |
| S19 `#verdict:trust` / S20 `verdict` with `value: "clear"` | unit tests and the validator's `trust/` fixture only (§11.2, §11.3, §11.5); no fixture opts in | | | |
| S20 `grant_facts` (one batch toast) | | ✓ (HR summary, device list) | | |
| S20 `deduction_tamper` `emptyText` | | | | ✓ |
| S20 `verdict_close` action (in `confirm_action`) | | | ✓ | |
| S20 `deduction_tamper` | | | | ✓ (timer) |
| S20 `remove_item` (existing action, key `item`) | ✓ (favour item) | | ✓ | |
| S21 multiple names in one report | | ✓ | | |
| S20 `fail_mission` | | | | ✓ |
| S20 `reveal_hostiles` | ✓ | | | |
| S20 `lose_ally` | ✓ | | | |
| Favour `reward` (a grant to the player for doing it) | ✓ (Marsh's tip) | | | |
| S5 outcome globals read by a gate after the case (`deduction_wrong_calls`) | ✓ (`onClose` reveals the sanctum warden on any wrong call) | | (under `reveal: "end"` the counts land at close, where C ends; its in-play cost is the `at: "verdict"` keycard and the escalation) | |
| Server-earned cell route (`revealsFacts` on an item) | ✓ (Okafor's dropped key) | ✓ (the HR summary's four grievance cells) | | ✓ (Volkov's dropped key) |
| Press a wary witness (§3.3) | no fixture: the validator's case and the P10b-SC showcase scenario | | | |
| `guiltyCount` (a stated number of guilty) | unit tests and validator cases only (§11.1, §11.5) | | | |
| DL31 (truth only) and DL33 quiet | ✓ | ✓ | ✓ (each kit shown on a `Narrator:` line with its `_why`) | ✓ (the notebook, charm and umbrella shown, each with its `_why`) |
| S21 KO verdict (anytime / final) | anytime | | anytime | final |
| S21 first-punch warning, KO reconcile on load | ✓ | | | |
| S21 reveal now / end | now | end | end | end |
| S21 `at` override | | | ✓ | |
| S21 per-suspect stakes, escalation | ✓ (at 2 and 3) | | ✓ (at 2) | |
| A forced warned close from escalation, with a path to the ending | ✓ (`deduction-a-out`) | | ✓ | |
| S21 favour with errand and backfire | ✓ | | | |
| S21 nudge on / off (required, set by each fixture) | on | on | off | on |
| S21 `closeHint` (anytime cases) | ✓ | | ✓ | |
| `closeRoute` footer | ✓ | | ✓ | |
| `markedLabel` | | | | ✓ ("cult sign") |
| Mission framing through `strings` | yes | no | no | no |
| A one-way release (a contact sent away, no verdict) | | | ✓ | |
| `debrief.notes` | | ✓ (keyed on an outcome) | ✓ (releases and outcomes) | |
| A `reports` band, set from the console (unreachable in play) | | ✓ (`deduction-b-wrong`) | | |
| A favour gated on a clue the player works for (`unlockFact` not a want) | ✓ (the ring, from the glass) | | | |
| Nudge how line (`decidedBy`: card / count) | both | both (count only clears, accepted) | (nudge off) | both |
| Warned close | ✓ | ✓ | ✓ | ✓ (confirm) |
| S21 `solvedTask` completed / skipped | ✓ | both | both | both |
| S21 `retry` (opt-in, the panel before the debrief) | unit tests only (§11.3); no fixture opts in | | | |
| S20 `reveal_hostiles` on a foe whose room has not loaded (the engine turns it hostile on first reveal, §5.7) | ✓ | | | |
| S21 KO reconcile, debrief "Why" lines on right calls | ✓ | ✓ | ✓ | ✓ |
| A loss in honest credits (two music entries) | | | | ✓ |
| Stops brought forward by the player | | | | ✓ |
| DL8 counting a door the start keycard opens | | | ✓ | |
| S22 board marks, profile picker, reasons | ✓ | ✓ | ✓ | ✓ |
| S22 final call (`requiresAll`, `requireGlobal`) | | | | ✓ |
| S22 debrief: already held, settling clue with place, Not named, favours, destroyed evidence | ✓ | ✓ | ✓ | ✓ |
| Stakes disclosed / hidden | disclosed | disclosed | hidden | disclosed |
| Rigidity | costly | light | costly | strict |
| Witness with influence cost and thresholds | ✓ | ✓ | ✓ (Ahmed's paid gossip on Baptiste) | ✓ |
| No-combat held item (`#give_item`) | | ✓ (Lindqvist's complaint copy) | | |
| Physical puzzles as sources | lockpick, PIN door, dusting, log filter, container | PIN cabinet, PIN door, a readable log terminal, a forensic data platform | lockpick, PIN door and safe, RFID clone and emulate, log filter | lockpick, dusting, shredded, backup |
| An `osint` route (a forum post's block, `room` set) as a second route (P1) | ✓ (the lodge laptop, Delacroix's want) | | | |
| A minigame's own global as a trigger route (`forensic_data_platform` `reviewedVar`, one batch) | | ✓ (the device list) | | |
| A case display outside the board (`command_board` timeline and status rows on held and faded facts, P11) | | | | ✓ (the guard's log) |
| The pass slot deciding someone | ✓ (Delacroix) | | | ✓ (Sato) |
| Unique-item choice | ✓ | | | |
| SAFETYNET framing (find the ENTROPY agents), no marked clues, no combat, success-screen ending | | ✓ | | |
| Scoring `completion` (no score claimed) / `tasks` (`scoreLine`) | tasks | completion | tasks | tasks |
| Neutral conclusion header, credits `headerText` on every entry, neutral `creditsOverlay.ticker` | ✓ | | ✓ | ✓ |
| Credits conditions (ending flags) | ✓ | | ✓ | ✓ |
| S23 lints | all four fixtures pass `--strict-social`; the validator fixtures cover every DL item | | | |
| S24 board from `#trigger_minigame` (view and mark, chat resumes, no final call); debrief opened through the registry | | ✓ (Nair's chat, T0-B) | | |
| S25 authoring notes, DL25, `shredder` schema entry | validator and schema cases only (§5.13); no fixture changes | | | |
| DL26 to DL29 | validator cases only, each a one-change mutation of B (§8; DL25 and DL26 also on `social_triggers/good/`, P10-C1's); all four fixtures quiet on them | | | |
| DL30 (a cell the server can neither earn nor check is an error) | validator case only (§8): a one-change mutation of B whose fact `b_okoro_access` drops its declared trigger route while the trigger still grants it must report DL30 as an error; the unmutated fixtures declare every route, so all four are quiet | ✓ (the negative case) | | |
| DL32 (a cell id, hidden foe or one-suspect outcome condition names the answer; an error in the fixtures) | ✓ (cell ids by suspect and slot; hidden foes by role; credits lines for all five guests; Venn's help lost on either outcome; the (c) and (d) mutations are the negative cases) | ✓ (cell ids by suspect and slot; the (a) mutation is the negative case) | ✓ (cell ids by suspect and slot; credits lines for all three contacts) | ✓ (cell ids by suspect and slot) |
| T10 no hidden truth (Rails, node and live, §4.10): each fixture's bootstrap of an open case has the public view only (no `solution`, no action list, no unearned cell), with the exact skeleton; no skeleton key names its clue; the bootstrap and the served ink test the same outcome values for every suspect (outcome parity); under `reveal: "end"` no outcome-based global before close; the live playtest reads the bootstrap JSON in the page and checks the same, then reloads before and after close | ✓ | ✓ | ✓ | ✓ |
| The server routes live: B's report-then-close is the first live check of `deduction/verdict` and `deduction/close`; A's favour backfire the first of `deduction/favour` | ✓ (favour) | ✓ (report, close) | | |
| Phase 10b (E3 to E12, §10.4) | each packet's unit test and its re-run of the shipped scenarios that use the minigame; fixture follow-ups: C's `t_c_badge` re-key after E4, B's concern-form report route after E3 (optional: B keeps Nair's thread as its report route); the showcase scenarios (P10b-SC) | | | |
| S21 Finish under the engine's ending warning (step 0, `finishEnds`) | unit tests and P10-F3 only (§11.3); the fixtures have no optional task | | | |

Every engine item S16 to S25 is exercised by at least one fixture or, where marked, by unit tests.

## 10. Phases and work packets (Phase 10)

Each row: scope, the files it owns, what it consumes and provides, the inputs, the model, what it waits on,
and the proof. "After X" means X's code has landed with its unit tests passing (`IMPLEMENTATION_PLAN.md` §4
rule); bridge and playtest gates are checked later by the orchestrator, so no gate deadlocks. Every
implementation packet ends with `git diff --stat` limited to the files it owns. New tests are named
`test/js/social-<module>.test.mjs` or `test/js/validator-<area>.test.mjs` (so `npm run test:social`
picks them up, `package.json:14`), run with `bin/test-js <file>`, on fixtures, never live content.

**Inputs for every packet:** this plan, `docs/agents/DEDUCTION_BUILD_BRIEF.md`, and the files in its row.
**Ids:** spikes `P10-F1` to `F4` (F as in the SE build's spikes, so they do not read as `00` S-items); the
server packets `P10-S1` to `P10-S3`; fixture builds `P10-K-<x>`; bridge scripts `P10-T0-<x>`; playtests `P10-T-<x>`;
reviews `P10-R1`, `P10-R2`.

### 10.1 Waves

**Exit gate for each wave (every landing).** A wave is done, and its branch head goes to AC0, only when:
(1) unit tests for every new or changed module are green; (2) the focused test scenario for the wave
passes (the spike for wave 0, fixture B for the engine milestone, each fixture for its own wave); (3) a
live browser proof on Haiku 5.5 through the real path (a new game, a bridge job, `verify-run.rb` progress
pasted into the report, with a reload); (4) the delta-sync size check: the wave's state writes go as
per-key deltas and a test asserts that one verdict, mark or trigger sends one key of tens of bytes, never
the whole state; (5) the opt-in tests T0 to T10 that the wave owns (§11.7) are green; (6)
`tools/playtest/train-check.sh` is GREEN on the branch head.

**Landing.** Phase 10 runs on branch `build/deduction` in a worktree the orchestrator makes by hand in this
repo (§2), never in the shared tree and never committing on main. Each packet commits its own files on the
branch by explicit path before it runs tests or live checks. At each milestone (the end of wave 1, the
first engine milestone after wave 3, each fixture's T0, wave 5) the orchestrator sends the branch head hash
to AC0 for a train; the train check is the gate, and AC0 fast-forwards main only to the hash the check ran
on. Main is merged into the branch after every landing. `RBENV_VERSION=2.7.8 bin/rubocop` runs on touched
Ruby before a hash is sent. Mission rows for fixtures are made only after AC0 agrees (see wave 4).

**Before wave 0 (orchestrator).** Make the branch and
worktree, commit the planning docs on the branch (§2), assign the worktree one keyless port (§2) and record it in the build log. Write the standalone
`docs/agents/DEDUCTION_BUILD_BRIEF.md` (the kind of game, AGENTS.md as the process rule book, the branch,
port and AC0 rules of §2, and a pointer to the SE brief's engine sections only); create
`DEDUCTION_BUILD_LOG.md`; rewrite `deduction/RESUME.md` as the build's resume note; add a deduction pointer
at the **top** of `docs/agents/RESUME.md` and a one-line pointer in `SE_BUILD_LOG.md` "Resume"; create
`deduction/handovers/` for the packets' handover notes (§2). Ask AC0 which sessions have open work on any
§10.3 file (on 2026-11-26 the busiest are `apply-actions.js`, `chat-helpers.js`, `core/game.js`,
`npc-manager.js`, `scenario-schema.json`, `validate_scenario.rb`, `README_scenario_design.md`), record the
answer in the build log and settle conflicts with the owning session directly. Every question for
the user goes to AC0 for its decision form, never to the user directly. Every packet brief carries §2's
handover line, the commit rule, and (if it starts a server or seeds) the dev-database line.

**Wave 0: baseline and spikes.** No tracked file changes, with two exceptions: the spike scenario below,
and P10-B0's one-line port change in `tools/playtest/se/run-suite.sh`.
B0 and the spikes return their tables and findings in their reports, with file:line evidence; the
orchestrator writes them into `DEDUCTION_BUILD_LOG.md` (and B0's suite results, as a fresh dated block,
into `tools/playtest/se/SUITE_RESULTS.md`) before wave 1 starts.

**The spike scenario.** One **untracked** scenario, `scenarios/test_social_deduction_spike/`
(`mission.json` with `"collection": "testing"`, `"secgen_scenario": null`), made by P10-F1, used by F1 to
F4, **never committed**, and deleted by the orchestrator once the spikes are done: the folder is moved to
`tmp/delete/` (or removed with `tools/safe-rm.sh`). It has no Mission row: its games are made with
`tools/playtest/swap-scenario-game.rb`, so nothing needs destroying. A row is made only if AC0 agrees, and
then it is destroyed only by name with AC0's agreement, never by the global seed prune
(`BREAK_ESCAPE_PRUNE=1 bin/rails db:seed`), which destroys every mission whose folder is missing, with its
games, on the dev database shared with the user's server and other agents (`db/seeds.rb`, the prune step).
Never `db:create`, `schema:load`, `migrate`, `reset`, `drop` or `setup`. Its games are made as new games
through the swap tool, so the client receives the server's copy, with rooms' `npcs` stripped. It holds: a start room with a calm NPC holding a notes item and
a plain item in `itemsHeld`, whose ink gives each with `#give_item`; a phone NPC in the start room's `npcs`
with an `eventMappings` `unlockDoor` on a global; a second room behind a door, with an NPC and a hidden
hostile NPC (`behavior.initiallyHidden: true` and a `behavior.hostile` block); a third room two doors away
for the phone NPC's unlock, `locked: true` with a key lock whose key is nowhere in the spike (so only the
mapping or the NPC's ink can open it; the phone NPC carries `"unlockable": [<that room>]` and its ink a
choice with `#unlock_door:<that room>`, for F4's second path); a locked container in the start room holding a takeable notes item with an `id`;
and, for F3, a conclusion aim with `conclusionScreen: { "type": "bond_visualiser", "bondVisualiserOpts": {
"headerText": "CASE CLOSED" } }`, a `creditsOverlay.ticker` of neutral lines, and two credits music entries
on one ending global, one with `"condition": "globalVars.mission_failed"`, a non-victory `playlist`,
`headerText: "MISSION FAILED"` and a `credits` array of two or three neutral lines, one with the opposite
condition, a `playlist`, `headerText: "CASE CLOSED"` and its own `credits` lines (an entry takes over the
visualiser and passes `headerText` only when it has `credits` or `closingCard`,
`music/scenario-music-events.js:105-110`, `:145-157`; without them F3's credits-list check has nothing to
check); `disableClose` as F3 needs.

| Id | Scope | Inputs | Model | After | Proof |
|---|---|---|---|---|---|
| **P10-B0** Phase 10 baseline | Its **own fresh baseline** at the `HEAD` it starts from (record the hash): `tools/playtest/se/SUITE_RESULTS.md` was last updated 2026-10-22, about 100 engine commits ago, so it is not read as current. Record: `tools/playtest/train-check.sh` run at that base hash (the hash and its `summary.txt` go in the report; there is no quarantine list, every file is a gate: name each failing node file, whether it passes when run alone, and any "PASS (runner IPC retry n)"); **T0** (§4.10): the validator output (`--no-graph --skip-ink`, and again with `--strict-social`) for every `scenarios/*/scenario.json.erb`, the dialoguelint counts, and the node and Rails suite results, saved where the later corpus diffs read them (T7, T8); **T1** (§4.10): a grep over `scenarios/` (json, erb, ink) for every new action type, ink tag, global prefix, top-level key and `mode: deduction`, excluding the fixtures, which must come back empty, with `remove_item` appearing only in its existing form (`item`); `ONLY="1a 3 6 board-indicators p7-episode" PLAYTEST_PORT=<the worktree's port> tools/playtest/se/run-suite.sh` with each job's pass count (B0 keeps this subset, and the orchestrator appends the results as a fresh dated block); B0's one tracked edit is `tools/playtest/se/run-suite.sh:18`, `PORT=3001` becoming `PORT="${PLAYTEST_PORT:-3001}"`, that line only, committed on the branch with a one-line note to the SE bridge owner (the `fix/se-bridges-*` sessions); the `showEndScreen` path at this `HEAD` through `test_simple_success` (§11.7 item 13; the success screen now honours a host shell's `shellReturnUrl` / `shellReturnLabel`, so "unchanged" is measured against this baseline); B0 starts the suite in the background, writes its handover, and a fresh agent reads the results (§2); the list of scenarios with a `social` key (as a record only; the comparison method is §11.5's); a bridge open of every case-file board in `lab_social_engineering` (modes scope, plan, recon, and defender in `blue_team_room`), `test_social_slice`, `test_social_docs_proof` and `test_social_board_indicators`, each reaching its first screen, Close giving no `minigame_failed`. Boards behind locks are reached by unlocking their room at game creation, with the exact commands recorded so Q0 and Q repeat them: `new-game.rb lab_social_engineering --unlock blue_team_room` (the `soc_board`; the `recon_board` is in the start room) and `new-game.rb test_social_docs_proof --unlock soc`, then `moveToNear` and interact; and a plain load of `m09_digital_archaeology` and `m10_full_disclosure` (no case-file board there; new game, no new console error). Both missions are being edited by other agents: read only, never touch their files; record `HEAD` plus a hash of `git diff HEAD -- scenarios/<m>` and `git status --porcelain -- scenarios/<m>` for each, and Q0 and Q treat a changed hash as "not comparable: re-baseline that load" rather than a regression | `tools/playtest/se/SUITE_RESULTS.md` (history only, not a baseline), `run-suite.sh`, `tools/playtest/train-check.sh`, `docs/test-bridge.md` | Haiku 5.5 | — | The baseline table in the report, with T0's record and T1's grep result |
| **P10-F1** Hidden foe reveal | Make the spike scenario, with the foe carrying `behavior.initiallyHidden: true` and `behavior.hostile.startHostile: true`. Both paths of §5.7 in it: reveal the hidden foe while its room is loaded, and (in a new game, made with `tools/playtest/swap-scenario-game.rb`) before it loads, then walk in; reload before and after the room loads; KO it. This is the live proof that the engine's own reveal handling needs no deferral | `docs/test-bridge.md`, §5.7, `systems/npc-hostile.js`, `systems/npc-behavior.js` (`_startHostileOnReveal`), `systems/npc-manager.js` (`_npcVisibility`), `ui/npc-health-bars.js`, `filtered_scenario_for_bootstrap` in `app/models/break_escape/game.rb`, `scenarios/test_ko_countdown` (a model) | Sonnet | — | Report, for §5.7's two sequences run by hand from the console (no `reveal_hostiles` action exists yet; it will be `setNPCVisible(id, true)` for each id plus its `npc_became_hostile` event): loaded room, `setNPCVisible(id, true)`, then the event; unloaded room, `setNPCVisible(id, true)`, then walking in. On both, with a reload before and after the room loads: it appears, is hostile on its first appearance, chases, fights with its configured numbers, has a health bar and tint, is KO'able, and survives a reload. Since 2026-10-22 combat obeys a same-room / no-wall rule but reaches through open doorways, and interaction refuses across rooms (doors exempt; the bridge reports `otherRoom`): also show that the revealed foe chases through an open door, and that a KO in a neighbouring room drops its items in that room |
| **P10-F2** KO, gifts, removal | In the spike scenario, a fresh game (`new-game.rb`) for each check that changes what the NPC holds: KO the calm NPC holding items: order of `dropNPCItems`, `npc_ko`, `npc_ko:<id>`, and the time of each drop's server add, which now waits for the KO sync (`dropNPCItems(npcId, koSynced)`); the dropped items' `item_picked_up` payloads; a reload re-emits no `npc_ko`, and a reload's `redropPending` drop of a KO'd NPC's items emits `item_picked_up` only on pickup (so the reload path is `restoreHostility` plus `redropPending`, with no event, and the runtime's own `reconcileKOs()` sweep reads `isNPCKO`); a reloaded KO of the second-room NPC (room not loaded) reads `isNPCKO` true at `game_loaded` (`restoreHostility` during `create()`, §5.5). On a reload with items in the inventory and on a first load with start items: the time of each restore `item_picked_up` emit against the `game_loaded` emit (§5.2 as revised after this spike: every restore, a seeded first load included, emits before `game_loaded`; the engine's notepad add, and the client's start-items fallback when no saved inventory is sent, emit after it). The ink `#give_item` of the notes item and of the plain item: their `item_picked_up` payloads and `itemId`. `npc_attacked:<id>` on the first punch. The notes item taken from the locked container: the `item_picked_up:notes` payload and its `itemId` (fixture B's HR summary relies on it). And the existing `remove_item` action (`{ "type": "remove_item", "item": "<id>" }`, which calls `removeFromInventory` and `sendInventoryRemove` at once) on an item while a minigame is open: the inventory change and the remove POST both happen with the minigame still open (risk 10). And a re-read of `minigames/phone-chat/phone-chat-minigame.js` as it is at build time: when a phone line's tags run (per line since F16, `5585e191e`, or per batch) and that slow tags still chain after fast ones, so §5.3's timing note and §7.5 hold (a correction goes to the planner) | as F1, plus `systems/npc-game-bridge.js`, `systems/npc-lazy-loader.js:97-108`, `removeInventoryConsumable` in `systems/consumables.js`, `minigames/phone-chat/phone-chat-minigame.js` (read only) | Sonnet | P10-F1 (the scenario) | Event log with timestamps and payloads |
| **P10-F3** End-of-case ordering | Re-read `systems/ending-check.js` first (the ending warning is now a framed dialog and its "Keep going" may be the X, not a button, so each console step below is re-worded to what the dialog offers). `ca01_invoice_fraud` (success screen and its `concludeRequires` gate) and the spike scenario (credits; its conclusion aim, ticker and two music entries are seeded data, so a reload replays them), from the console: an overlay opened while a person chat is open waits; `skipTask` then `completeTask` awaited one at a time on a conclusion aim, and the task's status after a refused gate (expected: an unmet `concludeRequires` leaves the task `completed`, the server returns `success: true` with a `warning`, the client shows "Not Yet…"; only a failed save or a type-check refusal puts it back to `active`; §5.5 step 3's gate check relies on this); a music-event credits roll set after the tasks (`concludeMission` in `music/scenario-music-events.js`, which hands over to `concludeWithRetry` in `music/conclude-mission.js`), and the same loss credits with the `/conclude` request aborted (an offline conclude still rolls the credits, marked "not recorded yet", and retries in the background); two music entries on one trigger with `mission_failed` conditions; the spike's `bond_visualiser` conclusion screen with `bondVisualiserOpts.headerText`, first with the default theme and then with `creditsTheme: "cyber"` (two seeded runs), each followed by a reload; on each, and on the offline conclude, the text "MISSION COMPLETE" must appear nowhere (header `.bv-title-block h1`, ticker `.bv-ticker-inner`, credits list) at the conclusion screen, after the loss credits start, and after the reload; `syncConfirmed()` before `completeTask` and a `concludeRequires.globals` gate. **The engine's ending warning**: add one optional task to the spike's conclusion aim's mission (seeded data) and, with it open, run from the console: (i) `endingCheck.confirm` answered "Keep going", then "End the mission now", and the following `completeTask` on the conclusion task and the credits entry asking nothing more; (ii) `completeTask` on the conclusion task with no prior confirm, answered "Keep going": the task stays `active`, `endingCheck.hasHeld()` is true, `__ending_held` is written, and the panel's End the mission button later completes the task and emits `objective_task_completed:<taskId>`; (iii) a reload while held: `restoreHeld` runs on `game_loaded` before a listener registered later in start-up (the runtime's position, §5.5), and the hold comes back | `systems/objectives-manager.js`, `systems/ending-check.js`, `music/scenario-music-events.js`, `music/bond-visualiser.js`, `music/credits-theme.js`, `ui/success-screen.js`, `main.js` (the `game_loaded` reload handlers), `def skip_task!`, `def complete_task!`, `def conclude_mission!` and `unmet_conclude_requirements` in `app/models/break_escape/game.rb` | `opus55` | P10-F1 (the scenario) | An ordering note that confirms or corrects §5.4 and §5.5 "Endings"; any correction is folded into this plan (planner resumed) before P10-U1 starts |
| **P10-F4** Door unlock from a phone mapping | In the spike scenario: the phone NPC's `unlockDoor` mapping on a global set from the console with `writeGlobal`, for the third room, not yet loaded and locked with no key in the spike; reload. Then (in a new game) an ink `#unlock_door:<room>` from the same phone NPC, which carries `"unlockable": [<room>]`, for a room that has not loaded; reload | the `unlockDoor` handling in `_handleEventMapping` (`systems/npc-manager.js`), `npc_mapping_unlocks_door?` and `validate_npc_unlock` (the `unlockable` and met-NPC checks) in `app/models/break_escape/game.rb` | Sonnet | P10-F1 (the scenario) | For each path, the door is asserted locked before the global is set or the tag runs; then it opens and stays open after a reload |

**Wave 1: isolated modules, in parallel.**

| Id | Scope | Owns | Consumes / provides | Model | After | Proof |
|---|---|---|---|---|---|---|
| **P10-A** Evaluator | §5.1: the pure module and its tests, `profileSatisfiable` and `decidedBy` included; the conformance file, seeded from `deduction/sim/` (§11.1), with at least 40 cases: every rule kind, each of T/F/U, count elimination, the pigeonhole step for `has` and for `markedAtLeast`, marked supply, `any` over `all` with `not`, the §4.3 worked lines, the four `decidedBy` cases and the six `satisfiable` cases of §11.1 (one per DL4 clause, plus A's Courier), A's `byCount` scoping cases (H+C+A, H+C+F), and every room-by-room set of §9 (opening rooms and each further room, A's eight states and C's six included: O, O+bag, O+bag+office, O+bag+office+garage, O+office (the DL8 single-room set and the after-a-wrong-call set without the bag: Novak guilty, Baptiste clear, Ahmed open) and O+garage (Novak guilty, Ahmed and Baptiste open, after L-84's gossip move)) for all four fixtures, plus the statuses of fixture B's DL6, DL7 and DL8 bad-case mutations (§8); and §11.1's two whole-fixture checks, over an atoms file it ports from `deduction/sim/fixtures.js` (tests use copied fixtures, never planning files): `test/js/fixtures/social_deduction/atoms.js`, one export per fixture with its atoms (every field the sim's atoms carry: `id`, `room`, `facts`, `witness`, `charged`, `noWary` (the alarm topic, which wariness does not block, `sim/run.js:48-49`; without it B's alarm-last-while-wary order never sets `b_heard_alarm` and check (2) fails on B), `kindWord`, `progress`, `forbid`, `fadable`, `v` (DL6's validator view: `closedBy`, `costGated`, `ko`), `place`, `inClosedContainer` (C's kit bag, which `sim/run.js`'s container check reads), and `req` as a predicate over the atom set and the verdict mode), witness budgets and verdict modes, the sim's short suspect ids mapped to the plan's `ded_<x>_<name>` and its fact ids to the plan's (B's from §4.9; A, C and D as `<f>_<suspect>_<slot>`, with `_1`, `_2` where a slot holds several, e.g. `a_marsh_carry_1`: the sim's `mkCells` still makes clue-named ids such as `a_marsh_sigil_ring`, so the port renames every cell id when it copies the sim into `test/js/fixtures/social_deduction/`; each K packet then keeps its own fixture's ids in step with what it builds) | `systems/social-deduction.js`, `test/js/social-deduction-eval.test.mjs`, `test/js/fixtures/social_deduction/conformance.json`, `test/js/fixtures/social_deduction/atoms.js` | Provides §5.1's exports; inputs also `deduction/sim/` (`eval.js`, `fixtures.js`, `run.js`, `strategies.js`, `extra.js`, `mutations.js`) | `opus55` | — | `bin/test-js` on its test: §11.1 green |
| **P10-D** Triggers | §5.2, armed on `game_loaded`, idempotent; one `trig_fired:<triggerId>` boolean per fired trigger, written through `writeGlobal` as a per-key delta; conditions run through the strict `evaluateActionCondition`; the load-pickup ignore map holds one `notepad` entry (with a game id; the engine adds the notepad after `game_loaded` on every load) plus start-item entries built from `startItemsInInventory` only when `playerInventory` is not an array (restored items, start items on a seeded first load included, emit before `game_loaded` and need none; a reload whose saved inventory holds an id-less item, then a second pickup of that type, still fires the trigger for the second); **T2** (its triggers half: a scenario with no `triggers` key, and a saved game lacking every new global, installs nothing) and **T3** (its triggers module imports with no side effect) | `systems/scenario-triggers.js`, `test/js/social-scenario-triggers.test.mjs` | Consumes `utils/global-condition.js` (`evaluateActionCondition`), `writeGlobal` (`deferEmit`); `applyActions` injected (the caller passes `window.applyActions`, so the module has no `apply-actions.js` import). Provides `installScenarioTriggers`, `matchesWhere` and `firedKey(id)` (`trig_fired:<id>`) | Sonnet | — | §11.3 triggers list; T2 (triggers half) |
| **P10-E** Actions | §5.4: the seven new cases `verdict` (with `value` and the kind defaults, `trust` for clear), `verdict_close`, `grant_facts` (one batch toast), `deduction_tamper` (with `emptyText`), `fail_mission`, `reveal_hostiles` (`setNPCVisible(id, true)` for each id plus one `npc_became_hostile` event each, then one `window.stateSync?.requestSoon?.()` so the reveal is saved at once; no `room` key, no runtime call) and `lose_ally` (`walkNPCOut` when the NPC is registered and the manager has it, else `setNPCVisible(npc, false)`; no `removeNpcFromScene`), each with its row in `scripts/action_key_table.json` in the same commit as its `case` label (`test/js/action-key-table.test.mjs` enforces it; `at` and `cost` keep their names and are legal only inside `social.deduction` action lists, which the deduction lints key-check themselves). Two small changes to existing cases: the `grant_fact` case passes `{ source, objectId }` (the caller's options) to `grantFact`, not `{ source }` alone, so a cell claim knows its route (§5.5 "Where a claim's route comes from"); and `unlock_door` opens the door sprites, and `unlock_object` skips its persist POST as a new branch for source `deduction_server` (today it always posts; `flag_reward` keeps its POST), §5.14. The new `grant_facts` case merges an optional `entries` map before it grants. The route form (§4.1 "Room and NPC data in a case"): `grant_fact` with a numeric `route` and no `fact`, and `grant_facts` with a numeric `route`, call `window.deductionRuntime.claimRoute(options, route)` with the caller's options passed through unread (the options-to-claim mapping is P10-U1's one table, §5.5, never copied here), and with no runtime installed log once and do nothing; `grant_facts` still grants its non-cell ids. The existing `grant_fact` row of `scripts/action_key_table.json` gains the optional `route` key, and `grant_facts`' new row lists it. Nested lists (`confirm_action`'s `onConfirm`, and the gated `remove_item`'s rest) run with the caller's options object passed through whole (`applyActions(onConfirm, options)`), so a route grant inside them keeps `npcId` and every other key; P10-E owns those two lines (`apply-actions.js` near :416 and :634). Nothing else is added: no `remove_item` case (the existing one, `{ "type": "remove_item", "item": "<id>" }`, is used as it is and stays unchanged), and no other change to `confirm_action` (its `confirmLabel` and `cancelLabel` are already passed to `gameConfirm`) | `systems/apply-actions.js` (its own cases only), `scripts/action_key_table.json` (the seven rows), `test/js/social-apply-actions-deduction.test.mjs` | Consumes `window.deductionRuntime` (stubbed), `writeGlobal`, `npcBehaviorManager`, `npcHostileSystem`, `NPCGameBridge`. No new import in `apply-actions.js`. The test's scenario is bootstrap-shaped (no room `npcs`) | `opus55` | P10-F1, P10-F2 (their findings in the build log) | §11.3 actions list; `action-key-table.test.mjs` green; **T4** (its `remove_item` half: the existing `remove_item` tests and the seven shipped scenarios' shapes unchanged); T1 re-run; every `test/js` file that names `systems/apply-actions.js` (`grep -rlF 'systems/apply-actions.js' test/js` at build time, listed in the report) still passes; named ones, as examples: `flag-station-resubmit`, `flag-reward-door-sprites`, `engine-fixes-pass4c`, `npc-ko-immune-and-door-event`, `social-global-writer`, `social-intel`, `social-ready-toast`, `examine-minigame` |
| **P10-CB** Timeline fact form | §4.1 "Room and NPC data in a case": `compileTimelineDefinition` accepts `{ id, fact }` with no `text`: `watch` `["se_intel_<fact>"]`, `when` that global true, and `text` a function reading `window.gameScenario.social.intelFacts[fact]` (`timeline`, else `text`; an empty string while the entry is absent), which the board already draws (`command-board-timeline.js:286`); a text-form entry is compiled exactly as today | `minigames/command-board/command-board-timeline.js` (`compileTimelineDefinition` only), `test/js/command-board-timeline-fact.test.mjs` | the intel fact entry's `timeline` key (§4.2); no import added | Sonnet | none | Unit test: a fact-form entry shows nothing before the fact's entry and global exist and the entry's `timeline` text once they do; a text-form entry and the built-ins deep-equal before and after; the command-board tests already in `test/js` (`grep -rl command-board test/js` at build time) green; sis01's re-run of its command-board bridge step unchanged |
| **P10-G** Ink tags | §5.3: the four tag cases (`#verdict:trust[:<s>]` records `clear`), lazy `import()` only | `minigames/helpers/chat-helpers.js` (its own cases only), `test/js/social-tag-processor-deduction.test.mjs` (copies `apply-actions.js`, `social-intel.js`, `global-writer.js` and their imports, and rewrites the `import()` path as well as the static ones) | Consumes `applyActions` (lazily), `window.deductionRuntime` (stubbed); `minigames/person-chat/person-chat-pending-reply.js`, `minigames/person-chat/person-chat-minigame.js` (`_flushPendingReply`, the `_stateTagsApplied` handling in `displayAccumulatedDialogue`) and `test/js/person-chat-pending-reply.test.mjs` (its method-lifting harness, the model for the flush cases), all read only | Sonnet | — | §11.2, including the pending-reply flush cases; unchanged and green: every `test/js` file that names `chat-helpers.js` (`grep -rlF 'chat-helpers.js' test/js` at build time, listed in the report); named ones, as examples: `social-tag-processor`, `global-sync-declared`, `portrait-variants`, `engine-fixes-round3`, `ending-check` and `minigame-launch-ink` |
| **P10-H1** Board model | §6.2, §6.3: the pure model (with `why`, `notRuledOut`, the five no-blame cases, the retry model, `nudgeHow`, `debrief.notes` on their own cards, the `vouched for` kind word and the clear early line, the action-noun templates of §6.3 (truth line, mark confirmations)) and the fixed strings in `systems/deduction-strings.js` (the Text column and the `strings` overrides, §6.3) | `minigames/intel-board/deduction-model.js`, `systems/deduction-strings.js`, `test/js/social-deduction-board-model.test.mjs`, `test/js/fixtures/social/deduction-board.json` | Consumes P10-A, `utils/global-condition.js` (read only; debrief note conditions use the strict `evaluateActionCondition`). Provides `deductionStrings(overrides)` to P10-U1 and P10-U2 | Sonnet | P10-A | §11.4 model list |
| **P10-OT** Offline credits title (**held until AP-3 is approved**; wave 1 does not wait for it) | §5.4 "The credits when the conclude request is not recorded": in `music/conclude-mission.js`, `OFFLINE_TITLE` becomes "RESULT NOT YET RECORDED" (no "MISSION COMPLETE", no "COMPLETE" at all), the one constant both branches of `offlineEndingOptions` use. **Two titles, as built (owner's later choice, 17349586d, and the 3 Dec minors):** a conclude that gets no answer, or only a stale CSRF token or session (422 `invalid_authenticity_token`, 401, 419, refreshed and retried once), shows "RESULT NOT YET RECORDED" and retries in the background; a 4xx that is a real refusal (for example the 403 Not authorized) shows `REFUSED_TITLE` "MISSION ENDED" with `REFUSED_NOTE`, stops the retry, and routes through `refusedEndingOptions` in `music/scenario-music-events.js`. Neither says "COMPLETE". Update the one existing assertion that pins the old text by value if any does (`test/js/vm-weave-engine.test.mjs:396-414` compares against the constant, so it should pass unchanged) | `music/conclude-mission.js` (`OFFLINE_TITLE` only), `test/js/conclude-offline-title.test.mjs` | Consumes nothing new; provides the neutral offline title DL9(h) relies on | Sonnet | — | The new test: `offlineEndingOptions` on credits with a "MISSION COMPLETE" title line, with no title line, and with a loss entry's options (`headerText: "MISSION FAILED"`, loss lines) gives credits, header and status none of which match `/MISSION COMPLETE/i`, on credits with a "MISSION COMPLETE" line, the line that replaced it is `OFFLINE_TITLE` with that line's own style (a bare string for a string line) and the note follows it; with no such line, the first credits line is `{ text: OFFLINE_TITLE, style: 'title' }` and the note follows it; unchanged and green: every `test/js` file that names `conclude-mission.js` (`grep -rlF 'conclude-mission.js' test/js` at build time, listed in the report); named ones, as examples: `vm-weave-engine`, `credits-score-line`, `ending-credits-audio`, `gate-engine-minors`, `phone-ring-suspend` |

**Wave 2: after wave 1's code.**

| Id | Scope | Owns | Consumes / provides | Model | After | Proof |
|---|---|---|---|---|---|---|
| **P10-B** Ruby port | §5.8: the port at `lib/break_escape/deduction_eval.rb` (plain Ruby, no ActiveSupport), with `profile_satisfiable?(profile, deduction, intel_facts)` (DL4, the same three inputs as §5.1's export), `decided_by` computed as §5.1's `decidedBy`, and the server's functions `truth`, `grade`, `grade_verdict`, `settling_facts`, `deciders`, `held_deciders`, `by_count`; `lib/break_escape/action_condition.rb` and its conformance file shared with `utils/global-condition.js`; `lib/break_escape/deduction_routes.rb`, *room of a route* (§8, with its `forensic_data_platform` `reviewedVar`/`confirmedVar` case and the KO-drop "none"), which the validator and the server's claim check both call, and `cell_grants(scenario, via, id)`, the numbered list of a source's cell grants (§4.1, document order with nested `onConfirm` lists in place) that the rewrite, the route claim and DL30 share; the validator's `scripts/validate_social/deduction.rb` `require_relative`s the port | `lib/break_escape/deduction_eval.rb`, `lib/break_escape/action_condition.rb`, `lib/break_escape/deduction_routes.rb`, `test/lib/break_escape/deduction_route_rooms_test.rb` (one case per *room of a route* rule, fixture B's and A's routes among them, and `cell_grants` numbering: two grants under different conditions in one `triggerOnInteract`, one inside a `confirm_action`'s `onConfirm`, a `grant_facts` mixing cell and non-cell ids), `test/js/validator-social-deduction-eval.test.mjs`, `test/lib/break_escape/deduction_eval_test.rb`, `test/lib/break_escape/action_condition_test.rb`, `test/js/fixtures/action_condition/conformance.json` and its node test | Consumes the conformance file (its optional `satisfiable`, `decidedBy` and skeleton cases included). The port also emits `matchedClause.forced` (`[{ slot, n }]`, §5.1), which the sim lacks, so only the eval test checks it. Provides the port to P10-C2a, P10-C2b and P10-S1 to S3 | `opus55` | P10-A | Every conformance case passes in node-spawned Ruby and in the Rails minitest (no node); the condition conformance file passes in both evaluators; `RBENV_VERSION=2.7.8 bin/rubocop` on the three `lib/` files reports no offence |
| **P10-S1** Public view and cells | §4.1 "What the browser receives" and §5.14: the public-view step in `filtered_scenario_for_bootstrap` (nil-safe), the skeleton, cells withheld until earned, the `earned` union into `earned_fact_ids` (outside `EARNED_FACTS_CAP`), `deduction/fact` with its light checks (declared route, route open, NPC met or room reached through P10-B's `DeductionRoutes.room_of`) and its repeat answer, the fade filter on the award paths (§5.14 "Earning a cell"), the `deduction/fact` action on `with_game_lock`, the bootstrap step's filter of `deductionEffects` against the stored `ded_ran:*` globals, the bootstrap keys `deductionCase`, `deductionEffects`, `deductionReveal`; the route stub with §5.14's answer shapes for P10-U1 and P10-U2 (part of its handover); `withhold_case_ties!` (§4.1 "Room and NPC data in a case": `revealsFacts` cell ids, the numbered route-form rewrite of every cell grant in what ships, hooks on `se_intel_<cell>`, text-form timeline entries and status-row states on a cell) called at the end of `filtered_room_data`, inside `filter_container_contents` (so every container answer: `GET /container`'s three branches, the `POST /unlock` object answer and the sign-in desktop) and in the public-view step over the payload only (the `playerInventory` echo is withheld inside `Game#client_inventory` and `Game#item_for_answer`, and the flag-reward `give_item` answer's item in a case), never inside `filter_requires_and_contents_recursive`; the route claim (`deduction/fact { via, id, n }` with no `fact`, earning only grant `n`'s cells through P10-B's `cell_grants`); the earn points, all through `earn_cells!` with its fade check (`stamp_earned_facts!`, which the item stamp and the flag rewards call; `reveal_feed_post!`; the claim); the add action's already-held branch reading the stored copy's ids in a case. No `onEarn` and no server writes on the add or feed answers: those are P10-S2's, which builds the split and the memo they need | `app/models/break_escape/deduction_case.rb` (view and fact parts, `earn_cells!` without `onEarn`), `app/models/break_escape/earned_facts.rb` (the union, the case-only drop of cell ids from the feed's contribution, and `stamp_earned_facts!` handing cell ids to `earn_cells!` instead of `earnedFacts`), `app/models/break_escape/social_feed.rb` (the one `earn_cells!` call in `reveal_feed_post!`, and the case-only omission of a refused cell's `fact` entry inside `feed_answer`, so the live answer, the bootstrap's `feedPosts` and the phone answer agree), `app/models/break_escape/game.rb` (the bootstrap step and the calls at the end of `filtered_room_data`, inside `client_inventory` and inside `item_for_answer` only), `config/routes.rb` (the `deduction/fact` route), `games_controller.rb` (its action, the bootstrap keys, the flag-reward item's withholding in `process_item_reward`, the call inside `filter_container_contents`, and the add action's already-held branch), `test/models/break_escape/deduction_bootstrap_test.rb`, `test/controllers/break_escape/deduction_fact_test.rb`, `test/js/fixtures/social_deduction/route-stub.mjs`, `test/controllers/break_escape/deduction_room_data_test.rb` (T10's room scan, server half) | Consumes P10-B and the existing withholding code. Provides the public view and the stub | `opus55` | P10-B (may start beside it once the port's signatures are fixed) | **T5**: before its first edit, at its base hash, S1 saves the bootstrap JSON and a new game's `player_state` for `test_simple_success`, m01 and sis01 as golden fixtures under `test/fixtures/deduction_t5/`, with the volatile fields (game id, timestamps, any random seed) named and masked, in the golden-compare pattern of `test/lib/ops_golden_compare_test.rb`; after, both byte-identical to the goldens, and a game row stored before the change gains no key on its first `show`, and `deduction/fact` 404 for them; **T10**, server half: a small case built in the test has no `solution`, no action list, no `reward`, `onBackfire`, `debrief.notes` or `twistNote`, the exact skeleton, no unearned cell and every earned one; each claim check refuses and accepts as §5.14 says (a route claim earns only grant `n`'s cells); every earn point adds a cell to `earned` and skips a faded one; the existing `filtered_scenario_test.rb` and the payload and withholding tests unchanged and green; rubocop clean |
| **P10-S2** Verdicts, close, retry, favour | §5.14: the case record, `deduction/verdict` with every refusal rule, `deduction/close`, `deduction/retry`, `deduction/favour` (reward, then backfire when guilty), the action split for verdict-time and favour lists, the reveal and `finishEnds`, the server-written globals (the `serverDeductionGlobals` memo, derived and stored only when `social.deduction` is a Hash, its unions into `server_owned_global_name?` and `merge_global_variables!`, `mission_failed` sticky through its own branch and `missionFailed` in the record), `skip_task!`'s `trusted:` keyword, the deduction branch of `completed_only_task_ids_in`, server-run `unlock_door`/`unlock_object` and cell grants, the repeat answers of §5.14 "Repeats", and its four routes on `with_game_lock`; `onEarn` (§5.14 "Earning a cell"): run inside S1's `earn_cells!`, so every earn path gets it at once, with token `g:<cell>`, through the split, its targets in the memo, and skipped when the cell's suspect is knocked out; and `add_server_writes_to_answer!` on the inventory add answer, the `feed_post` answer, the `submit_flag` answer and the `/unlock` object answer, in a case only | `deduction_case.rb` (case parts, and `onEarn` inside `earn_cells!`), `game.rb` (the places §5.14 "Files" names: the memo seed and its two unions, the sticky `mission_failed` branch, `skip_task!`'s keyword, the completed-only derivation), `config/routes.rb` and `games_controller.rb` (these four routes and their `with_game_lock` entries, and the case-only server-writes call on the add answer, `:1514-1516`, on the `feed_post` answer, `:1900`, on the `submit_flag` answer, `:2586`, and on the `/unlock` object answer, `:1418`), `test/models/break_escape/deduction_case_test.rb`, `test/controllers/break_escape/deduction_routes_test.rb` | Consumes P10-S1 | `opus55` | P10-S1 | Every refusal rule; both `when`s and both `reveal`s; disclosure timing (no outcome-based global before disclosure under `reveal: "end"`, only `at: "verdict"` effects); retry due, used and declined; favour reward and backfire; a browser sync that writes a server-written global is ignored; `mission_failed` sticky; the repeat answer shapes of §5.14 "Repeats" (a verdict repeat replays `recorded: true` with its globals and unmarked effects, a different value is refused with `case`); a route and a `sync_state` interleaved keep both writes (`with_game_lock`); a browser POST and a `/skip_task` of the solved task and of a deduction `complete_task` target are refused; a favour reward's `unlock_door` lets the room GET through; a stakes `grant_fact` of a cell earns it and carries its entry; `onEarn` runs once on each earn path (a claim, a `revealsFacts` pickup, a flag reward, a feed post, a favour, a server list), only when its condition holds, never for a knocked-out suspect, and its global survives a browser sync; a case's add and `feed_post` answers carry `serverGlobals` and a non-case one is unchanged (the four answers' non-case bodies are recorded at the packet's starting commit, before its first edit: the add and `feed_post` ones as they stand, the `submit_flag` one with a stubbed `on_flag_submit` and no VM set, the `/unlock` one through a flag lock whose `submit_flag` returns the permanent failure branch, `games_controller.rb:1392-1395`); a flag reward's `onEarn` global arrives in `serverGlobals` on the `submit_flag` answer and on a flag lock's `/unlock` answer, and a non-case scenario's `submit_flag` and `/unlock` answers are unchanged (same keys and values as recorded at the packet's starting commit); the four routes 404 without a case; rubocop clean |
| **P10-S3** Finish and the action split | §5.14 "Running the consequences" and "Finish": collection by token, the server-run actions, the tasks one at a time with the conclusion aim last and `onClose`'s gate `set_global`s just before it, `onClose` last, the two effect groups, `record_server_mission_concluded`, the unsettled path | `deduction_case.rb` (runner and Finish), `config/routes.rb` and `games_controller.rb` (the finish route and its `with_game_lock` entry), `test/models/break_escape/deduction_finish_test.rb` | Consumes P10-S2 | `opus55` | P10-S2 | Task order with the conclusion aim last; `serverMissionConcluded` on a success-screen ending; the credits global in `serverGlobals` on a credits ending; the unsettled path and a second Finish that skips every recorded token; a lost case: Finish settles and the solved task is `skipped` (`skip_task!(trusted: true)`); conclusion gate unmet, Finish answers `settled: false`, then with the gate met a second Finish concludes and answers `serverMissionConcluded`; idempotent replay of a lost answer; rubocop clean |
| **P10-U1** Runtime core | Seams from the wave 1 review: own §5.2's gate pin test (lift the gate expression from `core/game.js`; P10-D's test does not have it); `grantFact` (`social-intel.js:195`) must take `objectId` (P10-E already passes it, with `npcId`); install triggers before the `game_loaded` emit. §5.5: the route client (a `clientTs` from `nextClientTs()` at dispatch and `applyServerWrites(answer, clientTs)` on every 2xx answer before it resolves) and the case view, the one ordered request queue (a close sent only once no `ded_pv`, `ded_pf` or `ded_pr` is left), the repeat and refusal handling of a queued verdict, `grantFact`'s claim options table (§5.5 "Where a claim's route comes from"), verdicts (local refusals, the request, the 5 s limit for ink), `reconcileKOs()` (§5.5 "Knockouts": the `isNPCKO` sweep that records a `ko` verdict for each KO'd suspect with none) and its calls before `close()` and `submitFinal()` and at the start of `getState()`, `claimCell` and `grantFact`'s pending branch in `systems/social-intel.js`, close and the reveal merge, Finish (step 0, one `syncConfirmed`, the request, the two effect groups, movement and the inventory guard), the opt-in retry (`retryCall`, `declineRetry` with its `{ show: false }` form), effects and `ded_ran:<token>` (an effect holding a `deduction_tamper` waits for `syncConfirmed()`, then writes its mark, then fades; the mark's own `stateSync.sync()` goes out before the fade's writes, so the server never gets the fade without the mark; a set of tokens in progress makes overlapping runs of one token run it once), the offline queue (`ded_pv`, `ded_pf` written before its request, `ded_pr` for a route claim, `ded_pc`; a close held while any of the first three is left) and the effects replay on `game_loaded`, persistence (one small `ded_*` global per thing, each written through `writeGlobal` as a per-key delta, §4.5), the install that returns `null` before any listener, `window` write, DOM node, global write or `import()` when `social.deduction` is absent (§4.10), idempotent install, and the board-facing methods `setMark`, `submitFinal`, `grantFact`, `markSeen`, `getState` and `openDebrief` (with its `showView` hook, its waits for no minigame and a closed visualiser, and the concluded-mission branch of §5.5: the `BondVisualiser.isMissionOver()` poll, a due retry declined with `declineRetry({ show: false })`, then Finish with step 0 skipped and a silent 30 s / `online` retry until settled, its guard flag shared with the board's Finish); the verdict acceptance rule (`trust` and the value-kind pairs, §5.5 "Verdicts") and the "Verdict recorded" toast; the `ded_seen:<fact>` and `ded_saved:<fact>` booleans; the "Announcements" live nodes and `announce()` (§5.5); the `blockingInventory` flag Finish holds until step 4 ends, and its one check in `systems/forced-minigame-guard.js`; every string from `deductionStrings(deduction.strings)`; `claimRoute(options, n)` (maps the options through the claim table, writes `ded_pr`, posts `{ via, id, n }`; no row, log and no post); the `inventory.js` hunk (`grantRevealedFacts` also grants the ids of the add answer's `facts` map, and a case's add answer goes to `stateSync.applyServerWrites`); the `api-client.js` hunk (`feedPost` hands an answer carrying server writes to `stateSync.applyServerWrites`, as `/unlock` does, with a `clientTs` taken at dispatch only while the runtime is installed); the `flag-station-minigame.js` hunk (the station's `submit_flag` answer carrying server writes goes to `stateSync.applyServerWrites` with a `clientTs` taken at dispatch, after `processRewardEvents` has applied the reward's fact grants, again only while the runtime is installed) | `systems/deduction-runtime.js` (core), `systems/social-intel.js` (`grantFact`'s cell branch only), `systems/inventory.js` (the `grantRevealedFacts` hunk: the add answer's `result`, a `const` inside the server branch's `try` today, `inventory.js:887-901`, moves up to the add function's scope so its `facts` map reaches `grantRevealedFacts`, and each of its call sites passes it: keys :968, notes and the reward-note branch :989, the general path :1143; plus the add answer's one `applyServerWrites` call; nothing else), `api-client.js` (the `feedPost` answer's server-writes call only, beside the `/unlock` one at :129-131), `minigames/flag-station/flag-station-minigame.js` (the `submit_flag` answer's server-writes call only, after the `fetch` at :844), `minigames/mail-client/mail-client-minigame.js` (the one-line `source: window.deductionRuntime ? 'mail' : (highlight.id || 'highlight')` change at :1233 only), `systems/forced-minigame-guard.js` (the `blockingInventory` check only), `test/js/social-deduction-runtime.test.mjs`, `test/js/fixtures/social_deduction/runtime-*.json` (the B, A and D data its tests use, stakes lists included; U2 reads them), `test/js/fixtures/social_deduction/inventory-noncase-calls.json` (the spy recording of a non-case scenario's inventory calls, saved at the packet's base hash before its first edit) | Consumes P10-A, P10-H1 (`systems/deduction-strings.js`), `grantFact`, `applyActions` (P10-E, lazily), `writeGlobal`, `stateSync.syncConfirmed`, `api-client.js`, P10-S1's route stub (live proof waits for P10-S3). Provides `window.deductionRuntime` | `opus55` | P10-A, P10-E, P10-H1, P10-F3's note, P10-S1's stub | §11.3 runtime list, core half; **T2** (the runtime half), **T3**, **T9** and **T10**'s spy (§4.10); **T4** (`inventoryBlockedByForcedMinigame` unchanged with no runtime); the delta-sync size check on a verdict and a mark; unchanged and green: every `test/js` file that names `forced-minigame-guard.js` (`grep -rlF 'forced-minigame-guard.js' test/js` at build time, listed in the report), every `test/js` file that names `flag-station-minigame.js` (`grep -rlF 'flag-station-minigame.js' test/js`: 10 or more today, several reading the source as text, among them `engine-fixes-pass4b`, `escaping-shared-helpers`, `flag-station-grant-fact`, `flag-station-resubmit`, `f18-toast-flag-rfid`) and every one that names `api-client.js` (`grep -rlF 'api-client.js' test/js`: 43 today), each list in the report; named ones, as examples: `forced-minigame-guard`, `engine-fixes-pass4`, `examine-minigame` |
| **P10-U2** Runtime events | §5.5 and §5.7: KO (the `npc_ko` verdict, the first-punch warning, and the `game_loaded` and `room_entered` listeners that call P10-U1's `reconcileKOs()`), tamper (the cell-naming default toast, `emptyText`, `saved`, both fade globals in one delta and the install repair of a disagreement), favours (async; the `deduction/favour` request, the merged facts, then the effects; the runtime waits for any open minigame to close, then runs the unchanged `remove_item` action with its `item` key, which removes at once, and removes the item again when the restore's `item_picked_up` for it arrives; and the batch toast), the nudge (its how line, the marked-suspect line, `deduction_decidable_<s>`, held while a chat is open as `ded_nudged:<suspect>` set to `"pending"` and `true` once shown). There are no pending foes: a revealed foe turns hostile through the engine's own reveal handling (§5.7). Its tests use the stub shape of §5.5 "Runtime and board" | `systems/deduction-runtime.js` (its own section), `test/js/social-deduction-runtime-events.test.mjs` | Consumes P10-U1, P10-S1's route stub | `opus55` | P10-U1 | §11.3 runtime list, events half; `social-deduction-runtime` still green |
| **P10-H2** Board views | §6.1, §6.4–§6.8: views, the retry panel, the debrief (authored notes under the outcome words), CSS, the dispatch block with lazy `import()`, and the board's `showView(view)` hook; the nudge's how line, the progress lines, "New" tags and `markSeen()` on close, the counts `<details>`, the profile `parts`, the footer's `closeRoute`; the keyboard model (stable `data-suspect` / `data-control`, focus restore, radio groups, the modal confirm) and the one live region; the §6.8 test state. The board's look: pixel fonts only (GNF, no Source Sans), the board's existing pixel icons for marks (no ✦ or ✗ glyphs), the shared pixel × from `buildCloseControl()` and no text Close or Cancel button, confirms through `pushLayer` and the shared confirm look (`gameConfirm`), suspect cards showing the NPC headshot through `utils/npc-headshot.js` (a static import in `deduction-view.js`, which is loaded by `import()`, so that file joins the copy list of `social-deduction-board.test.mjs`), authored text through `displayDashes`; the dispatch edit keeps the `ib-slot-stuck` details element; **T6** (the deduction stylesheet is not linked by the layout, or every selector starts with the deduction root class) | `minigames/intel-board/deduction-view.js`, `minigames/intel-board/intel-board-minigame.js` (dispatch block only), `public/break_escape/css/intel-board-deduction.css`, `test/js/social-deduction-board.test.mjs` | Consumes P10-H1; the runtime through `params.runtime`, stubbed with the shape of §5.5 "Runtime and board" (`setMark`, `submitFinal`, `retryCall`, `declineRetry`, `getState`, `finishDebrief`, `markSeen`) | `opus55` | P10-H1 | §11.4 view list; T6 green; unchanged and green: every `test/js` file that names `intel-board-minigame.js` (`grep -rlF 'intel-board-minigame.js' test/js` at build time, listed in the report); named ones, as examples: `social-intel-board`, `-defender`, `-engagement`, `-indicators`, `social-influence-bar`, `minigame-se-close`, `minigame-text-crisp-css`, `social-lab-board-gap` |
| **P10-C1** Schema and triggers lints | §5.10, DL16, DL19, DL25 (S25) and DL26, both in `triggers.rb`, with their cases in `validator-social-triggers.test.mjs`, the `shredder` entry in `minigame-data-schemas.json` (S25, with its `validator-social-schema` case), and `check_mission_ending_check` in `validate_scenario.rb` counting `social.deduction` as a warning route (with a case for a deduction scenario with an optional task and no `#ending_check`, now quiet, and the same without `social.deduction`, still warning). Re-read the schema just before editing and insert by key: `social.deduction` (with `strings`, `guiltyCount`, `favours.<s>.reward`, `markedLabel`, `closeRoute`, `profiles[].parts`, `debrief.notes`, and `trust` in the `verdicts.allowed` enum), the fact field and `triggers` in the schema; the per-object `triggerOnInteract[].type` enum gains the seven §5.4 types (`grant_facts` among them; `hint` and `remove_item` are already in it; not recursing into `onConfirm`); `case-file` additions; a `shredder` entry in `scripts/minigame-data-schemas.json` (optional: `title`, `documentTitle`, `content`, `stripCount`, `strips`, `allowRotation`, `successMessage`, `stateWrites`), so fixture D validates without that warning; the schema hardening marks (`test/unit/scenario_schema_test.rb` must pass): a root `triggers` property, `x-id-map: true` on the id maps `deduction.clues`, `.solution`, `.stakes.suspects`, `.favours` and `.debrief` (with no `^_` pattern on them), `x-free-data: true` on `triggers[].where`, and `patternProperties: { "^_": {} }` on the closed blocks so author notes pass; `triggers.rb`, whose DL16 reads the known action types from `scripts/action_key_table.json` (one source, no second hand-kept list), with messages `❌ ERROR: TRIGGERS: …` and `⚠️ TRIGGERS: …`; the `Triggers.check` call. No `validate_scenario.rb` edit is needed for unknown top-level keys (the schema drives them) or for the exit code (every ❌ from the Triggers and Deduction checks already fails the run, with or without `--strict-social`). Schema-test mechanics: trigger shape cases assert on the schema's `other` errors (they are not under `#/social`, so they fail every run, §5.10), not on social issues; the existing key-list assertion for `base.social` (`validator-social-schema.test.mjs:96-101`) gains `deduction`; the triggers module keeps one `trig_fired:<triggerId>` boolean per fired trigger and no list global, so `base.json` declares no `scenario_triggers_fired` and DL16 stays quiet on it | `scripts/scenario-schema.json`, `scripts/minigame-data-schemas.json`, `scripts/validate_scenario.rb` (two places only: `check_mission_ending_check` and the `social_issues = ValidateSocial.check(` call, which gains `scenario_dir: File.dirname(erb_path)`), `scripts/validate_social.rb` (the `Triggers` call and the `scenario_dir:` keyword on `check` and `Context`; the `Deduction` registration line is P10-C2a's, §10.3), `scripts/validate_social/triggers.rb`, `test/js/validator-social-triggers.test.mjs`, `test/js/fixtures/social_triggers/`, the new cases in `test/js/validator-social-schema.test.mjs` and `test/js/fixtures/social_schema/base.json` | Consumes nothing new; inputs also `test/js/validator-social-framework.test.mjs` (the CLI test model) | Sonnet | — (wave 2 for file ownership) | DL16 and DL19 tests; DL25 and DL26 good and bad cases on `social_triggers/good/` (§8: B's fixture does not exist yet, so C2a adds the B mutations); `bin/test-js test/js/validator-*.test.mjs test/js/event-mapping-unlock-door.test.mjs test/js/credits-theme.test.mjs` green (every test that runs the validator or reads the schema, not only `validator-social-*`); `RBENV_VERSION=2.7.8 bin/rubocop` on the touched `.rb` files is clean; T7 (§4.10), the validator corpus comparison over every scenario (exit code and `Result:` line unchanged with `--no-graph --skip-ink`), is green, and no `validator_known_failures` entry is added. The work runs on the `build/deduction` branch: merge main into the branch first, then edit only the two places in `validate_scenario.rb` |
| **P10-I1** Influence externals in ordinary chats | §7.2: for a social character, `_beginSocialRun` also calls `influence.bindInfluenceExternals?.(engine, { npcId, characterId: influence.resolveCharacter?.(npcId)?.characterId, channel: 'person'\|'phone', runId: this._socialRunId })` on the engine it passes to `trackTurns` (phone: `this.conversation?.engine \|\| this.inkEngine`), skipped when `this.params?.pretextCallId` is set (a pretext call binds it through `attachPretext`) | the `_beginSocialRun` hunk of `minigames/person-chat/person-chat-minigame.js` and of `minigames/phone-chat/phone-chat-minigame.js` (nothing else in either file), `test/js/social-influence-chat-binding.test.mjs` | Consumes `window.socialInfluence` (`bindInfluenceExternals`, `resolveCharacter`, `systems/social-influence.js:283`, `:556`, read only). Provides `se_influence` bound in every social person and phone chat, which fixture B's witness costs (§9.1) and D's conductor rest on | Sonnet | — (wave 2 for file ownership) | §11.3 influence-binding cases; unchanged and green: every test that reads either chat file, found at build time with `grep -rlF 'person-chat-minigame.js' test/js` and `grep -rlF 'phone-chat-minigame.js' test/js` (the names below are examples): `person-chat-pending-reply`, `phone-chat-close-race`, `phone-chat-choice-keys`, `phone-chat-hub-residuals`, `phone-chat-line-tags`, `phone-intro-once-and-notepad-raw`, `phone-player-lines`, `phone-reopen-and-persistence`, `social-pretext-first-menu`, `social-npc-records`, `social-ink-vars`, `social-tag-processor`, `global-sync-declared`, `social-lab-fairbairn-scenes`, `social-lab-ruth-keys`, `finale-voiced-calls`, `finale-forced-call-and-closing-card`, `session-overlay-pause`, `engine-fixes-pass4b`, `engine-fixes-round4`, `engine-fixes-round6`. Work on the `build/deduction` branch: merge main into it first, then edit the `_beginSocialRun` hunk only |
| **P10-C2a** Plain deduction lints | §8 DL1–DL4, DL10, DL11, DL13–DL15, DL17, DL20–DL24, DL27, DL30 to DL33 (DL32, a warning, an error in the fixtures: a cell id, hidden foe, one-suspect outcome condition, one-outcome per-suspect global, all-guilty tamper set, or (f) a shipped text or hook names the answer; DL33, an error: a client route writes a server-written global; DL31, a warning: a suspect's own story grants one of their own cells, §8; DL30, an error: a cell the server can neither earn nor check, as §8's DL30 row states (a server-earned route, the favour, or a declared route that resolves; an undeclared client grant and a room-less `trigger` route are errors); the two `gate_splits?` mirrors of §5.14 "Mirrors" (`check_gated_door_credit`'s server-owned names and `serverCompletedOnly` set in `validate_scenario.rb`, and `DG_SERVER_OWNED_GLOBALS` in `generate_dungeon_graph.rb`), each adding the deduction globals and tasks only when `social.deduction` is a Hash, with one validator case and one graph case on a gate `playerMayPassIf: "deduction_solved"`; DL14 key-checks each `social.deduction` action list against `scripts/action_key_table.json` (the table's keys for the action's type, plus `at` and `cost`), reads `item` for `remove_item`, checks that every NPC named by `reveal_hostiles` has `initiallyHidden` and `hostile.startHostile`, and errors on any ink `#complete_task`, mapping `completeTask`, `taskOnKO` or `complete_task` action that names `stakes.solvedTask` and on any `give_item` in a deduction or trigger action list; DL14 and DL16 read the known action types from the table, not a hand-kept list; the command-board condition scan; DL20 on all three board routes and DL24, S24: a line-by-line scan of each `.ink` for `#trigger_minigame:case-file` tags, their parameters read in every form `parseMinigameTag` in `systems/ink-minigame-launch.js` accepts (`key=value` pairs split by spaces or `|`, or the escaped JSON object), and of NPC `eventMappings` for `openMinigame`; the B mutations of DL25 and DL26 (§8), whose triggers-test cases are P10-C1's; the `Deduction` hook called beside `Exercises.check`, not appended to `AREAS`, so `validator-social-framework.test.mjs`'s `AREAS` pin stays green, §5.10; DL14's `trust` value-kind rule, `debrief.notes` and `unlockable` checks; DL10's `notes`, `closeRoute`, `parts` and marked-brief checks; the known-kinds list with `trust`), the simple derived sets of §8 (*cells*, *routes of a fact*, *fadable facts*, *ink text*, *the ending*), the message form `❌ ERROR: SOCIAL: deduction: DL<n>: …` (warnings `⚠️` in the same form), and the clean fixture (§8 "Fixtures and tests": B's data and the stub ink) | `scripts/validate_social/deduction.rb` (its own section), `test/js/validator-social-deduction.test.mjs`, `test/js/fixtures/social_deduction/good/`, `final_call/`, `layout/`, `scripts/validate_scenario.rb` (the `check_gated_door_credit` mirror only), `scripts/generate_dungeon_graph.rb` (the `DG_SERVER_OWNED_GLOBALS` mirror only) and their two cases | Consumes P10-B, P10-C1; the model of `validator-social-pretext.test.mjs:48-68` for a temp `repo_root` (with `valid_item_types: nil`, §8) | `opus55` (it holds the ink scans of DL31, DL32(c) and DL33) | P10-B, P10-C1 | One good and one bad case per DL item it owns, asserting only co-fires from rules already built (the rest marked "after C2b", §8 "Staged co-fires"); the clean fixture gives no issue of any kind; a case that the `Deduction` hook runs on a scenario with no `social` block (DL20); `bin/test-js test/js/validator-*.test.mjs test/js/event-mapping-unlock-door.test.mjs test/js/credits-theme.test.mjs` green, `validator-social-framework` included and unchanged; DL30's cases as §11.5 lists them; the mirrors' validator and graph cases, and T7 (§4.10) still green; `RBENV_VERSION=2.7.8 bin/rubocop` on the touched `.rb` files is clean |
| **P10-C2b** Derived-set lints | §8's derived sets (opening rooms, reachable facts, after a wrong call, gate readers, recovery choice, progress topics, close knot) and DL5–DL9, DL12, DL18, DL28 and DL29 (they read *routes of a fact* and the triggers beside DL18 and DL12), DL14's favour-room warning, all reading *room of a route* from P10-B's `deduction_routes.rb`; the small fixtures of §11.5, each with its expected statuses computed by running `social-deduction.js` over its held sets and recorded in the fixture's `_why` (the reviewer re-runs them) | `scripts/validate_social/deduction.rb` (its own section, plus fixes in C2a's section that its `trust/` and `opening/` cases find, listed in its report, §8 "Who builds what"), its cases in `test/js/validator-social-deduction.test.mjs`, `test/js/fixtures/social_deduction/after_wrong/`, `opening/`, `strict/`, `favour/`, `trust/` | Consumes P10-C2a | Opus 5.5 | P10-C2a | One good and one bad case per DL item it owns; every C2a case marked "after C2b" turned on and green, each listed in its report (§8 "Staged co-fires"); the clean fixture still gives no issue of any kind; `bin/test-js test/js/validator-*.test.mjs test/js/event-mapping-unlock-door.test.mjs test/js/credits-theme.test.mjs` green; T7 (§4.10), the validator corpus comparison, is still green; `RBENV_VERSION=2.7.8 bin/rubocop` on the touched `.rb` files is clean |

**Splits for the context budget.** Each part below is its own agent with its own brief, handover
note (`deduction/handovers/<part>.md`) and commit; the next part starts fresh from the note. P10-U1:
**U1a** the route client, verdicts, `claimCell`, close, the offline queue and persistence; **U1b** Finish
(step 0's ending warning, the request, the effect groups, movement and the inventory guard), the retry,
`openDebrief` with its launch through the registry (S24) and the ending-check modal in its idle wait, and
the `game_loaded` order with `restoreHeld` (§5.5). P10-U2: **U2a** KO (verdict, warning, reconcile)
and tamper; **U2b** favours and the nudge. P10-H2: **H2a**
the board view, marks, the final call and CSS; **H2b** the retry panel, the debrief view (with §6.7's
hidden-results rule) and `showView`. P10-C2b: **C2b-1** the derived sets and DL5 to DL8; **C2b-2** DL9,
DL12 (with the `#ending_check` order and device-verdict warnings), DL18, DL28, DL29 and DL14's favour rules. Within a
packet the parts run in order; the "After" column refers to the last part.

**The server packets.** P10-S1 to P10-S3 run in order in wave 2; S1 may start beside P10-B once the
port's function signatures are fixed. P10-U1 and P10-U2 code against P10-S1's route stub (the answer
shapes of §5.14), so they need not wait for S2 or S3; their live proof waits for S3. The runtime's route
client uses the existing `api-client.js` (already loaded by the game), so §10.2's static-import list
gains only that edge. Every build goes to `opus55` (AGENTS.md "Choosing a model": game and server
builds); every review round whose delta touches what the server serves or withholds stays on Opus, not a
Sonnet delta review (AGENTS.md "Cheaper later rounds").

**Wave 3: wiring, regression, first engine milestone, contract docs.** P10-W may start once its own four
packets have landed; P10-Q0 and the milestone check wait for all of wave 2's code (P10-B, P10-I1 and
P10-C2b included), each already committed by its own packet (§2).

| Id | Scope | Owns | Inputs | Model | After | Proof |
|---|---|---|---|---|---|---|
| **P10-W** Wiring | `core/game.js`: one block beside the `watchReadinessGlobals` call in `create()` that calls `installScenarioTriggers` and `installDeductionRuntime` (static imports; these are the only two new static imports, §4.10), with `(...a) => window.applyActions?.(...a)` passed to `installScenarioTriggers` as its action runner (`window.applyActions` already exists, so there is no new static import of `apply-actions.js`); the install gate expression is lifted into a tested function (T9); `systems/minigame-starters.js`: S24's pass-throughs in `startIntelBoardMinigame` (`allowSubmit` only from a placed object, the mode as `options.mode || data.mode || 'recon'`, `options.view`, `returnTo`; §5.12, §6.1); no edit to `app/views/break_escape/games/show.html.erb`: the board adds the stylesheet link at run time (`#intel-board-deduction-css`, pinned by `social-deduction-board.test.mjs:140-142` and `:546`, "not linked by the layout") | those three files' blocks; a new `test/js/social-deduction-starter.test.mjs` (S24's starter cases, §5.12) | §5, §5.12, §6.1, `systems/minigame-registry.js`, `systems/ink-minigame-launch.js`, `systems/mapping-minigame.js` (read only) | Sonnet | P10-D, P10-E, P10-U2, P10-H2 | S24's starter cases green, including a deep-equal check that a launch without `mode`, `view` or `returnTo` passes the same params as before (T4); the lifted gate expression's own test green (T9); `minigame-launch-ink` and the mapping-launch tests unchanged and green. The game loads m01 and `test_social_board_indicators` with no new console error (bridge `bootstrap` and a console capture); a scenario without `social.deduction` has `window.deductionRuntime` undefined. Every test that loads `core/game.js` stays green: the packet lists them at build time with `grep -rlE "['\"/]core/game\.js['\"]" test/js`, and extends the copy list of any that copies the file and its imports (tests that read it as text need nothing); likewise for tests that read `minigame-starters.js` or `show.html.erb`; `bin/rails test` (the view changed) |
| **P10-Q0** Early regression | Right after P10-W, before any fixture: R0 to R2 of `IMPLEMENTATION_PLAN.md` §2.4 in full (R0's validator runs use `scenarios/<m>/scenario.json.erb`, never the folder, §11.5); R3 for m01 (Derek, Kevin, the phone briefing) and m04 (Vance pair); the `show_end_screen` path on `test_simple_success`, compared with B0's run at its `HEAD`; §11.7 items 9 to 13; the phone reopen check; the R0-method `--strict-social` comparison (§11.5); and P10-B0's runs again (the board-touching SE jobs, the case-file board opens in the four scenarios, the m09 and m10 loads), compared with the baseline | report only | `IMPLEMENTATION_PLAN.md` §2.3, §2.4; AGENTS.md "Verifying work"; P10-B0's table | Haiku 5.5 | P10-W, P10-B, P10-I1, P10-C2b (all of wave 2's code, so the validator is whole) | Every check as in P10-B0's baseline (a job that failed there may fail the same way, no worse), with the opt-in tests T0 and T1 run again. **Then the first engine milestone** (§2): every engine packet has already committed its own files by explicit path before its tests; the orchestrator checks the branch log for each packet's commit and `git status` for anything of Phase 10's left uncommitted, sends the branch head hash to AC0 for a train, and starts wave 4 only after the train check is GREEN. No fixture lands before this check |
| **P10-X1** Contract and plan docs | §4.8: `00` §11–§14 (§11's member list with `strings` and `guiltyCount`; §13's settled values with the verdict kind `trust` (clear) and the action-noun rule for verdict nouns that name a next step) and the §12 back-compat sentence; the SE `README.md` Documents and Engine-work rows; `IMPLEMENTATION_PLAN.md` §1 row, §2.3 rows 9–13, §4 pointer; the DL line in design 12; `docs/test-bridge.md`'s intel-board row (the `deduction` mode's `getTestState().board.deduction` shape, §6.8, and `window.deductionRuntime.getState()`) | those doc files (their own rows only) | §4.8, §11.7 | Sonnet | P10-W | A reviewer reads each addition against the code (grep the named functions) |

**Wave 4: fixtures, in order B, A, C, D.** Each fixture's K, T0 and T packets run in sequence; the next
fixture's K packet may start once the previous one's T0 has landed. Every K packet: if the built fixture's
DL8 or DL6 result differs from §9's hand check, it moves the clue that causes it, records the change, and
updates that fixture's cases in `conformance.json` (its own cases only); its proof then includes `bin/test-js
test/js/social-deduction-eval.test.mjs test/js/validator-social-deduction-eval.test.mjs`. Every K packet
re-runs DL8 after the derived-set changes of §8 and, before hand-back, has a fresh reviewer read each
suspect's ink with the truth hidden and check that the tone does not give guilt away (§7.1 tone parity:
the same register for guilty and clear, one odd or guarded line and one warm one each, no line hinting at
the plan, a payer or a threat). P10-K-B also mirrors any change into `test/js/fixtures/social_deduction/good/`,
`final_call/` and `layout/` (data and tag placement) and re-runs `validator-social-deduction`.

A fixture's mission row is made with `BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/ensure-mission-rows.rb --apply test_social_deduction_<x>` (a dry run first), and only after AC0 agrees. No packet runs a global `db:seed`. Until the row exists, a game on the fixture is made with `tools/playtest/swap-scenario-game.rb`. A T0 packet adds its `JOBS` entries only once the row exists.

**Splits and models in wave 4.** Every K packet is two agents: **K-x data** (scenario,
`mission.json`, rooms, NPC records, triggers, objects, declared globals, validator clean on data, its
conformance cases and atoms) and **K-x ink** (the stories, the tone-parity read, DL8 re-run); K-A's two
checkpoints are exactly these. Every T0 packet is two agents: **T0-x write** (re-reads
`docs/test-bridge.md` first: `converse` handles the `#ending_check` overlay and the Continue? title card
after a reload, stand points are door-aware, interaction is same-room only and the bridge reports
`otherRoom`; checks the sidecar drafts' reload steps and `moveToNear` / `interact` lines against those
rules) on **Sonnet**, and **T0-x run** (starts the jobs, hands over during the wait, and a fresh agent reads the results) on **Haiku 5.5**.
T packets: the scripted regression playtest on **Haiku 5.5**, with any stuck or blocked claim re-run on
**Sonnet** before it counts; T-C's newcomer persona run is a separate **Sonnet** agent. Model columns below
follow this paragraph where they say otherwise.

| Id | Scope | Owns | Inputs | Model | After | Proof |
|---|---|---|---|---|---|---|
| **P10-K-B** Fixture B | §9.1 and §4.9: scenario, `mission.json`, ink (four suspects, Tomás, Nair), declared globals | `scenarios/test_social_deduction_b/`; its cases in `conformance.json` and its atoms in `atoms.js`; mirrors into `social_deduction/good/`, `final_call/` and `layout/` (data and tag placement). The dialoguelint fix of §11.8 is its own hash (an engine-wide change), made after a corpus run with the fix shows no new dialogue-lint ERROR line; if one appears, the hash waits and the list goes to AC0 for the Cyber Aware session to fix first. It is off K-B's critical path | §7, §8, §9.1, `README_ink_best_practices.md`, `README_scenario_design.md` ("Social-engineering" sections, the ending rules at `:1536-1553`), the model scenarios of §9 | Opus 5.5 | P10-C2b, P10-Q0 | Static checks (§2); `--strict-social` exit 0; ink compiled into `ink/`; dialoguelint reports a non-zero line count for every story (until §11.8's lint fix lands, "Tomás Rivera:" lines are skipped); once the fix has landed as its own hash, `test/js/dialoguelint.test.mjs` and `test/js/dialoguelint-voiced-variable.test.mjs` green and §11.8's before/after dialoguelint run over every shipped scenario with zero changes outside lines whose speaker name has a non-ASCII letter; inkcheck on each story's main knots; loopcheck on Tomás's hub and Nair's report hub; the tone review above |
| **P10-T0-B** Bridges B | `bridge-deduction-b.jsonl`, `bridge-deduction-b-wrong.jsonl`, `bridge-deduction-b-600.jsonl` per §9.1; `JOBS` entries `deduction-b:test_social_deduction_b deduction-b-wrong:test_social_deduction_b deduction-b-600:test_social_deduction_b:600`; each main script covers §11.6's per-script checks; results returned in the report for the orchestrator to append to `SUITE_RESULTS.md` | the three bridge files, the `JOBS` line | `docs/test-bridge.md`, `tools/playtest/se/bridge-board-indicators.jsonl` (format), `tools/playtest/se/bridge-5.jsonl:14-25` (a reload inside a script), `tools/playtest/se/check-bridge.mjs`, `run-suite.sh` | Sonnet (write), Haiku 5.5 (run) | P10-K-B | `check-bridge.mjs` all pass on the worktree's PLAYTEST_PORT; every job finishes inside 600 s (a long script may split into a second `JOBS` entry, which starts a fresh game and sets the state it needs from the console (grants, and globals through `writeGlobal`, never a raw `gameState.globalVariables` assignment, which fires no event), as the `-wrong` scripts do; the `1b`/`3b` chain is hard-coded in `run-suite.sh` `job()` and is not open to T0 packets); bridges assert task status in-page only (`run-suite.sh` and `check-bridge.mjs` never run `verify-run.rb`); the packet then runs `BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/verify-run.rb <gid>` for each job's game id from `<out>/table.md` and pastes the output into its report, except for the layout-only `bridge-deduction-b-600` job, which checks layout, not progress (the report says it was skipped); B2's nudges assert their how lines (§9.1) |
| **P10-T-B** Playtest B | Scripted regression playtest, 10–15 minutes with a reload, earned-secrets table; any "stuck" or "blocked" report is re-run on Sonnet before it counts | report only | the playtest-scenario skill, §9.1, the keyless server, `verify-run.rb` | Haiku 5.5 (Sonnet for the stuck check) | P10-T0-B | `verify-run.rb` shows `b_case_closed`; **T10** live: the page's bootstrap JSON (read in the page) has no removed key and no unearned cell before close; a reload before close and another after it show the same case view and, after close, the same debrief |
| **P10-K-A** Fixture A | §9.2, in two checkpoints: (1) data (with A's `strings`), rooms, NPC records, triggers and objects, validator clean on data; (2) ink and the credits music event. The orchestrator checks checkpoint 1 before (2) starts | `scenarios/test_social_deduction_a/`; its cases in `conformance.json` and its atoms in `atoms.js` | as for B, plus `scenarios/test_finale_calls_credits` (credits pattern) | Opus 5.5 | P10-T0-B | as for B, plus the combat checks |
| **P10-T0-A**, **-T-A** | §9.2; `JOBS` `deduction-a:test_social_deduction_a deduction-a-wrong:test_social_deduction_a deduction-a-out:test_social_deduction_a`. T0-A's A0 asserts A's `strings.stakesCostly` stakes line, and A2 to A4 assert each nudge's how line (§9.2). T-A also plays one stop-at-first-guilty order (name whoever first shows as guilty, then stop) | three bridge files | as for B | Sonnet (write), Haiku 5.5 (run) | P10-K-A | as for B |
| **P10-K-C**, **-T0-C**, **-T-C** | §9.3; `JOBS` `deduction-c:test_social_deduction_c deduction-c-wrong:test_social_deduction_c deduction-c-wary:test_social_deduction_c deduction-c-release:test_social_deduction_c`. K-C writes the release ink, the `c_released_<id>` globals, C's `debrief.notes` and the release credits lines; T0-C adds bridge step C3b (a release, then a reload) and C5's note and credits checks; T-C plays one stop-at-first-guilty order and adds a newcomer persona who sends an innocent to wait, then finds what clears them and releases them | `scenarios/test_social_deduction_c/`, four bridge files (`bridge-deduction-c`, `-c-wrong`, `-c-wary`, `-c-release`); K-C: its cases in `conformance.json` and its atoms in `atoms.js` | as for A | Opus 5.5 / Sonnet (write), Haiku 5.5 (run) / Haiku 5.5 (newcomer persona: Sonnet) | P10-T0-A | as for B, plus the server-side remove |
| **P10-K-D**, **-T0-D**, **-T-D** | §9.4; `JOBS` `deduction-d:test_social_deduction_d deduction-d-fail:test_social_deduction_d`. K-D records each D nudge's how line from its conformance state; T0-D asserts them | `scenarios/test_social_deduction_d/`, two bridge files; K-D: its cases in `conformance.json` and its atoms in `atoms.js` (the glass's lost-lift outcome and the steward's fallback topic included) | as for A | Opus 5.5 / Sonnet (write), Haiku 5.5 (run) / Haiku 5.5 | P10-T0-C | as for B, plus the loss through honest credits and its reload; each bridge finishes inside 600 s |

**Wave 5: docs, review, regression, blind playtest.**

| Id | Scope | Inputs | Model | After | Proof |
|---|---|---|---|---|---|
| **P10-X2** Authoring docs | `README_scenario_design.md` "Deduction cases" (§4.8 last bullet), with the fixtures as examples (one `trust` example; the release pattern and `debrief.notes`; framing through `verdictNoun` and `strings`; verdict nouns that name a next step ("Refer to HR" / "No further action") and the rule that a match justifies a referral and an interview, not a finding), and a short "Scenario triggers" subsection outside it (the engine-wide `triggers` key is usable without `social`, §4.6); `README_ink_best_practices.md`: a section on `#grant_fact`, `#verdict:<kind>[:<s>]` (`trust` included), `#verdict_close` and `#deduction_favour` (§4.8). Also: a pointer from "Deduction cases" to "The engine's ending warning" with §7.5's rule (Finish asks; `#ending_check`, if used, first on the close line); the launch routes for viewing and marking (S24: `#trigger_minigame:case-file\|mode=deduction` and `openMinigame`, never the final call); the device verdict (§7.4, Q12); and S25's four authoring notes (§5.13: later prints on `fingerprint_collected` with `identified: true`; an `id` on every evidence item; `once` on `text_file` triggers; `network_isolated: true` before a backup console's restore) with DL25. Re-read first; own sections only | §4.8, §5.12, §5.13, §7, §8, the four fixtures | Sonnet | P10-K-D | A reviewer checks every rule against §7 and §8, and S25's notes against the code they cite |
| **P10-R1** Review loops | The per-wave review loops: one after wave 1, one after wave 2, one after wave 3 and one after each K packet. Each is a fresh, read-only review of that wave's or packet's files against §5, §6 and the plan, graded blocker, major or minor, with function names for locations. The reviewer runs on Opus 5.5 and its task description contains "review". It creates its findings file `deduction/reviews/<wave>_R<n>.md` within its first five tool calls. A loop runs two to five rounds; a delta review, on Sonnet, replaces the full round after a clean Opus round or from round 4 | this plan, AGENTS.md "Verifying work", the wave's or packet's files, the build log | Opus 5.5 (delta reviews: Sonnet) | the wave's last packet, or the K packet | Findings go back to the owning packet (resumed); the loop ends on a clean round |
| **P10-Q** Back-compat and regression | §11.7 and §11.8 again, and P10-B0's runs, on the whole of Phase 10 (R0's validator runs on `scenarios/<m>/scenario.json.erb`, §11.5) | P10-B0's table, `IMPLEMENTATION_PLAN.md` §2.3–§2.4 | Haiku 5.5 | P10-R1 loops closed, P10-T-D | All checks as in the baseline |
| **P10-BL** Blind playtest | Fixtures A and D, each with the brief and the board only, a script that names no answer, and two personas per fixture (careful, hasty), as **four separate Sonnet agents** (A-careful, A-hasty, D-careful, D-hasty: one fixture and persona per agent, state-only handovers, page reads before screenshots); the tester reasons from clues and reports their verdicts, reasoning, where they were unsure, and whether they read the nudge or its how line as saying which way. The orchestrator judges each report against `solution` on three questions: was the stake understood, was the nudge (and its how line) read as a direction, did the debrief name the lesson. B and C stay on regression playtests | the playtest-scenario skill ("blind playtest"), the keyless server, `verify-run.rb`, fixtures A's and D's briefs | Sonnet | P10-T-A, P10-T-D | Report; `verify-run.rb`; the right verdict on at least four of five suspects in A and in D |
| **P10-R2** Whole-feature review | The whole-feature review loop on Opus 5.5, run as the loops above (findings file `deduction/reviews/final_R<n>.md`): fresh, read-only, everything, all four fixtures, with the per-wave loops' findings closed | as R1, plus the per-wave loops' findings and the playtest reports | Opus 5.5 (delta reviews: Sonnet) | P10-T-D, P10-BL | Clean, or findings fixed and confirmed in a further round |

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
| `app/models/break_escape/game.rb` (the places §5.14 "Files" names only: the bootstrap step; the `withhold_case_ties!` call at the end of `filtered_room_data` and inside `client_inventory` and `item_for_answer`; the `serverDeductionGlobals` memo seed and its two unions; the sticky `mission_failed` branch; `skip_task!`'s `trusted:` keyword; the deduction branch of `completed_only_task_ids_in`) | P10-S1 (the bootstrap step and the three `withhold_case_ties!` calls), then P10-S2 (the rest) |
| `app/controllers/break_escape/games_controller.rb` (only: the six deduction actions; the bootstrap keys; the case-only withholding of the flag-reward item in `process_item_reward`; the six names added to the `around_action :with_game_lock, only: [...]` line, `games_controller.rb:116-118`; the `withhold_case_ties!` call inside `filter_container_contents`; in the inventory `add` action, the already-held branch's stored-copy read and the case-only server-writes call on its answer; the case-only server-writes call on the `feed_post` answer, on the `submit_flag` answer and on the `/unlock` object answer) and `config/routes.rb` (the six routes only) | P10-S1 (its action, the bootstrap keys, the flag-reward item's withholding, the container call, the already-held read), then P10-S2 (its four actions, the four server-writes calls), then P10-S3 (the finish action) |
| `app/models/break_escape/earned_facts.rb` (the cell union, the case-only drop of cell ids from the feed's contribution, and `stamp_earned_facts!` handing cell ids to `earn_cells!` instead of `earnedFacts`, only) | P10-S1 |
| `app/models/break_escape/social_feed.rb` (the one `earn_cells!` call in `reveal_feed_post!` and the case-only omission of a refused cell's `fact` entry inside `feed_answer`, only) | P10-S1 |
| `app/models/break_escape/deduction_case.rb` | P10-S1, then P10-S2, then P10-S3 (each its own part; `onEarn` inside S1's `earn_cells!` is S2's) |
| `lib/break_escape/deduction_eval.rb`, `lib/break_escape/action_condition.rb`, `lib/break_escape/deduction_routes.rb` | P10-B |
| `systems/social-intel.js` (`grantFact`'s cell branch only) | P10-U1 |
| `minigames/helpers/chat-helpers.js` | P10-G |
| `minigames/intel-board/intel-board-minigame.js` | P10-H2 |
| `systems/deduction-runtime.js` | P10-U1, then P10-U2 (its own section) |
| `systems/deduction-strings.js` | P10-H1 |
| `music/conclude-mission.js` (`OFFLINE_TITLE` only) | P10-OT (held until AP-3 is approved) |
| `minigames/command-board/command-board-timeline.js` (`compileTimelineDefinition` only) | P10-CB |
| `systems/inventory.js` (the `grantRevealedFacts` hunk, the add answer's `result` moved to the add function's scope and passed at each call site, and the add answer's `applyServerWrites` call, only) | P10-U1 |
| `api-client.js` (the `feedPost` answer's server-writes call only) | P10-U1 |
| `minigames/flag-station/flag-station-minigame.js` (the `submit_flag` answer's server-writes call only) | P10-U1 |
| `systems/forced-minigame-guard.js` (one check of `window.deductionRuntime?.blockingInventory`) | P10-U1 |
| `minigames/person-chat/person-chat-minigame.js` (the `_beginSocialRun` hunk only) | P10-I1 |
| `minigames/phone-chat/phone-chat-minigame.js` (the `_beginSocialRun` hunk only) | P10-I1 |
| `scripts/scenario-schema.json`, `scripts/minigame-data-schemas.json` (the `case-file` additions and the new `shredder` entry, S25), `scripts/validate_scenario.rb` (two places: the `ValidateSocial.check` call and `check_mission_ending_check`'s deduction exemption; a third, the `check_gated_door_credit` mirror, is P10-C2a's), `scripts/validate_social.rb`, `scripts/validate_social/triggers.rb` (DL16, DL25), `test/js/validator-social-schema.test.mjs`, `test/js/validator-social-triggers.test.mjs`, `test/js/fixtures/social_schema/base.json` | P10-C1 (then P10-C2a for the `Deduction` hook line in `validate_social.rb`) |
| `scripts/generate_dungeon_graph.rb` (the `DG_SERVER_OWNED_GLOBALS` mirror only) | P10-C2a |
| `test/js/validator-social-framework.test.mjs` (its `AREAS` pin) | nobody by default: `Deduction` is a hook, not an `AREAS` entry (§5.10); P10-C2a only if a builder appends it to `AREAS` instead |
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
| `core/game.js`, `systems/minigame-starters.js` (`startIntelBoardMinigame` only; S24) | P10-W (`show.html.erb` is not edited: the stylesheet link is added at run time) |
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
`chat-helpers.js`, `apply-actions.js`, the chats, `npc-manager.js`, the schema (§10.1) or
`music/conclude-mission.js` (P10-OT, which also waits for AP-3; R14 and vm-weave edit that file), and asks again
before any packet that owns one of them starts. Nobody in Phase 10 edits `systems/interactions.js`,
`minigames/index.js`, `systems/npc-hostile.js`, `systems/npc-manager.js`, `systems/social-intel.js` (except P10-U1's `grantFact` cell branch, above),
`systems/social-influence.js`, `ui/scenario-timer-dispatcher.js`, any minigame other than the intel board
(except P10-CB's `compileTimelineDefinition` hunk, above, and P10-I1's `_beginSocialRun` hunks in the person and phone chats, above), or any shipped mission. `minigames/person-chat/person-chat-pending-reply.js` is read, not edited (§5.3).

### 10.4 Phase 10b: minigame packets and showcase scenarios

**Where it sits.** Phase 10b is not part of the Phase 10 core: the core is complete and ships without it,
and its items are listed in `docs/IDEAS_BACKLOG.md` under deduction features. It runs **after the Phase 10
core passes** (P10-R2 clean and P10-Q green) and **all of it is built before the first real mission**
(§1). Nothing in Phase 10 waits on 10b: every pattern of §3.12 that needs a gap has a Phase 10 workaround
(§7.11).

**Showcase scenarios.** Phase 10b ends with showcase scenarios that demonstrate and test every new
feature, both the core's and 10b's, in a short playable form: `scenarios/showcase_deduction_<topic>/`
(collection `testing`), one per group of features (for example: the board, counts and the nudge;
verdict routes and stakes, with an end-game gate on the outcome counts; favours with a reward; tampering
and recovery; the physical kit and minigames as clue sources, with each 10b hook in use). Each has a
bridge script and a playtest, and between them they use every packet of the table below and every row of
§9.5. A showcase is a teaching demo as well as a test: one framing each (§3.11), placeholder names, and
the house rules for briefs and endings. Packet P10b-SC builds them after the last 10b packet lands. The `ops-log` minigame (object type `ops_log_terminal`, with a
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
| **P10b-SC** Showcase scenarios | The showcase scenarios of this section: every Phase 10 feature and every 10b hook in use, each scenario validator-clean with a bridge script and a playtest | `scenarios/showcase_deduction_*/`, their bridge scripts | the landed core and 10b packets; §9.5's rows as the checklist | Opus writes, Sonnet builds; playtests on Haiku 5.5 | every other 10b packet | validator clean; every bridge passes; a coverage table, like §9.5, with no empty row |

E9 and E13 to E17 stay in the backlog (`docs/IDEAS_BACKLOG.md`, catalogue §4): phone calls and the
concern form cover reporting, triggers do what an `applyActions` delegation would, and nothing in a case
needs the rest.

## 11. Test plan

The layers are those of `IMPLEMENTATION_PLAN.md` §2.1. Every test uses copied fixtures, never live
mission files. Each file runs with `bin/test-js <file>`.

The case record is the server's (§5.14); the browser's saved state is one small global per thing (§4.5),
so a test that reads or asserts it names the global: `ded_mark:<suspect>`, `ded_nudged:<suspect>`,
`ded_kow:<suspect>`, `ded_seen:<fact>`, `ded_faded:<fact>`, `ded_saved:<fact>`, `ded_ran:<token>`,
`ded_pv:<suspect>`, `ded_pf:<fact>`, `ded_pr:<via>:<id>:<n>`, `ded_pc`, `ded_hint`, and `trig_fired:<triggerId>` for a fired
trigger. No test reads a
`deduction_state` or `scenario_triggers_fired` object.

How a new node test loads engine modules follows the module loading rule of §5: it either copies each
imported file (and their static imports) into its temp folder, or rewrites each static import to a
`data:` stub, as `test/js/add-capture-action.test.mjs` does. A test file for a new module copies the
module's full static closure. The opt-in tests T0 to T10 are defined in §4.10; the cases below that carry
a T number are those tests, and each is owned by the packet that names it.

### 11.1 Evaluator (`social-deduction-eval.test.mjs`, P10-A)

The reference for the conformance cases and the two whole-fixture checks below is the prototype in
`deduction/sim/`: `eval.js` (with its full-enumeration oracle), `fixtures.js`, `run.js`, `strategies.js`,
`extra.js` and `mutations.js`, run as `node run.js [A|B|C|D]` (D with `--max-old-space-size=12000`). P10-A
seeds `conformance.json` from it.

- Every case in `conformance.json` gives the expected status and per-profile values.
- **Held cells are enough** (property test, §5.1): for every case, an input built from the skeleton plus
  only the held cells' entries gives the same result as the full table for `evalRule`, `evaluateSuspect`,
  `evaluateAll`, `isDecidable`, `decidedBy`, `byCount`, `matchedClause`, `brokenClause` and
  `heldDeciders`, with and without `guiltyCount`. The Ruby port runs the same property in its Rails test.
- `has`: T from a revealed cell; T from the pigeonhole step (`remaining(c) > others(s, y)`, the §4.3
  Sato case); F from a fully revealed slot; F from an exhausted count while the suspect's own slot is
  hidden (fixture B's Morgan); U otherwise, including the edge where `remaining(c)` equals `others`.
- `markedAtLeast`: T at `k ≥ n`; T through forced marked cells; F when the hidden cells could not hold
  enough marked clues; U between.
- `not`, `all`, `any`: the Kleene tables in full (9 rows each for two children; one child and three).
- Status: guilty on any T profile even when another profile is U; clear only when every profile is F.
- Soundness: for each of the four fixtures and twenty generated small cases, for every subset of held
  facts tried (all singletons, the opening set, ten random subsets), a T or F never disagrees with the
  truth.
- `truth()` equals each fixture's `solution`; with every cell held no U remains.
- Each fixture's opening set gives the §9 hand-check result.
- `settlingFacts`: one fact when one decides; the smallest pair when none does alone; all unheld cells
  otherwise; candidates the suspect's own cells first, then the others, ties by fact order (a case where
  another suspect's cell decides by count). `deciders`: every single deciding cell (B's DL6 mutation gives
  both device facts for Lindqvist), empty when only a pair decides.
- `brokenClause`, recursive: a leaf root (A's Keyholder `{has}`, Devotee `{markedAtLeast}`) returns
  itself; `all` its first F child; `any` one failing leaf per branch (C's Ahmed: `has cult_burner` and `not
  has verified_alibi`; Baptiste: `has cult_burner` and `has quarry_trip`). `matchedClause`: the first T
  branch of an `any` (C's Novak: `has cult_burner`), every child of an `all`, and for `markedAtLeast` the
  counted cells (A's Marsh). `heldDeciders`: B-wrong's Lindqvist gives his `no_personal_device` cell.
  These cases are also in `conformance.json` (optional `settling`, `deciders`, `matched` keys), so both
  ports agree.
- `byCount`, on a given held set: `count` only while the suspect's slot still has a hidden cell (a fully
  revealed slot is not listed), `pigeonhole` only with no revealed copy on the suspect, `markedForced` for
  A's Marsh in H+C+A with `clue` `burner_sim` (never the used-up `brass_key`), and for D's de Vries in the
  main bridge state with `wants_promotion` (both `wants_codex` copies seen); with every fact held (the truth) nothing is listed as `count`. Scoped to the deciding
  clause's leaves (§5.1): A's H+C+A gives Marsh `markedForced` only, with no `count/brass_key` or
  `count/ward_charm`; A's H+C+F gives Okafor no `count/ward_charm`. Both are `conformance.json` cases.
- `decidedBy`: `card` for a guilty decision by revealed cells (B's Okoro with all three cells held) and for
  a clear one by a full slot (B's Haddad with `no_grievance` revealed); `count` for a clear one by count
  elimination (B's Morgan, both grievances seen elsewhere) and for a guilty one by the pigeonhole step (A's
  Okafor in H+C+F, or §4.3's Sato case); `null` when undetermined; never other than `null` when the status
  is U. These four are `conformance.json` cases with the optional `decidedBy` key.
- `profileSatisfiable(profile, deduction, intelFacts)`: A's Courier is satisfiable (matched by nobody in
  the truth, by design); then one unsatisfiable case per DL4 clause: a `has c` of a clue with count 0; a
  `markedAtLeast` above the marked supply; a `markedAtLeast` within the supply but above the largest number
  of cells any one suspect has in slots that hold marked clues (read from `intelFacts`); an `all` needing
  two clues of one `exactlyOne` slot; an `all` with `has c` and `not has c`. Each is a case with the
  optional case-level key `satisfiable: { <pid>: bool }`. The sim's `satisfiable` (`mutations.js`) checks
  only the total supply and `count ≥ 1`, so the other clauses are written by hand, not seeded.
- Whole-fixture checks, per fixture, over the acquisition atoms in `test/js/fixtures/social_deduction/atoms.js`
  (P10-A ports them from `deduction/sim/fixtures.js`, renaming the sim's clue-named cell ids, such as `a_marsh_sigil_ring`, to the plan's `<f>_<suspect>_<slot>` form, `_1`, `_2` where a slot holds several, e.g. `a_marsh_carry_1`; each K packet keeps its own fixture's atoms in step
  with what it builds; witness topic orders are atoms): (1) in no reachable state does the evaluator say U while full enumeration decides the suspect
  (a failure means the fixture needs a chained inference, risk 6); (2) every terminal state decides every
  suspect, in normal mode only; after a wrong call or a KO, DL6's rule is asserted instead (A's
  KO-Marsh-plus-wrong-call terminal leaves Ishikawa U, accepted: §9.2 "After a wrong call", §13.6;
  A's atoms include the glass's lost-lift outcome and the bar staff's fallback topic, and D's the glass's
  lost-lift outcome and the steward's fallback topic). B, A and C run in full (about a second each); D's
  reachable state space exceeds 2^24 states, which overflows the walk's `Set`, so D is always sampled (3000 seeded walks; 200000 with `DEDUCTION_FULL=1`, `social-deduction-eval.test.mjs:513,587`). The plan states are checked by name in the "plan state" test (`:339`). For every fixture the same walk records the table of (`decidedBy`, direction) over every step at which
  a suspect turns decidable; each value seen must occur both ways, except the one-way pairs the test lists
  (B: `count` only clears; risk 18).
- Malformed data: `evalRule` and `truth` throw on a rule that fails `validateRule`; a fact with an
  undeclared suspect, clue or slot is left out of `cellsOf`.
- `gradeVerdict`: the four outcomes, and `clear` with kind `none` on a guilty suspect is `missed_guilty`.
  `grade`: `null` is graded as clear; `counts` has the six keys of §5.1.
- Stated count (`guiltyCount`): a case with `guiltyCount` 1 where one suspect is T clears the two still U
  (`decidedBy: 'count'`, `byCount` `[{ clue: null, how: 'guiltyCount' }]`, `matched: null`); a case where
  `G + O = k` makes the open ones guilty; a case where the count decides nobody leaves U; `guiltyCount` 0
  clears everyone open; `truth()` is unchanged by it. The soundness sweep runs these cases too. These are
  `conformance.json` cases with a case-level `guiltyCount` inside `deduction`, so both ports agree.
- `heldFromGlobals`: only `true` counts (not `"true"`, not 1).
- Purity: the module source contains no `window`, `document`, `import` or `Math.random`.

### 11.2 Ink tags (`social-tag-processor-deduction.test.mjs`, P10-G)

- `#grant_fact:x` **with the runtime stub installed** calls `deductionRuntime.grantFact('x', { source:
  'ink', npcId })` once, with the conversation's `npcId`, and imports nothing. **Without it**, it calls the stubbed `window.applyActions` with
  `[{ type: 'grant_fact', fact: 'x' }]` and `{ source: 'ink', npcId }` once, and imports nothing (no new static
  import of `apply-actions.js`); "Noted" toasts on a grant, nothing on a repeat; an unknown fact warns
  and writes nothing.
- `#verdict:accuse` with `npcId` set calls `recordVerdict(npcId, 'guilty', 'accuse', ...)`;
  `#verdict:report:s2` and `#verdict:accuse:s2` name `s2`. `#verdict:trust` with `npcId` calls
  `recordVerdict(npcId, 'clear', 'trust', ...)`; `#verdict:trust:s2` names `s2`; `#verdict:accuse` still
  passes `'guilty'`; a flushed reply carrying `#verdict:trust:s2` calls it once (the state-tag list already
  matches `verdict:*`).
- `#verdict_close` calls `close`; `#deduction_favour` and `#deduction_favour:s3` call `doFavour`.
- Two tags on one line (`#verdict:report:s2 #verdict_close`) run in order.
- Without `window.deductionRuntime`: each verdict tag warns and does nothing else.
- No new case awaits: in `#grant_fact:x #set_global:y:true`, `y` is set in the same tick as the call
  (with the runtime installed and without it).
- `chat-helpers.js` has no new top-level import (read the file text); `social-tag-processor`,
  `global-sync-declared`, `portrait-variants` and `engine-fixes-round3` still pass unchanged, as does
  every other `test/js` file that names `chat-helpers.js` (`grep -rlF 'chat-helpers.js' test/js` at build
  time; the report lists them).
- The pending-reply flush (§5.3): `splitReplyTags` from `person-chat-pending-reply.js` puts `grant_fact`,
  `verdict:*`, `verdict_close` and `deduction_favour` among the state tags; a reply carrying
  `#verdict:report:s2 #verdict_close` flushed on chat close calls the stub's `recordVerdict` and then
  `close()` exactly once (when the debrief opens is the runtime's idle wait, tested in P10-U1); a flushed
  `#deduction_favour` runs once and not again when the reply is later shown, driven through the
  method-lifting harness of `test/js/person-chat-pending-reply.test.mjs` over `person-chat-minigame.js`'s
  `_flushPendingReply` and `_stateTagsApplied` handling.

### 11.3 Triggers, actions, runtime

`social-scenario-triggers.test.mjs` (P10-D):

- Not installed (T2, triggers half): no `triggers` key, or an empty array, and the installer returns
  `null` (§4.10); no listener, no `window` write, no global write, no DOM node, no `import()`;
  `window.scenarioTriggers` stays `undefined`. Importing the module does nothing (T3). The gate pin on
  the two install calls in `core/game.js` is T9, owned by P10-U1.
- Nothing fires before `game_loaded`. Saved-inventory restores (a seeded first load included) emit
  `item_picked_up` **before** `game_loaded`, with `roomId` null, so they never reach a trigger and need no
  ignore entry; a restored notes item emits nothing. After `game_loaded` come the engine's notepad add (every
  load with a game id) and, only when `playerInventory` is absent, the client's start-items fallback. The
  ignore map's start-item part is built only from `startItemsInInventory`, and not at all when
  `gameScenario.playerInventory` is an array. Notepad cases: with a game id and `playerInventory` an array,
  an `item_picked_up:notepad` after `game_loaded` runs no `item_picked_up:*` or `item_picked_up:notepad`
  trigger and writes no `trig_fired:<id>`; with no game id there is no notepad entry. Start-item cases: with
  `startItemsInInventory` holding `{ type: 'id_badge', id: 'x' }` and no `playerInventory` key, an
  `item_picked_up:id_badge { itemId: 'x' }` emitted after `game_loaded` (the fallback branch's add) runs no
  trigger and `trig_fired:<id>` is not written; a second pickup of x, and a pickup of any other id, run as
  usual. With `playerInventory: []` beside start items the start-item part is empty (the notepad entry stays). With `playerInventory` holding
  `{ type: 'id_badge', id: 'x' }`, the restore's `item_picked_up` is emitted **before** `game_loaded` and
  runs no trigger (nothing is listening), and a real pickup of x after `game_loaded` fires (no stale map
  entry swallows it). A reload with a saved inventory holding an id-less item, then a second real pickup of
  an item of that type after `game_loaded`, fires. Two triggers (`item_picked_up:key` and
  `item_picked_up:*`) on one start-item pickup: neither fires (the payload is in the module's `WeakSet`);
  an id-less start-item key is matched by its derived `keyId`; two start items of one type with no `id`,
  `opens_lock` or `key_id` (`itemId: undefined`) are both dropped, and a third, real pickup fires; a
  trigger whose `where` does not match the payload still takes it off the map, so a later real pickup of
  that id fires.
- The map follows the restore's skip rules (§5.2): with `startItemsInInventory` holding a `notepad`, a
  `notes` item with no id and an entry that duplicates an item already in `window.inventory.items` at
  arming, the map has none of them, so a real `item_picked_up:notes { itemId: undefined }` after
  `game_loaded` fires; with no `breakEscapeConfig.gameId` no map is built and the first real pickup after
  `game_loaded` fires.
- A matching event runs the actions once; a second identical event does nothing with `once` (default)
  and runs again with `once: false`.
- `where` mismatch, `condition` false: nothing runs, nothing marked fired. `condition` uses the strict
  `evaluateActionCondition` (`||` works; a malformed condition is false and runs nothing).
- The fired id is written as `trig_fired:<id>` (`true`) with `deferEmit`, one key per write, and no
  `global_variable_changed:trig_fired:<id>` event reaches a `global_variable_changed:*` trigger.
- A `once: false` trigger whose action emits its own event runs once per outside event (re-entrancy).
- A trailing `*` pattern matches by prefix.
- A `trig_fired:<id>` saved as `true` suppresses a `once` trigger after a "reload" (a new install over the
  same globals).
- A second install adds no listener (the first is uninstalled).
- Actions run through `window.applyActions` (the stub passed in); the module has no static import of
  `apply-actions.js`.

`social-apply-actions-deduction.test.mjs` (P10-E), on a bootstrap-shaped scenario (no room `npcs`):

- Each deduction type with a stub runtime: the right method and arguments.
- Action key table (D2): each of the seven new types (`verdict`, `verdict_close`, `grant_facts`,
  `deduction_tamper`, `fail_mission`, `reveal_hostiles`, `lose_ally`) has its row in
  `scripts/action_key_table.json`, added in the same commit as its `case` label; this is proved by
  `test/js/action-key-table.test.mjs` staying green, which fails on a case label with no row.
- No new `remove_item` case: `apply-actions.js` still has exactly one `case 'remove_item'`, and the
  existing `remove_item` tests stay green (every `test/js` file that names it, grep at build time). A
  favour test (below) asserts the unchanged action is called with the key `item`.
- `fail_mission`: `mission_failed` written as the reason string; no overlay is created.
- `reveal_hostiles { npcs }`: `setNPCVisible(id, true)` for each id, then one `npc_became_hostile
  { npcId }` event per id, then exactly one call to the stubbed `stateSync.requestSoon` after the last
  reveal (two ids, one call); no `setNPCHostile` call and no runtime call; the action has no `room` key.
- `lose_ally`: the global set; `walkNPCOut(npc, {})` when the NPC is registered and the method exists,
  otherwise `setNPCVisible(npc, false)`; no `removeNpcFromScene` call; `leave: false` skips the leaving.
- `set_global` still emits on every call, same value or not (back-compat item 1); `at` and `cost` keys
  are ignored by every type.
- `verdict`: `{ type: 'verdict', suspect: 's1', value: 'clear' }` calls `('s1', 'clear', 'trust')`;
  `{ ..., kind: 'trust' }` the same; no value or kind gives `('guilty', 'act')`.
- `grant_facts { facts, place }`: each fact through `grantFact` with no per-fact toast, then one toast
  titled "Case file", "Noted: <n> clues from <place>" ("Noted: 1 clue from <place>" for one; "Noted: 1 clue" and "Noted: <n> clues" with no `place`), counting only facts not held before; nothing new
  held, no toast.
- `deduction_tamper` passes `emptyText` to the stub's `tamper`.
- The route form: `{ type: 'grant_fact', route: 1 }` run with `{ source: 'object_interact', objectId:
  'o1' }` calls the stub runtime's `claimRoute` once with those options unread and `1`, and calls
  `grantFact` not at all; `{ type: 'grant_facts', facts: ['plain_1'], place: 'desk', route: 0 }` calls
  `claimRoute(options, 0)` and still grants `plain_1` through `grantFact` with its batch toast; with no
  runtime installed (`window.deductionRuntime` undefined) the route claim logs once and claims nothing,
  and throws nothing, a `grant_fact` route form grants nothing, and `grant_facts` still grants its listed
  `facts` through `grantFact` with the batch toast; a `grant_fact` with a `fact` and no `route` takes today's path unchanged.
- `confirm_action` with `confirmLabel` and `cancelLabel`: both reach the stubbed `gameConfirm`; without
  them its defaults are used. This is the existing behaviour (with `closeX: true`); the case is a
  regression check, not new code.
- Every `test/js` file that names `systems/apply-actions.js` still passes unchanged (`grep -rlF
  'systems/apply-actions.js' test/js` at build time; the report lists them), and the module gains no new
  static import (T4).

`social-influence-chat-binding.test.mjs` (P10-I1), with `person-chat-minigame.js` and
`phone-chat-minigame.js`'s `_beginSocialRun` lifted as in `person-chat-pending-reply.test.mjs`:

- For a social character, `bindInfluenceExternals` is called once on the engine passed to `trackTurns`,
  with `npcId`, `characterId`, `channel` (`'person'` or `'phone'`) and the run id; not for a non-social NPC;
  not in a phone chat with `params.pretextCallId` set.
- In a person chat and in a phone chat, `~ se_influence(-15, "pressed")` lowers the character's influence
  global by 15; a reload replay of the same turns does not charge twice.

`social-deduction-runtime.test.mjs` (P10-U1), on fixtures B's, A's and D's data:

- Not installed without `social.deduction` (T2, runtime half): with `social` absent, `social: {}` or no
  `deduction` object, the installer returns `null` (§4.10); `window.deductionRuntime` stays `undefined`;
  zero listeners on the recording dispatcher, zero added `window` keys, zero `writeGlobal` calls and zero
  DOM nodes (no announcement nodes); the same with a saved game whose globals lack every new name. T3:
  importing each new module in a bare context changes nothing (no `window`, DOM or dispatcher change). T9:
  the two install calls in `core/game.js` are lifted and evaluated against the gate cases §4.10 lists.
  A second install uninstalls the first.
- `recordVerdict` refusals: not a suspect, kind not allowed, closed, already judged, `accuse` or `act`
  under `when: "final"`.
- Under `final`, several `report` verdicts are recorded before the close, and none is graded until then.
- Reveal now: the outcome global, the toast, the outcome list and the per-suspect list run once; a second
  verdict changes nothing; `wrongCount` and `escalation` at 2. Reveal end: no outcome global until close.
- `at` overrides: an `at: "verdict"` action runs at the verdict under `reveal: "end"`; an `at: "close"`
  action waits under `reveal: "now"`.
- **Against the route stub** (P10-S1's `route-stub.mjs`, §5.14's answer shapes). The runtime never runs a
  deduction action list itself: every verdict, close, retry, favour and Finish is one request, and the
  stub's answer drives what follows. Grading, stake timing, escalation and task order are the server's and
  are tested in Rails (§11.9); here the tests check that the runtime sends the right request and applies
  the answer.
- Verdicts: the local refusals (unknown suspect, case closed, verdict given) send nothing; otherwise one
  `deduction/verdict` request; on `recorded`, the mark is locked, the effects run in order with
  `ded_ran:<token>` written as each starts (an effect whose token is marked is skipped), and the toast
  matches `reveal` ("Right call: …" from the answer's `outcome` and `truth` under `"now"`, "Verdict
  recorded: …" under `"end"`). `ded_pv:<s>` is written before the request and cleared by the answer.
- Server writes: a verdict answer's `serverGlobals` reach `gameState.globalVariables` (through
  `applyServerWrites` with the `clientTs` taken at dispatch) before `recordVerdict` resolves; the same for
  a stored replay; a late answer does not overwrite a newer sync's value.
- One ordered queue: a verdict stub that answers late, then `close()` (and, separately, a `verdict`
  action then `verdict_close` in one action list, fixture C's exit-phone shape): the close request is
  sent only after the verdict's answer; with the verdict failing, the board's close refuses with
  "Couldn't reach the case file. Try again." and an ink close stays as `ded_pc`; on `game_loaded` with
  `ded_pf`, `ded_pr`, `ded_pv` and `ded_pc` all saved, the requests go in that order.
- Repeats: a queued verdict whose retry gets a replay (`recorded: true`) runs its unmarked effects once;
  one that gets "verdict already given" clears `ded_pv:<s>` and shows the mark from the answer's `case`.
- Tamper replay: an effect holding `deduction_tamper` whose mark has not synced, then a reload: the
  bootstrap replays it and one fact fades, not two; the effect runs only after `syncConfirmed()`; a reload between the mark's sync and the fade's delta runs it zero times, never twice (at most once, the chosen direction).
- Ink waits: a `#verdict` tag awaits the request; a stub answer after 300 ms lets the next line read the
  `serverGlobals` value; a stub that never answers releases the tag at 5 s, keeps `ded_pv:<s>`, toasts the
  "noted" line, and files the verdict after the next successful sync (one request, not two).
- Cells: `grantFact` on a cell id with no entry calls `claimCell` and returns `{ granted: false, pending:
  true }`; on `granted` the entry is merged and `se_intel_<id>`, the note and `intel_collected` follow as
  for any fact (the merge through `applyActions([{ type: 'grant_fact', fact, entry }])`); a refused
  claim logs and grants nothing; `ded_pf:<fact>` is written before the request, cleared by any answer,
  and retried after a reload that came before the answer. One case per row of §5.5's claim options table
  (`npc`, `object` with `objectId`, `timer`, `trigger`, `osint`, `mail`), each sending its `{ via, id }`;
  a `deduction_server` effect's `grant_fact` with `entry` sends no claim. A non-cell fact, and every fact in a scenario with no skeleton, takes the old path unchanged.
- Route claims: `claimRoute({ source: 'trigger:t1' }, 2)` writes `ded_pr:trigger:t1:2` with the value
  `{ via: 'trigger', id: 't1', n: 2 }` before the request (a trigger id holding `:`, `t:1`, is saved and
  resent from that value as `{ via: 'trigger', id: 't:1', n: 2 }` after a reload),
  posts `deduction/fact { via: 'trigger', id: 't1', n: 2 }` with no `fact`, and on `granted` runs
  `applyActions([{ type: 'grant_fact', fact, entry }])` for each entry of the answer's `facts` (two
  entries, two grants); a refused answer (`granted: false`) grants nothing, logs, and clears the entry; a
  network failure or a 5xx keeps it, and a reload sends it again once; a close queued behind it waits for
  its answer. Options that map to no claim row (`{ source: 'event_mapping' }`, `{ source:
  'object_interact' }` with no `objectId`) log once, write nothing and post nothing. One case per claimable
  row (`object`, `timer`, `trigger`), each sending its `{ via, id, n }` from the one mapping `grantFact`
  uses.
- The `inventory.js` hunk, against a stubbed `fetch` answering the add: in a case, the ids of the
  answer's `facts` map are granted even when the item sent carries no `revealsFacts` (two ids, two
  `grantFact` calls), on each of the four call paths (keys, notes, a reward note, the general path); the
  answer's `serverGlobals` reach the stubbed `stateSync.applyServerWrites` once with the request's
  `clientTs`. In a scenario without a case (`test_simple_success`'s bootstrap, no runtime installed), the
  list of `applyActions` and `grantFact` calls for a key, a note and a general item carrying
  `revealsFacts`, and for a reward note, equals a spy recording saved at the packet's base hash before
  its first edit (`test/js/fixtures/social_deduction/inventory-noncase-calls.json`), and
  `applyServerWrites` is not called (invariant 6, live-code side).
- The `api-client.js` and `flag-station-minigame.js` hunks, against a stubbed `fetch`: a case `feedPost`
  answer and a case `submit_flag` answer, each carrying `serverGlobals`, reach the stubbed
  `stateSync.applyServerWrites` once with the `clientTs` taken at dispatch; with no runtime installed, an
  answer without server writes makes no `applyServerWrites` call and `stateSync.nextClientTs` is not
  called.
- `setMark`: persists to `ded_mark:<suspect>` and syncs that one key; returns `{ ok: false }` and changes
  nothing after that suspect's verdict (a KO included) or after close. `submitFinal`: refused without a
  request when `final` is not allowed, the case is closed, `requireGlobal` is false or `requiresAll` is
  unmet; otherwise `reconcileKOs`, then one `deduction/close` carrying a `final` verdict from each mark
  (undecided as clear) and the KO list, and one `showView` call on the stub board. `getState`: `{ case,
  truth, held, decidable }` with ids only, and `truth` null until the case view says disclosed.
- `reconcileKOs`: with a stub `npcHostileSystem.isNPCKO`, each KO'd suspect with no verdict gets one `ko`
  verdict, with no `npc_ko` emitted; a suspect already decided and a non-suspect get nothing; a second call
  posts nothing. `close()` and `submitFinal()` call it before their request, whose KO list holds its
  suspects; `getState()` calls it first.
- No truth before disclosure (T10): with a spy on the evaluator module, no runtime path calls `truth`,
  `grade`, `gradeVerdict`, `settlingFacts` or `deciders` until a reveal has been merged.
- The debrief opens once (`openDebrief`): `showView` on the current deduction board when there is one,
  otherwise a launch after the idle wait; never twice; the flag clears when the board closes.
- No auto-close: every suspect with a verdict shows `closeHint` once and leaves the case open.
- Close: one `deduction/close` request; with a stub answer that discloses, the reveal is merged (the cells
  join `intelFacts`, the stored results join `social.deduction`) and the debrief opens through
  `openDebrief()` (with the stub board current: one `showView`; from a stub chat that is open: no launch
  until it closes, and a tag after `#verdict_close` on the same line still sees the chat's NPC id); with
  `retry: "due"`, the panel shows and nothing outcome-based is in the browser. A close from ink writes
  `ded_pc` before the request and is retried after a failure.
- Retry: "Try again" sends `{ choice: "retry" }`, unlocks the final marks and calls `showView('board')`
  once; "See the debrief" (and Close or Esc on the panel) sends `{ choice: "decline" }` and shows the
  debrief from the answer's reveal. A "reload" with the stub case view at `retry: "due"` reopens the panel;
  at `used` it reopens the debrief. A board opened with no `view` while the retry is due opens on the
  panel, and its footer has no "View the debrief" until the retry is resolved.
- Finish: step 0 (`window.endingCheck` stubbed) asks only when the close answer's `finishEnds` is true and
  `needsAnswer()` is true; "Keep going" sends nothing, gives movement and the guard back and toasts the
  step 0 line; otherwise one `syncConfirmed()`, then one `deduction/finish` with `endingConfirmed`, then
  the effects in two groups (`collected`, then `onClose`). `settled: false` toasts the "could not be closed
  yet" line and leaves the debrief and Finish on offer; a second call while one is running returns at once
  (`finishing`); movement is disabled from the call and given back on every path.
- The debrief launch goes through the registry (S24): with a stub `minigame-registry.js`, `openDebrief()`
  calls `startRegisteredMinigame('case-file', { minigameData: { mode: 'deduction' } }, { view })`; the
  ending-check overlay present in the DOM counts as busy for the idle wait.
- The view closes the overlay before calling `finishDebrief()` and does not await it.
- Movement and the success screen: with a stub answer carrying `serverMissionConcluded` and a stub success
  screen that opens after 1 s idle, movement is given back right after the effects run, so the screen
  saves `false`; the runtime restores only the value it found. With a credits global in the answer's
  `serverGlobals`, movement stays held until the stub `BondVisualiser.isOpen()` turns true, and is given
  back after 10 s if it never does.
- The debrief and the credits visualiser: with a closed, unfinished case and a concluded game both set on
  load, the debrief opens only after `BondVisualiser.isOpen()` turns false.
- Reload: `deductionEffects` in the bootstrap run once on `game_loaded` (a stub `reveal_hostiles` is called
  once; after its `ded_ran:<token>` is set, a second load does not call it again); `ded_pv`, `ded_pf`,
  `ded_pr` and `ded_pc` entries are sent again once.
- Failed requests: close, retry, favour and Finish that fail leave the stub case view unchanged and show
  "Couldn't reach the case file. Try again." (Finish: the "could not be closed yet" line).
- The debrief's idle wait: with a fake clock and a 250 ms poll, `openDebrief()` launches only after 1 s of
  continuous idle (a minigame that opens at 600 ms and closes at 700 ms restarts the second); with a stub
  `npcManager._delayedMappings` holding a pending entry it does not launch until the entry is gone and a
  further second of idle has passed (a stub phone launch 500 ms after the entry is removed finds no board
  to end).
- A concluded mission with the case closed and not finished: with `breakEscapeConfig.missionConcludedAt`
  set and a stub `BondVisualiser.isOpen()` that stays true, `game_loaded` makes no board launch and no idle
  wait, and one `deduction/finish` with no `endingCheck.confirm` call; the same with the mission unconcluded
  waits on the visualiser as before; a `mission_concluded` event while the case is closed and not finished
  sends one Finish; a second `mission_concluded` or `game_loaded` sends none while it runs or after it
  settled; a concluded mission with the case open sends nothing and launches nothing.
- A concluded-mission Finish that fails (W0R2-1): a stub `deduction/finish` that rejects once and then
  answers `settled: true` gives two requests, the second 30 s later on a fake clock (or on a dispatched
  `online`), and no toast; an answer with `settled: false` is retried the same way; no further request
  after `settled: true` or after uninstall. A due retry in a concluded mission calls
  `declineRetry({ show: false })`: one `deduction/retry` decline, no `showView` and no launch.
- A credits entry's conclusion (no `mission_concluded`, no `missionConcludedAt`): with the case closed,
  disclosed and not finished, a fake clock and a stub `BondVisualiser` whose `isOpen()` and `isMissionOver()`
  turn true at 600 ms gives one `deduction/finish` (step 0 skipped) and no board launch, both while
  `openDebrief()` is waiting and after a Keep going with nothing waiting; `isOpen()` true with
  `isMissionOver()` false keeps the idle wait and sends nothing; with the case view's `retry` `due`, one
  `deduction/retry` `{ choice: "decline" }` with no `showView` and no launch, then one `deduction/finish`;
  the poll stops after Finish settles and on `uninstall()`.
- Kind `none` at close: under `reveal: "end"` with `verdicts.allowed: ["final"]`, an unnamed suspect gets
  `{ value: 'clear', kind: 'none' }` stored (not refused), no "Verdict recorded" toast, and its
  `decidedAtVerdict`, `deciders`, `settling` and `byCount` from the close; a direct `recordVerdict` call
  with kind `none` and no `fromClose` returns `{ recorded: false, reason: 'kind' }`; a guilty suspect
  decided at close and left unnamed gets the "worked out but not named" line.
- Conclusion gates (success-screen ending): an `onClose` `set_global` whose global the conclusion aim's
  `concludeRequires.globals` names is written and synced before the last conclusion task is called, and is
  not run again in step 4; with the gate sync stubbed to return `false`, the first Finish calls no
  conclusion-aim task and toasts "could not be closed yet", and the re-run calls the conclusion task the
  first run held back (one call, which the stubbed server concludes on); a `skipTask` of a conclusion task
  (with the stubbed server's `warning`) triggers the check too. The gate `set_global`s, their sync and the
  pre-check run after every task outside the conclusion aim has been called and immediately before the
  first conclusion-aim task: with a `concludeRequires.tasksCompleted` gate naming an `onClose` task in
  another aim (DL22's ⚠️ shape), the first Finish calls that task, passes the pre-check, calls the
  conclusion task and concludes, with no "could not be closed yet" toast. With a credits ending, no gate
  `set_global` is run in step 3 (it runs in step 4), and there is no gate pre-check or post-check: a
  credits ending whose `concludeRequires.globals` names a global that `onClose`'s own `set_global` sets
  (DL22's ⚠️) reaches step 4 on the first Finish, the global is written there, the stub credits trigger
  fires, and no "could not be closed yet" toast shows.
- Inventory guard: from the Finish call until step 4 ends, `window.deductionRuntime.blockingInventory` is
  true and `inventoryBlockedByForcedMinigame()` (the real `systems/forced-minigame-guard.js`) returns true
  with no current minigame; false again on every exit path; `forced-minigame-guard.test.mjs` unchanged and
  green.
- `trust` (`when: "anytime"`): on an innocent under `reveal: "end"` it is `right_clear`, an `onRightClear`
  action with `at: "verdict"` writes its global at the verdict, and a stub timer with that `cancelOnGlobal`
  is cancelled; on a guilty suspect it is `missed_guilty`, runs `onMissedGuilty` on its timing, leaves
  `wrongCount` at 0 and runs no escalation step; trust then accuse on the same suspect: the second is
  refused; trust under `when: "final"` is refused and writes nothing; `('clear', 'act')` and
  `('guilty', 'trust')` are refused; `submitFinal` still records `clear` with kind `final` (regression);
  the mark is `clear` and locked after a trust verdict.
- Under `reveal: "end"` each recorded verdict toasts "Verdict recorded: <name>, <kind word>. …" (the
  case's `strings.verdictRecorded` when set) and announces it; nothing else about the outcome shows.
- `markSeen()`: writes `ded_seen:<fact>` `true` for each held clue fact not already marked, through
  `writeGlobal`, one key per write and nothing for a fact already seen; `getState().state` reads them back
  after a "reload".
- Announcements: install creates one `role="status"` / `aria-live="polite"` node and one `role="alert"`
  node, uninstall removes both, a second install leaves one of each; every runtime toast also sets the
  matching node's text (the first-punch and close-failure toasts in the alert node, type `warning`, 10 s).
- Every runtime string comes from `deductionStrings(deduction.strings)`; the tamper toast reads `tamperText`
  and the close hint `closeHint` when the case sets them, else the §6.3 Text.

`social-deduction-runtime-events.test.mjs` (P10-U2):

- KO: `npc_ko` for a suspect records `ko` under `anytime` and under `final` (judged at the close);
  ignored for a non-suspect; the first `npc_attacked:<s>` with `wasFriendly` toasts once (with the strict
  line in a strict case); the `game_loaded` and `room_entered` listeners call P10-U1's `reconcileKOs` (its
  own behaviour and its close and submit calls are tested in U1's file), so a suspect `isNPCKO` reports gets
  its verdict on each, with no `npc_ko` emitted at all
  (the stubbed reload is silent, as the engine's `restoreHostility` and `redropPending` are).
- Tamper: fades the first unheld, unfaded fact; returns null when none (toasting `emptyText` when given,
  nothing otherwise); after close, recorded and nothing else. The default toast (type `warning`) names the
  faded fact's suspect and slot label; `tamperText` or the action's `text` replaces it. Each fact of the
  list already held when it runs goes into `ded_saved:<fact>` (`true`) once.
- Favour: removes the favour item at once, while the stub chat is still open, by calling the unchanged
  action with `{ type: 'remove_item', item: '<favour item id>' }` through the stubbed `window.applyActions`
  (the key is `item`; no `now`, `wait`, `text` or `keepalive` key), grants every
  cell with one batch toast ("Noted: <n> clues from <name>'s favour", "Noted: 1 clue from <name>'s favour" for one), records it, runs `reward` for any
  suspect and `onBackfire` only for a guilty suspect, each only once (a second `doFavour` runs neither); a "reload" with the favour recorded and the item restored re-removes it
  when the restore's `item_picked_up` for that id arrives (not on install), through the runtime's own
  `item_picked_up:*` listener with no `triggers` block in the scenario, again with the key `item`. The
  favour is recorded in the server's case view (`favours`); the runtime sends one `deduction/favour` and
  runs the answer's effects with the `remove_item` first. A favour stays on offer after a non-KO verdict on its suspect (`doFavour` checks no verdict).
- Nudge: one toast per suspect when it first becomes decidable, carrying the how line ("Check the counts."
  for `decidedBy` `count`, "Check what's on their card." for `card`) as one message, and "Check your mark
  against the profiles." after it when the suspect is already marked; `deduction_decidable_<s>` written
  true with it; none of these with `nudge: false` (and no `deduction_decidable_<s>` write); none for a
  suspect who already has a verdict (a KO'd suspect becoming decidable through a later grant) and none
  after close. A nudge due while a chat is open writes `deduction_decidable_<s>` and sets `ded_nudged:<s>` to `"pending"` at
  once and holds only the toast until the chat closes, when it sets `ded_nudged:<s>` to `true` and shows
  the toast; a "reload" with one `"pending"` shows it on `game_loaded` (there is no separate list of
  pending nudges).
- Every write goes through `writeGlobal` and sends one key (the delta-sync check, §4.5 and
  `docs/achitechture/SYNC_DELTAS_PLAN.md` §11): the node test of the code that builds each write (the
  runtime's state writer, in `social-deduction-runtime.test.mjs`) asserts, with a recording `writeGlobal`
  and a `stateSync` stub, that one verdict, mark, favour, nudge, tamper, seen, saved or ran-token write
  is one `writeGlobal(name, value)` call and one changed key, each value a scalar, a short string or a
  small record of ids only. For six suspects and the largest fixture's cell facts, with every list full,
  the count of `ded_*` globals is bounded by suspects and facts, and the largest single value stays tens
  of bytes. The case record never travels in a sync body (the server ignores a `deduction` key there).
  The same assertion for the triggers module (`social-scenario-triggers.test.mjs`): one `trig_fired:<id>`
  write per firing. No test reads a `deduction_state` or `scenario_triggers_fired` global; the
  `deduction_state` name is absent from every written key.

### 11.4 The board

`social-deduction-board-model.test.mjs` (P10-H1): cells in fact order; `hidden`, `shown`, `destroyed`;
`recovered`; count lines with "found" (default and authored `countLine`); the stakes line for each
rigidity and for `hidden`; `canSubmit` only under §6.6; `submitBlockedBy`; a KO'd suspect locked and
counted as marked; the stakes-line score suffix only when `stakes.scoreLine` is true (absent on fixture
B's data, which has `solvedTask` under `completion` scoring); a hidden or destroyed cell carries no clue,
label or marked flag; `nudge` false for a judged suspect and after close; the debrief model's `why` on
every card (a matched clause for a guilty suspect, the threshold's marked count and labels, each failing
clause for a clear one, the absence clue for a negative clause), `notRuledOut`, `alreadyHeld` (including a
missed guilty decided at close), `settling` with the authored `place` of the first route not destroyed
(and, for an `npc` route, the person's name) and **no raw id anywhere in the model's text**, `byCount` with
its `how` and the matching §6.3 line (count 1, count 2, more than two, pigeonhole, forced marked cells),
`early` and its line, "Not named", marks and reasons, the five no-blame cases in their order ("acted
early" replacing "all right" when a right call was a guess), `summary.reasonedClears` and
`summary.early`; the truth line in the §6.3 form; the retry model names no suspect. The engine
strings of §6.3 contain none of the banned terms (§3.11), and every string the model and view produce is a
§6.3 row or authored data. Also, on the board model:

- `progress` (`found`, `total`) and per suspect `found`, `total`, `destroyed`, with the §6.3 progress
  lines (" <k> evidence destroyed." only when k > 0); `isNew` true for a shown cell with no
  `ded_seen:<fact>` global and false once seen; `recovered` on a faded fact now held, with "<label>
  (recovered)" and its aria text.
- `counts` grouped by slot under "Clues in this case (guilty or not)", with "Found: <names>.", "Found:
  none yet." and " (all found)"; an authored `countLine` replaces only the first part.
- `remainingBySlot` from public cells and counts only ("Still hidden here: 2 clues, both Dr Okafor's. Not
  yet found: brass key, 1 notebook." on A's data), and a slot with nothing hidden left out.
- `footerLine`: `closeRoute` while some suspect has no verdict, then `closeHint`, null when closed;
  `clearsByDefault` true exactly when `allowed` has neither `trust` nor `final`, with "Leaving someone
  unnamed clears them."
- Profiles: `parts` null without authored `parts`; an `any` and an `all` render their §6.3 forms; the
  fixed line above the profiles; with attacks on and `ko` allowed, the knockout line from the start.
- `nudgeHow`: `count` or `card` when `nudge` is true, null when it is false; no how string contains a
  verdict noun, a profile label, "guilty", "clear" or "innocent".
- The final-call panel: "Anyone still Undecided will be cleared." and the stakes line whenever a mark is
  Undecided; "You are guessing on: <names>." or "Every mark rests on the evidence." only with the nudge on.
- A locked mark reads "Verdict given: <noun> (<kind word>)"; a trust verdict reads "Verdict: Not a
  cultist (vouched for)"; an early clear verdict gives the clear early line.
- With the action nouns on B's data (`verdictNoun: { "guilty": "Refer to HR", "clear": "No further
  action" }`): the mark buttons, the mark confirmations ("Marked <name>: Refer to HR (Insider).", "Marked
  <name>: No further action.", "Marked <name>: Undecided."), the verdict line, the truth line ("The
  evidence says: Refer to HR (matched the profile)", B having one profile) and "Your note" read as §6.3
  gives them.
- With fixture A's `strings` each of the eleven overridable rows of §6.3 returns A's text, and every other
  row is byte-identical to `deductionStrings({})`; strict with `retry: 1` gives the Text stakes line even
  when `strings.stakesStrict` is set; an override's `<name>` and `<kind word>` are filled as in the Text;
  an unknown key is ignored. The test counts the eleven keys, so a new overridable row updates it.

On the debrief model:

- `notes`: a note shows only when its condition holds at close, on its own suspect's card, never on
  another; a condition on `deduction_outcome_<s>` (`globalVars.deduction_outcome_ded_b_lindqvist ===
  'wrong_guilty'`) works, because the close writes outcomes first.
- `otherProfile` on a `right_guilty` card whose marked profile differs from the truth's, with "Right call,
  but they matched <truth>, not <marked>."; null otherwise.
- `settling` and `notRuledOut` entries carry `closed: true` when the place's route had closed by its
  `closedBy` global (A's Ishikawa after a wrong call on Delacroix, through `a_lodge_suspicious`), with
  "That route had closed after a wrong call."; a faded route shows "Evidence destroyed" instead.
- `saved`: "Saved before the stop: <label>, from <place>." for each fact with a true `ded_saved:<fact>`.
- The early right call: "Right call, made before the evidence settled it. <label>, from <place>, would
  have."; the summary row with `rightGuilty`, `guiltyTotal`, `wrongGuilty`, `rightClear`, and the early
  clause only when `early` > 0.
- Threshold `why` lines on A's data: Venn "no marked clues, and no room for 3 more", Ishikawa "1 marked clue (<label>), and no
  room for <n> more".
- Count lines in the colon form for count 1, count 2 and above two; the pigeonhole line; the
  "This would have ruled them out: <label>, from <place>." line.
- The verdict's moment: on A's data (`when: "anytime"`), an early wrong accusation of Delacroix at H, then
  the badge log granted after it; the card's settling line, `alreadyHeld` and `byCount` are those the
  server stored at the verdict and sent in the reveal, unchanged by the later grants and by a "reload"; a
  kind `none` card uses the ids stored at close.

`social-deduction-board.test.mjs` (jsdom, P10-H2): one card per suspect; every cell's text reads its
state in words; a marked cell shows the word "marked" (or `deduction.markedLabel`) beside a pixel icon element (`icon('<marked icon>')`) and no ✦ or ✗ glyph anywhere in the view's text; the outcome rows carry the tick and cross pixel icons beside their words; mark buttons as a `radiogroup` of `role=radio` with `aria-checked` (not `aria-pressed`, which is not a supported state on a radio); the profile picker after a guilty mark,
the reasons picker after a clear mark; "Verdict given" after a verdict; the nudge line only when on and
decidable; outcomes only when revealed; the final call's confirm with "Go back", registered through `pushLayer(goBack, 'final-confirm')` and
styled with the shared confirm classes, with no × on it, and Esc on it runs Go back and leaves the board
open; the retry panel (no names, "Try again" and "See the debrief"), registered through
`pushLayer(declineRetry, 'retry')`; the shared × and Esc on the retry panel call the stub's `declineRetry()`; "View the debrief" absent while a retry is due; `showView(view)` switches between the three views and the board never re-renders itself after `submitFinal()`, `retryCall()` or `declineRetry()` (the stub runtime calls `showView`); a hidden cell's DOM has no `data-clue` or `data-fact` and no clue label; the debrief's cards with their "Why" lines and Finish; the shared × and Esc on the debrief act as Finish. Every string through `textContent`, and authored strings (labels, places, notes, `closingLine`, `briefText`) through `displayDashes()` first. The header carries one close control, the shared pixel × from `buildCloseControl()` (`.se-overlay-close`), and the view has no text "Close" or "Cancel" button anywhere; `minigame-se-close.test.mjs` stays green with the deduction view loaded. The × and Esc on
the board complete with `success: true`; no `minigame_failed`. The branch is loaded with `import()`;
`intel-board-minigame.js` has no new top-level import; the nine tests that reference it
(`grep -rlF intel-board-minigame.js test/js` at build time, among them `minigame-se-close`,
`minigame-text-crisp-css` and `social-lab-board-gap`) pass unchanged, and the dispatch edit keeps the
`ib-slot-stuck` details element. A suspect card heads with the suspect's NPC headshot (`applyHeadshotBox`
from `utils/npc-headshot.js`, the silhouette when the record has none), then name and role; the static
import of `utils/npc-headshot.js` sits in `deduction-view.js`, which is added to
`social-deduction-board.test.mjs`'s copy list. Also: the × calls the stub's `markSeen()` once and the "New" tags render on `isNew` cells; the nudge's how
line under the nudge line; a debrief note renders through `textContent` under the outcome words; the
counts block is a `<details>` closed below 700 px and open above; the board keeps one live region for the
overlay's life, outside the re-rendered subtree, cleared then set per message; every control has stable
`data-suspect` and `data-control`, and after each rebuild focus returns to the same control; the marks and
the profile picker are radio groups (Tab in, arrow keys move, a roving tabindex), the reasons are native
checkboxes in a fieldset; the confirm panel is a modal dialog that opens with focus on "Go back", and Esc
is "Go back"; a locked mark is text ("Verdict given: …"), not a control. `getTestState().board.deduction`
carries every §6.8 key.

Persistence and the opt-in checks the board packets own (§4.10):

- Marks (P10-H2 with the runtime stub): each mark change writes one global, `ded_mark:<suspect>`, through
  `writeGlobal` and no other key; a second mark on another suspect writes only that suspect's key; the
  mark restores from its global after a reload; there is no `deduction_state` global anywhere.
- T6, the stylesheet check (owner P10-H2): `intel-board-deduction.css` is not linked by the layout, or
  every selector in it starts with the deduction root class, so no existing screen's styling changes. The
  same check reads the file for `border-radius`, shadows, gradients and the name "Source Sans", and finds
  none; text uses `var(--se-font-readable)` and addresses `var(--se-font-address)`, both GNF, at whole-pixel
  sizes; scroll areas carry `.pixel-scroll`; the intro, "Leaving someone unnamed clears them." and the
  stakes line use `.se-notice`; any new text class added to the crisp-text rule in
  `css/minigames-framework.css` passes `minigame-text-crisp-css.test.mjs` with its fringe measurement.
- T4, the starter case (owner P10-W): the `case-file` starter reads `options.mode || data.mode ||
  'recon'`, and the `startMinigame` params for an existing recon case-file (including one with `"mode":
  ""`) deep-equal their values before the change; `view` and `allowSubmit` appear only when authored.

### 11.5 Validator (P10-B, P10-C1, P10-C2a, P10-C2b)

- `validator-social-deduction-eval.test.mjs`: every conformance case through the Ruby port.
- `validator-social-deduction.test.mjs`: the clean fixture (copied into a temp `repo_root` with its
  `ink/`, and `scenario_dir:` pointing at it with its `mission.json`) gives **no issue of any kind**;
  each bad case (§8, a one-change mutation of B or its named small fixture) gives output that includes the
  expected message and no message from any DL rule other than the co-firing ones its column lists; DL6's
  KO-drop mutation, whose statuses are in `conformance.json`; DL6's after-a-wrong-call warning; DL8's `allowEarly` with and without `_why`, a door the
  start keycard opens counted as open, a key loose in an opening room against one in a locked container, a
  code given freely against a gated one (and against the same digits held only in a `VAR`, a tag or a
  longer number, none of which count, §8 *a code given freely*), a container whose own code is free (its contents opening)
  against one that needs work (its contents not opening, even a code inside it), and the single-room warning (fires with two closed rooms, never
  with one); DL15's `_allowTerms`, and a banned word that appears only in a tag id, a knot or divert
  name, a `VAR` name or a comment staying quiet (§8 *ink text*); DL9's cost-global-with-no-gate, the `anytime` wrong-call warning, the
  strict-case ending checks (`when`, credits, the two music entries), `retry` needing `final`, `scoreLine`
  under a non-`tasks` scoring mode (the temp folder's `mission.json`), DL9(h)'s three pieces (conclusion
  header, `headerText` on every credits entry, a neutral ticker or `cyber`), and DL9(i)'s `cost: true`
  global under `reveal: "end"` without `at: "verdict"`; DL10's "Not the <noun>" and a counting `title`; DL12's missing "Not yet" and a close route with no way to the ending; DL20 with the block
  missing; DL16 and DL14 type checks inside `confirm_action.onConfirm` (DL16's case: in
  `social_triggers/good/`, a trigger whose `confirm_action`'s `onConfirm` holds the unknown type
  `grant_fact_all`; DL14's: the B mutation below); DL14's
  `reveal_hostiles` NPC checks, the favour-room warning not firing on the favour itself, and an unknown action
  type in a stakes list. DL16 and DL14 take their known types from `scripts/action_key_table.json`, so
  both accept a table type the plan never names (`add_capture`, `remove_item` in its `item` form) and
  reject a type absent from the table; a test reads the table and fails if either lint keeps a type list
  of its own. Each of these extra cases is either a one-change mutation of B, named here with
  its co-fires, or uses a named small fixture of its own (owned by P10-C2b, its derived sets and co-fires
  written in the fixture's `_why`), because B lacks the pieces:
  - DL12 no way to the ending: drop `onClose`'s `complete_task` from B (no co-fires).
  - DL12 tag after the close: Nair's `send` line gains `#set_global:b_heard_alarm:true` after
    `#verdict_close` (the ⚠️ only); B's own `#verdict_close #exit_conversation` stays quiet.
  - DL12 call on the close: Nair gains an `eventMappings` entry `{ "eventPattern":
    "global_variable_changed:deduction_closed", "conversationMode": "phone-chat", "targetKnot": "<her
    report hub knot>", "delayMs": 600 }` (the ⚠️ only; Nair is a phone NPC, §9.1).
  - DL22 credits race: `strict/` with its conclusion screen changed to the success screen and the
    conclusion gate's `globals` naming the global its credits entries key on (DL22's race error; co-fires
    DL9(e), a strict case's ending not in credits; (may) DL9(h)).
  - DL14 `reveal_hostiles`, NPC shape: add `{ "type": "reveal_hostiles", "npcs": ["ded_b_okoro"] }` to
    B's `onWrongGuilty`; Okoro is neither `initiallyHidden` nor `hostile.startHostile`; expected: DL14's
    "not `initiallyHidden`" and "no `hostile.startHostile`" messages (co-fires: DL9(a), the derived
    rigidity becomes `costly`; not DL9(h), which reads the declared `light`).
  - DL14 action key check on a deduction list: the same action with a `room` key; expected: DL14's
    unknown-key message for `room` beside the two messages above (co-fires as above). The same list with
    `at` and `cost` on an action is quiet (D2: the lint allows those two keys, and only in `social.deduction`
    lists); `at` on an action in `triggers[].actions` or in an eventMapping's `actions` is an unknown key.
  - DL14 `remove_item` and `give_item`: a deduction action `{ "type": "remove_item", "item": "<id>" }` (and
    an `item` array) gives no issue; `{ "type": "remove_item", "itemId": "<id>" }` gives the unknown-key
    message for `itemId` and the missing-key message for `item`; a `give_item` in a deduction list and in a
    trigger's `actions` is a DL14 error (the server strips a `give_item`'s item, so these lists are not on its
    paths).
  - DL14 solved task: an ink `#complete_task:<solvedTask>`, a mapping `completeTask`, a `taskOnKO` and a
    `complete_task` action each naming `stakes.solvedTask` is a DL14 error; the same four naming another
    task are quiet; only the runtime completes the solved task.
  - DL30, a cell the server can neither earn nor check (P10-C2a, error): bad cases, each a one-change
    mutation of B: a cell whose only grant is a trigger, an ink `#grant_fact` or a `grant_fact` action
    that its `routes` do not declare (the error names the grant); a cell with no route at all (`"routes":
    []`, no favour, no award); a cell whose only route is a `trigger` on the pickup of an item that only a
    KO frees (room none); a cell whose only award is the `revealsFacts` of a timer's `give_item` item (a
    declared grant, which earns nothing); a cell granted from an NPC's `eventMappings` actions (and,
    separately, from an object's `onInteract.actions`), with its route declared, which no claim can carry
    (the error names the source). Good cases, each giving no issue: the same cell awarded by an item's
    `revealsFacts`, by a `flagRewards` `grant_fact`, by a feed post's facts, and by a declared client
    route (a trigger on `item_picked_up` listed in its `routes`). A fact with no `deduction` field is
    quiet in every case.
  - DL22 error and warning: as its table row.
  - DL6 after a wrong call, DL6's witness-KO and `#remove_npc` warnings: small fixture `after_wrong/`.
  - DL8's door, key, code and container variants and the single-room warning: small fixture `opening/`
    (a four-room map with one variant per room, each case flipping one). Also on it: a closed container in
    an opening room counted as a closed place of its own (in the two-place count and as "any one of
    them"); a line after a knot-level conditional divert still free, and the same line inside a conditional
    block gated; an `npc` route's grant behind a choice that reads another global not opening.
  - The *after a wrong call* set (in `after_wrong/`): a non-`cost` global from a wrong-guilty list closes a
    route gated on it; a `lose_ally` with `leave: true` drops that NPC's routes; a code whose only gate holds
    after the call counts as given freely, except one from the NPC wrongly accused.
  - DL9's strict-ending pieces, DL9(h), DL9(i), DL9(j) and `scoreLine`: small fixture `strict/` (B's data
    made `strict`, with `fail_mission`, credits, two music entries, a neutral ticker and `tasks` scoring);
    each case removes or changes one piece, so only that piece's message fires.
  - DL14's favour keys, `unlockFact`, `room`, `item`, the notes and key bans, the favour-room ⚠️ and its
    "not firing on the favour itself": small fixture `favour/` (B's data, `disableAttacks: true` kept, since
    with attacks on DL11 would error on every variant while B's `allowed` lacks `ko`; one favour on Haddad,
    `unlockFact: "b_haddad_access"`, which only the badge log in the server room routes, so it is not an
    opening fact and the favour routes add nothing to DL8's opening set: the opening result stays clean B's,
    Okoro and Lindqvist U, 2 of 4 open; with an opening `unlockFact` such as `b_haddad_grievance` both
    variants would raise DL8's error, Lindqvist clearing by count once her device is seen). The `_why`
    says so. Clean variant: favour `room` `b_kitchen` and its item there, which gives
    no issue (no kitchen route reaches a Haddad cell: Tomás and the complaint route Okoro's and Lindqvist's).
    The ⚠️ variant: `room` `b_office` and the item there (the HR summary in the office routes
    `b_haddad_grievance`). Not Lindqvist: every B room holds a route to one of his cells, so no clean
    placement exists for him. Each case changes one key.
  - DL12's `trust` cases: small fixture `trust/` (B's data with `when: "anytime"`, `reveal: "now"`,
    `allowed: ["report", "trust"]`, a `closeHint`, and one `#verdict:trust:ded_b_morgan` in Nair's ink)
    gives no issue. Bad cases on it: `trust` allowed with the tag removed (DL12, no delivery route); `when:
    "final"` together with `reveal: "end"` (so DL9(j)'s `now`-with-`final` error stays quiet; DL12, the
    trust tag and kind under `final`; co-fires DL12's `allowed` error; the `closeHint` rule no longer
    applies); a `verdict` action `{ "suspect": "ded_b_haddad", "value": "clear", "kind": "act" }` in the
    actions of a new trigger `t_trust_bad` on `global_variable_changed:b_badge_log_done` (DL14); DL9(c): `allowed` gains
    `accuse` and Nair's ink a `#verdict:accuse:ded_b_morgan` (DL9(c)'s ⚠️ only: B's `onWrongGuilty` holds
    no play-changing effect, and with `trust` allowed DL12's no-`closeRoute` ⚠️ stays quiet).
  - B mutations, each with its co-fires: `retry: 1` (DL9(f) only); `when: "anytime"` (DL12's missing
    `closeHint` error and DL12's no-`closeRoute` ⚠️ only: DL9(c) needs `accuse`, `act` or `ko` allowed and B
    allows only `report`, so its case is on `trust/` above); `cost: true` on `onWrongGuilty`'s
    `set_global` (DL9(b) error; co-fires DL9(i)'s ⚠️, since `reveal` is `end` and the global has no `"at":
    "verdict"`; DL9(a) stays quiet: with no gate reader the global is not play-changing, so the derived
    rigidity stays `light`); `title: "Find the one who did it"` (DL10 ⚠️
    only); a `confirm_action` in `onClose` holding the unknown type `grant_fact_all` (DL14 unknown type;
    never `grant_facts`, which is known); `allowEarly: ["ded_b_morgan"]` without `_why` (DL8 error) and with
    it (quiet); DL15's `_allowTerms` (the "brass token" label on the `grievance` clue, whose `clause`
    keeps DL23 quiet, with and without `_allowTerms: ["token"]` and its `_why`).
  - In `after_wrong/`: a witness with four clue topics and no kind word (DL6 budget ⚠️); one KO-drop-only
    cell with attacks on (DL6 ⚠️, not the error).
  - DL6 progress topic: B with Tomás's alarm topic as `* [Anything odd last night?]` plus a `{
    ded_b_tomas_wary: … -> topics }` branch placed before its answer and its `#set_global:b_heard_alarm:true`
    (the new ⚠️ only; the alarm still charges through `-> charge`, which the topic flow follows). Clean B,
    whose only wary test on that flow is `charge`'s tell after the global write, stays quiet.
  - DL7(c): the timer mutation of DL7's row, with `deduction_faded_b_okoro_access` declared (bool, false)
    so DL13 and DL7(a) stay quiet, plus a new plain object `b_rack_label` in `b_server` whose
    `triggerOnInteract` grants `b_okoro_access`, listed in that fact's `routes` as an `object` route with
    `closedBy: "deduction_faded_b_okoro_access"` (the ⚠️); DL7(d): a
    `closedBy` route and an open route with the same `via`/`id` (its own case); a non-faded `closedBy`
    (`b_wrong_name`) on an object route: the plain object `b_rack_label` of the DL7(c) case, here granting
    `b_okoro_device` as an extra `object` route with `closedBy: "b_wrong_name"` (the ⚠️; the
    device list's own route is a trigger) and, as a
    second case, on `b_okoro_access`'s `t_b_badge_log` route, whose `condition` does not name it (the
    error). In both, co-fires (may): DL6's after-a-wrong-call ⚠️, since `onWrongGuilty` sets `b_wrong_name`.
  - DL3 duplicate clue: a second `grievance` cell on Okoro, declared (`se_intel_<f>`) and added to
    `t_b_hr_summary`'s `grant_facts` and its `routes`, so DL13 and DL18 stay quiet (co-fires: DL3's count and `exactlyOne`
    messages, every B slot being `exactlyOne`; DL5, DL6, DL8, DL21 skipped).
  - DL8 and DL14 `unlockable`: in `opening/`, a room opened by an opening-room NPC's `#unlock_door`
    counts as open only with that room in the NPC's `unlockable` (without it, the room is closed and both
    the DL8 `unlockable` ⚠️ and DL14's error fire).
  - DL10: a `markedAtLeast` case whose brief never says "marked": a `trust/` variant in which
    `personal_device` is `"marked": true` and a second profile `{ "id": "carrier", "label": "Carrier",
    "text": "Carries at least one flagged item.", "rule": { "markedAtLeast": 1 } }` is added, its text in
    the brief (the ⚠️; the variant changes the truth, so its co-fires are computed by P10-C2b and listed in
    its `_why`); a `debrief.notes` text
    "one of them was lying" (DL10 ⚠️ only); a `closeRoute` "Name the one who did it" on `trust/` (DL10 ⚠️
    only).
  - DL31: the mutation in its §8 row (Okoro grants her own device cell): the ⚠️; the same with a `_why`
    on the route is quiet.
  - DL32(c), two of three: C's credits with Novak's "taken down for nothing" line removed (the line stays for Ahmed and Baptiste, so each tested value has another suspect, but Novak has none) gives the error; a line for the innocents only does too. Quiet: the same value tested for all three.
  - DL32(f): A's "taken off Okafor" credits line gives the warning; HaX's hook moved back onto
    `se_intel_a_okafor_carry_1` gives the error. The comparable-items rule, one mutation per check: A's
    other guests given no item of `type: "key"`, with Okafor's still named a plain "Key", gives the
    error and not the warning (the `type` alone ties her); every guest keeps a "Key" but Okafor's is
    renamed "Brass key", which gives the warning (on `brass`, the one clue word the other guests' "Key"s
    lack) and not the error. Quiet: clean A (role-worded lines, every guest a "Key", so `key` is in every
    comparable name) and clean D (every passenger with a carry cell holds a "Key"), and the type mutation
    on a cell that is an opening fact.
  - DL27, the text form: D's `d_devries_carry_2` timeline entry in the text form gives the error; a
    `statusRows` state on D's guard log whose condition reads `se_intel_d_devries_carry_2` gives the error;
    clean D (fact form, status rows on `deduction_faded_*` and `d_stop_*`) is quiet.
  - DL14, `onEarn`: an `unlock_door` in `onEarn.a_okafor_carry_1`, and a key that is not a cell, each an
    error.
  - DL32: the mutations in its §8 row ((a), (c), (d) and (e)), each the fixture-level error; quiet cases: B's
    `b_okoro_grievance` (a slot word), A's ten all-guest credits lines, a credits line on
    `deduction_wrong_calls >= 1`, a condition testing `right_guilty || right_clear` for one suspect, and
    Venn's `lose_ally` on both lists. Those of (a), (c) and (d), served by the Rails bootstrap, fail T10's
    outcome-parity scan or its skeleton-key check (§4.10).
  - DL1: B with `nudge` removed (the error; co-fires: none; DL5, DL6, DL8 and DL21 are skipped after it,
    as after any DL1 error).
  - DL10 and DL5 with `guiltyCount`: B with `"guiltyCount": 1` and "One of them is working for ENTROPY."
    in the brief is clean (B's truth has one guilty, Okoro); `guiltyCount` 2 with the same brief gives
    DL5's error (the truth has one) and DL10's ⚠️ (the brief's number differs); `guiltyCount` 1 with no
    number in the brief gives DL10's ⚠️ only.
  - DL12: a `nudge: false` B whose Nair ink reads `deduction_decidable_ded_b_okoro` in a choice condition,
    the global still declared (the ⚠️; co-fires: none).
  - DL13: B with `deduction_decidable_ded_b_morgan` undeclared (nudge on).
  - DL14 `debrief.notes`, on B's note in `good/`: its condition names `c_released_x`, undeclared; its
    `suspect` is not a suspect (`ded_b_tomas`). Each is DL14 only.
  - DL16: in `opening/`, a trigger on `door_unlocked` for the room its opening-room NPC opens with
    `#unlock_door` (the ⚠️ only); the same trigger also listening on `door_unlocked_by_npc` is quiet.
  - DL22 indirect error, and DL23: as their table rows.
  - The small fixtures' expected statuses (`after_wrong/`, `opening/`, `strict/`, `favour/`, `trust/`) are
    computed by P10-C2b by running `social-deduction.js` over each fixture's held sets and recorded in the
    fixture's `_why`; the reviewer re-runs them.
- Every deduction message prints as `❌ ERROR: SOCIAL: deduction: DL<n>: …` (warnings as `⚠️ SOCIAL:
  deduction: DL<n>: …`) and every triggers message as `❌ ERROR: TRIGGERS: …` (warnings `⚠️ TRIGGERS: …`);
  the tests read the rule with `/: DL(\d+): /`; a listed
  co-fire must appear, except one marked "(may)". A sub-clause or second-message co-fire is matched by its
  message text, not by the number (§8).
- `validator-social-triggers.test.mjs`: DL16 on a scenario with `triggers` and no `social`; the CLI with
  `--no-graph --skip-ink` on the temp copy's `scenario.json.erb` (beside its `mission.json`) exits 1 on a
  `TRIGGERS` error, with and without `--strict-social` (every `❌` that is not in
  `scripts/validator_known_failures.json` exits 1 whatever the flags), and exits 0 when clean, printing a
  `Result: <n> errors` line that matches the run. `triggers` raises no "not recognized" warning, because the
  schema root declares it. DL16's key check uses the table's keys for each action's type and does not allow
  `at` or `cost` on `triggers[].actions`.
- `test/js/action-key-table.test.mjs` stays green at every commit: each new action type (`verdict`,
  `verdict_close`, `grant_facts`, `deduction_tamper`, `fail_mission`, `reveal_hostiles`, `lose_ally`) has a
  row in `scripts/action_key_table.json` in the same commit as its `case` label, and `remove_item` keeps
  its existing row (required key `item`) unchanged (owner P10-E).
- `test/unit/scenario_schema_test.rb` passes with the schema additions of P10-C1: the id maps carry
  `x-id-map`, `triggers[].where` carries `x-free-data`, the closed blocks carry `patternProperties` for
  `^_`, and `social.deduction` and `socialIntelFact.deduction` are declared (so no `❌ ERROR: SOCIAL:
  schema:` line on a scenario that uses them).
- `validator-social-schema.test.mjs` (new cases): the closed shapes and enums (DL19): `verdicts.allowed`
  with `trust` passes; `"strings": { "stakesLight": "…" }` fails (an unknown key) and A's eleven keys pass; `"guiltyCount": -1` and `"guiltyCount": 7` on a four-suspect case fail; `markedLabel`, `closeRoute`,
  a profile `parts` (`any` and `all`) and a `debrief.notes` entry pass, a note missing `text` and a `parts`
  with `join: "either"` fail; a `triggerOnInteract` `hint` (with `title` and `message`) passes; a
  `triggerOnInteract` `reveal_hostiles` passes; a `triggerOnInteract` `grant_facts` passes; a
  `verdict_close` inside an object's `confirm_action.onConfirm` passes (regression); a fixture-D-shaped
  `shredder` object's `minigameData` gives no "no schema is defined" warning, whether the object is typed
  `shredder` or `interactionType: "shredded_document"`.
- All four fixtures pass `ruby scripts/validate_scenario.rb scenarios/test_social_deduction_<x>/scenario.json.erb
  --strict-social --no-graph --skip-ink` with exit 0 and no entry in `scripts/validator_known_failures.json`
  (the validator takes the `.erb` path; given the folder it looks for `mission.json` one level up and fails).
- Every scenario under `scenarios/`, not only those with a `social` key, gives the same exit code and the
  same `Result:` line, and the same output with `--no-graph --skip-ink` and with `--strict-social`, before
  and after P10-C1, P10-C2a and P10-C2b (T7, §11.7). DL25 and DL26 are the only lints that run without the
  new keys; both are ⚠️ and the corpus run shows zero hits. The method is the R0 method of
  `IMPLEMENTATION_PLAN.md` §2.4: a worktree at the pre-change commit with the branch's `scenarios/` copied
  in, both validators run on that identical content (each on `scenarios/<m>/scenario.json.erb`, never the
  folder, or both runs stop at the same directory error and the comparison proves nothing), outputs
  diffed. The branch has main merged in first, so the comparison is against the same base; comparing across
  time would mix in other sessions' content edits.
- No new `❌` appears on any corpus scenario, and no entry is added to `scripts/validator_known_failures.json`
  (or to `docs/agents/VALIDATOR_DECISIONS.md`) for this build's lints or fixtures; fixtures are fixed, never
  listed. `test/js/validator-known-failures.test.mjs` stays green.
- `bin/rubocop` (`RBENV_VERSION=2.7.8 bin/rubocop <files>`) reports no offence on every new or touched Ruby
  file: `scripts/validate_social/deduction.rb`, `scripts/validate_social/triggers.rb`,
  `lib/break_escape/deduction_eval.rb`, `lib/break_escape/action_condition.rb`, and the P10-S1 to S3
  server files and their tests.

### 11.6 Bridge checks and playtests

- The ten bridge scripts of §9 (two per fixture, a third for A's forced close, one game each, plus
  `bridge-deduction-b-600` at a 600 px
  viewport), run through `run-suite.sh` on the worktree's own keyless port (`PLAYTEST_PORT`, set per
  worktree by the orchestrator; the script's `PORT="${PLAYTEST_PORT:-3001}"` line comes from P10-B0), each within its 600 s limit (a long script may split into a second `JOBS` entry, which starts a fresh game and sets the state it needs from the console (grants, and globals through `writeGlobal`, never a raw `gameState.globalVariables` assignment, which fires no event), as the `-wrong` scripts do; the `1b`/`3b` chain is hard-coded in `run-suite.sh` `job()` and is not open to T0 packets); results appended (by the orchestrator, from the T0 reports) to
  `tools/playtest/se/SUITE_RESULTS.md`.
- Console state in bridges and playtests. A global is set with `writeGlobal` (`systems/global-writer.js`):
  it emits `global_variable_changed:<name>` and fires the mappings and triggers that read it; a raw
  `gameState.globalVariables` assignment does neither. A phone chat is opened through the player's phone
  item when that item's `npcIds` lists the NPC (every fixture's start phone does); otherwise, as for the
  wave 0 spike, with `window.MinigameFramework.startMinigame('phone-chat', null, { phoneId, npcIds: [<npc>]
  })`, the call the phone item itself makes (`systems/interactions.js:2024-2030`). A door opened from the
  console goes through a server unlock so it is recorded in `unlockedRooms` and survives a reload; no
  `game_loaded` mapping is needed to keep a door open.
- Games and rows. Before landing, every live proof makes its game with
  `tools/playtest/swap-scenario-game.rb <host> <scenario_dir>` (no Mission row). A fixture's row is made
  once, with `BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/ensure-mission-rows.rb --apply
  test_social_deduction_<x>` (dry run first), only after the integrator (AC0) agrees; `run-suite.sh` `JOBS`
  entries for a fixture are added only after its row exists, because `new-game.rb` stops when there is none.
  No packet runs a global `db:seed`, and none runs `db:create`, `schema:load`, `migrate` or `reset`. An agent
  drives only games it made itself; it never edits a game row's scenario copy or state.
- Headless physics. Every bridge script for fixtures A, C and D (combat and KO) starts with
  `window.__test.throttleFps(20)`, or the harness's `--throttle-fps 20`, with physics fixed steps on; none
  sets `fixedStep=false`.
- Each fixture's main script covers: Space and `E` inert while the board is open; Tab order through the
  cards; Esc and Close; a reload with marks, verdicts and (D) a faded cell. The narrow layout is
  `bridge-deduction-b-600` plus the jsdom test (the viewport is fixed at launch,
  the viewport setting in `.claude/skills/playtest-scenario/scripts/playtest-session.js`).
- B's main script also opens the board from Nair's chat through `#trigger_minigame:case-file|mode=deduction`
  (S24; the console equivalent if the ink has no such choice), checks that "Make the call" is absent, marks
  a cell, closes, and sees the chat resume with the mark kept (P10-T0-B).
- Bridges drive lockpicking, dusting and the log filter as their existing bridges do (P10-T0-A finds the
  commands in `docs/test-bridge.md` and `tools/playtest/se/`). Where no command exists, the step sets the
  result from the console (`a_badge_log_done`; `fingerprint_identified:ded_a_marsh` emitted with
  `objectId: "a_wine_glass"`; for A's lost lift, `fingerprint_collected:ded_a_marsh` with that `objectId`
  and `identified: false`; the cloakroom unlocked), notes it in the script (a global is set with
  `writeGlobal`; a door is opened through a server unlock, so it lands in the server's `unlockedRooms` and
  stays open over a reload, never by flipping client state alone), and the T packet's playtest
  does that step by hand.
- Nudge assertions carry the how line (B2, A2 to A4, and D's from K-D's record).
- One scripted regression playtest per fixture (the T packets, Haiku 5.5; a stuck or blocked claim is
  re-run on Sonnet before it counts), each with a reload and `verify-run.rb`. Scripted runs go on
  Haiku; blind and persona runs go on Sonnet.
  T-A and T-C each play one stop-at-first-guilty order; T-C adds the newcomer persona of §10.1, a
  separate Sonnet agent.
- **Blind playtests** (P10-BL, Sonnet, one agent per fixture and persona) of fixtures A and D, two personas each (careful, hasty): the tester gets
  the brief and the board, never the solution, and reports their verdicts, their reasoning from the
  profile card, where they were unsure, and whether they read the nudge or its how line as saying which
  way. The orchestrator judges each report against `solution` on three questions: was the stake
  understood, was the nudge (and its how line) read as a direction, did the debrief name the lesson. Pass:
  the right verdict on at least four of five suspects in each fixture, and every point of confusion either
  fixed in the fixture or recorded as a lesson for real missions. B and C stay on regression playtests.

**Live proof of the server-held solution** (Haiku, in each fixture's playtest, P10-T-<x>): read the
bootstrap JSON the page received and assert invariant 10 (no `solution`, no action list, no unearned
cell, the skeleton present); play to the debrief with a reload before the close and another after it, and
check that the debrief, the retry panel (where the fixture has one) and the issued effects survive both.
B's report-then-close is the first live check of the verdict and close routes, A's favour backfire the
first of the favour route.

### 11.7 Back-compat additions (`IMPLEMENTATION_PLAN.md` §2.3)

| # | Item | Enforced by |
|---|---|---|
| 9 | New `applyActions` cases, triggers and the runtime are no-ops without their keys: a scenario without `social.deduction` or `triggers` installs nothing and adds no listener | T2, T3 and T9 below; `social-scenario-triggers` and `social-deduction-runtime` "not installed" cases; P10-W's load check on m01 |
| 10 | m01 Derek still turns hostile through `#hostile`, and a KO of a hostile NPC in m01 still drops items and emits `npc_ko` exactly as before | `social-tag-processor` (existing) plus R3-m01 in P10-Q0 |
| 11 | Tests that copy `chat-helpers.js` or `intel-board-minigame.js` pass unchanged (no new static import) | P10-G and P10-H2 proofs, each listing every copier found by `grep -rlF '<module path>' test/js` at build time (named ones, such as `social-reuse-intel-board`, are examples only) and running each |
| 12 | No shipped ink or scenario uses the new tag names or keys; `remove_item` appears only in its existing `item` form | a grep in the P10-B0, P10-Q0 and P10-Q reports (`#grant_fact`, `#verdict`, `#deduction_`, `"triggers"`, and `remove_item` checked for the `item` key alone) over `scenarios/`, excluding `scenarios/test_social_deduction_*` and `test/` (T1) |
| 13 | `show_end_screen` is unchanged, measured against P10-B0's run at its `HEAD` (the success screen now honours a host shell's `shellReturnUrl` / `shellReturnLabel`) | `social-apply-actions-deduction`; the `test_simple_success` run in P10-B0 and again in P10-Q0 and P10-Q (or `lockpick_gauntlet`; m04 does not use the action, only a comment names it) |

**Opt-in tests T0 to T10.** They prove the invariants of §4.10 (not restated here) over the whole corpus,
not only over scenarios that use the new keys.

| Test | Proves | Owner |
|---|---|---|
| T0 Baseline: at the pre-Phase-10 `HEAD`, record the validator output (`--no-graph --skip-ink`, and with `--strict-social`) for every `scenarios/*/scenario.json.erb`, the dialoguelint counts, the full node suite (`bin/test-js`) and Rails suite results, and the train check summary | the "before" for T7 and T8 | P10-B0 |
| T1 Grep over `scenarios/` (json, erb, ink) for every new action type, tag, global prefix, top-level key and `mode: deduction`, excluding the fixtures; empty, and `remove_item` used only in its existing `item` form | invariant 4 | P10-B0, again in P10-Q0 and P10-Q |
| T2 Node boot test: a scenario with no switch through the installers with a recording dispatcher; zero listeners, zero `window` keys added, zero `writeGlobal` calls, zero DOM nodes; the same with a saved game whose globals lack every new name | invariants 1, 7 | P10-U1 (runtime) and P10-D (triggers) |
| T3 Import test: import every new module in a bare context and assert no `window`, DOM or dispatcher change | invariant 2 | P10-U1 and P10-D |
| T4 Shared-function regressions: an existing recon case-file's starter params deep-equal before and after; `inventoryBlockedByForcedMinigame` unchanged with no runtime (`forced-minigame-guard.test.mjs` unchanged and green); the existing `remove_item` tests (`grep -rl remove_item test/js` at build time) green with all seven scenarios' shapes unchanged | invariants 4, 5 | P10-W (starter), P10-U1 (guard), P10-E (`remove_item`) |
| T5 Rails: the bootstrap and `player_state` for `test_simple_success`, m01 and sis01 are byte-identical before and after; the six deduction routes answer 404 for them | invariant 6 | P10-S1 (routes: P10-S2, P10-S3) |
| T10 No hidden truth: Rails (each fixture's open-case bootstrap has the public view only, the exact skeleton and no unearned cell; no skeleton key names its clue; the outcome-parity scan over the bootstrap and the served ink; no outcome-based global before close under `reveal: "end"`; `closingLine` only in the reveal; the room scan of every room and container answer for cell ties), node (the evaluator spy), live (each fixture's playtest reads the bootstrap JSON in the page) | invariant 10 | P10-S1, P10-S2, P10-U1, P10-T-<x> |
| T6 CSS check: the deduction stylesheet is not linked by the layout, or every selector starts with the deduction root class | invariant 3 | P10-H2 |
| T7 Corpus diff: T0's validator runs repeated after each wave on the same `scenarios/` content (the R0 method of `IMPLEMENTATION_PLAN.md` §2.4), over every scenario, not only those with `social`; zero changed lines outside the fixtures | invariants 8, 9 | P10-C1, P10-C2a, P10-C2b, P10-Q |
| T8 Full suites and the train check (`tools/playtest/train-check.sh`, with its m01, sis01 and sis02 smoke) green at each landing hash, compared with T0; the dialoguelint fix shows count changes only on non-ASCII speaker lines and no new `ERROR` line | invariant 9 | each landing packet, P10-K-B, P10-Q |
| T9 Gate pin: the two install calls in `core/game.js` are lifted and evaluated: `{}` and `{ social: {} }` install nothing; `{ social: { deduction: {} } }` installs the runtime; `{ triggers: [] }` installs nothing; `{ triggers: [{…}] }` installs triggers | invariant 1 | P10-U1 |

### 11.8 Regression suite and term grep

In P10-Q0 (before the first engine milestone check) and again in P10-Q: the validator corpus run over every
`scenarios/*/scenario.json.erb`, the dialoguelint counts and the full node and Rails suites, each compared
with the T0 baseline of P10-B0 (§11.7, T7 and T8); `tools/playtest/train-check.sh` GREEN at each landing
hash, which is the hash handed to the integrator; the board-touching SE bridge jobs, the case-file board opens in `lab_social_engineering`, `test_social_slice`,
`test_social_docs_proof` and `test_social_board_indicators`, and plain loads of m09 and m10, which have no
case-file board); R0 to R2 of `IMPLEMENTATION_PLAN.md` §2.4 in
full; R3 for m01 (Derek, Kevin, the phone briefing) and m04 (the Vance pair), plus the end screen path on
`test_simple_success` (§11.7 item 13), since Phase
10 touches the tag processor and `applyActions` but no chat loader; the phone reopen check
(`reopencheck.mjs scripts/ink_runtime_check/missions.json`); R4 is not needed (no `state-sync.js`
change). Plus the banned-term grep over the fixtures' player-facing text:
`grep -rniE '\b(tokens?|mystic|fez|quest cards?|elder sign|fade to black)\b'
scenarios/test_social_deduction_*/scenario.json.erb scenarios/test_social_deduction_*/ink/*.ink` returns
nothing. The engine's own strings are checked by P10-H1's test, not by grep (code files would match
`X-CSRF-Token`, which `remove_item` sends as the consume POST in `consumables.js` does); that test runs the banned-term
list and DL10's implied-count patterns over §6.3's Text column and over fixture A's `strings` (its
no-blame lines use "them" for the group and name no number).

**dialoguelint and accented names** (P10-K-B, before its proof). This is an engine-wide change: it alters
dialogue-lint output for existing content by design, and dialogue-lint `ERROR` lines count against a green
train. It lands as its own hash, after a corpus run with the fix shows no new dialogue-lint `ERROR` line.
If one appears, the hash waits and the list (file:line, rule) goes to the integrator so the Cyber Aware
session fixes those lines first. It is off K-B's critical path. `scripts/ink_runtime_check/dialoguelint.mjs`'s
`SPEAKER` regex starts `[A-Z][\w.'’()-]*` without the `u` flag, so "Tomás Rivera:" is not read as a
speaker line and the story's lines are skipped. It becomes Unicode-aware with the `u` flag:
`[\p{Lu}][\p{L}\p{M}\p{N}_.'’()-]*` for the first word and `[\p{L}\p{M}\p{N}_.'’()-]+` for the later
words. Each class keeps everything `\w` gave (ASCII letters are `\p{L}`, digits `\p{N}`, and `_`) and
adds only non-ASCII letters and marks, so a shipped line such as "Step 3: …" reads as it does today.
A test checks that "Tomás Rivera: Hola." counts as one line. **Gate:** K-B runs dialoguelint over every
shipped scenario before and after the change and reports the diff; the only lines whose count may change
are lines whose speaker name has a non-ASCII letter, so the diff must show zero changes outside those
lines. Those lines now exist: `ca11_misdirected_data` and `ca11_misdirected_data_defend` have
`Tomasz Wiśniewski:` lines, skipped today, so K-B's diff should show their count change. Any new
warning there (a word cap, say) goes on the list for the integrator and is never fixed by Phase 10, which does
not edit Cyber Aware files; `scenarioInfo` reads the `npcType` of the object that holds the `storyPath` (today it takes
the nearest `npcType` within 1,500 characters either side, which can be a neighbouring NPC's). Until the
fix lands, K-B's proof is "dialoguelint reports a non-zero line count for every story". P10-K-B owns the
fix (§10.3) and, after it, runs `test/js/dialoguelint.test.mjs` and
`test/js/dialoguelint-voiced-variable.test.mjs` (both green) and the before/after run above.

### 11.9 Server (Rails, P10-B and P10-S1 to S3)

- **Port:** `deduction_eval_test.rb` runs every conformance case and the held-cells property with no
  node; `action_condition_test.rb` runs the condition conformance file; `deduction_route_rooms_test.rb` one
  case per *room of a route* rule, the KO drop's none among them.
- **Public view** (`deduction_bootstrap_test.rb`): every removed key of §4.1 absent (`solution`, every
  action list, `onEarn`, `reward`, `onBackfire`, `debriefLine`, `debrief.notes`, `twistNote`, `debrief.closingLine`, `allowEarly`); `closingLine` in `deductionReveal` once disclosed; the kept
  keys as authored (`guiltyCount`, `strings` and `nudge` included); the skeleton exact; unearned cells
  absent from `intelFacts` and an earned cell present with its `deduction` field; `deductionReveal` only
  once disclosed; bootstrap and `player_state` for `test_simple_success`, m01 and sis01 byte-identical
  to the goldens saved before the change (volatile fields masked); a game row stored before the change
  gains no `serverDeductionGlobals` key on `show`; the bootstrap's `deductionEffects` drop an effect
  whose `ded_ran:<token>` is stored (the payload only; the record's `effects` shrink on the next deduction request).
- **Cells** (`deduction_fact_test.rb`): a declared route with the NPC met or the room reached grants; an
  undeclared route, an unmet NPC, an unreached room, a route whose `closedBy` global is true, a non-cell
  fact and the favour route are refused; a faded cell's route without `closedBy` still grants; a repeat
  returns the stored entry; a `revealsFacts` pickup, a `flagRewards` `grant_fact` and a served feed post
  whose `fact` is a cell earn it with no claim (each through `earn_cells!`), and earn nothing once
  `deduction_faded_<f>` is true (a post served after its cell faded: its live answer, the bootstrap's `feedPosts` and the phone answer
  (`POST /friendface_phone`) carry no `fact` entry, and neither `earned` nor `earned_fact_ids` holds the cell); a cell earned by any path is in `earned` and
  never in `earnedFacts`; a declared grant's `revealsFacts` earns nothing; earned cells stay outside
  `EARNED_FACTS_CAP`; a route claim with no `fact` earns every cell of grant `n` that passes and none
  that does not (Route claims, below).
- **`onEarn`** (`deduction_case_test.rb`, P10-S2, once the split and the memo exist): `onEarn.<cell>`
  runs once on each earn path (claim, `revealsFacts`, flag reward, favour, a server list, a feed post),
  writes its `set_global` only when its condition holds, and a repeat earn runs nothing; with the
  suspect knocked out on the server (`npc_defeated?`) and no verdict recorded yet, the pickup of the KO
  drop earns the cell, records `g:<cell>` and writes no global; the four answers' checks (inventory add, `feed_post`, `submit_flag`, flag-lock `/unlock`) are request-level and
  sit in `deduction_routes_test.rb` (P10-S2).
- **Room data** (`deduction_room_data_test.rb`): in a small case, `GET /room/:id`, the door answer,
  `POST /npc_workaround`, and every container answer (`GET /container`'s scenario branch and its two scoped
  branches, the `POST /unlock` answer of a lockpicked drawer, the sign-in desktop's answer) hold no
  `revealsFacts` id of an unearned cell (and keep it once earned), no cell id in any `grant_fact` or
  `grant_facts` at any depth (the numbered route form in its place, non-cell ids kept, a grant inside a
  `confirm_action`'s `onConfirm` and one in an `eventMappings` entry included; a flag station's
  `flagRewards` cell grant removed instead, its `set_global` marker kept, and the flag still earning the
  cell), no `eventMappings` entry,
  trigger or timer reading `se_intel_<cell>`, and no text-form timeline entry or status-row state on a
  cell; the same for the bootstrap's NPCs, triggers, timers and `playerInventory` echo (a declared grant's
  `give_item` item held with an unearned `revealsFacts` id ships without it, while the stored inventory
  keeps it); one network answer (a `join` answer's `inventory`, and an unplug answer's `added` item (`delta: true`; an unplug puts the held device back), holding
  that declared grant's item) and the flag-reward `give_item` answer's nested `contents` carry no
  unearned cell id, while a scenario without a case gets both answers unchanged; an evidence item taken through the inventory add still earns its cell and answers its entry
  (the stored copy keeps `revealsFacts`), and a retried add of a held evidence item (the already-held
  branch) answers the same `facts`; for `test_simple_success`, m01 and sis01 every room answer and every
  container answer above (each locked container opened through `POST /unlock`, each sign-in desktop) is
  byte-identical to a golden saved before the change.
- **Route claims** (`deduction_fact_test.rb`): an object whose `triggerOnInteract` holds two cell grants
  under different conditions; a claim with `n: 0` earns only the first grant's cells, `n: 1` only the
  second's, an `n` out of range or a source with no cell grants answers `granted: false`; the rewrite
  and the claim number the grants the same way (both call `cell_grants`).
- **The lock** (`deduction_routes_test.rb`): for each of the six routes, a route request and a
  `sync_state` interleaved keep both writes (the route's record and the sync's globals).
- **Verdicts, close, retry, favour** (`deduction_case_test.rb`, `deduction_routes_test.rb`): every
  refusal rule; both `when`s and both `reveal`s; under `reveal: "end"` no `deduction_outcome_<s>`, count,
  `deduction_solved` or outcome-based `set_global` before close, except an `at: "verdict"` action; the
  counts (`deduction_wrong_calls`, `deduction_missed`, `deduction_right`) and `deduction_solved` at
  disclosure, and per verdict under `"now"`; escalation once per step; retry due, used and declined, and
  never after `used`; a favour's reward for an innocent and reward then backfire for a guilty suspect,
  once; `debrief.notes` filtered by their conditions in the reveal; every route idempotent with §5.14's
  repeat shapes, and 404 without a case; a favour reward's `unlock_door` puts the room in `unlockedRooms`
  (the room GET answers) and its `unlock_object` in `unlockedObjects`; a stakes `grant_fact` of a cell
  earns it and its effect carries the entry.
- **Server-written globals:** a sync body that writes `deduction_closed`, an outcome, a count or a
  deduction `set_global` target is ignored; `mission_failed` from a browser write is accepted until the
  server has written it, then ignored; a door gate on `deduction_wrong_calls` is server-checked; a
  browser `complete_task` and a `/skip_task` of the solved task or of a deduction `complete_task` target
  are refused (`serverCompletedOnly`); a scenario without a case keeps today's `serverCompletedOnly`.
- **The sync row:** a `sync_state` on a non-deduction game and on a deduction game, through the real narrow load (`SYNC_STATE_COLUMNS`, no `scenario_data`), raises nothing and gains no key on the non-deduction game; the deduction game's sticky `mission_failed` branch fires from `player_state['deduction']['missionFailed']` alone, and a game with the memo absent and `scenario_data` unloaded reads `[]` and writes nothing.
- **Escalation tokens:** fixture C's mixed step at 2 wrong (`set_global c_pull_out` at `"verdict"`, `set_global c_network_scattered` at close): the verdict run records `e:<n>:v` and writes `c_pull_out`; Finish records `e:<n>:c` and writes `c_network_scattered`, so the credits line shows.
- **Finish** (`deduction_finish_test.rb`): collection by token; task order with the conclusion aim last
  and `onClose`'s gate `set_global`s just before it; the solved task completed when every outcome is
  right and skipped otherwise (`skip_task!(trusted: true)`: a lost case's Finish settles), and the
  browser's own completion of it refused; `serverMissionConcluded` on a success-screen ending; the
  unsettled path and a second Finish that skips every recorded token; a conclusion gate unmet at the first
  Finish (`settled: false`) and met at the second, which re-posts the conclusion task, concludes and
  answers `serverMissionConcluded`; a gate met by a `sync_state` after every token is recorded (no task
  step left on the second Finish), which concludes only through the handler's own
  `recheck_pending_mission_conclusions!` and answers `settled: true` with `serverMissionConcluded`, and the
  same `sync_state` alone leaves `mission_concluded_at` nil; a lost answer replayed.

## 12. Risks and spikes

The code answers most of the questions about the end of a case (ordering, server gates,
the end card), so §5.14 states the design and P10-F3 confirms the engine behaviour it rests on. One point
to hold on to: an unmet conclusion gate leaves the task `completed` with a warning rather than `active`,
so the server's Finish checks the gate itself (`unmet_conclude_requirements`) and answers `settled:
false`. The other half: a success-screen ending never asks the server again after the last task, so a
gate global set after it leaves the mission unconcluded for good. The server's Finish therefore runs
`onClose`'s gate-named `set_global`s immediately before the conclusion aim's tasks (after every other
task), and DL22 makes an indirectly set gate global an error under a success-screen ending. A credits
ending needs neither: its own `/conclude` call checks the gate after the server has written the credits
global.

| # | Risk | Prove first (spike) | Fallback |
|---|---|---|---|
| 1 | A hidden NPC with `startHostile`, revealed before its room loads, does not turn hostile, gets default combat numbers or no health bar, or comes back neutral or hidden after a reload | P10-F1, a live browser proof on a bootstrap-shaped scenario: reveal with the room loaded; reveal with the room not loaded, then walk in; reload before and after the room loads (`setNPCVisible` alone, §5.7) | None planned, because the engine does this already (`systems/npc-behavior.js`, `_startHostileOnReveal`; `systems/npc-manager.js`, `_npcVisibility`). If a path fails, the plan changes first: the fix is a small engine packet with its own test, ahead of P10-E |
| 2 | `npc_ko` fires before the drops land or again on reload; a gift's `item_picked_up` lacks `itemId` | P10-F2, which also checks that a reload's `redropPending` drop emits no `item_picked_up` (until a pickup) and no `npc_ko` (done in wave 0: neither is emitted; the reload path is `restoreHostility` plus `redropPending`) | The first-verdict rule already stops a double count; if the order is wrong, the runtime defers its KO handling one tick; if a gift lacks `itemId`, key the trigger on `npc_items_changed` plus the held item's absence. Accepted: an NPC `#give_item` flushed at unload whose add POST landed but whose emit never ran comes back on the next load as a restore and fires nothing (§5.2). Also accepted: a start-item fallback add (or the notepad add) whose POST fails never emits, so its entry stays in the one-shot ignore map and swallows one later real pickup with the same `<type>|<id>` key (§5.2); restores never POST (`inventory.js:856`) and have no entries |
| 3 | The debrief, the success screen and the credits fight for the screen; a server gate sees a task before its globals; the credits' conclude races the tasks | P10-F3 confirms §5.5, after a fresh read of `systems/ending-check.js` (its framed dialog may make "Keep going" the X, not a button), and runs an offline conclude (abort `/conclude`) on the loss credits | §5.5 runs every task after the debrief and `syncConfirmed`, awaited one at a time, and the ending global last; if the credits still open over the debrief, `onClose`'s ending global is set one tick after the overlay closes |
| 4 | A phone NPC's `unlockDoor` mapping does not reach a room that is not loaded, so fixture D's train stalls | P10-F4 (the spike scenario), both paths: the mapping, and an ink `#unlock_door` from an NPC with `unlockable` (done in wave 0: both open an unloaded room and keep it open over a reload through the server's `unlockedRooms`; the mapping path needs no `unlockable` and no encounter, the ink path needs both) | Give the next carriage's key with `give_item` in the stop trigger's actions, or unlock through `NPCGameBridge.unlockDoor` from the trigger (which the server also checks against that NPC's `unlockable` and the met-NPC list, `validate_npc_unlock`, so the NPC must list the room) |
| 5 | Count elimination and the pigeonhole step are not understood ("why is Morgan cleared when I never saw her file?") | P10-BL | The count line shows "found"; the debrief's count line explains it; the nudge stays on by default |
| 6 | The sound-but-incomplete evaluator leaves a suspect undetermined that a careful player can decide by chaining inferences | P10-A's conformance cases on the four fixtures, and §11.1's two whole-fixture checks (no reachable state where the evaluator says U and full enumeration decides; every terminal state decides every suspect in normal mode); P10-BL | Authors add a clue or a route; chaining inferences is a later change |
| 7 | Tampering frustrates ("I was about to get that") against "fun, not hard" | P10-T-D and P10-BL | Two minutes or more, a "slowing" warning before each stop, every fade recoverable (DL7), a tamper never removes a held clue |
| 8 | Other agents edit `apply-actions.js`, `chat-helpers.js`, `core/game.js`, `validate_scenario.rb`, `README_scenario_design.md` or the schemas while Phase 10 runs, or the schema rejects a fixture's own data (its `triggerOnInteract` actions, §5.10) | — | Own branch and worktree (§2), main merged in after each landing, conflicts settled with the owning session; §10.3 owners within Phase 10; P10-C1 owns every schema change a fixture needs, and a K packet reports any other to it |
| 9 | Strict mode is too harsh for a training game, or a loss reads as a win | — | Strict is per mission, disclosed, `when: "final"` only, and ends in honest credits (DL9); retry is opt-in (user, 2026-10-22); only fixture D uses strict |
| 10 | Removing an inventory item the player is using | P10-F2 extends to it | `remove_item` stays as it is and removes at once; a favour's removal waits in the deduction runtime until the open minigame closes, then runs the unchanged action (§5.4) |
| 11 | The lazy `import()` in the board or the tag processor fails in production builds (path, cache) | P10-W's load check and the T0 bridges | Fall back to a static import and give the owning packet the copy-list updates of §5's loading rule, plus the copy-list step of §10.2 |
| 12 | A KO under `when: "final"` surprises a player who meant only to defend themselves | P10-BL, P10-T-D | The first-punch warning, with the strict line in a strict case (§5.5); the debrief names the KO as how the verdict was given |
| 13 | Fixture D's bridges cannot finish inside `run-suite.sh`'s 600 s per job | P10-T0-D | Stops are brought forward through the door objects (§9.4), as a player would; only stop 1 is waited out in real time |
| 14 | A room-by-room hand check is wrong once the fixture is built (the evaluator disagrees) | P10-A's conformance cases for every room set of §9 | The K packet moves the clue that causes it and updates its conformance cases (§10.1 wave 4) |
| 15 | A lost case shows "MISSION COMPLETE" (the conclusion screen, a credits entry with no `headerText`, or the default ticker), or the loss credits are missing on reload | P10-F3 (both themes, reload; done in wave 0: the engine replays the loss credits under "MISSION FAILED", and the online run showed no "MISSION COMPLETE") | DL9(h) requires a neutral conclusion header, a neutral `headerText` on every credits entry, and a neutral `creditsOverlay.ticker` (or `cyber`); the offline credits title is made neutral at its source (§5.4, P10-OT, held until AP-3 is approved; if declined, an offline loss keeps the engine's "MISSION COMPLETE: NOT YET RECORDED" until the retry records it, accepted) |
| 16 | A mission with `completion` or `partial_then_complete` scoring claims a score cost it does not have | DL9(g) | `scoreLine` only under `tasks`; such missions need a cost felt in play to be `costly` (§3.9) |
| 17 | The `trust` kind has no browser proof in Phase 10 | — | Unit and validator cases (§11.2, §11.3, §11.5); the first mission that uses it adds a bridge step (a trust verdict, its `at: "verdict"` stake, a reload) |
| 18 | The nudge's how line gives the direction away | the §11.1 direction table; P10-BL | Only two hows, `card` and `count` (a separate found line is always guilty, §13.1 Q7); if a fixture's `card` or `count` runs one way, the K packet notes it; B's one-way `count` is accepted |
| 19 | A fixture names a sprite, object image, item type or room type that does not exist, or lockpicking, PIN, dusting, RFID or timers do not behave as the fixtures assume | A first-wave check, before any fixture is built: every name the four fixtures use (item types such as `ward_charm`, `sigil_ring`, `burner_sim`, `archive_pass`, `field_kit`, `brass_key`) is looked up under `assets/` and in the room types; each of those mechanics is run once in a small scenario | Replace the name with an existing one, or list the missing art for the user; a mechanic that behaves differently changes the fixture's route in the K packet before it is built |
| 20 | The dialoguelint `SPEAKER` fix (an engine-wide change) turns the train red on content that did not opt in | A corpus run of the fix before its hash is sent: the dialogue-lint `ERROR` lines over every scenario, with and without the fix | The hash waits, and the list of new `ERROR` lines goes to the integrator so the Cyber Aware session fixes those lines first |
| 21 | The browser's evaluator, working from the skeleton and held cells, gives a different status, nudge or `decidedBy` from the server's port on the full table, so the nudge or the board disagrees with the grade | The held-cells property test in node and Rails (§11.1, §11.9); the conformance file shared by both ports | Fix the port or the module to the conformance case; the server's grade is the record |
| 22 | Saved deduction state grows and is re-sent whole on every sync | The delta-sync size check of the exit gate (§10.1); the size case in the unit tests | One small global per thing, each synced as a delta, bounded by the number of suspects and cell facts |
| 23 | A Phase 10 change leaks into a scenario that did not opt in | The opt-in contract (§4.10); tests T0 to T10, with the corpus runs of §11.5 and §11.8 | A switch absent means the installer returns `null` before any listener, `window` write, DOM node, global write or `import()`; a leak found in a corpus run blocks the hash |
| 24 | After a reload, a favour's item is not removed: restored pickups emit `item_picked_up` before `game_loaded`, so the runtime's listener may not be armed when they arrive | P10-F2 extends to it: take a favour item, reload, and check the removal with the listener armed at install and again armed at `game_loaded` | The runtime reconciles on install: for each suspect whose case view `favours` does not list them, it checks the inventory for `favours[s].item` and runs the removal then, so no event is needed after a reload |
| 25 | A cell claim is refused for an honest player (a route's room inferred wrongly, an NPC met only by phone), so a clue never shows | The server and DL8 place a route with the same code (`deduction_routes.rb`); DL30 errors on a route the server cannot place (a KO drop); the Rails claim tests; each fixture's live playtest grants every cell once | Set the route's `room` override; the refusal is logged with the route, so the playtest names it |
| 26 | A lost answer or an offline spell leaves the browser and the server apart (a verdict filed twice, effects run twice or never) | Idempotent routes with defined repeat answers (§5.14 "Repeats"); one ordered request queue, so a close never overtakes a verdict; `ded_pv`, `ded_pf` (both written before their request), `ded_pc` and `deductionEffects` with `ded_ran:<token>`, a tamper effect waits for `syncConfirmed()` and then writes its mark; `writeState` syncs the mark before the fade's writes, so the server never sees the fade without the mark (state-sync sends stay in order), and a tokens-in-progress set stops overlapping runs; at most once (a reload between the mark and the fade's delta loses the fade; a reload during the wait re-runs it); the reload tests (§11.3) and the live reloads (§11.6) | The server's record wins; a reload rebuilds the browser's view from the bootstrap |
| 27 | A client route writes a global the server now owns, and the write silently does nothing (an author sets `deduction_closed` from ink) | DL33 (error) | Move the write into a deduction action list, or use a different global |
| 28 | The cheap checks stop casual reading of the case, not a player who forges requests or reads the ink files | Accepted as best effort (§13.8) | None needed for a teaching game; the ink review keeps tone parity (§7.1) |

Spike findings are in the build log (written by the orchestrator from the spikes' reports, with file:line evidence) before wave 1 starts; F3's correction, if any, before P10-U1. Any spike that fails
changes this plan (the planner is resumed) before the packet that depends on it.

## 13. Decisions

### 13.1 Decided by the user (2026-10-22, 2026-11-03 and 2026-12-02)

Q1 to Q9 were answered on 2026-10-22 and Q10 to Q13 on 2026-11-03 (`deduction/DECISIONS_PENDING.md`, from
`minigames/CATALOGUE.md` §6); Q14 to Q34 on 2026-12-02 (the sign-off page,
`deduction/SIGNOFF_ANSWERS_2026-12-02.md`).

| Decision | What it means here |
|---|---|
| Q1: retry is off by default; a mission opts in | `stakes.retry` defaults to 0; with 1, the panel before the debrief offers one retry, only under `when: "final"` (§5.5); fixture D uses 0 |
| Q2: a KO is final | A knocked-out suspect is not brought round; the verdict stands and the stakes run |
| Q3: no score change beyond the skipped solved task | A wrong or missed call skips `solvedTask`; nothing else reaches the server. Under the default `tasks` scoring D's lost run scores 65 %; under `completion` or `partial_then_complete` a lost case scores 100 and the loss shows only in the debrief, credits and story (§3.9) |
| Q4: a lost mission ends through the debrief and then the normal credits, with failure lines, and still concludes | `fail_mission` writes `mission_failed`; the credits' title, music and closing card are conditioned on it, every credits entry and the conclusion screen carry a neutral header, and the ticker is neutral, so "MISSION COMPLETE" appears nowhere on a loss, on the conclusion screen, the credits or a reload (DL9(h)); a strict case cannot end on the success screen |
| Q5: an active clear verdict in Phase 10 | Kind `trust`, value always `clear`: `#verdict:trust[:<s>]` and the `verdict` action's `value: "clear"`; `anytime` only; a trusted guilty suspect is `missed_guilty`. `deduction_reveal` stays cut. No fixture opts in; unit and validator cases cover it (§5.3–§5.5, DL12, DL14) |
| Q6: "Let them go" in fixture C | HaX offers a warned, one-way release for a contact waiting in the comms room before the lock. The contact stays removed, gets no verdict, closes as "Not named" and is lost as a resource; the debrief notes it through `debrief.notes` (keyed on `c_released_<id>`), and the credits name each released innocent. Sending someone to wait still cannot be undone, but it does not force a verdict (§9.3) |
| Q7: the nudge says how, never which way | A second line under the nudge: "Check the counts." when a count step decided it, else "Check what's on their card." (`decidedBy` from the evaluator). The user's example "Check what they don't have." is folded into the card line, because on its own it marks clears in A and B, and a separate "found" line is always guilty (prototype, `integration/VERIFIED_SIM_DECISIONS.md` Q7.1). The card line's wording is decided. Declined: DESIGN_FUN_FEEDBACK §B.3's reason check and §E.2's consistency hint (§3.7, §5.1, §6.3) |
| Q8: "Refer to HR" / "No further action" where a case's nouns name a step | An authoring rule (§3.11, §7.9), not a lint (no mission marker exists); fixture B uses "ENTROPY agent" / "Not an agent"; the truth line and mark confirmations are worded so an action noun reads as the call (§6.3) |
| Q9: the engine's string set | Replaced by Q19: no `voice` key; the mission supplies its framing through `verdictNoun`, `markedLabel`, `tamperText`, `closeHint` and the optional `strings` map (§6.3); fixture A supplies its pulp lines that way |
| Q10: no sector minigames in Eldritch Hacker | Hospital, SCADA, insurance and similar sector minigames stay in sector missions. Fixtures A, C and D (Eldritch Hacker skin) use none; B (SAFETYNET) uses none either. Stage M2 applies it to the catalogue's patterns and fixture changes |
| Q11: no relabelled VPN log as a shipped Eldritch Hacker door log | Configurable log-filter columns (catalogue E8, Phase 10b) come first. Test fixtures may use the relabelled log meanwhile, so §9's fixtures are unchanged by it |
| Q12: devices as verdicts | A device (a seal lever, a network isolation map) may record an `act` verdict with no conversation, after a warned confirm: a `confirm_action` whose `onConfirm` holds the `verdict`, or a minigame's completion actions (or a trigger on its completion) when the minigame warns before it commits. Needs `when: "anytime"` and `act` allowed; it does not close the case unless it is the warned, named device close of Q31 (§3.8, §7.4, DL12) |
| Q13: no deduction-debrief comment on concern forms | The concern form's own feedback is the only place the "jumped to a conclusion" lesson lands; the deduction debrief does not repeat it, so §6.7 gains no concern-form line (catalogue E3's verdict hook, Phase 10b, records the verdict only) |
| Q14: a mission may state how many are guilty | Optional `guiltyCount`; the evaluator counts with it (§4.3); DL5 and DL10 keep brief and truth in step (§3.1) |
| Q15: rules may say a sign, or a pair of signs, is always guilty | One profile per rule, a `has` or an `all` (§4.3 worked profiles) |
| Q16: clues come from what a lock hides, not from unlocking | Authoring rule and fixtures (§3.2); unlock triggers still work but are not taught |
| Q17: favours may reward the player | Optional `favours.<s>.reward`, run whatever the suspect's guilt; `onBackfire` still only for the guilty (§3.4) |
| Q18: stakes feed the end game; Eldritch Hacker defaults to `costly` | Outcome globals and counts other systems can read, server side (§3.9, §4.4) |
| Q19: framings, not two voices | No `voice` key; nouns and the optional `strings` come from the mission (§3.11, §6.3) |
| Q20: the server holds the solution, best effort, and gates consequences | AP-1 approved and widened: the server keeps the case and every unearned cell, grades every verdict and runs every consequence; the browser has the public view, a skeleton and its earned cells (§4.1, §4.10 invariant 10, §5.14; supporting note `deduction/SERVER_SOLUTION_DESIGN.md`) |
| Q21: fixture B leaves Incident Simulations | B is a no-combat SAFETYNET "find the ENTROPY agents" case with the same coverage (§9.1) |
| Q22: a wrong guess at a lock never burns evidence; a wrong accusation can | P12 rewritten; lockouts run no tamper (§3.12, §7.11) |
| Q23: Phase 10b is outside the core, all built before the first real mission, with showcase scenarios | §10.4, packet P10b-SC; listed in `docs/IDEAS_BACKLOG.md` |
| Q24: unreliable witnesses and seeded random setup go to the backlog | `docs/IDEAS_BACKLOG.md`, deduction features; out of scope here (§1) |
| Q25: only true facts are clues | A character who may be lying grants nothing (§3.2, §7.1); DL31 warns on a suspect's own cell |
| Q26: the first real mission is an Eldritch Hacker lodge mission | §1 sketch; the Tesseract name is replaced by a placeholder Cthulhu society; no Incident Simulations case for now |
| Q27: the nudge is each mission's choice | `nudge` required, no default; DL1 errors when it is missing |
| Q28: building starts now | Wave 0 starts now (§1) |
| Q29: a forum handle is sometimes shared by an innocent | One match is never proof (P1, §4.3) |
| Q30: a case timeline only where the story has one | P11 (§3.12) |
| Q31: a device verdict may be the only way to close, if warned and named | §3.8, §7.4; DL12 warns when the confirm does not name the suspect |
| Q32: Follow the money left to judgement | Kept, only once E10 grants per payment; not in the first mission (P7) |
| Q33: the main loop | Clues on each suspect, reached through phones, PCs, social media, phishing, talk and things in the world (§1) |
| Q34: suspects per case vary by mission | Unchanged: 1 to 6 (§3.1) |

### 13.2 Settled in this plan (the user can overrule any)

The user's own decisions (retry, KO, score, how a loss ends) are in §13.1 and are not repeated here.

| Decision | Reason |
|---|---|
| A scenario-level `triggers` block, not per-minigame hooks | Every source minigame already emits an event; one listener, no edits to eight shared minigames (§5.2) |
| Trigger conditions use the strict `evaluateActionCondition`; payload checks in `where` | One condition reader, shared with the debrief's note conditions; `npc-manager.js` stays untouched |
| `#grant_fact` ink tag added | Witness talk is the main clue route; a tag avoids a global plus a trigger per clue |
| Verdict tag named `verdict` (`#verdict:report:<s>`) | `#report` is already the forced influence report |
| New code loaded with `import()` where the caller can wait | Existing tests copy fixed file lists; a static import would break them |
| No runtime re-lock; lost routes are authored gates | Lock state lives in four client places and the server, with nothing that reverses it |
| No runtime spawn; `reveal_hostiles` on pre-placed hidden NPCs that have `initiallyHidden` and `hostile.startHostile`, revealed with `setNPCVisible` | The engine already turns such an NPC hostile on its first reveal, loaded room or not, and keeps that over a reload (§5.7) |
| Every close-time action and every task runs from the debrief's Finish, after `syncConfirmed` | Debrief first, always; server gates see the globals before the task |
| The case closes only through a warned route; no auto-close | House rule: warn before the point of no return, with "Not yet" |
| A KO always counts, including under `when: "final"`, judged at the final call | The user's rule that a KO acts like an accusation |
| Ruby port of the evaluator, not a node shell-out | The validator is pure Ruby and nothing in it calls node; shared conformance JSON keeps them equal |
| Three-valued evaluator with the pigeonhole step; sound, not complete | It covers the inferences the board shows; validator and nudge use the same yardstick |
| An optional `guiltyCount` with one stated-count step in the evaluator; without it, briefs must not state a number | A mission may say up front how many are guilty (user, 2026-12-02); the one-pass step stays sound; DL5 and DL10 keep the brief and the truth in step |
| Cells per slot are public, derived from the facts, and must not line up with guilt | Absence can only be shown when the player knows how many cells a suspect has; DL21 stops the layout giving the answer |
| Wrong calls under `anytime` must cost something that changes play, and escalate | Otherwise accusing everyone beats deducing; DL9 warns |
| `costly` only rests on a global that a gate reads | Credits-only effects are story, so the stakes line would mislead |
| Favours are real errands, placed in the errand's room for DL8 | A no-errand favour convicted a suspect from the opening room |
| Witnesses, not confessions: a suspect's own word clears nobody | Design 12 "What is worth taking" item 5 |
| Marks live in `ded_mark:<suspect>` globals and are shown back in the debrief | Ink never reads them; the debrief checks "clear everyone" |
| The debrief says "You already held what settled it" when the clues decided the suspect at the verdict | It is the commonest real mistake |
| `deduction_reveal` cut | No use case needs it; the clear form returned as `trust` (§13.1 Q5) |
| `nudge` required, no default (each mission chooses); fixture C covers the off switch | Fun, not hard; D stays strict but fair (orchestrator decision 5) |
| Suspects 1–6, fixtures use 3–5 | Design 12 Q1; art, voice and diversity cost per character |
| Early collapse = no guilty and at least half open in the opening rooms | "No suspect decided" is too strict for a single all-of profile |
| Lint ids DL1–DL33 | SE `N` ids are design work items |
| Phase 10 runs on its own branch in a hand-made worktree, with an early regression and a first engine milestone check (the train check GREEN on the branch head) before any fixture | The tree is shared and other agents' playtests run on it; each landing is a hash for the integrator's train (§2) |
| Two opposition groups in one case deferred | No use case needs it; `profiles[].group` is reserved |

### 13.3 Settled: grading, retry, triggers and Finish (the user can overrule any)

| Decision | Reason |
|---|---|
| A strict case must be `when: "final"` | A losing verdict can then never close the case by itself, so every strict loss goes through a warned call |
| Retry is a panel before the debrief, naming nothing, and not offered when a loss rests on a KO or a report | A retry after the answers are shown is no test |
| The debrief explains every card, right calls included | Negative evidence and the threshold are taught to players who got them right too |
| Reports may name any number of suspects; no "the <noun>" anywhere | The interface must not imply a count the evaluator cannot follow |
| DL8 counts a door the start inventory opens, and warns when one room decides everything | The fixtures collapsed one room past the opening rooms |
| Fixture D lets the player bring a stop forward | Removes idle waits and keeps the bridges inside 600 s, without timer surgery |
| `reveal_hostiles` takes only a list of NPC ids, with no `room` | The engine turns a hidden `startHostile` NPC hostile on its reveal whether or not its room has loaded |
| Triggers arm on `game_loaded` and drop the load's notepad add and, when the server sent no saved inventory, the first pickup of each start item (the ignore map holds one `notepad` entry plus entries built from `startItemsInInventory`) | A saved-inventory restore, which a seeded first load also is, emits its pickups before `game_loaded`; the notepad add and the client's start-items fallback emit after it because their adds are not awaited (R5-1; confirmed live in wave 0) |
| Finish is one server request: the server runs the tasks one at a time with the conclusion aim last, then `onClose`'s ending global; the browser runs the client effects after the answer | The credits' conclude must not race the tasks, and with every case global on the server nothing in the browser can race them |
| Grading, stake timing, escalation, the solved task and every deduction action list belong to the server; the board, the nudge, tampering and the debrief's wording belong to the browser | The browser never needs the truth before disclosure (§5.1), and every consequence is checked where the player cannot change it |
| A favour's `reward` is server-run like `onBackfire`, through the same split, and never ships | One rule, "no action list ships", that a test can check; the reward's `set_global` and `complete_task` become server-written, so a gate on them is server-checked |
| `solution` never ships; nothing at run time reads it, and the validator keeps it as a cross-check | The server computes the truth from the full cell table with the Ruby port, so `solution` adds nothing at run time and would only be a second answer key to leak |

### 13.4 Settled: scoring, stakes wording and fixtures (the user can overrule any)

| Decision | Reason |
|---|---|
| Q3 stands: no scoring change. A skipped `solvedTask` costs score only under the default `tasks` mode; under `completion` and `partial_then_complete` a lost case scores 100 and the loss shows through the debrief, credits and story only | Commit 76cb7432's scoring modes; every awareness mission is `completion` |
| The stakes line and `briefText` claim a score cost only with `stakes.scoreLine: true` under `tasks`; a `costly` case in the other modes needs a cost felt in play | The client does not read `mission.json`, so the author states it and DL9 checks it |
| Fixture B uses `completion` scoring and `light` stakes, and says nothing about score | So one fixture covers the awareness missions' mode and its no-score-cost rule |
| A strict or costly case with a `bond_visualiser` conclusion screen needs a neutral header (or a non-`safetynet` theme) | That screen opens before the loss credits; on reload the engine replays the matching credits entry with its own header |
| Replaying the loss credits on reload needs no build | The engine already rebuilds the matching credits entry from the saved globals on a concluded reload (`objectives-manager.js:1461-1467`); AP-2 is closed as already done |
| B's server door is a PIN pad whose code comes only from Lindqvist, after Tomás's alarm topic; DL8's single-room warning needs two closed rooms; a key in a locked container does not lie in the room; a code given freely opens its door | The clean fixture must pass with no warnings |
| A's archive code is gated on Venn's coat; "seize" is an `act` verdict | Hall plus archive decided too much; an option HaX agrees to must not grade as a miss |
| C: any number of contacts can be sent to wait, the exit phone locks them in and sits in the lounge, the office code has a second source (HaX) once a wrong call has cost the keycard and no contact can open the bedroom | No count leak, no lost suspect, no softlock; a first wrong call costs a contact's favour, not a shortcut |
| One untracked spike scenario for wave 0 | The named scenarios could not set up the spikes |
| Lint C2 split into C2a (Sonnet) and C2b (Opus) | Packet size |
| Flushed reply tags (person chat, commit 4af6a328) run the deduction tags; `deduction_favour` is not a slow tag | The player chose the line; the favour's work is order-safe |

### 13.5 Settled: endings, validator wiring and fixtures (the user can overrule any)

| Decision | Reason |
|---|---|
| Strict and costly cases set a neutral header on every credits entry and a neutral `creditsOverlay.ticker` (or use `cyber`); `cyber`'s fixed "COMPLETE" status row is accepted | The default ticker and an entry without `headerText` both say "MISSION COMPLETE" |
| "See the debrief" on the retry panel declines the retry, synced before the debrief renders | No retry after any answer has been shown |
| The social validator gets `scenario_dir:` from `validate_scenario.rb` (P10-C1's edit there) | DL9(g) and DL10 need the scenario folder |
| One rule for locked containers: their contents are outside the opening rooms until the container is open from the start or opened | Keys, cards, codes and facts were treated differently |
| B: the cabinet code is given freely by Nair; the server code only by Lindqvist after Tomás's alarm topic | The server room needs the witness chain; the HR file and Tomás are real alternatives for the grievances |
| A's forced close reaches the ending through a trigger on `a_case_closed`; DL12 warns when a close route cannot reach the ending | The "Get out" close had no ending |
| C: the pull-out runs `at: "verdict"` and is silenced while leaving; the badge is read at the garage's own reader; the comms lock is a HaX choice offered only when someone waits | The pull-out must not fire on a call that is still open; a waiting contact can be released (§13.1 Q6) |
| No new tag case awaits | The pending-reply flush runs a reply's fast tags in one synchronous call |
| A bad case includes its message and lists every lint it legitimately co-fires; DL17 and DL21 have small fixtures of their own | B cannot express them as one change |

The user's answers are in §13.1; what is still open is in §13.8. AP-1 (the server holds the solution) is approved
(`deduction/APPROVAL_LOG.md`); AP-2 (replay the loss credits on reload) is closed: the engine already does it (§5.4).

### 13.6 Settled: favours, lost lifts and fixture details (the user can overrule any)

| Decision | Reason |
|---|---|
| A favour may unlock on any held clue about its suspect (`unlockFact`); A's unlocks on the sigil ring, so dusting the glass matters | Design 12's first "want" clue left the glass with no use; with the ring as the gate it is needed in 102 of 243 verdict combinations (§3.4, §7.3) |
| C's paid gossip grants Baptiste's clearing trip clue; the ids are renamed off "arkham" | The gossip changed no status, so the witness cost was untested in C; "arkham" is a DL15 warning word (§9.3) |
| A favour stays on offer after a verdict on its suspect other than a KO; a KO ends it | A suspect still standing can still be talked to; the grade is unharmed (§3.4, §5.5, §7.3) |
| Success-screen endings: `onClose`'s gate globals are set before the conclusion aim's tasks, and DL22 makes the other order an error | A success-screen ending never asks the server again, so a gate set afterwards leaves the aim unconcluded (§5.5 "Endings") |
| A fixture's door log comes from the `ops-log` minigame's door log; configurable log-filter columns (E8) are built only for a visitor or ledger log, otherwise they stay backlog | `ops-log` supplies a real door log now, so a fixture needs no relabelled VPN log and no new engine item (§10.4) |
| A handler's first call is a `timedConversation` | It rings once and never on a reload, so B's cabinet code and A's favour rule always reach the player (GAPSAB-13, §7.8) |
| D's fades: no single unrecovered fade strands the player, and that is accepted; declined: every stop always costs something | Option (a) of SIDECAR-32; the two-fact lists of GAPSCD-22's alternative would add a route per stop for no gain the hand check needs (§9.4) |
| A suspect holds at most one cell of any one clue | The plan was silent; DL3 checks it, and the evaluator stays sound without it (§4.1, §4.3) |
| DL9(h) reads the declared `stakes.rigidity` | A mismatch with the derived rigidity is DL9(a)'s error, so the two lints never disagree on co-fires (§8) |
| A: a lost lift on the glass opens a fallback ring topic with the bar staff (`t_a_glass_smudged`, `a_glass_smudged`) | Without it a lost lift plus a wrong call stranded Marsh and Ishikawa in 126 of 243 verdict combinations, a hidden trap; the glass still opens both routes (orchestrator, S4; §9.2) |
| D: a lost lift on the glass opens a fallback ring topic with the steward (`t_d_glass_smudged`, `d_glass_smudged`); the carriage doors stay open behind the player, so car 1 is always reachable | Without it a lost lift plus a KO of Volkov stranded de Vries in a strict case: 14 of 32 KO sets, 2 still winnable, so a dusting misclick forced a guess. The steward, not the conductor, because the conductor's budget is full; the steward's kind word covers the fourth topic (§9.4) |
| A's and D's smudge triggers fire on any unidentified lift, including a weaker one that can be dusted again, and their hint says only "That print didn't give a name." | It only adds a route, and the softer hint is true in every case; the payload carries `quality`, but a `where` on it would add a rule for no gain (§9.2, §9.4) |

### 13.7 Settled: opt-in, saved state and landing (the user can overrule any)

| Decision | Reason |
|---|---|
| Phase 10 adds no `remove_item` case and changes nothing in the existing one; every use is `{ "type": "remove_item", "item": "<type\|id\|name>" }`, which removes at once. A favour whose removal must wait for a minigame is handled by the deduction runtime, which waits and then runs the unchanged action | The engine has the action already (`systems/apply-actions.js`, `scripts/action_key_table.json`) and seven shipped scenarios use it; a new key or a wait would change them |
| Every new action type (`verdict`, `verdict_close`, `grant_facts`, `deduction_tamper`, `fail_mission`, `reveal_hostiles`, `lose_ally`) gets a row in `scripts/action_key_table.json` in the same commit as its `case`. `at` and `cost` keep their names, are legal only inside `social.deduction` action lists, and are key-checked by the deduction lints | `test/js/action-key-table.test.mjs` enforces the row; the runtime reads `at`, and the server strips underscore-prefixed keys as author notes, so `_at` would never arrive. The engine-wide `check_action_keys` is left alone |
| The case record is the server's (`player_state['deduction']`, server-written only, §5.14). The browser keeps one small global per thing: `ded_hint`, then `ded_mark:`, `ded_nudged:`, `ded_kow:` and `ded_pv:` per suspect, `ded_seen:`, `ded_faded:`, `ded_saved:` and `ded_pf:` per fact, `ded_pc`, `ded_ran:<token>`, and `trig_fired:<triggerId>` for each fired trigger. A held nudge is `ded_nudged:<suspect>` set to `"pending"` while its toast waits and `true` once shown | The record is in `SYNC_DELTAS_PLAN.md` §11's server-owned class, like `earnedFacts`; the browser's globals sync as per-key deltas of tens of bytes, bounded by authoring, and the server decides nothing from them |
| Every cell is withheld until earned. Server-earned routes (`revealsFacts`, a `flagRewards` `grant_fact`, a feed post) are allowed and preferred for pickups; client routes are claimed through `deduction/fact` and checked against the cell's declared `routes`; DL30 (error, P10-C2a) requires a route the server can earn or check | The browser's evaluator needs only the skeleton and held cells (§5.1), so withholding costs the live board nothing and keeps unearned clues out of the page |
| The server grades and runs every consequence through six idempotent routes; it reuses server-credit globals, server-completed-only tasks and the `serverGlobals` / `serverCompletedTasks` / `serverMissionConcluded` answer fields; a scenario without `social.deduction` gets a byte-identical bootstrap and `player_state` and 404s from the routes | No new client applier and no new gate code: a door gate or `concludeRequires` on a case global is server-checked through the existing paths |
| `triggers` stays beside event mappings. Authors use a mapping's `actions` for beats tied to an NPC and `triggers` for scenario-wide clue routes. Trigger conditions and debrief note conditions use the strict `evaluateActionCondition`, and the restore-pickup ignore map is built only from `startItemsInInventory` | A mapping exists only while its host NPC is registered, may fire again around a reload (which a verdict or tamper must not), and has no ignore list for pickups restored on load |
| The opt-in contract is §4.10, with invariants 1 to 10 and tests T0 to T10. Two switches only: `social.deduction` (an object) installs the runtime, and a non-empty top-level `triggers` array installs the triggers module. With a switch absent the installer returns `null` before any listener, `window` write, DOM node, global write or `import()` | One stated gate, so other sections point at §4.10 and no scenario that does not opt in changes |
| Phase 10 runs on its own branch in a hand-made worktree, never in the shared tree, and never commits on main. Each landing is a hash for the integrator (AC0) to put on a train, `tools/playtest/train-check.sh` GREEN is the gate, main is merged into the branch after every landing, and `bin/rubocop` runs on touched Ruby before a hash is sent. The brief is `docs/agents/DEDUCTION_BUILD_BRIEF.md`. Fixture mission rows come from `tools/playtest/ensure-mission-rows.rb --apply <name>` once the integrator agrees; before that, `tools/playtest/swap-scenario-game.rb`; no global `db:seed`; deleting means moving to `tmp/delete/` | The tree is shared, other sessions land on main, and the worktrees share the dev database |
| The dialoguelint `SPEAKER` fix is an engine-wide change and lands as its own hash, after a corpus run with the fix shows no new dialogue-lint `ERROR` line; if one appears, the hash waits and the list goes to the integrator for the Cyber Aware session to fix first | The train check counts every dialogue-lint `ERROR` against green, and the fix newly reads lines in scenarios that did not opt in |
| The board uses pixel fonts only (GNF, no Source Sans), its pixel icons for marks (no ✦ or ✗ glyphs), the shared pixel × from `buildCloseControl()` with no text Close or Cancel button, confirms through `pushLayer` and the shared confirm look, and NPC headshots on suspect cards through `utils/npc-headshot.js`. The `ops-log` minigame supplies a real door log, so Phase 10b's E8 packet shrinks; the Q11 answer is not changed (§13.8) | The UI rules of the project (pixel-art UI, one look per concept); the engine now has the log |
| Each wave's exit gate is: unit tests; the focused test scenario (the fixtures); a live browser proof on Haiku; the delta-sync size check; the opt-in tests T0 to T10 that the wave owns; train check GREEN. It is stated once, at the top of §10.1 | One gate, so no packet leaves it to be inferred |
| `reveal_hostiles` is `setNPCVisible(id, true)` for each id plus its event, then one `requestSoon` so the reveal is saved at once; `deferHostile`, `pendingHostiles`, the `room` key and DL14's runtime restriction for it are removed, and there is no `ded_ph:<npc>` global. The first build wave proves reveal-then-reload live | The engine already turns an `initiallyHidden` NPC with `hostile.startHostile` hostile on its first reveal, loaded room or not, and keeps that over a reload (`systems/npc-behavior.js`, `_startHostileOnReveal`; `systems/npc-manager.js`, `_npcVisibility`) |
| No new static import of `apply-actions.js`; callers use `window.applyActions`. The module loading rule covers both ways node tests load engine modules: copying files into a temp folder with a copy list, and rewriting static imports to `data:` stubs | `window.applyActions` already exists, and a new static import would break the tests that copy fixed file lists |
| `stakes.solvedTask` is completed only by the deduction runtime; DL14 makes it an error for any ink `#complete_task`, mapping `completeTask`, `taskOnKO` or `complete_task` action to name it | A skipped task can still be completed later, and that would undo a lost case's cost |
| No `give_item` in deduction or trigger action lists (DL14, error); items are given from ink or a `triggerOnInteract` | The server strips a `give_item`'s item from the bootstrap and accepts the grant only on its listed paths, and these lists are not on them |
| The schema additions and their hardening marks belong to P10-C1 (P10-S1 to S3 are the server packets only), DL30, DL32 and DL33 to P10-C2a, and build-time review findings go in `deduction/reviews/<wave>_R<n>.md` | One owner for each change, so packets do not collide |
| Deduction lints print `❌ ERROR: SOCIAL: deduction: DL<n>: …` (warnings `⚠️`, same form); triggers lints print `❌ ERROR: TRIGGERS: …` | The train check and the corpus comparison read the validator's output by label |

### 13.8 Open with the user

Confirmed by the user on 2026-12-02 (all six points below; the plan is written to these answers):

- **`mission_failed` ownership.** A deduction `fail_mission` writes it on the server, and it is sticky: a
  browser may still set it (a `fail_mission` outside the case), but once the server has written it, a
  browser change is ignored (§4.4, §5.14).
- **No effects before close under `reveal: "end"`.** Outcomes, counts and outcome-based globals are
  written at disclosure, never earlier; a mission that wants a wrong call to bite sooner uses
  `reveal: "now"` or an `at: "verdict"` action (§3.8, §3.9).
- **The light cell-claim check.** The server checks that a claimed route is declared, the NPC was met or
  the room reached, and the cell is not faded; it does not trace every trigger and ink line (§5.14).
- **Ink is served whole.** A player who reads the ink files can learn what a witness would say; accepted
  as the best-effort limit (reviewers check tone parity, §7.1, and only true facts are clues, §3.2).
- **Outcome parity, not server-composed endings.** Credits lines, closing cards, triggers and ink ship to
  the browser, so a line keyed to one suspect's outcome would name who is guilty. The plan keeps them in
  the browser under a parity rule (§3.9, §7.10, DL32(c) and (d)): a per-suspect outcome line exists for
  every suspect alike, and a per-suspect stake global is written on both outcomes of the verdict (a consequence for accusing one suspect happens whether or not they were guilty). What the
  player sees: the endings speak in shared sentences ("<name> walked free.", "<name> was thrown out of the
  lodge for nothing.", counts such as "The warden was waiting at the altar."), and a bespoke ending
  sentence for one suspect's outcome lives only in the debrief's server-held notes. The alternative, a
  server-held list of ending lines that the server composes at close and sends with the reveal, would allow
  bespoke credits lines per suspect at the cost of a new mechanism; it can be added later without changing
  the parity rule. Parity covers conditions only: line texts and room payloads need their own rules (§3.9, §7.10), so "outcome parity" does not read as closing every leak.
- **Room and NPC data: withhold, limited to what matters** (option a, confirmed by the user,
  2026-12-02). In a case the server strips from room answers, container answers and the
  bootstrap's NPCs, triggers and timers what ties an item, object or hook to a cell: an item's
  `revealsFacts` ids, cell grants in shipped actions (sent as a route claim the server resolves), hooks on
  a cell's `se_intel_` global (run by the server as `onEarn` instead), and case-display timeline lines (sent
  with the cell). Each part reaches the browser only once earned (§4.1 "Room and NPC data in a case").
  `debrief.closingLine` is sent with the reveal. The other choice, accepting room payloads as a
  best-effort limit, was not taken.

**Best-effort limits.** What the server knowingly still ships before the case discloses it, each covered
by an authoring rule and a reviewer rather than withheld:

- Ink, served whole (above): a witness's lines, a handler's lines about a sighting, `#grant_fact` cell ids.
- NPC inventories (each held item's type, name and id): the comparable-items rule (§3.9) makes an
  inventory alone never decide a case; DL32(f) warns on an item name that states a marked clue.
- Objects' names, observations and `textVariants`, and the words of credits lines, closing cards, hints,
  toasts and barks: text parity (§3.9, §7.10), DL32(f) for names next to clue labels, the dialogue review
  for the rest.
- A cell id in the skeleton says a suspect has a cell in a slot (§4.1), never which clue.
- The light cell-claim check (above): a player who forges requests can earn a declared route's cells.

Still open:

- Whether the `ops-log` door log changes the Q11 answer (no relabelled VPN log as a shipped Eldritch Hacker door log).
- Suspect headshots on the board: adopted from the UI rules (`utils/npc-headshot.js`), easy to drop if the user does not want them.
- "Go back" as a second button on the final-call confirm: kept, although the "X closes, no Cancel" UI rule may rule it out.
- Whether Eldritch Hacker counts as inside the campaign for the `creditsTheme` rule.
