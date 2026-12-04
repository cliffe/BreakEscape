// Lodge spike S0d test phone contact: rings on load (timedConversation), keeps a thread.
VAR test_briefed = false

=== start ===
Quiet on the quay. Ask if you need anything.
+ [Anything to report?] -> report
+ [That is all.] #exit_conversation
    -> DONE

=== report ===
Nothing yet. The foyer door is north of you.
-> start

=== brief_call ===
// lint: call-knot
You are on the quay. The foyer is through the door to the north. #set_global:test_briefed:true
~ test_briefed = true
#exit_conversation
-> DONE
