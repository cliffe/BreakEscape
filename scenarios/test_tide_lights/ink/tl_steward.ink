// T5 tide events, slice 6 (lights fail): the steward at the desk. He cannot leave it, so he lends the
// corridor key to anyone with a plain reason that solves his problem; a bare demand gets a no, and can be tried again.
// The key is offered while the fuse is going and while it is out, until the lights are back by either fix.
// Globals (declared in the scenario): the server writes tide_lights_cost; the warning timer writes tide_lights_warned;
// the town's fix writes tide_lights_back; the fuse board writes tide_lights_reset; tl_key_given is set here.
// tl_said (ink only) is the lights state he last spoke to. The hub says the line for a new state once, so a
// talk after a change (also a reopen or a reload, which re-enter the hub) hears it, and a return to the hub
// from a choice does not repeat it. No goodbye line: the line a reopen shows again is the last state line.
VAR tide_lights_warned = false
VAR tide_lights_cost = false
VAR tide_lights_back = false
VAR tide_lights_reset = false
VAR tl_key_given = false
VAR tl_said = 0

// 0 normal, 1 fuse going, 2 fuse blown, 3 the town fixed it, 4 the player reset it
=== function lights_state() ===
{
- tide_lights_reset:
    ~ return 4
- tide_lights_back:
    ~ return 3
- tide_lights_cost:
    ~ return 2
- tide_lights_warned:
    ~ return 1
}
~ return 0

=== start ===
{ lights_state() == 0:
    Steward: Evening. Shout if you need anything.
}
-> hub

=== hub ===
{ lights_state() != tl_said:
    ~ tl_said = lights_state()
    { tl_said:
    - 1: Steward: I can't leave the desk, and that fuse won't last much longer.
    - 2: Steward: That's the fuse gone. The town will send someone, but it could be a while.
    - 3: Steward: There we are. Back on at last.
    - 4: Steward: The lights are holding now.
    }
}
{ tide_lights_warned && not tide_lights_reset && not tide_lights_back && not tl_key_given:
  + [I can reset it for you. Where's the board?]
      -> offer
  + [Give me your keys.]
      -> demand
}
{ tl_key_given && not tide_lights_reset && not tide_lights_back:
  + [Where's the board again?]
      Steward: Staff corridor, east door. You've got the key.
      -> hub
}
+ [Leave] #exit_conversation
    -> hub

=== offer ===
~ tl_key_given = true
Steward: Would you? Staff corridor, east door. Here's the key. #give_item:key
-> hub

=== demand ===
Steward: I don't hand my keys to guests without a good reason.
-> hub
