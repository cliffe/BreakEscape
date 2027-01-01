// Noor Haddad, front desk manager (demo_ops_explore). Short hub; she knows the building, not the answers.
// met_noor: ink-local first-meeting flag.
VAR met_noor = false

=== start ===
{ met_noor:
    # speaker:npc
    Still here.
    -> hub
}
~ met_noor = true
# speaker:npc
Morning. Wendell said someone was coming to test the network.
-> hub

=== hub ===
- (choices)
* [What runs on your PC?]
    # speaker:npc
    The visitor list, and the bookkeeping. Mo comes in on Thursdays to do the books on it.
    -> choices
* [What's in the comms room?]
    # speaker:npc
    A couple of boxes with lights on. Wendell looks after them. He's in there now.
    -> choices
* [What's on the plant network?]
    # speaker:npc
    The chiller, mostly. If that stops, the freezers warm up. Ask Wendell, it's his.
    -> choices
+ [I'll let you get on.]
    # speaker:npc
    Cheers.
    # exit_conversation
    -> END
