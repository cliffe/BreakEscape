// Jun Ito: radio officer, at the bridge radio and foghorn. Young, easy, friendly; one ear always on the set; talks about his daughter Hana.
// Same words whoever is dealt. The only dealt text is the two rumours (r_hs_mark_* stances, set by the engine).
// Quest: the spare radio handset from the radio spares drawer (item ito_handset; steps ito_p, ito_k).
// Mark answers (RLYEH_CLUE_MATRIX s4): the player says what they found; P has two readings (sent list A, router B) and a clean pick.

// Server and engine globals
VAR pq_ito_taken = false
VAR ito_key_given = false
VAR pq_ito_handed = false
VAR pq_ito_revealed = false
VAR pq_ito_helped = false
VAR pq_ito_lost = false
VAR pq_ito_beaten = false
VAR pq_ito_wronged = false
VAR pq_ito_ready = false
VAR pq_ito_early = false
VAR pq_ito_refused = ""
VAR se_intel_ito_e = false
VAR se_intel_ito_c = false
VAR se_intel_ito_p = false
VAR se_intel_ito_k = false
VAR hearsay_dealt = false
VAR r_hs_mark_karimi_p = false
VAR r_hs_mark_bell_k = false
VAR se_intel_hs_karimi_p = false
VAR se_intel_hs_bell_k = false
VAR pq_karimi_beaten = false
VAR pq_karimi_wronged = false
VAR pq_bell_beaten = false
VAR pq_bell_wronged = false

// Story state
VAR ito_met = false
VAR ito_job_heard = false
VAR ito_asked_e = false
VAR ito_asked_c = false
VAR ito_asked_p = false
VAR ito_asked_k = false
// The messages topic has two findings (sent list, router); each goes once said, the topic once both are.
VAR ito_said_p_sent = false
VAR ito_said_p_router = false
VAR ito_beaten_seen = false
VAR ito_wronged_seen = false
VAR ito_found_seen = false
VAR back = 0      // 0 nothing; 2 next visit opens with a return line (friendly goodbyes only)
VAR ito_lost_seen = false
VAR ito_errand_heard = false
VAR pq_finale = false

=== function ito_done() ===
~ return pq_ito_beaten or pq_ito_wronged or pq_ito_revealed

=== start ===
{ ito_met or ito_done(): -> hub }
~ ito_met = true
{ pq_ito_lost: -> hub }
Jun Ito: Hi. Jun, radio. Sorry, I've got one ear on the set. Go ahead.
-> hub

=== hub ===
{ pq_ito_beaten and not ito_beaten_seen: -> after_beaten }
{ pq_ito_wronged and not ito_wronged_seen: -> after_wronged }
{ pq_ito_helped and not ito_found_seen: -> errand_done }
// Topics return to hub.topics, so this top runs once per visit. Done or fought: one cold line, never a return line.
{
- ito_done():
    ~ back = 0
    {
    - pq_ito_beaten:
        Jun Ito: That's all. Listen to the static, if you like.
    - pq_ito_wronged:
        Jun Ito: No. I'm not talking to you.
    - else:
        Jun Ito: I'm off the air. Find someone else.
    }
- pq_ito_lost and not ito_lost_seen:
    ~ back = 0
    ~ ito_lost_seen = true
    Narrator: After that fight, Jun won't take anything from you.
- pq_ito_lost:
    ~ back = 0
    Jun Ito: What do you want?
- back == 2:
    ~ back = 0
    Jun Ito: {&Hello again. What's up?|Hi. One ear on the set, sorry. Yes?|Oh, hi. Go ahead.}
- back == 1:
    ~ back = 2
}
-> topics

// At most six on show: the errand slot (ask, reminder or hand-over; one at a time), the drawer, the job, the
// marks and the rumours (each a short sub-menu), and the exit. The errand slot stays sticky while it is open.
// The drawer request is once-only (*): the key goes into the inventory and the ask cannot fail.
= topics
+ {not pq_ito_taken and not pq_ito_lost and not ito_errand_heard} [Is there anything you need? #kind:help] -> errand
+ {not pq_ito_taken and not pq_ito_lost and ito_errand_heard} [About the handset. #kind:help] -> errand
+ {not ito_done() and not pq_ito_lost and pq_ito_taken and pq_ito_early and not pq_ito_handed and not pq_finale} [I've got the handset. #kind:show] -> early
+ {not ito_done() and not pq_ito_lost and pq_ito_taken and pq_ito_ready and not pq_ito_handed and not pq_finale} [Here's your handset. #kind:show] -> give
+ {not ito_done() and not pq_ito_lost and pq_ito_taken and not pq_ito_handed and not pq_ito_ready and not pq_ito_early} [What was it you wanted? #kind:help] -> reminder
* {pq_ito_taken and not ito_key_given} [How do I get into that drawer? #kind:ask] -> key
* {not ito_done() and not ito_job_heard} [Who are you talking to out here? #kind:ask] -> job
+ {not ito_done() and marks_open()} [Can I ask about a few things I've found? #kind:ask] -> marks
+ {not ito_done() and rumours_open()} [What do you make of the others? #kind:ask] -> rumours
+ [I'll leave you to it. #kind:leave]
    {
    - ito_done():
        Jun Ito: Bye. #exit_conversation
        -> hub.topics
    - pq_ito_lost:
        #exit_conversation
        -> hub.topics
    - else:
        ~ back = 2
        Jun Ito: Sure. Catch you later. #exit_conversation
        -> hub
    }

// A mark question stays (+) until its finding has been said: backing out with "Nothing. Just checking."
// leaves it open. ito_asked_X is set on the finding choice (messages: once both findings are said).
// Saying a finding grants nothing.
= marks
{ not marks_open(): -> topics }
+ {se_intel_ito_e and not ito_asked_e} [About the engine room. #kind:ask] -> ask_e
+ {se_intel_ito_c and not ito_asked_c} [About the camp ashore. #kind:ask] -> ask_c
+ {se_intel_ito_p and not ito_asked_p} [About your messages. #kind:ask] -> ask_p
+ {se_intel_ito_k and not ito_asked_k} [About your kit bag. #kind:ask] -> ask_k
+ [Something else. #kind:say] -> topics

// Rumours go into the casebook (grant_fact), so each is heard once.
= rumours
{ not rumours_open(): -> topics }
* {hearsay_dealt and not se_intel_hs_karimi_p and not pq_karimi_beaten and not pq_karimi_wronged} [Do you know Hamid, the lookout? #kind:ask] -> rumour_karimi
* {hearsay_dealt and not se_intel_hs_bell_k and not pq_bell_beaten and not pq_bell_wronged} [How do you get on with Dr Bell, the surveyor? #kind:ask] -> rumour_bell
+ [Something else. #kind:say] -> topics

=== function marks_open() ===
~ return (se_intel_ito_e and not ito_asked_e) or (se_intel_ito_c and not ito_asked_c) or (se_intel_ito_p and not ito_asked_p) or (se_intel_ito_k and not ito_asked_k)

=== function rumours_open() ===
~ return hearsay_dealt and ((not se_intel_hs_karimi_p and not pq_karimi_beaten and not pq_karimi_wronged) or (not se_intel_hs_bell_k and not pq_bell_beaten and not pq_bell_wronged))

// Asking is not agreeing: the errand is taken on "I'll bring it." or when the player already holds the handset.
=== errand ===
{ pq_ito_early or pq_ito_ready:
    #set_global:pq_ito_taken:true
    ~ pq_ito_taken = true
    Jun Ito: Oh, that's the spare handset. I'd like that here with me.
    -> hub.topics
}
{ ito_errand_heard:
    Jun Ito: The spare handset. Spares drawer, right there.
- else:
    ~ ito_errand_heard = true
    Jun Ito: I can't leave the set while ships are calling. The spare handset in that drawer would let me move about. Could you fetch it?
}
+ [I'll bring it. #kind:help]
    #set_global:pq_ito_taken:true
    ~ pq_ito_taken = true
    Jun Ito: Thanks. I'll be right here.
    -> hub.topics
+ [Maybe later. #kind:say]
    -> hub.topics

=== key ===
#set_global:ito_key_given:true
~ ito_key_given = true
#give_item:key:spares_drawer_key
{ pq_ito_lost or ito_done():
    Jun Ito: Take the key, and leave me alone.
- else:
    Jun Ito: It's locked. Here's my key.
}
-> hub.topics

=== job ===
~ ito_job_heard = true
Jun Ito: Ships, mostly. And my daughter, Hana. She's six.
Jun Ito: I don't log those calls. I pay for the channel myself, so the captain lets it go.
-> hub.topics

=== ask_e ===
Jun Ito: The engine room? What about it?
+ [Your card opened it just before a setting changed. #kind:show]
    ~ ito_asked_e = true
    Jun Ito: The radio's power runs through there.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Jun Ito: OK. I'd check me too.
    -> hub.topics

=== ask_c ===
Jun Ito: The camp? Sure, what?
+ [The camp has your name and your job aboard. #kind:show]
    ~ ito_asked_c = true
    Jun Ito: I talk to everyone on the radio.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Jun Ito: Never heard a word from them. Odd, that.
    -> hub.topics

=== ask_p ===
Jun Ito: My messages? Go on.
+ {not ito_said_p_sent} [Two of your unlogged messages went to the supply ship. #kind:show]
    ~ ito_said_p_sent = true
    ~ ito_asked_p = ito_said_p_router
    Jun Ito: I don't log my family.
    -> hub.marks
+ {not ito_said_p_router} [Your handset joined the camp router by itself at first light. #kind:show]
    ~ ito_said_p_router = true
    ~ ito_asked_p = ito_said_p_sent
    Jun Ito: I sold their clerk my old phone. Ask him.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Jun Ito: Fine. Don't tell the captain how many I send.
    -> hub.topics

=== ask_k ===
Jun Ito: You opened my bag?
+ [There's a map of this basin in it. #kind:show]
    ~ ito_asked_k = true
    Jun Ito: Somebody gave it to me at the gangway.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Jun Ito: There's a drawing from Hana in there. Don't crease it.
    -> hub.topics

=== rumour_karimi ===
~ se_intel_hs_karimi_p = true
Jun Ito: Hamid doesn't say much. He listens, though.
{ r_hs_mark_karimi_p:
    Jun Ito: Somebody paid Hamid for that carving. He won't say who. #grant_fact:hs_karimi_p
- else:
    Jun Ito: Hamid showed me his posts. Hundreds dreamed that skyline. #grant_fact:hs_karimi_p
}
-> hub.rumours

=== rumour_bell ===
~ se_intel_hs_bell_k = true
Jun Ito: Dr Bell lent me his gloves on the mud. Nice man.
{ r_hs_mark_bell_k:
    Jun Ito: Bell folded a map into his bag before we left the Skerry. #grant_fact:hs_bell_k
- else:
    Jun Ito: I carried Bell's bag over the mud. Only his overalls in it. #grant_fact:hs_bell_k
}
-> hub.rumours

=== reminder ===
Jun Ito: The spare handset. Spares drawer, right there.
-> hub.topics

=== early ===
~ back = 2
#exit_conversation
{
- not se_intel_ito_p and not se_intel_ito_k:
    Narrator: You decide to hold on to it until you've looked at Jun's messages (chart-table locker or camp router) and Jun's kit bag.
- not se_intel_ito_p:
    Narrator: You decide to hold on to it until you've looked at Jun's messages, in the chart-table locker or the camp router.
- else:
    Narrator: You decide to hold on to it until you've looked in Jun's kit bag in the brig.
}
-> hub

=== give ===
Narrator: You hold out the handset. #quest:ito
{ pq_ito_refused == "kept":
    Jun Ito: All right. I'll use the set on the bridge.
    -> hub.topics
}
{ pq_ito_refused == "finale":
    Jun Ito: Too late for that now. The muster's been called.
    -> hub.topics
}
{ pq_ito_refused == "accused":
    Narrator: After that fight, Jun won't take anything from you.
    -> hub.topics
}
{ pq_ito_refused != "":
    -> refused
}
{ pq_ito_beaten:
    -> after_beaten
}
{ pq_ito_helped:
    -> errand_done
}
{ pq_ito_handed:
    Jun Ito: Thank you. Now I can ring Hana without missing a call.
    -> hub.topics
}
-> refused

=== errand_done ===
~ ito_found_seen = true
Jun Ito: Thank you. I'll sound the horn for them, so they know you're coming.
Jun Ito: And no call for help leaves this ship. Not while I'm on the set.
-> hub.topics

=== refused ===
Narrator: That didn't go through. Try again in a moment.
-> hub.topics

=== after_beaten ===
~ ito_beaten_seen = true
-> caught_speech ->
-> hub.topics

=== after_wronged ===
-> wronged_speech ->
-> hub.topics

=== wronged_speech ===
~ ito_wronged_seen = true
Jun Ito: I called my daughter. That's all I did.
Jun Ito: Who's on the radio now?
->->

// Opened 3 s after he is knocked out (npc_ko mapping). Plays the beaten or wronged scene once, then closes;
// otherwise (fight not settled, or the scene already seen) one neutral narrator line, then closes.
=== ko_scene ===
{
- pq_ito_beaten and not ito_beaten_seen:
    ~ ito_beaten_seen = true
    -> caught_speech ->
- pq_ito_wronged and not ito_wronged_seen:
    -> wronged_speech ->
- else:
    Narrator: Jun is out cold. #exit_conversation
    -> END
}
#exit_conversation
-> END

// His speech once he is put down as one of them (LORE_LINES_EH04 4.4).
=== caught_speech ===
Jun Ito: Your radio was mine to jam. No call for help would have got out.
Jun Ito: I wanted the air silent until it was too late to warn anyone. That hasn't changed.
->->
