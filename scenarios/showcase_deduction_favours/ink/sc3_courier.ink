// SC3 "Hot Desk": Ezra Lunt, courier. Per SC3_CASE_SHEET.md 11.1 and 11.3. His guarded line has the
// same construction as Pike's (a shrug, then a short rule about himself). On the second conversation (the
// hub re-entry) he sets sc3_lunt_leaving; the release is one-way, records no verdict, and its confirm
// offers "Not yet." first.
VAR deduction_closed = false
// Synced scenario global.
VAR sc3_lunt_leaving = false
// Synced scenario global.
VAR sc3_courier_released = false

=== start ===
Ezra Lunt: Alright. The corner desk's mine, the window's mine, and the van belongs to the company.
-> hub.topics

=== hub ===
{ not sc3_lunt_leaving and not deduction_closed:
    ~ sc3_lunt_leaving = true
    Ezra Lunt: Van's due at the gate soon. After that I'm off for the day. #set_global:sc3_lunt_leaving:true
- else:
    Ezra Lunt: Back again. Anything else before the van turns up?
}
-> topics

= topics
+ [Seen anything odd on the post shelf?] -> ask_shelf
+ [What's the best route through the docks?] -> ask_own
+ {sc3_lunt_leaving and not sc3_courier_released and not deduction_closed} [Go on, catch your van.] -> release
+ [Leave it there.] -> leave

=== ask_shelf ===
Ezra Lunt: Not my business. I carry boxes, I don't open them.
Ezra Lunt: Rule of mine: I read the label, never the contents.
-> hub.topics

=== ask_own ===
Ezra Lunt: Quay Road to the bridge, left before the cranes, and never the ring road at four.
Ezra Lunt: Saves twenty minutes, and I spend every one of them on a bacon roll. Don't tell the other couriers.
Ezra Lunt: One day I'll get a van with a radio that works. Till then it's me, singing.
-> hub.topics

=== release ===
Ezra Lunt: Once I'm off, I'm off till Monday. No phone, no van, no me. You sure?
+ [Not yet.] -> hub.topics
+ {not deduction_closed} [Let him go. I can't take this back.] -> release_go

=== release_go ===
~ sc3_courier_released = true
Ezra Lunt: Right you are. Mind how you go. #set_global:sc3_courier_released:true
Ezra Lunt: See you Monday, maybe. Keep the window seat warm for me. #exit_conversation
-> hub.topics

=== leave ===
Ezra Lunt: Shout if you need me. I'll be by the window. #exit_conversation
-> hub.topics
