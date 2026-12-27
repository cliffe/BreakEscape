// eh02 Low Season: Rhys Morgan, photographer. Lounge; room 16. His phone is on charge in the lounge.
// His lines are the same whoever is dealt, except where a dealt or server global says otherwise.
// Rumours (fixed subjects, dealt text): Grace's errand (hs_grace_p), Colin's room (hs_colin_r).

// Quest and fight state, written by the server and deduction-runtime.js
VAR pq_v_rhys_taken = false
VAR pq_v_rhys_ready = false
VAR pq_v_rhys_early = false
VAR pq_v_rhys_handed = false
VAR pq_v_rhys_revealed = false
VAR pq_v_rhys_seen = false
VAR pq_v_rhys_beaten = false
VAR pq_v_rhys_wronged = false
VAR pq_v_rhys_lost = false
VAR pq_v_rhys_refused = ""

// Hearsay stances: set by GET /ink once he is met, from each card's saysGlobal (never a scenario global)
VAR hearsay_dealt = false
VAR v_hs_mark_grace_p = false
VAR v_hs_mark_colin_r = false
VAR se_intel_hs_grace_p = false
VAR se_intel_hs_colin_r = false

// His own story state
VAR rhys_met = false
VAR rhys_job_heard = false
VAR rhys_night_heard = false
VAR rhys_speech_done = false
VAR rhys_caught_done = false
VAR rhys_found_done = false
VAR rhys_lost_seen = false
// Set while the hand-over warning is on screen, so a reopen shows it again
VAR rhys_confirm_open = false
// Goodbye said once: 0 nothing; 1 wordless goodbye just said; 2 next visit opens with a return line
VAR back = 0

// The other four, for his one line after anyone is knocked out (v_rhys_saw_ko) and to drop rumours about anyone down
VAR v_rhys_saw_ko = false
VAR pq_v_samira_beaten = false
VAR pq_v_samira_wronged = false
VAR pq_v_grace_beaten = false
VAR pq_v_grace_wronged = false
VAR pq_v_colin_beaten = false
VAR pq_v_colin_wronged = false
VAR pq_v_lorna_beaten = false
VAR pq_v_lorna_wronged = false

=== function others_down() ===
~ return pq_v_samira_beaten or pq_v_samira_wronged or pq_v_grace_beaten or pq_v_grace_wronged or pq_v_colin_beaten or pq_v_colin_wronged or pq_v_lorna_beaten or pq_v_lorna_wronged

=== function rumour_grace_open() ===
~ return hearsay_dealt and not se_intel_hs_grace_p and not pq_v_grace_beaten and not pq_v_grace_wronged

=== function rumour_colin_open() ===
~ return hearsay_dealt and not se_intel_hs_colin_r and not pq_v_colin_beaten and not pq_v_colin_wronged

=== start ===
{pq_v_rhys_beaten or pq_v_rhys_wronged: -> after_fight}
{pq_v_rhys_revealed: -> found_out}
{pq_v_rhys_lost and not rhys_lost_seen: -> hub}
{not rhys_met: -> first_meeting}
// After a goodbye the hub prints the return line instead (a reload after a goodbye starts here).
{back == 0:
    {pq_v_rhys_handed:
        Rhys Morgan: There they are. If you ever want your picture taken, I owe you one.
    - else:
        {pq_v_rhys_taken and not pq_v_rhys_lost:
            Rhys Morgan: Any sign of my card?
        - else:
            Rhys Morgan: Back again. Grab a chair, they're all free.
        }
    }
}
-> hub

=== first_meeting ===
~ rhys_met = true
Rhys Morgan: Hiya. Rhys. Don't mind the mess, I've had the whole camera bag out on the table. #delivery: quick, friendly
Rhys Morgan: And that's my phone on charge by the window. Leave it be, would you? It's got my whole week on it.
-> hub

// A chat closed by exit reopens here, not at start, so a fight or a reveal since the last talk is checked here too.
=== hub ===
{pq_v_rhys_beaten or pq_v_rhys_wronged: -> after_fight}
{pq_v_rhys_revealed: -> found_out}
{pq_v_rhys_lost and not rhys_lost_seen: -> after_lost}
{not v_rhys_saw_ko and others_down() and not pq_v_rhys_beaten and not pq_v_rhys_wronged and not pq_v_rhys_revealed: -> saw_ko}
// Return line after a goodbye. Plain once he has beaten the player.
{
- back == 2:
    ~ back = 0
    {pq_v_rhys_lost:
        Rhys Morgan: Keep back, mind. What's up?
    - else:
        {pq_v_rhys_taken and not pq_v_rhys_handed:
            Rhys Morgan: Any sign of my card yet?
        - else:
            Rhys Morgan: {&Hiya again.|Alright? Grab a seat.|Go on, what's up?}
        }
    }
- back == 1:
    ~ back = 2
}
-> topics

// The errand first (a found card goes at the top), then his topics, the two rumours behind one choice, the exit.
= topics
+ {not pq_v_rhys_lost and pq_v_rhys_early and not pq_v_rhys_ready and not pq_v_rhys_handed} [I've found your memory card. #kind:show]
    -> quest_early
+ {not pq_v_rhys_lost and pq_v_rhys_ready and not pq_v_rhys_handed} [I've got your memory card. #kind:show]
    -> quest_confirm
+ {not pq_v_rhys_lost and not pq_v_rhys_taken and not pq_v_rhys_handed and not pq_v_rhys_early and not pq_v_rhys_ready and not quest_offer} [Lost something? #kind:help]
    -> quest_offer
+ {not pq_v_rhys_lost and not pq_v_rhys_taken and not pq_v_rhys_handed and not pq_v_rhys_early and not pq_v_rhys_ready and quest_offer} [About your memory card. #kind:help]
    -> reoffer
+ {not pq_v_rhys_lost and pq_v_rhys_taken and not pq_v_rhys_handed and not pq_v_rhys_ready and not pq_v_rhys_early} [Where did you say your card was? #kind:help]
    -> quest_reminder
* {not rhys_job_heard} [What are you taking pictures of, out here? #kind:ask]
    -> job
* {not rhys_night_heard} [Quiet night last night? #kind:ask]
    -> last_night
+ {rumour_grace_open() or rumour_colin_open()} [Ask about the other guests. #kind:ask]
    -> guests
+ [See you later. #kind:leave]
    ~ back = 2
    #exit_conversation
    Rhys Morgan: Ta-ra.
    -> hub

// The two rumours, one short sub-menu with a way back. A stitch of hub, so a reopen goes through the hub's checks.
= guests
* {rumour_grace_open()} [Do you know Grace? She works in here too. #kind:ask]
    -> rumour_grace
* {rumour_colin_open()} [What about Colin, the fisherman? #kind:ask]
    -> rumour_colin
+ [Never mind. #kind:say]
    -> topics

// His one line after the player accused him and lost the fight. The same whether he is one of them or not.
=== after_lost ===
~ back = 0
~ rhys_met = true
~ rhys_lost_seen = true
Rhys Morgan: Easy, now. You've had one go at me already.
{pq_v_rhys_taken and not pq_v_rhys_handed:
    Rhys Morgan: And never mind the memory card. I'll get it myself.
}
-> hub

=== job ===
~ rhys_job_heard = true
Rhys Morgan: The ballroom. Somebody wants to do weddings here, so I'm doing the brochure.
Rhys Morgan: Chandeliers, sea view out the big window. You'd be amazed what good light does for a carpet. #delivery: pleased with himself
-> hub

=== last_night ===
~ rhys_night_heard = true
Rhys Morgan: Very. Had a pint, went through the day's pictures, deleted half of them.
Rhys Morgan: Then bed. This place isn't exactly jumping in the off season.
-> hub

=== quest_offer ===
Rhys Morgan: A memory card. A whole day's shots, and I've no copy. I must have dropped it in the lobby. #delivery: rueful
Rhys Morgan: Lorna says someone handed it in and it's in the lost-property box by her desk. She hasn't had a second to look. Get it for me and you're a star.
-> offer_choices

// Asked again from the hub after "Maybe later."
=== reoffer ===
Rhys Morgan: The memory card? Still in the lost-property box by the lobby desk.
-> offer_choices

// The errand is accepted only here (the tag for the casebook; set in ink too: the tag applies after the next
// choices are built, so the offer would be listed twice).
=== offer_choices ===
+ [I'll get it for you. #kind:help]
    Rhys Morgan: Brilliant. I'll be here. #set_global:pq_v_rhys_taken:true
    ~ pq_v_rhys_taken = true
    -> hub
+ [Maybe later. #kind:leave]
    ~ back = 2
    #exit_conversation
    Rhys Morgan: Fair enough. It's not going anywhere.
    -> hub

=== quest_reminder ===
Rhys Morgan: My memory card. It's in the lost-property box by the lobby desk.
-> hub

=== quest_early ===
~ back = 2
#exit_conversation
Narrator: You decide to hold on to it until you've looked at Rhys's phone and his room.
-> hub

=== quest_confirm ===
{ rhys_confirm_open:
    Narrator: You still have it. Once you hand it over, you can't take it back. If he's one of them, you'll have helped them.
- else:
    ~ rhys_confirm_open = true
    Narrator: Once you hand it over, you can't take it back. If he's one of them, you'll have helped them.
}
+ [On second thoughts, I'll hold on to it a bit. #kind:say]
    ~ rhys_confirm_open = false
    Rhys Morgan: You're a cruel person. Go on, then. #delivery: joking
    -> hub
+ [There you go. #kind:show]
    ~ rhys_confirm_open = false
    -> quest_give

=== quest_give ===
Rhys Morgan: Oh, you beauty. #quest:v_rhys
{pq_v_rhys_refused != "": -> quest_refused}
{pq_v_rhys_revealed: -> quest_revealed}
-> quest_thanks

=== quest_refused ===
Rhys Morgan: Actually, keep it a minute. My hands are full.
-> hub

=== quest_thanks ===
Rhys Morgan: Right. Between us, there's no brochure. I inspect hotels, and nobody here has asked what I'm really photographing. #delivery: lowered voice
Rhys Morgan: This card is the damp, the fire doors and the kitchen. Imagine if the hotel had found it before you did.
-> hub

=== quest_revealed ===
{not rhys_speech_done:
    ~ rhys_speech_done = true
    -> quest_speech ->
}
-> found_out_lines

=== found_out ===
{pq_v_rhys_seen or rhys_found_done:
    Rhys Morgan: No. We're done talking. #exit_conversation
    -> END
}
-> found_out_lines

=== found_out_lines ===
~ rhys_found_done = true
Rhys Morgan: It goes down to the harbour tonight. When they come up out of the water, they won't have to try a single handle.
Rhys Morgan: Father Dagon wants this town back. Tonight he starts with the hotel. #delivery: cheerful, matter-of-fact #exit_conversation
-> END

// Opened by his own npc_ko mapping, 5 s after he goes down (once the server has settled the fight).
// A fight that settles later than that finds neither global set: one plain line that says nothing of guilt, and the chat closes.
=== ko_scene ===
~ back = 0
{pq_v_rhys_beaten or pq_v_rhys_wronged: -> after_fight}
Narrator: Rhys is out cold. #exit_conversation
-> END

=== after_fight ===
{pq_v_rhys_beaten:
    {not rhys_caught_done:
        ~ rhys_caught_done = true
        -> caught_speech ->
    }
    Rhys Morgan: Hit me if you like. They'll find their own way in. #delivery: out of breath, grinning #exit_conversation
    -> END
}
Rhys Morgan: You hit me. For taking pictures of a ballroom. #delivery: stunned
Rhys Morgan: Don't come near me again. #exit_conversation
-> END

=== rumour_grace ===
~ se_intel_hs_grace_p = true
Rhys Morgan: Only to nod to. She doesn't chat. I'm nosy, though.
{v_hs_mark_grace_p:
    Rhys Morgan: I saw Grace's laptop screen. No results on it, just a list of room numbers. #grant_fact:hs_grace_p
- else:
    Rhys Morgan: I saw Grace's laptop screen. Rows of sample results, nothing else. #grant_fact:hs_grace_p
}
-> hub

=== rumour_colin ===
~ se_intel_hs_colin_r = true
Rhys Morgan: Nice old boy. I went up to ask if he'd be in a photo.
{v_hs_mark_colin_r:
    Rhys Morgan: Colin's door was open. He had the tide table out, high water ringed, times pencilled in. #grant_fact:hs_colin_r
- else:
    Rhys Morgan: Colin's door was open. A fishing permit on the desk, nothing else. #grant_fact:hs_colin_r
}
-> hub

// His one line after another guest is knocked out. Names nobody; true whether he is one of them or not.
=== saw_ko ===
~ back = 0
Rhys Morgan: So guests get knocked out here now. I'll keep my back to the wall, thanks.
~ v_rhys_saw_ko = true
-> hub

// ROUGH_EH02 11.5: his speech once he is put down as a cultist (lore plan 6.2).
=== caught_speech ===
Rhys Morgan: Yes, all right. I was going to open the fire doors at two and let Father Dagon's people in.
->->

// Owner, 27 Dec: his speech after a hand-in that reveals him, about what the player just helped with (lore plan 6.2).
=== quest_speech ===
Rhys Morgan: Cheers. That card is every lock, every exit and every room in this hotel.
->->
