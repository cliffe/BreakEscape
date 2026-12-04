// Lodge spike S0d test phone contact: a dialled desk line (call knot).
=== start ===
Desk line. Nobody is in.
-> DONE

=== desk_call ===
// lint: call-knot
Saltgate lodge desk. How can I help?
#exit_conversation
-> DONE

=== no_answer ===
The line rings out.
#exit_conversation
-> DONE
