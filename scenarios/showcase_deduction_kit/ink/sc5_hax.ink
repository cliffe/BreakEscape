// SC5 "Access Review": HaX, SAFETYNET handler (phone text thread, no self-prefix). Structure per
// SC5_CASE_SHEET.md section 11.3. No grants. sc5_hax_signoff is never set from a deduction_decidable_* read.
// HaX never guesses a name and never says how many to refer.
// Synced scenario global.
VAR sc5_hax_briefed = false
// Synced scenario global.
VAR sc5_hax_signoff = false
VAR sc5_stores_by_clone = false
VAR sc5_cleanup_go = false
VAR sc5_wifi_viewed = false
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
Morning. Brightwater signed the scope: security desk, office, finance stores and clean room. #set_global:sc5_hax_briefed:true
Plus Sam Tully's badge to clone, with his consent, and the facilities key safe.
Two rules. Don't force any lock: keys, codes and the badge only. And you submit the review once.
One clock. Brightwater IT runs a scheduled log clean-up early this morning. Read the network records first.
-> hub.topics

=== hub ===
HaX here. What do you need?
{ sc5_cleanup_go and not deduction_closed:
    The clean-up's run. The asset tracker in the clean room keeps its own device log.
}
{ sc5_wifi_viewed and not deduction_closed:
    If you want a device off the lab network before the interviews, the client has to say so: their IT and their site manager.
}
{ sc5_port_sc5_tech:
    Heads up: Nadia's devices are off the lab Wi-Fi.
}
{ sc5_port_sc5_facilities:
    Heads up: Owen's devices are off the lab Wi-Fi.
}
{ sc5_port_sc5_finance:
    Heads up: Iris's devices are off the lab Wi-Fi.
}
{ sc5_port_sc5_contractor:
    Heads up: Rupert's devices are off the lab Wi-Fi.
}
-> topics

= topics
+ {not deduction_closed} [Read me what's on my board.] -> board
+ {not deduction_closed} [Where do I stand on each name?] -> nudge
+ {not sc5_hax_signoff and not deduction_closed} [Can Brightwater IT sign off a Wi-Fi block?] -> signoff
+ {sc5_port_sc5_tech and not deduction_closed} [Let Nadia's devices back on the Wi-Fi.] -> restore_sc5_tech
+ {sc5_port_sc5_facilities and not deduction_closed} [Let Owen's devices back on the Wi-Fi.] -> restore_sc5_facilities
+ {sc5_port_sc5_finance and not deduction_closed} [Let Iris's devices back on the Wi-Fi.] -> restore_sc5_finance
+ {sc5_port_sc5_contractor and not deduction_closed} [Let Rupert's devices back on the Wi-Fi.] -> restore_sc5_contractor
+ {sc5_stores_by_clone} [The log says Sam went into the stores.] -> clone_row
+ [Talk soon.] -> bye

=== board ===
Open it up. I'll read along. #trigger_minigame:case-file\|mode=deduction
Right. Anything you can't back with a record stays open.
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
And remember: one submission. No take-backs.
-> hub.topics

=== signoff ===
I'll message Brightwater's IT security now.
~ sc5_hax_signoff = true
They've replied: yes, if the site manager agrees too. #set_global:sc5_hax_signoff:true
That's one sign-off. Sam Tully can reach the site manager for the other.
-> hub.topics

=== restore_sc5_tech ===
~ sc5_port_sc5_tech = false
Done. IT will re-enrol Nadia's devices now. #set_global:sc5_port_sc5_tech:false
-> hub.topics

=== restore_sc5_facilities ===
~ sc5_port_sc5_facilities = false
Done. IT will re-enrol Owen's devices now. #set_global:sc5_port_sc5_facilities:false
-> hub.topics

=== restore_sc5_finance ===
~ sc5_port_sc5_finance = false
Done. IT will re-enrol Iris's devices now. #set_global:sc5_port_sc5_finance:false
-> hub.topics

=== restore_sc5_contractor ===
~ sc5_port_sc5_contractor = false
Done. IT will re-enrol Rupert's devices now. #set_global:sc5_port_sc5_contractor:false
-> hub.topics

=== clone_row ===
That swipe is your clone. The log records a card, and that card was in your pocket.
So a row puts a card at a door. Who held it is a separate question.
-> hub.topics

=== bye ===
Talk soon. Stay inside the scope. #exit_conversation
-> hub.topics

=== after_close ===
The review is with Brightwater. Interviews get booked from here. Good work.
+ [Thanks, HaX.] #exit_conversation
    -> after_close
