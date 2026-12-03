// Fixture C, "Safe house" (deduction plan §9.3, §7.5, §7.8): Agent HaX, the player's handler, phone
// texts only. His own lines carry no speaker prefix (phone-self-prefix).
// start: the opening message (timedConversation on c_briefed), once. It repeats the brief's Sleeper
// profile word for word and never says how many sleepers there are. A reopen resumes at the knot
// that held the last choices, so every resting knot reads deduction_closed at its top.
// hub: one fixed "<name>'s in there." line per waiting contact, then the choices. The lock and each
// release are warned, with "Not yet" as the first choice; after a tag, a "Go on" choice lets phone chat run the
// tags before the hub reads its guards again (§5.3 timing note). The office code is offered only
// once the keycard is revoked and no contact is left who would open the bedroom (each waiting,
// KO'd, released or wary; §9.3). The pull-out (escalation at two wrong calls) is a warned close:
// "Get out" carries the close with #verdict_close last, beside "Not yet"; the hub re-offers it.
// His lines read no outcome (reveal: end; the debrief carries it).
VAR c_keycard_revoked = false
VAR c_comms_locked = false
VAR c_pull_out = false
VAR c_leaving = false
VAR deduction_closed = false
VAR c_waiting_ded_c_ahmed = false
VAR c_waiting_ded_c_novak = false
VAR c_waiting_ded_c_baptiste = false
VAR c_released_ded_c_ahmed = false
VAR c_released_ded_c_novak = false
VAR c_released_ded_c_baptiste = false
VAR c_out_ded_c_ahmed = false
VAR c_out_ded_c_baptiste = false
VAR ded_c_ahmed_wary = false
VAR ded_c_baptiste_wary = false
VAR se_intel_c_novak_kit_1 = false
VAR se_intel_c_baptiste_kit_2 = false
VAR se_intel_c_ahmed_kit_2 = false
VAR se_intel_c_novak_kit_2 = false
VAR se_intel_c_baptiste_kit_1 = false
VAR se_intel_c_ahmed_kit_1 = false

=== start ===
{ deduction_closed:
    -> after_close
}
{ start > 1:
    -> hub
}
Safe house. Three field contacts share it with you.
On the night of the leak, our network was passed to the cult.
A sleeper is a contact who works for the cult while we still trust them.
Here's what to look for in a sleeper.
Carries a cult-issued burner (there is one), or went to the quarry site and has no verified alibi for the night of the leak.
Check what they carry, where they have been and where they were that night.
Want someone out of the way? Ask them to wait in the comms room. I lock it from here.
When you're done, the exit phone in the lounge calls extraction. Trust no one.
Not sure where to start? Ask me.
-> hub.choices

=== hub ===
{ deduction_closed:
    -> after_close
}
{ c_waiting_ded_c_ahmed: Ahmed's in there. }
{ c_waiting_ded_c_novak: Novak's in there. }
{ c_waiting_ded_c_baptiste: Baptiste's in there. }
{ not (c_waiting_ded_c_ahmed or c_waiting_ded_c_novak or c_waiting_ded_c_baptiste): Go ahead. }
-> choices

= choices
+ {(c_waiting_ded_c_ahmed or c_waiting_ded_c_novak or c_waiting_ded_c_baptiste) and not c_comms_locked} [Lock the comms room with whoever is waiting inside] -> lock_comms
+ {c_waiting_ded_c_ahmed and not c_comms_locked} [Let Ahmed go] -> release_ahmed
+ {c_waiting_ded_c_novak and not c_comms_locked} [Let Novak go] -> release_novak
+ {c_waiting_ded_c_baptiste and not c_comms_locked} [Let Baptiste go] -> release_baptiste
+ {c_keycard_revoked and (c_waiting_ded_c_ahmed or c_out_ded_c_ahmed or c_released_ded_c_ahmed or ded_c_ahmed_wary) and (c_waiting_ded_c_baptiste or c_out_ded_c_baptiste or c_released_ded_c_baptiste or ded_c_baptiste_wary)} [I need the office code.] -> office_code
+ {c_pull_out and not c_leaving and not deduction_closed} [About getting out.] -> pull_out
+ [Where do I start?] -> tips
+ {se_intel_c_novak_kit_1 or se_intel_c_baptiste_kit_2 or se_intel_c_ahmed_kit_2 or se_intel_c_novak_kit_2 or se_intel_c_baptiste_kit_1 or se_intel_c_ahmed_kit_1} [I've checked a kit. What else is there?] -> tips_more
+ [What does a sleeper look like again?] -> profile
+ [Talk later.] -> bye

=== profile ===
Here's what to look for in a sleeper.
Carries a cult-issued burner (there is one), or went to the quarry site and has no verified alibi for the night of the leak.
-> hub.choices

=== tips ===
// Where to look (newcomer playtest): a pointer to every room and route, never a code or a verdict.
// Each contact's kit gets the same weight. Sticky, so it can be asked again.
Talk to all three. Ask to see their kit, and find where they keep the rest.
Baptiste's kit bag is in the bedroom drawer. Ahmed's locker and Novak's desk are in the office.
Locked drawers here have no keys. That's what your picks are for.
Novak works in the office, north of the lounge. The door takes a code, and the house spare is in Baptiste's bag.
The garage door logs every swipe, and only Novak's badge opens it. Your cloner can copy a badge she holds up.
-> hub.choices

=== tips_more ===
// The second tip, once a kit has turned up: where the other two profile parts live. Routes only, no answers.
A kit is half the profile. The rest is where they've been, and where they were that night.
Where they've been: the office safe holds the sign-out ledger. Somebody wrote its code down and left it in the office, so search the desk.
Ahmed knows who's been out to the quarry and who hasn't. Ask him before you send anyone away; once he's gone, you can't.
The night of the leak: the garage has a door log terminal. Open a swipe, and flag the badge that shouldn't be there.
Finishing it puts every contact's swipes on your board.
-> hub.choices

=== lock_comms ===
Once I lock it, whoever's inside stays there until extraction, and nobody else goes in.
{ c_waiting_ded_c_ahmed: Ahmed's in there. }
{ c_waiting_ded_c_novak: Novak's in there. }
{ c_waiting_ded_c_baptiste: Baptiste's in there. }
Locking them in is your call on them, and it sticks. Sure?
+ [Not yet] -> hub
+ [Lock it. I can't take this back.]
    Locked. #set_global:c_comms_locked:true
    + + [Go on] -> hub

=== release_ahmed ===
Letting him go? If he's clean, that's the right thing to do, and you were right to check first.
He walks out free, but he's off this job. Once he's gone, I can't call him back. Sure?
+ [Not yet] -> hub
+ [Let him go. He walks free.]
    Done. He's on his way, no hard feelings. #set_global:c_waiting_ded_c_ahmed:false #set_global:c_released_ded_c_ahmed:true
    + + [Go on] -> hub

=== release_novak ===
Letting her go? If she's clean, that's the right thing to do, and you were right to check first.
She walks out free, but she's off this job. Once she's gone, I can't call her back. Sure?
+ [Not yet] -> hub
+ [Let her go. She walks free.]
    Done. She's on her way, no hard feelings. #set_global:c_waiting_ded_c_novak:false #set_global:c_released_ded_c_novak:true
    + + [Go on] -> hub

=== release_baptiste ===
Letting her go? If she's clean, that's the right thing to do, and you were right to check first.
She walks out free, but she's off this job. Once she's gone, I can't call her back. Sure?
+ [Not yet] -> hub
+ [Let her go. She walks free.]
    Done. She's on her way, no hard feelings. #set_global:c_waiting_ded_c_baptiste:false #set_global:c_released_ded_c_baptiste:true
    + + [Go on] -> hub

=== office_code ===
Nobody's opening that bedroom for you, then. The office door is 5183.
-> hub.choices

=== pull_out ===
{ deduction_closed:
    -> after_close
}
You've turned on two of our own. Get out now?
If you go, anyone in the comms room stays locked in, and the case closes.
+ [Not yet]
    Then I'll be here when you're ready to go.
    -> hub.choices
+ [Get out]
    Extraction's on its way. Out the front, and don't look back. #set_global:c_leaving:true #set_global:c_comms_locked:true #verdict_close #exit_conversation
    -> after_close

=== bye ===
I'm here when you need me. #exit_conversation
-> hub.choices

=== after_close ===
You're out. Get some sleep, then read the debrief.
-> rest

= rest
+ [Thanks, HaX.] -> goodnight

=== goodnight ===
Any time. #exit_conversation
-> after_close.rest
