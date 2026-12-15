// ===========================================
// GARETH PRICE - night foreman, bay 2B (Hall 2)
// Mission 4: Critical Failure
//
// Ambient, brisk. He gives the player one true thing about the hall and one
// about the alarm. Re-approachable, so the chat never ends (lesson 21).
// ===========================================

VAR crew_warned = false
VAR crew_hurt = false
// Synced from the scenario.
VAR blackout_on = false
VAR dee_window_over = false
// Local: skip the opener once, right after a goodbye.
VAR gareth_quiet = false

=== start ===
{gareth_quiet:
    ~ gareth_quiet = false
- else:
    {
    - dee_window_over:
        Gareth Price: Dee went for the breaker. She's not back.
    - blackout_on:
        Gareth Price: Who killed the lights?
    - else:
        Gareth Price: Bay's closed unless you've a permit.
    }
}
-> gareth_hub

=== gareth_hub ===
+ [Would you leave if there was an alarm?]
    Gareth Price: Not without the desk calling it. The klaxon goes, we go.
    -> gareth_hub
+ [Anything wrong in here?]
    Gareth Price: Hall's been sour since midnight. The panel says it's fine.
    -> gareth_hub
+ [Nothing. Carry on.]
    ~ gareth_quiet = true
    #exit_conversation
    Gareth Price: Mind how you go.
    -> start
