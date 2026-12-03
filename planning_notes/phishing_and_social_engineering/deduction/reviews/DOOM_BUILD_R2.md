# Doom bar build review R2: DB-A, DB-B, DB-D1 round 2 (delta), DB-C round 1

Reviewer: Opus 5.5, read-only, 2026-12-03. Branch `build/deduction` at `7f4c013af`. The delta is `756b12ae1`
("Doom build R1 fixes"). DB-C is `efb7e11e8` plus its test fix `7f4c013af`, with T518 merged at `da974c84d`.
Design rev 5.1, contract `doom/CONTRACT.md` at HEAD. Scratch: `/data/tmp/scratch/ded-DBrev2/`
(`doom_task_probe_test.rb`, four probe tests; `rails.log`).

**Verdict: 0 blockers, 0 majors, 8 minors, 3 nits.** Every R1 fix went in cleanly. JS and Ruby still agree
on the 25 vectors and the 75,000-step fuzz. DB-C is sound on security: the browser cannot forge an amount,
skip or repeat a threshold, or write a protected key. Drift comes only from server-timed gaps. A scenario
without `doom` is unaffected. The minors are one answer gap (a rise at a wall gets no view back) and three
tests that check less than they claim. The coordinator's question on `7f4c013af` is answered in §2.6.

## Proof run

| Check | Result |
|---|---|
| `bin/test-js test/js/doom-model.test.mjs test/js/doom-bar.test.mjs` | PASS, PASS |
| DB-B runner `/data/tmp/scratch/ded-DBB/run.rb` (Ruby against `vectors.json`) | 234 checks, 0 bad |
| R1 fuzz, re-checked against the fixed Ruby model (`ded-DBrev/fuzz_check.rb`) | 75,000 steps, 0 mismatches |
| Rails, under the lock: `doom_routes_test.rb` (22 tests), `doom_model_test.rb`, the 15 deduction files (controllers `deduction_{bootstrap,fact,flag_reward,lock,parity,room_data,room_requests,routes}`, models `deduction_{case,finish,scenario_schema,skeleton}`, lib `deduction_{eval,route_rooms}`) and the 4 scratch probes, in one run | **298 runs, 5476 assertions, 0 failures, 0 errors, 0 skips** |
| Probe: a threshold's `complete_task`, crossed by `doom/add` and by a drift tick on the narrow row | the task is `completed` in both; the browser's own `POST complete_task` is refused |
| Probe: `bell` (+10) at level 90, with every threshold already crossed | answer `{"applied":true}`, with no `doom` key; `recent` gains the entry at level 100 (C-m1) |
| Probe: the unlocked blank-`requires` object, `method: 'pin'`, `attempt: ''` | 200 `{"success":true}`. T518 holds |

The shared tree had other agents' uncommitted edits during the run (deduction JS, `scripts/validate_scenario.rb`,
`scripts/validate_social/deduction.rb`). None of these is loaded by the doom routes. The deduction schema test
may read the validator, and it passed.

## Severity table

| # | Sev | Packet | Where | Finding |
|---|---|---|---|---|
| C-m1 | minor | DB-C | `doom.rb:219-228`, `games_controller.rb:2066-2073` | The answer carries `doom` only when the level or `crossed` moved. A rise applied at `max` (or a fall at 0) changes `recent` and `applied` but sends no view, so its toast and card line are lost until the next doom answer. The same happens to the "done" answer of a 5xx retry whose first attempt had committed |
| C-m2 | minor | DB-C | `7f4c013af`; `doom_routes_test.rb:82-102`; `doom_scenario.rb:21` | The dropped assertion tested real behaviour: a threshold's `complete_task` runs (trusted) and completes the task. It failed only because the fixture has no `doom_task`. No test covers that path now, on either route. It works (probe) |
| C-m3 | minor | DB-C | `doom_routes_test.rb:266-290` | DT10 now scans only `view.to_json`. Narrowing the toast check was right, but `perMinute`, `unlock_door` and the source reasons are no longer looked for in the rest of the bootstrap |
| C-m4 | minor | DB-C | `doom_routes_test.rb:334`; `game.rb:5395-5402` vs `:5454-5457` | DT14's open-object row posts `method: 'unlocked'`. That returns at the `'unlocked'` branch and never reaches T518's pin branch, so T518 is not pinned |
| C-m5 | minor | DB-C | `doom_routes_test.rb:192-202` | "A spammed tick adds only the real gap" never latches a positive gap before the long one: all three ticks are at the same instant (gap 0), so `activeMs 0` would also pass with the 90 s cap removed |
| D-m1′ | minor (carried) | DB-D1 | `doom-bar.js:44` | 5xx retries are unbounded and hold the queue. A deterministic 500 on one add (for example a threshold list that raises) silently blocks every later rise for the session. Bound it (say 5 tries, then drop) |
| D-m2′ | minor (carried) | DB-D1 | `doom-bar.js:134-142` | Rises and falls are now separate toasts, but neither shows the summed amount (design §1.3 `:548`, n11). Needs a §1.5 strings row, or a design correction |
| D-m3, D-m5, D-m6 | minor (carried) | DB-C/D1, DB-E, design | see R1 | Unchanged and still open as R1 recorded: `rev` ordering, `WORLD_TAGS` in inklint, the `doom_ran:` table row |
| C-n1 | nit | DB-C | `doom.rb:46-47`, `:177` | Stale comments: the memo tuple is "`[amount, repeat]`", and `doom_model_config` "reads the reason from the scenario". It reads the memo |
| C-n2 | nit | DB-C | `doom.rb:62` | A missing `reason` becomes `""` (JS twin: `null`). This is harmless: F2 makes `reason` required, and `foldRises` drops empty reasons |
| C-n3 | nit | DB-C | `doom.rb:234`; `game.rb:460-471` | On a crossing, the tick's `ensure_scenario_data_loaded!` picks **every** missing column, not just `scenario_data`. This is accepted, because it happens only on a crossing (bounded by the thresholds), but the comment says "scenario_data" |

## 1. Round 2 delta: DB-A, DB-B, DB-D1 (`756b12ae1`)

**A-M1 (memo tuple): closed.**

- CONTRACT §5 (`:97`, `:129`) and §6 (`:160-162`) give the tuple as `[amount, repeat, reason, quiet?]`, and the
  `recent` entry as `{ source, amount, reason, level, quiet? }`.
- Both `sourceParts` / `source_parts` read `[2]` and `[3]`, and give `repeat` a default of 1 (`doom-model.js:42-46`,
  `doom_model.rb:51-57`).
- `quiet` is written only when it is true (`doom-model.js:79-80`, `doom_model.rb:88-90`).
- The vector `tuple_sources_reason_quiet_default_repeat` pins all of this.
- DB-C builds exactly this tuple (`doom.rb:61-65`). It reads it back with the same positional destructure
  (`doom.rb:182-184`), so the server applies through the object form with `quiet` a boolean. The test at
  `doom_routes_test.rb:73-80` shows `reason` and `quiet` reaching `recent` on a client-run add.

**D-M1 (sent counter): closed.**

- `appliedSeen` is seeded from `savedDoom.applied` (`doom-bar.js:103-110`) and raised from every answer's
  `doom.applied` (`:207`).
- `addSource` sends `max(doom_sent, appliedSeen) + 1` (`:292`).
- `replayLost` writes `doom_sent` up to `applied` when it lags (`:308`), before its resend loop, which is then
  empty.
- The two tests cover the reload window and a raise from an answer.
- DB-C supplies both inputs: `savedDoom.applied` (`doom.rb:327`) and `doom.applied` on a `doom/add` answer
  (`games_controller.rb:2072`), client-run sources only.
- One gap: `applied` rides only on answers that carry `doom` (C-m1). In that case `addSource` has already
  written `doom_sent` itself, so `n` stays correct. Only the view goes stale.

**Quiet entries: closed.** `applyAnswer` filters `quiet === true` before `queueRise` and still emits
`doom_changed` with every entry (`doom-bar.js:207-217`), with a test.

**Separate toasts: closed in part.** `foldRises` splits on the sign of each entry (`:134-142`). A zero amount
counts as a rise, which is harmless. The test shows two alerts with different titles. The summed amount is
still not in the text (D-m2′).

**5xx retry: closed as specified.** `isNetworkFailure` is true for no status or `>= 500` (`:44`). The test retries
a 503 twice, then succeeds on the same `n`. Retrying is safe on the server: a 5xx whose apply committed is
answered "done" on the retry, never applied twice. It is unbounded (D-m1′).

**Minors:**

- A-m1: the vector `drift_past_max_applies_from_clamped_level` gives level 90 and added 75.
- A-m2: the design `:730` wording is fixed.
- B-m1: exact counts, 25 cases and 234 checks, in both languages.
- B-m2: Ruby rounds with `Float#round` before `format` (`doom_model.rb:122-123`), with tests for 2.5 and 0.125.
- B-m3: `hideLabelsUntilNear` masks the label as `?` in both twins.
- B-m4: a two-element tuple has `repeat` 1 in both.
- B-m5: `fill` uses `hasOwnProperty`.
- D-m4: the docblock is corrected (`doom-bar.js:14`).

All are confirmed.

**JS and Ruby still agree.** The 25 vectors pass in both. The R1 fuzz (both source forms, `quiet` absent)
replays against the fixed Ruby with 0 mismatches over 75,000 steps. The only remaining difference is C-n2
(`""` vs `null` for a missing reason), which is the server's memo builder and not the twins.

## 2. DB-C round 1 (`efb7e11e8`, `7f4c013af`)

### 2.1 Security

- **Forging a rise or fall: not possible.**
  - The body is sliced to `source` and `n` (`games_controller.rb:2068`).
  - `source` must match F1 and `n` must be an Integer from 1 to 1000, else 422 (`doom.rb:279-281`).
  - The amount, reason and `quiet` come only from the memo, which no client route writes. `sync_state` merges
    named sections only (`currentRoom`, `globalVariables`, ...), never `doom`, `serverDoom` or `serverDoomGlobals`.
  - `serverOnly` sources are refused to the browser (`doom_model.rb:77-79`), and `repeat` bounds every
    source.
  - The route runs under `with_game_lock`, after the format check in `set_game`.
- **Skipping or repeating a threshold: not possible.**
  - Crossings are computed after every apply and tick from the stored level (`doom.rb:219-228`).
  - The id is latched in `crossed` before its list runs (`doom_model.rb:62-67`), so a fall and a re-rise
    never re-run it. The test is at `doom_routes_test.rb:98-101`.
  - A `doom_add` inside a threshold list is refused (`deduction_case.rb:587-594`), so no chain is possible.
    The test is at `:161-168`.
  - The one bypass is the accepted D-m6: a pre-marked `doom_ran:doom:<id>` skips only the **client** half,
    after the server half has run.
- **Protected keys: covered.**
  - The level, `doom_threshold_<id>` and every top-level threshold `set_global` key are in
    `serverDoomGlobals` (`doom.rb:84-94`). That list joins both read-only lists (`game.rb:209`, `:982`).
  - `mission_failed` is sticky from either record (`game.rb:985`).
  - Threshold `complete_task` targets join `serverCompletedOnly` (`game.rb:447`), and the probe shows a client
    `complete_task` refused.
  - The tests at `:116-139` forge a sync against each of these.
- **Drift: server time only.**
  - `doom_tick!` passes `OpsLog.clock` (`games_controller.rb:2089`), and the model counts only gaps of 90 s
    or less (R1).
  - `scenarioClock.elapsedMs` is client-reported, but it only caps `activeMs`, so a forger can only lower
    their own drift (accepted in design §3.2).
  - The `MAX_SCENARIO_CLOCK_ELAPSED_MS` clamp (`doom.rb:266`) is a belt on top.
  - The spam test exists, but it is weak (C-m5).
- **The bootstrap strip.** `apply_doom_public_view!` is the only scenario serialiser that ships the top-level
  `doom` (`game.rb:2781`). It keeps the CONTRACT §6 keys only, drops the drift numbers to `{ on, pauseIn }`, and
  slices thresholds to `id, at, label, icon` (`doom.rb:125-135`). `savedDoom` carries pending effects (with
  their toast and client actions) by design.
- **Authorisation.** Both routes use `show?`, the same as `sync_state?` (`game_policy.rb:3-31`).

### 2.2 Opt-in

- **Seeding.**
  - `doom_config_in` needs `doom` to be a Hash with a positive Integer `max` (`doom.rb:25-31`).
  - `seed_doom_state!` returns before writing anything otherwise (`:165-167`).
  - `doom_task_ids_in`, `doom_global_names_in` and `doom_seed_defaults_in` all return `[]` / `{}`.
- **Routes.** Both 404 with `{ error: "no doom" }` and save nothing (`doom.rb:274`; `games_controller.rb:2096-2098`,
  which is inside the transaction but writes nothing).
- **Answers.** `add_doom_to_answer!` returns at once unless this request set `server_write_record[:doom]`
  (`doom.rb:354-355`). `doom_bootstrap_keys` is `{}` without a record. `prune_doom_effects!` returns at once.
  DT5 covers a doom-free game for the record, the memos, the key, both routes, the bootstrap and a deduction
  answer. The `null`, array and no-`max` cases are covered as well.
- **The `run_server_actions!` extraction is behaviour-preserving for the case:**
  - `run_deduction_actions!` passes `owner: :deduction` and `deduction_record!` as the getter;
  - `return [] if client.empty? && extra.empty?` reduces to the old line with `extra = {}`;
  - `fail_mission` calls the same getter at the same point.
  - The only new branch is `doom_add`. In a doom-free scenario it logs and does nothing, where before it
    would have gone out as an unknown client effect. Only a scenario authored with `doom_add` sees this,
    and the validator flags it.
  - The 15 deduction files pass unchanged (above).

### 2.3 The memo shape

`serverDoom` is `{ start, max, drift: { perMinute, until, from, fromDefault } | nil, thresholds: [[id, at]], serverOnly,
sources: { id: [amount, repeat, reason, true?] } }` (`doom.rb:48-80`), which is CONTRACT §6 exactly:

- `quiet` is appended only for `toast: false`;
- `repeat` defaults to 1;
- `_`-prefixed and non-Integer-amount sources are dropped;
- `serverOnly` is every `doom_add` source named in a deduction list.

`savedDoom` is `{ level, crossed, recent, effects, applied }`, with `applied` for client-run sources only
(`doom.rb:305-328`).

### 2.4 DT14 and T518

- **A locked blank `requires`.** With a `nil` or `''` attempt, the door and the locked object are both refused
  (`doom_routes_test.rb:326-333`).
- **The unlocked object.** T518 (`game.rb:5454-5457`) opens an unlocked pin or password object with a blank
  `requires`, and the probe confirms it with `method: 'pin'`. But DT14 posts `method: 'unlocked'`
  (`:334`), which `game.rb:5395-5402` accepts before the T518 branch. That row passed before T518 too (C-m4).
  The threshold still opens the culvert. A threshold's `unlock_door` goes through `unlock_room!`, not the
  attempt check.

### 2.5 The narrow tick

`doom_tick` is not in `set_game`'s list (`games_controller.rb:35-43`). It loads
`Game.lock.select(*SYNC_STATE_COLUMNS)`, which is `id player_type player_id player_state updated_at`
(`:2940`), and checks the format first. It saves with `validate: false` only when something changed.
`prune_doom_effects!` does not save on the narrow row (`doom.rb:346`). Only a crossing loads more, through
`ensure_scenario_data_loaded!` (C-n3). The probe shows that a crossing on that row runs `complete_task!`
(validated save, all columns now present), `unlock_door` and the effect.

Every tick saves, because `lastTickAt` moves, even when the answer is 204. That costs one row write a
minute, the same as `sync_state`, so it is acceptable.

### 2.6 `7f4c013af`: do the two test changes weaken a real check?

- **The dropped task assertion: yes, it removed the only check of a real behaviour (C-m2).**
  - The old line (`assert_equal 'completed', ...task_status('doom_task') if ...respond_to?(:task_status)`)
    did run, since `task_status` exists (`game.rb:7497`). It failed because `complete_task!` returns
    "Task not found" (`game.rb:5894-5895`) when the scenario has no objectives.
  - What it checked is design behaviour: a threshold's `complete_task` completes the task through the
    trusted path, past the `serverCompletedOnly` guard.
  - The right fix is a fixture, not a deletion. Give `DoomScenario.scenario` an
    `objectives` aim with a `doom_task` task (the shape `deduction_routes_test.rb:179-180` uses).
  - Then restore the assertion without the `respond_to?` guard, and add the same check to the tick-crossing
    test (`:204-222`), which is the narrow-row path.
  - `doom_task_probe_test.rb` in the scratch folder has both, and they pass. So the behaviour is right
    today, but nothing pins it.
- **DT10's `view.to_json`: the toast part is right, but the narrowing went further than needed (C-m3).**
  - The old whole-body scan was wrong: after the crossing, `savedDoom.effects` must carry the toast and
    `unlock_door` (CONTRACT §6). So that check could never pass.
  - Narrowing to `view` keeps "never in the public view". But it also stops scanning everything else, the
    rest of the scenario and `savedDoom`'s other keys, for `perMinute` and the source data.
  - Fix: scan `response.parsed_body.except('savedDoom')` for the toast, `perMinute`, `unlock_door` and a
    source reason (`'Wrong valve'`).
  - Also scan `savedDoom.except('effects', 'recent')` for `perMinute`. `recent` carries reasons by design.
  - The test is named "the bootstrap and the scenario route", but it loops over one URL (the scenario route
    is the bootstrap). Rename it or drop the loop.

### 2.7 C-m1: the answer at a wall

`doom_after_change!` sets the answer flag only when `level != level_before || newly_crossed.any?`
(`doom.rb:221-222`).

- **A rise at `max`, or a fall at 0, is applied.** `applied` goes up, `recent` gains the entry, and the
  record is saved. But the answer is `{"applied":true}` with no `doom` (probe). D1 never sees the entry, so
  that rise's toast and the card's reason line are lost until some later doom answer. That answer then
  folds it in late, or never, if the entry has rolled out of the last three. This hits "Exposure"-style bars
  most, the ones that sit at `max`.
- **A 5xx retry hits the same gap.** When the first attempt committed, the retry is answered "done" with
  no view, so the bar shows the old level until the next doom answer. Ticks answer 204 unless the level
  moves, and a bar with no drift never ticks.

**Smallest fix:** in `apply_doom_source!`, set `server_write_record[:doom] = true` on every successful apply
(this also covers server-run applies inside deduction answers). In `doom_add`, attach the view (and
`applied`) to every 200 answer, including "done" and "used". Update the CONTRACT §6 wording ("any answer
that applied a source or moved the level").

### 2.8 C-m5: the spam test

At 10:00:00 the test syncs, then ticks three times (first tick: no gap; then two gaps of 0 ms), then ticks
once at 10:05:00 (a 300 s gap, past the cap). `activeMs 0` would hold even if gaps were never counted. To pin
"spam adds only the real gap", tick at t, t+30 s, then spam three times at t+30 s and once at t+60 s. Expect
`activeMs` 60,000, not more.

## Outcomes

To be filled by the orchestrator after the fix round.

### Minors fix round (2026-12-03)

Each test below was checked to fail with only its fix removed (scratch copy of the one changed file, loaded over
the app or into a scratch copy of the test, in `/data/tmp/scratch/ded-DBfix/`; no export, no worktree).

- **C-m1 fixed.** `apply_doom_source!` flags the answer on every apply, and `doom_add!` flags every 200
  ("done", "used", refusals too), so the view and `applied` always travel. Client: an answer with `applied: true`
  whose entries `newEntries` cannot tell from the last three (a rise at the wall) now counts its last `recent`
  entry as new (this also closes R1 D-m3's identical-entries case). Tests: two in `doom_routes_test.rb` (max and 0;
  "done"/"used"), one in `doom-bar.test.mjs`. With the `doom.rb` flag lines removed: 2 fail. With the client
  fallback removed: 1 fails. Three existing expectations now `slice('applied', 'reason')`.
- **C-m2 fixed.** `DoomScenario` has an `objectives` aim with `doom_task`. `complete_task` is asserted
  `completed` on the add path and the narrow-row tick path, with no `respond_to?` guard.
- **C-m3 fixed.** DT10 scans the whole bootstrap except `savedDoom` for the toast, `perMinute`, `unlock_door`,
  `Wrong valve` and `doom_add`, and `savedDoom` except `effects`/`recent` for `perMinute` and `unlock_door`.
  The pointless one-URL loop is gone and the test is renamed.
- **C-m4 fixed.** DT14's open-object row posts `method: 'pin'`, so it reaches T518's branch.
- **C-m5 fixed.** The spam test ticks at t, then four times at t+30 s, then t+60 s, and expects `activeMs` 30,000,
  60,000, then 60,000 after a 300 s gap. With `GRACE_MS` raised, it fails.
- **D-m1' fixed.** A 5xx is retried `retryMaxTries` (default 5, `RETRY_MAX_TRIES`) times with back-off, then
  dropped with a `console.warn` and no toast; the queue moves on. `doom_sent` keeps the count, so the next load
  replays it. Pure network failures (no status) still hold and resume on `online`. Two tests; with the bound
  removed both fail.
- **D-m2' fixed.** New strings row `summedTitle` (`{title} by {amount}`), used only when a toast folds more than
  one entry, in `doom-strings.js` and `scenario-schema.json` (`doomStrings`, a closed object). One test; the
  held-toast test now expects `Tide rises by 65`.
- **C-n1, C-n3 fixed** (comments). **C-n2** left: harmless, as the review says.
- **Still open:** D-m5 (`WORLD_TAGS`, DB-E's file) and D-m6 (design table row). D-m3's `rev` ordering part
  (the clientTs rule dropping an older-stamped add answer) is a contract change and stays open. A 5xx drop at
  n leaves a gap the server meets as a later n for the same source; the next-load replay resends the dropped n.
- **Not mutation-checked:** DT14 `method: 'pin'` (T518 lives in `game.rb`, not a file this round changes) and
  the C-m3 widening (the public strip already removes those keys, so it guards a future regression).
- **Proof:** `doom_routes_test.rb` (24), `doom_model_test.rb`, the 15 deduction files: 296 runs, 5495 assertions,
  0 failures. `doom-bar`, `doom-model`, `doom-bar-ui` JS tests pass.

## Minors tidy (Doom minors commit)

- **D-m3 fixed (contract change, smallest).** The record gains `rev` (+1 per applied source and per tick that moves the level or a crossing); `doom` in answers and `savedDoom` carry it; `applyAnswer` orders by `rev` when present and falls back to `clientTs` without one. `doom/CONTRACT.md` section 6 says so. Tests: `doom-bar.test.mjs` (older clientTs with newer rev applies; newer clientTs with older rev does not), `doom_routes_test.rb` (add, refusal, tick). Old `doom-bar.js`: the JS test fails.
- **D-m5 fixed.** `doom_add` is in `WORLD_TAGS` (`inklint.mjs`); test in `inklint.test.mjs` fails without it.
- **D-m6 fixed.** A row in `DOOM_BAR_DESIGN.md` section 3.2's table: skipping a threshold's client effect by pre-marking `doom_ran:` is accepted.
