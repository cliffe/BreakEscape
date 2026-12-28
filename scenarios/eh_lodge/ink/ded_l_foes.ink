// The lodge's hidden hostiles, named by role (DL32(b)): the robed doormen, the robed figures ("One of the circle"), the backfire
// figures and Dagon's four stages (EH_LODGE_PLAN 10.2). They fight; they barely talk. One line each in
// case the player reaches one calm; each ends the story (-> DONE), and a re-talk starts again at the NPC's
// currentKnot. No line names a member or says who sent them.
// - fed: the cult penalty's cutscene (CULT_PENALTY_PLAN §3, DAGON_STORY_PLAN §2.9 C1, C6), opened by the fifth stage's own
//   mapping on lodge_fed_speaks. Its first line marks the chat open (lodge_fed_chat_open: the 45 s LOST fallback stands down).
//   Then the cause lines: one per mistake, in board order (Quayle, Menon, Oduya, Wrona, Hargreaves): a member struck
//   without cause (pq_<s>_wronged), a cultist helped (pq_<s>_revealed and _handed; a beaten one is revealed too) or a
//   cultist never caught (in lodge_lost_ids and neither of the others), read from the synced globals. They
//   run only once lodge_fed is set (written by the finale's finaleGlobals); the same ink for every truth. Then the
//   handler, and a tags-only last step sets lodge_lost (read after the last line is shown, never ahead of it) and exits.
VAR pq_ded_l_quayle_wronged = false
VAR pq_ded_l_quayle_revealed = false
VAR pq_ded_l_quayle_handed = false
VAR pq_ded_l_menon_wronged = false
VAR pq_ded_l_menon_revealed = false
VAR pq_ded_l_menon_handed = false
VAR pq_ded_l_oduya_wronged = false
VAR pq_ded_l_oduya_revealed = false
VAR pq_ded_l_oduya_handed = false
VAR pq_ded_l_wrona_wronged = false
VAR pq_ded_l_wrona_revealed = false
VAR pq_ded_l_wrona_handed = false
VAR pq_ded_l_hargreaves_wronged = false
VAR pq_ded_l_hargreaves_revealed = false
VAR pq_ded_l_hargreaves_handed = false
VAR lodge_fed = false // Server-written at the stamp (accusation.finaleGlobals: fed)
VAR lodge_lost_ids = "" // Server-written at the stamp (finaleGlobals: lost_ids); "" in games started before it

=== doorman ===
Robed doorman: Members only below. You are not on the list. #exit_conversation
-> DONE

=== figure ===
One of the circle: Hush, he's nearly awake. Stand back. #exit_conversation
-> DONE

=== backfire ===
One of the circle: You helped the rite. Thank you. Father Dagon is closer for it. #exit_conversation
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
    Narrator[none]: Four mistakes are enough to finish the rite. These were yours:
    {
    - pq_ded_l_quayle_wronged:
        Narrator[none]: Professor Harriet Quayle, struck for nothing.
    - pq_ded_l_quayle_revealed and pq_ded_l_quayle_handed:
        Narrator[none]: Professor Harriet Quayle, whose errand you ran.
    - lodge_lost_ids ? "ded_l_quayle":
        Narrator[none]: Professor Harriet Quayle, one of the circle, never caught.
    }
    {
    - pq_ded_l_menon_wronged:
        Narrator[none]: Ravi Menon, struck for nothing.
    - pq_ded_l_menon_revealed and pq_ded_l_menon_handed:
        Narrator[none]: Ravi Menon, whose errand you ran.
    - lodge_lost_ids ? "ded_l_menon":
        Narrator[none]: Ravi Menon, one of the circle, never caught.
    }
    {
    - pq_ded_l_oduya_wronged:
        Narrator[none]: Delphine Oduya, struck for nothing.
    - pq_ded_l_oduya_revealed and pq_ded_l_oduya_handed:
        Narrator[none]: Delphine Oduya, whose errand you ran.
    - lodge_lost_ids ? "ded_l_oduya":
        Narrator[none]: Delphine Oduya, one of the circle, never caught.
    }
    {
    - pq_ded_l_wrona_wronged:
        Narrator[none]: Tomasz Wrona, struck for nothing.
    - pq_ded_l_wrona_revealed and pq_ded_l_wrona_handed:
        Narrator[none]: Tomasz Wrona, whose errand you ran.
    - lodge_lost_ids ? "ded_l_wrona":
        Narrator[none]: Tomasz Wrona, one of the circle, never caught.
    }
    {
    - pq_ded_l_hargreaves_wronged:
        Narrator[none]: Mei Lin Hargreaves, struck for nothing.
    - pq_ded_l_hargreaves_revealed and pq_ded_l_hargreaves_handed:
        Narrator[none]: Mei Lin Hargreaves, whose errand you ran.
    - lodge_lost_ids ? "ded_l_hargreaves":
        Narrator[none]: Mei Lin Hargreaves, one of the circle, never caught.
    }
- else:
    Narrator[none]: The tide came in while the board was still open.
}
Handler: It's fed. That's it, then. Get out before the sea comes up those stairs.
#set_global:lodge_lost:true
#exit_conversation
-> DONE

=== function fed_list_has_items() ===
~ return pq_ded_l_quayle_wronged or (pq_ded_l_quayle_revealed and pq_ded_l_quayle_handed) or pq_ded_l_menon_wronged or (pq_ded_l_menon_revealed and pq_ded_l_menon_handed) or pq_ded_l_oduya_wronged or (pq_ded_l_oduya_revealed and pq_ded_l_oduya_handed) or pq_ded_l_wrona_wronged or (pq_ded_l_wrona_revealed and pq_ded_l_wrona_handed) or pq_ded_l_hargreaves_wronged or (pq_ded_l_hargreaves_revealed and pq_ded_l_hargreaves_handed) or lodge_lost_ids != ""
