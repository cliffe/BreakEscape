// Conor Devlin: electrical officer, in the radio room. Cheeky, quick, says "Cheers".
// Same words whoever is dealt. The only dealt text is the two rumours (s_hs_mark_* stances, set by the engine).
// Quest: his Wi-Fi price list from his toolbox here; the toolbox key hangs on the engine-control hook board (item conor_price_list; steps conor_p, conor_r).
// Mark answers (SHIP_CLUE_MATRIX 3): the player states the mark they found, or says it was nothing; the ink reads no deal.

// Server and engine globals
VAR pq_conor_taken = false
VAR pq_conor_handed = false
VAR pq_conor_revealed = false
VAR pq_conor_helped = false
VAR pq_conor_lost = false
VAR pq_finale = false
VAR pq_conor_beaten = false
VAR pq_conor_wronged = false
VAR pq_conor_ready = false
VAR pq_conor_early = false
VAR pq_conor_refused = ""
// Mission global: set when a fight with him ends in a walk-away calm (npc_calmed mapping).
VAR s_conor_fought = false
VAR se_intel_conor_n = false
VAR se_intel_conor_v = false
VAR se_intel_conor_p = false
VAR se_intel_conor_r = false
VAR hearsay_dealt = false
VAR s_hs_mark_luis_p = false
VAR s_hs_mark_joan_r = false
VAR se_intel_hs_luis_p = false
VAR se_intel_hs_joan_r = false
VAR pq_luis_beaten = false
VAR pq_luis_wronged = false
VAR pq_joan_beaten = false
VAR pq_joan_wronged = false

// Story state
VAR conor_met = false
VAR conor_job_heard = false
VAR conor_asked_n = false
VAR conor_asked_v = false
VAR conor_asked_p = false
VAR conor_asked_r = false
VAR conor_beaten_seen = false
VAR conor_wronged_seen = false
VAR conor_found_seen = false
VAR conor_won_seen = false
// Goodbye said once (GB2 pattern d): 0 nothing; 1 wordless goodbye just said; 2 next visit opens with a return line.
VAR back = 0
VAR conor_lost_seen = false

=== function conor_done() ===
~ return pq_conor_beaten or pq_conor_wronged or pq_conor_revealed

// A fight lost or walked away from: no errand offered or taken after it.
=== function conor_fought() ===
~ return pq_conor_lost or s_conor_fought

// Fought, or turned the errand down after being accused: no friendly goodbye or return line.
=== function conor_cold() ===
~ return conor_fought() or pq_conor_refused == "accused"

// What the two grouped choices open onto (hub.marks, hub.rumours).
=== function conor_marks_open() ===
~ return (se_intel_conor_n and not conor_asked_n) or (se_intel_conor_v and not conor_asked_v) or (se_intel_conor_p and not conor_asked_p) or (se_intel_conor_r and not conor_asked_r)

=== function conor_rumour_luis_open() ===
~ return hearsay_dealt and not se_intel_hs_luis_p and not pq_luis_beaten and not pq_luis_wronged

=== function conor_rumour_joan_open() ===
~ return hearsay_dealt and not se_intel_hs_joan_r and not pq_joan_beaten and not pq_joan_wronged

=== function conor_rumours_open() ===
~ return conor_rumour_luis_open() or conor_rumour_joan_open()

=== start ===
{ conor_met or conor_done(): -> hub }
~ conor_met = true
{ conor_fought(): -> hub }
Conor Devlin: Conor. Electrics, radios, and the Wi-Fi everyone moans about. Sit on the stool, not the transmitter.
{ pq_conor_early or pq_conor_ready:
    Conor Devlin: Is that my price list? Cheers, I've been looking for that. #set_global:pq_conor_taken:true
    ~ pq_conor_taken = true
    -> hub
}
Conor Devlin: Do us a favour? My price list's in my toolbox, and the key's on Joan's hook board. She won't let me in. #set_global:pq_conor_taken:true
~ pq_conor_taken = true
-> hub

=== hub ===
// A wordless goodbye passes here at once: it only moves back from 1 to 2 and prints nothing.
{ back == 1:
    ~ back = 2
    -> topics
}
~ temp returning = back == 2
~ back = 0
{ pq_conor_beaten and not conor_beaten_seen: -> after_beaten }
{ pq_conor_wronged and not conor_wronged_seen: -> after_wronged }
{ pq_conor_helped and not conor_found_seen: -> errand_done }
{
- conor_done():
    {
    - pq_conor_beaten:
        Conor Devlin: Nothing more from me.
    - pq_conor_wronged:
        Conor Devlin: Don't. Just don't.
    - else:
        Conor Devlin: I'm off the clock. Go and pay for your Wi-Fi somewhere else.
    }
- conor_fought() and not conor_lost_seen:
    ~ conor_lost_seen = true
    Conor Devlin: Not after that, mate. I'll sort myself out.
// Cold after the lost line: one cold line each visit, never a friendly one.
- conor_cold():
    Conor Devlin: Yeah?
- returning:
    Conor Devlin: {&All right?|How's it going?|What can I do you for?}
}
-> topics

// Short menu (LISTS_RULE): the errand slot first, then the job, then one choice each for the marks and the rumours.
= topics
+ {not conor_done() and not conor_fought() and not pq_finale and pq_conor_taken and pq_conor_ready and not pq_conor_handed} [Here's your price list. #kind:show] -> give
+ {not conor_done() and not conor_fought() and pq_conor_taken and pq_conor_early and not pq_conor_handed} [I've got your price list. #kind:show] -> early
+ {not conor_done() and not conor_fought() and pq_conor_taken and not pq_conor_handed and not pq_conor_ready and not pq_conor_early} [What was it you needed? #kind:ask] -> reminder
* {not conor_done() and not conor_job_heard} [What does the electrical officer do? #kind:ask] -> job
+ {not conor_done() and conor_marks_open()} [I've some questions about what I found. #kind:ask] -> marks
+ {not conor_done() and conor_rumours_open()} [Can I ask about the others aboard? #kind:ask] -> rumours
+ [See you later. #kind:leave]
    // Fought or accused (and not settled): no friendly word, so the chat closes without a line.
    { conor_cold() and not conor_done():
        ~ back = 1
    - else:
        ~ back = 2
    }
    #exit_conversation
    {
    - conor_done():
        Conor Devlin: Yeah.
    - not conor_cold():
        Conor Devlin: Cheers. Mind your head on the way out.
    }
    -> hub

= marks
{ not conor_marks_open(): -> topics }
+ {se_intel_conor_n and not conor_asked_n} [About last night and the steering gear. #kind:ask] -> ask_n
+ {se_intel_conor_v and not conor_asked_v} [About the handsets on the scanner. #kind:ask] -> ask_v
+ {se_intel_conor_p and not conor_asked_p} [About your toolbox and the stores sheet. #kind:ask] -> ask_p
+ {se_intel_conor_r and not conor_asked_r} [About your cabin. #kind:ask] -> ask_r
+ [That's all I wanted to ask. #kind:say] -> topics

= rumours
{ not conor_rumours_open(): -> topics }
* {conor_rumour_luis_open()} [What's Luis like? #kind:ask] -> rumour_luis
* {conor_rumour_joan_open()} [What do you make of Joan? #kind:ask] -> rumour_joan
+ [That's all I wanted to ask. #kind:say] -> topics

=== job ===
~ conor_job_heard = true
Conor Devlin: If it's got a wire in it, it's mine. Radios, lights, alarms.
Conor Devlin: And the crew Wi-Fi, which I run on the side. Don't tell the captain what I charge.
-> hub.topics

// A mark question stays on offer until the player states the finding: his answer is not in the casebook.
=== ask_n ===
Conor Devlin: Go on, then.
* [You were down in the steering gear room last night. #kind:accuse]
    ~ conor_asked_n = true
    Conor Devlin: There's a junction box that trips.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Conor Devlin: Checking. Course you are.
    -> hub.topics

=== ask_v ===
Conor Devlin: Ooh, the scanner. What's it say?
* [A spare handset by the bridge cabinet paired with your earbuds. #kind:accuse]
    ~ conor_asked_v = true
    Conor Devlin: It's a test phone. For the Wi-Fi.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Conor Devlin: Shame. I was hoping I'd done something interesting.
    -> hub.topics

=== ask_p ===
Conor Devlin: You've been in my toolbox? Bold.
* [Network cable and cable ties the colour of the bridge cabinet's. #kind:accuse]
    ~ conor_asked_p = true
    Conor Devlin: I fix things. Things have cable ties on.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Conor Devlin: Put the screwdrivers back the right way round, yeah?
    -> hub.topics

=== ask_r ===
Conor Devlin: My cabin? It's a tip, I know.
* [There's a chart with tonight's track to the spot, and a wet oilskin. #kind:accuse]
    ~ conor_asked_r = true
    Conor Devlin: I got soaked on the aerials. The chart's the captain's.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Conor Devlin: Fair. Find my other sock while you're in there.
    -> hub.topics

=== rumour_luis ===
~ se_intel_hs_luis_p = true
Conor Devlin: Luis? Best cook I've sailed with.
{ s_hs_mark_luis_p:
    Conor Devlin: Luis goes down to the hold after the galley shuts. I've heard the hold door. #grant_fact:hs_luis_p
- else:
    Conor Devlin: Luis only goes down to the hold in the day, for stores. Never after the galley shuts. #grant_fact:hs_luis_p
}
-> hub.rumours

=== rumour_joan ===
~ se_intel_hs_joan_r = true
Conor Devlin: Joan? She'd marry that engine if it asked.
{ s_hs_mark_joan_r:
    Conor Devlin: Joan's oilskin was dripping outside her cabin this morning, and she had a chart in her hand. #grant_fact:hs_joan_r
- else:
    Conor Devlin: Joan's oilskin hasn't been wet all trip. Her cabin's all engine manuals. #grant_fact:hs_joan_r
}
-> hub.rumours

=== reminder ===
Conor Devlin: My price list. Toolbox, here. Key's on Joan's hook board.
-> hub.topics

=== early ===
~ back = 2
#exit_conversation
Narrator: You keep hold of it for now. You haven't finished checking up on Conor.
-> hub

=== give ===
Narrator: You hold out the price list. #quest:conor
{ pq_conor_refused == "kept":
    Conor Devlin: Your call. You know where I am.
    -> hub.topics
}
{ pq_conor_refused == "accused":
    ~ conor_lost_seen = true
    Conor Devlin: Not after that, mate. I'll sort myself out.
    -> hub.topics
}
{ pq_conor_refused != "":
    -> refused
}
{ pq_conor_beaten:
    -> after_beaten
}
{ pq_conor_helped:
    -> errand_done
}
{ pq_conor_handed:
    Conor Devlin: Cheers. All right, the Wi-Fi's mine and the prices are a scandal. I'll halve them. That's the whole crime.
    -> hub.topics
}
-> refused

=== errand_done ===
~ conor_found_seen = true
Conor Devlin: Cheers. The crew Wi-Fi runs straight into the autopilot, and I was the only one who knew.
Conor Devlin: We'll be over the spot on time, whatever the captain orders.
Conor Devlin: Enjoy the free Wi-Fi.
-> hub.topics

=== refused ===
Narrator: That didn't go through. Try again in a moment.
-> hub.topics

=== after_beaten ===
~ conor_beaten_seen = true
-> caught_speech ->
-> hub.topics

=== after_wronged ===
~ conor_wronged_seen = true
-> wronged_speech ->
-> hub.topics

=== wronged_speech ===
Conor Devlin: I overcharge for Wi-Fi. That's it. That's all I ever did.
->->

// Opened by the engine 5 s after he is knocked out (npc_ko mapping). Plays the beaten or wronged scene once,
// or one narrator line if the fight has not settled yet.
=== ko_scene ===
~ back = 0
{
- pq_conor_beaten and not conor_beaten_seen:
    ~ conor_beaten_seen = true
    -> caught_speech ->
- pq_conor_wronged and not conor_wronged_seen:
    ~ conor_wronged_seen = true
    -> wronged_speech ->
// Not settled yet (or already played): one plain line, so the chat never opens empty.
- else:
    Narrator: Conor is out cold.
}
#exit_conversation
-> END

// His speech once he is put down as one of them (LORE_LINES_EH03 4.3).
=== caught_speech ===
Conor Devlin: I wired the autopilot into my network. It takes its orders from there now.
Conor Devlin: She gets there on time with or without me.
->->

// For the foredeck at a loss, only if the player helped him (C4 places him). W1 first, W2 on a later talk.
=== won_speech ===
~ back = 0
{ conor_won_seen:
    Conor Devlin: Wi-Fi's still free, by the way.
- else:
    ~ conor_won_seen = true
    Conor Devlin: Right on time. I said I'd get her here.
}
+ [Leave him. #kind:leave]
    #exit_conversation
    -> won_speech

// Foredeck, after sign-off, when the player brought his errand and he was not one of them (A1).
=== helped_bow ===
~ back = 0
Conor Devlin: Cheers for the price list. I'll keep the radio going till we're clear.
+ [Leave him. #kind:leave]
    #exit_conversation
    -> helped_bow
