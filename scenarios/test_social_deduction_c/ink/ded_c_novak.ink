// Fixture C, "Safe house" (deduction plan §9.3, §7.1): Irena Novak (she), a field contact in the
// office. A witness like the other two (same influence block, same charged press, same kind word, §7.1). Truth only: the kit grant sits on a Narrator: line
// (what the player sees); her next line, "This is all I carry", is untagged (a lie grants nothing).
// The badge choice is sticky and ungated (#clone_keycard is not flushed on close), offered while she
// is in the scene. The wait line hands the badge over (#give_item, on her line, while the chat still
// holds her) before #remove_npc, since #remove_npc drops nothing and the badge is the garage's key.
// Tone parity (§7.1): one guarded line (the kit), one warm line (the kind word), nothing about a
// plan, a payer or a threat. Resting point: the goodbye parks at hub.topics; a re-talk re-enters
// `hub`, which says a fresh line first.
EXTERNAL se_influence(delta, reason)
VAR se_intel_c_novak_kit_2 = false
VAR ded_c_novak_influence = 0
VAR ded_c_novak_questions = 0
VAR ded_c_novak_wary = false
VAR ded_c_novak_kind_given = false
VAR c_comms_locked = false
VAR asked_plant = false

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

=== start ===
Irena Novak: Oh, hello. Mind the cables. I've taken over the office, I'm afraid.
-> hub.topics

=== hub ===
{ ded_c_novak_wary:
    Irena Novak: Still here? I've a lot to get through.
- else:
    Irena Novak: Back already? Sit anywhere that isn't covered in paper.
}
-> topics

= topics
+ {not se_intel_c_novak_kit_2} [Show me your kit.] -> show_kit
+ [Ask to see her badge] -> badge
+ [Where were you the night of the leak?] -> press
+ {not asked_plant} [Is that a plant on the windowsill?] -> plant
+ {not ded_c_novak_kind_given} [Thanks for keeping the office warm.] -> kind_word
+ {not c_comms_locked} [Ask Novak to wait in the comms room.] -> wait_ask
+ [I'll let you get on.] -> leave

=== show_kit ===
Narrator: She sets a SAFETYNET phone on the table. #grant_fact:c_novak_kit_2
Irena Novak: This is all I carry.
-> hub.topics

=== badge ===
Irena Novak: My badge? Here. Don't laugh at the photo.
Narrator: She holds it up for a moment. Your cloner reads it. #clone_keycard:c_novak_badge
-> hub.topics

=== press ===
{ ded_c_novak_wary:
    Narrator: She doesn't look up.
    Irena Novak: I think I've said all I'm going to. Ask someone else.
    -> hub.topics
}
Irena Novak: Working late, same as every night. Is this an interview?
-> charge

=== charge ===
~ ded_c_novak_questions += 1
{ ded_c_novak_questions > 1:
    ~ se_influence(-15, "pressed")
}
{ ded_c_novak_wary:
    Irena Novak: You do ask a lot of questions.
}
-> hub.topics

=== plant ===
~ asked_plant = true
Irena Novak: A spider plant. I talk to it. It's the best listener in the house.
-> hub.topics

=== kind_word ===
~ ded_c_novak_kind_given = true
~ se_influence(20, "kind_word")
Irena Novak: That's the radiator, not me. But it's kind of you to say so.
-> hub.topics

=== wait_ask ===
// The confirm (newcomer playtest): the hub choice only asks; the act is the second choice here,
// after the safe one, and names the person and the cost. Same shape for all three contacts.
Narrator: Sending Novak to wait is a call against her. She leaves the case and won't be back to help you.
Narrator: If she turns out to be clean, HaX can still let her go, until the comms room is locked.
+ [Not yet. Keep talking.]
    Narrator: You leave it for now.
    -> hub.topics
+ [Send Novak to wait. She won't be back to help.] -> wait_comms

=== wait_comms ===
Narrator: You ask her to leave her badge with you.
Irena Novak: If you like. Here you are. #give_item:keycard:c_novak_badge_card
Irena Novak: The comms room, then. I'll bring my reports.
#set_global:c_waiting_ded_c_novak:true
#remove_npc
#exit_conversation
Narrator: She goes through, and the door shuts behind her.
-> hub.topics

=== leave ===
Irena Novak: Close the door on your way out. It sticks. #exit_conversation
-> hub.topics
