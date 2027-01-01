=== start ===
-> home

=== home ===
+ [Goodbye.]
    -> DONE

=== call_store_code ===
Tom speaking.
+ [Can you give me the store room code?]
    Not over the phone. Come and see me in the office.
    -> bye
+ [Colin asked me to ring about the store room.]
    Then he can ask me. Or come over to my desk.
    -> bye
+ [Never mind.]
    All right. Bye.
    -> bye

=== bye ===
#exit_conversation
-> DONE
