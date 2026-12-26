// Winston Achebe, night porter, at his desk in reception. Older, dry, brief.
// Never required: he can sign out the admin office key to a player with the Head's
// letter, and he catches one lock pick in view (knot caught, opened by the scenario's
// lockpick_used_in_view mapping, which sets porter_caught_you itself).
// Globals declared in the scenario sync into these VARs.
VAR letter_taken = false
VAR porter_read_letter = false
VAR porter_lent_key = false
VAR porter_caught_you = false // Synced scenario global
VAR rosa_ko = false
VAR admin_open = false
// Ink-only: true for the moment between a goodbye and the park in back.
VAR said_bye = false

=== start ===
{
- rosa_ko:
    Winston Achebe: I saw what happened to Rosa. Don't think I'll forget it.
- porter_lent_key:
    Winston Achebe: Got that key safe?
- porter_caught_you:
    Winston Achebe: You again.
- else:
    Winston Achebe: Evening. Building's closed after six. What are you after?
}
-> hub

=== hub ===
+ {not porter_lent_key and not admin_open} [Can you sign out the admin office key?]
    -> lend_key
* {not rosa_ko} [Quiet night?]
    -> night
+ [I'll let you get on.]
    #exit_conversation
    Winston Achebe: Mind how you go.
    ~ said_bye = true
    -> back

// A re-talk re-enters here. Skipped once straight after a goodbye.
=== back ===
{
- said_bye:
    ~ said_bye = false
- else:
    Winston Achebe: {&Yes?|Still here.|What is it now?}
}
-> hub

// The key is in his itemsHeld. Each line that hands it over carries the give in
// the same knot, and porter_lent_key retires the choice.
=== lend_key ===
{
- not letter_taken:
    Winston Achebe: Not without something from the Head in writing, I can't.
    -> hub
- porter_read_letter:
    Winston Achebe: I've seen your letter already.
    ~ porter_lent_key = true
    #give_item:key:admin_office_key
    #set_global:porter_lent_key:true
    Winston Achebe: I'll put it in the log. Bring it back when you're done.
    -> hub
- rosa_ko:
    Winston Achebe: Show me the letter, then.
    Narrator: Winston reads it, then looks across at Rosa on the floor.
    Winston Achebe: That's the Head's signature, so you get the key. I'll be asking about Rosa, mind.
    ~ porter_lent_key = true
    #give_item:key:admin_office_key
    #set_global:porter_lent_key:true
    Winston Achebe: I'll put it in the log. Bring it back when you're done.
    -> hub
- else:
    Winston Achebe: Show me the letter, then.
    Narrator: Winston reads it and looks over at Rosa. She nods.
    ~ porter_lent_key = true
    #give_item:key:admin_office_key
    #set_global:porter_lent_key:true
    Winston Achebe: Right. I'll put it in the log. Bring it back when you're done.
    -> hub
}

=== night ===
{ porter_caught_you:
    Winston Achebe: It was, till you turned up.
- else:
    Winston Achebe: Kettle, crossword, kettle. Ransomware's not my department.
}
Winston Achebe: Thirty-one years on this desk. The computers change every year. The locks never do.
-> hub

// Opened once by the catch mapping, which has already set porter_caught_you.
// Every branch sets it again, then closes the chat; the next pick goes through.
=== caught ===
~ porter_caught_you = true
{ porter_lent_key:
    #exit_conversation
    #set_global:porter_caught_you:true
    Winston Achebe: Oi. I gave you the key for that door.
    ~ said_bye = true
    -> back
}
Winston Achebe: Oi. That's not a key.
+ {letter_taken} [I'm allowed. Here's a letter from the Head.]
    ~ porter_read_letter = true
    #exit_conversation
    #set_global:porter_caught_you:true
    #set_global:porter_read_letter:true
    { rosa_ko:
        Winston Achebe: Head's signature. Go on, then. I'm ringing someone for Rosa.
    - else:
        Winston Achebe: Head's signature. Go on, then. I'm putting the kettle on.
    }
    ~ said_bye = true
    -> back
+ [It's a test. Rosa set it up.]
    -> caught_no_letter

=== caught_no_letter ===
{
- rosa_ko:
    #exit_conversation
    #set_global:porter_caught_you:true
    Winston Achebe: Is it now. Rosa can't tell me, so you can explain it to the Head.
- else:
    #exit_conversation
    #set_global:porter_caught_you:true
    Winston Achebe: Is it now. I'll be telling Rosa, and you can explain it to her.
}
~ said_bye = true
-> back
