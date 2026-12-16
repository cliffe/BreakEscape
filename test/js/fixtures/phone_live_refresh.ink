// Fixture: shapes a phone thread can rest on when a synced global flips under it
// (test/js/phone-chat-live-global-refresh.test.mjs). `gate` stands for ready_to_extract.
VAR gate = false
VAR counter = 0

=== hub ===
+ {gate} [Exit]
    #complete_task:left
    -> DONE
+ [Topic]
    -> topic
+ [Stay]
    -> hub

=== topic ===
Topic line.
+ {gate} [Bonus]
    -> hub
+ [Back]
    -> hub

=== nested ===
Nested intro.
* [Ask]
    Answer.
    - (g)
    + {gate} [Extra after gather]
        -> hub
    + [Done]
        -> hub

=== counted ===
~ counter++
+ {gate} [Cexit]
    -> DONE
+ [Cstay]
    -> counted

=== readout ===
{gate: Ready now! #complete_task:ready}
+ {gate} [Rexit]
    -> DONE
+ [Rstay]
    -> readout

=== guarded ===
{gate: -> hub}
Guarded text.
+ [G1]
    -> hub

=== samegate ===
+ {gate} [Okay]
    -> hub
+ {not gate} [Okay]
    -> topic
