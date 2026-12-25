// Pinfold Locks: Hardwire in person, in the shop.
// `start` is the opening (timed conversation on game load). The mission brief
// already holds the facts, so the opening only adds what is new. Later visits
// go straight to the shared hint hub.

INCLUDE hardwire_hints.ink

VAR briefed = false

=== start ===
{briefed: -> hub}
~ briefed = true
Hardwire: The owner's said go ahead, so it's picks.
Hardwire: Practice lock on the board by the pick set, if you want a go first. Then the workshop door.
+ [Show me how it works.]
    Hardwire: Tap tension first. Lift the pin glowing yellow. Let go when it goes green. Then the next.
    Hardwire: Try it on the board.
    -> hub
+ [I've done this before.]
    Hardwire: Good. Workshop door, then. I'm here if you want me.
    -> hub
