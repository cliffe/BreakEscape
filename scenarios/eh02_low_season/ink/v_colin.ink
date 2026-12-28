// Colin Thwaite: angler, a regular. Lounge, by the bar; room 18.
// Same words whoever is dealt. The only dealt text is the two rumours (v_hs_mark_* stances, set by the engine).
// Quest: his key ring from the kitchen key safe (item brass_key_ring; steps colin_p, colin_r).

// Server and engine globals
VAR pq_v_colin_taken = false
VAR pq_v_colin_handed = false
VAR pq_v_colin_revealed = false
VAR pq_v_colin_beaten = false
VAR pq_v_colin_wronged = false
VAR pq_v_colin_lost = false
VAR pq_v_colin_ready = false
VAR pq_v_colin_early = false
VAR pq_v_colin_refused = ""
VAR hearsay_dealt = false
VAR v_hs_mark_lorna_p = false
VAR v_hs_mark_samira_r = false
VAR se_intel_hs_lorna_p = false
VAR se_intel_hs_samira_r = false

// Story state
VAR colin_met = false
VAR colin_job_heard = false
VAR colin_night_heard = false
VAR colin_box_heard = false
VAR colin_tide_heard = false
VAR colin_beaten_seen = false
VAR colin_wronged_seen = false
VAR colin_found_seen = false
VAR colin_cleared_seen = false
VAR colin_lost_seen = false
// Set while the hand-over warning is on screen, so a reopen shows it again
VAR colin_confirm_open = false
// Goodbye said once: 0 nothing; 1 wordless goodbye just said; 2 next visit opens with a return line
VAR back = 0

// The other four, for his one line after anyone is knocked out (v_colin_saw_ko) and to drop rumours about anyone down
VAR v_colin_saw_ko = false
VAR pq_v_samira_beaten = false
VAR pq_v_samira_wronged = false
VAR pq_v_rhys_beaten = false
VAR pq_v_rhys_wronged = false
VAR pq_v_grace_beaten = false
VAR pq_v_grace_wronged = false
VAR pq_v_lorna_beaten = false
VAR pq_v_lorna_wronged = false

=== function colin_done() ===
~ return pq_v_colin_beaten or pq_v_colin_wronged or pq_v_colin_revealed

=== function others_down() ===
~ return pq_v_samira_beaten or pq_v_samira_wronged or pq_v_rhys_beaten or pq_v_rhys_wronged or pq_v_grace_beaten or pq_v_grace_wronged or pq_v_lorna_beaten or pq_v_lorna_wronged

=== function rumour_lorna_open() ===
~ return hearsay_dealt and not se_intel_hs_lorna_p and not pq_v_lorna_beaten and not pq_v_lorna_wronged

=== function rumour_samira_open() ===
~ return hearsay_dealt and not se_intel_hs_samira_r and not pq_v_samira_beaten and not pq_v_samira_wronged

=== start ===
{ colin_met or colin_done(): -> hub }
~ colin_met = true
// A fight lost before they met has dropped the errand; hub has his line for it
{ pq_v_colin_lost: -> hub }
Colin Thwaite: Evening. Colin. Room eighteen, same week every November for twenty years.
Colin Thwaite: You couldn't do me a favour? I left my key ring at the desk and Lorna's put it in the kitchen key safe. She keeps meaning to fetch it.
Colin Thwaite: It's got the van and the boat shed on it. I'd like it back before the morning tide.
-> offer

// Asked again from the hub after "Maybe later."
=== reoffer ===
Colin Thwaite: My key ring, from the kitchen key safe. I'd still like it back before the morning tide.
-> offer

// The errand is accepted only by "I'll keep an eye out" or "I've already got it" (the tag for the casebook, the
// ink set too: the tag applies after the next choices are built). The question shows once and comes back here.
=== offer ===
+ {not pq_v_colin_lost and not pq_v_colin_early and not pq_v_colin_ready} [I'll keep an eye out for it. #kind:help]
    Colin Thwaite: Good of you. I'll be here, or on the wall. #set_global:pq_v_colin_taken:true
    ~ pq_v_colin_taken = true
    -> hub
+ {not pq_v_colin_lost and (pq_v_colin_early or pq_v_colin_ready)} [I've already got it. #kind:show]
    #set_global:pq_v_colin_taken:true
    ~ pq_v_colin_taken = true
    -> already
* {not colin_tide_heard} [What's so special about the morning tide? #kind:ask]
    ~ colin_tide_heard = true
    Colin Thwaite: The bass come in on the turn. Miss it and you've driven up here for nothing.
    -> offer
+ [Maybe later. #kind:leave]
    ~ back = 2
    #exit_conversation
    Colin Thwaite: Right you are.
    -> hub

=== hub ===
{ pq_v_colin_beaten and not colin_beaten_seen: -> after_beaten }
{ pq_v_colin_wronged and not colin_wronged_seen: -> after_wronged }
{ pq_v_colin_revealed and not pq_v_colin_beaten and not colin_found_seen: -> after_found_out }
{ pq_v_colin_handed and not colin_done() and not colin_cleared_seen: -> after_cleared }
{ pq_v_colin_lost and not colin_lost_seen and not colin_done(): -> after_lost }
{ not v_colin_saw_ko and others_down() and not colin_done(): -> saw_ko }
// Return line after a goodbye (after the event jumps above, which set back = 0). Nothing friendly once he has been
// fought or accused, or has beaten the player.
{
- back == 2:
    ~ back = 0
    { colin_done():
        Colin Thwaite: I'm not talking to you.
    - else:
        { pq_v_colin_lost:
            Colin Thwaite: Come back for another go?
        - else:
            Colin Thwaite: {&Still about, then?|Oh, it's you.|Go on, what is it?}
        }
    }
- back == 1:
    ~ back = 2
- else:
    { colin_done():
        Colin Thwaite: I'm not talking to you.
    }
}
-> topics

= topics
+ {pq_v_colin_beaten and not colin_beaten_seen} [It's over, Colin. #kind:accuse] -> after_beaten
+ {pq_v_colin_wronged and not colin_wronged_seen} [I got it wrong. I'm sorry. #kind:say] -> after_wronged
+ {pq_v_colin_revealed and not pq_v_colin_beaten and not colin_found_seen} [I know what you are now. #kind:accuse] -> after_found_out
// The errand first (a found key ring goes at the top), then his topics, the two rumours behind one choice, the exit.
+ {not pq_v_colin_lost and not colin_done() and pq_v_colin_early and not pq_v_colin_ready and not pq_v_colin_handed} [I've got your key ring. #kind:show] -> early
+ {not pq_v_colin_lost and not colin_done() and pq_v_colin_ready and not pq_v_colin_handed} [I've got your key ring. #kind:show] -> hand_over
+ {not pq_v_colin_lost and not colin_done() and not pq_v_colin_taken and not pq_v_colin_handed and not pq_v_colin_ready and not pq_v_colin_early} [Did you need something? #kind:help] -> reoffer
+ {not pq_v_colin_lost and not colin_done() and pq_v_colin_taken and not pq_v_colin_handed and not pq_v_colin_ready and not pq_v_colin_early} [What was it you wanted fetching? #kind:help] -> reminder
* {not colin_done() and not colin_job_heard} [Why Innsmouth, of all places? #kind:ask] -> job
* {not colin_done() and not colin_night_heard} [Where were you last night? #kind:ask] -> night
* {not colin_done() and not colin_box_heard} [Where do you keep your fishing gear? #kind:ask] -> box
+ {not colin_done() and (rumour_lorna_open() or rumour_samira_open())} [Ask about the other guests. #kind:ask] -> guests
+ [I'll let you get on. #kind:leave]
    ~ back = 2
    #exit_conversation
    { colin_done():
        Colin Thwaite: Go on, then.
    - else:
        Colin Thwaite: Tight lines.
    }
    -> hub

// The two rumours, one short sub-menu with a way back. A stitch of hub, so a reopen goes through the hub's checks.
= guests
* {not colin_done() and rumour_lorna_open()} [What do you make of Lorna? #kind:ask] -> rumour_lorna
* {not colin_done() and rumour_samira_open()} [Have you met Samira, the tour leader? #kind:ask] -> rumour_samira
+ [Never mind. #kind:say] -> topics

// His one line after the player accused him and lost the fight. The same whether he is one of them or not.
=== after_lost ===
~ back = 0
~ colin_lost_seen = true
Colin Thwaite: You want to pick on someone slower next time.
{ pq_v_colin_taken and not pq_v_colin_handed:
    Colin Thwaite: And never mind my keys. I'll sort them out myself.
}
-> hub

=== job ===
~ colin_job_heard = true
Colin Thwaite: The harbour wall. Best bass fishing on this coast in November, and nobody else wants it.
Colin Thwaite: The town's not friendly, but the fish don't mind, and neither do I.
-> hub.topics

=== night ===
~ colin_night_heard = true
Colin Thwaite: In here with a pint till ten, then bed. I'm up at five for the tide.
Colin Thwaite: Same as every night I'm here. I'm not exciting.
-> hub.topics

=== box ===
~ colin_box_heard = true
Colin Thwaite: Rods in the van. The tackle box lives in the laundry, it stinks the room out otherwise.
Colin Thwaite: Padlocked. I lost a good reel in this hotel once.
-> hub.topics

=== rumour_lorna ===
~ se_intel_hs_lorna_p = true
Colin Thwaite: Lorna works hard, I'll give her that.
{ v_hs_mark_lorna_p:
    Colin Thwaite: The water man asked Lorna for cash, no order number. She signed anyway. #grant_fact:hs_lorna_p
- else:
    Colin Thwaite: The water man had an order number from head office. Lorna checked it. #grant_fact:hs_lorna_p
}
-> hub.topics

=== rumour_samira ===
~ se_intel_hs_samira_r = true
Colin Thwaite: To nod to. She runs that coach party like a sergeant.
{ v_hs_mark_samira_r:
    Colin Thwaite: The housekeeper had Samira's room open. I saw her tour itinerary on the desk, tonight's high water ringed. #grant_fact:hs_samira_r
- else:
    Colin Thwaite: The housekeeper had Samira's room open. Her tour itinerary on the desk, nothing else. #grant_fact:hs_samira_r
}
-> hub.topics

=== reminder ===
Colin Thwaite: My key ring. It's in the key safe in the kitchen. Van and boat shed.
-> hub.topics

=== early ===
~ back = 2
#exit_conversation
Narrator: You decide to hold on to it until you've looked at Colin's tackle box and his room.
-> hub

=== already ===
{ pq_v_colin_ready: -> hand_over }
-> early

=== hand_over ===
{ colin_confirm_open:
    Narrator: You still have it. Once you hand it over, you can't take it back. If he's one of them, you'll have helped them.
- else:
    ~ colin_confirm_open = true
    Colin Thwaite: That's the one. Where did you find it?
    Narrator: Once you hand it over, you can't take it back. If he's one of them, you'll have helped them.
}
+ [Not just yet. #kind:say]
    ~ colin_confirm_open = false
    Colin Thwaite: Suit yourself. I'll ask the kitchen again in the morning.
    -> hub.topics
+ [Here you are. #kind:show]
    ~ colin_confirm_open = false
    -> give

=== give ===
Narrator: You give Colin the key ring. #quest:v_colin
{ pq_v_colin_refused != "":
    -> refused
}
{ pq_v_colin_revealed:
    -> quest_speech ->
    Colin Thwaite: I'll be singing all the way. Father Dagon likes to hear them coming.
    -> hub.topics
}
Colin Thwaite: Thank you. The square one's the van. I'll be on the wall at six.
Colin Thwaite: Twenty years, and nobody here has ever fetched me so much as a towel.
-> hub.topics

=== refused ===
Narrator: That didn't go through. Try again in a moment.
-> hub.topics

=== after_cleared ===
~ back = 0
~ colin_cleared_seen = true
Colin Thwaite: The keys are back on my belt, and that's where they're staying. If I catch anything tomorrow, you're having one.
-> hub.topics

=== after_found_out ===
~ back = 0
~ colin_found_seen = true
Colin Thwaite: So you know. The boat's fuelled and the gate's open. Go and sit down.
-> hub.topics

// Opened by his own npc_ko mapping, 5 s after he goes down (once the server has settled the fight).
// A fight that settles later than that finds neither global set: one plain line that says nothing of guilt, and the chat closes.
=== ko_scene ===
~ back = 0
{ pq_v_colin_beaten and not colin_beaten_seen: -> after_beaten }
{ pq_v_colin_wronged and not colin_wronged_seen: -> after_wronged }
Narrator: Colin is out cold. #exit_conversation
-> END

=== after_beaten ===
~ back = 0
~ colin_beaten_seen = true
-> caught_speech ->
Colin Thwaite: They've all heard the tune tonight. They'll sing their own way down. #exit_conversation
-> END

=== after_wronged ===
~ back = 0
~ colin_wronged_seen = true
Colin Thwaite: Twenty years I've come here. I don't know what you thought I'd done.
Colin Thwaite: Leave me be. #exit_conversation
-> END

// His one line after another guest is knocked out. Names nobody; true whether he is one of them or not.
=== saw_ko ===
~ back = 0
Colin Thwaite: I heard about that. Keep your hands to yourself while we talk, eh?
~ v_colin_saw_ko = true
-> hub.topics

// His speech once he is put down as a cultist (lore plan 6.4).
=== caught_speech ===
Colin Thwaite: Twenty Novembers I've sung at the Homecoming. Tonight I was to lead it, down the slipway to Father Dagon.
->->

// His speech after a hand-in that reveals him (lore plan 6.4).
=== quest_speech ===
Colin Thwaite: Lovely. That's the van, the boat shed and the slipway gate, and they're all mine again.
Colin Thwaite: Some of them can't manage the walk. I'll row those out to the reef myself.
->->
