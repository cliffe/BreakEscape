// Captain Abena Owusu on the player's phone (contact captain_phone, inRoom captain). Not wired in yet.
// Plan: tmp/handover/se1/PHONE_CALL_PLAN.md sections 1, 2 and 8. Sticky choices only; same words in every game.
// She gives no say-so, keys or orders by phone, to anyone: on her ship that is done face to face. Researched lines
// (both from Kit: se_intel_s_captain_cabinet from his cabins answer or his phone call, se_intel_s_captain_sayso from his
// key cabinet answer) warm her; she says plainly it is the phone, not the caller. She gives nothing and sets nothing.

VAR se_intel_s_captain_cabinet = false
VAR se_intel_s_captain_sayso = false
// Story stage (synced, as in her room ink): the log is signed.
VAR pq_last_bell = false
// Said in this call (reset at each pick-up).
VAR c_cabinet = false
VAR c_sayso = false
VAR c_quiet = false

// Silent home stub: the thread shows only past calls and the Call button.
=== start ===
+ [(Close.)]
    -> start

=== call_captain ===
// lint: call-knot
~ c_cabinet = false
~ c_sayso = false
~ c_quiet = false
{ pq_last_bell:
    #exit_conversation
    Captain: The night's done as far as I'm concerned. Get some rest.
    -> DONE
}
Captain: Owusu. Go ahead.
-> open

= open
+ {not se_intel_s_captain_cabinet} [Mention the key cabinet #kind:say #needs:se_intel_s_captain_cabinet #needs_reason:needs_phone_captain_cabinet]
    -> open
+ {se_intel_s_captain_cabinet} [Kit says anything odd from the cabins ends up in your key cabinet. #kind:say]
    -> cabinet
+ {not se_intel_s_captain_sayso} [Mention who decides #kind:say #needs:se_intel_s_captain_sayso #needs_reason:needs_phone_captain_sayso]
    -> open
+ {se_intel_s_captain_sayso} [Kit won't open anything without your say-so. #kind:say]
    -> sayso
+ [The owners asked me to go through the crew list with you. #kind:trick]
    #exit_conversation
    Captain: The owners haven't rung this ship in a month. Whatever you're after, ask me plainly.
    -> DONE
+ [Sorry, Captain. It can wait. #kind:leave]
    -> bye

= cabinet
~ c_cabinet = true
Captain: It does. Kit's thorough, and I'm glad of him tonight. What do you need?
-> warm

= sayso
~ c_sayso = true
Captain: Good. That's how it should be. Go on.
-> warm

// Warmed up. The ask (always no, courteously, her own reason), the other researched line if held and not said yet,
// small talk, goodbye.
= warm
+ [Could you give the nod from there, so I needn't come up? #kind:ask]
    #exit_conversation
    Captain: No, and it's nothing you said. On my ship, say-so is given face to face, to everyone. Come to my cabin.
    -> DONE
+ {se_intel_s_captain_cabinet and not c_cabinet} [Kit says anything odd from the cabins ends up in your key cabinet. #kind:say]
    -> cabinet
+ {se_intel_s_captain_sayso and not c_sayso} [Kit won't open anything without your say-so. #kind:say]
    -> sayso
+ {not c_quiet} [Quiet night up there? #kind:ask]
    ~ c_quiet = true
    Captain: Quiet enough. I'd like it to stay that way till dawn.
    -> warm
+ [That's all, Captain. #kind:leave]
    -> bye

= bye
#exit_conversation
Captain: Then it waits. Carry on.
-> DONE
