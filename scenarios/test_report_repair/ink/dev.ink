VAR kitchen_coffee_spoiled = false
VAR kitchen_coffee_reported = false

=== start ===
# speaker:npc
All right? Shout if anything needs fixing.
-> hub

=== hub ===
+ {kitchen_coffee_spoiled && not kitchen_coffee_reported} [The coffee machine's broken.]
    ~ kitchen_coffee_reported = true
    # speaker:npc
    Right. I'll go and look.
    -> hub
+ {kitchen_coffee_spoiled && kitchen_coffee_reported} [Any luck with the coffee machine?]
    # speaker:npc
    I'm on it. Give me a minute.
    -> hub
+ [Busy today?]
    # speaker:npc
    Not too bad. A tap, a printer, the usual.
    -> hub
+ [See you later.] #exit_conversation
    # speaker:npc
    See you.
    -> hub

=== on_cabinet_picked ===
# speaker:npc
Oi. That's my cabinet. Leave it alone, please.
+ [Sorry.] #exit_conversation
    # speaker:npc
    No harm done. Just ask next time.
    -> hub
