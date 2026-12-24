// ===========================================
// DEE OKAFOR - night crew, taken from bay 2B (SCADA control room, tied)
// Mission 4: Critical Failure
//
// The player's choice: cut her free (she walks out the front and is safe) or
// leave her tied while Relay is still hunting. The cost is in the choice text.
// ===========================================

VAR crew_hurt = false
VAR dee_freed = false
// Relay down or talked round: nothing left for Dee's shout to bring. Read only.
VAR operative_relay_defeated = false
VAR relay_calmed = false

=== start ===
{dee_freed: -> dee_gone}
-> dee_tied

=== dee_tied ===
Dee Okafor: Get these off me. She said she'd be back.

+ [{operative_relay_defeated or relay_calmed:Cut the ties.|Cut the ties. She'll call for Gareth, and Relay will hear.}]
    Dee Okafor: Thanks. Gareth! Gareth, I'm in here! #delivery: shouting for help
    Dee Okafor: I'm going out the front and I'm not stopping.
    ~ dee_freed = true
    #set_global:dee_freed:true
    #exit_conversation
    -> dee_gone

+ [{operative_relay_defeated or relay_calmed:Leave her tied for now.|Leave her tied. Relay stays on you, not her.}]
    {operative_relay_defeated or relay_calmed:
        Dee Okafor: Don't be long.
    - else:
        Dee Okafor: Don't be long. She's still out there.
    }
    #exit_conversation
    -> dee_tied

// Resting knot: she has gone, but the story never ends (lesson 21).
=== dee_gone ===
Dee Okafor: I'm not stopping. Go and finish it.

+ [Nod. Let her go.]
    #exit_conversation
    -> dee_gone
