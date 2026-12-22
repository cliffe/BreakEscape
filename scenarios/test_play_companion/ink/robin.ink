// Play companion test: one short conversation, enough to leave feedback over.
VAR talked_to_robin = false

=== start ===
{ talked_to_robin:
  Robin: Back again. What can I do for you?
- else:
  Robin: Morning. I need someone to check the store room.
  ~ talked_to_robin = true
  #complete_task:talk_to_robin
}
-> hub

=== hub ===
Robin: Anything else?
+ [Ask how to get in]
  Robin: There is a note on the desk with the keypad number.
  -> hub
+ [Ask what is in there]
  Robin: Spare cables, mostly, and a kettle nobody owns.
  -> hub
+ [Say goodbye]
  Robin: See you later.
  #exit_conversation
  -> hub
