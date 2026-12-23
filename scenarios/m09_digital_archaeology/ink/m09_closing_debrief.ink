// ================================================
// Mission 9: Digital Archaeology - closing debrief (C2)
// Host: closing_debrief (hidden, loading_dock), person-chat cutscene opened by
// its mapping on start_debrief (disableClose). A hangar at Helena's airfield.
// After a reload it RESTARTS AT start with ink variables kept and visit counts
// lost, so every answered beat is guarded by a global or an ink-local VAR and
// replays as one short bridging line (S4 §6.5, C-9).
// Speakers: Director Magnus Netherton, Agent 0x5E 'Lantern', Agent HaX (on the
// line, through hax_voice), Narrator.
// Entry knot: start. debrief_played on the first line; report_done directly
// above the last line. report_to_netherton completes, and debrief_closed rolls
// the card and credits, when the conversation closes (closing_debrief's
// mappings; lesson 46). Ends #exit_conversation, -> DONE.
// Contract §4.2; story arc §7; moral choices §3.5, §4.7, §8.
// SAFETYNET doesn't arrest: the police make the arrests (C-4).
// ================================================

INCLUDE m09_carryover_vars.ink

// PX R6 m9: synced scenario global (set by the Recruiter's and HaX's deck calls).
VAR deck_pulled = ""

// m09 globals (CONTRACT §5.1, §5.3). Exports first.
VAR recruiter_offer = ""
VAR sleeper_named = false
VAR sleeper_shortlist = false
VAR recruiter_secret = ""
VAR hax_confession_answer = ""
VAR maintenance_code_used = false   // playtest round 2 m-2: Victoria's people opened the gate
VAR deed_found = false   // scenario design R2 m2: the lease file was taken
VAR albion_notified = false
VAR legacy_files_saved = false
// Local to m09.
VAR noor_told = false
VAR noor_ko = false
VAR noor_met = false
VAR old_coyote_ko = false
VAR old_coyote_told = false
VAR cage_bin = ""
VAR sorensen_fate = "left"
VAR tran_outcome = "left"
VAR beta_uplink_cut = false
VAR beta_wiped = false
VAR tesseract_call_done = false
VAR memo_stance = ""
VAR memo_read = false   // Synced scenario global (alignment R2 n1): HaX sets it when the Albion folder is read after flag 3
VAR kowalczyk_reply = ""
VAR debrief_notice_before = false
VAR debrief_played = false
VAR report_done = false
VAR notice_held = false
VAR tran_hostile = false
VAR archive_guard_ko = false
VAR old_coyote_cover_given = false

// Ink-local (persisted with the story; visit counts don't survive a reload).
VAR asked_archive = false
VAR asked_wren = false
VAR asked_recruiter = false
VAR asked_notice = false
// PX m-N1: the cage finds moved out of the archive topic into their own opt-in question.
VAR asked_cage = false
VAR asked_walkthrough = false
VAR notice_answered = false

VAR said_floor_line = false   // R3 I-7 guard (ink-local)
VAR hour_said = false   // M9: the hour, crate and name have already played

=== start ===
// debrief_played is read before the tag lands, so a replay gets the short open.
#set_global:debrief_played:true
{ hour_said:
    Director Magnus Netherton: Ready, 0x00?
    // A reload while the memo or the notice question is on screen asks it again.
    {
    - memo_stance == "":
        -> stance
    - not debrief_notice_before and not albion_notified and not notice_answered:
        -> notice
    - else:
        -> hub
    }
}
{ debrief_played:
    Narrator: The hangar again, under the floodlights. Netherton is waiting.
- else:
    Narrator: A hangar at Helena's airfield, under floodlights. Task Force Null's aircraft sits with its ramp down, and the team is unloading cases.
}
-> kowalczyk

=== kowalczyk ===
// Beat 2. double_crossed first: she isn't there, so no choice.
{
- recruiter_offer == "double_crossed":
    Narrator: A crate sits at the foot of the ramp. Nobody is lifting it.
    Director Magnus Netherton: Kowalczyk took a phone call when we landed and walked off the apron. Her phone was in a bin by the fuel bowser.
    -> the_hour
- kowalczyk_reply != "":
    // Replay after a reload: the question has been answered.
    Narrator: Kowalczyk is back at the ramp, passing cases down the line.
    -> the_hour
- else:
    Narrator: Kowalczyk reaches you before Netherton does, a crate on her hip.
    Agent 0x5E 'Lantern': Well? Did my toy earn its keep?
}
// SE R1 ruling 1: both buttons hold whether the cracker or the PIN opened the safe.
+ [Thank you. I was glad of it.]
    #set_global:kowalczyk_reply:warm
    Agent 0x5E 'Lantern': Course you were. I'll tell it you said so.
    Narrator: She grins and goes back to the ramp.
    -> the_hour
+ [It was in my pocket.]
    #set_global:kowalczyk_reply:flat
    Agent 0x5E 'Lantern': High praise. I'll have it framed.
    { sleeper_named:
        Narrator: She grins anyway. Netherton has come up behind you.
        Narrator: He watches her go back to the ramp, and says nothing.
    - else:
        Narrator: She grins anyway and goes back to the ramp.
    }
    -> the_hour

=== the_hour ===
// Beat 3 (fixed), then the name, once.
Director Magnus Netherton: Oh-six-hundred, day thirteen. That leaves us twenty hours.
Director Magnus Netherton: Dr Adrian Tesseract. It is easier to say in a hangar than it was on the plane.
// S4-16: the wipe race outcome, one line (cut or miss; neither if the call ended early).
{
- beta_uplink_cut:
    Director Magnus Netherton: You kept his list. Gamma's defences are ours to read.
- beta_wiped:
    Director Magnus Netherton: He took the full list back. At Gamma we'll be guessing what he's built and where.
- tesseract_call_done:
    Director Magnus Netherton: He told you he was wiping Tomb Beta, and nobody went for the uplink. We'll learn what he took back at Gamma.
- else:
    Director Magnus Netherton: We never took his box, so we never started the count.
}
~ hour_said = true
-> stance

=== stance ===
// Beat 4: the memo stance (MC §3.5), paid back at the pen.
{ memo_stance != "":
    Director Magnus Netherton: I have your answer on his memo. I will come back to it.
    -> notice
}
// Alignment R2 n1: a player who never read the folder hears the memo in one
// line, so the exported answer is never blind.
{memo_read:
    Director Magnus Netherton: You have read his memo. Was he right?
- else:
    Director Magnus Netherton: In 2017 he told the board to warn the vendor within thirty days. The board kept the flaw.
    Director Magnus Netherton: Was he right?
}
+ [About Albion, yes.]
    #set_global:memo_stance:yes_albion
    Director Magnus Netherton: Hold that until I find a pen.
    -> notice
+ [No. Not about any of it.]
    #set_global:memo_stance:no
    Director Magnus Netherton: Hold that until I find a pen.
    -> notice

=== notice ===
// Beat 5. Sent in the archive: skip (the hub's "The notice." covers it).
// debrief_notice_before is copied by HaX's "[Bring me in.]" before this opens.
{
- debrief_notice_before:
    -> hub
- albion_notified:
    // Sent here, before a reload.
    Director Magnus Netherton: The notice has gone, on your word. I have signed for it.
    -> hub
- notice_answered:
    // Held here, before a reload.
    Director Magnus Netherton: The notice waits behind Montana. You said so.
    -> hub
- not notice_held and (m04_disclosure_choice == "full" or m04_crew_lost):
    // S4-14: HaX copied the notice off the box when the player found it (before the wipe), so it is with us whatever the wipe did.
    Director Magnus Netherton: His notice is with us, unsent. Send it, and Albion's cost goes on the record.
    Director Magnus Netherton: The inquiry will ask when we knew. Hold it, and he can call us hoarders, and be right.
- not notice_held:
    Director Magnus Netherton: His notice is with us, unsent. Send it, and the vendor starts a fix for four hundred sites, and we lose our view of Critical Mass.
    Director Magnus Netherton: Hold it, and he can call us hoarders, and be right.
}
{ notice_held:
    Director Magnus Netherton: You held it in Helena. Do you still?
}
// Stage 8 SR minor 4 (ruling 19): full forms on Netherton's weighted lines.
Director Magnus Netherton: It is your find. You decide. I will sign whichever.
+ [Send it.]
    ~ notice_answered = true
    #set_global:albion_notified:true
    Director Magnus Netherton: Then it goes tonight, under my name.
    -> hub
+ [Hold it.]
    ~ notice_answered = true
    // Alignment R2 n2: the debrief's hold is final, so it closes the task.
    #complete_task:send_the_notice
    Director Magnus Netherton: Then it waits behind Montana, with everything else.
    -> hub

=== hub ===
// Beat 6: the question hub. Each topic once (ink-local VARs, which survive a
// reload); "[Montana, sir.]" always there and goes to the spine.
{ asked_archive or asked_wren or asked_recruiter or asked_notice or asked_cage:
    // SE R1 optional trim: one re-entry line, not a three-way cycle.
    Director Magnus Netherton: {&Anything more, before I sign?|What else?|Go on.}
- else:
    Director Magnus Netherton: Ask me what you need to. Then I sign.
}
+ { not asked_archive } [The archive, sir.]
    ~ asked_archive = true
    -> the_archive
// PX m-N1: seven archive lines in a row on a thorough route. The finds from the cage
// (and Victoria's gate) are here, asked for only by a player who wants them.
+ { not asked_cage and cage_news() } [What did we come away with, sir?]
    ~ asked_cage = true
    -> the_cage
+ { not asked_wren } [WREN.]
    ~ asked_wren = true
    {
    - sleeper_named:
        Director Magnus Netherton: Halina Kowalczyk.
    - sleeper_shortlist:
        Director Magnus Netherton: Two names. I have worked with both for eleven years. One of them is lying to me tonight.
    - else:
        Director Magnus Netherton: One of my four agents. I have known all four of them for years, and it does not help.
    }
    -> hub
+ { not asked_recruiter } [The Recruiter.]
    ~ asked_recruiter = true
    {
    - recruiter_offer == "named":
        // C-4: the police make the arrests, never SAFETYNET; WREN still mustn't hear.
        Director Magnus Netherton: Her handler list is with Analysis. Ours are on it by codename only. She kept the key to the names.
        Director Magnus Netherton: The police make the arrests at oh-three-hundred, an hour before Tesseract's cells get the Publication. Nobody moves before then. WREN would hear.
    - recruiter_offer == "double_crossed":
        Director Magnus Netherton: We have about half of her network. She warned the rest.
    - recruiter_offer == "taken":
        Director Magnus Netherton: You bought a name, and it was the right name. She booked the sale. She will sell the record of it too.
    - else:
        Director Magnus Netherton: She is at large, and you did not let her set the price.
        {deck_pulled == "alpha_tapes":
            Director Magnus Netherton: The Alpha tapes are with Analysis too. If he talked about Sun River on them, we'll hear it before we go in.
        }
    }
    { recruiter_secret == "told":
        Director Magnus Netherton: HaX tells me you said something on that call. I do not need to hear it twice.
    }
    -> hub
+ { debrief_notice_before and not asked_notice } [The notice.]
    ~ asked_notice = true
    Director Magnus Netherton: You sent it without asking me. I would have said yes. I would have taken a week to say it.
    -> hub
// Blind playtest F4 (the ending rule: warn, and let the player finish first).
+ [Montana, sir.]
    {not asked_archive or not asked_wren or not asked_recruiter or (debrief_notice_before and not asked_notice) or (cage_news() and not asked_cage):
        -> montana_confirm
    }
    -> spine
// NP1 m16: a way out before the signing. Sets nothing: report_done and the
// credits only come from the spine. R2 M8: debrief_minute stops the room_entered
// backstop; only a reload (game_loaded mapping, ink VARs kept); otherwise HaX's Bring me in is the way back.
+ [Give me a minute, sir.]
    #set_global:debrief_minute:true
    Director Magnus Netherton: Take your minute. Tell HaX when you are ready to be brought in.
    #exit_conversation
    -> DONE

=== montana_confirm ===
Director Magnus Netherton: Then I sign, and that is the night closed. Anything else first?
+ [Sign it, sir.]
    -> spine
+ [One more thing.]
    -> hub

=== function cage_news() ===
// True when the_cage has at least one line for this route.
~ return ((m03_victoria_fate == "recruited" and maintenance_code_used) or cage_bin == "letters" or (cage_bin == "derek_file" and not m08_nightshade_tidied) or cage_bin == "nightshade_copy" or legacy_files_saved)

=== the_cage ===
// PX m-N1: moved from the_archive unchanged (text and clips kept). The hub only offers it when one line below applies.
// Playtest round 2 m-2: Victoria's m03 payoff, outside the two-line cap (like Noor's).
{ m03_victoria_fate == "recruited" and maintenance_code_used:
    Director Magnus Netherton: Sterling's people opened that gate for us. The first time we have used her. It will not be the last.
}
// Echo of the hatch bins (cage_bin), outside the two-line cap like Victoria's and Noor's lines.
// derek_file once the Nightshade file was tidied stays silent.
{
- cage_bin == "letters":
    Director Magnus Netherton: Teresa Villanueva left Butte before midnight with two of our US liaison's people. The letters did that.
- cage_bin == "derek_file" and not m08_nightshade_tidied:
    Director Magnus Netherton: Mr Lawson's file is with Analysis. The letters went in the feed. There is nothing left to put in front of Mrs Villanueva.
- cage_bin == "nightshade_copy":
    Director Magnus Netherton: Nightshade's copy went in the feed. The original is still with Analysis.
}
{ legacy_files_saved:
    Director Magnus Netherton: Eleven names. None of them ours. Tonight that is the best news I have.
}
-> hub

=== the_archive ===
// SA §7.1 order. People outcomes only (PX m-N1); the cage finds are in the_cage.
{ sorensen_fate == "talked":
    Director Magnus Netherton: She wrote down every box she destroyed. She even got the numbers right.
}
{ sorensen_fate == "ko":
    Director Magnus Netherton: Mrs Sorensen woke up asking for a lawyer. She has not said a word since.
}
{
- noor_ko:
    Director Magnus Netherton: Miss Haddad woke up at her own desk with a headache and two of our US liaison's people. She has asked who hit her. I have not told her.
- noor_told:
    Director Magnus Netherton: Miss Haddad is in a hotel in Great Falls, under escort. She has not been allowed to ring her father. She asked twice.
- m05_found_pipeline_list and not m05_recruiter_deal_accepted:
    // Warned back in October (m05's badge log runs 16 Sep to 6 Oct): she knew what she was on before tonight.
    Director Magnus Netherton: Miss Haddad went home at the end of her shift. She knew what list she was on before you arrived.
- noor_met and m05_recruiter_deal_accepted and m05_recruiter_deal_confessed:
    // t-N4: the player confessed the deal to HaX in m05, so no source is needed.
    Director Magnus Netherton: Miss Haddad went home and rang her father. She is still on the Recruiter's list, because of the names you sold.
- noor_met and m05_recruiter_deal_accepted:
    // t14: in m05 the player sold the TalentStack list to the Recruiter; the cost lands here.
    Director Magnus Netherton: Miss Haddad went home and rang her father. She is still on the Recruiter's list. Our logs say you gave it up in October.
- noor_met:
    Director Magnus Netherton: Miss Haddad went home and rang her father. She is still on the Recruiter's list, and she does not know it.
// Playtest R1 C-m-6: a player who never met her hears who she is.
- else:
    Director Magnus Netherton: There was a clerk on the front desk, Noor Haddad. You never met her. She is on one of the Recruiter's lists.
}
// R2 m-2: one Coyote line a route. KO wins over told; a KO with cover given merges into one line.
{
- old_coyote_ko and old_coyote_cover_given:
    Director Magnus Netherton: You put the night guard down. He misses a week of his lineman's course.
- old_coyote_ko:
    Director Magnus Netherton: You put the night guard down. That was not the job.
- old_coyote_told:
    Director Magnus Netherton: Your night guard sat in his truck until it was over, as you told him. He went to his lineman's course this morning.
}
{
- tran_outcome == "talked":
    Director Magnus Netherton: Tran left on foot. His handler is being watched, and knows it.
- tran_outcome == "ko":
    Director Magnus Netherton: The police have Tran in custody. He has asked for a lawyer and a phone charger.
- tran_hostile and tran_outcome == "left":
    // PX R5: the credits already say he came at the player; this says what it cost.
    Director Magnus Netherton: Tran is still loose. The police have his name, but he had a head start.
}
// PX R5 N8: the KO of Tran's called guard (m01_maya_ko route only) gets its line.
{archive_guard_ko:
    Director Magnus Netherton: Statewide Security found their guard out cold in the open stacks. His company would like a word with whoever did it.
}
-> hub

=== spine ===
// Beat 7, every player. The two names (fixed), read before he signs.
Narrator: He takes a card from his breast pocket, reads the first name off it, and does not look down for the second.
Director Magnus Netherton: Agent 0x19, Callum Fraser. Agent 0x6B, Ana Lúcia Ferreira.
Director Magnus Netherton: I sent them.
// The order, and his reply to the stance at the pen (N-07).
// Scenario design R1 m3: the briefing's open question ("Not the bunker. Not
// yet."), answered for every player before he signs.
// R2 m2: sourced on every route; the lease arm rewards going back for it.
{
- deed_found:
    Director Magnus Netherton: Sun River. A civil defence bunker Tesseract's people leased from the state in 2016. Mrs Sorensen's own file gave us the address. That is where the order sends us.
- m08_tomb_gamma_location_known:
    Director Magnus Netherton: Sun River. Nightshade's coordinate, and a lease in Mrs Sorensen's office that Tesseract's people took in 2016. That is where the order sends us.
- else:
    Director Magnus Netherton: Sun River. Analysis found the lease an hour ago. It was in Mrs Sorensen's office all night. That is where the order sends us.
}
// Teaching R2-n5: the account lesson, brought back as a consequence (voiced).
Director Magnus Netherton: We never revoked Tesseract's credential when he left. Every leaver's account is being checked before Monday.
// R3 I-7: the ruthless save, remembered once (pays off the briefing's
// "Nobody mentions why.").
// Ink-local guard: ink variables survive a reload (visit counts don't), so a
// replay of the spine doesn't say it twice.
{m08_netherton_ko and not said_floor_line:
    ~ said_floor_line = true
    Director Magnus Netherton: You knocked me down at the Citadel. Nobody has mentioned it. I am mentioning it once.
}
Narrator: He lays the Montana order on a crate and uncaps a pen.
{
- memo_stance == "yes_albion":
    Director Magnus Netherton: Then he was right about Albion, and I sign this anyway.
- memo_stance == "no":
    Director Magnus Netherton: You said he was wrong. Good. He can argue it in court, and lose.
}
// m08's stance: his own name beside Nightshade's, or a thank-you he doesn't explain.
{
- m08_debrief_stance == "owned":
    Director Magnus Netherton: My name is on Nightshade's file now, beside his. I said it would be.
- m08_debrief_stance == "defended":
    Director Magnus Netherton: Before I forget. Thank you.
}
// Seam choice (S3 dialog review): breaks the long spine; the VM recap below is opt-in.
+ [Let HaX walk us through how we got in, sir.]
    ~ asked_walkthrough = true
+ [Just sign it, sir.]
    ~ asked_walkthrough = false
// HaX, last on the line, by her confession answer; "the rest" still owed on every answer.
- Narrator: HaX is on the line from the Citadel, already packing.
{
- hax_confession_answer == "should_have_told":
    agent_0x99: Everything I have on the bunker is on your phone. As promised.
- hax_confession_answer == "same_in_your_place":
    agent_0x99: Before you go, 0x00. I've said thank you once, and once will do. I still owe you the whole story of the course. #delivery: a beat's pause before the last sentence, softer
- hax_confession_answer == "afterwards":
    agent_0x99: You said afterwards. I'm holding you to it.
}
// R36 (VM weave): HaX names the player's own technical arc once, concept level.
{asked_walkthrough:
    agent_0x99: Two boxes, same climb. In through a login on a slip, then a hole in his enrolment site. The keeper's account both times. Get in, get root, get the data out.
}
{hax_confession_answer != "same_in_your_place":
    agent_0x99: I still owe you the story of the course. When this is over.
}
// Why the team goes in together, the last spoken line. double_crossed first.
{
- recruiter_offer == "double_crossed":
    Director Magnus Netherton: Kowalczyk knows we know. She will be where he is. So will we.
- sleeper_named:
    { kowalczyk_reply == "warm":
        Director Magnus Netherton: You thanked her for her cracker. Good. Go on thanking her.
    }
    Director Magnus Netherton: We take her at the briefing, in front of the others, where there is nowhere to go. Until then she sees nothing in my face. Nor in yours.
- else:
    Director Magnus Netherton: If I bench anyone tonight, WREN knows we know. They all come to Sun River, and you watch them.
}
// Beat 8: the last image. report_done directly above it. Stage 9 (lesson 46,
// m10 walkthrough): the task completes and the credits roll when this
// conversation closes (closing_debrief's mappings, debrief_closed), so the
// conclusion screen can't cover the last line.
#set_global:report_done:true
{
- recruiter_offer == "double_crossed":
    Narrator: He caps the pen. Her crate is still on the ramp.
- sleeper_named:
    Narrator: He caps the pen. Across the hangar, Kowalczyk waves.
- else:
    Narrator: He caps the pen.
}
#exit_conversation
-> DONE
