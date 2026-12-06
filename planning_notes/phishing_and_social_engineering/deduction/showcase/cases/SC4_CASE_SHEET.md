# SC4 "The Vigil": case sheet

Status: **ready for the data and ink agents** (2026-12-02). Source: `../SHOWCASE_PLAN.md` rev 5, §0 and §5;
`../reviews/SHOWCASE_R1.md` (SR1-3, SR1-10, SR1-24, SR1-25, SR2-5, SR2-7, SR3-3, SR3-10, SR4-2, SR4-3, SR4-7,
SR4-9, SR5-1, SR5-5); fixture D (tampers, timers, the backup trigger, the shredder, the command board, credits),
fixture A (accuse in own story, `tamperText`, the HaX phone record, the lift fallback) and fixture C (`at:
"verdict"` stakes with `_why`). This sheet is the build contract: where it and the plan differ, this sheet wins,
and §15 lists every difference. Shape: `CASE_SHEET_TEMPLATE.md`, depth: `SC1_CASE_SHEET.md`.

Lesson in one line (the debrief's closing line says it): *burning a record does not destroy it while a copy
survives, a backup the attacker can reach is a backup they can watch, and every name you give warns them, right
or wrong.*

## 1. Identity and scope

| Item | Value |
|---|---|
| Scenario id and folder | `showcase_deduction_tamper` → `scenarios/showcase_deduction_tamper/` (plan §1) |
| Files | `scenario.json.erb`, `mission.json`, `ink/sc4_*.ink` + compiled `ink/sc4_*.json` |
| Player-facing title | "The Vigil" (`social.deduction.title`, credits title) |
| Framing | Eldritch Hacker, find the cultists (the Chapter of the Grey Bell, a placeholder reading society); `verdictNoun` "Cultist" / "Not a cultist"; **no `guiltyCount`** (§4 notes: a count would decide Hale by elimination and make the bells moot) |
| Features (plan §5) | `deduction_tamper` with `text` and `emptyText` (S20); two tampers per bell, each list led by its target (SR3-3); timed tampers on `timers[]` with `cancelOnGlobal` (SR4-7); one beat that fires once however it is rung (bell 3); a tamper on a witness report (`npc_reported` `where.character`, S18) and on her `reports` band; a tamper in `onRightGuilty` and `onWrongGuilty` with `"at": "verdict"` (S21) under `reveal: "end"`; `closedBy` on every non-recovery route of a listed cell, with faded variants (P-k); recovery by the shredder (P5) and the backup console (P6: compromised source, key slot, isolation, reinfection); one trigger per cell for a fadable batch (SR4-3) through `onRead.setVariable` and a declared route `room` (SR5-1); password lockout that never burns (P12); fingerprint lift with a lost-lift fallback (DL28); the press choice on a wary witness (§3.3); four E6 stall bells as `act` verdicts (`activatedVar`); `accuse` in each member's own story; `#verdict_close` from HaX after "Not yet"; the alarm panel lamps and the vigil-log command board (P11, DL27); `textVariants` and `observationVariants`; `costly` stakes; the nudge |
| Cast | 4 suspects, 1 witness (Pip), 1 phone handler (HaX) |
| Rooms | 4 |
| Critical path | 18 interactions with no recovery, 25 with both (§13.0); target play time 9 min |
| Combat | none: `"disableAttacks": true` |
| Prefixes | every id, global, task and trigger in this case starts `sc4_` or `t_sc4_`; the backup console's engine globals (`network_isolated`, `backup_*`, `recovery_eta_hours`) keep their engine names |

## 2. Rooms, doors and placements

All positions are tiles relative to the room, inside the walls (a 10x10 room's floor is x 1 to 8, y 2 to 8). The
layout is one north-south chain, so every side has a single door and the engine places it
(`README_scenario_design.md` "Door Placement Rules"): bell tower → nave → vestry → library.

| Room id | `type` | Size | `door_sign` | Lock | `connections` |
|---|---|---|---|---|---|
| `sc4_tower` | `room_closet` (shelving, ropes and boxes read as a ringing chamber) | 10x10 | "Bell tower" | none | `north: sc4_nave` |
| `sc4_nave` (start) | `room_meeting` (the long table reads as the chapter table, the open south half as the stalls) | 10x10 | "Nave" | none | `south: sc4_tower`, `north: sc4_vestry` |
| `sc4_vestry` | `room_lw_records_office` | 10x10 | "Vestry" | `"locked": true, "lockType": "key", "requires": "sc4_chapter_lock", "keyPins": [40, 55, 30, 50], "difficulty": "easy"` | `south: sc4_nave`, `north: sc4_library` |
| `sc4_library` | `room_hq_director` (walnut, bookcase, big desk) | 10x10 | "Library" | the same four lock fields as the vestry | `south: sc4_vestry` |

`startRoom: "sc4_nave"`, `startPosition: { "x": 5, "y": 7 }`.

Placements (every object and person NPC carries this `position`; HaX has none). Tiles were read from each room's
`walls` and furniture layers (`public/break_escape/assets/rooms/<type>.json`); the x 4 to 5 column is kept clear in
every room with a south door so the player can walk through.

| Room | Thing (id) | Position |
|---|---|---|
| nave | case file `sc4_case_file` (on the chapter table's gap) | 4, 4 |
| nave | chalice `sc4_chalice` (altar rail) | 8, 3 |
| nave | wiped chalice `sc4_chalice_wiped` (same tile, hidden until it fades; the validator's 0 px warning is accepted, only one is ever visible) | 8, 3 |
| nave | Hester Crane `sc4_choir` | 1, 6 |
| nave | Bertram Oakes `sc4_verger` | 3, 6 |
| nave | Dr Linnet Vale `sc4_scholar` | 6, 6 |
| nave | Gideon Hale `sc4_treasurer` | 8, 6 |
| nave | stall bell `sc4_bell_choir` | 1, 8 |
| nave | stall bell `sc4_bell_verger` | 3, 8 |
| nave | stall bell `sc4_bell_scholar` | 6, 8 |
| nave | stall bell `sc4_bell_treasurer` | 8, 8 |
| tower | Pip Arden `sc4_ringer` | 5, 6 |
| tower | bell pull `sc4_bell_rope` | 8, 3 |
| tower | Pip's vigil log `sc4_vigil_log` | 2, 7 |
| vestry | minutes `sc4_minutes` (on the desk) | 2, 4 |
| vestry | crypt-key register `sc4_key_register` | 3, 6 |
| vestry | shredder bin `sc4_shredder` | 8, 4 |
| vestry | alarm panel `sc4_alarm_panel` | 8, 2 |
| vestry | till post-it `sc4_till_postit` (on the collection till) | 7, 7 |
| vestry | vestry safe `sc4_vestry_safe` | 2, 8 |
| library | treasurer's laptop `sc4_hale_laptop` | 2, 4 |
| library | scholar's laptop `sc4_vale_laptop` | 7, 4 |
| library | library hub `sc4_library_hub` | 6, 2 |
| library | backup console `sc4_backup_console` | 8, 2 |

Check (data agent; a check, not a decision): render each room once (the `mission-room-dressing` render or a
playtest screenshot) and confirm every listed tile is reachable and the four stall bells stand clear of the south
door. A blocked tile moves to the nearest free floor tile **in the same room** and is recorded in the handover; the
two chalices always share one tile. Run `python3 scripts/check_door_alignment.py` and
`python3 scripts/predict_door_sides.py` on the `.erb`.

### 2.1 Objects in full

Exact field values. `takeable` is `false` unless stated. Only the hub, the bell pull and the four stall bells act
on interaction (the bells through their minigame); no object grants a cell from `triggerOnInteract` (DL25, DL26).
**DL32 rule for this section:** no object `name` or `observations` names a member (first name, surname or id);
roles ("the treasurer's laptop") and initials ("H. C.") are fine (§5).

- **`sc4_case_file`**: `"type": "case-file"`, `"name": "Case file"`, `"observations": "Your notes on the four members keeping the vigil."`, `"minigameData": { "mode": "deduction" }`. No `allowSubmit` (no `final` verdict), no top-level `mode` (DL20b).
- **`sc4_chalice`**: `"type": "notes"`, `"sprite": "water_glass1"`, `"name": "Communion chalice"`, `"readable": false`, `"observations": "A silver chalice on the altar rail, set out for the closed meeting before the vigil. Prints round the stem."`, `"hasFingerprint": true, "fingerprintOwner": "sc4_choir", "fingerprintDifficulty": "easy"`. Removed by `t_sc4_chalice_wiped` (§6) when its cell fades, so a faded chalice can never be dusted (the dusting minigame would name the owner, a faded fact).
- **`sc4_chalice_wiped`**: `"type": "notes"`, `"sprite": "water_glass1"`, `"name": "Communion chalice"`, `"readable": false`, `"revealOnGlobal": "deduction_faded_sc4_choir_meeting"`, `"observations": "Wiped clean. Someone polished it after you looked away."`. No print, no trigger. (This pair is the chalice's faded variant, P-k; §15.)
- **Four stall bells** (one per member, identical but for the four marked values; P-a, P-d). `"type": "emergency-button"` (its own sprite and red glow, `core/game.js:921`, `systems/lighting.js:459`), `"locked": false`, `"name": "Stall bell, <initials>"` (`H. C.`, `B. O.`, `L. V.`, `G. H.`), `"observations": "A brass bell-push under a hinged flap, over the <role>'s stall. The Chapter wired its stalls to the wardens' lodge in 1924."` (`<role>`: choir mistress, verger, visiting scholar, treasurer), and
  `"minigameData": { "label": "STALL BELL - <FULL NAME IN CAPITALS>", "authVar": "sc4_bells_live", "activatedVar": "sc4_bell_<role>_tolled", "confirmDesc": "Toll <Full Name>'s bell. The wardens will come for <him|her> and it cannot be undone. Everyone in the nave will hear it.", "unauthorizedText": "The vigil is over. The bell is dead.", "alreadyActiveText": "Tolled. The wardens have been called to this stall.", "confirmedText": "The bell rings out over the nave.", "completionActions": [ { "type": "verdict", "suspect": "sc4_<role>", "kind": "act" } ] }`.
  Full names: Hester Crane (her), Bertram Oakes (him), Linnet Vale (her; label `DR LINNET VALE`, text "Dr Linnet Vale's bell"), Gideon Hale (him). `<role>` ids: `choir`, `verger`, `scholar`, `treasurer`. The minigame writes `activatedVar` after the actions (`esd-pushbutton-minigame.js:273-279`, E6 `89aa5bc59`), so a reopened bell shows pressed and runs no second verdict. The modal heading and button are the minigame's fixed words (§15).
- **`sc4_bell_rope`**: `"type": "notes"`, `"sprite": "aes_hose_reel1"`, `"name": "Bell pull"`, `"readable": false`, `"observations": "The pull for the great bell. When it rings, the vigil goes down to the crypt."`, `"observationVariants": [ { "condition": "globalVars.sc4_last_bell", "value": "The great bell has rung. The vigil is waiting at the crypt stair." } ]`, `"triggerOnInteract": [ { "type": "confirm_action", "condition": "!globalVars.sc4_last_bell", "text": "Ring the last bell now? The vigil goes down to the crypt when you follow, and whoever is still upstairs will tidy as it rings.", "confirmLabel": "Ring it", "cancelLabel": "Not yet", "onConfirm": [ { "type": "set_global", "key": "sc4_last_bell_go", "value": true } ] }, { "type": "hint", "condition": "globalVars.sc4_last_bell", "title": "The Vigil", "message": "The last bell has rung. Call HaX when you're ready to go down." } ]` (fixture D's `d_door4` shape, `test_social_deduction_d/scenario.json.erb:1599-1630`).
- **`sc4_vigil_log`**: `"type": "command_board"`, `"name": "Vigil log"`, `"observations": "Pip's clipboard for tonight: the bells, and anything odd."`, `"commandBoard"`: `"title": "The Vigil: ringer's log"`, `"subtitle": "Bells and records"`, `"preseed": []`, `"statusRows"` (each `{ label, states: [{ condition, state, label }], default: { state, label } }`, fixture D's shape, `:1201-1300`):
  1. "The clock strikes one": `globalVars.sc4_bell_1` → `PASSED` "Struck"; default `AHEAD` "Not yet".
  2. "The clock strikes two": `globalVars.sc4_bell_2` → `PASSED` "Struck"; default `AHEAD` "Not yet".
  3. "The last bell": `globalVars.sc4_last_bell` → `PASSED` "Rung"; default `AHEAD` "Not yet".
  4. "Minutes": first `globalVars.sc4_shred_done` → `INTACT` "Recovered from the shredder"; then `globalVars.deduction_faded_sc4_choir_meeting || globalVars.deduction_faded_sc4_verger_meeting || globalVars.deduction_faded_sc4_scholar_meeting || globalVars.deduction_faded_sc4_treasurer_meeting` → `LOST` "A page burnt"; default `INTACT` "Not touched".
  5. "Ledger": first `globalVars.backup_restore_initiated` → `INTACT` "Restored from backup"; then the same `||` over the four `deduction_faded_sc4_<role>_fund` → `LOST` "Lines deleted"; default `INTACT` "Not touched".
  6. "Pip": `globalVars.sc4_pip_pressed` → `LOST` "Pressed, and told someone"; then `globalVars.sc4_ringer_reported` → `LOST` "Told someone you were asking"; default `INTACT` "Kept her counsel".
  `"timeline"`: twelve entries `{ "id": "log_<fact>", "fact": "<fact>" }`, one per fact of §5 in §5's order (DL27: each names its fact, so its text arrives with the clue; no row reads a grade).
- **`sc4_minutes`**: `"type": "notes"`, `"sprite": "notes_ledger1"`, `"name": "Minute book"`, `"takeable": false, "readable": true`, `"observations": "The Chapter's minute book, open on the vestry desk. The grate beside it is still warm."`, `"onRead": { "setVariable": { "sc4_minutes_read": true } }`, `"text"` and `"textVariants"` from the ERB helper below. No `triggerOnInteract` (it would return before the reader opens, `interactions.js:1198-1205`).
- **`sc4_key_register`**: `"type": "notes"`, `"sprite": "notes_notebook1"`, `"name": "Crypt-key register"`, `"takeable": true, "readable": true`, `"observations": "The register for the crypt key, chained to the key cabinet. The chain has been cut."`, `"text": "Crypt key: signed out tonight 22:15 H. Crane (returned 22:30); 22:40 G. Hale (not returned). No other signature this year. Never signed: B. Oakes (verger), Dr L. Vale (visitor)."`. Its four cells are in no tamper list: one batch, `t_sc4_register` (§6).
- **`sc4_shredder`**: `"type": "shredder"`, `"sprite": "shredder1"`, `"name": "Shredder bin"`, `"observations": "The verger's shredder. Strips of a handwritten draft in the bin."`, `"minigameData": { "title": "Torn draft", "documentTitle": "DRAFT MINUTES", "content": "Closed meeting, before the vigil. Present: H. Crane, B. Oakes (minutes), G. Hale. Absent: Dr L. Vale.", "stripCount": 8, "allowRotation": false, "successMessage": "The verger's draft of the minutes, whole again.", "stateWrites": { "onComplete": "sc4_shred_done" } }` (fixture D's `d_shred`, `:1166-1186`; a top-level `stateWrites` value, which the route tracer reads, `deduction_routes.rb:296`).
- **`sc4_alarm_panel`**: `"type": "alarm_panel"`, `"sprite": "alarm_panel2"`, `"name": "Records alarm"`, `"observations": "A brass-cased alarm the Chapter fitted to its record presses. Two lamps."`, `"minigameData": { "panelTitle": "GREY BELL<br>RECORD PRESSES", "footer": "LAMP LIT: A RECORD HAS BEEN TAMPERED WITH", "lamps": [ <minutes lamp>, <ledger lamp> ] }` (`minigames/alarm-panel`, multi-state lamps: the first state whose variable is truthy wins, the last has none):
  - Minutes: `{ "label": "MINUTES", "multiState": true, "variables": ["sc4_shred_done", "deduction_faded_sc4_choir_meeting", "deduction_faded_sc4_verger_meeting", "deduction_faded_sc4_scholar_meeting", "deduction_faded_sc4_treasurer_meeting"], "states": [ { "variable": "sc4_shred_done", "cssClass": "ap-green", "statusText": "RECOVERED" }, { "variable": "deduction_faded_sc4_choir_meeting", "cssClass": "ap-red", "statusText": "PAGE BURNT", "flash": true }, <the same for verger, scholar, treasurer>, { "cssClass": "ap-off", "statusText": "INTACT" } ] }`.
  - Ledger: the same shape over `backup_restore_initiated` (`"RESTORED"`, green) and the four `deduction_faded_sc4_<role>_fund` (`"LINES DELETED"`, red, flashing).
  The faded globals stay true after a recovery (`deduction_case.rb:56-80` never clears them), so "lamps out" means the green state, which comes first.
- **`sc4_till_postit`**: `"type": "notes"`, `"sprite": "notes_postit1"`, `"name": "Post-it on the till"`, `"takeable": true, "readable": true`, `"observations": "A yellow post-it stuck to the collection till."`, `"text": "Library laptops: treasurer candlemas, scholar palimpsest. Safe: 1662 (founding year, so nobody forgets)."`. Not a clue; no trigger.
- **`sc4_vestry_safe`**: `"type": "safe"`, `"sprite": "hq_green_safe1"`, `"name": "Vestry safe"`, `"locked": true, "lockType": "pin", "requires": "1662"`, `"observations": "A green safe under the vestment press. The verger keeps the offsite backup in it."`, `"contents"`: **`sc4_offsite_stick`**: `"type": "usb_storage_swivel"`, `"sprite": "usb_storage_swivel"`, `"name": "Offsite backup stick"`, `"takeable": true`, `"observations": "A USB stick labelled 'Ledger, offsite. Monthly. Never on the network.'"`. Holds no cell.
- **Two laptops** (P-d: identical lock fields; P12):
  - **`sc4_hale_laptop`**: `"type": "laptop"`, `"sprite": "laptop3"`, `"name": "Treasurer's laptop"`, `"locked": true, "lockType": "password", "requires": "candlemas", "maxAttempts": 3, "lockoutSeconds": 60`, `"observations": "The treasurer's laptop. The Chapter's accounts live on it."`, `"contents"`: **`sc4_ledger`**: `"type": "text_file"`, `"name": "vigil_fund_ledger.txt"`, `"takeable": false, "readable": true`, `"onRead": { "setVariable": { "sc4_ledger_read": true } }`, `"text"` and `"textVariants"` from the ERB helper below.
  - **`sc4_vale_laptop`**: the same type, sprite and lock fields with `"requires": "palimpsest"`, `"name": "Scholar's laptop"`, `"observations": "The visiting scholar's laptop, left open to a folder of letters."`, `"contents"`: **`sc4_grant_letter`**: `"type": "text_file"`, `"name": "grant_letter.txt"`, `"takeable": false, "readable": true`, `"onRead": { "setVariable": { "sc4_letter_read": true } }`, `"text": "From the Treasurer, Chapter of the Grey Bell. Dear Dr Vale, the vigil fund will pay your research grant quarterly, for your study of the Chapter's bell records. Attached: the payment schedule."`, `"textVariants": [ { "condition": "globalVars.deduction_faded_sc4_scholar_fund", "value": "From the Treasurer, Chapter of the Grey Bell. Dear Dr L. V., please find attached... The letter's attachment is gone, and everything it said with it." } ]` (initials in the variant, DL32).
  A wrong password never burns anything: no trigger listens on a lock failure (P12; job 7).
- **`sc4_library_hub`**: `"type": "notes"`, `"sprite": "comms_cabinet1"`, `"name": "Library network hub"`, `"readable": false`, `"observations": "The hub that puts the library on the Chapter's network. Its lights blink."`, `"observationVariants": [ { "condition": "globalVars.network_isolated", "value": "The hub's lights are dark. The library is off the Chapter's network." } ]`, `"triggerOnInteract": [ { "type": "confirm_action", "condition": "!globalVars.network_isolated", "text": "Pull the hub's plug? The library's laptops and the backup console drop off the Chapter's network.", "confirmLabel": "Unplug it", "cancelLabel": "Leave it", "onConfirm": [ { "type": "set_global", "key": "network_isolated", "value": true } ] }, { "type": "hint", "condition": "globalVars.network_isolated", "title": "The Vigil", "message": "The hub is unplugged." } ]`.
- **`sc4_backup_console`**: `"type": "backup_recovery"`, `"name": "Backup console"`, `"observations": "The Chapter's backup console. It can bring the treasurer's ledger back."`, `"observationVariants": [ { "condition": "globalVars.backup_restore_initiated", "value": "The console has done its one restore tonight." } ]`, `"minigameData"`:
  ```json
  {
    "consoleTitle": "GREY BELL // LEDGER BACKUP",
    "keySlots": [
      { "id": "stick", "label": "Offsite stick", "item": "sc4_offsite_stick",
        "loadedText": "OFFSITE STICK: LEDGER, LAST MONTH", "missingText": "NOT INSERTED",
        "blockedText": "The offsite stick is in the vestry safe." }
    ],
    "backupRecoverySources": [
      { "id": "sc4_share", "name": "Network share", "compromised": true, "etaHours": 0,
        "status": "ONLINE", "statusTone": "warning", "marker": "!", "icon": "[NET]",
        "bannerTone": "warning", "bannerText": "ON THE CHAPTER'S NETWORK",
        "bullets": ["The ledger, backed up each night to the Chapter's shared drive.", "Anyone with a Chapter login can read the share, and see what is read from it."],
        "outcomeTone": "warning", "outcomeHeader": "RESTORED FROM THE NETWORK SHARE",
        "outcomeStatus": "LEDGER BACK. THE SHARE IS ON THE CHAPTER'S NETWORK.",
        "outcomeBullets": ["Restored. The share is on the chapter's network: someone saw you do it.", "A backup they can reach is a backup they can watch."] },
      { "id": "sc4_stick", "name": "Offsite stick", "compromised": false, "etaHours": 0, "needs": ["stick"],
        "status": "OFFLINE COPY", "statusTone": "success", "marker": "+", "icon": "[USB]",
        "bannerTone": "success", "bannerText": "KEPT OFF THE NETWORK",
        "bullets": ["Last month's ledger, copied to a stick and locked in the vestry safe.", "Restore onto a network they can see, and they will see it."],
        "outcomeHeader": "RESTORED FROM THE OFFSITE STICK", "outcomeStatus": "LEDGER BACK",
        "outcomeBullets": ["The ledger is back as it stood when the stick went into the safe.", "A restore is only as private as the network you restore onto."] }
    ]
  }
  ```
  The stick source has no `outcomeTone`, so the panel is green when the hub was unplugged first and amber when not
  (`backup-recovery-minigame.js` `showOutcomeScreen`). The console locks to the first source confirmed
  (`backup_recovery_source`, `:108-117`); `t_sc4_backup` grants on either (§6).

**ERB helper for the minutes and the ledger (no design left: the data agent copies these lines).** Each of the two
records has a header, four lines (one per member, in suspect order) and a burnt line. `text` is the header plus the
four lines, joined with `\n`. `textVariants` holds one entry per non-empty subset of the four members (15 entries),
largest subsets first: its `condition` is the strict conjunction over all four members of
`globalVars.deduction_faded_sc4_<role>_<slot>` (in the subset) or `!globalVars.deduction_faded_sc4_<role>_<slot>` (not
in it), joined by ` && `; its `value` is the header plus, for each member in order, the burnt line if in the
subset, else that member's line. Write it as an ERB loop over `[0,1,2,3].combination(k)` for k = 4 down to 1.
- Minutes (`<slot>` = `meeting`). Header: "Chapter of the Grey Bell. Minutes of the closed meeting before the vigil, taken by the verger." Lines: choir "Present: H. C., choir mistress."; verger "Present: B. O., verger (taking these minutes)."; scholar "Absent: Dr L. V., visiting scholar (not of the inner circle)."; treasurer "Present: G. H., treasurer." Burnt line: "[A line here is burnt away.]"
- Ledger (`<slot>` = `fund`). Header: "VIGIL FUND LEDGER (treasurer's copy). Payments this year:" Lines: choir "H. C., choir mistress: stipend, paid quarterly."; verger "B. O., verger: nothing paid. The verger serves unpaid."; scholar "Dr L. V., visiting scholar: research grant, paid quarterly."; treasurer "G. H., treasurer: honorarium, paid quarterly." Burnt line: "[Line deleted.]"

Members appear by **initials and role only** in both records: DL32 reads every object's `textVariants`
(`deduction.rb` `tie_texts`, `:1599-1619`), and a surname beside "closed", "meeting", "paid", "vigil" or "fund" is an
error. The text is cosmetic: the grant comes from the per-cell triggers (§6), which read the same globals.

The safe, the two laptops and the two doors are the only locks. The key ring (§3) and the start lockpick open both
doors; the post-it opens the safe and both laptops (P-d: one post-it, two identical laptops).

**§0.6 ticks (objects).** [x] No locked object grants from `triggerOnInteract` (DL25); no object with contents, a
minigame or `takeable` grants from it (DL26). [x] The one picked-up clue note (`sc4_key_register`) is `takeable: true,
readable: true` with `text` (SR5-2); the ledger and the letter are `text_file`s in `contents` granted through
`onRead.setVariable`, not pickups. [x] The case file's mode is in `minigameData` (DL20b).

## 3. NPC records

Sprites are existing characters with `_talk` and `_visemes` sheets (checked in `public/break_escape/assets/characters/`);
none is a starter sprite, and none repeats SC1's cast. Every person NPC has `npcType: "person"`, `spriteSheet`,
`spriteTalk: "assets/characters/<sheet>_talk.png"`, `spriteVisemes: "assets/characters/<sheet>_visemes.png"`,
`storyPath: "scenarios/showcase_deduction_tamper/ink/<id>.json"`, `currentKnot: "start"`. No `voice` records yet.

| Id | `displayName` | `social.people` role | Room | `spriteSheet` |
|---|---|---|---|---|
| `sc4_choir` | Hester Crane | Choir mistress | nave | `vivian_ashby` |
| `sc4_verger` | Bertram Oakes | Verger, keeps the minutes | nave | `gareth_fairbairn` |
| `sc4_scholar` | Dr Linnet Vale | Visiting scholar | nave | `delphine_arvanitis` |
| `sc4_treasurer` | Gideon Hale | Treasurer | nave | `robert_vance` |
| `sc4_ringer` | Pip Arden | Bell-ringer | tower | `ffion_rees` |
| `sc4_hax` | HaX | Your handler | phone | avatar only |

`social.people`: these six, in this order, as `{ "id", "name", "role" }` (fixture A's shape, `:674`).

- **`sc4_ringer`** also has `"itemsHeld": [ { "type": "key", "id": "sc4_key_ring", "name": "Verger's key ring", "takeable": true, "opens_lock": "sc4_chapter_lock", "keyPins": [40, 55, 30, 50], "observations": "The verger's ring: vestry and library. He leaves it on the tower hook while he rings the hours." } ]`.
- **`sc4_hax`**: `"npcType": "phone"`, `"displayName": "HaX"`, `"avatar": "assets/characters/agent_hax_v2_headshot.png"`, `"phoneId": "player_phone"`, `"storyPath": "scenarios/showcase_deduction_tamper/ink/sc4_hax.json"`, `"currentKnot": "start"`, `"timedConversation": { "delay": 2000, "waitForEvent": "game_loaded", "targetKnot": "first_call", "skipIfGlobal": "sc4_hax_briefed", "setGlobalOnStart": "sc4_hax_briefed" }` (fixture A's handler, `test_social_deduction_a/scenario.json.erb:338-352`). No `spriteSheet`, no `unlockable` (no end-game room), no `ring`, no `voiced`.
- **`social.characters.sc4_ringer`** (the witness block; SR1-24's numbers):
  `influence: { global: "sc4_ringer_influence", min: -100, max: 100, start: 0 }`; thresholds
  `wary` at −30 (`setGlobal sc4_ringer_wary true, clearOnRearm: true`), `refuses` at −60 (`endConversation`),
  `reports` at −60 (`setGlobal sc4_ringer_reported true`); `channels: { person: "sc4_ringer" }`; `syncedVars:
  ["sc4_ringer_wary", "sc4_ringer_reported", "sc4_ringer_questions", "sc4_ringer_kind_given"]`. Order in the array:
  wary, refuses, reports (both −60 cross in one move and fire in array order, `social-influence.js:118`). The four
  members have **no** `characters` entry (P-a: none carries the block).

Top level: `"player": { "id": "player", "displayName": "Agent", "spriteSheet": "female_hacker_hood_v2" }`;
`"narrator": { "id": "narrator", "skipTextValidation": true, "voice": { "name": "Algenib", "style": "Hushed pulp narrator, candles and old stone.", "language": "en-GB" } }`;
`"show_scenario_brief": "once"`; `"disableAttacks": true`; `"startItemsInInventory"`: the phone `{ "type": "phone",
"name": "Your phone", "takeable": true, "phoneId": "player_phone", "npcIds": ["sc4_hax"], "observations": "HaX is
on speed dial." }`, `{ "type": "lockpick", "name": "Lockpick", "takeable": true, "observations": "A slim set of
picks." }` and `{ "type": "fingerprint_kit", "name": "Fingerprint kit", "takeable": true, "observations": "Powder,
brush and lifting tape." }` (fixture D's three, `:28-52`).

## 4. The `social.deduction` block

Write it as below. Key order as in fixture A. Every `text`, `label` and string here is final.

```json
"deduction": {
  "title": "The Vigil",
  "verdictNoun": { "guilty": "Cultist", "clear": "Not a cultist" },
  "suspects": ["sc4_choir", "sc4_verger", "sc4_scholar", "sc4_treasurer"],
  "slots": [
    { "id": "meeting", "label": "The closed meeting", "perSuspect": "exactlyOne" },
    { "id": "fund",    "label": "The vigil fund",     "perSuspect": "exactlyOne" },
    { "id": "key",     "label": "The crypt key",      "perSuspect": "exactlyOne" }
  ],
  "clues": {
    "closed_meeting": { "slot": "meeting", "label": "at the closed meeting",    "count": 3, "clause": "at the closed meeting" },
    "absent":         { "slot": "meeting", "label": "absent from the meeting",  "count": 1 },
    "fund_paid":      { "slot": "fund",    "label": "paid from the vigil fund", "count": 3, "clause": "paid from the vigil fund" },
    "not_paid":       { "slot": "fund",    "label": "never paid from the fund", "count": 1 },
    "crypt_key":      { "slot": "key",     "label": "signed out the crypt key", "count": 2, "clause": "signed out the crypt key" },
    "no_key":         { "slot": "key",     "label": "never signed for the key", "count": 2 }
  },
  "profiles": [
    {
      "id": "bellwarden",
      "label": "Bellwarden",
      "text": "Was at the closed meeting, was paid from the vigil fund, and signed out the crypt key.",
      "parts": { "join": "all", "items": ["Was at the closed meeting", "was paid from the vigil fund", "signed out the crypt key"] },
      "rule": { "all": [ { "has": "closed_meeting" }, { "has": "fund_paid" }, { "has": "crypt_key" } ] }
    }
  ],
  "solution": { "sc4_choir": "bellwarden", "sc4_verger": null, "sc4_scholar": null, "sc4_treasurer": "bellwarden" },
  "brief": { "source": "scenario_brief" },
  "verdicts": { "allowed": ["accuse", "act"], "when": "anytime", "reveal": "end" },
  "closeHint": "Every member has a verdict. When the last bell has rung, call HaX and go down to the crypt.",
  "closeRoute": "How this case closes: after the last bell, call HaX and go down to the crypt. Anyone you haven't named is cleared.",
  "stakes": {
    "rigidity": "costly",
    "disclosure": "brief",
    "briefText": "Name a member, by word or by bell, and the others will know you're looking.",
    "onRightGuilty": [
      { "type": "deduction_tamper", "facts": ["sc4_verger_meeting", "sc4_choir_fund", "sc4_scholar_meeting", "sc4_treasurer_fund"],
        "text": "They know who you suspect.",
        "emptyText": "They know who you suspect. There is nothing left for them to burn.",
        "at": "verdict", "_why": "fires on every guilty call so the toast tells the player nothing about the truth (outcome parity)" }
    ],
    "onWrongGuilty": [
      { "type": "deduction_tamper", "facts": ["sc4_verger_meeting", "sc4_choir_fund", "sc4_scholar_meeting", "sc4_treasurer_fund"],
        "text": "They know who you suspect.",
        "emptyText": "They know who you suspect. There is nothing left for them to burn.",
        "at": "verdict", "_why": "fires on every guilty call so the toast tells the player nothing about the truth (outcome parity)" }
    ],
    "onMissedGuilty": [],
    "onRightClear": [],
    "solvedTask": "sc4_case_solved",
    "scoreLine": true,
    "onClose": [
      { "type": "complete_task", "taskId": "sc4_case_closed" },
      { "type": "set_global", "key": "sc4_bells_live", "value": false },
      { "type": "set_global", "key": "sc4_ending", "value": true }
    ]
  },
  "tamperText": "Ash in the vestry grate. A record is gone. The case file shows what was lost.",
  "nudge": true,
  "strings": {
    "stakesCostly": "Stakes: a wrong call will change what you can do next. Right or wrong, every name you give tells the Chapter you're looking.",
    "verdictRecorded": "Verdict recorded: <name>, <kind word>. Whether you were right, you'll learn in the crypt.",
    "noBlameMissedClue": "A record that burnt before you reached it is not a failure of judgement. The debrief shows where its copy was.",
    "noBlameAllRight": "Every call matched the evidence. The wardens have the right people."
  },
  "debrief": {
    "closingLine": "Burning a page does not destroy what was on it while a copy survives: a draft in a shredder, a ledger in a backup. But a backup they can reach is a backup they can watch, so unplug first and restore from something they never touched. And every name you gave warned them, right or wrong.",
    "notes": [
      { "suspect": "sc4_verger",    "condition": "globalVars.deduction_outcome_sc4_verger === 'wrong_guilty'",     "text": "Bertram Oakes sat in the closed meeting to take the minutes, but the fund never paid him and he never signed for the crypt key." },
      { "suspect": "sc4_scholar",   "condition": "globalVars.deduction_outcome_sc4_scholar === 'wrong_guilty'",    "text": "Dr Vale is paid a research grant, but she was not at the closed meeting and never signed for the crypt key." },
      { "suspect": "sc4_treasurer", "condition": "globalVars.deduction_outcome_sc4_treasurer === 'missed_guilty'", "text": "Gideon Hale fitted every line of the profile. The bells burnt the lines that showed it; the shredder and the backup had them all along." }
    ]
  }
}
```

Notes for the data agent:
- **No `guiltyCount`** (template: say why). Two members are guilty; with a count, the evaluator would mark Hale
  guilty by elimination once Crane is decided and Oakes and Vale are cleared, so the bells could never keep him
  open (§12, plan §5 fade table). The brief says nothing that states or implies a number (DL10,
  `deduction.rb:1310-1430`): it never writes "the cultist", "one of them" or a number word.
- `strings`: only these four, all in `OVERRIDABLE_KEYS` (`deduction-strings.js:14-17`); `stakesCostly` begins with
  the engine text (DL9, `deduction.rb:2709-2713`). `verdictRecorded` keeps both placeholders.
- `stakes`: the tamper in both lists makes the derived rigidity `costly` (`deduction_tamper` is play-changing,
  `deduction.rb:2714`). `at: "verdict"` lands it at the call under `reveal: "end"` (`deduction_case.rb:675-680`);
  its `_why` keeps DL9's warning quiet. No `retry`, `escalation`, `suspects` block or `onMissedGuilty` action: a
  missed cultist costs nothing in play and shows in the debrief and credits.
- `onClose` runs at Finish; `sc4_bells_live` false disarms every stall bell (their `authVar`), `sc4_ending` keys the
  credits (§9). No room is unlocked by the close (DL35 quiet).
- `tamperText` is the fallback; every tamper action carries its own `text`, so it shows only if one is lost.
- No `onEarn`, `favours`, `markedLabel`, `allowEarly`, `escalation` or `commandBoard` at deduction level (the vigil
  log is an object, §2.1). `social.intelFacts`: §5.

## 5. Cells and routes

Cell ids are `sc4_<role>_<slot>` (P-i). Each fact has `text`, `label`, `subject` (the suspect), `source`, `timeline`
(the vigil log's row, DL27) and `deduction: { suspect, clue, routes }`. Every `object` and `trigger` route has
`place` (DL18); an `npc` route has none. Route shapes: `{ "via": "trigger", "id": "t_sc4_minutes_verger", "room":
"sc4_vestry", "place": "the minutes on the vestry desk", "closedBy": "deduction_faded_sc4_verger_meeting" }`;
`{ "via": "npc", "id": "sc4_ringer", "closedBy": "deduction_faded_sc4_verger_meeting" }`.

**Rooms (§0.6, SR5-1).** Every trigger route whose trigger listens on a global declares `room` (marked **R** below):
the nine minutes, ledger and letter routes (their globals come from `onRead.setVariable`, which the route tracer
cannot see, `deduction_routes.rb:273-301`) and, for uniformity, the shredder and backup routes (the tracer would
find those, `:296`, `:280-283`; the declared room is read first, `:199`). The chalice and register triggers are
placed through `where.objectId` / `where.itemId`.

**Fadable cells (in some tamper list, §6):** all four `meeting` and all four `fund` cells. The four `key` cells are
in no list. Every non-recovery route of a fadable cell has `closedBy: "deduction_faded_<cell>"` (marked **C**);
the shredder and backup routes have none (DL7: the route that survives).

| Fact id | Suspect | Clue | `label` | `text` | `source` | `timeline` | Routes (kind, id, room, place) |
|---|---|---|---|---|---|---|---|
| `sc4_choir_meeting` | choir | `closed_meeting` | Crane: at the closed meeting | Hester Crane sat in the closed meeting before the vigil. | `sc4_chalice` | 21:00 H. Crane at the closed meeting | trigger `t_sc4_chalice` (nave), "the chalice on the altar rail" **C**; npc `sc4_ringer` (fallback topic) **C**; trigger `t_sc4_minutes_choir` **R** vestry, "the minutes on the vestry desk" **C**; trigger `t_sc4_shred` **R** vestry, "the draft in the vestry shredder" |
| `sc4_verger_meeting` | verger | `closed_meeting` | Oakes: at the closed meeting | Bertram Oakes sat in the closed meeting and took the minutes. | `sc4_minutes` | 21:00 B. Oakes took the minutes at the closed meeting | npc `sc4_ringer` **C**; trigger `t_sc4_minutes_verger` **R** vestry, minutes place **C**; trigger `t_sc4_shred` **R** vestry, shredder place |
| `sc4_scholar_meeting` | scholar | `absent` | Vale: absent from the meeting | Dr Linnet Vale was not at the closed meeting. | `sc4_minutes` | 21:00 Dr L. Vale not at the closed meeting | trigger `t_sc4_minutes_scholar` **R** vestry, minutes place **C**; trigger `t_sc4_shred` **R** vestry, shredder place |
| `sc4_treasurer_meeting` | treasurer | `closed_meeting` | Hale: at the closed meeting | Gideon Hale sat in the closed meeting before the vigil. | `sc4_minutes` | 21:00 G. Hale at the closed meeting | trigger `t_sc4_minutes_treasurer` **R** vestry, minutes place **C**; trigger `t_sc4_shred` **R** vestry, shredder place |
| `sc4_choir_fund` | choir | `fund_paid` | Crane: paid from the fund | The vigil fund pays Hester Crane a choir stipend. | `sc4_ledger` | Quarter day: H. Crane's choir stipend paid | trigger `t_sc4_ledger_choir` **R** library, "the fund ledger on the treasurer's laptop" **C**; trigger `t_sc4_backup` **R** library, "the ledger restored from backup" |
| `sc4_verger_fund` | verger | `not_paid` | Oakes: never paid from the fund | The vigil fund has never paid Bertram Oakes: the verger serves unpaid. | `sc4_ledger` | Quarter day: nothing paid to B. Oakes | trigger `t_sc4_ledger_verger` **R** library, ledger place **C**; trigger `t_sc4_backup` **R** library, backup place |
| `sc4_scholar_fund` | scholar | `fund_paid` | Vale: paid a research grant | The vigil fund pays Dr Linnet Vale a research grant. | `sc4_grant_letter` | Quarter day: Dr L. Vale's research grant paid | npc `sc4_ringer` **C**; trigger `t_sc4_letter` **R** library, "the grant letter on the scholar's laptop" **C**; trigger `t_sc4_ledger_scholar` **R** library, ledger place **C**; trigger `t_sc4_backup` **R** library, backup place |
| `sc4_treasurer_fund` | treasurer | `fund_paid` | Hale: paid an honorarium | The vigil fund pays Gideon Hale a treasurer's honorarium. | `sc4_ledger` | Quarter day: G. Hale's honorarium paid | trigger `t_sc4_ledger_treasurer` **R** library, ledger place **C**; trigger `t_sc4_backup` **R** library, backup place |
| `sc4_choir_key` | choir | `crypt_key` | Crane: signed out the crypt key | Hester Crane signed out the crypt key tonight. | `sc4_key_register` | 22:15 H. Crane signed out the crypt key | trigger `t_sc4_register` (vestry), "the crypt-key register in the vestry" |
| `sc4_verger_key` | verger | `no_key` | Oakes: never signed for the key | Bertram Oakes has never signed for the crypt key this year. | `sc4_key_register` | This year: B. Oakes never signed for the crypt key | trigger `t_sc4_register`, same place |
| `sc4_scholar_key` | scholar | `no_key` | Vale: never signed for the key | Dr Linnet Vale has never signed for the crypt key. | `sc4_key_register` | This year: Dr L. Vale never signed for the crypt key | trigger `t_sc4_register`, same place |
| `sc4_treasurer_key` | treasurer | `crypt_key` | Hale: signed out the crypt key | Gideon Hale signed out the crypt key tonight. | `sc4_key_register` | 22:40 G. Hale signed out the crypt key | npc `sc4_ringer`; trigger `t_sc4_register`, same place |

Route counts for the data agent: nine **R**-and-**C** per-cell routes (four minutes, four ledger, the letter), plus
`t_sc4_shred` (four cells) and `t_sc4_backup` (four cells) with **R** and no **C**, the chalice **C**, Pip's three
**C** routes (choir and verger meeting, scholar fund) and her one open route (treasurer key), and the register's
four open routes.

**DL32 shipped-text rule.** The lint reads object names and observations, NPC item names, trigger and timer
messages, credits and closing cards, and errors when one names a suspect beside a word of that suspect's
not-yet-open clue. So none of those strings names a member (first name, surname or id); roles and initials are
fine, and the tamper `text`s and hints in §6 name nobody. Names live in note and file `text` (never in `textVariants`), the
shredder `content`, the stall bells' `minigameData` (`label`, `confirmDesc`), fact text and ink.

**§0.6 ticks (routes).** [x] `room` on every global-change trigger route (nine required, two for uniformity; SR5-1).
[x] `place` on every `object` and `trigger` route (DL18). [x] `closedBy` on every non-recovery route of the eight
fadable cells; the recovery routes (shredder, backup) are one batch each with no `closedBy` and no condition.
[x] `deduction_faded_<cell>` declared `false` for all eight (§7).

## 6. Triggers and timers

Payload keys are the real ones: `item_picked_up:<type>` carries `itemId` (`interactions.js:2181-2187`,
`container-minigame.js:2578`); `global_variable_changed:<name>` carries `value` (`interactions.js:2079-2083`,
`container-minigame.js:2568-2572`, the global writer); `fingerprint_identified:<owner>` and
`fingerprint_collected:<owner>` carry `objectId` and `identified` (`systems/biometrics.js:90-98`); `npc_reported`
carries `character` (`social-influence.js:736`). Every trigger sets `"once": true` explicitly (fixture D's habit). A
trigger whose `condition` fails is not used up (`scenario-triggers.js:110-116`). Conditions are in the strict
grammar (`utils/global-condition.js:71-121`).

**Tamper rule** (`deduction-runtime.js:987-1006`): a tamper fades the first fact of its list that is neither held
nor faded, writes both fade globals at once, and toasts its `text`; with nothing left it toasts `emptyText` (when
given) and fades nothing; after the close it toasts nothing.

| Id | `on` | `where` | `condition` | Actions |
|---|---|---|---|---|
| `t_sc4_chalice` | `fingerprint_identified:sc4_choir` | `{ "objectId": "sc4_chalice" }` | `!globalVars.deduction_faded_sc4_choir_meeting` | `grant_facts ["sc4_choir_meeting"]`, place "the chalice on the altar rail" |
| `t_sc4_chalice_smudged` | `fingerprint_collected:sc4_choir` | `{ "objectId": "sc4_chalice", "identified": false }` | none | `set_global sc4_chalice_smudged true`; `hint`, title "The Vigil", message "That print didn't give a name. Pip set the chalice out for the closed meeting: ask her who drank from it." |
| `t_sc4_chalice_wiped` | `global_variable_changed:deduction_faded_sc4_choir_meeting` | `{ "value": true }` | none | `remove_world_item`, `"item": "sc4_chalice"`, `"roomId": "sc4_nave"` (the wiped twin shows through its `revealOnGlobal`; `apply-actions.js:532-558` persists the removal) |
| `t_sc4_register` | `item_picked_up:notes` | `{ "itemId": "sc4_key_register" }` | none | `grant_facts ["sc4_choir_key", "sc4_verger_key", "sc4_scholar_key", "sc4_treasurer_key"]`, place "the crypt-key register in the vestry" |
| `t_sc4_minutes_choir` | `global_variable_changed:sc4_minutes_read` | `{ "value": true }` | `!globalVars.deduction_faded_sc4_choir_meeting` | `grant_facts ["sc4_choir_meeting"]`, place "the minutes on the vestry desk" |
| `t_sc4_minutes_verger` | the same | the same | `!globalVars.deduction_faded_sc4_verger_meeting` | `grant_facts ["sc4_verger_meeting"]`, same place |
| `t_sc4_minutes_scholar` | the same | the same | `!globalVars.deduction_faded_sc4_scholar_meeting` | `grant_facts ["sc4_scholar_meeting"]`, same place |
| `t_sc4_minutes_treasurer` | the same | the same | `!globalVars.deduction_faded_sc4_treasurer_meeting` | `grant_facts ["sc4_treasurer_meeting"]`, same place |
| `t_sc4_shred` | `global_variable_changed:sc4_shred_done` | `{ "value": true }` | none | `grant_facts` the four `meeting` cells, place "the draft in the vestry shredder" (one batch, one toast; the recovery route) |
| `t_sc4_ledger_choir` | `global_variable_changed:sc4_ledger_read` | `{ "value": true }` | `!globalVars.deduction_faded_sc4_choir_fund` | `grant_facts ["sc4_choir_fund"]`, place "the fund ledger on the treasurer's laptop" |
| `t_sc4_ledger_verger` | the same | the same | `!globalVars.deduction_faded_sc4_verger_fund` | `grant_facts ["sc4_verger_fund"]`, same place |
| `t_sc4_ledger_scholar` | the same | the same | `!globalVars.deduction_faded_sc4_scholar_fund` | `grant_facts ["sc4_scholar_fund"]`, same place |
| `t_sc4_ledger_treasurer` | the same | the same | `!globalVars.deduction_faded_sc4_treasurer_fund` | `grant_facts ["sc4_treasurer_fund"]`, same place |
| `t_sc4_letter` | `global_variable_changed:sc4_letter_read` | `{ "value": true }` | `!globalVars.deduction_faded_sc4_scholar_fund` | `grant_facts ["sc4_scholar_fund"]`, place "the grant letter on the scholar's laptop" |
| `t_sc4_backup` | `global_variable_changed:backup_restore_initiated` | `{ "value": true }` | none | `grant_facts` the four `fund` cells, place "the ledger restored from backup" (fixture D's `t_d_backup`, `:403-415`; the console writes this global for either source, before anything else, `backup-recovery-minigame.js` `commitSelection`) |
| `t_sc4_reinfected` | `global_variable_changed:backup_reinfected` | `{ "value": true }` | `!globalVars.deduction_closed` | `deduction_tamper`, `facts ["sc4_choir_meeting", "sc4_verger_meeting", "sc4_scholar_meeting", "sc4_treasurer_meeting"]`, `text` "Someone on the network saw the restore. A page of the minutes is gone.", `emptyText` "They saw the restore. There was nothing left to burn." |
| `t_sc4_bell_1` | `global_variable_changed:sc4_bell_1_go` | `{ "value": true }` | `!globalVars.deduction_closed` | `set_global sc4_bell_1 true`; `deduction_tamper` A `facts ["sc4_treasurer_meeting", "sc4_scholar_meeting"]`, `text` "A page of the minutes curls in the vestry grate.", `emptyText` "They came for the minutes. You already have them."; `deduction_tamper` B `facts ["sc4_scholar_meeting", "sc4_treasurer_meeting"]`, `text` "Then another." (no `emptyText`: silent when empty) |
| `t_sc4_bell_2` | `global_variable_changed:sc4_bell_2_go` | `{ "value": true }` | `!globalVars.deduction_closed` | `set_global sc4_bell_2 true`; tamper A `facts ["sc4_treasurer_fund", "sc4_verger_fund"]`, `text` "A line of the ledger is gone.", `emptyText` "They came for the ledger. You already have it."; tamper B `facts ["sc4_verger_fund", "sc4_treasurer_fund"]`, `text` "And a second." (no `emptyText`) |
| `t_sc4_last_bell` | `global_variable_changed:sc4_last_bell_go` | `{ "value": true }` | none | `set_global sc4_last_bell true` (first: cancels the bell-3 timer); `deduction_tamper` `facts ["sc4_treasurer_meeting", "sc4_scholar_fund", "sc4_choir_meeting", "sc4_verger_fund"]`, `text` "The last bell. Someone tidied as it rang.", `emptyText` "They came for the records. You already have them."; `hint`, title "The Vigil", message "The vigil is gathering at the crypt stair. Call HaX when you're ready to follow." |
| `t_sc4_pip_told` | `global_variable_changed:sc4_ringer_reported` | `{ "value": true }` | `!globalVars.deduction_closed` | `deduction_tamper` `facts ["sc4_choir_fund", "sc4_verger_meeting", "sc4_treasurer_meeting", "sc4_scholar_fund"]`, `text` "Pip told someone you were asking. Something's gone from the records." (no `emptyText`, as the plan) |
| `t_sc4_pip_pressed` | `npc_reported` | `{ "character": "sc4_ringer" }` | none | `set_global sc4_pip_pressed true` (the vigil log's "Pressed" row; no toast) |

Notes:
- **Bells 1 and 2 run two tampers each, each list led by its target** (SR3-3): with neither cell held, A fades
  Hale's cell and B the innocent's (P-h). Once neither cell of the pair is left (held, or faded earlier by
  another list), A shows its `emptyText` and B, having none, is silent.
- **The `reports` band** (a natural crossing to −60) and **the press** (`#report:pressed`, a forced report) both run
  the `reports` threshold's effect, which writes `sc4_ringer_reported` (`social-influence.js:714-737`: `report()`
  runs the threshold's effects); `npc_reported` is emitted only on the forced report. So the tamper listens on the
  global (one path, once) and `t_sc4_pip_pressed` covers S18's `npc_reported` `where.character` with a state write
  (§15).
- No trigger reads `se_intel_<cell>` (DL32 hooks, `deduction.rb:1556-1566`).
- Pickup triggers: `t_sc4_register` only. No needs-system carry exists in this case, so EQ16 (a `where.itemId`
  breaks a carry) and EQ17 do not apply; no room relies on a neighbour loading early.

`timers` (fixture D's pattern, `:540-645`; each sets a `_go` global or shows a warning):

| Id | `delayMs` | `cancelOnGlobal` | Actions |
|---|---|---|---|
| `sc4_bell_1_warn` | 130000 | `deduction_closed` | `hint`, title "The Vigil", message "The chapter clock whirs. It is about to strike one." |
| `sc4_bell_1_timer` | 150000 | `deduction_closed` | `set_global sc4_bell_1_go true` |
| `sc4_bell_2_warn` | 280000 | `deduction_closed` | `hint`, title "The Vigil", message "The chapter clock whirs. It is about to strike two." |
| `sc4_bell_2_timer` | 300000 | `deduction_closed` | `set_global sc4_bell_2_go true` |
| `sc4_bell_3_warn` | 420000 | `sc4_last_bell` | `hint`, title "The Vigil", message "Pip is climbing to the great bell. Half a minute to the last bell." |
| `sc4_bell_3_timer` | 450000 | `sc4_last_bell` | `set_global sc4_last_bell_go true` |

The bell rope's "Ring it" sets the same `sc4_last_bell_go`, so `t_sc4_last_bell` (once) runs one tamper however
bell 3 comes, and its first action cancels the timer (SR4-7). Bells 1 and 2 keep ringing after an early bell 3 until
the close: the vigil is upstairs until the player goes down (HaX says so, §11.3).

**§0.6 ticks (triggers).** [x] One trigger per cell for the minutes and the ledger (SR4-3), each with its fade
condition. [x] Timed tampers: timers with `cancelOnGlobal`, triggers reading `!globalVars.deduction_closed` (bells 1
and 2, the restore tamper and the report tamper); bell 3 fires once (SR4-7). [x] No condition on any server-run
stakes action (DL34). [x] No `onEarn` (DL36 N/A); no end-game room (DL35 N/A).

## 7. Declared globals (`globalVariables`)

Every one is read or written somewhere. `<s>` is `sc4_choir`, `sc4_verger`, `sc4_scholar`, `sc4_treasurer`.

- Intel (12, `false`): `se_intel_<fact>` for each fact of §5.
- Case, server-written: `deduction_closed` false; `deduction_verdict_<s>` "" ×4 (the members' accuse gates read
  them); `deduction_outcome_<s>` "" ×4 (debrief notes); `deduction_decidable_<s>` false ×4 (HaX's nudge lines);
  `deduction_solved` false; `deduction_wrong_calls` 0; `deduction_missed` 0 (credits).
- Fades (8, `false`, DL7): `deduction_faded_sc4_<role>_meeting` and `deduction_faded_sc4_<role>_fund` for the four
  roles. Not the four `key` cells: no list holds them (§15: the plan's "twelve" is eight).
- Witness: `sc4_ringer_influence` 0, `sc4_ringer_questions` 0, `sc4_ringer_wary` false, `sc4_ringer_reported` false,
  `sc4_ringer_kind_given` false, `sc4_ringer_latched` false (declared as fixtures B and D do).
- Story: `sc4_hax_briefed` false; `sc4_ringer_thanked` false; `sc4_chalice_smudged` false; `sc4_minutes_read`,
  `sc4_ledger_read`, `sc4_letter_read` false; `sc4_shred_done` false; `sc4_bell_1_go`, `sc4_bell_2_go`,
  `sc4_last_bell_go` false; `sc4_bell_1`, `sc4_bell_2`, `sc4_last_bell` false; `sc4_pip_pressed` false;
  `sc4_bells_live` **true**; `sc4_bell_choir_tolled`, `sc4_bell_verger_tolled`, `sc4_bell_scholar_tolled`,
  `sc4_bell_treasurer_tolled` false; `sc4_ending` false (written only by `onClose`; DL33).
- Backup console (engine names, fixture D's set, `:219-224`): `network_isolated` **false** (the hub is plugged in at
  the start; fixture D starts it true), `backup_restore_initiated` false, `backup_recovery_source` "",
  `recovery_eta_hours` 0, `backup_reinfected` false.
- Not declared: `mission_failed` (no `fail_mission` in this case).

## 8. The board object

One board: `sc4_case_file` in the nave (§2.1), `"minigameData": { "mode": "deduction" }`, no `allowSubmit` (no
`final` verdict; DL20 would error). HaX's ink opens the same board for viewing with
`#trigger_minigame:case-file|mode=deduction`. Verdicts come from the members' own stories (`accuse`) and the four
stall bells (`act`); the close comes from HaX (`#verdict_close`). The vigil log is a `command_board`, not a case
board (DL27, §2.1).

**§0.6 tick (board).** [x] `"minigameData": { "mode": "deduction" }`, no top-level `mode` (DL20b).

## 9. Objectives, credits and ending

`objectives`: one aim.

```json
{ "aimId": "sc4_case", "title": "The Vigil",
  "description": "Find the cultists keeping the vigil before the records burn, then go down to the crypt with HaX.",
  "status": "active", "order": 0, "missionConclusion": true,
  "conclusionScreen": { "type": "bond_visualiser", "bondVisualiserOpts": { "headerText": "CASE CLOSED" } },
  "tasks": [
    { "taskId": "sc4_case_solved", "title": "Name every cultist, and nobody else", "type": "manual", "status": "active" },
    { "taskId": "sc4_case_closed", "title": "Go down to the crypt", "type": "manual", "status": "active" } ] }
```

No optional task (no ending-check prompt at Finish). Finish concludes the mission in the ordinary way (no §0.4
pattern): `onClose` sets `sc4_ending`, which the music events key on, so `finishEnds` is true
(`deduction_case.rb` `deduction_finish_ends?`). A costly case may not end on a COMPLETE or SUCCESS header (DL9,
`deduction.rb:2715`): hence `bond_visualiser` with "CASE CLOSED".

`creditsOverlay: { "ticker": ["CASE CLOSED", "THE VIGIL"] }`.

`music.events` (fixture D's shape, `:89-160`). The outcome globals are written at disclosure, before Finish runs
`onClose` (`deduction_case.rb:715-727`), so both conditions are settled when `sc4_ending` fires.

1. **All right**: `"trigger": "global_variable_changed:sc4_ending"`, `"condition": "globalVars.deduction_solved"`,
   `"playlist": "victory"`, `"outcome": "contained"`, `autoStop`, `disableClose`, `fade` all true,
   `"headerText": "CASE CLOSED"`, `closingCard.lines`: "The wardens took the hooded ones down the crypt stair, and
   the vigil ended at dawn." / "In the vestry, the grate stayed cold." `credits`: `{ "text": "THE VIGIL", "style":
   "title" }`, `{ "text": "CASE CLOSED", "style": "subtitle" }`, `{ "text": "" }`, `{ "text": "Every call was right.
   Nothing they burnt stayed burnt." }`.
2. **Not all right**: the same trigger, `"condition": "!globalVars.deduction_solved"`, `"playlist": "end"`,
   `"outcome": "active"`, the same three flags, `"headerText": "THE VIGIL WENT DOWN"`, `closingCard.lines`: "The
   vigil went down to the crypt with its candles." / "Somewhere below, a bell rang that nobody pulled." `credits`:
   `{ "text": "THE VIGIL WENT DOWN", "style": "title" }`, `{ "text": "THE VIGIL", "style": "subtitle" }`,
   `{ "text": "" }`, `{ "text": "You gave the wardens someone who had done nothing.", "condition":
   "globalVars.deduction_wrong_calls >= 1" }`, `{ "text": "A cultist walked down to the crypt and nobody stopped
   them.", "condition": "globalVars.deduction_missed >= 1" }`.

No credits line, closing card or header names a member (DL32) or says how many were guilty.

## 10. `mission.json`

```json
{
  "display_name": "Showcase: The Vigil",
  "description": "A deduction showcase: a night vigil in a chapter house, four members, and a clock that strikes as records burn. Shows tampering and recovery: the shredder, a backup the attacker can watch, an offline restore, and accusations that warn the guilty.",
  "difficulty_level": 1,
  "secgen_scenario": null,
  "collection": "testing",
  "scoring": "tasks"
}
```

`scoring` stays `"tasks"` (DL9(g): `scoreLine` needs it). No `endingCheck` key.

### 10.1 The brief (`scenario_brief`, verbatim)

> The Chapter of the Grey Bell keeps its vigil tonight, and the cult is inside it. Every time the chapter
> clock strikes, someone slips a record into the vestry grate. At the last bell the vigil goes down to the crypt,
> and you go with it. You can ring that bell yourself when you're sure.
>
> Bellwarden: Was at the closed meeting, was paid from the vigil fund, and signed out the crypt key.
>
> Name a member, by word or by bell, and the others will know you're looking.
>
> Any member who fits the profile is a cultist. Above each member's stall hangs a bell: tolling it hands that member
> to the Chapter's wardens. A wrong guess at a password never burns anything.

One JSON string; paragraphs joined with `\n\n`; the line wraps above are not in the text. It carries the profile
text and `briefText` verbatim (DL9(d), DL10), names no number of cultists (no `guiltyCount`, DL10), and warns
accusations, tolls and the bells (P-l).

## 11. Ink: knot lists per NPC

The ink agent writes the dialogue; this section fixes structure, grants, tags, gates and tone. Files:
`ink/sc4_ringer.ink`, `sc4_hax.ink`, `sc4_choir.ink`, `sc4_verger.ink`, `sc4_scholar.ink`, `sc4_treasurer.ink`, each
compiled to `.json` beside it.

### 11.0 Rules for every story

- Fixture B's hub convention: `start` says its line once and diverts to `hub.topics`; the re-entry line lives in
  knot `hub`; every exit is a reply line carrying `#exit_conversation` that then diverts to `hub.topics` (never a
  bare `-> END`; dialoguelint `blank-reentry`, `exit-no-reply`).
- Person lines carry the speaker prefix (`Pip:`, `Hester Crane:`, `Bertram Oakes:`, `Dr Vale:`, `Gideon Hale:`); a
  stage action is a `Narrator:` line. HaX's phone lines carry **no** self-prefix (`phone-self-prefix`). At most 24
  words a line. UK English, plain words; pulp colour from nouns (candles, stone, ash), not from adjectives piled up.
- A granted line is followed by at least one more line before the hub, so a gate that reads the fact sees it
  (`README_ink_best_practices.md` "Deduction Tags").
- **The `~` rule for in-chat gates.** Wherever a story sets a global that a gate in the same conversation reads, it
  writes `~ <global> = true` and the line with `#set_global:<global>:true` on the same beat (EQ9). Applies to
  `sc4_ringer_thanked` and `sc4_hax_briefed`.
- **Key lines carry their own condition** (plan §0.3, SR2-12): Pip's line that hands over the key ring sits inside a
  multi-line block `{ sc4_ringer_thanked: ... }`. Never an inline `{x: text}` with a tag inside it.
- **Faded variants (P-k, DL7).** A witness line that grants a fadable cell sits inside a multi-line block
  `{ not deduction_faded_<cell>: <grant line and its follow-up> - else: <faded variant> }`. DL7 reads the
  `{not deduction_faded_<cell>` test (`deduction.rb:1745-1757`).
- Every global a story reads is a `VAR` with the scenario default. Story-local VARs (Pip's `_moot` flags) are not
  scenario globals and are not declared in the scenario.
- Verdict tags: `#verdict:accuse` only, in each member's own story (no suspect named, DL12); `#verdict_close` only in
  HaX's story, after a "Not yet" sibling. No `#verdict:act`, `#verdict:trust`, `#verdict:report`,
  `#deduction_favour` or `#ending_check`.
- Truth only (SO-S12, DL31): every `#grant_fact` line is true whatever the speaker's motive; no member grants a
  clue; no member's word clears them; Pip grants only what she saw herself.
- P-j: every choice that can act (accuse, close) is behind `not deduction_closed`; Pip's and the members' `start`
  and `hub` divert to `after_close` first once the case is closed, so no clue ask is reachable after it.

### 11.1 `sc4_ringer` (Pip Arden, witness)

`EXTERNAL se_influence(delta, reason)` with the fallback function (`~ return 0`). VARs (scenario globals):
`sc4_ringer_influence` 0, `sc4_ringer_questions` 0, `sc4_ringer_wary` false, `sc4_ringer_reported` false,
`sc4_ringer_kind_given` false, `sc4_ringer_thanked` false, `sc4_chalice_smudged` false, `deduction_closed` false,
`se_intel_sc4_treasurer_key`, `se_intel_sc4_verger_meeting`, `se_intel_sc4_scholar_fund`,
`se_intel_sc4_choir_meeting` (false), `deduction_faded_sc4_verger_meeting`, `deduction_faded_sc4_scholar_fund`,
`deduction_faded_sc4_choir_meeting` (false). Story-local VARs: `sc4_ringer_meeting_moot`, `sc4_ringer_fund_moot`,
`sc4_ringer_cup_moot` (false).

| Knot | Purpose | Grants and tags | Gate |
|---|---|---|---|
| `start` | Bright, nervous greeting from the ringing chamber: she has the bells tonight and the verger's keys on the hook | none | entry, once |
| `hub` | Re-entry line; a clipped variant when `sc4_ringer_wary` | none | — |
| `hub.topics` | In this order: "Who signed for the crypt key?" → `ask_key`; "Who sat in the closed meeting?" → `ask_meeting`; "Who is paid from the vigil fund?" → `ask_fund`; "Who drank from the chalice?" → `ask_cup`; "What did you hear in the vestry?" → `ask_vestry`; the kind word → `kind_word`; "Leave it there." → `leave` | none | `ask_key`: `{not se_intel_sc4_treasurer_key}` and **no other condition** (so DL8 counts her key grant as an opening fact: `npc_grant_open?` accepts only her own `se_intel_`, questions, wary and influence terms, `deduction.rb:2187-2195`); `ask_meeting`: `{not se_intel_sc4_verger_meeting and not sc4_ringer_meeting_moot}`; `ask_fund`: `{not se_intel_sc4_scholar_fund and not sc4_ringer_fund_moot}`; `ask_cup`: `{sc4_chalice_smudged and not se_intel_sc4_choir_meeting and not sc4_ringer_cup_moot}`; `ask_vestry` ungated (sticky); kind word `{not sc4_ringer_kind_given}`; leave ungated. After the close no topic is reachable: `start` and `hub` divert to `after_close` first (P-j) |
| `ask_key` | Wary check first (`{sc4_ringer_wary: -> wary_key}`). Grant: she held the lamp while Mr Hale signed for the crypt key at twenty to eleven, then rang him down to the door. One neutral, non-granting line naming the other three and carrying no slot information (R1 M1, m2): "Miss Crane, Mr Oakes, Dr Vale? I only saw who I rang down. The register has the rest." | `#grant_fact:sc4_treasurer_key` on the seeing line | → `charge` |
| `ask_meeting` | Wary check first (→ `wary_meeting`). Then `{ not deduction_faded_sc4_verger_meeting: … - else: … }`. **Grant branch:** she carried Mr Oakes's minute book into the closed meeting and saw him at the table with his pen. One neutral line naming the other three, no slot information (R1 M1): "The door shut on me before I saw who else sat down. Miss Crane, Mr Hale, Dr Vale: you'll want the minutes for them." **Faded branch:** `~ sc4_ringer_meeting_moot = true`, then her line: "Oakes's minute book? I carried something in. Someone's asked me not to say what. Ask the minutes." Grants nothing | grant branch: `#grant_fact:sc4_verger_meeting` | → `charge` (both branches) |
| `ask_fund` | Wary check first (→ `wary_fund`). Then `{ not deduction_faded_sc4_scholar_fund: … - else: … }`. **Grant branch:** she pays Dr Vale's grant at the tower door each quarter-day, an envelope from the vigil fund. One neutral line naming the other three, no slot information and no relayed denials (R1 M1, SO-S12): "The rest of the fund is Mr Hale's business, his and the ledger's. I only carry the scholar's envelope. Miss Crane and Mr Oakes I couldn't tell you." **Faded branch:** `~ sc4_ringer_fund_moot = true`; "The scholar's grant? It's in the ledger, if the ledger's still there." Grants nothing | grant branch: `#grant_fact:sc4_scholar_fund` | → `charge` |
| `ask_cup` | The lost-lift fallback (DL28). Wary check first (→ `wary_cup`). Then `{ not deduction_faded_sc4_choir_meeting: … - else: … }`. **Grant branch:** she set the chalice out for the closed meeting and Miss Crane drank first, as the senior member present. One neutral line naming the other three, no slot information: "Mr Hale, Mr Oakes, Dr Vale? I only set the cup down. I couldn't tell you who else lifted it." **Faded branch:** `~ sc4_ringer_cup_moot = true`; "The chalice? Someone's polished it. Whoever drank, the silver doesn't remember now." Grants nothing | grant branch: `#grant_fact:sc4_choir_meeting` | → `charge` |
| `ask_vestry` | The sticky charged topic: she heard paper tearing and the grate door clang, and footsteps she could not place. Grants nothing; names nobody; re-askable | none | → `charge` |
| `wary_key`, `wary_meeting`, `wary_fund`, `wary_cup` | `Narrator:` she has gone quiet, then her vague refusal (the same words in all four). Two choices: "I need to know now, Pip." → `press_<topic>`; "Leave it." → `hub.topics`. Costs nothing | none | reached from the topic when wary |
| `press_key`, `press_meeting`, `press_fund`, `press_cup` | The press (§3.3): a `Narrator:` line (she looks at the stairs), then the same grant as the topic (inside the same faded block for the three fadable ones; the faded branch also sets its `_moot` flag) with `#report:pressed` on the line after the grant; then a line that she will have to tell someone you asked. No influence change | the topic's `#grant_fact`, then `#report:pressed` | → `hub.topics` |
| `charge` | Every clue ask costs: `~ temp was_wary = sc4_ringer_wary`, `~ sc4_ringer_questions += 1`, `~ se_influence(-15, "pressed")`, then the tell only when wary was crossed on this beat: `Narrator:` "Pip winds the bell rope round her wrist, tighter." | none | → `hub.topics` |
| `kind_word` | Choice text: thanking her for keeping the bells all night on her own. `~ sc4_ringer_kind_given = true`, `~ se_influence(20, "kind_word")`, `~ sc4_ringer_thanked = true`; a reply tagged `#set_global:sc4_ringer_thanked:true`; then the block `{ sc4_ringer_thanked: … }` holding her line that hands over the verger's key ring (vestry and library) with `#give_item:key`; then one more line | `#set_global:sc4_ringer_thanked:true`, `#give_item:key` | once (`not sc4_ringer_kind_given`) |
| `leave` | Short reply | `#exit_conversation` | → `hub.topics` |
| `after_close` | Reached from `start` and `hub` when `deduction_closed`: one line (the vigil has gone down; she is putting the ropes away), one choice "Goodnight, Pip." with `#exit_conversation` | `#exit_conversation` | `{deduction_closed: -> after_close}` first in `start` and `hub` |

Numbers (plan mechanics row, SR1-24): start 0; −15 on **every** clue ask and the sticky topic (no free first ask,
§15); kind word +20 once; `wary` at −30, `refuses` and `reports` at −60. Without the kind word: −15, −30 (wary at
the second clue ask), so the third topic shows the vague answer and the press. With the kind word first: 20, 5,
−10, −25 after all three clue topics, and the sticky topic once more makes −40 (wary). A faded variant still costs
its −15 (P-a's topic counts do not change). Pestering with the sticky topic reaches −60 (refuses, reports, the
`t_sc4_pip_told` tamper). DL6's own model (first ask free, `deduction.rb:2605-2621`) gives three answers before
wary for four charged clue topics, and the kind word (+20, `clearOnRearm`) lifts her back above −20, so DL6 stays
quiet.
Tone: young, quick, loyal to "Mr Oakes"; uses titles ("Miss Crane", "Mr Hale", "Mr Oakes", "Dr Vale"); never
guesses who did anything. P-c: each clue topic names all four members, one granting line and one neutral line naming the other three (R1 M1: the neutral lines say nothing about who was where, who paid, or who held a key, and relay nobody's own denial). Pip's neutral lines carry only atmosphere and character.

### 11.2 The four members (`sc4_choir`, `sc4_verger`, `sc4_scholar`, `sc4_treasurer`)

Identical shape (P-a, P-b). VARs: `deduction_closed` false, `deduction_verdict_<own id>` "". No `EXTERNAL`, no
grants, no tags except `#verdict:accuse`, `#set_global:sc4_bell_<role>_tolled:true` (on the accuse line) and `#exit_conversation`.

| Knot | Purpose | Gate |
|---|---|---|
| `start` | Router: `{deduction_closed: -> after_close}`; else the **warm line** (a greeting in their own voice) → `hub.topics` | entry, once |
| `hub` | Re-entry line; `{deduction_closed: -> after_close}` first | — |
| `hub.topics` | Exactly four choices, the same words for all four (the name differs only in the accuse choice): "Where were you before the vigil?" → `ask_before`; their own warm topic → `ask_own`; "I'm naming you to the wardens." → `accuse_warn`; "Leave it there." → `leave` | `accuse_warn`: `{deduction_verdict_<own id> == "" and not deduction_closed}`; the others ungated |
| `ask_before` | The **guarded line** (below), then one more line → `hub.topics` | — |
| `ask_own` | The warm topic: Crane, the plainsong she has rehearsed for the vigil since Easter; Oakes, the chapter-house roof he has patched for thirty years; Vale, the bell records she came to study, older than the building; Hale, the Chapter's first account book, 1662, in a hand nobody can read | — |
| `accuse_warn` | `Narrator:` line: naming a member to the wardens cannot be undone, and the others will hear of it. Two choices: "Name them. It can't be undone." → `accuse`; "Not yet." → `hub.topics` | — |
| `accuse` | `Narrator:` "You give the wardens a name." with `#verdict:accuse` and `#set_global:sc4_bell_<role>_tolled:true` (R1 m1: a member named by word has their stall bell closed, so it shows `alreadyActiveText`); then the member's reaction in their own voice, written so it reads the same whether the server answered or not (no line reads the verdict global); → `hub.topics` | — |
| `leave` | Short reply, `#exit_conversation` | → `hub.topics` |
| `after_close` | One line (they are going down with the vigil), one choice "Goodnight." with `#exit_conversation` | — |

Guarded-line shapes (P-g; each says nothing a clue could confirm or deny, and none hints at a plan):
- Crane: a vague place, then a short rule about herself ("about the choir loft; I don't account for my evenings to
  visitors").
- Oakes: a question thrown back ("where does a verger ever go? Is that a crime now?").
- Vale: a vague place, then a short rule about scholars (the **same construction as Crane's**: the shared shape
  P-g asks for between a clear member and a guilty one).
- Hale: a joke about treasurers counting candles.
No two guilty members share a construction. Reactions to the accusation: each in their own voice, the same length,
none admitting or denying anything (P-g; README "Every suspect's reaction needs the same branches").

### 11.3 `sc4_hax` (HaX, phone handler)

VARs: `sc4_hax_briefed`, `sc4_last_bell`, `deduction_closed` (false), `deduction_decidable_sc4_choir`,
`_sc4_verger`, `_sc4_scholar`, `_sc4_treasurer` (false).

| Knot | Purpose | Grants and tags | Gate |
|---|---|---|---|
| `start` | Router: `{deduction_closed: -> after_close}`, then `{sc4_hax_briefed: -> hub}`, else → `first_call` | none | entry |
| `first_call` | The timed call's target (2 s). First beat: `~ sc4_hax_briefed = true` and the line tagged `#set_global:sc4_hax_briefed:true`. Content: the Chapter keeps its vigil; whenever the clock strikes, someone burns a record (one, two, then the last bell, when the vigil goes down to the crypt); the profile is on the board; **the warnings (P-l)**: every name you give, in a member's ear or by the bell over their stall, tells the rest you're looking, and they burn something; a wrong guess at a password never burns anything. Last line, said once and only here: **"Ring it when you're sure."** (the bell pull in the tower) → `hub.topics` | `#set_global:sc4_hax_briefed:true` | — |
| `hub` | Re-entry line | none | — |
| `hub.topics` | In this order: "Where do I stand on each member?" → `nudge`; "Look at my board with me." → `board`; "They're burning the records." → `burning`; "Down to the crypt." → `crypt_warn`; "I'll call you back." → `bye` | none | `nudge`, `board`, `burning`: `{not deduction_closed}`; `crypt_warn`: `{sc4_last_bell and not deduction_closed}`; `bye` ungated |
| `nudge` | Per-member lines in suspect order, one template for all four: `{deduction_decidable_<s>: <surname> can be settled on what you hold. - else: Don't name <surname> yet; the records don't settle it.}` (multi-line blocks), then one closing line: a name warns them, so make it a sure one | none | → `hub.topics` |
| `board` | "Go on, open it" on a line tagged `#trigger_minigame:case-file|mode=deduction`; a resume line after | `#trigger_minigame:case-file|mode=deduction` | → `hub.topics` |
| `burning` | The recovery hint, no answers given: paper in a shredder is not gone, only in pieces; a deleted file may live in a backup; a backup on their network is one they can watch, so pull the plug first and restore from something they never touched. Grants nothing | none | → `hub.topics` |
| `crypt_warn` | HaX: this closes the case, and anyone you haven't named goes down as one of us. Two choices: "Go down. Close it." → `close`; "Not yet." → `hub.topics` | none | — |
| `close` | One line (HaX: right behind you) tagged `#verdict_close #exit_conversation` | `#verdict_close`, `#exit_conversation` | reached only from `crypt_warn` |
| `bye` | Short reply. If `sc4_last_bell` is true and the case is open, the reply adds that the vigil stays upstairs until you go down, so the clock still matters | `#exit_conversation` | → `hub.topics` |
| `after_close` | One line: it's done; the wardens have the stair. One choice "Thanks, HaX." with `#exit_conversation`, back to `after_close` | `#exit_conversation` | after the close |

Tone: dry, quick, fond of the player; treats the pulp as real without winking. Never guesses a name, never says how
many members are cultists, never says which record holds what. P-j: every acting choice is behind
`not deduction_closed`.

## 12. DL8 and DL6 expectations

**Opening rooms**: `sc4_nave`, `sc4_tower` (no locks). **Closed**: `sc4_vestry` and `sc4_library` (key lock; the key
ring is handed over only inside `{ sc4_ringer_thanked: … }`, §11.1, and a lockpick never counts). **Closed places
inside**: the two laptops (X11: password-locked `laptop`s whose passwords are only on the post-it in the closed
vestry; irrelevant to DL8 anyway, since their routes are global-change triggers that count by their declared room,
the library, plan §0.3); the vestry safe (holds no cell).

**Opening facts** (two, not the plan's four; §15): the chalice (`sc4_choir_meeting`, nave, placed through
`where.objectId`) and Pip's key topic (`sc4_treasurer_key`, gated only on her own `se_intel_`). Her meeting and fund
grants sit inside `{not deduction_faded_<cell>: …}` blocks, a term that is not hers, so `npc_grant_open?` does not
count them (`deduction.rb:2187-2195`). The result is the same as the plan's table.

| Held at the opening | Result |
|---|---|
| `closed_meeting` Crane (chalice); `crypt_key` Hale (Pip) | `closed_meeting` (3): 1 held, 2 left for 3 hidden (Oakes, Vale, Hale; `absent` 1 unheld): no pigeonhole. `crypt_key` (2): 1 held, 1 left for 3 hidden. `fund`: nothing held. Every member holds at most one fact and needs all three. **0 decided, 4 open, 0 guilty: pass** (`maxGuilty` 0, `minOpen` 0.5 → 2), two above the line |

**One-place check** (no single closed place, with the opening facts, decides everyone; no warning):

| Opening + | Decided | Still open |
|---|---|---|
| vestry (minutes, register, shredder; the safe holds no cell) | Oakes (`no_key`), Vale (`absent`) | Crane, Hale (fund: `fund_paid` 3 left for 4 hidden) |
| library (backup console: every `fund` cell; the ledger and letter triggers count here too) | Oakes (`not_paid`) | Crane (key), Hale (meeting), Vale (meeting, key) |

**Fade outcomes, worked by hand** (plan §5 table, re-checked; `deduction_eval.rb:255-276`: a hidden cell is T by
pigeonhole only when `remaining > others hidden`). Truth: `closed_meeting` Crane, Hale, Oakes, `absent` Vale;
`fund_paid` Crane, Hale, Vale, `not_paid` Oakes; `crypt_key` Crane, Hale, `no_key` Oakes, Vale.

| Bell or beat, and what was held | It fades | Board after the vestry and library, no recovery | Back by |
|---|---|---|---|
| Bell 1, minutes and shredder unread (usual) | Hale `meeting`, Vale `meeting` | `closed_meeting` 1 left for Hale and Vale hidden: 1 > 1 false, Hale **U**; Vale F (`no_key`); Crane T. **Hale open** | the shredder (all four `meeting`) |
| Bell 1, minutes or shredder already read | nothing (A's `emptyText`, B silent) | as "+ vestry" above, plus the library | — |
| Bell 2, ledger unread | Hale `fund`, Oakes `fund` | `fund_paid` 1 left for Hale and Oakes hidden: Hale **U**; Oakes F (`no_key`). **Hale open** | the backup console (all four `fund`) |
| Bell 2, ledger already read (or restored) | nothing (A's `emptyText`) | — | — |
| Both bells faded | the four cells above | Crane guilty, Oakes and Vale clear, **Hale open on two slots** | both recoveries |
| A restore the Chapter saw, minutes and shredder unread | the first unheld, unfaded `meeting` cell: Crane's if the chalice is undusted, else Oakes's if Pip's meeting topic is unasked, else Vale's, else Hale's | that member's `meeting` cell hidden; the restore's own `fund` batch still lands (the list holds no `fund` cell) | the shredder |
| Bell 3, the press, the accusation | the first unheld, unfaded cell of each list (§6) | lists mix `meeting` and `fund` cells and always hold an innocent's (P-h) | the shredder or the backup, both always open |

Bells 1 and 2 never list a chalice or Pip cell, so play order does not change what they fade (job 2b). With one
trigger per cell, the minutes read after bell 1 still give Crane and Oakes, and the ledger read after bell 2 still
gives Crane and Vale; the failed triggers are not used up, but their read global never changes again, so only the
recovery brings those cells back.

**Evaluator check (data agent, before ink).** Run `BreakEscape::DeductionEval.evaluate_all(held, deduction,
intel_facts)` (`lib/break_escape/deduction_eval.rb:417`) on the rendered scenario's `social.deduction` and
`social.intelFacts`, from a scratch script in the packet's scratch folder, for these held sets, and paste the
statuses into the handover: (a) the two opening facts; (b) every cell but the four bell-1 and bell-2 fades → Crane
guilty, Oakes and Vale clear, **Hale undetermined**; (c) (b) plus the four `meeting` cells → Hale still
undetermined; (d) all twelve → Crane and Hale guilty, Oakes and Vale clear. Stop and report if (b) or (c) decides
Hale.

**DL6**: with every route, all four are decided as the solution. Pip holds four charged clue topics and, by DL6's
model, answers three before wary; the kind word (+20, `clearOnRearm`) lifts her above −20, so no budget warning
(`deduction.rb:2605-2621`). After one wrong call the accusation tamper fades one listed cell; the shredder and the
backup reopen it, so no "after one wrong call" warning. No KO (attacks off).

**Expected: no DL finding of any kind.** The data agent runs
`RBENV_VERSION=2.7.8 ruby scripts/validate_scenario.rb scenarios/showcase_deduction_tamper/scenario.json.erb --strict-social --no-graph`
on the data with stub ink (every knot, choice gate and tag of §11 present, the faded blocks included) **before** the
ink agent starts, pastes the DL8 opening-room list, the opening facts and the full finding list into its handover,
and stops if any DL finding appears. Expected non-DL notes: the generic suggestions (VM, hostiles, patrols); a
key-lock "no item declares" note must **not** appear (the key ring declares `opens_lock`).

## 13. Bridge-script outline

### 13.0 Critical path (18 interactions; 25 with both recoveries; §0.5)

1 tower: Pip's kind word (the key ring); 2–4 Pip's three clue topics; 5–6 nave: dust the chalice (open the kit,
lift); 7 the vestry door with the key ring; 8 the minutes; 9 the register; 10 the post-it; 11 the library door; 12–13
the treasurer's laptop (password, read the ledger); 14–15 toll two stall bells (or accuse twice); 16 tower: ring the
bell pull; 17 HaX: "Down to the crypt." and "Go down. Close it."; 18 Finish. (The plan's 17 left out Finish, which
SC1 counts.)

**With both recoveries (25):** Pip's three topics drop out (the minutes, register and ledger cover her cells: −3);
add the shredder (open, reassemble about 3 strip moves counted as 1, done: 4), the vestry safe (code, take the
stick: 2) and the backup console (unplug the hub, open, pick the stick, confirm: 4): 18 − 3 + 10 = 25. A player who
goes to the vestry first (kind word, key ring, minutes) can beat bell 1. Optional: Pip's fallback and sticky
topics, the vigil log, the alarm panel, the scholar's laptop, the members' talk, the board from HaX.

### 13.1 Jobs

Files: `tools/playtest/se/bridge-showcase-tamper.jsonl` (job 1), `bridge-showcase-tamper-recover.jsonl` (2),
`bridge-showcase-tamper-order.jsonl` (2b), `bridge-showcase-tamper-compromised.jsonl` (3),
`bridge-showcase-tamper-compromised-stick.jsonl` (3b), `bridge-showcase-tamper-compromised-isolated.jsonl` (3c),
`bridge-showcase-tamper-rope.jsonl` (3d), `bridge-showcase-tamper-press.jsonl` (4),
`bridge-showcase-tamper-accuse.jsonl` (5), `bridge-showcase-tamper-lift.jsonl` (6),
`bridge-showcase-tamper-lockout.jsonl` (7), each wired in `tools/playtest/se/run-suite.sh` on port 3043. Helpers as
fixture D's bridges (`bridge-deduction-d.jsonl`: `__d.g()`, `__d.rt()`, `__d.waitToast`).

**Clock rule.** Jobs 2 and 3d let the real timers run (they prove the timer wiring and the cancel). Every other job
may bring a bell forward by writing its `_go` global through the engine's global writer (the path a timer's
`set_global` takes), never by calling the tamper directly; if no writer is exposed to the bridge, the job waits for
the timer.

**On-board rule (§0.6 SR5-1).** After every global-change trigger route (minutes, ledger, letter, shredder, backup)
the job asserts the cell is **held by the server** (`deductionRuntime.getState()` and the board's cell), not only
that a toast appeared.

**Job 1 `showcase-tamper` (beat the bells).**
1. New game. T10 bootstrap: no `solution`, no unearned cell, the skeleton exact (4 suspects, 3 slots, 6 clues).
   HaX's first call opens; assert `sc4_hax_briefed` and the "Ring it when you're sure." line.
2. Parity probe (P-a to P-d): each member's `hub.topics` offers the same four choice texts; `social.characters` holds
   only `sc4_ringer`; the two laptops' lock fields are identical but for `requires`; the four stall bells' minigame
   data differ only in `label`, `confirmDesc`, `activatedVar` and the verdict's `suspect`.
3. DL8 live: open the case file; 0 decided, 4 open, 0 guilty.
4. Tower: Pip's kind word → key ring in inventory, influence 20. Her three topics → three grants (Hale key, Oakes
   meeting, Vale fund), influence 5, −10, −25, never wary.
5. Vestry (key ring): minutes, register, post-it; assert on-board: four `meeting` cells (per-cell triggers), four
   `key` cells. Library: treasurer's laptop `candlemas`, read the ledger; assert four `fund` cells on board.
   All before bell 1 (fast-forward allowed only after this step).
6. Fire bell 1: assert tamper A's `emptyText` "They came for the minutes. You already have them." once, and **no**
   toast from tamper B; `sc4_bell_1` true; no fade global true. Fire bell 2: A's `emptyText`, B silent.
7. Toll Crane's bell: confirm modal shows `confirmDesc`; assert `deduction_verdict_sc4_choir` set, the accusation
   tamper's `emptyText` (all four listed cells held), no `deduction_outcome_*` written (T10, `reveal: "end"`). Accuse
   Hale in his own story ("I'm naming you to the wardens." → "Name them. It can't be undone."): the same `emptyText`.
8. Tower: bell pull "Ring it" → `sc4_last_bell` true, bell-3 `emptyText` "They came for the records. You already
   have them." once, the crypt hint; the bell-3 timer cancelled (no second bell-3 toast after 7:30 if the job runs
   that long).
9. HaX: "Down to the crypt." → "Not yet." returns to the hub; again → "Go down. Close it." → debrief: Crane and Hale
   "Right call", Oakes and Vale "Not named (innocent)", no "Evidence destroyed" line, the closing line, the
   `stakesCostly` override. Finish → header "CASE CLOSED", the victory music entry, "Every call was right. Nothing
   they burnt stayed burnt.", `sc4_bells_live` false.

**Job 2 `showcase-tamper-recover` (the rescue, real timers).**
1. New game; Pip (kind word, three topics) and dust the chalice first, then wait for bell 1 (2:30) and bell 2
   (5:00) without entering the vestry. Assert the two warnings, two toasts per bell ("A page of the minutes curls in
   the vestry grate." / "Then another."; "A line of the ledger is gone." / "And a second."); faded:
   `sc4_treasurer_meeting`, `sc4_scholar_meeting`, `sc4_treasurer_fund`, `sc4_verger_fund`; the alarm panel's two
   lamps red; the vigil log's Minutes and Ledger rows LOST, the clock rows PASSED.
2. Vestry: minutes → assert their text is the variant with Hale's and Vale's lines burnt; Crane's and Oakes's cells
   held (Oakes's already from Pip), `t_sc4_minutes_treasurer` and `t_sc4_minutes_scholar` not fired, those two
   cells still faded. Register. Library: ledger → Crane's and Vale's `fund` held, Hale's and Oakes's not.
3. Board: Crane decided guilty, Oakes and Vale clear, **Hale undetermined** (the rev 3 fade table).
4. Shredder → one toast "Noted: 4 clues from the draft in the vestry shredder" (or the cells already held shown as
   such); Hale's and Vale's `meeting` held; board: Hale still open on the fund; Minutes lamp green, log row
   "Recovered from the shredder".
5. Safe (1662) → stick in inventory. Library hub → "Unplug it" → `network_isolated` true. Console: the stick slot
   reads loaded; pick "Offsite stick", confirm → "RESTORED FROM THE OFFSITE STICK", green panel; `t_sc4_backup`
   grants; Hale decided guilty (`decidedBy` card); wait 35 s: `backup_reinfected` stays false, no second tamper.
   Ledger lamp green.
6. Toll Crane and Hale, ring the bell pull, close with HaX. Debrief: the four fades show "Evidence destroyed …
   Recovered later." Assert no "Evidence destroyed" line from any beat after the close (bells cancelled).

**Job 2b `showcase-tamper-order`.** Leave Pip and the chalice untouched; fire bells 1 and 2. Assert the same four
cells fade. Then ask Pip's three topics and dust the chalice: all three grants land and the chalice grants Crane; no
faded variant shows (their cells were never in bells 1 and 2's lists).

**Job 3 `showcase-tamper-compromised`.** After bell 2 (fast-forward), with the minutes unread and the chalice
undusted: the console, pick "Network share", confirm → the authored "RESTORED FROM THE NETWORK SHARE" outcome;
`t_sc4_backup` grants all four `fund` cells (Hale's back); `t_sc4_reinfected` runs at once: toast "Someone on the
network saw the restore. A page of the minutes is gone.", `deduction_faded_sc4_choir_meeting` true, the chalice
replaced by its wiped twin ("Wiped clean…"). Reopen the console: locked to the share. Shredder → Crane's cell back.
Close right.
- **3b `-compromised-stick`**: hub left plugged in; stick restore → the four `fund` cells land, amber panel; after
  30 s `backup_reinfected` true and the same meeting tamper toast.
- **3c `-compromised-isolated`**: hub unplugged, stick restore → green panel; 35 s later no `backup_reinfected`, no
  tamper.
- **3d `-rope`**: ring the bell pull at once (before bell 1) → the bell-3 tamper fades `sc4_treasurer_meeting`
  (first unheld); wait past 7:45 → no second bell-3 toast, `sc4_bell_3_timer` cancelled; bells 1 and 2 still ring at
  2:30 and 5:00 (the case is open). Bell 1: Hale's meeting cell is already faded, so tamper A fades Vale's and B,
  with both cells faded, is silent; bell 2 as usual. Close; no "Evidence destroyed" line after it.

**Job 4 `showcase-tamper-press`.** No kind word: Pip's key topic (−15), meeting topic (−30, wary, the tell once),
fund topic → the vague answer and "I need to know now, Pip." → press: Vale's `fund` granted at once,
`sc4_ringer_reported` true, `sc4_pip_pressed` true (the `npc_reported` trigger), the toast "Pip told someone you
were asking. Something's gone from the records." once; `deduction_faded_sc4_choir_fund` true (the list's first
unheld cell). Press again on another wary topic: grant, no second tamper (report latched, trigger once).
Variant (the band): a fresh game, ask the sticky topic until −60 → `refuses` ends the talk, `sc4_ringer_reported`
true, the same tamper toast once, `sc4_pip_pressed` **false**.

**Job 5 `showcase-tamper-accuse`.** Before asking Pip's meeting topic: accuse Oakes (wrong) in his own story →
toast "They know who you suspect.", `deduction_faded_sc4_verger_meeting` true. Ask Pip's meeting topic → the faded
variant, influence −15, no grant, the topic gone from her hub afterwards (`_moot`). Toll Crane's bell (right) → the
**same** toast text (fades `sc4_choir_fund`). Reopen Crane's bell → shown pressed, no second verdict request (E6).
Oakes's accuse choice is gone; no `deduction_outcome_*` before the close (T10). Close; debrief shows Oakes's note.

**Job 6 `showcase-tamper-lift`.** Force a smudged lift on the chalice (`identified: false`) → `sc4_chalice_smudged`,
the hint, Pip's "Who drank from the chalice?" topic appears; ask it → Crane's `meeting` granted.

**Job 7 `showcase-tamper-lockout`.** Treasurer's laptop: three wrong passwords → locked for 60 s; assert no
tamper toast, no fade global true, no case global changed; after the lockout `candlemas` opens it.

## 14. Parity table (P-a to P-l)

| # | Rule | SC4 | Where |
|---|---|---|---|
| P-a | Same NPC mechanics | Holds: no member has an influence block; each has the same four hub choices (one guarded, one warm, the accuse choice with its "Not yet", leave); no refusal words, no kind word; four identical stall bells | §3, §11.2, §2.1 |
| P-b | Own topics grant evenly | Holds: no member topic grants | §11.2 |
| P-c | Witnesses cover every suspect equally | Holds: each of Pip's clue topics names all four (one grant, three neutral); her three grants hit Hale (guilty), Oakes and Vale (clear), so they do not track guilt | §11.1 |
| P-d | Locks are not tells | Holds: two laptops with one lock shape, both passwords on one post-it; the doors and the safe hold no member's things; four stall bells | §2.1 |
| P-e | Help and favours do not track guilt | N/A: no favours or volunteers | — |
| P-f | Records verify both ways | Holds: the register names the two key-holders and the two who never signed; the minutes and the ledger list all four; Vale's letter confirms an innocent's payment as the ledger confirms Hale's | §2.1, §5 |
| P-g | Voice | Holds by spec: one warm and one guarded line each; four guarded shapes, Vale's shares Crane's construction; reactions to an accusation all neutral; blind-read target: no split between the guilty and the clear | §11.2 |
| P-h | Tamper lists mix | Holds: every list holds an innocent's cell (bell 1 Vale, bell 2 Oakes, press Oakes and Vale, accusation Oakes and Vale, bell 3 Vale and Oakes, restore Oakes and Vale) | §6 |
| P-i | Hidden foes by role; ids by suspect and slot | Holds: no foes; cell ids `sc4_<role>_<slot>`; no shipped one-suspect condition (debrief notes read outcomes) | §5 |
| P-j | After the close | Holds: accuse choices and HaX's acting choices behind `not deduction_closed`; Pip's and the members' stories divert to `after_close`; the bells' `authVar` goes false at `onClose`; bells 1, 2 and the restore tamper read `!deduction_closed` and the bell timers cancel on it | §4, §6, §11 |
| P-k | Faded objects look faded | Holds: the minutes and the ledger (`textVariants`), Vale's letter, the chalice (removed, its wiped twin shows), Pip's three fadable lines (faded variants, no grant), the alarm lamps and the vigil log; every non-recovery route of a listed cell has `closedBy` and its trigger or ink tests the fade | §2.1, §5, §6, §11.1 |
| P-l | Warn every call | Holds: the brief's `briefText`, HaX's first call, each bell's `confirmDesc`, each accuse warning, the `stakesCostly` override | §4, §10.1, §11 |

## 15. Settled here (differences from the plan, and choices the plan left open)

1. **Room types and layout**: tower `room_closet`, nave `room_meeting`, vestry `room_lw_records_office`, library
   `room_hq_director`, one north-south chain (tower, nave, vestry, library), so the library is reached through the
   vestry and one key ring opens both doors (`sc4_chapter_lock`). Placements read from the room JSONs (§2).
2. **The stall bells are `emergency-button` objects (the E6 esd-pushbutton)**, as the plan's E6 coverage needs. Their
   warned confirm is the minigame's own modal, whose `confirmDesc` names the member; there is no separate
   `confirm_action`. The modal's heading ("CONFIRM EMERGENCY SHUTDOWN?"), button ("CONFIRM - INITIATE SHUTDOWN")
   and flap prompt are fixed strings (`esd-pushbutton-minigame.js:100-125`): accepted, with the observations framing
   the bells as the Chapter's 1924 electric stall bells. **For the orchestrator:** an optional engine follow-up (not
   this packet) would add `confirmTitle` and `confirmButtonText` keys to the esd minigame.
3. The bells need an `authVar` (`esd-pushbutton-minigame.js:73-76`): `sc4_bells_live`, declared true and set false by
   `onClose`, so a bell after the close is disarmed (P-j for the bells).
4. **Pip's report tamper listens on `sc4_ringer_reported`, not on `npc_reported`.** The plan put both the press and
   the natural `reports` band on one `npc_reported` trigger, but `npc_reported` is emitted only by a forced report
   (`social-influence.js:714-737`); a crossing runs only the threshold's effects. Both paths write
   `sc4_ringer_reported`, so one `once` trigger on it runs the tamper exactly once. S18's `npc_reported`
   `where.character` is still covered by `t_sc4_pip_pressed`, which writes `sc4_pip_pressed` for the vigil log.
5. **Pip's charge has no free first ask**: −15 on every clue ask and on the sticky topic, matching the plan's
   arithmetic (wary at the second ask without the kind word). Fixture B's and SC1's charge is first-free; DL6's model
   is too, and stays quiet because of the kind word's lift.
6. **Opening facts are two, not four.** Pip's meeting and fund grants sit inside `{not deduction_faded_…}` blocks
   (DL7 needs that test), which DL8's `npc_grant_open?` does not count as hers. The DL8 result (0 / 4 / 0) and the
   one-place results are unchanged (§12).
7. **Eight fadable cells, not "twelve"** (SR5-5's count): the four `key` cells are in no tamper list, so only eight
   `deduction_faded_*` globals are declared; DL7 asks for exactly those.
8. **The chalice's faded variant is a swap**: `t_sc4_chalice_wiped` removes `sc4_chalice` and its `revealOnGlobal`
   twin shows, instead of an `observationVariants` entry alone. A faded chalice that could still be dusted would let
   the dusting minigame name its owner, a faded fact.
9. **Pip's lost-lift fallback** ("Who drank from the chalice?", DL28) is specified in full: it grants Crane's
   `meeting` cell, carries `closedBy` and a faded variant, and costs −15 like the other clue topics (the plan named
   only the meeting and fund variants).
10. **The minutes, ledger and letter variants name members by initials and role only**: DL32 reads object
    `textVariants` (`deduction.rb:1599-1619`). The minutes and the ledger each get all 15 fade combinations,
    generated by an ERB loop (§2.1).
11. **Bell warnings added**: a hint 20 s before bells 1 and 2 and 30 s before bell 3 (timers with the same cancels),
    so the player always knows a burn is coming. `t_sc4_last_bell` also shows the crypt hint.
12. Bells 1 and 2 keep ringing after an early last bell, until the close (as the plan's timers do); HaX's `bye` says
    the vigil stays upstairs until the player goes down.
13. **`nudge: true`** (the plan did not say): HaX's "Where do I stand" topic reads `deduction_decidable_*`.
14. **No `guiltyCount`**: with a count, Hale would be decided by elimination and the bells could never keep him open.
    The brief avoids any number or "the cultist".
15. **The alarm panel is an `alarm_panel` object** with multi-state lamps. Fade globals never clear on recovery
    (`deduction_case.rb:56-80`), so "lamps out" is a green RECOVERED / RESTORED state keyed on `sc4_shred_done` and
    `backup_restore_initiated`, listed first.
16. Bells 1 and 2 also write `sc4_bell_1` / `sc4_bell_2` for the vigil log's clock rows (fixture D's `d_stop_n`).
17. **Critical path 18, and 25 with both recoveries**: Finish is counted, as in SC1 (the plan's 17 and 24 left it
    out). 25 is the §0.5 ceiling; nothing may be added to the recovery path.
18. The offsite stick is a `usb_storage_swivel` item; the stick source authors its header, status and bullets but no
    `outcomeTone`, so the panel's colour still shows whether the hub was unplugged.
19. `network_isolated` is declared **false** (the hub starts plugged in; fixture D starts it true).
20. The shredder and backup routes also declare `room` (harmless; the tracer would find them), so every
    global-change trigger route in SC4 declares its room.
21. Sprites: Crane `vivian_ashby`, Oakes `gareth_fairbairn`, Vale `delphine_arvanitis`, Hale `robert_vance`, Pip
    `ffion_rees`; HaX `agent_hax_v2_headshot.png`. Codes: laptops `candlemas` and `palimpsest`, safe `1662` (the
    Chapter's founding year, echoed in Hale's warm topic), key pins `[40, 55, 30, 50]`.
22. Credits: two music entries on `sc4_ending`, split on `deduction_solved` (costly case, no `mission_failed`).
23. The members' accuse is two steps (warning, then "Name them. It can't be undone." beside "Not yet."), so no
    tap-through condemns anyone (README lesson).
24. Pip's faded topics set story-local `_moot` flags and leave her hub, so a faded topic cannot drain her influence
    by repeat asks; her clue-topic gates carry no `not deduction_closed` (it would close her key grant for DL8),
    and the story routers send a closed case to `after_close` instead.
25. Pip's `refuses` and `reports` are both at −60 (the plan), in that array order.
26. HaX gains a "They're burning the records." topic that names the recovery ideas without answers (lesson 1 and
    2), and his first call comes at 2 s.
27. The debrief has a note for a missed Hale as well as the two wrong-call notes.
28. Bridge clock rule: jobs other than 2 and 3d may bring a bell forward by writing its `_go` global through the
    engine's writer; job 1's bell-1 `emptyText` assertion therefore needs no 2:30 wait.
29. R1 fixes: the wiped chalice shares the chalice's tile (8, 3; 0 px warning accepted); the bell pull uses `aes_hose_reel1`; `sc4_ringer_thanked` is in Pip's `syncedVars`.
