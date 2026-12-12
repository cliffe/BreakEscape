// ===========================================
// ACT 1: OPENING BRIEFING
// Mission 2: Ransomed Trust
// Break Escape - ENTROPY Cell: Ransomware Incorporated
//
// Structure: a short cold open, then three starting questions (who did this,
// why us, what's the job). Why-us and the ENTROPY-link question carry the
// m01 Derek callback. The job then runs the cover line to the first step and
// the arrival cut. Nothing here carries into the debrief, which is driven by
// what the player actually DOES in the mission. (No influence var: this is a
// handler cutscene, gated on knowledge flags, not on rapport.)
// ===========================================

// What the player has asked about -- gates the closing lines of the briefing.
VAR knows_entropy_link = false
VAR asked_zds = false
VAR asked_ransomware = false

// Imported (read-only) from m01 (docs/agents/CARRY_OVER_PLAN.md): defaults when
// the player never finished m01. Never assign these here.
VAR m01_final_choice = ""    // Imported (read-only) from m01 final_choice: fight / arrest / recruit / expose / surrender
VAR m01_completed = false    // Imported (read-only): a finished m01 run exists (here: Derek put down before he chose)

// External variables (set by game)
EXTERNAL player_name()

// ===========================================
// COLD OPEN
// ===========================================

=== start ===
Narrator: A secure operations room. On the wall screen, a hospital floor plan with every room in red.
Narrator: At the head of the table, a tall man in a creased suit you know only by name.

Director Magnus Netherton: Agent 0x00. Magnus Netherton. I run this shop. There's a hospital running out of time, so I'll leave you with HaX.

Agent HaX: St. Catherine's Regional went dark at quarter to three. Every clinical system encrypted in the same minute.

Agent HaX: Forty-seven patients on life support, on generators with fuel until mid-afternoon. The board meets at eight to vote on paying the ransom.

* [Who did this?]
    -> q_ransomware
* [Why us? Isn't this one for the police?]
    -> why_us
* [What do you need me to do?]
    -> the_job

=== why_us ===
#speaker:agent_0x99
Agent HaX: Most weeks, yes. This one's ours.
Agent HaX: Derek Lawson's cell, Social Fabric. That material gave us our first real map of how ENTROPY's cells trade, and one entry in it matches this attack. It's ENTROPY.
{not derek_outcome: -> derek_outcome ->}
~ knows_entropy_link = true
-> briefing_hub

=== q_entropy_link ===
#speaker:agent_0x99
~ knows_entropy_link = true
Agent HaX: Derek's cell kept notes on the other cells. One entry describes this exactly: a neglected system, everything encrypted, a public service squeezed for money.
Agent HaX: And the ransom note reads like an invoice. Same signature we flagged in Derek's material.
{not derek_outcome: -> derek_outcome ->}
-> briefing_hub

=== q_ransomware ===
#speaker:agent_0x99
~ asked_ransomware = true
Agent HaX: An ENTROPY cell called Ransomware Incorporated. They buy their way in from the Zero Day Syndicate and go after whoever will pay fastest.
Agent HaX: Their operator calls themselves Ghost. Ghost set the ransom by working out how many patients die for every hour the systems stay down.
-> briefing_hub

=== q_zds ===
#speaker:agent_0x99
~ asked_zds = true
Agent HaX: Through the hospital's backup server. It runs FTP software with a backdoor in its source code, and a clean version has been out since 2010. The vendor never shipped it.
-> briefing_hub

=== briefing_hub ===
#speaker:agent_0x99
+ {not knows_entropy_link} [How can you be sure it's ENTROPY and not an ordinary crew?]
    -> q_entropy_link
+ {not asked_ransomware} [Who did this?]
    -> q_ransomware
+ {not asked_zds} [How did they get in?]
    -> q_zds
+ [What do you need me to do?]
    -> the_job

=== the_job ===
#speaker:agent_0x99
{not asked_ransomware:
    Agent HaX: The people behind this are an ENTROPY cell. Their operator calls themselves Ghost.
}
Agent HaX: Get to the hospital's backup server, go in the way Ghost did, and find a way to bring the wards back without paying.
{asked_ransomware:
    Agent HaX: Zero Day sold Ghost this hospital, I'd bet on it. Find me the proof.
- else:
    Agent HaX: Somebody sold Ghost this hospital. Find me the proof.
}
Agent HaX: Their CTO, Dr Sarah Kim, asked for an emergency security consultant just after three. We made sure it was you. She doesn't know about SAFETYNET, and she doesn't need to.
* [Where do I start?]
    -> first_step
* [What if someone asks who I am?]
    -> cover_line

=== cover_line ===
#speaker:agent_0x99
Agent HaX: You're the consultant Kim asked for. Stick to that. Ghost probably had help from someone on the staff, so keep your eyes open.
Agent HaX: Your field kit only works plugged into their server network, so you need their server room. Don't let staff see you picking locks, or your cover's gone.
-> first_step

=== first_step ===
#speaker:agent_0x99
Agent HaX: Reception first. Bernie Nwosu runs the night desk. She signs you in and she holds the override keys for the doors.
Agent HaX: Then Gary Whitlock in IT. He warned the board about that server seven times, and his card is the only one that opens the server room. Go.
-> arrival

// ===========================================
// DEREK CALLBACK (m01 outcome), shared by why_us and q_entropy_link
// ===========================================

=== derek_outcome ===
{
- m01_final_choice == "fight":
    Agent HaX: You put Derek on the floor at Viral Dynamics. His lawyers are still shouting about it. His files don't care.
- m01_final_choice == "arrest":
    Agent HaX: You had Derek taken in by the book, and he hasn't said a word since. His files have done the talking.
- m01_final_choice == "recruit":
    Agent HaX: You offered Derek a deal and he turned you down. He'd rather be a martyr. His files weren't so loyal.
- m01_final_choice == "expose":
    Agent HaX: You put Derek's casualty projections on every front page. ENTROPY read them too, so they know what we know.
- m01_final_choice == "surrender":
    Agent HaX: Derek put the launch device down for you and came quietly. He still hasn't told us why.
- m01_completed:
    Agent HaX: You put Derek down before he'd said his piece. He's been saying it to his lawyers ever since.
}
->->

// ===========================================
// ARRIVAL: cut from HQ to the hospital, narrator only
// ===========================================

=== arrival ===
Background[assets/backgrounds/st_catherines_hospital.png]:
Narrator[none]: St. Catherine's Regional, in the small hours. It's raining.
Narrator: Most of the windows are dark. A few glow red where the emergency lighting has come on, and a generator thuds in the car park.
#unlock_aim:infiltrate_hospital
#unlock_aim:trace_the_sale
#start_gameplay
#exit_conversation
Narrator: Your name should be on the visitor log at reception.
-> END
