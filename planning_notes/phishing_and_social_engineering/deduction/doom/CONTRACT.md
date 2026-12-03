# Doom bar contract (DB-A freeze)

Status: **frozen**, 2026-12-03, by packet DB-A, from `DOOM_BAR_DESIGN.md` rev 3 (`a4702cb59`), checked
against rev 4 (`9a21495e2`: R3-M1, a blank `requires` never validates, before DB-C; R3-M2, HUD placement,
DB-D2). Neither rev 4 nor rev 5 (HUD placement only) changes anything here. Packets DB-B to DB-J build against this file. A change goes through this file first
(a new section 8 row, then the code), never the other way round.

Parts:

| Part | Where | Landed by |
|---|---|---|
| Schema fragment for `doom` and the action | `doom/schema_fragment.json` (this folder) | DB-E, unchanged, into `scripts/scenario-schema.json` |
| `action_key_table.json` row | section 3 below | DB-D1, in the commit that adds the `apply-actions.js` case (D4) |
| Globals | section 4 | DB-C (server), DB-D1 (browser), DB-E (DB7, DB8) |
| Model semantics | section 5 | DB-B (both models), DB-C (server) |
| Model vectors | `test/fixtures/doom/vectors.json` | DB-A; DB-B runs them in both languages |
| Wire names (record, memos, routes, answers) | section 6 | DB-C, DB-D1 |
| DT0 baseline, DT1 grep | `doom/DT0_BASELINE.md` | DB-A; DT7 (DB-E) and DT1 again (DB-G) compare against it |

## 1. The switch

A scenario opts in with a top-level `doom` that is a JSON object. `{}` without `doom`, `doom: null` and
`doom: []` are off (DT9). Everything below is dormant otherwise (design §5, D1 to D10).

## 2. The `doom` block

The schema text is `doom/schema_fragment.json`. Merging it into a copy of `scripts/scenario-schema.json`
and running `JSON::Validator.fully_validate(schema, data, strict: false)` (the validator's own call,
`scripts/validate_scenario.rb:240`) accepts design §2.1's example as written, and refuses each of: an
`atMaxEnds` key, `max` 0 or 1001, a 25-character `label`, an unknown `style`, a `pauseIn` of `"phone"`,
`repeat` 21, an unknown key on a source, a threshold id `Steps`, a fractional `amount`, an unknown `strings`
key and a missing `label` (12 of 12; check script `/data/tmp/scratch/ded-DBA/merge_check.rb`).

Every object in the block is closed (`additionalProperties: false`) and allows `_` note keys
(`patternProperties: { "^_": {} }`), as `socialDeduction` does. `sources` is a map of source id to source.

**Defaults:** `style` plain; `start` 0; `showWhen` none (shown); `hideLabelsUntilNear` false; `display.format`
percent, `scale` 1, `decimals` 0; `drift` none; `drift.from` none (game start); `drift.until` `max`;
`drift.pauseIn` `["vm"]`; `driftBelowMarks` false; `expectMinutes` 45; a source's `repeat` 1 and `toast`
true; `strings` the engine's (§1.5).

**Schema versus validator.** The schema checks shapes and single-value ranges. Every rule that compares
two values is the validator's (design §6): `start < max` (DB1), threshold `at` in `start+1..max`, ascending,
unique ids, no two at one level (DB2), `|amount| <= max` and non-zero (DB4), source ids matching
`^[a-z][a-z0-9_]{0,31}$` (DB4; the gem, json-schema 6.2.0, does enforce `propertyNames` and the schema uses it elsewhere, but the frozen fragment has none, so the validator checks this one and gives a readable error),
`drift.perMinute > 0` and `drift.until` in `start..max` (DB14), declared globals (DB1, DB7, DB14), the
threshold action list (DB9), bands starting at 0 (DB11).

**Readout** (the browser draws it; `lib/break_escape/doom_model.rb` renders the same string, DB-E R1 M4). A readout is value, space, unit: `percent` = `Math.round(level * 100 / max)` and
`%`; `value` = the level; `unit` = `(level * scale).toFixed(decimals)`, one space, then `unit` (no space when `unit` is empty; so author `unit: "ft"`, not `" ft"`, which would draw two spaces); `band` = the `label` of
the last band whose `from <= level` (bands in level units, not display units).

## 3. The action `doom_add`

```jsonc
{ "type": "doom_add", "source": "bell_rung" }                          // optional: "revealsOutcome": true
```

**`scripts/action_key_table.json` row, verbatim** (one line, aligned with the table's columns, after
`lock_screen`, whose line gains the comma):

```
    "doom_add":          { "required": ["source"], "optional": ["revealsOutcome"] }
```

Schema: `doom_add` joins `definitions.action.properties.type.enum`; `source` (string) and `revealsOutcome`
(boolean) join `definitions.action.properties`, and both are type-scoped to `doom_add` through
`x-type-only` (as `facts`, `place` and `route` are, `validate_scenario.rb:358-368`).

- **Client-run lists** (`triggers`, `timers`, `eventMappings`, `triggerOnInteract`, `onConfirm`, minigame
  lists): the browser queues `POST doom/add { source, n }` and does nothing else (design §2.2, §3.6).
- **Server-run lists** (every deduction list): the action runner's `when 'doom_add'` branch calls
  `apply_doom_source!(source, server: true)` under `owner: :deduction`; under `owner: :doom` it is refused
  with a log line and creates nothing (n9).
- **Ink tag** `#doom_add:<source>` (one source id, no spaces): the chat tag switch calls the same browser path.
- **Without a `doom` block** the case and the tag do nothing but `console.warn`; the validator refuses them
  (DB3). `revealsOutcome` is read only by the validator (DB10).

## 4. Globals

| Global | Value | Written by | Read-only to a sync | Author declares |
|---|---|---|---|---|
| `doom_level` | integer, the level | server, on every level change; seeded at `start` by `initialize_player_state` (n8) | yes (`serverDoomGlobals`) | yes, at `start` (DB7) |
| `doom_threshold_<id>` | `true` once crossed; never back to false | server, at the crossing | yes | yes, `false` (DB7) |
| every top-level `set_global` key of a threshold's `actions` | the action's value | server, at the crossing | yes | as any global |
| a `set_global` key inside a threshold's `confirm_action.onConfirm` | the action's value | browser | no (DB8 warns if a gate reads it) | as any global |
| `doom_ran:doom:<id>` | `true` once the browser has marked that threshold's effect | browser, mark then run | no | never (DB8 ❌ on any authored use) |
| `doom_sent:<source>` | integer, client-run `doom_add`s of that source sent so far | browser, before the POST | no | never (DB8 ❌) |

The effect token is `doom:<id>`, so its mark is `doom_ran:` + token. None of these is added to
`SERVER_OWNED_GLOBAL_NAMES`: the server-written ones travel to the browser in `serverGlobals` like the
deduction globals. A doom-free scenario has none of them (DT1, DT5).

## 5. Model semantics (what the vectors pin)

Config (the server memo, section 6): `start`, `max`, `drift` (`perMinute`, `until`, `from`, `fromDefault`)
or none, `sources` (`id → amount, repeat, reason, quiet?`; the memo's tuple is `[amount, repeat, reason, quiet?]`), `thresholds` (`[id, at]` ascending), `serverOnly` (ids).
State (the record): `added`, `applied`, `recent`, `activeMs`, `lastTickAt`, `driftFromMs`, `crossed`.
A fresh record is `added 0`, `applied {}`, `recent []`, `activeMs 0`, `lastTickAt` absent, `driftFromMs`
absent, `crossed []`.

**Level** (derived, never stored):

```
fromMs  = 0 when drift has no `from`; else driftFromMs (drift is 0 while it is absent)
driftMs = max(0, activeMs - fromMs)
drift   = min(floor((perMinute * driftMs) / 60000), until - start)    # 0 without drift; until defaults to max
level   = min(max, max(0, start + added + drift))
```

Computed in IEEE doubles in exactly that order (`float_order` vector: 0.57/min over 100 min is 56 in both
JS and Ruby).

**Apply a source** (`doom/add` from the browser with `n`, or server-run without `n`). Checks in this order,
the first that holds answers:

| Check | Browser (`n`) | Server-run |
|---|---|---|
| source not declared | `{ applied: false, reason: "unknown" }` | no-op, log line |
| source in `serverOnly` | `{ applied: false, reason: "server" }` | (allowed) |
| `n <= applied[source]` | `{ applied: false, reason: "done" }` | (no `n`) |
| `applied[source] >= repeat` | `{ applied: false, reason: "used" }` | no-op, log line |
| otherwise | apply, `{ applied: true }` | apply |

`n` must be an integer in `1..1000`; anything else is a `422 { applied: false, reason: "bad_request" }`
before the checks. Apply (R1 M2, clamp the level, drift included): `added = clamp(level + amount, 0, max) - start - drift`, with
`level` and `drift` as stored before the apply (so a fall is never lost to drift, and a rise past `max` leaves no
hidden reserve; only the 0 and `max` walls lose amount); `applied[source] += 1` (once, whatever `n` was); append
`{ source, amount, reason, level, quiet? }` to `recent` (`quiet: true` only for a `toast: false` source; the client shows no toast for it but still emits `doom_changed`) with the **authored** amount and the level after, keeping the
last three, oldest first.

**Tick** (`doom/tick`, at server time `now` = `OpsLog.clock` ms):

1. `gap = now - lastTickAt` if `lastTickAt` is present, else 0; a gap that is not in `1..90000` counts 0.
2. `lastTickAt = now` (always).
3. `activeMs = max(activeMs, min(activeMs + gap, scenarioClock.elapsedMs + 300000))` (the sanity cap;
   `activeMs` never decreases). If `scenarioClock.elapsedMs` is absent (no sync has carried the clock yet), there
   is **no cap**: do not read it as 0 (R1 m3).
4. If `drift.from` is set and `driftFromMs` is absent: read `globalVariables[from]`, or `fromDefault` when the
   key is absent; if it is truthy (not `nil`, `false`, `0` or `""`), `driftFromMs = activeMs` (after step 3).
   It latches; the global turning false later changes nothing.

**Crossings**, after every apply and tick: for each threshold in ascending `at` with `at <= level` and its id
not in `crossed`, append the id (`newlyCrossed` lists them in that order). A fall never removes an id.
`crossed` holds at most one entry per threshold (design §3.1's "≤ 6" is DB13's advice, not a hard bound).

**Vectors:** 23 cases, 212 checks (18 and 183 at the freeze; R1 added 5 cases and the level clamp), covering the start level, sources and repeat, `n` replays (including
the out-of-order loss the one-at-a-time queue prevents), `server`/`unknown`, tick gaps (first tick, 90 s
grace, over-grace, clock going back, ten ticks in a second), two tabs, the sanity cap, `drift.from` (set,
default, stored false), the lodge's `until`, M1's example (0, `until` 25, drift 20, +30 → 50), falls under
drift (including below `start`), a rise at `max` under drift, clamping, crossings in order and latched, exactly at `at`, crossing by drift, float order and
`recent`. Each step's `expect` is a subset. A reference evaluator written from this section
(`/data/tmp/scratch/ded-DBA/ref_eval.mjs`) met the original 183 hand-written expectations; the models now meet all 212.

## 6. Wire names

- **Record** `player_state['doom']`: `added`, `applied`, `recent`, `activeMs`, `lastTickAt`, `driftFromMs`,
  `rev` (D-m3: a count the server raises on every applied source and every tick that moves the level or a
  crossing; absent reads 0; outside `DoomModel` and its vectors),
  `crossed`, `effects` (`[{ token, actions, toast? }]`, pending only), `missionFailed` (design §3.1).
- **Memos:** `player_state['serverDoom']` = `{ start, max, drift: { perMinute, until, from, fromDefault } | null,
  thresholds: [[id, at]], serverOnly: [id], sources: { id: [amount, repeat, reason, quiet?] } }` (R1 A-M1: `reason` is copied into `recent` at apply, so a
  client-run apply, which reads only this memo, keeps it; `quiet` is `true` for a `toast: false` source and is
  omitted otherwise; a missing `repeat` is 1);
  `player_state['serverDoomGlobals']` = the read-only names of section 4 (design §3.5).
- **Routes** (design §3.6): `POST /games/:id/doom/add` body `{ source, n }`; `POST /games/:id/doom/tick`
  body `{}`. Both `404 { error: "no doom" }` without a record.
- **Answers:** `doom/add` answers `{ applied, reason? }`; `doom/tick` answers `204`, or `{ ok: true }` when
  the level or a crossing changed. Any answer that moved the level (both routes, every deduction and `onEarn`
  route) also carries `doom: { level, crossed, recent, rev }` (the browser keeps the view with the highest `rev`, and uses the dispatch `clientTs` only when an answer has no `rev`) (plus `applied`, client-run sources only, on a
  `doom/add` answer), `doomEffects: [{ token, actions, toast? }]` (this request's) and `serverGlobals`.
- **Bootstrap** `doom` (public view): `label`, `description`, `style`, `icon`, `max`, `start`, `showWhen`,
  `hideLabelsUntilNear`, `display`, `strings`, `drift: { on: true, pauseIn }` (absent without drift),
  `thresholds: [{ id, at, label, icon }]`. Never `sources`, threshold `actions` or `toast`, or drift numbers
  (D10). `savedDoom` = `{ level, crossed, recent, rev, effects, applied }` (`applied` for client-run sources).

## 7. Decisions made at the freeze

Design rev 3 left these open; DB-A fixed them so the two models and the server agree. Each is pinned by a
vector or the schema check.

| # | Decision | Why |
|---|---|---|
| F1 | Source ids use the threshold id pattern `^[a-z][a-z0-9_]{0,31}$` (validator, DB4; the schema could do it with `propertyNames`, which the gem enforces, R1 m2) | they appear in `doom_sent:<source>` and `#doom_add:<source>` |
| F2 | `doom.label`, `doom.max` and a source's `reason` are required; `thresholds` may be empty | DB1 bounds `label`; `recent` and the toast copy `reason` |
| F3 | `strings` is closed to the eight §1.5 keys | a typo would silently fall back |
| F4 | `lastTickAt` is absent until the first tick, which adds nothing | one minute lost at most, in the player's favour |
| F5 | a gap of 0 or less adds nothing; `activeMs` never decreases | a clock step back cannot undo drift |
| F6 | `driftFromMs` is set by a tick only, after that tick's gap; truthy is not `nil`, `false`, `0`, `""` | the same in Ruby and JS |
| F7 | drift in doubles, `floor((perMinute * driftMs) / 60000)` | both languages agree (vector `float_order`) |
| F8 | refusal order `unknown`, `server`, `done`, `used`; bad `n` is a 422 `bad_request` | one answer per request |
| F9 | `recent.amount` is the authored amount; `level` is after the apply | the card shows "−15" as authored |
| F10 | the effect mark is `doom_ran:doom:<id>` | design §3.4 token `doom:<id>` |
| F11 | `crossed` is bounded by the thresholds, not by 6 | DB13 only warns above six |
| F12 | a server-run apply past `repeat`, or of an unknown source, is a no-op with a log line | a deduction answer must not fail on a doom limit |

Also in force (R1 m8): `serverCompletedOnly` gains every top-level threshold `complete_task` target; the sticky
`mission_failed` check reads either record (design §3.4, §3.5); design §3 governs anything this file does not
restate.

## 8. Changes after the freeze

- **R1 (2026-12-03):** the apply clamps the level, drift included (M2; section 5 "Apply", design §3.1);
  `start_patrol` and `resume_patrol` join `actionTypeEnumAdd` (M1); absent `elapsedMs` means no cap (m3);
  5 vectors added (m4). The models changed only in the one `added` line.
- **L6 R1 B1 (2026-12-03), a threshold's `confirm_action` waits for an idle player.** An effect whose actions
  contain a top-level `confirm_action` (a threshold's `confirm_action`, section 3) does not open the confirm at
  once. `runEffects` holds it until the player has been idle for a full second (polled every 250 ms): no open
  minigame (a conversation is one), no open `gameConfirm` (the EP1 first-punch confirm, another confirm), no
  unsettled first-punch fight request, no ending-check overlay, BondVisualiser or pending delayed NPC mapping, and
  not knocked out. This is the debrief's idle check (`deduction-runtime.js` `busy()`), now one shared function
  (`systems/player-idle.js`). The mark `doom_ran:<token>` is written when the wait ends, immediately before the
  actions run (still mark then run, so at most once). While it waits, the token is held in memory, so a replayed
  answer never queues a second wait. A reload during the wait leaves the mark unwritten, so the saved effect is
  offered again on load, once. A reload after the confirm has shown and before it is answered drops the offer: the
  mark was already written, so it is not re-offered (the at-most-once rule), and only a hub route remains. So the offer
  is never shown twice, and is lost only after it was shown. Effects with no `confirm_action` run
  at once as before. Later effects in the same list queue behind a waiting one, in order. Tunables: `idleMs`
  and `pollMs` options of `installDoomBar` (tests shorten them).
- **L6 live run 1 (2026-12-03), the wait also has a combat term, and a closed case's marks are silent.** `playerBusy({ combat: true })`
  (the doom wait passes it) counts a fight as busy: a live hostile NPC within its own attack range of the player, a hostile
  chasing and closing in, or a hit on the player in the last 4 s (`window.playerInFight`, `player-damage-interrupt.js`). Once the
  global `deduction_closed` is true, a crossed mark still latches and emits `doom_threshold` / `doom_threshold:<id>`, but shows no
  card and is not held for later.
- **L6 live run 1 (2026-12-03), closing the case stands down its suspects, and a fight-verdict suspect walks out at the close.** The
  deduction runtime calms every suspect who is hostile and standing when the case closes, and again on each load of a closed case
  (intended for v1: a closed case is over, so a later mission must not rely on a suspect staying hostile across a reload).
  Non-suspect hostiles are never touched. Calming a suspect whose verdict was a fight ends that fight, so her deferred walk-out
  (`ded_fl:<npc>`) runs at the close. Accepted: a living guilty suspect leaves the room when the case closes. A debrief or later
  mission that needs her present must set that deliberately. The confirm wait's in-range hostile term has the same 20 s no-progress
  cap as a chaser (a hit on the player renews it) and ignores a koImmune hostile.

## 9. Notes for builders from review R1 (DB-A, 2026-12-03)

- **m1 (proof).** `/data/tmp/scratch/ded-DBA/merge_check.rb` now compares each bad case with the good document's
  baseline error count (3: the test document lacks `scenario_brief`, `startRoom`, `rooms`), so it can print
  `NOT CAUGHT`. Re-run: all 12 add at least one error.
- **m5, pauses (DB-D1).** The server sees only gaps between ticks, so a pause shorter than about 30 s still
  counts as drift, and a pause that spans a tick drops up to 60 s of active play. Accepted as approximate (the
  effect is fractions of a unit at slow rates). If DB-D1 wants pauses exact: send a tick when a pause starts, and
  on resume a tick that only re-bases `lastTickAt`; that changes the tick body from `{}` and goes through section 8.
- **m9 (DB-C).** A threshold's top-level `set_global` key declared with a non-falsy default logs "Ignored a client
  write to read-only global" on every load (`game.rb:994-1000`). Seed those keys at their declared defaults beside
  `doom_level` (design §3.5 n8), or have the validator warn about such defaults.
- **m10 (runtime, DB-D1 and DB-E/DB9).** Known: a threshold's top-level `start_patrol` is a one-shot effect and is not
  saved, so after a reload the patrol is off again (`scenario-schema.json` `start_patrol` description). A threshold
  effect runs once (mark then run) and is not replayed. `reveal_hostiles` is saved. DB9 and the authoring notes
  should steer threshold-started patrols to `patrol.startWhen: "doom_threshold_<id>"`, which is re-read on load.
- **For DB-F (showcase).** Design §7's claim that priming the pump "caps the run at 95" is wrong: primed at level
  10 the fall takes only 10 and the run reaches 100 under either clamp rule (10 + 40 + 10 + 50 - 10 = 100), so
  `sluice` stays reachable. Write "primed above 15" in the walkthrough note.
