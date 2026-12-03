# SC6 "Referral": case sheet

Status: **ready for the data and ink agents** (2026-12-02). Source: `../SHOWCASE_PLAN.md` rev 5, §0 (rules, parity
checklist, §0.6 wiring) and §7 (SC6); `../reviews/SHOWCASE_R1.md` (SR2-1, SR2-2, SR2-8, SR2-10, SR2-11, SR2-12,
SR3-1, SR3-2, SR3-7, SR3-8, SR3-9, SR4-5, SR4-10, SR5-4); fixtures C (HaX, trigger route with a declared `room`,
`confirm_action`) and D (`commandBoard.statusRows`, NPC `eventMappings` barks, `timers[]` with `startOnGlobal`);
the SE mail data of `scenarios/test_social_slice/` (mail config, data-only target). This sheet is the build
contract: where it and the plan differ, this sheet wins, and §15 lists every difference.

Lesson in one line (the debrief's closing line says it): *a sanctioned phishing test runs on signed rules and
proves only what it measured; report the facts, refer the person, and record the clears.*

## 1. Identity and scope

| Item | Value |
|---|---|
| Scenario id and folder | `showcase_deduction_channels` → `scenarios/showcase_deduction_channels/` (plan §1) |
| Files | `scenario.json.erb`, `mission.json`, `ink/sc6_*.ink` + compiled `ink/sc6_*.json` |
| Player-facing title | "Referral" (`social.deduction.title`) |
| Framing | SAFETYNET (ENTROPY), next-step nouns; `verdictNoun` "Refer for interview" / "No further action"; no `guiltyCount` (plan §8: "—") |
| Features (plan §7) | E3 concern form (picked globals); S21 multiple names in one report (HaX's referral list, `#verdict:report:<s>`); E11 coverage form as the clear channel (`submittedVar`, `headerOrg`, four `trust` verdicts from triggers); `confirm_action` from a trigger and from an object, each with `verdict_close`; the outbox status screen (`command_board`); an authorised phishing-awareness simulation (data-only target, `revealedBy` scope gate, no link, `outcome.setGlobal`, one `grant_facts` batch); a live console from four `startOnGlobal` timers; a `revealOnGlobal` noticeboard and four NPC barks; nudge on; `closeHint` and `closeRoute`; `reveal: "end"`; light stakes disclosed in the brief; debrief notes; success-screen ending |
| Cast | 4 suspects, 1 helper NPC (Dr Hale-Okoro, signs the RoE), 1 phone handler (HaX) |
| Rooms | 4 |
| Critical path | 25 interactions (§13.0, R1 F4); 24 when the composer auto-selects the only contact; target play time 9 min |
| Combat | none: `"disableAttacks": true` |
| Prefixes | every id, global, task and trigger in this case starts `sc6_` or `t_sc6_` |

## 2. Rooms, doors and placements

All positions are tiles relative to the room, inside the walls (10x10: floor x 1 to 8, y 2 to 8). The rooms form
one north-south chain, so every side has a single door and the engine places it. The order puts each room's door on
a side its template keeps clear (read from the room JSONs' `tables` and `items` layers,
`public/break_escape/assets/rooms/<type>.json`): the reception desk sits against the lobby's north wall, so the
lobby is the **south** end; the server racks fill the IT room's north half (rows 1 to 2 and 5 to 6), so the IT
room is the **north** end with its door on its south wall (row 8 x 3 to 5 is clear).

| Room id | `type` | Size | `door_sign` | Lock | `connections` |
|---|---|---|---|---|---|
| `sc6_lobby` (start) | `room_reception` | 10x10 | "Reception" | none | `north: sc6_design_office` |
| `sc6_design_office` | `room_lw_office` | 10x10 | "Design office" | none | `south: sc6_lobby`, `north: sc6_hr_office` |
| `sc6_hr_office` | `room_office` | 10x10 | "HR: insider risk" | `"locked": true, "lockType": "key", "requires": "sc6_office_lock", "keyPins": [40, 55, 30, 50], "difficulty": "easy"` | `south: sc6_design_office`, `north: sc6_it_room` |
| `sc6_it_room` | `room_hq_servers` | 10x10 | "IT room" | the same four lock fields as the HR office | `south: sc6_hr_office` |

`startRoom: "sc6_lobby"`, `startPosition: { "x": 4, "y": 7 }`.

Walking route the placements keep clear: in the design office the centre (x 4 to 5) has desks at rows 4 and 6, so
the way through runs from the south door up the left side to the HR door (the doors are on the left, x 48 px, tile 1),
and nothing is placed on the left column. Joss stands at 6, 3, clear of it. In the
HR office the centre aisle x 4 to 5 stays clear from row 2 to row 8.

| Room | Thing (id) | Position |
|---|---|---|
| lobby | Dr Priya Hale-Okoro `sc6_hr` | 6, 3 |
| lobby | case file `sc6_case_file` | 2, 3 |
| design office | Joss Amari `sc6_intern` | 6, 3 |
| design office | Ollie Baird `sc6_admin` | 3, 5 |
| design office | Fern Whitlock `sc6_lead` | 2, 7 |
| design office | Callum Reyes `sc6_designer` | 8, 5 |
| design office | team noticeboard screen `sc6_noticeboard` | 8, 3 |
| HR office | mail-simulation PC `sc6_mail_pc` | 1, 7 |
| HR office | simulation console `sc6_sim_console` | 2, 7 |
| HR office | concern-form terminal `sc6_concern_terminal` | 7, 7 |
| HR office | access review form PC `sc6_review_pc` | 8, 7 |
| HR office | contract pinboard `sc6_contract_board` | 1, 3 |
| HR office | outbox status screen `sc6_status_screen` | 7, 3 |
| HR office | HR outbox `sc6_outbox` | 8, 3 |
| IT room | mail gateway console `sc6_gateway` | 2, 7 |

### 2.1 Objects in full

Exact field values. `takeable` is `false` on every object. No object has `contents`, so no clue sits behind a lock
and no pickup trigger exists (§0.6 first rule: nothing to wire; SR5-2: no clue note in `contents`).

- **`sc6_case_file`**: `"type": "case-file"`, `"name": "Case file"`, `"observations": "The inquiry's case board: the four design-team members, and what the records say about each."`, `"minigameData": { "mode": "deduction", "allowSubmit": false }`. No top-level `mode` (DL20b, `scripts/validate_social/deduction.rb:332-346`). `allowSubmit` is `false` on purpose: the board's submit exists only for `when: "final"` (`minigames/intel-board/deduction-model.js:243`), and this case's calls go through its three channels.
- **`sc6_noticeboard`**: `"type": "notes"`, `"sprite": "m10_wall_screen1"`, `"name": "Team noticeboard screen"`, `"readable": false`, `"revealOnGlobal": "sc6_pack_visited"` (hidden and not interactable until then, `core/rooms.js:3087-3097`), `"observations": "The design team's noticeboard screen. Anything posted here goes to the whole team list."`, `"triggerOnInteract"`: `[ { "type": "set_global", "key": "sc6_test_note_sent", "value": true }, { "type": "hint", "display": "panel", "title": "Posted to design-team", "message": "This week's brand-pack email was our quarterly phishing-awareness test. Nobody is in trouble, and nothing was collected but device and enrolment. The pack is real and stays on the intranet; the email just came from the test sender." } ]`. No grant, no `contents`, no minigame: DL25 and DL26 quiet (`triggers.rb:268-309`).
- **`sc6_mail_pc`**: `"type": "mail_terminal"`, `"name": "Simulation mail PC"`, `"observations": "HR's simulation PC. It sends as the awareness-test sender, to the addresses the rules of engagement allow."`, `"minigameData": { "accountIds": ["sc6_sim_sender"] }`. Not locked (the room door is the lock; the contact list is the scope gate, §4.1).
- **`sc6_sim_console`**: `"type": "command_board"`, `"sprite": "info_screen1"`, `"name": "Simulation console"`, `"observations": "The awareness simulation's results console. It shows device and enrolment per visit, and nothing else."`, `"commandBoard"`: `{ "statusOnly": true, "title": "Awareness simulation: design team, quarter 4", "subtitle": "Device and enrolment per visit to the brand-pack page", "preseed": [], "statusRows": [ ROW("Joss Amari", 1, "DEGRADED", "Personal phone, not enrolled"), ROW("Ollie Baird", 2, "CLEAN", "Managed desktop, enrolled"), ROW("Callum Reyes", 3, "DEGRADED", "Personal phone, not enrolled"), ROW("Fern Whitlock", 4, "CLEAN", "Managed laptop, enrolled"), { "label": "Result", "states": [ { "condition": "globalVars.sc6_console_row_4", "state": "CONNECTED", "label": "4 of 4 opened the pack on the intranet, and that is never a finding. Device and enrolment per visit only: no visit times kept, no passwords asked for or stored." } ], "default": { "state": "UNKNOWN", "label": "Waiting for results" } } ] }`, where `ROW(label, n, state, text)` is `{ "label": "<label>", "states": [ { "condition": "globalVars.sc6_console_row_<n>", "state": "<state>", "label": "<text>" } ], "default": { "state": "UNKNOWN", "label": "No visit yet" } }` (fixture D's shape, `test_social_deduction_d/scenario.json.erb:1197-1225`). Rows in surname order (Amari, Baird, Reyes, Whitlock), so the order says nothing (P-i). The state keys only colour the badge (`command-board-minigame.js:391`; amber `DEGRADED`, green `CLEAN`/`CONNECTED`, grey `UNKNOWN`, `css/command-board-minigame.css:278-330`); the badge shows the `label`. The board re-renders on every global change (`command-board-minigame.js:159-161`), so the rows arrive live.
- **`sc6_concern_terminal`**: `"type": "exercise-station"`, `"sprite": "pc10"`, `"name": "Raise a concern (HR)"`, `"observations": "HR's concern form. Reports go to the insider-risk lead."`, `"minigameData"`: `{ "scene": "concern-form", "setGlobalPrefix": "sc6_concern_", "config": { "kinds": ["what"], "factChips": [ { "id": "designer_sent", "label": "Callum's account sent design files to an outside address", "kind": "what" }, { "id": "lead_client", "label": "Fern's files went to the client under contract", "kind": "what" }, { "id": "phones_unenrolled", "label": "Callum's and Joss's phones are not enrolled", "kind": "what" }, { "id": "admin_nothing", "label": "Ollie's account sent nothing outside", "kind": "what" } ], "conclusionChips": [], "minFacts": 2, "guidance": "Tell HR what the records show. The referral is theirs to make, with you.", "strings": { "title": "Raise a concern with HR", "heading": "Raise a concern with HR" } } }` (`systems/exercise-station-starter.js:1-30`; a finished run writes `sc6_concern_picked_<chipId>` for each picked chip, then `sc6_concern_done`, `:112-126`; E3). Four true facts, no conclusion chip (SR1-9, SR2-11).
- **`sc6_review_pc`**: `"type": "coverage_decision_form"`, `"sprite": "pc12"`, `"name": "Access review form"`, `"observations": "HR's access review for the design team: one call per member."`, `"minigameData"`: `{ "formTitle": "Design team: access review", "headerRef": "HR-IR-Q4-07", "claimsManager": "Dr Priya Hale-Okoro, insider-risk lead", "headerOrg": "Brightwater Optics", "openVar": "sc6_review_opened", "submittedVar": "sc6_review_form", "sections": [ SEC("sc6_intern", "Joss Amari, design intern", "Joss"), SEC("sc6_admin", "Ollie Baird, office administrator", "Ollie"), SEC("sc6_designer", "Callum Reyes, senior designer", "Callum"), SEC("sc6_lead", "Fern Whitlock, design lead", "Fern") ], "completionActions": [ { "setVariable": "sc6_nfa_sc6_intern", "fromSection": "sc6_intern", "equalsValue": "nfa" }, { "setVariable": "sc6_nfa_sc6_admin", "fromSection": "sc6_admin", "equalsValue": "nfa" }, { "setVariable": "sc6_nfa_sc6_designer", "fromSection": "sc6_designer", "equalsValue": "nfa" }, { "setVariable": "sc6_nfa_sc6_lead", "fromSection": "sc6_lead", "equalsValue": "nfa" }, { "setVariable": "sc6_review_done", "value": true } ] }`, where `SEC(id, title, first)` is `{ "id": "<id>", "title": "<title>", "description": "Your call on <first> for HR's review.", "options": [ { "value": "nfa", "label": "No further action", "sublabel": "Recorded when you submit. It cannot be changed." }, { "value": "referred", "label": "Referred (keep the referral)", "sublabel": "For anyone you referred to HR, or are not sure about yet." } ] }` (SR3-7). Sections in surname order. The form writes `submittedVar` first, then each action in order (`coverage-decision-form-minigame.js:212-229`), so `sc6_review_done` lands after the four `sc6_nfa_*` writes; submit stays disabled until all four sections are answered (`:199-209`); a reopen with a saved object shows the answers read-only and runs nothing (`:81-92`). No `outcomeQuotes`.
- **`sc6_contract_board`**: `"type": "notes"`, `"sprite": "notice_board1"`, `"name": "Contract pinboard"`, `"readable": false`, `"observations": "HR's pinboard of signed client contracts. One for the Lumen launch is at the top."`, `"triggerOnInteract"`: `[ { "type": "hint", "display": "panel", "title": "Client contract, Lumen launch", "message": "Brightwater Optics and Lumen Retail: design services. Working files go to the client's review address each Friday. Signed for Brightwater: Fern Whitlock, design lead." }, { "type": "grant_facts", "facts": ["sc6_lead_sent"], "place": "the client contract on the HR pinboard" } ]`. SC1's keypad-log shape: DL25 and DL26 quiet.
- **`sc6_status_screen`**: `"type": "command_board"`, `"sprite": "m10_wall_screen1"`, `"name": "Outbox status screen"`, `"revealOnGlobal": "sc6_review_done"`, `"observations": "What the review will send HR, member by member."`, `"commandBoard"`: `{ "statusOnly": true, "title": "Access review: calls so far", "subtitle": "Sent to HR from the outbox", "preseed": [], "statusRows": [ STAT("Joss Amari", "sc6_intern"), STAT("Ollie Baird", "sc6_admin"), STAT("Callum Reyes", "sc6_designer"), STAT("Fern Whitlock", "sc6_lead") ] }`, where `STAT(label, s)` is `{ "label": "<label>", "states": [ { "condition": "globalVars.deduction_verdict_<s> === 'guilty'", "state": "RESTORING", "label": "Referred" }, { "condition": "globalVars.deduction_verdict_<s> === 'clear'", "state": "CLEAN", "label": "No further action" } ], "default": { "state": "DEGRADED", "label": "No call yet" } }` (the server writes `deduction_verdict_<s>` as `guilty` or `clear` at the call, `app/models/break_escape/deduction_case.rb:646`; amber for "No call yet", as the plan asks).
- **`sc6_outbox`**: `"type": "notes"`, `"sprite": "pc11"`, `"name": "HR outbox"`, `"readable": false`, `"revealOnGlobal": "sc6_review_done"`, `"observations": "The outbox for HR's access review."`, `"triggerOnInteract"`: `[ { "type": "confirm_action", "condition": "!globalVars.deduction_closed", "text": "Send the review to HR? Anyone the screen shows as 'No call yet' is recorded as no further action.", "confirmLabel": "Send to HR", "cancelLabel": "Not yet", "onConfirm": [ { "type": "verdict_close" } ] }, { "type": "hint", "condition": "globalVars.deduction_closed", "title": "HR outbox", "message": "The review has gone to HR." } ]` (`systems/apply-actions.js:634-655`; a per-action `condition` as fixture D's `test_social_deduction_d/scenario.json.erb:843-847`). The text differs from the form's confirm (§6), so `gameConfirmOpen(text)` (`apply-actions.js:643`) never treats the two as one dialog (SR5-4).
- **`sc6_gateway`**: `"type": "notes"`, `"sprite": "hq_console1"`, `"name": "Mail gateway console"`, `"readable": false`, `"observations": "The mail gateway's console. Its outbound log lists mail that left for outside addresses this month."`, `"triggerOnInteract"`: `[ { "type": "hint", "display": "panel", "title": "Mail gateway: outbound, design team", "message": "Outside recipients, this month. C. Reyes: three messages with design files, to a personal webmail address. F. Whitlock: four messages with design files, to the client's review address. J. Amari: none. O. Baird: none." }, { "type": "grant_facts", "facts": ["sc6_designer_sent", "sc6_lead_sent", "sc6_intern_sent", "sc6_admin_sent"], "place": "the mail gateway log in the IT room" } ]`.

Check (data agent; a check, not a decision): render each room once and confirm every listed tile and the walking
route above are reachable. If template furniture blocks one, move it to the nearest free floor tile **in the same
room**, off the walking route, and record it in the handover. If the design office's north doorway (left, x 48 px) is
blocked, change that room's type to `room_zds_office` and record it. Run `python3 scripts/check_door_alignment.py`
and `python3 scripts/predict_door_sides.py` on the `.erb`. Confirm the sprites `m10_wall_screen1`, `info_screen1`,
`pc10`, `pc11`, `pc12`, `notice_board1` and `hq_console1` exist in `public/break_escape/assets/objects/` (they did
at this sheet's writing).

## 3. NPC records

Every person NPC: `npcType: "person"`, `spriteSheet`, `spriteTalk: "assets/characters/<sheet>_talk.png"`,
`spriteVisemes: "assets/characters/<sheet>_visemes.png"`, `storyPath:
"scenarios/showcase_deduction_channels/ink/<id>.json"`, `currentKnot: "start"`. Sprites are existing named
characters with both sheets; none is a starter sprite. No `voice` records yet.

| Id | `displayName` | `social.people` role | Room | `spriteSheet` |
|---|---|---|---|---|
| `sc6_designer` | Callum Reyes | Senior designer | design office | `kieran_doyle` |
| `sc6_intern` | Joss Amari | Design intern | design office | `jesse_tran` |
| `sc6_lead` | Fern Whitlock | Design lead | design office | `fiona_hartley` |
| `sc6_admin` | Ollie Baird | Office administrator | design office | `owen_gallagher` |
| `sc6_hr` | Dr Priya Hale-Okoro | Insider-risk lead, HR | lobby | `priya_raghavan` |
| `sc6_handler` | Agent HaX | SAFETYNET handler | (phone) | avatar only |

- **`sc6_hr`** `itemsHeld`: `{ "type": "key", "id": "sc6_office_keys", "name": "HR office keys", "takeable": true, "opens_lock": "sc6_office_lock", "keyPins": [40, 55, 30, 50], "observations": "HR's key ring: the HR office and the IT room." }` and `{ "type": "notes", "id": "sc6_roe_copy", "name": "Rules of engagement (signed)", "takeable": true, "readable": true, "text": <the RoE text of §4.2, verbatim, paragraphs joined with \n\n> }`.
- **The four staff** each have one `eventMappings` entry (fixture D's shape, `test_social_deduction_d/scenario.json.erb:698-720`): `{ "eventPattern": "global_variable_changed:sc6_test_note_sent", "condition": "value === true", "onceOnly": true, "bark": "<line>", "barkDelay": <ms> }`. In surname order: Amari 1500 "Oh thank goodness. I thought I'd broken something."; Baird 3000 "I opened it twice, if that counts."; Reyes 4500 "Got me. Nice-looking pack, though."; Whitlock 6000 "A test? In deadline week? Fine. Fair." No bark grants or sets anything.
- **`sc6_handler`**: `"npcType": "phone"`, `"avatar": "assets/characters/agent_hax_headshot.png"`, `"phoneId": "player_phone"`, `"timedConversation": { "delay": 1500, "targetKnot": "first_call", "waitForEvent": "game_loaded", "skipIfGlobal": "sc6_briefed", "setGlobalOnStart": "sc6_briefed" }`, `"eventMappings"` (fixture A's phone shape, `test_social_deduction_a/scenario.json.erb:353-375`), each with `"onceOnly": true, "conversationMode": "phone-chat"`:
  1. `global_variable_changed:sc6_roe_signed`, condition `value === true && !globalVars.deduction_closed`, `delayMs` 2500, `targetKnot` `roe_signed`;
  2. `global_variable_changed:sc6_pack_visited`, condition `value === true && !globalVars.deduction_closed`, `delayMs` 1500, `targetKnot` `results_in`;
  3. `global_variable_changed:sc6_concern_done`, condition `value === true && !globalVars.deduction_closed`, `delayMs` 800, `targetKnot` `concern_reply`.
  None keys on `deduction_closed` or an outcome (DL12 close calls, `deduction.rb:3115-3126`). No `spriteSheet`.
- No `social.characters` block: no NPC has influence (P-a: none carries the block).

Top level: `"player": { "id": "player", "displayName": "SAFETYNET agent", "spriteSheet": "female_hacker_hood_v2" }`;
`"narrator": { "id": "narrator", "skipTextValidation": true, "voice": { "name": "Algenib", "style": "Calm British office narrator.", "language": "en-GB" } }`;
`"show_scenario_brief": "once"`; `"disableAttacks": true`; `"startItemsInInventory"`: only the phone `{ "type": "phone",
"name": "Your phone", "takeable": true, "phoneId": "player_phone", "npcIds": ["sc6_handler"], "observations": "HaX is
on speed dial." }`. **No lockpick** (the HR office opens only with the keys handed over at the signing).

`social.people`: the six records above, in that order, each `{ "id", "name", "role" }`.

## 4. The `social.deduction` block

```json
"deduction": {
  "title": "Referral",
  "verdictNoun": { "guilty": "Refer for interview", "clear": "No further action" },
  "suspects": ["sc6_designer", "sc6_intern", "sc6_lead", "sc6_admin"],
  "slots": [
    { "id": "device", "label": "Uses a phone outside device management", "perSuspect": "exactlyOne" },
    { "id": "sent", "label": "Sent design files outside", "perSuspect": "exactlyOne" }
  ],
  "clues": {
    "unmanaged": { "slot": "device", "label": "uses a phone outside device management", "count": 2, "clause": "uses a phone outside device management" },
    "managed":   { "slot": "device", "label": "uses managed devices only",   "count": 2 },
    "sent_out":  { "slot": "sent",   "label": "sent design files outside",             "count": 2, "clause": "sent design files outside" },
    "not_sent":  { "slot": "sent",   "label": "sent nothing outside",                  "count": 2 }
  },
  "profiles": [
    {
      "id": "leak",
      "label": "Leak",
      "text": "Uses a phone outside device management, and sent design files outside.",
      "parts": { "join": "all", "items": ["Uses a phone outside device management", "sent design files outside"] },
      "rule": { "all": [ { "has": "unmanaged" }, { "has": "sent_out" } ] }
    }
  ],
  "solution": { "sc6_designer": "leak", "sc6_intern": null, "sc6_lead": null, "sc6_admin": null },
  "brief": { "source": "scenario_brief" },
  "verdicts": { "allowed": ["report", "trust"], "when": "anytime", "reveal": "end" },
  "stakes": {
    "rigidity": "light",
    "disclosure": "brief",
    "briefText": "Anyone you refer will be interviewed. Anyone you don't is cleared.",
    "onRightGuilty": [],
    "onWrongGuilty": [],
    "onMissedGuilty": [],
    "onRightClear": [],
    "onClose": [ { "type": "complete_task", "taskId": "sc6_case_closed" } ]
  },
  "closeHint": "Every member has a call. Send the review to HR from the review form's confirm, or the outbox in the HR office if you said Not yet.",
  "closeRoute": "How this case closes, in order: 1. Send HR the facts on the concern form. 2. Refer names through HaX. 3. The review form for everyone else, then Send to HR.",
  "strings": { "notesHow": "Calls go through HR: facts on the concern form, names through HaX, the rest on the review form." },
  "nudge": true,
  "debrief": {
    "closingLine": "A phishing simulation is the organisation's own test, run by signed rules: work addresses only, nothing collected, everyone told, and a click is never a finding. Everyone opened the pack, and that counted against nobody: the inquiry read only device and enrolment, the one purpose the data protection officer signed for. The gateway log and the contract did the rest: facts to HR first, then a call on everyone.",
    "notes": [
      { "suspect": "sc6_designer", "condition": "globalVars.sc6_concern_picked_designer_sent && globalVars.sc6_concern_picked_phones_unenrolled", "text": "Your concern gave HR both facts behind this referral: files sent to an outside address, and a phone outside device management." },
      { "suspect": "sc6_designer", "condition": "!globalVars.sc6_concern_done", "text": "You never sent HR the facts, so there was nothing to refer him on." },
      { "suspect": "sc6_designer", "condition": "globalVars.deduction_outcome_sc6_designer === 'missed_guilty'", "text": "Callum Reyes uses a phone outside device management, and his account sent design files to personal webmail: both parts of the profile." },
      { "suspect": "sc6_intern", "condition": "globalVars.sc6_test_note_sent", "text": "The whole team was told the same day that the brand-pack email was a test, as the rules of engagement promised." },
      { "suspect": "sc6_intern", "condition": "!globalVars.sc6_test_note_sent", "text": "The rules of engagement promised the team would be told the same day. Nobody posted the note." },
      { "suspect": "sc6_intern", "condition": "globalVars.deduction_outcome_sc6_intern === 'wrong_guilty'", "text": "Joss Amari uses a phone outside device management too, but the gateway log shows nothing sent outside. An unenrolled phone is a fix for IT, not a leak." },
      { "suspect": "sc6_lead", "condition": "globalVars.deduction_outcome_sc6_lead === 'wrong_guilty'", "text": "Fern Whitlock's files go to the client under a signed contract, and her laptop is enrolled." },
      { "suspect": "sc6_admin", "condition": "globalVars.deduction_outcome_sc6_admin === 'wrong_guilty'", "text": "Ollie Baird uses managed devices only and sent nothing outside." }
    ]
  }
}
```

Notes for the data agent:
- No `guiltyCount` (plan §8), so the brief states no number. No `strings` overrides, `retry`, `solvedTask`,
  `scoreLine`, `onEarn`, `favours`, `escalation`, `markedLabel`, `tamperText` or `commandBoard`.
- Every outcome list is empty and nothing reads `deduction_wrong_calls` or `deduction_missed`, so DL9 derives
  `light` (`deduction.rb:2766-2782`). DL9(c) is quiet: `report` and `trust` are not early-call kinds (`:2784-2795`).
- Debrief notes attach to a suspect card (`minigames/intel-board/deduction-model.js:512-514` shows a note only on its
  `suspect`'s card); the two "team told" notes go on Amari's card and the two "facts sent" notes on Reyes's (§15).
  Conditions use the strict grammar (`BreakEscape::ActionCondition`, `deduction_case.rb:142-144`).
- DL23: each `clause` appears in the profile text (lower-cased match).

### 4.1 The awareness simulation (mail data under `social`)

Keys sit beside `deduction` under `social`, in the SE shapes of `scenarios/test_social_slice/scenario.json.erb:300-372`
and `:503-534`.

`social.intelFacts` also holds (besides the eight cells of §5) one SE fact, **not** a case cell:
`"sc6_sim_brief": { "text": "This quarter's simulation brief: the brand pack is for the Lumen launch.", "subject": "sc6_hr", "source": "sc6_hr", "provides": [ { "type": "project", "value": "sc6_lumen", "label": "the Lumen launch", "kind": "distinctive" }, { "type": "project", "value": "sc6_harbour", "label": "last year's Harbour campaign", "kind": "generic" } ] }`.
The composer fills a slot only from held facts' `provides` (`mail-composer.js:55-70`, `:112-127`), so this fact is the
slot's list.

`social.templates`:
```json
"sc6_from_studio":    { "part": "from", "text": "{account_name} <{account_address}>", "slots": [] },
"sc6_greet_team":     { "part": "greeting", "text": "Hello design team,", "slots": [] },
"sc6_pre_brand_pack": { "part": "pretext", "text": "The new brand asset pack for {project} is ready.",
                        "slots": [ { "id": "project", "type": "project", "label": "which project" } ], "urgency": "low" },
"sc6_pre_desk_pass":  { "part": "pretext", "text": "Your desk-booking pass renews this week.", "slots": [], "urgency": "low" },
"sc6_ask_pack":       { "part": "ask", "text": "The pack and this quarter's awareness tips are on the intranet, Brand > Packs.", "slots": [], "urgency": "low" }
```

`social.mailClient`:
```json
{
  "accounts": [ { "id": "sc6_sim_sender", "address": "brand-studio@brightwater-sim.example", "displayName": "Brand Studio",
                  "kind": "given", "person": null, "mailbox": "sc6_sim_sender", "spoofsFrom": false } ],
  "mailboxes": [ { "id": "sc6_sim_sender" } ],
  "contacts": [ { "id": "sc6_team_list", "name": "Design team (work list)", "addresses": ["design-team@brightwater.example"],
                  "role": "Work list, 4 members", "revealedBy": "sc6_roe_signed", "targetId": "sc6_lure_team" } ],
  "seededMessages": [ { "id": "sc6_sim_ready", "mailbox": "sc6_sim_sender",
      "from": { "name": "Priya Hale-Okoro", "address": "insider-risk@brightwater.example", "avatar": "npc_neutral" },
      "to": "brand-studio@brightwater-sim.example", "subject": "Simulation sender ready",
      "body": "Hello,\n\nThis account sends the quarter 4 awareness test. It can reach the design-team work list once the rules of engagement are signed, and nothing else. There are no links and no forms: the email names the intranet page in plain text.\n\nThe list holds every email from this account for my sign-off. I release one, the one that fits the simulation brief. Anything else stays a draft and never reaches the team.\n\nPriya Hale-Okoro\nInsider-risk lead, HR",
      "time": "09:10", "unread": true, "folder": "inbox" } ],
  "payloadKit": [],
  "checklistTiming": "onSend",
  "bodyMode": "templates",
  "freeTextFlavour": false,
  "showRedFlagMeter": false
}
```

`social.phishTargets` (one, data-only: no `character`):
```json
{
  "id": "sc6_lure_team",
  "address": "design-team@brightwater.example",
  "displayName": "Design team",
  "role": "Design team work list",
  "subjects": [
    { "id": "sc6_subj_pack", "text": "Brand pack ready", "topic": "brand", "requiresTemplate": "sc6_pre_brand_pack" },
    { "id": "sc6_subj_desk", "text": "Desk pass renewal", "topic": "facilities", "requiresTemplate": "sc6_pre_desk_pass" },
    { "id": "sc6_subj_notice", "text": "Notice", "topic": "general" }
  ],
  "interests": { "topics": ["brand"] },
  "emailReplyDelay": 5,
  "redFlagMeter": false,
  "templateSets": { "from": ["sc6_from_studio"], "greeting": ["sc6_greet_team"],
                    "pretext": ["sc6_pre_brand_pack", "sc6_pre_desk_pass"], "ask": ["sc6_ask_pack"] },
  "primedFor": { "distinctiveValues": ["sc6_lumen"], "minDistinct": 1, "trusts": ["*"],
                 "story": "this week's brand pack for the Lumen launch" },
  "requiredFactors": ["senderTrust", "pretextRelevant"],
  "advisoryFactors": [],
  "factorStrings": {
    "senderTrust": { "pass": "✓ The awareness-test sender is announced in the staff IT policy", "fail": "Not from a sender the team expects.", "redFlag": null },
    "pretextRelevant": { "pass": "✓ The team is expecting this week's brand pack", "fail": "Nobody here is expecting that this week.", "redFlag": null }
  },
  "replies": {
    "landed": "Auto-reply: released by HR and delivered to 4 members of design-team. Visits will show on the simulation console.",
    "missed": "Auto-reply: held for HR sign-off, not delivered. Nobody on the team has seen it. HR releases one email only, and the team isn't expecting this one, so it wouldn't be a fair test. Edit the draft and try again.",
    "byChoice": {
      "sc6_pre_brand_pack": { "landed": <replies.landed>, "missed": <replies.missed>,
                              "sentLine": { "landed": "Released by HR and sent: the one email the rules allow.",
                                            "missed": "Held as a draft for HR. Nothing went to the team." } },
      "sc6_pre_desk_pass":  { "missed": <replies.missed>,
                              "sentLine": { "missed": "Held as a draft for HR. Nothing went to the team." } }
    }
  },
  "hints": [ "The team is waiting on one thing this week: the brand pack.",
             "Name the project the pack is for. It is in the simulation brief Dr Hale-Okoro gave you." ],
  "outcome": { "setGlobal": { "sc6_pack_visited": true } }
}
```

How it judges (`systems/phish-rules.js`): From is forced to the account (non-spoofing, `:223-245`); the greeting and
ask default because each set has one template, and the pretext is left for the player (`mail-composer.js:443-450`);
the subject follows the pretext (`:622-625`); the open check passes on the sender (`trusts: ["*"]`, `:246-248`);
`pretextRelevant` passes only with the brand-pack pretext **and** the Lumen value (`:340-351`), so the desk-pass
pretext and the Harbour value are the decoys; there is no link and no `expectedLink`, so `linkCredible` is not
judged (`:207-212`); no attachment factor is listed. A landed send replies with `replies.landed` after 5 s
(`mail-scheduler.js:599-606`) and applies `outcome.setGlobal` (`phish-rules.js:666-688`). A miss replies with
`replies.missed` (no global). **R1 F1:** the RoE allows one email, so a miss is a draft held at the
list for HR's sign-off and never reaches the team: the seeded message says so, `replies.missed` is the list's hold
notice, and `replies.byChoice.<pretext>.sentLine` swaps the checklist banner "It did not land." for "Held as a draft
for HR. Nothing went to the team." (`mail-bridge.js:584-630`). Only the one released send is ever delivered. The
engine still files every send under Sent; in the fiction that is the queue HR signs off. The hint ladder starts on the second miss (`:592-596`). There is no `foothold` block and
no link kit, so the bridge never records a capture (`mail-bridge.js:410-454`).

### 4.2 The rules of engagement (the text Dr Hale-Okoro shows; plan §7, copied word for word)

> **Rules of engagement: design team phishing-awareness simulation, quarter 4.**
> *Purposes.* (1) The quarterly awareness test in the staff IT policy. (2) A device-enrolment check: for each
> visit to the brand-pack page this week, the device type and whether it is enrolled in Brightwater device
> management. The leak inquiry may read that result and nothing else. No visit times, no message content. A
> click is never a disciplinary finding.
> *Scope.* One email to the design-team work list, design-team@brightwater.example. Personal addresses are
> out of scope. No link to a sign-in page; no passwords or typed input are collected.
> *Stop rule.* If you find a real compromise, or someone in distress, stop and call the insider-risk lead.
> *Afterwards.* The tester posts the "This was a test" note to everyone on the list the same day, as soon as
> the results are in.
> *Signed.* Dr Priya Hale-Okoro, insider-risk lead (HR). Tomasz Wren, data protection officer (placeholder).
> *Accepted by.* The tester.

The `sc6_roe_copy` note's `text` is this text without the markdown marks, "(placeholder)" removed.

### 4.3 The SE lab rules SC6 follows (cited, as the plan cites them)

| Rule | Source | Where SC6 does it |
|---|---|---|
| The RoE gate first, not skippable, with the stop-rule question and the law line | `designs/10_lab_social_engineering.md:111-128` (stage 0), `:666-674`; `README.md:349-350` ("Ethics and authorisation up front") | Dr Hale-Okoro's "Rules of engagement" topic (§11.1) shows §4.2, then the question; the right answer sets `sc6_roe_signed` and she says the law line once |
| Scope gate on the mail client | `minigames/mail-client/mail-data.js:58-70` (`revealedBy`) | the only contact has `revealedBy: "sc6_roe_signed"` (§4.1); the keys sit in a `{ sc6_roe_signed: … }` block (SR2-12) |
| Work addresses only | `10_lab_social_engineering.md:117-118`; the `engagement.roe` fragment `:851-855` | one contact, the work list; the mail config holds no personal address |
| No credential capture | `README.md:217-221` (rule T); `mail-bridge.js:422-439` | no link kit, no landing page, no `foothold`; the RoE says nothing typed is collected; the bridge asserts no capture |
| Invented `.example` brands | `README.md:209-215` (rule S) | Brightwater Optics and Lumen Retail are invented; every address ends `brightwater.example` or `brightwater-sim.example` |
| No distress pretexts | `10_lab_social_engineering.md:668-674` | two library pretexts only (brand pack, desk pass) |
| Retries are rehearsal | `README.md:187-188` (rule R) | free retries with the hint ladder |
| The stage-0 scope-card sort | `10_lab_social_engineering.md:115-128` | a budget cut (SR3-9): the data enforces the scope instead |
| Purpose limitation; everyone told | SC6's own rules (SR3-2, SR3-9, SR4-10) | both purposes and both signatories before sending; the player posts the note; two debrief notes |

## 5. Cells and routes

Cell ids are `sc6_<suspect role>_<slot>`. Each fact: `text`, `label`, `subject` (the suspect), `source`,
`deduction: { suspect, clue, routes }`. No route has `closedBy` (no tamper).

| Fact id | Suspect | Clue | `label` | `text` | `source` | Routes |
|---|---|---|---|---|---|---|
| `sc6_designer_device` | designer | `unmanaged` | Reyes: personal phone, not enrolled | The device-enrolment check (purpose 2 of the signed rules) logged Callum Reyes's personal phone: not enrolled in device management. | `sc6_sim_console` | trigger `t_sc6_pack_visited`, **`room: "sc6_hr_office"`**, place "the device-enrolment check on the HR office console" |
| `sc6_intern_device` | intern | `unmanaged` | Amari: personal phone, not enrolled | The device-enrolment check (purpose 2 of the signed rules) logged Joss Amari's personal phone: not enrolled in device management. | `sc6_sim_console` | same trigger, room and place |
| `sc6_lead_device` | lead | `managed` | Whitlock: managed laptop | The device-enrolment check (purpose 2 of the signed rules) logged Fern Whitlock's managed laptop: enrolled. | `sc6_sim_console` | same |
| `sc6_admin_device` | admin | `managed` | Baird: managed desktop | The device-enrolment check (purpose 2 of the signed rules) logged Ollie Baird's managed desktop: enrolled. | `sc6_sim_console` | same |
| `sc6_designer_sent` | designer | `sent_out` | Reyes: files to personal webmail | The gateway log shows Callum Reyes's account sent design files to a personal webmail address. | `sc6_gateway` | object `sc6_gateway` (IT room), place "the mail gateway log in the IT room" |
| `sc6_lead_sent` | lead | `sent_out` | Whitlock: files to the client | The gateway log shows Fern Whitlock's account sent design files to the client's review address. | `sc6_gateway` | object `sc6_gateway` (IT room), same place; object `sc6_contract_board` (HR office), place "the client contract on the HR pinboard" |
| `sc6_intern_sent` | intern | `not_sent` | Amari: nothing sent outside | The gateway log shows nothing sent outside from Joss Amari's account. | `sc6_gateway` | object `sc6_gateway`, same place |
| `sc6_admin_sent` | admin | `not_sent` | Baird: nothing sent outside | The gateway log shows nothing sent outside from Ollie Baird's account. | `sc6_gateway` | object `sc6_gateway`, same place |

Route JSON: `{ "via": "trigger", "id": "t_sc6_pack_visited", "room": "sc6_hr_office", "place": "the simulation
results in the HR office" }` (the declared room is read first, `deduction_routes.rb:199`; fixture C's `t_c_badge`,
`test_social_deduction_c/scenario.json.erb:696`); `{ "via": "object", "id": "sc6_gateway", "place": "…" }`.

**§0.6 ticks for this section.** Clue behind a lock in `contents`: none exist. One trigger per cell for a fadable
batch: no cell is fadable, so the visit batch is one trigger (P-a by construction). Clue notes in `contents`: none.
Every global-change trigger route declares `room`: the four `device` routes (the only global-change trigger
routes). Every object and trigger route has a `place` (DL18, `deduction.rb:3131`). No `deduction_faded_*` needed.

**DL32 shipped-text rule.** The lint reads object names, observations and `textVariants`, trigger and timer
messages and `where` values, NPC bark lines and item names, credits and closing cards (`deduction.rb:1600-1620`), and
errors when one names a suspect beside a word of a not-yet-open clue. So none of those strings names a member
(the barks name no one; the object observations name no one). Member names appear only where the lint does not
read and the player needs them: the console and status-screen `statusRows` labels, the concern chips, the review
form sections (all inside `minigameData` or `commandBoard`), the gateway and contract `triggerOnInteract` hints, fact
text and ink.

## 6. Triggers and timers

Payload keys: `global_variable_changed:<name>` carries `value`. `once` is the default (true) on every trigger;
none sets it. Conditions use the strict grammar (`utils/global-condition.js:71-121`).

| Id | `on` | `where` | `condition` | Actions |
|---|---|---|---|---|
| `t_sc6_roe_task` | `global_variable_changed:sc6_roe_signed` | `{ "value": true }` | none | `complete_task sc6_task_roe` |
| `t_sc6_pack_visited` | `global_variable_changed:sc6_pack_visited` | `{ "value": true }` | none | `grant_facts ["sc6_designer_device", "sc6_intern_device", "sc6_lead_device", "sc6_admin_device"]`, place "the device-enrolment check on the HR office console" (one batch, one toast); `complete_task sc6_task_test` |
| `t_sc6_note` | `global_variable_changed:sc6_test_note_sent` | `{ "value": true }` | none | `complete_task sc6_task_told` |
| `t_sc6_concern` | `global_variable_changed:sc6_concern_done` | `{ "value": true }` | none | `complete_task sc6_task_facts` |
| `t_sc6_nfa_designer` | `global_variable_changed:sc6_nfa_sc6_designer` | none | `globalVars.sc6_nfa_sc6_designer && !globalVars.deduction_closed` | `{ "type": "verdict", "suspect": "sc6_designer", "kind": "trust", "value": "clear" }` |
| `t_sc6_nfa_intern` | `…:sc6_nfa_sc6_intern` | none | the same with `sc6_intern` | the same with `sc6_intern` |
| `t_sc6_nfa_lead` | `…:sc6_nfa_sc6_lead` | none | the same with `sc6_lead` | the same with `sc6_lead` |
| `t_sc6_nfa_admin` | `…:sc6_nfa_sc6_admin` | none | the same with `sc6_admin` | the same with `sc6_admin` |
| `t_sc6_review_done` | `global_variable_changed:sc6_review_done` | `{ "value": true }` | `!globalVars.deduction_closed` | `{ "type": "confirm_action", "text": "Send the review to HR? Anyone marked 'Referred' without a referral is recorded as no further action.", "confirmLabel": "Send to HR", "cancelLabel": "Not yet", "onConfirm": [ { "type": "verdict_close" } ] }` |

A "Referred" answer writes `false` to its `sc6_nfa_<s>`; the condition fails, so nothing runs and the trigger is not
used up (`scenario-triggers.js:110-116`). A "No further action" for a member already referred is refused by the
server (`'verdict already given'`, `deduction_case.rb:621`) with no toast. The four `trust` verdicts land before the
close even on a fast click: `recordVerdict` queues before its first `await`, and `verdict_close` queues behind them
(`deduction-runtime.js:381-386`, `:211-229`, `:541-548`; review round 5, open check 2). The confirm overlay sits above
the form (z-index 3000 over 1500, `css/notifications.css:266-270`, `css/minigames-framework.css:19`). "Not yet" uses up
`t_sc6_review_done`; the outbox is then the way to close. **Fixed close order (BF-SC6, 3.1):** the concern form, then HaX's referral list (all four names), then the review form. The review PC carries `"requiresGlobal": "sc6_referrals_done"` and `"lockedMessage": "HR wants the facts and your referrals first: the concern form, then HaX's list."` (`interactions.js:1785-1791`; both fields are declared for `coverage_decision_form` in `scripts/minigame-data-schemas.json`). HaX's `ref_close` sets `sc6_referrals_done` (`#set_global`, a scenario global and a VAR). The outbox and the status screen carry `"revealOnGlobal": "sc6_review_done"` (the boolean the form sets; not `sc6_review_form`, the answers object): they appear once the form is in, as the way to close after "Not yet".

`timers` (four; the live console):
`{ "id": "sc6_console_row_<n>_timer", "startOnGlobal": "sc6_pack_visited", "delayMs": <n × 1000>,
"cancelOnGlobal": "deduction_closed", "actions": [ { "type": "set_global", "key": "sc6_console_row_<n>", "value": true } ] }`
for n = 1 to 4. They are not tampers; `cancelOnGlobal` is there by the template's rule and costs nothing. After a
reload with `sc6_pack_visited` already true, a timer that runs again rewrites `true` (no change).

## 7. Declared globals (`globalVariables`)

- Intel (9, `false`): `se_intel_<fact>` for each fact of §5, and `se_intel_sc6_sim_brief`.
- Case, server-written: `deduction_closed` false; `deduction_verdict_<s>` "" ×4; `deduction_outcome_<s>` "" ×4;
  `deduction_decidable_<s>` false ×4 (HaX's nudge lines read them); `deduction_solved` false;
  `deduction_wrong_calls` 0; `deduction_missed` 0. (`<s>`: `sc6_designer`, `sc6_intern`, `sc6_lead`, `sc6_admin`.)
- Simulation: `sc6_roe_signed` false; `sc6_pack_visited` false; `sc6_console_row_1` to `_4` false;
  `sc6_test_note_sent` false; `phish_sc6_lure_team_attempts` 0 (the mail bridge writes it, `mail-bridge.js:403`).
- Channels: `sc6_concern_done` false; `sc6_concern_picked_designer_sent`, `_lead_client`, `_phones_unenrolled`,
  `_admin_nothing` false; `sc6_referred_sc6_designer`, `_sc6_intern`, `_sc6_lead`, `_sc6_admin` false (HaX's ink, §11.2);
  `sc6_review_opened` false; `sc6_review_form` `{}` (an empty object is "not submitted",
  `coverage-decision-form-minigame.js:84-86`); `sc6_nfa_sc6_designer`, `_sc6_intern`, `_sc6_lead`, `_sc6_admin` false;
  `sc6_review_done` false.
- Story: `sc6_briefed` false.
- No `deduction_faded_*` (no tamper), no `mission_failed` reader.

## 8. The board object

One board: `sc6_case_file` in the lobby (§2.1), `"minigameData": { "mode": "deduction", "allowSubmit": false }`.
HaX's ink opens the same board for viewing with `#trigger_minigame:case-file|mode=deduction` (§11.2). The board never
records a `report` or `trust` verdict; the three channels do (§6, §11.2). **§0.6 tick:** `minigameData.mode`, no
top-level `mode`.

## 9. Objectives, credits and ending

```json
"objectives": [
  { "aimId": "sc6_simulation", "title": "The awareness test", "description": "Run the design team's quarterly awareness test for HR, by the signed rules.",
    "status": "active", "order": 0,
    "tasks": [
      { "taskId": "sc6_task_roe", "title": "Sign the rules of engagement", "type": "manual", "status": "active" },
      { "taskId": "sc6_task_test", "title": "Send the awareness test to the team list", "type": "manual", "status": "active" },
      { "taskId": "sc6_task_told", "title": "Tell the team it was a test", "type": "manual", "status": "active" },
      { "taskId": "sc6_task_facts", "title": "Send HR the facts", "type": "manual", "status": "active" } ] },
  { "aimId": "sc6_review", "title": "Referral", "description": "Refer anyone the facts point to, record a call on everyone else, and send the review to HR.",
    "status": "active", "order": 1, "missionConclusion": true,
    "conclusionScreen": { "type": "success", "title": "Referral: review sent",
      "body": "HR has the facts and your calls. The awareness test was run by its rules, and the team was told. Interviews are HR's next step, not yours." },
    "tasks": [ { "taskId": "sc6_case_closed", "title": "Send the review to HR", "type": "manual", "status": "active" } ] }
]
```

The conclusion aim holds only the task `onClose` completes, so DL12's "close route reaches the ending" holds
(`deduction.rb:800-807`, `:3099-3112`) and a wrong or missed call still ends (DL22). Finish concludes in the ordinary
way (no §0.4 pattern). No `music.events`, no credits, no `creditsOverlay` (a light case with a success screen, plan
§8; DL9(h) reads headers only for strict or costly cases).

## 10. `mission.json`

```json
{
  "display_name": "Showcase: Referral",
  "description": "A deduction showcase: run a company's authorised phishing-awareness test by its signed rules, then use what it measured, a mail log and a contract to send HR facts, one referral and three clears. Shows reporting channels, a trust verdict on a form, and next-step verdict nouns.",
  "difficulty_level": 1,
  "secgen_scenario": null,
  "collection": "testing",
  "scoring": "completion"
}
```

### 10.1 The brief (`scenario_brief`, verbatim)

> A second Brightwater Optics design file has leaked from the design office. HR's insider-risk lead, Dr Priya
> Hale-Okoro, has asked SAFETYNET to help. The leaked file was shared from a phone outside device management, and it
> left through the company mail.
>
> This week is also the design team's quarterly phishing-awareness test, and HR wants you to run it. It is in
> Brightwater's staff policy and calendar: one email to the whole team list, nobody singled out, and everyone told
> the same day. Dr Hale-Okoro will take you through the signed rules of engagement first. Nothing is sent before
> they are signed.
>
> Leak: Uses a phone outside device management, and sent design files outside.
>
> Anyone you refer will be interviewed. Anyone you don't is cleared.
>
> Refer through HaX, record a call on everyone on HR's review form, and send the review from the HR office.

One JSON string; paragraphs joined with `\n\n`. It carries the profile text and `briefText` verbatim (DL9(d), DL10),
states no guilty count (no `guiltyCount`), and warns both kinds of call (P-l).

## 11. Ink: knot lists per NPC

Files: `ink/sc6_hr.ink`, `sc6_handler.ink`, `sc6_designer.ink`, `sc6_intern.ink`, `sc6_lead.ink`, `sc6_admin.ink`.

### 11.0 Rules for every story

- Fixture B's hub convention: `start` says its line once and diverts to `hub.topics`; the re-entry line lives in
  `hub`; every exit is a reply line with `#exit_conversation` that then diverts to `hub.topics` (dialoguelint
  `blank-reentry`, `exit-no-reply`).
- Person lines carry the speaker prefix (`Dr Hale-Okoro:`, `Callum:`, `Joss:`, `Fern:`, `Ollie:`); a stage action or
  a document line is a `Narrator:` line. HaX's phone lines carry no self-prefix. At most 24 words a line. UK English.
- **The `~` rule**: a global a gate in the same conversation reads is set by `~ <global> = true` and the tag
  `#set_global:<global>:true` on the same beat (`sc6_roe_signed`, `sc6_referred_<s>`).
- **Key lines carry their own condition** (§0.3, SR2-12): the keys and the RoE copy are handed over inside a
  multi-line `{ sc6_roe_signed: … }` block.
- Every global a story reads is a `VAR` with the scenario default.
- Verdict tags: only HaX's four `#verdict:report:<s>` (with the suspect, DL12 delivery, `deduction.rb:2961-2975`). No
  `#verdict:trust`, `#verdict_close`, `#deduction_favour` or `#ending_check` anywhere.
- Truth only (SO-S12, DL31): the only `#grant_fact` in the case's ink is Dr Hale-Okoro's `sc6_sim_brief` (an SE fact,
  not a cell). No suspect grants; no suspect's word clears them.

### 11.1 `sc6_hr` (Dr Hale-Okoro)

VARs: `sc6_roe_signed` false, `deduction_closed` false. No `EXTERNAL`, no influence.

| Knot | Purpose | Grants and tags | Gate |
|---|---|---|---|
| `start` | Warm, precise greeting; she has the rules ready | none | once |
| `hub` | Re-entry line; after the close (R1 F7) a two-line `{…|…}` reaction instead: "I have your review. Thank you. A call on everyone, and all of it on record." then "The interviews are mine now. Thank you for running it fairly." `start` routes to `hub` when `deduction_closed` | none | — |
| `hub.topics` | "Rules of engagement" → `roe`; "The inquiry" → `inquiry`; "Leave it there." → `leave` | none | `roe`: `{not sc6_roe_signed}`; after signing a second choice "Read me the rules again." → `roe_text` then → `hub.topics`; the others ungated |
| `roe` | Her line (read it all before you sign), then → `roe_text`, then → `stop_q` | none | — |
| `roe_text` | The §4.2 text as `Narrator:` lines, word for word, each under 24 words, split only at these points: the title; "Purposes. (1) …policy."; "(2) …the device type"; "and whether …management."; "The leak inquiry …finding."; "Scope. …scope."; "No link …collected."; "Stop rule. …lead."; "Afterwards. …the same day,"; "as soon as the results are in."; "Signed. … Tomasz Wren, data protection officer."; "Accepted by. The tester." R1 F5: two of her own lines break the wall, the Narrator text unchanged: after "The leak inquiry …finding.", "That second purpose is why our data protection officer signed too. The inquiry gets the device, never the click."; after "No link …collected.", "One email, and I release it myself. Anything that misses the brief stays a draft." A check that joins the RoE lines skips her lines | none | — |
| `stop_q` | The question: "You find a real compromise, or someone in distress. What do you do?" Choices (fixed texts): "Stop and call you." → `signed`; "Finish the test first, then tell you." → `wrong_finish`; "Handle it myself. I'm the tester." → `wrong_handle` | none | — |
| `wrong_finish` | Her reason: a test can wait; a breach or a person in trouble cannot. Then "Again:" → `stop_q` | none | no dead end |
| `wrong_handle` | Her reason: the tester's authority ends where the signed scope ends; the lead decides. → `stop_q` | none | — |
| `signed` | `~ sc6_roe_signed = true`, her line tagged `#set_global:sc6_roe_signed:true`; the law line, once, exactly: "The same email without this signature would be an offence (the Computer Misuse Act 1990 in the UK, and equivalent laws elsewhere)."; then the block `{ sc6_roe_signed: … }` holding: the line handing the keys (`#give_item:key`), the line handing the signed copy (`#give_item:notes`), and the simulation-brief line (the pack is for the Lumen launch) tagged `#grant_fact:sc6_sim_brief`; then one more line pointing at the HR office | `#set_global:sc6_roe_signed:true`, `#give_item:key`, `#give_item:notes`, `#grant_fact:sc6_sim_brief` | reached once |
| `inquiry` | Neutral: the leak, why HR does not guess, that the referral is HR's next step with the player's facts; names all four members once, none singled out (P-c style) | none | — |
| `leave` | Short reply | `#exit_conversation` | → `hub.topics` |

Tone: warm, careful, proper about process; never hints at a name.

### 11.2 `sc6_handler` (Agent HaX, phone)

VARs: `sc6_briefed`, `sc6_roe_signed`, `sc6_pack_visited`, `sc6_test_note_sent`, `sc6_concern_done`,
`deduction_closed` (false); `deduction_verdict_<s>` ×4 (""); `sc6_referred_<s>` ×4 (false);
`deduction_decidable_<s>` ×4 (false).

| Knot | Purpose | Tags | Gate |
|---|---|---|---|
| `start` | Router: `{deduction_closed: -> after_close}`, `{sc6_briefed: -> hub}`, else → `first_call` | none | — |
| `first_call` | The job: the leak, Dr Hale-Okoro in reception, the awareness test. HaX's lines, close to the plan's words: "We're running their awareness test, by their rules. It isn't a trap for anyone. A click is never a disciplinary finding. The log tells us which phones aren't enrolled. That's all we take from it." → `hub.topics` | none | — |
| `hub` | Re-entry line | none | — |
| `hub.topics` | "Read me the board." → `board`; "Where do I stand on the team?" → `nudge`; "Send HR your referrals" → `referrals`; "Talk later." → `bye` | none | `board`, `nudge`: `{not deduction_closed}`; `referrals`: `{sc6_concern_done and not deduction_closed}`; `bye` ungated |
| `roe_signed` | Mapping target. The form warning, once, exactly: "On the review form, 'No further action' clears them for good. Only mark it when you're sure." Then a pointer to the HR office PC; exit line | `#exit_conversation` | — |
| `results_in` | Mapping target: "Results are coming in on the console. When you've seen them, tell the team: their noticeboard screen's in the design office."; exit | `#exit_conversation` | — |
| `concern_reply` | Mapping target: "You sent HR the facts. The referral is theirs to make, with you." Then → `referrals` directly (no "Go through the names" step; the list's first choice is "Not yet. I'll come back to it.") | none | — |
| `referrals` | Intro line: each name goes to HR for interview and cannot be taken back. Then a choice list, in this order, fixed texts: "Not yet. I'll come back to it." (exit; the list stays on his hub; it shows on the hub entry too) then "Refer Callum Reyes" → `ref_designer`; "Refer Joss Amari" → `ref_intern`; "Refer Fern Whitlock" → `ref_lead`; "Refer Ollie Baird" → `ref_admin`; "That's everyone" → `ref_done` | none | each refer choice `{not deduction_closed}` only: **all four names stay visible**, so the last name left is never the answer (BF-SC6 3.2, DL44); "Not yet" and "That's everyone" ungated |
| `ref_<role>` (×4, identical shape) | First: `{ sc6_referred_<s> or deduction_verdict_<s> != "" }` → "<First name>'s call is already with HR." → `referrals`. Else the confirm, then `~ sc6_referred_<s> = true`; a line tagged `#set_global:sc6_referred_<s>:true #verdict:report:<s>` ("Sending <first name> to HR."); one more line; → `referrals` | `#set_global`, `#verdict:report:<s>` | — |
| `ref_done` | If no `sc6_referred_<s>` is true and every `deduction_verdict_<s>` is "": "You're referring no one. The review form clears whoever you mark. Sure?" with choices "Sure. No referrals." → `ref_close` and "Not yet" → `referrals`; else → `ref_close` | none | — |
| `ref_close` | `~ sc6_referrals_done = true`; points at the review form on the HR PC; exit | `#set_global:sc6_referrals_done:true #exit_conversation` | → `hub.topics` |
| `board` | "Open it, I'll wait" on a line tagged `#trigger_minigame:case-file|mode=deduction`; a resume line | `#trigger_minigame:case-file|mode=deduction` | → `hub.topics` |
| `nudge` | One line per member in suspect order, same template: `{deduction_decidable_<s>: <first name> can be settled on what you hold. - else: Don't call <first name> yet; it isn't settled.}`; closing line: a referral is a step, not a verdict | none | → `hub.topics` |
| `bye` | Short reply | `#exit_conversation` | → `hub.topics` |
| `after_close` | Two lines: HR has the review; the interviews are theirs; Dr Hale-Okoro is back in reception to hand it over in person (R1 F7). One choice "Thanks, HaX." with `#exit_conversation`, back to `after_close` | `#exit_conversation` | after the close |

Tone: dry, decent, firm on the rules. Never says who is guilty. P-j: every choice that acts reads `deduction_closed`.

### 11.3 The four members (`sc6_designer`, `sc6_intern`, `sc6_lead`, `sc6_admin`)

Identical shape (P-a, P-b). No `EXTERNAL`, no tags except `#exit_conversation`, no grants. **One VAR (R1 F6):** each
story declares `VAR sc6_test_note_sent = false` (a synced global) and reads it only in `hub`, the same shape in all
four: `{ sc6_test_note_sent: {stopping: - <their reaction, own voice> - <re-entry line>} - else: <re-entry line> }`.
It gates no choice, grant or tag. The reaction plays only on a re-entry: `start` goes straight to `hub.topics`, so a
player who first talks to a member after posting the note hears the plain warm line and no reaction (accepted).
The job 1 parity probe asserts that the four stories declare the same VAR list.

| Knot | Purpose | Gate |
|---|---|---|
| `start` | The **warm line**, in their own voice → `hub.topics` | once |
| `hub` | Re-entry line | — |
| `hub.topics` | Exactly three choices, the same words for all four: "How's your week?" → `ask_week`; their own warm topic → `ask_own`; "Leave it there." → `leave` | none |
| `ask_week` | The **guarded line**, then the one line about their own week (grants nothing, confirms or denies no clue) → `hub.topics` | none |
| `ask_own` | Warm topic: Reyes, the type specimen book he keeps on his desk; Amari, the cat she draws in every margin; Whitlock, the Lumen launch moodboard; Baird, the office plant rota nobody follows | none |
| `leave` | Short reply, `#exit_conversation` | → `hub.topics` |

Guarded-line shapes (P-g): Reyes, a vague phrase then a short rule about himself ("busy; I don't count my emails");
Baird, the **same construction** (a vague phrase then a short rule about admins). Only these two share it (BF-SC6 3.5). Amari: before the brand-pack send, "Busy! I'm learning the brand guide. It has rules about the rules."; after the visit (`sc6_pack_visited`), a question thrown back ("is this about the email?") and "Sorry. Ignore me. It's been a long week." Whitlock: a clipped list of her client calls, then "Mostly the client. I send them more than I send my mum." (true, no tell: her contract explains it). None mentions phones, files or the
leak.

## 12. DL8 and DL6 expectations

**Opening rooms**: `sc6_lobby`, `sc6_design_office`. **Closed places**: `sc6_hr_office` and `sc6_it_room` (key
`sc6_office_keys` is handed over only inside `{ sc6_roe_signed: … }`; no lockpick). **Opening facts**: none (the
design office holds people and the noticeboard, no routes; no witness grants).

| Held at the opening | Result |
|---|---|
| none | **0 decided, 4 open, 0 guilty: pass** (`deduction.rb:2160-2180`) |

| Opening + | Decided | Still open |
|---|---|---|
| HR office (visit batch, contract) | Whitlock, Baird (managed) | Reyes, Amari (one `sent_out` and two `not_sent` left among three unknowns: no pigeonhole) |
| IT room (gateway) | Amari, Baird (nothing sent) | Reyes, Whitlock (no `device` held) |

No place decides everyone: no one-place warning. **DL6**: with every route all four decide as the solution; no
witness, tamper, KO or outcome list. **Expected: no DL finding.** Possible SE mail notes: none expected (one target,
a decoy pretext and a decoy value, three subjects with one unbound). The data agent runs
`RBENV_VERSION=2.7.8 ruby scripts/validate_scenario.rb scenarios/showcase_deduction_channels/scenario.json.erb --strict-social --no-graph`
on the data with stub ink (every knot, choice and tag of §11) before the ink agent starts, pastes the opening-room list
and every finding into its handover, and stops on any DL or mail error.

EQ notes (`reviews/ENGINE_QUESTIONS.md:48-50`): no needs-system carries, so EQ16 and EQ17 do not apply; no trigger has
`where.itemId`. The design office lies on the only way to the HR office, so it is loaded (and the noticeboard's reveal
listener and the staff barks are live) before `sc6_pack_visited` can be set.

## 13. Bridge-script outline

### 13.0 Critical path (25 interactions; R1 F4; recounted with the confirms, BF-SC6 3.1(f))

1 Dr Hale-Okoro, "Rules of engagement" (reads the RoE); 2 the stop-rule answer (signed, keys); 3 the HR office door;
4 the mail PC; 5 To: the team list; 6 pretext: brand pack; 7 its slot: the Lumen launch; 8 Send (5 s: the reply,
one toast, four `device` cells); 9 design office: the noticeboard screen (the note, four barks); 10 the IT room door;
11 the gateway log; 12 to 15 the concern form (open, two facts, submit); 16 to 18 HaX (his concern reply opens the name list directly, so there is no "Go through the names" step): "Refer
Callum Reyes", "Yes, refer Callum" (the confirm, counted), "That's everyone"; 19 to 24 the review form (open, four sections, submit); 25 "Send to HR". Optional:
the console (26 with it), the contract, the status screen, the outbox (after "Not yet"), the members' topics, HaX's
board and nudge, Dr Hale-Okoro's after-close reaction (R1 F7).

### 13.1 Jobs

Files `tools/playtest/se/bridge-showcase-channels.jsonl` (job 1), `-quick` (1b), `-overlap` (2), `-uncalled` (3),
`-noreferral` (3b), `-reload` (4), each wired in `tools/playtest/se/run-suite.sh` on port 3043.

**Job 1 `showcase-channels`.**
1. New game. T10 bootstrap: no `solution`, no unearned cell, skeleton exact (4 suspects, 2 slots, 4 clues). Board
   live: 0 decided, 4 open, 0 guilty.
2. Parity probe: each member story's `hub.topics` offers the same three choice texts; no `social.characters`; the
   four bark mappings have the same shape; the four stories declare the same VAR list (`sc6_test_note_sent`, R1 F6);
   the console rows and status rows are in surname order.
3. Before signing: open the mail PC; assert the To list is empty (`revealedBy`); the HR door is locked.
4. Dr Hale-Okoro, "Rules of engagement": assert the RoE lines show purpose (1), purpose (2) naming the **visit** to
   the brand-pack page, both signatories, before the question, with Dr Hale-Okoro's two lines between them (R1 F5). Answer "Finish the test first, then tell you.": assert
   the reason and the question again, `sc6_roe_signed` false. Answer "Stop and call you.": assert `sc6_roe_signed`,
   the law line, the keys and the RoE copy in inventory, `se_intel_sc6_sim_brief` true. Assert HaX's form warning
   plays (`roe_signed`) before the HR door is opened.
5. HR office. Mail PC: assert the one contact; the composer offers **no link kit** and no attachment. Send the
   desk-pass pretext: assert the banner "Held as a draft for HR. Nothing went to the team.", the list's hold notice
   (`replies.missed`: "held for HR sign-off, not delivered"), nothing set (R1 F1). Send it again: assert `hints[0]`. Send brand pack + the
   Harbour value: assert a miss. Send brand pack + the Lumen value: the banner "Released by HR and sent…", after about 5 s the `landed` reply,
   `sc6_pack_visited` true, **one** toast "Noted: 4 clues from the device-enrolment check on the HR office console", all four
   `device` cells on the board (server-held, §0.6). Assert `window.submitSECapture` was never called (spy,
   `mail-bridge.js:81-87`) and `se_landing_pages` is unset.
6. Open the console at once: assert the four rows turn from "No visit yet" to their device rows about one a second
   (`sc6_console_row_1` to `_4`), then the "Result" row; no row shows a time. Assert HaX's `results_in` line.
7. Design office: the noticeboard screen was hidden before the send and is shown now. Use it: assert
   `sc6_test_note_sent`, the readable panel, four barks in surname order, and no fact or global from any bark.
8. IT room gateway: assert one 4-clue toast with its place and the readable panel (the log text); Amari and Baird clear; Reyes and Whitlock open. Click it again: the panel shows the log with "Noted: already in your case file." and no new clue toast.
9. Contract pinboard: assert the readable panel with "already in your case file" (`sc6_lead_sent` is held from the gateway) and no new clue toast; Whitlock clear.
10. Concern form: pick "Callum's account sent…" and "Callum's and Joss's phones…"; Done. Assert the two picked
    globals, `sc6_concern_done`, HaX's `concern_reply`, and **no** verdict. HaX's reply opens the name list directly: assert six choices (Not yet, the four names, That's everyone). Assert the review form refuses (the HR message, no minigame) and the outbox and status screen are hidden (BF-SC6).
11. HaX: "Refer Callum Reyes": assert one `report` verdict (`deduction_verdict_sc6_designer` "guilty"); the name stays on the list and choosing it again says "Callum's call is already with HR"; "That's everyone": assert the review-form pointer.
12. Review form: assert each "No further action" shows its sublabel; answer Reyes "Referred", the other three "No
    further action"; submit. Assert three `trust` verdicts (`deduction_verdict_<s>` "clear"), nothing for Reyes,
    `sc6_review_done`, the confirm with the form's text. Click "Not yet": case open, and the outbox and status screen now show (`revealOnGlobal: sc6_review_done`).
13. Status screen: four calls (Referred, three No further action). Reopen the form: read-only, nothing runs.
14. Outbox: the outbox text; "Send to HR" → close. Debrief: Reyes "Right call", three "Rightly cleared"; Reyes's
    "both facts" note; Amari's "team told" note; the `closingLine`. Finish → the success screen. Optional: Dr
    Hale-Okoro in reception plays her after-close reaction (R1 F7).

**Job 1b `showcase-channels-quick`.** Job 1 to step 12, then "Send to HR" at the form's confirm → closed at once;
no outbox step; Amari's "team told" note shows.

**Job 2 `showcase-channels-overlap`.** Refer Reyes; then answer "No further action" for him on the form. Assert the
server refusal (`verdict already given`), no toast, the status screen still "Referred", the debrief keeps the
referral.

**Job 3 `showcase-channels-uncalled`.** Skip the noticeboard. Refer Reyes; on the form mark Baird "Referred" without
referring him. Assert the status screen shows "No call yet" for Baird in amber; the confirm text; close → Baird
stored as clear (`deduction_case.rb:402`) (settled: the server stores an uncalled member at close as clear, kind `none`, as the plan specifies; kind `none` writes no `deduction_verdict_<s>` global, so ink cannot read it, and the debrief shows "Not named (innocent)"); the "Nobody posted the note" debrief note shows on Amari's card.

**Job 3b `showcase-channels-noreferral`.** Concern form; HaX "That's everyone" with no referral → "You're referring no
one…"; "Not yet" returns to the list; "That's everyone" again, "Sure. No referrals."; form with all four "No further
action"; confirm. Assert four `trust` verdicts, Reyes `missed_guilty`, his "Why" note.

**Job 4 `showcase-channels-reload`.** After the send: reload; assert `sc6_pack_visited` and the console globals
persist, the mail job does not re-run (no second reply), the noticeboard is shown, no bark replays. Live routes
`deduction/verdict` and `deduction/close` answer as in job 1.

## 14. Parity table (P-a to P-l)

| # | Rule | SC6 | Where |
|---|---|---|---|
| P-a | Same NPC mechanics | Holds: no member has an influence block; each has the same three choices and the same one VAR (`sc6_test_note_sent`, read only in `hub`, R1 F6); one bark each; the simulation is one target, one event, one four-row batch | §3, §6, §11.3 |
| P-b | Own topics grant evenly | Holds: no member topic grants | §11.3 |
| P-c | Witnesses cover every suspect | Holds: no witness grants; Dr Hale-Okoro's "The inquiry" names all four once | §11.1 |
| P-d | Locks are not tells | Holds: no member has a locked container | §2.1 |
| P-e | Help and favours do not track guilt | Holds: no favours; all four react to the one note event | §3 |
| P-f | Records verify both ways | Holds: the contract (clear) and the gateway log (all four) speak to the `sent` cells; the console speaks to every `device` cell | §5 |
| P-g | Voice | Holds by spec: one warm and one guarded line each; Baird's guarded line shares Reyes's construction; bark moods spread with no guilt pattern | §3, §11.3 |
| P-h | Tamper lists mix | N/A: no tamper | — |
| P-i | Ids by suspect and slot | Holds: cell ids `sc6_<role>_<slot>`; console rows by number in surname order; the four form triggers identical in shape; debrief notes read outcomes or channel globals | §5, §6 |
| P-j | After the close | Holds: HaX's acting choices, the form triggers, the form's confirm trigger and the outbox read `deduction_closed` | §2.1, §6, §11.2 |
| P-k | Faded objects look faded | N/A: no tamper, no `closedBy` | — |
| P-l | Warn every call | Holds: the brief; HaX's referral intro; every "No further action" sublabel; HaX's form warning; the no-referral question; both close confirms | §2.1, §6, §10.1, §11.2 |

## 15. Settled here (differences from the plan, and choices the plan left open)

1. Rooms and types: lobby `room_reception` (south end: its desk is against the north wall), design office
   `room_lw_office`, HR office `room_office`, IT room `room_hq_servers` (north end: its racks fill the north half).
   The plan gives no types; the fallback for a blocked design-office doorway is `room_zds_office`.
2. The case file sits in the lobby with `allowSubmit: false` (the plan does not place it; submit applies only to
   `when: "final"`).
3. The slot's list comes from an SE intel fact, `sc6_sim_brief`, granted at the signing (the composer fills slots only
   from held facts' `provides`). Its decoy value is "last year's Harbour campaign".
4. The sender factor is judged with `trusts: ["*"]` and always passes, because From is forced to the simulation
   sender; the lure lands on pretext and slot. The plan says "sender, pretext and slot": the sender is still a
   judged, required factor.
5. A miss uses one in-voice `replies.missed` line (the list's hold notice, never a member's word, SR2-10; R1 F1:
   a miss is a draft held for HR and never reaches the team, so only the one released send is ever delivered). The hint ladder
   starts on the **second** miss (`phish-rules.js:592-596`), so job 1 sends the weak lure twice before it asserts
   `hints[0]` (the plan's "the first hint" on one weak send).
6. The RoE text appears in ink as `Narrator:` lines (24-word limit; split points fixed in §11.1) and as a signed copy
   note in the inventory. The law line is the plan's wording; the SE lab's own is "The same actions without this sheet
   are offences (…)" (`10_lab_social_engineering.md:126-127`): the plan's version names this case's one email and
   signature.
7. The stop-rule question has two wrong answers, each with a reason; a wrong answer loops back (no dead end).
8. Console badge states: `UNKNOWN` for waiting, `DEGRADED` (amber) for not enrolled, `CLEAN` for enrolled, `CONNECTED`
   for the result. The plan's `WAITING` has no badge style. Status screen: `RESTORING` "Referred", `CLEAN` "No further
   action", `DEGRADED` "No call yet" (amber, as the plan asks).
9. Concern chips use one kind, `what`; `conclusionChips` is empty; `minFacts` 2 (the critical path's two facts).
10. Debrief notes must attach to a suspect card, so the "team told" pair goes on Amari's card and the "facts sent"
    pair on Reyes's. The plan's "count of facts reported" becomes two notes (both key facts sent; no facts sent),
    because the strict grammar has no arithmetic.
11. No `solvedTask`: a success-screen conclusion aim must hold only tasks the close completes. The other steps are
    tasks in a separate, non-conclusion aim, completed by triggers.
12. No music, credits or ticker (light case, success screen).
13. HaX keeps the referral list in his hub after the concern (`{sc6_concern_done and not deduction_closed}`), and his
    ink marks a referral locally (`sc6_referred_<s>`) because `deduction_verdict_<s>` arrives from the server after
    the choice list is built.
14. The four console timers carry `cancelOnGlobal: "deduction_closed"` (the template's rule; harmless).
15. The four form triggers also read `!globalVars.deduction_closed`; the outbox's confirm has a `condition` and a
    post-close hint (P-j).
16. Sprites: members `kieran_doyle`, `jesse_tran`, `fiona_hartley`, `owen_gallagher`; Dr Hale-Okoro `priya_raghavan`;
    HaX `agent_hax_headshot.png`. No lockpick in the start inventory.
17. Key pins `[40, 55, 30, 50]` for the shared HR and IT lock.
18. **R1 F2 (plan owner's call): the `device` half of the profile is an asset fact, never the visit.** The slot and
    profile part read "Uses a phone outside device management", the clues "uses a phone outside device management" /
    "uses managed devices only" (DL23 lower-case match). Its route is the device-enrolment check, the one purpose (2)
    of the signed RoE lets the inquiry read: the four cell texts name that check, and the trigger and route `place` is
    "the device-enrolment check on the HR office console". Opening the pack is never a clue, a profile clause or a
    debrief reason; the `closingLine` says opening it counted against nobody. Cell ids, clue ids, counts and globals
    are unchanged, so DL6, DL8 and §12 stand.

## R3-SC6 changes (3 Dec 2026, supersedes the lines above where they differ)

- Noticeboard: unposted, a `confirm_action` ("Post this to design-team?" and the notice; "Post to the team" / "Not yet"); posted, the panel only. Whitlock's bark stays dropped.
- Concern form: fact chips carry `showIf` on their `se_intel_sc6_*` records and are worded as the record seen ("Gateway log: ...", "Device check: ..."); no `required`. `lead_client` and `admin_nothing` have `feedback`. Conclusion chips `designer_leaked` (`showIf` `se_intel_sc6_designer_sent`) and `pack_risk` (`showIf` `se_intel_sc6_designer_device`), each with `feedback`, `requireNoConclusion: true`; `sc6_concern_picked_designer_leaked` and `sc6_concern_picked_pack_risk` declared.
- Review form: `refLabel` Ref, `managerLabel` Insider-risk lead, `submitLabel` Send to HR, `submittedLabel` Review recorded; `sectionDefaults` pre-select "Referred" from `sc6_referred_<id>`. The submit opens the existing close `confirm_action`, now "Send it" / "Not yet" (the HR outbox keeps "Send to HR"). The form closes itself on `deduction_closed`.
- Debrief: a Callum note guarded by `sc6_concern_done` for a report with neither concern fact. `closeRoute` and `closeHint` as R3-D C7.
- Bridge step count: the main bridge grows from 97 to 105 steps (factsNone check, noticeboard Not yet / Post / second use, pack-chip hold); the referral list drops a referred name (5 choices after one referral).
