// ===========================================
// HAX CONVERSATION HUB
// Break Escape Universe
// ===========================================
// Central entry point for all HaX (Agent 0x99) conversations
// Mixes personal friendship building with handler support
// Context-aware based on mission phase and operational needs
// Protocol 47-Alpha: No real identities disclosed
// ===========================================

// Include personal friendship file
INCLUDE hax_ongoing_conversations.ink

// Include mission-specific files (examples - add more as missions are created)
// INCLUDE hax_mission_ghost_handler.ink
// INCLUDE hax_mission_data_sanctuary_support.ink

// ===========================================
// EXTERNAL CONTEXT VARIABLES
// These are provided by the game engine
// Note: player_name() and current_mission_id() are already declared in hax_ongoing_conversations.ink
// ===========================================

EXTERNAL npc_location()                 // LOCAL - Where conversation happens ("handler_station", "briefing_room", "comms_active", "safehouse")
EXTERNAL mission_phase()                // LOCAL - Phase of current mission ("planning", "active", "debriefing", "downtime")
EXTERNAL operational_stress_level()     // LOCAL - How stressed the current situation is ("low", "moderate", "high", "crisis")

// ===========================================
// GLOBAL VARIABLES (shared across all NPCs)
// Note: total_missions_completed and professional_reputation are already declared in hax_ongoing_conversations.ink
// ===========================================

// ===========================================
// MAIN ENTRY POINT
// Called by game engine when player talks to HaX
// ===========================================

=== agent_0x99_conversation_entry ===
// This is the main entry point - game engine calls this

{
    - npc_location() == "handler_station":
        Agent HaX: Agent! Good to see you. What's up? #delivery: swinging round from the monitors, pleased
    - npc_location() == "briefing_room":
        Agent HaX: Okay, let's review the handler support plan for this operation. #delivery: settling in, businesslike
    - npc_location() == "comms_active":
        Agent HaX: Reading you clearly, Agent. How can I help? #delivery: over secure comms, calm and focused
    - npc_location() == "safehouse":
        Agent HaX: Hey. Safe to talk here. What do you need? #delivery: relaxed
    - else:
        Agent HaX: Hey! What brings you by?
}

-> mission_hub

// ===========================================
// MISSION HUB - Central routing point
// Routes to personal conversations or mission-related topics
// Game returns here after #end_conversation from personal talks
// ===========================================

=== mission_hub ===

// Show different options based on location, mission phase, stress level, and friendship

// CRISIS HANDLING (takes priority during high-stress situations)
+ {operational_stress_level() == "crisis" and mission_phase() == "active"} [I need immediate handler support!]
    Agent HaX: Talk to me. What's happening? #delivery: instantly alert
    -> crisis_handler_support

// PERSONAL FRIENDSHIP OPTION (available during downtime if topics exist)
+ {has_available_personal_topics() and mission_phase() == "downtime"} [Want to chat? Non-work stuff?]
    Agent HaX: Personal conversation? According to Regulation 847, that's encouraged for psychological wellbeing. #delivery: grinning
    {
        - npc_agent_0x99_influence >= 60:
            Agent HaX: And honestly, I could use a break from staring at monitors. What's on your mind?
        - else:
            Agent HaX: Sure, I've got time. What do you want to talk about?
    }
    -> jump_to_personal_conversations

// ACTIVE MISSION HANDLER SUPPORT
+ {mission_phase() == "active" and operational_stress_level() != "crisis"} [Request handler support]
    Agent HaX: On it. What do you need?
    -> active_mission_handler_support

+ {mission_phase() == "active"} [Request intel update]
    Agent HaX: Let me give you the current situation... #delivery: brisk, briefing
    -> intel_update_active

+ {mission_phase() == "active" and operational_stress_level() == "high"} [Situation is getting complicated]
    Agent HaX: Okay. Talk me through what's happening. We'll adapt. #delivery: focused
    -> complicated_situation_support

// MISSION PLANNING AND BRIEFING
+ {current_mission_id() == "ghost_in_machine" and mission_phase() == "planning"} [Review handler plan for Ghost Protocol]
    Agent HaX: Ghost Protocol. Right. Let's go through the support plan. #delivery: brisk
    -> mission_ghost_handler_briefing

+ {current_mission_id() == "data_sanctuary" and mission_phase() == "planning"} [Discuss Data Sanctuary handler support]
    Agent HaX: Data Sanctuary defensive operation. I'll be coordinating multi-agent support. Here's how we'll handle it.
    -> mission_sanctuary_handler_plan

+ {mission_phase() == "planning"} [Ask about contingency planning]
    Agent HaX: Contingencies! Yes. Let's talk about what happens when things go sideways.
    Agent HaX: Plan for the plan failing. #delivery: with a slight smile
    -> contingency_planning_discussion

// DEBRIEFING
+ {mission_phase() == "debriefing"} [Debrief the operation]
    Agent HaX: Alright. Let's walk through what happened. Start from the beginning. #delivery: businesslike
    -> operation_debrief

+ {mission_phase() == "debriefing" and operational_stress_level() == "high"} [That mission was rough]
    Agent HaX: Yeah, I saw. Are you okay? Physically? Mentally? #delivery: concerned
    -> rough_mission_debrief

// GENERAL HANDLER TOPICS (available during downtime)
+ {mission_phase() == "downtime"} [Ask about current threat landscape]
    Agent HaX: So, here's what ENTROPY is up to lately... #delivery: serious, briefing
    -> threat_landscape_update

+ {mission_phase() == "downtime" and npc_agent_0x99_influence >= 40} [Ask for operational advice]
    Agent HaX: You want my handler perspective? Sure. What's the question? #delivery: settling in
    -> operational_advice_from_handler

+ {npc_agent_0x99_influence >= 50 and mission_phase() == "downtime"} [Ask about handler tradecraft]
    Agent HaX: Handler tradecraft! You're interested in the behind-the-scenes stuff?
    -> handler_tradecraft_discussion

// EXIT OPTIONS
+ {mission_phase() == "active"} [That's all I needed. Thanks, Hax.]
    Agent HaX: Roger. I'm monitoring your situation. Call if you need anything. Stay safe out there.
    #end_conversation
    -> mission_hub

+ [That's all for now]
    {
        - npc_agent_0x99_influence >= 70:
            Agent HaX: Alright, Agent. Always good talking with you. Take care of yourself. #delivery: genuine warmth
        - npc_agent_0x99_influence >= 40:
            Agent HaX: Sounds good. Let me know if you need anything. Really, anytime.
        - else:
            Agent HaX: Okay. Talk later!
    }
    #end_conversation
    -> mission_hub

// ===========================================
// HELPER FUNCTION - Check for available personal topics
// ===========================================

=== function has_available_personal_topics() ===
// Returns true if there are any personal conversation topics available
{
    // Phase 1 topics (missions 1-5)
    - total_missions_completed <= 5:
        {
            - not npc_agent_0x99_talked_hobbies_general: ~ return true
            - not npc_agent_0x99_talked_operation_regenerate: ~ return true
            - not npc_agent_0x99_talked_music_taste: ~ return true
            - not npc_agent_0x99_talked_coffee_preferences and npc_agent_0x99_talked_hobbies_general: ~ return true
            - not npc_agent_0x99_talked_stress_management and npc_agent_0x99_influence >= 15: ~ return true
            - else: ~ return false
        }

    // Phase 2 topics (missions 6-10)
    - total_missions_completed <= 10:
        {
            - not npc_agent_0x99_talked_philosophy_change: ~ return true
            - not npc_agent_0x99_talked_handler_life: ~ return true
            - not npc_agent_0x99_talked_field_nostalgia and npc_agent_0x99_influence >= 30: ~ return true
            - not npc_agent_0x99_talked_weird_habits: ~ return true
            - not npc_agent_0x99_talked_favorite_operations and npc_agent_0x99_influence >= 35: ~ return true
            - else: ~ return false
        }

    // Phase 3 and 4 topics would go here (file only has Phase 1-2 currently)
    - else:
        ~ return false
}

// ===========================================
// JUMP TO PERSONAL CONVERSATIONS
// Routes to the appropriate phase hub in personal file
// ===========================================

=== jump_to_personal_conversations ===
// Jump to appropriate phase hub based on progression
{
    - total_missions_completed <= 5:
        -> phase_1_hub
    - total_missions_completed <= 10:
        -> phase_2_hub
}

// ===========================================
// CRISIS HANDLER SUPPORT
// ===========================================

=== crisis_handler_support ===
Agent HaX: Okay. Deep breath. You've trained for this. #delivery: absolutely focused

Agent HaX: Tell me the situation. What's the immediate threat?

+ [Explain the crisis situation]
    You quickly explain the critical situation you're facing.
    Agent HaX: Okay. Okay. Here's what we're going to do... #delivery: thinking fast
    -> crisis_solution_planning

+ [I'm compromised. Need extraction.]
    Agent HaX: Extraction protocol initiated. I'm coordinating with Netherton now. #delivery: fast, working as they talk
    Agent HaX: Get to emergency waypoint Bravo. Fifteen minutes. Can you make it?
    -> emergency_extraction_coordination

+ [Equipment failure in critical situation]
    Narrator: HaX opens a second channel to Dr. Chen.
    Agent HaX: Chen, I need you. Equipment failure, active operation. #delivery: urgent
    Agent HaX: Okay, Agent, Chen is on comms now. Walk them through the problem.
    -> equipment_crisis_support

=== crisis_solution_planning ===

Agent HaX: Alright. You have options. None are perfect, but you can recover from this. #delivery: calm and methodical despite the crisis

Agent HaX: Option Alpha: [describes tactical approach]. Risk level: moderate. Success probability: 65%.

Agent HaX: Option Bravo: [describes alternative]. Risk level: high. Success probability: 80% if it works.

Agent HaX: Option Charlie: Abort and extract. Risk level: moderate. Mission fails but you live.

Which approach do you want to take?

+ [Option Alpha]
    Agent HaX: Good call. I agree. Here's how we execute...
    #crisis_resolved_alpha
    -> mission_hub

+ [Option Bravo]
    Agent HaX: High risk, but yeah, the payoff justifies it. I'll support you. Let's do this carefully.
    #crisis_resolved_bravo
    -> mission_hub

+ [Option Charlie - extract]
    Agent HaX: Smart. Live to fight another day. Coordinates extraction...
    Agent HaX: You made the right call. Equipment and missions are replaceable. You're not.
    ~ npc_agent_0x99_influence += 10
#influence_gained:10
    #crisis_extraction
    -> mission_hub

+ [Ask for their recommendation]
    {operational_stress_level() == "crisis":
        Agent HaX: Honest assessment? Extract. The mission isn't worth your life. But it's your call. #delivery: glad to be asked
    - else:
        Agent HaX: I'd try Alpha. Calculated risk with decent probability. But you're the one in the field. #delivery: glad to be asked
    }
    -> crisis_solution_planning

=== emergency_extraction_coordination ===

Agent HaX: Netherton has authorised emergency extraction. Asset protection priority. #delivery: rapid, coordinating

Agent HaX: Route to waypoint Bravo. #delivery: clear, precise

Agent HaX: I've got eyes on security feeds. I'll guide you around patrol patterns.

Agent HaX: Agent, you've got this. I'm with you every step. Move now. #delivery: firm but caring

#emergency_extraction_active
-> DONE

=== equipment_crisis_support ===
// Dr. Chen joins the comms channel
Dr. Chen: Okay, I'm here. What's failing? #delivery: over a comms link

Agent HaX: I'll coordinate while Chen troubleshoots the tech. Two-handler support.

[This would integrate with Chen's technical support systems]

#multi_handler_crisis_support
-> mission_hub

// ===========================================
// ACTIVE MISSION SUPPORT
// ===========================================

=== active_mission_handler_support ===
Agent HaX: What kind of support do you need? #delivery: professional, focused

+ [Intel refresh - what am I walking into?]
    Agent HaX: Current situation: [describes updated tactical picture] #delivery: reading live from the feeds
    Agent HaX: Changes from briefing: [notes differences]. Adapt accordingly.
    -> mission_hub

+ [Need security status update]
    Agent HaX: Security status: [describes guard patterns, surveillance state] #delivery: checking the feeds as they talk
    Agent HaX: Best infiltration window is in 12 minutes. That work for you?
    -> mission_hub

+ [Requesting abort confirmation]
    Agent HaX: You want to abort? Talk to me. What's the situation? #delivery: serious
    -> abort_request_discussion

+ [Just checking in]
    Agent HaX: All good. You're doing great. Operational tempo is solid. Keep it up. #delivery: reassuring
    ~ npc_agent_0x99_influence += 3
#influence_gained:3
    -> mission_hub

=== intel_update_active ===

Agent HaX: Current intel picture: ENTROPY activity level moderate. No indication they're aware of you. #delivery: analysing as they talk

Agent HaX: Target location status: [describes current state based on surveillance]

Agent HaX: Recommended approach: [tactical suggestion based on current intel]

+ [Acknowledge and proceed]
    Agent HaX: Roger. I'll keep monitoring. Call if situation changes.
    -> mission_hub

+ [Intel doesn't match what I'm seeing]
    Agent HaX: Explain. What are you seeing that I'm not? #delivery: immediately alert
    -> intel_discrepancy_resolution

+ [Request deeper analysis]
    Agent HaX: Give me two minutes. I'll pull additional sources... #delivery: fast, typing as they speak
    -> deep_intel_analysis

=== complicated_situation_support ===
Agent HaX: Okay. Complications are normal. We adapt. #delivery: calm under pressure

Agent HaX: Talk me through the specific complication. What changed?

+ [Explain the complication]
    You describe how the situation has become more complex.
    Agent HaX: Alright. That's not ideal, but it's manageable. Here's how we adjust... #delivery: processing it
    Agent HaX: Original approach failed. Time to build a new one.
    ~ npc_agent_0x99_influence += 5
#influence_gained:5
    -> adaptation_planning

+ [Multiple things going wrong]
    Agent HaX: Okay, let's triage. What's the most immediate problem? #delivery: focused
    -> crisis_triage

+ [I think I need to abort]
    Agent HaX: That's a valid option. Let's assess together. Walk me through your reasoning. #delivery: supportive
    -> abort_assessment

=== adaptation_planning ===
Agent HaX: New plan: [outlines adapted approach based on the complication]

Agent HaX: This should account for the changes you're seeing. Thoughts?

+ [Sounds good. Proceeding with adapted plan.]
    Agent HaX: Excellent. Execute when ready. I'm monitoring your six.
    -> mission_hub

+ [Still risky. What if it doesn't work?]
    Agent HaX: Fair concern. Backup plan: [outlines contingency]
    Agent HaX: You'll have options. That's what matters.
    -> mission_hub

+ [Got a better idea]
    Agent HaX: I'm listening. What are you thinking? #delivery: interested
    -> agent_alternative_plan

=== abort_request_discussion ===
Agent HaX: Okay. If you want to abort, we abort. Your judgment in the field is what matters. #delivery: taking it seriously

Agent HaX: But help me understand—is this "mission parameters changed beyond acceptable risk" or "something feels wrong"?

+ [Risk has exceeded acceptable parameters]
    Agent HaX: Operational assessment. Respected. I'll coordinate extraction. #delivery: agreeing
    Agent HaX: Netherton might push back, but I'll support your call. You're the one taking the risk.
    ~ npc_agent_0x99_influence += 8
#influence_gained:8
    #mission_aborted
    -> mission_hub

+ [Something feels wrong - can't explain it]
    Agent HaX: That's valid. Field intuition saves lives. Abort authorised. #delivery: trusting your instinct
    Agent HaX: We can analyze what felt wrong afterwards. Right now, get clear.
    ~ npc_agent_0x99_influence += 10
#influence_gained:10
    #mission_aborted_intuition
    -> mission_hub

+ [Actually, let me try one more thing first]
    Agent HaX: Okay. But the abort option stays on the table. I've got your back either way. #delivery: supportive
    -> mission_hub

=== intel_discrepancy_resolution ===
Agent HaX: Intel discrepancy is serious. Describe exactly what you're seeing. #delivery: very focused

You explain the difference between HaX's intel and ground truth.

Agent HaX: Okay. Either my feeds are compromised or ENTROPY changed something recently. #delivery: urgent

Agent HaX: Recommend trusting your eyes over my monitors. Proceed with extreme caution. I'm investigating the discrepancy.

{npc_agent_0x99_influence >= 50:
    Agent HaX: And Agent? Be careful. If my intel is wrong, you're more exposed than we thought. #delivery: concerned
    ~ npc_agent_0x99_influence += 5
#influence_gained:5
}

-> mission_hub

// ===========================================
// MISSION-SPECIFIC HANDLER BRIEFINGS
// ===========================================

=== mission_ghost_handler_briefing ===

Agent HaX: Ghost Protocol. High-stakes infiltration. Here's the handler support plan. #delivery: businesslike

Agent HaX: Before you go in: I'll have access to facility security feeds, external surveillance, and ENTROPY communication intercepts.

Agent HaX: During infiltration: I'll provide real-time guidance on security patrols, alert you to threats, guide route adjustments.

Agent HaX: If compromised: Emergency extraction protocols ready. Three waypoints prepared.

+ [How reliable is the security feed access?]
    Agent HaX: 85% confidence. Dr. Chen provided the access tools. They're good, but not perfect.
    Agent HaX: If feeds cut out, you'll need to go silent running. We've prepared for that contingency.
    -> mission_ghost_handler_briefing

+ [What if comms go down?]
    Agent HaX: Good question. If we lose comms: fall back to pre-planned exfiltration route Alpha.
    Agent HaX: I'll send periodic encrypted status pings. If you don't respond, I initiate extraction protocols.
    -> mission_ghost_handler_briefing

+ [Sounds solid. I'm confident in this plan.]
    Agent HaX: Good. Because I've run hundreds of handler ops, and this is one of my better plans. #delivery: with a slight smile
    Agent HaX: We've got this. Partnership.
    ~ npc_agent_0x99_influence += 5
#influence_gained:5
    -> mission_hub

=== mission_sanctuary_handler_plan ===
Agent HaX: Data Sanctuary defensive operation. Different from infiltration—we're protecting rather than penetrating.

Agent HaX: I'll be coordinating four agents plus security personnel. Central tactical coordinator role.

Agent HaX: Your position will be [describes defensive position]. If ENTROPY attempts breach, you respond to my directions.

Agent HaX: This requires trusting my tactical picture. I'll be seeing things you can't. Follow my instructions precisely.

+ [I trust your tactical judgment]
    Agent HaX: Thank you. Command is easier when agents trust the handler. #delivery: appreciative
    Agent HaX: I won't let you down.
    ~ npc_agent_0x99_influence += 8
#influence_gained:8
    -> mission_hub

+ [What if I see something you don't?]
    Agent HaX: Always report anomalies immediately. You're my eyes on the ground. #delivery: pleased by the question
    Agent HaX: I coordinate big picture. You provide ground truth. Both matter.
    -> mission_sanctuary_handler_plan

+ [Coordinating four agents sounds complex]
    Agent HaX: It is. But I've done multi-agent ops before. As long as everyone follows instructions, it works.
    Agent HaX: Just need everyone to trust the system. And me.
    -> mission_sanctuary_handler_plan

=== contingency_planning_discussion ===
Agent HaX: Contingencies! My favorite part of planning.

Agent HaX: For every mission, I plan at least three "what if" scenarios. #delivery: methodical, briefing

Agent HaX: What if you're detected? What if extraction fails? What if comms are compromised? What if everything goes perfectly but ENTROPY adapted?

Agent HaX: Adaptability over rigidity. Plans that can adapt. #delivery: smiling

+ [Walk me through the contingencies for this mission]
    Narrator: HaX walks you through the contingencies for this mission.
    ~ npc_agent_0x99_influence += 5
#influence_gained:5
    -> mission_hub

+ [This seems paranoid]
    Agent HaX: I've had too many operations go sideways. Paranoid preparation saves lives. #delivery: with a shrug in the voice
    Agent HaX: When you're in the field and things go wrong, you'll be glad we planned for it.
    -> mission_hub

+ [I appreciate the thoroughness]
    Agent HaX: That means a lot. Handlers live and die by preparation. #delivery: sincere
    Agent HaX: Knowing you value that preparation makes the late nights worth it.
    ~ npc_agent_0x99_influence += 8
#influence_gained:8
    -> mission_hub

// ===========================================
// DEBRIEFING
// ===========================================

=== operation_debrief ===
Agent HaX: Standard post-operation debrief. Walk me through it chronologically. #delivery: businesslike

+ [Provide thorough debrief]
    You provide a detailed account of the operation.
    Agent HaX: Good detail. This is exactly what I need for the after-action report. #delivery: taking notes as they listen
    {npc_agent_0x99_influence >= 40:
        Agent HaX: And more importantly—are you okay? Physically? Mentally?
        ~ npc_agent_0x99_influence += 3
#influence_gained:3
    }
    -> debrief_completion

+ [Give abbreviated version]
    Agent HaX: I need more detail for the report. What specific challenges did you encounter? #delivery: with a slight frown
    -> detailed_debrief_questions

+ [Ask if they want their perspective first]
    Agent HaX: Actually, yes. Let me tell you what I saw from handler perspective, then you fill gaps. #delivery: appreciating the question
    -> handler_perspective_debrief

=== rough_mission_debrief ===
Agent HaX: Yeah, I was watching. That got intense. #delivery: concerned

Agent HaX: Before we do the formal debrief—are you actually okay? Not the professional "I'm fine." The real answer.

+ [Be honest about the difficulty]
    You admit the mission was harder than expected and took a toll.
    Agent HaX: Thank you for being honest. That mission pushed limits. You handled it, but pushing limits has costs. #delivery: empathetic
    Agent HaX: Take additional recovery time. I'll handle Netherton if they push back. Your wellbeing matters.
    ~ npc_agent_0x99_influence += 15
#influence_gained:15
    ~ npc_agent_0x99_trust_moments += 1
    -> debrief_completion

+ [Downplay it professionally]
    Narrator: HaX sees straight through it.
    Agent HaX: Agent. I watched that mission. It was rough. Don't minimise it.
    Agent HaX: Acknowledging difficulty isn't weakness. It's accurate assessment.
    -> rough_mission_debrief

+ [Thank them for asking]
    Agent HaX: Of course I ask. I watched you face that. I care about more than mission success—I care about you. #delivery: sincere
    {npc_agent_0x99_influence >= 50:
        Agent HaX: You're not just an asset to manage. You're... a colleague I value. A friend, within the constraints of Protocol 47-Alpha. #delivery: hesitating
        ~ npc_agent_0x99_influence += 10
#influence_gained:10
    }
    -> debrief_completion

=== debrief_completion ===

Agent HaX: Debrief complete. After-action report will go to Netherton and operational archives. #delivery: wrapping up, businesslike

{mission_phase():
    Agent HaX: Mission status: another operation completed successfully.
    ~ total_missions_completed += 1
}

Agent HaX: You did good work, Agent. Really.

#debrief_complete
-> mission_hub

// ===========================================
// GENERAL OPERATIONAL DISCUSSIONS
// ===========================================

=== threat_landscape_update ===
Narrator: HaX brings up the classified threat dashboard.

Agent HaX: Current ENTROPY activity: [describes threat level based on mission count and patterns]

Agent HaX: Recent patterns suggest they're shifting tactics. More sophisticated network infiltration. Less brute force.

Agent HaX: We're adapting. Dr. Chen is developing new countermeasures. Netherton is adjusting operational protocols.

+ [Ask about specific threats]
    Narrator: HaX gives you a detailed threat analysis.
    -> mission_hub

+ [Express concern about escalation]
    Agent HaX: Yeah, me too. The escalation pattern is concerning. #delivery: serious
    Agent HaX: But that's why we're here. SAFETYNET exists to counter this. And we're getting better at it.
    ~ npc_agent_0x99_influence += 3
#influence_gained:3
    -> mission_hub

+ [Thank them for the update]
    Agent HaX: Situational awareness matters. Stay informed, stay effective. #delivery: agreeing
    -> mission_hub

=== operational_advice_from_handler ===
Agent HaX: Handler perspective on operations. What do you want to know?

+ [How to be a better field agent]
    Agent HaX: From handler perspective? Communicate clearly. Trust your handler's intel but verify with your eyes. Adapt when plans fail.
    Agent HaX: Best agents treat handlers as partners, not support staff. We succeed together or fail together.
    ~ professional_reputation += 1
    -> mission_hub

+ [What mistakes do agents make?]
    Agent HaX: Biggest mistake: not calling for help until it's too late. Pride gets people hurt. #delivery: thoughtful
    Agent HaX: Ask for support early. That's what handlers are for. We can't help if we don't know there's a problem.
    ~ professional_reputation += 1
    -> mission_hub

+ [How to work better with you specifically]
    Agent HaX: Honestly? You already work well with me. #delivery: appreciating the question
    Agent HaX: You communicate clearly. You trust my intel while using your judgment. You understand the partnership.
    {npc_agent_0x99_influence >= 50:
        Agent HaX: You're one of the best agents I've handled. And I've handled a lot.
        ~ npc_agent_0x99_influence += 8
#influence_gained:8
    }
    -> mission_hub

=== handler_tradecraft_discussion ===
Agent HaX: Handler tradecraft! The behind-the-scenes magic.

Agent HaX: Handlers balance multiple information streams—security feeds, ENTROPY intercepts, agent biometrics, tactical maps—and synthesize it into actionable guidance.

Agent HaX: We're pattern recognition engines. Spotting threats before they manifest. Identifying opportunities you can't see from your position.

Agent HaX: And honestly? A lot of it is managing stress. Yours and ours. Keeping calm when everything is chaotic.

+ [That sounds incredibly complex]
    Agent HaX: It is. But it's also what I'm good at. Turns out eight years of field experience translates well to handler work.
    Agent HaX: I know what you're experiencing because I've experienced it. That empathy makes me better at support.
    ~ npc_agent_0x99_influence += 5
#influence_gained:5
    -> mission_hub

+ [How do you manage your own stress?]
    Agent HaX: Varies. Swimming helps. Reading. Listening to rain sounds while pretending I'm not worried about agents in danger. #delivery: honestly
    {npc_agent_0x99_influence >= 40:
        Agent HaX: Conversations like this help too. Knowing the agents I support see me as more than a voice on comms.
        ~ npc_agent_0x99_influence += 8
#influence_gained:8
    }
    -> mission_hub

+ [Could you teach me handler skills?]
    Agent HaX: You want cross-training? Actually, that would make you a better field agent. Understanding both sides improves collaboration. #delivery: interested
    Agent HaX: I can set up some handler shadowing. You observe while I run someone else's operation. Educational for both roles.
    ~ professional_reputation += 2
    ~ npc_agent_0x99_influence += 10
#influence_gained:10
    #handler_training_offered
    -> mission_hub

// ===========================================
// STUB KNOTS - To be implemented
// ===========================================

=== deep_intel_analysis ===
Agent HaX: I'm pulling deeper intelligence sources now. Give me a moment... #delivery: analysing the data as they talk
Agent HaX: Alright, here's what I'm seeing from the extended analysis...
-> mission_hub

=== crisis_triage ===
Agent HaX: Okay, let's prioritise. First, secure your immediate position. Second, we assess escape routes. #delivery: focused, in triage mode
Agent HaX: Talk to me. What's the most pressing threat right now?
-> mission_hub

=== abort_assessment ===
Agent HaX: Let's walk through the abort decision together. What's driving this? #delivery: methodical
Agent HaX: Sometimes abort is the right call. Sometimes we just need to adapt. Let's figure out which this is.
-> mission_hub

=== agent_alternative_plan ===
Agent HaX: Okay, you have an alternative approach in mind. Walk me through it. #delivery: collaborative
Agent HaX: I'll assess feasibility from my end while you explain the concept.
-> mission_hub

=== detailed_debrief_questions ===
Agent HaX: I need you to walk me through the timeline step by step. #delivery: probing, detailed
Agent HaX: What happened first? What was your decision-making process at each critical point?
-> mission_hub

=== handler_perspective_debrief ===
Agent HaX: From my monitoring position, here's what I observed during your operation... #delivery: analytical
Agent HaX: There were moments where communication could have been clearer, but overall solid execution.
-> mission_hub
