# W0 fold — adversarial delta review R2

Scope: commit `1e56742c6` (R1 fixes: plan, `APPROVAL_LOG.md`, `PLAN_REVIEW_HISTORY.md`, R1 outcome lines),
checked against code in /data/be-deduction; plus the plan against the wave 1 code on the branch
(P10-CB 6dd69e721, P10-D 61b5bd215 / 4a490e29e, P10-G 3070da295, P10-E 7a3875c8d).

## Findings

### W0R2-1 (major, P10-U1; no wave 1 packet): a concluded-mission Finish that fails or comes back unsettled is never retried, and the toast points at a case file the player cannot reach

- §5.5 (plan :2470-2475) sends the concluded-mission Finish "once", "on the poll's first true". The poll
  stops only "once the case is finished or the runtime uninstalls". Nothing says what happens when that
  Finish fails or answers `settled: false`. `isMissionOver()` stays true for good
  (`bond-visualiser.js:150`, `:2113-2114`), so there is no "first true" again and no other live signal.
  The poll keeps running but sends nothing.
- The likeliest way into this branch makes failure likely. `isMissionOver()` also turns true on an
  offline conclude (`scenario-music-events.js:343-349`: `openCredits(offlineEndingOptions)` still passes
  `missionOver: true`, `:328`). That is exactly when the network is down, so the Finish request fails too.
  The conclude then retries on its own (`queueConcludeRetry`, `conclude-mission.js:150-185`, every 30 s and on
  `online`). Finish does not, so the conclusion is recorded and the outcome, close-time actions and tasks are
  not. Only a reload of that concluded game recovers it, and EXIT MISSION (`bond-visualiser.js:2217` →
  `returnToMissions`, a navigation) makes that unlikely.
- Step 4's toast ("Open the case file to try again", plan :2381-2382) is wrong here: the visualiser sits
  above every minigame and cannot be closed (z-index 99999; × is EXIT MISSION).
- The sentence "so the method is true exactly when the mission has concluded on this page" (:2467) is too
  strong. The same paragraph says it is also true after an offline conclude, which the server has not
  recorded. Say "concluded or offline-concluded".
- Fix: in a concluded mission, an unsettled or failed Finish is retried without a toast. Use the conclude
  retry's cadence (30 s, and on `online`), and stop once the answer is `settled: true` or the runtime
  uninstalls. Add the matching U1 §11.3 case: a stub `deduction/finish` that fails once and then answers
  settled gives two requests and no toast. Optionally say that a Finish cut off by EXIT MISSION is recovered
  only by a reload (accepted).
- **Outcome:** Fixed 2026-12-02: §5.5's concluded-mission paragraph now says the method is true when the mission has concluded or offline-concluded, and adds a "Retry" rule: a Finish that fails or answers `settled: false` is retried with no toast every 30 s and on `online` (the cadence of `conclude-mission.js:150-185`), until `settled: true` or uninstall, its guard flag shared with the board's Finish; a Finish cut off by EXIT MISSION is recovered only by a reload (accepted). Step 4's toast carries a concluded-mission exception. New U1 §11.3 case (stub finish fails once, then settled: two requests, no toast); U1's row names it.

### W0R2-2 (minor, P10-U1): "`declineRetry()` without showing a view" contradicts `declineRetry()`'s own contract

- The runtime API (plan :2175) and §5.5 (:2327-2329) say `declineRetry()` "merges the reveal, then shows the
  debrief" (`showView('debrief')`). With no board open, that goes through `openDebrief()` (:2194-2197).
- The concluded branch (:2458-2460) calls `declineRetry()` "without showing a view", then Finish. As written,
  the call would route through `openDebrief()`. In a concluded mission, that call runs a Finish of its own,
  so correctness rests on the "once" guard.
- Fix: name the mechanism, for example `declineRetry({ show: false })` used only by the concluded branch,
  or a shared internal `_postDecline()` that both use. Put it in the U1 row and in the §11.3 case ("no
  `showView` and no launch").
- The design call itself (decline, then Finish, then the loss credits reopen over the win credits when
  the wrong call stands) is sound. The server will not Finish a case that is not disclosed, and the mission is over.
- **Outcome:** Fixed 2026-12-02: the concluded branch calls `declineRetry({ show: false })`, which posts the decline and merges the reveal but skips `showView` and any launch, so it cannot route through `openDebrief()`; the runtime API line, §5.5 and U1's row say so, and the new §11.3 case checks no `showView` and no launch.

### W0R2-3 (minor, P10-U1 / P10-H2): `reconcileKOs()` "in the board and debrief model build" has no code to live in

- §5.5 (:2292-2296), U1's row and U1's §11.3 bullet (:6315-6318, "building the board or debrief model calls
  it") give U1 a call "in the board and debrief model build".
- The model build is P10-H1's pure `buildDeductionModel` / `buildDebriefModel` (:3183-3187, no imports),
  which P10-H2's view calls. H2's runtime stub (:5808, `setMark`, `submitFinal`, `retryCall`,
  `declineRetry`, `getState`, `finishDebrief`, `markSeen`) has no `reconcileKOs`. So U1 cannot write or test
  that call, and H2 is not told to make it.
- R1's single-owner fix is otherwise right. U1 builds the method and its close and submit calls, and U2 wires
  `game_loaded` and `room_entered` (§5.5, both rows and §11.3 agree).
- Fix: make it U1's `getState()`, which calls `reconcileKOs()` first, since the board reads `getState()`
  before it builds a model. The U1 test then reads "`getState()` calls it". Or add `reconcileKOs` to H2's
  stub shape and its call to H2's row. Low impact either way: `game_loaded`, `room_entered` and the
  close and submit calls already cover every grading path.
- **Outcome:** Fixed 2026-12-02: `reconcileKOs()` is called first in U1's `getState()` (the board reads it before building a model; H1's builders stay pure). §5.5, U1's row and the §11.3 `reconcileKOs` bullet say "`getState()` calls it first".

### W0R2-4 (minor): the POST-path citation `:944` is stale in both rewritten paragraphs

`objectives-manager.js:889-891` (`handleMissionConcluded`) is right, but the local completion in
`completeTask` is now `:935` (`this._completeTaskLocally(task, taskId)`). `:944` is a doc comment. Fix it at
§5.4 (:2088) and §5.5 (:2393). The `applyServerWrites` order itself is verified:
`public/break_escape/js/state-sync.js:372` (def), globals `:373-395`, tasks `:396-407`
(`applyServerCompletedTask` `objectives-manager.js:947-958`, `_completeTaskLocally` `:980`), conclusion
`:408-416` (`applyServerMissionConcluded` `:965-976`). The re-entry this creates is covered: the
conclusion fires `mission_concluded` inside `applyServerWrites`, before the runtime merges `finished`, and
"sends none while it runs" (:6366) covers it, provided that the guard flag is shared by the board's Finish and
the concluded branch. Say that in U1's row.
- **Outcome:** Fixed 2026-12-02: both citations (§5.4 and §5.5) now read `objectives-manager.js:889-891` before `:935`. U1's row states that the guard flag is shared by the board's Finish and the concluded branch.

### W0R2-5 (minor, P10-E, plan §11.3): "grants nothing" with no runtime contradicts P10-E's row; the code follows the row

- P10-E's row (:5792) says that with no runtime, the route claim logs once and does nothing, and that
  "`grant_facts` still grants its non-cell ids".
- §11.3 (:6218) says "with no runtime installed … each logs once and grants nothing".
- The code (`apply-actions.js` `claimDeductionRoute`, then the `facts` loop) and its test
  (`social-apply-actions-deduction.test.mjs:226`, "plain ids still granted") follow the row. That is the right
  behaviour: the non-cell ids are ordinary intel facts, never withheld, and the claim is what needs the runtime.
- The plan should say (§11.3): "with no runtime installed, the route claim logs once and claims nothing,
  and throws nothing; a `grant_fact` route form grants nothing; `grant_facts` still grants its listed
  `facts` through `grantFact` with the batch toast."
- **Outcome:** Fixed 2026-12-02: §11.3 now reads: with no runtime the route claim logs once and claims nothing, throws nothing, a `grant_fact` route form grants nothing, and `grant_facts` still grants its listed `facts` through `grantFact` with the batch toast.

### W0R2-6 (minor, P10-E and the §6.3 Text table): the batch toast reads "Noted: 1 clues"; the plan gives only the plural, and only with a place

- §6.3 (:3312), §5.4 (:2046) and §11.3 (:6211) give "Noted: <n> clues from <place>".
- The code builds exactly that, plus an unspecified no-place form "Noted: <n> clues", and pins
  "Noted: 1 clues from desk" in a test (`social-apply-actions-deduction.test.mjs:223`). `place` is
  optional in the code (`place?`) but listed as a parameter in §5.4.
- The plan should say (§6.3 Text, and the §5.4 row): "Noted: 1 clue from <place>" / "Noted: <n> clues
  from <place>", and with no `place` "Noted: 1 clue" / "Noted: <n> clues". The same rule applies to the
  favour toast (:6431, P10-U2) and the card progress line "<n> of <m> clues found" (`m` = 1, P10-H1).
- P10-E fixes its toast and the test line in a follow-up commit.
- **Outcome:** Fixed 2026-12-02: §5.4's `grant_facts` row, the §6.3 Text row and the §11.3 case give "Noted: 1 clue from <place>" / "Noted: <n> clues from <place>" and, with no `place`, "Noted: 1 clue" / "Noted: <n> clues"; the favour toast and the "1 of 1 clue found" card line follow the same rule. Code: `apply-actions.js` and its test pin the singular (commit 2ae534573).

### W0R2-7 (minor, P10-E; pre-existing engine code): `confirm_action`'s `onConfirm` (and the gated `remove_item` follow-up) rebuild the options and drop `npcId`

- `apply-actions.js:634` calls `applyActions(onConfirm, { source, gameId, objectId, objectData })`, and
  `:416` builds the same four keys for the gated remove's rest.
- P10-E made `applyActions` keep `options` whole so that the route form hands it to `claimRoute`
  "unread". A route grant inside `onConfirm`, which DL18 counts, therefore reaches U1's options-to-claim table
  without `npcId` or any other key the caller passed.
- No caller today passes both `npcId` and a `confirm_action`. Ink cannot emit a `confirm_action`, and the only
  `npcId` caller is the `#grant_fact` fallback (`chat-helpers.js:748-749`). So nothing breaks now, but the
  "unread" contract is not kept.
- The plan should say (P10-E row, §5.4 `confirm_action`): nested lists (`onConfirm`, the gated remove's
  rest) run with the caller's options object passed through whole (`applyActions(onConfirm, options)`).
  E owns those two lines (`apply-actions.js`, its own cases). Or §5.5's claim table states that it reads
  only `source` and `objectId` for an object route, so a missing `npcId` there is by design.
- **Outcome:** Fixed 2026-12-02: P10-E's row says nested lists run with the caller's options object passed through whole. Code: `confirm_action`'s `onConfirm` and the gated remove's rest now call `applyActions(…, options)`, with a test that `npcId` survives (commit 2ae534573).

### W0R2-8 (minor, P10-D, plan §5.2): the ignore-map key comes from the payload; say so

- `takeIgnored` (`systems/scenario-triggers.js`) keys on `data.itemType` and `data.itemId`, not on the event
  name's suffix. That is sound:
  - every `item_picked_up:<type>` emitter sets `itemType` to the same `type` (`inventory.js:661`,
    `:1094-1097`, `:1222-1225`, `npc-game-bridge.js:67-69`, `interactions.js:2181`,
    `container-minigame.js:2578`);
  - `NPCEventDispatcher.emit` hands the same payload object to exact and `*` listeners (`npc-events.js:45-58`),
    so the `WeakSet` drop works for two triggers on one pickup.
- §5.2 (:1918-1931) speaks of "`<type>|<emitted id>`" and "keyed by type alone" without naming the field.
- The plan should say: "keyed on the payload's `itemType` and `itemId` (every emitter's event suffix equals
  its `itemType`), so a wildcard listener (`item_picked_up:*`) and an exact one match the same entry."
- The code is right.
- **Outcome:** Fixed 2026-12-02: §5.2 says the ignore map keys on the payload's `itemType` and `itemId`, and that every emitter's suffix equals its `itemType`, so wildcard and exact listeners match the same entry.

### W0R2-9 (minor, P10-G, plan §5.3): bare `#deduction_favour` has no defined suspect

- §5.3's row (:1971) is `#deduction_favour[:<suspect>]` → `doFavour(suspect)`, but it never says whom the bare
  form names. P10-G passes `doFavour(undefined)` (its `case 'deduction_favour'`), and the test pins that
  (`social-tag-processor-deduction.test.mjs:149-151`). `doFavour` returns at once unless `favours[s]` is
  configured (§5.5 "Favours"), so a bare tag does nothing.
- `#verdict:<kind>` and `#grant_fact` both default to the conversation's NPC.
- The plan should say: "bare form: the conversation's NPC (`options.npcId || window.currentConversationNPCId`,
  as `#grant_fact`)". If the bare form is not wanted, say "`:<suspect>` required", with a DL12-style lint.
- G then follows up with one line.
- **Outcome:** Fixed 2026-12-02: §5.3's `#deduction_favour` row says the bare form names the conversation's NPC (`options.npcId || window.currentConversationNPCId`, as `#grant_fact`). Code: `chat-helpers.js` and its test (commit 0fe2e646b).

## Checked and sound

- **AP-3 and "held".**
  - `APPROVAL_LOG.md` AP-3 has what, why, evidence and both options, and is Pending.
  - Every P10-OT mention says it is held or pending: invariant 9 (:1631-1635), §5.4 (:2128-2139), DL9(h)
    (with the decline fallback, and "(h) does not read credits lines"), the P10-OT row (:5796), §10.3 owner
    (:5929) and engine-batch question (:5962-5963), and risk 15 (:7032).
  - Citations hold: `conclude-mission.js:23` (`OFFLINE_TITLE`); `:103` (in-place, keeps the line's style) and
    `:111` (unshift `{ style: 'title' }`) in `offlineEndingOptions` `:95-113`; and the offline open at
    `scenario-music-events.js:348`.
  - The proof wording now matches both branches.
- **`missionOver` writers.**
  - The only write is `bond-visualiser.js:2113-2114`. It is reached only through `open(opts)` with
    `opts.missionOver`, and there are two such callers: `scenario-music-events.js:322-336` (after
    `concludeMission()` agrees or goes offline; a refusal opens nothing, `:358-369`) and
    `objectives-manager.js:1459` (live and reload replay; it always adds `missionOver`, whatever the author's
    `bondVisualiserOpts` say).
  - `toggle()` and the victory auto-open (`:2252`) pass no `missionOver`.
  - The value is never cleared.
  - `concludeMission()` with no game id resolves `concluded: true` (`:386`); that is standalone only.
- **Poll.** The visualiser emits no event (`bond-visualiser.js` has no `emit`/`dispatchEvent`), so polling a
  module boolean at 250 ms is the cheapest sound choice. Page leave needs nothing: EXIT MISSION navigates
  (`success-screen.js:148-173`), which ends the interval. On W0R2-1 (no retry), see above.
- **Event orders.** §5.4 (:2086-2096) and §5.5 (:2389-2400) state both orders correctly against
  `state-sync.js:372-418` (W0R2-4 for the line number). No other plan text still states the old one-order rule.
- **Minors W0R1-5 to W0R1-10.**
  - The callers at `game.rb:5860`, `:5970`, `:6023` and `:7530` (in `process_flag_task_completions!`, `:7474`) are right.
  - `startEndingReplayMusic` is at `scenario-music-events.js:147`, and `replayEndingEntry` at `closing-sequence.js:138-149`.
  - The restore skip is at `inventory.js:856`.
  - The §9.4 fixture D sentence is accurate.
  - DL9's row says that (h) does not read lines.
- **P10-CB** matches its row: the fact form watches `se_intel_<fact>`, reads `timeline`, then `text`, then "".
  The text form is unchanged.
- **P10-E** other cases match §5.4: `verdict`, `verdict_close`, `deduction_tamper`, `fail_mission`,
  `reveal_hostiles` (with `requestSoon`) and `lose_ally`, plus `deduction_server`'s door sprites and the
  skipped `unlock_object` POST.

## Verdict

**Ready for wave 2 once W0R2-1 is fixed in the plan, before P10-U1 starts.** There are no blockers.

- AP-3 is filed correctly, and P10-OT stays held.
- The minors W0R2-2 to W0R2-4 are U1/U2/H2 text fixes, to make before those packets start.
- W0R2-5 to W0R2-9 are plan clarifications for the wave 1 packets. Three of them need a one-line code
  follow-up:
  - E's toast plural (W0R2-6);
  - optionally E's `onConfirm` options (W0R2-7);
  - G's bare favour suspect (W0R2-9).
- None blocks the end-of-wave-1 train.

Counts: 0 blocker, 1 major, 8 minor.
