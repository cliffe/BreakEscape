// The handler on the sat-link. Home knot `start` is the text thread: opt-in hints, a nudge then
// the method, never a code or what a cell shows. The opening is the Handler in person on the bridge
// (handler_here, r_handler_here.ink); after an early close, key_again repeats its two key lines.

VAR cap_rules_told = false
VAR pq_finale = false
VAR pq_last_bell = false
VAR rite_call = 0
VAR r_in_engine_room = false
VAR r_recorder_docked = false
VAR r_on_run_deck = false
// Clue engine counts (server-set, TopicClueGlobals): people whose posts the player has read, break-ins done, questions asked.
VAR tc_openers = 0
VAR tc_breakins = 0
VAR tc_asked = 0
VAR pq_solheim_revealed = false
VAR pq_solheim_beaten = false
VAR pq_solheim_wronged = false
VAR pq_brooks_revealed = false
VAR pq_brooks_beaten = false
VAR pq_brooks_wronged = false
VAR pq_bell_revealed = false
VAR pq_bell_beaten = false
VAR pq_bell_wronged = false
VAR pq_ito_revealed = false
VAR pq_ito_beaten = false
VAR pq_ito_wronged = false
VAR pq_karimi_revealed = false
VAR pq_karimi_beaten = false
VAR pq_karimi_wronged = false
VAR pq_solheim_handed = false
VAR pq_brooks_handed = false
VAR pq_bell_handed = false
VAR pq_ito_handed = false
VAR pq_karimi_handed = false
VAR hx_left = false

VAR hx_logins_n = 0
VAR hx_locks_n = 0
VAR hx_hut_n = 0
VAR hx_errand_n = 0
VAR hx_calls_n = 0
VAR hx_end_n = 0

VAR cap_asked_night = false
VAR cap_asked_engine = false
VAR cap_login_given = false
VAR kit_pick_lent = false
VAR pilar_ring_given = false
// Synced scenario global (also read by r_handler_here.ink)
VAR r_call_answered = false
// Synced scenario global (also read by r_handler_here.ink)
VAR r_briefing_done = false
VAR hx_key_told = false
VAR hx_wifi_n = 0
VAR hx_doorlog_n = 0

// Someone has been knocked out or has shown their hand. Says nothing about who, or what they were.
=== function any_caught() ===
~ return pq_solheim_beaten or pq_solheim_wronged or pq_solheim_revealed or pq_brooks_beaten or pq_brooks_wronged or pq_brooks_revealed or pq_bell_beaten or pq_bell_wronged or pq_bell_revealed or pq_ito_beaten or pq_ito_wronged or pq_ito_revealed or pq_karimi_beaten or pq_karimi_wronged or pq_karimi_revealed

// Every one of the five is knocked out, or vouched for (their errand done and no sign shown). A cultist shown
// but still standing does not count: they would stay free at the muster.
=== function all_settled() ===
~ return (pq_solheim_beaten or pq_solheim_wronged or (pq_solheim_handed and not pq_solheim_revealed)) and (pq_brooks_beaten or pq_brooks_wronged or (pq_brooks_handed and not pq_brooks_revealed)) and (pq_bell_beaten or pq_bell_wronged or (pq_bell_handed and not pq_bell_revealed)) and (pq_ito_beaten or pq_ito_wronged or (pq_ito_handed and not pq_ito_revealed)) and (pq_karimi_beaten or pq_karimi_wronged or (pq_karimi_handed and not pq_karimi_revealed))

=== function under_way() ===
~ return cap_rules_told or cap_asked_night or cap_asked_engine or r_in_engine_room

=== function ask_logins() ===
~ return not cap_login_given and hx_logins_n < 2

=== function ask_locks() ===
~ return not (kit_pick_lent and pilar_ring_given) and hx_locks_n < 2

=== function ask_hut() ===
~ return hx_hut_n < 2

=== function ask_wifi() ===
~ return hx_wifi_n < 1

// The opening closed early: the key is offered until the opening has been heard to the end, and not
// once the muster has sounded (the calls stand by then).
=== function ask_key() ===
~ return not r_briefing_done and not pq_last_bell and not pq_finale and not hx_key_told

=== function ask_doorlog() ===
~ return hx_doorlog_n < 1

=== function can_get_in() ===
~ return ask_logins() or ask_locks() or ask_hut() or ask_wifi() or ask_doorlog()

=== function can_remind() ===
~ return hx_errand_n < 2 or hx_calls_n < 2 or hx_end_n < 1

=== start ===
Handler: I'm on this line if you need me. Ask once for a pointer, twice for the method.
-> hub

=== hub ===
{ hx_left:
    ~ hx_left = false
    Handler: What do you need?
}
-> topics

// At most six choices at once, the exit included. Hints for where the player is come first;
// the rest sit in two sub-menus.
= topics
+ {pq_last_bell and not pq_finale} [I'm done here. What now? #kind:say] -> go_below_now
+ {ask_key()} [What am I looking for? #kind:ask] -> key_again
// Sticky: the answer follows what the player has done (start_hint), so asking again after new work moves it on.
+ {not pq_finale and not pq_last_bell} [Where do I start? #kind:ask] -> start_hint
* {not pq_finale and under_way() and not r_in_engine_room} [How do I get into the engine room? #kind:ask] -> engine_door_hint
* {not pq_finale and r_in_engine_room} [What about the engine controller? #kind:ask] -> controller_hint
* {not pq_finale and under_way() and not r_recorder_docked} [What's the dock on the bridge for? #kind:ask] -> dock_hint
* {pq_finale and not r_on_run_deck} [Where do I go now? #kind:ask] -> deck_hint
* {pq_finale and r_on_run_deck} [What do I do up here? #kind:ask] -> run_hint
+ {not pq_finale and can_get_in()} [Help me get into something. #kind:ask] -> get_in
// After the last bell the calls stand, so the reminders go: it keeps the menu at six with "I'm going below." on it.
// While "What am I looking for?" is on offer the reminders wait, which keeps the menu at six.
+ {not pq_finale and not pq_last_bell and can_remind() and not ask_key()} [Remind me how this works. #kind:ask] -> remind
+ [(Close.) #kind:leave]
    ~ hx_left = true
    #exit_conversation
    -> hub.topics

= get_in
+ {ask_logins()} [How do I get into the bridge PC? #kind:ask] -> logins_hint
+ {ask_locks()} [How do I open the lockers and kit bags? #kind:ask] -> locks_hint
+ {ask_hut()} [How do I get into the lab hut? #kind:ask] -> hut_hint
+ {ask_wifi()} [How do I get on the ship's Wi-Fi? #kind:ask] -> wifi_hint
+ {ask_doorlog()} [How do I find out where someone was? #kind:ask] -> doorlog_hint
+ [Something else. #kind:say] -> hub.topics

= remind
+ {hx_errand_n < 2} [What about the jobs they ask me to do? #kind:ask] -> errand_hint
+ {hx_calls_n < 2} [How sure do I need to be before I act? #kind:ask] -> calls_hint
+ {hx_end_n < 1} [How does this end? #kind:ask] -> end_hint
+ [Something else. #kind:say] -> hub.topics

=== go_below_now ===
Handler: Right. Your calls stand.
#exit_conversation
~ rite_call += 1
-> hub

=== engine_door_hint ===
Handler: That door wants a card. Ask the captain what happened last night.
-> hub

=== controller_hint ===
Handler: It wants the engine login. That went round by email this morning. Try the bridge PC.
-> hub

=== dock_hint ===
Handler: It reads voyage recorders. Try the radio spares drawer for the Skerry's.
-> hub

=== run_hint ===
Handler: The captain's on the run deck. Talk to her.
-> hub

// By what the player has done, latest step first. Never how many are left, never who is or isn't one.
=== start_hint ===
{
- all_settled():
    Handler: That's all five. Sound the muster on the bridge.
- any_caught():
    Handler: Before you go for anyone else, check them against the signs in your casebook.
- tc_breakins > 0 and tc_asked > 0:
    Handler: Keep going through their pages, answers and things, then check the casebook.
- tc_breakins > 0:
    Handler: Now talk to them. Ask about what you've read.
- tc_asked > 0:
    Handler: Now get into something of theirs. What people lock up tells you more.
- tc_openers > 0:
    Handler: Ask them about what you've read. Or get into something they've locked.
- else:
    Handler: Your laptop. Read the crew's pages.
    { not cap_rules_told:
        Handler: Then the captain. Her cabin's the door on the east side of the bridge.
    }
}
-> hub

=== logins_hint ===
~ hx_logins_n += 1
{ hx_logins_n:
- 1: Handler: The captain has the bridge login. Ask her about the engine first.
- else: Handler: If you'd rather not ask her, the incident locker in her cabin has a card with her logins on it.
}
-> hub

=== locks_hint ===
~ hx_locks_n += 1
{ hx_locks_n:
- 1: Handler: Kit fixes things in the mess, and Pilar watches the brig. Between them they can open most of this ship.
- else: Handler: Once the captain's given you the job, ask Kit about tools and he'll lend you his picks. Ask Pilar about the bags and she'll give you the keys.
}
-> hub

=== hut_hint ===
~ hx_hut_n += 1
{ hx_hut_n:
- 1: Handler: The hut's in the camp, down the steps south of the landing. The supply ship holds its key box code, and the bridge radio reaches them.
- else: Handler: Call them as a ship they'd trust. The Skerry's papers are on the bridge. Or freeze the lock with something from the engine room.
}
-> hub

=== errand_hint ===
~ hx_errand_n += 1
{ hx_errand_n:
- 1: Handler: Each of the five has a job they want done. Do it for a cultist and you've helped them.
- else: Handler: Not sure about someone? Leave their job for now. The small favours are safe, and they warm people to you.
}
-> hub

=== calls_hint ===
~ hx_calls_n += 1
{ hx_calls_n:
- 1: Handler: Sure enough that the signs fit. Check what you've found against them in the casebook.
- else: Handler: To accuse someone, punch them, then confirm. Do it only to the ones the signs fit. Vouch only for the ones they don't.
}
-> hub

=== end_hint ===
~ hx_end_n += 1
Handler: When you're done, sound the muster alarm on the bridge. You can't change a call after that.
-> hub

=== deck_hint ===
Handler: The run deck. From the bridge, go west onto the open deck, then north.
-> hub

// The door log (logSources.door_log): it opens one person's entry, once.
=== doorlog_hint ===
~ hx_doorlog_n += 1
Handler: The door log on the bridge PC. It shows you one person, once. Choose who.
-> hub

=== wifi_hint ===
~ hx_wifi_n += 1
Handler: The ship's Wi-Fi box is on the bridge wall. Your laptop picks it up when you're close.
-> hub

// THE KEY (K1, K2, K3): word for word from r_handler_here.ink opening and scenario_brief; change all three together.
=== key_again ===
~ hx_key_told = true
Handler: Here's how you know a cultist. Anyone with a green stone idol.
Handler: Anyone who was at the basin edge this morning and is into the drowned bells. A lifeboat medal rules that out.
Handler: Anyone with any three of: the basin edge, the drowned bells, drowned towns, a wave tattoo. Find them before the muster.
-> hub
