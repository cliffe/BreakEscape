# Final R0 reading digest (input to the P10-R2 whole-feature review)

Read-only map of the deduction board feature, for the P10-R2 reviewer. It locates and summarises; it makes no judgements.

**Basis.** Branch `build/deduction` at HEAD `369d5e22f` (93 commits ahead of `origin/main`, by `git rev-list --count`). Every file named in the brief was read in full, plus the review files under `showcase/reviews/`.

**Line numbers.** Code pointers are HEAD line numbers taken from grep at the time of writing. Pointers inside the review files are as those reviews cited them (at their own review head), so they can drift. Anything marked *(inferred)* was not read directly.

**Working tree.** At read time, `git status` showed uncommitted edits to `app/models/break_escape/deduction_case.rb`, `public/break_escape/js/systems/deduction-runtime.js`, `test/controllers/break_escape/deduction_routes_test.rb`, `test/js/social-deduction-runtime-events.test.mjs` and `reviews/KA_R1.md`. They were not read and are not reflected here.

Short paths below are relative to `/data/be-deduction`. `DED` means `planning_notes/phishing_and_social_engineering/deduction`.

---

## 1. The feature's parts

### 1.1 Server (Ruby)

| Part | File and key functions (HEAD line) |
|---|---|
| Case model | `app/models/break_escape/deduction_case.rb`: `deduction_config` 32, `deduction_case?` 39, `earn_cells!` 73, `run_on_earn!` 95, `deduction_client_case` 117, `deduction_pending_effects` 137, `deduction_reveal` 144 (nil until `disclosed`), `deduction_bootstrap_keys` 166, `apply_deduction_public_view!` 180, `deduction_public_view` 195, `deduction_skeleton` 213 (sends `{suspect, slot}` only), `withhold_case_ties!` 228, `claim_deduction_fact!` 247, `deduction_cell_entries` 269 (`all:` true only from the reveal), `record_deduction_verdict!` 356, `close_deduction_case!` 395, `retry_deduction_case!` 434, `do_deduction_favour!` 466, `finish_deduction_case!` 507, `run_deduction_actions!` 544, `deduction_no_case` 602, `deduction_when` 612, `deduction_truth` 624 (raises `InvalidCase`), `store_deduction_verdict!` 647, `run_escalation!` 695, `deduction_retry_due?` 710, `disclose_deduction_case!` 719 (sole writer of `disclosed`), `deduction_closed_answer` 731, `deduction_finish_ends?` 746, `deduction_finish_plan` 773, `deduction_verdict_repeat` 888, `deduction_verdict_token` 905 (`v:` then `v2:` after a retry), `deduction_claim_ok?` 962, `withhold_ties_walk` 1021, `rewrite_cell_grants!` 1051, `withhold_flag_rewards!` 1068 |
| Earned facts | `app/models/break_escape/earned_facts.rb`: `earned_fact_ids` 19, `award_source_fact_ids` 97 (withholds a case's flag-reward `grant_facts` until earned), `flag_reward_fact_ids` 122 |
| Game model | `app/models/break_escape/game.rb`: `LOCK_REFERENCE_KEYS` 1496, `lock_referenced_object_ids` 1506 (skips top-level `triggers` `where` blocks, EQ16); read-only deduction globals on sync near 977 to 981 (`deduction_earned_fade_global_names`, `mission_failed` sticky); `add_server_writes_to_answer!` (called from the controller) *(inferred location: game.rb, not re-grepped)* |
| Routes | `config/routes.rb:43` to `:48`: `POST games/:id/deduction/{fact,verdict,close,retry,favour,finish}` (controller actions `deduction_fact`, `deduction_verdict`, `deduction_close`, `deduction_retry`, `deduction_favour`, `deduction_finish`) |
| Controller | `app/controllers/break_escape/games_controller.rb`: route-action lists 40 to 42 and 122 to 123; `deduction_fact` 2023; `deduction_verdict` 2035; `deduction_close` 2040; `deduction_retry` 2045; `deduction_favour` 2050; `deduction_finish` 2056; `deduction_answer` 2786 (rescues, logs and answers 422 `case invalid`, service path 2792); `with_game_lock` 3342; bootstrap merge `filtered.merge!(@game.deduction_bootstrap_keys)` 524; `process_flag_rewards` 4546 (EQ13 `grant_facts` branch 4576 to 4584) |
| Lib (Ruby port) | `lib/break_escape/deduction_eval.rb`: `build_context` 185, `eval_rule` 316, `walk_rule` 149 (JS-parity evaluator; conformance cases and condition cases agree per build log); `lib/break_escape/deduction_routes.rb`: `room_of` 197, `trigger_room` 220, `favour_room` 212, `writes_global?` 290 |

Route answers: 404 `{error:'no case'}` without a case (`deduction_routes_test.rb:193` to `:196`). Verdict refusals answer 200 with `recorded:false`; favour and retry refusals answer 422 (W2_server_R1 Check 5).

### 1.2 Client runtime (JavaScript)

`public/break_escape/js/systems/deduction-runtime.js` (one closure from `installDeductionRuntime` 109):

- Install gate: `return null` at `:114` when `social.deduction` is absent (installer call at `public/break_escape/js/core/game.js:1925`; triggers at `core/game.js:1924`).
- Request queue: `request` 236, `enqueue` 250, `pump` 256, `runEffects` 278 (`ded_ran:<token>` written after the tamper wait), `runWaitingTamper` 308 (single-flight, `waitingRerun`), `tamperBusy` set (R2-1 fix).
- State: `readG` 144, `reconcileEarned` 204, `heldCells` 194, `decidable` 196.
- Verdicts and close: `markOf` 338, `localRefusal` 353, `applyVerdictAnswer` 385, `sendVerdict` 401, `recordVerdict` 418 (writes `{value, kind, source, earlyOpen}`), `reconcileKOs` 437 (returns `[]` when `!attacksOn()`, line 366 cited by W2_client_R2), `sendClaim` 460, `claimCell` 482, `claimRoute` 493, `grantFact` 508, `savedEntries` 519, `flushPending` 533, `mergeReveal` 549, `closeJob` 578, `close` 609, `submitFinal` 619, `setMark` 635, `getState` 655.
- Finish and debrief: `declineRetry({show})` 692, `missionConcluded` 702, `onConcluded` 710, `syncPoll` 729, `scheduleFinishRetry` 748, `fireFinishRetry` 755, `isDeductionBoard` 768, `openDebrief` 816, `finishDebrief` 866.
- Events and listeners: `onSyncOk` 949, `bareId` 957, `attacksOn` 958.
- Dispatch of the board: `public/break_escape/js/minigames/intel-board/intel-board-minigame.js:766` to `:787` (imports only in deduction mode).
- Starter pass-throughs: `public/break_escape/js/minigames/minigame-starters.js:1227` to `:1249` (`mode`, `view`, `returnTo`, `allowSubmit` from a placed object only; P10-W).
- Ungated hunks that touch shared files: `mail-client-minigame.js:1233` (`source` ternary); `inventory.js` near 875 to 910 and 1180 (gated on `window.deductionRuntime`); `social-intel.js:206` to `:219` (`grantFact`, flip-only); `apply-actions.js` (route claim, `:159` to `:160` `resetDeductionRouteWarning` is test-only); `person-chat-minigame.js:986` to `:993` and `phone-chat-minigame.js:1998` to `:2007` (`_beginSocialRun` binds `se_influence`, P10-I1).

### 1.3 The board (intel-board deduction mode)

| File | Key functions |
|---|---|
| `public/break_escape/js/minigames/intel-board/deduction-model.js` | `buildDeductionModel` 105, `buildRetryModel` 296, `buildDebriefModel` 426; `routePlace` near 302 to 340 (authored `place` first, then npc name) |
| `public/break_escape/js/minigames/intel-board/deduction-view.js` | `DEDUCTION_VIEWS` 29 (`board`, `retry`, `debrief`), `DEDUCTION_ROOT_CLASS` 30, `renderDeductionBoard` 213, `renderFinalConfirm` 238, `renderRetry` 266, `renderDebrief` 281, `DeductionBoard` class 329 (roving tabindex, one live region at `:378`, `announce` 386 to 390) |
| `public/break_escape/js/minigames/intel-board/deduction-strings.js` | engine strings; `reachFailed` default; `noteBecause`, `placeUnknown` (H1-4) |
| `public/break_escape/css/intel-board-deduction.css` | linked at run time only (`intel-board-minigame.js:772` to `:776`); T6 pins that the layout does not link it |
| Evaluator (JS, shared with server) | `public/break_escape/js/systems/social-deduction.js`: `cellsOf` 33, `buildContext` 98, `evalRule` 204, `evaluateAll` 289, `truth` 303, `isDecidable` 307, `gradeVerdict` 312, `grade` 319, `deciders` 343, `settlingFacts` 351, `matchedClause` 374, `heldDeciders` 431 |

### 1.4 Validator and lints

| File | Content |
|---|---|
| `scripts/validate_social/deduction.rb` (about 3,620 lines at HEAD) | DL rules: `dl_x10` 338 (DL20b), `closed_device` 2102 (X11), `dl34` 3327, `dl35` 3378 (`dl35_msg` 3390), `dl36` 3399 (`dl36_readers` 3420), `dl37` 3446, `dl38`, `dl39`, `dl40` (lines 92 to 98 call them). `server_earned` 921 (DL18/DL30 view), `server_owned_names` 1662. `TIE_STOPWORDS` 24 (X23 honorifics). Rule legend is in the file header (`DL1` to `DL40`). |
| `scripts/validate_social/triggers.rb` | DL16 trigger checks (from line 43), `CODE_LOCKS = %w[pin password]` 271 (DL25 error), `leak` 293. |
| `scripts/validate_social/osint.rb` | `check` 26; `deduction_routed?` 339 (X8). |
| `scripts/validate_scenario.rb` | `ACTION_KEY_TABLE` 3249 (from `scripts/action_key_table.json`); `check_action_keys` 3328 (`at`/`cost` allowed only under `social/deduction/`); `ACTION_LIST_KEY_NAMES` 3326; `PLAYER_STARTER_SPRITES` 5491 and `check_recurring_bugs` 5493 (X22). |
| `scripts/scenario-schema.json` | socialDeduction block (`verdicts.required` `when` at about 1504; `nudge` required; `closeHint`, `closeRoute`, `tamperText`, `allowEarly` optional); action definition 1208 to 1222 (`facts`, `place`, `route` via `x-type-only`; `item` restricted by `not`); `flagRewards` enum includes `grant_facts`. |
| `scripts/minigame-data-schemas.json` | `log_filter_terminal.optional` (`instructionText`, `flagRejectedBody`). |
| `scripts/ink_runtime_check/dialoguelint.mjs` | speaker classification (X9 at `:1083`, `:1107`). |
| `scripts/validate_cracking.rb` | R2-4 false positive skipped for declared deduction routes (`357db20bc`, `:257` to `:266`). |

Lint rule families: DL1 to DL4 (shape, `when`, slots and profiles), DL6 and DL8 (progress and opening-set analysis), DL9 (stakes and rigidity), DL10 (brief), DL11 to DL14 (verdicts), DL16 to DL26 (triggers and locks), DL27 (timelines), DL30 and DL32 (route and clue text), DL31 (suspect's own word), DL33, DL34 to DL40 (X lints). DL8 is the opening-set check (lints_extra and lints_R1 cite it throughout).

### 1.5 Ink tags and engine actions

| Surface | Location |
|---|---|
| Ink tags (`chat-helpers.js`) | `give_item` 130 (bare `#give_item` refused), `unlock_door` 99, `set_global` 590, `grant_fact` 735 (not awaited; falls back to `applyActions`, so works without a case), `verdict` 757 (awaited; `report:<s>` splits), `verdict_close` 777 (awaited), `deduction_favour` 788 (bare form names the conversation NPC; not awaited) |
| Actions (`apply-actions.js`) | `grant_fact` 286, `unlock_object` 330, `unlock_door` 347, `remove_item` 412, `verdict` 691, `verdict_close` 701, `grant_facts` 709 (grants `facts` with the batch toast "Noted: n clue(s) from <place>"), `deduction_tamper` 736, `fail_mission` 745, `reveal_hostiles` 757 (`requestSoon`), `lose_ally` 773 |
| Action key table | `scripts/action_key_table.json`; `grant_fact` requires `fact` (E3-1 pinned at `test/js/action-key-table.test.mjs:118` to `:127`); `grant_facts` has no `entries` |
| Triggers runtime | `public/break_escape/js/systems/scenario-triggers.js`: `matchesWhere` 23 (strict equality per key), `installScenarioTriggers` 89 (null unless `triggers` is a non-empty array; `once` default; `trig_fired:<id>` written before actions) |
| Observed events used in `where` | `item_picked_up:<type>` (`itemId`), `door_unlocked` (`roomId`, `connectedRoom`, `method`), `door_unlocked_by_npc`, `global_variable_changed:<name>` (`value`), `npc_reported` (`character`), `card_emulated` (`cardName`, `cardId`, `targetId`, `success`), `card_cloned` (`cardId`, `cardOwner`), `fingerprint_collected` and `fingerprint_identified` (`objectId`, `identified`), `room_entered` (`roomId`), `npc_ko`, `npc_attacked`, `player_ko`, `object_interacted` (`objectName`), `backup_restore_initiated` (`value`) |

### 1.6 Triggers in content

`triggers` is a top-level scenario array (inert when empty, `game.js:1921` and `scenario-triggers.js:4`). Each trigger has `id`, `on`, optional `where`, `condition`, `once`, `actions`. Triggers on a global need a `room` for the route trace (DL38, X18).

---

## 2. Findings still open, or fixed without a confirming round

Severity is as the review graded it. Status values: **OPEN** (no outcome in the file), **OPEN (owner)** (named owner has not acted), **DECIDED**, **FIXED-UNCONFIRMED** (fixed, and no later round checked it), **FIXED-NOT-LIVE** (fixed, not checked in a browser).

### 2.1 Still open

| Id | File (review) | Sev | Status | Summary |
|---|---|---|---|---|
| KA-R5-1 | `scenarios/test_social_deduction_a/ink/ded_a_venn.ink:35` (`reviews/KA_R1.md:693`) | minor | OPEN | Optional wording: "you'll have seen the note". |
| KB-R2-2 | `DED/DEDUCTION_IMPLEMENTATION_PLAN.md` 4.9, 9.1, `test/js/fixtures/social_deduction/good/`, `sim/fixtures.js:66` (`reviews/KB_R1.md:185`) | minor | OPEN (plan owner) | Fold four fixture-B deviations into the plan; mirror `closeRoute` and the brief into `good/`. |
| KB-R2-3 | `sidecar/drafts/B/bridges/bridge-deduction-b.jsonl:47,48,54` (`reviews/KB_R1.md:195`) | minor | OPEN (T0-B owner) | Bridge asserts the old opening (7310 in Nair's line; "call you back" choice; "HR Summary" name). |
| KB-F12 | `scripts/ink_runtime_check/dialoguelint.mjs` (`reviews/KB_R1.md:98`, `reviews/lints_extra.md:15`) | minor | **CONFLICT** | KB R2 says the haddad `[phone]` label persists; lints_extra X9 says fixed at `:1083`. Recheck. |
| KD-R1-6/7/8 and KD-R2 routes | plan 9.4 (`reviews/KD_R1.md:97`, `:193`); `handovers/P10-K-D-ink.md:121-128` | minor | OPEN (plan owner) | Plan text and `atoms.js`/`conformance.json` still describe pre-fix routes. |
| KD-R2-5 | `scenarios/test_social_deduction_d/scenario.json.erb:1136-1143` (`reviews/KD_R1.md:191`) | minor | FIXED-NOT-LIVE | Phone sprite swap on fade not checked in a browser. |
| E4-m2 | `public/break_escape/js/minigames/rfid/rfid-minigame.js:573` (`reviews/10b_R1.md:39`, `:219`, `:278`) | minor | DEFERRED | `cardOwner` prefers the NPC the card was read from; holder vs owner undecided. |
| E5-m2 | `test/js/unlock-method-payload.test.mjs` (`reviews/10b_R1.md:73`, `:223`) | minor | DEFERRED | No test drives the lockpick, key and NPC sites through `handleUnlock`. |
| E11-m2 | validator and README owner (`reviews/10b_R1.md:132` to `:137`, `:234`) | minor | DEFERRED | An object-valued `submittedVar` cannot live in an ink global; build log says to put it on the P10-X2 README list, and X2 reviews do not mention it. |
| lints-F8 | `scripts/validate_social/triggers.rb:187` (`reviews/lints_R1.md:109`, `:198`, `:211`) | major | **OPEN (browser)** | Door-unlock `connectedRoom` rule fixed; the browser check is owed. |
| lints-F15 | `test/js/validator-social-deduction.test.mjs` (`reviews/lints_R1.md:204`, `:270`) | major (test gap) | DEFERRED | No case for a `timer` route (no small fixture has one). |
| lints-X21 residual | `scenarios/test_social_deduction_b/ink/ded_b_security_manager.ink:42-45`; `showcase_deduction_channels/ink/sc6_handler.ink:75-78`; `test_social_deduction_a/ink/ded_a_handler.ink:61-67` (`reviews/lints_extra.md:67`) | major | OPEN | DL40 still warns: the B `name_*` knots and SC6 `ref_*` knots need a confirm step and bridge changes; A `key_seen` is a deliberate instant choice. |
| milestone-R2-2 | `scripts/scenario-schema.json:1176-1183`; `DED/PLAN_OWNER_QUEUE.md:24` (`reviews/milestone1_R1.md:318`) | minor | OPEN (queue) | The action `item` `not` is not on the invariant-9 list (the queue line names only `check_action_keys` and dialoguelint). The `remove_world_item` enum gap is recorded as fixed by lint X15 in `reviews/lints_extra.md:49`. |
| milestone-F5 | `test/controllers/break_escape/deduction_routes_test.rb` `case_config`, support block (`reviews/milestone1_R1.md:199`) | minor | PARTLY | The loose case shape is not checked against the schema. |
| EQ19-R2-1 | `public/break_escape/js/systems/deduction-runtime.js:210` to `:219` (`reviews/EQ19_EQ16_R1.md:175`) | minor | OPEN | A legitimate fade then an earn clears the "(recovered)" label in the session; fix (server `fadedEarned`) not recorded. |
| EQ19-R2-2 | `test/js/social-deduction-runtime-events.test.mjs:537` (`reviews/EQ19_EQ16_R1.md:192`) | nit | OPEN | Missing tamper-accepted-then-earned case. |
| EQ19-R1-nit3 | `test/models/break_escape/npc_carry_sources_test.rb:194` (`reviews/EQ19_EQ16_R1.md:120`) | nit | OPEN | No case where `where.itemId` names a real lock key. |
| EQ13-m1 | `test/controllers/break_escape/deduction_flag_reward_test.rb` (`reviews/EQ13_R1.md:71`) | minor | OPEN | No test for repeat submit, after close or after disclosure, or claim-first. |
| EQ13-m2 | `test/js/api-client-unlock-fact.test.mjs` (`reviews/EQ13_R1.md:74`) | minor | OPEN | No JS test of the `grant_facts` reward filter. |
| EQ13-m3 | `public/break_escape/js/systems/social-intel.js:226` to `:238` (`reviews/EQ13_R1.md:75`) | minor | OPEN | Lost answer leaves `se_intel_<cell>` unset; no heal on `game_loaded`. |
| container-R1 | `container-minigame.js:1993` to `:1997`; `test/js/container-items-keyboard.test.mjs:135` to `:143` (`reviews/container_click_R1.md:16` to `:18`) | minor (x3) | OPEN | Double click event; test gap; comment wording. No outcome recorded (build log says "ship"). |
| skeleton-m2 | `test/models/break_escape/deduction_bootstrap_test.rb` (`reviews/skeleton_fix_R1.md:105`) | minor | OPEN | Whole skeleton-map assertion not added. |
| W1-optional | `scripts/validate_scenario.rb` `check_action_keys` (`reviews/W1_R3.md:58`) | minor | OPEN (optional) | Authored `route` key error not added. |
| W2C-2-note | plan fold (`reviews/W2_client_R1.md:45`) | minor | OPEN (plan) | Record that non-deduction SE scenarios now bind `se_influence` in ordinary chats. |
| W2-server-N4 | `test/fixtures/deduction_w2/sync_state.json`, `test/support/deduction_t5.rb:101` (`reviews/W2_server_R2.md:102`) | nit | OPEN | Sync golden is `{success:true}`; a `deduction_*` name is not asserted. |
| W0-AP-3 | `DED/APPROVAL_LOG.md` (AP-3) (`reviews/W0_fold_R1.md:7`) | blocker (held) | **OPEN (user)** | P10-OT (offline credits title in `public/break_escape/js/music/conclude-mission.js:23`, `:103`, `:111`) is held until the user approves. |
| build-C-board-mode | `scenarios/test_social_deduction_c/scenario.json.erb` (`DED/DEDUCTION_BUILD_LOG.md:327`) | decision | **OPEN (user)** | A lint agent committed the fixture C board-mode change that a commit had been denied. Reported; revert on request. |
| build-P10-BL | `DED/DEDUCTION_BUILD_LOG.md:368` | wave 5 | **OPEN (no record)** | Blind playtests P10-BL (A and D, careful and hasty) and P10-Q are not in any review file. |
| build-C-newcomer | `DED/DEDUCTION_BUILD_LOG.md:362` | wave 4 | OPEN | Newcomer re-run "in progress" after fixture C fixes `fd1975a6f` and `9aa7db2b5`. |
| SC1-m2 | `scenarios/showcase_deduction_board/ink/sc1_inspector.ink:101` to `:102` (`showcase/reviews/SC1_R1.md:197`, `SC1_R2`/`R3`) | minor | OPEN (engine) | Car arrival is immediate after "Yes. Come now."; needs an engine delay. |
| SC1-m3 | `scenarios/showcase_deduction_board/scenario.json.erb` keypad (3,2) (`showcase/reviews/SC1_R1.md:196`, `:204`) | minor | OPEN | Keypad screenshot check owed. |
| SC2-live | `scenarios/showcase_deduction_verdicts` (`showcase/reviews/SC2_R1.md:366` to `:367`) | check | OPEN | One live timing run owed (estimate 10 to 13 minutes; sheet counts 24 then 25). |
| SC5-m9 | port-map arc (`showcase/reviews/SC5_R1.md:153`, `:278`) | minor | OPEN | Screenshot of the curved arc owed. |
| SC6-N1 | `scenarios/showcase_deduction_channels`: `mail-bridge.js:402` to `:470`, `mail-data.js:63` to `:70` (`showcase/reviews/SC6_R1.md:345`) | minor | OPEN | A send after the landing still reads as delivered. Preferred engine fix (`hiddenBy`) not applied; accepted-limit line not recorded. |
| SC6-N2 | `scenarios/showcase_deduction_channels/scenario.json.erb:618` to `:660` (`SC6_R1.md:363`) | minor | OPEN | Console rows red and green beside a person's name. |
| SC6-N3 | `scenarios/showcase_deduction_channels/ink/sc6_designer.ink:28` (`SC6_R1.md:371`) | minor | OPEN | Reyes's "I don't count my emails" is the only email line. |
| X2-plumbing | `README_scenario_design.md` (`reviews/X2_R1.md:228`) | nit | OPEN | "Plumbing" heading move and release-example trim not done (suggestions). |
| SHOWCASE-engine | `lib/break_escape/deduction_routes.rb` `writes_global?` 290 and `room_of` 197 (`showcase/reviews/SHOWCASE_R1.md:1446`) | minor | OPEN (later) | Teach `writes_global?` the `onRead`, tab `onView`, `stateWrites.onMatched` and record `onOpen` shapes, or make DL30 error on a nil room. |
| SHOWCASE-§11-5 | plan §11 point 5 (`SHOWCASE_R1.md:1447`) | minor | OPEN (content, user) | Eldritch society names are placeholders. |
| SHOWCASE-§11-6 | plan §11 point 6 (`SHOWCASE_R1.md:1447`) | none | RECORDED | E8 skipped to backlog (build log `:287`). |

### 2.2 Fixed, or decided, without a confirming round

| Id | Where fixed | Note |
|---|---|---|
| KA blind-playtest fix (`SANCTUM_MIN_CLUES` 8, "Where do I start?") | `ded_a_handler.ink` (`reviews/KA_R1.md:711`) | No later blind run recorded. |
| KA-R4-1 (major) | plan amended (`PLAN_OWNER_QUEUE.md`), `reviews/KA_R1.md:663` | DECIDED: post-archive favour timing accepted. |
| KB-R2-1 (minor) | commit `7e643971a` (`reviews/KB_R1.md:212`) | Fixed; no round after. |
| KC-N5, KC-N6 (minor) | `scenarios/test_social_deduction_c/scenario.json.erb:425`, `:578` (`reviews/KC_R1.md:371`) | Fixed by the orchestrator. |
| KD-R3-1 to R3-4 (minor) | commit `48257e5e8` (`reviews/KD_R1.md:246`) | Loop closed after round 3; no further round. |
| 10b N1 to N4 (minor) | commit `2856e5e81` (`reviews/10b_R1.md:329`) | Tests added after round 2. |
| 10b E5-m1 (`apply-actions.js:366` `method:'action'`) | commit `29a3dd952` (build log `:304`) | Closed after round 2. |
| lints N1 (DL16 opener sets its own global) and N2 | `triggers.rb` `build_openers`/`sets_only?`; `validator-social-schema.test.mjs` (`reviews/lints_R1.md:315`) | Fixed; no round after. |
| milestone-R2-1 (EQ5 Node fallback) | commit `870de3c1a` (build log `:340`) | Fixed. |
| EQ19-R1 minors 1 to 3 | commit `1785c35d4` (`reviews/EQ19_EQ16_R1.md:142`) | Round 2 checked the fade fix; minors 2 and 3 pinned by reasoning. |
| W0R2-1 (major, concluded-mission Finish retry) and W0R2-2 to 9 | plan text, 2026-12-02 (`reviews/W0_fold_R2.md:33`) | Plan edits; wave 1 code follow-ups `2ae534573`, `0fe2e646b`. |
| W1-R3-1 | plan §6.2 `saved` shape (`reviews/W1_R3.md:66`) | Plan text. |
| W2-client-R3-1 to R3-4 | fixer's outcome (`reviews/W2_client_R3.md:95` to `:98`) | Commit `6899621aa` checked by no later round. |
| W2-server-N1, N3 | `25051d12a`; plan text (`reviews/W2_server_R2.md:129`) | Fixed; no round after. |
| X2 part 2 M1 to M3, m1 to m6 | `README_scenario_design.md`, `0ccde2c06` (`reviews/X2_R1.md:219` to `:228`) | Applied; M3 reworded to match the code (sprite rule). No round after. |
| SC1 R3-m1 to m4 | `scenarios/showcase_deduction_board` (`showcase/reviews/SC1_R1.md:478`) | No round after. |
| SC2 R3-T1 to T4 (T2 changed count to 25) | `a7d41ce63` and the ink (`showcase/reviews/SC2_R1.md:478` to `:492`) | No round after. |
| SC3 R3-1 | `075c46101` (`showcase/reviews/SC3_R1.md:401`) | No round after. |
| SC4 R2 n1, n2 | `8f8e2c366` (`showcase/reviews/SC4_R1.md:336`) | No round after. |
| SC5 R2 n1 to n5 | `c94593f55`, E15 `81b80dc6f` (`showcase/reviews/SC5_R1.md:355` to `:361`) | No round after. |
| SHOWCASE_R1 R5 (SR5-1 major, SR5-2 to 6) | plan rev 5 final pass (`showcase/reviews/SHOWCASE_R1.md:380` to `:388`) | Plan text only; data and code checked by each showcase review. |
| mixer_n1 minors (3) | `d7825bc89` follow-ups (`reviews/mixer_n1_R1.md:46` to `:50`) | Fixed; no round after. |
| skeleton_fix m1 to m5 (except m2 extra) | `f9f71df4a`, `f8cbb8e50`, `4a03996ac` (`reviews/skeleton_fix_R1.md:97` to `:104`) | Fixed; no round after. |
| 10b R2 items closed by P10-W | `cd4fe4aee` closes W2C-8 (build log `:290`) | Closed. |
| W2C-7 (finishEnds in bootstrap) | server m5, `25051d12a` (`reviews/W2_server_R1.md:148`) | Closed. |

### 2.3 Resolved, with the finding's status recorded as fixed and confirmed

Waves 0 to 2 code reviews (W1_R1 to R3, W2_client_R1 to R3, W2_server_R1 to R2), the EQ13 and EQ19 deltas, the lints loop (R1 and R2), X1, and fixture A to D loops all closed with a clean round. Details are in section 3 and the file list.

---

## 3. Engine questions (ENGINE_QUESTIONS.md, EQ1 to EQ19)

| EQ | Question | Decision | Implemented at | Status |
|---|---|---|---|---|
| EQ1 | onEarn after close | Engine guard. After disclosure record `g:<cell>` and run nothing; closed with retry due, hold the list and run it on reopen | `deduction_case.rb:73` (`earn_cells!`), `:95` (`run_on_earn!`), `:439` to `:440` (retry runs held lists); commit `382038381`; DL36 warns on unguarded readers (`deduction.rb:3399`) | Fixed |
| EQ2 | Wrong-call counting for missed guilty | Not for v1 | none | Decided, not built |
| EQ3 | Skeleton read `slot` from the fact | Read the slot from the clue table | `deduction_case.rb:213` (`deduction_skeleton`); commits `f9f71df4a`, `f8cbb8e50`, `1631fe1b9`; test `deduction_skeleton_test.rb` | Fixed |
| EQ4 | Forum signature feedback | Fixed | commit `e8abf5f60`; `osint-browser-minigame.js:915` to `:921` (one push per block) | Fixed |
| EQ5 | `run-suite.sh` Node default | Fall back to `command -v node`, then reject Node below 18 | `tools/playtest/se/run-suite.sh:17`; commits `47b9e47ef`, `870de3c1a` | Fixed |
| EQ6 | Pending cell toast | Answer: no change; toast on the server answer | `deduction-runtime.js` `grantEntries` (about 413 to 433, as cited) | Answered |
| EQ7 | Assertion count fell 4870 to 4842 | No lost coverage; file list recorded | build log and milestone outcomes; count 256 runs at `382038381` | Closed |
| EQ8 | NPC unlock of an end-game room not gated on close | No engine change; lint instead | `scripts/validate_social/deduction.rb` `dl35` (`:3378`), lint X12 | Fixed by lint |
| EQ9 | Ink global not re-synced mid-talk | Fixture workaround; engine via BE0 | `ded_b_tomas` `~ b_heard_alarm = true` (`2d96b85b8`); engine `T511` (main `9b867cb52`, build log `:352`) | Fixed |
| EQ10 | Phone reopen loses the thread | BE0 fix agent | `ink-minigame-launch.js` `chatReopenParams`; BE0 `T511` on main, not on this branch | Fixed on main |
| EQ11 | Duplicate "Noted" toast | No repro; optional dedupe | none | OPEN |
| EQ12 | Reload spawns at start room | Engine-wide, not deduction; `resumeSpawn` optional | none | Answered, optional not done |
| EQ13 | `flagRewards` `grant_facts` | Server branch: flag reward earns its facts | `games_controller.rb:4546` (`process_flag_rewards`), `:4576` to `:4584`; `earned_facts.rb:97`; commits `2d69b1d74`, `cf890ddfb`; `deduction_flag_reward_test.rb` | Fixed (minors open, see 2.1) |
| EQ14 | `getState().decidable` misleads | Open | `deduction-runtime.js:655` (`getState`) | OPEN |
| EQ15 | Log filter marks every row | Open, check main | `log-filter-minigame.js:679` to `:682` | OPEN |
| EQ16 | Trigger `where.itemId` makes an item non-carriable | Skip top-level `triggers` where blocks in lock references | `game.rb:1506` (`lock_referenced_object_ids`), `:1509` to `:1515`; commit `ae796b792`; `npc_carry_sources_test.rb` | Fixed |
| EQ17 | Server refuses carry of `revealOnGlobal` items | BE0: refusal is deliberate; design around | BE0 `T514` `ebdf8753c` (build log `:366`); server refusal at `game.rb:1547` (as cited) | Decided, design-around stays |
| EQ18 | "THREAT SCAN COMPLETE" on loss; toast cap | Open | `credits-theme.js:121`; `notifications.js:723` | OPEN |
| EQ19 | Reveal carries only earned cells | Reveal every cell after disclosure | `deduction_case.rb:159` (`deduction_cell_entries(..., all: true)`), `:269`; commit `ae796b792`; JS test `social-deduction-board-model.test.mjs` "EQ19" | Fixed |

---

## 4. Invariants (plan 4.10) and T-tests

### 4.1 Invariants

| # | Statement (short) | Proof (file:line) |
|---|---|---|
| 1 | No switch: no listener, `window` key, global write, DOM or `import()` | `test/js/social-deduction-runtime.test.mjs:168` (T2); `test/js/social-scenario-triggers.test.mjs:66`, `:85` (T2, triggers); T9 gate pin `social-deduction-runtime.test.mjs:195` (lifts the two `core/game.js` install lines); `test/js/social-deduction-runtime-hunks.test.mjs` (inventory non-case spy) |
| 2 | Import does nothing | `social-deduction-runtime.test.mjs:46` (T3); `social-scenario-triggers.test.mjs:24` (T3) |
| 3 | CSS scoped or loaded by the board only | `test/js/social-deduction-board.test.mjs:543` (T6) |
| 4 | Every new action type and ink tag has a unique name; `remove_item` form unchanged | `test/js/action-key-table.test.mjs:118` to `:127` (pins `grant_fact` required key; drives `check_action_keys`); T1 grep (build log B0 and C1, done by orchestrator, no repo test) |
| 5 | Shared functions keep their behaviour without new inputs | `test/js/social-deduction-runtime-hunks.test.mjs:136` (T4 guard); `forced-minigame-guard.test.mjs` unchanged and green (plan T4) |
| 6 | Server byte-identical without a case | `test/controllers/break_escape/deduction_routes_test.rb:64` to `:116` (T5 goldens, `DeductionT5.w2_golden`); `test/support/deduction_t5.rb:13` (module); `test/fixtures/deduction_w2/*.json` (W2 goldens); `deduction_routes_test.rb:193` to `:196` (404 `no case` for the four routes) |
| 7 | Nothing written to player state without a switch | `social-deduction-runtime.test.mjs:168` (T2 with saved game); build-log corpus diff (T7) |
| 8 | Validator unchanged for scenarios without the keys | `test/js/validator-social-deduction.test.mjs` case "invariant 8 edges" (about `:1166`, `triggers: []` gives `[]`); corpus diff over 230 to 238 scenarios, 0 diffs (build log `:191`, `:200`, `:318`, `:360`) |
| 9 | Engine-wide changes limited to the list | Each change has a test or a corpus diff: X9 (`test/js/dialoguelint.test.mjs` 'X9'), X2 `validator-schema-known-keys.test.mjs`, X12 to X16 `validator-social-deduction.test.mjs` (lints_extra outcomes); P10-OT held (AP-3) |
| 10 | No hidden truth before disclosure | `test/controllers/break_escape/deduction_routes_test.rb:269` and `:270` (no reveal, no facts, reveal-now); `:285` (strict loss); `:489` and `:492` (no reveal before disclosure; unearned cell absent); `:493` to `:500` (earned fade is read-only); `test/js/social-deduction-runtime.test.mjs:651` (T10 spy on `truth`, `grade`, `gradeVerdict`, `settlingFacts`, `deciders`); Rails room, container and parity tests `test/controllers/break_escape/deduction_room_requests_test.rb`, `deduction_room_data_test.rb`, `deduction_parity_test.rb`, `deduction_bootstrap_test.rb` |

### 4.2 T-tests (plan 4.10 table)

| T | Where proven |
|---|---|
| T0 baseline | Build log `:124` to `:136` (validator, dialoguelint, train check, SE subset) |
| T1 grep | Build log `:126`; `remove_item` form only (7 uses) |
| T2 | `social-deduction-runtime.test.mjs:168`; `social-scenario-triggers.test.mjs:66`, `:85` |
| T3 | `social-deduction-runtime.test.mjs:46`; `social-scenario-triggers.test.mjs:24` |
| T4 | `social-deduction-runtime-hunks.test.mjs:136`; action key table test `:118` |
| T5 | `deduction_routes_test.rb:64` to `:116`; `test/support/deduction_t5.rb`; `:193` |
| T6 | `social-deduction-board.test.mjs:543` |
| T7 | Corpus diff method (build log `:318`); not a repo test |
| T8 | Full suites and train check (build log `:349`, `:354`, `:360`, `:365`) |
| T9 | `social-deduction-runtime.test.mjs:195` |
| T10 | As invariant 10 above; `social-deduction-runtime.test.mjs:651` |

---

## 5. Fixtures and showcases

Fixtures (`scenarios/test_social_deduction_{a,b,c,d}`) and showcases (`scenarios/showcase_deduction_*`). Each has a case sheet under `DED/showcase/cases/` (showcases) or the plan section 9 (fixtures).

### 5.1 Fixtures

- **A (`test_social_deduction_a`, "Open evening", plan 9.2).** Five guests (Okafor guilty, Venn clear, Marsh guilty, Ishikawa clear, Delacroix clear) and HaX's hub. Demonstrates favours and helper parity, the archive and sanctum gates, the close-after guard (`deduction_closed`), and the one-place and DL8 rules.
- **B (`test_social_deduction_b`, "Night shift", plan 9.1).** Four suspects (Okoro guilty; Haddad, Morgan and Lindqvist clear) and an HR cabinet. Demonstrates the influence and wary loop, the gift route (`#give_item`), the code always recoverable from Tomás, and the phone opener.
- **C (`test_social_deduction_c`, "Safe house", plan 9.3).** Three contacts (Ahmed, Baptiste, Novak guilty) with the keycard revoke stake. Demonstrates the charged `press` question for all three, the bedroom trigger, the garage door log, and the lock-comms once-only warning.
- **D (`test_social_deduction_d`, "The night train", strict, plan 9.4).** Five passengers (Sato, de Vries, Volkov guilty; Chen, Mensah clear), a guard, a steward and a conductor. Demonstrates the strict loss, the staged reveal across cars, fade variants and the phone's `spriteVariants`, a tamper, and the knockout-counts-as-a-call warning. Its stops and the `mission_failed` path are covered by the bridges `deduction-d` (T0-D) and `deduction-d-fail` (build log `:351`).

### 5.2 Showcases

- **SC1 `showcase_deduction_board`, "The Last Course".** Four guests; the aha is pigeonhole plus the garden photo; Ashdown's kind word; the print and tablet; the keypad log. Demonstrates DL8 and the count rule, and a debrief place from an authored `place`.
- **SC2 `showcase_deduction_verdicts`, "Lamplight".** Verdict channels (accuse, vouch, act, ko, close) and rite and seal triggers on `deduction_closed`; `wrong_guilty` escalation. Demonstrates "Not yet" first, the lantern with seal counts, and the critical-path budget (24, then 25 with the flyer).
- **SC3 `showcase_deduction_favours`, "Hot Desk".** Favours with reward and backfire; a shared forum handle on two desks; the parcel book and scanner recovery after a torn page. Demonstrates the handle aha, a guilty favour's cost, and an OSINT second route.
- **SC4 `showcase_deduction_tamper`, "The Vigil".** Tamper chain: two bells (timers on `deduction_closed`), a third bell, a chalice twin with `remove_world_item`, shredder and backup recoveries. Demonstrates `onRead` cell triggers, a PIN safe that holds the backup stick, and stall-bell verdicts.
- **SC5 `showcase_deduction_kit`, "Access Review".** Kit: RFID clone, lockpick, BLE asset tracker, log filter and forensic `onView`, mixer `onMatched` with `skipFinalTrace`, network segmentation sign-offs. Demonstrates the clone and log-tampering lessons, and the Wi-Fi access-list control.
- **SC6 `showcase_deduction_channels`, "Referral".** Awareness simulation through a mail lure, with a signed scope (RoE), concern form, HaX's referral list, review form and outbox. Demonstrates a visit as evidence only where the purpose allows, held drafts, and the "No further action" verdict nouns.

Critical-path counts (from the reviews): SC1 about 17; SC2 24 then 25 with the flyer (R3 T2); SC3 14 (verify-first 10); SC4 18 with 24 to 25 with both recoveries (`SC4_R1.md:201` and `SHOWCASE_R1.md:592` differ); SC5 19 (23 with recovery); SC6 25 (26 with the console).

---

## 6. Hot spots

Command (run on `build/deduction`, output as given; counts are commits touching each path, including build and review commits, not fix commits only):

```
git log --format= --name-only origin/main..HEAD | sort | uniq -c | sort -rn | head -25
```

```
      7 test/js/validator-social-deduction.test.mjs
      7 DED/showcase/reviews/SC2_R1.md
      6 scripts/validate_social/deduction.rb
      6 scenarios/showcase_deduction_favours/ink/sc3_developer.json
      6 scenarios/showcase_deduction_favours/ink/sc3_developer.ink
      6 DED/showcase/reviews/SC3_R1.md
      6 DED/showcase/reviews/SC1_R1.md
      6 DED/DEDUCTION_BUILD_LOG.md
      5 scenarios/showcase_deduction_verdicts/ink/sc2_curator.ink
      5 scenarios/showcase_deduction_kit/ink/sc5_facilities.json
      5 scenarios/showcase_deduction_kit/ink/sc5_facilities.ink
      5 scenarios/showcase_deduction_favours/ink/sc3_manager.json
      5 scenarios/showcase_deduction_favours/ink/sc3_manager.ink
      5 scenarios/showcase_deduction_favours/ink/sc3_courier.json
      5 scenarios/showcase_deduction_favours/ink/sc3_courier.ink
      5 DED/showcase/cases/SC2_CASE_SHEET.md
      4 scenarios/showcase_deduction_verdicts/scenario.json.erb
      4 scenarios/showcase_deduction_verdicts/ink/sc2_hax.json
      4 scenarios/showcase_deduction_verdicts/ink/sc2_hax.ink
      4 scenarios/showcase_deduction_verdicts/ink/sc2_curator.json
      4 scenarios/showcase_deduction_tamper/scenario.json.erb
      4 scenarios/showcase_deduction_tamper/ink/sc4_ringer.json
      4 scenarios/showcase_deduction_tamper/ink/sc4_ringer.ink
      4 scenarios/showcase_deduction_kit/scenario.json.erb
      4 scenarios/showcase_deduction_favours/scenario.json.erb
```

Where `DED` stands for `planning_notes/phishing_and_social_engineering/deduction`. Note: `origin/main..HEAD` resolved (93 commits). Real fix-commit hot spots need a narrower filter (for example `git log --grep='review R'`), not run here.

Reading of the hot spots *(inferred)*: the validator's DL file and its tests, the showcase favours and kit scenarios (SC3 and SC5), and the SC2 verdict scenario are the files touched by the most separate commits. The per-file counts include review and build-log commits.

---

## 7. Caveats for the reader

- The branch is 93 commits ahead of `origin/main` and holds the fixture and showcase data; the BE0 train and `origin/vm/deduction-slice2` contain copies (build log `:361`).
- Items marked FIXED-UNCONFIRMED in section 2.2 were not re-reviewed; the P10-R2 reviewer should spot-check them first.
- No browser checks were run for this digest. Items marked "owed" or "not live" in section 2 are unverified in play.
- Review files referenced here are under `DED/reviews/` and `DED/showcase/reviews/`. The fixture and showcase sheets are under `DED/showcase/cases/` (showcases). Fixture sheets are plan section 9.
