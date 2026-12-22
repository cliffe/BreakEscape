// test_call_toast_hold: HaX's voiced call, then her message thread.
// The call: line two completes a task and line three unlocks one. Neither toast may paint until the call closes.
// The thread: asking for the memo completes a task and gives a note, both held until the thread closes.
VAR memo_sent = false

=== hub ===
+ {not memo_sent} [Send me the memo.]
    ~ memo_sent = true
    Sending it now. #give_item:notes #complete_task:answer_thread
    -> hub
+ [Anything else?]
    Nothing yet.
    -> hub

=== briefing_call ===
I need two minutes of your time.
That is the first check done. #complete_task:hear_call
There is a memo for you to read next. #unlock_task:read_memo
+ [Understood.]
    Good.
    #exit_conversation
    -> hub
