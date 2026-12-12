// Gwen Pritchard: the stand-in for a Kwame-style bar NPC. Her two clues are closed by her own cold and refused flags.
VAR mci_gwen_influence = 0
VAR mci_gwen_cold = false
VAR mci_gwen_refused = false
VAR mci_gwen_press = false
VAR deduction_closed = false

=== gwen ===
Gwen Pritchard: Lost property is by the wall. Mind the umbrellas.
-> gwen_topics

= gwen_topics
~ mci_gwen_press = false
+ {not mci_gwen_cold and not mci_gwen_refused} [Who was in the hall last night?] -> gwen_hall
+ {not mci_gwen_cold} [Who was out on the terrace?] -> gwen_terrace
+ {not mci_gwen_cold} [Has anyone got a mark on their hands?] -> gwen_hands
+ {not mci_gwen_cold} [Where is the hall register kept?] -> gwen_register
+ {not mci_gwen_refused} [Press her for the ledger.] -> gwen_press
+ [That's all.] -> gwen_leave

= gwen_hall
Gwen Pritchard: Ada Quill, all evening. #grant_fact:mci_ada_where
-> gwen_topics

= gwen_terrace
Gwen Pritchard: Ben Rowe, out on the terrace. #grant_fact:mci_ben_where
-> gwen_topics

= gwen_hands
Gwen Pritchard: Ben Rowe has a scar across the back of his hand. #grant_fact:mci_ben_scar
-> gwen_topics

= gwen_register
Gwen Pritchard: On the table by the door. #grant_fact:mci_lead_ada_register
-> gwen_topics

= gwen_press
Gwen Pritchard: I'm not saying anything about that.
~ mci_gwen_refused = true
~ mci_gwen_press = true
+ [Fine.] -> gwen_topics

= gwen_leave
Gwen Pritchard: Mind how you go. #exit_conversation
-> gwen_topics
