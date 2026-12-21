// ================================================
// Mission 1: First Contact - Opening Briefing
// Act 1: Interactive Cutscene
// Agent 0x99 (HaX) briefs Agent 0x00
// MI1 (PX blind leg P01b): cut to what the player needs for the first step.
// Everything else is an opt-in question. Maya is not named: her own scene reveals she is the tipster.
// ================================================

VAR asked_about_stakes = false
VAR asked_about_derek = false
VAR asked_about_maya = false
VAR mission_accepted = false

// External variables
VAR player_name = "Agent"

=== start ===
Agent HaX: Agent, thanks for getting here on short notice.

Agent HaX: ENTROPY has a cell inside Viral Dynamics Media. Our lead suspect is Derek Lawson, their senior marketing manager.

Agent HaX: You're going in as the IT contractor they hired for a security audit. Check in at reception, then find Kevin Park in IT. He can get you into their systems.

-> questions

=== questions ===
+ {not asked_about_stakes} [What is the cell planning?]
    ~ asked_about_stakes = true
    Agent HaX: That's what you're there to find out. Data collection and attack infrastructure, as far as we can tell, and it's live.
    -> questions
+ {not asked_about_derek} [What do we have on Derek?]
    ~ asked_about_derek = true
    Agent HaX: Eighteen months in post. The odd activity started when he arrived. He doesn't know we're onto him, so keep it that way.
    -> questions
+ {not asked_about_maya} [How did you find them?]
    ~ asked_about_maya = true
    Agent HaX: An anonymous tip from someone inside. If you work out who, protect them. Derek can't learn they talked.
    -> questions
+ [On my way.]
    -> deployment

=== deployment ===
~ mission_accepted = true
Agent HaX: I'm on your phone throughout. Message me if you get stuck.
-> arrival

// ================================================
// ARRIVAL: cut from HQ to the office block, narrator only
// ================================================

=== arrival ===
Background[assets/backgrounds/viral_dynamics_office.png]:
Narrator[none]: Viral Dynamics Media. A weekday morning in the city centre.
Narrator: Eight floors of glass, and a mural over the door that somebody was paid a lot for. Staff drift in with coffee and lanyards.
#exit_conversation
Narrator: You go in with them, laptop bag on your shoulder. Nobody looks twice at the IT auditor.
-> END
