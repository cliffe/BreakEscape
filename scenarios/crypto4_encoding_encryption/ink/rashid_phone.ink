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
+ [Thanks for acting so fast.]
    -> report_said
+ [Is Josh in a lot of trouble?]
    -> report_said

=== report_said ===
The post is down. I'll see Josh tomorrow, in private, and it goes through the conduct process from there.
Leah was right to bring this to me and not post back.
{id_flaw_missed:
    Leah tells me the page itself is sound, so its IDs stay as they are.
- else:
    The page's IDs come from usernames, I gather. I've asked for random ones by Monday.
}
-> hub

=== reply_apology ===
{seen_reply:
    -> hub
}
~ seen_reply = true
+ [Thanks for letting them sort it out.]
    -> apology_said
+ [Will Josh be in trouble?]
    -> apology_said

=== apology_said ===
If both posts are gone and he's apologised, I'll leave that between them. Telling me was still the right thing.
{id_flaw_missed:
    Leah tells me the page itself is sound, so its IDs stay as they are.
- else:
    The page's IDs come from usernames, I gather. I've asked for random ones by Monday.
}
-> hub
