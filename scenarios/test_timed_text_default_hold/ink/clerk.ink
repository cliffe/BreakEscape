// test_timed_text_default_hold: a long enough chat for the Ops texts to come due during it.
=== start ===
Clerk: Morning. What do you need?
-> hub

=== hub ===
+ [Ask about the safe.]
    Clerk: The code's on the sign. Don't tell anyone I said so.
    -> hub
+ [Ask about the alarm.]
    Clerk: It gets tested on Fridays. Loudly.
    -> hub
+ [Ask about the manager.]
    Clerk: The Manager will want a word once you're done here.
    -> hub
+ [Ask about the printer.]
    Clerk: Out of toner. Again.
    -> hub
+ [Say goodbye.]
    Clerk: See you.
    #exit_conversation
    -> DONE
