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

=== start ===
{pq_v_grace_beaten or pq_v_grace_wronged: -> after_fight}
{pq_v_grace_revealed: -> found_out}
{not grace_met: -> first_meeting}
{pq_v_grace_handed:
    Grace Adeyemi: Hello. The bottle's packed for the lab. Thank you again.
- else:
    {pq_v_grace_taken:
        Grace Adeyemi: Any luck in the kitchen?
    - else:
        Grace Adeyemi: Yes?
    }
}
-> hub

=== first_meeting ===
~ grace_met = true
Grace Adeyemi: That chair's free. This one isn't, and nor is the laptop. #delivery: dry, not unfriendly
Grace Adeyemi: Grace. I'm working, but I can spare a minute.
-> hub

=== hub ===
+ {not grace_job_heard} [What are you working on?]
    -> job
+ {grace_job_heard and not pq_v_grace_taken and not pq_v_grace_handed} [I could get you one of those bottles.]
    -> quest_offer
+ {pq_v_grace_taken and not pq_v_grace_handed and not pq_v_grace_ready and not pq_v_grace_early} [Remind me which bottle you need?]
    -> quest_reminder
+ {pq_v_grace_early and not pq_v_grace_ready and not pq_v_grace_handed} [I've got a sealed bottle for you.]
    -> quest_early
+ {pq_v_grace_ready and not pq_v_grace_handed} [Here's your sealed bottle.]
    -> quest_confirm
+ {hearsay_dealt and not se_intel_hs_colin_p} [What do you make of Colin?]
    -> rumour_colin
+ {hearsay_dealt and not se_intel_hs_lorna_r} [Do you get on with Lorna?]
    -> rumour_lorna
+ {not grace_night_heard} [What did you get up to last night?]
    -> last_night
+ [I'll let you get on.]
    #exit_conversation
    Grace Adeyemi: Thank you.
    -> hub

=== job ===
~ grace_job_heard = true
Grace Adeyemi: Water samples. Taps, streams, and the bottled water the shops sell along this coast.
Grace Adeyemi: This hotel doesn't use the town supply. It has its own delivered, in crates. I'd like one unopened bottle, and the kitchen is staff only. #delivery: precise
-> hub

=== last_night ===
~ grace_night_heard = true
Grace Adeyemi: I wrote up the day's readings and went to sleep.
Grace Adeyemi: I'm not here for the night life, and neither is anyone else, as far as I can see. #delivery: dry
-> hub

=== quest_offer ===
Grace Adeyemi: It has to be sealed. Straight from a crate, cap on, nobody's poured from it. #delivery: precise
Grace Adeyemi: The crates are in the kitchen. Please don't get yourself thrown out on my account. #set_global:pq_v_grace_taken:true
-> hub

=== quest_reminder ===
Grace Adeyemi: One sealed bottle of the delivered water, from the crates in the kitchen.
-> hub

=== quest_early ===
#exit_conversation
Narrator: You decide to hold on to it until you've looked at Grace's laptop and her room.
-> hub

=== quest_confirm ===
Narrator: Once you hand it over, you can't take it back. If she's one of them, you'll have helped them.
+ [I'll keep it a little longer.]
    Grace Adeyemi: It won't go off. I can wait.
    -> hub
+ [It's yours.]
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
Grace Adeyemi: I'll tell you why I wanted it. The label says spring water from inland. The same brand from the shop in town tastes of the sea, and the salt readings agree.
Grace Adeyemi: Something is wrong with this water, and I'd rather know what before anyone else drinks it. #delivery: quiet, serious
-> hub

=== quest_revealed ===
{not grace_speech_done:
    ~ grace_speech_done = true
    -> quest_speech ->
}
-> found_out_lines

=== found_out ===
{pq_v_grace_seen:
    Grace Adeyemi: I've said all I'm going to. #exit_conversation
    -> END
}
-> found_out_lines

=== found_out_lines ===
Grace Adeyemi: I was never testing the water. I was keeping count. Every room that took a bottle, I've written down.
Grace Adeyemi: When they call, everyone who drank it will walk down to the water. Goodnight. #delivery: level, almost kind #exit_conversation
-> END

=== after_fight ===
{pq_v_grace_beaten:
    {not grace_caught_done:
        ~ grace_caught_done = true
        -> caught_speech ->
    }
    Grace Adeyemi: The bottles are already in the rooms. It hardly matters what happens to me. #delivery: winded, calm #exit_conversation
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

// ROUGH_EH02 11.5: her speech once she is put down as a cultist. Words come from the lore plan; empty and skipped for now.
=== caught_speech ===
->->

// Owner, 27 Dec: her speech after a hand-in that reveals her, about what the player just helped with. Words come from the lore plan; empty and skipped for now.
=== quest_speech ===
->->
