# Server trust fixes: implementation plan (rev 6)

Status: plan, ready for review then build. Code base: branch be0/server-trust at 2328139359 (main merged in).
Planning only; no code changed. Line numbers are approximate and will drift, so find each function by name.

This file is the whole brief for the builder and reviewers of each slice. It stands alone. The audit behind it
is `planning_notes/security/P1P2_AUDIT.md`.

## 1. The gaps

Break Escape is a Rails engine. The browser runs the game, and the server decides what counts: unlocks,
inventory, task completion, mission conclusion, score. Hacktivity reads two things from a game: the
conclusion (`mission_concluded_at`, `status`, `completed_at`) and `games.score`, which Hacktivity's
`GameScoringJob` writes from the engine's `Game#policy_score` after every successful task POST
(`on_task_complete`, games_controller.rb:2490-2495) and on every conclusion (`after_commit
:fire_completion_callback`, game.rb:61-63). Hacktivity: config/initializers/break_escape.rb:6-16,
app/jobs/game_scoring_job.rb:24-36 and :104-111. Each gap below lets a hand-made request get past a check that
honest play has to pass.

| Id | Severity | Gap |
|---|---|---|
| F7 | HIGH for sis01, sis02, lab_physical_pentest | Their missionConclusion aim declares `concludeRequires: {}`. `unmet_conclude_requirements` (game.rb:8678) returns [] for a blank hash, and `conclude_mission!` (POST /conclude, game.rb:8634) needs nothing else. `complete_task!` (game.rb:5903) has no branch for `manual` or `custom`, so those tasks complete on any POST. A short run of POSTs concludes the mission and puts a full score on the event board. This plan narrows it for sis01 and the lab; sis02 needs a design change first (see below). |
| F7s | HIGH, same three missions | The score half of F7. Each forged task POST runs GameScoringJob. sis01 and sis02 have no `scoring` key in mission.json, so mode `tasks` applies: raw 70/30 with no conclusion needed (game.rb:82-89). The lab is `partial_then_complete`: 99 without a conclusion. Under a listing policy of `objectives` or `task_completion`, a forger reaches 100 on sis01/sis02 with no conclusion at all. |
| F2 | HIGH for m09, m10 | `validate_unlock` (game.rb:5278) for a locked door with `method: 'npc'` returns `npc_mapping_unlocks_door?(npc, room) \|\| validate_npc_unlock(...)` (:5304-5306). `npc_mapping_unlocks_door?` (:5749) only asks whether the NPC has an eventMapping whose `unlockDoor` names the room. agent_0x99 (a phone NPC in each start room) carries unlockDoor mappings for the m09/m10 story doors, so `POST /unlock {targetType:'door', targetId:'gallery', method:'npc', attempt:'agent_0x99'}` opens the m10 gallery at minute one. |
| F1 | MED for m03 to m06 | An NPC's itemsHeld entry is handed over on `POST /inventory action_type=add` once the NPC is in `encounteredNPCs` (games_controller.rb `validate_item_collectible`, npc branch). Nothing checks that the conversation reached its `#give_item`. For KO-able holders a KO drop is the honest alternative. The real gap is the phone relays in m03 to m06, which honest play only gets after a named NPC is KO'd. |
| F3 | MED, falls to a presence floor after S10 | Biometric (and bluetooth) locks pass once `method` matches `lockType` (game.rb:5335-5340 doors, :5456-5459 objects). The server keeps fingerprint samples (`player_state['biometricSamples']`) but never reads them for the unlock. |
| F4 | MED, not planned | An untrusted `complete_task!` never checks whether the task's aim is still locked. `POST /objectives/unlock` and `.../skip` have no conditions. This is ordering, not proof: the scenario is served to the client, so a forger posts tasks in dependency order. A server-side order guard buys nothing against a forger and risks a soft-lock on reload (section 8). The score effect is handled by S2 and S7. |
| F8 | LOW | `apply_task_set_globals!` (game.rb:7770) skips imported and undeclared globals but not `server_owned_global_name?` ones. A forged completion could write a credit, deduction, doom or lure global. No live mission does this today. |
| F6 | LOW | A declared grant (give_item under timers, triggerOnInteract, completionActions) is accepted at any time. No live mission has a key-like grant; the lab's evidence items unlock nothing. |
| F9 | MED, roles | GamePolicy write actions delegate to `show?`, which admits a managing account manager (game_policy.rb:3-7, :272-277). A manager can POST unlocks, inventory adds and completions into a student's game. |
| D | MED, cross-cutting | Door reachability. `validate_unlock` returns true for any door whose room is not `locked`, whatever the method (game.rb:5357-5365), and neither it nor `GamesController#unlock` (games_controller.rb:1243) checks that the player stands next to the door. `serve_opened_room` then adds the room to unlockedRooms and tracks its NPCs as met. So any room behind only unlocked doors is "unlocked" and "reached" after one POST, and every NPC in it is "met". This weakens every record that rests on an unlocked room. Section 3 refuses such records as evidence; S11 is the optional fix for the doors themselves. |

Checked and not a gap: keys, lockpicks, rfid (`rfid_lock_passes?`), pin/password, combination and flag locks
check server data. Owner-bound items (phones, code devices) already need `npc_offers_item?`. Flag-station items
need a submitted flag. `server_completed_only` tasks refuse untrusted completes and skips (game.rb:5939, :6075).
No mission has a hidden takeable world object that is a key, keycard or badge (swept m01 to m10, sis01, sis02,
lab). m10's `alarm_override` opens no lock and the engine never reads it.

Not server evidence: `collect_items` (`validate_collection` trusts the client's `currentCount`),
`npc_conversation` (met only), `custom` and `manual`.

What these fixes can and cannot do for the three F7 missions (say this in any status report). None of them has
flags, and each has only a lock or two on the way to its debrief.
- **sis01.** The only locked room, it_security_office, opens with `ravi_rfid_card`, which Sarah (met in the start
  room ward_7) gives in her arrival briefing or drops on a KO. After this plan a forger needs a short scripted
  sequence (receive the card, one real rfid unlock, the task POSTs, the conclude) instead of one POST.
- **lab_physical_pentest.** Both evidence records are cheap. `kit_lockpick` is in `startItemsInInventory`
  (lab scenario.json.erb:67) and store_room's neighbour `hall` is unlocked, so `roomUnlocked: store_room` costs one
  POST (`/unlock {targetType:'door', targetId:'store_room', method:'lockpick'}` passes `has_lockpick_in_inventory?`
  with no reach check, gap D). `tailgate_in` costs a few: `kit_cloner` is takeable in the start room, `open_plan`
  is behind unlocked doors (gap D serves it, so Len is "met"), a `clone_card` naming Len needs only the cloner and
  the encounter, and one rfid unlock of secure_area then runs `credit_via_credential!` and completes tailgate_in
  as a trusted credit. So the lab also falls to a short scripted sequence, of about ten POSTs.
- **sis02.** Not fixed by this plan. No server record lies on every honest route to its debrief. The
  `h2_evacuation` timer (startOnGlobal `helen_briefed`, 43 minutes, cancelled by an ESD press) sets
  `facility_evacuated`; a mapping then sets `priya_s_visible`, and Priya's `priya_s_visible` mapping runs
  `unlockAim: post_incident_debrief`. The scenario intends this ending (its aim comment: the debrief unlocks "on the safe state, or after
  the Hall 1 evacuation"), and Priya's ink offers the debrief with no workshop gate. A slow honest student can reach it without leaving the start
  room. A second workshop-free route exists too: Marcus signs off the isolation on the dial or the historian alone
  (npc_marcus_webb.ink, hub, `network_isolation_requested` branch), Tom then sets `castletech_contacted`, which sets
  `network_isolated`; with the ESD pressed that sets `facility_safe_state`, then `priya_s_visible`. Every global on
  these routes is client-written. Requiring `roomUnlocked: engineering_workshop` would refuse an honest
  conclusion with "Not yet" and no hint of what to do, a soft-lock in a deployed student mission. So sis02 gets
  no `concludeRequires.evidence` and, through that, no S2 cap. Its conclusion and score stay forgeable by a run of
  POSTs until a design change gives every route, the evacuation included, a server-checked beat.

The server cannot prove more for these missions without a design change. This is owner decision 3.

## 2. Rules for every slice

1. **Opt-in per scenario.** Each new key changes behaviour only where a scenario writes it. Missions without the
   key behave exactly as today. Two changes are global and each is proved harmless by a sweep: the encounter
   check in S4 and the F8 guard in S6. A game keeps the scenario_data it was created with, so an opt-in reaches
   new games only; in-progress games are untouched. The one exception is a `mission.json` key such as `scoring`:
   it is read from disk on every call and reaches running games; it is not frozen into the game's scenario copy
   (see owner decision 3(c)).
2. **The server hard-enforces secrets, keys and forged items.** Ink-gated story steps and tailgating stay
   best-effort, with an NPC sanity check (met, KO, or reached the room). This plan does not try to prove that a
   conversation happened. It requires server-recorded steps that every honest route passes through.
3. **No growth in synced player_state.** Every check reads records the server already keeps. No slice adds a
   player_state key. S10 writes into the existing `biometricSamples` list through its existing merge (merged by
   owner, capped at 50). Client queues are in-memory Sets keyed by task id, never synced.
4. **Keep the odd-looking data.** Never remove or "tidy" an unlockDoor mapping that never fires (for example
   lab `len_never_fires -> secure_area`) or a give_item/world-object id pair. The server needs them.
5. **eventMappings.** This plan adds no eventMapping. If a builder must add one, it goes last in its NPC's list
   (the server keys mappings by index). Run `tools/check_mapping_index_drift.rb main` before sending a hash in
   any slice that touches a scenario file.
6. **Validator.** `scripts/validate_scenario.rb` gets a rule for each new key (listed per slice). A bad
   reference is an ERROR.
7. **Hacktivity keeps working, and is never edited.** Conclusion still flows through `check_mission_conclusion`
   / `conclude_mission!`. Score still flows through `Game#policy_score`, which Hacktivity calls. Every slice
   that touches conclusion or score runs `conclude_mission_test.rb`, `conclude_race_test.rb`,
   `score_breakdown_test.rb`, the Hacktivity fixture scenarios (`test_objectives`, `test_simple_success`, which
   Hacktivity's tests load from BreakEscape main), and Hacktivity's GameScoringJob and EventProgress tests
   (run only; ask the integrating session before any Hacktivity edit).
8. **Refusals never soft-lock an honest player, including across a reload.** Each slice says what the client
   does with a refusal, why an honest player does not meet it (or meets it only briefly), and what heals it if
   the tab reloads in the middle. A refusal that only an in-memory queue can heal is not allowed.
9. **Tests per slice:** unit tests; a hostile-POST request test; a request from a second player against the
   first player's game expecting 403; per-role checks where a slice touches roles.
10. **Live proof on the real path**, not only helper tests, including one reload in the middle of the flow. Use
    the keyless dev server from a worktree on :3002 (`tools/playtest/new-game.sh`,
    `tools/playtest/session-start.sh`, with `--flags` to seed VM flags for m09/m10). Never run db:create,
    schema:load, migrate or reset: worktrees share the dev database. Never edit an existing game row. One
    browser session at a time; close it before the next. Set `BE_SPRITE` and restore the owner's pick.
11. **Before a hash:** `bin/rubocop` on touched Ruby files; the ink route runners for any mission whose scenario
    or ink changed (`scripts/ink_runtime_check/<mission>_routes`, maxRun 9; sis02 uses `sis02_multicall.mjs`);
    the validator; commit the regenerated dungeon graph for each changed scenario (only that scenario's graph).
    A new static import in an engine JS module goes into each JS test harness copy list.
12. **Branch per slice.** Commit on a branch and send the hash to the integrating session. Never commit on main.
    Stage explicit paths and check `git diff --cached --stat`.
13. **Handover.** At about 150k tokens or 80 tool calls, write a handover note under `tmp/handover/<stream>/`,
    commit, stop. Each slice below is sized to fit one agent.
14. **Route enumeration before any gate.** Before a mission opts in to `concludeRequires.evidence`, list every way
    the missionConclusion aim is unlocked or its concluding task completed, and prove the evidence is on each:
    - the aim's `unlockCondition`, and every eventMapping anywhere in the scenario whose `unlockAim` names it;
    - every `completeTask` mapping, ink `#complete_task` tag and NPC `taskOnKO` that completes one of its tasks;
    - every timer whose `setGlobal` feeds one of those mappings or conditions, and every mapping chain from such a
      global (global A sets global B, whose mapping unlocks the aim), followed to the end;
    - where the concluding NPC stands, and which rooms an honest player must open to reach it.
    The ink route runners exercise ink only. They do not fire timers or scenario `unlockAim` mappings, so they
    cannot stand in for this list. Write the list into the slice notes. The same applies to `completeRequires`
    (S7) for each route that completes the task, and to `npcUnlockRequires` (S4, S5) for each trigger of the door.

## 3. Shared vocabulary: server evidence

Slices S1, S3, S4, S7, S8 and S12 ask whether something honest play leaves behind is on record. One pure module
answers that, so the vocabulary, the validator rule and the tests live in one place.

**Files:** `lib/break_escape/server_evidence.rb`, module `BreakEscape::ServerEvidence`, shared with
`scripts/validate_scenario.rb` the way `lib/break_escape/declared_grants.rb` is shared today.

```ruby
# met?(game, spec)   -> true/false. Reads existing records only; never writes, never saves.
# unmet(game, spec)  -> array of short strings for a `missing` list (e.g. "roomUnlocked:store_room").
# validate(spec, scenario) -> array of { level: :error|:warning, message: } for the validator.
#   `scenario` is the rendered scenario hash (rooms, objectives, npcs, importGlobals).
```

A spec is one of:
- a Hash with exactly one kind key (below);
- an Array of specs: all must be met;
- `{ "anyOf": [spec, ...] }`: at least one must be met.

Kinds. Each value is one id or a list of ids. A list means all of them, except `signedIn`, where a list means
any of them.

| Kind | Met when | Server source | Validator rule |
|---|---|---|---|
| `task` | saved status `completed` and the task is server-checked (below) | `player_state.objectivesState.tasks`, `server_completed_only_task_ids` | ERROR unless server-checked |
| `flag` | the flag ref (`targetFlags` form, e.g. `gate_terminal:bunker_monitor-flag1`) resolves to a value in `submitted_flags` | `resolve_flag_ref`, `flag_submitted?` | ERROR on an unknown ref |
| `roomUnlocked` | id in unlockedRooms | `room_unlocked?` | room rule (below) |
| `roomReached` | `player_reached_room?` (unlocked, NPC route room, awareness world room, or a saved currentRoom, which sync accepts only for a room in those lists) | `player_reached_room?` (game.rb:581) | room rule (below) |
| `objectUnlocked` | `object_unlocked?` | unlockedObjects | ERROR unless the object is `locked: true` with a server-checked lockType (below) |
| `signedIn` | any listed PC id is in `signed_in_pcs` | `signed_in_pcs` (relay and token sign-ins are never written there, game.rb:5073-5078) | ERROR unless each id is a sign-in PC |
| `foothold` | id in `gained_footholds` | `gained_footholds` | ERROR unless a jack or AP |
| `npcKo` | `npc_ko_record_present?(id) && npc_ko_claimable?(id)` | KO record. The record is a client claim (an `update_room` npc_states or hostility-sync POST); `npc_ko_claimable?` asks only "met, person, not koImmune, not a phone" | ERROR unless the NPC is KO-able; WARNING when the NPC's room is reachable through unlocked doors only: "met plus one POST" |
| `npcMet` | id in encounteredNPCs | `npc_encountered?` | always a WARNING: "presence floor only; an NPC behind unlocked doors is met after one POST" |
| `serverGlobal` | `{ "name": n }` (truthy) or `{ "name": n, "equals": v }`, and `server_owned_global_name?(n)` | `player_state.globalVariables` | ERROR unless server-owned, judged statically by the same union `server_owned_global_name?` uses (below) |
| `holding` | an unforged item with that id is in the server inventory | the helper `has_key_in_inventory?` uses for id matching, forged items excluded | WARNING when the item can be taken from an unlocked container or a met NPC's itemsHeld without `giveRequires` |

**Server-checked task** (for the `task` kind): type `submit_flags`; a `server_completed_only` task
(creditOnPass); `unlock_room` / `enter_room` whose `targetRoom` passes the room rule; `unlock_object` whose
target is a sign-in PC, a jack, an AP, or an object that passes the object rule. Never `collect_items`,
`custom`, `manual` or `npc_conversation` (ERROR, and `met?` returns false).

**Server-owned globals, statically.** The runtime check is the union of worn, imported, creditOnPass, deduction,
doom and lure globals plus `Game::SERVER_OWNED_GLOBAL_NAMES`. The validator derives the same union from the
rendered scenario: wearables' worn globals; each gate's `creditOnPass.*.setGlobal`; the case, doom and lure
blocks; `importGlobals`, named with `CarryOver.import_name`; and the constant. Share the derivation with the model
where possible, so the two cannot drift. A spec such as `{ "serverGlobal": { "name": "kp_badge_tailgated" } }` must
validate.

**Room rule.** A room is evidence only when getting into it needs a lock the server checks. ERROR when the
room's rendered `locked` is not true: an unlocked door opens on any POST (gap D). ERROR when its `lockType` is
`biometric`, `bluetooth` or `ble` (client-trusted; S10 lowers this only to a presence floor). ERROR when an
unlockDoor mapping or an NPC's `unlockable` names the room and the room has no `npcUnlockRequires` (S4); for
`roomUnlocked` only, a room whose `gate.openFor` split sends the NPC path to npcRouteRooms is exempt from this
last check, because that path never writes unlockedRooms. **Object rule:** the same for objects:
`locked: true` and a lockType that is not biometric/bluetooth/ble.

**Free keys (WARNING, rooms and objects).** A server-checked lock is still cheap evidence when its key is free.
WARNING, naming the source, when the room's or object's key, card or lockpick (any item the lock accepts, and a
lockpick for any key lock) is in `startItemsInInventory`, takeable in an unlocked room or an unlocked container
there, or in a met NPC's itemsHeld with no `giveRequires`. Message: "evidence costs one POST plus taking the key".
Examples today: the lab's store_room (lockpick in the start kit) and sis02's engineering_workshop (card in an
unlocked desk in the start room). The warning does not block the spec; it puts the cost on record.

An unknown kind, a malformed spec or an id the scenario does not have is **not met** (fail closed) and a
validator ERROR.

Left out: `captured` (SE capture records). Some captures arrive through the client's `addCapture` mappings, and
how far the server bounds them is unchecked. Add the kind later, once a reviewer confirms the bound.

## 4. Slice order and models

| Order | Slice | Gap | Model | Size (one agent) |
|---|---|---|---|---|
| 1 | S1 ServerEvidence + `concludeRequires.evidence` + validator | F7, D (rules) | Opus 5.5 | medium |
| 2 | S2 Conclusion-gated full score | F7s | Opus 5.5 | small |
| 3 | S3 Opt in sis01 and lab conclusion | F7, F7s apply | Sonnet | small |
| 4 | S4 Door evidence: encounter check + room `npcUnlockRequires` | F2 | Opus 5.5 | small |
| 5 | S5 Opt in m09 and m10 doors | F2 apply | Sonnet | small |
| 6 | S6 onComplete.setGlobal guard | F8 | Sonnet | small |
| 7 | S7 Task `completeRequires`, retry queue, reload reconcile; lab opt-in | F7s (lab) | Opus 5.5 | medium |
| 8 | S8 NPC give `giveRequires`, KO-drop rule, give retry after KO sync | F1 | Opus 5.5 | medium |
| 9 | S9 Opt in m03 to m06 relays | F1 apply | Sonnet | small |
| 10 | S10 Biometric `requiresSample` + opt in four locks | F3 | Opus 5.5 | medium |
| opt | S11 Door reachability (`serverChecks.doorReach`) | D | Opus 5.5 | medium |
| opt | S12 `grantRequires` on declared grants | F6 | Sonnet | small |
| opt | S13 GamePolicy `write?` (**OWNER DECISION 1**) | F9 | Opus 5.5 | medium |

S1, S2 and S3 land as one train: S3 is the first real opt-in, and S2 makes the score match the conclusion
gate. S4 and S5 land together. S7 needs S1. S9 needs S8. Nothing else depends on order.

## 5. Slices

### S1. ServerEvidence and `concludeRequires.evidence`. Opus 5.5.

**Files and functions**
- New `lib/break_escape/server_evidence.rb` (section 3): `met?`, `unmet`, `validate`.
- `app/models/break_escape/game.rb` `Game#unmet_conclude_requirements(aim)`: after the existing
  `tasksCompleted` and `globals` loops, add
  ```ruby
  if requires.key?('evidence')
    missing.concat(BreakEscape::ServerEvidence.unmet(self, requires['evidence']).map { |m| "evidence:#{m}" })
  end
  ```
  Keep the `return [] if requires.blank?` early exit, so `{}` behaves as today. This one function feeds both
  `check_mission_conclusion` (aim path, game.rb:7617) and `conclude_mission!` (POST /conclude), so both gates get
  the check. `conclude_story_globals_met?` and the already-concluded branch stay as they are.
- New public `Game#conclusion_evidence_spec`: the `concludeRequires.evidence` of the scenario's missionConclusion
  aim, or nil. S2 uses it.
- `scripts/validate_scenario.rb`: `concludeRequires.evidence` must pass `ServerEvidence.validate`.
  `concludeRequires.tasksCompleted` naming a task that is not server-checked is a WARNING ("client-completable;
  use evidence"). No runtime change to `tasksCompleted`, so m01 to m10 keep working.
- Client: find the conclude-response handling (objectives-manager.js `handleMissionConcluded`, the `warning`
  branch after `completeTask`, and the `/conclude` caller) and confirm that a refused conclusion shows the
  existing "Not yet" alert (`Complete required objectives first to conclude the mission.`), shows no raw ids,
  rolls no credits and leaves no overlay. Change it only if one of those fails.

**Opt-in key:** `concludeRequires.evidence` on a missionConclusion aim.

**Honest route and reload:** evidence reads durable records (rooms, flags, sign-ins, server-credited tasks),
never a client task status, so a lost task POST or a reload cannot strand the ending. The idempotent re-post in
`complete_task!` (game.rb:5910-5929) already re-runs `recheck_pending_mission_conclusions!`, and the ending-check
rebuilder re-runs the concluding task after a reload, so a conclusion refused while evidence was still in flight
concludes on the next post.

**State:** none added.

**Tests**
- `test/models/break_escape/server_evidence_test.rb`: met and unmet for each kind; `anyOf`; nested all-of;
  unknown kind false; unknown id false; a `custom`, `manual`, `collect_items` or `npc_conversation` task refused as
  `task` evidence even when completed; `serverGlobal` with a plain global false even when true; imported global
  with `equals`. Validator cases: `roomUnlocked` on an unlocked room ERROR; on a biometric room ERROR; on a room
  named by an unlockDoor mapping without `npcUnlockRequires` ERROR; `task` evidence of an `unlock_room` task whose
  room is unlocked ERROR; `npcMet` WARNING; `npcKo` of an NPC behind unlocked doors WARNING; a key room whose
  lockpick is in `startItemsInInventory` WARNING; `serverGlobal` naming a creditOnPass global, an import (by its
  import name) and the constant passes, a plain global ERROR.
- Model: `unmet_conclude_requirements` with evidence met, unmet, mixed with `tasksCompleted`; `{}` still [].
- Request, new `test/controllers/break_escape/conclude_evidence_test.rb` on a fixture scenario under
  test/fixtures (a locked key room as evidence, two manual tasks):
  - hostile: a fresh game POSTs every task complete, then POST /conclude: `concluded: false`, `missing` lists the
    evidence, `mission_concluded_at` nil, `status` `in_progress`, `completed_at` nil. Count `on_game_complete`
    calls during the `/conclude` request only: zero. (Task POSTs do call the hooks; that is expected.)
  - hostile: POST /unlock method `unlocked` for an unlocked room, then conclude with a spec naming it: the
    validator refuses such a spec, and the test asserts the fixture loader raises or the validator reports it.
  - honest: take the key through POST /inventory, unlock the room with it, conclude: concludes, score set.
  - another player's POST /conclude on that game: 403.
- Re-run the rule 7 suites.

**Live proof:** lands with S3.

### S2. Conclusion-gated full score. Opus 5.5.

**Decision.** For a game whose scenario declares `concludeRequires.evidence`, the score the engine reports is
capped at 99 until the conclusion is server-accepted (`mission_concluded_at` set). This is the same pre-conclusion
cap that `partial_then_complete` and the `completion` / `completion_objectives` listing policies already apply
(game.rb:82-89; score_breakdown.rb:221-232), now applied in every mode and policy for those missions. It needs no
Hacktivity change: Hacktivity's GameScoringJob calls `game.policy_score` and writes what it returns.

What it buys: a full score and a "complete" mark only follow a server-accepted conclusion. What it does not buy:
a forger can still post the story tasks and sit at 99. Stopping that needs owner decision 3.

Honest impact: none in practice. An honest unconcluded game only reaches a raw 100 in the moment between the last
task and its conclusion (the conclude race), and the conclusion then lifts the cap.

**Files and functions**
- `app/models/break_escape/score_breakdown.rb` `build_score_breakdown`: it already receives `objectives` (the
  scenario aims) on both the single and the bulk path. Add `conclusion_gated:` true when a missionConclusion aim
  has a non-empty `concludeRequires.evidence` and the game is not concluded. In `policy_score_for`, the
  `objectives` branch returns `[raw, 99.0].min` when `conclusion_gated`. Leave `raw_task_score` itself uncapped
  (Hacktivity's scoring_switch preview reads it as raw).
- `app/models/break_escape/game.rb` `calculate_task_score`: the default (`tasks`) branch returns
  `[raw_task_score, 99.0].min` when the game is conclusion-gated. `partial_then_complete` and `completion` are
  unchanged (already capped or zero). `flags` and `awareness` policies are unchanged.
- Name the 99 once (`PRE_CONCLUSION_CAP = 99.0` in ScoreBreakdown) and use it in all four places.
- The "is this game conclusion-gated" check reads scenario_data. `calculate_task_score` runs inside
  `complete_task!`, which `credit_via_pass_on_sync!` reaches from sync_state's narrow row (no scenario_data column
  loaded). Make the check call `ensure_scenario_data_loaded!` first (it loads without dirtying the column), and
  never read the attribute bare.

**Opt-in key:** the same `concludeRequires.evidence`; nothing else.

**Honest route and reload:** the cap reads `mission_concluded_at` and the scenario; nothing to lose on reload.
GameScoringJob runs again on the conclusion's after_commit, so the 100 lands with the conclusion.

**State:** none.

**Tests**
- `score_breakdown_test.rb`: a conclusion-gated fixture at raw 100, unconcluded: `policy_score` is 99 for
  `objectives`, `task_completion` (mission modes `tasks` and `partial_then_complete`), `completion` and
  `completion_objectives`; `awareness` 0; concluded: 100 for each. A fixture without evidence: unchanged.
  Bulk path (`score_breakdowns`) gives the same `conclusion_gated` as the single path.
- Request (extend `conclude_evidence_test.rb`): the forge sequence (every task POST, then /conclude) leaves
  `game.policy_score('objectives')` and `calculate_task_score` at 99 or below, and the hostile `/conclude` fires
  no completion hook. Another player: 403.
- Narrow row: a viaPass credit through sync_state on a conclusion-gated fixture still completes the task, scores
  (capped at 99), and raises no missing-attribute error.
- Run Hacktivity's GameScoringJob and EventProgress tests against the branch (read-only to Hacktivity).

**Live proof:** with S3 (below), read `game.policy_score('objectives')` in the Rails runner after the forge run
and after the honest run.

### S3. Opt in sis01 and lab_physical_pentest. Sonnet.

Set `concludeRequires.evidence` on each missionConclusion aim. Every listed record is on every honest route.

**Step 1, required: route enumeration (section 2, rule 14).** Before writing the key, list every route for the
mission and check it against the evidence. Expected results, which the builder confirms in the rendered scenario
and records in the slice notes; if any route misses the evidence, stop and report:
- sis01 `ncsc_debrief`: unlocked by `unlockCondition` (restore_operations) and by the `unlockAim` mappings on the
  isolation relays and on `debrief_started` (scenario.json.erb around :904-920 and :1125-1130). The concluding task
  `attend_debrief` is completed by npc_sharma.ink (:77, :502) or by `dr_sharma`'s `taskOnKO`. `dr_sharma` stands in
  major_incident_room, whose only door is from it_security_office; the ICO-deadline forced debrief happens in that
  same room. So every route passes the it_security_office rfid lock. Check that nothing moves dr_sharma.
- lab `debrief`: unlocked only by `aimsCompleted: [keylogger, usb, tailgate, mechanical_locks]`; no mapping names
  it in `unlockAim`. `closing_debrief` is completed only by ruth_debrief.ink (:459); no NPC has a `taskOnKO` for it.
  `ruth_debrief` stands in secure_area (rfid, entered only through tailgate_in's two credited routes), and
  ruth_debrief.ink withholds the wrap-up until `kp_store_picked` and (`kp_badge_tailgated` or
  `kp_records_cloned`).

| Mission | Aim | `concludeRequires` | Why each honest route passes |
|---|---|---|---|
| sis01_healthcare | ncsc_debrief | `{ "evidence": [ { "roomUnlocked": "it_security_office" } ] }` | it_security_office is sis01's only locked room (rfid, `ravi_rfid_card`), and the debrief room major_incident_room lies beyond it. No NPC unlock names it. major_incident_room is not used: it has no lock, so it is "unlocked" by one POST (gap D). The free-key WARNING fires (Sarah gives the card freely); expected. |
| lab_physical_pentest | debrief | `{ "evidence": [ { "task": "tailgate_in" }, { "roomUnlocked": "store_room" } ] }` plus the `signedIn` entry below only if the builder check passes | tailgate_in is server-completed-only, credited by the secure_area gate's creditOnPass on both routes, tailgate (`viaPass`) and cloned badge (`viaCredential`) (lab scenario.json.erb:1995-1997). The debrief needs `mechanical_locks`, whose only task is the store-room pick, and store_room is a key lock with no key issued (lockpick). The free-key WARNING fires (lockpick in the start kit); expected. |

**sis02 is not opted in.** Its debrief is reached by the evacuation timer and by the safe-state route with no
server-written record on either (section 1). If a later design change adds a server-checked beat, the spec must
be an `anyOf` that covers every route, and the live proof must include a run in which the 43-minute
`h2_evacuation` timer fires (seed `helen_briefed` and shorten the timer in a test scenario copy, never in a game
row).

**Lab `signedIn` (builder check first).** `kp_signed_in` is set by the hot_desk_pc `pc_signed_in` mapping
(`data.via === "password"`) and by the `onRead` of the first file in three accountProfiles whose `for` is people,
not PCs: kieran, hampshire, lord (scenario.json.erb:189-249). A profile is served wherever that person's session
is open. The sign-in PCs that admit them: `hot_desk_pc` (`access.people: [hampshire, kieran, lord, pierce]`) and
`store_controller` (`access.people: [hampshire]`, headless, on office_lan). `staff_pc_2` admits pierce only, whose
profile does not set `kp_signed_in`. So the candidate is `{ "signedIn": ["hot_desk_pc", "store_controller"] }`.
Relay and token sign-ins open a session but never write signedInPcs. The lab scenario names no relay or token
credential today, but the builder must prove it: run lab_pp_routes, grep the lab ink and mappings and the
container/desktop code for any relay (`relay=1`) or token route that reaches those profiles. If none exists, add
the `signedIn` entry. If one exists, leave `signedIn` out of concludeRequires (a refusal there is terminal) and
record it in the slice notes.

**Honest route and reload:** each record is written mid-mission, long before the debrief, by a server-checked
unlock or credit. A reload at any point loses nothing.

**State:** none.

**Tests:** per mission, a request test on the rendered scenario that forges the ending with no evidence (every
task POST plus POST /conclude) and expects `concluded: false`, policy score at most 99, and 403 for another
player. For each mission, also a test that the short forge sequence concludes (sis01: card, real rfid unlock,
tasks, conclude; lab: lockpick unlock of store_room, cloner, Len encounter, clone, rfid unlock of secure_area,
tasks, conclude). It documents the residue in section 1, so nobody later reads it as a regression. For sis01, one
test per route in the step 1 list that reaches the conclusion with the evidence on record (the normal debrief, the
ICO-deadline forced debrief, a KO of dr_sharma). Run `sis01_routes`, `lab_pp_routes`, the validator, the graphs.

**Live proof:** a Haiku scripted playtest of each of the two to the credits, with one reload mid-mission (after
the evidence room opens): credits, `status: completed`, score 100 under the default policy. For sis01, a second
run on the ICO-deadline route (seed the deadline global in a fresh game through the test bridge, never by editing
the game row). A Sonnet agent re-checks any "stuck" claim. In a further fresh game, curl the zero-evidence forge
with the session cookie: refused, score at most 99, and the game still plays.

### S4. Door evidence on the NPC path. Opus 5.5.

**Files and functions** (game.rb)
1. `npc_mapping_unlocks_door?(npc_id, room_id)`: add the encounter check `validate_npc_unlock` already has,
   `player_state['encounteredNPCs']&.include?(npc_id) || headless_email_npc?(npc_id)`. Keep the mapping lookup and
   every mapping. Rewrite the method comment: the mapping is the permission, the encounter is the sanity check,
   `npcUnlockRequires` is the hard check.
2. New room key `npcUnlockRequires` (a ServerEvidence spec). In `validate_unlock`'s locked-door `npc` branch:
   ```ruby
   if method == 'npc'
     npc_id = attempt
     return false unless npc_mapping_unlocks_door?(npc_id, target_id) || validate_npc_unlock(npc_id, target_id)
     spec = room['npcUnlockRequires']
     return spec.nil? || BreakEscape::ServerEvidence.met?(self, spec)
   end
   ```
   The key sits on the room, not on each mapping: a door is named by three or four mappings (the trigger, the
   `door_unlock_attempt` retry, the `game_loaded` backstop), and a per-mapping key leaves a hole wherever one is
   missed. It also covers `unlockable` NPCs and moves no mapping index.
3. The `gate.openFor` split (npcRouteRooms) runs after validation and is unchanged.

The encounter check alone does not close F2 in m09/m10: agent_0x99 is a phone NPC in each start room, met at
once. The room key closes it.

**Opt-in key:** `npcUnlockRequires` on a room. The encounter check is global; the sweep below proves it harmless.

**Validator:** `npcUnlockRequires` passes `ServerEvidence.validate`; WARNING when the room is not locked or no
unlockDoor mapping or `unlockable` names it (the key would never be read).

**Honest route and reload:** a refused NPC unlock answers 422 and the door stays shut. The builder reads the
client's NPC unlock path (`NPCGameBridge.unlockDoor` and the code that runs a mapping's `unlockDoor`) and confirms
a 422 shows no error alert and leaves the door retryable. In m09/m10 each opted-in door has a
`door_unlock_attempt` mapping with `cooldown: 0` and a `game_loaded` backstop, so the next try at the door, or a
reload, re-fires the unlock once the evidence is on record. The evidence (flag tasks) is written inside the flag
POST, before the client's mapping fires (`process_flag_task_completions!`, game.rb:7533-7590).

**State:** none.

**Tests**
- Fixture: `test/js/fixtures/ops_unchanged/validator_and_graph.json` pins validator output and graphs for
  lab_physical_pentest, m01 and m02. If this slice's opt-ins change those lines or graphs, re-record it with a dated
  `rerecords` reason.
- Model: mapping NPC not met: false; met: true; headless email record: true; room spec unmet: false even for a
  mapping NPC; spec met: true; `unlockable` path honours the spec.
- Request, `test/controllers/break_escape/npc_door_evidence_test.rb` (fixture): hostile POST /unlock method npc
  before the evidence: 422 "Invalid attempt", room not in unlockedRooms; after: 200; another player: 403.
- Validator, one fixture per rule plus a clean fixture (as `test/js/validator-access-reactive.test.mjs` does):
  `npcUnlockRequires` on a room that is not locked WARNING; on a locked room that no unlockDoor mapping or
  `unlockable` names WARNING; an invalid spec ERROR; a locked room named by a mapping with a valid spec: clean.
- Regression: lab Len's gated tailgate still records the route room (`record_npc_route_room!`);
  `flag_reward_unlock_door_test.rb` and the existing NPC unlock tests pass.
- Sweep (record the list in the slice notes): every scenario with an unlockDoor mapping (lab, m09, m10,
  test_access_habits, test_exercise_station, test_gate_tailgate, test_social_deduction_d, test_unlock_silence),
  every headless holder, and every unlockDoor/`unlockable` NPC that is not in any room's `npcs` list and is not a
  headless email record (for example a contact listed only in a phone's `npcIds`; it would never be met, so its
  door would stop opening, and it needs a route to being met or no `npcUnlockRequires`): confirm on the real path that the NPC is met before its mapping fires.

**Live proof:** lab tailgate end to end (Len opens secure_area), with a reload just before the tailgate. m10's
first door after S5.

### S5. Opt in m09 and m10 doors. Sonnet.

Add `npcUnlockRequires` to these rooms. Every evidence room is itself locked and gated in this table, so the
section 3 room rule holds.

| Mission | Room | Today's client trigger | `npcUnlockRequires` |
|---|---|---|---|
| m09 | restricted_stacks | flag1_submitted | `{ "task": "submit_catalogue_flag" }` |
| m09 | restricted_cage | maintenance_code_used (HaX's ink, only when `m03_victoria_fate == "recruited"` and stacks_entered) | `[ { "roomReached": "restricted_stacks" }, { "serverGlobal": { "name": "m03_victoria_fate", "equals": "recruited" } } ]` |
| m09 | sorensen_office | deck_choice_made (HaX's recruiter call, which starts after cage_opened) | `{ "roomReached": "restricted_cage" }`; the builder confirms with m09_routes that every route to the deck choice passes the cage, else `restricted_stacks`. The door's own password route is unaffected. |
| m10 | blast_tunnel | door_scene_done && flag1_submitted && pair_back | `{ "task": "submit_flag_1" }` |
| m10 | security_office | entering blast_tunnel, or the ladder in blast_tunnel | `{ "roomReached": "blast_tunnel" }` |
| m10 | workshop_floor | ghost_call_done (the Duty Handset in security_office) | `{ "roomReached": "security_office" }` |
| m10 | gallery | flag2 && flag3 && gallery_shutter_cut | `[ { "task": "submit_flag_2" }, { "task": "submit_flag_3" } ]` |

`m03_victoria_fate` is an import (`importGlobals` from m03_ghost_in_the_machine), so it is server-owned. The story
parts of each trigger stay best-effort. Leave m10's `unlockable` power_room and core alone (met only, LOW). Each
m10 flag has one station, so no other-station submission strands a task.

**Tests:** per door, a request test on the rendered scenario with flags seeded: hostile POST /unlock (method npc,
attempt agent_0x99) before the evidence: 422; after: 200; another player: 403. Run m09_routes, m10_routes, the
validator, the graphs and the mapping drift check.

**Live proof:** a Haiku scripted playtest of m09 and m10 from the start through each door with seeded flags
(`session-start.sh --flags`), with a reload between two doors. Each door opens on the honest trigger. curl the
gallery unlock at minute one: 422.

### S6. onComplete.setGlobal guard. Sonnet.

**Files and functions** (game.rb)
- `process_task_completion(task, trusted:)`: make `trusted:` a required keyword (no default), so every caller
  states it. Callers: `complete_task!` (game.rb:6018) passes its own `trusted`; `process_flag_task_completions!`
  (game.rb:7579, a server path) passes `trusted: true`; creditOnPass reaches `complete_task!(..., trusted: true)`.
- `apply_task_set_globals!(task, trusted:)`: when `!trusted`, skip (with a log warning) any name where
  `server_owned_global_name?` is true. A trusted completion keeps writing its globals.

**Opt-in:** none; global. Sweep: grep every scenario's `onComplete.setGlobal` for a server-owned name (credit,
deduction, doom, lure, `se_captures`, imports). Expected: none on an untrusted task. Record the sweep.

**Honest route and reload:** no live mission writes a server-owned global from an untrusted completion, so honest
play is unchanged.

**State:** none.

**Tests:** fixture task whose onComplete sets a server-owned global: untrusted completion leaves it unset; trusted
(creditOnPass) completion sets it; a `submit_flags` task's setGlobal of a server-owned name still applies through
the flag path; a plain global still applies untrusted. Hostile POST complete of that task: global unset. Another
player: 403. **Live proof:** the lab tailgate credit still sets `kp_badge_tailgated` (it is written by
creditOnPass, not onComplete, so this is a regression check).

### S7. Task `completeRequires`, retry queue and reload reconcile; lab opt-in. Opus 5.5.

**Purpose.** Gate the score-bearing story tasks that a server record can prove, so forged POSTs do not score them.

**Files and functions**
- game.rb `complete_task!`: after the type check, when `!trusted` and the task has `completeRequires` and
  `ServerEvidence.met?` is false, return `{ success: false, error: 'Not yet', reason: 'evidence', retryable: true }`.
  Trusted completions bypass. `skip_task!` ignores the key: an untrusted skip of a gated task still earns its
  aim's share once the aim completes, and unlocks dependent aims on the client. That stays inside S2's cap and
  does not touch the conclusion, whose evidence is checked separately. Record it in the slice notes; do not gate
  skips (scenarios use `skipTask` mappings on honest routes).
- objectives-manager.js:
  1. Generalise the enter_room queue (`enterRoomQueue`, `drainEnterRoomQueue`, the inline re-post in
     `completeTask`) to any task whose refusal says `retryable: true`. Keep one Set keyed by task id. Keep the
     enter_room pre-flush enter_room-only. Rename to `retryQueue` and update the comments that say only enter_room
     returns `retryable`. Drain triggers: after any successful `completeTask` answer, after any successful `/unlock`
     answer (the store pick's evidence lands there), on the browser `online` event, and the existing enter_room
     re-sync. Keep the re-entry guard, so a drain never starts a drain.
  2. Reload reconcile, in `reconcileWithGameState`: for each active task that carries `completeRequires`, find the
     eventMappings whose `completeTask` names it and whose `eventPattern` is `global_variable_changed:<name>` with
     `value === true`; when that global is true now, call `completeTask`. This heals a refusal lost with the
     in-memory queue: the lab's `use_creds` and `store_picked` mappings are `onceOnly` and never fire again after
     a reload. The reconcile must read globals after they are restored from the bootstrap: today
     `reconcileWithGameState` runs inside init (objectives-manager.js around :119). The builder confirms the
     order on the real load path; if globals can arrive later, re-run the gated-task part of the reconcile once
     they are restored.
- Order against the existing task keys `requireServerGlobal` and `refuseWhenServerGlobal`: `complete_task!` runs
  `task_global_key_refusal` first (refusal "Not available yet", not retryable), then the type check, then
  `completeRequires` (refusal "Not yet", retryable). `requireServerGlobal` and `refuseWhenServerGlobal` are left
  as they are. They appear in scenarios only in eh_lodge (plus game.rb). One lodge task, `lodge_close_gate`, is
  completed by a client `complete_task` action, but no task carries `completeRequires` today, so no live
  combination exists; do not add `completeRequires` to `lodge_close_gate`. The builder re-runs the grep to
  confirm nothing changed.
- Validator: WARNING when one task carries `completeRequires` together with `requireServerGlobal` or
  `refuseWhenServerGlobal` (two refusal paths with different retry behaviour). `completeRequires` passes `ServerEvidence.validate`; WARNING on a server-checked task type; ERROR when a
  task with `completeRequires` has no `global_variable_changed` completeTask mapping (nothing would heal it after
  a reload).

**Soft-lock rule:** use `completeRequires` only where the evidence is written before the client trigger fires on
every honest route, and where a trigger global exists for the reconcile. The builder proves the order per task in
a live run. If it cannot be proved, do not gate that task.

**Opt-in (lab_physical_pentest):** `store_picked` gets `{ "roomUnlocked": "store_room" }`. Say plainly in the slice
notes and any status report what this buys: it stops a zero-effort score forge of that task only. With the
lockpick in the start kit, a forger adds one `/unlock` POST. Its main value is proving S7's queue and reconcile on
a live mission, for later missions with stronger evidence. Both of its triggers
follow the unlock: the `door_unlocked` mapping fires after the server unlock, and `kp_store_picked` is set by
reading `store_shelf` inside store_room. `use_creds` gets `{ "signedIn": ["hot_desk_pc", "store_controller"] }`
only if the S3 relay/token check passed; otherwise it stays ungated, because a permanent refusal there would stop
the keylogger aim and with it the debrief.

**State:** none (client Set in memory).

**Tests**
- Fixture: `test/js/fixtures/ops_unchanged/validator_and_graph.json` pins validator output and graphs for
  lab_physical_pentest, m01 and m02. If this slice's opt-ins change those lines or graphs, re-record it with a dated
  `rerecords` reason.
- Model and request: hostile POST of `store_picked` before the unlock: refused, `retryable`, score unchanged;
  after a real lockpick unlock: completes; another player: 403.
- Validator, one fixture per rule plus a clean fixture (as `test/js/validator-access-reactive.test.mjs` does):
  `completeRequires` together with `requireServerGlobal` or `refuseWhenServerGlobal` WARNING; `completeRequires`
  on a server-checked task type WARNING; `completeRequires` with no `global_variable_changed` completeTask mapping
  ERROR; a task with a valid `completeRequires` and its mapping: clean.
- JS (`test/js`): a retryable refusal is queued with no alert; it drains after a successful `completeTask`, after a
  successful `/unlock`, and on `online` (one test each); a non-retryable refusal still alerts; no duplicate
  entries; no drain re-enters itself; the reconcile re-posts an active gated task whose trigger global is true and
  leaves one whose global is false; and the reconcile sees globals restored from the bootstrap (a test that runs
  init with the global set only in the restored state).

**Live proof:** lab playtest; on each sign-in route and the store pick, the network panel shows the task completing
on its first POST. Then the reload case: block the first `store_picked` POST in the page (route intercept on that
one request), reload, and see the reconcile complete it.

### S8. NPC give `giveRequires`. Opus 5.5.

**Files and functions**
- games_controller.rb `validate_item_collectible`, npc branch: after the encounter and `npc_offers_item?` checks,
  when the resolved held entry has `giveRequires` and it is unmet, refuse with the same answer as an item that is
  not there (no oracle). This branch serves both `find_accessible_item` paths, the named giver (Priority 0.5) and
  any NPC (Priority 3); test each.
- game.rb `npc_ko_drop_pending_ids` / `npc_room_drop_allowed?`: a gated entry is not dropped while its
  `giveRequires` is unmet, unless the entry says `"koDrop": true`. Entries without `giveRequires` drop as today.
- `record_npc_gift!` runs only after a successful add, as now.
- Client, the KO race: `damageNPC` (npc-hostile.js:388-478) starts the KO POST and emits `npc_ko` /
  `npc_ko:<id>` at once without awaiting it, and m05's relay knots put `#give_item` on their first line
  (m05_phone_agent_0x99.ink around :692 and :721-722). So an honest give can reach the server before the KO
  record. Fix: npc-hostile.js keeps the pending KO promise per NPC (`koSynced`) in a small exported map, cleared
  when it settles. `NPCGameBridge.giveItem` (npc-game-bridge.js:230): when the add is refused, await every pending
  KO promise and one `stateSync` flush, then re-post the add once. A forge fails twice and learns nothing.
  Reload: the KO record is durable once it lands, and the relay knots set their own globals, so the builder
  checks each relay knot for a `game_loaded` or re-entry path that re-offers the give if the item is not held; if
  none exists, add the give to the existing re-entry knot rather than a new mapping, or report it.

**Opt-in key:** `giveRequires` (and `koDrop`) on an itemsHeld entry.

**Validator:** `giveRequires` passes `ServerEvidence.validate`; `koDrop` is boolean; ERROR when a gated item's id is
also a takeable world object (the world copy would bypass the gate; never remove the pair, raise it).

**State:** none.

**Tests:** forged add before the evidence: refused, same body as an unknown item; with no `source_npc_id`: refused;
after the evidence: added, gift recorded; repeat add idempotent; entry without the key unchanged (m01 regression);
a forged KO of a KO-able holder of a gated entry drops nothing; `koDrop: true` drops; request test that posts the
give before the KO record and again after it (second passes); JS test for the await-and-retry path; another
player: 403.

**Live proof:** with S9.

**Known engine gap (S8 client follow-ups R2, m5; 4 Dec 2026).** A gated `#give_item` shows its line only after the
server answers when it sits in a choice reply or an event knot (the phone's `giveItem` path waits for the answer and
holds the line back on a refusal). A gated tag in a knot's leading output can instead run as a preloaded opening
(`_presentOutput(tagsApplied: false)`, the preload `deferredTags`) or a hub's leading output, where the engine types the
line before the server answers, so a refusal leaves "Here it is" on screen with no item. No shipped knot does this. The
fix would make those two paths run per-line gated tags and re-order typing; not built. Guard instead: the validator
(`npc_gated_give_knot_issues` in scripts/validate_scenario.rb, next to the S8 `giveRequires` block) warns on a gated
`#give_item` in the leading output of (a) the start knot or a knot it diverts into, unless an eventMapping targets that
knot, (b) any knot that owns choices of its own (a reopen after a global changes re-runs it, with the line typed before
the server answers), or (c) a top-level eventMapping `targetKnot` knot when neither the start knot nor the knots it
diverts into show text first (the preload can land on the event knot). Shipped m03 to m06 relay knots own no choices and
sit behind a visible opening, so they stay quiet. Parser limits: only the first divert on a line is followed, stitches
count as their parent knot, and `sendTimedMessage.targetKnot` knots are not treated as event knots. The check also runs
for person NPCs, but the line-hold it reasons about is phone-only; person-chat behaviour on a refused gated give is
unchecked. Build the engine fix only if a mission needs it.

### S9. Opt in m03 to m06 relays. Sonnet.

Holder ids differ by mission; put the key on the right NPC's itemsHeld.

| Mission | Holder | Item(s) | Honest trigger | `giveRequires` |
|---|---|---|---|---|
| m03 | agent_0x99 | relayed_executive_keycard | npc_ko:victoria_sterling | `{ "npcKo": "victoria_sterling" }` |
| m04 | agent_0x99 (not the person `agent_0x99_debrief`) | relayed_workshop_keycard | npc_ko:operative_relay | `{ "npcKo": "operative_relay" }` |
| m05 | agent_0x99_handler | relayed_server_badge, relayed_server_password_note, relayed_door_log, relayed_torres_office_card | Owen's KO on every give path (on_owen_ko_relay, hax_partial_naming, on_owen_ko_office_card) | `{ "npcKo": "owen_gallagher" }` |
| m05 | agent_0x99_handler | relayed_contractor_pass | npc_ko:patricia_morgan | `{ "npcKo": "patricia_morgan" }` |
| m06 | agent_0x99_handler | relayed_cto_badge, relayed_executive_badge, relayed_password_dictionary | `irina_ko or irina_taken` (taken = detained through the trader ink) | `{ "npcMet": "irina_volkova" }`, a presence floor (detaining leaves no server record); see section 6 |

What this buys: the KO record is a client claim that `npc_ko_claimable?` bounds by "met, person, not koImmune,
not a phone". So F1 for these relays drops from "met the phone NPC" to "reached the KO NPC's room, plus one KO
POST". It is narrowed, not closed. All four KO NPCs and irina_volkova are `person` and not koImmune. The builder re-checks each give path in the
m05 ink (including the `relayed_torres_office_card` give near m05_phone_agent_0x99.ink:622) and stops if any path
does not follow the named KO. Tests: per item, a hostile add before the KO: refused; after a KO claim: added.
Run m03 to m06 routes, the validator and the graphs. **Live proof:** a Haiku scripted run of m04 (KO Relay, HaX
relays the card, the door opens) and m05 (Owen KO, badge relay), each with a reload just after the KO.

### S10. Biometric `requiresSample`. Opus 5.5.

**What it is.** A presence floor. `merge_biometric_samples!` (game.rb:1054-1093) accepts any `owner` that some
node names as `fingerprintOwner` and clamps a client-sent `quality` to 0..1, so the sample and its quality are
client claims. The check that carries weight is "the print's source room was reached". F3 drops to that floor;
it is not closed.

**Files and functions:** lock key `"requiresSample": true` on a biometric room or object. Client: `notifyServerUnlock`
in `public/break_escape/js/systems/unlock-system.js` (the biometric case of the unlock switch calls it) and the
reader callback in `public/break_escape/js/minigames/biometrics/fingerprint-reader-minigame.js` pass the accepted
sample up so it rides the POST. Today the reader calls `this.onAccepted()` with no argument, and
`notifyServerUnlock(lockable, type, method)` has no way to carry one: it calls `unlockWithRouteRoomRetry(type,
targetId, null, method)` with no `extra`. The reader keeps the accepted sample and calls `onAccepted(sample)`; the
biometric case in the unlock switch passes it as a fourth parameter to `notifyServerUnlock`, which forwards
`{ biometricSamples: [sample] }` (trimmed to the fields the server's sanitiser reads) as the `extra` argument of
`unlockWithRouteRoomRetry`, then `ApiClient.unlock`. `extra` is spread into the POST body, so a second-step lock
(`lockStep.run(answer, body)`) re-posts it too. On the server, the `unlock` action itself reads
`params[:biometricSamples]` and calls `merge_biometric_samples!` (the only existing reader,
`merge_grow_only_sections`, is the sync path and never sees this POST). In both biometric
branches of `validate_unlock`, when set, pass only if:
- `player_state['biometricSamples']` holds a sample whose `owner` is in `Array(lock['requires'])` with
  `quality + 1e-9 >= threshold` (the client accepts on `quality + 1e-9 >= needed`, so a sample at exactly the
  threshold, such as m09's 0.5, must not fail on float noise), where the threshold mirrors `resolveBiometricThreshold` in
  `public/break_escape/js/systems/biometric-lock.js` (the lock's `biometricMatchThreshold`, 0..1 or a percent,
  else 0.4; a Ruby constant plus a test that keeps the two equal); and
- a scenario node with that `fingerprintOwner` sits, by its authored room (never the client's `sourceRoomId`), in
  a room `player_reached_room?` is true for. Where the node is carried or NPC-held, the builder confirms the
  honest sample still passes, or uses the NPC's room.
The unlock request carries the one matching sample (`biometricSamples: [sample]`); the controller merges it with
`merge_biometric_samples!` before `validate_unlock`, inside `with_game_lock`, passing
`scenario: @game.stored_scenario_data` (same sanitiser and cap; no growth), because sync_state can lag the
unlock POST. The merge stands even when the unlock is then refused. Test: one request where the sample in the
same POST satisfies the check with no earlier sync. Bluetooth stays as it is (no live mission uses it).

**Opt-in:** m05 data_center (a two-owner lock: `requires` David Torres and Dr Ruth Halloran, but only torres_mug, in
torres_office, a locked room, can be lifted, so it opens on Torres' print alone and the Halloran owner draws a
validator WARNING; the builder adds an "Expected validator warning" `_comment` on the data_center room, the
convention at m09's restricted_stacks, scenario.json.erb:1825). No test pins m05's warning list (the ops-unchanged
validator fixture, `test/js/fixtures/ops_unchanged/validator_and_graph.json`, covers only the lab, m01, m02 and
non-campaign scenarios), so nothing else needs updating; the builder re-greps `test/` before sending a hash), m09 plan_cabinet (sorensen_stamp, in
restricted_stacks, a locked rfid room gated by S5; the cabinet itself is in restricted_cage), m06 satoshi_signing_case (executive_wing_plaque; builder records whether its room is
locked), m04 plant_room (hall1_round_panel, in battery_hall_1, an unlocked room: floor only, accepted).

**Validator:** `requiresSample` is boolean; ERROR when set on a lock whose lockType is not biometric, or when no
`requires` owner has a node with a matching `fingerprintOwner` (nothing could ever pass). WARNING naming each
`requires` owner that has no such node (that owner can never pass `requiresSample`).

**Honest route and reload:** the sample is re-sent with each unlock attempt and samples persist through sync, so a
reload loses nothing; a refused unlock shows the reader's existing "no match" state and the player can dust again.

**Tests:** hostile biometric POST with no sample: refused; invented owner: refused (the merge drops it);
low-quality sample: refused; a sample at exactly the threshold: passes (the 1e-9 tolerance); a sample whose
source room was never reached: refused; honest sample: passes; a lock without `requiresSample`: behaves exactly as
today (opt-in regression); on the m05 two-owner lock, a Halloran sample with no liftable node is refused (it
cannot be reached honestly) while a Torres sample passes; a request test for each `validate_unlock` branch, room
and object; another player: 403. Validator: a two-owner lock where only one owner has a liftable print: WARNING for the other
owner, no ERROR; a lock where neither owner has a node: ERROR. JS test: the fingerprint reader's accepted sample is
sent in the unlock POST body by `notifyServerUnlock` (`biometricSamples: [sample]`); if a new static import is
added to an engine module, add it to each JS test harness copy list. **Live proof:** a Haiku run of the m09
cabinet (dust the stamp in restricted_stacks, reload, reach the cage, open plan_cabinet).

### Gap D after the lockless door reach gate (4 Dec 2026)

Branch `be0/lockless-door-gate` closes the single forged POST: `Game#lockless_door_unreachable?` refuses a door
with no lock (422 `not_reachable`, writes nothing) unless the player has reached that room or a room next to it, or
a met NPC opens it under its own permission. What remains of gap D is graph reach, not physical reach (R1 review m1):
a forger can chain POSTs one hop at a time across the lockless component next to any reached room without walking.
That matches what an honest walker could reach, except for lockless rooms whose only barrier is a client-side gate,
which stay served to a forger standing next to them (best effort under the cheat policy): `test_side_door_gate` and
`test_side_door_gate_east_start` east_room (openFor opener), one-way gates `eh_lodge` lodge_porch,
`test_one_way_door` porch, `test_resume_foyer` quay, and `test_needs_open_room` pantry. No campaign mission (m01-m10)
has a lockless gated room; eh_lodge's porch is the one game scenario affected. S11 below stays the optional full fix.

### S11. Door reachability (optional). Opus 5.5.

**Decision.** Refuse a door unlock when none of the room's connected rooms is `player_reached_room?`. This closes
gap D for every door, locked or not. It is global in effect, so it ships opt-in first: top-level
`"serverChecks": { "doorReach": true }`. Turn it on per mission after a sweep, then consider making it default.

**Files and functions:** game.rb new `door_reachable?(room_id)` (connections of the room, both directions as the
scenario declares them; ladders, vents and any non-door connection the builder finds count as connections);
GamesController#unlock checks it for `targetType == 'door'` before `validate_unlock`, and refuses with 422
`{ reason: 'not_reachable', retryable: true }` (writes nothing). NPC route rooms and the awareness world room count
as reached, as in `player_reached_room?`.

**Honest route and reload:** an honest player always stands in a reached room next to the door. The sweep must find
every way a mission moves the player without a door (scripted teleports, `enterWorld`, cutscenes) and confirm the
destination is reached on the server first. The client's door code must treat the retryable refusal as "try
again", not an error.

**Tests:** hostile POST /unlock method `unlocked` for a room two doors away: 422; from the neighbour: 200; mapping
NPC door from a reached neighbour: 200; another player: 403. **Live proof:** sis01, sis02 and lab playtests with the
flag on. After S11 is on in a mission, the section 3 room rule could accept unlocked rooms there; leave that to a
later plan.

S4b's unreached-room guard covers only `locked: true` rooms. Where `serverChecks.doorReach` is on, widen it to
`!room_reached_durably?` for that mission only; never globally.

### S12. `grantRequires` on declared grants (optional). Sonnet.

Optional `grantRequires` (ServerEvidence) on a declared grant, checked in the declared-grant branch of
`validate_item_collectible` (games_controller.rb:4061-4076). No mission opts in now. Validator: passes
`ServerEvidence.validate`. Tests as S8 (hostile, honest, another player). Build only on request.

### S13. GamePolicy write split. OWNER DECISION 1. Opus 5.5.

**Ask first**, through the integrating session; get a yes before any Hacktivity edit.

**Files and functions:** `app/policies/break_escape/game_policy.rb`: add `write?` = `owner? || admin?`. Every action
that changes state uses it: update?, sync_state?, unlock?, inventory?, update_room?, complete_task?, skip_task?,
conclude_mission?, update_task_progress?, unlock_objective?, login?, logout?, lock_session?, clone_card?, wear?,
the mfa_*, helpdesk, feed and npc_* writes, and every other mutating action in the file. The builder also classifies
GETs with side effects (GET room/:id tracks NPC encounters; bootstrap may seed state) and uses `write?` for them, or
makes the side effect owner-only. `show?` keeps the managing account manager for pure reads.
`managing_account_manager?` (:272-277) returns true for an account manager whenever the host user model has no
`org_id`; Hacktivity's users table has `org_id`, so this is a standalone-host edge. Change only that branch (return
false), not the non-manager path.

**Before building:** grep Hacktivity (app, test) for any manager-side write into a student's game (resets, seeding,
grading). If one exists, stop and report.

**Tests, per role, for every write action:** owner 200; admin 200; managing account manager 403 on write and 200 on
show; manager of another org 403 on both; another player 403; demo user per the current rule; host without
`org_id`: manager 403. Run the Hacktivity suites that load BreakEscape. **Live proof:** as a manager account on
:3002, open a student's game read-only and POST an unlock: 403.

## 6. Owner decisions (ask through the integrating session)

1. **Managers' write access (S13).** May account managers keep write access to a student's game? Default in this
   plan: read-only. Nothing is built until the owner answers.
2. **CA completion evidence.** Every CA task is `custom`, and conclusion rests on a client-writable
   `episode_*_complete` global (only `se_captures` is server-owned), so a few POSTs complete an episode. If CA
   completion is used as a compliance record, CA needs server evidence, most likely a `captured` kind once its
   bound is checked. Not planned here.
3. **What stays forgeable, and scoring, for sis01, sis02 and the lab.** After S1 to S3 and S7:
   - sis01: concluding needs one real rfid unlock of it_security_office. Sarah, met in the start room, gives the
     card, so a script receives it, unlocks the door and posts the tasks and /conclude: a handful of POSTs. Before
     conclusion S2 caps the score at 99, and task POSTs alone still reach that 99.
   - lab_physical_pentest: store_room opens with the lockpick in the start kit (one POST, no reach check), and
     tailgate_in falls to taking the cloner in the start room, meeting Len (his room is behind unlocked doors),
     one clone and one rfid unlock of secure_area. About ten POSTs conclude it. The `store_picked` gate adds one
     POST to the score forge. Its mode, `partial_then_complete`, already holds a forger at 99 before conclusion.
   - sis02: unchanged. No server record lies on every honest route to its debrief (the 43-minute evacuation
     timer reaches Priya with the player still in the start room), so it gets no evidence and no S2 cap. The task
     POSTs alone reach 100 under its default `tasks` mode, and a POST to /conclude concludes it.
   Options, with the cost per mission:
   - (a) Accept as built. No further cost. sis01 and the lab: 99 with no effort, 100 and "complete" with a short
     script. sis02: 100 and "complete" with a run of POSTs.
   - (b) Evidence checkpoints: a scenario key `scoreCheckpoints: [ { "evidence": spec, "upTo": n }, ... ]` with a
     floor; before conclusion the score is `min(raw, max(floor, upTo of each met checkpoint))`. Engine-only, reads
     existing records, applied where S2 applies its cap. Honest players climb the checkpoints as they play; a
     forger stays at the floor until they do the real steps. sis01: one checkpoint (the card unlock), so it only
     moves the 99 behind the same short script. Lab: two checkpoints (store pick, secure_area), each cheap for the
     reasons above. sis02: nothing, since it has no evidence. Costs an Opus 5.5 slice about S2's size plus a
     Sonnet opt-in with route proof per mission; mostly worth it for missions with stronger evidence (m01 to m10's
     story tasks, section 7).
   - (c) `"scoring": "completion"` in each mission.json (0 until concluded). One line each; drops partial credit
     for honest students who do not finish; only bites under the `task_completion` listing policy, since the other
     policies do not read the mission mode. sis01 and the lab: the forge moves from task POSTs to the short
     script. `Mission#scoring_mode` reads mission.json from disk on every call, not from a game's scenario copy, so
     this also changes games already running: every in-progress sis01, sis02 and lab game under a `task_completion`
     listing drops to 0 at once (unlike rule 1, where opt-ins reach new games only). Land it between events, or
     with the owner's yes for running ones. sis02: no protection, since its conclusion is forgeable.
   - (d) A design change that puts a deeper server-checked beat (a flag, or a password or PIN lock whose secret
     is found mid-mission and not in a start-room container) on every route to each debrief. Required for sis02 to
     get any protection, and its evacuation route must carry the beat too, which today needs only time in the
     start room. For sis01 and the lab it lengthens the script. Costs a design pass, playtests and a Sonnet
     opt-in per mission.
   Which listing policy the deployed sis01, sis02 and lab listings use decides how much (b) or (c) adds; the
   integrating session should read it from Hacktivity before asking.

Calls the integrating session can make without the owner (listed so nobody builds them by accident):
- m06 relays: S9 gates them on "met Irina", a presence floor, because detaining her leaves no server record. The
  stricter choice is a KO-only relay, which drops the detained route's relay (a design change for m06).
- S11 door reachability: build after S1 to S3 land, or not.
- S12 grants: build only on request.

## 7. Left

- The `captured` evidence kind: how far the server bounds `addCapture` records. Needed for CA and the lab's
  grab_creds.
- Bluetooth locks: none in a live mission. If one is added, extend S10 with a device check.
- m01 to m10 story-task scores: these missions conclude on flags, so their completion is sound, but their custom
  tasks can still be posted for raw score. Option 3(b) would cover them if the owner wants it.
- Task ordering (F4): not planned; see section 8.
- `ScoreBreakdown::SERVER_CHECKED_TASK_TYPES` and `BROWSER_TRUSTED_LOCK_TYPES` (score_breakdown.rb:27, :32) disagree
  with this plan: they count `npc_conversation` as server-checked, omit `enter_room`, and call rfid
  browser-trusted although `rfid_lock_passes?` checks the server inventory. They drive Hacktivity's "verified"
  and check-this figures. Out of scope; flag to whoever owns those figures.
- `update_room` `add_item_to_room!` was not read in full; S8's KO-drop tests cover the path it writes.
- The clone_card, wear, dispense, network/* and se/* endpoints were out of scope.
- sis02's conclusion: left as it is until owner decision 3 (section 1).

## 8. Considered and not planned

**A server-side order guard for tasks (`serverChecks.lockedTasks`).** Refusing an untrusted completion, skip or
unlock of a task whose aim is still locked was planned and is cut, for two reasons.
1. It soft-locks honest players on reload. The client posts completions for tasks in locked aims
   (objectives-manager.js `completeTask`, :793-797, returns early only for completed or completing). The lab's
   manual tasks are completed by `onceOnly` mappings with no `game_loaded` backstop (`use_creds` on
   `global_variable_changed:kp_signed_in`; `store_picked` on `door_unlocked` and on `kp_store_picked`), and the load
   reconcile (`reconcileWithGameState`, :212-330) covers only collect, unlock and enter_room tasks. A sign-in before
   the `authorise` aim completes would be refused and parked in an in-memory queue; a reload drops it, the mapping
   never fires again, the keylogger aim never completes and the debrief never unlocks.
2. It proves nothing. The scenario is served to the client, so a forger posts tasks in dependency order and gets
   the same result. `/objectives/unlock` and `/skip` gates are ordering too.
If ordering is ever wanted for its own sake, it must be a server-side deferral (accept the post, hold it in a
bounded server-only list, complete it when the aim unlocks), so nothing depends on the client surviving a reload.
It would still stop no forger.

**Using unlocked rooms, met NPCs or held items from open containers as evidence.** Gap D makes each of them one or
two POSTs away. Section 3's validator rules refuse them (rooms, objects) or flag them (npcMet, holding).
