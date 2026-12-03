# Doom bar DB-H R1: whole-feature review before DB-F

Reviewer: DB-H (Opus, review). Reviewed at `00833900d` ("Doom minors…", which includes D-m3 `rev`, D-m5 and D-m6).
The review is read-only. Inputs: `DOOM_BAR_DESIGN.md` rev 5.1 (§1 to §3, §5, §7 DB-F/DB-H/DB-I rows, §9.3),
`doom/CONTRACT.md` (§6 with `rev`), the owner's answers (lodge d4, d7, d17, d19; 3 Dec Q7 with the art note, Q12),
the prior reviews (`DOOM_DBA_R1`, `DOOM_BUILD_R1`, `DOOM_BUILD_R2`, `DOOM_DBE_R1`) and the screenshots in
`/data/tmp/scratch/ded-doommark/`. Findings that earlier rounds already closed are not repeated here.

## Verdict

| Packet | Go? | Condition |
|---|---|---|
| **DB-F** (showcase) | **GO** | Put H-m3 in the walkthrough. H-m1 can land in DB-C's delta in parallel |
| **DB-I** (lodge tide, L6) | **GO, gated** | The lodge's own P8 probe (tide at Finish, `EH_LODGE_PLAN.md:1743`) must pass first. H-m4 matters only if the lodge puts a `doom_add` inside a deduction `onConfirm` |

Counts: **0 blockers, 0 majors, 7 minors, 7 nits.**

## Proof run

| Check | Result |
|---|---|
| `bin/test-js` doom-model, doom-bar, doom-bar-ui, validator-doom, inklint (Node 22) | 5 files PASS |
| Rails under `flock …/tests.lock`: `doom_routes_test.rb`, `doom_model_test.rb` and the 14 `deduction_*_test.rb` files (controllers, models, lib) | **297 runs, 5500 assertions, 0 failures, 0 errors, 0 skips** |
| `ActionCondition.evaluate('globalVars.deduction_closed !== true', …)` (the lodge's L6 condition, `scenario.json.erb:3471`) | `{}` → true, closed true → false, closed false → true |
| Every threshold action type in design §2.1 has a `case` in `apply-actions.js` (15 types, including `verdict_close`) | all present |
| Screenshots `doom-general-1366x768.png`, `doom-cyberpunk-390x844.png` | the rail sits on the right in the art skin, and the phone strip is under the top bar (see §4) |

## 1. The author's `doom` block, end to end

| Step | Where (file:line) | Holds? |
|---|---|---|
| The gate: a Hash with a positive integer `max` | `doom.rb:25-31` (`doom_config_in`) | yes |
| Seed the record, memo, read-only names, `doom_level = start` and non-falsy `set_global` defaults | `doom.rb:165-175`, called from `game.rb:8380` | yes; reset reseeds it (DT13) |
| The memo: start, max, drift (with `fromDefault`), `[id, at]`, `serverOnly`, source tuples | `doom.rb:48-80` | yes |
| Bootstrap strip: no sources, threshold actions or toasts, or drift numbers | `doom.rb:125-135`, `game.rb:2781`; `savedDoom` `games_controller.rb:527` | yes (DT10) |
| Client install, only with a plain-object `doom` | `game.js:1931-1936`, `doom-bar.js:77-79` | yes |
| **A client-run source**: action case `apply-actions.js:848-852`, ink tag `chat-helpers.js:590-599` → `addSource` (`doom-bar.js:305-314`), which writes `doom_sent:`, then a one-at-a-time queue (`:258-302`) → `POST doom/add` (`games_controller.rb:2065-2075`, under `with_game_lock`) → `doom_add!` (`doom.rb:277-293`), which checks the parameters, then `DoomModel.apply_source` (`doom_model.rb:72-94`: unknown, server, done, used, then the clamp) | | yes |
| **A server-run source**: an outcome list → `run_deduction_actions!` → `run_server_actions!` `doom_add` branch (`deduction_case.rb:587-594`), with `owner == :deduction` only → `apply_doom_source!(server: true)` | `deduction_case.rb:378` (verdict), `:536` (finish), `:735` (escalation) | yes; a threshold's own `doom_add` is refused (no chains) |
| Level and crossings: `level = clamp(start+added+drift)`; drift is capped on its own contribution | `doom_model.rb:32-49`, `:59-69` | yes; the vectors cover it (234 checks per R2) |
| A crossing writes `doom_threshold_<id>`, then runs the list under `doom:<id>`, with the toast on the effect | `doom.rb:236-247`; the runner is `deduction_case.rb:567-617` | yes |
| The answer gets `doom` (with `rev`) and `doomEffects` | `game.rb:270` → `doom.rb:360-369`; `rev` `doom.rb:213`, `:270`, `:308` | yes, but see H-m1 for the replay |
| Browser: `applyServerWrites` → `doomBar.applyAnswer` | `state-sync.js:418-424`; `doom-bar.js:193-245` (orders by `rev` when present, else by `clientTs`) | yes |
| Effects: mark `doom_ran:`, then run with `source: 'deduction_server'` | `doom-bar.js:178-190` | yes (at most once) |
| **Drift**: a ticker every 60 s while visible and not paused | `doom-bar.js:336-363`, `:380`; the route runs on the narrow row (`games_controller.rb:2079-2104`); the gap counts up to 90 s and is capped at elapsed + 5 min (`doom_model.rb:101-114`) | yes; H-m2 on short pauses |
| **`drift.from`** is read from the stored globals, with `fromDefault` as the fallback (never from `scenario_data`) | `doom_model.rb:109-112`, `doom.rb:268` | yes |
| **`pauseIn`**: `vm` = `isVmContextActive`; `conversation` and `minigame` from `_sceneType` (set at `minigame-manager.js:193`); a hidden page always pauses | `doom-bar.js:333-345` | yes |
| **`showWhen`**: toasts are held, and folded and shown in `at` order when it turns true | `doom-bar.js:124-167`, `:366`, `:375` | yes; the HUD stays hidden until then (`doom-bar-ui.js:380`) |
| **Globals for ink and gates**: `doom_level`, `doom_threshold_*` and top-level `set_global` keys are read-only to sync, and reach the browser in `serverGlobals` | `game.rb:209`, `:982`; `doom.rb:84-94` | yes; `playerMayPassIf: "doom_threshold_x"` is server-checked through `server_owned_global_name?` |
| **d4** (a wrong call costs more than a right one) | DB15 ⚠️, `validate_social/doom.rb:576` | yes, as a lint (the design chose a warning) |
| **d17** (a fight counts as naming) | EP1 has landed: `deduction-runtime.js:999-1052` (`fightGate`, then a confirm, then the verdict `kind: 'ko', source: 'fight'`), which goes through `request()` → `applyServerWrites` (`:240-245`), then the outcome list's `doom_add`. A fight outside a case: `npc_attacked:<id>` `{ wasFriendly: true }` (`player-combat.js:48`) | yes |
| **d19** (a vouch raises the level; nothing forces the close) | the `onMissedGuilty` source; DB16 errors (`validate_social/doom.rb:701-714`) | yes |
| `mission_failed` stays set from either record | `game.rb:985` | yes |

## 2. Security (the server holds the truth)

The threat model in §3.2 holds as built. The browser sends only `{ source, n }` (`doom.rb:280-285`: an id pattern,
and `n` an Integer from 1 to 1000). Amounts, repeats and reasons come from the memo. The `serverOnly` refusal and
`repeat` are checked under the row lock. Crossings come from the server's level only, and `crossed` is the
issued-once guard. Every doom global is read-only to sync (`game.rb:982`). Drift uses `OpsLog.clock` only, so a
spam of ticks adds nothing (the gap is wall time, at most 90 s). The tick route takes the narrow row with
`sync_format_refusal` (`games_controller.rb:2083-2087`). Without a record, both routes answer 404. DT14 (T517 and
T518) is green in the run above. Two gaps that are not in §3.2's table are H-m3 and H-m4.

## 3. Opt-in

By reading the code, every server hook returns before writing anything without the block: `seed_doom_state!`
returns at once, the strip is a no-op, `add_doom_to_answer!` returns without the flag, the unions get `[]`, the
sticky check gets false, and `prune_doom_effects!` returns early. On the client, `installDoomBar` returns null
first, the state-sync line checks `answer?.doom`, the CSS is linked only by the UI module, `rightRailLeft`
defaults to `vw`, and `#doom-bar` is unmatched in `HUD_SELECTORS`. The deduction Rails suite is unchanged and
green (297 runs). DT2, DT3, DT9, DT11 and DT12 pass in `doom-bar.test.mjs`. Two nits: DT5 asserts that keys are
absent, not byte-identity (H-n5), and DT1 now finds the lodge's L4/L5 pre-wiring (H-n6).

## 4. Player experience

- **The owner's art note (Q7 a)** is followed: the rail is vertical on the right, framed like the health bar in
  the art skin, with the readout cap on top and diamond markers. On a phone it is a horizontal strip under the
  top bar (cyberpunk 390x844). It reads well and stays clear of the objectives, Punch, Block and the music
  button in both shots.
- **The pressure is readable and fair.** Drift is silent. Each rise names its reason, and a fall is a separate
  toast. Rises within 1.5 s are folded into one toast with the summed amount. Thresholds are always announced
  and latched.
- **Four things to fix:** the cause's toast arrives after its effect's (H-m7); a screen reader hears each rise
  twice (H-m5); the meter's next-mark text is hidden inside a button (H-m6); a folded toast repeats the same
  reason (H-n1).
- **Reduced motion** is handled: `doom-bar.css:233-238` and the JS checks (`doom-bar-ui.js:470`, `:500`).
- **The rail has no name** (by design, §1.1 `:343-345`). The first sight is "2 ft" on an unnamed rail, so
  DB-F and DB-I should introduce the bar in the line that sets `showWhen` (H-n7).

## Findings

### Minors

| # | Sev | Owner | Where | Finding | Fix |
|---|---|---|---|---|---|
| H-m1 | minor | DB-C | `doom.rb:360-369`, `:288`; `deduction_case.rb:927-941` | `doomEffects` carries only this request's new effects. A crossing whose answer was lost (it committed, then the network dropped) is retried. The retry is a `doom/add` "done" or a deduction verdict repeat. That answer carries the view (on `doom/add` only) but not the pending effect. So the threshold's door sprite, `reveal_hostiles` or rite confirm waits for a reload. A verdict repeat does not even carry the view: in a mission with no drift, the bar stays stale until the next doom answer. The case's own repeat replays its pending effects (`deduction_effects_for`) | Send `doom_pending_effects` (the stored unmarked ones, which already include this request's) as `doomEffects`. The browser's `doom_ran:` marks already dedupe them. Also set `server_write_record[:doom]` in `deduction_verdict_repeat` when a record exists. Test: a verdict repeat after a crossing carries the effect |
| H-m2 | minor | design §3.3 / DB-D1 | `doom_model.rb:101-107`; `doom-bar.js:349-363`, `:380` | A pause shorter than a tick period is counted as drift. Example: tick at 0 s, a chat with `pauseIn: ["conversation"]` from 5 to 55 s, then a tick at 60 s. That gap is 60 s, which is ≤ 90 s, so all of it counts. In the other direction, up to 60 s of play after a long pause is not counted. With `perMinute: 2` the error is up to about 3 units per pause. Players read `pauseIn: ["vm"]` as "the VM is free", and short alt-tabs to the console are common | When a pause ends, send a tick that the server counts as gap 0 (`{ resume: true }`). The client may always stop its own drift (§3.2), so trusting it here stays within the threat model. Or send a tick as a pause starts, which closes the counted interval |
| H-m3 | minor | design §3.2 / DB-E / DB-F | `doom.rb:277-293`; design §3.2 table | A forged client can post `doom/add` for any client-run **rise** at any time, with `n = 1..repeat`. A threshold's `unlock_door` is therefore reachable without the in-game acts that raise the level, when client-run rises alone reach it. In the showcase, `bell` and both `wrong_valve`s go from 10 to 60, so `gallery` (40) and the culvert open with no bell rung and no valve touched. The cost is the player's own doom, so this is acceptable, but §3.2 lists only "a negative source early" | Add a §3.2 row: "apply a client-run rise early: possible; it costs the forger the level". Add a DB20 ⚠️ (or a DB12 note) when a door-opening threshold is reachable from client-run rises alone. DB-F's walkthrough says so |
| H-m4 | minor | DB-E | validator `validate_social/doom.rb:72`, `:118`, `:285-293` vs `deduction_case.rb:314-316`, `:567-617` | The validator counts a `doom_add` inside a deduction list's `confirm_action.onConfirm` as **server-run**, because `flat` walks into `onConfirm`. The server's `serverOnly` is built from top-level actions only, and the runner sends `confirm_action` as a client effect, so that add runs in the browser. Suppose the same source is also at the top level of a deduction list. DB18 stays silent, while the server refuses the nested apply (`server`), so the rise is lost. DB10's timing check also treats the nested add as server-timed | In `adds`, mark an add nested in an `onConfirm` as client-run (DB18 then errors on the overlap). Or ban `doom_add` in a deduction `onConfirm` (a DB9-style error). Test both shapes |
| H-m5 | minor | DB-D2 | `doom-bar-ui.js:468`, `:476-503`; `notifications.js:665-690` | `announceToast` already speaks every toast (a polite region). The bar's own live region speaks every loud rise and every mark again, so a screen reader hears each one twice. And `say()` overwrites its own region: when one answer has a rise and a mark, the bar's region keeps only the mark | Let the bar's live region speak only what has no toast (the quiet entries, `toast: false`), or route everything through `announceToast` and drop the duplicate |
| H-m6 | minor | design §1.4 / DB-D2 | `doom-bar-ui.js:183-194`, `:229-231` | `role="meter"` sits inside a `<button>`. ARIA makes a button's children presentational, so most assistive technology flattens the meter: `aria-valuenow` and the `aria-valuetext` with the next mark are not exposed. The button name ("Tide: 2 ft, details") survives, but the next mark is only in the card | Point the button at the meter's text with `aria-describedby` (a visually hidden span holding the valuetext), or make the meter a sibling of the button. Re-check with axe or the accessibility tree in DB-G |
| H-m7 | minor | DB-D1 | `doom-bar.js:150-156`, `:226-241` | A rise waits 1.5 s in the fold, but the threshold it crosses toasts at once. The player sees "The lower steps flood" and only then "The tide rises: wrong call", effect before cause | Before a mark's toast in the same `applyAnswer`, flush the pending rises (`flushRises()`), or hold the mark behind the fold timer. Test the order |

### Nits

| # | Owner | Where | Finding |
|---|---|---|---|
| H-n1 | DB-D1 | `doom-bar.js:136-144` | `foldRises` joins reasons with no dedupe. Under `reveal: "end"`, a Finish that grades several wrong calls gives "Wrong call… Wrong call…". Collapse repeats ("Wrong call (×2)") |
| H-n2 | DB-D1 | `doom-bar.js:317-330` | `replayLost` loops from `done+1` to `doom_sent` with no bound, so a corrupt or very large `doom_sent:` queues that many requests. Cap it at `done + 20` (the most `repeat` can be, DB4) |
| H-n3 | P10 runtime owner | `deduction-runtime.js:243` | `request()` calls `applyServerWrites` only when `serverGlobals`, tasks or a conclusion are present. Today a level change always writes `doom_level`, and a verdict writes its own globals, so `answer.doom` always rides along. Add `|| answer.doom` so a rise at the wall can never be dropped |
| H-n4 | DB-D2 | `doom-bar-ui.js:175` | `doom-bar.css` is linked without the `?v=` cache buster that `be_asset_path` adds (`application_helper.rb:82-84`), so a deploy that changes it can serve stale CSS (music-widget has the same gap) |
| H-n5 | DB-C | `doom_routes_test.rb:283-312` | §5 says DT5 is "byte-identical" `player_state`, but the test asserts that the doom keys are absent. Reading the code supports identity. Either compare one fixture's whole `player_state` and bootstrap with a stored baseline, or reword DT5 |
| H-n6 | DB-G / DB-I | `eh_lodge/ink/ded_l_handler.ink:20`, `:107`; `scenario.json.erb:3471`; `ded_l_barman.ink:10` | DT1's grep is no longer empty outside the showcase: the lodge's L4/L5 pre-wiring mentions `doom_threshold_rite` and `doom_add`. It is harmless without a block (an ordinary client global), but DB-G's DT1 must list `eh_lodge` or run after DB-I |
| H-n7 | DB-F / DB-I | design §1.1 `:343-345`; screenshot `doom-general-1366x768.png` | The rail carries no name, so a first-time player sees "2 ft" on an unnamed bar. Have the line that flips `showWhen` (the briefing) say what the bar is |

## 5. Readiness

**DB-F (showcase): GO.** What DB-F must build, per design §7, `:1225-1306`:
- `scenarios/showcase_doom_bar/` (the main file and the two-suspect case variant), the ink, and the walkthrough;
- `tools/playtest/doom-age-game.rb`, with every guard in the list (row lock, dev or test only, doom games only,
  two keys only with a diff check, no new rows, printing before and after);
- `tools/playtest/doom-bar-proof.mjs` (neither tool exists yet).

What the engine gives it:
- the bridge seam `window.__test.doom` (`test-bridge/index.js:893-901`: `level`, `view`, `add`, `tick` with force);
- the threshold types, which are all client-wired;
- `unlock_door` with `room_id`;
- DT14's blank-`requires` refusal, which is green.

Gaps for DB-F to handle:
- **H-m3:** the walkthrough must say that forged adds can open the culvert early, at a cost;
- **bridge step 4:** it should read the toast order after H-m7;
- **after an aging edit,** the tick's level is a range (wall-time gap), as the design says.

H-m1 and H-m5 do not block the showcase, but DB-G should re-run once they are fixed.

**DB-I (lodge L6): GO once P8 passes.** DB-I must build:
- the `doom` block: `showWhen: "eh_briefing_done"` (Q12), `pauseIn`, the sources (`wrong_call`, `right_call`,
  `vouched`, `word_out`, and the R2-m8 negative right-clear source) and the thresholds, including the `rite`
  warned confirm (DB16 needs the handler hub's close route, which `ded_l_handler.ink:107` already offers);
- the outcome lists' `doom_add`s, with `condition: "globalVars.deduction_closed !== true"`. The server parser
  handles that condition (proof above);
- the brass board reading `doom_level`.

DB-I's gaps:
- **P8** (`EH_LODGE_PLAN.md:1743`, the tide at Finish with unnamed suspects at level 98) is still open. Its
  inputs (DB-C, DB-D1) have landed, so it can run now and must pass before L6;
- the lodge's sources must keep DB18 clean, including H-m4's nested form;
- the lodge sim must assert d4 (wrong > right) against its tide table, because DB15 only warns;
- EP1 has landed (`9c69dea44`), so a fight costs its naming's rise (d17) without further engine work.

Per §7, DB-C's delta round for H-m1 (and any access-check change) runs on Opus.

## Outcomes (3 Dec, minors fix round)

| # | Outcome |
|---|---|
| H-m4 | Fixed on the design's side (`onConfirm` runs in the browser, design §3.4): the validator now counts a `doom_add` in a deduction `confirm_action.onConfirm` as client-run, so DB18 errors on the overlap, and DB10's verdict-time sums skip it. Three tests in `validator-doom.test.mjs` |
| H-m1 | `doomEffects` is now every issued effect the browser has not marked run (`doom_pending_effects`), and a verdict repeat sets the doom view. Two tests in `doom_routes_test.rb` (a "done" retry; a verdict repeat after a crossing) |
| H-m2 | The browser samples its pause state each second (`pauseWatchMs`): entering a pause sends one tick (closes the counted interval), leaving it sends `{ resume: true }`, which the server counts as gap 0 (`DoomModel.tick(resume:)`, mirrored in `doom-model.js`). Tests in `doom-bar.test.mjs`, `doom-model.test.mjs`, `doom_model_test.rb`, `doom_routes_test.rb` |
| H-m5 | The bar's live region speaks only quiet entries; loud rises and marks are spoken by their toasts. Tests updated and extended in `doom-bar-ui.test.mjs` |
| H-m6 | The button has `aria-describedby` pointing at a visually hidden span (`.doom-sr`) holding the meter's value text. Test added |
| H-m7 | `applyAnswer` flushes the pending rises before a mark's toast. Test: cause first, then mark |
| H-n6 | DT1's row in the design now excludes `eh_lodge` as well as the showcase |
| H-n1 | A folded toast collapses a repeated reason ("Wrong call. (x2)"). Test |
| H-n2 | `replayLost` queues at most 20 per source. Test |
| H-n3 | `request()` in `deduction-runtime.js` applies server writes when the answer has `doom`. Test in `social-deduction-runtime.test.mjs` |
| H-n4 | The UI appends `?v=<assetsVersion>` to the stylesheet link (not through the layout: DT6 keeps `show.html.erb` free of the sheet). Test |
| H-n5, H-n7 | Left: H-n5 needs a stored baseline (a test-design choice), H-n7 is DB-F/DB-I's briefing text |
| H-m3 | Accepted; the walkthrough note is another agent's |

Proof: doom-bar, doom-bar-ui, doom-model, validator-doom, inklint, social-deduction-runtime JS files pass; Rails `doom_routes_test.rb`, `doom_model_test.rb` and the deduction controller, model and lib files: 301 runs, 5512 assertions, 0 failures; rubocop clean.
