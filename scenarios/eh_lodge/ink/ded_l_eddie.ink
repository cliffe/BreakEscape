// Eldritch Hacker lodge, "Members' Night": Eddie Tarrant, the odd-job man (early-fights PLAN 11 and 11b).
// Staff, like Gwen and Kwame: no fact, no clue, no trust, no deal, no hearsay. Text only, silent. Same words in every deal.
// Two records share this ink: ded_l_eddie (bar, near the terrace door) and ded_l_eddie_out (terrace, shown once he has
// walked out). Talking to him in the bar is what "met" means: his walk-out waits for it.
// Outside, talking to him starts the change (lodge_deep_a_armed); the timers do the rest, held while any window is open.
VAR lodge_eddie_met = false // Synced scenario global: the player has talked to him in the bar
VAR lodge_eddie_out = false // Synced scenario global: he is out on the terrace (set by his walk-out, never by this ink)
VAR lodge_deep_a_armed = false // Synced scenario global: starts the change on the terrace (timers gate it on not below, not closed)
VAR eddie_jug_asked = false
VAR eddie_members_asked = false

=== start ===
{ lodge_eddie_out: -> outside }
{ lodge_eddie_met: -> again }
~ lodge_eddie_met = true
Eddie Tarrant: Eddie Tarrant. I do the boiler and the gutters. Mind that jug, it's mine.
-> topics

=== topics ===
* {not eddie_jug_asked} [All of it? #kind:ask] -> jug
* {not eddie_members_asked} [What do you make of the members? #kind:ask] -> members
+ [I'll let you get on. #kind:leave] -> leave

=== jug ===
~ eddie_jug_asked = true
Eddie Tarrant: Third tonight. I can't seem to stop. Never been thirsty like this.
-> topics

=== members ===
~ eddie_members_asked = true
Eddie Tarrant: I don't. I fix what they break.
-> topics

=== leave ===
Eddie Tarrant: Right you are. Anything drips or sticks, shout for me. #exit_conversation
-> topics

// Later visits in the bar: one short line, never the opening again.
=== again ===
Eddie Tarrant: {&Still here. Still thirsty.|Boiler's fine, if anyone asks.|Kwame's watering this down, I swear.} #exit_conversation
-> topics

// On the terrace he keeps his back to the player. The line about the calling comes as a bark once this chat closes.
=== outside ===
~ lodge_deep_a_armed = true
Eddie Tarrant: Give me a minute. I need the air. #exit_conversation
-> topics
