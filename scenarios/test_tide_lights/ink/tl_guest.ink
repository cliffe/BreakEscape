// T5 tide events, slice 6 (lights fail): a guest in the hall, an extra with one line for the lights on and
// one for the dark. tl_guest_said (ink only) is the line she last said, so each is said once per change and a
// reopen or reload after a change hears the new one (the hub is re-entered, as tl_steward.ink explains).
VAR tide_lights_cost = false
VAR tide_lights_back = false
VAR tide_lights_reset = false
VAR tl_guest_said = 0

=== start ===
-> hub

// 1 the lights-on line, 2 the dark line, 3 the lights back after the dark
=== hub ===
{ tide_lights_cost && not tide_lights_back && not tide_lights_reset:
    { tl_guest_said != 2:
        ~ tl_guest_said = 2
        Guest: Well, this is cosy. I can't see my own hands.
    }
- else:
    { tl_guest_said == 0:
        ~ tl_guest_said = 1
        Guest: Evening. Is it me, or can you hear the river under the floor?
    }
    { tl_guest_said == 2:
        ~ tl_guest_said = 3
        Guest: That's better. I'd started counting the creaks.
    }
}
+ [Leave] #exit_conversation
    -> hub
