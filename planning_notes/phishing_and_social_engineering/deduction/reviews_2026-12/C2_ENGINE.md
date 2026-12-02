# C2 review: engine, server and validator half

Scope: plan §2, §4 (incl. §4.10, invariants, T0-T10), §5 (incl. §5.14), §8, §10, §11, §12.
Reviewer: C2 engine. Base for the C1 fixes: `git diff be122e902 HEAD`.

## Findings

Line numbers are `DEDUCTION_IMPLEMENTATION_PLAN.md` at c9a5483aa unless a file is named.

### C2E-1 (blocker). The ink `#grant_fact` tag still sends no NPC, so the main clue route can never earn a cell (C1 E20 not fixed end to end)

**Outcome (round C2 fix, engine and minors):** fixed (plan §5.3 tag row, §5.5 method list, §11.2). `#grant_fact` sends `{ source: 'ink', npcId }`, `runtime.grantFact` forwards its options to `social-intel` `grantFact` (`social-intel.js:195`), and §11.2 pins the `npcId`.

- Plan: §5.5 "Where a claim's route comes from" (l.2315) says ink `#grant_fact` reaches `grantFact` with
  `{ npcId }`, giving the claim `{ via: 'npc', id: npcId }`, and "any other caller gets no claim and the
  cell is not granted". But §5.3's tag row (l.1824) still has the tag call
  `window.deductionRuntime.grantFact(id, { source: 'ink' })`, the §5.5 method list (l.1997) still reads
  `runtime.grantFact(factId, { source })`, and §11.2 (l.5712-5714) asserts the tag passes `{ source: 'ink' }`
  exactly. P10-G (Sonnet, l.5399) builds from §5.3 and its test pins the wrong call.
- Code: `grantFact` takes `npcId` as an option (`public/break_escape/js/systems/social-intel.js:195`);
  nothing in the tag path supplies it today.
- Effect: built as written, every witness clue from ink (fixture B's, A's, C's and D's main route) is a
  claim with no route; `claimCell` refuses it locally or the server refuses it, and no cell is ever
  granted from talk. The U1 node case passes (it calls `grantFact` with `{ npcId }` directly), so the
  seam between P10-G and P10-U1 is untested until the first live fixture.
- Fix: §5.3's row, l.1997 and §11.2 pass `{ source: 'ink', npcId }` (the conversation's NPC, as the
  `#verdict` row already uses it), and `runtime.grantFact` forwards its options to `social-intel`
  `grantFact`. Add a §11.2 case: `#grant_fact:x` with `npcId` set calls the runtime with that `npcId`.

### C2E-2 (major). One escalation token covers both timings, so a step's close-time half is dropped (fixture C's "network scattered")

**Outcome (round C2 fix, engine and minors):** fixed (plan §4.5 `ded_ran`, §5.5 verdicts, §5.14 record `ran`, verdicts, Finish; §11.9 escalation-token case). Tokens `e:<n>:v` (verdict) and `e:<n>:c` (Finish).

- Plan: §5.14 "Verdicts" (l.2706-2707): at a verdict the server runs each escalation step reached
  "whose effective timing is `verdict`" as token `e:<n>`; "Finish" (l.2749-2751): non-task actions are
  "filtered by `c:<s>` / `e:<n>`". Suspects have two tokens (`v:<s>` at the verdict, `c:<s>` at
  Finish); escalation steps have one.
- Fixture: C's step at 2 wrong (l.4863-4869) mixes `set_global c_pull_out` (`"at": "verdict"`) with
  `set_global c_network_scattered` (default timing, close, under `reveal: "end"`; a credits line).
- Effect: the verdict run records `e:2`; Finish then filters the step out, so `c_network_scattered` is
  never written and C's credits line never shows. Any mixed step in any mission loses its close half.
- Fix: give escalation two tokens like suspects (`ev:<n>` at the verdict, `e:<n>` at Finish; add the
  new one to §4.5's `ded_ran` list and the record's `ran` example), or say the verdict run records
  `e:<n>` only when the step has no close-timed action. Add a §11.9 case with C's mixed step.

### C2E-3 (major). DL32(c)'s firing rule is ambiguous, and one reading reopens the C1-1 leak

**Outcome (round C2 fix, engine and minors):** fixed (plan §8 DL32(c); §11.5 two-of-three case, C's credits without Novak's line).

- Plan: DL32(c) (l.4034) fires when a shipped condition tests one suspect's `deduction_outcome_<s>`
  against a value "when no shipped condition or ink conditional tests that same value for some other
  suspect". T10 and invariant 10 (l.1549, l.1516) demand the set of tested values be **the same for every
  suspect**.
- Effect: read as "no other suspect at all", credits lines testing `wrong_guilty` for two innocents and
  for no guilty suspect are quiet, and still name the innocents (C1-1's leak, one key over). The Sonnet
  C2a builder may take either reading; T10 would catch it only for the four fixtures, not for authors'
  missions.
- Fix: "fires unless every suspect has a shipped condition testing that same value", matching T10, and
  a §11.5 bad case with two of four suspects.

### C2E-4 (major). On the narrow sync row, the plan tells builders to guard the `merge_global_variables!` additions with `scenario_data`, which is not loaded there

**Outcome (round C2 fix, engine and minors):** fixed (plan §5.14 Files and the memo paragraph; §11.9 "The sync row" case). On the sync row every deduction check reads `player_state` only; the memo follows `server_credit_global_names` (`game.rb:362-377`).

- Plan: §5.14 "Files" (l.2608): "Each deduction addition is guarded by
  `scenario_data.dig('social', 'deduction').is_a?(Hash)`", and the sticky `mission_failed` branch and the
  memo union both live in `merge_global_variables!`.
- Code: `sync_state` loads `Game.lock.select(*SYNC_STATE_COLUMNS)` (`games_controller.rb:894`,
  `SYNC_STATE_COLUMNS` l.2821: no `scenario_data`); reading the attribute there raises
  `ActiveModel::MissingAttributeError`. The existing memo readers guard with
  `has_attribute?(:scenario_data)` and fall back to `[]` (`game.rb:362-377`, `407-420`);
  `stored_scenario_data` (`game.rb:1954-1962`) exists for the same reason.
- Effect: a literal build breaks every sync of every game (deduction or not), or, if the builder
  copies the memo pattern for the guard, a deduction game's sticky branch silently never fires on the
  sync row.
- Fix: say that on the sync path every deduction check reads `player_state` only: the sticky branch
  tests `player_state.dig('deduction', 'missionFailed') == true`, and `server_deduction_global_names`
  follows `server_credit_global_names` exactly (memo present: use it; absent: derive only when
  `has_attribute?(:scenario_data)` and the case is a Hash, else `[]`, no write). Add a §11.9 case: a
  `sync_state` on a non-deduction game and on a deduction game, through the real narrow load.

### C2E-5 (minor). A lost case's skip reaches the server only; the browser never learns the solved task is skipped

**Outcome (round C2 fix, engine and minors):** fixed (plan §5.5 steps 2 and 3, §5.14 Finish): the answer carries `skippedTasks`; the runtime calls `objectivesManager.skipTask(id)`, which meets `game.rb:6003`.

- Plan: §5.14 "Finish" runs `skip_task!(trusted: true)` (l.2771-2773); §5.5 step 2-3 apply only
  `serverGlobals`, `serverCompletedTasks` and `serverMissionConcluded` (l.2167-2172).
- Code: `skip_task!` records nothing in `server_write_record` (`game.rb:5996-6030`), and
  `applyServerWrites` has no skipped-task field (`public/break_escape/js/state-sync.js:372-417`).
- Effect: until a reload the objectives panel shows the solved task open and its aim incomplete.
- Fix: the Finish answer names the skipped task (or the case view carries `solvedTask: "skipped"`), and
  the runtime calls `objectivesManager.skipTask(id)` (its POST meets `skip_task!`'s "Already skipped"
  branch, `game.rb:6003`, before the guard).

### C2E-6 (minor). `skip_task!`'s idempotent branch does not recheck the conclusion, so the E18 fix misses a skipped conclusion-aim solved task

**Outcome (round C2 fix, engine and minors):** fixed (plan §5.14 Finish, "Unsettled" and the task list): the handler calls `recheck_pending_mission_conclusions!` once after its task steps; the plain `skip_task!` now reads `skip_task!(trusted: true)`.

- Plan: "Unsettled" (l.2762-2770) relies on `complete_task!`'s idempotent branch re-running
  `recheck_pending_mission_conclusions!` and records a conclusion-aim task's token only on no `warning`.
- Code: `skip_task!`'s "Already skipped" return (`game.rb:6003`) runs no recheck and gives no
  `warning`.
- Effect: if the solved task sits in the conclusion aim and is the only conclusion-aim task that
  Finish touches, a second Finish after the gate is met records its token and never concludes.
- Fix: the Finish handler calls `recheck_pending_mission_conclusions!` once after its task steps (it
  already compares `mission_concluded_at` before and after). Also l.2752 still says plain `skip_task!`;
  make it `skip_task!(trusted: true)` as l.2771 does.

### C2E-7 (minor). The mail row of the claim table does not match the mail client

**Outcome (round C2 fix, engine and minors):** fixed (plan §5.5 claim table, §5.14 route checks, P10-U1 row): P10-U1 owns the one-line `source: 'mail'` change at `mail-client-minigame.js:1233`; `osint` and `mail` match on `via` alone; the DL30 `room` is the author's, not the server's.

- Plan: §5.5 table (l.2319): the mail caller passes `{ source: 'mail' }`.
- Code: the mail client passes `{ source: highlight.id || 'highlight' }`
  (`public/break_escape/js/minigames/mail-client/mail-client-minigame.js:1233`); no packet owns that file.
- Effect: a `mail` route claim is refused as "any other caller". No fixture uses one, so only an author
  meets it. Also, `osint` and `mail` claims carry no `id`; §5.14 should say those two match on `via`
  alone. (DL30, l.4032, asks `osint`/`mail` routes for a `room` that the server never reads; say why.)
- Fix: either P10-U1 also owns the one-line source change in the mail client, or DL18 warns that `mail`
  routes are not supported yet. State the `via`-only match for `osint`/`mail`.

### C2E-8 (minor). `unlock_object` "as for `flag_reward`" describes code that does not exist

**Outcome (round C2 fix, engine and minors):** fixed (plan §5.14 running the consequences, P10-E row): a new `unlock_object` branch skips the persist POST for `deduction_server`; `flag_reward` keeps its POST (`apply-actions.js:276-288`).

- Plan: §5.14 (l.2739-2742) and P10-E (l.5398): `applyActions` treats `deduction_server` "as it treats
  `flag_reward`" for `unlock_object` (no persist POST).
- Code: `unlock_object` always POSTs, whatever the source (`systems/apply-actions.js:276-288`); only
  `unlock_door` has a `flag_reward` branch (l.300).
- Fix: "skips its persist POST for source `deduction_server` (a new branch; `flag_reward` keeps its
  POST)", so the builder does not change the flag-station path (T4 territory).

### C2E-9 (minor). The bootstrap prune of `effects` has no stated write path

**Outcome (round C2 fix, engine and minors):** fixed (plan §5.14 and §11.9): the bootstrap filters the payload only; the record's `effects` shrink on the next deduction request. S1's row says "filter".

- Plan: §5.14 "Running the consequences" and "Reload" (l.2743-2745, 2808-2812): the bootstrap step prunes
  the record's `effects`; §11.9 asserts "the record's `effects` shrink with it".
- Code: GET `/scenario` writes only through `prepare_bootstrap_state!` under the row lock, with a
  predicate in `bootstrap_state_needs_write?` and a writer in `run_bootstrap_writers!`
  (`game.rb:829-837`, `1971-2030`), per SYNC_DELTAS 2.4.
- Fix: either the bootstrap filters only the payload (`deductionEffects`) and the record shrinks on the
  next deduction request, or the prune is a predicate and writer pair there (S1's `game.rb` scope then
  names it). Adjust the §11.9 assertion to match.

### C2E-10 (minor). Retry leaves the server-written `deduction_verdict_<s>` set

**Outcome (round C2 fix, engine and minors):** fixed (plan §5.14 retry): a close writes `deduction_verdict_<s>` for each `final` verdict; retry writes `""` back for each deleted one, in `serverGlobals`.

- Plan: retry "deletes every `final` verdict (and its `v:<s>` token)" (l.2722-2723). Whether a close's
  `final` verdicts write `deduction_verdict_<s>` is not said (the verdict route does, l.2703).
- Effect: if they do, after "Try again" ink reading `deduction_verdict_<s> == ""` (B's report hub,
  l.3464-3467, the pattern §7.4 teaches) hides the choices for suspects who now have no verdict, and the
  browser cannot clear a server-owned global. No fixture uses retry, so unit tests only.
- Fix: say that a close writes `deduction_verdict_<s>` for each `final` verdict and that retry writes
  `""` back for each deleted one (server write, in `serverGlobals`).

### C2E-11 (minor). `ded_pc` is "written before the close request", but a queued close may wait a long time before its request

**Outcome (round C2 fix, engine and minors):** fixed (plan §4.5 `ded_pc` row, §5.5 offline bullet): `ded_pc` is written when the close is enqueued, synchronously; any HTTP answer except a network failure, a 5xx or the format conflict clears an entry.

- Plan: §4.5 (l.1194) and §5.5 offline bullet (l.2292) vs "One ordered queue" (l.2047-2051), where an
  ink close waits behind unanswered `ded_pv`/`ded_pf` entries.
- Effect: if `ded_pc` is written at send time, a tab closed while the close waits in the queue loses it.
  The ink has already passed `#verdict_close`, so an ink-only close route can strand the case.
- Fix: "written when the close is enqueued, synchronously, before any await", as l.2045 already says
  for enqueueing. Also say which answers clear `ded_pf`/`ded_pv`/`ded_pc` (any HTTP answer except a
  network failure, a 5xx or the format conflict), so one bad claim cannot block every close forever.

### C2E-12 (minor). Two Rails test files share the name `deduction_routes_test.rb`

**Outcome (round C2 fix, engine and minors):** fixed (plan §10, §11.9): the lib test is `deduction_route_rooms_test.rb`; S1's proof cites `test/lib/ops_golden_compare_test.rb`.

- Plan: P10-B owns `test/lib/break_escape/deduction_routes_test.rb` (l.5406); P10-S2 owns
  `test/controllers/break_escape/deduction_routes_test.rb` (l.5408, and §11.9's "The lock").
- Effect: the conventional class name `DeductionRoutesTest` in both, one an `ActiveSupport::TestCase` and
  one an `ActionDispatch::IntegrationTest`, gives "superclass mismatch" when `rails test` loads both.
- Fix: name the lib one `deduction_route_rooms_test.rb` (or the controller one
  `deduction_actions_test.rb`). Also P10-S1's proof cites `test/ops_golden_compare_test.rb`; the file is
  `test/lib/ops_golden_compare_test.rb`.

### C2E-13 (minor). Ownership gaps and stale names

**Outcome (round C2 fix, engine and minors):** fixed (plan §2 Models, §10.3, splits paragraph, §8 ink-text rule, DL33, risk 24): `around_action` line named in the games_controller row; C2b-2 lists DL28 and DL29; C2a moves to `opus55`; the ink-text example is `a_okafor_carry_1`; risk 24 reads the case view's `favours`; DL33 lists `globalVarOnKO`.

- §10.3 (l.5523) gives `games_controller.rb` "the six deduction actions and the bootstrap keys only",
  but S1 to S3 must also edit the shared `around_action :with_game_lock, only: [...]` line
  (`games_controller.rb:116-118`). Name it in the row.
- Splits (l.5426-5428): C2b-1 and C2b-2 omit DL28 and DL29, which the C2b row owns (l.5416).
- §2 "Models" (l.214-222): "the lints that ... parse ink" are design-judgement builds on `opus55`, but
  C2a, which now holds DL32(c)'s ink conditional scan, DL31's own-ink scan and DL33's ink `#set_global`
  scan, is on Sonnet (l.5415). Either move C2a to `opus55` or make the ink scans C2b's.
- Risk 24 (l.6519) still reads `ded_fav:<s>`, which §4.5 no longer has; read the case view's
  `favours`.
- DL33 (l.4035) lists client writers but not `globalVarOnKO` (`systems/npc-hostile.js`), which writes
  a global on a KO; add it.
- §8 ink-text rule (l.3985) uses `a_okafor_brass_token` as its example tag; under the new naming that id
  would itself fire DL32(a) (`brass` from `brass_key`). Use `a_okafor_carry_1`.

### C2E-14 (minor). The tamper fix replaces "twice" with "possibly never"; say that this is the chosen direction

**Outcome (round C2 fix, engine and minors):** fixed (plan §5.5 tamper paragraph, §11.3, risk 26): at most once is the stated direction; the fade's two globals go in one `writeGlobal` batch and are synced with the mark's `syncConfirmed()`.

- Plan: §5.5 (l.2035-2041): for an effect holding `deduction_tamper`, the runtime syncs the
  `ded_ran:<token>` mark first and runs the effect after. The server then prunes the effect from
  `effects` (l.2743-2745).
- Effect: a reload after the mark lands but before the fade's own delta lands leaves the effect marked,
  pruned and never run: the cell is not faded. That is at most once, which is the safer direction for a
  teaching game (C1 E13 chose it), but neither §11.3's case (l.5858-5859) nor risk 26 says so, and a
  reviewer may file it as a bug.
- Fix: say in §5.5 that the tamper effect is at most once, and send the fade's two globals in the same
  `writeGlobal` batch and sync call as the mark when the effect runs (one delta, so it is all or nothing).

## C1 findings in scope: status

| C1 | Status in C2 | Note |
|---|---|---|
| E1 trusted skip | Fixed | `skip_task!(trusted:)` and the completed-only derivation are named in §5.14 Files, S2's row and §11.9. Follow-ups C2E-5, C2E-6 (minor) |
| E2 server writes applied | Fixed | `ApiClient.post` applies nothing; the route client calls `stateSync.applyServerWrites(answer, clientTs)` (`state-sync.js:372`, `nextClientTs` l.817), as `ApiClient.unlock` does (`api-client.js:129-131`) |
| E3 `with_game_lock` | Fixed | All six on the list at `games_controller.rb:116-118`. Ownership note in C2E-13 |
| E4 / C1-4 queue | Fixed in design | Order pf, pv, pc and "close only when no pv/pf" hold. C2E-11 (when `ded_pc` is written; which answers clear an entry) |
| E5 repeats | Fixed | Six repeat shapes in §5.14; the queued-verdict replay and refusal paths in §5.5; S2/S3 proofs assert them |
| E6 tamper on award routes | Fixed | `closedBy` per route; award paths filtered through `stamp_earned_facts!` (flag rewards call it too, `games_controller.rb:4482`); DL7(b) |
| E7 DL30 text | Fixed | C2a row and §11.5 match §8. Small `osint`/`mail` `room` mismatch noted in C2E-7 |
| E8 room of a route | Fixed | `lib/break_escape/deduction_routes.rb`, P10-B; on-demand, no memo |
| E9 mirrors | Fixed | `validate_scenario.rb:7588-7600` and `generate_dungeon_graph.rb:512-528` exist as cited; C2a owns both |
| E10 `game.rb` scope | Fixed, with a new problem | C2E-4: the `scenario_data` guard must not run on the sync row |
| E11, E12, E14, E15, E19, E23 | Fixed | Checked against §10.3, §5.5, the S1 proof, T-B's proof and §2 |
| E13 effects replay | Fixed | C2E-14 (at most once, unstated) |
| E16 server unlocks | Fixed | `unlock_room!` (`game.rb:149`), `unlock_object!` (`game.rb:707`). C2E-8 (the `flag_reward` comparison is wrong for `unlock_object`) |
| E17 cell grants in server lists | Fixed | `grant_fact` with `entry` and `grant_facts` with `entries` |
| E18 Finish retry | Fixed for completed tasks | C2E-6 for the skipped solved task |
| E20 claim route | **Not fixed end to end** | C2E-1 (blocker): §5.3, l.1997 and §11.2 still send `{ source: 'ink' }` without `npcId` |
| E21 `ded_pf` | Fixed | Written before the request, cleared on any answer |
| E22 / C1-1 outcome leaks | Fixed in shape | C2E-3: DL32(c)'s firing rule needs one unambiguous reading, matching T10 |
| C1-3, C1-7, C1-8 (server and §11 halves) | Fixed | §5.14 "Earning a cell", DL30, §11.5 |

## Consistency across the two fixers

- DL1 to DL33 all have exactly one owner (C1: DL16, DL19, DL25, DL26; C2a: DL1-4, 10, 11, 13-15, 17,
  20-24, 27, 30-33; C2b: DL5-9, 12, 18, 28, 29). DL32 (a) to (e) are consistent between §8, the C2a row,
  §11.5 (l.6247) and §9.5. The splits paragraph drops DL28 and DL29 (C2E-13).
- Packet ids and owners in §10.1, §10.3 and §11 agree (S1 to S3, U1, U2, B, C2a, C2b, E, G), except the
  `around_action` line (C2E-13) and the test file name clash (C2E-12).
- Cell naming `<f>_<suspect>_<slot>`: §4.2, §4.9 (B's `b_<s>_access/device/grievance`), §8's DL32
  examples and §11 use it. One stale example in §8's ink-text rule (`a_okafor_brass_token`, C2E-13).
- Invariant 6 and the byte-identical bootstrap: every new server step returns at once without a case,
  the memo readers return `[]` without writing, `completed_only_task_ids_in`'s new branch is guarded, and
  T5's goldens are captured before the first edit. Sound, given C2E-4's fix on the sync path.
- Globals with two writers: DL33 covers ink, actions, mappings and minigame writes; `mission_failed` is
  the one sanctioned shared global (sticky). `globalVarOnKO` is missing from DL33's list (C2E-13).

## Buildability

S1, S2, S3, U2, E, B, C2a and C2b can be built from the plan with the fixes above. P10-G cannot build
the right `#grant_fact` call from §5.3 as written (C2E-1). P10-S2 needs C2E-4's sync-row rule to avoid
a crash on every sync. P10-S3 needs C2E-2's token split to pass fixture C's credits line.

## Verdict

**Not ready for P10-G, P10-S2 and P10-S3 as written; ready for everything else.** One blocker (C2E-1,
the C1 E20 fix left out of §5.3 and §11.2) and three majors (C2E-2 escalation token, C2E-3 DL32(c)
reading, C2E-4 sync-row guard). Each has a small text fix and needs no user decision. Wave 0 and wave 1
packets other than P10-G can proceed.

Counts: blocker 1, major 3, minor 10.
