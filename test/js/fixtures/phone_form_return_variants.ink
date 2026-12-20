// Fixture for test/js/phone-chat-form-return-globals.test.mjs: shapes the replay rule must judge
// beyond the plain vish call (R1 M1, M2, M3 and the home-knot fallback).
VAR helpdesk_lodge_desk_result = ""
VAR other_flag = false
VAR silent_flag = false
VAR door_locked = true
VAR hf_mark = ""

-> END

// M1: the knot prints a line that depends on another global between the reset and the form
=== status_claim ===
~ helpdesk_lodge_desk_result = ""
Status {other_flag}.
Fill in the form for me. # helpdesk_request:lodge_desk
* [That's everything.] -> verdict

// M2: a silent derived write after the reset (no visible output depends on other_flag)
=== silent_claim ===
~ helpdesk_lodge_desk_result = ""
~ silent_flag = other_flag
Fill in the form for me. # helpdesk_request:lodge_desk
* [That's everything.] -> verdict

=== verdict ===
{
- helpdesk_lodge_desk_result == "granted": Reset done. Check your mail.
- helpdesk_lodge_desk_result == "refused": That doesn't match our records.
- else: Ring back when you have them.
}
-> END

// M3: a genuine write that puts a global back to its saved value
=== door_desk ===
{ not door_locked:
    Someone's opened it. I'll lock it again.
    ~ door_locked = true
}
Anything else?
* [Bye.] -> END

// Home-knot fallback: the home knot's assignment is a fresh open's, not a replay
=== hf_home ===
~ hf_mark = "home"
{ other_flag: The flag is up now. }
-> hf_menu

=== hf_menu ===
Menu.
* [Leave.] -> END
