// The handler on the phone. Home knot `start` is the text thread: opt-in hints, one per route (a nudge, then the
// method; never the clue or a code). Calls ring, so none opens over the brief, a fight or a minigame:
//   opening_call   at the start (timedConversation, skipped once v_briefing_done)
//   bed_call       the night call, on pq_finale (rings once the rite screen has closed)
//   promenade_call on room_entered:promenade, after village_grade is written; warns before the debrief
// The debrief choice sets v_debrief_go, which starts the credits. It is also offered in the hub on the pier.

VAR village_grade = ""
VAR v_on_promenade = false
VAR pq_finale = false
VAR v_briefing_done = false
VAR v_debrief_go = false
// The bed sets pq_last_bell. If the player then closes the rite screen, its line sends them here: "Go below"
// bumps rite_call, which reopens it (trigger t_pq_rite_call).
VAR pq_last_bell = false
VAR rite_call = 0
// Lore: Zadok's first two turns (the narrator skips what he already told), and whether the Deep Ones were named.
VAR lore_z_1 = false
VAR lore_z_2 = false
VAR lore_z_3 = false
VAR lore_f_deep_ones = false

VAR hx_door_n = 0
VAR hx_shoes_n = 0
VAR hx_rooms_n = 0
VAR hx_errand_n = 0
VAR hx_favour_n = 0
VAR hx_calls_n = 0
VAR hx_safe_heard = false
// Colin's errand: the key ring in the kitchen key safe
VAR pq_v_colin_taken = false
VAR pq_v_colin_early = false
VAR pq_v_colin_ready = false
VAR pq_v_colin_handed = false
VAR pq_v_colin_lost = false

=== function safe_open() ===
~ return pq_v_colin_taken and not pq_v_colin_early and not pq_v_colin_ready and not pq_v_colin_handed and not pq_v_colin_lost

=== function evidence_left() ===
~ return hx_door_n < 2 or hx_shoes_n < 2 or hx_rooms_n < 2 or hx_errand_n < 2
// He has said the debrief closes the case, so asking again goes straight to it.
VAR hx_debrief_warned = false
// Kits: set on the opening call's first line; a reload after it lifts the hold on fights.
VAR v_call_answered = false

=== start ===
Message me if you get stuck. I'll give you a pointer, and only if you ask.
-> hub

=== hub ===
+ {pq_last_bell and not pq_finale} [Go below.] -> go_below_now
+ {v_on_promenade and not v_debrief_go and not hx_debrief_warned} [I'm ready for the debrief.] -> debrief_warning
+ {v_on_promenade and not v_debrief_go and hx_debrief_warned} [Run the debrief.] -> run_debrief
// Colin's errand hint stays while the errand is open and the key ring not found (nothing else records it).
+ {not pq_last_bell and not pq_finale and safe_open()} [How do I open the kitchen key safe?] -> safe_hint
// The four "where's the evidence" hints sit behind one choice, so the menu stays at six or fewer.
+ {not pq_last_bell and not pq_finale and evidence_left()} [Where do I look for evidence?] -> evidence
+ {not pq_last_bell and not pq_finale and hx_favour_n < 2} [Should I do the guests any favours?] -> favour_hint
+ {not pq_last_bell and not pq_finale and hx_calls_n < 2} [How sure do I need to be before I act?] -> calls_hint
+ {not pq_last_bell and not pq_finale} [What happens when I go to bed?] -> bed_hint
+ {pq_finale and not v_on_promenade} [Where do I go now?] -> night_hint
+ [(Close.)]
    #exit_conversation
    -> hub

// A stitch of hub, so a reopen goes back through the hub.
= evidence
What are you stuck on?
+ {hx_door_n < 2} [Where would I find out who used which door?] -> door_hint
+ {hx_shoes_n < 2} [How do I tell who went out last night?] -> shoes_hint
+ {hx_rooms_n < 2} [How do I get into the guest rooms?] -> rooms_hint
+ {hx_errand_n < 2} [How do I check what someone is really here for?] -> errand_hint
+ [Something else.] -> hub

=== go_below_now ===
All right. Lights out. This is where the evening ends.
#exit_conversation
~ rite_call += 1
-> hub

=== door_hint ===
~ hx_door_n += 1
{ hx_door_n:
- 1: Hotels log every key card. The log lives on a PC somewhere staff work, not guests.
- else: That kind of PC often still has the password it shipped with. The maker prints it in the manual, and manuals end up in drawers.
}
-> hub

=== shoes_hint ===
~ hx_shoes_n += 1
{ hx_shoes_n:
- 1: Anyone who went down to the harbour at night left a trace. Think about what you'd be wearing.
- else: Guests leave their shoes out to be cleaned. Look at every pair: wet or dry. The corridor camera is a second way.
}
-> hub

=== rooms_hint ===
~ hx_rooms_n += 1
{ hx_rooms_n:
- 1: Housekeeping gets into every room. So can you, if you borrow what they use.
- else: Ask the housekeeper for her master key, with a reason that matches something she already knows to be true.
}
-> hub

=== errand_hint ===
~ hx_errand_n += 1
{ hx_errand_n:
- 1: Everyone says why they're here. Find the thing that would prove it: a phone, an inbox, a box, a book.
- else: Most of those are locked. People write their codes down near where they sleep. Get into their room first, then come back to the device.
}
-> hub

=== favour_hint ===
~ hx_favour_n += 1
{ hx_favour_n:
- 1: Yes, once you've checked them. What they do with it settles which side they're on.
- else: Check their errand and their room before you hand anything over. If you're still not sure, keep it.
}
-> hub

=== safe_hint ===
{ hx_safe_heard:
    Same as before: housekeeping looks after it, and staff who use it daily write the code down.
- else:
    ~ hx_safe_heard = true
    Housekeeping looks after the key safe. Staff who open it every day usually write the code down somewhere.
}
-> hub

=== calls_hint ===
~ hx_calls_n += 1
{ hx_calls_n:
- 1: One sign on its own doesn't prove anything. Two you've found yourself, not just heard about, means a cultist.
- else: Check the casebook. Knock out only the ones with two marks. Leave the rest alone.
}
-> hub

=== bed_hint ===
Room twelve. The evening ends when you lie down. After that you can't knock anyone out, so be sure you're done.
-> hub

=== night_hint ===
Along the landing to the back stairs, then down to the promenade.
-> hub

=== opening_call ===
// lint: call-knot
~ v_call_answered = true
Handler: You've arrived. Good. Nobody else at SAFETYNET wanted this one. Innsmouth, the hotel on the front, one night.
Handler: Five people are staying or working there. Between one and three of them are cultists, and they worship something in the sea.
+ [How do I tell which?]
    Handler: Evidence first. Door logs, shoes, what they're really here for, what's on their desks.
    Handler: If you're nearly sure about someone, do them a favour. What they do with it settles it.
    -> opening_end
+ [And if I get it wrong?]
    Handler: Then someone innocent gets hurt, or someone guilty walks free. Evidence before accusations.
    Handler: If you're nearly sure about someone, do them a favour. What they do with it settles it.
    -> opening_end

= opening_end
Handler: Your casebook lists four signs. Anyone showing two is who you're after. Knock them out before you go to bed in room twelve.
Handler: The hotel's Wi-Fi box is on the upstairs landing. Your laptop picks it up when you're close.
Narrator: Innsmouth was rich once, which is why the hotel has a ballroom. Now half the town is shut, and visitors have started to go missing.
Narrator: Tonight is the Homecoming. Once a year the whole town goes down to the harbour and sings. I remember thinking it sounded charming.
// Set last, so a reload part-way through rings the whole call again rather than losing its end.
~ v_briefing_done = true
#exit_conversation
-> DONE

=== bed_call ===
// lint: call-knot
{
- lore_z_2:
    Narrator: Drink the water here for long enough and it changes you. Nobody in Innsmouth calls what comes next drowning. They call it going home.
- lore_z_1:
    Narrator: The town paid for those full nets in people.
    Narrator: The water the reef sends up changes whoever drinks it for long enough. Nobody here calls what comes next drowning. They call it going home.
- else:
    Narrator: Long ago the fish ran out, and this town made a deal with something under the reef. Full nets and odd gold, paid for in people.
    Narrator: The water it sends up changes whoever drinks it for long enough. Nobody here calls what comes next drowning. They call it going home.
}
Handler: Wake up. Innsmouth's awake too, and you need to be out of that hotel.
Handler: Along the landing to the back stairs, then down to the promenade.
#exit_conversation
-> DONE

=== promenade_call ===
// lint: call-knot
{ lore_z_3:
    Narrator: Out past the pier, in the dark, is Mother Hydra. She has come for the people the town promised her.
- else:
    Narrator: Out past the pier, in the dark, is Mother Hydra. The town worships her and her mate, Father Dagon. She has come for the people it promised her.
}
{ village_grade:
- "middle":
    ~ lore_f_deep_ones = true
    Narrator: The figure out here with you is a Deep One. They are a people of the sea, much older than ours, and they live under the reef.
- "full":
    ~ lore_f_deep_ones = true
    Narrator: The figures out here with you are Deep Ones. They are a people of the sea, much older than ours, and they live under the reef.
- "fed":
    ~ lore_f_deep_ones = true
    Narrator: The figures out here with you are Deep Ones. They are a people of the sea, much older than ours, and they live under the reef.
}
{ village_grade:
- "best": Handler: You got every call right. I didn't expect that.
- "middle": Handler: You got most of them right, but not all of them. That's why you have company.
- "full": Handler: You got three or four of the five wrong, or never decided, so two Deep Ones have come ashore.
- "fed": Handler: You got all five wrong. Get to the bus stop, and don't look at the water.
- else: Handler: You're out. Keep walking.
}
-> debrief_warning

=== debrief_warning ===
Handler: Next is the debrief: what happened to each of them. It closes the case.
+ {not v_debrief_go} [Run the debrief.] -> run_debrief
+ [Give me a minute.]
    ~ hx_debrief_warned = true
    Handler: Take it. Message me when you're ready.
    #exit_conversation
    -> DONE

=== run_debrief ===
{ village_grade == "best":
    Narrator: Innsmouth will be quiet for a while. But the town still owes the sea, and somebody here will try again.
- else:
    Narrator: We thought Mother Hydra was the worst of it. She serves something older, further out to sea.
}
#ending_check
~ v_debrief_go = true
#exit_conversation
-> DONE
