// SC4 "The Vigil": HaX (phone handler). Structure per SC4_CASE_SHEET.md section 11.3.
// Phone lines: no self-prefix. Every acting choice is behind not deduction_closed. "Ring it when you're
// sure." is said once, in first_call only. The board opens with #trigger_minigame; the close is #verdict_close.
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
HaX here. The Chapter of the Grey Bell is keeping its vigil, and the cult is inside it. #set_global:sc4_hax_briefed:true
Whenever the chapter clock strikes, someone burns a record in the vestry grate. One bell, two, then the last.
At the last bell the vigil goes down to the crypt.
The profile is on your board. Match it; don't guess at it. Any member who fits it is a cultist.
Mind this: every name you give, by word or by the bell over a stall, tells the rest you're looking.
They'll burn something, whether you're right or wrong.
A wrong guess at a password never burns anything, so don't worry about the laptops.
The bell pull in the tower rings the last bell. Ring it when you're sure.
-> hub.topics

=== hub ===
{ sc4_last_bell:
    HaX. The last bell has rung. The vigil's at the crypt stair.
- else:
    HaX. Still here. Mind the clock.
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
A name warns them, so make it a sure one.
-> hub.topics

=== board ===
Go on, open it. I'm listening. #trigger_minigame:case-file\|mode=deduction
Right. Keep going.
-> hub.topics

=== burning ===
Burnt doesn't always mean gone. Paper in a shredder isn't destroyed, only in pieces.
A deleted file may live on in a backup. But a backup on their network is one they can watch, so pull the plug first.
Then restore from something they never touched.
-> hub.topics

=== crypt_warn ===
This closes the case. Anyone you haven't named goes down to the crypt as one of us. Sure?
+ [Go down. Close it.] -> close
+ [Not yet.] -> hub.topics

=== close ===
Right behind you. #verdict_close #exit_conversation
-> hub.topics

=== bye ===
{ sc4_last_bell and not deduction_closed:
    Go carefully. The vigil stays upstairs until you go down, so the clock still matters. #exit_conversation
- else:
    Right. Message me if anything turns up. #exit_conversation
}
-> hub.topics

=== after_close ===
It's done. The wardens have the stair. Go and get some sleep.
+ [Thanks, HaX.]
    Any time. Lock up behind you. #exit_conversation
    -> after_close
