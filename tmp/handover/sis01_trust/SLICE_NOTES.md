# sis01 trust S3: route enumeration (rule 14)

Rendered scenario: scenarios/sis01_healthcare/scenario.json.erb. Gate added on aim `ncsc_debrief`
(scenario.json.erb ~:528): `"concludeRequires": { "evidence": [ { "roomUnlocked": "it_security_office" } ] }`.
The aim was `"concludeRequires": {}` before; the plan's claim holds.

Geometry: rooms are ward_7 (start), it_security_office (lockType rfid, requires `ravi_rfid_card`, the only
locked room), major_incident_room (no lock, only connection is south -> it_security_office). dr_sharma
(Priya S.) is in major_incident_room, `behavior: { initiallyHidden: true }` only: no patrol, no route, nothing
moves her. No `unlockDoor` mapping, no `unlockable`, no `npcUnlockRequires` names it_security_office. The card
comes from Sarah (ward_7): `#give_item:keycard` in npc_sarah.ink (:66, :84) or her itemsHeld drop on a KO.
Rooms load only through the door handshake, so the incident room cannot be entered or loaded without passing the
IT office door.

How the aim is unlocked / its task completed, and the verdict for each:

| # | Route | How it reaches the conclusion | it_security_office on record? |
|---|---|---|---|
| 1 | Normal debrief | restore_operations completes -> `unlockCondition` opens aim; debrief_started (drug_library_verified + backup_restore_initiated, dr_sharma mappings :2626-2640) reveals Priya; player walks to major_incident_room, npc_sharma.ink debrief_end `#set_global:debrief_complete` + `#complete_task:attend_debrief` (:499-502); music event on debrief_complete POSTs /conclude | Yes. The player must pass the rfid door. |
| 2 | debrief_started `unlockAim` relays | sarah_mitchell mappings :904-920 (network_isolated, debrief_started + game_loaded twins) and :1125-1130 only unlock the aim (visibility), complete nothing | n/a (unlock only); the task still needs route 1, 3 or 4 |
| 3 | ICO-deadline forced debrief | `ico_deadline` timer (45 min, :726) sets ico_deadline_missed; Sarah's relay (:988-995, always registered, ward_7 is the start room) sets sharma_visible/debrief_started; dr_sharma's own `ico_deadline_missed` mapping (:2655) and the `room_entered:major_incident_room` mapping (:2668) start the person-chat at knot `start`. The conversation only opens in major_incident_room (her mappings exist only once that room has loaded; the room_entered twin covers a player who was elsewhere), then debrief_end as route 1 | Yes. A player in ward_7 when the timer fires still has to open the IT office door to reach her. |
| 4 | KO of dr_sharma | `taskOnKO: attend_debrief` (:2617): the client POSTs complete_task after the KO. She is only reachable in major_incident_room. Server side the task is `npc_conversation`, needing dr_sharma in encounteredNPCs | Yes, same door. |
| 5 | Reload mid-route | Mappings relays have game_loaded twins; unlockedRooms and the rfid unlock are server-written and persist; start knot re-offers the debrief; npc_sharma.ink start (:75-77) re-completes attend_debrief once debrief_complete is true. r64b (reload mid-debrief) | Yes. The record is written when the door opens, long before the debrief. |
| 6 | Timers/mapping chains | bed4_*, bed2_*, nas_integrity_scan: none sets a global that completes attend_debrief or unlocks the conclusion; only ico_deadline feeds route 3 | n/a |
| 7 | Phone/remote talks | none: dr_sharma is `npcType: person`, no phone | n/a |
| 8 | Game created before this change | keeps its old scenario_data (`concludeRequires: {}`), so it concludes as before; opt-in reaches new games only (plan rule 1) | n/a |

Verdict: every honest route to the conclusion passes the it_security_office rfid door, so `roomUnlocked:
it_security_office` is on record on each. No honest route reaches the conclusion without it. No owner question.

Findings outside the slice:
- F-a: scripts/scenario-schema.json lacked `evidence` under concludeRequires; taken byte-identical from PEN01 ba09b20417 (BE0 instruction).
  false), so the validator reported "schema: unknown key 'evidence'" for any opted-in scenario. Added the
  property (the only edit outside sis01 and tests). PEN01 (lpp-trust-s3) will need the same line: expect a
  trivial merge conflict if it added it differently.
- F-b: the plan expects the free-key WARNING for sis01. It does not fire: ServerEvidence.item_ids reads only
  id/opens_lock/key_id/keyId, and Sarah's card names itself with `card_id`, so free_key_source misses it. Not
  fixed here (lib/ is S1's); the cost is still documented by the residue test.
