// Kit Barlow, bosun. Keep the conditions and tags on the key choice.

VAR kit_asked_cabins = false
VAR kit_key_given = false
VAR kit_picks_told = false
VAR kit_met = false
// Goodbye said once (GB2 pattern d): 0 nothing; 1 wordless goodbye just said; 2 next visit opens with a return line.
VAR back = 0
// Scenario globals (synced): the captain's first talk, and a card copier in hand (con artist, or found).
VAR cap_range_told = false
VAR s_has_copier = false
VAR kit_card_copied = false

=== start ===
{ kit_met: -> hub }
~ kit_met = true
Kit: All right? Kit Barlow, bosun. I'm meant to be checking the lashings before the weather turns.
-> hub

=== hub ===
{
- back == 2:
    ~ back = 0
    Kit: {&Back again?|Need something?|What can I do for you?}
- back == 1:
    ~ back = 2
}
* {not kit_asked_cabins} [Do you keep an eye on the cabins? #kind:ask] -> cabins
* {kit_asked_cabins and not kit_key_given and cap_range_told} [Can I read your cabin reports? #kind:ask] -> key
+ {kit_asked_cabins and not cap_range_told} [Can I read your cabin reports? #kind:ask]
    Kit: Not without the captain's say-so. Have a word with her first. She's in her cabin.
    -> hub
+ {s_has_copier and not kit_card_copied} [Can I see your key card a second? #kind:trick] -> copy_card
* {not kit_picks_told} [Have you got any lock picks? #kind:ask]
    ~ kit_picks_told = true
    Kit: My pick set lives in the bosun's locker, over there. Half the deck padlocks are seized with salt, so borrow it if you like. Just put it back after.
    -> hub
* [The captain says you'll keep anyone I put down. #kind:say]
    Kit: That's right. You put them down, I'll lock them in and sit on the door.
    -> hub
+ [See you later. #kind:leave]
    ~ back = 2
    #exit_conversation
    Kit: Right you are. Lashings won't check themselves.
    -> hub

=== cabins ===
#set_global:kit_asked_cabins:true
~ kit_asked_cabins = true
Kit: I go through every cabin each morning and write it up. The captain files my reports in her key cabinet.
-> hub

=== key ===
~ kit_key_given = true
#give_item:key:cabinet_key
Kit: Here's my key to her cabinet. Read what you like, then lock it again.
-> hub

// Kits: the card copier's use (con artist, or anyone who found one). Kit's card opens the engine room only.
=== copy_card ===
{ kit_card_copied:
    Kit: You've already copied it. Engine room only, remember.
    -> hub
}
Kit: My card? Sure. It only does the engine room, mind.
#clone_keycard:SHIP-ENG-02
-> hub
