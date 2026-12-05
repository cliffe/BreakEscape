# Deduction plan resync 2026-11-26: RUNTIME

Scope: plan lines 93–116 (status rows: KO events, hostility, NPC visibility, inventory remove, removing an NPC, mission conclusion and credits, skipping a task, scoring modes, ending warning), 368–509 (§3.8–§3.10), 833–877 (§4.5), 1439–1797 (§5.5 S21), 4573–4787 (§11.3). Reviewer model: Opus 5.5. Base for drift: 074362dee..HEAD (6d67f6c51).

## Findings

### RUN-1 [major] `deduction_state` as one growing object global breaks the delta-sync rule
- Plan: §4.5 lines 833–875: one global `deduction_state` holding lists (`seen`, `ran`, `faded`, `saved`, `favours`, `nudged`, `pendingNudges`, `koWarned`, `pendingHostiles`) and a `verdicts` map, "under 4 KB", written with `writeGlobal` then `stateSync.sync()`, "no server limit applies to a global's size".
- Code now: `globalVariables` is a keyed section diffed per global name (`public/break_escape/js/state-sync.js:43`, `buildChanges` `:663-682`), so any change to any list resends the whole ~3–4 KB value. `docs/achitechture/SYNC_DELTAS_PLAN.md:1749-1772` ("How to keep state deltas", adopted 2026-11-12) rule 2: "Never keep a growing map or list in one global … that is sent whole. Use one global per entity (`prefix:<id>`)"; rule 8 requires each plan to state growth and per-request size. `seen` is written on every board close (`markSeen`), so this is a frequent whole resend. The "no server limit" claim is still literally true (`Game#merge_global_variables!`, `app/models/break_escape/game.rb:958-993`, has no size cap), but the rule, not a cap, is what forbids it.
- Effect: every board close, nudge, verdict and tamper re-sends the whole object; a plan/code review under the current rule would reject the packet.
- Fix for the plan: split §4.5 into per-entity globals, each bounded by authoring: `ded_v:<suspect>` (the verdict record, written once, plus `revealed`), `ded_mark:<suspect>`, `ded_seen:<fact>` / `ded_faded:<fact>` / `ded_saved:<fact>` booleans, `ded_fav:<suspect>`, `ded_nudged:<suspect>`, `ded_kow:<suspect>`, `ded_ph:<npc>` (room string, null when resolved), `ded_ran:<token>` booleans; keep only scalars (`v`, `wrongCount`, `hinted`, `closed`, `debriefPending`, `retryUsed`, `debriefSeen`) in a small `deduction_case` global. Add a §4.5 table in the SYNC_DELTAS_PLAN §11 form: owner (client: the server decides nothing from it, unless RUN-3's server grading is adopted), keys per case (bounded by suspects × facts), bytes per sync (one key, tens of bytes). Note that a null value deletes a global (`game.rb:958-961`), so retry's clearing of `final` verdicts writes `null` to `ded_v:<s>`.

### RUN-2 [blocker] Unearned intel-fact entries no longer reach the client, so `truth()` and the debrief's "would have settled it" lines cannot be computed in the browser
- Plan: §5.1 line 1145 `truth(deduction, intelFacts)` "evaluateAll with every cell held"; §3.10 lines 489–493 name the label and place of clues the player never held; §5.5 line 1791 "the answer is derivable from `intelFacts` anyway".
- Code now: since 2026-11-24 (`d8b4fffda`, `e2411ddc8`) `filtered_scenario_for_bootstrap` calls `withhold_feed_facts!` and `withhold_unearned_facts!` (`app/models/break_escape/game.rb:2629-2632`; `app/models/break_escape/earned_facts.rb:49-55`, `app/models/break_escape/social_feed.rb:306`): every `social.intelFacts` entry that an item's `revealsFacts`, a `flagRewards` `grant_fact` or a feed post awards is deleted from the bootstrap until earned. Facts granted only by a `grant_fact` action / `#grant_fact` tag still ship.
- Effect: for any suspect whose clue facts come from an item, a flag reward or a feed post, the client has no entry for unheld facts: `truth()` mis-grades (a missing attribute reads as absent), settling sets and the debrief's "<label>, from <place>" lines are empty or wrong, and the nudge's "decidable" test is wrong. A fixture that today uses only `grant_fact` routes would work, but nothing in the plan says so.
- Fix for the plan: pick one and state it in §5.1/§5.5/§10: (a) **preferred**, grade on the server: a new `POST /deduction_verdict { suspectId, kind }` (and a close route) that grades against `social.deduction` read from `scenario_data`, stores the verdict server-side, and answers with the outcome and the debrief ids/labels for that suspect (one bounded entry per request, SYNC_DELTAS_PLAN §11 rules 1, 4, 5); or (b) a validator error (new DL rule) whenever a deduction clue fact is also named by any `revealsFacts`, `flagRewards` `grant_fact` or feed post, so all deduction facts ship in the bootstrap. Either way delete "derivable from `intelFacts` anyway" (line 1791).

### RUN-3 [major] `social.deduction.solution` (the guilty list) ships in the bootstrap; current comparable data is stripped
- Plan: §5.5 line 1790–1792: `solution` "reaches the client … the runtime never reads it … Stripping it is a server change, filed as AP-1" (R2E-13, deferred).
- Code now: `filtered_scenario_for_bootstrap` (`app/models/break_escape/game.rb:2523-2657`) strips lock answers (`strip_lock_answers!`), objective `targetFlags` and top-level `flags` (`:2600-2605`), `acknowledgedClues` "each reason is a spoiler, though not a secret" (`:2607-2609`), `accountProfiles`, `roles`, `credentials`, network keys, capture secrets, grant contents, and unearned fact entries (RUN-2). Nothing touches `social.deduction`, so the guilty list, the profiles and any per-suspect truth reach the browser verbatim. Cheat policy (memory `cheat-resistance-policy`, 2026-11-12): the server hard-enforces secrets; spoilers in the bootstrap are now stripped as a matter of course (`acknowledgedClues`).
- Effect: the answer is one `window.gameScenario.social.deduction.solution` away; the `solvedTask` (completed by a client `completeTask`, `game.rb:5728`, no type check for a manual task) is then trivially earned. Under policy refinement q78 this is a shortcut honest play can also reach, so best-effort is arguably acceptable for the task; shipping the plain answer is not consistent with how the bootstrap treats spoilers today.
- Fix for the plan: make AP-1 part of the build, not deferred: `filtered_scenario_for_bootstrap` deletes `social.deduction.solution` (and `debrief.notes` conditions if they encode truth), with a Rails test beside the existing strip tests (`test/models/break_escape/` bootstrap filter tests) and a JS test that `truth()` does not read `solution`. If RUN-2 (a) is adopted, also withhold the per-suspect profile clauses and let the server answer them per verdict. State the policy bucket explicitly in §13: grading is best-effort client (time-save shortcut) or server-owned.

### RUN-4 [minor] KO line pointers moved; a reload can re-drop a KO'd NPC's items with no `npc_ko`
- Plan: §5.5 line 1533–1546 cites `npc-hostile.js:347-352` (emit), `:338` (drop), `:354-382` (`globalVarOnKO`/`taskOnKO`), `player-combat.js:441-448`.
- Code now: `public/break_escape/js/systems/npc-hostile.js:401` `stateSync.requestSoon()` (new: a KO asks for a debounced sync), `:440` `dropNPCItems(npcId, koSynced)`, `:449-453` emits `CombatEvents.NPC_KO` and `npc_ko:<id>`, `:456-484` `globalVarOnKO`/`taskOnKO`; `redropPending` `:606-614` re-drops `koDropPending` items after a reload with no KO event. `player-combat.js:437-441` skips `koImmune` before any hostile turn, `:461` emits `npc_attacked:<id>` `{ npcId, wasFriendly: true }`.
- Effect: stale pointers only; the order (drop, then `npc_ko`) still holds.
- Fix for the plan: replace the pointers with the anchors above; add to P10-F2 that a reload's `redropPending` drop emits `item_picked_up` only on pickup and no `npc_ko`, so `reconcileKOs()` stays the reload path.

### RUN-5 [minor] Credits conclude moved and now rolls an offline ending
- Plan: §5.5 lines 1679–1688 cite `music/scenario-music-events.js:159-180`, `:190-201`, `:137-141`; "a refused `concludeMission()` shows its own alert and opens no credits".
- Code now: `concludeMission()` is `music/scenario-music-events.js:384-400` (two `stateSync.sync()` calls, then `concludeWithRetry` in the new `music/conclude-mission.js`, R14). An unanswered conclude still rolls the credits, marked "not recorded yet", and retries in the background (`conclude-mission.js:1-20`). The conclude also writes the carry-over story snapshot (`CarryOver#write_story_snapshot`, `app/models/break_escape/carry_over.rb:81-87`).
- Effect: Finish's 10 s movement fallback is still right for a refusal, but "opens no credits" is wrong when offline; the loss lines must also be right in the offline variant (no "MISSION COMPLETE").
- Fix for the plan: re-anchor to `concludeMission` / `conclude-mission.js` by name; P10-F3 adds an offline conclude (abort `/conclude`) on the loss credits and asserts no "MISSION COMPLETE" there too.

### RUN-6 [minor] Success-screen and sync pointers moved
- Plan: lines 1594, 1689–1690, 1719–1720 cite `ui/success-screen.js:34-35`, `:44-47`, `:60-80`, `:94`, `:192-195`; line 1565 `state-sync.js:472` for `syncConfirmed`.
- Code now: `ui/success-screen.js:37-38` (`IDLE_MS`, `POLL_MS`), `:78` `busy()`, `:98-104` idle loop, `:249` / `:127` movement save and restore; `state-sync.js:899` `syncConfirmed`.
- Fix for the plan: cite by name (`IDLE_MS`, `busy()`, `movementBefore`, `syncConfirmed`) rather than line.

### RUN-7 [minor] A skipped `solvedTask` can still be completed later by any route
- Plan: §3.9 line 418 / §5.5 step 3: a wrong call skips `solvedTask`, which costs the score share.
- Code now: `skipTask` doc "A skipped task can still be completed later" (`systems/objectives-manager.js`, above `async skipTask`); `Game#complete_task!` short-circuits only on `completed` (`app/models/break_escape/game.rb:5735`), so a skipped task completes on a later POST.
- Effect: an ink `#complete_task`, an eventMapping `completeTask` or a console call restores the lost score after a lost case. Honest play never does it, so under the cheat policy it is best-effort, but an authoring slip would silently undo the stake.
- Fix for the plan: a validator rule (DL14 or new): `solvedTask` is completed only by the runtime (no ink tag, mapping, `taskOnKO` or action names it). Optionally list it in a server guard like `server_completed_only_task_ids` (`game.rb`, used at `:5759`) with a trusted runtime route, if RUN-2 (a) is adopted.

### RUN-8 [minor] `give_item` in a deduction action list would arrive empty and be refused
- Plan: §3.9/§5.4 action lists (`onRightGuilty`, `onClose`, escalation, `onBackfire`) take any `applyActions` action.
- Code now: `BreakEscape::DeclaredGrants.strip_all_grant_contents!` strips every `give_item`'s item from the bootstrap wherever it sits (`lib/break_escape/declared_grants.rb:87-96`, called at `game.rb:2649`), and only the paths in `executed?` (`:99-115`: timers, `triggerOnInteract`, `onInteract`, `completionActions`, `conditionalActions`, `onConfirm`) are server-allowlisted grants.
- Fix for the plan: state that deduction lists (and the top-level `triggers` block) may not hold `give_item` (validator error), or add their paths to `DeclaredGrants.executed?` with a Rails test.

### RUN-9 [minor] `social` is a closed schema block; the server's author-note walk treats an undeclared `deduction` as undescribed
- Plan: §4 adds `social.deduction`.
- Code now: `scripts/scenario-schema.json` `properties.social` has `additionalProperties: false` and no `deduction`; the server walks scenarios by this schema (`lib/break_escape/author_notes.rb:17-25`: under a nil node every `_`-prefixed key is a note and is stripped).
- Effect: until the schema declares it, the validator rejects it, and any `_`-prefixed id inside it would be stripped from the bootstrap.
- Fix for the plan: the schema packet declares `social.deduction` with its id maps marked (`x-id-map` or an `additionalProperties` schema), before the runtime packet (detail is the validator reviewer's).

## Confirmed (still true)
- Status table: `npc_ko` / `npc_ko:<id>` after drops, `dropNPCItems(npcId, koSynced)` — `npc-hostile.js:440-453`.
- Status table / §5.5: punching a calm NPC turns it hostile and emits `npc_attacked:<id>` `wasFriendly: true`; hidden and `koImmune` skipped — `player-combat.js:425-461`.
- Status table: hostility and visibility saved over reloads — `state-sync.js:565-571` (`npcVisibility`, `npcHostility` keyed sections); `restoreHostility` during `create()` — `core/game.js:2182`.
- Status table: ending warning API — `window.endingCheck` exposes `confirm`, `hold`, `hasHeld`, `needsAnswer`, `restoreHeld`, `registerRebuilder` (`systems/ending-check.js:449-463`); `completeTask` asks on a concluding task and holds on Keep going (`objectives-manager.js:794-806`), `aim` rebuilder registered at `:49-50`; `"endingCheck": false` read by `Mission#ending_check?` (`mission.rb:130-132`) into `breakEscapeConfig` (`games/show.html.erb:241-242`). New since: the check is off once `missionConcludedAt` is set (`ending-check.js:71-75`), and an optional aim's tasks count as optional (`e78d94997`); neither changes step 0.
- Status table: `skipTask` client and `skip_task!` server; skip re-checks pending conclusions — `game.rb:5878-5915`.
- §5.5 step 3: unmet gate keeps the task completed with a `warning`; the client flushes globals and re-posts once, then shows "Not Yet…" — `game.rb:5735-5752`, `objectives-manager.js:892-910`; a refusal puts the task back to `active` — `:861`, `:920`.
- §5.5: `mission_concluded` emitted by the conclusion path — `objectives-manager.js:1443`.
- §5.5: `_delayedMappings` / `_scheduleDelayedMapping` — `npc-manager.js:269`, `:947`; `BondVisualiser.isOpen()` — `music/bond-visualiser.js:2297`; `inventoryBlockedByForcedMinigame` has no deduction hook yet — `systems/forced-minigame-guard.js:14`.
- §4.5: no server size cap on a single global — `Game#merge_global_variables!` `game.rb:958-993` (see RUN-1 for why the rule still applies); a `null` deletes a global.
- §4.5 / persistence: the bootstrap returns every stored global except server-owned ones (`client_visible_globals`, `game.rb:247-250`; `games_controller.rb:362-363`), so client-written deduction globals restore on load.
- Carry-over: the conclusion's story snapshot copies all non-imported globals once, server-side (`carry_over.rb:81-87`); deduction globals ride into it, bounded, no sync cost.
- §11.3: `forced-minigame-guard.test.mjs` and `person-chat-pending-reply.test.mjs` exist in `test/js/`; `bin/test-js` exists. `social-scenario-triggers`, `social-deduction-runtime(-events)`, `social-apply-actions-deduction` and `social-influence-chat-binding` test files do not exist yet (all new per the plan).

## Not reached
- §11.3 body beyond its first bullets (lines 4590–4787): each assertion against today's helpers, `window.__test` methods, and the harness copy lists (`docs/test-bridge.md`, the copy-list memory note) for the new static imports `social-deduction.js`, `deduction-strings.js`, `global-writer.js`.
- §5.5 favour removal via `remove_item` `now: true` against today's inventory remove route and `consumables.js` (only the 6-line drift was seen).
- §5.7 hidden-foe reveal and `npc-manager.js` visibility API (1,524 lines changed since 074362dee).
- Access-model work's touch on saved state (`ACCESS_STATE_DEFAULTS` in `game.rb`) beyond `earnedFacts`.
- `tools/check_mapping_index_drift.rb` (the plan's slice adds no eventMappings in my ranges).
