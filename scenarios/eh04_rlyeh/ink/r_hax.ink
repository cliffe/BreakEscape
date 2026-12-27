// Agent HaX on the sat-link. Home knot `start` is the text thread: opt-in hints, a nudge then
// the method, never a code or what a cell shows. `opening_call` rings at the start
// (timedConversation): LORE_LINES_EH04 section 1, R-H1, R-H2, R-H3, R-H5x, R-H6, word for word.

VAR cap_rules_told = false
VAR pq_last_bell = false

VAR hx_logins_n = 0
VAR hx_locks_n = 0
VAR hx_hut_n = 0
VAR hx_errand_n = 0
VAR hx_calls_n = 0

=== start ===
Agent HaX: Message me if you're stuck. I'll give you a pointer, and only if you ask.
-> hub

=== hub ===
+ {not pq_last_bell and not cap_rules_told} [Where do I start?] -> start_hint
+ {not pq_last_bell and hx_logins_n < 2} [How do I get into the bridge PC?] -> logins_hint
+ {not pq_last_bell and hx_locks_n < 2} [How do I open the lockers and kit bags?] -> locks_hint
+ {not pq_last_bell and hx_hut_n < 2} [How do I get into the lab hut?] -> hut_hint
+ {not pq_last_bell and hx_errand_n < 2} [How do I check what someone is really after?] -> errand_hint
+ {not pq_last_bell and hx_calls_n < 2} [How sure do I need to be before I act?] -> calls_hint
+ {not pq_last_bell} [How does this end?] -> end_hint
+ {pq_last_bell} [Where do I go now?] -> deck_hint
+ [(Close.)]
    #exit_conversation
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
- else: Agent HaX: Check the casebook. Put down only the ones with two marks. Vouch only for the ones who come up clean.
}
-> hub

=== end_hint ===
Agent HaX: The muster call's on the bridge. Sounding it ends the night's calls. Anyone you haven't dealt with stays as they are.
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
Agent HaX: Six people walked over the mud from the Skerry at first light. Five are standing your posts. One to three of them want him awake.
Agent HaX: Start with the captain, in her cabin off the bridge. I'm on the sat-link if you're stuck.
#exit_conversation
-> DONE
