# m10 Full Disclosure: story facts

Status (14 Dec, first pass, Phase 0): written from EXISTING_INVENTORY.md and digests B to F5 (tmp/handover/m10_dialogue/); section 4 folded from the gate digests F1 to F5 and spot-checked at source. There is no transcript and no digest A. Facts marked † come from a digest and were not grepped at source. Everything in section 9 was checked at source unless it carries a †.

## 1. How to use and maintain this file

- Before changing or adding a line, look up the character in section 4 and any number in section 5. A line must not have a character know something before its gate.
- Change a fact in the game, change it here in the same commit.
- Pointers are `file:knot` plus a quoted phrase to grep. Line numbers are hints only.
- Files: `sc` = scenario.json.erb. Ink (`ink/m10_*.ink`): `neth` director_netherton, `hax` phone_agent0x99 (HaX on the phone), `haxp` hax_post (HaX in person before the breach), `six` six_oclock, `hear` hearing, `cit` citadel, `tess` tesseract, `ns` nightshade, `kow` kowalczyk, `kowc` kowalczyk_core, `quin` quintero, `arak` arakawa, `mal` malhotra, `vec` vector, `pha` phantom, `min` minders, `volt` voltage, `stat` static, `gary`, `imran`, `wen` wendell, `asa` asante, `mer` mercer, `vic` victoria, `vicl` victoria_line, `vos`, `fon` fonoti, `ghost` ghost_phone, `vance` vance_phone, `elena` elena_phone, `grd` guards, `fps` fp_support, `cv` carryover_vars.
- No passwords, PINs, codes, flag values or door codes belong here. Write "(code: see scenario)". Story clock times (the HUD clock and spoken times) are not secrets and are recorded.
- Served-files rule (checked 14 Dec). This file can never be served: `static_files_controller.rb` serves only under `public/break_escape/{css,js,assets,...}` with a traversal check (`public/break_escape/scenarios` holds only `test_objectives.json`); `games_controller#ink` serves compiled ink only for an NPC in the game's own scenario via its `storyPath`, which `InkStoryFile` requires to end in `.json` and resolve inside `scenarios/`. `games_controller#scenario` serves a filtered bootstrap (`requires` and `_`-prefixed author notes stripped). Player-readable: bootstrap scenario JSON, room JSON, compiled ink for scenario NPCs (every branch, in devtools), in-game notes, terminals, documents, observations, TTS audio. Source-only: this file, READMEs and design docs, ERB and ink comments, `_` notes, `tmp/handover`, the SecGen config, lab sheets (held in Hacktivity). Not checked: whether ink is room-gated.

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
| Tuesday | A crate signed for at the service door with one of our raid badges | `imran:imran_taken` "A crate came in at the service door on Tuesday, signed for with one of our raid badges." |
| last night | The Helena archive (m09) gave a name, an hour and WREN; Tesseract rang HaX | `neth:briefing_name` "An archive in Helena, last night, gave us three things"; `neth:briefing_invite` "He rang me last night" |
| Day 13 | The release night ("RELEASE ... UTC, DAY 13") | `sc` sealed_hatch observationVariants; `neth:briefing_team` "Eleven counties are still dropping emergency calls" (with "have been ... since Austin" when m07 assigned a non-Trojan team; no day count, S2 A07) |

### Clock (one clock, UTC)

The HUD clock starts at 01:45 and moves on anchors set by `raid_clock` (`sc` gameClock, about line 1324). Arakawa says the raid clock is UTC (`arak:gate` "Our clock runs on UTC. Out here it's gone seven": local evening at 02:10 UTC, UTC minus seven). Montana is the place, not the zone; no local time is used.

| Time | Beat | Anchor setter / pointer |
|---|---|---|
| 01:45 | Briefing at the forward post | gameClock start; `neth:briefing` "at a quarter to two" |
| 01:52 | Breaching case signed out (Kowalczyk and Arakawa) | `hax:signout` "Opened one fifty-two." † |
| 01:58 | Cloner in the breaching case reads Malhotra's badge | `pha:the_list` "at one fifty-eight"; `kow:card_3` (player option) |
| 02:00 | Table settled and gate console used, or split started | raid_clock t0200 |
| 02:10 | Core service door opens on Malhotra's badge; Arakawa on the phone to his daughter, Malhotra on the line to HaX | raid_clock t0210 (Netherton closed, split); `arak:gate`; `mal:post` "I was talking to HaX at ten past" |
| 02:20 | Quintero back from the drain; pair back | raid_clock t0220; `quin:post` |
| 02:30 | Blast door open; tunnel post changes shift, empty a quarter of an hour | raid_clock t0230 on breach_open; `ns:shown_doors` "half two" |
| 02:45 | First entry to `security_office` sets raid_clock t0245 | `sc` HaX `room_entered:security_office` mapping (ERB-built; seen by rendering the scenario); HUD only |
| 03:00 | First entry to `workshop_floor` sets t0300 | same, `room_entered:workshop_floor` |
| 03:15 | First entry to `power_room` sets t0315 | same, `room_entered:power_room` |
| 03:30 | First entry to `server_hall` sets t0330 | same, `room_entered:server_hall`; forward-only, so entering the hall first jumps to 03:30 and later rooms cannot pull it back. `gameClock` anchors mirror it (`sc` about lines 1332-1335) |
| 03:45 | Gallery door open; HaX: "Fifteen minutes to four. Sooner, if that lock opens first." | raid_clock t0345 on gallery_open; `hax:gallery_open_call` |
| 04:00 | Head start goes (or not) when the outer lock opens | raid_clock t0400 on head_start_out; `vos:vos_rest` "My delivery came at four." |
| 05:00 to 05:30 | Operations pay out or go dark; couriers go at half five (surrender) | `six:secured_cell`, `six:dark_ops`, `six:van` |
| 05:55 | Ending chosen at the core | anchor `ending !== ''` |
| 06:00 | Release time; closing scene | raid_clock t0600 on six_done; `six:the_rest` "the screen turns over to six. Nothing happens." |

### Order of play and triggers

1. Briefing (timedConversation, Netherton, `start`), the table business (Nightshade by `door_branch()`, Netherton's aside on WREN), HaX in person.
2. Gate console VM, flag 1 at the gate terminal; Arakawa's 02:10 call; pair back.
3. Breach call rings when flag 1, the table and the pair are in; Netherton's "Breach. Go." unlocks the blast door. Tunnel post (talk past, ladder, or Nightshade's route).
4. Security office: duty handset rings → Ghost's call (by m02 imports); records cupboard, fitter's locker, door log (whodunit clue 1).
5. Workshop floor: Imran and Gary; casualty sheet, margin strip, bench terminal; bench log (clue 2) and cracker rack.
6. Power room: the shutter cut by Voltage (captured), Voltage escaped (print, talk, fight), Wendell, or by hand with Vance / Elena / HaX on the phone.
7. Server hall: flags 2 and 3 (VM); release console: kill one share or trace one; Victoria's call on the arrested branch.
8. Gallery (HaX jammed): Victoria or Vos, Fonoti and the outer lock (keypad print) → outer lock opens, head start resolved at 04:00. (Face-plate dusting: solved with debug data in the recorder run, not blind-verified; see section 9 item 24.)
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
| Halina Kowalczyk 'Lantern', WREN | Breach specialist; the sleeper | she/her | forward post, core | in person | kowalczyk |
| Marisol Quintero 'Anchor' | Lead on the ground | she/her (`quin:accuse_check` "clear her") | forward post to core | in person | quintero. Credits: MARISOL QUINTERO, 'ANCHOR' |
| Officer Kenji Arakawa ("Kenji" to Kowalczyk) | Breach and liaison, packed the case with Kowalczyk | he/him | gate, then with the player | in person | arakawa |
| Officer Dev Malhotra | Comms at the van end | he/him | second van | in person | malhotra |
| Agent 0x23 'Vector' | Paper and locks (m08) | he/him | forward post, security office | in person | vector |
| Agent 0x88 'Phantom' | Lists and sign-outs (m08) | he/him | forward post | in person | phantom |
| Agent 0x47 'Nightshade' | Ex-agent mole (m08); route by `door_branch()` | he/him | table, van, blast, gallery lock | in person | nightshade |
| Voltage (Critical Mass) | m04 villain, power room | he/him | van (captured) or power room | in person | voltage |
| ENTROPY Operative 'Static' | Beside Voltage on one m04 branch | he/him (m04 `m04_npc_voltage.ink` "Static let you walk up to my bench. He'll explain that later."; no pronoun in m10 text) | power room | in person | static |
| Wendell Briggs ("Mr Briggs"); Dale (off-screen) | Generator man | he/him | power room | in person | wendell |
| Gary Whitlock | m02 IT lead; consultant or bench tech | he/him | workshop | in person | gary |
| Imran Siddiqui | Bench tech, Gary's trainee | he/him | workshop | in person | imran |
| Dr Abena Asante | Corrected the casualty model | she/her (`tess:exch_1_menu` "under her initials"; credits `sc` "the console she wrote") | server hall (unless m07 Mercer outcome) | in person | asante |
| Dr. James Mercer ("Blackout") | m07 | he/him | server hall | in person | mercer |
| Victoria Sterling | m03 broker | she/her | gallery (recruited, escaped) or phone (arrested) | in person, phone | victoria |
| Pieter Vos | Zero Day buyer | he/him | gallery (when Victoria is not) | in person | vos |
| Sione Fonoti | Lock guard, carries the gallery code card | he/him | gallery lock end | in person | fonoti |
| Farah Qureshi | Gallery guard "on till six" | she/her | gallery | in person | farah |
| Ghost | m02 ransomware | they/them (m02 STORY_FACTS; `sc` voice style "they"; no pronoun in m10 player text) | duty handset | phone | ghost |
| Robert Vance / Elena Rodriguez | Talk the cut by hand (m04 ally / m07 turned) | he / she | phone | phone | vance, elena |
| Darren Price, Sofia Marchetti | Forward-post support staff | he / she (voice style only: `sc` fp_darren "in his 40s", fp_sofia "in her 30s") | forward post | in person | fp_darren, fp_sofia |
| Guards (tunnel, duty x2, workshop, hall x2, monitor, reinforcements) | Hired, American; do not know what the bunker is for | mixed | each room | in person | guard_m, guard_f |
| The Recruiter | Bought WREN | she/her (`tess:double_cross_out` "She told me") | off-screen | texts | |

Voltage is he/him across the campaign; Relay (not in m10) and Victoria are she/her.

## 4. What each character knows, and when

Built from the line-level gate digests F1 to F5 (Haiku, quote-checked) and folded to one table per speaker: what the line gives away, the gate that opens it, and `short:knot` with a quoted phrase where the knot holds several lines. Duplicates (the same line in a speaker's own file and in a copy elsewhere) are cut. About 35 quotes were re-grepped at source on 14 Dec; one digest slip was found (item 23 in section 9). Gate names are carry-over globals (section 8); `m0N_*` are earlier missions' outcomes. "Never" lines are what the source does not show, not proof the character cannot know it.

### Tesseract (`tess`)
Starts: the release is fixed for six; the head-start result; his case. Never says he knows WREN is Kowalczyk before `wren_beat`. Does not lie in the source (his "No. I didn't send it." is true: nine years, never sent).

| Gives away | Gate | Pointer |
|---|---|---|
| Head start: "Two cells have it." / "Zero Day has it." / "Ghost's buyers have it." / "Nothing went at four." | head_start_out both / zero_day / ghost / else | `tess:arrival` |
| "You froze my bank."; "It goes at six whatever we say." | m06_assets_seized; first arrival | `tess:arrival` |
| Pitch: "At six, I publish them."; "Eleven hundred to twenty-six hundred, the first month." | case, first pass | `tess:case` |
| "You pressed it once, on your first day." | m01_player_launched_attack | `tess:case_why` |
| Albion: "You told them the truth" / "half" / "You buried it." | m04_completed and m04_disclosure_choice full / partial / quiet | `tess:rec_albion` |
| Memo: "You told Magnus I was right about Albion." / "wrong about all of it" | m09_memo_stance yes_albion / other | `tess:rec_albion` |
| Derek: "You beat a marketing manager and called it a war." (one line per m01 ending) | m01_final_choice fight (also recruit, expose, surrender, arrest) | `tess:rec_derek` |
| Ghost's lesson, St. Catherine's (the m02 call) | m02_completed and not tess_lesson_said | `tess:case_lesson` |
| "Two of yours died at the sites nobody covered." | first cold record; option gate m07 or m09 (item 17) | `tess:rec_cold` |
| Recruiter: "You heard the receipt in Helena" (kept) / "The Recruiter's list, Ninety-nine." (told, confessed) / "The Recruiter's list, and your agent kept every name on it from you" (denied) | m09_recruiter_secret | `tess:case_recruiter` |
| "You bought WREN from my Recruiter."; "offered you a name. You wouldn't buy it." | m09_recruiter_offer double_crossed or taken; named or refused with m09_albion_notified | `tess:case_recruiter` |
| Ex1 (price). Replies by gate: "I knew." (margin or Asante read); "I signed it." (sheet read only); "I can. I did the sums." (neither); "No. It wouldn't." (m07 hardened); "One agent is an anecdote." (clean first day); "I had him as rounding." (m02_bed4_manually_stabilised); "Derek paid it." (m09_cage_bin derek_file); "True, and beside the point." (m04 full) | as listed, else `exch_1_plain` | `tess:exch_1_menu` |
| Ex2 (reason). "No. I didn't send it." answers the player's accusation that he wrote the notice and kept it. Others: "Done properly. Yes." (m02_exposed_hospital); "Sooner than I managed." (m09_albion_notified); "No. You'd rather the slow way." (m09 named) | player pick, gated as listed | `tess:exch_2_menu` |
| Ex3 (who does the hurting). "Yes. By example." (m09_hax_confession_answer should_have_told); "I was younger. I meant it then." (m09_deck_pulled alpha_tapes and m09_alpha_annotations_read); "I never said it. She worked it out." (m09_completed) | as listed | `tess:exch_3_menu` |
| KO sting: "Once. I noticed." / "More than once" / "Most of the operations"; Citadel: "your own handler" | ko_pattern() 1 / 2-3 / 4+; m08_hax_ko | `tess:ko_sting` |
| Stop-it reaction: "Then I was wrong about you." / "the slow way. In court." (S1I: the two-things and one-thing variants are gone) | m09_reading_finished / else | `tess:console_stop` |
| "Seattle went anyway. You were slow."; "You found her." | partial_release not none and m07_countdown_expired; wren_held or recruiter taken | `tess:console_stop` |
| Join pitch echoes: Satoshi, "Then you already know why this has to go out." | m06_satoshi_stance wondered; m09_completed and yes_albion | `tess:join_1` |
| WREN: "Not you, Halina."; or "You named her. Too late to keep her out." | wren_beat; sleeper_caught and not wren_held | `tess:wren_beat` |
| Ending lines (arrest, surrender, joined; none for lethal, executed, scorched) and re-talk | ending value | `tess:ending_*`, `tess:after_end` (scorched prints nothing) |

### HaX (`hax` phone, `haxp` in person before the breach, plus her lines inside `tess` and `neth`)
Starts: trained Tesseract's student; "the rest" is held for six (haxp sets hax_rest_promised); never lies in the source. Jammed in the gallery. The return is Tesseract's arrival scene (`tess:arrival`); the old "Lost you up there. I'm back." text is retired.

| Gives away | Gate | Pointer |
|---|---|---|
| Phone hub: at most five choices. "Where are we?" and "That's all." stay. Briefing questions retire at flag 1. Sleeper asks come one at a time (door log, then sign-out, then ten past). Share topics wait while the sleeper chain is unfinished and no officer is out; after a wrong name they free only once the alibi and sign-out asks are done. Share topics and recalls wait while the by-hand shutter cut is still open. | `hax:support_hub` | `hax:support_hub` |
| Door log: 02:10, "Malhotra's badge. Malhotra was on with me at ten past."; "A door log proves a card was there." | clue_door_log and whodunit_live | `hax:door_log` |
| Sign-out: "Opened one fifty-two. Kowalczyk and Arakawa." | clue_bench_log and whodunit_live | `hax:signout` |
| Alibis: Arakawa "at the gate with you"; Malhotra with her; Vector and Phantom at the table | whodunit_live; per officer present or KO | `hax:alibi` |
| Accusation: "Go on. Who?" then the cost per name; "I'll put it to Netherton." While an officer is out, every name still goes through. On a second name, the same cost for every name: "One more name. If you're wrong, I stop working WREN tonight." The face-to-face accusation of Kowalczyk (`kow_can_accuse`) also needs not sleeper_closed: after "WREN stays unnamed" she cannot be accused to her face | both clues, whodunit_live, accused empty, not wren_at_core, not sleeper_closed | `hax:accuse`, `hax:accuse_confirm`, `kow:kow_can_accuse` |
| Two wrong names: "That's two. I'm not pulling anyone else off the line tonight. WREN stays unnamed." Sets sleeper_closed; name_the_sleeper and check_the_alibis skip, they do not complete | officer_out set, second wrong name confirmed | `hax:accuse_two`; `sc` sleeper_closed skipTask |
| Shares: Zero Day's traced, stopped or live; "Sterling goes with whoever's winning." | share_zero_day, share_resale, head_start_killed; m03_victoria_fate recruited | `hax:whats_live` |
| Return lines: "Confirmed. Both shares went at four." (also zero_day, ghost, nothing) | head_start_out | `hax:what_went_out` |
| Arrival (S4 review): Tesseract says what went ("Nothing went out at four." on none); HaX does not repeat it. On a trace her one line adds "I'm on Zero Day's share."; the same line carries "...back" and "Get on his box. His clock starts when you do". `hax:what_went_out` ("Both shares went at four.") stays for the optional ask | head_start_out; share_zero_day | `tess:arrival` |
| Backdoor: fourteen or forty-seven million | m07_team_redirected | `hax:backdoor_topic` |
| Hatch, monitoring, box: where the kill config and the access code sit (no values) | flag states, outer_lock_open | `hax:hatch_topic`, `hax:monitor_topic`, `hax:box_topic` |
| "Fifteen minutes to four. Sooner, if that lock opens first." (03:45). "That console's the sure way to stop it." only if a share is live or traced. While the console is pending: "Console first. Then the stair." The stair toast waits until the console is no longer pending. Sweep: "At six, Netherton's sweep picks up anyone in the gallery you haven't dealt with." | gallery_open, no head_start_out; sure-way line also needs share_zero_day live or traced, or share_resale live | `hax:gallery_open_call`; `sc` gallery_open toast |
| Ghost-out text: "Ghost's stopped selling. The console's free for Zero Day's share. Their head start goes at four, or the moment you open the outer lock. Workshop stair next." Sets hax_lock_rule_told. The "one last sale" texts skip when ghost_sale is stopped | ghost_sale stopped, head_start_out empty, share_zero_day live | `sc` conversation_closed:ghost_phone |
| Hall-entry text: "Their head start is set for four. It actually goes the moment you open the outer lock." Skipped once hax_lock_rule_told | flag2_submitted; hall entry, or flag 2 while already in the hall; not hax_lock_rule_told | `sc` room_entered:server_hall; flag2_submitted twin |
| Lock warning, said once (lock_warning_said): Vos on Deal "Open that and my delivery comes now instead of at four."; Fonoti on a card handover or his challenge ("They told me that when this lock opens, something gets sent out."; the challenge has similar wording), or a Fonoti bark at the keypad. Victoria's trusted_sells "Their share went out when that opened." is after the fact. Vos's secret path no longer mentions the share | a live or traced share (Vos: share_zero_day live or traced) | `vos:vos_menu` Deal; `fon:talk`, `fon:challenge`; `sc` lock_guard barks; `vic:trusted_sells` |
| Tesseract credits only the console: "Nothing went out at four. You were thorough." only when head_start_killed is zero_day; otherwise "Nothing went out at four." | head_start_out none | `tess:arrival` |
| Shutter cut: key switch, third breaker from the left, camera toggle | cut_step 0 to 2; not gallery_camera_blinded | `hax:cut_step_0`, `hax:cut_call` |
| Nightshade at the table or in the van | door_branch() shown / unshown / arrested / silent | `neth:aside_end`, `hax:aside_end` |
| In person: "Ask me at six."; "If we're both still standing, you'll get the rest."; exit "Off you go." No "I've got questions" redirect | not breach_open; m09_completed | `haxp:hub` |
| Core: notice on his box ("Nine years he sat on it. You sent it.") | m09_completed and m09_albion_notified; else "He never sent it" | `tess:flag4_lines` |
| Loose ends: WREN unnamed, bench log, door log, "You never read his sheet." | clue flags; not casualty_sheet_read | `tess:case` |
| Recruiter: "I'll deal with that when this is done." / "They told me. Next." / "You told me she was fishing." | m09_recruiter_secret kept / told, confessed / denied | `tess:case_recruiter` |
| Database: "No. This one's yours." | not hax_asked_database | `tess:database_menu` |
| Endings: "Hold. He's done." (fire held); "I'll sign under you." (lethal); "Follow their torches." (scorched) | ending | `tess:ending_*` |

### Netherton (`neth`; on the line in `tess:database`)
Starts: the Helena three things (name, hour, WREN); his own copy of the database is in the vault. Never tells the team who WREN is (`neth:aside` "I will say nothing to them").

| Gives away | Gate | Pointer |
|---|---|---|
| Kowalczyk gone, cuffed or in the van | m09_recruiter_offer double_crossed / taken, else she breaches | `neth:briefing` |
| The Architect is Tesseract; "The hour."; at six he publishes, the cells get it at four | not m09_completed for the name | `neth:briefing_name`, `neth:briefing_stakes` |
| "Has he costed it?" Eleven hundred to twenty-six hundred; "The Council said yes." | m07_debrief_stance hardened | `neth:briefing_stakes` |
| "Noted, Agent Quintero. Twice now." | m09_completed | `neth:briefing_objection` |
| Team: "Quintero leads on the ground. Arakawa breaches tonight."; road closed "for Arakawa" | neth_kow_gone() | `neth:briefing_team` |
| Third thing: WREN, placed eleven years ago | not m09_completed | `neth:aside` |
| Nightshade: tether question; Netherton reports he has said almost nothing, only "Door."; in the van he says "At the door. Not here." (about the door, so Netherton's "Still just the door." holds); split call by who goes: "Quintero, Kowalczyk." / "Quintero, take Arakawa." (Kowalczyk gone) / "Quintero, take a minder." (Kowalczyk gone and Nightshade tethered: Arakawa stays with him); the wait line names the pair once, in person (hub, `neth_tunnel_said`), and "Questions, Agent?" once (`neth_questions_said`) | not neth_tether_seen; split_started | `neth:tether`, `neth:split_line`, `neth:hub` |
| Wrong accusation: each officer sent back (Arakawa and Quintero to the post, Malhotra to the van, Vector and Phantom "a pair of hands short"). A wrong name keeps Malhotra's relay down; the sleeper task stays open. Malhotra comes back only on the right name. HaX: "If you're wrong, I lose it till you name the right one." | accuse_check "I'm sure" | `quin:accuse_check` and the other officer files; `hax:accuse_wrong` "He's back when you've named the right one."; `hax:accuse_confirm` |
| Right accusation: Kowalczyk "stays cuffed"; Quintero detains her | kowalczyk_ko; hax_quintero_free() | `hax:accuse_right` |
| Database: costs of patching; "Send ours to the vendors, and two operations go dark." (op names by m03, m05, m06, m08, m04 state) | database_costs, database_ops | `tess:database_costs`, `tess:database_ops` |
| After: "Not now, Agent." / "We both answer for it." | executed / scorched | `neth:neth_after` |

### Kowalczyk, WREN (`kow`, `kowc`)
Starts: she is WREN; every line before the accusation is true; no WREN pronoun before it (`kow` header). Lies twice: card_1 "Malhotra's badge, Malhotra's door. Ask him." and card_4 "I packed that case with Arakawa." Never names herself.

| Gives away | Gate | Pointer |
|---|---|---|
| "Arakawa packed half of it"; service door "real"; the cracker "Same one as Helena." | pair_back; m09_completed | `kow:post` |
| "When did you know?" and the three answers (bench, briefing, worked_out) | kowalczyk_answer empty | `kow:van`, `kow:crack` |
| "They knew we were coming. Saves us knocking." | wren_warned | `kow:ws` |
| Peel-off: "I'll take the service side and meet you at the lock." | nightshade_tethered, wren_warned or default | `kow:peel` |
| Cards: "Ask him where he was at ten past."; player breaks it with the cloner (clue_bench_log) or the cracker (cracker_rack_seen) | card_1 to card_5 | `kow:card_2`, `kow:card_5` |
| Crack: "Well. It was a good cracker."; "You thanked me for it in Helena." / "You never did trust it." | m09_kowalczyk_reply warm / flat | `kow:crack` |
| "I liked you. I'd still have pressed it." (prints once per run, item 9) | no answer given yet | `kow:crack`, `six:kow_question` |
| Core: "He's the one you came down for." / "Not here. Not in front of him." | recruiter double_crossed and not wren_at_core / else | `kowc:waiting`, `kowc:through` |
| Double cross: "She told me you'd break it. The Recruiter."; "You thanked me for the cracker. I nearly stayed for that." | double_cross_out; m09_kowalczyk_reply warm | `tess:double_cross_out` |
| End: "doesn't look at you" / "looks at the floor" / "says nothing" | joined / caught / executed | `kow:end_rest` |

### Quintero (`quin`), Arakawa (`arak`), Malhotra (`mal`)
Quintero is 'Anchor'. Her secret (refused second team, Fraser, Ferreira) comes out only on a say-nothing save and only if asked. Arakawa is the alibi the player sees. Malhotra is the badge on the log.

| Who | Gives away | Gate | Pointer |
|---|---|---|---|
| Quintero | Objection: "noon tomorrow with twice the people"; the player's pick sets quintero_stance | briefing_objection pick | `neth:briefing_objection` |
| Quintero | "We split at the fork. I took the drain."; "Back. The drain's as bad as it sounds." | pair_back | `quin:post` |
| Quintero | "I don't like doors that know your name."; "She always takes the door nobody's watching." | breach_announced; kowalczyk_gone_ahead | `quin:so` |
| Quintero | "You said I was right. Now we're both in." / "You picked the clock." / "I'd have taken the deal." | quintero_stance quintero / netherton; arrested and nightshade_deal refused | `quin:lock` |
| Quintero | Council refused a second team; two of ours died | quintero_stance empty, not quin_secret_asked | `quin:lock` |
| Quintero | "One arm's plenty for a door." | quintero_wounded | `quin:core` |
| Arakawa | 02:10 call to his daughter: "Our clock runs on UTC."; "She turns nine on Saturday." | gate while arakawa_call_done unset; not arak_daughter_asked | `arak:gate`, `arak:gate_rest` |
| Arakawa | "I've got him. He's not said a word to me all night." | nightshade_tethered and breach_open | `arak:blast` |
| Arakawa | "Deputies at both ends, a flatbed across the bottom. Nothing gets up or down that road but us." (the sheriff's not asking why is Netherton's line only, `neth:briefing_team`); "Same as we had in Helena." | arak_road; m09_completed | `arak:arak_road` |
| Arakawa | "I'll open the road at seven, our clock. Go and sit down." | end_rest default | `arak:end_rest` |
| Malhotra | "It's my badge. It isn't my hand. I was talking to HaX at ten past." | clue_door_log, not mal_log_asked | `mal:post` |
| Malhotra | re-vetted a week after the mole: "I'd like to be trusted with something." | not mal_line_asked, not officer_out malhotra | `mal:post` |
| All three | Wrong-accusation replies: "I took the drain. I didn't pack the case." / "You were standing right next to me. Think." / "Fourteen years. Check the log again." | accuse_check "I'm sure" | `quin:accuse_check`, `arak:accuse_check`, `mal:accuse_check` |

### Phantom (`pha`), Vector (`vec`)
| Who | Gives away | Gate | Pointer |
|---|---|---|---|
| Phantom | The list: a cloner the sheet does not list, "reading one of our badges at one fifty-eight"; "Kowalczyk and Arakawa." Sets clue_bench_log | whodunit_live; pha_list_heard | `pha:the_list`, `pha:post` |
| Phantom | "Tonight's count balances." | not whodunit_live | `pha:the_list` |
| Phantom | Wrong accusation: "It has two names on it. Neither is mine." (the phone copy differs, item 23) | accuse_check | `pha:accuse_check` |
| Vector | Records cupboard "Annex standard"; hands over the cupboard code as a notes item (code: see scenario) | `so` knot, until vec_code_given | `vec:so` |
| Vector | "I audited the Citadel annex's locks for a year."; "You said sorry properly." | security_office_entered; m08_accused_vector | `vec:menu` |
| Vector | Wrong accusation: "Check it properly. Then say sorry properly." | accuse_check | `vec:accuse_check` |

All five officer files use one accuse pattern. `kow_can_accuse()` lacks the `officer_out == ""` clause the other five have (item 11).

### Nightshade (`ns`)
Branch from `door_branch()`: shown, unshown, arrested, silent (silent has no scene). On the breach call he says "Manual." (`hax:breach_call`, nightshade_tethered); Netherton reports his one word, "Door." (`neth:tether`).

| Gives away | Gate | Pointer |
|---|---|---|
| "He wrote fifteen years of me in his own hand."; every door and the catalogue entry | shown | `ns:shown` |
| Blast door reads one badge, yours; tunnel post changes shift at half two, empty a quarter hour; entry three "is wrong"; "Believe the drawings." | shown_doors | `ns:shown_doors` |
| Gives `key:alarm_override`; "They always borrow a badge, and it's never the borrower's." | shown_override; hint only while whodunit_live | `ns:shown_override` |
| "I said I'd pay when you stood at the door."; defences written out (notes item) | unshown | `ns:unshown` |
| "My map has the refit. The tunnel post empties at half two." | first visit of unshown_close | `ns:unshown_close` |
| Player checks entry three against Helena's 1962 drawings: "He told me original, unchanged, and I wrote what I was told." | m09_completed and payment_read and plans_read | `ns:unshown_menu` |
| "You said no deals."; the deal taken or refused ("Twice, then.") | arrested; arrested_menu | `ns:arrested`, `ns:arrested_menu` |
| "Nobody comes up the walkway while I'm here." | taken in, at the lock | `ns:lock` |

### Voltage (`volt`), Static (`stat`), Wendell (`wen`)
| Who | Gives away | Gate | Pointer |
|---|---|---|---|
| Voltage | Cuffed in the van: "Somebody thinks I'll need my hands tonight." | m04_voltage_captured and not breach_open | `volt:van` |
| Voltage | Offers the cut: narrator "The van team has walked Voltage down in cuffs."; "Albion's agent. Your people brought me out of a cell for some wiring."; "Let me do it." | captured, first visit | `volt:captured` |
| Voltage | By hand: "GALLERY SHUTTER on the label"; key a quarter turn; third from the left; camera toggle | cut_step 0 to 2 | `volt:cut_p0`, `volt:cut_p1`, `volt:cut_p2` |
| Voltage | Escaped: "My print."; "This one's wrong by a thousand."; "I found it in March. I said nothing." | m04_voltage_print_on_bypass and voltage_print_lifted; casualty_sheet_read | `volt:escaped_menu` |
| Voltage | "Not yet." (or a miss on the sums) costs something: he rings the gallery from his board ("Gallery, power room. Albion's agent is down here. Shutter stays live. Watch the walkway."), once. Sets the synced `global_volt_rang_gallery` (global_ prefix, no `sc` entry). Fonoti is the only payback: he is on every route to the core, and his first talk after the ring opens "Evening. The power room rang about you. I'm watching that door." Vos and Victoria do not mention the call (cut so the same fact is not told twice across NPCs). | escaped, voltage_outcome not stood_down_print, talked_down or fought | `volt:ring_gallery` |
| Voltage | Fight: "Then be quick about it."; after: "You've got me. You haven't got him." | voltage_outcome fought | `volt:fight`, `volt:escaped_rest` |
| Static | "Voltage. Company."; "Not past me."; "Talk to him. From there." One line each, no globals | m04_static_left and not m04_static_left_alone | `volt:escaped`, `volt:fight`, `stat:power` |
| Wendell | Believes the servers belong to "Data company out of Denver"; learns the truth from the player, who names the gallery shutter; cuts it ("Well. It'll be the gallery shutter, then.") | not m04_voltage_escaped; not gallery_shutter_cut | `wen:wendell_menu` |
| Wendell | "Dale's on the next shift, and he's got grandkids. I'll call the hall and send the whole crew home." / "Dale's staying home." | after the cut; wendell_outcome told | `wen:wendell_dale`, `wen:wendell_rest` |
| Wendell | "Whatever he's doing over there, I don't want to know."; after a KO, "Take him wherever you're taking him." Bark: "He wired half this board. I won't miss him." | m04_voltage_escaped; voltage_outcome ko | `wen:far`; `sc` wendell_far |

### Gary (`gary`), Imran (`imran`), Farah
| Who | Gives away | Gate | Pointer |
|---|---|---|---|
| Gary | Consultant: "You saved my career. Director of Cyber Security now."; "Netherton wanted someone who knew the kit." | m02_completed and m02_gary_protected | `gary:consultant` |
| Gary | Consultant, on Imran: "I trained him." then ko / talked round / taken in replies | imran_outcome | `gary:consultant_rest`, `imran:workshop` |
| Gary | Tech: "Seven warnings, nobody listened."; "A week later a man rang with a bench and a fleece."; "Call it a work-to-rule." | gary_t_stage 1 to 3 | `gary:tech_1`, `gary:tech_2`, `gary:tech_3` |
| Gary | Walk out (talked_round), stay (card cloned), taken in | gary_t_stage 3, not dismissed | `gary:tech_menu` |
| Imran | "You weren't supposed to be here, Gary." / "I wrote to the board before the inquiry. Nobody answered. You'd have taken this job too." / "We told the board, in writing."; "Read what's pinned over my bench." Imran's own fact is his unanswered memo; the "kept the board" line is Gary's only (`gary:tech_2`) | m02 protected / m02 not protected / no m02 | `imran:workshop`, `imran:follows_gary` |
| Imran | Sheet and margin strip: "Not plain English." Sets `imran_sheet_explained`, which HaX's "Imran's sheet over the bench. Read it." nudge skips | any opener choice | `imran:imran_margin` |
| Imran | "His phone has his supplier's number on it. Let him go and it goes with him." (HaX). Go home: "Power room's open." and "I'm sending her home."; on the next reopen, "Not everything off this bench goes to their supplier. Some goes to named people, and the bench log has the names." (once, `imran_names_said`; later reopens get "I'm going. Phone and all."). Taken in: HaX "A crate came in at the service door on Tuesday, signed for with one of our raid badges." | imran_decide; talked round; taken in | `imran:imran_decide`, `imran:imran_menu`, `imran:imran_rest`, `imran:imran_taken` |
| Imran | Taken in: "Card's on my belt. Take your copy." (or he opens the door himself) | not / ghost_watch_on_route | `imran:imran_taken` |
| Imran, Gary | Follow-ups when the other is gone or staying | gary_outcome | `imran:follows_gary` |
| Farah | No lines. "She's on the gallery till six" (Imran, Gary) | imran not ko | `gary:tech_menu`, `imran:imran_menu` |

### Asante (`asa`), Mercer (`mer`), guards (`grd`), minders (`min`), forward-post staff (`fps`)
| Who | Gives away | Gate | Pointer |
|---|---|---|---|
| Asante | "I wrote it. I'd write it again."; "I corrected his sums. He thanked me." (sets asante_confirmed_sheet) | casualty_sheet_read | `asa:hall_menu` |
| Asante | "Show me the schedule.": "Seattle goes first. Hospital systems before anything else." (one concrete line, no time) | not asan_shown | `asa:hall_menu` |
| Asante | After the warning: "Wendell rang round. My shift's gone home."; "He thanked me and signed the old number anyway." | server_hall_warned; margin_note_read | `asa:warned` |
| Mercer | "I took it to the energy committees four times. Four times it was costed and declined. So somebody does this." One choice only (back off); the hostile option is dropped, striking him still turns him hostile | first visit | `mer:hall` |
| Guards | "Huh. It did say a name. Go on, then. Fast."; "I read it. It says nothing about that locker."; "Never heard of him." (a denial, not a checked lie) | player pick | `grd:tunnel`, `grd:duty`, `grd:monitor` |
| Guards | Tunnel, on the tether: the kettle guard challenges and Arakawa stands him down (`grd:kettle_stand_down`); on Nightshade's map route the post stays empty. PX-m24 tunnel line in `grd:tunnel` | tether; Arakawa present; kettle_guard_met | `grd:kettle_stand_down`, `grd:tunnel` |
| Guards | Do not know what the bunker is for; "I watch the floor. I don't read it." | all | `grd` header, `grd:hall_b` |
| Guards | Farah (gallery, "till six", hostile if fought): "Who are you? This walkway's closed till six." | farah_guard first visit | `grd:farah` |
| Minders | Van "warm"; "Quintero's not coming up. I've got the lock."; "Out. Follow the torches." | by room state; outer_lock_open; scorched | `min:start`, `min:end_rest` |
| Darren, Sofia | Ambient only: kettle, radios, door open; never name the team, kit or sign-out | engine exchanges by clock | `fps:ex_fp_kettle_on`, `fps:ex_fp_radios`, `fps:ex_fp_door_open` |
| Darren, Sofia (after trouble) | When `fp_staff_upset` (a hit on either, or a team member knocked out): Darren "Not now. I'm keeping my head down till this is over."; Sofia "The kettle's away. Best leave us to it." One line per talk, then the talk ends. A hit NPC turns hostile and is past talking, so after a hit on Darren only Sofia speaks, after a team KO both do. Kettle pool and exchanges stop on `fp_staff_upset`; pool and the door-open exchange also stop once `release_fired` | `fps:darren_upset`, `fps:sofia_upset` |
| HaX (a hit on the yard staff) | "Darren and Sofia are on our side. Leave them be." Text, once per mission, 2.5 s after the first hit on either, not while jammed | `fp_darren_struck` or `fp_sofia_struck` goes true | `sc` HaX mapping |

### Victoria (`vic`, `vicl`), Vos (`vos`), Fonoti (`fon`)
| Who | Gives away | Gate | Pointer |
|---|---|---|---|
| Victoria | Recruited: Zero Day sent her to collect at four; she can open the lock for you or for them; hedges when confronted; sells the raid if trusted while the share is live. A sale of a traced share burns the trace (`trace_burnt`); HaX texts that Zero Day dropped the route | m03_victoria_fate recruited; share_zero_day | `vic:recruited`, `vic:recruited_menu`, `vic:trusted_sells`; `sc` HaX mappings |
| Victoria | Escaped: "St. Catherine's was a proof of concept."; names Fonoti, "He carries the code card." on "Go." | start else; not outer_lock_open | `vic:escaped`, `vic:escaped_menu` |
| Victoria | Escaped and seen on the call: pistol on the walkway, talk down or fight | m03_victoria_fate escaped and m03_sterling_on_call_seen | `vic:threat` |
| Victoria (phone) | Arrested: one call; Vos resells Zero Day's early access and skims; "A reduced charge, and you get the rest of my book." | m03_victoria_fate arrested; victoria_line_done | `vicl:victoria_call`, `vicl:secret` |
| Vos | "You put Sterling in hospital. I sent flowers."; "I don't do philosophy. I do delivery dates." | m03_victoria_fate ko / other | `vos:gallery` |
| Vos | Stand aside on the secret ("The order goes with me"); "Deal." names Fonoti and gives the card; "No." | vos_secret_known; not | `vos:vos_menu` |
| Vos | After: "My delivery came at four." / "was cancelled" | outer_lock_open; head_start_killed zero_day or share stopped | `vos:vos_rest` |
| Fonoti | "They told me somebody would tonight. Not why."; four ways to the card (rota, Ghost, Sterling, Vos), each gives it or stands him down | gallery_rota_read; ghost_gift card; victoria_gallery walked; vos_outcome bought | `fon:talk` |
| Fonoti | Opened without his card: "My card's still on my belt, and that door's open." Suspicion opener on first talk (PX-m22); on a card handover or challenge he gives the lock warning (see the lock-warning row) | outer lock open without the card | `fon:talk`, `fon:challenge` |
| Fonoti | Challenge at the core door: "Shift change. Orders from upstairs." works once | player_spotted; not fon_shift_used | `fon:challenge` |

### Ghost (`ghost`), Vance (`vance`), Elena (`elena`)
| Who | Gives away | Gate | Pointer |
|---|---|---|---|
| Ghost | Kept: "Nothing of mine is for sale tonight."; question "Did the board ever thank you?"; the west-wall cupboard code (code: see scenario) | m02_ghost_deal_accepted and m02_exposed_hospital | `ghost:kept`, `ghost:kept_code` |
| Ghost | Refused: "I hoped it would be you leading the raid."; gives the outer lock code or names Fonoti by the answer | m02_ghost_deal_refused | `ghost:refused` |
| Ghost | First call, refused branch: asks why the player turned them down. Second call: "Last time you said no, so this isn't a deal."; on the code gift, offers the stair only (no guard name); on the card gift, stair and "You already have Fonoti's name."; otherwise stair and the guard's name. Says they are logged in to the duty desk from outside; never claims to control the lock | ghost_gift code / card / empty | `ghost:refused`, `ghost:ghost_hold` |
| Ghost | Selling: "Five buyers want it, and one will use it on hospitals."; "my leaving fee"; HaX: "the release console can kill that share" | else | `ghost:selling` |
| Ghost | Hook lands: "I've done a hospital once. I didn't like who I was after." then (ghost_sale stopped, item 16: "I'm not selling. A clean exit, for once.") / bait ("It goes at four.") | player pick | `ghost:hook_lands`, `ghost:selling_menu` |
| Vance | Cut by hand: "Old kit, so we do it by the book."; third from the left; camera "on the gallery" | cut_step 0 to 2 | `vance:cut_0`, `vance:cut_2` |
| Elena | Same steps; her deal, plainly: "Your director's deal is simple. I help you tonight, and that goes in my file." (m07 turned: she gave a statement); camera "on the walkway" (item 13) | cut_step; not elena_decided_said | `elena:cut_0`, `elena:cut_2_menu` |

### Narrator facts the player is told
| Fact | Gate | Pointer |
|---|---|---|
| Forward post at a quarter to two; one place empty / Kowalczyk cuffed | m09_recruiter_offer double_crossed / taken | `neth:briefing` |
| Kowalczyk hands over a cracker, "No stores label" | not m09_completed, not neth_kow_gone() | `neth:briefing_team` |
| Quintero takes Kowalczyk by the arm; wounded in the shoulder | wren_at_core; wren_beat | `tess:double_cross_open`, `tess:wren_beat` |
| "All three of your answers landed." (or two, one, none) and recap by exchange | landed_count() | `tess:exch_3_done` |
| Executed: Quintero takes the weapon, or two of the van team come in | quintero_wounded or ko or officer_out | `tess:ending_executed` |
| Scorched: "The wipe goes through." | ending scorched | `tess:ending_scorched` |


## 5. World facts

Places: forward post (two vans, folding table, gate hut), blast tunnel, security office, workshop floor, power room, server hall, gallery, core. Helena (m09 archive). Billings (Arakawa's road home). Seattle first on the plotting board.

After the gallery shutter is cut, the power room panels stutter (`sc` power_room lighting variant on `gallery_shutter_cut`; `LIGHTING_PLAN.md`).

A red warning lamp sits over the core's service door. It lights as WREN comes through (`wren_entering`), stays lit while she is in the room, and goes dark once an ending is chosen. It never lights if she was caught, held or taken before getting that far. Nobody speaks about it. `wren_stopped` is retired: nothing sets it.

Organisations: SAFETYNET, the Council, ENTROPY, Zero Day, Critical Mass, Social Fabric, HashChain, the Recruiter.

### Numbers (single source)

| Figure | Value | Pointer |
|---|---|---|
| Publication deaths, first month | eleven hundred to twenty-six hundred (low end, "I don't round down") | `tess:case`, `tess:join_1`, `neth:briefing_stakes` |
| Head start | two hours, at 04:00 | `neth:briefing_stakes`, `ghost:selling` |
| Resale buyers (Ghost) | five | `ghost:selling`, `hax:console_menu`, `six:numbers_core` |
| Zero Day buyers (traced) | four | `six:numbers_core` |
| Backdoor queue | forty-seven million systems (fourteen million if m07_team_redirected) | `hax:backdoor_topic`, `tess:console_stop` |
| Recruiter's list | forty-seven names; Tesseract, and HaX at six and the hearing, say "the Recruiter's list" | `tess:case_recruiter` "The Recruiter's list, Ninety-nine." |
| Infusion pumps | a hundred and forty hospitals | `tess:exch_2`, `tess:database_costs` |
| Hospitals fixed after St. Catherine's | forty | `tess:exch_2`, `six:season` |
| Vendors / patch window | forty / ninety days | `six:database_beat` |
| Water utilities on manual | three | `six:database_beat` |
| Money kept as evidence | twelve point eight million | `six:numbers_more` |
| Dead agents | two (Callum Fraser, Ana Lúcia Ferreira) | `tess:rec_cold`, `quin:lock` |
| Albion night crew | nine | `tess:albion_sting` |
| Counties | eleven ("since Austin") | `neth:briefing_team`, `six:season` |
| Wrong-suspect years | Malhotra fourteen years' service (S3 B11; WREN's placement stays eleven years) | `mal:accuse_check` |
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
| arrest | `tess:end_menu_standing` or "Hold fire" in `tess:reach` once HaX has the purge off (about 5 s after the reach starts, `purge_disarmed`); earlier it is `tess:reach_early`, the too-late arrest | Tesseract in the police van; HaX testifies | `six:van` "A trial. He will make speeches. Let him."; HaX "It's afterwards."; on arrest with `tess_reaching` and not `fire_held` (too-late or early stand-down) `six:numbers` also "He turned the key. I will put that first." |
| surrender | `tess:end_menu_standing` "Then cooperate." | No trial; couriers went at half five | `six:van`; `tess:ending_surrender` "by Thursday" |
| lethal | "Fire." in `tess:reach` | He reached; a martyr | `six:numbers_core` "He reached. I will put that first." |
| executed | "Do it." after `tess:cold_warning` | Player shot an unarmed man; held | `six:executed` screen text; "Take 0x00 to the second van." |
| scorched | "Wipe both." (database both_wiped) | Player suspended; hearing | `six:scorched_close`; `hear` |
| joined | `tess:join_3` "Yes. Publish it." | Released everywhere; MISSION FAILED card; Citadel scene | `tess:join_end`; `cit` |

### Database (`database_outcome`): secured (vault, one cell rolled up, `six:secured_cell`), disclosed (vendors, ops go dark, `six:dark_ops`), both_wiped (scorched).

### Head start (`head_start_out`, set when the outer lock opens, `sc` about line 1974): both, zero_day, ghost, none. Driven by share_zero_day (live, traced, stopped) and share_resale (live, stopped). `six:numbers_core` and `tess:arrival` read it.

### Whodunit: right (Kowalczyk; sleeper_caught, wren_held) or wrong (officer_out = suspect, wrong_accusation). A wrong name keeps Malhotra's relay down and leaves name_the_sleeper open. While an officer is out, every name goes through; a second wrong name sets sleeper_closed and skips the sleeper tasks without completing them. If WREN is never named she walks into the core herself (`tess:wren_beat`, wren_at_core).

## 7. Choices and consequences

| Choice | Globals | Read by |
|---|---|---|
| Nightshade at the table | nightshade_taken_in, nightshade_map_used, nightshade_deal, nightshade_tethered, payment_checked | tunnel guards, gallery lock, `six:van`, `quin:lock` |
| Ghost's call | ghost_sale, ghost_answer, ghost_gift, ghost_watch_on_route | Imran's card, Fonoti, `six:phone_beat` |
| Imran / Gary | imran_outcome, gary_outcome | power room door, Farah, `six:walk_*` |
| Shutter cut | voltage_outcome, wendell_outcome, cut_by_hand, gallery_camera_blinded | `six:walk_voltage`, `six:walk_wendell` |
| Release console | head_start_killed (zero_day, ghost, trace), share_* | head_start_out, `tess:arrival`, Vos, Victoria |
| Gallery | victoria_gallery, vos_outcome, lock_guard_known | Fonoti, reinforcements, `six:dark_ops` |
| Accusation | accused, officer_out, wren_held, *_recalled, sleeper_closed | `tess:wren_beat`, `six:the_rest` |
| Core | console_choice, database_outcome, ending, kowalczyk_answer | closing scenes, exports |

## 8. Story-state globals

Exports: ending, database_outcome, sleeper_caught, wrong_accusation, head_start_out, partial_release, media_story_ran (`sc` exportGlobals). Key imports: m02_gary_protected, m02_exposed_hospital, m02_ghost_deal_*, m03_victoria_fate, m04_voltage_captured/escaped, m04_vance_is_ally, m04_static_left, m06_assets_seized, m06_monitoring_enabled, m07_team_redirected, m07_mercer_fate, m08_nightshade_triple_agent/arrested, m09_recruiter_offer, m09_recruiter_secret, m09_nightshade_shown_file, m09_hax_confession_answer, m09_memo_stance (`cv`). Setters in other missions not checked †.

`purge_disarmed` | set by timer purge_disarm 5 s after tess_reaching | gates "Hold fire." in tess:reach; jumps an open reach chat to tess:reach_purge_off; hides the display-only purge_reach countdown

Yard-staff globals (office-life delta): `fp_staff_upset` (set by a hit on Darren or Sofia, or a KO of Arakawa, Vector, Phantom, Quintero or Kowalczyk; never cleared, not even by a Restart); `fp_darren_struck`, `fp_sofia_struck` (a hit short of a KO; set on every hit while false, cleared by a Restart, which calms the NPC); `fp_struck_said` (HaX's one text); `fp_darren_ko`, `fp_sofia_ko`. Credits clause order per extra, first match wins: KO, struck (Darren "Kept the lights on for the agent who went for him."; Sofia "Put the kettle away after the agent went for her."), upset (Sofia only, "Put the kettle away when the shouting started."), plain (Darren "Kept the generator running all night."; Sofia "Kept the kettle on all night."). The yard's clock is UTC (item 22): no dawn cues in these lines.

## 9. Open inconsistencies

1. "The forty-seven" (`six:fortyseven_*`, `hear:fortyseven`). Digest C read it as the forty-seven million backdoor systems. It is the Recruiter's forty-seven names, gated on m09_recruiter_secret ("kept"/"denied"), matching `tess:case_recruiter` "Forty-seven names". Digest wrong; no fix. But the same number names two things in one mission (47 million systems and 47 names). Suggest: keep, or change the backdoor figure so "the forty-seven" is unambiguous. Minor. Resolved R2: six/hearing now say "the Recruiter's list".
2. Casualty sheet "his" vs "your". `tess:case` "You never read his sheet" is HaX to the player about Tesseract's sheet; the object says "His casualty sheet" (`sc` casualty_sheet observations). "your sheet" is the player to Tesseract (`tess:exch_1_menu`). Looks only; no fix.
3. Kenji is Arakawa: `arak` speaker tag "Officer Kenji Arakawa"; `kow:post` and `kow:card_4` now say "Arakawa" (S4 B01, B02), so the lie points at a name the player knows.
4. Gallery call time: confirmed 03:45 (gallery_open sets raid_clock t0345; `hax:gallery_open_call` "Fifteen minutes to four"). Consistent.
5. Clock zone: one clock, UTC (`arak:gate`). Montana appears only as place. Local Montana time would be evening at 06:00 UTC, yet `six:opening` reads like dawn-ish night work ("Go and get warm", floodlights) and Arakawa "I'll open the road at seven" (`arak:end_rest`) uses an unstated clock. Minor; owner call on whether to state "UTC" once more at the close.
6. `head_start_out == "none"` (`six:scorched_close`): digest C said no setter. Setter exists (`sc` outer_lock_open mapping, both shares stopped). Digest wrong; no fix. But `six:numbers_core` has no "none" branch and falls to "The cells got nothing at four." which is right for none.
7. Nightshade "has been moved. I cannot reach him." (`six:dark_ops`, needs not m09_nightshade_shown_file) vs Nightshade at the van window (`six:van`, nightshade_taken_in, set only on the shown branch which needs the shown file, `cv:door_branch`). Exclusive. Looks only.
8. HaX's "the rest" told twice? The arc says it repeats in six_oclock and the hearing. six_oclock sends scorched to scorched_close (no rest) and the hearing tells it; arrest/surrender/lethal hear it at six. One telling per run. Looks only.
9. "I liked you. I'd still have pressed it." Checked: prints once per run. `six:walk_kowalczyk` prints it only on the taken route with an answer already given (`neth:aside_taken` and `kow:van` set the answer without the line); `six:kow_question` prints it only when no answer exists; `kow:arrest` (line accusation) prints it and then six takes the `else` branch (reply only). Digest E wrong; no fix.
10. Arakawa header says the face-to-face accusation is offered "after clue 1" (`arak` header comment); `arak_can_accuse()` needs clue_door_log and clue_bench_log. Real, comment only: fix the comment.
11. Wrong accusations: every officer's copies hide on `officer_out` (`sc` per-officer mappings, Vector's security-office copy included); only Netherton's line differs (Arakawa and Quintero "back to the post", Malhotra "sit in the van", Vector and Phantom "a pair of hands short"). Digest E partly wrong (Vector does leave). By design; no fix. While an officer is out, every name still goes through (slice 1c A). A second wrong name closes the sleeper aim.
12. Victoria's lock offer twice: not real. `vic:recruited` prints the offer on a first meeting before the lock opens and a different "could have opened that lock" line on a first meeting after it; exclusive on outer_lock_open. Digest E wrong; no fix.
13. Camera "on the walkway" (`volt:escaped_menu`, `elena`) vs "on the gallery" (`vance`): the walkway is the gallery walkway (`grd` "This walkway's closed till six"; `hax` "Up the stair, along the walkway"). Looks only. Optional: Vance "on the walkway" for one word everywhere.
14. Gary: HaX's "fifth person" matches m02 (`m02_phone_agent0x99.ink` "Don't be the fifth person tonight"); "Seven warnings" matches m02 (seven, 17 May to 8 Nov). Imran "sacked the whole team" and Gary "sacked IT" agree (Gary's team was IT). No fix.
15. Vos "You put Sterling in hospital" on m03_victoria_fate "ko": m03 sets "ko" on the KO (`m03 sc` "victoria_fate": "ko") and its closing says "She's in a guarded bed" (m03 STORY_FACTS). Consistent; no fix.
16. Ghost `hook_lands`: ghost_sale "stopped" flips share_resale live to stopped (`sc` ghost_sale mapping). FIXED 16 Dec (plain-talk pass): the line is now "I'm not selling. A clean exit, for once." Was: "My share stays where it is.", which could read as the opposite.
17. Quintero's secret: consistent with m07 debrief ("Two of ours. Names withheld"), m09 briefing ("Portland. One team, four sites ... Two of ours died at the others") and m09 debrief (Netherton names Fraser and Ferreira). The refused second team is new in m10 and fits "one team". Minor: `tess:rec_cold` option "Callum Fraser. Ana Lúcia Ferreira." is gated `m07_completed or m09_completed`, but only m09 speaks the names; an m07-only player has not heard them. Suggest gate on m09_completed or quintero's lock talk.
18. HaX cut_call exists (`hax:cut_call`; `sc` HaX mappings on phone_voice_is_hax, set on game_loaded when neither Vance nor Elena applies). Digest B wrong; no fix.
19. Carryover comment counts: header "four functions" (five: ko_pattern, door_branch, landed_count, close_compute, season_line); "the four exports m09 added" lists five; ko_pattern "0 to 8" has nine mission blocks (0 to 9). Real, comments only.
20. Cross-mission values: share_zero_day and head_start_killed are m10-only (no hits in m01-m09). m03 victoria_fate values (recruited, arrested, escaped, ko) match m10's reads. m09 recruiter_offer (taken, double_crossed, named, refused) and recruiter_secret (kept, confessed, told, denied) are all set in m09 (`m09_phone_recruiter.ink`, `m09_phone_agent0x99.ink`). Tesseract's other carry-over reads (m01, m04, m06, m07 values) not checked †.
21. Arakawa's "I'll open the road at seven" (`arak:end_rest`) vs `six:walk_officer` (Arakawa wrongly sent back), now "Sheriff opens the road at seven, our clock." (S4 review: present tense, because the scene is at about 06:00 UTC and seven is still ahead). Settled: both say seven, our clock. On the UTC raid clock seven is an hour after release, which fits. Recommended fix: "I'll open the road at seven, our clock." 
22. UTC clock against the Montana setting (owner direction: take the recommendation). Recommendation: keep one UTC clock and say so (Arakawa already does). Local Montana time is UTC minus seven, so 01:45 to 06:00 UTC is early to late evening locally; Arakawa's "At home it's her bedtime" fits that. Cut any dawn cue from `six:opening` and the close; keep night (floodlights, "Go and get warm"). No new line needed beyond item 21. Fonoti's opener says "Evening" to match local time (PX-t10's "Morning" was reverted after the dialogue review).
23. Phantom's wrong-accusation line differs between files. `pha:accuse_check` (`m10_phantom.ink:71`) says "Ask me for my list next time. It has two names on it. Neither is mine." `hax:accuse_wrong` (`m10_phone_agent0x99.ink:454`) says "It has a name on it, and it isn't mine." Fix: align the phone copy to "two names". Also "Sterling goes with whoever's winning" appears twice in the phone file (lines 540 and 759, the second in `gallery_open_call`), not once as digest F2 says. Minor.

24. Keypad face plate dusting is not blind-verified. In the recorder run (game 23197, part 8) a minigame state dump showed the hidden print pattern and centre, and the recorder used the centre, so that dusting step was solved with debug data. Do not count the face-plate puzzle as player-solvable from that run. It needs a blind check: one short Sonnet run from the step before, visible fields only (BE0, 15 Dec).
    Update 15 Dec: blind check done (probe game 23264, Sonnet, screen only). Solvable blind, first try. It yields four digits but not their order. Friction: the comparison cards "1. the gallery shift" and "2. Gallery Shift" look like a typo, and the loop-or-whorl call is made from a blurry lift.

## S2/S3 changes (m10-s2)

- Denver is not named for the Council meeting (m07 never places it there).
- Ghost's last text after a call never taken: "You never picked up. Fine. Clean exit." (`six:phone_beat`).
- Asante is absent from the van scene when Mercer stands in (m07_mercer_ko not set, not arrested).
- The ten-second retelling of the release: "at four" replaces "at the lock"; the shares report "Both shares went at four." / "Nothing went out at four." (`hax:what_went_out`, must match S4 `tess:arrival`).
- Kowalczyk: "walked into his room to press the key herself"; Zero Day's tap line at five is retired (A15a).
- Hearing and Citadel say "the database is gone" and "the Recruiter's list" (PX-M15: the 47 names never share a scene with the 47 million systems).

## S8 changes (15 Dec): countdown, reach, Vos arrest, Ghost

- Malhotra's years: "Fourteen years. Check the log again." in `mal:accuse_check` and `hax:accuse_wrong` (S3 B11). WREN's placement stays eleven years ("Eleven years she paid my mum's care home", `six:kow_reply`). Two different numbers, two different people.
- Seattle's countdown: Tesseract arms the release in `tess:arrival` (`release_armed`, readout says ARMED) and says "When you've finished on my terminal, its count begins." The count starts when flag 4 is heard (`flag4_heard`, set in `tess:flag4_lines`), shows on the HUD as SEATTLE RELEASE, waits while a chat is open, and stops on `release_stopped` (Stop it, Join, Wipe both). At zero Seattle goes (`release_fired`); `tess:first_city_gone` plays once, and HaX's one bark is "Seattle's out. The rest is still ours." (`hax_seattle_said`). The `seattle_release` timer is 8 minutes (`delayMs` 480000, `startOnGlobal: flag4_heard`). HaX says so in `tess:flag4_lines`: "Seattle's counting: eight minutes. Anything you do elsewhere comes out of that, so choose what's worth it." At six o'clock Netherton's cost answer (`numbers_core`) says so: "Seattle's list got out. The rest did not.", or "...and some of the rest went after it." when `partial_release` is not `none`.
- Count-not-started cue: a player who closes his chat before the box is done and comes back hears, when `release_armed and not flag4_heard`, "Finish on my box first. Seattle's count hasn't started. It does when you're done." (`tess:finish_box`). Otherwise the old "Finish on my box first. I'll keep." If all four flags are in on the reopen, `flag4_lines` plays and its "The count in the corner of your screen starts." is the cue.
- Reach target and the ten-second bluff (no Brace ending): with fewer than two points landed, `tess:reach` runs: his hand goes to a second key, HaX says "I'm on the purge controls.", then `tess_reaching` is set and he says "You have ten seconds." Both purge timers start on that global, so HaX's cut never comes before her line. At 5 s `purge_disarm` sets `purge_disarmed`; a mapping jumps the open chat to `tess:reach_purge_off` ("I've cut the purge. He can't hurt anyone now. Take him in.") and back to the Fire / Hold fire gather. The HUD PURGE countdown is the display-only `purge_reach` timer (ten seconds, no effect); it drops as soon as `purge_disarmed` or `ending` is set, so Tesseract's "ten seconds" is a bluff and waiting is the right play. `purge_disarm` is hidden and carries no lighting dip. There is no Brace ending and no `reach_late` path (`reach_ran_out`, `reach_too_late` removed in MS2). A reopen after the disarm says "Well, Agent?". Netherton at six (`six:numbers_core`): "He turned the key. I will put that first." (arrest, `tess_reaching`, not `fire_held`). "Fire." writes `lethal`, "Hold fire." always writes `arrest` with `fire_held`: before HaX's cut she says "I've cut the purge. He can't seal the room." and the purge stops (Netherton at six: "You held fire with his hand on a live purge key. That goes in my report, and it counts for you."). Tesseract's `six:van` line is "I wrote the Albion notice, Magnus. Nine years ago."
- `vos_outcome` has a sixth value, `arrested_here` (`vos:vos_menu`, "You're under arrest, Mr Vos."): he throws the code card (`vos_code_card`) down as he is taken (`vos:vos_taken`, at once with no fight, or on the next talk after Fonoti is down; not after the lock is open), `lock_guard_known` is set, and the `npc_ko:vos` mapping no longer overwrites it with `ko`. Vos's earlier refusal is unchanged ("Then find another way through."). Victoria also has `arrested_here` (`victoria_gallery`, `vic:` line 148).
- Vos's offer: "That guard has the code card. I have a copy, and you can have it. My name stays off whatever you write tonight, and so do my buyers." Narrator: "Fonoti is watching you from the lock." on the first meeting only.
- Ghost's second call is built (`ghost_hold` knot; `ghost_second` is `opened` or `declined`, `ghost_second_done` is set when it ends). HaX's bark "Ghost's on your phone. Answer it." cues it. Dialogue and credits may refer to it only when `ghost_second == "opened"`.
- Ghost's second call in plain words (16 Dec, owner playtest note): Ghost is not in the bunker. They are logged in to the duty desk from outside and control the Gallery Stair lock. Why they help after the m02 refusal: Zero Day sold them St. Catherine's, and Ghost will not help Zero Day sell the database's hospital holes; Vos is in the gallery to collect Zero Day's early copy at four. Cost to Ghost: the stair lock records whose login opens it, and Ghost's would be the first trace of them anyone has. "Open it. I'll take your help." opens the stair and names Fonoti (or, on the trust answer, notes the player has his name already); "No. HaX can open it without you." leaves HaX to open it, no name. Ghost never mentions a door log, so nothing ties them to whodunit clue 1.
- Ending warning placement (post-playtest F3): `#ending_check` sits on the seated "You're under arrest." pick (`end_menu_seated`), the choice that starts the reach scene. Fire and Hold fire are untagged, so the ten-second reach is not interrupted. The standing picks, Do it, Wipe both and Publish it keep their check.
- Fights now start with a beat (F1, F2): Vos arrest while Fonoti is up shows "Fonoti comes off the wall with his hand on his baton. Vos steps in behind him." and a "Square up." pick before `#hostile:lock_guard`; Kowalczyk's fight shows "She turns on you. She means it. She sets her feet and comes at you." and "Square up." before `#hostile:kowalczyk_core`. The Wren choices say the cost: "(You fight her.)" / "(She'll be hurt.)". An arrested Vos closes his offer: "He won't deal with someone who tried to arrest him. His offer is closed."
- Losing the Wren fight (F5): HaX says "You went down, 0x00." and who finished it (van team, or Quintero at the cost of her shoulder). Quintero repeats it at six (`six:walk_quintero`, `wren_fight_lost`).
## Blind fixes 18 Dec (game 25744)
- Gallery outer lock, three routes with costs. (1) Vos's deal: the easy route, labelled "Easiest way in. Vos walks, and his name stays off your report." Cost: he walks free and his buyers go unnamed; the credits say so ("Walked free with the card he sold you. His name stayed off the report."). (2) Fonoti's card by rota, Ghost's gift or Sterling, or by beating him: work or a favour owed. (3) The keypad plate dusted with the fingerprint kit gives the digits but not their order (24 orders), and Fonoti challenges on sight while the player is at the keypad. The gallery job sheet (`lock_maintenance_slip`) no longer carries the code: it says the lock was reset to the night-shift card the guard carries.
- `vos_named` (credits) is true only when the player arrested or knocked out Vos. Credits for the other routes read "Not named by you." plus where he ended up.
- New global `core_files_read` (set by reading the core file index). Tesseract's "You wrote the notice and kept it" argument needs it.
- HaX gives a last-chance line before "Stop it." (`last_chance`) naming open optional work (backdoor, WREN unnamed); both "Not yet" replies name it too (`loose_ends`). When WREN walks in unnamed, HaX says the naming task is closed (`wren_react`) and the alibi check is skipped. `close_the_night` is required by design: the credits fire on `night_closed`, and the engine runs a mapping's setGlobal before its completeTask, so it shows open for a moment at the credits.
- Closing the Kowalczyk choice with X: HaX texts that she is at the key and to talk to Tesseract again. Both fight labels say "She hits hard, and you could be knocked down."
- Debrief: unnamed WREN is "Command matched her to the cloner paperwork afterwards."; named is "You named her before she reached the key."; on the double-cross, where she is taken at the core, "She never reached the key. We had her at the core."
- Arakawa's gate call waits 20 s after flag 1 (and after the Netherton close); the blast-door arm stays at 1.5 s.
- The WREN fight (S1w, S1i): Kowalczyk at the core can be hostile (`wren_fight_live`); knocked out she sets `wren_down` and Tesseract's chat reopens on `core_router`; if the player is knocked out first, `wren_fight_lost` reopens it on the lost branch (`tess:wren_fight`, `wren_resume`).

## R4 changes (20 Dec, PX review R4, group A: Tesseract core and six o'clock)
- M1, recommended call (was owner), BE0's rule: a choice counts as what its words and HaX's request say it means. HaX says "Keep your gun on him. Don't stand down till I say it's off." so "Hold fire." before the purge is off is the compliant option: `tess:reach_hold` narrates the gun staying on him, HaX says the purge is off, and the arrest plays with `fire_held` true. The old "You stand down too soon" scene is gone. Netherton's "He turned the key" line at six now cannot fire from this pick.
- M3, recommended call (was owner), same rule: after HaX says the purge is off (`purge_disarmed`), "Fire." is an execution, not the lethal reach. `tess:reach_executed` says the purge is off and he is no longer a threat, then plays `ending_executed` with `ending` "executed" (media_story_ran true, as at the cold warning). The lethal reach plays only while the purge is still live. Netherton's six line splits on `purge_disarmed` as a guard ("He reached." only when it was live).
- m7, recommended call (was owner): the first tap on Tesseract's console is five lines and two paths. HaX's unsent-notice line is cut from `flag4_lines` (the notice pays off in the debate choice "You wrote the notice and kept it", which needs `core_files_read`, and in the database costs). Tesseract's opener now ends "Seattle won't wait. I will." so "I'll wait" no longer sits beside HaX's running count.
- m6, recommended call (was owner), partly built: the `#ending_check:early` warning text ("The mission is about to end.") and its timing over the menu live in the engine (`ending-check.js` `introText`, chat-helpers early ask), not in ink, so the ink side keeps the tag as it is. MS2's #314 changes the engine's early ask (engine-generic): it no longer says the mission is ending, and the buttons read "Finish them first" and "Go on now" (ids unchanged). The dialog opening on "Go on, then." with the menu held hidden is by design, and the m5 replay of his opener was a recorder artefact (route.mjs logs the on-screen line again); MS2's live proof confirms both. The casualty-sheet task completes when Imran explains the sheet (group B, scenario file).
- m23: both ink files carry an identical `op_live(k)` function (sterling, nightshade, torres, hashchain, cm). The Sterling watch now counts "trusted and sold" in the core's list as well as at six.
- m21: the backdoor talk (`last_chance`, `loose_ends`) tests `partial_release == "none"`. The default is "none", so the old `!= "published"` test kept talking after `stop_lands` set small or large.

## R4 changes (20 Dec, PX review R4, group C: the other NPCs)
- M4, recommended call (was owner), the same rule as M1: Vos's stood-aside pick opened the core door, and so sent Zero Day's head start, with no word of the cost. While Zero Day's share is live or traced and no lock warning has been spoken, Vos now says the cost first ("If I go, the door opens and my delivery comes now instead of at four. Your business.") and sets `lock_warning_said` and `lock_warning_spoken`. The player then picks "Let him go." (the door opens) or "Not yet." (the door stays shut). The gate matches his deal branch: Zero Day only, not the resale share.
- m16, recommended call (was owner): Ghost rings the duty line because he wants somebody in that room to know before the release goes, and would like to be talked out of it. This is one line in `selling`, after "It's my leaving fee", so it covers every m02 variant.
- m22: no change. The setVisible rows hide Victoria once `trusted_sells` runs, so her "on your side" rest line plays only when her share is stopped and she sold nothing.
- m24, recommended call (was owner): a missed talk-down leads to a fight that reads as her act. After "Don't analyse me." the narrator says "She moves first, and the pistol comes up.", and the hostile tag sits on that beat. The choice label is unchanged, because naming the risk would give the answer away. Her weapon in the ink is a pistol.
- m26: Kowalczyk's "then your name on the sheet" answer needs `signout_read`. Without it she gives only the cloner half.
- m27: HaX's St. Catherine's line about Gary plays only with `m02_completed`. Otherwise she says plainly who he is.

## R4 changes (20 Dec, PX review R4, group B: scenario file and phone texts)
- M2, recommended call (was owner): a player could take the stair before the console, and the core's "use the console" step then sat behind the stair in the task list. `use_the_console` is now the first optional task of Reach The Core and completes on flag 3. A catch-up mapping completes it for a game that had already passed that point. HaX's "Console first. Then the stair." is cut from the call, since the task list now carries the order.
- m20, recommended call: the blast door opening is told by the Tesseract in person, by text, through a silent phone contact `tesseract_phone` (ink `m10_tesseract_phone.ink`, no voiced lines): "You're through, Agent. Take your time." The text arrives when the player enters the blast tunnel (`room_entered:blast_tunnel`, 1.5 s delay), not when the door opens.
- m19, recommended call: Fonoti answers the third wrong try at the pad ("Not my door. They pay me to watch the stair."), counted by the global `pad_tries`. The count is per approach to the pad (each try at the locked door), not per PIN guess. It plays only once the guard is known (`lock_guard_known`), so it never follows the earlier "That takes the shift code" bark.
- m6: the casualty-sheet task completes when Imran explains the sheet (`imran_sheet_explained`), so explaining it in person counts as reading it.
- t7: the credits list LANTERN as "HALINA KOWALCZYK, 'LANTERN' (WREN)", in the scenario and in credits_sections.json.
- m8 to m11: the blast-tunnel bark skips once `blast_tunnel_entered` is set; the stair toasts wait for `!gallery_entered && !outer_lock_open`; the door-log text waits for Ghost's call to end (a twin row fires on closing the ghost_phone conversation); HaX's stair line is "The stair down to the workshop's next.", and the Ghost-out text is cut to the 30-word cap.
- m18: the escort line is "I've let their desk log your badge. They're expecting you."
- m25: "Ask me who signed for the case. That's how we clear them." The dead Quintero branch is gone.
- Not in this PR: m17 (the isolator choices need their own slice) and t2 (Arakawa's in-person line).

## R5 changes (20 Dec, PX review R5)

Owner calls taken by MI1: m2 rewords HaX and leaves the HUD unchanged; m8 is data only, with no ending-check.js change; the m10 and m11 lines are in; t10 is a line at six, with credits unchanged. m3's Vance, Elena and Voltage cuts still run from their phone menus (follow-up PR). t4: the conversation_closed:arakawa_gate row no longer sets a knot, so gate_rest is never sent as a text.

### Group A: scenario file timings and conditions

- m1 Fonoti: one "Not my door. They pay me to watch the stair." bark per approach. New delayed row (6 s after the first door_unlock_attempt at the core pad, onceOnly, `fireDuringMinigame` and `overMinigame`, so it plays over the open keypad or PIN cracker; no applyOnShow, which the validator bars beside fireDuringMinigame) covers a PIN-cracker run; the old third-attempt row stays for a hand-keyed run. Both test `!lock_guard_challenged` (added to the old row) and share `pad_bark_done`, so they cannot both play. Same `lock_guard_known` gate as before. New global `pad_bark_done`.
- m5 HaX stair call: not rung (or called back) once `workshop_entered`. The stair task and her earlier text still carry it.
- m6 door-log text: "The security office desk keeps a door log for the core level. It'll open for you now." Delay 6000 to 2000 on both mappings (room entry, and Ghost handset close), so it lands in the office. Owner-visible trade: the engine has no current-room condition for texts, so the fix is timing, not a room test.
- m8 ending check: `decode_the_margin` is skipped when flag 4 is heard (Seattle's count starts) unless the note was already read or the release stopped. Skipped is permanent; the decode is no longer offered in the early list or later. Owner call taken as stated. Last row in HaX's list.
- t2 "Where's Farah? She was on till six." (Fonoti, and the monitor guard's twin line): needs `!core_entered`. Not a true "player in gallery" test (no such term in conditions); covers the reported case (player through to the core). A player who goes back down the stair first can still hear it from the gallery guard's room.
- t3 HaX "The gallery jams my signal. One room on your own.": delay 1500 to 300 so it lands on gallery entry before Vos's chat opens.
- t4: the `conversation_closed:arakawa_gate` row no longer sets a knot, so `gate_rest` ("Holding the gate. Nothing's come up the road.") is spoken in person, never sent as a text.

### Group B: HaX phone and texts

- m2 (owner call: reword HaX, no HUD change). HaX now says the console is the player's choice: where-are-we rung and the "Shutter's dead" text read "The console's your call. It kills their head start. The stair's the way on." The gallery_open_call keeps "That console's the sure way to stop it."
- m3. The by-hand cut by HaX's voice is now the player's own clicks on the Shutter Isolator: HaX's call (cut_step_0) is one line, sets cut_step 1 and points at the isolator. Click 1 (cut_step 1) turns the key (cut_step 2), click 2 pulls the breaker (existing mapping, cut_step 3 and gallery_shutter_cut), click 3 throws the camera toggle (gallery_camera_blinded). The isolator's text after the pull now shows "GALLERY CAMERA: ON" so the toggle is discoverable; HaX no longer tells the player about it (opt-in discovery). New global isolator_armed (erb only) stops the pull's own click throwing the toggle: the pull row runs first in agent_0x99's list and the arm row last, so the pull's click arms it and the next click throws it. The order of those rows is part of the design (test/js/m10-r5-r1-rows.test.mjs). "Where you pulled it" is now true: the player pulled it.
  - Not changed: m10_vance_phone.ink and m10_elena_phone.ink still run the same key/camera menu on the phone for their cuts; Voltage's talk-through (m10_voltage.ink) sets cut_step 1 and 2 in his own ink. The new key-click mapping requires phone_voice_is_hax, so those flows are untouched. They need the same treatment in a follow-up if consistency matters.
- m4. gallery_open_call: "Fifteen minutes to four. Sooner, if that lock opens first."
- m5. No ink change. The stair call keeps its line; group A adds the room condition.
- m7. tesseract_phone's tunnel text mapping now sets tess_text_sent (erb global plus HaX ink VAR). inner_door_call opens with "He's got your number. Don't answer him." when it is set.
- t9. accuse_wrong pointer tests the same condition as the hub's sign-out topic; otherwise "Tell me what the door log showed. That's how we clear them."

### Group C: ink

- m8: "Not yet. I want to finish something." in Tesseract's database_menu is hidden once the early check was answered "Go on now" (or "Step away first"). Ink cannot read the engine's `__ending_confirmed`, so a file-local `tess_early_passed` is set on the two early-check picks.
- m9: exch_3 no longer opens with "Then let me tell you who pays." before a blame line. The third rebuttal now reads "Call me what you like. You still haven't said who does it instead."
- m10: hold-fire ending, after "Ninety-nine.", Tesseract says "I wanted to see if you'd shoot."
- m11: executed close, with `hax_rest_promised` set, the van text says "I was going to tell you the rest. Not now." (the dialogue review cut "about the night he left", because the Helena pick also sets the flag).
- m12: HaX's purge-off line is "I've cut the purge. He can't hurt anyone now. Take him in." reach_executed keeps one narrator line: "He lets go of the dead key. His hands are empty."
- m13: every live-share secret pick in Vos goes through `vos_stand_aside_confirm`. If `lock_warning_spoken` is already true and the shock was not said, he says "You heard. I go, the door opens, the delivery comes now." `vos_shock_said` and r263 behaviour kept.
- m14: `imran_sheet_explained` is set only in the two explaining picks ("Whatever that sheet says" no longer sets it). It completes `read_the_casualty_sheet`, as does reading the sheet. Every later check of "the player understands the sheet" accepts either: Imran's "Give me a minute", HaX's server-hall nudge, Voltage's two sums picks, Asante's margin pick and Tesseract's slot-2 rebuttal test `casualty_sheet_read or imran_sheet_explained`. So "I haven't read it yet. Tell me." opens them too.
- m15: Gary tech_1 default: "Gary Whitlock. He ran a hospital's IT, and people have treated him as an overhead for years. Don't."
- t1: hall guard exit: "That's more of you than they pay me for. I'm on my break."
- t5: dead Netherton branch "The purge was already off." deleted.
- t6: after Vos's "Not yet." the "Give me a minute." pick is hidden for one menu pass, so he is not asked twice.
- t7: Voltage's "I've told you all I know" only when `volt_talk > 0`.
- t8: Victoria: "She brings the pistol up." `#hostile:victoria_threat` stays before it.
- t10: at six, Netherton: "Imran's supplier is still out there. Only Imran has the number."

### Owner calls and reasons

- m8 flag: a player with nothing open at the early check also loses "Not yet", because the choice proceeded. Accepted: nothing was left to finish.
- m13 re-pick: the short line plays only when `vos_shock_said` is false, so "Not yet" then re-pick does not repeat the shock.
- m14: first fixed by narrowing the flag; R1 then widened the later checks to accept either flag, so the task and its gates agree.
- t10: limited to Imran's own menu (`imran_own`). On the follows-Gary path Gary's pick writes talked_round and HaX never said the phone line, so the cost beat would have no setup.
- t8: wording only. `exch_3_plain`'s "I asked who does the hurting." left alone: the brief names only the third rebuttal.
- Test change: test/js/m10-finale-paths.test.mjs now asserts the narrator line, since the old "isn't a threat any more" text is gone.
