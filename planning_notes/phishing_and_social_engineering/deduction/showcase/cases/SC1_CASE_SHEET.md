# SC1 "The Last Course": case sheet (the template sheet)

Status: **ready for the data and ink agents** (2026-12-02). Source: `../SHOWCASE_PLAN.md` rev 5, §0 and §2;
`../reviews/SHOWCASE_R1.md` (SR1-2, SR1-3, SR1-18, SR2-12, SR5-2); fixtures B (house style) and D (strict case,
final call, credits). This sheet is the build contract: where it and the plan differ, this sheet wins, and §15
lists every such difference. The shape of this sheet is the template the other five follow
(`CASE_SHEET_TEMPLATE.md`).

Lesson in one line (the debrief's closing line says it): *a door code records a credential, not a person, and
elimination can make you sure of a fact you never saw.*

## 1. Identity and scope

| Item | Value |
|---|---|
| Scenario id and folder | `showcase_deduction_board` → `scenarios/showcase_deduction_board/` (plan §1; the name `showcase_deduction_last_course` is not used) |
| Files | `scenario.json.erb`, `mission.json`, `ink/sc1_*.ink` + compiled `ink/sc1_*.json` |
| Player-facing title | "The Last Course" (`social.deduction.title`, credits title) |
| Framing | murder mystery (country house); `verdictNoun` "Poisoner" / "Cleared"; `guiltyCount: 1` |
| Features (plan §2) | case-file mode; marks, profile picker, reasons (S22); nudge on with both how-lines; `closeRoute`; `has` + count elimination; the pigeonhole step; `not`; `any`; `guiltyCount`; `count: 1` clues; the pass slot deciding someone; the board from ink (S24); the final call with `requiresAll` and `requireGlobal`; `retry: 1`; strict stakes; the debrief lines; the engine's ending warning at Finish |
| Cast | 4 suspects, 1 witness, 1 phone handler |
| Rooms | 4 |
| Critical path | 18 interactions (§13.0; BF-SC1: the call's confirm now counts); target play time 6 min |
| Combat | none: `"disableAttacks": true` |
| Prefixes | every id, global, task and trigger in this case starts `sc1_` or `t_sc1_` |

## 2. Rooms, doors and placements

All positions are tiles relative to the room, inside the walls (a 10x10 room's floor is x 1 to 8, y 2 to 8: one
wall tile east and west, two north, one south). The layout is one north-south chain, so every side has a single
door and the engine places it (`README_scenario_design.md` "Door Placement Rules").

| Room id | `type` | Size | `door_sign` | Lock | `connections` |
|---|---|---|---|---|---|
| `sc1_kitchen` | `room_lw_kitchen` | 10x10 | "Kitchen" | none | `north: sc1_dining` |
| `sc1_dining` (start) | `room_meeting` | 10x10 | "Dining room" | none | `south: sc1_kitchen`, `north: sc1_library` |
| `sc1_library` | `room_hq_director` (walnut, bookcase, globe, big desk: reads as a library) | 10x10 | "Library" | none | `south: sc1_dining`, `north: sc1_study` |
| `sc1_study` | `room_ceo` | 10x10 | "Sir Aubrey's study" | `"locked": true, "lockType": "pin", "requires": "1847"` | `south: sc1_library` |

`startRoom: "sc1_dining"`, `startPosition: { "x": 5, "y": 7 }`.

Placements (every object and person NPC carries this `position`; the phone NPC has none):

| Room | Thing (id) | Position |
|---|---|---|
| dining | case file `sc1_case_file` (on the table) | 4, 4 |
| dining | Mrs Ashdown `sc1_housekeeper` | 8, 6 |
| dining | Rufus Thorne `sc1_partner` | 2, 7 |
| dining | Ada Pellow `sc1_niece` | 8, 3 |
| kitchen | Mira Kestrel `sc1_cook` | 7, 4 |
| kitchen | coffee slip `sc1_coffee_slip` (on the spike) | 8, 3 |
| library | Dr Edwin Lark `sc1_doctor` | 7, 5 |
| library | desk drawer `sc1_library_desk` | 2, 3 |
| library | photo tablet `sc1_photo_tablet` (on the desk) | 5, 4 |
| library | leather briefcase `sc1_briefcase` | 8, 6 |
| library | vanity case `sc1_vanity_case` | 2, 7 |
| library | study keypad, outside `sc1_keypad_outside` | 3, 2 |
| study | keypad log panel `sc1_keypad_log` | 8, 7 |
| study | sticky note `sc1_sticky_note` (on the desk) | 4, 4 |
| study | last letter `sc1_last_letter` (side table) | 7, 4 |

Check (data agent; a check, not a decision): render each room once (the `mission-room-dressing` render or a
playtest screenshot) and confirm every listed tile is reachable. If template furniture blocks one, move it to the
nearest free floor tile **in the same room** and record the new tile in the handover. Run
`python3 scripts/check_door_alignment.py` and `python3 scripts/predict_door_sides.py` on the `.erb`.

### 2.1 Objects in full

Exact field values. `takeable` is `false` unless stated. No object has `triggerOnInteract` except
`sc1_keypad_log`.

- **`sc1_case_file`**: `"type": "case-file"`, `"name": "Case file"`, `"observations": "Your notes on the four guests. The call is made here once the inspector arrives."`, `"minigameData": { "mode": "deduction", "allowSubmit": true }`. No top-level `mode` (DL20b).
- **`sc1_coffee_slip`**: `"type": "notes"`, `"name": "Coffee slip"`, `"takeable": true, "readable": true`, `"observations": "A kitchen order slip on the spike."`, `"text": "21:00. Terrace. Coffee for Dr Lark, black, two sugars."`.
- **`sc1_library_desk`**: `"type": "safe"`, `"sprite": "exec_desk_drawer1"`, `"name": "Library desk"`, `"locked": true, "lockType": "key", "requires": "sc1_library_lock", "keyPins": [45, 30, 55, 35], "difficulty": "easy"`, `"observations": "Sir Aubrey's writing desk. The drawer is locked."`, `"contents"`: one note **`sc1_will`**: `"type": "notes"`, `"name": "Last will"`, `"takeable": true, "readable": true`, `"text": "Last will of Sir Aubrey Fane, witnessed by E. Ashdown. Hollowmere House and the estate to my niece, Ada Pellow. To Mira Kestrel and Dr Edwin Lark, my thanks and nothing more: they would only argue about it."`.
- **`sc1_briefcase`**: `"type": "suitcase"`, `"sprite": "briefcase13"`, `"name": "Leather briefcase"`, the same lock fields as the desk, `"observations": "A leather briefcase with a brass lock. The tag reads R. T."`, `"contents"`: **`sc1_buyout_clause`**: `"type": "notes"`, `"name": "Partnership agreement"`, `"takeable": true, "readable": true`, `"text": "Fane & Thorne Ltd, partnership agreement, clause 14: on the death of either partner, the survivor buys the other's share at its 1998 value. Pencilled beside it: 'a fraction of today's'."`.
- **`sc1_vanity_case`**: `"type": "suitcase"`, `"name": "Vanity case"`, the same lock fields, `"observations": "A small vanity case with a brass lock. The tag reads A. P."`, `"contents"`: **`sc1_landing_print`**: `"type": "notes"`, `"name": "Instant photo"`, `"takeable": true, "readable": true`, `"text": "An instant-camera print, written on the white strip: '20:57, the landing'. Ada Pellow's selfie on the upstairs landing. At the far end of the study corridor, behind her, a figure: too dark to make out."`.
- **`sc1_photo_tablet`**: `"type": "tablet"`, `"name": "Photo tablet"`, `"locked": true, "lockType": "pin", "requires": "0614"`, `"observations": "The house's shared photo tablet. Everyone's pictures end up here."`, `"contents"`: **`sc1_garden_photo`**: `"type": "notes"`, `"name": "Garden photo"`, `"takeable": true, "readable": true`, `"text": "Garden photo, 21:02, from the shared album: Mira Kestrel and Dr Lark on the terrace, coffee cups in hand, the storm clouds behind them."`.
- **`sc1_keypad_outside`**: `"type": "notes"`, `"sprite": "m09_keypad1"`, `"name": "Study keypad"`, `"readable": false`, `"observations": "The study door's keypad. Its little screen: 'Last code used, before you: 21:01'. The full log is on the panel inside."`. Grants nothing.
- **`sc1_keypad_log`**: `"type": "notes"`, `"sprite": "m10_keypad_plate1"`, `"name": "Keypad app log"`, `"readable": false`, `"observations": "The keypad's app panel, inside the study door."`, `"triggerOnInteract"`: `[ { "type": "hint", "title": "Study keypad, codes issued", "display": "panel", "message": "Codes issued for this door: R. Thorne (partner's code), M. Kestrel (deliveries), Hollowmere police (emergency). Not issued: A. Pellow, E. Lark. Last used before you: 21:01. Then 21:14: you, on the police code. The panel records codes, not people: it can't say who typed one." }, { "type": "grant_facts", "facts": ["sc1_partner_door", "sc1_cook_door", "sc1_niece_door", "sc1_doctor_door"], "place": "the keypad log in the study" } ]`. BF-SC1: the hint is a readable panel (`display: "panel"`, DL42 quiet); neither log entry names a suspect's code. `sc1_keypad_outside` gains an `observationVariants` entry on `sc1_study_seen`: "The keypad's little screen: 'Last code used: 21:14'. That was you." No `contents`, no `minigameData`, not takeable: DL25 and DL26 quiet (fixture D's `d_volkov_ticket` is the same shape).
- **`sc1_sticky_note`**: `"type": "notes"`, `"sprite": "notes_postit1"`, `"name": "Sticky note"`, `"takeable": true, "readable": true`, `"observations": "A yellow sticky note on the desk."`, `"text": "Photo tablet PIN 0614. (Aubrey, you WILL forget again.)"`. Not a clue; no trigger.
- **`sc1_last_letter`**: `"type": "notes"`, `"name": "Sir Aubrey's last letter"`, `"takeable": true, "readable": true`, `"observations": "An unsealed letter on the side table."`, `"text"`: a short letter to the household about the house, the storm and the port he was saving for the fish course. It names no guest and adds no case fact (the data agent writes it within that rule, 40 to 70 words).

The study door, the desk, the two cases and the tablet are the only locks. Ashdown's key (§3) is the only way
into the desk and the two cases (BF-SC1: the start lockpick is removed so the kind word matters; the three locked
objects' `observations` point at her, "Mrs Ashdown keeps the house keys"). (P-d.)

## 3. NPC records

Sprites are existing characters with `_talk` and `_visemes` sheets; no NPC uses a starter sprite (hoods, office
worker, guard, telecom). Every person NPC has `npcType: "person"`, `spriteSheet`, `spriteTalk:
"assets/characters/<sheet>_talk.png"`, `spriteVisemes: "assets/characters/<sheet>_visemes.png"`, `storyPath:
"scenarios/showcase_deduction_board/ink/<id>.json"`, `currentKnot: "start"`. No `voice` records yet (TTS is a
later pass, as in fixture B).

| Id | `displayName` | `social.people` role | Room | `spriteSheet` |
|---|---|---|---|---|
| `sc1_niece` | Ada Pellow | Niece and heir | dining | `lord` |
| `sc1_partner` | Rufus Thorne | Business partner | dining | `graham_whitfield` |
| `sc1_cook` | Mira Kestrel | Cook | kitchen | `lorna_easton` |
| `sc1_doctor` | Dr Edwin Lark | Family doctor | library | `julian_sallow` |
| `sc1_housekeeper` | Mrs Ashdown | Housekeeper | dining | `margaret_sorensen` |
| `sc1_inspector` | Inspector Dace | Inspector, on her way | dining (phone) | avatar only |

- **`sc1_housekeeper`** also has `"itemsHeld": [ { "type": "key", "id": "sc1_desk_key", "name": "Library desk key", "takeable": true, "opens_lock": "sc1_library_lock", "keyPins": [45, 30, 55, 35], "observations": "A small brass key on a green ribbon. Every small lock in the library takes it." } ]`.
- **`sc1_inspector`**: `"npcType": "phone"`, `"avatar": "assets/characters/helen_carver_headshot.png"`, `"phoneId": "player_phone"`, `"timedConversation": { "delay": 60000, "targetKnot": "first_call", "waitForEvent": "game_loaded", "skipIfGlobal": "sc1_dace_briefed", "setGlobalOnStart": "sc1_dace_briefed" }`. No `spriteSheet` (forbidden on a phone record), no `ring`, no `voiced`.
- **`social.characters.sc1_housekeeper`** (the witness block; fixture B's Tomás with SC1's numbers):
  `influence: { global: "sc1_housekeeper_influence", min: -100, max: 100, start: 0 }`; thresholds
  `wary` at −30 (`setGlobal sc1_housekeeper_wary true, clearOnRearm: true`), `refuses` at −45
  (`endConversation`), `reports` at −60 (`setGlobal sc1_housekeeper_reported true`; DL12 asks for a `reports`
  threshold on every witness); `channels: { person: "sc1_housekeeper" }`; `syncedVars:
  ["sc1_housekeeper_wary", "sc1_housekeeper_reported", "sc1_housekeeper_questions",
  "sc1_housekeeper_kind_given"]`. The four suspects have **no** `characters` entry (P-a: none carries the block).

Top level: `"player": { "id": "player", "displayName": "House-sitter", "spriteSheet": "female_hacker_hood_v2" }`;
`"narrator": { "id": "narrator", "skipTextValidation": true, "voice": { "name": "Algenib", "style": "Dry British
narrator, a country house in a storm.", "language": "en-GB" } }`; `"show_scenario_brief": "once"`;
`"disableAttacks": true`; `"startItemsInInventory"`: the phone `{ "type": "phone", "name": "Your phone",
"takeable": true, "phoneId": "player_phone", "npcIds": ["sc1_inspector"], "observations": "Inspector Dace's
number is the last one you dialled." }` only (BF-SC1: no lockpick). `"ambientConsumables": false` (BF-SC1: the kettle and the tray are scenery, not pickups).

## 4. The `social.deduction` block

Write it as below. Key order as in fixture B. Every `text` and `label` here is final.

```json
"deduction": {
  "title": "The Last Course",
  "verdictNoun": { "guilty": "Poisoner", "clear": "Cleared" },
  "suspects": ["sc1_niece", "sc1_partner", "sc1_cook", "sc1_doctor"],
  "guiltyCount": 1,
  "slots": [
    { "id": "at_nine", "label": "Where at nine", "perSuspect": "exactlyOne" },
    { "id": "door_code", "label": "The study code", "perSuspect": "exactlyOne" },
    { "id": "gain", "label": "Gains from the death", "perSuspect": "exactlyOne" }
  ],
  "clues": {
    "in_corridor":    { "slot": "at_nine",   "label": "in the study corridor",   "count": 2 },
    "seen_elsewhere": { "slot": "at_nine",   "label": "seen elsewhere at nine",  "count": 2, "clause": "seen elsewhere at nine" },
    "had_code":       { "slot": "door_code", "label": "had the study code",      "count": 2, "clause": "had the study code" },
    "no_code":        { "slot": "door_code", "label": "no study code",           "count": 2 },
    "inherits":       { "slot": "gain",      "label": "inherits under the will", "count": 1, "clause": "inherits under the will" },
    "business_gain":  { "slot": "gain",      "label": "gains from the business", "count": 1, "clause": "gains from the business" },
    "no_gain":        { "slot": "gain",      "label": "gains nothing",           "count": 2 }
  },
  "profiles": [
    {
      "id": "poisoner",
      "label": "Poisoner",
      "text": "Was not seen elsewhere at nine, had the study code, and either inherits under the will or gains from the business.",
      "parts": { "join": "all", "items": ["Was not seen elsewhere at nine", "had the study code", "inherits under the will or gains from the business"] },
      "rule": { "all": [ { "not": { "has": "seen_elsewhere" } }, { "has": "had_code" }, { "any": [ { "has": "inherits" }, { "has": "business_gain" } ] } ] }
    }
  ],
  "solution": { "sc1_niece": null, "sc1_partner": "poisoner", "sc1_cook": null, "sc1_doctor": null },
  "brief": { "source": "scenario_brief" },
  "verdicts": {
    "allowed": ["final"],
    "when": "final",
    "reveal": "end",
    "finalCall": { "requiresAll": true, "requireGlobal": "sc1_inspector_here" }
  },
  "stakes": {
    "rigidity": "strict",
    "disclosure": "brief",
    "briefText": "Name the wrong guest and the poisoner walks out with the storm.",
    "onRightGuilty": [],
    "onWrongGuilty": [ { "type": "fail_mission", "reason": "wrong_call" } ],
    "onMissedGuilty": [ { "type": "fail_mission", "reason": "wrong_call" } ],
    "onRightClear": [],
    "solvedTask": "sc1_case_solved",
    "scoreLine": true,
    "onClose": [
      { "type": "complete_task", "taskId": "sc1_case_closed" },
      { "type": "set_global", "key": "sc1_ending", "value": true }
    ],
    "retry": 1
  },
  "closeHint": "Every guest is marked. When the inspector is here, make the call on the case file in the dining room.",
  "closeRoute": "How this case closes: the final call on the case file in the dining room, once Inspector Dace arrives. Mark every guest; anyone you mark Cleared is cleared.",
  "nudge": true,
  "strings": {
    "stakesStrict": "Stakes: one wrong or missed call loses the mission. The poisoner walks out with the storm.",
    "finalConfirm": "This closes the case. Inspector Dace will act on every name you give her.",
    "retryBody": "Inspector Dace reads your list twice. Not all of it holds. Take one more look, or let her go with what you have.",
    "noBlameAllRight": "Every call matched the evidence. The inspector has her poisoner."
  },
  "debrief": {
    "closingLine": "A door code records a credential, not a person: the keypad log could only say 'one of these two'. A kitchen slip and a photo's timestamp placed the others, and elimination did the rest. A figure too dark to make out in the corridor was still a fact you could be sure of.",
    "notes": [
      { "suspect": "sc1_niece",  "condition": "globalVars.deduction_outcome_sc1_niece === 'wrong_guilty'",  "text": "Ada Pellow inherits and was on the landing, but the keypad log shows she never had the study code." },
      { "suspect": "sc1_cook",   "condition": "globalVars.deduction_outcome_sc1_cook === 'wrong_guilty'",   "text": "Mira Kestrel had the code for deliveries, but the garden photo puts her on the terrace at nine." },
      { "suspect": "sc1_doctor", "condition": "globalVars.deduction_outcome_sc1_doctor === 'wrong_guilty'", "text": "Dr Lark had no code and was on the terrace with his coffee at nine." }
    ]
  }
}
```

Notes for the data agent:
- `strings` (BF-SC1 adds `notesHow` "The call is made here once Inspector Dace arrives. Until then your marks are notes." (DL43 quiet), `makeCall` "Name the poisoner" and `confirmCall` "Give Dace the names", now overridable; the task title is "Make the call when the inspector arrives"): originally only these four overrides (all in `OVERRIDABLE_KEYS`, `deduction-strings.js:14-17`; `stakesStrict`
  begins with the engine text, as DL9 requires). The plan's "Name the poisoner" button is **not** overridable
  (`makeCall` is a fixed row), so it is dropped (§15).
- `closeHint` is set although `when: "final"` does not need it (it shows once every guest is marked).
- No `onEarn`, `favours`, `escalation`, `markedLabel`, `allowEarly`, `tamperText` or `commandBoard`.
- `social.people`: the six records of §3, in that order. `social.intelFacts`: §5.

## 5. Cells and routes

Cell ids are `sc1_<suspect role>_<slot>` (P-i: by suspect and slot, never the clue word). Each fact has `text`,
`label`, `subject` (the suspect), `source` (the object or NPC id) and `deduction: { suspect, clue, routes }`.
Every `object` and `trigger` route has `place` (DL18); an `npc` route has none. No route has `closedBy`.

| Fact id | Suspect | Clue | `label` | `text` | `source` | Routes (kind, id, room, place) |
|---|---|---|---|---|---|---|
| `sc1_niece_at_nine` | niece | `in_corridor` | Pellow: on the landing at nine | Mrs Ashdown saw Ada Pellow on the stairs to the study corridor just before nine. | `sc1_housekeeper` | npc `sc1_housekeeper` (dining); trigger `t_sc1_landing_print` (library, in `sc1_vanity_case`), "the instant photo in the vanity case" |
| `sc1_partner_at_nine` | partner | `in_corridor` | Thorne: in the study corridor at nine | Rufus Thorne was in the study corridor at nine. | `sc1_inspector` | npc `sc1_inspector` (dining), said only in her `after_close` knot, so earned after the final call. **R1/M1:** no object shows Thorne. R2: the route carries `place` "the garden photo, by elimination" so the debrief is honest. The cell must have a route (DL3, DL18, DL30), so it is the closing remark; in every play order Thorne's place is known only by pigeonhole (count). Expected non-DL note: DL12 witness warning (Dace has no `reports` threshold; deliberate) |
| `sc1_cook_at_nine` | cook | `seen_elsewhere` | Kestrel: on the terrace at nine | A garden photo at 21:02 shows Mira Kestrel on the terrace. | `sc1_photo_tablet` | trigger `t_sc1_photo` (library, in `sc1_photo_tablet`), "the garden photo on the tablet" |
| `sc1_doctor_at_nine` | doctor | `seen_elsewhere` | Lark: on the terrace at nine | Dr Lark took his coffee on the terrace at nine. | `sc1_coffee_slip` | trigger `t_sc1_slip` (kitchen, loose), "the coffee slip in the kitchen"; trigger `t_sc1_photo` (library), "the garden photo on the tablet" |
| `sc1_niece_door` | niece | `no_code` | Pellow: no study code | The keypad log shows no code issued to Ada Pellow. | `sc1_keypad_log` | object `sc1_keypad_log` (study), "the keypad log in the study" |
| `sc1_partner_door` | partner | `had_code` | Thorne: had the study code | Rufus Thorne has a partner's code for the study door. | `sc1_keypad_log` | object `sc1_keypad_log` (study), same place |
| `sc1_cook_door` | cook | `had_code` | Kestrel: had the study code | Mira Kestrel has a code for the study door, for deliveries. | `sc1_housekeeper` | npc `sc1_housekeeper` (dining); object `sc1_keypad_log` (study), same place |
| `sc1_doctor_door` | doctor | `no_code` | Lark: no study code | The keypad log shows no code issued to Dr Lark. | `sc1_keypad_log` | object `sc1_keypad_log` (study), same place |
| `sc1_niece_gain` | niece | `inherits` | Pellow: inherits the house | Sir Aubrey's will leaves the house and estate to Ada Pellow. | `sc1_housekeeper` | npc `sc1_housekeeper` (dining); trigger `t_sc1_will` (library, in `sc1_library_desk`), "the will in the library desk" |
| `sc1_partner_gain` | partner | `business_gain` | Thorne: buys the business cheaply | On Sir Aubrey's death Rufus Thorne may buy his share at its 1998 value. | `sc1_briefcase` | trigger `t_sc1_buyout` (library, in `sc1_briefcase`), "the agreement in the briefcase" |
| `sc1_cook_gain` | cook | `no_gain` | Kestrel: gains nothing | The will leaves Mira Kestrel nothing but thanks. | `sc1_library_desk` | trigger `t_sc1_will` (library), "the will in the library desk" |
| `sc1_doctor_gain` | doctor | `no_gain` | Lark: gains nothing | The will leaves Dr Lark nothing but thanks. | `sc1_library_desk` | trigger `t_sc1_will` (library), "the will in the library desk" |

Route JSON shapes: `{ "via": "npc", "id": "sc1_housekeeper" }`; `{ "via": "object", "id": "sc1_keypad_log",
"place": "the keypad log in the study" }`; `{ "via": "trigger", "id": "t_sc1_will", "place": "the will in the
library desk" }`. No route needs a declared `room`: no trigger route listens on a global (§0.6 SR5-1 does not
apply); each pickup trigger is placed through its `where.itemId` (`deduction.rb` route_place).

**DL32 shipped-text rule.** The lint reads object names and observations, NPC item names, trigger and timer
messages, credits and closing cards, and errors when one names a suspect beside a word of that suspect's
not-yet-open clue. So **none of those strings names a guest** (first name, surname or id); initials on the case
tags ("R. T.", "A. P.") are fine. Clue wording lives in note `text` and in `triggerOnInteract` hints, which the
lint does not read.

## 6. Triggers (top-level `triggers`)

Payload keys are the real ones: `item_picked_up:<type>` carries `itemId` (`systems/interactions.js:2181-2187`,
`minigames/container/container-minigame.js:2578`); `room_entered:<room>` carries `roomId`
(`core/rooms.js:3249`); `global_variable_changed:<name>` carries `value`. `once` is the default (true) on every
trigger; none sets it.

| Id | `on` | `where` | `condition` | Actions |
|---|---|---|---|---|
| `t_sc1_slip` | `item_picked_up:notes` | `{ "itemId": "sc1_coffee_slip" }` | none | `grant_facts ["sc1_doctor_at_nine"]`, place "the coffee slip in the kitchen" |
| `t_sc1_photo` | `item_picked_up:notes` | `{ "itemId": "sc1_garden_photo" }` | none | `grant_facts ["sc1_cook_at_nine", "sc1_doctor_at_nine"]`, place "the garden photo on the tablet" (the slip already granted Lark, so the photo adds 1 new clue: Kestrel) |
| `t_sc1_will` | `item_picked_up:notes` | `{ "itemId": "sc1_will" }` | none | `grant_facts ["sc1_niece_gain", "sc1_cook_gain", "sc1_doctor_gain"]`, place "the will in the library desk" |
| `t_sc1_buyout` | `item_picked_up:notes` | `{ "itemId": "sc1_buyout_clause" }` | none | `grant_facts ["sc1_partner_gain"]`, place "the agreement in the briefcase" |
| `t_sc1_landing_print` | `item_picked_up:notes` | `{ "itemId": "sc1_landing_print" }` | none | `grant_facts ["sc1_niece_at_nine"]`, place "the instant photo in the vanity case" |
| `t_sc1_study_seen` | `room_entered:sc1_study` | none | none | `set_global sc1_study_seen true` (neutral; grants nothing) |
| `t_sc1_letter` | `item_picked_up:notes` | `{ "itemId": "sc1_last_letter" }` | none | `complete_task sc1_read_letter` |
| `t_sc1_car` | `global_variable_changed:sc1_inspector_here` | `{ "value": true }` | `!globalVars.deduction_closed` | `hint`, title "Hollowmere House", message "Headlights in the drive: the inspector is here. Make the call on the case file in the dining room when you're sure." |

Single-fact grants use `grant_facts` with one fact, so every clue toast names its place ("Noted: 1 clue from the
coffee slip in the kitchen"). **As recorded by the bridges (engine question, pending P10-R2 R2; it may change):**
there is no batch "Noted: N clues" toast on server-withheld cells; the engine shows one "Noted" toast per clue.
The cracking lint's R2-4 (which reads only `grant_fact`) stays quiet, and the cracking lint's R2-4 (which reads only `grant_fact`) stays quiet.

`timers` (one entry): `{ "id": "sc1_car_timer", "delayMs": 240000, "cancelOnGlobal": "sc1_inspector_here",
"actions": [ { "type": "set_global", "key": "sc1_inspector_here", "value": true } ] }`. Dace's first call is her
`timedConversation` (§3), not a timer: no timer action opens a call (§15).

## 7. Declared globals (`globalVariables`)

Every one is read or written somewhere.

- Intel (12, `false`): `se_intel_<fact>` for each fact of §5.
- Case, server-written: `deduction_closed` false; `deduction_verdict_<s>` "" ×4; `deduction_outcome_<s>` "" ×4;
  `deduction_decidable_<s>` false ×4 (Dace's nudge lines read them); `deduction_solved` false;
  `deduction_wrong_calls` 0; `deduction_missed` 0; `mission_failed` false. (`<s>` is `sc1_niece`,
  `sc1_partner`, `sc1_cook`, `sc1_doctor`.)
- Witness: `sc1_housekeeper_influence` 0, `sc1_housekeeper_questions` 0, `sc1_housekeeper_wary` false,
  `sc1_housekeeper_reported` false, `sc1_housekeeper_kind_given` false, `sc1_housekeeper_latched` false (declared
  as fixtures B and D do; no ink reads it).
- Story: `sc1_dace_briefed` false; `sc1_inspector_here` false; `sc1_ashdown_thanked` false; `sc1_study_seen`
  false; `sc1_ending` false (written only by `onClose`; DL33).
- No `deduction_faded_*` (no tamper).

## 8. The board object

One board: `sc1_case_file` (§2.1), `"minigameData": { "mode": "deduction", "allowSubmit": true }`. It is the
only final-call route. Dace's ink opens the same board for viewing only with
`#trigger_minigame:case-file|mode=deduction` (the tag route never carries `allowSubmit`). The final call stays
disabled until `sc1_inspector_here` is true and every guest is marked (`finalCall`).

## 9. Objectives, credits and ending

`objectives`: one aim.

```json
{ "aimId": "sc1_case", "title": "The Last Course",
  "description": "Find out which guest poisoned Sir Aubrey, then make the call on the case file when the inspector arrives.",
  "status": "active", "order": 0, "missionConclusion": true,
  "conclusionScreen": { "type": "bond_visualiser", "bondVisualiserOpts": { "headerText": "CASE CLOSED" } },
  "tasks": [
    { "taskId": "sc1_case_solved", "title": "Name the poisoner, and only the poisoner", "type": "manual", "status": "active" },
    { "taskId": "sc1_read_letter", "title": "Read Sir Aubrey's last letter", "type": "manual", "status": "active", "optional": true },
    { "taskId": "sc1_case_closed", "title": "Make the call", "type": "manual", "status": "active" } ] }
```

Finish concludes the mission in the ordinary way (no §0.4 Finish pattern). `onClose` sets `sc1_ending`, which a
music event with credits keys on, so `finishEnds` is true (`deduction_case.rb:732-737`) and Finish step 0 asks
the engine's ending question while the optional letter is unread. A strict case may not end on a `success`
conclusion screen (DL9(e)): hence `bond_visualiser` with a header free of COMPLETE and SUCCESS.

`creditsOverlay: { "ticker": ["HOLLOWMERE HOUSE", "THE LAST COURSE"] }`: neutral, because the credits code has no
per-ending ticker and the one ticker shows on both endings (the loss header is "THE STORM TOOK THE POISONER").

`music.events` (fixture D's shape, `test_social_deduction_d/scenario.json.erb:89-160`):

1. **Win**: `"trigger": "global_variable_changed:sc1_ending"`, `"condition": "!globalVars.mission_failed"`,
   `"playlist": "victory"`, `"outcome": "contained"`, `autoStop`, `disableClose`, `fade` all true,
   `"headerText": "CASE CLOSED"`, `closingCard.lines`: "The inspector's car went back down the drive with one
   more passenger." / "Hollowmere House kept its silver, and most of its secrets." `credits`: `{ "text": "THE
   LAST COURSE", "style": "title" }`, `{ "text": "CASE CLOSED", "style": "subtitle" }`, `{ "text": "" }`,
   `{ "text": "The inspector has her poisoner.", "condition": "globalVars.deduction_solved" }`.
2. **Loss**: the same trigger, `"condition": "globalVars.mission_failed"`, `"playlist": "end"`, `"outcome":
   "active"`, the same three flags, `"headerText": "THE STORM TOOK THE POISONER"`, `closingCard.lines`: "The road
   reopened at dawn." / "By then the poisoner had gone with the storm." `credits`: `{ "text": "THE STORM TOOK THE
   POISONER", "style": "title" }`, `{ "text": "THE LAST COURSE", "style": "subtitle" }`, `{ "text": "" }`,
   `{ "text": "You named a guest who had done nothing.", "condition": "globalVars.deduction_wrong_calls >= 1" }`,
   `{ "text": "The poisoner was cleared and walked out into the rain.", "condition": "globalVars.deduction_missed >= 1" }`.

## 10. `mission.json`

```json
{
  "display_name": "Showcase: The Last Course",
  "description": "A deduction showcase: a country-house poisoning, four guests, a storm clock and a keypad that only knows codes. Shows the case board, clue counts, the pigeonhole step, the nudge and a strict final call.",
  "difficulty_level": 1,
  "secgen_scenario": null,
  "collection": "testing",
  "scoring": "tasks"
}
```

`scoring` stays `"tasks"` (DL9(g): `scoreLine` needs it). No `endingCheck` key (the warning stays on).

### 10.1 The brief (`scenario_brief`, verbatim)

> Sir Aubrey Fane collapsed at dinner at Hollowmere House. The port in his study was poisoned between the soup
> and the fish, and one of the four guests did it. A storm has cut the road. Inspector Dace is on her way and
> wants a name she can act on. You set up this house's smart locks and gadgets, so you know where its records
> are.
>
> Poisoner: Was not seen elsewhere at nine, had the study code, and either inherits under the will or gains from
> the business.
>
> Name the wrong guest and the poisoner walks out with the storm.
>
> Make the call on the case file in the dining room once the inspector arrives. Mark every guest first.

One JSON string; paragraphs joined with `\n\n`; the line wraps above are not in the text. It carries the profile
text and `briefText` verbatim (DL9(d), DL10) and "one of the four guests" (DL10 `guiltyCount`), and warns the one
call (P-l).

## 11. Ink: knot lists per NPC

The ink agent writes the dialogue; this section fixes the structure, grants, tags, gates and tone. Files:
`ink/sc1_housekeeper.ink`, `sc1_inspector.ink`, `sc1_niece.ink`, `sc1_partner.ink`, `sc1_cook.ink`,
`sc1_doctor.ink`, each compiled to `.json` beside it.

### 11.0 Rules for every story

- Fixture B's hub convention: `start` says its line once and diverts to `hub.topics`; the re-entry line lives in
  knot `hub`; every exit is a reply line carrying `#exit_conversation` that then diverts to `hub.topics` (never a
  bare `-> END`; dialoguelint `blank-reentry`, `exit-no-reply`).
- Person lines carry the speaker prefix (`Mrs Ashdown:`, `Ada Pellow:`, `Rufus Thorne:`, `Mira Kestrel:`,
  `Dr Lark:`); a stage action is a `Narrator:` line. Phone lines (Dace) carry **no** self-prefix
  (`phone-self-prefix`). At most 24 words a line. UK English, plain words.
- A granted line is followed by at least one more line before the hub, so a topic gate that reads the granted
  fact sees it (README_ink "Deduction Tags": the tag does not wait for the server).
- **The `~` rule for in-chat gates.** A `#set_global` tag lands only after the next choice list is built
  (README_ink_best_practices.md "Texts that carry progress"). So wherever a story sets a global that a gate **in
  the same conversation** reads, it writes both the tag and the ink assignment on the same beat:
  `~ <global> = true` then the line with `#set_global:<global>:true`. This applies to `sc1_ashdown_thanked`,
  `sc1_dace_briefed` and `sc1_inspector_here` below.
- **Key and code lines carry their own condition** (plan §0.3, SR2-12): the line that hands over the desk key or
  says the study code sits inside a multi-line block `{ <global>: ... }`, so DL8's free-lines walk does not
  count it as given freely. Never an inline `{x: text}` with a tag inside it.
- Every global a story reads is a `VAR` in that story with the scenario default.
- No `#verdict`, `#verdict_close`, `#deduction_favour` or `#ending_check` anywhere: the only close route is the
  final call on the case file (`when: "final"`).
- Truth only (SO-S12, DL31): a `#grant_fact` line is true whatever the speaker's motive; no suspect grants a
  clue; no suspect's word clears them.

### 11.1 `sc1_housekeeper` (Mrs Ashdown, witness)

`EXTERNAL se_influence(delta, reason)` with the fallback function (`~ return 0`). VARs:
`sc1_housekeeper_influence` 0, `sc1_housekeeper_questions` 0, `sc1_housekeeper_wary` false,
`sc1_housekeeper_reported` false, `sc1_housekeeper_kind_given` false, `sc1_ashdown_thanked` false,
`se_intel_sc1_niece_at_nine`, `se_intel_sc1_cook_door`, `se_intel_sc1_niece_gain` (false).

| Knot | Purpose | Grants and tags | Gate |
|---|---|---|---|
| `start` | Composed, shaken greeting; she has been keeping the guests in the dining room | none | entry, plays once |
| `hub` | Re-entry line; a cooler variant when `sc1_housekeeper_wary` | none | — |
| `hub.topics` | The choices, in this order: "Who was upstairs before nine?" → `ask_upstairs`; "Who has the study code?" → `ask_code`; "Who stands to gain?" → `ask_gain`; the kind word → `kind_word`; "Leave it there." → `leave` | none | each clue topic `+ {not se_intel_<its fact>}`; kind word `+ {not sc1_housekeeper_kind_given}`; leave ungated. **No other condition on these choices** (DL8 counts her grants as opening facts only when they are gated on their own `se_intel_`, her questions, wary or influence: `deduction.rb` `npc_grant_open?`) |
| `ask_upstairs` | Wary check first (→ `wary`). Grant: she saw Ada Pellow on the stairs to the study corridor just before nine. Then one neutral, non-granting line each for the other three: Mr Thorne was at the sideboard when the soup was cleared, before that; Cook took a coffee tray out the back; Dr Lark went out for air, she did not see where. She also heard someone else on the landing after Miss Pellow but did not see who | `#grant_fact:sc1_niece_at_nine` on the seeing line | → `charge` |
| `ask_code` | Wary check first. Grant: Cook has a code, for deliveries. Neutral line each for the others (Mr Thorne came up from London on Friday; Miss Pellow arrived on Tuesday; Dr Lark comes only when sent for). Pointer: the full list is on the keypad's panel inside the study | `#grant_fact:sc1_cook_door` | → `charge` |
| `ask_gain` | Wary check first. Grant: she witnessed the will; the house goes to Miss Pellow. Neutral: she knows nothing of Sir Aubrey's business papers (Thorne); he spoke well of Cook and the doctor. Hook: she keeps the library desk key and does not hand it to just anyone | `#grant_fact:sc1_niece_gain` | → `charge` |
| `wary` | `Narrator:` line (she has gone stiff), then her refusal words. Identical every time; grants nothing; costs nothing | none | reached from the three topics |
| `charge` | Fixture B's `charge` exactly: `~ temp was_wary = sc1_housekeeper_wary`, `~ sc1_housekeeper_questions += 1`, `{ sc1_housekeeper_questions > 1: ~ se_influence(-15, "pressed") }`, then the tell only when wary was crossed on this beat: `Narrator:` "Mrs Ashdown straightens a napkin that was already straight." | none | → `hub.topics` |
| `kind_word` | Choice text: thanking her for keeping the house going all night. `~ sc1_housekeeper_kind_given = true`, `~ se_influence(15, "kind_word")`, `~ sc1_ashdown_thanked = true`; a reply line tagged `#set_global:sc1_ashdown_thanked:true`; then the block `{ sc1_ashdown_thanked: … }` holding her line that hands over the library desk key (for the will) with `#give_item:key`; then one more line | `#set_global:sc1_ashdown_thanked:true`, `#give_item:key` | once (`not sc1_housekeeper_kind_given`) |
| `leave` | A short reply | `#exit_conversation` | → `hub.topics` |

Numbers (DL6's model, `deduction.rb` `dl6_budget`): the first clue question is free and each later one costs 15,
so three answers run 0, −15, −30 and she turns wary only after the third answer; all three grants land in any
order. With the kind word first: +15, 15, 0, −15. Never reaches `refuses` or `reports` in normal play.
Tone: brisk, loyal, formal titles for everyone ("Miss Pellow", "Mr Thorne", "Cook", "Dr Lark"); never offers an
opinion on who did it; P-c: each clue topic names all four guests once.

### 11.2 The four guests (`sc1_niece`, `sc1_partner`, `sc1_cook`, `sc1_doctor`)

Identical shape (P-a, P-b). No `EXTERNAL`, no VARs, no tags except `#exit_conversation`, no grants.

| Knot | Purpose | Gate |
|---|---|---|
| `start` | The **warm line**: a greeting in their own voice, then → `hub.topics` | entry, once |
| `hub` | Re-entry line | — |
| `hub.topics` | Exactly three choices, the same words for all four: "Where were you at nine?" → `ask_nine`; their own warm topic → `ask_own`; "Leave it there." → `leave` | none |
| `ask_nine` | The **guarded line** (below), then one more line → `hub.topics` | none |
| `ask_own` | The warm topic: Pellow, her uncle's garden and the camera he gave her; Thorne, the firm's first office above a chip shop with Aubrey; Kestrel, the fish course and the port sauce Sir Aubrey insisted on; Lark, Sir Aubrey as a terrible patient | none |
| `leave` | Short reply, `#exit_conversation` | → `hub.topics` |

Guarded-line shapes (P-g; each says nothing a clue could confirm or deny, and none hints at a plan):
- Pellow: a question thrown back at the player (she went upstairs for her camera; "is that a crime now?").
- Thorne: a vague place, then a short rule about himself ("about the house; I don't keep a stopwatch on myself").
- Kestrel: a joke about cooks being everywhere at once.
- Lark: a vague place, then a short rule about doctors (the **same construction as Thorne's**: the shared shape
  P-g asks for between a clear guest and the guilty one).

### 11.3 `sc1_inspector` (Inspector Dace, phone handler)

VARs: `sc1_dace_briefed`, `sc1_inspector_here`, `sc1_study_seen`, `deduction_closed` (false), and
`deduction_decidable_sc1_niece`, `_sc1_partner`, `_sc1_cook`, `_sc1_doctor` (false).

| Knot | Purpose | Grants and tags | Gate |
|---|---|---|---|
| `start` | Router: `{deduction_closed: -> after_close}`, then `{sc1_dace_briefed: -> hub}`, else → `first_call` | none | entry (the player phoning first) |
| `first_call` | The timed call's target (60 s) and the first-phone route. First beat: `~ sc1_dace_briefed = true` and the line tagged `#set_global:sc1_dace_briefed:true`. Content: a tree is down on the road, she is a few minutes out; she needs one name; the board holds the profile; **the warning (P-l)**: name the wrong guest and the poisoner walks out with the storm, and she acts on every name. Then the block `{ sc1_dace_briefed: … }` with the study code **1847** (Sir Aubrey gave it to the station after a break-in) → `hub.topics` | `#set_global:sc1_dace_briefed:true` | — |
| `hub` | Re-entry line (she picks up on the second ring) | none | — |
| `hub.topics` | In this order: "What's the study code again?" → `code`; "[Let me read you my board.]" → `board`; "[Who can I settle yet?]" → `nudge`; "I've been in the study." → `study`; "[I'm ready for you. Come now.]" → `come_now`; "[Talk later.]" → `bye` | none | `code`, `board`, `nudge`: `{not deduction_closed}`; `study`: `{sc1_study_seen and not deduction_closed}`; `come_now`: `{not sc1_inspector_here and not deduction_closed}`; `bye` ungated |
| `code` | The study code again, inside `{ sc1_dace_briefed: … }`; re-askable for good (README lesson: a code in a once-only line strands the player) | none | → `hub.topics` |
| `board` | "Go on, open it, I'm listening" on a line tagged `#trigger_minigame:case-file|mode=deduction`; after it a resume line ("Right. Keep going.") | `#trigger_minigame:case-file|mode=deduction` | → `hub.topics` |
| `nudge` | BF-SC1: one short line per guest in suspect order, `{deduction_decidable_<s>: <surname>: settled. - else: <surname>: not yet.}`, then the count line in two ink lines (word cap), said in every state and naming no guest, room or time: "One more thing. You won't find every clue in this house written down." / "Where the profile says how many did something and you've placed the rest, whoever's left is your answer. Count it." No `countOnly`, no board marker: the player counts. (Thorne's `in_corridor` has an npc route only, so it is settled by count; the debrief names that with `pigeonholeNoRecord`.) | none | → `hub.topics` |
| `study` | Neutral reply to the study visit: Sir Aubrey wrote his letters there; if there is a last one, read it, families ask. Points at the optional task; grants nothing | none | → `hub.topics` |
| `come_now` | `~ sc1_inspector_here = true`, then her line tagged `#set_global:sc1_inspector_here:true` (she'll put her foot down; headlights soon). The car hint comes from `t_sc1_car` | `#set_global:sc1_inspector_here:true` | → `hub.topics` |
| `bye` | Short reply | `#exit_conversation` | → `hub.topics` |
| `after_close` | One line: the case is with her now; get some sleep. One choice "Goodnight, Inspector." with `#exit_conversation`, diverting back to `after_close` | `#exit_conversation` | reached only after the close |

Tone: dry, tired, decent; a working detective on a bad road. She never guesses at a name and never says how many
are guilty beyond the brief's "one of the four". P-j: every choice that could act is behind `not
deduction_closed`.

## 12. DL8 and DL6 expectations

**Opening rooms**: `sc1_dining`, `sc1_kitchen`, `sc1_library` (no locks). `sc1_study` is closed: its code is said
only inside `{ sc1_dace_briefed: … }` blocks (§11.3). **Closed places**: the study (keypad log, sticky note,
letter); the library desk, briefcase and vanity case (key locks: Ashdown's key is behind
`{ sc1_ashdown_thanked: … }`, and a lockpick never counts); the photo tablet (X11: a PIN-locked `tablet` whose
PIN is only in the closed study).

**Opening facts**: Ashdown's three (`sc1_niece_at_nine`, `sc1_cook_door`, `sc1_niece_gain`) and the slip
(`sc1_doctor_at_nine`).

| Held at the opening | Result |
|---|---|
| `in_corridor` Pellow, `had_code` Kestrel, `inherits` Pellow, `seen_elsewhere` Lark | Lark **clear** (the pass slot: "seen elsewhere" breaks the first clause). Pellow open (her code unknown: one `had_code` and two `no_code` left). Kestrel open (one `in_corridor` and one `seen_elsewhere` left between her and Thorne: no pigeonhole). Thorne open. `guiltyCount` 1: 0 guilty, 3 open, no flip. **1 decided, 3 open, 0 guilty: pass** (`maxGuilty` 0, `minOpen` 0.5) |

**One-place check** (no single closed place, with the opening facts, decides everyone; no warning):

| Opening + | Decided | Still open |
|---|---|---|
| study (keypad log) | Lark; Pellow (no code) | Kestrel, Thorne (at nine) |
| desk (will) | Lark; Kestrel (gains nothing) | Pellow, Thorne (codes; Thorne's gain is forced but his code is not) |
| briefcase | Lark | Pellow, Kestrel, Thorne |
| vanity case (landing print: Pellow and a blurred figure) | Lark | Pellow (code), Kestrel, Thorne |
| tablet (garden photo) | Lark; Kestrel | Pellow, Thorne (codes) |

**DL6**: with every route, all four are decided as the solution (Thorne guilty, three clear); the witness has 3
charged clue topics and answers 3 before wary (quiet); no progress topic, tamper, KO or wrong-call list. **Expected:
no DL finding of any kind.** The data agent runs
`RBENV_VERSION=2.7.8 ruby scripts/validate_scenario.rb scenarios/showcase_deduction_board/scenario.json.erb --strict-social --no-graph`
on the data with stub ink (every knot and tag of §11 present) **before** the ink agent starts, pastes the DL8
opening-room list and the full finding list into its handover, and stops if any DL finding appears. Expected
non-DL notes: the generic suggestions (VM, music, hostiles, patrols); possibly a `timedConversation` delay note
(the 60 s delay is deliberate: the storm clock).

## 13. Bridge-script outline

### 13.0 Critical path (18 interactions, §0.5; BF-SC1)

1–3 Ashdown's three topics; 4 the kind word (desk key); 5 kitchen: pick up the slip; 6 Dace's call (or phone
her) for the code; 7 the study keypad; 8 the keypad log; 9 the sticky note; 10 the tablet PIN; 11 the garden
photo; 12 the briefcase; 13 the agreement; 14 phone Dace "I'm ready" (or wait for the car); 15 open the case file
and mark four guests; 16 make the call; 17 confirm it; 18 Finish. (The lockpick is gone: the desk key from the kind word, step 4, is the only way into the desk and both cases, so steps 4 and 12 are now required together.) Optional: the will, the vanity case, the guests'
talk, the letter, the board from Dace's ink.

### 13.1 Jobs

Files: `tools/playtest/se/bridge-showcase-board.jsonl` (job 1), `bridge-showcase-board-retry.jsonl` (job 2, with
its decline variant), `bridge-showcase-board-reload.jsonl` (job 3), each wired in `tools/playtest/se/run-suite.sh`
on port 3043.

**Job 1 `showcase-board` (the count route, the win).**
1. New game. Assert T10 bootstrap: the client case has no `solution`, no unearned cell, the skeleton exact (4
   suspects, 3 slots, 7 clues).
2. Parity probe (P-a to P-d, mechanical): each guest story's `hub.topics` offers exactly the same three choice
   texts; `social.characters` holds only `sc1_housekeeper`; the briefcase and vanity case have identical lock
   fields.
3. Ashdown: the three topics, then the kind word. Assert the three grants, influence 0 → −15 → −30 → −15, the
   tell once, the desk key in inventory.
4. Kitchen: pick up the slip. Assert the board: Lark **clear**, the other three open (the DL8 table live), 0
   guilty.
5. Phone Dace (or wait 60 s). Assert `sc1_dace_briefed` true and the code line shown.
6. Study: keypad 1847; assert `sc1_study_seen`. Read the keypad log. Assert 3 new clues (Ashdown already gave Kestrel's), one "Noted" toast each, with their place;
   Pellow clear with the **card** how-line; `deduction_decidable_sc1_partner` false.
7. Phone Dace → "Let me read you my board." Assert the board opens in deduction mode without the final-call
   button, closes, and the chat resumes at Dace's resume line (S24). Ask "Who can I settle yet": assert the Pellow and
   Lark lines read "settled", Thorne and Kestrel "not yet", then the count line, with no mention of the corridor or nine o'clock.
8. Sticky note, tablet 0614, pick up the garden photo. Assert **1** new clue (Kestrel's; the slip already granted Lark), one "Noted" toast with its place; Kestrel clear; Thorne `decidedBy: "count"` with his `at_nine` and `gain` cells **blank** (the
   aha moment); `deduction_decidable_sc1_partner` true; the nudge how-line for Thorne is the **count** line.
9. Briefcase with the desk key; pick up the agreement; assert `sc1_partner_gain` held.
10. Before the car: open the case file; assert the final call is unavailable (`requireGlobal`). Phone Dace "I'm
    ready"; assert `sc1_inspector_here` true and the `t_sc1_car` hint once.
11. Case file: mark Thorne Poisoner (with one profile there is no profile picker: the mark sets Poisoner), the three Cleared with a reason each; make the
    call; assert the confirm shows the `finalConfirm` override; confirm.
12. Debrief: assert the rows (Thorne "Right call", three "Rightly cleared"), a settling
    clue with its place (no "already held" line on this route), the `closingLine`, no `notes` line, the `stakesStrict` override in the stakes line.
13. Finish: assert the engine's ending warning names the optional letter task; choose to end now. Assert the
    neutral `CASE CLOSED` header, the win music entry (`playlist "victory"`), credits with `headerText`, and the
    "The inspector has her poisoner." line.

**Job 2 `showcase-board-retry`.** Steps 1–10 of job 1 (shortcut allowed: pick everything up, then phone "I'm
ready"). Mark Pellow Poisoner, Thorne Cleared; make the call. Assert the retry panel with the `retryBody`
override; "Try again"; assert marks are editable and Pellow's and Thorne's verdicts cleared; mark Thorne Poisoner
and Pellow Cleared; call; assert the debrief shows the right result (no "wrong attempt" count on this route); Finish → win, and after a right retry the credits show only the success line.
**Variant (decline):** the same wrong call; choose "See the debrief"; assert the debrief's Pellow note and the
"Missed" row for Thorne; Finish → `mission_failed` true, the loss music entry (`playlist "end"`, header "THE
STORM TOOK THE POISONER"), both conditional credit lines.

**Job 3 `showcase-board-reload`.** Mid-game, with marks and reasons set: reload; assert marks and reasons persist
and no `deduction_outcome_*` is written (T10 under `reveal: "end"`). After the call and before Finish: reload;
assert the debrief reopens, the outcomes are still unwritten until disclosure, and Finish completes as in job 1.

**Engine behaviour, as recorded by the bridges (`tools/playtest/showcase/bridge-sc1-*.jsonl`):**
- Reveal `"end"` discloses at the call, and the `deduction_outcome_*` globals are written when the debrief opens (engine question, pending P10-R2 R2; it may change). Read the T10 and reload lines above with that in mind.
- The 60 s Dace call and the 240 s car timer can fire early on a slow run; a script must not assume they are still pending.

## 14. Parity table (P-a to P-l)

| # | Rule | SC1 | Where |
|---|---|---|---|
| P-a | Same NPC mechanics | Holds: no guest has an influence block; each has 2 topics (1 guarded, 1 warm) plus "Leave it there."; no refusal words (no block); no kind word | §3, §11.2 |
| P-b | Own topics grant evenly | Holds: no guest topic grants | §11.2 |
| P-c | Witnesses cover every suspect equally | Holds: each of Ashdown's three topics names all four guests once (one granting line, three neutral) | §11.1 |
| P-d | Locks are not tells | Holds: Thorne's briefcase and Pellow's vanity case, one key path (the lockpick was removed in BF-SC1), identical lock fields | §2.1 |
| P-e | Help and favours do not track guilt | N/A: no favours or volunteers | — |
| P-f | Records verify both ways | Holds: the slip and the photo place two clear guests; the landing print places Pellow and a blurred second figure (Thorne's place at nine is only ever known by pigeonhole); the will clears two and the agreement marks Thorne | §5 |
| P-g | Voice | Holds by spec: one warm and one guarded line each; four guarded shapes, Lark's shares Thorne's construction; blind-read target: no split between Thorne and the three | §11.2 |
| P-h | Tamper lists mix | N/A: no tamper | — |
| P-i | Hidden foes by role; ids by suspect and slot | Holds: no foes; cell ids `sc1_<role>_<slot>`; no shipped one-suspect condition (debrief notes read outcomes, as fixture B's do) | §5 |
| P-j | After the close | Holds: the final call is server-refused after the close; every acting Dace choice is behind `not deduction_closed`; `t_sc1_car` reads `!deduction_closed` | §6, §11.3 |
| P-k | Faded objects look faded | N/A: no tamper, no `closedBy` | — |
| P-l | Warn every call | Holds: the brief's `briefText`, Dace's first call, the `stakesStrict` and `finalConfirm` overrides | §4, §10.1, §11.3 |

## 15. Settled here (differences from the plan, and choices the plan left open)

1. Room types: kitchen `room_lw_kitchen`, dining `room_meeting`, library `room_hq_director` (10x10; the 10x6
   `room_library_1x2gu` is too shallow for four objects and an NPC), study `room_ceo`; one north-south chain.
2. Dace's first call is her `timedConversation` (60 s, `skipIfGlobal`/`setGlobalOnStart` `sc1_dace_briefed`),
   not a `timers[]` entry: a timer cannot open a call. Same behaviour as the plan's "timer with cancelOnGlobal".
   The car stays a timer (`sc1_car_timer`); its hint moved to the trigger `t_sc1_car` so both routes show it.
3. The plan's final-call button text "Name the poisoner" is dropped: `makeCall` is not overridable. The country-
   house voice comes from `finalConfirm`, `stakesStrict`, `retryBody` and `noBlameAllRight`.
4. Win music uses `playlist "victory"` (no house-theme playlist is confirmed); the loss uses `"end"` with its own
   header (DL9(e)).
5. Ashdown's thresholds: `wary` −30 (plan), plus `refuses` −45 and `reports` −60 (DL12 asks for `reports`). The
   plan's "−15 per clue topic" is fixture B's charge: the first question is free.
6. `onMissedGuilty` also holds `fail_mission` (strict: "one wrong or missed call"; fixture D does the same).
7. (Superseded by BF-SC1: the lockpick is removed.) The start inventory had the lockpick the plan named as the second way into the desk and cases. R1/m5: it carries `puzzle_graph_unlocks` for the three key locks and says picking takes a while; the kind word's key is the quick way, and Ashdown adds a pointer to the optional letter.
11. R1 changes: the print shows a blurred figure; `sc1_partner_at_nine` is earned only from Dace's `after_close` (global `se_intel_sc1_partner_at_nine` added); the log lists the police emergency code; the start phone carries `puzzle_graph_unlocks: [sc1_study]`; credits add the retry line.
8. The keypad log is a `notes`-type panel with a `triggerOnInteract` hint and grant (fixture D's ticket shape),
   so its route is `via: "object"`.
9. Single-fact clue triggers use `grant_facts` (with `place`), not `grant_fact`.
10. No guest name appears in any shipped string the DL32 tie check reads (§5).

12. R2 changes: Ashdown's opening names where each guest is; each guest's second "Where at nine?" line points at a different record (print, keypad log, slip, tablet) and grants nothing; Dace's stakes lines trimmed; `stakesStrict` is kept but the board shows the engine default while `retry: 1`; the retry credit is deleted (a retry clears the first verdicts, so it could never show); DL12 on Dace is accepted.
