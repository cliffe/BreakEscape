// ca20 BeanBarrow barista, Kofi Mensah (person, cafe). Scratch copy for compile checks.
VAR ca20_cafe_open = false
VAR ca20_ordered = false
VAR ca20_laptop_pick = "" // Synced scenario global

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

=== laptop_open ===
// The player walked away from the open laptop (workstation_owner_left). Both answers are real.
// Asked once: a second entry (a stale jump into an open chat) skips the question.
{ ca20_laptop_pick != "":
    -> order_prompt
}
Kofi Mensah: That your laptop over on your table, love? The screen's still lit. #delivery: friendly, a quick heads-up across the counter
+ [Lock the screen before I queue.]
    ~ ca20_laptop_pick = "take_it"
    #set_global:player_laptop_screen_locked:true
    Kofi Mensah: Sensible. Queue's this way. #delivery: easy, approving
    -> order_prompt
+ [It's two minutes. Leave it.]
    ~ ca20_laptop_pick = "leave_it"
    Kofi Mensah: Your call. Queue's this way. #delivery: easy, a little doubtful
    -> order_prompt

=== order_prompt ===
// The player stepped to the counter, so the counter takes an order. Already ordered: just close.
{ not ca20_ordered:
    Kofi Mensah: Right, what can I get you? #delivery: warm, unhurried
    -> hub
}
#exit_conversation
-> END
