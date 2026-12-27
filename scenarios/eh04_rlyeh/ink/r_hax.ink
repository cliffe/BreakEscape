// Agent HaX on the sat-link. Home knot `start` is the text thread: opt-in hints, a nudge then
// the method, never a code or what a cell shows. `opening_call` rings at the start
// (timedConversation): LORE_LINES_EH04 section 1, R-H1, R-H2, R-H3, R-H5x, R-H6, word for word.

VAR cap_rules_told = false
VAR pq_finale = false
VAR r_in_engine_room = false
VAR r_recorder_docked = false
VAR r_on_run_deck = false
VAR se_intel_solheim_e = false
VAR se_intel_brooks_e = false
VAR se_intel_bell_e = false
VAR se_intel_ito_e = false
VAR se_intel_karimi_e = false
VAR se_intel_solheim_p = false
VAR pq_solheim_revealed = false
VAR pq_solheim_beaten = false
VAR pq_solheim_wronged = false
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
VAR se_intel_solheim_c = false
VAR se_intel_brooks_c = false
VAR se_intel_bell_c = false
VAR se_intel_ito_c = false
VAR se_intel_karimi_c = false

=== function any_engine_read() ===
~ return se_intel_solheim_e or se_intel_brooks_e or se_intel_bell_e or se_intel_ito_e or se_intel_karimi_e

=== function any_sheet_read() ===
~ return se_intel_solheim_c or se_intel_brooks_c or se_intel_bell_c or se_intel_ito_c or se_intel_karimi_c

=== function under_way() ===
~ return cap_rules_told or cap_asked_night or cap_asked_engine or r_in_engine_room

=== function ask_logins() ===
~ return not cap_login_given and hx_logins_n < 2

=== function ask_locks() ===
~ return not (kit_pick_lent and pilar_ring_given) and hx_locks_n < 2

=== function ask_hut() ===
~ return not any_sheet_read() and hx_hut_n < 2

=== function can_get_in() ===
~ return ask_logins() or ask_locks() or ask_hut()

=== function can_remind() ===
~ return hx_errand_n < 2 or hx_calls_n < 2 or hx_end_n < 1

=== start ===
Agent HaX: Message me if you're stuck. I'll give you a pointer, and only if you ask.
-> hub

=== hub ===
{ hx_left:
    ~ hx_left = false
    Agent HaX: What do you need?
}
-> topics

// At most six choices at once, the exit included. Hints for where the player is come first;
// the rest sit in two sub-menus.
= topics
* {not pq_finale and not cap_rules_told} [Where do I start?] -> start_hint
* {not pq_finale and under_way() and not r_in_engine_room} [How do I get into the engine room?] -> engine_door_hint
* {not pq_finale and r_in_engine_room and not any_engine_read()} [What about the engine controller?] -> controller_hint
* {not pq_finale and under_way() and not r_recorder_docked and not se_intel_solheim_p} [What's the dock on the bridge for?] -> dock_hint
* {pq_finale and not r_on_run_deck} [Where do I go now?] -> deck_hint
* {pq_finale and r_on_run_deck} [What do I do up here?] -> run_hint
+ {not pq_finale and can_get_in()} [Help me get into something.] -> get_in
+ {not pq_finale and can_remind()} [Remind me how this works.] -> remind
+ [(Close.)]
    ~ hx_left = true
    #exit_conversation
    -> hub.topics

= get_in
+ {ask_logins()} [How do I get into the bridge PC?] -> logins_hint
+ {ask_locks()} [How do I open the lockers and kit bags?] -> locks_hint
+ {ask_hut()} [How do I get into the lab hut?] -> hut_hint
+ [Something else.] -> hub.topics

= remind
+ {hx_errand_n < 2} [How do I check what someone is really after?] -> errand_hint
+ {hx_calls_n < 2} [How sure do I need to be before I act?] -> calls_hint
+ {hx_end_n < 1} [How does this end?] -> end_hint
+ [Something else.] -> hub.topics

=== engine_door_hint ===
Agent HaX: That door wants a card. Ask the captain what happened last night.
-> hub

=== controller_hint ===
Agent HaX: It wants the engine login. That went round by email this morning. Try the bridge PC.
-> hub

=== dock_hint ===
{ pq_solheim_revealed or pq_solheim_beaten or pq_solheim_wronged:
    Agent HaX: It reads voyage recorders. Try the radio spares drawer for the Skerry's.
- else:
    Agent HaX: It reads voyage recorders. Ask Ingrid about the Skerry's.
}
-> hub

=== run_hint ===
Agent HaX: Look for the run controls on the deck.
-> hub

=== start_hint ===
Agent HaX: The captain. Her cabin's the door on the east side of the bridge.
-> hub

=== logins_hint ===
~ hx_logins_n += 1
{ hx_logins_n:
- 1: Agent HaX: The captain has the bridge login. Ask her about the engine first.
- else: Agent HaX: If you'd rather not ask her, the incident locker in her cabin has a card with her spare numbers.
}
-> hub

=== locks_hint ===
~ hx_locks_n += 1
{ hx_locks_n:
- 1: Agent HaX: Kit fixes things in the mess. Pilar watches the brig. Between them they can open most of this ship.
- else: Agent HaX: Ask Kit about tools and he'll lend you his picks. Ask Pilar about the bags and she'll give you the keys.
}
-> hub

=== hut_hint ===
~ hx_hut_n += 1
{ hx_hut_n:
- 1: Agent HaX: The hut's key sits in a code box by its door. The camp's supply ship knows the code.
- else: Agent HaX: Call them on the bridge radio as a ship they trust, with its call sign. Or freeze the lock with something from the engine room.
}
-> hub

=== errand_hint ===
~ hx_errand_n += 1
{ hx_errand_n:
- 1: Agent HaX: Each of the five wants something fetched. Find out why before you hand it over.
- else: Agent HaX: Check their errand and their kit bag first. If you're still not sure, keep the thing.
}
-> hub

=== calls_hint ===
~ hx_calls_n += 1
{ hx_calls_n:
- 1: Agent HaX: One mark on its own proves nothing. Two marks out of four, and they're one of them.
- else: Agent HaX: Check the casebook. Punch only the ones with two marks, then confirm. Vouch only for the clean ones.
}
-> hub

=== end_hint ===
~ hx_end_n += 1
Agent HaX: When you're done, sound the muster alarm on the bridge. You can't change a call after that.
-> hub

=== deck_hint ===
Agent HaX: The run deck. Out onto the open deck and go north.
-> hub

=== opening_call ===
// lint: call-knot
Agent HaX: The city round your ship is R'lyeh. It came up out of the sea last night.
Agent HaX: Something called Cthulhu sleeps under it. Thousands of people have been typing the same word in their sleep. That's him, dreaming.
Agent HaX: Up the steps there's a stone door the size of a church. When it's fully open he wakes, and everyone who dreamed that word walks into the sea.
Agent HaX: In 1925 a steamer met him here. Her log says they turned round, rammed him, and got away. The Orme has an ice bow.
Agent HaX: Six people walked over the mud from the Skerry at first light. Five are standing your posts. Some of them want him awake. Find out who before the muster.
Agent HaX: Start with the captain, in her cabin off the bridge. I'm on the sat-link if you're stuck.
#exit_conversation
-> DONE
