// Ingrid Solheim: the Skerry's mate, at the Orme's wheel. Clipped, a sailor's short orders, no small talk.
// Same words whoever is dealt.
// Quest: a relic from the deal (pq_solheim_wants, set by #quest_ask:solheim), plus the favour (FB4): tell the captain
// she can keep the watch alone. Her thank-you is the spare Wi-Fi point (the Hacker: her thermos).
// Clue questions go through "Ask about..." (#ask_about); the engine answers them.

// Story mark: the bridge PC left signed in (written by the server)
VAR tc_mark_solheim = false

// Relic quest: the clue id she asks for (server). The engine sets pq_solheim_ready while the player holds it.
VAR pq_solheim_wants = ""

// Server and engine globals
VAR pq_solheim_taken = false
VAR pq_solheim_handed = false
VAR pq_solheim_revealed = false
VAR pq_solheim_helped = false
VAR pq_solheim_lost = false
VAR pq_solheim_beaten = false
VAR pq_solheim_wronged = false
VAR pq_solheim_ready = false
VAR pq_solheim_early = false
VAR pq_solheim_refused = ""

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
// Favour (FB4): tell the captain Ingrid can keep the watch alone. yes/no is the player's answer; done is set by the
// captain's ink when she goes below. The Hacker already holds a Wi-Fi point, so gets the thermos instead.
VAR solheim_doing_yes = false
VAR solheim_doing_no = false
VAR solheim_doing_done = false
VAR r_role_technician = false
// Synced scenario global: set by whoever gives the player a capture log first (Jun or Ingrid), so nobody holds two.
VAR r_log_given = false

=== function solheim_done() ===
~ return pq_solheim_beaten or pq_solheim_wronged or pq_solheim_revealed

// The relic slot is on offer: not settled, not fought, not handed, and the finale not started.
=== function relic_open() ===
~ return not solheim_done() and not pq_solheim_lost and not pq_finale and not pq_solheim_handed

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

// Six at most, in order: Ask about, the relic slot (ask, then the hand-in while the relic is held; two while her
// ask is unanswered), the story mark (greyed until found), the job and the log check (once each), the exit. The Con
// Artist's login ask shows only once the job is heard, so it takes the job's place.
// #quest_ask and #quest wait for the server, so each ends a spoken line.
= topics
+ {not solheim_done()} [Ask about... #kind:ask #ask_about] -> hub.topics
+ {pq_solheim_handed and solheim_doing_done and not solheim_gift_taken and not pq_solheim_beaten and not pq_solheim_wronged} [You had something to give me? #kind:help]
    -> solheim_gift ->
    -> topics
+ {relic_open() and pq_solheim_wants == ""} [Anything I can find for you? #kind:help] -> ask_relic
+ {relic_open() and pq_solheim_wants != "" and not pq_solheim_ready and (solheim_doing_yes or solheim_doing_no or solheim_doing_done)} [Where should I look for it? #kind:ask]
    -> where ->
    -> topics
// A chat closed before the favour was answered: the two answers wait here.
+ {relic_open() and pq_solheim_wants != "" and not solheim_doing_yes and not solheim_doing_no} [I'll tell the captain you can hold the watch. #kind:help] -> doing_yes
+ {relic_open() and pq_solheim_wants != "" and not solheim_doing_yes and not solheim_doing_no} [The captain should stay up. Sorry. #kind:say] -> doing_no
// After a no, until the hand-in: one way to change their mind.
+ {relic_open() and pq_solheim_wants != "" and solheim_doing_no and not solheim_doing_done} [I'll tell the captain you can hold the watch. #kind:help] -> change_mind
+ {pq_solheim_ready and pq_solheim_wants == "key_bells" and relic_open()} [Here's the bell from a drowned chapel. #kind:show] -> hand_in
+ {pq_solheim_ready and pq_solheim_wants == "key_towns" and relic_open()} [Here's the print of a drowned town. #kind:show] -> hand_in
+ {pq_solheim_ready and pq_solheim_wants == "int_diving" and relic_open()} [Here's the old brass diving helmet. #kind:show] -> hand_in
+ {pq_solheim_ready and pq_solheim_wants == "int_songs" and relic_open()} [Here's the old concertina. #kind:show] -> hand_in
+ {pq_solheim_ready and pq_solheim_wants == "int_finds" and relic_open()} [Here's the clay jar off the seabed. #kind:show] -> hand_in
+ {pq_solheim_ready and pq_solheim_wants == "int_bottles" and relic_open()} [Here's the ship in a bottle. #kind:show] -> hand_in
+ {pq_solheim_ready and pq_solheim_wants == "int_lighthouses" and relic_open()} [Here's the little lighthouse model. #kind:show] -> hand_in
+ {pq_solheim_ready and pq_solheim_wants == "int_charts" and relic_open()} [Here's the old chart of these waters. #kind:show] -> hand_in
+ {not solheim_done()} [{tc_mark_solheim: About the bridge PC|About something you found} #kind:show #needs:tc_mark_solheim] -> mark_talk
// The job waits only when it would make seven: the log check showing beside two favour choices (her ask still
// unanswered, or the change of mind). The login ask waits whenever the log check shows.
* {not solheim_done() and not solheim_job_heard and not (r_bridge_pc_bugged and not r_bridge_pc_captured and not pq_solheim_lost and relic_open() and pq_solheim_wants != "" and not solheim_doing_yes and not (solheim_doing_no and solheim_doing_done))} [What happened on the Skerry? #kind:ask] -> job
* {r_role_con_artist and not (r_bridge_pc_bugged and not r_bridge_pc_captured) and solheim_job_heard and not solheim_gift_taken and not solheim_reward_told and not solheim_done() and not pq_solheim_lost and not pq_finale} [The captain wants me on the bridge computer. I need your watch login. #kind:trick] -> con_login
* {r_bridge_pc_bugged and not r_bridge_pc_captured and not solheim_done() and not pq_solheim_lost} [Could you sign in on the bridge PC and check the log for me? #kind:trick] -> check_log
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

// Start screens: the Con Artist borrows the captain's authority. FB4: the login is no longer her thank-you, so this
// leaves the favour's gift in place.
=== con_login ===
Ingrid Solheim: Captain's orders. Fine. #give_item:notes:solheim_watch_login
Ingrid Solheim: Sign out when you're done.
-> hub.topics

// The story mark (unlocked workstation). True whatever her role.
=== mark_talk ===
Ingrid Solheim: The bridge PC. Go on.
+ [You left it signed in when you went off watch. #kind:show]
- Ingrid Solheim: The next watch only signs straight back in. Saves a minute.
+ [Anyone passing the bridge could use it as you. #kind:say]
- Ingrid Solheim: And it would all go down under my name. Fair point.
-> hub.topics

// Relic quest: what she asks for. The server picks it on #quest_ask and writes pq_solheim_wants.
=== ask_relic ===
Ingrid Solheim: Let me think. #quest_ask:solheim
{
- pq_solheim_wants == "key_bells": Ingrid Solheim: I would like the bell from a drowned chapel, if you find it.
- pq_solheim_wants == "key_towns": Ingrid Solheim: I would like the print of a drowned town, if you find it.
- pq_solheim_wants == "int_diving": Ingrid Solheim: Find me the old brass diving helmet, please.
- pq_solheim_wants == "int_songs": Ingrid Solheim: I want the old concertina, if it turns up.
- pq_solheim_wants == "int_finds": Ingrid Solheim: There is a clay jar off the seabed I would like.
- pq_solheim_wants == "int_bottles": Ingrid Solheim: Bring me the ship in a bottle when you see it.
- pq_solheim_wants == "int_lighthouses": Ingrid Solheim: Keep an eye out for the little lighthouse model for me.
- pq_solheim_wants == "int_charts": Ingrid Solheim: I am after the old chart of these waters.
- else:
    Ingrid Solheim: Nothing. I'm still on watch.
    -> hub.topics
}
-> doing_ask

// Favour (FB4): the doing, the reward and the stand-in, then the player's own thought, then the answer. Same words
// whoever is dealt.
=== doing_ask ===
Ingrid Solheim: One more thing. The captain's been up two nights. Tell her I'm fit to keep the watch alone, so she'll go and sleep.
Ingrid Solheim: Bring me that as well and it'll live up here, by the wheel.
Ingrid Solheim: You can have the bridge's spare Wi-Fi point and its capture log. Got a Wi-Fi point already? Then take my thermos. It'll set you up if you're hurt.
-> doing_choice

=== doing_choice ===
If Ingrid's one of them, that goes on the wheel and the Orme can't leave the basin. And I'll have sent the captain to bed. #speaker:player
-> answers
= answers
* {not pq_solheim_ready and not where} [Where should I look for it? #kind:ask]
    -> where ->
    -> answers
+ [I'll tell the captain you can hold the watch. #kind:help] -> doing_yes
+ [The captain should stay up. Sorry. #kind:say] -> doing_no

// Where the thing was last seen: the room only, the same sentence from all five. Sets nothing.
=== where ===
{
- pq_solheim_wants == "key_bells": Ingrid Solheim: Try the captain's cabin. That's where I last saw it.
- pq_solheim_wants == "key_towns": Ingrid Solheim: Try the engine room. That's where I last saw it.
- pq_solheim_wants == "int_diving": Ingrid Solheim: Look on the open deck. That's where I last saw it.
- pq_solheim_wants == "int_songs": Ingrid Solheim: Try the mess. That's where I last saw it.
- pq_solheim_wants == "int_finds": Ingrid Solheim: Try down in the basin. That's where I last saw it.
- pq_solheim_wants == "int_bottles": Ingrid Solheim: Try the captain's cabin. That's where I last saw it.
- pq_solheim_wants == "int_lighthouses": Ingrid Solheim: Try the lab hut. That's where I last saw it.
- pq_solheim_wants == "int_charts": Ingrid Solheim: Try the bridge. That's where I last saw it.
}
->->

=== doing_yes ===
#set_global:solheim_doing_yes:true
~ solheim_doing_yes = true
Ingrid Solheim: Good. She won't listen if it comes from me. #unlock_task:r_favour_solheim
-> hub.topics

=== change_mind ===
#set_global:solheim_doing_no:false
~ solheim_doing_no = false
-> doing_yes

// A yes they can't or won't carry out: take it back and hand over with no gift.
=== doing_stuck ===
+ [I'll come back when it's done. #kind:say] -> hub.topics
+ [I can't get to the captain. Take it anyway. #kind:say] -> take_anyway

=== take_anyway ===
#set_global:solheim_doing_yes:false
#set_global:solheim_doing_no:true
~ solheim_doing_yes = false
~ solheim_doing_no = true
-> hand_in

=== doing_no ===
#set_global:solheim_doing_no:true
~ solheim_doing_no = true
Ingrid Solheim: You said no to telling the captain. Fine. Just the keepsake, then, if you come across it.
-> hub.topics

// The hand-over. The engine's popup is the only warning. Thanks and gift are the same whatever her role.
// FB4: the doing comes first; a player who never answered the favour answers it here.
=== hand_in ===
{
- not solheim_doing_yes and not solheim_doing_no:
    -> doing_choice
- solheim_doing_yes and not solheim_doing_done:
    Ingrid Solheim: Tell the captain first. Then I'll take it.
    -> doing_stuck
}
Ingrid Solheim: Let me see. #quest:solheim
{
- pq_solheim_refused == "finale":
    Ingrid Solheim: Too late. The muster's called.
- pq_solheim_refused == "accused":
    Ingrid Solheim: You came at me. Keep it.
- pq_solheim_handed:
    -> speech
- pq_solheim_refused == "kept":
    Ingrid Solheim: Suit yourself. Bring it when you're ready.
- else:
    Narrator: The hand-over didn't go through. Try again in a moment.
}
-> hub.topics

// The hand-in speech: the gift first (only once the doing is done), then the thanks and the rest. Each mark is set with
// the line it belongs to, so a chat closed part way through plays the rest once on the next talk (hub top), with no
// second thank-you or gift.
=== speech ===
{ solheim_doing_done and not solheim_gift_taken:
    -> solheim_gift ->
}
{ not solheim_reward_told:
    ~ solheim_reward_told = true
    {
    - pq_solheim_wants == "key_bells": Ingrid Solheim: Thank you for the chapel bell, that is kind.
    - pq_solheim_wants == "key_towns": Ingrid Solheim: Thank you for the print, I will keep it safe.
    - pq_solheim_wants == "int_diving": Ingrid Solheim: Thank you for the diving helmet, I am grateful.
    - pq_solheim_wants == "int_songs": Ingrid Solheim: Thank you for the concertina.
    - pq_solheim_wants == "int_finds": Ingrid Solheim: The clay jar is exactly right, thank you.
    - pq_solheim_wants == "int_bottles": Ingrid Solheim: Thank you for the ship in a bottle.
    - pq_solheim_wants == "int_lighthouses": Ingrid Solheim: Thank you for the lighthouse model.
    - pq_solheim_wants == "int_charts": Ingrid Solheim: The old chart, thank you, I am grateful.
    }
}
-> errand_done

// The rest of the speech. The told mark is set with the last line.
=== errand_done ===
{ pq_solheim_helped:
    { solheim_doing_done:
        Ingrid Solheim: You sent the captain to bed. Nobody's watching this wheel but me.
    - else:
        Ingrid Solheim: You kept the captain up. She can sit in her cabin all night. The wheel won't turn for her.
    }
    Narrator: Ingrid lashes it to the wheel and pulls the knot tight.
    Ingrid Solheim: With that on the wheel, the Orme can't leave the basin. Tonight she stays where she's put.
    ~ solheim_told = true
    Ingrid Solheim: I'll be at the top of the Door steps when he wakes. Don't follow me.
- else:
    Ingrid Solheim: I said I'd keep it by the wheel. I've changed my mind. It stays in my pocket till we're home.
    { solheim_doing_done:
        Ingrid Solheim: Nobody ties anything to that wheel tonight.
        ~ solheim_told = true
        Ingrid Solheim: I'll wake the captain at four. Two of us on the bridge tonight.
    - else:
        ~ solheim_told = true
        Ingrid Solheim: Nobody ties anything to that wheel tonight.
    }
}
-> hub.topics

// FB4 gift: the spare Wi-Fi point, or the thermos for the Hacker, who already holds one.
// Each "given" mark comes straight before its give line, with nothing spoken between: ink sets it in the same step that
// delivers the line and its tags, so a chat closed on the line before still gives it, and a reopened chat never repeats it.
=== solheim_gift ===
{ r_role_technician:
    ~ solheim_gift_taken = true
    Ingrid Solheim: You've a Wi-Fi point, so have my coffee. Drink it if you get hurt. #give_item:coffee_thermos1:solheim_thermos #unlock_task:r_favour_solheim #complete_task:r_favour_solheim
- else:
    // FL6 A2: no second log. If nobody has given the player a log yet (r_log_given), the first line gives both and the
    // log line follows as words only; if Jun gave one first, the first line gives the box alone.
    ~ solheim_gift_taken = true
    { not r_log_given:
        #set_global:r_log_given:true
        ~ r_log_given = true
        Ingrid Solheim: Here's the spare Wi-Fi point. Set it up anywhere. #give_item:rogue_ap:kit_rogue_ap #give_item:capture_log:capture_log #unlock_task:r_favour_solheim #complete_task:r_favour_solheim
        Ingrid Solheim: And the log that goes with it. Anyone it catches shows up in there.
    - else:
        Ingrid Solheim: Here's the spare Wi-Fi point. Set it up anywhere. #give_item:rogue_ap:kit_rogue_ap #unlock_task:r_favour_solheim #complete_task:r_favour_solheim
    }
}
->->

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
