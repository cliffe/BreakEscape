// ===========================================
// Ward Patient: Bed 5 (Ms Chen, post-op)
// Mission 2: Ransomed Trust
// Break Escape - Stakes witness / ambient
// ===========================================

VAR spoke_to_player = false
// Pass 4 dialogue: re-entry line for a re-talk, skipped once after an answer or a goodbye.
VAR hub_quiet = false
VAR cover_burned = false
// Bedside states: synced scenario globals. She sees the row from her bed: the strike on Bed 2,
// Mr Pryce's alarm, the curtains, the screens.
VAR patient_bed4_state = "stable"
VAR bed4_manually_stabilised = false
VAR patient_bed4_deceased = false
VAR bed2_crisis_live = false
VAR bed2_arrested = false
VAR bed2_back = false
VAR bed2_crisis_over = false
VAR patient_bed2_deceased = false
VAR bed2_failing = false // Synced scenario global: PX part B M11
VAR bed2_saved_at_bed = false // Synced scenario global: the player pulled Bed 2's lead at the bedside
VAR ransom_decision_made = false
VAR ward_recovering = false
VAR paid_ransom = false
VAR ghost_keys_used = false
// The line about the strike on Bed 2 is said once.
VAR said_bed2_strike = false
// R3 fix: the death and route lines are said once each; later talks open on the two choices.
VAR said_death_both = false
VAR said_death_bed2 = false
VAR said_death_bed4 = false
VAR said_route = false
// Sister Doyle's KO flag: the 'never seen Sister move that fast' line is false if she is down.
VAR ward_nurse_ko = false

=== start ===
{not bed4_manually_stabilised and not patient_bed4_deceased and (patient_bed4_state == "distressed" or patient_bed4_state == "critical"):
    ~ spoke_to_player = true
    Ms Chen: Never mind me. Mr Pryce is fighting his machine. Go to him.
    #exit_conversation
    -> DONE
}
{bed2_crisis_live or (bed2_arrested and not bed2_back):
    ~ spoke_to_player = true
    Ms Chen: Not now. Mrs Hargreaves is in trouble. Go and help them.
    #exit_conversation
    -> DONE
}
{not spoke_to_player and (patient_bed2_deceased or patient_bed4_deceased):
    ~ spoke_to_player = true
    -> hub
}
{not spoke_to_player:
    ~ spoke_to_player = true
    Ms Chen: You'll be the one they've brought in about the computers. #delivery: looking up from her book, mildly
    -> first_words
}
{spoke_to_player:
    -> hub
}

=== first_words ===

Ms Chen: The young doctor said "ransomware", as though the word explained itself.

Ms Chen: Forty years I taught in Edinburgh and never once had to think about it.

* {not ransom_decision_made} [We're working on it. Your own care isn't affected.]
    Ms Chen: I believe the nurse about me.
    Ms Chen: But Mrs Hargreaves in bed two is on that machine, and the screen above her has been off since quarter to three.
    Ms Chen: I've been watching it for her. Sister cannot be in six places.
    ~ hub_quiet = true
    -> hub

* {paid_ransom or ghost_keys_used} [The screens are back. The nurses can see everyone again.]
    Ms Chen: I watched Mrs Hargreaves's screen come back. It had been dark since quarter to three, and I had been watching it for her.
    ~ said_route = true
    ~ hub_quiet = true
    -> hub

* {ransom_decision_made and ward_recovering and not paid_ransom and not ghost_keys_used} [The restore is running. Four more hours on paper.]
    Ms Chen: Four hours. Then I shall keep watching Mrs Hargreaves's screen for her. Sister cannot be in six places.
    ~ said_route = true
    ~ hub_quiet = true
    -> hub

* {ransom_decision_made and not ward_recovering} [The restore is running. Eight more hours on paper.]
    Ms Chen: Eight hours. Then I shall keep watching Mrs Hargreaves's screen for her. Sister cannot be in six places.
    ~ said_route = true
    ~ hub_quiet = true
    -> hub

* [How are you holding up?]
    Ms Chen: I've had my operation. Waiting I can do.
    Ms Chen: If I were you, I'd worry about the ones who can't tell you they're in trouble.
    ~ hub_quiet = true
    -> hub

=== hub ===
{not bed4_manually_stabilised and not patient_bed4_deceased and (patient_bed4_state == "distressed" or patient_bed4_state == "critical"):
    Ms Chen: Never mind me. Mr Pryce is fighting his machine. Go to him.
    #exit_conversation
    -> DONE
}
{bed2_crisis_live or (bed2_arrested and not bed2_back):
    Ms Chen: Not now. Mrs Hargreaves is in trouble. Go and help them.
    #exit_conversation
    -> DONE
}
{hub_quiet:
    ~ hub_quiet = false
- else:
    {
    - patient_bed2_deceased and patient_bed4_deceased and not said_death_both:
        ~ said_death_both = true
        Ms Chen: Mr Pryce, and now Mrs Hargreaves. Both curtains are drawn. I watched it happen from here.
    - patient_bed2_deceased and not patient_bed4_deceased and not said_death_bed2:
        ~ said_death_bed2 = true
        Ms Chen: She was talking to me at midnight. Mr Pryce is still breathing because of you.
    - patient_bed4_deceased and not patient_bed2_deceased and not said_death_bed4:
        ~ said_death_bed4 = true
        Ms Chen: They have drawn Mr Pryce's curtain. I heard his alarm from start to finish.
    - bed2_crisis_over and bed2_arrested and not said_bed2_strike and not patient_bed2_deceased:
        ~ said_bed2_strike = true
        {bed2_failing:
            Ms Chen: They got her back, but look at her colour. Sister keeps checking her and saying nothing.
        - else:
            Ms Chen: They brought Mrs Hargreaves back. I watched them do it. Please finish this quickly.
        }
    - bed2_crisis_over and not said_bed2_strike and not patient_bed2_deceased:
        ~ said_bed2_strike = true
        {
        - ward_nurse_ko:
            Ms Chen: They caught Mrs Hargreaves in time. Thank goodness somebody got there.
        - bed2_saved_at_bed:
            Ms Chen: They caught Mrs Hargreaves in time. You were at her pump before Sister was.
        - else:
            Ms Chen: They caught Mrs Hargreaves in time. I have never seen Sister move that fast.
        }
    - not said_route and (paid_ransom or ghost_keys_used) and not patient_bed2_deceased and not patient_bed4_deceased:
        ~ said_route = true
        Ms Chen: The screens are back. I can stop watching the others for the nurses now.
    - not said_route and ransom_decision_made and ward_recovering and not patient_bed2_deceased and not patient_bed4_deceased:
        ~ said_route = true
        Ms Chen: Four more hours on paper, I'm told. I shall keep watching for them.
    - not said_route and ransom_decision_made and not ward_recovering and bed4_manually_stabilised and not patient_bed2_deceased and not patient_bed4_deceased:
        ~ said_route = true
        Ms Chen: The nurse is still breathing for Mr Pryce by hand. I'm told it is eight more hours.
    - not ransom_decision_made:
        Ms Chen: Any progress, or are we still guessing?
    }
}
* [Thank you for watching the others.]
    Ms Chen: I'm in the same room as them. What else would I do?
    ~ hub_quiet = true
    -> hub

* {cover_burned} [You've been awake all night?]
    Ms Chen: Every minute. A man in a dark suit went through towards reception, not long before security started asking about you. No uniform.
    Ms Chen: He came back five minutes later.
    ~ hub_quiet = true
    -> hub

+ [I'll let you rest.]
    {ransom_decision_made:
        Ms Chen: Go on, then.
    - else:
        Ms Chen: Go and fix it, then.
    }
    ~ hub_quiet = true
    #exit_conversation
    -> hub
