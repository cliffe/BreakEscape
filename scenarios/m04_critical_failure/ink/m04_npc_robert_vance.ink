// ===========================================
// ROBERT VANCE - FACILITY MANAGER (ALLY NPC)
// (The character was Robert Chen in pass 1. His ids were renamed chen_* ->
//  vance_* on 2026-10-01 under the rename rule; see PUZZLE_CHAINS_PLAN.md §0.)
// Mission 4: Critical Failure
// Break Escape - Character Arc: Defensive → Alarmed → Committed Ally
// ===========================================

// Variables for tracking relationship and mission state
VAR vance_trust_level = 0 // Synced scenario global: Vance's trust/cooperation (0-100), read by the debrief; also raised by phone (m04_phone_robert_vance)
// Phase 4 dialogue C1 (D5-27): revealed_mission, scada_threat_confirmed,
// operatives_defeated and urgency_stage removed (never read here).
VAR vance_is_ally = false          // Full ally status activated
VAR vance_provided_keycard = false  // global; set ONLY by mappings when the card is really held: card_cloned (PASS 3 clone route) or item_picked_up:keycard (KO drop)
VAR plant_reader_seen = false      // global; set by HaX's room_entered:battery_hall_2 bark (PASS 3 P8)
VAR discussed_optigrid = false
VAR vance_met = false              // First meeting completed; re-talk lands in the hub
// PASS 4 fix 9: globals, read only. Hard evidence lets a cover-route player
// bring Vance in later, as HaX advises.
VAR anomaly_detected = false
VAR evidence_maintenance_logs_found = false
// Pass 5 (alignment minor): "What should I be doing?" reads the night as it is.
VAR attack_mechanism_known = false
VAR attack_prevented = false
// Pass 5 decision 1: the night crew can be warned. crew_warned is written with
// #set_global (synced); racks_vented is engine-owned. crew_discussed is a
// global: Vance has named the crew (the commit mention, or the cost talk).
VAR crew_warned = false
VAR racks_vented = false
VAR crew_discussed = false
// Round 4: Voltage down makes the alarm free (review M2). Read only.
// (The all_flags_in branch was dead once the gate went: puzzle chains R3-4.)
VAR voltage_neutralised = false
// Round 4 (browser m2): a re-entry line on the hub, skipped once right after a
// goodbye (m03 hub_quiet), so a re-talk doesn't open under a stale line.
VAR vance_quiet = false
// BP-5 (blind m04): "A few more questions" gave the same line every time it was picked, so it
// is once-only. Story-local, like vance_quiet.
VAR vance_more_asked = false
VAR vance_priority_asked = false   // local: "What should I be doing?" was asked once (survives reload; visit counts do not)
VAR vance_commits_seen = false     // local: the commit choices have been shown once (survives reload; visit counts do not)
VAR vance_reveal_counted = false   // local: the reveal's +30 trust counted once (a reopen must not farm it)
VAR vance_met_late = false         // local: first met after the shutdown or a vent; no reveal, no countdown
// Round 2: the workshop-card step in vance_priority.
VAR server_room_reached = false
VAR relay_card_cloned = false
VAR operative_relay_defeated = false
// m04 S6: globals read here (S1), plus once-only hub openers and replies.
VAR crew_hurt = false              // global; Dee taken, so eight behind the Hall 2 wall
VAR vance_spoken = false           // global; set on the first meeting
VAR robert_vance_ko = false        // global; read only
VAR vance_number_given = false     // global; the player offered to ring (cover route)
VAR vance_lied_escort = false      // global; read only (the call, m04_phone_robert_vance)
VAR vance_told_on_phone = false    // global; read only (the call)
VAR vance_lie_faced = false        // global; the hub opener after the lie ran once
VAR vance_phone_faced = false
VAR vance_vent_spoken = false
VAR vance_lie_answered = false
VAR vance_phone_answered = false
VAR vance_vent_answered = false

// External variables (set by game)
// The engine binds exactly six externals (person-chat-conversation.js:96-129):
// player_name, current_mission_id, npc_location, mission_phase,
// operational_stress_level, equipment_status.
// `current_time()` was declared here but is NOT bound and was never called --
// removed so nobody wires a call to it and gets a runtime error.
EXTERNAL player_name()

// ===========================================
// CONVERSATION 1: INITIAL MEETING (Task 1.2)
// Location: Administration Office
// Function: First encounter, establish relationship
// ===========================================

=== initial_meeting ===
// Re-talk after the first meeting lands in the resting hub, so the intro line
// and the task-complete tag below do not replay (lesson 21).
{vance_met: -> vance_hub}
#speaker:robert_vance
#complete_task:meet_robert_vance
// Scenario design n4: the player has spoken to him, even if they leave mid-meeting.
#set_global:vance_spoken:true
~ vance_spoken = true

// Vance looks up from desk, visibly tired and annoyed

// First met after the shutdown or a vent: the audit greeting and the reveal are out of date.
{
- attack_prevented and racks_vented:
    ~ vance_met_late = true
    ~ vance_vent_spoken = true
    Robert Vance: You'll be the audit. Somebody's hit the shutdown, too late for the {crew_hurt:eight|nine} of mine in Hall 2.
- attack_prevented:
    ~ vance_met_late = true
    Robert Vance: You'll be the audit. Somebody's just hit my shutdown, and every bank's isolated.
- racks_vented:
    ~ vance_met_late = true
    ~ vance_vent_spoken = true
    Robert Vance: You'll be the audit. Not now. Bank B's gone, and {crew_hurt:eight|nine} of mine were in Hall 2.
- else:
    A grid-safety audit at four in the morning. You regulator lot keep strange hours.
}

+ {attack_prevented} [That was me.]
    Robert Vance: Then you're no auditor. I'll want the whole story later.
    ~ vance_met = true
    ~ vance_quiet = true
    #exit_conversation
    -> vance_hub

+ {racks_vented and not attack_prevented} [I'll shut down the other banks.]
    {
    - attack_mechanism_known and anomaly_detected:
        Robert Vance: Then go. The shutdown's in the plant room.
    - else:
        Robert Vance: The shutdown won't arm till grid control has the reading and the method. Be quick.
    }
    ~ vance_met = true
    ~ vance_quiet = true
    #exit_conversation
    -> vance_hub

+ {not attack_prevented and not racks_vented} [Just doing the job, Mr Vance.]
    ~ vance_trust_level += 5
    # influence_increased
    -> vance_professional_response

+ {not attack_prevented and not racks_vented} [I apologise for the inconvenience. I know this is unexpected.]
    ~ vance_trust_level += 5
    # influence_increased
    -> vance_apologetic_response

+ {not attack_prevented and not racks_vented} [There have been concerns about this facility. I need to conduct a thorough review.]
    ~ vance_trust_level += 5
    # influence_increased
    -> vance_defensive_response

// F6 (post-rework playtest): the honest route was four screens deep. It is on
// the first screen now, still opt-in, still the same two-step reveal.
+ {not attack_prevented and not racks_vented} [This isn't an audit, Mr Vance. We need to talk in private.]
    -> early_reveal_opportunity

=== vance_professional_response ===
#speaker:robert_vance

Right. I run a tight ship here, on a tighter budget.

Tick your boxes and let's be quick about it. I've a plant to keep running.

+ [I'll need the staff records.]
    -> access_request
+ [Tell me about the recent maintenance work.]
    ~ discussed_optigrid = true
    -> maintenance_question

=== vance_apologetic_response ===
#speaker:robert_vance

// Vance's expression softens slightly

I appreciate that. I know you're only doing your job.

It's just, we're short-staffed, short of money, and now an audit four hours early.

+ [I know the pressure you're under. I'll be quick.]
    ~ vance_trust_level += 10
    # influence_increased
    -> vance_cooperation_gained

+ [Anything out of the ordinary lately?]
    -> concerns_question

=== vance_defensive_response ===
#speaker:robert_vance

// Vance becomes defensive

Concerns? We passed our last three inspections clean.

Safety record's spotless. Who've you been listening to?

+ [Routine, that's all. Can I see the staff records?]
    -> access_request_reluctant

+ [I should be straight with you about why I'm really here.]
    -> early_reveal_opportunity

=== access_request ===
#speaker:robert_vance

~ vance_trust_level += 3
# influence_increased

Staff records? Fine. We've nothing to hide.

-> vance_provides_access

=== access_request_reluctant ===
#speaker:robert_vance

// Vance reluctantly agrees

Fine. But this had better be routine. I run this place on a skeleton crew, and it keeps two hundred and forty thousand people on power.

-> vance_provides_access

=== maintenance_question ===
#speaker:robert_vance

~ vance_trust_level += 5
# influence_increased

Maintenance? OptiGrid came in on the ninth, control-system upgrades.

Cards worked, they quoted an order number. I've still not found the order.

+ [I'd like to see those access logs.]
    ~ vance_trust_level += 5
    # influence_increased
    -> optigrid_interest

+ [Any other contractors in lately?]
    -> contractors_inquiry

=== optigrid_interest ===
#speaker:robert_vance

// Vance shows slight concern at specific interest

I can pull those. They checked out, proper credentials.

Is there a problem?

+ [Just being thorough.]
    -> vance_provides_access

+ [There's something you need to know.]
    -> early_reveal_opportunity

=== contractors_inquiry ===
#speaker:robert_vance

Just OptiGrid this month. Budget cuts, essential work only.

Which is why an audit at this hour is the last thing I need. We do what we can with what we've got.

-> vance_provides_access

=== concerns_question ===
#speaker:robert_vance

Unusual? Only the OptiGrid records. I'd like you to look at them.

+ [I will. Part of the inspection.]
    -> vance_provides_access

+ [There's something we should talk about in private.]
    -> early_reveal_opportunity

=== vance_cooperation_gained ===
#speaker:robert_vance

// Vance relaxes, becomes cooperative

Alright. What do you need?

Staff records, OptiGrid's job logs, anything off this desk.

-> vance_provides_access

=== vance_provides_access ===
#speaker:robert_vance

// PASS 3 P2: no card is handed over. A regulator is escorted, not carded, so
// the player copies Vance's prox card with the m03 cloner (by design).
{not vance_provided_keycard:
    A regulator gets escorted, not carded.
}

The workshop's on the contractors' cards. I can't clear it for you. The plant room's high-voltage, authorised persons only.

-> vance_provides_access_choices

// Separate knot so the choices are knot-level (choices inside a {cond:} block
// don't gather reliably) and so a resumed clone lands on a choice-owning knot.
=== vance_provides_access_choices ===
// Round 2: no #speaker here. On a choices-only knot the tag printed an empty
// "None: " line before the choices (playtest issue 7).

+ {not vance_provided_keycard} [(Use the cloner.) Lean in over the site map, close enough to read his lanyard.]
    -> vance_clone_cover

// STICKY. This knot is reached from contractors_inquiry, concerns_question,
// vance_cooperation_gained and vance_accepts_audit. As once-only choices, a
// second arrival found the first two consumed and the third gated off, leaving
// an empty choice list and running out of content -- the cause of all 601
// failing paths in this file.
+ [Thank you. I'll start on the staff records.]
    -> initial_meeting_end_professional

+ [I appreciate it, Mr Vance.]
    ~ vance_trust_level += 5
    # influence_increased
    -> initial_meeting_end_grateful

+ {discussed_optigrid} [Before I start. Those OptiGrid technicians. I need the full picture.]
    -> optigrid_details_request

=== optigrid_details_request ===
#speaker:robert_vance

Three of them, in and out since the ninth. Network work and SCADA optimisation, they said.

They didn't want an escort, either. What's your concern?

+ [Nothing yet. Just building a picture.]
    -> initial_meeting_end_professional

+ [We should talk about what's really going on here.]
    -> early_reveal_opportunity

// ===========================================
// CLONE KNOTS (PASS 3 P2). m03 shape (m03_npc_victoria.ink:352-367):
// narration first, the tag on a throwaway line (action tags run before their
// block's text, and starting the RFID minigame ends this chat), then a separate
// debrief knot that opens with the result and ends on a choice. A cancelled
// clone returns here with vance_provided_keycard still false, so the clone
// choice simply reappears as the retry.
// ===========================================

=== vance_clone_cover ===
#speaker:robert_vance
~ vance_met = true
Narrator: You lean over the site map on his desk while he talks, close enough for the cloner on your hip to reach his lanyard.
#clone_keycard:facility_keycard_level1
Narrator: He keeps talking.
-> vance_clone_cover_debrief

=== vance_clone_cover_debrief ===
#speaker:robert_vance
{vance_provided_keycard:
    Narrator: The cloner buzzes once against your hip. Old prox. It didn't even have to work for it.
- else:
    Narrator: The cloner didn't get a clean read.
}
-> vance_provides_access_choices

=== vance_clone_ally ===
#speaker:robert_vance
Robert Vance: I'm not handing it over. Copy it. It's a Level 1: halls and offices, nothing more.
Narrator: You hold the cloner up to his lanyard.
#clone_keycard:facility_keycard_level1
Narrator: He watches the screen like it might bite.
-> vance_clone_ally_debrief

=== vance_clone_ally_debrief ===
#speaker:robert_vance
{vance_provided_keycard:
    Narrator: The cloner buzzes once. Old prox. It didn't even have to work for it.
    Robert Vance: That's uncomfortably easy. We were meant to replace those readers this year.
- else:
    Narrator: The cloner didn't get a clean read.
}
+ {not vance_provided_keycard} [Try again.]
    -> vance_clone_ally
+ [Right. Going.]
    -> vance_commits_exit

=== vance_clone_hub ===
#speaker:robert_vance
~ vance_met = true
{vance_is_ally:
    Robert Vance: Go on. Copy it.
- else:
    Narrator: You ask about the site map again, and stand close while he answers.
}
#clone_keycard:facility_keycard_level1
Narrator: The cloner reads.
-> vance_clone_hub_debrief

=== vance_clone_hub_debrief ===
#speaker:robert_vance
{vance_provided_keycard:
    Narrator: The cloner buzzes once. You've got his card.
- else:
    Narrator: The cloner didn't get a clean read.
}
-> vance_hub

=== initial_meeting_end_professional ===
#speaker:robert_vance

~ vance_met = true

Anything else, I'm at the ops desk. Watching the screens.

// TRIGGERS: Task 1.2 completion

~ vance_quiet = true
#exit_conversation
-> vance_hub

=== initial_meeting_end_grateful ===
#speaker:robert_vance

~ vance_met = true
~ vance_trust_level += 5
# influence_increased

Of course. And... if you find anything, come to me.

This place is mine to answer for. I'd rather hear it from you than from the fire brigade.

~ vance_quiet = true
#exit_conversation
-> vance_hub

// ===========================================
// RESTING HUB
// Reached after the first meeting on every path. Sticky choices, state-aware,
// always at least one -- so re-approaching Vance at the ops desk never replays
// the intro and never runs dry. Phone support (m04_phone_robert_vance) carries
// the deeper SCADA guidance once he is an ally.
// ===========================================

=== vance_hub ===
// Round 2: no #speaker here. On a choices-only knot the tag printed an empty
// "None: " line before the choices (playtest issue 7).
{
- vance_quiet:
    ~ vance_quiet = false
- vance_lied_escort and not vance_lie_faced:
    ~ vance_lie_faced = true
    #set_global:vance_lie_faced:true
    Robert Vance: Gareth's not with you. Who are you?
- vance_told_on_phone and not vance_phone_faced:
    ~ vance_phone_faced = true
    Robert Vance: You said it on the phone. Now tell me the rest.
- racks_vented and not vance_vent_spoken:
    ~ vance_vent_spoken = true
    Robert Vance: {crew_warned: Bank B's gone. My lot are out.|{crew_hurt:Eight|Nine} of mine were in Hall 2.}
- vance_is_ally:
    Robert Vance: {&What do you need?|Go on.|Aye?}
- else:
    Robert Vance: {&Something else?|Yes?|Make it quick.}
}
// P4c-3: a hub entry without the first meeting (a restored or seeded vance_met)
// still counts as having found him. Completing a done task is a no-op.
#complete_task:meet_robert_vance

// Flat knot-level choices with conditions (choices inside a {cond: ...} block
// don't gather reliably). At least one is always available in every state.
// Safety net (M3, PASS 3 P2): copy the Level 1 card if no path did. Covert
// wording on the cover route so the hub doesn't blow the cover.
+ {not vance_provided_keycard and not vance_is_ally} [(Use the cloner.) Ask about the site map again, and stand close to his lanyard.]
    -> vance_clone_hub

+ {not vance_provided_keycard and vance_is_ally} [Let me copy your card.]
    -> vance_clone_hub

// PASS 3 P8: the plant-room reader. Only an ally tells you whose print and where.
+ {plant_reader_seen and vance_is_ally} [The plant room's on a fingerprint reader.]
    Robert Vance: HV room. Authorised persons only, and tonight that's me.
    -> vance_plant_reader_ally

+ {plant_reader_seen and not vance_is_ally} [The plant room's on a fingerprint reader.]
    Robert Vance: Aye, it reads prints. Authorised persons only. It's an HV room, and you're the regulator.
    -> vance_hub

+ {vance_is_ally} [What should I be doing right now?]
    -> vance_priority

// Pass 5 decision 1: the night crew. Vance raises the cost before he acts; the
// choice stays open until it's taken, a bank vents, or the shutdown goes in.
+ {vance_is_ally and (anomaly_detected or attack_mechanism_known) and not crew_warned and not crew_discussed and not racks_vented and not attack_prevented} [Is anyone working in the halls tonight?]
    -> vance_crew_offer

+ {vance_is_ally and crew_discussed and (anomaly_detected or attack_mechanism_known) and not crew_warned and not racks_vented and not attack_prevented} [Sound the evacuation. Get the night crew out.]
    -> vance_crew_sound

+ {vance_is_ally and not attack_prevented} [Stay on the ops desk. I'll call if I need the engineering side.]
    Robert Vance: I'm not going anywhere. Call the moment you're moving.
    ~ vance_quiet = true
    #exit_conversation
    -> vance_hub

// Blind run A (m1): after the shutdown the line above still sent the player in.
+ {vance_is_ally and attack_prevented} [I'm sweeping the site before I call it in. Stay on the desk.]
    Robert Vance: Aye. I'll sit here and watch that needle come down.
    ~ vance_quiet = true
    #exit_conversation
    -> vance_hub

// m04 S6: one short answer to each once-only opener.
+ {vance_lie_faced and not vance_lie_answered} [Sorry. I couldn't say who I was.]
    ~ vance_lie_answered = true
    Robert Vance: Say it here, then. All of it.
    -> vance_hub

+ {vance_phone_faced and not vance_phone_answered} [I'm alone, and I had my reasons.]
    ~ vance_phone_answered = true
    Robert Vance: Then give me them. OptiGrid think you've gone home.
    -> vance_hub

+ {vance_vent_spoken and not vance_vent_answered} [I'm sorry.]
    ~ vance_vent_answered = true
    {attack_prevented:
        Robert Vance: Sorry won't bring Bank B back.
    - else:
        Robert Vance: Sorry won't cool the other two banks. Go.
    }
    -> vance_hub

// PASS 4 fix 9: the reveal is no longer locked to the first meeting. With
// hard evidence in hand, a cover-route player can drop the cover here.
+ {not vance_is_ally and anomaly_detected and not attack_prevented and not vance_met_late} [I'm not the regulator. Your Hall 1 dial reads 61. Your screen says 28.]
    -> vance_early_reveal

+ {not vance_is_ally and not anomaly_detected and evidence_maintenance_logs_found and not attack_prevented and not vance_met_late} [I'm not the regulator. That OptiGrid crew you emailed about is still in your building.]
    -> vance_early_reveal

// Struggling run A (F4): a cover-route player with the attack mapped but no dial
// and no logs could not drop the cover, so HaX's crew text had nowhere to go.
+ {not vance_is_ally and not anomaly_detected and not evidence_maintenance_logs_found and attack_mechanism_known and not attack_prevented and not vance_met_late} [I'm not the regulator. They're inside your control network, and I can prove it.]
    -> vance_early_reveal

+ {not vance_is_ally and not vance_more_asked and not (vance_met_late and attack_prevented)} [A few more questions about the facility.]
    ~ vance_more_asked = true
    {racks_vented:
        Robert Vance: Quickly, then. Two banks left and one of me.
    - else:
        Robert Vance: Quickly, then. Three banks{not crew_warned:, {crew_hurt:eight|nine} on the module swap in Hall 2,} and one of me.
    }
    -> vance_hub

// m04 S6 (cover route only): the number he will ring when OptiGrid calls him.
+ {not vance_is_ally and not vance_number_given and vance_spoken and not robert_vance_ko and not vance_met_late} [If anything turns up, ring me.]
    ~ vance_number_given = true
    #set_global:vance_number_given:true
    Robert Vance: Good idea. Give me your number. In case I need you.
    -> vance_hub

+ {not vance_is_ally} [That's all for now.]
    Robert Vance: Right. I'll be at the ops desk.
    ~ vance_quiet = true
    #exit_conversation
    -> vance_hub

=== vance_priority ===
{vance_priority_asked:
    Robert Vance: {&Nothing's changed at my end.|Same answer, I'm afraid.|I'd tell you if it had.}
}
{
- attack_prevented:
    Robert Vance: The banks are isolated and the needle's coming down. Go and see what they left behind.
- not anomaly_detected:
    Robert Vance: My screens all read the same feed. Check the racks against something that isn't on it. There's an old dial on the Rack Bank C wall in Hall 1.
- not server_room_reached and not (relay_card_cloned or operative_relay_defeated):
    Robert Vance: The workshop wants a Level 2 card, and mine's only Level 1. Their contractors had Level 2.
- not attack_mechanism_known:
    Robert Vance: The workshop. If they got onto my network, it was through the jump server in there.
- else:
    Robert Vance: You know what they did. My hydrogen readout's still climbing.
    Robert Vance: Get to the hardwired shutdown. Software won't save us.
}
~ vance_priority_asked = true
-> vance_hub

=== vance_crew_offer ===
~ crew_discussed = true
Robert Vance: {crew_hurt:Eight|Nine}. The module-swap crew, behind the inverter wall in Hall 2, till six. OptiGrid wanted the halls clear from midnight. I said no.
Robert Vance: I can sound the evacuation from this desk. Klaxon and strobes in every hall.
{
- voltage_neutralised:
    Robert Vance: Whoever was in my plant room isn't listening any more. It costs you nothing.
- attack_mechanism_known:
    Robert Vance: Whoever's in my plant room hears it too. Your clock's running anyway. All it costs you now is surprise.
- else:
    Robert Vance: Whoever's in my plant room hears it too. He'll not wait for morning.
}
-> vance_crew_choices

=== vance_crew_choices ===
+ [Sound it. Get them out.]
    -> vance_crew_sound
+ [Not yet. Let me get closer to Voltage first.]
    Robert Vance: Your call. It's on this desk when you want it.
    -> vance_hub

=== vance_crew_sound ===
#set_global:crew_warned:true
~ crew_warned = true
Robert Vance: Sounding it now.
Narrator: Somewhere past the walls a klaxon starts, and the strobes in the corridor go white.
Robert Vance: Gareth's on the radio. {crew_hurt:Eight|Nine} of them, out through Hall 1.
-> vance_hub

=== vance_plant_reader_ally ===
// Round 2: no #speaker here. On a choices-only knot the tag printed an empty
// "None: " line before the choices (playtest issue 7).
+ [Then come and open it.]
    Robert Vance: With whoever's on the other side? And somebody has to stay on this desk.
    Robert Vance: They didn't need me on the ninth. I log every round on the Hall 1 panel. They'll have lifted it off that. Do what they did.
    Robert Vance: One finger, no second check. We'll be fixing that.
    -> vance_hub
+ [Understood.]
    -> vance_hub

// ===========================================
// EARLY REVEAL OPTION
// Player can choose to reveal mission early
// ===========================================

=== early_reveal_opportunity ===
#speaker:robert_vance

// Vance looks concerned

Alright. You've got my attention. What's this really about?

+ [You deserve the truth. ENTROPY are inside your facility.]
    -> vance_early_reveal

+ [Nothing. Just being cautious. Let's continue the inspection.]
    -> vance_maintains_cover

=== vance_early_reveal ===
#speaker:robert_vance

{ not vance_reveal_counted:
    ~ vance_reveal_counted = true
    ~ vance_trust_level += 30
    # influence_increased
}

Narrator: You drop the cover and tell him who you work for. ENTROPY operatives are inside his facility, and his battery storage is the target.

// Vance's face goes pale, sits down heavily

...What?

ENTROPY. Here. In my plant.

+ [Deadly serious. At least three of them, and your battery systems are the target.]
    ~ vance_trust_level += 10
    # influence_increased
    -> vance_processes_threat

+ [Those OptiGrid technicians. That was them. Never contractors.]
    ~ vance_trust_level += 5
    # influence_increased
    -> vance_optigrid_realization

=== vance_processes_threat ===
#speaker:robert_vance

My God. Two hundred and forty thousand people on this grid.

How long have we got?

+ {not attack_prevented and not racks_vented} [Our intelligence puts the attack at 0800.]
    -> vance_timeline_reaction

+ [I can stop it, but I need your help.]
    -> vance_commits_immediately

=== vance_optigrid_realization ===
#speaker:robert_vance

~ vance_trust_level += 10
# influence_increased

// Vance's expression shows horror and guilt

My readers let them in, and I never once rang the firm.

+ [You couldn't have known. The credentials were forged. Stop them with me now.]
    ~ vance_trust_level += 15
    # influence_increased
    -> vance_commits_to_helping

+ [This isn't on you. Help me stop them. That's what matters.]
    ~ vance_trust_level += 10
    # influence_increased
    -> vance_commits_to_helping

=== vance_timeline_reaction ===
#speaker:robert_vance

~ vance_trust_level += 5
# influence_increased

// Checks clock, does mental calculation

That's under four hours.

Right. Then I'd best stop sitting here.

-> vance_commits_to_helping

=== vance_commits_immediately ===
#speaker:robert_vance

~ vance_trust_level += 15
# influence_increased

// Vance stands, determined

Tell me what you need. Anything.

-> vance_commits_to_helping

=== vance_commits_to_helping ===
#speaker:robert_vance

~ vance_is_ally = true
~ vance_trust_level += 20
# influence_increased

You'll have the halls. And I know the SCADA side better than they do.

I'll have the access logs and the monitoring up from here.

Come back to the ops desk when you need me.

// M2: he names the night crew here, with his reason to hold the alarm until
// there is a real reading. crew_discussed retires the "anyone working" ask.
~ crew_discussed = true
{
- racks_vented:
    Robert Vance: I had {crew_hurt:eight|nine} in Hall 2. Two banks left. Don't let them have those as well.
- crew_hurt:
    {anomaly_detected or attack_mechanism_known:
        Robert Vance: I've eight in Hall 2 till six. You've got the proof. Say the word and I'll sound it.
    - else:
        Robert Vance: I've eight on the module swap in Hall 2 till six. Pull them now and OptiGrid knows we're onto them. Bring me a real reading and I'll sound it.
    }
- else:
    {anomaly_detected or attack_mechanism_known:
        Robert Vance: I've nine in Hall 2 till six. You've got the proof. Say the word and I'll sound it.
    - else:
        Robert Vance: I've nine on the module swap in Hall 2 till six. Pull them now and OptiGrid knows we're onto them. Bring me a real reading and I'll sound it.
    }
}

// M4: meeting done once he has committed, before the clone choices. Not at
// the start of the meeting: a mid-talk close would then skip the reveal.
~ vance_met = true

// PASS 3 P2: the ally paths bypass vance_provides_access, so the card is copied
// here (12 ally paths, M3). The exit is its own knot so the clone can't share
// a block with #exit_conversation.
-> vance_commits_choices

=== vance_commits_choices ===
// Round 2: no #speaker here. On a choices-only knot the tag printed an empty
// "None: " line before the choices (playtest issue 7).
// Phase 4 dialogue C1 (D5-25): a re-entry line, after the first arrival.
{vance_commits_seen:
    Robert Vance: Right. What else?
}
~ vance_commits_seen = true
+ {not vance_provided_keycard} [I'll need into the halls.]
    -> vance_clone_ally
// Blind m04: telling him the truth is what puts the evacuation in his hands, so
// the player is offered it here, not only on a later visit to the hub. Same
// knots and recorded lines as the hub's topic.
+ {(anomaly_detected or attack_mechanism_known) and not crew_warned and not crew_discussed and not racks_vented and not attack_prevented} [Is anyone working in the halls tonight?]
    -> vance_crew_offer
+ {crew_discussed and (anomaly_detected or attack_mechanism_known) and not crew_warned and not racks_vented and not attack_prevented} [Sound the evacuation. Get the night crew out.]
    -> vance_crew_sound
+ [I'm going.]
    -> vance_commits_exit

=== vance_commits_exit ===
#speaker:robert_vance
// TRIGGERS: Task 1.2 completion, vance_is_ally activated early
~ vance_met = true
~ vance_quiet = true
// Phase 4 dialogue C1 (D5-20): he answers the player's "I'm going."
Robert Vance: Go. I'll be on the desk.
#exit_conversation
-> vance_hub

=== vance_maintains_cover ===
#speaker:robert_vance

// Vance looks confused but lets it go

Alright. If you say so.

-> initial_meeting_end_professional
