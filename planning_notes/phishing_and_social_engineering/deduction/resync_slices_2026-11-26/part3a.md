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
`deductionStrings(deduction.voice)` (§6.3).

```js
export function installDeductionRuntime({ scenario, dispatcher }) // -> runtime | null
runtime.recordVerdict(suspectId, value, kind, { source })   // -> { recorded, outcome?, reason? }
runtime.close({ source })                                   // async
runtime.finishDebrief()                                     // async: runs close-time actions (Endings)
runtime.retryCall()                                         // async: "Try again" on the retry panel (Retry)
runtime.declineRetry()                                      // async: "See the debrief" on the panel: sets retryUsed,
                                                            //   writes the held globals and deduction_case, returns
                                                            //   the sync promise, then shows the debrief (Retry)
runtime.tamper(factIds, { text, emptyText, source })        // -> faded fact id | null
runtime.doFavour(suspectId)                                 // async inside; callers never await it
runtime.grantFact(factId, { source })                       // synchronous grant with the "Noted" toasts (for #grant_fact)
runtime.setMark(suspectId, mark, { profile, because })      // used by the board
runtime.markSeen()                                          // the board calls it on close: writes ded_seen:<fact> = true for each held clue fact not yet seen
runtime.submitFinal()                                       // board final call
runtime.reconcileKOs()                                      // §5.5 "Knockouts"
runtime.getState()                                          // { state, truth, held, decidable } for the board and the bridge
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
`showView` (or launch) does it, once. A board opened with no `view` while `debriefPending` is true (the
case-file object, a reload) picks its own: `'retry'` when `buildRetryModel().offered` is true and
`retryUsed` is false, else `'debrief'`; so no route shows the debrief past a due retry. The stub shape for
the two parallel packets (P10-U2's and P10-H2's tests): a runtime stub with `setMark`, `submitFinal`,
`retryCall`, `declineRetry`, `getState` and `finishDebrief`, and a board stub with `mode` and
`showView(view)`.

**Verdicts.** `recordVerdict` returns `{ recorded: false, reason }` and changes nothing when: the id is not
a suspect; the kind is not in `verdicts.allowed` (except `ko`, below); the case is closed; the suspect
already has a verdict; or `when` is `final` and the kind is `accuse`, `act` or `trust`; or the value does
not fit the kind (`clear` is accepted only with kind `trust`, `final` or `none`, and `guilty` never with
`trust`; `none` comes only from `close()`). Otherwise it stores the
verdict with `decidedAtVerdict` (whether the held facts decided that suspect at that moment) and the
debrief's ids from that moment (`deciders`, `settling`, `byCount`, §4.5), writes
`deduction_verdict_<s>` and the record `ded_v:<s>` (written once), sets the suspect's mark to match and locks it, and grades it against `truth()`.
Under `reveal: "end"` (so in every `when: "final"` case) it toasts "Verdict recorded: <name>, <kind
word>…" (§6.3), except for the final call's verdicts, which close the case at once.
**Kind `none` at close.** `close()` records each unnamed suspect's `{ value: 'clear', kind: 'none' }` through
`recordVerdict` with an internal `fromClose` option that only `close()` passes: it skips the `allowed`
check (`none` is never in `allowed`) and the "case is closed" check, shows no toast under either
`reveal`, and otherwise stores the verdict like any other, with `decidedAtVerdict`, `deciders`,
`settling` and `byCount` taken at that moment (the "worked out but not named" line reads
`decidedAtVerdict`, §6.3). A call with kind `none` and no `fromClose` is refused (`reason: 'kind'`).

- Under `when: "anytime"`: it runs the actions of that outcome's list and of the suspect's own list whose
  **effective timing** is `verdict` (an action's `at`, else `verdict` when `reveal` is `now` and `close`
  when it is `end`), recorded as `v:<sid>` (every such token `<t>` is the boolean global `ded_ran:<t>`). A
  `wrong_guilty` outcome increments `wrongCount` in `deduction_case`, and any `escalation` step whose `wrongCount` is now reached runs once (`e:<n>`), on the
  same timing rule. With `reveal: "now"` it also writes `deduction_outcome_<s>` and toasts the outcome in
  words ("Right call: Okafor matched the Keyholder profile." / "Wrong call: Venn matched no profile."; a
  right call given while the suspect was still undetermined: "Right call, but the evidence hadn't decided
  it yet."). **Order and resume:** the non-task actions run first, in one synchronous `window.applyActions` call,
  and `v:<sid>` / `e:<n>` is written in the same tick right after it,
  so nothing can interleave and a reload never re-runs them. Task actions in these lists then run as in
  "Endings" step 3 (awaited, one at a time, each recorded `t:<taskId>` as it settles); any not settled (a
  reload, a refused gate, a failed save) is collected again at Finish, which always collects task actions
  filtered only by `t:` (step 1), so none is dropped. A `trust` verdict on a guilty suspect is
  `missed_guilty`: it runs `onMissedGuilty` on the same timing and does not add to `wrongCount` (only
  `wrong_guilty` does). On an innocent it is `right_clear`, so an `onRightClear` action with `"at":
  "verdict"` runs at the verdict under either `reveal` (the "Speak up" pattern: the stake sets a global a
  timer's `cancelOnGlobal` reads).
- Under `when: "final"`: the verdict is recorded and nothing runs; grading, outcomes and stakes all wait
  for the close. A report or the final call can name several suspects (fixture B names one or more, then
  closes).
- If every suspect now has a verdict and the case is open, the runtime shows `closeHint` once
  (`deduction_case.hinted`) and waits. It never closes by itself (§3.8). A strict case is always `when: "final"`
  (DL9), so no single verdict can end it.

**Knockouts.** The runtime listens to `npc_ko` (emitted in `systems/npc-hostile.js` with
`CombatEvents.NPC_KO`; payload `{ npcId }`).
For a suspect: `recordVerdict(npcId, 'guilty', 'ko')` whenever attacks are on, whatever `allowed` says
and under either `when` (the user's rule; DL11 requires `ko` in `allowed` when attacks are on). The event
fires after `dropNPCItems`, so a KO'd suspect's items are already on the floor. A saved KO comes
back at load with no event: `npcHostileSystem.restoreHostility(gameScenario.savedNpcHostility)` runs
during `create()` in `core/game.js`, before any room loads, and sets `isKO` for every saved KO whatever its
room (`npc-hostile.js` `restoreHostility`); the lazy loader puts a room-state KO back again when its room
loads (the room-state restore in `systems/npc-lazy-loader.js`). A reload's `redropPending` re-drop of
items still on the floor (`npc-hostile.js`) emits `item_picked_up` only when an item is picked up and no
`npc_ko`, so `reconcileKOs()` stays the reload path. So `isNPCKO` is already true at `game_loaded`, and `reconcileKOs()` (every suspect with
`npcHostileSystem.isNPCKO(id)` true and no verdict gets the `ko` verdict) runs: on `game_loaded`, on every
`room_entered`, before grading in `close()` and `submitFinal()`, and whenever the board or debrief model
is built. It is cheap and idempotent. `globalVarOnKO` and `taskOnKO` (`npc-hostile.js`) are untouched. The
runtime also listens to `npc_attacked:<suspect>` with `wasFriendly: true` (the calm-to-hostile turn in
`systems/player-combat.js`) and toasts once per suspect "Knocking out a suspect counts as accusing them."
(plus "A wrong one loses the mission." in a strict case; the once-only mark is `ded_kow:<suspect>`).

**Closing** (`close()`, async). Returns if closed. In this order:

1. `reconcileKOs()`. Every suspect with no verdict gets `{ value: 'clear', kind: 'none' }`, through
   `recordVerdict` with `fromClose` ("Kind `none` at close" above: no `allowed` check, no toast). Every
   verdict is graded. Under `when: "final"`, `wrongCount` is set here to the number of `wrong_guilty`
   outcomes, so Finish collects every escalation step it reaches (under `final` nothing ran at the verdicts).
2. Globals are written. When a retry is due (the conditions under "Retry" below), only `deduction_case`
   is written (`closed: true`, `debriefPending: true`); `deduction_closed` and every
   `deduction_outcome_<s>` are held back until the retry is declined (`declineRetry()`) or the retried
   call closes, so no task, trigger, music entry or ink line keyed on them runs before the answer is final.
   Otherwise all are written now: `deduction_outcome_<s>` for every suspect, `deduction_closed` = true,
   `deduction_case` with `closed: true` and `debriefPending: true`.
3. The runtime calls `openDebrief()` (below): `showView` when the deduction board is the current
   minigame, else the idle wait, so the board never launches over an open chat. A launch here would end
   that chat synchronously (`startMinigame` ends the current minigame, `minigame-manager.js:57-70`, and the
   phone's cleanup nulls `currentConversationNPCId`, `phone-chat-minigame.js:1476`), and any fast tag after
   `#verdict_close` on the same line, such as an `#unlock_door`, would then run with no NPC context and
   fail (`npc-game-bridge.js:86-92`). `window.stateSync.syncConfirmed()` (`syncConfirmed` in `state-sync.js`) runs
   alongside; the debrief needs only local state, so it does not wait.

No close-time action runs here. They run from the debrief's Finish.

**Retry** (opt-in, `stakes.retry: 1`, user 2026-10-22; DL9 allows it only with `when: "final"` and
`final` in `allowed`). At close, if some outcome is `wrong_guilty` or `missed_guilty`, `retryUsed` is
false, and every such outcome comes from a `final` verdict (none rests on a KO or a report), the board shows
a short panel before the debrief: "Some of your calls were not right. Try again once, or see the debrief."
It names no suspect and no outcome. "Try again" (`retryCall()`): clears every `final` verdict and its
`deduction_verdict_<s>` (each `ded_v:<s>` is written `null`, which deletes the global, and so is any `ded_ran:<token>` set for
those verdicts, §4.5), `closed` and
`debriefPending`; unlocks those marks; sets `retryUsed`; syncs; and
calls `showView('board')`. "See the debrief" (`declineRetry()`) sets `retryUsed` too (the offer is
declined), writes the held-back `deduction_closed` and `deduction_outcome_<s>` and `deduction_case`, and
**awaits the sync before** `showView('debrief')`: it awaits `syncConfirmed()`, and on `false` shows the
debrief anyway and logs, as Finish does. No stakes action had run, and the outcome and close
globals were held back (close step 2), so no listener on them has fired: there is nothing to undo. **On
the retry panel, the × and Escape act as "See the debrief"** (`declineRetry()`), so the panel can never be
left with the case closed, the debrief pending and nothing open; the board routes them through its
`requestClose()` override, not `close()` (§6.1). **On load** with `debriefPending` true,
the board reopens on the retry panel only if `retryUsed` is false and the retry conditions still hold,
which means no answer has been shown yet; once the player has chosen either button, a reload (or a Finish
stopped on an unsettled task) always reopens the debrief, never the panel. The case-file object follows
the same rule ("Runtime and board").

**Endings** (`finishDebrief()`, async). The debrief view's Finish (and the pixel × or Escape there, which act as
Finish) **closes the overlay first**, then calls `finishDebrief()` without awaiting it, so the credits or the
success screen never open over the board. From the call, the runtime sets `window.player.disableMovement`
itself, remembering the value it found, so the player cannot walk into a chat that the credits would then
cover. Nothing in `music/` sets it; the pattern copied is the success screen's own save and restore
(`movementBefore` in `ui/success-screen.js`). When it is given back is in step 4. Movement is not the only
way in: Finish also sets the guard `inventoryBlockedByForcedMinigame()` reads until step 4 ends, so
inventory clicks (the phone, a case-file item) cannot open a minigame during step 3's awaits. Today that
guard reads only the current minigame's `disableClose` (`systems/forced-minigame-guard.js`), and the board
is closed by then, so it gains one check of a flag the runtime holds from the call until step 4 ends
(`window.deductionRuntime?.blockingInventory`), which keeps the file import-free. The check goes **first**
in `inventoryBlockedByForcedMinigame`, before its `!current` early return (with no minigame open it would
never be reached otherwise): `if (deps.deductionBlocking ?? (typeof window !== 'undefined' &&
window.deductionRuntime?.blockingInventory)) return true;`. An in-memory `finishing` flag
makes a second call return at once while one is running. Returns unless `debriefPending`. In this order:

0. **The engine's ending warning** (`systems/ending-check.js`, DR-1). When this case's Finish leads to the
   mission's ending (a task of the conclusion aim is among the tasks step 3 will call, or `onClose` sets a
   global that a `credits` or `closingCard` music entry keys on) and `window.endingCheck?.needsAnswer?.()`
   is true, the runtime awaits `window.endingCheck.confirm({ reason: 'deduction' })` before step 1. On
   **Keep going** nothing runs and nothing is recorded: movement and the inventory guard are given back,
   `debriefPending` stays true, and the runtime toasts "The case file stays open on the debrief. Finish it
   when you're ready." (§6.3); reopening the case file shows the debrief and Finish again. The runtime
   holds no ending of its own (`endingCheck.hold` is not called): Finish can always be run again, so there is
   no one-shot trigger to rescue. On **End the mission now** the engine remembers the objectives agreed to,
   so the `completeTask` check in step 3 and the credits entry's check in step 4 resolve at once without
   asking again. With `mission.json` `"endingCheck": false`, or no optional objective open, `needsAnswer`
   is false and step 0 does nothing. The question is asked once per Finish run, before the overlay's
   absence matters: the overlay is already closed, and the ending-check modal is not a minigame.

1. For every suspect and every escalation step due: a suspect judged before close collects the actions
   whose effective timing is `close`; a suspect judged at close (kind `none`, or every verdict under
   `final`) collects every action of its lists, since it had no verdict moment. **Task actions are always
   collected**, whatever their timing, and filtered only by `t:<taskId>` (so a reload between step 2 and
   step 3, or a verdict-time task that never settled, is never lost); non-task actions are filtered by
   `c:<sid>` / `e:<n>`.
2. The collected **non-task** actions run through `applyActions` (this includes `fail_mission`, which writes
   `mission_failed`). Each suspect's and step's non-task run is recorded (`c:<sid>`, `e:<n>`).
3. `await syncConfirmed()`. Then the **task** actions, awaited one at a time and not through `applyActions`
   (whose `complete_task` does not wait, the `complete_task` case in `systems/apply-actions.js`, and
   parallel task posts cause write contention, see the task-save comments in `objectives-manager.js`):
   `objectivesManager.completeTask(solvedTask)` when
   every outcome is right, else `objectivesManager.skipTask(solvedTask)` (`skipTask`; server `def
   skip_task!` in `app/models/break_escape/game.rb`, which drops that task's share under the `tasks`
   scoring mode and lets its aim complete). Then each collected `complete_task`, then `onClose`'s
   `complete_task` entries, in order, **except that every task of the mission's conclusion aim is moved to
   the end** (in that same relative order), so the aim can only conclude on step 3's last call and the
   success screen (which opens after 1 s idle) cannot open while step 3 is still running with movement
   held. **The pre-check, for a success-screen ending only** (a credits ending concludes through the
   credits' own `/conclude` call, which checks the gate itself): once every task outside the conclusion
   aim has been called and has returned, immediately before the first conclusion-aim task, the runtime
   runs `onClose`'s `set_global` actions whose global a conclusion gate (`concludeRequires.globals` or such
   an `unlockCondition`) names, then `await syncConfirmed()`, so the server sees them at the conclusion
   call, then runs the gate check below over everything but the conclusion aim's own tasks. Running it
   this late means a gate whose `tasksCompleted` names an `onClose` or collected task in another aim (DL22
   ⚠️) sees that task already saved, so the first Finish concludes. **For that ending, if that sync or the
   step's first one returned `false`, or the pre-check fails, step 3 stops before the conclusion aim's
   tasks**: they stay unrecorded and the run ends unsettled (below). The next Finish calls them after a
   good sync, and the server concludes on that call. This matters because the server re-checks a pending
   conclusion only inside a task save (`recheck_pending_mission_conclusions!` in `game.rb`), and for a
   success-screen ending nothing else calls `conclude_mission!`: a re-run that called no task would leave
   the mission `in_progress`. **Each task is recorded as it settles** (`t:<taskId>`), judged by
   `objectivesManager.taskIndex[id]?.status` being `completed` or `skipped` after the call returns (an unknown
   task id is a validator error, DL14, never a runtime case), because
   `completeTask` returns nothing and on a failed save or a server refusal (`success: false`, from the
   task-type checks) puts the task back to `active` (`completeTask` in `objectives-manager.js`). A task
   already recorded is not called again. **A held conclusion task.** `completeTask` on a task that would
   conclude the mission now awaits the engine's ending warning, and on "Keep going" returns with the task
   still `active` and the ending held (`window.endingCheck.hasHeld()` true). Step 0 normally answers that
   question first, but an optional objective that opened during step 3 can raise it again. So when a
   conclusion-aim task is still `active` after its call **and** an ending is held, the runtime counts the run
   as **held**, not refused: it records nothing for that task, counts the gate as "not concluded" (the
   post-check below does not run), runs neither step 4 nor step 5, gives movement back, and toasts the
   step 0 Keep-going line instead of the "could not be closed" one. It then listens once for
   `objective_task_completed:<taskId>`: the engine's held ending completes that task by itself (the panel's
   **End the mission** button, or once nothing optional is open, through `endHeldEnding`, whose held
   `proceed` re-runs `completeTask`; after a reload the `aim` rebuilder supplies that `proceed`), and on that
   event, with `debriefPending` still true, the runtime calls `finishDebrief()` again. That run skips every
   recorded suspect, step and task, sees the conclusion task `completed`, and goes on to steps 4 and 5, so
   `onClose` runs exactly once. **An unmet conclusion gate does not refuse the task**: `def
   complete_task!` in `game.rb` saves it as completed and returns `success: true` with a `warning`, and the
   client keeps it `completed` and shows "Not Yet…" (the `response.warning` branch of `completeTask`). So,
   **for a success-screen ending only**, on every Finish run in which every task of the conclusion aim is
   settled (completed or skipped) and the mission has not concluded (the runtime listens for
   `mission_concluded`, emitted by the conclusion check in `objectives-manager.js`, and reads `window.breakEscapeConfig.missionConcludedAt`
   on load), the runtime checks the conclusion aim's `concludeRequires` itself, the server's own test
   (`unmet_conclude_requirements` in `game.rb`): every `tasksCompleted` id has status `completed` in
   `taskIndex`, and every `globals` name is `true` in the synced globals. If any is unmet, the case counts
   as **unsettled**. A credits ending has no post-check and no gate-caused "unsettled": its gate globals
   may be set by step 4's own `onClose` `set_global` (DL22 ⚠️), which a post-check here would read as
   false on every Finish, so step 4 would never run; the credits' `concludeMission()` (`music/scenario-music-events.js`) syncs before its
   `/conclude` call, which runs through `concludeWithRetry` in `music/conclude-mission.js`. The server's
   refusal shows its own "Not Yet" alert (`game.rb` `/conclude`). An unanswered conclude (offline) still
   rolls the credits, marked "not recorded yet", and retries in the background, so the credits can open
   whether or not the server has recorded the ending.
4. Only if every task is settled and (for a success-screen ending) the gate check passed: `onClose`'s
   **non-task** actions last, through
   `applyActions` (recorded as `close`), except the gate `set_global`s step 3 already ran, which do not run
   again. The ending global that rolls the credits sits here, so the credits'
   `concludeMission()` (`music/scenario-music-events.js`) runs only after every task has been saved
   and after `mission_failed` has been written, and the closing lines are chosen from the final globals
   (the closing-line choice in the same file). **Movement:** for a success-screen ending, it is given back
   synchronously right after step 4's `applyActions`, before any further await, to the value the runtime
   found, so a success screen that opens during step 5's sync saves and restores the right value (`IDLE_MS`,
   `POLL_MS`, `busy()` and `movementBefore` in `ui/success-screen.js`). When step 4 itself sets the global
   a credits entry keys on (C's and D's `onClose`), it stays held until `window.BondVisualiser?.isOpen()`
   turns true (the credits are up) or 10 s pass (a refused `concludeMission()` shows its own alert and
   opens no credits; an offline one rolls them, so the credits are up and the first path applies), checked each frame,
   then is given back to the remembered value. If the credits entry's own ending check holds the ending
   (an objective opened after step 0), the 10 s path applies: the case is closed, step 5 runs, and the
   engine's held ending owns the credits from there (its panel button rolls them). When the ending comes from a later beat (A's altar), it is
   given back at once after step 4.
5. Only if step 4 ran: `debriefPending: false`, `debriefSeen: true`, sync.

If a task is still unsettled after step 3 (a failed save, a type-check refusal, or, for a success-screen
ending, the conclusion gate pre-check or post-check above), steps 4 and 5 do not run:
`debriefPending` stays true, movement is given back at once (the same remembered value), and the runtime
toasts "The case file could not be
closed yet. Open the case file to try again." Reopening the board then shows the debrief and Finish again;
the next run skips every suspect, escalation step and task already recorded. If `syncConfirmed()` returns
`false` (six attempts with back-off, or a 403), the tasks outside the conclusion aim still run and the
runtime logs it; the conclusion aim's tasks wait for a later Finish (step 3), and the toast above follows. On
load with `debriefPending` true, the runtime calls `openDebrief()` once the game is loaded (`game_loaded`,
the pattern of the reload handlers in `main.js`), which shows the retry panel if one is still due, else the
debrief. **Order on `game_loaded`** (DR-1): `main.js` registers `endingCheck.restoreHeld` on `game_loaded`
during start-up, before `core/game.js` `create()` installs the runtime, so a held ending is restored first;
the runtime's own `game_loaded` listener then re-arms the `objective_task_completed:<taskId>` listener above
when the restored hold is the conclusion task's (read `__ending_held`'s `taskId`), and calls `openDebrief()`.
P10-U1's test pins that order with both listeners on one dispatcher.

**The debrief, once.** `openDebrief()` picks the view (`'retry'` when a retry is due and `retryUsed` is
false, else `'debrief'`). When the board in deduction mode is the current minigame, it calls that board's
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

**Tampering.** `tamper(facts)` picks the first fact that is neither held nor already faded, writes
`ded_faded:<fact>` = true, toasts `text` (else `tamperText`, else the
§6.3 default, which names the cell from the faded fact's suspect and slot: "Someone has been at the
evidence: <name>, <slot label>. It may turn up elsewhere."), shown with type `warning`, and returns the id.
With nothing left to fade, it logs, toasts `emptyText` if the action gives one, and returns null. Each fact
of the list already held when it runs gets `ded_saved:<fact>` = true (once), for the debrief. A tamper after close is recorded for the debrief and changes nothing else.

**Favours.** `doFavour(s)` (async): returns unless `favours[s]` is configured and `ded_fav:<s>`
is not yet set (`doFavour` does not check verdicts). Removes `favours[s].item` from the inventory if set, **at once**
(`applyActions` with the existing `remove_item` action, key `item`, unchanged: it removes at once and
takes no wait option, and any wait for a minigame to close is the runtime's own, run before the
unchanged action), grants every clue fact of `s` through
`grantFact` (one note per fact, and one toast for the batch, as `grant_facts` shows it, with the place
"<name>'s favour"), writes `ded_fav:<s>` = true, and
if `truth()[s]` is guilty runs `favours[s].onBackfire`. **Re-removal:** the runtime listens to
`item_picked_up:*` itself (the triggers module installs nothing when `triggers` is empty and is not one of
the runtime's imports, so there is no hook to share). For a suspect with `ded_fav:<s>` set whose
`favours[s].item` id matches the payload's `itemId`, it removes the item (the same `remove_item`, key `item`). The
restore's pickup arrives after install, which runs before `processInitialInventoryItems()`, so a removal
lost to a reload or a `pagehide` flush is made good; any later pickup of a favour item is removed too,
which is right because the item was handed over.

**The nudge.** On `intel_collected` for a clue fact (payload `{ id }`, emitted in `social-intel.js`), when
`nudge` is not false and the case is open: for each suspect without `ded_nudged:<s>` that has no verdict and is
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

**Persistence.** The per-thing globals of §4.5 (`deduction_case`, `ded_v:<suspect>`, `ded_mark:<suspect>`,
`ded_fav:<suspect>`, `ded_nudged:<suspect>`, `ded_kow:<suspect>`, `ded_seen:<fact>`, `ded_faded:<fact>`,
`ded_saved:<fact>`, `ded_ran:<token>`) plus the ink-facing globals. Every write goes through
`writeGlobal` and syncs as a per-key delta; a `null` value deletes the global (so a retry clearing a `final`
verdict writes `null` to `ded_v:<s>`). The state follows `docs/achitechture/SYNC_DELTAS_PLAN.md` §11: it
is client-owned (the server decides nothing from it), its size is bounded by authoring (suspects and cell
facts), and one sync sends one key of tens of bytes. The runtime reads `globalVariables` on install, so a
reload resumes. Nothing in the runtime holds a timer except the
debrief's idle wait and Finish's wait for the credits before giving movement back (step 4).

**The answer key and facts.** The runtime never reads `social.deduction.solution`: it computes the truth
from the evaluator with every cell fact held, and the validator uses `solution` only as a cross-check.
That needs every cell fact on the client, but the server withholds from the bootstrap any `social.intelFacts`
entry named by an item's `revealsFacts`, a `flagRewards` `grant_fact` or a feed post until the player earns it
(`withhold_unearned_facts!` and `withhold_feed_facts!`, `app/models/break_escape/earned_facts.rb`). So a fact
with a `deduction` field is never awarded by one of those three routes; it is granted by `#grant_fact`, a
`grant_fact` action or a trigger (for a pickup, a trigger on `item_picked_up`). DL30 (error) enforces this.
Grading stays in the browser; there is no server verdict route. Packet P10-S strips `social.deduction.solution`
from `filtered_scenario_for_bootstrap` (once the user approves AP-1 in `deduction/APPROVAL_LOG.md`); it is
required before any real mission sets a scored `solvedTask`, and the fixtures do not depend on it.

**The solved task.** `stakes.solvedTask` is completed only by the runtime (step 3). DL14 makes it an error for
any ink `#complete_task`, mapping `completeTask`, `taskOnKO` or `complete_task` action to name it, because a
skipped task can still be completed later and that would undo a lost case's cost.

**Back-compat:** nothing is installed without `social.deduction` (§4.10). The `npc_ko`, `npc_attacked:*`,
`room_entered*`, `game_loaded`, `intel_collected` and `item_picked_up:*` listeners are attached only by an installed runtime.

