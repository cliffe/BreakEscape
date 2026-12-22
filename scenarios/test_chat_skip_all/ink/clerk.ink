// test_chat_skip_all, person NPC clerk: Skip all (the button beside Skip, or Shift+Space).
// Every reply runs several lines so one press has something to skip. Tags sit on skipped lines
// (they must still run, in order), one reply hands over an item halfway (the skip stops on that
// line), and one reply ends the conversation (the skip runs to its last line, then the end).
VAR skip_a = 0
VAR skip_b = 0
VAR skip_c = false
VAR skip_key_given = false

=== start ===
# speaker:npc
Morning. This is the records office.
Narrator: The clerk pushes a stack of folders to one side.
#set_global:skip_a:1
# speaker:npc
This reply runs to several lines, so Skip all has something to skip.
#set_global:skip_b:2
# speaker:npc
Each of these lines sets a global as it goes by.
# speaker:npc
Pick something below.
-> hub

=== hub ===
+ {not skip_key_given} [Can I have the archive key?]
    -> give
+ [Tell me the long story.]
    -> story
+ [That's all.] #exit_conversation
    # speaker:npc
    Right you are.
    -> hub

=== give ===
~ skip_key_given = true
# speaker:npc
The archive key. Right.
# speaker:npc
It lives in the top drawer, under the stamps.
#give_item:notes:skip_archive_key
# speaker:npc
Here it is.
# speaker:npc
Lock up when you're done.
# speaker:npc
And don't lose it.
-> hub

=== story ===
# speaker:npc
It started on a Tuesday.
# speaker:npc
The scanner jammed.
# speaker:npc
Then the coffee machine went.
#set_global:skip_c:true
# speaker:npc
Then the lights. That's the story.
-> END
