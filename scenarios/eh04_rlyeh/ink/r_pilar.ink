// Pilar Ocampo: skeleton stub. Wording is rewritten later (C4); keep the conditions and tags.

VAR pilar_asked_bags = false
VAR pilar_asked_locker = false
VAR pilar_ring_given = false
VAR pilar_key_given = false

=== start ===
Pilar: Brig's empty. Keep it that way if you can.
-> hub

=== hub ===
+ {not pilar_asked_bags} [Who keeps the crew's kit bags?] -> bags
+ {pilar_asked_bags and not pilar_ring_given} [Can I have the bag keys?] -> ring
+ {not pilar_asked_locker} [What's in the incident locker?] -> locker
+ {pilar_asked_locker and not pilar_key_given} [Can I open the incident locker?] -> key
+ [Thanks.]
    #exit_conversation
    Pilar: Mm-hm.
    -> hub

=== bags ===
#set_global:pilar_asked_bags:true
~ pilar_asked_bags = true
Pilar: The kit bags are locked, and I hold the keys.
-> hub

=== ring ===
#set_global:pilar_ring_given:true
~ pilar_ring_given = true
#give_item:key:bag_key_ring
Pilar: All five are on that ring.
-> hub

=== locker ===
#set_global:pilar_asked_locker:true
~ pilar_asked_locker = true
Pilar: Anything I've taken off the crew this trip.
-> hub

=== key ===
#set_global:pilar_key_given:true
~ pilar_key_given = true
#give_item:key:incident_key
Pilar: There. Put things back where you found them.
-> hub
