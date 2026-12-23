// ===========================================
// Mission 5: Closing Debrief - Act 3
// Reflects on player choices and mission outcome.
//
// PASS 2:
// - The case is read from found_* booleans and flags. evidence_level and
//   lore_collected never counted (the engine assigns setVariable values
//   literally), so every run used to land in the "thin case" branch.
// - Each ending has its own authored branch; combat_nonlethal no longer
//   borrows the "he lawyered up" text, and the combat_lethal branch matches
//   what the player actually did (left him on the floor).
// - The Recruiter's offer now has a consequence here and in the credits.
// - Meta references ("Mission 6", "Missions 6 through 10") are in-world.
// - Linear person-chat cutscene (hidden NPC, the m02/m04 pattern): it ends
//   the mission, so it terminates at END. debrief_played stops a replay.
// - Canon (review M2): SAFETYNET has no arrest powers. Torres is handed to
//   the police via Patricia; sentencing is not SAFETYNET's to promise.
//
// PASS 4 (design review fixes 1, 2, 5):
// - Friendly knockouts are acknowledged and cost handler_trust; lines that
//   named Patricia branch on patricia_ko.
// - The briefing answer is held against the night (case strength, KOs).
// - A recap of the warning signs the player actually found, and the
//   "someone else's trust" line.
// - The TalentStack list is only claimed for SAFETYNET when the deal was
//   not taken, so the Recruiter reckoning can't contradict an earlier line.
// - Public exposure costs SAFETYNET its deniability (canon,
//   universe_bible/02_organisations/safetynet/overview.md, "The Shadow War").
// ===========================================

// Act 1 (opening)
VAR player_approach = "" // cautious, aggressive, diplomatic
VAR knows_full_stakes = false
VAR handler_trust = 50 // Synced scenario global: HaX's confidence (0-100), built up in the briefing; also raised by m05_insider_trading_opening

// Act 2 (the case)
VAR found_pamphlet = false
VAR found_incident_log = false
VAR found_vetting_file = false
VAR found_medical_bills = false
VAR found_torres_journal = false
VAR found_upload_schedule = false
VAR found_manifest = false
VAR flag3_submitted = false
VAR flag4_submitted = false
VAR escalation_fired = false // Synced scenario global: Torres started the upload early (first server-room entry)

// Act 3 (confrontation)
VAR final_choice = "" // turn_double_agent, arrest, combat_nonlethal, combat_lethal, public_exposure
VAR confront_stance = "" // sympathetic or hardline
VAR elena_treatment_funded = false
VAR recruiter_deal_offered = false
VAR recruiter_deal_accepted = false
VAR recruiter_deal_decided = false
VAR found_pipeline_list = false
VAR debrief_played = false
VAR recruiter_threat_made = false // Synced scenario global: the Recruiter threatened a call to QDC's chief executive
VAR recruiter_deal_confessed = false
VAR recruiter_discussed = false // Synced scenario global: the player told HaX about the Recruiter's call (set by m05_phone_agent_0x99 topic_recruiter)
VAR found_stand_down_email = false
VAR envelope_posted = false // Synced scenario global (S6): Torres posted the TalentStack envelope on the turn route; set by the scenario
VAR envelope_taken = false // Synced scenario global: the player holds the TalentStack envelope; set on pickup
VAR patricia_cabinet_picked = false // Synced scenario global (S6): the player picked Patricia's filing cabinet; set by m05_npc_patricia_morgan

VAR player_name = "Agent 0x00"

// Knockouts (synced from scenario globals)
VAR patricia_ko = false
VAR owen_ko = false
VAR lisa_ko = false
VAR halloran_ko = false
VAR thandiwe_ko = false
VAR niamh_ko = false
VAR bernadette_ko = false

// Whodunnit (PASS 4)
VAR found_door_log = false
VAR halloran_accused = false
VAR ashworth_lead_texted = false // Synced scenario global (D136 a): Ben Ashworth's lead was texted to the player; latched by a HaX event mapping when either Ashworth lead is found
VAR ashworth_named = false // Synced scenario global: Ben Ashworth was named to Patricia or HaX, with or without the log
VAR door_log_reasoned = false
VAR halloran_questioned = false
VAR found_halloran_vetting = false

// PASS 5 (D1): Torres named before flag 3 (set by HaX's torres_identified mapping)
VAR named_before_portal = false
// PASS 5 R2 (B2): a wrong reason was given before the right one
VAR torres_reason_guessed = false
VAR torres_called_in = false // Synced scenario global (struggling run A, D1): the player backed off a hostile Torres and HaX sent Security (final_choice "arrest"); set by m05_phone_agent_0x99
VAR torres_fight_offered = false // Synced scenario global (scenario design R1, m2): Torres turned on the player from the fight line, set in combat_offer; read by the debrief
VAR door_log_hinted = false // Synced scenario global (puzzle R1, P1/D-D): HaX spelled out the front-door method; bars the early-naming reward
VAR door_log_reasoned_first = false // Synced scenario global (pass 5 R3-1): the front-door reason given in a reason menu, before the naming; set only in the *log_reason_right knots. The early-naming reward reads this, not door_log_reasoned

=== function friendly_kos()
~ temp n = 0
{patricia_ko:
    ~ n = n + 1
}
{owen_ko:
    ~ n = n + 1
}
{lisa_ko:
    ~ n = n + 1
}
{halloran_ko:
    ~ n = n + 1
}
{thandiwe_ko:
    ~ n = n + 1
}
{niamh_ko:
    ~ n = n + 1
}
{bernadette_ko:
    ~ n = n + 1
}
~ return n

=== function indicators_found()
~ temp n = 0
{found_medical_bills or found_vetting_file:
    ~ n = n + 1
}
{found_incident_log or found_door_log:
    ~ n = n + 1
}
{found_pamphlet:
    ~ n = n + 1
}
{found_stand_down_email or found_vetting_file:
    ~ n = n + 1
}
~ return n

=== function case_strength()
~ temp n = 0
{found_pamphlet:
    ~ n = n + 1
}
{found_incident_log:
    ~ n = n + 1
}
{found_vetting_file:
    ~ n = n + 1
}
{found_medical_bills:
    ~ n = n + 1
}
{found_torres_journal:
    ~ n = n + 1
}
{found_upload_schedule:
    ~ n = n + 1
}
{found_manifest:
    ~ n = n + 1
}
{flag3_submitted:
    ~ n = n + 1
}
{flag4_submitted:
    ~ n = n + 1
}
{found_door_log:
    ~ n = n + 1
}
~ return n

// ===========================================
// DEBRIEF START
// ===========================================

=== start ===
~ debrief_played = true
// PASS 4 fix 5: HaX's trust reflects the night, not only the briefing and
// the Recruiter. The debrief owns this value; debrief_played stops a rerun.
{patricia_ko:
    ~ handler_trust = handler_trust - 15
}
{owen_ko:
    ~ handler_trust = handler_trust - 10
}
{lisa_ko:
    ~ handler_trust = handler_trust - 10
}
{halloran_ko:
    ~ handler_trust = handler_trust - 10
}
{thandiwe_ko:
    ~ handler_trust = handler_trust - 10
}
{niamh_ko:
    ~ handler_trust = handler_trust - 10
}
{bernadette_ko:
    ~ handler_trust = handler_trust - 10
}
{final_choice == "combat_lethal":
    ~ handler_trust = handler_trust - 20
}
{final_choice == "public_exposure":
    ~ handler_trust = handler_trust - 10
}
{halloran_accused:
    ~ handler_trust = handler_trust - 10
}
#speaker:narrator
// DEBRIEF TRIM (office_life/DEBRIEF_TRIM_HANDOVER.md): the debrief is the fate, the
// upload bar, who was hurt, one lesson, the Recruiter reckoning and the hook to m06.
// Cut: bar reaction, the portal and fix-whose-job beats, the training-file sign list,
// per-route flavour choices, the cells list and the closing reflection choices.
Narrator: SAFETYNET headquarters. HaX has your report up on the screen.

-> mission_outcome_assessment

// ===========================================
// THE CASE
// ===========================================

=== mission_outcome_assessment ===
#speaker:agent_0x99

// Round 2: the top praise needs a clean route and a full file.
{
- case_strength() >= 8 and found_pamphlet and not halloran_accused:
    Agent HaX: It's the best file we've had on the Initiative. Motive, means, the Architect's signature and the Recruiter's calling card.
- halloran_accused and case_strength() >= 7:
    Agent HaX: The file's strong now. It went through an innocent woman on the way, and that's in it too.
- case_strength() >= 4:
    Agent HaX: You built enough to move, and you closed it. There are gaps in the file, but it'll stand.
- else:
    Agent HaX: You stopped the upload. The file behind it is thin. The police will get what we send them, and it won't be much.
}

// m05 lift C12: Torres's early push, said once before the bar. The Halloran route has its own cost line below.
{escalation_fired and not halloran_accused:
    Agent HaX: Torres started pushing before his window, so most of it was gone before you reached him.
}

// PASS 5 (D1, D2): the bar in Torres' scene, and what a wrong accusation cost.
{
- halloran_accused:
    Agent HaX: The final upload stopped at ninety-nine per cent. Most of the rotation windows were in the last of it, and they never went.
    Agent HaX: One region's window did go. When Security moved on Dr Halloran, he brought the upload forward. The Home Office is re-keying the East of England a month early.
// Struggling run A (D1): Security's breaker stopped it, at 99.
- torres_called_in:
    Agent HaX: The final upload stopped at ninety-nine per cent, when the data-centre breaker went. The rotation windows were in the last of it, and they never went.
    Agent HaX: One per cent was all they were missing. Without it, what they have is a very expensive paperweight.
- named_before_portal:
    Agent HaX: The final upload stopped at ninety-one per cent. The rotation windows were in the last of it, and they never went.
    Agent HaX: Without those, what they have is a very expensive paperweight.
- else:
    Agent HaX: The final upload stopped at ninety-seven per cent. The rotation windows were in the last of it, and they never went.
    Agent HaX: Without those, what they have is a very expensive paperweight.
}

-> the_night

// ===========================================
// WHO WAS HURT, AND THE LESSON
// ===========================================

=== the_night ===
#speaker:agent_0x99

// PASS 4 (whodunnit): how the player read the badge log.
{
- halloran_accused:
    Agent HaX: Dr Halloran spent the evening suspended on your word. She was in Zurich the night that log names.
    Agent HaX: She's lodged a complaint, and she's right to.
// Struggling run A (D3): a wrong name or reason (with or without the log reasoning).
- torres_reason_guessed:
    Agent HaX: You gave a wrong name or a wrong reason before the right one. That's in the report.
}

{patricia_ko:
    Agent HaX: Patricia Morgan spent the night in hospital. She's the one who got you into that building. She wants to know why, and so do I.
}
{patricia_cabinet_picked and not patricia_ko:
    Agent HaX: Patricia says you went through her cabinet. She also says she'd have opened it for you.
}
{owen_ko:
    Agent HaX: Owen Gallagher has a concussion. He'd have given you anything you asked for.
}
{lisa_ko:
    Agent HaX: Lisa Park ran the collection for Elena. She's off work with a head injury.
}
// PASS 5 R2 (m6): turned, Torres goes back to work.
{halloran_ko:
    {final_choice == "turn_double_agent":
        Agent HaX: Dr Halloran is off work. Her division's running without its head for a fortnight.
    - else:
        Agent HaX: Dr Halloran is off work. Her division lost its two most senior people in one night.
    }
}
{(thandiwe_ko or niamh_ko or bernadette_ko):
    Agent HaX: Office staff went down as well. They weren't in this.
}

Agent HaX: Every locked door in that building, you opened on someone else's trust. A colleague's badge, a colleague's password, his thumbprint.

-> torres_outcome

// ===========================================
// TORRES OUTCOME
// ===========================================

=== torres_outcome ===
#speaker:agent_0x99

{final_choice == "turn_double_agent":
    -> torres_turned_path
}
{final_choice == "combat_lethal":
    -> torres_killed_path
}
{final_choice == "public_exposure":
    -> public_exposure_path
}
{final_choice == "combat_nonlethal":
    -> torres_subdued_path
}
{torres_called_in:
    -> torres_called_in_path
}
{final_choice == "arrest" and elena_treatment_funded:
    -> torres_arrested_with_treatment_path
}
-> torres_arrested_no_treatment_path

// PATH 1: TURNED
=== torres_turned_path ===
#speaker:agent_0x99

Agent HaX: You turned him. The riskiest thing you could have done, and the most useful.

Agent HaX: Elena starts the trial on Monday. We're paying, quietly, and if it ever gets dangerous we can move the family.

// S6: the turn trade. Torres posts her envelope tonight, so the names go to the Recruiter.
{envelope_posted:
    Agent HaX: He posted it. We'll watch who she rings next. Some of them will say yes.
}

Agent HaX: Twenty-three active placements. He's giving us the companies, and some of the names.

// PASS 4 fix 2: never claim the list if the player sold it.
{
- found_pipeline_list and not recruiter_deal_accepted and not envelope_posted:
    Agent HaX: And the forty-seven on that TalentStack list. We're getting to them before the Recruiter does.
}

-> recruiter_reckoning

// PATH 2: LEFT ON THE FLOOR
=== torres_killed_path ===
#speaker:agent_0x99

Agent HaX: David Torres is dead.

{patricia_ko:
    Agent HaX: He hit his head on the rack when he went down. You killed the upload and walked out. Nobody found him until the cleaners came through, forty minutes later.
- else:
    Agent HaX: He hit his head on the rack when he went down. You killed the upload and walked out. Nobody found him until Patricia went looking, forty minutes later.
}

Agent HaX: The pathologist thinks twenty minutes would have been enough.

Agent HaX: Elena Torres is a widow now, still fighting Stage 3 cancer. No treatment, no protection. Sofia is eleven. Miguel is eight.

-> recruiter_reckoning

// PATH 3: SUBDUED
=== torres_subdued_path ===
#speaker:agent_0x99

{patricia_ko:
    // Scenario design R2 (R2-m2): no praise if the player struck first.
    {torres_fight_offered:
        Agent HaX: Detained after a fight. You stayed with him, kept his airway clear, and the ambulance came with the police. Textbook, once it came to that.
    - else:
        Agent HaX: Detained at the vault door. You stayed with him, kept his airway clear, and the ambulance came with the police.
    }
- else:
    {torres_fight_offered:
        Agent HaX: Detained after a fight. You stayed with him, kept his airway clear, and Patricia brought the police and an ambulance. Textbook, once it came to that.
    - else:
        Agent HaX: Detained at the vault door. You stayed with him, kept his airway clear, and Patricia brought the police and an ambulance.
    }
}

Agent HaX: He woke up in hospital under police guard, angry, and he hasn't said a word to anyone since. What happens to him now is up to them.

Agent HaX: Elena's treatment is unfunded. There's no deal to hang it on.

-> recruiter_reckoning

// PATH 3b: CALLED IN (struggling run A, D1)
=== torres_called_in_path ===
#speaker:agent_0x99
{patricia_ko:
    Agent HaX: You backed off and I called it in. The night desk's guards walked him out, and the police were waiting at the side door.
- else:
    Agent HaX: You backed off and I called it in. Patricia's guards walked him out, and she handed him to the police.
}
Agent HaX: He hasn't said a word since.
Agent HaX: Elena's treatment is unfunded. Sofia and Miguel have a father on remand.
-> campaign_impact_arrested_no_coop

// PATH 4: ARRESTED (no cooperation)
=== torres_arrested_no_treatment_path ===
#speaker:agent_0x99

{patricia_ko:
    Agent HaX: You held him until the police came. He hasn't said a word to them or to us.
- else:
    Agent HaX: You held him and Patricia called the police. He hasn't said a word to them or to us.
}

Agent HaX: Elena's treatment is unfunded. She has months, maybe. Sofia and Miguel may watch that with their father on remand.

{envelope_taken and not envelope_posted and not recruiter_deal_accepted and not recruiter_deal_offered:
    Agent HaX: You kept the TalentStack envelope. The names stay with us.
}

-> campaign_impact_arrested_no_coop

=== campaign_impact_arrested_no_coop ===
#speaker:agent_0x99

{found_pipeline_list and not recruiter_deal_accepted:
    Agent HaX: Without him, we're blind on the Initiative. The placements carry on, and we can't tell which names she's already turned.
- else:
    Agent HaX: Without him, we're blind on the Initiative. The placements carry on, and so does TalentStack's recruiting.
}

-> recruiter_reckoning

// PATH 5: ARRESTED (with cooperation)
=== torres_arrested_with_treatment_path ===
#speaker:agent_0x99

Agent HaX: He talked to you before the police arrived. Everything he knows about the Initiative, for Elena's treatment.

Agent HaX: She starts on Monday, and we're paying. What happens to him is the court's business now. We couldn't promise him anything there, and you didn't.

Agent HaX: What he gave us is less than a double agent would. A good deal more than nothing, and clean.

{envelope_taken and not envelope_posted and not recruiter_deal_accepted and not recruiter_deal_offered:
    Agent HaX: You kept the TalentStack envelope. The names stay with us.
}

-> recruiter_reckoning

// PATH 6: PUBLIC EXPOSURE
=== public_exposure_path ===
#speaker:agent_0x99

Agent HaX: You went public. The Initiative is front-page news, TalentStack's offices are empty, and the police picked Torres up that night.
{found_pipeline_list and not recruiter_deal_accepted and not recruiter_deal_offered:
    Agent HaX: We rang the forty-seven on that list before the story broke. Most of them had never heard of ENTROPY. They have now.
}

Agent HaX: The twenty-three placements are blown. The Initiative is finished in this country, for now.

Agent HaX: And David Torres is "The Quantum Traitor". Sofia and Miguel's classmates have seen their father's face on the news.

// PASS 4: canon. SAFETYNET works on deniability; if it goes right, nobody
// hears about it at all. This ending keeps its win and pays for it here.
Agent HaX: And you did it as one of ours. When this goes right, nobody hears about us at all.

Agent HaX: Your consultant cover is burnt, and Netherton wants you in his office at two.

-> recruiter_reckoning

// ===========================================
// THE RECRUITER'S OFFER
// ===========================================

=== recruiter_reckoning ===
#speaker:agent_0x99

{recruiter_threat_made:
    Agent HaX: The Recruiter made her call. QDC's chief executive rang the Home Office about you. I've smoothed it.
}

{not recruiter_deal_offered:
    -> future_implications
}
{not recruiter_deal_decided and not recruiter_deal_accepted:
    {recruiter_threat_made:
        Agent HaX: You left her offer unanswered. She'll have taken that for a no by now.
    - else:
        Agent HaX: And the Recruiter. You ended her call without an answer. She'll have taken that for a no by now.
    }
    {found_pipeline_list or (envelope_taken and not envelope_posted and final_choice != "turn_double_agent"):
        Agent HaX: The TalentStack list went into your report. We've reached three of the forty-seven already.
    - else:
        Agent HaX: We never found the list she was protecting. Her courier probably has it by now.
    }
    -> future_implications
}
{not recruiter_deal_accepted:
    Agent HaX: And the Recruiter. She rang you, she made you an offer, and you turned her down.
    {found_pipeline_list or (envelope_taken and not envelope_posted and final_choice != "turn_double_agent"):
        Agent HaX: The TalentStack list went into your report. We've reached three of the forty-seven already. That's three she doesn't get.
    - else:
        Agent HaX: We never found the list she was protecting. Her courier probably has it by now. Still, you didn't sell.
    }
    -> future_implications
}

{recruiter_discussed:
    // Plain-bugs fix (PATTERN A2-M4): they spoke about the call; the report still leaves out what was said.
    Agent HaX: One more thing. You told me she rang. You never told me what you said.
- else:
    Agent HaX: One more thing. Your report doesn't mention the Recruiter's call.
}

// S6: the call is post-fate now, and the envelope is what the player left.
Agent HaX: The names in that envelope will get her call next. Some of them will say yes.

Agent HaX: The phone logs show four minutes from a TalentStack number, once Torres was dealt with. Long enough to say yes.

+ {found_pipeline_list} [She offered to keep me out of it for the list. I said yes.]
    ~ recruiter_deal_confessed = true
    Agent HaX: ...Thank you for telling me.
    Agent HaX: We'll warn the forty-seven we can reach. It's late, and some will already have signed. That's on the record, and on you.
    ~ handler_trust = handler_trust - 10
    -> future_implications

+ {not found_pipeline_list} [Leave her envelope, she said, and she'd keep me out. I said yes.]
    ~ recruiter_deal_confessed = true
    Agent HaX: ...Thank you for telling me.
    Agent HaX: Whatever was in that envelope, it's with her courier now. That's on the record, and on you.
    ~ handler_trust = handler_trust - 10
    -> future_implications

+ [It was nothing. A sales pitch. I hung up.]
    Agent HaX: Four minutes is a long sales pitch.
    Agent HaX: I'll leave it there. For now.
    ~ handler_trust = handler_trust - 25
    -> future_implications

// ===========================================
// THE HOOK AND CLOSURE
// ===========================================

=== future_implications ===
#speaker:agent_0x99

// C2 (D5C2-14): fewer money lines; sets up m06's "Every cell we have hit is
// being paid by someone." The Architect's authorisation was read out in HaX's
// topic_architect call, so the debrief does not repeat it.
// S6: new fact, said once here (kept from the cells beat).
{recruiter_deal_offered:
    Agent HaX: The Recruiter takes her orders from the Architect. That's the first link we've had between them.
- else:
    Agent HaX: The Recruiter's number was in Torres's phone. Her calls route back to the Architect's people. That's our first link.
}

Agent HaX: Somebody pays the Architect, too. Next, we follow the money.

// The conclusion task completes HERE, at the end of the debrief, so the
// bond_visualiser screen is raised after the player has heard it (m04 pattern).
#complete_task:hear_debrief
Agent HaX: That's everything.

#exit_conversation
-> END
