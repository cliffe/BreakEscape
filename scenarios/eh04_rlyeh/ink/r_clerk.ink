// Harbour clerk (phone on the bridge radio): skeleton stub. Wording is rewritten later (C4); keep the conditions and tags.

VAR clerk_con_won = false
VAR clerk_code_given = false

=== start ===
Clerk: Harbour office. Go ahead.
-> hub

=== hub ===
+ {not clerk_con_won} [This is the ship's officer. I need the lab hut opened.] -> con
+ {clerk_con_won and not clerk_code_given} [What's the code for the hut's key box?] -> code
+ [Over and out.]
    #exit_conversation
    Clerk: Out.
    -> hub

=== con ===
#set_global:clerk_con_won:true
~ clerk_con_won = true
Clerk: Right. Hold on, I'll find it.
-> hub

=== code ===
#set_global:clerk_code_given:true
~ clerk_code_given = true
#give_item:notes:hut_box_code_note
Clerk: Here it is. Write it down.
-> hub
