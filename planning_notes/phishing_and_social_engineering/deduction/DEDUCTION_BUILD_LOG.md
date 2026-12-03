# Deduction board build log (Phase 10)

Plan: `DEDUCTION_IMPLEMENTATION_PLAN.md`. Brief: `docs/agents/DEDUCTION_BUILD_BRIEF.md`. Resume note: `RESUME.md`.

## Setup (2026-12-02, orchestrator on the deploy machine)

- **Plan state at start:** main `7c3512d20`. The plan went through confirmation rounds C1 to C5 on 2026-12-02
  (`reviews_2026-12/`; C5: 0 blockers, 0 majors, 6 minors, all fixed in `cc9f4c29d`). The user's sign-off
  answers are in `SIGNOFF_ANSWERS_2026-12-02.md`; the six §13.8 points were confirmed by the user on 2026-12-02.
- **Branch and worktree:** `build/deduction` at `/data/be-deduction`, cut from main `7c3512d20`, kept from
  cleanup with `tmp/in-use`. On `/data`, not `.claude/worktrees/`, because the root disk is 94 % full. The
  planning docs are already on main, so they are on the branch from the start.
  `node_modules` is a symlink to the main checkout's (ignored via the common `info/exclude`).
- **Port:** 3043 (keyless server for this worktree).
- **Node:** default `node` is v10; packets use Node 22 at `/home/deploy/.local/node-v22.11.0-linux-x64/bin`.
- **Disk:** `/` 5.2 GB free, `/data` 2.1 GB free after the worktree. `tools/wt-clean.sh` dry run would free
  2.2 GB by removing `/data/be-ops-tourfix` (another session's ops worktree); not removed without the user.
- **Models:** per AGENTS.md (the user, 2026-12-02: back to opus55 for design builds and first reviews; Sonnet
  for specified builds; Haiku for scripted runs).
- **Integrator:** BE0 on the user's other machine (the plan's AC0), reachable once Remote Control connects
  both machines (the user, 2026-12-02). Not yet reachable at setup; the question on open work in the §10.3
  shared files is pending with BE0.

## Wave 0

Ports for wave 0: B0 keyless 3043 and train check 3045; spikes F1/F2 3044, F3 3046, F4 3047.

### P10-F1 hidden foe reveal (Sonnet, 2026-12-02): PASS

Spike scenario `scenarios/test_social_deduction_spike/` (untracked; validator 0 errors, 6 warnings: the
intended keyless vault and stock sprites without talk frames). Games 336-339, 352, 353, 356-358 (swap tool,
host `test_ko_countdown`). Findings with file:line: scratch `ded-F1/F1_findings.md`.

- Reveal with the room loaded, reveal before load then walk in, reload before and after load, chase, KO:
  all pass. The engine's reveal needs **no deferral** (npc-manager.js:379-381, :2649; npc-behavior.js:520-523,
  :694-700), as §5.7 assumes.
- KO drops land in the room where the body lies and persist over a reload. `debugKO` was used, not punches.
- **For P10-E:** `setNPCVisible` does not call `requestSoon`; an unloaded-room reveal is saved only by the
  30 s sync or `pagehide` (state-sync.js:511, :515, :566). The `reveal_hostiles` case should request a
  save.
- Foes chase only within 160 px (default aggroDistance).
- Slip: F1 drove `moveTo`/`walk` in game 340 (player position only). Game 340 was P10-B0's own train-check
  m01 game, so B0's smoke result is re-checked rather than trusted. Later briefs restrict agents to their
  own game ids.

### P10-F4 door unlock from a phone NPC (Sonnet, 2026-12-02): PASS

Games 371 (mapping path) and 372 (ink path); 359 and 360 spent on probes. Findings: scratch `ded-F4/F4_findings.md`.

- Mapping path: `writeGlobal` of the mapped global fires the `unlockDoor` mapping (npc-manager.js:1900-1906),
  POST `/unlock` (method npc) 200; the room stays open over a reload with **no `game_loaded` twin**, because the
  server records it in `unlockedRooms`.
- Ink path: `#unlock_door:vault` (chat-helpers.js:99-105) sends the same POST, 200; stays open over a reload.
- Server: `game.rb:5255` accepts `npc_mapping_unlocks_door?` (game.rb:5692-5700: only that some mapping names
  the room; no encounter or `unlockable` check) or `validate_npc_unlock` (encounter :5714, `unlockable`
  :5720-5721).
- **For the plan:** a raw `gameState.globalVariables` assignment fires no event; "set a global from the console"
  means `writeGlobal`. Phone chats in playtests open through `MinigameFramework.startMinigame`
  (interactions.js:2024) unless a phone item lists the NPC.

### P10-F2 KO, gifts, removal (Sonnet, 2026-12-02): PASS, with two plan corrections

Games 361-365 (365 and 364 used a scratch copy with two start items; the spike itself is untouched).
Findings: scratch `ded-F2/F2_findings.md`.

- Real-punch KO of a calm NPC (game 361): `npc_hostile_state_changed`, then `npc_attacked:<id>` with
  `wasFriendly: true` once, then the KO POST, `npc_ko`, `npc_ko:<id>`, then the drops' server adds (which wait
  for the KO answer). `dropNPCItems` emits no event (npc-hostile.js:440, :970).
- Reload after KO: no `npc_ko`, no `item_picked_up`; `isNPCKO` true at `game_loaded`; a failed drop add is
  retried, then `redropPending` re-adds 75 ms after `game_loaded` (npc-hostile.js:563). A KO'd NPC in an
  unloaded room reads KO'd at `game_loaded` (`restoreHostility`, core/game.js:2184, before :2662).
- `#give_item`: `item_picked_up:<type>` with `itemId` fires after its POST; notes go to the notepad. Container
  take emits `item_picked_up:notes` with the item id (container-minigame.js:2578).
- `remove_item` with a person chat open: removed at once, the chat stays open.
- Phone chat runs tags per line; slow tags chain after fast ones (§5.3, §7.5 hold).
- **Plan corrections (to fold before the packets that use them):**
  1. §5.2's restore model: start items are seeded into `player_state` and sent as `playerInventory`
     (game.rb about :8261, games_controller.rb:510-514). On a first load they arrive through the restore path:
     `item_picked_up` about 7 ms **before** `game_loaded`, `roomId` null, no POST. Only a notepad pickup fires
     after `game_loaded`. A restored non-notes item re-emits `item_picked_up` (id kept, room null) before
     `game_loaded`; a restored notes item emits nothing.
  2. `reconcileKOs()` exists in no JS file. The reload KO path is `restoreHostility` plus `redropPending`.

### P10-F3 end-of-case ordering (opus55, 2026-12-02): checks pass, four plan corrections, one owner question

Games 369, 370, 373 (ca01); 366, 375-381 (spike; 379 a scratch copy with `creditsTheme` cyber). Spike edits
(untracked): optional aim `spike_extras`, `disableClose`, credits lines as `{text, style}`. Findings:
scratch `ded-F3/F3_findings.md`.

- Pass: a refused gate (server `success: true` with a warning, "Not Yet…", task stays completed); a success
  overlay waits for an open chat; "MISSION COMPLETE" absent everywhere under both credits themes; two music
  entries on one trigger, only the matching one fires; the ending warning (X and "Keep going" resolve false;
  a held ending persists and is restored on `game_loaded`).
- **Corrections for the plan:**
  1. §5.5 Finish: a sync never rechecks a pending conclusion (game.rb:5860, :5970, :6023, :7530). After a
     refused gate, Finish must call `recheck_pending_mission_conclusions!` even when every token is recorded.
  2. §5.5 order: `mission_concluded` and the conclusion screen fire **before** `objective_task_completed:<id>`
     (objectives-manager.js:889 before :944); `bond_visualiser` opens at once over anything, only `success`
     waits for idle (:1455). The client ignores a skip's warning (objectives-manager.js:1063-1065): read the
     gate only from `settled`.
  3. §5.4: loss credits **are** replayed on reload, rebuilt from saved globals with "MISSION FAILED"
     (objectives-manager.js:1461-1467); AP-2 looks done; main.js references are now :229-239.
  4. §5.5: a `/conclude` from a credits entry concludes with no conclusion task and no live
     `mission_concluded`; a concluded game reloads with the visualiser open, so an idle rule for the debrief
     would wait forever on a closed-but-unfinished case in a concluded game.
- **Owner question:** with the conclude request offline, the credits still roll and the retry records the
  result, but the credits list starts "MISSION COMPLETE: NOT YET RECORDED", on a loss too
  (conclude-mission.js:23, :111). Either an owner change to that file or a DL9(h) exemption.

### P10-B0 baseline (Haiku part a, Sonnet part b, 2026-12-02)

Base `61ad3524d` (main `7c3512d20` plus the setup docs); port edit `f9c082aaf` (`run-suite.sh:18` reads
`PLAYTEST_PORT`); train and SE runs at `f9c082aaf`. Table: scratch `ded-B0/B0_baseline.md`; T0 files in
`ded-B0/t0/`.

- **Train check: RED at the base**, so it is not yet a usable landing gate:
  - JS 1176/1179. Three files fail on their own, pre-existing on main: `capture-log` (test 2, secret masked
    until `/capture_secrets` answers), `lab-ux-ui` (test 27, pickup toast count 2 vs 1),
    `lockpick-mode-switch-roundtrip` (test 23, `PinManagement` used before initialisation).
  - opened-scan exit 134: a Ruby 2.7.0 GC crash (`[BUG] try to mark T_NONE object`, scenario_schema.rb:147);
    passes alone (9 runs, 0 failures): environment.
  - "HEAD moved" and "git status not clean": this session's log commits and the untracked spike, expected.
  - Rails 6678 runs, 0 failures; rubocop, smoke (incl. game 340), corpus, ink routes clean.
- **T0:** 231 scenarios; validator (both modes) and dialoguelint exit 0; 20 known ERROR lines in 5 scenarios,
  1482 warnings, 2236 dialoguelint lines. (The train's corpus step counts 21 known errors; not yet explained.)
- **T1:** 0 hits; `remove_item` only in its `item` form (7 uses).
- **SE bridge subset** (Node 22; re-run one at a time, same counts): 1a 34/38, 3 24/32, 6 23/36,
  board-indicators 3/13, p7-episode 37/37. All four failures are **stale bridge expectations**, not engine
  regressions: the SE Close is now a "×" with its label in `aria-label` (e509a4091, social-overlay.js:55-58),
  slice-triage globals are undefined rather than false, and the scope board has 5 items and 4 sorts.
- **Board opens:** every case-file board in the row opens and closes cleanly (boards outside the start room
  need an `enter` first). **Loads:** m09 and m10 load with no errors (diff and status hashes empty).
  **showEndScreen** via `test_simple_success`: one "MISSION COMPLETE" overlay, "Return to Missions".

Spike scenario moved to `tmp/delete/test_social_deduction_spike-2026-12-02` (git-ignored) after F1-F4.

## Wave 0 fold reviews

- R1 (opus55, `reviews/W0_fold_R1.md`): 1 blocker, 3 major, 6 minor, all fixed in `1e56742c6`. The blocker
  filed **AP-3** (P10-OT changes the offline credits title for every mission): held until the user approves.
- R2 (opus55, `reviews/W0_fold_R2.md`): 0 blockers, 1 major (Finish in a concluded mission must retry), 8
  minor; fixes in progress (Sonnet), including E and G code follow-ups.

## Wave 1

| Packet | Model | Commits | Proof (re-run by the orchestrator) |
|---|---|---|---|
| P10-CB timeline fact form | Sonnet | 6dd69e721 | own test PASS; 5 command-board tests pass |
| P10-D triggers | Sonnet | 61b5bd215, 4a490e29e | own test PASS (27 tests) |
| P10-G ink tags | Sonnet | 3070da295, 7d432bbbe | own test PASS (17); 16 chat-helpers tests pass |
| P10-E actions | opus55 | 7a3875c8d, d077db208 | own test PASS (17); 34 apply-actions tests pass |
| P10-A evaluator | opus55 | 651280409 | own test PASS (84); 62 conformance cases; full state walks of A, B, C (and D with `DEDUCTION_FULL=1`) agree with the sim oracle |
| P10-H1 board model | Sonnet | d75adfa98, 51500f634, 00400c3c1 | own test PASS (33); evaluator test still PASS |

Notes for later packets:
- **P10-U1:** `core/game.js` calls `installScenarioTriggers({ scenario: gameScenario, dispatcher:
  window.eventDispatcher, applyActions: window.applyActions })` beside `watchReadinessGlobals`, before the
  `game_loaded` emit. In `lose_ally`, "registered" means `npcManager.getNPC(npc)` is set.
- **P10-B (Ruby port):** `conformance.json` also carries per-suspect `matchedClause`, `brokenClause` and
  `heldDeciders`; the port checks these too. The JS module exports `buildContext(held, deduction,
  intelFacts)`; `evalRule(rule, sid, ctx, { counting: false })` is the reduced evaluation behind `decidedBy`.
- `applyActions` now takes an options object (`source, gameId, objectId, objectData, npcId`) and passes it
  to the route form unread; `null` options no longer throw.
- P10-A ran `git checkout --` once on its own just-committed test file (restoring it); no other file touched.

### Wave 1 review loop and exit gate (2026-12-02)

- R1 (opus55, `reviews/W1_R1.md`): 0 blockers, 1 major, 8 minor. The orchestrator dropped the "(after the
  call)" tag (H1-1: no source could tell a post-close fade). Fixes 9b3d66caf, c3b2f21f9, dc6f44254.
- R2 (opus55, `reviews/W1_R2.md`): 0 blockers, 1 major (making `fact` optional on `grant_fact` removed the
  missing-fact check for every scenario), 2 minor. Fixes 9ef2ce0ac, 0d8cab405. Orchestrator check: validator
  output for m01 and ca01 identical to the B0 baseline.
- R3 (opus55, `reviews/W1_R3.md`): 0 blockers, 0 majors, 1 minor (fixed decf9970b). Review loop closed.
- Unit tests: 255/256 related JS files pass; `lab-ux-ui` test 27 is the pre-existing failure.
- Live proof (Haiku, port 3043): m01 (game 401), ca01 (402), test_social_slice (403) load, talk, reload
  with room and inventory held; `window.scenarioTriggers` and `window.deductionRuntime` undefined in all
  three. A single console 404 at bootstrap did not reproduce in a clean probe (game 406: no response >= 400;
  server log 2142 requests, all 200), so it is harness noise. Spare games 404 and 405 were made by mistake.
- Delta-sync size check: not applicable yet (wave 1 writes no state through the runtime).
- **Train check: not GREEN.** Main itself is red on this machine (B0: three JS files and an environment
  crash). The wave 1 landing waits for BE0's view on those.

## Wave 2

| Packet | Model | Commits | Proof (re-run by the orchestrator) |
|---|---|---|---|
| P10-I1 influence externals | Sonnet | ccf910319 | own test PASS (5 cases); 71 existing chat tests pass |
| P10-H2 board views | opus55 | b4cec239b, 0d3978fe1, 6289bbda8, e030456d4 (+ fae2b7ca8 `reachFailed` string, orchestrator) | 20/20 intel-board test files pass (21 new subtests) |
| P10-B Ruby port | opus55 | ac8b51df1, 5789ccad7, e2cc6b333 | Rails 90 runs, 0 failures; rubocop clean; JS-Ruby agreement on all 62 conformance cases (every key) and 77 condition cases; orchestrator re-ran the two cross-language tests: PASS |
| P10-C1 schema and triggers lints | Sonnet | 678e81770, 1853ca55c | new triggers lint test 13/13; schema 11/11; mission-result 11/11; Rails schema test 10 runs 0 failures; **corpus diff vs B0: 0 differences over 230 scenarios, plain and strict** |
| P10-S1 public view and cells | opus55 | 83085494b (T5 goldens at base 1853ca55c), c1cd4ca53 (route stub), e4c7ee48e, c8825aea2, e5ca5efd0, a831ba2ba, c5f1682c6 | new Rails tests 33 runs 0 failures; 584 related runs 0 failures; rubocop clean; **invariant 6 goldens byte-identical** for test_simple_success, m01, sis01 (bootstrap, player_state, 17 room and 21 container answers). Missing request tests go to S1b (Sonnet, running) |
| P10-S1b request tests | Sonnet | 70005a530, da78dccea, 364c33695 | 25 room-request tests (each withholding path: unearned, earned, no case) and 10 T10 parity tests; S1's five deduction test files 68 runs 0 failures; no code bug found |
| P10-S2 verdicts, close, retry, favour | opus55 | 95a214537, c125db4ab, cae36f769, f5e469652, 635066ac3 | routes 21 runs, case 3 runs, 0 failures; with S1's tests 54 runs 0 failures; related existing 283 runs 0 failures; T5 goldens 7/7; rubocop clean |
| P10-S2b server tests | Sonnet | bfda378ae, 9b0db2cd3, bfd218be0 | full-body goldens for the four no-case earn answers (recorded at 4d230b298 in a temporary sparse worktree, now removed); lock test (4 routes against `sync_state`); onEarn via feed post; request-level door gate on `deduction_wrong_calls`; 35 runs 0 failures |
| P10-U1a runtime core | opus55 | e3ec8fe51, 2596236d2, 159307042 (+ 07892fefc `verdictNoted`, orchestrator) | runtime test 28/28; 132/133 related files (the failure is B0's pre-existing `capture-log`) |
| P10-S3 Finish and the action split | opus55 | 8004d720d, 8f7a9be73, 5c9adb95b | Finish tests 9 runs 0 failures; all deduction Rails tests 108 runs 753 assertions 0 failures (S1 and S2 goldens included); rubocop clean |
| P10-C2a lints (part a) | opus55 | 4d230b298, 03c1b6a10, e9da2c144 | 12 of 21 rules (DL1-4, 11, 13, 17, 20, 21, 23, 24, 27, 33); own test 15/15; 123/124 validator files (the failure: 11 stale `NO_READER` keys now read by S2's `deduction_case.rb`); **corpus diff 0 over 230 scenarios**; rubocop clean |
| P10-U1b runtime Finish and retry | opus55 | 6a6960b36, 9571aa660, 93f11e891, d26e337ac, 142a351f1 (+ tests) | runtime test 41/41 (three runs); hunks test 10/10; 117/119 related files (the two B0 failures; `lab-ux-ui` #27 also fails on the base `inventory.js`) |
| P10-U2 runtime events | opus55 | 725bc315b, 75cca2045, 2bd6a4bde | events 23/23; runtime 41/41; hunks 10/10; 17/17 related files (orchestrator re-ran the three runtime files: PASS) |
| P10-C2a lints (part b) | opus55 | 3f2acf671, 78f267cf1, 5c6bb6e3c | all 21 rules built; own test 24/24; 141/141 validator, dungeon-graph and related files; **corpus diff 0 over 230**; rubocop clean |
| P10-C2b ink and set lints | opus55 | running | |

- **The `#report` question (for §3.3/§7.2, the press-a-wary-witness pattern), read by the orchestrator in
  `social-influence.js:714-737`:** the first forced report latches `reports`, writes the forced band, runs the
  `reports` threshold's effects (so a band flag is written only if the scenario declares it as an effect
  there) and emits `npc_reported` once. A repeat report returns at :723 with `alreadyLatched` and emits
  nothing. So the tamper trigger keys on `npc_reported`; it fires once per witness. To fold into the plan's
  §3.3/§7.2 note (it currently says P10-I1 checks which).

For the wave 2 review:
- H2: mark and profile radios carry `aria-pressed` as well as `aria-checked` (the plan asks for both;
  `aria-pressed` is not valid on a radio). The final-call confirm is hand-built with the shared
  `.game-confirm-*` classes rather than `gameConfirm()`. `view:'debrief'` before disclosure falls back.
- H2 contract for U1/U2: `submitFinal()` returns `{ ok:false, reason:'network'|'offline'|'request' }` or
  throws on failure; `ded_mark:<s>` is `{ mark, profile, because }`; undecided is `setMark(s,'undecided',{})`.
- B read beyond the plan: `#give_npc_inventory_items` counts as handing an item over; a bare `#give_item`
  counts as giving the first held item (§8) although `chat-helpers.js` refuses a parameterless tag; a
  `global_variable_changed:<g>` writer is found in any `stateWrites` map. B returns nil where the JS throws on
  an invalid rule. C2a owns `scripts/validate_social/deduction.rb` and requires the three `lib/` files.
- C1: 15 deduction keys sit in `NO_READER` (`test/js/validator-schema-known-keys.test.mjs`) until C2a's
  readers land; that test fails on a stale entry. `debrief` stays a closed block (not an id map, per §4.1 and
  DL19). The shredder `stateWrites.onComplete` "number is an error" case is not implemented (a key-name check
  only). Suspect-count and `guiltyCount` limits are left to C2a's lints. (The spike scenario it found missing
  was moved by the orchestrator after wave 0.)
- S1b: a faded cell's feed post still carries `post.fact` (the cell id). Kept: cell ids are neutral
  (`<f>_<suspect>_<slot>`) and the skeleton already ships them. T10's scans run over test-built cases until
  fixtures A to D land; `DeductionParity` must then point at their bootstraps and served ink (P10-T).
- **S2b engine-wide edge (for review):** `credit_via_pass_on_sync!` (game.rb:528) now treats a server-owned
  `playerMayPassIf` global of nil, false, 0 or '' as no pass, matching the client's truthiness (Ruby took 0
  as true). The orchestrator checked every existing `playerMayPassIf` in `scenarios/`: all five read boolean
  flags (`ca12_wearing_hivis`, `courier_ready`, `test_vest` x2, `visitor_pass`), so their behaviour is unchanged.
- **P10-W note:** U1a already added both installs to `core/game.js` (right after `watchReadinessGlobals`, before
  `game_loaded`), passing `(...a) => window.applyActions?.(...a)`; §10.3 gives that file to P10-W, which must
  not add them again.
- S2 choices for review: `retry` also clears the `none` verdicts the close filled in; verdict refusals answer
  200 with `recorded: false`, favour and retry refusals 422.
- **S3 found and fixed a stale-record bug** (`deduction_case.rb`, "the record afresh"): `complete_task!` and
  `skip_task!` call `save!`, which replaces `player_state`'s hashes, so a case-record reference taken earlier
  lost its writes (Finish's `finished`; S2's `wrongCount` after a verdict-timed `complete_task`, which would
  have stopped escalation). Test added.
- **S3 corrected S2's `finishEnds` music walk**: an ending is a `music.events[]` entry whose trigger is
  `global_variable_changed:<key>` with non-empty `credits` or a `closingCard` (`hasEnding` in
  `scenario-music-events.js`), not any node mentioning the global. A skipped solved task in the conclusion
  aim also counts.
- C2a: the `layout/` fixture uses a new clue `second_device` (count 1) instead of a third `personal_device`
  on one suspect, which DL3 forbids. DL13 also errors on a case global declared with the wrong value type.
- U1b answers: a `null` write reaches the server as a delete (state-sync.js:676-679, :500-504; game.rb:1002-1003).
  A 403 on the deduction routes (Pundit `:show?`, games_controller.rb:2779) keeps the entry for the next sync
  or `game_loaded`, as state-sync does (:906); no loop.
- **Orchestrator decision (`finishEnds` after a reload):** the bootstrap does not send it, because it depends on
  the outcome (a lost case skips the solved task) and would disclose it early. The runtime asks the ending
  warning as if Finish ends the mission: at most one warning too many, never one too few. For review: send it
  in the reveal once disclosed.
- U2 for the plan fold: a favour's item removal waits for any open minigame **except** a person or phone
  chat (§11.3 and F2 say removing with a chat open works; the row said wait for any). Review: a held nudge is
  dropped if the suspect is judged or the case closes first; a tamper on a non-cell fact toasts only with
  `text`/`tamperText`.
- C2a-b: the two `gate_splits?` mirrors take names from `ValidateSocial::Deduction.server_owned_names(json)`
  (empty without a case); `check_gated_door_credit` adds the case's tasks to the server-completed set with a
  warning for a client `completeTask` on one. DL32 is an error only in `test_social_deduction*` folders (a
  warning elsewhere, so the unnamed showcase scenarios get warnings). DL32(f) also matches family names.

### Wave 2 review loops (2026-12-02)

- **Server** (opus55): R1 `reviews/W2_server_R1.md` 0/0/8 (no leaks before disclosure; gating holds; engine-wide
  edges accepted), fixes 4f09eb2b5, 25051d12a, 1afe6a79c; R2 `W2_server_R2.md` 0/0/3 + 2 nits, loop closed;
  minors fixed c257af45f, 72af155f0 (N2, DL30 and start items, passed to C2b). Orchestrator decision m4: a wrong
  call at close in an `anytime` case does not count toward escalation (as the plan says). Deduction Rails tests
  207 runs, 0 failures.
- **Client** (opus55): R1 `W2_client_R1.md` 1 blocker (Finish re-sent every 250 ms after a credits ending) + 13
  minor, fixes f36156f41, 82d95caac, 7cbc6853c; R2 `W2_client_R2.md` 0/1/4 (a double tamper from the R1 fix),
  fixes 6899621aa, 00f81702d; R3 `W2_client_R3.md` 0/0/4, loop closed; minors fixed 8663a4255, 2ff6b1ab5. Every new
  test was checked to fail without its fix. `aria-pressed` dropped from the board's radios.
- W2C-2: binding `se_influence` in ordinary chats changes nothing for existing SE scenarios without a case (only
  `*_mail.ink` files use it, and mail and pretext bind it themselves).
- Still open from the reviews: W2C-8 (P10-W's starter must pass `view` through).

### 2026-12-02 afternoon: C2b part b, BE0 contact
- C2b part b landed on the branch: P10-B bare `#give_item` gives nothing (d8d07e130), DL30 via `route_room` (12cb60346), DL8 and derived opening sets (7d72cddbc), DL32(e)/(f) skip opening facts (72569f63b), NO_READER fix (27e458bb4). Lint tests pass; corpus 230 scenarios, 0 diffs.
- C2b part c (DL6, DL9, small fixtures) launched on opus55 from `handovers/P10-C2b-b.md`.
- BE0 (integrator, owner's PC) made contact via remote control. Agreed flow: no pushes to origin/main; the branch is pushed as `origin/vm/deduction-engine` (same commits as `build/deduction`); slices go to BE0 with hash + proof; merge origin/main after each landing. Status, the main-RED questions and the user decisions (AP-3, be-ops-tourfix, §13.8 open items) sent to BE0.
- Plan owner: §8 *room of a route* line on a bare `#give_item` is stale; DL30's staged DL8 co-fire is not reproduced (badge log never opening).

### 2026-12-02 evening: parallel push (user: ~15 agents at once for 24 h, batch decisions via BE0)
- Merged origin/main into the branch (0d14efe75): 5 keep-both conflicts (ca20 `open_wifi_panel`/`lock_screen` beside the deduction actions in apply-actions.js and action_key_table.json; schema enum union; tests side by side; run-suite.sh port line kept ours).
- Removed /data/be-ops-tourfix with `tools/wt-clean.sh --apply` (user's standing yes; BE0 concurred). /data 95% -> 88%.
- Decisions sent to BE0's owner page; build to recommendations, each easy to flip: AP-3 stays HELD (engine-wide, needs the owner's own yes); Q11 stands (EH door logs on ops-log; **P10b-E8 skipped -> backlog**); headshots kept; "Go back" kept; EH outside the campaign for creditsTheme, missions set a neutral ticker.
- Deviation from §10.1 order (user asked to parallelise): the four fixture data halves (K-B, K-A, K-C, K-D) run at once. Shared `conformance.json`/`atoms.js`/`good`,`final_call`,`layout` edits are deferred to the orchestrator, applied one fixture at a time from each handover's "For the shared files". Phase 10b packets run now beside the core (static proof only); their live re-runs are batched later on Haiku.
- Running: C2b part c (opus55); P10-W (opus55, port 3043); P10-X1 (Sonnet); lint review R1 (opus55, `reviews/lints_R1.md`); K-B/K-A/K-C/K-D data (opus55); P10b-E3, E4, E5, E6, E7, E10, E11, E12 (Sonnet); EH lodge mission design draft (opus55, `missions/EH_LODGE_PLAN.md`).
- **P10-W** cd4fe4aee: starter pass-throughs (mode, view, returnTo, allowSubmit from a placed object only) + `social-deduction-starter.test.mjs` (5/5); core/game.js unchanged (U1a's installs already right; T9 at `social-deduction-runtime.test.mjs:195`). Live boot :3043: m01 and a board-indicators game have no runtime; the good/ fixture swapped in installs it (its ink 404s: fixture paths are not served, expected).
  - **Decision:** no CSS `<link>` in `show.html.erb` (plan row stale). The board links `intel-board-deduction.css` at run time (`intel-board-minigame.js:772-776`), and T6 (`social-deduction-board.test.mjs:541`) pins that the layout does not, keeping non-case pages untouched. Minor for the wave 3 review: the run-time href has no `be_asset_path` cache-busting.
- P10-X1 c9971fa27 (docs; check running). Design 12 S6 wording fix 39e684429.
- Phase 10b all committed: E3 46ab12c0c, E4 a6b776757, E5 c1e29b62a, E6 aacca178a + 89aa5bc59 (orchestrator caught an order change: the write moved after the completion actions so sis02/m04 listeners keep their order), E7 78c76e8d4, E10, E11, E12. Review 10b_R1 and live re-run scripts running.
- **Decision (X2_R1 N1):** `social.deduction.verdicts.when` becomes required (schema + DL1 error), like `nudge` (S14). Reason: an omitted `when` plays as `anytime` in the runtime (`deduction-runtime.js:130`) but the server runs verdict effects only on the literal `anytime` (`deduction_case.rb:344`), so browser and server would diverge with no lint. Owner: the lint fixer after `lints_R1` (C2b part c is editing deduction.rb now). Pending item.
- Three JS tests failing here are flaky on main (TDZ import order, a timer race with a possible double `/capture_secrets` request, a toast leaking between tests): diagnosed and sent to BE0 for their owners; not deduction.
- X1 docs loop closed (R1 2M/5m fixed, R2 clean + N1 fixed fd115e4ff). X2 part 1: R1 4M/9m fixed (aded87141); R2 1M/3m being fixed.
- **C2b part c** done: DL6 71d247116, DL9 6994b0a13, strict/ 5fc0c8368, trust/ 56fb2e7f2 (validator-social-deduction 49/0). Left: after_wrong/, opening/, favour/ fixtures (their cases run as inline B mutations meanwhile) -> after the lint fixer.
- **Lints review R1** (687687ebf): 1B/7M/7m; plus orchestrator queue `reviews/lints_extra.md` X1-X8 from fixture builds. Fixer (opus55) running.
- **Fixture data** all four done: B 3573141b4, A b70770720 (+ca7207c24), C 761bf6705, D 7754aac94. Decisions: keep C's `revoke_card` at the verdict (a cloned own keycard would cancel a wrong call's cost); D's "Saltmarsh Halt" and A's Dr Ifeoma Okafor accepted (no borrowed names). Ink halves B, C, D, A running. Shared fixture edits queued in `SHARED_FILE_QUEUE.md`.
- **10b R1** (437ac5467): 0B/1M/21m, no shipped behaviour change; Sonnet fixer running; round 2 on Opus (round 1 had a major).
- New corpus baseline at main 87cd80988 being built (old t0 predates the merge). Q0 (Haiku, port 3044) running.
- **Mission rows** (BE0 agreed 2026-12-02, VM dev DB only; dry run listed only these four, then --apply via `tools/playtest/ensure-mission-rows.rb`): test_social_deduction_a id 180, _b 181, _c 182, _d 183. No seed, no prune. Name them in the slice message so BE0 creates them on its PC and adds them to the deploy reseed list.
- EH lodge mission plan draft 4c8b5e7dd (`missions/EH_LODGE_PLAN.md`; 14 open decisions D1-D14, gaps G1-G7) -> review R1 running. Fixture B ink done (d75400092..58e2a6942): review KB_R1 and T0-B write running. 10b R2 (Opus) running.
- **10b review loop closed** after R2 (Opus): R1 0B/1M/21m -> 73b52d390 (+29a3dd952 `method: 'action'`); R2 0B/0M/4m (test gaps N1-N4, being added). E5's new method values change no shipped listener (none reads `method`). Deferred to P10-X2 README list: E11 object-valued `submittedVar` cannot live in an ink var.
- Fixture C ink f3428fc8f/34b5b9d46 (accepted `c_bedroom_opened`: no double charge for an open door). KC_R1 review and T0-C write (port 3043) running.

### Review loops (fixtures, mission plan), 2026-12-02 night
| Loop | R1 B/M/m | Fix | R2 |
|---|---|---|---|
| Fixture B | 1/1/10 (B = R2-4 false positive, fixed elsewhere) | Sonnet: all but F2 (withdrawn) and F12 (deferred, X9); orchestrator caught a softlock in the fix (cabinet code once-only) -> free `ask_code` topic | Opus running |
| Fixture C | 0/4/6 | Sonnet: all 10 fixed; `t_c_badge` re-keyed on cardId+targetId (E4) | Opus running (checking charged vs free `press` per suspect for parity) |
| Fixture D | 0/1/8 | Sonnet running (knockout warning in the brief; plan-text slips fixed as deviations) | - |
| Fixture A | 0/3/12 | Opus running (handle on `author`, post-close guard, anomaly off the garden door, horror texture) | - |
| EH lodge plan | 1/15/12 | Opus revision running (no early collapse, event-driven tamper, no combat among suspects, lock parity, scope cut) | - |
- Q0 (Haiku): 14/21 same as B0; 4 blocked by `new-game.rb` "AVATAR FAIL vivian_ashby" (m01, m04, m09, m10); reopencheck 492 problems, no baseline. Sonnet diagnosing.
- **For the slice message to BE0:** dialoguelint X9 fix (3f3ce9202) changes three classifications corpus-wide: fixture B Haddad and fixture D steward phone->person, and **ca03_helpdesk_reset `leila_servicedesk` person->phone (24 lines now linted, 0 findings)**; rule totals identical. Lint fixer touched shared `scenario-schema.json` action/item definitions and `validate_scenario.rb:3364` (at/cost only under social/deduction) — lints R2 is checking invariant 6.
- Fixture C: R2 found a plan-made mechanics tell (only innocents had influence blocks) -> fixed; R3 running. Fixture D: R2 2M (tone + mechanics split by guilt) -> Opus fixer may move §9.4 routes (orchestrator decision: parity beats the plan's exact routes; deviations recorded). New rule pushed to A, D and the lodge plan: identical mechanics per suspect.
- **Invariant 6 corpus proof:** new baseline from main 87cd80988 (git archive, scratch `ded-t1/out_base/`); `scenarios=232 diffs=0` at about 4acbfbca7 (full validator text, normalised paths/timestamps). Repeat with `scratchpad/ded-t1/corpus_diff.sh head` (~25 min) before each slice.
- **Waiting on the user:** the Haiku fix moving fixture C's board `mode` into `minigameData` is in the working tree (validator 0 errors) but its `git commit` was denied by the auto-mode classifier. Not retried through another agent (no permission laundering); surfaced to the user. Uncommitted: `scenarios/test_social_deduction_c/scenario.json.erb`.
- **Engine bug found by T0-A:** `deduction_skeleton` read `slot` from the fact (always null) -> no board cells for any case; Opus fix running. Fixture A/C board `mode` at top level (recon mode); lint X10 queued.
- **Q0 complete:** 14 same as B0 + the 4 blocked rows now PASS (m01, m04, m09, m10 loads and R3 checks, with reloads) under `BE_SPRITE=female_hacker_hood_v2`. Cause of the block: fixture A's Lookout wears the starter `male_hacker_hood_v2`, so once rows 180-183 were published both starter hoods were NPC-worn and `avatar_swap.rb neutral_pick` fell to `vivian_ashby` (not in the catalogue). Fix in fixture A (non-starter sprite); tool hardening suggestion sent to BE0. Reopencheck: 492 problems on main and branch alike (pre-existing). **Q0: no regression.**
- **Lints loop closed** after R2 (eba7c43ec): R1 1B/7M/7m + X1-X9 all fixed (F15 timer-route test deferred: no small fixture with a timer); R2 0B/0M/3m. Invariant 6: 233 shipped scenarios byte-identical before/after the lint fixes. Follow-ups N1-N3 + X10 (board-mode lint) running on Sonnet.
- Fixture D R2 fixes 6a8cfb2fa (routes moved for mechanics parity; deviations in handover); R3 running.
- **BE0:** T507 (b60f4ded1) on origin/main makes the three flaky JS tests deterministic (double /capture_secrets is not a bug). T508 (d8892ec96, avatar_swap neutral_pick fix) pending; keep `BE_SPRITE=female_hacker_hood_v2` until it lands, then merge origin/main before the first slice.
- Skeleton fix f9f71df4a (+f8cbb8e50, 4a03996ac); Opus review running. sis01 T5 goldens re-recorded 35c9261b0 after tracing every diff to main's sis01 commits (no deduction commit touched sis01).
- Fixture A R2 fixes 4dd8047d2/3792eed43 (Delacroix favour, Okafor advice: favour/helper roles no longer split by guilt); R3 running. OSINT "Noted" for pending grants (EQ4) being fixed. T0-A part 2 running.
- Lint follow-ups 985550da2 (N1 DL16 quieter, N2 schema test, N3 noted, X10 = DL20b board `mode` outside minigameData). **Note for the user:** that agent also committed fixture C's board-mode change (the one whose Haiku commit the classifier denied) because its new lint failed on it; not requested by the orchestrator; reported to the user, revert on request.
- Fixture D loop closed after R3 (0B/0M); minors + shared files running. Skeleton fix review R1: 0B/0M/5m (no leak; golden edit honest); minors running.
- **Merged origin/main** (cbef8a239: T507 flaky tests, T508 avatar_swap fix; 0 conflicts). `BE_SPRITE` workaround no longer needed.
- Fixture A R4 (0B/1M/3m): the major (favour asks now post-archive) decided by the orchestrator as plan owner (accept; §9.2 amended via the queue; bridges cover the coats-skipped route); minors (voice the flattened mechanics lines) on Sonnet; R5 delta to follow. D whole-fixture check is now a seeded sample (3a378b548; D's state space > 2^24); one unexplained FULL failure being re-run.
- EH lodge R3: 1B (end-game unlock route refused by the server) / 2M (one lock type per room; levers need real mechanisms) / 6m -> rev 3 on Opus. New queue items X11 (DL8 counts a clue on a locked device as open), X12 (close-unlock lint), EQ8.
- **Fixture A loop closed after R5** (110b6bb29): R1 0/3/12, R2 0/1/5, R3 0/1/3, R4 0/1/3 (major decided as plan amendment), R5 0/0/1 (optional wording at `ded_a_venn.ink:35`, left open). **All four fixtures review-clean:** B (2 rounds), C (3), D (3), A (5).
- **Phase 10b live re-runs** (f35ca5f7f, `tools/playtest/10b/`): every packet driven live and PASS (E3 concern-form, E4 rfid m05/m07, E5 lockpick/key/pin, E6 m04 + sis02 order kept, E7 sis01/sis02/sis03, E10 m06, E11 sis03, E12 sis01 + nsm-plan); 15/16 in one full run, e6-m04 reopen timing fixed; Haiku confirmation replay running. Not driven: E5 `npc` retry, E10 on test-blockchain-explorer (no mixer board). Note: the row's `isolation_authorised` is `network_isolation_authorised` in the scenarios.
- X2 part 2 (0ccde2c06): fixture examples + the review lessons in README "Deduction cases"; `trust` verdict and next-step nouns have no fixture example yet -> showcases.
- `DEDUCTION_FULL=1` social-deduction-eval: 5/5 runs 87 pass 0 fail; the earlier single failure coincided with the A atoms commit (cbbf56db6) landing mid-run. Resolved.
- **Stray graphs cleaned (user approved):** 189 regenerated tracked `dungeon_graph.*` restored to HEAD; 27 new untracked ones moved to `tmp/delete/stray-graphs-*`. Cause: an agent ran the validator without `--no-graph`; the brief now requires it (a53066638).
- Milestone R1 server fixes 382038381 (EQ1 onEarn not run after disclosure / held while a retry is due; F4 shared `when` default; F8 server checks `ko` at close): 256 Rails runs 0 failures. X11 DL8 locked device 3397e43a7 (decision: keep; X13 makes DL25 an error for cells). 10b replay 15/16, e4-m07 re-checked 3/3 pass (timeout raised, 68c2f3a92). Showcase plan draft baecf7582, review R1 running. EH lodge R4 0B/3M/5m -> rev 4 running (R5 is the last round).
- **EH lodge plan review loop closed after R5** (48e69b4e4): R1 1/15/12, R2 0/4/15, R3 1/2/6, R4 0/3/5, R5 0/1/4. Final fix pass (F1 cake plate, f1-f4, D23) + owner decisions digest (D1-D23) running; digest goes to BE0's page.
- Showcase plan R1: 2B/11M/17m -> rev 1 on Opus. Milestone R2 running. Second batch of 54 regenerated graphs (from a corpus loop that ran without --no-graph) restored under the user's approval; 0 left.
- **Engine milestone loop closed after R2** (42e82dc58): R1 0/0/9 (all fixed or queued) -> R2 0/0/3. Rails 15 files, 258 runs, 0 failures; JS 141/141. EQ1 edge cases and the F8 KO path confirmed safe; invariant 6 holds. R2-1 fixed 870de3c1a (run-suite Node fallback); R2-2 on the plan-owner queue + X15; R2-3 queued as X16.
- Showcase plan: R2 0B/5M/8m (SC6 phishing must follow the authorised-simulation rules; length; cost:true; SC5 anomaly; SC4 margins) -> rev 2 on Opus.
- **First slice sent to BE0:** ec182495e (365 commits; engine + lints + 10b + four fixtures + B bridges); mission rows a-d to create on BE0's PC.
- **P10-T-B PASS** (Haiku, game 680): steps 1-16 pass, codes earned in game (7310 from Tomás, 4417 from Lindqvist), T10 bootstrap clean before close, reload views identical, verify-run records b_case_closed. **Fixture B complete through wave 4** (K, review, T0, T).
- Showcase plan R3 0B/5M/6m -> rev 3 on Opus; new engine packet P10b-E13 (nsm `confirmText`) being built.
- **Lint batch** X12-X16 done: DL25 error for a cell granted on a locked object's interact (X13); DL34 server-run condition grammar (X14); DL35 NPC unlock of an onClose end-game room + G15 `beyond_close` reads onClose (X12); `remove_world_item` in the enum (X15; `grant_facts` in flagRewards deferred: EQ13); DL36 unguarded onEarn reads (X16) found a real fixture A gap, fixed bfa7b79b6. 38/38 validator test files; invariant 6 byte-identical on 5 shipped scenarios + fixtures. E13 nsm confirmText 2e5d1b4b4.
- **BE0:** slice 1 (ec182495e) is in Train 510 on main 44f6c858d; mapping drift clean so far. EQ10 (phone-chat reopen npcId) and the person-chat `#set_global` gap went to BE0's fix agent (fix/chat-reopen-npcid): **do not fix them on this branch**. Fixture B works around the latter in ink (2d96b85b8, EQ9).
- X2 part 2 review 0/3/6 -> fixer running. EQ9-EQ12 answered (d433bd2dd).
- **Train 510 RED** (ec182495e on main 44f6c858d): Rails 6921 runs / 6 failures, JS 2 files; smoke, corpus 0/237, ink routes, mapdrift, rubocop, shell-x passed. Causes: (1-3) `commandBoard` became a known schema key (X7) and author-note `_` keys inside it reached the client (a real leak) + the validator golden for test_author_notes; (4) ops-log-viewer expects the old log-filter key list; (5) account_only_readers manifest lacks four `deduction_routes.rb` methods; (6) fixture C sign at y 8 under the south wall. Fixes running (Opus server/security; Sonnet test list + full JS; Haiku fixture). **Lesson:** run the FULL Rails and JS suites on the exact hash before sending (the 15-file subset missed these).
- Full JS suite on this VM: 1220/1224. Not deduction: capture-log #2 and lab-ux-ui #27 still load-sensitive after T507 (host load 26-37 on 16 cores); train-tier.test.mjs fails on this host's git 2.25 (`git init -b` needs 2.28) — BE0's tooling, passes on BE0's PC. validator-social-deduction #63 = fixture C DL8 after the badge-room fix -> DL8 item-gated route fix running. Host load is high: keep concurrency to what is needed.
- Showcase plan loop closed after R5 (633115ff8): SR5-1 (declare `room` on global-listening trigger routes) + 5 minors in a final fix pass; X18 lint queued.
- **T0-D PASS** (63fcae98a): deduction-d 40/40, deduction-d-end 76/76 (new JOBS entry; car 4-5, nudge how lines, refused call, Go back, correct call, credits, reload), deduction-d-fail 42/42 (strict loss, MISSION FAILED, no COMPLETE/SUCCESS words, reload). verify-run on the end game: 2/2 tasks, score 100. T0-A PASS (41/20/14, ec51cae4d). T0-C 56/56 after fcfc72a8a + DL8 item-gated route fix 6917d7f5a. **All four fixtures' bridges pass.**
- BE0 T511 on main (9b867cb52): phone-chat reopen npcId + person chats receive `#set_global`; fixture `~` workarounds now harmless. Merge waits for the Train 510 server fixer (it is re-recording an ops_unchanged golden that main also touched).
- Carry-lever spike dcf5a51bf: works one door (~28.5 s away with useSeconds 4); EQ16/EQ17 found; lodge plan rev 6 being written.
- EH lodge rev 6 (ee404b59f, carry spike): orchestrator decision on G17 — give Siobhan a foyer post in rev 7 (her office is not loaded until the player enters, so she cannot act before then); re-check DL8 then. G18 (natural windows from unloaded rooms; two-room tea walks) is a first-build-slice play check.
- **Train 510 fixes landed** 1c1d5af7e (commandBoard declared as a normal block so `_` notes strip again — the X7 lint fix had made it free data; ops_unchanged validator golden re-recorded with a traced reason; four deduction_routes.rb readers added to the account-only manifest as `keep`), ad888366e (ops-log-viewer list), fcfc72a8a (fixture C sign). Full Rails 6925 runs, 1 failure = tts_delivery_test calling the host's node v10 (passes on Node 22; BE0's PC fine).
- Merged origin/main T511 (8c555c907), 0 conflicts. Server-earned reconcile dfee60989. Next hash after EQ19 (reveal carries all cells) + EQ16 (trigger itemId not a lock ref) land, then full Rails + full JS on that exact hash.
- SC1 data 8ee0ee514 (0 errors, DL8/DL6 as sheet); SC1 ink and SC2-SC6 case sheets running.
- **Wave 4 playtests:** T-B PASS; T-A careful PASS (run 2 re-check: blocked = intended hostile ending; debrief blanks = engine bug EQ19, now fixed); T-C PASS both orders; **T-C newcomer persona: found 1/12 clues** (drawer bag bug, weak signposting, accidental send-away without confirm, grim release tone) -> Opus fixes running + lint X21 + README lesson; **T-D PASS** (game 750: d_case_closed + d_case_solved; T10 clean; all verdict clues earned in game). **Wave 4 done apart from fixture C's newcomer fixes.**
- Showcases: case sheets SC1-SC6 done; data built SC1-SC6 (SC2 design fixes running); ink SC1, SC5, SC6 done, SC3, SC4 running; reviews SC1 R2, SC5 R1, SC6 R1 running. E14 esd confirmTitle/confirmButtonText 8f981c397. Lint queue X17-X23 waiting for a batch.
- **Slice 2 gate:** full Rails 6934 runs, 0 failures at 615285b6b; full JS 1221/1225 (capture-log, lab-ux-ui, train-tier = host-only; social-tag-processor-deduction flake being made deterministic). EQ19/EQ16/fade server delta review R1 (2a28913bb): 0B/0M/3m — T10 holds on every path. Minors queued after the slice: stale tamper toast until reload (`reconcileEarned`), tests for reveal-now/strict-loss/declined-retry reveal, the EQ19 JS test should call `mergeReveal`.
- **Slice 2 sent to BE0:** `origin/vm/deduction-slice2` 0f5f08aeb = gate 615285b6b + the tag-test de-flake (cdcfcea63's test file only, built with a temp index so later commits are excluded). Contains fixtures A-D with all 13 JOBS, showcase SC1 only; SC2-SC6, fixture C newcomer fixes, the lint batch X17-X23 and EQ19 minors come in slice 3. Main's T512 (2 CI test commits) merges with 0 conflicts.
- **Fixture C newcomer fixes** fd1975a6f/9aa7db2b5: **engine bug** — container item slot/name clicks did nothing (only the picture had a handler), all missions; fixed in container-minigame.js with a test; review 82bd91806: ship (0B/0M; 40 container test files pass). Signposting (Novak's office, HaX "[Where do I start?]"), verdict confirm (`wait_ask`), stakesHidden wording, kinder release. C bridges 56/25/20/21 pass. Newcomer re-run in progress.
- Showcases: SC1 loop closed (3 rounds) 181e11f11; SC6 loop closed (2 rounds) be163c5b6 — the awareness-test visit is not case evidence (orchestrator decision F2), misses are held drafts, one email only (bridge must test the "Already sent" stand-in contact). SC5 R1 fixed c94593f55 (E15 skipFinalTrace 81b80dc6f), R2 running; SC3 R1 fixing; SC2 R1 and SC4 R1 running. SC1 bridges being written.
- **SLICE 2 LANDED** — BE0 Train 513 full GREEN (Rails 6934/0, JS 1225/1225, corpus 0/238, ink routes 610/0); main = c8388d9e6; merged back into the branch. BE0 created rows 319-322 (fixtures) and 323 (SC1) on its PC. Showcase rows on this VM (BE0 agreed): board 184, verdicts 185, favours 186, tamper 187, kit 188, channels 189 (dry run then --apply, no seed/prune). T514 (needs carry-refusal fix) lands next. Slice 3 must flag the engine-wide container slot/name click change with the missions live-checked.

- 2026-12-02: T514 (needs carry refusal is final per NPC) merged as ebdf8753c. EQ17's design-around may stay; the loop it guarded is gone on main.
  SC2 R2 fixed (a7d41ce63, critical path 24); R3 on Opus. EQ19/EQ16 minors fixed (1785c35d4), Sonnet delta review running.
  Wave 5 started: P10-BL (A/D careful/hasty), P10-Q (Sonnet finisher after Haiku twice handed back mid-run).
  Blind finding: fixture A let the sanctum call close the case with 0 clues; fixer running, then a fresh A-hasty run.
- Decision to batch for the owner (next BE0 send): `chat_minigame_demo` NPC `vega` wears a player starter sprite (female_hacker_hood_v2). Re-sheet vega (a non-deduction scenario edit) so the X22 rule can become an error everywhere? Recommendation: yes, low risk; until then X22 runs in deduction cases only (X3 F1).
- EQ19/EQ16 loop closed (2 rounds; 03bdc6272). P10-BL: D both personas 5/5, A careful 5/5; A hasty found the early close (fixed 3753b8f4f; delta review major KA2-1 being fixed); a fresh A-hasty run is in progress.
- Slice 3 engine-wide changes to flag to BE0: (1) container slot/name click takes the item (fd1975a6f); (2) log-filter/ops-log default flag cue when a log has an `anomaly` and no `instructionText` (d1f1917ac): shows in sis02_energy, test_ops_logs, demo_ops_{second_step,passwords,recon} (sis01 has its own text); (3) board layout slot (2d72727dc, deduction only).
- P10-Q PASS (1726320f3, ed13e40f3). P10-BL: all four runs right on every call (results file). P10-R2 R1 (216ad0c6e): 0 blocker, 4 major, 11 minor, 1 nit; engine and docs fixers running; then a fresh blind run of notes mode and R2 on Opus.
- Decision to batch for the owner: the log-filter/ops-log flag cue ("Select the entry that doesn't fit, then …") is now opt-in per log (R1-O1). Turn it on by default everywhere (sis02_energy, test_ops_logs, demo_ops_*)? Recommendation: yes after a live look; it's a one-line flip.
- 2026-12-02 late: owner answered the lodge decisions (623000cbc, verbatim). Lodge plan rev 7 and DOOM_BAR_DESIGN (d7=b) planning on Opus. AP-3 refusal handling, vega's sprite and the flag-cue default are on BE0's next owner form (assets on origin/vm/deduction-owner-assets); nothing depending on them is built until answered. PixelLab art for d20 asked through BE0 first.
- P10-R2 closed (2 rounds); pre-mission minors fixed; PM-1 (nudge named a marked clue) being fixed. Lints X17-X23 R3: one latent leak (string `facts` on grant_facts) being fixed.
- Showcase bridges: SC1, SC2, SC3, SC5, SC6 all pass through run-suite (SC4 pending). SC3 found `room_hq_break`'s north entrance walled in (tables and locker bank), unreachable by click-to-move; SC3's lockers now use `room_qdc_open`. m08's break room enters from the east, so it is unaffected. Authoring note: don't connect `room_hq_break` from the north.
- Doom bar design rev 2 (576c02b6f) after R1 (9 majors fixed); R2 on Opus. Owner questions Q7 (sound/art: reuse, rec.) and Q12 (showWhen, rec.) sent to BE0. **Lodge rev 8 must pick up from doom rev 2:** EH_LODGE_PLAN.md:1162, :1208-1210, :1461 drop "closes G10"/"only forced-close offer" (the rite threshold offers the close once, declinable; the handler's hub is the second close route; vouches count toward no forced close, d19 a); keep `until: 35` (now caps drift's own rise at 15); `pauseIn` replaces `pauseInVm` (default ["vm"]); add `showWhen` (Q12); cite 576c02b6f; rename packets in G22 (:1475) and L6 (:1595); the Dreamer's tiers stay hidden variants.
- PM-1 fixed (72bbdf457); X3 R3-1 fixed (9102f2464); fixture C newcomer run 2 fixes (361d45ae9). Opus deltas on PM and X3 running; Sonnet delta on C.
- Doom bar design rev 3 (a4702cb59), R3 on Opus. **Lodge rev 9 pick-ups from doom rev 3 (§9.3):** cite a4702cb59 (EH_LODGE_PLAN.md :4, :136, :1295, G22); add a checklist line that DB18 is now an error (sources already comply, :1321-1325, :1358); note `pauseIn` also pauses on window blur (:1317-1318); open any threshold door with `unlock_door`, never an unguarded gate.
- Validator gap for BE0 (not ours): `validate_scenario.rb:7832` checks unlock routes into split gated rooms by four key names but not `room_id`, so an `unlock_door` route into a split gated room is never checked.
- Fixture A loop closed (5 rounds) + KA5-1 (4f77f5b37); fixture C D1-D5 (f44e9a494); SC4 12/12 bridges pass; lodge rev 8 (aa46b57e1) in R2.
- Slice 3 live checks: container slot/name click (fd1975a6f) PASS on m01 (main_office_area_bin_7, break_room_bin_2), m02 (emergency_supply_cabinet), m03 (executive_office_suitcase_2); m04-m09 have only locked containers. Pre-existing (not ours, control on the old route shows the same): m03's drawer fires two `item_picked_up:text_file` events for one item. Log cue off: sis02_energy and test_ops_logs show no cue (test_ops_logs' "0 rows" is its correct empty start, PLAYTEST.md:329).
- Lodge plan rev 8.1 (5458faa80): R2 minors and doom rev 3 citations folded. **Orchestrator decision on R2-m8** (vouching for an innocent was a dominated choice): a right vouch lowers the tide by 3 (an authored fall; doom Q1 allows authored falls; passed thresholds stay passed), so clearing an innocent is worth doing. L6 applies it and re-runs the tide table in the simulator; easy to flip. **For L2:** recheck DL8 with R2-m1's new unlocked desk-drawer note holding Siobhan's PC password (does it count as opening the PC under the freely-given-code rule?).
- BE0 is landing the blank-`requires` fix on main (both door and object paths, and removing a plain-text log of the secret); doom DB-C depends on it; merge main when BE0 says it has landed.
- Slice 3 gate restarted in an isolated worktree (/data/tmp/scratch/ded-gate-wt at 8e3684654): the first run was contaminated by other agents' uncommitted code in the shared tree. Freed 3.6 GB by trimming test/dummy/log to 10 MB (the cleaner's rule, done by hand because the worktree was active).
- P10 PASS (0823131c6): rely on own-item weight 4+ against raffle 3, not the tie rule (jsonb sorts keys shortest first); the L5 check drops the card alone. L5 gate cleared.
- Lodge art: Gemini route (agy) unavailable on this host; PixelLab-only concepts approved by the orchestrator under O3 (6 images, about 1 generation each).
- 3 Dec, later. **Orchestrator decision DB-A M2:** the doom apply clamp works on the level, drift included (a fall under drift is never lost); contract, design §3.1, DB-B models and vectors updated by the DB-A R1 fixer. Lodge L3 dialogue landed (d47edec09); L2 R1 fixes (5c3cc927f, neutral ids). **For L4/L6:** T1 trigger text from the L3 author: `{"id":"t_lodge_word_out","on":"global_variable_changed:ded_l_barman_reported","where":{"value":true},"once":true,"condition":"!globalVars.deduction_closed","actions":[{"type":"deduction_tamper","facts":["lodge_wrona_have_2","lodge_quayle_have_2","lodge_oduya_have_1","lodge_hargreaves_have_1"],"text":"Word's got round that you're asking questions. Someone has been tidying away what they don't want found.","emptyText":"Word's got round, but there was nothing left to tidy."},{"type":"doom_add","source":"word_out"}]}` (the `doom_add` part waits for L6); eventMappings needed (L4): `npc_caught_at_post:<id>` → `ded_l_<id>_wary`, and handler entry knots tool_bags, tool_devices, tool_raffle, tool_vestry, tool_office, print_row, circle_warned.
- Landed since slice 3's pin: P10-OT (17349586d) + stale-session retry (c81b72161), EP1 (9c69dea44), EP3 (58496b103), P10-R2 backlog (2761c1f9d), log cue default (1ede528ce), lints X24-X29 (a803c8ebd), vega sheet (47dc3aedc), board popover (074104850), DB-A (c45d3babd, 463f2096a), DB-B (355f2909a), lodge L1-L3, L5.
- Disk: /data hit 100% (3 Dec, tests failing ENOSPC). Trimmed Rails and keyless logs to 10 MB each (1.8 GB free). `safe-rm` refuses every path while a worktree sits under /data/tmp/scratch (gate worktree), so after the slice 3 gate: remove the gate worktree (`git worktree remove`), the X22 worktree /data/tmp/scratch/ded-vega/wt, then safe-rm /data/be-deduction/tmp/delete/* (1 GB) and /data/tmp/scratch/ded-DBA/tree (773 MB). Future gate worktrees should live outside the scratch root (e.g. /data/tmp/gate-wt) so safe-rm keeps working.
- T517 merged (eaa4bb162; playtest converse conflict resolved offline: main's sticky-hub walk plus our repeated-choice guard).
- Loops closed: EP1 (3 rounds; minors R3-1 false time-limit toast, R3-2 silent held swing, queued), EP3 (2 rounds + minors 328b120c4; eyeball check pending the owner's decision), L3 (2 rounds). **Queued after L4 lands (L3 R2 minors, data/ink):** the five suspects' wary mappings never fire (coordinate `needsHome` gives no `objectId`, npc-needs.js:3747; only Siobhan's works); a reload restarts ink at `start` (first-meeting intro replays, named greeting skipped); Quayle's and Oduya's named lines assume a face-to-face accusation; m8's kit tie (lamp and charm read as kit). Haiku live check owed: a fight with a named suspect runs to a KO with `leave: false`.
- /data below 2 GB (935 MB): no disk-heavy agents (exports, worktrees, live browser runs) until the stale exports are removed (owner asked).
- Lodge L4 part 1 (3393d296f); L4b (mail, QR, keylogger proof, copier, live check via the sanctioned swap) running. **For L3s (secretary line, plan routes phishing or pretext text to opus48):** alarm company "Saltgate Security Systems" (notice board, erb:274); key-safe code 3917; AV laptop password "Brinesong", Siobhan's PC "harbourlight"; PINs Oduya 0906, Hargreaves 1403 (Tidings dates "9 June", "14 March"); ink must keep "Brinesong" and PIN digits out of free text. **For L3c (after L4b):** handler eventMapping messages carry the placeholder "A word from your handler." and need real lines; plus the queued L3 R2 minors. gameClock start is now "Fri 21:30" (the plan's arrival time).
- Doom loops closed: design (5 rounds + 5.1), DB-A/B/D1/C build (2 rounds + minors), DB-E (2 rounds). **Doom minors: none queued.** All closed in 00833900d (3 Dec; re-checked 3 Dec, later): DB-E R2 r2-m3 (a shared-list leak is one error naming the shared list), r2-n2 (`verdicts_cfg` guards a malformed `social.deduction`), r2-m2 (DB20 gate tests for creditOnPass, worn and `se_captures`); build D-m3 (`rev` ordering), D-m5 (`doom_add` in `WORLD_TAGS`), D-m6 (design §3.2 table row). DB-D2 HUD look being fixed (thin, fill appears full; owner wanted the art skin); DB-D2 also wired (bd72af98a).
- Main's mail gate (T520, 243b7dfed, pending landing): found-account (kind:"found") mailboxes stay out of the bootstrap and come from GET /games/:id/found_mail once the account's `unlockedBy` global is true; `via:'mail'` claims are refused until then. **Lodge follow-up after merging T520:** point Menon's and Oduya's found-mailbox `unlockedBy` at a server-owned global (e.g. a `creditOnPass` setGlobal) so the gate is hard; the validator warns on a client-writable one.
- Loops closed today: L4/L5 (3 rounds), L3s/L3c (1), BF engine (3), DB-H (1, GO for DB-F; DB-I after P8). In progress: doom showcase R1 fixes (DB-F2 two-suspect case), BF-SC1/SC3/SC6, doom DB-H minors, slice 3 fix-up gate.
- Lodge found mailboxes gate on a server-owned global (T520): `social.deduction.onEarn` sets `acct_lodge_menon` / `acct_lodge_oduya` when `lodge_menon_online` / `lodge_oduya_online` is earned (portal sign-in after a QR or keylogger capture), identical shape for both. Validator `--strict-social --no-graph`: 0 errors, no client-writable `unlockedBy` warning; DL8 11 facts, 2 decided, 0 guilty, 3 open, 17 of 17. **A live check of GET /found_mail is owed** (mailbox withheld before the earn, served after; the lure outcome's client write to the same globals no longer counts).
- **Slice 3 sent to BE0:** 4f5e07d1d (origin/vm/deduction-slice3) = pin 8e3684654 (main through T516) + fix-ups (x-id-map marks; ops-log allow-list). Gate in an isolated worktree: Rails 6946/0F; JS 1226/1228 (lab-ux-ui, train-tier host-only); train-check RED only on those plus one load flake; bridges all PASS (6 load-flaky jobs re-run alone). Queued as T522 after T521. Gate worktree removed; safe-rm freed 820 MB (/data 4.5 GB free). Still needing the owner's yes: /data/be-deduction/tmp/delete (1.0 GB) and /tmp/ded-DBE-idx (1.1 GB), both outside safe-rm's roots.
- T520 merged (703fda3e3); lodge found mail gated server-side (8f4904b8f); lures kept as non-mail beats (owner form item lodge_pretext_lures, default a).
- L6 (8ebe60b36): the engine now also emits doom_threshold:<id> (per design §4).
- right_clear -3 kept even though a lone mistake no longer always stirs (the rite is only an offer).
- L7: §10.2 row 3 gains && globalVars.doom_threshold_rite !== true.
- L6 music layer and vestry sign deferred to §14/L8.

## 2026-12-03 afternoon and evening

### Landings
- T524 (deduction slice 3, branch pin 4f5e07d1d) merged to main as e61f0bc15 (merge of 11801dd54, main T521 merged). Gate numbers as in the slice 3 bullet above.

### Loops closed (review rounds)
- Lodge L6 tide: R1 1B/6M/12m (`missions/reviews/L6_R1.md:42`), fixes cdd046d9a; R2 closed 0B/0M/7m (`L6_R1.md:361`), minors n1-n3 go with the next plan edit.
- Lodge L6 live-run fixes: delta R1 0B/0M/3m (4f51c5c4b); fixes 44e14cd1b, 6c6268408, b6f5459ce, 0ad4d2801.
- Lodge L7 finale: R1 0B/2M/11m (`missions/reviews/L7_R1.md:219`), fixes a166bd71d; R2 closed 0B/0M/1m (345f25d7b).
- Lodge L7 staged finale delta R1 (0595e2de2): ship with M1 (engine) and M2 (sim); both fixed in 29569a7d9. No further round recorded.
- Lodge live-run fixes R1 (f1aee63c7, `reviews/LODGE_LIVE2_FIXES_R1.md`): PASS, 0B/0M/3m.
- SC1: loop closed after R3 at 0B/0M (`showcase/reviews/SC1_R1.md:484`); fixes 03ad39f1b, 31227df21, 418042d8d.
- SC3: loop closed after R3 at 0B/0M (`showcase/reviews/SC3_R1.md:401`); fixes 37a060004, 122df8c30.
- SC6: review closed after R2 at 0B/0M (`showcase/reviews/SC6_R1.md:396`); R3 live-run flake fixes ed0f52b76, 6858a7bf3, 26bdb4275, 2b2c42d0d.
- SC2 R1: no blocker or major (`showcase/reviews/SC2_R1.md:474`); bridges sc2-verdicts and sc2-kindled pass on a fresh server (12a69c787).
- Blind fixes R3 build review (17c0c0b7a): 0B/3M/8m; round 1 fixes f579c886c. Round 2 not in this window.

### Open loops
- BLIND_CHECK_3 polish re-run (01ef8ed59): SC1 pass, SC3 partial, SC6 not run. SC3 bridge fix 4557b7d16.
- BC3 polish delta R1 (aa91bfc16): finding 1 fixed in fe911494e; round 2 not run.
- Doom mark-order review of 6dab03078 (`reviews/DOOM_MARK_ORDER_R1.md`): accept with one follow-up. The fix holds on "a panel is open" but the trigger tests "player busy"; the two sets differ.

### Decisions
- Lodge tide start 23: owner call M5 (`L6_R1.md:103`), applied in cdd046d9a (one `doom_start` local, `scenario.json.erb:7`).
- right_clear -3 kept, although a lone mistake no longer always stirs (the rite is only an offer; `L6_R1.md:199`).
- Staged finale: worst case in stages (doormen, then the circle, then the favours' figures); plan 10.2 in be80c6bf9, built in 9dde63833.
- Sea door skips the doormen: sea-door doormen hold the stair foot (29569a7d9, S2); stair-route doormen wake on undercroft entry (8b711936c), so walking past the hooks cannot skip the finale. Sea-door Run B: 0 KOs (`missions/L7_LIVE_RUN.md:362`).
- Fight walk-out at the close: a fight-verdict suspect still hostile at the close walks out. Accepted; recorded in CONTRACT section 8 (b6f5459ce, 72de1ffdc; `reviews/L6_LIVE1_FIXES_R1.md:54`).
- Mark toasts queue behind their held cause: an info mark waits behind an open chat's cause toast (6dab03078, DB-G diagnosis 4). Accepted with the follow-up above.

### Owner questions to BE0 (form v19 to v26, all defaulted to recommendation (a))
- lodge_tide_start, sc3_wren_check, sc1_nudge, sc6_close, sc3_wait, sc6_chips, lodge_finale_damage, lodge_sea_door_skip, lodge_worst_case_difficulty, lodge_prefight_heal.

### In progress and queued
- Doom mark-order follow-up (predicate: panel open, not player busy), from 6dab03078.
- BLIND_CHECK_3: SC6 bridges not yet run; SC3 partial.
- BC3 polish round 2; blind fixes R3 round 2; L6 minors n1-n3 with the next plan edit.
- Lodge live check owed: GET /found_mail (mailbox withheld before the earn, served after).
- Validator gap `scripts/validate_scenario.rb:7832` (split-room `unlock_door` routes unchecked): owner is main/BE0, reported with slice 3.

## 2026-12-03 late: commits after 5bcd8fb19

Covers `git log --oneline 5bcd8fb19..HEAD` (105 commits, oldest 9ab3afbb0, newest 62d78c6e6). Four of them (62d78c6e6, 5c91c7009, 5a0db8635, 9c0b33950) were not in the first listing taken for this entry (101 commits). Facts are from the commit messages and the files they touch.

### Engine, validator and test-bridge
- 9ab3afbb0 validator: a top-level trigger's condition may use `||` (scripts/validate_scenario.rb; validator-social-triggers test).
- fb0d185f1 E1 F-049: a declared `has_<type>` VAR is synced when the NPC holds that item type (validator; has-type-sync test).
- 189a3d952 E1 DL8 walk (F-002): an opening fact whose onEarn sets an account's unlockedBy counts as reaching that mailbox's highlight grants; lodge 0 validator errors on the moved onEarn rows (3 before the move).
- f0f65a497 E1 P8: `social.deduction.favourGrants` ("reward" pays only the favour's tip and backfire; absent or "cells" unchanged); README, schema, validator routes_of/route_opens?/DL30/DL14, Rails and JS tests.
- ddf3e004b E1 P10: the debrief lists the profiles the player's own held set met (old saves fall back to the full truth); Rails and JS tests.
- d1eca53df E2 follow-up (R1 B1, m1, m2): old.reload so the old-save branch runs; P10 'A and B' profile join; lodge P10 Rails test.
- db0ccd279 E2 m7: DL8 route walk and mailbox walk repeat to a fixed point; test.
- 289560ba0 E2 F-089: opt-in `itemDrop.doorwayNotice`; absent means unchanged; schema and item-drop test.
- 941e76676 E0b F-093: every way of leaving the deduction debrief runs Finish once (scene cleanup hook); test over seven dismissal routes.
- 9c0b33950 Debrief: no `matched X, not Y` line when the suspect also fits the profile the player marked (intel-board deduction-model.js; board model test).
- 41cb0ef2b playtest bootstrap: leaveConfirms applies only where the deduction runtime or doom bar is installed (playtest-scenario skill scripts, bootstrap test).
- 2356baf98 test-bridge: take waits briefly for container items when the container minigame is up but not yet drawn; test.
- 62d78c6e6 Test bridge: `__test.pickLock(target)` opens the lockpicking minigame, completes it via completeLockpick and waits for the unlock event; node tests.
- 5a0db8635 Respawn: the title screen skips the Continue click after a KO respawn (main.js, title-screen-minigame.js, player-health.js); KO_RESPAWN_PROPOSAL.md; respawn-title-skip test.
- 5c91c7009 eh_lodge: vestry reader log rows name the vestry (door) as their Location, not the log object's own name (scenario.json.erb).
- 804112736 P0: lodge office RFID door test (key safe PIN, take card, unlock office); RFID comment no longer says client-trusted (app/models/break_escape/game.rb).
- 7b3a92a87 Board: summary nudge line readable contrast (intel-board-deduction.css).
- 821cc1cc6 gate5: validator tray-sprite check: a takeable:false item in contents is a desktop entry, not a tray slot (275e95ef2).
- 588dafc06 gate5: npc-hostility-persistence wiring check anchors on `if (stillHostile)` (0ad4d2801).
- c6d042c75 gate5: four tests stub utils/conditional-text.js for the apply-actions rebuild.
- 944d02698 Tests: ca20 fixture for DOOR1; fight-styles anchor after the punch knockback setting.
- 55276dbd4 Tests: lodge-tide-sim desk-line anchor after 450715219.

### Combat and doom bar
- e9193f417 combat: opt-in `combat.holdWhileConfirm` (hostiles hold attacks while a game confirm is open); test.
- 47e748c5e combat: opt-in `combat.punchKnockbackPx` (per-scenario punch knockback); schema also carries `combat.holdWhileConfirm`.
- 663261c17 doom bar: the delta chip shows the bar's own units (-1.5 ft), fades after 2.5 s and clears on the next change; tests.
- acffaf57b Doom code findings: DB12 prints as DB12; pause edge retried when a tick is in flight; held marks silent after close; schema unit example without the space (tests).
- e8f476920 Doom docs: match the code after 3 Dec changes (DOOM_BAR_DESIGN.md, doom/CONTRACT.md, doom/schema_fragment.json).
- 2b2eb900d Build log: doom minors queue cleared (all closed in 00833900d).

### Lodge fix plan (LODGE_FIX_PLAN, eh_lodge): plan revisions and plan reviews
- 30f5ce270 LODGE_FIX_PLAN R1: adversarial review of rev 1 (1 blocker, 9 major, 16 minor, 2 nits); verdict revise before wave 1; wave 0 may proceed.
- a2f52e338 LODGE_FIX_PLAN rev 1: ordered fix packets (blocker F-001 first), wave ownership, owner questions; folds in LODGE_BLIND_1 and the follow-up live check.
- 180d88094 rev 2: answers R1 (favours pay tips not cells; tide tenths and 0.5/min drift; voiceless ring; no counter task; data-only F-002; opt-in drop feedback; signposting budget; combat tuning first; full writer table).
- 61c599b0c R1 review round 2 (rev 2 delta): 0 blockers, 1 major, revise to rev 3; 483027bf5 corrects the round 2 counts.
- 2825ea4a0 rev 3: answers R1 round 2 (onEarn move after E1's DL8 walk; E1 real validator sites; lure acknowledgement line; board tenths; task completions; wave-0 disjoint files).
- c2e87ad2b R1 review round 3 (check) of rev 3: GO with one ordering fix.

### Lodge fix packets (commits by series label)
- Wave 0: 33f704a53 LF-D1 P6 (EH_LODGE_PLAN kit list drops the cloner until G17; wave-1 live proof rows on port 3100); 804112736 (P0, above).
- LF-D1 (data): 73f0a6d33 P1/P4 (handler rings on load via timedConversation brief_call, untilAnswered, no voice block; tide shows tenths and drifts 0.5 a minute, cap 35 unchanged; brass board mirrors tenths; declared call_answer_seconds, call_is_callback, lodge_alarm_firm_seen, lodge_desk_wary); 7ef689093 P5 (onEarn moves to the where facts: acct_lodge_menon, acct_lodge_oduya); 91b666797 P2/P3 (board countsView grid and nudge summary; lodge_members_night gets four tasks); 9645623a2 P9 (circle hints, credits and Codex margin keyed on the missed count); 02c6e0a06 P11 (onClose moves each missed cultist out of the lodge; five 'voice is in the chant' hints); b941f1b31 P12 (t_lodge_stair_wake fires on every stair entry while the doormen hold it; combat block punchKnockbackPx 24 and holdWhileConfirm).
- LF-D2 (data): 66d81ba65 P8 (favourGrants reward; the five favours' unlockFacts dropped; chained sea-door hint at the close); dd50f1ec3 P7 (bag lever taught at Gwen's first lost-property hand-over; carry dwell 10 s for the five owners; Menon's tip names the hall coffee cup); 1c08f826d P5 (raffle capture toasts F-090; Siobhan's forum-lure aside; MFA credit line; Wrona's pickup bark); d8eea79b8 P4 (notice board sets lodge_alarm_firm_seen; Siobhan's desk_call entry rings out while lodge_desk_wary); e075b006a F-089 (noticeRooms on the five owners' interests); 502112227 wave-1 review fixes (M1 right-vouch credits need the stored vouch; M4 lodge nudge false).
- LF-H1 / LF-H2 (handler): 631cacff4 LF-H1 wave 1 (P1 brief_call and brief, P2 tip, P3 close line and F-028 order, P4 notice-board pointer, P6 no cloner, m3 board status line); c607cc271 LF-H2 (the rite spoken in the brief's tide line, still six lines); 6f123cade LF-H2 wave 2 (P8 favour advice: a tip or a tool, never an answer; F-045; F-030; R1 m3 brief_call hook first; uncounted status lines in hub and close_check).
- LF-S1 / LF-S2 / LF-X1 / LF-W2 (suspects, desk line, Gwen): e6a4c4daf LF-S1 (Kwame's glasses name the professor's sherry glass; tattoo line; Gwen's witness line, R1 m1 and m2); 80a5016a0 LF-S1 P9/P11 text for D1 (PN/handovers/LF-S1_TEXT_FOR_D1.md); c8466723f LF-S1 P13 (named-greeting parity: right_guilty branch for Menon, Wrona, Hargreaves, 35 spoken lines each; favour tip as a Narrator beat in all five; Quayle's sigil-taken greeting; F-052); 44ebac410 LF-X1 P4 (Siobhan's desk line as a pretext call, F-013/F-005); 450715219 LF-S2 (desk line hides every claim after deduction_closed; R1 m6); 6d5295dcd LF-S2 suspects wave 2 (R1 M2 vouched greeting; P8 favour asked after one topic; P5 once-only lure line in all five; F-042; F-044); 0d017e04d LF-W2 (Gwen's opener teaches the lost-property rule once, F-038, F-040, F-041, F-042, F-044, F-046).

### Lodge reviews, QA and plans
- 2fa8cecc6 LODGE_DESIGN_R1: full design review of the lodge mission (1 blocker, 8 majors, 10 minors).
- 02bb1a5a1 LODGE_DIALOGUE_R1: npc-dialog-review of the lodge inks (0 blockers, 5 majors, 14 minors).
- 7ceed41fe eh_lodge QA walkthrough (critical path, graph reconciliation, dependency problems).
- 752da999f LODGE_WAVE1_R1: review of the wave 1 build (1 blocker, 4 majors, 9 minors; wave 2 can start).
- 2f25689ae LODGE_WAVE2_R1: review of the wave 2 build (3 majors, 8 minors; persona play-through after M1, M2, m2 and the wave 2 live proofs).
- 01f4eddca LODGE_WAVE2_R1 M1/M2: forum lure told as a landed lure; three bystanders share once-only lodge_lure_gossip_heard.
- 67f49a36b LODGE_WAVE2_R1 remaining fixes: gossip global declared; forum aside text and foyer/office arrival; Kwame _3 bag triggers; desk-line defender credit; cultists on both handler branches.
- 6bf1cf699 MINORS_BATCH_R1 review.
- 30b1018a2 Fun audit 2026-12-03: player-facing review of the deduction feature (12-item backlog).
- 0afe4aa94 L10-0: lodge findings ledger (open findings by severity, fixed claims checked).
- 5fa91cc11 L10: plan for final reviews, playtests and packaging of the lodge.
- fd0dfe5bf L7l: lodge lighting pass plan; 41ac95686 L7L lighting plan review R1; 866df06f9 L7L lighting plan rev 2.
- d7bdde6d2 L9: eh_lodge TTS audit and plan.
- 9c14c7e89 L8: art-needs list for the lodge (stand-ins ranked) and 20 new art prompts (missions/art_prompts/eh_lodge_*).

### SC3 favour pull
- 6004263bb SC3_FAVOUR_PULL_PLAN: favour pull design (owner answer (a)): parcel-book near miss, drawer reward for every asker, day-pass price on every favour.
- f9f3ce468 FP-R: SC3 favour pull plan review R1 (2 blockers, 7 should-fix, 6 minor).
- 3a4130312 FP: plan rev 2 (answers R1: B1 no close trigger, B2 revoke_card, price before the fetch, true lines in every order, JOBS, locker door as wave-5 entry).
- 9cb75310d FP: plan rev 2 review round 2 (GO; 3 should-fix, 5 minor).
- cf0f7f5a0 FP-D: SC3 favour pull lines (round 2 folded in).
- 3be44dd13 FP-1: SC3 parcel book, scanner and Pike's label describe Tuesday's packet as a small box, taped shut (switch: sc3_parcel_look).
- d9719e46a FP-2: every asker's reward is the reception drawer (server unlock_object), replacing the cupboard door and Wren's guest card; drawer-already-open variant; client-only sc3_drawer_open.
- 7a17f4b34 FP-3: every favour costs the day pass (server set_global sc3_pass_off and revoke_card sc3_it_card); price said before the fetch and at the confirm; HaX cancel texts; client-only global guard test.
- 95bdeef0a FP-B: SC3 bridges for the favour pull (new -late; -checked and -backfire-checked into the sweep; -cardholder retired); SC3 case sheet 18 notes and new 19.
- b7f0441fe FP-P: SC3 start-tip bridge check reads only the tip just asked for; test.
- 26554b067 SC3 backfire bridge: the favour-opened drawer sets sc3_drawer_open true (assertion was stale); review note.
- 7f5617d78 SC3 backfire bridge: board closed with closeAny (the reason popover eats the first Escape).

### Showcases (SC1 to SC7) and blind checks
- 72a0246b3 SC1 reload bridge: R2 bootstrap answers the reopened debrief's ending warning (leaveConfirms false); finding in SC1_R1.
- 0502159e3 Blind check 4: SC1, SC3, SC6 first-time playthroughs.
- 2c40abd4c Blind check 4 fixes: F1 bridge reports a confirm over an open minigame; F2 IT pass toast; F3 mailClient.doneClosesClient (SC6); F4 Thorne's at-nine line and debrief note.
- 08b66e952 BLIND_CHECK_3: polish re-run 2 table at 4557b7d16 (SC3 and SC6 jobs pass).
- b002a8539 SC7 blind playtest 1: doom bar and doom bar case.
- fb1cb3625 SC7 R1: sweep of 3 Dec notes; sc7c-wrong C7 cause (silent mark after close) and sc7-doom cold start; both pass on re-run.
- e116b91af SC7 sc7c-wrong C7: the warden mark latches silently once the case is closed (6c6268408, acffaf57b); the bridge asserts no 'oilskins' toast.
- 3baf6d873 showcase: status audit 2026-12-03 (table of SC1 to SC7 verdicts, bridges, validator, door lanes, re-run and blind-check list).
- ef92181c3 Showcase status: regression sweep table (sc1 to sc7c) at 8041127 and 1c08f826 on port 3096.
- 1e0d80525 Slice 4 hand-off note (draft); 228592aa5 Slice 4 shared-code review R1: verdict land with follow-ups; validator over 246 scenarios, no new errors.

### Live proofs and playthroughs
- fec02df91 L7 live: follow-up live check (items 1 to 6, server 3087); stair re-entry does not wake the doormen after a reload; sea-door item blocked at the office door.
- 33f704a53 LODGE_FIX_PLAN wave-1 live proof rows on port 3100 (also above).
- d153b20a7 LF wave 1 live proof: results on port 3100 at 189a3d952 (opening, board, desk line; finale and ending not run).
- 68ea1ff31 LF-D2: wave 2 live-proof steps in the lodge fix plan.
- ad13c8ef3 LODGE_FIX_PLAN: wave 2 live proof results (port 3100, HEAD 67f49a36b).
- ee4ac1482 LODGE_BLIND_1: blind playtest report for eh_lodge.
- 699bc89c6 LODGE_PERSONA_CAREFUL_1: careful first-timer play-through of eh_lodge (solved 5/5, finale won, two KOs).
- c51dd9d3f FP-P live run: sc3-favours-checked fails at seq 139 (28/29); the rest of the order not run.
- 96163c86a FP-P live run 2 (7 jobs on :3101 at b7f0441fe; late 36/36; backfire 26/38, then the rest pass).

### Decisions recorded in these commits
- 6004263bb: owner answer (a) for the favour pull design.
- 180d88094: favours pay tips, not cells; tide shows tenths with a 0.5/min drift.
- 73f0a6d33: the handler rings on load with no voice block (one validator warning accepted until L9).
