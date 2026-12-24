// Pinfold Locks: Grace Pinfold, the shop's owner, by phone only.
// She is at a trade fair in Birmingham with her keys. Her texts on entering
// the workshop and after the letter come from the scenario's event mappings;
// this file is what the player can ask her. Lines stay at 25 words or fewer.

VAR workshop_open = false
VAR store_tried = false
VAR store_open = false
VAR record_secured = false
VAR letter_read = false
VAR grace_warned = false
VAR job_done = false

VAR answered_store = false
VAR thanked = false

=== start ===
{
- job_done:
    Grace: Hardwire says you're finished. Thank you. I'll be in at ten.
- record_secured:
    Grace: Tell me you've got it.
- else:
    Grace: Grace Pinfold. Hardwire said you'd be in touch. How bad is it?
}
-> hub

=== hub ===
{hub > 1:
    Grace: Anything else?
}
+ {workshop_open and not answered_store and not store_open} [The store's still shut. They didn't get in.]
    ~ answered_store = true
    Grace: Oh, thank God. That lock's the one thing in there I paid proper money for.
    -> hub
+ {store_open and not answered_store} [We're in the store. Nothing looks touched.]
    ~ answered_store = true
    Grace: Good. Then they never got past that door.
    -> hub
+ [What's in the store?]
    Grace: Master-key records. The cuts for every door at St Aldric's. If those are copied, they re-key the lot.
    -> hub
+ [Why can't you come and open up?]
    Grace: I'm at a trade fair in Birmingham, and my keys are in my bag. First train gets in at ten.
    -> hub
+ {store_tried and not store_open} [Is there a spare key to the store?]
    Grace: Key cabinet in my office. I know. A cheap lock guarding the good one.
    -> hub
+ {grace_warned and not thanked} [Thanks for ringing the hospital.]
    ~ thanked = true
    Grace: Thank you for finding that letter. Whoever sent it knew exactly what I keep here.
    -> hub
+ {record_secured} [We've got the hospital record.]
    Grace: Then St Aldric's keeps its locks. Keep it safe till I'm back, please.
    -> hub
+ [I'll keep you posted.]
    #exit_conversation
    Grace: Text me if anything's gone.
    -> hub
