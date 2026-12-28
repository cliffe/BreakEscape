// Abena Asante, staff. Heard-of techniques test: one line names a technique, and one question
// is offered only while the player holds the Tailgating card.
VAR has_tailgating = false

=== start ===
Abena Asante: Evening. Mind the store door, it sticks.
-> hub

=== hub ===
+ [Seen anything odd tonight?]
    -> odd
+ {has_tailgating} [Could someone follow you through a locked door?]
    -> follow
+ [I'll let you get on.] #exit_conversation
    Abena Asante: Right you are.
    -> hub

=== odd ===
Abena Asante: A lad got in right behind Sam. No card, he just walked through after. Tailgating, that is. #heard:tailgate
-> hub

=== follow ===
Abena Asante: Easily. If your hands are full, I'll hold it for you. Most of us would.
-> hub
