// Hamid Karimi: sculptor working his passage, on lookout on the open deck. Quiet, few words, eyes on the water.
// Same words whoever is dealt.
// Quest: a relic the server picks (pq_karimi_wants); handing it in gets the freeze spray.
// Mark answers (RLYEH_CLUE_MATRIX s4): the player says what they found; both readings are offered, so the ink reads no deal.

// Server and engine globals
VAR pq_karimi_taken = false
VAR karimi_key_given = false
VAR pq_karimi_handed = false
VAR pq_karimi_revealed = false
VAR pq_karimi_helped = false
VAR pq_karimi_lost = false
VAR pq_karimi_beaten = false
VAR pq_karimi_wronged = false
VAR pq_karimi_ready = false
VAR pq_karimi_early = false
VAR pq_karimi_refused = ""
VAR se_intel_karimi_e = false
VAR se_intel_karimi_c = false
VAR se_intel_karimi_p = false
VAR se_intel_karimi_k = false

// Story state
VAR karimi_met = false
VAR karimi_job_heard = false
VAR karimi_asked_e = false
VAR karimi_asked_c = false
VAR karimi_asked_p = false
VAR karimi_asked_k = false
VAR karimi_beaten_seen = false
VAR karimi_wronged_seen = false
VAR karimi_found_seen = false
VAR back = 0      // 0 nothing; 2 next visit opens with a return line (friendly goodbyes only)
VAR karimi_lost_seen = false
VAR pq_finale = false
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
Hamid Karimi: Hamid. I'm on lookout. Stand there if you like, but don't block the rail.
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
    Hamid Karimi: What do you want?
- back == 2:
    ~ back = 0
    Hamid Karimi: {&Yes? I'm listening.|Mm. What is it?|I'm still watching the water. Ask away.}
- back == 1:
    ~ back = 2
}
-> topics

// At most six on show: the relic slot (ask or hand-over; one at a time), the locker key, the job, the
// marks (a short sub-menu), and the exit. The relic slot stays sticky while it is open.
// The key request is once-only (*): the key goes into the inventory and the ask cannot fail.
= topics
+ {relic_open() and pq_karimi_wants == ""} [Anything I can find for you? #kind:help] -> ask_relic
+ {pq_karimi_ready and pq_karimi_wants == "key_bells" and relic_open()} [Here's the bell from a drowned chapel. #kind:show] -> hand_in
+ {pq_karimi_ready and pq_karimi_wants == "key_towns" and relic_open()} [Here's the print of a drowned town. #kind:show] -> hand_in
+ {pq_karimi_ready and pq_karimi_wants == "int_diving" and relic_open()} [Here's the old brass diving helmet. #kind:show] -> hand_in
+ {pq_karimi_ready and pq_karimi_wants == "int_songs" and relic_open()} [Here's the old concertina. #kind:show] -> hand_in
+ {pq_karimi_ready and pq_karimi_wants == "int_finds" and relic_open()} [Here's the clay jar off the seabed. #kind:show] -> hand_in
+ {pq_karimi_ready and pq_karimi_wants == "int_bottles" and relic_open()} [Here's the ship in a bottle. #kind:show] -> hand_in
+ {pq_karimi_ready and pq_karimi_wants == "int_lighthouses" and relic_open()} [Here's the little lighthouse model. #kind:show] -> hand_in
+ {pq_karimi_ready and pq_karimi_wants == "int_charts" and relic_open()} [Here's the old chart of these waters. #kind:show] -> hand_in
* {pq_karimi_taken and not karimi_key_given} [The locker's shut. Have you got the key? #kind:ask] -> key
* {not karimi_done() and not karimi_job_heard} [What brought you out here? #kind:ask] -> job
+ {not karimi_done() and marks_open()} [Can I ask about a few things I've found? #kind:ask] -> marks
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

// A mark question stays (+) until its finding has been said: backing out with "Nothing. Just checking."
// leaves it open. karimi_asked_X is set on the finding choice. Saying a finding grants nothing.
= marks
{ not marks_open(): -> topics }
+ {se_intel_karimi_e and not karimi_asked_e} [About the engine room. #kind:ask] -> ask_e
+ {se_intel_karimi_c and not karimi_asked_c} [About the camp ashore. #kind:ask] -> ask_c
+ {se_intel_karimi_p and not karimi_asked_p} [About your posts online. #kind:ask] -> ask_p
+ {se_intel_karimi_k and not karimi_asked_k} [About your kit bag. #kind:ask] -> ask_k
+ [Something else. #kind:say] -> topics

=== function marks_open() ===
~ return (se_intel_karimi_e and not karimi_asked_e) or (se_intel_karimi_c and not karimi_asked_c) or (se_intel_karimi_p and not karimi_asked_p) or (se_intel_karimi_k and not karimi_asked_k)

// Relic quest: what they ask for. The server picks it on #quest_ask and writes pq_karimi_wants.
=== ask_relic ===
Hamid Karimi: Let me think. #quest_ask:karimi
{
- pq_karimi_wants == "key_bells": Hamid Karimi: Find me the bell from a drowned chapel.
- pq_karimi_wants == "key_towns": Hamid Karimi: Bring me the print of a drowned town.
- pq_karimi_wants == "int_diving": Hamid Karimi: I want the old brass diving helmet.
- pq_karimi_wants == "int_songs": Hamid Karimi: Get me the old concertina.
- pq_karimi_wants == "int_finds": Hamid Karimi: Bring me the clay jar off the seabed.
- pq_karimi_wants == "int_bottles": Hamid Karimi: Bring me the ship in a bottle.
- pq_karimi_wants == "int_lighthouses": Hamid Karimi: Find me the little lighthouse model.
- pq_karimi_wants == "int_charts": Hamid Karimi: I want the old chart of these waters.
- else: Hamid Karimi: Not just now.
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
Hamid Karimi: I carved that skyline in the spring. I'd never seen it. I'd dreamed it, like thousands of others.
Hamid Karimi: Now I want to see it with my own eyes.
-> hub.topics

=== ask_e ===
Hamid Karimi: The engine room. Yes?
+ [Your card opened it just before a setting changed. #kind:show]
    ~ karimi_asked_e = true
    Hamid Karimi: It's warm in there. I was cold.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Hamid Karimi: All right.
    -> hub.topics

=== ask_c ===
Hamid Karimi: The huts. What about them?
+ [The camp has your name and your job aboard. #kind:show]
    ~ karimi_asked_c = true
    Hamid Karimi: Everybody knows who carved it.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Hamid Karimi: I've only seen the camp from out here.
    -> hub.topics

=== ask_p ===
Hamid Karimi: My posts. Go on.
+ [You thanked "the friends of the Door" for a commission. #kind:show]
    ~ karimi_asked_p = true
    Hamid Karimi: People paid for my work. I took it.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Hamid Karimi: Read them. Everyone there dreamed the same thing.
    -> hub.topics

=== ask_k ===
Hamid Karimi: You've been in my bag.
+ [There's a map of this basin in it. #kind:show]
    ~ karimi_asked_k = true
    Hamid Karimi: I draw it every night. I can't stop.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Hamid Karimi: There's nothing in there worth taking.
    -> hub.topics

// The hand-over. The engine's popup is the only warning. Thanks and gift are the same whatever the role.
=== hand_in ===
Hamid Karimi: Let me see. #quest:karimi
{
- pq_karimi_refused == "finale":
    Hamid Karimi: Too late for that now. The muster's been called.
- pq_karimi_refused == "accused":
    Narrator: After that fight, Hamid won't take anything from you.
- pq_karimi_handed:
    {
    - pq_karimi_wants == "key_bells": Hamid Karimi: Thanks for the bell.
    - pq_karimi_wants == "key_towns": Hamid Karimi: Thanks for the print.
    - pq_karimi_wants == "int_diving": Hamid Karimi: Ta for the helmet.
    - pq_karimi_wants == "int_songs": Hamid Karimi: Ta for the concertina.
    - pq_karimi_wants == "int_finds": Hamid Karimi: Thanks for the jar.
    - pq_karimi_wants == "int_bottles": Hamid Karimi: Thanks for the ship.
    - pq_karimi_wants == "int_lighthouses": Hamid Karimi: Ta for the lighthouse.
    - pq_karimi_wants == "int_charts": Hamid Karimi: Ta for the chart.
    }
    Hamid Karimi: Here. Freeze spray. #give_item:key:freeze_spray_spare
    -> errand_done
- else:
    Hamid Karimi: Keep it for now.
}
-> hub.topics

// After the hand-in (from hand_in, or from hub on the next talk if helped and not yet played).
=== errand_done ===
{ pq_karimi_helped:
    ~ karimi_found_seen = true
    Hamid Karimi: Thank you. When the Door opens, I'll show them where to climb aboard.
    Hamid Karimi: I'm going up the Door steps. I want to be in the city when he wakes.
- else:
    Hamid Karimi: Good. Thanks.
}
-> hub.topics

=== after_beaten ===
~ karimi_beaten_seen = true
-> caught_speech ->
-> hub.topics

=== after_wronged ===
-> wronged_speech ->
-> hub.topics

=== wronged_speech ===
~ karimi_wronged_seen = true
Hamid Karimi: I dreamed a city. So did thousands of people. That's all.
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
Hamid Karimi: Once the Door was open, I'd have lit my lamp and shown the ones from the sea where to climb aboard.
Hamid Karimi: I wanted to stand in the city when he wakes. You've kept me from that, nothing more.
->->
