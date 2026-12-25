INCLUDE m10_carryover_vars.ink
VAR fp_darren_ko = false
VAR asante_ko = false
VAR fp_sofia_ko = false
// ===========================================
// m10 Full Disclosure: 06:00 AT THE FORWARD POST (cutscene).
// NPC id: six_oclock (hidden person NPC at the forward post).
// Opened on conversation_closed:tesseract by ending (OT §4.7), never on Join.
// Contract: CONTRACT.md §1.3. Order: opening, walkabout (three picks at most),
// Netherton's numbers, the database's beat, the van, then HaX ("the rest").
// Group A writes the lines of Quintero, Kowalczyk, the raid team, Voltage,
// Gary, Imran, Wendell, Victoria and Nightshade here, from MC and SE; groups B
// and C cross-read them (group A report lists every one).
// ===========================================

// File-locals (six_ prefix)
VAR six_picks = 0          // walkabout picks used (no cap; the hub empties as people are visited)
VAR six_q = false          // Quintero visited
VAR six_k = false          // Kowalczyk visited
VAR six_o = false          // the officer sent back visited
VAR six_v = false          // Voltage visited
VAR six_g = false          // Gary or Imran visited
VAR six_w = false          // Wendell visited
VAR six_vic = false        // Victoria visited
VAR six_as = false         // Asante visited
VAR six_quiet = false
VAR six_at = ""            // the part after the last answered choice; a reload resumes there
VAR six_kow_told = false   // Kowalczyk's reply has played

// A page reload restarts this file at `start` with its variables kept and its position lost. Each
// part that follows an answered choice is a knot that sets six_at first, so a reload replays only
// the lines since that answer, then the same menu.
=== start ===
~ close_compute()
~ six_open = true
{
- ending == "joined" or ending == "":
    -> exit_only
- six_at == "" and ending == "executed":
    -> executed
- six_at == "":
    -> opening
- else:
    -> resume
}

=== resume ===
{
// Her question is still unanswered, or her reply has not played.
- six_at == "walk" and six_k and not six_kow_told and m09_recruiter_offer != "double_crossed":
    -> walk_kowalczyk
- six_at == "walk":
    -> opening
- six_at == "phone":
    -> phone_beat
- six_at == "numbers":
    -> numbers
- six_at == "cost":
    -> numbers_cost
- six_at == "rest":
    -> numbers_rest
- six_at == "database":
    -> database_beat
- six_at == "van":
    -> van_window
- six_at == "season":
    -> season_said
- six_at == "told":
    -> fortyseven_told
- six_at == "screen":
    -> executed_screen
- six_at == "exec_numbers":
    -> executed_numbers
- ending == "executed":
    -> executed
- else:
    -> opening
}

// Fixed beats outside the walkabout, so its cap can't drop them (FA §4.6).
=== opening ===
Narrator: The forward post, a few minutes before six. Floodlights, engines running, people sitting on bumpers with their jackets open.
{ six_picks == 0 and m08_nightshade_triple_agent and m09_nightshade_shown_file and not nightshade_taken_in:
    Agent 0x47 'Nightshade': You left me where they couldn't see me. So I'm still useful to you. Keep it that way.
}
{ six_picks == 0 and m09_recruiter_offer == "named":
    Director Magnus Netherton: The arrest teams are at the doors. They go on the hour.
}
-> walkabout

// MC §8.2, FA §4.6: a hub of the people the night left standing here,
// Quintero first (L3-2: no pick cap, see below). One line each. Nobody absent is offered.
=== walkabout ===
// Gary, too, unless he was protected in m02: left alone, his credit has him still at his bench.
~ temp gary_brought_out = gary_outcome == "talked_round" or gary_outcome == "taken_in" or gary_outcome == "ko"
~ temp gary_here = m02_completed and gary_outcome != "left_in_place" and (m02_gary_protected or (not m02_exposed_hospital and gary_brought_out))
// Imran is only out here if he was brought out. Left alone, his credit has him still at his bench at six.
~ temp imran_here = imran_outcome == "taken_in" or imran_outcome == "ko"
// Never told, Wendell went off at shift change (his credit has his relief in the raid), so he isn't out here.
~ temp wendell_met = wendell_outcome == "told" or wendell_outcome == "worked_round" or wendell_outcome == "ko"
~ temp wendell_here = (not m04_voltage_captured and not m04_voltage_escaped and wendell_met) or (m04_voltage_escaped and (not m04_static_left or m04_static_left_alone))
~ temp vic_here = victoria_gallery == "arrested_here" or victoria_gallery == "ko"
~ temp kow_here = sleeper_caught or wren_at_core
~ temp officer_here = officer_out != "" and officer_out != "quintero"
// Release playtest 2026-11-20: Asante wrote the release; held at the gate at every stopped-release ending.
~ temp asante_here = not (m07_completed and not m07_mercer_ko and m07_mercer_fate != "arrested") and not asante_ko
// Blind leg 3 L3-2: no cap. Everyone offered can be visited; Netherton calls the agent over once the
// hub is empty, and says "one more" only when exactly one person is left. "That's everyone" still leaves early.
~ temp left = 0
{ not six_q:
    ~ left = left + 1
}
{ not six_k and kow_here:
    ~ left = left + 1
}
{ not six_o and officer_here:
    ~ left = left + 1
}
{ not six_v and (m04_voltage_captured or m04_voltage_escaped):
    ~ left = left + 1
}
{ not six_g and (gary_here or imran_here):
    ~ left = left + 1
}
{ not six_w and wendell_here:
    ~ left = left + 1
}
{ not six_vic and vic_here:
    ~ left = left + 1
}
{ not six_as and asante_here:
    ~ left = left + 1
}
{ left == 0:
    Director Magnus Netherton: Agent. With me.
    -> phone_beat
}
{ left == 1 and six_picks >= 1:
    Narrator: Netherton's at the lead car, watching you. Time for one more.
}
+ { not six_q } { quintero_wounded } [(Go to Quintero's stretcher.)]
    -> walk_quintero
+ { not six_q } { not quintero_wounded } [(Go to Quintero.)]
    -> walk_quintero
+ { not six_k and kow_here } [(Go to the van window. Kowalczyk.)]
    -> walk_kowalczyk
+ { not six_o and officer_out == "malhotra" } [(Go to Malhotra.)]
    -> walk_officer
+ { not six_o and officer_out == "arakawa" } [(Go to Arakawa.)]
    -> walk_officer
+ { not six_o and officer_out == "vector" } [(Go to Vector.)]
    -> walk_officer
+ { not six_o and officer_out == "phantom" } [(Go to Phantom.)]
    -> walk_officer
+ { not six_v and (m04_voltage_captured or m04_voltage_escaped) } [(Go to Voltage.)]
    -> walk_voltage
+ { not six_g and gary_here } [(Go to Gary.)]
    -> walk_gary
+ { not six_g and not gary_here and imran_here } [(Go to Imran.)]
    -> walk_imran
+ { not six_w and wendell_here } [(Go to Wendell.)]
    -> walk_wendell
+ { not six_vic and vic_here } [(Go to Victoria.)]
    -> walk_victoria
+ { not six_as and asante_here } [(Go to Dr Asante.)]
    -> walk_asante
+ [That's everyone. #ending_check]
    -> phone_beat

// Alignment A2: Ghost's last word and the Recruiter's arrive here, inside the
// scene, before the numbers. Read by the narrator as the texts they are.
// Cut (alignment R3-m3/m4): the closing scene carries it (T-47 to T-55 deleted).
=== phone_beat ===
~ six_at = "phone"
Narrator: Your phone buzzes on the bonnet. A number with no name.
{
- not ghost_call_done:
    Narrator: 'You never picked up. Fine. Clean exit.'
- ghost_answer == "not_why":
    Narrator: 'Not for thanks, then. Same here. Clean exit.'
- ghost_answer == "card_unsigned":
    Narrator: 'Mine will be too. Clean exit.'
- ghost_answer == "ask_them":
    Narrator: 'I did. They didn't know who I was. Clean exit.'
- ghost_answer == "hospitals":
    Narrator: 'Clean. I noticed.'
- ghost_answer == "trust":
    Narrator: 'You checked. Most don't.'
- ghost_sale == "bait" and head_start_killed == "ghost":
    Narrator: 'You let me sell it, then killed it. I kept the money. Clean exit.'
- ghost_sale == "bait":
    Narrator: 'Sold. You watched who bought it. I hope the names were worth it. Clean exit.'
- ghost_sale == "selling":
    Narrator: 'Sold. You weren't watching. Clean exit.'
- else:
    Narrator: 'Left quietly, no hospitals. First sale I ever turned down. Clean exit.'
}
{ m09_recruiter_offer == "double_crossed":
    Narrator: A second number, American. 'I'll remember the shape of you.'
}
+ [(Put the phone away.)]
-
-> numbers

// Each pick counts once, then returns to the hub.
=== walk_back ===
~ six_picks = six_picks + 1
~ six_at = "walk"
-> walkabout

// Quintero (group B's voice): MC §4 C1's 06:00 line by stance; a knock-out or
// a wrong accusation takes the line instead.
=== walk_quintero ===
~ six_q = true
{
- quintero_ko:
    Marisol Quintero 'Anchor': Somebody put me on the floor down there. I know who. I'd like to know why, one day.
- officer_out == "quintero":
    Marisol Quintero 'Anchor': I watched the whole thing on a screen in the van. Read the sign-out next time.
// F4 (playtest 16 Dec): a knock-out at the core settled by her takes her line, not the backing lines.
- wren_fight_lost and quintero_stance == "quintero":
    Marisol Quintero 'Anchor': You backed me, and then Kowalczyk put you on the floor and I finished it. My shoulder says we're square.
- wren_fight_lost:
    Marisol Quintero 'Anchor': Kowalczyk put you on the floor and I finished it. My shoulder will remember. Next time, let me take her first.
- quintero_stance == "quintero" and m09_raid_team_answer == "quintero":
    Marisol Quintero 'Anchor': You backed me in Helena, and again tonight. I'll remember who did.
- quintero_stance == "quintero":
    Marisol Quintero 'Anchor': You backed me. I'll remember who did.
- quintero_stance == "netherton" and m09_raid_team_answer == "quintero":
    Marisol Quintero 'Anchor': You backed me in Helena. Not tonight. Next time, back the slow way for once.
- quintero_stance == "netherton":
    Marisol Quintero 'Anchor': Next time, back the slow way for once.
- quintero_wounded:
    Marisol Quintero 'Anchor': Shoulder. I've had worse from a door.
- else:
    Marisol Quintero 'Anchor': Everybody walked out. That's all I wanted from tonight.
}
-> walk_back

// Kowalczyk (group B's voice). C18 is asked in one of three places; 06:00
// plays her reply, and asks first after a line accusation (CONTRACT §1.6).
=== walk_kowalczyk ===
~ six_at = "walk"
~ six_k = true
{
- m09_recruiter_offer == "double_crossed":
    Halina Kowalczyk 'Lantern': Eleven years. You'd think I'd mind more than I do.
    -> walk_back
- kowalczyk_answer == "":
    -> kow_question
- m09_recruiter_offer == "taken":
    -> kow_reply ->
    Halina Kowalczyk 'Lantern': I liked you. I'd still have pressed it.
    ~ six_kow_told = true
    -> walk_back
- else:
    -> kow_reply ->
    ~ six_kow_told = true
    -> walk_back
}

=== kow_question ===
Halina Kowalczyk 'Lantern': When did you know?
+ { not sleeper_caught } [I didn't. Not till you came through his door.]
    ~ kowalczyk_answer = "worked_out"
+ { sleeper_caught and clue_bench_log and m09_recruiter_offer != "taken" } [When the cloner turned up in our case. Then your name on the sheet.]
    ~ kowalczyk_answer = "bench"
+ { sleeper_caught and m09_recruiter_offer != "taken" } [At the briefing. You laughed too easily.]
    ~ kowalczyk_answer = "briefing"
+ { sleeper_caught and m09_recruiter_offer == "taken" } [In Helena. The Recruiter sold me your name.]
    ~ kowalczyk_answer = "bench"
+ { sleeper_caught and m09_recruiter_offer == "taken" } [Before Helena. I had a feeling about you.]
    ~ kowalczyk_answer = "briefing"
+ { sleeper_caught and m09_recruiter_offer != "taken" } [I didn't. I worked it out.]
    ~ kowalczyk_answer = "worked_out"
-
-> kow_reply ->
Halina Kowalczyk 'Lantern': I liked you. I'd still have pressed it.
~ six_kow_told = true
-> walk_back

=== kow_reply ===
{
- kowalczyk_answer == "bench" and m09_recruiter_offer == "taken":
    Halina Kowalczyk 'Lantern': Eleven years she paid my mum's care home. Then she sold me to you.
- kowalczyk_answer == "bench":
    Halina Kowalczyk 'Lantern': The paperwork. It's always the paperwork.
    // Educational R1 E-m8: the supply-chain lesson, named once.
    agent_0x99: Everything we carry comes through stores for a reason. Hers came off the workshop rack.
- kowalczyk_answer == "briefing":
    Halina Kowalczyk 'Lantern': No, you didn't. But thank you. #delivery: almost laughing, then sincere on the thanks
- kowalczyk_answer == "worked_out":
    Halina Kowalczyk 'Lantern': That's worse. That means I was good.
}
// m09 A1: what the player said to her in Helena.
{
- m09_raid_team_answer == "kowalczyk":
    Halina Kowalczyk 'Lantern': You took my side in Helena, in front of Quintero. That was the hard part.
- m09_kowalczyk_reply == "warm":
    Halina Kowalczyk 'Lantern': You thanked me for the cracker, on the apron. I'd have liked to deserve it.
}
->->

// A wrongly accused officer never recalled (group B's voices).
=== walk_officer ===
~ six_o = true
{
- officer_out == "malhotra":
    Officer Dev Malhotra: I sat in the second van all night with my headset off. The log was right there.
- officer_out == "arakawa":
    Officer Kenji Arakawa: Sheriff opens the road at seven, our clock. I'll still make Billings by Saturday.
- officer_out == "vector":
    { m08_accused_vector:
        Agent 0x23 'Vector': Twice now. I'll wait for the apology this time.
    - else:
        Agent 0x23 'Vector': Check it properly next time. I'll wait for the apology.
    }
- officer_out == "phantom":
    Agent 0x88 'Phantom': Tonight's on my list now. Under your name.
}
-> walk_back

// Voltage (group C's voice), by what happened in the power room.
=== walk_voltage ===
~ six_v = true
{
- voltage_outcome == "his_hands":
    Voltage (Critical Mass): You took me out of Albion in cuffs. Tonight you gave me my hands back. Tell the inquiry the shutter died first time.
- voltage_outcome == "by_hand" and m04_voltage_captured:
    Voltage (Critical Mass): Albion's agent, doing my job for me. Slower than me, but right.
- voltage_outcome == "by_hand":
    Voltage (Critical Mass): You let me walk out of Albion, and tonight you did my job for me. Slower, but right.
- voltage_outcome == "stood_down_print":
    Voltage (Critical Mass): You lifted my thumb at Albion and kept it for tonight. I'm still annoyed about it.
- voltage_outcome == "talked_down" and m04_voltage_escaped:
    Voltage (Critical Mass): You let me walk out of Albion. From March to tonight, I never said a word. Put that in too. #delivery: flatly
- voltage_outcome == "talked_down":
    Voltage (Critical Mass): From March to tonight, I never said a word. Put that in too. #delivery: flatly
- voltage_outcome == "fought" or voltage_outcome == "ko":
    Voltage (Critical Mass): Albion, and now this. Next time, show me the sheet before you swing.
- else:
    Voltage (Critical Mass): You walked straight past my switchgear. I'm still deciding if that was an insult.
}
-> walk_back

// Gary (group C's voice), where he was in the bunker and is standing here.
=== walk_gary ===
~ six_g = true
{
- m02_gary_protected and gary_ko:
    Gary Whitlock: You saved my career and then put me on the floor. Consistent, I'll give you that.
- m02_gary_protected and imran_outcome == "taken_in":
    Gary Whitlock: They've put him in the van behind mine. I'll write to him. Somebody should.
- m02_gary_protected and imran_outcome == "talked_round":
    Gary Whitlock: Imran texted from the bus. First time he's thanked anyone for anything.
- m02_gary_protected and imran_outcome == "ko":
    Gary Whitlock: I sat with Imran till the medics came. He asked who it was. I said I didn't see.
- m02_gary_protected:
    Gary Whitlock: You kept my name clean at St. Catherine's. Tonight I got to spend it.
- gary_outcome == "talked_round":
    Gary Whitlock: St. Catherine's sacked me for being right. A board finally listened. Shame it's a review board.
- gary_outcome == "taken_in":
    Gary Whitlock: Nobody at St. Catherine's wanted my statement. Somebody asked tonight. First time in writing.
- else:
    // Knocked out: the only other way he is out here unprotected (gary_here).
    Gary Whitlock: I'd have come quietly, you know. I did at St. Catherine's.
}
-> walk_back

// Imran (group C's voice), when Gary isn't here and Imran was taken in or knocked out.
=== walk_imran ===
~ six_g = true
{
- imran_outcome == "taken_in":
    Imran Siddiqui: My mum thinks I'm on a course in Leeds. Can someone ring her before the news does?
- else:
    Imran Siddiqui: You could have just asked me.
}
-> walk_back

// Wendell (group C's voice).
=== walk_wendell ===
~ six_w = true
{
- wendell_outcome == "ko":
    Wendell Briggs: Somebody laid me out at my own panel. I'd like that in writing.
- m04_voltage_escaped:
    Wendell Briggs: Kept my head down at the far panel. Never saw a thing, and I'll say so.
- wendell_outcome == "told":
    Wendell Briggs: Dale stayed home. Slept right through it, he says.
- else:
    Wendell Briggs: Do I still get paid for the week?
}
-> walk_back

// Victoria (group C's voice), only when she is in custody here.
=== walk_victoria ===
~ six_vic = true
{
- victoria_gallery == "ko" and m03_victoria_fate == "recruited":
    Victoria Sterling: You asked nicely in Cardiff. Tonight you didn't bother. I'll want a doctor, and then a lawyer.
- victoria_gallery == "ko":
    Victoria Sterling: You never did learn to ask first. Not in Cardiff, not here. I'll want a doctor, and then a lawyer.
- m03_victoria_fate == "recruited":
    Victoria Sterling: You turned me after WhiteHat, and tonight you cuffed me. You'll want my book one day. Ask nicely.
- else:
    Victoria Sterling: I walked out of WhiteHat. I won't walk out of this. You'll want my book one day. Ask nicely.
}
-> walk_back

// Asante (group C's voice): the release's author, honest to the last about her work.
=== walk_asante ===
~ six_as = true
Dr Abena Asante: I wrote that release, and I'd stand behind every line of it. Whatever you decided down there.
-> walk_back

// MC §10 rule 2: tonight's cost only. Netherton signs for each line.
=== numbers ===
~ six_at = "numbers"
Narrator: Netherton turns to you with a tablet under his arm.
+ [What did it cost, sir?]
+ [(Let him talk.)]
-
-> numbers_cost

=== numbers_cost ===
~ six_at = "cost"
// R5 t5: the "purge was already off" branch is gone; Fire after the disarm now ends executed, so lethal is never disarmed.
{ ending == "lethal" and not purge_disarmed:
    Director Magnus Netherton: He reached. I will put that first.
    Director Magnus Netherton: The cells have gone quiet since. They have a martyr now. Quiet is worse.
}
{ ending == "arrest" and tess_reaching and not fire_held:
    Director Magnus Netherton: He turned the key. I will put that first.
}
// PX m10 core: Hold fire while the purge was live (reach_hold). The purge timer cancels on the
// ending, so purge_disarmed stays false only on that pick; a hold after HaX's cut says nothing here.
{ ending == "arrest" and fire_held and not purge_disarmed:
    Director Magnus Netherton: You held fire with his hand on a live purge key. That goes in my report, and it counts for you.
}
-> numbers_core ->
{ (media_story_ran and ending != "executed") or (kowalczyk_ko and not sleeper_caught and not wren_at_core) or quintero_ko or arakawa_ko or vector_ko or phantom_ko or fp_darren_ko or fp_sofia_ko or (m06_assets_seized and ending != "executed"):
    -> more_menu
}
-> numbers_ask

// Part of numbers_cost, so it sets no six_at of its own.
=== more_menu ===
+ [And the rest of it?]
+ [(Wait.)]
-
-> numbers_rest

=== numbers_rest ===
~ six_at = "rest"
-> numbers_more ->
-> numbers_ask

=== numbers_ask ===
+ [And the database?]
+ [(Nod.)]
-
-> database_beat

// The head start, the bait's catch and the trace. Shared with the executed
// ending, which hears the same numbers.
=== numbers_core ===
// R5 t10: the cost of "Go home. Keep your phone." (HaX said it at the bench). Only where Imran's own menu was used:
// on the follows-Gary path Gary's pick writes talked_round and HaX never said it.
~ temp imran_own = not (m02_completed and not m02_gary_protected and not m02_exposed_hospital and not gary_ko and gary_outcome != "ko")
// The Seattle count reached zero. "Stop it" can still let part of the rest go (partial_release).
{ release_fired:
    { partial_release == "none":
        Director Magnus Netherton: Seattle's list got out. The rest did not.
    - else:
        Director Magnus Netherton: Seattle's list got out, and some of the rest went after it.
    }
}
{
- head_start_out == "both":
    Director Magnus Netherton: Two cells have it. We will be finding out which entries for a year.
- head_start_out == "zero_day":
    Director Magnus Netherton: Zero Day got its two hours. Nobody else did.
- head_start_out == "ghost":
    Director Magnus Netherton: Zero Day got nothing. The resale went out at four.
- else:
    Director Magnus Netherton: The cells got nothing at four.
}
{ head_start_killed == "ghost" and ghost_sale == "bait":
    Director Magnus Netherton: The resale's buyers paid for nothing. Five of them, and we have their names.
}
{ share_zero_day == "traced":
    Director Magnus Netherton: We followed Zero Day's share. Four buyers, and one of them was careless.
}
// Row 11: the counter-trace's price, after the core. Only the player's own console kill sets it.
{ zd_counter_trace:
    Director Magnus Netherton: Zero Day will come looking for you. You do not go home until I say so.
}
{ imran_outcome == "talked_round" and imran_own:
    Director Magnus Netherton: Imran's supplier is still out there. Only Imran has the number.
}
// R36 (VM weave): HaX names the night's own technical arc once, for every ending that hears the numbers.
{ ending != "executed":
    agent_0x99: Our half, for the record. A hole in their own monitoring gave us their cameras, and the staging copy sat behind its own sign-in on that same box.
    agent_0x99: Then out of the release container onto its host, and out of his sealed-off area onto his own box. His notice was sitting there unencrypted.
}
->->

// The story, our own people, the tap, the $12.8M. (SCRIPT_EDIT_R2 A2-01: the
// partial release is not repeated here; HaX and he said it at the core, and
// ELSEWHERE carries Seattle's batch.)
=== numbers_more ===
{ media_story_ran and ending != "executed":
    Director Magnus Netherton: Social Fabric ran its story from outside as we breached. Your photograph is on it, and not a word of it is true.
}
{ (kowalczyk_ko and not sleeper_caught and not wren_at_core) or quintero_ko or arakawa_ko or vector_ko or phantom_ko or fp_darren_ko or fp_sofia_ko:
    Director Magnus Netherton: Some of our own have bruises ENTROPY did not give them. I will want that explained.
}
{ m06_assets_seized and ending != "executed":
    { database_outcome == "secured":
        Director Magnus Netherton: The Council is keeping the twelve point eight million with the copy, as evidence. I argued for the victims' fund. I lost.
    - else:
        Director Magnus Netherton: The twelve point eight million goes back to the victims' fund. I have signed for that as well.
    }
}
->->

// FA §4.6 "The database choice in the epilogue". One beat with a consequence.
=== database_beat ===
~ six_at = "database"
{
- database_outcome == "secured":
    Director Magnus Netherton: His copy goes into the vault tonight, beside ours.
    { ending != "executed":
        agent_0x99: Two copies. Twice the people who'll want one.
    }
    -> secured_cell ->
- database_outcome == "disclosed":
    { ending != "executed":
        agent_0x99: Forty vendors have acknowledged. Patch windows, ninety days. It'll be a year before most of them are applied.
    }
    -> dark_ops ->
    { ending == "executed":
        Director Magnus Netherton: Three water utilities went to manual at five. There is no patch for their old controllers. They will turn the valves by hand till spring.
    - else:
        agent_0x99: Three water utilities went to manual at five. There's no patch for their old controllers. They'll turn the valves by hand till spring.
    }
- database_outcome == "both_wiped":
    -> scorched_close
}
{ ending == "executed":
    -> executed_close
}
-> van

// Secured: the first named operation rolls up its own cell (close_secure_cell).
=== secured_cell ===
{
- close_secure_cell == "zd_uk":
    Director Magnus Netherton: Sterling's watch paid out at five. Zero Day's UK desk is being picked up as we speak.
- close_secure_cell == "procurement":
    Director Magnus Netherton: Nightshade's channel paid out at five. The Initiative's procurement desk is in custody.
- close_secure_cell == "torres":
    Director Magnus Netherton: Torres's channel paid out at five. Two of the Recruiter's placements are in custody.
- close_secure_cell == "crypto":
    Director Magnus Netherton: The HashChain tags led us to the Crypto Anarchists' reserve. It was frozen at five.
- close_secure_cell == "cm":
    Director Magnus Netherton: The Critical Mass watch paid out at five. What is left of them is being picked up.
- else:
    Director Magnus Netherton: The order book's largest buyer was picked up at five.
}
->->

// Disclosed: the first two operations on MC §6.5's list go dark, each with
// its own fixed line (the same test order as the core's database knot).
=== function op_live(k) ===
// R4 m23: the one test for which operations go dark. The same function sits in m10_tesseract.ink
// (database_ops), so the core's list and the six o'clock count cannot disagree. Keep the two copies identical.
{
- k == "sterling":
    ~ return m03_victoria_fate == "recruited" and (victoria_gallery == "confronted" or victoria_gallery == "refused" or (victoria_gallery == "trusted" and (head_start_killed == "zero_day" or victoria_sold)))
- k == "nightshade":
    ~ return m08_nightshade_triple_agent and not m09_nightshade_shown_file
- k == "torres":
    ~ return m05_final_choice == "turn_double_agent"
- k == "hashchain":
    ~ return m06_monitoring_enabled
- k == "cm":
    ~ return m09_completed and not m09_albion_notified
}
~ return false

=== dark_ops ===
~ temp n = 0
{ op_live("sterling"):
    ~ n = n + 1
    Director Magnus Netherton: Sterling's line went dead.
}
{ n < 2 and op_live("nightshade"):
    ~ n = n + 1
    Director Magnus Netherton: Nightshade has been moved. I cannot reach him.
}
{ n < 2 and op_live("torres"):
    ~ n = n + 1
    Director Magnus Netherton: Torres stopped sending.
}
{ n < 2 and op_live("hashchain"):
    ~ n = n + 1
    Director Magnus Netherton: The HashChain tags dropped.
}
{ n < 2 and op_live("cm"):
    ~ n = n + 1
    Director Magnus Netherton: The Critical Mass watch went blind.
}
{ n < 2:
    ~ n = n + 1
    Director Magnus Netherton: The order-book watch went quiet when the vendor notices went out.
}
{ n < 2:
    Director Magnus Netherton: Our tap on Zero Day's brokers dropped.
}
->->

// Arrest and surrender: the van (FA §4.6 table). Lethal goes straight on.
=== van ===
{ ending != "arrest" and ending != "surrender":
    -> the_rest
}
Narrator: A police van idles by the gate. Tesseract sits in the back, his hands in his lap.
{ ending == "arrest":
    Narrator: He nods to HaX through the window.
    agent_0x99: You'll want a lawyer, Adrian. Get a good one. I'm testifying.
- else:
    Narrator: HaX climbs into the back of the van and sits with him for a minute. Nobody hears what they say.
}
+ [(Go to the van window.)]
+ [(Stay where you are.)]
-
-> van_window

=== van_window ===
~ six_at = "van"
Dr Adrian Tesseract: I wrote the Albion notice, Magnus. Nine years ago.
Director Magnus Netherton: I know. It gets one line in my report.
{ nightshade_taken_in:
    Narrator: Nightshade stops at the van window on his way past.
    Agent 0x47 'Nightshade': You wrote me as a line item.
    Dr Adrian Tesseract: You were a good one.
}
{ ending == "arrest":
    Director Magnus Netherton: A trial. He will make speeches. Let him.
    Director Magnus Netherton: He is in a van. His cells are still out there.
- else:
    Director Magnus Netherton: There will be no trial.
    Director Magnus Netherton: He gave us his couriers. We picked them up at half five, and their quartermaster with them.
}
-> the_rest

// HaX: the forty-seven (kept or denied), then the promise from Helena, then
// her last word by ending (FA §4.6 table). The screen reaches six as it lands.
=== the_rest ===
-> season

=== rest_after ===
{
- wren_at_core and not sleeper_caught and not six_k:
    agent_0x99: Command matched her to the cloner paperwork afterwards.
- sleeper_caught and not six_k and m09_recruiter_offer == "double_crossed":
    agent_0x99: She never reached the key. We had her at the core.
- sleeper_caught and not six_k:
    agent_0x99: You named her before she reached the key. That was you, not Command.
- kowalczyk_ko and not sleeper_caught:
    agent_0x99: Kowalczyk's awake in the second van. She hasn't asked who put her there.
}
{
- m09_recruiter_secret == "kept":
    -> fortyseven_kept
- m09_recruiter_secret == "denied":
    -> fortyseven_denied
}
-> rest_offer

=== rest_offer ===
{ ending == "arrest":
    Narrator: The van pulls out through the gate.
    {
    - m09_hax_confession_answer == "afterwards":
        agent_0x99: It's afterwards.
    - m09_completed or hax_rest_promised:
        agent_0x99: Nearly six. I owe you the rest.
    }
}
+ { ending == "arrest" and (m09_completed or hax_rest_promised) } [Go on, then.]
+ { ending != "arrest" and (m09_completed or hax_rest_promised) } [You said you'd tell me the rest.]
+ [(Stand with her.)]
-
// R2-M4: m09's Reading, shown to her in Helena.
{ m09_completed and m09_reading_told_hax:
    agent_0x99: You showed me what he wrote about you in Helena. So you get this.
}
agent_0x99: The night he left, he asked me to go with him.
Narrator: On the table, the screen turns over to six. Nothing happens.
{
- ending == "arrest":
    #set_global:six_done:true
    #set_global:closing_done:true
    agent_0x99: I said no. It took me till morning.
- ending == "surrender":
    agent_0x99: I said no. It took me till morning.
    #set_global:six_done:true
    #set_global:closing_done:true
    agent_0x99: He asked who taught you. I said I did.
- else:
    agent_0x99: I said no. It took me till morning.
    #set_global:six_done:true
    #set_global:closing_done:true
    agent_0x99: There'll be a board. I'll be sitting next to you.
}
~ six_quiet = true
#exit_conversation
-> finished

// A fixed beat before the rest, outside the walkabout (D-07); harder on denied.
=== fortyseven_kept ===
agent_0x99: Now. The Recruiter's list. Tell me properly, and then it's done.
+ [(Tell her properly.)]
    -> fortyseven_told

=== fortyseven_denied ===
agent_0x99: The Recruiter's list. You told me she was fishing. Now tell me what she actually said.
+ [(Tell her the truth.)]
    -> fortyseven_told

=== fortyseven_told ===
~ six_at = "told"
{
- m09_recruiter_secret == "kept":
    Narrator: You tell her all of it. She doesn't interrupt.
- else:
    Narrator: You tell her. She doesn't look at you until you've finished.
    agent_0x99: Don't do that to me again.
}
-> rest_offer

// Scorched Earth: the suspension and the wipe's gain end this scene; the
// hearing tells the rest and closes the night (OT §4.7).
// R4-m4: his answer to "And the database?" comes first, before the season's
// menu. R4-m5: "not the buyers" only when nothing went out at four.
=== scorched_close ===
{ head_start_out == "none":
    Director Magnus Netherton: Nobody holds the map now. Not him, not the buyers, not whoever sits in my chair next.
- else:
    Director Magnus Netherton: Nobody holds the whole map now. Not him, and not whoever sits in my chair next.
}
-> season

=== scorched_after ===
Director Magnus Netherton: Agent 0x00. As of now you are suspended, pending a hearing.
+ [Understood, sir.]
+ [(Say nothing.)]
-
#set_global:six_done:true
Director Magnus Netherton: I wanted to do the same. That is why you are suspended and I am not.
~ six_quiet = true
#exit_conversation
-> finished

// MC §8.3: no walkabout, no rest, no HaX in person. The screen's story is read
// in the scene by Narrator[none] lines (alignment A2, user ruling).
=== executed ===
Narrator: The forward post at six. The screen on the table isn't showing the clock any more.
Director Magnus Netherton: I will not put my name under this one. You will be held until the board sits.
// Alignment A2 (ruling D2): the screen inside the scene, as on-screen text
// (user ruling: Narrator[none] lines describing the screen; no engine change).
+ [(Look at the screen.)]
-
-> executed_screen

=== executed_screen ===
~ six_at = "screen"
Narrator[none]: The screen reads: Social Fabric, live. SAFETYNET agent shoots unarmed man in Montana bunker. Under it, your photo.
Narrator[none]: One paragraph: a SAFETYNET agent shot a man in a converted Cold War bunker in Montana tonight. He was not moving. His hands were empty, and in plain sight.
+ [(Say nothing.)]
+ [Sir...]
    Director Magnus Netherton: Not now.
-
-> executed_numbers

=== executed_numbers ===
~ six_at = "exec_numbers"
-> numbers_core ->
-> numbers_more ->
+ [(Say nothing.)]
-
-> database_beat

=== executed_close ===
Director Magnus Netherton: Take 0x00 to the second van. Nobody talks to them before the hearing.
// Alignment A2: HaX's later message inside the scene. Cut (alignment R3-m3/m4): the closing scene carries it (T-56 deleted).
// R2-m9, R3-m5: Ghost's and the Recruiter's last words, accounted for and left unread.
{ m09_recruiter_offer == "double_crossed":
    Narrator: In the van, your phone lights three times. Two numbers with no name, which you don't open. Then HaX.
- else:
    Narrator: In the van, your phone lights twice. A number with no name, which you don't open. Then HaX.
}
// R5 m11: "Ask me at six" is a cost of the shot on this ending.
{ hax_rest_promised:
    Narrator: 'I was going to tell you the rest. Not now.'
}
#set_global:six_done:true
#set_global:closing_done:true
Narrator: 'I'll be at the board. I don't know what I'll say.'
~ six_quiet = true
#exit_conversation
-> finished

// Join never comes here; a stray open exits at once.
=== exit_only ===
~ six_quiet = true
#exit_conversation
-> finished

// Resting point. The closing mappings carry !closing_done, so a reopen is a
// stray: it says nothing and exits.
=== finished ===
{ six_quiet:
    ~ six_quiet = false
- else:
    -> exit_only
}
+ [(Leave it.)]
    -> exit_only

// Alignment A5 (ruling D1 c): the one line on the player's side that adds the
// season up (season_line() picks it), then Helena's memo answer (m09 A1).
// Nothing on a cold start. Before "the rest", and before the suspension.
=== season ===
~ temp key = season_line()
{ key == "" and not (m09_completed and m09_memo_stance != ""):
    { database_outcome == "both_wiped":
        -> scorched_after
    }
    -> rest_after
}
// R2-m12: a breath before he adds it up, so he never runs five lines.
+ [Sir?]
+ [(Wait.)]
-
-> season_said

=== season_said ===
~ six_at = "season"
~ temp key = season_line()
{
- key == "albion_full":
    Director Magnus Netherton: You told Albion's public the truth. That is why the Council let me run this raid at all.
- key == "albion_half":
    Director Magnus Netherton: Albion's half-truth bought us a quiet year. Tonight we spent it.
- key == "albion_quiet":
    Director Magnus Netherton: We buried Albion. Tonight I signed for every line we left out.
// R3-M1: true on every database outcome.
- key == "stcath_exposed" and database_outcome == "secured":
    Director Magnus Netherton: Forty hospitals patched after St. Catherine's. The pumps on his list were not among them. They are still not. That was my signature too.
- key == "stcath_exposed" and database_outcome == "both_wiped":
    Director Magnus Netherton: Forty hospitals patched after St. Catherine's. The pumps on his list were not among them. They will not be now.
- key == "stcath_exposed":
    Director Magnus Netherton: Forty hospitals patched after St. Catherine's. The pumps on his list were not among them. They will be now.
- key == "stcath_bed4":
    Director Magnus Netherton: You kept a man breathing by hand at St. Catherine's. Tonight was the same work, longer.
- key == "austin_covered":
    Director Magnus Netherton: You covered Austin when the numbers said otherwise. You did the same tonight.
- key == "austin_uncovered":
    Director Magnus Netherton: Eleven counties have dropped calls since Austin. Tonight is the first night I can tell them why.
- key == "denver":
    Director Magnus Netherton: In Denver you held the team in the air all night. Tonight you went in.
- key == "mole":
    Director Magnus Netherton: You caught one of ours at his own desk. Tonight you walked through Tesseract's door and came back.
- key == "first_week_button":
    Director Magnus Netherton: Your first week, you took your hand off a button. Tonight you did it again.
- key == "first_week":
    Director Magnus Netherton: I signed your first field report. I have signed for every one since.
}
{ m09_completed:
    {
    - m09_memo_stance == "yes_albion":
        Director Magnus Netherton: You told me he was right about Albion. He was. It never made him right about anything else.
    - m09_memo_stance == "no":
        Director Magnus Netherton: You told me he was wrong about all of it. I put that answer under my signature tonight.
    }
}
{ database_outcome == "both_wiped":
    -> scorched_after
}
-> rest_after
