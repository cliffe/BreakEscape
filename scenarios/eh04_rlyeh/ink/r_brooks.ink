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

VAR brooks_left = false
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
{ brooks_done():
    {
    - pq_brooks_beaten:
        Aaliyah Brooks: I've said my piece. Enjoy your engine.
    - pq_brooks_wronged:
        Aaliyah Brooks: Not now. Not ever, really.
    - else:
        Aaliyah Brooks: I'm done here. Ask someone else.
    }
}
{ not brooks_done():
    {
    - pq_brooks_lost and not brooks_lost_seen:
        ~ brooks_lost_seen = true
        ~ brooks_left = false
        Narrator: After that fight, Aaliyah won't take anything from you.
    - pq_brooks_lost:
        ~ brooks_left = false
        Aaliyah Brooks: What do you want?
    - brooks_left:
        ~ brooks_left = false
        Aaliyah Brooks: You again. What is it this time?
    }
}
-> topics

= topics
+ {not pq_brooks_taken and not pq_brooks_lost and not brooks_errand_heard} [Is there anything you need?] -> errand
+ {not pq_brooks_taken and not pq_brooks_lost and brooks_errand_heard} [About the printout.] -> errand
+ {not brooks_done() and not brooks_job_heard} [What's wrong with the engine?] -> job
+ {not brooks_done() and se_intel_brooks_e and not brooks_asked_e} [About the engine room.] -> ask_e
+ {not brooks_done() and se_intel_brooks_c and not brooks_asked_c} [About the camp ashore.] -> ask_c
+ {not brooks_done() and se_intel_brooks_p and not brooks_asked_p} [About the 08:40 email.] -> ask_p
+ {not brooks_done() and se_intel_brooks_k and not brooks_asked_k} [About your kit bag.] -> ask_k
+ {not brooks_done() and hearsay_dealt and not se_intel_hs_bell_p and not pq_bell_beaten and not pq_bell_wronged} [What's Dr Bell, the surveyor, like?] -> rumour_bell
+ {not brooks_done() and hearsay_dealt and not se_intel_hs_solheim_k and not pq_solheim_beaten and not pq_solheim_wronged} [How well do you know Ingrid, at the wheel?] -> rumour_solheim
+ {not brooks_done() and not pq_brooks_lost and pq_brooks_taken and not pq_brooks_handed and not pq_brooks_ready and not pq_brooks_early} [What was it you wanted?] -> reminder
+ {not brooks_done() and not pq_brooks_lost and pq_brooks_taken and pq_brooks_early and not pq_brooks_handed and not pq_finale} [I've got the printout.] -> early
+ {not brooks_done() and not pq_brooks_lost and pq_brooks_taken and pq_brooks_ready and not pq_brooks_handed and not pq_finale} [Here's your email.] -> give
+ [I'll leave you to it.]
    ~ brooks_left = true
    #exit_conversation
    {
    - brooks_done():
        Aaliyah Brooks: Off you go.
    - not pq_brooks_lost:
        Aaliyah Brooks: Ta. Shout if anything starts smoking.
    }
    -> hub.topics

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
+ [I'll bring it.]
    #set_global:pq_brooks_taken:true
    ~ pq_brooks_taken = true
    Aaliyah Brooks: Ta. You know where I'll be.
    -> hub.topics
+ [Maybe later.]
    -> hub.topics

=== job ===
~ brooks_job_heard = true
Aaliyah Brooks: Someone's changed settings under the shared login. The whole ship had it by breakfast.
Aaliyah Brooks: Seven people asked me for it. I complained twice. Nobody listens to the engineer.
-> hub.topics

=== ask_e ===
~ brooks_asked_e = true
Aaliyah Brooks: Go on.
+ [Your card opened it just before a setting changed.]
    Aaliyah Brooks: It's my engine room.
    -> hub.topics
+ [Nothing. Just checking.]
    Aaliyah Brooks: Check all you like. I'll be here.
    -> hub.topics

=== ask_c ===
~ brooks_asked_c = true
Aaliyah Brooks: That lot? What about them?
+ [The camp has your name and your job aboard.]
    Aaliyah Brooks: They rang the Skerry for spares once.
    -> hub.topics
+ [Nothing. Just checking.]
    Aaliyah Brooks: Never met them. Don't want to.
    -> hub.topics

=== ask_p ===
~ brooks_asked_p = true
Aaliyah Brooks: The email. Right.
+ [It came from a fake charter address. You answered with the alarm codes.]
    Aaliyah Brooks: I answer my email. That's my job.
    -> hub.topics
+ [Nothing. Just checking.]
    Aaliyah Brooks: If you find out who sent it, tell me first.
    -> hub.topics

=== ask_k ===
~ brooks_asked_k = true
Aaliyah Brooks: You've had my bag open.
+ [There's a map of this basin in it.]
    Aaliyah Brooks: It came in the survey pack.
    -> hub.topics
+ [Nothing. Just checking.]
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
-> hub.topics

=== rumour_solheim ===
~ se_intel_hs_solheim_k = true
Aaliyah Brooks: Ingrid keeps herself to herself. Good sailor, mind.
{ r_hs_mark_solheim_k:
    Aaliyah Brooks: Ingrid had a map of this basin on the Skerry's chart table. #grant_fact:hs_solheim_k
- else:
    Aaliyah Brooks: I watched Ingrid pack. Clothes and a torch, that's it. #grant_fact:hs_solheim_k
}
-> hub.topics

=== reminder ===
Aaliyah Brooks: The 08:40 email, printed. The bridge PC's got it.
-> hub.topics

=== early ===
~ brooks_left = true
#exit_conversation
{
- not se_intel_brooks_p and not se_intel_brooks_k:
    Narrator: You decide to hold on to it until you've looked at the link mail on the bridge PC and in Aaliyah's kit bag.
- not se_intel_brooks_p:
    Narrator: You decide to hold on to it until you've looked at the link mail on the bridge PC.
- else:
    Narrator: You decide to hold on to it until you've looked in Aaliyah's kit bag in the brig.
}
-> hub.topics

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
// closes silently if the fight has not settled either way.
=== ko_scene ===
{
- pq_brooks_beaten and not brooks_beaten_seen:
    ~ brooks_beaten_seen = true
    -> caught_speech ->
- pq_brooks_wronged and not brooks_wronged_seen:
    -> wronged_speech ->
}
#exit_conversation
-> END

// Her speech once she is put down as one of them (LORE_LINES_EH04 4.2).
=== caught_speech ===
Aaliyah Brooks: Fine. I was going to trip your engine by hand the moment you needed it.
Aaliyah Brooks: Do what you like with me. I still want this ship dead in the water.
->->
