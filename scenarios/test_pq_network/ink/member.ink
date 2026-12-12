// Test fixture: a member whose key card can be read up close in conversation.
// KEEP the # clone_keycard tag: it is what the RFID cloner reads (chat-helpers.js).
VAR met = false
VAR looked = false

=== start ===
{ met: -> hub }
~ met = true
Evening. Anything I can help with?
-> hub

=== hub ===
+ { not looked } [Mind if I have a look at your member card?]
    ~ looked = true
    Of course, go on.
    # clone_keycard:member_card
    -> hub
+ { looked } [Can I take another look at that card?]
    Help yourself.
    # clone_keycard:member_card
    -> hub
+ [Just passing, thanks.]
    No bother.
    #exit_conversation
    -> hub
