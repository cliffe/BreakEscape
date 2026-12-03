# Doom bar: design (owner decision lodge d7=b)

Status: **design only, nothing built. Rev 2** (2026-12-03), fixing review R1 (`reviews/DOOM_R1.md`). Rev 1 was
`7f8e0e192`. For the deduction build (worktree `/data/be-deduction`, branch `build/deduction`). Line numbers
were read at `3ea2caeb1` plus the tree's staged and unstaged edits on that day; re-read before building.
Two questions remain for the owner (§8: Q7 sound and art, Q12 when the bar first appears); everything else
is settled here.

**What changed in rev 2.** Drift is now capped on its own rise (`until - start`), so a wrong call never eats
earned drift (M1). Every answer that moves the level carries the bar's view and any new threshold effects,
through the one sink every route already uses (`add_server_writes_to_answer!` and the browser's
`applyServerWrites`), so a wrong call crossing a mark works with no drift ticker (M2). Effects use the real
deduction contract: a browser-written `doom_ran:<token>` global, mark then run, pruned by the server; the
`doom/ran` route and the `ran` list are gone (M3). The server action runner is extracted with a record getter,
so a doom-only mission never gains a deduction record, and the sticky `mission_failed` reads either record
(M4). A threshold's own `set_global` keys and `complete_task` targets are server-owned (M5). The bar has an
exact place: top centre with the timer moved under it on wide screens, a strip under the objectives pill on
phones, and a measured fall-back to the strip whenever the top slot would touch anything (M6). The showcase
uses only actions that exist: its first mark opens a gate instead of closing a door (M7). The drift tick runs
on the narrow sync row and reads a memo, loading the scenario only on a crossing (M8). The top threshold is a
declinable offer, never a forced close, and "G10 closed" is withdrawn (M9). `statsWhen` is not in v1: v1
offers pre-placed hidden variants, and the optional DB-J says what the hook needs (m2). All 13 minors are
folded in (§9 maps each finding to its section). Q1 to Q11 are settled (§8).

**The owner's request (lodge d7=b, verbatim):**
> A rising tide or "doom" level can be shown as a progress bar in the HUD, potentially with various trigger
> points (shown on the bar), various actions in the missions can hasten the tide/doom (such as a wrong call on
> cultists), there could be a very slow real-time progression configured per mission.

Related answers (`missions/EH_LODGE_OWNER_ANSWERS_2026-12-02.md:15-22`, BE0's reading `:30-34`;
`SIGNOFF_ANSWERS_2026-12-02.md`):
- **d4:** being wrong is worse than being right; a player who just guesses reaches the end faster but is
  weaker for the finale.
- **d17:** a fight can start at any time; starting one is in effect naming that NPC, with its consequences
  ("progressing doom, etc").
- **d19 (a):** keep it so: a vouched cultist raises the tide but **does not count toward the forced close**
  (the question as put, lodge rev 6 `EH_LODGE_PLAN.md` at `ee404b59f`, l.1252-1257).
- **S5:** stakes feed the end game as server-backed globals that gates, encounters and ink can read; in
  Eldritch Hacker a wrong call hastens and strengthens the end game.

**In one paragraph.** A scenario opts in with a top-level `doom` block. The server owns the level: the start
value, plus the authored rises (each a named `source` with a fixed amount, applied a bounded number of times),
plus a slow drift computed from server-measured play time and capped on its own. The browser shows it as a
labelled bar at the top of the HUD with a marker for each threshold. When the level reaches a threshold the
server latches it, writes `doom_threshold_<id>`, runs its server actions and issues its browser effects once;
it writes `doom_level` on every change. Those globals, and every `set_global` a threshold runs, are read-only
to a browser sync, so ink, door gates, timers, encounters and the finale can read them as ordinary globals.
A scenario without `doom` is untouched on the client, the server and the validator. It is not lodge-only:
SAFETYNET can use the same block as an "Exposure" meter or a time-pressure meter.

## 0. What the engine has today (research, file:line)

### 0.1 The HUD and existing meters

- **No top-bar container.** Each top piece is `position: fixed` on its own: the objectives panel at
  `top: 14px; left: 20px`, 280 px wide, z-index 1300 (`css/objectives.css:5-14`; 240 px between 769 and
  1100 px wide, `:414-419`); the timer box centred at `top: 20px; left: 50%; translateX(-50%)`, z-index 1040
  (`css/hud.css:500-521`); the music button at `top: 14px; right: 14px`, 58 px wide, z-index 1010
  (`css/music-widget.css:6-16`); `#toggle-buttons-container` bottom-right (`css/panels.css:470-478`). All of
  them take `zoom: var(--hud-zoom)` from one list (`css/hud.css:8-24`; the value is set in `main.js:343-345`).
- **HUD lanes** (`ui/hud-lanes.js`): the layout is measured, not flowed. `TOP_BAR` (`:459`) lists the top
  pieces; `measureHud` (`:481-516`) takes the lowest bottom of the shown ones as `topBarBottom` and skips an
  absent or hidden one (`shownRect`, `:466-473`). Compact means narrower than 900 px or 500 px tall or less
  (`:87-93`); in compact the lanes write `--hud-pill-room` (the objectives pill's width up to the menu
  buttons, `:1047-1056`) and toggle `body.hud-compact` (`:1058-1061`). A MutationObserver on `body` picks up
  new nodes (`:1217-1224`), so an absent `#doom-bar` changes nothing.
- **Health** (`ui/health-ui.js:48-53`, `:112-113`): the one accessible meter, `role="meter"` with
  `aria-valuemin/max/now`.
- **The scenario timer** (`ui/scenario-timer.js:24-137`): a countdown box, amber under 5 minutes, red under 1.
  A countdown, not a level; nothing can hasten it.
- **Toasts and sounds.** `systems/notifications.js` (the notify lane; toasts hold while a panel is open,
  `shouldHoldNotification`, `:23-25`); `systems/ui-sounds.js:60-100` (`playUISound`). Reduced motion is
  honoured case by case (`apply-actions.js:624` `lighting_dip`).

### 0.2 Globals and their server sync

- **Writing.** `systems/global-writer.js:146` `writeGlobal`; ink sees only declared globals
  (`systems/npc-conversation-state.js:157`).
- **Server merge.** `game.rb:967-1011` `merge_global_variables!`: drops `SERVER_OWNED_GLOBAL_NAMES`
  (`:3388`), treats as read-only the union of imported, worn, credit and deduction names (`:976-978`), logs
  and ignores a changed client value; `mission_failed` is sticky once `player_state['deduction']
  ['missionFailed']` is true (`:979-982`). `server_owned_global_name?` (`:204-209`) is the same union and
  drives server-checked gates (`gate_splits?`, `:295-300`).
- **Memos on the narrow row.** The read-only names are memoised in `player_state` at creation so a sync never
  loads `scenario_data`: `serverCreditGlobals` (`:364-380`), `serverCompletedOnly` (`:409-422`, which already
  folds in the case's tasks, `:443`), `serverDeductionGlobals` (only for a case, `:8352-8360`;
  `deduction_case.rb:345-353`). The deduction memo holds the fixed globals and **every `set_global` key of
  the case's lists** (`deduction_case.rb:318-330`), and its `complete_task` targets go to
  `serverCompletedOnly` (`:331-341`).
- **Server writes reach the browser** on the answer that made them: `write_server_globals!`
  (`wearables.rb:136-140`) records the names in `server_write_record` (`game.rb:219-226`);
  `add_server_writes_to_answer!` (`game.rb:258-269`) adds `serverGlobals`, `serverCompletedTasks` and
  `serverMissionConcluded`. It is called by the sync answers (`games_controller.rb:990`, `:999`), the door
  unlock (`:1363`), the container, item and flag answers in a case (`:1427`, `:1530`, `:1920`, `:2654`) and
  the deduction routes (`:2030`, `:2796`). The browser applies them in **one place**,
  `StateSync#applyServerWrites` (`state-sync.js:372-410`), called from `api-client.js:129-131` and
  `:190-192`, `deduction-runtime.js:239-241`, `inventory.js:909`, the flag station (`:939`), the sync
  (`state-sync.js:1014`, `:1108`) and the lock step (`lock-step.js:82`). Each call passes the request's
  `clientTs`, and a late answer cannot overwrite a newer value (`state-sync.js:380-383`).
- **Conditions.** One grammar on both sides: `utils/global-condition.js:123` and
  `lib/break_escape/action_condition.rb:20-40`, so `globalVars.doom_level >= 50` reads alike.

### 0.3 Timers and game time

- **GameClock** (`systems/game-clock.js:1-22`): wall time since start minus time the page was closed; saved as
  `savedScenarioClock` (`games_controller.rb:430`).
- **The server's copy** (`game.rb:6525-6581` `merge_scenario_clock!`) only grows, but every number is
  client-reported; the server's own estimate is `ops_log_elapsed_ms` (`ops_log.rb:421`), capped at 5 minutes
  (`CLOCK_ESTIMATE_CAP_MS`, `:44`). The one server clock is `OpsLog.clock` (`ops_log.rb:110-116`; `Time.now`,
  so `travel_to` moves it in tests).
- **Sync cadence:** every 30 s (`state-sync.js:298`), only when something changed; a clock-only change at most
  every 5 minutes (`state-sync.js:12`, `:738-742`). So the server cannot measure play time from syncs.
- **The narrow sync.** `sync_state` is deliberately off `set_game` and `with_game_lock`: it locks the row and
  loads only `SYNC_STATE_COLUMNS` (`games_controller.rb:885-903`, `:2894`); `scenario_data` is loaded on demand
  with `ensure_scenario_data_loaded!` (`game.rb:456`). Every other route loads the whole row (`set_game`,
  `:2847-2848`) and the locked ones lock it again (`around_action :with_game_lock`, `:119-123`; `:3342-3344`).

### 0.4 Deduction stakes and outcome globals

- **Verdicts** (`deduction_case.rb:356-392`): under `when: "anytime"` the outcome's list runs at once with
  token `v:<s>` (`:375-378`), `wrongCount` grows only on `wrong_guilty` (`:380`), the escalation steps run
  (`:381`, `run_escalation!` `:709-722`). Timing per action: `deduction_timing` (`:692-697`).
- **Under `reveal: "end"`** nothing outcome-based is written before disclosure, except actions timed
  `at: "verdict"` (plan §5.14; invariant 10).
- **Fights.** `player-combat.js:461` emits `npc_attacked:<id>` with `wasFriendly: true` on the first punch; the
  runtime warns once per suspect (`deduction-runtime.js:985-992`) and records a `ko` verdict on a knockout
  (`:979-983`; the sweep `:437-449`). The lodge's EP1 (lodge plan §8.1) makes the first punch the naming.

### 0.5 How actions are applied

- **Browser:** `systems/apply-actions.js:251` `applyActions`; cases from `:274` (`set_global`) to `:816`
  (`lock_screen`). There is **no `lock_door` or `close_door` action**. `unlock_door` (`:349-370`) opens the
  door sprites at once only for `source` `flag_reward` or `deduction_server` (`:359`); `unlock_object`
  skips its POST for `deduction_server` (`:341`). `confirm_action` (`:636-657`), `reveal_hostiles`
  (`:780-790`).
- **Door gates:** `playerMayPassIf` names one global that must be **truthy to let the player pass**
  (`systems/door-gates.js:52-55`, a plain name at `:157`; the server reads the same name, `game.rb:297`). It
  cannot negate or compare.
- **Triggers** (`systems/scenario-triggers.js`): once by default, marked `trig_fired:<id>` (`:17`,
  `:110-111`).
- **Server:** `run_deduction_actions!` (`deduction_case.rb:555-603`) runs `set_global`, `complete_task`,
  `fail_mission` on the server and drops them; `unlock_door`, `unlock_object` run on the server **and** go
  back as an effect; cell grants earn cells (only with a case: `deduction_cell_ids` returns `[]` without one,
  `:43-48`; `earn_cells!` too, `:73-75`); every other action is a client effect. Two branches **create a
  deduction record**: `fail_mission` (`deduction_record!['missionFailed'] = true`, `:576-579`) and the effect
  store (`(deduction_record!['effects'] ||= [])`, `:599-602`; `deduction_record!` creates, `:968-975`). The
  record is re-read per action because a `complete_task` save can replace `player_state`'s hashes (`:563`).
- **The effect contract.** The browser marks an effect run with a **client global** `ded_ran:<token>`
  (`deduction-runtime.js:24`), written through `writeState` (`writeGlobal` then a sync, `:149-153`) **before**
  it runs the actions (`:278-304`): at most once; a reload between mark and run loses the effect, which the
  case accepts. The server filters pending effects on that global (`deduction_pending_effects`, `:136-141`;
  `deduction_effects_for`, `:936-939`) and drops marked ones on every deduction request
  (`prune_deduction_effects!`, `:941-952`). `deduction_ran?`/`deduction_mark_ran!` (`:605-612`) are something
  else: the server's own *issued-once* guard on a token (`:377`, `:100-105`, `:533-545`, `:717-719`).

### 0.6 Hostile NPCs

- `behavior.hostile` numbers (`npc-hostile.js:44`, `HOSTILE_STAT_KEYS`: `attackDamage`, `maxHP`,
  `attackCooldown`, `attackRange`) are read through `configuredHostileStats` (`:51-59`) from the behaviour's
  parsed config. `parseConfig` **rebuilds** `hostile` from a fixed key list (`npc-behavior.js:705`,
  `:735-750`), so an unknown key never reaches `npc-hostile.js`. The stats are applied at turn-hostile
  (`:265`, `:270`) and **again on restore** (`applyRestoredStats` `:232-236`, `announceRestoredHostile`
  `:246-252`). There is no boss system: "boss" is the `guarded (boss)` fight style
  (`systems/fight-styles.js:7`). A stronger foe today is a pre-placed hidden variant revealed by a condition
  (plan §3.9, §5.7).

### 0.7 Save, reload, reset

- Bootstrap: `filtered_scenario_for_bootstrap` (`game.rb:2659`) deep-copies the whole scenario and strips it
  in place, the case through `apply_deduction_public_view!` (`:2774`); the `scenario` route serves that body
  (`games_controller.rb:342`). Saved pieces ride as `saved*` keys (`:415-440`), the case's as
  `deduction_bootstrap_keys` (`:524`).
- `reset_player_state!` (`game.rb:129-147`) keeps a few keys and calls `initialize_player_state` (`:139`,
  `:8273`), which seeds the memos; `new_session` makes a new row the same way.

## 1. Player experience

### 1.1 What it looks like and where it sits (M6)

A slim labelled bar: the label left ("Tide", "Exposure"), the track, a short readout right. Its box is
**240 x 26 CSS px** (2 px border, 4 px padding, a 14 px track), on the shared `zoom: var(--hud-zoom)` (its
selector joins the list at `css/hud.css:8-24`, in the doom stylesheet, not by editing that list). Two layouts,
chosen by the UI and re-chosen on every HUD relayout:

- **Top slot (wide screens: not `body.hud-compact`).** `position: fixed; top: 14px; left: 50%;
  transform: translateX(-50%)` (the timer's own centring, so the two stack on one axis), z-index **1030**
  (under the timer's 1040 and the objectives' 1300). When the bar is in the top slot the UI adds
  `body.has-doom-top`, and one rule in the doom stylesheet moves the timer under it:
  `body.has-doom-top #scenario-timer-display { top: 46px; }` (14 + 26 + 6). The class is added only by the
  installer, so without `doom` the timer never moves (D3). **Measured fall-back:** after placing, the UI
  checks the bar's rect against the shown rects of `.objectives-panel` and `#music-widget-btn-anchor`
  (`shownRect`, as `measureHud` does) with 8 px of clearance; if it touches either (a high `--hud-zoom` just
  above 900 px wide, where the objectives reach 260 x zoom px), it takes the strip layout instead. So no width
  overlaps: either the top slot is clear, or the strip is used.
- **Strip (compact, or the fall-back).** `left: 8px; right: 8px` (zoomed), 22 px tall with the label and
  readout inside the track. Its `top` is set by the UI to 4 px below the lowest bottom of the objectives
  pill, the timer box and the music button (their shown rects). z-index 1030, so the objectives sheet (1300)
  covers it while open. The timer does not move in this layout.
- **The lanes.** `#doom-bar` joins `TOP_BAR` (`hud-lanes.js:459`), so `topBarBottom` (and the notify lane)
  sits under whichever layout is shown. The bar's own place depends only on the objectives, the timer and the
  music button, never on `topBarBottom`, so there is no measuring loop. Without the bar, `shownRect(null)` is
  `null` and the lanes are unchanged (D5).
- **Proof (DT4):** a recorded HUD at 900x600, 1100x700, 1280x720, 1920x1080 and 390x844, with the timer
  shown and hidden, at `--hud-zoom` 1 and 2: zero rect intersections between `#doom-bar` and the objectives
  panel, the timer and the music button, and the timer's top unchanged when `doom` is absent.

The rest is as rev 1:
- **The readout is words or a number the mission chooses** (`display`, §2.1): a percentage, a value with a
  unit ("2 ft") or the band's name ("Rising"). Never a countdown.
- **Style** from a short list (`plain`, `tide`, `doom`, `exposure`), as CSS custom properties under the bar's
  root class, light and dark. v1 builds `plain` and `tide`.
- **The card** (activate the bar's button): label, readout, the mission's one-line description, each
  threshold with its label and passed state, the last three rises with their reasons. Closes on Escape, a
  second activation or a tap outside.
- **Collapsed form** (Q9): a pill (icon and readout), from the card or the Display menu. Never hidden.

### 1.2 Threshold markers

- A notch at each threshold's level with a small shape above it (diamond by default; `bell`, `skull`, `door`,
  `eye`, `wave`, `alarm`). A passed marker changes shape (outline to filled, with a tick) as well as colour.
- Hover or focus shows the label ("50: the circle stirs"). With `hideLabelsUntilNear` the label reads "?"
  until the level is within 15 % of `max` below it (Q10).
- At most six markers (DB13 ⚠️); two closer than 4 % of `max` warn.

### 1.3 How a rise feels

**Fun pressure, not cheap stress**: the player always knows what raised the level and what the next mark
means, and nothing nags.

| What happened | Bar | Sound | Toast (notify lane) | Screen reader |
|---|---|---|---|---|
| **Drift** | the fill creeps; no pulse | none | none | none (the value is there on focus) |
| **A rise** (a source) | the fill grows over about 0.6 s, the edge glows once, "+N" for 2 s | `playUISound('alert')`, quieter (Q7) | "**The tide rises.** <reason>", unless the source has `toast: false` | the same text, polite |
| **A threshold passed** | the marker fills with a tick and pulses once; the bar shakes 2 px once | the same swell | "**<threshold label>**" plus the threshold's `toast` line; **always shown**, also when drift crossed it | the toast text, polite |
| **A fall** (Q1) | the fill shrinks over 0.6 s; "−N" | `confirm` | "**The tide slackens.** <reason>" (unless `toast: false`) | polite |

- **`toast: false` per source (m9):** the bar pulses and the live region speaks, but no toast. For a
  SAFETYNET "Exposure" meter with many small sources. Threshold toasts are never suppressed.
- No flashing red, no ticking, no heartbeat. **Reduced motion** (`prefers-reduced-motion: reduce`): no glow,
  pulse or shake; the fill jumps.
- Rises within 1.5 s share one toast with both reasons and the summed amount.
- Toasts wait for a chat or minigame to close (the notify lane's hold rule); the bar updates at once.

### 1.4 Accessibility (m1)

- The bar is a `<button id="doom-bar" aria-expanded="false" aria-controls="doom-card">` whose accessible name
  is "<label>: <readout>, details" ("Tide: 2 ft, details"). The meter is a **child** `<div role="meter">`
  with `aria-label` the mission's `label`, `aria-valuemin="0"`, `aria-valuemax` = `max`, `aria-valuenow` the
  level, and `aria-valuetext` the readout plus the next mark ("Tide: 2 ft. Next: the circle stirs at 3 ft."),
  the `health-ui.js:48-53` pattern. No element has two roles.
- Rises and passed thresholds are announced in one polite live region; drift never.
- Every marker has a text label (DB11 ❌); the passed state is a shape change too.
- Contrast: fill against track 3:1; readout 4.5:1, both themes. UK English in engine strings.

### 1.5 Engine-owned strings

`systems/doom-strings.js`, overridable per mission through `doom.strings`: `riseTitle` ("{label} rises"),
`fallTitle` ("{label} falls"), `passedTitle` ("{threshold}"), `cardNext` ("Next: {threshold} at {at}"),
`cardPassed` ("Passed"), `cardRecent` ("Recent"), `collapsed` ("{label}: {readout}"), `buttonName`
("{label}: {readout}, details").

## 2. Data model (scenario JSON)

### 2.1 The top-level `doom` block

```jsonc
"doom": {
  "label": "Tide",
  "description": "The tide is rising in the undercroft. Mistakes bring it in sooner.",
  "style": "tide",                       // plain | tide | doom | exposure (default plain)
  "icon": "wave",
  "max": 100,                            // positive integer, at most 1000; the level is an integer 0..max
  "start": 10,                           // integer, 0 <= start < max (default 0)
  "showWhen": "eh_briefing_done",        // optional (Q12): the bar draws once this global is true; default shown
  "display": { "format": "unit", "unit": " ft", "scale": 0.05, "decimals": 0 },
                                         // percent (default) | value | unit | band (+ "bands": [{ "from": 0, "label": "..." }])
  "drift": {                             // optional: the slow real-time rise
    "perMinute": 0.5,                    // level units per minute of counted play (fractions allowed)
    "from": "eh_briefing_done",          // optional: drift counts only once this global is true (default: game start)
    "until": 40,                         // optional: drift's own rise never exceeds until - start (M1; default max)
    "pauseIn": ["vm"]                    // optional: "vm", "conversation", "minigame"; default ["vm"] (Q2)
  },
  "driftBelowMarks": true,               // optional: the author promises patience alone never reaches a mark (DB17)
  "expectMinutes": 45,                   // optional: the author's play length for DB5 (default 45)
  "sources": {
    "wrong_call": { "amount": 15, "reason": "Wrong call: the circle was warned", "repeat": 3 },
    "right_call": { "amount": 5,  "reason": "Word gets round that someone is asking", "repeat": 6 },
    "vouched":    { "amount": 10, "reason": "You vouched for a cultist", "repeat": 3 },
    "bell_rung":  { "amount": 8,  "reason": "You rang the tide bell" },
    "ward_lit":   { "amount": -10, "reason": "The ward lamp holds the water back", "toast": false }
  },
  "thresholds": [
    { "id": "steps", "at": 40, "label": "The lower steps flood", "icon": "wave",
      "toast": "Handler: \"The water's on the vestry stairs.\"",
      "actions": [ { "type": "set_global", "key": "eh_stairs_wet", "value": true } ] },
    { "id": "robes", "at": 70, "label": "The robed figures gather", "icon": "eye",
      "actions": [ { "type": "reveal_hostiles", "npcs": ["robe_1", "robe_2"] } ] },
    { "id": "rite",  "at": 100, "label": "The rite begins", "icon": "skull",
      "actions": [ { "type": "confirm_action", "text": "The water's in the undercroft. Go down now?",
                     "confirmLabel": "Go", "cancelLabel": "Not yet",
                     "onConfirm": [ { "type": "verdict_close" } ] } ] }
  ],
  "strings": { "riseTitle": "The tide rises" }
}
```

Rules (validator, §6):
- `at` an integer with `start < at <= max`; ids `^[a-z][a-z0-9_]{0,31}$`, unique; ascending `at`.
- A source's `amount` a non-zero integer with `|amount| <= max`; `repeat` 1..20 (default 1); `toast` boolean
  (default true).
- `drift.until` an integer in `start..max`; `pauseIn` values from the list.
- Threshold `actions` may hold only: `set_global`, `complete_task`, `unlock_door`, `unlock_object`,
  `fail_mission`, `hint`, `emit_event`, `lighting_dip`, `tint_objects`, `reveal_hostiles`, `start_patrol`,
  `resume_patrol`, `confirm_action` (whose `onConfirm` follows the same list plus `verdict_close` and
  `show_end_screen`), `show_end_screen`. Banned: `give_item` (DL14), `doom_add` (no chains), `grant_fact`,
  `grant_facts`, `deduction_tamper`, `verdict`, `lose_ally` (M4; the bar grants, fades and judges nothing,
  matching the lodge's condition 16, `EH_LODGE_PLAN.md:635`). DB9.

**Why `sources` and not an inline amount.** A rise from a client-run list reaches the server as a request,
and the server must not take an amount from the browser. With named sources the browser says only which
authored rise happened; the server looks up amount and limit. It also puts a mission's whole balance in one
table. (Rejected alternative: inline amounts indexed by path; the path becomes a fragile API.)

### 2.2 The action

```jsonc
{ "type": "doom_add", "source": "bell_rung" }
```

- One required key, `source`. `condition` works as on every action.
- **In a client-run list** (`triggers`, `timers`, `eventMappings`, `triggerOnInteract`, `onConfirm`, a
  minigame's list): the browser case queues `POST doom/add { source, n }` (§3.6, m4) and does nothing else;
  the bar moves when the answer lands.
- **In a server-run list** (any deduction list): the server applies it inside the action runner (a
  `when 'doom_add'` branch, no client effect), so a wrong call's rise needs no browser request.
- **Ink tag** `#doom_add:<source>`: a new case in the tag switch (`minigames/helpers/chat-helpers.js:98`),
  calling the same browser path; inert without `doom` (a console warning, DT11).
- Without a `doom` block the action and the tag are no-ops with a warning; the validator refuses them (DB3).

### 2.3 Wiring to deduction outcomes (d4, d19, S5) (M9)

```jsonc
"stakes": {
  "onWrongGuilty":  [ { "type": "doom_add", "source": "wrong_call" } ],
  "onMissedGuilty": [ { "type": "doom_add", "source": "vouched" } ],
  "onRightGuilty":  [ { "type": "doom_add", "source": "right_call" } ],
  "onRightClear":   [ { "type": "doom_add", "source": "right_call" } ]
}
```

- **d4:** every naming moves the level a little, a wrong one much more, and the finale reads the level. DB15
  warns when a wrong outcome's amount is not larger than a right one's.
- **d19 (a):** vouching for a cultist **raises the tide** (it is a visible cost), and **nothing forces the
  close**. The top threshold (`rite` above) **offers** the close inside a warned `confirm_action` with
  "Not yet"; declining leaves the case open. A threshold latches and runs once, so the bar does not offer
  again: **the mission must keep another close route** (in the lodge, the handler's hub, lodge plan §8.2).
  DB16 makes that a rule. The deduction escalation still counts only `wrong_guilty`
  (`deduction_case.rb:380`); a mission that keeps an escalation step with a forced close keeps d19 (a) by
  construction, because vouches never raise `wrongCount`. Rev 1's "G10 is closed" is withdrawn: the bar
  carries the vouch's cost, not a forced close.
- **Timing:** under `reveal: "now"` the outcome lists run at the verdict, so the bar moves at once, which is
  fine because the outcome is shown anyway (§2.5 for `reveal: "end"`).

### 2.4 Wiring to the fight start (d17)

- **The naming does it.** The verdict the fight makes goes through the server and its outcome list carries the
  `doom_add`: one rise per naming, never doubled. Today the naming is the knockout's `ko` verdict
  (`deduction-runtime.js:979-983`), so an abandoned fight costs nothing until the lodge's EP1 (lodge plan
  §8.1) makes the first punch the naming; the bar needs no change when EP1 lands.
- **A fight outside a case:** a trigger on `npc_attacked:<id>` with `"where": { "wasFriendly": true }`
  (`player-combat.js:461`; the `where` filter, `scenario-triggers.js:22-29`) runs `doom_add`.

### 2.5 Rules from the deduction plan

- **No hidden truth.** Under `reveal: "end"`, a `doom_add` whose amount differs between twin outcome lists of
  one verdict value runs at the close (`deduction_timing`, `deduction_case.rb:692-697`). Timed
  `at: "verdict"`, it would give the outcome away: **DB10 is ❌** unless the action says
  `"revealsOutcome": true` (then ⚠️), as S7 makes truth leaks errors elsewhere (DL32) (m5).
- **Parity** (plan §3.9): the doom globals count acts, not truth; a per-suspect list adding doom on one
  outcome and not its twin is a DL32(d)-style leak under `reveal: "end"`, also DB10.
- **Thresholds in a case** may offer `verdict_close` or reveal foes, under the DL12-style warned rule (DB16).

### 2.6 Alternatives considered for the block's shape

| Option | For | Against | Verdict |
|---|---|---|---|
| **A. Top-level `doom`** | one switch; any mission; one key | a new top-level key | **Chosen** |
| B. `social.deduction.doom` | beside the stakes | missions without a case could not use it | No |
| C. Several meters (`meters[]`) | exposure and tide together | two bars in the top slot; doubles every test | Not v1 (Q11); `doom` can become `meters[0]` later |
| D. A global plus `textVariants` | no engine work | no bar, no drift, no latch, forgeable | What d7=b replaces |

## 3. Server role

### 3.1 Who owns the value (M1)

**The server.** The browser never computes, writes or decides the level or a crossing.

The record `player_state['doom']` is seeded by `initialize_player_state` (beside the deduction memo,
`game.rb:8352-8360`) only when `scenario_data['doom']` is a Hash, so `reset_player_state!` and `new_session`
reseed it (m6). It is never accepted from a sync body.

| Key | Value | Bound |
|---|---|---|
| `added` | sum of applied source amounts (integer, may be negative) | `start + added` clamped to `0..max` at each apply |
| `applied` | `{ source_id => count }` | one key per declared source, each `<= repeat` |
| `recent` | the last three `{ source, amount, reason, level }` | 3 (reason copied at apply, so the card needs no scenario read) |
| `activeMs` | server-measured play time counting toward drift (§3.3) | `<= MAX_SCENARIO_CLOCK_ELAPSED_MS` |
| `lastTickAt` | `OpsLog.clock` ms of the last counted tick | one integer |
| `driftFromMs` | `activeMs` when `drift.from` was first seen true (absent until then) | one integer |
| `crossed` | threshold ids passed, in order; **the issued-once guard** | `<= 6` |
| `effects` | issued client effects not yet marked run: `[{ token: "doom:<id>", actions }]` | one per threshold |
| `missionFailed` | true once a threshold's server `fail_mission` ran (M4) | boolean |

No `ran` list (M3). Nothing grows with play time.

**The level**, derived, never stored on its own (M1):

```
driftMs = max(0, activeMs - driftFromMs)              (0 until drift.from is seen; 0 without drift)
drift   = min(floor(perMinute * driftMs / 60000), until - start)      (until defaults to max)
level   = clamp(start + added + drift, 0, max)
```

Drift is capped on **its own** contribution, so rises and falls never change how much drift has earned:
with `start 0`, `until 25`, drift at 20 and a wrong call of +30, the level is 50 (rev 1 gave 30). Drift alone
is monotonic, and a fall is a real fall (drift does not refill it beyond its own cap). The lodge's
"never above 35 by itself" with `start: 20` is exactly `until: 35` here. DB-A adds this example and a
fall-under-drift case to the vectors.

### 3.2 What is gated, and what a forged client can do

| A client could try to | Result | Why |
|---|---|---|
| write `doom_level`, `doom_threshold_<id>` or a threshold's server `set_global` in a sync | ignored, logged | all in the read-only union (§3.5) |
| send a made-up amount | impossible | `doom/add` takes only `{ source, n }` |
| apply a source more often than authored | refused (`reason: "used"`) | `applied[source] < repeat`, under the row lock |
| apply a source that only deduction lists name | refused (`reason: "server"`) | `serverOnly` in the memo (§3.5) |
| apply a negative source early | **possible**, once per `repeat` | no server can time a client-run list; DB4 ⚠️ on a fall in a client-run list |
| skip a client-run rise | possible | as any trigger; rises that matter to the case are server-run |
| stop its own drift (block ticks, report a VM) | possible, slows only itself | the pause signals and visibility are client-reported |
| speed the drift (spam ticks) | no effect | each tick adds at most the server time since the last, capped at the 90 s grace |
| pass a threshold without its level | impossible | crossings come only from the server's level |
| run a threshold's server actions twice | no | `crossed` is checked under the lock |
| run a threshold's client effect twice | no (at most once) | the browser marks `doom_ran:<token>` before running, as the case does (§3.4) |

**Threat model in one line (m13):** a client can always stop its own drift and can skip its own client-run
rises; it can never inflate drift, forge an amount, cross a mark, or write a doom global. Time is only
`OpsLog.clock` (one clock per app host; skew matters only if two hosts serve one game in turn, and the
90 s grace bounds the error).

### 3.3 Drift: server time, on the narrow row (M8, Q2)

- **The ticker.** Only a scenario with `drift` starts it. While the page is visible and none of the
  `pauseIn` conditions holds, the browser sends `POST doom/tick` every 60 s with an empty body. The pause
  signals: `vm` = `isVmContextActive()` (`systems/vm-context-pause.js:36-45`); `conversation` = the current
  minigame is a person or phone chat; `minigame` = any other open minigame (both read
  `window.MinigameFramework.currentMinigame`, as `vm-context-pause.js:38-40` does).
- **The server counts the gap, not the tick:** `gap = OpsLog.clock - lastTickAt`; a gap up to 90 s is added
  to `activeMs`, a longer one adds nothing; `lastTickAt` = now. A reload, a night away, a hidden tab or a
  paused spell adds nothing beyond the grace; two tabs ticking in turn add wall time once (each gap is
  measured from the last tick of either).
- **Sanity cap:** `activeMs` never exceeds the saved `scenarioClock.elapsedMs` plus 5 minutes
  (`ops_log.rb:44`), both in `player_state`.
- **The narrow row.** `doom/tick` is off `set_game` and `with_game_lock`, like `sync_state`: it locks the row
  with `Game.lock.select(*SYNC_STATE_COLUMNS).find` (`games_controller.rb:903`, `:2894`), authorises as show,
  applies `sync_format_refusal` (`:2938`), and reads everything from `player_state`: the record and the memo
  `player_state['serverDoom']` (§3.5), which holds `start`, `max`, the drift config (`perMinute`, `until`,
  `from`, and `fromDefault`, the declared default of the `from` global) and each threshold's `[id, at]`. So
  `drift.from` is read from `player_state['globalVariables']` with `fromDefault` as the fall-back, never
  through `global_variable_value` (which reads `scenario_data`, `game.rb:1018-1024`). **Only a tick that
  crosses a threshold** calls `ensure_scenario_data_loaded!` (`game.rb:456`) to read that threshold's
  actions. It saves (`save!(validate: false)`, as `sync_state`) only when `activeMs` or the level changed,
  and answers `204` unless the level or a crossing changed.
- **Why a route and not the sync.** The sync sends only on change, and a clock-only change at most every
  5 minutes (`state-sync.js:12`, `:738-742`); riding it would either jump the bar in 5-minute steps or force a
  full sync body every minute. The tick is one empty request a minute, only in a drift scenario, on the same
  narrow row. Kept.

### 3.4 Thresholds run once; effects use the case's contract (M2, M3, M4)

On every change of the level (a source applied, a tick that added drift, a deduction list's `doom_add`), the
server walks the thresholds in `at` order and, for each with `at <= level` not in `crossed`:

1. appends the id to `crossed` (the issued-once guard; latched, a fall does not un-cross);
2. writes `doom_threshold_<id> = true` with `write_server_globals!`;
3. runs the threshold's list through the **shared server action runner** (below) with token `doom:<id>`:
   `set_global`, `complete_task`, `fail_mission` run on the server only; `unlock_door`, `unlock_object` run on
   the server and also go back as an effect; everything else (`reveal_hostiles`, `confirm_action`, `hint`,
   `lighting_dip`) is a client effect `{ token: "doom:<id>", actions, toast? }` appended to the doom record's
   `effects` (a threshold with a `toast` and no client action still issues an effect with empty `actions`,
   so its toast text, withheld from the bootstrap, reaches the browser once);
4. marks the request as doom-touched (`server_write_record[:doom] = true`) and records `doom_level`.

**Delivery (M2).** `add_server_writes_to_answer!` (`game.rb:258-269`) gains one branch: when
`server_write_record[:doom]` is set, it adds `doom: { level, crossed, recent, applied? }` and
`doomEffects: <the effects issued in this request>`. Every route that can move the level already calls it:
the deduction routes (`games_controller.rb:2796`, `:2030`), the case's door, container, item and flag answers
(`:1363`, `:1427`, `:1530`, `:1920`, `:2654`, which run `onEarn`), and the two doom routes. In the browser,
`StateSync#applyServerWrites` (`state-sync.js:372`) gains one guarded line at its end:
`if (answer?.doom) window.doomBar?.applyAnswer?.(answer, clientTs);`. Every caller listed in §0.2 already
reaches it whenever `serverGlobals` is present, and a level change always writes `doom_level` into
`serverGlobals`. So a wrong call that crosses a mark in a mission **with no drift** runs that mark's effect
from the verdict answer itself; `deduction-runtime.js` needs no change. Without `doom` the server never sets
the flag and the browser line never fires (D5, DT5, DT12).

**Ordering (m3).** `applyAnswer` keeps the highest `clientTs` it has applied and ignores a `doom` view from an
older request (the `applyServerWrites` rule, `state-sync.js:380-383`); effects are never dropped by that rule
(the marks decide).

**The browser runs each effect at most once (M3), exactly as the case does** (`deduction-runtime.js:278-304`):
for each effect whose `doom_ran:<token>` global is not true, write `doom_ran:<token> = true` with
`writeGlobal` and a sync, **then** run the actions with `source: 'deduction_server'` (so `unlock_door` opens
the sprites and `unlock_object` skips its POST, `apply-actions.js:341`, `:359`, with no change there; the name
means "the server already ran this"). Mark then run means at most once; a reload between mark and run loses
that effect, which the case accepts too. The server side: pending effects are those whose `doom_ran:<token>`
is not true in `player_state['globalVariables']`; `prune_doom_effects!` drops the marked ones at the start of
every doom request and every deduction request (beside `prune_deduction_effects!`,
`deduction_case.rb:941-952`), so the record shrinks. `savedDoom.effects` in the bootstrap carries the pending
ones. No `doom/ran` route, no `ran` list. (`deduction_ran?`/`deduction_mark_ran!` are the case's issued-once
guard; the doom bar's is `crossed`.)

**The shared runner (M4).** The server half of `run_deduction_actions!` (`deduction_case.rb:555-603`) is
extracted to `run_server_actions!(actions, token, record:)`, where `record` is a **getter** (a lambda), not a
hash, because a `complete_task` save can replace `player_state`'s hashes mid-list (`:563`):
`-> { deduction_record! }` for the case, `-> { doom_record! }` for the bar. The getter is called only by the
two branches that store: `fail_mission` writes `record.call['missionFailed'] = true` and the effect store
appends to `record.call['effects']`. So a doom-only mission never creates a deduction record. The grant
branches are unchanged and already safe without a case (`deduction_cell_ids` and `earn_cells!` return `[]`,
`:43-48`, `:73-75`), and thresholds may not hold them anyway (DB9). The `doom_add` branch lives in the runner
and is refused when the record is the doom record (no chains). The sticky check in `merge_global_variables!`
(`game.rb:979-982`) reads either record: `player_state.dig('deduction','missionFailed') == true ||
player_state.dig('doom','missionFailed') == true`. Proof: the deduction Rails tests unchanged and green; a new
test that a doom-only threshold `fail_mission` leaves `player_state['deduction']` absent and `mission_failed`
sticky.

Several thresholds crossed at once run in ascending order; the browser shows one toast per threshold.

### 3.5 Read-only globals and the memo (M5)

Seeded in `initialize_player_state` only for a doom scenario (beside `game.rb:8352-8360`):

- **`player_state['serverDoomGlobals']`:** `doom_level`; each `doom_threshold_<id>`; and **every `set_global`
  key at the top level of a threshold's `actions`**. Unioned into `server_owned_global_name?`
  (`game.rb:204-209`) and the read-only list (`:976-978`). A `set_global` inside a threshold's
  `confirm_action.onConfirm` runs in the browser, so it stays client-written; DB8 warns when a gate, a
  server-run condition or `concludeRequires` reads one. Not in `SERVER_OWNED_GLOBAL_NAMES`, so the browser
  still receives them in `serverGlobals`, as the deduction globals.
- **`serverCompletedOnly`** gains every top-level `complete_task` target of the thresholds
  (`completed_only_task_ids_in`, `game.rb:425-445`, gains `doom_task_ids_in` as it gained
  `deduction_task_ids_in` at `:443`).
- **`player_state['serverDoom']`** (M8): `start`, `max`, the drift config with `fromDefault`, the thresholds'
  `[id, at]`, the `serverOnly` source ids (sources named only in deduction lists, from
  `deduction_actions_of_type(config, 'doom_add')`, `deduction_case.rb:314-316`) and each source's
  `[amount, repeat]`. Bounded by authoring.
- Because these names are server-owned, `playerMayPassIf: "doom_threshold_steps"` is a server-checked gate
  (`gate_splits?`, `game.rb:295-300`), and `concludeRequires.globals` can read them. A gate can **open** on a
  threshold; nothing closes one (no `lock_door`, §0.5).

### 3.6 Routes

| Route | Row | Body | Answer |
|---|---|---|---|
| `POST /games/:id/doom/add` | `set_game` + `with_game_lock` (rare; reads the memo, loads `scenario_data` only on a crossing) | `{ source, n }` | `{ applied, reason? }` plus the §3.4 `doom`, `doomEffects`, `serverGlobals` |
| `POST /games/:id/doom/tick` | the narrow locked row (§3.3) | `{}` | `204`, or `{ ok: true }` plus `doom`, `doomEffects`, `serverGlobals` when anything changed |

Both: `authorize @game, :show?`, a fixed parameter slice, `prune_doom_effects!` first, `404 { error: "no doom" }`
without a record. `config/routes.rb` gains two lines beside `:43-48`.

**`n`, the replay guard (m4).** The browser counts each client-run `doom_add` per source in a client global
`doom_sent:<source>` (written and synced before the POST) and sends `n` = that count. The server applies iff
`n > applied[source]` and `applied[source] < repeat`, then adds one. A replay (`n <= applied`) answers
`{ applied: false, reason: "done" }`. At load, the bootstrap's `savedDoom.applied` (client-run sources only)
is compared with each `doom_sent:<source>`, and a missing apply is re-sent once. So a rise queued offline and
a reload before it lands is not lost, though its trigger is already marked `trig_fired:`; and it is never
applied twice. Network failures retry with back-off; a 4xx is final.

### 3.7 Save and reload (m8)

- **Bootstrap strip:** `filtered_scenario_for_bootstrap` (`game.rb:2659`) replaces `filtered['doom']` with
  its public view, beside `apply_deduction_public_view!` (`:2774`): `label`, `description`, `style`, `icon`,
  `max`, `start`, `showWhen`, `display`, `strings`, `drift` as `{ on: true, pauseIn }` only, and
  `thresholds` as `{ id, at, label, icon, hideLabelsUntilNear? }`. **No `sources`, no threshold `actions` or
  `toast` text, no `drift.from`/`until`/`perMinute`.** Toast text travels on the crossing's answer (in its
  effect). The `scenario` route serves the same body (`games_controller.rb:342`), so DT10 checks that body.
- **`savedDoom`** (a `doom_bootstrap_keys` beside `deduction_bootstrap_keys`, `games_controller.rb:524`): the
  client view `{ level, crossed, recent }`, pending `effects`, and `applied` for client-run sources.
- **On load** the bar draws at the saved level with no animation or toast; pending effects run (mark then
  run); missing client-run applies are re-sent; the ticker starts. A threshold passed before is shown passed.
- **Reset and new session** (m6): `reset_player_state!` rebuilds `player_state` and calls
  `initialize_player_state`, which reseeds the record and the memos; `doom_ran:`/`doom_sent:` globals go with
  the wiped globals. DT13 proves it.
- **A game created before the scenario opted in** has no record and a stored scenario without `doom`; it never
  gains the feature.

## 4. Readable by other systems

| Global | Type, default | Written by | Read by |
|---|---|---|---|
| `doom_level` | int, `start` | **server**, on every change | ink, conditions, timers, `eventMappings`, triggers, aims' `unlockCondition`, credits, door gates, `concludeRequires.globals` |
| `doom_threshold_<id>` | bool, false | **server**, latched | the same; the simple gate |
| a threshold's top-level `set_global` key | as declared | **server**, at the crossing | anything |
| `doom_ran:<token>`, `doom_sent:<source>` | client bookkeeping | **browser** | the server (pending effects, replay), never authors (DB8) |

- **Declaration** (DB7): every doom global read anywhere is declared in `globalVariables` (`doom_level` at
  `start`, threshold globals at `false`).
- **Events.** The browser emits `doom_changed` `{ level, previous, source? }` and `doom_threshold:<id>` when an
  answer lands, so a top-level trigger can react (`"on": "doom_threshold:steps"`).
- **Carry-over:** through a mirror global and the existing `exportGlobals`; no new carry code.

### 4.1 Stronger foes: what v1 offers (m2)

**v1 offers pre-placed hidden variants**, which work today with no engine change: author `dreamer_dim` and
`dreamer_risen` with their own `behavior.hostile` numbers (and `fightStyle: "guarded"` for a boss feel,
`fight-styles.js:7`), and reveal one from a threshold's `reveal_hostiles` or an `onClose` row whose
`condition` reads `doom_level`. **`statsWhen` is not in v1.**

The optional **DB-J** would add `behavior.hostile.statsWhen: [{ condition, <HOSTILE_STAT_KEYS> }]` (first
match wins). What it needs, from the code: `parseConfig` must copy the key, since it rebuilds `hostile` from a
fixed list and drops anything else (`npc-behavior.js:735-750`); `configuredHostileStats` (`npc-hostile.js:51-59`)
evaluates it, and it then applies at turn-hostile (`:265`, `:270`) **and on restore** (`:232-236`,
`:246-252`), so a reload mid-fight re-reads the condition. DB-J accepts that (the level rarely falls; a foe
re-read after a rise is the intended effect) and says so in its test; it stores no band. It is a hostile-stats
hook, not a boss system. It reads any global, so it is useful without a doom bar too.

### 4.2 SAFETYNET uses

- **Exposure** (`style: "exposure"`, `display: band`: "Unnoticed", "Noticed", "Suspected", "Burned"; sources
  with `toast: false` for small slips): thresholds reveal patrols (`reveal_hostiles`, `start_patrol`), start a
  timer with `startOnGlobal: doom_threshold_suspected`, or open a guard's gate the other way round (a guard
  who now waves the "contractor" through); drift off. A threshold cannot close a door in v1.
- **Time pressure** (`label: "Exfiltration"`): drift on (`perMinute` so that `max` is about 1.5 times the
  expected play), sources for noisy actions, thresholds that make the end harder.
- Neither needs a case.

## 5. Opt-in: a scenario without `doom` is byte-identical

**The gate.** One switch: a top-level `doom` that is an object. Without it, the browser installer
(`installDoomBar({ scenario, dispatcher })`, called from `core/game.js` beside `:1924-1925`) returns `null`
before any listener, `window` write, DOM node, class on `body`, global write, timer or `import()`. Everything
else is dormant until a scenario names it: the `doom_add` case, the `#doom_add` tag, the
`applyServerWrites` line (it reads `answer.doom`, which the server never sends without a record). Copy
`watchReadinessGlobals`; do not copy `initLighting`'s `window.lightingSystem = null`.

**Invariants**, each checked by the named test:

1. **D1** No switch: no new listener, `window.doomBar` stays `undefined`, no DOM node, no `body` class, no
   interval, no doom request, no global write. (DT2, DT9)
2. **D2** The new modules (`systems/doom-bar.js`, `systems/doom-model.js`, `systems/doom-strings.js`,
   `ui/doom-bar-ui.js`) do nothing at import. (DT3)
3. **D3** The doom CSS is loaded only by the installer, and every selector sits under `.doom-bar`,
   `.doom-card`, `#doom-bar` or `body.has-doom-top` (the timer rule), so no existing screen changes. (DT6)
4. **D4** `doom_add` is a new case with its row in `scripts/action_key_table.json` in the same commit;
   `#doom_add` a new tag. No existing case changes behaviour. (DT1, DT4)
5. **D5** Shared code keeps its behaviour without the new inputs: `TOP_BAR` gains `#doom-bar` and
   `measureHud` skips it when absent; `applyServerWrites`' new line is skipped without `answer.doom`;
   the extracted runner gives the deduction routes the same answers and the same `player_state`. (DT4, DT5,
   DT12)
6. **D6** Server: without `doom`, a byte-identical bootstrap and `player_state` (no record, no
   `serverDoomGlobals` or `serverDoom` memo, unions unchanged, `serverCompletedOnly` unchanged), no `doom`
   key in any answer, both routes `404`. (DT5)
7. **D7** Saved state: nothing written without the switch; with it, a missing record loads as `start`,
   nothing crossed. (DT2, DT5)
8. **D8** Validator: for every scenario without `doom`, `doom_add`, `#doom_add` or `statsWhen`, the
   `--no-graph` output is identical, with and without `--strict-social`. (DT7)
9. **D9** Engine-wide changes are **only** these, each with its proof (m6):
   - `TOP_BAR` gains one selector (`hud-lanes.js:459`): DT4;
   - `applyServerWrites` gains one guarded line (`state-sync.js:372`): DT12;
   - `run_deduction_actions!` extracted to `run_server_actions!` with a record getter
     (`deduction_case.rb:555-603`): the deduction Rails tests unchanged and green, DT5;
   - the `doom_add` branch in that runner (a no-op with a log line without a record): DT5;
   - `add_server_writes_to_answer!` gains the `doom` branch (`game.rb:258-269`): DT5 (no key without doom);
   - `merge_global_variables!`'s read-only union and the sticky check (`game.rb:976-982`): DT5;
   - `server_owned_global_name?` union (`game.rb:204-209`) and `completed_only_task_ids_in` (`:425-445`): DT5;
   - `initialize_player_state` seeding (`game.rb:8352-8360`), so reset reseeds: DT5, DT13;
   - `filtered_scenario_for_bootstrap`'s doom strip (`game.rb:2659`, beside `:2774`) and the `savedDoom`
     key (`games_controller.rb:524`): DT5, DT10;
   - `prune_doom_effects!` beside `prune_deduction_effects!` on the deduction routes: DT5;
   - `config/routes.rb`, two routes: DT5 (404 without doom);
   - the ink tag case (`chat-helpers.js:98`): DT11;
   - `validate_social.rb` calls `Doom.check` beside `:71-75`: DT7;
   - the schema keys (`doom`, the action): DT7, DT8.
   (`npc-behavior.js` and `npc-hostile.js` change only in the optional DB-J, with its own DT4 row.) Any other
   behaviour change for a scenario without `doom` is a defect.
10. **D10** No hidden balance or truth: the bootstrap's and the `scenario` route's `doom` have no `sources`,
    threshold `actions` or `toast`, and no drift numbers; under `reveal: "end"` a verdict answer moves the
    level only by `at: "verdict"` rises (DB10 ❌ unless `revealsOutcome`). (DT10)

**Tests that prove it.**

| Test | Proves | Owner |
|---|---|---|
| DT0 Baseline at the packet's start: validator output for every scenario (`--no-graph --skip-ink`, and with `--strict-social`), the node suite, the doom-free Rails files below, the train check summary | the "before" | DB-A |
| DT1 Grep over `scenarios/` for `doom`, `doom_add`, `#doom_add`, `statsWhen`, `doom_level`, `doom_threshold_`, `doom_ran:`, `doom_sent:`, excluding the showcase: empty | D4 | DB-A, again at DB-G |
| DT2 Node boot, no `doom`: zero listeners, `window` keys, DOM nodes, `body` classes, intervals, fetches and `writeGlobal` calls; the same with a saved game | D1, D7 | DB-D1 |
| DT3 Import every new module in a bare context: no side effects | D2 | DB-D1 |
| DT4 `computeLanes`/`measureHud` equal with and without an absent `#doom-bar`; **the recorded HUD of §1.1 (five sizes, timer on and off, zoom 1 and 2): no intersections, and the timer's top unchanged without `doom`**; the action key table test green | D4, D5, M6 | DB-D2 |
| DT5 Rails: bootstrap and `player_state` byte-identical for `test_simple_success`, m01, sis01 and one deduction fixture; no `doom` key in their sync, door, verdict and finish answers; routes 404; deduction route answers and `player_state` unchanged after the extraction | D5, D6, D7, D9 | DB-C |
| DT6 CSS: not linked by the layout; every selector under the D3 list | D3 | DB-D2 |
| DT7 Corpus diff: DT0's runs repeated; zero changed lines outside the showcase | D8, D9 | DB-E |
| DT8 Full node suite and train check green at the landing hash | D9 | DB-G |
| DT9 Gate pin: `{}`, `{ doom: null }`, `{ doom: [] }` install nothing; `{ doom: { max: 10 } }` installs | D1 | DB-D1 |
| DT10 Rails: the showcase's bootstrap **and `scenario` route body** have no `sources`, threshold `actions`/`toast`, or drift numbers; a `reveal: "end"` fixture with a differing `doom_add` writes no `doom_level` before close | D10 | DB-C |
| DT11 Node: `#doom_add:x` in a chat with no `doom` block does nothing but warn (no request, no global) | D4 | DB-D1 |
| DT12 Node: `applyServerWrites` with an answer lacking `doom` calls nothing new; with `doom` and no `window.doomBar` it does not throw | D5 | DB-D1 |
| DT13 Rails: `reset` and `new_session` on a doom game leave a fresh record (level `start`, nothing crossed, no effects) and the memos reseeded; on a doom-free game no doom keys appear | D6, m7 | DB-C |

**Behaviour tests (feature on):** the model vectors (DB-B), including M1's example (`start 0`, `until 25`,
drift 20, +30 gives 50) and a fall under drift; `doom/add` applies once per `n`, refuses `n <= applied`
("done"), more than `repeat` ("used"), a server-only and an unknown source; a forged sync of `doom_level`, a
threshold global and a threshold's `set_global` key is ignored; a tick after a 10-minute gap adds nothing; two
ticks 60 s apart add 60 s; ten ticks in a second add about one second; **two tabs ticking in alternation add
wall time once** (m7); drift stops at `until - start` of its own; `drift.from` starts drift at the first tick
that sees it, read from the memo's default when the global is unset; **a tick runs on the narrow row and
loads `scenario_data` only on a crossing** (M8: assert `has_attribute?(:scenario_data)` false after a
non-crossing tick); a big rise crosses two thresholds in order, runs each server action once and issues one
effect each; **no-drift scenario: a wrong call crosses a threshold and its effect runs from the verdict answer**
(M2, Node and Rails); a reload with an unmarked effect replays it once, a marked one never; a marked effect is
pruned on the next doom or deduction request; **a doom-only threshold `fail_mission` creates no
`player_state['deduction']` and keeps `mission_failed` sticky** (M4); `doom_threshold_<id>` stays true after
a fall; `playerMayPassIf: "doom_threshold_gallery"` splits the gate; a late tick answer does not overwrite a
newer level (m3); an offline `doom_add` followed by a reload is re-sent and applied once (m4).

## 6. Validator rules (doom lints DB1 to DB19)

New module `scripts/validate_social/doom.rb` (`ValidateSocial::Doom.check(ctx)`), called beside
`Deduction.check` and `Triggers.check`, before the `social` early return (`scripts/validate_social.rb:71-75`).
It returns `[]` at once unless the scenario has a `doom` key, a `doom_add` action, a `#doom_add` tag or a
`statsWhen` key (D8). Prefix `DB`: `DL` ends at DL40 and `X` at X23 (grep of `scripts/validate_social/`,
2026-12-03), and no `DB<n>` id exists outside these planning files. Every ❌ fails the run whatever
`--strict-social` says (`validate_scenario.rb:9149`, `:9812`).

| Id | Level | Rule |
|---|---|---|
| DB1 | ❌ | `doom` is an object; `max` a positive integer at most 1000; `start` in `0..max-1`; `label` 1 to 24 characters; `style`, `display.format` from their lists; `showWhen` a declared global |
| DB2 | ❌ | thresholds: `at` an integer in `start+1..max`; ids unique, matching the pattern; ascending; no two at one level |
| DB3 | ❌ | every `doom_add` (any list, the deduction lists, ink `#doom_add:`) names a declared source; a `doom_add` or `#doom_add` without a `doom` block. **The ink half needs the ink pass, so it is silent under `--skip-ink`** (m11) |
| DB4 | ❌ / ⚠️ | ❌ `amount` not a non-zero integer with `|amount| <= max`, `repeat` outside 1..20, `toast` not boolean; ⚠️ a negative source in a client-run list |
| DB5 | ⚠️ | drift ends the game before the content can: minutes for drift alone to reach the first threshold that ends or offers the end (`(at - start) / perMinute`, only if `at <= until`) is under `expectMinutes` (default 45) |
| DB6 | ⚠️ | drift is not "very slow": `perMinute > max / 30` |
| DB7 | ❌ | a doom global read anywhere and not declared; `doom_level` not declared at `start`; a threshold global not declared `false`; `doom_threshold_<id>` naming no threshold |
| DB8 | ❌ / ⚠️ | ❌ anything but the server writes a server doom global: a `set_global` of `doom_level`, `doom_threshold_*` or a threshold's top-level `set_global` key elsewhere, an ink assignment of one, either in `exportGlobals`' import side; any authored use of `doom_ran:`/`doom_sent:`. ⚠️ a `set_global` inside a threshold's `confirm_action.onConfirm` (client-written) read by a door gate, a server-run condition or `concludeRequires` (M5) |
| DB9 | ❌ | a threshold's `actions` (or its confirm's `onConfirm`) hold a type outside §2.1's list: in particular `give_item`, `doom_add`, `grant_fact`, `grant_facts`, `deduction_tamper`, `verdict`, `lose_ally` (M4, m11); an action key outside `action_key_table.json` |
| DB10 | ❌ / ⚠️ | under `reveal: "end"`, an `at: "verdict"` `doom_add` whose amount differs between twin outcome lists (shared or per-suspect): ❌, or ⚠️ when the action sets `"revealsOutcome": true` (m5) |
| DB11 | ❌ | a threshold with no `label`; `display: band` with no bands or a first band not at 0 |
| DB12 | ⚠️ | a source never used; a threshold nothing can reach (`start + sum(positive amount x repeat) + (until - start) < at`) |
| DB13 | ⚠️ | more than six thresholds; two closer than 4 % of `max` |
| DB14 | ❌ | `drift.perMinute` not a positive number; `drift.until` not an integer in `start..max`; `drift.from` not a declared global; `pauseIn` holding a value outside `vm`, `conversation`, `minigame` |
| DB15 | ⚠️ | d4: a wrong outcome's `doom_add` amount (`onWrongGuilty`, `onMissedGuilty`) not larger than a right one's |
| DB16 | ❌ | a threshold that closes the case or ends the mission without a warned route: `verdict_close`, `fail_mission` or `show_end_screen` not inside a `confirm_action` with a cancel label (exempt: `at` is `max` and `doom.atMaxEnds: true`). **And (M9):** a threshold whose confirm runs `verdict_close` when the case has no other close route (DL12's `close_routes`, `scripts/validate_social/deduction.rb`, minus the routes inside `doom.thresholds`) |
| DB17 | ⚠️ | `driftBelowMarks: true` and `drift.until >= ` the first threshold's `at` (the lodge's D18: patience alone never reaches a mark) (m11) |
| DB18 | ⚠️ | a source named both in a client-run list and in a deduction list: its server-only status is then ambiguous (it is treated as client-allowed) (m11) |
| DB19 | ⚠️ | `statsWhen` present while the engine does not read it (until DB-J lands): "statsWhen is ignored in v1; use a hidden variant (§4.1)" |

## 7. The build in packets (m12)

Each packet follows `docs/agents/DEDUCTION_BUILD_BRIEF.md`. Order: **A; B; C, D1, E in parallel; D2 after
D1; H (Opus review of the server) after C; C's fixes; then F; then G; then I; J optional any time after D1.**
Shared files and their one owner: `core/game.js` (DB-D1, one install line), `state-sync.js` (DB-D1, one
line), `ui/hud-lanes.js` (DB-D2, one selector), `apply-actions.js`, `chat-helpers.js` and
`action_key_table.json` (DB-D1), `game.rb` and `deduction_case.rb` (DB-C), `games_controller.rb` and
`config/routes.rb` (DB-C), `scenario-schema.json` (DB-E), `npc-behavior.js`/`npc-hostile.js` (DB-J only).

| Packet | Model | Scope | Proof |
|---|---|---|---|
| **DB-A** Contract freeze | **Opus** (`opus55`) | the schema fragment for `doom` and the action; the `action_key_table.json` row text; the vectors `test/fixtures/doom/vectors.json` (start, sources, ticks with gaps, `from`, `until`, falls, crossings in order, M1's example, `n` replays); DT0; DT1 | vectors reviewed; DT0 numbers in the build log |
| **DB-B** Pure model, JS and Ruby | **Sonnet** | `systems/doom-model.js`, `lib/break_escape/doom_model.rb` (level, drift, crossings, readout, aria text) over the vectors | both test files green; the two agree on every vector |
| **DB-C** Server | **Sonnet**; **delta rounds after DB-H on Opus** (AGENTS.md: a delta touching access checks goes to Opus) | `app/models/break_escape/doom.rb` (record, `apply_doom_source!`, `doom_tick!`, crossings, `prune_doom_effects!`, `doom_client_view`); the runner extraction with a record getter and the `doom_add` branch; memos, unions, the sticky check, `serverCompletedOnly`; `add_server_writes_to_answer!`'s branch; the bootstrap strip and `savedDoom`; two routes (tick on the narrow row) | `test/models/break_escape/doom_test.rb`, `test/controllers/break_escape/doom_routes_test.rb` (§3.2 rows, the §5 behaviour list), DT5, DT10, DT13; deduction Rails tests unchanged; rubocop clean |
| **DB-D1** Browser runtime | **Sonnet** | `systems/doom-bar.js` (installer, `applyAnswer`, ticker with visibility and `pauseIn`, the `doom_add` client path with `doom_sent:` and `n`, retry on network failure only, effects runner with `doom_ran:` mark then run, events, `showWhen`), `doom-strings.js`, the `doom_add` case and tag, the `applyServerWrites` line, the install line, `window.__test.doom` (read level, apply a source, fake a tick) | DT2, DT3, DT9, DT11, DT12; `test/js/doom-bar.test.mjs` (no-drift crossing from a verdict answer, mark-then-run, clientTs ordering, offline replay) |
| **DB-D2** Browser UI | **Sonnet** | `ui/doom-bar-ui.js` and `css/doom-bar.css` (button and child meter, markers, card, pill, both layouts and the measured fall-back, `body.has-doom-top` timer rule, themes, reduced motion), the `TOP_BAR` selector | DT4 (with the §1.1 recorded HUD), DT6; `test/js/doom-bar-ui.test.mjs` (aria, readout per format, marker shapes, batching, `toast: false`, reduced motion, held toasts) |
| **DB-E** Validator | **Sonnet** | `scripts/validate_social/doom.rb` DB1 to DB19, the schema fragment, a good and bad fixture per rule | `test/js/validator-doom.test.mjs`; DT7 |
| **DB-H** Adversarial review of the server | **Opus** (`opus55`, "review" in the description) | after DB-C, **before DB-F**: forging (§3.2), double runs, lock order with the deduction routes, the narrow tick, reload races, the bootstrap strip, the opt-in invariants | `reviews/DOOM_BUILD_R1.md`; fixes; delta rounds until clean |
| **DB-F** Showcase | **Opus** (`opus55`) | `scenarios/showcase_doom_bar/` (below): scenario, ink, walkthrough, `tools/playtest/doom-bar-proof.mjs` | validator clean (`--no-graph`), ink compile, dialoguelint, inkcheck, loopcheck, door alignment; DT1 still empty outside it |
| **DB-G** Scripted runs | **Haiku** (Sonnet checks any "stuck") | the showcase bridge on the keyless server (port 3043): every bridge step below; a hidden tab for 3 minutes (no drift); the train check | step table pasted; train check GREEN; DT8 |
| **DB-I** Lodge wiring | **Sonnet** | from the lodge plan's revision that picks up rev 2 (lodge rev 7 landed at `a7f50e486` with rev 1's wording; see the list in the report and §9): the `doom` block, outcome lists' `doom_add`s, thresholds, the brass board reading `doom_level` | the lodge's proofs; the lodge sim over the tide table |
| **DB-J** `statsWhen` (optional) | **Sonnet** | §4.1: `parseConfig` copies the key, `configuredHostileStats` evaluates it at turn-hostile and restore, schema, DB19 retired | `test/js/npc-hostile-stats-when.test.mjs`; DT4 row for `applyHostileStats` without the key |

**The showcase scenario (`showcase_doom_bar`, DB-F) (M7).** Small, three rooms, about ten minutes, no case, so
it proves the bar is not lodge-only; a variant file adds a two-suspect case. **Only existing actions.**
- **Rooms:** a pump house (start), a flooded gallery, a sluice room. The gallery reaches the sluice room by a
  long dry route (a locked door with a PIN found in the pump house) or a short **culvert** whose door gate
  has `playerMayPassIf: "doom_threshold_gallery"`.
- **The bar:** `label: "Water"`, `style: "tide"`, `max: 100`, `start: 10`, `display: unit` in feet, drift
  `perMinute: 2`, `from` set when the player reads the foreman's note, `until: 60`, `pauseIn: ["vm"]`,
  `expectMinutes: 10`.
- **Sources:** `wrong_valve` (+20, repeat 2, an object's `triggerOnInteract`), `bell` (+10, a trigger),
  `pump_primed` (−15, a lever behind a puzzle; Q1's fall; DB4's ⚠️ acknowledged in the walkthrough).
- **Thresholds:** `gallery` at 40 (the water forces the culvert grate: its gate opens on the server-owned
  `doom_threshold_gallery`, a server-split gate; toast "The culvert's forced open"; a top-level
  `set_global` `pump_gallery_wet` that the foreman's ink reads, server-owned by M5); `warden` at 70
  (`reveal_hostiles` the Warden, a pre-placed hidden variant with `fightStyle: "guarded"` and its own
  `maxHP`; v1 has no `statsWhen`); `sluice` at 100 (a warned `confirm_action` with "Not yet" whose
  `onConfirm` runs `show_end_screen`; the sluice lever is the second ending route, DB16).
- **Case variant:** two suspects (`when: "anytime"`, `reveal: "now"`, **no drift**): `onWrongGuilty` +35,
  `onRightGuilty` +5, so one wrong call from 10 crosses `gallery` from the verdict answer alone (M2).
- **Bridge steps:** level 10 at start; read the note (drift starts); five fake ticks (level 20); wrong valve
  (40, `gallery` passed, the culvert gate now opens and the server agrees on the split); reload (40, no toast
  replay, the gate still open); a forged sync of `doom_level: 0`, `doom_threshold_gallery: false` and
  `pump_gallery_wet: false` (all ignored); prime the pump (25, `gallery` stays passed); case variant: a
  wrong call (+35, `doom_level` in the verdict answer's `serverGlobals`, the gallery toast and gate from that
  answer with the ticker off); reach 70 (the Warden appears with its variant's HP); reach 100 (the confirm;
  "Not yet"; no re-offer; the lever still ends it).

## 8. Decisions (Q1 to Q11 settled; Q7 and Q12 for the owner)

The review (R1, "Revised owner questions") marked Q1 to Q6 and Q8 to Q11 as design or lodge balance; they are
settled here and the build follows them.

| # | Question | Decision | Why |
|---|---|---|---|
| Q1 | Can the level fall? | **Settled: yes, authored falls; thresholds latched.** With M1's own-cap, drift does not refill a fall | gives the player something to do; DB4 ⚠️ on a client-run fall |
| Q2 | What does drift count? | **Settled: visible page time, minus the `pauseIn` list, default `["vm"]`** | a SAFETYNET player in the VM is not punished; a mission (the lodge) may add `"conversation"` as data |
| Q3 | Readout | **Settled: the mission's `percent`, `unit` or `band`; never a countdown** | |
| Q4 | At `max` | **Settled: the engine does nothing; a threshold decides. A close or an ending at a threshold is an offer ("Not yet"), never forced, and the mission keeps a second route (DB16).** `atMaxEnds: true` is the author's explicit hard ending | d19 (a) and d21b; ask the owner only if a hard forced close is ever wanted |
| Q5 | Do right calls raise it? | **Engine: either works. Lodge balance, set by the lodge planner** (rev 7 chose every naming, wrong ones more) | d4 is a balance call, not engine |
| Q6 | When does a fight raise it? | **Settled: at the naming the fight makes** (one server-graded rise). Today that is the KO; the lodge's EP1 moves it to the first punch | d17; never doubled |
| Q7 | Sound and art | **Owner (through BE0).** | new assets cost money (d20 rule) |
| Q8 | Where on screen | **Settled by §1.1:** top centre with the timer under it on wide screens, a strip on phones, a measured fall-back | M6 |
| Q9 | Can the player hide it? | **Settled: collapsible to a pill, never hidden** | |
| Q10 | Labels in advance | **Settled: shown by default; `hideLabelsUntilNear` per mission** | knowing what is coming is the fun pressure |
| Q11 | More than one meter | **Settled: one in v1**; `meters[]` later | |
| Q12 | When does the bar first appear? (optional) | **Owner, optional.** | |

**For the owner (two questions, each with a recommendation):**

- **Q7. Sound and art for a rise.** (a) v1 reuses `playUISound('alert')` (quieter) and CSS-only bar styles;
  (b) a new low swell sound and themed bar art (PixelLab), asked for through BE0. **Recommend (a) for v1**,
  and (b) later if playtests say the rise does not land; nothing in the design depends on (b).
- **Q12. When does the lodge's bar first appear?** (a) from the first frame; (b) once the story introduces the
  tide, through `showWhen` (a global; the bar is not drawn and nothing is announced until it is true; drift
  still counts from `drift.from`). **Recommend the `showWhen` key, default shown, and (b) for the lodge
  (`showWhen: "eh_briefing_done"`)**, so the briefing explains the tide before the player sees it.

## 9. Review R1: where each finding is fixed

| Finding | Fix | Section |
|---|---|---|
| M1 drift cap | drift capped on its own rise; vectors | §3.1, DB-A |
| M2 delivery without drift | `doom`/`doomEffects` via `add_server_writes_to_answer!` and one `applyServerWrites` line | §3.4, DT12, behaviour list |
| M3 effects contract | `doom_ran:<token>`, mark then run, `prune_doom_effects!`; no `doom/ran`, no `ran` | §3.4 |
| M4 extraction | record getter; grant branches already case-safe; DB9 bans; sticky reads either record | §3.4, §2.1, DB9 |
| M5 threshold `set_global` | in `serverDoomGlobals`; `complete_task` in `serverCompletedOnly`; DB8 ⚠️ for confirm-nested ones | §3.5, DB8 |
| M6 placement | exact boxes, timer moved by a doom-only class, measured fall-back, DT4 sizes | §1.1, DT4 |
| M7 showcase gate | opens a gate on a threshold global; no closing door; no new action | §3.5, §7 showcase |
| M8 full-row tick | narrow locked row, `serverDoom` memo, scenario only on a crossing | §3.3, §3.5 |
| M9 forced close | an offer, never forced; second close route (DB16); G10 claim withdrawn; `pauseIn` | §2.3, §8 Q2, Q4 |
| m1 ARIA | button with a child meter | §1.4 |
| m2 `statsWhen` | not in v1; DB-J's needs (parseConfig, restore) | §4.1, DB19 |
| m3 `clientTs` | `applyAnswer` ordering | §3.4 |
| m4 offline queue | `doom_sent:` and `n`, replay once | §3.6 |
| m5 DB10 level | ❌ unless `revealsOutcome` | §2.5, DB10 |
| m6 D9 list, reset | full list; seeding in `initialize_player_state` | §5 D9, §3.7 |
| m7 tests | DT11, DT13, two tabs | §5 |
| m8 bootstrap strip | named site; DT10 on the `scenario` body | §3.7 |
| m9 toast chatter | `toast: false` per source; thresholds always toast | §1.3 |
| m10 stale refs | `state-sync.js` in `js/`; lodge §10.1 at `EH_LODGE_PLAN.md:1115`; rev 7 has landed | §0.2, DB-I |
| m11 lints | DB9 ban list, DB17, DB18, DB3 under `--skip-ink` | §6 |
| m12 packets | DB-D split; DB-H before DB-F; DB-C deltas on Opus | §7 |
| m13 threat model | stated | §3.2 |

**What the lodge plan must pick up** (rev 7, `a7f50e486`, copied rev 1): (1) §10.1's D19 paragraph
(`EH_LODGE_PLAN.md:1208-1210`), the `vouched` row (`:1162`) and G10 (`:1461`): drop "closes G10" and "the only
forced-close offer"; say the `rite` threshold **offers** the close once, declinable, the handler's hub is the
second close route (DB16), and vouches count toward no forced close (d19 a); (2) `drift`: `until: 35` keeps
its numbers (it now caps drift's own rise at 15, which is what the lodge meant); add `pauseIn` (default
`["vm"]`; add `"conversation"` if the lodge still wants chats paused, as its rev 6 did); (3) `showWhen:
"eh_briefing_done"` pending Q12; (4) the design reference `7f8e0e192` becomes rev 2's commit and the packet
names change (DB-D1/DB-D2, DB-H before DB-F) in G22 (`:1475`) and L6 (`:1595`); (5) the dreamer tiers stay
hidden variants (v1 has no `statsWhen`; `:1233` already says so).
