// ca20 BeanBarrow barista, Kofi Mensah (person, cafe). Scratch copy for compile checks.
VAR ca20_cafe_open = false
VAR ca20_ordered = false

=== start ===
{ not ca20_cafe_open:
    Kofi Mensah: We're not open yet, love. Ten minutes. #delivery: friendly, busy setting up
    #exit_conversation
    -> END
}
{ not ca20_ordered:
    Kofi Mensah: Morning! What can I get you? #delivery: warm, unhurried
}
-> hub

=== hub ===
+ {not ca20_ordered} [A flat white, please.]
    Kofi Mensah: Flat white, coming up. Card on the reader when you're ready. #delivery: warm, unhurried
    ++ [Tap the card.]
        ~ ca20_ordered = true
        #give_item:coffee:ca20_flat_white
        Kofi Mensah: There you go. Mind, it's hot. #delivery: warm, handing it over
        -> hub
+ [Which Wi-Fi is yours?]
    Kofi Mensah: Ours is BeanBarrow Guest. You just tap Accept and connect, it never asks for a password. #delivery: helpful, matter of fact
    -> hub
+ [There are two BeanBarrow Guests on my list.]
    Kofi Mensah: Two of them? We've only got the one. Anyone can call a network anything, mind. #delivery: surprised, then thoughtful
    -> hub
+ [That's all, thanks.]
    #exit_conversation
    -> hub
