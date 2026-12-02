// SC3 "Hot Desk": Wren Halloway, community manager (an asker, clear). Per SC3_CASE_SHEET.md 11.1 and 11.2.
// Warm line, guarded line, one warm topic. Her favour (the spare keycard) has the same shape as Pike's.
// The locker-room code is said only inside { sc3_manager_asked: } blocks; the guest card only inside
// { sc3_keycard_returned: }. The ~ and the tagged line share a beat.
VAR deduction_closed = false
VAR se_intel_sc3_manager_desk = false
VAR deduction_favour_sc3_manager = false
// Synced scenario global.
VAR sc3_manager_asked = false
// Synced scenario global.
VAR sc3_has_spare_keycard = false
// Synced scenario global.
VAR sc3_keycard_returned = false

=== start ===
Wren Halloway: Welcome to Quayside Works. Day member, yes? Take any desk that isn't covered in someone's cables.
-> hub.topics

=== hub ===
Wren Halloway: Back again. The kettle's mine, but you can borrow it.
-> topics

= topics
+ [Seen anything odd on the post shelf?] -> ask_shelf
+ [How's the café plan going?] -> ask_own
+ {se_intel_sc3_manager_desk and not sc3_manager_asked and not deduction_favour_sc3_manager and not deduction_closed} [Need a hand with anything?] -> ask_favour
+ {sc3_manager_asked} [What's the locker-room code again?] -> code_again
+ {sc3_manager_asked and sc3_has_spare_keycard and not deduction_favour_sc3_manager and not deduction_closed} [Here's your spare keycard.] -> favour_done
+ [Leave it there.] -> leave

=== ask_shelf ===
Wren Halloway: Everything is booked in the parcel book. Ask the book, not me. That's what it's for.
Wren Halloway: I do the booking, not the watching. Shelves look after themselves.
-> hub.topics

=== ask_own ===
Wren Halloway: I want to open a café downstairs. Proper coffee, a long counter, and no one allowed to talk on a call in it.
Wren Halloway: The landlord says the lease is the hard part. I say the coffee machine is.
-> hub.topics

=== ask_favour ===
~ sc3_manager_asked = true
Wren Halloway: Actually, yes. The spare keycard has walked off to lost property again. #set_global:sc3_manager_asked:true
{ sc3_has_spare_keycard:
    Wren Halloway: You've found it already? Hand it over and keep a guest card for the day. It opens the IT cupboard.
- else:
    Wren Halloway: Fetch it, and keep a guest card for the day. It opens the IT cupboard, east of the floor.
}
{ sc3_manager_asked:
    Wren Halloway: The locker room code is 4417. Lost property is the crate by the lockers.
}
-> hub.topics

=== code_again ===
{ sc3_manager_asked:
    Wren Halloway: It's 4417. I'd write it down, but then everyone would know it.
}
-> hub.topics

=== favour_done ===
Narrator: You hand it over. #deduction_favour
~ sc3_keycard_returned = true
Wren Halloway: Thank you. That card has been missing for a week. #set_global:sc3_keycard_returned:true
{ sc3_keycard_returned:
    Wren Halloway: Here's the guest card, as promised. Don't lose it. #give_item:keycard
}
Wren Halloway: The IT cupboard is east of the floor. Staff only, so don't linger.
-> hub.topics

=== leave ===
Wren Halloway: Mind the cables. #exit_conversation
-> hub.topics
