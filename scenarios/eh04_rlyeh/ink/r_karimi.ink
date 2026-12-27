// Hamid Karimi: sculptor working his passage, on lookout on the open deck. Quiet, few words, eyes on the water.
// Same words whoever is dealt. The only dealt text is the two rumours (r_hs_mark_* stances, set by the engine).
// Quest: the signal lamp from the bridge distress locker (item karimi_lamp; steps karimi_p, karimi_k).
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
VAR hearsay_dealt = false
VAR r_hs_mark_solheim_p = false
VAR r_hs_mark_ito_k = false
VAR se_intel_hs_solheim_p = false
VAR se_intel_hs_ito_k = false
VAR pq_solheim_beaten = false
VAR pq_solheim_wronged = false
VAR pq_ito_beaten = false
VAR pq_ito_wronged = false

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
VAR karimi_errand_heard = false
VAR pq_finale = false

=== function karimi_done() ===
~ return pq_karimi_beaten or pq_karimi_wronged or pq_karimi_revealed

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

// At most six on show: the errand slot (ask, reminder or hand-over; one at a time), the locker key, the job, the
// marks and the rumours (each a short sub-menu), and the exit. The errand slot stays sticky while it is open.
// The key request is once-only (*): the key goes into the inventory and the ask cannot fail.
= topics
+ {not pq_karimi_taken and not pq_karimi_lost and not karimi_errand_heard} [Is there anything you need? #kind:help] -> errand
+ {not pq_karimi_taken and not pq_karimi_lost and karimi_errand_heard} [About the lamp. #kind:help] -> errand
+ {not karimi_done() and not pq_karimi_lost and pq_karimi_taken and pq_karimi_early and not pq_karimi_handed and not pq_finale} [I've got the lamp. #kind:show] -> early
+ {not karimi_done() and not pq_karimi_lost and pq_karimi_taken and pq_karimi_ready and not pq_karimi_handed and not pq_finale} [Here's your lamp. #kind:show] -> give
+ {not karimi_done() and not pq_karimi_lost and pq_karimi_taken and not pq_karimi_handed and not pq_karimi_ready and not pq_karimi_early} [What was it you wanted? #kind:help] -> reminder
* {pq_karimi_taken and not karimi_key_given} [The locker's shut. Have you got the key? #kind:ask] -> key
* {not karimi_done() and not karimi_job_heard} [What brought you out here? #kind:ask] -> job
+ {not karimi_done() and marks_open()} [Can I ask about a few things I've found? #kind:ask] -> marks
+ {not karimi_done() and rumours_open()} [What do you make of the others? #kind:ask] -> rumours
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

// Rumours go into the casebook (grant_fact), so each is heard once.
= rumours
{ not rumours_open(): -> topics }
* {hearsay_dealt and not se_intel_hs_solheim_p and not pq_solheim_beaten and not pq_solheim_wronged} [You were on the Skerry with Ingrid, at the wheel? #kind:ask] -> rumour_solheim
* {hearsay_dealt and not se_intel_hs_ito_k and not pq_ito_beaten and not pq_ito_wronged} [What do you make of Jun, the radio officer? #kind:ask] -> rumour_ito
+ [Something else. #kind:say] -> topics

=== function marks_open() ===
~ return (se_intel_karimi_e and not karimi_asked_e) or (se_intel_karimi_c and not karimi_asked_c) or (se_intel_karimi_p and not karimi_asked_p) or (se_intel_karimi_k and not karimi_asked_k)

=== function rumours_open() ===
~ return hearsay_dealt and ((not se_intel_hs_solheim_p and not pq_solheim_beaten and not pq_solheim_wronged) or (not se_intel_hs_ito_k and not pq_ito_beaten and not pq_ito_wronged))

// Asking is not agreeing: the errand is taken on "I'll bring it." or when the player already holds the lamp.
=== errand ===
{ pq_karimi_early or pq_karimi_ready:
    #set_global:pq_karimi_taken:true
    ~ pq_karimi_taken = true
    Hamid Karimi: That's the signal lamp. I'd like it here at the rail.
    -> hub.topics
}
{ karimi_errand_heard:
    Hamid Karimi: The signal lamp. Distress locker, on the bridge.
- else:
    ~ karimi_errand_heard = true
    Hamid Karimi: The lookout can't leave the rail. There's a signal lamp in the distress locker on the bridge. With it I could light the water.
}
+ [I'll bring it. #kind:help]
    #set_global:pq_karimi_taken:true
    ~ pq_karimi_taken = true
    Hamid Karimi: Good. I'll be at the rail.
    -> hub.topics
+ [Maybe later. #kind:say]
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

=== rumour_solheim ===
~ se_intel_hs_solheim_p = true
Hamid Karimi: Ingrid takes the sea seriously. More than the rest of us.
{ r_hs_mark_solheim_p:
    Hamid Karimi: Last night I saw Ingrid's hand on the alarm panel. #grant_fact:hs_solheim_p
- else:
    Hamid Karimi: Last night Ingrid was shouting that the alarm was dead. #grant_fact:hs_solheim_p
}
-> hub.rumours

=== rumour_ito ===
~ se_intel_hs_ito_k = true
Hamid Karimi: Jun is kind. He shared his food on the mud.
{ r_hs_mark_ito_k:
    Hamid Karimi: Jun was marking a map on the walk over. Then he bagged it. #grant_fact:hs_ito_k
- else:
    Hamid Karimi: Jun's bag was light. Wet clothes and a torch, he said. #grant_fact:hs_ito_k
}
-> hub.rumours

=== reminder ===
Hamid Karimi: The signal lamp. Distress locker, on the bridge.
-> hub.topics

=== early ===
~ back = 2
#exit_conversation
{
- not se_intel_karimi_p and not se_intel_karimi_k:
    Narrator: You decide to hold on to it until you've looked at Hamid's posts on the bridge feed viewer and in Hamid's kit bag.
- not se_intel_karimi_p:
    Narrator: You decide to hold on to it until you've looked at Hamid's posts on the bridge feed viewer.
- else:
    Narrator: You decide to hold on to it until you've looked in Hamid's kit bag in the brig.
}
-> hub

=== give ===
Narrator: You hold out the lamp. #quest:karimi
{ pq_karimi_refused == "kept":
    Hamid Karimi: That's all right. My eyes are good enough.
    -> hub.topics
}
{ pq_karimi_refused == "finale":
    Hamid Karimi: Too late for that now. The muster's been called.
    -> hub.topics
}
{ pq_karimi_refused == "accused":
    Narrator: After that fight, Hamid won't take anything from you.
    -> hub.topics
}
{ pq_karimi_refused != "":
    -> refused
}
{ pq_karimi_beaten:
    -> after_beaten
}
{ pq_karimi_helped:
    -> errand_done
}
{ pq_karimi_handed:
    Hamid Karimi: Thank you. I'll hang it at the lookout. I came here to make the dream stop, and I want to see it stop.
    -> hub.topics
}
-> refused

=== errand_done ===
~ karimi_found_seen = true
Hamid Karimi: Thank you. Three flashes from the rail, and they'll know where to climb aboard.
Hamid Karimi: I'm going up the Door steps. I want to be in the city when he wakes.
-> hub.topics

=== refused ===
Narrator: That didn't go through. Try again in a moment.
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
