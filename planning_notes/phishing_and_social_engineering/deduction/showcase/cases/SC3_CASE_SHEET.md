# SC3 "Hot Desk": case sheet

Status: **built; review round 1 applied** (2026-12-02); **R3-SC3 door-first rework applied** (2026-12-03, commit
`fd633d05a`; plan `../BLIND_FIXES_R3.md` rev 3, §1). §16 lists every R1 change and §18 every R3 change; where an older
section and §16 or §18 differ, §18, then §16, and the shipped `scenario.json.erb` and inks win (§12 to §15 are already
updated, and §4, §6, §7, §10.1, §11 and §13 carry R3 patches marked "R3"). §18.9 lists the places where the build and
the plan disagree. Source: `../SHOWCASE_PLAN.md` rev 5, §0 and §4;
`../reviews/SHOWCASE_R1.md` (SR1-3, SR1-16, SR1-19, SR1-20, SR5-2, SR5-5, and round 5's fun note on Pike's
hand-over); fixture A (favours, osint forum, `_why` on a clear favour), fixture C (the release and its debrief
note), fixture D (timer, barks, credits). This sheet is the build contract: where it and the plan differ, this
sheet wins, and §15 lists every difference. Shape: `CASE_SHEET_TEMPLATE.md`; depth: `SC1_CASE_SHEET.md`.

Lesson in one line (the debrief's closing line says it): *a favour buys access whoever is asking, and a shared
login means one handle match is never proof: verify first.*

## 1. Identity and scope

| Item | Value |
|---|---|
| Scenario id and folder | `showcase_deduction_favours` → `scenarios/showcase_deduction_favours/` (plan §1) |
| Files | `scenario.json.erb`, `mission.json`, `ink/sc3_*.ink` + compiled `ink/sc3_*.json` |
| Player-facing title | "Hot Desk" (`social.deduction.title`, credits title) |
| Framing | SAFETYNET, find the ENTROPY agents; `verdictNoun` "ENTROPY agent" / "Not an agent"; **no** `guiltyCount` (one guilty, unstated, so count elimination never finishes the case) |
| Features (plan §4, §9 rows) | favours with `unlockFact`, errand `item`, guilt-blind `reward` (route, intel, item) and guilty-only `onBackfire`; `#deduction_favour` and the live `deduction/favour` route; `remove_item` (the server's, from `item`); `deduction_tamper` from a favour; per-cell pickup triggers with `closedBy` and a one-batch recovery; a `#give_item` held item (the guest card); an `osint` route as a second route; a shared handle on an innocent (SO-S16); a one-way release with a `debrief.notes` line; hidden stakes with `twistNote`; light rigidity; nudge off; final call with `requiresAll`; `solvedTask` |
| Cast | 4 suspects, 1 phone handler (HaX); no witness |
| Rooms | 4 |
| Critical path | wait lane 14, check lane 20 to 23, gamble lane 17 (about 22 if it backfires), by the every-confirm rule (§18.5); no lockpick (BF-SC3); target play time 7 min |
| Combat | none: `"disableAttacks": true` |
| Prefixes | every id, global, task and trigger in this case starts `sc3_` or `t_sc3_` |

## 2. Rooms, doors and placements

Tiles are relative to the room, inside the walls (a 10x10 room's floor is x 1 to 8, y 2 to 8). The open-plan floor
is the hub with one door on each of three sides; every other room has one door. No side holds two rooms.

| Room id | `type` | Size | `door_sign` | Lock | `connections` |
|---|---|---|---|---|---|
| `sc3_floor` (start) | `room_qdc_open` (open-plan desk banks) | 10x10 | "Open-plan floor" | none | `north: sc3_pod`, `south: sc3_lockers`, `east: sc3_it_cupboard` |
| `sc3_pod` | `room_meeting` | 10x10 | "Meeting pod" | none | `south: sc3_floor` |
| `sc3_lockers` | `room_hq_break` (staff room with lockers) | 10x10 | "Locker room: members only" | `"locked": true, "lockType": "pin", "requires": "4417"` | `north: sc3_floor` |
| `sc3_it_cupboard` | `room_it` (map file `room_IT.json`) | 10x10 | "IT cupboard: staff only" | `"locked": true, "lockType": "rfid", "requires": "sc3_it_card"` | `west: sc3_floor` |

`startRoom: "sc3_floor"`, `startPosition: { "x": 6, "y": 7 }`.

Placements (every object and person NPC carries this `position`; HaX has none). Tiles were read from the maps'
wall and object layers (`public/break_escape/assets/rooms/room_qdc_open.json`, `room_meeting.json`,
`room_hq_break.json`, `room_IT.json`); the door-corner tiles (1,2), (8,2), (1,8), (8,8) and the east door's
(8,2)-(8,3) stay clear.

| Room | Thing (id) | Position |
|---|---|---|
| floor | floor plan `sc3_floor_plan` (wall) | 6, 2 |
| floor | noticeboard `sc3_noticeboard` (wall) | 4, 2 |
| floor | members' PC `sc3_members_pc` | 1, 3 |
| floor | reception drawer `sc3_reception_drawer` | 8, 4 |
| floor | post shelf `sc3_post_shelf` | 8, 6 |
| floor | corner desk pedestal `sc3_corner_pedestal` | 2, 8 |
| floor | Wren Halloway `sc3_manager` (behind reception) | 7, 3 |
| floor | Dario Pike `sc3_developer` (desk 7) | 4, 5 |
| floor | Mabel Osei `sc3_bookkeeper` (desk 4) | 1, 5 |
| floor | Ezra Lunt `sc3_courier` (corner desk) | 3, 8 |
| pod | case file `sc3_case_file` (HaX's laptop, on the table; SC1's tile in the same map) | 4, 4 |
| lockers | locker 3 `sc3_locker_3` | 5, 3 |
| lockers | lost property box `sc3_lost_property` | 5, 6 |
| it_cupboard | forum admin console `sc3_admin_console` | 5, 6 |
| it_cupboard | master key `sc3_master_key` (on the hook) | 6, 4 |

Check (data agent; a check, not a decision): render each room once and confirm every listed tile is reachable and
not under furniture. A blocked tile moves to the nearest free floor tile **in the same room**; record it in the
handover. Run `python3 scripts/check_door_alignment.py` and `python3 scripts/predict_door_sides.py` on the `.erb`.

### 2.1 Objects in full

`takeable` is `false` unless stated. Only `sc3_floor_plan` has `triggerOnInteract`.

- **`sc3_floor_plan`**: `"type": "notes"`, `"sprite": "lw_evac_plan1"`, `"name": "Floor plan"`, `"readable": false`,
  `"observations": "The co-working floor plan, with every member's desk marked."`, `"triggerOnInteract"`:
  `[ { "type": "hint", "title": "Quayside Works floor plan", "message": "Hot desks beside the post shelf: reception (W. Halloway), desk 7 (D. Pike), desk 4 (M. Osei). Far side, by the window: the corner desk (E. Lunt)." }, { "type": "grant_facts", "facts": ["sc3_manager_desk", "sc3_developer_desk", "sc3_bookkeeper_desk", "sc3_courier_desk"], "place": "the floor plan on the wall" } ]`.
  No `contents`, no `minigameData`, not takeable, not locked: DL25 and DL26 quiet (SC1's keypad-log shape). This
  batch is the **one neutral event** that opens both favour asks (P-e).
- **`sc3_noticeboard`**: `"type": "notes"`, `"sprite": "notice_board1"`, `"name": "Noticeboard"`, `"readable": true`,
  `"observations": "A cork noticeboard by the door."`, `"text": "QUAYSIDE WORKS: HOUSE RULES\n1. Parcels are booked in at reception and wait on the post shelf.\n2. Lost property goes to the locker room. Any member can give you the door code.\n3. The members' forum is open on the members' PC.\n4. The IT cupboard is staff only."`. Not takeable. Grants nothing and gives **no code**.
- **`sc3_members_pc`**: `"type": "osint-workstation"`, `"name": "Members' PC"`, `"observations": "A shared PC, open on the members' forum."`, `"minigameData": { "siteIds": ["sc3_board_public"], "start": "sc3_board_public.board" }`.
- **`sc3_reception_drawer`**: `"type": "safe"`, `"sprite": "exec_desk_drawer1"`, `"name": "Reception drawer"`,
  `"locked": true, "lockType": "key", "requires": "sc3_master_lock", "keyPins": [40, 55, 30, 50], "difficulty": "easy"`,
  `"observations": "The reception desk's drawer. Locked."`, `"contents"`: one note **`sc3_parcel_book`**:
  `"type": "notes"`, `"name": "Parcel book"`, `"takeable": true, "readable": true` (SR5-2),
  `"text": "Parcel book, this week.\nMon: two boxes for desk 4. Signed M. Osei.\nTue: one small parcel, no sender, held for 'shelf_life'. Signed D. Pike.\nWed: outgoing van run. Signed E. Lunt.\nThu: stationery for reception. Signed W. Halloway."`,
  and `"textVariants"` (P-k; at most one is ever true, since there is one tamper):
  `[ { "condition": "globalVars.deduction_faded_sc3_manager_parcel", "value": <A> }, { "condition": "globalVars.deduction_faded_sc3_developer_parcel", "value": <B> }, { "condition": "globalVars.deduction_faded_sc3_courier_parcel", "value": <C> } ]`,
  where A is the default text with the Thu line replaced by `Thu: (the page is torn out here)`, B the same with the
  Tue line, C with the Wed line; every other line unchanged.
- **`sc3_post_shelf`**: `"type": "notes"`, `"sprite": "lw_pigeonholes3"`, `"name": "Post shelf"`, `"readable": false`,
  `"observations": "Pigeonholes, and a shelf for parcels waiting to be collected. Empty today."`. Grants nothing.
- **`sc3_corner_pedestal`**: `"type": "safe"`, `"sprite": "component_drawers1"`, `"name": "Corner desk pedestal"`, the
  **same lock fields** as the drawer, `"observations": "A pedestal under the corner desk. A scanner cable trails out of the top drawer. Locked."`,
  `"contents"`: one note **`sc3_lunt_scanner`**: `"type": "notes"`, `"name": "Handheld scanner, docked"`,
  `"takeable": true, "readable": true`,
  `"text": "Courier scanner, this week's signatures.\nMon 10:12 desk 4, two boxes: M. Osei.\nTue 16:40 post shelf, one parcel for 'shelf_life': D. Pike.\nWed 09:05 van run out: E. Lunt.\nThu 11:30 reception, stationery: W. Halloway."`. No variants (it is the recovery).
- **`sc3_case_file`**: `"type": "case-file"`, `"name": "HaX's laptop"`, `"observations": "HaX's laptop, open on the case file. The call is made here."`, `"minigameData": { "mode": "deduction", "allowSubmit": true }`. No top-level `mode` (DL20b).
- **`sc3_locker_3`**: `"type": "safe"`, `"sprite": "hq_locker_a1"`, `"name": "Locker 3"`, `"locked": false`,
  `"observations": "Locker 3. The latch never caught."`, `"contents"`: **`sc3_charger_box`**: `"type": "m09_box_taped1"`,
  `"name": "Taped box"`, `"takeable": true`, `"observations": "A small box, taped shut. Heavier than a charger."`,
  `"onPickup": { "setVariable": { "sc3_has_charger_box": true } }` (`inventory.js:672-690`).
- **`sc3_lost_property`**: `"type": "safe"`, `"sprite": "m10_kit_crate1"`, `"name": "Lost property box"`, `"locked": false`,
  `"observations": "A crate of odd gloves, chargers and keycards."`, `"contents"`: **`sc3_spare_keycard`**:
  `"type": "id_badge"`, `"name": "Spare keycard"`, `"takeable": true`, `"observations": "A spare member keycard, tagged 'Reception: return me'."`,
  `"onPickup": { "setVariable": { "sc3_has_spare_keycard": true } }`.
- **`sc3_admin_console`**: `"type": "osint-workstation"`, `"name": "Forum admin console"`, `"observations": "The members' forum, logged in as admin."`, `"minigameData": { "siteIds": ["sc3_board_admin"], "start": "sc3_board_admin.sources" }`.
- **`sc3_master_key`**: `"type": "key"`, `"id": "sc3_master_key"`, `"name": "Master key"`, `"takeable": true`,
  `"opens_lock": "sc3_master_lock"`, `"keyPins": [40, 55, 30, 50]`, `"observations": "The building's master key, from a hook marked 'Drawers'."`.

The only locks: the locker-room door (PIN), the IT cupboard door (RFID), the reception drawer and the corner
pedestal. **BF-SC3 (§17):** the drawer takes the master key; the pedestal has its own lock (`sc3_pedestal_lock`) and Ezra Lunt carries the only key. There is no start lockpick. Locker 3 and lost property are unlocked.

**`social.osint`** (fixture A's shape, `test_social_deduction_a/scenario.json.erb:702-726`):

```json
"osint": {
  "title": "Members' forum",
  "sites": [
    { "id": "sc3_board_public", "name": "Quayside Works members' board", "url": "members.quaysideworks.example",
      "type": "company-site", "logo": false,
      "pages": [ { "id": "board", "title": "Members' board", "path": "/board", "blocks": [
        { "id": "pub_head", "kind": "heading", "text": "Noticeboard" },
        { "id": "pub_post_1", "kind": "post", "author": "sc3_handle_shelf_life", "date": "Monday", "text": "Collection Tuesday, usual shelf. Small box." },
        { "id": "pub_post_2", "kind": "post", "author": "sc3_handle_shelf_life", "date": "Thursday last week", "text": "Thanks all. Same again next week." },
        { "id": "pub_post_3", "kind": "post", "author": "sc3_courier", "date": "Tuesday", "text": "Van runs at 9 and 4. Leave outgoing parcels on the corner desk." },
        { "id": "pub_lunt_sig", "kind": "field", "label": "Posted by", "value": "Ezra Lunt, his own account", "fact": "sc3_courier_handle" }
      ] } ] },
    { "id": "sc3_board_admin", "name": "Members' board: admin", "url": "admin.quaysideworks.example",
      "type": "company-site", "logo": false,
      "pages": [ { "id": "sources", "title": "Post sources", "path": "/admin/sources", "blocks": [
        { "id": "adm_head", "kind": "heading", "text": "Where each post came from" },
        { "id": "adm_note", "text": "Admin view. Each post shows the login and the desk it came from. A shared login could be anyone at that desk." },
        { "id": "adm_post_1", "kind": "post", "author": "sc3_handle_shelf_life", "date": "Monday", "text": "Collection Tuesday, usual shelf. Small box." },
        { "id": "adm_src_front", "kind": "field", "label": "Posted from", "value": "Front desk account (shared login, run by W. Halloway)", "fact": "sc3_manager_handle" },
        { "id": "adm_post_2", "kind": "post", "author": "sc3_handle_shelf_life", "date": "Thursday last week", "text": "Thanks all. Same again next week." },
        { "id": "adm_src_desk7", "kind": "field", "label": "Posted from", "value": "Desk 7 (D. Pike)", "fact": "sc3_developer_handle" },
        { "id": "adm_post_3", "kind": "post", "author": "sc3_bookkeeper", "date": "Wednesday", "text": "October invoices are out. Pay by Friday, please." },
        { "id": "adm_src_osei", "kind": "field", "label": "Posted from", "value": "M. Osei's own account, desk 4. No other handle.", "fact": "sc3_bookkeeper_handle" },
        { "id": "adm_post_4", "kind": "post", "author": "sc3_courier", "date": "Tuesday", "text": "Van runs at 9 and 4. Leave outgoing parcels on the corner desk." },
        { "id": "adm_src_lunt", "kind": "field", "label": "Posted from", "value": "E. Lunt's own account, corner desk. No other handle.", "fact": "sc3_courier_handle" }
      ] } ] }
  ]
}
```

A block's fact is noted when the player selects it (`osint-browser-minigame.js:903-915`); each selection is one
interaction. Declare `"se_osint_state": {}` (README :3151).

## 3. NPC records

Person NPCs: `npcType: "person"`, `spriteSheet`, `spriteTalk: "assets/characters/<sheet>_talk.png"`,
`spriteVisemes: "assets/characters/<sheet>_visemes.png"`, `storyPath: "scenarios/showcase_deduction_favours/ink/<id>.json"`,
`currentKnot: "start"`. All four sheets have walk, talk, viseme and headshot files
(`public/break_escape/assets/characters/`); none is a starter sprite. No `voice` records (TTS is later).

| Id | `displayName` | `social.people` role | Room | `spriteSheet` |
|---|---|---|---|---|
| `sc3_manager` | Wren Halloway | Community manager | floor | `gwen_pritchard` |
| `sc3_developer` | Dario Pike | Freelance developer | floor | `jesse_tran` |
| `sc3_bookkeeper` | Mabel Osei | Bookkeeper | floor | `ama_owusu` |
| `sc3_courier` | Ezra Lunt | Courier, rents the corner desk | floor | `kieran_doyle` |
| `sc3_hax` | HaX | Your handler | phone | avatar only |

`social.people` also holds `{ "id": "sc3_handle_shelf_life", "name": "shelf_life", "role": "Forum handle" }` (the
osint post author, as fixture A's `a_handle_antiquarius`). Order: the four suspects, HaX, the handle.

- **`sc3_manager`** has `"itemsHeld": [ { "type": "keycard", "id": "sc3_guest_card", "name": "Guest card", "takeable": true, "opens_lock": "sc3_it_card", "observations": "A guest keycard on a Quayside Works lanyard. Opens the staff doors." } ]` (m01's keycard shape, `m01_first_contact/scenario.json.erb:1852-1858`).
- **`sc3_courier`** has `"eventMappings"`:
  `[ { "eventPattern": "global_variable_changed:sc3_lunt_leaving", "condition": "value === true && !globalVars.sc3_courier_released && !globalVars.deduction_closed", "onceOnly": true, "bark": "Van's due at the gate soon. Shout if you need me before I go.", "barkDelay": 1500 }, { "eventPattern": "global_variable_changed:sc3_courier_released", "condition": "value === true", "cooldown": 0, "setVisible": false }, { "eventPattern": "room_entered:sc3_floor", "condition": "globalVars.sc3_courier_released === true", "cooldown": 0, "setVisible": false } ]`
  (fixture D's bark shape, `test_social_deduction_d/scenario.json.erb:698-720`; hide with `setVisible`, never
  `#remove_npc`, README :3027; the third mapping re-hides him after a reload).
- **`sc3_hax`**: `"npcType": "phone"`, `"avatar": "assets/characters/agent_hax_v2_headshot.png"`, `"phoneId": "player_phone"`,
  `"timedConversation": { "delay": 1000, "waitForEvent": "game_loaded", "targetKnot": "start", "skipIfGlobal": "sc3_briefed", "setGlobalOnStart": "sc3_briefed" }`
  (fixture A's handler). No `spriteSheet`, no `unlockable`, no `eventMappings`.
- **No `social.characters`** entry for anyone (P-a: no suspect carries an influence block; there is no witness).

Top level: `"player": { "id": "player", "displayName": "Day member", "spriteSheet": "female_hacker_hood_v2" }`;
`"narrator": { "id": "narrator", "skipTextValidation": true }`; `"show_scenario_brief": "once"`;
`"disableAttacks": true`; `"startItemsInInventory"`: `{ "type": "phone", "name": "Your phone", "takeable": true, "phoneId": "player_phone", "npcIds": ["sc3_hax"], "observations": "HaX is on speed dial." }` (**BF-SC3: the start lockpick is removed**; see §17).

## 4. The `social.deduction` block

Key order as fixture B. Every `text` and `label` here is final.

```json
"deduction": {
  "title": "Hot Desk",
  "verdictNoun": { "guilty": "ENTROPY agent", "clear": "Not an agent" },
  "suspects": ["sc3_manager", "sc3_developer", "sc3_bookkeeper", "sc3_courier"],
  "slots": [
    { "id": "desk",   "label": "Where they sit",  "perSuspect": "exactlyOne" },
    { "id": "handle", "label": "How they post",   "perSuspect": "exactlyOne" },
    { "id": "parcel", "label": "The drop parcel", "perSuspect": "exactlyOne" }
  ],
  "clues": {
    "near_shelf":  { "slot": "desk",   "label": "near the post shelf",        "count": 3, "clause": "near the post shelf" },
    "far_side":    { "slot": "desk",   "label": "on the far side",            "count": 1 },
    "drop_handle": { "slot": "handle", "label": "posts as the drop handle",   "count": 2, "clause": "posts as the drop handle" },
    "own_name":    { "slot": "handle", "label": "posts under own name",       "count": 2 },
    "signed_drop": { "slot": "parcel", "label": "signed for the drop parcel", "count": 2, "clause": "signed for the drop parcel" },
    "no_drop":     { "slot": "parcel", "label": "never signed for it",        "count": 2 }
  },
  "profiles": [
    {
      "id": "collector",
      "label": "Collector",
      "text": "Sits near the post shelf, posts as the drop handle, and signed for the drop parcel.",
      "parts": { "join": "all", "items": ["Sits near the post shelf", "posts as the drop handle", "signed for the drop parcel"] },
      "rule": { "all": [ { "has": "near_shelf" }, { "has": "drop_handle" }, { "has": "signed_drop" } ] }
    }
  ],
  "solution": { "sc3_manager": null, "sc3_developer": "collector", "sc3_bookkeeper": null, "sc3_courier": null },
  "brief": { "source": "scenario_brief" },
  "verdicts": {
    "allowed": ["final"],
    "when": "final",
    "reveal": "end",
    "finalCall": { "requiresAll": true, "requireGlobal": "sc3_parcel_record_seen" }
  },
  "stakes": {
    "rigidity": "light",
    "disclosure": "hidden",
    "twistNote": "A favour for the wrong member cost you two pages of the parcel book.",
    "onRightGuilty": [],
    "onWrongGuilty": [],
    "onMissedGuilty": [],
    "onRightClear": [],
    "solvedTask": "sc3_case_solved",
    "onClose": [
      { "type": "complete_task", "taskId": "sc3_case_closed" },
      { "type": "set_global", "key": "sc3_ending", "value": true }
    ],
    "retry": 0
  },
  "closeHint": "Every member is marked. Make the call on HaX's laptop in the meeting pod.",
  "closeRoute": "How this case closes: the final call on HaX's laptop in the meeting pod, once you've seen who signed for the parcel. Mark every member first; anyone you mark Not an agent is cleared.",
  "nudge": false,
  "favours": {
    "sc3_manager": {
      "unlockFact": "sc3_manager_desk",
      "room": "sc3_lockers",
      "item": "sc3_spare_keycard",
      "reward": [ { "type": "grant_fact", "fact": "sc3_manager_tip" } ],
      "debriefLine": "You returned Wren Halloway's spare keycard before clearing her. This time it was only a keycard.",
      "_why": "No onBackfire: Halloway is clear, and the debrief lists favours for guilty suspects only. Same shape as Pike's otherwise (KA-R3-4, fixture A's Delacroix). Her guest card is a held item given in her hand-over ink (SR1-20)."
    },
    "sc3_developer": {
      "unlockFact": "sc3_developer_desk",
      "room": "sc3_lockers",
      "item": "sc3_charger_box",
      "reward": [
        { "type": "unlock_door", "room_id": "sc3_it_cupboard" },
        { "type": "grant_fact", "fact": "sc3_developer_tip" }
      ],
      "onBackfire": [
        { "type": "set_global", "key": "sc3_drop_away", "value": true },
        { "type": "deduction_tamper", "facts": ["sc3_manager_parcel", "sc3_bookkeeper_parcel", "sc3_developer_parcel", "sc3_courier_parcel"],
          "text": "A page is torn from the parcel book.",
          "emptyText": "Someone has been at the parcel book, but you'd already read every page." },
        { "type": "deduction_tamper", "facts": ["sc3_manager_parcel", "sc3_bookkeeper_parcel", "sc3_developer_parcel", "sc3_courier_parcel"],
          "text": "A second page is gone as well." }
      ],
      "debriefLine": "You fetched Dario Pike's taped box before clearing him. It was the drop parcel, and it left the building with him."
    }
  },
  "strings": {
    "stakesHidden": "The stakes are not known. HaX will tell you what each name meant once the call is made.",
    "notesHow": "Once you've seen who signed for the parcel, make the call on HaX's laptop. He won't act on a name without it.",
    "finalConfirm": "This closes the case. HaX will act on every name you give.",
    "favourNoLine": "You helped <name> before checking them, and the drop got a hand."
  },
  "debrief": {
    "closingLine": "The drop handle posted from desk 7 and from the front desk's shared login, and two members signed for the parcel. A shared login names an account, not a person: one match was never proof, only all three together. And a favour buys access whoever is asking: the reward told you nothing about who asked.",
    "notes": [
      { "suspect": "sc3_courier",    "condition": "globalVars.sc3_courier_released", "text": "Letting Ezra Lunt leave was not clearing him. The floor plan did that: his desk is nowhere near the post shelf." },
      { "suspect": "sc3_manager",    "condition": "globalVars.deduction_outcome_sc3_manager === 'wrong_guilty'",    "text": "Wren Halloway runs the shared front desk login, so its posts name the account, not her. The parcel book shows she never signed for the drop." },
      { "suspect": "sc3_bookkeeper", "condition": "globalVars.deduction_outcome_sc3_bookkeeper === 'wrong_guilty'", "text": "Mabel Osei sits by the shelf and signed the drop parcel in, but she posts only under her own name. Two out of three is not the profile." },
      { "suspect": "sc3_courier",    "condition": "globalVars.deduction_outcome_sc3_courier === 'wrong_guilty'",    "text": "Ezra Lunt carries parcels for a living, but his desk is on the far side and he never signed for the drop." }
    ]
  }
}
```

Notes for the data agent:
- **R3:** the debrief notes below are the R1 list; the R3 additions and rewordings (Pike's "Handing it over" line and
  the "in your bag" note, Wren's three notes) are in §18.8.
- `strings`: only these four (R3: `stakesHidden`, `notesHow`, `finalConfirm`, `favourNoLine`; `noBlameAllRight` went
  in BF-SC3), all in `OVERRIDABLE_KEYS` (`deduction-strings.js:14-17`); `stakesHidden` begins with the engine text
  (`deduction.rb:2709-2713`); `notesHow` is required by DL43 once `finalCall.requireGlobal` is set
  (`deduction.rb:3623-3629`); `favourNoLine` keeps `<name>`.
- **No `remove_item` in either `reward`**: the server adds it from `item` before the reward
  (`deduction_case.rb:480`); listing it again would run it twice (§15).
- `deduction_tamper` takes `text`, not `tamperText` (`apply-actions.js:735`, `deduction-runtime.js:987-1005`), and
  fades the first listed cell neither held nor faded. Pike's cells are earned **before** his reward runs
  (`deduction_case.rb:475-482`) and the client reconciles before the effect (`deduction-runtime.js:925`), so
  `sc3_developer_parcel` is always saved, never faded. **R3 (§18.7):** the fades are Halloway's (Thu) then Osei's (Mon)
  when Halloway's cell is not held, and Osei's (Mon) then Lunt's (Wed) when it is; with all held, `emptyText` shows.
- No `guiltyCount`, `markedLabel`, `escalation`, `allowEarly`, `tamperText`, `commandBoard`,
  `stakes.suspects` or `scoreLine`. Rigidity `light` is what DL9(a) derives (favour lists do not count,
  `deduction.rb:2724-2735`; SR1-16); hidden needs `twistNote` and no `briefText` (`:2811-2814`). **R3 adds an
  `onEarn` block** (§18.2): `sc3_manager_desk` and `sc3_developer_desk` each set `sc3_<role>_offer` and `sc3_offer_open`
  on the server.
- `social.intelFacts`: §5, plus the two tips `sc3_manager_tip` and `sc3_developer_tip`, each
  `{ "text": "Parcels are booked in the reception drawer. The master key for the drawers hangs in the IT cupboard.", "label": "<Halloway|Pike>: a tip about the parcel book", "subject": "<asker id>", "source": "<asker id>" }`
  with no `deduction` block (plain intel, fixture A's `a_marsh_tip`, `:875-880`).

## 5. Cells and routes

Cell ids are `sc3_<role>_<slot>` (P-i). Each fact has `text`, `label`, `subject` (the suspect), `source` and
`deduction: { suspect, clue, routes }`. The engine adds a favour route to every cell of Halloway and Pike
(`deduction.rb:148-152`): a favour grants **all** that suspect's cells (`deduction_case.rb:463-476`).

| Fact id | Clue | `label` | `text` | `source` | Routes (kind, id, room, place, `closedBy`) |
|---|---|---|---|---|---|
| `sc3_manager_desk` | `near_shelf` | Halloway: at reception, by the post shelf | The floor plan puts Wren Halloway at reception, beside the post shelf. | `sc3_floor_plan` | object `sc3_floor_plan` (floor), "the floor plan on the wall" |
| `sc3_developer_desk` | `near_shelf` | Pike: desk 7, by the post shelf | The floor plan puts Dario Pike at desk 7, beside the post shelf. | `sc3_floor_plan` | same |
| `sc3_bookkeeper_desk` | `near_shelf` | Osei: desk 4, by the post shelf | The floor plan puts Mabel Osei at desk 4, beside the post shelf. | `sc3_floor_plan` | same |
| `sc3_courier_desk` | `far_side` | Lunt: the corner desk, far side | The floor plan puts Ezra Lunt at the corner desk on the far side, by the window. | `sc3_floor_plan` | same |
| `sc3_manager_handle` | `drop_handle` | Halloway: her front desk login posts as the drop handle | The drop handle shelf_life posted from the front desk's shared login, which Wren Halloway runs. | `sc3_admin_console` | osint `sc3_board_admin`, `"room": "sc3_it_cupboard"` |
| `sc3_developer_handle` | `drop_handle` | Pike: desk 7 posts as the drop handle | The drop handle shelf_life posted from desk 7, Dario Pike's desk. | `sc3_admin_console` | osint `sc3_board_admin`, `"room": "sc3_it_cupboard"` |
| `sc3_bookkeeper_handle` | `own_name` | Osei: posts under her own name | Mabel Osei posts on the forum only under her own name. | `sc3_admin_console` | osint `sc3_board_admin`, `"room": "sc3_it_cupboard"` |
| `sc3_courier_handle` | `own_name` | Lunt: posts under his own name | Ezra Lunt posts on the forum only under his own name. | `sc3_members_pc` | osint `sc3_board_public`, `"room": "sc3_floor"`; osint `sc3_board_admin`, `"room": "sc3_it_cupboard"` |
| `sc3_manager_parcel` | `no_drop` | Halloway: never signed for it | The parcel book shows Wren Halloway never signed for the drop parcel. | `sc3_reception_drawer` | trigger `t_sc3_book_manager`, "the parcel book in the reception drawer", `closedBy: "deduction_faded_sc3_manager_parcel"`; trigger `t_sc3_scanner`, "the scanner in the corner desk pedestal" |
| `sc3_developer_parcel` | `signed_drop` | Pike: signed for the drop parcel | Dario Pike signed for the drop parcel on Tuesday. | `sc3_reception_drawer` | trigger `t_sc3_book_developer`, same place, `closedBy: "deduction_faded_sc3_developer_parcel"`; trigger `t_sc3_scanner` |
| `sc3_bookkeeper_parcel` | `no_drop` | Osei: never signed for it | The parcel book shows Mabel Osei never signed for the drop parcel. | `sc3_reception_drawer` | trigger `t_sc3_book_bookkeeper`, same place (no `closedBy`: in no list); trigger `t_sc3_scanner` |
| `sc3_courier_parcel` | `no_drop` | Lunt: never signed for it | The parcel book shows Ezra Lunt never signed for the drop parcel. | `sc3_reception_drawer` | trigger `t_sc3_book_courier`, same place, `closedBy: "deduction_faded_sc3_courier_parcel"`; trigger `t_sc3_scanner` |

Route shapes: `{ "via": "object", "id": "sc3_floor_plan", "place": "the floor plan on the wall" }`;
`{ "via": "osint", "id": "sc3_board_admin", "room": "sc3_it_cupboard" }` (fixture A :806);
`{ "via": "trigger", "id": "t_sc3_book_manager", "place": "the parcel book in the reception drawer", "closedBy": "deduction_faded_sc3_manager_parcel" }`;
`{ "via": "trigger", "id": "t_sc3_scanner", "place": "the scanner in the corner desk pedestal" }`.

§0.6 ticks: no trigger route listens on a global, so SR5-1's declared `room` is not needed (every trigger route is
a pickup placed through `where.itemId`, `deduction.rb:2101-2112`); the osint routes declare `room` (they are placed
only by it, `deduction_routes.rb:199`); every `object` and `trigger` route has `place` (DL18); the clue notes in
`contents` are `takeable` and `readable` with `text` (SR5-2); the three listed cells each have `closedBy`, a
per-cell trigger with a fade condition and a declared `deduction_faded_<cell>` false (DL7, SR4-3); the recovery
(the scanner) is one batch with no `closedBy`.

**DL32 shipped-text rule.** No object name or observation, item name, trigger or timer message, bark, credits line
or closing card names a member (first name, surname or id). Initials appear only in the floor plan's
`triggerOnInteract` hint, note `text` and osint values, which DL32 does not read (SC1 §5). Debrief texts may name
members (fixture B's notes do).

## 6. Triggers and timers

`item_picked_up:<type>` carries `itemId` (`interactions.js:2181-2187`, `container-minigame.js:2578`). `once` is the
default (true) everywhere. A trigger whose condition fails is not used up (`scenario-triggers.js:110-116`).

| Id | `on` | `where` | `condition` | Actions |
|---|---|---|---|---|
| `t_sc3_book_manager` | `item_picked_up:notes` | `{ "itemId": "sc3_parcel_book" }` | `!globalVars.deduction_faded_sc3_manager_parcel` | `grant_facts ["sc3_manager_parcel"]`, place "the parcel book in the reception drawer" |
| `t_sc3_book_developer` | `item_picked_up:notes` | `{ "itemId": "sc3_parcel_book" }` | `!globalVars.deduction_faded_sc3_developer_parcel` | `grant_facts ["sc3_developer_parcel"]`, same place |
| `t_sc3_book_bookkeeper` | `item_picked_up:notes` | `{ "itemId": "sc3_parcel_book" }` | none | `grant_facts ["sc3_bookkeeper_parcel"]`, same place |
| `t_sc3_book_courier` | `item_picked_up:notes` | `{ "itemId": "sc3_parcel_book" }` | `!globalVars.deduction_faded_sc3_courier_parcel` | `grant_facts ["sc3_courier_parcel"]`, same place |
| `t_sc3_scanner` | `item_picked_up:notes` | `{ "itemId": "sc3_lunt_scanner" }` | none | `grant_facts ["sc3_manager_parcel", "sc3_developer_parcel", "sc3_bookkeeper_parcel", "sc3_courier_parcel"]`, place "the scanner in the corner desk pedestal" |

The book gives up to four one-clue toasts with its place: the cost of the per-cell rule (§0.6), accepted.

**R3 triggers** (all top level, `once`; §18.1 and §18.2). Five new rows beside the five above:

| Id | `on` | `where` | `condition` | Actions |
|---|---|---|---|---|
| `t_sc3_cupboard_tried` | `door_unlock_failed` | `{ "connectedRoom": "sc3_it_cupboard" }` | none | `set_global sc3_cupboard_tried true` |
| `t_sc3_ask_manager` | `global_variable_changed:sc3_cupboard_tried` | `{ "value": true }` | `globalVars.sc3_manager_offer === true && !globalVars.deduction_closed` | `set_global sc3_manager_asked true` |
| `t_sc3_ask_developer` | `global_variable_changed:sc3_cupboard_tried` | `{ "value": true }` | `globalVars.sc3_developer_offer === true && !globalVars.deduction_closed` | `set_global sc3_developer_asked true` |
| `t_sc3_record_book` | `item_picked_up:notes` | `{ "itemId": "sc3_parcel_book" }` | none | `set_global sc3_parcel_record_seen true` |
| `t_sc3_record_scanner` | `item_picked_up:notes` | `{ "itemId": "sc3_lunt_scanner" }` | none | `set_global sc3_parcel_record_seen true` |

The record triggers have no condition, so a torn book still counts. The grant triggers above are untouched.

`timers` (R3: three entries, all `cancelOnGlobal: "deduction_closed"`, all started by the door, §18.3):
`sc3_it_pass_timer` (`startOnGlobal: sc3_cupboard_tried`, `delayMs` `<%= sc3_pass_wait_ms %>` = 120000, gives the
`sc3_it_pass` keycard), `sc3_it_pass_notice` (same start, `sc3_pass_wait_ms + 500` = 120500, sets `sc3_it_pass_sent`),
and `sc3_van_timer` (`startOnGlobal: sc3_cupboard_tried`, `delayMs` 240000, sets `sc3_lunt_leaving`). The one number to
flip for the wait is the ERB local `sc3_pass_wait_ms` at the top of `scenario.json.erb` (Q4); HaX's door line says "two
minutes", so keep it at 120000 unless that line changes. Lunt's bark on `sc3_lunt_leaving` is his `eventMappings` entry
(§3); the timer itself shows nothing.

## 7. Declared globals (`globalVariables`)

- Intel (14, `false`): `se_intel_<fact>` for the twelve cells of §5 and the two tips.
- Case, server-written: `deduction_closed` false; `deduction_verdict_<s>` "" ×4; `deduction_outcome_<s>` "" ×4;
  `deduction_favour_sc3_manager` false, `deduction_favour_sc3_developer` false (DL13, `deduction.rb:504`);
  `deduction_solved` false, `deduction_wrong_calls` 0, `deduction_missed` 0 (the music conditions read them).
  No `deduction_decidable_*` (nudge off). No `mission_failed` (no `fail_mission`).
- Fades: `deduction_faded_sc3_manager_parcel`, `deduction_faded_sc3_developer_parcel`,
  `deduction_faded_sc3_courier_parcel` (false).
- Story: `sc3_briefed`, `sc3_manager_asked`, `sc3_developer_asked`, `sc3_keycard_returned`,
  `sc3_has_spare_keycard`, `sc3_has_charger_box`, `sc3_lunt_leaving`, `sc3_courier_released`, `sc3_drop_away`
  (written only by the server's `onBackfire`; DL33), `sc3_ending` (only `onClose`): all false.
- **R3 (§18.2):** `sc3_hax_cupboard_asked` is gone. New, all declared `false`: `sc3_cupboard_tried`,
  `sc3_manager_offer`, `sc3_developer_offer`, `sc3_offer_open`, `sc3_osei_week_told`, `sc3_manager_checked_at_favour`,
  `sc3_parcel_record_seen`. The two `_offer` globals and `sc3_offer_open` are written by the server's `onEarn` (§18.2),
  `sc3_cupboard_tried` by the door trigger, `sc3_parcel_record_seen` by the two record triggers, and the other two by ink
  tags. Ink declares the ones it reads as "Synced scenario global" VARs (§18.2).
- OSINT: `se_osint_state` `{}`.

## 8. The board object

One board: `sc3_case_file` in the meeting pod (§2.1), `"minigameData": { "mode": "deduction", "allowSubmit": true }`;
the only final-call route, disabled until every member is marked (`finalCall.requiresAll`). HaX's ink opens the same
board for viewing with `#trigger_minigame:case-file|mode=deduction` (never `allowSubmit`, DL24).

## 9. Objectives, credits and ending

```json
{ "aimId": "sc3_case", "title": "Hot Desk",
  "description": "Find the member working ENTROPY's dead drop, then make the call on HaX's laptop in the meeting pod.",
  "status": "active", "order": 0, "missionConclusion": true,
  "conclusionScreen": { "type": "bond_visualiser", "bondVisualiserOpts": { "headerText": "CASE CLOSED" } },
  "tasks": [
    { "taskId": "sc3_case_solved", "title": "Name the agent, and only the agent", "type": "manual", "status": "active" },
    { "taskId": "sc3_case_closed", "title": "Make the call", "type": "manual", "status": "active" } ] }
```

Finish concludes in the ordinary way (no §0.4 pattern), as SC1. `onClose` sets `sc3_ending`, which the music
entries key on. No optional task. The header is neutral, because a wrong call can end here.
`creditsOverlay: { "ticker": ["CASE CLOSED", "QUAYSIDE WORKS"] }`.

`music.events` (fixture D's shape, `test_social_deduction_d/scenario.json.erb:89-160`), both on
`"trigger": "global_variable_changed:sc3_ending"`, with `autoStop`, `disableClose`, `fade` all true:

1. **Solved**: `"condition": "globalVars.deduction_solved"`, `"playlist": "victory"`, `"outcome": "contained"`,
   `"headerText": "CASE CLOSED"`, `closingCard.lines`: "The shelf_life account went quiet that afternoon." /
   "Quayside Works changed its front desk password." `credits`: `{ "text": "HOT DESK", "style": "title" }`,
   `{ "text": "CASE CLOSED", "style": "subtitle" }`, `{ "text": "" }`, `{ "text": "Every call was right." }`,
   `{ "text": "The drop parcel left the building in a taped box.", "condition": "globalVars.sc3_drop_away" }`.
2. **Not solved**: `"condition": "!globalVars.deduction_solved"`, `"playlist": "end"`, `"outcome": "active"`,
   `"headerText": "CASE CLOSED"`, `closingCard.lines`: "The shelf_life account went quiet that afternoon." /
   "Someone at Quayside Works is still collecting." `credits`: `{ "text": "HOT DESK", "style": "title" }`,
   `{ "text": "CASE CLOSED", "style": "subtitle" }`, `{ "text": "" }`,
   `{ "text": "You named a member who had done nothing.", "condition": "globalVars.deduction_wrong_calls >= 1" }`,
   `{ "text": "The agent was cleared and kept their desk.", "condition": "globalVars.deduction_missed >= 1" }`,
   `{ "text": "The drop parcel left the building in a taped box.", "condition": "globalVars.sc3_drop_away" }`.

## 10. `mission.json`

```json
{
  "display_name": "Showcase: Hot Desk",
  "description": "A deduction showcase: an ENTROPY dead drop in a co-working space, four members, two friendly favours and a forum handle that posts from two desks. Shows favours with a reward and a backfire, a shared login on an innocent, a torn page and its recovery, a one-way release and hidden stakes.",
  "difficulty_level": 1,
  "secgen_scenario": null,
  "collection": "testing",
  "scoring": "tasks"
}
```

No `endingCheck` key.

### 10.1 The brief (`scenario_brief`, verbatim)

> ENTROPY is running a dead drop through Quayside Works, a co-working space on the docks. A handle on the members'
> forum books each drop, and the parcel waits on the post shelf. HaX has signed you in as a day member and
> narrowed it to four members. Any of them could be working the drop.
>
> Collector: Sits near the post shelf, posts as the drop handle, and signed for the drop parcel.
>
> Make the call on HaX's laptop in the meeting pod. Mark every member first: the call is final, and HaX acts on
> every name.

One JSON string, paragraphs joined with `\n\n`. It carries the profile text verbatim (DL10), no `briefText`
(hidden, DL9(d)), no number of agents (no `guiltyCount`) and the one-call warning (P-l). **R3 (R3-3.3a): the favour
sentence is gone from the brief.** The favour line is said once, in HaX's opening (§11.4); the confirms carry the risk.

## 11. Ink: knot lists per NPC

Files: `ink/sc3_manager.ink`, `sc3_developer.ink`, `sc3_bookkeeper.ink`, `sc3_courier.ink`, `sc3_hax.ink`, each
compiled to `.json` beside it. The gist only, never the words, except fixed strings.

### 11.0 Rules for every story

- Fixture B's hub convention: `start` says its line once and diverts to `hub.topics`; the re-entry line lives in
  `hub`; every exit is a reply line carrying `#exit_conversation` that then diverts to `hub.topics`.
- Person lines carry the speaker prefix (`Wren Halloway:`, `Dario Pike:`, `Mabel Osei:`, `Ezra Lunt:`); a stage
  action is a `Narrator:` line. HaX's lines carry **no** self-prefix. At most 24 words a line. UK English.
- **The `~` rule.** A story that sets a global which a gate in the same conversation reads writes both `~ <g> = true`
  and the line tagged `#set_global:<g>:true` on the same beat: `sc3_manager_asked`, `sc3_developer_asked`,
  `sc3_keycard_returned`, `sc3_lunt_leaving`, `sc3_courier_released`.
- **Key and code lines carry their own condition** (§0.3, SR2-12): the locker-room code **4417** is said only
  inside `{ sc3_manager_asked: … }` or `{ sc3_developer_asked: … }` multi-line blocks; the guest card's
  `#give_item:keycard` line sits inside `{ sc3_keycard_returned: … }`. Never an inline `{x: text}` with a tag in it.
- Every global a story reads is a `VAR` with the scenario default.
- The only deduction tag is `#deduction_favour`, once in each asker's hand-over knot. No `#verdict`,
  `#verdict_close`, `#grant_fact` or `#ending_check` anywhere.
- Truth only (SO-S12, DL31): no suspect grants a clue or clears themselves; no line contradicts §5.
- P-j: every favour choice and the release choice read `not deduction_closed`.

### 11.1 The four members: the shared shape (P-a, P-b, P-g)

VAR in every member story: `deduction_closed` false. No `EXTERNAL`.

| Knot | Purpose | Gate |
|---|---|---|
| `start` | The **warm line**: a greeting in their own voice → `hub.topics` | entry, once |
| `hub` | Re-entry line → `topics` | — |
| `hub.topics` | The three shared choices, same words for all four: "Seen anything odd on the post shelf?" → `ask_shelf`; their own warm topic → `ask_own`; "Leave it there." → `leave`. The askers add their favour choices (§11.2) between `ask_own` and `leave`; Lunt adds his release choice (§11.3) in the same place | none on the three |
| `ask_shelf` | The **guarded line**, then one more line → `hub.topics` | none |
| `ask_own` | Warm topic, two lines: Halloway, the café she wants to open downstairs; Pike, a game he builds at weekends; Osei, her allotment and its prize marrows; Lunt, the quickest van route through the docks | none |
| `leave` | Short reply, `#exit_conversation` | → `hub.topics` |

**R3 additions to the shared shape (§18.4).** Halloway's `ask_own` gains two lines (away Tuesday; her login
stays open on the front desk PC), Pike's one (desk 7). Osei's `hub.topics` gains one conditioned choice,
"Who's been in this week?" (§18.4). Her `ask_shelf` third line is now "I sign the parcels in. It all goes in the book."
(the "when reception's empty" clause is cut, m2-1).

Guarded-line shapes (each says nothing a clue could confirm or deny):
- Halloway: a deflection onto procedure (everything goes in the book; ask the book, not her).
- Pike: a shrug and a short rule about himself (headphones on, he doesn't watch shelves).
- Osei: a question thrown back (why, has something gone missing?).
- Lunt: a shrug and a short rule about himself (he carries boxes, he doesn't open them): the **same construction
  as Pike's**, the shared shape P-g asks for between a clear member and the guilty one.

### 11.2 The askers: `sc3_manager` (Halloway) and `sc3_developer` (Pike)

Identical shape (P-e). Extra VARs: `se_intel_sc3_<role>_desk` false, `deduction_favour_sc3_<role>` false,
`sc3_<role>_asked` false, and `sc3_has_spare_keycard` (Halloway) or `sc3_has_charger_box` (Pike) false; Halloway
also `sc3_keycard_returned` false.

| Choice in `hub.topics` (fixed text) | Gate | Knot |
|---|---|---|
| "Need a hand with anything?" (R3: the fallback for a player who read the floor plan only after the door) | `{sc3_cupboard_tried and se_intel_sc3_<role>_desk and not sc3_<role>_asked and not deduction_favour_sc3_<role> and not deduction_closed}` | `ask_favour` |
| "What was it you needed?" (R3; was "What's the locker-room code again?") | `{sc3_<role>_asked and not deduction_favour_sc3_<role>}` | `code_again` |
| Halloway: "Here's your spare keycard." / Pike: "Here's your box from locker 3." | `{sc3_<role>_asked and sc3_has_<item> and not deduction_favour_sc3_<role> and not deduction_closed}` | `favour_done` |

| Knot | Purpose | Tags |
|---|---|---|
| `ask_favour` | First beat: `~ sc3_<role>_asked = true` and a line tagged `#set_global:sc3_<role>_asked:true`. Then the ask, naming the reward (SO-S4). Halloway: the spare keycard has walked off to lost property again; bring it back and keep the guest card for the day, it opens the IT cupboard. Pike: his charger is in locker 3; fetch it and he'll open the IT cupboard for you, where the forum's admin console is. A `{ sc3_has_<item>: … - else: … }` variant for a player who already holds it (fixture A's Marsh). Then the block `{ sc3_<role>_asked: … }` with the locker-room door code **4417** → `hub.topics` | `#set_global:sc3_<role>_asked:true` |
| `code_again` | R3: one line restating item, place, code and reward in the door bark's template, inside `{ sc3_<role>_asked: … }`; re-askable until the favour is done → `hub.topics`. Halloway: "My spare keycard. It's in lost property, locker room, code 4417. Bring it back and you can keep a guest card." Pike: "My charger. It's in locker 3, locker room, code 4417. Bring it back and I'll let you in." | none |
| `favour_done` | `Narrator:` line "You hand it over." tagged `#deduction_favour`. Halloway: `~ sc3_keycard_returned = true`, her thanks tagged `#set_global:sc3_keycard_returned:true`, then the block `{ sc3_keycard_returned: … }` holding her line that hands over the guest card, tagged `#give_item:keycard`, then one more line (the IT cupboard is east of the floor). Pike: his thanks with round 5's hint (careful, that box is precious cargo), then one line saying the IT cupboard is open now (the server's `unlock_door` does it). Neither says what the box or card *is* beyond that | `#deduction_favour`; Halloway also `#set_global:sc3_keycard_returned:true`, `#give_item:keycard` |

**R3: `hand_over`'s first line.** Both confirms open "You take it out. Have you checked <Full name>?" (the R1 "HaX's
rule" line is gone, R3-3.3a), then "Hand it over and you'll see everything about <Name>. If <Name> is the Collector, this
helps the drop. Hand it over now?" with "Not yet." first. Halloway's knot first writes `~ sc3_manager_checked_at_favour =
se_intel_sc3_manager_parcel` with a matching `#set_global` tag (true or false), in an if/else around the same line, **before**
the confirm's choices and before `favour_done` (m2-2): it records what the player knew when they chose. A "Not yet." then a
later hand-over writes it again. Pike's knot has no such write (his favour is never the safe one).

The tips arrive from the server's `reward` (no `#grant_fact` in ink). The favour posts `deduction/favour` for the
story's own NPC; the server refuses it when the item is not held (`deduction_case.rb:470-473`), which the choice
gate already prevents.

### 11.3 `sc3_courier` (Lunt): the release

Extra VARs: `sc3_lunt_leaving` false, `sc3_courier_released` false.

- `hub`: on the **second** conversation (the `hub` re-entry, never `start`), when `not sc3_lunt_leaving and not
  deduction_closed`: `~ sc3_lunt_leaving = true` and his line about the van tagged
  `#set_global:sc3_lunt_leaving:true` (the plan's "or when asked twice"). Otherwise the ordinary re-entry line.
- `hub.topics` adds "Go on, catch your van." `{sc3_lunt_leaving and not sc3_courier_released and not deduction_closed}` → `release`.
- `release`: Lunt says once he's off he's off till Monday; sure? Two choices: "Let him go. I can't take this
  back." → `~ sc3_courier_released = true`, his goodbye tagged `#set_global:sc3_courier_released:true`, then a
  reply line with `#exit_conversation` → `hub.topics`; "Not yet." → `hub.topics`. No verdict is recorded (fixture
  C's pattern); his `setVisible` mapping hides him.

### 11.4 `sc3_hax` (HaX, phone handler)

VARs: `sc3_briefed` false, `deduction_closed` false.

| Knot | Purpose | Tags | Gate |
|---|---|---|---|
| `start` | Router: `{deduction_closed: -> after_close}`, `{start > 1: -> hub}`. Briefing: you're in as a day member; four names; the board on his laptop in the meeting pod holds the Collector profile; match the records, not the faces; R3: **"People here will ask you for little favours. Help the ones you've checked."** (the one place the favour line is said; the price sentence is gone) ; one call, and he acts on every name (P-l) → `hub` | none | the 1 s timed call |
| `hub` | `{deduction_closed: -> after_close}` → `choices` | — | — |
| `hub.choices` | "Where do I start?" → `start_tip`; "Read me the profile again." → `profile`; "Show me the case file." → `board`; "Talk later." → `bye` (R3: "Get me a pass for the IT cupboard." and its `cupboard_pass` knot are gone, and so is `VAR sc3_hax_cupboard_asked`) | none | first three `{not deduction_closed}`; `bye` ungated |
| `start_tip` | (R3) "The floor plan on the wall first, then the members' PC. The forum shows where each post was sent from." then "The key to the parcel book is behind the IT cupboard door." No pass, no favour, no pick line. Nothing about who | none | → `hub.choices` |
| `profile` | The Collector text in his words, all three parts | none | → `hub.choices` |
| `board` | "Go on, open it" on a line tagged `#trigger_minigame:case-file|mode=deduction`, then a resume line | `#trigger_minigame:case-file|mode=deduction` | → `hub.choices` |
| `bye` | Short reply | `#exit_conversation` | → `hub.choices` |
| `after_close` | One line: the case is with him now. One choice "Thanks, HaX." with `#exit_conversation`, back to `after_close` | `#exit_conversation` | after the close |

Tone: dry, quick, warm underneath; never names a suspect, never says how many agents there are.

## 12. DL8 and DL6 expectations

**Opening rooms**: `sc3_floor` (start) and `sc3_pod` (no lock). **Closed**: `sc3_lockers` (its code is said only
in conditioned blocks, §11.2; the noticeboard gives none), `sc3_it_cupboard` (RFID; the guest card comes only from
a conditioned line, and `unlock_door` is a server reward), the reception drawer and the corner pedestal (the master
key is in a closed room; `lock_open?` reads only codes and held keys, so the lockpick never opens anything,
`deduction.rb:2055-2066`).

**Favour routes count in DL8** (`deduction.rb:2196-2216`): a favour's cells open once its `unlockFact` is held
**and** its `room` is open. Both favours' `room` is `sc3_lockers`, which is closed, so they add nothing at the
opening (why the locker room has a PIN door, §15.1).

**Opening facts** (R1; R3 recomputed and unchanged): the floor plan (four `desk` cells) and the public board
(`sc3_manager_handle`, `sc3_developer_handle`, `sc3_courier_handle`, and `sc3_courier_desk` again through
`pub_lunt_desk`). Recomputed on 2026-12-03 from the built scenario with the validator's own `opening_facts` and
`DeductionEval` (scratch script, not committed): opening rooms `sc3_floor` and `sc3_pod`; held `sc3_bookkeeper_desk`,
`sc3_courier_desk`, `sc3_courier_handle`, `sc3_developer_desk`, `sc3_developer_handle`, `sc3_manager_desk`,
`sc3_manager_handle`. Osei's new "Who's been in this week?" choice is **not** in the set: it is conditioned on
`sc3_cupboard_tried`, which is not one of her own variables, so `npc_grant_open?` (`deduction.rb:2212-2219`) keeps it out.

**DL8, opening table (R3, recomputed; identical to R1):**

| Held at the opening | Result |
|---|---|
| `near_shelf` Halloway, Pike, Osei; `far_side` Lunt; `drop_handle` Halloway, Pike; `own_name` Lunt | Lunt **clear** (far side; decided by card). Osei **clear** by count (both `drop_handle` placed, so she is `own_name`). Halloway and Pike open at 2 of 3 each: two `signed_drop` and two `no_drop`, none placed. **2 decided, 2 open, 0 guilty: pass**. This is the case's "aha": two members match the same two parts, and only the parcel record splits them |

**DL8, at the locked door (R3, new).** The player has tried the IT cupboard door, read the floor plan and the members' PC
(so everything above is held) and asked Mabel Osei "Who's been in this week?", which grants `sc3_manager_parcel`
(`no_drop`, Halloway). The validator does not model this state (the choice is outside its opening set, which is why DL8
stays quiet); the table is the same evaluator run on the opening facts plus that one cell:

| Held at the door (opening + `sc3_manager_parcel`) | Result |
|---|---|
| `near_shelf` Halloway, Pike, Osei; `far_side` Lunt; `drop_handle` Halloway, Pike; `own_name` Lunt; `no_drop` Halloway | Halloway **clear** (3 of 3 placed; her `signed_drop` part fails). Lunt **clear**. Osei **clear** by count. Pike **open** at 2 of 3 (`near_shelf` and `drop_handle` placed, `signed_drop` not). **3 decided, 1 open, 0 guilty** |

So at the door Halloway becomes clearable and Pike stays open until the parcel book or the scanner. Only one suspect is
left open, which is why the final call waits for the parcel record (§18.6): without it, a player could call Pike by
elimination without ever seeing the cupboard, the book or "(a small box)".

**One-place check** (R1: two accepted warnings, recorded in §15.17):

| Opening + | Decided | Still open |
|---|---|---|
| locker room (both favours) | everyone (Halloway clear, Pike guilty); not flagged, since the favours need the asks | none |
| locker room (Pike's favour only; R3: also what a gambler holds with no Osei check) | Pike guilty | Halloway (parcel: one `signed_drop` left among three) |
| IT cupboard (admin console) | nothing new (Osei's own name, already decided by count) | Halloway, Pike |
| reception drawer (parcel book) | everyone: Halloway never signed, Pike signed. **DL8 one-place warning, accepted** | none |
| corner pedestal (scanner) | as the drawer. **DL8 one-place warning, accepted** | none |
| drawer after Pike's favour, no check (Thu and Mon pages torn; R3 recomputed) | Pike guilty; Lunt clear by desk; Osei clear by count | Halloway: the book no longer decides her. **R3: the scanner or Osei's "Who's been in this week?" decides her** (§18.9, finding F1) |
| drawer after Pike's favour, Halloway held first (Mon and Wed pages torn; R3, new) | everyone: Pike guilty, Halloway clear (held), Lunt and Osei clear by desk and count | none |

**DL6**: with every route, all four are decided as the solution; no witness, no progress topic. **DL14**: both
favour items are in `sc3_lockers` (inside its unlocked containers, which `walk_objects` reaches); no other route to
Halloway's or Pike's cells sits in `sc3_lockers`, so the "errand is no detour" warning (`deduction.rb:1766-1780`)
stays quiet; neither item is a key (`:1167`). **DL7**: the four listed cells (R1 adds Osei's) have `closedBy`
routes, an open route (the scanner) and declared fade globals. **DL9**: light/hidden, `twistNote`, no `briefText`.
**Expected (R1, unchanged in R3): no DL error; the two one-place warnings of the table above.** R3 result, run on
2026-12-03 on the shipped scenario with ink: **0 errors, 6 warnings** (the two DL8 one-place warnings, the pass grant's
cheat-policy warning, the `timedConversation` delay, the missing narrator voice, and a door-lane warning for the
`sc3_floor` to `sc3_lockers` door that was already there before R3). DL9, DL42, DL43 and DL44 quiet. The data agent runs
`RBENV_VERSION=2.7.8 ruby scripts/validate_scenario.rb scenarios/showcase_deduction_favours/scenario.json.erb --strict-social --no-graph`
on the data with stub ink (every knot, choice and tag of §11 present) **before** the ink agent starts, pastes the
DL8 opening-room list and the full finding list into its handover, and stops if any DL finding appears.

## 13. Bridge-script outline

### 13.0 Critical path (R1; superseded by §17.5 for BF-SC3: no lockpick, the pass or a favour opens the cupboard; superseded again by §18.5 and §18.10 for R3: door first, three lanes, gated call)

The "verify first" path that HaX's advice points to (his start tip, R1: floor plan, members' PC, reception):
1 floor plan (Lunt clear; both asks appear); 2 members' PC; 3 select `pub_src_front` (Halloway's front desk login);
4 select `pub_src_desk7` (Pike's desk 7). Osei is now clear by count; **Halloway and Pike both stand at 2 of 3**.
5 pick the reception drawer (lockpick minigame); 6 take the parcel book (four one-clue toasts: Halloway never
signed, so clear; Pike signed, so guilty; Osei signed it in but is cleared by her handle); 7 meeting pod: case file,
mark four; 8 make the call; 9 confirm; 10 Finish. Without the pick: either favour opens the IT cupboard (master key),
about 17. Optional: the admin console, the noticeboard, either favour, every member's talk, the release, HaX's topics.

**Pike's favour path (the anti-lesson) is longer, and costs.** Floor plan, ask Pike, keypad, locker 3, take the box,
hand over: Pike guilty, but Halloway stays open (§12). The backfire tears two pages (Halloway's Thu and Osei's Mon;
R3: Osei's Mon and Lunt's Wed instead if Halloway's cell is already held, §18.7), so the book no longer decides Halloway;
the scanner in the corner pedestal does (pick it, or the master key from the now open IT cupboard), or, since R3,
Osei's "Who's been in this week?" (§18.9, F1). About 14 interactions, and the debrief lists the favour.

### 13.1 Jobs

**R3 (§18.10): the job list below is R1. The shipped jobs are `bridge-sc3-favours` (careful, door first), the new
`-checked` (check lane) and `-backfire-checked`, with `-backfire`, `-release`, `-lost` and `-declined` re-timed and
re-pointed; files are `tools/playtest/showcase/bridge-sc3-*.jsonl`, not the `se/` names used here.**

Files: `tools/playtest/se/bridge-showcase-favours.jsonl` (job 1), `bridge-showcase-favours-backfire.jsonl` (job 2),
`bridge-showcase-favours-release.jsonl` (job 3), each wired in `tools/playtest/se/run-suite.sh` on port 3043.

**Job 1 `showcase-favours` (verify first, the win).**
1. New game. T10 on bootstrap: the client case has no `solution` and no unearned cell; the skeleton is exact (4
   suspects, 3 slots, 6 clues; R1 counts: `signed_drop` 2, `no_drop` 2); `favours` shows only `unlockFact`, `room`,
   `item` (`PUBLIC_FAVOUR_KEYS`, `deduction_case.rb:28`), and no `reward` or `onBackfire` appears anywhere in the page.
2. Parity probe (P-a to P-d): the four member stories offer the same three shared choice texts in `hub.topics`;
   `social.characters` is absent; the askers' favour choices share their texts apart from the hand-over line; the
   drawer and the pedestal have identical lock fields.
3. Before the floor plan, neither asker shows "Need a hand with anything?". Examine the floor plan: assert one toast
   "Noted: 4 clues from the floor plan on the wall"; Lunt **clear**, the other three open; both asks now appear.
4. Members' PC: select `pub_src_front` and `pub_src_desk7` (and `pub_lunt_sig`). Assert `sc3_manager_handle` and
   `sc3_developer_handle` on the board; Osei **clear** (count); **Halloway and Pike both open** (the aha, live).
5. Pick the reception drawer; take the parcel book. Assert four one-clue toasts with the book's place; Halloway
   clear; Pike **guilty** (Collector); Osei clear.
6. Optional favour coverage, Halloway (clear by now): ask (assert `sc3_manager_asked` true and the 4417 line);
   locker room keypad 4417; lost property; take the spare keycard; hand over: the confirm shows HaX's rule line;
   assert a live `deduction/favour` request for `sc3_manager` answered 200; the spare keycard gone;
   `deduction_favour_sc3_manager` true; `sc3_manager_tip` held; the guest card in the inventory; **no** tamper
   toast; every fade global false. IT cupboard opens on the card; admin console: select `adm_src_osei`.
7. Meeting pod: case file; mark Pike ENTROPY agent (profile Collector), the three Not an agent; make the call;
   assert the `finalConfirm` override; confirm.
8. Debrief: four right rows; the `closingLine`; no favour listed (Halloway is clear); the `stakesHidden` override
   and the `twistNote` as the engine shows them for a hidden case.
9. Finish: the `CASE CLOSED` header, the solved music entry (`playlist "victory"`), credits with "Every call was
   right." and **without** the taped-box line.

**Job 2 `showcase-favours-backfire` (Pike first; covers the master-key path and the recovery).**
1. Floor plan; members' PC: select `pub_src_front` and `pub_src_desk7`. Pike: ask (assert 4417). Locker room: open
   locker 3, take the charger box. Pike: hand over.
2. Assert the reward **and** the backfire: the IT cupboard door unlocked with no card (`unlock_door`);
   `sc3_developer_tip` held; Pike's three cells held, Pike guilty; **Halloway still open**; `sc3_drop_away` true;
   two toasts, "A page is torn from the parcel book." then "A second page is gone as well.";
   `deduction_faded_sc3_manager_parcel` and `deduction_faded_sc3_bookkeeper_parcel` true, the developer and courier
   fade globals false.
3. IT cupboard: take the master key. Reception drawer with the key; read the parcel book: assert the Mon-and-Thu
   torn variant; take it. Assert one one-clue toast, for `sc3_courier_parcel` only, and **no** grant of
   `sc3_manager_parcel` or `sc3_bookkeeper_parcel` (their triggers' conditions fail and are not used up).
   **Halloway still open** (the tamper cost a decision).
4. Recovery: the corner pedestal with the master key; take the scanner. Assert `sc3_manager_parcel` and
   `sc3_bookkeeper_parcel` on the board; Halloway clear.
5. Final call right; confirm. Debrief: Pike's `debriefLine` with the `favourNoLine` override; the destroyed-evidence
   lines for Halloway's and Osei's parcel cells with "Recovered later."; the `twistNote`.
6. Finish: solved music entry; the credits include "The drop parcel left the building in a taped box.".
   **Variant A (empty tamper):** pick the drawer and take the book first, then do Pike's favour: assert the
   `emptyText` toast once, no second toast, and every fade global false.
   **Variant B (Halloway first):** Halloway's favour, then Pike's: the fades land on Osei's (Mon) and Lunt's (Wed)
   cells; the book shows the Mon-and-Wed torn variant; no decision is lost (both are cleared by desk or handle).

**Job 3 `showcase-favours-release`.**
1. Talk to Lunt; leave; talk again: assert `sc3_lunt_leaving` true and the van line (or wait 180 s: assert the bark
   once). Choose "Go on, catch your van." then "Not yet.": he stays.
2. Again, "Let him go. I can't take this back.": assert `sc3_courier_released` true, Lunt hidden, no
   `deduction_verdict_sc3_courier`. Reload: Lunt still hidden.
3. The floor plan still grants Lunt's desk cell (Lunt clear); the picked pedestal and the scanner still grant.
4. Finish the case right (job 1's steps); the debrief shows the release note on Lunt's row.
5. After the close: no van bark (`cancelOnGlobal`); HaX goes to `after_close`; the askers' favour choices are gone.

## 14. Parity table (P-a to P-l)

| # | Rule | SC3 | Where |
|---|---|---|---|
| P-a | Same NPC mechanics | Holds: no member has an influence block; each has 2 topics (1 guarded, 1 warm) plus "Leave it there."; no refusal words, no kind word. The favour pairs and Lunt's release are the plan's named extras, split guilty / clear | §3, §11.1 |
| P-b | Own topics grant evenly | Holds: no member topic grants | §11.1 |
| P-c | Witnesses cover every suspect equally | N/A: no witness | — |
| P-d | Locks are not tells | Holds: the only member-linked lock is Lunt's pedestal (clear); Pike's locker 3 is unlocked; the drawer and pedestal share one key and both take the pick | §2.1 |
| P-e | Help and favours do not track guilt | Holds: one asker clear (Halloway), one guilty (Pike); both asks open on the floor-plan batch; same choice texts and the same confirm (HaX's rule line, R1); both rewards reach the IT cupboard and give the same tip text; both items read as plain (R1: the box is a plain "Charger box", no longer "heavier than a charger") | §4, §11.2 |
| P-f | Records verify both ways | Holds: the parcel book and the scanner each record all four, and both show two signers (R1); the public board sources both drop-handle posts and Lunt's own-name post, the admin console Osei's | §5 |
| P-g | Voice | Holds by spec: four guarded shapes; Lunt's shares Pike's construction; blind-read target: no split between Pike and the three | §11.1 |
| P-h | Tamper lists mix | Holds: `[manager, bookkeeper, developer, courier]_parcel` (R1, two actions) holds three clear members' cells | §4 |
| P-i | Hidden foes by role; ids by suspect and slot | Holds: no foes; `sc3_<role>_<slot>`; no shipped one-suspect condition (notes read outcomes or the release global) | §4, §5 |
| P-j | After the close | Holds: favour and release choices read `not deduction_closed`; the van timer cancels on it; the server refuses a favour after the close (`deduction_case.rb:468`) | §6, §11 |
| P-k | Faded objects look faded | Holds: the book's six `textVariants` (two pairs, then one per cell, R1); its four listed cells each have a per-cell trigger with a fade condition and a `closedBy` route; the scanner is the recovery with neither, and after Pike's favour it is **needed** to decide Halloway (R1) | §2.1, §5, §6 |
| P-l | Warn every call | Holds: the brief's last paragraph, HaX's briefing, the `finalConfirm` override | §4, §10.1, §11.4 |

## 15. Settled here (differences from the plan, and choices the plan left open)

1. **The locker room is behind a PIN door (4417), said only by the two askers in conditioned lines.** DL8 counts a
   favour's cells as open once its `unlockFact` is held and its `room` is open (`deduction.rb:2196-2216`); with an
   open locker room the floor plan would open both favours at the start, making Pike guilty and Halloway clear (a
   DL8 error). The plan's DL8 table did not model favour routes.
2. **Lunt's scanner moves from locker 5 to his corner-desk pedestal on the open-plan floor** (the same master key).
   In the locker room it would trip DL14's "errand is no detour" warning for both favours
   (`deduction.rb:1766-1780`). Locker 5 is dropped.
3. **(Superseded by BF-SC3, §17: the lockpick is gone; R3 §18.1 answers the "could not be followed" problem with the Osei check.)** Rev 1 had a start lockpick; the drawer and pedestal took it. Without it the IT cupboard opens only through a favour,
   so nobody can be cleared before a favour and HaX's old "Don't do favours for anyone you haven't cleared" could not
   be followed (R3 reworded that line to "Help the ones you've checked" and made Halloway checkable at the door). The pick gives the "verify first" path (pick the drawer, clear Halloway, then take her favour),
   which is the lesson. DL8 is unchanged. The critical path is 14 (plan 13).
4. **Locker 3 is unlocked** ("the latch never caught"), not coded from the noticeboard, so P-d holds plainly and
   the noticeboard gives no code.
5. **No `remove_item` in the rewards**: the server adds it from `item` (`deduction_case.rb:480`).
6. **Two tip facts** (`sc3_manager_tip`, `sc3_developer_tip`, same text) instead of one `sc3_tip_book`, so each has
   its asker as `subject` and `source` (fixture A's tips).
7. **The tamper line is the action's `text`**, with an `emptyText` for the all-held case; no deduction-level
   `tamperText`.
8. **Halloway's favour has no `onBackfire` key, and a `_why`** (fixture A's Delacroix) rather than a `_comment`.
9. **Slot labels** "Where they sit", "How they post", "The drop parcel" (the plan's slot labels read as clues);
   clue labels and clauses as §4, so DL23 finds each one in the profile text.
10. **(R1, §16: the box is now a plain "Charger box".)** **The spare keycard is an `id_badge`** (it opens nothing, so it can't be mistaken for the cupboard card and
    trips no orphan-card lint); the guest card is the only keycard. The charger box is a `m09_box_taped1` "Taped
    box", heavier than a charger, with Pike's "precious cargo" line (round 5's fun note).
11. **Lunt's "asked twice"** is his second conversation (`hub` re-entry) setting `sc3_lunt_leaving`, the global the
    van timer sets (R3: 240 s after the door try, not 180 s from load); his bark is an `eventMappings` entry.
12. **Two music entries** keyed on `deduction_solved` (light case, no `fail_mission`); the conclusion is
    `bond_visualiser` "CASE CLOSED", since a wrong call can end here.
13. **Room types**: `room_qdc_open`, `room_meeting`, `room_hq_break`, `room_it`; the open-plan floor is the hub.
14. **No needs or routines**, so EQ16 (a trigger `where.itemId` blocks a needs carry) and EQ17 do not apply; no
    favour item is a trigger item.
15. **(Superseded in R1, §16: the second route is now Lunt's desk cell from the public board.)** **The admin console also lists Lunt's own-name posts**, a second route to `sc3_courier_handle`; DL8 is unchanged
    (it is in the closed IT cupboard).
16. **The Osei cell from the public board is left out** (as the plan): only Lunt posts there, so the opening clears
    one member, not two.
17. **R1: two DL8 one-place warnings are accepted.** With the drop-handle sources on the public board, the opening
    holds Halloway and Pike at 2 of 3, and the parcel book (or the scanner) decides everyone. That split is the
    lesson (SC3-R1-1), so the warnings for `sc3_reception_drawer` and `sc3_corner_pedestal` stay.
18. **R1: the guilty favour is no longer the shortest solve.** The verify-first path is 10 interactions; Pike's
    favour path leaves Halloway open and, after the torn pages, needs the scanner (about 14). For a light case the
    favour still decides Pike himself, which is acceptable: it teaches by cost (two pages, the scanner detour, the
    debrief line, the credits line), not by a lock.

## 16. Review round 1 changes (`reviews/SC3_R1.md`)

Ids kept: every fact, trigger, global, object, room and ink knot id. Changed or new ids are marked **new**.

- **Public board (SC3-R1-1).** `pub_src_front` (**new**, "Sent from: Front desk login (shared by everyone on
  reception; W. Halloway runs it)", grants `sc3_manager_handle`) after `pub_post_1`; `pub_src_desk7` (**new**,
  "Sent from: Desk 7 PC (D. Pike)", grants `sc3_developer_handle`) after `pub_post_2`; `pub_lunt_desk` (**new**,
  "Sent from: Corner desk PC, far side by the window", grants `sc3_courier_desk`) after `pub_lunt_sig`. The two
  handle facts' `source` is the new block, their route `osint sc3_board_public`, room `sc3_floor`. The members' PC
  observation adds "Each post shows where it was sent from."
- **Admin page.** `adm_post_1`, `adm_src_front`, `adm_post_2`, `adm_src_desk7`, `adm_post_4` and the dead
  `adm_src_lunt` are **removed**. It keeps `adm_head`, `adm_note` ("Admin view: the accounts behind each name. A
  shared login could be anyone at that desk."), `adm_post_3` and `adm_src_osei`.
- **OSINT as a second route (SC3-R1-3).** `sc3_courier_desk` keeps its floor-plan `object` route and gains
  `osint sc3_board_public` (room `sc3_floor`) as its second route; its `source` is now `pub_lunt_desk` (the OSINT
  rule `osint.rb:10-11`; the floor plan grants it through `grant_facts`, which that rule does not count).
- **Two signers (SC3-R1-2).** `signed_drop` count 2, `no_drop` count 2. `sc3_bookkeeper_parcel` is now
  `signed_drop`: "The parcel book shows Mabel Osei signed for the drop parcel when it came in on Monday.", label
  "Osei: signed the drop parcel in". `sc3_developer_parcel` text: "The parcel book shows Dario Pike signed for the
  drop parcel on Tuesday, taking it off the shelf." Osei's book route gains `closedBy:
  deduction_faded_sc3_bookkeeper_parcel`; `t_sc3_book_bookkeeper` gains the condition
  `!globalVars.deduction_faded_sc3_bookkeeper_parcel`; the global `deduction_faded_sc3_bookkeeper_parcel` (**new**)
  is declared false.
- **Parcel book (SC3-R1-2, SC3-R1-4).** Opens "Booked in at reception, this week." (no "Post book"; "Parcel" in the
  header trips DL32 on the variants). Lines: Mon Osei takes the 'shelf_life' packet in; Tue Pike takes it off the
  shelf; Wed Lunt's van run; Thu Halloway's stationery. Six variants, first match wins: Mon+Thu torn
  (manager and bookkeeper faded), Mon+Wed torn (bookkeeper and courier), then one per cell. Each torn day reads
  "(this page is torn out)". The scanner's Mon line now shows Osei taking the packet in.
- **The backfire** has two `deduction_tamper` actions over `[manager, bookkeeper, developer, courier]_parcel`: the
  first keeps its `text` and `emptyText`, the second has `text` "A second page is gone as well." and no
  `emptyText`. Pike first: Halloway's and Osei's cells fade. Halloway first: Osei's and Lunt's.
- **`twistNote`**: "A favour for the wrong member cost you two pages of the parcel book." **`closingLine`** and
  Osei's wrong-guilty note as §4.
- **Noticeboard (SC3-R1-5)**: "2. Lost property goes to the locker room. A member who needs something fetched will
  give you the door code."
- **Pike's item (SC3-R1-6)**: `sc3_charger_box` is named "Charger box", observations "A small charger box, taped
  shut." The credits and `debriefLine` keep "taped box" (they show only at the end).
- **Ink.** Both `hand_over` knots: "Narrator: You take it out. HaX's rule: no favours for anyone you haven't
  cleared." then "Narrator: Hand it over now?" (SC3-R1-10). Pike's thanks: "Cheers! You've saved my battery and my
  afternoon." (SC3-R1-7; the blind read still read the reviewer's "precious cargo" wording as a tell). Halloway's last line: "... Staff only, but the guest card counts. Just don't touch
  the router." (SC3-R1-8). Lunt's `ask_own` second line: "Saves twenty minutes, and I spend every one of them on a
  bacon roll. Don't tell the other couriers." (SC3-R1-9). HaX's `start_tip` names the members' PC between the floor
  plan and reception.

## 17. Blind-run fixes (BF-SC3; `showcase/BLIND_FIXES.md` rev 2.2 section 2, round 4 minors R4-m1 and R4-m2)

The blind run lockpicked the drawer at once, so no favour ever mattered. BF-SC3 makes the favour a real gamble, and
keeps both askers identical in everything the browser receives.

### 17.1 What changed (data)

- **No lockpick.** `startItemsInInventory` is the phone only. The drawer opens with the master key (IT cupboard hook);
  the pedestal's `requires` is `sc3_pedestal_lock`, opened only by Ezra Lunt's `sc3_pedestal_key` (own `keyPins`).
- **Three ways into the cupboard** (`requires: sc3_it_card`): Halloway's guest card, Pike's server `unlock_door` reward,
  and HaX's **temporary IT pass**: timer `sc3_it_pass_timer` (R3: `startOnGlobal: sc3_cupboard_tried`, 120 s, §18.3; rev 2.2 was `sc3_hax_cupboard_asked`, 90 s,
  `cancelOnGlobal: deduction_closed`) gives a `keycard` (`id` `sc3_it_pass`, `card_id` `sc3_it_card`: a declared grant;
  `opens_lock` would collide with the guest card's identity, a validator ERROR). A second timer
  `sc3_it_pass_notice` (90.5 s) sets `sc3_it_pass_sent` (the validator wants the give in a timer of its own). HaX's
  phone messages on `sc3_it_pass_sent` come in three disjoint mappings (no favour; manager's favour; developer's
  favour only), because the condition parser has no `||`. The wait (R3: 120 s) is client-enforced (a declared grant can be
  claimed early): accepted under the cheat policy (validator warning on the grant stays).
- **The favour's price is told, not the asker.** HaX's opening warning adds: "A favour for the Collector costs you.
  They'll use it to clean up: pages go missing, and the drop walks out the door." Both confirms read "Hand it over and
  you'll see everything about <Name>. If <Name> is the Collector, this helps the drop. Hand it over now?" with "Not
  yet." first. Both asks add "the master key for the drawers hangs there too".
- **Who leaves is server-set and role-keyed.** Pike's server-only `onBackfire` sets `sc3_drop_away`,
  `sc3_developer_left` and the two tampers. **Halloway gets a mirror `onBackfire`** (`sc3_drop_away`,
  `sc3_manager_left`; it never runs, she is clear) so both role globals are server-written names and a forged sync
  write cannot tell the askers apart (R4-m1). No client ink decides who leaves: both `favour_done` knots only differ
  in the reward line.
- **The farewell is on the close** (R4-m2): each asker has a `conversation_closed:<role>` mapping, condition
  `globalVars.sc3_<role>_left === true`, `onceOnly`, bark "Cheers. I'll be off, then.", `walkOut: {}`; plus a
  `room_entered:sc3_floor` `setVisible: false` with the same condition. No mapping on the global change (a bark that
  fires with the chat open is held, then dropped if its NPC was hidden meanwhile). **Accepted gap:** if the favour
  answer lands after the chat has closed, Pike stands on the floor until the next `room_entered:sc3_floor`; the
  reward sends the player to the cupboard, so the gap is short.
- **HaX's text on a `_left` global** (two mappings, same condition and text, neutral): "The member you helped has just
  walked out, and pages are missing from the parcel book. Ezra's scanner keeps its own record, if he's still about."
  Credits: "Every call was right." only without `sc3_drop_away`; with it, "You named the Collector. The parcel was
  already gone." and, in both endings, "The drop parcel left the building with a member you helped." (no item named).
- **Lunt.** Before the drop (`not sc3_drop_away`), "Can I see your scanner?" refuses with a reason: "Company kit. It
  stays docked unless something goes missing on my watch." After the drop (and `not sc3_courier_released and not
  sc3_pedestal_key_given`), "Someone I helped just walked out, and the book's torn. Can I see your scanner?" gives
  his pedestal key, once. Both choices are conditioned and grant nothing, so DL8 is unchanged. His `ask_shelf` ends
  on "My scanner logs every signature. It's docked in my pedestal; I keep the key." Halloway and Pike say the same
  pointer line (the parcel book, the drawer, the master key); Osei's points at the book too. Lunt now offers four
  choices on the first talk (the refusal), not three: the one listed hub difference, conditioned, no cell.
- **The floor plan opens as a panel** (`display: "panel"`; BF-E1, DL42), so its clue is readable and a second click
  adds "Noted: already in your case file." Drawer, pedestal and noticeboard text now say where the key is.
- **Hidden stakes** (R3: reworded, §18.8) read "The stakes are not known. HaX is keeping them quiet until the end. One thing he did say: a
  favour for the Collector costs you evidence." (begins with the engine default, DL9). `strings.noBlameAllRight` is
  dropped (the engine default shows). `twistNote` and `closingLine` as the plan.
- **Debrief notes** (server-only, post-close): Pike "too late" (drop away and `right_guilty`), Pike "before the parcel
  moved" (no drop away and `right_guilty`), the dodged bullet for each asker (`sc3_<role>_asked` and no favour), and
  Lunt's release note unchanged.

### 17.2 DL8 and the validator

`ruby scripts/validate_scenario.rb scenarios/showcase_deduction_favours/scenario.json.erb --strict-social --no-graph`:
**0 errors**, 5 warnings: the two accepted DL8 one-place warnings (reception drawer, corner pedestal; the same two
as §12), the pass grant's cheat-policy warning, the missing narrator voice, and the `timedConversation` delay. DL9,
DL42, DL43, DL44 quiet. The opening table of §12 stands: the lockpick never counted (`lock_open?` reads codes and
held keys; timers are outside `opening_items`), so Lunt clear, Osei clear by count, Halloway and Pike open at 2 of 3.

### 17.3 Tell audit (what ships to the browser, both askers)

Checked with `ruby` over the rendered JSON (scratch audit, not committed) and by diffing the two ink files with
names, role and item swapped:

| Shipped field | Halloway (`sc3_manager`) | Pike (`sc3_developer`) | Same shape? |
|---|---|---|---|
| NPC keys | `currentKnot displayName eventMappings id npcType position spriteSheet spriteTalk spriteVisemes storyPath` (+ `itemsHeld`) | the same without `itemsHeld` | yes, except the guest card (reward differs by NPC, not guilt; R3-m1; listed) |
| `eventMappings` | `conversation_closed` farewell with `walkOut`, `room_entered` `setVisible` (keyed `sc3_manager_left`) | the same keyed `sc3_developer_left` | identical after the role swap |
| Declared globals | `sc3_manager_left`, `sc3_manager_asked` false | `sc3_developer_left`, `sc3_developer_asked` false | yes |
| Public favour keys (`unlockFact room item`) | present | present | yes (`onBackfire`, `reward`, `debriefLine` are server-only: `PUBLIC_FAVOUR_KEYS`) |
| Server-only `onBackfire` set_global names | `sc3_drop_away`, `sc3_manager_left` | `sc3_drop_away`, `sc3_developer_left` (+ tampers) | both role globals are server-written (R4-m1) |
| Ink: asks, hand-over confirms, hub choices | same lines and conditions, names swapped | | yes (only the reward line, the item and the locker hint differ) |
| HaX's `_left` mappings | one text, one condition, two events | | yes |
| Credits, `music.events`, `strings` | no item named; no condition on a role | | yes |
| Tell words (`box charger taped keycard`) in shipped mappings, credits, Lunt, HaX | none | none | yes |

### 17.4 Bridges

All under `tools/playtest/showcase/`, `PLAYTEST_PORT=3073`, one at a time (`run-suite.sh` JOBS lists all five):
`bridge-sc3-favours` (careful: HaX's pass asked at the first tip and waited out in real time, the parity probe, the
panel and its repeat line, Lunt's pointer and refusal, the master key, the drawer, the win), `-backfire` (Pike
first: the price confirm, the reward, the backfire globals, HaX's text, the farewell then Pike gone, the master key,
Lunt's key line once only, the pedestal on his key, the drop-away note and credits), `-release` (pass first, Lunt let
go, reload, the drawer on the key, no pedestal), `-lost` (Lunt gone, then Pike's backfire, Lunt's key unobtainable,
Halloway's favour still clears her), `-declined` (both ask, neither fetches: the two dodged-bullet notes).

### 17.5 Critical path (R3: superseded by §18.5; the pass ask and its 90 s wait no longer exist)

Careful route, about 15 interactions by the every-confirm rule: ask HaX for the pass (call, pick, bye: 3), floor plan,
members' PC, two field picks, cupboard door, master key, reception drawer, take the book, meeting pod case file,
mark, call, confirm, Finish; the pass wait (90 s) overlaps the reading. A favour route replaces the pass wait with a
locker trip.

## 18. R3-SC3: the door-first rework (`showcase/BLIND_FIXES_R3.md` rev 3, §1; build commit `fd633d05a`)

**Superseded in part by §19 (the favour pull, FP-1 to FP-3).** Where a line below says a favour opens the IT cupboard, gives a guest card or is free, §19 wins; the affected lines are marked **[FP-B]**. Source of truth: the built `scenarios/showcase_deduction_favours/` at `fd633d05a` (scenario, four changed inks and their
compiled JSON) and the five-plus bridge files under `tools/playtest/showcase/`. Where this section and the plan differ,
the build wins and §18.9 lists the difference. Ids kept: every fact, room, object and knot id from §16; new ids are marked
**new**. The blind replay's complaint was that the favour never tempted: the free IT pass arrived before the player met
the locked door, and neither asker could be checked first.

### 18.1 The door-first flow and the three lanes

Everything now starts at the IT cupboard door. A refusal (`door_unlock_failed`, `where.connectedRoom` `sc3_it_cupboard`,
trigger `t_sc3_cupboard_tried`, `once`) sets the **new** global `sc3_cupboard_tried`. Nothing else starts the clocks,
the asks or the pass, so every player meets the same three-way choice at the moment they want in.

Order of play:

1. **Opening.** HaX's call: "People here will ask you for little favours. Help the ones you've checked." (the only place
   the favour line is said). `start_tip`: floor plan, then the members' PC; "The key to the parcel book is behind the IT
   cupboard door." (**[FP-B]** once `sc3_pass_off` or `sc3_drawer_open` is true: "The reception drawer's open now. That's where the parcel book is kept.") No pass, no favour. No ask exists yet.
2. **Floor plan (before or after the door).** Reading it earns the four desk cells; the server's `onEarn` sets
   `sc3_manager_offer`, `sc3_developer_offer` and `sc3_offer_open` (§18.2). This is what makes an offer exist.
3. **First refusal at the cupboard door.** `sc3_cupboard_tried` goes true and, in one beat: the pass timer, pass notice and
   van timer start (§18.3); each asker whose offer global is set barks (Halloway 1.5 s, Pike 3 s, once) and their
   `t_sc3_ask_<role>` trigger sets `sc3_<role>_asked`; HaX's phone message follows at 5 s (one of two variants).
4. **The three lanes**, all of which reach the cupboard, and none of which skips the parcel record (§18.6):

| Lane | What the player does | Time from the door | Risk | Feel |
|---|---|---|---|---|
| **Check, then help** | Ask Mabel Osei "Who's been in this week?" (it grants Halloway's `no_drop` cell and clears her: §12 door table); fetch Halloway's spare keycard from lost property (locker room, 4417); hand it over. **[FP-B]** The reward is the open reception drawer, and the price is the day pass (§19) | about 60 to 90 s | the day pass | Smart: a claim checked with a witness the player had already cleared |
| **Wait** | Do nothing about the favours; read the forum and walk the floor; HaX's pass lands in the kit | 120 s | none | Patient, a little itchy; both offers stand while they wait |
| **Gamble** | Take whichever offer is nearer without checking. Halloway's is safe (she is clear); Pike's is the Collector's and backfires | about 45 s | 1 in 2 | Quick and tempting; if Pike's, it hurts in play (§18.7) |

5. **A player who reads the floor plan only after the door** gets no bark, no ask and HaX's no-offer variant. When they
   read it and talk to either asker, the fallback choice "Need a hand with anything?" (gated on `sc3_cupboard_tried`)
   opens the same ask knot. The clocks run either way.
6. **The pass** needs no ask: it arrives 120 s after the first refusal. Its give-item is the same declared grant as before
   (the RFID check stays on the server); the three `sc3_it_pass_sent` phone messages are unchanged.

HaX's door line, two variants, one fires (both `onceOnly`, 5 s `sendTimedMessage`, neither names a member or a job; **[FP-B]**
both now also need `!globalVars.sc3_pass_off`, and the first states the price):
- an offer exists (`sc3_offer_open`): "Pass from IT in two minutes. An offer's quicker but costs the pass. Check their story:
  whoever minds the post knows who's been in." (was "I've asked IT for a pass. Two minutes. Or take an offer, but check
  their story: ...")
- no offer yet: "I've asked IT for a pass. Two minutes, give or take." (unchanged)

The two door barks share one template (m2; item, place, reward are the only tokens), both `onceOnly` on
`global_variable_changed:sc3_cupboard_tried` with `!deduction_favour_<role>` and `!deduction_closed`:
- Halloway: "Locked out? My spare keycard's in lost property. Locker room, code 4417. Bring it back and I'll get the parcel
  book's drawer opened." (**[FP-B]**; was "... you can keep a guest card.")
- Pike: "Locked out? My charger's in locker 3. Locker room, code 4417. Bring it back and I'll get the parcel book's drawer
  opened." (**[FP-B]**; was "... I'll let you in.")

### 18.2 What changed in the data and ink

- **Globals** (declared false): **new** `sc3_cupboard_tried`, `sc3_manager_offer`, `sc3_developer_offer`,
  `sc3_offer_open`, `sc3_osei_week_told`, `sc3_manager_checked_at_favour`, `sc3_parcel_record_seen`.
  `sc3_hax_cupboard_asked` is **removed** (nothing else read it).
- **`social.deduction.onEarn` (new):** `sc3_manager_desk` sets `sc3_manager_offer` and `sc3_offer_open`;
  `sc3_developer_desk` sets `sc3_developer_offer` and `sc3_offer_open`. The server sets them, so an ask is never opened
  that the server would refuse as "not offered" (`deduction_case.rb:96-100`, the earn point).
- **Triggers (new):** `t_sc3_cupboard_tried`, `t_sc3_ask_manager`, `t_sc3_ask_developer`, `t_sc3_record_book`,
  `t_sc3_record_scanner` (§6).
- **Timers:** all three start on `sc3_cupboard_tried` (§18.3). `sc3_pass_wait_ms` is an ERB local (120000) at the top of the
  file: the one number to tune after blind check 3.
- **Ink variables (m2-4).** Each ink declares the scenario globals it reads as "Synced scenario global" VARs:
  `sc3_bookkeeper.ink` gains `sc3_cupboard_tried` and `sc3_osei_week_told`; `sc3_manager.ink` gains `sc3_cupboard_tried`,
  `sc3_manager_checked_at_favour` and `se_intel_sc3_manager_parcel`; `sc3_developer.ink` gains `sc3_cupboard_tried`;
  `sc3_hax.ink` drops `sc3_hax_cupboard_asked`.
- **Choices.** HaX loses "Get me a pass for the IT cupboard." and `cupboard_pass`. Both askers: "Need a hand with
  anything?" gains `sc3_cupboard_tried`; "What's the locker-room code again?" becomes "What was it you needed?" (one line
  in the bark's template, hidden once the favour is done). Both confirms open "You take it out. Have you checked <Name>?".
- **Cell route:** `sc3_manager_parcel` gains a second route `{ "via": "npc", "id": "sc3_bookkeeper", "place": "Mabel Osei" }`
  (no `closedBy`; see F1). Its `text` is source-neutral: "Wren Halloway never signed for the drop parcel." The label
  stays "Halloway: never signed for it".
- **Brief and strings:** §10.1 and §18.8.

### 18.3 Both clocks

Both start at the first refusal at the cupboard door (`startOnGlobal: sc3_cupboard_tried`), never at load. Every player
reaches the door before any favour exists to fetch, so both clocks run for every player, including the early gambler.

| Clock | Timer | Delay from the door | Does |
|---|---|---|---|
| Pass | `sc3_it_pass_timer` | 120 s (`sc3_pass_wait_ms`, 120000) | gives the `sc3_it_pass` keycard (`card_id` `sc3_it_card`), a declared grant, and shows its hint toast; cancelled on `deduction_closed`. **[FP-B]** both actions carry `condition: !globalVars.sc3_pass_off`, so a favour done before 120 s leaves the timer firing and doing nothing (R2-1) |
| Pass notice | `sc3_it_pass_notice` | 120.5 s | sets `sc3_it_pass_sent` (**[FP-B]** conditioned on `!globalVars.sc3_pass_off`); HaX's phone message "Building IT have sent you a pass for the cupboard" (**[FP-B]** the two "sent a pass anyway" variants are gone: after a favour `sc3_it_pass_sent` is never set) |
| Van | `sc3_van_timer` | 240 s | sets `sc3_lunt_leaving`: Lunt's bark ("Van's due at the gate soon. Shout if you need me before I go.", 1.5 s) and his "Go on, catch your van." release choice; cancelled on `deduction_closed` |

Order from the door: Halloway's bark 1.5 s, Pike's 3 s, HaX's line 5 s, the pass at 120 s, Lunt's van at 240 s: the pass
lands two minutes before the van, so a waiter has the pass long before Lunt goes, and a gambler who backfires meets a van
clock that is sure to be running (§18.7). The 180 s from-load van timer of §6 and §15.11 is gone; the van bark can no
longer fire before the player has been to the door. The pass wait stays client-enforced (the validator's cheat-policy
warning on the grant stays accepted, §17.1).

### 18.4 The check lane, and the tell audit

**Osei's choice** (`sc3_bookkeeper.ink`, beside `ask_shelf`): `{sc3_cupboard_tried and not sc3_osei_week_told and not
deduction_closed} [Who's been in this week?]` → `ask_week`, once only (`sc3_osei_week_told`). Her answer, two lines:
- "Not Wren, for a start. She was at the landlord's Tuesday, sorting the café lease." (Fixes round 1, M1: Tuesday only; was
  "Monday and Tuesday ... away until Thursday".) Tagged `#set_global:sc3_osei_week_told:true #grant_fact:sc3_manager_parcel`.
- "Everyone else, the usual comings and goings. I don't keep a register, just the parcel book, and everything goes in that."

Her shipped `ask_shelf` line is trimmed to "I sign the parcels in. It all goes in the book." (no "when reception's empty").

**The claim that bears the answer out** (Wren's own café topic, two new lines): "I spent Tuesday at the
landlord's, signing my life away. Back in Thursday." (Fixes round 1, M1) and "My login stays open on the front desk PC while I'm
out. It always does, and I keep meaning to fix that." **Parity:** Pike's own topic gains one line, "Not that I've touched
it this week. Desk 7, headphones on, client crunch." (Fixes round 1, M1: "every day" dropped.) The login line counts as Wren-only colour, not as a claim.

**B1 and the elimination test (m2-1).** No line places any member at the front desk PC, or in the reception chair, on
Monday or Tuesday: Osei's answer places nobody there, HaX's signpost names no member and no job ("whoever minds the post"
is the riddle), and the "reception empty" wording is cut everywhere. The parcel book (Mon: Osei "taking it in") and the
scanner agree with Wren's week (Thu stationery is hers).

**DL8** is in §12 (opening table unchanged; door table new). At the door Halloway becomes clearable; Pike stays open
until the parcel book or the scanner.

**Elimination re-run with the parcel book and scanner (Fixes round 1, M1; re-read from the built files, 3 Dec 2026).**
The first test checked only the new lines; the red herring came from putting them beside the book. Every line that places a
member at reception or the front desk PC, by day, with the shipped text:

| Day | Lines that place someone | Who is placed |
|---|---|---|
| Mon (the post, from the front desk PC on Halloway's login) | the floor plan and house rules put Halloway at reception (`scenario.json.erb:1000`, `:677`); the parcel book and the scanner show Osei taking one packet in at 10:12 | Halloway is the receptionist and nothing says she was away; Osei is placed only as taking a parcel in, not at the PC. **No line places only Osei at reception.** Nobody's own line, Wren's, Osei's, Pike's or Lunt's, covers Monday except the book and scanner |
| Tue (the pickup) | Halloway away (her line, Osei's line); the book and scanner show Pike at the shelf at 16:40 | Pike |
| Wed | the book and scanner show Lunt's van run | Lunt |
| Thu | the book and scanner show Halloway's stationery | Halloway |

So Monday's post reads as "Halloway's login, maybe Halloway", the shared-login lesson, with no gap for Osei to fill, and
Wren's alibi still clears her only for Tuesday's pickup (`sc3_manager_parcel`). The scenario's `closingLine` and the HaX
notes already say a shared login names an account, not a person.

**Why the player can trust Osei.** At the door she is already clear by count once the forum is read (both `drop_handle`
places are taken by the front desk login and desk 7), so she posts under her own name; Lunt is clear by the floor plan.
"Check with someone you've cleared" is a chain the player can make.

**Tell audit (§17.3 stands, with one accepted exception).** Re-run in this pass by reading the changed files and the
compiled ink, not live (§18.9, F4):

| Shipped field | Halloway | Pike | Same shape? |
|---|---|---|---|
| Door bark, ask trigger, hub choices, "What was it you needed?", confirm first line | one template, tokens only | one template, tokens only | yes (P-e); both barks, triggers and hub gates are in the parity probe |
| `ask_own` colour | two lines (away Tue; login open) | one line (desk 7) | yes: both are the suspect's own claim, neither names a clue; the login line is Wren-only colour |
| Debrief notes keyed on `_asked` and `_favour` | server-only, post-close | server-only, post-close | yes |
| Hand-over writes `sc3_manager_checked_at_favour` | Halloway only | none | **listed difference**: a client-side ink write, but it records what the player knew (the Halloway cell's `se_intel`), so it is not a guilt signal; the global shows only in the post-close note |

**Accepted exception (m7): Osei's line.** `ink/sc3_bookkeeper.json` ships a line that clears Wren Halloway by name ("Not
Wren, for a start...") and carries `#grant_fact:sc3_manager_parcel`. It is innocence, not guilt, it matches "the server
holds the solution, best effort" (the client could always be read), and it is not Pike's tell. Blind check 3's auditors
must not flag it. Every other rule of §17.3 holds: no guilt-specific string in a client file, no tell word
(`box charger taped keycard`) in shipped mappings, credits, Lunt or HaX. The barks do name "spare keycard" and "charger",
as the asks always did (item tokens of the template, same shape for both).

### 18.5 Step recount, by lane

Rule (as §17.5, the every-confirm rule): every click on an object, door, container or panel is one step; a conversation
is the open, each choice picked, and the bye; marking the four members is one step; a phone message or bark is free; the
first refused door try is one step and a later open of the same door is another. HaX's pass ask (3 steps) is gone.
Forum read = members' PC plus two field picks (3 steps, optional: the book decides everyone). The plan's cap is 25.

| Lane (route) | With the forum read | Bare minimum | Notes |
|---|---|---|---|
| **Wait** | 14 | 11 | door try 1; floor plan 2; members' PC 3; two picks 4-5; door (pass in kit) 6; master key 7; drawer 8; book 9; case file 10; mark 11; call 12; confirm 13; Finish 14. The 120 s wait overlaps steps 2 to 5; about 60 s of it is idle |
| **Check** (Osei, then Halloway) | 23 | 20 | door try 1; floor plan 2; forum read 3-5; Osei (open, "Who's been in this week?", bye) 6-8; locker room keypad 9; lost property 10; spare keycard 11; Halloway (open, hand over, confirm) 12-14; door (guest card) 15; master key 16; drawer 17; book 18; pod: case file, mark, call, confirm, Finish 19-23. **[FP-B]** now 21 with the forum read, 18 bare: no door, master key or cupboard trip (§19.4) |
| **Gamble, Halloway** (safe: she is clear) | 20 | 17 | floor plan 1; door try 2; keypad 3; lost property 4; keycard 5; Halloway 6-8; door 9; master key 10; drawer 11; book 12; pod 13-17 (3 more with the forum read) |
| **Gamble, Pike** (backfires) | 25 | 22 | as the Halloway gamble to step 12 (locker 3 and the charger box instead of lost property and the keycard; the reward's `unlock_door` opens the cupboard **[FP-B]**: the reward is `unlock_object` on the reception drawer, so there is no cupboard trip; 23 with the forum read, 20 bare); torn book; then recovery by Lunt's key (open, one choice, bye 13-15), pedestal 16, scanner 17; pod 18-22. Recovery by Osei instead is 3 steps (open, choice, bye), 20 minimum (F1) |

The careful critical path, the wait lane, is **14**, as the plan's "about 15" (the pass ask goes, the door try comes in,
Osei's question is optional). The longest lane with every optional read is 25, at the cap and not over it. Counts are
the sheet's rule applied to the shipped bridges, not a live timing; the checked and declined bridges walk the same steps.

### 18.6 The gated final call (M4)

`verdicts.finalCall` is `{ "requiresAll": true, "requireGlobal": "sc3_parcel_record_seen" }` (engine support:
`deduction-runtime.js:651`, SC1 uses the same key). The global is set by `t_sc3_record_book` and `t_sc3_record_scanner`
on `item_picked_up:notes` for `sc3_parcel_book` and `sc3_lunt_scanner`, no condition, so a torn book still counts. Without
it a player who clears Lunt, Osei and Halloway at the door has only Pike left, and could call the case by elimination
without ever opening the cupboard, the book or "(a small box)".

While the gate is shut the pod laptop's board is in notes mode: marks are notes, no submit. `strings.notesHow` (DL43
requires it): "Once you've seen who signed for the parcel, make the call on HaX's laptop. He won't act on a name without
it." `closeRoute` gains "once you've seen who signed for the parcel". The gate is client-side, like SC1's; the server
still holds the solution and gates every consequence. The careful bridge asserts notes mode and no submit before the
parcel record and the submit control after it.

### 18.7 The backfire tear pairs (M5)

The server earns all of Pike's cells **before** his reward and `onBackfire` run (`deduction_case.rb:496`, then the reward and
`onBackfire` at `:501-504`); the client grants the answer's facts and only then runs the effects, and `tamper()` fades the first listed cell
that is neither held nor faded (`deduction-runtime.js:1155-1170`, the `ids.find` line). So `sc3_developer_parcel` is
always held when the tamper runs and is never faded. The list order is manager, bookkeeper, developer, courier; the two
`deduction_tamper` actions each take the first free cell. The reachable pairs:

| Halloway's parcel cell when Pike's favour runs | First tear ("A page is torn from the parcel book.") | Second tear ("A second page is gone as well.") | Book variant shown |
|---|---|---|---|
| **Not held** (no Osei check, no Halloway favour) | Halloway's, **Thu** | Osei's, **Mon** | Mon and Thu torn: Tue (Pike) and Wed (Lunt) lines stay |
| **Held** (Osei's check, or Halloway's favour first) | Osei's, **Mon** | Lunt's, **Wed** | Mon and Wed torn: Tue (Pike) and Thu (Halloway) lines stay |
| **Book or scanner already read** (all held) | none: `emptyText`, once | none | the full text |

Both pairs have an existing book variant, so none was added (`scenario.json.erb` lines 744 to 764: the two pair
variants, then one per torn cell). Pike's Tuesday line always stays readable and always grants his cell;
`deduction_faded_sc3_developer_parcel` stays false. `bridge-sc3-favours-backfire` asserts Thu and Mon torn (no check);
the new `bridge-sc3-favours-backfire-checked` asserts Mon and Wed torn, Tue intact, the developer fade global false, Pike's
cell held, Halloway's cell held, and Pike's role global only. If that ever fails, stop and report; do not add a variant.

### 18.8 The near-miss label, debrief notes and strings

- **"(a small box)".** `sc3_developer_parcel.label` is "Pike: signed for Tuesday's 'shelf_life' packet, off the shelf (a small box)" (**[FP-B]** now "(a small box, taped shut)" from the ERB local `sc3_parcel_look`; `nil` restores "(a small box)", §19.1). It keeps "signed" so the cell still reads against the profile part; `text` and `place` are unchanged. The
  charger box still reads "A small charger box, taped shut." and the forum still says "Small box.": the player joins the
  three ("the thing in my bag is the drop parcel, and I nearly handed it back"). A cell label ships only once the cell is
  earned (`apply_deduction_public_view!` deletes unearned `intelFacts`, `deduction_case.rb:180-189`; the skeleton carries
  only suspect and slot, `:213-224`), so the label cannot leak early on a static read; the live grep is open (F4).
- **Debrief notes** (server-only, post-close; build wins where §4's list differs):
  - Pike, asked and not helped: "Dario Pike asked you a favour too. His charger box was the drop parcel. Handing it over
    would have cost you two pages of the parcel book, and the drop would have walked out with him." (was "Fetching it").
  - Pike, **new** (`sc3_has_charger_box && !deduction_favour_sc3_developer`): "And the parcel was in your bag the whole time."
  - Wren, three, by condition: helped and checked (`deduction_favour_sc3_manager && sc3_manager_checked_at_favour`): "You
    checked Wren Halloway before you helped her. That's how a favour is safe. Building IT still cancelled your day pass."; helped and not checked: "You helped Wren Halloway before checking her. She was clear, and the favour cost no more than the day pass." (**[FP-B]**; was "This time it was only a keycard."); asked and not helped: "Wren Halloway asked a favour
    too. She was clear: one question to Mabel would have told you so."
- **Strings.** `stakesHidden`: "The stakes are not known. HaX will tell you what each name meant once the call is made."
  (it still begins with the engine default, DL9, and the old "favour costs you evidence" sentence is gone because the confirm
  and the backfire carry it); `notesHow` as §18.6. `disclosure` stays `hidden`.
- **The favour line is said once:** "favour" appears in HaX's opening only on the briefing paths (the brief and the board
  lost theirs) and in the confirms.

### 18.9 Findings: where the build disagrees with, or goes beyond, the plan

Recorded, not fixed. The build wins in this sheet.

- **F1 (behaviour beyond the plan; CLOSED in Fixes round 1, M2): Osei's check was a second way to recover Halloway's torn cell.** The `npc` route now carries `closedBy: deduction_faded_sc3_manager_parcel` (`scenario.json.erb`, the Osei route of `sc3_manager_parcel`), and Osei's "Who's been in this week?" choice is hidden once that cell is torn (`not deduction_faded_sc3_manager_parcel`, VAR declared in `sc3_bookkeeper.ink`), so Lunt's pedestal key and the scanner are the only way back, as plan §1.3 says. Original finding: The new `npc` route on
  `sc3_manager_parcel` has no `closedBy`, and an `npc` route claim is judged only by that and by whether the player has met
  the NPC (`deduction_claim_ok?`, `deduction_case.rb:1016` and `:1019`; `claim_deduction_fact!` earns with
  `fade_check: false`, `:262`). So after Pike's backfire tears Halloway's Thursday page, a player who has not yet asked
  Osei can still ask her "Who's been in this week?" and earn the faded cell. Plan §1.3 and this sheet's older text (§12, §15.18)
  name the scanner (Lunt's pedestal key) as the recovery. It is a static reading, not run live. Effect: the gambler's
  penalty is cheaper than the plan says (3 steps, no Lunt, no pedestal) when the Osei choice is still unused. Lever if wanted: `closedBy: deduction_faded_sc3_manager_parcel` on that route.
- **F2 (design difference, harmless): the offers are gated through `onEarn` globals, not `se_intel_*` conditions.** The plan
  writes the ask trigger and bark conditions on `globalVars.se_intel_sc3_<role>_desk`; the build adds an `onEarn` block that
  sets `sc3_<role>_offer` and `sc3_offer_open` server-side and reads those instead (also what picks HaX's door variant).
  Same effect for a player; the validator accepts it. Wording of HaX's two door lines and the two barks also differs from
  the plan's drafts (§18.1 has the shipped text).
- **F3 (wording): `notesHow` differs from the plan.** Plan: "Once you've seen who signed for the parcel, come back here and
  HaX will make the call." Build: "Once you've seen who signed for the parcel, make the call on HaX's laptop. He won't act
  on a name without it." The plan allowed "here" only if the board opens
  only from the pod laptop and named "come back to HaX's laptop" as the alternative; the build uses the alternative
  form, and no packet note records the board-opens-only-at-the-pod check. DL43 is quiet.
- **F4 (unverified here, no live games): two proofs the plan asks for were not re-run in this pass.** The leak check
  (grep the bootstrap JSON and `/container` replies for "small box" and `shelf_life` against `sc3_developer` before the
  drawer is opened) and a screenshot of the pod laptop with the gate shut. The static read (§18.8) says no early leak.
  Blind check 3 or the next bridge run should record both.
- **F5 (RESOLVED in Fixes round 1, M1; see the re-run in §18.4): the elimination test in §18.4 holds for the lines the plan lists, but the shipped
  parcel book already shows Osei "taking it in" at reception on Monday (R1 text).** (Original reading.) A player who trusts Wren's week, Pike's
  "desk 7 every day" and the book could read Osei as the only member left near the front desk on Monday. She is already
  clear by count, so it cannot mislead the solve; whether it reads as a red herring is for the auditors.
- **F6 (pre-existing, not R3): the door-lane warning** (`DOOR1`) for the `sc3_floor` to `sc3_lockers` door (a 10 px gap
  against an 18 px body) is raised by the validator on the pre-R3 scenario as well. It is the sixth warning in §12.

### 18.10 DL8, validator, bridges

- **Validator**, `scripts/validate_scenario.rb scenarios/showcase_deduction_favours/scenario.json.erb --strict-social
  --no-graph`: 0 errors, 6 warnings (§12). DL9, DL42, DL43, DL44 quiet. The opening table and the door table are in §12.
- **Bridges** under `tools/playtest/showcase/`, one at a time: `bridge-sc3-favours` (careful, door first: opening and tip
  with no pass ask, no ask before the door, the door try, both barks, HaX's line, both asks, parity probe, Lunt's refusal,
  the pod laptop in notes mode, the 120 s wait in real time, the pass, master key, drawer, book, submit appears, "(a small
  box)" on Pike's label, the win), new `-checked` (door, forum, Osei: Halloway 3 of 3 and Pike 2 of 3, keycard fetched and
  handed over after "Have you checked Wren Halloway?", **[FP-B]** the favour opens the reception drawer with no key and costs
  the day pass (cupboard refused, no pass at 125 s, HaX's cancel text and start tip), nothing backfires, the "checked"
  note), `-backfire` (Pike first, no check: Thu and Mon torn), new `-backfire-checked` (Osei first: Mon and Wed torn),
  `-release`, `-lost` and `-declined` (door first; the 120 s is measured from the door; the van bark follows the door).

### 18.11 Fixes round 1 (`reviews/BLIND_FIXES_R3_BUILD_R1.md`)

- **M1:** Wren and Osei say Tuesday only; Pike's "every day" is gone; the elimination re-run with the book and scanner is in §18.4.
- **M2:** `closedBy` on Osei's route; her choice hides once Halloway's cell is torn. After a gamble, the way back is the scanner only.
- **Switches.** The pass wait is `sc3_pass_wait_ms` at the top of `scenario.json.erb`; HaX's two "Two minutes" lines are written from it, so
  one edit moves both (the pass and its follow-up timer are `sc3_pass_wait_ms` and `+ 500`). The van timer (`240000`) is a separate number.
- **Tell audit (review m5).** The one client-side difference stays as listed in §18.4: Halloway's `hand_over` writes
  `sc3_manager_checked_at_favour` from her own parcel cell's `se_intel`; Pike's has no such write. Neither Osei's nor HaX's ink
  reads that cell, and none is added: the global shows only in the post-close note and records what the player knew.
- **Bridges.** `bridge-sc3-favours` gains two leak checks before the drawer opens (J1.1b, J1.5a); new `bridge-sc3-favours-cardholder`
  (the guest card given through `window.npcGiveItem`, then the first try at the door). **[FP-B]** `-cardholder` is retired
  (§19.7).

## 19. FP-B: the favour pull (`showcase/SC3_FAVOUR_PULL_PLAN.md` rev 2, GO at review round 2; commits FP-1 `3be44dd13`, FP-2 `d9719e46a`, FP-3 `7a17f4b34`)

Owner answer `sc3_favour_pull = (a)`: the 120 s wait stays, the lever is the reward. Text is `handovers/SC3_FP_D_lines.md`
(cf0f7f5a0), placed as written. Where §18 and this section differ, this section wins. Three commits, in this order; FP-3
needs FP-2 (without the drawer reward, losing the cupboard would cost a favour-taker the parcel book).

### 19.1 FP-1: the parcel book matches the box (near miss in play)

ERB local `sc3_parcel_look = "a small box, taped shut"` after `sc3_pass_wait_words` at the top of `scenario.json.erb`.
Tuesday's line only (Pike's, never torn): the parcel book text and its five `textVariants` that keep Tuesday, the courier
scanner line, and Pike's cell label now read "(a small box, taped shut)". Monday's line (Osei) and the charger box's own
observations are unchanged. **Switch:** set `sc3_parcel_look = nil` and the book, scanner and label return to today's text
(the label to "(a small box)"). **Leak check:** the book ships only with the drawer's contents and Pike's label only once
earned; the bridges grep the bootstrap JSON and the `/container` replies for "taped shut" beside `D. Pike` or `sc3_developer`
before the drawer opens.

### 19.2 FP-2: every asker's reward is the reception drawer

Both `favours.*.reward` lists open with `{ "type": "unlock_object", "objectId": "sc3_reception_drawer" }`, then
`grant_fact` of the asker's tip. This replaces Pike's `unlock_door` on the cupboard and Wren's guest card (removed from her
`itemsHeld`; `sc3_keycard_returned` and its ink VAR removed). The tips read "The reception drawer is open to you on <Name>'s
say-so. The parcel book is kept there." The drawer's observation drops "Locked; ". The barks, `start` cues, `ask_favour`,
`code_again` and `favour_done` follow FP-D (one template per pair, tokens only): "Bring it back and I'll get the reception
drawer opened for you. The parcel book's in there."

**Drawer-already-open variant (D).** `sc3_drawer_open or deduction_favour_<other asker>`: "Bring it back and I'll owe you
one." / "I owe you one, then." The favour still pays every cell of the asker. D uses the other asker's flag only, never the
asker's own (the own flag can sync true mid-`favour_done`).

**Client-only global `sc3_drawer_open`** (declared false, with an ERB comment): set only by one HaX mapping on
`item_unlocked` for `sc3_reception_drawer` (the master-key opening). It is not in any reward, because a server write would
make it a server global and the client mapping a DL33 error. The favour's own opening is read from the
`deduction_favour_*` flags, which the server writes. `unlock_object` on a `safe` container in SC3 is first proved by the
`-checked` bridge.

### 19.3 FP-3: every favour costs the day pass

Both reward lists then run `set_global sc3_pass_off = true` and `revoke_card sc3_it_card` (`revoked_card_ids: []` declared).
`sc3_pass_off` is server-written once, never by the client (the plan's close trigger was dropped: DL33). `revoke_card` is not a
server-run action, so it reaches the client as an effect and the client syncs it; the server then holds the id grow-only
(`game.rb:988-997`) and its RFID checks refuse the card. "Recorded on the next sync, then grow-only" is the accurate summary;
a forged client that never syncs keeps the pass working (best effort, showcase only).

- **Timers (R2-1).** `sc3_it_pass_timer` actions `give_item` and `hint`, and `sc3_it_pass_notice`'s `set_global`, each carry
  `condition: !globalVars.sc3_pass_off`; `cancelOnGlobal` stays `deduction_closed`. A favour before 120 s leaves the timer
  firing and doing nothing (no pass, no toast). HaX's two "sent a pass anyway" mappings are removed.
- **The price is said before the fetch and at the confirm** (all gated on `not sc3_pass_off`, so a second favour never
  re-announces a dead pass): the asker's `ask_favour` and `code_again` ("Mind, you'd be in on my say-so then, so building IT
  would cancel any day pass of yours."), HaX's door line (offer variant), and one narrator line at `hand_over` ("Building IT
  will cancel your day pass."). `code_again` carries it for the desk-first player, who never sees `ask_favour`.
- **HaX's cancel text** is three mutually exclusive `global_variable_changed:sc3_pass_off` mappings (`onceOnly`, 1.5 s): C1
  pass pending ("The IT cupboard and its forum admin console are shut."), C2 pass held, cupboard never entered ("The card in
  your kit's dead: no cupboard, no forum console."), C3 cupboard already entered (the pass sentence only). They read
  `sc3_it_pass_sent` and the **client-only global `sc3_cupboard_open`**, set by one HaX mapping on
  `room_entered:sc3_it_cupboard` under the same guard as `sc3_drawer_open`. HaX's `start_tip` second line is "The reception
  drawer's open now. That's where the parcel book is kept." when `sc3_pass_off or sc3_drawer_open`.
- **Wren's notes** (true for a waiter too): checked "...That's how a favour is safe. Building IT still cancelled your day
  pass."; unchecked "...She was clear, and the favour cost no more than the day pass." Her `debriefLine` states her
  walk-out (shown only for a guilty asker). The closing line ends "And a favour's reward and its price are the same whoever
  asks: neither could tell you who was guilty. Only what happened afterwards did."

**Static guard (R2-6):** `test/js/sc3-client-only-globals.test.mjs` renders the scenario and asserts `sc3_drawer_open` and
`sc3_cupboard_open` appear only in `globalVariables` and in HaX `eventMappings` (one writer each), that `sc3_pass_off` has no
client write, that both rewards set it and revoke the card and name no client-only global, that no ink assigns or tags a write
of any of the three, and that every pass-timer action is conditioned (R2-1).

### 19.4 The lanes after the change

Steps by the every-confirm rule (§18.5). Times are estimates (door to book); the FP-P bridge logs measure door to book and
door to call (`LANE_TIMES` note in `-checked` and `-late`).

| Lane | Steps, with forum / bare | Door to parcel book (est.) | Cost |
|---|---|---|---|
| Wait (unchanged route) | 14 / 11 | about 145 s | none |
| Check, then help (Wren) | 21 / 18 (was 23 / 20) | about 90 s | the day pass; Osei clear by count |
| Gamble, Wren | 18 / 15 (was 20 / 17) | about 60 s | the day pass |
| Gamble, Pike | 23 / 20 (was 25 / 22) | about 60 s (torn book) | the day pass, two pages, the drop walks out |

The gain from door to call is smaller than to book: a waiter reads during the 120 s, a favour-taker reads afterwards.

### 19.5 Validator and ink checks

`scripts/validate_scenario.rb ... --strict-social --no-graph` on the `.erb`: 0 errors, 9 warnings after FP-3. The shipped file's
seven (ink narrator voice; DOOR1 on `sc3_floor` south to `sc3_lockers`; HaX `timedConversation` delay; the pass grant is a
declared grant; the timer give plus other actions; DL8 for `sc3_corner_pedestal` and for `sc3_reception_drawer`) plus the two
expected from the plan: `sc3_it_card` is both granted and revoked, and the server does not read a `give_item` condition. No
DL14, no DL33. inkcheck and loopcheck clean on `start` and `hub` of all five inks, and over a state matrix of the askers'
knots; dialoguelint no hits.

### 19.6 Tell audit

The cost is in `reward` (server) and is the same for both askers; the price lines, the confirm clause and HaX's text are the
same for every asker and name no one; `sc3_pass_off` names no role. Pike's "I'll get the reception drawer opened" hints at odd
access, which is a fair hint, not a red herring (plan M5). §17.3's rule holds: no guilt-specific string in a client file. The
one listed difference of §18.4 (Wren's `checked_at_favour` write) is unchanged.

### 19.7 Switches and bridges

| Change | Switch |
|---|---|
| FP-1 | `sc3_parcel_look = nil` |
| FP-2 | `git revert 7a17f4b34` then `git revert d9719e46a`; never the reward arrays alone (the ink would promise the wrong thing) |
| FP-3 | `git revert 7a17f4b34`. Data-only test: delete the `sc3_pass_off` and `revoke_card` entries from both rewards (the price lines would then be untrue) |
| The wait | `sc3_pass_wait_ms`, unchanged |

**Bridges** (`tools/playtest/showcase/`): `-checked`, `-backfire-checked` and the new `-late` are now in the sweep's JOBS.
`-checked`: price in `code_again` and at the confirm, drawer open with no key, `sc3_pass_off`, cancel text, no pass or toast at
125 s, one refused door try, HaX start tip. `-late`: the pass is waited out and held, then Wren's favour; the pass stays in the
kit but `revoked_card_ids` holds `sc3_it_card` after a reload, and the cupboard refuses it. `-backfire`: Pike's label ends
"(a small box, taped shut)" straight after the hand-over and before the book, Osei marked Not an agent before the scanner,
Wren's `code_again` then gives the drawer-already-open variant. `-backfire-checked`, `-declined` (the box now fetched and kept),
`-lost` and the main wait bridge (master-key order: `sc3_drawer_open` true, Pike's `code_again` gives the variant and still states
the price) carry the new strings. `-release` needed no change. **`bridge-sc3-favours-cardholder` is retired:** its card came from
Wren's guest card through `window.npcGiveItem` (gone), and no card can exist before the door now. The file stays, out of JOBS.
