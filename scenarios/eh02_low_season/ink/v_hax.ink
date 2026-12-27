// Agent HaX on the phone. Home knot `start` is the text thread: opt-in hints, one per route (a nudge, then the
// method; never the clue or a code). Calls (each needs a ring mapping in the scenario):
//   opening_call   at the start of the mission
//   bed_call       the bed reminder (ring it when the player has settled everyone, or on a timer)
//   promenade_call on room_entered:promenade, after village_grade is written; warns before the debrief

VAR village_grade = ""

VAR hx_door_n = 0
VAR hx_shoes_n = 0
VAR hx_rooms_n = 0
VAR hx_errand_n = 0
VAR hx_favour_n = 0
VAR hx_calls_n = 0

=== start ===
Message me if you get stuck. I'll give you a pointer, and only if you ask.
-> hub

=== hub ===
+ {hx_door_n < 2} [Where would I find out who used which door?] -> door_hint
+ {hx_shoes_n < 2} [How do I tell who went out last night?] -> shoes_hint
+ {hx_rooms_n < 2} [How do I get into the guest rooms?] -> rooms_hint
+ {hx_errand_n < 2} [How do I check what someone is really here for?] -> errand_hint
+ {hx_favour_n < 2} [Should I do the guests favours?] -> favour_hint
+ {hx_calls_n < 2} [How sure do I need to be before I act?] -> calls_hint
+ [What happens when I go to bed?] -> bed_hint
+ [(Close.)]
    #exit_conversation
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
- else: Two ways. Housekeeping keeps a pick set on the trolley. Or ask the housekeeper for her master key, with a reason that matches something she already knows to be true.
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
- 1: Doing a guest a favour tells you who they are. It also helps them, whoever they are.
- else: Check their errand and their room before you hand anything over. If you're still not sure, keep it.
}
-> hub

=== calls_hint ===
~ hx_calls_n += 1
{ hx_calls_n:
- 1: One odd thing is a bad night. Two of the four is someone who answers to the sea.
- else: Write down what you've seen in the casebook. Put down only the ones with two marks. Leave the rest alone.
}
-> hub

=== bed_hint ===
Room twelve. The evening ends when you lie down. Anyone you haven't dealt with stays as they are.
-> hub

=== opening_call ===
// lint: call-knot
Agent HaX: You've arrived. Good. Innsmouth, the hotel on the front, one night.
Agent HaX: Five people are staying or working there. Between one and three of them answer to something in the sea.
+ [How do I tell which?]
    Agent HaX: Evidence first. Door logs, shoes, what they're really here for, what's on their desks. Then make your calls.
    Agent HaX: Doing someone a favour shows you who they are. It helps them too, so be sure first.
    -> opening_end
+ [And if I get it wrong?]
    Agent HaX: Then someone innocent gets hurt, or someone guilty walks free. Evidence before accusations.
    Agent HaX: Doing someone a favour shows you who they are. It helps them too, so be sure first.
    -> opening_end

= opening_end
Agent HaX: When you've done what you can, go to bed in room twelve. Message me if you need a pointer.
#exit_conversation
-> DONE

=== bed_call ===
// lint: call-knot
Agent HaX: It's getting late. When you're ready, go to bed in room twelve.
Agent HaX: Anyone you haven't dealt with stays as they are. That's your call too.
#exit_conversation
-> DONE

=== promenade_call ===
// lint: call-knot
{ village_grade:
- "best": Agent HaX: You got every call right. Look at the beach. Nothing came out of the water for this hotel.
- "middle": Agent HaX: Most of your calls were right. Not all of them. That's why there's one of them on the shingle.
- "full": Agent HaX: Too many of your calls were wrong. That's why there are two of them down there.
- "fed": Agent HaX: Every call went wrong. Get to the bus stop, and don't look at the water.
- else: Agent HaX: You're out. Keep walking.
}
Agent HaX: Next is the debrief: who you read right, and who you didn't.
#exit_conversation
-> DONE
