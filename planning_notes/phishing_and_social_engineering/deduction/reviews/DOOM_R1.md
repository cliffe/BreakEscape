# Doom bar design: review R1 (fresh, adversarial)

Reviewed: `DOOM_BAR_DESIGN.md` at `7f8e0e192` (design only). Kind of game: opt-in engine feature for the
deduction layer (Eldritch Hacker lodge first, SAFETYNET reuse), "fun and educational, not hard", server holds
the solution (S7). Measured against lodge d7=b, d4, d17 (`missions/EH_LODGE_OWNER_ANSWERS_2026-12-02.md:15-21`,
BE0 reading `:30-34`), d19 (`:22`) and S5 (`SIGNOFF_ANSWERS_2026-12-02.md:100-103`). Code read in
`/data/be-deduction` on 2026-12-03, including other sessions' unstaged edits (`deduction_case.rb`,
`EH_LODGE_PLAN.md`); line numbers below are as read that day.

**Verdict: revise.** The shape is right (top-level switch, named sources, server-owned level, latched
thresholds, server-measured drift) and most engine citations check out. Nine majors: one arithmetic bug in the
drift cap, four gaps in how threshold effects and globals reuse the deduction machinery, a HUD placement
that does not match how the top bar is built, a gate mechanism the showcase relies on that cannot express it,
a per-minute full-row load, and a forced-close wording that reads against owner answer d19 (a). No blocker.

## Claims checked and confirmed

- `TOP_BAR` and `shownRect`/`measureHud` (`public/break_escape/js/ui/hud-lanes.js:459`, `:466-473`, `:481-500`);
  new nodes on `body` are picked up by the MutationObserver (`:1217-1224`), so an absent `#doom-bar` changes
  nothing (D5 holds).
- Health meter pattern (`ui/health-ui.js:48-53`, `:112-113`).
- `merge_global_variables!` read-only union and logging (`app/models/break_escape/game.rb:967-1009`),
  `server_owned_global_name?` (`:204-209`), `gate_splits?` (`:295-300`), `SERVER_OWNED_GLOBAL_NAMES`
  (`:3388`), memo seeding only for a case (`:8352-8359`), `global_variable_value` (`:1018-1024`).
- `write_server_globals!` (`wearables.rb:136-140`), `deduction_answer` (`games_controller.rb:2786-2797`),
  `with_game_lock` (`:3342-3344`), `applyServerWrites` (`public/break_escape/js/state-sync.js:355-392`;
  the file is in `js/`, not `js/systems/`).
- Sync cadence 30 s / clock-only 5 min (`state-sync.js:12`, `:298`, `:738-742`); ops-log estimate cap
  (`ops_log.rb:44`, `:420-427`).
- Verdict flow, `wrongCount` only on `wrong_guilty`, timing and outcome lists
  (`deduction_case.rb:366-391`, `:692-706`, `:709-722`); `deduction_actions_of_type` (`:314-316`).
- First punch event (`player-combat.js:461`), KO verdict (`deduction-runtime.js:978-982`, sweep `:436-448`);
  trigger `where` filter exists (`systems/scenario-triggers.js:22-29`, `:112`).
- `HOSTILE_STAT_KEYS`/`applyHostileStats` (`systems/npc-hostile.js:44`, `:67-75`).
- Validator: top-level schema is open (`scripts/scenario-schema.json`, no `additionalProperties`), so `doom`
  is accepted; social modules run before the `social` early return (`scripts/validate_social.rb:71-75`); every
  ❌ fails the run regardless of `--strict-social` (`validate_scenario.rb:9149`, `:9812`). DL ends at DL40,
  X at X23, and no `DB<n>` id exists elsewhere.
- Bootstrap ships a deep copy of the whole scenario (`game.rb:2659-2662`, used by `games_controller.rb:332-342`),
  so the "public view" in §3.7 needs an explicit strip (see m8).

## Findings

### Majors

**M1. The drift cap eats authored rises** (design §3.1, the `drift =` formula). Drift is "capped so
`start + added + drift <= until`". With `start 0`, `until 25`, drift at 20 (level 20), a wrong call of +30
gives `added 30`, so drift is capped at `max(0, 25 - 30) = 0` and the level becomes 30, not 50: the wrong call
visibly moved the bar +10, and earned drift vanished. It also makes the level non-monotonic under drift alone
after a fall. The lodge's own reading is "drift capped at 25" as drift's own contribution
(`EH_LODGE_PLAN.md:1150`, working tree). **Fix:** cap drift on its own:
`drift = min(floor(perMinute * activeDriftMs / 60000), until - start)`, `level = clamp(start + added + drift, 0, max)`;
add the example above as a conformance vector in DB-A.

**M2. Threshold effects caused by a deduction rise have no delivery path without drift** (§3.3, §3.4, §3.6).
A wrong call runs `doom_add` inside `run_deduction_actions!` (`deduction_case.rb:558-603`); crossing a
threshold stores a client effect `doom:<id>` in `player_state['doom']['effects']`. The design only adds
`doom_level` to the verdict answer's `serverGlobals`. The ticker runs only in drift scenarios, so in a
no-drift mission the `reveal_hostiles` / `confirm_action` of that threshold waits until the next reload.
**Fix:** every answer that can move the level (deduction verdict/close/favour/finish, `doom/add`, tick) carries
`doom: { level, crossed, recent }` and the new `doomEffects`; `deduction-runtime.js` hands them to
`window.doomBar` (or the doom bar listens to a `doom_answer` event the runtime emits). Add a DT/behaviour test:
no-drift scenario, wrong call crosses a threshold, the effect runs from the verdict answer.

**M3. "The same contract as the case's effects" is not what the code does** (§3.4). The case marks an effect
run with a **client global** `ded_ran:<token>` written through the sync (`deduction-runtime.js:24`, `:280-303`),
and the server filters and prunes on that global (`deduction_case.rb:137-141`, `:942-951`).
`deduction_ran?`/`deduction_mark_ran!` (`:605-613`) are the server's *issued-once* guard (used at `:100-105`,
`:377`, `:533-545`, `:717-719`), not the browser's mark. The design invents `POST doom/ran` and a `ran` list.
**Fix:** reuse the real pattern: `doom_ran:<token>` written by the browser (`writeState` then run, as
`deduction-runtime.js:302-303`), pending effects = `effects` minus marked, a `prune_doom_effects!` on every doom
request; drop `doom/ran` and the `ran` key; use `crossed` as the issued-once guard. Say which order (mark then
run = at most once, as the case) and that a reload between mark and run loses the effect, as the case accepts.

**M4. Extracting the server half of `run_deduction_actions!` is not "pure refactoring"** (§3.4, D9).
Its branches write into the case record: `fail_mission` sets `deduction_record!['missionFailed']`
(`deduction_case.rb:577-580`), which also *creates* a deduction record in a doom-only scenario and is what
makes `mission_failed` sticky in the sync merge (`game.rb:979-981`); `grant_fact`/`grant_facts` call
`deduction_cell_ids`/`earn_cells!` (`:585-597`). **Fix:** the shared helper takes a sink for the sticky fail
(`player_state['doom']['missionFailed']`, and the merge's sticky check reads either), and threshold lists may
not hold `grant_fact`, `grant_facts`, `deduction_tamper`, `verdict`, `lose_ally` (extend DB9; this also
matches the lodge's condition 16, `EH_LODGE_PLAN.md:634`: the bar grants and fades nothing).

**M5. A threshold's own `set_global` keys are not read-only** (§3.5). The memo holds only `doom_level` and
`doom_threshold_<id>`; the case's memo includes every `set_global` key of its lists
(`deduction_case.rb:319-329`). Without that, `eh_stairs_wet` written by the server is overwritten by any sync,
and a gate reading it is client-decided, contradicting §5's behaviour test "a threshold `set_global` survives a
browser sync". **Fix:** `serverDoomGlobals` = `doom_level`, each `doom_threshold_<id>`, and every `set_global`
key in threshold lists (top level only; ones inside a client `confirm_action` stay client-written and DB8
should say so). Likewise, `complete_task` targets in threshold lists join `serverCompletedOnly`
(`game.rb:8353`), as `deduction_task_ids_in` does (`deduction_case.rb:333-341`).

**M6. The HUD placement does not match how the top bar is built** (§1.1, Q8). There is no top-bar container to
flow into: each piece is `position: fixed` on its own. The objectives panel sits at `top:14px; left:20px`,
280 px wide (`css/objectives.css:5-9`); the timer box is centred at `top:20px; left:50%`
(`css/hud.css:500-505`), exactly where "between the objectives and the menu buttons" lands on most widths;
`#toggle-buttons-container` defaults to bottom-right (`css/panels.css:470-474`). "Beside the timer box" is
therefore an overlap. **Fix:** specify the box: on wide screens the bar is fixed top-centre and the timer box
moves below it when both show (one CSS rule keyed on a `body.has-doom-bar` class, added only by the
installer so D3 holds), or the bar sits under the timer; give exact `top`, `zoom: var(--hud-zoom)` (the shared
list at `hud.css:8-24`), z-index below the timer's 1040, and the phone strip's position relative to the
objectives pill. DT4 gains a recorded HUD with timer and bar together.

**M7. The showcase's "gallery door closes" and §3.5's gate claim do not work with door gates.**
`playerMayPassIf` names a global that must be **truthy to let the player pass**, on an NPC-guarded gate
(`systems/door-gates.js:52-55`, parsed as a plain string at `:157`; the server reads it as a name,
`game.rb:297`, `:526`). It cannot negate (`!doom_threshold_gallery`), and `doom_level` as a name is truthy at
any level above 0. There is no `lock_door` action (`apply-actions.js` cases `:274-816`). **Fix:** either a
threshold *opens* something (`unlock_door`, or a gate whose `playerMayPassIf` is the threshold global), or the
showcase drops the closing door; reword §3.5 to "a gate can open on a threshold global". Re-cut the showcase's
`gallery` threshold and bridge step accordingly.

**M8. The tick loads the whole game row every minute** (§3.3 "Cost and bounds"). The routes go through
`set_game` (`games_controller.rb:2847-2848`, `Game.find`, full `scenario_data`), and the tick needs
`perMinute`, `until`, `from` and the thresholds from `scenario_data`. The sync path was narrowed to
`SYNC_STATE_COLUMNS` (`:885-903`, `:2894`) precisely to avoid this (the SYNC SIZE rule, `game.rb:372`).
**Fix:** memoise the drift config and threshold `at`s in `player_state['serverDoom']` at creation (as
`serverCreditGlobals`), run `doom/tick` on the narrow locked load, and load `scenario_data` only when a
threshold is crossed (rare). `drift.from`'s default then comes from the memo, not `global_variable_value`.

**M9. "G10 is closed" by a forced close reads against owner answer d19 (a)** (§2.3, Q4). d19 (a) keeps
"a vouched cultist raises the tide but does not count toward the forced close" (`lodge_d19: a`; the question
as put, `EH_LODGE_PLAN.md:1510-1512` area of rev 6, now `:1208-1210`). §2.3 calls the `at: 100` warned
`verdict_close` "the forced close, whichever mix of mistakes got there", so vouches now count toward it. The
lodge revision being written in the working tree (uncommitted, `EH_LODGE_PLAN.md:1115-1210` on 2026-12-03)
copies that wording. It is compatible with d19 only because the threshold is an *offer* the player can
decline ("Not yet") and the handler's hub keeps offering it afterwards (`:1183-1185`); nothing is forced.
**Fix:** §2.3 and Q4 say "the top threshold *offers* the close, warned, and never forces it; a latched
threshold does not re-offer, so the mission keeps another route to the close" (make that a DB16 condition:
a threshold whose confirm closes the case needs a second close route), and drop "G10 closed": the bar
carries the vouch cost (d19 (a)), the escalation still counts only `wrong_guilty` (`deduction_case.rb:380`).
Also offer `drift.pauseIn: ["vm", "conversation", "minigame"]` (default `["vm"]`): the lodge's previous
revision wanted conversations paused (rev at `HEAD`, §10.1), and a list keeps that a data choice. Note that
the lodge's `until: 35` with `start: 20` is "never above 35 by itself", which is the per-drift cap of M1, not
the design's combined cap.

### Minors

- **m1.** `role="meter"` on a focusable button (§1.4) is an ARIA conflict: a button has its own role. Make the
  meter a child (or sibling) of a `<button aria-expanded aria-controls="doom-card">` labelled "Tide: 2 ft,
  details".
- **m2.** `statsWhen` needs `npc-behavior.js` too: `parseConfig` rebuilds `hostile` from a fixed key list
  (`systems/npc-behavior.js:735-745`), so the new key is dropped before `configuredHostileStats`
  (`npc-hostile.js:51-58`) sees it. Also it is re-read on restore (`:228-236`, `:243-251`), so a reload mid-fight
  can change a foe's stats; say "read at turn-hostile and on restore" and accept it, or store the band chosen.
  There is no boss system beyond the `guarded (boss)` fight style (`systems/fight-styles.js:7`); "boss hook" is
  a hostile-stats hook, which is fine.
- **m3.** Doom answers must carry the request's `clientTs` into `applyServerWrites` (`state-sync.js:370-373`),
  or a slow tick answer can overwrite a newer `doom_level` after a fall.
- **m4.** A client-run `doom_add` queued offline is lost on reload while its trigger is already marked fired
  (`trig_fired:`). Say so, or persist the queue in a small client global the next load replays (the server's
  `repeat` makes a replay safe).
- **m5.** DB10 should be ❌, not ⚠️, for an `at: "verdict"` amount that differs between twin outcomes when the
  author did not opt in; S7 makes truth leaks errors elsewhere (DL32). Keep ⚠️ only with an explicit
  `revealsOutcome: true`.
- **m6.** D9's list of engine-wide changes is incomplete: also `filtered_scenario_for_bootstrap` (the doom
  public view), the bootstrap `savedDoom`, `merge_global_variables!`'s union, `npc-behavior.js` parseConfig (m2),
  `deduction-runtime.js` (M2), `validate_social.rb` wiring, `config/routes.rb`, and `reset_player_state!`
  (`games_controller.rb:271-295`: reset must reseed the doom record and memo). Each needs a named proof.
- **m7.** Missing tests: DT for `reset`/`new_session` (no stale `doom`), DT for the ink tag `#doom_add` being
  inert without the switch, a behaviour test for two tabs ticking in alternation (sum equals wall time).
- **m8.** §3.7 should name the strip: `filtered_scenario_for_bootstrap` (`game.rb:2659`) must replace
  `filtered['doom']` with the public view, beside `apply_deduction_public_view!` (`:2772-2774`); DT10 checks
  the `scenario` route body, not only a bootstrap key.
- **m9.** Toasts: a toast per rise is fine for the lodge (rises are verdicts), but SAFETYNET "Exposure" with
  many small sources would chatter. Add `toast: false` per source (bar pulse and live region only) and say
  drift-crossed thresholds still toast.
- **m10.** Stale references: the lodge plan's §10.1 is now at `EH_LODGE_PLAN.md:1115` (working tree), not
  l.912-948, and G10/D19 moved; `state-sync.js` is in `js/`, not `js/systems/`. The lodge plan is being revised
  in the working tree right now; DB-I must re-read it after it lands.
- **m11.** Lints to add: DB9 also bans the M4 list; a ⚠️ when `drift.until` reaches the first threshold and the
  mission declares `driftBelowMarks: true` (the lodge's D18 "patience alone never reaches a mark"); a ⚠️ when a
  source appears in both a client-run and a server-run list (its `serverOnly` status is then ambiguous). DB3
  reading `#doom_add:` in ink needs the ink pass, so it is silent under `--skip-ink`; say so.
- **m12.** Packets: DB-D (runtime, UI, CSS, ink tag, action case, test bridge) is too big for one Sonnet
  context; split into DB-D1 runtime and DB-D2 UI. Move the Opus server review (DB-H) before DB-F/DB-G so the
  showcase is not built on an unreviewed server. DB-C is security-relevant server code: Sonnet against this
  spec is fine, but the delta rounds after DB-H go to Opus per AGENTS.md ("a delta that touches ... access
  checks goes to Opus"). DB-I must wait for the lodge plan revision now in the working tree.
- **m13.** The design should state the drift threat model plainly: the `pauseInVm` signal and visibility are
  client-reported, so a client can always stop its own drift (already in the §3.2 table); it can never speed
  it (each tick adds at most the 90 s grace of real server time). Clock skew between app hosts only matters
  across hosts; note `OpsLog.clock` as the one clock to use.

## Severity table

| Severity | Count | Ids |
|---|---|---|
| Blocker | 0 | |
| Major | 9 | M1 to M9 |
| Minor | 13 | m1 to m13 |

## Drift fairness, summarised (question 1)

Reloads: fair (first tick after a load adds nothing). Two tabs: fair (gaps sum to wall time). Offline, sleep,
hidden tab, long VM focus: add nothing beyond the 90 s grace. Paused VM: client-signalled; a short VM spell
under 90 s counts. Clock skew: server clock only. Inflate: impossible. Deflate: possible (stop ticking), only
helps the cheater. The one real defect is the cap arithmetic (M1); cost is M8.

## Opt-in contract (question 2)

D1 to D10 and DT0 to DT10 are the right shape and copy the plan's §4.10 pattern. Gaps: D9's change list (m6),
reset (m6, m7), the bootstrap strip site (m8), and the deduction-runtime change M2 adds, which must be inert
without a `doom` block (add to D5 with a DT).

## Revised owner questions

Most of §8 is design or lodge balance and should be settled without the owner (AGENTS.md: make most design
judgements yourself):

| # | Disposition |
|---|---|
| Q1 falls | Settle: (b), authored falls, thresholds latched |
| Q2 drift pauses | Settle: `pauseIn` list, default `["vm"]` (M9) |
| Q3 readout | Settle: (b) |
| Q4 at `max` | Settle: (b), an offer never a force, with a second close route (M9). Ask the owner only if a hard forced close is wanted |
| Q5 right calls | Lodge balance, not engine: (b) is a fair reading of d4; the lodge planner sets the numbers |
| Q6 fight | Settle: (b), and cite the lodge's EP1 first-punch confirm (`EH_LODGE_PLAN.md` §8.1) as the path that makes the first punch the naming (d17); today only a knockout records it (`deduction-runtime.js:978-982`), so an abandoned fight costs nothing until EP1 lands |
| Q7 sound and art | **Owner, through BE0** (d20 rule: new assets cost money) |
| Q8 position | Settle after M6's layout fix |
| Q9 hide | Settle: (b) |
| Q10 labels | Settle: (a) default, (b) per mission |
| Q11 meters | Settle: (a) |
| new: Q12 | **Owner, optional:** should the lodge's bar appear from the start, or only once the story introduces the tide (a `showWhen` global)? Recommend a `showWhen` key, default shown; the lodge shows it after the briefing |

Missing design questions to settle in the next revision (not owner): the effects channel (M2/M3), the drift
cap rule (M1), reset behaviour (m6).

---

# Round 2 (delta)

Reviewed: `DOOM_BAR_DESIGN.md` rev 2 at `576c02b6f` against round 1 above. Read-only; code read in
`/data/be-deduction` on 2026-12-03 (working tree, including other sessions' unstaged edits). Findings are
appended as each check completes.

**Verdict: revise (small).** Seven of the nine R1 majors are fixed and verified against the code. M7 is not:
the replacement gate cannot open for a player with no guard. M6 is fixed for the top slot, but the wide-screen
fall-back lands mid-screen. No blocker. Fourteen minors, most of them one-line spec fixes.

## R1 findings: status, checked against the code rev 2 cites

| R1 | Status | Evidence |
|---|---|---|
| M1 drift cap | **Fixed** | §3.1 formula caps drift at `until - start` on its own; the example (`start 0`, `until 25`, drift 20, +30) gives 50; the lodge's `until: 35` with `start: 20` (`EH_LODGE_PLAN.md:1133`, `:1166`) now means exactly "15 of drift, never above 35 by itself" |
| M2 delivery without drift | **Fixed** | `add_server_writes_to_answer!` is at `game.rb:258-269` and builds the body from `server_write_record` (`:218-220`), so a `:doom` flag and branch fit. `write_server_globals!` records a name even when the value is unchanged (`wearables.rb:136-140`), so every level change puts `doom_level` in `serverGlobals`. Every browser caller calls `applyServerWrites` only when `serverGlobals`, `serverCompletedTasks` or `serverMissionConcluded` is present (`api-client.js:129-131`, `:190-192`, `deduction-runtime.js:239-241`), so a doom answer always reaches the new line at the end of `state-sync.js:372-410`. The case answer sites at `games_controller.rb:1427`, `:1530`, `:1920` and `:2654` are gated on `deduction_case?`, which is right because `onEarn` exists only in a case |
| M3 effect contract | **Fixed** | matches `deduction-runtime.js:278-304` (`writeState` at `:148-153`, then `runActions` with `source: 'deduction_server'`) and `prune_deduction_effects!` (`deduction_case.rb:942-952`); `doom/ran` and `ran` are gone |
| M4 runner extraction | **Fixed** (n9) | the two storing branches are the only `deduction_record!` callers in `run_deduction_actions!` (`deduction_case.rb:575-579`, `:599-601`); grant branches are case-safe (`:44-48`, `:73-75`); the sticky check reads either record. The `doom_add` refusal needs a clearer switch (n9) |
| M5 protected keys | **Fixed** (n3, n8) | mirrors `deduction_global_names_in` (`deduction_case.rb:319-330`), which, like the design, reads only top-level actions (`deduction_actions_of_type` flattens lists but does not descend into `onConfirm`, `:297-316`); `completed_only_task_ids_in` (`game.rb:425-445`) gains a sibling as at `:443` |
| M6 placement | **Partly fixed**: R2-M2 | the top slot is sound. The timer is `top: 20px; left: 50%; translateX(-50%)`, zoomed (`hud.css:11`, `:500-505`). The only competing rule is `[data-ui-theme] #scenario-timer-display` (`ui-themes.css:749`), which sets borders and not `top`, and `body.has-doom-top #scenario-timer-display` outranks it. Nothing writes the timer's `style.top` (`scenario-timer.js`, `hud-lanes.js`). The fall-back strip is wrong on wide screens (R2-M2) |
| M7 gate | **Not fixed**: R2-M1 | |
| M8 narrow tick | **Fixed** | `sync_state`'s pattern (`games_controller.rb:895-911`, `SYNC_STATE_COLUMNS` `:2894`, `sync_format_refusal` `:2932-2945`); `ensure_scenario_data_loaded!` (`game.rb:456-467`) loads **every** missing column, so a crossing's `complete_task!` (`:5871`, its own `save!` at `:5886`) runs on a whole row, as the viaPass credit already does (`:448`) |
| M9 forced close | **Fixed** | §2.3, Q4 and DB16 say "offer, declinable, second route"; DL12's `close_routes` (`scripts/validate_social/deduction.rb:3008-3029`) walks every hash with `onConfirm`/`actions`, so "minus the routes inside `doom.thresholds`" is buildable |
| m1–m3, m5, m7–m10, m12, m13 | **Fixed** | as §9 maps them |
| m4 offline queue | **Fixed**, refinement n4 | |
| m6 D9 list | **Fixed**, one file missing (n1) | |
| m11 lints | **Fixed**, but R1's "DB3 is silent under `--skip-ink`" was wrong (n6) | |

## New checks (question 2)

- **The timer move and shipped missions.** Twenty or more scenarios author `timers` (for example
  `m02_ransomed_trust`, `m04_critical_failure`, `m07_architects_gambit`, `sis02_energy`, `ca03`, `ca06`, `ca08`,
  `ca14` to `ca20`, `lab_social_engineering`, `lab_physical_pentest` and the deduction showcases). None has a
  `doom` block (a grep for `"doom`, `doom_add`, `doom_level` and `statsWhen` over `scenarios/` is empty), and
  `body.has-doom-top` is added only by the installer. **No shipped HUD changes.** The only future case is a
  mission with both a timer and a bar, and DT4 covers it.
- **`pauseIn` default `["vm"]`.** Sensible: the lodge has no VM, so the default is harmless there, and a
  SAFETYNET player in the VM is not charged. `isVmContextActive` is wider than "in the VM", though: it is also
  true for a hidden document or a blurred window (`vm-context-pause.js:44-48`), so the default also pauses while
  the player reads a lab sheet in another window (n12).
- **D1 (no `doom` block, byte-identical).** Holds. The guarded `applyServerWrites` line reads `answer.doom`,
  which the server never sets without `server_write_record[:doom]`. The ticker starts only with `drift`. The
  narrow tick 404s from `player_state` alone, with no scenario read. `prune_doom_effects!` returns before any
  save without a record, as `prune_deduction_effects!` does (`deduction_case.rb:943-944`).

## Findings

### Majors

**R2-M1. The showcase's culvert gate never opens for the player; M7 is still open** (§3.5 last bullet, §7
showcase, bridge steps). A gate opens for its `openFor` NPCs, for a held credential, or from inside. A bare
click from outside never opens it (`systems/door-gates.js:68-74`). `playerMayPassIf` only decides whether an
**already open** gate lets the player through: `openToPlayer` returns false unless `g.open` (`:655-658`). The
server's viaPass credit also needs the room to be on an NPC's route (`in_npc_route_room?`, `game.rb:518-519`).
A culvert with no guard, whose only rule is `playerMayPassIf: "doom_threshold_gallery"`, therefore stays shut at
every level, and the bridge steps "the culvert gate now opens" and "the gate still open" after reload fail.
§3.5's "a gate can **open** on a threshold" is true only for a guard's gate (the §4.2 "contractor" case is fine).
**Fix:** the `gallery` threshold runs `{ "type": "unlock_door", "room_id": "sluice_room" }` on a locked culvert
door. The server runs `unlock_room!` and the effect opens the sprites under `source: 'deduction_server'`
(`apply-actions.js:349-362`). That path survives a reload through `unlockedRooms` and needs no new action.
DB-E must count a threshold's `unlock_door` as an unlock route for that lock in the validator's solvability
and lock checks, or the culvert's lock reads as unreachable. Reword §3.5: "a door opens through a threshold's
`unlock_door`; a guard's gate can let the player tailgate once `doom_threshold_<id>` is true". The bridge's
forged-sync step should also check that the culvert room stays in `unlockedRooms`.

**R2-M2. The wide-screen fall-back strip lands mid-screen** (§1.1 "Strip (compact, or the fall-back)").
The strip's `top` is "4 px below the lowest bottom of the objectives pill, the timer and the music button". On
a wide screen the objectives element is not a pill. It is the left column, up to `max-height: 46vh`, or 38vh
between 769 and 1100 px wide or at 820 px tall or less (`css/objectives.css:5-10`, `:414-419`). The fall-back
fires exactly there, just above 900 px wide at a raised `--hud-zoom` (the HUD size step, `main.js:343-345`).
So the full-width strip (`left: 8px; right: 8px`) draws at about 40 % of the viewport's height, across the
game. It jumps when the panel collapses or expands. Because `#doom-bar` is in `TOP_BAR` and its top is under
`vh / 2`, `measureHud` also moves `topBarBottom`, and with it the notify lane, down to the middle of the screen
(`hud-lanes.js:486-493`). DT4's "zero intersections" passes on that layout. **Fix:** on a wide screen the
fall-back keeps the top row and narrows the bar to the gap between the objectives panel's right edge + 8 and
the music button's left edge − 8, below a set minimum width dropping the label (readout and track only). Use
the full-width strip only under `body.hud-compact`, where the objectives element is the pill. DT4 adds two
asserts: the bar's bottom is within the top 120 px × zoom, and the notify lane's top is no lower than the
lower of the bar and the moved timer.

### Minors

- **n1.** `npc-world-bubbles.js:92-93` keeps its own HUD avoid list (`HUD_SELECTORS`, with
  `#scenario-timer-display`), so NPC bubbles would draw under the bar. Add `#doom-bar` there, list it in D9 with
  a DT4 row (the list is unchanged in effect when the bar is absent), and make DB-D2 its owner.
- **n2.** `body.has-doom-top #scenario-timer-display { top: 46px }` assumes a 26 px bar. A themed frame
  (`[data-ui-theme]` borders use `var(--ui-frame-px)`, `ui-themes.css:748-760`), the `tide` style or a longer
  label changes that height. Use `top: var(--doom-top-clear, 46px)` and have the UI set the variable from the
  bar's measured bottom (zoom-divided, as `setPx` does, `hud-lanes.js:519-521`).
- **n3.** DB18 must be **❌** and must cover ink tags. If a source is applied by a server-run list, `applied`
  goes up, so the browser's next client-run `n = 1` is answered "done" and that rise is lost (§3.6). The server
  memo is built from `scenario_data` and cannot see `#doom_add:` tags, so "named only in deduction lists"
  cannot be computed. Define `serverOnly` as "named in any deduction list" and forbid the overlap.
- **n4.** `n` replay: "a missing apply is re-sent once" recovers only one rise when `doom_sent - applied >= 2`.
  Re-send each `n` from `applied + 1` to `doom_sent` in order. Also state that `doom/add` requests go out one
  at a time (one queue): if `n = 2` lands before `n = 1`, the server answers `n = 1` with "done".
- **n5.** Say in §3.4 and DB-D1 that the doom routes' own answers go through
  `stateSync.applyServerWrites(answer, clientTs)`, with `clientTs = stateSync.nextClientTs()` taken at
  dispatch, as `deduction-runtime.js:237-241` does. Calling `applyAnswer` directly would skip `serverGlobals`
  (the threshold globals and `set_global` keys) and the m3 ordering.
- **n6.** DB3's "silent under `--skip-ink`" (from R1 m11) is wrong. `ValidateSocial.check` runs whatever
  `--skip-ink` says (`validate_scenario.rb:9692`), and the social modules read the `.ink` sources themselves
  (`validate_social/deduction.rb:1798-1803`, `validate_social.rb:258-282`), as DL12 does. DB3's ink half should
  always run. R1 m11's `--skip-ink` clause is withdrawn.
- **n7.** Three keys are used but not specified. `atMaxEnds` (DB16) is missing from §2.1 and DB1.
  `hideLabelsUntilNear` is per mission in §1.2 and Q10 but per threshold in §3.7, and no lint checks it.
  `revealsOutcome` on `doom_add` (§2.5, DB10) is missing from §2.2's "one required key", so the
  `action_key_table.json` row must list it, or DB9's "key outside the table" fires on it.
- **n8.** `doom_level`'s declared default is `start`, which is not falsy. Until the server first writes it,
  `player_state` has no stored value, so every load's first sync logs "Ignored a client write to read-only
  global" (`game.rb:991-998`: only nil, false or '' count as an unchanged default). Seed
  `globalVariables['doom_level'] = start` in `initialize_player_state` beside the record.
- **n9.** "The `doom_add` branch is refused when the record is the doom record": a lambda getter cannot be
  told apart without calling it, and calling `-> { doom_record! }` would create the record. Give the runner an
  explicit `owner: :deduction | :doom` keyword.
- **n10.** Bridge step "five fake ticks (level 20)". The server counts real `OpsLog.clock` gaps, so five
  instant ticks on the live keyless server add about nothing. Either the bridge waits for five real ticks
  (about 5 minutes), or `window.__test.doom` names a dev-only server clock offset; the Rails tests use
  `travel_to`. Say which, so DB-G (Haiku) does not report a false "stuck".
- **n11.** `showWhen` against "threshold toasts always shown". Say what happens to a crossing before the bar
  is shown. Recommend: effects run, and their toasts and announcements are held until `showWhen` turns true,
  then shown once.
- **n12.** State that `pauseIn: "vm"` is `isVmContextActive`, which also pauses for a hidden document or a
  blurred window (`vm-context-pause.js:44-48`). Add the `pauseIn` and visibility cases to DB-D1's test list,
  which names none.
- **n13.** Shared-file owners: `scripts/validate_social.rb` (the one `Doom.check` line, DB-E) is not in §7's
  owner list. The schema fragment appears in both DB-A (drafted, frozen) and DB-E (lands it in
  `scenario-schema.json`); say that split.
- **n14.** DB16's second-route clause covers only `verdict_close`. A declinable `show_end_screen` offer also
  latches and never comes back (the showcase's `sluice`), so extend the clause to it. The showcase already
  meets it with the lever.

## Packets, tests and lints (question 3)

Consistent and buildable once R2-M1 and R2-M2 are fixed. Every DT has one owner, and that owner's §7 row names
it (DT1 is re-run at DB-G per the table). The order A → B → C/D1/E → D2 → H → C fixes → F → G → I works:
DT4's action-key check (D1's table row) runs in D2, after D1. The DB-D1/DB-D2 split matches m12. DB-H comes
before DB-F. The lints agree with the model: DB5, DB12 and DB17 all use the own-cap drift (drift alone
reaches at most `until`). The showcase's numbers check out: DB6 `2 <= 100/30`; DB5 is silent because `sluice`
100 > `until` 60; wrong valve ×2 + bell + full drift reach 110. The walkthrough should note that priming the
pump first caps the main variant at 95, so `sluice` is reachable only without the fall, which DB12's
positive-only sum does not see.

## Decisions (question 4)

§8 matches R1's dispositions row for row: Q1 (b); Q2 `pauseIn` with `["vm"]`; Q3 (b); Q4 an offer with a
second route; Q5 left to the lodge; Q6 the naming, with EP1; Q8 by §1.1 (but see R2-M2); Q9 (b); Q10 shown by
default with a per-mission hide (but see n7); Q11 one meter. The two owner questions are right to leave open
and are well put. **Q7** is a cost decision under the d20 rule. Its recommendation (a) is safe, and nothing
depends on (b). **Q12** is a taste call with a sound default and recommendation; n11 should be settled first
so that answer (b) is fully specified.

## Severity table (round 2)

| Severity | Count | Ids |
|---|---|---|
| Blocker | 0 | |
| Major | 2 | R2-M1 (M7 still open: gate), R2-M2 (M6 fall-back) |
| Minor | 14 | n1 to n14 |

R1 outcomes: M1, M2, M3, M4, M5, M8, M9 fixed; M6 partly fixed (R2-M2); M7 open (R2-M1); m1 to m13 fixed,
with m11's `--skip-ink` clause withdrawn (n6).

**Loop:** not closed. Two majors remain, so per AGENTS.md a round 3 is needed. The R2-M1 fix chooses a new
mechanism (a threshold's `unlock_door` and its validator credit), which is a design decision, so round 3 goes
to Opus as a delta on §1.1, §3.4–§3.6, §6 (DB3, DB16, DB18) and the §7 showcase.
