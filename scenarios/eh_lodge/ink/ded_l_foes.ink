// The lodge's hidden hostiles, named by role (DL32(b)): the robed doormen, the robed figures ("One of the circle"), the backfire
// figures and Dagon's four stages (EH_LODGE_PLAN 10.2). They fight; they barely talk. One line each in
// case the player reaches one calm; each ends the story (-> DONE), and a re-talk starts again at the NPC's
// currentKnot. No line names a member or says who sent them.
// - fed: the cult penalty's cutscene (CULT_PENALTY_PLAN §3, DAGON_STORY_PLAN §2.9 C1, C6), opened by the fifth stage's own
//   mapping on lodge_fed_speaks. Its first line marks the chat open (lodge_fed_chat_open: the 45 s LOST fallback stands down).
//   Then the cause lines: one per mistake, in board order (Quayle, Menon, Oduya, Wrona, Hargreaves): a member struck
//   without cause (pq_<s>_wronged) or a cultist helped (pq_<s>_revealed), read from the synced quest globals. They
//   run only once lodge_fed is set (written by the finale's finaleGlobals); the same ink for every truth. Then the
//   handler, and a tags-only last step sets lodge_lost (read after the last line is shown, never ahead of it) and exits.
VAR pq_ded_l_quayle_wronged = false
VAR pq_ded_l_quayle_revealed = false
VAR pq_ded_l_menon_wronged = false
VAR pq_ded_l_menon_revealed = false
VAR pq_ded_l_oduya_wronged = false
VAR pq_ded_l_oduya_revealed = false
VAR pq_ded_l_wrona_wronged = false
VAR pq_ded_l_wrona_revealed = false
VAR pq_ded_l_hargreaves_wronged = false
VAR pq_ded_l_hargreaves_revealed = false
VAR lodge_fed = false // Server-written at the stamp (accusation.finaleGlobals: fed)

=== doorman ===
Robed doorman: Members only below. You are not on the list. #exit_conversation
-> DONE

=== figure ===
One of the circle: Hush. We are counting. #exit_conversation
-> DONE

=== backfire ===
One of the circle: You gave it back to us. Thank you. #exit_conversation
-> DONE

=== dim ===
The shadow of Dagon: ...too few... #exit_conversation
-> DONE

=== waking ===
Dagon: ...who calls me up... #exit_conversation
-> DONE

=== risen ===
Dagon of the Deep: ...my children... here... #exit_conversation
-> DONE

=== stands ===
Father Dagon: ...I am here. #exit_conversation
-> DONE

=== fed ===
Father Dagon in full flood: ...every one of you... mine... #set_global:lodge_fed_chat_open:true
{ lodge_fed and fed_list_has_items():
    Narrator: By then Dagon had fed on every mistake of the night:
    {
    - pq_ded_l_quayle_wronged:
        Narrator: Professor Harriet Quayle, struck for nothing.
    - pq_ded_l_quayle_revealed:
        Narrator: Professor Harriet Quayle, whose errand you ran.
    }
    {
    - pq_ded_l_menon_wronged:
        Narrator: Ravi Menon, struck for nothing.
    - pq_ded_l_menon_revealed:
        Narrator: Ravi Menon, whose errand you ran.
    }
    {
    - pq_ded_l_oduya_wronged:
        Narrator: Delphine Oduya, struck for nothing.
    - pq_ded_l_oduya_revealed:
        Narrator: Delphine Oduya, whose errand you ran.
    }
    {
    - pq_ded_l_wrona_wronged:
        Narrator: Tomasz Wrona, struck for nothing.
    - pq_ded_l_wrona_revealed:
        Narrator: Tomasz Wrona, whose errand you ran.
    }
    {
    - pq_ded_l_hargreaves_wronged:
        Narrator: Mei Lin Hargreaves, struck for nothing.
    - pq_ded_l_hargreaves_revealed:
        Narrator: Mei Lin Hargreaves, whose errand you ran.
    }
- else:
    Narrator: The tide came in while the board was still open.
}
Handler: It's fed. That's it, then. Get out before the sea comes up those stairs.
#set_global:lodge_lost:true
#exit_conversation
-> DONE

=== function fed_list_has_items() ===
~ return pq_ded_l_quayle_wronged or pq_ded_l_quayle_revealed or pq_ded_l_menon_wronged or pq_ded_l_menon_revealed or pq_ded_l_oduya_wronged or pq_ded_l_oduya_revealed or pq_ded_l_wrona_wronged or pq_ded_l_wrona_revealed or pq_ded_l_hargreaves_wronged or pq_ded_l_hargreaves_revealed
