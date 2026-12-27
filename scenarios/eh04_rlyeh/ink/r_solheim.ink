// Ingrid Solheim: the Skerry's mate, at the Orme's wheel. Clipped, a sailor's short orders, no small talk.
// Same words whoever is dealt. The only dealt text is the two rumours (r_hs_mark_* stances, set by the engine).
// Quest: the Skerry's recorder from the radio spares drawer (item solheim_recorder; steps solheim_p, solheim_k).
// Mark answers (RLYEH_CLUE_MATRIX s4): the player says what they found; both readings are offered, so the ink reads no deal.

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
VAR se_intel_solheim_e = false
VAR se_intel_solheim_c = false
VAR se_intel_solheim_p = false
VAR se_intel_solheim_k = false
VAR hearsay_dealt = false
VAR r_hs_mark_brooks_p = false
VAR r_hs_mark_karimi_k = false
VAR se_intel_hs_brooks_p = false
VAR se_intel_hs_karimi_k = false
VAR pq_brooks_beaten = false
VAR pq_brooks_wronged = false
VAR pq_karimi_beaten = false
VAR pq_karimi_wronged = false

// Story state
VAR solheim_met = false
VAR solheim_job_heard = false
VAR solheim_asked_e = false
VAR solheim_asked_c = false
VAR solheim_asked_p = false
VAR solheim_asked_k = false
VAR solheim_beaten_seen = false
VAR solheim_wronged_seen = false
VAR solheim_found_seen = false
VAR back = 0      // 0 nothing; 2 next visit opens with a return line (friendly goodbyes only)
VAR solheim_lost_seen = false
VAR solheim_errand_heard = false
VAR pq_finale = false
// Kits: scenario globals for the technician's keylogger on the bridge PC (KITS_PATTERN s5).
VAR cap_rules_told = false
VAR r_bridge_pc_bugged = false
VAR r_bridge_pc_captured = false

=== function solheim_done() ===
~ return pq_solheim_beaten or pq_solheim_wronged or pq_solheim_revealed

=== start ===
{ solheim_met or solheim_done(): -> hub }
~ solheim_met = true
{ pq_solheim_lost: -> hub }
Ingrid Solheim: Ingrid Solheim. I steered the Skerry. Now I steer for your captain. Be quick.
-> hub

=== hub ===
{ pq_solheim_beaten and not solheim_beaten_seen: -> after_beaten }
{ pq_solheim_wronged and not solheim_wronged_seen: -> after_wronged }
{ pq_solheim_helped and not solheim_found_seen: -> errand_done }
// Topics return to hub.topics, so this top runs once per visit. Done or fought: one cold line, never a return line.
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
    Narrator: After that fight, Ingrid won't take anything from you.
- pq_solheim_lost:
    ~ back = 0
    Ingrid Solheim: What do you want?
- back == 2:
    ~ back = 0
    Ingrid Solheim: {&Say what you need.|Quick. I'm steering.|You again. Talk while I steer.}
- back == 1:
    ~ back = 2
}
-> topics

// At most six on show: the errand slot (ask, reminder or hand-over; one at a time), the job, the log check,
// the marks and the rumours (each a short sub-menu), and the exit. The errand slot stays sticky while it is open.
= topics
+ {not pq_solheim_taken and not pq_solheim_lost and not solheim_errand_heard} [Is there anything you need? #kind:help] -> errand
+ {not pq_solheim_taken and not pq_solheim_lost and solheim_errand_heard} [About the recorder. #kind:help] -> errand
+ {not solheim_done() and not pq_solheim_lost and pq_solheim_taken and pq_solheim_early and not pq_solheim_handed and not pq_finale} [I've got the recorder. #kind:show] -> early
+ {not solheim_done() and not pq_solheim_lost and pq_solheim_taken and pq_solheim_ready and not pq_solheim_handed and not pq_finale} [Here's your recorder. #kind:show] -> give
+ {not solheim_done() and not pq_solheim_lost and pq_solheim_taken and not pq_solheim_handed and not pq_solheim_ready and not pq_solheim_early} [What was it you wanted? #kind:help] -> reminder
* {not solheim_done() and not solheim_job_heard} [What happened on the Skerry? #kind:ask] -> job
* {r_bridge_pc_bugged and not r_bridge_pc_captured and cap_rules_told and not solheim_done() and not pq_solheim_lost} [Could you sign in on the bridge PC and check the log for me? #kind:trick] -> check_log
+ {not solheim_done() and marks_open()} [Can I ask about a few things I've found? #kind:ask] -> marks
+ {not solheim_done() and rumours_open()} [What do you make of the others? #kind:ask] -> rumours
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

// A mark question stays (+) until its finding has been said: backing out with "Nothing. Just checking."
// leaves it open. solheim_asked_X is set on the finding choice. Saying a finding grants nothing.
= marks
{ not marks_open(): -> topics }
+ {se_intel_solheim_e and not solheim_asked_e} [About the engine room. #kind:ask] -> ask_e
+ {se_intel_solheim_c and not solheim_asked_c} [About the camp ashore. #kind:ask] -> ask_c
+ {se_intel_solheim_p and not solheim_asked_p} [About the Skerry's depth alarm. #kind:ask] -> ask_p
+ {se_intel_solheim_k and not solheim_asked_k} [About your kit bag. #kind:ask] -> ask_k
+ [Something else. #kind:say] -> topics

// Rumours go into the casebook (grant_fact), so each is heard once.
= rumours
{ not rumours_open(): -> topics }
* {hearsay_dealt and not se_intel_hs_brooks_p and not pq_brooks_beaten and not pq_brooks_wronged} [How's Aaliyah, the engineer, getting on? #kind:ask] -> rumour_brooks
* {hearsay_dealt and not se_intel_hs_karimi_k and not pq_karimi_beaten and not pq_karimi_wronged} [What about Hamid, the lookout? #kind:ask] -> rumour_karimi
+ [Something else. #kind:say] -> topics

=== function marks_open() ===
~ return (se_intel_solheim_e and not solheim_asked_e) or (se_intel_solheim_c and not solheim_asked_c) or (se_intel_solheim_p and not solheim_asked_p) or (se_intel_solheim_k and not solheim_asked_k)

=== function rumours_open() ===
~ return hearsay_dealt and ((not se_intel_hs_brooks_p and not pq_brooks_beaten and not pq_brooks_wronged) or (not se_intel_hs_karimi_k and not pq_karimi_beaten and not pq_karimi_wronged))

// Asking is not agreeing: the errand is taken on "I'll bring it." or when the player already holds the recorder.
=== errand ===
{ pq_solheim_early or pq_solheim_ready:
    #set_global:pq_solheim_taken:true
    ~ pq_solheim_taken = true
    Ingrid Solheim: That's the Skerry's recorder you've got. I'll want it back at the wheel.
    -> hub.topics
}
{ solheim_errand_heard:
    Ingrid Solheim: The recorder. Radio spares drawer, Jun's key.
- else:
    ~ solheim_errand_heard = true
    Ingrid Solheim: The Skerry's recorder. It's in the radio spares drawer, over there. Jun has the key, and I can't leave the wheel.
    Ingrid Solheim: Bring it to me. I want to hear the Skerry's last night for myself.
}
+ [I'll bring it. #kind:help]
    #set_global:pq_solheim_taken:true
    ~ pq_solheim_taken = true
    Ingrid Solheim: Good. I'll be at the wheel.
    -> hub.topics
+ [Maybe later. #kind:say]
    -> hub.topics

=== job ===
~ solheim_job_heard = true
Ingrid Solheim: I had the watch when she was lifted. The depth alarm never went off, and I didn't look at the screen.
Ingrid Solheim: That's on me. So I steer this one and I watch every number.
-> hub.topics

// Kits: she types the shared login at the bridge PC; the keylogger catches it. Same words whoever is dealt.
=== check_log ===
#set_global:r_bridge_pc_captured:true
~ r_bridge_pc_captured = true
Ingrid Solheim: Ten seconds. Watch the heading for me.
Ingrid Solheim: There. Nothing in that log I didn't know. Back to the wheel.
-> hub.topics

=== ask_e ===
Ingrid Solheim: The engine room? What about it?
+ [Your card opened it just before a setting changed. #kind:show]
    ~ solheim_asked_e = true
    Ingrid Solheim: I was looking for the coffee.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Ingrid Solheim: Then let me steer.
    -> hub.topics

=== ask_c ===
Ingrid Solheim: The camp. Yes?
+ [The camp has your name and your job aboard. #kind:show]
    ~ solheim_asked_c = true
    Ingrid Solheim: I called them about the weather. Everyone did.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Ingrid Solheim: I've never set foot in it.
    -> hub.topics

=== ask_p ===
Ingrid Solheim: Say it.
+ [It was muted from your wheel panel, in your watch. #kind:show]
    ~ solheim_asked_p = true
    Ingrid Solheim: I never touched that panel.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Ingrid Solheim: I'll be asking myself about that alarm for a long time.
    -> hub.topics

=== ask_k ===
Ingrid Solheim: You've been in my bag.
+ [There's a map of this basin in it. #kind:show]
    ~ solheim_asked_k = true
    Ingrid Solheim: I drew it off our sounder before we crossed.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Ingrid Solheim: Fine. Put it back how you found it.
    -> hub.topics

=== rumour_brooks ===
~ se_intel_hs_brooks_p = true
Ingrid Solheim: Aaliyah fixes anything, once she's finished complaining about it.
{ r_hs_mark_brooks_p:
    Ingrid Solheim: Aaliyah answered an email at breakfast and hid the screen. #grant_fact:hs_brooks_p
- else:
    Ingrid Solheim: Aaliyah took an email straight up to the captain. #grant_fact:hs_brooks_p
}
-> hub.rumours

=== rumour_karimi ===
~ se_intel_hs_karimi_k = true
Ingrid Solheim: Hamid has the best eyes on either ship.
{ r_hs_mark_karimi_k:
    Ingrid Solheim: I saw a map in Hamid's bag. It looked like this basin. #grant_fact:hs_karimi_k
- else:
    Ingrid Solheim: Hamid packed wet clothes and a torch. Nothing else. #grant_fact:hs_karimi_k
}
-> hub.rumours

=== reminder ===
Ingrid Solheim: The recorder. Radio spares drawer, Jun's key.
-> hub.topics

=== early ===
~ back = 2
#exit_conversation
{
- not se_intel_solheim_p and not se_intel_solheim_k:
    Narrator: You decide to hold on to it until you've looked at the recorder dock on the bridge and in Ingrid's kit bag in the brig.
- not se_intel_solheim_p:
    Narrator: You decide to hold on to it until you've looked at the recorder dock on the bridge.
- else:
    Narrator: You decide to hold on to it until you've looked in Ingrid's kit bag in the brig.
}
-> hub

=== give ===
Narrator: You hold out the recorder. #quest:solheim
{ pq_solheim_refused == "kept":
    Ingrid Solheim: Then it stays where it is. I'll manage.
    -> hub.topics
}
{ pq_solheim_refused == "finale":
    Ingrid Solheim: Too late for that now. The muster's been called.
    -> hub.topics
}
{ pq_solheim_refused == "accused":
    Narrator: After that fight, Ingrid won't take anything from you.
    -> hub.topics
}
{ pq_solheim_refused != "":
    -> refused
}
{ pq_solheim_beaten:
    -> after_beaten
}
{ pq_solheim_helped:
    -> errand_done
}
{ pq_solheim_handed:
    Ingrid Solheim: Thank you. I trusted the alarm instead of the numbers. I'll keep this by the wheel and read it properly.
    -> hub.topics
}
-> refused

=== errand_done ===
~ solheim_found_seen = true
Ingrid Solheim: Thank you. Whatever that recorder holds from the Skerry's last night leaves this ship with me.
Ingrid Solheim: I've stood my last watch on your wheel.
Ingrid Solheim: I want that Door open, and I'll be on the steps to see it. Goodbye.
-> hub.topics

=== refused ===
Narrator: That didn't go through. Try again in a moment.
-> hub.topics

=== after_beaten ===
~ solheim_beaten_seen = true
-> caught_speech ->
-> hub.topics

=== after_wronged ===
-> wronged_speech ->
-> hub.topics

=== wronged_speech ===
~ solheim_wronged_seen = true
Ingrid Solheim: I missed an alarm. That's the only thing I did wrong.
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
