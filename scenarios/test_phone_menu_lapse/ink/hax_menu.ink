// test_phone_menu_lapse: a choices-only menu left open lapses when a newer text from the contact arrives.
// field_guides prints nothing of its own, so it lapses back to the hub. ask_plan prints a line first,
// so its menu stays. pinned_menu is tagged keep_open, so it stays too. The wrap-up choice carries
// #ending_check so the live proof can hold a text while the end-of-mission question is open.
VAR asked = false

=== hub ===
+ [Open the field guide menu.]
    -> field_guides
+ [Ask about the plan.]
    -> ask_plan
+ [Open the pinned menu.]
    -> pinned_menu
+ [Nothing right now.]
    Copy. Stay sharp.
    #exit_conversation
    -> DONE

=== field_guides ===
+ [The lock guide.]
    Lock guide sent.
    -> hub
+ [The network guide.]
    Network guide sent.
    -> hub
+ [Send the wrap-up. #ending_check]
    Wrap-up sent.
    -> hub
+ [Not now.]
    -> hub

=== ask_plan ===
~ asked = true
Here is the plan: in, out, no noise.
+ [Understood.]
    -> hub
+ [Say that again.]
    -> ask_plan

=== pinned_menu ===
# keep_open
+ [Take the pinned option.]
    Pinned option taken.
    -> hub
+ [Back.]
    -> hub

// Reached by the tests only: a reasoned keep_open on a knot, and a keep_open on a stitch.
=== reasoned_menu ===
# keep_open: the offer must be answered
+ [Take the reasoned option.]
    -> hub
+ [Back.]
    -> hub

=== stitched_menu ===
-> options

= options
# keep_open
+ [Take the stitch option.]
    -> hub
+ [Back.]
    -> hub
