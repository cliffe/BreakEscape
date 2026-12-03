# Doom bar build review R1: DB-A round 2, DB-B round 1, DB-D1 round 1

Reviewer: Opus 5.5, read-only, 2026-12-03. Branch `build/deduction` at `ed23cb2d1`. Design rev 5.1
(`a7101a2f7`), contract `doom/CONTRACT.md` as of `5a3d1e788`. Scratch: `/data/tmp/scratch/ded-DBrev/`
(`fuzz_gen.mjs`, `fuzz_check.rb`, `mutant.mjs`, `mutant2.mjs`).

**Verdict: 0 blockers, 2 majors, 13 minors.** M2's clamp is right in every edge case. JS and Ruby agree
on all 75,000 random steps. One contract gap is left: the memo's source tuple has no `reason`, so a client-run
rise loses its reason. The runtime is sound apart from one race, where `doom_sent:` is not saved before the
POST, so a reload can silently lose a later rise.

## Proof run

| Check | Result |
|---|---|
| `bin/test-js test/js/doom-model.test.mjs test/js/doom-bar.test.mjs` | PASS, PASS |
| `bin/rails test test/lib/break_escape/doom_model_test.rb` (under the lock) | 26 runs, 225 assertions, 0 failures |
| Opt-in and shared-file tests: `state-sync`, `state-sync-hidden-save`, `social-state-sync-confirmed`, `room-state-sync-refusal`, `apply-actions-gated-remove`, `apply-actions-hint-give`, `social-apply-actions-deduction`, `chat-helpers-unlock-wording`, `chat-reopen-npcid-set-global`, `phone-chat-line-tags` | 10 of 10 PASS |
| Cross-language fuzz: 3000 random configs (drift with and without `from`/`until`, fractional `perMinute`, both source forms, `serverOnly`, 0 to 4 thresholds), 25 steps each (ticks with gaps 0, 1, 60 s, 90 s, 90.001 s, -5 s; with and without `elapsedMs`; falsy/truthy `from` globals; adds with and without `n`) | 75,000 steps, 20,139 applies, **0 mismatches** in result, level, drift and the whole state |
| M2 invariant over the fuzz: after every apply, `level == clamp(level_before + amount, 0, max)` | 0 violations in 20,139 applies |
| Mutant: the old clamp (`start + added` only) against `vectors.json` | fails 3 cases (`fall_below_start_under_drift`, `fall_under_drift_no_rises`, `rise_at_max_under_drift_then_fall`) |
| Mutant: the new formula on the **unclamped** level (`start + added + drift`) | passes **all 23** (see A-m1) |

## Severity table

| # | Sev | Packet | Where | Finding |
|---|---|---|---|---|
| A-M1 | major | DB-A | `CONTRACT.md:160` vs `:97`; design `:900`; `doom-model.js:41-43`, `doom_model.rb:51-55` | The memo's `sources` is `[amount, repeat]`, so a client-run apply (which `doom/add` runs from the memo alone) writes `reason: null` into `recent`. The toast and the card then lose the reason |
| A-m1 | minor | DB-A | `test/fixtures/doom/vectors.json` | Nothing pins that the apply starts from the **clamped** level when drift has pushed the raw level above `max` ("no hidden reserve") |
| A-m2 | minor | DB-A | design `DOOM_BAR_DESIGN.md:730` | `added` is still described as the "sum of applied source amounts". Under M2 it is no longer that |
| B-m1 | minor | DB-B | `test/js/doom-model.test.mjs:56-57`; commit `4dcec06d3` | `assert.ok(count, 212)` passes 212 as the message, so the check count is never compared. The commit says "lower bounds" but both files pin 23 exactly (and pinned 23 while the file had 18) |
| B-m2 | minor | DB-B | `doom_model.rb:118` vs `doom-model.js:106` | The `unit` readout rounds differently: JS `toFixed` rounds half up, Ruby `format('%.Nf')` rounds half to even (2.5 with 0 decimals gives "3" vs "2"; 0.125 with 2 gives "0.13" vs "0.12") |
| B-m3 | minor | DB-B (or DB-D2) | `doom-model.js:127-134`, `doom_model.rb:130-138` | `ariaValueText` names the next mark even under `hideLabelsUntilNear` (design `:524-527`), so screen readers hear a label the bar shows as "?" |
| B-m4 | minor | DB-B | `doom-model.js:42`, `doom_model.rb:52` | A two-element tuple with no `repeat` is unlimited in JS (`done >= undefined` is false) and raises in Ruby |
| B-m5 | minor | DB-B | `doom-model.js:124` | `fill` uses `k in vars`, so `{constructor}` in an authored `cardNext` prints native code. `doom-strings.js:34` already uses `hasOwnProperty` |
| D-M1 | major | DB-D1 | `doom-bar.js:275-281`, `:285-296` | `doom_sent:` is written and a sync is **started**, not finished, before the POST (design §3.6 "written and synced before the POST"). If the POST lands and the page reloads before the sync does, `sent < applied`, and the next add of that source sends `n <= applied`: answered "done", so that rise or fall is lost for good |
| D-m1 | minor | DB-D1 | `doom-bar.js:44` | Every HTTP status is final, including 502/503/504 during a deploy. The design makes a 4xx final. A dropped 5xx comes back only at the next reload's replay |
| D-m2 | minor | DB-D1 | `doom-bar.js:126-141` | Rises and falls within 1.5 s fold into one toast, titled by the sign of the sum (+10 and -10 read "rises"). The toast leaves out the summed amount, which design §1.3 `:548` and n11 `:553` ask for |
| D-m3 | minor | DB-D1 / DB-C | `doom-bar.js:47-57`, `:192` | `newEntries` matches `(source, amount, level)`, so a fourth identical entry at a wall gives no toast. The clientTs rule also drops an add answer that has an older clientTs but newer server state (an add sent before a tick but run after it), and the view stays stale until the next doom answer |
| D-m4 | minor | DB-D1 | `doom-bar.js:14`, `:116`, `:145-154` | `doom_shown` is documented as firing "or none was set", but with no `showWhen` it never fires (`shown` is true at install and `refreshShown` returns early). DB-D2's view listens for it (`ui/doom-bar-ui.js:508`, uncommitted) |
| D-m5 | minor | DB-E | `scripts/ink_runtime_check/inklint.mjs:40-41` | `WORLD_TAGS` has no `doom_add`, so the skipped-guard check cannot see a rise in ink |
| D-m6 | minor | design / DB-A | design §3.2 table `:756-773` | Missing row: a client can pre-mark `doom_ran:doom:<id>` and skip a threshold's **client** effect (a patrol start, the top threshold's confirm). The server actions have already run. The case's `ded_ran:` works the same way, so this is accepted, but the table should say so |

## 1. DB-A round 2 (delta, `5a3d1e788`)

**R1 outcomes confirmed closed:**

- **M1.** `start_patrol` and `resume_patrol` are in `actionTypeEnumAdd`. DB-E has already landed them in
  `scripts/scenario-schema.json:1511` (`0841e5763`), and `action_key_table.json:27-28` has their rows.
- **m1 to m10.** Each is in CONTRACT §5 (m3), §7 (m2, m8), §8 and §9 (m5, m9, m10, showcase), in `DT0_BASELINE.md` (m7) and in the
  schema text (m6). The outcome table in `DOOM_DBA_R1.md` matches the diff.

**Is M2 right in every edge case?** Yes. Let `L = clamp(start + added + D)`. The rule sets
`added' = clamp(L + a) - start - D`, so the level right after the apply is `clamp(start + added' + D) =
clamp(clamp(L + a)) = clamp(L + a)`. The raw sum then equals the shown level. Drift never decreases:
`activeMs` is a max, and `driftFromMs` latches once with drift at 0 at that moment. So the raw level can
never go below 0 between applies. It can go above `max` only when drift keeps growing past a full bar. In
detail:

- **A fall under drift.** Every point of the fall lands, down to the 0 wall (vectors
  `fall_under_drift_no_rises`, `fall_below_start_under_drift`). Only amount below 0 is lost, and the card
  still shows the authored amount (F9).
- **A rise past max with drift.** `added` absorbs only up to the wall (`rise_at_max_under_drift_then_fall`:
  added 80, a further +15 changes nothing, and -15 reads 85). If drift **later** pushes the raw level past
  `max`, the next apply starts from the shown 100, not from the hidden raw 105, so no reserve builds up. The
  models do this, but no vector pins it (A-m1).
- **Repeated sources.** Each apply re-reads the current level and drift. The fuzz covers repeats of 1 to 3
  with ticks in between, with 0 invariant violations. `applied` still counts once per apply, and `recent`
  carries the authored amount.
- **Not yet latched (`drift.from`).** Drift is 0, so the rule reduces to the old one until the latch.
- **Integers.** Drift is floored, and amounts and `start` are integers, so `added` stays an integer in both
  languages.

**Do the vectors pin it?** Partly. They pin the drift-included base, since the old-clamp mutant fails 3 cases.
They do not pin the clamped base, since the raw-level mutant passes all 23 (`mutant2.mjs`).

### A-M1 (major): the memo carries no `reason`

The contract contradicts itself. §5 (`CONTRACT.md:97`) gives the config's sources as `id → amount, repeat, reason`, but the
§6 memo (`:160`) and design §3.5 (`DOOM_BAR_DESIGN.md:900`) give each source as `[amount, repeat]`. `doom/add`
reads the memo and loads `scenario_data` only on a crossing (design §3.6 `:959`). The models read the array
form as `reason: null` (`doom-model.js:42`, `doom_model.rb:52`). So if DB-C follows §6, every client-run
rise's `recent` entry has a null reason. The card's "last three rises with their reasons" (design `:502`) and
the "The tide rises. <reason>" toast (`:538`) then come out empty, and design `:732` ("reason copied at apply,
so the card needs no scenario read") cannot hold. Server-run applies have the scenario to hand and are not
affected, so the gap is easy to miss in tests.

**Smallest fix:** in §6 and design `:900`, make the memo `sources: { id: [amount, repeat, reason, toast?] }`
(see the toast recommendation below), with a CONTRACT §8 row. Make `sourceParts` / `source_parts` read
`src[2]` (and `src[3]`), and give `repeat` a default of 1 (B-m4). Add one vector whose sources are in the
array form and which checks `recent[].reason`.

### A-m1 (minor): add the "drift past max" vector

`start 0, max 100, drift { perMinute: 1 }` (`until` is `max`), init `activeMs 0, lastTickAt 0`. Add +90 (level
90, added 90). Tick 15 minutes in steps of 60 s or less to drift 15: the level is 100 and the raw sum is 105.
Then add -10. The expected result is **level 90, added 75**; the raw-level mutant gives 95.

### A-m2 (minor)

At design `:730`, change the description to "an offset: after each apply, the level then minus `start` and the drift
then (integer, may be negative)". DB-C must not read it as a sum.

## 2. DB-B round 1 (`355f2909a`, `4dcec06d3`)

**JS and Ruby agree everywhere the server uses them.** The 75,000-step fuzz above compares the full state
after every step. It covers both source forms, fractional rates (F7), `until` absent and present, the
`from` latch with each falsy value, a clock that goes back, gaps at and just past grace, and both cases
of `elapsedMs`. Both pass the 23 vectors. Readout and aria are browser-only (CONTRACT §2), and only there do the
twins differ (B-m2).

**Faithful to the contract.** Checked line by line against §5:

- the level formula and its order (`driftOf` `:24-35`, `drift_of` `:32-45`);
- the refusal order unknown, server, done, used (`:65-71`, `:72-80`);
- one `applied` increment whatever `n` is;
- `recent` with the authored amount and the level after the apply, last three, oldest first;
- tick steps 1 to 4, in that order and with the latch after the cap (`:85-99`, `:97-110`);
- crossings in `at` order, latched;
- `bad_request` is correctly left to the controller.

**No `elapsedMs` means no cap. Is that safe?** Yes. The cap is a consistency bound against a
client-reported number (`gameClock.exportState().elapsedMs`, `scenario-timer-dispatcher.js:200-201`). It is
not a defence:

- `activeMs` grows only by gaps between ticks in **server time** (`OpsLog.clock`), each capped at 90 s, so
  spamming ticks or using two tabs cannot inflate it (vectors `tick_gaps`, `two_tabs_alternate`).
- Drift only ever hurts the player, so a forger wants less of it, and design §3.2 already accepts that a
  client can stop its own drift.
- With no cap, drift runs at most at real time while ticks arrive, which is the honest rate.
- `window.gameClock` is always built (`core/game.js:1874`) and resumes from the saved elapsed time, so the
  "absent" window lasts only until the first sync.

**Both source forms.** Both agree on well-formed input. Only the one-element tuple differs (B-m4). The array
form drops `reason` (A-M1).

**`readout` and `ariaValueText`.** All four formats match CONTRACT §2: percent is `Math.round`, which agrees
with Ruby for non-negative values; `value`; `unit` (B-m2 aside); and `band`, the last band whose
`from <= level`, giving `""` when none matches. The aria text matches design `:562`. It ends at the readout
when no mark is left, and a mission's `cardNext` override is used. Two gaps remain: `hideLabelsUntilNear`
(B-m3) and the `{constructor}` edge (B-m5).

- **B-m1 fix:** use `assert.ok(count >= 212)` and `>= 23` in JS, and `assert_operator ... :>=` in Ruby (or
  keep both exact). Pick one approach and match the commit message to it.
- **B-m2 fix:** in Ruby, `format("%.#{d}f", (level * scale).round(d))`. Float#round rounds half away from zero,
  which agrees with `toFixed` on 2.5 and 0.125. Add those two to both readout tests. Or delete the Ruby
  readout and aria, since the server never computes them.
- **B-m3 fix:** in `ariaValueText`, read `view.hideLabelsUntilNear` and use `'?'` as the label while
  `t.at - level > 0.15 * view.max` (design `:525-526`). The alternative is for DB-D2 to pass a view with the
  labels already masked, and to say so in the docblock.

## 3. DB-D1 round 1 (`ed23cb2d1`)

**Queue.** It is one at a time: `pumping` is set, and the next job is sent only after the previous answer
or a final status (`:236-265`). Jobs are deduplicated by `source:n`. On load, `replayLost` sends every
missing `n` from `applied + 1` to `sent`, in order (`:285-296`). The test sends `n = 1` then `n = 2`.

**Retries.** Only a failure with no HTTP status (a fetch `TypeError`) is retried, with back-off capped at
30 s, and it holds the queue (`:44`, `:248-252`). `ApiClient.post` sets `err.status` on every non-OK answer
(`api-client.js:47-58`). The one rough edge is 5xx (D-m1). The `online` event retries at once.

**Ticker.** It runs every 60 s and only with drift (`:346`; with no drift it never ticks, even when forced,
`:316`). A hidden page always pauses it (`:303`). `vm` uses `isVmContextActive`. `conversation` and
`minigame` read `_sceneType` and skip a minigame that is `_ending` (`:305-309`), as
`minigame-manager.js:233` does. One tick is in flight at a time, and a 204 or a failure is ignored. A
pause is measured only at the tick, so it is approximate (CONTRACT §9 m5, accepted).

**`doom_ran:` before effects.** `writeState(key, true)` writes the global and starts a sync before
`applyActions` runs with `source: 'deduction_server'` (`:165-177`). That is the case's non-tamper path
exactly (`deduction-runtime.js:303-304`). Design §3.4 `:855-859` accepts the reload window, so effects run
at most once per page and are lost, never doubled, across a reload.

**`showWhen`.** Before it turns true, rises and marks are held (`:135`, `:139`, `:218`). When it turns true
(on the global's change event, a successful sync or `game_loaded`), the held rises fold into one toast and
the marks are shown in `at` order (`:145-154`). The view and the effects are never held.

**clientTs.** The view is taken only from an answer whose `clientTs` is at least as new as the newest one
applied (`:192`), so an older `clientTs` never reverts it. Its effects and mark toasts still run (`:210`),
as design `:851-853` asks. Caveat: D-m3.

**Opt-in.** `installDoomBar` returns null before touching anything unless `doom` is a plain object (`:76-78`).
The state-sync line is guarded by `answer?.doom` and the case and the tag by `window.doomBar`; each
only warns otherwise. The install line is in its own try. Tests DT2, DT3, DT9, DT11 and DT12 cover this, and
the 10 shared-file tests pass unchanged. The `action_key_table.json` row is verbatim from CONTRACT §3.
`game_loaded` is emitted at `core/game.js:2697`, after the install at `:1933`. `__test.doom` is in the
dev-only bridge (`main.js:247`) and does nothing that `window.doomBar` cannot already do.

**Security.** The client gains no forgery beyond design §3.2:

- A rise or fall is only ever `{ source, n }`, and the server bounds it by `repeat` and `serverOnly`.
- A forged high `n` can only make that client's own later sends "done".
- A threshold cannot be skipped or forced, because crossings are the server's.
- Spamming ticks adds nothing.

The one gap is not new: a client can pre-mark a threshold's client effect so it never runs (D-m6, a table row,
no code).

### D-M1 (major): `doom_sent:` is not saved before the POST

`addSource` calls `writeState`, which calls `writeGlobal` and starts `stateSync.sync()` without waiting for
it. It then calls `enqueue` and `pump`, which POSTs at once (`:278-280`). If `doom/add` lands and the page
reloads before the sync lands, the saved `doom_sent:<s>` is `k - 1` while `applied[s]` is `k`.
`replayLost` sees nothing to resend. The next trigger of `s` sends `n = k <= applied`, which is answered
"done", so that rise (or fall) is lost for good, while the trigger is already marked fired. This only
happens to sources with `repeat > 1`, and the window is one sync round trip. But design §3.6 makes the order
a requirement, and the loss is silent.

**Smallest fix (no contract change):** keep `appliedSeen = { ...savedDoom.applied }` and raise it from each
answer's `doom.applied` (CONTRACT §6 already sends it on `doom/add` answers). Then
`n = Math.max(sent, appliedSeen[s] || 0) + 1` in `addSource`, and in `replayLost`, if `applied > sent`, write
`doom_sent:<s> = applied`. Add a test: an add lands, the "reload" happens with `doom_sent` one behind, and
the next add sends `n = applied + 1`. (Waiting for `syncConfirmed` before the POST would also work, but
then a failing sync blocks the queue.)

**D-m1 fix:** `isNetworkFailure = (e) => !(e?.status > 0) || e.status >= 500`. A deterministic 500 would
then retry forever at the 30 s cap; if that matters, retry 5xx a bounded number of times and then drop.

**D-m2 fix:** fold rises and falls into separate toasts, and put the signed sum in the text
(`fillDoom(S.riseTitle, …)` plus " (+N)", or a `{amount}` placeholder in `riseTitle` and `fallTitle`;
that needs a §1.5 strings row). Otherwise, record that "+N" beside the cap (DB-D2) is the summed amount and
correct design `:548`.

**D-m3:** accept it for v1, or have DB-C stamp a per-record `rev` (incremented on every level change) into
`doom` and every `recent` entry. Then `applyAnswer` orders by `rev` instead of `clientTs`, and `newEntries`
compares `rev`s. That is a contract change through §8.

**D-m4 fix:** in the `game_loaded` handler, emit `doom_shown` once if `shown` is already true, or change the
docblock at `:14`.

## 4. `toast: false`: should DB-C add a flag?

**Recommendation: yes. Put a per-entry flag on `recent`, not a separate answer field.** When a `toast: false`
source is applied, the server writes `quiet: true` into that `recent` entry, copied at apply like `reason`
(the memo's tuple gains it, which is the same change as A-M1's fix). In `applyAnswer`, D1 then filters
`entries.filter((e) => e.quiet !== true)` before `queueRise` (`doom-bar.js:205`). It still emits
`doom_changed` with every entry, so DB-D2 pulses and the live region speaks (design `:542`).

Why on the entry:

- Rises reach the browser through `recent` in **every** doom-bearing answer (the deduction and `onEarn`
  routes as well as `doom/add`), and in `savedDoom`.
- A flag on one answer would miss the server-run rises, and they are exactly the "Exposure" meter's many
  small sources.
- The flag reveals nothing: the reason and amount are already in `recent`.

This needs a CONTRACT §5 line ("`recent` entries carry `quiet: true` for a `toast: false` source"), a §6
memo change, one vector, and DB-B's two-line model change, all before DB-C builds. Threshold toasts stay
unsuppressible (design `:543`).

## Outcomes

To be filled by the orchestrator after the fix round.

### Outcomes, fix round (Sonnet 5.5, 2026-12-03)

| # | Outcome |
|---|---|
| A-M1 | Fixed. The memo tuple is `[amount, repeat, reason, quiet?]` (CONTRACT §5, §6, §6 `recent`; design §3.5). Both models read it, copy `reason`, and write `quiet: true` into the `recent` entry only when set; the object form takes `quiet` too. Vector `tuple_sources_reason_quiet_default_repeat` pins it. DB-C must build the memo in this form |
| A-m1 | Fixed. Vector `drift_past_max_applies_from_clamped_level` (level 100, raw 105, then -10 reads 90, added 75). Vectors are now 25 cases, 234 checks |
| A-m2 | Fixed (design `:730`) |
| B-m1 | Fixed. Both tests compare exactly: 25 cases, 234 checks |
| B-m2 | Fixed. Ruby rounds `unit` readouts with `Float#round` first; tests for 2.5 and 0.125 in both languages |
| B-m3 | Fixed in both twins: `hideLabelsUntilNear` reads `?` while `at - level > 0.15 * max`; tests in both |
| B-m4 | Fixed. A two-element tuple has `repeat` 1 in both; pinned by the tuple vector |
| B-m5 | Fixed. `fill` uses `hasOwnProperty` |
| D-M1 | Fixed. `addSource` sends `n = max(doom_sent, applied seen) + 1`; `applied seen` starts from `savedDoom.applied` and rises with every answer's `doom.applied`; `replayLost` catches `doom_sent` up when it lags. Two tests (reload window; answer's `applied`) |
| D-m1 | Fixed. 5xx answers are retried with back-off; 4xx stays final. Unbounded at the 30 s cap (a deterministic 500 retries forever) |
| D-m2 | Half fixed. Rises and falls are separate toasts. The summed amount is not in the text (needs a §1.5 strings row); left |
| D-m3, D-m5, D-m6 | Left: D-m3 is a contract change (`rev`); D-m5 is DB-E's file; D-m6 is a design table row |
| D-m4 | Docblock corrected: `doom_shown` never fires with no `showWhen`. DB-D2 must not wait for it |
| `quiet` toasts | `applyAnswer` drops `quiet: true` entries before the toast, still emits `doom_changed` with them. Test added |
