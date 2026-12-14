# m10 Full Disclosure: story facts

Status (14 Dec, first pass, Phase 0): written from EXISTING_INVENTORY.md and digests B, C, D and E (tmp/handover/m10_dialogue/). There is no transcript and no digest A (the first part of the scenario was not digested). Facts marked † come from a digest and were not grepped at source. Everything in section 9 was checked at source unless it carries a †. See "Handover" at the end for what is left.

## 1. How to use and maintain this file

- Before changing or adding a line, look up the character in section 4 and any number in section 5. A line must not have a character know something before its gate.
- Change a fact in the game, change it here in the same commit.
- Pointers are `file:knot` plus a quoted phrase to grep. Line numbers are hints only.
- Files: `sc` = scenario.json.erb. Ink (`ink/m10_*.ink`): `neth` director_netherton, `hax` phone_agent0x99 (HaX on the phone), `haxp` hax_post (HaX in person before the breach), `six` six_oclock, `hear` hearing, `cit` citadel, `tess` tesseract, `ns` nightshade, `kow` kowalczyk, `kowc` kowalczyk_core, `quin` quintero, `arak` arakawa, `mal` malhotra, `vec` vector, `pha` phantom, `min` minders, `volt` voltage, `stat` static, `gary`, `imran`, `wen` wendell, `asa` asante, `mer` mercer, `vic` victoria, `vicl` victoria_line, `vos`, `fon` fonoti, `ghost` ghost_phone, `vance` vance_phone, `elena` elena_phone, `grd` guards, `fps` fp_support, `cv` carryover_vars.
- No passwords, PINs, codes, flag values or door codes belong here. Write "(code: see scenario)". Story clock times (the HUD clock and spoken times) are not secrets and are recorded.
- This file is not served to players: as for m08, `static_files_controller.rb` serves only under `public/break_escape`, and ink is served only through an NPC's `storyPath` (`games_controller.rb` `def ink`). † Not re-checked for m10; same engine.

## 2. The timeline

Premise: SAFETYNET raids Tomb Gamma, a converted Cold War bunker in Montana (`six:executed` "a converted Cold War bunker in Montana"), where Dr Adrian Tesseract, the Architect, will release ENTROPY's whole vulnerability database ("the Publication") at 06:00 UTC, city by city, hospitals first (`hax` "Six o'clock UTC, city by city"). Two ENTROPY cells get it two hours early at 04:00 (`neth:briefing_stakes`, `hax:the_head_start` "The cells get the database at four."). Tesseract has opened the door for Agent 0x00 by name. One of the raid team is WREN, a sleeper placed eleven years ago (`neth:aside` "Placed eleven years ago"): it is Kowalczyk. The player breaches, finds the sleeper (optional), cuts the gallery shutter, works the release console, gets through the outer lock, and decides at the core: the console, the database, and Tesseract's end. The closing scene at 06:00 (or a hearing, or the Citadel) reads the choices of m01 to m10.

### Before the mission

| When | Event | Pointer |
|---|---|---|
| fifteen years ago | Nightshade recruited; "Fifteen years one of ours" | `neth:briefing` "Fifteen years one of ours"; `ns:shown` "fifteen years of me in his own hand" |
| eleven years ago | WREN placed; the Recruiter paid Kowalczyk's mother's care home | `neth:aside` "Placed eleven years ago"; `six:kow_reply` "Eleven years she paid my mum's care home" |
| nine years ago | Tesseract wrote the Albion notice to the vendor and never sent it; argued for the vendor and lost | `tess:flag4_lines` "Nine years, and never sent" / "argued for the vendor nine years ago" |
| seven years ago | Tesseract walked out of SAFETYNET; the night he left he asked HaX to go with him | `neth:briefing_name` "He walked out seven years ago"; `six:the_rest` "he asked me to go with him" |
| March | Voltage found the casualty figure was wrong and said nothing | `volt:escaped_menu` "I found it in March. I said nothing." |
| three weeks ago | Gary (unprotected route) took the bench job | `gary:tech_3` "Three weeks I've been here." |
| Tuesday | A crate signed for at the service door on a raid-issue badge | `imran:imran_taken` "on Tuesday. Raid-issue badge." |
| last night | The Helena archive (m09) gave a name, an hour and WREN; Tesseract rang HaX | `neth:briefing_name` "An archive in Helena, last night, gave us three things"; `neth:briefing_invite` "He rang me last night" |
| Day 13 | The release night ("RELEASE ... UTC, DAY 13") | `sc` sealed_hatch observationVariants; `neth:briefing_team` "Day thirteen. Eleven counties." |

### Clock (one clock, UTC)

The HUD clock starts at 01:45 and moves on anchors set by `raid_clock` (`sc` gameClock, about line 1324). Arakawa says the raid clock is UTC (`arak:gate` "Our clock runs on UTC."). Montana is the place, not the zone; no local time is used.

| Time | Beat | Anchor setter / pointer |
|---|---|---|
| 01:45 | Briefing at the forward post | gameClock start; `neth:briefing` "at a quarter to two" |
| 01:52 | Breaching case signed out (Kowalczyk and Arakawa) | `hax:signout` "Opened one fifty-two." † |
| 01:58 | Cloner in the breaching case reads Malhotra's badge | `pha:the_list` "at one fifty-eight"; `kow:card_3` (player option) |
| 02:00 | Table settled and gate console used, or split started | raid_clock t0200 |
| 02:10 | Core service door opens on Malhotra's badge; Arakawa on the phone to his daughter, Malhotra on the line to HaX | raid_clock t0210 (Netherton closed, split); `arak:gate`; `mal:post` "I was talking to HaX at ten past" |
| 02:20 | Quintero back from the drain; pair back | raid_clock t0220; `quin:post` |
| 02:30 | Blast door open; tunnel post changes shift, empty a quarter of an hour | raid_clock t0230 on breach_open; `ns:shown_doors` "half two" |
| 02:45 to 03:30 | Room anchors (security office to server hall) | anchors exist; their room setters are ERB-built † |
| 03:45 | Gallery door open; HaX: "Fifteen minutes to their head start." | raid_clock t0345 on gallery_open; `hax:gallery_open_call` |
| 04:00 | Head start goes (or not) when the outer lock opens | raid_clock t0400 on head_start_out; `vos:vos_rest` "My delivery came at four." |
| 05:00 to 05:30 | Operations pay out or go dark; couriers go at half five (surrender) | `six:secured_cell`, `six:dark_ops`, `six:van` |
| 05:55 | Ending chosen at the core | anchor `ending !== ''` |
| 06:00 | Release time; closing scene | raid_clock t0600 on six_done; `six:the_rest` "the screen turns over to six. Nothing happens." |

### Order of play and triggers

1. Briefing (timedConversation, Netherton, `start`), the table business (Nightshade by `door_branch()`, Netherton's aside on WREN), HaX in person.
2. Gate console VM, flag 1 at the gate terminal; Arakawa's 02:10 call; pair back.
3. Blast door opens for 0x00 (needs flag 1) → breach call. Tunnel post (talk past, ladder, or Nightshade's route).
4. Security office: duty handset rings → Ghost's call (by m02 imports); records cupboard, fitter's locker, door log (whodunit clue 1).
5. Workshop floor: Imran and Gary; casualty sheet, margin strip, bench terminal; bench log (clue 2) and cracker rack.
6. Power room: the shutter cut by Voltage (captured), Voltage escaped (print, talk, fight), Wendell, or by hand with Vance / Elena / HaX on the phone.
7. Server hall: flags 2 and 3 (VM); release console: kill one share or trace one; Victoria's call on the arrested branch.
8. Gallery (HaX jammed): Victoria or Vos, Fonoti and the outer lock (keypad print) → outer lock opens, head start resolved at 04:00.
9. Core: flag 4 (VM), Tesseract's case, the console, the database, his end; Kowalczyk's entry if not caught.
10. Close: six_oclock (arrest, surrender, lethal, executed, scorched), hearing (scorched), citadel (joined).

## 3. Cast

Pronouns are from player-visible text unless noted.

| Name (addressed as) | Role | Pronouns | Where | Channel | Voice key |
|---|---|---|---|---|---|
| Agent 0x00 ("Agent", "0x00") | Player | not fixed | all | | |
| Agent HaX (Tesseract calls her "Ninety-nine") | Handler, Tesseract's former student | she/her (`six:fortyseven_kept` "Tell her properly"; `mal:post` "Ask her.") | forward post in person, then phone; in the core scenes | phone, in person | hax_phone, hax_briefing, hax_debrief |
| Director Magnus Netherton ("Magnus" to Tesseract) | Raid commander | he/him | forward post; core (database) | in person | netherton |
| Dr Adrian Tesseract, the Architect ("Adrian") | Villain | he/him | core | in person | tesseract |
| Agent 0x5E 'Lantern', Halina Kowalczyk, WREN | Breach specialist; the sleeper | she/her | forward post, core | in person | kowalczyk |
| Agent 0x2D 'Anchor', Marisol Quintero | Lead on the ground | she/her (`quin:accuse_check` "clear her") | forward post to core | in person | quintero |
| Officer Kenji Arakawa ("Kenji" to Kowalczyk) | Breach and liaison, packed the case with Kowalczyk | he/him | gate, then with the player | in person | arakawa |
| Officer Dev Malhotra | Comms at the van end | he/him | second van | in person | malhotra |
| Agent 0x23 'Vector' | Paper and locks (m08) | he/him | forward post, security office | in person | vector |
| Agent 0x88 'Phantom' | Lists and sign-outs (m08) | he/him | forward post | in person | phantom |
| Agent 0x47 'Nightshade' | Ex-agent mole (m08); route by `door_branch()` | he/him | table, van, blast, gallery lock | in person | nightshade |
| Voltage (Critical Mass) | m04 villain, power room | he/him | van (captured) or power room | in person | voltage |
| ENTROPY Operative 'Static' | Beside Voltage on one m04 branch | † | power room | in person | static |
| Wendell Briggs ("Mr Briggs"); Dale (off-screen) | Generator man | he/him | power room | in person | wendell |
| Gary Whitlock | m02 IT lead; consultant or bench tech | he/him | workshop | in person | gary |
| Imran Siddiqui | Bench tech, Gary's trainee | he/him | workshop | in person | imran |
| Dr Abena Asante | Corrected the casualty model | she/her † | server hall (unless m07 Mercer outcome) | in person | asante |
| Dr. James Mercer ("Blackout") | m07 | he/him | server hall | in person | mercer |
| Victoria Sterling | m03 broker | she/her | gallery (recruited, escaped) or phone (arrested) | in person, phone | victoria |
| Pieter Vos | Zero Day buyer | he/him | gallery (when Victoria is not) | in person | vos |
| Sione Fonoti | Lock guard, carries the gallery code card | he/him | gallery lock end | in person | fonoti |
| Farah Qureshi | Gallery guard "on till six" | she/her | gallery | in person | farah |
| Ghost | m02 ransomware | † | duty handset | phone | ghost |
| Robert Vance / Elena Rodriguez | Talk the cut by hand (m04 ally / m07 turned) | he / she | phone | phone | vance, elena |
| Darren Price, Sofia Marchetti | Forward-post support staff | he / she † | forward post | in person | fp_darren, fp_sofia |
| Guards (tunnel, duty x2, workshop, hall x2, monitor, reinforcements) | Hired, American; do not know what the bunker is for | mixed | each room | in person | guard_m, guard_f |
| The Recruiter | Bought WREN | she/her (`tess:double_cross_out` "She told me") | off-screen | texts | |

Voltage is he/him across the campaign; Relay (not in m10) and Victoria are she/her.

## 4. What each character knows, and when

### HaX
- Start: Tesseract trained her; he walked out seven years ago (`neth:briefing_name`). He rang her last night (`neth:briefing_invite`). She promises "the rest" at six (`haxp:hub`, sets hax_rest_promised).
- Door log: the core service door at 02:10 on Malhotra's badge (`hax:door_log`). She knows Malhotra was on the line to her at ten past (`hax:alibi`; `mal:post`).
- After the shutter and flags: the kill config is behind the sealed hatch; "his box" holds a code (`hax:hatch_topic`, `hax:box_topic`) †.
- Jammed in the gallery (hax_jammed on gallery entry); back after the outer lock (`sc` "Lost you up there. I'm back.").
- Never learns the content of the player's m09 Recruiter talk unless told at the close (`six:fortyseven`, `hear:fortyseven`).
- Tells "the rest" once per run: six_oclock for arrest, surrender, lethal; the hearing for scorched (`six:the_rest`, `hear:the_rest` "The night he left, he asked me to go with him.").

### Netherton
- Start: the Helena three things (name, hour, WREN) (`neth:briefing_name`, `neth:aside`). Tells no one else on the team about WREN (`neth:aside` "I will say nothing to them").
- Reacts to accusations through HaX (`hax:accuse_right`, `hax:accuse_wrong`); sends a wrong suspect back.
- At the core he argues the database costs and signs the call (`tess:database_costs`, `tess:database_menu`).

### Tesseract
- Knows the head-start result on arrival (`tess:arrival` by head_start_out), the m06 freeze, the m09 receipt, the player's m01/m07/m09 stances, the KO count (`tess:ko_sting`), and the two dead agents (`tess:rec_cold`).
- Does not name WREN until she comes in (`tess:wren_beat`).
- Quotes Ghost's St. Catherine's lesson without the player having heard the call (`tess:case_lesson`): by design per comment †.

### Kowalczyk (WREN)
- Copied Malhotra's badge with a cloner in the breaching case at 01:58, opened the service door at 02:10. Lies: the door was Malhotra; then "I packed that case with Kenji" (`kow:card_1`, `kow:card_4`).
- Cracker "never went through stores" (`neth:briefing_team` "No stores label"; `kow:card_5`).
- On a taken m09 offer she starts cuffed in the van (`neth:aside_taken`).

### Arakawa, Malhotra, Quintero, Vector, Phantom
- Arakawa: on the phone to his daughter at 02:10 (she turns nine on Saturday) (`arak:gate`). Wrong accusation sends him to the post.
- Malhotra: comms at the van end, re-vetted for a week after the mole (`mal:post`). Wrong accusation: headset off, in the van.
- Quintero: took the drain, back 02:20; objected at the briefing ("noon tomorrow with twice the people"); her secret is the refused second team and Fraser and Ferreira (`quin:lock`).
- Phantom: his list gives clue 2 (`pha:the_list`, sets clue_bench_log): "Two names signed for the case."
- Vector: gives the records cupboard code (Citadel annex make) (`vec:so`).

### Nightshade
- Routed by `door_branch()` (`cv`): shown (m08 triple agent and m09 shown file), unshown (triple agent), arrested (arrested, not KO'd), silent (else).
- Knows the tunnel post empties at half two and that entry three on the plans is a lie (`ns:shown_doors`). Hint "They always borrow a badge" only while whodunit_live.

### Room cast
- Gary: consultant (m02 protected) or bench tech (not protected and not exposed hospital). Imran follows Gary on the tech route.
- Imran: knows the sheet is pinned over his bench; the margin strip is "not plain English" (`imran:imran_margin`). Friend Farah is on the gallery till six.
- Wendell: thinks the servers belong to a "data company out of Denver" until told (`wen:wendell_menu`).
- Voltage: knows his figures; on the escaped route the casualty sheet is "wrong by a thousand" and he found it in March.
- Victoria: recruited, escaped, or (arrested) phone only; Vos holds the lock end otherwise.
- Fonoti: "They told me somebody would tonight. Not why." (`fon:talk`).
- Guards: hired; "nobody here knows what the bunker is for" (`grd` header).

## 5. World facts

Places: forward post (two vans, folding table, gate hut), blast tunnel, security office, workshop floor, power room, server hall, gallery, core. Helena (m09 archive). Billings (Arakawa's road home). Seattle first on the plotting board.

Organisations: SAFETYNET, the Council, ENTROPY, Zero Day, Critical Mass, Social Fabric, HashChain, the Recruiter.

### Numbers (single source)

| Figure | Value | Pointer |
|---|---|---|
| Publication deaths, first month | eleven hundred to twenty-six hundred (low end, "I don't round down") | `tess:case`, `tess:join_1`, `neth:briefing_stakes` |
| Head start | two hours, at 04:00 | `neth:briefing_stakes`, `ghost:selling` |
| Resale buyers (Ghost) | five | `ghost:selling`, `hax:console_menu`, `six:numbers_core` |
| Zero Day buyers (traced) | four | `six:numbers_core` |
| Backdoor queue | forty-seven million systems (fourteen million if m07_team_redirected) | `hax:backdoor_topic`, `tess:console_stop` |
| Recruiter's list ("the forty-seven") | forty-seven names | `tess:case_recruiter` "Forty-seven names, Ninety-nine." |
| Infusion pumps | a hundred and forty hospitals | `tess:exch_2`, `tess:database_costs` |
| Hospitals fixed after St. Catherine's | forty | `tess:exch_2`, `six:season` |
| Vendors / patch window | forty / ninety days | `six:database_beat` |
| Water utilities on manual | three | `six:database_beat` |
| Money kept as evidence | twelve point eight million | `six:numbers_more` |
| Dead agents | two (Callum Fraser, Ana Lúcia Ferreira) | `tess:rec_cold`, `quin:lock` |
| Albion night crew | nine | `tess:albion_sting` |
| Counties | eleven ("since Austin") | `neth:briefing_team`, `six:season` |
| Wrong-suspect years | Malhotra eleven years' service | `mal:accuse_check` |
| Keypad | four digits, each once (code: see scenario) | `sc` keypad face plate |

### Not real (said in the game, untrue in the story)
- Wendell's "data company out of Denver".
- Kowalczyk's door-log story (Malhotra) and "Ask him where he was at ten past".
- The guard alibis the player can use ("Netherton's orders", "Shift change. Orders from upstairs").
- Tesseract's plans "original, unchanged" told to Nightshade (`ns:deal_close`).

## 6. Outcomes

### Ending (`ending`)

| ending | Set at | What happens | Stated in |
|---|---|---|---|
| arrest | `tess:end_menu_standing` or "Hold fire" in `tess:reach` | Tesseract in the police van; HaX testifies | `six:van` "A trial. He will make speeches. Let him."; HaX "It's afterwards." |
| surrender | `tess:end_menu_standing` "Then cooperate." | No trial; couriers went at half five | `six:van`; `tess:ending_surrender` "by Thursday" |
| lethal | "Fire." in `tess:reach` | He reached; a martyr | `six:numbers_core` "He reached. I will put that first." |
| executed | "Do it." after `tess:cold_warning` | Player shot an unarmed man; held | `six:executed` screen text; "Take 0x00 to the second van." |
| scorched | "Wipe both." (database both_wiped) | Player suspended; hearing | `six:scorched_close`; `hear` |
| joined | `tess:join_3` "Yes. Publish it." | Released everywhere; MISSION FAILED card; Citadel scene | `tess:join_end`; `cit` |

### Database (`database_outcome`): secured (vault, one cell rolled up, `six:secured_cell`), disclosed (vendors, ops go dark, `six:dark_ops`), both_wiped (scorched).

### Head start (`head_start_out`, set when the outer lock opens, `sc` about line 1974): both, zero_day, ghost, none. Driven by share_zero_day (live, traced, stopped) and share_resale (live, stopped). `six:numbers_core` and `tess:arrival` read it.

### Whodunit: right (Kowalczyk; sleeper_caught, wren_held) or wrong (officer_out = suspect, wrong_accusation). If WREN is never named she walks into the core herself (`tess:wren_beat`, wren_at_core).

## 7. Choices and consequences

| Choice | Globals | Read by |
|---|---|---|
| Nightshade at the table | nightshade_taken_in, nightshade_map_used, nightshade_deal, nightshade_tethered, payment_checked | tunnel guards, gallery lock, `six:van`, `quin:lock` |
| Ghost's call | ghost_sale, ghost_answer, ghost_gift, ghost_watch_on_route | Imran's card, Fonoti, `six:phone_beat` |
| Imran / Gary | imran_outcome, gary_outcome | power room door, Farah, `six:walk_*` |
| Shutter cut | voltage_outcome, wendell_outcome, cut_by_hand, gallery_camera_blinded | `six:walk_voltage`, `six:walk_wendell` |
| Release console | head_start_killed (zero_day, ghost, trace), share_* | head_start_out, `tess:arrival`, Vos, Victoria |
| Gallery | victoria_gallery, vos_outcome, lock_guard_known | Fonoti, reinforcements, `six:dark_ops` |
| Accusation | accused, officer_out, wren_held, *_recalled | `tess:wren_beat`, `six:the_rest` |
| Core | console_choice, database_outcome, ending, kowalczyk_answer | closing scenes, exports |

## 8. Story-state globals

Exports: ending, database_outcome, sleeper_caught, wrong_accusation, head_start_out, partial_release, media_story_ran (`sc` exportGlobals). Key imports: m02_gary_protected, m02_exposed_hospital, m02_ghost_deal_*, m03_victoria_fate, m04_voltage_captured/escaped, m04_vance_is_ally, m04_static_left, m06_assets_seized, m06_monitoring_enabled, m07_team_redirected, m07_mercer_fate, m08_nightshade_triple_agent/arrested, m09_recruiter_offer, m09_recruiter_secret, m09_nightshade_shown_file, m09_hax_confession_answer, m09_memo_stance (`cv`). Setters in other missions not checked †.

## 9. Open inconsistencies

1. "The forty-seven" (`six:fortyseven_*`, `hear:fortyseven`). Digest C read it as the forty-seven million backdoor systems. It is the Recruiter's forty-seven names, gated on m09_recruiter_secret ("kept"/"denied"), matching `tess:case_recruiter` "Forty-seven names". Digest wrong; no fix. But the same number names two things in one mission (47 million systems and 47 names). Suggest: keep, or change the backdoor figure so "the forty-seven" is unambiguous. Minor.
2. Casualty sheet "his" vs "your". `tess:case` "You never read his sheet" is HaX to the player about Tesseract's sheet; the object says "His casualty sheet" (`sc` casualty_sheet observations). "your sheet" is the player to Tesseract (`tess:exch_1_menu`). Looks only; no fix.
3. Kenji is Arakawa: `arak` speaker tag "Officer Kenji Arakawa"; `kow:post` "Kenji packed half of it". Settled; no fix. The player never hears "Kenji Arakawa" spoken; consider "Arakawa" in `kow:card_4` so the lie points at a name the player knows. Minor.
4. Gallery call time: confirmed 03:45 (gallery_open sets raid_clock t0345; `hax:gallery_open_call` "Fifteen minutes to their head start"). Consistent.
5. Clock zone: one clock, UTC (`arak:gate`). Montana appears only as place. Local Montana time would be evening at 06:00 UTC, yet `six:opening` reads like dawn-ish night work ("Go and get warm", floodlights) and Arakawa "I'll open the road at seven" (`arak:end_rest`) uses an unstated clock. Minor; owner call on whether to state "UTC" once more at the close.
6. `head_start_out == "none"` (`six:scorched_close`): digest C said no setter. Setter exists (`sc` outer_lock_open mapping, both shares stopped). Digest wrong; no fix. But `six:numbers_core` has no "none" branch and falls to "The cells got nothing at four." which is right for none.
7. Nightshade "has been moved. I cannot reach him." (`six:dark_ops`, needs not m09_nightshade_shown_file) vs Nightshade at the van window (`six:van`, nightshade_taken_in, set only on the shown branch which needs the shown file, `cv:door_branch`). Exclusive. Looks only.
8. HaX's "the rest" told twice? The arc says it repeats in six_oclock and the hearing. six_oclock sends scorched to scorched_close (no rest) and the hearing tells it; arrest/surrender/lethal hear it at six. One telling per run. Looks only.
9. "I liked you. I'd still have pressed it." printed at `six:walk_kowalczyk` (taken) and again at the `six:kow_question` gather, so a taken run may hear it twice †. Check by walking the knot.
10. Arakawa header says accusation opens after clue 1; `arak_can_accuse()` needs clue_door_log and clue_bench_log (`arak` lines about 11 and 23, per digest E) †. Comment only; fix the comment.
11. Wrong accusation consequences differ: Arakawa and Quintero are sent back; Vector, Phantom, Malhotra stay in their menus (digest E) †. Probably by design (comment at `mal` says cost is the relay); confirm.
12. Victoria recruited route gives the lock offer twice (`vic:recruited` lines about 35 and 52, per digest E) †: check gates; if both can print, cut one.
13. Camera: "on the walkway" (`volt`, `elena`) vs "on the gallery" (`vance`) †. Minor; pick one.
14. Gary: "the fifth person" (HaX) and "Seven warnings" (Gary) in `gary:tech_1` †; Imran "sacked the whole team" vs Gary "sacked IT" †. Check against m02 STORY_FACTS.
15. Vos: "You put Sterling in hospital" for m03_victoria_fate "ko" (`vos:gallery`) †. Check m03 exports a "ko" value and that m03 shows a hospital.
16. Ghost `hook_lands` sets ghost_sale "stopped" but says "My share stays where it is." (`ghost`) †. Reads as "I won't sell it"; check share_resale is stopped on this path.
17. Quintero's secret (refused second team; Fraser and Ferreira) has no other source in m10 †; check m08/m09 for Portland facts.
18. `sc` power-room comment says the phone voice can be "Vance, else Elena, else HaX"; no HaX cut_call branch was found by digest B †. Check `hax` for a cut_call knot.
19. Carryover comments miscount (`cv` "four functions" with five defined; "0 to 8" for nine blocks; "four exports" listing five) †. Comments only.
20. Globals set in other missions (share_zero_day, head_start_killed are m10's own; m03_victoria_fate values, m09_recruiter_secret values, Tesseract's carry-over) not checked against their setters †.

## Handover

Writer stopped at about 150k tokens (14 Dec). Done: sections 1 to 9, first pass; section-9 items 1 to 8 checked at source. Open: items 9 to 20 carry daggers and need a grep or ink walk; section 3 pronouns for Static, Ghost, Asante and the support staff; section 4 per-line gate tables (only summaries here); the 02:45 to 03:30 room anchors (ERB-built setters); confirm the static-file serving rule for m10. Writer notes go in tmp/handover/m10_dialogue/story_facts/WRITER_NOTES.md (not written this pass).
