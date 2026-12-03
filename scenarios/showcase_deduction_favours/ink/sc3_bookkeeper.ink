// SC3 "Hot Desk": Mabel Osei, bookkeeper. Per SC3_CASE_SHEET.md 11.1. No VARs but deduction_closed;
// no favour, no tags but #exit_conversation. Her guarded line throws a question back.
VAR deduction_closed = false

=== start ===
Mabel Osei: Morning. Mind the invoices, please. They're in a very particular order, and the order is mine.
-> hub.topics

=== hub ===
Mabel Osei: Hello again. Don't mind me, I'm just losing an argument with a spreadsheet.
-> topics

= topics
+ [Seen anything odd on the post shelf?] -> ask_shelf
+ [How's the allotment?] -> ask_own
+ [Leave it there.] -> leave

=== ask_shelf ===
Mabel Osei: Why do you ask? Has something gone missing?
Mabel Osei: I only look at the shelf when my stationery's late. Which it always is.
Mabel Osei: When reception's empty I sign parcels in myself. It all goes in the book.
-> hub.topics

=== ask_own ===
Mabel Osei: Prize marrows, three years running. The secret is patience, and a great deal of manure.
Mabel Osei: This year's is the size of a toddler. I've named it Gerald.
Mabel Osei: Plot nine has been eyeing him. I've started locking the shed.
-> hub.topics

=== leave ===
Mabel Osei: Don't let me keep you. Invoices wait for no one. #exit_conversation
-> hub.topics
