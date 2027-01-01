VAR sq_mara_asked = false
VAR sq_sheet_found = false
VAR sq_mara_paid = false
VAR just_given = false

=== start ===
~ just_given = false
# speaker:npc
{sq_mara_paid: Still here? So am I.|Mara Quill, stores. I'm not going home until this count is done.}
-> hub

=== hub ===
+ {not sq_mara_asked} [Need a hand?] -> offer
+ {sq_mara_asked and sq_sheet_found and not sq_mara_paid and not just_given} [I've got your stock sheet.] -> hand_over
+ {sq_mara_asked and not sq_sheet_found} [Where did you leave that sheet?]
    # speaker:npc
    Back room, through the north door. I put it down to answer my phone.
    -> hub
+ [See you later.] #exit_conversation
    # speaker:npc
    Mind the boxes.
    -> start

=== offer ===
# speaker:npc
My stock sheet is somewhere in the back room. Bring it to me and you can have my lockpick set.
+ [I'll find it.]
    ~ sq_mara_asked = true
    # unlock_aim:sq_aim_mara
    # speaker:npc
    You're a star.
    -> hub
+ [Not right now.]
    # speaker:npc
    Offer stands.
    -> hub

=== hand_over ===
~ just_given = true
# complete_task:sq_task_mara
# give_item:lockpick:sq_mara_picks
# speaker:npc
That's the one. Here's the set, as promised. It's yours.
-> hub
