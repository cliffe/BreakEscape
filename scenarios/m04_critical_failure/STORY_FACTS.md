# m04 Critical Failure: story facts

Status (11 Dec, Phase 0, first version): sections 1 to 9 written from the topic digests in `tmp/handover/m04_dialogue/story_facts/` and the inventory, with every section 9 item and the facts it rests on checked at source. Anything taken from a digest and not grepped carries a dagger (†). "(not found)" means the source has no such line. Sections 4 and 6 are thinner for the HaX phone hub, the briefing branches and Vance's trust arithmetic than m02's file: a later pass should fill those from the ink.

## 1. How to use and maintain this file

- Before changing or adding a line, look up the character in section 4 and any number in section 5. A line must not have a character know something before its gating event.
- Change a fact in the game, change it here in the same commit.
- Pointers are `file:knot` or `file` plus a quoted phrase to grep. Line numbers (`:123`) are hints only; they drift.
- Files: `sc` = scenario.json.erb; `mj` = mission.json. Ink (`ink/m04_*.ink`): `brief` opening_briefing, `hax` phone_agent0x99, `vphone` phone_robert_vance, `vance` npc_robert_vance, `volt` npc_voltage, `closing` closing_debrief, `guard` npc_security_guard, `cipher` npc_operative_cipher, `relay` npc_operative_relay, `static` npc_operative_static, `ibrahim` npc_ibrahim_diallo, `joanne` npc_joanne_pell.
- No passwords, PINs, flags, ports, knock patterns or codes belong here. Write "(code: see scenario)".
- Scenario `.md` files are not served to players: the routes serve only css/js/assets/stylesheets as static files, and ink only through the `ink` endpoint by an NPC's storyPath (`config/routes.rb`, `games_controller.rb#ink`).

## 2. The night

Albion Energy Storage is a 200 MWh grid battery site that keeps 240,000 people on supply. ENTROPY's infrastructure cell, Critical Mass, came in on the ninth of January posing as an OptiGrid Solutions maintenance crew: three "technicians" spent over three hours in the BMS cabinet and SCADA room, fitted interlock-bypass modules on rack banks A, B and C, falsified the thermal feed (screens read 28°C; Bank C's wall dial reads 61°C) and armed a remote overcharge trigger for 0800. Their lieutenant Voltage, with three operatives (Cipher, Relay, Static), holds the site on the night of 12 January. Nine of the site's night crew are swapping modules in Hall 2. The player (Agent 0x00 of SAFETYNET) arrives about four in the morning as a grid-safety regulator "four hours early", proves the lie, maps the attack on the jump server (four VM flags), deals with Voltage, presses the hardwired emergency shutdown in the plant room, and chooses at the debrief how much is made public.

### Before tonight

| When | Event | Pointer |
|---|---|---|
| "this winter" | Zero Day directive: "Zero Day supplies, Critical Mass executes, grid storage this winter" | `closing` "Zero Day supplies, Critical Mass executes" |
| 9 Jan, 23:41 | OptiGrid crew (three technicians) signed in | `sc` Visitor Sign-In Log "Jan 9 (23:41)" |
| 9 Jan 23:45 to 10 Jan 03:00 | Cameras 7, 8, 12 and 15 not recording | `sc` Camera System Logs |
| 9 Jan 23:47 to 10 Jan 03:00 | Three OptiGrid badges in the workshop, "3 hours 17 minutes" | `sc` Workshop Access Log |
| 9 Jan 23:58, 10 Jan 00:41, 02:56 | Plant-room reader matches Vance's print; "Duty engineer 9-10 Jan: none rostered (contractor on site)" | `sc` Access Control Export |
| 10 Jan, 02:14 | Last SCADA change: charge ceilings raised on A, B, C | `sc` Thermal & Charge Parameters Log "Jan 10, 02:14" |
| 9-12 Jan | "We've had three days in it" (Voltage); "three days to get ready for you" (HaX) | `volt` "three days in it"; `brief` "three days to get ready" |
| 12 Jan (date line) | Vance's email to OT Security: unscheduled crew "on Thursday night", asks for authorisation to be verified | `sc` vance_warning_email "Thursday night" |
| tonight's rota | OptiGrid asked for the halls cleared from midnight; Vance refused | `vance:vance_crew_offer` "wanted the halls clear from midnight. I said no." |

The year is never stated in player-visible text (the "2026" hits in the files are review comments). See section 9, item 5.

### Tonight (clock times)

The phone clock starts at 04:05 and runs at real time (`sc` gameClock, rate 1). It jumps to 08:40 when the debrief starts (`debrief_started`). No event fires at 08:00: the 0800 trigger is story only (section 9, item 1).

| Time | Event | Pointer |
|---|---|---|
| 22:00 to 06:00 | Night module-swap crew (nine) shift, bay 2B, behind the inverter wall | `sc` Rack Bank Maintenance Manifest "22:00-06:00"; `vance` "till six" |
| overnight | Ibrahim imaging the office desktops (booked after the rota went out) | `ibrahim` "booked late"; "Forty minutes a machine, and there are six" |
| early | Joanne in early for twelve inductions at six | `joanne` "a dozen inductions at six"; `ibrahim:ex_six_oclock` "Twelve contractors at six" |
| 03:35 | Vance's card in at the operations office | `sc` Access Control Export "03:35" |
| 03:58 | Plant-room reader matches Vance's print again (the crew, not Vance) | `sc` Access Control Export "12 Jan 03:58" |
| 04:05 | Player arrives. "A grid-safety audit at four in the morning." | `sc` gameClock; `vance` "four in the morning"; `guard` "At four in the morning." |
| about 04:05 | "That's under four hours" to 0800 | `vance:vance_timeline_reaction` |
| mapping + 8 min | Hydrogen advisory (HUD countdown): Bank B is leaking hydrogen. Hall 2 foreman rings the ops desk | `sc` timer h2_advisory; mappings on hydrogen_alarm "Hall 2's night foreman" |
| mapping + 14 min | Bank B vents unless the shutdown is in (the runaway; "vent" is kept for this stage) | `sc` timer racks_vent |
| early alarm + 24 / + 30 min | Advisory / vent, if Vance sounded the alarm before the attack was mapped | `sc` timers h2_advisory_alarm, racks_vent_alarm |
| fight + 25 s | Voltage reaches the laptop: Bank B vents (the trigger race) | `sc` timer trigger_race |
| 06:00 | Night crew's shift ends; "They went home at six not knowing how close it came" | `closing` "went home at six" |
| 08:00 | The overcharge trigger's set time (never reached in play) | `sc` voltage_attack_note "0800 local"; Command Laptop; Escape Plan |
| 08:40 | Debrief at HQ, "in the morning light"; Vance on the line from the ops desk | `sc` gameClock anchor; `closing` "Vance on the line from the Albion ops desk" |

### Order of play and triggers

1. Briefing (HaX; Netherton and Nightshade speak in it). Choice to promise Voltage alive (`promised_voltage_alive`). Blackout is named (`brief` sets `blackout_named`).
2. Reception: the gate guard challenges on sight every 20 s until admitted (`guard_admitted`), or is knocked out.
3. Operations office: Vance. Cover held, or the truth told (`vance_early_reveal`) and he becomes an ally (`vance_is_ally`). His Level 1 card can be cloned (`vance_card_cloned`); a spare is in the security locker.
4. Hall 1: the wall dial reads 61°C, screens 28°C (`anomaly_detected`, task identify_scada_anomalies). HaX's crew text 4 s later (15 s after a clock start), so it lands before Cipher steps up. The Level 2 / Relay workshop text waits for the dial. Cipher holds Hall 1: fight, or talk him into walking (`cipher_walked`).
5. Hall 2 (Level 1 card): Relay patrols with a Level 2 card. Once the hunt starts the bay Relay is hidden and the hunter (`relay_hunter`) carries a copy of the same card (`itemsHeld` and `rfidCard`), so a hunter KO is a card source too and hides the bay Relay (`relay_hunter_ko`). The hunter comes out 8 s after the hunt starts (`relay_hunter_out`), after HaX's warning, at the Hall 2 door end of Hall 1 (its npcs; tile 17,3, since 18,2 is blocked), walks a loop of Hall 1 only, and is leashed with no calm timer: she gives up a chase when the player changes room but stays hostile, so `relay_calmed` is set only by a player talking her down. Clone it mid-standoff (`relay_card_cloned`) or knock her down (card drops; the card task ticks only once the player holds a card, by pickup or clone, not at the KO; HaX can relay a copy, never after a clone: `hax:on_relay_ko_card` says "You already have her card" and the re-send is hidden).
6. Workshop (Level 2): the crew's tool case holds the fingerprint kit and the job card. Jump server: four VM flags. All four in completes map_the_attack: `attack_mechanism_known` and the HUD clock starts. The "Lights are gone..." texts introduce the clock (hydrogen alarm, then the vent). If Bank B has already gone, HaX texts "Mapped. Too late for Bank B..." instead.
7. At any point after the anomaly or the mapping, Vance (in person or by phone) can sound the evacuation (`crew_warned`; before the mapping also `crew_warned_early`).
8. Plant room (Vance's print, lifted from the Hall 1 duty panel). Static challenges; Voltage at the bench. Fight (25 s race), arrest (needs Static down), "go for the button and let him run" (needs anomaly and mapping), or back off.
9. With anomaly, mapping and Voltage neutralised, `esd_authorized`; the ESD press sets `attack_prevented`. HaX: sweep, then call in. Call-in blocked while a hostile is standing; `mission_complete` opens the debrief. Disclosure choice, Vance's last words, credits.

## 3. Cast

Pronouns: "text" = in player-visible text; "style" = voice style, gender field or comments only.

| Addressed as | Role | Pronouns | Where | Channel | Voice |
|---|---|---|---|---|---|
| Agent 0x00 / "Agent" (player) | SAFETYNET agent; cover: grid-safety regulator (Ofgem), "Grid Regulator Credentials" | none used | starts in reception | n/a | n/a |
| Agent HaX | SAFETYNET handler | none in m04 text found† (m02 file: she, comments only) | HQ | briefing and debrief in person; phone text and calls | Aoede |
| Director Magnus Netherton ("Director Netherton") | SAFETYNET director | he (text: "already on his feet") | HQ, briefing; named in debrief | in person | Charon |
| Agent 0x47 "Nightshade" | SAFETYNET technical analyst | he (text) | HQ | briefing; quoted by HaX text | Enceladus |
| Robert Vance ("Mr Vance" to the guard and in the player's last line; "Robert" to Joanne) | Operations manager and OT engineer; "facility manager" (HaX, debrief); the duty engineer whose round is logged at the Hall 1 panel | he (text) | operations office | in person; ops-desk phone once an ally | Orus |
| Security Guard | Gate guard, early shift, mid-fifties, West Country; calls the player "my lover" | he (text) | reception desk | in person | Schedar |
| Cipher (ENTROPY Operative 'Cipher') | Holds Battery Hall 1; posing as a maintenance contractor; late twenties, Dutch ("Verdomme") | he (text) | Battery Hall 1 | in person, radio | Fenrir |
| Relay (ENTROPY Operative 'Relay') | Holds Hall 2 / inverter room; carries the Level 2 workshop card; did the casualty modelling; late thirties, Edinburgh | she (text) | Battery Hall 2 | in person, radio | Pulcherrima |
| Static (ENTROPY Operative 'Static') | Voltage's last line of defence; early thirties, Polish | he (text) | plant room | in person | Umbriel |
| Voltage ("Voltage (Critical Mass)") | Critical Mass field lieutenant, "Blackout's field lead"; former grid engineer, mid-forties, Johannesburg | he (text) | plant room, at the bench | in person | Alnilam |
| Ibrahim Diallo | Office IT support lead, 40s; off the rota | he (style: gender field) | reception / ops office | in person; barks; exchanges | Sadaltager |
| Joanne Pell | Training and inductions coordinator, late 40s, Leicester; calls the player "duck", "love" | she (style: gender field) | reception | in person; barks; exchanges | Zephyr |
| Gareth Price ("Gareth") | Night-shift foreman of the Hall 2 crew, 50s, Cardiff; punchable but `koImmune` (office delta) | he (style: gender field) | Battery Hall 2, bay 2B | in person; walks out on `crew_warned` | Schedar (shared with the security guard, a story-stream note) |
| Dee Okafor ("Dee") | Module-swap technician, 30s, Croydon with a light Nigerian inflection; two records: `dee_bay` in Hall 2, `dee_tied` in the SCADA room after the Dee swap (`crew_hurt`); both `koImmune` | she (style: gender field) | Battery Hall 2, then SCADA room | in person; one bark | Sulafat |
| Sam Whitlock ("Sam") | Module-swap technician, 20s, Nottingham; `koImmune` | he (style: gender field) | Battery Hall 2, bay 2B | in person; two entry barks, plus a third on the quiet route at the alarm ("Board says all green. So we're fine, yeah?"); walks out on `crew_warned` | Achird |
| Narrator | Scene directions | n/a | n/a | n/a | Algenib |

Unseen: Dr James Mercer, "Blackout", leads Critical Mass and signs the casualty models (`brief`); The Architect (no name, no pronoun in text; Voltage: "You'll never find him" uses he); Loom (Social Fabric contact, recipient of Voltage's log and the safehouse card); the other six night crew; Victoria Sterling and Danny Foster (m03 imports, briefing and debrief only).

## 4. What each character knows, and when

Cover = what the character believes the player is.

### Agent HaX
- Start: the attack is set for 0800 (`brief` "eight in the morning, local time"); the site, 200 MWh and 240,000 people; Critical Mass under the OptiGrid name; Blackout is Dr James Mercer, the lieutenant is Voltage; three operatives plus Voltage; the cover. "He doesn't know about ENTROPY" (of Vance). "Eleven people on site, nine of them on the night crew" (`brief`): her figure is the rota, not the office staff.
- Learns the dial reading through `anomaly_detected` and quotes Nightshade: "those cells are past safe, and they won't wait for 0800" (`hax` on_anomaly_confirmed).
- After `anomaly_detected` (4 s) or the clock start (15 s): texts that nine of Vance's crew are in Hall 2 "till six" and only Vance can sound the alarm (`sc` "Only Vance can sound the evacuation").
- Hint on the crew (`hax`), true to when it is asked: before the mapping, "You'd have about half an hour, not till eight"; after it, the alarm costs no time; with Voltage down, it costs nothing.
- After the mapping: the "Lights are gone..." texts introduce the clock (`sc`). The HUD clock starts on `attack_mechanism_known`. If Bank B has already vented, she texts that it is too late for Bank B and the ESD still saves A and C.
- Debrief: knows every outcome; Task Force Null ("Netherton wants a standing team on The Architect"); Calder Wharf only if the go-bag card was found (`lore_safehouse_address_found`); the feed losses as "two" (section 9, item 3).

### Robert Vance
- Cover: takes the player as the regulator, "four hours early", and is not pleased (`vance` "now an audit four hours early"; `guard` "He's not happy about it").
- Start: OptiGrid came in on the ninth with cards that worked and no work order; three technicians, "Network work and SCADA optimisation", no escort wanted. His own lines disagree on the visit: once "came in on the ninth", once "in and out since the ninth", and the sign-in log and email give one visit (night of the ninth). Wrote the email. Does not know about ENTROPY. Trust starts at 0.
- Learns the truth in `vance_early_reveal` (opened by the dial reading, the OptiGrid email, or proof of the network intrusion); then "I let them in. I signed them through myself." Ally at `vance_commits_to_helping`.
- Tells an ally: the dial on the Rack Bank C wall in Hall 1; the workshop wants a Level 2 card; the jump server; the hardwired shutdown; the plant reader takes his print ("tonight that's me"). On the truth route he also names his night crew before the dial: nine on the module swap in Hall 2 till six, and he will not pull them until he has a real reading (slice A ink; `crew_discussed`). Non-ally: "Three banks, nine on the module swap in Hall 2, and one of me."
- Night crew (`vance:vance_crew_offer`, same in `vphone`): nine, till six; OptiGrid wanted the halls clear from midnight, he said no; he can sound the evacuation. Cost line by state: before the mapping "Half an hour, maybe"; after it "Your clock's running anyway"; Voltage down "It costs you nothing".
- Learns who the player works for at the reveal (`npc` narration "You drop the cover and tell him who you work for", not named aloud); never hears SAFETYNET by name†; the office staff count is not his line (not found in his files).
- Debrief: by trust band, ≥80 / 50-79 / <50, and `crew_lost` (`closing:disclosure_outcome`).

### Voltage
- Start: the whole plan (`sc` voltage_attack_note); his marked layout says "On site per tonight's rota: 11. Night crew 9 in Hall 2, duty engineer, 1 on the gate", feed casualties "modelled at 40-60", "Signed off by Blackout".
- Counts the player's progress: operatives down, Static standing aside, `crew_warned` ("Nine people in hi-vis on my cameras"), `racks_vented`.
- Says, if asked the number (`asked_the_number`): "Eleven on site tonight" and "On the feed, best case, forty-odd... the dialysis unit at Saint Aldate's". Six cities (`voltage_six_cities`). The Architect: "You'll never find him."
- Does not know the office staff are in (inferred: off the rota).

### Operatives
- Cipher: believes "Nobody's in the halls at night. It's why we do it then." Told about the crew (or hears the klaxon: "Nine?") he walks. His radio call, if it gets out, sets `cell_alerted`, and Relay is waiting for the player.
- Relay: knows the crew were "told to clear at midnight" (OptiGrid's request, which Vance refused). With `crew_warned`: "Nine of them went past me in their hi-vis." Modelled the casualties: "a line in the same spreadsheet".
- Static: knows his job is to slow the player; stands aside if told the player is there to talk to Voltage (`static_stood_aside`).

### Security guard
- Expects nobody this early; told by Vance an audit is due "today". Knows the OptiGrid lot came "late on the ninth" with cards. Directs the player to Vance.

### Ibrahim Diallo and Joanne Pell
- Off tonight's rota. Joanne has Robert's leave to use the sofa and his word to keep out of the halls. Neither knows anything of the attack. Both leave on the alarm (`aes_staff_evacuated`) and go cold if staff are hurt (`aes_staff_off`).

## 5. World facts

Places: Reception (main_entrance); Operations Office; Security Office; SCADA Control Room; Battery Hall 1 (racks, Rack Bank C wall dial, duty round panel, H2 panel); Engineering Workshop (Level 2; jump server, drop-site terminal, OptiGrid tool case); Battery Hall 2 / Inverter Room (Level 1; crew bay 2B behind the inverter wall); Inverter / Plant Room (fingerprint; Voltage, laptop, ESD); Loading Dock (Voltage's exit).

Organisations: SAFETYNET; ENTROPY and its cells Critical Mass, Social Fabric, Zero Day, Ransomware Incorporated (m02); OptiGrid Solutions (cover firm, "contracts at forty sites nationwide", `closing`); Albion Energy Storage; Ofgem (named in the cover); grid control; WhiteHat (m03); St Catherine's (m02); Cascade Valley Power Station and Metro Transit Control Centre (other OptiGrid sites in Relay's log); Saint Aldate's (dialysis unit on the feed); Calder Wharf, Salford (Social Fabric safehouse, address detail: see scenario).

Cards: Level 1 (Vance's card, cloned; spare in the security locker) opens Hall 2. Level 2, Relay's (the hunter carries a copy), opens the workshop; named "Workshop Card Level 2" as the cloned RFID card and "Workshop Keycard (Level 2)" as the dropped item; HaX's fallback is "Workshop Keycard (relayed copy)". The plant room takes Vance's print.

| Figure | Value | Pointer |
|---|---|---|
| Storage | 200 MWh | `sc`, `mj`, `brief` |
| People on the feed | 240,000 | `sc` credits, `brief`, `vance` |
| Night crew | nine, Hall 2, 22:00-06:00 | `sc` manifest; `vance`; `volt`; `closing` |
| On the rota | eleven: nine crew, Vance (duty engineer), the gate guard | `sc` credits comment; `sc` marked layout; `volt` |
| On site | thirteen: the eleven plus Ibrahim and Joanne | `sc` "ALL THIRTEEN"; `closing` "Thirteen people walked out" |
| ENTROPY on site | four: Voltage, Cipher, Relay, Static | `brief` |
| OptiGrid "technicians" | three; "over three hours" / 3 h 17 min | `sc` visitor log, email, workshop log |
| Rack banks | A, B, C; Bank B vents; dial on Bank C wall | `sc` |
| Temperatures | screens 28°C; dial 61°C (33 over); Bank C dial 49°C after shutdown | `sc`; `hax` "Thirty-three degrees" |
| Hydrogen | 1.1% reading before the alarm; 1.6% in Hall 1 once the alarm is on (below the 2.0% evacuation line; the leak is Bank B); advisory 1.0%, evacuation 2.0%, LEL 4.0%. On the quiet route the panel also reads "Local horn: OFF (circuit open)" | `sc` H2 panel |
| Feed casualty model | 40-60 (note); "forty-odd" best case (Voltage); "fifty" | `sc` marked layout; `volt`; `closing` |
| Feed deaths after a vent | two (HaX only) | `closing`; `sc` credits (section 9, item 3) |
| Timers | 8 and 14 min after mapping; 24 and 30 min after an early alarm; 25 s race | `sc` timers |
| Budget cut | 12% | `sc` Budget Cut Memo |
| Six cities | The Architect's list | `volt` |

### Not real (said in the game, not true in the story)
- The player is a grid-safety regulator from Ofgem on an early audit; the guard's "Testing your entry protocols" line; the "Albion contracted me for the thermal survey" line to Cipher.
- OptiGrid's crew were maintenance technicians with authorised work.
- "Nobody's in the halls at night" (Cipher).
- Every screen's 28°C.

## 6. Outcomes

### The attack
| State | What happens | Cost | Stated in |
|---|---|---|---|
| ESD before any vent | Banks isolated, trigger dead | none | credits "MISSION COMPLETE", "THERMAL RUNAWAY AVERTED"; `closing` "Clean. Runaway aborted before a single cell vented." |
| Vent, then ESD | Bank B lost, A and C saved | the bank and the feed; the crew if still in Hall 2 | credits "COSTLY SUCCESS", "RACK BANK B LOST: banks A and C isolated in time"; `closing` "Bank B's gone, but you isolated A and C". Clock vents (`racks_vent`, `racks_vent_alarm`) also tint Hall 2 racks and dip the lights. Next Hall 2 entry after `crew_lost`: "The inverter wall is black. Nobody answers." |
| Trigger race lost | as above | as above | credits "RACK BANK B LOST: he reached the laptop before you put him down". In the room: Hall 2 racks tint red, lights dip, Voltage at the bench: "That's B. Press your button now if you like." HaX's crew text follows. No bodies. |

The mission always reaches the debrief; no timer ends the run (`sc` timers comment, "DELIBERATE DIVERGENCE FROM sis02").

### The night crew and the feed
| State | Globals | Stated in |
|---|---|---|
| Alarm sounded, no vent | crew_warned | credits "NIGHT CREW: out of Hall 2 on Vance's alarm, and the cell heard it too"; `closing` "Thirteen people walked out" |
| No alarm, no vent | none | `closing` "The nine on the night crew... went home at six", then the unwarned near miss: ally "You never asked him to sound it", otherwise "Nobody told them to get out"; both "Any later on that button and they'd have been in Hall 2 when Bank B went" |
| Vent with crew in Hall 2 | crew_lost, casualties_occurred | credits "CASUALTIES: the Hall 2 night crew, and the dropped feed"; `closing` "Nine in Hall 2, and deaths on the feed" |
| Vent, crew out | casualties_occurred | credits "CASUALTIES: deaths on the dropped feed. Hall 2 was empty when it went"; `closing` "People on the feed died in the six minutes before the grid caught up. It could have been forty." |
| Vent on the early-alarm clock | vented_by_alarm_clock | `closing` "Your alarm started his clock. Bank B and the dropped feed are what it cost." |
| Anyone on site knocked out | *_ko | credits "EVERYONE ON SITE GOT OUT ALIVE: not all of them on their own feet"; office staff: "OFFICE STAFF: hurt, and that's on you" |
| Ibrahim or Joanne hit, not knocked out | office_staff_attacked (and aes_staff_off) | credits "OFFICE STAFF: struck by us, and they'll remember it" (hidden once either is knocked out); HaX text "Those two aren't on tonight's rota" |
| Vance hit, not knocked out | robert_vance_attacked (and aes_staff_off) | credits "ROBERT VANCE: struck in his own office, by us" (hidden once he is knocked out); HaX text "Hands off Vance" |
| A night crew member punched (they are `koImmune`: no damage, no KO) | night_crew_struck | credits "NIGHT CREW: one of them took a swing from us"; HaX text "Those are site workers, not ENTROPY"; "ALL THIRTEEN ON SITE WALKED OUT" still holds |

### Voltage
| Route | Needs | Globals | Stated in |
|---|---|---|---|
| Arrest | Static knocked out | voltage_captured (ink) | credits "VOLTAGE: CAPTURED, Blackout's field lead in custody"; `closing` "And Voltage is ours, cuffed or not." |
| Fight, KO | (race starts) | voltage_captured via npc_ko mapping; `confront_voltage` completes on the KO | same credit; HaX: "Leave him on the floor. Our people will collect him once the site's safe." If the player promised him alive: "Voltage is down, and breathing." |
| Button, he runs | anomaly and mapping | voltage_escaped | credits "VOLTAGE: ESCAPED, you took the button and let him reach the dock"; `closing` "out through the dock" |

Static: stood aside and Voltage escaped → "STATIC: stood aside, and left with Voltage"; stood aside and Voltage KO'd → "slipped out when Voltage fell".

### Disclosure (debrief)
| Choice | Stated in |
|---|---|
| full | `closing` "Full transparency."; credits "DISCLOSED IN FULL: ... how close it came" / "... the nine it cost" |
| quiet | `closing` "We classify it. A maintenance fault, resolved." / "Nine deaths don't go in a drawer, so it's an industrial accident"; credits "CLASSIFIED: ..." |
| partial | `closing` "An incident, acknowledged. No detail." / "An incident, nine dead, cause withheld."; credits "PARTIALLY DISCLOSED: ..." |

### Vance
Credits: ally ("brought in, ran the desk while you ran the halls"); ally whose alarm was never sounded; never told; never met; knocked down. Debrief closers: respectful, professional, not met, KO (`closing` debrief_end_*).

## 7. Choices and consequences

| Choice | Globals | Read by |
|---|---|---|
| Promise Voltage alive (briefing or HaX) | promised_voltage_alive | `closing` (with voltage_escaped) |
| Get past the guard: talk, or KO | guard_admitted / security_guard_ko, aes_staff_off | guard idle; credits; office staff |
| Tell Vance the truth | vance_trust_level, vance_is_ally, vance_phone_available | Vance hub, phone, credits, `closing` |
| Clone Vance's card / Relay's card | vance_card_cloned, relay_card_cloned | `closing:debrief_what_failed`; credits |
| Talk Cipher out | cipher_walked (also completes his task) | credits; `hax` head-count |
| Sound the evacuation | crew_warned (+ crew_warned_early before mapping) | timers, operatives, Voltage, credits, `closing`, lighting |
| Ask Voltage the number / hear six cities | asked_the_number, voltage_six_cities, blackout_named | `closing` |
| Voltage: fight, arrest, button, back off | voltage_fight_started, voltage_captured, voltage_escaped | timers, credits, `closing`, m05 (exported) |
| Lift Voltage's print from the bypass module | voltage_print_on_bypass | credits, `closing`, exported |
| Disclosure | disclosure_choice | credits, exported |

Arrest needs `operative_static_defeated`: a player who talked Static aside cannot arrest Voltage peacefully (`volt` "Step away from the bench").

## 8. Story-state globals

| Global | Meaning | Setter | Main readers |
|---|---|---|---|
| anomaly_detected | Dial read against the screens | thermometer interaction (`sc`) | ESD gate, HaX, Vance |
| attack_mechanism_known | All four flags in | map_the_attack aim mapping | timers, ESD gate, HaX, Vance |
| voltage_neutralised | Captured, escaped or KO'd | mappings | ESD gate, call-in |
| esd_authorized / attack_prevented | ESD armed / pressed | mappings / ESD | credits, timers cancelled |
| crew_warned / crew_warned_early | Alarm sounded / sounded before the mapping | `vance`, `vphone` (#set_global) / mapping | see section 7 |
| crew_hint_texted | HaX has sent the night-crew text | mappings on anomaly_detected / clock_started | Cipher talk-down (slice A), crew follow-up |
| level2_hint_texted | HaX has sent the Level 2 / Relay workshop text | mappings after `anomaly_detected` | Hall 1 entry, dial read |
| racks_vented, casualties_occurred, crew_lost, vented_by_trigger, vented_by_alarm_clock | Vent states | timers; crew_lost by mapping when crew_warned is false | credits, `closing`, Voltage |
| cell_alerted | Cipher's radio call got out | `cipher` ink assignment (synced by the engine observer) | `relay` |
| blackout_named | Player has heard Blackout's name | `brief`, `volt`, `closing`, marked layout pickup | credits |
| disclosure_choice | full / quiet / partial | `closing` | credits |
| office_staff_attacked | Ibrahim or Joanne was hit (set on the first hit, short of a KO or not) | mappings on `npc_attacked:ibrahim_diallo` / `joanne_pell` (HaX, appended last) | credits, HaX text |
| robert_vance_attacked | Vance was hit | mapping on `npc_attacked:robert_vance` (HaX, appended last) | credits, HaX text |
| night_crew_struck | A night crew member (gareth_price, dee_bay, sam_whitlock, dee_tied) was punched and shrugged it off | mappings on `npc_shrugged_off:<id>` (HaX, appended last) | credits, HaX text |

Ink variables that are declared in `globalVariables` sync to the game state on assignment without a `#set_global` tag (`public/break_escape/js/systems/npc-conversation-state.js`, observeGlobalVariableChanges).

Exported to m05: voltage_captured, voltage_escaped, casualties_occurred, disclosure_choice, crew_lost, voltage_print_on_bypass, static_left, static_left_alone, vance_is_ally, robert_vance_ko, lore_safehouse_address_found, security_guard_ko. Imported from m03: victoria_fate, danny_fate, danny_ko.

## 9. Open inconsistencies

1. **0800 deadline vs the timers. CONFIRMED (partly by design).** Every pre-mapping line treats 0800 as the deadline: `vance` "That's under four hours", `hax:intel_update` "it's set for 0800. Time, but not much", `brief`, `vphone` "They've set it for 0800". The timers (`sc` :3022-3129) never reach 0800: the vent comes 14 min after the mapping or 30 min after an early alarm, and nothing fires at 08:00. The mapping text "Bank B won't last till eight" re-frames it, so the story holds once the player has mapped the attack. Residual: the phone clock starts 04:05 at rate 1, so a run longer than about four hours shows phone times past 08:00 with the trigger not fired; the `sc` gameClock comment's "a long run still ends well before the 0800 trigger" assumes otherwise. Suggest: a line before the mapping that 0800 is the set time but the cells won't wait (`vphone` already says it), and decide what the phone clock does after 07:59.
2. **"Half an hour" and "under four hours". REFUTED.** "Half an hour" appears only in the before-mapping branches (`vance:vance_crew_offer` else; `vphone` crew offer else; `hax` hint else; `sc` early-alarm text :1084), which match the 24/30 min alarm pair. "Under four hours" is to 0800 from about 04:05, which is right. After the mapping the same lines say the clock is already running.
3. **"Two" on the dropped feed. CONFIRMED: no source.** Credits `sc` :239 and `closing` "two more on the feed", "two on the feed are what it cost", "Two on the feed before the grid caught up" give two deaths; nothing sets it up (how long the feed dropped, who). The only model figures are Voltage's "forty-odd" and the note's 40-60, which are for a full loss. Consistent across the two screens, unsupported. Suggest: one line in the vent text or HaX's text naming the drop and its length, or drop the number.
   **Fixed (PX R2 m15, 19 Dec): the number is dropped in all four places; the screens say "deaths on the feed" without a count.**
4. **Voltage KO credited as capture. FIXED IN TEXT (19 Dec story batch).** `sc` npc_ko:voltage mapping sets `voltage_neutralised` and `voltage_captured` (gated on not escaped); the engine emits `npc_ko:<id>`. The credit says "CAPTURED, Blackout's field lead in custody" and the debrief "Voltage is ours, cuffed or not". HaX's KO text now says their people will collect him once the site is safe, and a promised-alive variant says he is down and breathing.
5. **"Thursday night" vs the dated logs. UNCLEAR.** The email (`sc` vance_warning_email) says "Thursday night"; logs say 9 Jan from 23:41 into the 10th. No year is stated in play. 9 January is a Thursday in 2025, a Friday in 2026, a Saturday in 2027. Not a contradiction unless a year or another weekday is ever stated; note it if one is added.
6a. **Crew count, one set (blind fix, 18 Dec).** Night crew: nine. Hall 2 holds nine, or eight once Dee is taken (`crew_hurt`); every NPC line that says the number reads `crew_hurt` (Voltage's "eleven on site" line says nine on the crew, eight of them in Hall 2 when `crew_hurt`). On the rota: eleven (nine crew, Vance as duty engineer, the gate guard). On site: thirteen (the eleven plus Ibrahim and Joanne). The debrief's "Thirteen people walked out" is the on-site figure.
6. **Eleven vs thirteen. REFUTED as different memberships; one residual.** Voltage's eleven ("the duty engineer, and the man on the gate") and the credits comment's eleven (Vance and the gate guard) are the same people: the duty engineer is Vance (`sc` layout map "Duty engineer's round... (R. Vance)"). Thirteen adds Ibrahim and Joanne, who are off the rota; the debrief says "two of them not on anyone's list". Residual: `mj` description "Eleven people are on site" is an out-of-world line and is wrong now that office staff are on site; HaX's "Eleven people on site" (`brief`) is her rota figure. Suggest: `mj` "Thirteen people are on site" or "eleven on the rota".
7. **Vent at 14 min vs T+12m. CONFIRMED, comment only.** `vphone` comment "racks vent (T+12m, likely mid-finale)" is stale; the timer is 840000 ms (14 min) and `volt` comments say 14. Not player-facing. Suggest: fix the comment.
8. **Relay's "midnight" vs the 22:00-06:00 shift. REFUTED.** `vance:vance_crew_offer` "Your contractor wanted the halls clear from midnight. I said no." Relay is repeating OptiGrid's request, which Vance refused. A player who meets Relay before Vance hears it without that context; optional polish only.
9. **Joanne "Nobody knows I'm in". FIXED IN GAME (November R4 rewording; the line now reads "Inductions today. I'm on nobody's list.", cached).** Was CONFIRMED. `ibrahim:ex_not_on_the_rota` "Inductions today. Nobody knows I'm in." vs `joanne` "Robert said I could use the sofa." and `ibrahim:ex_stay_out_of_the_halls` "Robert says keep out of the halls." Suggest: "I'm not on anyone's list." (matches the debrief).
10. **Cloned card name vs "Level 2 workshop card". CONFIRMED, cosmetic.** One card, three names: RFID card "Workshop Card Level 2" (the card_cloned mapping matches this exact name, so do not rename it without the mapping), dropped item "Workshop Keycard (Level 2)", HaX's "Workshop Keycard (relayed copy)". All open the same lock. Suggest: align the player-visible names only if the mapping condition changes with them.
11. **Ink globals "synced" without #set_global. REFUTED.** `cipher` and `relay` assign `cell_alerted` and `cipher_walked` with `~` only; both are declared in `sc` globalVariables, and the engine's observer writes any declared global to the game state on assignment (`npc-conversation-state.js` observeGlobalVariableChanges), so the `global_variable_changed:cipher_walked` mapping fires. Not proven live in this pass.
12. **crew_warned vs crew_warned_early. REFUTED.** Two globals: `crew_warned` (Vance's ink and phone, #set_global) is what every character reads; `crew_warned_early` is added by a mapping when the alarm comes before the mapping and only starts the longer timer pair and the debrief's "It started your clock early".
13. **Briefing sets blackout_named. REFUTED for the briefing setter.** `brief` :129 sets `blackout_named` inside `critical_mass_explanation`, an optional topic (choice `[Who are Critical Mass?]`, gated on `not knows_entropy_cell`), so the briefing does not set it on every run. Other setters remain (`volt` :238, :266, :412; `closing` :172); the credits line shows only if one of those or the briefing topic ran.

## PX R2 additions (19 Dec)

- Plant room: when Bank B vents (race, clock or alarm clock) and the attack is not prevented, the plant room goes dark with red lights and the inverters pulse red. No klaxon sound: there is no sound action type in the mapping engine yet.
- Voltage barks "That's B. Your clock, not mine." when a clock (not the trigger race) vents Bank B while he is still up; the race keeps "That's B. Press your button now if you like."
- New globals: `plant_reader_tried` (set when the plant-room reader is tried; the duty panel's kit sentence waits for it), `vented_by_clock` (the 14-minute timer fired).
- Early hydrogen alarm (before the attack is mapped) gets its own HaX text; the four "get to that button" texts now wait for attack_mechanism_known.

## PX lift (22 Dec)

- Debrief cuts: the Bank B / clean-run restatement of the opener, the stretcher / cuffs lines, the directive recap, the print-kit line, the root-fix line, "Four missions now", the three Netherton tags, "Done." and the choice restatement. Kept: the VM payoffs (`:359-364`, the "own mistakes" line) and the crew-lost feed line.
- A player who skipped the briefing topic and never found the module sheet now hears "Blackout is Dr James Mercer. He runs Critical Mass and signs their casualty models." (sets `blackout_named`).
- The no-print ending no longer plays the "control room believed its own sensors" line without the print line before it.
- The Hall 2 night-crew phone texts at the alarm now end "Relay's card opens the workshop. Vance's print kit is in there." (the Hall 2 crew text no longer says "behind the inverter wall"; the manifest and the Hall 2 hint still do).
- The hunter's sight line sends the first-fight text ("Tap Punch and hold Block, bottom right, or press F and hold Q.") if no earlier fight has; the plant-door warnings drop the controls for a player who has had it.
