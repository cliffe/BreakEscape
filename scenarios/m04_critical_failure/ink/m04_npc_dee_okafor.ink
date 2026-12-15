// ===========================================
// DEE OKAFOR - night crew, taken from bay 2B (SCADA control room, tied)
// Mission 4: Critical Failure
//
// The player's choice: cut her free (she walks out the front and is safe) or
// leave her tied while Relay is still hunting. The cost is in the choice text.
// ===========================================

VAR crew_hurt = false
VAR dee_freed = false

=== start ===
{dee_freed: -> dee_gone}
-> dee_tied

=== dee_tied ===
Dee Okafor: Get these off me. She said she'd be back.

+ [Cut the ties. She can walk out the front.]
    Dee Okafor: Thanks. I'm going out the front and I'm not stopping.
    ~ dee_freed = true
    #set_global:dee_freed:true
    #exit_conversation
    -> dee_gone

+ [Leave her tied. Relay is still hunting.]
    Dee Okafor: Don't be long.
    #exit_conversation
    -> dee_tied

// Resting knot: she has gone, but the story never ends (lesson 21).
=== dee_gone ===
Dee Okafor: I'm not stopping. Go and finish it.

+ [Nod. Let her go.]
    #exit_conversation
    -> dee_gone
