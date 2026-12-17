// Mission 8: The Mole - background bark. Reads one scenario global (ops_watch_upset), no tasks.
// Speaker: Junior Analyst
// PASS 2 (lesson 21): never reaches DONE; the exit returns to the hub.
// Phase 4 dialogue C1 (D8-2): the m03/m07 quiet flag (re-entry line on a
// re-talk only), and met so a page reload doesn't replay the opener.
// Office-life delta (office_life/DELTA_PLAN.md 6.2): after trouble on the ops
// floor she says one line and exits, on a first talk (guard in start) or a later one (guard in hub).
VAR hub_quiet = false
VAR met = false
VAR ops_watch_upset = false

=== start ===
{ ops_watch_upset:
    ~ met = true
    -> upset
}
{ met: -> hub }
~ met = true
Junior Analyst: You're the one the Director brought in. Don't tell me anything. Knowing things is how you end up in an interview room.
Junior Analyst: I've read the same threat feed six times tonight and couldn't tell you a word of it. Everyone's watching the door.
-> back

=== back ===
~ hub_quiet = true
-> hub

=== upset ===
Junior Analyst: I saw that. I'm not saying a word to anyone. Please, just go.
~ hub_quiet = true
#exit_conversation
-> hub

=== hub ===
{ ops_watch_upset and not hub_quiet: -> upset }
{ not hub_quiet:
    Junior Analyst: {&Still here. Still reading the same paragraph.|Yes?}
}
~ hub_quiet = false
+ [I'll leave you to it.]
    Junior Analyst: Close the door behind you. Please.
    #exit_conversation
    -> back
