// Fixture for test/js/phone-chat-form-return-globals.test.mjs: a call that resets a desk's
// result, opens the helpdesk form and rests on a choice, then reads the result (the shape of
// eh_lodge's vish reset_claim / reset_verdict).
VAR helpdesk_lodge_desk_result = ""
VAR other_flag = false

=== start ===
Lodge office.
-> reset_claim

=== reset_claim ===
~ helpdesk_lodge_desk_result = ""
Fill in the form for me. # helpdesk_request:lodge_desk
* [That's everything.] -> reset_verdict

=== reset_verdict ===
{
- helpdesk_lodge_desk_result == "granted": Reset done. Check your mail.
- helpdesk_lodge_desk_result == "refused": That doesn't match our records.
- else: Ring back when you have them.
}
-> END
