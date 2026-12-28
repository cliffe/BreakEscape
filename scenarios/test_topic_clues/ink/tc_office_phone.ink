// test_topic_clues: The Office, a handler who is not a suspect. Takes "Report in", the second ending: #report_in
// opens the call on the case file only once every member is unmasked. Same words in every deal until then.
VAR pq_all_revealed = false
VAR pq_report_failed = false
VAR case_call_open = false

=== start ===
This is The Office. Go ahead.
-> hub

=== hub ===
+ {not pq_all_revealed} [Report in] -> report_confirm
+ [Goodbye #kind:leave]
    Right. Bye, then.
    #exit_conversation
    -> END

=== report_confirm ===
Reporting in? Only do it if you think you've unmasked every member.
+ [Yes, report in]
    One moment. #report_in:
    -> report_done
+ [Not yet]
    -> hub

=== report_done ===
{
- pq_report_failed:
    The line dropped. Try me again.
- pq_all_revealed:
    Logged. That's all of them. Make the call from the case file.
- case_call_open:
    The case file is ready when you are.
- else:
    Logged. The case file isn't taking the call yet.
}
-> hub
