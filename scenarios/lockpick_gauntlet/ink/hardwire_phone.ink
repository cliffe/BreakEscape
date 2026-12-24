// Pinfold Locks: Hardwire on the player's phone.
// Same hints as in person (shared hub). `wrap_up` is opened by the scenario
// once the hospital record is taken. The knock-out line is said once, from
// the hub, so it shows whenever the knock-out happened. Phone lines stay at
// 25 words or fewer, with no speaker prefix in this file.

INCLUDE hardwire_hints.ink

=== start ===
{
- job_done:
    Job's done. Go and get some sleep.
- hardwire_ko:
    -> hub
- record_secured:
    You've got the record. Tell me when you're done.
- else:
    I'm on the phone if you need a hand.
}
-> hub
