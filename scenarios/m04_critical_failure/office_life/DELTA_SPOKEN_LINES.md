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
