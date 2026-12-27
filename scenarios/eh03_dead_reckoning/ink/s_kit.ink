// Kit Barlow, bosun. Keep the conditions and tags on the key choice.

VAR kit_asked_cabins = false
VAR kit_key_given = false
VAR kit_picks_told = false
VAR kit_left = false

=== start ===
Kit: All right? Kit Barlow, bosun. I'm meant to be checking the lashings before the weather turns.
-> hub

=== hub ===
{ kit_left:
    ~ kit_left = false
    Kit: Back again?
}
+ {not kit_asked_cabins} [Do you keep an eye on the cabins?] -> cabins
+ {kit_asked_cabins and not kit_key_given} [Can I read your cabin reports?] -> key
+ {not kit_picks_told} [Have you got any lock picks?]
    ~ kit_picks_told = true
    Kit: My pick set lives in the bosun's locker, over there. Half the deck padlocks are seized with salt, so borrow it if you like. Just put it back after.
    -> hub
+ [The captain says you'll keep anyone I put down.]
    Kit: That's right. You put them down, I'll lock them in and sit on the door.
    -> hub
+ [See you later.]
    #exit_conversation
    ~ kit_left = true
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
