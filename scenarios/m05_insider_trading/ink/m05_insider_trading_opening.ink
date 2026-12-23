// ===========================================
// Mission 5: "Insider Trading" - Opening Briefing
// Act 1: Interactive Cutscene
// ===========================================

// Variables for tracking player choices
VAR player_approach = ""          // cautious, aggressive, diplomatic
VAR knows_full_stakes = false      // Did player ask about casualties?
VAR knows_insider_profile = false  // Did player ask about insider psychology?
VAR handler_trust = 50 // Synced scenario global: HaX's confidence (0-100); also lowered by m05_closing_debrief

// External variables (set by game)
VAR player_name = "Agent 0x00"

// Imported (read-only) from m04 (docs/agents/CARRY_OVER_PLAN.md): false when
// the player never finished m04. Never assign these here.
VAR m04_voltage_captured = false // Imported (read-only) from m04 voltage_captured: Voltage arrested or KO'd
VAR m04_voltage_escaped = false  // Imported (read-only) from m04 voltage_escaped: the player took the button and he reached the dock
VAR m04_disclosure_choice = ""   // Imported (read-only) from m04 disclosure_choice: full, quiet, partial, or empty when m04 was never played
VAR m04_crew_hurt = false        // Imported (read-only) from m04 crew_hurt: a night-crew member was tied up in the SCADA room
VAR m04_mercer_signature_found = false // Imported (read-only) from m04 mercer_signature_found: the player found Mercer's signature on Voltage
VAR third_told = false           // local: "Three. Stop the final upload" has been said once (D003)
// No m04_completed: m04's debrief opens only after the shutdown, which needs
// Voltage captured or escaped, so a finished m04 run always sets one of the two.

// ===========================================
// OPENING
// ===========================================

=== start ===
// Playtest D4: briefing_played is set the moment this cutscene opens
// (setGlobalOnStart, npc-manager.js:1273-1277), so the task completes here
// too, not only on the last line. An early close or a reload mid-briefing
// no longer strands it.
#complete_task:receive_mission_briefing
Narrator: A SAFETYNET briefing room. Director Netherton stands at the head of the table. Beside him, Nightshade has three monitors of access logs open.

Director Magnus Netherton: Agent 0x00. This one is on home soil, and I dislike it. Someone inside a Home Office contractor is handing ENTROPY the crown jewels.

Director Magnus Netherton: I have brought Nightshade in because catching a mole is precisely his trade. Learn from him. HaX will run you on the ground.

// PASS 5 (A5): m04's debrief set up Task Force Null; this is its first word
// since. Nothing promised about later missions.
// Carry-over (2026-10-17): a player who finished m04 hears Voltage's fate named
// (m04_closing_debrief: "Voltage is in a room now" / "Voltage is gone").
// The else branch is the original line, word for word (cached audio).
{
- m04_voltage_captured:
    Director Magnus Netherton: Task Force Null is three people and a whiteboard. Voltage is in custody, because you took him alive. Every cell we've hit bought something. This time, a person.
- m04_voltage_escaped:
    Director Magnus Netherton: Task Force Null is three people and a whiteboard. Voltage is at large. You chose the button over him. Every cell we've hit bought something. This time, a person.
- else:
    Director Magnus Netherton: Task Force Null is three people and a whiteboard so far. Every cell we've hit bought something. This time it's bought a person. I want to know how.
}

// S4 (m04 hand-off): one line per disclosure value; the empty default says nothing.
{
- m04_disclosure_choice == "full":
    Director Magnus Netherton: After Voltage the whole sector is reading the full story. ENTROPY will be careful tonight.
- m04_disclosure_choice == "quiet":
    Director Magnus Netherton: Voltage stayed quiet, so ENTROPY still thinks nobody is watching. Use that.
- m04_disclosure_choice == "partial":
    Director Magnus Netherton: Voltage is half public, so expect ENTROPY to be nervous tonight.
}
{m04_crew_hurt:
    Director Magnus Netherton: One of the night crew was tied up in the SCADA room. Let's not add to it tonight.
}
{m04_mercer_signature_found:
    Director Magnus Netherton: The signature you found on Voltage is why this one is yours.
}

// Phase 4 dialogue C1 (D5-28): the player speaks before the run reaches ten.
// Both choices converge (a stance on the same briefing). Nightshade's "calm"
// line below is quoted by m08 (m08_suspect_nightshade.ink:64): keep it word for word.
+ [Bought with what?]
    Director Magnus Netherton: That is what you are going to tell me.
+ [Then we find out who sold.]
    Director Magnus Netherton: Quite.
-
Agent 0x47 'Nightshade': Insiders are hard to catch because they never have to break in. They're already trusted.

Agent 0x47 'Nightshade': So you hunt the pattern. Access a little too broad, hours a little too odd.

Agent 0x47 'Nightshade': And the calm of someone who's decided the rules don't apply to them. Find whose behaviour stopped matching their story.

Director Magnus Netherton: Sound advice. HaX, the detail.

#speaker:agent_0x99

Agent HaX: Quantum Dynamics Corporation, on a science park outside Cambridge. Quantum-safe cryptography, under contract to the Home Office.

Agent HaX: Someone on the inside is stealing the keys.

// Briefing trim (DELTA_LIVE_W row 1: about 9 choice screens before "Send me in").
// The essentials come first, on every route: what is at stake and the one next
// step. Everything else is opt-in from briefing_hub, and every opt-in screen
// offers "I'm ready. Send me in." The deployment knot carries the time, the
// phone and the drop-site lines, so the fast lane still hears them.
~ knows_full_stakes = true
Agent HaX: They're the keys to the 999 dispatch network. If the last of them gets out, thirty to forty-five people die in the first wave.

Agent HaX: Find the insider and bring me a name with proof. Owen Gallagher in IT holds the spare cards.

-> briefing_hub

=== briefing_hub ===
#speaker:agent_0x99

+ [What's the damage so far?]
    ~ handler_trust += 5
    -> damage_assessment

+ [Walk me through the objectives.]
    -> mission_objectives

+ [What's my cover?]
    -> cover_story

+ [I'm ready. Send me in.]
    ~ handler_trust += 10
    -> deployment

=== damage_assessment ===
#speaker:agent_0x99

Agent HaX: Project Heisenberg. Quantum-safe key material for the national emergency dispatch network.

Agent HaX: Seventy-three per cent of the package is already staged to go. The rest goes out within four hours unless we stop it.

+ [What exactly was stolen?]
    -> stolen_data_details

+ [Who's this going to?]
    ~ knows_full_stakes = true
    -> buyers_and_stakes

+ [Walk me through the objectives.]
    -> mission_objectives

+ [I'm ready. Send me in.]
    -> deployment

=== stolen_data_details ===
#speaker:agent_0x99

Agent HaX: Lattice-based key exchange parameters. The production candidate set.

Agent HaX: And the rollout schedule, cutover dates region by region, with the key-rotation windows.

Agent HaX: Everything ENTROPY needs to own the dispatch network the day it goes live.

+ [Why does ENTROPY want the dispatch network?]
    ~ knows_full_stakes = true
    -> buyers_and_stakes

+ [Walk me through the objectives.]
    -> mission_objectives

+ [I'm ready. Send me in.]
    -> deployment

=== buyers_and_stakes ===
#speaker:agent_0x99

Agent HaX: No foreign buyer. ENTROPY's Insider Threat Initiative is taking it and keeping it.

Agent HaX: Hold the keys during a rotation window and you can force the network onto a degraded routing path.

Agent HaX: Every ambulance, fire and police call through it runs six to eleven minutes slower.

Agent HaX: Cardiac arrests, strokes, structure fires, the calls where minutes decide it.

+ [Then we don't let it happen.]
    ~ handler_trust += 5
    -> mission_objectives

+ [What's the mission?]
    -> mission_objectives

+ [I'm ready. Send me in.]
    -> deployment

// ===========================================
// MISSION OBJECTIVES
// ===========================================

=== mission_objectives ===
#speaker:agent_0x99

Agent HaX: Three things, then.

Agent HaX: One. Find the insider. QDC's security chief has it down to eight people in the cryptography division.

// PASS 4 (whodunnit): what to look for, and a warning about hunches.
Agent HaX: Their access is real, so nothing will look like a break-in.

Agent HaX: Look at the edges. A badge at an odd hour, money that doesn't add up, someone who's changed.

Agent HaX: And don't take anyone's hunch for proof. Patricia's included.

Agent HaX: Two. Build the case. Enough for the police to act on when we pass it over anonymously, or enough to turn them.

+ [Turn them? Into what?]
    -> turning_explanation

+ [And the third?]
    -> third_objective

+ [I'm ready. Send me in.]
    -> deployment

=== turning_explanation ===
#speaker:agent_0x99

Agent HaX: ENTROPY's Insider Threat Initiative runs on a recruiter, working behind a headhunting firm.

Agent HaX: At least twenty-three placements we know of, and no names.

Agent HaX: Turn this insider and we start on the names.

~ knows_insider_profile = true

{not third_told:
    ~ third_told = true
    Agent HaX: Three. Stop the final upload. The rotation windows are in that last part, and they stay in the building.
}

+ [How do I get inside?]
    -> cover_story

+ [What if the insider won't cooperate?]
    -> non_cooperation

+ [I'm ready. Send me in.]
    -> deployment

=== third_objective ===
#speaker:agent_0x99
~ third_told = true

Agent HaX: Three. Stop the final upload. The rotation windows are in that last part, and they stay in the building.

+ [What's my cover?]
    -> cover_story

+ [Tell me about turning the insider.]
    -> turning_explanation

+ [I'm ready. Send me in.]
    -> deployment

=== non_cooperation ===
#speaker:agent_0x99

Agent HaX: Then you hold them and hand them to the client's security chief. She calls the police.

Agent HaX: We have no badge. What happens to them after that isn't ours to decide.

{not knows_insider_profile:
    Agent HaX: Bear in mind who ENTROPY picks. People in debt, people with a grievance.
    ~ knows_insider_profile = true
}

Agent HaX: Whoever it is, ENTROPY found them before we did. Keep that in mind when you choose.

+ [I'll make the call when I see who it is.]
    ~ player_approach = "diplomatic"
    ~ handler_trust += 5
    -> cover_story

+ [They made their choice. They can live with it.]
    ~ player_approach = "aggressive"
    -> cover_story

+ [I'm ready. Send me in.]
    -> deployment

// ===========================================
// COVER STORY & ENTRY
// ===========================================

=== cover_story ===
#speaker:agent_0x99

Agent HaX: You're going in as an external security consultant.

Agent HaX: Your kit goes in with you. Picks, the cloner, and the print kit you brought back from Albion. Consultants carry odd bags. Nobody looks.

Agent HaX: Still no PIN cracker. The lab isn't finished with it.

Agent HaX: Your contact is Chief Security Officer Patricia Morgan. Ex-military police, fifteen years at the National Crime Agency. She called us in.

Agent HaX: She'll get you in. The CEO would rather none of it was happening, and wants it kept quiet.

+ [Who else will I meet?]
    -> npc_briefing

+ [What can SAFETYNET give me on site?]
    -> resources_briefing

+ [I'm ready. Send me in.]
    -> deployment

=== npc_briefing ===
#speaker:agent_0x99

Agent HaX: Dr Ruth Halloran leads the cryptography team. Brilliant scientist, protective of her people.

Agent HaX: Owen in IT also holds the server-room password, and he logs who gets it.

Agent HaX: Lisa Park in marketing notices things. Office gossip, mostly. Some of it useful.

+ [And on site? What can you give me?]
    -> resources_briefing

+ [Anything else?]
    -> mission_approach

+ [I'm ready. Send me in.]
    -> deployment

=== resources_briefing ===
#speaker:agent_0x99

Agent HaX: We can't get you a staff badge, so you'll be borrowing access on site.

Agent HaX: There's a drop-site terminal in the server room. Secure channel for whatever you pull off their systems.

Agent HaX: Their research portal runs Bludit. Whatever the insider is staging goes through that box.

+ [Bludit. There's a known upload flaw, but it needs a login.]
    Agent HaX: Then find the login. Four flags on that server. I want them all.
    -> mission_approach

+ [I'll work out how it's getting out.]
    -> mission_approach

+ [I'm ready. Send me in.]
    -> deployment

// ===========================================
// MISSION APPROACH - CRITICAL CHOICE
// ===========================================

=== mission_approach ===
#speaker:agent_0x99

Agent HaX: Last thing. How are you going to play it?

+ [Methodically. Document everything, interview everyone.]
    ~ player_approach = "cautious"
    Agent HaX: Good. Write it all down. The police will want every page.
    -> final_instructions

+ [Fast and direct. Find the insider, stop the upload, get out.]
    ~ player_approach = "aggressive"
    Agent HaX: Fast's fine. Sloppy isn't.
    -> final_instructions

+ [I'll read the room when I get there.]
    ~ player_approach = "diplomatic"
    ~ handler_trust += 5
    Agent HaX: Fair enough. Just keep hunches and proof in separate piles.
    -> final_instructions

// ===========================================
// FINAL INSTRUCTIONS & DEPLOYMENT
// ===========================================

=== final_instructions ===
#speaker:agent_0x99

// Briefing trim: the toll is said once, in the essentials at the start; the phone
// and drop-site lines moved to deployment so the fast lane hears them too.
{player_approach == "cautious":
    Agent HaX: Just watch the clock while you're at it.
}
{player_approach == "aggressive":
    Agent HaX: And keep Patricia on side. You'll need her doors.
}
{player_approach == "diplomatic":
    Agent HaX: The insider might surprise you. Be ready for that.
}

+ [Any last advice?]
    -> last_advice

+ [I'm ready. Send me in.]
    -> deployment

=== last_advice ===
#speaker:agent_0x99

Agent HaX: Don't decide the insider's story until you've seen all of it.

{knows_insider_profile:
    Agent HaX: And remember who ENTROPY goes looking for.
}

Agent HaX: Good luck, Agent.

-> deployment

=== deployment ===
#speaker:agent_0x99

Agent HaX: Quantum Dynamics. Wednesday afternoon, half past four.

{not damage_assessment:
    Agent HaX: The final upload goes tonight. You have four hours.
}

Agent HaX: I'm on the phone throughout. Call with what you find.

{not resources_briefing:
    Agent HaX: Anything you pull off their research server goes in the drop-site terminal in the server room.
}

// PASS 2: player_approach, knows_full_stakes and handler_trust are scenario
// globals, so every `~` assignment above already reached gameState through
// the variable observer. The old #set_global tags with {braces} were
// redundant and relied on dynamic tags.
#complete_task:receive_mission_briefing
// N7 (R4): the cover-story topic is opt-in; if it was skipped this is the first
// time her role is named. Each branch is a fixed line.
{cover_story:
    Agent HaX: Patricia Morgan's expecting you. Go.
- else:
    Agent HaX: Your contact, Patricia Morgan, is expecting you. Go.
}
// Blind run B (finding 10): end on #exit_conversation (m06's briefing) so the
// cutscene closes, not on "(Conversation ended - press ESC to close)".
#exit_conversation
-> DONE
