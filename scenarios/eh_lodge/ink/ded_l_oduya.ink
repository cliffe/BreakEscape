// L2 stand-in: dialogue is slice L3, which replaces this file. The grant tags below exist only so the validator sees the
// routes declared in social.intelFacts (DL18) and counts the opening ones (DL8).
=== start ===
(Placeholder.)
-> l2_routes

=== l2_routes ===
Stand-in. #grant_fact:lodge_oduya_online
Stand-in. #grant_fact:lodge_hargreaves_have_1
-> END

=== l2_accuse ===
// never diverted to (L3 writes the real, reachable confirm): DL12 reads the delivery tags from the source
+ [Not yet]
    -> END
+ [Say it]
    Stand-in. #verdict:accuse
    -> END

=== l2_trust ===
// never diverted to (L3 writes the real, reachable confirm): DL12 reads the delivery tags from the source
+ [Not yet]
    -> END
+ [Vouch]
    Stand-in. #verdict:trust
    -> END
