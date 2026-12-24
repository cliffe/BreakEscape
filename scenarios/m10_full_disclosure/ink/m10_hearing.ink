INCLUDE m10_carryover_vars.ink
// ===========================================
// m10 Full Disclosure: THE HEARING (Scorched Earth only).
// NPC id: hearing (hidden person NPC). Opened on six_done with ending scorched
// (OT §4.7). HaX beside the player; the rest is told here; her last word closes
// the night. About a minute. Contract: CONTRACT.md §1.3.
// ===========================================

VAR hear_quiet = false
VAR hear_at = ""   // the part after the last answered choice; a reload resumes there
VAR hear_told_why = false   // which line stood above the next menu, for that reload

=== start ===
~ close_compute()
{ ending != "scorched" or closing_done:
    -> leave
}
{ hear_at == "":
    -> opening
}
-> resume

=== resume ===
~ hearing_open = true
{
- hear_at == "fortyseven" and m09_recruiter_secret != "kept" and m09_recruiter_secret != "denied":
    // fortyseven has no line of its own here: replay the one above the menu, not a bare button.
    { hear_told_why:
        Agent HaX: Tell them. Short, and true.
    - else:
        Agent HaX: The database is gone. All he has left is what's in his head.
    }
    -> the_rest
- hear_at == "fortyseven":
    -> fortyseven
- hear_at == "told":
    -> fortyseven_told
- else:
    -> opening
}

// Playtest D: a line in the same knot as close_compute() didn't show; the
// opening is its own knot, as in six_oclock.
=== opening ===
~ hearing_open = true
Narrator: A hearing room at the Citadel, two days later. Three people behind a table, and an empty chair beside yours until HaX sits in it.
Agent HaX: The database is gone. All he has left is what's in his head.
+ [They'll want to know why I did it.]
    ~ hear_told_why = true
    Agent HaX: Tell them. Short, and true.
+ [(Say nothing.)]
-
-> fortyseven

// The forty-seven, on kept or denied, before the rest (FA §4.6; D-07).
=== fortyseven ===
~ hear_at = "fortyseven"
{
- m09_recruiter_secret == "kept":
    Agent HaX: Before they call you. The Recruiter's list. Tell me properly, and then it's done.
    + [(Tell her properly.)]
        -> fortyseven_told
- m09_recruiter_secret == "denied":
    Agent HaX: Before they call you. The Recruiter's list. You told me she was fishing. Tell me what she actually said.
    + [(Tell her the truth.)]
        -> fortyseven_told
- else:
    -> the_rest
}

=== fortyseven_told ===
~ hear_at = "told"
{
- m09_recruiter_secret == "kept":
    Narrator: You tell her all of it, quietly. She doesn't interrupt.
- else:
    Narrator: You tell her. She doesn't look at you until you've finished.
    Agent HaX: Don't do that to me again.
}
-> the_rest

=== the_rest ===
+ { m09_completed or hax_rest_promised } [You said you'd tell me the rest.]
+ [(Wait for them to call you.)]
-
// R3-m6: m09's Reading payoff, as at 06:00 (the same string).
{ m09_completed and m09_reading_told_hax:
    Agent HaX: You showed me what he wrote about you in Helena. So you get this.
}
Agent HaX: The night he left, he asked me to go with him.
Agent HaX: I said no. It took me till morning.
Narrator: Someone behind the table reads out your designation.
#set_global:closing_done:true
{ hax_asked_database:
    Agent HaX: They'll ask me if I'd have stopped you. I'll tell them you asked, and I said it was yours.
- else:
    Agent HaX: They'll ask me if I'd have stopped you. I'll tell them I wasn't asked.
}
~ hear_quiet = true
#exit_conversation
-> finished

=== leave ===
~ hear_quiet = true
#exit_conversation
-> finished

=== finished ===
{ hear_quiet:
    ~ hear_quiet = false
- else:
    -> leave
}
+ [(Leave it.)]
    -> leave
