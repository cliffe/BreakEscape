// The handler on the phone. Home knot `start` is the text thread: opt-in hints, one per route (a kind of place or
// action, then the method; never a clue's meaning, a suspect or a code). The opening is in person, in
// v_handler_here.ink (OB2), and is the only place the key is spoken; key_again sends the player to the casebook.
// Hints read only the engine-set counts below (README "Engine-set ink variables").
// Calls ring, so none opens over the brief, a fight or a minigame:
//   bed_call       the night call, on pq_finale (rings once the rite screen has closed)
//   promenade_call on room_entered:promenade, after village_grade is written; warns before the debrief
// The debrief choice sets v_debrief_go, which starts the credits. It is also offered in the hub on the pier.

VAR village_grade = ""
VAR v_on_promenade = false
VAR pq_finale = false
VAR v_briefing_done = false
VAR v_debrief_go = false
// The bed sets pq_last_bell. If the player then closes the rite screen, its line sends them here: "I'm turning in"
// bumps rite_call, which reopens it (trigger t_pq_rite_call).
VAR pq_last_bell = false
VAR rite_call = 0
// Lore: Zadok's first two turns (the narrator skips what he already told), and whether the Deep Ones were named.
VAR lore_z_1 = false
VAR lore_z_2 = false
VAR lore_z_3 = false
VAR lore_f_deep_ones = false

VAR hx_door_n = 0
VAR hx_carry_n = 0
VAR hx_rooms_n = 0
VAR hx_favour_n = 0
VAR hx_calls_n = 0
// Engine-set (the server writes them at every load): case pack posts read, break-ins opened, questions asked.
VAR tc_openers = 0
VAR tc_breakins = 0
VAR tc_asked = 0

// Report in (rule 12): the server writes pq_all_revealed only when every cultist is already public; the client sets
// pq_report_failed on a failed call. case_call_open: the runtime sets it once the final call is open.
VAR pq_all_revealed = false
VAR pq_report_failed = false
VAR case_call_open = false

// He has said the debrief closes the case, so asking again goes straight to it.
VAR hx_debrief_warned = false
// Kits: set on the opening's first line (v_handler_here.ink); a reload after it lifts the hold on fights.
VAR v_call_answered = false

=== start ===
Message me if you get stuck. I'll give you a pointer, and only if you ask.
-> hub

=== hub ===
+ {pq_last_bell and not pq_finale} [I'm turning in. #kind:say] -> go_below_now
+ {v_on_promenade and not v_debrief_go and not hx_debrief_warned} [I'm ready for the debrief. #kind:say] -> debrief_warning
+ {v_on_promenade and not v_debrief_go and hx_debrief_warned} [Run the debrief. #kind:say] -> run_debrief
// The evidence hints sit behind one choice, so the menu stays at six or fewer. Always offered before the last
// bell: its "where do I start" and casebook choices never run out.
+ {not pq_last_bell and not pq_finale} [I'm stuck. #kind:ask] -> evidence
+ {not pq_last_bell and not pq_finale and hx_favour_n < 2} [Should I find things for the guests? #kind:ask] -> favour_hint
+ {not pq_last_bell and not pq_finale and hx_calls_n < 2} [How sure do I need to be before I act? #kind:ask] -> calls_hint
* {not pq_last_bell and not pq_finale} [What happens when I go to bed? #kind:ask] -> bed_hint
// Report in (rule 12): offered while the case is open and the final call is not.
+ {not pq_last_bell and not pq_finale and not case_call_open} [I want to report in. #kind:say] -> report_in
+ {pq_finale and not v_on_promenade} [Where do I go now? #kind:ask] -> night_hint
+ [(Close.) #kind:leave]
    #exit_conversation
    -> back

// A stitch of hub, so a reopen goes back through the hub.
= evidence
What are you stuck on?
+ [Who counts as a cultist again? #kind:ask] -> key_again
+ [Where do I start? #kind:ask] -> start_hint
+ {hx_door_n < 2} [How do I find out where they were last night? #kind:ask] -> door_hint
+ {hx_carry_n < 2} [How do I see what they carry? #kind:ask] -> carry_hint
+ {hx_rooms_n < 2} [How do I get into their rooms and things? #kind:ask] -> rooms_hint
+ [Something else. #kind:say] -> hub

// The chat parks here after a close (or "I'm turning in"), so a reopen prints a line before the choices (dialoguelint blank-reentry).
=== back ===
What do you need?
-> hub

=== go_below_now ===
All right. Lights out. This is where the evening ends.
#exit_conversation
~ rite_call += 1
-> back

// The key is spoken once, in the opening (v_handler_here.ink). Here he only says where it is written.
=== key_again ===
It's in your casebook, and in the brief. I'm not reading it out twice.
-> hub

// Follows the player's progress: posts read (tc_openers), questions asked (tc_asked).
=== start_hint ===
{
- tc_openers == 0: Your laptop. Open the case pack and read their posts.
- tc_asked == 0: Talk to the guests. Ask each one about the others: where they were, what they're into, what they carry.
- else: Ask each guest what they need finding. Whatever it is, it's somewhere in this hotel.
}
-> hub

=== door_hint ===
~ hx_door_n += 1
{ hx_door_n:
- 1: Hotels log every key card. The door log's on a PC where staff work, but it'll only show you one guest.
- else: That kind of PC often still has the password it shipped with. The maker prints it in the manual, and manuals end up in drawers.
}
-> hub

=== carry_hint ===
~ hx_carry_n += 1
{ hx_carry_n:
- 1: The hotel camera keeps stills of whoever passes it. Find its recorder; it'll be where the staff work.
- else: Recorders want a password, and staff stick passwords somewhere handy. Try the drawers near it.
}
-> hub

// tc_breakins: how many of the guests' locked things the player has opened.
=== rooms_hint ===
~ hx_rooms_n += 1
{
- hx_rooms_n == 1: Housekeeping has a key to every room. Find the housekeeper.
- tc_breakins > 0: You've opened one. The rest work the same way: a key or a code near where they sleep, or your laptop.
- else:
    Each guest keeps one thing locked: a bag, a box or a device. Keys and codes end up near where people sleep.
    The devices are on the hotel Wi-Fi. Your laptop picks it up near the box on the landing.
}
-> hub

=== favour_hint ===
~ hx_favour_n += 1
{ hx_favour_n:
- 1: Ask what they need finding. Bring it back and they'll thank you with a tool, and something for your casebook.
- else: A hand-over can't be undone, and a cultist will put theirs to use tonight. If you're not sure of someone, wait.
}
-> hub

=== calls_hint ===
~ hx_calls_n += 1
{ hx_calls_n:
- 1: Most clues prove nothing on their own. Act when your casebook shows someone fits one of the three rules.
- else: Knock out only the ones who fit. Leave the rest alone.
}
-> hub

=== bed_hint ===
Room twelve. The evening ends when you lie down. After that you can't knock anyone out, so be sure you're done.
-> hub

// #report_in sits at the end of a spoken line, so the next line reads the server's answer (rule 1).
=== report_in ===
Go on, then. I'm listening. #report_in:
{
- pq_report_failed: The line dropped. Try me again in a minute.
- pq_all_revealed: That's every one of them unmasked. The last calls are yours now.
- else: Not all of them are unmasked yet. Keep going, and report in again when they are.
}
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
