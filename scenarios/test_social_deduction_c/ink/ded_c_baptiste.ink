// Fixture C, "Safe house" (deduction plan §9.3, §7.1, §7.2): Claire Baptiste (she), a field contact
// and a witness. show_kit is not charged (the atom has no witness); the door is a charged progress
// ask, refused while wary (no cost). The first charged question is free, each later one costs 15
// (charge). The kind word gives +20 once. Small talk is free and grants nothing.
// Truth only: the kit grant sits on a Narrator: line (what the player sees), followed by one more
// line before the hub (§7.1 timing). Tone parity (§7.1): one guarded line (the crossword), one warm
// line (the kind word), nothing about a plan, a payer or a threat. Resting point: the goodbye parks
// at hub.topics; a re-talk re-enters `hub`, which says a fresh line first.
EXTERNAL se_influence(delta, reason)
VAR se_intel_c_baptiste_kit_1 = false
VAR ded_c_baptiste_influence = 0
VAR ded_c_baptiste_questions = 0
VAR ded_c_baptiste_wary = false
VAR ded_c_baptiste_kind_given = false
VAR c_keycard_revoked = false
VAR c_bedroom_opened = false // Synced scenario global
VAR c_comms_locked = false
VAR asked_crossword = false

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

=== start ===
Claire Baptiste: Hello. You'll be the one in the spare room. The coffee's fresh, so help yourself.
-> hub.topics

=== hub ===
{ ded_c_baptiste_wary:
    Claire Baptiste: Still here? I'm in the middle of something.
- else:
    Claire Baptiste: You again. Sit down, if you like.
}
-> topics

= topics
+ {not se_intel_c_baptiste_kit_1} [Show me your kit.] -> show_kit
+ {c_keycard_revoked and not c_bedroom_opened} [Can you open the bedroom for me?] -> door
+ [Where were you the night of the leak?] -> press
+ {not asked_crossword} [Is that a crossword?] -> crossword
+ {not ded_c_baptiste_kind_given} [Thanks for the coffee.] -> kind_word
+ {not c_comms_locked} [Ask Baptiste to wait in the comms room.] -> wait_ask
+ [I'll let you get on.] -> leave

=== show_kit ===
Narrator: She sets a SAFETYNET phone on the table. #grant_fact:c_baptiste_kit_1
Claire Baptiste: Standard issue. Same as everyone's.
-> hub.topics

=== press ===
// Charged, grants nothing, repeatable: the way a pushy player turns her wary.
{ ded_c_baptiste_wary:
    Narrator: She doesn't look up.
    Claire Baptiste: I think I've said all I'm going to. Ask someone else.
    -> hub.topics
}
Claire Baptiste: Out for the shopping, then home for my crossword. Why, who's asking?
-> charge

=== door ===
{ ded_c_baptiste_wary:
    Narrator: She doesn't get up.
    Claire Baptiste: Not now. I've done enough for you tonight. Try someone else.
    -> hub.topics
}
Claire Baptiste: Locked out? Hold on. There you go, it's open. #unlock_door:c_bedroom #set_global:c_bedroom_opened:true
~ c_bedroom_opened = true
Claire Baptiste: Don't tell the others I'm a soft touch.
-> charge

=== charge ===
~ ded_c_baptiste_questions += 1
{ ded_c_baptiste_questions > 1:
    ~ se_influence(-15, "pressed")
}
{ ded_c_baptiste_wary:
    Claire Baptiste: You're keeping me very busy tonight.
}
-> hub.topics

=== crossword ===
~ asked_crossword = true
Claire Baptiste: A cryptic one. Please don't read over my shoulder. I can't stand it.
-> hub.topics

=== kind_word ===
~ ded_c_baptiste_kind_given = true
~ se_influence(20, "kind_word")
Claire Baptiste: You're welcome. It's nice to have someone here who says thank you.
-> hub.topics

=== wait_ask ===
// The confirm (newcomer playtest): the hub choice only asks; the act is the second choice here,
// after the safe one, and names the person and the cost. Same shape for all three contacts.
Narrator: Sending Baptiste to wait is a call against her. She leaves the case and won't be back to help you.
Narrator: If she turns out to be clean, HaX can still let her go, until the comms room is locked.
+ [Not yet. Keep talking.]
    Narrator: You leave it for now.
    -> hub.topics
+ [Send Baptiste to wait. She won't be back to help.] -> wait_comms

=== wait_comms ===
Claire Baptiste: The comms room? All right. I'll bring my crossword.
#set_global:c_waiting_ded_c_baptiste:true
#remove_npc
#exit_conversation
Narrator: She goes through, and the door shuts behind her.
-> hub.topics

=== leave ===
Claire Baptiste: See you later, then. #exit_conversation
-> hub.topics
