// Eldritch Hacker lodge: the unmasked circle. Each rite figure in the undercroft opens on its own knot; the line changes only if the player already
// had the member's quest hand-in (pq_<member>_revealed, written by the server). No hub, no choices: one line each, then the chat closes.

VAR pq_ded_l_quayle_revealed = false
VAR pq_ded_l_menon_revealed = false
VAR pq_ded_l_oduya_revealed = false
VAR pq_ded_l_wrona_revealed = false
VAR pq_ded_l_hargreaves_revealed = false

-> END

=== quayle_unmask ===
Narrator: A figure lowers its hood. Professor Harriet Quayle, chair of the Society.
{ pq_ded_l_quayle_revealed:
    Prof. Harriet Quayle: You already knew. You put the slides in my hand yourself. #exit_conversation
- else:
    Prof. Harriet Quayle: You never saw it, did you? Few did. #exit_conversation
}
-> END

=== menon_unmask ===
Narrator: A figure lowers its hood. Ravi Menon, from the AV desk.
{ pq_ded_l_menon_revealed:
    Ravi Menon: You already knew. You took the names from my hand. #exit_conversation
- else:
    Ravi Menon: You never saw it, did you? Few did. #exit_conversation
}
-> END

=== oduya_unmask ===
Narrator: A figure lowers its hood. Delphine Oduya, the book dealer.
{ pq_ded_l_oduya_revealed:
    Delphine Oduya: You already knew. You traced it to my own hand. #exit_conversation
- else:
    Delphine Oduya: You never saw it, did you? I keep my provenance clean. #exit_conversation
}
-> END

=== wrona_unmask ===
Narrator: A figure lowers its hood. Tomasz Wrona, the harbour pilot.
{ pq_ded_l_wrona_revealed:
    Tomasz Wrona: You already knew. You read the water for me yourself. #exit_conversation
- else:
    Tomasz Wrona: You never read it, did you? The sea hides its own. #exit_conversation
}
-> END

=== hargreaves_unmask ===
Narrator: A figure lowers its hood. Mei Lin Hargreaves, the new folklore student.
{ pq_ded_l_hargreaves_revealed:
    Mei Lin Hargreaves: You already knew. You handed me the phone yourself. #exit_conversation
- else:
    Mei Lin Hargreaves: The quiet new girl. Nobody ever suspects the quiet new girl. #exit_conversation
}
-> END

