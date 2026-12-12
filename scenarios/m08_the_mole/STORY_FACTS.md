# m08 The Mole: story facts

Status (12 Dec, Phase 0 first version): sections 2, 5, 6 and 9 are checked against the source for the items the brief named. Sections 3, 4, 7 and 8 come mostly from the digests in `tmp/handover/m08_dialogue/story_facts/` and carry a dagger (†) where not grepped. A follow-up writer should grep the † items and complete section 4 per character (see `tmp/handover/m08_dialogue/story_facts/WRITER_NOTES.md` in the main tree).

## 1. How to use and maintain this file

- Before changing or adding a line, look up the character in section 4 and any number in section 5. A line must not have a character know something before its gating event.
- Change a fact in the game, change it here in the same commit.
- Pointers are `file:knot` plus a quoted phrase to grep. Line numbers are hints only; they drift.
- Files: `sc` = scenario.json.erb. Ink (`ink/m08_*.ink`): `brief` opening_briefing, `neth` director_netherton, `hax` phone_agent_0x99, `haxp` agent_0x99 (HaX in the break room), `vec` suspect_vector, `pha` suspect_phantom, `ns` suspect_nightshade, `conf` nightshade_confrontation, `debrief` closing_debrief, `off` background_agent, `ana` background_analyst, `athena` receptionist_ai, `relief` relief_watch.
- No passwords, PINs, service numbers, flags, codes or coordinates belong here. Write "(code: see scenario)" or [coordinates].
- This file is not served to players: `static_files_controller.rb` serves only under `public/break_escape`, and ink is served only through an NPC's `storyPath` (`games_controller.rb` `def ink`).

## 2. The timeline

SAFETYNET headquarters, the Citadel, keeps UTC and is on Level Red. Nine days ago ENTROPY ran four operations "in one night" (Portland). The deployment plan had leaked: ENTROPY knew the player's identity and assignment, and two SAFETYNET agents died at the sites the one team could not reach. While SAFETYNET fought the four fires, ENTROPY walked the Global Threat Database out. Director Netherton has three suspects with planning access: Vector, Phantom and Nightshade. The mole is Nightshade, recruited by ENTROPY in training fifteen years ago. The player (Agent 0x00) works one night in the building: interviews, the code server (VM), the door audit, the Director's safe, then the interrogation suite and a disposition.

"One night" in the briefing (`brief:start` "Four sites in one night") is the Portland night. The present is also a single night, nine days later. Both hold; see 9.3.

### Before the mission

T-0 is the Portland deployment order, 10:41 UTC on D-0 (Leak Timeline "T-0 = deployment order"). D-2 is two days before it.

| When | Event | Pointer |
|---|---|---|
| fifteen years ago | Nightshade recruited in training, aged twenty-three, then left to wait | `conf:hub` "They found me at twenty-three"; credits "left to wait fifteen years" |
| a year ago | Dr S. Okafor's evaluation flags "ideological drift"; Netherton seals it | `neth:audit_right` "I sealed a warning about him a year ago"; `ns:hub` "Dr Okafor flagged you" |
| St. Catherine's (m02) | Nightshade signs out a PIN device and never returns it | `brief:start` "still signed out to Agent 0x47" |
| T-72h | Pacific Northwest contingency plan finalised | `sc` Leak Timeline "T-72h" |
| T-68h | Agent 0x00 pre-positioned, Pacific Northwest | `sc` Leak Timeline "T-68h" |
| D-2 07:00-13:00 | Window of Phantom's badge-audit query | `sc` Badge Audit "Window: D-2 07:00 to 13:00" |
| D-2 07:52 | Off-duty agent 0x3C in (break room; out 13:10) | Badge Audit; `off:testimony` |
| D-2 10:09-11:54 | Phantom on the Zurich flight (wheels up, down) | Badge Audit "TRAVEL DESK"; `pha:hub` "Wheels up 10:09, forty passengers" |
| D-2 10:15 | Nightshade in through CL-1 (Crypto Lab door) | Badge Audit |
| D-2 10:24-10:32 | Vector in the lab, eight minutes; token signed out 10:26 | Badge Audit; `vec:audit_beat` "Eight minutes"; `sc` token slip "Out: D-2 10:26 UTC" |
| D-2 about 10:20-10:30 | Off-duty agent sees someone "the build of" Vector at the far bench | `off:testimony` "Just gone twenty past ten" |
| D-2 10:35 | Vector into the crypto library (LIB-2; out 13:40) | Badge Audit |
| D-2 10:38-11:25 | Plan file open 47 minutes on Cryptography Lab terminal 03 (T-48h) | `sc` Server Access Log; Leak Timeline |
| T-47h | ENTROPY coordination chatter begins | Leak Timeline |
| D-2 11:43 | Nightshade out (23 min before the open, 18 after the close) | Badge Audit; `neth:audit_right` "twenty-three minutes" |
| T-24h | ENTROPY fully prepared | Leak Timeline |
| D-0 09:50 (T-51m) | Deployment confirmed to ENTROPY (the intercept) | `sc` Portland intercept; Leak Timeline "T-51m" |
| D-0 10:41 (T-0) | Deployment order; four sites; two agents die; database stolen | Leak Timeline; `conf:hub` "walked the threat database out" |
| D-0 | Nightshade packs a go-bag: one-way e-ticket to Helena, Montana, for the morning after Portland, never used | `sc` go-bag "He packed to leave nine days ago" |
| D+1 to D+9 | Netherton holds the full intercept without finding the drop | `hax:hub` "the Director's had the key for nine days" |

### Tonight (the mission, about D+9)

No clock times for the present night. Anchors: "Nine days ago I sent you to Portland" (`neth:start`), "Today is day nine" (`brief` m07 branches), Agnieszka chatter "Nine days. Nobody here has slept." (`sc` agnieszka_duda), corridor narration "a few hours ago"† (`debrief:start`). After: "Take your seventy-two hours. Then we go to Montana" (`debrief:the_next`).

### Order of play and triggers

1. ATHENA briefing cutscene on game_loaded (`sc` opening_briefing_cutscene). Sets briefing_played.
2. Netherton brief (`neth:start`). Completes brief_with_netherton; brief_taken. "I'll need access" before the interviews sends the player to the suspects (`neth:access_request`).
3. Interviews: Nightshade (Crypto Lab, west of lobby), Vector (ops floor), Phantom (intel analysis, north of ops). Each sets <name>_interviewed.
4. After interviews_done(): Netherton offers the card clone (`neth:clone_card`); Darkside crack; card emulated at the server-room reader. Earlier alternative: the lobby badge printer (PIN on the break-room post-it; badge_cloned).
5. Server room: Server Access Log excerpt (terminal 03, D-2 10:38, 47 min); VM flags 1 to 4 at the Evidence Relay Terminal. Each flag sends a HaX message.
6. Break room: post-it gives the archives passphrase (code: see scenario); Leak Timeline gives the clock (found_timeline).
7. Archives: Badge Audit Printout sets found_badge_audit, which also makes Julian Sallow and Agnieszka Duda visible (`sc` setVisible on global_variable_changed:found_badge_audit).
8. Netherton "I can name the leak, sir." (`neth:audit_case`): needs the audit, a clock (timeline or access logs), and Vector or Nightshade having confirmed his row (vector_audit_confirmed / nightshade_audit_confirmed), unless both are KO or hostile. Otherwise a four-line stopping sequence sends the player back. Then four questions (audit_c1 to c4): when, who, why not Vector, why trust Phantom's printout. Right: `neth:audit_right` sets mole_identified, named_on_evidence.
9. Safe: the Director's service number from the ops-floor Personnel Print Job opens it (code: see scenario). Holds the intercept, the suite code card, Okafor's evaluation and two sealed files.
10. Suite keypad (suite code). Confrontation opens on room entry when all_flags_submitted, mole_identified and not fate_decided. disableClose.
11. Disposition (`conf:the_choice`): arrest, triple agent, or "Not yet" (held_at_choice).
12. Debrief on conversation_closed of the confrontation once fate_decided and all four flags are in (`sc` "all_in"). Credits on conversation_closed:closing_debrief.

Other naming routes: wrong readings go to `neth:audit_wrong` (audit_misread; audit_closed after three). With Netherton KO or hostile, HaX takes the reading by phone (`hax:hax_read_1` to `hax_read_right`, named_by_hax).

## 3. Cast

| Character | Addressed as | Role | Pronouns | Where | Channel |
|---|---|---|---|---|---|
| Agent 0x00 | "Agent", "0x00" | player | by sprite | everywhere | |
| Director Magnus Netherton | "Director", "sir" | mission authority | he | director_office; corridor for the debrief | in person |
| ATHENA | "ATHENA" | building AI, reception | she† | main_lobby | in person, cutscene |
| Agent HaX (agent_0x99) | "HaX" | handler | she† | phone; break_room | phone, in person |
| Agent 0x23 'Vector' | "Vector" | intelligence analyst, red herring | he | operations_floor | in person |
| Agent 0x88 'Phantom' | "Phantom" | field coordinator, red herring, running his own hunt | he | intel_analysis | in person; voice style "raised in Accra and educated in London" |
| Agent 0x47 'Nightshade' | "Nightshade" | cryptographic-hardware analyst; the mole | he | cryptography_lab, then interrogation_room | in person; RP voice† |
| Off-Duty Agent (0x3C) | | witness | † | break_room | in person |
| Junior Analyst | | ambient | she† | operations_floor | bark, in person |
| Julian Sallow | | duty officer, relief watch | he† | operations_floor, hidden until the audit | chatter, exchanges |
| Agnieszka Duda | "Duda"† | watch log, relief watch | she† | operations_floor, hidden until the audit | chatter, exchanges |
| Dr S. Okafor | "Dr Okafor" | psych evaluator; document only | she† | safe document | |
| The Architect | | ENTROPY leader | he | Tomb Gamma, Montana | named only |

Director's name forms (settled, 9.2): displayName and ink speaker label "Director Magnus Netherton"; door sign, personnel footer and disposition screen "Director M. Netherton"; safe documents "M.N."; keycard "Director Netherton"; spoken "Director Netherton" or "the Director".

## 4. What each character knows, and when

First pass. A follow-up should add per-line gate tables.

### Netherton
- From the start: the three names with planning access; ENTROPY had the player's name before he signed the order. Holds Okafor's sealed warning and the full intercept.
- Will not name anyone on a login: "A login is a key, Agent, not a hand on it." (`neth:audit_case`).
- Learns the name only from the player's reading (`neth:audit_right`) or the misread route. Then orders Nightshade to the suite.
- Never acknowledges what the player carries: "Whatever you are carrying, Agent, I did not see it." (`neth:clone_debrief`).

### HaX
- Relays each flag; after flag 4 asks who was behind the lab door. Hints the archives passphrase is in the break room and the safe via the printout, without the number.
- Takes the reading herself only with Netherton KO or hostile (`hax:hax_read_1`).

### Nightshade
- Knows everything. Interview: calm, "Pull the terminal logs" (`ns:hub`). Confirms his door row when shown the audit (nightshade_audit_confirmed). Okafor line gated on found_nightshade_profile.
- Confrontation: owns the 47 minutes, the recruitment, the database theft; gives Tomb Gamma [coordinates] (`conf:hub`, or `conf:gamma_asked` after the fate).

### Vector
- Alibi "In the crypto library. Alone." Leaves out his eight minutes in the lab until shown the audit (`vec:audit_beat`, vector_audit_confirmed). Suspects Phantom.

### Phantom
- Pulled the badge audit but was interrupted ("Printed. Not collected."). Will not give his alibi until the audit is found. Knows the 47 minutes on terminal 03 but cannot place the terminal (`sc` phantom_notes).

### Off-Duty Agent
- Saw someone "the build of" Vector at the far bench just after twenty past ten (`off:testimony`). True as far as it goes: Vector was in 10:24-10:32.

### ATHENA, Junior Analyst, Julian, Agnieszka
- ATHENA will not read the personnel file; says the Director "signs his service number on every printout he requests" (`athena`).
- Julian and Agnieszka: no clue and no task; chatter plus once-only exchanges, one gated on flag4_submitted and one on mole_identified†.

## 5. World facts

### Places
Main lobby (ATHENA, badge printer); Director's office north of the lobby (safe); operations floor (Vector, analyst, relief watch, personnel print job; doors to archives and server room); intelligence analysis north of ops (Phantom); server room east of ops; security archives (passphrase); Cryptography Lab west of the lobby (Nightshade, terminal 03); interrogation suite south of the lab (keypad); break room west of the lab (HaX, off-duty agent, lockers, post-it, Leak Timeline). CL-1 is "The only way into the lab, the break room and the interrogation suite" (Badge Audit).

### Numbers (single source)

| Figure | Value | Pointer |
|---|---|---|
| Days since Portland | nine | `neth:start`; `sc` scenario_brief; `ns`; `debrief:hub` |
| Dead | two | `brief:start`; `neth:start` |
| Sites | four | `brief:start` |
| Plan open | 47 minutes, 10:38-11:25, terminal 03 | Server Access Log; Leak Timeline |
| Nightshade in lab | 10:15-11:43; 23 before, 18 after | Badge Audit; `neth:audit_right` |
| Vector in lab | 10:24-10:32, eight minutes | Badge Audit; `vec:audit_beat` |
| Phantom's flight | up 10:09, down 11:54; forty passengers; ZRH, seat 14C | Badge Audit; `pha:hub`; boarding stub |
| Service years | Vector eleven, Nightshade fifteen, Phantom sixteen | `sc` dossiers |
| Rest before Montana | seventy-two hours | `debrief:the_next` |
| Codes | (code: see scenario) | `sc` |

### Not real (said, not true)
- Nightshade's interview calm as innocence.
- The off-duty agent's identification of Vector at the bench (a guess).
- Vector's "In the crypto library. Alone." as his whole morning.

## 6. Outcomes

### Nightshade's fate

| Route | Sets | Stated in |
|---|---|---|
| Arrest | nightshade_arrested, fate_decided, tomb_gamma_location_known (`conf:lock_in`) | credits "Handed to the police with the full case file. No deal."; disposition screen |
| Triple agent | nightshade_triple_agent, triple_agent_first_payment, fate_decided | credits "Left in place as a triple agent, on the Director's signature" |
| KO before fate | nightshade_arrested, fate_decided, nightshade_ko_before_fate (`sc` mapping npc_ko:nightshade_confrontation, condition !fate_decided) | credits "Knocked down before he could answer"; "TOMB GAMMA: Named, not located"; HaX "We've no coordinates for Tomb Gamma." |
| Held ("Not yet") | held_at_choice only | No ending. Re-entering the suite returns to the_choice. Debrief and credits need fate_decided |

`conf:lock_in` sets tomb_gamma_location_known even if the player never asked, then plays gamma_asked. So "Named, not located" shows only on the KO route.

### Naming route (credits)
Named from the audit before root / against the box's minute / not on the first reading; misread three times (the Director read it); read to HaX with the Director down or refusing.

### Others
Suspect lines per accusation, apology, KO or hostile; recovered items; debrief stance (defended or owned); Architect line on tomb_gamma_location_known.

## 7. Choices and consequences

| Choice | Globals | Read by |
|---|---|---|
| First theory to Netherton | suspect_theory | credits |
| Accuse a suspect out loud | accused_<name>† | credits; suspect ink |
| Apologise after a wrong accusation | <name>_apologised† | credits |
| Server-room route | netherton_card_cloned / badge_cloned / netherton_card_taken | credits "THE SERVER ROOM" |
| Pick a locker in view | locker_seen_picked | credits; `off:on_locker_picked` |
| Audit reading | named_on_evidence, named_before_box, audit_misread, audit_closed | credits; debrief |
| Fate | section 6 | credits, debrief, disposition screen, HaX in person |
| Debrief stance | debrief_stance | credits "ON THE RECORD" |
| KO or strike | <id>_ko, <id>_hostile | credits; debrief; HaX |

## 8. Story-state globals

| Global | Meaning | Setter | Main readers |
|---|---|---|---|
| brief_taken | Netherton brief done | `neth` | interviews |
| <name>_interviewed | interview done | suspect ink | `neth` interviews_done() |
| found_badge_audit | audit read | `sc` badge_audit_printout | `neth:audit_case`; relief watch visibility |
| found_timeline / found_access_logs | the clock is known | `sc` | `neth:audit_case` |
| vector_audit_confirmed / nightshade_audit_confirmed | a man on the audit owned his row | suspect ink | `neth:audit_case` |
| mole_identified | case made | `neth:audit_right`, `hax:hax_read_right` | suite, confrontation, debrief |
| fate_decided | disposition entered | `conf:lock_in`, KO mapping | debrief start |
| tomb_gamma_location_known | coordinates heard | `conf` | credits, debrief |
| nightshade_ko_before_fate | suite KO before fate | `sc` agent_0x99 mapping | credits, debrief |
| nightshade_ko | interview NPC KO (globalVarOnKO) | `sc` agent_nightshade | credits "Knocked down in his lab" |
| held_at_choice | disposition postponed | `conf:the_choice` | `conf:start` |

## 9. Open inconsistencies

9.1 Phantom's route. Badge Audit "Zurich handover"; stub "Destination ZRH"; `pha:hub` "the Zurich flight"; `pha:accuse` "thirty thousand feet over France with forty witnesses". Consistent: a UK-to-Zurich flight of 1 h 45 crosses France, and 10:38-11:25 falls mid-flight. The departure airport is never stated. Separate gap: the stub's "Usual place. Bring the list." is never explained in any ink.

9.2 Director's name forms. Not an inconsistency; the forms divide by medium (section 3). Two NPC records (director_netherton, closing_debrief) share the displayName.

9.3 "Nine days ago" against "one night". Not an inconsistency: "Four sites in one night" is the Portland night, and every "nine days" line agrees. "Nine days ago we handed the enemy the map" (`debrief:hub`) means the database theft that night. Real slip: ATHENA's "Vector has a hardware token out tonight" (`brief:start`) against the slip "Out: D-2 10:26 UTC", eleven days earlier and still out. Suggest "still out since before Portland".

9.4 Nightshade KO credits key. Not an inconsistency. The mapping sets nightshade_ko_before_fate and credits read it. "Knocked down in his lab" reads nightshade_ko from the interview NPC. Both wired.

9.5 Held route and credits. Not an inconsistency: "Not yet" sets no fate, and the debrief (and its backstop, which needs debrief_played) needs fate_decided. Pacing note (transcript part 5): the debrief starts straight after a real choice, so the narrator's "Anything else in the building, finish it first" helps only a player who picks "Not yet". The HaX voice note was skipped. Owner call.

9.6 Julian Sallow and Agnieszka Duda never seen in the transcript. Designed: both are initiallyHidden and become visible on found_badge_audit. The transcript took no ops-floor listing after reading the audit. Open check.

9.7 Safe overlay showing its code. Not so. The observations read "The keypad is the way in tonight: biometrics are logged, ..." with no code; the transcript's "[code]" there was the recorder's mask catching text after a colon.

9.8 Leak Timeline giving the door answer. Partly. No name, but it ends "a terminal in the Cryptography Lab. Find out who could get through the lab door. Get the door logs." With Netherton's brief placing Nightshade in the Crypto Lab, a player can guess before the audit. The method is also told by Phantom's notes, the access-log pencil note and HaX after flag 4. Owner call (clues-leave-deduction). The timeline's author ("someone's working notes") is never named.

9.9 Netherton "Whatever you are carrying" repeat (transcript part 3). Source has it once; a reopen replays it by design. Live check.

9.10 "I can name the leak" loop (transcript part 4). The four-line stopping gate in `neth:audit_case` waits for Vector or Nightshade to confirm a row, but nothing tells the player to take the audit to them first. The transcript player hit it three times. Plan row.

9.11 Flag reward wording "Root: the access logs name the account" sits beside the later point that a login names no person. Probably consistent (account, not person); check the wording reads that way.

## Open checks

- 9.6 live proof that Julian and Agnieszka appear after the audit.
- 9.9 on-screen check of the "Whatever you are carrying" repeat.
- 9.11 reward wording.
- † items in sections 3, 4, 7 and 8 (voices, pronouns, accusation and apology globals, relief-watch gates) need a grep.
- Credits text was not seen live; section 6 is keyed from `sc`.
