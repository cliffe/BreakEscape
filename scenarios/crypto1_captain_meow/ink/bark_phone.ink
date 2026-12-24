// Professor Bark's phone contact (NPC id bark_phone): a text thread, not voiced.
// His three texts are sent by events in the mission file. This file only answers when the
// player writes back. It sets no globals and completes no tasks.

// Synced global, read only.
VAR carrier_found = false

=== start ===
-> hub

=== hub ===
* {not carrier_found} [Where's Captain Meow, Bark?]
    Somewhere safe. She's booked for my advert at nine. Go home.
    -> hub
* {not carrier_found} [Give her back and I'll forget this.]
    I asked nicely. You said no. So I stopped asking.
    -> hub
* {carrier_found} [She's coming home with me.]
    Fine. Don't expect a free sample.
    -> hub
+ [(Close.)] #exit_conversation
    -> hub
