// eh02 Low Season: Grace Adeyemi, water scientist. Lounge, with her laptop; room 17.
// Her lines are the same whoever is dealt, except where a dealt or server global says otherwise.
// Rumours (fixed subjects, dealt text): Colin's errand (hs_colin_p), Lorna's room (hs_lorna_r).

// Quest and fight state, written by the server and deduction-runtime.js
VAR pq_v_grace_taken = false
VAR pq_v_grace_ready = false
VAR pq_v_grace_early = false
VAR pq_v_grace_handed = false
VAR pq_v_grace_revealed = false
VAR pq_v_grace_seen = false
VAR pq_v_grace_beaten = false
VAR pq_v_grace_wronged = false
VAR pq_v_grace_lost = false
VAR pq_v_grace_refused = ""

// Hearsay stances: set by GET /ink once she is met, from each card's saysGlobal (never a scenario global)
VAR hearsay_dealt = false
VAR v_hs_mark_colin_p = false
VAR v_hs_mark_lorna_r = false
VAR se_intel_hs_colin_p = false
VAR se_intel_hs_lorna_r = false

// Her own story state
VAR grace_met = false
VAR grace_job_heard = false
VAR grace_night_heard = false
VAR grace_speech_done = false
VAR grace_caught_done = false
VAR grace_found_done = false
VAR grace_lost_seen = false
// Set while the hand-over warning is on screen, so a reopen shows it again
VAR grace_confirm_open = false
// Goodbye said once: 0 nothing; 1 wordless goodbye just said; 2 next visit opens with a return line
VAR back = 0

// The other four, for her one line after anyone is knocked out (v_grace_saw_ko) and to drop rumours about anyone down
VAR v_grace_saw_ko = false
VAR pq_v_samira_beaten = false
VAR pq_v_samira_wronged = false
VAR pq_v_rhys_beaten = false
VAR pq_v_rhys_wronged = false
VAR pq_v_colin_beaten = false
VAR pq_v_colin_wronged = false
VAR pq_v_lorna_beaten = false
VAR pq_v_lorna_wronged = false

=== function others_down() ===
~ return pq_v_samira_beaten or pq_v_samira_wronged or pq_v_rhys_beaten or pq_v_rhys_wronged or pq_v_colin_beaten or pq_v_colin_wronged or pq_v_lorna_beaten or pq_v_lorna_wronged

=== function rumour_colin_open() ===
~ return hearsay_dealt and not se_intel_hs_colin_p and not pq_v_colin_beaten and not pq_v_colin_wronged

=== function rumour_lorna_open() ===
~ return hearsay_dealt and not se_intel_hs_lorna_r and not pq_v_lorna_beaten and not pq_v_lorna_wronged

=== start ===
{pq_v_grace_beaten or pq_v_grace_wronged: -> after_fight}
{pq_v_grace_revealed: -> found_out}
{pq_v_grace_lost and not grace_lost_seen: -> hub}
{not grace_met: -> first_meeting}
// After a goodbye the hub prints the return line instead (a reload after a goodbye starts here).
{back == 0:
    {pq_v_grace_handed:
        Grace Adeyemi: Hello. The bottle's packed for the lab. Thank you again.
    - else:
        {pq_v_grace_taken and not pq_v_grace_lost:
            Grace Adeyemi: Any luck in the kitchen?
        - else:
            Grace Adeyemi: Can I help?
        }
    }
}
-> hub

=== first_meeting ===
~ grace_met = true
Grace Adeyemi: That chair's free. This one isn't, and nor is the laptop. #delivery: dry, not unfriendly
Grace Adeyemi: Grace. I'm working, but I can spare a minute.
-> hub

// A chat closed by exit reopens here, not at start, so a fight or a reveal since the last talk is checked here too.
=== hub ===
{pq_v_grace_beaten or pq_v_grace_wronged: -> after_fight}
{pq_v_grace_revealed: -> found_out}
{pq_v_grace_lost and not grace_lost_seen: -> after_lost}
{not v_grace_saw_ko and others_down() and not pq_v_grace_beaten and not pq_v_grace_wronged and not pq_v_grace_revealed: -> saw_ko}
// Return line after a goodbye. Plain once she has beaten the player.
{
- back == 2:
    ~ back = 0
    {pq_v_grace_lost:
        Grace Adeyemi: Stay where you are. What do you want?
    - else:
        {pq_v_grace_taken and not pq_v_grace_handed:
            Grace Adeyemi: Any luck with that bottle?
        - else:
            Grace Adeyemi: {&Oh, hello again.|Did you need me?|Go ahead.}
        }
    }
- back == 1:
    ~ back = 2
}
-> topics

// The errand first (a found bottle goes at the top), then her topics, the two rumours behind one choice, the exit.
= topics
+ {not pq_v_grace_lost and pq_v_grace_early and not pq_v_grace_ready and not pq_v_grace_handed} [I've got a sealed bottle for you. #kind:show]
    -> quest_early
+ {not pq_v_grace_lost and pq_v_grace_ready and not pq_v_grace_handed} [Here's your sealed bottle. #kind:show]
    -> quest_confirm
+ {not pq_v_grace_lost and grace_job_heard and not pq_v_grace_taken and not pq_v_grace_handed and not pq_v_grace_early and not pq_v_grace_ready} [I could get you one of those bottles. #kind:help]
    -> quest_offer
+ {not pq_v_grace_lost and pq_v_grace_taken and not pq_v_grace_handed and not pq_v_grace_ready and not pq_v_grace_early} [Remind me which bottle you need? #kind:help]
    -> quest_reminder
* {not grace_job_heard} [What are you working on? #kind:ask]
    -> job
* {not grace_night_heard} [What did you get up to last night? #kind:ask]
    -> last_night
+ {rumour_colin_open() or rumour_lorna_open()} [Ask about the other guests. #kind:ask]
    -> guests
+ [I'll let you get on. #kind:leave]
    ~ back = 2
    #exit_conversation
    Grace Adeyemi: All right.
    -> hub

// The two rumours, one short sub-menu with a way back. A stitch of hub, so a reopen goes through the hub's checks.
= guests
* {rumour_colin_open()} [What do you make of Colin? #kind:ask]
    -> rumour_colin
* {rumour_lorna_open()} [Do you get on with Lorna? #kind:ask]
    -> rumour_lorna
+ [Never mind. #kind:say]
    -> topics

// Her one line after the player accused her and lost the fight. The same whether she is one of them or not.
=== after_lost ===
~ back = 0
~ grace_met = true
~ grace_lost_seen = true
Grace Adeyemi: I'd rather you didn't try that again.
{pq_v_grace_taken and not pq_v_grace_handed:
    Grace Adeyemi: And I'll find my own bottle, thank you.
}
-> hub

=== job ===
~ grace_job_heard = true
Grace Adeyemi: Water samples. Taps, streams, and the bottled water the shops sell along this coast.
{pq_v_grace_lost:
    Grace Adeyemi: This hotel doesn't use the town supply. It has its own delivered, in crates. #delivery: precise
- else:
    Grace Adeyemi: This hotel doesn't use the town supply. It has its own delivered, in crates. I'd like one unopened bottle, and the kitchen is staff only. #delivery: precise
}
-> hub

=== last_night ===
~ grace_night_heard = true
Grace Adeyemi: I wrote up the day's readings and went to sleep.
Grace Adeyemi: I'm not here for the night life, and neither is anyone else, as far as I can see. #delivery: dry
-> hub

=== quest_offer ===
Grace Adeyemi: It has to be sealed. Straight from a crate, cap on, nobody's poured from it. #delivery: precise
Grace Adeyemi: The crates are in the kitchen. Please don't get yourself thrown out on my account. #set_global:pq_v_grace_taken:true
// Set here too: the tag applies after the next choices are built, so the offer would be listed twice.
~ pq_v_grace_taken = true
-> hub

=== quest_reminder ===
Grace Adeyemi: One sealed bottle of the delivered water, from the crates in the kitchen.
-> hub

=== quest_early ===
~ back = 2
#exit_conversation
Narrator: You decide to hold on to it until you've looked at Grace's laptop and her room.
-> hub

=== quest_confirm ===
{ grace_confirm_open:
    Narrator: You still have it. Once you hand it over, you can't take it back. If she's one of them, you'll have helped them.
- else:
    ~ grace_confirm_open = true
    Narrator: Once you hand it over, you can't take it back. If she's one of them, you'll have helped them.
}
+ [I'll keep it a little longer. #kind:say]
    ~ grace_confirm_open = false
    Grace Adeyemi: It won't go off. I can wait.
    -> hub
+ [It's yours. #kind:show]
    ~ grace_confirm_open = false
    -> quest_give

=== quest_give ===
Grace Adeyemi: Seal's intact. Good. #quest:v_grace
{pq_v_grace_refused != "": -> quest_refused}
{pq_v_grace_revealed: -> quest_revealed}
-> quest_thanks

=== quest_refused ===
Grace Adeyemi: Not now. I'll need it in a little while.
-> hub

=== quest_thanks ===
Grace Adeyemi: Thank you. It's sold as spring water, but it tastes of the sea, and my salt readings agree.
Grace Adeyemi: Something is wrong with this water, and I'd rather know what before anyone else drinks it. #delivery: quiet, serious
-> hub

=== quest_revealed ===
{not grace_speech_done:
    ~ grace_speech_done = true
    -> quest_speech ->
}
-> found_out_lines

=== found_out ===
{pq_v_grace_seen or grace_found_done:
    Grace Adeyemi: You have your answer. I have work to do. #exit_conversation
    -> END
}
-> found_out_lines

=== found_out_lines ===
~ grace_found_done = true
Grace Adeyemi: The samples are for show. I came to make sure everyone in this hotel drinks the water.
Grace Adeyemi: Tonight the Mother calls, and everyone who drank it walks down to her. Goodnight. #delivery: level, almost kind #exit_conversation
-> END

// Opened by her own npc_ko mapping, 5 s after she goes down (once the server has settled the fight).
// A fight that settles later than that finds neither global set: one plain line that says nothing of guilt, and the chat closes.
=== ko_scene ===
~ back = 0
{pq_v_grace_beaten or pq_v_grace_wronged: -> after_fight}
Narrator: Grace is out cold. #exit_conversation
-> END

=== after_fight ===
{pq_v_grace_beaten:
    {not grace_caught_done:
        ~ grace_caught_done = true
        -> caught_speech ->
    }
    Grace Adeyemi: You're too late. They drank it, and the water doesn't need me any more. #delivery: winded, calm #exit_conversation
    -> END
}
Grace Adeyemi: I measure salt in water. That is all I have ever done here. #delivery: shaking, controlled
Grace Adeyemi: Leave me alone. #exit_conversation
-> END

=== rumour_colin ===
~ se_intel_hs_colin_p = true
Grace Adeyemi: I don't gossip. I do notice things.
{v_hs_mark_colin_p:
    Grace Adeyemi: Colin opened his tackle box at breakfast. Brass keys under the tray, on a hotel ring. #grant_fact:hs_colin_p
- else:
    Grace Adeyemi: Colin opened his tackle box at breakfast. Hooks and a reel. Nothing odd. #grant_fact:hs_colin_p
}
-> hub

=== rumour_lorna ===
~ se_intel_hs_lorna_r = true
Grace Adeyemi: Well enough. I asked her about the kitchen yesterday.
{v_hs_mark_lorna_r:
    Grace Adeyemi: I knocked for Lorna in her room off the laundry. Her tide table had high water ringed. #grant_fact:hs_lorna_r
- else:
    Grace Adeyemi: I knocked for Lorna in her room off the laundry. Just the staff rota on her desk. #grant_fact:hs_lorna_r
}
-> hub

// Her one line after another guest is knocked out. Names nobody; true whether she is one of them or not.
=== saw_ko ===
~ back = 0
Grace Adeyemi: You knocked someone out tonight, and now you want a chat. Be quick, please.
~ v_grace_saw_ko = true
-> hub

// ROUGH_EH02 11.5: her speech once she is put down as a cultist (lore plan 6.3).
=== caught_speech ===
Grace Adeyemi: Yes. I put a bottle by every bed in this hotel, and I watched them drink.
->->

// Owner, 27 Dec: her speech after a hand-in that reveals her, about what the player just helped with (lore plan 6.3).
=== quest_speech ===
Grace Adeyemi: Thank you. I'd hate anyone to have that tested. They'd find out what's in it.
->->
