VAR se_intel_ps_facilities_lead = false
VAR se_intel_ps_lift_visit = false
VAR nadia_gave_store_code = false

=== start ===
-> home

=== home ===
+ [Are you in today?]
    Yes, until about five.
    -> home
+ [Can you text me the store room code?]
    Not by text, sorry.
    -> home
+ [Talk later.]
    #exit_conversation
    -> home

=== call_store_code ===
Nadia, second floor office.
-> ask

=== ask ===
+ {not se_intel_ps_facilities_lead} [Say who sent you (ask the office computer who runs facilities) #needs:se_intel_ps_facilities_lead]
    -> ask
+ {se_intel_ps_facilities_lead && not se_intel_ps_lift_visit} [Colin Webb asked me to ring.]
    Colin did? Let me check with him first. Bye for now.
    -> bye
+ {se_intel_ps_facilities_lead && se_intel_ps_lift_visit} [Colin asked me to ring. The lift firm's here Friday.]
    Oh, for the lift. Yes, they'll want the store room. It's 4821.
    #add_note:Store room code\|4821, from Nadia.
    #set_global:nadia_gave_store_code:true
    -> bye
+ [I need the store room code.]
    I can't give that out to just anyone. Sorry.
    -> bye
+ [Wrong number, sorry.]
    No problem.
    -> bye

=== bye ===
#exit_conversation
-> DONE
