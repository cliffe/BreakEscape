// Pass 4 (design review fix 1): the day-to-night turn. A hidden narrator-only
// cutscene, launched by the night_transition NPC's room_entered:main_hallway
// mapping the first time the player leaves Victoria's room after her card is
// saved (or she is knocked out). Synced globals only; no EXTERNAL getters.
VAR receptionist_ko = false
VAR victoria_ko = false
// M15: set when a day KO of Sterling is collected at closing. Synced scenario global.
VAR sterling_collected = false
// Seeded from the scenario global of the same name (set when Ffion's badge was cloned).
VAR reception_badge_cloned = false
// Pass 5 (P1-21): quiet flag so a reopen of this one-shot scene lands on a
// re-entry line, not a blank [Continue]. Set after the narration and on exit.
VAR scene_quiet = false

// Every line is Narrator[none]: the host NPC is only a stand-in, so its portrait must
// not show beside the player's own return at night.
-> start

=== start ===
#speaker:narrator
// Friction round 2: one sentence a line (the old scene took about ten Skip clicks).
{ victoria_ko:
    // M15: a day KO is collected at closing, so she is not still on the floor at night.
    Narrator[none]: A SAFETYNET team collected her quietly after the staff had gone.
    ~ sterling_collected = true
    #set_global:sterling_collected:true
- else:
    Narrator[none]: Sterling's card is saved in the cloner, and you walk out with the last of the visitors.
}
{ reception_badge_cloned:
    Narrator[none]: At eleven that night you're back, and the receptionist's cloned badge opens the staff entrance.
- else:
    Narrator[none]: At eleven that night you're back, in through the staff entrance.
}
Narrator[none]: The main hallway is on its night lights, and a guard is doing his rounds to the east.
{ not victoria_ko:
    Narrator[none]: Sterling has moved her laptop into the conference room, the one with the window over the car park.
}
~ scene_quiet = true
#exit_conversation
-> idle

// Resting point (m02 pattern): never DONE, so a reopened story lands on a choice.
// The quiet flag suppresses the line on the first pass (the narration above has just
// played) and shows it on a later reopen, so re-entry is never blank.
=== idle ===
#speaker:narrator
{ scene_quiet:
    ~ scene_quiet = false
- else:
    Narrator[none]: The hallway's still on its night lights. Off to the east, the guard goes round again.
}
+ [Continue]
    ~ scene_quiet = true
    #exit_conversation
    -> idle
