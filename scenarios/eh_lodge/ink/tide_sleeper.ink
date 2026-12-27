// The sleepwalker: a tide event in the lodge (pool "sleeper"; demo test_tide_sleepwalker, scenarios/ink/tide_sleepwalker.ink).
// A nameless extra in striped pyjamas at the edge of the terrace. Never a suspect.
// Speaking calmly works in two steps. Grabbing and shouting both fail and can each be tried once; speaking calmly stays available.
// Waking them sets tide_sleeper_home (they walk home) and completes tide_sleeper_fixed (the server reads it).

VAR tide_sleeper_home = false
VAR woke = false

=== start ===
{tide_sleeper_home or woke: -> gone}
Narrator: Someone in striped pyjamas is out on the terrace, wet to the ankles, staring down at the water.
Sleepwalker: Have to go down. Someone is calling me from down there. #delivery:mumbled, half asleep, flat and far away
-> choices

=== choices ===
* [Grab their arm and pull them back. #kind:help]
    Narrator: They twist free without looking at you, and turn back to the water.
    Sleepwalker: No. Have to go down. #delivery:mumbled, half asleep
    -> choices
* [Shout at them to wake up. #kind:say]
    Narrator: They flinch, and hunch further into themselves.
    Sleepwalker: Shh. Too loud. #delivery:a frightened whisper, still asleep
    -> choices
+ [Speak quietly: "It's cold out here. Let's get you inside." #kind:say]
    -> calm
+ [Leave them be. #kind:leave]
    #exit_conversation
    -> choices

=== calm ===
Narrator: Their shoulders drop a little. They don't look round, but they are listening.
Sleepwalker: Cold. Yes. It is cold. #delivery:slow and sleepy, softer now
-> calm_choices

=== calm_choices ===
+ [Take their hand and lead them back towards the door. #kind:help]
    -> wake
+ [Leave them be. #kind:leave]
    #exit_conversation
    -> calm_choices

=== wake ===
~ woke = true
Narrator: They let you lead them, one slow step at a time. Halfway back they blink and look down at their bare feet.
Sleepwalker: Why am I outside? I was in bed. #delivery:waking up, confused and a little scared
Sleepwalker: I'll go straight back to bed. Thank you. #delivery:shaky but grateful #set_global:tide_sleeper_home:true #complete_task:tide_sleeper_fixed
#exit_conversation
-> home

// Reached on a fresh story once they are awake (start's guard).
=== gone ===
Sleepwalker: I'm going back to bed now. Thank you again. #delivery:tired, grateful
-> home

// Choices only: a reopened chat rests here and shows their last line again.
=== home ===
+ [Goodnight. #kind:leave]
    Sleepwalker: Goodnight. #delivery:sleepy, already drifting off
    #exit_conversation
    -> home

// The lesser creature does not speak.
=== beast ===
Narrator: It doesn't answer.
+ [Back away. #kind:leave]
    Narrator: It watches you go, and does not follow.
    #exit_conversation
    -> beast
