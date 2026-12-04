// Icon board fixture C9: Mo Pike, the lodge clerk. His two answers are ink #grant_fact routes (the ink find route).
VAR deduction_closed = false
VAR se_intel_c9_elm_where = false
VAR se_intel_c9_dune_carry_3 = false
VAR deduction_faded_c9_dune_carry_3 = false

=== start ===
Mo Pike: Evening. The lodge sees a lot of comings and goings, and I write all of it down.
-> topics

= topics
+ [Where was Eve Elm tonight?] -> ask_elm
+ {not deduction_faded_c9_dune_carry_3} [Does Dee Dune keep anything on them?] -> ask_dune
+ {not deduction_closed} [I've made my call on the members.] -> close_check
+ [That's all.] -> leave

=== ask_elm ===
Mo Pike: Out on the terrace by the glass doors, most of the night. I brought her tea twice. #grant_fact:c9_elm_where
-> start.topics

=== ask_dune ===
Mo Pike: A hip flask, always. Silver, with the lodge crest on it. #grant_fact:c9_dune_carry_3
-> start.topics

=== close_check ===
Mo Pike: Once you say you are done, I stop asking. A member you have not named goes home.
+ [Not yet.]
    Mo Pike: Take your time. The tide is in no hurry.
    -> start.topics
+ [I'm done with the members.]
    Mo Pike: Right. I will write it up. #verdict_close
    -> start.topics

=== leave ===
Mo Pike: Mind the steps on the way out. The tide has been high. #exit_conversation
-> DONE
