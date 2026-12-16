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

## Friction trim (16 Dec): changed or new lines

Nothing here is voiced yet (do not voice them; BE0 decides). The briefing is a person-chat cutscene, so its new lines will need voicing when BE0 asks. Phone texts are written only.

### Briefing (voiced, person-chat, Agent HaX, `m04_opening_briefing.ink`)

Every other briefing line is word for word as before (only moved between knots), so its TTS cache entry still applies. Lines that are new or changed:

| Old | New |
|---|---|
| (cover knot) "Credentials are in your kit. Find Robert Vance. He runs the site, and he's on shift." then "He doesn't know about ENTROPY. The cover gets you in." | "Find Robert Vance. He runs the site, and he doesn't know about ENTROPY. Read him before you tell him anything." (new) |
| (none; the old objectives line was "So. Get in on the regulator cover. Find Vance, then get Nightshade his reading in Hall 1.") | "Then get Nightshade his reading in Hall 1." (new) |
| "There isn't any. Brief the local police and we brief ENTROPY." / "Vance can help once he trusts you. He knows the systems." / "And I'm on the phone the whole way. Call me." | "No backup. Brief the local police and we brief ENTROPY. I'm on the phone the whole way. Call me." (new, merged) |
| "But if he goes for the trigger, stop him any way you have to. Lives first. Intelligence second." | "Lives first. Intelligence second." (shortened; reply to "The trigger first. Whatever it takes.") |

New player choice texts (not voiced, player lines): "What happens if it fires?", "Who's running it on site?", "Is this the attack the Zero Day directive warned about?", "I've got what I need. What are my orders?", "Stop the trigger, and bring Voltage in alive if I can.", "The trigger first. Whatever it takes."

### HaX phone texts (not voiced, `scenario.json.erb`)

| Old | New |
|---|---|
| Crew hint (two mappings, dial read and clock start): "Vance's night crew are behind the Hall 2 inverter wall till six. If those racks go, so do they. Only Vance can sound the evacuation." | "Vance's night crew are behind the Hall 2 inverter wall. If those racks go, so do they. Only Vance can sound the klaxon, and their BMS panel would see it." |
| Workshop: "You're in the workshop. That terminal's on the OT network: scan the BMS jump server. Four flags: status page, FTP drop, root override, their way back in." | "Terminal's on the OT network: scan the BMS jump server. Four flags: status page, FTP drop, root override, back door. Open their OptiGrid case too. Guides on request." |
| FTP flag: "There's an Erlang/OTP SSH daemon on a high port: the crew's way back in, a brand-new pre-auth RCE. The job card names the port. Want the guide?" | "That backdoor shell is already root: pull the charge-ceiling override from /root too. And the job card names the high port their Erlang/OTP SSH daemon listens on. Guide on request." |
| Lights, alerted: "Lights are gone in both halls. Voltage saw you on his server. Relay's out of Hall 2 and looking for you." | "Lights are gone in both halls. Voltage saw you; he's in the plant room with the trigger. Relay's out hunting you. Bank B won't last till eight: watch the clock." |
| Lights, not alerted: "...Voltage saw you on his server. Nobody's on your tail yet." | "Lights are gone in both halls. Voltage saw you; he's in the plant room with the trigger. Nobody's hunting you. Bank B won't last till eight: watch the clock." |
| Lights, Relay down: "...Voltage saw you on his server. Relay is down, so nobody is hunting you." | "Lights are gone. Voltage saw you; he's in the plant room with the trigger. Relay's down, nobody's hunting you. Bank B won't last till eight: watch the clock." |

Text unchanged, timing or condition changed: "Flags are in..." (delay 2500 to 12000); "Voltage is down and he isn't answering anyone tonight..." (skipped once the ESD is authorised); "Static's turned on you..." (skipped once the plant-door warning was sent); "Gate first. Regulator badge..." (skipped once the guard has admitted the player).

Dropped (text removed, mapping and its globals kept): RFID guide offers (x2), plant-reader biometric (x2), relay card cloned, Vance print lifted, security-office lockpicking offer, privesc override, "Their route in, proven" (x3), Nightshade clock, klaxon follow-up, second workshop text, second FTP text.
