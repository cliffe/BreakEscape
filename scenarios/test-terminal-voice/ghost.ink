// ================================================
// test-terminal-voice: Ghost (terminal phone with a voice)
// Tests: a terminal-theme contact with a voice + fx speaks its lines beside the typeout;
//        `>` system lines are silent; a choice; skip stops audio.
// ================================================

=== start ===
> DEVICE ACTIVE
You found the channel.
Most people do not look.
-> hub

=== hub ===
+ [Who is this?]
    -> who
+ [What do you want?]
    -> want

=== who ===
> SIGNAL STRENGTH: LOW
Someone who reached a conclusion months ago.
There is nothing further to discuss about it.
+ [I will think about it]
    That is all anyone asks.
    #exit_conversation
    -> hub

=== want ===
The same thing you want.
A clear view of what is happening here.
-> hub
