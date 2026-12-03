# Doom bar DB-A contract freeze: review round 1 (fresh)

Reviewer: Opus 5.5, read-only, 2026-12-03. Packet DB-A, commits `c45d3babd` and `463f2096a`, in
`planning_notes/phishing_and_social_engineering/deduction/doom/` (`CONTRACT.md`, `schema_fragment.json`,
`DT0_BASELINE.md`) and `test/fixtures/doom/vectors.json`. Checked against `DOOM_BAR_DESIGN.md` rev 5
(`dbcfd29a8`). Scratch: `/data/tmp/scratch/ded-DBAR1/` (`indep_eval.py`, `check2.rb`, `merged-schema.json`).

**Verdict: 0 blockers, 2 majors, 10 minors.** The contract is a faithful, tight reading of the design, and
an evaluator written from its §5 alone meets every vector. The two majors are one schema gap (patrol
actions) and one clamp rule that the design states and the contract freezes, which loses falls under drift.
Both are cheap to fix now and costly after DB-B and DB-E build on them. None needs the owner.

## Severity table

| # | Sev | Where | Finding | For |
|---|---|---|---|---|
| M1 | major | `schema_fragment.json` (`actionTypeEnumAdd`); `scripts/scenario-schema.json` `definitions.action` enum | `start_patrol`/`resume_patrol` are refused as a threshold's top-level action, though design §2.1 allows them and §4.2 uses them | DB-A (fragment), DB-E |
| M2 | major | `CONTRACT.md` §5 "Apply"; design §3.1 table | `added` is clamped on `start + added`, without drift: a fall under drift is partly or wholly lost, and an overflow at `max` hides later falls, while the toast and `recent` show the authored amount | design author or orchestrator, then DB-A |
| m1 | minor | `/data/tmp/scratch/ded-DBA/merge_check.rb` | the "12 of 12" proof is vacuous as written: the good document already has 3 errors, so `n.zero?` can never fire. Re-run as a delta: all 12 do add an error | DB-A |
| m2 | minor | `CONTRACT.md` §2, F1 | the reason given for source ids being validator-only is wrong: the gem enforces `propertyNames`, and the schema already uses it | DB-A, DB-E |
| m3 | minor | `CONTRACT.md` §5 Tick step 3 | the sanity cap does not say what happens when `scenarioClock.elapsedMs` is absent | DB-A, DB-B, DB-C |
| m4 | minor | `vectors.json` | missing cases: `bad_request`, server-run `unknown`, gap exactly 0, a fall below `start` under drift, a rise at `max` under drift | DB-A |
| m5 | minor | `CONTRACT.md` §5 Tick; design §3.3 | a pause is only "no ticks", so pauses shorter than about 30 s count as drift, and a pause that spans a tick loses up to 60 s of active play | DB-D1 (design note) |
| m6 | minor | `schema_fragment.json` `_comment` and `properties.doom.description` | stale: "rev 3" and "shown at the top of the HUD" (rev 5 puts it on the right-hand rail) | DB-A |
| m7 | minor | `DT0_BASELINE.md` | DT7 against a frozen `2f8fbf66f` will also show diffs that landed before DB-E for other reasons. Make DT7 a paired run, and record the exact interpreter and gem versions | DB-E, orchestrator |
| m8 | minor | `CONTRACT.md` §4, §6 | leaves out `serverCompletedOnly` gaining the thresholds' `complete_task` targets and the sticky `mission_failed` reading either record (design §3.5, §3.4) | DB-A |
| m9 | minor | design §3.5 n8; `game.rb:994-1000` | a threshold's top-level `set_global` key with a non-falsy declared default logs "Ignored a client write" on every load, for the same reason n8 seeds `doom_level` | DB-C |
| m10 | minor | design §2.1, §4.2; `scenario-schema.json:5421` | a threshold's `start_patrol` is a one-shot effect and is not saved, so it is off after a reload. `patrol.startWhen: "doom_threshold_<id>"` is the form that survives a reload | DB-E (DB9 advice), DB-F |

## 1. The contract against design rev 5

Checked item by item. All match, except as noted under M2, m8 and m9.

- **Drift capped on its own rise.** Contract §5 `drift = min(floor((perMinute*driftMs)/60000), until - start)`,
  `until` defaulting to `max`, is design §3.1's formula. Vectors `m1_example` (0, until 25, drift 20, +30 → 50)
  and `until_own_cap_lodge` (start 20, until 35) pin it.
- **`pauseIn`.** The default is `["vm"]` (contract §2), the bootstrap carries `drift: { on: true, pauseIn }`
  (contract §6), and the schema enum is `vm|conversation|minigame`. The rules (visibility always pauses;
  `[]` keeps ticking while the window is blurred) are browser-side, and the design's §3.3 stays the authority
  for DB-D1. See m5 for what the server model makes of a pause.
- **`showWhen`.** In the schema and the public view. It is a declared global (validator DB1). Crossings still
  run before it (design n11, browser-side).
- **Thresholds run once.** `crossed` is the latch, appended in ascending `at`, never removed by a fall
  (vectors `crossings_order_and_latch`, `fall_under_drift`, `exact_at`, `crossing_by_drift`).
- **`doom_ran:` reuse.** The token `doom:<id>` with the mark `doom_ran:doom:<id>` (F10) follows the case's
  mark-then-run contract under its own prefix. The case uses `ded_ran:<token>` (`deduction-runtime.js:24`,
  `deduction_case.rb:140`, `:947`), so the two cannot collide. Colons in global names are already in use
  (`ded_ran:`, `trig_fired:`), and `merge_global_variables!` puts no pattern on names (`game.rb:967-1009`).
- **Protected keys.** `doom_level`, `doom_threshold_<id>` and the top-level threshold `set_global` keys are
  read-only through `serverDoomGlobals`, not through `SERVER_OWNED_GLOBAL_NAMES`, so they still reach the
  browser in `serverGlobals` (design §3.5). `doom_ran:`/`doom_sent:` are client-written, and DB8 bans authored
  use. A forged write of either can only hurt its own game. A `set_global` inside `onConfirm` stays
  client-written, with DB8 ⚠️. This matches.
- **The narrow tick.** Contract §6 names the routes and answers. The narrow-row mechanics (no `set_game`,
  `SYNC_STATE_COLUMNS`, memo-only reads, scenario load only on a crossing) are in design §3.3, not restated.
  That is acceptable, but see m8: the contract should say once that design §3 governs everything it does not
  restate.
- **d4** (wrong is worse than right): the validator's job (DB15 ⚠️). Nothing in the contract blocks it.
  `serverOnly` makes outcome-list sources server-run only.
- **d17** (a fight is a naming): the rise rides the naming's outcome list, so it is server-run under
  `owner: :deduction` and applied once per naming. A fight outside a case is a client-run trigger `doom_add`.
  Both paths are in contract §3.
- **d19** (a declinable top threshold): the schema accepts a `confirm_action` with `onConfirm:
  [verdict_close]` (`onConfirm` items are an open object, `scenario-schema.json` `definitions.action.properties.onConfirm`),
  and DB16 enforces the warned route and the second close route. There is no `atMaxEnds` (the schema refuses
  it). This matches.

## 2. The settled gaps F1 to F12

All 12 are sound and consistent with the engine. None needs the owner.

| # | Sound? | Notes, with code |
|---|---|---|
| F1 | yes, wrong reason (m2) | The pattern is right: it keeps `doom_sent:<source>` and the `#doom_add:<source>` tag clean. But "draft-04, no `propertyNames`" is false. On this host the gem enforces `propertyNames` without any `$schema`: a test of `{"propertyNames":{"pattern":"^[a-z]+$"}}` against `{"Bad":1}` gives one error. The schema already relies on it (`scripts/scenario-schema.json:299`, `:321`) |
| F2 | yes | `label` (DB1 bounds it), `max` and a source's `reason` (copied into `recent` and the toast) required. Empty `thresholds` is fine (an Exposure meter with bands only) |
| F3 | yes | `strings` closed to the eight keys of design §1.5. The schema refuses a typo (checked) |
| F4 | yes | The first tick only sets `lastTickAt` (vector `tick_gaps` step 0). It loses at most one interval, in the player's favour |
| F5 | yes | A gap ≤ 0 adds nothing, and `activeMs = max(activeMs, …)` never decreases (vector `tick_gaps`, clock-back step; `sanity_cap` with `elapsedMs` 0 after 120000) |
| F6 | yes | Truthy = not `nil/false/0/""`, which is JS truthiness for JSON values, so the server agrees with the browser's `showWhen`/`startOnGlobal` reading. The server has no single helper to match (`score_breakdown.rb:280` is narrower and is for scores), so pinning it here is right |
| F7 | yes | Verified: `0.57*6000000/60000` is `56.99999999999999` in Ruby, Node 22 and Python. With integer `perMinute`, Ruby's integer division floors the same for non-negative values |
| F8 | yes | Order `unknown, server, done, used`. A bad `n` is a 422 before the checks, which is a 4xx, so the design's queue treats it as final (§3.6). `:unprocessable_entity` is already used by the controller (`games_controller.rb:302`) |
| F9 | yes, but see M2 | The authored amount in `recent` is right while the applied delta equals the authored one. Under the current clamp it can differ silently (M2) |
| F10 | yes | See §1 |
| F11 | yes | Corrects design §3.1's "≤ 6", which is DB13's ⚠️, not a bound |
| F12 | yes | A deduction answer must not fail on a doom limit. The validator refuses an unknown source (DB3) and the overlap (DB18) anyway. Vector `server_only_unknown` pins `used` for server-run. Server-run `unknown` has no vector (m4) |

## 3. The schema fragment

Merged into a copy of `scripts/scenario-schema.json` as its `_comment` says (`check2.rb`). It accepts the
design example. Each of DB-A's 12 bad cases adds exactly one error over the good document's baseline.
**m1:** that baseline is 3 errors (`scenario_brief`, `startRoom` and `rooms` are missing from the test
document), so `merge_check.rb`'s `n.zero?` test could never print "NOT CAUGHT". The claim holds, but the
proof script should compare against the baseline. Further cases:

| Case | Result | Judgement |
|---|---|---|
| threshold top-level `start_patrol` / `resume_patrol` | **refused** | **M1** |
| the same inside `confirm_action.onConfirm` | accepted (`onConfirm` items are open) | inconsistent with the line above |
| threshold `reveal_hostiles` | accepted | right |
| threshold `doom_add`, `give_item` | `doom_add` accepted, `give_item` refused (its own item shape) | DB9's job; fine |
| `at: 0`, band without `label`, `expectMinutes: 0.5`, missing `perMinute`, `reason` or `max` | refused | right |
| `start: 5000`, `perMinute: 0` | accepted | the validator's job (DB1, DB14), as the contract says |
| `pauseIn: ["vm","vm"]` | accepted | harmless; `uniqueItems` optional |
| `doom: null`, `doom: []` | refused | consistent with DB1 ("`doom` is an object"). At runtime they are "off" (DT9) |
| unknown `icon` | accepted | right: unknown icons draw the diamond (§1.2) |
| `revealsOutcome: "yes"` in a `triggers` action | accepted | the trigger list is not `$ref`-typed; DB3/DB10 cover it |

**M1, the patrol actions.** `definitions.action.properties.type.enum` has no `start_patrol` or
`resume_patrol`, though both are engine actions (`apply-actions.js:576-577`) with rows in
`scripts/action_key_table.json:27-28`. They pass today only because the lists that use them are untyped
(`ca12_visitor_tailgater/scenario.json.erb:2360` validates clean). A threshold's `actions` is
`$ref: #/definitions/action`, so the frozen fragment, landed "unchanged" by DB-E, refuses two actions that
design §2.1 allows and §4.2 names. **Fix:** add both to `actionTypeEnumAdd`. `action` has
`additionalProperties: true` and already declares `npc`, so `speed` needs nothing. It only loosens, and the
DT0 corpus has no schema error on either, so DT7 is unaffected. See m10 for the reload caveat.

**m6:** `properties.doom.description` says "shown at the top of the HUD" (rev 5: the right-hand rail), and the
`_comment` cites rev 3 only. **m2:** add `"propertyNames": { "pattern": "^(?:[a-z][a-z0-9_]{0,31}|_.*)$" }` to
`sources`, and keep DB4's check as the friendlier message.

Too loose or too strict otherwise: no. Leaving the cross-field rules to the validator is right.

## 4. The vectors

**Independent evaluator.** `indep_eval.py` was written from `CONTRACT.md` §5 only, without reading
`ref_eval.mjs`'s logic. Result: **183/183 checks met.** Hand-checked samples:

- `tick_gaps`: 1060000−1000000 = 60000 → 1/min → level 1. 1150000−1060000 = 90000, exactly the grace, counts
  (150000 → 2). 90001 counts 0. A 600 s "reload/night" gap counts 0. Ten ticks 100 ms apart add 1000 ms. A
  clock-back tick (1900000 after 1901001) adds 0 and re-bases `lastTickAt`. The next tick adds 60000 → 271000,
  level 4.
- `sanity_cap`: 290000 + 60000 capped at 0 + 300000 → 300000. With `elapsedMs` 120000, the cap is 420000 and
  the gap gives 360000 → level 6. `elapsedMs` 0 again does not reduce it.
- `drift_from`: latch at 120000 after that tick's gap, so the drift is 0 there. 2/min × 60 s → 2. The global
  turning false still gives 4 at 240000.
- `fall_clamp`: start 10, −15 → `clamp(-5)` → added −10, level 0. +20 → 10/20. +50 → 60/70. +50 → 90/100.
  −15 → 75/85.
- `float_order`: 56.

**Coverage against the brief:**

| Asked | Covered by |
|---|---|
| reload | as a gap: `tick_gaps` (600 s), `n_replays` (re-sends) |
| gap over 90 s | `tick_gaps` (90000 counts, 90001 does not) |
| the cap | `sanity_cap` |
| pause | **not as such**. A pause is "no ticks" to the server, so it is the gap cases (m5) |
| threshold once | `crossings_order_and_latch`, `exact_at`, `fall_under_drift` |
| falls; passed thresholds stay passed | `fall_clamp`, `fall_under_drift`, `crossings_order_and_latch` |
| several sources with repeat limits | `start_and_sources` (repeat 1 and 2), `recent_last_three` (2 × repeat 5), `server_only_unknown` |

**m4, cases to add** (cheap, and they pin corners the two models could otherwise disagree on):
`bad_request` for `n` 0, 1001, `"1"`, 1.5 and missing (if the models own that check; otherwise say it is
DB-C's controller test); server-run apply of an undeclared source (a no-op, F12); a gap of exactly 0;
**a fall below `start` while drift is above 0** and **a rise at `max` with drift, then a fall** (whatever M2
settles); a tick with no `elapsedMs` after a long run (m3).

**M2, the clamp.** Contract §5 (from design §3.1's table: "`start + added` clamped to `0..max` at each
apply") clamps without drift. Two consequences that no vector shows:

1. A fall eaten by the clamp although the bar is above 0: start 0, until 25, drift 20, no rises, a −15 fall.
   `clamp(0 + 0 − 15) = 0`, so `added` stays 0 and the level stays 20. The toast says "The tide slackens" and
   `recent` records `amount: -15, level: 20` (F9), so the player is told of a fall that did not happen. Q1
   ("authored falls give the player something to do") and §3.1 ("a fall is a real fall") are both broken in
   exactly the case where drift matters.
2. A hidden reserve at `max`: start 0, drift 20, `added` 80 (level 100), +15 → `added` 95, level still 100.
   A −15 fall then leaves the level at 100.

**Recommended rule:** clamp the level, not `start + added`:
`added = clamp(level + amount, 0, max) − start − drift_now`, where `drift_now` is drift at the apply
(`activeMs` as stored). Then the bar always moves by exactly what is shown, up to the 0/`max` walls. Drift
stays monotonic and capped on its own, so M1's example (50) and every current vector still hold. I re-ran the
18 cases with this rule (`/data/tmp/scratch/ded-DBAR1/alt_eval.py`): **183/183 checks still met**, because
no current vector puts a fall below `start` under drift or a rise past `max` with drift. So the change costs
only the two new vectors. If the design author would
rather keep the current rule, the fallback is to put the **applied** delta in `recent` and the toast, and
suppress both when it is 0. In either case add the two m4 vectors.

A side note for DB-F: design §7's showcase says "priming the pump first caps the run at 95". Primed at level
10 with drift 0, the fall takes only 10 under **either** rule (10 + 40 + 10 + 50 − 10 = 100), so `sluice` stays
reachable. The walkthrough note should say "primed above 15".

**m3, absent clock.** Step 3 reads `scenarioClock.elapsedMs`, which is client-saved and absent until the
first sync that carries the clock (`game.rb:6528-6532`, every 5 minutes at most, `state-sync.js` `CLOCK_ONLY_INTERVAL_MS`).
`ref_eval.mjs:61` and the started `lib/break_escape/doom_model.rb:95` treat it as "no cap". But the codebase's
usual reading, `player_state.dig('scenarioClock','elapsedMs').to_i` (`ops_log.rb:425`), gives 0, which would
cap a new game's drift at 5 minutes. Write "absent → no cap" into §5 and add a vector. The clock itself is
wall time since start (`game-clock.js:149-151`), so `activeMs ≤ elapsed` holds while the page is open, and
the cap is sound otherwise.

**m5, pause.** The server counts gaps, so with a 60 s ticker a conversation shorter than the interval is
counted as drift, and one that spans a tick drops the whole gap (losing up to 60 s of active play on each
side). This is approximate in both directions; the design accepts it ("adds nothing beyond the grace"), and
at "very slow" rates it is fractions of a unit. If DB-D1 wants pauses to mean what the key says: send a tick
**when a pause starts** (it banks the active time), and on resume send a tick with `{ rebase: true }` that sets
`lastTickAt` and counts nothing (a client can only slow itself, as now). That would change the tick body from
`{}`, so it goes through contract §8 if wanted.

## 5. DT0

The method is sound. A clean `git archive` export of `2f8fbf66f` (an ancestor of HEAD; 244
`scenario.json.erb` at the pin, confirmed with `git cat-file`), both modes, outputs kept in scratch. I
re-ran `summarise.sh`: 244/244 runs per mode, 0 non-zero exits, 20 (20 known) / 1391 and 21 (21 known) / 1463,
and `per_scenario.txt` re-hashes to the recorded `f88a0eed…`. The ceo_exfil 10→11 explanation (the ink check
in `--strict-social`) matches the train's "21 known". The first run in the shared tree agreed, which
cross-checks the export's file list. DT1: 0 hits, as recorded. Taking the node, Rails and train rows from the
slice 3 gate is fine, given the stated diff `8e3684654..2f8fbf66f` (docs, planning notes, demo, `eh_lodge`
only).

**m7:** DT7 (DB-E) should not diff against `2f8fbf66f` itself. Scenarios and validator files change before
DB-E for reasons that have nothing to do with doom (the `eh_lodge` ink is being edited in the tree today, and
lint packets land), so a straight diff would show unrelated lines. Make DT7 a **paired** run: clean exports of
DB-E's commit and of its parent (or that commit with `scripts/validate_social/doom.rb` and the guarded lines
reverted), using DT0's commands, and keep DT0 as the historical record. Also record `ruby -v` (DT0 says 2.7.0;
the brief's fallback is `RBENV_VERSION=2.7.8`) and the `json-schema` gem version, because both affect message
text.

## 6. Smaller notes (not counted)

- The `action_key_table.json` row is aligned with the table's columns (column 22), and `lock_screen` is the
  last row today (`scripts/action_key_table.json` end). The text is right.
- The contract's citation `validate_scenario.rb:240` is `:241` now, and `:358-368` is `:359-369`. Both are
  close enough.
- **m8:** add one line to `CONTRACT.md` §4 or §6: "`serverCompletedOnly` gains every top-level threshold
  `complete_task` target; the sticky `mission_failed` check reads either record (design §3.4, §3.5); design §3
  governs anything this file does not restate."
- **m9:** a threshold's top-level `set_global` key declared with a non-falsy default (for example a string)
  logs "Ignored a client write to read-only global" on every load until the crossing, by the rule at
  `game.rb:994-1000`. DB-C can seed those keys at their declared defaults beside `doom_level` (n8), or the
  validator can warn about such defaults.
- **m10:** `start_patrol` "is not saved: after a reload it is off again" (`scenario-schema.json:5421`). A
  threshold effect runs once (mark then run), so a reload after it leaves the patrol stopped.
  `reveal_hostiles` is saved (`apply-actions.js:780-790`, `requestSoon`). DB9 or the authoring notes should
  steer threshold patrols to `patrol.startWhen: "doom_threshold_<id>"`, which is re-read on load.

## Outcomes (fix round, 2026-12-03)

Commit "Doom DB-A R1 fixes: level clamp includes drift; patrol actions; vectors +5".

| # | Outcome |
|---|---|
| M1 | Fixed: `start_patrol` and `resume_patrol` added to `actionTypeEnumAdd` in `doom/schema_fragment.json` (DB-E lands it into `scripts/scenario-schema.json`). |
| M2 | Orchestrator decision: clamp the level, drift included. `added = clamp(level + amount, 0, max) - start - drift`. CONTRACT §5 Apply and design §3.1 table updated; `doom-model.js` `applySource` and `doom_model.rb` `apply_source` changed in that one line. No API change. |
| m1 | `merge_check.rb` now compares with the baseline (3 errors); all 12 bad cases add one. |
| m2 | F1's reason corrected in CONTRACT §7 (the gem enforces `propertyNames`; the pattern stays in the validator, DB4). |
| m3 | CONTRACT §5 Tick step 3: absent `elapsedMs` means no cap; vector `tick_gap_zero_no_clock`. |
| m4 | 5 cases added: `fall_below_start_under_drift`, `fall_under_drift_no_rises`, `rise_at_max_under_drift_then_fall`, `server_run_unknown`, `tick_gap_zero_no_clock`. `bad_request` is the controller's 422, left to DB-C's test. Now 23 cases, 212 checks; both models pass all; the two size assertions updated. |
| m5 | Recorded as accepted and approximate, with the optional fix for DB-D1 (CONTRACT §9). |
| m6 | Schema text now says rev 5, right-hand rail. |
| m7 | `DT0_BASELINE.md`: DT7 is a paired run; record ruby and json-schema versions. |
| m8 | CONTRACT §7 line on `serverCompletedOnly` and the sticky `mission_failed`. |
| m9 | CONTRACT §9: DB-C seeds threshold `set_global` keys at their declared defaults (log-noise). |
| m10 | CONTRACT §9: a threshold's `start_patrol` is off after a reload (known); steer to `patrol.startWhen: "doom_threshold_<id>"`. |
| Showcase | CONTRACT §9 for DB-F: "caps at 95" is wrong, the run reaches 100; write "primed above 15". |

Behaviour change in the models: only an apply that follows drift above 0 and either a fall below `start` or a
rise past `max` differs. With no drift the result is identical to before.
