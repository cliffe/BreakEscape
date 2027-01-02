// Test fixture: each choice adds 1 to a counter, which sends that person away. Repeatable.
VAR call_carol_count = 0
VAR call_colin_count = 0
VAR call_hana_count = 0

=== start ===
Who should go to the server room?
-> hub

=== hub ===
+ [Send Carol]
    ~ call_carol_count = call_carol_count + 1
    I'll pass that on.
    -> hub
+ [Send Colin]
    ~ call_colin_count = call_colin_count + 1
    I'll pass that on.
    -> hub
+ [Send Hana]
    ~ call_hana_count = call_hana_count + 1
    I'll pass that on.
    -> hub
+ [Close] #exit_conversation
    -> hub
