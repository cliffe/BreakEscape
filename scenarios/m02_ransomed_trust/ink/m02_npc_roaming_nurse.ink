// ===========================================
// Patrol NPC: Nurse Priya Raval (ambience / stakes)
// Mission 2: Ransomed Trust
// Brief, focused single-line responses. No branching.
// She is on manual obs rounds and has not got time to stop for you.
// Yorkshire, brisk, not unkind -- just genuinely busy.
// ===========================================

// Synced from globalVars at call-open (round 3: Bed 4 fallback).
VAR patient_bed4_state = "stable"
VAR bed4_manually_stabilised = false // Synced scenario global: Mr Pryce (Bed 4) bagged by hand, which cancels his death timers; also set at his bedside (m02_npc_patient_bed4)
VAR patient_bed4_deceased = false
// Ward 3 strike (S39): synced scenario globals Doyle's ink also reads.
VAR bed2_crisis_live = false
VAR bed2_arrested = false
VAR bed2_back = false
// Bedside states: synced scenario globals, so her lines follow the strike, a death and the restore route.
VAR bed2_crisis_over = false
VAR patient_bed2_deceased = false
VAR ransom_decision_made = false
VAR ward_recovering = false
VAR paid_ransom = false
VAR ghost_keys_used = false
// R3 fix: the Bed 2 line after a decision is said once, then the route line.
VAR said_bed2_strike = false

=== start ===
// Round 3: when Bed 4 alarms, Raval runs to his bedside (patrolOverride). Talking to
// her there offers the same manual-ventilation save as talking to Mr Pryce. Since the
// engine's static-NPC reach fix (pass 4b) Mr Pryce can be reached from any side too;
// Raval is the second route, and the one HaX points at.
{bed4_manually_stabilised == false and patient_bed4_deceased == false and (patient_bed4_state == "distressed" or patient_bed4_state == "critical"):
    -> bed4_assist
}
// She is the nurse on Mr Pryce's bag, so this comes before the Bed 2 line: she cannot leave him.
{bed4_manually_stabilised and not patient_bed4_deceased:
    {patient_bed2_deceased:
        Nurse Raval: Mrs Hargreaves has died. I'm breathing for Mr Pryce and I'm not letting go of him.
    - else:
        Nurse Raval: I've got Mr Pryce. I'm breathing for him, so I'm going nowhere. You get on.
    }
    #exit_conversation
    -> DONE
}
{bed2_crisis_live or (bed2_arrested and not bed2_back):
    Nurse Raval: Bed 2's going. Out the way.
    #exit_conversation
    -> DONE
}
{ransom_decision_made and (ward_recovering or patient_bed4_deceased):
    -> after_decision
}
Nurse Raval: Can't stop. Manual obs on all six, every fifteen minutes, no monitors.

{
- bed2_crisis_over and bed2_arrested and not said_bed2_strike:
    ~ said_bed2_strike = true
    Nurse Raval: We got Mrs Hargreaves back. Her pump cut its own dose, so I'm checking pumps by hand as well now.
- bed2_crisis_over and not said_bed2_strike:
    ~ said_bed2_strike = true
    Nurse Raval: Mrs Hargreaves is steady again. Her pump cut its own dose, so I'm checking pumps by hand as well now.
- else:
    Nurse Raval: If it's the computers you're here for, get on with it.
}

+ [Sorry. Carry on.]
    Nurse Raval: Right you are.
    #exit_conversation
    -> DONE

+ [Anything you need?]
    Nurse Raval: Their charts back on a screen, so I can see six people at once.
    Nurse Raval: That's the whole list. Go and do it.
    #exit_conversation
    -> DONE

+ [Fifteen minutes is a long gap on an ECMO bed.]
    Narrator: She stops, just for a second.

    Nurse Raval: It is. That's why Sister hasn't left Bed 2 since quarter to three.
    Nurse Raval: Now shift. You're stood where I need to be.
    #exit_conversation
    -> DONE

// After the restore is chosen: one true line for the route or the loss, and out.
=== after_decision ===
{
- patient_bed4_deceased and patient_bed2_deceased:
    Nurse Raval: Mr Pryce has died, and Mrs Hargreaves after him. I can't talk about it and do my round.
- patient_bed4_deceased:
    Nurse Raval: Mr Pryce has died. I couldn't hold him on my own. I've the rest still to check.
- bed2_crisis_over and bed2_arrested and not said_bed2_strike:
    ~ said_bed2_strike = true
    Nurse Raval: We got Mrs Hargreaves back. Her pump cut its own dose, so I'm checking pumps by hand as well now.
- bed2_crisis_over and not said_bed2_strike:
    ~ said_bed2_strike = true
    Nurse Raval: Mrs Hargreaves is steady again. Her pump cut its own dose, so I'm checking pumps by hand as well now.
- paid_ransom or ghost_keys_used:
    Nurse Raval: Screens are coming back a bed at a time. I'm checking each one by hand till they all are.
- else:
    Nurse Raval: Four more hours on paper, they're saying. Obs by hand every fifteen minutes till then.
}
#exit_conversation
-> DONE

=== bed4_assist ===
// Engine robustness audit (m01-m08): a reopen resumes here, not at start, so check
// again. Mr Pryce may have died on the timer, or been bagged at his bedside, while
// this chat was closed; start then gives her usual lines.
{not (bed4_manually_stabilised == false and patient_bed4_deceased == false and (patient_bed4_state == "distressed" or patient_bed4_state == "critical")):
    -> start
}
Nurse Raval: He's fighting the vent. The bag's on the frame and I need both hands.

* [Give me the bag. I'll breathe for him.]
    ~ bed4_manually_stabilised = true
    ~ patient_bed4_state = "attended"
    #set_global:bed4_manually_stabilised:true
    #set_global:patient_bed4_state:attended
    Narrator: You seal the bag over Mr Pryce's mouth and nose and squeeze, in time with his chest. Raval clears the circuit. The alarm slows to a steady beep.
    Nurse Raval: That's it. Keep that rhythm.
    Nurse Raval: ...Right. I've got him. Go.
    #exit_conversation
    -> DONE

* [I can't stay. Shout if it gets worse.]
    Nurse Raval: It's already worse. Go on, then.
    #exit_conversation
    -> DONE
