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

## Friction trim (16 Dec, with build review R1 fixes): changed or new lines versus main

Nothing here is voiced (do not voice them; BE0 decides). Line numbers are at the R1-fix commit.

### Voiced: briefing (person-chat, Agent HaX, `scenarios/m04_critical_failure/ink/m04_opening_briefing.ink`)

Every other briefing line is word for word as on main (only moved between knots, or dropped), so its TTS cache entry still applies. Lines that are new or changed:

| file:line | Old (main) | New |
|---|---|---|
| :94 (site topic) | "You don't have to fight all of them. Your cover and that cloner will get you past more than your fists will. If they make you, you're cleared to." (main :164) | "You don't have to fight all of them. Your cover and the cloner in your kit will get you further than your fists. If they make you, you're cleared to." |
| :139 (orders) | "Credentials are in your kit. Find Robert Vance. He runs the site, and he's on shift." (main :195) | "Find Robert Vance. He runs the site and knows its systems, but he doesn't know about ENTROPY. Read him before you tell him anything." |
| :141 (orders) | "So. Get in on the regulator cover. Find Vance, then get Nightshade his reading in Hall 1." (main :268) | "Then get Nightshade his reading in Hall 1." |
| :151 (orders) | "Voltage has his hand on the trigger. The shutdown only holds once he's dealt with." (main :248), and "Whatever force it takes to stop that trigger. But I want Voltage breathing. He knows things." (main :166) | "Voltage has his hand on the trigger, and the shutdown only holds once he's dealt with. I want him breathing. He knows things." |
| :160 (reply to "The trigger first") | "But if he goes for the trigger, stop him any way you have to. Lives first. Intelligence second." (main :310) | "Lives first. Intelligence second." |
| :168 (departure) | "There isn't any. Brief the local police and we brief ENTROPY." (main :291) and "And I'm on the phone the whole way. Call me." (main :295) | "No backup. Brief the local police and we brief ENTROPY. I'm on the phone the whole way. Call me." |
| :170 (departure) | "The site's twenty minutes out. Show the gate your regulator badge. You're a routine audit that came early." (main :319) | "The site's twenty minutes out. Show the gate your regulator badge." |

Unchanged on main and kept as is: the "Don't go in hoping to talk him round..." line (now :90, main :130), "That's the order." (:156, main :171).

### Text-only: briefing player choices (not voiced)

"What happens if it fires?", "Who's running it on site?", "Is this part of something bigger?", "I've got what I need. What are my orders?", "Stop the trigger, and bring Voltage in alive if I can.", "The trigger first. Whatever it takes."

### Text-only: HaX phone ink (`m04_phone_agent0x99.ink`, not voiced)

| file:line | Old | New |
|---|---|---|
| :970 (`voltage_priority_update`, only when `promised_voltage_alive`) | (none: the stance was asked again) | "You said alive. Hold to it if he lets you." then straight to `capture_attempt_acknowledged` |

### Text-only: HaX phone texts (`scenario.json.erb`, written only)

| file:line | Old (main) | New |
|---|---|---|
| :974, :981 crew hint (x2) | "Vance's night crew are behind the Hall 2 inverter wall till six. If those racks go, so do they. Only Vance can sound the evacuation." | "Vance's night crew are behind the Hall 2 inverter wall. If those racks go, so do they. Only Vance can sound the evacuation, from the ops-desk klaxon." |
| :1057 Relay card cloned | "Card's yours. She knows, and she'll walk that hall faster now. She won't chase far. Cross when she's at the far end." | "Card's yours, and she knows. She won't chase far: cross Hall 2 when she's at the far end." (shortened, skipped once Relay is defeated) |
| :1172 workshop | "You're in the workshop. That terminal's on the OT network: scan the BMS jump server. Four flags: status page, FTP drop, root override, their way back in." | "Terminal's on the OT network: scan the BMS jump server. Four flags: status page, FTP drop, root override, their way back in. Open their OptiGrid case too. Guides on request." |
| :1185 FTP flag | "There's an Erlang/OTP SSH daemon on a high port: the crew's way back in, a brand-new pre-auth RCE. The job card names the port. Want the guide?" | "That backdoor shell is already root: pull the charge-ceiling override from /root. The job card names the high port their Erlang/OTP SSH daemon listens on. Guide on request." (skipped once the Erlang flag is in) |
| :1197 FTP flag, Erlang flag already in | "That backdoor shell is already root. There's a second file under /root worth more than the notes: the charge-ceiling override they pushed to every bank. Pull that one too." (7000 ms, skipped once the privesc flag is in) | "That backdoor shell is already root: pull the charge-ceiling override from /root too." (2000 ms, second FTP mapping, sent only when the Erlang flag came first, skipped once the privesc flag is in) |
| :1449 route proven (Voltage up, dial unread) | "Their route in, proven. They pushed the charge-ceiling override from that box, and the bypass modules hide it." | "Their route in, proven: they pushed the charge-ceiling override from that box, and the screens stayed green." (this one mapping only, skipped once the dial is read) |
| :1573 lights, alerted | "Lights are gone in both halls. Voltage saw you on his server. Relay's out of Hall 2 and looking for you." | "Lights are gone in both halls. Voltage saw you, and he's in the plant room with the trigger. Relay's hunting you. Nightshade says Bank B alarms at zero." |
| :1574 lights, not alerted | "Lights are gone in both halls. Voltage saw you on his server. Nobody's on your tail yet." | "Lights are gone in both halls. Voltage saw you, and he's in the plant room with the trigger. Nobody's hunting you yet. Nightshade says Bank B alarms at zero." |
| :1582 lights, Relay down | "Lights are gone. Voltage saw you on his server. Relay is down, so nobody is hunting you." | "Lights are gone. Voltage saw you, and he's in the plant room with the trigger. Relay's down, nobody's hunting you. Nightshade says Bank B alarms at zero." |
| :1584, :1585 plant door, unalerted and Relay down | "Static's inside with Voltage, and he'll fight if you push. Hold Q to block. Don't go in hurt: there's a first aid kit in the workshop." (W-rerun text) | "Static's inside with Voltage, and he'll follow you to the button if he turns. Hold Q to block. There's a first aid kit in the workshop." |

Text unchanged, timing or condition changed: "Flags are in..." (delay 2500 to 12000); "Voltage is down and he isn't answering anyone tonight..." (skipped once the ESD is authorised); "Static's turned on you..." (skipped once the plant-door warning was sent); "Gate first. Regulator badge..." (skipped once the guard has admitted the player). The all-flags-in "Rack Bank C wall" text is unchanged.

Dropped (text removed, mapping and its globals kept): RFID guide offers (x2), plant-reader biometric (x2), Vance print lifted, security-office lockpicking offer, privesc override, "Their route in, proven" (two of the three), the privesc payoff ("There's the override..."), Nightshade clock, klaxon follow-up, second workshop text.
