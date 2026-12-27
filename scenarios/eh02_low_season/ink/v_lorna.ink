// Lorna Petrie: hotel manager, on the lobby desk; lives in (staff_room).
// Same words whoever is dealt. The only dealt text is the two rumours (v_hs_mark_* stances, set by the engine).
// Quest: the head office letter with the real switchboard (item ho_letter, back-office filing tray; steps lorna_p, lorna_r).
// Her first meeting tells the player that room 12's bolt sticks and the housekeeper has the master key:
// v_lorna_bolt_told, which the housekeeper's good pretext needs.

// Server and engine globals
VAR pq_v_lorna_taken = false
VAR pq_v_lorna_handed = false
VAR pq_v_lorna_revealed = false
VAR pq_v_lorna_beaten = false
VAR pq_v_lorna_wronged = false
VAR pq_v_lorna_lost = false
VAR pq_v_lorna_ready = false
VAR pq_v_lorna_early = false
VAR pq_v_lorna_refused = ""
VAR hearsay_dealt = false
VAR v_hs_mark_samira_p = false
VAR v_hs_mark_rhys_r = false
VAR se_intel_hs_samira_p = false
VAR se_intel_hs_rhys_r = false
VAR v_lorna_bolt_told = false

// Story state
VAR lorna_met = false
VAR lorna_job_heard = false
VAR lorna_night_heard = false
VAR lorna_water_heard = false
VAR lorna_why_heard = false
VAR lorna_beaten_seen = false
VAR lorna_wronged_seen = false
VAR lorna_found_seen = false
VAR lorna_cleared_seen = false
VAR lorna_lost_seen = false
// Set while the hand-over warning is on screen, so a reopen shows it again
VAR lorna_confirm_open = false
// Goodbye said once: 0 nothing; 1 wordless goodbye just said; 2 next visit opens with a return line
VAR back = 0

// The other four, for her one line after anyone is knocked out (v_lorna_saw_ko) and to drop rumours about anyone down
VAR v_lorna_saw_ko = false
VAR pq_v_samira_beaten = false
VAR pq_v_samira_wronged = false
VAR pq_v_rhys_beaten = false
VAR pq_v_rhys_wronged = false
VAR pq_v_grace_beaten = false
VAR pq_v_grace_wronged = false
VAR pq_v_colin_beaten = false
VAR pq_v_colin_wronged = false

=== function lorna_done() ===
~ return pq_v_lorna_beaten or pq_v_lorna_wronged or pq_v_lorna_revealed

=== function others_down() ===
~ return pq_v_samira_beaten or pq_v_samira_wronged or pq_v_rhys_beaten or pq_v_rhys_wronged or pq_v_grace_beaten or pq_v_grace_wronged or pq_v_colin_beaten or pq_v_colin_wronged

=== function rumour_samira_open() ===
~ return hearsay_dealt and not se_intel_hs_samira_p and not pq_v_samira_beaten and not pq_v_samira_wronged

=== function rumour_rhys_open() ===
~ return hearsay_dealt and not se_intel_hs_rhys_r and not pq_v_rhys_beaten and not pq_v_rhys_wronged

=== start ===
{ lorna_met or lorna_done(): -> hub }
~ lorna_met = true
{ pq_v_lorna_lost and not lorna_lost_seen: -> after_lost -> }
Lorna Petrie: Evening. You're in twelve, off the landing. The door's open.
Lorna Petrie: The bolt's being replaced, so it sticks. If it jams, the housekeeper has the master key. #set_global:v_lorna_bolt_told:true
~ v_lorna_bolt_told = true
+ [Thanks. Quiet tonight? #kind:ask]
    Lorna Petrie: A few guests and a coach party asleep upstairs. In November that's a crowd.
    -> offer
+ [Anything else I should know? #kind:ask]
    Lorna Petrie: Breakfast is seven till nine. Don't go on the slipway after dark, it's slick.
    -> offer
+ [I'll find my own way. #kind:leave]
    ~ back = 2
    #exit_conversation
    Lorna Petrie: Shout if you need anything.
    -> hub

= offer
// A fight lost before they met has dropped the errand
{ pq_v_lorna_lost: -> hub }
Lorna Petrie: Actually, while you're here. Head office gave me a number that just rings out.
{ pq_v_lorna_early or pq_v_lorna_ready:
    Lorna Petrie: They sent a letter with the proper switchboard on it. Have you seen it lying about?
- else:
    Lorna Petrie: There's a letter from them in the back-office filing tray with the proper switchboard on it. I can't leave the desk to dig for it. Would you?
}
-> offer_choices

// The errand is accepted only by "I'll have a look" or "I've already got it" (the tag for the casebook, the ink
// set too: the tag applies after the next choices are built). The question shows once and comes back here.
=== offer_choices ===
+ {not pq_v_lorna_lost and not pq_v_lorna_early and not pq_v_lorna_ready} [I'll have a look. #kind:help]
    Lorna Petrie: Thank you. It's on their letterhead, you can't miss the crest. #set_global:pq_v_lorna_taken:true
    ~ pq_v_lorna_taken = true
    -> hub
+ {not pq_v_lorna_lost and (pq_v_lorna_early or pq_v_lorna_ready)} [I've already got it. #kind:show]
    #set_global:pq_v_lorna_taken:true
    ~ pq_v_lorna_taken = true
    -> already
* {not lorna_why_heard} [What do you need head office for? #kind:ask]
    ~ lorna_why_heard = true
    Lorna Petrie: Questions they'd rather I didn't ask. I'd still like someone to answer the phone.
    -> offer_choices
+ [Maybe later. #kind:leave]
    ~ back = 2
    #exit_conversation
    Lorna Petrie: No rush. I'm here till eleven.
    -> hub

=== hub ===
{ pq_v_lorna_beaten and not lorna_beaten_seen: -> after_beaten }
{ pq_v_lorna_wronged and not lorna_wronged_seen: -> after_wronged }
{ pq_v_lorna_revealed and not pq_v_lorna_beaten and not lorna_found_seen: -> after_found_out }
{ pq_v_lorna_handed and not lorna_done() and not lorna_cleared_seen: -> after_cleared }
{ pq_v_lorna_lost and not lorna_lost_seen and not lorna_done(): -> after_lost -> }
{ not v_lorna_saw_ko and others_down() and not lorna_done(): -> saw_ko }
// Return line after a goodbye (after the event jumps above, which set back = 0). Nothing friendly once she has been
// fought or accused, or has beaten the player.
{
- back == 2:
    ~ back = 0
    { lorna_done():
        Lorna Petrie: What now?
    - else:
        { pq_v_lorna_lost:
            Lorna Petrie: Stay that side of the desk. What is it?
        - else:
            Lorna Petrie: {&You're back. Need something?|Need anything from the desk?|Yes?}
        }
    }
- back == 1:
    ~ back = 2
- else:
    { lorna_done():
        Lorna Petrie: What now?
    }
}
-> topics

= topics
+ {pq_v_lorna_beaten and not lorna_beaten_seen} [It's over, Lorna. #kind:accuse] -> after_beaten
+ {pq_v_lorna_wronged and not lorna_wronged_seen} [I got it wrong. I'm sorry. #kind:say] -> after_wronged
+ {pq_v_lorna_revealed and not pq_v_lorna_beaten and not lorna_found_seen} [I know what you are now. #kind:accuse] -> after_found_out
// The errand first (a found letter goes at the top), then her topics, the two rumours behind one choice, the exit.
+ {not pq_v_lorna_lost and not lorna_done() and pq_v_lorna_early and not pq_v_lorna_ready and not pq_v_lorna_handed} [I've got the head office letter. #kind:show] -> early
+ {not pq_v_lorna_lost and not lorna_done() and pq_v_lorna_ready and not pq_v_lorna_handed} [I've got the head office letter. #kind:show] -> hand_over
+ {not pq_v_lorna_lost and not lorna_done() and not pq_v_lorna_taken and not pq_v_lorna_handed and not pq_v_lorna_ready and not pq_v_lorna_early} [Did you need something? #kind:help] -> start.offer
+ {not pq_v_lorna_lost and not lorna_done() and pq_v_lorna_taken and not pq_v_lorna_handed and not pq_v_lorna_ready and not pq_v_lorna_early} [What was that letter again? #kind:help] -> reminder
* {not lorna_done() and not lorna_job_heard} [How long have you run this place? #kind:ask] -> job
* {not lorna_done() and not lorna_night_heard} [Where were you last night? #kind:ask] -> night
* {not lorna_done() and not lorna_water_heard} [Who brings the bottled water? #kind:ask] -> water
+ {not lorna_done() and (rumour_samira_open() or rumour_rhys_open())} [Ask about the other guests. #kind:ask] -> guests
+ [I'll let you get on. #kind:leave]
    ~ back = 2
    #exit_conversation
    { lorna_done():
        Lorna Petrie: Yes. Off you go.
    - else:
        Lorna Petrie: Desk's here if you need it.
    }
    -> hub

// The two rumours, one short sub-menu with a way back. A stitch of hub, so a reopen goes through the hub's checks.
= guests
* {not lorna_done() and rumour_samira_open()} [What's Samira's tour party doing here? #kind:ask] -> rumour_samira
* {not lorna_done() and rumour_rhys_open()} [What do you make of Rhys, the photographer? #kind:ask] -> rumour_rhys
+ [Never mind. #kind:say] -> topics

// Her one line after the player accused her and lost the fight (a tunnel: at first meeting the room details follow).
// The same whether she is one of them or not.
=== after_lost ===
~ back = 0
~ lorna_lost_seen = true
Lorna Petrie: Raise your hands to me again and you're out of this hotel.
{ pq_v_lorna_taken and not pq_v_lorna_handed:
    Lorna Petrie: And leave that letter. I'll dig it out myself.
}
->->

=== job ===
~ lorna_job_heard = true
Lorna Petrie: Since March. Head office sent me to turn it round and then stopped answering my emails.
Lorna Petrie: In the low season it's me, the housekeeper and the boiler. The boiler's the moody one.
-> hub.topics

=== night ===
~ lorna_night_heard = true
Lorna Petrie: On the desk till eleven, then my rounds: front door, office, lounge. Then bed, in my own room.
Lorna Petrie: Same as every night. Nothing in this town happens after eleven that I want to see.
-> hub.topics

=== water ===
~ lorna_water_heard = true
Lorna Petrie: A firm from up the coast. Head office set it up, and I sign for it.
Lorna Petrie: Guests won't drink from the tap here. I can't say I blame them.
-> hub.topics

=== rumour_samira ===
~ se_intel_hs_samira_p = true
Lorna Petrie: A coach tour. In November, to Innsmouth. I didn't ask.
{ v_hs_mark_samira_p:
    Lorna Petrie: Samira got an email from this hotel offering her party free rooms. She said yes that hour. #grant_fact:hs_samira_p
- else:
    Lorna Petrie: Samira's emails are bookings and menus. She showed me the driver's rota. #grant_fact:hs_samira_p
}
-> hub.topics

=== rumour_rhys ===
~ se_intel_hs_rhys_r = true
Lorna Petrie: Polite. Keeps himself to himself.
{ v_hs_mark_rhys_r:
    Lorna Petrie: I did Rhys's room this morning. A checklist on the desk, and high water ringed on the back of it. #grant_fact:hs_rhys_r
- else:
    Lorna Petrie: I did Rhys's room this morning. A checklist on the desk, nothing else. #grant_fact:hs_rhys_r
}
-> hub.topics

=== reminder ===
Lorna Petrie: A head office letter with the switchboard number. Filing tray, back office.
-> hub.topics

=== early ===
~ back = 2
#exit_conversation
Narrator: You decide to hold on to it until you've looked at the kitchen hatch and Lorna's room.
-> hub

=== already ===
{ pq_v_lorna_ready: -> hand_over }
-> early

=== hand_over ===
{ lorna_confirm_open:
    Narrator: You still have it. Once you hand it over, you can't take it back. If she's one of them, you'll have helped them.
- else:
    ~ lorna_confirm_open = true
    Lorna Petrie: Is that the letterhead? Let me see.
    Narrator: Once you hand it over, you can't take it back. If she's one of them, you'll have helped them.
}
+ [Not just yet. #kind:say]
    ~ lorna_confirm_open = false
    Lorna Petrie: Fine. I'll keep ringing the number I've got.
    -> hub.topics
+ [Here it is. #kind:show]
    ~ lorna_confirm_open = false
    -> give

=== give ===
Narrator: You give Lorna the letter. #quest:v_lorna
{ pq_v_lorna_refused != "":
    -> refused
}
{ pq_v_lorna_revealed:
    -> quest_speech ->
    Lorna Petrie: The town has owed the reef for years. Tonight this hotel pays.
    -> hub.topics
}
Lorna Petrie: That's the switchboard. Head office told me not to ask about the water firm. Now I can ask someone who'll pick up.
Lorna Petrie: I'll ring first thing. You've done more for this hotel tonight than they have all year.
-> hub.topics

=== refused ===
Narrator: That didn't go through. Try again in a moment.
-> hub.topics

=== after_cleared ===
~ back = 0
~ lorna_cleared_seen = true
Lorna Petrie: I've taped that number to the phone. Somebody at head office is going to have a long morning.
-> hub.topics

=== after_found_out ===
~ back = 0
~ lorna_found_seen = true
Lorna Petrie: You've seen enough, then. Your room's still twelve. I'd go to bed if I were you.
-> hub.topics

// Opened by her own npc_ko mapping, 5 s after she goes down (once the server has settled the fight).
// A fight that settles later than that finds neither global set: one plain line that says nothing of guilt, and the chat closes.
=== ko_scene ===
~ back = 0
{ pq_v_lorna_beaten and not lorna_beaten_seen: -> after_beaten }
{ pq_v_lorna_wronged and not lorna_wronged_seen: -> after_wronged }
Narrator: Lorna is out cold. #exit_conversation
-> END

=== after_beaten ===
~ back = 0
~ lorna_beaten_seen = true
-> caught_speech ->
Lorna Petrie: You can have the desk. It won't stop anything now. #exit_conversation
-> END

=== after_wronged ===
~ back = 0
~ lorna_wronged_seen = true
Lorna Petrie: I run a hotel. That's all I do.
Lorna Petrie: Get away from my desk. #exit_conversation
-> END

// Her one line after another guest is knocked out. Names nobody; true whether she is one of them or not.
=== saw_ko ===
~ back = 0
Lorna Petrie: I've a guest out cold and no doctor till morning. Whatever that was about, not again in my hotel.
~ v_lorna_saw_ko = true
-> hub.topics

// Her speech once she is put down as a cultist (lore plan 6.5).
=== caught_speech ===
Lorna Petrie: Yes. I booked them all in, and I signed for every crate of that water.
->->

// Her speech after a hand-in that reveals her (lore plan 6.5).
=== quest_speech ===
Lorna Petrie: That's head office's real number. Every call from this hotel goes through my desk, and none will reach it tonight.
Lorna Petrie: The doors unlock at two, and there'll be nobody on reception to ask where anyone's going.
->->
