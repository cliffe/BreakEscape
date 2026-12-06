## 11. Test plan

The layers are those of `IMPLEMENTATION_PLAN.md` §2.1. Every test uses copied fixtures, never live
mission files. Each file runs with `bin/test-js <file>`.

Saved state is one small global per thing (§4.5), so a test that reads or asserts it names the global:
`ded_v:<suspect>` for a verdict, `ded_mark:<suspect>`, `ded_fav:<suspect>`, `ded_nudged:<suspect>`,
`ded_kow:<suspect>`, `ded_seen:<fact>`, `ded_faded:<fact>`, `ded_saved:<fact>`, `ded_ran:<token>`,
`deduction_case` for its scalars, and `trig_fired:<triggerId>` for a fired trigger. No test reads a
`deduction_state` or `scenario_triggers_fired` object.

How a new node test loads engine modules follows the module loading rule of §5: it either copies each
imported file (and their static imports) into its temp folder, or rewrites each static import to a
`data:` stub, as `test/js/add-capture-action.test.mjs` does. A test file for a new module copies the
module's full static closure. The opt-in tests T0 to T9 are defined in §4.10; the cases below that carry
a T number are those tests, and each is owned by the packet that names it.

### 11.1 Evaluator (`social-deduction-eval.test.mjs`, P10-A)

The reference for the conformance cases and the two whole-fixture checks below is the prototype in
`deduction/sim/`: `eval.js` (with its full-enumeration oracle), `fixtures.js`, `run.js`, `strategies.js`,
`extra.js` and `mutations.js`, run as `node run.js [A|B|C|D]` (D with `--max-old-space-size=12000`). P10-A
seeds `conformance.json` from it.

- Every case in `conformance.json` gives the expected status and per-profile values.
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
  (P10-A ports them from `deduction/sim/fixtures.js`; each K packet keeps its own fixture's atoms in step
  with what it builds; witness topic orders are atoms): (1) in no reachable state does the evaluator say U while full enumeration decides the suspect
  (a failure means the fixture needs a chained inference, risk 6); (2) every terminal state decides every
  suspect, in normal mode only; after a wrong call or a KO, DL6's rule is asserted instead (A's
  KO-Marsh-plus-wrong-call terminal leaves Ishikawa U, accepted: §9.2 "After a wrong call", §13.6 R6F-3;
  A's atoms include the glass's lost-lift outcome and the bar staff's fallback topic, and D's the glass's
  lost-lift outcome and the steward's fallback topic). B, A and C run in full (about a second each); D
  (millions of states, a minute or two in full in the sim) runs sampled by default and in full behind a flag. For every fixture the same walk records the table of (`decidedBy`, direction) over every step at which
  a suspect turns decidable; each value seen must occur both ways, except the one-way pairs the test lists
  (B: `count` only clears; risk 18).
- Malformed data: `evalRule` and `truth` throw on a rule that fails `validateRule`; a fact with an
  undeclared suspect, clue or slot is left out of `cellsOf`.
- `gradeVerdict`: the four outcomes, and `clear` with kind `none` on a guilty suspect is `missed_guilty`.
  `grade`: `null` is graded as clear; `counts` has the six keys of §5.1.
- `heldFromGlobals`: only `true` counts (not `"true"`, not 1).
- Purity: the module source contains no `window`, `document`, `import` or `Math.random`.

### 11.2 Ink tags (`social-tag-processor-deduction.test.mjs`, P10-G)

- `#grant_fact:x` **with the runtime stub installed** calls `deductionRuntime.grantFact('x', { source:
  'ink' })` once and imports nothing. **Without it**, it calls the stubbed `window.applyActions` with
  `[{ type: 'grant_fact', fact: 'x' }]` and `{ source: 'ink' }` once, and imports nothing (no new static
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
- Nothing fires before `game_loaded`. Saved-inventory restores emit `item_picked_up` **before**
  `game_loaded`, so they never reach a trigger and need no ignore entry; only a first load that takes
  `startItemsInInventory` (no saved inventory) emits pickups after it. The ignore map is built only from
  `startItemsInInventory`, and not at all when `gameScenario.playerInventory` is an array. Cases: with
  `startItemsInInventory` holding `{ type: 'id_badge', id: 'x' }` and no `playerInventory` key, an
  `item_picked_up:id_badge { itemId: 'x' }` emitted after `game_loaded` (the restore-pickup emit) runs no
  trigger and `trig_fired:<id>` is not written; a second pickup of x, and a pickup of any other id, run as
  usual. With `playerInventory: []` beside start items the map is empty. With `playerInventory` holding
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
  { npcId }` event per id; no `setNPCHostile` call and no runtime call; the action has no `room` key.
- `lose_ally`: the global set; `walkNPCOut(npc, {})` when the NPC is registered and the method exists,
  otherwise `setNPCVisible(npc, false)`; no `removeNpcFromScene` call; `leave: false` skips the leaving.
- `set_global` still emits on every call, same value or not (back-compat item 1); `at` and `cost` keys
  are ignored by every type.
- `verdict`: `{ type: 'verdict', suspect: 's1', value: 'clear' }` calls `('s1', 'clear', 'trust')`;
  `{ ..., kind: 'trust' }` the same; no value or kind gives `('guilty', 'act')`.
- `grant_facts { facts, place }`: each fact through `grantFact` with no per-fact toast, then one toast
  titled "Case file", "Noted: <n> clues from <place>", counting only facts not held before; nothing new
  held, no toast.
- `deduction_tamper` passes `emptyText` to the stub's `tamper`.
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
- Verdict-time order: the non-task actions run in the same tick as `recordVerdict` and
  `ded_ran:v:<sid>` is written right after them (each write sends one key); a verdict-time `complete_task` left `active` (a stubbed failed save) is run
  again by the next Finish and only once. A right reveal-now verdict given while undetermined toasts "Right
  call, but the evidence hadn't decided it yet."; `decidedAtVerdict` is stored either way.
- Under `when: "final"` with an `escalation` step at 2: two `wrong_guilty` outcomes at close set
  `wrongCount` 2 and Finish runs the step.
- `setMark`: persists to `ded_mark:<suspect>` and syncs that one key; returns `{ ok: false }` and changes nothing
  after that suspect's verdict (a KO included) or after close. `submitFinal`: refused without writing when
  `final` is not allowed, the case is closed, `requireGlobal` is false or `requiresAll` is unmet (as a
  console call would try); otherwise `reconcileKOs`, a `final` verdict from each mark (undecided as clear),
  `close()`, and one `showView` call on the stub board. `grantFact`: synchronous (`se_intel_x` true in the
  same tick), flip-only, the same "Noted" and "Ready to approach" toasts as `apply-actions.js` on the first
  grant and nothing on a repeat. `getState`: `{ state, truth, held, decidable }` with ids only.
- The debrief opens once (`openDebrief`): `showView` on the current deduction board when there is one,
  otherwise a launch after the idle wait; never twice; the flag clears when the board closes.
- No auto-close: every suspect with a verdict shows `closeHint` once and leaves the case open.
- Close: globals written (`deduction_case.closed`, the `ded_v:<suspect>` records), the debrief opened through `openDebrief()` (with the stub board
  current: one `showView`; from a stub chat that is open: no launch until it closes, and a tag after
  `#verdict_close` on the same line still sees the chat's NPC id), `syncConfirmed` started alongside; no
  close-time action and no task has run before Finish. With a retry due, only `deduction_case` and the `ded_*` globals are written:
  a stub listener on `global_variable_changed:deduction_closed` (and on an outcome global) has not fired
  when the panel shows; it fires once after "See the debrief", or after the retried close.
- Finish order: collected non-task actions (so `mission_failed` is written), then `syncConfirmed`, then
  the tasks awaited one at a time (`completeTask` or `skipTask` for `solvedTask`, then the collected and
  `onClose` tasks), then `onClose`'s non-task actions last (the ending global after every task); each list
  runs once; `syncConfirmed` returning `false` still runs the tasks outside the conclusion aim and logs
  (the conclusion aim's wait, "Conclusion gates" below); a "reload" with
  `debriefPending` reopens the debrief.
- Finish failures: a second call while the first is running returns at once (`finishing`); a task left
  `active` after its call (a failed save) stops before step 4, keeps `debriefPending`, toasts; so does a
  conclusion-aim task left `completed` while the stubbed server returned a `warning` and the conclusion
  aim's `concludeRequires` names a task or global not yet met (the gate check, §5.5 step 3, success-screen
  endings only), and a later
  Finish runs only what is not yet recorded (`ded_ran:t:<taskId>`, `ded_ran:c:<sid>`, `ded_ran:e:<n>`); a "reload" in the middle of
  step 3 runs the unsettled tasks on the next Finish and never repeats a settled one; movement is disabled
  from the call until step 4 and given back on every path.
- Engine ending warning (§5.5 step 0, DR-1; `window.endingCheck` stubbed): with `needsAnswer()` false,
  Finish never calls `confirm`; with it true and "Keep going", nothing is collected, run or recorded,
  `debriefPending` stays true, movement and the guard are given back, the step 0 toast shows, and the next
  Finish asks again; with "End the mission now", Finish runs through. Held conclusion task: the stub
  `completeTask` leaves the conclusion task `active` with `hasHeld()` true; the run is held (no step 4,
  the step 0 toast, not the "could not be closed" one), and a later
  `objective_task_completed:<taskId>` runs Finish again, which reaches steps 4 and 5 with `onClose` run once.
  With `__ending_held` naming that task in the saved globals, the runtime's `game_loaded` listener, added
  after a stub `restoreHeld` listener on the same dispatcher, re-arms that listener and opens the debrief.
- The debrief launch goes through the registry (S24): with a stub `minigame-registry.js`, `openDebrief()`
  calls `startRegisteredMinigame('case-file', { minigameData: { mode: 'deduction' } }, { view })`; the
  ending-check overlay present in the DOM counts as busy for the idle wait.
- The view closes the overlay before calling `finishDebrief()` and does not await it.
- Retry (`retry: 1`, `when: "final"`): a losing final call shows the retry panel before any debrief, with
  no suspect named; "Try again" clears the final verdicts (each `ded_v:<s>` written `null`), their verdict globals, `closed` and
  `debriefPending`, unlocks those marks, and calls `showView('board')`, once; a loss resting on a
  KO or a report shows no panel; `retry: 0` shows none; a "reload" at the panel reopens the panel, not the
  debrief; after "See the debrief" (`declineRetry()`, which sets `retryUsed`, writes the held-back globals
  and awaits the sync before `showView('debrief')`), a "reload" reopens the debrief, never the panel, and so
  does the next load after a Finish stopped on an unsettled task. Close or Esc on the panel calls
  `declineRetry()`. A board opened with no `view` while the retry is due opens on the panel, and its footer
  has no "View the debrief" until the retry is resolved.
- Task collection: a suspect's own `complete_task` in a close-time list, a "reload" between step 2 and step
  3, and the task runs on the next Finish (task actions are filtered by `ded_ran:t:<taskId>` only).
- The solved task belongs to the runtime: after a lost case has called `skipTask` for `solvedTask`, a
  later Finish, a retry panel's "See the debrief" and a reload each leave it skipped (the stub
  `completeTask` is never called with that task id by any runtime path); only a won case calls
  `completeTask` for it. The rule that no ink tag, mapping or action may name it is a validator case
  (DL14, §11.5), not a runtime one.
- Movement and the success screen: with a stub success screen that opens after 1 s idle and a sync that
  takes 3 s, movement is given back right after step 4's actions and before the sync, so the screen saves
  `false` and Close leaves the player able to move; the runtime restores only the value it found. With a
  stub where a conclusion-aim task concludes the mission and two other tasks take 1.5 s each, the
  conclusion-aim task is called last in step 3, so the screen cannot open while movement is held. With a
  credits ending set in step 4, movement stays held until the stub `BondVisualiser.isOpen()` turns true,
  and is given back after 10 s if it never does.
- The debrief and the credits visualiser: with `debriefPending` and a concluded game both set on load, the
  debrief opens only after `BondVisualiser.isOpen()` turns false.
- The debrief's idle wait: with a fake clock and a 250 ms poll, `openDebrief()` launches only after 1 s of
  continuous idle (a minigame that opens at 600 ms and closes at 700 ms restarts the second); with a stub
  `npcManager._delayedMappings` holding a pending entry it does not launch until the entry is gone and a
  further second of idle has passed (a stub phone launch 500 ms after the entry is removed finds no board
  to end).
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
  pulp form with `voice: "pulp"`) and announces it; nothing else about the outcome shows.
- `markSeen()`: writes `ded_seen:<fact>` `true` for each held clue fact not already marked, through
  `writeGlobal`, one key per write and nothing for a fact already seen; `getState().state` reads them back
  after a "reload".
- Announcements: install creates one `role="status"` / `aria-live="polite"` node and one `role="alert"`
  node, uninstall removes both, a second install leaves one of each; every runtime toast also sets the
  matching node's text (the first-punch and close-failure toasts in the alert node, type `warning`, 10 s).
- Every runtime string comes from `deductionStrings(voice)`: with `voice: "pulp"` the tamper default and
  close-hint default toasts read their pulp rows.

`social-deduction-runtime-events.test.mjs` (P10-U2):

- KO: `npc_ko` for a suspect records `ko` under `anytime` and under `final` (judged at the close);
  ignored for a non-suspect; the first `npc_attacked:<s>` with `wasFriendly` toasts once (with the strict
  line in a strict case); `reconcileKOs` gives a verdict to a suspect `isNPCKO` reports, on `game_loaded`,
  on `room_entered`, and before grading in `close()` and `submitFinal()`.
- Tamper: fades the first unheld, unfaded fact; returns null when none (toasting `emptyText` when given,
  nothing otherwise); after close, recorded and nothing else. The default toast (type `warning`) names the
  faded fact's suspect and slot label; `tamperText` or the action's `text` replaces it. Each fact of the
  list already held when it runs goes into `ded_saved:<fact>` (`true`) once.
- Favour: removes the favour item at once, while the stub chat is still open, by calling the unchanged
  action with `{ type: 'remove_item', item: '<favour item id>' }` through the stubbed `window.applyActions`
  (the key is `item`; no `now`, `wait`, `text` or `keepalive` key), grants every
  cell with one batch toast ("Noted: <n> clues from <name>'s favour"), records it, runs `onBackfire` only
  for a guilty suspect, only once; a "reload" with the favour recorded and the item restored re-removes it
  when the restore's `item_picked_up` for that id arrives (not on install), through the runtime's own
  `item_picked_up:*` listener with no `triggers` block in the scenario, again with the key `item`. The
  favour is recorded in `ded_fav:<suspect>`. A favour stays on offer after a non-KO verdict on its suspect (`doFavour` checks no verdict).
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
  of bytes. Retry clears each `final` verdict by writing `null` to `ded_v:<s>` (the global is deleted).
  The same assertion for the triggers module (`social-scenario-triggers.test.mjs`): one `trig_fired:<id>`
  write per firing. No test reads a `deduction_state` or `scenario_triggers_fired` global; the
  `deduction_state` name is absent from every written key.

