// ===========================================
// Ward Patient: Bed 2 (Mrs Hargreaves, ECMO)
// Mission 2: Ransomed Trust
// Break Escape - Stakes witness / critical dependency
// ===========================================

VAR spoke_to_player = false
// Pass 4 dialogue: re-entry line for a re-talk, skipped once after an answer or a goodbye.
VAR hub_quiet = false
// Synced scenario global: "stable" or "distressed" (ambient decline); the strike adds more states (S7a).
VAR patient_bed2_state = "stable"
// Ward 3 strike (S7a): synced scenario globals. "critical" is her state after the arrest;
// the two saved flags tell a save apart from the default "stable"; deceased is set by the restore weight slice.
VAR bed2_saved_at_bed = false
VAR bed2_found_by_doyle = false
VAR patient_bed2_deceased = false
// Impl review R1 finding 4: the strike (bed2_crisis_live, then the arrest until the revive). She
// says nothing ordinary while it runs.
VAR bed2_crisis_live = false
VAR bed2_arrested = false
VAR bed2_back = false
// R3 delta M1: synced scenario globals. The screens are lit again on the paid and free-keys routes
// only (her own bark "there's me screen" plays on those), so her screen remarks follow them.
VAR paid_ransom = false
VAR ghost_keys_used = false
// PX part B M11: synced scenario global, set at an offline decision made after a warned arrest. She will die.
VAR bed2_failing = false // Synced scenario global

=== start ===
{patient_bed2_deceased:
    Narrator: The curtain is drawn round Bed 2.
    #exit_conversation
    -> DONE
}
{bed2_arrested and not bed2_back:
    Narrator: The crash team are working on her.
    #exit_conversation
    -> DONE
}
{bed2_crisis_live:
    Mrs Hargreaves: Dizzy, love. Something's wrong.
    #exit_conversation
    -> DONE
}
{patient_bed2_state == "critical":
    {bed2_failing:
        Narrator: Mrs Hargreaves is grey against the pillow. Her pressure is written on the chart every five minutes, each number lower.
    - else:
        Narrator: Mrs Hargreaves is asleep. The pump beside her is back on its set rate.
    }
    #exit_conversation
    -> DONE
}
{not spoke_to_player:
    ~ spoke_to_player = true
    Mrs Hargreaves: ...that you, love? #delivery: barely audible
    -> first_words
}
{spoke_to_player:
    -> hub
}

=== first_words ===
// R2-m4: same gates as hub, so a call parked here cannot speak after her death or the arrest.
{patient_bed2_deceased or bed2_crisis_live or (bed2_arrested and not bed2_back):
    -> start
}

{paid_ransom or ghost_keys_used:
    Mrs Hargreaves: ...there's me screen. There it is.
- else:
    Mrs Hargreaves: ...can't see me screen. Sister says it's down.
}

Mrs Hargreaves: That screen tells them. If me heart's doing what it should.

Mrs Hargreaves: Three weeks I've watched it.

* {not paid_ransom and not ghost_keys_used} [Your machine's still running. We're getting the screens back.]
    Mrs Hargreaves: ...good.
    Mrs Hargreaves: Me and this machine have an understanding.
    Mrs Hargreaves: I just don't like not seeing.
    ~ hub_quiet = true
    -> hub

* [How are you feeling?]
    Mrs Hargreaves: Like I'm plugged into summat I can't switch off. Which I am.
    Mrs Hargreaves: Don't fuss. Today's... a day.
    ~ hub_quiet = true
    -> hub

=== hub ===
{patient_bed2_deceased or bed2_crisis_live or (bed2_arrested and not bed2_back):
    -> start
}
{hub_quiet:
    ~ hub_quiet = false
- else:
    {
    - patient_bed2_state == "critical":
        {bed2_failing:
            Narrator: Mrs Hargreaves is grey against the pillow. Her pressure is written on the chart every five minutes, each number lower.
        - else:
            Narrator: Mrs Hargreaves is asleep. The pump beside her is back on its set rate.
        }
        #exit_conversation
        -> DONE
    - bed2_saved_at_bed or bed2_found_by_doyle:
        Mrs Hargreaves: Better now, love. Whatever you did.
    - paid_ransom or ghost_keys_used:
        Mrs Hargreaves: ...there's me screen. There it is.
    - patient_bed2_state == "distressed":
        Mrs Hargreaves: Can't get me breath right, love. Is it back yet?
    - else:
        Mrs Hargreaves: ...any news on the screen, love?
    }
}
+ [I'll let you rest.]
    Mrs Hargreaves: Mind how you go.
    ~ hub_quiet = true
    #exit_conversation
    -> hub
