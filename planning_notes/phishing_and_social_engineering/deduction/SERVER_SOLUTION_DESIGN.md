# Deduction board: the server holds the solution (design note)

Date: 2026-12-02. Status: design only; the plan (`DEDUCTION_IMPLEMENTATION_PLAN.md`) is not edited here.

**Superseded by the plan (2026-12-02).** This note has been folded into the plan and revised there by review round C1.
Where they differ, the plan wins. In particular, §3.1 and §3.2 below are stale: `ApiClient.post` does not apply server
writes, and the way a cell is earned changed. Read the plan's §5.14 for the current design.
Source decision: `SIGNOFF_ANSWERS_2026-12-02.md` Part 2, S5 and S7 (AP-1 approved and widened).

Plan section numbers below are the plan's own; plan line numbers drift because the plan is being edited
in parallel, so they are given by section, not by line. Code citations are file:line on BreakEscape main
as of 2026-12-02.

## 0. Summary of the design

- The server keeps the whole `social.deduction` block and every unearned cell fact. The bootstrap gets a
  **public view** of the case: the board's shape (suspects, slots, clues with counts, profiles, nouns,
  verdict rules, public stakes text) plus a derived **skeleton** that says, for every cell, only its
  suspect and its slot. The clue in an unheld cell, its text, its routes, the `solution`, the per-suspect
  stake lists, `onBackfire`, `debrief.notes` and `twistNote` stay on the server until the case discloses them.
- The browser's evaluator runs on **held cells plus public counts**. That is enough for board marks, the
  nudge, `decidedBy`, `byCount` and `deduction_decidable_<s>`, because §4.3's semantics never read the clue
  of an unheld cell (proof sketch in §2 below; a conformance property test pins it).
- Six small server routes own everything that needs the truth: earn a cell, record a verdict, close,
  retry or decline, a favour, and Finish. The server grades with the Ruby port of the evaluator (moved
  to `lib/break_escape/deduction_eval.rb` so the engine and the validator share it), keeps the case
  record in `player_state['deduction']` (server-written only), runs every consequential action itself
  (globals, tasks, the solved task, `mission_failed`), and returns only what the moment may disclose,
  plus the client-only effects (`reveal_hostiles`, `remove_item`, toasts) for `applyActions`.
- It reuses three existing mechanisms rather than adding new ones: server-credit globals that the client
  cannot write (`server_credit_global_names`, `merge_global_variables!`), server-completed-only tasks
  (`complete_task!(..., trusted: true)`), and the `serverGlobals` / `serverCompletedTasks` /
  `serverMissionConcluded` answer fields that the client already applies.
- A scenario without `social.deduction` gets a byte-identical bootstrap, no new `player_state` key, and
  inert routes.

## 1. What leaks today (checked against the code)

### 1.1 How the scenario reaches the client

- `GET /games/:id/scenario` (`app/controllers/break_escape/games_controller.rb:327-517`) serves
  `@game.filtered_scenario_for_bootstrap` (`:337`), then `filter_requires_recursive` (`:340`) and
  `AuthorNotes.strip_notes!` (`:347`, every `_` key), then adds the saved-state keys.
- `filtered_scenario_for_bootstrap` (`app/models/break_escape/game.rb:2640-2777`) strips room contents,
  lock answers, `flags`, `targetFlags`, `accountProfiles`, `roles`, `credentials`, network keys, capture
  secrets and grant contents. The `social` block passes **as authored**, with two exceptions:
  - `withhold_feed_facts!` (`app/models/break_escape/social_feed.rb:306-319`): feed-post facts are deleted
    from `social.intelFacts`.
  - `withhold_unearned_facts!` (`app/models/break_escape/earned_facts.rb:49-55`): facts named by an item's
    `revealsFacts` or a `flagRewards` `grant_fact` are deleted until `earned_fact_ids` holds them.
    `award_source_fact_ids` (`earned_facts.rb:78-100`) walks `scenario_data.except('social')`, so nothing
    under `social.deduction` and no ink `#grant_fact` counts as an award source.
- Earned entries come back on the answers that earn them (`earned_fact_entries`, `earned_facts.rb:60-72`;
  used at `games_controller.rb:1472`, `:1515`, `:4484`, `:4528`) and the client merges them with
  `mergeEarnedFactEntries` (`public/break_escape/js/systems/inventory.js:901`).
- The client's `grantFact` refuses an id that is missing from a present `intelFacts` block
  (`public/break_escape/js/systems/social-intel.js:201-207`). That is why the plan's DL30 (§4.2) forbids
  the withheld routes for cells: today a withheld cell could never be granted by ink.
- Ink is served whole, for any NPC in the scenario, with no room or progress check
  (`games_controller.rb:715-748`).
- Globals the server writes are visible to the client unless listed in `SERVER_OWNED_GLOBAL_NAMES`
  (`client_visible_global?`, `game.rb:243-250`; the list is `%w[se_captures]`, `game.rb:3363`).

### 1.2 Which plan data gives guilt away

Ranked by how directly it gives the answer. Everything in this list ships in the bootstrap under the plan
as written, because `social` passes as authored and DL30 keeps every cell out of the withheld routes.

| # | Data (plan section) | Why it leaks | Today's plan |
|---|---|---|---|
| L1 | Every cell fact with its `deduction` field `{ suspect, clue }`, `text`, `label` (§4.2) | `truth()` over all cells is the answer; the plan's own §5.1 "Every cell is present" and §4.10 "Answer key" rely on it. Even without the `deduction` field, a cell's `text` and `label` name the clue | Ships whole, by design (DL30) |
| L2 | `social.deduction.solution` (§4.1) | The answer key itself | P10-S strips it; AP-1's own row says nothing is gained while L1 ships (`APPROVAL_LOG.md`, AP-1) |
| L3 | Per-suspect stake lists `stakes.suspects.<s>.onWrongGuilty` / `onRightGuilty` / `onMissedGuilty` / `onRightClear` (§4.1) | Only an innocent can produce `wrong_guilty` or `right_clear`; only a guilty one `right_guilty` or `missed_guilty`. An author writes the list that can fire, so its key names the truth | Ships |
| L4 | `favours.<s>.onBackfire` (§3.4, §4.1; fixture A's Marsh, §9.2) | Runs only for a guilty suspect, so authors write it only for guilty ones | Ships |
| L5 | `debrief.notes[]` keyed by suspect and outcome (§4.1) | A note whose condition is `deduction_outcome_<s> === 'wrong_guilty'` says `<s>` is innocent | Ships |
| L6 | `stakes.twistNote` (`disclosure: "hidden"`), `allowEarly` | Twist text can name the culprit; `allowEarly` names suspects the author expected to be settled early | Ships (`_why` stripped) |
| L7 | `routes[].place` and `routes[].id` of unheld cells (§4.2) | Where evidence is; with the fact id, often what it is | Ships inside L1 |
| L8 | Runtime state: `getState().truth` (§5.5 API), `ded_v:<s>.outcome` written at the verdict under `reveal: "end"` (§4.5), `deduction_outcome_<s>` | Client-computed and client-held before disclosure | Client |
| L9 | Fact ids in ink tags and trigger action lists (`#grant_fact:b_lindqvist_device`) | The id often names the clue; §6.2 already keeps ids out of the board DOM for this reason | Ships (ink and triggers) |
| L10 | Witness ink text (served whole, `games_controller.rb:715-748`) | Lines that grant a cell say what the cell is | Ships; outside this design (best effort, §7 Q4) |
| L11 | Pre-placed hidden foes (§5.7) whose id or `displayName` ties them to one suspect (`marsh_true_form`) | Room data names the guilty one | Ships in the room payload |

Not a leak: `profiles` (the player needs them), `clues` with `count` and `marked`, `slots`, `suspects`,
`verdictNoun`, `verdicts`, the shared outcome lists `stakes.onWrongGuilty` etc. (they say what happens,
not to whom), `escalation`, `briefText`, `closeHint`, `closeRoute`, `nudge`. Profiles plus held cells is
exactly the player's legitimate deduction.

## 2. What the client may compute locally

### 2.1 The public view the bootstrap ships

The server replaces `social.deduction` in the bootstrap with a public view, built by one new step in
`filtered_scenario_for_bootstrap` (nil-safe, returns at once without `social.deduction`):

- **Kept as authored:** `title`, `verdictNoun`, `suspects`, `slots`, `clues` (with `count`, `marked`,
  `countLine`, `clause`), `profiles`, `brief`, `verdicts`, `closeHint`, `closeRoute`, `tamperText`,
  `nudge`, `voice` (if S6 keeps it), `markedLabel`, `earlyCollapse`, `debrief.heading`,
  `debrief.closingLine`, `favours.<s>.unlockFact`, `favours.<s>.room`, `favours.<s>.item`, and from
  `stakes`: `rigidity`, `disclosure`, `briefText`, `scoreLine`, `retry`, `solvedTask` (an id, and the
  objective list already shows it).
- **Removed:** `solution`, `stakes.onRightGuilty` / `onWrongGuilty` / `onMissedGuilty` / `onRightClear` /
  `suspects` / `escalation` / `onClose` (every action list: the server runs or returns them, §3),
  `stakes.twistNote`, `favours.<s>.onBackfire`, `favours.<s>.debriefLine`, `debrief.notes`, `allowEarly`.
  The shared lists hold no guilt, but removing every list makes one rule ("no action list ships") that a
  test can check, and the client no longer needs them.
- **Added, derived:** `skeleton: { "<factId>": { "suspect": "<s>", "slot": "<y>" } }`, one entry per
  cell, in fact order. No clue, text, label or route.
- **Withheld cells:** every `social.intelFacts` entry that carries a `deduction` field is deleted from the
  bootstrap's `intelFacts` unless the player has earned it (§3.2), exactly as `withhold_unearned_facts!`
  does for award facts. An earned cell keeps its full entry (with its `deduction` field and routes), so a
  reload has its text.
- **After disclosure** (the case closed and no retry due, §3.4): the bootstrap adds `deductionReveal`
  (§3.4) and the full `debrief.notes`.

### 2.2 The evaluator needs no hidden truth for the live board

§4.3's semantics read, for suspect `s` and slot `y`: `|cells(s, y)|` (skeleton), `revealed(s, y)` (held
cells, from their own `deduction` fields), `hidden(s, y)` and `others(s, y)` (differences of the two),
`count(c)` and `marked` (public `clues`), `seen(c)` (held cells) and `remaining(c)` (difference). No step
reads the clue of an unheld cell. So `evalRule`, `evaluateSuspect`, `evaluateAll`, `isDecidable`,
`decidedBy`, `byCount`, `matchedClause`, `brokenClause` and `heldDeciders` on the held set give the same
answer from **skeleton plus held entries** as from the full cell table. Change to §5.1: `cellsOf` takes
the skeleton and the held entries (a cell whose entry is absent has `clue: null`), and a property test
over the conformance cases asserts that every held-set function gives identical results from the two
inputs (§6, tests).

What the live board, nudge and ink read, and where it comes from:

| Feature (plan section) | Reads | Hidden truth? |
|---|---|---|
| Board marks, hidden cells, `remainingBySlot`, counts, progress (§6.2) | skeleton, held entries, `clues` | No (§6.2 already says "from public cells and counts only") |
| Nudge, `decidedBy`, `nudgeHow`, `deduction_decidable_<s>` (§5.5 "The nudge") | `isDecidable` and `decidedBy` on held | No |
| Tamper (§5.5): picks the first fact neither held nor faded, toasts "<name>, <slot label>" | fact ids from the authored action, skeleton for suspect and slot | No |
| `decidedAtVerdict`, `byCount`, `heldDeciders` at a verdict (§4.5) | held | No; the server computes them too and its copy is the one stored (§3.3) |
| `settling` and `deciders` at a verdict (§4.5, §5.1) | the clues of **unheld** cells | **Yes**: server only, stored at the verdict, shown only in the debrief |
| `truth`, `grade`, `gradeVerdict` (§5.1), the outcome of a verdict | every cell | **Yes**: server only |
| Favour backfire (`truth()[s]` guilty, §5.5 "Favours") | truth | **Yes**: server only |
| Debrief: truth line, `why`, `otherProfile`, "from <place>" for missed cells (§6.2, §6.7) | every cell with routes | **Yes**: after disclosure, from `deductionReveal`, which merges into the client's `social` so `buildDebriefModel` runs unchanged |
| Retry panel (§5.5 "Retry") | whether a retry is due | Server says `retry: "due"`; it names no suspect, as the plan already requires |

`getState()` keeps its shape with `truth: null` until disclosure. The JS module keeps `truth`, `grade`,
`settlingFacts`, `deciders` (they run on the merged cells in the debrief, and in node tests); the runtime
never calls them before disclosure, and a runtime unit test asserts it (a spy on the module).

### 2.3 What the skeleton itself discloses

Per suspect and slot, how many cells there are. In an `exactlyOne` slot that is always one; in a
`oneOrMore` slot it is the number of cards the board already draws as "Hidden" (§6.2), so the board shows
it anyway. Fact ids do appear in the skeleton, and they already appear in ink and trigger lists (L9); a
new lint (DL31, §6) keeps a cell's id from containing any clue id.

## 3. The server's part

### 3.1 Where the code lives

- `lib/break_escape/deduction_eval.rb`: the Ruby port (§5.8), moved from `scripts/validate_social/` to
  `lib/` as plain Ruby with no ActiveSupport, the pattern of `lib/break_escape/network_model.rb`,
  `capture_model.rb` and `credential_model.rb` (their headers say the validator `require_relative`s
  them). The validator's `scripts/validate_social/deduction.rb` requires it from there. The port gains
  the functions the server needs: `truth`, `grade`, `settling_facts`, `deciders`, `held_deciders`,
  `by_count`, `decided_by`, all driven by the shared conformance file.
- `lib/break_escape/action_condition.rb`: a Ruby port of the strict `evaluateActionCondition`
  (`utils/global-condition.js`: `globalVars.x`, `!`, `===`, `!==`, `>=`, `<=`, `>`, `<` against a literal,
  `&&`, `||`, no parentheses). No Ruby evaluator exists today (grep for `evaluate_action_condition` in
  `app` and `lib` finds none). The server needs it for the `condition` on actions it runs itself (§3.5).
  A shared conformance file keeps the two in step.
- `app/models/break_escape/deduction_case.rb`: a concern included in `Game`, like `EarnedFacts`. It owns
  the public view and withholding (§2.1), the case record, grading, the action runner (§3.5) and the
  client view. Every method returns at once when `scenario_data.dig('social', 'deduction')` is not a Hash.
- Six member routes in `config/routes.rb` beside the `network/*` and `mfa/*` ones, each a thin action in
  `games_controller.rb` that calls the concern and answers through `add_server_writes_to_answer!`
  (`game.rb:252-266`), so `serverGlobals`, `serverCompletedTasks` and `serverMissionConcluded` reach the
  client by the path it already applies (`api-client.js:129`, `state-sync.js:360-410`):

| Route | Body | Does | Answer (besides the server-writes fields) |
|---|---|---|---|
| `POST deduction/fact` | `{ fact, via, id }` | Earn one cell (§3.2) | `{ granted, facts: { id: entry } }` |
| `POST deduction/verdict` | `{ suspect, value, kind, source }` | Record one verdict (§3.3) | `{ recorded, reason?, case, outcome?, truth?, effects }` |
| `POST deduction/close` | `{ verdicts?: [{ suspect, value }], ko?: [suspect] }` | The board's final call (its `final` verdicts in the same request) or `#verdict_close`: record `none` verdicts, grade, decide retry, disclose (§3.4) | `{ case, retry?, reveal? }` |
| `POST deduction/retry` | `{ choice: "retry" \| "decline" }` | Clear the `final` verdicts, or decline and disclose (§3.4) | `{ case, reveal? }` |
| `POST deduction/favour` | `{ suspect }` | The favour: earn every cell of the suspect, run `onBackfire` if guilty (§3.6) | `{ case, facts, effects }` |
| `POST deduction/finish` | `{ endingConfirmed }` | The debrief's Finish: run every close-time action and task (§3.5) | `{ case, settled, effects }` |

`case` is the client view of the record (§3.3); `effects` is a list of `{ token, actions }` for the
client's `applyActions` (§3.5). Every route is idempotent: a repeat gets the stored result, never a second
run. Every route answers `404 { error: 'no case' }` for a scenario without `social.deduction`.

### 3.2 Earning a cell

Cells are now always withheld until earned, so every grant goes through the server:

- **Server-earned routes** (new: allowed for cells, reversing DL30): an item's `revealsFacts` (the pickup
  stamps it through `add_inventory_item!` and the answer carries the entry, `games_controller.rb:1515`),
  a `flagRewards` `grant_fact`, a feed post. These already work; they need only the new withholding step
  to treat cells as award facts. This is also S3's taught pattern (the clue is the document behind the
  lock, granted on pickup).
- **Client-claimed routes** (`#grant_fact`, a `grant_fact` / `grant_facts` action, a trigger, a timer,
  `osint`, `mail`): `grantFact` in `social-intel.js` gains one branch, taken only when the scenario has a
  `skeleton` and the id is in it and its entry is missing: it calls
  `window.deductionRuntime.claimCell(id, { via, id })` and returns `{ granted: false, pending: true }`.
  The runtime posts `deduction/fact`; on `granted` it merges the entry (`mergeEarnedFactEntries`) and calls
  `grantFact` again, which then writes `se_intel_<id>`, the note and `intel_collected` as today. The
  "Noted" toast comes a round trip late; nothing waits on it.
- **The server's check (best effort).** The fact must be a cell, not faded (`deduction_faded_<fact>` is not
  true in the stored globals) and the claimed `{ via, id }` must be one of its declared `routes` (or the
  favour, which only `deduction/favour` grants). Then, per `via`: `npc`, `npc_encountered?(id)`
  (`game.rb:7687`); `object` and `trigger`, the route's room (the `room` override, else the room the
  validator would infer, precomputed into a memo at creation) passes `player_reached_room?`
  (`game.rb:569`); `timer`, `osint`, `mail`, accepted. A refused claim answers `granted: false` and the
  client logs it; an honest client never hits it, because DL8 places every route.
  For `npc`, a case that sets `stakes.wrongNameClosesTalk: true` (opt-in, default false) also refuses the claim from an NPC whose own suspect verdict is `wrong_guilty` (any guilty-valued kind; a wrong vouch, `missed_guilty`, never closes), but only once the player has been told the grade: `verdicts.reveal: "now"`, or the case disclosed (`rec.disclosed`). It reads the server's verdict record, not a client flag. Physical routes, and cells already earned (replays), stay open. The refusal is the ordinary `granted: false` answer.
- **Where the earned ids live.** `player_state['deduction']['earned']` (bounded by the number of cells),
  unioned into `earned_fact_ids` so the withholding steps and `earned_fact_entries` treat cells like any
  earned fact. A separate list keeps cells out of `EARNED_FACTS_CAP` (64, `earned_facts.rb:15`).
- **Ids only travel one way.** The client still writes `se_intel_<id>` itself (ink reads it). The server
  never reads that global to decide anything: its held set is `earned`.

### 3.3 Verdicts and the case record

`player_state['deduction']`, server-written only, never accepted from a sync body, never sent whole:

```jsonc
{ "v": 1,
  "earned": ["<factId>", ...],
  "verdicts": { "<s>": { "value": "guilty|clear", "kind": "...", "at": <gameMs>,
                         "outcome": "...",            // stored at once, disclosed per §3.4
                         "decided": true, "deciders": [...], "settling": [...], "byCount": [...] } },
  "wrongCount": 0,                                    // private until disclosure
  "closed": false, "retry": "none|due|used", "disclosed": false, "finished": false,
  "favours": ["<s>"],
  "ran": ["v:<s>", "e:<n>", "c:<s>", "t:<task>", "close"],
  "effects": [ { "token": "...", "actions": [...] } ] } // issued client effects, for reload (§5)
```

Bounded by authoring (at most six suspects, the declared cells, the escalation steps, the lists' tasks),
as §4.5 requires.

`deduction/verdict` applies §5.5's refusal rules unchanged (unknown suspect, kind not allowed, case closed,
verdict already given, `when: "final"` with `accuse`/`act`/`trust`, value not fitting the kind), now
server-side; a refusal answers `{ recorded: false, reason }`. A `ko` verdict is accepted whenever the
scenario has attacks on (best effort: the server cannot see the punch). Otherwise the server stores the
verdict with `decided`, `deciders`, `settling` and `byCount` computed by the port on `earned`, grades it
against `truth` and stores the outcome, then writes `deduction_verdict_<s>` (server-owned, §4) and:

- **`when: "anytime"`**: runs the outcome's lists whose effective timing is `verdict` (§5.5's rule: an
  action's `at`, else `verdict` under `reveal: "now"`, `close` under `"end"`), as token `v:<s>`; counts
  `wrongCount`; runs each escalation step reached whose effective timing is `verdict` (`e:<n>`). Under
  `reveal: "now"` it also writes `deduction_outcome_<s>` and the S5 counters (§4) and answers `outcome`
  and `truth: { status, profile }` for this suspect only (the toast "Right call: Okafor matched the
  Keyholder profile").
- **`when: "final"`**: stores the verdict; nothing runs and the answer carries no outcome.

Under `reveal: "end"`, the answer to a verdict carries nothing derived from the outcome, except the
effects and globals of actions the author timed `at: "verdict"` (the plan's "Speak up" pattern). Those
disclose by consequence; that is the author's choice, and a new DL9 warning names each one (§6).

The client view `case` (also in the bootstrap as `deductionCase`): `{ verdicts: { <s>: { value, kind } },
closed, retry, disclosed, finished, favours, outcomes }`, where `outcomes` holds only disclosed outcomes
(every suspect once `disclosed`; under `reveal: "now"`, each judged suspect). It replaces the client's
`deduction_case` and `ded_v:<s>` globals (§4.5), which the runtime no longer writes.

### 3.4 Close, retry and disclosure

`deduction/close`: refuses if closed. Records any `final` verdicts in the body and any `ko` suspects (the
client's `reconcileKOs()` list), then `none` verdicts for every unnamed suspect (with `decided`,
`settling` and so on taken now), grades all, and under `when: "final"` sets `wrongCount`. Then:

- **Retry due** (§5.5's conditions: `stakes.retry: 1`, `retry` is `none`, some outcome is wrong or
  missed, and every such outcome comes from a `final` verdict): `closed: true`, `retry: "due"`; the answer
  is `{ case, retry: "due" }` and nothing else. No global is written.
- **Otherwise, disclose**: `disclosed: true`; write `deduction_outcome_<s>` for every suspect,
  `deduction_closed`, and the S5 counters (§4); answer `reveal`.

`deduction/retry` with `retry`: allowed only when `retry` is `due`; deletes every `final` verdict (and its
`v:<s>` token), sets `closed: false`, `retry: "used"`; the client unlocks those marks and shows the board.
With `decline`: `retry: "used"`, then disclose as above.

`reveal` is everything the debrief needs and the server held back: every cell entry (with `deduction`,
`routes`, `place`), `debrief.notes`, `favours.<s>.debriefLine`, `twistNote`, and per suspect the stored
`deciders`, `settling`, `byCount`, `decided` and `outcome`. The client merges it into its `social`, and
§6.2's `buildDebriefModel` runs as planned (its `why`, truth line and `otherProfile` call the JS
evaluator on the merged cells). The bootstrap carries `deductionReveal` whenever `disclosed` is true, so a
reload shows the same debrief. `solution` never ships, even after disclosure: the merged cells give the
same answer and nothing reads it.

### 3.5 Running the consequences (the action split)

Every deduction action list (`stakes` lists, `stakes.suspects.*`, `escalation[].actions`, `onClose`,
`favours.*.onBackfire`) is run by the server, which splits each action:

| Action type | Run by | How |
|---|---|---|
| `set_global` | server | `write_server_globals!` (the `apply_credit_on_pass!` path, `game.rb:468-485`); the global is server-owned (§4) |
| `complete_task` | server | `complete_task!(id, trusted: true)`; the task joins the server-completed-only set (§4), so the client's own POST is refused (`game.rb` the `!trusted` guard in `complete_task!`) |
| `solvedTask` (implicit) | server | `complete_task!(trusted: true)` when every outcome is right, else `skip_task!` (`game.rb:5996`) |
| `fail_mission` | server | writes `mission_failed` (the reason) as a server-owned global (§7 Q1) |
| everything else (`reveal_hostiles`, `remove_item`, `deduction_tamper`, toasts, sounds) | client | returned in `effects` as `{ token, actions }`; the client runs them through `window.applyActions` and writes `ded_ran:<token>` (client-private) |

An action's `condition` is evaluated by the server with `ActionCondition` for server-run actions; for
client effects it is passed through and evaluated by `applyActions` as today. `at` and `cost` keep their
meaning. `give_item` stays banned (DL14).

**Finish** (`deduction/finish`). §5.5's steps 1 to 4 move into one server request, in the plan's order:
collect by token (task actions filtered only by `t:`), run the non-task server actions, then the tasks
one at a time (the solved task, collected `complete_task`s, `onClose`'s), moving every task of the
conclusion aim to the end and running `onClose`'s gate `set_global`s just before them, then `onClose`'s
remaining actions. Each server step records its token as it runs. The client effects come back in two
groups, `collected` then `onClose`, which the client runs in that order after the answer.

- **Conclusion.** When a conclusion-aim task concludes the mission inside this request, the handler calls
  `record_server_mission_concluded` (`game.rb:231`) and the answer carries `serverMissionConcluded`, so
  the client shows the ending as it does for a credit (`objectives-manager.js:961`). A credits ending is
  unchanged: the server writes the credits global, it comes back in `serverGlobals`, and the music entry
  calls `/conclude`.
- **Unsettled.** If a task is refused or the conclusion gate is unmet (`unmet_conclude_requirements`,
  `game.rb:8613`), the server stops before `onClose`'s remaining actions and answers `settled: false`;
  `finished` stays false. The client toasts §5.5's "could not be closed yet" line; the next Finish skips
  every recorded token.
- **What goes away on the client.** The awaited one-at-a-time task loop, the pre-check and post-check of
  the gate, the second `syncConfirmed()`, and the held-conclusion-task listener: the server holds every
  deduction global, so nothing races. The client keeps step 0 (the ending warning, asked before the
  request; the request sends `endingConfirmed`), one `await syncConfirmed()` before the request (so
  globals the gate reads that the client wrote, such as ink's, are on the server), movement and the
  inventory guard (§5.5), and step 5's view change. The server can say in the close answer whether
  Finish ends the mission (`finishEnds`), which step 0 needs.

**Fits the existing paths.** Server-run globals and tasks are exactly how a gate's `creditOnPass` works
(`apply_credit_on_pass!`, `game.rb:468`): server-written globals on a read-only list, trusted task
completion, results echoed in `serverGlobals` / `serverCompletedTasks`. No new client applier is needed.

### 3.6 Favours

`deduction/favour`: refuses unless `favours[s]` exists and `s` is not in `favours`. Best-effort check:
the favour `item`, if set, is in the server's inventory record. Then earns every cell of `s`, records the
favour, writes `deduction_favour_<s>` (server-owned), and if `truth[s]` is guilty runs `onBackfire`
through §3.5's split. The answer carries the cell entries (the client grants them with one batch toast,
as §5.5 says) and the effects, the `remove_item` of the favour item first. A backfire discloses guilt by
consequence, which is §3.4 of the plan's design; nothing changes there.

## 4. Outcome state other systems can read (S5)

All of these are written only by the server and are read-only to a client sync: a new memo
`player_state['serverDeductionGlobals']`, derived at creation like `serverCreditGlobals`
(`game.rb:362-378`), is unioned into `server_owned_global_name?` (`game.rb:203-207`) and into the
read-only list of `merge_global_variables!` (`game.rb:961-990`). They are **not** added to
`SERVER_OWNED_GLOBAL_NAMES`, so the client still sees them (`client_visible_global?`, `game.rb:243`): ink,
music entries and listeners read them as ordinary globals, and they reach the client in `serverGlobals`
on the answer that writes them. A mission declares in `globalVariables` the ones its ink reads (DL13).

| Global | Type, default | Written (server) | Typical readers |
|---|---|---|---|
| `deduction_verdict_<s>` | string, `""` | at the verdict | the suspect's ink, the unique-item choice (§7.4, §7.8) |
| `deduction_outcome_<s>` | string, `""` | at disclosure (the verdict under `reveal: "now"`, else close or decline) | handler ink, credits, `debrief.notes` |
| `deduction_closed` | bool, false | at disclosure | ink, tasks, credits |
| `deduction_wrong_calls` (new) | int, 0 | at disclosure; under `reveal: "now"` after each verdict | end-game encounters, gates, ink (Eldritch Hacker: a summoning with other stats, the hostile half) |
| `deduction_missed` (new) | int, 0 | same | same |
| `deduction_right` (new) | int, 0 | same | debrief-independent scoring, ink |
| `deduction_solved` (new) | bool, false | at disclosure: every outcome right | gates, ink, credits; the solved task mirrors it |
| `deduction_favour_<s>` | bool, false | at the favour | ink |
| `mission_failed` | string, `""` | by a deduction `fail_mission` | credits, closing cards, ink (§7 Q1) |
| every global named by a `set_global` in a deduction action list | as declared | when that action runs | gates (`playerMayPassIf`), `concludeRequires.globals`, timers' `cancelOnGlobal`, ink |

Not server-owned: `deduction_decidable_<s>` (from the held set only, the client writes it with the
nudge), `deduction_faded_<fact>` (tamper is client-side), and the runtime's private `ded_mark`,
`ded_seen`, `ded_nudged`, `ded_kow`, `ded_faded`, `ded_saved`, `ded_ran` and `trig_fired` globals.

**Server-checked gates.** A door gate whose `playerMayPassIf` is one of these globals is server-owned by
`server_owned_global_name?`, so `gate_splits?` (`game.rb:293-298`) treats it as a provable path and the
server checks it on the passage, as it does for credit globals. `concludeRequires.globals` is checked by
`unmet_conclude_requirements` from server state. So "a wrong call opens the hostile half" or "a right call
lets the player into the vault" is enforced by the server with no new gate code.

**Encounters.** Eldritch Hacker's "a summoning with other stats" needs no new engine either: the author
pre-places the variants as hidden foes (§5.7) and `onClose` reveals one with a `condition` on
`deduction_wrong_calls` (a client effect, run after the server has written the count). A stat scaler
keyed on a global is an engine feature for later, not part of this design.

**Before disclosure, nothing outcome-derived is visible.** The counters and outcomes are written at
disclosure, never earlier, under `reveal: "end"`; the server keeps `wrongCount` private until then. A
consequence that should bite before the player knows (the cult quietly grows stronger after a wrong
accusation) is §7 Q2.

## 5. Reload, debrief, retry, KO, offline, and the opt-in contract

- **Reload.** The bootstrap carries `deductionCase` (the client view), the earned cells' entries, the
  skeleton, `deductionReveal` once disclosed, and `deductionEffects`: the issued effects whose tokens the
  client has not marked (`ded_ran:<token>`). The runtime runs those on `game_loaded`, so an answer lost to a
  reload or a `pagehide` still has its effects (the hostile still appears). On load with `closed` true and
  `finished` false the runtime calls `openDebrief()` as §5.5 says; the board picks `'retry'` when `retry`
  is `due`, else `'debrief'`.
- **The debrief** is built from the merged reveal; nothing in it waits on the server. Finish is the only
  debrief call.
- **Retry** lives on the server (`retry: none | due | used`); a reload on the panel shows the panel again
  until a button is chosen, and never shows the panel after (§5.5's rule, now enforced by state the
  client cannot clear).
- **KO.** `npc_ko` on a suspect posts a `ko` verdict; `reconcileKOs()` (on `game_loaded`, `room_entered`,
  before close) posts any KO'd suspect without a verdict and sends the list in the close request. The
  first-punch warning stays client-side.
- **Offline or failed requests.**
  - A verdict from ink is awaited like `#give_item` (`processGameActionTags` is async and awaits
    `giveItem`, `minigames/helpers/chat-helpers.js:54`, `:141-145`), with a 5 s limit, so ink that reads
    `deduction_verdict_<s>` or, under `reveal: "now"`, `deduction_outcome_<s>` on the next line sees the
    server's value. On a failure or the limit, the runtime stores the pending verdict in a client-private
    global `ded_pv:<s>` (`{ value, kind }`), toasts "Your call is noted; it will be filed when the
    connection is back.", and retries after each successful `stateSync` sync and on `game_loaded`. The
    mark stays locked meanwhile. The server keeps the first verdict, so a repeat is harmless.
  - A cell claim that fails is kept as `ded_pf:<fact>` (`{ via, id }`) and retried the same way; the fact
    shows only once the server answers.
  - Close, retry, favour and Finish that fail leave the case as it was on the server; the board shows the
    §5.5 "could not be closed yet" line (Finish) or "Couldn't reach the case file. Try again." (the others)
    and the player tries again. All six routes are idempotent, so a request that reached the server but
    whose answer was lost replays the stored result.
  - A 403 or a format conflict is handled as `state-sync.js` handles it today.
- **Opt-in contract (§4.10).** Without `social.deduction`: the new bootstrap step returns before touching
  the payload (byte-identical, T5); `initialize_player_state` seeds no `serverDeductionGlobals` key and
  `player_state['deduction']` is never created, so `player_state` is byte-identical too; the read-only
  unions add nothing; `grantFact`'s new branch is skipped because there is no `skeleton`; the six routes
  answer 404. A game created before its scenario opts in never gains the feature (rows keep their copy).

## 6. Plan impact, section by section

For a writer folding this in. "Replace" means the old text is wrong under S7; "add" is new.

**§1 (purpose and scope).** Replace the P10-S bullet ("strips `solution` ... required before any real
mission") and the out-of-scope bullet "A server verdict route. Grading stays in the browser" with: the
server holds the case and grades (this note); the board, nudge and debrief run in the browser on held
clues and public counts. Note S7 as the decision.

**§3 (design summary).** §3.1 "Truth": the truth is computed by the server; the browser never has it
before disclosure. §3.4: the backfire is decided by the server. §3.8, §3.9: verdicts and stakes go
through the server; state that consequences fire at disclosure (or at an authored `at: "verdict"`).
§3.10: the debrief is built from the reveal.

**§4.1 (`social.deduction`).** Add a "What the browser receives" paragraph: §2.1's kept, removed and
derived lists, and the `skeleton` shape. Add the action split table of §3.5 (which types the server runs).
`fail_mission`, `set_global` and `complete_task` in these lists are server-run. Note that `solution` stays
an authored cross-check for the validator only.

**§4.2 (fact `deduction` field).** Replace the DL30 bullet: cells are always withheld until earned;
`revealsFacts`, `flagRewards` `grant_fact` and feed posts are now allowed (server-earned, the preferred
route for S3's pickups); client routes are claimed through `deduction/fact` and checked against `routes`.
Add: a cell's id must not contain a clue id (DL31).

**§4.4 (globals).** Rewrite the "Written by" column: `deduction_verdict_<s>`, `deduction_outcome_<s>`,
`deduction_closed`, `deduction_favour_<s>`, `mission_failed` (from a deduction list) are server-written
and read-only to the client. Add the four S5 rows of §4 (`deduction_wrong_calls`, `deduction_missed`,
`deduction_right`, `deduction_solved`). Add the rule that every `set_global` target in a deduction list
is server-owned.

**§4.5 (saved state).** Remove `deduction_case`, `ded_v:<s>`, `ded_fav:<s>` and the server-run tokens
from the client table; add `player_state['deduction']` (§3.3) and the client-private `ded_pv:<s>`,
`ded_pf:<fact>`. `ded_ran:<token>` stays for client effects only. Replace the sync-deltas paragraph
("Owner: the client; the server decides nothing") with: the case record is server-owned
(`SYNC_DELTAS_PLAN.md` §11's server-owned class, like `earnedFacts`); the client's remaining private
globals stay per-key deltas.

**§4.10 (opt-in contract).** Invariant 6: replace with "the server serves `social.deduction` only as its
public view (§2.1) and withholds unearned cells; a scenario without `social.deduction` gets a
byte-identical bootstrap **and `player_state`**; the six routes answer 404". Invariant 7: the runtime
writes no `deduction_case` or `ded_v` global. Add **invariant 10, no hidden truth before disclosure**:
the bootstrap of an open case has no `solution`, no action list, no unearned cell entry, no
`onBackfire`, `debrief.notes` or `twistNote`; the runtime never calls `truth`, `grade`,
`settlingFacts` or `deciders` before disclosure. Rewrite "Answer key" to this design. Replace the
closing "separate check" (every cell present in `intelFacts`) with its opposite: no unearned cell present.
T5 grows into the Rails tests below; add T10 for invariant 10.

**§5.1 (evaluator).** `cellsOf(deduction, intelFacts)` builds cells from `deduction.skeleton` plus the
held entries' `deduction` fields when a skeleton is present (the validator and the server pass the full
table and no skeleton). Mark `truth`, `grade`, `gradeVerdict`, `settlingFacts`, `deciders` as
server-and-debrief functions. Replace "Every cell is present" with §2.2's argument. Conformance file: add
`skeleton`-shaped inputs, and a property case set: for each case, the held-set functions give the same
result from skeleton plus held as from the full table.

**§5.3 (ink tags) and §5.4 (actions).** The verdict tags and `verdict` / `verdict_close` actions await the
runtime's server call, like `#give_item`. `grant_facts` on cells goes through the claim. `fail_mission`
outside a deduction list is unchanged (client); inside one the server runs it.

**§5.5 (S21 runtime).** Rewrite: `recordVerdict`, `close`, `submitFinal`, `retryCall`, `declineRetry`,
`doFavour`, `finishDebrief` become async calls to §3.1's routes, applying the `case` view and effects;
add `claimCell`. `getState().truth` is null until disclosure. Finish shrinks to step 0, one
`syncConfirmed()`, the request, then running the two effect groups and step 5's view (§3.5 "What goes
away"). "The answer key and facts" paragraph: replace with this design. "The solved task": the server
completes or skips it; the server-completed-only set makes DL14's error a second line of defence.
Persistence: §5 above. Add the offline queue (`ded_pv`, `ded_pf`) and the effects replay on load.

**§5.8 (Ruby port).** Move to `lib/break_escape/deduction_eval.rb` (plain Ruby); the validator
`require_relative`s it. Add `truth`, `grade`, `settling_facts`, `deciders`, `held_deciders`,
`by_count`. Add a Rails minitest that runs the conformance file through it (no node needed), beside the
existing node-spawns-ruby test. Add `lib/break_escape/action_condition.rb` with its own conformance file
shared with `utils/global-condition.js`.

**§6 (board).** §6.2: the model reads the skeleton for hidden cells and the `case` view for verdicts and
disclosed outcomes; `buildDebriefModel` takes the reveal-merged `social`. §6.6: the final call is one
`deduction/close` request carrying its verdicts. §6.7's hidden-results rule is unchanged (now enforced by
the server).

**§7 (authoring).** §7.3 and §7.4: unchanged in what authors write, plus: write per-suspect lists and
`onBackfire` freely, they no longer ship. §7.11 / §5.7: name hidden foes by role, not by suspect (DL31
warning). Add: an `at: "verdict"` action under `reveal: "end"` discloses that outcome.

**§8 (lints).** DL30 reversed: error when a cell has **no** route the server can earn or check (a route
whose `via` and `id` it cannot resolve), no longer for the award routes. New **DL31** (warning; error in
the fixtures): a cell id that contains a clue id; a hidden foe whose id or `displayName` contains a
suspect's id or name. DL9 adds a warning per `at: "verdict"` action under `reveal: "end"`. New check
(error): a global that a deduction `set_global` writes is also written by a client route (ink
`#set_global` or `~ x =` on a declared global, a client `set_global` action, an eventMapping), because the
server ignores client writes to it. DL13 adds the four S5 globals when ink reads them.

**§9 (fixtures).** No authored change. Each fixture's expectations that read client-side truth (the
fixture tests of the runtime) run against a server stub (node) and, in the live proofs, the real server.
Fixture A's favour backfire and B's report-then-close are the first live checks of the routes.

**§10 (packets and waves).** Replace P10-S with three server packets; move P10-B's file:

| Id | Scope | Owns | Model | After | Proof |
|---|---|---|---|---|---|
| **P10-B** (changed) | §5.8 at `lib/break_escape/deduction_eval.rb`, the server's extra functions, and `action_condition.rb` with its conformance file | `lib/break_escape/deduction_eval.rb`, `lib/break_escape/action_condition.rb`, their tests | `opus55` | P10-A | conformance green in node and Rails; rubocop clean |
| **P10-S1** Public view and cells | §2.1 view and withholding, `deduction/fact` with its checks, `earned` union, `grantFact`'s branch is P10-U1's | `deduction_case.rb` (view, fact parts), `earned_facts.rb` (the union), the route, `deduction_bootstrap_test.rb`, `deduction_fact_test.rb` | `opus55` | P10-B | T5, T10 server half; byte-identical bootstrap and `player_state` for m01, sis01, `test_simple_success` |
| **P10-S2** Verdicts, close, retry, favour | §3.3, §3.4, §3.6, server-owned globals (§4 memo and unions) | `deduction_case.rb` (case parts), `game.rb` (memo seed and the two unions only), routes, `deduction_case_test.rb` | `opus55` | P10-S1 | every refusal rule, both `when`s and `reveal`s, retry, favour backfire, disclosure timing (no outcome-derived global before disclosure) |
| **P10-S3** Finish and the action split | §3.5 | `deduction_case.rb` (runner, Finish), the route, `deduction_finish_test.rb` | `opus55` | P10-S2 | task order with the conclusion aim last, `serverMissionConcluded`, unsettled path, idempotent replay, client write to a server-owned global ignored |

P10-S1 to S3 go in wave 2 (S1 can start beside P10-B once the port's signatures are fixed). P10-U1 and
P10-U2 code against a route stub with the answer shapes of §3.1 (the stub is part of P10-S1's handover),
so they need not wait; their live proof waits for S3. Remove "built only once AP-1 is approved" (AP-1 is
approved). Builds go to `opus55` (AGENTS.md "Choosing a model": game and server builds); every review
round whose delta touches what the server serves or withholds stays on Opus, not a Sonnet delta review
(AGENTS.md "Cheaper later rounds"). §10.3 shared-file owners: add `games_controller.rb`,
`config/routes.rb` and `game.rb` (P10-S1 to S3, in order), and `systems/social-intel.js` (`grantFact`'s
branch, P10-U1).

**§11 (tests).** Add Rails tests: the public view (every removed key absent, the skeleton exact, unearned
cells absent, an earned cell present), each route's refusals and idempotence, disclosure timing under each
`when` and `reveal`, retry, favour, Finish ordering and the unsettled path, server-owned globals ignored
on sync, the fact-claim checks. Node: the skeleton property test (§5.1), the runtime against a route stub
(offline queue, effects replay on load, `truth` never called before disclosure), `grantFact`'s pending
branch. Live proof (Haiku, each fixture): read the bootstrap JSON in the page and assert invariant 10,
then play to the debrief with a reload before and after close. §11.7 back-compat: T5 and T10.

**§13 (decisions).** §13.3 and §13.7: replace the rows that say grading stays in the browser and that
P10-S strips only `solution`. §13.8: close AP-1 (approved 2026-12-02, widened by S7). `APPROVAL_LOG.md`:
AP-1's status (the orchestrator's job, not this note's).

## 7. Open questions for the user

1. **`mission_failed` ownership.** A deduction `fail_mission` writes it server-side. If the same mission
   also fails from ink or a client action, the server must still accept those. *Recommendation:* make it
   sticky rather than read-only: a client may set it, but once the server has written it, a client change
   is ignored.
2. **Consequences before the player knows.** Under `reveal: "end"`, should a wrong call be able to change
   the world before the close (the cult grows stronger, unexplained)? It needs server-only globals that
   the client never sees, which no gate or encounter can use without showing something. *Recommendation:*
   not now; consequences fire at disclosure, and a mission that wants them earlier uses `reveal: "now"` or
   an `at: "verdict"` action.
3. **How strict the cell-claim check is.** *Recommendation:* the light check of §3.2 (declared route,
   NPC met or room reached). Tracing every trigger and ink line on the server would cost far more than the
   cheating it stops, and the user asked for best effort.
4. **Ink is served whole.** A player who reads the ink files can learn what a witness would say (L10).
   *Recommendation:* accept it as the best-effort limit; reviewers already check tone parity (§7.1), and
   S12 keeps lies out of clues.
