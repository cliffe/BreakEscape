// test_show_item, person NPC clerk: #show_item:<item> shows that item's icon over the conversation for a
// moment. One line names a held item by its id (the casebook below), one names an image in assets/objects.
=== start ===
Clerk: Evening. Ask me anything.
-> hub

=== hub ===
+ [Where should I write this down?]
    Clerk: In your casebook. It's in your bag. #show_item:test_casebook
    -> hub
+ [Got a key for the back door?]
    Clerk: There's one in the drawer. Help yourself. #show_item:key
    -> hub
+ [I'll be off.]
    Clerk: Mind the step.
    #exit_conversation
    -> start
