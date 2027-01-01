# Doom bar: design (owner decision lodge d7=b)

Status: **built (DB-A to DB-J landed); synced to the code on 3 Dec 2026 ("Doom docs: match the code after 3 Dec changes"). Rev 5.1** (2026-12-03; rev 5 was `dbcfd29a8`; round 5 folded, the review loop closed at its cap), for the owner's Q7 answer
(`missions/OWNER_ANSWERS_2026-12-03.md`) and the four round 4 minors (`reviews/DOOM_R1.md`, "Round 4 (delta)",
`bf97d2fdd`; the review loop closed there). Rev 4 was `9a21495e2`, rev 3 `a4702cb59`, rev 2 `576c02b6f`, rev 1
`7f8e0e192`. For the deduction build (worktree `/data/be-deduction`, branch `build/deduction`). Line numbers were
read at `bf97d2fdd` plus the tree's unstaged edits on that day; re-read before building. The owner has answered
Q7 and Q12 (§8); nothing is left open.

**What changed in rev 5.1.** Round 5 (`reviews/DOOM_R1.md`, "Round 5 (delta, rev 5)", `385bee57b`) is folded; **the
review loop is closed at round 5, its cap, with no blocker open**, so there is no round 6. **R5-M1:** the readout
cap is no longer a fixed 64 px. It is sized **once at install**, to the mission's widest possible readout (every
band label; the `unit` and `value` forms at 0 and `max`; "100%" for `percent`), measured in the active skin with
its fonts loaded, **clamped to 64 to 128 px**; the rail column takes that width and keeps it for the session
(re-measured only on a theme or zoom change), so the lanes never move with the text and `rightRailLeft` stays
fixed. At 128 px every skin fits 8 characters, so **DB11 warns over 8 characters, not 7**. DT4 gains a cap-fit row
per skin with fonts loaded, and the render's V test uses the 128 px worst case. **n1:** `relayout` lives inside
`startHudLanes` and has no hook, so "through the existing relayout" was wrong; `placeDoomBar()` now runs on its
own `resize` and a ResizeObserver, then calls `window.hudLanesRelayout()` (§1.1). **n2:** `computeLanes` defaults
`rightRailLeft = vw`, and D5 and D9 list the new inputs. **n3:** the highlight gradient direction is corrected
(an unturned gradient is a sheen along the top; the rail turns it `to right`); the 28 px is 32 in `cyberpunk`; the
`.combat-button-label` citation is dropped. **n4:** `cyberpunk` gets its own `plain` accent. **n5:** the phone
strip's text gets an outline so it reaches 4.5:1 over the fill. **n6:** the W3 baselines also cover the
inventory strip and Punch and Block. **n7:** DB20's `rfid`-with-`access` warning no longer depends on "only
opener". **DB-C's start gate** needs main merged first (`72ddf5a4f` is on `origin/main`; the gate fails today).
Scope changes by packet are in §7; §9.6 maps every finding.

**What changed in rev 5.** **Owner Q7 = (a)**, with the note "Use the art ui skin for the bar -- similar to the
health bar, but longer maybe vertically along the right hand side." So v1 has no new art or sound, and the bar
is drawn in the **health bar's skin** (§1.1 "The look"): the theme's thin 9-slice frame (`--ui-square-*`), the
`--ui-bar-track` track and the two-tone fill with a 2 px highlight on its leading edge, stepped as the health
fill is (`css/ui-themes.css:614-649`), and the theme's heading font for its one line of text. The fill takes the
theme's `--ui-accent`, not the health red, so it is never read as a second health bar. Threshold markers are
CSS diamonds or **existing** icons (§1.2). **The default place is now a long vertical rail on the right-hand
side (V)**: right edge on the music anchor's, from 8 × zoom below the anchor to 8 × zoom above the dock (the
inventory strip and Punch/Block), at most 480 × zoom long, 64 to 128 × zoom wide with its readout cap (rev 5.1). It fills
upwards. The notify and message lanes keep clear of it (one new measured value in `hud-lanes.js`), and the
timer never moves for it. **Fallbacks:** when the rail would be shorter than 120 × zoom of track (wide screens at
a raised HUD zoom: 900 to 1100 px wide at zoom 2 or more, 1280x720 at zoom 3), the bar is horizontal under the
music button, beside the timer (W2), or the anchor-width pill (W3); phones keep rev 4's strip. **Rev 4's W1 (top
centre) is dropped.** On wide screens nothing moves the timer now, so round 4's **n2 and n3 vanish** there; the
timer moves only under the phone strip, unconditionally, where n3's "measure the timer unmoved" rule is kept
(§1.1). The render was re-run with the real CSS and a real rail element
(`/data/tmp/scratch/ded-doom5/render5.mjs`): **392 rows, 0 failures outside the listed baselines**, every bar
inside the screen; DT4's assertions are rewritten for the rail. **Round 4 minors:** n1, DB20's `rfid` case is
turned round (§3.2, §3.5, DB20); n2 and n3, as above; n4, the dependency is T517 at `72ddf5a4f`, DB-C's start
gate is `git merge-base --is-ancestor 72ddf5a4f HEAD`, and four unlock log lines print a secret today, not one
(§3.5, §7, DT14). Q12 = (a) is recorded (§8). §9.5 maps all of it.

**What changed in rev 4.** **R3-M1:** a locked `pin` or `password` lock with no `requires` opens today to a
hand-made `POST unlock` with an empty or missing attempt, because the server compares `"" == ""`
(`game.rb:5313-5316` for doors, `:5438-5441` for objects), so a threshold's culvert door could be opened at any
level. The fix ("a blank `requires` never validates") is **not** the bar's: BE0 is landing it on main as its
own train, as one helper for the door and object paths that also covers combination, cryptex and the other
lock types, and drops the plain-text log of the secret (`:5440`). The bar **depends** on it: the build merges
main once that fix has landed, **before DB-C starts**, and DB-C's tests only verify the dependency (DT14);
they re-implement nothing (§3.2, §3.5, §7). A check of the other lock types (§3.5) finds no other blank-answer
hole, but `key` (a lockpick opens it) and client-trusted `rfid` without an access list, `biometric`,
`bluetooth` and `ble` can be opened without the answer, so DB20 now warns when a threshold's only-opened room
uses one. **R3-M2:** the timer box is 88 × zoom px tall in the default theme (108 in `cyberpunk`), so "under
the timer" broke the 120 × zoom limit. **W2 now sits beside the timer, not below it**: its top is always the
music anchor's bottom + 4, and its left limit clears the timer's right edge whenever the timer reaches that
low. W3 and the phone strip no longer go under the timer either: like W1, they move the timer under the bar
(`body.has-doom-top`). Every layout's bar now ends by 106 × zoom px (W1 by 40), checked by re-running the
round 3 reviewer's headless render with the rev 4 rule (196 rows, 0 over, 0 intersections outside the
recorded baselines; §1.1). DT4 gains (g) for the notify lane under a moved timer, and themed and
`cyberpunk` rows. **Minors:** `doom-age-game.rb`'s guards are written down (n1); W3 is the anchor's width and
its stacking is stated (n2); DB12/DB20's "only opener" is defined, with a ⚠️ for a conditioned threshold
`unlock_door` (n3); the general split-gate gap is queued for the plan owner (n4, §9.4); the culvert shows its
hint on the first refused entry (`maxAttempts: 1`) and the walkthrough says it is not a code puzzle (n5).
§9.4 maps every round 3 finding.

**What changed in rev 3.** The showcase's culvert no longer relies on a gate: a gate never opens for a player
from outside (`door-gates.js:68-74`), and `playerMayPassIf` only lets him through a gate that is already open
(`openToPlayer`, `:655-658`). The `gallery` threshold now runs the existing `unlock_door` on a locked culvert
room; the server runs `unlock_room!` (`game.rb:150-156`), the effect opens the sprites
(`apply-actions.js:349-370`), and `unlockedRooms` carries it over a reload. A new lint, **DB20**, counts a
threshold's top-level `unlock_door` as that room's opener and refuses the unsafe forms; DB12 makes an
unreachable sole opener an error (R2-M1). §3.5 now says a door opens through `unlock_door` and a guard's gate
lets the player tailgate. On wide screens the fall-back is no longer a full-width strip: the bar goes to the
**right column under the music button**, kept clear of the objectives column by its width, and, when even that
is too narrow, to a pill the width of the music button. The full-width strip is used only under
`body.hud-compact`. The bar always stays within the top 120 px × zoom, and DT4 asserts it (R2-M2). The timer's
offset comes from the bar's measured bottom (`--doom-top-clear`, n2), and NPC bubbles avoid the bar (n1).
DB18 is now ❌, `serverOnly` means "named in any deduction list", and ink tags are covered (n3). `atMaxEnds` is
cut, `revealsOutcome` is specified, and `hideLabelsUntilNear` is one mission-level boolean (n7). `pauseIn: "vm"`
also pauses on a blurred window, and that is kept on purpose (n12). R1 m11's `--skip-ink` clause is withdrawn,
so DB3's ink half always runs (n6). The other minors are n4 (replays in order, one queue), n5 (doom answers go
through `applyServerWrites`), n8 (seed `doom_level`), n9 (`owner:` keyword), n10 (bridge time through a
row-edit helper, not fake ticks), n11 (held toasts before `showWhen`), n13 (owners) and n14 (DB16 covers
`show_end_screen`). §9 maps every round 2 finding.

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
declinable offer, never a forced close, and "G10 closed" is withdrawn (M9). `statsWhen` landed as DB-J (7513c403d): a
foe can take stronger numbers when a global condition holds, and pre-placed hidden variants stay the plain route (m2). All 13 minors are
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
long vertical bar down the right-hand side, in the health bar's art skin, with a marker for each threshold
(a horizontal bar under the music button on short screens, a strip on phones). When the level reaches a threshold the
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
  `aria-valuemin/max/now`. It is hearts (`assets/icons/heart.png`, `heart-half.png`, `health-ui.js:37-44`) or a
  bar, chosen in the menu's Display page (`html[data-health-style]`, `ui/display-settings.js:38`, `:74-75`;
  default hearts), mounted beside the player portrait at the bottom left (`health-ui.js:65-73`).
- **The art UI skin (rev 5).** `<html data-ui-theme>` picks one of seven skins (`general`, `spy`, `cyberpunk`,
  `crt`, `eldritch`, `circuit`, `secops`; `css/ui-themes.css:1-26`). Each skin only sets variables
  (`:29-72` for `general`, `:122-164` for `cyberpunk`); the rules draw the HUD from them. The art is 2x
  PixelLab 9-slices under `assets/ui/themes/<theme>/`: `frame.png` (`--ui-frame-*`, panels and the timer,
  rule `:748-765`), `button.png` (`--ui-button-*`, Punch and Block, `:530-545`) and the thin set `thin/frame.png`
  (`--ui-square-*`, 8 px, 10 in `cyberpunk`: inventory slots, HUD buttons and **the health bar**). The gauge
  colours `--ui-bar-outline`, `--ui-bar-frame`, `--ui-bar-track`, `--ui-bar-fill`, `--ui-bar-fill-hi`
  (`:66-71`) are shared with the NPC bars in the world (`ui/theme-colours.js:31-37`). Text tokens: `--ui-text`,
  `--ui-text-dim`, `--ui-text-glow`, `--ui-accent`, `--ui-heading-font` (`'GNF'`), `--ui-heading-transform`,
  `--ui-heading-spacing` (`:52-63`).
- **The health bar** (`[data-ui-theme][data-health-style="bar"] .health-bar`, `ui-themes.css:614-628`): 154 x 28
  px, a `--ui-square-*` border image (the thin frame), `--ui-bar-track` behind, `image-rendering: pixelated`. Its
  fill (`:635-640`) is `linear-gradient(var(--ui-bar-fill-hi) 0 2px, var(--ui-bar-fill) 2px)` with
  `transition: width 0.25s steps(8, end)`; notches every fifth are a 2 px `--ui-bar-track` line drawn by
  `.health-bar-track::after` (`:642-649`). At a quarter health it pulses with a `--ui-danger` drop shadow
  (`:651-658`). There is no text on it.
- **The right-hand side today.** Top: the music anchor (`top: 14px; right: 14px`, a flex row of the VM button
  when shown, the music button and the menu button, `music-widget.css:6-11`, `hud.css:581-586`, `#hud-menu-button`
  `ui-themes.css:412-422`), ending at 76 × zoom; its panel opens under it (`#music-widget-panel`, `top: 82px;
  right: 14px`, 300 px wide, z-index 9999, `music-widget.css:55-67`). The notify lane: `#notification-container`
  `right: 20px`, 600 px wide (`notifications.css:5-15`), placed by `computeLanes` with `DESKTOP_RIGHT = 20`
  (`hud-lanes.js:30`, `:177-183`) from `max(topBarBottom, 78 × zoom) + 8` down. Bottom right: Punch and Block
  (`#combat-buttons`, `right: 24px`, two 68 px themed buttons and labels, `hud.css:142-171`,
  `ui-themes.css:524-528`), above the inventory strip (108 px themed, `ui-themes.css:579`), both in the lanes'
  `DOCK` (`hud-lanes.js:462`). `#toggle-buttons-container` (`panels.css:470-478`) is empty in the page
  (`app/views/break_escape/games/show.html.erb:142-145`) and `.phone-access-button` (`npc-barks.css:255-263`) is
  not created by any script (grep of `public/break_escape/js`), so neither has a box today. The objectives column
  is on the left on wide screens.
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
  cannot negate or compare. It **never opens a gate**: a gate opens for its `openFor` NPCs, for a held
  credential, or from inside; a bare click from outside never opens it (`door-gates.js:68-74`).
  `openToPlayer` returns false unless the gate is already open (`:655-658`), so the global only decides
  whether the player may walk through an **open** gate. The server's viaPass credit also needs the room to be
  on an NPC's route (`in_npc_route_room?`, `game.rb:188`, used at `:518-519`). So a gate with no guard
  never opens for the player, whatever its global says (R2-M1).
- **Room unlocks:** `unlock_room!` (`game.rb:150-156`) adds the room to `player_state['unlockedRooms']` and
  saves; the bootstrap's `unlockedRooms` keeps it open after a reload. A locked PIN room with no `requires`
  can be opened only by an `unlock_door` event or flag reward (the validator's own warning,
  `scripts/validate_scenario.rb:2650-2653`), **once main's blank-`requires` fix has landed**. Until then the
  pad never opens it, but a hand-made `POST unlock` with `method: "pin"` and no attempt does
  (`game.rb:5313-5316`, `""` equals `""`; R3-M1, §3.5).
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

### 1.1 What it looks like and where it sits (M6; rev 5, owner Q7)

**The look: the health bar's art skin (Q7 (a), rev 5).** No new art and no new sound in v1. The bar is built
the way the health bar is (§0.1, `css/ui-themes.css:614-649`), from the active skin's own variables, so it
matches all seven skins with no per-skin rule:
- **Frame and track.** A `--ui-square-image` border image (`--ui-square-slice`, `--ui-square-px`: the thin
  9-slice, 8 px, 10 in `cyberpunk`) with `image-rendering: pixelated`, over `--ui-bar-track` clipped to the
  padding box. The channel inside the frame is 12 px, so the track is `calc(12px + 2 * var(--ui-square-px))`
  thick: **28 px (32 in `cyberpunk`, where the health bar stays 28)**; the health bar is 28 in every skin.
- **Fill.** The health fill's two-tone gradient,
  `linear-gradient(var(--doom-fill-hi) 0 2px, var(--doom-fill) 2px)`. An unturned `linear-gradient` runs top to
  bottom, so the 2 px highlight is a **sheen along the bar's top, the whole length**, not a leading-edge line
  (rev 5.1, n3). The horizontal forms and the strip use it **unchanged**; the vertical rail turns it `to right`,
  so the sheen runs down the track's left side. (`to left` would put a 2 px line at the fill's tip.) Changes step like the health fill (`steps(8, end)`; 0.6 s for a
  rise, §1.3). The colours are `--doom-fill: var(--ui-accent)` and `--doom-fill-hi: color-mix(in srgb,
  var(--ui-accent) 55%, #fff)`, **not** `--ui-bar-fill`: the health bar (red in most skins, amber in `crt`) can
  show at the same time, and a second bar in its colour would read as health. In `cyberpunk` the accent
  (`#ff4fd0`) is the health fill's pink (`#ff3ec8`), so one line in the doom stylesheet,
  `[data-ui-theme="cyberpunk"] #doom-bar { --doom-fill: var(--ui-bar-frame); }` (cyan `#41f0fb`), gives `plain` its
  own hue there (rev 5.1, n4); `tide` sets its own colours. DB-D2's contrast check adds "for `plain`, the fill
  hue differs from `--ui-bar-fill`". The accent against `--ui-bar-track` is 6.2:1 or better in all seven skins, so
  §1.4's 3:1 holds. The health bar's quarter-health pulse is not copied
  (§1.3: no nagging).
- **Styles** (`plain`, `tide`, `doom`, `exposure`, §2.1) set only `--doom-fill` and `--doom-fill-hi`, as CSS
  colours under the bar's root class; the frame and track always come from the skin. `plain` uses the skin's
  accent. v1 builds `plain` and `tide`.
- **Typography.** One line of text on the bar, the **readout cap**: the same thin frame, `--ui-heading-font`
  at 12 px, `--ui-text`, `--ui-text-glow`, `--ui-heading-transform` and `--ui-heading-spacing`, as the theme's
  other heading text (`ui-themes.css:551-554`). **The heading font is not always GNF** (rev 5.1, R5-M1): it is
  GNF only in `general`, `spy` and `secops`; `cyberpunk`, `crt` and `circuit` use Press Start 2P and `eldritch`
  Pixelify Sans, and six skins set `uppercase` with 1 to 2 px spacing. (The `.combat-button-label` of `hud.css:220-226`
  is fixed GNF at 10 px and is not a model.) A 64 px cap has a text box of only 44 px (40 in `cyberpunk`), which
  cut even "2 ft" and "100%" in the Press Start skins and "Exposed" in `general`. So **the cap is sized once at
  install**: its width is the widest readout the mission can show (every band label; `unit` and `value` at 0
  and `max`; "100%" for `percent`), measured in the active skin **after its fonts have loaded**
  (`document.fonts.ready`), clamped to **64 to 128 px**, and then **fixed for the session**: re-measured only on a
  theme or zoom change. The rail column takes that width, so the box never changes with the text and the lanes it
  pushes (`rightRailLeft`) never move with it. At 128 px (108 px of text) every skin fits 8 characters (Press
  Start: "SWELLING" and "CRITICAL" are 104 px). A readout that still does not fit is cut with an ellipsis and is
  whole in the tooltip, the card and the accessible name (DB11 ⚠️ over 8 characters). The mission's `label`
  ("Tide") is not drawn on the rail: it is in the tooltip, the card and the accessible name (§1.4). The
  horizontal forms draw the label left of the track, as rev 1, in the same font.
- **Tooltip and card** use the skin's panel frame (`--ui-frame-*` and `--ui-surface`, the rule at
  `ui-themes.css:748-765`, which the doom stylesheet's selectors join by their own rule, not by editing that
  list), and open to the rail's left.
- **Zoom.** The bar's selector takes `zoom: var(--hud-zoom)` in the doom stylesheet, as the HUD list does
  (`css/hud.css:8-24`; positions are zoomed too, `hud.css:5-7`), so every number below is CSS px × zoom.

**The rail's box.** `#doom-bar.doom-bar--rail` is a column **as wide as its cap, 64 to 128 px** (R5-M1; set once at install, kept
for the session): the cap at the top (that width x 32 px, 36 in `cyberpunk`), a 4 px gap, then the track,
right-aligned, with a 12 px gutter to its left for the marker glyphs (§1.2). The box is fixed for the session,
so the lanes it pushes never move with the readout. Every "64 × zoom" below is that width × zoom; the render
and DT4 use the 128 px worst case for the objectives clearance (condition 2).

**The layout.** The UI picks one on every HUD relayout from the **shown** rects (`shownRect`,
`hud-lanes.js:466-473`) of `.objectives-panel`, `#music-widget-btn-anchor` (which also holds the VM button,
`vm-controls-widget.js:63-65`, and the menu button), `#scenario-timer-display` and the dock's top (`dockTop`
from `measureHud`, `hud-lanes.js:494-498`: the inventory strip, the portrait group, Punch and Block, the hearts).
The timer's `.hidden` is `opacity: 0` (`hud.css:523-526`), so a hidden timer still counts. **Every decision reads
the timer's unmoved rect** (round 4 n3): its rect with `body.has-doom-top` off, or its own height placed at its
CSS `top`. A layout that moved the timer and then measured the moved timer could undo itself on the next
relayout (relayouts fire on toasts, captions and resizes, `hud-lanes.js:1196-1226`).

**V, the right-hand rail (the default; wide screens, not `body.hud-compact`).**
- `position: fixed; right: 14px` (the anchor's right edge), z-index **1030** (under the timer's 1040 and the
  objectives' 1300, over the music anchor's 1010, which it never meets).
- **Top:** the anchor's bottom + 8 × zoom (84 × zoom). **Bottom:** `dockTop` − 8 × zoom. **Length:** `min(bottom
  − top, 480 × zoom)`, hung from the top, so a tall window gets a long bar and not a pole.
- **Taken when** (1) the track (length − cap − 4 × zoom) is at least **120 × zoom** long, which leaves room for
  six markers (DB13); (2) the rail's left edge (anchor right − the cap width × zoom, 128 × zoom in the render's worst case) is at least 8 px right of the
  objectives column's **right edge** (only its right edge, never its height, as rev 3, so a collapse or expand
  never changes the layout); and (3) the rail is 8 px clear of the timer's unmoved rect (the timer is centred,
  so this never fails in the render; it is a cheap guard).
- **The timer never moves** under V, and `body.has-doom-top` is not set. The notify lane's top is unchanged.
- **What else is on the right, checked.** The music anchor is above the rail by construction. Punch and Block
  (bottom right) and the inventory strip are in `dockTop`, so the rail ends 8 × zoom above the higher of them,
  and follows them when they appear or the tray gains a scrollbar (`--tray-scrollbar`). **How (rev 5.1, n1):**
  `relayout` lives inside `startHudLanes` and places only the lanes (`hud-lanes.js:1149-1154`, `:1196-1226`); it
  has no hook and dispatches no event, and a rail-form bar is not in its ResizeObserver list (`:1200`), so the
  existing relayout does **not** move the rail. DB-D2's `placeDoomBar()` runs on its own `resize` listener and a
  ResizeObserver over the anchor, the timer, the objectives panel and the dock (`dockTop` changes when Punch and
  Block hide on a KO, `ui/hud.js:280-285`, with `--tray-scrollbar`, or on a HUD-size change), also
  decides V against W2 again, and then calls `window.hudLanesRelayout()` (the precedent: `crypto-workstation.js:99`,
  `minigame-manager.js:203`), so the rAF-deferred lanes pass (`:1152`) reads the **placed** rail and never a stale
  `rightRailLeft` or `topBarBottom`. (A pre-measure hook in `run()` would work too, but is a further
  `hud-lanes.js` change; it is not taken.) `#toggle-buttons-container` and
  `.phone-access-button` have no box today (§0.1); if either gains one, it is in `TOP_BAR` or the bubbles'
  list already, and DT4 (a) catches a meeting. The music panel, when open, covers the rail's top (`top: 82px`,
  z-index 9999 over 1030); that is a transient panel the player opened, and nothing is lost under it.
  Minigames, dialogs and the laptop and VM popups (z-index 2000 and up) cover it as they cover the HUD.
- **The lanes keep clear of the rail** (the one change in `hud-lanes.js` beyond the selector). The notify lane
  runs down the right from under the top bar, where the rail is, and toasts are above everything (z-index 2001),
  so a toast would hide the rail. `measureHud` measures `#doom-bar.doom-bar--rail` on its own (it is **not** in
  `TOP_BAR`, so it never enters `topBarBottom`) and returns `rightRailLeft`, its shown rect's left, or `vw` when
  there is none. `computeLanes` gains that one optional input, **defaulting to `vw`** (`rightRailLeft = vw` in its
  destructuring, or a non-finite value read as `vw`; without it `min(vw − 20, undefined − 8)` would be NaN, and
  every existing call and test omits it) (rev 5.1, n2): on a wide screen the notify lane's right edge is
  `min(vw − DESKTOP_RIGHT, rightRailLeft − LANE_GAP)` and its width `min(notifyWidth, that edge − clearLeft)`
  (today `:177-183`); the message lane's side margin is `max(SIDE_GUTTER, vw − rightRailLeft + LANE_GAP)` on
  both sides, so it stays centred (`:184-186`). With no rail both are today's numbers (D5, DT4 (i)). The
  narrowest notify lane in the render is 285 px (900x600, zoom 1.5), against 600 at zoom 1 on a 1280 px window.
- **NPC bubbles** keep their own HUD avoid list (`HUD_SELECTORS`, `systems/npc-world-bubbles.js:92-101`).
  `#doom-bar` joins it, so bubbles never draw under the bar in any layout. Without the bar the selector
  matches nothing (D9, DT4 (f); owner DB-D2) (rev 3 n1).

**Fallback for short wide screens: horizontal, under the music button.** When V is refused (in the render
only for a raised HUD zoom on a short window: 900x600, 1000x700 and 1100x700 at zoom 2 and 3, and 1280x720 at
zoom 3; never at zoom 1 or 1.5, never at 1920x1080), the bar is horizontal, in the same skin: label left, the
28 px track, readout right, at most 240 × zoom wide, the fill growing to the right with the markers above it.
`#doom-bar:not(.doom-bar--rail)` is in `TOP_BAR` (`hud-lanes.js:459`), so these forms enter `topBarBottom` and
the notify lane goes under them, as in rev 4.
- **W2, beside the timer** (rev 4, unchanged but for the thickness). Top = the anchor's bottom + 4 × zoom (80 ×
  zoom); right edge = the anchor's; left limit = `max(objectivesRight, timerRight) + 8` when the timer's unmoved
  rect reaches below `top − 8`, else `objectivesRight + 8`; width = `min(240 × zoom, anchorRight − leftLimit)`.
  Under 160 × zoom the label is dropped (`doom-bar--nolabel`; it stays in the accessible name). It ends at 108 ×
  zoom (112 in `cyberpunk`). The timer does not move.
- **W3, the anchor-width pill**, when W2 would be under 96 × zoom wide: the collapsed form (icon and readout),
  exactly the anchor's width (132 or 202 × zoom), right edge on the anchor's, at W2's top. **It no longer moves
  the timer** (rev 5): if the pill would come within 8 px of the timer's unmoved rect, it goes 4 × zoom below the
  lower of the anchor and the timer instead ("W3-under"). W3 arises **only** when the anchor already overlaps the
  objectives column (a W2 width under 96 × zoom with an anchor at least 132 × zoom wide), so the pill is partly
  under the objectives (z-index 1300 over 1030). That is a degenerate HUD (zoom 3 at 1100 px wide or less, and
  1280x720 at zoom 3 in `cyberpunk`). **The W3 and W3-under baselines also overlap the inventory strip or Punch and
  Block** (rev 5.1, n6): of the W3 rows 20 meet only the objectives, 4 the objectives and Punch and Block, 4 the
  objectives and the inventory strip; 14 W3-under rows meet the objectives, Punch and Block and run past 120 ×
  zoom, and 14 the objectives, the strip and the same. At z-index 1030 the bar draws over the strip (1000) and
  under Punch and Block (1100). In those rows the existing timer (z 1040, 324 px tall at zoom 3) already overlaps
  the strip, so the HUD is degenerate before the bar arrives; DT4 (a)'s blanket exception for the baseline rows
  already covers it. DT4 records W3 rows as baselines for (a), and W3-under rows for (a) and
  (b) (the pill ends below 120 × zoom). They are not designed around.
- **W1 is dropped.** Rev 4's top-centre bar moved the timer and sat in the middle of the screen, the opposite of
  the owner's note; every size and zoom that took W1 in rev 4's render takes V in rev 5's.
- So **on a wide screen nothing moves the timer.** Round 4's n2 (the W3 timer move leaving a 900x600 screen
  at zoom 3) and n3 (W3's conditional move flip-flopping) **vanish**: both were about W3 moving the timer.

**Phones (`body.hud-compact`, `hud-lanes.js:87-93`, `:1058-1061`): the strip, as rev 4.** The objectives element
is the pill, not a column. The strip is `left: 8px; right: 8px` (zoomed), in the same skin, **28 px tall** (32
in `cyberpunk`; rev 4's 22 px had no room for the thin frame's text channel), the label and readout in 10 px
theme font inside the track. **The text is drawn over the fill**, where `--ui-text` on `--ui-accent` is only 1.2:1 to
2.7:1, so the label and readout take a 1 px `--ui-bar-outline` text outline (four `text-shadow`s) or sit on a
track-coloured chip, enough for 4.5:1 against the fill and the track (rev 5.1, n5; §1.4). Its `top` is 4 × zoom below the lower bottom of the objectives pill and the music
anchor: 80 × zoom in every render row, so it ends at 108 × zoom (112 in `cyberpunk`). A vertical rail is not used on phones: the right edge there holds the anchor and
Punch and Block, and the notify lane is full width.
- **With a timer element** (shown or `.hidden`) the UI adds `body.has-doom-top`, and one rule in the doom
  stylesheet moves the timer under the strip: `body.has-doom-top #scenario-timer-display { top:
  var(--doom-top-clear, 46px); }`, with `--doom-top-clear` on `body` set to the strip's measured bottom divided
  by the timer's zoom, plus 6, as `setPx` does (`hud-lanes.js:519-521`). The selector outranks
  `[data-ui-theme] #scenario-timer-display` (`ui-themes.css:749`), which sets no `top`, and nothing writes the
  timer's `style.top`. The class is added only by the installer, so without `doom` the timer never moves (D3).
  The timer's real box is themed (an 18 px frame in the default skin, 28 in `cyberpunk`, `ui-themes.css:29-33`,
  `:125`), 88 × zoom tall (108).
- **The move is unconditional** when a timer element exists, and its one condition, **the move's limit**, reads
  the timer's unmoved rect (n3): the timer moves only if the moved timer still ends at least 8 px above the
  viewport's bottom. If not (only 844x390 at zoom 2 in the render), the strip goes 4 × zoom under the unmoved
  timer, and DT4 records that row as a baseline for (b). DT4 (h) checks that two relayouts in a row give the
  same layout and timer top.
- z-index 1030, so the objectives sheet (1300) covers the strip while it is open.

**Render check (rev 5).** `/data/tmp/scratch/ded-doom5/render5.mjs` (adapted from rev 4's
`ded-doom4/render4.mjs`; page `ded-doom5/page5.html`) loads the real `ui-themes.css`, `hud.css`, `objectives.css`,
`music-widget.css` and `notifications.css`, with the objectives panel, the timer, the anchor (VM, music, menu),
the inventory strip, Punch and Block, and a **real rail element** styled from the skin's variables as above. It
places the rail by this section's rule and measures it; it takes the lanes from the real `computeLanes`
(imported from `hud-lanes.js`) with the rail clearance above; the horizontal forms and the strip are computed
from measured rects as in rev 4, at the 28 px thickness. Rows: `general` and `cyberpunk`, the timer present and
absent, Punch and Block on and off, the VM button on and off, 900x600 to 1920x1080 at zoom 1, 1.5, 2 and 3, and
compact 390x844, 800x600 and 844x390 at zoom 1, 1.5 and 2 (output `ded-doom5/out5-rev5.txt`): **392 rows, 0
failures outside the baselines**: no intersection with the objectives, the timer, the anchor, Punch and Block,
the inventory strip, the notify lane or the message lane; every bar inside the screen; every rail ending 8 ×
zoom above the dock; every horizontal bar and strip within 120 × zoom. Layouts: V 208, W2 56, W3 28, W3-under
28, strip 68, strip-low 4. Rail tracks run from 240 to 666 px. Baselines: the 56 W3 and W3-under rows (the
anchor already over the objectives) and the 4 strip-low rows (844x390, zoom 2). Fonts fall back to Courier, so
text widths are approximate; boxes come from borders, padding and the fixed cap.

**Render check with the built view (DB-D2, 3 Dec).** `tools/playtest/doom-hud/rows.mjs` runs the real
`ui/doom-bar-ui.js`, `css/doom-bar.css` and `ui/hud-lanes.js` in headless Chromium with the skins' fonts loaded
(`general` and `cyberpunk`; the timer shown, `.hidden` and absent; Punch and Block and the VM button on and off;
900x600 to 1920x1080 at zoom 1, 1.5, 2 and 3; compact 390x844, 800x600 and 844x390 at zoom 1, 1.5 and 2):
**696 rows, 0 failures outside the baselines** for (a) to (i) and the relayout call (n1). Layouts: V 312, W2 84,
W3 28, W3-under 56, strip 200, strip-low 16. **Baselines, by name:** W3 (28 rows: the pill meets the objectives,
and in 4 + 4 of them Punch and Block or the strip); W3-under (56 rows: also over 120 x zoom, and, because the pill
sits below the half-height line that `measureHud` reads, the notify lane cannot go under it, so (c) is a baseline
there too); and the 844x390 zoom 2 phone rows (24: `strip` 8 and `strip-low` 16, which meet the strip or Punch and
Block, the HUD being degenerate before the bar arrives). `tools/playtest/doom-hud/extra.mjs`: the cap-fit row
(percent, `unit` and band labels of 8 characters, in all seven skins at zoom 1 and 2: the cap is 64 to 128 px
wide, fits every readout and does not change) and the dynamic row (Punch and Block shown and hidden with the rail
placed: the rail's bottom follows `dockTop` and `hudLanesRelayout` is called), 43 rows, 0 failing. Two rules the
render found: the strip ignores an open objectives sheet on a phone (it covers the screen and is not the pill), so
opening or closing it never changes the layout (DT4 (d)); the cap is measured only after `doom-bar.css` and the
heading font have loaded.

**Proof (DT4, rev 5):** a recorded HUD at 900x600, 1000x700, 1100x700, 1280x720, 1920x1080, 390x844 and 844x390,
with the timer shown, `.hidden` and absent, the objectives panel expanded and collapsed, at `--hud-zoom` 1, 2
and 3 (compact 1 and 2), the VM button on and off, **Punch and Block on and off**, in the default (`general`)
skin, plus one row per size in `cyberpunk` (the 28 px frame, 10 px thin frame). It asserts:
- (a) zero intersections between `#doom-bar` and the objectives panel, the timer (moved or not), the music
  anchor, `#combat-buttons` and `#inventory-container`, except the W3 baseline rows;
- (b) the bar's box is inside the viewport; a rail ends at least 8 × zoom above `dockTop` and is at least 120 ×
  zoom of track; a horizontal bar or strip ends within the top 120 × zoom px, except the W3-under and the
  844x390 zoom 2 baselines;
- (c) with a rail, the notify lane's top equals its value without `doom`, its right edge is at most the rail's
  left − `LANE_GAP`, and the message lane does not meet the rail; with a horizontal bar, the notify lane's top
  is no lower than the bar's bottom + `LANE_GAP`;
- (d) the layout (V, W2, W3 or strip) does not change when the objectives panel collapses or expands;
- (e) the timer's top is unchanged when `doom` is absent, **and in every wide layout** (V, W2, W3);
- (f) a bubble placed under the bar is moved off it;
- (g) on a phone with a timer, the notify lane's top is no lower than the moved timer's bottom + `LANE_GAP`;
- (h) two relayouts in a row give the same layout and the same timer top (round 4 n3);
- (i) with no `doom`, `measureHud` returns `rightRailLeft = vw` and `computeLanes` gives today's lanes.
Each baseline row is listed in the test by size, zoom and theme, so a new one fails.

The rest is as rev 1, placed for the rail:
- **The readout is words or a number the mission chooses** (`display`, §2.1): a percentage, a value with a
  unit ("2 ft") or the band's name ("Rising"). Never a countdown. On the rail it is the cap.
- **The card** (activate the bar's button): label, readout, the mission's one-line description, each
  threshold with its label and passed state, the last three rises with their reasons. It opens to the rail's
  left, top-aligned with the cap (under a horizontal bar, below it). Closes on Escape, a second activation or a
  tap outside.
- **Collapsed form** (Q9): from the card or the Display menu. On the rail it is the cap alone, in place (the
  track hides); in the horizontal forms it is the pill (icon and readout). Never hidden.

### 1.2 Threshold markers

- A notch at each threshold's level: a 2 px `--ui-bar-track` line across the fill, the health bar's notch
  technique (`.health-bar-track::after`, `ui-themes.css:642-649`), but at the thresholds' levels, not every
  fifth. Beside it, a small glyph: on the rail in the 12 px gutter to the track's **left**; on a horizontal bar
  above the track.
- **Glyphs use existing art only (Q7 (a), rev 5).** The default is a CSS diamond (8 px, a `--ui-bar-frame`
  outline, filled with `--doom-fill` once passed). A threshold's `icon` (and the bar's own, for the pill) maps to
  an icon that already exists in `assets/icons/`: `skull` to `ransom_skull.png` (24 px), `alarm` to
  `mark-exclamation.png` (16), `eye` to `visible.png` (8), `door` to `padlock_32.png` (32), each drawn at most
  12 px, `image-rendering: pixelated`. `bell` and `wave` have no existing art, so they draw the diamond in v1
  (the key stays valid; new art is Q7 (b), later). A passed marker changes shape as well as colour: the diamond
  fills, an icon is shown at full opacity instead of 0.45, and `mark-tick.png` (16 px, drawn at 8) sits on it.
- **Labels sit to the rail's left, in a tooltip, never on the bar:** hover a marker for its label ("50: the
  circle stirs") in the skin's panel frame, left of the rail at the marker's height; focusing the bar shows the
  next mark's tooltip (the markers are inside the bar's button, so they take no focus of their own); every label
  is in the card and the next one in the meter's `aria-valuetext` (§1.4). With the mission-level boolean
  `doom.hideLabelsUntilNear: true` (§2.1; default false), every not-yet-passed marker's label reads "?" until
  the level is within 15 % of `max` below it (Q10). The label is a spoiler, not a secret: the bootstrap
  still carries it and the browser hides it. One key per mission, no per-threshold form (n7).
- At most six markers (DB13 ⚠️); two closer than 4 % of `max` warn.

### 1.3 How a rise feels

**Fun pressure, not cheap stress**: the player always knows what raised the level and what the next mark
means, and nothing nags.

| What happened | Bar | Sound | Toast (notify lane) | Screen reader |
|---|---|---|---|---|
| **Drift** | the fill creeps; no pulse | none | none | none (the value is there on focus) |
| **A rise** (a source) | the fill grows over about 0.6 s in 8 steps (up the rail), the frame glows once with the skin's `--ui-glow-filter`, "+N" for 2 s beside the cap | `playUISound('alert')`, quieter (Q7 (a), settled) | "**The tide rises.** <reason>", unless the source has `toast: false`; a reason that repeats inside the fold reads "Wrong call (×2)" (H-n1) | the toast's own live region speaks it (H-m5, §1.4) |
| **A threshold passed** | the marker fills with a tick and pulses once; the bar shakes 2 px once (sideways on the rail) | the same swell | "**<threshold label>**" plus the threshold's `toast` line; a warning toast, also when drift crossed it, **except after the case closes** (below) | the toast's own live region speaks it (H-m5) |
| **A fall** (Q1) | the fill shrinks over 0.6 s; "−N" | `confirm` | "**The tide slackens.** <reason>" (unless `toast: false`) | the toast's own live region speaks it |

- **`toast: false` per source (m9):** the bar pulses and the bar's own live region speaks it (the only entries it speaks, H-m5), but no toast. The entry carries `quiet: true`, and `doom_changed` still fires. For a
  SAFETYNET "Exposure" meter with many small sources. Threshold toasts are never suppressed.
- No flashing red, no ticking, no heartbeat; the health bar's quarter-health pulse is not copied. **Reduced
  motion** (`prefers-reduced-motion: reduce`): no glow, pulse or shake, and no stepped transition; the fill
  jumps. One `@media (prefers-reduced-motion: reduce)` block in the doom stylesheet, as
  `ui-themes.css:1623-1628` does for the desktop wipe, plus the JS check before adding an animation class.
- Rises within 1.5 s (`riseFoldMs`) share one toast with the reasons joined and the summed amount (`summedTitle`, "{title} by {amount}"); rises and falls fold separately.
- **Toast order and holds (b6fd713cd, 6dab03078).** The bar updates at once; toasts follow the notify lane's hold rule (`notifications.js`, `HOLDABLE_TYPES` = `info`, `success`). A rise toast is `info`, so an open chat or minigame holds it until the panel closes. A mark toast is a `warning`, which the lane would show **at once, even over an open chat**, ahead of its own cause. So: when an answer passes a mark and the bar is shown, the pending rise fold is flushed first (the cause toasts now, not after 1.5 s), and the mark toast is raised with `{ after: 'held' }`: it stays a warning but waits behind whatever is held, so the cause shows first and the mark right after it when the hold releases. A mark with no cause toast in the same answer (drift, or a `toast: false` source) shows at once.
- **After the case closes, marks are silent.** Once the global `deduction_closed` is true, a crossed mark still latches, still runs its effects and still emits `doom_threshold` and `doom_threshold:<id>` (so the mark's own triggers set their globals), but it shows no toast and is not held for later (CONTRACT §8, lodge plan checklist row 18).
- **Before `showWhen` (n11).** While the bar is not yet shown, levels still change and crossings still run
  their effects (a gate, a reveal, a `set_global`). Their toasts and live-region announcements are **held**,
  not dropped (a held mark's `doom_threshold` carries `held: true`). When `showWhen` turns true the bar draws at
  the current level with no animation, `doom_shown` fires, and the held rises are folded into one "The tide
  rises" line with the summed amount, then the held mark toasts show once, in `at` order. A held toast is not
  saved: a reload before `showWhen` loses it, and the passed marker still shows. DB-D2 tests it.
- **`hideWhen`.** The name of a declared global, as for `showWhen`. While it is true the bar, its tooltip and its
  card are hidden and the toasts' lanes take back the space, whatever `showWhen` says; an open tooltip or card
  closes, focus leaves the bar, and the bar's live region says nothing (what it would have said is dropped).
  When it turns false the bar comes back. It only hides: level, drift, marks, effects, events and the runtime's
  toasts carry on as before, and nothing extra is saved. It must not name the `showWhen` global.

### 1.4 Accessibility (m1)

- The bar is a `<button id="doom-bar" aria-expanded="false" aria-controls="doom-card">` whose accessible name
  is "<label>: <readout>, details" ("Tide: 2 ft, details"). The meter is a **child** `<div role="meter">`
  with `aria-label` the mission's `label`, `aria-valuemin="0"`, `aria-valuemax` = `max`, `aria-valuenow` the
  level, and `aria-valuetext` the readout plus the next mark ("Tide: 2 ft. Next: the circle stirs at 3 ft."),
  the `health-ui.js:48-53` pattern. No element has two roles. The rail is drawn vertically but its roles,
  name and values are the same in every layout (`role="meter"` takes no orientation).
- Loud rises, falls and passed marks are spoken by the toast's own live region (`notifications.js`); the bar's own
  polite live region speaks only the quiet entries (`toast: false`), which have no toast, so nothing is read twice
  (H-m5). Drift never speaks. A button's children are presentational to assistive technology, so the meter's value
  text (with the next mark) is also held in a visually hidden `span#doom-meter-text` that the button's
  `aria-describedby` points at (H-m6)
- Every marker has a text label (DB11 ❌); the passed state is a shape change too.
- Contrast: fill (`--doom-fill`) against `--ui-bar-track` 3:1; the readout (`--ui-text`) against
  `--ui-bar-track` 4.5:1; the phone strip's text against the fill as well as the track, 4.5:1 (n5); for `plain`,
  the fill hue differs from `--ui-bar-fill` (n4); checked in all seven skins for `plain` and `tide` (DB-D2). UK English in engine strings.
- The cap's cut readout (ellipsis) is never the only copy: the whole readout is in the accessible name.

### 1.5 Engine-owned strings

`systems/doom-strings.js`, overridable per mission through `doom.strings`: `riseTitle` ("{label} rises"),
`fallTitle` ("{label} falls"), `passedTitle` ("{threshold}"), `cardNext` ("Next: {threshold} at {at}"),
`cardPassed` ("Passed"), `cardRecent` ("Recent"), `collapsed` ("{label}: {readout}"), `buttonName`
("{label}: {readout}, details") and `summedTitle` ("{title} by {amount}", a toast that folds several rises or
falls): nine rows. A key that is not one of them is ignored by the runtime and refused by the schema.

## 2. Data model (scenario JSON)

### 2.1 The top-level `doom` block

```jsonc
"doom": {
  "label": "Tide",
  "description": "The tide is rising in the undercroft. Mistakes bring it in sooner.",
  "style": "tide",                       // plain | tide | doom | exposure (default plain)
  "icon": "wave",                       // v1 draws existing icons only: skull, alarm, eye, door; others the diamond (§1.2)
  "max": 100,                            // positive integer, at most 1000; the level is an integer 0..max
  "start": 10,                           // integer, 0 <= start < max (default 0)
  "showWhen": "eh_briefing_done",        // optional (Q12): the bar draws once this global is true; default shown
  "hideWhen": "eh_case_closed",          // optional: the bar is hidden while this global is true (section 1.3)
  "hideLabelsUntilNear": false,          // optional boolean (Q10, n7): unpassed marker labels read "?" until near
  "display": { "format": "unit", "unit": "ft", "scale": 0.05, "decimals": 0 },   // the readout is value, one space, unit: author "ft", not " ft"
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
    "ward_lit":   { "amount": -10, "reason": "The ward lamp holds the water back", "toast": false },
    "seen_fight": { "amount": 3, "repeat": 3, "reason": "Someone saw you fight or shoot", "toast": false }
  },
  "witness": { "source": "seen_fight",   // optional: a fight or shot a bystander sees adds this source
               "line": "Someone saw that. Word will get around." },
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
- `hideLabelsUntilNear` a boolean (DB1). There is **no `atMaxEnds`** key: rev 2 named it as DB16's exemption
  but never specified it, and Q4 settles that nothing is forced, so it is cut (n7). A hard ending at `max`
  is not in v1; an author who wants one asks the owner (Q4).
- Threshold `actions` may hold only: `set_global`, `complete_task`, `unlock_door`, `unlock_object`,
  `fail_mission`, `hint`, `emit_event`, `lighting_dip`, `tint_objects`, `reveal_hostiles`, `start_patrol`,
  `resume_patrol`, `confirm_action` (whose `onConfirm` follows the same list plus `verdict_close` and
  `show_end_screen`), `show_end_screen`. Banned: `give_item` (DL14), `doom_add` (no chains), `grant_fact`,
  `grant_facts`, `deduction_tamper`, `verdict`, `lose_ally` (M4; the bar grants, fades and judges nothing,
  matching the lodge's condition 16, `EH_LODGE_PLAN.md:635`). DB9.

**Seen fight (`witness`).** Optional, `{ "source", "line" }`. The browser
(`systems/fight-witness.js`) reports the source once per fight, or per shot outside a fight, when a bystander within
10 tiles (320 px) has a clear line to the player: walls and closed doors block, open doors do not, darkness and facing
are ignored. A fight is a standing hostile person within 10 tiles, in any loaded room, while `playerInFight` holds; it ends after 10
seconds without that. Nothing is polled while the player is knocked out. The hostile, knocked out, held asleep, tide
creatures, case members, people in dormant rooms and the shot's target are not witnesses. The source's `repeat` caps
the total; the server refuses the source once the deduction finale record exists. `line` shows once, on the first
answer that applied (or says it was already applied), and the browser saves `doom_witness_told`. With that set at
load, a fight beginning within 10 seconds counts as already charged. `source` is fired by nothing else (DB23).

**Why `sources` and not an inline amount.** A rise from a client-run list reaches the server as a request,
and the server must not take an amount from the browser. With named sources the browser says only which
authored rise happened; the server looks up amount and limit. It also puts a mission's whole balance in one
table. (Rejected alternative: inline amounts indexed by path; the path becomes a fragile API.)

### 2.2 The action

```jsonc
{ "type": "doom_add", "source": "bell_rung" }
```

- Keys: `source` (required, a declared source id) and `revealsOutcome` (optional boolean, default false; it
  means only "the author accepts that this rise's timing gives away a hidden outcome", and it turns DB10's
  ❌ into a ⚠️, §2.5). `condition` works as on every action. The `action_key_table.json` row is
  `"doom_add": { "required": ["source"], "optional": ["revealsOutcome"] }` (`type` and `condition` are
  allowed on every action, the table's `_comment`, `scripts/action_key_table.json:2`), so DB9's "key outside
  the table" never fires on `revealsOutcome` (n7). The server and the browser ignore `revealsOutcome`.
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
| `added` | offset: after each apply, the level then minus `start` and the drift then (an integer, may be negative) | the level (`start + added + drift`) clamped to `0..max` at each apply: `added = clamp(level + amount, 0, max) - start - drift` (R1 M2) |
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
| apply a source that any deduction list names | refused (`reason: "server"`) | `serverOnly` in the memo (§3.5; DB18 keeps the two kinds apart) |
| apply a negative source early | **possible**, once per `repeat` | no server can time a client-run list; DB4 ⚠️ on a fall in a client-run list |
| skip a client-run rise | possible | as any trigger; rises that matter to the case are server-run |
| stop its own drift (block ticks, report a VM) | possible, slows only itself | the pause signals and visibility are client-reported |
| speed the drift (spam ticks) | no effect | each tick adds at most the server time since the last, capped at the 90 s grace |
| pass a threshold without its level | impossible | crossings come only from the server's level |
| open a threshold's door before its level with a hand-made `POST unlock` (`method: "pin"` or `"password"`, empty or missing attempt) | refused, **once main's blank-`requires` fix has landed** (a dependency, §3.5; R3-M1) | today `requires.to_s == attempt.to_s` passes `"" == ""` (`game.rb:5313-5316`, objects `:5438-5441`); after the fix a blank `requires` never validates. DT14 and bridge step 6 check it |
| open a threshold's door by another method | refused for `pin`/`password` (`unlock_method_matches_lock?`, `game.rb:5159-5161`, `:5283`) | DB20 ⚠️ a threshold-only room whose lock type opens without its answer (`key` to a lockpick; `rfid` **with** an `access` list, which any held card the list admits opens, `game.rb:4507-4510`; client-trusted `biometric`, `bluetooth`, `ble`). An `rfid` lock with a blank `requires` and **no** `access` list refuses everything (`:4504-4505`, `rfid_requires_card` nil for an empty `requires`, `:4530-4531`), so it is safe (round 4 n1) |
| run a threshold's server actions twice | no | `crossed` is checked under the lock |
| run a threshold's client effect twice | no (at most once) | the browser marks `doom_ran:<token>` before running, as the case does (§3.4) |
| skip a threshold's **client** effect (a patrol start, a confirm) | yes, accepted (D-m6) | a client can pre-mark `doom_ran:<token>` so the effect never runs. The server actions have already run at the crossing; the case's `ded_ran:` works the same way |

**Threat model in one line (m13):** a client can always stop its own drift and can skip its own client-run
rises; it can never inflate drift, forge an amount, cross a mark, or write a doom global. Time is only
`OpsLog.clock` (one clock per app host; skew matters only if two hosts serve one game in turn, and the
90 s grace bounds the error).

### 3.3 Drift: server time, on the narrow row (M8, Q2)

- **The ticker.** Only a scenario with `drift` starts it. While the page is visible and none of the
  `pauseIn` conditions holds, the browser sends `POST doom/tick` every 60 s with an empty body. **Pause edges
  (H-m2):** the browser samples the pause state every second (`pauseWatchMs`). On the way **in**, it sends one
  tick at once (forced, past the pause check) to close the counted interval, so play up to now is counted. On the
  way **out**, it sends `POST doom/tick { resume: true }`: the server counts that tick's gap as 0 and only
  restarts `lastTickAt`, so a pause shorter than a tick period no longer counts as drift. A tick already in flight
  makes the edge tick a no-op. The pause signals: `vm` = `isVmContextActive()` (`systems/vm-context-pause.js:36-49`); `conversation` = the current
  minigame is a person or phone chat; `minigame` = any other open minigame (both read
  `window.MinigameFramework.currentMinigame`, as `vm-context-pause.js:38-40` does).
- **What `vm` covers (n12).** `isVmContextActive` is wider than "in the VM". It is true for the VM launcher
  or flag station, the VM Controls overlay, a **hidden document**, or a **window that lost focus to something
  outside the page** (`vm-context-pause.js:44-48`; focus moving into the page's own iframe does not count,
  `:63-69`). So the default `["vm"]` also pauses drift while the player reads a lab sheet or a walkthrough in
  another window. **This is wanted, and kept.** The blur clause is how the page sees a SPICE or VNC console in
  its own window (`:11-13`), and a pause only ever favours the player (§3.2: a client can always stop its own
  drift). A mission that wants drift to run while the window is blurred sets `pauseIn: []`. Visibility is
  separate and always applies: a hidden page never ticks, whatever `pauseIn` says. DB-D1's tests cover each
  case: no ticks while hidden (any `pauseIn`), while blurred with `["vm"]`, and while the launcher is open;
  ticks while blurred with `pauseIn: []`; with `"conversation"`, paused in a chat and running in a
  non-chat minigame; with `"minigame"`, the reverse.
- **The server counts the gap, not the tick:** `gap = OpsLog.clock - lastTickAt`; a gap up to 90 s is added
  to `activeMs`, a longer one adds nothing; `lastTickAt` = now; a body of `{ "resume": true }` (JSON `true`
  only) counts the gap as 0 whatever it was. A reload, a night away, a hidden tab or a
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
`doomEffects: <every issued effect whose `doom_ran:<token>` mark is not stored>`, not only this request's
(H-m1): a crossing whose answer was lost reaches the browser on the next answer, and the browser's `doom_ran:`
marks de-duplicate the rest. Every route that can move the level already calls it:
the deduction routes (`games_controller.rb:2796`, `:2030`), the case's door, container, item and flag answers
(`:1363`, `:1427`, `:1530`, `:1920`, `:2654`, which run `onEarn`), and the two doom routes. In the browser,
`StateSync#applyServerWrites` (`state-sync.js:372`) gains one guarded line at its end:
`if (answer?.doom) window.doomBar?.applyAnswer?.(answer, clientTs);`. Every caller listed in §0.2 already
reaches it whenever `serverGlobals` is present, and a level change always writes `doom_level` into
`serverGlobals`. So a wrong call that crosses a mark in a mission **with no drift** runs that mark's effect
from the verdict answer itself; `deduction-runtime.js` needs no change. Without `doom` the server never sets
the flag and the browser line never fires (D5, DT5, DT12).

**The doom routes' own answers (n5).** The browser hands a `doom/add` or `doom/tick` answer to
`stateSync.applyServerWrites(answer, clientTs)`, with `clientTs = stateSync.nextClientTs()` taken when the
request is sent, exactly as `deduction-runtime.js:237-241` does. It never calls `applyAnswer` directly:
that would skip `serverGlobals` (the threshold globals and their `set_global` keys) and the m3 ordering.
`applyServerWrites` then reaches the bar through its one new line.

**Ordering (m3).** `applyAnswer` keeps the highest `clientTs` it has applied and ignores a `doom` view from an
older request (the `applyServerWrites` rule, `state-sync.js:380-383`); effects are never dropped by that rule
(the marks decide).

**The browser runs each effect at most once (M3), exactly as the case does** (`deduction-runtime.js:278-304`):
for each effect whose `doom_ran:<token>` global is not true, write `doom_ran:<token> = true` with
`writeGlobal` and a sync, **then** run the actions with `source: 'deduction_server'` (so `unlock_door` opens
the sprites and `unlock_object` skips its POST, `apply-actions.js:341`, `:359`, with no change there; the name
means "the server already ran this"). Mark then run means at most once; a reload between mark and run loses
that effect, which the case accepts too. Effects in one list run in order.

**An effect that holds a top-level `confirm_action` waits for an idle player first (L6 R1 B1, CONTRACT §8).**
The offer must not open over a chat or a starting fight, where it would be lost. `runEffects` polls every
250 ms (`idlePollMs`) and proceeds after one continuous second (`idleMs`) of `playerBusy({ minigame, confirms,
fights, combat })` being false (`systems/player-idle.js`, shared with the debrief): no open minigame (a
conversation is one), no open `gameConfirm`, no unsettled first-punch fight request, no ending-check overlay,
BondVisualiser or pending delayed NPC mapping, not knocked out, and no fight (a live hostile within its own
attack range, a chaser closing in, or a hit on the player in the last 4 s; an in-range hostile stops counting
after 20 s with no hit, and a `koImmune` one never counts). **The mark is written when the wait ends, immediately
before the actions run.** While it waits, the token is held in memory, so a replayed answer queues no second
wait; later effects in the list queue behind it. Reload rules: a reload **during** the wait leaves the mark
unwritten, so the saved effect is offered again on load, once; a reload **after** the confirm showed and before it
was answered drops the offer (the mark was written; at most once), and only another route remains, which is why
DB16 demands one. So the offer is never shown twice and is lost only after it was shown. Uninstalling the bar
during a wait leaves the mark unwritten. Effects with no `confirm_action` run at once. The server side: pending effects are those whose `doom_ran:<token>`
is not true in `player_state['globalVariables']`; `prune_doom_effects!` drops the marked ones at the start of
every doom request and every deduction request (beside `prune_deduction_effects!`,
`deduction_case.rb:941-952`), so the record shrinks. `savedDoom.effects` in the bootstrap carries the pending
ones. No `doom/ran` route, no `ran` list. (`deduction_ran?`/`deduction_mark_ran!` are the case's issued-once
guard; the doom bar's is `crossed`.)

**The shared runner (M4).** The server half of `run_deduction_actions!` (`deduction_case.rb:555-603`) is
extracted to `run_server_actions!(actions, token, owner:, record:)`, where `owner` is `:deduction` or `:doom`
and `record` is a **getter** (a lambda), not a hash, because a `complete_task` save can replace `player_state`'s hashes mid-list (`:563`):
`-> { deduction_record! }` for the case, `-> { doom_record! }` for the bar. The getter is called only by the
two branches that store: `fail_mission` writes `record.call['missionFailed'] = true` and the effect store
appends to `record.call['effects']`. So a doom-only mission never creates a deduction record. The grant
branches are unchanged and already safe without a case (`deduction_cell_ids` and `earn_cells!` return `[]`,
`:43-48`, `:73-75`), and thresholds may not hold them anyway (DB9). The `doom_add` branch lives in the runner
and switches on `owner`, never on the getter: under `owner: :doom` it is refused with a log line (no chains;
DB9 also bans it). Calling the getter to tell the records apart would create the record (n9). Under
`owner: :deduction` it calls `apply_doom_source!(source, server: true)`, which is a no-op with a log line when
there is no doom record. The sticky check in `merge_global_variables!`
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
  `[id, at]`, the `serverOnly` source ids and each source's `[amount, repeat, reason, quiet?]` (`quiet: true` for a `toast: false` source; both are copied into the `recent` entry at apply). Bounded by authoring.
- **`serverOnly` (n3)** is **every source named in any deduction list**
  (`deduction_actions_of_type(config, 'doom_add')`, `deduction_case.rb:314-316`, which flattens the case's
  lists). It is not "named only in deduction lists". The server memo is built from `scenario_data` and cannot
  see `#doom_add:` ink tags, so "only" could not be computed. `doom/add` refuses a `serverOnly` source with
  `reason: "server"`. A source used both ways would be unsafe: a server-run apply raises `applied`, and the
  browser's next client-run `n = 1` would then be answered "done", so that rise would be lost (§3.6).
  So **DB18 forbids the overlap as an error**, ink tags included.
- **`doom_level` is seeded (n8).** `initialize_player_state` also writes
  `player_state['globalVariables']['doom_level'] = start` beside the record. Without it, the declared default
  (`start`, not falsy) would differ from the absent stored value, and every load's first sync would log
  "Ignored a client write to read-only global" (`game.rb:994-1000`: only `nil`, `false` or `''` count as an
  unchanged default). Threshold globals default to `false` and need no seed.
- **Doors and gates (R2-M1).** A door opens through a threshold's top-level **`unlock_door`**: the server runs
  `unlock_room!` (`game.rb:150-156`) inside the crossing, the effect opens the door sprites in the browser
  under `source: 'deduction_server'` (`apply-actions.js:349-370`), and the room stays in `unlockedRooms`
  across a reload, a lost effect or a forged sync. That is the way for a door with no guard. A **guard's gate**
  can let the player **tailgate** once `doom_threshold_<id>` is true. These names are server-owned, so
  `playerMayPassIf: "doom_threshold_<id>"` is a server-checked gate (`gate_splits?`, `game.rb:295-300`), but
  it only lets the player through a gate that its `openFor` guard has opened (§0.5). A threshold never opens a
  gate by itself, and nothing closes a door (no `lock_door`, §0.5). A threshold's `unlock_door` must not
  target a split gated room, because that would be a second route past the gate credit
  (`check_gated_door_credit`, `scripts/validate_scenario.rb:7823-7841`; DB20). `concludeRequires.globals` can
  read the doom globals.
- **Dependency: a blank `requires` never validates (R3-M1).** A threshold's door is a locked `pin` (or
  `password`) room with no `requires`, so that only the threshold opens it. That holds only if the server
  refuses every attempt at a blank secret. Today it does not: the door branch's `pin`/`password` case is
  `room['requires'].to_s == attempt.to_s` (`game.rb:5313-5316`) and the object branch's is the same
  (`:5438-5441`), so an empty or missing `attempt` opens it (`games_controller.rb:1244`, `:1257-1258`). The
  gap exists on main too. **The fix is T517, commit `72ddf5a4f`** (round 4 n4), landed on main by BE0 as its
  own train: "a blank `requires` never validates" for `pin` and `password`, on the door path and the object
  path (the other lock types already refuse a blank; see below), and **unlock logs print no secret**. Today four
  lines print a secret or an attempt: `game.rb:5253` (every attempt), `:5265` (a room's `requires`), `:5376` (an
  object's `requires`) and `:5440` (the object password check, required and attempt). The doom build does
  **not** re-implement any of it. The build merges main once T517 has landed and **before DB-C starts**; DB-C's
  start gate is `git merge-base --is-ancestor 72ddf5a4f HEAD` (§7), and DB-C's DT14 verifies the behaviour. If
  the gate fails when DB-C is due, DB-C waits; a threshold's door is not safe without it. (`72ddf5a4f` was in
  no local clone when round 4 and rev 5 were written; the gate is the check.)
  - **Other lock types, checked (rev 4).** `key`: `requires.present? &&` (`:5291`, object `:5417`), refuses a
    blank. `combination`, `cryptex`: `lock_answer_matches?` gives nil for a blank secret or attempt
    (`:5164-5181`), refuses. `flag` (objects): `actual_flag.present? &&` (`:5435`), refuses; a door with
    `flag` falls to the `else` refusal (`:5322-5324`). So `pin` and `password` are the only blank-answer
    holes. Some types open **without their answer**: `lockpick` opens any key lock the server sees as held
    (`:5294-5299`, `has_lockpick_in_inventory?`, `:920-933`); `rfid` **with** an `access` list opens to any held
    card the list admits (`rfid_lock_passes?`, `:4507-4510`); `biometric`, `bluetooth` and `ble` trust the client
    (`:5307-5312`, objects `:5424-5427`). They are not part of the fix, and a threshold's door must not rely on
    them (DB20 ⚠️). **`rfid` without an `access` list is safe** (round 4 n1, rev 4 had it backwards): it goes to
    `rfid_requires_held?` (`:4504-4505`), and `rfid_requires_card` returns nil for an empty `requires`
    (`:4530-4531`), so a blank-`requires` `rfid` lock with no `access` refuses every attempt. (The code comment
    at `:5300-5301`, "client-trusted as before", is stale; that is for the code's owner, not this design.)
  - **Object note for BE0's helper.** The object `pin`/`password` case has no `return true unless
    lock_in_force` (unlike `key`, `lockpick`, `rfid`, `combination` and `cryptex`, `:5414-5450`), so an unlocked object with a
    blank `requires` passes today only by `"" == ""`. DT14 checks that such an object (`locked: false`) still
    opens after the fix, through `method: "unlocked"` (`:5378-5388`) as the client sends it.

### 3.6 Routes

| Route | Row | Body | Answer |
|---|---|---|---|
| `POST /games/:id/doom/add` | `set_game` + `with_game_lock` (rare; reads the memo, loads `scenario_data` only on a crossing) | `{ source, n }` | `{ applied, reason? }` plus the §3.4 `doom`, `doomEffects`, `serverGlobals` |
| `POST /games/:id/doom/tick` | the narrow locked row (§3.3) | `{}`, or `{ resume: true }` after a pause (H-m2) | `204`, or `{ ok: true }` plus `doom`, `doomEffects`, `serverGlobals` when anything changed |

Both: `authorize @game, :show?`, a fixed parameter slice, `prune_doom_effects!` first, `404 { error: "no doom" }`
without a record. `config/routes.rb` gains two lines beside `:43-48`.

**`n`, the replay guard (m4).** The browser counts each client-run `doom_add` per source in a client global
`doom_sent:<source>` (written and synced before the POST) and sends `n` = that count. The server applies iff
`n > applied[source]` and `applied[source] < repeat`, then adds one. A replay (`n <= applied`) answers
`{ applied: false, reason: "done" }`. At load, the bootstrap's `savedDoom.applied` (client-run sources only)
is compared with each `doom_sent:<source>`, and **every** missing apply is re-sent, one request per `n` from
`applied[source] + 1` up to `doom_sent:<source>`, in order (n4). So two rises lost to a reload come back as
two. A source's replay is capped at 20 sends per load (`repeat` is at most 20, DB4, H-n2). All `doom/add` requests go through **one queue, one at a time**: the next is sent only when the previous
has an answer (or a 4xx). If `n = 2` landed before `n = 1`, the server would answer `n = 1` with "done" and
that rise would be lost. A rise queued offline and a reload before it lands is not lost, though its trigger
is already marked `trig_fired:`, and it is never applied twice. Network failures retry with back-off and hold
the queue; a 4xx is final and the queue moves on.

### 3.7 Save and reload (m8)

- **Bootstrap strip:** `filtered_scenario_for_bootstrap` (`game.rb:2659`) replaces `filtered['doom']` with
  its public view, beside `apply_deduction_public_view!` (`:2774`): `label`, `description`, `style`, `icon`,
  `max`, `start`, `showWhen`, `hideLabelsUntilNear`, `display`, `strings`, `drift` as `{ on: true, pauseIn }`
  only, and `thresholds` as `{ id, at, label, icon }`. **No `sources`, no threshold `actions` or
  `toast` text, no `drift.from`/`until`/`perMinute`.** Toast text travels on the crossing's answer (in its
  effect). The `scenario` route serves the same body (`games_controller.rb:342`), so DT10 checks that body.
- **`savedDoom`** (a `doom_bootstrap_keys` beside `deduction_bootstrap_keys`, `games_controller.rb:524`): the
  client view `{ level, crossed, recent, rev }`, pending `effects`, and `applied` for client-run sources.
- **On load** (the `game_loaded` event) the bar draws at the saved level with no animation or toast; missing
  client-run applies are re-sent (capped at 20 per source); pending effects run (mark then run; a threshold
  `confirm_action` first waits for an idle player and is offered once, §3.4); an immediate tick is sent when drift
  is on; the pause watch and the 60 s ticker run. A threshold passed before is shown passed.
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
- **Events** (on `window.eventDispatcher`, from `applyAnswer`). `doom_changed` `{ level, previous, delta,
  entries, initial }` when the level or the recent list moved (`entries` are the new `recent` entries, `quiet`
  ones included; `initial` is false for every answer). `doom_threshold` `{ id, at, label, toast, held }` once per
  mark, and **beside it `doom_threshold:<id>` with the same data** (75ed20f14), so a top-level trigger matches one
  mark (`"on": "doom_threshold:steps"`). A mark is announced once per page load: a threshold already in the saved
  `crossed` emits nothing on load. They fire in `at` order, **also after the case closes** (the toast is silent
  then, §1.3) and also while `held` (before `showWhen`). `doom_shown` `{ level }` fires once when `showWhen` turns
  true (never with no `showWhen`). The bar's own view and the tests read these; the answers reach the runtime only
  through `StateSync#applyServerWrites`.
- **Carry-over:** through a mirror global and the existing `exportGlobals`; no new carry code.

### 4.1 Stronger foes: what v1 offers (m2)

**v1 offers pre-placed hidden variants**, which work today with no engine change: author `dreamer_dim` and
`dreamer_risen` with their own `behavior.hostile` numbers (and `fightStyle: "guarded"` for a boss feel,
`fight-styles.js:7`), and reveal one from a threshold's `reveal_hostiles` or an `onClose` row whose
`condition` reads `doom_level`. **`statsWhen` (DB-J) is available** for a foe whose numbers should follow a global.

**DB-J** (landed, 7513c403d) added `behavior.hostile.statsWhen: [{ condition, <HOSTILE_STAT_KEYS> }]` (first
match wins). What it needed, from the code: `parseConfig` copies the key, since it rebuilds `hostile` from a
fixed list and drops anything else (`npc-behavior.js:735-750`); `configuredHostileStats` (`npc-hostile.js:51-59`)
evaluates it, and it then applies at turn-hostile (`:265`, `:270`) **and on restore** (`:232-236`,
`:246-252`), so a reload mid-fight re-reads the condition. DB-J accepts that (the level rarely falls; a foe
re-read after a rise is the intended effect) and says so in its test; it stores no band. **A fall then a rise heals an unhurt foe, by design:** an unhurt foe (HP at its max) takes the current max whenever the stats are re-applied, so one that was re-read at a lower level and then again at a higher one ends at the higher max, full. A hurt foe keeps its HP, capped at the new max, and a KO foe is left alone. It is a hostile-stats
hook, not a boss system. It reads any global, so it is useful without a doom bar too.

### 4.2 SAFETYNET uses

- **Exposure** (`style: "exposure"`, `display: band`: "Unnoticed", "Noticed", "Suspected", "Burned"; sources
  with `toast: false` for small slips): thresholds reveal patrols (`reveal_hostiles`, `start_patrol`), start a
  timer with `startOnGlobal: doom_threshold_suspected`, or let the player tailgate through a guard's gate the
  other way round (`playerMayPassIf` on a threshold global: the guard now waves the "contractor" through when
  he opens the gate for himself, §3.5); drift off. An unguarded door opens through a threshold's
  `unlock_door`. A threshold cannot close a door in v1.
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
   `measureHud` skips it when absent; `measureHud` returns `rightRailLeft` (`vw` when there is no rail) and
   `computeLanes` takes it as an optional input defaulting to `vw` (rev 5.1, n2), so every existing call and test
   gives today's lanes (DT4 (i)); `applyServerWrites`' new line is skipped without `answer.doom`;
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
   - `measureHud` returns `rightRailLeft`, and `computeLanes` gains one optional input defaulting to `vw` (rev 5.1,
     n2): DT4 (i). Nothing else in `hud-lanes.js` changes; the rail is placed by `placeDoomBar()` and calls the
     existing `window.hudLanesRelayout()` (n1);
   - `HUD_SELECTORS` in `npc-world-bubbles.js:92-100` gains `#doom-bar` (n1): DT4;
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
   - `check_pin_locks` (`validate_scenario.rb:2632-2653`) skips its "no PIN" warning for a room that a doom
     threshold's top-level `unlock_door` opens (one guarded line; the set is empty without `doom`) (DB20): DT7;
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
| DT1 Grep over `scenarios/` for `doom`, `doom_add`, `#doom_add`, `statsWhen`, `doom_level`, `doom_threshold_`, `doom_ran:`, `doom_sent:`, excluding the showcase and `eh_lodge` (its L4/L5 pre-wiring is expected, H-n6): empty | D4 | DB-A, again at DB-G |
| DT2 Node boot, no `doom`: zero listeners, `window` keys, DOM nodes, `body` classes, intervals, fetches and `writeGlobal` calls; the same with a saved game | D1, D7 | DB-D1 |
| DT3 Import every new module in a bare context: no side effects | D2 | DB-D1 |
| DT4 `computeLanes`/`measureHud` equal with and without an absent `#doom-bar` (`rightRailLeft = vw`); bubble placement equal with and without it (`HUD_SELECTORS`); **the recorded HUD of §1.1, rev 5 (seven sizes with 844x390, timer shown, `.hidden` and absent, objectives expanded and collapsed, zoom 1, 2 and 3, VM button on and off, Punch and Block on and off, `general` plus a `cyberpunk` row per size): asserts (a) to (i): no intersection with the objectives, the timer, the anchor, Punch and Block or the inventory strip; the bar inside the viewport, a rail 8 × zoom above the dock with at least 120 × zoom of track, horizontal forms within 120 × zoom; the notify lane's top unchanged and its right edge clear of the rail, the message lane clear of it; layout stable on collapse; the timer's top unchanged in every wide layout; bubbles; the phone strip's moved timer; two relayouts equal; no-doom lanes unchanged; with the baseline rows (W3, W3-under, 844x390 zoom 2) listed by name**; the action key table test green; **rev 5.1 rows: a cap-fit row per skin with the fonts loaded (`document.fonts.ready`): the widest readout of the mission, "100%", "2 ft" and an 8-character band label fit the installed cap (64 to 128 px, clamped) in all seven skins, and the cap does not change within a session; a dynamic row: Punch and Block hidden then shown with the rail placed, the rail's bottom follows in the next frame through `placeDoomBar()` and `hudLanesRelayout()`, and (c) still holds; the contrast row checks the strip's text against the fill (4.5:1) and, in `cyberpunk`, the `plain` fill hue against `--ui-bar-fill`; the W3 and W3-under baselines (which also meet the inventory strip or Punch and Block) stay listed by name** | D4, D5, M6, R2-M2, R3-M2, n1, Q7, round 4 n3 | DB-D2 |
| DT5 Rails: bootstrap and `player_state` byte-identical for `test_simple_success`, m01, sis01 and one deduction fixture; no `doom` key in their sync, door, verdict and finish answers; routes 404; deduction route answers and `player_state` unchanged after the extraction | D5, D6, D7, D9 | DB-C |
| DT6 CSS: not linked by the layout; every selector under the D3 list | D3 | DB-D2 |
| DT7 Corpus diff: DT0's runs repeated; zero changed lines outside the showcase | D8, D9 | DB-E |
| DT8 Full node suite and train check green at the landing hash | D9 | DB-G |
| DT9 Gate pin: `{}`, `{ doom: null }`, `{ doom: [] }` install nothing; `{ doom: { max: 10 } }` installs | D1 | DB-D1 |
| DT10 Rails: the showcase's bootstrap **and `scenario` route body** have no `sources`, threshold `actions`/`toast`, or drift numbers; a `reveal: "end"` fixture with a differing `doom_add` writes no `doom_level` before close | D10 | DB-C |
| DT11 Node: `#doom_add:x` in a chat with no `doom` block does nothing but warn (no request, no global) | D4 | DB-D1 |
| DT12 Node: `applyServerWrites` with an answer lacking `doom` calls nothing new; with `doom` and no `window.doomBar` it does not throw | D5 | DB-D1 |
| DT13 Rails: `reset` and `new_session` on a doom game leave a fresh record (level `start`, nothing crossed, no effects) and the memos reseeded; on a doom-free game no doom keys appear | D6, m7 | DB-C |
| DT14 Rails, **dependency check only** (R3-M1): with main's blank-`requires` fix merged, a locked `pin` door and a locked `pin` object with no `requires` refuse `method: "pin"` with a missing attempt and with `attempt: ""`; the same for `password`; a `pin` door with a `requires` still opens to its PIN and refuses a wrong one; an unlocked (`locked: false`) object with a blank `requires` still opens through `method: "unlocked"`; a threshold's `unlock_door` still opens the culvert; T517's refusal of a blank reaches the pad as a **wrong PIN**, not a scope refusal (a scope refusal sets `cancelled: true` and shows no hint, `pin-minigame.js:508-519`; bridge step n5's "first toast carries the hint" catches it in the browser), and no unlock log line prints a `requires` or an attempt (round 4 n4). It starts only once `git merge-base --is-ancestor 72ddf5a4f HEAD` passes. It calls `validate_unlock` and the `unlock` route as they are and re-implements nothing; if main's own tests already cover a row, DT14 names that test instead of repeating it | §3.2, §3.5 | DB-C |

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
a fall; **a threshold's `unlock_door` puts the room in `unlockedRooms` from a tick, a `doom/add` and a verdict
answer alike, the room loads after a reload with the effect unmarked and with it marked, and a forged sync
does not remove it** (R2-M1); `playerMayPassIf: "doom_threshold_<id>"` on a guard's gate splits it (a Rails
fixture, not the showcase); **`doom_level` is seeded at `start` and a first sync of the declared default logs
nothing** (n8); **a source in a deduction list is refused on `doom/add` with "server"** (n3); **two lost
client rises are re-sent as `n = 1` then `n = 2`, one at a time** (n4); the doom routes' answers reach
`applyServerWrites` with the dispatch `clientTs` (n5); under `owner: :doom` a `doom_add` creates no record and
logs (n9); a crossing before `showWhen` runs its effect and holds its toast until `showWhen` (n11); a late tick answer does not overwrite a
newer level (m3); an offline `doom_add` followed by a reload is re-sent and applied once (m4).

## 6. Validator rules (doom lints DB1 to DB23; DB21 and DB22 are described in the validator)

New module `scripts/validate_social/doom.rb` (`ValidateSocial::Doom.check(ctx)`), called beside
`Deduction.check` and `Triggers.check`, before the `social` early return (`scripts/validate_social.rb:71-75`).
It returns `[]` at once unless the scenario has a `doom` key, a `doom_add` action, a `#doom_add` tag or a
`statsWhen` key (D8). Prefix `DB`: `DL` ends at DL40 and `X` at X23 (grep of `scripts/validate_social/`,
2026-12-03), and no `DB<n>` id exists outside these planning files. Every ❌ fails the run whatever
`--strict-social` says (`validate_scenario.rb:9149`, `:9812`). The one `Doom.check` line in
`scripts/validate_social.rb` is DB-E's (n13).

| Id | Level | Rule |
|---|---|---|
| DB1 | ❌ | `doom` is an object; `max` a positive integer at most 1000; `start` in `0..max-1`; `label` 1 to 24 characters; `style`, `display.format` from their lists; `showWhen` a declared global; `hideLabelsUntilNear` a boolean; any other top-level `doom` key (including `atMaxEnds`, cut in rev 3) |
| DB2 | ❌ | thresholds: `at` an integer in `start+1..max`; ids unique, matching the pattern; ascending; no two at one level |
| DB3 | ❌ | every `doom_add` (any list, the deduction lists, ink `#doom_add:`) names a declared source; a `doom_add` or `#doom_add` without a `doom` block. **The ink half always runs**, whatever `--skip-ink` says: `ValidateSocial.check` runs regardless of it (`validate_scenario.rb:9692`), and the social modules read the `.ink` sources themselves (`validate_social/deduction.rb:1798-1803`, `validate_social.rb:258-282`), as DL12 does. R1 m11's `--skip-ink` clause is withdrawn (n6) |
| DB4 | ❌ / ⚠️ | ❌ `amount` not a non-zero integer with `|amount| <= max`, a source with no `reason`, a source id outside the pattern, `repeat` outside 1..20, `toast` not boolean; ⚠️ a negative source in a client-run list |
| DB5 | ⚠️ | drift ends the game before the content can: minutes for drift alone to reach **each** threshold that ends or offers the end (`verdict_close`, `fail_mission` or `show_end_screen`, also inside a confirm) (`(at - start) / perMinute`, only if `at <= until`) is under `expectMinutes` (default 45) |
| DB6 | ⚠️ | drift is not "very slow": `perMinute > max / 30` |
| DB7 | ❌ | a doom global read anywhere and not declared; `doom_level` not declared at `start`; a threshold global not declared `false`; `doom_threshold_<id>` naming no threshold |
| DB8 | ❌ / ⚠️ | ❌ anything but the server writes a server doom global: a `set_global` of `doom_level`, `doom_threshold_*` or a threshold's top-level `set_global` key elsewhere, an ink assignment of one, either in `exportGlobals`' import side; any authored use of `doom_ran:`/`doom_sent:`. ⚠️ a `set_global` inside a threshold's `confirm_action.onConfirm` (client-written) read by a door gate, a server-run condition or `concludeRequires` (M5) |
| DB9 | ❌ | a threshold's `actions` (or its confirm's `onConfirm`) hold a type outside §2.1's list: in particular `give_item`, `doom_add`, `grant_fact`, `grant_facts`, `deduction_tamper`, `verdict`, `lose_ally` (M4, m11); an action key outside `action_key_table.json`, or a required key missing |
| DB10 | ❌ / ⚠️ | under `reveal: "end"`, an `at: "verdict"` `doom_add` whose amount differs between twin outcome lists (shared or per-suspect): ❌, or ⚠️ when the action sets `"revealsOutcome": true` (m5) |
| DB11 | ❌ / ⚠️ | ❌ a threshold with no `label`; `display: band` with no bands or a first band not at 0. ⚠️ (rev 5) a readout that can be longer than 8 characters (a band label, or a `unit` readout at `max`): the rail's cap (at most 128 px, §1.1) cuts it with an ellipsis (§1.1); the whole text stays in the tooltip, card and accessible name |
| DB12 | ⚠️ / ❌ | ⚠️ a source never used; a threshold nothing can reach (`start + sum(positive amount x repeat) + (until - start) < at`). ❌ when that unreachable threshold is the only opener of a room ("only opener" as defined in DB20); the code prints that error under the id DB20 |
| DB13 | ⚠️ | more than six thresholds; two closer than 4 % of `max` |
| DB14 | ❌ | `drift.perMinute` not a positive number; `drift.until` not an integer in `start..max`; `drift.from` not a declared global; `pauseIn` holding a value outside `vm`, `conversation`, `minigame` |
| DB15 | ⚠️ | d4: a wrong outcome's `doom_add` amount (`onWrongGuilty`, `onMissedGuilty`) not larger than a right one's |
| DB16 | ❌ | a threshold that closes the case or ends the mission without a warned route: `verdict_close`, `fail_mission` or `show_end_screen` not inside a `confirm_action` with a cancel label (no exemption: `atMaxEnds` is cut, n7). **And (M9, n14):** a threshold whose confirm offers `verdict_close` when the case has no other close route (DL12's `close_routes`, `scripts/validate_social/deduction.rb:3008-3029`, minus the routes inside `doom.thresholds`), **or offers `show_end_screen` when the scenario has no other `show_end_screen` outside `doom.thresholds` and no `missionConclusion` aim**. A declined offer latches and never comes back, so either kind needs a second route |
| DB17 | ⚠️ | `driftBelowMarks: true` and `drift.until >= ` the first threshold's `at` (the lodge's D18: patience alone never reaches a mark) (m11) |
| DB18 | ❌ | a source named both in a deduction list and in a client-run list **or an ink `#doom_add:` tag** (n3). Only a deduction list's top-level actions count as server-run: a `doom_add` inside a `confirm_action`'s `onConfirm` runs in the browser, so it is client-run (H-m4; DB10's verdict-time sum ignores it too). The server refuses it from the browser (`serverOnly` is "named in any deduction list", §3.5), and a server-run apply would make the next client `n` read as a replay. Use two sources |
| DB19 | ⚠️ | a `statsWhen` that is not a list, or a row with no `condition` string, a condition the client's global-condition syntax does not read, an unknown row key, or no positive stat number; also a `statsWhen` anywhere but `npc.behavior.hostile` (DB-J landed: the engine reads `statsWhen`) |
| DB20 | ❌ / ⚠️ / credit | **A threshold's door (R2-M1).** *Credit:* a threshold's **top-level** `unlock_door` counts as an opener of its `room_id`. `check_pin_locks`' "locked PIN lock with no PIN" warning (`validate_scenario.rb:2650-2653`) is skipped for that room, through the guarded line in D9. When the graph is drawn (without `--no-graph`), `generate_dungeon_graph.rb` draws the threshold as the room's opener, and with no `doom` the graph is unchanged. ❌ `room_id` missing or naming no room. ❌ the room is a server-split gated room (mirror of `gate_splits?`). The existing split check reads only `target_room`, `roomId`, `room` and `connectedRoom` (`validate_scenario.rb:7832`) and so misses `room_id`, which is `unlock_door`'s only key (`validate_social/deduction.rb:3023`). ❌ `unlock_door` or `unlock_object` inside a threshold's `confirm_action.onConfirm`: that runs in the browser only, so the server never unlocks and refuses the room. ❌ the threshold is the room's only opener and DB12 finds it unreachable. ⚠️ the room is not locked, so the action does nothing. **"Only opener" (n3)** means the room's opener set, computed by DB-E, holds this threshold's `unlock_door` and nothing else. The set is: (1) the lock's own non-blank `requires` (a PIN, password, key, combination or cryptex answer, or an `rfid` lock's `requires` card ids), **and an `rfid` lock's `access` list**, which admits any held card it names (`game.rb:4507-4510`; round 4 n1); (2) every `unlock_door` with that `room_id` anywhere outside `doom.thresholds` (triggers, `eventMappings` actions, item and object action lists, `confirm_action.onConfirm`s, the deduction lists, so DL routes count); (3) every ink `#unlock_door:<room>` tag (the scan `validate_social/deduction.rb:2292`, `:1233` already does); (4) every NPC `eventMappings[].unlockDoor` naming the room (`npc_mapping_unlocks_door?`, `game.rb:5717-5724`) and every NPC `unlockable` list holding it (`:5745-5746`); (5) every flag reward that opens it (`flagRewards`, the opener `check_pin_locks` names). Other thresholds' `unlock_door`s count as openers too, each with its own reach. ⚠️ a threshold's `unlock_door` carrying a `condition`: the runner evaluates it once at the crossing (`deduction_case.rb:563-565`) and the crossing is latched, so a condition false at that moment means the room never opens from this threshold (n3). ⚠️ the threshold is the room's only opener and the room's `lockType` opens without its answer: `key` (a lockpick opens it, `game.rb:5294-5299`), or `biometric`, `bluetooth` or `ble` (client-trusted, `:5307-5312`); **⚠️ (rev 5.1, n7) a threshold's `unlock_door` targets an `rfid` room with an `access` list** ("opens to an admitted card before the threshold"), **independent of the only-opener test**, which could never fire because that list is itself an opener (any held card it admits opens the room, `:4507-4510`); the list stays in the opener set for DB12's reach. Use `pin` or `password` with no `requires`, which T517 refuses, or `rfid` with no `requires` and no `access`, which refuses everything (`:4504-4505`, `:4530-4531`) (§3.5, R3-M1, round 4 n1). The `key` case (as built) warns only when the scenario has a `lockpick` item anywhere (DB-E's call) |
| DB23 | ❌ | `doom.witness` is `{ source, line }` and no other key; `source` is a declared source with an integer `repeat`, fired by no `doom_add` or `#doom_add`; `line` is a short string (at most 80 characters). DB12 counts the witness source as used |

## 7. The build in packets (m12)

Each packet follows `docs/agents/DEDUCTION_BUILD_BRIEF.md`. Order: **A; B; C, D1, E in parallel; D2 after
D1; H (Opus review of the server) after C; C's fixes; then F; then G; then I; J optional any time after D1.**
**Before DB-C (R3-M1, round 4 n4):** T517 (`72ddf5a4f`, BE0's own train, §3.5) must have landed on main, and
the orchestrator merges main into `build/deduction` after it lands and before DB-C starts (rev 5.1: `72ddf5a4f` **is** on `origin/main`, through T517's merge `fca27929f` under `95d2f26f3`, so main, at or after `95d2f26f3`, must be merged first; the gate fails today at `074104850`; if T518, `76acbf915`, arrives in the same merge, re-check DT14's `locked: false` object row; DT14 names T517's `blank_requires_unlock_test.rb` for the rows it covers). **DB-C's start gate:**
`git merge-base --is-ancestor 72ddf5a4f HEAD` succeeds in the worktree; otherwise DB-C waits. DB-C does not change
`validate_unlock`; its DT14 only verifies the fix is present. A, B, D1 and E do not depend on it.
Shared files and their one owner: `core/game.js` (DB-D1, one install line), `state-sync.js` (DB-D1, one
line), `ui/hud-lanes.js` (DB-D2: the `TOP_BAR` selector `#doom-bar:not(.doom-bar--rail)`, the rail's
`rightRailLeft` in `measureHud` and the one optional `computeLanes` input, §1.1), `apply-actions.js`, `chat-helpers.js` and
`action_key_table.json` (DB-D1), `npc-world-bubbles.js` (DB-D2, one selector, n1), `game.rb` and
`deduction_case.rb` (DB-C), `games_controller.rb` and `config/routes.rb` (DB-C), `scripts/validate_social.rb`
(DB-E, the one `Doom.check` line), `scripts/validate_scenario.rb` (DB-E, the one guarded `check_pin_locks`
line, DB20), `scripts/generate_dungeon_graph.rb` (DB-E, the threshold-opener edge, DB20),
`scenario-schema.json` (DB-E), `npc-behavior.js`/`npc-hostile.js` (DB-J only). **The schema fragment (n13):**
DB-A drafts it and freezes its text in the contract; DB-E lands that text in `scripts/scenario-schema.json`
unchanged, and any change goes back through DB-A's contract.

| Packet | Model | Scope | Proof |
|---|---|---|---|
| **DB-A** Contract freeze | **Opus** (`opus55`) | the schema fragment for `doom` and the action; the `action_key_table.json` row text; the vectors `test/fixtures/doom/vectors.json` (start, sources, ticks with gaps, `from`, `until`, falls, crossings in order, M1's example, `n` replays); DT0; DT1 | vectors reviewed; DT0 numbers in the build log |
| **DB-B** Pure model, JS and Ruby | **Sonnet** | `systems/doom-model.js`, `lib/break_escape/doom_model.rb` (level, drift, crossings, readout, aria text) over the vectors | both test files green; the two agree on every vector |
| **DB-C** Server | **Sonnet**; **delta rounds after DB-H on Opus** (AGENTS.md: a delta touching access checks goes to Opus) | `app/models/break_escape/doom.rb` (record, `apply_doom_source!`, `doom_tick!`, crossings, `prune_doom_effects!`, `doom_client_view`); the runner extraction with a record getter and the `doom_add` branch; memos, unions, the sticky check, `serverCompletedOnly`; `add_server_writes_to_answer!`'s branch; the bootstrap strip and `savedDoom`; two routes (tick on the narrow row) | `test/models/break_escape/doom_test.rb`, `test/controllers/break_escape/doom_routes_test.rb` (§3.2 rows, the §5 behaviour list), DT5, DT10, DT13, **DT14 (verifies T517, `72ddf5a4f`; no change to `validate_unlock`; start gate `git merge-base --is-ancestor 72ddf5a4f HEAD`)**; deduction Rails tests unchanged; rubocop clean |
| **DB-D1** Browser runtime | **Sonnet** | `systems/doom-bar.js` (installer, `applyAnswer`, ticker with visibility and `pauseIn`, the `doom_add` client path with `doom_sent:`, `n` and the one-at-a-time queue, retry on network failure only, the doom routes' answers through `applyServerWrites` with the dispatch `clientTs`, effects runner with `doom_ran:` mark then run, events, `showWhen` with held toasts), `doom-strings.js`, the `doom_add` case and tag, the `applyServerWrites` line, the install line, `window.__test.doom` (read level and record view, apply a source, send one real tick) | DT2, DT3, DT9, DT11, DT12; `test/js/doom-bar.test.mjs` (no-drift crossing from a verdict answer, mark-then-run, clientTs ordering, offline replay of two lost rises in order, the `pauseIn` and visibility cases of §3.3, held toasts before `showWhen`) |
| **DB-D2** Browser UI | **Sonnet** | `ui/doom-bar-ui.js` and `css/doom-bar.css` (button and child meter, the health bar's skin from the theme variables with no new art (§1.1 "The look"), the readout cap, markers (CSS diamond or an existing icon) with `hideLabelsUntilNear`, tooltips to the left, card, collapsed form; **the layouts in order: V the right rail, then W2 and W3 (neither moves the timer), and the compact strip** (the only layout that sets `body.has-doom-top` with `--doom-top-clear`, within the move's limit); every decision reads the timer's unmoved rect (round 4 n3); themes, reduced motion; **rev 5.1: the install-time cap width, 64 to 128 px, measured per skin with fonts loaded and fixed for the session (R5-M1); `placeDoomBar()` on its own `resize` and a ResizeObserver, then `window.hudLanesRelayout()` (n1); the gradient `to right` on the rail only (n3); the `cyberpunk` `plain` fill line (n4); the strip's text outline (n5); the W3 wording (n6); a re-run of the render with the fonts loaded and the 128 px worst-case column, recording the new V/W2/W3 split and baselines in §1.1 before DT4's baseline list is written; the cap-fit and dynamic DT4 rows**), the `TOP_BAR` selector `#doom-bar:not(.doom-bar--rail)`, `rightRailLeft` in `measureHud` and the one `computeLanes` input defaulting to `vw`, with the D5/D9 entries (§1.1, n2), the `HUD_SELECTORS` selector. **Round 4 n2 and n3:** n2 (the W3 timer move off a 900x600 screen at zoom 3) is gone, because W3 no longer moves the timer; n3 (W3 flip-flop) is gone for the same reason, and its rule (measure the timer unmoved) is kept for the strip's limit and tested by DT4 (h) |
| **DB-E** Validator | **Sonnet** | `scripts/validate_social/doom.rb` DB1 to DB20 (DB20's `rfid` case as rev 5 has it, round 4 n1: ⚠️ `rfid` **with** an `access` list; its `access` list and `requires` card ids are openers; no warning for `rfid` without `access`; **rev 5.1:** DB11's readout-length ⚠️ over 8 characters, not 7 (R5-M1), and DB20's `rfid`-with-`access` ⚠️ whenever a threshold's `unlock_door` targets such a room, independent of "only opener" (n7)), the `Doom.check` line, the guarded `check_pin_locks` line and the graph edge (DB20), DB-A's frozen schema fragment landed in `scenario-schema.json`, a good and bad fixture per rule | `test/js/validator-doom.test.mjs`; DT7 |
| **DB-H** Adversarial review of the server | **Opus** (`opus55`, "review" in the description) | after DB-C, **before DB-F**: forging (§3.2), double runs, lock order with the deduction routes, the narrow tick, reload races, the bootstrap strip, the opt-in invariants | `reviews/DOOM_BUILD_R1.md`; fixes; delta rounds until clean |
| **DB-F** Showcase | **Opus** (`opus55`) | `scenarios/showcase_doom_bar/` (below): scenario, ink, walkthrough, `tools/playtest/doom-bar-proof.mjs`, `tools/playtest/doom-age-game.rb` | validator clean (`--no-graph`), ink compile, dialoguelint, inkcheck, loopcheck, door alignment; DT1 still empty outside it |
| **DB-G** Scripted runs | **Haiku** (Sonnet checks any "stuck") | the showcase bridge on the keyless server (port 3043): every bridge step below, with time moved only by `tools/playtest/doom-age-game.rb` (written by DB-F) and checked as ranges; a hidden tab for 3 minutes (no drift); the train check | step table pasted; train check GREEN; DT8 |
| **DB-I** Lodge wiring | **Sonnet** | from the lodge plan's revision that picks up rev 4 (the list in §9.3): the `doom` block, outcome lists' `doom_add`s, thresholds, the brass board reading `doom_level` | the lodge's proofs; the lodge sim over the tide table |
| **DB-J** `statsWhen` (optional) | **Sonnet** | §4.1: `parseConfig` copies the key, `configuredHostileStats` evaluates it at turn-hostile and restore, schema, DB19 retired | `test/js/npc-hostile-stats-when.test.mjs`; DT4 row for `applyHostileStats` without the key. **Done (3 Dec 2026):** `parseConfig` copies the key, `configuredHostileStats` evaluates it (first match wins; at turn-hostile and on restore), schema accepts it, DB19 now validates the rows instead of warning "ignored" |

**The showcase scenario (`showcase_doom_bar`, DB-F) (M7, R2-M1).** Small, about ten minutes, no case, so it
proves the bar is not lodge-only; a variant file adds a two-suspect case. **Only existing actions; no gate.**
- **Rooms:** a pump house (start), a flooded gallery, a sluice room, and two short passages between the
  gallery and the sluice room. The sluice room itself is **not** locked, because a room has one lock for every
  door into it (`doors.js:497-527`) and `unlock_room!` is per room.
  - The **stair** is the long dry route, a PIN room whose PIN is in the pump house.
  - The **culvert** is the short route: `locked: true`, `lockType: "pin"` with **no `requires`**, so the pad
    never opens it (`validate_scenario.rb:2650-2653`) and, once main's fix has landed, neither does a
    hand-made request (§3.5, R3-M1), and a `lockedHint` ("The grate's rusted shut. If the water rises it
    might force it."). Its only opener is the `gallery` threshold's `unlock_door` (DB20).
  - **The culvert's pad (n5).** With no `requires` the pad still opens, takes four digits and refuses every
    entry, which a student may read as a code puzzle. The hint appears only in the pad's failure toast
    ("PIN Rejected" plus the `lockedHint`, `minigame-starters.js:624-628`), which comes when the pad closes
    on a refusal, after `maxAttempts` (default 5, `pin-minigame.js:107-109`, `:928-939`). So the culvert room
    sets **`maxAttempts: 1`** (copied to the door, `doors.js:542`): the **first** refused entry closes the pad
    and shows the hint. A player holding a PIN cracker has unlimited attempts (`pin-minigame.js:107-108`), so
    the pad never closes on a refusal and he never sees the hint there; so the **walkthrough says the grate is not a code
    puzzle** and opens when the water reaches the gallery mark. DB-F's bridge checks that the first entry's
    toast carries the hint.
- **The bar:** `label: "Water"`, `style: "tide"`, `max: 100`, `start: 10`, `display: unit` in feet, drift
  `perMinute: 2`, `from` set when the player reads the foreman's note, `until: 60` (drift adds at most 50),
  `pauseIn: ["vm"]`, `expectMinutes: 10`.
- **Sources:** `wrong_valve` (+20, repeat 2, an object's `triggerOnInteract`), `bell` (+10, a trigger),
  `pump_primed` (−15, a lever behind a puzzle; Q1's fall; DB4's ⚠️ acknowledged in the walkthrough). None is
  named in a deduction list (DB18).
- **Thresholds:**
  - `gallery` at 40: `{ "type": "unlock_door", "room_id": "culvert" }` (the water forces the grate), the toast
    "The culvert's forced open", and a top-level `set_global` `pump_gallery_wet` that the foreman's ink reads,
    server-owned by M5.
  - `warden` at 70: `reveal_hostiles` the Warden, a pre-placed hidden variant with `fightStyle: "guarded"` and
    its own `maxHP` (or a `statsWhen` row, DB-J).
  - `sluice` at 100: a warned `confirm_action` with "Not yet" whose `onConfirm` runs `show_end_screen`. The
    sluice lever's own `show_end_screen` is the second ending route (DB16, n14).
- **Reach (walkthrough note):** every rise plus full drift gives 10 + 40 + 10 + 50 = 110. Priming the pump
  first caps the run at 95, so `sluice` is reachable only without the fall, and the lever then ends it. DB12's
  positive-only sum does not see this; the walkthrough says it.
- **Case variant:** two suspects (`when: "anytime"`, `reveal: "now"`, **no drift**): `onWrongGuilty` +35 and
  `onRightGuilty` +5, in sources named only in the case's lists (DB18). So one wrong call from 10 crosses
  `gallery` from the verdict answer alone (M2), and that answer unlocks the culvert.
- **Time in the bridge (n10).** The server counts real `OpsLog.clock` gaps (§3.3), so instant fake ticks add
  nothing, and the app gets **no** dev-only clock offset: a time seam on a security-relevant clock is not
  worth it. DB-F writes `tools/playtest/doom-age-game.rb --game <id> --minutes <m>`, a row edit in the
  pattern of `tools/playtest/door-strip-game.rb` (`:9-13`, `:55-56`). On the dev database, for that game
  only, it adds `m × 60000` to the doom record's `activeMs` and the same to the saved
  `scenarioClock.elapsedMs`, so the §3.3 sanity cap holds (the browser's next sync keeps the larger clock,
  `merge_scenario_clock!`, `game.rb:6531-6532`). **Its guards (n1), all in the script:**
  - **Row lock:** `BreakEscape::Game.transaction { g = BreakEscape::Game.lock.find(id); …; g.save! }`, so a live
    tick or sync saving the same `player_state` at the same moment cannot lose either write.
  - **Dev and test only:** it exits with an error unless `Rails.env.development? || Rails.env.test?`.
  - **Doom games only:** it refuses a game without `player_state['doom']`, and `--minutes` must be a positive
    number.
  - **Two keys only:** it changes `player_state['doom']['activeMs']` and
    `player_state['scenarioClock']['elapsedMs']` and nothing else (it compares the rest of `player_state`
    before and after the edit and aborts the transaction on any other difference).
  - **No new rows:** it creates no Mission or Game row, and asserts both counts are unchanged, as
    `door-strip-game.rb:13`, `:55-56` does.
  - **Prints** the game id and both values before and after.
  It runs no `db:` task, so it keeps the shared-database rule. The next real tick (`window.__test.doom.tick()`, one real request) then computes
  the level and any crossing through the normal path. Real waits are checked as **ranges**, because a tick's
  gap is wall time. The Rails tests use `travel_to` for exact values. DB-G (Haiku) reports a level outside its
  range as a failure, not as "stuck".
- **Bridge steps (main file):**
  1. Level 10 at start; reading the note starts drift.
  2. Wait two real minutes with the page visible: level 12 to 15.
  3. Age 3 minutes, then one tick: level 18 to 21.
  4. Ring the bell: +10. Turn the wrong valve: +20, so the level is about 50. `gallery` passes: one toast, the
     answer's `serverGlobals` carry `doom_threshold_gallery`, `culvert` is in `unlockedRooms` on the server,
     the culvert door opens without a PIN, and the player walks through to the sluice room.
  5. Reload: the same level, no toast replay, `gallery` shown passed, and the culvert room loads.
  6. A forged sync of `doom_level: 0`, `doom_threshold_gallery: false` and `pump_gallery_wet: false`: all are
     ignored, and `culvert` stays in `unlockedRooms`. **Also, before step 4, while the culvert is still locked (R3-M1):** a hand-made
     `POST unlock` for the culvert door with `method: "pin"` and no attempt, then with `attempt: ""`: both
     refused, and `culvert` is not in `unlockedRooms` (needs main's fix, §3.5).
  7. The second wrong valve (+20), then age 8 minutes and tick: level 70 or more, and the Warden appears with
     its variant's HP.
  8. Age to the full drift and tick: level 100. The `sluice` confirm shows; choose "Not yet". The next tick
     does not offer it again, and the lever still ends the mission.
- **Bridge steps (fall, a fresh game):** the bell and both wrong valves pass `gallery`. Prime the pump: the
  level falls by 15 (one "−15"), `gallery` stays passed and `culvert` stays unlocked.
- **Bridge steps (case variant):** one wrong call. `doom_level` +35 is in the verdict answer's
  `serverGlobals`; the gallery toast and the culvert unlock come from that answer with the ticker off.

## 8. Decisions (Q1 to Q12 settled; Q7 and Q12 by the owner, 3 Dec)

The review (R1, "Revised owner questions") marked Q1 to Q6 and Q8 to Q11 as design or lodge balance; they are
settled here and the build follows them.

| # | Question | Decision | Why |
|---|---|---|---|
| Q1 | Can the level fall? | **Settled: yes, authored falls; thresholds latched.** With M1's own-cap, drift does not refill a fall | gives the player something to do; DB4 ⚠️ on a client-run fall |
| Q2 | What does drift count? | **Settled: visible page time, minus the `pauseIn` list, default `["vm"]`.** `vm` also pauses on a blurred window, which is wanted (§3.3, n12); `pauseIn: []` turns that off | a SAFETYNET player in the VM is not punished; a mission (the lodge) may add `"conversation"` as data |
| Q3 | Readout | **Settled: the mission's `percent`, `unit` or `band`; never a countdown** | |
| Q4 | At `max` | **Settled: the engine does nothing; a threshold decides. A close or an ending at a threshold is an offer ("Not yet"), never forced, and the mission keeps a second route (DB16).** There is no hard-ending key in v1 (`atMaxEnds` is cut in rev 3, n7) | d19 (a) and d21b; ask the owner only if a hard forced close is ever wanted |
| Q5 | Do right calls raise it? | **Engine: either works. Lodge balance, set by the lodge planner** (rev 7 chose every naming, wrong ones more) | d4 is a balance call, not engine |
| Q6 | When does a fight raise it? | **Settled: at the naming the fight makes** (one server-graded rise). Today that is the KO; the lodge's EP1 moves it to the first punch | d17; never doubled |
| Q7 | Sound and art | **Owner: (a)** (3 Dec): v1 reuses `playUISound('alert')`, quieter, and **the art UI skin like the health bar, a longer bar vertically along the right-hand side** (the owner's note). No new art or sound in v1 (§1.1, §1.2) | new assets cost money (d20 rule) |
| Q8 | Where on screen | **Settled by §1.1 (rev 5, from the owner's Q7 note):** on wide screens a long vertical rail on the right-hand side, under the music button and above the dock (V); on short wide screens a horizontal bar under the music button, beside the timer (W2), else the anchor-width pill (W3); the strip only on phones (`body.hud-compact`). Only the phone strip moves the timer | M6, R2-M2, R3-M2, Q7 |
| Q9 | Can the player hide it? | **Settled: collapsible to a pill, never hidden** | |
| Q10 | Labels in advance | **Settled: shown by default; `doom.hideLabelsUntilNear: true` per mission (one boolean, §1.2, DB1)** | knowing what is coming is the fun pressure |
| Q11 | More than one meter | **Settled: one in v1**; `meters[]` later | |
| Q12 | When does the bar first appear? | **Owner: (a)** (3 Dec). The orchestrator's reading (`missions/OWNER_ANSWERS_2026-12-03.md`, "Readings"): a per-mission `showWhen`, shown from the start by default; the lodge uses `eh_briefing_done`. The engine is the same under either reading (the `showWhen` key, default shown); which global the lodge sets is DB-I's data | |

**The owner's answers (3 Dec, `missions/OWNER_ANSWERS_2026-12-03.md`, verbatim):**

> doom_q7_art: a. Owner note: "Use the art ui skin for the bar -- similar to the health bar, but longer maybe vertically along the right hand side."
>
> doom_q12_show: a

- **Q7** was: (a) v1 reuses `playUISound('alert')` (quieter) and CSS-only bar styles; (b) a new swell sound and themed bar art
  (PixelLab). (a) is taken, and the note sets the look and the place: rev 5's §1.1. (b) stays possible later; nothing depends on it.
- **Q12** was: (a) from the first frame; (b) once the story introduces the tide, through `showWhen`. The recommendation was the
  `showWhen` key, default shown, and (b) for the lodge. The orchestrator reads the answer as the key with default shown and the lodge
  on `eh_briefing_done`; if the owner meant the lodge's bar from the first frame, DB-I leaves `showWhen` out. The engine does not change.

## 9. Reviews: where each finding is fixed

### 9.1 Round 1


| Finding | Fix | Section |
|---|---|---|
| M1 drift cap | drift capped on its own rise; vectors | §3.1, DB-A |
| M2 delivery without drift | `doom`/`doomEffects` via `add_server_writes_to_answer!` and one `applyServerWrites` line | §3.4, DT12, behaviour list |
| M3 effects contract | `doom_ran:<token>`, mark then run, `prune_doom_effects!`; no `doom/ran`, no `ran` | §3.4 |
| M4 extraction | record getter; grant branches already case-safe; DB9 bans; sticky reads either record | §3.4, §2.1, DB9 |
| M5 threshold `set_global` | in `serverDoomGlobals`; `complete_task` in `serverCompletedOnly`; DB8 ⚠️ for confirm-nested ones | §3.5, DB8 |
| M6 placement | exact boxes, timer moved by a doom-only class, measured fall-back, DT4 sizes (fall-back redone in rev 3, R2-M2) | §1.1, DT4 |
| M7 showcase gate | rev 2's gate could not open (R2-M1); rev 3 uses a threshold's `unlock_door` on a locked culvert room | §3.5, §7 showcase, DB20 |
| M8 full-row tick | narrow locked row, `serverDoom` memo, scenario only on a crossing | §3.3, §3.5 |
| M9 forced close | an offer, never forced; second close route (DB16); G10 claim withdrawn; `pauseIn` | §2.3, §8 Q2, Q4 |
| m1 ARIA | button with a child meter | §1.4 |
| m2 `statsWhen` | landed as DB-J (parseConfig, restore) | §4.1, DB19 |
| m3 `clientTs` | `applyAnswer` ordering | §3.4 |
| m4 offline queue | `doom_sent:` and `n`; rev 3 replays every lost `n` in order through one queue (n4) | §3.6 |
| m5 DB10 level | ❌ unless `revealsOutcome` | §2.5, DB10 |
| m6 D9 list, reset | full list; seeding in `initialize_player_state` | §5 D9, §3.7 |
| m7 tests | DT11, DT13, two tabs | §5 |
| m8 bootstrap strip | named site; DT10 on the `scenario` body | §3.7 |
| m9 toast chatter | `toast: false` per source; thresholds always toast | §1.3 |
| m10 stale refs | `state-sync.js` in `js/`; lodge §10.1 at `EH_LODGE_PLAN.md:1115`; rev 7 has landed | §0.2, DB-I |
| m11 lints | DB9 ban list, DB17, DB18 (❌ in rev 3, n3); the DB3 `--skip-ink` clause is withdrawn (n6) | §6 |
| m12 packets | DB-D split; DB-H before DB-F; DB-C deltas on Opus | §7 |
| m13 threat model | stated | §3.2 |

### 9.2 Round 2 (delta, `b3f709f6f`)

| Finding | Fix (code checked) | Section |
|---|---|---|
| **R2-M1** the culvert gate never opens | A gate never opens from outside for a player (`door-gates.js:68-74`), and `playerMayPassIf` only passes an open gate (`:655-658`). The `gallery` threshold runs `unlock_door` on a locked culvert room (PIN with no `requires`): `unlock_room!` (`game.rb:150-156`), the sprites open under `deduction_server` (`apply-actions.js:349-370`), and `unlockedRooms` carries it over a reload. §3.5 reworded: doors through `unlock_door`, guards' gates for tailgating. DB20 credits the opener (and the guarded `check_pin_locks` line) and refuses a split-gated target, `onConfirm` unlocks, and a missing room; DB12 ❌ for an unreachable sole opener. The bridge checks `unlockedRooms` after the reload and the forged sync | §0.5, §3.5, §4.2, §5 D9, behaviour list, DB12, DB20, §7 showcase |
| **R2-M2** wide fall-back mid-screen | On a wide screen the objectives column limits only the bar's width (`objectives.css:5-10`, `:414-419`; `hud-lanes.js:491`). W1 top slot, then W2 right column under the music anchor, then W3 a pill of the anchor's width; the strip only under `body.hud-compact`. Every layout ends within the top 120 × zoom px, so the notify lane (`hud-lanes.js:148`) sits just under the bar or the moved timer. DT4 asserts (a) to (f) at six sizes and zoom 1 to 3 | §1.1, DT4, §8 Q8 |
| n1 bubbles | `#doom-bar` in `HUD_SELECTORS` (`npc-world-bubbles.js:92-100`); D9 row; DB-D2 | §1.1, §5 D9, DT4, §7 |
| n2 timer offset | `top: var(--doom-top-clear, 46px)` set from the bar's measured bottom ÷ zoom + 6 | §1.1 W1 |
| n3 DB18 | ❌, ink tags included; `serverOnly` = named in any deduction list | §3.5, §3.2, DB18 |
| n4 replay | every lost `n` from `applied + 1` in order; one queue, one at a time | §3.6 |
| n5 answers | doom routes' answers through `applyServerWrites(answer, nextClientTs())` | §3.4 |
| n6 DB3 | ink half always runs; R1 m11's `--skip-ink` clause withdrawn | DB3, §9.1 m11 |
| n7 keys | `atMaxEnds` cut (DB16 has no exemption); `revealsOutcome` specified with its table row; `hideLabelsUntilNear` one mission boolean, DB1 | §1.2, §2.1, §2.2, §3.7, DB1, DB16, §8 Q4, Q10 |
| n8 seed | `globalVariables['doom_level'] = start` in `initialize_player_state` | §3.5, behaviour list |
| n9 runner | explicit `owner: :deduction \| :doom` keyword | §3.4 |
| n10 bridge time | `doom-age-game.rb` row edit plus real ticks, range checks; no app clock seam | §7 showcase, DB-F, DB-G |
| n11 `showWhen` | effects run, toasts held, shown once when shown | §1.3 |
| n12 `pauseIn` | `vm` also pauses on blur and that is kept; `pauseIn: []` opts out; visibility always pauses; DB-D1 tests | §3.3, §8 Q2, DB-D1 |
| n13 owners | `validate_social.rb` (and the two other validator lines) with DB-E; schema drafted by DB-A, landed unchanged by DB-E | §6, §7 |
| n14 DB16 | second route also for `show_end_screen` offers | DB16, §7 showcase |
| R2 "walkthrough" note | priming first caps the showcase at 95 | §7 showcase |

**Not changed:** the R2 "new checks" (shipped timers, the `pauseIn` default, D1) need nothing, and Q7 and
Q12 stay with the owner. Round 3 should be a delta on §1.1, §3.3 to §3.6, §6 (DB12, DB16, DB18, DB20) and the
§7 showcase.

**A gap found on the way, outside the bar:** `check_gated_door_credit`'s second-route walk reads
`target_room`, `roomId`, `room` and `connectedRoom` (`validate_scenario.rb:7832`). `unlock_door`'s only key is
`room_id` (`validate_social/deduction.rb:3023`), so an ordinary action list's `unlock_door` into a split gated
room is not caught today. DB20 covers thresholds only. The general fix belongs to the validator's owner, not
to this design; rev 4 queues it for the plan owner (§9.4, round 3 n4).

### 9.3 What the lodge plan must pick up

Lodge rev 8 (`aa46b57e1`) took up rev 2's list. From rev 3:
1. The design reference becomes rev 3's commit (`EH_LODGE_PLAN.md:4`, `:136`, `:1295`, G22 `:1708`).
2. **DB18 is now an error.** `wrong_call`, `vouched` and `right_call` must stay in deduction lists only, and
   `word_out` (Kwame's eventMapping, `:1358`) only in client lists. No lodge ink may carry `#doom_add:` for the
   first three. As written (`:1321-1325`, `:1358`) the lodge already complies; say so in the checklist.
3. The lodge's `pauseIn: ["vm", "conversation", "minigame"]` (`:1317-1318`) now also pauses drift while the window
   is blurred (n12). The lodge's tide table counts at most 15 of drift anyway, so nothing changes. Note it.
4. `atMaxEnds` is cut and `hideLabelsUntilNear` is one mission-level boolean. The lodge uses neither, so there
   is no change.
5. Any lodge door a threshold should open uses the threshold's `unlock_door`, never `playerMayPassIf` on an
   unguarded gate (R2-M1). Lodge rev 8's thresholds only `hint`, so this is a rule for later edits, not a
   change now.

From rev 4:
6. The design reference becomes rev 4's commit.
7. A lodge door a threshold opens is a `pin` or `password` room with no `requires` (DB20 ⚠️ on other lock
   types), safe only once main's blank-`requires` fix has landed (§3.5). The lodge has no such door yet, so
   this is a rule for later edits.
8. The lodge has no timers (`EH_LODGE_PLAN.md:1710`), so R3-M2's timer move never applies to it.

### 9.4 Round 3 (delta, `6bbe6f524`)

| Finding | Fix (code checked) | Section |
|---|---|---|
| **R3-M1** empty-attempt unlock of a blank-`requires` `pin` lock | The hole is real (`game.rb:5313-5316`, objects `:5438-5441`) and on main too. **Not fixed in this build:** BE0 lands "a blank `requires` never validates" on main as its own train (one helper for both paths, all lock types, and the secret's log line removed). The design records the dependency; the build merges main after that fix and before DB-C; DB-C's DT14 only verifies it. The other lock types were checked: `key`, `combination`, `cryptex` and `flag` already refuse a blank answer; `lockpick`, client-trusted `rfid`, `biometric`, `bluetooth` and `ble` need no answer, so DB20 ⚠️ a threshold-only room with one. §3.2 gains the forged-unlock row; bridge step 6 sends the forged request | header, §0.5, §3.2, §3.5, §6 DB20, §7 order, DB-C, DT14, bridge step 6 |
| **R3-M2** 120 × zoom fails with a timer | W2's top is always the anchor's bottom + 4 × zoom; its left limit clears the timer's right edge (beside, not below). W3 and the compact strip move the timer under the bar with W1's rule, within a limit (the moved timer must stay on screen). Worked numbers fixed (objectives right 592 at 1000x700 zoom 2; W2 314 px with a timer, 372 without). Re-ran the reviewer's render with the rule (`/data/tmp/scratch/ded-doom4/render4.mjs`): 196 rows, 0 bars over 120 × zoom, 0 intersections, outside the listed baselines. DT4 (b) is about the bar's box; (g) added for the notify lane; `cyberpunk` rows and 844x390 added | §1.1, DT4, DB-D2, §8 Q8 |
| n1 `doom-age-game.rb` guards | row lock in a transaction; dev and test only; doom games only; two keys only (rest of `player_state` compared); no new Mission or Game row (counts asserted); before and after printed | §7 showcase "Time in the bridge" |
| n2 W3 size and stacking | exactly the anchor's width (132 or 202 × zoom); arises only when the anchor already overlaps the objectives; the pill is partly under the objectives column (z 1300 over 1030); recorded as DT4's baseline, not designed around; the old "touches nothing" wording is gone | §1.1 W3, DT4 |
| n3 "only opener" | defined in DB20: the lock's non-blank `requires`, every `unlock_door` outside `doom.thresholds` (DL routes included), ink `#unlock_door:` tags, NPC `unlockDoor` mappings and `unlockable` lists, flag rewards; ⚠️ for a threshold `unlock_door` with a `condition` (evaluated once, latched) | §6 DB12, DB20 |
| n4 general split-gate gap | outside the bar; queued for the plan owner (text below) | §9.2 last paragraph, here |
| n5 the culvert pad | `maxAttempts: 1`, so the first refused entry closes the pad and shows the `lockedHint`; the walkthrough says the grate is not a code puzzle (a PIN cracker means unlimited attempts); the bridge checks the first toast | §7 showcase |

**For `PLAN_OWNER_QUEUE.md` (n4; this revision commits only the design file, so the orchestrator or the
queue's owner adds it):**
> - Validator, outside the doom bar (DOOM_R1 round 3 n4): `check_gated_door_credit`'s second-route walk
>   reads `target_room`, `roomId`, `room` and `connectedRoom` (`scripts/validate_scenario.rb:7832`), but
>   `unlock_door`'s only key is `room_id` (`scripts/validate_social/deduction.rb:3023`), so an ordinary action
>   list's `unlock_door` into a split gated room is not caught today. The doom bar's DB20 covers thresholds
>   only. Fix: add `room_id` to that walk, with a bad fixture. Owner: the validator's owner. **Status: open.**

**Not changed:** everything outside §1.1, §3.2, §3.5, §6 DB12/DB20, §7 and the DT table. Round 4 should be an
**Opus** delta on those (R3-M1 touches an access check, even though its fix lands on main).

### 9.5 Rev 5: the owner's Q7 and round 4 (delta, `bf97d2fdd`)

| Item | Change (code checked) | Section |
|---|---|---|
| **Owner Q7 (a) and note** | The bar uses the health bar's skin: the thin 9-slice frame (`--ui-square-*`), `--ui-bar-track`, the two-tone stepped fill (`ui-themes.css:614-649`), the theme's heading font; fill `--ui-accent`, not the health red; markers are CSS diamonds or existing icons; no new art or sound. The default place is a long vertical rail on the right (V): from the anchor's bottom + 8 × zoom to `dockTop` − 8 × zoom, at most 480 × zoom, 64 × zoom wide, clear of the objectives column's right edge and the timer. The notify and message lanes keep clear of it through `rightRailLeft` (`measureHud`) and one `computeLanes` input. Fallbacks: W2, then W3, on short wide screens (neither moves the timer); the strip on phones. W1 dropped | §0.1, §1.1 to §1.4, §2.1, §8 |
| Render | `/data/tmp/scratch/ded-doom5/render5.mjs` (real CSS, a real rail element, the real `computeLanes`): 392 rows, 0 failures outside the baselines (56 W3 and W3-under rows where the anchor already overlaps the objectives; 4 strip rows at 844x390 zoom 2). Every rev 4 W1 case takes V | §1.1 |
| DT4 | (a) adds Punch and Block and the inventory strip; (b) is "inside the viewport", with a rail rule and the 120 × zoom rule for horizontal forms; (c) the lanes clear the rail; (e) the timer still in every wide layout; (h) two relayouts equal; (i) no-doom lanes unchanged; Punch and Block on and off in the matrix | §1.1, §7 DT table |
| **n1** DB20 `rfid` inverted | `rfid` **with** `access` is the answerless case and an opener; without `access` and with a blank `requires` it refuses everything (`game.rb:4504-4505`, `:4507-4510`, `:4530-4531`) | §3.2, §3.5, §6 DB20, §7 DB-E |
| **n2** W3 timer move off screen | Vanishes: no wide layout moves the timer | §1.1, §7 DB-D2 |
| **n3** W3 flip-flop | Vanishes for W3; the rule "every decision reads the timer's unmoved rect" is kept for the phone strip's limit, and DT4 (h) tests it | §1.1, §7 DB-D2 |
| **n4** T517 dependency | Named: T517, `72ddf5a4f`; DB-C's start gate `git merge-base --is-ancestor 72ddf5a4f HEAD`; "unlock logs print no secret", with the four lines (`game.rb:5253`, `:5265`, `:5376`, `:5440`); DT14 adds the pad's wrong-PIN (not `cancelled`) check (`pin-minigame.js:508-519`) | §3.5, §7, DT14 |
| Owner Q12 (a) | Recorded with the orchestrator's reading; the engine is the same either way | §8 |

**Not changed:** §2 (except the `icon` comment), §3 (except the lock text), §4, §5, DB1 to DB19 (except DB11's
⚠️), the showcase, and DB-A's scope. The review loop closed at round 4; rev 5 changes the HUD's placement and look,
so a short Sonnet delta on §1.1 and DT4 is enough if the orchestrator wants one.

### 9.6 Rev 5.1: round 5 (delta, `dbcfd29a8`; the review loop closed at its cap)

| Item | Change | Section |
|---|---|---|
| **R5-M1** readout cap vs skin fonts | The cap is sized once at install to the widest readout (band labels; `unit`/`value` at 0 and `max`; "100%"), measured with the skin's fonts loaded, clamped to 64 to 128 px, fixed for the session (re-measured on a theme or zoom change); DB11 ⚠️ over 8 characters; DT4 cap-fit row per skin; the render's V test uses the 128 px worst case | §1.1, §6 DB11, §7 DB-D2 and DB-E, DT4 |
| **n1** rail follows the HUD | `relayout` has no hook; `placeDoomBar()` on its own `resize` and a ResizeObserver, then `window.hudLanesRelayout()`; DT4 dynamic row | §1.1, §5 D9, DT4 |
| **n2** `rightRailLeft` default | `rightRailLeft = vw` in `computeLanes`; D5 and D9 list the new inputs | §1.1, §5 |
| **n3** skin wording | Gradient is a top sheen; the rail turns it `to right`, the horizontal forms and strip keep it; 28 px (32 in `cyberpunk`); citation dropped | §1.1 |
| **n4** `cyberpunk` accent | `--doom-fill: var(--ui-bar-frame)` for `plain` there; contrast check for hue | §1.1, §1.4 |
| **n5** strip text | 1 px outline or a track chip; 4.5:1 against the fill | §1.1, §1.4 |
| **n6** W3 baselines | Also overlap the inventory strip and Punch and Block; DT4 (a)'s exception covers them | §1.1 |
| **n7** DB20 `rfid` | ⚠️ whenever a threshold's `unlock_door` targets an `rfid` room with an `access` list | §6, §7 DB-E |
| DB-C gate | Main (at or after `95d2f26f3`) merged first | §7 |

**Not changed:** §2 to §4, DB1 to DB10, DB12 to DB19, the showcase, DB-A's scope. **Loop closed at round 5**
(AGENTS.md: design reviews stop at round 5 unless a blocker is open; none is). DB-D2's cap-fit row checks R5-M1.
