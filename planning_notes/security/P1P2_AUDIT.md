# P1/P2 server trust audit and E-GH fix plan

Date: 2026-12-04. Read-only audit of main. Findings are appended as they are confirmed.

## Status
Done (see Status at the end).

## Findings

### F1 (P1) HIGH: an NPC hand-over is gated only by "encountered"
Code at main 75f59e165. File: app/controllers/break_escape/games_controller.rb.
- POST /games/:id/inventory `action_type=add` -> `validate_item_collectible` (:1497, :4012).
- `find_accessible_item` (:4287) resolves NPC-held items twice: Priority 0.5 when the client names
  `source_npc_id` (:4306-4328), and Priority 3 for ANY NPC in room order when it names none (:4366-4373).
  So the client does not even need to name the giver.
- The `npc` branch (:4137-4163) checks only `encounteredNPCs` (:4139) and, for owner-bound types (Friendface
  phone, code device), `npc_offers_item?` (:4158). Nothing reads ink state, a global, a task, or whether the
  NPC's conversation ever reached its `give_item` tag.
- A headless email record is auto-encountered by the add itself (:4144-4145), so its itemsHeld need no meeting at all.
- The stored copy is the server's own (canonical_inventory_item :3992), so the forge cannot invent fields,
  but it does get the real key: `opens_lock`/`key_id` are server data, and the key then opens the door through
  the normal key check in POST /unlock.
- `record_npc_gift!` (:1523) runs after the add, so the forge is also recorded as a real gift.
- Same class, different door: `encounter` is itself client-claimed (see F-ENC below once checked).
- Encounter itself is server-derived: GET /room/:id refuses a room that is not start/unlocked/world/route
  (games_controller.rb:605-619) and only then calls `track_npc_encounters` (:642, :3488). Door unlock also
  tracks (:1341, :3484). So "met" really means "has reached the NPC's room". The forge needs no ink, just presence.

### F2 HIGH: door unlock by `method=npc` with an `unlockDoor` mapping has no encounter check
- app/models/break_escape/game.rb:5304-5306: for a LOCKED door, `method == 'npc'` returns
  `npc_mapping_unlocks_door?(npc_id, target_id) || validate_npc_unlock(...)`.
- `npc_mapping_unlocks_door?` (game.rb:5749-5756) only asks whether the named NPC carries an eventMapping whose
  `unlockDoor` lists the room. Its comment says so: "there is no encounter check: the scenario naming the room is
  the permission".
- So `POST /unlock {targetType:'door', targetId:<room>, method:'npc', attempt:<npc_id>}` opens any door that any
  NPC's mapping names, from the first second of the game, without meeting that NPC. This includes the
  never-firing mappings kept only so a route `unlockRoom` is permitted (memory: load-bearing oddities, e.g.
  lab_physical_pentest `len_never_fires -> secure_area`). Those mappings must stay; the check must change.
- Partial mitigation: when the door has a `gate.openFor` naming that NPC and the split holds, the room goes to
  `npcRouteRooms`, not `unlockedRooms` (games_controller.rb:1331-1341; game.rb:328-334), and object actions in it
  are refused (games_controller.rb:1318). Doors without a gate get a full unlock.
- `validate_npc_unlock` (game.rb:5759-5784), used for objects and as the fallback, does check encounter +
  `unlockable`. Same strength as P1: "met" only.
- Policy fit: tailgating/NPC door opens may be best-effort "with an NPC sanity check". This path has no sanity
  check at all, so it is below the policy line.

### F3 MED: biometric and bluetooth locks are client-trusted
- game.rb:5335-5340 (doors) and :5456-5459 (objects): once `method` matches the lockType, `biometric`,
  `bluetooth` and `ble` return true with no server check of a held fingerprint/sample or device.
- A POST with the right method opens any such lock. Whether a scenario uses these on the critical path decides
  severity per mission (see the mission map).

### F4 (P2) MED: an untrusted complete_task completes a task that is still locked
- Route: POST /games/:id/objectives/tasks/:task_id -> GamesController#complete_task
  (games_controller.rb:2458-2503) -> `Game#complete_task!(..., trusted: false)` (game.rb:5903).
- complete_task! never reads the authored `status: 'locked'` or the saved status. Its only gates are
  "already completed" (:5910), the server-completed-only list (:5939), and a per-type check (:5944-5996).
- Per-type checks that do not prove the step: `custom` has none (:5994-5995); `npc_conversation` checks only
  `npc_encountered?` (:5984-5988, same "met" bar as F1).
- Side effects of a forged completion (all server-side, so they survive reload):
  `process_task_completion` (game.rb:7751) runs `onComplete.unlockTask` / `unlockAim` and
  `apply_task_set_globals!` (:7770), which writes the declared globals the task sets. That guard skips
  imported globals only, not `server_owned_global_name?` (game.rb:207). Then `check_aim_completion` (:7810)
  and `recheck_pending_mission_conclusions!` can conclude the mission: `check_mission_conclusion` (:7617)
  trusts a missionConclusion aim outright when it declares no `concludeRequires` (comment :7623-7625).
  Score and status go to Hacktivity through `on_task_complete` (games_controller.rb:2489).
- Server-side "locked" is derived, not stored: `task_status` defaults to 'active' (game.rb:7509-7511) and the
  saved entry only appears when something unlocks it (unlock_objective_task! :7798). So a locked check must
  read the authored `task['status'] == 'locked'` plus the saved entry.
- Weakens any locked check: POST /objectives/unlock (games_controller.rb:2434-2441 -> game.rb:6255-6274) moves any
  real task or aim to 'active' with no condition. A fix that only checks "locked" is bypassed by posting unlock
  first; it must also gate unlock_objective (see slices).
- Same class, skip: POST .../skip (games_controller.rb:2508 -> game.rb:6055) skips any non-credited task with no
  check. A skipped task lets its aim complete "with a gap" and earn the aim share (:7826-7829), so a forger can
  close every aim, and a missionConclusion aim without concludeRequires then concludes. LOW-MED (score only, but
  it costs the task share, so it is a poor cheat except to reach the ending).

### F5 MED (design input for F1): a KO claim is the honest alternative to most gives
- A KO is a client claim (combat runs in the browser). The server accepts it for any met, non-`koImmune`,
  non-phone room NPC (`npc_ko_claimable?`, game.rb:2230-2244), and a KO'd NPC drops every undelivered
  itemsHeld entry (`npc_ko_drop_pending_ids`, game.rb:2328-2338; `npc_room_drop_allowed?` :2362-2367).
- Consequence for P1 under the cheat policy (q78 refinement: a shortcut honest play could also reach is
  acceptable): for a KO-able holder the forged give only skips the KO. The real gap is holders with no
  KO route (phone NPCs, headless records, `koImmune`) and gives that honest play would never reach.
- Consequence for the fix: `giveRequires` must say whether a KO drop is still allowed, or a gated give is
  bypassed by a forged KO (PQ_REVIEW_R2 finding 5, "KO drop bypass").

### F6 MED: declared grants are claimable at any time
- games_controller.rb:4061-4076: a give_item under timers / triggerOnInteract / completionActions is accepted
  for any POST with no source NPC. The comment says "no trigger check".
- Sweep: no key-like grant in any live mission (see map). lab_physical_pentest has three grants
  (records_remote_session after `kp_usb_foothold`, cable_capture after `kp_cable_foothold`, kit_hivis_vest).
  The first two are evidence items for the USB and cable beats, so a forge shows the evidence without the
  foothold. Whether a task reads them decides the severity (left: check task wiring).

### F7 MED (HIGH for sis01, sis02, lab_physical_pentest): `manual`/`custom` tasks and empty concludeRequires
- complete_task! has no branch for `manual` or `custom` (game.rb:5944-5996), so both complete on any POST.
- sis01, sis02 and lab_physical_pentest have `concludeRequires: {}`; `unmet_conclude_requirements` returns []
  for a blank hash (game.rb:8678-8680), so `check_mission_conclusion` concludes on the aim alone. In these
  three, every aim is made of `manual`, `npc_conversation` (met only) and a few server-checked types, so the
  whole mission, score and Hacktivity completion can be forged with a sequence of POSTs.
- m01-m10 are safe at the ending: concludeRequires names submit_flags tasks, which are server-validated
  (game.rb:5989-5993). Their story tasks and score are still forgeable (P2).
- CA episodes: every task is `custom`, and concludeRequires is a client-writable global
  (`episode_*_complete`; only `se_captures` is in SERVER_OWNED_GLOBAL_NAMES, game.rb:3405). PUT sync_state with
  the global plus a POST per task concludes an episode. Accepted design so far; flagged for the owner because
  CA completion may be read as a compliance record.

### F8 LOW: server-side onComplete.setGlobal can write a server-owned global
- `apply_task_set_globals!` (game.rb:7770-7795) skips imported globals and undeclared names, but not
  `server_owned_global_name?` (game.rb:207). A forged completion of a task whose onComplete sets a credit,
  deduction, doom or lure global would write it. No live mission found doing this (setGlobal counts in the map
  are small); a one-line guard closes it.

### Checked and not a gap
- Encounter is server-derived (see F1 note). Keys, lockpicks, rfid, pin/password, combination and flag locks
  check server data (game.rb:5314-5349, :5442-5481). Owner-bound items (phones, code devices) already need
  `npc_offers_item?` (games_controller.rb:4158). Flag-station items need a submitted flag (:4164-4174).
  `update_task_progress!` accepts collect_items only, capped (game.rb:6099-6110). server_completed_only tasks
  refuse untrusted complete and skip (game.rb:5939, :6075).

## Mission exposure map
Source: a read-only script that renders each scenario through BreakEscape::ScenarioBinding (as the server does)
and lists NPC itemsHeld, unlockDoor mappings, `unlockable`, declared grants, client-trusted locks and task
types. Script and raw output: scratchpad p1p2/sweep.rb, campaign.txt, ca.txt (session scratchpad, not kept).
"KOable" = met, non-koImmune, non-phone room NPC (honest KO drop exists).

| Mission | P1 (NPC give) | F2 (unlockDoor/unlockable) | F3 (trusted lock) | P2/F7 (tasks, ending) |
|---|---|---|---|---|
| m01 | Sarah key (main_office_area) + id_badge, Kevin keycard (server_room) + lockpick, Derek launch-device. All KOable: LOW | none | none | 2 locked, 1 custom; ending needs 4 flags |
| m02 | receptionist key (it_department), Gary keycard (server_room) + lanyard, guard key (security_office), 2 badges. All KOable: LOW | guard `unlockable` security_office (met only): LOW | none | 5 locked; ending needs 4 flags |
| m03 | Ffion keycard, Victoria keycard (KOable); **agent_0x99 phone relays `relayed_executive_keycard` (server_room)**, honest trigger = Victoria KO: MED | none | none | 13 custom; ending needs flags |
| m04 | Vance, Relay keycards (KOable); **phone relay `relayed_workshop_keycard`** (honest trigger = Relay KO): MED | none | door plant_room biometric: MED | 10 custom; flags |
| m05 | 3 KOable holders; **phone relays `relayed_server_badge`, `relayed_torres_office_card`, contractor pass** (Owen KO / suspicion beats): MED | none | door data_center biometric: MED | 10 custom; flags |
| m06 | Irina 2 keycards, Satoshi minder key (KOable); **phone relays `relayed_cto_badge`, `relayed_executive_badge`**: MED | checkpoint_guard `unlockable` trading_floor, minder `unlockable` satoshi_office (met only): LOW | object satoshi_signing_case biometric: MED | 5 custom; flags |
| m07 | Hollis keycard (KOable): LOW | none | none | 3 custom; flags |
| m08 | Netherton keycard, 3 locker keys (KOable): LOW | none | none | 9 custom; flags |
| m09 | Noor, Coyote, Sorensen (KOable): LOW | **agent_0x99 unlockDoor: restricted_stacks, restricted_cage (rfid, "nothing opens it"), sorensen_office (password door). No gate. Opened by POST at any time: HIGH** | object plan_cabinet biometric: MED | 7 locked, 13 custom; flags |
| m10 | `alarm_override` on 4 koImmune Nightshade copies (works by being carried; sets override_held client-side): MED | **agent_0x99 unlockDoor: blast_tunnel, security_office, workshop_floor, gallery (all rfid, VM/story-gated). No gate: HIGH**; 5 `unlockable` power_room/core (met only): LOW | none | 18 custom; flags |
| sis01 | Sarah Mitchell keycard (it_security_office), KOable: LOW | none | none | **concludeRequires {}; tasks manual/npc_conversation: HIGH** |
| sis02 | Helen Marsh keycard (battery_hall_1), KOable: LOW | none | none | **concludeRequires {}: HIGH** |
| lab_physical_pentest | no itemsHeld at all (keys are world items) | len unlockDoor secure_area: gate.openFor len splits it to a route room, contents stay gated: LOW. kieran `unlockable` P1 (met only): LOW-MED | none | **concludeRequires {}; 35 tasks almost all manual: HIGH** (scored lab) |
| CA ca00-ca20 (+ defend, annual) | none | ca12 delphine_reception `unlockable` training_room (met only): LOW | none | all tasks custom; conclusion on a client-writable global: MED (owner call) |

Correction to the handover wording: lab_physical_pentest holds no keys in itemsHeld, so P1 does not touch it.

### F9 MED (per-role): an account manager can write to a managed player's game
- app/policies/break_escape/game_policy.rb:3-7: `show?` = owner, admin, or `managing_account_manager?`.
  The write actions delegate to it unchanged (update? :9, unlock? :46, inventory? :50, complete_task? :78,
  skip_task? :82, conclude_mission? :86, unlock_objective? :94, and the others in that file).
- So an account manager in the player's org can POST unlocks, inventory adds and task completions into a
  student's game. `managing_account_manager?` (:272-277) returns true for EVERY player when the host user
  model has no `org_id` (:274).
- Reading a student's game is a fair manager need; writing to it is not. Owner call; the fix is small
  (a `write?` = owner? || admin? used by every mutating action) but touches Hacktivity's role model, so it
  needs per-role tests and an ask before any Hacktivity edit.

## Fix plan

### What "server evidence" can mean (shared by every slice)
Only records the server writes itself, or client claims it already bounds, count:
- `flag`: a flag ref in `submitted_flags` (game.rb flag_submitted?).
- `task`: a completed task whose TYPE the server validates (submit_flags, unlock_room, unlock_object,
  enter_room, collect_items) or a server_completed_only task. Never a custom/manual/npc_conversation task.
- `roomUnlocked` / `objectUnlocked`: unlockedRooms / unlockedObjects.
- `serverGlobal`: a global for which `server_owned_global_name?` is true. Never a plain global.
- `npcKo`: the KO record for that NPC (`npc_ko_record_present?` + `npc_ko_claimable?`). A client claim, but
  bounded to a met KO-able NPC: equal to the honest KO route.
- `signedIn` (signed_in_pcs), `foothold` (gained_footholds), `captured` (se capture record), `fact`
  (deduction_earned_cells; caveat PQ_REVIEW_R2: an npc-route cell is claimable once met), `ops` (opsUsed).
- `holding`: a non-forged item in the server inventory (a trade).
- Combinators: a list means all-of; `{ "anyOf": [...] }` for alternatives.
One pure module, `BreakEscape::ServerEvidence.met?(game, spec)` (lib/ or app/models), used by all slices,
so the vocabulary, the validator rule and the tests live in one place. It reads existing records only, so
no new player_state is stored or synced (delta rule holds).

### Opt-in
Per entry, not a global switch: the key's presence is the opt-in, so missions without it behave exactly as
today (the regression risk is zero for them). The validator gets a rule per key: the reference exists, it is
server-checkable (above), and (for `serverGlobal`) the name is server-owned. An optional scenario-level
`"serverChecks": { "strictGives": true }` makes the validator ERROR (not the server) on any key-like
itemsHeld entry held by a phone, headless or koImmune NPC without `giveRequires`: a lint for audited missions.

### Slices (each: one branch, unit + request tests, live proof per memory "fix claims need live proof")
S1. ServerEvidence module + validator rule, no callers. Unit tests per evidence kind (met/unmet/unknown ref/
    plain global refused as serverGlobal). Risk: none.
S2. F2a: encounter check on the `unlockDoor` mapping path. In `npc_mapping_unlocks_door?` (game.rb:5749)
    require `encounteredNPCs` or `headless_email_npc?`, as validate_npc_unlock does. Keep every mapping
    (load-bearing). Tests: hostile POST /unlock method=npc for an unmet mapping NPC -> 422; met -> 200;
    lab len gated split still routes (record_npc_route_room!). Risk: low; the m09/m10 handler is met in the
    start room; the lab tailgate happens next to len. Live proof: lab tailgate + m10 first door.
S3. F2b: `unlockRequires` on an unlockDoor mapping (ServerEvidence spec). Checked in npc_mapping_unlocks_door?
    for the mapping that names the room (any matching mapping whose spec is met). Adds a key to existing
    mappings, so no eventMapping index moves (still run tools/check_mapping_index_drift.rb). Apply to m09
    (restricted_stacks/cage: `flag`; sorensen_office: owner call, its trigger is the client global
    deck_choice_made, so either a server-checked task or accept) and m10 (blast_tunnel, security_office,
    workshop_floor, gallery: flags where the trigger is flagN_submitted; door_scene/ladder/ghost_call/
    shutter triggers are client globals: per-door audit, accept or move to server evidence). Tests: hostile
    POST before the flag -> 422, after -> 200, for each door; m09/m10 route runs (memory: ink routes before
    hash) and a scripted playtest.
S4. E-GH core: `giveRequires` on an itemsHeld entry, plus `koDrop: true|false` (default true = today).
    Checked in the `npc` branch of validate_item_collectible (games_controller.rb:4137), which covers both the
    named-giver path and the no-giver Priority 3 path; and in `npc_ko_drop_pending_ids` / the room-drop check
    when `koDrop: false`. Tests (from PQ_REVIEW_R1 #1): forged add before evidence -> 422 "Item not found"
    style (no oracle); succeeds after; a same-id copy elsewhere does not bypass; repeat add idempotent; entry
    without the key unchanged (m01 regression); forged KO with koDrop:false drops nothing; a second player's
    POST to the game -> 403 (policy).
S5. E-GH apply, campaign: m03-m06 phone relays get `giveRequires: { "npcKo": <victoria|relay|owen...> }`
    (or `anyOf` with the suspicion beat's server evidence where m05/m06 relay on story beats, per ink audit);
    m10 alarm_override per branch audit. m01/sis01/sis02/m02/m07/m08/m09 holders are KO-able: leave as is
    (policy: shortcut equals the honest KO), unless the owner wants KO-free gives proven. Per mission: validator,
    dungeon graph committed, routes, scripted playtest on Haiku.
S6. P2 core: locked guard in complete_task!/skip_task! for untrusted calls. A task is locked when its aim's
    authored unlockCondition is aimCompleted/aimsCompleted and unmet (server-derivable, unlock_condition_met?),
    or the task is authored `status: locked` and no saved entry is active. Gate unlock_objective! the same
    way for aims with aim conditions (a story-global aim stays client-trusted). Opt-in per scenario
    (`serverChecks.lockedTasks: true`) because some missions complete locked tasks through onComplete chains
    (PQ_REVIEW_R1 #4). Tests: hostile complete of a task in a not-yet-unlocked aim -> 422; trusted path still
    completes; unlock_objective of an aim with unmet aimCompleted -> 422; a mission without the flag behaves
    as today. Plus F8: skip server-owned globals in apply_task_set_globals! (unit test).
S7. P2 evidence: `completeRequires` (ServerEvidence) on manual/custom/npc_conversation tasks, refused for
    untrusted completes when unmet. Apply first to lab_physical_pentest (grab_creds -> captured, use_creds ->
    signedIn, usb_foothold -> serverGlobal/foothold, store_picked -> roomUnlocked, tailgate_in -> route room or
    credit global), then sis01/sis02 (unlock/enter tasks exist; manual tasks may only have client globals:
    accept those). Then set a real concludeRequires in all three. Tests: hostile POST sequence that forges the
    whole lab ending -> refused at the first evidence task; honest playtest still concludes (Haiku scripted,
    plus Sonnet check of any "stuck" claim).
S8. F3: optional `requiresItem` for biometric/bluetooth locks (server inventory holds the sample/device, non-
    forged). Apply to m04 plant_room, m05 data_center, m06 satoshi_signing_case, m09 plan_cabinet after
    checking how each sample item reaches the inventory. Hostile POST test per lock.
S9. F6: optional `grantRequires` on a declared grant (ServerEvidence); lab kp_usb_foothold/kp_cable_foothold
    if those globals are or can be server-written. LOW, last.
S10. F9 (needs owner yes, touches roles): GamePolicy `write?` = owner? || admin?; every mutating action uses it.
    Per-role tests: owner 200, admin 200, managing account manager 403 on each write and 200 on show, other
    player 403, demo user per current rule. Check Hacktivity tests that rely on manager writes first.

### Risk to existing missions
- S1, S4, S7, S8, S9: zero until a scenario adds the key; the risk sits in the per-mission apply steps,
  covered by routes + scripted playtests.
- S2: small global change; the only callers are unlockDoor mappings (m09, m10, lab). Proof on all three.
- S6: opt-in flag, so zero by default; turning it on per mission needs a run of every route that unlocks via
  ink/eventMapping, because a lost unlock POST would now strand a task (the client retries? check before).
- S10: may break Hacktivity manager tooling if any writes on a student's behalf; grep Hacktivity first.

## Left (not done in this pass)
- Per-door evidence audit for m09/m10 (which triggers have server records) and the m05/m06 relay triggers.
- Whether lab tasks read the declared-grant evidence items (F6 severity).
- Hidden takeable world objects (give_item/world-object id pairs): the take is checked only against the room
  being open (games_controller.rb:4116-4136; no `active` check). Not swept for key-like pairs outside the lab
  (the lab has none).
- update_room add_item_to_room! (game.rb:1114) not read in full; it is the KO-drop writer, covered by F5.
- clone_card, wear, dispense, network/*, se/* endpoints were out of scope (they have their own checks).
- Whether the client retries a refused unlock_objective/complete_task (matters for S6 turn-on).

## Status
Complete for tasks 1-3 at the depth above. Code at main 75f59e165. No repo files changed.
