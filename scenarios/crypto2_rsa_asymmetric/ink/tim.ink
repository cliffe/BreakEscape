// Tim, phone contact. Text thread, not voiced.
// His three texts come from the mission file (tmp/handover/pi1/crypto2build/SLICE4A.md), never from here.
// The thread opens on those texts, so start has no line of its own.

VAR c2_m3_closet = false
VAR c2_m4_office = false
VAR c2_curse_broken = false
VAR tim_asked_why = false
VAR tim_asked_slips = false
VAR tim_asked_hooves = false

=== start ===
-> hub

=== hub ===
+ {c2_curse_broken and not tim_asked_hooves} [How are the hooves, Tim?]
    ~ tim_asked_hooves = true
    Narrator: Tim sends a photo of a llama glaring at the camera.
    -> hub
+ {c2_m3_closet and not c2_m4_office and not tim_asked_slips} [Which of these signatures is real?]
    ~ tim_asked_slips = true
    Work it out yourself. I've got all evening.
    -> hub
+ {not c2_curse_broken and not tim_asked_why} [Why curse your own town?]
    ~ tim_asked_why = true
    Twelve years taking the council's minutes, and nobody learned my name. They'll learn it now.
    -> hub
+ [(Close.)]
    #exit_conversation
    -> hub
