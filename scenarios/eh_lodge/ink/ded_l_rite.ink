// Eldritch Hacker lodge: the unmasked circle. Each rite figure in the undercroft opens on its own knot; the line changes only if the player already
// had the member's quest hand-in (pq_<member>_revealed, written by the server). No hub, no choices: one line each, then the chat closes.

VAR pq_ded_l_quayle_revealed = false
VAR pq_ded_l_menon_revealed = false
VAR pq_ded_l_oduya_revealed = false
VAR pq_ded_l_wrona_revealed = false
VAR pq_ded_l_hargreaves_revealed = false

-> END

=== quayle_unmask ===
Narrator: A figure lowers its hood. Professor Harriet Quayle, chair of the Athenaeum.
{ pq_ded_l_quayle_revealed:
    Prof. Harriet Quayle: You put the slides in my hand yourself. Now be quiet and hear me read them. #exit_conversation
- else:
    Prof. Harriet Quayle: Eleven years in the chair, and nobody asked what I read down here. Tonight I read Father Dagon awake. #exit_conversation
}
-> END

=== menon_unmask ===
Narrator: A figure lowers its hood. Ravi Menon, from the AV desk.
{ pq_ded_l_menon_revealed:
    Ravi Menon: You got the names out of my bag for me. I know them by heart now. Listen. #exit_conversation
- else:
    Ravi Menon: Everyone thought I just fixed the projector. I'm the one calling the names, and each one wakes Father Dagon a little more. #exit_conversation
}
-> END

=== oduya_unmask ===
Narrator: A figure lowers its hood. Delphine Oduya, the book dealer.
{ pq_ded_l_oduya_revealed:
    Delphine Oduya: You already knew. You traced it to my own hand. #exit_conversation
- else:
    Delphine Oduya: Every sale notice in my name was a summons. Every one went out, and Father Dagon has answered. #exit_conversation
}
-> END

=== wrona_unmask ===
Narrator: A figure lowers its hood. Tomasz Wrona, the harbour pilot.
{ pq_ded_l_wrona_revealed:
    Tomasz Wrona: You copied the tide off my tablet yourself. Now watch it come in. #exit_conversation
- else:
    Tomasz Wrona: Thirty years I brought the big ships in. Tonight I bring Father Dagon in on the high tide. #exit_conversation
}
-> END

=== hargreaves_unmask ===
Narrator: A figure lowers its hood. Mei Lin Hargreaves, the new folklore student.
{ pq_ded_l_hargreaves_revealed:
    Mei Lin Hargreaves: You already knew. You handed me the phone yourself. #exit_conversation
- else:
    Mei Lin Hargreaves: Nobody watches the new student. I copied the Codex page by page under your noses, and tonight it wakes him. #exit_conversation
}
-> END

