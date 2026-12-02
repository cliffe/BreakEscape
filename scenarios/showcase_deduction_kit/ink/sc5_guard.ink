// SC5 "Access Review": Sam Tully, night guard (not a suspect). Structure per SC5_CASE_SHEET.md section 11.1.
// Stub for the ink agent. He names no suspect. The key-safe code is said only inside { sc5_scope_shown: }.
VAR sc5_scope_shown = false
VAR sc5_cloned_guard = false
VAR sc5_stores_by_clone = false
VAR sc5_client_signoff = false
VAR deduction_closed = false

=== start ===
Sam Tully: End of the shift, tea gone cold. They said a tester was coming. That you?
-> hub.topics

=== hub ===
Sam Tully: Back again. Anything else before I go home?
-> topics

= topics
+ {not sc5_scope_shown} [Here's the signed scope.] -> scope
+ {sc5_scope_shown and not sc5_cloned_guard} [Can I copy your badge for the test?] -> clone
+ {sc5_scope_shown} [What's the key safe code?] -> key_safe
+ [Talk me through the door log.] -> door_log
+ {sc5_scope_shown and not sc5_client_signoff and not deduction_closed} [Can the site manager sign off a port cut?] -> site_manager
+ [Thanks, Sam.] -> leave

=== scope ===
Narrator: You show him the signed scope. He reads it slowly, lips moving.
~ sc5_scope_shown = true
Sam Tully: Yes, that matches what the site manager told me. You're all right. #set_global:sc5_scope_shown:true
Sam Tully: Ask what you need. I'll help where I can.
-> hub.topics

=== clone ===
Narrator: He holds the badge out, the way you'd offer a stranger's dog a biscuit.
Sam Tully: Consent's in the scope, so go on. #clone_keycard:sc5_guard_badge
Sam Tully: Don't go buying lunch on it.
-> hub.topics

=== key_safe ===
{ sc5_scope_shown:
    Sam Tully: Facilities key safe, behind me. Code is 3816.
    Sam Tully: Comms key and the spare desk key are both in there.
}
-> hub.topics

=== door_log ===
Sam Tully: Cleaner mops the clean room on Thursdays. Ask her if you like.
{ sc5_stores_by_clone:
    Sam Tully: That wasn't me in the stores. I was sat here.
    Sam Tully: The log only knows the card, not who's holding it.
}
-> hub.topics

=== site_manager ===
Sam Tully: I'll ring the site manager for you.
~ sc5_client_signoff = true
Sam Tully: She says yes, if you're sure it's needed. #set_global:sc5_client_signoff:true
Sam Tully: Be sure.
-> hub.topics

=== leave ===
Sam Tully: Mind how you go. #exit_conversation
-> hub.topics
