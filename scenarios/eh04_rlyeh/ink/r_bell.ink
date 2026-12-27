// Dr Marcus Bell: skeleton stub. Full dialogue comes later (C3); keep the conditions and tags.

VAR pq_bell_taken = false
VAR bell_pw_given = false

=== start ===
Marcus: Hello. Mind the cables, the laptop's running a survey.
-> hub

=== hub ===
+ {not pq_bell_taken} [Is there anything you need?] -> errand
+ {pq_bell_taken and not bell_pw_given} [I'll need your laptop password for that.] -> password
+ [I'll leave you to it.]
    #exit_conversation
    Marcus: Thanks.
    -> hub

=== errand ===
#set_global:pq_bell_taken:true
~ pq_bell_taken = true
Marcus: Could you bring me my survey stick? It's by the laptop somewhere.
-> hub

=== password ===
#set_global:bell_pw_given:true
~ bell_pw_given = true
#give_item:notes:bell_password_note
Marcus: Here, I've written it down. Don't lose it.
-> hub
