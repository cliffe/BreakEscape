// test_ko_calls, phone
=== start ===
I am the phone contact.
+ [Goodbye.]
    Goodbye.
    #exit_conversation
    -> DONE

=== phone_call ===
This is the PHONE-CHAT call.
The phone lever set it off.
+ [Understood.]
    That is the end of the PHONE-CHAT call.
    #exit_conversation
    -> DONE
