// The event's graceNpc: this chat stays open until the player picks a choice.
=== start ===
Bell watcher: I watch the bells. Stay and talk as long as you like.
-> topics

=== topics ===
+ [What happens to the bell while we talk?] -> what
+ [Bye.] -> bye

=== bye ===
Bell watcher: Mind how you go.
-> END

=== what ===
Bell watcher: It waits for us, but not for ever.
-> topics
