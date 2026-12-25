// Sarah Mensah, night guard: a text contact on the player's phone.
// Her opening text and the three milestone texts live in the scenario (timedMessages
// and her eventMappings). This thread is the hub: what happened, a hint at the first
// stage not done (globals set by her event mappings), and who did it (she names no one).

VAR bb_s1 = false
VAR bb_s2 = false
VAR bb_s3 = false
VAR bb_s4 = false
VAR bb_s5a = false
VAR bb_s5_faint = false
VAR bb_s5 = false
VAR bb_s6 = false
VAR bb_s7 = false
VAR prototype_in_hand = false
VAR prototype_taken = false
VAR bb_out = false
VAR bb_outcome_seen = false
VAR bb_outcome_read = false

-> start

=== start ===
-> hub

=== hub ===
+ {bb_out && not bb_outcome_read} [Any news from the gate?]
    -> outcome_asked
+ {not what_happened} [What happened tonight?]
    -> what_happened
+ [I'm stuck.]
    -> stuck
+ {not who_did_it} [Who could have done this?]
    -> who_did_it
+ [Thanks. I'll keep going.]
    #exit_conversation
    I'll be on the gate.
    -> hub

=== what_happened ===
At 03:26 the alarm on the prototype's case went off in the Director's cabinet.
Two minutes before that, the cabinet key was signed out, and it hasn't come back. I can't even open the cabinet to look.
That server room safe? The log says an admin account changed who it lets in, at 02:16.
The security consultant's a contractor. They carry their own server room key.
And the prototype's tracker moved again at 03:41, just before you got here. I can't see where from the gate.
-> hub

// The player asks for the outcome (hub or "I'm stuck"). If the headline is already in the
// thread, a short reply instead of sending it again.
=== outcome_asked ===
{
- bb_outcome_seen:
    The police have Alex Morgan, like I said.
    -> outcome.ask
- else:
    -> outcome
}

// Opened by her bb_out mapping a moment after the player steps out of the server room, again
// on load while bb_out is set and bb_outcome_read is not (a reload), and once more by the
// bb_outcome_nudge timer if the thread was closed on the first text. The headline is sent
// once (bb_outcome_seen); a reopen shows only the choice under it. It is alone before a
// choice so it is the bubble in view on a short screen. Reaching `more` sets
// bb_outcome_read, which starts the bb_finish_after_outcome timer: it completes the last task
// once this thread has closed.
=== outcome ===
{not bb_outcome_seen:
    ~ bb_outcome_seen = true
    Police stopped that car on the ring road. It was Alex Morgan, the consultant. They've been arrested.
}
-> ask
= ask
+ [Will it hold up?] -> more
= more
~ bb_outcome_read = true
Your lift off the closet safe is Morgan's print, and you got the prototype and the data back before they left. That'll hold up.
The police are going after the buyer next. And none of this lands on me now. Thank you.
+ [Glad it's over.]
    #exit_conversation
    Go and get some sleep.
    -> hub

=== who_did_it ===
I'm not naming anyone. The logs and the prints will tell you, not me.
They cut my server room rounds to hourly. If this lands on me, I'm finished.
-> hub

// The first stage not done, in plan order. bb_s5a only picks the wording at stage 5,
// prototype_in_hand only at stage 8.
=== stuck ===
{
- not bb_s1: -> hint_s1
- not bb_s2: -> hint_s2
- not bb_s3: -> hint_s3
- not bb_s4: -> hint_s4
- not bb_s5 && not bb_s5a && bb_s5_faint: -> hint_s5_faint
- not bb_s5 && not bb_s5a: -> hint_s5_lift
- not bb_s5: -> hint_s5_present
- not bb_s6: -> hint_s6
- not bb_s7: -> hint_s7
- not prototype_taken && prototype_in_hand: -> hint_s8_data
- not prototype_taken: -> hint_s8
- bb_out && not bb_outcome_read: -> outcome_asked
- bb_out: -> hint_out
- else: -> hint_done
}

// Each layer offers one more if the player asks for it, else back to the hub. The two
// choices are written out in every stitch, not in a shared knot with a divert parameter:
// the phone's reopen re-runs the knot that owns the choices with no arguments, which would
// leave the parameter empty (found by reopencheck).

=== hint_s1 ===
Start at the reception desk.
+ [Still stuck.] -> hint_s1_b
+ [Got it.] -> hub
= hint_s1_b
Your kit lifts prints off keyboards.
+ [Still stuck.] -> hint_s1_c
+ [Got it.] -> hub
= hint_s1_c
Dust the reception keyboard, lift the print and hold it to the Main Office door reader.
-> hub

=== hint_s2 ===
Check who the lab door takes. The Team Information sheet says.
+ [Still stuck.] -> hint_s2_b
+ [Got it.] -> hub
= hint_s2_b
One of the researchers was working at a computer in the Main Office.
+ [Still stuck.] -> hint_s2_c
+ [Got it.] -> hub
= hint_s2_c
Dust the Lab Computer, match the print to a card, and present it at the lab door.
-> hub

=== hint_s3 ===
There's a spare key for the Director's Office in the Main Office.
+ [Still stuck.] -> hint_s3_b
+ [Got it.] -> hub
= hint_s3_b
It's on a plain ring, tagged for her office door.
+ [Still stuck.] -> hint_s3_c
+ [Got it.] -> hub
= hint_s3_c
Use the Director's Office Key on her door. Or pick the lock.
-> hub

=== hint_s4 ===
The Director keeps an emergency card in her office.
+ [Still stuck.] -> hint_s4_b
+ [Got it.] -> hub
= hint_s4_b
Your kit works on keypads too. Worn keys show which digits a code uses.
+ [Still stuck.] -> hint_s4_c
+ [Got it.] -> hub
= hint_s4_c
The two worn digits that aren't on the card go in the gaps. There are two ways round, so try both.
-> hub

=== hint_s5_lift ===
Read the note in the closet. That safe only takes one person's print.
+ [Still stuck.] -> hint_s5_lift_b
+ [Got it.] -> hub
= hint_s5_lift_b
Readers keep grease from the last finger on the glass.
+ [Still stuck.] -> hint_s5_lift_c
+ [Got it.] -> hub
= hint_s5_lift_c
Dust the safe's sensor glass. If the safe calls it a partial read, dust again for a cleaner one.
-> hub

// A lift off the closet safe's glass below what the safe takes (bb_s5_faint). The dusting
// panel can call such a lift Good, so say plainly that it needs another go.
=== hint_s5_faint ===
That lift off the safe's glass isn't clean enough to open it, even if your kit calls it Good.
+ [Still stuck.] -> hint_s5_faint_b
+ [Got it.] -> hub
= hint_s5_faint_b
Dust the glass again, gently, and lift as soon as the ridges are sharp. A Good rating isn't always enough for that safe.
-> hub

=== hint_s5_present ===
That's a clean lift. Take it back to the safe.
+ [Still stuck.] -> hint_s5_present_b
+ [Got it.] -> hub
= hint_s5_present_b
Use the safe. If your kit opens instead, choose Use normally.
+ [Still stuck.] -> hint_s5_present_c
+ [Got it.] -> hub
= hint_s5_present_c
Then present the print you lifted from the sensor glass.
-> hub

=== hint_s6 ===
Somebody locked the Director's cabinet key away.
+ [Still stuck.] -> hint_s6_b
+ [Got it.] -> hub
= hint_s6_b
It was in the wall safe you opened.
+ [Still stuck.] -> hint_s6_c
+ [Got it.] -> hub
= hint_s6_c
Use the Cabinet Key on the cabinet in the Director's Office.
-> hub

=== hint_s7 ===
The Security Tablet says where the spare server room key is kept.
+ [Still stuck.] -> hint_s7_b
+ [Got it.] -> hub
= hint_s7_b
It's in the Director's cabinet.
+ [Still stuck.] -> hint_s7_c
+ [Got it.] -> hub
= hint_s7_c
Take the Server Room Key from the cabinet and use it on the server room door, past the Fingerprint Analysis Station.
-> hub

=== hint_s8 ===
The prototype's empty case had a tracker on it. Have you read it?
+ [Still stuck.] -> hint_s8_b
+ [Got it.] -> hub
= hint_s8_b
The Maintenance Log says when the server room cooling unit went in.
+ [Still stuck.] -> hint_s8_c
+ [Got it.] -> hub
= hint_s8_c
The case by the cooling unit takes the same print as the wall safe. Open it and take the prototype and the copied data.
-> hub

=== hint_s8_data ===
You've got the prototype. The copied data was in the same case.
+ [Still stuck.] -> hint_s8_data_b
+ [Got it.] -> hub
= hint_s8_data_b
Open the case again and take the Copied Research Data.
-> hub

=== hint_done ===
Carry it all out of the server room.
-> hub

// After stepping out, until the credits (and after a reload in that window).
=== hint_out ===
You're out. That's the job done.
-> hub
