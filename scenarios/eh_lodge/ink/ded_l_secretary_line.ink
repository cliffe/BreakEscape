// Eldritch Hacker lodge, "Members' Night" (EH_LODGE_PLAN rev 8.1, §2.3, §6.3, §5.3 condition 1).
// Siobhan's desk line, dialled from the lodge phone in the foyer. A phone NPC.
// TODO(L3s): the pretext call ("the alarm engineer needs the spare card"), Siobhan's `knows` checks
// against facts the player holds, and the key-safe code on one line gated on the pretext passing (and
// re-askable once it has passed) are slice L3s's, written on opus48 (plan §19). They need data that does
// not exist yet: the alarm company's name on the notice board (L4), the real key-safe code (the erb has
// "0000") and the pretext characters block. Until then the line answers and gives nothing: no code, no fact.
VAR deduction_closed = false

=== start ===
Secretary's office, Siobhan speaking.
-> hub

=== hub ===
+ [Sorry, wrong number.] -> hang_up

=== hang_up ===
No bother. Night now. #exit_conversation
-> hub
