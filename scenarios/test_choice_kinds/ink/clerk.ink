// test_choice_kinds, person NPC clerk: one choice of every kind (#kind:<name> inside the brackets)
// and one untagged choice, which keeps an empty icon slot so its text lines up with the rest.
=== start ===
Clerk: Evening. What do you need?
-> hub

=== hub ===
+ [Where were you last night when the alarm went off? #kind:ask]
    Clerk: Here till nine. Ask the porter.
    -> hub
+ [I'm from the gas board. #kind:trick]
    Clerk: Course you are.
    -> hub
+ [Let me carry that box for you. #kind:help]
    Clerk: Ta. Put it by the door.
    -> hub
+ [Look at this receipt I found. #kind:show]
    Clerk: That's our paper. Not my writing.
    -> hub
+ [You took the ledger. #kind:accuse]
    Clerk: I did not. Check the till roll.
    -> hub
+ [I'll check your badge reader. #kind:tech]
    Clerk: Go on. It's been playing up for weeks.
    -> hub
+ [Nice weather.]
    Clerk: If you like rain.
    -> hub
+ [I'll be off. #kind:leave]
    Clerk: Mind the step.
    #exit_conversation
    -> DONE
