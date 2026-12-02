# W0 fold — adversarial delta review R1

Scope: `git diff 7a74209bc..HEAD -- planning_notes/phishing_and_social_engineering/deduction/` (plan, APPROVAL_LOG, history; build-log hunks ignored except as evidence), checked against code in /data/be-deduction.

## Findings

### W0R1-1 (blocker, P10-OT): P10-OT is an engine-wide behaviour change with no approval entry and no place in invariant 9

- P10-OT changes `OFFLINE_TITLE` (`public/break_escape/js/music/conclude-mission.js:23`), used by
  `offlineEndingOptions` (`:103`, `:111`), which every mission's offline credits go through
  (`music/scenario-music-events.js:348`). A won non-deduction mission that goes offline would read
  "RESULT NOT YET RECORDED" where it now reads "MISSION COMPLETE: NOT YET RECORDED".
- §4.10 invariant 9 lists the only engine-wide changes Phase 10 may make, and says any other change "that alters
  behaviour for a scenario without the switches is a defect". The fold does not add P10-OT to that list.
- `APPROVAL_LOG.md:3-4` says that "shared-engine changes beyond Phase 10's scope" need the user's approval
  before anyone builds them. AP-2 was filed there for the same reason: a music-code change outside Phase 10's
  owners. `PLAN_REVIEW_HISTORY.md` records P10-OT as "the orchestrator's decision". The orchestrator is not
  the user.
- The brief routes user questions through BE0's decision form (`docs/agents/DEDUCTION_BUILD_BRIEF.md:75`).
- Fix: file AP-3 (what, why, evidence `conclude-mission.js:23,103,111`, the two options from the build log),
  add P10-OT to invariant 9 with its proof, and hold P10-OT until the user answers. Wave 1 can start without it.
  Nothing in wave 1 consumes it, and DL9(h) is a wave 3 validator packet. If the user declines, the fallback is the
  build log's DL9(h) exemption, written so the validator asks nothing.
- Also add `music/conclude-mission.js` to §10.3's question to AC0 ("whether an engine batch is open on …",
  plan about :5916). It is a shared engine file that other sessions edit (R14, vm-weave).
- **Outcome:** Fixed 2026-12-02: AP-3 filed in `APPROVAL_LOG.md` (Pending; the orchestrator asks the user); invariant 9 lists P10-OT as pending approval, not built until approved, with its proof; P10-OT's row, §5.4, §10.3 owner row, DL9(h) and §12 risk 15 say "held until AP-3 is approved" and give the decline fallback (DL9(h) asks nothing); `music/conclude-mission.js` added to §10.3's engine-batch question.

### W0R1-2 (major, U1/U2; no wave 1 packet): the concluded-mission debrief rule cannot detect its main cause in a live session

- The new paragraph ("A concluded mission with the case closed and not finished", §5.5) says the case reaches
  this state when "a credits entry or a later story beat fired while the case was closed". The runtime counts
  the mission as concluded only from `breakEscapeConfig.missionConcludedAt` at install, or a `mission_concluded`
  event seen since.
- A credits entry's conclude path never emits `mission_concluded`. `concludeMission()` /
  `concludeWithRetry()` (`music/scenario-music-events.js:338-357`, `:384-397`) open the credits with
  `missionOver: true` (`:328`) and call no `handleMissionConcluded`. The fold says this itself in step 3's new
  sentence.
- Nothing sets `breakEscapeConfig.missionConcludedAt` live. Its only readers are `main.js:231` and
  `systems/ending-check.js:73`, and no writer exists in `public/`.
- So in the live session, after a credits-entry conclusion, the runtime still thinks the mission is open.
  `openDebrief()`'s idle rule then waits for `BondVisualiser.isOpen()` to turn false. With `missionOver` it never
  does (`bond-visualiser.js:150`; its × is EXIT MISSION). The outcome, the close-time actions and the tasks are
  not recorded unless the player reloads.
- Fix (choose one and test it):
  - (a) Treat "the case is closed, disclosed and not finished, and `BondVisualiser.isOpen()` has been true for the
    whole idle window" as concluded. This is weak.
  - (b) In that state, the runtime listens for `global_variable_changed` on a global that a `credits` or
    `closingCard` entry keys on, and treats the entry's conclude as the conclusion. The server already works
    out `finishEnds` from the same set.
  - (c) The runtime polls nothing and asks the server instead: the close answer, or a cheap `case` read on
    `BondVisualiser` open, carries `missionConcludedAt`.
  - (b) needs no engine edit. Add a §11.3 case: credits global set while closed and not finished, with no
    `mission_concluded` → one Finish.
- Smaller gap in the same rule: a case closed with `retry: "due"` (not disclosed) when the mission concludes is
  covered by neither branch ("closed, disclosed and not finished", or "the case still open"). Its retry panel
  is never seen and Finish never runs. State what happens (probably: decline the retry and Finish, as the
  concluded rule does).
- **Outcome:** Fixed 2026-12-02: §5.5 counts the mission concluded also when `BondVisualiser.isMissionOver()` is true (`bond-visualiser.js:2303`; its only openers are `scenario-music-events.js:328` and `objectives-manager.js:1459`), an existing engine method, so no engine edit; P10-U1 owns it and polls it every 250 ms while the case is closed and not finished. A due retry is declined without a view, then one Finish. New §11.3 U1 case; U1's row names it.

### W0R1-3 (major, U1 tests; no wave 1 packet): the new "Event order at the end" is wrong for Finish, the path the plan uses

- §5.5's new paragraph, and §5.4's matching sentence, say that when a task concludes the mission,
  `handleMissionConcluded` runs first and `objective_task_completed:<id>` follows. That is true of the client's
  `completeTask` POST path (`objectives-manager.js:889-891` before `:944`), which F3 measured.
- Finish does not complete tasks through that path. The plan says the Finish answer is applied "as it does for a
  gate credit" (step 2), which is `stateSync.applyServerWrites` (`state-sync.js:372-418`). It applies the
  writes in this order:
  - `serverGlobals` first (`:385-395`). The ending global's music entry fires here.
  - then each `serverCompletedTasks` id through `applyServerCompletedTask` → `_completeTaskLocally`
    (`:397-407`, `objectives-manager.js:955-957`, `:980`), which emits the task's toasts and
    `objective_task_completed`.
  - only then `serverMissionConcluded` → `applyServerMissionConcluded` → `handleMissionConcluded`
    (`:409-416`, `objectives-manager.js:965-976`).
- So on Finish, a listener on the conclusion task's completion runs before the conclusion screen, not "with the
  conclusion screen already opening" (§5.4).
- The design rule the paragraph draws ("key nothing on `objective_task_completed:<conclusion task>`") still holds,
  but the stated fact is wrong. A U1 test or an author's music entry written to it would be wrong too.
- Fix: state both orders. The POST path concludes first. `applyServerWrites` (Finish, credits, door credits) runs
  globals, then tasks, then the conclusion. Cite `state-sync.js:372-418`.
- **Outcome:** Fixed 2026-12-02: §5.4 and §5.5 state both orders: the client `completeTask` POST path concludes first; `applyServerWrites` (Finish, sync and door credits, `state-sync.js:372-418`) runs globals, then tasks, then the conclusion. The runtime assumes neither order.

### W0R1-4 (major, U1/U2 ownership; no wave 1 packet): `reconcileKOs()` is given to P10-U1 in §5.5, but the packet table and tests give it to P10-U2

- §5.5 "Knockouts" (new text) and the history say that `reconcileKOs()` is "a new runtime method (P10-U1)".
- P10-U2's row: "§5.5 and §5.7: KO (verdict, warning, reconcile)". U1's row names no KO work.
- §11.3 puts the `reconcileKOs` tests in `social-deduction-runtime-events.test.mjs (P10-U2)`.
- But U1's own close (§5.5 "Closing", and U1's §11.3 case "otherwise `reconcileKOs`, then one `deduction/close`"),
  `submitFinal()` and the board-model build all call it, and U1 lands first.
- Its role is now clear: the engine's reload path (`restoreHostility`, `npc-hostile.js:162`; `redropPending`,
  `npc-hostile.js:608` via `npc-sprites.js:188`) emits nothing, so a sweep over `isNPCKO` is needed. That is
  confirmed in code: no `reconcileKOs` exists in `public/`. Its owner is still ambiguous.
- Fix: either U1 builds the method and its close/submit call sites, and U2 wires the `game_loaded` /
  `room_entered` listeners and keeps the event tests, or U1 calls a stub that U2 fills. Say which in both rows
  and in §5.5.
- **Outcome:** Fixed 2026-12-02: P10-U1 builds `reconcileKOs()` and its close, submit and model-build calls; P10-U2 wires the `game_loaded` and `room_entered` listeners. §5.5, both rows and §11.3 (new U1 bullet; U2's bullet covers the listeners only) match.

### W0R1-5 (minor): §5.14's list of `recheck_pending_mission_conclusions!` callers mislabels one

The new text says the only callers are "the task, skip and credits paths, `game.rb:5860`, `:5970`, `:6023`,
`:7530`". `:7530` is in `process_flag_task_completions!` (def at `game.rb:7474`), the flag-submission path.
The credits path (`conclude_mission!`, `game.rb:8569-8599`) calls no recheck; it concludes directly. The
conclusion (a sync never rechecks) is right. Replace "credits" with "flag-task".
- **Outcome:** Fixed 2026-12-02: "credits" replaced by "flag-task" in §5.14's caller list.

### W0R1-6 (minor, P10-OT): its proof's "first credits line" assertion does not hold for every input it names

`offlineEndingOptions` replaces a "MISSION COMPLETE" line where it stands, keeping that line's own style, or with
a bare string when the line is a string (`conclude-mission.js:100-107`). Only the no-title branch puts
`{ text: OFFLINE_TITLE, style: 'title' }` first (`:111`). So "the first credits line is `OFFLINE_TITLE` (style
`title`)" holds only when the test's "MISSION COMPLETE" line is the first line and is an object styled `title`,
as in `vm-weave-engine.test.mjs:398`. Say that, or assert "the line that replaced it". The vm-weave test compares
against the constant (`:404`, `:411`), so it passes unchanged, as the row says. No other test, tool or doc pins
the old text: grep over `test/`, `tools/`, `docs/`, Hacktivity `test/` and `app/`, and hacktivity-videos.
- **Outcome:** Fixed 2026-12-02: P10-OT's proof asserts the line that replaced "MISSION COMPLETE" keeps that line's style (a bare string for a string), and only the no-title case puts `{ text: OFFLINE_TITLE, style: 'title' }` first.

### W0R1-7 (minor): §5.4's offline paragraph credits DL9(h) with something it does not check

The paragraph says "except through a credits line the scenario itself writes, which DL9(h) already keeps out of a
strict or costly case's headers". DL9(h) checks the conclusion screen's `headerText`, each credits entry's
`headerText` and the ticker; it never reads credits lines. A loss entry whose lines include "MISSION COMPLETE"
passes DL9(h). Either reword it ("a credits line the scenario writes is the author's; DL9(h) does not read lines")
or extend (h) to the loss entry's lines.
- **Outcome:** Fixed 2026-12-02: reworded: a credits line the scenario writes is the author's own; DL9(h) does not read credits lines (also said in DL9's row).

### W0R1-8 (minor): the citation `:147` after `startEndingReplayMusic` reads as `closing-sequence.js:147`

`startEndingReplayMusic` is at `music/scenario-music-events.js:147`. `replayEndingEntry` is at
`music/closing-sequence.js:138-149`. Name the file.
- **Outcome:** Fixed 2026-12-02: `startEndingReplayMusic` cited as `music/scenario-music-events.js:147`; `replayEndingEntry` range corrected to `closing-sequence.js:138-149`.

### W0R1-9 (minor): risk 2's "accepted" sentence still describes the old restore model

§12 risk 2, a row the fold edited, still says "a restore whose add POST fails never emits, so its entry stays in
the one-shot ignore map". Restores never POST (`inventory.js:856`, `_restoredFromSave`), and the map has no
restore entries. It should read "a start-item fallback add (or the notepad add) whose POST fails". §5.2 already
has it right.
- **Outcome:** Fixed 2026-12-02: risk 2 now reads "a start-item fallback add (or the notepad add) whose POST fails"; restores never POST (`inventory.js:856`).

### W0R1-10 (minor): DL8 / fixture D: a mapping unlock is accepted for any client POST, not only when the mapping fires

`npc_mapping_unlocks_door?` (`game.rb:5692-5700`) only checks that some mapping of that NPC names the room, and
the `npc` branch returns before the lock-type check (`game.rb:5253-5256`). So a console
`POST /unlock {method: npc, attempt: ded_d_guard}` opens any of D's carriages before its stop. This is
pre-existing (F19's comment: "the scenario naming the room is the permission"). It is not a solution leak, but the
fold now teaches the mapping path as the clean one. One sentence in §9.4 or §12 saying it is accepted (D's doors
gate pacing, not the outcome) would stop a reviewer filing it later.
- **Outcome:** Fixed 2026-12-02: §9.4 fixture D states that a console `POST /unlock` with method `npc` opens a carriage early (`game.rb:5253-5256`, `:5692-5700`) and accepts it: pre-existing (F19), no solution leak, D's doors gate pacing.

## Checked and sound

- **`reveal_hostiles` → `requestSoon`**:
  - `setNPCVisible` records visibility (`npc-behavior.js:473` → `npc-manager.js:2649`) with no save.
  - `requestSoon` is debounced (`state-sync.js:542-552`) and is the KO's own call (`npc-hostile.js:401`).
  - `npcVisibility` is sent at `state-sync.js:566-567`.
  - The plan omits the `visibilitychange` flush (`:517`). Harmless.
- **Restore model / P10-D ignore map**:
  - The server seeds the start items (`game.rb:8261`). It sends `playerInventory` only when the saved inventory
    is non-empty, and then drops `startItemsInInventory` (`games_controller.rb:509-514`).
  - Restores skip the POST (`inventory.js:856`). Between `processInitialInventoryItems` and the
    `game_loaded` emit (`core/game.js:2620-2670`) nothing awaits, so restores emit before arming and every POSTed
    add resolves after it.
  - The notepad is always allowed by the server (`game.rb:781-783`). So the `notepad` entry is consumed on every
    load with a game id.
  - No shipped scenario places a `notepad` item, so a left-over entry swallows nothing real.
  - A real pickup after load is wrongly ignored only by a start-item entry whose fallback add failed (accepted,
    §12).
  - No restore is wrongly fired.
- **Finish always rechecks**. `skip_task!`'s "Already" return has no recheck (`game.rb:6003`). A sync never
  calls the recheck. The §11.9 Rails case is right.
- **`settled` gate**. `skipTask` drops `result.warning` (`objectives-manager.js:1062-1065`) and returns early on a
  settled task (`:1039`).
- **Loss credits on reload / AP-2 closed**. Confirmed at `main.js:229-239`, `objectives-manager.js:1458-1468`,
  `scenario-music-events.js:68-86` and `closing-sequence.js:138-149`.
- **Door unlocks**:
  - The mapping path is `npc-manager.js:1899-1907` → `NPCGameBridge.unlockDoor`, recorded server side.
  - The ink path is `chat-helpers.js:99-105`.
  - DL8's wording matches `game.rb:5255`, `:5692-5700` and `:5714-5725`.
  - Dropping D's `game_loaded` twin is sound. The `door_unlock_attempt` mapping (cooldown 0) remains the recovery
    path if the first POST failed.
- **`writeGlobal`** (`systems/global-writer.js:146`, default export) and the phone launch
  (`interactions.js:2024-2030`) are as cited.
- **(2b) design call, apart from W0R1-2's detection gap**:
  - The visualiser facts are right: `missionOver` is never unset (`bond-visualiser.js:150`, `:2112-2114`); its
    z-index is 99999 against 1500 for the minigame layer (`bond-visualiser.css:26`, `minigames-framework.css:19`).
    So the board cannot be shown above it without a shared CSS or framework change, and that would be invariant-9
    work.
  - Running Finish once with step 0 skipped is the least bad option. Its cost is the lost lesson in a rare case.
  - Suggested addition: a ⚠️ lint for a `credits`/`closingCard` entry whose trigger global can be set while the
    case is closed and not finished (not set by `onClose`), so authors keep it rare.
  - The situation can arise despite §5.5's ordering: Keep going at step 0, `settled: false`, a failed Finish
    request, or a reload, followed by a story credits global or a conclusion-aim completion outside Finish.

## Verdict

**Not ready as folded. Fix W0R1-1 before P10-OT starts. The other wave 1 packets (A, D, E, CB, G, H1) may
start.**

- Their folds (`requestSoon` for E; the notepad and start-item ignore map for D) match the code.
- W0R1-2 to W0R1-4 touch U1/U2 text only, and must be fixed before P10-U1 starts.

Counts: 1 blocker, 3 major, 6 minor.
