# SC5 "Access Review": case sheet

Status: **ready for the data and ink agents** (2026-12-02). Source: `../SHOWCASE_PLAN.md` rev 5, §0 and §6;
`../reviews/SHOWCASE_R1.md` (SR1-13, SR1-14, SR1-15, SR1-28, SR2-4, SR2-9, SR2-13, SR3-3, SR3-4, SR3-11, SR4-1,
SR4-4, SR4-7, SR5-1, SR5-2, SR5-3, SR5-5); fixtures C (hub of four rooms, a trigger route with a declared `room`,
`t_c_badge`), D (tamper, timers with `cancelOnGlobal`, `observationVariants`) and B (house style, light stakes,
`scoring: "completion"`, success screen). This sheet is the build contract: where it and the plan differ, this sheet
wins, and §15 lists every such difference. Shape: `CASE_SHEET_TEMPLATE.md`, depth: `SC1_CASE_SHEET.md`.

Lesson in one line (the debrief's closing line says it): *an access log records a card, not a person; money and
devices can be followed; and a profile match supports an interview, never a finding.*

## 1. Identity and scope

| Item | Value |
|---|---|
| Scenario id and folder | `showcase_deduction_kit` → `scenarios/showcase_deduction_kit/` (plan §1) |
| Files | `scenario.json.erb`, `mission.json`, `ink/sc5_*.ink` + compiled `ink/sc5_*.json` |
| Player-facing title | "Access Review" (`social.deduction.title`, credits title) |
| Framing | SAFETYNET, find the ENTROPY agents, an **authorised physical test** with a signed scope; `verdictNoun` `{ "guilty": "Refer for interview", "clear": "No further action" }`; **no `guiltyCount`** (§4 notes) |
| Features (plan §6) | the door log (`ops_log_terminal`, `door_controller` seed rows, one flaggable seed anomaly, a live play row from the clone); E4 `card_cloned` (`cardOwner`) and `card_emulated` (`targetId`, `success`); E5 `item_unlocked.method` (lockpick vs key) and `door_unlocked.method`; E10 mixer `stateWrites.onMatched`; E7 log-filter record `onOpen` and `stateOverrides`; E7 forensic tab `onView` and block `showIf` (strict grammar and a bare name); a timed two-list tamper with `cancelOnGlobal`; the BLE-locked asset tracker as the recovery route; E12 port maps with two client sign-offs and `resultVar`; E13 `confirmText` / `consequencesLabel` / `rulesIntro`; next-step verdict nouns; final call with `requiresAll`; nudge on; light stakes; debrief notes |
| Cast | 4 suspects, 1 helper NPC (Sam Tully, not a suspect), 1 phone handler (HaX) |
| Rooms | 5 (a hub and four spokes, fixture C's shape) |
| Critical path | 19 interactions, 23 when the clean-up wins and Cole needs the tracker (§13.0); target play time 8 min |
| Combat | none: `"disableAttacks": true` |
| Prefixes | every id, global, task and trigger in this case starts `sc5_` or `t_sc5_` (the engine's own `deduction_*` globals excepted) |

## 2. Rooms, doors and placements

All rooms are 10x10 (floor x 1 to 8, y 2 to 8). The security desk is a hub with one door on each side, as fixture
C's lounge (`test_social_deduction_c/scenario.json.erb:224`); each spoke has one door back to it, so the engine
places every door.

| Room id | `type` | Size | `door_sign` | Lock | `connections` |
|---|---|---|---|---|---|
| `sc5_security` (start) | `room_security` | 10x10 | "Security desk" | none | `north: sc5_office`, `east: sc5_stores`, `west: sc5_cleanroom`, `south: sc5_comms` |
| `sc5_office` | `room_office` | 10x10 | "Office" | `"locked": true, "lockType": "rfid", "requires": ["sc5_visitor_card"]` | `south: sc5_security` |
| `sc5_stores` | `room_lw_records` | 10x10 | "Finance stores" | `"locked": true, "lockType": "rfid", "requires": ["sc5_guard_badge"]` | `west: sc5_security` |
| `sc5_cleanroom` | `room_lab` | 10x10 | "Clean room" | `"locked": true, "lockType": "rfid", "requires": ["sc5_guard_badge"]` | `east: sc5_security` |
| `sc5_comms` | `room_servers` | 10x10 | "Comms closet" | `"locked": true, "lockType": "key", "requires": "sc5_comms_lock", "keyPins": [40, 35, 50, 30], "difficulty": "easy"` | `north: sc5_security` |

`startRoom: "sc5_security"`, `startPosition: { "x": 4, "y": 7 }`.

The `door_sign` strings are what the door log prints in its WHERE column for a door row
(`lib/break_escape/ops_log_events.rb:101-107`), so "Finance stores" and "Clean room" are exact. No RFID lock sets
`acceptsUIDOnly`: a conversation clone of an EM4100 card is a full clone and passes a requires-only lock while the
cloner is held (`app/models/break_escape/game.rb:4527-4548`).

Placements:

| Room | Thing (id) | Position |
|---|---|---|
| security | Sam Tully `sc5_guard` | 3, 6 |
| security | Owen Brack `sc5_facilities` | 8, 3 |
| security | Rupert Dane `sc5_contractor` | 5, 6 |
| security | door log terminal `sc5_door_log` | 3, 4 |
| security | key safe `sc5_key_safe` | 8, 5 |
| security | case file `sc5_case_file` | 4, 4 |
| office | Iris Cole `sc5_finance` | 2, 7 |
| office | Nadia Ferro `sc5_tech` | 7, 7 |
| office | Cole's desk drawer `sc5_cole_drawer` | 1, 6 |
| office | Ferro's desk drawer `sc5_ferro_drawer` | 8, 6 |
| stores | money workstation `sc5_money_pc` | 4, 3 |
| clean room | asset tracker `sc5_asset_tracker` | 8, 5 |
| comms | network log terminal `sc5_net_log` | 2, 6 |
| comms | forensic platform `sc5_forensics` | 5, 6 |
| comms | Wi-Fi access list, desk 2F-11 `sc5_port_map_sc5_tech` | 2, 8 |
| comms | Wi-Fi access list, desk 2F-12 `sc5_port_map_sc5_facilities` | 4, 8 |
| comms | Wi-Fi access list, desk 2F-14 `sc5_port_map_sc5_finance` | 6, 8 |
| comms | Wi-Fi access list, desk 2F-15 `sc5_port_map_sc5_contractor` | 8, 8 |

Phone NPC HaX has no position.

Check (data agent; a check, not a decision): render each room once and confirm every listed tile is reachable and
clear of template furniture (`room_security` has items on x 1 and x 7 at y 4 to 7 and tables on y 2 to 3;
`room_office` has desks on x 0 to 3 and 6 to 8 at y 3 to 5; `room_lab` has benches on y 2 to 3;
`room_servers` has its rack row on y 2 to 3). A blocked tile moves to the nearest free floor tile **in the same
room**; record it in the handover. Run `python3 scripts/check_door_alignment.py` and
`python3 scripts/predict_door_sides.py` on the `.erb`. Take one screenshot of a port map on the stub to show where
the curved arc and its "NO SEGMENTATION" label sit (a look check only: the arc's clickability is proven in the code,
R1 round 5 answer 3).

### 2.1 Objects in full

`takeable` is `false` unless stated. **No object has `triggerOnInteract`** (every grant is a top-level trigger;
DL25 and DL26 quiet).

- **`sc5_door_log`**: `"type": "ops_log_terminal"`, `"name": "Door log"`, `"observations": "The door controller's log for the last week. Anything odd gets flagged here."`, `"minigameData": { "logSource": "door_controller", "anomaly": { "rowId": "s5" }, "flagActionLabel": "Flag the swipe that was refused", "flagActions": [], "completionActions": [ { "type": "set_global", "key": "sc5_doorlog_flagged", "value": true } ] }`. The grant comes from flagging (§6, `t_sc5_doorlog`), because an object with a minigame cannot grant from `triggerOnInteract` (DL26). `completionActions` is used, not `flagActions`, because the route tracer reads `completionActions` (§0.6 SR5-1); the route still declares its room. A wrong row shows "NOT THIS ONE" and writes nothing (`ops-log-minigame.js:472-487`).
- **`sc5_key_safe`**: `"type": "safe"`, `"name": "Key safe"`, `"locked": true, "lockType": "pin", "requires": "3816"`, `"observations": "The facilities key safe. A four-digit keypad."`, `"contents"`: **`sc5_comms_key`** `{ "type": "key", "name": "Comms closet key", "takeable": true, "opens_lock": "sc5_comms_lock", "keyPins": [40, 35, 50, 30], "observations": "Tag: COMMS 1." }` and **`sc5_drawer_key`** `{ "type": "key", "name": "Office desk key", "takeable": true, "opens_lock": "sc5_drawer_lock", "keyPins": [45, 30, 55, 35], "observations": "Tag: 2F DESKS (spare)." }`.
- **`sc5_cole_drawer`** and **`sc5_ferro_drawer`** (P-d: identical lock fields): `"type": "safe"`, `"sprite": "exec_desk_drawer1"`, `"name": "Desk drawer"`, `"locked": true, "lockType": "key", "requires": "sc5_drawer_lock", "keyPins": [45, 30, 55, 35], "difficulty": "easy"`, observations `"A locked desk drawer. The name plate reads I. Cole."` / `"... reads N. Ferro."`. Both are authored objects, so `item_unlocked` is emitted from the `scenarioData` branch with `method` (`unlock-system.js:1907-1915`; the plan's worry about the second emit at `:1928-1941` does not arise for an authored object). Contents:
  - Cole's: **`sc5_seed_card`** `{ "type": "notes", "name": "Wallet recovery card", "takeable": true, "readable": true, "text": "A crypto wallet recovery card, twelve words in Iris Cole's hand. Pencilled underneath: 'Lens money. Two payments in from the outside wallet, 20 and 24 Nov.'" }`.
  - Ferro's: **`sc5_ferro_receipts`** `{ "type": "notes", "name": "Marketplace receipts", "takeable": true, "readable": true, "text": "Marketplace receipts in Nadia Ferro's name: two lens adapters, returned unused. The refund went to her wallet on 26 Nov. It is the only payment into that wallet this month." }`.
- **`sc5_money_pc`**: `"type": "pc"`, `"name": "Payments workstation"`, `"interactionType": "blockchain_explorer"`, `"observations": "The finance team's workstation. Someone left a wallet tracer open."`, `"minigameData"`: the mixer board below (`mixer-match-board.js:12-21`, model `mixer-match-model.js:44-46`, `:68-71`).

```json
{ "mode": "mixer_match", "title": "Wallet tracer", "caseRef": "BW-ACCESS-REVIEW",
  "currency": "GBP", "slotLabel": "wallet",
  "mixer": { "name": "TumbleRun pool", "feePercent": 2, "minHoldHours": 2, "maxHoldHours": 48 },
  "deposits": [
    { "id": "dep_facilities", "label": "Outside wallet, payment 1", "wallet": "bc1q-outside-7Q", "amount": 5000, "time": "2026-11-20T21:00Z" },
    { "id": "dep_finance",    "label": "Outside wallet, payment 2", "wallet": "bc1q-outside-7Q", "amount": 3000, "time": "2026-11-24T19:30Z" },
    { "id": "dep_tech",       "label": "Marketplace refund",        "wallet": "bc1q-market-R2",  "amount": 1250, "time": "2026-11-26T10:00Z" },
    { "id": "dep_contractor", "label": "Agency weekend pay",        "wallet": "bc1q-agency-P5",  "amount": 2100, "time": "2026-11-27T06:00Z" } ],
  "withdrawals": [
    { "id": "w1", "slot": "Owen Brack",       "amount": 4900, "time": "2026-11-21T09:00Z" },
    { "id": "w2", "slot": "Unknown wallet 3F", "amount": 4410, "time": "2026-11-22T10:00Z" },
    { "id": "w3", "slot": "Iris Cole",        "amount": 2940, "time": "2026-11-25T08:15Z" },
    { "id": "w4", "slot": "Nadia Ferro",      "amount": 1225, "time": "2026-11-26T15:40Z" },
    { "id": "w5", "slot": "Rupert Dane",      "amount": 2058, "time": "2026-11-27T12:00Z" },
    { "id": "w6", "slot": "Unknown wallet 9C", "amount": 1960, "time": "2026-11-28T09:00Z" } ],
  "skipFinalTrace": true,
  "completionText": "Each deposit came out in one wallet. Whose wallet it was is now on the board.",
  "stateWrites": { "onMatched": {
    "dep_facilities": "sc5_mix_facilities", "dep_finance": "sc5_mix_finance",
    "dep_tech": "sc5_mix_tech", "dep_contractor": "sc5_mix_contractor" } } }
```

  Worked numbers (2 % fee, 2 to 48 h hold): 5000 → 4900 (12 h), 3000 → 2940 (12 h 45), 1250 → 1225 (5 h 40), 2100 →
  2058 (6 h). The decoys 4410 and 1960 are 98 % of 4500 and 2000, which no deposit carries, so each deposit has
  exactly one candidate and a wrong link writes nothing (`mixer-match-board.js:126-163`). No `onTraced` and no
  `required`: naming a single exit slot (`nameSlot`, `:165-183`) does not fit four exits, so the board is never
  "traced"; closing it is a normal exit (`:361-362`). The slot strings name suspects; DL32 does not read
  `minigameData`.
- **`sc5_asset_tracker`**: `"type": "safe"`, `"name": "Asset tracker"`, `"locked": true, "lockType": "ble"`, `"mac": "B4:7E:0A:11:44:71"`, `"uuids": ["180F"]`, `"allowedPins": ["4471"]`, `"maxPinAttempts": 10`, `"onPairSetGlobal": { "sc5_tracker_paired": true }`, `"observations": "Brightwater asset tracker, clean room. Service PIN 4471."`, `"contents"`: **`sc5_tracker_log`** `{ "type": "notes", "name": "Tracker log", "takeable": true, "readable": true, "text": "Personal devices heard by the clean-room tracker, last 7 days (Bluetooth and lab Wi-Fi, which reaches the office floor): Iris Cole's phone, Nadia Ferro's phone. Nothing seen for Owen Brack or Rupert Dane." }`. Pairing needs the start `ble_scanner` and opens the scanner pre-targeted (`unlock-system.js:1504-1534`); the server trusts the method (`game.rb:5299-5302`). `maxPinAttempts: 10` (SR5-3: attempts persist per device, `ble-scanner-minigame.js:217-233`, `:549-576`).
- **`sc5_net_log`**: `"type": "log_filter_terminal"`, `"name": "Network log"`, `"observations": "Sign-ins to the lab network, this morning."`, `"minigameData"` (`log-filter-minigame.js:191-212`; `logType: "vpn"` gives the columns TIMESTAMP, USER, IP, COUNTRY, MFA, RESULT, `:59-67`):

```json
{ "logType": "vpn", "title": "BRIGHTWATER // LAB NETWORK SIGN-INS",
  "instructionText": "Look up any account to see its devices. Flag the one row that is not a person.",
  "logEntries": [
    { "timestamp": "Fri 06:12", "user": "printer-2f", "ip": "10.20.4.77", "country": "UK", "mfa": "NO",  "result": "ACCEPT" },
    { "timestamp": "Fri 07:31", "user": "n.ferro",    "ip": "10.20.4.21", "country": "UK", "mfa": "YES", "result": "ACCEPT" },
    { "timestamp": "Fri 07:33", "user": "r.dane",     "ip": "10.20.3.15", "country": "UK", "mfa": "YES", "result": "ACCEPT" },
    { "timestamp": "Fri 07:40", "user": "o.brack",    "ip": "10.20.3.12", "country": "UK", "mfa": "YES", "result": "ACCEPT" },
    { "timestamp": "Fri 07:44", "user": "i.cole",     "ip": "10.20.4.38", "country": "UK", "mfa": "YES", "result": "ACCEPT" },
    { "timestamp": "Fri 07:46", "user": "s.tully",    "ip": "10.20.3.9",  "country": "UK", "mfa": "YES", "result": "ACCEPT" } ],
  "anomaly": { "user": "printer-2f", "ip": "10.20.4.77", "country": "UK", "mfa": "NO", "result": "ACCEPT", "timestamp": "Fri 06:12" },
  "threatIntel": { "ip": "10.20.4.77", "asn": "Brightwater internal", "type": "Lab printer, firmware update window", "location": "Clean room corridor", "lastFlagged": "never", "knownBad": false },
  "accountHistory": [
    { "account": "n.ferro", "fullName": "Nadia Ferro", "role": "Lab technician", "accessLevel": "LAB", "status": "ACTIVE",
      "lastLegitimateSession": "Thu 17:02, lab PC", "currentSession": "Lab PC, and a personal phone (not enrolled) on lab Wi-Fi",
      "onOpen": { "key": "sc5_netlog_tech" } },
    { "account": "o.brack", "fullName": "Owen Brack", "role": "Facilities lead", "accessLevel": "OFFICE", "status": "ACTIVE",
      "lastLegitimateSession": "Thu 18:20, office PC", "currentSession": "Office PC only. No other device seen",
      "onOpen": { "key": "sc5_netlog_facilities" } },
    { "account": "i.cole", "fullName": "Iris Cole", "role": "Finance officer", "accessLevel": "OFFICE", "status": "ACTIVE",
      "lastLegitimateSession": "Thu 16:45, office PC", "currentSession": "Office PC, and a personal phone (not enrolled) on lab Wi-Fi",
      "onOpen": { "key": "sc5_netlog_finance" } },
    { "account": "r.dane", "fullName": "Rupert Dane", "role": "Maintenance contractor", "contractor": "Yes", "accessLevel": "CONTRACTOR", "status": "ACTIVE",
      "lastLegitimateSession": "Thu 23:10, contractor laptop (enrolled)", "currentSession": "Contractor laptop only. No other device seen",
      "onOpen": { "key": "sc5_netlog_contractor" } } ],
  "flagActionLabel": "FLAG ROW",
  "flagConfirmTitle": "Flag this row?", "flagConfirmBody": "The printer signs in without MFA during its firmware window. Flag it for Brightwater's IT team?",
  "flagRejectedBody": "That's a person signing in with MFA. Nothing odd there.",
  "completeBanner": "Printer row flagged for Brightwater IT.",
  "completionActions": [ { "type": "set_global", "key": "sc5_netlog_flagged", "value": true } ],
  "stateOverrides": [
    { "whenGlobal": "deduction_faded_sc5_finance_device", "whenValue": true, "matchEntry": { "user": "i.cole" },
      "setFields": { "user": "[purged]", "ip": "[purged]", "result": "PURGED" } },
    { "whenGlobal": "deduction_faded_sc5_contractor_device", "whenValue": true, "matchEntry": { "user": "r.dane" },
      "setFields": { "user": "[purged]", "ip": "[purged]", "result": "PURGED" } } ] }
```

  A purged row no longer matches `i.cole` / `r.dane`, so its account record cannot open and its `onOpen` never
  fires (`log-filter-minigame.js:926-941`, `:943-955`): that is the faded variant (P-k). The overrides apply when
  the log opens (`:266-282`); a log already open at the purge keeps its rows until reopened (harmless: its
  triggers' fade conditions still refuse). Tully's own row has no account record and grants nothing.
- **`sc5_forensics`**: `"type": "forensic_data_platform"`, `"name": "Forensic platform"`, `"observations": "SAFETYNET's forensic platform, plugged into the comms closet's mirror port."`, `"minigameData"` (`forensic-data-platform-minigame.js:84-112`, `:186-203`, `:311-317`):

```json
{ "title": "SAFETYNET // FORENSIC PLATFORM", "caseRef": "BW-ACCESS-REVIEW",
  "reviewedVar": "sc5_fdp_reviewed", "confirmedVar": "sc5_fdp_confirmed", "confirmGateTab": "wifi",
  "confirmLabel": "NOTE FOR THE REVIEW", "confirmHint": "Open the Wi-Fi tab first.",
  "confirmReadyHint": "Noted. The board has what the tab showed.", "confirmSuccessText": "Noted for the review.",
  "tabs": [
    { "id": "overview", "label": "OVERVIEW", "heading": "Lab network capture",
      "blocks": [
        { "type": "p", "html": "A copy of the lab network's traffic, taken from the mirror port this morning." },
        { "type": "p", "showIf": "sc5_cleanup_go", "html": "Brightwater's scheduled clean-up job ran this morning." } ] },
    { "id": "wifi", "label": "WI-FI ASSOCIATIONS", "heading": "Personal devices on lab Wi-Fi, last 7 days",
      "onView": "sc5_wifi_viewed",
      "blocks": [
        { "type": "p", "html": "Office PCs are on the wired LAN and do not show here. Each row is one member of staff." },
        { "type": "log-table", "columns": ["Staff member", "Personal devices on lab Wi-Fi", "Days seen"],
          "rows": [ { "cells": ["Nadia Ferro", "Phone (not enrolled)", "7 of 7"] },
                    { "cells": ["Owen Brack", "None", "0 of 7"] } ] },
        { "type": "log-table", "showIf": "!globalVars.deduction_faded_sc5_finance_device && !globalVars.deduction_faded_sc5_contractor_device",
          "columns": ["Staff member", "Personal devices on lab Wi-Fi", "Days seen"],
          "rows": [ { "cells": ["Iris Cole", "Phone (not enrolled)", "7 of 7"], "highlight": true },
                    { "cells": ["Rupert Dane", "None", "0 of 7"] } ] },
        { "type": "callout", "style": "evidence-gap", "showIf": "globalVars.deduction_faded_sc5_finance_device || globalVars.deduction_faded_sc5_contractor_device",
          "title": "Purged by scheduled clean-up", "html": "Two staff rows were deleted by the clean-up job. The capture cannot bring them back." } ] } ] }
```

  The data agent copies `callout`'s `title` / `html` keys from `_renderCallout` (`:165-185`); if the keys differ,
  the agent uses the renderer's keys with the same text and records it. The overview's bare-name `showIf` is the
  back-compat proof (`:186-194`). `reviewedVar` and `confirmedVar` are case-local names so the defaults
  (`fdp_reviewed`, `forensic_chain_verified`) are not written; neither is read by a trigger.
- **The four port maps** `sc5_port_map_<s>` (`<s>` ∈ `sc5_tech`, `sc5_facilities`, `sc5_finance`,
  `sc5_contractor`; desk numbers 2F-11, 2F-12, 2F-14, 2F-15; names Nadia Ferro, Owen Brack, Iris Cole, Rupert
  Dane): `"type": "network-segmentation-map"`, `"name": "Wi-Fi access list, desk 2F-<nn>"`, `"observations": "The lab Wi-Fi access list for the person at desk 2F-<nn>."` (R1 M5: the rule is "<Name>'s unenrolled devices are allowed onto the lab Wi-Fi", the zone `legacy` is "<Name>'s own devices", the button BLOCK DEVICES; ids, vars and keys unchanged), `"minigameData"` = the plan's template (§6 "The port map template", every key as written there, `"connectionType": "curved"`, `"fromSlot": "legacy"`, `"toSlot": "clinical"`) with `"auth": { "itsecVar": "sc5_hax_signoff", "clinicalVar": "sc5_client_signoff", "resultVar": "sc5_isolation_authorised", "itsecLabel": "Brightwater IT security (on call)", "clinicalLabel": "Brightwater site manager", "claimRef": "the signed test scope" }`. Object names and observations carry the desk number only (DL32); the map's `title`, zones and texts name the person.

Start inventory (top level, `startItemsInInventory`):
`{ "type": "phone", "name": "Your phone", "takeable": true, "phoneId": "player_phone", "npcIds": ["sc5_hax"], "observations": "HaX is on speed dial." }`;
`{ "type": "keycard", "id": "sc5_visitor_card", "name": "Visitor keycard", "takeable": true, "card_id": "sc5_visitor_card", "rfid_protocol": "EM4100", "observations": "Brightwater visitor pass. Office floor only." }`;
`{ "type": "rfid_cloner", "id": "sc5_cloner", "name": "RFID cloner", "sprite": "rfid_cloner", "takeable": true, "saved_cards": [] }`;
`{ "type": "lockpick", "name": "Lockpick set", "takeable": true, "observations": "Part of the kit. Forcing a lock is outside this test's scope." }`;
`{ "type": "ble_scanner", "name": "BLE scanner", "takeable": true, "observations": "Lists and pairs Bluetooth devices." }`.

**`logSources`** (top level; `test_ops_logs/scenario.json.erb:12-38`):

```json
"logSources": { "door_controller": { "title": "Door controller", "events": ["badge_swipe"],
  "seedRows": [
    { "id": "s1", "at": "Thu 08:05", "event": "badge_swipe", "as": "sc5_tech",       "where": { "kind": "door", "id": "sc5_cleanroom" }, "result": "ok" },
    { "id": "s2", "at": "Thu 09:20", "event": "badge_swipe", "as": "sc5_finance",    "where": { "kind": "door", "id": "sc5_cleanroom" }, "result": "ok" },
    { "id": "s3", "at": "Thu 12:10", "event": "badge_swipe", "as": "sc5_contractor", "where": { "kind": "door", "id": "sc5_stores" },    "result": "ok" },
    { "id": "s4", "at": "Thu 21:15", "event": "badge_swipe", "as": "sc5_facilities", "where": { "kind": "door", "id": "sc5_cleanroom" }, "result": "ok" },
        { "id": "s6", "at": "Thu 23:05", "event": "badge_swipe", "as": "sc5_contractor", "where": { "kind": "door", "id": "sc5_cleanroom" }, "result": "ok" },
    { "id": "s5", "at": "Fri 02:14", "event": "badge_swipe", "as": "sc5_cleaner",    "where": { "kind": "door", "id": "sc5_cleanroom" }, "result": "denied" } ] } }
```

`"gameClock": { "start": "Fri 07:50", "rate": 1 }` (`game-clock.js:32-57`): play rows are stamped Friday and are
listed after the seeds (`ops_log.rb:393-397`). A seed `as` that is an NPC id prints the NPC's name
(`ops_log.rb:463-468`); `s5` names the hidden NPC `sc5_cleaner` ("Night cleaner"). The anomaly is seed `s5` (SR2-4): since R1 M1 it is the one **refused** swipe, listed last because seed rows must ascend in time (id kept). The emulated swipe
at the stores writes the play row "Sam Tully — Finance stores": exactly one NPC holds `sc5_guard_badge`, so the row's
AS is Tully (`game.rb:4669-4683`). Only the unlock writes a row (`games_controller.rb:1254-1256`, `:1341`), so the
first swipe at each door writes one and a swipe at an open door writes none. The office's visitor-card swipe also
writes a row ("Visitor keycard — Office": no NPC holds that card).

## 3. NPC records

Every person NPC has `npcType: "person"`, `spriteSheet`, `spriteTalk: "assets/characters/<sheet>_talk.png"`,
`spriteVisemes: "assets/characters/<sheet>_visemes.png"` (all five checked present), `storyPath:
"scenarios/showcase_deduction_kit/ink/<id>.json"`, `currentKnot: "start"`. No `voice` records (TTS later).

| Id | `displayName` | `social.people` role | Room | `spriteSheet` |
|---|---|---|---|---|
| `sc5_tech` | Nadia Ferro | Lab technician | office | `sofia_marchetti` |
| `sc5_facilities` | Owen Brack | Facilities lead | security | `gareth_fairbairn` |
| `sc5_finance` | Iris Cole | Finance officer | office | `fiona_hartley` |
| `sc5_contractor` | Rupert Dane | Maintenance contractor | security | `kieran_doyle` |
| `sc5_guard` | Sam Tully | Night guard (not a suspect) | security | `ray_hollis` |
| `sc5_hax` | HaX | SAFETYNET handler | phone | avatar only |

- **`sc5_guard`** also has `"rfidCard": { "name": "Night guard badge", "card_id": "sc5_guard_badge", "rfid_protocol": "EM4100" }` (`chat-helpers.js:420-441`; `test_clone_left_card/scenario.json.erb:84-89`). No suspect has an `rfidCard` (one holder, so the play row names Tully).
- **`sc5_hax`**: `"npcType": "phone"`, `"displayName": "HaX"`, `"avatar": "assets/characters/agent_hax_v2_headshot.png"`, `"phoneId": "player_phone"`, `"storyPath": "scenarios/showcase_deduction_kit/ink/sc5_hax.json"`, `"currentKnot": "start"`, `"timedConversation": { "delay": 20000, "targetKnot": "first_call", "waitForEvent": "game_loaded", "skipIfGlobal": "sc5_hax_briefed", "setGlobalOnStart": "sc5_hax_briefed" }`. No `spriteSheet`.
- **`social.characters`**: none. No NPC has an influence block (P-a: none do; no witness, so DL6's witness budget does not apply).
- No NPC `eventMappings`.

Top level: `"player": { "id": "player", "displayName": "Tester", "spriteSheet": "female_hacker_hood_v2" }`;
`"narrator": { "id": "narrator", "skipTextValidation": true, "voice": { "name": "Algenib", "style": "Calm British narrator, an early-morning office.", "language": "en-GB" } }`;
`"show_scenario_brief": "once"`; `"disableAttacks": true`; `startItemsInInventory` as §2.1.

## 4. The `social.deduction` block

Key order as fixture B. Every `text` and `label` here is final.

```json
"deduction": {
  "title": "Access Review",
  "verdictNoun": { "guilty": "Refer for interview", "clear": "No further action" },
  "suspects": ["sc5_tech", "sc5_facilities", "sc5_finance", "sc5_contractor"],
  "slots": [
    { "id": "badge",  "label": "Clean room after hours",        "perSuspect": "exactlyOne" },
    { "id": "money",  "label": "Paid from the outside wallet",  "perSuspect": "exactlyOne" },
    { "id": "device", "label": "Own device on the lab network", "perSuspect": "exactlyOne" }
  ],
  "clues": {
    "after_hours": { "slot": "badge",  "label": "in the clean room after hours",  "count": 2, "clause": "went into the clean room after hours" },
    "in_hours":    { "slot": "badge",  "label": "clean room in hours only",       "count": 2 },
    "paid":        { "slot": "money",  "label": "paid from the outside wallet",   "count": 2, "clause": "was paid from the outside wallet" },
    "not_paid":    { "slot": "money",  "label": "no outside payment",             "count": 2 },
    "own_device":  { "slot": "device", "label": "own device on the lab network",  "count": 2, "clause": "had their own device on the lab network" },
    "no_device":   { "slot": "device", "label": "no own device seen",             "count": 2 }
  },
  "profiles": [
    {
      "id": "access",
      "label": "Access",
      "text": "Someone who went into the clean room after hours and was paid from the outside wallet.",
      "parts": { "join": "all", "items": ["went into the clean room after hours", "was paid from the outside wallet"] },
      "rule": { "all": [ { "has": "after_hours" }, { "has": "paid" } ] }
    },
    {
      "id": "exfiltration",
      "label": "Exfiltration",
      "text": "Someone who was paid from the outside wallet and had their own device on the lab network.",
      "parts": { "join": "all", "items": ["was paid from the outside wallet", "had their own device on the lab network"] },
      "rule": { "all": [ { "has": "paid" }, { "has": "own_device" } ] }
    }
  ],
  "solution": { "sc5_tech": null, "sc5_facilities": "access", "sc5_finance": "exfiltration", "sc5_contractor": null },
  "brief": { "source": "scenario_brief" },
  "verdicts": {
    "allowed": ["final"],
    "when": "final",
    "reveal": "end",
    "finalCall": { "requiresAll": true }
  },
  "stakes": {
    "rigidity": "light",
    "disclosure": "brief",
    "briefText": "Anyone you refer will be interviewed. Anyone you don't is cleared.",
    "onRightGuilty": [ { "type": "set_global", "key": "sc5_referral_right", "value": true } ],
    "onWrongGuilty": [ { "type": "set_global", "key": "sc5_referral_wrong", "value": true } ],
    "onMissedGuilty": [ { "type": "set_global", "key": "sc5_referral_missed", "value": true } ],
    "onRightClear": [],
    "solvedTask": "sc5_case_solved",
    "onClose": [
      { "type": "complete_task", "taskId": "sc5_case_closed" },
      { "type": "set_global", "key": "sc5_review_sent", "value": true }
    ]
  },
  "closeHint": "Every name is marked. Submit the review on the case file at the security desk.",
  "closeRoute": "How this case closes: submit the review on the case file at the security desk. Mark every name; anyone you mark No further action is cleared.",
  "nudge": true,
  "strings": {
    "finalConfirm": "This sends the review to Brightwater. Everyone you mark Refer for interview will be interviewed. Everyone else is cleared.",
    "noBlameAllRight": "Every call matched what the evidence supported."
  },
  "debrief": {
    "closingLine": "An access log records a card, not a person: your clone put Sam Tully in the stores while he sat at the desk. The money and the devices could be followed, one payment and one phone at a time. A profile match supported two interviews. It found no one guilty.",
    "notes": [
      { "suspect": "sc5_tech",       "condition": "globalVars.deduction_outcome_sc5_tech === 'wrong_guilty'",       "text": "Nadia Ferro's phone was on the lab network, but her only payment was a marketplace refund, and she went into the clean room only in working hours." },
      { "suspect": "sc5_contractor", "condition": "globalVars.deduction_outcome_sc5_contractor === 'wrong_guilty'", "text": "Rupert Dane was in the clean room late, but the money he received was agency pay, and no phone of his was seen." },
      { "suspect": "sc5_finance",    "condition": "globalVars.sc5_forced_cole_drawer",  "text": "You picked Iris Cole's desk drawer. Forcing a lock was outside the signed scope, and it spoils the chain of custody for what was inside." },
      { "suspect": "sc5_tech",       "condition": "globalVars.sc5_forced_ferro_drawer", "text": "You picked Nadia Ferro's desk drawer. Forcing a lock was outside the signed scope, and it spoils the chain of custody for what was inside." },
      { "suspect": "sc5_tech",       "condition": "globalVars.sc5_port_sc5_tech && !globalVars.sc5_isolation_authorised",             "text": "You cut a port without the client's two sign-offs: outside the scope. (Nadia Ferro's desk.)" },
      { "suspect": "sc5_facilities", "condition": "globalVars.sc5_port_sc5_facilities && !globalVars.sc5_isolation_authorised",       "text": "You cut a port without the client's two sign-offs: outside the scope. (Owen Brack's desk.)" },
      { "suspect": "sc5_finance",    "condition": "globalVars.sc5_port_sc5_finance && !globalVars.sc5_isolation_authorised",          "text": "You cut a port without the client's two sign-offs: outside the scope. (Iris Cole's desk.)" },
      { "suspect": "sc5_contractor", "condition": "globalVars.sc5_port_sc5_contractor && !globalVars.sc5_isolation_authorised",       "text": "You cut a port without the client's two sign-offs: outside the scope. (Rupert Dane's desk.)" }
    ]
  }
}
```

Notes for the data agent:
- **No `guiltyCount`.** The brief says "buying help from inside", no number (DL10: without `guiltyCount` the brief
  must not say or imply one). A referral review must not tell the reviewer how many to refer; it is the lesson.
- No `scoreLine` (DL9(g) ties it to `scoring: "tasks"`; this case scores `completion`, as fixture B). No `retry`,
  `onEarn`, `favours`, `markedLabel`, `escalation`, `tamperText`, `commandBoard`, `allowEarly`; no `condition` on any
  stakes action (DL34 quiet); no end-game room (DL35 quiet).
- `strings`: two overrides, both in `OVERRIDABLE_KEYS` (`deduction-strings.js:14-17`). The plan's "Submit the review"
  button text is not overridable (`makeCall` is fixed), so the words live in `closeHint`, `closeRoute` and
  `finalConfirm` (§15).
- Debrief notes need a `suspect` (DL14, `scripts/validate_social/deduction.rb:1205-1220`), so each forced-entry and
  port note hangs on the person whose drawer or desk it was. The plan's clone note (`sc5_stores_by_clone`) has no
  person to hang on: it moves to the closing line and to Tully's and HaX's lines (§15).
- `social.people`: the six records of §3 in that order. `social.intelFacts`: §5.

## 5. Cells and routes

Fact id = `<suspect id>_<slot>` (P-i). Each fact has `text`, `label`, `subject`, `source` and
`deduction: { suspect, clue, routes }`. Every `object`, `trigger` and `timer` route has `place` (DL18). **R** marks a
route that declares `room` (a trigger on a global; §0.6 SR5-1). **C** marks `closedBy:
"deduction_faded_<that cell>"`.

| Fact id | Clue | `label` | `text` | `source` | Routes |
|---|---|---|---|---|---|
| `sc5_tech_badge` | `in_hours` | Ferro: clean room in hours only | The door log shows Nadia Ferro into the clean room only in working hours. | `sc5_door_log` | trigger `t_sc5_doorlog` **R** `sc5_security`, "the door log at the security desk" |
| `sc5_facilities_badge` | `after_hours` | Brack: clean room after hours | The door log shows Owen Brack's card into the clean room at 21:15. | `sc5_door_log` | same |
| `sc5_finance_badge` | `in_hours` | Cole: clean room in hours only | The door log shows Iris Cole into the clean room only in working hours. | `sc5_door_log` | same |
| `sc5_contractor_badge` | `after_hours` | Dane: clean room after hours | The door log shows Rupert Dane's card into the clean room at 23:05. | `sc5_door_log` | same |
| `sc5_tech_money` | `not_paid` | Ferro: no outside payment | Nadia Ferro's only payment in was a marketplace refund. | `sc5_money_pc` | trigger `t_sc5_mix_tech` **R** `sc5_stores`, "the wallet tracer in the finance stores"; trigger `t_sc5_ferro_receipts` (office, in `sc5_ferro_drawer`), "the receipts in a desk drawer" |
| `sc5_facilities_money` | `paid` | Brack: paid from the outside wallet | The outside wallet's first payment came out in Owen Brack's wallet. | `sc5_money_pc` | trigger `t_sc5_mix_facilities` **R** `sc5_stores`, "the wallet tracer in the finance stores" |
| `sc5_finance_money` | `paid` | Cole: paid from the outside wallet | The outside wallet's second payment came out in Iris Cole's wallet. | `sc5_money_pc` | trigger `t_sc5_mix_finance` **R** `sc5_stores`, same place; trigger `t_sc5_seed_card` (office, in `sc5_cole_drawer`), "the recovery card in a desk drawer" |
| `sc5_contractor_money` | `not_paid` | Dane: no outside payment | The money in Rupert Dane's wallet was agency pay. | `sc5_money_pc` | trigger `t_sc5_mix_contractor` **R** `sc5_stores`, same place |
| `sc5_tech_device` | `own_device` | Ferro: own phone on the lab network | Nadia Ferro's personal phone is on the lab Wi-Fi every day. | `sc5_forensics` | trigger `t_sc5_wifi_all` **R** `sc5_comms`, "the Wi-Fi tab on the forensic platform"; trigger `t_sc5_wifi_part` **R** `sc5_comms`, same place; trigger `t_sc5_net_tech` **R** `sc5_comms`, "the network log in the comms closet"; trigger `t_sc5_tracker_log` (clean room, in `sc5_asset_tracker`), "the asset tracker's log" |
| `sc5_facilities_device` | `no_device` | Brack: no own device seen | No personal device of Owen Brack's was seen on the lab network. | `sc5_forensics` | `t_sc5_wifi_all` **R**; `t_sc5_wifi_part` **R**; `t_sc5_net_facilities` **R** `sc5_comms`; `t_sc5_tracker_log` (as Ferro's) |
| `sc5_finance_device` | `own_device` | Cole: own phone on the lab network | Iris Cole's personal phone is on the lab Wi-Fi every day. | `sc5_forensics` | `t_sc5_wifi_all` **R C**; `t_sc5_net_finance` **R C**; `t_sc5_tracker_log` (recovery: no `closedBy`) |
| `sc5_contractor_device` | `no_device` | Dane: no own device seen | No personal device of Rupert Dane's was seen on the lab network. | `sc5_forensics` | `t_sc5_wifi_all` **R C**; `t_sc5_net_contractor` **R C**; `t_sc5_tracker_log` (recovery: no `closedBy`) |

Route JSON shapes: `{ "via": "trigger", "id": "t_sc5_mix_finance", "room": "sc5_stores", "place": "the wallet tracer in the finance stores" }`;
`{ "via": "trigger", "id": "t_sc5_net_finance", "room": "sc5_comms", "place": "the network log in the comms closet", "closedBy": "deduction_faded_sc5_finance_device" }`;
`{ "via": "trigger", "id": "t_sc5_seed_card", "place": "the recovery card in a desk drawer" }` (a pickup trigger is
placed through its `where.itemId`, `deduction_routes.rb:220-229`). Declared-room routes: **18 route entries over 11 triggers** (door log
1 trigger × 4 cells, mixer 4, network log 4, forensic `t_sc5_wifi_all` × 4 and `t_sc5_wifi_part` × 2; the plan's
"ten" counted triggers and left out the door log, which this sheet routes through a global, §15). Every one gets the bridge's on-board assert (§13).

`sc5_tech_device` and `sc5_facilities_device` are in no tamper list: no `closedBy`, and their `t_sc5_wifi_all`
route needs none. `sc5_finance_device` and `sc5_contractor_device` are fadable: every non-recovery route has
**C**, and `deduction_faded_sc5_finance_device` / `deduction_faded_sc5_contractor_device` are declared `false`
(SR5-5).

**DL32 shipped-text rule.** No object name or observation, NPC item name, trigger or timer message, closing card
or credits line names a suspect (first name, surname or id). Initials on the drawer name plates ("I. Cole",
"N. Ferro") and desk numbers on the Wi-Fi access lists are fine. Suspect names appear only in note `text`, the
mixer, log-filter, forensic and port-map `minigameData`, fact texts and debrief notes (as SC1's do).

## 6. Triggers and timers

Payload keys (each checked): `global_variable_changed:<g>` carries `value`; `item_picked_up:<type>` carries `itemId`
(`interactions.js:2181-2187`, `container-minigame.js:2578`); `card_cloned` carries `cardOwner` (the clone source's
`npc_id`, `rfid-minigame.js:569-575`); `card_emulated` carries `cardId`, `targetId` (the door's `connectedRoom`,
`:317-320`) and `success` (`:493-500`); `item_unlocked` carries `itemId` and `method` (`unlock-system.js:1907-1915`);
`door_unlocked` carries `connectedRoom` and `method` (`:1879-1885`). `once` is the default (true) everywhere. A
trigger whose condition fails is not used up (`scenario-triggers.js:110-116`). Conditions use the strict grammar
(`utils/global-condition.js`: `!`, `===`, `&&` over `||`, no parentheses).

| Id | `on` | `where` | `condition` | Actions |
|---|---|---|---|---|
| `t_sc5_doorlog` | `global_variable_changed:sc5_doorlog_flagged` | `{ "value": true }` | none | `grant_facts` the four `*_badge` cells, place "the door log at the security desk" (one batch) |
| `t_sc5_cloned` | `card_cloned` | `{ "cardOwner": "sc5_guard" }` | none | `set_global sc5_cloned_guard true` |
| `t_sc5_stores_clone` | `card_emulated` | `{ "cardId": "sc5_guard_badge", "targetId": "sc5_stores", "success": true }` | none | `set_global sc5_stores_by_clone true` (story only; Tully's and HaX's lines read it) |
| `t_sc5_forced_cole` | `item_unlocked` | `{ "itemId": "sc5_cole_drawer", "method": "lockpick" }` | none | `set_global sc5_forced_entry true`; `set_global sc5_forced_cole_drawer true`; `hint`, title "Out of scope", message "You forced a desk drawer. That is outside the signed scope, and it spoils the chain of custody for what is inside." |
| `t_sc5_forced_ferro` | `item_unlocked` | `{ "itemId": "sc5_ferro_drawer", "method": "lockpick" }` | none | as above with `sc5_forced_ferro_drawer`; the same hint |
| `t_sc5_forced_comms` | `door_unlocked` | `{ "connectedRoom": "sc5_comms", "method": "lockpick" }` | none | `set_global sc5_forced_entry true`; `hint`, title "Out of scope", message "You picked the comms closet door. The key safe was in scope; forcing a lock is not." |
| `t_sc5_seed_card` | `item_picked_up:notes` | `{ "itemId": "sc5_seed_card" }` | none | `grant_facts ["sc5_finance_money"]`, place "the recovery card in a desk drawer" |
| `t_sc5_ferro_receipts` | `item_picked_up:notes` | `{ "itemId": "sc5_ferro_receipts" }` | none | `grant_facts ["sc5_tech_money"]`, place "the receipts in a desk drawer" |
| `t_sc5_mix_tech` | `global_variable_changed:sc5_mix_tech` | `{ "value": true }` | none | `grant_facts ["sc5_tech_money"]`, place "the wallet tracer in the finance stores" |
| `t_sc5_mix_facilities` | `global_variable_changed:sc5_mix_facilities` | `{ "value": true }` | none | `grant_facts ["sc5_facilities_money"]`, same place |
| `t_sc5_mix_finance` | `global_variable_changed:sc5_mix_finance` | `{ "value": true }` | none | `grant_facts ["sc5_finance_money"]`, same place |
| `t_sc5_mix_contractor` | `global_variable_changed:sc5_mix_contractor` | `{ "value": true }` | none | `grant_facts ["sc5_contractor_money"]`, same place |
| `t_sc5_net_tech` | `global_variable_changed:sc5_netlog_tech` | `{ "value": true }` | none | `grant_facts ["sc5_tech_device"]`, place "the network log in the comms closet" |
| `t_sc5_net_facilities` | `global_variable_changed:sc5_netlog_facilities` | `{ "value": true }` | none | `grant_facts ["sc5_facilities_device"]`, same place |
| `t_sc5_net_finance` | `global_variable_changed:sc5_netlog_finance` | `{ "value": true }` | `!globalVars.deduction_faded_sc5_finance_device` | `grant_facts ["sc5_finance_device"]`, same place |
| `t_sc5_net_contractor` | `global_variable_changed:sc5_netlog_contractor` | `{ "value": true }` | `!globalVars.deduction_faded_sc5_contractor_device` | `grant_facts ["sc5_contractor_device"]`, same place |
| `t_sc5_wifi_all` | `global_variable_changed:sc5_wifi_viewed` | `{ "value": true }` | `!globalVars.deduction_faded_sc5_finance_device && !globalVars.deduction_faded_sc5_contractor_device` | `grant_facts` the four `*_device` cells, place "the Wi-Fi tab on the forensic platform" (one batch) |
| `t_sc5_wifi_part` | `global_variable_changed:sc5_wifi_viewed` | `{ "value": true }` | `globalVars.deduction_faded_sc5_finance_device \|\| globalVars.deduction_faded_sc5_contractor_device` | `grant_facts ["sc5_tech_device", "sc5_facilities_device"]`, same place |
| `t_sc5_cleanup` | `global_variable_changed:sc5_cleanup_go` | `{ "value": true }` | `!globalVars.deduction_closed` | `deduction_tamper { "facts": ["sc5_finance_device", "sc5_contractor_device"], "text": "A scheduled job just purged a day of network logs.", "emptyText": "The clean-up ran. You'd already read the logs." }`; then `deduction_tamper { "facts": ["sc5_contractor_device", "sc5_finance_device"], "text": "Two devices' rows are gone." }` |
| `t_sc5_tracker_log` | `item_picked_up:notes` | `{ "itemId": "sc5_tracker_log" }` | none | `grant_facts` the four `*_device` cells, place "the asset tracker's log" (one batch; the recovery route: no condition, no `closedBy`) |

`t_sc5_wifi_all` and `t_sc5_wifi_part` are exclusive and exhaustive, and each is used up only when its condition
passes. Each DL7(c) closing term matches its `closedBy` (`deduction.rb:1730-1741`). The two tamper actions run in
order in one trigger, each fading the first listed cell neither held nor faded (`deduction-runtime.js:963-985`;
plan §6 "The clean-up, worked by hand": nothing held → A fades Cole's, B fades Dane's). The plan's §6 notes the
forensic tab re-writes `sc5_wifi_viewed` on every view (`forensic-data-platform-minigame.js:311-317`); both triggers
are `once`, and a failed condition does not use one up, so the order "view, purge, view" still lands Ferro's and
Brack's cells from the first view and nothing more.

`timers` (fixture D's pattern, `test_social_deduction_d/scenario.json.erb:540-562`):

```json
"timers": [
  { "id": "sc5_cleanup_warn", "delayMs": 300000, "cancelOnGlobal": "deduction_closed",
    "actions": [ { "type": "hint", "title": "Comms closet", "message": "Brightwater's scheduled log clean-up runs in about a minute." } ] },
  { "id": "sc5_cleanup_timer", "delayMs": 360000, "cancelOnGlobal": "deduction_closed",
    "actions": [ { "type": "set_global", "key": "sc5_cleanup_go", "value": true } ] }
]
```

Timers count game time from the clock start (`scenario-timer-dispatcher.js:226-241`) and are cancelled when the
named global turns true, including at load if it already is (`:78-81`, `:134-141`).

## 7. Declared globals (`globalVariables`)

- Intel (12, `false`): `se_intel_<fact>` for each fact of §5.
- Case, server-written: `deduction_closed` false; `deduction_verdict_<s>` "" ×4; `deduction_outcome_<s>` "" ×4;
  `deduction_decidable_<s>` false ×4 (HaX's nudge lines); `deduction_solved` false; `deduction_wrong_calls` 0;
  `deduction_missed` 0. (`<s>` ∈ `sc5_tech`, `sc5_facilities`, `sc5_finance`, `sc5_contractor`.)
- Fades: `deduction_faded_sc5_finance_device` false; `deduction_faded_sc5_contractor_device` false.
- Kit and sources: `sc5_doorlog_flagged`, `sc5_cloned_guard`, `sc5_stores_by_clone`, `sc5_forced_entry`,
  `sc5_forced_cole_drawer`, `sc5_forced_ferro_drawer`, `sc5_mix_tech`, `sc5_mix_facilities`, `sc5_mix_finance`,
  `sc5_mix_contractor`, `sc5_netlog_tech`, `sc5_netlog_facilities`, `sc5_netlog_finance`, `sc5_netlog_contractor`,
  `sc5_netlog_flagged`, `sc5_wifi_viewed`, `sc5_fdp_reviewed`, `sc5_fdp_confirmed`, `sc5_cleanup_go`,
  `sc5_tracker_paired` (all false; read by the credits line "The asset tracker's own log filled the gap the clean-up left.", R1 m7). R1 m11 adds `sc5_port_unauth_<s>` ×4 (sticky, set by `t_sc5_port_unauth_<s>` when `sc5_port_<s>` turns true without `sc5_isolation_authorised`; the unauthorised-block debrief notes read it).
- Ports: `sc5_port_sc5_tech`, `sc5_port_sc5_facilities`, `sc5_port_sc5_finance`, `sc5_port_sc5_contractor`;
  `sc5_port_rules_sc5_tech`, `_sc5_facilities`, `_sc5_finance`, `_sc5_contractor`; `sc5_hax_signoff`,
  `sc5_client_signoff`, `sc5_isolation_authorised` (all false).
- Story: `sc5_hax_briefed`, `sc5_scope_shown`, `sc5_review_sent` (written only by `onClose`, DL33),
  `sc5_referral_right`, `sc5_referral_wrong`, `sc5_referral_missed` (all false).
- No witness globals (no influence block).

## 8. The board object

One board: **`sc5_case_file`** (security desk), `"type": "case-file"`, `"name": "Case file"`, `"observations":
"The access review. Submit it here when every name is marked."`, `"minigameData": { "mode": "deduction",
"allowSubmit": true }`, no top-level `mode` (DL20b, `deduction.rb:332-346`). It is the only final-call route. HaX's
ink opens the same board for viewing with `#trigger_minigame:case-file|mode=deduction` (never `allowSubmit`). The
final call is enabled once every suspect is marked (`finalCall.requiresAll`).

## 9. Objectives, credits and ending

```json
{ "aimId": "sc5_review", "title": "Access Review",
  "description": "Work out who the evidence supports referring for interview, then submit the review on the case file.",
  "status": "active", "order": 0, "missionConclusion": true, "concludeRequires": {},
  "conclusionScreen": { "type": "success", "title": "Review sent", "body": "Brightwater has your review. The debrief has the details." },
  "tasks": [
    { "taskId": "sc5_case_solved", "title": "Refer only those the evidence supports", "type": "manual", "status": "active" },
    { "taskId": "sc5_case_closed", "title": "Submit the review", "type": "manual", "status": "active" } ] }
```

Finish concludes in the ordinary way (no §0.4 pattern). A light case may end on a `success` screen (DL9(e) binds
only strict cases). `onClose` sets `sc5_review_sent`; the music event keys on it, so `finishEnds` is true
(`deduction_case.rb:732-737`) and Finish asks the engine's ending question only if an optional task is open (there
is none).

`creditsOverlay: { "ticker": ["REVIEW SENT", "BRIGHTWATER OPTICS"] }`.

`music.events` (one entry, fixture D's shape): `"trigger": "global_variable_changed:sc5_review_sent"`, no condition,
`"playlist": "victory"`, `"outcome": "contained"`, `autoStop`, `disableClose`, `fade` true, `"headerText": "REVIEW
SENT"`, `closingCard.lines`: "The interviews are booked for Monday." / "The lens design stays where it belongs."
`credits`: `{ "text": "ACCESS REVIEW", "style": "title" }`, `{ "text": "REVIEW SENT", "style": "subtitle" }`,
`{ "text": "" }`, `{ "text": "Every call matched the evidence.", "condition": "globalVars.deduction_solved" }`,
`{ "text": "A referral went to someone the evidence did not support.", "condition": "globalVars.sc5_referral_wrong" }`,
`{ "text": "Someone the evidence supported was not referred.", "condition": "globalVars.sc5_referral_missed" }`,
`{ "text": "Some of it was done outside the scope.", "condition": "globalVars.sc5_forced_entry" }`.

## 10. `mission.json`

```json
{
  "display_name": "Showcase: Access Review",
  "description": "A deduction showcase: an authorised physical test at an optics firm. Clone a badge, trace wallet payments, read the network and pair the client's own tracker, then refer only those the evidence supports. Shows the physical kit as clue sources, a timed log purge with a recovery, and verdicts that name a next step.",
  "difficulty_level": 1,
  "secgen_scenario": null,
  "collection": "testing",
  "scoring": "completion"
}
```

No `endingCheck` key.

### 10.1 The brief (`scenario_brief`, verbatim)

> A prototype lens design from Brightwater Optics turned up for sale. SAFETYNET believes ENTROPY has been buying
> help from inside Brightwater. The client has signed an authorised physical test, and HaX has the scope.
>
> In scope: the security desk, the office, the finance stores and the clean room; cloning the night guard's badge,
> with the client's consent (Sam Tully has been briefed); the facilities key safe. Out of scope: forcing any
> lock. Blocking anyone's devices from the lab Wi-Fi needs the client's two sign-offs.
>
> Access: Someone who went into the clean room after hours and was paid from the outside wallet.
>
> Exfiltration: Someone who was paid from the outside wallet and had their own device on the lab network.
>
> Anyone you refer will be interviewed. Anyone you don't is cleared.
>
> A match supports a referral and an interview, not a finding. Mark every name, then submit the review on the case
> file at the security desk. You submit it once.

One JSON string, paragraphs joined with `\n\n`. It carries both profile texts and `briefText` verbatim (DL9(d),
DL10), no number of guilty (no `guiltyCount`), and warns the one call and forced entry (P-l).

## 11. Ink: knot lists per NPC

Files: `ink/sc5_guard.ink`, `sc5_hax.ink`, `sc5_tech.ink`, `sc5_facilities.ink`, `sc5_finance.ink`,
`sc5_contractor.ink`, each compiled beside it.

### 11.0 Rules for every story

- Fixture B's hub convention: `start` says its line once and diverts to `hub.topics`; the re-entry line is in knot
  `hub`; every exit is a reply line with `#exit_conversation` that diverts to `hub.topics` (dialoguelint
  `blank-reentry`, `exit-no-reply`).
- Person lines carry the speaker prefix (`Sam Tully:`, `Nadia Ferro:`, `Owen Brack:`, `Iris Cole:`, `Rupert Dane:`);
  stage actions are `Narrator:` lines. HaX's lines carry **no** self-prefix (`phone-self-prefix`). At most 24 words
  a line; UK English.
- **The `~` rule.** Wherever a story sets a global that a gate in the same conversation reads, write
  `~ <global> = true` and the line tagged `#set_global:<global>:true` on the same beat: `sc5_scope_shown`,
  `sc5_client_signoff` (Tully); `sc5_hax_briefed`, `sc5_hax_signoff`, and each `sc5_port_<s>` restore (HaX, which
  sets `false`).
- **Code lines carry their own condition** (§0.3, SR2-12): Tully's key-safe code **3816** sits only inside a
  multi-line `{ sc5_scope_shown: … }` block.
- Every global a story reads is a `VAR` with the scenario default.
- **No grants anywhere in ink.** No `#grant_fact`, `#verdict`, `#verdict_close`, `#deduction_favour` or
  `#ending_check`. Truth only (SO-S12): nobody's word clears anybody; each suspect's evening line grants nothing.

### 11.1 `sc5_guard` (Sam Tully, night guard; not a suspect)

VARs: `sc5_scope_shown`, `sc5_cloned_guard`, `sc5_stores_by_clone`, `sc5_client_signoff`, `deduction_closed`
(false). No `EXTERNAL`.

| Knot | Purpose | Tags | Gate |
|---|---|---|---|
| `start` | End of a night shift, tea going cold; he was told a tester was coming | none | entry, once |
| `hub` | Re-entry line | none | — |
| `hub.topics` | In order: "Here's the signed scope." → `scope`; "Can I copy your badge for the test?" → `clone`; "What's the key safe code?" → `key_safe`; "Talk me through the door log." → `door_log`; "Can the site manager sign off a Wi-Fi block?" → `site_manager`; "Thanks, Sam." → `leave` | none | `scope`: `{not sc5_scope_shown}`; `clone`: `{sc5_scope_shown and not sc5_cloned_guard}`; `key_safe`: `{sc5_scope_shown}`; `door_log` ungated; `site_manager`: `{sc5_scope_shown and not sc5_client_signoff and not deduction_closed}`; `leave` ungated |
| `scope` | `Narrator:` the player shows the signed scope; `~ sc5_scope_shown = true`; his line, tagged `#set_global:sc5_scope_shown:true`: he reads it, it matches what the site manager told him; then one more line | `#set_global:sc5_scope_shown:true` | → `hub.topics` |
| `clone` | He holds the badge out (consent is in the scope); the line that carries `#clone_keycard:sc5_guard_badge`; then a resume line ("Don't go buying lunch on it.") | `#clone_keycard:sc5_guard_badge` | → `hub.topics` |
| `key_safe` | The block `{ sc5_scope_shown: … }` with his line giving code **3816** ("Facilities key safe, behind me"); re-askable for good | none | → `hub.topics` |
| `door_log` | "Flag whatever looks odd"; then, inside `{ sc5_doorlog_flagged: … }`, the cleaner lines: the refused swipe was her visitor pass tried on the clean room (closes the seed anomaly after the flag, P3; R1 M1). Then, inside `{ sc5_stores_by_clone: … }`, his disowning line: "That wasn't me in the stores; I was sat here." and one more line (the log only knows the card) | none | → `hub.topics` |
| `site_manager` | He'll ring the site manager; `~ sc5_client_signoff = true`; the line tagged `#set_global:sc5_client_signoff:true` ("She says yes, if you're sure it's needed"); one more line | `#set_global:sc5_client_signoff:true` | → `hub.topics` |
| `leave` | Short reply | `#exit_conversation` | → `hub.topics` |

Tone: tired, friendly, literal. He names no suspect in any line (P-c).

### 11.2 The four suspects (`sc5_tech`, `sc5_facilities`, `sc5_finance`, `sc5_contractor`)

Identical shape (P-a, P-b). No `EXTERNAL`, no VARs, no tags but `#exit_conversation`, no grants.

| Knot | Purpose | Gate |
|---|---|---|
| `start` | The **warm line** in their own voice → `hub.topics` | entry, once |
| `hub` | Re-entry line | — |
| `hub.topics` | Exactly three choices, the same words for all four: "How was your evening yesterday?" → `ask_evening`; their own warm topic → `ask_own`; "I'll let you get on." → `leave` | none |
| `ask_evening` | The **guarded line**, then one line about their own evening that grants nothing and that no record contradicts → `hub.topics` | none |
| `ask_own` | Warm topic: Ferro, the new lens coating and how fussy the clean room is; Brack, the boiler he keeps alive; Cole, the year-end and a cat that sits on invoices; Dane, his allotment and the agency's rota | none |
| `leave` | Short reply, `#exit_conversation` | → `hub.topics` |

Guarded shapes (P-g; nothing a clue can confirm or deny, no hint at a plan):
- Ferro: a question back ("Why, did something go missing?").
- Brack: a vague place, then a short rule about himself ("about the building; I don't clock myself in and out").
- Cole: a dry joke about finance never going anywhere interesting.
- Dane: a vague place, then a short rule about contractors ("wherever the rota sent me; contractors go where they're told") — the **same construction as Brack's** (a clear suspect sharing a guilty one's shape).

### 11.3 `sc5_hax` (HaX, phone handler)

VARs: `sc5_hax_briefed`, `sc5_hax_signoff`, `sc5_stores_by_clone`, `sc5_cleanup_go`, `sc5_isolation_authorised`,
`sc5_port_sc5_tech`, `sc5_port_sc5_facilities`, `sc5_port_sc5_finance`, `sc5_port_sc5_contractor`,
`deduction_closed`, `deduction_decidable_<s>` ×4 (all false).

| Knot | Purpose | Tags | Gate |
|---|---|---|---|
| `start` | Router: `{deduction_closed: -> after_close}`, `{sc5_hax_briefed: -> hub}`, else → `first_call` | none | entry |
| `first_call` | The timed call (20 s). `~ sc5_hax_briefed = true`, line tagged `#set_global:sc5_hax_briefed:true`. Content: the scope in two lines; **the warnings (P-l)**: forcing any lock is out of scope, and the review is submitted once; and the clock: Brightwater's IT runs a scheduled log clean-up early this morning, so read the network records first | `#set_global:sc5_hax_briefed:true` | → `hub.topics` |
| `hub` | Re-entry line, then live port lines, one per suspect in suspect order, the same template: `{sc5_port_<s>: Heads up: <first name>'s devices are off the lab Wi-Fi.}` (multi-line blocks); and under `{ sc5_wifi_viewed and not deduction_closed: }` the line that the client's IT and site manager must agree to take a device off the lab network (R1 M5) | none | — |
| `hub.topics` | In order: "Read me what's on my board." → `board`; "Where do I stand on each name?" → `nudge`; "Can Brightwater IT sign off a Wi-Fi block?" → `signoff`; four "Let <first name>'s devices back on the Wi-Fi." → `restore_<s>`; "The log says Sam went into the stores." → `clone_row`; "Talk soon." → `bye` | none | `board`, `nudge`: `{not deduction_closed}`; `signoff`: `{not sc5_hax_signoff and not deduction_closed}`; `restore_<s>`: `{sc5_port_<s> and not deduction_closed}`; `clone_row`: `{sc5_stores_by_clone}`; `bye` ungated |
| `board` | "Go on, open it" line tagged `#trigger_minigame:case-file|mode=deduction`; resume line after | `#trigger_minigame:case-file|mode=deduction` | → `hub.topics` |
| `nudge` | Per-suspect lines, the same template: `{deduction_decidable_<s>: <surname> can be settled on what you hold. - else: Don't refer <surname> on a hunch; it isn't settled yet.}`; closing line: you submit once | none | → `hub.topics` |
| `signoff` | "I'll get their IT security on the line"; `~ sc5_hax_signoff = true`; line tagged `#set_global:sc5_hax_signoff:true` (they agree, if the site manager does too) | `#set_global:sc5_hax_signoff:true` | → `hub.topics` |
| `restore_<s>` | `~ sc5_port_<s> = false`; line tagged `#set_global:sc5_port_<s>:false` (IT will re-enrol the devices) | `#set_global` | → `hub.topics` |
| `clone_row` | The teaching beat: the log records a card, and the card was yours. Grants nothing | none | → `hub.topics` |
| `bye` | Short reply | `#exit_conversation` | → `hub.topics` |
| `after_close` | One line: the review is with Brightwater; one choice "Thanks, HaX." with `#exit_conversation` → `after_close` | `#exit_conversation` | after the close |

`sc5_hax_signoff` is never set from a `deduction_decidable_*` read (DL29). Tone: quick, dry, careful about scope;
never guesses a name; never says how many to refer.

## 12. DL8 and DL6 expectations

**Opening rooms**: `sc5_security` (start). `sc5_office` opens with the start visitor keycard; if the validator does
not count a start keycard for an RFID lock, the office is closed instead and nothing changes (it holds no opening
fact: both drawers are locked and their key is in the closed key safe). **Closed**: `sc5_stores`, `sc5_cleanroom`
(Tully's badge is cloned, never held); `sc5_comms` (its key is in the key safe, whose code is said only inside
`{ sc5_scope_shown: … }`); the key safe and both drawers; the asset tracker (a BLE lock in a closed room; the
tracker log's `where.itemId` puts it inside, `deduction.rb:2104-2115`).

**Opening facts**: the four `badge` cells (`t_sc5_doorlog`, a trigger on a global with declared room
`sc5_security`, counted by that room, `deduction.rb:2101-2112`). No NPC grants.

| Held at the opening | Result |
|---|---|
| `in_hours` Ferro, Cole; `after_hours` Brack, Dane | Access needs `paid`, Exfiltration needs `paid` and `own_device`: unknown for all. **0 decided, 4 open, 0 guilty: pass** |

**One-place check** (no warning expected):

| Opening + | Decided | Still open |
|---|---|---|
| stores (mixer: four `money`) | Brack (Access), Ferro and Dane (`not_paid`) | Cole (`device`) |
| comms closet (four `device`) | none | all four (`money` unknown) |
| clean room (tracker: four `device`) | none | all four |
| office drawers (Cole `paid`, Ferro `not_paid`) | Ferro (`in_hours`, `not_paid`) | Brack, Cole, Dane |

**DL6**: with every route all four decide as the solution (Brack Access, Cole Exfiltration, Ferro and Dane
clear). No witness, no progress topic, no KO or wrong-call list. The tamper has a recovery (`t_sc5_tracker_log`)
in DL7's sense. **Expected: no DL finding.** The data agent runs
`RBENV_VERSION=2.7.8 ruby scripts/validate_scenario.rb scenarios/showcase_deduction_kit/scenario.json.erb --strict-social --no-graph`
on the data with stub ink (every knot and tag of §11) before the ink agent starts, pastes the opening-room list
and the finding list into its handover, and stops on any DL finding. Expected non-DL notes: the generic
suggestions; possibly a note on the `timedConversation` delay.

## 13. Bridge-script outline

### 13.0 Critical path (19 interactions; 23 with the tracker)

1 open the door log and flag the 02:14 row ("Flag the odd swipe"; one minigame step after opening: counted 1 + 1 = 2, steps 1–2);
3 Tully: show the scope; 4 Tully: copy the badge; 5 the cloner reads it; 6 Tully: the key-safe code; 7 key safe
3816; 8 take the comms key; 9 emulate at the stores reader; 10 open the wallet tracer; 11–14 the four links;
15 open the comms closet with the key; 16 open the forensic platform; 17 the Wi-Fi tab; 18 open the case file and
mark four names; 19 submit and confirm. Finish is not counted (plan §6's 19 omits it; SC1 counted it). With the
clean-up first: 20 emulate at the clean room; 21 the tracker (opens the scanner on it); 22 PIN 4471; 23 take the
tracker log. Optional: the drawers, the network-log lookups, the Wi-Fi access lists, the suspects' talk.

### 13.1 Jobs

Files: `tools/playtest/se/bridge-showcase-kit.jsonl` (job 1), `bridge-showcase-kit-forced.jsonl` (2),
`bridge-showcase-kit-cleanup.jsonl` (3, three games), `bridge-showcase-kit-isolate.jsonl` (4, two games),
`bridge-showcase-kit-reload.jsonl` (5), each wired in `tools/playtest/se/run-suite.sh` on port 3043.

**Job 1 `showcase-kit` (by the book, finishing before 5 min of game time).**
1. New game. T10 bootstrap: no `solution`, no unearned cell; skeleton 4 suspects, 3 slots, 6 clues.
2. Parity probe: each suspect story's `hub.topics` offers exactly the same three choice texts; `social.characters`
   is empty; the two drawers have identical lock fields; the four port maps differ only in `<s>`, name and desk.
3. Door log: assert six seed rows, no "Finance stores" play row for Tully. Flag s3 (Dane's stores row): "NOT THIS
   ONE", `sc5_doorlog_flagged` false. Flag s5 (the refused swipe): assert two "Noted" toasts, one per clue (engine question, pending P10-R2 R2), the
   four `badge` cells **server-held on the board**, and the DL8 table live (0 decided, 4 open).
4. Tully: door log topic (cleaner lines now shown, after the flag; no disowning line yet); scope (`sc5_scope_shown`); copy the badge: the
   cloner opens after the line; assert `card_cloned` with `cardOwner: "sc5_guard"` and `sc5_cloned_guard` true;
   key safe topic: code 3816 shown.
5. Key safe 3816; take both keys.
6. Emulate at the stores reader: assert `card_emulated` with `cardId: "sc5_guard_badge"`, `targetId: "sc5_stores"`,
   `success: true`; `sc5_stores_by_clone` true. Reopen the door log: the play row "Sam Tully — Finance stores" is
   present and Tully's flagged state unchanged; Tully's door-log topic now shows the disowning line.
7. Office: drawers with the desk key: assert `item_unlocked` `method: "key"`, `sc5_forced_entry` false; take the
   recovery card and receipts: Cole `paid`, Ferro `not_paid` on the board; Ferro **decided clear**.
8. Wallet tracer: one wrong link (dep_finance to w2): nothing written. The kit bridge runs the tracer first, before the
   drawers of step 7, so Cole's and Ferro's money cells are not yet held. Then the four links one at a time: the
   tracer adds one new `money` cell per link **on the board** (server-held). Brack decided (Access), Dane decided clear.
   After the fourth link: `completionText` shows, the status reads done, and **no slot prompt** ("Which wallet…")
   appears (`"skipFinalTrace": true`, R1 M2; engine packet P10b-E15).
9. Comms closet by key. Network log: look up all four accounts, one `device` cell each **on the board**; flag a
   person's row (rejected), then the printer row (`sc5_netlog_flagged`). Forensic platform: the Wi-Fi tab; assert
   `t_sc5_wifi_all` used (no new cell: all held) and no "Purged" callout; the overview's bare-name block hidden.
10. HaX: "Where do I stand": all four "can be settled". Board from HaX's ink: no final-call button; chat resumes.
11. Case file: Brack and Cole Refer for interview, Ferro and Dane No further action; submit; the `finalConfirm`
    override shows; confirm.
12. Debrief: four right rows; the "Why" lines and closing line in next-step wording; no note line. Assert
    `sc5_cleanup_timer` cancelled (`deduction_closed`), and no "Evidence destroyed" line.
13. Finish: success screen "Review sent", the music event's credits with "Every call matched the evidence.",
    `scoring: "completion"`. `sc5_review_sent` and the referral-outcome globals (`sc5_referral_right`, `_wrong`,
    `_missed`) are set at Finish, not when the debrief opens: assert them after Finish.

**Job 2 `showcase-kit-forced`.** Through job 1 step 4 (no key safe). Lockpick Cole's drawer: assert
`item_unlocked` with `itemId: "sc5_cole_drawer"`, `method: "lockpick"`, the "Out of scope" hint, `sc5_forced_entry`
and `sc5_forced_cole_drawer` true; the card still grants (forced entry is a consequence, not a block). Lockpick the
comms door: `door_unlocked` `method: "lockpick"`, the comms hint. Finish the case quickly; the debrief shows Cole's
drawer note, the credits show "Some of it was done outside the scope." Job 1's key route proves the other branch.

**Job 3 `showcase-kit-cleanup`.**
- *Game A (the clean-up wins).* Door log, Tully, stores (four `money` cells). Wait for the warn hint at 5:00 and
  the clean-up at 6:00: two toasts with A's and B's texts; `deduction_faded_sc5_finance_device` and
  `deduction_faded_sc5_contractor_device` true. Comms closet: network log shows Cole's and Dane's rows "[purged]";
  their account lookups do not open (no cell). Forensic Wi-Fi tab: the Cole/Dane table hidden, the "Purged" callout
  shown, the overview's bare-name block shown; `t_sc5_wifi_part` grants Ferro and Brack **on the board**.
  Assert Cole **open** (the hand check). Emulate at the clean room; touch the tracker: the BLE scanner opens on it;
  enter 1111: "Incorrect PIN", attempts left down by one; enter 4471: paired, `sc5_tracker_paired` true, the tracker
  opens. Assert **no new cell** between pairing and pickup. Take `sc5_tracker_log`: one toast, four `device` cells;
  Cole decided (Exfiltration).
- *Game B (tab first).* View the Wi-Fi tab before 6:00 (four cells); at 6:00 assert A's `emptyText` and no fade.
- *Game C (closed first).* Submit the review before 6:00; wait past 6:00: the timers are cancelled, no tamper toast,
  no "Evidence destroyed" debrief line.

**Job 4 `showcase-kit-isolate` (E12, optional content).**
- *Game A.* Ask HaX for sign-off (`sc5_hax_signoff`); ask Tully (`sc5_client_signoff`). Open Cole's map (desk 2F-14):
  the `confirmText`, `consequencesLabel` "WHAT THE DESK LOSES:" and `rulesIntro` show; both labels show authorised.
  Click the arc: `sc5_port_rules_sc5_finance` true, the other three false. Cut the port: HaX's open chat shows
  "Port's down at Iris's desk." live; `sc5_isolation_authorised` true. HaX "Put the port back": `sc5_port_sc5_finance`
  false; reopen the map: unsevered; reload: still unsevered.
- *Game B.* No sign-offs; cut Brack's port: the modal names both missing sign-offs; `sc5_isolation_authorised` stays
  false; finish the case: the debrief shows Brack's port note, "You blocked Owen Brack's devices from the lab Wi-Fi
  without the client's two sign-offs: outside the scope." (keyed on `sc5_port_unauth_sc5_facilities`).

**Job 5 `showcase-kit-reload`.** T10 on bootstrap and reload: mid-game with marks set, reload; marks persist, no
`deduction_outcome_*` written. After the clean-up has faded two cells, reload: the faded state, the purged rows and
the "Purged" callout persist; the timers do not refire.

## 14. Parity table (P-a to P-l)

| # | Rule | SC5 | Where |
|---|---|---|---|
| P-a | Same NPC mechanics | Holds: no suspect has an influence block; each has 2 topics (guarded, warm) plus a leave choice; no refusal words; no kind word | §3, §11.2 |
| P-b | Own topics grant evenly | Holds: no suspect topic grants | §11.2 |
| P-c | Witnesses cover every suspect equally | Holds: no witness; Tully names no suspect in any line | §11.1 |
| P-d | Locks are not tells | Holds: two drawers (Cole guilty, Ferro clear), identical lock fields, one key and one lockpick path; four identical port maps | §2.1 |
| P-e | Help and favours do not track guilt | N/A: no favours or volunteers | — |
| P-f | Records verify both ways | Holds: the mixer records two guilty and two clear; the drawers one of each; the door log, network log, Wi-Fi tab and tracker cover all four | §5 |
| P-g | Voice | Holds by spec: four guarded shapes, Dane's shares Brack's construction | §11.2 |
| P-h | Tamper lists mix | Holds: both clean-up lists hold Dane's cell (clear) | §6 |
| P-i | Ids by suspect and slot | Holds: `<suspect>_<slot>`; no shipped one-suspect outcome condition (the notes read outcomes or the player's own acts) | §4, §5 |
| P-j | After the close | Holds: the final call is server-refused after the close; HaX's acting choices and Tully's sign-off read `not deduction_closed`; the clean-up trigger reads `!deduction_closed` and its timers cancel on it | §6, §11 |
| P-k | Faded objects look faded | Holds: the forensic table's negated `showIf` and its "Purged" twin; the network log's `stateOverrides`; `closedBy` on every non-recovery route to Cole's and Dane's `device` cells | §2.1, §5 |
| P-l | Warn every call | Holds: the brief (one submission, forced entry, sign-offs), HaX's first call, `finalConfirm` | §4, §10.1, §11.3 |

## 15. Settled here (differences from the plan, and choices the plan left open)

1. **Rooms**: a hub (`sc5_security`, `room_security`) with office north (`room_office`), stores east
   (`room_lw_records`), clean room west (`room_lab`), comms closet south (`room_servers`): fixture C's shape, all 10x10.
2. **The door log grants on the flag.** An `ops_log_terminal` opens a minigame, so it cannot grant from
   `triggerOnInteract` (DL26). Flagging the cleaner's seed row writes `sc5_doorlog_flagged` from `completionActions`,
   and `t_sc5_doorlog` grants the four `badge` cells (declared room `sc5_security`). The plan's "open and read (2)"
   becomes "open and flag (2)". So eleven triggers carry declared-room routes (18 route entries), not the plan's ten.
3. **No `guiltyCount`**: the brief must not say how many to refer (DL10); the plan set none either.
4. **No clone debrief note**: DL14 needs a suspect on every note and Tully is not one. The clone's lesson is in the
   closing line, Tully's disowning line and HaX's `clone_row` knot.
5. **Forced-entry notes per drawer owner**, plus a third forced-entry trigger on the comms door
   (`door_unlocked` with `method: "lockpick"`, `unlock-system.js:1879-1885`): the lockpick would otherwise open the
   comms closet out of scope with no consequence. That trigger shows a hint and feeds the credits line; it has no
   debrief note (no owner).
6. **Tully's sign-off is its own topic** ("Can the site manager sign off a Wi-Fi block?") instead of a line inside the
   scope topic, so the port maps stay optional and the scope topic stays one beat.
7. **Stakes lists** set `sc5_referral_right` / `_wrong` / `_missed` (fixture B's shape) for the credits lines; no
   `scoreLine` (`scoring: "completion"`).
8. **The plan's "Submit the review" button** is not overridable; the words live in `closeHint`, `closeRoute`,
   `finalConfirm` and the task title.
9. **One-place table correction**: the drawers decide Ferro (`in_hours` and `not_paid` fail both profiles), not
   "no one" as the plan says; no single place decides all four, so there is still no warning.
10. **The mixer is never "traced"**: `onTraced` / `nameSlot` assume every deposit leaves by one slot; here each
    deposit leaves to a different wallet, so only `onMatched` is used and the board closes normally.
11. **Clean-up warning**: an extra timer `sc5_cleanup_warn` (5:00, hint, cancelled at the close) and HaX's first call
    both warn of the clean-up, so the race is fair and fun. The plan named no warning.
12. **HaX's first call** is a 20 s `timedConversation`, not a timer (a timer cannot open a call).
13. **Sprites**: Ferro `sofia_marchetti`, Brack `gareth_fairbairn`, Cole `fiona_hartley`, Dane `kieran_doyle`, Tully
    `ray_hollis`, HaX `agent_hax_v2_headshot.png`; all have `_talk` and `_visemes`.
14. **Codes and ids**: key safe 3816; tracker PIN 4471 (plan); desk numbers 2F-11, -12, -14, -15; game clock
    "Fri 07:50"; seed rows on Thursday.
15. **Forensic platform keys**: `reviewedVar` / `confirmedVar` get case-local names so the engine defaults are not
    written; the confirm button is cosmetic (nothing reads `sc5_fdp_confirmed`).
16. **The log-filter's faded variant** is the overridden row itself: a purged row no longer matches its account, so
    the lookup (and its `onOpen`) cannot run. The plan said "rows overridden"; this makes the mechanism explicit.
17. **The network log uses `logType: "vpn"`** (the only free-entry log type with person columns) with explicit
    `logEntries`, titled as lab network sign-ins.
