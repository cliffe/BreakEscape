// Ingrid Solheim: the Skerry's mate, at the Orme's wheel. Clipped, a sailor's short orders, no small talk.
// Same words whoever is dealt.
// Quest: talk the captain into sleeping so Ingrid keeps the watch alone. Her thank-you is the spare Wi-Fi point (the
// Hacker: her thermos). Favour: bring her the keepsake dealt to her (fav_solheim_wants) for a mug of cocoa.
// Clue questions go through "Ask about..." (#ask_about); the engine answers them.

// Story mark: the bridge PC left signed in (written by the server)
VAR tc_mark_solheim = false

// Server and engine globals
VAR pq_solheim_taken = false
VAR pq_solheim_handed = false
VAR pq_solheim_revealed = false
VAR pq_solheim_seen = false
VAR pq_solheim_helped = false
VAR pq_solheim_lost = false
VAR pq_solheim_beaten = false
VAR pq_solheim_wronged = false
VAR pq_solheim_early = false
VAR pq_solheim_refused = ""
VAR fav_solheim_taken = false
VAR fav_solheim_wants = ""
VAR fav_solheim_ready = false
VAR fav_solheim_done = false
VAR fav_solheim_refused = ""

// Story state
VAR solheim_met = false
VAR solheim_job_heard = false
VAR solheim_beaten_seen = false
VAR solheim_wronged_seen = false
VAR solheim_found_seen = false
VAR back = 0      // 0 nothing; 2 next visit opens with a return line (friendly goodbyes only)
VAR solheim_lost_seen = false
VAR pq_finale = false
// A chat closed mid-thanks keeps the thank-you: a hub choice stays until it is taken.
VAR solheim_reward_told = false
VAR solheim_gift_taken = false
// The hand-in speech reached its last line.
VAR solheim_told = false
// Kits: scenario globals for the technician's keylogger on the bridge PC (KITS_PATTERN s5).
VAR r_bridge_pc_bugged = false
VAR r_bridge_pc_captured = false // Synced scenario global (also set when she unlocks her screen with the keylogger on)
// Start screens: the Con Artist's borrowed-authority ask for the watch login (con_login).
VAR r_role_con_artist = false
// The quest: yes/no is the player's answer; done is set by the captain's ink when she goes below. The Hacker already
// holds a Wi-Fi point, so gets the thermos instead.
VAR solheim_doing_yes = false
VAR solheim_doing_no = false
VAR solheim_doing_done = false
VAR r_role_technician = false
// Synced scenario global: set by whoever gives the player a capture log first (Jun or Ingrid), so nobody holds two.
VAR r_log_given = false
// Con and rapport (CONTRACT s12): server-written, true only while on offer and not yet used.
VAR con_solheim = false
VAR rap_solheim = false
// Set with each once-only exchange, so the next optional choice takes its place.
VAR solheim_rapport_said = false
VAR solheim_con_said = false
VAR solheim_login_asked = false

=== function solheim_done() ===
~ return pq_solheim_beaten or pq_solheim_wronged or pq_solheim_revealed

// Optional choices, shown one at a time in this order so the hub stays at six: rapport, job, login ask, con (so
// nobody needs the con to hear the backstory).
// While the log check is waiting only the job shows (the greyed mark and, once the mark is found, the favour wait).
=== function check_waiting() ===
~ return r_bridge_pc_bugged and not r_bridge_pc_captured and not solheim_done() and not pq_solheim_lost

=== function rapport_up() ===
~ return rap_solheim and not solheim_rapport_said and not solheim_done() and not pq_solheim_lost and not pq_finale

=== function con_up() ===
~ return con_solheim and not solheim_con_said and not solheim_done() and not pq_solheim_lost and not pq_finale

=== function login_up() ===
~ return r_role_con_artist and solheim_job_heard and not solheim_login_asked and not solheim_gift_taken and not solheim_reward_told and not solheim_done() and not pq_solheim_lost and not pq_finale

// The quest is on offer: not settled, not fought, not handed, and the finale not started.
=== function quest_open() ===
~ return not solheim_done() and not pq_solheim_lost and not pq_finale and not pq_solheim_handed

// With the log check waiting, the job unheard and the mark found there would be seven choices: the favour waits.
=== function favour_open() ===
~ return not (check_waiting() and tc_mark_solheim and not solheim_job_heard) and not pq_solheim_beaten and not pq_solheim_wronged and not pq_solheim_revealed and not pq_solheim_lost and not pq_finale and not fav_solheim_done

=== start ===
{ solheim_met or solheim_done(): -> hub }
~ solheim_met = true
{ pq_solheim_lost: -> hub }
Ingrid Solheim: Ingrid Solheim. I steered the Skerry. Now I steer for your captain. Be quick.
-> hub.topics

=== hub ===
{ pq_solheim_beaten and not solheim_beaten_seen: -> after_beaten }
{ pq_solheim_wronged and not solheim_wronged_seen: -> after_wronged }
// A hand-in speech closed before its last line: the rest plays once on the next talk.
{ pq_solheim_handed and not solheim_told and not pq_solheim_beaten and not pq_solheim_wronged: -> speech }
// Topics return to hub.topics, so this top runs once per visit and always says one line: a reopened talk never
// shows the last answer again. Done or fought: one cold line, never a return line.
{
- solheim_done():
    ~ back = 0
    {
    - pq_solheim_beaten:
        Ingrid Solheim: Nothing more. Go and steer it yourself.
    - pq_solheim_wronged:
        Ingrid Solheim: I'm not talking to you.
    - else:
        Ingrid Solheim: I'm off watch. Find someone else.
    }
- pq_solheim_lost and not solheim_lost_seen:
    ~ back = 0
    ~ solheim_lost_seen = true
    Ingrid Solheim: You came at me. I won't take anything from you now.
- pq_solheim_lost:
    ~ back = 0
    Ingrid Solheim: What now?
- back == 1:
    ~ back = 2
- else:
    ~ back = 0
    Ingrid Solheim: {&Say what you need.|Quick. I've a watch to keep.|You again. Be brief.}
}
-> topics

// Ask about, the quest, the favour, the story mark (greyed until found), one optional choice (once each: rapport,
// job, login ask, then con), the log check, the exit. The Con Artist's login ask needs the job heard.
// #quest, #favour_ask and #favour wait for the server, so each ends a spoken line.
= topics
+ {not solheim_done()} [Ask about... #kind:ask #ask_about] -> hub.topics
+ {pq_solheim_handed and not solheim_gift_taken and not pq_solheim_beaten and not pq_solheim_wronged} [You had something to give me? #kind:help]
    -> solheim_gift ->
    -> topics
+ {quest_open() and not solheim_doing_yes} [Got a job that needs doing? #kind:quest] -> ask_quest
+ {quest_open() and solheim_doing_yes and solheim_doing_done} [The captain's gone to sleep. #kind:quest] -> hand_in
+ {favour_open() and not fav_solheim_taken} [Can I do you a favour? #kind:favour] -> ask_favour
+ {favour_open() and fav_solheim_taken and not fav_solheim_ready} [Where should I look for your keepsake? #kind:ask]
    -> where ->
    -> topics
+ {favour_open() and fav_solheim_ready and fav_solheim_wants == "key_bells"} [Here's the bell from a drowned chapel. #kind:favour] -> give_favour
+ {favour_open() and fav_solheim_ready and fav_solheim_wants == "key_towns"} [Here's the print of a drowned town. #kind:favour] -> give_favour
+ {favour_open() and fav_solheim_ready and fav_solheim_wants == "int_diving"} [Here's the old brass diving helmet. #kind:favour] -> give_favour
+ {favour_open() and fav_solheim_ready and fav_solheim_wants == "int_songs"} [Here's the old concertina. #kind:favour] -> give_favour
+ {favour_open() and fav_solheim_ready and fav_solheim_wants == "int_finds"} [Here's the clay jar off the seabed. #kind:favour] -> give_favour
+ {favour_open() and fav_solheim_ready and fav_solheim_wants == "int_bottles"} [Here's the ship in a bottle. #kind:favour] -> give_favour
+ {favour_open() and fav_solheim_ready and fav_solheim_wants == "int_lighthouses"} [Here's the little lighthouse model. #kind:favour] -> give_favour
+ {favour_open() and fav_solheim_ready and fav_solheim_wants == "int_charts"} [Here's the old chart of these waters. #kind:favour] -> give_favour
// The greyed placeholder also steps aside for the log check.
+ {not solheim_done() and (tc_mark_solheim or not check_waiting())} [{tc_mark_solheim: About the bridge PC|About something you found} #kind:show #needs:tc_mark_solheim] -> mark_talk
* {not solheim_done() and not solheim_job_heard and (check_waiting() or not rapport_up())} [What happened on the Skerry? #kind:ask] -> job
* {login_up() and not check_waiting() and not rapport_up()} [The captain wants me on the bridge computer. I need your watch login. #kind:trick] -> con_login
* {check_waiting()} [Could you sign in on the bridge PC and check the log for me? #kind:trick] -> check_log
* {con_up() and not check_waiting() and not rapport_up() and solheim_job_heard and not login_up()} [Kit says you're the best hand at the wheel he's sailed with. #kind:con] -> say_con
* {rapport_up() and not check_waiting()} [Saw your post about the watch log. Not many captains read it. #kind:rapport] -> say_rapport
+ [I'll leave you to it. #kind:leave]
    {
    - solheim_done():
        Ingrid Solheim: Go. #exit_conversation
        -> hub.topics
    - pq_solheim_lost:
        #exit_conversation
        -> hub.topics
    - else:
        ~ back = 2
        Ingrid Solheim: Shut the door behind you. The wind gets in. #exit_conversation
        -> hub
    }

=== job ===
~ solheim_job_heard = true
Ingrid Solheim: I had the watch when she was lifted. The depth alarm never went off, and I didn't look at the screen.
Ingrid Solheim: That's on me. So I steer this one and I watch every number.
Ingrid Solheim: I still take a turn on deck for air now and then. Keeps me sharp.
-> hub.topics

// Kits: she types the shared login at the bridge PC; the keylogger catches it. Same words whoever is dealt.
=== check_log ===
#set_global:r_bridge_pc_captured:true
~ r_bridge_pc_captured = true
// She may be off the bridge on her rounds, so the words are true wherever she's asked.
Ingrid Solheim: Fine. Ten seconds at the bridge PC.
Ingrid Solheim: Done. I signed in and read it. Nothing in that log I didn't know.
-> hub.topics

// Start screens: the Con Artist borrows the captain's authority. It leaves the quest's gift in place.
=== con_login ===
~ solheim_login_asked = true
Ingrid Solheim: Captain's orders. Fine. #give_item:notes:solheim_watch_login
Ingrid Solheim: Sign out when you're done.
-> hub.topics

// Con (CONTRACT s12): a light bluff, a friend in common (Kit the bosun). Same words whatever her role; it wins her
// over and tells nothing. Never repeats her good moment (the signed-in bridge PC).
=== say_con ===
~ solheim_con_said = true
Ingrid Solheim: Kit said that? He doesn't throw those about. #moment:solheim_con
Ingrid Solheim: Hm. All right. You'll do.
-> hub.topics

// Rapport (CONTRACT s12): common ground from her crew-page post about keeping the watch log tidy. Same words
// whatever her role.
=== say_rapport ===
~ solheim_rapport_said = true
Ingrid Solheim: So somebody reads my posts as well. #moment:solheim_rapport
Ingrid Solheim: Good to be noticed. You're welcome up here.
-> hub.topics

// The story mark (unlocked workstation). True whatever her role. A warning goes down well; blame does not.
=== mark_talk ===
Ingrid Solheim: The bridge PC. Go on.
+ [You left it signed in when you went off watch. #kind:show]
    Ingrid Solheim: The next watch only signs straight back in. Saves a minute. #moment:solheim_lapse
+ [Anyone passing the bridge could use it as you. #kind:say]
    Ingrid Solheim: And it would all go down under my name. Fair point. #moment:solheim_moment
- -> hub.topics

// The quest: what she wants, what it pays, then the answer. Same words whoever is dealt.
=== ask_quest ===
Ingrid Solheim: The captain's been up two nights. Tell her I'm fit to keep the watch alone, so she'll go and sleep.
Ingrid Solheim: You can have the bridge's spare Wi-Fi point and its capture log. Got a Wi-Fi point already? Then take my thermos.
If Ingrid's one of them, that leaves her alone with the wheel all night. And I'll have sent the captain to bed. #speaker:player
+ [I'll talk to her. #kind:quest]
    #set_global:solheim_doing_yes:true
    #set_global:solheim_doing_no:false
    #set_global:pq_solheim_taken:true
    ~ solheim_doing_yes = true
    ~ solheim_doing_no = false
    ~ pq_solheim_taken = true
    Ingrid Solheim: Good. She won't listen if it comes from me. #unlock_task:r_quest_solheim
    -> hub.topics
+ [The captain should stay up. Sorry. #kind:say]
    #set_global:solheim_doing_no:true
    ~ solheim_doing_no = true
    Ingrid Solheim: Your call. Ask me again if you change your mind.
    -> hub.topics

// The favour: optional, the same for everybody.
=== ask_favour ===
Ingrid Solheim: Let me think. #favour_ask:solheim
{
- fav_solheim_wants == "key_bells": Ingrid Solheim: I would like the bell from a drowned chapel, if you find it.
- fav_solheim_wants == "key_towns": Ingrid Solheim: I would like the print of a drowned town, if you find it.
- fav_solheim_wants == "int_diving": Ingrid Solheim: Find me the old brass diving helmet, please.
- fav_solheim_wants == "int_songs": Ingrid Solheim: I want the old concertina, if it turns up.
- fav_solheim_wants == "int_finds": Ingrid Solheim: There is a clay jar off the seabed I would like.
- fav_solheim_wants == "int_bottles": Ingrid Solheim: Bring me the ship in a bottle when you see it.
- fav_solheim_wants == "int_lighthouses": Ingrid Solheim: Keep an eye out for the little lighthouse model for me.
- fav_solheim_wants == "int_charts": Ingrid Solheim: I am after the old chart of these waters.
- else:
    Ingrid Solheim: Nothing just now.
    -> hub.topics
}
Ingrid Solheim: Bring it and I'll make you a mug of cocoa. #unlock_task:r_favour_solheim
-> hub.topics

=== give_favour ===
Ingrid Solheim: Let me see. #favour:solheim
{
- fav_solheim_done:
    Ingrid Solheim: That's kind of you. Thanks. Here's your cocoa. #complete_task:r_favour_solheim
- else:
    Narrator: That didn't go through. Try again in a moment.
}
-> hub.topics

// Where the thing was last seen: the room only. Sets nothing.
=== where ===
{
- fav_solheim_wants == "key_bells": Ingrid Solheim: Try the captain's cabin. That's where I last saw it.
- fav_solheim_wants == "key_towns": Ingrid Solheim: Try the engine room. That's where I last saw it.
- fav_solheim_wants == "int_diving": Ingrid Solheim: Look on the open deck. That's where I last saw it.
- fav_solheim_wants == "int_songs": Ingrid Solheim: Try the mess. That's where I last saw it.
- fav_solheim_wants == "int_finds": Ingrid Solheim: Try down in the basin. That's where I last saw it.
- fav_solheim_wants == "int_bottles": Ingrid Solheim: Try the captain's cabin. That's where I last saw it.
- fav_solheim_wants == "int_lighthouses": Ingrid Solheim: Try the lab hut. That's where I last saw it.
- fav_solheim_wants == "int_charts": Ingrid Solheim: Try the bridge. That's where I last saw it.
}
->->

// The hand-over. The engine's popup is the only warning. The gift is the same whatever her role.
=== hand_in ===
Ingrid Solheim: Let me see. #quest:solheim
{
- pq_solheim_refused == "finale":
    Ingrid Solheim: Too late. The muster's called.
- pq_solheim_refused == "accused":
    Ingrid Solheim: You came at me. Keep it.
- pq_solheim_handed:
    -> speech
- else:
    Narrator: The hand-over didn't go through. Try again in a moment.
}
-> hub.topics

// The hand-in speech: the gift first, then the rest. Each mark is set with the line it belongs to, so a chat closed
// part way through plays the rest once on the next talk (hub top), with no second thank-you or gift.
=== speech ===
{ not solheim_gift_taken:
    -> solheim_gift ->
}
{ not solheim_reward_told:
    ~ solheim_reward_told = true
    Ingrid Solheim: She went? Good.
}
-> errand_done

// The rest of the speech. The told mark is set with the last line.
=== errand_done ===
{ pq_solheim_helped:
    Ingrid Solheim: You sent the only other person watching to bed. Now the Orme stays where I leave her.
    ~ solheim_told = true
    Ingrid Solheim: I'll be at the top of the Door steps when he wakes. Don't follow me. #set_global:pq_solheim_seen:true
- else:
    ~ solheim_told = true
    Ingrid Solheim: I'll keep a clean watch and wake her at four. Two nights awake is how alarms get missed.
}
-> hub.topics

// Quest gift: the spare Wi-Fi point, or the thermos for the Hacker, who already holds one.
// Each "given" mark comes straight before its give line, with nothing spoken between: ink sets it in the same step that
// delivers the line and its tags, so a chat closed on the line before still gives it, and a reopened chat never repeats it.
=== solheim_gift ===
{ r_role_technician:
    ~ solheim_gift_taken = true
    Ingrid Solheim: You've a Wi-Fi point, so have my coffee. Drink it if you get hurt. #give_item:coffee_thermos1:solheim_thermos #unlock_task:r_quest_solheim #complete_task:r_quest_solheim
- else:
    // FL6 A2: no second log. If nobody has given the player a log yet (r_log_given), the first line gives both and the
    // log line follows as words only; if Jun gave one first, the first line gives the box alone.
    ~ solheim_gift_taken = true
    { not r_log_given:
        #set_global:r_log_given:true
        ~ r_log_given = true
        Ingrid Solheim: Here's the spare Wi-Fi point. Set it up anywhere. #give_item:rogue_ap:kit_rogue_ap #give_item:capture_log:capture_log #unlock_task:r_quest_solheim #complete_task:r_quest_solheim
        Ingrid Solheim: And the log that goes with it. Anyone it catches shows up in there.
    - else:
        Ingrid Solheim: Here's the spare Wi-Fi point. Set it up anywhere. #give_item:rogue_ap:kit_rogue_ap #unlock_task:r_quest_solheim #complete_task:r_quest_solheim
    }
}
->->

// A reload with the speech still pending: the scenario's quest_reveal mapping opens the chat here.
=== reveal_replay ===
{ pq_solheim_seen:
    #exit_conversation
    -> END
}
-> speech

=== after_beaten ===
~ solheim_beaten_seen = true
-> caught_speech ->
-> hub.topics

=== after_wronged ===
-> wronged_speech ->
-> hub.topics

=== wronged_speech ===
~ solheim_wronged_seen = true
Ingrid Solheim: I looked away from the screen once, on the Skerry. That doesn't make me one of them.
Ingrid Solheim: Leave me be.
->->

// Opened 3 s after she is knocked out (npc_ko mapping). Plays the beaten or wronged scene once, then closes;
// otherwise (fight not settled, or the scene already seen) one neutral narrator line, then closes.
=== ko_scene ===
{
- pq_solheim_beaten and not solheim_beaten_seen:
    ~ solheim_beaten_seen = true
    -> caught_speech ->
- pq_solheim_wronged and not solheim_wronged_seen:
    -> wronged_speech ->
- else:
    Narrator: Ingrid is out cold. #exit_conversation
    -> END
}
#exit_conversation
-> END

// Her speech once she is put down as one of them (LORE_LINES_EH04 4.1).
=== caught_speech ===
Ingrid Solheim: I brought a chain for your wheel, to lock the spokes when the Door opened.
Ingrid Solheim: Chain or no chain, it opens. I only wanted to be holding the wheel when it did.
->->
