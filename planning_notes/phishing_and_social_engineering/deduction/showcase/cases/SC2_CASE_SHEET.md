# SC2 "Lamplight": case sheet

Status: **ready for the data and ink agents** (2026-12-02). Sources: `../SHOWCASE_PLAN.md` rev 5, §0 (shared rules,
parity checklist, §0.4 Finish pattern, §0.6 wiring rules) and §3 (SC2); `../reviews/SHOWCASE_R1.md` (SR1-1, SR1-4,
SR1-5, SR1-21, SR1-22, SR1-30, SR2-3, SR2-6, SR2-12, SR2-13, SR3-5, SR3-6, SR4-8; R4 "SC2's KO and Respawn");
fixture A (`test_social_deduction_a`: Eldritch framing, accuse/act/ko, HaX's unique-item knot, the sanctum Finish
pattern, coats with `textVariants`, the OSINT forum, hidden foes), fixture C (escalation, warned closes), fixture D
(`deduction_tamper`, `observationVariants`, `revealsFacts` items). This sheet is the build contract: where it and the
plan differ, this sheet wins, and §15 lists every difference.

Lesson in one line (the debrief's closing line says it): *one sign is never proof, and trust is a call too:
vouching for someone is an access decision with the same weight as an accusation.*

## 1. Identity and scope

| Item | Value |
|---|---|
| Scenario id and folder | `showcase_deduction_verdicts` → `scenarios/showcase_deduction_verdicts/` (plan §1) |
| Files | `scenario.json.erb`, `mission.json`, `ink/sc2_*.ink` + compiled `ink/sc2_*.json` (7 stories, §11) |
| Player-facing title | "Lamplight" (`social.deduction.title`, credits title) |
| Framing | Eldritch Hacker, find the cultists; `verdictNoun` "Cultist" / "Not a cultist"; `markedLabel` "cult sign"; **no `guiltyCount`** |
| Features (plan §3) | `trust` verdict (vouch) with `onRightClear` / `onMissedGuilty`; own-story `#verdict:accuse`; handler `#verdict:act:<s>` and named `#verdict:accuse:<s>` on a `count: 1` unique-item clue (§3.5); KO verdict `anytime` with the first-punch warning and KO reconcile; warned `#verdict_close`; `reveal: "now"`; costly stakes with `cost: true`; escalation (`lose_ally`, `deduction_tamper`, a forced warned close); `onEarn`; `markedAtLeast`; `all` + `has`; server-earned cell route (`revealsFacts` on a KO drop); end-game gate on the count globals (§0.4) with `reveal_hostiles` into an unloaded room; `player_ko` loss trigger and a `once: false` trigger; nudge; `closeHint`, `closeRoute`; debrief notes |
| Cast | 4 suspects, 1 witness (curator), 1 phone handler (HaX), 3 hidden foes by role |
| Rooms | 5 |
| Critical path | 25 interactions, every confirm counted (§13.0, R2); target play time 9 min |
| Combat | **on** (no `disableAttacks`); the curator is `koImmune` |
| Prefixes | every id, global, task and trigger in this case starts `sc2_` or `t_sc2_` |

## 2. Rooms, doors and placements

Positions are tiles relative to the room, inside the walls (10x10 floor: x 1 to 8, y 2 to 8; 10x6 floor: x 1 to 8,
y 2 to 4). Every side has a single door, which the engine places.

| Room id | `type` | Size | `door_sign` | Lock | `connections` |
|---|---|---|---|---|---|
| `sc2_foyer` (start) | `room_m09_front` | 10x10 | "Foyer" | none | `north: sc2_reading_room`, `east: sc2_security` |
| `sc2_reading_room` | `room_m09_reading` | 10x6 | "Reading room" | none | `south: sc2_foyer`, `west: sc2_society_office`, `north: sc2_undercroft` |
| `sc2_security` | `room_security` | 10x10 | "Security office" | `"locked": true, "lockType": "key", "requires": "sc2_security_lock", "keyPins": [40, 25, 55, 30], "difficulty": "easy"` | `west: sc2_foyer` |
| `sc2_society_office` | `room_m09_office` | 10x10 | "Society office" | `"locked": true, "lockType": "pin", "requires": "3107"` | `east: sc2_reading_room` |
| `sc2_undercroft` | `room_m09_restricted` | 10x10 | "The Undercroft. It opens when the case is closed." | `"locked": true, "lockType": "rfid", "requires": "sc2_undercroft_seal"` (no card exists: only `stakes.onClose` opens it, DL35; a key lock would yield to the lockpick) | `south: sc2_reading_room` |

`startRoom: "sc2_foyer"`, `startPosition: { "x": 5, "y": 5 }`.

Placements (every object and person NPC has this `position`; HaX, a phone NPC, has none):

| Room | Thing (id) | Position |
|---|---|---|
| foyer | Mr Dunmore `sc2_curator` | 7, 3 |
| foyer | sign-in sheet `sc2_signin_sheet` (on the desk) | 3, 3 |
| foyer | cloak cupboard `sc2_cloak_cupboard` | 1, 8 |
| foyer | case notes `sc2_case_file` (on the desk) | 6, 2 |
| reading room | Ines Calloway `sc2_archivist` | 2, 4 |
| reading room | Barnaby Quist `sc2_collector` | 4, 4 |
| reading room | Thea Morrow `sc2_lecturer` | 6, 4 |
| reading room | Silas Penhallow `sc2_caretaker` | 8, 3 |
| security | CCTV monitor `sc2_cctv` (on the desk) | 4, 4 |
| security | shift notes `sc2_shift_notes` | 5, 4 |
| security | lecture flyer `sc2_flyer` (the guard's noticeboard; not in the foyer, §15.3) | 8, 2 |
| Society office | Society PC `sc2_society_pc` (on the desk) | 4, 4 |
| Undercroft | the lantern `sc2_lantern` | 5, 3 |
| Undercroft | acolyte `sc2_role_acolyte_1` (hidden) | 2, 7 |
| Undercroft | acolyte `sc2_role_acolyte_2` (hidden) | 7, 8 |
| Undercroft | lamplighter `sc2_role_lamplighter` (hidden) | 6, 5 |

### 2.1 Objects in full

`takeable` is `false` unless stated. Only `sc2_flyer` and `sc2_cctv` have `triggerOnInteract` (both unlocked, no
`contents`, no minigame, not takeable: DL25 and DL26 quiet; fixture A's `a_camera` is the same shape).

- **`sc2_case_file`**: `"type": "case-file"`, `"name": "Case notes"`, `"observations": "Your notes on the four members. Calls are made to their faces, through the curator, or through HaX."`, `"minigameData": { "mode": "deduction" }`. No `allowSubmit` (no final call), no top-level `mode` (DL20b).
- **`sc2_signin_sheet`**: `"type": "notes"`, `"sprite": "aes_clipboard1"`, `"name": "Sign-in sheet"`, `"takeable": true, "readable": true`, `"observations": "The guest sign-in sheet for tonight's late opening."`, `"text": "Pale Lantern Society, late opening. Lecture, main hall, 20:00 to 21:00. Signed in for the lecture: B. Quist (patron), front row. Dr T. Morrow (speaker). Staff do not sign in."`.
- **`sc2_flyer`**: `"type": "notes"`, `"sprite": "notice_board1"`, `"name": "Lecture flyer"`, `"readable": false`, `"observations": "A flyer for tonight's lecture, pinned up by the guard, with the speaker's photograph."`, `"triggerOnInteract"`: `[ { "type": "hint", "title": "Lecture flyer", "message": "'Lights Under the Moor: folk lanterns of the south-west.' Tonight's speaker, Dr Thea Morrow. In the photo, a small lantern tattoo shows on her wrist." }, { "type": "grant_facts", "facts": ["sc2_lecturer_sign"], "place": "the lecture flyer in the security office" } ]`. In the security office (§15.3).
- **`sc2_cloak_cupboard`**: `"type": "safe"`, `"sprite": "m10_cupboard1"`, `"name": "Cloak cupboard"`, `"locked": true, "lockType": "pin", "requires": "0412"`, `"observations": "The cloak cupboard. Guests' coats hang inside, behind a keypad."`, `"contents"` (four notes, each `"type": "notes", "takeable": true, "readable": true`; the names carry no member name, the `text` does; DL32 tie texts):
  - **`sc2_coat_archivist`**: `"name": "Grey cardigan"`, `"observations": "A grey cardigan on a hanger."`, `"text": "Ines Calloway's grey cardigan. In the pocket, a staff pass for the annex archive. Nothing else: no ring box, no card."`.
  - **`sc2_coat_collector`**: `"name": "Camel overcoat"`, `"observations": "A camel overcoat with a silk lining."`, `"text": "Barnaby Quist's camel overcoat. In the inside pocket, an empty ring box lined in black velvet, stamped with a lantern sigil. Whatever ring it holds, he is wearing."`, `"textVariants": [ { "condition": "globalVars.deduction_faded_sc2_collector_sign", "value": "A camel overcoat. The inside pocket has been slit and emptied. Someone got here before you." } ]`.
  - **`sc2_coat_lecturer`**: `"name": "Raincoat"`, `"observations": "A green raincoat, still damp."`, `"text": "Thea Morrow's raincoat. In the pocket, a card from the Lit Wick tattoo studio ('lantern designs a speciality') and a pass for a fantasy-art convention."`, `"textVariants": [ { "condition": "globalVars.deduction_faded_sc2_lecturer_sign", "value": "A green raincoat. The pockets have been turned out and are empty." } ]`.
  - **`sc2_coat_caretaker`**: `"name": "Donkey jacket"`, `"observations": "A heavy donkey jacket smelling of boiler oil."`, `"text": "Silas Penhallow's donkey jacket. In the pocket, a card from the Lit Wick tattoo studio ('lantern designs a speciality'), with a booking for a touch-up."`.
- **`sc2_cctv`**: `"type": "pc"`, `"sprite": "cctv_monitors1"`, `"name": "CCTV monitor"`, `"observations": "The annex cameras, recording tonight's late opening."`, `"triggerOnInteract"`: `[ { "type": "hint", "title": "CCTV, 20:10", "message": "The stair camera: Ines Calloway goes down to the Undercroft, and Silas Penhallow follows with his keys. The hall camera: Barnaby Quist turns his hand, and a sigil ring catches the light. There is only one like it." }, { "type": "grant_facts", "facts": ["sc2_archivist_where", "sc2_caretaker_where", "sc2_collector_sign"], "place": "the CCTV monitor in the security office" } ]`.
- **`sc2_shift_notes`**: `"type": "notes"`, `"sprite": "notes_notebook1"`, `"name": "Shift notes"`, `"takeable": true, "readable": true`, `"observations": "The night guard's notebook, left open."`, `"text": "Late opening. Society office door: 3107. Cloak cupboard: 0412 (guests' coats, do NOT let anyone rummage). Undercroft: shut by order of the Society. Not my key, not my problem."`. Not a clue; no trigger. Both codes are written only here (DL8: a closed room).
- **`sc2_society_pc`**: `"type": "osint-workstation"`, `"name": "Society PC"`, `"observations": "The Society's office PC, logged in to the members' forum."`, `"minigameData": { "siteIds": ["sc2_forum"], "start": "sc2_forum.requests" }`.
- **`sc2_lantern`**: `"type": "notes"`, `"sprite": "bankers_lamp1"`, `"name": "The lantern"`, `"readable": false`, `"observations": "A black iron lantern on a stone plinth. It should never be lit."`, `"observationVariants"`: `[ { "condition": "globalVars.sc2_seals === 1", "value": "The lantern, bound by one seal. The flame inside barely stands." }, { "condition": "globalVars.sc2_seals === 2", "value": "The lantern, bound by two seals. The flame inside is low and steady." }, { "condition": "globalVars.sc2_seals === 3", "value": "The lantern, bound by three seals. The flame inside is climbing." }, { "condition": "globalVars.sc2_seals === 4", "value": "The lantern, bound by four seals. The flame inside roars against the glass." } ]`. No `triggerOnInteract`: HaX's `object_interacted` mapping opens the seal talk (§3, §11.3).

Check (data agent; a check, not a decision): render each room once and confirm every listed tile is reachable; an
object on a desk tile must be reachable from an adjacent floor tile. A blocked tile moves to the nearest free tile in
the same room, recorded in the handover. Run `python3 scripts/check_door_alignment.py` and
`python3 scripts/predict_door_sides.py` on the `.erb`; the Society office (10x10, west of a 10x6 room) must not overlap
the foyer or the Undercroft (the validator's geometry check).

§0.6 ticks for this section: clue notes in `contents` are takeable and readable with `text` (the four coats); the
one PIN-locked container grants only through pickup triggers (§6); no locked object has `triggerOnInteract`.

## 3. NPC records

Every person NPC: `npcType: "person"`, `spriteSheet`, `spriteTalk: "assets/characters/<sheet>_talk.png"`,
`spriteVisemes: "assets/characters/<sheet>_visemes.png"`, `storyPath: "scenarios/showcase_deduction_verdicts/ink/<id>.json"`,
`currentKnot: "start"` (foes: their knot, below). No `voice` records yet (TTS is a later pass). No starter sprite.

| Id | `displayName` | `social.people` role | Room | `spriteSheet` |
|---|---|---|---|---|
| `sc2_archivist` | Ines Calloway | Archivist of the annex | reading room | `ruth_halloran` |
| `sc2_collector` | Barnaby Quist | Collector and patron | reading room | `robert_vance` |
| `sc2_lecturer` | Thea Morrow | Visiting lecturer | reading room | `delphine_arvanitis` |
| `sc2_caretaker` | Silas Penhallow | Caretaker | reading room | `frank_callahan` |
| `sc2_curator` | Mr Dunmore | Curator of the annex | foyer | `wendell_briggs` |
| `sc2_hax` | HaX | Your handler | phone | avatar only |
| `sc2_role_acolyte_1` | Acolyte | (not in `social.people`) | Undercroft | `operative_cipher` |
| `sc2_role_acolyte_2` | Acolyte | (not in `social.people`) | Undercroft | `operative_static` |
| `sc2_role_lamplighter` | Lamplighter | (not in `social.people`) | Undercroft | `nightshade` |

- **The four members** each carry one ticket in `itemsHeld` (P-a, P-d), dropped on a KO; same `type` and `name` on
  all four (DL32(f) items):
  `{ "type": "notes", "id": "sc2_ticket_<role>", "name": "Cloakroom ticket", "takeable": true, "readable": true, "revealsFacts": ["sc2_<role>_sign"], "observations": "A numbered cloakroom ticket.", "text": <below> }`.
  Texts: archivist "Cloakroom ticket 3. Deposited: one grey cardigan, a staff pass in the pocket. Nothing else."; collector
  "Cloakroom ticket 7. Deposited: one camel overcoat, and the ring box that goes with the ring he wears."; lecturer
  "Cloakroom ticket 9. Deposited: one raincoat, with a Lit Wick tattoo studio card in the pocket."; caretaker
  "Cloakroom ticket 12. Deposited: one donkey jacket, with a Lit Wick tattoo studio card in the pocket."
  No `koImmune`, no `taskOnKO` (no critical task sits in a member's talk).
- **`sc2_curator`**: `"koImmune": true`; `"itemsHeld": [ { "type": "key", "id": "sc2_security_key", "name": "Security office key", "takeable": true, "opens_lock": "sc2_security_lock", "keyPins": [40, 25, 55, 30], "observations": "A brass key on a museum tag." } ]`.
- **`sc2_hax`**: `"npcType": "phone"`, `"avatar": "assets/characters/agent_hax_v2_headshot.png"`, `"phoneId": "player_phone"`, `storyPath` and `currentKnot: "start"`, `"timedConversation": { "delay": 1500, "waitForEvent": "game_loaded", "targetKnot": "start", "skipIfGlobal": "sc2_briefed", "setGlobalOnStart": "sc2_briefed" }`. No `spriteSheet`, no `unlockable` (DL35). `eventMappings` (fixture A's shape):
  1. `{ "eventPattern": "global_variable_changed:sc2_ring_sighted", "condition": "globalVars.sc2_ring_sighted && !globalVars.deduction_closed && !globalVars.deduction_verdict_sc2_collector", "onceOnly": true, "delayMs": 600, "conversationMode": "phone-chat", "targetKnot": "ring_seen" }`
  1b. (R1, F1: the twin sighting) `{ "eventPattern": "global_variable_changed:sc2_photo_sighted", "condition": "globalVars.sc2_photo_sighted && !globalVars.deduction_closed && !globalVars.deduction_verdict_sc2_lecturer", "onceOnly": true, "delayMs": 600, "conversationMode": "phone-chat", "targetKnot": "photo_seen" }` (when the CCTV and the flyer land together, it queues behind the ring call)
  2. `{ "eventPattern": "global_variable_changed:sc2_found_out", "condition": "globalVars.sc2_found_out && !globalVars.deduction_closed", "onceOnly": true, "delayMs": 600, "conversationMode": "phone-chat", "targetKnot": "found_out" }`
  3. `{ "eventPattern": "object_interacted", "condition": "data.objectName === 'The lantern' && globalVars.deduction_closed && !globalVars.sc2_won && !globalVars.sc2_lost", "onceOnly": false, "cooldown": 3000, "delayMs": 400, "conversationMode": "phone-chat", "targetKnot": "lantern" }` (`object_interacted` carries `objectName`, `systems/interactions.js:934-938`; cooldown is read at `systems/npc-manager.js:1516`, `:1592`).
- **The foes**: `"behavior": { "initiallyHidden": true, "hostile": { "startHostile": true } }`; the lamplighter adds `"attackDamage": 15, "chaseSpeed": 130` (fixture A's warden). `storyPath` `.../ink/sc2_foes.json`, `currentKnot` `acolyte` (both acolytes) or `lamplighter`. Named by role (P-i, DL32(b)).
- **`social.characters.sc2_curator`** (the witness block, fixture A's shape with SC2's numbers):
  `influence: { global: "sc2_curator_influence", min: -100, max: 100, start: 0 }`; thresholds `wary` at −30
  (`setGlobal sc2_curator_wary true, clearOnRearm: true`), `refuses` at −45 (`endConversation`), `reports` at −60
  (`setGlobal sc2_curator_reported true`); `channels: { person: "sc2_curator" }`; `syncedVars: ["sc2_curator_wary",
  "sc2_curator_reported", "sc2_curator_questions", "sc2_curator_kind_given", "sc2_curator_thanked"]` (R1, F4). The four members have **no**
  `characters` entry (P-a).
- **`social.people`**, in this order: the four members, `sc2_curator`, `sc2_hax`, then four forum handles:
  `{ "id": "sc2_handle_bq", "name": "patron_bq", "role": "Forum handle" }`, `sc2_handle_tm` "tmorrow_talks",
  `sc2_handle_ic` "archive_ic", `sc2_handle_sp` "boilerman".

Top level: `"player": { "id": "player", "displayName": "Agent", "spriteSheet": "female_hacker_hood_v2" }`;
`"narrator": { "id": "narrator", "skipTextValidation": true, "voice": { "name": "Algenib", "style": "A low, dry narrator for a pulp horror evening.", "language": "en-GB" } }`;
`"show_scenario_brief": "once"`; no `disableAttacks`; `"startItemsInInventory"`: `{ "type": "phone", "name": "Your phone", "takeable": true, "phoneId": "player_phone", "npcIds": ["sc2_hax"], "observations": "HaX is on speed dial." }` and `{ "type": "lockpick", "name": "Lockpick", "takeable": true, "observations": "A slim set of picks, tucked into your cuff." }`.

### 3.1 The forum (`social.osint`)

```json
"osint": {
  "title": "Members' forum",
  "sites": [ {
    "id": "sc2_forum", "name": "The Lamp Room", "url": "lamproom.example", "type": "company-site", "logo": false,
    "pages": [ {
      "id": "requests", "title": "Reading-room requests", "path": "/requests",
      "blocks": [
        { "id": "req_head", "kind": "heading", "text": "Reading-room requests, this month" },
        { "id": "req_note", "text": "Members post under their own names. Requests go to the archivist." },
        { "id": "post_bq", "kind": "post", "author": "sc2_handle_bq", "date": "2 November", "text": "Requesting the Lantern Codex, the 1821 folio, for private study after the late opening. I will make it worth the Society's while." },
        { "id": "sig_bq", "kind": "field", "label": "Signed", "value": "B. Quist, patron", "fact": "sc2_collector_want" },
        { "id": "post_tm", "kind": "post", "author": "sc2_handle_tm", "date": "4 November", "text": "Could the reading room hold my slides for the talk, and the 1890s guidebooks to the coast? Nothing rare, I promise." },
        { "id": "sig_tm", "kind": "field", "label": "Signed", "value": "T. Morrow, visiting lecturer", "fact": "sc2_lecturer_want" },
        { "id": "post_ic", "kind": "post", "author": "sc2_handle_ic", "date": "5 November", "text": "The parish registers and the estate maps are back from repair. Ask me before you handle them." },
        { "id": "sig_ic", "kind": "field", "label": "Signed", "value": "I. Calloway, archivist", "fact": "sc2_archivist_want" },
        { "id": "post_sp", "kind": "post", "author": "sc2_handle_sp", "date": "6 November", "text": "Has the Lantern Codex been moved? I need to know which shelf it sits on tonight, and who has the case key." },
        { "id": "sig_sp", "kind": "field", "label": "Signed", "value": "S. Penhallow, caretaker", "fact": "sc2_caretaker_want" }
      ] } ] } ]
}
```

Each signature block carries its fact (fixture A's `post_codex_sig` pattern): the post holds the request, the
signature names the poster, and selecting the signature notes the cell.

## 4. The `social.deduction` block

Write it as below, key order as in fixture A. Every `text` and `label` is final.

```json
"deduction": {
  "title": "Lamplight",
  "verdictNoun": { "guilty": "Cultist", "clear": "Not a cultist" },
  "suspects": ["sc2_archivist", "sc2_collector", "sc2_lecturer", "sc2_caretaker"],
  "slots": [
    { "id": "sign", "label": "Signs on them", "perSuspect": "exactlyOne" },
    { "id": "where", "label": "During the lecture", "perSuspect": "exactlyOne" },
    { "id": "want", "label": "What they asked about", "perSuspect": "exactlyOne" }
  ],
  "clues": {
    "sigil_ring":       { "slot": "sign",  "label": "sigil ring",                    "marked": true, "count": 1 },
    "lantern_tattoo":   { "slot": "sign",  "label": "lantern tattoo",                "marked": true, "count": 2 },
    "no_sign":          { "slot": "sign",  "label": "no sign on them",               "count": 1 },
    "undercroft_stair": { "slot": "where", "label": "on the Undercroft stair",       "count": 2, "clause": "was on the Undercroft stair during the lecture" },
    "in_hall":          { "slot": "where", "label": "in the lecture hall",           "count": 2 },
    "lantern_codex":    { "slot": "want",  "label": "asked about the Lantern Codex", "marked": true, "count": 2, "clause": "asked about the Lantern Codex" },
    "other_books":      { "slot": "want",  "label": "asked about other books",       "count": 2 }
  },
  "profiles": [
    {
      "id": "keeper",
      "label": "Keeper",
      "text": "Was on the Undercroft stair during the lecture and asked about the Lantern Codex.",
      "parts": { "join": "all", "items": ["Was on the Undercroft stair during the lecture", "asked about the Lantern Codex"] },
      "rule": { "all": [ { "has": "undercroft_stair" }, { "has": "lantern_codex" } ] }
    },
    { "id": "lamplighter", "label": "Lamplighter", "text": "Shows two or more cult signs.", "rule": { "markedAtLeast": 2 } }
  ],
  "solution": { "sc2_archivist": null, "sc2_collector": "lamplighter", "sc2_lecturer": null, "sc2_caretaker": "keeper" },
  "brief": { "source": "scenario_brief" },
  "verdicts": { "allowed": ["accuse", "act", "trust", "ko"], "when": "anytime", "reveal": "now" },
  "closeHint": "Every member has a verdict. Tell HaX you're going down.",
  "closeRoute": "How this case closes: tell HaX you're going down. Anyone you haven't named goes down with you.",
  "stakes": {
    "rigidity": "costly",
    "disclosure": "brief",
    "briefText": "Every wrong call, and every cultist you miss, feeds the lantern.",
    "onRightGuilty": [],
    "onWrongGuilty": [],
    "onMissedGuilty": [
      { "type": "set_global", "key": "sc2_inside_help", "value": true, "cost": true, "condition": "!globalVars.deduction_closed",
        "_why": "Only a vouch for a cultist, before the close: an unnamed cultist is graded missed_guilty at the close and this list then runs at Finish, where the condition stops it. The lantern's cord gate reads it." }
    ],
    "onRightClear": [
      { "type": "set_global", "key": "sc2_lifted", "value": true, "condition": "!globalVars.deduction_closed",
        "_why": "Only a right vouch, before the close: an unnamed innocent is graded right_clear at the close (deduction_case.rb:418) and must not lift a seal." }
    ],
    "escalation": [
      { "wrongCount": 1, "actions": [
        { "type": "lose_ally", "npc": "sc2_curator", "global": "sc2_curator_gone", "text": "Mr Dunmore has seen enough. He takes his coat and leaves the annex." },
        { "type": "deduction_tamper", "facts": ["sc2_lecturer_sign", "sc2_collector_sign"], "text": "Someone has been through the coats.", "emptyText": "Someone has been through the coats, but you got there first." }
      ] },
      { "wrongCount": 2, "actions": [ { "type": "set_global", "key": "sc2_found_out", "value": true } ] }
    ],
    "solvedTask": "sc2_case_solved",
    "scoreLine": true,
    "onClose": [ { "type": "unlock_door", "room_id": "sc2_undercroft" } ]
  },
  "onEarn": {
    "sc2_collector_sign": [
      { "type": "set_global", "key": "sc2_ring_sighted", "value": true, "condition": "!globalVars.deduction_verdict_sc2_collector && !globalVars.deduction_closed" }
    ],
    "sc2_lecturer_sign": [
      { "type": "set_global", "key": "sc2_photo_sighted", "value": true, "condition": "!globalVars.deduction_verdict_sc2_lecturer && !globalVars.deduction_closed" }
    ]
  },
  "markedLabel": "cult sign",
  "nudge": true,
  "strings": {
    "stakesCostly": "Stakes: a wrong call will change what you can do next. Every wrong call, and every cultist you miss, feeds the lantern.",
    "noBlameAllRight": "Every call matched the evidence. The lantern has nothing to feed on.",
    "noBlameRuleMisread": "The signs were in your hands. Hold each line of the profile against them, one at a time: one sign alone is never a profile.",
    "noBlameWorkedOut": "You saw them for what they were. Naming them is what stops them."
  },
  "debrief": {
    "closingLine": "One sign is never proof: Morrow's lantern tattoo was real, and only the profile's combination told her apart from the guilty. Trust is a call too. Vouching for someone is an access decision, and it is as final as an accusation.",
    "notes": [
      { "suspect": "sc2_archivist", "condition": "globalVars.deduction_outcome_sc2_archivist === 'wrong_guilty'", "text": "Ines Calloway was on the stair because the stores are hers, and the forum shows she asked about registers and maps, never the Codex." },
      { "suspect": "sc2_lecturer", "condition": "globalVars.deduction_outcome_sc2_lecturer === 'wrong_guilty'", "text": "Thea Morrow's tattoo is one sign. She gave the lecture in the hall and asked for her slides, not the Codex: one sign, no profile." },
      { "suspect": "sc2_collector", "condition": "globalVars.deduction_outcome_sc2_collector === 'missed_guilty'", "text": "Barnaby Quist wore the only sigil ring and asked for the Lantern Codex: two cult signs make a Lamplighter." },
      { "suspect": "sc2_caretaker", "condition": "globalVars.deduction_outcome_sc2_caretaker === 'missed_guilty'", "text": "Silas Penhallow went down the Undercroft stair and asked where the Lantern Codex sat tonight: that is the Keeper's profile, whatever else he carried." }
    ]
  }
}
```

Notes for the data agent:
- `strings`: only these four (all in `OVERRIDABLE_KEYS`, `deduction-strings.js:14-17`); `stakesCostly` begins with
  the engine text (DL9, `validate_social/deduction.rb:2709-2713`).
- **No `stakes.suspects` block.** The vouch's helper is recorded by the curator's ink as an act global
  (`sc2_vouched_<role>`, §11.1), and the lift by the shared `onRightClear`. Per-suspect lists writing a global the
  lantern reads would trip DL32(d) (`deduction.rb:1520-1537`) unless the paired list wrote it too (§15).
- The `condition` on the two outcome lists is in the strict grammar (DL34); the server evaluates it per action
  (`deduction_case.rb:548`). Both lists are needed because the close stores every unnamed suspect as
  `clear`/`none` (`deduction_case.rb:418`) and Finish runs their collected lists (`deduction_case.rb:784`).
- The tamper fades the **first** listed cell neither held nor faded (`deduction-runtime.js:986-1003`): Morrow's first,
  then Quist's, then the `emptyText`. Both cells keep an open route (flyer, CCTV): DL7.
- `escalation[1]` writes `sc2_found_out` only; HaX's mapping opens the warned close (§11.3). No server `verdict_close`.
- `onClose` holds only `unlock_door` (DL35: the Undercroft opens only here). No `complete_task` and no ending global
  in `onClose`: Finish does not conclude (§0.4). The end-game state comes from the §6 triggers on
  `deduction_closed`, written in the close batch with the counts (`deduction_case.rb:716-726`).
- Not used: `guiltyCount`, `favours`, `tamperText` (the action carries `text`), `allowEarly`, `commandBoard`, `retry`.
- `social.intelFacts`: §5.

## 5. Cells and routes

Cell ids are `sc2_<role>_<slot>` (P-i). Each fact has `text`, `label`, `subject` (the suspect), `source` and
`deduction: { suspect, clue, routes }`. Every `object` and `trigger` route has `place` (DL18).

| Fact id | Suspect | Clue | `label` | `text` | `source` | Routes (kind, id, room, place, closedBy) |
|---|---|---|---|---|---|---|
| `sc2_archivist_sign` | archivist | `no_sign` | Calloway: no sign on her | Ines Calloway carries a staff pass and nothing else: no ring, no tattoo card. | `sc2_coat_archivist` | trigger `t_sc2_coat_archivist` (foyer, in the cupboard), "the cardigan in the cloak cupboard". Server-earned: `sc2_ticket_archivist` (`revealsFacts`, a KO drop; not declared, as fixture D's `d_chen_carry_2`) |
| `sc2_collector_sign` | collector | `sigil_ring` | Quist: a sigil ring | Barnaby Quist wears a sigil ring, and there is only one like it. | `sc2_cctv` | object `sc2_cctv` (security), "the CCTV monitor in the security office"; trigger `t_sc2_coat_collector` (foyer), "the overcoat in the cloak cupboard", **`closedBy: "deduction_faded_sc2_collector_sign"`**. Server-earned: `sc2_ticket_collector` |
| `sc2_lecturer_sign` | lecturer | `lantern_tattoo` | Morrow: a lantern tattoo | Thea Morrow has a small lantern tattoo on her wrist. | `sc2_flyer` | object `sc2_flyer` (security), "the lecture flyer in the security office"; trigger `t_sc2_coat_lecturer` (foyer), "the raincoat in the cloak cupboard", **`closedBy: "deduction_faded_sc2_lecturer_sign"`**. Server-earned: `sc2_ticket_lecturer` |
| `sc2_caretaker_sign` | caretaker | `lantern_tattoo` | Penhallow: a lantern tattoo | Silas Penhallow has a lantern tattoo from the Lit Wick studio. | `sc2_coat_caretaker` | trigger `t_sc2_coat_caretaker` (foyer), "the donkey jacket in the cloak cupboard". Server-earned: `sc2_ticket_caretaker` |
| `sc2_archivist_where` | archivist | `undercroft_stair` | Calloway: on the Undercroft stair | Ines Calloway went down the Undercroft stair during the lecture. | `sc2_cctv` | npc `sc2_curator` (foyer); object `sc2_cctv` (security), same place as above |
| `sc2_collector_where` | collector | `in_hall` | Quist: in the lecture hall | Barnaby Quist sat in the front row of the lecture hall throughout. | `sc2_signin_sheet` | npc `sc2_curator` (foyer); trigger `t_sc2_signin` (foyer, loose), "the sign-in sheet in the foyer" |
| `sc2_lecturer_where` | lecturer | `in_hall` | Morrow: in the lecture hall | Thea Morrow gave the lecture in the hall. | `sc2_signin_sheet` | npc `sc2_curator` (foyer); trigger `t_sc2_signin` (foyer), same place |
| `sc2_caretaker_where` | caretaker | `undercroft_stair` | Penhallow: on the Undercroft stair | Silas Penhallow went down the Undercroft stair during the lecture. | `sc2_cctv` | npc `sc2_curator` (foyer); object `sc2_cctv` (security), same place |
| `sc2_archivist_want` | archivist | `other_books` | Calloway: asked about other books | Ines Calloway's forum posts are about the registers and estate maps. | `sig_ic` | osint `sc2_forum`, **`"room": "sc2_society_office"`** |
| `sc2_collector_want` | collector | `lantern_codex` | Quist: asked about the Lantern Codex | Barnaby Quist asked on the forum for the Lantern Codex. | `sig_bq` | osint `sc2_forum`, room `sc2_society_office` |
| `sc2_lecturer_want` | lecturer | `other_books` | Morrow: asked about other books | Thea Morrow asked on the forum for her slides and old guidebooks. | `sig_tm` | osint `sc2_forum`, room `sc2_society_office` |
| `sc2_caretaker_want` | caretaker | `lantern_codex` | Penhallow: asked about the Lantern Codex | Silas Penhallow asked on the forum where the Lantern Codex sits tonight. | `sig_sp` | osint `sc2_forum`, room `sc2_society_office` |

Route JSON shapes: `{ "via": "npc", "id": "sc2_curator" }`; `{ "via": "object", "id": "sc2_cctv", "place": "the CCTV
monitor in the security office" }`; `{ "via": "trigger", "id": "t_sc2_coat_collector", "place": "the overcoat in the
cloak cupboard", "closedBy": "deduction_faded_sc2_collector_sign" }`; `{ "via": "osint", "id": "sc2_forum", "room":
"sc2_society_office" }`.

§0.6 ticks: no trigger route listens on a global (every trigger route is a pickup placed through `where.itemId`), so
SR5-1's declared `room` applies to none; the osint routes declare `room` (DL8 counts them by declared room only,
`deduction.rb:2101-2112`). The two fadable cells each have exactly one `closedBy` route (the coat) and one open route
that is another source (DL7, `deduction.rb:1700-1718`). Recovery routes: the flyer, the CCTV and the tickets; none has
`closedBy`. `deduction_faded_<cell>` is declared `false` for both (§7).

**DL32 shipped-text rule.** The tie check (`deduction.rb` `tie_texts`) reads object names, observations and
`textVariants`, trigger and timer messages and `where`, eventMapping barks, NPC item names, credits and closing cards.
**None of those strings names a member** (id, full name, first name or surname). Member names live only in note
`text`, `triggerOnInteract` hint messages, forum blocks, ink and the server-held `deduction` block. Words to keep out
of any string that also names a member: sigil, ring, lantern, tattoo, sign, Undercroft, stair, lecture, hall, codex,
other, books.

## 6. Triggers and timers

Payload keys: `item_picked_up:<type>` carries `itemId` (`systems/interactions.js:2181-2187`,
`minigames/container/container-minigame.js:2578`); `room_entered:<room>` carries `roomId` (`core/rooms.js:3249`);
`global_variable_changed:<name>` carries `value`; `player_ko` carries `cause` (`systems/player-health.js:122-123`).
`once` is the default (true) except where stated. Every `condition` is in the strict grammar
(`utils/global-condition.js:71-121`). Below, W is `globalVars.deduction_wrong_calls`, M is `globalVars.deduction_missed`
and L is `globalVars.sc2_lifted`; the JSON spells them out.

| Id | `on` | `where` | `condition` | Actions |
|---|---|---|---|---|
| `t_sc2_signin` | `item_picked_up:notes` | `{ "itemId": "sc2_signin_sheet" }` | none | `grant_facts ["sc2_collector_where", "sc2_lecturer_where"]`, place "the sign-in sheet in the foyer" |
| `t_sc2_coat_archivist` | `item_picked_up:notes` | `{ "itemId": "sc2_coat_archivist" }` | none | `grant_facts ["sc2_archivist_sign"]`, place "the cardigan in the cloak cupboard" |
| `t_sc2_coat_collector` | `item_picked_up:notes` | `{ "itemId": "sc2_coat_collector" }` | `!globalVars.deduction_faded_sc2_collector_sign` | `grant_facts ["sc2_collector_sign"]`, place "the overcoat in the cloak cupboard" |
| `t_sc2_coat_lecturer` | `item_picked_up:notes` | `{ "itemId": "sc2_coat_lecturer" }` | `!globalVars.deduction_faded_sc2_lecturer_sign` | `grant_facts ["sc2_lecturer_sign"]`, place "the raincoat in the cloak cupboard" |
| `t_sc2_coat_caretaker` | `item_picked_up:notes` | `{ "itemId": "sc2_coat_caretaker" }` | none | `grant_facts ["sc2_caretaker_sign"]`, place "the donkey jacket in the cloak cupboard" |
| `t_sc2_in_undercroft` | `room_entered:sc2_undercroft` | none | none | `set_global sc2_in_undercroft true` |
| `t_sc2_rite_guttering` | `global_variable_changed:deduction_closed` | `{ "value": true }` | `W === 0 && M === 0` | `set_global sc2_rite "guttering"` |
| `t_sc2_rite_kindled` | same | same | `W === 1 && M === 0 \|\| W === 0 && M === 1` | `set_global sc2_rite "kindled"` |
| `t_sc2_rite_blazing` | same | same | `W >= 2 \|\| M >= 2 \|\| W >= 1 && M >= 1` | `set_global sc2_rite "blazing"` |
| `t_sc2_seals_4` | same | same | `W >= 2 && !L \|\| M >= 2 && !L \|\| W >= 1 && M >= 1 && !L` | `set_global sc2_seals 4` |
| `t_sc2_seals_3` | same | same | `W >= 2 && L \|\| M >= 2 && L \|\| W >= 1 && M >= 1 && L \|\| W === 1 && M === 0 && !L \|\| W === 0 && M === 1 && !L` | `set_global sc2_seals 3` |
| `t_sc2_seals_2` | same | same | `W === 1 && M === 0 && L \|\| W === 0 && M === 1 && L \|\| W === 0 && M === 0 && !L` | `set_global sc2_seals 2` |
| `t_sc2_seals_1` | same | same | `W === 0 && M === 0 && L` | `set_global sc2_seals 1` |
| `t_sc2_acolyte_1` | same | same | `W >= 1` | `reveal_hostiles ["sc2_role_acolyte_1"]` |
| `t_sc2_acolyte_2` | same | same | `W >= 2` | `reveal_hostiles ["sc2_role_acolyte_2"]` |
| `t_sc2_lamplighter` | same | same | `M >= 1` | `reveal_hostiles ["sc2_role_lamplighter"]` |
| `t_sc2_ko_loss` | `player_ko` | none | `globalVars.sc2_rite === 'blazing' && globalVars.sc2_in_undercroft` | `set_global sc2_lost true`; `fail_mission`, reason `"lantern"`; `complete_task sc2_night_over` |
| `t_sc2_ko_up` | `player_ko` | none | `globalVars.sc2_in_undercroft && globalVars.sc2_rite !== 'blazing'`; **`"once": false`** | `hint`, title "HaX", message "Up you get. The lantern's still waiting." |

(`\|` is this table's escape; the JSON `||` is plain.) The rite and seal table the conditions implement, each set
exhaustive and exclusive:

| W | M | `sc2_rite` | `sc2_seals` unlifted | `sc2_seals` lifted | Foes revealed |
|---|---|---|---|---|---|
| 0 | 0 | guttering | 2 | 1 | none |
| 1 | 0 | kindled | 3 | 2 | acolyte 1 |
| 0 | 1 | kindled | 3 | 2 | lamplighter |
| 2 | any | blazing | 4 | 3 | both acolytes (+ lamplighter if M ≥ 1) |
| any | 2+ | blazing | 4 | 3 | lamplighter (+ acolytes by W) |
| 1 | 1+ | blazing | 4 | 3 | acolyte 1, lamplighter |

Engine facts the table relies on: the count globals and `deduction_closed` are one server write
(`deduction_case.rb:716-726`), so every condition reads final counts; the event fires on the client
(`state-sync.js:372-396`, `global-writer.js:191-196`); `reveal_hostiles` from a top-level trigger is recorded for an
unloaded room and applies when the Undercroft loads (`apply-actions.js:757-768`, `npc-behavior.js:460-501`); a trigger
whose condition fails is not used up (`scenario-triggers.js:110-116`), and `once: false` re-fires (`:110-111`). On
`player_ko` the game-over overlay opens after 1 s (`ui/game-over-screen.js:154-161`); its Respawn reloads at the saved
state (`:183-215`); on the blazing branch the conclusion's credits (z-index 200000, `music/bond-visualiser.js:1757`)
cover it (10000, `ui/game-over-screen.js:44`), and a reload replays the conclusion (`main.js:231-241`).

No `timers[]`: SC2 has no timed beat.

§0.6 ticks: one trigger per cell for the fadable coats (each coat is its own item, so each pickup trigger grants one
cell); the fade condition is on the trigger, so a faded pickup grants nothing and stays unused; no global-change
trigger is a cell route; no timed tamper.

## 7. Declared globals (`globalVariables`)

- Intel (12, `false`): `se_intel_<fact>` for each fact of §5. `se_osint_state`: `{}`.
- Case, server-written: `deduction_closed` false; `deduction_verdict_<s>` "" ×4; `deduction_outcome_<s>` "" ×4;
  `deduction_decidable_<s>` false ×4 (HaX's nudge reads them); `deduction_solved` false; `deduction_wrong_calls` 0;
  `deduction_missed` 0; `deduction_right` 0; `mission_failed` false. (`<s>` is `sc2_archivist`, `sc2_collector`,
  `sc2_lecturer`, `sc2_caretaker`.)
- Fade: `deduction_faded_sc2_lecturer_sign` false, `deduction_faded_sc2_collector_sign` false (DL7).
- Witness: `sc2_curator_influence` 0, `sc2_curator_questions` 0, `sc2_curator_wary` false, `sc2_curator_reported`
  false, `sc2_curator_kind_given` false, `sc2_curator_latched` false (as the fixtures declare it).
- Stakes and onEarn (server-written; DL33: no client route writes them): `sc2_lifted` false, `sc2_inside_help` false,
  `sc2_found_out` false, `sc2_ring_sighted` false, `sc2_photo_sighted` false.
- Story (client-written): `sc2_briefed` false; `sc2_curator_thanked` false; `sc2_curator_gone` false (`lose_ally`);
  `sc2_ring_choice` ""; `sc2_photo_choice` ""; `sc2_vouched_archivist`, `sc2_vouched_collector`, `sc2_vouched_lecturer`,
  `sc2_vouched_caretaker` false; `sc2_rite` ""; `sc2_seals` 0; `sc2_in_undercroft` false; `sc2_cord_cut` false;
  `sc2_seals_broken` 0; `sc2_won` false; `sc2_lost` false.

## 8. The board object

One board: `sc2_case_file` in the foyer (§2.1), `"minigameData": { "mode": "deduction" }`, no `allowSubmit` (no
final call: `final` is not in `allowed`, DL20). HaX's ink opens the same board for viewing with
`#trigger_minigame:case-file|mode=deduction` (§11.3, knot `board`). Calls are never made on the board: they come
from ink tags (accuse, trust, act), a knockout (ko) and HaX's `#verdict_close`.

§0.6 tick: `mode` is inside `minigameData` (DL20b, `deduction.rb:332-346`).

## 9. Objectives, credits and ending

`objectives`: two aims (fixture A's pattern; §0.4).

```json
[
  { "aimId": "sc2_case", "title": "The case",
    "description": "Find out which members of the Society are cultists, and make your calls.",
    "status": "active", "order": 0,
    "tasks": [ { "taskId": "sc2_case_solved", "title": "Name every member rightly", "type": "manual", "status": "active" } ] },
  { "aimId": "sc2_conclusion", "title": "Lamplight",
    "description": "Close the case with HaX, go down to the Undercroft, and put out the lantern.",
    "status": "active", "order": 1, "missionConclusion": true,
    "conclusionScreen": { "type": "bond_visualiser", "bondVisualiserOpts": { "headerText": "CASE CLOSED" } },
    "tasks": [ { "taskId": "sc2_night_over", "title": "Put out the lantern", "type": "manual", "status": "active" } ] }
]
```

**Finish does not conclude** (§0.4): the conclusion task `sc2_night_over` is completed only by the lantern's last
seal (`#complete_task:sc2_night_over`, §11.3) or by `t_sc2_ko_loss`. `onClose` sets no ending global and completes no
task, so `finishEnds` is false (`deduction_case.rb:743-748`) and Finish only runs the collected lists, skips or
completes `sc2_case_solved`, and opens the Undercroft door. No task is optional (with `endingCheck: false` in
`mission.json`, SR4-8). The coats, the sign-in sheet and the flyer are optional **sources**, not tasks. DL22: the
conclusion aim waits on neither the solved task nor an `onClose` task (quiet). A costly case: `bond_visualiser` with a
header free of COMPLETE and SUCCESS (DL9).

`creditsOverlay: { "ticker": ["CASE CLOSED", "LAMPLIGHT"] }`.

`music.events` (fixture A's shape plus a loss entry), `autoStop`, `disableClose`, `fade` all true on both:

1. **Win**: `"trigger": "global_variable_changed:sc2_won"`, `"condition": "globalVars.sc2_won === true"`,
   `"playlist": "victory"`, `"headerText": "THE LANTERN GUTTERS"`, `closingCard.lines`: "The last seal broke, and the
   flame went out with a sound like a held breath." / "The Society locked the Undercroft that night. Nobody has asked
   for the key since." `credits`:
   `{ "text": "LAMPLIGHT", "style": "title" }`, `{ "text": "THE LANTERN GUTTERS", "style": "subtitle" }`, `{ "text": "" }`,
   `{ "text": "Every call was right.", "style": "entry", "condition": "globalVars.deduction_solved" }`,
   `{ "text": "A member you trusted loosened a seal for you.", "style": "entry", "condition": "globalVars.sc2_lifted" }`,
   `{ "text": "The ring was taken at the door.", "style": "entry", "condition": "globalVars.sc2_ring_choice === 'seize'" }`,
   `{ "text": "You faced the ring's owner down yourself.", "style": "entry", "condition": "globalVars.sc2_ring_choice === 'confront'" }`,
   `{ "text": "The tattoo's owner was held at the door.", "style": "entry", "condition": "globalVars.sc2_photo_choice === 'seize'" }`,
   `{ "text": "You faced the tattoo's owner down yourself.", "style": "entry", "condition": "globalVars.sc2_photo_choice === 'confront'" }`,
   `{ "text": "Someone you vouched for had tied the lantern's cord.", "style": "warning", "condition": "globalVars.sc2_inside_help" }`,
   `{ "text": "You named a member who had done nothing.", "style": "warning", "condition": "globalVars.deduction_wrong_calls >= 1" }`,
   `{ "text": "A cultist was waiting in the Undercroft.", "style": "warning", "condition": "globalVars.deduction_missed >= 1" }`.
2. **Loss**: `"trigger": "global_variable_changed:sc2_lost"`, `"condition": "globalVars.sc2_lost === true"`,
   `"playlist": "end"`, `"headerText": "THE LANTERN BURNS"`, `closingCard.lines`: "You woke on the Undercroft stair. Below
   you, the lantern burned with no seals left." / "By morning the annex was empty, and the Codex was gone." `credits`:
   `{ "text": "THE LANTERN BURNS", "style": "title" }`, `{ "text": "LAMPLIGHT", "style": "subtitle" }`, `{ "text": "" }`,
   `{ "text": "You named a member who had done nothing.", "style": "warning", "condition": "globalVars.deduction_wrong_calls >= 1" }`,
   `{ "text": "A cultist was waiting in the Undercroft.", "style": "warning", "condition": "globalVars.deduction_missed >= 1" }`,
   `{ "text": "Someone you vouched for had tied the lantern's cord.", "style": "warning", "condition": "globalVars.sc2_inside_help" }`.

No credits line names a member (DL32 tie). DL32(c) quiet: no shipped string tests a member's outcome.

## 10. `mission.json`

```json
{
  "display_name": "Showcase: Lamplight",
  "description": "A deduction showcase: a cult hides among four members of a lantern society. Accuse to their faces, vouch through the curator, have HaX act on a sign you've seen, or knock someone out, then go down and face the lantern your calls have built.",
  "difficulty_level": 1,
  "secgen_scenario": null,
  "collection": "testing",
  "scoring": "tasks",
  "endingCheck": false
}
```

`scoring: "tasks"` (DL9(g): `scoreLine` needs it). `endingCheck: false` (SR4-8: the ending-check overlay would sit
above the game-over overlay on a blazing KO, `css/notifications.css:462-463`, `systems/ending-check.js:22`).

### 10.1 The brief (`scenario_brief`, verbatim)

> The Pale Lantern Society holds a late opening at its museum annex tonight. Under the annex is the Undercroft, where
> the Lamplighters mean to light a lantern that should stay dark. Any of the four members here tonight might be one
> of them. HaX wants every member judged before the rite.
>
> A member who fits either profile is a cultist:
> Keeper: Was on the Undercroft stair during the lecture and asked about the Lantern Codex.
> Lamplighter: Shows two or more cult signs.
>
> A cult sign is a sigil ring, a lantern tattoo, or asking about the Lantern Codex. The case notes mark them.
>
> Every wrong call, and every cultist you miss, feeds the lantern.
>
> Every call is final: accusing someone to their face, vouching for them through the curator, acting through HaX, and
> knocking someone out, which names them a cultist. Tell HaX when you're going down. Anyone you haven't named goes down
> with you.

One JSON string; paragraphs joined with `\n\n`, the two profile lines joined with `\n`. It carries both profile texts
and `briefText` verbatim (DL9(d), DL10), says what makes a clue marked (DL10's marked warning), says no number (no
`guiltyCount`: "any of the four ... might be one" implies none, DL10), and warns every call including the knockout
(P-l).

## 11. Ink: knot lists per NPC

The ink agent writes the dialogue; this section fixes structure, grants, tags, gates and tone. Files in `ink/`:
`sc2_curator.ink`, `sc2_hax.ink`, `sc2_archivist.ink`, `sc2_collector.ink`, `sc2_lecturer.ink`, `sc2_caretaker.ink`,
`sc2_foes.ink`, each compiled to `.json` beside it.

### 11.0 Rules for every story

- Fixture B's hub convention: `start` says its line once and diverts to `hub.topics`; the re-entry line lives in
  `hub`; every exit is a reply line carrying `#exit_conversation` that then diverts back (never a bare `-> END`;
  dialoguelint `blank-reentry`, `exit-no-reply`).
- Person lines carry the speaker prefix (`Mr Dunmore:`, `Ines Calloway:`, `Barnaby Quist:`, `Thea Morrow:`,
  `Silas Penhallow:`); stage action is a `Narrator:` line. HaX's lines carry **no** self-prefix (`phone-self-prefix`).
  At most 24 words a line. UK English, plain words, pulp-horror colour in HaX and the narrator only.
- A granted line is followed by at least one more line before the hub (a gate reading the fact must not run on the
  same beat).
- **The `~` rule.** Wherever a story sets a global that a gate in the same conversation reads, it writes
  `~ <global> = <value>` and the `#set_global:<global>:<value>` tag on the same beat (EQ9): `sc2_curator_thanked`,
  `sc2_vouched_<role>`, `sc2_ring_choice`, `sc2_cord_cut`, `sc2_won`. `sc2_seals_broken` is written by `~` only (the
  observer writes it, `npc-conversation-state.js:593-629`).
- **Key and code lines carry their own condition** (§0.3, SR2-12): Dunmore's key line sits inside a multi-line
  `{ sc2_curator_thanked: … }` block. No other story gives a key or code (the PINs are only on the shift notes).
- Every global a story reads is a `VAR` in that story with the scenario default (§7).
- **Verdict tags allowed**, and nowhere else: `#verdict:accuse` (each member's own story, §11.2);
  `#verdict:trust:<s>` (Dunmore's vouch knots, §11.1); `#verdict:act:sc2_collector` and `#verdict:accuse:sc2_collector`
  (HaX's `ring_seen`); `#verdict_close` (HaX's `close_check` and `found_out`). The tag goes on a content line after the
  choice, never on the choice line; `#set_global` tags come before the verdict tag on that line; every verdict choice
  says in its own text that it cannot be taken back and is gated `deduction_verdict_<s> == ""` and
  `not deduction_closed` (P-j).
- **No** `#unlock_door` anywhere (DL35), no `#deduction_favour`, no `#ending_check`, no `#give_item` except Dunmore's key.
- Truth only (SO-S12, DL31): only Dunmore grants (`#grant_fact`); no member grants a clue; no member's word clears them.
- Reactions to a verdict have the same branches for every member and never read an outcome global: the server's
  outcome is not known to the line, and a branch written only for the guilty would name them.

### 11.1 `sc2_curator` (Mr Dunmore, witness and the vouch channel)

`EXTERNAL se_influence(delta, reason)` with the fallback function (`~ return 0`). VARs: `sc2_curator_influence` 0,
`sc2_curator_questions` 0, `sc2_curator_wary` false, `sc2_curator_reported` false, `sc2_curator_kind_given` false,
`sc2_curator_thanked` false, `deduction_closed` false, `deduction_verdict_<s>` "" ×4, `sc2_vouched_<role>` false ×4,
`se_intel_sc2_collector_where`, `se_intel_sc2_lecturer_where`, `se_intel_sc2_archivist_where`,
`se_intel_sc2_caretaker_where` (false).

| Knot | Purpose | Grants and tags | Gate |
|---|---|---|---|
| `start` | Fussy, proud welcome to the late opening; he is minding the foyer and the coats | none | entry, once |
| `hub` | Re-entry line; a cooler variant when `sc2_curator_wary`; after the close, a line that the night is out of his hands | none | — |
| `hub.topics` | In this order: "Who sat through the lecture?" → `ask_hall`; "Who went down the Undercroft stair?" → `ask_stair`; "Tell me about the Society." → `ask_society`; the kind word → `kind_word`; "I'll vouch for Ines Calloway. This can't be taken back." → `vouch_archivist`; the same for Barnaby Quist → `vouch_collector`, Thea Morrow → `vouch_lecturer`, Silas Penhallow → `vouch_caretaker`; "Leave it there." → `leave` | none | clue topics `+ {not se_intel_<the topic's first fact> or not se_intel_<its second fact>}`, **no other condition** (DL8 counts his grants as opening facts only when gated on his own intel, questions, wary or influence); kind word `{not sc2_curator_kind_given}`; each vouch `{deduction_verdict_<s> == "" and not deduction_closed}`; the other two ungated |
| `ask_hall` | Wary check first (→ `wary`). Grants: Mr Quist sat in the front row throughout; Dr Morrow gave the lecture. Neutral, non-granting lines for the other two: staff do not sit in; he could not say where Miss Calloway or Penhallow were at that hour | `#grant_fact:sc2_collector_where`, `#grant_fact:sc2_lecturer_where` (each on its own line) | → `charge` |
| `ask_stair` | Wary check first. Grants: Miss Calloway went down at ten past eight (the stores are hers); Penhallow went down after her with his keys. Neutral: guests are not allowed down, so Mr Quist and Dr Morrow could not have, unless they slipped past him, and he was at the coats | `#grant_fact:sc2_archivist_where`, `#grant_fact:sc2_caretaker_where` | → `charge` |
| `ask_society` | Free lore: the Society's founding, the annex, the old rule that the Undercroft stays shut on late openings. Names all four members once each as members of long or short standing, **crossing the guilt split** (R1, F0): Mr Quist and Miss Calloway long standing, Penhallow and Dr Morrow newer; then one line that Penhallow kept the boilers for twenty years before he joined (squares with his "Twenty-two years" and Calloway's "Eleven years"); grants nothing; not charged | none | → `hub.topics` |
| `wary` | `Narrator:` line (he polishes his spectacles and stops answering), then his refusal words; identical every time; grants nothing | none | from the two clue topics |
| `charge` | Fixture B's `charge`: `~ temp was_wary = sc2_curator_wary`, `~ sc2_curator_questions += 1`, `{ sc2_curator_questions > 1: ~ se_influence(-15, "pressed") }`, then the tell only when wary was crossed on this beat (`Narrator:` "Mr Dunmore straightens the coat tickets on the counter.") | none | → `hub.topics` |
| `kind_word` | Choice text: thanking him for keeping the annex open on a night like this. `~ sc2_curator_kind_given = true`, `~ se_influence(15, "kind_word")`, `~ sc2_curator_thanked = true`; reply line tagged `#set_global:sc2_curator_thanked:true`; then the block `{ sc2_curator_thanked: … }` holding his line that lends the security office key (the guard is on his round and the cameras are in there) with `#give_item:key`; then one more line | `#set_global:sc2_curator_thanked:true`, `#give_item:key` | once |
| `vouch_<role>` (×4, identical shape) | `~ sc2_vouched_<role> = true`; `Narrator:` line, the player gives Dunmore the name, tagged `#set_global:sc2_vouched_<role>:true #verdict:trust:sc2_<role>`; then Dunmore's line (same for all four, name changed): he writes the name in the members' book and says he will send them down with the player when it is time; then → `hub.topics` | `#set_global:sc2_vouched_<role>:true`, `#verdict:trust:sc2_<role>` | from `hub.topics` only |
| `leave` | Short reply | `#exit_conversation` | → `hub.topics` |

Numbers (DL6's model): the first clue question is free and the second costs 15, so the two answers run 0, −15 (with
the kind word first: +15, 15, 0). He never reaches `wary` in normal play; `wary`, `refuses` and `reports` exist for the
model and DL12. Vouches are not charged. After `lose_ally` he walks out (`sc2_curator_gone`), so his topics and the
vouch channel close with him; every cell he grants has a second route (§5).
Tone: fussy, proud of the annex, formal titles ("Miss Calloway", "Mr Quist", "Dr Morrow", "Penhallow"); never guesses
who is a cultist; P-c: each clue topic names all four members once (two granting lines, two neutral).

### 11.2 The four members (`sc2_archivist`, `sc2_collector`, `sc2_lecturer`, `sc2_caretaker`)

Identical shape (P-a, P-b). VARs: `deduction_closed` false, `deduction_verdict_<self>` "". No `EXTERNAL`, no grants.

| Knot | Purpose | Tags | Gate |
|---|---|---|---|
| `start` | The **warm line**: a greeting in their own voice, then → `hub.topics` | none | entry, once |
| `hub` | Re-entry line; after their own verdict, a cooler line in their own voice (same for all four whatever the verdict) | none | — |
| `hub.topics` | Exactly four choices, the same words for all four, in this order: "How was the lecture?" → `ask_night`; their own warm topic → `ask_own`; "I know what you are." → `accuse_check`; "Leave it there." → `leave` | none | accuse `{deduction_verdict_<self> == "" and not deduction_closed}`; the others ungated |
| `ask_night` | The **guarded line** (below), then one more line → `hub.topics` | none | — |
| `ask_own` | Calloway: the oldest estate map in the stores; Quist: his first auction, lost by one bid; Morrow: the student who asked the best question tonight; Penhallow: the annex boiler he has named | none | → `hub.topics` |
| `accuse_check` | `Narrator:` line: say it and it is said; it cannot be taken back. Choices "Not yet." → `hub.topics` and "Say it." → `accuse` | none | — |
| `accuse` | `Narrator:` the player says it to their face, tagged `#verdict:accuse`; then their reaction (one line, own voice: Calloway cold disbelief, Quist amused contempt, Morrow shocked laughter, Penhallow a long silence then a shrug) and a reply carrying `#exit_conversation` | `#verdict:accuse`, `#exit_conversation` | → `hub.topics` |
| `leave` | Short reply | `#exit_conversation` | → `hub.topics` |

Guarded-line shapes (P-g; nothing a clue could confirm or deny, no hint of tonight's plan):
- Calloway (clear): corrects the player ("It's an annex, not a museum") and says she was working.
- Quist (guilty): a vague place, then a rule about himself ("Here and there. A patron doesn't account for his
  evening.").
- Morrow (clear): a vague place, then a rule about speakers ("On my feet for an hour. Speakers don't get to sit.") — the
  **same construction as Quist's**, the shared shape P-g asks for between a clear member and a guilty one.
- Penhallow (guilty): a question thrown back ("Where's a caretaker ever? Wherever something's broken.").
Morrow is the most theatrical of the four in her warm line (the scary-looking one the case asks the player to trust);
nothing in her lines is false.

### 11.3 `sc2_hax` (HaX, phone handler; also the lantern's voice)

VARs: `sc2_briefed`, `sc2_ring_sighted`, `sc2_photo_sighted`, `sc2_found_out`, `deduction_closed` (false);
`sc2_ring_choice` "", `sc2_photo_choice` ""; `deduction_verdict_sc2_collector` "", `deduction_verdict_sc2_lecturer` ""; `deduction_decidable_<s>` false ×4; `sc2_in_undercroft`, `sc2_lifted`,
`sc2_inside_help`, `sc2_cord_cut`, `sc2_won`, `sc2_lost` (false); `sc2_rite` "";
`sc2_seals` 0; `sc2_seals_broken` 0.

| Knot | Purpose | Grants and tags | Gate |
|---|---|---|---|
| `start` | Router: `{deduction_closed: -> after_close}`, `{start > 1: -> hub}`; else the first call (timed, 1.5 s): the Society, the Undercroft and the lantern; the two profiles are on the case notes; **the warnings (P-l)**: every call is final; every wrong call, and every cultist missed, feeds the lantern; vouching is a call too, and a cultist you vouch for walks in ahead of you; knocking someone out names them a cultist; Dunmore takes vouches, the members hear accusations, HaX can act on something seen; "tell me when you're going down" → `hub` | none | — |
| `hub` | `{deduction_closed: -> after_close}`, then → `choices` | none | — |
| `hub.choices` | In this order: "Nothing for now." → `hub_wait`; "Read me the board." → `board`; "Where do I stand on each of them?" → `nudge`; "About that ring." → `ring_seen`; "About that tattoo." → `photo_seen`; "I'm going down." → `close_check`; "They know. Get me down there." → `found_out` | none | board, nudge, close_check: `{not deduction_closed}`; ring: `{sc2_ring_sighted and not deduction_closed and deduction_verdict_sc2_collector == "" and sc2_ring_choice != "seize" and sc2_ring_choice != "confront"}` (R1, F2: still offered after "Watch"); tattoo: the same with `sc2_photo_sighted`, `deduction_verdict_sc2_lecturer`, `sc2_photo_choice`; found_out: `{sc2_found_out and not deduction_closed}`; "Nothing for now." first (an unasked prompt never offers a close first) |
| `hub_wait` | Short line, `#exit_conversation` | `#exit_conversation` | → `hub` |
| `board` | "Open your notes, I'll wait" on a line tagged `#trigger_minigame:case-file|mode=deduction`, then a resume line | `#trigger_minigame:case-file|mode=deduction` | → `hub` |
| `nudge` | One line per member in suspect order, same template: `{deduction_decidable_<s>: <surname> can be settled on what you hold. - else: Don't name <surname> on a hunch; it isn't settled yet.}` (multi-line blocks); one closing line: a vouch is a call too | none | → `hub` |
| `ring_seen` | Opens with `{deduction_closed: -> after_close}` (the mapping can open it directly; KA-R2-1). HaX saw the ring on the hall camera (or in the coats); there is only one like it; Quist is wearing it. Three choices, **in this order**: "Watch where it goes." → `~ sc2_ring_choice = "watch"`, line tagged `#set_global:sc2_ring_choice:watch` (he still needs naming) → `hub`; "Have it seized at the door." → `seize_check` ("Not yet." first, then "Seize it. This can't be taken back." → `~ sc2_ring_choice = "seize"`, line tagged `#set_global:sc2_ring_choice:seize #verdict:act:sc2_collector #exit_conversation` → `hub`); "Confront him now." → `confront_check` ("Not yet." first, then line tagged `#set_global:sc2_ring_choice:confront #verdict:accuse:sc2_collector #exit_conversation` → `hub`) | as stated | entry gate as in `hub.choices` (also the mapping's condition, §3) |
| `photo_seen` (R1, F1) | The twin of `ring_seen`, the same shape: opens with `{deduction_closed: -> after_close}`; the tattoo turned up, a lantern on the wrist, and Thea Morrow is wearing it tonight; "One sign isn't a profile. But I can act on what's seen." Three choices in this order: "Watch where she goes." → `~ sc2_photo_choice = "watch"`, line tagged `#set_global:sc2_photo_choice:watch` → `hub`; "Have her held at the door." → `hold_check` ("Not yet." first, then "Hold her. This can't be taken back." → `~ sc2_photo_choice = "seize"`, line tagged `#set_global:sc2_photo_choice:seize #verdict:act:sc2_lecturer #exit_conversation` → `hub`); "Confront her now." → `confront_check` ("Not yet." first, then line tagged `#set_global:sc2_photo_choice:confront #verdict:accuse:sc2_lecturer #exit_conversation` → `hub`). Holding Morrow on one sign is the case's playable "one sign is never proof" mistake (`wrong_guilty`, escalation 1) | as stated | entry gate as in `hub.choices` (also mapping 1b) |
| `close_check` | Warned close: going down closes the case; anyone not named goes down with you. "Not yet, I want to check something" → `hub`; "Go down." → line tagged `#verdict_close` → `after_close` | `#verdict_close` | — |
| `found_out` | Opens with `{deduction_closed: -> after_close}`. "They know. We go now." The close words again. "Not yet." → a line that it will not wait long → `hub`; "Go down." → line tagged `#verdict_close` → `after_close` | `#verdict_close` | mapping or hub |
| `after_close` | When `sc2_in_undercroft`: point at the lantern; else: the case is closed, and the way down opens when they finish with the case notes (the Finish); the stair is through the reading room. Then `rest`: "Signing off." → `signing_off`; `{sc2_in_undercroft and not sc2_won and not sc2_lost}` "At the lantern." → `lantern` | none | — |
| `signing_off` | Short line, `#exit_conversation` | `#exit_conversation` | → `after_close.rest` |
| `lantern` | Router `{sc2_won: -> lantern_done}`. Once per visit: `{sc2_lifted:` the lift line, naming no one (R1: a named lift line could only ever name a clear member, a code-read tell): "One seal is already loose. Someone you trusted tonight showed you where it was weak." `}`. Then one rite line by `sc2_rite` (guttering: the flame barely stands, and (R1, F6) a second beat: it leans towards the player as if it wants to remember who starved it, and the last seal adds one line before the snuff; kindled: it is climbing; blazing: it roars, and they are not alone). Then → `lantern_choices` | none | — |
| `lantern_choices` | In this order: "Step back for now." → line, `#exit_conversation` → `lantern_return` (R1, F5: a re-entry line, then `lantern_choices`); "Cut the cord they tied." → `~ sc2_cord_cut = true`, line "Someone you vouched for got here first. That cord is theirs." tagged `#set_global:sc2_cord_cut:true` → `lantern_choices`; "Break a seal." → `~ sc2_seals_broken += 1`, one line on the seal giving way → `lantern_choices`; "Break the last seal. This ends the night." → `~ sc2_won = true`, line tagged `#set_global:sc2_won:true #complete_task:sc2_night_over #exit_conversation` → `lantern_done` | as stated | cord: `{sc2_inside_help and not sc2_cord_cut}`; seal: `{(not sc2_inside_help or sc2_cord_cut) and sc2_seals_broken < sc2_seals - 1}`; last seal: `{(not sc2_inside_help or sc2_cord_cut) and sc2_seals_broken == sc2_seals - 1}`; step back ungated |
| `lantern_done` | One line: the flame is out. One choice "Signing off." with `#exit_conversation` → `lantern_done` | `#exit_conversation` | — |

Tone: HaX's usual voice in this universe, dry and quick, pulp-horror relish kept for the lantern; never guesses who is
a cultist. The ring knot names Quist and the tattoo knot names Morrow, one guilty and one clear (R1, F1, P-a/P-e); both ship whole (fixture A's `key_seen`, §13.8 of the deduction plan). P-j: every
choice that could act reads `not deduction_closed`; the lantern knots exist only after the close. DL36: the ring and
tattoo choices read `sc2_ring_sighted` / `sc2_photo_sighted` under `not deduction_closed`.

### 11.4 `sc2_foes`

Knots `acolyte` and `lamplighter`, each one hostile line (robed, chanting about the light) and `#exit_conversation`.
No VARs, no grants, no names.

## 12. DL8 and DL6 expectations

**Opening rooms**: `sc2_foyer` (start), `sc2_reading_room` (no lock). **Closed**: `sc2_security` (key: Dunmore's line
is inside `{ sc2_curator_thanked: … }`; the lockpick never counts); `sc2_society_office` (PIN only on the shift notes, in
the closed security office); `sc2_undercroft` (rfid, no card; opened only by `onClose`); the cloak cupboard (a box in
the foyer, PIN only on the shift notes).

**Opening facts (derived)**: the sign-in sheet only (`sc2_collector_where`, `sc2_lecturer_where`, loose in the foyer).
The flyer is in the closed security office (§15.3). Dunmore's four `where` grants are open in play from the start, but
DL8 does not count them: a free NPC grant may sit only behind its own cell's `se_intel_` gate (`npc_grant_open?`,
`deduction.rb` near `:2187`), and each of his topic gates names two cells (`not se_intel_a or not se_intel_b`). The
derived opening is stricter than play; both pass with all four open, so the sheet takes the derived set rather than
splitting his topics into four.

| Held at the opening | Result |
|---|---|
| Derived: `in_hall` Quist and Morrow | **0 decided, 4 open, 0 guilty: pass**, a margin of two over `minOpen` 0.5 (`maxGuilty` 0; DL8 in `deduction.rb`) |
| In play, with Dunmore asked: + `undercroft_stair` Calloway and Penhallow | Morrow and Quist open (Keeper false; sign and want unknown, two signs possible). Calloway and Penhallow open (stair; codex possible). **0 decided, 4 open** |

**One-place check** (`deduction.rb:2255-2280`: each closed place added alone; no warning expected):

| Opening + | Decided | Still open |
|---|---|---|
| security office (CCTV, flyer) | none (Quist: ring, want unknown; Morrow: tattoo, want unknown) | all four |
| Society office (forum) | Penhallow Keeper (both `in_hall` held, so he is on the stair); Calloway clear (other books, at most one sign); Morrow clear (in the hall, other books) | **Quist** (codex held, sign unknown: a ring or tattoo would make two) |
| cloak cupboard (coats) | none | all four (no `want` cell held) |
| Undercroft | none (no routes) | all four |

**DL6**: with every route, the evaluator decides all four as the solution (Quist Lamplighter by ring + codex;
Penhallow Keeper by stair + codex, and also two signs if the coat is held: `solution` names `keeper`, the first
profile; Calloway and Morrow clear). The witness has 2 charged clue topics and answers both before wary. After a wrong
call (`lose_ally`, tamper): every Dunmore cell has a second route (sign-in sheet, CCTV) and both fadable cells keep an
open route (flyer, CCTV), so every cell stays reachable.

**DL12 and the ending**: the close's only door is `onClose`'s `unlock_door sc2_undercroft`; the ending (`sc2_won`,
`sc2_lost` credits) is written by HaX's `lantern_choices` tag, opened by his `object_interacted` mapping on "The
lantern" in that room. DL12 traces that path (`room_call_ends?`, `deduction.rb`), so neither close knot warns.

**Expected validator result**: no DL error. Expected findings, on purpose: "No item opens" `sc2_undercroft` (only
`stakes.onClose` opens it; fixture A has the same finding for its sanctum); the generic suggestions (VM, patrols,
lighting). Any other DL finding is a stop. The data agent runs
`RBENV_VERSION=2.7.8 ruby scripts/validate_scenario.rb scenarios/showcase_deduction_verdicts/scenario.json.erb --strict-social --no-graph`
on the data with stub ink (every knot, choice gate and tag of §11 present, lines as placeholders) **before** the ink
agent starts, and pastes the DL8 opening-room list and the full finding list into its handover.

## 13. Bridge-script outline

### 13.0 Critical path (25 interactions, §0.5)

R1 (F2): the path verifies before it acts. At the ring call Quist holds one sign and no `want` cell, so he is not
decidable; the demo watches first, reads the forum, then has HaX act.

1 Dunmore: the kind word (key); 2 the security office door; 3 the CCTV monitor; 4 HaX's ring call (opens by itself):
"Watch where it goes."; 5 the flyer; 6 HaX's tattoo call (opens by itself): "Watch where she goes."; 7 the shift
notes; 8 the Society office keypad (3107); 9 the Society PC; 10-13 the four signatures on the forum (Quist now
decidable: ring + Codex); 14 phone HaX: "About that ring."; 15 "Have it seized at the door."; 16 "Seize it."
(confirm; the line ends the call, so no "Go on"); 17 Dunmore: vouch for Morrow; 18 its confirm; 19 Penhallow: "I
know what you are."; 20 "Say it." (confirm); 21 phone HaX: "I'm going down."; 22 "Go down."; 23 the debrief's Finish;
24 the Undercroft stair and the lantern; 25 "Break the last seal." Every choice, confirm, pickup and keypad entry
counts once (R2, S1, R3 T2: 26 before the vouch cut; one vouch, for Morrow, saves two). One right vouch sets `sc2_lifted`;
Calloway left unnamed is stored `clear` / `none` at the close, which is neither a wrong call nor a miss, so the path is
unaffected. With the flyer seen, Morrow holds one sign and a vouch on "other books" is still the call to weigh. Optional: the vouch for Calloway (as for Morrow), the sign-in sheet, the coats (cupboard 0412), Dunmore's topics, the members' talk, the board
from HaX, the nudge.

### 13.1 Jobs

Files `tools/playtest/showcase/bridge-sc2-verdicts.jsonl` (job 1), `bridge-sc2-wrong.jsonl` (2), `bridge-sc2-photo.jsonl` (2b, R1),
`bridge-sc2-kindled.jsonl` (3), `bridge-sc2-novouch.jsonl` (3b), `bridge-sc2-ko.jsonl` (4), each wired in `tools/playtest/se/run-suite.sh` JOBS (the port is `PLAYTEST_PORT`). Every job ends by
asserting **all four** `deduction_outcome_<s>` values (SR1-5).

**Job 1 `showcase-verdicts` (clean, the lift).**
1. New game. T10 bootstrap: the client case has no `solution`, no unearned cell, the skeleton exact (4 suspects, 3
   slots, 7 clues, 2 profiles). HaX's first call opens; assert its knot holds the knockout warning line.
2. Parity probe (P-a to P-d): the four member stories' `hub.topics` offer the same four choice texts; `social.characters`
   holds only `sc2_curator`; the four tickets have the same `type` and `name`; the four coats sit in one container.
3. Dunmore: both clue topics, then the kind word. Assert four `where` grants, the sign-in sheet picked up
   (bridge-only here), influence 0 → −15 → 0, the key in inventory. Assert the board: **4 open, 0 decided** (DL8 live).
4. Security office (key). CCTV: assert one toast "Noted: 3 clues from the CCTV monitor in the security office",
   `sc2_ring_sighted` true, HaX's `ring_seen` opens with **"Watch where it goes." first**; choose it. Assert
   `sc2_ring_choice` "watch", no verdict for Quist, and that the hub **still offers** "About that ring." (R1, F2).
   Then the flyer (on the path since R3, T2): `sc2_photo_sighted` true, HaX's `photo_seen` opens (queued behind the ring call when
   both land together) with "Watch where she goes." first; choose it; the hub offers "About that tattoo." (parity:
   both sighting scenes have the same three choices in the same order).
5. Shift notes; Society office 3107; the PC; select the four signatures. Assert each cell lands **on the board**
   (server-held, not only the toast); Penhallow and Quist decidable; Calloway and Morrow clear on the board.
   Phone HaX → "About that ring." → "Have it seized at the door." → assert "Not yet." offered → "Seize it." Assert
   `deduction_verdict_sc2_collector` "guilty", `deduction_outcome_sc2_collector` `right_guilty` at once
   (`reveal: "now"`), `sc2_ring_choice` "seize", and that the hub no longer offers the ring.
6. Coats (bridge-only): cupboard 0412, pick up all four; assert four grants.
7. Dunmore: vouch Morrow only (R2, S1; Calloway stays unnamed). Assert `right_clear` for Morrow, `sc2_lifted` true (server),
   `sc2_vouched_lecturer` true and `sc2_vouched_archivist` false, the vouch choice for Morrow gone, and HaX's hub no longer
   offers "About that tattoo." (Morrow has a verdict).
8. Penhallow: "I know what you are." → assert the "Not yet." sibling → "Say it."; `right_guilty`.
9. Calloway is unnamed, so the `closeHint` toast does not fire (it needs a verdict on every member); assert the board footer shows
   `closeRoute` instead (R3, T1). Phone HaX → "I'm going down." → assert "Not yet" offered → "Go down." Assert in one
   server state: `deduction_closed` true, W 0, M 0, then `sc2_rite` "guttering", `sc2_seals` 1, no foe revealed.
   Debrief: four right rows, the `closingLine`, the `stakesCostly` override, no note lines. Finish: assert the mission
   has **not** concluded and `sc2_undercroft` is unlocked.
10. Walk the stair: `sc2_in_undercroft` true; the lantern's observation is the one-seal variant. Interact: HaX's
    `lantern` opens with the lift line and the guttering line, offers "Break the last seal." and no "Break a
    seal."; choose it. Assert `sc2_won`, `sc2_night_over` complete, the win music entry ("THE LANTERN GUTTERS"), the
    `CASE CLOSED` conclusion header, credits lines "Every call was right.", "A member you trusted…", "The ring was
    taken at the door."
Outcomes: Quist `right_guilty`, Penhallow `right_guilty`, Morrow `right_clear`, Calloway `right_clear`.

**Job 2 `showcase-verdicts-wrong` (blazing, the loss).**
1. New game. Accuse Morrow face to face → `wrong_guilty` toast now; assert escalation 1: Dunmore walks out
   (`sc2_curator_gone`), his topics and vouch choices unreachable, the tamper toast "Someone has been through the
   coats.", `deduction_faded_sc2_lecturer_sign` true; open the cupboard (shift notes via lockpick into security) and
   assert the raincoat's faded text and that picking it up grants nothing; the flyer still grants Morrow's sign.
2. Accuse Calloway → escalation 2: `sc2_found_out` true and HaX's `found_out` opens with "Not yet." beside "Go down.";
   choose "Go down.".
3. Assert W 2, M 2 (Quist and Penhallow unnamed → `missed_guilty`), `sc2_rite` "blazing", `sc2_seals` 4,
   `sc2_inside_help` **false** (the condition stops unnamed cultists), all three foes recorded as revealed before the
   Undercroft loads. Finish; enter the Undercroft; assert the three foes visible and hostile.
4. Let the foes knock the player out. Assert no ending-check overlay (`endingCheck: false`), `sc2_lost` true,
   `mission_failed` "lantern", the loss credits ("THE LANTERN BURNS", `playlist "end"`) open over the KO screen with
   **no Respawn click**; both warning lines shown. Reload: the conclusion replays to the same loss credits (SR4-8).
Outcomes: Morrow `wrong_guilty`, Calloway `wrong_guilty`, Quist `missed_guilty`, Penhallow `missed_guilty`.

**Job 2b `showcase-verdicts-photo` (R1, F1: acting on one sign, the wrong call).**
1. New game. Dunmore's kind word (key); security office; read the flyer **first** (not the CCTV). Assert
   `sc2_photo_sighted` true and HaX's `photo_seen` opens with "Watch where she goes." first; choose "Have her held at
   the door." → assert "Not yet." offered → "Hold her. This can't be taken back."
2. Assert `deduction_verdict_sc2_lecturer` "guilty", `deduction_outcome_sc2_lecturer` `wrong_guilty` at once,
   `sc2_photo_choice` "seize", W 1, and escalation 1: `sc2_curator_gone`, the tamper toast (Quist's ring cell is the
   first listed cell neither held nor faded, so `deduction_faded_sc2_collector_sign` true); the hub no longer offers
   "About that tattoo.".
3. CCTV: Quist's ring still granted (the CCTV route has no `closedBy`); the ring call opens; "Watch where it goes.".
   Forum (shift notes, 3107, the PC, four signatures); phone HaX → "About that ring." → seize (`right_guilty`).
   Penhallow: accuse (`right_guilty`). Go down; assert the rite, seals and foes match §6's row for W 1, M 0; Finish;
   the credits show "The tattoo's owner was held at the door." and "You named a member who had done nothing."
Outcomes: Morrow `wrong_guilty`, Quist `right_guilty`, Penhallow `right_guilty`, Calloway `right_clear`.

**Job 3 `showcase-verdicts-kindled` (the cost gate).**
1. Get the key, CCTV; HaX: "Have it seized" (Quist `right_guilty`).
2. Dunmore: vouch Penhallow → `missed_guilty`, `sc2_inside_help` true (server; `cost: true`), `sc2_lifted` false. Vouch
   Calloway and Morrow → `right_clear`, `sc2_lifted` true.
3. Assert the `closeHint` toast (all four have verdicts: Quist, Penhallow, Calloway, Morrow; R3, T1). Go down: W 0, M 1, `sc2_rite` "kindled", `sc2_seals` 2, the lamplighter revealed, no acolytes.
4. Finish, stair, lantern: assert "Cut the cord they tied." is offered and no seal choice is; cut it (the HaX line);
   then "Break a seal." once and "Break the last seal.".
   Before the last seal: let the lamplighter knock the player out → the game-over overlay with HaX's hint, Respawn
   reloads; a second KO does the same (`once: false`, non-blazing).
5. Win as in job 1, with the warning credit line about the cord.
Outcomes: Penhallow `missed_guilty`, Quist `right_guilty`, Calloway and Morrow `right_clear`.

**Job 3b `showcase-verdicts-novouch` (the control, SR3-5).** Seize the ring; accuse Penhallow; vouch for no one; go
down. Assert `sc2_rite` "guttering", `sc2_seals` 2, and after Finish `sc2_lifted` still **false** (Calloway and Morrow
are graded `right_clear` at the close; their collected `onRightClear` runs at Finish and its condition stops it). The
lantern opens with no lift line; two seal actions; win. Outcomes: Quist `right_guilty`, Penhallow `right_guilty`,
Morrow `right_clear`, Calloway `right_clear` (verdicts stored `clear` / `none`). With job 1 it proves the vouch lifts
a seal on the clean path.

**Job 4 `showcase-verdicts-ko`.** First punch on Quist → the engine warning toast once
(`firstPunchAttacksOn`, `deduction-strings.js:85`); KO Quist → `ko` verdict, `right_guilty`; his ticket drops; pick it
up → `sc2_collector_sign` earned through `revealsFacts` (server-earned: the board shows it with no client claim) and
`sc2_ring_sighted` stays false (the `onEarn` condition reads his verdict), so HaX's ring call never opens. Reload → the KO is reconciled (Quist
still knocked out, verdict kept, no second verdict request). Close via HaX; assert all four outcomes (Quist
`right_guilty`, Penhallow `missed_guilty`, Morrow and Calloway `right_clear`).

**Job 5 (in jobs 1 and 4).** T10 on bootstrap and after a reload; the live routes `deduction/verdict` and
`deduction/close` answer as the plan says; no global-change trigger route exists in SC2, so §0.6's on-board check is
done for the osint, CCTV and coat routes instead (job 1 step 5, job 2 step 1).

## 14. Parity table (P-a to P-l)

| # | Rule | SC2 | Where |
|---|---|---|---|
| P-a | Same NPC mechanics | Holds (R1, F1): HaX has a sighting scene with an `act` route for Quist's ring and for Morrow's tattoo, one guilty and one clear, the same shape; no member has an influence block; each has 2 talk topics (1 guarded, 1 warm), the same accuse choice and "Leave it there."; no refusal words, no kind word; one identical ticket each | §3, §11.2 |
| P-b | Own topics grant evenly | Holds: no member topic grants | §11.2 |
| P-c | Witnesses cover every suspect equally | Holds: each of Dunmore's two clue topics names all four (two grants, two neutral); his lore topic names each once, its long-standing / newer pairs crossing the guilt split (R1, F0); one vouch choice per member | §11.1 |
| P-d | Locks are not tells | Holds: the four coats share one cupboard and one PIN; four tickets, one shape | §2.1, §3 |
| P-e | Help and favours do not track guilt | Holds: no favours or volunteers; Dunmore's key opens on the kind word for everyone; the extra verdict channel (HaX's sighting scenes) is split one guilty, one clear (R1, F1) | — |
| P-f | Records verify both ways | Holds: the coats show Morrow's and Penhallow's tattoo cards alike, Quist's ring box and Calloway's bare pass; the forum shows two Codex requests and two other requests | §2.1, §3.1 |
| P-g | Voice | Holds by spec: one warm and one guarded line each; four guarded shapes, Morrow's shares Quist's construction; blind-read target: no split between the guilty pair and the clear pair | §11.2 |
| P-h | Tamper lists mix | Holds: `[sc2_lecturer_sign, sc2_collector_sign]`, one clear and one guilty, neither an opening fact (the flyer is in the security office, §15.3), so the fade can land on either; Morrow's is first (DL32(e) quiet) | §4, §15.3 |
| P-i | Hidden foes by role; ids by suspect and slot | Holds: `sc2_role_*` foes; cell ids `sc2_<role>_<slot>`; the rite, seal and foe conditions read only W, M and the one shared `sc2_lifted`; no shipped string tests a member's outcome; debrief notes are server-held | §5, §6 |
| P-j | After the close | Holds: every vouch, accuse and ring choice reads `not deduction_closed`; the server refuses verdicts after the close; the outcome-list conditions stop close-time lift and cost | §4, §11 |
| P-k | Faded objects look faded | Holds: the two fadable coats have `textVariants`; their coat routes carry `closedBy` and their triggers the fade condition; the flyer, CCTV and tickets are the recovery routes | §2.1, §5, §6 |
| P-l | Warn every call | Holds: the brief names every call including the knockout; HaX's first call repeats it; each verdict choice says it cannot be taken back; accuse and both closes have "Not yet"; the engine's first-punch toast | §10.1, §11 |

## 15. Settled here (differences from the plan, and choices the plan left open)

1. **Rooms and layout**: foyer `room_m09_front` (start), reading room `room_m09_reading` (10x6), security office
   `room_security`, Society office `room_m09_office`, Undercroft `room_m09_restricted`; foyer north to the reading
   room and east to security; reading room west to the Society office and north to the Undercroft. Codes: Society
   office 3107, cupboard 0412.
2. **The Undercroft lock is `rfid` with no card**, not a key lock: the start lockpick would open a key lock. Its "No
   item opens" finding is expected (fixture A's sanctum).
3. **The tamper list is two cells, not four** (`[sc2_lecturer_sign, sc2_collector_sign]`). DL7 counts only declared
   routes (`deduction.rb:1700-1718`, `routes_of` at `:148-153`), so a `revealsFacts` ticket is not a second route, and
   Calloway's and Penhallow's sign cells would have none. The list still mixes clear and guilty (P-h). The tamper fades
   one cell per run anyway (`deduction-runtime.js:986-1003`). **The flyer hangs in the security office, not the
   foyer**: in the foyer Morrow's sign was an opening fact, held before any wrong call, so the tamper skipped it and
   always faded Quist's ring, the guilty cell (DL32(e) drops opening facts from the list). Beside the CCTV, the two
   recovery routes share one room, and Morrow's cell is unheld at the opening, so the first fade is the innocent one
   unless the player already holds it.
4. **No `stakes.suspects`**: the lift is one shared `onRightClear` (`sc2_lifted`) and the helper is the curator ink's
   act global `sc2_vouched_<role>`. The plan's per-suspect `set_global sc2_helper_<role>` would trip DL32(d)
   (`deduction.rb:1520-1537`: a per-suspect list writing a read global its paired list does not write).
5. **`condition: "!globalVars.deduction_closed"` on `onRightClear` and `onMissedGuilty`.** The close stores every
   unnamed suspect as `clear` / `none` (`deduction_case.rb:418`), graded `right_clear` or `missed_guilty`, and Finish
   runs their collected lists (`:784`). Without the condition, job 3b's control would get a lift and job 2 an
   untrue "someone you vouched for" cord. The plan's job 3b assertion ("no lift line") needs it.
6. **The forced close is HaX's warned `found_out` knot**, reached by escalation 2's `set_global sc2_found_out` and a
   mapping, with a "Not yet." sibling (DL12: every close is warned); no server-run `verdict_close`.
7. **The lantern is an object plus HaX's phone chat**, opened by an `object_interacted` mapping (no action starts an ink
   chat from an object; `apply-actions.js` action list). The seal count lives in `sc2_seals_broken`; the last seal is
   warned in its choice text with "Step back for now." beside it, so the clean path's lantern is one choice.
8. **Dunmore has two clue topics plus one free lore topic**, not three clue topics: there are only four `where` cells,
   and two topics of two grants each keep P-c exact.
9. **Critical path 25**, not 20 (plan §0.5, §3): one vouch, for Morrow, not two (S1; the plan's §3 counts vouches for Morrow and Calloway); the flyer and its "Watch where she goes." are on the path (R3, T2) so the vouch is the aha call; the forum takes four selections (one per signature; `osint-browser-minigame.js:903-935`
   grants one `fact` per block), and the accusation has its confirm. Still within 25.
10. **Debrief notes are per suspect**, each keyed on that member's own outcome (the note needs `suspect`, DL14,
    `deduction.rb:1205-1222`); they are server-held, so they ship nothing before the close.
11. `nudge: true`, with HaX's per-member nudge knot (the plan left it unstated; "verify before acting" is the lesson).
12. `strings`: `stakesCostly`, `noBlameAllRight`, `noBlameRuleMisread`, `noBlameWorkedOut` only.
13. The ticket is a `notes` item with `text` and `revealsFacts`; it is listed as server-earned, not as a route
    (fixture D's `d_chen_carry_2` shape).
14. The coats' shipped names carry no member name (DL32 tie texts read contents' names and `textVariants`); the owner
    is in the `text`.
15. Sprites (all with `_talk` and `_visemes`, none a starter): `ruth_halloran`, `robert_vance`, `delphine_arvanitis`,
    `frank_callahan`, `wendell_briggs`; foes `operative_cipher`, `operative_static`, `nightshade`. Object sprites:
    `aes_clipboard1`, `notice_board1`, `m10_cupboard1`, `cctv_monitors1`, `notes_notebook1`, `bankers_lamp1` (the
    lantern; replace with a lantern sprite if the room-dressing pass makes one).
16. The sign-in sheet is a takeable note with a pickup trigger (SC1's slip pattern); the flyer and CCTV are
    `triggerOnInteract` objects (object routes).
17. `t_sc2_ko_loss` also completes `sc2_night_over`, so the blazing KO reaches the loss credits (R4 "SC2's KO and
    Respawn"); `fail_mission` reason `"lantern"`.
18. Win music `playlist "victory"`, loss `"end"`, each with its own `headerText`.
19. Placeholder names: the Pale Lantern Society, the Lamplighters, the Lantern Codex, the Lit Wick studio, the Lamp
    Room forum (until the universe-bible pass, plan §11 point 5).
