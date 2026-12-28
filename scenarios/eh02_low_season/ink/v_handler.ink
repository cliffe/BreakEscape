// The handler on the phone. Home knot `start` is the text thread: opt-in hints, one per route (a nudge, then the
// method; never the clue or a code). The opening is in person, in v_handler_here.ink (OB2). Its key (the four signs,
// any two) is repeated word for word at the top of the evidence list (key_again), for a player who closed it early.
// Calls ring, so none opens over the brief, a fight or a minigame:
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

// He has said the debrief closes the case, so asking again goes straight to it.
VAR hx_debrief_warned = false
// Kits: set on the opening's first line (v_handler_here.ink); a reload after it lifts the hold on fights.
VAR v_call_answered = false

=== start ===
Message me if you get stuck. I'll give you a pointer, and only if you ask.
-> hub

=== hub ===
+ {pq_last_bell and not pq_finale} [Go below. #kind:say] -> go_below_now
+ {v_on_promenade and not v_debrief_go and not hx_debrief_warned} [I'm ready for the debrief. #kind:say] -> debrief_warning
+ {v_on_promenade and not v_debrief_go and hx_debrief_warned} [Run the debrief. #kind:say] -> run_debrief
// Colin's errand hint stays while the errand is open and the key ring not found (nothing else records it).
+ {not pq_last_bell and not pq_finale and safe_open()} [How do I open the kitchen key safe? #kind:ask] -> safe_hint
// The four "where's the evidence" hints sit behind one choice, so the menu stays at six or fewer. Always offered
// before the last bell: the key repeat at the top of its list never runs out.
+ {not pq_last_bell and not pq_finale} [Where do I look for evidence? #kind:ask] -> evidence
+ {not pq_last_bell and not pq_finale and hx_favour_n < 2} [Should I do the guests any favours? #kind:ask] -> favour_hint
+ {not pq_last_bell and not pq_finale and hx_calls_n < 2} [How sure do I need to be before I act? #kind:ask] -> calls_hint
+ {not pq_last_bell and not pq_finale} [What happens when I go to bed? #kind:ask] -> bed_hint
+ {pq_finale and not v_on_promenade} [Where do I go now? #kind:ask] -> night_hint
+ [(Close.) #kind:leave]
    #exit_conversation
    -> hub

// A stitch of hub, so a reopen goes back through the hub.
= evidence
What are you stuck on?
+ [What were the four signs again? #kind:ask] -> key_again
+ {hx_door_n < 2} [Where would I find out who used which door? #kind:ask] -> door_hint
+ {hx_shoes_n < 2} [How do I tell who went out last night? #kind:ask] -> shoes_hint
+ {hx_rooms_n < 2} [How do I get into the guest rooms? #kind:ask] -> rooms_hint
+ {hx_errand_n < 2} [How do I check what someone is really here for? #kind:ask] -> errand_hint
+ [Something else. #kind:say] -> hub

=== go_below_now ===
All right. Lights out. This is where the evening ends.
#exit_conversation
~ rite_call += 1
-> hub

// The opening's key (K1, K2), word for word as in v_handler_here.ink: change both places together.
=== key_again ===
Our research turned up four signs. The roof door after midnight. Out to the harbour at night. Business that doesn't add up. High water ringed.
Any two of those four, and they're a cultist.
-> hub

=== door_hint ===
~ hx_door_n += 1
{ hx_door_n:
- 1:
    Hotels log every key card. The log lives on a PC somewhere staff work, not guests.
    The hotel's Wi-Fi box is on the upstairs landing. Your laptop picks it up when you're close.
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
+ {not v_debrief_go} [Run the debrief. #kind:say] -> run_debrief
+ [Give me a minute. #kind:leave]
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
