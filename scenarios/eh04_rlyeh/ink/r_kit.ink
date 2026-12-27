// Kit Barlow, the Orme's bosun, mending the pump in the mess. Lends the lockpick on a gated
// choice. Keep the conditions and tags on that choice.

VAR kit_asked_tools = false
VAR kit_pick_lent = false
VAR kit_met = false
VAR back = 0      // 0 nothing; 2 next visit opens with a return line
// Kits: scenario globals. The loan waits on the captain; the card copy does not (it is no loan).
VAR cap_rules_told = false
VAR r_has_copier = false
VAR kit_card_copied = false
// The examiner starts with a pick set, so Kit's loan is never offered to them.
VAR r_role_examiner = false

=== start ===
{ not kit_met:
    ~ kit_met = true
    Kit Barlow: Oh, hi. Kit. I'm the bosun. Sorry, I'd shake hands but they're all pump grease.
}
-> hub

=== hub ===
{
- back == 2:
    ~ back = 0
    Kit Barlow: {&Hiya. Back again?|Still here. This pump's not going anywhere, and nor am I.|Hi. Hands still greasy, sorry. What can I do?}
- back == 1:
    ~ back = 2
}
-> topics

// The refused loan and the card copy stay sticky: the loan can be asked again once the captain
// has spoken, and a cancelled card read leaves the copy open.
= topics
* {not kit_asked_tools} [Have you got any tools I could use? #kind:ask] -> tools
* {kit_asked_tools and not kit_pick_lent and not r_role_examiner and cap_rules_told} [Can I borrow your picks? #kind:ask] -> pick
+ {kit_asked_tools and not kit_pick_lent and not r_role_examiner and not cap_rules_told} [Can I borrow your picks? #kind:ask]
    Kit Barlow: Not till the captain's given you the job. She's in her cabin, off the bridge.
    -> hub
+ {r_has_copier and not kit_card_copied} [Is that the engine room card on your belt? #kind:tech] -> copy_card
* [What are you doing? #kind:ask]
    Kit Barlow: The bilge pump packed up when we hit. If the hull's leaking, we'll want it working.
    -> hub
+ [See you later. #kind:leave]
    ~ back = 2
    Kit Barlow: Right you are. #exit_conversation
    -> hub

=== tools ===
#set_global:kit_asked_tools:true
~ kit_asked_tools = true
{ r_role_examiner:
    Kit Barlow: Only these spanners, and the pump needs them. You've brought your own kit, by the look of it.
- else:
    Kit Barlow: Half the lockers on this ship jam. I keep a set of picks for them. Don't tell the captain.
}
-> hub

=== pick ===
#set_global:kit_pick_lent:true
~ kit_pick_lent = true
#give_item:lockpick:kit_lockpick
Kit Barlow: Go on, then. They won't open everything, mind. I'll want them back.
-> hub

// kit_card_copied is set by the handler's card_cloned mapping once the copy is saved, so a cancelled
// read leaves this choice open. A choice list drawn before that save lands can still offer it once: the guard.
=== copy_card ===
{ kit_card_copied:
    Kit Barlow: You've already copied it. Engine room only, remember.
    -> hub
}
#clone_keycard:RLYEH-BOSUN-03
Kit Barlow: That's the one. It only opens the engine room.
-> hub
