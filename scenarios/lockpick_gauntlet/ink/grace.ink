// Pinfold Locks: Grace Pinfold, the shop's owner, by phone only.
// She is at a trade fair in Birmingham with her keys, and has already asked
// the player to pick their way in. Her texts on entering the workshop and
// after the letter come from the scenario's event mappings; this file is what
// the player can ask her. Lines stay at 25 words or fewer. Phone lines carry
// no speaker prefix: the thread is hers.

VAR workshop_open = false
VAR store_tried = false
VAR store_open = false
VAR store_key_held = false
VAR record_secured = false
VAR letter_read = false
VAR grace_warned = false
VAR job_done = false

VAR answered_store = false
VAR thanked = false
VAR asked = false
VAR offered_more = false

=== start ===
{
- job_done:
    Hardwire says you're finished. Thank you. I'll be in at ten.
- record_secured:
    Tell me you've got it.
- workshop_open:
    // She has already texted about the store: straight to the replies.
    -> hub
- else:
    It's Grace. Are you in yet? How bad is it?
}
-> hub

=== hub ===
// Said once, and only after the player has had an answer.
{asked and not offered_more:
    ~ offered_more = true
    Anything else?
}
+ {store_tried and not answered_store and not store_open} [The store's still shut. They didn't get in.]
    ~ answered_store = true
    ~ asked = true
    Oh, thank God. That lock's the one thing in there I paid proper money for.
    -> hub
+ {store_open and not answered_store} [We're in the store. Nothing looks touched.]
    ~ answered_store = true
    ~ asked = true
    Good. Then they never got past that door.
    -> hub
* [What's in the store?]
    ~ asked = true
    Master-key records. The cuts for every door at St Aldric's. If those are copied, they re-key the lot.
    -> hub
* [Why can't you come and open up?]
    ~ asked = true
    I'm at a trade fair in Birmingham, and my keys are in my bag. First train gets in at ten.
    -> hub
* {store_tried and not store_open and not store_key_held} [Is there a spare key to the store?]
    ~ asked = true
    Key cabinet in my office, on the wall.
    -> hub
+ {grace_warned and not thanked} [Thanks for ringing the hospital.]
    ~ thanked = true
    ~ asked = true
    Thank you for finding that letter. Whoever sent it knew exactly what I keep here.
    -> hub
* {record_secured} [We've got the hospital record.]
    ~ asked = true
    Then St Aldric's keeps its locks. Keep it safe till I'm back, please.
    -> hub
+ [I'll keep you posted.]
    #exit_conversation
    Text me if anything's gone.
    -> hub
