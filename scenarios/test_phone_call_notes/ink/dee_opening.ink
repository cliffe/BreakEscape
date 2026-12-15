// test_phone_call_notes, contact agent_dee (A1 R2 M1): a voiced contact whose preloaded opening has a
// #delivery: note. The phone preloads it on pickup; if the player reloads before opening the thread,
// the note must survive (the message's deliveryTags) so the first open still speaks it with the note.
=== start ===
Dee here, pick up. #delivery: breathless, glancing behind her
I only have a minute.
+ [Go on.]
    Good. Listen.
    #exit_conversation
    -> DONE

// E0 probe (m09): a batch whose first line carries a tag, then spoken lines, then a choice whose body carries a tag
=== probe_batch ===
Agent Dee: First line, tag at call start. #set_global:probe_ink:true
Agent Dee: Second line.
Agent Dee: Third line.
Agent Dee: Fourth line.
+ [Choose.]
    #set_global:probe_choice:true
    Agent Dee: Chosen.
    #exit_conversation
    -> DONE
