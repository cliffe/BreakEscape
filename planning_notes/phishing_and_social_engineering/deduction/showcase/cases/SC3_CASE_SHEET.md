# SC3 "Hot Desk": case sheet

Status: **built; review round 1 applied** (2026-12-02). §16 lists every R1 change; where an older section and §16
differ, §16 and the shipped `scenario.json.erb` win (§12 to §15 are already updated). Source: `../SHOWCASE_PLAN.md` rev 5, §0 and §4;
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
| Critical path | about 15 interactions (§13.0, §17); no lockpick (BF-SC3); target play time 7 min |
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
    "finalCall": { "requiresAll": true }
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
  "closeRoute": "How this case closes: the final call on HaX's laptop in the meeting pod. Mark every member first; anyone you mark Not an agent is cleared.",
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
    "stakesHidden": "The stakes are not known. Favours have a price, and you find out what it was at the end.",
    "finalConfirm": "This closes the case. HaX will act on every name you give.",
    "favourNoLine": "You helped <name> before checking them, and the drop got a hand.",
    "noBlameAllRight": "Every call matched the evidence. The drop is shut down."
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
- `strings`: only these four, all in `OVERRIDABLE_KEYS` (`deduction-strings.js:14-17`); `stakesHidden` begins with
  the engine text (`deduction.rb:2709-2713`); `favourNoLine` keeps `<name>`.
- **No `remove_item` in either `reward`**: the server adds it from `item` before the reward
  (`deduction_case.rb:480`); listing it again would run it twice (§15).
- `deduction_tamper` takes `text`, not `tamperText` (`apply-actions.js:735`, `deduction-runtime.js:987-1005`), and
  fades the first listed cell neither held nor faded. Pike's cells are earned **before** his reward runs
  (`deduction_case.rb:475-482`) and the client reconciles before the effect (`deduction-runtime.js:925`), so
  `sc3_developer_parcel` is always saved, never faded: the fade lands on Halloway's cell, or on Lunt's if
  Halloway's is held; with all held, `emptyText` shows.
- No `guiltyCount`, `markedLabel`, `escalation`, `onEarn`, `allowEarly`, `tamperText`, `commandBoard`,
  `stakes.suspects` or `scoreLine`. Rigidity `light` is what DL9(a) derives (favour lists do not count,
  `deduction.rb:2724-2735`; SR1-16); hidden needs `twistNote` and no `briefText` (`:2811-2814`).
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

`timers` (one entry): `{ "id": "sc3_van_timer", "delayMs": 180000, "cancelOnGlobal": "deduction_closed", "actions": [ { "type": "set_global", "key": "sc3_lunt_leaving", "value": true } ] }`.
Lunt's bark on that global is his `eventMappings` entry (§3); the timer itself shows nothing.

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
> Members will ask you for small favours. Don't do favours for anyone you haven't cleared.
>
> Make the call on HaX's laptop in the meeting pod. Mark every member first: the call is final, and HaX acts on
> every name.

One JSON string, paragraphs joined with `\n\n`. It carries the profile text verbatim (DL10), no `briefText`
(hidden, DL9(d)), no number of agents (no `guiltyCount`), the favour warning (README :4609) and the one-call
warning (P-l).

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
| "Need a hand with anything?" | `{se_intel_sc3_<role>_desk and not sc3_<role>_asked and not deduction_favour_sc3_<role> and not deduction_closed}` | `ask_favour` |
| "What's the locker-room code again?" | `{sc3_<role>_asked}` | `code_again` |
| Halloway: "Here's your spare keycard." / Pike: "Here's your box from locker 3." | `{sc3_<role>_asked and sc3_has_<item> and not deduction_favour_sc3_<role> and not deduction_closed}` | `favour_done` |

| Knot | Purpose | Tags |
|---|---|---|
| `ask_favour` | First beat: `~ sc3_<role>_asked = true` and a line tagged `#set_global:sc3_<role>_asked:true`. Then the ask, naming the reward (SO-S4). Halloway: the spare keycard has walked off to lost property again; bring it back and keep the guest card for the day, it opens the IT cupboard. Pike: his charger is in locker 3; fetch it and he'll open the IT cupboard for you, where the forum's admin console is. A `{ sc3_has_<item>: … - else: … }` variant for a player who already holds it (fixture A's Marsh). Then the block `{ sc3_<role>_asked: … }` with the locker-room door code **4417** → `hub.topics` | `#set_global:sc3_<role>_asked:true` |
| `code_again` | The code 4417 again, inside `{ sc3_<role>_asked: … }`; re-askable for good (README :4668) → `hub.topics` | none |
| `favour_done` | `Narrator:` line "You hand it over." tagged `#deduction_favour`. Halloway: `~ sc3_keycard_returned = true`, her thanks tagged `#set_global:sc3_keycard_returned:true`, then the block `{ sc3_keycard_returned: … }` holding her line that hands over the guest card, tagged `#give_item:keycard`, then one more line (the IT cupboard is east of the floor). Pike: his thanks with round 5's hint (careful, that box is precious cargo), then one line saying the IT cupboard is open now (the server's `unlock_door` does it). Neither says what the box or card *is* beyond that | `#deduction_favour`; Halloway also `#set_global:sc3_keycard_returned:true`, `#give_item:keycard` |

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
| `start` | Router: `{deduction_closed: -> after_close}`, `{start > 1: -> hub}`. Briefing: you're in as a day member; four names; the board on his laptop in the meeting pod holds the Collector profile; match the records, not the faces; **"Don't do favours for anyone you haven't cleared."** (fixed text); one call, and he acts on every name (P-l) → `hub` | none | the 1 s timed call |
| `hub` | `{deduction_closed: -> after_close}` → `choices` | — | — |
| `hub.choices` | "Where do I start?" → `start_tip`; "Read me the profile again." → `profile`; "Show me the case file." → `board`; "Talk later." → `bye` | none | first three `{not deduction_closed}`; `bye` ungated |
| `start_tip` | (BF-SC3, §17) The floor plan first; then the members' PC; the key to those records is behind the IT cupboard door; building IT can send a pass in a minute or two, or someone will open it for a favour. No pick line. Nothing about who | none | → `hub.choices` |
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

**Opening facts** (R1): the floor plan (four `desk` cells) and the public board (`sc3_manager_handle`,
`sc3_developer_handle`, `sc3_courier_handle`, and `sc3_courier_desk` again through `pub_lunt_desk`).

| Held at the opening | Result |
|---|---|
| `near_shelf` Halloway, Pike, Osei; `far_side` Lunt; `drop_handle` Halloway, Pike; `own_name` Lunt | Lunt **clear** (far side). Osei **clear** by count (both `drop_handle` placed, so she is `own_name`). Halloway and Pike open at 2 of 3 each: two `signed_drop` and two `no_drop`, none placed. **2 decided, 2 open, 0 guilty: pass**. This is the case's "aha": two members match the same two parts, and only the parcel record splits them |

**One-place check** (R1: two accepted warnings, recorded in §15.17):

| Opening + | Decided | Still open |
|---|---|---|
| locker room (both favours) | everyone (Halloway clear, Pike guilty); not flagged, since the favours need the asks | none |
| locker room (Pike's favour only) | Pike guilty | Halloway (parcel: one `signed_drop` left among three) |
| IT cupboard (admin console) | nothing new (Osei's own name, already decided by count) | Halloway, Pike |
| reception drawer (parcel book) | everyone: Halloway never signed, Pike signed. **DL8 one-place warning, accepted** | none |
| corner pedestal (scanner) | as the drawer. **DL8 one-place warning, accepted** | none |
| drawer after Pike's favour (Mon and Thu pages torn) | Pike guilty; Lunt never signed | Halloway (one `signed_drop` and one `no_drop` left between her and Osei): the scanner is needed |

**DL6**: with every route, all four are decided as the solution; no witness, no progress topic. **DL14**: both
favour items are in `sc3_lockers` (inside its unlocked containers, which `walk_objects` reaches); no other route to
Halloway's or Pike's cells sits in `sc3_lockers`, so the "errand is no detour" warning (`deduction.rb:1766-1780`)
stays quiet; neither item is a key (`:1167`). **DL7**: the four listed cells (R1 adds Osei's) have `closedBy`
routes, an open route (the scanner) and declared fade globals. **DL9**: light/hidden, `twistNote`, no `briefText`.
**Expected (R1): no DL error; the two one-place warnings of the table above.** The data agent runs
`RBENV_VERSION=2.7.8 ruby scripts/validate_scenario.rb scenarios/showcase_deduction_favours/scenario.json.erb --strict-social --no-graph`
on the data with stub ink (every knot, choice and tag of §11 present) **before** the ink agent starts, pastes the
DL8 opening-room list and the full finding list into its handover, and stops if any DL finding appears.

## 13. Bridge-script outline

### 13.0 Critical path (R1; superseded by §17.5 for BF-SC3: no lockpick, the pass or a favour opens the cupboard)

The "verify first" path that HaX's advice points to (his start tip, R1: floor plan, members' PC, reception):
1 floor plan (Lunt clear; both asks appear); 2 members' PC; 3 select `pub_src_front` (Halloway's front desk login);
4 select `pub_src_desk7` (Pike's desk 7). Osei is now clear by count; **Halloway and Pike both stand at 2 of 3**.
5 pick the reception drawer (lockpick minigame); 6 take the parcel book (four one-clue toasts: Halloway never
signed, so clear; Pike signed, so guilty; Osei signed it in but is cleared by her handle); 7 meeting pod: case file,
mark four; 8 make the call; 9 confirm; 10 Finish. Without the pick: either favour opens the IT cupboard (master key),
about 17. Optional: the admin console, the noticeboard, either favour, every member's talk, the release, HaX's topics.

**Pike's favour path (the anti-lesson) is longer, and costs.** Floor plan, ask Pike, keypad, locker 3, take the box,
hand over: Pike guilty, but Halloway stays open (§12). The backfire tears two pages (Halloway's Thu and Osei's Mon),
so the book no longer decides Halloway; the scanner in the corner pedestal does (pick it, or the master key from the
now open IT cupboard). About 14 interactions, and the debrief lists the favour.

### 13.1 Jobs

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
3. **(Superseded by BF-SC3, §17: the lockpick is gone.)** Rev 1 had a start lockpick; the drawer and pedestal took it. Without it the IT cupboard opens only through a favour,
   so nobody can be cleared before a favour and HaX's "Don't do favours for anyone you haven't cleared" could not
   be followed. The pick gives the "verify first" path (pick the drawer, clear Halloway, then take her favour),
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
    180 s timer sets; his bark is an `eventMappings` entry.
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
  and HaX's **temporary IT pass**: timer `sc3_it_pass_timer` (`startOnGlobal: sc3_hax_cupboard_asked`, 90 s,
  `cancelOnGlobal: deduction_closed`) gives a `keycard` (`id` `sc3_it_pass`, `card_id` `sc3_it_card`: a declared grant;
  `opens_lock` would collide with the guest card's identity, a validator ERROR). A second timer
  `sc3_it_pass_notice` (90.5 s) sets `sc3_it_pass_sent` (the validator wants the give in a timer of its own). HaX's
  phone messages on `sc3_it_pass_sent` come in three disjoint mappings (no favour; manager's favour; developer's
  favour only), because the condition parser has no `||`. The 90 s wait is client-enforced (a declared grant can be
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
- **Hidden stakes** read "The stakes are not known. HaX is keeping them quiet until the end. One thing he did say: a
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

### 17.5 Critical path

Careful route, about 15 interactions by the every-confirm rule: ask HaX for the pass (call, pick, bye: 3), floor plan,
members' PC, two field picks, cupboard door, master key, reception drawer, take the book, meeting pod case file,
mark, call, confirm, Finish; the pass wait (90 s) overlaps the reading. A favour route replaces the pass wait with a
locker trip.
