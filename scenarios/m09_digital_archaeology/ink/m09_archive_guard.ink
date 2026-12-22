// ===========================================
// m09 Digital Archaeology: Lyle Dillard, called guard (person-chat)
// Group B, B8. CONTRACT.md §3.6. m01_maya_ko route only (S6 §5).
// NPC id: archive_guard, displayName "Lyle Dillard". Knot start, opened by
// his own mapping (PX lift R5: three relays on room_entered:open_stacks).
// Hostile on the first line, then two lines. Nothing else.
// ===========================================

VAR archive_guard_warned = false

=== start ===
// Puzzle chains R6 m1: the tag sits above his line (m03 Terry Mott's order), so
// an Esc or a reload on the line still leaves him hostile.
#hostile:archive_guard
#set_global:archive_guard_warned:true
Lyle Dillard: Statewide Security. The stacks are closed for the night.
Lyle Dillard: Stay where you are. I won't ask twice.
#exit_conversation
-> DONE
