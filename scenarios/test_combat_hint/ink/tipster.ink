// First-hit-closes-the-phone probe (20 Dec 2026, m09 PX postmerge238). A text thread from a tipster
// is open on the phone. The first choice turns the ambusher hostile while the thread is still open
// (the m09 "Grab his arm" case): his first hit must close the phone with "You're under attack!".
// Reopen the phone during the fight and the next hit leaves it open ("You're being hit!").
=== start ===
# speaker:npc
Tipster: The ambusher is in the room with you. Say the word and I will wind him up.
-> hub

=== hub ===
+ [Wind him up.]
    # speaker:npc
    # hostile:ambusher
    Tipster: He is coming for you.
    -> hub
+ [Nothing yet.]
    # speaker:npc
    Tipster: Sure. I am here.
    -> hub
