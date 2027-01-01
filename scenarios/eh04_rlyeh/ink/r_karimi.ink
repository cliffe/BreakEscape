// Hamid Karimi: sculptor working his passage, on lookout on the open deck. Quiet, few words, eyes on the water.
// Same words whoever is dealt.
// Quest: a relic the server picks (pq_karimi_wants); handing it in gets the freeze spray.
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
VAR karimi_found_seen = false
VAR back = 0      // 0 nothing; 2 next visit opens with a return line (friendly goodbyes only)
VAR karimi_lost_seen = false
VAR pq_finale = false
// A chat closed mid-thanks keeps the thank-you: a hub choice stays until it is taken.
VAR karimi_reward_told = false
VAR karimi_gift_taken = false
// Relic quest: the clue id they ask for (server). The engine sets pq_karimi_ready while the player holds it.
VAR pq_karimi_wants = ""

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
-> hub

=== hub ===
{ pq_karimi_beaten and not karimi_beaten_seen: -> after_beaten }
{ pq_karimi_wronged and not karimi_wronged_seen: -> after_wronged }
{ pq_karimi_helped and not karimi_found_seen: -> errand_done }
// Topics return to hub.topics, so this top runs once per visit. Done or fought: one cold line, never a return line.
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
    Narrator: After that fight, Hamid won't take anything from you.
- pq_karimi_lost:
    ~ back = 0
    Hamid Karimi: What.
- back == 2:
    ~ back = 0
    Hamid Karimi: {&Yes? I'm listening.|Mm. What is it?|Go on, ask away.}
- back == 1:
    ~ back = 2
}
-> topics

// Six at most, in order: Ask about, the relic slot (ask or hand-over; one at a time), the story mark (greyed until
// found), the locker key and the job (once each), the exit. The relic slot stays sticky while it is open.
// The key request is once-only (*): the key goes into the inventory and the ask cannot fail.
= topics
+ {not karimi_done()} [Ask about... #kind:ask #ask_about] -> hub
+ {karimi_reward_told and not karimi_gift_taken and not pq_karimi_beaten and not pq_karimi_wronged} [Still got that for me? #kind:help]
    -> karimi_gift ->
    -> topics
+ {relic_open() and pq_karimi_wants == ""} [Anything I can find for you? #kind:help] -> ask_relic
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
* {not karimi_done() and not karimi_job_heard} [What do you do aboard? #kind:ask] -> job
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
- else: Hamid Karimi: No.
}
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
=== hand_in ===
Hamid Karimi: Show me. #quest:karimi
{
- pq_karimi_refused == "finale":
    Hamid Karimi: Too late. Muster's called.
- pq_karimi_refused == "accused":
    Narrator: After that fight, Hamid won't take anything from you.
- pq_karimi_handed:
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
    -> karimi_gift ->
    -> errand_done
- else:
    Hamid Karimi: Keep it for now.
}
-> hub.topics

// After the hand-in (from hand_in, or from hub on the next talk if helped and not yet played).
=== errand_done ===
{ pq_karimi_helped:
    ~ karimi_found_seen = true
    Hamid Karimi: Thank you. I've told the ones from the sea where to climb aboard.
    Hamid Karimi: I'm going up the Door steps. I want to be in the city when he wakes.
- else:
    Hamid Karimi: Good. Thanks.
}
-> hub.topics

=== karimi_gift ===
~ karimi_gift_taken = true
Hamid Karimi: Here. Freeze spray. #give_item:key:freeze_spray_spare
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
