// Fixture for test/js/npc-story-states.test.mjs (MI2 per-NPC person-chat story state).
// One NPC with the shapes the plan's tests need: an unguarded opener that counts
// itself, a hub with once-only choices (a plain reply, a fast tag, a slow tag, a
// two-step shared-global increment, an ending_check reply, a gated choice, a
// read-only global write), a sticky +5 and a once-only -5 on the same shared
// global (two clicks before a settle), a sticky three-line reply and an exit.
VAR influence = 0
VAR opener_count = 0
VAR gate_open = false
VAR imported_flag = 0
VAR clue_heard = false
VAR wrapped = false
VAR met = false
VAR retyped = 0

-> start

=== start ===
~ met = true
~ opener_count = opener_count + 1
Hello, I am the opener.
-> hub

=== hub ===
What now?
* [Thanks for watching.]
    You are welcome.
    -> hub
* [Tell me the clue.]
    The clue is under the mat. #set_global:clue_heard:true
    -> hub
* [Hand it over.]
    Take this widget. #give_item:widget
    -> hub
* [Ethics.]
    ~ influence = influence + 15
    Good point.
    ~ influence = influence + 10
    Then we will get on.
    -> hub
* [Finish up.]
    Wrapping up now. #ending_check #set_global:wrapped:true
    -> hub
* {gate_open} [Gate choice.]
    Gate passed.
    -> hub
* [Touch imported.]
    ~ imported_flag = 1
    Touched.
    -> hub
+ [Nudge.]
    ~ influence = influence + 5
    Nudged.
    -> hub
* [Undo nudge.]
    ~ influence = influence - 5
    Un-nudged.
    -> hub
+ [Three lines.]
    Line one.
    Line two.
    Line three.
    -> hub
+ [Leave.]
    Bye. #exit_conversation
    -> DONE
