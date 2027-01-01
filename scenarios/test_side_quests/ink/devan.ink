VAR sq_devan_asked = false
VAR sq_stick_found = false
VAR sq_devan_paid = false
VAR just_given = false

=== start ===
~ just_given = false
# speaker:npc
{sq_devan_paid: All right? Quiet night.|Devan Rao. I look after the computers, when they let me.}
-> hub

=== hub ===
+ {not sq_devan_asked} [You look like you've lost something.] -> offer
+ {sq_devan_asked and sq_stick_found and not sq_devan_paid and not just_given} [Is this your memory stick?] -> hand_over
+ {sq_devan_asked and not sq_stick_found} [Where did you last have it?]
    # speaker:npc
    In this room somewhere. It's got my name round it.
    -> hub
+ [I'll leave you to it.] #exit_conversation
    # speaker:npc
    Cheers.
    -> start

=== offer ===
# speaker:npc
My memory stick. Find it and my fingerprint kit is yours.
+ [I'll have a look.]
    ~ sq_devan_asked = true
    # unlock_aim:sq_aim_devan
    # speaker:npc
    Brilliant, thanks.
    -> hub
+ [Maybe later.]
    # speaker:npc
    No rush. Well, a bit of rush.
    -> hub

=== hand_over ===
~ just_given = true
# complete_task:sq_task_devan
# give_item:fingerprint_kit:sq_devan_kit
# speaker:npc
That's it! Take the kit, I've got another at home.
-> hub
