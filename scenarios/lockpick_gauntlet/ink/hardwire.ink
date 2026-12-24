// Pinfold Locks: Hardwire in person, in the shop.
// `start` is the opening (timed conversation on game load). Later visits go
// straight to the shared hint hub.

INCLUDE hardwire_hints.ink

VAR briefed = false

=== start ===
{briefed: -> hub}
~ briefed = true
Hardwire: Someone broke in last night and ran when the alarm went. We need into the back store before the shop opens.
Hardwire: Owner's away, and her keys are with her. So we're doing this the slow way.
Hardwire: Pick set's on the counter. There's a practice lock on a board next to it if you want a go first.
+ [Show me how it works.]
    Hardwire: Tap tension first. Lift the pin glowing yellow. Let go when it goes green. Then the next.
    Hardwire: Try it on the board. Then the workshop door.
    -> hub
+ [I've done this before.]
    Hardwire: Good. Workshop door first, then. I'm here if you want me.
    -> hub
