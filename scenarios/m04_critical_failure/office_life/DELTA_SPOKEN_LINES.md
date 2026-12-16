# m04 office life delta: new or changed spoken and written lines

Branch `feat/m04-office-delta`. Nothing here is voiced (do not voice them). No barks, exchange lines or ink were added or changed. Line numbers are in `scenarios/m04_critical_failure/scenario.json.erb` at the build commit.

## New written text: HaX phone texts (agent_0x99 timed messages, 2500 ms delay, once only)

| Speaker | file:line | Text |
|---|---|---|
| Agent 0x99 | scenario.json.erb:1592 | Those two aren't on tonight's rota and they aren't ENTROPY. Leave them be. |
| Agent 0x99 | scenario.json.erb:1593 | Hands off Vance. We need the facility manager on our side, not on the floor. |
| Agent 0x99 | scenario.json.erb:1598 | Those are site workers, not ENTROPY. Keep your hands off them. |

## New written text: credits lines (warning style, in the `conversation_closed:agent_0x99_debrief` ending)

| Condition | file:line | Text |
|---|---|---|
| `office_staff_attacked && !ibrahim_ko && !joanne_ko` | scenario.json.erb:242 | OFFICE STAFF: struck by us, and they'll remember it |
| `night_crew_struck` | scenario.json.erb:243 | NIGHT CREW: one of them took a swing from us |
| `robert_vance_attacked && !robert_vance_ko` | scenario.json.erb:256 | ROBERT VANCE: struck in his own office, by us |

## Changed form, same text (no re-voicing)

Ibrahim Diallo and Joanne Pell `chatter.coffee` pools changed from a plain list to the object form `{ "lines": [...], "requireGlobal": { "aes_staff_off": false } }`. The five lines each are unchanged, so TTS cache keys are unchanged.

## Not changed

The exchange line `ex_not_on_the_rota` already reads "I'm on nobody's list." (landed before this pass; docs only).

Line count of this file: 29

## W-rerun fixes (16 Dec, builder pass after W rerun 3)

Phone texts (agent_0x99, not voiced, do not voice) and one ink choice. Dialogue review needed on the new and changed lines; none is voiced.

| Where | Change |
|---|---|
| scenario.json.erb, `npc_attacked` HaX text (office_staff_attacked) | CHANGED: "Those two aren't on tonight's rota and they aren't ENTROPY. Leave them be. Walk out of the room and they'll stop swinging." |
| plant-door HaX text, alerted, Relay up | CHANGED: "Static's inside, and Relay is still hunting you. Hold Q to block. Don't go in hurt: there's a first aid kit in the workshop." (drops "Two at once") |
| plant-door HaX text, unalerted | CHANGED: "Static's inside with Voltage, and he'll fight if you push. Hold Q to block. Don't go in hurt: there's a first aid kit in the workshop." |
| plant-door HaX text, alerted, Relay down | CHANGED: same text as the unalerted one |
| Ibrahim bark "Right. I'm touching nothing till somebody tells me what that was." | GATED, text unchanged: only when office_staff_attacked is not set (1.5 s `barkDelay`, condition re-read when it fires). Joanne's "Nobody's inducting anyone this morning, are they?" gated the same way. No re-voicing. |
| ink m04_npc_operative_cipher, standoff | REMOVED choice "Walk out. Leave the handset." and its reply "Can't do that." (offered then refused). The other choices and `cipher_refuses` are unchanged. |

New object: `workshop_first_aid_kit` (first_aid_kit1, takeable, heals 40 by type) in engineering_workshop.
