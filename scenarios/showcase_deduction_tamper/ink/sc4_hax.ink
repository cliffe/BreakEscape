// SC4 "The Vigil": HaX (phone handler). Structure per SC4_CASE_SHEET.md section 11.3.
// Phone lines: no self-prefix. Every acting choice is behind not deduction_closed. "Ring it when you're
// sure." is said once, in first_call only. The board opens with #trigger_minigame; the close is #verdict_close,
// reached only through crypt_warn, whose first choice is "Not yet.". HaX never guesses a name or a number.
// Synced scenario global.
VAR sc4_hax_briefed = false
// Synced scenario global.
VAR sc4_last_bell = false
VAR deduction_closed = false
VAR deduction_decidable_sc4_choir = false
VAR deduction_decidable_sc4_verger = false
VAR deduction_decidable_sc4_scholar = false
VAR deduction_decidable_sc4_treasurer = false

=== start ===
{ deduction_closed:
    -> after_close
}
{ sc4_hax_briefed:
    -> hub
}
-> first_call

=== first_call ===
~ sc4_hax_briefed = true
HaX here. You're in. The Chapter of the Grey Bell keeps its vigil tonight, and the cult keeps it with them. #set_global:sc4_hax_briefed:true
Each time the chapter clock strikes, someone feeds a record to the vestry grate. Twice before the last bell.
At the last bell the vigil gathers at the crypt stair. When you go down with them, the case closes.
The profile's on your board. Match people to it. Don't guess at it.
Mind this. Every name you give, aloud or by the bell over a stall, tells the rest you're looking.
They burn something either way, right name or wrong. So make each one count.
Wrong guesses at the laptop passwords burn nothing. Fail at those all you like.
The last bell comes on the clock, or sooner by the pull in the tower.
Ring it when you're sure.
-> hub.topics

=== hub ===
{ sc4_last_bell:
    HaX. That was the last bell. The vigil waits at the crypt stair for you, and the clock keeps striking.
- else:
    HaX. Still here, still watching the clock with you.
}
-> topics

= topics
+ {not deduction_closed} [Where do I stand on each member?] -> nudge
+ {not deduction_closed} [Look at my board with me.] -> board
+ {not deduction_closed} [They're burning the records.] -> burning
+ {sc4_last_bell and not deduction_closed} [Down to the crypt.] -> crypt_warn
+ [I'll call you back.] -> bye

=== nudge ===
{ deduction_decidable_sc4_choir:
    Crane can be settled on what you hold.
- else:
    Don't name Crane yet; the records don't settle it.
}
{ deduction_decidable_sc4_verger:
    Oakes can be settled on what you hold.
- else:
    Don't name Oakes yet; the records don't settle it.
}
{ deduction_decidable_sc4_scholar:
    Vale can be settled on what you hold.
- else:
    Don't name Vale yet; the records don't settle it.
}
{ deduction_decidable_sc4_treasurer:
    Hale can be settled on what you hold.
- else:
    Don't name Hale yet; the records don't settle it.
}
Every name warns them, right or wrong, and they burn something for it. Make it a sure one.
-> hub.topics

=== board ===
Go on, open it. I'll keep the line warm. #trigger_minigame:case-file\|mode=deduction
Right. Where were we?
-> hub.topics

=== burning ===
Burnt doesn't always mean gone. A shredded page is only in pieces, and pieces go back together.
A deleted file may still sit in a backup. But a backup on their network is one they can watch.
So pull the plug first. Then restore from something they never touched.
-> hub.topics

=== crypt_warn ===
Going down closes the case. Anyone you haven't named goes down cleared. Miss one, and they walk free. Sure?
+ [Not yet.] -> hub.topics
+ [Go down. Close it.] -> close

=== close ===
Right behind you. Mind the stair. #verdict_close #exit_conversation
-> hub.topics

=== bye ===
{ sc4_last_bell and not deduction_closed:
    Go carefully. The vigil stays upstairs until you go down, so the clock still bites. #exit_conversation
- else:
    Right. Shout if the candles start talking. #exit_conversation
}
-> hub.topics

=== after_close ===
It's done. The wardens have the stair, and the bells can rest.
+ [Thanks, HaX.]
    Any time. Lock up behind you; something down there likes an open door. #exit_conversation
    -> after_close
