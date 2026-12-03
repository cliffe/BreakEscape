# Wave 2 client half, review round 1 (adversarial implementation review)

Scope: P10-U1a, U1b, U2 (deduction-runtime.js and shared-file hunks), P10-H2 (deduction-view.js, dispatch,
CSS), P10-I1 (`_beginSocialRun`). Branch `build/deduction`. Reviewer: opus55, read-only.

Tags: **blocker** / **major** / **minor**. Line numbers are at the branch head reviewed.

## Check 1: opt-in (§4.10)

Clean on the main points:
- **The static imports** at `core/game.js:66-67` pull in `deduction-runtime.js`, `scenario-triggers.js`,
  `social-deduction.js` and `deduction-strings.js`. None of them runs a statement at the top level beyond
  `import`/`export` and `const` definitions. The runtime's `import()` of `api-client.js` (`deduction-runtime.js:84-92`)
  and of `minigame-registry.js` (:714-717) run only after the gate. The install call at `game.js:1914-1919`
  returns `null` at `deduction-runtime.js:114` before it touches anything.
- **The gating hunks** all key on `window.deductionRuntime`:
  - `api-client.js:184-192`: `clientTs` is taken only in a case.
  - `inventory.js:875-877,907-910,1180-1183`.
  - `flag-station-minigame.js:844-847,937-940`.
  - `forced-minigame-guard.js:15-16`.
  - `social-intel.js:206-219`: needs a skeleton, which only a case has.
- **The inventory non-case spy** (`social-deduction-runtime-hunks.test.mjs:7-24,56-80`): sound.
  - It loads the live `inventory.js` text in jsdom and drives the four add paths (key, notes, reward note, general).
  - It compares the calls against `inventory-noncase-calls.json`, recorded at 6a6960b36 before the edit (9571aa660).
  - The in-case run checks that `nextClientTs` is taken at dispatch and that the extra `facts` ids are granted.

Findings:

- **W2C-1 minor (P10-U1a):** `mail-client-minigame.js:1233` changes the grant's `source` from `highlight.id || 'highlight'`
  to `'mail'` for every scenario, not just a case. That is the one ungated hunk.
  - The plan's §10 row allows it as a one-line change. A grep of `systems/` and `minigames/` finds no listener that reads
    `intel_collected`'s `source`, so nothing breaks today.
  - Still, it changes the payload of a non-case event, which invariant 1's wording forbids.
  - Fix, either way:
    - gate it: `source: window.deductionRuntime ? 'mail' : (highlight.id || 'highlight')`; or
    - write the exception into §4.10 and pin a test that no consumer reads that `source`.
  - **Outcome:** Fixed (P10-U1, f36156f41): `source: window.deductionRuntime ? 'mail' : (highlight.id || 'highlight')`; the hunks test pins the gated form.
- **W2C-2 minor (P10-I1):** the `_beginSocialRun` hunks bind `se_influence` in every ordinary chat with a social
  character, not just in a case:
  - `person-chat-minigame.js:986-993`;
  - `phone-chat-minigame.js:1998-2007`.
  - This is the packet's purpose, and it is limited to SE characters (`isSocialCharacter`, :982), so §4.10 holds.
  - A double bind cannot throw: `InkEngine.bindExternalFunction` already catches and warns (`ink-engine.js:181-186`),
    which makes the hunks' own try/catch dead code.
  - Record in the plan's fold that non-deduction SE scenarios now get `se_influence` in ordinary chats. It is a
    behaviour change for any SE ink that called it outside a pretext.
  - **Outcome:** No code change. Binding reaches only ordinary person/phone chats with a social character; no `se_influence` call exists in any person or phone ink (only `*_mail.ink` and the pretext story, which bind it themselves), so no existing SE scenario changes. The plan fold note is for the plan owner.

## Check 2: the request queue

Clean on the main points:
- **One FIFO** (`deduction-runtime.js:208-228`).
- **The replay order** follows `savedEntries()` (:442-455): `ded_pf`, then `ded_pr`, then `ded_pv`, then a held `ded_pc` (:463).
- **A close re-sends** what is still saved, inline, and refuses while anything is left (:504-509).
- **Repeat sends are harmless.** Each send first re-reads its own key (:320, :386), so a job queued behind an inline
  retry finds `settled` and does nothing.
- **Effects** are keyed by `ded_ran:<token>` (:240-243).
- **A tamper effect** waits for `syncConfirmed()` (:244-249) and is retried on `break-escape:sync-ok` (:867).
- **A 403 is kept** (:81) and re-sent only on the next sync-ok or `game_loaded`. A refused sync emits no sync-ok, so it
  cannot loop.

Findings:

- **W2C-3 blocker (P10-U1b): in a mission ended by credits, a failing Finish is retried at the poll rate (250 ms), not
  every 30 s.** This is the path where only `BondVisualiser.isMissionOver()` says the mission is over (no
  `mission_concluded` event, no `missionConcludedAt`).
  - The poll (:651-660) keeps running while `!concludedSeen`. `concludedSeen` is set only by `mission_concluded`
    (:863) or at install (:625).
  - Each tick, `missionConcluded()` is true, so it calls `onConcluded()` (:658).
  - A failed `declineRetry` or Finish calls `scheduleFinishRetry()` (:640, :815-816, :826-827) and returns.
    `concludedRunning` is then false again, so the next tick, 250 ms later, sends another request.
  - **Proof:** a scratch copy of the runtime test (`finishSetup('D')`, `isMissionOver: () => true`, Finish failing 503,
    `pollMs: 5`, `finishRetryMs: 40`) sent **39 Finish requests in 200 ms**, where the 30 s rule allows about 5.
    In production that is about 4 requests a second for as long as the server refuses or the player is offline. It
    never stops on a 4xx either (see W2C-5).
  - **The test misses it.** The retry test (`social-deduction-runtime.test.mjs:922-946`) sets `missionConcludedAt`,
    so the poll never runs. The poll test (:948-) only covers Finish succeeding.
  - **Fix:** once the poll sees `missionConcluded()`, set `concludedSeen = true` and call `syncPoll()` (which clears
    the interval). From then on, only `scheduleFinishRetry` and `online` drive retries.
  - **Test:** add the failing-Finish variant of the :948 test, asserting at most `ceil(t / finishRetryMs) + 1`
    requests.
- **W2C-4 minor (P10-U1a): a tamper effect waiting for the sync can be lost on a reload.**
  - `runEffects` writes `ded_ran:<token>` (:243) before it waits. A waiting tamper lives only in memory
    (`waitingTamper`, :232).
  - If `syncConfirmed()` returns false but the delta carrying `ded_ran` did reach the server (a late or partial
    confirm), a reload skips the effect at :242 and the fade never runs.
  - Usually the unsynced `ded_ran` is lost too, so the bootstrap's `deductionEffects` re-run it. The window is narrow.
  - **Fix:** write `ded_ran` only after the wait. Or keep a `ded_ran:<token> = 'waiting'` value that `game_loaded`
    treats as not yet run.
  - **Outcome:** Fixed (P10-U1): `ded_ran` is written after the sync wait (in `runWaitingTamper`); a waiting token is not queued twice. Test updated: the mark is absent while waiting and set after the run.
- **W2C-5 minor (P10-U1b): a concluded mission's Finish retries a 4xx refusal forever.**
  - `finishDebrief` treats any error as retryable when `over` is true (:815-816). So a 422 (for example "not
    disclosed", or a server rule change) retries every 30 s for the whole session.
  - `keepsEntry` (:79-82) already draws the line for the queue.
  - **Fix:** use the same test here: schedule a retry only when `keepsEntry(error)`, and log the rest once.
  - **Outcome:** Fixed (P10-U1): a concluded Finish retries only when `keepsEntry(error)` and warns once otherwise. Test: a 422 gives one request, no retry.
- **W2C-6 minor (P10-U1a): a replayed verdict loses its context.** It is sent with `source: 'retry'` and
  `earlyOpen: false` (:452).
  - With `reveal: 'now'`, the outcome toast after a reload then never says "early" (§6.3's early wording), even when
    the call was made before the suspect was decidable.
  - **Fix:** store `earlyOpen` (and the original `source`) in the `ded_pv` value next to `value` and `kind`.
  - **Outcome:** Fixed (P10-U1): `ded_pv` stores `source` and `earlyOpen`; the replay uses them. Tests updated.

## Check 3: Finish and the debrief

Clean on the main points:
- **Step 0** (`deduction-runtime.js:800-808`):
  - It is skipped in a concluded mission, and asked when `finishEnds` is true or unknown (`!== false`).
  - On Keep going it toasts `toastFinishStays` and returns. The `finally` block (:832-848) gives back movement and
    `blockingInventory`.
- **The rest of the order:** one `syncConfirmed` (:810), the request through the queue (:812), each of
  `skippedTasks` awaited through `objectivesManager.skipTask` (:818-820), then the effects as `collected` followed by
  `onClose` (:821-823) under `ded_ran`.
- **`declineRetry({ show:false })`** shows nothing (:616-623).
- **`openDebrief`** waits for 1 s of idle (no minigame, no visualiser, no ending-check overlay, no delayed mapping, no
  player KO) and then launches `case-file` through the registry (:737-766). A concluded mission routes to
  `onConcluded` instead of launching.
- **The reload decision:** I agree with warning as if Finish ends the mission when `finishEnds` is unknown, since that
  errs on the safe side.

Findings:

- **W2C-7 minor (P10-S3, server side):** once the case is disclosed, `finishEnds` is no longer a secret. The bootstrap
  could then send it in `deductionCase` (the runtime already reads `scenario.deductionCase?.finishEnds`, :136). That
  would remove the extra warning after a reload. This is the build log's own "for review" suggestion; I recommend
  taking it.
  - **Outcome:** Left: P10-S3.
- **W2C-8 minor (P10-W handover):** `openDebrief` launches with `startRegisteredMinigame('case-file', …, { view })`
  (:760). The starter today, `startIntelBoardMinigame` (`minigame-starters.js:1227-1245`), passes neither
  `options.view` nor `allowSubmit` on to params.
  - The board's `pickView(undefined)` (`deduction-view.js:364-371`) works out the same retry or debrief view from the
    case view, so nothing breaks now.
  - P10-W must still pass `view` through, as §5.12 says. The runtime tests stub `loadRegistry`, so no test covers the
    real starter.
- **W2C-9 minor (P10-U1b, question for the plan):** `request()` applies `serverGlobals` (:201-203) before it
  resolves, which is before step 3. So a credits global starts the music credits (`concludeMission`) before
  `skipTask` and the `collected`/`onClose` effects run, and those then run under the credits.
  - The server-side order that §5.5 step 3 cares about still holds.
  - But on the client, an effect toast or a `remove_item` lands under the credits overlay.
  - Fix, either way:
    - hold the credits global's apply until after step 3; or
    - write into §5.5 that client effects may run under the credits.
  - **Outcome:** Plan option taken: §5.5 now says client effects may run under the credits (note after step 3). No code change.

## Check 4: events

Clean on the main points:
- **`npc_ko`** (payload `{ npcId }`, `npc-hostile.js:451`) records a `ko` verdict whatever `allowed` and `when`
  say, and only with attacks on (:891-895).
- **The first punch** keys on `npc_attacked:<s>` with `wasFriendly` (`player-combat.js:461`). It warns once per
  suspect through `ded_kow:<s>` on the alert node, for 10 s.
- **`reconcileKOs`** runs on `game_loaded` and `room_entered` (:1037-1038).
- **The nudge hold:**
  - The public `deduction_decidable_<s>` is written at once, and only the toast waits (:1026).
  - `minigame_ended` is emitted after `currentMinigame` is cleared (`minigame-manager.js:577`, :598). A child ending
    while the chat is current keeps the toast held.
  - A held nudge is dropped if the suspect is judged or the case closes first (:1013).
- **Favour removal** waits through `whenFree` (:958-959) for any minigame except a person or phone chat (:877-880).
  Re-removal on a pickup reads `itemId` from `item_picked_up:*` (`inventory.js:1103-1106`).

Findings:

- **W2C-10 minor (P10-U1a/U2):** `reconcileKOs()` (:361-373) records `ko` verdicts without the `attacksOn()` check
  that `onKO` has.
  - Under `disableAttacks` a KO can still happen without a punch: scripted damage, a restored KO from
    `npc-lazy-loader.js:114`. The server then refuses the `ko` kind (DL11 keeps it out of `allowed`), and
    `applyVerdictAnswer` clears `ded_pv`.
  - The next `getState()` (every board render), `room_entered` or `close()` sends it again. That is a refused request
    per render, though not a timer loop.
  - **Fix:** return `[]` from `reconcileKOs` when `!attacksOn()`, to match `onKO` and §5.11.
  - **Test:** add a `disableAttacks` case with `isNPCKO` true. The current test (`social-deduction-runtime-events.test.mjs:141-154`)
    covers only the event route.
- **W2C-11 minor (P10-U2, test gap):** the held-nudge drop is untested. That is the `pending` nudge for a suspect
  judged, or a case closed, before the chat ends (:1013). The hold tests (:407-434) only cover the toast showing.

## Check 5: board views

Clean on the main points:
- **Focus:**
  - The roving tabindex and arrow keys select (`deduction-view.js:60-79`).
  - Focus comes back by `data-control`/`data-suspect` after each rebuild (:404-415).
  - The confirm puts focus on "Go back" and traps Tab (:251-259).
  - Esc on the confirm goes through `pushLayer` to `goBack` (:469). Esc on the retry panel goes to `decline`. Esc on
    the debrief goes to Finish, which closes the overlay before Finish runs (:514-525).
- **One live region**, `role=status` (:378).
- **The CSS** (`intel-board-deduction.css`) has no rounded corners, shadows, gradients or transitions. It uses 2px
  borders and pixelated icons, and its focus ring is a 2px outline. The shared `.game-confirm-*` look is the house
  dialog. The hand-built confirm is fine: `gameConfirm()` cannot take the per-suspect rows.
- **The dispatch** (`intel-board-minigame.js:766-787`) imports the model, the view and the stylesheet only in
  deduction mode.

Findings:

- **W2C-12 minor (P10-H2, plan §6.4):** the radios carry `role="radio"` with both `aria-checked` and `aria-pressed`
  (:65).
  - `aria-pressed` is not a supported state on `radio`. Validators flag it, and some screen readers announce "toggle
    button" alongside it.
  - **Recommendation: drop `aria-pressed`, keep `aria-checked`.** `aria-checked` is required for `role=radio` and
    matches the `radiogroup` and arrow-key model.
  - Correct §6.4. Update `social-deduction-board.test.mjs:249-264` to assert `aria-checked`, which :297 and :314
    already do.
  - **Outcome:** Fixed (P10-H2, 82d95caac): `aria-pressed` dropped, `aria-checked` kept; board test now asserts `aria-checked` and no `aria-pressed`; plan §6.4 line corrected.
- **W2C-13 minor (P10-H2):** the view builds one string itself: the fallback `"Couldn't reach the case file. Try
  again."` at :494.
  - `S.reachFailed` always exists, because `deductionStrings()` fills the defaults, so the fallback is dead code that
    duplicates H1's table.
  - **Fix:** drop the fallback.
  - **Outcome:** Fixed (P10-H2): the fallback string is gone.
- **W2C-14 minor (P10-H2):** `announce()` (:386-390) clears the live region and sets it again in the same task. Some
  screen readers coalesce that and do not repeat a message that is the same as the last one (for example the same
  confirmation twice).
  - **Fix:** set the new text on the next frame, or append a zero-width toggle.
  - **Outcome:** Fixed (P10-H2): a repeated message toggles a trailing zero-width space so it is announced again.

## Check 6: the tests

What I ran:

| Files | Result |
|---|---|
| `social-deduction-runtime`, `-runtime-events`, `-runtime-hunks`, `social-deduction-board`, `social-influence-chat-binding`, `forced-minigame-guard` | all PASS: 41, 23, 10 and 21 subtests in the first four files |

The tests do check the claims, with these exceptions:
- **W2C-3:** the poll-driven concluded path with a failing Finish is untested, and it hides the blocker.
  - **Outcome:** Fixed (P10-U1, f36156f41): the poll sets `concludedSeen = true` and calls `syncPoll()` on first sight. New poll-path test (Finish failing 503, pollMs 5, finishRetryMs 40) asserts requests within `ceil(t/finishRetryMs)+1`; it failed with 21 requests before the fix.
- **W2C-10:** the `disableAttacks` sweep is untested.
  - **Outcome:** Fixed (P10-U1): `reconcileKOs` returns `[]` when `!attacksOn()`. Test: `disableAttacks` with `isNPCKO` true sends nothing on the sweep or `room_entered`; attacks on still records the `ko`.
- **W2C-11:** the held-nudge drop is untested.
  - **Outcome:** Test added (P10-U2 events file): a held nudge is dropped for a judged suspect, and none shows after a close.
- **W2C-8:** the real starter is never exercised.
  - **Outcome:** Left: P10-W.

The spy fixture and the T9 gate lift are real tests, not tautologies: the spy is recorded at a pre-edit hash, and the
gate is lifted from the `game.js` source.

My probe was a scratch copy of the runtime test with the W2C-3 case added. I ran it once and moved it to
`tmp/delete/`; it was not committed.

## Verdict

**Not ready: 1 blocker, 0 major, 13 minor** (W2C-1, 2 and 4 to 14).
- **Must fix before wave 3:** W2C-3, the concluded-mission poll that bypasses the 30 s Finish retry. It is a 4 Hz
  request loop.
- **Should fix in the same pass:** W2C-5, W2C-10 and W2C-12.
- **The rest** can go to the plan fold or later packets: W2C-7 to P10-S3, W2C-8 to P10-W.
