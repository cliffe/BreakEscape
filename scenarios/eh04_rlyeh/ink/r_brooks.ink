// Aaliyah Brooks: the Skerry's engineer, by the Orme's engine-room door. Quick, practical, dry; says "Ta".
// Same words whoever is dealt. The only dealt text is the two rumours (r_hs_mark_* stances, set by the engine).
// Quest: the printed 08:40 email from the bridge printer (item brooks_email_print; steps brooks_p, brooks_k).
// Mark answers (RLYEH_CLUE_MATRIX s4): the player says what they found; both readings are offered, so the ink reads no deal.

// Server and engine globals
VAR pq_brooks_taken = false
VAR pq_brooks_handed = false
VAR pq_brooks_revealed = false
VAR pq_brooks_helped = false
VAR pq_brooks_lost = false
VAR pq_brooks_beaten = false
VAR pq_brooks_wronged = false
VAR pq_brooks_ready = false
VAR pq_brooks_early = false
VAR pq_brooks_refused = ""
VAR se_intel_brooks_e = false
VAR se_intel_brooks_c = false
VAR se_intel_brooks_p = false
VAR se_intel_brooks_k = false
VAR hearsay_dealt = false
VAR r_hs_mark_bell_p = false
VAR r_hs_mark_solheim_k = false
VAR se_intel_hs_bell_p = false
VAR se_intel_hs_solheim_k = false
VAR pq_bell_beaten = false
VAR pq_bell_wronged = false
VAR pq_solheim_beaten = false
VAR pq_solheim_wronged = false

// Story state
VAR brooks_met = false
VAR brooks_job_heard = false
VAR brooks_asked_e = false
VAR brooks_asked_c = false
VAR brooks_asked_p = false
VAR brooks_asked_k = false
VAR brooks_beaten_seen = false
VAR brooks_wronged_seen = false
VAR brooks_found_seen = false

VAR back = 0      // 0 nothing; 2 next visit opens with a return line (friendly goodbyes only)
VAR brooks_lost_seen = false
VAR brooks_errand_heard = false
VAR pq_finale = false

=== function brooks_done() ===
~ return pq_brooks_beaten or pq_brooks_wronged or pq_brooks_revealed

=== start ===
{ brooks_met or brooks_done(): -> hub }
~ brooks_met = true
{ pq_brooks_lost: -> hub }
Aaliyah Brooks: Aaliyah. I'm the Skerry's engineer, so I'm minding this one's. Don't touch that door.
-> hub

=== hub ===
{ pq_brooks_beaten and not brooks_beaten_seen: -> after_beaten }
{ pq_brooks_wronged and not brooks_wronged_seen: -> after_wronged }
{ pq_brooks_helped and not brooks_found_seen: -> errand_done }
// Topics return to hub.topics, so this top runs once per visit. Done or fought: one cold line, never a return line.
{
- brooks_done():
    ~ back = 0
    {
    - pq_brooks_beaten:
        Aaliyah Brooks: I've said my piece. Enjoy your engine.
    - pq_brooks_wronged:
        Aaliyah Brooks: Not now. Not ever, really.
    - else:
        Aaliyah Brooks: I'm done here. Ask someone else.
    }
- pq_brooks_lost and not brooks_lost_seen:
    ~ back = 0
    ~ brooks_lost_seen = true
    Narrator: After that fight, Aaliyah won't take anything from you.
- pq_brooks_lost:
    ~ back = 0
    Aaliyah Brooks: What do you want?
- back == 2:
    ~ back = 0
    Aaliyah Brooks: {&You again. What is it this time?|Don't touch the door. What's up?|Still on this door. Go on, then.}
- back == 1:
    ~ back = 2
}
-> topics

// At most six on show: the errand slot (ask, reminder or hand-over; one at a time), the job, the marks and the
// rumours (each a short sub-menu), and the exit. The errand slot stays sticky while it is open.
= topics
+ {not pq_brooks_taken and not pq_brooks_lost and not brooks_errand_heard} [Is there anything you need? #kind:help] -> errand
+ {not pq_brooks_taken and not pq_brooks_lost and brooks_errand_heard} [About the printout. #kind:help] -> errand
+ {not brooks_done() and not pq_brooks_lost and pq_brooks_taken and pq_brooks_early and not pq_brooks_handed and not pq_finale} [I've got the printout. #kind:show] -> early
+ {not brooks_done() and not pq_brooks_lost and pq_brooks_taken and pq_brooks_ready and not pq_brooks_handed and not pq_finale} [Here's your email. #kind:show] -> give
+ {not brooks_done() and not pq_brooks_lost and pq_brooks_taken and not pq_brooks_handed and not pq_brooks_ready and not pq_brooks_early} [What was it you wanted? #kind:help] -> reminder
* {not brooks_done() and not brooks_job_heard} [What's wrong with the engine? #kind:ask] -> job
+ {not brooks_done() and marks_open()} [Can I ask about a few things I've found? #kind:ask] -> marks
+ {not brooks_done() and rumours_open()} [What do you make of the others? #kind:ask] -> rumours
+ [I'll leave you to it. #kind:leave]
    {
    - brooks_done():
        Aaliyah Brooks: Off you go. #exit_conversation
        -> hub.topics
    - pq_brooks_lost:
        #exit_conversation
        -> hub.topics
    - else:
        ~ back = 2
        Aaliyah Brooks: Ta. Shout if anything starts smoking. #exit_conversation
        -> hub
    }

// A mark question stays (+) until its finding has been said: backing out with "Nothing. Just checking."
// leaves it open. brooks_asked_X is set on the finding choice. Saying a finding grants nothing.
= marks
{ not marks_open(): -> topics }
+ {se_intel_brooks_e and not brooks_asked_e} [About the engine room. #kind:ask] -> ask_e
+ {se_intel_brooks_c and not brooks_asked_c} [About the camp ashore. #kind:ask] -> ask_c
+ {se_intel_brooks_p and not brooks_asked_p} [About the 08:40 email. #kind:ask] -> ask_p
+ {se_intel_brooks_k and not brooks_asked_k} [About your kit bag. #kind:ask] -> ask_k
+ [Something else. #kind:say] -> topics

// Rumours go into the casebook (grant_fact), so each is heard once.
= rumours
{ not rumours_open(): -> topics }
* {hearsay_dealt and not se_intel_hs_bell_p and not pq_bell_beaten and not pq_bell_wronged} [What's Dr Bell, the surveyor, like? #kind:ask] -> rumour_bell
* {hearsay_dealt and not se_intel_hs_solheim_k and not pq_solheim_beaten and not pq_solheim_wronged} [How well do you know Ingrid, at the wheel? #kind:ask] -> rumour_solheim
+ [Something else. #kind:say] -> topics

=== function marks_open() ===
~ return (se_intel_brooks_e and not brooks_asked_e) or (se_intel_brooks_c and not brooks_asked_c) or (se_intel_brooks_p and not brooks_asked_p) or (se_intel_brooks_k and not brooks_asked_k)

=== function rumours_open() ===
~ return hearsay_dealt and ((not se_intel_hs_bell_p and not pq_bell_beaten and not pq_bell_wronged) or (not se_intel_hs_solheim_k and not pq_solheim_beaten and not pq_solheim_wronged))

// Asking is not agreeing: the errand is taken on "I'll bring it." or when the player already holds the printout.
=== errand ===
{ pq_brooks_early or pq_brooks_ready:
    #set_global:pq_brooks_taken:true
    ~ pq_brooks_taken = true
    Aaliyah Brooks: That's the email with the engine login. I want that in front of me.
    -> hub.topics
}
{ brooks_errand_heard:
    Aaliyah Brooks: The 08:40 email, printed. The bridge PC's got it.
- else:
    ~ brooks_errand_heard = true
    Aaliyah Brooks: The 08:40 email reset the engine login, and I never wrote the new one down.
    Aaliyah Brooks: It prints from the bridge PC. I'm not leaving this door, so bring it me on paper.
}
+ [I'll bring it. #kind:help]
    #set_global:pq_brooks_taken:true
    ~ pq_brooks_taken = true
    Aaliyah Brooks: Ta. You know where I'll be.
    -> hub.topics
+ [Maybe later. #kind:say]
    -> hub.topics

=== job ===
~ brooks_job_heard = true
Aaliyah Brooks: Someone's changed settings under the shared login. The whole ship had it by breakfast.
Aaliyah Brooks: Seven people asked me for it. I complained twice. Nobody listens to the engineer.
-> hub.topics

=== ask_e ===
Aaliyah Brooks: Go on.
+ [Your card opened it just before a setting changed. #kind:show]
    ~ brooks_asked_e = true
    Aaliyah Brooks: It's my engine room.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Aaliyah Brooks: Check all you like. I'll be here.
    -> hub.topics

=== ask_c ===
Aaliyah Brooks: That lot? What about them?
+ [The camp has your name and your job aboard. #kind:show]
    ~ brooks_asked_c = true
    Aaliyah Brooks: They rang the Skerry for spares once.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Aaliyah Brooks: Never met them. Don't want to.
    -> hub.topics

=== ask_p ===
Aaliyah Brooks: The email. Right.
+ [It came from a fake charter address. You answered with the alarm codes. #kind:show]
    ~ brooks_asked_p = true
    Aaliyah Brooks: I answer my email. That's my job.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Aaliyah Brooks: If you find out who sent it, tell me first.
    -> hub.topics

=== ask_k ===
Aaliyah Brooks: You've had my bag open.
+ [There's a map of this basin in it. #kind:show]
    ~ brooks_asked_k = true
    Aaliyah Brooks: It came in the survey pack.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Aaliyah Brooks: Then zip it back up, please.
    -> hub.topics

=== rumour_bell ===
~ se_intel_hs_bell_p = true
Aaliyah Brooks: Bell's all right. Talks to that laptop more than to us.
{ r_hs_mark_bell_p:
    Aaliyah Brooks: Bell's laptop was sending all morning. Light never stopped. #grant_fact:hs_bell_p
- else:
    Aaliyah Brooks: Bell's laptop sat idle all morning. Not one blink. #grant_fact:hs_bell_p
}
-> hub.rumours

=== rumour_solheim ===
~ se_intel_hs_solheim_k = true
Aaliyah Brooks: Ingrid keeps herself to herself. Good sailor, mind.
{ r_hs_mark_solheim_k:
    Aaliyah Brooks: Ingrid had a map of this basin on the Skerry's chart table. #grant_fact:hs_solheim_k
- else:
    Aaliyah Brooks: I watched Ingrid pack. Clothes and a torch, that's it. #grant_fact:hs_solheim_k
}
-> hub.rumours

=== reminder ===
Aaliyah Brooks: The 08:40 email, printed. The bridge PC's got it.
-> hub.topics

=== early ===
~ back = 2
#exit_conversation
{
- not se_intel_brooks_p and not se_intel_brooks_k:
    Narrator: You decide to hold on to it until you've looked at the link mail on the bridge PC and in Aaliyah's kit bag.
- not se_intel_brooks_p:
    Narrator: You decide to hold on to it until you've looked at the link mail on the bridge PC.
- else:
    Narrator: You decide to hold on to it until you've looked in Aaliyah's kit bag in the brig.
}
-> hub

=== give ===
Narrator: You hold out the printout. #quest:brooks
{ pq_brooks_refused == "kept":
    Aaliyah Brooks: Fine. It's still in my inbox. I'll live.
    -> hub.topics
}
{ pq_brooks_refused == "finale":
    Aaliyah Brooks: Too late for that now. The muster's been called.
    -> hub.topics
}
{ pq_brooks_refused == "accused":
    Narrator: After that fight, Aaliyah won't take anything from you.
    -> hub.topics
}
{ pq_brooks_refused != "":
    -> refused
}
{ pq_brooks_beaten:
    -> after_beaten
}
{ pq_brooks_helped:
    -> errand_done
}
{ pq_brooks_handed:
    Aaliyah Brooks: Too many people have had this login. I'm changing it tonight, and nobody's getting the new one.
    -> hub.topics
}
-> refused

=== errand_done ===
~ brooks_found_seen = true
Aaliyah Brooks: Ta. That login's in the controller now, and the engine listens to me.
Aaliyah Brooks: You'll want full power out there. You won't get it from me.
Aaliyah Brooks: A dead ship in the basin when the Door opens. That's the job.
-> hub.topics

=== refused ===
Narrator: That didn't go through. Try again in a moment.
-> hub.topics

=== after_beaten ===
~ brooks_beaten_seen = true
-> caught_speech ->
-> hub.topics

=== after_wronged ===
-> wronged_speech ->
-> hub.topics

=== wronged_speech ===
~ brooks_wronged_seen = true
Aaliyah Brooks: Seven people had that login, and you picked me.
Aaliyah Brooks: When the engine plays up, don't come asking.
->->

// Opened 3 s after she is knocked out (npc_ko mapping). Plays the beaten or wronged scene once, then closes;
// otherwise (fight not settled, or the scene already seen) one neutral narrator line, then closes.
=== ko_scene ===
{
- pq_brooks_beaten and not brooks_beaten_seen:
    ~ brooks_beaten_seen = true
    -> caught_speech ->
- pq_brooks_wronged and not brooks_wronged_seen:
    -> wronged_speech ->
- else:
    Narrator: Aaliyah is out cold. #exit_conversation
    -> END
}
#exit_conversation
-> END

// Her speech once she is put down as one of them (LORE_LINES_EH04 4.2).
=== caught_speech ===
Aaliyah Brooks: Fine. I was going to trip your engine by hand the moment you needed it.
Aaliyah Brooks: Do what you like with me. I still want this ship dead in the water.
->->
