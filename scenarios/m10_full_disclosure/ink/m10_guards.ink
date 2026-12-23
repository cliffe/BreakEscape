INCLUDE m10_carryover_vars.ink
// m10 Full Disclosure: the bunker's guards (group C). Hired muscle, American,
// varied; nobody here knows what the bunker is for. Prefix "Guard:" for all.
// One knot per guard (each copy's currentKnot): tunnel (tunnel_guard), kettle
// (tunnel_guard_kettle), duty (duty_guard), duty_b (duty_guard_b), workshop
// (workshop_guard), hall_a (hall_guard_a), hall_b (hall_guard_b), monitor
// (monitor_guard), farah (farah_guard), reinforcement (reinforcement_a, _b).
// A talk-past where the design allows one; otherwise #hostile:<id>.
// The gallery's effect barks are JSON, not here.

VAR grd_quiet = false
VAR grd_tunnel_ok = false
VAR grd_kettle_ok = false
VAR grd_duty_b_ok = false
VAR grd_duty_lock_seen = false
VAR grd_monitor_backed = false  // the player has just backed off: his next line is the parting one
VAR grd_workshop_ok = false
VAR hall_a_quiet = false
VAR hall_a_counted = false  // the opener already counted this challenge, so its Back off does not count twice
VAR hall_b_quiet = false
VAR hall_b_counted = false  // the opener already counted this challenge, so its Back off does not count twice
VAR hall_a_wave_refused = false  // a recalled guard has turned the team wave down; offered once per guard (global, so a reload keeps it)
VAR hall_b_wave_refused = false
VAR hall_were_stood_down = false  // latch: the team has talked the guards down once. The recall clears hall_guards_stood_down, not this
VAR hall_left = false  // the player has left the hall since the last hall-guard chat (mappings in the scenario)

// A copy with no currentKnot lands in the deepest room reached so far.
=== start ===
{
- gallery_entered:
    -> monitor
- server_hall_entered:
    -> hall_a
- workshop_entered:
    -> workshop
- security_office_entered:
    -> duty
- else:
    -> tunnel
}

// ---------------------------------------------------------------
// The tunnel post: a talk past, or a fight.
// ---------------------------------------------------------------
=== tunnel ===
{grd_tunnel_ok:
    -> passed
}
Guard: Hold it. Post's closed till the shift changes.
+ [They're expecting 0x00. That's me.]
    ~ grd_tunnel_ok = true
    Guard: That's the name on tonight's list. Go on, then. Fast.
    ~ grd_quiet = true
    #exit_conversation
    -> passed
+ [Out of my way. (Fight him.)]
    #hostile:tunnel_guard
    Guard: Nobody said let you through armed.
    ~ grd_quiet = true
    #exit_conversation
    -> fight

// At the kettle on the tether, facing away.
=== kettle ===
{grd_kettle_ok:
    -> passed
}
~ kettle_guard_met = true
// PX-m16 (OC4): he challenges, and the team stands him down.
{not arakawa_ko and officer_out != "arakawa":
    -> kettle_stand_down
}
Guard: Coffee's on. If you're my relief, you're early.
+ [I'm early. Drink your coffee.]
    ~ grd_kettle_ok = true
    Guard: Suit yourself. Shut the door behind you.
    ~ grd_quiet = true
    #exit_conversation
    -> passed
+ [Turn around. (Fight him.)]
    #hostile:tunnel_guard_kettle
    Guard: Aw, come on. I just poured this.
    ~ grd_quiet = true
    #exit_conversation
    -> fight

=== kettle_stand_down ===
~ grd_kettle_ok = true
Guard: Hey. You're not my relief. Post's closed.
Narrator: Arakawa leans in at the blast door behind you, weapon low, and points the guard back to his chair.
Guard: Okay. Okay. I'm drinking my coffee. Nobody came through.
+ [Keep it that way.]
    ~ grd_quiet = true
    #exit_conversation
    -> passed

// ---------------------------------------------------------------
// The security office.
// ---------------------------------------------------------------
// Caught picking the fitter's locker under his eye (lockpick_used_in_view). The
// photo note is not a pass for him. Same ladder as the hall guards: a warning
// beat first, one Back off (duty_warnings, a VAR so a reload keeps it), and a
// second catch turns him with no more talk. Blind fix m10 F1.
=== duty ===
{duty_warnings > 0:
    -> duty_after
}
Guard: You're the face on the wall.
+ {wanted_photo_read} [Read what it says under the photo.]
    {grd_duty_lock_seen:
        Guard: I read it. It says nothing about that locker.
    - else:
        Guard: I read it. It says nothing about you standing here.
    }
    -> duty_warn
+ [You don't want to do this.]
    Guard: I get paid either way.
    -> duty_warn

=== duty_warn ===
Narrator: The guard squares up, baton out.
{grd_duty_lock_seen:
    Guard: Step away from that locker. Last chance.
- else:
    Guard: Back out of my office. Last chance.
}
+ [(Back off.)]
    ~ duty_warnings = duty_warnings + 1
    #exit_conversation
    -> duty_after
+ {grd_duty_lock_seen} [(Pick it anyway.) (Fight him.)]
    #hostile:duty_guard
    Guard: Then come on.
    ~ grd_quiet = true
    #exit_conversation
    -> fight
+ {not grd_duty_lock_seen} [(Stay put.) (Fight him.)]
    #hostile:duty_guard
    Guard: Then come on.
    ~ grd_quiet = true
    #exit_conversation
    -> fight

// The lockpick catch opens here: the first catch is the warning, a repeat is the end of it.
=== duty_caught ===
~ grd_duty_lock_seen = true
{duty_warnings > 0:
    -> duty_final
}
-> duty

// He does not ask twice: the line itself turns him (as hall_a_final), so
// closing the chat with X or Esc changes nothing.
=== duty_final ===
Guard: I told you. Floor, now. #hostile:duty_guard
+ [(Stand your ground.) (Fight him.)]
    ~ grd_quiet = true
    #exit_conversation
    -> fight

// A click on him after a Back off: he is watching, not talking.
=== duty_after ===
{grd_duty_lock_seen:
    Guard: Keep away from that locker.
- else:
    Guard: Keep walking.
}
+ [(Going.)]
    #exit_conversation
    -> duty_after

=== duty_b ===
{grd_duty_b_ok:
    -> passed
}
Guard: You're on every screen in this room. You know that?
+ [Then you've seen where I'm going.]
    ~ grd_duty_b_ok = true
    Guard: Core. "Do not detain." Fine. Didn't see a thing.
    ~ grd_quiet = true
    #exit_conversation
    -> passed
+ [Turn the screens off. (Fight her.)]
    #hostile:duty_guard_b
    Guard: Not a chance.
    ~ grd_quiet = true
    #exit_conversation
    -> fight

// ---------------------------------------------------------------
// The workshop floor.
// ---------------------------------------------------------------
=== workshop ===
{grd_workshop_ok:
    -> passed
}
Guard: Whoa. Hands where I can see them.
+ [Easy. I'm going through, not stopping.]
    ~ grd_workshop_ok = true
    Guard: Just keep walking. Nobody pays me enough for this.
    ~ grd_quiet = true
    #exit_conversation
    -> passed
+ [Make me. (Fight him.)]
    #hostile:workshop_guard
    Guard: Your call.
    ~ grd_quiet = true
    #exit_conversation
    -> fight

// ---------------------------------------------------------------
// The server hall: two patrols. Playtest B-03: with the raid team in the
// hall (hall_team_present, set by stage 9's staging mappings) the player can
// call them in, and both guards stand down (hall_guards_stood_down). Without
// the team there is no talking past: each guard gives a warning beat before
// the fight. Blind fix R1: hall_a counts Back offs in hall_a_warnings (a VAR,
// so a reload keeps the escalation); once it is above 0 a repeatable sight
// mapping reopens him at hall_a_final: a last warning with a hands-up way out
// while hall_a_warnings is below 2, the fight after that. That keeps the last
// warning true. PX R6 m3: Back off also latches
// hall_a_backed_off, and the reopen waits for it, so standing where you backed
// off is not a new sighting. MI1: it clears after about 15 s, on leaving
// server_hall, or on touching a console on the row (mappings in the scenario).
// ---------------------------------------------------------------
=== hall_a ===
{hall_guards_stood_down:
    -> passed
}
~ hall_a_counted = false
{
- hall_a_quiet:
    ~ hall_a_quiet = false
- hall_a_warnings == 0:
    // Counted before the line, so closing the chat with X still counts. Not with the team here unless recalled: talking him down is still open.
    {not hall_team_present or zd_guards_recalled:
        ~ hall_a_warnings = 1
        ~ hall_a_counted = true
    }
    Guard: Hall's closed. Turn around.
- hall_a_warnings == 1:
    Guard: Last time. Turn around.
- else:
    Guard: You've had your warnings. Get out.
}
+ {hall_team_present and not hall_a_engaged and not (zd_guards_recalled and hall_a_wave_refused)} [(Wave the team up behind you.)]
    {not zd_guards_recalled:
        -> hall_stand_down
    }
    -> hall_a_refusal ->
    -> hall_a_warn
+ [I'm going to the core. Let me through.]
    Guard: Core's past us. Nobody's going past us.
    -> hall_a_warn
+ [Move.]
    Guard: Nope.
    -> hall_a_warn

// Fair warning before the fight. Back off is offered twice at most, so a
// reopen cannot loop it for ever (blind fix R2 m1); hall_a_quiet skips the
// opener once while the chat parks, so a re-talk meets the next one.
=== hall_a_warn ===
Narrator: The guard squares up, baton out.
Guard: One more step and we put you on the floor.
+ {hall_a_warnings < 2} [(Back off.)]
    {not hall_a_counted:
        ~ hall_a_warnings = hall_a_warnings + 1
    }
    ~ hall_a_quiet = true
    ~ hall_a_backed_off = true
    // What the engine enforces (PX lift row 7): the trigger is his line of sight (patrolling cone). The latch (hall_a_backed_off) is a grace period of about 15 s; it also clears on leaving the hall or touching a console on the row. After it clears, any new sighting reopens hall_a_final. There is no door or row boundary, so no line names one. Back off is offered twice at most: the first sighting after it is a warning, the one after that is the fight.
    {hall_a_warnings >= 2:
        Guard: Last warning. I see you again, you're on the floor.
    - else:
        Guard: Keep out of my sight, or you'll regret it.
    }
    #exit_conversation
    -> hall_a
+ [(Go through him anyway.) (Fight him.)]
    ~ hall_a_engaged = true
    #hostile:hall_guard_a
    Guard: Have it your way.
    ~ grd_quiet = true
    #exit_conversation
    -> fight

// The sight mapping reopens him here once the player has backed off and
// come back into his view, unless he has already turned (hall_a_engaged).
// The first reopen after one Back off (warnings below 2) is a warning with a
// hands-up way out; the reopen after two is the fight. The line itself turns
// him then, so closing the chat with X or Esc changes nothing. With the team
// in the hall the line is plain and the stand-down choice is open.
=== hall_a_final ===
{hall_guards_stood_down:
    -> passed
}
{
- hall_a_warnings < 2 and zd_guards_recalled:
    // Row 11: recalled by the desk after the counter-trace, not just a second catch.
    ~ zd_recall_heard = true
    ~ hall_a_warnings = hall_a_warnings + 1
    {hall_left:
        Guard: Console's been touched, and here you are again.
    - else:
        Guard: Desk's flagged that console. Still in here? Out.
    }
- hall_team_present and not zd_guards_recalled:
    Guard: I told you. Floor, now.
- hall_a_warnings < 2:
    // Counted before the line, so closing the chat with X still counts.
    ~ hall_a_warnings = hall_a_warnings + 1
    Guard: I told you to turn around.
- else:
    ~ hall_a_engaged = true
    Guard: I told you. Floor, now. #hostile:hall_guard_a
}
-> menu
= menu
+ {hall_team_present and not hall_a_engaged and not (zd_guards_recalled and hall_a_wave_refused)} [(Wave the team up behind you.)]
    {not zd_guards_recalled:
        -> hall_stand_down
    }
    -> hall_a_refusal ->
    -> menu
+ {not hall_a_engaged and (not hall_team_present or zd_guards_recalled)} [(Hands up. Back off.)]
    ~ hall_a_quiet = true
    ~ hall_a_backed_off = true
    Guard: Last warning. I see you again, you're on the floor.
    #exit_conversation
    -> hall_a
+ [(Stand your ground.) (Fight him.)]
    ~ hall_a_engaged = true
    #hostile:hall_guard_a
    ~ grd_quiet = true
    #exit_conversation
    -> fight

=== hall_b ===
{hall_guards_stood_down:
    -> passed
}
~ hall_b_counted = false
{
- hall_b_quiet:
    ~ hall_b_quiet = false
- hall_b_warnings == 0:
    // Counted before the line, so closing the chat with X still counts. Not with the team here unless recalled: talking her down is still open.
    {not hall_team_present or zd_guards_recalled:
        ~ hall_b_warnings = 1
        ~ hall_b_counted = true
    }
    Guard: Hey! Away from those consoles.
- hall_b_warnings >= 2:
    Guard: I've warned you twice. Leave.
- else:
    Guard: I said get away from those consoles.
}
+ {hall_team_present and not hall_b_engaged and not (zd_guards_recalled and hall_b_wave_refused)} [(Wave the team up behind you.)]
    {not zd_guards_recalled:
        -> hall_stand_down
    }
    -> hall_b_refusal ->
    -> hall_b_warn
+ [Do you know what that schedule does?]
    Guard: I watch the floor. I don't read it.
    -> hall_b_warn
+ [I'm not stopping.]
    Guard: Then I'll have to stop you.
    -> hall_b_warn

// Fair warning for the east patrol too (blind fix R1 M2). One Back off; the
// sight mapping then reopens her at hall_b_final (blind fix R2 m2).
=== hall_b_warn ===
// PX row 11 m-a: at two warnings there is no Back off to offer, so the line does not ask for one.
{hall_b_warnings < 2:
    Guard: Last chance. Back off.
- else:
    Guard: No more chances.
}
+ {hall_b_warnings < 2} [(Back off.)]
    {not hall_b_counted:
        ~ hall_b_warnings = hall_b_warnings + 1
    }
    ~ hall_b_quiet = true
    ~ hall_b_backed_off = true
    // Same engine rule as hall_a_warn: sight, not a row or a door.
    {hall_b_warnings >= 2:
        Guard: That's twice. Next time you don't get up.
    - else:
        Guard: Don't let me see you again, or I'll deal with you.
    }
    #exit_conversation
    -> hall_b
+ [(Go through her anyway.) (Fight her.)]
    ~ hall_b_engaged = true
    #hostile:hall_guard_b
    Guard: Then come on.
    ~ grd_quiet = true
    #exit_conversation
    -> fight

=== hall_b_final ===
{hall_guards_stood_down:
    -> passed
}
{
- hall_b_warnings < 2 and zd_guards_recalled:
    // Row 11: as hall_a_final.
    ~ zd_recall_heard = true
    ~ hall_b_warnings = hall_b_warnings + 1
    {hall_left:
        Guard: Desk flagged the console. And you're back.
    - else:
        Guard: Desk flagged the console. I can still see you. Walk.
    }
- hall_team_present and not zd_guards_recalled:
    Guard: That was your chance. Down, now.
- hall_b_warnings < 2:
    // Counted before the line, so closing the chat with X still counts.
    ~ hall_b_warnings = hall_b_warnings + 1
    Guard: You again. What did I tell you?
- else:
    ~ hall_b_engaged = true
    Guard: That was your chance. Down, now. #hostile:hall_guard_b
}
-> menu
= menu
+ {hall_team_present and not hall_b_engaged and not (zd_guards_recalled and hall_b_wave_refused)} [(Wave the team up behind you.)]
    {not zd_guards_recalled:
        -> hall_stand_down
    }
    -> hall_b_refusal ->
    -> menu
+ {not hall_b_engaged and (not hall_team_present or zd_guards_recalled)} [(Hands up. Back off.)]
    ~ hall_b_quiet = true
    ~ hall_b_backed_off = true
    Guard: That's twice. Next time you don't get up.
    #exit_conversation
    -> hall_b
+ [(Stand your ground.) (Fight her.)]
    ~ hall_b_engaged = true
    #hostile:hall_guard_b
    ~ grd_quiet = true
    #exit_conversation
    -> fight

// Row 11: the desk recalls the guards after ENTROPY's counter-trace
// (zd_guards_recalled). A recalled guard still at warnings 0 gets this opener
// (a mapping, onceOnly); at warnings above 0 the _final knots carry the
// desk-aware opener. The opener does not say "break's over": the recall also
// reaches guards who never stood down.
=== hall_a_recalled ===
{hall_guards_stood_down:
    -> passed
}
// Counted before the line, so closing the chat with X still counts as the warning.
~ hall_a_warnings = hall_a_warnings + 1
~ zd_recall_heard = true
Guard: You. You were on that console.
-> menu
= menu
+ {hall_team_present and not hall_a_engaged and not hall_a_wave_refused} [(Wave the team up behind you.)]
    -> hall_a_refusal ->
    -> menu
+ [(Hands up. Back off.)]
    ~ hall_a_quiet = true
    ~ hall_a_backed_off = true
    Guard: Keep out of my sight, or you'll regret it.
    #exit_conversation
    -> hall_a
+ [(Stand your ground.) (Fight him.)]
    ~ hall_a_engaged = true
    #hostile:hall_guard_a
    ~ grd_quiet = true
    #exit_conversation
    -> fight

=== hall_b_recalled ===
{hall_guards_stood_down:
    -> passed
}
~ hall_b_warnings = hall_b_warnings + 1
~ zd_recall_heard = true
Guard: You're the one they're after.
-> menu
= menu
+ {hall_team_present and not hall_b_engaged and not hall_b_wave_refused} [(Wave the team up behind you.)]
    -> hall_b_refusal ->
    -> menu
+ [(Hands up. Back off.)]
    ~ hall_b_quiet = true
    ~ hall_b_backed_off = true
    Guard: Don't let me see you again, or I'll deal with you.
    #exit_conversation
    -> hall_b
+ [(Stand your ground.) (Fight her.)]
    ~ hall_b_engaged = true
    #hostile:hall_guard_b
    ~ grd_quiet = true
    #exit_conversation
    -> fight

// ---------------------------------------------------------------
// The gallery: a talk or a fight, and nobody talks you past.
// ---------------------------------------------------------------
=== monitor ===
// Both hall guards down after the console kill was traced: he is waiting for you (a mapping opens this once).
// Once the scene has opened (monitor_waiting) he stays waiting, whatever the camera does next.
~ temp waiting = monitor_waiting or (zd_guards_recalled and hall_a_ko and hall_b_ko and not gallery_camera_blinded and not closing_done)
{waiting:
    // He is a fight already: closing the chat does not get the player past him.
    ~ monitor_fought = true
    // zd_recall_heard: a hall guard has already said the desk line to the player.
    {zd_recall_heard:
        Guard: Heard the fight from up here. Don't move. #hostile:monitor_guard
    - else:
        Guard: Desk says somebody was on the hall console, and now the hall's gone quiet. That was you. #hostile:monitor_guard
    }
- else:
    {grd_monitor_backed:
        ~ grd_monitor_backed = false
        Guard: Back down the stairs. Now.
    - else:
        Guard: Shift's not over. Who let you up here?
    }
}
+ [Netherton's orders. (Fight him.)]
    #hostile:monitor_guard
    ~ monitor_fought = true
    Guard: Never heard of him.
    ~ grd_quiet = true
    #exit_conversation
    -> fight
+ {waiting} [They won't be answering. (Fight him.)]
    #hostile:monitor_guard
    ~ monitor_fought = true
    Guard: Then it's you and me.
    ~ grd_quiet = true
    #exit_conversation
    -> fight
+ {not waiting} [Nobody. I let myself up. (Fight him.)]
    #hostile:monitor_guard
    ~ monitor_fought = true
    Guard: Then you can let yourself down.
    ~ grd_quiet = true
    #exit_conversation
    -> fight
+ {not waiting} [(Back off.)]
    ~ grd_monitor_backed = true
    #exit_conversation
    -> monitor

=== farah ===
Guard: Who are you? This walkway's closed till six.
+ [I'm going to the lock. (Fight her.)]
    #hostile:farah_guard
    Guard: Not on my walkway.
    ~ grd_quiet = true
    #exit_conversation
    -> fight
+ [Stand aside. (Fight her.)]
    #hostile:farah_guard
    Guard: I don't think so.
    ~ grd_quiet = true
    #exit_conversation
    -> fight

// After an alarm: already hostile on reveal (a mapping); a click gets one line.
=== reinforcement ===
#hostile:reinforcement_a
#hostile:reinforcement_b
Victoria's man: Ms Sterling sent us. You don't leave this floor.
Victoria's man: Down on the grating, now!
+ [(Stand your ground.) (Fight them.)]
    ~ grd_quiet = true
    #exit_conversation
    -> fight

// The raid team steps in; both hall guards stand down at once.
=== hall_stand_down ===
~ hall_were_stood_down = true
~ hall_guards_stood_down = true
Narrator: The raid team comes up the row behind you, weapons low.
Guard: That's more of you than they pay me for. I'm on my break.
~ grd_quiet = true
#exit_conversation
-> passed

// A recalled guard will not be waved off again.
=== hall_a_refusal ===
~ hall_a_wave_refused = true
Guard: Wave all you like. I'm not losing my job over you.
->->

=== hall_b_refusal ===
~ hall_b_wave_refused = true
Guard: Save it. Bring all your friends, I'm not moving.
->->

// Any guard who has turned.
=== fight ===
{grd_quiet:
    ~ grd_quiet = false
- else:
    Guard: {&You want to do this the hard way?|Still standing?}
}
+ [(Back off.)]
    ~ grd_quiet = true
    #exit_conversation
    -> fight

// Any guard who has been talked past.
=== passed ===
{grd_quiet:
    ~ grd_quiet = false
- else:
    Guard: {&Keep moving.|Never saw you.|You still here?}
}
+ [Going.]
    Guard: Good.
    ~ grd_quiet = true
    #exit_conversation
    -> passed
