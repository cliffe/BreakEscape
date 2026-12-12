// Watcher stands by the form desk. The station opens from the object; this NPC only completes
// the task when ex_prefill_done turns true.

=== start ===
Watcher: The draft on the desk is half filled in already. Take out anything we do not know.
-> hub

=== hub ===
+ [That is all, thanks] #exit_conversation
    Watcher: Good luck.
    -> DONE
