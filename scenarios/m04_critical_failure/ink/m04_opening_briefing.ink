// ===========================================
// OPENING BRIEFING
// Mission 4: Critical Failure
// Break Escape - ENTROPY Cell: Critical Mass
// ===========================================

// Friction trim (16 Dec): the briefing is at most five choice screens. HaX
// opens with the threat and the clock, then a hub of three once-only topics,
// then orders (the same for everyone) with one required stance choice.
// Removed with the trim: combat_ready, knows_full_threat, knows_entropy_cell,
// asked_timeline, asked_cover (all local to this file, read nowhere else).
VAR asked_threat = false          // Asked what happens if the batteries fire
VAR asked_site = false            // Asked who runs it on site
VAR asked_directive = false       // Asked about the Zero Day directive
// Imported (read-only) from m03 (docs/agents/CARRY_OVER_PLAN.md): "" when the
// player never finished m03 or never made her call. Never assign it here.
VAR m03_victoria_fate = ""        // Imported (read-only) from m03 victoria_fate: recruited / arrested / escaped / ko

// External variables (set by game)
EXTERNAL player_name()

// ===========================================
// OPENING
// ===========================================

=== start ===
Narrator: A SAFETYNET operations room. Director Netherton is already on his feet; Agent HaX is patching in the technical desk.

Director Magnus Netherton: Agent 0x00. ENTROPY used to steal. Now they break the things people can't live without.

Agent 0x47 'Nightshade': If they reach the safety interlocks, this stops being a hack and starts being a body count.

Agent 0x47 'Nightshade': Get me a real reading off that floor, and I'll tell you how much time we actually have.

Director Magnus Netherton: HaX. Go.

#speaker:agent_0x99

Agent HaX: Albion Energy Storage. Two hundred megawatt-hours of grid batteries, and two hundred and forty thousand people get their power through that site.

Agent HaX: A cell called Critical Mass got in as maintenance contractors, under the name OptiGrid Solutions.

Agent HaX: They own the SCADA network now, the control system that runs the battery racks.

Agent HaX: Critical Mass have bypassed the safety interlocks on all three rack banks and faked the temperature sensors. An overcharge trigger is armed.

Agent HaX: Their traffic puts it at eight in the morning, local time.

-> briefing_hub

// ===========================================
// BRIEFING HUB
// Three once-only topics that all funnel back here. The only exit is the
// orders choice, so the orders (and the stance choice) are always heard.
// ===========================================

=== briefing_hub ===
#speaker:agent_0x99

+ {not asked_threat} [What happens if it fires?]
    ~ asked_threat = true
    -> threat_explanation

+ {not asked_site} [Who's running it on site?]
    ~ asked_site = true
    -> site_explanation

+ {not asked_directive} [Is this part of something bigger?]
    ~ asked_directive = true
    -> directive_explanation

+ [I've got what I need. What are my orders?]
    -> orders

=== threat_explanation ===
#speaker:agent_0x99

Agent HaX: If it fires, the cells heat until they can't stop themselves, and they catch. One rack lights the next, then the hydrogen goes. The hall burns and the grid drops.

-> briefing_hub

=== site_explanation ===
#speaker:agent_0x99

#set_global:blackout_named:true
#set_global:briefing_named_blackout:true
Agent HaX: They answer to Blackout: Dr James Mercer. He signs the casualty models, and he has never once revised one down.

Agent HaX: Mercer won't be on site. His lieutenant runs Albion, calls himself Voltage. Former grid engineer, which is why he got this one.

Agent HaX: Don't go in hoping to talk him round. He knows exactly what happens to the night crew. He's costed them.

Agent HaX: Cipher holds Battery Hall 1. Relay walks Hall 2. Static stays with Voltage in the plant room.

Agent HaX: You don't have to fight them all. Your cover and the cloner in your kit will get you further. If they make you, you're cleared to.

-> briefing_hub

=== directive_explanation ===
#speaker:agent_0x99

// Blind run A (worst line 3): the directive recap read as written, not spoken.
Agent HaX: The Zero Day job left us one line. "Zero Day supplies, Critical Mass executes. Grid storage, this winter."

Agent HaX: Well, it's winter, and this is the site.

// Carry-over (2026-10-17): what the player did with Victoria Sterling in m03,
// said after her directive's quote and HaX's answer to it (browser check: in
// between, "Well, it's winter" answered nothing). Never played: no line.
{
- m03_victoria_fate == "recruited":
    Agent HaX: You turned Victoria Sterling, and she gave us the window. She also warned that some of what she sold was already installed.
- m03_victoria_fate == "arrested":
    Agent HaX: You had Victoria Sterling taken into custody, and her client records are still talking. Critical Mass are in them, buying.
- m03_victoria_fate == "escaped":
    Agent HaX: You let Victoria Sterling walk out of WhiteHat. She sold the kit for tonight, and she's still out there selling.
- m03_victoria_fate == "ko":
    Agent HaX: You put Victoria Sterling in a hospital bed, and she hasn't said a word since. The directive came off the drive in her desk.
}

Agent HaX: Social Fabric are standing by to amplify the panic. Attacks across the region, all timed for eight o'clock.

Agent HaX: Someone inside has already let them in, and I can't say who. Keep your cover tight until you know.

Agent HaX: One mind behind it, the one who signed that directive: The Architect. Voltage answers up that chain. Take him, and we're closer to whoever's setting the clock.

-> briefing_hub

// ===========================================
// ORDERS
// Everyone hears these. The stance choice is required: it sets
// promised_voltage_alive, which the closing debrief reads.
// ===========================================

=== orders ===
#speaker:agent_0x99

Agent HaX: You're the grid-safety regulator Albion is expecting today. Four hours early.

Agent HaX: Find Robert Vance. He runs the site and knows its systems, but he doesn't know about ENTROPY. Read him before you tell him anything.

Agent HaX: Then get Nightshade his reading in Hall 1.

Agent HaX: Then prove how they took the control network. Their jump server's in the engineering workshop. Whatever you pull off it goes into the drop-site terminal.

Agent HaX: The plant room has a hardwired Emergency Shutdown button, the ESD. No network path, so it's the one control they couldn't take.

Agent HaX: Press it and the banks isolate. Grid control will release the load once Nightshade has his reading, you've shown how they got in, and the site is secure.

// F5 (post-rework playtest): said plainly. The shutdown only holds once Voltage is dealt with.
// Friction trim R1 (M1): the line is also the order, so the stance choice answers something said.
Agent HaX: Voltage has his hand on the trigger, and the shutdown only holds once he's dealt with. I want him breathing. He knows things.

* [Stop the trigger, and bring Voltage in alive if I can.]
    // Phase 4 dialogue C1 (D5-32): the debrief remembers the promise.
    #set_global:promised_voltage_alive:true
    Agent HaX: That's the order.
    -> mission_departure

* [The trigger first. Whatever it takes.]
    Agent HaX: Lives first. Intelligence second.
    -> mission_departure

=== mission_departure ===
#speaker:agent_0x99

Agent HaX: Kit: your picks, the cloner from the WhiteHat job, and a laptop with CyberChef. No PIN cracker. It's ENTROPY's, and it stays in the lab.

Agent HaX: No backup. Brief the local police and we brief ENTROPY. I'm on the phone the whole way. Call me.

Agent HaX: The site's twenty minutes out. Show the gate your regulator badge.

Agent HaX: Stay alert. They're expecting somebody.

Agent HaX: Good luck.

// This is a linear cutscene, not a hub conversation: it must terminate, not
// loop back to `start`. The old `-> start` re-entered a knot whose once-only
// choices were already consumed, which is what produced "ran out of content"
// on every one of the 601 enumerated paths.
// Pattern follows m02_opening_briefing.ink:227-229.
//
// NOTE: the old `#complete_task:opening_briefing` named a task that does not
// exist in scenario.json.erb and did nothing. It is removed. No `#unlock_aim`/
// `#start_gameplay` tags are needed here: like m01 (the gold standard), this
// mission stages aims declaratively via each aim's `unlockCondition` in
// scenario.json.erb, so the first aim is already active when gameplay begins.
#exit_conversation

-> END
