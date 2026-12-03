// SC3 "Hot Desk": Wren Halloway, community manager (an asker). Per SC3_CASE_SHEET.md 11.1 and 11.2.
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
Wren Halloway: Welcome to Quayside Works! Day member? Take any desk that isn't buried in someone's cables. Cables mean it's claimed.
-> hub.topics

=== hub ===
Wren Halloway: Back again? The kettle's on. It's always on. I'm not sure it has an off switch.
-> topics

= topics
+ [Seen anything odd on the post shelf?] -> ask_shelf
+ [How's the café plan going?] -> ask_own
+ {se_intel_sc3_manager_desk and not sc3_manager_asked and not deduction_favour_sc3_manager and not deduction_closed} [Need a hand with anything?] -> ask_favour
+ {sc3_manager_asked} [What's the locker-room code again?] -> code_again
+ {sc3_manager_asked and sc3_has_spare_keycard and not deduction_favour_sc3_manager and not deduction_closed} [Here's your spare keycard.] -> hand_over
+ [Leave it there.] -> leave

=== ask_shelf ===
Wren Halloway: Everything is booked in the parcel book. Ask the book, not me. That's what it's for.
Wren Halloway: I do the booking, not the watching. Shelves look after themselves.
Wren Halloway: Ask the parcel book. It's in the reception drawer, and the master key's on the IT cupboard hook.
-> hub.topics

=== ask_own ===
Wren Halloway: A café downstairs. Proper coffee, a long counter, and nobody allowed on a video call at it.
Wren Halloway: The landlord says the lease is the hard part. I say it's the milk frother.
-> hub.topics

=== ask_favour ===
~ sc3_manager_asked = true
Wren Halloway: Actually, yes. The spare keycard has wandered off to lost property again. #set_global:sc3_manager_asked:true
{ sc3_has_spare_keycard:
    Wren Halloway: Oh, you've found it already! Hand it over and keep a guest card. It opens the IT cupboard.
    Wren Halloway: The forum console lives in there, and the master key for the drawers hangs there too.
- else:
    Wren Halloway: Bring it back and you can keep a guest card for the day. It opens the IT cupboard.
    Wren Halloway: The forum console lives in there, and the master key for the drawers hangs there too.
}
{ sc3_manager_asked:
    Wren Halloway: The locker-room code is 4417. Lost property is the crate by the lockers.
}
-> hub.topics

=== code_again ===
{ sc3_manager_asked:
    Wren Halloway: It's 4417. I'd write it on the door, but that rather defeats the point.
}
-> hub.topics

=== hand_over ===
Narrator: You take it out. HaX's rule: no favours for anyone you haven't cleared.
Narrator: Hand it over and you'll see everything about Wren Halloway. If Wren Halloway is the Collector, this helps the drop. Hand it over now?
+ [Not yet.] -> hub.topics
+ {sc3_manager_asked and sc3_has_spare_keycard and not deduction_favour_sc3_manager and not deduction_closed} [Hand it over. I can't take this back.] -> favour_done

=== favour_done ===
Narrator: You hand it over. #deduction_favour
~ sc3_keycard_returned = true
Wren Halloway: Thank you! That card has had more adventures this month than I have. #set_global:sc3_keycard_returned:true
{ sc3_keycard_returned:
    Wren Halloway: Here's the guest card, as promised. Guard it with your life, or at least your lanyard. #give_item:keycard
}
Wren Halloway: The IT cupboard is east of the floor. Staff only, but the guest card counts. Just don't touch the router.
-> hub.topics

=== leave ===
Wren Halloway: Mind the cables on your way. #exit_conversation
-> hub.topics
