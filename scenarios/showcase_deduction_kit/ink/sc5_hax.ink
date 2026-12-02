// SC5 "Access Review": HaX, SAFETYNET handler (phone, no self-prefix). Structure per SC5_CASE_SHEET.md section 11.3.
// Stub for the ink agent. No grants. sc5_hax_signoff is never set from a deduction_decidable_* read.
// Synced scenario global.
VAR sc5_hax_briefed = false
// Synced scenario global.
VAR sc5_hax_signoff = false
VAR sc5_stores_by_clone = false
VAR sc5_cleanup_go = false
VAR sc5_isolation_authorised = false
VAR sc5_port_sc5_tech = false
VAR sc5_port_sc5_facilities = false
VAR sc5_port_sc5_finance = false
VAR sc5_port_sc5_contractor = false
VAR deduction_closed = false
VAR deduction_decidable_sc5_tech = false
VAR deduction_decidable_sc5_facilities = false
VAR deduction_decidable_sc5_finance = false
VAR deduction_decidable_sc5_contractor = false

=== start ===
{ deduction_closed:
    -> after_close
}
{ sc5_hax_briefed:
    -> hub
}
-> first_call

=== first_call ===
~ sc5_hax_briefed = true
HaX here. The scope is signed: desk, office, stores, clean room, the guard's badge and the key safe. #set_global:sc5_hax_briefed:true
Forcing a lock is out of scope unless you log it, and you submit the review once.
Brightwater IT runs a scheduled log clean-up early this morning. Read the network records first.
-> hub.topics

=== hub ===
HaX. Go on.
{ sc5_port_sc5_tech:
    Port's down at Nadia's desk.
}
{ sc5_port_sc5_facilities:
    Port's down at Owen's desk.
}
{ sc5_port_sc5_finance:
    Port's down at Iris's desk.
}
{ sc5_port_sc5_contractor:
    Port's down at Rupert's desk.
}
-> topics

= topics
+ {not deduction_closed} [Read me what's on my board.] -> board
+ {not deduction_closed} [Where do I stand on each name?] -> nudge
+ {not sc5_hax_signoff and not deduction_closed} [Can Brightwater IT sign off a port cut?] -> signoff
+ {sc5_port_sc5_tech and not deduction_closed} [Put the port back at Nadia's desk.] -> restore_sc5_tech
+ {sc5_port_sc5_facilities and not deduction_closed} [Put the port back at Owen's desk.] -> restore_sc5_facilities
+ {sc5_port_sc5_finance and not deduction_closed} [Put the port back at Iris's desk.] -> restore_sc5_finance
+ {sc5_port_sc5_contractor and not deduction_closed} [Put the port back at Rupert's desk.] -> restore_sc5_contractor
+ {sc5_stores_by_clone} [The log says Sam went into the stores.] -> clone_row
+ [Talk soon.] -> bye

=== board ===
Go on, open it. I'm listening. #trigger_minigame:case-file\|mode=deduction
Right. Keep going.
-> hub.topics

=== nudge ===
{ deduction_decidable_sc5_tech:
    Ferro can be settled on what you hold.
- else:
    Don't refer Ferro on a hunch; it isn't settled yet.
}
{ deduction_decidable_sc5_facilities:
    Brack can be settled on what you hold.
- else:
    Don't refer Brack on a hunch; it isn't settled yet.
}
{ deduction_decidable_sc5_finance:
    Cole can be settled on what you hold.
- else:
    Don't refer Cole on a hunch; it isn't settled yet.
}
{ deduction_decidable_sc5_contractor:
    Dane can be settled on what you hold.
- else:
    Don't refer Dane on a hunch; it isn't settled yet.
}
Remember, you submit once.
-> hub.topics

=== signoff ===
I'll get their IT security on the line.
~ sc5_hax_signoff = true
They agree, if the site manager does too. #set_global:sc5_hax_signoff:true
-> hub.topics

=== restore_sc5_tech ===
~ sc5_port_sc5_tech = false
IT will re-patch Nadia's port now. #set_global:sc5_port_sc5_tech:false
-> hub.topics

=== restore_sc5_facilities ===
~ sc5_port_sc5_facilities = false
IT will re-patch Owen's port now. #set_global:sc5_port_sc5_facilities:false
-> hub.topics

=== restore_sc5_finance ===
~ sc5_port_sc5_finance = false
IT will re-patch Iris's port now. #set_global:sc5_port_sc5_finance:false
-> hub.topics

=== restore_sc5_contractor ===
~ sc5_port_sc5_contractor = false
IT will re-patch Rupert's port now. #set_global:sc5_port_sc5_contractor:false
-> hub.topics

=== clone_row ===
That row records a card, and the card was yours. The log can't tell who held it.
Keep that in mind when you read any log.
-> hub.topics

=== bye ===
Talk soon. #exit_conversation
-> hub.topics

=== after_close ===
The review is with Brightwater. Good work.
+ [Thanks, HaX.] #exit_conversation
    -> after_close
