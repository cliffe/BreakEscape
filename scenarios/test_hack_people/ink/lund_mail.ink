// Maggie Lund, Facilities, answering a judged mail (test_hack_people, person c).
// The mail client sets the email_* variables before it runs on_email.
VAR lund_influence = 0
VAR email_landed = false
VAR email_opened = true
VAR email_first_fail = ""
VAR email_attachment = "none"

=== function se_influence(delta, reason) ===
~ return 0

=== on_email ===
{ not email_opened:
    -> DONE
}
{ email_landed:
    Oh, thank goodness. That printer has eaten four reams this week.
    Opening the toner form now. Tell your engineer the side door sticks, they'll need a shove.
    Maggie
    ~ se_influence(10, "senderTrust")
    # set_global:hp_lund_clicked:true
    -> DONE
}
{ email_first_fail:
- "senderTrust":
    Sorry, do I know you? Our printer people are Brightline, and this isn't from them.
- "pretextRelevant":
    Thanks, but I'm not waiting on anything like this. If it's about the printer, it's the toner I need.
- else:
    I'm not sure what this is, so I'll leave it. Maggie
}
~ se_influence(-10, email_first_fail)
-> DONE
