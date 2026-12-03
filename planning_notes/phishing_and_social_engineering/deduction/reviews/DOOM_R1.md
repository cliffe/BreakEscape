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

# Round 3 (delta)

Reviewed: `DOOM_BAR_DESIGN.md` rev 3 at `a4702cb59` against round 2 above. Read-only; code read in
`/data/be-deduction` on 2026-12-03 (working tree). Findings are appended as each check completes.

**Verdict: revise (small).** The two R2 majors are fixed for an honest player and for layout overlap, and
every R2 minor is in. Each fix leaves one gap that the code shows: the culvert's "PIN with no `requires`"
opens to a forged unlock with an empty attempt (R3-M1), and the "within the top 120 px × zoom" guarantee fails
whenever a timer element exists, because the themed timer box is 88 to 108 px tall, not the anchor's 62
(R3-M2). Both fixes are one rule each. No blocker; five minors.

## R2 findings: status, checked against the code rev 3 cites

| R2 | Status | Evidence |
|---|---|---|
| R2-M1 culvert | **Fixed for the honest path; R3-M1 open** | Server: the runner's `unlock_door` branch calls `unlock_room!` (`deduction_case.rb:579-580`; `game.rb:150-156` adds the room to `unlockedRooms` and saves), so the extracted runner gives a threshold the same. Browser: under `source: 'deduction_server'` the effect clears `doorProperties.locked` on every loaded door into the room and sets `gameScenario.rooms[id].locked = false` (`apply-actions.js:349-370`), so doors created later read it unlocked (`doors.js:525`). A click on an unlocked door goes through the `'unlocked'` handshake (`doors.js:832-842`), which the server grants because the room is in `unlockedRooms` (`game.rb:5255-5259`). Reload: the bootstrap writes `locked: false` for every unlocked room (`game.rb:2731`). A gate really never opens from outside (`door-gates.js:69-75`, `openToPlayer` `:655-660`), so the switch away from `playerMayPassIf` is right. §3.5's wording is right |
| R2-M1 lints | **Fixed**, refinement n3 | DB20 is checkable from data alone: thresholds are top-level, `room_id` is `unlock_door`'s only key (`action_key_table.json:11`), and `gate_splits?` can be mirrored. The `check_pin_locks` warning it silences is real (`validate_scenario.rb:2648-2653`). DB12's positive-only sum overestimates reach, so its ❌ never fires wrongly (it can only miss cases). The existing split walk (`validate_scenario.rb:7827-7841`) does walk `doom.thresholds` but reads no `room_id`, as §9.2 says |
| R2-M2 fall-back | **Fixed for overlap and mid-screen; R3-M2 open** | Static render with the real CSS (below): no full-width strip on a wide screen; W1/W2 never intersect the objectives, the timer or the anchor; layout depends only on the objectives' right edge (`hud-lanes.js:491`), so (d) holds |
| n1 to n14 | **Fixed** | §1.1 bubbles; `--doom-top-clear`; DB18 ❌ with ink; one queue and in-order replay (§3.6); `applyServerWrites` (§3.4); DB3 ink always; `atMaxEnds` cut and DB1 refuses it; `revealsOutcome` with its row (`"doom_add": { "required": ["source"], "optional": ["revealsOutcome"] }` fits the table's `actions` map, `action_key_table.json:2-11`); `hideLabelsUntilNear` one boolean in §1.2, §2.1, §3.7, DB1, Q10 (no per-threshold form left); `doom_level` seeded; `owner:` keyword; `doom-age-game.rb`; held toasts; `pauseIn` text and tests; owners; DB16 for `show_end_screen` |

**The window-blur pause (checked, no finding).** `isVmContextActive` is true for the launcher or flag
station, the VM Controls overlay, a hidden document, or a blur to outside the page; focus into the page's own
iframe does not count (`vm-context-pause.js:36-49`, `:63-69`). §3.3 states exactly that. A pause only slows
the player's own drift, which §3.2 already allows, so keeping it is sound.

**`revealsOutcome` and `hideLabelsUntilNear` (checked, no finding).** Both are fully specified, linted
(DB10, DB1) and carried where needed (the bootstrap strip lists `hideLabelsUntilNear`; nothing needs
`revealsOutcome` at runtime).

**`doom-age-game.rb` (checked, minor n1 only).** A `rails runner` edit of one game row is the
`door-strip-game.rb` pattern (`tools/playtest/door-strip-game.rb:9-13`, `:55-56`) and runs no `db:` task, so it
does not break the shared-database rule. The `elapsedMs` it raises survives the browser's next sync because
`merge_scenario_clock!` keeps the larger value (`game.rb:6531-6532`). The scoping guards are not written down
(n1).

## Static render (R2-M2)

`/data/tmp/scratch/ded-doomR3/render.mjs` and `compact.mjs` load the real `ui-themes.css`, `hud.css`,
`objectives.css` and `music-widget.css` in headless Chromium, place the objectives panel (expanded), the timer
(label and clock) and the anchor (music, menu, optionally VM), set `--hud-zoom`, and apply §1.1's rules to the
measured rects. Fonts fall back to Courier, so widths are approximate; heights are set by borders and padding.
Key numbers (screen px, theme `general`, the default `:root` theme, `ui-themes.css:29-33`):

| Size, zoom | Objectives right | Timer box | Anchor bottom | Layout | Bar bottom | 120 × zoom |
|---|---|---|---|---|---|---|
| 1920x1080, 1 | 336 | 20-108 | 76 | W1 (timer moved to 46-134) | 40 (timer 134) | 120 |
| 1280x720, 2 | 592 | 40-217 | 152 | W2, bar [772, 1252] | **273** | 240 |
| 1000x700, 2 | 592 | 40-217 | 152 | W2, bar [600, 972] | **273** | 240 |
| 1100x700, 3 | 888 | 60-325 | 228 | W3 (anchor already over the objectives) | **407** | 360 |
| 390x844 compact, 1 | pill | 20-108 | 76 | strip 112-134 | **134** | 120 |
| as above, no timer | | | 76 | W2 top 80, strip 80-102 | 106 / 102 | 120 |

With `cyberpunk` (`--ui-frame-px: 28px`, `ui-themes.css:125`) every timer bottom is 20 × zoom lower again.

## Findings

### Majors

**R3-M1. The culvert's lock opens to a forged unlock with an empty attempt** (§3.5 "Doors and gates", §7
showcase "culvert", DB20, §9.3 item 5). The design relies on "PIN with no `requires`, so the pad never opens
it", quoting the validator's message (`validate_scenario.rb:2650-2653`). The pad indeed never submits fewer
than `pinLength` digits (`minigames/pin/pin-minigame.js:470`), but the server's check is
`room['requires'].to_s == attempt.to_s` (`game.rb:5313-5316`). With no `requires`, a `POST unlock` with
`method: "pin"` and no `attempt` compares `""` with `""` and passes (`games_controller.rb:1244`, `:1257-1258`;
`unlock_method_matches_lock?` allows `pin` for a PIN lock, `game.rb:5159-5161`, `:5283`). So one request from
the console opens the doom-gated door at any level, against §3.2's threat model ("pass a threshold without its
level: impossible" holds for the globals, but the threshold's door is the consequence). Every lodge door a
threshold opens would inherit this (§9.3 item 5). The object branch has the same comparison
(`game.rb:5438-5441`), so a threshold's `unlock_object` on a PIN safe with no `requires` has the same hole.
The key branch (`requires.present? &&`, `:5290`) and `lock_answer_matches?` ("a blank secret or answer never
opens", `:5164-5170`) already refuse a blank secret. **Fix:** a blank `requires` never opens a `pin` or
`password` lock, in both branches (`is_valid = room['requires'].present? && …`), owned by DB-C (`game.rb`),
with a Rails test that an empty and a missing attempt are refused for a door and an object with no
`requires`, and that a PIN lock with a `requires` is unchanged. The validator's message then becomes true.
Add the forged empty-attempt unlock to §3.2's table and to the bridge's forged-request step (step 6). The
alternative, choosing another lock type, is worse: a key lock with no `requires` still opens to a lockpick
(`game.rb:5294-5299`), and `rfid`, `biometric` and `bluetooth` without an access list trust the client
(`:5301-5312`).

**R3-M2. The 120 px × zoom guarantee fails whenever a timer element exists** (§1.1 W2, the compact strip,
"The lanes", DT4 (b)). W2 and the strip put the bar 4 px below the lower of the anchor and the **timer**, and
§1.1 counts a `.hidden` timer too (`hud.css:523-526`). The design's "about 80 × zoom px" uses the anchor's
bottom (76 × zoom). But the timer is always themed: the default theme applies to `:root` and sets an 18 px
frame (`ui-themes.css:29-33`, frame rule `:748-760`), so the timer box is 88 × zoom tall from `top: 20px`
(`hud.css:500-521`) and ends at 108 × zoom (128 in `cyberpunk`, 28 px frame). The render gives a W2 bar bottom
of 137 × zoom (273 px at zoom 2) and a compact strip bottom of 134 × zoom, both over the 120 limit, so DT4 (b)
fails in the default theme for every timer row of its own matrix, and DB-D2 (Sonnet) would have no rule to
fall back on. W1's moved timer also ends at 134 × zoom, so "every layout ends within the top 120 × zoom px" is
not true of the notify lane either (it moves down 26 × zoom from today's 108, which is acceptable but should be
stated). With no timer the guarantee holds (W2 bar 80 to 106, strip 80 to 102). The overlap guarantee (a) holds
in every case. Nothing in v1 is hurt today (the lodge has no timers, `EH_LODGE_PLAN.md:1710`, and the showcase
has none), but a SAFETYNET "Exposure" meter in a timed mission (m02, m04 and m07 author `timers`) would hit it.
**Fix (one rule):**
- **W2** clears the timer sideways, not from below: its left limit is `max(objectivesRight, timerRight) + 8`
  whenever the timer's shown rect is lower than the anchor's bottom, and its `top` is always the anchor's
  bottom + 4. Then the bar ends by 106 × zoom. At 1000x700, zoom 2 (timer to 650, anchor right 972) the bar
  is 314 px wide (no label), from 156 to 208.
- **Compact**, with a timer: the strip goes under the timer, and DT4 (b) for compact reads "within
  `max(120 × zoom, timer bottom + 30 × zoom)`".
- **(b)** is about the bar's own box. Add "(g) with a timer, the notify lane's top is no lower than the moved
  timer's bottom + `LANE_GAP`".
- Fix the worked numbers (the objectives column's right edge at 1000x700, zoom 2, is 592, not 528; W2 is then
  372 px wide, not 436), and add a themed (`general`) and a `cyberpunk` row to DT4's matrix.

### Minors

- **n1. `doom-age-game.rb` guards.** Write the scoping into §7 so DB-F builds it that way. Take the row lock
  (`BreakEscape::Game.transaction { g = Game.lock.find(id); … g.save! }`): a live tick or sync saving the same
  `player_state` at the same moment would otherwise lose one of the two writes. Refuse unless `Rails.env` is
  development or test, and refuse a game without `player_state['doom']`. Change only `doom.activeMs` and
  `scenarioClock.elapsedMs`. Create no Mission or Game row (assert the counts, as `door-strip-game.rb:13`,
  `:55-56` does). Print the before and after values. With these guards it is well within the rule.
- **n2. W3's size and stacking.** "What changed" says "a pill the width of the music button". §1.1 says
  "exactly the anchor's width", and the anchor is a flex row of the music, menu and (when shown) VM buttons:
  132 or 202 × zoom px (`hud.css:580-586`, `ui-themes.css:412-421`, `game-menu.js:109-112`,
  `vm-controls-widget.js:63-65`). Pick one. Also, W3 arises **only** when the anchor already overlaps the
  objectives: W2's width under 96 × zoom with an anchor at least 132 × zoom wide means an overlap of at least
  28 × zoom. So the pill hangs below the anchor into the objectives column, whose z-index is 1300, above the
  bar's 1030, and is partly hidden. That is a degenerate HUD (zoom about 3 at 1100 px or less), so record it
  as DT4's baseline rather than design round it. "It touches nothing the music button does not already touch"
  is not quite true vertically; reword it.
- **n3. DB20/DB12 "only opener".** Define the opener set DB-E computes: the lock's own non-blank `requires`,
  any `unlock_door` with that `room_id` anywhere outside `doom.thresholds`, NPC `unlockDoor` mappings, flag
  rewards, and the deduction lists (DL routes). Add a ⚠️ for a threshold's `unlock_door` carrying a
  `condition`. The runner evaluates it once at the crossing (`deduction_case.rb:563-565`) and the crossing is
  latched, so a false condition then means the room never opens.
- **n4. The general split-gate gap** (§9.2's last paragraph, `validate_scenario.rb:7832` reads no `room_id`).
  It is right that it is outside the bar. Put it in the plan owner queue (`PLAN_OWNER_QUEUE.md`) so it is not
  lost, since every ordinary `unlock_door` into a split room is unguarded today.
- **n5. The culvert pad.** With no `requires`, the PIN pad still opens, takes 4 digits and answers "Invalid
  attempt" for every entry. A student may read that as a puzzle. §7 already has DB-F check the click. Make
  the check concrete: the `lockedHint` shows on the **first** refusal (`doors.js:916-924`), and the walkthrough
  says the grate is not a code puzzle.

## Is it ready to build? (question 4)

The two majors touch only DB-C (one guard in `game.rb`, with its test), DB-D2 (the W2 and compact rule, DT4)
and DB-F (the bridge step). Nothing in the contract, the pure model, the browser runtime or the validator
depends on either. **Packets that can start now, in order:**
1. **DB-A**, contract freeze, on `opus55`.
2. **DB-B**, the pure model in JS and Ruby, on Sonnet, after DB-A.
3. **DB-D1** (browser runtime) and **DB-E** (validator; fold in n3), on Sonnet, in parallel after DB-A.
4. **DB-C** (server), on Sonnet, after DB-A, **once rev 4 has written R3-M1's guard into its scope**. The
   guard is one line in each of two branches; DB-H, the Opus server review, checks it.

Held until round 4 closes: **DB-D2** (R3-M2), **DB-F** and **DB-G** (R3-M1, n1, n5). DB-H, DB-I and DB-J as
planned.

## Severity table (round 3)

| Severity | Count | Ids |
|---|---|---|
| Blocker | 0 | |
| Major | 2 | R3-M1 (empty-attempt unlock of a blank-`requires` PIN lock), R3-M2 (120 × zoom fails with a timer) |
| Minor | 5 | n1 to n5 |

R2 outcomes: R2-M1 fixed for the honest path, with its forged-request gap carried as R3-M1; R2-M2 fixed for
overlap and placement, with the height guarantee carried as R3-M2; n1 to n14 fixed.

**Loop:** not closed. Two majors remain, so a round 4 is needed. R3-M1 changes an access check (the server's
unlock validation), so per AGENTS.md ("Cheaper later rounds") round 4 is an **Opus delta**, not Sonnet, on
§1.1, DT4, §3.2, §3.5, §7 (showcase, bridge, `doom-age-game.rb`) and DB20.

# Round 4 (delta)

Reviewed: `DOOM_BAR_DESIGN.md` rev 4 at `9a21495e2` against round 3 above. Read-only; Opus delta (R3-M1
touches an access check). Code read in `/data/be-deduction` on 2026-12-03 (working tree), and T517 at
`72ddf5a4f`. Findings are appended as each check completes.

**Verdict: build.** Both R3 majors are closed: R3-M1 is now a correctly placed dependency with a test that
checks it, and R3-M2's "beside the timer" rule holds in the re-run render. Rev 4 touches nothing in DB-A's
scope. No blocker, no major; four minors, all for packet prompts (DB-D2, DB-E, DB-C), none needing another
round.

## R3 findings: status

| R3 | Status | Evidence |
|---|---|---|
| R3-M1 blank-`requires` unlock | **Closed (as a dependency)**, refinements n1 and n4 | The hole is as stated: door `room['requires'].to_s == attempt.to_s` (`game.rb:5313-5316`), object the same (`:5438-5441`). A locked door refuses `unlocked` (`:5271-5275`) and any method outside the lock type (`:5283-5286`), so `pin`/`password` with a blank attempt is the only gap for a threshold's `pin` door, and §3.2's new row says so. The order (main merged after the fix, before DB-C; DB-C waits otherwise; DT14 only verifies) is in §3.5, §7 and DB-C's row. `key`, `combination`, `cryptex` and `flag` refuse a blank, as §3.5 says (`:5291`, `:5164-5181`, `:5435`). The commit `72ddf5a4f` is not in any local clone (`/home/deploy/BreakEscape`, `/data/be-*`), so T517 itself was not read; DT14 is judged against the brief's description of it |
| DT14 | **Both cases covered** | Locked blank: a `pin` door and a `pin` object with no `requires`, `method: "pin"`, attempt missing and `""`, and the same for `password`: refused. Unlocked object with blank `requires` (`locked: false`): still opens through `method: "unlocked"`. That row returns at `:5378-5388`, before the `pin` case, so T517 cannot break it; it is a cheap guard, not a probe of the object note. The honest client never sends `pin` to a `locked: false` object (`unlock-system.js:1099-1104` sends `unlocked`), and an object with no `locked` key goes through the pad, which always sends `pinLength` digits, so no honest path changes. Plus a `pin` door with a `requires` (right opens, wrong refused) and the threshold's own `unlock_door` |
| DB20 answerless-lock ⚠️ | **Sensible; one type inverted** (n1) | `key`: a lockpick opens any key lock, but only one the server sees as held (`has_lockpick_in_inventory?`, `game.rb:920-933`, forged items skipped), so the ⚠️ is right in spirit. `biometric`, `bluetooth`, `ble`: client-trusted (`:5307-5312`, objects `:5424-5427`), right. **`rfid` without an access list is not answerless**: `rfid_lock_passes?` sends it to `rfid_requires_held?` (`:4504-4505`), and `rfid_requires_card` returns nil for an empty `requires` (`:4530-4531`), so a blank-`requires` rfid lock with no `access` refuses everything. The answerless rfid case is the opposite one: **with** an `access` list, any held card the list admits opens it (`:4507-4510`). The code comment at `:5300-5301` ("client-trusted as before") is stale; R3-M1's own text in round 3 repeated it |
| DB20 on the corpus | **No false positives possible** | DB20 reads only `doom.thresholds`, and no shipped scenario has `doom`, `doom_add` or `doom_threshold_` (grep of `scenarios/`: none). Lock survey of all 246 scenario files (ERB tags stubbed; `/data/tmp/scratch/ded-doomR4/locks.rb`): no shipped room or object has a locked `pin` or `password` lock with a blank `requires` (rooms: 31 `pin`, 12 `password`, all set; objects: 30 and 29, all set; the one apparent blank, m03 `wall_safe_server`, is an ERB value), so T517 changes no shipped mission. Every locked `rfid` room with a blank `requires` (9) has an `access` list, which is the case n1 says DB20 should flag if a threshold ever relied on one |
| R3-M2 120 × zoom | **Closed**, refinements n2 and n3 | Re-ran `/data/tmp/scratch/ded-doom4/render4.mjs` unchanged (output `/data/tmp/scratch/ded-doomR4/out4.txt`): `rows=196 over120(non-baseline)=0 intersections(non-baseline)=0`, identical to rev 4's own `out.txt` line for line. W2 is beside the timer in every W2 row (zero hits with the timer), its top is 80 × zoom and its bottom 106 × zoom; W1 bars end at 40 × zoom; compact strips at 102 × zoom |
| DT4 exceptions | **Acceptable; one not documented** (n2) | W3 needs a HUD zoom of 3 at 1100 px wide or less, and the 844x390 strip needs zoom 2 on a phone; both come only from raising the HUD-size step (`hudZoom = (scale + hudStep) / 2 / dpr`, `main.js:340-345`). Both are named in §1.1 and DT4 as baselines. But see n2 for a third |
| n1 `doom-age-game.rb` | **Fixed** | Row lock in a transaction, env guard, doom-only, two keys with a before/after compare, row counts, printed values (§7 "Time in the bridge") |
| n2 W3 | **Fixed** | anchor width with the citations; overlap-only; z-order stated; "touches nothing" gone |
| n3 "only opener" | **Fixed**, except the rfid case (n1) | the set is defined; citations hold (`game.rb:5717-5724`, `:5745-5746`; `validate_social/deduction.rb:1233`, `:2292`, `:3023`; the condition is evaluated once, `deduction_case.rb:565`) |
| n4 split-gate gap | **Fixed** | queued (`dff449dae`, `PLAN_OWNER_QUEUE.md`) |
| n5 culvert pad | **Fixed, checked** | `maxAttempts` reaches the door (`doors.js:542`); one wrong entry sets `maxAttemptsReached` and closes the pad after 3 s (`pin-minigame.js:928-940`, `:920`); the result is not `cancelled` (`:963-968`), so "PIN Rejected" carries the `lockedHint` (`minigame-starters.js:624-628`). A PIN cracker makes attempts unlimited (`pin-minigame.js:107-109`), as the walkthrough line covers |

## Findings

### Minors

- **n1. DB20's rfid case is inverted** (§3.2 second new row, §3.5 "Other lock types", §6 DB20 last ⚠️ and
  "only opener" item 1). `rfid` **without** `access` and with a blank `requires` refuses every attempt
  (`game.rb:4504-4505`, `:4530-4531`), so warning on it is a false positive. `rfid` **with** `access` opens
  to any held card the list admits (`:4507-4510`, `acl_admits?`), so it is an opener the set leaves out, and a
  threshold-only room with an access list would pass DB20 silently. Fix: the ⚠️ names "`rfid` with an
  `access` list" (not "without"); the opener set's item 1 counts an `rfid` lock's `access` list (and its
  `requires` card ids) as openers. Optionally narrow the `key` ⚠️ to scenarios where a lockpick can be held
  (a start item, a placed item or an NPC's `itemsHeld`). Owner: DB-E. The stale code comment at
  `game.rb:5300-5301` is for the code owner, not this design.
- **n2. The timer move's limit was not applied to W3 in the render, and 900x600 at zoom 3 breaks it.**
  `render4.mjs` applies the limit only in `compactRule`; `wide()` moves the timer under the W3 pill
  unconditionally. In four rows the moved timer leaves the screen: 900x600, zoom 3, with a timer, VM button
  on or off: the notify lane starts at 601 (`general`) and 691 (`cyberpunk`) on a 600 px viewport (see
  `out4.txt`, `W3-tmove`). §1.1 says only the 844x390 phone hits the limit, and DT4 fails on any unlisted
  baseline, so DB-D2 (Sonnet) would meet an undocumented case. Under §1.1's own rule the move is refused there
  and the pill goes under the timer, ending about 138 × zoom. Fix (wording only): W3 rows are baselines for
  (a), (b) and (g) together, or list "900x600, zoom 3, timer, both themes" as a (b) baseline beside 844x390;
  and apply the limit to W1 and W3 in the render so the claim is checked. All four rows are already W3
  baselines for (a), so nothing new is designed around.
- **n3. Measure the timer unmoved, or W3 can flip-flop.** The layout is re-picked "on every HUD relayout"
  (§1.1), and relayouts fire on toasts, captions and resizes (`hud-lanes.js:1196-1226`). W3 moves the timer
  only "if the pill would come within 8 px of the timer". Once moved, the timer no longer touches the pill,
  so a pass that measures the moved timer drops `has-doom-top`, the timer returns, and the next pass moves it
  again: the timer jumps on every toast. W1 and the strip move it unconditionally and the timer move's limit
  reads "the unmoved timer", so only W3's condition is exposed. Fix: every layout decision uses the timer's
  unmoved rect (its rect with `has-doom-top` off, or its height placed at its own `top`), and DT4 adds "two
  relayouts in a row give the same layout and timer top". Owner: DB-D2.
- **n4. Pin the dependency to T517.** §3.5 and §7 describe the fix only in words, and the words differ from
  T517 as briefed: §3.5 says the helper "covers combination, cryptex and the other lock types" (those already
  refuse a blank; T517 is described as `pin`/`password`), and it names one log line (`:5440`) where four print
  a secret or attempt today (`game.rb:5253`, `:5265`, `:5376`, `:5440`). Fix: name T517 and `72ddf5a4f`, make
  DB-C's start gate `git merge-base --is-ancestor 72ddf5a4f HEAD`, and say "unlock logs print no secret" rather
  than one line. One more check for DT14 or DB-F: T517's refusal of a blank must reach the pad as a wrong PIN,
  not a scope refusal, which the pad reports as `cancelled` and so shows no hint (`pin-minigame.js:508-519`);
  bridge step n5's "first toast carries the hint" already catches it.

## Is it ready to build? (question 4)

**Yes.** Rev 4 changes nothing in DB-A's scope: its diff from rev 3 touches §0.5, §1.1, §3.2, §3.5, §6, §7, §8
and §9, and none of §2 (the block, the action), the action key row, the vectors, DT0 or DT1. DB-A carries on
from rev 3 as it is.

Order after DB-A, with models (§7; the minors go into the named packets' prompts):
1. **DB-B** pure model, JS and Ruby: Sonnet, after DB-A.
2. **DB-D1** browser runtime and **DB-E** validator (with n1): Sonnet, in parallel after DB-A.
3. **Main merge** with T517 (`72ddf5a4f`), by the orchestrator after BE0 lands it; then **DB-C** server
   (DT14 per n4): Sonnet.
4. **DB-D2** browser UI (with n2, n3): Sonnet, after DB-D1.
5. **DB-H** adversarial server review: `opus55` ("review" in the description), after DB-C; DB-C's fixes on
   Sonnet; delta rounds on Opus (access checks).
6. **DB-F** showcase, ink, walkthrough, proof script, `doom-age-game.rb`: `opus55`, after DB-H is clean.
7. **DB-G** scripted runs on the keyless server (3043): Haiku, Sonnet only to confirm a "stuck".
8. **DB-I** lodge wiring: Sonnet, from the lodge revision that picks up rev 4 (§9.3 items 6 to 8).
9. **DB-J** `statsWhen` (optional): Sonnet, any time after DB-D1.

## Severity table (round 4)

| Severity | Count | Ids |
|---|---|---|
| Blocker | 0 | |
| Major | 0 | |
| Minor | 4 | n1 (DB20 rfid inverted), n2 (W3 timer move off screen at 900x600 zoom 3, undocumented), n3 (W3 flip-flop: measure the timer unmoved), n4 (pin the dependency to T517; four log lines) |

R3 outcomes: R3-M1 closed as a dependency (DT14 covers both the locked-blank and the unlocked-object case);
R3-M2 closed (render re-run: 196 rows, 0 over, 0 intersections outside the baselines); n1 to n5 fixed.

**Loop: closed.** Round 4 finds no blocker or major and confirms the round 3 findings closed, so by AGENTS.md
the design review stops here. The four minors are wording and lint details for DB-C, DB-D2 and DB-E's prompts
(or a rev 4.1 by a Sonnet fixer); none needs another review round.

# Round 5 (delta, rev 5)

Reviewed: `DOOM_BAR_DESIGN.md` rev 5 at `dbcfd29a8` against round 4 above, for the owner's Q7 note ("Use the
art ui skin for the bar -- similar to the health bar, but longer maybe vertically along the right hand side").
Read-only; Opus delta (rev 5 adds design decisions: the rail, a `computeLanes` input, DB11's ⚠️, the 28 px
thickness). Code read in `/data/be-deduction` on 2026-12-03 (working tree). Q12 is settled and not re-opened.
Scratch: `/data/tmp/scratch/ded-doomR5/`. Findings are appended as each check completes.

**Verdict: build after a rev 5.1 (Sonnet fixer, no new round).** The owner's note is honoured in place and
form: a long vertical bar on the right in the health bar's thin frame, track and stepped fill, and the re-run
render matches rev 5's own output line for line. The `hud-lanes.js` change keeps every shipped mission's lanes
(D1/D5 hold). One major: the 64 px readout cap does not fit the design's own readouts in the real skin fonts,
so DB11's 7-character rule is wrong. Seven minors, all wording or packet-prompt detail.

## Checks

| Check | Result | Evidence |
|---|---|---|
| 1. Same skin as the health bar | **Yes, with three wording slips** (n3, n4) | Health bar: `[data-ui-theme][data-health-style="bar"] .health-bar` is 154 x 28, `border-width: var(--ui-square-px)` with the `--ui-square-*` border image, `--ui-bar-track` clipped to the padding box, pixelated (`ui-themes.css:614-628`); fill `linear-gradient(var(--ui-bar-fill-hi) 0 2px, var(--ui-bar-fill) 2px)`, `steps(8, end)` (`:635-640`); notches by `.health-bar-track::after` (`:642-649`). Markup `div.health-bar[role=meter] > .health-bar-track > .health-bar-fill` (`health-ui.js:49-53`). Rev 5's frame, track, stepped fill and notch technique are those, with the accent in place of the health red. The rail's button with a child `role="meter"` keeps the health bar's meter pattern |
| 1. Longer, vertical, right-hand side | **Yes** | V is the default on every wide screen at zoom 1 and 1.5 and at 1920x1080 at every zoom: 208 of 280 wide rows; rail tracks 240 to 666 px against the health bar's 154; right edge on the music anchor's (`music-widget.css:6-11`) |
| 2. Render re-run | **Identical to rev 5's** | `render5.mjs` re-run unchanged (`ded-doomR5/out5-r5.txt`): `rows=392 failures(non-baseline)=0 baselines=60 layouts={"V":208,"W2-nolabel":32,"W3-under":28,"W2":24,"strip":68,"strip-low":4,"W3":28}`; `diff` against `ded-doom5/out5-rev5.txt` empty |
| 2. Baselines | **Acceptable; documented, one understated** (n6) | A copy that prints what each baseline suppresses (`ded-doomR5/render5b.mjs`, `out5b.txt`): W3 20 rows `obj`, 4 `obj+combat`, 4 `obj+inv`; W3-under 14 `obj+combat+over120`, 14 `obj+inv+over120`; all at zoom 3, ≤1100 px wide (both skins) or 1280x720 (`cyberpunk`). The 4 strip-low rows are 844x390, zoom 2, timer. All need a raised HUD step (`main.js:343-345`), and in those rows the existing timer (z 1040, 324 px tall at zoom 3) already overlaps the inventory strip, so the HUD is degenerate before the bar arrives. §1.1 and DT4 name them by size, zoom and theme |
| 3. D1 with no `doom` | **Holds** | `TOP_BAR` is read only by `measureHud` (`hud-lanes.js:487`) and the ResizeObserver list (`:1200`), both through `querySelector`, which returns null for `#doom-bar:not(.doom-bar--rail)` without the bar, and `shownRect(null)` is null (`:466-467`). With `rightRailLeft = vw`, notify right = `min(vw − 20, vw − 8)` = today's `vw − DESKTOP_RIGHT` (`:181-182`); message margin = `max(16, 8)` = today's `SIDE_GUTTER` (`:184`). `computeLanes`' callers are `hud-lanes.js:975`, `:997`, `:1023`, `:1027`, `:1044` and three tests (`ui-hud-lanes.test.mjs:59`, `:218`, `:702-713`); none passes `rightRailLeft`, and no test compares `measureHud`'s object, so the new key breaks nothing, provided the default is written (n2) |
| 4. DB11 over 7 characters | **Wrong rule** (M1) | see M1 |
| 4. 28 px thickness | **Sensible** | The health bar is 28 px tall in every skin (fixed `height: 28px`); rev 5's `calc(12px + 2 * var(--ui-square-px))` gives 28 in six skins and 32 in `cyberpunk` (10 px frame), which keeps a 12 px channel for the strip's 10 px text where the health bar's would be 8. At zoom 3 the rail's track is 84 px wide in a 192 px column; the phone strip at zoom 2 ends at 216 of 844. Say "28 (32 in `cyberpunk`, where the health bar stays 28)" (n3) |
| 5. DB20 `rfid` | **Correct**, one dead clause (n7) | `rfid_lock_passes?` sends a lock without an `access` Hash (`acl_lock?`, `game.rb:4477-4479`) to `rfid_requires_held?` (`:4505`), and `rfid_requires_card` returns nil for an empty `requires` (`:4529-4531`): refuses everything. With `access` and card ids, any card `rfid_passing_card_id` admits opens it (`:4507-4510`). The door path calls it (`:5304`), the object path too (`:5427`); `:5302-5303` still says "client-trusted as before", stale as rev 5 notes |
| 5. DB-C start gate | **Right command; it fails today** | `72ddf5a4f` ("Locks: blank requires never validates a pin/password attempt; no secrets in unlock logs") is on `origin/main` through T517's merge `fca27929f` under `95d2f26f3` (fetched for this read). `git merge-base --is-ancestor 72ddf5a4f HEAD` is false at `074104850`: the orchestrator must merge main into `build/deduction` before DB-C, as §7 says |
| 5. DT14 against T517 | **Matches** | T517 adds `Game.secret_matches?` (blank or whitespace secret never matches) on the door (`:5324` after) and object (`:5448` after) `pin`/`password` cases and removes the secret and attempt from all four log lines. A refusal goes to the controller's plain `422 { success: false, message: 'Invalid attempt' }` (`games_controller.rb:1278-1284`), not `render_lock_step_refusal`, so the pad shows a wrong PIN with its hint (the scope branch is `pin-minigame.js:508-519`). T517's `blank_requires_unlock_test.rb` already covers blank refusal on doors and objects (nil, `""`, `" "`), right and wrong secrets, an NPC `unlock_door` on a blank door, and clean logs; DT14 should name it (its own rule) and keep only the unlocked-object row, the threshold `unlock_door` row and the pad check |
| 5. T518 | **Not read** | `76acbf915` is in no ref fetched (`main`, `vm/deduction-engine`, `-slice2`, `-art-lodge`, `-owner-assets`) or local clone. Rev 5 does not depend on it. If it changes the object `pin` path (an open-object guard), re-check DT14's `locked: false` object row after the merge that brings it |

## Findings

### Majors

- **R5-M1. The 64 px readout cap cuts the design's own readouts in four of seven skins, so DB11's
  7-character rule is wrong** (§1.1 "Typography" and "The rail's box", §6 DB11; the author's own call). The
  cap's text box is 64 − 2 × `--ui-square-px` − 4 px padding: 44 px (40 in `cyberpunk`). `--ui-heading-font`
  is GNF only in `general`, `spy` and `secops`; `cyberpunk`, `crt` and `circuit` use Press Start 2P and
  `eldritch` Pixelify Sans, and six skins set `uppercase` with 1 to 2 px spacing (`ui-themes.css:61-63`,
  `:107-109`, `:153-155`, `:199-201`, `:248-250`, `:295-297`, `:343-345`). Measured at 12 px with the real
  fonts loaded (`ded-doomR5/cap2.mjs`): "2 ft" 52 px and "100%" 52 px in the three Press Start skins (cut;
  `percent` is the default format, so its top value is cut there); "Rising" 54 in `spy`/`secops`, 50 in
  `eldritch`, 78 in Press Start (cut in five skins); "Exposed" 49 even in `general`, where "Swelling" (45) is
  also cut. So a 7-character readout overflows in every skin and a 4-character one in three. Rev 5's render
  could not see this: its fonts fall back to Courier (§1.1 says so). The cited model, `.combat-button-label`,
  is fixed GNF at 10 px, not the theme font (`hud.css:220-226`). **Fix (rev 5.1, DB-D2 and DB-E):** size the
  cap once at install to the mission's widest possible readout (every band label; `unit` and `value` at 0 and
  `max`; "100%" for `percent`), measured in the active skin, clamped to 64 to 128 px; the rail column takes
  that width and keeps it for the session (re-measured only on a theme or zoom change), so the lanes still never
  move with the text and `rightRailLeft` stays fixed. At 128 px (108 px of text) every skin fits 8 characters
  (Press Start: "SWELLING" and "CRITICAL" 104 px), so DB11 ⚠️ becomes "a readout longer than 8 characters".
  DT4 gains a cap-fit row per skin with the fonts loaded, and the render's V test uses the 128 px worst case
  for the objectives clearance (condition 2). The weaker alternative (keep 64 px, draw the heading font at
  8 px in the Press Start skins, ⚠️ over 4 characters, bands not drawn in the cap) loses the band readouts the
  design wants (§1.1, §4.2).

### Minors

- **n1. How the rail follows the HUD is not specified, and "through the existing relayout" is not true**
  (§1.1 "The layout" and "What else is on the right"). `relayout` lives inside `startHudLanes` and places
  only the lanes (`hud-lanes.js:1149-1154`, `:1196-1226`); it has no hook and dispatches no event. The rail
  must move when `dockTop` changes (Punch and Block hide on a KO, `ui/hud.js:280-285`; `--tray-scrollbar`; a
  HUD-size change) and when V flips to W2 or back, and `measureHud` must read the rail **after** it is placed,
  or the lanes take a stale `rightRailLeft` or `topBarBottom` until the next relayout (a rail-form bar is not in
  the ResizeObserver list, `:1200`, so nothing re-triggers it). Fix: name the mechanism. Either (a) DB-D2's
  `placeDoomBar()` runs on its own `resize` and a ResizeObserver over the anchor, timer, objectives and `DOCK`,
  then calls `window.hudLanesRelayout()` (the precedent: `crypto-workstation.js:99`, `minigame-manager.js:203`),
  so the rAF-deferred lanes pass (`:1152`) reads the placed bar; or (b) one optional pre-measure hook in `run()`.
  (b) is a further `hud-lanes.js` change and goes in D9. DT4 adds a dynamic row: Punch and Block hidden then
  shown with the rail placed; the rail's bottom follows in the next frame and DT4 (c) still holds.
- **n2. D5 and D9 do not list the rev 5 `hud-lanes.js` changes** (§5; §9.5 says §5 is not changed). D9 says
  the engine-wide changes are "**only** these" and names only the `TOP_BAR` selector; D5 still says `TOP_BAR`
  "gains `#doom-bar`". Add `measureHud`'s `rightRailLeft` and `computeLanes`' optional input, each with DT4
  (i), and write the default where it is read: `rightRailLeft = vw` in `computeLanes`' destructuring (or a
  non-finite value read as `vw`), because a missing key would make `min(vw − 20, undefined − 8)` NaN, and
  every existing call and test (`ui-hud-lanes.test.mjs:59`, `:218`, `:702-713`) omits it.
- **n3. The skin wording has three slips** (§1.1 "Frame and track", "Fill", "Typography"). (i) The health
  fill's 2 px highlight is not on its leading edge: an unturned `linear-gradient` runs top to bottom, so it is
  a sheen along the bar's top, the whole length. To match, the rail turns it `to right` (a 2 px sheen down
  the track's left side), and the horizontal forms and the strip use it **unchanged**; rev 5 has it the other
  way round (`to left` would put a 2 px line at the fill's tip). (ii) "the health bar's own 28 px" holds in six
  skins; in `cyberpunk` the doom track is 32 and the health bar 28. (iii) the `.combat-button-label` citation
  (see R5-M1).
- **n4. In `cyberpunk` the accent is the health bar's pink** (§1.1 "Fill"). `--ui-accent` `#ff4fd0` against
  `--ui-bar-fill` `#ff3ec8` (`ui-themes.css:148`, `:162`): the `plain` rail would read as a second health bar,
  which is what the accent was chosen to avoid. "Red in every skin" is also not so (`crt` fills amber
  `#ffb347`). `tide` sets its own colours, so the lodge is not affected. Fix: one line in the doom stylesheet,
  `[data-ui-theme="cyberpunk"] #doom-bar { --doom-fill: var(--ui-bar-frame); }` (cyan `#41f0fb`) or the
  `--ui-success` token, and DB-D2's contrast check adds "fill hue differs from `--ui-bar-fill`" for `plain`.
  Accent against `--ui-bar-track` is 6.2:1 or better in all seven skins, so §1.4's 3:1 holds.
- **n5. The phone strip draws its text over the fill** (§1.1 "Phones"; §1.4 checks the readout only against
  the track). `--ui-text` on `--ui-accent` is 1.2:1 to 2.7:1 across the seven skins, under 4.5:1 in all. Fix:
  the strip's label and readout take a 1 px `--ui-bar-outline` text outline (four `text-shadow`s), or sit on a
  track-coloured chip, and §1.4 checks text against the fill too.
- **n6. The W3 baselines also cover the inventory strip or Punch and Block** (§1.1 W3, DT4 (a)). 8 W3 and 28
  W3-under rows intersect `#inventory-container` or `#combat-buttons` (above), not only the objectives. At
  z-index 1030 the bar draws over the strip (z 1000, `inventory.css:12`) and under Punch and Block (1100,
  `hud.css:149`). DT4 (a)'s blanket exception already covers it, so no test changes; §1.1 should say so, and
  that the existing timer already overlaps the strip in those rows.
- **n7. DB20's `rfid`-with-`access` ⚠️ can never fire** (§6 DB20). The opener set's item 1 now counts an `rfid`
  lock's `access` list as an opener, so a threshold is never the "only opener" of such a room, and the ⚠️
  conditioned on "only opener" is dead. The risk the ⚠️ meant (the room opens to a card before the level) then
  passes silently. Fix: warn whenever a threshold's `unlock_door` targets an `rfid` room with an `access` list
  ("opens to an admitted card before the threshold"), independent of the only-opener test; keep the access list
  in the opener set for DB12's reach.

**Observation (no change asked).** The rail narrows the notify lane by 78 × zoom + 8 px: at 900x600, zoom
1.5, from 390 to 285 px (190 CSS px of toast). It is within the render's rules and a raised-HUD case; DB-D2
may set a floor (for example, toasts may overlap the rail's track below 240 × zoom) if a playtest finds wrapped
toasts hard to read.

## Is it ready to build? (question 6)

**Yes, after a rev 5.1 by a Sonnet fixer** applying R5-M1 (with the fix as written) and n1 to n7. Round 5 is the
design loop's cap and no blocker is open, so there is no round 6; DB-D2's DT4 cap-fit row checks R5-M1.

Scope changes by packet:
- **DB-D2** gains: the install-time cap width (64 to 128 px, measured per skin) and the cap-fit DT4 row with
  fonts loaded (R5-M1); the placement mechanism and the dynamic DT4 row (n1); the `rightRailLeft = vw`
  default and the D5/D9 entries (n2); the gradient turned `to right` on the rail only (n3); the `cyberpunk`
  `plain` fill line (n4); the strip text outline (n5); the W3 wording (n6). A re-run of the render with the
  fonts loaded and the 128 px worst-case column, recording the new V/W2/W3 split and baselines in §1.1 before
  DT4's baseline list is written.
- **DB-E**: DB11 ⚠️ over 8 characters, not 7 (R5-M1); DB20's `rfid`-with-`access` ⚠️ independent of "only opener"
  (n7).
- **DB-C**: unchanged, but its start gate fails today: merge main (at or after `95d2f26f3`) into
  `build/deduction` first. DT14 names T517's `blank_requires_unlock_test.rb` for the rows it covers. If T518
  arrives in the same merge, re-check DT14's `locked: false` object row.
- **DB-A, DB-B, DB-D1, DB-F, DB-G, DB-H, DB-I, DB-J**: unchanged. (The showcase's `unit` " ft" readout is at most
  4 characters and fits in every skin under the fix.)

## Severity table (round 5)

| Severity | Count | Ids |
|---|---|---|
| Blocker | 0 | |
| Major | 1 | R5-M1 (readout cap too narrow for the real skin fonts; DB11's 7-character rule) |
| Minor | 7 | n1 (rail placement and relayout order unspecified), n2 (D5/D9 and the `rightRailLeft` default), n3 (gradient orientation, 28/32 px, label citation), n4 (`cyberpunk` accent equals the health pink), n5 (strip text over the fill), n6 (W3 baselines hit the dock), n7 (DB20 rfid-with-access ⚠️ unreachable) |

Round 4 outcomes: n1 fixed (DB20's `rfid` case turned round, checked against `game.rb:4505-4531`; n7 above is
a consequence of the opener-set wording); n2 and n3 closed by rev 5's design (no wide layout moves the timer; the
unmoved-rect rule and DT4 (h) kept for the strip); n4 fixed (T517 and `72ddf5a4f` named, the gate written, four
log lines, the pad check; all match T517's diff).

**Loop: closed at round 5** (AGENTS.md: design reviews stop at round 5 unless a blocker is open). R5-M1 and the
minors go to a rev 5.1 by a Sonnet fixer and into DB-D2's and DB-E's prompts.
