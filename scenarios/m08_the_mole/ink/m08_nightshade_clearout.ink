// ================================================
// Mission 8: The Mole - Nightshade at ATHENA's desk and at his locker (PX lift)
// lobby: the lobby record, if the player talks to him while he waits.
// start: the clear-out at locker 0x47. Sets clearout_outcome ("stopped" / "let");
// closing without a choice counts as "let" (scenario mapping).
// ================================================

VAR clearout_outcome = "" // Synced scenario global

=== start ===
{ clearout_outcome != "": -> after }
Narrator: Nightshade has the holdall down from the top shelf of locker 0x47 and is moving papers from it into his coat.
Agent 0x47 'Nightshade': Agent. Personal things. I'll be a minute.
+ [Put it back, 0x47. (He'll know he's caught.)]
    ~ clearout_outcome = "stopped"
    Agent 0x47 'Nightshade': As you like. #set_global:clearout_outcome:stopped
    Narrator: He puts the papers back in the holdall, zips it and shuts the locker. On the way out he types one line on his phone with his thumb.
    #exit_conversation
    -> after
+ [Say nothing. Let him finish. (The bag goes with him.)]
    ~ clearout_outcome = "let"
    Narrator: He empties the holdall into his coat, leaves it unzipped on the shelf and walks past you with a nod, as if you'd done him a favour. #set_global:clearout_outcome:let
    #exit_conversation
    -> after

=== after ===
Narrator: He has nothing more to say.
+ [Step back.]
    #exit_conversation
    -> after

=== lobby ===
Narrator: Nightshade keeps his eyes on the reception desk and does not answer.
+ [Step back.]
    #exit_conversation
    -> lobby
