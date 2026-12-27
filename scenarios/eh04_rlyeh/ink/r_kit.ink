// Kit Barlow: skeleton stub. Wording is rewritten later (C4); keep the conditions and tags.

VAR kit_asked_tools = false
VAR kit_pick_lent = false

=== start ===
Kit: All right? I'm Kit. I look after the deck.
-> hub

=== hub ===
+ {not kit_asked_tools} [Have you got any tools I could use?] -> tools
+ {kit_asked_tools and not kit_pick_lent} [Can I borrow your picks?] -> pick
+ [See you later.]
    #exit_conversation
    Kit: Right you are.
    -> hub

=== tools ===
#set_global:kit_asked_tools:true
~ kit_asked_tools = true
Kit: Half the lockers on this ship stick. I keep a set of picks for them.
-> hub

=== pick ===
#set_global:kit_pick_lent:true
~ kit_pick_lent = true
#give_item:lockpick:kit_lockpick
Kit: Go on, then. I'll want them back.
-> hub
