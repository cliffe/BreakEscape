# Wave 2 client half, review round 2 (adversarial delta review)

Scope: the R1 fixes, f36156f41 (P10-U1/U2), 82d95caac (P10-H2) and 7cbc6853c (plan). Branch `build/deduction`.
Reviewer: opus55, read-only. Tags: **blocker** / **major** / **minor**. Line numbers are at c09d24f3b.

Probes were run in a scratch copy of `public/break_escape/js` and `test/js` (outside the repo), not committed.

## The R1 items

| Item | Status | Notes |
|---|---|---|
| W2C-3 (Finish poll) | **Holds** | See below. |
| W2C-5 (`keepsEntry` on Finish) | Holds for Finish; residual in the decline step | R2-3. |
| W2C-10 (`reconcileKOs` under `disableAttacks`) | **Holds** | `deduction-runtime.js:366` returns `[]` when `!attacksOn()`. The test makes `isNPCKO` true for `ded_x` with attacks off (no request on the sweep or on `room_entered`) and attacks on (one `ko`). |
| W2C-12 (`aria-checked` only) | **Holds** | No `aria-pressed` is left in `deduction-view.js`. The board test asserts that none is present and checks `aria-checked`. Plan §6.4 line 6578 is corrected. The `aria-pressed` uses in `intel-board-minigame.js:254,312,496` are on the classic board, which this wave did not touch. |
| W2C-1 (mail `source`) | **Holds** | See below. |
| W2C-4 (`ded_ran` after the tamper wait) | Fixed as asked, but it adds a double-run path | R2-1 (major), R2-2 and R2-4. |
| W2C-6 (`ded_pv` keeps `source`, `earlyOpen`) | **Holds** | See below. |
| W2C-9 (plan option) | **Holds** | The §5.5 note after step 3 (plan :2386-2389) states it accurately: `request()` applies `serverGlobals` before it resolves (:201-203). |
| W2C-11 (held-nudge drop tests) | **Holds** | See below. |
| W2C-13 (no fallback string) | **Holds** | `deductionStrings()` copies `TABLE.reachFailed` and only replaces it with a non-blank override (`deduction-strings.js:186-191`), so `S.reachFailed` is never empty. Board test :402 still sees the text. |
| W2C-14 (repeat announcement) | Holds in code; untested | R2-5. |

### W2C-3 in detail

**The new test drives the real poll.** I reverted line 659 to `if (missionConcluded()) onConcluded();` in a scratch copy, and the new test failed with `got 21`. With the fix in place, a 400 ms run at `finishRetryMs: 40` sends 11 Finish requests, which is `400/40 + 1`.

**Every way into "mission over":**
- **`missionConcludedAt` at install:** `concludedSeen` starts true (:628), and `syncPoll` never starts the poll (:654).
- **`mission_concluded`, including `serverMissionConcluded` through `applyServerWrites`:** sets `concludedSeen` and stops the poll (:867-871).
- **The interval poll:** fixed (:659).
- **`openDebrief`'s direct branch (:746) and `idleWait`'s `'concluded'` branch (:711, :756):** both call `onConcluded()` without setting `concludedSeen`. The poll is still running, and on its next tick it sets `concludedSeen` and stops. That costs at most one extra request.
  - Probe B: `idleWait` concludes while Finish fails 503, and the run gives 11 requests in 400 ms at 40 ms, within the cadence.
  - Optional tidy-up, not a finding: set `concludedSeen = true` inside `missionConcluded()` when `isMissionOver()` returns true, so that every path latches at once.
- **`BondVisualiser._missionOver` is never unset** (`bond-visualiser.js:150`), so latching `concludedSeen` from it is correct.

### W2C-1 in detail

`source: window.deductionRuntime ? 'mail' : (highlight.id || 'highlight')` (`mail-client-minigame.js:1233`) is a true no-op in a scenario with no case:
- Install returns `null` at :114, before `window.deductionRuntime` is set (:1093).
- `create()` runs once per page load.

A runtime left over from a case scenario could survive only if a non-case `create()` ran later in the same page, because the early return comes before the uninstall at :119. No such path exists today.

The hunks test pins the text only, by regex. That is enough for a one-line ternary.

Plan fold: the P10-U1 files cell (:5848) still says "the one-line `source: 'mail'` change".

### W2C-6 in detail

- `recordVerdict` writes `{ value, kind, source, earlyOpen }` (:349), and the replay passes them on (:455).
- A `ded_pv` saved before this change, with no `source`, still replays as `'retry'`, `false`.
- The server ignores `source`: `record_deduction_verdict!` takes it in the permitted list, and nothing in `deduction_case.rb` reads it.
- No reader of `ded_pv` exists outside the runtime, on either the server or the client. The extra fields therefore change nothing else.

### W2C-11 in detail

The judged-suspect test sets `ded_pv` while the chat is open, then ends the chat. It checks that the suspect is marked `true`, gets no toast, and that the other suspect still gets its toast.

The close test is not vacuous. The nudge text starts with "You have enough" (`deduction-strings.js:70`), so if `close()` had not closed the case, the held toast would show and the assertion would fail.

## Findings

- **R2-1 major (P10-U1, a regression from the W2C-4 fix): a tamper effect can run twice when two `runEffects` calls with the same token overlap.**
  - **Cause.** The old code wrote `ded_ran` before `await syncConfirmed()`, so a second call stopped at the `readG(key) === true` check (:242). Now the only guard during the wait is `waitingTamper.some(...)` (:246). That list holds a token only after a *failed* confirm. Two callers that are both inside the `await` at :247 both pass, and then both write and run.
  - **Proof (probe E).** `syncConfirmed` resolves `true` after 20 ms, and `Promise.all([runEffects(e), runEffects(e)])` is called with one `deduction_tamper` token.
    - With f36156f41^, the effect ran **1** time.
    - At HEAD, it ran **2** times.
  - **Effect.** `tamper()` fades the first fact that is neither held nor faded (:932). A second run therefore fades a **second** fact, and the toast shows twice. Risk 26's "at most once" is broken.
  - **How it is reached.** A repeat answer carries the same token as the bootstrap, through `deduction_verdict_repeat` (`deduction_case.rb:833`, `effects_for("v:<s>")`) and the favour repeat (:433-434). After a reload with a saved `ded_pv`, the sequence is:
    1. `game_loaded`'s `runEffects(deductionEffects)` waits in `syncConfirmed`.
    2. A `break-escape:sync-ok` in that window runs `onSyncOk`, which calls `flushPending` (:872) and sends the verdict again.
    3. The repeat answer's `runEffects` then enters the same wait.

    This happens only when the confirm is slow (a confirm retry, or a slow first sync), but nothing stops it.
  - **Fix.** Add a `tamperBusy` Set of tokens:
    - add the token before the `await`;
    - delete it in a `finally`;
    - `continue` when the token is in the Set or in `waitingTamper`.

    Keep writing `ded_ran` after the wait.
  - **Test.** Two overlapping `runEffects` calls with a slow `syncConfirmed` run the effect once.
  - **Outcome:** Fixed (P10-U1): `tamperBusy` token set; overlapping-run test fails without it.
- **R2-2 minor (P10-U1, existed before this change; the fix only changed the error message): overlapping `runWaitingTamper` calls throw.**
  - **Cause.** Both pass the `length` check and await `syncConfirmed`. The second then shifts `undefined`, and `e.token` throws (:259).
  - **Proof (probe F).** Two `sync-ok` events with one waiting tamper end in an unhandled rejection, "Cannot read properties of undefined (reading 'token')". Before the change the same failure read `'actions'`.
  - **Effect.** In the `game_loaded` chain (:864), this rejection skips `flushPending()` and `openDebrief()`, so the debrief does not launch after that load.
  - **Fix.** Add `if (!e) return;` after the shift, or make the loop single-flight. If R2-1's busy set is shared with this loop, it covers this case too.
  - **Outcome:** Fixed (P10-U1): `runWaitingTamper` is single-flight and guards the empty shift; test checks no rejection and the debrief launch.
- **R2-3 minor (P10-U1b, what W2C-5 left behind): in a concluded mission, the decline step still retries a 4xx forever.**
  - **Cause.** `onConcluded` calls `scheduleFinishRetry()` on any `declineRetry` failure (:643). `declineRetry` drops the error (:618).
  - **Proof (probe C).** With `missionConcludedAt`, retry due and `retry` failing 422, the run sent 10 decline requests in 400 ms at `finishRetryMs: 40`. In production that is one every 30 s.
  - **Mitigation.** The real 422 ("no retry due", :405) carries `case`, and `queued` copies it into `kase` (:604). The next `onConcluded` then usually skips the decline step. So this is close to theoretical against the live server, but not against a server error with no body.
  - **Fix.** Have `declineRetry` return `error`, and retry only when `keepsEntry(error)`, as Finish now does (:817-819).
  - **Outcome:** Fixed (P10-U1): decline failure retries only when `keepsEntry`; test: 422 sends one decline, 503 retries.
- **R2-4 minor (plan and comment drift from W2C-4).** The plan still describes the old order:
  - the P10-U1 row (:5848): "runs only after `syncConfirmed()` with its mark";
  - risk 26 (:7091): "a tamper effect run only once its mark is synced";
  - :2224: "writing `ded_ran:<token>` as each starts".

  The code comment at :244, "the mark must reach the server before the fade runs", is no longer true. The confirm now covers the state *before* the mark. "At most once" now rests on `writeState` calling `stateSync.sync()` for `ded_ran` (:150) before the fade's `writeTogether` (:892), so that state-sync never sends the fade without the mark. That holds if state-sync's sends stay in order, and it should be written down as the guarantee. Reword those three plan places and the comment.
  - **Outcome:** Fixed (plan): §5.5, P10-U1 row, risk 26 and the code comment state confirm, mark, fade, with the sync order as the guarantee.
- **R2-5 minor (P10-H2, test gap): W2C-14 is untested.** 82d95caac's board-test change covers only the aria change.
  - **Test.** Call `announce(x)` twice: the second text differs (it ends in U+200B). A third call returns to `x`.

## Tests run

  - **Outcome:** Fixed (P10-H2 test): repeated announcement toggles U+200B and the third call returns.
- **The six deduction files:** `social-deduction-runtime`, `-runtime-events`, `-runtime-hunks`, `social-deduction-board`, `social-influence-chat-binding` and `forced-minigame-guard`. All pass.
- **Every `test/js` file that names `mail-client-minigame`, `deduction-view`, `deduction-runtime` or `intel-board`:** 42 files, all pass.

## Verdict

**Not ready: 0 blocker, 1 major, 4 minor.**
- **Must fix before wave 3: R2-1**, the tamper double-run. It is a small change with one test.
- **R2-2 and R2-3** are small, and worth doing in the same pass.
- **R2-4** belongs to the plan fold. **R2-5** is a test-only change.
- Everything else in R1's outcome lines checks out. W2C-3 is closed: the test exercises the real poll, and every way into "mission over" stays within the retry cadence.
