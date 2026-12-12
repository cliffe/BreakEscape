# Deduction plan: review history

This file records how `DEDUCTION_IMPLEMENTATION_PLAN.md` was reviewed and changed. The plan itself states
only the current design and build plan and does not cite the rounds or finding ids below. Section numbers
here ("§5.5") point into the plan; the ids (R1D-n, DR-n and so on) point into the review files named under
each round. Until 2026-11-26 this log was the plan's own §14.

## Review log

Each round is a fresh read-only Opus reviewer who verifies claims against the code with file:line;
findings are fixed, withdrawn with a reason, or deferred with a reason. Each round lists its own review
files: round 1 `deduction/REVIEW_R1_ENGINE.md`, `REVIEW_R1_DESIGN.md`, `REVIEW_R1_INTEGRATION.md`; rounds 2
to 4 the `REVIEW_R2_*`, `REVIEW_R3_*` and `REVIEW_R4_*` files named under their headings; round R5
`REVIEW_R5_CONSOLIDATED.md`; round R6 the `REVIEW_R6_*` files and `deduction/integration/`; round R7 the
`REVIEW_R7_*` files; round R8 the `REVIEW_R8_*` files; round R9 `REVIEW_R9.md`; stage M1 of the main
resync `DRIFT_2026-11.md`, `minigames/CATALOGUE.md` §4 and `DECISIONS_PENDING.md` round 3 (a fold, not a
review round; its own block at the end).

| Round | Reviewer | Blockers | Majors | Minors | Outcome |
|---|---|---|---|---|---|
| 1 | Engine feasibility | 0 | 8 | 10 | 18 fixed, 0 withdrawn, 0 deferred |
| 1 | Design and player experience | 1 | 14 | 13 | 27 fixed, 0 withdrawn, 1 deferred |
| 1 | Integration, tests, validator | 1 | 7 | 15 | 23 fixed, 0 withdrawn, 0 deferred |

Every finding was checked against the code before acting; none was found wrong. The planner applied the
orchestrator's ten decisions on round 1 without overruling any.

### Round 1 outcomes

| Id | Sev | Outcome | Where |
|---|---|---|---|
| R1E-1 | major | fixed: `#grant_fact` loads `apply-actions.js` with `import()`; no top-level import in `chat-helpers.js`; the three copying tests named and kept green | §5 loading rule, §5.3, §10.1 P10-G, §11.2 |
| R1E-2 | major | fixed: the board's deduction branch loads with `import()`; the four board tests unchanged; P10-H split into H1 and H2 | §5.9, §10.1, §10.2, §11.4 |
| R1E-3 | major | fixed: `solvedTask` completed only when every call is right, skipped otherwise; no success task on a lost case; no end card to double up | §4.1, §5.4, §5.5 "Endings", §9.4 |
| R1E-4 | major | fixed: every close-time action and task runs from the debrief's Finish; risk 3's fallback is now the design | §5.5, §12 |
| R1E-5 | major | fixed: globals written, then `syncConfirmed`, then tasks, at close and at Finish; DL22 warns on conclusion gates | §5.5, §8 DL22 |
| R1E-6 | major | fixed: `reveal_hostiles` defers the hostile turn until the room loads, with a persisted pending list; P10-F1 checks both paths | §5.7, §4.5, §12 risk 1 |
| R1E-7 | major | fixed: suspects and the guard are NPCs in a room's `npcs`; DL1 rejects top-level `phoneNPCs` | §4.1, §8 DL1, §9.4 |
| R1E-8 | major | (superseded in round R5: R5-5 replaced `shownInPlace` with `openDebrief()` and the board's `showView` hook) fixed: `openDebrief({ shownInPlace })`, one launch at a time; Close on the debrief acts as Finish | §5.5, §6.1, §6.6, §6.7 |
| R1E-9 | minor | fixed by removal: no fail replay; the debrief reopens on `game_loaded` when pending | §5.4, §5.5 |
| R1E-10 | minor | fixed by removal: `fail_mission` shows no end card | §5.4 |
| R1E-11 | minor | fixed: per-trigger re-entrancy flag; the fired write uses `deferEmit`; DL16 warns on self-emitting `once: false` | §5.2, §8 DL16, §11.3 |
| R1E-12 | minor | fixed: DL14 rejects `remove_item` on a key; no fixture removes a key | §5.4, §8 DL14 |
| R1E-13 | minor | fixed: `lose_ally` also sets the NPC hidden, which applies when it registers | §5.4 |
| R1E-14 | minor | (superseded in round 2: R2E-4 widened the reconcile) fixed: KO reconcile on `game_loaded` | §5.5 |
| R1E-15 | minor | fixed: trigger conditions use `utils/global-condition.js`; `npc-manager.js` untouched | §4.6, §5.2, §10.3 |
| R1E-16 | minor | fixed: `--strict-social` also fails a triggers-only scenario on a `TRIGGERS` error | §5.10, §11.5 |
| R1E-17 | minor | fixed: the Rails reason dropped | §5.8 |
| R1E-18 | minor | (superseded in round 2: R2E-12 corrected these pointers again) fixed: pointers corrected (`:429`, `:55`, `:627-676`, `:645-651`) | §4.4, §5.3, §6.4 |
| R1D-1 | blocker | fixed: fixture C rebuilt (Novak in the locked office, no lounge route for her alibi or trip, a second hidden kit cell for Baptiste); hand check shows 0 decided, 3 open | §9.3 |
| R1D-2 | major | fixed: favours are real errands with a `room`; Marsh's phone is in the locked cloakroom; DL8 places the favour there | §3.4, §4.1, §7.3, §8, §9.2 |
| R1D-3 | major | fixed: the pigeonhole step for `has` and `markedAtLeast` in both specs and the conformance file; briefs may not state a guilty count (DL10) | §3.1, §4.3, §5.1, §8 DL10, §11.1 |
| R1D-4 | major | fixed: count lines show "found"; the debrief's count-elimination line is standard | §3.7, §6.3, §6.7 |
| R1D-5 | major | (superseded in rounds 2 and 3: the coats, escalation at 2 and 3, R2D-10, R3D-14) fixed: every wrong accusation in A closes the intern, a second reveals the doorman; DL9 warns when an innocent's wrong call changes nothing | §3.9, §8 DL9, §9.2 |
| R1D-6 | major | fixed: `costly` needs a gate reader; B is now `light`; DL9(b) errors on a cost global no gate reads | §3.9, §4.9, §8 DL9 |
| R1D-7 | major | fixed: `decidedAtVerdict` recorded; "You already held what settled it" with the broken clause; no-blame line by case | §3.10, §4.5, §5.1, §6.3, §6.7 |
| R1D-8 | major | fixed: marks and reasons shown in the debrief; "Not named"; reasoned clears counted | §3.10, §6.2, §6.7 |
| R1D-9 | major | (superseded in round 2: R2D-17 leaves out rooms beyond the close) fixed: DL6 leaves out KO-only routes and warns when only a KO decides; close is now by warned route, so no room lies beyond a close trigger | §8 DL6 |
| R1D-10 | major | fixed: the choice comes from a camera sighting, only while Okafor has no verdict, and uses `#verdict:accuse:<suspect>`; DL12 checks suspect-named tags | §3.5, §7.8, §8 DL12, §9.2 |
| R1D-11 | major | fixed: warned close only, no auto-close (`closeHint`); strict loss ends through the debrief and credits, no end card | §3.8, §5.4, §5.5, §7.5, §7.10 |
| R1D-12 | major | fixed: D keeps strict but has the nudge on, stops of two minutes or more with a warning, and `retry` as an option (Q1) | §7.6, §9.4, §13.2 |
| R1D-13 | major | fixed: D's full route table, hand check and DL6 check written | §9.4 |
| R1D-14 | major | fixed: a KO counts under `final`, judged at the call; DL11 errors when attacks are on and `ko` is not allowed | §3.8, §5.5, §5.11, §8 DL11, §9.4 |
| R1D-15 | major | fixed: alibis and trips come from third parties and records; suspects show only visible things | §3.2, §7.1, §9.3 |
| R1D-16 | minor | fixed: the cost is now the keycard HaX revokes, and the `twistNote` says the immediate signal is intended | §9.3 |
| R1D-17 | minor | fixed: the cage-prints route removed from B; a fact's text must read true for every route | §4.2, §4.9 |
| R1D-18 | minor | fixed: one rule (first free, each later 15); Tomás has four topics and reaches `wary` on the third | §3.3, §7.2, §9.1 |
| R1D-19 | minor | fixed: `fez`, `elder sign`, `fade to black` banned; `quest` warned | §3.11, §8 DL15, §11.8 |
| R1D-20 | minor | fixed: accepted as designed; P10-BL records whether the tester read the nudge as a direction | §10.1, §11.6 |
| R1D-21 | minor | fixed: every fixture's cell layout checked; A and D give an innocent an extra cell, C evens the kit; DL21 warns | §3.1, §8 DL21, §9 |
| R1D-22 | minor | deferred: no use case needs two groups; `profiles[].group` reserved | §1, §4.2 |
| R1D-23 | minor | fixed: `deduction_reveal` and the `:clear` tag cut; "cell" defined for authors | §3.1, §5.3, §4.8 |
| R1D-24 | minor | fixed: the smallest settling set, with each clue's place | §5.1, §6.2, §6.7 |
| R1D-25 | minor | fixed: one general favour warning in the brief or from the handler | §3.4, §7.3, §7.9, §9.2 |
| R1D-26 | minor | fixed: the README section tells authors to split at least one slot across per-person sources | §4.8 |
| R1D-27 | minor | fixed: first-punch warning on `npc_attacked:<suspect>` | §3.8, §5.5, §6.3 |
| R1D-28 | minor | fixed: Phase 10 runs alongside the SE work | §1 |
| R1I-1 | blocker | fixed: B's tamper stake removed, `channels` corrected, B re-checked against every lint | §4.9 |
| R1I-2 | major | fixed: one bridge per game, two per fixture, job name equals the file suffix, `JOBS` strings given | §9, §10.1 |
| R1I-3 | major | fixed: Tomás first with four topics, then Lindqvist's gift, then the HR cabinet | §9.1 |
| R1I-4 | major | fixed: `triggers` in `known_top_level`, owned by P10-C1 with the foreign-hunk rule | §5.10, §10.1, §10.3 |
| R1I-5 | major | fixed: strict exit for triggers-only scenarios; `TRIGGERS:` prefix | §5.10, §8, §11.5 |
| R1I-6 | major | fixed: P10-Q0 right after wiring, then the engine commit, before any fixture | §2, §10.1 |
| R1I-7 | major | fixed: P10-X1 covers the SE README, `IMPLEMENTATION_PLAN.md` §1, §2.3, §4, the `00` back-compat sentence; the brief and log pointers are the orchestrator's | §2, §4.8, §10.1, §10.3 |
| R1I-8 | major | fixed: schema cases in `validator-social-schema.test.mjs`; ink-reading lints on a temp `repo_root` after `validator-social-pretext`; folders renamed `social_deduction/`, `social_triggers/` | §8, §10.1, §11.5 |
| R1I-9 | minor | fixed: §2 rule for files with foreign hunks | §2, §10.3 |
| R1I-10 | minor | fixed: §2's model list and §10's column agree | §2, §10.1 |
| R1I-11 | minor | fixed: spikes P10-F1–F4, fixtures P10-K-x, bridges P10-T0-x, playtests P10-T-x | §10 |
| R1I-12 | minor | fixed: lints renamed DL1–DL22 | §8 and throughout |
| R1I-13 | minor | fixed: D fully specified, so P10-A covers all four fixtures; a K packet that moves a clue updates its conformance case | §9.4, §10.1 |
| R1I-14 | minor | fixed: `bin/test-js` and its header cited | §2, §10, §11 |
| R1I-15 | minor | fixed: the grep runs over player-facing strings only | §11.8 |
| R1I-16 | minor | fixed: authoring rule and DL18 warning for fingerprint triggers | §7.7, §8 DL18 |
| R1I-17 | minor | fixed: compile to scratch, then into the fixture's `ink/`; commit both | §2, §7 |
| R1I-18 | minor | fixed: P10-C split into C1 and C2, P10-H into H1 and H2 | §10.1 |
| R1I-19 | minor | fixed: the stub sentence gone; H1 runs after P10-A | §10.1 |
| R1I-20 | minor | fixed: inputs given for every wave, and the `JOBS` strings | §10.1 |
| R1I-21 | minor | fixed: the existing tests each packet must keep green are named | §10.1 |
| R1I-22 | minor | fixed by removal: no fail replay; debrief reopen on `game_loaded` | §5.4, §5.5 |
| R1I-23 | minor | fixed: P10-X1 after wiring, P10-X2 after fixture B; the header says this plan is the contract until X1 lands | header, §10.1 |

### Round 2

Reviews: `deduction/REVIEW_R2_ENGINE.md`, `REVIEW_R2_DESIGN.md`, `REVIEW_R2_INTEGRATION.md`. Every finding
was checked against the code before acting (R2E-1's bootstrap filter at `game.rb:764-793`, R2E-2's
inventory restore at `core/game.js:2198-2201`, R2I-1's timer start and the 600 s job limit, R2I-2's
launch-time viewport, R2D-1's cloakroom pigeonhole by hand); none was found wrong. The user's answers to
Q1–Q4 (2026-10-22) are in §13.1. The orchestrator's ten round-2 decisions were applied without overruling
any.

| Round | Reviewer | Blockers | Majors | Minors | Outcome |
|---|---|---|---|---|---|
| 2 | Engine feasibility | 0 | 1 | 12 | 12 fixed, 0 withdrawn, 1 deferred |
| 2 | Design and player experience | 0 | 8 | 12 | 20 fixed, 0 withdrawn, 0 deferred |
| 2 | Integration, tests, validator | 0 | 3 | 12 | 15 fixed, 0 withdrawn, 0 deferred |

**Round 1 items the reviewers found not closed, now closed:**

| R1 id | Reopened as | Now |
|---|---|---|
| R1E-6 | R2E-1 | `reveal_hostiles` carries `room`; the runtime owns the pending list (§5.5, §5.7, DL14) |
| R1E-14 | R2E-4 | KO reconcile also on `room_entered`, before grading, and on every model build (§5.5) |
| R1D-3 (partly) | R2D-5 | B's report names any number; neutral nouns and brief; DL10 catches "the <noun>" (§4.9, §7.5, §9.1, DL10) |
| R1D-9 (partly) | R2D-17 | DL6's reachable facts leave out rooms beyond the close (§8) |
| R1D-11 (partly) | R2D-9 | Strict cases must be `when: "final"`; no losing verdict closes on its own (§3.8, §5.5, DL9) |
| R1D-12 (partly) | R2D-8, R2D-3 | D's stops can be brought forward; retry is a panel before the debrief (§5.5, §9.4) |
| R1D-18 (partly) | R2D-12 | One order (answer, then cost) and a once-only kind word (§7.2, §9.1) |
| R1I-20 (partly) | R2I-10 | Every wave has inputs; `bridge-5.jsonl` named for reloads (§10.1) |

### Round 2 outcomes

| Id | Sev | Outcome | Where |
|---|---|---|---|
| R2E-1 | major | fixed: `reveal_hostiles { npcs, room }`; `deferHostile`/`resolveHostile` in the runtime; DL14 checks the room and requires `social.deduction`; P10-E's test and P10-F1 use a bootstrap-shaped scenario | §4.5, §5.4, §5.5, §5.7, DL14, §10.1 |
| R2E-2 | minor | fixed: triggers armed on `game_loaded`; DL16 warns on `once: false` with an `item_picked_up` event | §5.2, DL16, §11.3 |
| R2E-3 | minor | fixed: Finish runs `onClose`'s non-task actions last, after every task and after `mission_failed`; DL22 also covers `tasksCompleted` | §5.5, §7.10, DL22 |
| R2E-4 | minor | fixed: `reconcileKOs()` on `game_loaded`, `room_entered`, before grading, on model builds | §5.5, §11.3 |
| R2E-5 | minor | fixed: tasks awaited one at a time through `objectivesManager`, never through `applyActions` | §5.5 |
| R2E-6 | minor | fixed: the debrief opens at once with the sync alongside; a `false` sync still runs the tasks and logs | §5.5 |
| R2E-7 | minor | fixed: retry clears `deduction_closed` and the verdict globals; DL9(f) requires `final` | §5.5, DL9 |
| R2E-8 | minor | fixed: strict cases cannot end on the success screen; other cases keep its text neutral | §5.4, §7.10, DL9, §9.1 |
| R2E-9 | minor | fixed: the runtime alone owns the pending list (`deferHostile`, `resolveHostile`); without it, a deferred reveal is a lint error | §5.5, §5.7, DL14 |
| R2E-10 | minor | fixed: both installers are idempotent (handle on `window`, `uninstall()` first); a "second install" test case | §5.2, §5.5, §11.3 |
| R2E-11 | minor | fixed: the runtime imports `social-intel.js` statically; `doFavour` is async | §5.5, §10.2 |
| R2E-12 | minor | fixed: `:642`, `:660-666`, `:202`; `examine-minigame` in P10-E's list | §5.3, §5.5, §10.1 |
| R2E-13 | minor | deferred: stripping `solution` from the bootstrap is a server change outside Phase 10's owners; the runtime never reads it; filed for the approval log | §5.5, §13.3 |
| R2D-1 | major | fixed: A re-dealt and re-laid; hand check room by room shows the hall and cloakroom leave three open, the archive's passes clear Delacroix, the camera convicts Okafor, the pigeonhole step convicts Marsh only after both rooms; bridges A2/A3 corrected | §9.2 |
| R2D-2 | major | fixed: Marsh's SIM comes only from her favour; the errand room holds none of her evidence; DL14 warns otherwise | §4.1, §9.2, DL14 |
| R2D-3 | major | fixed: retry is opt-in (user), offered on a panel before the debrief, naming nothing, never for a KO or report loss, only under `final` | §3.9, §5.5, §6.3, §6.7 |
| R2D-4 | major | fixed: the credits' title, music and closing card are conditioned on `mission_failed`; DL9 errors when missing, and on strict with a success screen; the lower score is stated (user Q3, Q4) | §3.9, §5.4, §7.10, §9.4, DL9, §13.1 |
| R2D-5 | major | fixed: B's report names one or more then "That's everyone"; "Not an insider"; neutral `briefText`; DL10 catches "the <noun>" | §3.8, §4.9, §7.5, §7.9, §9.1, DL10 |
| R2D-6 | major | fixed: every card has its "Why" (matched clause, threshold count, each failing clause, the absence clue), plus "You had not ruled them out" | §3.10, §6.2, §6.3, §6.7 |
| R2D-7 | major | fixed: DL8 counts doors the start inventory (or an opening-room NPC) opens; C re-laid (Novak's bag in the PIN-locked office, the door log in the garage) and checked room by room | §8, §9.3 |
| R2D-8 | major | fixed: "Wait by the door for the next stop" brings each stop forward; one trigger per stop; timers stay as the upper bound | §9.4 |
| R2D-9 | minor | fixed: strict requires `when: "final"`; the first-punch toast adds the strict line | §3.8, §5.5, DL9 |
| R2D-10 | minor | fixed: a wrong call now loses the cloakroom coats (a later source); Venn gives a code, not a held key; her toast fits any verdict kind | §9.2 |
| R2D-11 | minor | fixed: C escalates at 2 wrong (HaX goes dark, a gated hint) | §9.3 |
| R2D-12 | minor | fixed: answer then cost everywhere; the kind word is once-only | §7.2, §9.1 |
| R2D-13 | minor | fixed: D's witnesses have stated thresholds and a kind word; DL6 warns on a witness budget with no recovery | §9.4, DL6 |
| R2D-14 | minor | fixed: the place is the first route not destroyed | §3.10, §6.2 |
| R2D-15 | minor | fixed: bridges expect "Not named (innocent)" with "Why" lines | §9.1, §9.2, §9.3 |
| R2D-16 | minor | fixed: "you can't come back out to question anyone" | §9.2 |
| R2D-17 | minor | fixed: rooms beyond the close are not reachable for DL6 | §8 |
| R2D-18 | minor | fixed: a fourth no-blame case, "worked out but not named" | §6.3 |
| R2D-19 | minor | fixed: `noBlameLine` dropped; favour items may sit in a container; `retry` kept as opt-in per the user's Q1 answer | §4.1, DL14, §13.1 |
| R2D-20 | minor | fixed: `arkham` warned; real place names from the universe bible | §3.11, DL15 |
| R2I-1 | major | fixed: D's stops are brought forward by the bridges as a player would; only stop 1 waits 120 s, inside 600 s | §9.4, §12 |
| R2I-2 | major | fixed: the 600 px check is its own job, `deduction-b-600`; the rest is jsdom | §9.1, §10.1, §11.6 |
| R2I-3 | major | fixed: P10-B0 records a baseline (board-touching SE jobs, case-file opens in five scenarios incl. m09 and m10); Q0 and Q compare with it | §10.1, §11.8 |
| R2I-4 | minor | fixed: one order, and B1's question order written out | §7.2, §9.1 |
| R2I-5 | minor | fixed: the complaint copy's route room is `b_kitchen` | §4.9 |
| R2I-6 | minor | fixed: the wrong bridge grants all twelve facts and says which lines follow | §9.1 |
| R2I-7 | minor | fixed: P10-C1's schema-test mechanics written out; trigger shape errors fail every run | §5.10, §10.1 |
| R2I-8 | minor | fixed: DL16's explicit action list; `skip_task` is not an action (DL14) | DL14, DL16 |
| R2I-9 | minor | fixed: `social-influence-bar` and `engine-fixes-round3` added; "five" board tests | §5, §5.9, §10.1, §11.4 |
| R2I-10 | minor | fixed: inputs for wave 5; `bridge-5.jsonl` as the reload model | §10.1 |
| R2I-11 | minor | fixed: owners for `conformance.json`, the good fixture and `SUITE_RESULTS.md`; K proofs rerun both evaluator tests | §10.1, §10.3 |
| R2I-12 | minor | fixed: the orchestrator commits the planning docs before wave 0 | §2, §10.1, §10.3 |
| R2I-13 | minor | fixed: the grep runs over the fixtures' scenario and ink only; item 12 excludes the fixtures | §11.7, §11.8 |
| R2I-14 | minor | fixed: P10-U split into U1 and U2; P10-K-A in two checkpoints | §10.1, §10.3 |
| R2I-15 | minor | fixed: each spike names its scenario | §10.1 |

### Round 3

Reviews: `deduction/REVIEW_R3_ENGINE.md`, `REVIEW_R3_DESIGN.md`, `REVIEW_R3_INTEGRATION.md`. Every finding
was checked against the code before acting (the scoring modes in `game.rb` `calculate_task_score` and
`mission.rb` `scoring_mode`; the bootstrap and conclusion paths in `objectives-manager.js:1102-1121` and
`bond-visualiser.js:1498-1524`; the pending-reply denylist in `person-chat-pending-reply.js:10-18`;
the backup recovery's fixed globals at `backup-recovery-minigame.js:336-342`; `card_emulated`'s payload in
`rfid-minigame.js`; the absence of a case-file board in m09 and m10); none was found wrong. The two
blockers are one fault (B's key on the kitchen counter), fixed once. The orchestrator's seven round-3
decisions were applied without overruling any. Round 2's §14 history rows that later rounds changed
are marked "superseded" in place rather than rewritten. AP-2 was appended to `deduction/APPROVAL_LOG.md`
(the loss credits on reload). `DECISIONS_PENDING.md` still says §13.2 holds the questions and describes
retry as a debrief button; it is the orchestrator's file, so it was left as it is (a one-line "answered,
see plan §13.1" header would stop a builder being misled). (Superseded in round 4: the orchestrator has since added a "Settled: §13.1 is
authoritative" header; its first paragraph still names §13.2.)

| Round | Reviewer | Blockers | Majors | Minors | Outcome |
|---|---|---|---|---|---|
| 3 | Engine feasibility | 0 | 2 | 5 | 7 fixed, 0 withdrawn, 0 deferred (plus the integrity notes: §9.5 row, D's `d_last_stop` prose, two stale history rows, all fixed) |
| 3 | Design and player experience | 1 | 5 | 14 | 20 fixed, 0 withdrawn, 0 deferred |
| 3 | Integration, tests, validator | 1 | 1 | 12 | 14 fixed, 0 withdrawn, 0 deferred (plus Part C's eight builder notes: seven fixed in the plan, one, `DECISIONS_PENDING.md`, left to the orchestrator) |

**Round 2 items the reviewers found only partly closed, now closed:** R2D-11 (C's escalation now forces a
warned pull-out and a credits line, R3D-13); R2D-20 (C no longer says "Arkham" to the player, R3D-10);
R2I-15 (the spikes use an untracked spike scenario built for them, R3I-2).

### Round 3 outcomes

| Id | Sev | Outcome | Where |
|---|---|---|---|
| R3E-1 | major | fixed: the score cost holds only under `tasks`; `stakes.scoreLine` (author-stated, DL9(g)); B uses `completion` | §1, §3.9, §4.1, §6.3, §13.1, §13.4, DL9 |
| R3E-2 | major | fixed: a neutral conclusion header (or a non-`safetynet` theme) is required for strict and costly cases; the D-fail reload expects the neutral visualiser with no credits; replaying the loss credits is AP-2 | §5.4, §7.10, §9.2–§9.4, DL9(h), APPROVAL_LOG AP-2 |
| R3E-3 | minor | fixed: tasks recorded as they settle (`t:<taskId>`, by status); unsettled tasks stop before step 4 and keep `debriefPending`; a `finishing` flag | §4.5, §5.5, §11.3 |
| R3E-4 | minor | fixed: the view closes the overlay, then calls `finishDebrief()` unawaited; movement disabled until step 4 | §5.5, §6.7, §11.3 |
| R3E-5 | minor | fixed: a reload at the retry panel reopens the panel | §5.5, §11.3 |
| R3E-6 | minor | fixed: the deduction tags are state tags and are flushed; behaviour on close and `pagehide` stated; `deduction_favour` not a slow tag; P10-G tests the flush; the file is read, not edited | §5.3, §10.1, §10.3, §11.2 |
| R3E-7 | minor | fixed: `game.rb` and validator pointers given by anchor (`def skip_task!`, `filtered_scenario_for_bootstrap`, `known_top_level = %w[`, the strict-social exit line) | §1, §5.5, §5.7, §5.10, §10.1 |
| R3D-1 | blocker | (superseded in round 4: R4D-1, see §13.5) fixed: B's server door is a PIN pad whose code is in the HR summary; DL8 says a key in a locked container does not lie in the room; the single-room warning needs two closed rooms; §4.9's hand check redone; the clean fixture gives no error and no warning; B5 updated | §4.9, §8, §9.1 |
| R3D-2 | major | fixed: as R3E-1 | §3.9, §6.3, §13.1, DL9 |
| R3D-3 | major | fixed: the favour-first pigeonhole on Okafor stated; A3 nudges Marsh and Okafor, A4 Delacroix only; A's hand check covers every reachable order | §9.2 |
| R3D-4 | major | fixed: "seize" is an `act` verdict; A allows `act`; "watch her" says she still needs naming | §3.5, §7.8, §9.2 |
| R3D-5 | major | fixed: per-contact `c_waiting_<id>`, any number, one lock; the exit phone locks the comms room before the close; panel and exit phone in the lounge | §9.3 |
| R3D-6 | major | fixed: the exit phone is in the lounge; the office code has a second source after a wrong call; C-wrong opens nothing first to prove there is no softlock | §9.3 |
| R3D-7 | minor | fixed: DL8 treats a code given freely as opening its door; A's code is gated on Venn's coat, so the archive is never open before the cloakroom | §8, §9.2 |
| R3D-8 | minor | fixed: DL6 re-checks with every cost gate set and every `remove_item` applied ("after a wrong call") | §8 |
| R3D-9 | minor | fixed: "a route other than the favour itself" | DL14 |
| R3D-10 | minor | fixed: C says "the quarry site"; clue ids unchanged (R6 renamed the travel ids too: `quarry_trip`, `no_quarry_trip`, L-84) | §9.3 |
| R3D-11 | minor | fixed: DL10 also scans `title`, `closeHint`, `closingLine`; every fixture states its `title` and `verdictNoun`; B's line is "Okoro fitted all three" | §4.9, §7.9, §9, DL10 |
| R3D-12 | minor | fixed: "one wrong or missed call loses the mission"; "A wrong one loses the mission" | §3.8, §6.3, §9.4 |
| R3D-13 | minor | fixed: C's escalation at 2 forces a warned pull-out and a "network scattered" line | §9.3 |
| R3D-14 | minor | fixed: A escalates at 3 (a forced warned close) and the credits name each innocent wrongly accused | §9.2 |
| R3D-15 | minor | fixed: "Names you give me stand"; each name choice says it can't be taken back | §7.5 |
| R3D-16 | minor | fixed: the steward has three clue topics and a kind word | §9.4 |
| R3D-17 | minor | fixed: one name, `a_key_choice` | §7.8, §9.2 |
| R3D-18 | minor | fixed: §9.5 rows re-derived; §5.6 examples rewritten; the two user decisions removed from §13.2; four §14 rows marked superseded | §5.6, §9.5, §13.2, §14 |
| R3D-19 | minor | fixed: Novak's badge clue is granted when the cloned copy is presented at a reader (`card_emulated`), which shows its last use | §8, §9.3 |
| R3D-20 | minor | fixed: retry needs a `wrong_guilty` or `missed_guilty` outcome; "Some of your calls were not right" | §3.9, §5.5, §6.3 |
| R3I-1 | blocker | fixed: as R3D-1 | §4.9, §8, §9.1 |
| R3I-2 | major | fixed: one untracked spike scenario (never committed, deleted after), shaped like the server's copy, holding everything F1, F2 and F4 need | §10.1, §10.3 |
| R3I-3 | minor | fixed: F2 covers the remove-while-open check; P10-E waits for F1 and F2 | §10.1 |
| R3I-4 | minor | fixed: case-file opens in the four scenarios that have one, with lab modes named; m09 and m10 load only | §10.1, §11.8 |
| R3I-5 | minor | fixed: B0 and spikes report; the orchestrator writes the build log and `SUITE_RESULTS.md`; B0's exact command | §10.1, §10.3 |
| R3I-6 | minor | fixed: the strict-social comparison uses the R0 worktree method | §10.1, §11.5 |
| R3I-7 | minor | fixed: every main script covers §11.6's checks; 600 s in every T0 proof; splitting allowed | §9.2–§9.4, §10.1, §11.6 |
| R3I-8 | minor | fixed: stakes-list action types under DL14 | DL14, §11.5 |
| R3I-9 | minor | fixed: as R3E-7 | §5.10, §10.1 |
| R3I-10 | minor | fixed: as R3D-18 | §9.5 |
| R3I-11 | minor | fixed: §3.5 points at §7.8 | §3.5 |
| R3I-12 | minor | fixed: C2a (Sonnet) and C2b (Opus) | §2, §10.1, §10.3 |
| R3I-13 | minor | fixed: `public/break_escape/css/intel-board-deduction.css` | §5.9, §10.1 |
| R3I-14 | minor | fixed: §2 names the new action cases (Opus), the baseline and spikes (Sonnet, F3 Opus) | §2 |

### Round 4

Reviews: `deduction/REVIEW_R4_ENGINE.md`, `REVIEW_R4_DESIGN.md`, `REVIEW_R4_INTEGRATION.md`. Every finding
was checked against the code before acting (the built-in ticker and header defaults in
`music/bond-visualiser.js` and `music/credits-theme.js`, and the `.bv-ticker-inner` and `.bv-title-block h1`
selectors; `BondVisualiser.isOpen()`; `ValidateSocial.check`'s keywords and `Context` fields; the success
screen's movement save and restore; `card_emulated`'s `success` field; `BREAK_ESCAPE_PRUNE` in
`db/seeds.rb`; fixture B's DL6 mutation worked by hand, which the pigeonhole step still decided). None was
found wrong. The orchestrator's seven round-4 decisions were applied without overruling any. Edits were
exact-match replacements only; every touched section was re-grepped afterwards (headings, the DL table's 22
rows, §9's four fixtures, §10's packet rows).

| Round | Reviewer | Blockers | Majors | Minors | Outcome |
|---|---|---|---|---|---|
| 4 | Engine feasibility | 0 | 2 | 7 | 9 fixed, 0 withdrawn, 0 deferred (plus the six integrity lines, all fixed) |
| 4 | Design and player experience | 0 | 5 | 10 | 15 fixed, 0 withdrawn, 0 deferred |
| 4 | Integration, tests, validator | 0 | 2 | 15 | 17 fixed, 0 withdrawn, 0 deferred (plus Part C's builder notes: the seed-prune command, F2's fresh games, B's cabinet code text, X2's dependency, all fixed) |

**Round 3 items the reviewers found only partly closed, now closed:** R3E-2 (the ticker and every credits
header, R4E-1, R4D-5); R3E-3(b) (task actions always collected, R4E-4); R3E-5 (the retry decline, R4E-2);
R3D-1 and R3D-7 (one locked-container rule, B's server code behind Tomás and Lindqvist, R4D-1, R4I-6);
R3D-12 (the last "ends the mission", R4D-6); R3D-13 (`at: "verdict"` and `c_leaving`, R4D-3); R3D-14 (A's
forced close reaches the ending, R4D-2); R3D-18 (§9.5 rows, R4D-7, R4I-15); R3D-19 (the badge read at the
garage, R4D-4).

### Round 4 outcomes

| Id | Sev | Outcome | Where |
|---|---|---|---|
| R4E-1 | major | fixed: DL9(h) requires a neutral conclusion header, a neutral `headerText` on every credits entry, and a neutral `creditsOverlay.ticker` (or `cyber`, whose "COMPLETE" status row is accepted); A, C and D set all three; D-fail, A-out and F3 assert no "MISSION COMPLETE" in header, ticker and credits at conclusion, credits and reload | §5.4, §7.10, DL9(h), §9.2–§9.4, §10.1 F3 |
| R4E-2 | major | fixed: "See the debrief" sets `retryUsed` and awaits the sync before the debrief renders; a reload or a stopped Finish never re-offers the retry | §5.5, §6.7, §11.3 |
| R4E-3 | minor | fixed: `scenario_dir:` on `ValidateSocial.check` and `Context`, passed by P10-C1's third edit in `validate_scenario.rb` | §5.10, §8, DL9(g), §10.1 C1 |
| R4E-4 | minor | fixed: task actions always collected, filtered by `t:<taskId>` only; `taskIndex[id]?.status`; a reload-between-steps test | §5.5, §11.3 |
| R4E-5 | minor | fixed: movement given back synchronously after step 4's actions, to the remembered value; a stub success-screen test | §5.5, §11.3 |
| R4E-6 | minor | fixed: no new tag case awaits (`runtime.grantFact` synchronous; `import().then` without await; close and favour not awaited); a same-tick test | §5.3, §5.5, §11.2 |
| R4E-7 | minor | fixed: F3 runs in the spike scenario, which carries a `bond_visualiser` conclusion aim, a ticker and two credits entries as seeded data; both themes by two seeded runs | §10.1 |
| R4E-8 | minor | fixed: `openDebrief` also waits for `BondVisualiser.isOpen()` to turn false; a test | §5.5, §11.3 |
| R4E-9 | minor | fixed: `inventory.js` cited by anchor | §1, §5.2, §5.4 |
| R4D-1 | major | fixed: one locked-container rule; B's cabinet code given freely by Nair, the server code only by Lindqvist after Tomás's alarm topic; B re-worked for every order | §4.9, §8, §9.1 |
| R4D-2 | major | fixed: `t_a_thrown_out_end` reaches the ending after the forced close; DL12 warns when a close route cannot; `deduction-a-out` bridge | §8 DL12, §9.2, §10.1 |
| R4D-3 | major | fixed: `c_pull_out` `at: "verdict"`; `c_leaving` set first by the exit phone and the pull-out; DL9(i) warns on a late-running cost | §3.9, §8 DL9, §9.3 |
| R4D-4 | major | fixed: Novak's badge is read at the garage's own RFID reader (`success: true`, room `c_garage`); C re-worked for every order | §9.3 |
| R4D-5 | major | fixed: as R4E-1 | §5.4, §7.10, DL9(h), §9 |
| R4D-6 | minor | fixed: "A wrong one loses the mission" in §5.5 | §5.5 |
| R4D-7 | minor | fixed: §9.5 rows for `card_emulated` and `c_waiting_<id>` | §9.5 |
| R4D-8 | minor | fixed: A's states without the coats (H+A, H+F, H+F+A) worked and in the conformance cases | §9.2, §10.1 P10-A |
| R4D-9 | minor | fixed: "Have it taken off her at the door tonight" | §7.8, §9.2 |
| R4D-10 | minor | fixed: C's brief states the profile and only "Trust no one" about the stakes | §9.3 |
| R4D-11 | minor | fixed: "You can't call this back"; the lock is a HaX choice offered only when someone waits | §9.3 |
| R4D-12 | minor | fixed: "You've turned on two of our own" | §9.3 |
| R4D-13 | minor | fixed: D's `briefText` names the missed call; car 4's door text warns of nothing it cannot do | §9.4 |
| R4D-14 | minor | fixed: A's two witnesses' thresholds and budget stated | §9.2 |
| R4D-15 | minor | fixed: DL10 also reads `mission.json`'s description and the ink of NPCs carrying verdict tags or the favour warning | §8 DL10, §4.9 |
| R4I-1 | major | fixed: as R4E-3 | §5.10, §8, §10.1 |
| R4I-2 | major | fixed: DL6's bad case is now two device cells as KO-only routes (Lindqvist undecidable; attacks off, so an error); statuses in `conformance.json`; KO routes count only with attacks on | §8 DL6, §10.1 P10-A |
| R4I-3 | minor | fixed: `Deduction.check` runs DL20 first and returns when the block is missing; the no-`social` case stated out of scope | §8 |
| R4I-4 | minor | fixed: the favour-room warning is C2b's; the simple sets are C2a's | §8, DL14 |
| R4I-5 | minor | fixed: bad cases are one-change mutations of B or named small fixtures (DL17, DL21); co-firing lints listed; DL14 and DL22 cases given; DL11's message corrected; the test passes on "includes the expected message, no others except those listed" | §8, §11.5, §10.3 |
| R4I-6 | minor | fixed: as R4D-1 | §8 |
| R4I-7 | minor | fixed: K-B waits on P10-C2b | §10.1 |
| R4I-8 | minor | fixed: the `Deduction` registration line is C2a's, in both places | §10.1, §10.3 |
| R4I-9 | minor | fixed: §12 says the spike findings are written before wave 1 | §12 |
| R4I-10 | minor | fixed: a split bridge is a second `JOBS` entry starting a fresh game; the `1b`/`3b` chain is not open to T0 packets | §9.2, §10.1, §11.6 |
| R4I-11 | minor | fixed: F1's proof runs §5.7's two sequences by hand | §10.1 |
| R4I-12 | minor | fixed: `hr_summary`'s keys stated; F2 checks a container notes pickup | §9.1, §10.1 |
| R4I-13 | minor | fixed: DL14 and DL16 type checks recurse into `confirm_action.onConfirm` | §8 |
| R4I-14 | minor | fixed: foreign hunks in `scripts/validate_*` copied into the R0 worktree | §11.5 |
| R4I-15 | minor | fixed: as R4D-7, plus the `closeHint` row split | §9.5 |
| R4I-16 | minor | fixed: DL16's `item_picked_up` warning is for `once: false` only | §5.2, §8 DL16 |
| R4I-17 | minor | fixed: X2 after K-D; Q after T-D; the §14 note on `DECISIONS_PENDING.md` marked superseded; §12 risks reordered; a §10.3 row for the deduction validator test | §10.1, §10.3, §12, §14 |

### Round R5 (workflow)

A workflow-run review: finder agents over engine code, runtime flow, player honesty, the validator, each
fixture, tests, packets and consistency, then three verifiers per finding. The 82 confirmed findings are in
`deduction/REVIEW_R5_CONSOLIDATED.md` with the verifiers' reasons. The fixer re-checked each against the
plan and the code (spot checks: the unawaited inventory restore in `core/game.js`, the `response.warning`
branch of `completeTask`, `#clone_keycard` reading `rfidCard`, no `disableMovement` in `music/`,
`restoreHostility` in `create()`, `cancelOnGlobal` in the timer dispatcher, `syncedVars` in
`validate_social.rb`). None was withdrawn and none needs the user: no server, Hacktivity or cost change, and
no §13.1 decision changes (R5-2 and R5-71 enforce Q4 and Q3 as decided). Edits were exact-match
replacements only.

| Round | Reviewer | Blockers | Majors | Minors | Outcome |
|---|---|---|---|---|---|
| R5 | Workflow (finders plus three verifiers each) | 0 | 15 | 67 | 82 fixed, 0 withdrawn, 0 needing the user |

Fixtures re-worked by hand: B (alarm as a progress topic for every order incl. alarm-last while wary;
`b_heard_alarm` declared; the badge log a readable terminal; phone; phone-chat beats), A (`a_got_out`
ending; A-wrong re-scripted with the hall clues first and "Go in"; witnesses `koImmune`), C (Baptiste's field
kit no longer an opening fact: O and the garage-alone line recomputed, still 0 decided; O+bag added; the
badge handed over on the wait line; the comms room never entered), D (witnesses `koImmune`; start
inventory; hint timers cancelled; D3 order; reloads). §9.5 rows updated for B's log and A's ending global.

| Id | Sev | Outcome | Where |
|---|---|---|---|
| R5-1 | major | fixed: one-shot ignore list of restored and start item ids taken at arming; rationale corrected; §11.3 case emits after `game_loaded`; F2 logs the timing; §13.3 row | §5.2, §10.1 F2, §11.3, §13.3 |
| R5-2 | major | fixed: DL22 is an error for the `solvedTask` or an outcome-only global in a conclusion gate; warning kept for `onClose` items; two bad cases | §8 DL22, §11.5 |
| R5-3 | major | fixed: a refused gate leaves the task `completed` with a warning; step 3 checks the conclusion aim's `concludeRequires` itself and holds step 4; F3 expects it and reads `def complete_task!`; §11.3 case; §12 note | §5.5, §10.1 F3, §11.3, §12 |
| R5-4 | minor | fixed: with a retry due, close writes only `deduction_state`; `deduction_closed` and outcomes wait for the decline or the retried close; test | §5.5, §11.3 |
| R5-5 | major | fixed: `declineRetry()`; `showView(view)` with `'board'`, `'retry'` or `'debrief'`; detection through the current minigame; no self re-render; `shownInPlace` dropped; stub shape for U2 and H2 | §5.5, §6.1, §6.5, §6.6, §10.1, §11.3, §11.4 |
| R5-6 | minor | fixed: Close and Esc on the retry panel decline it; a board opened while a retry is due opens on the panel; "View the debrief" only once resolved; launch flag clears on close | §5.5, §6.1, §6.4, §11.3, §11.4 |
| R5-7 | major | fixed: `brokenClause` recursive (leaf roots; one leaf per `any` branch); clause words rule; optional clue `clause`; C5 and stale comment corrected; §11.1 cases | §4.1, §5.1, §9.3, §11.1 |
| R5-8 | minor | fixed: `matchedClause` and `heldDeciders` exported and named as the model's sources | §5.1, §6.2, §11.1 |
| R5-9 | major | fixed: `byCount` as `{ clue, how }`, precedence, held set at the verdict; §9.2's Marsh line covered by `markedForced`; §6.3 lines per `how` | §5.1, §6.2, §6.3, §11.1 |
| R5-10 | major | fixed: early calls (`decidedAtVerdict` false) get a card line, an "acted early" no-blame case, a separate summary count and a reveal-now toast | §3.10, §5.5, §6.2, §6.3, §6.7, §11.3, §11.4 |
| R5-11 | major | fixed: authored `place` on routes (required by DL18 for object, trigger and timer routes; `npc` falls back to `social.people`); model field `place`; B's places; no raw id test | §4.2, §4.9, §6.2, §8 DL15, DL18, §9, §11.4 |
| R5-12 | minor | fixed: DL1, DL2, DL3, DL17 and DL18 bad cases name their mutation and co-fires | §8 |
| R5-13 | minor | fixed: evaluator throws (Ruby `nil`) on an invalid rule; undeclared cells ignored; DL5, DL6, DL8, DL21 skipped after DL1–DL4 errors; DL21 reads `solution` and skips with no guilty | §5.1, §8 |
| R5-14 | minor | fixed: the `itemsHeld` gift rule is per item, as `giveItem` matches; DL6's bad case puts both items on Haddad | §8 |
| R5-15 | minor | fixed: stub ink contents listed (VARs, EXTERNAL and fallback, influence lines, Nair's code and hub lines, Lindqvist's gift and code choice); DL8 and room-of-route added | §8 |
| R5-16 | minor | fixed: Tomás's `syncedVars`; `VAR ded_b_tomas_influence` in the §7.2 pattern; the player's phone and Nair's `phoneId` (A and C phones too) | §4.9, §7.2, §9.1–§9.3 |
| R5-17 | minor | fixed: `b_heard_alarm` declared; Tomás sets it with `#set_global` | §4.9, §9.1 |
| R5-18 | major | fixed: the alarm is a `+ {not b_heard_alarm}` progress topic with no wary branch; §7.2 rule; hand-check line; B-wrong covers alarm-last while wary | §4.9, §7.2, §9.1 |
| R5-19 | major | fixed: phone chat batching in the timing note; a "Go on" beat after each name; Nair's last line fixed; `b_wrong_name` a record only | §5.3, §7.4, §7.5, §9.1 |
| R5-20 | major | fixed: B's badge log a readable terminal setting the global (not a log filter); A's and C's log filters given a non-suspect anomaly; room-of-route reads `triggerOnInteract` `set_global` | §8, §9.1–§9.3, §9.5 |
| R5-21 | major | fixed: "Get out" sets `a_got_out`; the ending trigger and credits line key on it; A-wrong closes through "Go in" | §9.2, §9.5 |
| R5-23 | major | fixed: Novak's wait line hands over her badge before `#remove_npc`; hand-check line; C-wrong step; DL6 ⚠️ for removals stranding a key | §8 DL6, §9.3 |
| R5-24 | major | fixed: Novak's `rfidCard` named "Novak's badge", an ungated `#clone_keycard` choice, the reader requires that card; room-of-route reads `rfidCard` | §8, §9.3 |
| R5-25 | major | fixed: D's steward and conductor (and A's bar staff and intern) `koImmune: true`; DL6 ⚠️ for a witness KO that strands a suspect | §8 DL6, §9.2, §9.4 |
| R5-26 | minor | fixed: Q0 and the engine commit wait for P10-B and P10-C2b; the commit includes the validator files | §2, §10.1 |
| R5-27 | minor | fixed: the bridge punch method (real punch for the toast, then `debugKO`; a marked console emit as fallback) | §9.2, §9.4 |
| R5-28 | minor | fixed: `mission.json` in the good fixture (completion scoring) and in the triggers fixture | §8, §11.5 |
| R5-29 | minor | fixed: the gate passes `scenario.json.erb`, never the folder (also in the R0 comparison) | §2, §11.5 |
| R5-30 | minor | fixed: good-fixture `storyPath`s point into the fixture; K-B rewrites the prefix | §8 |
| R5-31 | minor | fixed: the ending of a success-screen case excludes `solvedTask` (B: `b_case_closed`) | §8 |
| R5-32 | minor | fixed: `setMark`, `submitFinal` (re-checks its conditions), `grantFact`, `getState`, `openDebrief` owned by U1 with §11.3 cases | §5.5, §6.5, §6.6, §10.1, §11.3 |
| R5-33 | minor | fixed: the score suffix test keys on `scoreLine`, absent on B | §11.4 |
| R5-34 | minor | fixed: the false credits-lock citation removed; the runtime's own lock; a credits ending holds movement until the visualiser opens (10 s cap) | §5.5, §11.3 |
| R5-35 | minor | fixed: conclusion-aim tasks are called last in step 3; test | §5.5, §11.3 |
| R5-36 | minor | fixed: saved KOs restored at load by `restoreHostility`; F2's expectation corrected | §5.5, §10.1 F2 |
| R5-37 | minor | fixed: favour item removed at once (`now: true`) and re-removed on install | §5.4, §5.5, §11.3 |
| R5-38 | minor | fixed: DL14 checks `favours.<s>.item` too | §8 DL14 |
| R5-39 | minor | fixed: DL14 rejects a notes item for `remove_item` and favours; §5.4 says why | §5.4, §8 DL14 |
| R5-40 | minor | fixed: apply-actions preloaded at install, non-task actions in the verdict's tick, `v:` after them; verdict-time tasks recorded `t:` and swept by Finish; test | §5.5, §11.3 |
| R5-41 | minor | fixed: DL7's bad case no longer claims a DL6 co-fire | §8 DL7 |
| R5-42 | minor | fixed: DL12 owns both `allowed`/`when` rules | §4.1, §8 DL12 |
| R5-43 | minor | fixed: DL9(j) rejects reveal now with final; `wrongCount` set at close under final | §4.1, §5.5, §8 DL9, §11.3 |
| R5-44 | minor | fixed: DL4's warning is a static satisfiability check with a named helper and conformance cases; A's Courier passes | §8 DL4 |
| R5-45 | minor | fixed: `settlingFacts` candidate order and pair order; `deciders()` for DL6; optional conformance keys | §5.1, §8 DL6, §11.1 |
| R5-46 | minor | fixed: `grade()` treats null as clear; `counts` shape | §5.1, §11.1 |
| R5-47 | minor | fixed: count-1 and above-two count lines | §3.10, §6.3 |
| R5-48 | minor | fixed: the nudge skips judged suspects and closed cases (runtime and model) | §5.5, §6.2, §11.3, §11.4 |
| R5-49 | minor | fixed: one truth-line form; §6.3 rows for toasts, summary, confirm, mark confirmations, destroyed evidence, strict suffix, runtime toasts | §3.10, §6.3, §6.7 |
| R5-50 | minor | fixed: "Confront her now. This can't be taken back." | §7.8, §9.2 |
| R5-52 | minor | fixed: A-wrong collects the hall clues first; expected line "burner SIM, from Marsh's favour" | §9.2 |
| R5-53 | minor | fixed: the camera is an `object` route | §9.2 |
| R5-54 | minor | fixed: Tomás's alarm line no longer places Lindqvist at two | §9.1 |
| R5-55 | minor | fixed: B0a checks the alarm choice is absent before Q3 | §9.1 |
| R5-56 | minor | fixed: B's aim and task titles; DL10 scans objective titles | §4.9, §7.9, §8 DL10 |
| R5-57 | minor | fixed: Nair's close warning says the exercise ends; §7.5 rule | §7.5, §9.1 |
| R5-58 | minor | fixed: B's content table (HR summary, complaint, printout, brief, Nair after close, stub suspects, wary line, success screen) | §9.1 |
| R5-59 | minor | fixed: Baptiste's field kit is not an opening fact; C's states recomputed (still 0 decided at O) | §9.3 |
| R5-60 | minor | fixed: `t_c_badge` shows the 03:40 hint | §9.3 |
| R5-61 | minor | fixed: the comms room is never entered; the lock choice is withdrawn once locked | §9.3 |
| R5-62 | minor | fixed: hint and stop timers carry `cancelOnGlobal`; the passed-stop no-op stated; D3 order | §9.4 |
| R5-63 | minor | fixed: D's start inventory | §9.4 |
| R5-64 | minor | fixed: a fadable source's own text never states the clue | §7.6, §9.4 |
| R5-65 | minor | fixed: P10-W imports `applyActions` in `core/game.js` and passes it | §10.1 |
| R5-66 | minor | fixed: "three places" in §10.3 | §10.3 |
| R5-67 | minor | fixed: C1's and W's green lists widened | §10.1 |
| R5-68 | minor | fixed: `#grant_fact` tested with and without the runtime; U1 tests `grantFact` | §11.2, §11.3 |
| R5-69 | minor | fixed: reloads with verdicts and marks in C's and D's main scripts | §9.3, §9.4 |
| R5-70 | minor | fixed: bridges assert task status in-page; T0 runs `verify-run.rb` per game id | §9.1, §9.2, §10.1 |
| R5-71 | minor | fixed: "with a lower score" made conditional on `tasks` scoring | §3.9, §7.10 |
| R5-72 | minor | fixed: DL15 scans the ink of suspects, witnesses and tagged stories (`token` a warning in ink) | §8 DL15 |
| R5-74 | minor | fixed: §13.4 row and R3D-1 marked superseded by R4D-1 | §13.4, §14 |
| R5-75 | minor | fixed: status line, §2 and the §14 intro | header, §2, §14 |
| R5-76 | minor | fixed: no quarantine list; failing files named | §10.1 B0 |
| R5-77 | minor | fixed: `--unlock` commands for the locked boards (the recon board is in the start room) | §10.1 B0 |
| R5-78 | minor | fixed: m09 and m10 baselines pinned by a diff hash | §10.1 B0 |
| R5-79 | minor | fixed: spike credits entries carry playlists and credits lines | §10.1 |
| R5-80 | minor | fixed: the spike's third room is locked with no key; F4 asserts it was locked | §10.1 |
| R5-81 | minor | fixed: every extra §11.5 case names its mutation or small fixture and co-fires | §10.3, §11.5 |
| R5-83 | minor | fixed: P10-G asserts `close()` once; the debrief timing is U1's; person-chat inputs added | §10.1, §11.2 |
| R5-84 | minor | fixed: hidden and destroyed cells carry no clue, label or mark, and no ids in the DOM | §6.2, §11.4 |
| R5-87 | minor | fixed: X1 owns the test-bridge row; X2 adds a triggers subsection | §10.1, §10.3 |
| R5-88 | minor | fixed: the spike is deleted by its own mission row, never the global seed prune | §10.1, §10.3 |

### Round R6 and integration fold

Three read-only reviews of the R5 plan (`deduction/REVIEW_R6_ENGINE.md`, `REVIEW_R6_INTEGRATION.md`,
`REVIEW_R6_FIXTURES.md`, the last by simulation in `deduction/sim/`), plus the integration items gathered
from the fixture sidecar drafts, the gap reviews of fixtures A to D and the simulation's decision spec
(`deduction/integration/items_*.json`).

| Round | Reviewer | Blockers | Majors | Minors |
|---|---|---|---|---|
| R6 | Engine and runtime | 0 | 3 | 8 |
| R6 | Integration (packets, validator, tests, builder dry-runs) | 1 | 5 | 19 |
| R6 | Fixtures by simulation | 0 | 2 | 9 |

**Integration verification.** Each of the 94 integration items was checked against the plan and the code
before folding: `deduction/integration/VERIFIED_SIDECAR_a.md`, `VERIFIED_SIDECAR_b.md`,
`VERIFIED_GAPSAB.md`, `VERIFIED_GAPSCD.md`, `VERIFIED_SIM_DECISIONS.md` (32 confirmed, 57 partly
confirmed, 2 rejected, 3 deferred).

**The ledger.** `deduction/integration/FOLD_LEDGER.md` is the per-item record: every R6 finding, verified
item and the user's Q1 to Q9 answers (`deduction/DECISIONS_PENDING.md`) map to a ledger row L-1 to L-105 or
to its table 2. 105 items were applied in four stages: S1 (§1, §3 to §7, §13; 56 items), S2 (§2, §8, §10
to §12; 27), S3 (§4.9, §9, with a hand and `deduction/sim/` re-check; 19) and S4 (this log, the status
line and a consistency sweep; 3). 46 source items were rejected, superseded, already handled or deferred
(table 2 gives the reason for each; two deferrals are backlog items for the orchestrator). One applied item
was partly withdrawn: L-12's DL22 error for a gate global that `onClose` sets was narrowed once S1 had
Finish run those `set_global`s before the conclusion tasks. The simulation re-checks are in
`deduction/integration/S3_SIM_RESULTS.md`. The user's round 2 answers went in as Q5 the `trust` kind
(L-4), Q6 C's release (L-85), Q7 the nudge's how line (L-5), Q8 the action nouns and truth line (L-6) and
Q9 `deduction.voice` (L-7), with their §13.1 rows (L-8).

**After the fold (S4, orchestrator).** Fixture A's lost lift: an excellent lift logged as unidentified
could not be redone, and with a wrong call it stranded Marsh and Ishikawa in 126 of 243 verdict
combinations. A second trigger on `fingerprint_collected` now opens a fallback topic with the bar staff
(§9.2, §13.6); re-simulated, the lost lift strands no one beyond the 24 accepted KO-Marsh combinations, and
the glass is still needed in 102 (`S3_SIM_RESULTS.md`, S4 section). The S4 sweep's fixes are listed in
the ledger's L-105 row.

### Round R7 (confirmation)

Three read-only confirmation reviews of the folded plan: `deduction/REVIEW_R7_ENGINE.md` (engine, runtime
and board), `REVIEW_R7_INTEGRATION.md` (packets, validator, tests, builder dry-runs) and
`REVIEW_R7_FIXTURES.md` (fixtures, play and teaching, by simulation in `deduction/sim/`). The fixer checked
each finding against the plan and the code before acting (spot checks: `recheck_pending_mission_conclusions!`
called only from task saves and `conclude_mission!` only from `/conclude`; `missionConcludedAt` in
`show.html.erb` and the `mission_concluded` emit; `concludeMission()` syncing twice before `/conclude`;
the `delayMs` wait in `_scheduleDelayedMapping` and the immediate `endMinigame` of an undelayed
`phone-chat` mapping; `lockRef` and the key emit's derived `keyId`; the guard's `!current` early return;
`EXCELLENT_LIFT` 0.85; the characters lint's `syncedVars` warning; `#exit_conversation` read by the chats
after the line, not in the tag loop; the `--strict-social` help text; thirteen pulp cells in §6.3). None
was found wrong, none needs the user (no server, Hacktivity or cost change; no §13.1 decision changes), and
the orchestrator's seven R7 decisions were applied without overruling any. Edits were exact-match
replacements only.

| Round | Reviewer | Blockers | Majors | Minors | Nits | Outcome |
|---|---|---|---|---|---|---|
| R7 | Engine, runtime and board | 0 | 3 | 7 | 0 | 10 fixed, 0 withdrawn |
| R7 | Integration (packets, validator, tests, dry-runs) | 0 | 5 | 9 | 0 | 14 fixed, 0 withdrawn |
| R7 | Fixtures by simulation | 0 | 1 | 3 | 4 | 8 fixed, 0 withdrawn |

**Simulation (R7F-1, R7F-4, R7F-5, R7F-8).** `deduction/sim/fixtures.js` now carries D's lost lift
(`glass_lost`) and the steward's fallback (`steward_ring`); `r7_dlift.js` and `r7_dlift_alt.js` strip them
to rebuild the before variants; `eval.js` picks the forced marked clue by `remaining > 0`; `extra.js` no
longer counts A's no-verdict mode twice and reports D's glass as a whole. Results: **D**, 0 of 32 KO sets
strand anyone (14 without the fallback, 2 of them winnable; 14 again without the steward's kind word);
with no KO 15,176,736 states, 16 terminals, 0 dead ends, 0 unsound, 0 evaluator gaps; budget replay three
topics (−30), fallback withheld, kind word (−10), answered (−25); the glass never dusted still strands 14
and the lost-property notebook 8; every hand-check state agrees, the new lift-lost bridge state included.
**A** unchanged apart from the two intended edits (Marsh's `markedForced` clue `burner_sim`; 162 of 243);
strategies identical. **B** and **C** unchanged. `r7_transcribe.js` 0 differences (with the steward route
added to its D transcription). The alternative fix (Volkov's charm as a KO drop) leaves 12 lost-run sets
undecided, so the steward fallback stands. Outputs in the session scratchpad (`r7fix/final/`).

| Id | Sev | Outcome | Where |
|---|---|---|---|
| R7E-1 | major | fixed: for a success-screen ending a failed step-3 sync or a failed pre-check of the gate stops before the conclusion aim's tasks, so the next Finish calls them and the server concludes on that call; the signal named (`mission_concluded`, `missionConcludedAt`); §11.3 tests the held-back call on the re-run. Extended: the gate pre-check also holds them when it fails for any reason, not only a failed sync | §5.5 Endings step 3 and failures, §11.3 |
| R7E-2 | major | fixed: `recordVerdict` (and `close()` for kind `none`) stores `deciders`, `settling` and `byCount` ids from that moment in `deduction_state.verdicts.<s>`; the model reads them; size re-measured (about 3.3 KB full; the limit stated as 4 KB, no server cap); §11.4 case on A's data (an early wrong accusation, then a later grant, settling line unchanged) | §4.5, §5.1, §5.5 Verdicts, §6.2, §11.3, §11.4 |
| R7E-3 | major | fixed: close step 3 always goes through `openDebrief()` (`showView`, else the idle wait), never an immediate launch; A's "Go in" is `#unlock_door:a_sanctum #verdict_close`; §7.5 rule and a DL12 ⚠️ for a tag after `#verdict_close` on one line (`#exit_conversation` exempt, since the chats read it after the line); a §11.3 case and a §11.5 mutation | §5.5, §7.5, §8 DL12, §9.2, §11.3, §11.5 |
| R7E-4 | minor | fixed: every handler-call mapping a verdict, grant or global write can fire carries `delayMs: 600`, so it waits for the open chat or board; a lost delay on reload is covered by the hub re-offer; A's key call and forced close and C's pull-out carry it | §7.8, §9.2, §9.3 |
| R7E-5 | minor | fixed: the ignore list is a count map keyed `<type>\|<emitted id>`, `undefined` included, built with each emit's own expression (keys' derived `keyId`), checked first in every handler before `once`, `where` and `condition`; §11.3 cases | §5.2, §11.3 |
| R7E-6 | minor | fixed: favour re-removal is the runtime's own `item_picked_up:*` listener (no shared hook); later pickups of a favour item are removed too | §5.5 Favours and back-compat, §11.3 |
| R7E-7 | minor | fixed: the guard's new check goes first, before the `!current` return, with `typeof window` guarded | §5.5 Endings |
| R7E-8 | minor | fixed: `deduction_decidable_<s>` and `state.nudged` are written at once; only the toast waits, in `state.pendingNudges`, shown on chat close and on `game_loaded` | §4.5, §5.5 nudge and announcements, §11.3 |
| R7E-9 | minor | fixed: A's and D's smudge triggers are described as firing on any unidentified lift, and the hint is "That print didn't give a name. … ask them whose it was."; §13.6 row | §9.2, §9.4, §13.6 |
| R7E-10 | minor | fixed: gate `set_global`s are pre-run only for success-screen endings (a credits ending's `concludeMission()` syncs before `/conclude`); DL22 is an error when a success-screen case's gate global also keys the credits; a §11.5 case on `strict/` | §5.5 step 3, §8 DL22, §11.3, §11.5 |
| R7I-1 | major | fixed: DL18 counts a `grant_facts` entry as a grant (also inside `confirm_action.onConfirm`), and so does its "grant found anywhere" scan; DL3's bad case says `grant_facts` | §8 DL3, DL18 |
| R7I-2 | major | fixed: Tomás's `syncedVars` lists `_questions` and `_kind_given`; §7.2 requires both for every witness; the stub declares the kind-word VAR | §4.9, §7.2, §8 stub |
| R7I-3 | major | fixed: `favour/` keeps `disableAttacks: true`; the favour is on Haddad, clean in the kitchen, ⚠️ in the office; why Lindqvist cannot be used is stated | §11.5 |
| R7I-4 | major | fixed: B's `when: "anytime"` case expects DL12's two messages only; DL9(c) has its own `trust/` case; `trust/`'s `when: "final"` case also sets `reveal: "end"` | §11.5 |
| R7I-5 | major | fixed: P10-A owns `test/js/fixtures/social_deduction/atoms.js`, ported from `sim/fixtures.js` with the id mapping stated; a §10.3 owner row; each K packet edits its own fixture's atoms (rows and Owns updated); §11.1 names the file | §10.1 P10-A, K rows, §10.3, §11.1 |
| R7I-6 | minor | fixed: `profileSatisfiable(profile, deduction, intelFacts)` and the same in P10-B's port; one conformance case per DL4 clause (six `satisfiable` cases), written by hand where the sim does not cover the clause | §5.1, §8 DL4, §10.1, §11.1 |
| R7I-7 | minor | fixed: "and skipped with zero guilty" dropped from DL5's bad case | §8 DL5 |
| R7I-8 | minor | fixed: sub-clause and second-message co-fires are matched by message text; the `cost: true` case lists DL9(i)'s ⚠️ and not DL9(a) | §8, §11.5 |
| R7I-9 | minor | fixed: the `reveal_hostiles` case names DL14's `initiallyHidden` and `behavior.hostile` messages; a second case with `room: "b_kitchen"` tests the room clause | §11.5 |
| R7I-10 | minor | fixed: DL1's typo on `ded_b_morgan`; DL3's duplicate declared and in `grant_facts`; DL15's term on `grievance`'s label; DL7(c)'s new server object granting `b_okoro_access`; `trust/`'s bad `verdict` on Haddad in a new trigger; DL16's `onConfirm` case in `social_triggers/good/` | §8 DL1, §11.5 |
| R7I-11 | minor | fixed: the `--strict-social` help text is C1's fourth place, in its Owns and §10.3 | §10.1 C1, §10.3 |
| R7I-12 | minor | fixed: *the ending* is C2a's; C2b may fix faults its `trust/` and `opening/` cases find in C2a's section, listed in its report | §8, §10.1 C2a and C2b, §10.3 |
| R7I-13 | minor | fixed, per the orchestrator: the `SPEAKER` classes keep digits and `_` and add Unicode letters and marks (`[\p{Lu}][\p{L}\p{M}\p{N}_.'’()-]*`, later words `[\p{L}\p{M}\p{N}_.'’()-]+`); K-B's gate is a before/after dialoguelint run over every shipped scenario with zero changes outside lines whose speaker has a non-ASCII letter; its proof names both dialoguelint tests | §10.1 K-B, §11.8 |
| R7I-14 | minor | fixed: Q9 says thirteen rows | §13.1 |
| R7F-1 | major | fixed, per the orchestrator: D gets `t_d_glass_smudged`, `d_glass_smudged` (declared) and a titled hint; the steward's charged "Whose glass was that?" grants `d_devries_ring` and is in its `routes`; carriage doors stay open behind the player; the hand check's lift-lost line, §9.5 row, §11.1 atoms, §13.6 row and a lost-lift opening to `deduction-d-fail` | §9.4, §9.5, §10.1 K-D, §11.1, §13.6 |
| R7F-2 | minor | fixed, per the orchestrator: the `light` stakes line is "Stakes: a wrong call shows in the debrief. It does not change what you can do."; "and Nair's reply" replaced (her line and the success screen do not vary); no outcome-branching phone ink (R5-19) | §6.3, §9.1 |
| R7F-3 | minor | fixed: A's `debrief.closingLine`, the reviewer's first two sentences, then one that adds the lesson the reviewer asked for (a profile can fit more than one guest) beside counting | §9.2 |
| R7F-4 | minor | fixed: `markedForced` names the slot's first marked clue with `remaining` above 0 (A's H+C+A: `burner_sim`; D's bridge: `wants_promotion`); sim `eval.js` changed to match | §5.1, §9.2, §11.1, `sim/eval.js` |
| R7F-5 | nit | fixed: "162 of the 243 verdict combinations, the no-verdict one among them"; `extra.js` no longer counts it twice | §9.2, `sim/extra.js` |
| R7F-6 | nit | fixed: C's kind line no longer states a guilty count | §9.3 |
| R7F-7 | nit | fixed: §3.10's Why examples (and §6.2's) use the §6.3 "yes," forms | §3.10, §6.2 |
| R7F-8 | nit | fixed: A's stop-at-first shares as "about 54 % / 39 %"; D's size as "millions of states, a minute or two in full"; the conductor's no-kind-word line without a terminal count | §9.2, §9.4, §11.1 |

### Round R8 (confirmation)

Three read-only confirmation reviews of the R7-folded plan: `deduction/REVIEW_R8_ENGINE.md`,
`REVIEW_R8_FIXTURES.md` and `REVIEW_R8_INTEGRATION.md`. All R7 findings were confirmed closed (R7E-1 to
R7E-10 with the gaps below, R7F-1 to R7F-8, R7I-1 to R7I-14). The fixer checked each finding against the
code before acting (spot checks: `_delayedMappings` is an NPC-keyed map of inner maps that stay behind
empty, `npc-manager.js:182`, `:616-627`; the phone branch's `endMinigame` and 500 ms launch; the success
screen's `IDLE_MS` 1000 and `POLL_MS` 250; the restore loop's `notepad`, notes and duplicate skips and the
notes-family early return in `addToInventory`; `Mail.err` / `Mail.warn_` at `mail.rb:56-62`; the options
test's `valid_item_types: nil` against the pretext test's set; `noWary`, `v` and `place` on the sim's
atoms). None was found wrong and none needs the user. Edits were exact-match replacements (three packet
and owner rows by a scripted exact-match replace with a uniqueness check).

| Round | Reviewer | Blockers | Majors | Minors | Nits | Outcome |
|---|---|---|---|---|---|---|
| R8 | Engine, runtime and board | 0 | 1 | 4 | 0 | 5 fixed, 0 withdrawn |
| R8 | Fixtures by simulation | 0 | 0 | 2 | 0 | 2 fixed, 0 withdrawn |
| R8 | Integration (packets, validator, tests, dry-runs) | 0 | 3 | 4 | 0 | 7 fixed, 0 withdrawn |

**Simulation (R8I-2).** New `deduction/sim/r8_favour.js` computes DL8's opening set for `favour/` under the
R7 rule (a favour route counts by its room) and the R8 rule (only when its `unlockFact` is an opening fact,
worked out without favour routes). R7 rule: all four variants (kitchen or office, `unlockFact`
`b_haddad_grievance` or `b_haddad_access`) fire DL8 (Okoro U, Lindqvist, Haddad, Morgan clear, 1 of 4
open). R8 rule with `b_haddad_access`: both variants quiet (Okoro U, Lindqvist U, 2 of 4 open), as §11.5
now states; with `b_haddad_grievance` both still fire. A's one favour (cloakroom, unlocked by the hall's
glass) adds nothing to the opening set under either rule, and the hall-plus-cloakroom single-room check
is unchanged (Delacroix open, agrees with §9.2); C and D have no favours. `run.js` B and C and
`mutations.js` re-run with no disagreement; no fixture data changed.

| Id | Sev | Outcome | Where |
|---|---|---|---|
| R8E-1 | major | fixed: the step-3 post-check and its "unsettled" result apply to success-screen endings only; a credits ending is gated by its own `/conclude` (the "Not Yet" alert), so a gate global set by `onClose`'s own `set_global` is written in step 4 on the first Finish; step 4's condition, the unsettled list, DL22's ⚠️ and §12's prose say so; §11.3 case: a credits ending with such a gate reaches step 4 on the first Finish and the stub credits trigger fires | §5.5 Endings, §8 DL22, §11.3, §12 |
| R8E-2 | minor | fixed: the gate `set_global`s, their sync and the pre-check run once every task outside the conclusion aim has been called, immediately before the first conclusion-aim task; §11.3 case: a `tasksCompleted` gate on an `onClose` task in another aim concludes on the first Finish | §5.5 Endings, §8 DL22, §11.3, §12 |
| R8E-3 | minor | fixed: `close()` records kind `none` through `recordVerdict` with an internal `fromClose` option: no `allowed` check, no "case is closed" check, no toast, and `decidedAtVerdict` with `deciders`, `settling` and `byCount` stored at that moment; kind `none` without it is refused; §11.3 case | §4.5, §5.5 Verdicts and Closing, §11.3 |
| R8E-4 | minor | fixed: the ignore map uses the restore's own skip rules (no `notepad`, no `/^notes\d*$/` type, no entry the duplicate check skips against `window.inventory.items` at arming) and is not built with no `gameId`; the failed-add-POST case accepted in §12 risk 2; the existing §11.3 restore case moved off a notes type (it would have contradicted the rule) and a skip-rule case added | §5.2, §11.3, §12 |
| R8E-5 | minor | fixed: `openDebrief()` waits for 1 s of continuous idle polled every 250 ms, idle including no pending delayed mapping; DL12 ⚠️ for a `phone-chat` mapping on `deduction_closed` or `deduction_outcome_<s>`, with a §11.5 B mutation; §7.8 tells authors; §11.3 case | §5.5 The debrief, once, §7.8, §8 DL12, §11.3, §11.5 |
| R8F-1 | minor | fixed: §9.3 is "Fixture C — Safe house"; §9 gives every fixture's `mission.json` `display_name` ("Test: social deduction <x>, <name>"); DL10, §7.9 and §8 "Where the scenario is" scan `display_name` as well as `description` | §7.9, §8, §9, §9.3 |
| R8F-2 | minor | fixed: A's `closingLine` uses the reviewer's wording ("Any one profile is enough, and two guests matched different ones, so finding one cultist never ended the case."), checked true on every run (fixed solution: Okafor by Keyholder alone, Marsh by Devotee alone, no guest fits two profiles) | §9.2 |
| R8I-1 | major | fixed: a *topic flow* (the choice body plus every knot reached by divert, not through choices, stopping at the hub) is what both progress-topic clauses read; DL6's wary clause counts only a wary test before the `set_global` that can skip the answer or the write, so `charge`'s tell does not count and clean B is quiet; the §11.5 mutation puts its wary branch before the answer and still fires | §8 derived sets, DL6, §11.5 |
| R8I-2 | major | fixed: a `favour` route counts as opening only when its `unlockFact` is itself an opening fact, worked out without favour routes (and, for DL8's single-room warning, with that room's other facts); `favour/` uses `unlockFact: "b_haddad_access"`, with the reason in `_why`; checked by `sim/r8_favour.js` (above) | §8 derived sets, §11.5, `sim/r8_favour.js` |
| R8I-3 | major | fixed: §8 "Staged co-fires": C2a asserts only co-fires from rules already built and marks the rest "after C2b" (DL1 → DL12, DL11 → DL12, DL14 `remove_item` → DL9, DL14 `reveal_hostiles` → DL9(a)); C2b turns them on and lists them; C2a, C2b and the §10.3 test-file row say so | §8, §10.1 C2a and C2b, §10.3 |
| R8I-4 | minor | fixed: DL7(c)'s case declares `deduction_faded_b_okoro_access` (bool, false), so DL13 and DL7(a) stay quiet | §11.5 |
| R8I-5 | minor | fixed: P10-A's atoms carry every field the sim's atoms carry, `noWary`, `v` and `place` named | §10.1 P10-A |
| R8I-6 | minor | fixed: the `Mail.err` / `Mail.warn_` citation by helper name (`def self.err`, `def self.warn_` in `mail.rb`) | §8 |
| R8I-7 | minor | fixed: the deduction validator tests pass `valid_item_types: nil`, with the reason (the pretext test's set lacks `case-file`); C2a's inputs say so | §8 Fixtures and tests, §10.1 C2a |

### Round R9 (final)

One read-only final review, `deduction/REVIEW_R9.md`, checked all 14 R8 fixes against the plan and the
code (`inventory.js` restore loop and `addToInventory`, `core/game.js` `create()`, `npc-manager.js`
`_scheduleDelayedMapping` and the conversation branches of `_handleEventMapping`, `ui/success-screen.js`
idle rule, `music/scenario-music-events.js` `concludeMission()`, `games_controller.rb` and `game.rb`
inventory seeding, `scripts/validate_social/*.rb` ink readers, `sim/run.js` and `sim/fixtures.js`). All 14
hold, the fixer's extensions included. It found five minors and no blocker or major, applied them, and
settled the two builder choices open since R6 in §8: *ink text* (what DL10 and DL15 read) and *a code
given freely* (when DL8 counts a PIN or password as given). No fixture data, sim result or §13.1 decision
changed; nothing needs the user.

| Round | Reviewer | Blockers | Majors | Minors | Nits | Outcome |
|---|---|---|---|---|---|---|
| R9 | Final (engine, integration, fixtures) | 0 | 0 | 5 | 0 | 5 fixed, 0 withdrawn; 2 open choices settled |

| Id | Sev | Outcome | Where |
|---|---|---|---|
| R9-1 | minor | fixed: the ignore map takes `playerInventory` when it is an array, else `startItemsInInventory`, as the restore does; the server's non-empty rule and start-item seeding stated; §11.3's first-load case has no `playerInventory` key, plus a `[]` case | §5.2, §11.3 |
| R9-2 | minor | fixed: DL12's ⚠️ covers every `conversationMode` (`person-chat`, `video-call`, `phone-chat`) keyed on `deduction_closed` or an outcome global, since each branch ends the open minigame; §5.5's idle-wait reason says the same | §5.5 The debrief, once, §8 DL12 |
| R9-3 | minor | fixed: P10-A's atom field list names `inClosedContainer` | §10.1 P10-A |
| R9-4 | minor | fixed: DL6's budget counts *clue topics* and *progress topics* over the *topic flow*; *clue topic* defined (a grant reached by divert counts) | §8 derived sets, DL6 |
| R9-5 | minor | fixed: §4.9's DL10 hand check names `mission.json`'s `display_name` | §4.9 |
| R6 open (a) | choice | settled: *ink text*, read from `.ink` sources line by line (comments, logic, declarations, tags, diverts, glue, variable prints and speaker prefixes removed; choice and conditional text kept); DL15 and DL10's patterns per line, DL10's brief check on the joined lines; a ⚠️ when a story DL10 or DL15 must read has no source; C2a builds it; §11.5 case | §8 derived sets, DL10, DL15, Who builds what, §10.1 C2a, §11.5 |
| R6 open (b) | choice | settled: *a code given freely*, the lock's `requires` as a whole token in a loose object's `text` or `observations` in an opening room, or in an opening-room NPC's *ink text* on a free line (no choice, nested-choice or block condition, own-influence gates included); not from a `VAR`, tag, comment or variable print; §11.5 case | §8 derived sets, §11.5 |

### Main resync and minigame fold, stage M1

2026-11-03, one fixer (Opus), checked against `HEAD` `a759450d2`. Inputs: `deduction/DRIFT_2026-11.md`
(DR-1 to DR-23, written at `d5f3e3bea`), the two Phase 10 items of `deduction/minigames/CATALOGUE.md` §4
(E1, E2) and the user's round-3 answers in `deduction/DECISIONS_PENDING.md` (Q10 to Q13). Each DR finding
was checked against the current code before it was applied (the ending-check API and `main.js`'s
`game_loaded` order, the registry's `asObjectLike`, `startIntelBoardMinigame`, the `AREAS` pin test,
`Exercises.check`/`DmApp.check` before the `social` return, the `shredder` gap, m04's `show_end_screen`
mention being a comment, the ca11 speaker lines, the copier counts, the lock check after
`triggerOnInteract`). Left for stage M2: the catalogue's sources table, case patterns, Phase 10b packets
and fixture changes. **Still to run before wave 0:** one narrow confirmation review of §5.5 "Endings"
(step 0 and the held conclusion task), §5.12, §6.1, §7.4, §7.5 and DL12, DL20, DL24, DL25 (the drift
report's "What Phase 10 must change" item 1).

| Source | Items | Applied | Withdrawn | Decisions made here |
|---|---|---|---|---|
| Drift findings | 23 (6 major, 17 minor) | 23 | 0 | 4: Finish asks the engine's question itself (step 0); the board's tag and mapping routes are view-and-mark only; `Deduction` is a validator hook, not an `AREAS` entry; the score-line suffix hides under a host that hides results |
| Catalogue items | 2 (E1, E2) | 2, as S24 and S25 | 0 | DL24 and DL25 numbered; `allowSubmit` read only when the target has an `objectId` |
| User answers | 4 (Q10 to Q13) | 4 rows in §13.1; Q12 also in §3.8, §7.4 and DL12 | — | — |

| Id | Sev | Outcome | Where |
|---|---|---|---|
| DR-1 | major | applied: §5.5 step 0 (Finish awaits `endingCheck.confirm` when its tasks or `onClose` lead to the mission's ending; Keep going runs and records nothing); a held conclusion task counts as held, not refused, with an `objective_task_completed:<taskId>` re-run so `onClose` runs once; `game_loaded` order (`restoreHeld` first, then the runtime) pinned by a test; the ending-check modal counts as busy for the debrief's idle wait; §7.5 bullet (Finish asks, so `#ending_check` is optional; if used it is first, `#verdict_close` after); DL12 ⚠️ for any other order; C1 makes `check_mission_ending_check` count `social.deduction` as warned; P10-F3 gains the optional-task runs (both answers, a hold, a reload while held); P10-X2 points at README "The engine's ending warning"; §11.3 cases; §6.3 toast | §1 table, §5.5, §5.10, §6.3, §7.5, §8 DL12, §9.5, §10.1 F3, C1, X2, §10.3, §11.3 |
| DR-2 | major | applied with E1 (S24): §6.1 names the registry and drops the `interactions.js` branch citation; the tag and `openMinigame` routes open the board for viewing and marking; the runtime opens the debrief through `startRegisteredMinigame` (lazy import); "the debrief, once" covers every route unchanged; DL20 widened, DL24 added | §1 table, §5.5, §5.9, §5.12, §6.1, §8, §10.1 W, §10.3 |
| DR-3 | major | applied: §2 "Commits" rewritten (each packet commits its own files by explicit path before testing; fixes in follow-up commits; `git apply --cached` for foreign hunks); one orchestrator review gate kept as the "first engine milestone" check after P10-Q0; the half-written-`deduction.rb` guard kept by having C2a and C2b each commit only complete, tested rules | §2, §10.1 wave 3 and Q0, §13.2 |
| DR-4 | major | applied: scripted regression on Haiku 5.5, blind, persona and dialogue runs on Sonnet, any Haiku stuck claim re-run on Sonnet; `model` set on every Agent call; T-B row, wave 4 note, §11.6 | §2, §10.1 T-B and wave 4, §11.6 |
| DR-5 | major | applied: §2 handover bullet (~150k tokens or ~80 calls; full note in `deduction/handovers/<packet>.md` plus a report of at most 15 lines; fresh agents chained by the orchestrator); splits written up front: U1a/U1b, U2a/U2b, H2a/H2b, C2b-1/C2b-2, K-x data/ink, T0-x write/run; long waits (B0, T0 runs, Q0, Q) handed over | §2, §10.1 waves 2 and 4, B0 |
| DR-6 | major | applied: §1's concurrent streams now the Cyber Aware build, the video pipeline and lab rounds; resume pointer at the top of `docs/agents/RESUME.md` and in `deduction/RESUME.md`, added to the orchestrator's start-of-build list; `git log -1` and `git status` before each shared-file edit; ask the Cyber Aware orchestrator about open engine batches | §1, §2, §10.1 before wave 0, §10.3 |
| DR-7 | minor | applied: B0 takes its own fresh baseline at its `HEAD` over the 45-job suite (keeping its `ONLY=` subset), never reading `SUITE_RESULTS.md` as current, appending a fresh dated block; `bin/test-js -j 6` named | §2, §10.1 wave 0 and B0 |
| DR-8 | minor | applied: the "no non-ASCII speaker names" claim corrected (ca11's `Tomasz Wiśniewski:` lines, 8 checked); K-B's before/after diff expects them, and new warnings there go to the Cyber Aware owner | §11.8 |
| DR-9 | minor | applied: §5.2 cites `_handleEventMapping` and lists the new mapping fields; `openMinigame` is no substitute for `triggers` | §5.2 |
| DR-10 | minor | applied: `Deduction` is a hook beside `Exercises.check`/`DmApp.check` (before the `social` return, so DL20 fires with no `social`), leaving the `AREAS` pin test unchanged; C2a proves it; §10.3 row for the pin test | §5.10, §10.1 C2a, §10.3 |
| DR-11 | minor | applied: C1 re-reads the schema, inserts by key and runs the schema and exercise-station validator tests; the `shredder` entry is S25 | §5.10, §5.13, §10.1 C1 |
| DR-12 | minor | applied: F1 adds the chase through an open door and a neighbouring-room KO drop; F2 records the server add after the KO sync; §1 table names `dropNPCItems(npcId, koSynced)` | §1 table, §10.1 F1, F2 |
| DR-13 | minor | applied: item 13 measured against B0's `HEAD`, run on `test_simple_success`; R3-m04 kept for the Vance pair only | §10.1 B0 and Q0, §11.7, §11.8 |
| DR-14 | minor | applied: `readyToastTitle()` reused by the runtime and P10-G; `intelBoard.labels` wording kept where shared; H2's CSS follows the board's fonts | §1 table, §5.3, §6.3 |
| DR-15 | minor | applied in the sections M1 touched: citations replaced by function names (`completeTask`, `skipTask`, `_handleEventMapping`, `_scheduleDelayedMapping`, `dropNPCItems`, `startIntelBoardMinigame`, `removeInventoryConsumable`, `create()`, the `JOBS` list, and others); the intro says any line number left is a pointer only. Not touched: review-log citations (history) and a few unchanged ones in sections M1 did not edit | intro, §1, §5.2, §5.3, §5.5, §5.9, §5.10, §6.1, §8, §10.1, §11.6, §11.8 |
| DR-16 | minor | applied: README citations by heading ("The ending convention", rules 1, 3 and 4, the training-episode list; "The engine's ending warning") | §1 table, §3.8, §4.9 intro, §5.4, §7.5, §7.10 |
| DR-17 | minor | applied: T0 write agents re-read `docs/test-bridge.md` and check the sidecar drafts' reload and approach lines; BL as four Sonnet agents, one fixture and persona each; viewport cited by setting | §10.1 wave 4 and BL, §11.6 |
| DR-18 | minor | applied: the dev-database line in every brief that starts a server or seeds; shared tree by default, hand-made worktrees and :3002 if a wave uses them | §2 |
| DR-19 | minor | applied: §6.7 hides the `scoreLine` suffix when the host hides results, as the episode debrief does; §3.9 notes host reports count the skip | §3.9, §6.7 |
| DR-20 | minor | applied: classifier fallback (retry once on `opus48`, then AGENTS.md's stop-and-offer rule) | §2 |
| DR-21 | minor | applied: the planning-docs commit marked done | §2, §10.1 before wave 0 |
| DR-22 | minor | applied: the new copiers named in §5.3, §5.9, P10-G and §11.7 item 11, with a grep at build time | §5.3, §5.9, §10.1 G, §11.7 |
| DR-23 | minor | recorded: checked, no change needed (the awareness rename is applied; `ca01_invoice_fraud` and B0's boards are where the plan says) | — |
| E1 → S24 | — | applied: §5.12 (starter pass-throughs `mode`, `view`, `returnTo`; `allowSubmit` only from a placed object; the runtime opens the debrief through the registry; DL24 and widened DL20; tests); owners P10-W (starter and `social-deduction-starter.test.mjs`), P10-U1b (the debrief's registry launch), P10-C2a (DL20, DL24), P10-T0-B (bridge step), P10-X2 (docs) | §4.8, §5.5, §5.12, §6.1, §8, §9.5, §10.1, §10.3, §11.3, §11.6 |
| E2 → S25 | — | applied: §5.13 (four authoring notes, DL25 on `triggerOnInteract` grants on a locked object, the `shredder` schema entry; tests); owners P10-X2 (notes), P10-C1 (DL25, schema) | §4.8, §5.13, §8, §9.5, §10.1 C1 and X2, §10.3 |
| Q10 | — | §13.1 row (no sector minigames in Eldritch Hacker); applied to patterns and fixtures in M2 | §13.1 |
| Q11 | — | §13.1 row (no relabelled VPN door log in a shipped Eldritch Hacker mission until E8; fixtures may use it) | §13.1 |
| Q12 | — | §13.1 row; §3.8's `act` route allows a device verdict after a warned confirm (`confirm_action` around the `verdict`, or a warning minigame's completion actions or trigger); §7.4 pattern; DL12 counts those routes and warns on a bare `verdict` in a plain object's `triggerOnInteract` | §3.8, §7.4, §8 DL12, §13.1 |
| Q13 | — | §13.1 row (no concern-form line in the deduction debrief) | §13.1 |

### Minigame fold, stage M2

2026-11-03, one fixer (Opus), from `deduction/minigames/CATALOGUE.md` (§0 corrections, §1 roles, §2
catalogue, §3 patterns, §4 gaps, §5 fixture impact) and the user's Q10 to Q13. Checked in code: the
`triggerOnInteract` early return before the lock, container and minigame branches (`interactions.js`);
`recordCompletion`'s writes and payload; the triage starter's four globals; the registry's nine types;
the forensic platform's `reviewedVar` write and emit (the `npcManager.setGlobalVariable` branch is never
taken: no such method), its `p` block's `html` key and its always-rendered confirm button; osint
`selectBlock` and `siteIds`; `card_cloned` / `card_emulated` payloads; esd `activatedVar` never written;
mixer-match `tryLink`; the command board's `timeline`, `statusRows` and `extendBuiltIn`; the nsm's local
`setGlobal`. Simulator: `deduction/sim/fixtures.js` (A's `osint_delacroix_want` atom; B's printout atom's
place renamed, id kept), new `deduction/sim/m2_osint.js`; runs saved under the session scratchpad
(`m2sim/`). **Still to run before wave 0:** one narrow confirmation review covering M1's list (§5.5
"Endings", §5.12, §6.1, §7.4, §7.5, DL12, DL20, DL24, DL25) and M2's: §3.2, §3.12, §7.11, DL26 to DL29 and
their bad cases, the *room of a route* addition, §4.9 and §9.1's device list, §9.2's lodge laptop, §9.4's
guard's log, §10.4.

| Source | Items | Applied | Withdrawn | Decisions made here |
|---|---|---|---|---|
| Sources and roles (task 1) | 3: §3.2 rewrite, §3.12, launch-route note | 3 | 0 | §3.2 organised by role; the three code corrections stated where the route is (triage a gate only; concern-form `<prefix>done` with nested picks; locked evidence in `contents`) |
| Authoring rules and lints (task 2) | 12 rules, 4 lints | 12 rules in §7.11; DL26 to DL29 | 0 | Lints only where cheap and unambiguous: no lint for the non-suspect anomaly row, one meter per topic, the innocent depositor or the "who did it" radio group (each needs reading who a row or option names); P12's second route is DL7's |
| Phase 10b (task 3) | 9 packets (E3, E4, E5, E6, E7, E8, E10, E11, E12 nsm) | 9, §10.4 | 0 | Timing defaults to after the core passes (`q_10b` open); E8 before any shipped Eldritch Hacker door log (Q11); E7 before E8; B's concern-form route is E3's follow-up |
| Fixture changes (task 4) | 4 (A, B, C, D) | 3 now (A, B, D); C as a 10b follow-up | 0 | A's post is an `osint` route with `room` set; B's terminal keeps the old atom and every lint result; DL7's object-route ⚠️ case moved to `b_rack_label` |
| Mission sketches (task 5) | 2 | 2, §1 | 0 | — |

| Item | Outcome | Where |
|---|---|---|
| §3.2 | rewritten as a role table (witness, held item, read or seen, plain object, physical kit, logs, money, recovery, signal-only gates, favours, timers) with each route's event and `where` keys, plus the registry's nine launch types | §3.2 |
| §3.12 | new: roles, skins (Q10: no sector minigame in Eldritch Hacker), a role-to-minigame table, P1 to P12 one paragraph each | §3.12 |
| §7.11 | new: grants on objects, log filters, pretext meters, case displays, dusting, money trails, report forms, device verdicts, lockouts, signal-only gates, backups, handles | §7.11 |
| DL26 | ⚠️, `triggers.rb`, P10-C1: a grant on `triggerOnInteract` of an object with `contents` or `minigameData`; bad case `b_device_list` with a `grant_fact` | §8, §10.1 C1 |
| DL27 | error, P10-C2a: a command board reading `deduction_outcome_*` or `deduction_decidable_*`; bad case `b_shift_log` | §8, §10.1 C2a |
| DL28 | ⚠️, P10-C2b: a cell whose only routes are fingerprint triggers; bad case `b_mug` | §8, §10.1 C2b |
| DL29 | error, P10-C2b: a verdict trigger or `authVar` on `deduction_decidable_*`; bad case `t_b_auto` (co-fires DL12) | §8, §10.1 C2b |
| Room of a route | a `forensic_data_platform`'s `reviewedVar` / `confirmedVar` gives its object's room (keeps clean B free of "route room unknown") | §8 derived sets, §10.1 C2b |
| Run order and counts | §8 title, run order (DL21 to DL24, DL27 to DL29), triggers.rb scope, test-file split, §4.8's DL1 to DL29, §13 lint-id row | §4.8, §8, §13.2 |
| Phase 10b | §10.4: when, rules, re-run definition, nine packet rows, backlog note | §10.4, §4.8 |
| Fixture A | the lodge laptop (`osint-workstation`, site `a_lodge_forum`) as Delacroix's second want route; sim re-run: hall decides no one alone, DL8 and the 24-of-243 stranding unchanged, intern budget eases (−15 instead of −30), DL18 unchanged (an `osint` route needs no `place`, `room` set); hand-check bullet, route row, rooms line, bridge A1 | §9.2 |
| Fixture B | the DHCP printout swapped for `b_device_list` (`forensic_data_platform`, `reviewedVar` `b_device_list_reviewed`) and trigger `t_b_device_list` with the same `grant_facts` and `place`; sim and mutation outputs identical; §4.9 facts, globals, places and hand check (DL24 to DL29 quiet); §9.1 rooms, routes, triggers, object table, bridge B5; DL6, DL7(d) and DL8 bad cases re-pointed | §4.9, §8, §9.1, §11.5 |
| Fixture C | `t_c_badge` re-key on `cardId` / `targetId` recorded as a 10b follow-up of E4, not a Phase 10 change | §9.3, §10.4 |
| Fixture D | the guard's log (`command_board` `d_guard_log` in car 3, display only; conditions on `se_intel_*`, `deduction_faded_*`, `d_stop_*`); bridge D3 opens it after stop 2 | §9.4 |
| Coverage | §9.5 rows for the `osint` route, the platform's global, the case display, DL26 to DL29 and Phase 10b | §9.5 |
| Mission sketches | Eldritch Hacker and Incident Simulations first missions, by pattern | §1 |
| Status line | ready to build only after the narrow confirmation review | header |

### Confirmation review (M1+M2)

2026-11-03, one reviewer (Opus), against `HEAD` `dc92d253b`. Scope: M1's list (§5.5 "Endings" step 0 and the
held conclusion task, §5.12, §6.1, §7.4, §7.5, DL12, DL20, DL24, DL25) and M2's (§3.2, the registry's nine
types, §3.12, §7.11, DL26 to DL29 and their bad cases, *room of a route*, §8's run order, §4.9 and §9.1's
device list, §9.2's lodge laptop, §9.4's guard's log, §9.5, §10.4, the §1 sketches). Checked in code:
`ending-check.js` (`confirmEnding`, `holdEnding`, `endHeldEnding`, `restoreHeldEnding`, the `__ending_held`
record with `taskId`), `completeTask`'s hold and the `aim` rebuilder, `main.js`'s `game_loaded` order, the
`#ending_check` tag in `chat-helpers.js` and both chats; `BUILT_IN` (nine types), `startRegisteredMinigame`,
`asObjectLike`, `parseMinigameTag`, `startIntelBoardMinigame`, a placed sprite's `objectId`
(`core/rooms.js`); the `triggerOnInteract` return in `handleObjectInteraction`; `recordCompletion` and
`concernRecord`; the triage starter's globals; the forensic platform's `start()`, `_setGlobalAndNotify`,
`_renderBlocks` and `_renderLogTable`; `selectBlock`; the rfid, password, biometric and esd payloads and
keys; the command board's `compileTimelineDefinition`, `computeStatusRows` and the server's
`command_board_config`; each §10.4 packet's named function and re-run scenario. Simulator: `node run.js A`
(hall alone decides no one; 24 of 243 verdict rows strand an unjudged suspect; state and terminal counts
double against the pre-M2 copy, status vectors identical), `node m2_osint.js` (as §9.2), `node run.js B` and
`node mutations.js` byte-identical to the pre-M2 sim (8573d3d15) apart from timings.

| Id | Sev | Finding | Fix |
|---|---|---|---|
| CR-1 | M | §8's intro still said a scenario with a deduction board and no `social` key never reaches the area, contradicting §5.10 (DR-10: the hook runs before the `social` return) and C2a's proof case | §8 intro rewritten to match §5.10 |
| CR-2 | M | DL25's and DL26's bad cases are mutations of fixture B, but their owner P10-C1 lands before P10-C2a builds B's fixture, and C1 owns only `social_triggers/` | C1's cases move to `social_triggers/good/` (a locked container with a notes item, a `forensic_data_platform` object, a takeable notes item); C2a adds the B mutations to the deduction test; §8 tests line, C1 proof and C2a scope updated, §9.5 row |
| CR-3 | m | §3.2 said neither RFID payload names the card id; every `card_emulated` emit already carries `cardId` and `success` (only `card_cloned` lacks the id, and neither names the reader) | §3.2 corrected; E4 and C's re-key unchanged (they need `targetId`) |
| CR-4 | m | `triggerOnInteract` also returns before a takeable item's pickup, which §3.2, §7.11 and DL26 left out | added to all three; DL26 now also covers `takeable: true` (no shipped scenario has a `grant_fact`, so no new warning anywhere) |
| CR-5 | m | B's "Proves" line and §9.5's `triggerOnInteract` grant row still credited B, which since M2 has none | B's line names the minigame-global trigger instead; §9.5 B cell says none (A and D still cover it) |
| CR-6 | m | §9.4's guard's log did not say each timeline entry needs an `id` and `text`; `compileTimelineDefinition` drops one without | stated |
| CR-7 | m | P10b-E12 re-ran sis01 and sis02; sis02 has no network-segmentation map | sis01 and `test-network-segmentation-plan` |
| CR-8 | m | §7.5 said "Keep going" on an `#ending_check` close line leaves the player in the hub; true in phone chat, but person chat still applies the line's `#exit_conversation` | §7.5 states both chats' behaviour |
| CR-9 | m | DL20, DL24 and C2a read only `key=value` pairs of the tag; `parseMinigameTag` also takes space-separated pairs and the escaped JSON form | DL24 row and C2a scope read every form |
| CR-10 | m | *Room of a route* named the platform's `reviewedVar`/`confirmedVar` keys but not the defaults the minigame writes when they are absent | defaults named |
| CR-11 | m | §5.5's held task said the auto-run goes "through the `aim` rebuilder"; the rebuilder only rebuilds after a reload, and `endHeldEnding` runs the held `proceed` | wording corrected |
| CR-12 | m | the simulator's `osint_delacroix_want` atom carries a `place` label, while §4.2 and §9.2 say an `osint` route prints "your research"; the label is not read by any result | recorded only; no sim change |

Checked and holding, no change: step 0's condition and both answers, the held run counting as held and its
`objective_task_completed:<taskId>` re-run, the `game_loaded` order; S24's starter pass-throughs and the
debrief's registry launch; §6.1; §7.4's device pattern and DL12's routes; DL24's and DL27's to DL29's bad
cases and their co-fires (DL29's DL12 is the `when: "final"` verdict-action error; both are C2b's, so no
staging); owners C1 (DL16, DL19, DL25, DL26), C2a (DL20 to DL24, DL27), C2b (DL12, DL18, DL28, DL29, the
platform's room); B's device list `minigameData` against the platform's tab and block shapes (`p` uses
`html`; the confirm button always renders); the trigger on `b_device_list_reviewed` (first open only;
`_setGlobalAndNotify` emits it; the facts stay held over a reload, so a later re-fire grants nothing);
A's osint workstation (a registry type, launched from a placed object; `siteIds`; `selectBlock`;
`getTestState().osint.blocks`); D's board config path (`commandBoard` on the object, recorder from game
start); §10.4's functions and the other re-run scenarios; the sketches against §3.12 and Q10/Q11.

**Left for the user:** nothing blocking. `q_10b` (Phase 10b timing) stays open as before. One engine note
for P10-U1b, not a plan change: `skipTask` does not ask the ending question, so a case whose `solvedTask`
is the **last** open task of the conclusion aim would conclude on a skip with no warning if an optional
objective opened during step 3; step 0 has already asked by then, and no fixture is built that way.

**Status:** no blockers; ready to build from wave 0.

### Check against main, 2026-11-26

The plan was last checked against the code on 2026-11-03 at `074362dee`. Main had moved about 11,000
commits by `6d67f6c51`. Eight read-only reviews compared the plan with the code and with the project rules
adopted since, and one question ran through all of them: is the feature a safe opt-in, so that a scenario
declaring none of the new keys behaves exactly as before?

Review files (in `deduction/`, shared reviewer brief `RESYNC_2026-11-26_BRIEF.md`):

| File | Blockers | Majors | Minors |
|---|---|---|---|
| `RESYNC_2026-11-26_ENGINE.md` | 2 | 5 | 2 |
| `RESYNC_2026-11-26_RUNTIME.md` | 1 | 2 | 6 |
| `RESYNC_2026-11-26_BOARD.md` | 0 | 6 | 7 |
| `RESYNC_2026-11-26_VALIDATOR.md` | 2 | 5 | 5 |
| `RESYNC_2026-11-26_FIXTURES.md` | 0 | 3 | 5 |
| `RESYNC_2026-11-26_PROCESS.md` | 1 | 8 | 4 |
| `RESYNC_2026-11-26_OPTIN.md` | 1 | 6 | 2 |
| `RESYNC_2026-11-26_GAPS.md` | 0 | 2 | 8 |

Three of the seven blockers were one fault seen from three sides: the plan added a `remove_item` action
with the key `itemId`, and the engine had since gained its own `remove_item` (key `item`) that seven shipped
scenarios use. The others: the saved `deduction_state` object broke the delta-sync rule; the server
withholds facts awarded by three routes, which would have left the board's cell table short; the plan's
landing process committed in the shared tree; and nothing pinned what "opt in" meant.

Decisions taken (full text in `RESYNC_2026-11-26_WRITER_BRIEF.md`; in the plan they are §13.7):

- D1 Reuse the engine's `remove_item` unchanged, key `item`.
- D2 Every new action type gets an action key table row; `at` and `cost` keep their names and are legal
  only in `social.deduction` lists.
- D3 Saved state is one small global per thing (`deduction_case`, `ded_*:<id>`, `trig_fired:<id>`); no
  `deduction_state` object.
- D4 Lint DL30: a cell fact is never awarded by `revealsFacts`, a flag reward or a feed post. Grading
  stays in the browser.
- D5 The runtime never reads `solution`; packet P10-S strips it server-side once AP-1 is approved.
- D6 `triggers` stays beside event mappings, with new reasons; strict condition evaluator.
- D7 The opt-in contract, §4.10: two switches, nine invariants, tests T0 to T9.
- D8 Phase 10 lands from its own branch and worktree by hash to the integrator; no global `db:seed`.
- D9 The dialoguelint `SPEAKER` fix lands as its own hash after a clean corpus run.
- D10 Board look follows the pixel-art UI rules, with NPC headshots; `ops-log` shrinks packet E8.
- D11 One exit gate per wave, stated in §10.1.
- D12 Hidden hostiles need no deferral: `reveal_hostiles` is `setNPCVisible` plus an event.
- D13 No wait key on `remove_item`; the runtime waits, then runs the unchanged action.
- D14 No new static import of `apply-actions.js`; callers use `window.applyActions`.
- D15 `stakes.solvedTask` is completed only by the runtime (DL14 error otherwise).
- D16 No `give_item` in deduction or trigger action lists (DL14 error).
- D17 Packet homes: schema to P10-C1, DL30 to P10-C2a, build review files in `deduction/reviews/`.
- D18 A held nudge is `ded_nudged:<suspect>` set to `"pending"`, then `true`.
- D19 Lint labels: `SOCIAL: deduction: DL<n>:` and `TRIGGERS:`.

At the same time the plan was made to stand alone: this log moved out of it, the header's round-by-round
status became one status line, finding ids and stage tags were removed from the body, and the §13
headings named after rounds were retitled (13.3 to 13.7; numbers unchanged).

**Confirmed safe:** no other name the plan adds collides with shipped content; the server needs no
allow-list change; existing game rows never gain the feature; Hacktivity's tests load only
`test_objectives` and `test_simple_success`.

**Not re-checked:** that the fixtures' sprites, object images, item types and room types exist; lockpick,
PIN, dusting, RFID and timer behaviour as the fixtures assume (risk 19 in §12); most line-number pointers;
whether a favour's item is removed after a reload (risk 24); what the server checks on `complete_task`.

**Open with the user:** as §13.8 of the plan, plus the sign-off page answers.

**Not done:** no confirmation review of the rewritten plan. One is recommended before building, on the
opt-in contract (§4.10) and the server touchpoints (P10-S, DL30).

**Status:** ready to build from wave 0; nothing built.

### Sign-off folded in, 2026-12-02

Source: `deduction/SIGNOFF_ANSWERS_2026-12-02.md` (S1 to S20). Every item except S7 (the server holds the
solution) is folded into the plan; S7 is being designed in `deduction/SERVER_SOLUTION_DESIGN.md`, and the
grading and server sections (§5.5 grading, P10-S, DL30, §4.10) were left as they were.

- **S1** optional `guiltyCount` (§3.1, §4.1, §4.3 stated-count step, §5.1, §6.3 two rows, §7.9, DL5,
  DL10, §11.1 conformance cases, §11.5 cases, §13.2 row).
- **S2, S16** §4.3 worked "always guilty" profiles (`sigil`, `scribe`, `marked`); P1 says a handle is
  never proof alone and is sometimes shared by an innocent.
- **S3, S12** §3.2 "Clues come from what a lock hides" and "Truth only"; §7.1 bullet; new lint **DL31**
  (⚠️ a suspect's own story grants their own cell); §9.5 row; DL range now DL1 to DL31.
- **S4** `favours.<s>.reward` (§3.4, §4.1, §5.3 tag row, §5.5 `doFavour`, §7.3, §8 key checks, §11.3,
  fixture A's flavour reward `a_marsh_tip`); the out-of-scope `grants`/`onThanks` line removed.
- **S5** §3.9 "Stakes that feed the end game" and Eldritch Hacker's default `costly`; §4.4 three count
  globals (server side: see the design note); DL9(a) counts a gate on them; DL13 declares them when read.
- **S6** no `voice` key: the framing is the mission's (§3.11 Framings). §6.3's Pulp column became a
  Mission override column; the optional `deduction.strings` map (eleven keys) replaces it; fixture A
  carries its pulp lines as `strings`; DL9 (stakes overrides keep the engine line), DL15, DL19, §10 and
  §11 rows updated; Q9 points at Q19.
- **S8** fixture B keeps every mechanic and id but is a SAFETYNET "find the ENTROPY agents" case
  (`verdictNoun` "ENTROPY agent" / "Not an agent", Nair the handler); `disableAttacks`, the no-combat
  routes, `completion` scoring and the forensic device-list tab stay, so §9.5 loses nothing. Build order
  stays B, A, C, D. §3.12's IS skin became SN (the SAFETYNET game); the DL10 mutation uses "Not the
  ENTROPY agent".
- **S9** P12 rewritten: lockouts never tamper; a wrong accusation may (§3.12, §7.11).
- **S10** §10.4: Phase 10b outside the core, all of it before the first real mission, plus showcase
  scenarios (new packet P10b-SC).
- **S13** §1 first-mission sketch: an Eldritch Hacker lodge at the R'lyeh Society (placeholder for a
  Cult of Cthulhu), drawing on office-life needs, the pen-testing kit and social media; the Incident
  Simulations sketch dropped; Tesseract renamed everywhere (EH-I became EH-S).
- **S14** `nudge` required (DL1 error when missing); every fixture sets it.
- **S15, S17, S18, S20** wave 0 starts now; P11 only where the story has a timeline; a warned device that
  names its suspect may be the only close route (§3.8, §7.4, DL12 ⚠️); §1 "The main loop".
- **S19** Follow the money kept, only once E10 grants per payment, and not in the first mission.
- **Records** §13.1 Q14 to Q34; §13.8 down to its four open items; header status updated.

**Not done:** S7 (pending its design note); no review of these edits has been run. The confirmation-review
recommendation that was in §13.8 still stands: review the folded plan before building.

### Server-held solution folded in, 2026-12-02

Source: `deduction/SIGNOFF_ANSWERS_2026-12-02.md` S5 and S7, and the design note
`deduction/SERVER_SOLUTION_DESIGN.md` (§6, plan impact). The plan now states the design itself; the note
stays as supporting reasoning.

- **Scope and header.** §1 in-scope bullet for the server-held solution; the "grading stays in the
  browser" out-of-scope line replaced by what stays out (ink served whole, a strict claim trace, secret
  consequences, a stat scaler); two new rows in "Status of the parts it builds on"; header status line.
- **Design summary.** §3.1 truth on the server only; §3.2 `revealsFacts` as the preferred pickup route;
  §3.3 "Press a wary witness" (optional; uses the forced `#report` tag and a tamper whose `text` names who
  talked); §3.4 server decides the backfire; §3.8 "Disclosure"; §3.9 the S5 globals renamed to the
  design's (`deduction_wrong_calls`, `deduction_missed`, `deduction_right`, `deduction_solved`) and the
  rule that nothing outcome-based is written before close under `reveal: "end"`; §3.10 debrief from the
  reveal.
- **Data contract.** §4.1 "What the browser receives" (kept, removed, derived lists; `guiltyCount`,
  `strings` and `nudge` public) and "Who runs each action"; §4.2 cells withheld until earned (DL30
  reversed); §4.4 server-written globals with the memo and unions, `mission_failed` sticky, counts
  declared only when read; §4.5 case record on the server, client globals `ded_hint`, `ded_pv`, `ded_pf`,
  `ded_pc` (the `deduction_case`, `ded_v`, `ded_fav` globals removed); §4.10 invariants 6, 7 rewritten,
  invariant 10 and T10 added, "Answer key" rewritten.
- **Engine.** §5.1 skeleton input to `cellsOf`, "Held cells are enough", server-and-debrief-only marks;
  §5.3 verdict tags awaited with the state write before the request; §5.4 `fail_mission` split; §5.5
  rewritten around the route client (verdicts, `claimCell`, close, retry, Finish as one request, favours,
  persistence, offline queue, effects replay); §5.7 foes named by role; §5.8 port moved to
  `lib/break_escape/deduction_eval.rb` plus `action_condition.rb`; new §5.14 "The server's part".
- **Board and authoring.** §6.2 model inputs (case view, reveal-merged social); §6.6, §6.7, §6.8; §7.2
  press pattern with ink and trigger; §7.3, §7.4 notes.
- **Lints.** DL30 reversed (a cell the server can neither earn nor check); the design's lint became
  **DL32** (the plan already had DL31, truth only); a second new error **DL33** (a client route writes a
  server-written global); DL9(k) warns per `at: "verdict"` under `reveal: "end"`; DL13 and DL9(a) use the
  new count names. Range now DL1 to DL33.
- **Packets, tests, risks, decisions.** P10-S replaced by P10-S1 to S3 (`opus55`, wave 2, with a route
  stub for P10-U1/U2); P10-B owns the `lib/` port; §10.3 owners; §11.1 held-cells property; §11.3 runtime
  tests against the stub; §11.6 live proof; new §11.9 Rails tests; risk 21 rewritten, risks 25 to 28
  added; §13 rows rewritten; §13.8 lists the design's four open points as adopted pending confirmation.

**Favour rewards:** server-run, like `onBackfire`, and never shipped (one rule: no action list ships).

**Engine gap noted:** whether a forced `#report` writes the `reports` band flag; the press pattern falls
back to a trigger on `npc_reported` (P10-I1 checks).

**Not re-checked:** fixture cell ids against DL32 (a fixture id that contains a clue id would now be an
error); the schema's handling of a derived `skeleton` key (it is never authored; DL19 could reject it);
§2's process text beyond the T10 rename; the line-number pointers in the design note.

**Not done:** the confirmation review of the whole folded plan, now due before wave 0. It should stay on
Opus for the server sections (§4.1, §4.10, §5.14, P10-S1 to S3).

## Round C1 fixes (engine)

2026-12-02. Findings: `reviews_2026-12/C1_ENGINE.md` (all but E22) and `C1_DESIGN.md` C1-3, C1-4, C1-7
(§11 half), C1-8. Each finding has its outcome line in the review file.

- **Server (§5.14, §4.1).** `skip_task!(trusted:)` and the deduction tasks in `serverCompletedOnly`, so a
  lost case can finish (E1); the six routes on `with_game_lock` (E3); per-route repeat answers (E5); a
  route's `closedBy` closes that route only, and award paths skip a faded cell (E6); *room of a route* in
  `lib/break_escape/deduction_routes.rb` (P10-B), shared by the claim check and DL8, no memo (E8); the
  `gate_splits?` mirrors owned by P10-C2a (E9); `game.rb` scope widened and the memo written only with a
  case (E10); server-run `unlock_door`/`unlock_object` (E16) and cell grants (E17); the conclusion task's
  token recorded only without a warning, and Finish records the conclusion itself (E18); `effects`
  pruned against stored `ded_ran:*`.
- **Runtime (§5.5, §4.5).** The route client applies server writes with a dispatch `clientTs` (E2); one
  ordered request queue, a close never overtaking a verdict (E4, C1-4); claim options table for `{ via,
  id }` (E20); `ded_pf` written before the request (E21); merges through `grant_fact` with `entry` (E12); a
  tamper effect runs only once its mark has synced (E13, option (a), because client triggers also tamper);
  the two fade globals in one delta with an install repair (E23).
- **Lints and tests.** DL30 errors on a room-less trigger route (C1-3, server half); DL7 counts award
  routes as closed by a fade; P10-C2a's DL30 text and §11.5's DL30 cases match §8 (E7, C1-7); §11.5's
  `guiltyCount` case uses B's one guilty (C1-8); §11.3 and §11.9 cases for each fix; T5 goldens (E14);
  T10's live check in P10-T-B (E15).
- **Process.** §2 puts P10-B and P10-S1 to S3 on `opus55` (E19); §10.3's `social-intel.js` exception
  (E11).

**Left to the design fixer:** C1-3's fixture half (A's and D's KO-drop routes become the dropped item's
`revealsFacts`), C1-4's C bridge check, C1-7's fixture half (B's `hr_summary` `revealsFacts`).
`SERVER_SOLUTION_DESIGN.md` §3.1 and §3.2 still describe the route client as applying writes through
`ApiClient.post` and name `mergeEarnedFactEntries`; the plan now supersedes both.

## Round C1 fixes (design)

2026-12-02. Fixer for `reviews_2026-12/C1_DESIGN.md` (all but C1-3, C1-4, C1-8 and C1-7's §11 half) and
`C1_ENGINE.md` E22; also the fixture halves of C1-3, C1-4 and C1-7 handed over by the engine fixer.

- **Leaks (C1-1, E22).** Outcome parity: a shipped condition or ink branch on one suspect's
  `deduction_outcome_<s>` exists for every suspect with the same value, and a per-suspect stake global is
  written on both outcomes of the verdict (§3.9, §7.4, §7.10). DL32 gains (c) parity, (d) per-suspect
  globals and (e) all-guilty tamper sets, with mutations and §11.5 cases; T10 gains a parity scan over the
  bootstrap and the served ink and a skeleton-key check (§4.10, §9.5, §11.7). A's and C's credits now
  have lines for every suspect, A's "watched" key lines read the verdict, Venn's `lose_ally` runs on both
  of her lists. Found on the way: A, C and D named cells by clue, which the skeleton ships; every fixture
  cell is now `<f>_<s>_<slot>` (`_n` in a oneOrMore slot) and DL32(a) matches word by word. Parity over
  server-composed ending lines is adopted pending the user (§13.8).
- **Fixtures.** Truth-only kit grants in C and `_why` on D's shown items (C1-5); A's sanctum warden on
  `deduction_wrong_calls >= 1` proves S5 (C1-6; C stays on its `at: "verdict"` costs, since its counts
  land at close where it ends); KO-dropped keys carry `revealsFacts` (C1-3), B's HR summary too (C1-7);
  C's bridge asserts the close follows the verdicts (C1-4).
- **Text.** Tamper lists mix innocent and guilty cells (C1-2); §3.3, §3.4, §6.2, §6.3, §7.2, §7.9, §9.5,
  §13.1, P1, §1 and the `guiltyCount` note (C1-9 to C1-21).

Not done: `SERVER_SOLUTION_DESIGN.md` does not state outcome parity (the plan supersedes it). The K
packets must write every suspect's accusation knot with both arms (§7.4); no lint can check the tone.

## Round C2 fixes (engine and minors)

2026-12-02. Fixer for `reviews_2026-12/C2_ENGINE.md` (all) and `C2_DESIGN.md` (C2-D2, D5 to D10, D12, D13). The leak findings C2-D1, D3 and D4 belong to the opus55 fixer.

- **C2E-1 (blocker).** `#grant_fact` sends `{ source: 'ink', npcId }` in §5.3, the §5.5 method list and §11.2; the runtime forwards its options to `social-intel` `grantFact`.
- **Majors.** Escalation tokens split into `e:<n>:v` and `e:<n>:c` (C's credits line survives). DL32(c) fires unless every suspect tests the same value (also C2-D2), with a two-of-three §11.5 case. On the sync row every deduction check reads `player_state` only, and the memo follows `server_credit_global_names` (a §11.9 case through the narrow load).
- **C2-D5.** DL6, the reachable set and *Room of a route* treat a held item's `revealsFacts` KO drop as room none; DL6's mutation puts `revealsFacts` on Haddad's items and states the lints that fire.
- **Minors.** Skipped solved task reaches the browser (`skippedTasks`); Finish rechecks conclusions; `source: 'mail'` and via-only matching; `unlock_object` branch; bootstrap filters the payload only; retry clears `deduction_verdict_<s>`; `ded_pc` written at enqueue; test file rename; ownership gaps (C2a on `opus55`, `around_action` line, DL28/DL29 in C2b-2, `globalVarOnKO` in DL33, risk 24, ink-text example); tamper is at most once; D6 to D10, D12, D13 text fixes.
- **Not fixed.** C2-D11 (C's first wrong call as a shortcut: a design decision for the planner). C2-D1, D3, D4 left to the leak fixer.
- **Collisions.** None seen; edits were small, found by text, and the plan file is shared, so the commit holds whatever the leak fixer had written at that moment.

## Round C2 fixes (leaks)

2026-12-02. opus55 fixer for `reviews_2026-12/C2_DESIGN.md` C2-D1, D3, D4, and D11 (handed over by the orchestrator after the engine fixer left it).

- **C2-D1 (blocker).** `debrief.closingLine` is server-held: Removed in §4.1, sent in `deductionReveal`, read from there by §6.7; invariant 10, T10 and §11.9 check it.
- **C2-D3.** "Text parity" beside outcome parity (§3.9, §7.10): shipped words never pair a suspect with an unearned cell's clue; DL32(f) warns where it can see names next to clue words. A's key credits name the role; C's reader hint moves into the cell's text.
- **C2-D4, option (a), adopted by the orchestrator pending the user.** In a case the server withholds what ties an item, object or hook to a cell (§4.1 "Room and NPC data in a case"): unearned `revealsFacts` ids, cell grants in shipped actions (a route form resolved by `deduction/fact` with no `fact`), hooks on `se_intel_<cell>` (now `onEarn`, a server-run `set_global` list), and text-form timeline entries (fact form, new packet P10-CB, Sonnet). Inventories ship under a comparable-items rule. T10 scans room and container answers; §1 softened; §13.8 records the decision and the best-effort limits. DL14, DL27 and DL32(f) gain checks; P10-S1, P10-U1 and P10-E scopes grow.
- **C2-D11.** C's HaX code is gated on no contact left to open the bedroom; the contacts' offer is a charged ask, so a first wrong call costs something in play.
- **Left.** Ink stays served whole; NPC inventories, object texts and the skeleton's slot counts ship (listed in §13.8). The user should confirm option (a).

## Round C3 fixes

2026-12-02. Fixer for `reviews_2026-12/C3_DELTA.md` (7 majors, 8 minors; all fixed, outcome lines in the review).

- **Withholding (C3-1, C3-12).** `withhold_case_ties!` moves inside `filter_container_contents`, whose five callers are every container answer (`GET /container`'s three branches, the `POST /unlock` object answer, the sign-in desktop); the bootstrap's `playerInventory` echo is withheld too. T10 and §11.9 scan every path, with non-case goldens.
- **Route claims (C3-2, C3-3, C3-9, C3-10).** Cell grants are numbered per source (`"route": <n>`, `DeductionRoutes.cell_grants` in P10-B, shared by rewrite, claim and DL30); a claim `{ via, id, n }` earns only that grant's cells. A pending `ded_pr:<via>:<id>:<n>` joins the ordered queue and the `game_loaded` retry. Only `triggerOnInteract`, `triggers` and timers can claim; a cell grant elsewhere is a DL30 error. `claimRoute(options, n)` uses U1's single mapping.
- **Packet order (C3-4, C3-11).** S1 keeps the earn points through one `earn_cells!` (item stamp and flag rewards via `stamp_earned_facts!`, a feed post via `reveal_feed_post!`, the claim); `onEarn` and the server writes on the add and `feed_post` answers move to S2, which builds the split and memo. Scopes, §5.14 Files and §10.3 widened; U1 gains an `api-client.js` hunk and the full `inventory.js` scope.
- **Fixture C (C3-6).** HaX's office code also opens when each contact is waiting, KO'd or wary. `deduction/sim/` now models wariness (500 combinations, door ask as a charged atom): 40 strand without the wary term, 0 with it. Office confirmed needed (travel log, Novak's bag, badge clone). New bridge `deduction-c-wary`.
- **Tests (C3-7).** §11.3 bullets for the route form (P10-E), `claimRoute` and `ded_pr` (P10-U1), and the `inventory.js` hunk with a non-case spy recording (invariant 6, live code).
- **Lints and minors.** DL32(f) comparable items split into a `type` error and a name warning (C3-5); the already-held add reads the stored copy (C3-8); A's hub keys on `a_key_sighted` (C3-13); `onEarn` skipped for a KO'd suspect (C3-14); DL27 covers status-row states (C3-15).
- **Left.** A's `key_seen` knot still names Okafor (ink served whole, §13.8). The wary gate lets a player who presses the last willing contact into wariness get HaX's code instead of spending 15 influence on the door; judged fair (pressing costs that contact's clues). A delta check of this round is still due.

## Round C4 fixes

2026-12-02. Fixer for `reviews_2026-12/C4_DELTA.md` (3 majors, 5 minors; all fixed, outcome lines in the review).

- **Flag-reward server writes (C4-1).** P10-S2 adds the case-only `add_server_writes_to_answer!` to the `submit_flag` answer and the `/unlock` object answer, the two answers that carry `process_flag_rewards`; P10-U1's new `flag-station-minigame.js` hunk applies a case answer's writes with a dispatch `clientTs`. Non-case answers stay byte-identical (tested against the base hash).
- **DL32(f) name warning (C4-3).** Checked only once the `type` error passes; fires on a clue-label word missing from a comparable item's name. Clean A and D are quiet; §11.5 restated.
- **Fixture C release (C4-4).** HaX's office-code gate gains `c_released_<s>` per contact. The sim's `haxGate` now reads the ink's four terms (waiting, KO'd, released, wary), not presence: `node run.js C` (Node 22) gives 0 of 500 strand; 40 with `HAX_NO_RELEASE=1`, 40 with `HAX_NO_WARY=1`, 120 with both. A broken `extra.js` replay (missing its `released` set) fixed and a mirrored release replay added; new bridge `deduction-c-release`.
- **Minors.** Case ties withheld inside `client_inventory` and `item_for_answer` and on the flag-reward item (C4-2); cells live only in `earned`, the feed union and `earnedFacts` never hold one, and a refused feed cell's entry is left out (C4-5); `flagRewards` cell grants stripped from what ships, DL30 exempts them (C4-6); §11.3 tests the `feedPost` and flag-station hunks, the spy adds the reward note, and `clientTs` is taken only with the runtime installed (C4-7); `ded_pr` keeps `{ via, id, n }` in its value (C4-8).
- **Left.** Nothing. A quick delta check of this round is still due.

## Round C5 fixes

2026-12-02. Fixer for `reviews_2026-12/C5_DELTA.md` (0 blockers, 0 majors, 6 minors; all fixed, outcome lines in the review).

- **Feed answer (C5-1).** The case-only omission of a faded cell's `fact` entry moves inside `feed_answer`, so the live answer, the bootstrap's `feedPosts` and the phone answer agree; the §11 cells bullet checks all three.
- **Tests (C5-2, C5-3, C5-4).** The network-answer test names an unplug answer's `added` item; the four `onEarn` answer checks move to S2's `deduction_routes_test.rb`, with the non-case answers recorded at S2's starting commit; U1's proof lists the existing tests naming `flag-station-minigame.js` and `api-client.js`.
- **Flag answers (C5-5, C5-6).** The flag station applies server writes after `processRewardEvents`; on `/unlock` the global lands before the cell is granted, so §7 tells authors to read the `onEarn` global, never `se_intel_<cell>`; S1's Scope column agrees with §4.1.
- **Sim ids.** P10-A's packet row and §11.1 say the sim's clue-named cell ids (`a_marsh_sigil_ring`) are renamed to `<f>_<suspect>_<slot>` (`_1`, `_2`) when ported to `test/js/fixtures/social_deduction/`.
- **Left.** Nothing. This ends the review: rounds C1 to C5 are complete, and the plan is ready to build from wave 0.

## Wave 0 spike fold

2026-12-02. opus55 fold of the four wave 0 spikes (P10-F1 to F4; findings in `DEDUCTION_BUILD_LOG.md` "Wave 0") into the plan's current-design text, each claim re-read in the code first.

- **Hidden foe reveal.** `reveal_hostiles` calls `stateSync.requestSoon()` once after its reveals (§5.4 table, §5.7, P10-E's row, §11.3, §13.7): `setNPCVisible` records `npcVisibility` but asks for no save, so an unloaded-room reveal waited for the 30 s sync or `pagehide`.
- **Load pickups (§5.2, P10-D, §11.3, §13.3).** Every restore, a seeded first load included, emits before `game_loaded` (`roomId` null, no POST; a restored notes item emits nothing). The engine's own notepad add emits after `game_loaded` on every load, so the ignore map gains one `notepad` entry (with a game id); start-item entries apply only to the client's fallback branch when no saved inventory is sent. Tests restated.
- **KO on reload (§5.5, §5.5 API list, P10-F2 row, §11.3, §12 risk 2).** The engine's reload path is `restoreHostility` plus `redropPending`, silent. `reconcileKOs()` is kept, now stated as the runtime's own new sweep (P10-U1) that reads `isNPCKO`, because the reload emits nothing a listener could catch; removing it would lose a reloaded KO's verdict.
- **Finish (§5.5 step 4, §5.14 "Unsettled", §11.9).** The handler's `recheck_pending_mission_conclusions!` runs always, also when every token is recorded: a state sync never rechecks a pending conclusion.
- **End order and the gate (§5.4, §5.5).** `mission_concluded` and the conclusion screen come before `objective_task_completed:<id>`; `bond_visualiser` opens over anything, only `success` waits. The gate is read only from `settled` (a skip's warning is dropped by the client). A credits entry's `/conclude` concludes without the conclusion task and with no live `mission_concluded`.
- **Loss credits on reload (§5.4, §9.4 D's reload, §12 risk 15, §13.5, §13 AP note).** The engine already replays them under "MISSION FAILED" (`objectives-manager.js:1461-1467`); main.js refs now `:229-239`. AP-2 closed as done in `APPROVAL_LOG.md`.
- **Debrief in a concluded mission (§5.5, §11.3).** New rule: with the mission concluded and the case closed but not finished, `openDebrief()` neither waits nor launches (the mission-over visualiser never closes and sits above the minigame layer); it runs Finish once with the ending warning skipped, so the record and credits land; the debrief view is lost in that case only.
- **Offline credits title (§5.4, new packet P10-OT in wave 1, §10.3, DL9(h), §12 risk 15).** The orchestrator's decision: fix at the source. `OFFLINE_TITLE` in `music/conclude-mission.js` becomes "RESULT NOT YET RECORDED" for every mission; Sonnet, its own test; DL9(h) asks nothing for the offline case.
- **Doors and console state (§8 DL8, §9.4 D, §9.2 bridges, §11.6, §12 risk 4, P10-F4 row).** Console globals go through `writeGlobal`; door unlocks persist in the server's `unlockedRooms`, so fixture D's `game_loaded` twin is dropped; a mapping unlock needs no `unlockable` or encounter, an ink unlock needs both; phone chats in playtests open through the phone item or `MinigameFramework.startMinigame('phone-chat', …)`.
- **Left.** Nothing from the spikes. The concluded-mission debrief rule is a design choice of this fold and may want the user's eye.

## Wave 0 fold, round 1 fixes

2026-12-02. Fixer for `reviews/W0_fold_R1.md` (1 blocker, 3 majors, 6 minors; all fixed, outcome lines in the review).

- **P10-OT needs the user (W0R1-1).** Filed as AP-3 in `APPROVAL_LOG.md`, Pending. Invariant 9 lists it as pending approval; P10-OT's row, §5.4, §10.3, DL9(h) and risk 15 say it is held until AP-3 is approved, with the decline fallback (DL9(h) asks nothing). §10.3's engine-batch question names `music/conclude-mission.js`. Wave 1's other packets do not wait.
- **Concluded-mission detection (W0R1-2).** A credits entry's conclusion emits no `mission_concluded` and sets no `missionConcludedAt`; the runtime now also reads `BondVisualiser.isMissionOver()` (an existing method, true only after a conclusion opened the visualiser), polled every 250 ms while the case is closed and not finished. A due retry is declined without a view, then Finish once. P10-U1 owns it; new §11.3 case.
- **Event order (W0R1-3).** §5.4 and §5.5 give both orders: the `completeTask` POST path concludes first; `applyServerWrites` (Finish and other server credits) runs globals, tasks, then the conclusion.
- **`reconcileKOs` owner (W0R1-4).** P10-U1 builds the method and its close, submit and model-build calls; P10-U2 wires its `game_loaded` and `room_entered` listeners. Rows, §5.5 and §11.3 agree.
- **Minors (W0R1-5 to W0R1-10).** Flag-task caller label; P10-OT's proof assertion per branch; DL9(h) does not read credits lines; `startEndingReplayMusic` file named; risk 2's accepted case restated for fallback adds; fixture D's early console unlock accepted in §9.4.
- **Wave 1 rows.** Only P10-OT's row changed (held, proof wording). A, D, E, CB, G and H1 untouched.
- **Left.** AP-3's answer. A ⚠️ lint for a credits entry whose global can be set while the case is closed and not finished (the review's suggestion) is not added.

## Wave 0 fold, round 2 fixes

2026-12-02. Fixer for `reviews/W0_fold_R2.md` (1 major, 8 minors; all fixed, outcome lines in the review).

- **Concluded-mission Finish (W0R2-1, -2, -4).** §5.5 retries a failed or unsettled Finish silently every 30 s and on `online` until settled; the decline in that branch is `declineRetry({ show: false })`; the `:944` citations are now `:935`. New U1 §11.3 cases.
- **`reconcileKOs` (W0R2-3).** Called first in U1's `getState()`.
- **Wave 1 text (W0R2-5, -6, -8, -9, -7).** No-runtime wording, singular clue toasts, ignore-map key fields, bare `#deduction_favour` names the conversation's NPC, nested action lists keep the caller's options.
- **Code follow-ups.** P10-E commit 2ae534573 (toast singular, `onConfirm` and gated-remove options); P10-G commit 0fe2e646b (bare favour suspect).
- **Left.** Nothing.

## Wave 1 R1 fixes

2026-12-02. Fixer for `reviews/W1_R1.md` (1 major, 8 minors; all fixed, outcome lines in the review).

- **"(after the call)" dropped (H1-1, H1-5).** Orchestrator's decision: no `reveal.fadedAfterClose`, no `afterCall` string. A destroyed cell reads "Evidence destroyed"; the debrief judges closed routes and destroyed cells on the current globals (§6.2, §6.3, model header). Code: P10-H1 commit 9b3d66caf.
- **Code (E-1, E-2, E-3).** Route form with no runtime warns once; `grant_facts` loses `entries` in the key table; `grant_fact`'s `fact` is optional there (§5.4 note). P10-E commit c3b2f21f9.
- **Plan text.** G-1 (§5.3: `#grant_fact` works without a case), H1-2 (§5.14 reveal key layout), H1-3 (§11.4 Venn quote with the room suffix), H1-4 (§6.3 `noteBecause`, `placeUnknown`).
- **Seams.** P10-U1's row gains §5.2's gate pin test and `grantFact` taking `objectId`; P10-B's row gains `matchedClause.forced`.
- **Left.** Nothing.

## Wave 1 R2 fixes

2026-12-02. Fixer for `reviews/W1_R2.md` (1 major, 2 minors; all fixed, outcome lines in the review).

- **E3-1.** Reverted `grant_fact` to `required: ["fact"]` in the key table (the R1 E-3 change lost the missing-`fact` guard for every scenario). §5.4 note now says the table describes authored source and a bootstrap scan recognises the route form by a numeric `route` and no `fact`. Pinned in `action-key-table.test.mjs`. P10-E commit 9ef2ce0ac.
- **E-1a.** Test-only reset for the warn-once flag; the no-runtime test is order-independent.
- **H1-6.** §6.2 `destroyed` is `{ label, place, recovered, line }`.
- **Left.** Optional: error on an authored `route` key in `check_action_keys` (P10-C or later), not done.

## Wave 2 client R1 fixes

2026-12-02. Fixer for `reviews/W2_client_R1.md` (1 blocker, 13 minors; outcome lines in the review). Code: f36156f41 (P10-U1, U2 tests, mail hunk), 82d95caac (P10-H2).

- **W2C-3 (blocker).** The `isMissionOver()` poll now sets `concludedSeen` and stops itself; a failing Finish retries on `finishRetryMs` and `online`. Poll-path test added.
- **W2C-5, 10, 12.** No retry of a 4xx Finish; `reconcileKOs` honours `disableAttacks`; radios keep `aria-checked` only (plan §6.4 corrected).
- **W2C-1, 4, 6, 11, 13, 14.** Mail `source` gated on the runtime; `ded_ran` after the tamper wait; `ded_pv` keeps `source` and `earlyOpen`; held-nudge drop tested; dead fallback string removed; repeat announcements re-read.
- **W2C-9.** Plan §5.5 note: client effects may run under the credits.
- **W2C-2.** No code change: no person or phone ink calls `se_influence`, so binding changes nothing in existing SE scenarios. **Left:** W2C-7 (P10-S3), W2C-8 (P10-W).

## Wave 2 client R2 fixes

2026-12-02. Fixer for `reviews/W2_client_R2.md` (1 major, 4 minors). Code: P10-U1 commit (`deduction-runtime.js`, runtime and board tests).

- **R2-1 (major).** A `tamperBusy` token set: two overlapping `runEffects` of one tamper token run the effect once. Test fails without the fix.
- **R2-2.** `runWaitingTamper` is single-flight and guards an empty shift; the `game_loaded` chain still flushes and launches the debrief. Test added.
- **R2-3.** A concluded mission's failed decline step retries only when `keepsEntry` (no forever-retry on a 4xx). Test added.
- **R2-4.** Plan text (§5.5 effects paragraph, :2224, P10-U1 row, risk 26) and the runtime comment now give the real order: confirm, mark, fade; `stateSync.sync()` of the mark precedes the fade's writes.
- **R2-5.** Board test for the repeated announcement (zero-width toggle).
- Test files run: the six deduction files plus 61 others naming the touched modules pass; `capture-log` and `lab-ux-ui` fail with no link to deduction.

## Wave 2 server R1 fixes

2026-12-02. Fixer for `reviews/W2_server_R1.md` (0 blocker, 0 major, 8 minors; outcome lines in the review). Code: 4f09eb2b5 (P10-S1), 25051d12a (P10-S2).

- **m1, m3, m5, m6, m7.** Globals read per action; `v2:<s>` token after a retry; `deductionFinishEnds` in the bootstrap once disclosed; favour refused after close (422); an invalid profile rule refuses with 422 `case invalid` instead of grading everyone clear. Tests for each.
- **m2, m8.** Goldens for sync_state, door, unlock, npc_workaround and inventory echo recorded at 1853ca55c; a start item no longer earns a cell in a case (server fix, no new lint).
- **m4.** No code change: in an `anytime` case a wrong call at close does not count toward escalation.
- **Plan.** §5.14 "Retry" now says retry also clears the `none` verdicts the close filled in, and names the `v2:<s>` token.


## Wave 2 server R2 fixes

2026-12-02. Fixer for `reviews/W2_server_R2.md` (0 blocker, 0 major, 3 minors, 2 nits). Code: P10-S2 commit.

- **N1.** A favour repeated after close replays its stored answer; a new favour after close is still 422 `case closed`. Test added.
- **N2.** Passed to P10-C2b (validator file, not touched).
- **N3.** Plan §5.14 now describes m5, m6, m7 and m8, and the retry sentence says `""` is written only for cleared `final` verdicts.
- **Nit.** Golden comment in `deduction_t5.rb` says `git archive` extract.
- Proof: 12 deduction Rails test files, 207 runs, 0 failures; rubocop clean on touched files.

## Wave 2 client R3 fixes

2026-12-02. Fixer for `reviews/W2_client_R3.md` (0 blocker, 0 major, 4 minors). Code: P10-U1 commit.

- **R3-1.** `waitingRerun` flag: a `sync-ok` during a waiting run's failing confirm triggers one more pass. Test added.
- **R3-2.** A failed decline whose answer carries a disclosed case goes on to `finishDebrief`. Test added.
- **R3-3.** Plan section 5.5: the fade goes out in one delta after the mark's; no confirm follows the mark.
- **R3-4.** `installed` re-checked after the tamper confirm; an uninstalled runtime does nothing. Test added.
