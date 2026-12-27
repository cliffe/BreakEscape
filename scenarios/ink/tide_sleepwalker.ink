// The sleepwalker: a tide event (demo test_tide_sleepwalker; the lodge quay later).
// A nameless extra in striped pyjamas at the water's edge. Never a suspect.
// Speaking calmly works in two steps. Grabbing or shouting fails, and the player can try again.
// Waking them sets tide_sleeper_home (they walk home) and completes tide_sleeper_fixed (the server reads it).

VAR tide_sleeper_home = false
VAR woke = false
VAR tide_sleeper_cost = false

=== start ===
{tide_sleeper_home or woke: -> gone}
Narrator: Someone in striped pyjamas stands at the edge of the quay, wet to the ankles, staring down at the water.
Sleepwalker: Have to go down. Someone is calling me from down there. #delivery:mumbled, half asleep, flat and far away
-> choices

=== choices ===
+ [Grab their arm and pull them back.]
    Narrator: They twist free without looking at you, and turn back to the water.
    Sleepwalker: No. Have to go down. #delivery:mumbled, half asleep
    -> choices
+ [Shout at them to wake up.]
    Narrator: They flinch, and hunch further into themselves.
    Sleepwalker: Shh. Too loud. #delivery:a frightened whisper, still asleep
    -> choices
+ [Speak quietly: "It's cold out here. Let's get you inside."]
    -> calm
+ [Leave them be.]
    #exit_conversation
    -> choices

=== calm ===
Narrator: Their shoulders drop a little. They don't look round, but they are listening.
Sleepwalker: Cold. Yes. It is cold. #delivery:slow and sleepy, softer now
-> calm_choices

=== calm_choices ===
+ [Take their hand and lead them back towards the door.]
    -> wake
+ [Leave them be.]
    #exit_conversation
    -> calm_choices

=== wake ===
~ woke = true
Narrator: They let you lead them, one slow step at a time. Halfway back they blink and look down at their bare feet.
Sleepwalker: Why am I outside? I was in bed. #delivery:waking up, confused and a little scared
Sleepwalker: I'll go straight home. Thank you. #delivery:shaky but grateful #set_global:tide_sleeper_home:true #complete_task:tide_sleeper_fixed
#exit_conversation
-> home

// Reached on a fresh story once they are awake (start's guard).
=== gone ===
Sleepwalker: I'm going home now. Thank you again. #delivery:tired, grateful
-> home

// Choices only: a reopened chat rests here and shows their last line again.
=== home ===
+ [Goodnight.]
    #exit_conversation
    -> home

// The handler's phone contact (test_tide_sleepwalker).
=== handler ===
{ tide_sleeper_cost:
    Priya Nair: Stay ready. Whatever came out of the water may not be the last of it.
- else:
    Priya Nair: Quiet night so far. Shout if the tide brings anything.
}
+ [Will do.]
    #exit_conversation
    -> handler

// The lesser creature does not speak.
=== beast ===
Narrator: It doesn't answer.
+ [Back away.]
    #exit_conversation
    -> beast
