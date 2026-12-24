// Pinfold Locks: Hardwire on the player's phone.
// Same hints as in person (shared hub). `wrap_up` is opened by the scenario
// once the hospital record is taken. Phone lines stay at 25 words or fewer.

INCLUDE hardwire_hints.ink

=== start ===
{
- job_done:
    Hardwire: Job's done. Go and get some sleep.
- hardwire_ko:
    Hardwire: You knocked me flat. We'll talk about that later. I'll still help.
- record_secured:
    Hardwire: You've got the record. Tell me when you're done.
- else:
    Hardwire: I'm on the phone if you need a hand.
}
-> hub
