// Mateusz lends the records badge, or lets a cloner copy it. Test only.
VAR tm_message_passed = false
VAR player_role = ""
VAR badge_given = false

=== start ===
Hiya. Mind the wet floor.
-> hub

=== hub ===
+ {not tm_message_passed} [Aroha says the tea's gone cold.]
    ~ tm_message_passed = true
    Again? Right, thanks for telling me.
    -> hub
+ {not badge_given} [Could I borrow your records badge?]
    ~ badge_given = true
    #give_item:keycard:tm_records_badge
    Go on, but bring it back.
    -> hub
+ {player_role == "cloner"} [Chat while the cloner reads the badge.]
    #clone_keycard:tm_records_card
    Lovely weather for being indoors, isn't it?
    -> hub
+ [I'll let you get on.]
    Cheers.
    #exit_conversation
    -> hub
