// Hamid Karimi: sculptor working his passage, on lookout on the open deck. Quiet, few words, eyes on the water.
// Same words whoever is dealt.
// Quest: a relic the server picks (pq_karimi_wants); handing it in, once the lookout is kept, gets his pay (Mythos
// tokens when the setting is on, ship's biscuits until then).
// Clue questions go through "Ask about..." (#ask_about); the engine answers them.

// Story mark: the ship's position he posted on a public forum (written by the server)
VAR tc_mark_karimi = false

// Server and engine globals
VAR karimi_key_given = false
VAR pq_karimi_handed = false
VAR pq_karimi_revealed = false
VAR pq_karimi_helped = false
VAR pq_karimi_lost = false
VAR pq_karimi_beaten = false
VAR pq_karimi_wronged = false
VAR pq_karimi_ready = false
VAR pq_karimi_refused = ""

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
// Relic quest: the clue id they ask for (server). The engine sets pq_karimi_ready while the player holds it.
VAR pq_karimi_wants = ""
// Favour (FB4): watch the water while he trims his lamp a few steps along the rail (he never leaves the deck).
// yes/no is the player's answer; done is set when the lamp is lit again (only after a yes). r_favour_mythos comes from the mission's Mythos setting: it picks the pay.
VAR karimi_doing_yes = false
VAR karimi_doing_no = false
VAR karimi_doing_done = false
VAR r_favour_mythos = false
VAR karimi_back_said = false

=== function karimi_done() ===
~ return pq_karimi_beaten or pq_karimi_wronged or pq_karimi_revealed

// The relic slot is on offer: not settled, not fought, not handed, and the finale not started.
=== function relic_open() ===
~ return not karimi_done() and not pq_karimi_lost and not pq_finale and not pq_karimi_handed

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
// FB4: his lamp burns again, the first talk after the player watched the water.
{ karimi_doing_done and not karimi_back_said and not karimi_done() and not pq_karimi_lost:
    ~ karimi_back_said = true
    ~ back = 0
    Hamid Karimi: Lamp's burning again. Thanks for watching the water.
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

// Six at most, in order: Ask about, the relic slot (ask or hand-over; one at a time), the story mark (greyed until
// found), the locker key and the job (once each), the exit. The relic slot stays sticky while it is open.
// The key request is once-only (*): the key goes into the inventory and the ask cannot fail.
= topics
+ {not karimi_done()} [Ask about... #kind:ask #ask_about] -> hub.topics
+ {pq_karimi_handed and karimi_doing_done and not karimi_gift_taken and not pq_karimi_beaten and not pq_karimi_wronged} [Still got that for me? #kind:help]
    -> karimi_gift ->
    -> topics
+ {relic_open() and pq_karimi_wants == ""} [Anything I can find for you? #kind:help] -> ask_relic
// Where the keepsake is, once the job is answered. Until then the job is held back below, so six choices at most.
+ {relic_open() and pq_karimi_wants != "" and not pq_karimi_ready and (karimi_doing_yes or karimi_doing_no or karimi_doing_done)} [Where should I look for it? #kind:ask]
    -> where ->
    -> topics
// A chat closed before the favour was answered: the two answers wait here.
+{relic_open() and pq_karimi_wants != "" and not karimi_doing_yes and not karimi_doing_no and not karimi_doing_done} [I'll keep the lookout. Be quick. #kind:help] -> doing_yes
+ {relic_open() and pq_karimi_wants != "" and not karimi_doing_yes and not karimi_doing_no and not karimi_doing_done} [See to your lamp later. I've things to do. #kind:say] -> doing_no
// After a no, until the hand-in: one way to change their mind.
+ {relic_open() and pq_karimi_wants != "" and karimi_doing_no and not karimi_doing_done} [I'll keep the lookout. Be quick. #kind:help] -> change_mind
+ {pq_karimi_ready and pq_karimi_wants == "key_bells" and relic_open()} [Here's the bell from a drowned chapel. #kind:show] -> hand_in
+ {pq_karimi_ready and pq_karimi_wants == "key_towns" and relic_open()} [Here's the print of a drowned town. #kind:show] -> hand_in
+ {pq_karimi_ready and pq_karimi_wants == "int_diving" and relic_open()} [Here's the old brass diving helmet. #kind:show] -> hand_in
+ {pq_karimi_ready and pq_karimi_wants == "int_songs" and relic_open()} [Here's the old concertina. #kind:show] -> hand_in
+ {pq_karimi_ready and pq_karimi_wants == "int_finds" and relic_open()} [Here's the clay jar off the seabed. #kind:show] -> hand_in
+ {pq_karimi_ready and pq_karimi_wants == "int_bottles" and relic_open()} [Here's the ship in a bottle. #kind:show] -> hand_in
+ {pq_karimi_ready and pq_karimi_wants == "int_lighthouses" and relic_open()} [Here's the little lighthouse model. #kind:show] -> hand_in
+ {pq_karimi_ready and pq_karimi_wants == "int_charts" and relic_open()} [Here's the old chart of these waters. #kind:show] -> hand_in
+ {not karimi_done()} [{tc_mark_karimi: About your post|About something you found} #kind:show #needs:tc_mark_karimi] -> mark_talk
* {not karimi_key_given} [Can I have the distress locker key? #kind:ask] -> key
* {not karimi_done() and not karimi_job_heard and not (relic_open() and pq_karimi_wants != "" and not karimi_doing_yes and not karimi_doing_done and not karimi_key_given)} [What do you do aboard? #kind:ask] -> job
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

// Relic quest: what they ask for. The server picks it on #quest_ask and writes pq_karimi_wants.
=== ask_relic ===
Hamid Karimi: Maybe. #quest_ask:karimi
{
- pq_karimi_wants == "key_bells": Hamid Karimi: Find me the bell from a drowned chapel.
- pq_karimi_wants == "key_towns": Hamid Karimi: Bring me the print of a drowned town.
- pq_karimi_wants == "int_diving": Hamid Karimi: I want the old brass diving helmet.
- pq_karimi_wants == "int_songs": Hamid Karimi: Get me the old concertina.
- pq_karimi_wants == "int_finds": Hamid Karimi: Bring me the clay jar off the seabed.
- pq_karimi_wants == "int_bottles": Hamid Karimi: Bring me the ship in a bottle.
- pq_karimi_wants == "int_lighthouses": Hamid Karimi: Find me the little lighthouse model.
- pq_karimi_wants == "int_charts": Hamid Karimi: I want the old chart of these waters.
- else:
    Hamid Karimi: No.
    -> hub.topics
}
-> doing_ask

// Favour (FB4): the doing and the pay, then the player's own thought, then the answer. Same words whoever is dealt.
// No stand-in: the pay is the same for every role.
=== doing_ask ===
Hamid Karimi: And watch the water a minute while I trim this lamp. It keeps going out.
Hamid Karimi: The keepsake I asked for will hang on the lookout rail, once I have it.
{ r_favour_mythos:
    Hamid Karimi: Bring me the keepsake and watch the water, and I'll pay you 1,400 Mythos tokens.
- else:
    Hamid Karimi: Bring me the keepsake and watch the water, and I'll give you a tin of ship's biscuits.
}
-> doing_choice

=== doing_choice ===
If Hamid's one of them, that keepsake on the rail shows them where to climb aboard. And my eyes will be on the water. #speaker:player
-> answers
= answers
* {not pq_karimi_ready and not where} [Where should I look for it? #kind:ask]
    -> where ->
    -> answers
+ [I'll keep the lookout. Be quick. #kind:help] -> doing_yes
+ [See to your lamp later. I've things to do. #kind:say] -> doing_no

// Where the thing was last seen: the room only, the same sentence from all five. Sets nothing.
=== where ===
{
- pq_karimi_wants == "key_bells": Hamid Karimi: Try the captain's cabin. That's where I last saw it.
- pq_karimi_wants == "key_towns": Hamid Karimi: Try the engine room. That's where I last saw it.
- pq_karimi_wants == "int_diving": Hamid Karimi: Look on the open deck. That's where I last saw it.
- pq_karimi_wants == "int_songs": Hamid Karimi: Try the mess. That's where I last saw it.
- pq_karimi_wants == "int_finds": Hamid Karimi: Try down in the basin. That's where I last saw it.
- pq_karimi_wants == "int_bottles": Hamid Karimi: Try the captain's cabin. That's where I last saw it.
- pq_karimi_wants == "int_lighthouses": Hamid Karimi: Try the lab hut. That's where I last saw it.
- pq_karimi_wants == "int_charts": Hamid Karimi: Try the bridge. That's where I last saw it.
}
->->

=== doing_yes ===
#set_global:karimi_doing_yes:true
~ karimi_doing_yes = true
Hamid Karimi: Watch the basin. Shout if anything comes up. #unlock_task:r_favour_karimi
-> hub.topics

=== change_mind ===
#set_global:karimi_doing_no:false
~ karimi_doing_no = false
-> doing_yes

// A yes they can't or won't carry out: take it back and hand over with no pay.
=== doing_stuck ===
+ [I'll come back when it's done. #kind:say] -> hub.topics
+ [I can't keep lookout for you. Take it anyway. #kind:say] -> take_anyway

=== take_anyway ===
#set_global:karimi_doing_yes:false
#set_global:karimi_doing_no:true
~ karimi_doing_yes = false
~ karimi_doing_no = true
-> hand_in

=== doing_no ===
#set_global:karimi_doing_no:true
~ karimi_doing_no = true
Hamid Karimi: You said no to keeping the lookout. Fine. Just bring the keepsake if you find it.
-> hub.topics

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

// The story mark (oversharing). True whatever his role.
=== mark_talk ===
Hamid Karimi: My post. Yes?
+ [You posted the ship's position on a public forum. #kind:show]
- Hamid Karimi: I asked the forum what the green stone was, and gave our position so they could place it.
+ [Anyone reading it could find this ship. #kind:say]
- Hamid Karimi: Fair. I'll leave the position out next time.
-> hub.topics

// The hand-over. The engine's popup is the only warning. Thanks and gift are the same whatever the role.
// FB4: the doing comes first; a player who never answered the favour answers it here.
=== hand_in ===
{
- not karimi_doing_yes and not karimi_doing_no and not karimi_doing_done:
    -> doing_choice
- karimi_doing_yes and not karimi_doing_done:
    Hamid Karimi: Watch the water first. This lamp's still out.
    -> doing_stuck
}
Hamid Karimi: Show me. #quest:karimi
{
- pq_karimi_refused == "finale":
    Hamid Karimi: Too late. Muster's called.
- pq_karimi_refused == "accused":
    Hamid Karimi: You came for me. Keep it.
- pq_karimi_handed:
    -> speech
- pq_karimi_refused == "kept":
    Hamid Karimi: Suit yourself. I'll be at the rail.
- else:
    Narrator: The hand-over didn't go through. Try again in a moment.
}
-> hub.topics

// The hand-in speech: the pay first (only once the lookout was kept), then the thanks and the rest. Each mark is set with
// the line it belongs to, so a chat closed part way through plays the rest once on the next talk (hub top), with no
// second thank-you or pay.
=== speech ===
{ karimi_doing_done and not karimi_gift_taken:
    -> karimi_gift ->
}
{ not karimi_reward_told:
    ~ karimi_reward_told = true
    {
    - pq_karimi_wants == "key_bells": Hamid Karimi: Thanks for the bell.
    - pq_karimi_wants == "key_towns": Hamid Karimi: Thanks for the print.
    - pq_karimi_wants == "int_diving": Hamid Karimi: Ta for the helmet.
    - pq_karimi_wants == "int_songs": Hamid Karimi: Ta for the concertina.
    - pq_karimi_wants == "int_finds": Hamid Karimi: Thanks for the jar.
    - pq_karimi_wants == "int_bottles": Hamid Karimi: Thanks for the bottle.
    - pq_karimi_wants == "int_lighthouses": Hamid Karimi: Ta for the lighthouse.
    - pq_karimi_wants == "int_charts": Hamid Karimi: Ta for the chart.
    }
}
-> errand_done

// The rest of the speech. The told mark is set with the last line.
=== errand_done ===
{ pq_karimi_helped:
    { karimi_doing_done:
        Hamid Karimi: You saw one come up. Good. It saw the lamp on this rail.
    - else:
        Hamid Karimi: You wouldn't stand my watch. Makes no odds. They'll find the rail.
    }
    Narrator: Hamid hangs it on the lookout rail and lights the lamp beside it.
    Hamid Karimi: Now they know where to climb aboard. When they come over, I'll help them.
    ~ karimi_told = true
    Hamid Karimi: I'll wait for them at the top of the steps.
- else:
    { karimi_doing_done:
        Hamid Karimi: Nothing of mine hangs on that rail. It's padlocked in my sea chest.
        ~ karimi_told = true
        Hamid Karimi: I've told the captain what you saw in the water.
    - else:
        ~ karimi_told = true
        Hamid Karimi: Nothing of mine hangs on that rail. It's padlocked in my sea chest.
    }
}
-> hub.topics

// FB4 gift, every role: his pay. The Mythos setting picks what karimi_pay is (scenario, v_favour_mythos).
// The "given" mark comes straight before the give line, with nothing spoken between: ink sets it in the same step that
// delivers the line and its tags, so a chat closed on the line before still gives it, and a reopened chat never repeats it.
=== karimi_gift ===
// One give tag for both pays: the item's type and id are karimi_pay either way.
~ karimi_gift_taken = true
{ r_favour_mythos:
    Hamid Karimi: There you go. 1,400 Mythos tokens, all yours. #give_item:karimi_pay:karimi_pay #unlock_task:r_favour_karimi #complete_task:r_favour_karimi
- else:
    Hamid Karimi: There you go. That's yours. #give_item:karimi_pay:karimi_pay #unlock_task:r_favour_karimi #complete_task:r_favour_karimi
}
->->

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
