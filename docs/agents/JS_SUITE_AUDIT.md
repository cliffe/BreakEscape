# JS suite audit (TO1 item 7, 2026-12-19)

**STATUS: proposals only, for BE0 to approve. This PR adds only this audit as docs/agents/JS_SUITE_AUDIT.md (light tier). No test is changed, merged or deleted; each approved proposal will be its own PR.**

## Summary

- The JS step costs about **4,200 file-seconds per train**. The merge bot runs `bin/test-js` with **6 workers** (`js.txt`: "Running 1920 files, 6 at a time"), not 8, so the step takes 717–737 s of wall time (≈ file-seconds ÷ 6). In every estimate below, 6 file-seconds saved ≈ 1 s of train wall time.
- Where the time goes: 1,267 of the 1,920 files take under 1 s (124 s in total). The 29 files that take 30 s or more account for about 1,500 s. The 321 files that start Ruby account for 2,026 s, and the 156 `validator-*` files alone for 1,764 s.
- Three causes dominate:
  1. **Leftover timers.** At least 547 file-s goes on processes that stay alive after their last test finishes, held open by 8–60 s toast, bark and guard timers. All 61 affected files pass with `--test-force-exit`.
  2. **One Ruby process per validator check.** There are 5,673 `ruby -e 'require validate_scenario'` start-ups, about 1,716 s. Running each file's checks in one Ruby process would save about 1,100–1,190 file-s.
  3. **A few one-off heavy runs.** These are full-validator runs of `eh_lodge` (12.5 s each, 15 of them), a 60 s mail wait in `video-login`, and a corpus sweep that the train's corpus step already does.
- **Low-risk proposals only (P1–P7): about 760 file-s ≈ 125 s per train** (of ~730 s).
- **All proposals, including those that need an owner check: about 2,250 file-s ≈ 375 s per train.** The leftover-timer fix is counted once; `--test-force-exit` is an alternative to it, not an addition.
- **One-off playtest and regression files (87 files) cost only about 95 file-s (≈16 s).** Each one pins a specific mission fix. Recommendation: keep them. Merging them would save under 4 s.

## Method

- Spot check (orchestrator): `toast-action-feedback.test.mjs` takes 60.8 s normally and 0.87 s with `--test-force-exit`, with 7/7 passing both ways.
- Per-file timings are the median of the merge bot's JS logs for trains B42–B45 (read-only). I checked them against solo runs in a snapshot worktree (`/data/to1-runs/wt-audit`, Node 22).
- **Ruby spawns:** I put a logging shim `ruby` first on `PATH` and ran all 377 Ruby-spawning files through it, one at a time. For every spawn it logged the time, exit code, and an argument key: the `-e` script and the scenario file contents hashed, temporary paths normalised. Same key = same fixture + options. The 33 files that call `/usr/bin/ruby` directly for ERB renders bypass the shim. Those renders are cheap (about 0.1 s).
- **Leftover timers:** I measured each file's wall time against the sum of its test durations (TAP), and confirmed with `node --test-force-exit` (61 files, every rc 0, no failures). A timer-spy preload (`--import`) printed the live timers and their creation stacks to find each timer's source.
- Ruby start-up costs: bare Ruby 0.04 s; `require validate_scenario.rb` 0.33–0.36 s with a warm iseq cache. An `inklecate` compile costs 0.16 s.
- Coverage arguments were checked against `tools/playtest/train-check.sh`. Its corpus step (`run_corpus`, lines 718–725, reported at 819–830) runs `validate_scenario.rb --no-graph` on every `scenarios/*/scenario.json.erb` and turns the train RED on any non-zero exit. The known-failures list holds one entry (ceo_exfil targetKnot).

## Slowest files (median of 4 trains)

"Tail" is time spent after the last test finished (leftover timers). "In-test waits" are real-time sleeps inside tests.

| # | File | s | Tests | Covers | Why slow | Fixed sleeps / tail |
|---|---|---|---|---|---|---|
| 1 | validator-doom | 105.5 | 76 | DOOM lint rules | 278 Ruby spawns, 97 of them exact duplicates (eager failure message, lines 143 and 178) | – |
| 2 | validator-strict-keys | 97 | 17 | step-2 schema unknown-key errors | corpus test (lines 348–369) 56.9 s; 33 full validator CLI runs 44.5 s | – |
| 3 | toast-queue | 93 | 18 | toast queue/slots | 35 s real `wait()` (up to 10.5 s in the "wait limit" test) | **tail 58.6 s** (60,000 ms toasts, lines 87–88) |
| 4 | validator-social-deduction | 87 | 133 | DL rules | 162 spawns, one `lintAll` per test | – |
| 5 | toast-pileup | 71.5 | 25 | toast pile-up | 29 s real waits | **tail 42.9 s** (60 s toasts) |
| 6 | video-login | 67 | 3 | capture tool sign-in | 'wrong password' run polls mail for the full 60 s default (`tools/video/capture/login.mjs:144,151`; `mailTimeoutMs` at :205 is never set by `parseArgs`) | 60 s fixed poll |
| 7 | toast-action-feedback | 61 | 7 | action toasts | tests take 0.4 s | **tail 60.4 s** (60 s toasts, test lines 36–39, 62; `notifications.js:610` startCountdown) |
| 8 | validator-network-ops | 60.5 | 59 | check_network_ops | 161 `ruby -e` start-ups | – |
| 9 | validator-phone-calls | 60.5 | 37 | phone-call validator | `bin/inklecate` compile per `check()` (155 calls); Ruby is only 18.6 s | – |
| 10 | dusting-find-compare | 53 | 15 | fingerprint compare | B1 (lines 100–119) 51.8 s, regenerating the same 36 deterministic decoys 32 times each | – |
| 11 | validator-social-deduction-pq-deal | 52 | 17 | DL50 deal counting | 23 full validator runs (53 s) plus 23 graph runs (8.4 s), no `--no-graph` | – |
| 12 | lodge-required-locks | 51.5 | 4 | eh_lodge DL50/R12 | 4 full eh_lodge validator runs (49 s), with graph | – |
| 13 | validator-social-awareness | 48.5 | 80 | awareness rules | 327 evals | – |
| 14 | validator-office-life | 47 | 42 | office-life rules | 106 evals plus 10 full runs | – |
| 15 | validator-access-model | 46 | 47 | access rules | 124 evals | – |
| 16 | doom-bar-ui | 46 | 34 | doom bar UI | 45 s of real time inside tests (reduced-motion case 6 s, …) | real waits |
| 17 | ask-cue | 45.5 | 35 | ask cue | tests take 0.1 s | **tail 45.2 s** (45,000 ms `AskCue._mark`, `ask-cue.js:261`, from test line 784) |
| 18 | lockpick-label-layout | 45.5 | 33 | label layout | one exhaustive sweep test 36.6 s | tail 3.8 s |
| 19 | validator-access-work | 40.5 | 38 | access rules | 116 evals | – |
| 20 | train-tier-scenario | 40.5 | 7 | scenario-tier picking | `scenario-tests.rb --pins` on the real checkout (lines 113–117) = 38.8 s | – |
| 21 | network-skin-parity | 40 | 10 | verb × token parity | test 3 is CPU-bound (13.8 s); leave | – |
| 22 | validator-log-sources | 39.5 | 51 | log-source rules | 113 evals | – |
| 23 | door-gates-validator | 38 | 45 | door gate rules | 111 evals | – |
| 24 | validator-access-reactions | 36 | 10 | access reactions | 104 evals | – |
| 25 | validator-npc-habits | 33.5 | 46 | NPC habit rules | 93 evals | – |
| 26 | validator-exit-code | 33 | 25 | validator exit codes | 34 full CLI runs (they are the subject; keep) | – |
| 27 | validator-social-schema | 32.5 | 14 | social schema | 27 spawns, slow evals | – |
| 28 | backup-recovery-variants | 31 | 17 | backup recovery | tests take 0.2 s | **tail 30.4 s** (30,000 ms `scheduleDelayedReinfection`, `backup-recovery-minigame.js:722`) |
| 29 | backup-recovery-variants-real-init | 30.5 | 8 | same, real init | tests take 0.1 s | **tail 30.4 s** (same timer) |
| 30 | validator-access-social / validator-social-x2 | 29.5 / 29.5 | 27 / 16 | access / social rules | 88 / 79 spawns | – |

Other notable files: disk-clean 29 s; `validator-quest-items-*` (5 files) plus eh-lodge-oduya-trace-item, 22–26 s each, all from 2 full eh_lodge runs per file; ops-unchanged-validator (16 full runs, 52.5 s of Ruby time, run in parallel inside the file); network-view-bridge (tail 15.2 s, 15,000 ms guard at `js/systems/test-bridge/network.js:209` never cleared).

### Leftover-timer tails (all confirmed with `--test-force-exit`, rc 0)

| File | Tail s | Timer source |
|---|---|---|
| toast-action-feedback | 60.4 | 60 s toasts (`notifications.js:610`) |
| toast-queue | 58.6 | 60 s toasts that the test closes, but whose timers keep running |
| ask-cue | 45.2 | `ask-cue.js:261` 45 s mark |
| toast-pileup | 42.9 | 60 s toasts |
| backup-recovery-variants / -real-init | 30.4 / 30.4 | `backup-recovery-minigame.js:722` |
| network-view-bridge | 15.2 | `test-bridge/network.js:209` answer guard not cleared |
| ux-bark-bubbles | 12.0 | `npc-barks.js:1034` `_startAutoClose` |
| ux-bark-gate-refusal, social-hearts-no-combat | 10.4, 10.1 | bark auto-close |
| ~13 files at ~8 s (toast-hold-verbatim, notifications-plain-default, notifications-icon, door-gates-denied-text-render, escaping-shared-helpers, toast-over-panel-release, toast-fallback-paths, ui-hud-lanes, container-note-toast, ux-bark-bubbles-r3/r4, note-toast-once, held-toast-fold-timing) | ~8 each | `ANNOUNCE_CLEAR_MS` 8,000 (`notifications.js:937`) and toast lifetimes |
| toast-replay-slow-container, keyring-client, pc-desktop-unlock-open-delay, keyring-signin, ux-bark-bubbles-r5, social-apply-actions-deduction, toast-once-across-panel-handover | 7.3–5.6 | toast/bark timers |
| ~25 more | 2–5 each | as above |
| **Total (61 files)** | **≈547** | Tails in Ruby-spawning files were not measured, so this is a lower bound. |

## Overlap clusters

### A. Validator invocations: counts per file and repeated fixture+options pairs

Totals by category (377 files): `ruby -e` evals 5,673 spawns / 1,716 s · full `validate_scenario.rb` CLI 246 / 569 s · dungeon graph 278 / 66 s · ERB render 426 / 26 s · `--version` 234 / 3 s · other 150 / 50 s.

| File | Spawns | Unique keys | Exact repeats (s) | Ruby s | Batch-to-one-process saving (s) |
|---|---|---|---|---|---|
| validator-doom | 278 | 181 | 97 (38.5) | 109.4 | ≈100 (start-up ≈0.36 each) |
| validator-strict-keys | 113 | 78 | 35 (3.4) | 132.0 | see P4 |
| validator-social-deduction | 162 | 158 | 4 | 88.1 | 51.0 |
| validator-network-ops | 162 | 153 | 9 (3.6) | 62.3 | 54.2 |
| validator-phone-calls | 211 | 139 | 72 (4.1) | 18.6 | 10.6 (inklecate is the larger cost; P6) |
| validator-social-awareness | 331 | 312 | 19 | 49.0 | 30.6 |
| validator-social-deduction-pq-deal | 93 | 64 | 29 (7.1) | 64.4 | see P8 |
| validator-access-model | 125 | 117 | 8 | 47.4 | 41.6 |
| validator-office-life | 137 | 121 | 16 | 47.8 | 33.9 |
| validator-access-work | 117 | 101 | 16 (5.6) | 41.2 | 38.4 |
| door-gates-validator | 112 | 108 | 4 | 38.5 | 35.6 |
| validator-access-reactions | 105 | 99 | 6 | 35.1 | 33.3 |
| validator-npc-habits | 93 | 92 | 1 | 32.3 | 29.7 |
| validator-exit-code | 129 | 61 | 68 (6.5) | 40.9 | – (CLI runs are the subject; the repeats are nested ERB renders) |
| dungeon-graph-networks | 100 | 76 | 24 (4.0) | 28.2 | – (88 graph runs are the subject) |
| validator-helpdesk / social-x2 / lock-step / credentials | 67–72 each | – | – | 25–27 each | 23.5 / 23.1 / 23.0 / 22.9 |
| validator-usb-habit / social-p7x / mfa / npc-give-requires | 54–60 each | – | – | 21–24 each | 20.8 / 20.3 / 20.0 / 19.5 |
| **All 196 eval-spawning files** | | | **233 s exact repeats in total** | | **≈1,108 (≈1,190 counting doom correctly)** |

Repeated identical runs **across** files (96 s in total):

| Key (fixture + options) | Runs | Files | Wasted s |
|---|---|---|---|
| full `validate_scenario.rb scenarios/eh_lodge/scenario.json.erb` (graph on) | 2 | lodge-required-locks, validator-social-osint | 13.6 |
| eh_lodge copies, full validator with graph, DL53-filtered (quest-items family) | 12 | validator-quest-items-{basic,dispenses,history,ink-comments,ink-trailing}, eh-lodge-oduya-trace-item | ≈150 total. Each copy differs slightly, so few exact repeats, but the same 12.5 s pipeline runs 12 times to read one rule. |
| same m02 `ruby -e` scenario load | 20 | 20 m02-* files | 15.0 |
| same m04 / m03 / m06 / m05 load | 7 / 6 / 5 / 5 | per-mission one-off files | 4.9 / 3.9 / 3.3 / 3.1 |
| lab_physical_pentest load | 5 | 5 lab-physical-pentest-* files | 3.2 |
| test_needs_sims full validation | 2 | npc-left-behind, npc-needs-slots | 3.1 |

The per-mission repeats (0.8 s each) are cheap. Sharing them would need a cache across processes. Not proposed.

### B. One-off playtest and regression files

These are the 87 files named by mission and round (`m0N-blind-1218`, `m0N-r3-fixes`, `-playtest2-`, `-run4-`, `dl<n>`, `ca0N-`, and so on). Together they cost ≈95 file-s (≈16 s wall). Most take 0.2–1 s: for example m04-blind-1218 0.71, m06-blind-1218 0.71, m07-blind-fixes-1218 1.0, m10-blind-1218 0.21, m02-r3-fixes 0.82. Each pins a specific content fix in a live mission. **Keep them all.** Merging them per mission would save under 4 s and make failures harder to read. `playtest-*` files test the playtest tooling, not mission content, so they are not one-offs.

`ux-bark-bubbles-r3/r4/r5` copy the same ~95-line JSDOM harness as `ux-bark-bubbles`. Merging them is possible, but their cost is the 6–12 s timer tail, which P1 removes anyway.

### C. Other overlaps found

- `validator-strict-keys` corpus test vs train-check corpus step (P4).
- The `assert.deepEqual(validate(current), [])` lines in the quest-items family vs the corpus step (P5).
- train-tier-scenario `--pins` on the real checkout vs scenario-tests-pins (throwaway repos, 0.5 s) (P10).

## Proposals

### Ranked table

| # | Change type | Files | Est. file-s saved | ≈ wall s per train (÷6) | Risk | Owner check? |
|---|---|---|---|---|---|---|
| P1 | speed up fixed wait (clear leftover timers in teardown) | 61 timer-tail files, led by toast-action-feedback, toast-queue, ask-cue, toast-pileup, backup-recovery-variants ×2, network-view-bridge | ≈547 (top 7: ≈283) | ≈91 (top 7: ≈47) | low | no (one production change in the test bridge; see detail) |
| P2 | share validator run (stop the double lint; batch) | validator-doom | 38.5 (step 1) + ≈60 (step 2) | 6.4 + 10 | low (step 1) / medium (step 2) | step 2 only |
| P3 | speed up (memoise deterministic decoys) | dusting-find-compare | ≈35–45 | ≈6–7 | low | no |
| P4 | delete as redundant (one test) | validator-strict-keys corpus test (lines 348–369) | ≈57 | ≈9.5 | low-medium | yes (confirm the corpus step stays mandatory) |
| P5 | delete as redundant (two assertions) + `--no-graph` | quest-items family (6 files) | ≈25 + ≈8 | ≈5.5 | low-medium | brief |
| P6 | speed up (memoise ink compile) | validator-phone-calls | ≈30–40 | ≈5–6 | low | no |
| P7 | `--no-graph` where no graph output is asserted | pq-deal, lodge-required-locks, validator-social-osint | ≈12 | ≈2 | low | no |
| **Low-risk subtotal (P1–P7)** | | | **≈760** | **≈125** | | |
| P8 | share validator run (one Ruby process per file) | ~196 eval-spawning files, led by network-ops, social-deduction, access-model, access-work, door-gates, office-life, access-reactions, social-awareness, npc-habits | ≈1,100 | ≈185 | medium | **yes** |
| P9 | speed up fixed wait (mail timeout) | video-login + `tools/video/capture/login.mjs` | ≈55–60 | ≈10 | low-medium | **yes** (tool change) |
| P10 | move to the full/background tier | train-tier-scenario `--pins on this checkout` (lines 113–117) | ≈39 | ≈6.5 | medium | **yes** |
| P11 | DL53-only entry point instead of the full validator | quest-items family (6 files, 12 runs × 12.5 s) | ≈100–120 more on top of P5 | ≈17–20 | medium | **yes** |
| P12 | retire or move to the full tier | ops-unchanged-validator (ops-core migration snapshot) | ≈55 | ≈9 | medium | **yes** (has ops-core landed?) |
| P13 | mock timers instead of real-time waits | toast-queue (35 s), toast-pileup (29 s), doom-bar-ui (≈40 s), b1-bark-reactions (4 × 5 s) | ≈100 | ≈17 | medium | **yes** |
| Alt to P1 | add `--test-force-exit` to `bin/test-js` (one line) | all | ≈547+ | ≈91+ | medium | **yes** (hides errors thrown after the tests finish) |
| **Everything (P1–P13; Alt not added)** | | | **≈2,250** | **≈375** | | |

### Detail

**P1. Clear leftover timers in teardown (low risk)**
- **Change.** Add `after`/`afterEach` cleanup that clears or dismisses pending toasts and barks (or unrefs their timers) in the 61 files. In `js/systems/test-bridge/network.js:209`, keep the timeout handle and `clearTimeout` it once the answer arrives.
- **Coverage.** No assertion changes. The timers fire after the last test, so nothing checks what they do. I confirmed this: under `--test-force-exit` all 61 files pass with the same test counts and rc 0. The `process.on('exit')` hooks in the suite (68 of them) only do `rmSync` cleanup and still run.
- **Risk.** Low. A cleanup that clears the timers before a test that does assert on them would show up as an ordinary failure, not a silent loss.
- **Biggest wins.** toast-action-feedback 60 s, toast-queue 59, ask-cue 45, toast-pileup 43, backup-recovery-variants ×2 61, network-view-bridge 15.
- **Alternative.** One line, `--test-force-exit`, in `bin/test-js` would get the same saving suite-wide. I demonstrated the drawback: a test whose `setTimeout` throws after the tests finish exits rc 1 normally and rc 0 under force-exit. Owner decision.

**P2. validator-doom (low risk for step 1)**
- **Step 1.** Lines 143 and 178 build the failure message eagerly with `JSON.stringify(lint(j)…)`, so every case lints twice. Reuse the `issues` already computed. This is the only file in the suite with this pattern. It saves 97 duplicate spawns, 38.5 s.
- **Step 2.** The file already has `lintAll(list)`, which runs many cases in one Ruby process. Batch all `errCases` and `warnCases` through it once at module load. Saving ≈60 s more.
- **Coverage.** Identical: the same case list and the same `includes(frag)` checks.
- **Risk.** Step 1 none. Step 2 low-medium: one Ruby crash would fail every case at once rather than one.

**P3. dusting-find-compare B1 (low risk)**
- **What's slow.** Lines 100–119 call `generatePrint({owner: nm, pattern: dp})` for 12 names × 3 patterns inside 4 owners × 4 objects × 2 counts. That is 1,152 calls for 36 distinct prints. `generatePrint` is seeded per call (`mulberry32(hashString(owner|pattern))`), so the output is deterministic.
- **Change.** Build a `Map` of the 36 decoys before the loops.
- **Coverage.** Unchanged: every `pickDecoyMarks` call and every assertion stays.
- **Optional second step.** Skip `pickDecoyMarks` when `dp !== pattern`, which has no assertion. Owner check: it would drop the implicit "does not throw" check for cross-pattern decoys.

**P4. validator-strict-keys corpus test (low-medium risk; owner check)**
- **What it does.** Lines 348–369 render every scenario and grep `format_schema_errors` for `/unknown key/` (56.9 s).
- **What already covers it.** An unknown step-2 key is a ❌ error. The same file's test at lines 308–328 proves that the full validator exits 1 on one. The train's corpus step runs the validator on every scenario (`train-check.sh:718–725`) and goes RED on any non-zero exit (`:819–830`). The known-failures list has no schema entry, so it cannot mask one.
- **Coverage lost.** None on the train. Locally, `bin/test-js` alone would stop catching a corpus slip. That is acceptable, because the scenario tier validates touched scenarios (`train-check.sh:551`).
- **Owner check.** Confirm the corpus step is never skipped (`TRAIN_CHECK_SKIP_CORPUS` is unset on the bot today).
- **Keep.** The fixture tests in the same file, which exercise the rule itself.

**P5. Quest-items family (low-medium risk)**
- **Redundant assertions.** `validator-quest-items-basic.test.mjs:11` and `eh-lodge-oduya-trace-item.test.mjs:40` assert `validate(current)` has no DL53 line. DL53 is an `err` (`scripts/validate_social/deduction.rb:4517`). The corpus step validates the live `eh_lodge` on every train and goes RED on any error, so these two 12.5 s full runs repeat it. Delete the two assertions and keep the negative cases, which are unique.
- **`--no-graph`.** Add `--no-graph` to `makeValidate` (`validator-quest-items-common.mjs:44`). DL53 comes from the validator, not the graph. Saving ≈8 s.

**P6. validator-phone-calls ink memoisation (low risk)**
- **What's slow.** `buildInk` runs `bin/inklecate` on every `check()` (155 calls), although many share the same ink text. Ruby is only 18.6 s of the 66 s solo run.
- **Change.** Memoise the compiled JSON by ink text inside the file. The compile is deterministic.
- **Coverage.** Unchanged.

**P7. `--no-graph` where no graph output is asserted (low risk)**
- **What's slow.** `validator-social-deduction-pq-deal` runs the full validator 23 times without `--no-graph`, which starts 23 graph runs (8.4 s). lodge-required-locks (4 graph runs, 2.5 s) and validator-social-osint (0.7 s) do the same.
- **Why it is safe.** The tests filter for DL/R12 lines and never read graph output. The graph can only add a ❌ for a Wi-Fi key leak or a crash, and the corpus step does not use the graph.

**P8. One Ruby process per file for `ruby -e` validator checks (medium risk; owner check)**
- **Change.** 5,673 spawns each pay about 0.33–0.36 s to `require validate_scenario.rb`. A small shared helper would send every case in a file to one Ruby process (JSON in, JSON out) and hand each test its result. `validator-doom`'s `lintAll` already works this way.
- **Saving.** About 1,100–1,190 file-s, spread over ~196 files. The top 20 files hold ≈600.
- **Coverage.** Identical if each test still asserts on its own case's output.
- **Risks.** Failures are coarser: a Ruby crash fails every test in the file. Checks that mutate global validator state could leak between cases, so they need a fresh object per case. This is a sizeable refactor; do it file by file, biggest first.

**P9. video-login mail timeout (owner check)**
- **What's slow.** The 'wrong password' run waits the full 60 s default in `waitForToken` (`tools/video/capture/login.mjs:144,151`). `opts.mailTimeoutMs` (`:205`) exists, but `parseArgs` never sets it.
- **Change.** Add a `--mail-timeout` argument (or an environment variable) and pass about 2 s from the test.
- **Coverage.** Same assertion: sign-in fails cleanly.

**P10. train-tier-scenario `--pins` on the real checkout (owner check)**
- **What it does.** Lines 113–117 run `tools/playtest/scenario-tests.rb --pins` over the whole repo (38.8 s). That is a repo-hygiene guard (every pin holds on this checkout), not a unit test.
- **Already covered.** `scenario-tests-pins.test.mjs` covers the `--pins` logic on throwaway repos in 0.5 s.
- **Change.** Move the real-checkout guard to a background or full-tier step so that it still runs.

**P11. DL53-only entry point (owner check)**
- **What's slow.** Each quest-items test pays for a 12.5 s full validator run of `eh_lodge` to read one rule.
- **Change.** An entry point that loads the scenario and runs only the deduction check would cut each run to roughly 1 s (estimate; not measured).
- **Owner check.** Whether DL53 depends on state built by earlier validator phases, and whether ink compilation is needed (the ink-comments and ink-trailing files need it).

**P12. ops-unchanged-validator (owner check)**
- **What it is.** The header says it is a snapshot guard for the ops-core migration ("must not change when ops-core code lands"). It runs 16 full validator runs plus graph runs (52.5 s of Ruby time).
- **Change.** If ops-core has landed, retire it or move it to the full tier.

**P13. Real-time waits (owner check)**
- **Where.** toast-queue (35 s, including a 10.5 s "wait limit" test), toast-pileup (29 s), doom-bar-ui (≈45 s inside tests), b1-bark-reactions (4 × 5 s `sleep(REACTION_TAIL_MS…)`).
- **Change.** Use `node:test` mock timers, or inject a clock.
- **Risk.** The production code reads `Date.now()` and `requestAnimationFrame` in places, and some tests assert real ordering under load. Owners should decide which tests must stay real-time.

**Not proposed: leave as is**
- validator-exit-code and dungeon-graph-networks: the CLI and graph runs are what they test.
- network-skin-parity test 3: CPU-bound, exhaustive by design.
- lockpick-label-layout sweep (36.6 s): exhaustive layout sweep. Owner may shrink it, but it is not proposed.
- The one-off regression files.

## Needs owner check

1. P1 Alt (`--test-force-exit`): accept hidden errors thrown after the tests, or prefer per-file cleanup (P1)?
2. P2 step 2 and P8: are coarser failures and a shared Ruby process acceptable? Is there global validator state that would leak between batched cases?
3. P4 and P5: confirm the train corpus step is mandatory on every train (never skipped), since it becomes the only guard for live-scenario unknown keys and live-`eh_lodge` DL53.
4. P9: OK to add a mail-timeout option to `tools/video/capture/login.mjs`?
5. P10: where should the real-checkout `--pins` guard run?
6. P11: can DL53 run in isolation, and does it need ink compiled?
7. P12: has ops-core landed, so the snapshot guard can retire?
8. P13: which toast, doom-bar and bark tests must stay real-time?
9. Measurement caveats:
   - Leftover-timer tails were measured only for files that do not start Ruby, so the 547 s is a lower bound.
   - The P8 savings assume about 0.33–0.36 s start-up per spawn. Doom, phone-calls, social-awareness and office-life-v10 show lower per-spawn minimums in the shim log, so their batching estimates are rough.
   - All solo timings were taken on a machine shared with another TO1 benchmark job.
