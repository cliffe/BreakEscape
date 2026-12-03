// SC3 "Hot Desk": Wren Halloway, community manager (an asker). Per SC3_CASE_SHEET.md 11.1, 11.2 and 19.
// Her favour (the spare keycard) has the same shape as Pike's. The locker-room code is said only inside
// { sc3_manager_asked: } blocks. Her reward (the reception drawer, the tip) and its price (the day pass)
// come from the server, not from ink.
VAR deduction_closed = false
VAR se_intel_sc3_manager_desk = false
VAR deduction_favour_sc3_manager = false
// Synced scenario global.
VAR sc3_drawer_open = false
// Synced scenario global.
VAR deduction_favour_sc3_developer = false
// Synced scenario global.
VAR sc3_pass_off = false
// Synced scenario global.
VAR sc3_manager_asked = false
// Synced scenario global.
VAR sc3_has_spare_keycard = false
// Synced scenario global.
VAR sc3_cupboard_tried = false
// Synced scenario global.
VAR sc3_manager_checked_at_favour = false
VAR se_intel_sc3_manager_parcel = false

=== start ===
Wren Halloway: Welcome to Quayside Works! Day member? Take any desk that isn't buried in someone's cables. Cables mean it's claimed.
{ sc3_manager_asked and not deduction_favour_sc3_manager and not deduction_closed:
    { sc3_drawer_open or deduction_favour_sc3_developer:
        Wren Halloway: Got a minute? I still need my spare keycard back. Ask me about it.
    - else:
        Wren Halloway: Still after the parcel book? I can help with that. Ask me about my spare keycard.
    }
}
-> hub.topics

=== hub ===
Wren Halloway: Back again? The kettle's on. It's always on. I'm not sure it has an off switch.
{ sc3_manager_asked and not deduction_favour_sc3_manager and not deduction_closed:
    Wren Halloway: Any luck with my spare keycard? It's in lost property. Ask me about it.
}
-> topics

= topics
+ {sc3_cupboard_tried and se_intel_sc3_manager_desk and not sc3_manager_asked and not deduction_favour_sc3_manager and not deduction_closed} [Need a hand with anything?] -> ask_favour
+ {sc3_manager_asked and not deduction_favour_sc3_manager} [What was it you needed?] -> code_again
+ {sc3_manager_asked and sc3_has_spare_keycard and not deduction_favour_sc3_manager and not deduction_closed} [Here's your spare keycard.] -> hand_over
+ [Seen anything odd on the post shelf?] -> ask_shelf
+ [How's the café plan going?] -> ask_own
+ [Leave it there.] -> leave

=== ask_shelf ===
Wren Halloway: Everything is booked in the parcel book. Ask the book, not me. That's what it's for.
Wren Halloway: I do the booking, not the watching. Shelves look after themselves.
Wren Halloway: Ask the parcel book. It's in the reception drawer, and the master key's on the IT cupboard hook.
-> hub.topics

=== ask_own ===
Wren Halloway: A café downstairs. Proper coffee, a long counter, and nobody allowed on a video call at it.
Wren Halloway: The landlord says the lease is the hard part. I say it's the milk frother.
Wren Halloway: I spent Tuesday at the landlord's, signing my life away. Back in Thursday.
Wren Halloway: My login stays open on the front desk PC while I'm out. It always does, and I keep meaning to fix that.
-> hub.topics

=== ask_favour ===
~ sc3_manager_asked = true
Wren Halloway: Actually, yes. The spare keycard has wandered off to lost property again. #set_global:sc3_manager_asked:true
{ sc3_has_spare_keycard:
    { sc3_drawer_open or deduction_favour_sc3_developer:
        Wren Halloway: Oh, you've got it already! Hand it over and I'll owe you one.
    - else:
        Wren Halloway: Oh, you've got it already! Hand it over and I'll get the reception drawer opened.
        Wren Halloway: The parcel book's in there.
    }
- else:
    { sc3_drawer_open or deduction_favour_sc3_developer:
        Wren Halloway: Bring it back and I'll owe you one.
    - else:
        Wren Halloway: Bring it back and I'll get the reception drawer opened for you. The parcel book's in there.
    }
}
{ not sc3_pass_off:
    Wren Halloway: Mind, you'd be in on my say-so then, so building IT would cancel any day pass of yours.
}
{ sc3_manager_asked:
    Wren Halloway: The locker-room code is 4417. Lost property is the crate by the lockers.
}
-> hub.topics

=== code_again ===
{ sc3_manager_asked:
    { sc3_drawer_open or deduction_favour_sc3_developer:
        Wren Halloway: My spare keycard. It's in lost property, locker room, code 4417. Bring it back and I'll owe you one.
    - else:
        Wren Halloway: My spare keycard. It's in lost property, locker room, code 4417. Bring it back and I'll get the parcel book's drawer opened.
    }
    { not sc3_pass_off:
        Wren Halloway: Mind, you'd be in on my say-so then, so building IT would cancel any day pass of yours.
    }
}
-> hub.topics

=== hand_over ===
{ se_intel_sc3_manager_parcel:
    ~ sc3_manager_checked_at_favour = true
    Narrator: You take it out. Have you checked Wren Halloway? #set_global:sc3_manager_checked_at_favour:true
- else:
    ~ sc3_manager_checked_at_favour = false
    Narrator: You take it out. Have you checked Wren Halloway? #set_global:sc3_manager_checked_at_favour:false
}
Narrator: Hand it over and you'll see everything about Wren Halloway.
{ not sc3_pass_off:
    Narrator: Building IT will cancel your day pass.
}
Narrator: If Wren Halloway is the Collector, this helps the drop. Hand it over now?
+ [Not yet.] -> hub.topics
+ {sc3_manager_asked and sc3_has_spare_keycard and not deduction_favour_sc3_manager and not deduction_closed} [Hand it over. I can't take this back.] -> favour_done

=== favour_done ===
Narrator: You hand it over. #deduction_favour
Wren Halloway: Thank you! That card has had more adventures this month than I have.
{ sc3_drawer_open or deduction_favour_sc3_developer:
    Wren Halloway: I owe you one, then.
- else:
    Wren Halloway: The reception drawer's open now. The parcel book's in there.
}
-> hub.topics

=== leave ===
Wren Halloway: Mind the cables on your way. #exit_conversation
-> hub.topics
