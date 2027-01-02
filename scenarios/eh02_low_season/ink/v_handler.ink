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
// The bed sets pq_last_bell. If the player then closes the rite screen, its line sends them here: "I'm ready. Take me below."
// bumps rite_call, which reopens it (trigger t_pq_rite_call).
VAR pq_last_bell = false
VAR rite_call = 0
// Finale facts the server writes at go below (accusation.finaleGlobals and the display globals), plus each guest's
// knockout as a cultist. promenade_call turns them into words.
VAR v_standing_n = 0
VAR v_wronged_n = 0
VAR v_rite_stopped = false
VAR pq_altar_waves = 0
VAR pq_v_samira_beaten = false
VAR pq_v_rhys_beaten = false
VAR pq_v_grace_beaten = false
VAR pq_v_colin_beaten = false
VAR pq_v_lorna_beaten = false
// Mail: a guest typed their sign-in into the player's page (social.phishTargets outcome).
VAR v_phish_samira_landed = false
VAR v_phish_grace_landed = false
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

// No #report_in here on purpose: its answer would tell the player for free whether any cultist is left. Bed ends the night.

// He has said the debrief closes the case, so asking again goes straight to it.
VAR hx_debrief_warned = false
// Kits: set on the opening's first line (v_handler_here.ink); a reload after it lifts the hold on fights.
VAR v_call_answered = false
// Harbour Life: set by the scenario's rows the first time the player opens a guest's page (se_osint_state.visited).
VAR v_hl_feed_seen = false

=== start ===
Message me if you get stuck. I'll give you a pointer, and only if you ask.
-> hub

=== hub ===
+ {pq_last_bell and not pq_finale} [I'm ready. Take me below. #kind:say] -> go_below_now
+ {v_on_promenade and not v_debrief_go and not hx_debrief_warned} [I'm ready for the debrief. #kind:say] -> debrief_warning
+ {v_on_promenade and not v_debrief_go and hx_debrief_warned} [Run the debrief. #kind:say] -> run_debrief
// The evidence hints sit behind one choice, so the menu stays at six or fewer. Always offered before the last
// bell: its "where do I start" choice never runs out.
+ {not pq_last_bell and not pq_finale} [I'm stuck. #kind:ask] -> evidence
+ {not pq_last_bell and not pq_finale and hx_favour_n < 2} [Should I help the guests with things? #kind:ask] -> favour_hint
+ {not pq_last_bell and not pq_finale and hx_calls_n < 2} [How sure do I need to be before I act? #kind:ask] -> calls_hint
* {not pq_last_bell and not pq_finale} [What happens when I go to bed? #kind:ask] -> bed_hint
+ {pq_finale and not v_on_promenade} [Where do I go now? #kind:ask] -> night_hint
+ [(Close.) #kind:leave]
    #exit_conversation
    -> back

// A stitch of hub, so a reopen goes back through the hub.
= evidence
What are you stuck on?
// Harbour Life: once a guest's page has been opened, the feed pointer takes the key reminder's place until heard,
// so this menu stays at six. The hub is already full at six on the promenade, so it lives here.
* {v_hl_feed_seen} [I found a guest's page online. Any use? #kind:ask] -> feed_hint
* {not (v_hl_feed_seen and not feed_hint)} [Who counts as a cultist again? #kind:ask] -> key_again
+ [Where do I start? #kind:ask] -> start_hint
+ {hx_door_n < 2} [How do I find out where they were last night? #kind:ask] -> door_hint
+ {hx_carry_n < 2} [How do I see what they carry? #kind:ask] -> carry_hint
+ {hx_rooms_n < 2} [How do I get into their rooms and things? #kind:ask] -> rooms_hint
+ [Something else. #kind:say] -> hub

// The chat parks here after a close (or "I'm ready. Take me below."), so a reopen prints a line before the choices (dialoguelint blank-reentry).
=== back ===
What do you need?
-> hub

=== go_below_now ===
All right. Lights out. This is where the evening ends.
#exit_conversation
~ rite_call += 1
-> back

=== feed_hint ===
People post more than they mean to. Note what you find about someone, and you can bring it up when you talk to them.
-> hub

// The key is spoken once, in the opening (v_handler_here.ink). Here he only says where it is written.
=== key_again ===
Open your casebook. The three rules are at the top.
-> hub

// Follows the player's progress, first match wins: guests whose posts are read (tc_openers; the opening already gives
// one, and a read updates it on the next sync), questions asked (tc_asked), break-ins opened (tc_breakins).
=== start_hint ===
{
- tc_asked == 0 and tc_openers < 3: Your laptop. Open the case pack and read the guests' posts. Then go and talk to them.
- tc_asked == 0: Talk to the guests. Ask each one about the others: where they were, what they're into, what they carry.
- tc_asked < 4: Keep asking about the others. It's only talk, though, so look for something that backs it up.
- tc_breakins == 0: Ask each guest if you can help with anything, and get a look inside something they keep locked.
- else: Go back to the three rules in your casebook. See who fits one of them, and what you still need to prove it.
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
- hx_rooms_n == 1:
    Housekeeping has a key to every room. Find the housekeeper.
    For their computers and gadgets, use your laptop. Join the hotel Wi-Fi first, at the box in reception or the one on the landing.
- tc_breakins > 0: You've opened one. The rest work the same way: a key or a code near where they sleep, or your laptop.
- else:
    Each guest keeps one thing locked: a bag, a box or a device. Keys and codes end up near where people sleep.
    The devices are on the hotel Wi-Fi. Your laptop picks it up near the box in reception, or the one on the landing.
}
-> hub

=== favour_hint ===
~ hx_favour_n += 1
{ hx_favour_n:
- 1: Ask if there's anything you can do. See it through and they'll thank you with a tool, and something for your casebook.
- else: Once it's done you can't undo it, and a cultist will use your help tonight. If you're not sure of someone, wait.
}
-> hub

=== calls_hint ===
~ hx_calls_n += 1
{ hx_calls_n:
- 1: Act when your casebook shows someone fits one of the three rules. If part of it is only talk, check it yourself first. A cultist will lie.
- else: To accuse someone, punch them. You'll be asked if you're sure. Knock out only the ones who fit, and leave the rest alone.
}
-> hub

=== bed_hint ===
Room twelve. The evening ends when you lie down. After that you can't knock anyone out, so be sure you're done.
-> hub

=== night_hint ===
The promenade. From the lobby, go east along the landings. The back stairs are by the green EXIT sign.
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
{ pq_last_bell:
    Handler: Wake up. Innsmouth's awake too, and you need to be out of that hotel.
- else:
    Handler: The storm's come ashore early, and the night has started. You need to be out of that hotel.
}
Handler: Get down to the promenade. From the lobby, go east along the landings. The back stairs are by the green EXIT sign.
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
// What the player did, in words (no printed numbers). caught = guests knocked out who were cultists; left = cultists
// still standing plus any helped onto the altar. Cultists number one to three, so with caught >= 1 the total is exact.
~ temp caught = 0
{ pq_v_samira_beaten:
    ~ caught += 1
}
{ pq_v_rhys_beaten:
    ~ caught += 1
}
{ pq_v_grace_beaten:
    ~ caught += 1
}
{ pq_v_colin_beaten:
    ~ caught += 1
}
{ pq_v_lorna_beaten:
    ~ caught += 1
}
~ temp left = v_standing_n + pq_altar_waves
{ village_grade == "":
    Handler: You're out. Keep walking.
    -> debrief_warning
}
// How the night went comes first, so a lost night never opens on who was caught.
{
- v_wronged_n == 0 and v_rite_stopped:
    Handler: Nobody innocent was hurt, and you've stopped the rite.
- v_wronged_n == 0 and caught == 0:
    Handler: The rite went ahead.
- v_wronged_n == 0:
    Handler: Nobody innocent was hurt. The rite went ahead.
- v_wronged_n == 1 and v_rite_stopped:
    Handler: You knocked out one innocent guest. You've stopped the rite.
- v_wronged_n == 1:
    Handler: You knocked out one innocent guest. The rite went ahead.
- v_wronged_n == 2 and v_rite_stopped:
    Handler: You knocked out two innocent guests. You've stopped the rite.
- v_wronged_n == 2:
    Handler: You knocked out two innocent guests. The rite went ahead.
- v_rite_stopped:
    Handler: You knocked out at least three innocent guests. You've stopped the rite.
- else:
    Handler: You knocked out at least three innocent guests. The rite went ahead.
}
{
- caught == 0 and v_wronged_n == 0:
    Handler: You didn't knock anyone out, so every cultist is still free.
- caught == 0:
    Handler: You didn't catch any of the cultists.
- left == 0 and caught == 1:
    Handler: You caught the only cultist.
- left == 0 and caught == 2:
    Handler: You caught both cultists.
- left == 0:
    Handler: You caught all three cultists.
- caught == 1 and left == 1:
    Handler: You caught one of the two cultists.
- caught == 1:
    Handler: You caught one of the three cultists.
- else:
    Handler: You caught two of the three cultists.
}
// What the fake sign-in pages got. The same words whoever the guests turn out to be.
{
- v_phish_samira_landed and v_phish_grace_landed:
    Handler: Samira and Grace both fell for your emails. That got you the sign-ins to Samira's inbox and Grace's laptop.
- v_phish_samira_landed:
    Handler: Samira fell for your email. That got you the sign-in to her inbox.
- v_phish_grace_landed:
    Handler: Grace fell for your email. That got you the sign-in to her laptop.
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
// What became of the sign-ins the player took. The same whether or not the guest was one of them.
{
- v_phish_samira_landed and v_phish_grace_landed:
    Handler: I've had Samira's and Grace's passwords changed, so the ones you took are no use to anyone now.
- v_phish_samira_landed:
    Handler: I've had Samira's password changed, so the one you took is no use to anyone now.
- v_phish_grace_landed:
    Handler: I've had Grace's password changed, so the one you took is no use to anyone now.
}
{ village_grade == "best":
    Narrator: Innsmouth will be quiet for a while. But the town still owes the sea, and somebody here will try again.
- else:
    Narrator: We thought Mother Hydra was the worst of it. She serves something older, further out to sea.
}
#ending_check
~ v_debrief_go = true
#exit_conversation
-> DONE
