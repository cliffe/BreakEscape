// Test fixture: a clerk who barks. One line, then out.
// A second visit opens on a step of tags alone (no line, then DONE): the chat runs the
// exit tag and closes, rather than showing "(End of conversation)".
VAR lee_spoke = false

=== start ===
{ lee_spoke: -> busy }
~ lee_spoke = true
Lee Wong: Morning. I'm waiting on the printer, as usual. #delivery: dry, a little weary
-> END

=== busy ===
#exit_conversation
-> DONE
