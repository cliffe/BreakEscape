// Hamid Karimi: sculptor working his passage, on lookout on the open deck. Quiet, few words, eyes on the water.
// Same words whoever is dealt.
// Quest: light the lamp on the rail and watch the water, then tell him; his pay is Mythos tokens when the setting is
// on, ship's biscuits if not. Favour (optional): bring him the keepsake dealt to him (fav_karimi_wants) for snacks.
// Clue questions go through "Ask about..." (#ask_about); the engine answers them.

// Story mark: the ship's position he posted on a public forum (written by the server)
VAR tc_mark_karimi = false

// Server and engine globals
VAR karimi_key_given = false
VAR pq_karimi_handed = false
VAR pq_karimi_revealed = false
VAR pq_karimi_seen = false
VAR pq_karimi_helped = false
VAR pq_karimi_lost = false
VAR pq_karimi_beaten = false
VAR pq_karimi_wronged = false
VAR pq_karimi_refused = ""
VAR pq_karimi_taken = false
VAR fav_karimi_taken = false
VAR fav_karimi_wants = ""
VAR fav_karimi_ready = false
VAR fav_karimi_done = false
VAR fav_karimi_refused = ""

// Story state
VAR karimi_met = false
VAR karimi_job_heard = false
VAR karimi_beaten_seen = false
VAR karimi_wronged_seen = false
VAR karimi_told = false   // set with the last line of the hand-in speech
VAR back = 0      // 0 nothing; 2 next visit opens with a return line (friendly goodbyes only)
VAR karimi_lost_seen = false
VAR pq_finale = false
// A chat closed mid-thanks keeps the thank-you: a hub choice stays until it is taken.
VAR karimi_reward_told = false
VAR karimi_gift_taken = false
// The quest: light the lamp on the rail and watch the water a minute (he never leaves the deck).
// yes/no is the player's answer; done is set when the watch is over (only after a yes). r_favour_mythos comes from the mission's Mythos setting: it picks the pay.
VAR karimi_doing_yes = false
VAR karimi_doing_no = false
VAR karimi_doing_done = false
VAR r_favour_mythos = false
VAR karimi_back_said = false
// Con and rapport (CONTRACT s12): server-written, true only while on offer and not yet used.
VAR con_karimi = false
VAR rap_karimi = false
// Set with each once-only exchange, so the next optional choice takes its place.
VAR karimi_rapport_said = false
VAR karimi_con_said = false

=== function karimi_done() ===
~ return pq_karimi_beaten or pq_karimi_wronged or pq_karimi_revealed

// Optional choices, shown one at a time in this order so the hub stays at six: rapport, job, con (so nobody needs the
// con to hear the backstory). None of them shows while the locker key is still to be asked for and both the quest and
// the favour are open.
=== function extra_room() ===
~ return karimi_key_given or not (quest_open() and favour_open())

=== function rapport_up() ===
~ return rap_karimi and not karimi_rapport_said and not karimi_done() and not pq_karimi_lost and not pq_finale

=== function con_up() ===
~ return con_karimi and not karimi_con_said and not karimi_done() and not pq_karimi_lost and not pq_finale

// The quest is open: not settled, not fought, not handed in, and the finale not started.
=== function quest_open() ===
~ return not karimi_done() and not pq_karimi_lost and not pq_finale and not pq_karimi_handed

=== function favour_open() ===
~ return not pq_karimi_beaten and not pq_karimi_wronged and not pq_karimi_revealed and not pq_karimi_lost and not pq_finale and not fav_karimi_done

=== start ===
{ karimi_met or karimi_done(): -> hub }
~ karimi_met = true
{ pq_karimi_lost: -> hub }
Hamid Karimi: Hamid. I'm the lookout. Stay if you like, but don't crowd me.
-> hub.topics

=== hub ===
{ pq_karimi_beaten and not karimi_beaten_seen: -> after_beaten }
{ pq_karimi_wronged and not karimi_wronged_seen: -> after_wronged }
// A hand-in speech closed before its last line: the rest plays once on the next talk.
{ pq_karimi_handed and not karimi_told and not pq_karimi_beaten and not pq_karimi_wronged: -> speech }
// FB4: his lamp is lit, the first talk after the player watched the water.
{ karimi_doing_done and not karimi_back_said and not karimi_done() and not pq_karimi_lost and not pq_karimi_handed:
    ~ karimi_back_said = true
    ~ back = 0
    Hamid Karimi: Lamp's lit. Thanks for standing my watch.
    -> topics
}
// Topics return to hub.topics, so this top runs once per visit and always says one line: a reopened talk never
// shows the last answer again. Done or fought: one cold line, never a return line.
{
- karimi_done():
    ~ back = 0
    {
    - pq_karimi_beaten:
        Hamid Karimi: No more. Keep your own lookout.
    - pq_karimi_wronged:
        Hamid Karimi: Go away.
    - else:
        Hamid Karimi: I've finished here.
    }
- pq_karimi_lost and not karimi_lost_seen:
    ~ back = 0
    ~ karimi_lost_seen = true
    Hamid Karimi: You came for me. I'll take nothing off you now.
- pq_karimi_lost:
    ~ back = 0
    Hamid Karimi: What.
- back == 1:
    ~ back = 2
- else:
    ~ back = 0
    Hamid Karimi: {&Yes? I'm listening.|Mm. What is it?|Go on, ask away.}
}
-> topics

// Six at most, in order: Ask about, the quest (the ask, the reminder or the report), the favour, the story mark
// (greyed until found), the locker key and one optional choice (once each: rapport, job, then con), the exit.
// The key request is once-only (*): the key goes into the inventory and the ask cannot fail.
// #quest, #favour_ask and #favour wait for the server, so each ends a spoken line.
= topics
+ {not karimi_done()} [Ask about... #kind:ask #ask_about] -> hub.topics
+ {pq_karimi_handed and not karimi_gift_taken and not pq_karimi_beaten and not pq_karimi_wronged} [Still got that for me? #kind:help]
    -> karimi_gift ->
    -> topics
+ {quest_open() and not karimi_doing_yes} [Got a job that needs doing? #kind:quest] -> ask_quest
+ {quest_open() and karimi_doing_yes and karimi_doing_done} [I lit your lamp and watched the water. #kind:quest] -> hand_in
+ {quest_open() and karimi_doing_yes and not karimi_doing_done} [Where's that lamp? #kind:ask]
    Hamid Karimi: On the rail, where the deck's open to the sea.
    -> topics
+ {favour_open() and not fav_karimi_taken} [Can I do you a favour? #kind:favour] -> ask_favour
+ {favour_open() and fav_karimi_taken and not fav_karimi_ready} [Where should I look for your keepsake? #kind:ask]
    -> where ->
    -> topics
+ {favour_open() and fav_karimi_ready and fav_karimi_wants == "key_bells"} [Here's the bell from a drowned chapel. #kind:favour] -> give_favour
+ {favour_open() and fav_karimi_ready and fav_karimi_wants == "key_towns"} [Here's the print of a drowned town. #kind:favour] -> give_favour
+ {favour_open() and fav_karimi_ready and fav_karimi_wants == "int_diving"} [Here's the old brass diving helmet. #kind:favour] -> give_favour
+ {favour_open() and fav_karimi_ready and fav_karimi_wants == "int_songs"} [Here's the old concertina. #kind:favour] -> give_favour
+ {favour_open() and fav_karimi_ready and fav_karimi_wants == "int_finds"} [Here's the clay jar off the seabed. #kind:favour] -> give_favour
+ {favour_open() and fav_karimi_ready and fav_karimi_wants == "int_bottles"} [Here's the ship in a bottle. #kind:favour] -> give_favour
+ {favour_open() and fav_karimi_ready and fav_karimi_wants == "int_lighthouses"} [Here's the little lighthouse model. #kind:favour] -> give_favour
+ {favour_open() and fav_karimi_ready and fav_karimi_wants == "int_charts"} [Here's the old chart of these waters. #kind:favour] -> give_favour
+ {not karimi_done()} [{tc_mark_karimi: About your post|About something you found} #kind:show #needs:tc_mark_karimi] -> mark_talk
* {not karimi_key_given} [Can I have the distress locker key? #kind:ask] -> key
* {not karimi_done() and not karimi_job_heard and extra_room() and not rapport_up()} [What do you do aboard? #kind:ask] -> job
* {con_up() and extra_room() and not rapport_up() and karimi_job_heard} [You've got the sharpest eyes on this ship. Everyone says so. #kind:con] -> say_con
* {rapport_up() and extra_room()} [Saw your post. Is Pilar really sending photos of that figurehead you carved? #kind:rapport] -> say_rapport
+ [I'll leave you to it. #kind:leave]
    {
    - karimi_done():
        Hamid Karimi: Go on. #exit_conversation
        -> hub.topics
    - pq_karimi_lost:
        #exit_conversation
        -> hub.topics
    - else:
        ~ back = 2
        Hamid Karimi: I'll call out if I see anything. #exit_conversation
        -> hub
    }

// The quest: what he wants, what it pays, then the answer. Same words whoever is dealt.
=== ask_quest ===
Hamid Karimi: I've stared at that water since we anchored. My eyes are going.
Hamid Karimi: Light the lamp on the rail, where the deck's open to the sea, and watch the water for me a minute.
{ r_favour_mythos:
    Hamid Karimi: I'll pay you 1,400 Mythos.
- else:
    Hamid Karimi: I'll give you a tin of ship's biscuits.
}
If Hamid's one of them, that lamp shows them where to climb aboard. And I'll be standing right there. #speaker:player
+ [I'll light it and keep watch. #kind:quest]
    #set_global:karimi_doing_yes:true
    #set_global:karimi_doing_no:false
    #set_global:pq_karimi_taken:true
    ~ karimi_doing_yes = true
    ~ karimi_doing_no = false
    Hamid Karimi: Good. Shout if anything comes up. #unlock_task:r_quest_karimi
    -> hub.topics
+ [Light it yourself. I've things to do. #kind:say]
    #set_global:karimi_doing_no:true
    ~ karimi_doing_no = true
    Hamid Karimi: Fair enough. Ask me again if you like.
    -> hub.topics

// The favour: optional, the same for everybody.
=== ask_favour ===
Hamid Karimi: Maybe. #favour_ask:karimi
{
- fav_karimi_wants == "key_bells": Hamid Karimi: Find me the bell from a drowned chapel.
- fav_karimi_wants == "key_towns": Hamid Karimi: Bring me the print of a drowned town.
- fav_karimi_wants == "int_diving": Hamid Karimi: I want the old brass diving helmet.
- fav_karimi_wants == "int_songs": Hamid Karimi: Get me the old concertina.
- fav_karimi_wants == "int_finds": Hamid Karimi: Bring me the clay jar off the seabed.
- fav_karimi_wants == "int_bottles": Hamid Karimi: Bring me the ship in a bottle.
- fav_karimi_wants == "int_lighthouses": Hamid Karimi: Find me the little lighthouse model.
- fav_karimi_wants == "int_charts": Hamid Karimi: I want the old chart of these waters.
- else:
    Hamid Karimi: No. Nothing.
    -> hub.topics
}
Hamid Karimi: There's a bowl of snacks in it for you. #unlock_task:r_favour_karimi
-> hub.topics

=== give_favour ===
Hamid Karimi: Show me. #favour:karimi
{
- fav_karimi_done:
    Hamid Karimi: You found it. That means a lot to me. Here, your snacks. #complete_task:r_favour_karimi
- else:
    Narrator: That didn't go through. Try again in a moment.
}
-> hub.topics

// Where the thing was last seen: the room only. Sets nothing.
=== where ===
{
- fav_karimi_wants == "key_bells": Hamid Karimi: Try the captain's cabin. That's where I last saw it.
- fav_karimi_wants == "key_towns": Hamid Karimi: Try the engine room. That's where I last saw it.
- fav_karimi_wants == "int_diving": Hamid Karimi: Look on the open deck. That's where I last saw it.
- fav_karimi_wants == "int_songs": Hamid Karimi: Try the mess. That's where I last saw it.
- fav_karimi_wants == "int_finds": Hamid Karimi: Try down in the basin. That's where I last saw it.
- fav_karimi_wants == "int_bottles": Hamid Karimi: Try the captain's cabin. That's where I last saw it.
- fav_karimi_wants == "int_lighthouses": Hamid Karimi: Try the lab hut. That's where I last saw it.
- fav_karimi_wants == "int_charts": Hamid Karimi: Try the bridge. That's where I last saw it.
}
->->

=== key ===
#set_global:karimi_key_given:true
~ karimi_key_given = true
#give_item:key:distress_key
{ pq_karimi_lost or karimi_done():
    Hamid Karimi: Here's the locker key. I've nothing else to say to you.
- else:
    Hamid Karimi: The captain gave me the key for the lookout. Here.
}
-> hub.topics

=== job ===
~ karimi_job_heard = true
Hamid Karimi: Lookout, working my passage.
Hamid Karimi: I carved the Skerry's figurehead in the spring.
Hamid Karimi: Ship's Wi-Fi keeps dropping, so I turned Wi-Fi off on my phone. I just watch what I downloaded before we sailed.
-> hub.topics

// Con (CONTRACT s12): a light bluff flattering his lookout. Same words whatever his role; it wins him over and tells
// nothing. Not cruel, does not contradict the story, and never repeats his good moment (taking the post down).
=== say_con ===
~ karimi_con_said = true
Hamid Karimi: Mm. Kind of them. #moment:karimi_con
Hamid Karimi: Good of you to say. Stay a bit, if you like.
-> hub.topics

// Rapport (CONTRACT s12): common ground from his crew-page post about Pilar's figurehead photos. Same words whatever his role.
=== say_rapport ===
~ karimi_rapport_said = true
Hamid Karimi: Mm. People don't usually read those. #moment:karimi_rapport
Hamid Karimi: First I'll have seen it since spring.
-> hub.topics

// The story mark (oversharing). True whatever his role. A warning goes down well; blame does not.
=== mark_talk ===
Hamid Karimi: My post. Yes?
+ [You put our position on a public forum. That was daft. #kind:show]
    Hamid Karimi: I asked what the green stone was. They needed to know where. #moment:karimi_lapse
+ [Anyone reading it can find this ship. Take the position off. #kind:say]
    Hamid Karimi: Didn't think who else reads it. I'll take it off. #moment:karimi_moment
- -> hub.topics

// The hand-in. Thanks and pay are the same whatever the role.
=== hand_in ===
Hamid Karimi: Did you, now. Let me look. #quest:karimi
{
- pq_karimi_refused == "finale":
    Hamid Karimi: Too late. Muster's called.
- pq_karimi_refused == "accused":
    Hamid Karimi: You came for me. Leave it.
- pq_karimi_handed:
    -> speech
- else:
    Narrator: That didn't go through. Try again in a moment.
}
-> hub.topics

// The hand-in speech: the pay first, then the rest. Each mark is set with the line it belongs to, so a chat closed
// part way through plays the rest once on the next talk (hub top), with no second thank-you or pay.
=== speech ===
{ not karimi_gift_taken:
    -> karimi_gift ->
}
{ not karimi_reward_told:
    ~ karimi_reward_told = true
    Hamid Karimi: Good watch. Thank you.
}
-> errand_done

// The rest of the speech. The told mark is set with the last line.
=== errand_done ===
{ pq_karimi_helped:
    // True whether or not the player saw the creature come up.
    Hamid Karimi: You lit my lamp and watched it for me. Now they know where to climb aboard.
    ~ karimi_told = true
    Hamid Karimi: I'll wait for them at the top of the steps. #set_global:pq_karimi_seen:true
- else:
    Hamid Karimi: Something's moving down there. I've told the captain.
    ~ karimi_told = true
    Hamid Karimi: Go inside and warm up. I'll keep the watch.
}
-> hub.topics

// Quest gift, every role: his pay. The Mythos setting picks what karimi_pay is (scenario, v_favour_mythos).
// The "given" mark comes straight before the give line, with nothing spoken between: ink sets it in the same step that
// delivers the line and its tags, so a chat closed on the line before still gives it, and a reopened chat never repeats it.
=== karimi_gift ===
// One give tag for both pays: the item's type and id are karimi_pay either way.
~ karimi_gift_taken = true
{ r_favour_mythos:
    Hamid Karimi: There you go. 1,400 Mythos, all yours. #give_item:karimi_pay:karimi_pay #unlock_task:r_quest_karimi #complete_task:r_quest_karimi
- else:
    Hamid Karimi: There you go. That's yours. #give_item:karimi_pay:karimi_pay #unlock_task:r_quest_karimi #complete_task:r_quest_karimi
}
->->

// A reload with the speech still pending: the scenario's quest_reveal mapping opens the chat here.
=== reveal_replay ===
{ pq_karimi_seen:
    #exit_conversation
    -> END
}
-> speech

=== after_beaten ===
~ karimi_beaten_seen = true
-> caught_speech ->
-> hub.topics

=== after_wronged ===
-> wronged_speech ->
-> hub.topics

=== wronged_speech ===
~ karimi_wronged_seen = true
Hamid Karimi: I carved a figurehead and kept a lookout. That's all.
Hamid Karimi: I hope someone is watching the water.
->->

// Opened 3 s after he is knocked out (npc_ko mapping). Plays the beaten or wronged scene once, then closes;
// otherwise (fight not settled, or the scene already seen) one neutral narrator line, then closes.
=== ko_scene ===
{
- pq_karimi_beaten and not karimi_beaten_seen:
    ~ karimi_beaten_seen = true
    -> caught_speech ->
- pq_karimi_wronged and not karimi_wronged_seen:
    -> wronged_speech ->
- else:
    Narrator: Hamid is out cold. #exit_conversation
    -> END
}
#exit_conversation
-> END

// His speech once he is put down as one of them (LORE_LINES_EH04 4.5).
=== caught_speech ===
Hamid Karimi: Once the Door was open, I'd have stood at the bow and shown the ones from the sea where to climb aboard.
Hamid Karimi: I wanted to stand in the city when he wakes. You've kept me from that, nothing more.
->->
