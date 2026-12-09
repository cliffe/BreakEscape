// The lodge's hidden hostiles, named by role (DL32(b)): the robed doormen, the robed figures ("One of the circle"), the backfire
// figures and Dagon's four stages (EH_LODGE_PLAN 10.2). They fight; they barely talk. One line each in
// case the player reaches one calm; each ends the story (-> DONE), and a re-talk starts again at the NPC's
// currentKnot. No line names a member or says who sent them.
// - fed: the cult penalty's cutscene (CULT_PENALTY_PLAN §3, DAGON_STORY_PLAN §2.9 C1, C6), opened by the fifth stage's own
//   mapping on lodge_fed_speaks. Its first line marks the chat open (lodge_fed_chat_open: the 45 s LOST fallback stands down).
//   Then the cause lines: one per mistake, in board order (Quayle, Menon, Oduya, Wrona, Hargreaves, then the two
//   cultists' favours), read from the synced outcome, verdict and favour globals; the same ink for every truth. Then the
//   handler, and a tags-only last step sets lodge_lost (read after the last line is shown, never ahead of it) and exits.
VAR deduction_outcome_ded_l_quayle = ""
VAR deduction_outcome_ded_l_menon = ""
VAR deduction_outcome_ded_l_oduya = ""
VAR deduction_outcome_ded_l_wrona = ""
VAR deduction_outcome_ded_l_hargreaves = ""
VAR deduction_verdict_ded_l_quayle = ""
VAR deduction_verdict_ded_l_menon = ""
VAR deduction_verdict_ded_l_oduya = ""
VAR deduction_verdict_ded_l_wrona = ""
VAR deduction_verdict_ded_l_hargreaves = ""
VAR eh_end_a = false // Server-written: Quayle's cane fetched (a cultist's favour)
VAR eh_end_b = false // Server-written: Oduya's umbrella fetched (a cultist's favour)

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
Narrator: By then Dagon had fed on every mistake of the night:
{
- deduction_outcome_ded_l_quayle == "wrong_guilty":
    Narrator: Professor Harriet Quayle, named for nothing.
- deduction_outcome_ded_l_quayle == "missed_guilty" and deduction_verdict_ded_l_quayle == "clear":
    Narrator: Professor Harriet Quayle, vouched for.
- deduction_outcome_ded_l_quayle == "missed_guilty":
    Narrator: Professor Harriet Quayle, never named.
}
{
- deduction_outcome_ded_l_menon == "wrong_guilty":
    Narrator: Ravi Menon, named for nothing.
- deduction_outcome_ded_l_menon == "missed_guilty" and deduction_verdict_ded_l_menon == "clear":
    Narrator: Ravi Menon, vouched for.
- deduction_outcome_ded_l_menon == "missed_guilty":
    Narrator: Ravi Menon, never named.
}
{
- deduction_outcome_ded_l_oduya == "wrong_guilty":
    Narrator: Delphine Oduya, named for nothing.
- deduction_outcome_ded_l_oduya == "missed_guilty" and deduction_verdict_ded_l_oduya == "clear":
    Narrator: Delphine Oduya, vouched for.
- deduction_outcome_ded_l_oduya == "missed_guilty":
    Narrator: Delphine Oduya, never named.
}
{
- deduction_outcome_ded_l_wrona == "wrong_guilty":
    Narrator: Tomasz Wrona, named for nothing.
- deduction_outcome_ded_l_wrona == "missed_guilty" and deduction_verdict_ded_l_wrona == "clear":
    Narrator: Tomasz Wrona, vouched for.
- deduction_outcome_ded_l_wrona == "missed_guilty":
    Narrator: Tomasz Wrona, never named.
}
{
- deduction_outcome_ded_l_hargreaves == "wrong_guilty":
    Narrator: Mei Lin Hargreaves, named for nothing.
- deduction_outcome_ded_l_hargreaves == "missed_guilty" and deduction_verdict_ded_l_hargreaves == "clear":
    Narrator: Mei Lin Hargreaves, vouched for.
- deduction_outcome_ded_l_hargreaves == "missed_guilty":
    Narrator: Mei Lin Hargreaves, never named.
}
{ eh_end_a:
    Narrator: Professor Harriet Quayle's cane, fetched.
}
{ eh_end_b:
    Narrator: Delphine Oduya's umbrella, fetched.
}
Handler: It's fed. That's it, then. Get out before the sea comes up those stairs.
#set_global:lodge_lost:true
#exit_conversation
-> DONE
