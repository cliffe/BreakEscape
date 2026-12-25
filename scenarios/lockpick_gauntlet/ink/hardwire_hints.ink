// Pinfold Locks: Hardwire's shared hint hub.
// Included by hardwire.ink (in person) and hardwire_phone.ink (phone), so
// both give the same help. Stages follow what is still locked; each gives a
// nudge first and the full recipe only if the player asks for it.
// Phone lines stay at 25 words or fewer.

VAR opening_done = false
VAR workshop_open = false
VAR office_open = false
VAR store_tried = false
VAR store_key_held = false
VAR store_open = false
VAR record_secured = false
VAR half_pick_recovered = false
VAR grace_warned = false
VAR hardwire_ko = false
VAR job_done = false
VAR pick_set_taken = false
VAR cabinet_found = false

// Local to each story (not a scenario global): the player has asked where
// the store key is.
VAR key_place_known = false
// Local: the knock-out line has been said once.
VAR ko_said = false

=== hub ===
{
- hardwire_ko and not ko_said and not job_done:
    ~ ko_said = true
    Hardwire: You knocked me flat. We'll talk about that later. I'll still help.
- hub > 1:
    {
    - job_done:
        Hardwire: Still here. Go home when you're ready.
    - record_secured:
        Hardwire: Record's in your bag. Say when you're done.
    - else:
        Hardwire: Go on.
    }
}
+ {not record_secured} [What now?]
    -> next_step
+ {store_tried and (key_place_known or cabinet_found) and not store_key_held and not job_done} [How do I open the key cabinet?]
    -> stage_cabinet
+ {not job_done} [What do we know about the break-in?]
    -> what_we_know
+ {record_secured and not job_done} [Got the hospital record.]
    -> wrap_up
+ [That's all for now.]
    #exit_conversation
    {job_done:
        Hardwire: Night, then. Good work.
    - else:
        Hardwire: Shout if you get stuck.
    }
    -> hub

// ------------------------------------------------------------------
// Which stage the player is on, by what is still locked.
// ------------------------------------------------------------------
=== next_step ===
{
- record_secured:
    -> wrap_up
- store_open:
    -> stage_records
- store_key_held:
    Hardwire: You've got the key. The store door's in the workshop.
    -> hub
- workshop_open and office_open:
    -> stage_store
- workshop_open:
    -> stage_office
- office_open:
    -> stage_workshop_after_office
- else:
    -> stage_workshop
}

// Nothing open yet: the practice board and the workshop door share a recipe.
=== stage_workshop ===
{pick_set_taken:
    Hardwire: Workshop door first. Four pins, and the lock shows you which one's binding.
- else:
    Hardwire: Pick set's on the counter. Take that, then the workshop door. Four pins, and the lock shows you which one's binding.
}
+ [Talk me through it.]
    Hardwire: Tap tension first. Lift the pin glowing yellow. Let go when it goes green. Then the next.
    Hardwire: The practice board next to the pick set works the same, with fewer pins.
    -> hub
+ [I'll give it a go.]
    Hardwire: On you go.
    -> hub

// Office first, workshop still shut.
=== stage_workshop_after_office ===
Hardwire: Workshop door next. Same as the office, one pin fewer.
+ [Remind me how.]
    Hardwire: Tap tension first. Lift the pin glowing yellow. Let go when it goes green. Then the next.
    -> hub
+ [Got it.]
    -> hub

// Workshop open, office still shut.
=== stage_office ===
{store_tried:
    Hardwire: The store needs its key. Meanwhile, the office door: one more pin.
- else:
    Hardwire: Office door, north of the counter. Same again, one more pin.
}
+ [It keeps dropping back.]
    Hardwire: Lift only the yellow one, and let go the moment it goes green. If it goes red, ease off the tension and start again.
    -> hub
+ [Fair enough.]
    -> hub

// Both doors open, no key yet: point at the key, then the cabinet.
=== stage_store ===
{key_place_known or cabinet_found: -> stage_cabinet}
{store_tried:
    Hardwire: That store lock won't pick. Its key's somewhere in the shop.
- else:
    Hardwire: Store door's at the back of the workshop. Have a look at it.
}
+ {store_tried} [Where would its key be?]
    ~ key_place_known = true
    Hardwire: Owner's office, north of the counter. Key cabinets are cheap locks.
    -> stage_cabinet
+ {store_tried} [I'll find it.]
    Hardwire: Good.
    -> hub
+ {not store_tried} [I'll have a look.]
    -> hub

=== stage_cabinet ===
{store_key_held:
    Hardwire: You've got the key already. The store door's in the workshop.
    -> hub
}
Hardwire: Key cabinet's on the wall. That one's all yours, no yellow.
+ [How do I find it?]
    Hardwire: Tension on. Lift a pin a little and let go. If it drops, try another. The one that stays up is binding.
    Hardwire: Set it, then go round again. A pin can show green and still drop. If it does, it wasn't its turn.
    -> hub
+ [Leave it with me.]
    Hardwire: Take your time with it.
    -> hub

// In the store, record not taken.
=== stage_records ===
Hardwire: Records cabinet. Same as the key cabinet, one more pin.
+ [Walk me through it again.]
    Hardwire: Tension on. Lift a pin a little and let go. The one that stays up is binding. Set it, then go round again.
    Hardwire: If a pin goes red you've pushed it too far. Let off the tension and start again.
    -> hub
+ [I've got this.]
    Hardwire: Last one. Then we're done.
    -> hub

// ------------------------------------------------------------------
// What we know. Points at the letter until the player has read it.
// ------------------------------------------------------------------
=== what_we_know ===
Hardwire: Front door forced. Workshop latch picked, and it locked itself behind them. They failed on the store lock and ran.
{
- grace_warned:
    Hardwire: That letter was the real plan. Records left at the counter, collected at seven, nobody the wiser.
- else:
    Hardwire: There was post on the mat. Have a look.
}
{half_pick_recovered:
    Hardwire: That half a pick goes to the lab. We'll find out where it came from.
}
-> hub

// ------------------------------------------------------------------
// The end of the job. Opened on the phone once the record is taken;
// also reached from the hub. The player's own choice ends the job.
// ------------------------------------------------------------------
=== wrap_up ===
{job_done:
    Hardwire: We're done here. Nothing more to do tonight.
    -> hub
}
Hardwire: That's the hospital file. Anything else to check, do it now. Once you say so, I'm calling it in.
+ [That's everything. We're done. #ending_check]
    -> sign_off
+ [Not yet. Give me a minute.]
    Hardwire: Fine. Say when.
    -> hub

// The goodbye ends the job, not the line before it: the credits open as soon
// as job_done is set, so the player reads the line and taps first. A player
// who closes the chat here finds the same line and reply on reopening it; if
// that place is lost, the hub's record choice leads back here.
=== sign_off ===
Hardwire: Good. You found every binding pin yourself on the last two.
+ [Thanks. Night, Hardwire.]
    // report_in's onComplete sets job_done, which starts the credits.
    #complete_task:report_in
    #exit_conversation
    -> DONE
