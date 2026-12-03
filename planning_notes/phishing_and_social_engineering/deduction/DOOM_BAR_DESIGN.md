# Doom bar: design (owner decision lodge d7=b)

Status: **design only, nothing built.** Written 2026-12-03 for the deduction build (worktree `/data/be-deduction`,
branch `build/deduction`). The open questions in §8 go to the owner through BE0. Line numbers were read at
`623000cbc` plus the tree's unstaged edits on that day; re-read before building.

**The owner's request (lodge d7=b, verbatim):**
> A rising tide or "doom" level can be shown as a progress bar in the HUD, potentially with various trigger
> points (shown on the bar), various actions in the missions can hasten the tide/doom (such as a wrong call on
> cultists), there could be a very slow real-time progression configured per mission.

Related answers (`missions/EH_LODGE_OWNER_ANSWERS_2026-12-02.md`, `SIGNOFF_ANSWERS_2026-12-02.md`):
- **d4:** being wrong is worse than being right; a player who just guesses reaches the end faster but is
  weaker for the finale.
- **d17:** a fight can start at any time; starting one is in effect naming that NPC, with its consequences
  ("progressing doom, etc").
- **S5:** stakes feed the end game as server-backed globals that gates, encounters and ink can read; in
  Eldritch Hacker a wrong call hastens and strengthens the end game.

**In one paragraph.** A scenario opts in with a top-level `doom` block. The server owns the level: it is the
start value, plus the authored rises (each a named `source` with a fixed amount, run once or a bounded number
of times), plus a slow drift computed from server-measured play time. The browser shows it as a labelled bar
in the HUD's top bar with a marker for each threshold. When the level crosses a threshold the server runs that
threshold's actions once and writes `doom_threshold_<id>`; it writes `doom_level` on every change. Both are
read-only to a browser sync, so ink, door gates, timers, encounters, the finale and a boss's stats can read
them as ordinary globals. A scenario without `doom` is untouched, on the client, the server and the validator.
It is not lodge-only: SAFETYNET can use the same block as an "Exposure" meter or a time-pressure meter.

## 0. What the engine has today (research, file:line)

### 0.1 The HUD and existing meters

- **HUD lanes.** `ui/hud-lanes.js:1-25` sets the layout: a top bar (objectives left, menu buttons right), a
  notify lane for toasts, the world view, a message lane, and the bottom dock (avatar, hearts, tray). The top
  bar is measured from a fixed selector list, `TOP_BAR` (`hud-lanes.js:459`: `.objectives-panel`,
  `#music-widget-btn-anchor`, `#toggle-buttons-container`, `#scenario-timer-display`); `measureHud`
  (`:481-500`) skips any selector that is absent or hidden (`shownRect`, `:466-473`). A new HUD element joins
  the layout by being added to that list, and an absent one changes nothing.
- **Health.** `ui/health-ui.js:1-60`: hearts or a bar (the player picks in the Display menu), mounted beside
  the portrait. The bar is the one existing accessible meter: `role="meter"`, `aria-label="Health"`,
  `aria-valuemin/max/now` (`:49-53`, `:112-113`). The doom bar copies that pattern.
- **The scenario timer widget.** `ui/scenario-timer.js:24-137`: a countdown box (`#scenario-timer-display`)
  in the top bar for the next timer with `showCountdown`, amber under 5 minutes and red under 1
  (`:26-29`), with `formatTimerCountdown` (`:12-23`) offering a story-hours readout. It is the closest thing
  to a progress UI; it is a countdown, not an accumulating level, and nothing can hasten it.
- **Objectives** (`ui/objectives-panel.js:94-97`): collapsible, with `aria-live="polite"` on the phone pill.
  The doom bar's compact form follows the same pill idea.
- **Toasts and sounds.** `systems/notifications.js` (the notify lane's queue, hold rules, durations
  `:237-250`); `systems/ui-sounds.js:60-100` (`playUISound`: `alert`, `confirm`, `reject`, `notification`,
  `hit` and others). Screen shake exists for combat (`systems/screen-effects.js:57`). Reduced motion is
  honoured case by case (`apply-actions.js:623` `lighting_dip`; `minigames/container/container-minigame.js:829`;
  `systems/sprite-breath.js:21`).

### 0.2 Globals and their server sync

- **Writing.** `systems/global-writer.js:146` `writeGlobal(name, value, opts)`: game state, ink broadcast and
  `global_variable_changed:<name>`. Ink sees only declared globals (`isGlobalVariable`,
  `systems/npc-conversation-state.js:157`).
- **Server merge.** `game.rb:967-1015` `merge_global_variables!`: drops `SERVER_OWNED_GLOBAL_NAMES`
  (`game.rb:3388`, `se_captures`), and treats as read-only the union of imported, worn, credit
  (`server_credit_global_names`, memo `serverCreditGlobals`, `:360-380`) and deduction
  (`server_deduction_global_names`, memo `serverDeductionGlobals`, `deduction_case.rb:345-353`) names; a
  changed client value for one is logged and ignored (`:996-1004`). `server_owned_global_name?`
  (`game.rb:204-209`) is the same union and drives server-checked door gates (`gate_splits?`, `:295-300`).
  Memos are seeded at game creation, and the deduction memo only when `social.deduction` is a Hash
  (`game.rb:8349-8360`).
- **Server writes reach the browser** in `serverGlobals` on the answer that made them:
  `write_server_globals!` (`wearables.rb:136-140`) records the names; `add_server_writes_to_answer!` adds
  them to the body (`games_controller.rb:2786-2797`, the deduction routes); the client applies them through
  `applyServerWrites` (`state-sync.js:355-390`), marked confirmed so they are not echoed back.
- **Conditions.** The browser and the server share one grammar: `utils/global-condition.js:123`
  `evaluateActionCondition` and `lib/break_escape/action_condition.rb:20-40` (`globalVars.x`, `!`,
  comparisons with a literal, `&&`, `||`, no parentheses). So a numeric global such as `doom_level` is
  readable by `globalVars.doom_level >= 50` on both sides.
- **The plan's globals tables:** `DEDUCTION_IMPLEMENTATION_PLAN.md` §4.4 (l.1249) and §4.5 (l.1291).

### 0.3 Timers and game time

- **GameClock** (`systems/game-clock.js:1-22`, built in `core/game.js:1872-1876`): elapsed game time is wall
  time since the start **minus time the page was closed**; it resumes from `savedScenarioClock`
  (`games_controller.rb:427-431`). Optional in-game time with `rate` and forward-only `anchors`.
- **Timers** (`ui/scenario-timer-dispatcher.js:1-80`): fire on that game time, with `startOnGlobal`,
  `cancelOnGlobal`, saved `fired`/`cancelled`/`started`. Built at `core/game.js:2709`.
- **The server's copy** (`game.rb:6525-6581` `merge_scenario_clock!`): the elapsed time and run times only
  grow and are clamped, so an older sync cannot wind the clock back. But every number is **reported by the
  client**; the server's only own estimate is the ops log's `ops_log_elapsed_ms` (`ops_log.rb:420-427`):
  saved elapsed plus server time since the last stamp, capped at 5 minutes (`CLOCK_ESTIMATE_CAP_MS`,
  `ops_log.rb:44`).
- **Sync cadence:** a sync runs every 30 s (`state-sync.js:298`) but sends a body only when something
  changed; a clock-only change is sent at most every 5 minutes (`state-sync.js:12`, `:740-742`). So the server
  cannot measure play time from syncs alone.
- The lodge plan already found that clock anchors cannot carry "hasten" (forward only, absolute):
  `missions/EH_LODGE_PLAN.md` §10.1 (l.912-918).

### 0.4 Deduction stakes and outcome globals

- **Server-written globals** (plan §4.4): `deduction_outcome_<s>`, `deduction_wrong_calls`,
  `deduction_missed`, `deduction_right`, `deduction_solved`, `deduction_closed`, and every `set_global` in a
  deduction list (`deduction_case.rb:286-287` `FIXED_SERVER_GLOBALS`; `:319-330` `deduction_global_names_in`).
- **Verdicts** (`deduction_case.rb:356-392`): under `when: "anytime"` the outcome's lists run at once with
  token `v:<s>` (`:375-378`), `wrongCount` grows only on `wrong_guilty` (`:380`), the escalation steps run
  (`:381`, `run_escalation!` `:709-722`), and under `reveal: "now"` the outcome and counts are written
  (`:382-387`). Timing per action: `deduction_timing` (`:692-697`); outcome lists: `outcome_actions`
  (`:700-706`, `OUTCOME_LISTS` `:283-284`).
- **Under `reveal: "end"` nothing outcome-based is written before disclosure**, except actions the author
  timed `at: "verdict"` (plan §5.14, l.3056; invariant 10, l.1640). A doom rise that differs by outcome is an
  outcome-based effect, so the same rule binds it (§2.5 below).
- **Fights.** `player-combat.js:461` emits `npc_attacked:<id>` with `wasFriendly: true` on the first punch;
  the runtime warns once per suspect (`deduction-runtime.js:984-992`) and records a `ko` verdict on a
  knockout (`:978-982`, `:1124-1125`; the sweep `:436-448`). d17 says starting the fight is the naming; how the
  case records that is the deduction plan's business, and the doom bar rides on the resulting outcome (§2.5).
- **The lodge today** carries "hasten" on a foyer tide board whose `textVariants` read the counts in long
  `||`/`&&` conditions (`EH_LODGE_PLAN.md` §10.1, l.912-948), and notes the gap that vouching for a cultist
  raises the board but not the forced close (G10, l.1148; D19). The doom bar replaces both: one level, read by
  thresholds.

### 0.5 How actions are applied

- **Browser:** `systems/apply-actions.js:251` `applyActions(actions, options)`: a per-action `condition`
  (`:262-265`), then a `switch` on `type` (cases from `:274`: `set_global`, `grant_fact`, ..., `verdict`
  `:693`, `verdict_close` `:703`, `grant_facts` `:711`, `fail_mission` `:768`, `reveal_hostiles` `:780`).
  Each type has a row in `scripts/action_key_table.json` and a drift test (`test/js/action-key-table.test.mjs`).
- **Triggers** (`systems/scenario-triggers.js:1-20`, installed `core/game.js:1922-1926`): event to actions,
  once by default (`trig_fired:<id>`), opt-in on a non-empty array.
- **Server:** `deduction_case.rb:558-603` `run_deduction_actions!` runs `set_global`, `complete_task`,
  `fail_mission` (sticky), `unlock_door`, `unlock_object` and cell grants on the server; every other action
  goes back as a **client effect** under a token, kept in the record until the browser marks it run
  (`deduction_ran?`/`deduction_mark_ran!`, `:605-613`).

### 0.6 The server's role and trust

- The server holds the solution and gates every consequence (S7; plan §4.10 "Answer key", l.1653-1659). It
  trusts a client global only when nothing server-side decides on it; anything a gate reads server-side must
  be server-written (`gate_splits?`, `game.rb:295-300`).
- A server route follows `deduction_answer` (`games_controller.rb:2786-2797`): `authorize @game, :show?`, a
  fixed parameter slice, the model method, `add_server_writes_to_answer!`. The deduction routes run under
  `with_game_lock` (P10-S2 row, plan l.5857).
- Hostile combat numbers are client-side: `behavior.hostile` `attackDamage`, `maxHP`, `attackCooldown`,
  `attackRange` (`npc-hostile.js:44-75`). There is no per-global scaling today; the plan's answer to "a
  summoning with other stats" is pre-placed hidden variants revealed by a condition (plan §3.9, l.611-618;
  §5.7).

### 0.7 Save and reload

- Saved pieces come back in the bootstrap as `saved*` keys (`games_controller.rb:415-440`: triggered events,
  timed messages, the clock, the command board log). The deduction case lives server-side in
  `player_state['deduction']` and the browser gets only a client view (plan §4.5).
- The opt-in contract style: plan §4.10 (l.1583-1678): two switches, installers that return `null` first,
  invariants 1 to 10, tests T0 to T10, and the pattern "copy `watchReadinessGlobals`; do not copy
  `initLighting`'s `window.lightingSystem = null`".

## 1. Player experience

### 1.1 What it looks like and where it sits

- **A slim labelled bar in the top bar**, right of the objectives and left of the menu buttons, beside the
  timer box when one shows. Desktop: about 240 px wide and 14 px tall, with the label on the left ("Tide",
  "Exposure", "The Rite") and a short text readout on the right. Phones: a full-width strip under the top bar,
  10 px tall, with the label and readout inside it; tapping it opens a small card (below).
- **The readout is words or a number the mission chooses** (`display`, §2.1): a percentage ("34%"), a value
  with a unit ("2 ft"), or the name of the band the level is in ("Slack water", "Rising", "In the undercroft").
  Never a countdown: the bar shows how far things have gone, not how long is left.
- **A themed look from a short list** (`style`): `tide` (water fill with a gentle wave edge), `doom` (ink and
  candle-red), `exposure` (amber hazard stripes, SAFETYNET), `plain` (the HUD's own colours). Each style sets
  CSS custom properties under the bar's own root class, with a dark and light variant like the other HUD
  pieces. v1 builds `plain` and `tide`; the others are CSS only.
- **The card** (click or tap the bar, or focus it and press Enter): the label, the readout, a one-line
  description the mission writes ("The tide is rising in the undercroft. Mistakes bring it in sooner."), each
  threshold with its label and whether it has been passed, and the last three rises with their reasons
  ("Wrong call: the circle was warned"). It closes on Escape, a second click or a tap outside. It is the text
  equivalent of everything the bar shows.
- **Collapsed form.** The player can shrink the bar to a pill (icon and readout) from the card or the
  Display menu, as the objectives panel collapses. It can be collapsed, not hidden: if it matters to the
  mission, it stays visible.

### 1.2 Threshold markers

- Each threshold is a **notch** on the track at its level, with a small **shape** above it (a diamond by
  default; a mission may pick from a fixed icon set: `bell`, `skull`, `door`, `eye`, `wave`, `alarm`).
  Meaning is never colour alone: a passed marker changes shape (outline to filled, with a tick) as well as
  colour, and the card says "passed".
- Hovering or focusing a marker shows its label ("50: the lower steps flood"). With `hideLabelsUntilNear`
  (optional), a marker's label reads "?" until the level is within 15 % of it, so a mission can keep a
  surprise without hiding that something is coming.
- At most six markers (lint DB13); two markers closer than 4 % of `max` are a warning, since they would
  overlap on a phone.

### 1.3 How a rise feels

The rule is **fun pressure, not cheap stress**: the player always knows what raised the level and what the
next mark means, and nothing nags them.

| What happened | Bar | Sound | Toast (notify lane) | Screen reader |
|---|---|---|---|---|
| **Drift** (the slow real-time rise) | the fill creeps; no pulse | none | none | none (the value is there on focus) |
| **A rise** (an authored source) | the fill grows over about 0.6 s, the leading edge glows once, the label shows "+N" for 2 s | one low swell (v1: an existing UI sound, `playUISound('alert')`, quieter; §8 Q7) | "**The tide rises.** Wrong call: the circle was warned." (title from `riseTitle`, body the source's `reason`) | the same text, polite live region |
| **A threshold passed** | the marker turns filled with a tick and pulses once; the bar shakes 2 px once | the same swell, then the threshold's own sound if it names one | "**The lower steps flood.**" plus the threshold's `toast` line if any; the threshold's actions do the rest (a handler line, a door, a foe) | the toast text, polite |
| **A fall** (only if the owner allows them, §8 Q1) | the fill shrinks over 0.6 s; "−N" | `confirm` | "**The tide slackens.** <reason>" | polite |
| **Reaching `max`** | full bar, the end marker filled | the threshold at `max` decides | the threshold at `max` decides | as above |

- **No flashing red, no ticking, no heartbeat.** The red-on-low-time styling of the timer widget is not copied.
- **Reduced motion** (`prefers-reduced-motion: reduce`, and the game's own setting if one is added): no glow,
  pulse or shake; the fill jumps to the new level. The toast and the text are unchanged.
- **Rises are batched**: two rises within 1.5 s show one toast with both reasons and the summed amount.
- **Toasts wait for a chat or minigame to close** (the notify lane's hold rules, `notifications.js:23`,
  `:203`), so a rise during a conversation is seen when the player is back in the world. The bar itself
  updates straight away.

### 1.4 Accessibility

- The bar is `role="meter"` with `aria-label` the mission's `label`, `aria-valuemin="0"`,
  `aria-valuemax` = `max`, `aria-valuenow` = the level, and `aria-valuetext` the readout plus the next mark:
  "Tide: 2 ft. Next: the lower steps flood at 3 ft." (the `health-ui.js:49-53` pattern).
- The bar is a focusable button (it opens the card), reachable by Tab from the top bar.
- Rises and passed thresholds are announced in one polite live region (not assertive: a rise is news, not an
  emergency). Drift is never announced.
- Every marker has a text label (lint DB11 makes a missing `label` an error), every state change has a text
  form, and the passed state is a shape change as well as a colour.
- Contrast: the fill and the track meet 3:1 against each other and the readout meets 4.5:1 in both themes.
- UK English in every engine string ("colour", "slackens"); the mission writes its own labels.

### 1.5 Engine-owned strings

Kept in one small table (`systems/doom-strings.js`), as `deduction-strings.js` does for the board, so a
mission can override each through `doom.strings`: `riseTitle` ("{label} rises"), `fallTitle`
("{label} falls"), `passedTitle` ("{threshold}"), `cardNext` ("Next: {threshold} at {at}"), `cardPassed`
("Passed"), `cardRecent` ("Recent"), `collapsed` ("{label}: {readout}").

## 2. Data model (scenario JSON): the proposal

### 2.1 The top-level `doom` block

```jsonc
"doom": {
  "label": "Tide",                       // the bar's name; also the toast titles' {label}
  "description": "The tide is rising in the undercroft. Mistakes bring it in sooner.",
  "style": "tide",                       // plain | tide | doom | exposure (default plain)
  "icon": "wave",                        // the collapsed pill's icon (optional)
  "max": 100,                            // a positive integer; the level is an integer 0..max
  "start": 10,                           // integer, 0 <= start < max (default 0)
  "display": { "format": "unit", "unit": " ft", "scale": 0.05, "decimals": 0 },
                                         // percent (default) | value | unit | band
                                         // band: the readout is the label of the band the level is in:
                                         //   "bands": [{ "from": 0, "label": "Slack water" }, { "from": 40, "label": "Rising" }]
  "drift": {                             // optional: the slow real-time rise
    "perMinute": 0.5,                    // level units per minute of play (fractions allowed)
    "from": "eh_briefing_done",          // optional: a global; drift counts only once it is true (default: game start)
    "until": 70,                         // optional: drift alone never takes the level above this
    "pauseInVm": true                    // default true: no drift while a VM console has focus (§8 Q2)
  },
  "sources": {                           // every rise or fall, named once, so the amount lives in one place
    "wrong_call":   { "amount": 15, "reason": "Wrong call: the circle was warned", "repeat": 3 },
    "right_call":   { "amount": 5,  "reason": "Word gets round that someone is asking" , "repeat": 6 },
    "vouched":      { "amount": 10, "reason": "You vouched for a cultist", "repeat": 3 },
    "bell_rung":    { "amount": 8,  "reason": "You rang the tide bell", "repeat": 1 },
    "ward_lit":     { "amount": -10, "reason": "The ward lamp holds the water back", "repeat": 1 }
  },
  "thresholds": [
    { "id": "steps",  "at": 40, "label": "The lower steps flood", "icon": "wave",
      "toast": "Handler: \"The water's on the vestry stairs.\"",
      "actions": [ { "type": "set_global", "key": "eh_stairs_wet", "value": true } ] },
    { "id": "robes",  "at": 70, "label": "The robed figures gather", "icon": "eye",
      "actions": [ { "type": "reveal_hostiles", "npcs": ["robe_1", "robe_2"] } ] },
    { "id": "rite",   "at": 100, "label": "The rite begins", "icon": "skull",
      "actions": [ { "type": "confirm_action", "text": "The water's in the undercroft. Go down now?",
                     "confirmLabel": "Go", "cancelLabel": "Not yet",
                     "onConfirm": [ { "type": "verdict_close" } ] } ] }
  ],
  "strings": { "riseTitle": "The tide rises" }   // optional overrides of §1.5
}
```

Rules, all checked by the validator (§6):
- `at` is an integer with `start < at <= max`; ids match `^[a-z][a-z0-9_]{0,31}$` and are unique; the list is
  in ascending `at` order.
- A source's `amount` is a non-zero integer with `|amount| <= max`; `repeat` is an integer from 1 to 20
  (default 1): how many times that source may apply in one game. A source used for each suspect sets `repeat`
  to the number of suspects.
- `drift.until`, when present, is `<= max`. Without it drift can reach `max`.
- Threshold `actions` are an ordinary action list (§5.4 of the plan), with the same exclusions as a deduction
  list: no `give_item` (as DL14), no `doom_add` (no chains).

**Why `sources` and not an inline amount.** The request sketched `{ "type": "doom_add", "amount", "reason" }`.
An inline amount works for lists the server runs itself (deduction stakes, threshold lists), but a rise from
a client-run list (a trigger, a timer, an object's `triggerOnInteract`, an ink tag) reaches the server as a
request, and the server must not take an amount from the browser. With named sources the browser only says
*which* authored rise happened; the server looks up the amount and the repeat limit. It also puts the whole
balance of a mission in one table, which is what an author tunes. **Alternative (real, not recommended):**
inline amounts everywhere, with the server indexing every `doom_add` in the scenario by its path
(`timers[3].actions[0]`) and the browser naming the path. It reads more naturally in a single action but
scatters the numbers and makes the path an API that breaks when a list is reordered.

### 2.2 The action

```jsonc
{ "type": "doom_add", "source": "bell_rung" }
```

- One required key, `source`, naming an entry of `doom.sources`. The amount, reason and repeat limit come from
  there. `condition` works as on every action.
- **In a client-run list** (`triggers`, `timers`, `eventMappings`, `triggerOnInteract`, `onConfirm`, a
  minigame's action list) the browser case sends `POST doom/add { source }` and does nothing else; the bar
  moves when the answer comes back (§3).
- **In a server-run list** (any deduction list: the outcome lists, escalation steps, `onClose`, `onEarn`,
  favours) the server applies it directly inside `run_deduction_actions!` (a new `when 'doom_add'` branch, no
  client effect), so a wrong call's rise needs no browser request at all. Threshold lists may not hold one
  (no chains).
- **Ink tag:** `#doom_add:<source>`, handled by the same browser path (a new tag case, opt-in like the plan's
  §5.3 tags).
- Without a `doom` block the action is a no-op with a console warning, and the validator reports it (DB3).

### 2.3 Wiring to deduction outcomes (d4, S5)

The outcome lists are where wrong calls already live, and the server runs them, so the rises cannot be
skipped or forged:

```jsonc
"stakes": {
  "onWrongGuilty":  [ { "type": "doom_add", "source": "wrong_call" } ],
  "onMissedGuilty": [ { "type": "doom_add", "source": "vouched" } ],
  "onRightGuilty":  [ { "type": "doom_add", "source": "right_call" } ],
  "onRightClear":   [ { "type": "doom_add", "source": "right_call" } ]
}
```

- **d4 (wrong worse than right):** every naming moves the level a little (a guesser reaches the end faster),
  a wrong one moves it much more (and the finale reads the level, so the guesser is weaker there). Lint DB15
  warns when a wrong outcome's amount is not larger than the right one's.
- **G10 is closed without an engine change to the case:** vouching for a cultist (`missed_guilty`) now raises
  the same level a wrong accusation does, and a threshold (`at: 100`, `verdict_close` inside a warned
  confirm) is the forced close, whichever mix of mistakes got there.
- **Timing and parity (§2.5).** Under `reveal: "now"` (the lodge, `EH_LODGE_PLAN.md` l.222) the outcome lists
  run at the verdict, so the bar moves at once and its rise says what the outcome was, which is fine because
  the verdict's outcome is shown anyway.

### 2.4 Wiring to the fight start (d17)

- **Recommended: the naming does it.** d17 makes starting a fight equivalent to naming the NPC. However the
  deduction runtime records that naming (a `ko` verdict on the knockout today, `deduction-runtime.js:978-982`;
  possibly an `act` verdict at the first punch once d17 is built), the verdict goes through the server and
  its outcome list carries the `doom_add`. One rise per naming, server-graded, never doubled by a punch and a
  knockout.
- **For a fight outside a case** (a SAFETYNET mission with no deduction, or a non-suspect), a trigger does it:

```jsonc
{ "id": "t_fight_guard", "on": "npc_attacked:guard_1", "where": { "wasFriendly": true },
  "actions": [ { "type": "doom_add", "source": "fight_started" } ] }
```

  (`player-combat.js:461` emits that event; the trigger is once by default, and the source's `repeat` bounds it
  on the server anyway.)

### 2.5 Rules that come from the deduction plan

- **No hidden truth.** Under `reveal: "end"`, a `doom_add` whose amount differs between the outcome lists of
  the same verdict value (`onRightGuilty` against `onWrongGuilty`, `onRightClear` against `onMissedGuilty`)
  runs at the close, never at the verdict (the existing `deduction_timing`, `deduction_case.rb:692-697`, does
  this already). If the author times it `at: "verdict"`, the bar's movement would tell the player the
  outcome: lint DB10 warns, as the plan treats other `at: "verdict"` effects.
- **Outcome parity** (plan §3.9, l.620-632): the doom globals are counts of the player's acts, not a suspect's
  truth, so they need no per-suspect parity; but a per-suspect list (`stakes.suspects.<s>`) that adds doom on
  one outcome of a verdict and not its twin is a DL32(d)-style leak under `reveal: "end"`; DB10 covers it.
- **Thresholds in a case** may run `verdict_close` or reveal foes; the threshold list is checked by the same
  "warned route" rule as other closes (DL12): a threshold that closes the case wraps `verdict_close` in a
  `confirm_action` with "Not yet".

### 2.6 Alternatives considered for the block's shape

| Option | For | Against | Verdict |
|---|---|---|---|
| **A. Top-level `doom` (proposed)** | one switch, like `triggers`; reusable by any mission; the server finds it at one key | a new top-level key | **Recommended** |
| B. `social.deduction.doom` | sits with the stakes | lodge-only in practice; SAFETYNET missions without a case could not use it | No |
| C. Several meters (`meters: [{ id, ... }]`) | a mission could show exposure and a tide together | two bars compete for the top bar; doubles every test | Not for v1; the data shape leaves room (`doom` becomes `meters[0]` later, with `doom_level` kept as an alias) |
| D. No new block: a global plus `textVariants` | no engine work | no HUD bar, no drift, no once-only thresholds, forgeable | That is the lodge's present tide board; it is what d7=b replaces |

## 3. Server role

### 3.1 Who owns the value

**The server.** The browser never computes the level, never writes it, and never decides that a threshold
was passed. It shows what the server last said, and asks the server to apply an authored source.

The record is `player_state['doom']`, created at game creation only when `scenario_data['doom']` is a Hash,
written only by the doom code and never accepted from a sync body (the same class as the case record, plan
§4.5 "Sync deltas"):

| Key | Value | Bound |
|---|---|---|
| `added` | the sum of applied source amounts (integer, may be negative) | clamped so `start + added` stays in `0..max` |
| `applied` | `{ source_id => count }` | one key per declared source; each count `<= repeat` |
| `recent` | the last three `[source_id, levelAfter]` pairs (for the card after a reload) | 3 |
| `activeMs` | server-measured play time that counts toward drift (§3.3) | `<= MAX_SCENARIO_CLOCK_ELAPSED_MS` |
| `lastTickAt` | server epoch ms of the last counted tick | one integer |
| `driftFromMs` | `activeMs` at the moment `drift.from` was first seen true (absent until then) | one integer |
| `crossed` | threshold ids passed, in order | `<= thresholds.length` (at most 6) |
| `effects` | client effects waiting to run: `[{ token, actions }]` (§3.4) | one per threshold |
| `ran` | tokens the browser has marked run | one per threshold |

Nothing in it grows with play time; every bound is fixed by authoring.

**The level** is derived, never stored on its own:

```
drift  = floor(perMinute * max(0, activeMs - driftFromMs) / 60000), capped so start + added + drift <= until (or max)
level  = clamp(start + added + drift, 0, max)
```

Drift is computed afresh from `activeMs` each time, so it never accumulates rounding error, and a fall from a
source cannot be "eaten" by drift (drift is capped against `until` on the combined level, so a fall below the
cap lets drift climb back to it, which reads as the tide coming back in; §8 Q1 asks whether that is wanted).

### 3.2 What is gated, and what a forged client can do

The game is single player, so forging only cheats the cheater; but the server-held-solution rule (S7) says
consequences are server-gated, and the doom bar is a consequence store. So:

| A client could try to | Result | Why |
|---|---|---|
| write `doom_level` or `doom_threshold_<id>` in a sync | ignored, logged | both are in the read-only union (§3.5) |
| send a made-up amount | impossible | `POST doom/add` takes only `{ source }`; the amount is the scenario's |
| apply a source more often than authored | refused (`{ applied: false, reason: "used" }`) | `applied[source] < repeat` is checked under the game lock |
| apply a source that belongs to a server-run list (`wrong_call`) | refused (`reason: "server"`) | sources that appear only in deduction lists are marked `serverOnly` in the memo (§3.5) and the route refuses them |
| apply a negative source early (a fall it has not earned) | **possible**, once per its `repeat` | the server cannot tell when a client-run list "really" fired (that is true of every trigger today). Lint DB4 warns on a negative source in a client-run list, and §8 Q1 asks whether falls exist at all |
| skip a client-run rise (never send it) | possible | the same: a trigger the browser never runs. Rises that matter to the case (wrong calls) are server-run and cannot be skipped |
| stop the drift (block ticks) | possible, slows only itself | drift counts server-measured time between ticks (§3.3); it can never run faster than real time |
| speed the drift (spam ticks) | no effect | each tick adds the server time since the last one, so more ticks add nothing |
| pass a threshold without its level | impossible | the server crosses thresholds only from its own level |
| run a threshold's actions twice | no | `crossed` and the token's `ran` are checked under the lock (§3.4) |

What is **gated** therefore: the level itself, every threshold crossing and its server-run actions, every rise
from a deduction outcome, and the globals that gates and the finale read. What is **best effort**: rises from
client-run lists (as every trigger is), and the moment a client-run threshold effect (a toast, a hostile
reveal) plays in the browser.

### 3.3 Drift: server time, not client ticks

- **A tick route**: while the game page is visible and not paused by a VM console (`isVmContextActive`,
  `systems/vm-context-pause.js:36`, when `pauseInVm`), the browser sends `POST doom/tick` every 60 s. The
  body is empty. Only a game whose scenario has `drift` starts the ticker.
- **The server counts the gap, not the tick**: `gap = now - lastTickAt`. A gap up to `TICK_GRACE_MS` (90 s)
  is added to `activeMs` in full; a longer gap (the page was closed, the laptop slept, the tab was hidden, the
  VM had focus) adds nothing. `lastTickAt` is then set to now. The first tick after a load therefore adds
  nothing for the time away, so **a reload or a night away does not raise the tide**, and offline time is
  fair.
- **`drift.from`**: on each tick the server reads the global (`global_variable_value`, `game.rb:1018-1024`);
  the first tick that sees it true stores `driftFromMs = activeMs`. A client could set an ordinary global early,
  which only starts its own drift sooner. If `from` names a server-written global (a deduction global, a
  `creditOnPass` global) it cannot be forged at all.
- **Why not the client's elapsed game time.** `scenarioClock.elapsedMs` (`game.rb:6525-6536`) already
  excludes closed time and survives reloads, but it is reported by the browser: a client can freeze it and the
  server cannot check it. It is kept as a sanity cap: `activeMs` is never allowed to exceed the saved
  `elapsedMs` plus 5 minutes (the ops log's own cap, `ops_log.rb:420-427`), so a server bug cannot drift past
  the game's own clock. **Alternative (real):** no tick route; compute drift from `ops_log_elapsed_ms`-style
  estimates at each sync. Cheaper (no new request), but the clock syncs only every 5 minutes when nothing else
  changes (`state-sync.js:12`), so the bar would jump in 5-minute steps and a threshold could fire up to 5
  minutes late. The tick costs one tiny request a minute and only in a drift scenario: **recommended**.
- **Cost and bounds.** The tick takes the game lock briefly (it writes `activeMs`). One request per minute
  per player; it answers only when the level or a threshold changed (`204` otherwise), so most ticks carry no
  body.

### 3.4 Thresholds run once

On every change of the level (a source applied, a tick that added drift, a deduction list that ran a
`doom_add`), the server walks the thresholds in order and, for each whose `at <= level` and whose id is not in
`crossed`:

1. appends the id to `crossed` (latched: a later fall does not un-cross it);
2. writes `doom_threshold_<id> = true` with `write_server_globals!`;
3. runs the threshold's actions through the same split as `run_deduction_actions!`
   (`deduction_case.rb:558-603`): `set_global`, `complete_task`, `fail_mission`, `unlock_door`,
   `unlock_object` run on the server; everything else (`reveal_hostiles`, `confirm_action`, `lighting_dip`, a
   hint, `verdict_close`) becomes a client effect `{ token: "doom:<id>", actions }` stored in `effects`;
4. adds `doom_level` (and the threshold globals) to the answer's `serverGlobals`.

The browser runs each client effect once: it marks the token run (`POST doom/ran { token }`, or the token
rides on the next tick), and the server moves it from `effects` to `ran`. A page that reloads before marking
gets the pending effects in the bootstrap (`savedDoom.effects`) and runs them then: an effect is never lost
and never runs twice, the same contract as the case's effects (`deduction_ran?`, `:605-613`). **Shared
code:** the server-run half of `run_deduction_actions!` is extracted to one helper (`ServerActions.run!`,
taking the token and a record to store client effects in), used by both; the extraction is pure refactoring
with the deduction tests as its proof.

Several thresholds passed at once (a big rise) run in ascending order, and the browser shows one toast per
threshold, held in the notify lane's queue.

### 3.5 Read-only globals and the memo

- A memo `player_state['serverDoomGlobals']`, seeded at creation only for a doom scenario (beside
  `serverDeductionGlobals`, `game.rb:8356-8359`): `doom_level` and `doom_threshold_<id>` for each threshold.
  Unioned into `server_owned_global_name?` (`game.rb:204-209`) and the read-only list of
  `merge_global_variables!` (`game.rb:976-977`). Not added to `SERVER_OWNED_GLOBAL_NAMES`, so the browser
  still receives them in `serverGlobals`, exactly as the deduction globals do (plan §4.4 "Server-written
  globals").
- A second memo entry `serverOnlyDoomSources`: the sources named only inside deduction lists (computed with
  `deduction_actions_of_type(config, 'doom_add')`, `deduction_case.rb:314-316`), which `doom/add` refuses.
- Because `doom_level` is server-owned, a door gate `playerMayPassIf` on a threshold global is server-checked
  (`gate_splits?`, `game.rb:295-300`) and `concludeRequires.globals` can read it, with no new gate code.

### 3.6 Routes

| Route | Body | Answer |
|---|---|---|
| `POST /games/:id/doom/add` | `{ source }` | `{ applied, reason?, doom, effects }` plus `serverGlobals` |
| `POST /games/:id/doom/tick` | `{ ran?: [token] }` | `204`, or `{ doom, effects }` plus `serverGlobals` when anything changed |
| `POST /games/:id/doom/ran` | `{ token }` | `{ ok }` (also accepted on the tick) |

`doom` in an answer is the client view: `{ level, crossed, recent }`. All three follow `deduction_answer`
(`games_controller.rb:2786-2797`): `authorize @game, :show?`, a fixed parameter slice, `with_game_lock`, and
`add_server_writes_to_answer!`. Without a `doom` block each answers `404 { error: "no doom" }`. The deduction
routes need no change except that a deduction list's `doom_add` adds its globals to the same
`serverGlobals` the verdict answer already carries.

### 3.7 Save and reload

- **Bootstrap** (`games_controller.rb` beside `savedScenarioClock`, `:427-431`): `doom` is served as its
  public view: `label`, `description`, `style`, `icon`, `max`, `start`, `display`, `strings`, `drift` without
  `from` (the browser needs only whether drift runs) and `thresholds` as `{ id, at, label, icon }` only. **The
  threshold `actions` and the `sources` table stay on the server** (the plan's §4.1 habit of not shipping
  action lists; it also keeps the balance out of view). `savedDoom` carries the client view and any pending
  `effects`.
- **On load** the bar draws at the saved level with no animation and no toast; pending effects run; the ticker
  starts. A threshold passed before the reload is shown passed and does nothing again.
- **A game created before the scenario opted in** has no record and a stored scenario without `doom`; it
  never gains the feature (plan §4.10, "game rows keep their own copy of the scenario").

## 4. Readable by other systems

| Global | Type, default | Written by | Read by |
|---|---|---|---|
| `doom_level` | int, `start` | **server**, on every change of the level | ink (`{doom_level >= 40}`), conditions (`globalVars.doom_level >= 40`) in timers, `eventMappings`, triggers, aims' `unlockCondition`, credits and closing cards, door gates, `concludeRequires.globals`, the boss hook (§4.1) |
| `doom_threshold_<id>` | bool, false | **server**, when the threshold is passed (latched) | the same; the simple way to gate on "the steps have flooded" |
| `doom_max` | not a global | | the bar reads `max` from the bootstrap; conditions use literals |

- **Declaration.** Like DL13, a doom global that anything reads must be declared in `globalVariables` (ink
  sees only declared names, `npc-conversation-state.js:157`), with `doom_level` declared at `start` and each
  threshold global at `false`. Lint DB7.
- **Events.** The browser emits `doom_changed` `{ level, previous, source? }` and `doom_threshold:<id>` when
  the server's answer lands, so a top-level trigger can react (`"on": "doom_threshold:steps"`). The
  `global_variable_changed:doom_level` event fires anyway through `writeGlobal`.
- **Ink tag** `#doom_add:<source>` (§2.2). Ink never writes the level.
- **Carry-over.** A later mission reads a past level through the existing `exportGlobals` (`carry_over.rb:5`,
  `:70`) via a mirror global the finale sets (as the lodge's `eh_lodge_wrong_calls`, `EH_LODGE_PLAN.md` §10.3).
  No new carry code.

### 4.1 The boss scaling hook

Today a stronger summoning means pre-placed hidden variants revealed by a condition (plan §3.9, l.616-618,
and §5.7). That still works and needs nothing new: a threshold or `onClose` reveals `dreamer_risen` instead of
`dreamer_dim`. For finer scaling, one small **dormant** engine key on a hostile NPC:

```jsonc
"behavior": { "hostile": { "maxHP": 60, "attackDamage": 8,
  "statsWhen": [
    { "condition": "globalVars.doom_level >= 80", "maxHP": 120, "attackDamage": 14 },
    { "condition": "globalVars.doom_level >= 50", "maxHP": 90,  "attackDamage": 11 }
  ] } }
```

- First match wins, read when the NPC turns hostile and applied through the existing `applyHostileStats`
  (`npc-hostile.js:67-75`), so an unhurt foe takes the new `maxHP`. Only the keys of `HOSTILE_STAT_KEYS`
  (`:44`) are allowed. It reads any global, so it serves the deduction counts as well
  (`globalVars.deduction_wrong_calls >= 2`) and any mission without a doom bar.
- Combat is client-side, so this is a browser read of a server-written global: the same trust as a hostile's
  base stats today.
- It is a new optional key that nothing ships with, so it is dormant for every existing scenario (invariant
  D4). It can be built later or not at all; the doom bar does not depend on it.

### 4.2 SAFETYNET uses

- **Exposure** (`style: "exposure"`, `label: "Exposure"`, `display: band` with "Unnoticed", "Noticed",
  "Suspected", "Burned"): sources on being seen in a restricted room (an `eventMappings` entry on the sight
  challenge), a reported phish, a tripped alarm, a fight; thresholds raise patrols, lock a door, start a
  timer with `startOnGlobal: doom_threshold_suspected`; drift off.
- **Time pressure** (`label: "Exfiltration"`): drift on (`perMinute` so that `max` is about 1.5 times the
  expected play time), sources for noisy actions; thresholds are story beats ("the data leaves the building")
  that make the end harder rather than ending it.
- Neither needs the deduction case: `doom` is its own switch.

## 5. Opt-in: a scenario without `doom` is byte-identical

**The gate.** One switch: a top-level `doom` that is an object. With it absent, the browser installer
(`installDoomBar({ scenario, dispatcher })`, called from `core/game.js` beside `installScenarioTriggers` and
`installDeductionRuntime`, `:1922-1926`) returns `null` before any listener, `window` write, DOM node, global
write, timer or `import()`. Everything else is dormant: the `doom_add` action case, the `#doom_add` ink tag
and the `statsWhen` key do nothing until a scenario names them. The installer follows the plan's §4.10
pattern (copy `watchReadinessGlobals`; do not copy `initLighting`'s `window.lightingSystem = null`).

**Invariants.** Each is checked by the test named after it.

1. **D1** With no switch, `create()` registers no new listener, sets no new `window` property
   (`window.doomBar` stays `undefined`), adds no DOM node, starts no interval (no ticker), sends no doom
   request and writes no global. (DT2, DT9)
2. **D2** The new modules (`systems/doom-bar.js`, `systems/doom-model.js`, `systems/doom-strings.js`,
   `ui/doom-bar-ui.js`) do nothing at import time beyond defining exports. (DT3)
3. **D3** The doom CSS is loaded only by the installer, or every selector sits under `.doom-bar` /
   `.doom-card`, so no existing screen's styling changes. (DT6)
4. **D4** `doom_add` is a new `case` label with a name no shipped scenario uses, with its row in
   `scripts/action_key_table.json` in the same commit; `#doom_add` is a new tag; `statsWhen` is a new optional
   key read only when present. No existing case changes behaviour. (DT1, DT4)
5. **D5** Shared code keeps its behaviour when the new inputs are absent: `TOP_BAR` gains `#doom-bar`
   (`hud-lanes.js:459`), and `measureHud` skips an absent selector (`shownRect` returns `null`,
   `:466-473`), so `computeLanes` gets the same numbers; `applyHostileStats` is unchanged without `statsWhen`;
   the extracted server action helper (§3.4) gives the deduction routes the same answers. (DT4, DT5)
6. **D6** The server needs no allow-list entry. Without `doom`: a byte-identical bootstrap **and**
   `player_state` (no `doom` record, no `serverDoomGlobals` memo, the read-only unions add nothing), the three
   doom routes answer `404 { error: "no doom" }`, and a deduction list cannot hold a `doom_add` (the
   validator refuses it, DB3; at run time the branch is a no-op with a log line). (DT5)
7. **D7** Saved state: nothing is written without the switch. With it, a missing record (a game saved
   before the first rise) loads as level `start`, nothing crossed. (DT2, DT5)
8. **D8** Validator: for every scenario without `doom`, `doom_add`, `#doom_add` or `statsWhen`, the
   `validate_scenario.rb --no-graph` output is identical before and after, line for line, with and without
   `--strict-social`. The doom hook returns `[]` at once without its key. (DT7)
9. **D9** Engine-wide changes are only these, each with its proof: the `TOP_BAR` selector (D5); the
   `run_deduction_actions!` extraction (deduction Rails tests unchanged and green); the new schema keys
   (`doom`, the action, `statsWhen`), which no shipped scenario fails. Any other change that alters
   behaviour for a scenario without `doom` is a defect. (DT7, DT8)
10. **D10** No hidden balance or truth: the bootstrap's `doom` has no `sources`, no threshold `actions` and no
    `drift.from`; under `reveal: "end"` a verdict's answer moves the level only by `at: "verdict"` rises
    (DB10 makes an outcome-revealing one a warning). (DT10)

**Tests that prove it.**

| Test | Proves | Owner |
|---|---|---|
| DT0 Baseline at the packet's starting hash: validator output for every scenario (`--no-graph --skip-ink`, and with `--strict-social`), the node suite, the doom-free Rails files named below, the train check summary | the "before" for DT7, DT8 | DB-A |
| DT1 Grep over `scenarios/` for `doom`, `doom_add`, `#doom_add`, `statsWhen`, `doom_level`, `doom_threshold_`, excluding the showcase; empty | D4 | DB-A, again at DB-G |
| DT2 Node boot: a scenario with no `doom` through the installer with a recording dispatcher, fake timers and a DOM: zero listeners, `window` keys, DOM nodes, intervals, fetches and `writeGlobal` calls; the same with a saved game holding none of the new names | D1, D7 | DB-D |
| DT3 Import test: import every new module in a bare context; no `window`, DOM or dispatcher change | D2 | DB-D |
| DT4 Shared-function regressions: `computeLanes`/`measureHud` on a recorded HUD with and without `#doom-bar` absent are equal; `applyHostileStats` without `statsWhen` unchanged; the action key table drift test green | D4, D5 | DB-D, DB-J |
| DT5 Rails: bootstrap and `player_state` byte-identical for `test_simple_success`, m01, sis01 and one deduction fixture; the doom routes 404 for them; the deduction route answers for the fixture unchanged after the extraction | D5, D6, D7 | DB-C |
| DT6 CSS: the doom stylesheet is not linked by the layout, or every selector starts with `.doom-bar`/`.doom-card` | D3 | DB-D |
| DT7 Corpus diff: DT0's validator runs repeated; zero changed lines outside the showcase | D8, D9 | DB-E |
| DT8 Full node suite and the train check green at the landing hash against DT0 | D9 | DB-G |
| DT9 Gate pin: the install call lifted from `core/game.js` and evaluated: `{}`, `{ doom: null }`, `{ doom: [] }` install nothing; `{ doom: { max: 10 } }` installs | D1 | DB-D |
| DT10 Rails: the showcase's bootstrap has no `sources`, threshold `actions` or `drift.from`; a deduction fixture variant under `reveal: "end"` with a differing `doom_add` writes no `doom_level` change before close | D10 | DB-C |

**Behaviour tests (with the feature on)**, beyond the invariants: the model's vectors (§7, DB-B) shared by
JS and Ruby; `doom/add` applies once per `repeat` and refuses more, refuses a server-only source and an
unknown one; a browser sync writing `doom_level` is ignored; a tick after a 10-minute gap adds nothing; two
ticks 60 s apart add 60 s; spamming ten ticks in a second adds about one second; drift stops at `until`;
`drift.from` starts drift at the first tick that sees it; a big rise crosses two thresholds in order, runs
each server action once and stores one client effect each; a reload with an unmarked effect replays it once;
a deduction `onWrongGuilty` `doom_add` raises the level in the verdict's answer (`serverGlobals` has
`doom_level`); a threshold `set_global` survives a browser sync; `doom_threshold_<id>` stays true after a
fall; `playerMayPassIf: "doom_threshold_steps"` splits the gate.

## 6. Validator rules (doom lints DB1 to DB16)

New module `scripts/validate_social/doom.rb` (`module ValidateSocial::Doom`, `def self.check(ctx)`), called
beside `Deduction.check` and `Triggers.check` and before `ValidateSocial.check`'s early return on a missing
`social`. It returns `[]` at once unless the scenario has a `doom` key, a `doom_add` action, a `#doom_add` tag
or a `statsWhen` key (D8). The prefix is `DB` (doom bar); `DL` is taken to DL40 and `X` to X23 (grep of
`scripts/validate_social/*.rb`, 2026-12-03), and no `DB<n>` id exists in `planning_notes`, `scripts` or `docs`.

| Id | Level | Rule |
|---|---|---|
| DB1 | ❌ | `doom` is an object; `max` a positive integer (at most 1000); `start` an integer with `0 <= start < max`; `label` a non-empty string of at most 24 characters; `style` and `display.format` from their lists |
| DB2 | ❌ | thresholds: each `at` an integer with `start < at <= max`; ids unique and matching `^[a-z][a-z0-9_]{0,31}$`; ascending `at`; no two at the same level |
| DB3 | ❌ | every `doom_add` (any action list, the deduction lists, ink `#doom_add:`) names a declared source; a `doom_add` or `#doom_add` with no `doom` block |
| DB4 | ❌ / ⚠️ | ❌ a source `amount` that is not a non-zero integer with `|amount| <= max`, or a `repeat` outside 1..20; ⚠️ a negative source used in a client-run list (a fall the server cannot time, §3.2) |
| DB5 | ⚠️ | **Drift ends the game before the content can**: minutes for drift alone to reach the first threshold whose actions end or force the end (`fail_mission`, `show_end_screen`, `verdict_close`, a `complete_task` of a concluding task) is `(at - start) / perMinute`; warn when it is under `doom.expectMinutes` (the author's play length; default 45), or when there is no `drift.until` below that threshold. The message names the threshold and the minutes |
| DB6 | ⚠️ | drift is not "very slow": `perMinute > max / 30` (the bar fills by drift alone in under half an hour) |
| DB7 | ❌ | a doom global read anywhere (conditions, ink, gates, `statsWhen`, `cancelOnGlobal`, `startOnGlobal`) is not declared in `globalVariables`, or `doom_level`'s declared value is not `start`, or a threshold global's is not `false`; `doom_threshold_<id>` naming no threshold |
| DB8 | ❌ | something other than the server writes a doom global: a `set_global` of `doom_level` or `doom_threshold_*` in any list, an ink `#set_global`/`~` assignment of one, or either in `exportGlobals`' import side |
| DB9 | ❌ | a threshold's `actions` hold a `give_item` (as DL14) or a `doom_add` (no chains); an action key outside `action_key_table.json` |
| DB10 | ⚠️ | under `reveal: "end"`, an `at: "verdict"` `doom_add` whose amount differs between the twin outcome lists of one verdict value (`onRightGuilty`/`onWrongGuilty`, `onRightClear`/`onMissedGuilty`, shared or per-suspect): the bar would give the outcome away (§2.5) |
| DB11 | ❌ | a threshold with no `label`, or a `display: band` with no bands or a band not starting at 0 (the bar must always have words) |
| DB12 | ⚠️ | a source never used; a threshold that no source, drift or start can reach (`start + sum(positive amount × repeat) + drift cap < at`) |
| DB13 | ⚠️ | more than six thresholds, or two closer than 4 % of `max` (markers overlap on a phone) |
| DB14 | ❌ | `drift.perMinute` not a positive number; `drift.until` not an integer in `start..max`; `drift.from` not a declared global |
| DB15 | ⚠️ | d4: in a deduction case, a wrong outcome's `doom_add` amount (`onWrongGuilty`, `onMissedGuilty`) is not larger than a right outcome's (`onRightGuilty`, `onRightClear`) |
| DB16 | ❌ | a threshold that closes the case or ends the mission without a warned route: `verdict_close` or `fail_mission` not inside a `confirm_action` with a cancel label (the DL12 rule applied to thresholds); exempt when `at` is `max` and `doom.atMaxEnds` is `true` (an author who wants the hard ending says so) |

`statsWhen` gets its own two schema-level checks (keys only from `HOSTILE_STAT_KEYS`, each `condition` in the
shared grammar), reported under DB7's id when they read a doom global.

## 7. The build in packets

Each packet follows `docs/agents/DEDUCTION_BUILD_BRIEF.md` (worktree, commits by explicit path before tests,
shared-file owners, the handover rule at about 150k tokens, a report of at most 15 lines). Order: A, then B,
then C and D and E in parallel, then F, then G and H, then the optional I and J. Shared files and their single
owner per packet: `core/game.js` (DB-D, one install line), `ui/hud-lanes.js` (DB-D, one selector),
`apply-actions.js` and `action_key_table.json` (DB-D), `game.rb` (DB-C, the memo and unions only),
`deduction_case.rb` (DB-C, the extraction and the `doom_add` branch), `games_controller.rb` and
`config/routes.rb` (DB-C), `scenario-schema.json` (DB-E).

| Packet | Model | Scope | Proof |
|---|---|---|---|
| **DB-A** Contract freeze and fixtures of data | **Opus** (`opus55`) | Settle the owner's answers (§8) into this document; the JSON schema fragment for `doom`, the action and `statsWhen`; the `action_key_table.json` row text; the **conformance vectors** `test/fixtures/doom/vectors.json` (start, sources applied, ticks with gaps, `from`, `until`, falls, crossings in order); DT0 baseline; DT1 grep | vectors reviewed; DT0 numbers recorded in the build log |
| **DB-B** The pure model, JS and Ruby | **Sonnet** | `systems/doom-model.js` (level, drift, crossings, readout text, aria text) and `lib/break_escape/doom_model.rb`, both pure, both run over the vectors | `bin/test-js test/js/doom-model.test.mjs`; `bin/rails test test/lib/break_escape/doom_model_test.rb`; the two agree on every vector |
| **DB-C** Server | **Sonnet** (an Opus review in DB-H) | `app/models/break_escape/doom.rb` (concern: record, `apply_doom_source!`, `doom_tick!`, `doom_mark_ran!`, crossing and the action split), the extraction of the server-run half of `run_deduction_actions!`, the `doom_add` branch, the memo and unions in `game.rb`, the bootstrap view and `savedDoom`, three routes on `with_game_lock` | `test/models/break_escape/doom_test.rb`, `test/controllers/break_escape/doom_routes_test.rb` (every row of §3.2 and the behaviour list of §5), DT5, DT10, the deduction Rails tests unchanged; rubocop clean |
| **DB-D** Browser | **Sonnet** | `systems/doom-bar.js` (installer, ticker with visibility and VM pause, `doom_add` client path with the request queue and retry on network failure only, effects runner, events), `ui/doom-bar-ui.js` and `css/doom-bar.css` (bar, markers, card, collapsed pill, themes, reduced motion), `doom-strings.js`, the `doom_add` case and ink tag, the `TOP_BAR` selector, the install line, `window.__test.doom` (read level, apply a source, advance a fake tick) | DT2, DT3, DT4, DT6, DT9; `test/js/doom-bar-ui.test.mjs` (aria attributes, readout per format, marker shapes, batching, reduced motion, held toasts) |
| **DB-E** Validator | **Sonnet** | `scripts/validate_social/doom.rb`, DB1 to DB16, the schema fragment, a lint fixture per rule (good and bad) | `test/js/validator-doom.test.mjs` (spawns the validator, as `test/js/validator-social-deduction.test.mjs` does; one failing and one passing case per id); DT7 corpus diff: zero lines outside the showcase |
| **DB-F** Showcase scenario | **Opus** (`opus55`) | `scenarios/showcase_doom_bar/` (below): scenario, ink, walkthrough, a bridge proof `tools/playtest/doom-bar-proof.mjs` (the `*-proof.mjs` pattern of `tools/playtest/`) | validator clean (`--no-graph`), ink compile, dialoguelint, inkcheck, loopcheck, door alignment; DT1 still empty outside it |
| **DB-G** Scripted runs | **Haiku** (a Sonnet run checks any "stuck" or "blocked") | the showcase bridge end to end on the keyless server (port 3043): rise from a lever, a threshold's toast and door, a reload mid-drift (same level, no replayed threshold), a hidden tab for 3 minutes (no drift), the effects replay after a reload, the train check | the bridge's step table pasted; train check GREEN; DT8 |
| **DB-H** Adversarial review | **Opus** (`opus55`, "review" in the launch description) | the server half: forging (§3.2), double runs, lock order with the deduction routes, reload races, the bootstrap view, the opt-in invariants | findings file `reviews/DOOM_R1.md`; Sonnet fixes tagged findings; delta round until clean |
| **DB-I** Lodge wiring | **Sonnet**, from the lodge plan's next revision (Opus writes that revision) | replace the tide board's count conditions (`EH_LODGE_PLAN.md` §10.1) with `doom_threshold_*` reads, the outcome lists' `doom_add`s, the undercroft thresholds; the board object stays as diegetic flavour reading `doom_level` | the lodge's own proofs; the lodge sim covers the new levels |
| **DB-J** Boss hook (optional) | **Sonnet** | `statsWhen` in `npc-hostile.js` (read at turn-hostile, through `applyHostileStats`), schema, DT4 | `test/js/npc-hostile-stats-when.test.mjs`; the showcase's Warden scales |

**The showcase scenario (`showcase_doom_bar`, DB-F).** Small, three rooms, about ten minutes, no case, so it
proves the bar is not lodge-only; a second variant file adds a two-suspect case to prove the deduction
wiring.
- **Rooms:** a pump house (start), a flooded gallery, a sluice room.
- **The bar:** `label: "Water"`, `style: "tide"`, `max: 100`, `start: 10`, `display: unit` in feet, drift
  `perMinute: 2` (`from` set when the player reads the foreman's note; `until: 60`), `expectMinutes: 10`.
- **Sources:** `wrong_valve` (+20, repeat 2, an object's `triggerOnInteract` on the wrong valve), `bell` (+10,
  a trigger on ringing the bell), `pump_primed` (−15, repeat 1, a lever behind a puzzle; exercises a fall if
  §8 Q1 allows it, else dropped).
- **Thresholds:** `gallery` at 40 (the gallery door to the shortcut closes: a server `set_global` read by a
  `playerMayPassIf`), `warden` at 70 (`reveal_hostiles` the Warden, whose `statsWhen` reads `doom_level`),
  `sluice` at 100 (a warned `confirm_action` ending, testing DB16).
- **Case variant:** two suspects (`when: "anytime"`, `reveal: "now"`): `onWrongGuilty` +25, `onRightGuilty`
  +5, a fight start naming via the KO verdict.
- **Bridge steps:** level 10 at start; read the note (drift starts); fake 5 ticks (level 20); wrong valve
  (40, `gallery` passed, door gate holds on the server); reload (40, no toast replay); case variant: a wrong
  call (+25, `doom_level` in the verdict answer's `serverGlobals`); a forged sync of `doom_level: 0`
  (ignored); the Warden's HP at turn-hostile matches the band.

## 8. Open design questions for the owner (through BE0)

Each has a recommendation; the build follows it unless the owner says otherwise.

| # | Question | Options | Recommendation |
|---|---|---|---|
| Q1 | **Can the level fall?** (a ward lamp, a right call that "slows the tide") | (a) rises only; (b) authored falls allowed, thresholds stay passed | **(b)**, authored only, thresholds latched. It gives the player something to do about the pressure, which is more fun than watching it; DB4 warns on a fall in a client-run list |
| Q2 | **What does drift count?** | (a) all time with the page open; (b) only while the page is visible; (c) as (b) and paused while a VM console has focus | **(c)**, with `pauseInVm` defaulting to true: a SAFETYNET player working in the VM should not be punished for the hacking part. Minigames and chats still count (they are short) |
| Q3 | **What does the readout show?** | (a) a number; (b) the mission's unit or band words; (c) nothing but the bar | **(b)**, mission's choice of `percent`, `unit` or `band`; never a countdown. The lodge: feet of water |
| Q4 | **What happens at `max` by default?** | (a) the engine ends the mission; (b) nothing: the threshold at `max` (if any) decides | **(b)**. The lodge's `max` runs the warned forced close into the hostile finale, never a hard fail (d21b: little punishment). DB16 requires a warned route unless the author sets `atMaxEnds` |
| Q5 | **Does a right call also raise the level a little?** (d4: a guesser reaches the end faster) | (a) only wrong calls; (b) every naming, wrong ones much more | **(b)** for the lodge: right +5, vouched +10, wrong +15 on a 100 scale; DB15 enforces wrong > right |
| Q6 | **The fight start (d17): when does it raise the level?** | (a) at the first punch; (b) at the naming the fight makes (the verdict the server grades) | **(b)**: one rise per naming, graded by the server, never doubled; the first punch keeps its warning toast, which now says the fight counts as naming them |
| Q7 | **Sound and art for a rise** | (a) reuse an existing UI sound and CSS only; (b) a new swell sound and themed bar art | **(a) for v1**; new sound or PixelLab art only through BE0 later (the d20 rule) |
| Q8 | **Where on screen?** | (a) the top bar beside the timer; (b) the bottom dock by the hearts; (c) a side gauge | **(a)**: it is mission state like the objectives and the timer, and the dock is the player's own body (health, tray). A full-width strip on phones |
| Q9 | **Can the player hide it?** | (a) always shown; (b) collapsible to a pill; (c) can be turned off | **(b)**: it stays on screen when it matters, but can be small |
| Q10 | **Show the threshold labels in advance?** | (a) always; (b) "?" until the level is near (`hideLabelsUntilNear`); (c) markers hidden | **(a) by default, (b) per mission**: knowing what is coming is the "fun pressure"; a mission that wants a surprise keeps the marker but hides the words |
| Q11 | **More than one meter in a mission?** (exposure and a tide together) | (a) one in v1; (b) several | **(a)**: one bar keeps the HUD readable; the data shape allows `meters[]` later (§2.6 C) |
