# ca02_hint build review, round 3

Branch `feat/ca02-inbox-hint-layer`, HEAD c4cc8c26f. Scope `git diff 775ddb299..HEAD` (3dee5fad3, 442aa0d5b, c4cc8c26f). Read: BUILD_REVIEW_R2.md, LIVE_GATES.md, BUILD_HANDOVER.md, PLAN.md (slice B tables), the patch, the proof JSON. Read-only apart from this file.

Ran: `ruby tools/check_mapping_index_drift.rb main` (5 scenarios, 0 failures); `node --test` on validator-social-schema, triage-hint-layer, social-debrief-report-scored-less, social-triage-page-states (45/45, 0 skipped); `validate_scenario.rb --no-graph` on ca08, ca11 and ca11 defend, ca17 defend, test_triage_message_globals, ca02 and ca02 defend (all 0 errors). `git apply --check` on the patch: clean. No SecGen XML or exploit guides opened.

Counts: **0 Blocker, 0 Major, 3 Minor.**

## R2 findings

- **M3 (final gates): resolved, with one condition.** LIVE_GATES.md shows bothdebrief with points, defendrun on the new TARGET, ca17 defend brief, proof grep, mapdrift, full test-js (1182/1182) and train-check components all passing. The one non-green item is train-check's "git status not clean" (see m1 below). e8-full is a stale bridge, not this branch (see item 6).
- **n1 (Q2 record and ca19): resolved.** BUILD_HANDOVER.md:19 now says Q2 is pending with the owner, items q2a to q2e, and a yes is `git apply`. The patch now covers ca19 (see item 2).
- **n2 (schema vs validator on afterMs): resolved** (item 3).
- **n3 (dungeon_graph housekeeping): still left alone, as instructed.** 12 files unstaged; not touched here.
- **m7: stays open**, agreed. **m8: resolved** (item 4).

## Checks asked for

**2. Q2 sentences absent from learner-facing files: confirmed.** The patch has 12 files: e8, e15, e16, e19 `defend.json` fragments plus ca08, ca15, ca16, ca19, each attack and defend ERB. The four distinct sentences (Ayaan clicked, Hana clicked, "Company data stays in company systems...", "A message telling you about an incident...") match nothing under `scenarios/`, `planning_notes/phishing_and_social_engineering/` or `public/` on HEAD. They appear only in handover docs (PLAN.md, REVIEW_R4/R5, the patch). The ca11 and ca17 sentences are still in place, as required. The patch applies cleanly to HEAD.

**3. afterMs schema: sound.** `scripts/scenario-schema.json:3780` is `anyOf [{const: 0}, {integer, 3000..120000}]`, matching the validator and `hintPolicy`. `validator-social-schema.test.mjs:189` covers 0, 20000, 120000 (accepted) and 1500, 120001 (rejected); it runs, not skipped. See m2 for the missing boundaries.

**4. Driver `_scoreOne`: sound for proof tooling.** `ca08-wiring-proof.mjs:157-170` reads `MinigameFramework.currentMinigame`, then `getTestState().triage`, `_verdictTone` and `_scoreOne`. These are private, but the game itself calls `_scoreOne` for the review cards (inbox-triage-minigame.js:1990) and `test/js/social-d227-trims.test.mjs:114` calls it too, so a rename would break tests first. Each call is in try/catch and yields null, so a rename shows as nulls in the card table rather than a false pass. The recorded output (`gate1c_points/bothdebrief/bothdebrief_result.json`) holds real values. No change needed.

**5. LIVE_GATES card table: matches the plan and the raw JSON.** Six cards, all Report: five tone right/acceptable at 60, `e8_colleague_slip` acceptable, verdict points 60, score 100 (full marks); `e8_maintenance` acceptable, points 30, score 70. Plan check: maintenance 30 (PLAN.md:112-113, row 3), slip full marks (PLAN.md:71). The debrief text in the result has the slip under "What made it safe:" with no cost line of its own, and a single `costReport` line naming the maintenance notice. That is plan row 3. Rows 1 and 9 (no cost line) are unit-tested.

**6. e8-full FAIL: stale bridge, confirmed.** `tools/playtest/se/bridge-e8-full.jsonl` still drives stage `osint` (3 occurrences). `git log main -- <file>` ends at 2696091c3 (22 Nov). ca08's `stages` are `brief, play, flip, defend, debrief` (`scenario.json.erb:430-436`), set by 0104b1159 (27 Nov), an ancestor of this branch. The branch diff against main for ca08 contains no stage change, and the bridge is untouched. e2-full passes 15/15 on the same HEAD.

**7. Learner copy: clean.** I scanned the added lines in `scenarios/`, `public/` and the awareness fragments for "Break Escape", "red team", "authorised exercise", "fictional firm/company", "cybersecurity", and US spellings: no hits. The new briefs and `costReport`/`costBoth` use UK wording ("ring", "colleague"). The only named external body is the ICO and the DPO in the slip's existing whyFine text, which is a regulator, not a real case. No real cases named.

## Minor

**m1. train-check is RED on a dirty tree, so the merge gate is not yet literally met.** `LIVE_GATES.md:15` (train-check row) and `proof/train/summary.txt`: every component passes, and the one failure is "git status not clean" from the 12 `dungeon_graph.*` files and a modified tracked `proof/new-game.log`. Under "merge the tested commit", AC0 should have a GREEN run on the final hash before landing. Fix: re-run in a tree where the graphs are moved aside (do not checkout or restore them), or let AC0's train run be the tested commit. Record the hash.

**m2. The afterMs test lacks the boundaries and the Ruby side.** `validator-social-schema.test.mjs:189-196` has no 2999, 3000 or 2000 cases, the places an off-by-one in `minimum` would show, and nothing checks that the Ruby `verdict_hint_checks` (rejects 1-2999) agrees with the schema. Fix: add 2999 (reject) and 3000 (accept) to the same test; optionally one Ruby-validator case.

**m3. Tracked proof file left modified, and the handover omits the tested hash.** `proof/new-game.log` is tracked and shows 112 added lines uncommitted (`git status`). BUILD_HANDOVER.md does not record which hash the suite ran on (R2 M3 asked for it); it is in LIVE_GATES.md only (442aa0d5b, HEAD c4cc8c26f is docs-only after it). Fix: commit or drop the log with the next proof commit, and add the hash line to BUILD_HANDOVER.md.

## Judged and left

- ca08 slice B wording ("routine item, such as a maintenance notice") stays; it is accurate for the defend twin's two real items too, which keep "everyday item".
- m6 (Q4 "What made it safe:" lead) and m9 (79619c387) remain notes for AC0, not build defects.
- The untracked `node_modules` is a symlink to the main checkout's; do not commit it.
