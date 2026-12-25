// Dr Omar Rashid, course leader, by text only (NPC id: rashid). No speaker prefix.
// His reply arrives from the choice_made mapping (knot reply_report or
// reply_apology); opening the thread by hand runs the hub, which routes to it.
// Calm, brief, fair: the course leader is the right route, not a public call-out.

// Scenario globals
VAR id_flaw_missed = false
VAR choice_report = false
VAR choice_apology = false
VAR choice_made = false

// Rashid's own flags
VAR seen_reply = false
VAR asked_early = false

-> start

=== start ===
-> hub

=== hub ===
{
- choice_report and not seen_reply:
    -> reply_report
- choice_apology and not seen_reply:
    -> reply_apology
}
+ {not choice_made and not asked_early} [Dr Rashid, something's been posted about Leah on Confessions.]
    ~ asked_early = true
    Thank you for telling me. Find out what you can, then message me here. Please don't answer it on the page.
    -> hub
+ [I'll be in touch.]
    Of course.
    #exit_conversation
    -> hub

=== reply_report ===
{seen_reply:
    -> hub
}
~ seen_reply = true
// His text (in the mapping) says what he has done; this answers the player.
+ [Thanks for acting so fast.]
    Leah was right to bring it to me and not post back.
    -> page_line
+ [Is Josh in a lot of trouble?]
    He'll get a fair hearing, in private. Leah was right to bring it to me and not post back.
    -> page_line

// The page's IDs, by J3.
=== page_line ===
{id_flaw_missed:
    Leah first told me the page was sound, so the IDs stay for now. I'll look at her second message next week.
- else:
    I gather the page's IDs can be traced. I've asked for them to be changed.
}
-> hub

=== reply_apology ===
{seen_reply:
    -> hub
}
~ seen_reply = true
+ [Thanks for letting them sort it out.]
    They've handled it well. Leah was still right to tell me.
    -> page_line
+ [Will Josh be in trouble?]
    Not if the posts are gone and he's said sorry. Leah was still right to tell me.
    -> page_line
