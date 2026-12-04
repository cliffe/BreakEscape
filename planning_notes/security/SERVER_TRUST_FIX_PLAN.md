# Server trust fixes: implementation plan

Status: plan, ready for review then build. Code base: main 75f59e165. Planning only; no code changed yet.
Line numbers are from 75f59e165 and will drift, so find each function by name.

This file is the whole brief for the builder and reviewers of each slice. It stands alone.

## 1. The gaps

Break Escape is a Rails engine. The browser runs the game, and the server decides what counts: unlocks,
inventory, task completion, mission conclusion, score. Hacktivity reads the conclusion (status
`completed`, `completed_at`, `score`) for completion and scoring. Each gap below lets a hand-made
request get past a check that honest play has to pass.

| Id | Severity | Gap |
|---|---|---|
| F7 | HIGH for sis01, sis02, lab_physical_pentest | Their missionConclusion aim declares `concludeRequires: {}`. `unmet_conclude_requirements` (game.rb) returns [] for a blank hash, and `conclude_mission!` (POST /conclude) needs nothing else: it does not even check that the aim is complete. One POST concludes the mission, sets score and reports completion to Hacktivity. Separately, `complete_task!` has no branch for `manual` (or any unknown type), so those tasks complete on any POST. |
| F2 | HIGH for m09, m10 | `validate_unlock` for a locked door with `method: 'npc'` returns `npc_mapping_unlocks_door?(npc, room) \|\| validate_npc_unlock(...)`. `npc_mapping_unlocks_door?` only asks whether that NPC has an eventMapping whose `unlockDoor` names the room. No encounter check and no check that the mapping's trigger happened. In m09 and m10, agent_0x99 (a phone NPC who is in the start room, so already "met") carries unlockDoor mappings for the story doors. `POST /unlock {targetType:'door', targetId:'gallery', method:'npc', attempt:'agent_0x99'}` opens the m10 gallery at minute one. |
| F4 | MED | An untrusted `complete_task!` never checks whether the task or its aim is still locked. `POST /objectives/unlock` sets any aim or task to active with no condition. `POST .../skip` skips any task that is not server-completed-only. A forger can tick every story task in any order and collect the score. |
| F1 | MED for m03 to m06 | An NPC's itemsHeld entry is handed over on `POST /inventory action_type=add` once the NPC is in `encounteredNPCs`. Nothing checks that the conversation reached its `#give_item`. A KO drop is the honest alternative for KO-able holders, so the real gap is phone NPCs: m03 to m06 have agent_0x99 relay keycards that honest play only gets after a named NPC is KO'd. |
| F3 | MED for m04, m05, m06, m09 | Biometric (and bluetooth) locks pass once `method` matches `lockType`. The server stores the player's fingerprint samples (`player_state['biometricSamples']`, merged by `merge_biometric_samples!`) but never reads them for the unlock. |
| F6 | LOW | A declared grant (give_item under timers, triggerOnInteract, completionActions) is accepted at any time. No live mission has a key-like grant. lab_physical_pentest's `records_remote_session` and `cable_capture` are evidence items that nothing reads. `kit_hivis_vest` works only when worn, and wearing is server-owned. |
| F8 | LOW | `apply_task_set_globals!` skips imported and undeclared globals but not `server_owned_global_name?` ones. A forged completion could write a credit, deduction, doom or lure global. No live mission does this today. |
| F9 | MED, roles | GamePolicy write actions delegate to `show?`, which admits a managing account manager. A manager can POST unlocks, inventory adds and completions into a student's game. |

Checked and not a gap: keys, lockpicks, rfid, pin/password, combination and flag locks check server
data. Owner-bound items (phones, code devices) already need `npc_offers_item?`. Flag-station items
need a submitted flag. `server_completed_only` tasks refuse untrusted completes and skips. No mission
has a hidden takeable world object that is a key, keycard or badge (swept m01 to m10, sis01, sis02, lab).
m10's `alarm_override` opens no lock and the engine never reads it, so it needs no server gate.

Correction to an earlier assumption: `collect_items` is not server evidence. `validate_collection`
trusts the client's `currentCount`. Nothing in this plan uses a collect_items task as proof.

## 2. Rules for every slice

1. **Opt-in per scenario.** Each new key changes behaviour only where a scenario writes it. Missions
   without the key behave exactly as today. The one global change is the encounter check in slice S3,
   which the slice proves harmless for every scenario that has an unlockDoor mapping.
2. **The server hard-enforces secrets, keys and forged items.** Ink-gated story steps and tailgating stay
   best-effort, with an NPC sanity check (met, KO, or reached the room). This plan does not try to prove
   that a conversation happened. It requires the server-recorded steps that every honest route passes through.
3. **No growth in synced player_state.** Every check reads records the server already keeps. No slice
   adds a player_state key the client receives or re-sends. If a builder finds a slice needs new state,
   stop and raise it: it must be a bounded server-only record, sent as a delta.
4. **Keep the odd-looking data.** Never remove or "tidy" an unlockDoor mapping that never fires (for
   example lab `len_never_fires -> secure_area`) or a give_item/world-object id pair. The server needs
   them. Change the checks only.
5. **eventMappings.** This plan adds no eventMapping. If a builder must add one, it goes last in its
   NPC's list (the server keys mappings by index). Run `tools/check_mapping_index_drift.rb main` before
   sending a hash in any slice that touches a scenario file.
6. **Validator.** `scripts/validate_scenario.rb` gets a rule for each new key (listed per slice). A bad
   reference is an ERROR.
7. **Hacktivity completion and scoring keep working.** Conclusion still flows through
   `check_mission_conclusion` / `conclude_mission!`, which set `mission_concluded_at`, `status`,
   `completed_at` and `score`. The slices only add unmet requirements. Every slice that touches
   conclusion runs the existing `conclude_mission_test.rb` and `conclude_race_test.rb`, plus the
   Hacktivity fixture scenarios (`test_objectives`, `test_simple_success`, which Hacktivity's tests load
   from BreakEscape main).
8. **Refusals never soft-lock an honest player.** Each slice says what the client does with a refusal
   and why an honest player cannot meet it, or meets it only briefly and then retries.
9. **Tests per gap:** unit tests, a hostile-POST request test, a request from a second player against
   the first player's game expecting 403, and per-role checks where a slice touches roles.
10. **Live proof on the real path**, not only helper tests. Use the keyless dev server from a
    worktree on :3002 (`tools/playtest/new-game.sh`, `tools/playtest/session-start.sh`, with `--flags`
    to seed VM flags for m09/m10). Never run db:create, schema:load, migrate or reset: worktrees share
    the dev database. Never edit an existing game row. Close each browser session before starting the next.
11. **Before a hash:** run `bin/rubocop` on touched Ruby files, the ink route runners for any mission whose
    scenario or ink changed (`scripts/ink_runtime_check/<mission>_routes`, maxRun 9), the validator, and
    commit the regenerated dungeon graph for each changed scenario (only that scenario's graph). A new
    static import in an engine JS module must be added to each JS test harness copy list.
12. **Branch per slice.** Commit on a branch and send the hash to the integrating session. Never commit
    on main. Stage explicit paths and check `git diff --cached --stat`.
13. **Handover.** At about 150k tokens or 80 tool calls, write a handover note under
    `tmp/handover/<stream>/`, commit, stop.

## 3. Shared vocabulary: server evidence

Slices S1, S3, S5, S6, S7 and S9 all ask whether something honest play leaves behind is on record.
One pure module answers that, so the vocabulary, the validator rule and the tests live in one place.

**File:** `app/models/break_escape/server_evidence.rb`, module `BreakEscape::ServerEvidence`.

```ruby
# met?(game, spec) -> true/false. Reads existing records only; never writes, never saves.
# unmet(game, spec) -> array of short strings for the `missing` list (e.g. "roomUnlocked:store_room").
# validate(spec, scenario) -> array of error strings for the validator (shared with scripts/validate_scenario.rb
#   through a plain-Ruby helper in lib/break_escape/ if the validator cannot load app/models; follow how
#   lib/break_escape/declared_grants.rb is shared today).
```

A spec is one of:
- a Hash with exactly one kind key (below);
- an Array of specs: all must be met;
- `{ "anyOf": [spec, ...] }`: at least one must be met.

Kinds. Each value is one id or a list of ids. A list means all of them, except for `signedIn`, where a
list means any of them.

| Kind | Met when | Server source |
|---|---|---|
| `task` | the task's saved status is `completed`, and the task is server-checked: type `submit_flags`, `unlock_room`, `unlock_object` or `enter_room`, or a `server_completed_only` task (creditOnPass) | `player_state.objectivesState.tasks`, `server_completed_only_task_ids` |
| `flag` | the flag ref (the `targetFlags` form, e.g. `gate_terminal:bunker_monitor-flag1`) resolves to a value that is in `submitted_flags` | `resolve_flag_ref`, `flag_submitted?` |
| `roomUnlocked` | id in unlockedRooms | `room_unlocked?` |
| `roomReached` | `player_reached_room?` (unlocked, NPC route room, awareness world room, or saved currentRoom, which sync only accepts for a room the player may occupy) | `player_reached_room?` |
| `objectUnlocked` | `object_unlocked?` | unlockedObjects |
| `signedIn` | any listed PC id is in `signed_in_pcs` (password, credential or claimed session; relays and tokens are excluded by the writer) | `signed_in_pcs` |
| `foothold` | id in `gained_footholds` | `gained_footholds` |
| `npcMet` | id in encounteredNPCs (server-derived from room access). A presence floor only | `npc_encountered?` |
| `npcKo` | `npc_ko_record_present?(id) && npc_ko_claimable?(id)` | KO record |
| `serverGlobal` | `{ "name": n }` (truthy) or `{ "name": n, "equals": v }`, and `server_owned_global_name?(n)` is true. Imported carry-over globals count (they are read-only to the client). A plain global never passes | `player_state.globalVariables` + `server_owned_global_name?` |
| `holding` | an unforged item with that id is in the server inventory | the same lookup `has_key_in_inventory?` uses for id matching; builder picks the existing helper that excludes forged items |

An unknown kind, a malformed spec or an id the scenario does not have is **not met** (fail closed), and
the validator reports it as an ERROR. `collect_items`, `custom`, `manual` and `npc_conversation` tasks
are never accepted as `task` evidence (validator ERROR, and `met?` returns false).

Left out on purpose: `captured` (SE capture records). Some captures arrive through the client's
`addCapture` eventMappings, and this plan has not checked how far the server bounds them. Add the kind
later if a slice needs it and a reviewer confirms the bound.

## 4. Slice order and models

| Order | Slice | Gap | Model | Size |
|---|---|---|---|---|
| 1 | S1 ServerEvidence + `concludeRequires.evidence` + validator | F7 core | Opus 5.5 | medium |
| 2 | S2 Opt in sis01, sis02, lab_physical_pentest | F7 apply | Sonnet | small |
| 3 | S3 Door evidence: encounter check on the mapping path + room `npcUnlockRequires` | F2 core | Opus 5.5 | small |
| 4 | S4 Opt in m09 and m10 doors | F2 apply | Sonnet | small |
| 5 | S5 Locked-task guard (`serverChecks.lockedTasks`) for complete, skip and unlock + client retry queue + F8 guard | F4, F8 | Opus 5.5 | medium |
| 6 | S6 Task `completeRequires`; lab opt-in | F4/F7 score | Opus 5.5 | medium |
| 7 | S7 NPC give `giveRequires` (+ KO-drop rule) | F1 core | Opus 5.5 | medium |
| 8 | S8 Opt in m03 to m06 relays | F1 apply | Sonnet | small |
| 9 | S9 Biometric `requiresSample` + opt in four locks | F3 | Opus 5.5 | medium |
| 10 | S10 `grantRequires` on declared grants (optional) | F6 | Sonnet | small |
| 11 | S5b Turn on `lockedTasks` in m01 to m10, one mission per commit | F4 apply | Sonnet | medium |
| opt | S11 GamePolicy `write?` (**OWNER DECISION**) | F9 | Opus 5.5 | medium |

S1 and S2 can land together as one train. S3 and S4 likewise. S5 builds the client retry queue for
retryable task refusals; S6 and S5b reuse it. Nothing else depends on order beyond S1 coming first.

## 5. Slices

### S1. ServerEvidence and `concludeRequires.evidence` (F7 core). Opus 5.5.

**Change**
- New `BreakEscape::ServerEvidence` (section 3), with `met?`, `unmet` and `validate`.
- `Game#unmet_conclude_requirements(aim)`: after the existing `tasksCompleted` and `globals` loops, add:
  ```ruby
  if requires.key?('evidence')
    missing.concat(ServerEvidence.unmet(self, requires['evidence']).map { |m| "evidence:#{m}" })
  end
  ```
  The `return [] if requires.blank?` early exit stays, so `{}` and missing blocks behave as today.
  This one function feeds both `check_mission_conclusion` (aim path) and `conclude_mission!` (POST
  /conclude), so both gates get the check with no other change. `conclude_story_globals_met?` and the
  already-concluded branch stay untouched.
- `concludeRequires.tasksCompleted`: tighten the validator only. A listed task that is not
  server-checked (section 3 `task` kind) is a WARNING ("client-completable; use evidence"). No runtime change,
  so m01 to m10 keep working.
- Client: when `/conclude` or a completion answers with `missing` entries that start with `evidence:`, the
  player sees the existing "Not yet" alert with the text `Complete required objectives first to conclude
  the mission.` (the current `warning`). Do not show raw ids. Builder: find the conclude-response handler
  (objectives-manager.js `handleMissionConcluded`, the ending-check code and the `/conclude` caller) and
  confirm that a refused conclude leaves the game playable, with no credits roll and no stuck overlay.

**Validator** (`scripts/validate_scenario.rb`): `concludeRequires.evidence` must pass
`ServerEvidence.validate` (ERROR per bad kind, unknown id, non-server-checked task, non-server-owned
`serverGlobal` name).

**Tests**
- `test/models/break_escape/server_evidence_test.rb`: met and unmet for each kind; `anyOf`; nested all-of;
  unknown kind is false; an unknown id is false; a `custom` task and a `collect_items` task are refused as
  `task` evidence even when completed; `serverGlobal` with a plain global is false even when set true;
  `serverGlobal` with an imported global and `equals`.
- Model test: `unmet_conclude_requirements` with `evidence` met, unmet, mixed with `tasksCompleted`.
  `{}` still returns [].
- Request tests (new `test/controllers/break_escape/conclude_evidence_test.rb`, built on a small fixture
  scenario under test/fixtures, not a live mission):
  - hostile: a fresh game POSTs every task complete, then POST /conclude: `concluded: false`, `missing`
    lists the evidence, `status` stays `in_progress`, `score` and `completed_at` unchanged, Hacktivity's
    completion hook not called;
  - honest: unlock the evidence room through POST /unlock with the real key, then conclude: concludes,
    `status completed`, score set;
  - another player's POST /conclude on that game: 403.
- Re-run `conclude_mission_test.rb`, `conclude_race_test.rb` and the Hacktivity fixture scenarios.

**Live proof**: lands with S2 (the first real opt-in).

### S2. Opt in sis01, sis02, lab_physical_pentest (F7 apply). Sonnet.

Set `concludeRequires` on each missionConclusion aim. Every listed record is on every honest route:

| Mission | Aim | `concludeRequires` | Why each honest route passes |
|---|---|---|---|
| sis01_healthcare | ncsc_debrief | `{ "evidence": [ { "roomUnlocked": "it_security_office" }, { "roomReached": "major_incident_room" } ] }` | The map is ward_7 -> it_security_office (rfid, `ravi_rfid_card` from Sarah) -> major_incident_room. major_incident_room's only door is from the IT office, and the debrief NPC (dr_sharma) is there. No NPC unlock or unlockDoor mapping names either room. |
| sis02_energy | post_incident_debrief | `{ "evidence": [ { "roomUnlocked": "engineering_workshop" } ] }` | The debrief needs isolate_network, which unlocks on contact_marcus_investigate, whose required `unlock_workshop` is never skipped. Do **not** require battery_hall_1: the hydrogen-alarm mapping skips `enter_battery_hall`, so a route can miss that room. |
| lab_physical_pentest | debrief | `{ "evidence": [ { "task": "tailgate_in" }, { "roomUnlocked": "store_room" }, { "signedIn": ["hot_desk_pc", "staff_pc_2", "<kieran's PC>"] } ] }` | tailgate_in is already serverCompletedOnly (creditOnPass on the secure_area gate). The mechanical_locks aim is the store room (key or lockpick). The keylogger aim needs use_creds, and every route to `kp_signed_in` is a sign-in or a claimed session, both recorded in signed_in_pcs. |

Builder checks before writing:
- lab: list every PC an `accountProfiles` entry is served on (the `for` targets) and put them all in the
  `signedIn` list. Grep every setter of `kp_store_picked`. If any route sets it without opening the
  store_room door, use `{ "anyOf": [ { "roomUnlocked": "store_room" }, <that route's record> ] }`.
- sis01: confirm `ravi_rfid_card` really reaches the server inventory through a give (the npc_sarah.ink
  `#give_item` tag) or the KO drop. Either way the door goes into unlockedRooms.
- sis02: script both routes (the normal walkdown and the hydrogen alarm) and confirm engineering_workshop
  is unlocked on each before the debrief.

**Honest play and refusals**: the evidence is written long before the debrief (rooms are opened mid-mission),
so the conclusion never waits on it. A lost task POST cannot strand the ending, because evidence reads
durable records, not task status.

**Tests**: per mission, one request test that forges the ending with no evidence (every task POST plus
POST /conclude) and expects `concluded: false`. Run `sis01_routes`, the sis02 runner and `lab_pp_routes`.
The validator and dungeon graph are clean.

**Live proof** (Haiku scripted playtest for each of the three; a Sonnet agent re-checks any "stuck" claim):
play to the end and see the credits, `status: completed` and a score in the game row. In a second fresh
game, curl the forge sequence with the session cookie: refused, and the game still plays on.

### S3. Door evidence on the NPC path (F2 core). Opus 5.5.

**Change** (game.rb)
1. `npc_mapping_unlocks_door?(npc_id, room_id)`: add the encounter check `validate_npc_unlock` already
   has: `player_state['encounteredNPCs']&.include?(npc_id) || headless_email_npc?(npc_id)`. Keep the
   mapping lookup as it is, and keep every mapping. Update the method comment: the mapping is the
   permission, the encounter is the sanity check, and `npcUnlockRequires` is the hard check.
2. New room key `npcUnlockRequires` (a ServerEvidence spec). In `validate_unlock`'s locked-door `npc` branch:
   ```ruby
   if method == 'npc'
     npc_id = attempt
     allowed = npc_mapping_unlocks_door?(npc_id, target_id) || validate_npc_unlock(npc_id, target_id)
     return false unless allowed
     spec = room['npcUnlockRequires']
     return spec.nil? || ServerEvidence.met?(self, spec)
   end
   ```
   It sits on the room, not on each mapping, because a door is named by three or four mappings (the trigger,
   the `door_unlock_attempt` retry, the `game_loaded` backstop) and a per-mapping key leaves a hole wherever
   one is missed. It also covers `unlockable` NPCs. It moves no mapping index.
3. Gated doors: the `gate.openFor` split (npcRouteRooms) runs after validation and is unchanged.

Note: the encounter check alone does not close F2 in m09/m10. agent_0x99 is a phone NPC in each start
room, so they are "met" at once. The room key is what closes it.

**Validator**: `npcUnlockRequires` must pass `ServerEvidence.validate`, and the room must be locked and named
by at least one `unlockDoor` mapping or `unlockable` list (WARNING otherwise: the key would never be read).

**Tests**
- Model: mapping NPC not met -> false; met -> true; headless email record -> true; room spec unmet -> false
  even for a mapping NPC; spec met -> true; `unlockable` path also honours the spec.
- Request (`test/controllers/break_escape/npc_door_evidence_test.rb`, fixture scenario): hostile POST
  /unlock method npc before the evidence -> 422 "Invalid attempt", room not in unlockedRooms; after -> 200;
  another player's POST -> 403.
- Regression: lab_physical_pentest Len's gated tailgate still records the route room
  (`record_npc_route_room!`), and the existing `flag_reward_unlock_door_test.rb` and npc unlock tests pass.
- Sweep: list every scenario with an `unlockDoor` mapping and confirm, on the real path, that its NPC is
  met before the mapping fires (start-room phone NPCs, Len in open_plan). Record the list in the slice notes.

**Refusals**: a refused NPC unlock answers 422 and the door stays shut. Builder: read the client's NPC
unlock path (`NPCGameBridge.unlockDoor` and the code that runs a mapping's `unlockDoor`) and confirm a 422
shows no error alert and leaves the door retryable. In m09/m10 every opted-in door has a
`door_unlock_attempt` mapping with `cooldown: 0` and a `game_loaded` backstop, so the next try at the
door, or a reload, re-fires the unlock once the evidence is on record.

**Live proof**: lab tailgate end to end (Len opens secure_area for the player). m10 first door (blast_tunnel)
after S4.

### S4. Opt in m09 and m10 doors (F2 apply). Sonnet.

Add `npcUnlockRequires` to these rooms (each trigger traced to a server record):

| Mission | Room | Today's client trigger | `npcUnlockRequires` |
|---|---|---|---|
| m09 | restricted_stacks | flag1_submitted | `{ "task": "submit_catalogue_flag" }` |
| m09 | restricted_cage | maintenance_code_used (HaX's ink, only when `m03_victoria_fate == "recruited"` and stacks_entered) | `[ { "roomReached": "restricted_stacks" }, { "serverGlobal": { "name": "m03_victoria_fate", "equals": "recruited" } } ]` |
| m09 | sorensen_office | deck_choice_made (HaX's recruiter call, which starts after cage_opened) | `{ "roomReached": "restricted_cage" }` (builder confirms with m09_routes that every route to the deck choice passes the cage; if not, use `restricted_stacks`). The door's own password route is unaffected. |
| m10 | blast_tunnel | door_scene_done && flag1_submitted && pair_back | `{ "task": "submit_flag_1" }` |
| m10 | security_office | entering blast_tunnel, or the ladder (in blast_tunnel) | `{ "roomReached": "blast_tunnel" }` |
| m10 | workshop_floor | ghost_call_done (the Duty Handset in security_office) | `{ "roomReached": "security_office" }` |
| m10 | gallery | flag2 && flag3 && gallery_shutter_cut | `[ { "task": "submit_flag_2" }, { "task": "submit_flag_3" } ]` |

`m03_victoria_fate` is an imported carry-over global, so it is server-owned; the validator confirms this.
The story parts of each trigger (door_scene_done, pair_back, the shutter cut, the deck choice) stay
best-effort, as the cheat policy allows. Leave m10's `unlockable` power_room and core alone (met-only, LOW).

Before writing, confirm each `task` is completed server-side when the flag is accepted
(`process_flag_task_completions!`), so a lost completion POST cannot hold a door.

**Tests**: per door, a hostile POST /unlock (method npc, attempt agent_0x99) before the evidence -> 422
and after -> 200, built from the rendered scenario with flags seeded. Run m09_routes and m10_routes, the
validator, the dungeon graph and the mapping drift check.

**Live proof**: Haiku scripted playtest of m09 and m10 from the start to each door with seeded flags
(`session-start.sh --flags`). Each door opens on the honest trigger. curl the gallery unlock at minute one:
422.

### S5. Locked-task guard, retry queue, F8 (F4 core). Opus 5.5.

**Opt-in**: top-level `"serverChecks": { "lockedTasks": true }`.

**What "locked" means on the server.** Use only facts the server derives itself, never a persisted unlock
(a lost `persistUnlock` POST must not block an honest player):
- the task's aim has `unlockCondition` `aimCompleted` / `aimsCompleted`, and `unlock_condition_met?` is false
  on the server's aim records; or
- the task (or its aim) is authored `status: "locked"`, **and** some task's `onComplete.unlockTask`
  (or `unlockAim`) names it, **and** none of those unlocker tasks is completed.

Anything else (no condition, a `globalVariable` condition, an aim or task unlocked only by an ink tag or
eventMapping) counts as unlocked. Story unlocks stay best-effort.

**Change** (game.rb)
- New `task_locked_for_untrusted?(task)` implementing the above (only when `serverChecks.lockedTasks`).
- `complete_task!`: after the server-completed-only guard, when `!trusted && task_locked_for_untrusted?(task)`
  return `{ success: false, error: 'Not yet', reason: 'locked', retryable: true }`. The already-completed
  branch stays first, so honest re-posts stay idempotent.
- `skip_task!`: the same guard, same answer.
- `unlock_objective!`: for an aim whose `unlockCondition` is `aimCompleted`/`aimsCompleted` and unmet, return
  false (the controller already answers 422 for false; confirm). For a task, refuse when its aim is so
  gated. Other unlocks are unchanged.
- F8 (always on, not opt-in): `process_task_completion(task, trusted:)` passes `trusted` to
  `apply_task_set_globals!`, which skips (with a log warning) any name where `server_owned_global_name?`
  is true **when untrusted**. A trusted completion (creditOnPass) keeps writing its globals.

**Client** (objectives-manager.js): generalise the enter_room re-send queue to any refusal with
`retryable: true`. Keep it a Set keyed by task id (bounded, no growth). Drain it after every successful
completion and after the manager's awaited syncs, as the enter_room queue drains today. Out-of-order
completions ("#complete_task:a #complete_task:b" fired together, b's aim waiting on a) then settle by
themselves. A queued task shows no "Objective Blocked" alert. Keep the existing alert for non-retryable
refusals. Update the scoped comments that say only enter_room returns `retryable`. If a new import is
added, update the JS harness copy lists.

**Validator**: `serverChecks.lockedTasks` must be a boolean. When it is true, WARN for each task that is
authored locked but has no unlocker the server can see (no onComplete names it, no aim condition). That
task is unguarded, which is fine but worth knowing.

**Tests**
- Model: each lock source (aimCompleted, aimsCompleted, onComplete unlockTask, onComplete unlockAim);
  globalVariable and ink-only unlocks count as unlocked; trusted completion bypasses; the flag absent means
  no guard.
- Request: hostile POST complete of a task in an aim whose prerequisite is unmet -> 422-style refusal with
  `retryable`, no score change; POST /objectives/unlock of that aim -> refused; POST skip -> refused; after
  the prerequisite completes, the same POST succeeds. Another player -> 403.
- F8: a fixture task whose onComplete.setGlobal names a server-owned global: untrusted completion leaves it
  unset, trusted completion sets it.
- JS: `test/js` unit for the queue (retryable refusal queued, drained after the next success, no alert,
  non-retryable still alerts, queue never holds a duplicate).

**Opt-in in this slice**: sis01, sis02, lab_physical_pentest (their aims chain by `aimCompleted`/
`aimsCompleted`). Run their route runners and a scripted playtest of each.

**Live proof**: a lab playtest to the end with the flag on; a curl of `closing_debrief` complete at minute
one is refused and the game plays on.

### S6. Task `completeRequires` (score forgery on story tasks). Opus 5.5.

**Change**: optional task key `completeRequires` (ServerEvidence). In `complete_task!`, after the type check,
when `!trusted` and the spec is unmet, return `{ success: false, error: 'Not yet', reason: 'evidence',
retryable: true }`. The S5 queue retries it. Trusted completions bypass. `skip_task!` ignores it (a skip
costs the task share already).

**Soft-lock rule**: use `completeRequires` only where the evidence is written before the client trigger
fires on every honest route. The builder proves the order for each task in a live run. If the order cannot
be proved, do not gate that task.

**Opt-in (lab_physical_pentest)**: `use_creds` -> `{ "signedIn": [ the S2 PC list ] }`; `store_picked` ->
the S2 store-room spec. Leave the other manual tasks as they are (ink and NPC-simulation beats, which the policy
leaves best-effort).

**Validator**: `completeRequires` passes `ServerEvidence.validate`. WARN on a `submit_flags`/`unlock_*`/
`enter_room` task (it is already checked).

**Tests**: hostile POST of `use_creds` before any sign-in -> refused with retryable, score unchanged; after a
real POST sign-in -> completes; another player -> 403; lab_pp_routes. **Live proof**: lab playtest; watch
the network panel to see that use_creds completes on its first POST (no queue use) on each sign-in route.

### S7. NPC give `giveRequires` (F1 core). Opus 5.5.

**Change**
- itemsHeld entry key `giveRequires` (ServerEvidence). In `validate_item_collectible`'s `npc` branch
  (games_controller.rb), after the encounter and `npc_offers_item?` checks: when the resolved held entry has
  `giveRequires` and it is unmet, refuse with the same answer as an item that is not there (no oracle).
  This branch serves both the named-giver path (Priority 0.5) and the any-NPC path (Priority 3) of
  `find_accessible_item`, so both are covered. Confirm with a test for each.
- KO drop: `npc_ko_drop_pending_ids` / `npc_room_drop_allowed?` also leave a gated entry in place while its
  `giveRequires` is unmet, unless the entry says `"koDrop": true`. A forged KO then cannot bypass the gate.
  Entries without `giveRequires` drop as today.
- `record_npc_gift!` runs only after a successful add, as now.

**Validator**: `giveRequires` passes `ServerEvidence.validate`; `koDrop` must be a boolean; ERROR if a gated
item's id is also a takeable world object, because the world copy would bypass the gate. (Never remove such
a pair; raise it instead.)

**Tests**: forged add before the evidence -> refused, indistinguishable from an unknown item; with no
`source_npc_id` (Priority 3) -> refused; after the evidence -> added, gift recorded; repeat add idempotent; an
entry without the key unchanged (m01 regression); a forged KO of a KO-able holder of a gated entry drops
nothing; `koDrop: true` drops; another player -> 403.

**Client**: a refused give leaves the item with the NPC. The ink `#give_item` tag fires only on the honest
route, after the evidence exists, so honest play never meets the refusal. The builder confirms what the give
handler shows on a refusal (expected: a console warning and no item), and that the conversation carries on.

### S8. Opt in m03 to m06 relays (F1 apply). Sonnet.

All holders are agent_0x99 (phone, not KO-able). Specs follow the honest trigger:

| Mission | Item(s) | Honest trigger | `giveRequires` |
|---|---|---|---|
| m03 | relayed_executive_keycard | npc_ko:victoria_sterling | `{ "npcKo": "victoria_sterling" }` |
| m04 | relayed_workshop_keycard | npc_ko:operative_relay | `{ "npcKo": "operative_relay" }` |
| m05 | relayed_server_badge, relayed_server_password_note, relayed_door_log, relayed_torres_office_card | every give path needs owen_ko (on_owen_ko_relay, hax_partial_naming, on_owen_ko_office_card) | `{ "npcKo": "owen_gallagher" }` |
| m05 | relayed_contractor_pass | npc_ko:patricia_morgan | `{ "npcKo": "patricia_morgan" }` |
| m06 | relayed_cto_badge, relayed_executive_badge, relayed_password_dictionary | `irina_ko or irina_taken` (taken = detained through the trader ink) | `{ "npcMet": "<irina's id>" }` (presence floor: detaining has no server record, and a KO-able, met Irina is the honest KO route anyway) |

Builder confirms each NPC id and that `npc_ko_claimable?` holds for it (met, not koImmune, not a phone).
If any is koImmune, stop and report. Tests: per item, a hostile add before the KO -> refused, after a KO
claim -> added. Run m03 to m06 routes, the validator and the graphs. Live proof: a Haiku scripted run of
m04 (KO Relay, HaX relays the card, the door opens) and m05 (Owen KO, badge relay).

### S9. Biometric `requiresSample` (F3). Opus 5.5.

**Change**: lock key `"requiresSample": true` on a biometric room or object. In both biometric branches of
`validate_unlock` (door and object), when the key is set, pass only if:
- `player_state['biometricSamples']` holds a sample whose `owner` is in `Array(lock['requires'])` with
  `quality >= threshold`, where the threshold mirrors `resolveBiometricThreshold` in
  `public/break_escape/js/systems/biometric-lock.js` (the lock's `biometricMatchThreshold`, 0..1 or a
  percentage, else 0.4; add a Ruby constant and a test that keeps the two values equal); and
- a scenario node with that `fingerprintOwner` sits in a room `player_reached_room?` is true for (so a
  print cannot be claimed from a room the player never entered).
Samples reach the server through sync_state today, which can lag the unlock POST. So the biometric unlock
request sends the one matching sample (`biometricSamples: [sample]`). The controller merges it with
`merge_biometric_samples!` before validation (the same sanitiser and the same 50-cap, merged by owner, so
nothing grows). Bluetooth stays as it is: no live mission uses it (see section 7).

**Opt-in**: m04 plant_room, m05 data_center, m06 satoshi_signing_case, m09 plan_cabinet (their samples:
hall1_round_panel, torres_mug, executive_wing_plaque, sorensen_stamp).

**Tests**: hostile biometric POST with no sample -> refused; with an invented owner -> refused (the merge drops it);
a low-quality sample -> refused; a sample whose source room was never reached -> refused; the honest sample
-> passes; another player -> 403. Client: a refused fingerprint unlock shows the reader's existing "no match"
state, and the player can dust again. Live proof: a Haiku run of the m09 cabinet (dust the stamp, open the cabinet).

### S10. `grantRequires` (F6, optional). Sonnet.

Optional `grantRequires` (ServerEvidence) on a declared grant, checked in the declared-grant branch of
`validate_item_collectible`. No mission opts in now: the lab's grants unlock nothing, and nothing reads them.
Build only if the owner wants the evidence items tied to the beat. Tests as S7 (hostile, honest, another
player). This slice can be dropped.

### S5b. Turn on `lockedTasks` in m01 to m10. Sonnet.

One mission per commit, m01 first. For each: set the flag, run its route runner, a Haiku scripted playtest
to the credits, and a Sonnet re-check of any stall. Stop that mission and report if any honest route needs
the queue more than once (a sign that the server's lock derivation and the client disagree).

### S11. GamePolicy write split (F9). OWNER DECISION. Opus 5.5.

**Ask first**: this changes who may write to a game, and Hacktivity's role model depends on it. Ask the owner,
and get a yes before any Hacktivity edit.

**Change** (`app/policies/break_escape/game_policy.rb`): add `write?` = `owner? || admin?`. Every mutating
action (update?, unlock?, inventory?, complete_task?, skip_task?, conclude_mission?, unlock_objective?,
sync_state and every other write in the file) uses `write?`. `show?` keeps the managing account manager.
Fix `managing_account_manager?` returning true for every player when the host user model has no `org_id`:
it should return false there.

**Before building**: grep Hacktivity (app, test) for any manager-side write into a student's game (resets, seeding,
grading). If one exists, stop and report.

**Tests**, per role, for every write action: owner 200; admin 200; managing account manager 403 on write and
200 on show; manager of another org 403 on both; another player 403; demo user per the current rule;
a host without `org_id` -> manager 403. Run the Hacktivity suites that load BreakEscape.

## 6. Owner decisions

1. **S11 (F9)**: may account managers keep write access to a student's game? The plan's default is read-only.
2. **CA episodes**: every CA task is `custom`, and conclusion rests on a client-writable `episode_*_complete`
   global, so a few POSTs complete an episode. If CA completion is used as a compliance record, CA needs
   server evidence (a `captured` kind, once its bound is checked). Not planned here.
3. **m06 relays**: the plan accepts "met Irina" as the gate for the relayed badges, because detaining her
   leaves no server record. The alternative is to require a KO and drop the detained route's relay.
4. **S10**: build or drop.

## 7. Left

- The `captured` evidence kind: how far the server bounds `addCapture` records. Needed only for CA or the lab's
  grab_creds.
- Bluetooth locks: no live mission uses one, so there is no apply. If one is added, extend S9 with a device check.
- m01 to m10 story-task score forgery beyond the `lockedTasks` ordering: S6 offers `completeRequires`, but no
  campaign task is mapped to evidence yet.
- `update_room` `add_item_to_room!` was not read in full; S7's KO-drop tests cover the path it writes.
- The clone_card, wear, dispense, network/* and se/* endpoints were out of scope.
- The sis02 hydrogen-alarm route has not been checked for whether `facility_evacuated` or `hydrogen_alarm` can
  be set without the battery hall. S2 avoids depending on that room.
