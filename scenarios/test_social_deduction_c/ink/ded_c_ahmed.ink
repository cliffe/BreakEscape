// STUB (P10-K-C data). P10-K-C ink writes the story; knots, tags and gates are the contract.
// Witness (§7.2): first question free, each later one charges 15 after its answer.
// Charged topics: show_kit, gossip, door (the door is a progress ask, charged, refused while wary).
EXTERNAL se_influence(delta, reason)
VAR se_intel_c_ahmed_kit_1 = false
VAR se_intel_c_baptiste_travel = false
VAR ded_c_ahmed_influence = 0
VAR ded_c_ahmed_questions = 0
VAR ded_c_ahmed_wary = false
VAR ded_c_ahmed_kind_given = false
VAR c_keycard_revoked = false
VAR c_comms_locked = false

=== start ===
Tariq Ahmed: Stub greeting.
-> hub

=== hub ===
+ {not se_intel_c_ahmed_kit_1} [Show me your kit.] -> show_kit
+ {not se_intel_c_baptiste_travel} [Has Baptiste been away lately?] -> gossip
+ {c_keycard_revoked} [Can you open the bedroom for me?] -> door
+ {not ded_c_ahmed_kind_given} [Thanks for keeping the kettle on.] -> kind_word
+ {not c_comms_locked} [Ask Ahmed to wait in the comms room. He won't be back to help.] -> wait_comms
+ [I'll let you get on.] -> leave

=== show_kit ===
{ ded_c_ahmed_wary:
    Narrator: He's stopped meeting your eye.
    Tariq Ahmed: Stub vague answer.
    -> hub
}
Narrator: He sets a SAFENET phone on the table. #grant_fact:c_ahmed_kit_1
-> charge

=== gossip ===
{ ded_c_ahmed_wary:
    Narrator: He's stopped meeting your eye.
    Tariq Ahmed: Stub vague answer.
    -> hub
}
Tariq Ahmed: Baptiste never left the house that week. #grant_fact:c_baptiste_travel
-> charge

=== door ===
{ ded_c_ahmed_wary:
    Tariq Ahmed: Not now.
    -> hub
}
Tariq Ahmed: Stub. I'll open it. #unlock_door:c_bedroom
-> charge

=== charge ===
~ ded_c_ahmed_questions += 1
{ ded_c_ahmed_questions > 1:
    ~ se_influence(-15, "pressed")
}
{ ded_c_ahmed_wary:
    Narrator: He glances at the door.
}
-> hub

=== kind_word ===
~ ded_c_ahmed_kind_given = true
~ se_influence(20, "kind_word")
Tariq Ahmed: Stub thanks.
-> hub

=== wait_comms ===
Tariq Ahmed: Stub. I'll wait. #set_global:c_waiting_ded_c_ahmed:true
#remove_npc
#exit_conversation
-> hub

=== leave ===
Tariq Ahmed: Stub goodbye. #exit_conversation
-> hub

=== function se_influence(delta, reason) ===
~ return 0
