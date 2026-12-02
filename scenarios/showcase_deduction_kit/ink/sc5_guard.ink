// SC5 "Access Review": Sam Tully, night guard (not a suspect). Structure per SC5_CASE_SHEET.md section 11.1.
// He names no suspect. The key-safe code is said only inside { sc5_scope_shown: }, and stays re-askable.
VAR sc5_scope_shown = false
VAR sc5_cloned_guard = false
VAR sc5_stores_by_clone = false
VAR sc5_client_signoff = false
VAR sc5_doorlog_flagged = false
VAR deduction_closed = false

=== start ===
Sam Tully: Morning. End of a night shift, and this tea went cold about four.
Sam Tully: They said a tester was coming. That'll be you, then?
-> hub.topics

=== hub ===
Sam Tully: Still here. Ten minutes till my bus, so ask away.
-> topics

= topics
+ {not sc5_scope_shown} [Here's the signed scope.] -> scope
+ {sc5_scope_shown and not sc5_cloned_guard} [Can I copy your badge for the test?] -> clone
+ {sc5_scope_shown} [What's the key safe code?] -> key_safe
+ [Talk me through the door log.] -> door_log
+ {sc5_scope_shown and not sc5_client_signoff and not deduction_closed} [Can the site manager sign off a Wi-Fi block?] -> site_manager
+ [Thanks, Sam.] -> leave

=== scope ===
Narrator: You hand over the signed scope. He reads every line, one finger under the words.
~ sc5_scope_shown = true
Sam Tully: That's what the site manager told me. Badge, key safe, the lot. You're all right. #set_global:sc5_scope_shown:true
Sam Tully: Ask what you need. I'll help where I can.
-> hub.topics

=== clone ===
Narrator: He unclips his badge and holds it out at arm's length, like it might go off.
Sam Tully: Consent's in the scope, so go on. Copy away. #clone_keycard:sc5_guard_badge
Sam Tully: Don't go buying lunch on it.
-> hub.topics

=== key_safe ===
{ sc5_scope_shown:
    Sam Tully: Facilities key safe, on the wall behind me. Code's 3816.
    Sam Tully: Comms closet key's in there, and the spare desk key.
}
-> hub.topics

=== door_log ===
Sam Tully: Terminal's by the case file. Every swipe lands there. Flag whatever looks odd.
{ sc5_doorlog_flagged:
    Sam Tully: That refused swipe in the night? The cleaner, trying her visitor pass on the clean room again.
    Sam Tully: She's not on the list for in there. She mops the corridor outside it.
}
{ sc5_stores_by_clone:
    Sam Tully: That stores swipe this morning wasn't me, mind. I was sat right here.
    Sam Tully: The log only knows the card. It's got no idea whose hand it was in.
}
-> hub.topics

=== site_manager ===
Sam Tully: I'll ring the site manager. Two minutes.
Narrator: He makes a short call, nodding at the wall.
~ sc5_client_signoff = true
Sam Tully: She says yes, if you're sure it's needed. #set_global:sc5_client_signoff:true
Sam Tully: So be sure. Cut someone off mid-shift and you'll hear about it.
-> hub.topics

=== leave ===
Sam Tully: Mind how you go. I'm off to my bed. #exit_conversation
-> hub.topics
