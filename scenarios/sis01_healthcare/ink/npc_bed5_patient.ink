// ===========================================
// NPC: Mrs Kowalski (Bed 5, hip replacement on Monday)
// Scenario: Northgate Hospital
// Role: patient voice; witness to Bed 2 (she has no pump of her own);
//       points the player at Bed 2 and Bed 4 the way a patient would
// ===========================================

// Global variables managed by scenario - declared locally here and updated by game engine
VAR drug_library_compromised = false
VAR drug_library_restored = false
VAR pump_dose_error = false
VAR pump_dose_correct = false
VAR patient_bed2_deceased = false
VAR patient_bed4_deceased = false
VAR patient_bed2_state = "stable"
VAR bed2_alarm_raised = false // Synced scenario global: help called for Ms Okafor (Bed 2), which cancels her timers; also set by telling Sarah (npc_sarah)
VAR bed2_seen_unwell = false // Synced scenario global: the player knows Ms Okafor is unwell; also set at her bedside (npc_bed2_patient)

// Local tracking vars for this NPC
VAR player_approached = false
VAR monitoring_addressed = false
VAR bed2_asked = false
VAR drug_asked = false
VAR hub_quiet = false
VAR seen_concern = false
VAR seen_dead = false
VAR seen_bed4_dead = false
VAR seen_critical = false
VAR seen_saved = false
VAR help_called_now = false // help was called in this visit: the rescue line waits for the next one

// ===========================================
// KNOT ALIASES (match scenario currentKnot / targetKnot references)
// ===========================================

=== stable_witness ===
-> start

=== sedated_witness ===
-> state_sedated

// ===========================================
// FIRST ENCOUNTER
// ===========================================

=== start ===
{player_approached:
    -> hub
}
// player_approached is set by hub once the opening choice is made, so a reload mid-opening replays it.
~ hub_quiet = true
Mrs Kowalski: You're from IT? You all look like you've been up all night.
+ [How are you feeling?]
    Mrs Kowalski: Sore. New hip on Monday, and no beds on ortho, so I'm in with the heart patients. Wait till my daughter hears.
    -> hub


// ===========================================
// MONITORING
// ===========================================

=== monitoring_discussed ===
~ monitoring_addressed = true
Mrs Kowalski: That big screen went dark last night. Now it's a nurse with a clipboard every hour.
+ [What worries you most?]
    {patient_bed4_deceased:
        Mrs Kowalski: That it could have been any of us. That man's machine had been beeping since before I woke up.
    - else:
        Mrs Kowalski: Not me. That poor man in Bed 4. His machine's been beeping since before I woke up.
    }
    -> hub


// ===========================================
// BED 2 PUMP CONCERN (person-chat target on pump_dose_error)
// ===========================================

=== pump_concern ===
~ seen_concern = true
{patient_bed2_deceased:
    -> state_deceased
}
{bed2_alarm_raised:
    -> bed2_saved
}
Mrs Kowalski: That lady in Bed 2. Since her pump was changed she's gone very quiet, and her breathing's slow.
Mrs Kowalski: Could you get someone? I don't like making a fuss, but I don't like that.
-> concern_choices

=== concern_choices ===
~ player_approached = true
~ bed2_seen_unwell = true
+ [I'll get the nurse now.]
    ~ bed2_alarm_raised = true
    #set_global:bed2_alarm_raised:true
    Mrs Kowalski: Thank you. Quickly, love. Shout for her, she'll hear you.
    ~ help_called_now = true
    ~ hub_quiet = true
    #exit_conversation
    -> hub
+ [She's probably just sleeping.]
    Mrs Kowalski: Maybe. I've been in hospital enough to know the difference.
    -> hub


// ===========================================
// DRUG SAFETY
// ===========================================

=== drug_safety_concern ===
~ drug_asked = true
Mrs Kowalski: The pharmacist says they're doing the drips by hand till the computer's checked. Someone got into it from outside?
+ [Someone got in, yes. By hand is safer for now.]
    Mrs Kowalski: Slow's fine. I'm not going anywhere.
    -> hub


// ===========================================
// REPEATABLE HUB
// ===========================================

=== hub ===
// Round R3c: a first talk that opened on an event knot never passed through
// start, so mark her as met here, or a reload re-plays her introduction.
~ player_approached = true
// hub_quiet is still set on the pass that called for help, and spent by the next visit.
{help_called_now and not hub_quiet:
    ~ help_called_now = false
}
{
- patient_bed2_deceased and not seen_dead:
    -> state_deceased
- pump_dose_error and bed2_alarm_raised and not help_called_now and not seen_saved and not patient_bed2_deceased:
    -> bed2_saved
- pump_dose_error and not seen_concern and not patient_bed2_deceased:
    -> pump_concern
- patient_bed2_state == "critical" and not seen_critical and not bed2_alarm_raised and not patient_bed2_deceased:
    -> state_critical
- patient_bed4_deceased and not seen_bed4_dead and not help_called_now:
    -> bed4_dead
}
{hub_quiet:
    ~ hub_quiet = false
- else:
    Mrs Kowalski: {&Have you got a minute?|Still here, love.|Is that you again?}
}
+ {not bed2_asked and not pump_dose_error and not pump_dose_correct} [Have you noticed anything on the ward?]
    ~ bed2_asked = true
    Mrs Kowalski: That lady in Bed 2. Her drip's nearly empty, and that machine keeps bleeping and nobody's come.
    Mrs Kowalski: Somebody ought to see to her. Her pain will be back soon.
    -> hub
+ {not monitoring_addressed} [How are you managing without the monitors?]
    -> monitoring_discussed
+ {drug_library_compromised and not drug_library_restored and not drug_asked} [Has anyone told you about the medicines?]
    -> drug_safety_concern
+ [I'll let you rest.]
    Mrs Kowalski: Be safe, love.
    ~ hub_quiet = true
    #exit_conversation
    -> hub


// ===========================================
// BED 2 STATE WITNESSES (targetKnot on Bed 2 state changes)
// ===========================================

// Round R3 (D2): these knots are set by event mappings with no conversation,
// so they can play on a late first talk. Each checks the current state first,
// and the death and rescue lines play once (seen_* survive a reload).
=== state_sedated ===
{
- patient_bed2_deceased:
    -> state_deceased
- bed2_alarm_raised:
    -> bed2_saved
}
~ seen_concern = true
Mrs Kowalski: I'm not sure she's all right. She was trying to call out, but she can't wake up properly. Is that normal?
-> concern_choices

=== state_critical ===
{
- patient_bed2_deceased:
    -> state_deceased
- bed2_alarm_raised:
    -> bed2_saved
}
~ seen_concern = true
~ seen_critical = true
Mrs Kowalski: Please, someone look at her. She's not responding. I've been pressing the bell and nobody's coming!
-> concern_choices

=== state_deceased ===
{seen_dead:
    -> hub
}
~ seen_dead = true
Mrs Kowalski: She stopped breathing. I kept pressing the bell. I kept pressing it.
~ hub_quiet = true
-> hub

// Mr Ahmed's death, said once, whatever she is asked first.
=== bed4_dead ===
~ seen_bed4_dead = true
Mrs Kowalski: They've drawn the curtains round that poor man in Bed 4. All that running, and then it went quiet.
Mrs Kowalski: He showed me a picture of his daughter yesterday.
~ hub_quiet = true
-> hub

=== bed2_saved ===
{seen_saved:
    -> hub
}
~ seen_saved = true
Mrs Kowalski: They got to her. The nurse came running with something in a syringe, and she's breathing again.
~ hub_quiet = true
-> hub
