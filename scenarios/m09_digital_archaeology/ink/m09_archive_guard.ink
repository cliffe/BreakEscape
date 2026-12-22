// ===========================================
// m09 Digital Archaeology: Lyle Dillard, called guard (person-chat)
// Group B, B8. CONTRACT.md §3.6. m01_maya_ko route only (S6 §5).
// NPC id: archive_guard, displayName "Lyle Dillard". Knot start, opened by
// his own mapping (PX lift R5: three relays on room_entered:open_stacks).
// PX R5 N8: he asks once, then the player picks. Back off (ten seconds to
// leave: still there, back in the stacks or tapping him starts the fight), show him the
// letters (he walks off the job), or stand your ground (he fights now).
//
// Mid-choice safety. The relays that open start carry disableClose, so Esc
// and the X do nothing until a choice is made. archive_guard_warned is set
// only by a choice, so a reload before one leaves it false and the relay
// asks again on the next entry into the stacks. Hostility, KO and the
// walked/backed-off globals all survive a reload.
// ===========================================

VAR archive_guard_warned = false
VAR archive_guard_backed_off = false
VAR archive_guard_walked = false
VAR cage_bin = ""

=== start ===
// Tapped again after the player backed off: the story restarts here, so go to the fight.
{archive_guard_backed_off: -> back_again}
Lyle Dillard: Statewide Security. The stacks are closed for the night.
Lyle Dillard: Turn around and walk out, or I put you on the floor. I won't ask twice.
+ [All right. I'm going.]
    #set_global:archive_guard_backed_off:true
    #set_global:archive_guard_warned:true
    Lyle Dillard: You've got ten seconds to be out of here. And stay out.
    #exit_conversation
    -> DONE
// Only with the letters in hand: they name Tran's courier run, the man who called him in.
+ {cage_bin == "letters"} [The man who called you in is a courier for a criminal outfit. Read the line marked J.T.]
    #set_global:archive_guard_warned:true
    Narrator: He reads it twice, then hands it back.
    Lyle Dillard: I don't get paid enough to stand guard for that. I'm going home.
    #set_global:archive_guard_walked:true
    #exit_conversation
    -> DONE
+ [I'm not going anywhere.]
    // The tag sits above his line (m03 Terry Mott's order), so he is hostile as it appears.
    #hostile:archive_guard
    #set_global:archive_guard_warned:true
    Lyle Dillard: Have it your way.
    #exit_conversation
    -> DONE

// He let the player go, and the player came back into the stacks.
// Opened by its own relays (no Esc needed: he is hostile as the line appears).
=== back_again ===
#hostile:archive_guard
#set_global:archive_guard_backed_off:false
Lyle Dillard: I told you. Now we do it my way.
#exit_conversation
-> DONE
