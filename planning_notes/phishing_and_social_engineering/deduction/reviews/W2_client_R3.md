# Wave 2 client half, review round 3 (adversarial delta review)

Scope: the R2 fixes, 6899621aa (P10-U1, with the P10-H2 test) and 00f81702d (plan). Branch `build/deduction`.
Reviewer: opus55, read-only. Tags: **blocker** / **major** / **minor**. Line numbers are at 6899621aa and refer to `public/break_escape/js/systems/deduction-runtime.js` unless a file is named.

Probes ran in scratch copies of `public/break_escape/js` and `test/js` at 6899621aa and at 6899621aa^ (outside the repo, not committed). Each probe was appended to `social-deduction-runtime.test.mjs`, so it uses the file's own `setup` and `finishSetup`.

## The R2 items

| Item | Status | Notes |
|---|---|---|
| R2-1 (tamper double-run) | **Holds** | See below. |
| R2-2 (`runWaitingTamper` overlap) | Holds; adds a lost wake-up | R3-1. |
| R2-3 (concluded decline 4xx) | Holds for a bodiless 4xx; adds a lost Finish | R3-2. |
| R2-4 (plan and comment order) | Holds, except one sentence | R3-3. |
| R2-5 (W2C-14 test) | **Holds** | A mutant without the U+200B toggle (`deduction-view.js:390`) fails the new board test. |

### R2-1 in detail

**Double fade, every overlap.** A token is in `tamperBusy` from just before the `await` to the end of the fade (:251-259). `runWaitingTamper` adds it right after the shift (:277), with no `await` in between. A token in `waitingTamper` is skipped by `runEffects` (:250), so the two paths are mutually exclusive.

| Probe | Overlap | Fades at 6899621aa^ | Fades at HEAD |
|---|---|---|---|
| A | `game_loaded`'s `runEffects`, then a repeat `runEffects` of the same token during the 20 ms confirm | **2** | 1 |
| C | A waiting tamper, three `sync-ok`s, and a `runEffects` of the same token during the waiting run's confirm | 1, plus an unhandled rejection (`reading 'token'`) | 1, no rejection |

**No stuck token.**
- `continue` and `return` inside the `try` both run the `finally`, so the token is deleted after a failed confirm (pushed to `waitingTamper`), after a success, and on a throw.
- Probe B: the first `syncConfirmed` rejects. The rejection leaves `runEffects`, the token is not left in the set, and the next `runEffects` fades once.
- `runActions` catches the effect's own errors (:236), so the fade cannot throw past the `finally`.
- `waitingRunning` is reset in a `finally` (:284-286), so a throw or an early `return` cannot leave it stuck.

**The test.** HEAD's R2-1 test fails against 6899621aa^'s runtime, so it pins the fix.

**The sync-order guarantee.** `writeState` calls `stateSync.sync()` for `ded_ran` before the fade's `writeTogether`. `sync()` runs through `_syncRun` (`state-sync.js:838-849`), which serialises runs. A later run builds its delta from everything not yet confirmed, so a delta can never carry the fade without the mark. The guarantee in the comment and in §5.5 is accurate.

### R2-2 in detail

- The flag stops the empty shift, and `if (!e) return;` backs it up.
- HEAD's R2-2 test fails at 6899621aa^. A mutant with the guard but without the flag still passes the test, so the test pins "no throw" rather than single-flight. That is enough for this fix.
- **The `game_loaded` chain.** When a `sync-ok` run is already going, the chain's `runWaitingTamper()` returns at once (:268). `flushPending()` and `openDebrief()` then go ahead while that run still waits. That is harmless:
  - the fade is a board cosmetic;
  - `openDebrief` has its own idle wait;
  - Finish's step 1 `syncConfirmed()` does not depend on the fade.
- The early return does drop the second caller's wake-up (R3-1).

### R2-3 in detail

- `declineRetry` returns `retryable: keepsEntry(error)` (:647), and `onConcluded` retries only when it is set (:669).
- The test sends one decline for 422 and keeps retrying on 503. It fails at 6899621aa^.
- The stub's failure body carries no `case`, so the test does not cover a refusal that does carry one (R3-2).

## Findings

- **R3-1 minor (P10-U1, a regression from R2-2): a `sync-ok` that arrives while a waiting run is inside a failing `syncConfirmed()` is dropped.**
  - **Cause.** The second caller returns at once (:268). The first caller's confirm then returns `false`, and it returns too (:273). Before the change, the second caller ran its own confirm.
  - **Proof (probe D).** The first `syncConfirmed` waits 20 ms and returns `false`. Later calls return `true`. Two `sync-ok`s arrive 5 ms apart.
    - At 6899621aa^: **1** fade, from 2 confirm calls.
    - At HEAD: **0** fades, from 1 confirm call.
  - **Effect.** The tamper stays waiting until the next `sync-ok` or `game_loaded`. It is delayed, not lost: any later global write syncs, and the clock-only sync runs at least every 5 minutes. It is narrow, because the first confirm has to fail on its last attempt while another sync succeeds.
  - **Fix.** Set a `rerun` flag when the call is busy. When the running loop ends on a failed confirm with the flag set, clear the flag and confirm once more. Alternatively, have the busy caller return the running promise and chain one more pass after it.
- **R3-2 minor (P10-U1, a regression from R2-3): a 4xx decline that carries a disclosed `case` leaves Finish unsent for the rest of the session.**
  - **Cause.** `queued` copies `error.body.case` into `kase` (:630). `onConcluded` then returns because `retryable` is false (:669), so it never reaches `if (kase.disclosed) await finishDebrief(...)`. The poll has stopped (`concludedSeen`), and nothing calls `onConcluded` again until a reload.
  - **Proof (probe E).** `missionConcludedAt` is set, the client case has `retry: 'due'`, and the first `retry` is refused 422 with `case: { disclosed: true, retry: 'used' }`.
    - At 6899621aa^: 1 decline and **1** Finish, from the scheduled retry.
    - At HEAD: 1 decline and **0** Finish, with `kase.disclosed` true.
  - **How it is reached.** The server's 422 "no retry due" (`deduction_case.rb:405`) carries `deduction_client_case`. A lost decline answer does not reach it, because a resend with `retry == 'used'` gets 200 (:404). It needs the client case to say "due" when the server's does not, for example after a second tab acted. R2's mitigation relied on the scheduled retry reading the updated case, and this change removed that retry.
  - **Fix.** In `onConcluded`, after a failed decline:
    - if `kase.disclosed` is now true, fall through to `finishDebrief({ concluded: true })`;
    - otherwise retry only when `out.retryable`.

    Add a test that drives a 422 carrying a disclosed case through `api.gate`.
- **R3-3 minor (plan drift that R2-4 left behind).** §5.5 (plan :2227) still says that the fade's two globals "are synced with the same `syncConfirmed()` that follows the mark". No confirm follows the mark now: the confirm comes before it, and the fade goes out on its own `writeTogether` sync, ordered after the mark's `sync()`. Reword it to "go out in one delta, after the mark's (state-sync runs stay in order), so the fade is all or nothing". §11.3 (:6314), "the effect runs only after `syncConfirmed()`", is still true.
- **R3-4 minor (P10-U1, existed before this change).** `installed` is not checked again after the tamper confirm: neither in `runEffects` (:254-256) nor after the confirm in `runWaitingTamper` (:272-278).
  - **Proof (probe F).** Calling `uninstall()` during the 20 ms confirm still fades once, at both commits.
  - **Fix.** Add `if (!installed) return;` (or `continue`) after each `await syncConfirmed`.
  - Optional hardening, not a finding: treat a rejected `syncConfirmed` as `false` (`try`/`catch`, then push to `waitingTamper`). A rejection otherwise leaves `runEffects`, and in the `game_loaded` chain (:890) it skips `flushPending()` and the debrief. `syncConfirmed` does not reject today: `_syncRun` resolves `{ ok, error }`.

## Tests run

- **The six deduction files:** `social-deduction-runtime`, `-runtime-events`, `-runtime-hunks`, `social-deduction-board`, `social-influence-chat-binding` and `forced-minigame-guard`. All pass at HEAD.
- **The new tests against 6899621aa^'s code:** R2-1, R2-2 and R2-3 each fail. The W2C-14 test fails on a mutant with the toggle removed.
- **Probes A to F:** run at both commits, with the results above.

## Verdict

**Ready, with small fixes: 0 blocker, 0 major, 4 minor.**
- R2-1 is closed. The busy set stops every double fade I could construct, and no path leaves a token stuck.
- R2-2, R2-3 and R2-5 hold.
- R3-1 and R3-2 are lost-run regressions from the R2 fixes. Both are narrow and both recover on a reload or a later sync, but each is a few lines to fix.
- R3-3 is a one-sentence plan fold. R3-4 can wait.

## Outcomes (fixer)

- **R3-1 fixed.** `runWaitingTamper` sets a `waitingRerun` flag when called while running; a failed confirm with the flag set clears it and confirms once more. Test `R3-1` (fails before).
- **R3-2 fixed.** `onConcluded`: after a failed decline, if `kase.disclosed` is true it goes on to `finishDebrief`; otherwise it retries only when retryable. Test `R3-2` (fails before).
- **R3-3 fixed.** Plan section 5.5 now says the fade goes out in one delta after the mark's, so it is all or nothing.
- **R3-4 fixed.** `installed` is checked after the confirm in `runEffects` and `runWaitingTamper`. Test `R3-4` (fails before).
- The six deduction JS files pass (6 of 6).
