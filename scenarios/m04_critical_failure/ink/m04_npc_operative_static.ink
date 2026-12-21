// ===========================================
// OPERATIVE STATIC - ENTROPY, Voltage's backup (Plant Room)
// Mission 4: Critical Failure
//
// Combat is the engine's (behavior.hostile + the #hostile tag). Static is the
// last body between the player and Voltage, so this is deliberately short: a
// challenge, a beat, and the handoff to the fight.
//
// PASS 2: the dead post-KO interrogation hub was removed (a KO'd NPC is
// non-interactable, interactions.js:1690; no subdue mechanic). The Architect
// intel it carried is on the coordination log (a plant-room object since round 4,
// so a talk-past player can still find it), in the plant-room documents, and in
// Voltage's confrontation, so nothing is lost.
// ===========================================

VAR static_challenged = false
// Pass 5 A3: synced. He now challenges on plant-room entry (room_entered
// mapping), so the player can talk past him to Voltage. Set by #set_global.
VAR static_stood_aside = false
// Local: skip the re-entry line once, right after a goodbye (m03 hub_quiet).
VAR static_quiet = false
// Synced: the cell knows an agent is on site.
VAR cell_alert_1 = false
// F1: read only (synced), so the opening can warn that Relay is behind the player.
VAR operative_relay_defeated = false
// R4 m7/m8: read only (synced). Relay talked down; Bank B already vented.
VAR relay_calmed = false
VAR racks_vented = false

=== start ===
{static_stood_aside: -> static_watching}
{static_challenged: -> static_standoff}
-> static_voltage_support

// ===========================================
// THE CHALLENGE
// ===========================================

=== static_voltage_support ===

Narrator: He steps out from behind the plant-room door frame, putting himself squarely between you and the man at the laptop.

{cell_alert_1:
    ENTROPY Operative 'Static': Relay called you in. You took your time.
- else:
    ENTROPY Operative 'Static': Voltage. Company.
}

{cell_alert_1 and not operative_relay_defeated:
    Narrator: Boots in the hall behind you. Relay is coming, and the plant-room door will shut her out before she gets here.
}

Narrator: Voltage does not look up from the screen.

ENTROPY Operative 'Static': He doesn't need long. I just need you to be slow.

-> static_standoff

=== static_standoff ===
// Engine robustness audit (m01-m08): set here, after his opening lines, so an Esc and a
// reload during them replay the challenge instead of opening on bare choices.
~ static_challenged = true
* {not racks_vented} [(Fight him.) That hall's about to catch fire, and you're standing next to it.]
    ENTROPY Operative 'Static': Then I won't keep you long.
    -> static_refuses

* {racks_vented} [(Fight him.) Bank B's already burning, and you're standing next to it.]
    ENTROPY Operative 'Static': Then I won't keep you long.
    -> static_refuses

// F2: a real alternative. Stalling costs nothing and learns something, then the
// choices come back without it. He is not talking you out of anything.
* [(Stall him.) What's he running on that laptop?]
    ENTROPY Operative 'Static': The trigger. It goes at eight, whether you're here or not.
    Narrator: He says it flatly.
    -> static_standoff_after_stall

// Pass 5 A3: the quiet way past. He doesn't move far, and a fight with Voltage
// brings him in (#hostile:operative_static in Voltage's ink).
+ {not cell_alert_1} [(Talk past him.) I'm not here for you. I'm here to talk to him.]
    -> static_steps_aside

// After a stall the choices come back without Stall and Press. Fighting is one
// way on; backing off is the other, so the menu never collapses to one outcome.
=== static_standoff_after_stall ===
ENTROPY Operative 'Static': Now. Are you leaving, or am I moving you?
+ [(Fight him.) Then move me.]
    -> static_refuses
+ {not cell_alert_1} [(Talk past him.) I'm not here for you. I'm here to talk to him.]
    -> static_steps_aside
+ {cell_alert_1} [(Back off.) Not yet.]
    Narrator: You give ground. He doesn't follow, and he doesn't take his eyes off you.
    #exit_conversation
    -> static_standoff_after_stall

=== static_steps_aside ===
#set_global:static_stood_aside:true
Narrator: He weighs you for a long second, then takes one step to the side. One step, no more.
ENTROPY Operative 'Static': Talk, then. From there.
~ static_quiet = true
#exit_conversation
-> static_watching

// Resting knot: he's standing aside, watching. Re-talk lands here; the line is
// skipped once right after a goodbye. Never ends (lesson 21).
=== static_watching ===
{static_quiet:
    ~ static_quiet = false
- else:
    ENTROPY Operative 'Static': {&Talk.|Still watching.|From there.}
}
+ [(Leave him be.)]
    ~ static_quiet = true
    #exit_conversation
    -> static_watching
+ [Out of my way.]
    -> static_refuses

=== static_refuses ===
ENTROPY Operative 'Static': {static_stood_aside:You had your talk. }Not past me.

// F1: a beat before the first blow, so the turn is seen coming.
Narrator: He drops his weight onto his back foot and raises his guard. {cell_alert_1 and not operative_relay_defeated and not relay_calmed:Behind you, Relay's footsteps stop outside the door. Two of them, then.|He's alone, and the door's behind you.}

#hostile
#exit_conversation
-> DONE
