// STUB (P10-K-C data). P10-K-C ink writes the story; knots, tags and gates are the contract.
// Witness (§7.2). show_kit is NOT charged (atoms: baptiste_show has no witness); door is a charged
// progress ask, refused while wary.
EXTERNAL se_influence(delta, reason)
VAR se_intel_c_baptiste_kit_1 = false
VAR ded_c_baptiste_influence = 0
VAR ded_c_baptiste_questions = 0
VAR ded_c_baptiste_wary = false
VAR ded_c_baptiste_kind_given = false
VAR c_keycard_revoked = false
VAR c_comms_locked = false

=== start ===
Claire Baptiste: Stub greeting.
-> hub

=== hub ===
+ {not se_intel_c_baptiste_kit_1} [Show me your kit.] -> show_kit
+ {c_keycard_revoked} [Can you open the bedroom for me?] -> door
+ {not ded_c_baptiste_kind_given} [Thanks for the coffee.] -> kind_word
+ {not c_comms_locked} [Ask Baptiste to wait in the comms room. She won't be back to help.] -> wait_comms
+ [I'll let you get on.] -> leave

=== show_kit ===
Narrator: She sets a SAFENET phone on the table. #grant_fact:c_baptiste_kit_1
-> hub

=== door ===
{ ded_c_baptiste_wary:
    Claire Baptiste: Not now.
    -> hub
}
Claire Baptiste: Stub. I'll open it. #unlock_door:c_bedroom
-> charge

=== charge ===
~ ded_c_baptiste_questions += 1
{ ded_c_baptiste_questions > 1:
    ~ se_influence(-15, "pressed")
}
{ ded_c_baptiste_wary:
    Narrator: She glances at the door.
}
-> hub

=== kind_word ===
~ ded_c_baptiste_kind_given = true
~ se_influence(20, "kind_word")
Claire Baptiste: Stub thanks.
-> hub

=== wait_comms ===
Claire Baptiste: Stub. I'll wait. #set_global:c_waiting_ded_c_baptiste:true
#remove_npc
#exit_conversation
-> hub

=== leave ===
Claire Baptiste: Stub goodbye. #exit_conversation
-> hub

=== function se_influence(delta, reason) ===
~ return 0
