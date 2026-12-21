// test_chat_close, person NPC sentry (chat-close cluster, line 84): restartOnRetalk false, one-shot.
// Pick the choice, then close the chat (Esc or X) or reload before her closing line is read; the story is
// saved before the tag line. Talking to her again runs the spent tags and then CLOSES the chat,
// instead of showing "(End of conversation)".
=== start ===
Sentry: Halt. State your business.
+ [Just passing through.]
    Sentry: Then pass. Mind the step.
    #exit_conversation
    -> DONE
