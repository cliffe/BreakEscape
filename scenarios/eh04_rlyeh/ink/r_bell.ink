// Dr Marcus Bell: seabed surveyor, calling the sonar ranges from the mess. Polite, keen, a little fussy; talks in ranges and metres.
// Same words whoever is dealt. The only dealt text is the two rumours (r_hs_mark_* stances, set by the engine).
// Quest: his survey ranges on a USB stick by the laptop (item bell_survey_stick; steps bell_p, bell_k).
// Mark answers (RLYEH_CLUE_MATRIX s4): the player says what they found; both readings are offered, so the ink reads no deal.

// Server and engine globals
VAR pq_bell_taken = false
VAR bell_pw_given = false
VAR pq_bell_handed = false
VAR pq_bell_revealed = false
VAR pq_bell_helped = false
VAR pq_bell_lost = false
VAR pq_bell_beaten = false
VAR pq_bell_wronged = false
VAR pq_bell_ready = false
VAR pq_bell_early = false
VAR pq_bell_refused = ""
VAR se_intel_bell_e = false
VAR se_intel_bell_c = false
VAR se_intel_bell_p = false
VAR se_intel_bell_k = false
VAR hearsay_dealt = false
VAR r_hs_mark_ito_p = false
VAR r_hs_mark_brooks_k = false
VAR se_intel_hs_ito_p = false
VAR se_intel_hs_brooks_k = false
VAR pq_ito_beaten = false
VAR pq_ito_wronged = false
VAR pq_brooks_beaten = false
VAR pq_brooks_wronged = false

// Story state
VAR bell_met = false
VAR bell_job_heard = false
VAR bell_asked_e = false
VAR bell_asked_c = false
VAR bell_asked_p = false
VAR bell_asked_k = false
VAR bell_beaten_seen = false
VAR bell_wronged_seen = false
VAR bell_found_seen = false
VAR back = 0      // 0 nothing; 2 next visit opens with a return line (friendly goodbyes only)
VAR bell_lost_seen = false
VAR bell_errand_heard = false
VAR pq_finale = false

=== function bell_done() ===
~ return pq_bell_beaten or pq_bell_wronged or pq_bell_revealed

=== start ===
{ bell_met or bell_done(): -> hub }
~ bell_met = true
{ pq_bell_lost: -> hub }
Dr Marcus Bell: Marcus Bell, surveyor. I read the depths out to the bridge, so forgive me if I stop mid-sentence.
-> hub

=== hub ===
{ pq_bell_beaten and not bell_beaten_seen: -> after_beaten }
{ pq_bell_wronged and not bell_wronged_seen: -> after_wronged }
{ pq_bell_helped and not bell_found_seen: -> errand_done }
// Topics return to hub.topics, so this top runs once per visit. Done or fought: one cold line, never a return line.
{
- bell_done():
    ~ back = 0
    {
    - pq_bell_beaten:
        Dr Marcus Bell: I've nothing to add. Read your own soundings.
    - pq_bell_wronged:
        Dr Marcus Bell: I'd rather not speak to you, thank you.
    - else:
        Dr Marcus Bell: My work here is finished.
    }
- pq_bell_lost and not bell_lost_seen:
    ~ back = 0
    ~ bell_lost_seen = true
    Narrator: After that fight, Marcus won't take anything from you.
- pq_bell_lost:
    ~ back = 0
    Dr Marcus Bell: What do you want?
- back == 2:
    ~ back = 0
    // Once a finding has been put to him, the warm first opener turns cool.
    Dr Marcus Bell: {&{bell_accused():Oh. It's you.|Ah, yes. How can I help?}|Between soundings, if you're quick.|Oh, hello. What can I do?}
- back == 1:
    ~ back = 2
}
-> topics

// At most six on show: the errand slot (ask, reminder or hand-over; one at a time), the laptop, the job, the
// marks and the rumours (each a short sub-menu), and the exit. The errand slot stays sticky while it is open.
// The laptop request is once-only (*): the password note goes into the inventory and the ask cannot fail.
= topics
+ {not pq_bell_taken and not pq_bell_lost and not bell_errand_heard} [Is there anything you need? #kind:help] -> errand
+ {not pq_bell_taken and not pq_bell_lost and bell_errand_heard} [About your survey stick. #kind:help] -> errand
+ {not bell_done() and not pq_bell_lost and pq_bell_taken and pq_bell_early and not pq_bell_handed and not pq_finale} [I've got your stick. #kind:show] -> early
+ {not bell_done() and not pq_bell_lost and pq_bell_taken and pq_bell_ready and not pq_bell_handed and not pq_finale} [Here's your survey stick. #kind:show] -> give
+ {not bell_done() and not pq_bell_lost and pq_bell_taken and not pq_bell_handed and not pq_bell_ready and not pq_bell_early} [What was it you wanted? #kind:help] -> reminder
* {pq_bell_taken and not bell_pw_given} [Can I check your ranges on the laptop? #kind:ask] -> password
* {not bell_done() and not bell_job_heard} [What are you surveying? #kind:ask] -> job
+ {not bell_done() and marks_open()} [Can I ask about a few things I've found? #kind:ask] -> marks
+ {not bell_done() and rumours_open()} [What do you make of the others? #kind:ask] -> rumours
+ [I'll leave you to it. #kind:leave]
    {
    - bell_done():
        Dr Marcus Bell: Goodbye. #exit_conversation
        -> hub.topics
    - pq_bell_lost:
        #exit_conversation
        -> hub.topics
    - else:
        ~ back = 2
        Dr Marcus Bell: Thank you. Mind the cables. #exit_conversation
        -> hub
    }

// A mark question stays (+) until its finding has been said: backing out with "Nothing. Just checking."
// leaves it open. bell_asked_X is set on the finding choice. Saying a finding grants nothing.
= marks
{ not marks_open(): -> topics }
+ {se_intel_bell_e and not bell_asked_e} [About the engine room. #kind:ask] -> ask_e
+ {se_intel_bell_c and not bell_asked_c} [About the camp ashore. #kind:ask] -> ask_c
+ {se_intel_bell_p and not bell_asked_p} [About the chart on your laptop. #kind:ask] -> ask_p
+ {se_intel_bell_k and not bell_asked_k} [About your kit bag. #kind:ask] -> ask_k
+ [Something else. #kind:say] -> topics

// Rumours go into the casebook (grant_fact), so each is heard once.
= rumours
{ not rumours_open(): -> topics }
* {hearsay_dealt and not se_intel_hs_ito_p and not pq_ito_beaten and not pq_ito_wronged} [What do you make of Jun, the radio officer? #kind:ask] -> rumour_ito
* {hearsay_dealt and not se_intel_hs_brooks_k and not pq_brooks_beaten and not pq_brooks_wronged} [What's the engineer, Aaliyah, like? #kind:ask] -> rumour_brooks
+ [Something else. #kind:say] -> topics

=== function marks_open() ===
~ return (se_intel_bell_e and not bell_asked_e) or (se_intel_bell_c and not bell_asked_c) or (se_intel_bell_p and not bell_asked_p) or (se_intel_bell_k and not bell_asked_k)

=== function bell_accused() ===
~ return bell_asked_e or bell_asked_c or bell_asked_p or bell_asked_k

=== function rumours_open() ===
~ return hearsay_dealt and ((not se_intel_hs_ito_p and not pq_ito_beaten and not pq_ito_wronged) or (not se_intel_hs_brooks_k and not pq_brooks_beaten and not pq_brooks_wronged))

// Asking is not agreeing: the errand is taken on "I'll bring it." or when the player already holds the stick.
=== errand ===
{ pq_bell_early or pq_bell_ready:
    #set_global:pq_bell_taken:true
    ~ pq_bell_taken = true
    Dr Marcus Bell: Is that my survey stick? Those are my ranges. I'd like them back, please.
    -> hub.topics
}
{ bell_errand_heard:
    Dr Marcus Bell: The USB stick with my ranges. It's by the laptop.
- else:
    ~ bell_errand_heard = true
    Dr Marcus Bell: The bridge wants a depth from me every half minute. If I stop, I lose the count.
    Dr Marcus Bell: My ranges are on a USB stick by my laptop. Could you pass it to me?
}
+ [I'll bring it. #kind:help]
    #set_global:pq_bell_taken:true
    ~ pq_bell_taken = true
    Dr Marcus Bell: Thank you. I'll keep counting.
    -> hub.topics
+ [Maybe later. #kind:say]
    -> hub.topics

=== password ===
#set_global:bell_pw_given:true
~ bell_pw_given = true
#give_item:notes:bell_password_note
{ pq_bell_lost or bell_done():
    Dr Marcus Bell: There's the password. Look for yourself, and then go away.
- else:
    Dr Marcus Bell: Fair enough. I've written the password down.
}
-> hub.topics

=== job ===
~ bell_job_heard = true
Dr Marcus Bell: The seabed, until this morning. Now it's a city, and I've a chart of it on my laptop.
Dr Marcus Bell: The file is dated before the city rose. It came from the charterer, and I don't trust them any more.
-> hub.topics

=== ask_e ===
Dr Marcus Bell: The engine room? I'm not much of an engine man.
+ [Your card opened it just before a setting changed. #kind:show]
    ~ bell_asked_e = true
    Dr Marcus Bell: The depth log runs through there.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Dr Marcus Bell: Of course. Be thorough. I would.
    -> hub.topics

=== ask_c ===
Dr Marcus Bell: The people in the huts? Go on.
+ [The camp has your name and your job aboard. #kind:show]
    ~ bell_asked_c = true
    Dr Marcus Bell: They had my survey contract.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Dr Marcus Bell: I've no idea who they are, and I'd like to keep it that way.
    -> hub.topics

=== ask_p ===
Dr Marcus Bell: My chart. Yes?
+ [Your laptop sent the city chart to an address at the camp. #kind:show]
    ~ bell_asked_p = true
    Dr Marcus Bell: It's my chart. I send my charts.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Dr Marcus Bell: When you find who made it, I'd like a word with them.
    -> hub.topics

=== ask_k ===
Dr Marcus Bell: Oh. You've been through my bag.
+ [There's a map of this basin in it. #kind:show]
    ~ bell_asked_k = true
    Dr Marcus Bell: It's my survey. I make maps.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Dr Marcus Bell: I hope you found my spare glasses. I've been looking for them.
    -> hub.topics

=== rumour_ito ===
~ se_intel_hs_ito_p = true
Dr Marcus Bell: Jun is very good. He hears a ship before the radar shows it.
{ r_hs_mark_ito_p:
    Dr Marcus Bell: Jun was on the radio at dawn, reading out our position. #grant_fact:hs_ito_p
- else:
    Dr Marcus Bell: Jun was on the radio at dawn, talking to a little girl. #grant_fact:hs_ito_p
}
-> hub.rumours

=== rumour_brooks ===
~ se_intel_hs_brooks_k = true
Dr Marcus Bell: Aaliyah is the most practical person I've ever met. I mean that kindly.
{ r_hs_mark_brooks_k:
    Dr Marcus Bell: Aaliyah's bag fell open on the mud. There was a map in it. #grant_fact:hs_brooks_k
- else:
    Dr Marcus Bell: Aaliyah's bag fell open on the mud. Just spare clothes. #grant_fact:hs_brooks_k
}
-> hub.rumours

=== reminder ===
Dr Marcus Bell: The USB stick with my ranges. It's by the laptop.
-> hub.topics

=== early ===
~ back = 2
#exit_conversation
{
- not se_intel_bell_p and not se_intel_bell_k:
    Narrator: You decide to hold on to it until you've looked at Marcus's laptop in the mess and in Marcus's kit bag.
- not se_intel_bell_p:
    Narrator: You decide to hold on to it until you've looked at Marcus's laptop in the mess.
- else:
    Narrator: You decide to hold on to it until you've looked in Marcus's kit bag in the brig.
}
-> hub

=== give ===
Narrator: You hold out the survey stick. #quest:bell
{ pq_bell_refused == "kept":
    Dr Marcus Bell: Then I'll fetch it myself when I'm off watch.
    -> hub.topics
}
{ pq_bell_refused == "finale":
    Dr Marcus Bell: Too late for that now. The muster's been called.
    -> hub.topics
}
{ pq_bell_refused == "accused":
    Narrator: After that fight, Marcus won't take anything from you.
    -> hub.topics
}
{ pq_bell_refused != "":
    -> refused
}
{ pq_bell_beaten:
    -> after_beaten
}
{ pq_bell_helped:
    -> errand_done
}
{ pq_bell_handed:
    Dr Marcus Bell: Thank you. The charterer emailed me their chart. Now I can check it against my own ranges.
    -> hub.topics
}
-> refused

=== errand_done ===
~ bell_found_seen = true
Dr Marcus Bell: Thank you. The sonar's running on my ranges now.
Dr Marcus Bell: Steer by them and she'll run into the shallows.
Dr Marcus Bell: Cthulhu wakes today. I mean to be standing on his steps when he does.
-> hub.topics

=== refused ===
Narrator: That didn't go through. Try again in a moment.
-> hub.topics

=== after_beaten ===
~ bell_beaten_seen = true
-> caught_speech ->
-> hub.topics

=== after_wronged ===
-> wronged_speech ->
-> hub.topics

=== wronged_speech ===
~ bell_wronged_seen = true
Dr Marcus Bell: I was sent a chart, and I didn't trust it. That's all I did.
Dr Marcus Bell: I hope your soundings are better than your judgement.
->->

// Opened 3 s after he is knocked out (npc_ko mapping). Plays the beaten or wronged scene once, then closes;
// otherwise (fight not settled, or the scene already seen) one neutral narrator line, then closes.
=== ko_scene ===
{
- pq_bell_beaten and not bell_beaten_seen:
    ~ bell_beaten_seen = true
    -> caught_speech ->
- pq_bell_wronged and not bell_wronged_seen:
    -> wronged_speech ->
- else:
    Narrator: Marcus is out cold. #exit_conversation
    -> END
}
#exit_conversation
-> END

// His speech once he is put down as one of them (LORE_LINES_EH04 4.3).
=== caught_speech ===
Dr Marcus Bell: You'd have had false ranges from me, straight into the shallows.
Dr Marcus Bell: I wanted him awake, and I wanted to watch it happen. Now I'll miss it.
->->
