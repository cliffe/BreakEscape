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
    // only cells whose suspect, clue and slot are all declared; any other fact is left out of every count
export function evalRule(rule, suspectId, ctx)            // -> 'T' | 'F' | 'U'   (§4.3, pigeonhole step included)
export function evaluateSuspect(suspectId, heldIds, deduction, intelFacts)
    // -> { status, profiles: { <pid>: 'T'|'F'|'U' }, matched: <first T pid>|null,
    //      byCount: [{ clue, how: 'count'|'pigeonhole'|'markedForced' }],
    //      decidedBy: 'card'|'count'|null }   (rules below)
export function evaluateAll(heldIds, deduction, intelFacts)   // -> { <sid>: evaluateSuspect(...) }
export function truth(deduction, intelFacts)              // evaluateAll with every cell held
export function isDecidable(suspectId, heldIds, deduction, intelFacts)   // status !== OPEN
export function gradeVerdict(value, truthStatus)          // -> 'right_guilty'|'wrong_guilty'|'missed_guilty'|'right_clear'
export function grade(verdicts, deduction, intelFacts)
    // verdicts { sid: 'guilty'|'clear'|null }; null is graded as clear (the close rule, §3.8), so call it at
    // or after close. -> { perSuspect: { <sid>: outcome },
    //      counts: { right_guilty, wrong_guilty, missed_guilty, right_clear, right, total } }
    //      (right = right_guilty + right_clear; the debrief's summary reads right and total)
export function settlingFacts(suspectId, heldIds, deduction, intelFacts)
    // the smallest set of unheld cells that decides the suspect. Candidate order: the suspect's own unheld
    // cells first, then every other unheld cell, each group in fact order. A single cell if one decides (the
    // first in that order), else the smallest pair (lexicographic in that order), else every unheld cell of
    // that suspect (for the debrief)
export function deciders(suspectId, heldIds, deduction, intelFacts)
    // every single unheld cell that alone decides the suspect, in the same order (DL6's "needs one of <facts>";
    // empty when only a pair or more decides)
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
the runtime calls it with the held set at the verdict (at close for a suspect with kind `none`) and stores
the result in the `byCount` field of `ded_v:<s>` (§4.5); the debrief model reads the stored list. It reads only
the leaves that decided: for a guilty suspect those of `matchedClause`, for a clear one those of
`brokenClause`, so a profile that did not decide adds no line. A `has c`
that is F is listed as `count` only when `remaining(c) = 0` **while the suspect's slot still has a hidden
cell** (a fully revealed slot decides first and is not listed). A `has c` that is T is listed as
`pigeonhole` only when `remaining(c) > others(s, y)` and no revealed cell of `s` holds `c`. A
`markedAtLeast` that is T only because of `forced(y)` cells is listed as `markedForced` (with the slot's
first marked clue whose `remaining` is above 0 as `clue`, never one already used up), so fixture A's Marsh after the archive (H+C+A) gets a line.

**Every cell is present.** `truth` evaluates with every cell held, so it relies on the browser's
`intelFacts` holding every cell fact. That holds because no cell fact is withheld by the server (DL30,
§4.2): a fact with a `deduction` field is granted only by `#grant_fact`, a `grant_fact` action or a trigger.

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

**Tests:** `test/js/social-deduction-eval.test.mjs` (§11.1) and the shared conformance file
`test/js/fixtures/social_deduction/conformance.json`: an array of `{ name, deduction, intelFacts, held,
expect: { <sid>: { status, profiles, settling?, deciders?, matched?, byCount?, decidedBy? } },
satisfiable?: { <pid>: bool } }` cases (the optional keys, the case-level `satisfiable` for
`profileSatisfiable` included, are checked by both ports when present). The same file drives the Ruby port's test (§5.8).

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
  of `create()` in `core/game.js`). Arming late is not enough on its own, and the two cases differ:
  - **A reload with a saved inventory.** Restoring goes through `addToInventory`. A restored item carries
    `_restoredFromSave`, so it skips the add POST and emits `item_picked_up:<type>` synchronously, inside
    `processInitialInventoryItems()`, before `game_loaded`. Armed on `game_loaded`, the module never sees
    those emits, so a restored item fires no trigger and needs no ignore entry.
  - **The first load.** With no saved inventory the start items (`startItemsInInventory`) are added as new
    items. `create()` calls `processInitialInventoryItems()` without awaiting it, and it calls the async
    `addToInventory` without awaiting either; with a game id, each emit comes only after the server's `add`
    POST resolves, so these pickups arrive **after** `game_loaded`. Their payload has no restore marker.
  So when it arms, the module takes a **one-shot ignore map built only from `startItemsInInventory`**. It
  is empty when `window.gameScenario.playerInventory` is an array (the same `Array.isArray` choice
  `processInitialInventoryItems` makes, so an empty array wins and no start item is added) and empty when
  there is no `breakEscapeConfig.gameId` (every emit has already run inside `create()`). The server sends
  `playerInventory` only when the saved inventory is non-empty, and then drops `startItemsInInventory`;
  it seeds the saved inventory with the start items when the game is created (`initialize_player_state` in
  `game.rb`), so a real first load normally arrives as a `playerInventory` too and the map is empty. The
  map is a **count map** keyed by `<type>|<emitted id>`, built with each emit's own expression: `id ||
  lockRef(item)` for items, and for keys `id || keyId` where `keyId` is derived (`lockRef(scenarioData) ||
  sprite.opens_lock`), not a stored field (`systems/inventory.js`). An item with none of `id`,
  `opens_lock` and `key_id` emits `itemId: undefined`, so its key is `<type>|undefined`, and two such items
  of one type count 2: the second is dropped too, never fired. **Every handler checks first**, before
  `once`, `where` and `condition`: a payload already in a module-level `WeakSet` is dropped; else, on a
  map hit, it decrements the count, adds that payload object to the set and drops it (not marked fired, no
  actions). So two triggers on one pickup both skip it, and a handler that would have returned early
  cannot leave an entry behind to swallow a later real pickup. Later pickups of the same id run as usual.
  **The map uses the restore's own skip rules**, because an entry that never emits would stay on the map
  and swallow a later real pickup with the same key (`notes|undefined` is the likely one). Left out:
  `notepad` entries (skipped); every `/^notes\d*$/` type (`addToInventory` returns before the emit, and
  `restoreNoteFromSave` emits nothing); and every entry the duplicate check would skip (`id || lockRef`
  equal, or type and name equal), judged against `window.inventory.items` at arming. The remaining case,
  an add POST that fails so its emit never runs, leaves one entry behind (accepted, §12). An NPC
  `#give_item` flushed at unload whose add POST landed but whose emit never ran comes back as a restore
  and fires nothing (accepted, §12). Globals restore silently. After that, only real play fires a
  trigger. DL16 also warns on a `once: false` trigger whose `on` is an `item_picked_up` event (only
  `once: false`; a `once` trigger on a pickup is fine).
  **Test (owned by the triggers packet, not P10-G):** reload with a saved inventory that holds an item
  with no `id`, then pick up a second item of that type. The second pickup fires the trigger once, and the
  restored one fires nothing.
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

| Tag | Behaviour |
|---|---|
| `#grant_fact:<factId>` | **Never awaits.** With the runtime installed: `window.deductionRuntime.grantFact(id, { source: 'ink' })`, synchronous (the runtime imports `social-intel.js` statically and shows the same "Noted" and "Ready to approach" toasts as the `grant_fact` case in `systems/apply-actions.js`, whose ready title now comes from `readyToastTitle()` in `systems/social-intel.js` and `intelBoard.labels`; reuse that function, never the literal, DR-14). Without it: `import('../../systems/apply-actions.js').then(({ applyActions }) => applyActions([{ type: 'grant_fact', fact: id }], { source: 'ink' }))`, not awaited. The writer puts the value into the open chat's story itself (`systems/global-writer.js` step 3), so no engine needs passing. Unknown fact: the existing warning, nothing else |
| `#verdict:<kind>` | Verdict on the conversation's NPC: `window.deductionRuntime?.recordVerdict(npcId, kind === 'trust' ? 'clear' : 'guilty', kind, { source: 'ink' })` |
| `#verdict:<kind>:<suspect>` | The same on a named suspect (a report to a manager, a confrontation from a handler's call) |
| `#verdict_close` | `window.deductionRuntime?.close({ source: 'ink' })`, not awaited (its steps 1 and 2 run synchronously) |
| `#deduction_favour[:<suspect>]` | `window.deductionRuntime?.doFavour(suspect)`, not awaited: grant every clue on the suspect, run `onBackfire` if guilty |

**Decision on the verdict tag's name:** `verdict`, not `report`. `#report[:reason]` is already the forced
influence report for social characters (`processGameActionTags`, and the `case 'report'` branch of
`applySocialInfluenceTag` in `chat-helpers.js`), so a deduction report is `#verdict:report:<suspect>`. No shipped ink uses `grant_fact`,
`verdict` or `deduction_` tags (grep of `scenarios/**/*.ink`, 2026-10-22).

**Decision on `#grant_fact`:** add it. Witness talk is the main clue route, and without the tag every
witness answer would need a `set_global` plus a trigger, two declarations per clue.

**Cut** (R1D-23): the `deduction_reveal` action. The clear form returns as the `trust` kind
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
(`_flushPendingReply` in `person-chat-minigame.js`); `processGameActionTags` awaits each tag in turn, so
**none of the new cases awaits anything** (table above): `#grant_fact:x #set_global:y:true` sets `y` in
the same tick. `close()`'s steps 1 and 2 are synchronous and write `deduction_case` with
`debriefPending`, so a flushed `#verdict_close` on `pagehide` reopens the debrief on load. `deduction_favour` is not added to `SLOW_TAGS`: the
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
| `grant_facts` | `facts` | `place` |
| `deduction_tamper` | `facts` | `text`, `emptyText` |
| `fail_mission` | `reason` | none |
| `reveal_hostiles` | `npcs` | none |
| `lose_ally` | `npc` | `global`, `leave`, `text` |

| Type | Params | Behaviour |
|---|---|---|
| `verdict` | `suspect`, `value` (`"guilty"` default, or `"clear"`), `kind` (default `act` for guilty, `trust` for clear) | `window.deductionRuntime?.recordVerdict(suspect, value, kind, { source })` |
| `verdict_close` | none | `window.deductionRuntime?.close({ source })`. Use it inside a `confirm_action` (DL12) |
| `grant_facts` | `facts[]`, `place` | grants each fact through `grantFact` with no per-fact toast, then one toast for the batch, title "Case file", "Noted: <n> clues from <place>" (§6.3), counting only the facts newly granted; nothing granted, no toast. The "Ready to approach" toast still shows as `grant_fact`'s does. For a record that holds several clues (an HR summary, a printout). Built by P10-E |
| `deduction_tamper` | `facts[]`, `text?`, `emptyText?` (toasted when nothing is left to fade; default none) | `window.deductionRuntime?.tamper(facts, { text, emptyText, source })` (§5.5) |
| `fail_mission` | `reason` | write `mission_failed` = `reason` (a string) with `writeGlobal`. Nothing else: the case's normal ending carries the loss (§5.5 "Endings"). No end card |
| `reveal_hostiles` | `npcs[]` | `window.npcBehaviorManager.setNPCVisible(id, true)` for each id, then emit `npc_became_hostile { npcId }` for it. No `room` key. The foe is placed with `behavior.initiallyHidden: true` and `behavior.hostile.startHostile: true`; the engine turns it hostile on its first reveal whether or not its room has loaded, and keeps that over a reload (`_startHostileOnReveal` in `systems/npc-behavior.js`, `_npcVisibility` in `systems/npc-manager.js`). See §5.7 |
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

**Decision: no end card and no replay** (R1D-11, R1E-9, R1E-10, R1I-22). `README_scenario_design.md` "The ending convention", rule 4,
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
`missionConcluded` and `handleMissionConcluded` opens the visualiser at once with `bondVisualiserOpts`
(`systems/objectives-manager.js:1102-1121`), before the ending global's music entry sets its own header. On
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
after the end, `main.js:157-166` replays only `handleMissionConcluded`: the visualiser reopens with that
neutral header, but the loss credits are not replayed (the music entry does not fire again and the header
set by it is lost, `music/bond-visualiser.js:1498-1524`). Replaying the matching credits entry on reload
would change `objectives-manager.js` or the music code, outside Phase 10's owners, so it is filed as AP-2 in
`deduction/APPROVAL_LOG.md`.

**Back-compat:** new case labels only. `show_end_screen` is unchanged.

