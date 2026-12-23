# m09 Digital Archaeology: story facts

Status (15 Dec, S10-4 final pass): first written 14 Dec from digests A to D, then checked against the ink, the scenario ERB and the `m09_routes` pins after the story rework (S0-S6) and the NP-1 fixes. Anything still marked † was taken from a digest and not grepped; "(not found)" means the source has no such line. Everything unmarked was found in the source. See "Final pass" at the end.

## 1. How to use and maintain this file

- Before changing or adding a line, look up the character in section 4 and any number in section 5. A line must not have a character know something before its gating event.
- Change a fact in the game, change it here in the same commit.
- Pointers are `file:knot` plus a quoted phrase to grep. Line numbers are hints only; they drift.
- Files: `sc` = scenario.json.erb. Ink (`ink/m09_*.ink`): `brief` briefing, `closing` closing_debrief, `hax` phone_agent0x99, `rec` phone_recruiter, `ns` phone_nightshade, `torres` phone_torres, `gary` phone_gary, `hatch` sorensen_hatch, `cage` sorensen_cage, `door` sorensen_door, `noor` noor_haddad, `coyote` old_coyote, `tran` jesse_tran, `guard` archive_guard, `alpha` alpha_recording, `carry` carryover_vars.
- No passwords, PINs, flags, door times or codes belong here. Write [code], [time], [flag].
- The scenario folder's `.md` files are not served to players (same layout as m02, whose facts file was checked for this before its first commit). This file gives away the plot.

## 2. The night

A courier carried the Architect's typed order ("Burn Helena before the Publication. Schedule attached. -- A.") to Mountain States Records & Retention, a commercial archive on the edge of Helena, Montana. SAFETYNET read it and let it go on. The archive's director, Margaret Sorensen, is shredding Series R, where ENTROPY "keeps its people on paper". The player (Agent 0x00), run by Agent HaX, goes in alone ahead of Task Force Null, opens the archive's catalogue server (two VM flags), reads the Recruiter's Insider Threat Initiative ledger (WREN, a sleeper on Task Force Null), takes the Recruiter's call and its deck offer, searches Sorensen's office, then takes Tomb Beta, the Architect's last running server (two VM flags). Flag 3 proves Tomb Beta is a SAFETYNET staff credential and Netherton names the Architect: Dr Adrian Tesseract, SAFETYNET's former chief strategist and HaX's teacher. Flag 4 shows the Publication: every flaw in the stolen database handed out at once, 1,100 to 2,600 deaths in the first month. Tesseract rings HaX on a withheld line and the player hears both sides (voiced). He says he will wipe Tomb Beta, HaX names the server closet, and when the player taps [Understood.] a 120 second count starts on the HUD ("TOMB BETA WIPING"). Pull his uplink in the server closet before nought and the player keeps the full defences list; miss and it goes with the box. The debrief is in a hangar at Helena's airfield.

### Before the mission

| When | Event | Pointer |
|---|---|---|
| 1986 to 2006 | Sorensen is County Clerk and Recorder | `sc` clerk_certificate "1986 to 2006"† |
| 17 Oct 2011 | Tesseract's STRAT-204 course notebook ("Wk 7") | `sc` notebook_scan "17 October 2011" |
| Nov 2011 | Candidate 0x47 (Nightshade, 23) assessed in Tesseract's hand | `sc` plan_cabinet nightshade_file "Seen 7 November"† |
| Q2/Q3 2015 | Harwick & Lowe place H. Kowalczyk and M. Quintero; the Recruiter's "eleven years" | `sc` hl_placing_sheet†; `rec:offer` "eleven years" |
| 2 Jun 2016 | Sun River lease to Big Sky Holdings (20 years) | `sc` lease_file "June 2, 2016"†; `closing:spine` "in 2016" |
| 14 Mar 2017 | Tesseract's Albion memo: notify the vendor in thirty days; board marks it RETAIN | `sc` albion_folder†; `closing:stance` "In 2017" |
| 2019 (seven years ago) | Tesseract leaves SAFETYNET; his staff credential is never revoked | `hax:identity_scene` "until seven years ago" |
| Oct (m05) | The Recruiter's October deal with the player (if made); Torres gives the address. m05's badge log runs Wed 16 Sep to Tue 6 Oct, and m05's own clock comment places the mission in October 2026, so Torres's "back in October" holds | `rec:spring` "in October"; `torres` "back in October"; m05 `scenario.json.erb` door log and gameClock comment |
| Mon to Wed, this week | Guard's log: shredder on its day-shift retention run | `sc` incident_book "MON. SHREDDER, DAY SHIFT" |
| Thu and Fri, this week | Guard's log: shredder "RUNNING AT NIGHT. MRS. S SAYS SCHEDULED. NOTED." (Fri "SAME"); Old Coyote: "It never ran at night before last night." | `sc` incident_book; `coyote` |
| day 10 | WREN's ledger entry updated in Sorensen's hand: "Assigned TF Null, Montana operation" | `hax:ledger_read` "Updated on day ten" |
| two days before day 11 | Nightshade taken (cold-start wording) | `brief:start` "two days ago" |
| night of day 10 | The courier carries the order to the archive | `brief:start` "Last night a courier" |
| morning of day 11 (UTC) | Briefing at the Citadel; plane leaves in ninety minutes | `brief` header; `brief:close` "ninety minutes" |

### The night (clock times)

The game clock shows UTC (the Citadel's clock). The scenario comment is the only place the local time is given.

| Time (UTC) | Event | Pointer |
|---|---|---|
| 04:45 day 12 (about 22:45 Helena, day 11) | Player at the loading dock | `sc` gameClock "04:45" and comment "UTC-6" |
| 35 to 60 minutes of play | The operation | `sc` comment "35-60 minutes" |
| 10:00 day 12 | Debrief in the hangar (clock anchor on `start_debrief`) | `sc` gameClock anchor "10:00" |
| 04:00 day 13 | The cells get the Publication | `hax:hour_read` "Oh-four-hundred, UTC" |
| 03:00 day 13 | The police make the arrests (named route), an hour before the cells get it. Nobody moves earlier, so WREN does not hear | `closing:hub` "arrests at oh-three-hundred, an hour before his cells get it" |
| 06:00 day 13 | The Publication goes out city by city | `hax:hour_read` "oh-six-hundred"; `closing:the_hour` "That leaves us twenty hours."; credits card "06:00 UTC, day 13" |
| before Monday | Every leaver's account checked | `closing:spine` "before Monday" |

### Order of play and triggers

1. Briefing (timed on `game_loaded`, `briefing_played`). Default path: start (the order, the suspect without the name) -> `the_suspect` -> `the_team` (Quintero's raid, Kowalczyk's PIN cracker, narrated; the cracker is in the start kit) -> `the_answer` (the player's one answer, `raid_team_answer`) -> close. Background sits in an opt-in hub ("Before I answer, a few questions."): the wall cards, how the courier was caught, the team, Helena, the Architect. The hub never gates the answer.
2. Loading dock. HaX's `dock` call. Old Coyote challenges on sight in the open stacks; his dock-office key opens the front desk. Noor at the front desk (card given if warned in m05, otherwise cloned). Jesse Tran wiping Series LI at the Legacy Interviews Wipe Console in the server closet (a different thing from Tesseract's wipe; the console says so once the race has started).
3. Reading room: field laptop, flag 1 at the drop terminal sets `flag1_submitted`; HaX's `flag1_read` call (Series R, bay ten, the coded salvage line). HaX opens the restricted stacks.
4. Sorensen at the hatch (`hatch_talked`): the bin choice (`cage_bin`) and the stacks card clone. Or Victoria's maintenance code (m03 recruited). Cage: Sorensen at the feed; her stamp's print opens the plan cabinet (Nightshade's file, `nightshade_file_held`), which brings her `start` knot.
5. Flag 2 (`flag2_submitted`): HaX's `ledger_read` (WREN; the H&L file number is held until the Recruiter's call ends without a sale). The Recruiter rings (`rec_maps`, header), offers WREN's name for her deck; HaX's `deck_resume` or the recruiter file's blocks set `recruiter_offer`, `deck_pulled`, `deck_choice_made`. After a no-sale, `afterwards` gives the file number. HaX opens Sorensen's office.
6. Office: floor safe (cracker), The Reading, master schedule, tape room card; the lease file (`deed_found`).
7. Tape room: Shelf Marks chart (key to the salvage line; the keypad hint points at the Notepad entry "Catalogue: salvage cage"); the Alpha Tape Deck Controller (in Sorensen's office) if the Alpha tapes were pulled. Salvage cage: Tomb Beta. Flag 3 then hand match gives the identity scene (voiced, forced). Flag 4 gives the hour read (text), then Tesseract's call (voiced).
7b. The wipe race (beat 3.7). After the call HaX says the closet ("east of the open stacks"); the player taps [Understood.] (`beta_wipe_started`; the tap also sets `tesseract_call_closed`) and the 120 s timer `beta_wipe` starts at that tap, not at the ring or when the call connects. The uplink lead appears in the server closet. The count runs through chats, room changes and a knock-out (a KO respawns the player in the loading dock; the count keeps running behind the KO screen). A patrol guard and Tran (hostile if he was refused) are on the route. Old Coyote stops challenging on sight once `beta_wipe_started` is set (`sc` Old Coyote `challengeOnSight` `skipIfGlobal`; it never resets). Pull the lead before nought: `beta_uplink_cut`, the timer stops, the defences list goes in the Notepad. Miss: `beta_wiped`, a "gone dark" hint, the rack goes dark, the mirror printout reads LINK LOST.
8. HaX's thread: "His notice." (optional) and "Bring me in." (`start_debrief`; hidden while the count runs, shown after a cut, a miss, or if the call ended without the tap). If optional tasks are open, "Bring me in" raises the "Before the mission ends" overlay ("Keep going" or "End the mission now"), then a second confirm in HaX's thread. Debrief in the hangar: the hour, the name, one race line, the memo stance, the notice if unsent, a question hub with "[Give me a minute, sir.]" (sets nothing; the pen waits and the debrief reopens on the next room entry), then "[Montana, sir.]" and the spine. `report_done` is set on its last line; the closing card and credits roll when the chat closes (`debrief_closed`).

## 3. Cast

Pronouns: "text" = in player-visible text; "style" = voice style or comments only. Voices are from `sc` (digests A/B, †).

| Addressed as | Role | Pronouns | Where | Channel | Voice |
|---|---|---|---|---|---|
| Agent 0x00 (player) | SAFETYNET agent, no cover | none | starts at the loading dock | n/a | n/a |
| Agent HaX ("HaX"; "Ninety-nine" to Tesseract) | Handler; Tesseract's former student | she (text) | Citadel | briefing in person (`hax_voice`), phone (`agent_0x99`), debrief on the line | Aoede† |
| Director Magnus Netherton | SAFETYNET director | he (text) | Citadel, then the aircraft, then the hangar | briefing, identity scene on the call, debrief | Charon† |
| Agent 0x2D 'Anchor' (Quintero) | Raid leader; WREN candidate on the placing sheet | she (style) | briefing only | in person | Kore† |
| Agent 0x5E 'Lantern' (Halina Kowalczyk) | Breaching lead; WREN | she (text) | briefing, hangar | in person | Pulcherrima† |
| Officer Dev Malhotra | Comms | he (style) | briefing | in person | Zubenelgenubi† |
| Officer Kenji Arakawa | US liaison | he (style) | briefing | in person | Achird† |
| The Recruiter | ENTROPY's recruiter (Insider Threat Initiative); never named | she (text) | unseen | phone, voiced | Gacrux† |
| Margaret Sorensen ("Peg" to Noor and Tran; "Mrs Sorensen" to Netherton) | Archive director, 66, ex-county clerk | she (text) | hatch, then cage feed | in person (three NPC records: hatch, cage, door) | Vindemiatrix† |
| Noor Haddad ("Miss Haddad") | Records clerk, 34, Dearborn | she (text) | front desk | in person | Despina† |
| Cody Old Coyote | Night guard, 24, Apsaalooke | he (text) | open stacks, patrol | in person | Rasalgethi† |
| Jesse Tran ("J.T.") | IT contractor, Social Fabric's courier | he (text) | server closet | in person | Puck† |
| Lyle Dillard | Statewide Security guard; m09's open-stacks guard, `m01_maya_ko` route only (Tran calls him in on that route) | he | open stacks (walks in) | asks once, then the player picks: back off (`archive_guard_backed_off`; ten seconds to leave, then he fights if the player stayed or comes back, `back_again`; during the race he doesn't fight), show the letters if `cage_bin == "letters"` (`archive_guard_walked`; he walks out to the dock), or stand (hostile now). KO: debrief line in `closing:the_archive` | Algieba† |
| Dr Adrian Tesseract (the Architect, "A.") | ENTROPY's planner; ex-SAFETYNET chief strategist | he (text) | unseen | documents; HaX's report of his call; Alpha tape (`alpha`, voice fx radio) | Sadaltager† |
| Agent 0x47 'Nightshade' | Triple agent (m08 branch) | he (text) | unseen | phone | Enceladus† |
| David Torres | Turned placement (m05 branch) | he (text) | unseen | phone | Schedar† |
| Gary Whitlock | m02's IT admin (protected branch) | he (text) | unseen | phone | Charon† |
| Narrator | Scene directions | n/a | n/a | n/a | Algenib† |

Unseen, named: Callum Fraser (0x19) and Ana Lúcia Ferreira (0x6B), the last two cards (`closing:spine`); Teresa Villanueva (Butte, the letters' next target); D. Varga ("the Bozeman number", Tran's handler)†; Derek Lawson (m01); Victoria Sterling (m03); Kemal Aydin (m06 branch); Maya Chen (m01 branch).

## 4. What each character knows, and when

### Agent HaX
- Start: the order, the building, Sorensen ("County clerk for twenty years before this", `hax:dock`†), Tran as the IT contractor, the guard "Twenty-four. Not ours, not theirs."†. Knows the Architect's name and has kept it (confession).
- After flag 1 (`flag1_read`): Series R "R-114 to R-161, bay ten", "The first sixteen are already gone."†; sends the coded salvage line.
- After flag 2 (`ledger_read`): 23 placements, 47 candidates, WREN "One of the four you met at the briefing"†; tells Netherton.
- During the Recruiter's call: frames her file and the Alpha tapes (`rec:offer`); "She fired it from Sorensen's office. I'm on the door." (`rec:yes_block`).
- Hand match (`hax:hand_ask`): "Those are my notes. That's his pen." Before Netherton names him.
- Identity scene: confession by m06/m07 branch; "I had his name the night they died." Sets `hax_confession_answer`.
- Hour read: the Publication, cells at 04:00 UTC, 1,100 to 2,600.
- Tesseract's call: the player hears Tesseract on HaX's line (voiced `tesseract_line`); he calls her Ninety-nine, says he knows the player's name, and starts the wipe. HaX names the server closet and why root cannot stop it (`hax:tesseract_call`). After the race: cut, "His full list stays with us"; miss, "Too late", and in both she copied his vendor notice off the box when the player found it, before any wipe, so "the notice is with us, unsent".
- Debrief: "on the line from the Citadel"; last line by confession answer; names the VM arc at concept level.

### Director Netherton
- Briefing: the order (start) and the suspect without the name, in `the_suspect` ("I will not say the name in this room until we can prove it."). How the courier was caught is opt-in background in the questions hub.
- Identity scene (on the call from the aircraft): names "Dr Adrian Tesseract", "our chief strategist until seven years ago", then "HaX." (hand-over cue: "HaX. Tell the agent what you know.", phone ink line 477; the briefing has no hand-over cue).
- Debrief: knows every outcome the player caused, including the race ("You kept his list" on a cut; "He took the full list back" on a miss; the vendor notice is with SAFETYNET, unsent, either way); "That leaves us twenty hours."; WREN by `sleeper_named`/`sleeper_shortlist`; Sun River by `deed_found`/m08 coordinate/else.

### The Recruiter
- Knows the player's kit and that HaX listens (`rec` "with a card cloner, a safe cracker and a handler listening"); knows the October deal on the m05 branch. Sees only that a tape was pulled, not which ("I can't see which tape you pull").
- Never learns whether the player pulled her file on the yes route until she warns (double_crossed).

### Margaret Sorensen
- Knows the player through the Architect's file ("You're the one the Architect writes about", `hatch`†); knows Noor's cover report (`noor_cover`). Never says WREN's name ("I keep records. I don't read them aloud."†).
- Cage: talked down only with Nightshade's file held and fate still "left" ("Your Architect kept his own papers off your list. Only yours burn."†).

### Noor Haddad
- Warned in m05 (list, deal refused): hands her card. Otherwise cold open and a cover choice. Learns she is on a list only if told (`noor_told`) or on the warned branch.

### Cody Old Coyote, Jesse Tran, Lyle Dillard
- Old Coyote believes the cover given until told; told sends him to his truck. He stops challenging on sight once the wipe race has started.
- Tran stops the wipe only if shown the letters (`cage_bin == "letters"`); otherwise "Only force will."†
- Tran warns you off the uplink lead when he sees you in the closet during the race. Pull it after that warning and he attacks ("Big mistake, tourist."); pull it before he has warned you and he only complains.
- Dillard: m09's open-stacks guard, on the `m01_maya_ko` route only (the same global as Tran's sight cone `requireGlobal`).

### Dr Adrian Tesseract
- Knows the player is coming and knows their name; wrote the Reading about the player and HaX ("Their handler will cover for them. She was taught to."†). Speaks once, on HaX's phone line after flag 4, heard by the player; he cannot be answered. He starts the wipe of Tomb Beta and says the full list of his defences goes with it. Never speaks to the player any other way.

### Phone branch callers
- Nightshade (triple agent): rings after flag 1; texts after the file is sent. Torres (turned): rings at the Harwick & Lowe box or after the safe. Gary (protected): rings at the salvage keypad.

## 5. World facts

Places: loading dock (start), front desk, open stacks, server closet, staff passage, reading room, restricted stacks (hatch), restricted cage (feed, plan cabinet), Sorensen's office (floor safe, deck controller), tape room, salvage cage (Tomb Beta). Sun River Regional Control Site (Tomb Gamma), Lewis and Clark County. The Citadel (SAFETYNET). Helena airfield hangar.

Organisations: SAFETYNET, Task Force Null, Analysis; ENTROPY (the Architect, the cells, Social Fabric, the Insider Threat Initiative); Harwick & Lowe (closed search firm); Statewide Security; Big Sky Holdings LLC; Carrow Controls (RM-4 module, Albion's controller); Helena PD.

| Figure | Value | Pointer |
|---|---|---|
| Series R | R-114 to R-161, 48 boxes, bay ten; first 16 gone at flag 1 | `hax:flag1_read`; `noor` "Forty-eight boxes"† |
| Ledger | 23 placements, 47 candidates, 11 legacy | `hax:ledger_read`; `sc` drop_terminal_screen† |
| WREN pool | one of four (briefing team); two on the placing sheet | `rec:tape_choice` "One of four. Two, if that firm's boxes say so." |
| Series LI tapes | 212 reels; 97 kept if the wipe is halted | `sc` credits "97 of 212" |
| Tomb Beta wipe | 120 s, counted from the [Understood.] tap; the lead is in the server closet | `sc` timer `beta_wipe`; `hax:tesseract_call` |
| Defences list | Tesseract's full list of Gamma defences (grouped by sector, with the weaknesses SAFETYNET logged and did not report; no addresses or doors, VM e2e M1); HaX read only a summary aloud in `hour_read`; a cut puts the full list in the Notepad (`beta_defences_list`, "Tomb Beta: full defences list"); the lead's hint is "You pull the lead. The wipe stops, and Tomb Beta's full defences list is saved." | `hax:hour_read`; `sc` server_closet lead |
| Arrests | 03:00 UTC day 13, an hour before the cells (04:00) and three before the Publication (06:00) | `closing:hub` |
| Tesseract's staff login | stayed live seven years after he left; every leaver's account checked before Monday | `closing:spine` |
| Publication | cells 04:00 UTC, public 06:00 UTC day 13 | `hax:hour_read` |
| Deaths | 1,100 to 2,600 in the first month (his own number); briefing: "hundreds" (Analysis guess) | `hax:hour_read`; `brief:the_suspect` |
| Albion hole | about 400 sites; held nine years; vendor fix ninety days | `hax:albion`; `sc` credits "ninety days" |
| Tesseract gone | seven years | `hax:identity_scene` |
| Kowalczyk placed | eleven years | `rec:answer`; `closing:hub` "eleven years" |
| Sorensen | 66†; clerk twenty years; archive "eleven years"† | `hatch`† |
| Noor | 34†; three years at the archive† | `noor`† |
| Old Coyote | 24 | `hax:dock` "Twenty-four"† |
| Infusion pumps | 140 hospitals | `brief:the_suspect` |
| Plane | leaves in ninety minutes | `brief:close` |
| Rent / ransom draw | $4,250 a month; $189,600 (m02 paid branch) | `sc` rent_book, refit_ledger† |
| Crypto file | his name at 87 per cent | `hax:confession` |

Not real (said in game, not true in the story): Noor's and Old Coyote's cover stories (contractor, auditor); Sorensen's "SCHEDULED" to the guard; "CASE FILE -- HELENA" names the city, not HaX (digest B's reading is wrong).

## 6. Outcomes

Credits and closing card are in `sc` (music block, `debrief_closed` row). Debrief lines in `closing:the_archive` and `closing:hub`.

| Axis | Value | What happens | Stated in |
|---|---|---|---|
| Recruiter | taken | WREN named, deck wiped | card "WREN: Halina Kowalczyk. She doesn't know you know."; `closing` "You bought a name" |
| | double_crossed | named, her file pulled; she warns Kowalczyk | `closing:kowalczyk` "walked off the apron"; credits |
| | named | her file pulled after a no | `closing:hub` "arrests at oh-three-hundred" |
| | refused | Alpha tapes pulled | credits "You kept his tapes" (needs `deck_pulled` alpha_tapes); `alpha` |
| | unset (offer never taken) | unreachable: the Recruiter's call is forced after the ledger read, and a hang-up still sets `named` or `refused` | credits "Kept her name, and her price." (dead arm) |
| Wipe race | cut (`beta_uplink_cut`) | uplink pulled in the server closet before nought; full defences list in the Notepad; rack keeps running; Gamma's defences readable | `closing:the_hour` "You kept his list"; credits "you pulled his uplink"; DR ADRIAN TESSERACT "Lost his box" |
| | miss (`beta_wiped`) | count reaches nought; list gone; rack dark, printout LINK LOST; no item | `closing:the_hour` "He took the full list back"; closing card "Tomb Beta: wiped on his word."; credits "wiped. His full list went with it"; exported as `beta_wiped` (m10 sees `m09_beta_wiped`) |
| | neither (call ended before the tap) | no race, no line | `closing:the_hour` says nothing; credits "Rang HaX." |
| Bins (`cage_bin`) | letters / derek_file / nightshade_copy | one saved, the others shredded | credits "Saved from the bins"; `closing:the_archive` Villanueva lines |
| Sorensen | left / talked / ko | feeds all night / writes down every box / lawyer | credits; `closing:the_archive` |
| Noor | ko / told / warned / met / never met | desk / Great Falls / went home / still on a list | `closing:the_archive` |
| | struck (hit, not knocked out; credits only) | credits "Hit at her own desk. Went home anyway."; HaX text "Leave the staff alone, 0x00. They only work here."; clause order KO, told, warned in October, struck, default | credits; header `hax_maps` |
| Old Coyote | ko / told / default | "Not this week" / truck / saw nothing | `closing:the_archive`; credits |
| | struck (hit, not knocked out; credits only) | credits "Hit on his shift. Finished it anyway."; same HaX text (one per first hit of each person; the second can repeat it after a Restart); clause order KO, told, struck, default | credits; header `hax_maps` |
| Tran | left / talked / ko | 212 wiped / walked out, 97 kept / custody, 97 kept | `sc` tape_side_console; credits; `closing:the_archive` |
| | hostile (still "left"): refused the letters, or pulled the uplink after his closet warning was shown | tape side wiped; he fights and stays in the closet | `tran_hostile`, `tran_uplink_warned`; credits "Came at you in the server closet. Wiped the tape side anyway." (with only `beta_uplink_cut`: "Lost his line to Tomb Beta. Wiped the tape side anyway."); debrief "Tran is still loose. The police have his name, but he had a head start."; HaX bring-in confirm "Tran's still in the server closet. He'll swing at you on sight." Lead pulled: his bark is "You pulled my line. There goes my whole night." (warned and already hostile: "You pulled my line. I warned you.") (the Bozeman number is named only in his letters deal) |
| Albion notice | sent / held | vendor fix, watch dark / sites still open | `hax:notice_ask`; `closing:notice`; credits |
| Confession | should_have_told / same_in_your_place / afterwards | HaX's last line | `closing:spine` |
| Memo | yes_albion / no | Netherton's line at the pen | `closing:spine` |

## 7. Choices and consequences

| Choice | Globals | Read by |
|---|---|---|
| Answer to the team | `raid_team_answer` | `rec:answer`, `hax:dock`† |
| Noor's cover / telling her | `noor_cover`, `noor_told` | `hatch`, `closing` |
| Bin at the hatch or door | `cage_bin`, `bin_chosen` | `tran` lever, `hax:afterwards`, `closing`, credits |
| Talk Sorensen down | `sorensen_fate` | `closing`, credits, ledger print |
| Recruiter's offer, tape choice | `recruiter_offer`, `deck_pulled`, `sleeper_named` | `closing`, credits, `alpha`, deck controller |
| October secret | `recruiter_secret` | `hax:afterwards`, `closing:hub` |
| Hand match | `hand_matched` | `hax:identity_scene` (see 9.2) |
| Confession answer | `hax_confession_answer` | `closing:spine`, credits |
| Notice | `albion_notified` | `closing:notice`, credits, card |
| Nightshade's file (triple agent) | `nightshade_shown_file` | `ns` text, credits |
| Memo stance | `memo_stance` | `closing:spine`, credits |
| Kowalczyk's reply | `kowalczyk_reply` | `closing`, credits |

## 8. Story-state globals

| Global | Meaning | Setter | Main readers |
|---|---|---|---|
| `noor_ko` | Noor knocked down | `sc` noor_haddad `globalVarOnKO` | `closing`, credits |
| `old_coyote_ko` | Old Coyote knocked down | `sc` old_coyote `globalVarOnKO` | `closing`, credits, patrol override |
| `noor_struck` | Noor hit once, calm to hostile; cleared by a Restart | header `hax_maps` `npc_attacked:noor_haddad`; reset row on `npc_hostile_state_changed` | HaX text, credits (below KO, told, warned) |
| `old_coyote_struck` | Old Coyote hit once, calm to hostile; cleared by a Restart | header `hax_maps` `npc_attacked:old_coyote`; reset row on `npc_hostile_state_changed` | HaX text, credits (below KO, told) |
| `tran_outcome` | left / talked / ko | `tran` "Go." (talked); header `hax_maps` npc_ko:jesse_tran when not talked (ko) | console, credits, `closing`, `hax` |
| `sorensen_fate` | left / talked / ko | `cage` talk-down; header `hax_maps` npc_ko:sorensen when not talked | `closing`, credits, ledger print |
| `sleeper_named`, `sleeper_shortlist` | WREN named / two names known | `rec:answer`; `sc` hl_placing_sheet onRead | `closing`, card, `hax` |
| `identity_scene_done`, `hour_read_done`, `tesseract_call_done` | story beats played | `hax` | music, `alpha`, hub |
| `beta_wipe_started` | the [Understood.] tap after Tesseract's call; starts the 120 s count | `hax:tesseract_call` | timer, lead reveal, hub guard, status rows, Old Coyote's sight challenge |
| `tesseract_call_closed` | the same tap | `hax:tesseract_call` | music (spy-action cue) |
| `beta_uplink_cut` | the uplink pulled in the server closet before nought | `sc` lead `set_global` | timer cancel, HaX texts, `closing:the_hour`, credits |
| `beta_wiped` | the count reached nought | `sc` timer `beta_wipe` `setGlobal` | HaX texts, rack and printout variants, `closing:the_hour`, closing card, credits, exported |
| `deed_found` | Sun River lease taken | `sc` lease_file onPickup | `closing:spine` |
| `start_debrief`, `report_done`, `debrief_closed` | end sequence | `hax:bring_in_confirm`, `closing`, mappings | clock, music, credits |

## 9. Open inconsistencies

1. **RESOLVED by the rework (S2, S4).** Netherton's cue is now "HaX. Tell the agent what you know."; in `tesseract_call` the player hears Tesseract himself and "Ninety-nine" is his first word, before "Nobody's called me that since the course." Original note: HaX and Tesseract read as one person at one moment. `hax:identity_scene.opening`: Netherton says "We can. Dr Adrian Tesseract." / "He was our chief strategist until seven years ago. He trained half my field officers." / "HaX." The bare "HaX." straight after the name reads as naming her. The rest of the source makes them two people: the confession "He taught me. The margins in that notebook are his." and "He was mine, and I wanted to be wrong."; the call "Nobody's called me that since the course. It's HaX." and "He called me Ninety-nine." "HaX." is Netherton's hand-over cue (`brief:start` "HaX. The wall."). Suggest: "HaX. Tell them." or fold the cue into a stage beat. Linked aim gap: Tesseract never acts on screen; his one live act (the call) is reported second-hand by HaX, and in `tesseract_call` the player hears "Nobody's called me that" before learning what he called her ("Ninety-nine" comes four lines later). Suggest reordering, and consider letting the player hear him.
2. **RESOLVED (partly).** The scene now acknowledges a wrong answer ("You said different. Look at the g again.", `hand_said_different_here`); "[I can't tell.]" gets "Start with the sevens." and does not give the answer away. The hand is still stated as matched if the player never answers (the scene completes `match_the_hand` itself), so the match has no stake when skipped. Original note: `hax:hand_ask`: "Different hands." gets "Look at the loop on the g. Then look again." and "I can't tell." gets "Put the scan beside it. Same pen pressure, same crossed sevens." (gives the answer away); neither sets `hand_matched`. `hax:identity_scene.opening` then runs `{not hand_matched: ... Same hand.}`, completes `match_the_hand` and has HaX state the match. A wrong answer is overruled with no acknowledgement and the puzzle has no stake. Suggest: the scene acknowledges a wrong or missing answer ("You said different. Look at the g."), or the match is required before flag 3's scene, and "I can't tell" becomes an opt-in hint ladder.
3. **"ko" setters (checked, no inconsistency).** `noor_ko` and `old_coyote_ko` are `globalVarOnKO` on the NPCs (`sc` noor_haddad, old_coyote). `tran_outcome = "ko"` and `sorensen_fate = "ko"` come from header `hax_maps` npc_ko mappings when the outcome is not already "talked". Digest D's "no setter" was a slice gap. Side note: Tran's ko line "Tran is in custody" while SAFETYNET does not arrest (`closing:hub` "The police make the arrests"); who holds him is not said.
4. **RESOLVED.** The guard's log now runs Mon to Wed on the day-shift retention run and only Thu and Fri at night ("RUNNING AT NIGHT. MRS. S SAYS SCHEDULED."); Old Coyote: "It never ran at night before last night." Original note: `brief:start` "Last night a courier ... carried this"; `sc` scenario_brief "Tonight the archive's director is feeding a shredder"; but `sc` incident_book "MON. SHREDDER RUNNING ... FRI. SAME." and "five nights running", and Old Coyote "It hasn't jammed once all week"†. Either the log is earlier routine shredding (then say so, e.g. other series) or shorten it to one night.
5. **RESOLVED.** Every Recruiter block and HaX's `deck_resume` now say "Sorensen's card for the tape room will be in there." Original note: `rec:yes_block`/`tape_choice` and `hax:deck_resume`: "She fired it from Sorensen's office. I'm on the door." then "Her card for the tape room will be in that office." "She" is the Recruiter, so "her card" reads as the Recruiter's. Suggest "Sorensen's card for the tape room is in that office."
6. **Arrests at the hour the Publication goes out (resolved, S5-2).** Arrests moved to 03:00 day 13, an hour before the cells get it at 04:00 (`closing:hub`: "an hour before his cells get it. Nobody moves before then. WREN would hear."). The credits card keeps "06:00 UTC, day 13" for the Publication itself.
7. **"Twenty hours" (checked; holds).** `closing:the_hour` "Oh-six-hundred, day thirteen. That leaves us twenty hours." holds against the UTC clock anchor (10:00 day 12). Digest D's "about 48 hours" is wrong. The derivation lives only in a `sc` comment; no player-visible line says the debrief is day 12.
8. **"Four" (looks so).** WREN is "one of the four you met at the briefing" and "One of four. Two, if that firm's boxes say so." Same set (the four officers; the placing sheet names Kowalczyk and Quintero). No fix needed.
9. **RESOLVED as plot.** `hax:ledger_read` now says "Updated on day ten, in Sorensen's hand. 'Assigned TF Null, Montana operation.'" then "Day ten. Before we'd read the order. Someone knew we'd come." The briefing only suspects; the debrief does not repeat it. Original note: WREN's day-ten entry predates the day-11 briefing. Looks so if ENTROPY knew of the Tomb Gamma operation earlier (the Recruiter: "until your Architect took them for Montana"); not checked at source. Check `hax:ledger_read` and the header ledger text, and say who told ENTROPY.
10. **Sorensen's years (looks so).** Clerk twenty years (1986 to 2006) and "Eleven years of other people's paper"† at the archive. Consistent; the gap 2006 to 2015 is never mentioned.
11. **Repeats to watch.** Viral Dynamics told by HaX in the briefing and again by Sorensen at the hatch (or door)†; the "defences built from an entry in the stolen database" line twice per hour-read path only if both questions are asked (they are exclusive per path, so once).

## Final pass (S10-4, 15 Dec)

Checked against `ink/*.ink`, `scenario.json.erb` and `scripts/ink_runtime_check/m09_routes` (r25, r51, r58-r63) after the story rework and the NP-1 fixes. Corrections:

1. Status line replaced; the 14 Dec "Phase 0 first version" wording is gone.
2. Section 2 "Before the mission": the guard's log is now Mon to Wed day-shift retention, Thu and Fri at night, with Old Coyote's "It never ran at night before last night." (was "five nights running").
3. Section 2 night order: the server closet's console is the Legacy Interviews Wipe Console (not Tesseract's wipe); the Alpha deck is the Alpha Tape Deck Controller in Sorensen's office; the Tomb Beta lead's hint text and Notepad item name given; the [Understood.] tap also sets `tesseract_call_closed`.
4. Section 2 beat 8: the warned ending (overlay, second confirm in HaX's thread), the debrief hub including "[Give me a minute, sir.]" (sets nothing, debrief reopens on room entry until `report_done`), and when `report_done` and `debrief_closed` fire.
5. Old Coyote's "stops challenging on sight once `beta_wipe_started` is set" confirmed against `challengeOnSight` `skipIfGlobal`; pointer added.
6. Section 4 and 5: Tesseract's call is heard by the player, "Ninety-nine" first; HaX's day-ten line now carries the plot ("Before we'd read the order. Someone knew we'd come.").
7. Section 8: `tesseract_call_closed` added; `beta_wipe_started` readers now include the lead's reveal.
8. Section 9: items 1, 2 (partly), 4, 5 and 9 marked resolved with the new text; items 3, 6, 7, 8, 10 and 11 unchanged. The 14 Dec handover note is removed.
9. Names to use in other docs: aim 1 "Get In And Reach The Catalogue Server"; the cabinet file is "Nightshade's Candidate File (0x47, 2011)" (not "Candidate Assessment, Intake 2011").
10. Credits lines checked against the music block: Tesseract "Rang HaX. Took his box back." (miss), "Lost his box." (cut), "Rang HaX." (no race); the closing card carries "Tomb Beta: wiped on his word." on a miss only; no card line on a cut.

Still unchecked (†): cast voices and ages, document dates in the safe and salvage cage, and the Nightshade, Torres and Gary call triggers.
