// SC6 "Referral": Ollie Baird (suspect). Structure per SC6_CASE_SHEET.md section 11.3: the same shape for all four
// members (one warm line, one guarded line, no grants, no tags but #exit_conversation). The board decides; the voice never does.

// Synced scenario global. Read only for the "This was a test" reaction on re-entry (same shape in all four).
VAR sc6_test_note_sent = false

=== start ===
Ollie Baird: Morning. Or whatever it is. Tea's in the kitchen, plants are by the window.
-> hub.topics

=== hub ===
{ sc6_test_note_sent:
    {stopping:
    - Ollie Baird: Clicked it, obviously. I've pinned the test note by the kettle, so nobody else feels daft.
    - Ollie Baird: Back again? The kettle's just boiled.
    }
- else:
    Ollie Baird: Back again? The kettle's just boiled.
}
-> topics

= topics
+ [How's your week?] -> ask_week
+ [Tell me about the plant rota.] -> ask_own
+ [Leave it there.] -> leave

=== ask_week ===
Ollie Baird: Fine, I suppose. Admins don't make a fuss.
Ollie Baird: I don't count my emails.
Ollie Baird: Invoices, chairs, one printer jam. The usual.
-> hub.topics

=== ask_own ===
Ollie Baird: There's a rota for watering the plants. Nobody follows it, so I water them.
Ollie Baird: The big fern is thriving. Don't tell anyone I've named it.
-> hub.topics

=== leave ===
Ollie Baird: Right. Shout if you want tea. #exit_conversation
-> hub.topics
