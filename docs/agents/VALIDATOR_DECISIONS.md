# Validator decisions

Sign-offs for every entry in `scripts/validator_known_failures.json`, every `acknowledgedClues` marker and every payload scan exception (`test/fixtures/files/payload_scan_exceptions.json`, once it exists). The file does not depend on the pass name.

Rules (`docs/achitechture/SCENARIO_FORMAT_HARDENING_PLAN.md`, step 1):

- One dated heading per entry: `## <YYYY-MM-DD>: <short name>`. An entry's `approved` field is the heading text without the `## `.
- Under each heading, exactly one fenced `json` block restating the identifying fields of the one entry it approves, with the same values: `scenario`, `stage`, `match` and `count` for a known failure; `lock`, `in` and `reason` for an acknowledged clue; `scenario`, `route` and `paths` for a payload scan exception. Prose may follow the block.
- A heading backs exactly one entry across all three lists. A second entry, or a raised `count`, needs its own new or edited section, which shows in the branch diff.
- `test/js/validator-known-failures.test.mjs` checks all of this.

The entries below come from the step 1 corpus run on main f2d53bb40 (ink on, `--no-graph`), 2026-11-12. Each was signed off by the orchestrator at merge batch 13 (2026-11-12). The `reviewBy` date (2026-12-10) stands until the owning track agrees another.

The eight basic_mission and vm_free_mission entries were removed on 2026-11-12 with the two scenarios, which the user chose to delete (q86).

## 2026-11-12: lab_exploitation ink headings

```json
{
  "scenario": "scenarios/lab_exploitation/scenario.json.erb",
  "stage": "ink",
  "match": "is a standalone emote starting with '*'",
  "count": 13
}
```

Owner: labs track. Status: signed off by the orchestrator, 2026-11-12 (merge batch 13). **Heading:** lines in instructor.ink parse as standalone emotes; attach each to a spoken line.

## 2026-11-12: lab_post_exploitation ink headings

```json
{
  "scenario": "scenarios/lab_post_exploitation/scenario.json.erb",
  "stage": "ink",
  "match": "is a standalone emote starting with '*'",
  "count": 12
}
```

Owner: labs track. Status: signed off by the orchestrator, 2026-11-12 (merge batch 13). As lab_exploitation.

## 2026-11-12: lab_vulnerability_analysis ink headings

```json
{
  "scenario": "scenarios/lab_vulnerability_analysis/scenario.json.erb",
  "stage": "ink",
  "match": "is a standalone emote starting with '*'",
  "count": 7
}
```

Owner: labs track. Status: signed off by the orchestrator, 2026-11-12 (merge batch 13). As lab_exploitation.

## 2026-11-12: lab_vulnerability_analysis ink slashes

```json
{
  "scenario": "scenarios/lab_vulnerability_analysis/scenario.json.erb",
  "stage": "ink",
  "match": "contains '//', which ink treats as a comment",
  "count": 2
}
```

Owner: labs track. Status: signed off by the orchestrator, 2026-11-12 (merge batch 13). Reword each // (ink cuts the rest of the line).

## 2026-11-12: lab_feeling_blu ink slashes

```json
{
  "scenario": "scenarios/lab_feeling_blu/scenario.json.erb",
  "stage": "ink",
  "match": "contains '//', which ink treats as a comment",
  "count": 10
}
```

Owner: labs track. Status: signed off by the orchestrator, 2026-11-12 (merge batch 13). Reword each // (ink cuts the rest of the line).

## 2026-11-12: lab_vulnerabilities ink slashes

```json
{
  "scenario": "scenarios/lab_vulnerabilities/scenario.json.erb",
  "stage": "ink",
  "match": "contains '//', which ink treats as a comment",
  "count": 3
}
```

Owner: labs track. Status: signed off by the orchestrator, 2026-11-12 (merge batch 13). Reword each // (ink cuts the rest of the line).

## 2026-11-12: lab_malware_metasploit ink slashes

```json
{
  "scenario": "scenarios/lab_malware_metasploit/scenario.json.erb",
  "stage": "ink",
  "match": "contains '//', which ink treats as a comment",
  "count": 1
}
```

Owner: labs track. Status: signed off by the orchestrator, 2026-11-12 (merge batch 13). Reword the // in instructor.ink.

## 2026-11-12: lab_malware_metasploit instruction task tag

```json
{
  "scenario": "scenarios/lab_malware_metasploit/scenario.json.erb",
  "stage": "common",
  "match": "'#complete_task:complete_instruction_task' was not found",
  "count": 1
}
```

Owner: labs track. Status: signed off by the orchestrator, 2026-11-12 (merge batch 13). objectives[0].tasks[0] waits for a tag the instructor ink never emits; add the tag or change the task type.

## 2026-11-12: biometric_breach keyPins

```json
{
  "scenario": "scenarios/biometric_breach/scenario.json.erb",
  "stage": "common",
  "match": "missing required 'keyPins' array",
  "count": 5
}
```

Owner: escape-room track. Status: signed off by the orchestrator, 2026-11-12 (merge batch 13). Add the same keyPins array to each key lock and its key.

## 2026-11-12: crypto1_captain_meow keyPins

```json
{
  "scenario": "scenarios/crypto1_captain_meow/scenario.json.erb",
  "stage": "common",
  "match": "missing required 'keyPins' array",
  "count": 1
}
```

Owner: escape-room track. Status: signed off by the orchestrator, 2026-11-12 (merge batch 13). Add the same keyPins array to the key lock and its key.

## 2026-11-12: crypto2_rsa_asymmetric keyPins

```json
{
  "scenario": "scenarios/crypto2_rsa_asymmetric/scenario.json.erb",
  "stage": "common",
  "match": "missing required 'keyPins' array",
  "count": 2
}
```

Owner: escape-room track. Status: signed off by the orchestrator, 2026-11-12 (merge batch 13). Add the same keyPins array to each key lock and its key.

## 2026-11-12: crypto3_aes_symmetric keyPins

```json
{
  "scenario": "scenarios/crypto3_aes_symmetric/scenario.json.erb",
  "stage": "common",
  "match": "missing required 'keyPins' array",
  "count": 2
}
```

Owner: escape-room track. Status: signed off by the orchestrator, 2026-11-12 (merge batch 13). Add the same keyPins array to each key lock and its key.

## 2026-11-12: ceo_exfil helper-npc give_item

```json
{
  "scenario": "scenarios/ceo_exfil/scenario.json.erb",
  "stage": "ink",
  "match": "in itemsHeld. Add {",
  "count": 1
}
```

Owner: escape-room track. Status: signed off by the orchestrator, 2026-11-12 (merge batch 13); count lowered from 4 to 1 on 2026-11-18, when the validator began skipping give_item tags inside {has_<type>: branches. Only #give_item:keycard is left. The shared helper-npc.ink gives keycard, lockpick, phone and workstation; the reception NPC holds none of them. Fix its itemsHeld or pick another ink file; do not edit the shared ink for one scenario.

## 2026-11-12: ceo_exfil phone targetKnot

```json
{
  "scenario": "scenarios/ceo_exfil/scenario.json.erb",
  "stage": "common",
  "match": "is a phone NPC event mapping with 'targetKnot'",
  "count": 10
}
```

Owner: escape-room track. Status: signed off by the orchestrator, 2026-11-12 (merge batch 13). Design edit: each mapping sets a global and the ink hub gets a conditional option for it.

Renewed 2026-12-11 by BE0 to reviewBy 2027-03-10 (owner may override). The fix needs a forked helper ink for ceo_exfil (helper-npc.ink is shared with npc-sprite-test2 and a phone test) and turns immediate reaction barks into ask-about hub options; not worth it for a legacy demo. The other five December entries were fixed in this batch.


## 2026-11-14: m06 custody console slot clue

```json
{
  "lock": "cold_storage_console",
  "in": "transaction_server",
  "reason": "Tracing the three suspense withdrawals to the matching slot number is the puzzle; the slots are shown in the unlocked transaction server, not on the custody console."
}
```

Signed off by the hardening orchestrator, 2026-11-15.

Owner: m06. Acknowledged clue (step 3). The custody console PIN (`data_center/objects[1].requires`, id `cold_storage_console`) equals three `withdrawals[].slot` values in the transaction server's `minigameData` (`data_center/objects[0]`, id `transaction_server`). The server is not the lock and not inside it; reading the slots off the unlocked server is the deduction.

## 2026-11-14: m08 suite_code spoken clue

```json
{
  "lock": "interrogation_room",
  "in": "global:suite_code",
  "reason": "Netherton says the interrogation suite code aloud in his voiced ink, so the global carries it from game start; accepted as a best-effort clue (q85)."
}
```

Signed off by the hardening orchestrator, 2026-11-15.

Owner: m08. Acknowledged clue in a global (step 3), printed as a warning, not an info line. The interrogation suite PIN is held in `globalVariables.suite_code` so Netherton's voiced ink can speak it. Server-held globals are dropped (q85); this is the cheat policy's best effort for a clue an NPC must say aloud.

## 2026-11-15: m09_digital_archaeology opened-state class-2 display text

```json
{
  "scenario": "scenarios/m09_digital_archaeology/scenario.json.erb",
  "route": "GET room/:id",
  "paths": [
    "rooms/reading_room/objects[2]/textVariants"
  ]
}
```

**Signed by the orchestrator, 2026-11-15.** Owner: m09. Opened-state payload scan (6a-2), class 2 (step 3's leak rule): a 6+ character lock answer appears as a whole word inside the locked reading room's in-world display text (the `drop_terminal_screen` textVariants), a deliberate clue gated in the game world on `flag2_submitted`/`invoice_booked`. Not a filter gap; does not start 6b. Follow-up for m09's owner: declare it in `acknowledgedClues`.

## 2026-11-15: m09_digital_archaeology opened-state class-2 item name

```json
{
  "scenario": "scenarios/m09_digital_archaeology/scenario.json.erb",
  "route": "GET /container",
  "paths": [
    "container/hl_box/contents[0]/name"
  ]
}
```

**Signed by the orchestrator, 2026-11-15.** Owner: m09. Opened-state payload scan (6a-2), class 2 (step 3's leak rule): a 6+ character lock answer appears as a whole word inside a held item's display name, in the locked hl_box container. The name is shown only after the hl_box unlock, so it is harmless. Not a filter gap; does not start 6b.

Renewed by BE0, 2027-01-01, to reviewBy 2027-03-31: nothing about the entry has changed.

## 2026-11-15: m09_digital_archaeology opened-state class-2 inventory name

```json
{
  "scenario": "scenarios/m09_digital_archaeology/scenario.json.erb",
  "route": "GET scenario",
  "paths": [
    "playerInventory[7]/name"
  ]
}
```

**Signed by the orchestrator, 2026-11-15.** Owner: m09. Opened-state payload scan (6a-2), class 2 (step 3's leak rule): the same held item as the hl_box entry above. Once the player unlocks hl_box and picks the item up, its display name travels with it into playerInventory. The item is only takeable after the hl_box unlock that earns the answer, so this adds no new exposure. Not a filter gap; does not start 6b.

Renewed by BE0, 2027-01-01, to reviewBy 2027-03-31: nothing about the entry has changed.

## 2026-11-18: user decision D160 (m05 Owen badge number 4430, allow with a signed-off scan exception)

```json
{
  "scenario": "scenarios/m05_insider_trading/scenario.json.erb",
  "route": "GET room/:id",
  "paths": [
    "rooms/open_office_area/npcs[0]/rfidCard/rfid_data/cardNumber"
  ]
}
```

**Signed by the user (decisions page D160), 2026-11-18.** Owner: m05. Opened-state payload scan, class 4 by design: Owen Gallagher's EM4100 card number 4430 (low 16 bits of 2A0000114E) is the #4430 on the door log and the on-call lockbox code. The RFID cloner shows it when the player clones his badge, so the room payload carries it with his NPC. Matching badge, log and lockbox is the intended clue.

Renewed by the user, 2027-01-01, to reviewBy 2027-03-31: the November decision stands.


2026-12-14 (Missions stream, fix/validator-rfid-fields): `rfid_card_number` is now a declared schema key, so the scan treats it as authored text (class 3) and no longer needs this exception. Only the `rfid_data/cardNumber` path stays.

## 2026-11-16: rogue_ap sprite waits on A3 art (RESOLVED 2026-11-16, entry removed)

```json
{
  "scenario": "scenarios/test_access_devices/scenario.json.erb",
  "stage": "common",
  "match": "has type 'rogue_ap' but no matching sprite found",
  "count": 1
}
```

Signed off by the devices orchestrator, 2026-11-16. Owner: devices build. The pocket rogue AP start item (`kit_rogue_ap`, type `rogue_ap`) has no `assets/objects/rogue_ap.png` yet: its art is slice A3, which waits on the user's approval of the mock-ups. The item carries `sprite: "drop_box1"`, so it renders in game; only the type-sprite check fires. **Resolved:** A3 run 1 added `assets/objects/rogue_ap.png`, registered it, and pointed `kit_rogue_ap` at it. The check now passes, so the known-failure entry is removed.

## 2026-11-16: A2 R1 decision, shared door_admin target

```json
{
  "scenario": "scenarios/lab_physical_pentest/scenario.json.erb",
  "stage": "common",
  "match": "two capture routes write targetId \"door_admin\"",
  "count": 1
}
```

Signed off by the devices orchestrator, 2026-11-16 (A2 review round 1). Owner: devices build. The drop box route and the Wi-Fi route each file the `door_admin` capture from a `pc_signed_in` mapping split on `footholdId`, so only one of them fires in a game. The validator reads the two writers without the split and reports a duplicate target. Intended design: one door-controller finding, reached by either route.
