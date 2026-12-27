// Kit Barlow: skeleton stub. Wording is rewritten later; keep the conditions and tags.

VAR kit_asked_cabins = false
VAR kit_key_given = false

=== start ===
Kit: All right? I'm Kit. I look after the deck.
-> hub

=== hub ===
+ {not kit_asked_cabins} [What can you tell me about the cabins?] -> cabins
+ {kit_asked_cabins and not kit_key_given} [Can I see your cabin reports?] -> key
+ [See you later.]
    #exit_conversation
    Kit: Right you are.
    -> hub

=== cabins ===
#set_global:kit_asked_cabins:true
~ kit_asked_cabins = true
Kit: I report on the cabins every morning. The captain files my sheets in her key cabinet.
-> hub

=== key ===
~ kit_key_given = true
#give_item:key:cabinet_key
Kit: Here's a key to that cabinet. Look for yourself.
-> hub
