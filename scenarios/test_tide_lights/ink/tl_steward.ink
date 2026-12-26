// T5 tide events, slice 6 (lights fail): the steward at the desk. He cannot leave it, so he lends the
// corridor key to anyone with a plain reason that solves his problem; a bare demand gets a no, and can be tried again.
// Globals (declared in the scenario): the server writes tide_lights_cost; the warning timer writes tide_lights_warned;
// the fuse board writes tide_lights_reset; tl_key_given is set here.
VAR tide_lights_warned = false
VAR tide_lights_cost = false
VAR tide_lights_back = false
VAR tide_lights_reset = false
VAR tl_key_given = false

=== start ===
{ tide_lights_reset:
    Steward: Lights are steady again. That was you, wasn't it? Thanks.
    -> hub
}
{ tide_lights_cost && not tide_lights_back:
    Steward: Main fuse has gone. It's the lamps until it's fixed.
    -> hub
}
{ tide_lights_warned && not tide_lights_cost:
    Steward: Hear that? The main fuse is going, and I can't leave the desk.
    -> hub
}
Steward: Evening. Shout if you need anything.
-> hub

=== hub ===
{ tide_lights_warned && not tide_lights_cost && not tide_lights_reset && not tl_key_given:
  + [I can reset it for you. Where's the board?]
      -> offer
  + [Give me your keys.]
      -> demand
}
{ tl_key_given && not tide_lights_reset && not tide_lights_cost:
  + [Where's the board again?]
      Steward: Staff corridor, east door. You've got the key.
      -> hub
}
+ [Leave] #exit_conversation
    Steward: Right you are.
    -> hub

=== offer ===
~ tl_key_given = true
Steward: Would you? Staff corridor, east door. Here's the key. #give_item:key
-> hub

=== demand ===
Steward: I don't hand my keys to guests. What's it for?
-> hub
