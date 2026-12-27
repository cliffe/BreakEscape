// Housekeeper: never a suspect, never hostile. Landing patrol.
// One plain answer per room, the same words in every deal, never a mark.
// Lends master_key (her itemsHeld) for a pretext that matches what she already knows: Lorna tells every
// guest at check-in that room 12's bolt sticks and the housekeeper has the master (v_lorna_bolt_told).
// Wrong pretexts get a natural no and can be tried again.

VAR v_lorna_bolt_told = false

VAR hk_met = false
VAR hk_key_lent = false
VAR hk_rooms_n = 0

=== start ===
{ hk_met: -> hub }
~ hk_met = true
Housekeeper: Mind the trolley, love. Last round of the night and my knees know it.
-> hub

=== hub ===
+ [I've a question about one of the rooms.] -> rooms
+ {not hk_key_lent} [Could I borrow your master key?] -> key_ask
+ {hk_key_lent} [About your key...] -> key_again
+ [I'll let you get on.]
    #exit_conversation
    Housekeeper: Right you are.
    -> hub

=== rooms ===
Housekeeper: Which one?
+ [Fifteen.]
    Housekeeper: Fifteen's the tour lady. Folders and lists, a label on everything. Tidiest room I've had all year.
    -> rooms_done
+ [Sixteen.]
    Housekeeper: Sixteen's the photographer. Camera bags all over the bed, so the bed doesn't get made. His choice.
    -> rooms_done
+ [Seventeen.]
    Housekeeper: Seventeen's the scientist. Little jars on every surface, and a note saying not to touch them. I don't.
    -> rooms_done
+ [Eighteen.]
    Housekeeper: Eighteen's Mr Thwaite. Same room for twenty years. Smells of bait, and he folds his own towels.
    -> rooms_done
+ [The staff room.]
    Housekeeper: Lorna's room, behind the laundry. Kettle, sofa, and a desk I'm not allowed to tidy.
    -> rooms_done
+ [Never mind.] -> hub

= rooms_done
~ hk_rooms_n += 1
-> hub

=== key_ask ===
Housekeeper: The master? What for?
+ {v_lorna_bolt_told} [The bolt on twelve's jammed. Lorna said you'd have the master.]
    -> key_lend
+ [I'm from head office, checking the locks.]
    Housekeeper: Head office hasn't been up these stairs in ten years. Nice try, love.
    -> hub
+ [I'm a friend of the guest in fifteen. She asked me to fetch something.]
    Housekeeper: Then she can come and ask me herself. I don't let people into other people's rooms.
    -> hub
+ [I just want a look round.]
    Housekeeper: Don't we all. No.
    -> hub
+ [Never mind.] -> hub

=== key_lend ===
Housekeeper: Twelve? It sticks, I know. Lorna's had the locksmith booked a fortnight.
~ hk_key_lent = true
#give_item:key:master_key
Housekeeper: Here. Bring it back to the trolley when you're done, and don't lose it, it's the only one.
-> hub

=== key_again ===
Housekeeper: You've got it, love. Leave it on the trolley when you're finished.
-> hub
