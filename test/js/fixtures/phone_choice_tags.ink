// Fixture: a tagged phone menu for test/js/phone-chat-choice-tags.test.mjs.
// `gate` is a global that flips under the open or saved thread and adds a choice.
VAR gate = false

=== hub ===
+ {gate} [Gated. #kind:show]
    -> hub
+ [Question. #kind:ask]
    -> hub
+ [Plain.]
    -> hub
+ [Bye. #kind:leave]
    -> DONE
