// SC3 "Hot Desk": Mabel Osei, bookkeeper. Per SC3_CASE_SHEET.md 11.1. No favour. Her one grant (R3-3.1 step 3)
// is the once-only "Who's been in this week?" answer: an alibi for Wren alone, nobody placed at the front desk
// PC (B1). Her guarded line throws a question back.
VAR deduction_closed = false
// Synced scenario global.
VAR sc3_cupboard_tried = false
// Synced scenario global.
VAR sc3_osei_week_told = false
// Synced scenario global (set by the engine when Wren's parcel cell is torn).
VAR deduction_faded_sc3_manager_parcel = false

=== start ===
Mabel Osei: Morning. Mind the invoices, please. They're in a very particular order, and the order is mine.
-> hub.topics

=== hub ===
Mabel Osei: Hello again. Don't mind me, I'm just losing an argument with a spreadsheet.
-> topics

= topics
+ [Seen anything odd on the post shelf?] -> ask_shelf
+ {sc3_cupboard_tried and not sc3_osei_week_told and not deduction_faded_sc3_manager_parcel and not deduction_closed} [Who's been in this week?] -> ask_week
+ [How's the allotment?] -> ask_own
+ [Leave it there.] -> leave

=== ask_shelf ===
Mabel Osei: Why do you ask? Has something gone missing?
Mabel Osei: I only look at the shelf when my stationery's late. Which it always is.
Mabel Osei: I sign the parcels in. It all goes in the book.
-> hub.topics

=== ask_week ===
~ sc3_osei_week_told = true
Mabel Osei: Not Wren, for a start. She was at the landlord's Tuesday, sorting the café lease. #set_global:sc3_osei_week_told:true #grant_fact:sc3_manager_parcel
Mabel Osei: Everyone else, the usual comings and goings. I don't keep a register, just the parcel book, and everything goes in that.
-> hub.topics

=== ask_own ===
Mabel Osei: Prize marrows, three years running. The secret is patience, and a great deal of manure.
Mabel Osei: This year's is the size of a toddler. I've named it Gerald.
Mabel Osei: Plot nine has been eyeing him. I've started locking the shed.
-> hub.topics

=== leave ===
Mabel Osei: Don't let me keep you. Invoices wait for no one. #exit_conversation
-> hub.topics
