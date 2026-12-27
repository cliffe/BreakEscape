// Kit Barlow, the Orme's bosun, mending the pump in the mess. Lends the lockpick on a gated
// choice. Keep the conditions and tags on that choice.

VAR kit_asked_tools = false
VAR kit_pick_lent = false
VAR kit_left = false
// Kits: scenario globals. The loan waits on the captain; the card copy does not (it is no loan).
VAR cap_rules_told = false
VAR r_has_copier = false
VAR kit_card_copied = false

=== start ===
{ kit_left: -> hub }
{ start > 1:
    Kit Barlow: Still here. This pump's not going anywhere, and nor am I.
    -> hub
}
Kit Barlow: Oh, hi. Kit. I'm the bosun. Sorry, I'd shake hands but they're all pump grease.
-> hub

=== hub ===
{ kit_left:
    ~ kit_left = false
    Kit Barlow: Hiya. What do you need?
}
-> topics

= topics
+ {not kit_asked_tools} [Have you got any tools I could use?] -> tools
+ {kit_asked_tools and not kit_pick_lent and cap_rules_told} [Can I borrow your picks?] -> pick
+ {kit_asked_tools and not kit_pick_lent and not cap_rules_told} [Can I borrow your picks?]
    Kit Barlow: Not till the captain's given you the job. She's in her cabin, off the bridge.
    -> hub
+ {r_has_copier and not kit_card_copied} [Is that the engine room card on your belt?] -> copy_card
+ [What are you doing?]
    Kit Barlow: The bilge pump packed up when we hit. If the hull's leaking, we'll want it working.
    -> hub
+ [See you later.]
    ~ kit_left = true
    #exit_conversation
    Kit Barlow: Right you are.
    -> hub.topics

=== tools ===
#set_global:kit_asked_tools:true
~ kit_asked_tools = true
Kit Barlow: Half the lockers on this ship jam. I keep a set of picks for them. Don't tell the captain.
-> hub

=== pick ===
#set_global:kit_pick_lent:true
~ kit_pick_lent = true
#give_item:lockpick:kit_lockpick
Kit Barlow: Go on, then. They won't open everything, mind. I'll want them back.
-> hub

=== copy_card ===
#set_global:kit_card_copied:true
~ kit_card_copied = true
#clone_keycard:RLYEH-BOSUN-03
Kit Barlow: That's the one. Engine room only. Nothing else on this ship answers to it.
-> hub
