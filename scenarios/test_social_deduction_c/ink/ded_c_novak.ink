// STUB (P10-K-C data). P10-K-C ink writes the story; knots, tags and gates are the contract.
// Not a witness (no influence block). The badge choice is sticky and ungated: #clone_keycard is
// not flushed on close. The wait line hands the badge over before #remove_npc.
VAR se_intel_c_novak_kit_2 = false
VAR c_comms_locked = false

=== start ===
Irena Novak: Stub greeting.
-> hub

=== hub ===
+ {not se_intel_c_novak_kit_2} [Show me your kit.] -> show_kit
+ [Ask to see her badge] -> badge
+ {not c_comms_locked} [Ask Novak to wait in the comms room. She won't be back to help.] -> wait_comms
+ [I'll let you get on.] -> leave

=== show_kit ===
Narrator: She sets a SAFENET phone on the table. #grant_fact:c_novak_kit_2
Irena Novak: This is all I carry.
-> hub

=== badge ===
Irena Novak: Stub. Here, have a look. #clone_keycard:c_novak_badge
-> hub

=== wait_comms ===
Narrator: "Leave your badge with me." She hands it over. #give_item:keycard:c_novak_badge_card
Irena Novak: Stub. I'll wait. #set_global:c_waiting_ded_c_novak:true
#remove_npc
#exit_conversation
-> hub

=== leave ===
Irena Novak: Stub goodbye. #exit_conversation
-> hub
