// ===========================================
// Mission 5: Torres Confrontation - Act 3
// Critical choice: turn / hand over / expose / fight (fight resolves
// in-engine, then the player decides his fate after the knockout).
//
// PASS 2:
// - Torres waits in the data centre, at the upload terminal the scene
//   describes. He is shown when he is named; the player walks to him.
// - Re-entry guard (lesson 14): once final_choice is set, talking again
//   goes to a resting knot and can't replay or overwrite the outcome.
// - Never reaches DONE/END (lesson 21).
// - final_choice is a synced global; the debrief waits for this
//   conversation to CLOSE (conversation_closed:david_torres).
// - Canon (review M2): SAFETYNET has no jurisdiction and no arrest powers
//   (universe_bible/02_organisations/safetynet/overview.md:41-47). The
//   player detains Torres and hands him to Patricia, who calls the police.
//   "Cooperation" is a private deal: SAFETYNET pays for Elena's treatment
//   in exchange for a debrief before the police arrive. What a court does
//   next is not SAFETYNET's to promise.
// ===========================================

VAR final_choice = "" // Synced scenario global: Torres' fate ("turn_double_agent", "arrest", "combat_nonlethal", "combat_lethal", "public_exposure"); also set by HaX's post-KO call (m05_phone_agent_0x99)
VAR confront_stance = ""  // "sympathetic" or "hardline"
VAR torres_scene_opened = false // Synced scenario global: set in both opening choices, so a reload mid-scene resumes (start diverts) instead of replaying the opener
VAR torres_turned = false
VAR torres_arrested = false // Synced scenario global: Torres is in police custody; also set by HaX's post-KO call (m05_phone_agent_0x99)
VAR elena_treatment_funded = false
VAR entropy_program_exposed = false
VAR fight_quiet = false
VAR after_quiet = false

// Synced from scenario globals
VAR player_name = "Agent 0x00"
VAR found_medical_bills = false
VAR found_torres_journal = false
VAR found_vetting_file = false
VAR found_pipeline_list = false
VAR flag4_submitted = false
VAR recruiter_contacted_player = false
VAR recruiter_deal_offered = false
VAR upload_hold_asked = false // Local (m43): the hold-on question was asked once this scene
VAR patricia_ko = false
VAR halloran_accused = false
VAR named_before_portal = false // Synced scenario global: Torres named before flag 3 (D1; set by HaX's torres_identified mapping)
VAR torres_fight_offered = false // Synced scenario global (scenario design R1, m2): Torres turned on the player from the fight line, set in combat_offer; read by the debrief
VAR door_log_hinted = false // Synced scenario global (puzzle R1, P1/D-D): HaX spelled out the front-door method; bars the early-naming reward
VAR door_log_reasoned_first = false // Synced scenario global (pass 5 R3-1): the front-door reason given in a reason menu, before the naming; set only in the *log_reason_right knots. The early-naming reward reads this, not door_log_reasoned
VAR torres_reason_guessed = false
// S5 (story rework): synced scenario globals added for the vault walk-in, the envelope and the drive.
VAR torres_identified = false
VAR owen_knows_cover = false // the player told Owen the real job; Torres heard it at the coffee machine
VAR recruiter_sold_him = false // set by the vault walk-in mappings: the Recruiter texted him that he has been sold
VAR envelope_taken = false // the player holds the TalentStack envelope (set on pickup); read only
VAR vault_chat_started = false // set on the first line of `start`; the reload twins read it
VAR upload_drive_pulled = false // Synced scenario global: set by the pull choice, the post-KO walk-through, or HaX's post-KO call
VAR turn_arg = "" // local (m13): which turn argument the player used, so Torres's next line follows it

// PASS 5 (D1, D2): how far the upload has got depends on the night. Named
// early, before the research server confirmed it: a lower bar and more time.
// Halloran accused: he saw Security move and brought the upload forward, so
// the bar sits at 99 and one region's rotation window has already gone.
// The accusation wins if both are true. Whole-line variants, no printed
// numbers (voiced-line rule).

// PASS 4 (design): evidence shapes what the player can argue on the turn
// path (journal, flag 4), and every ending stays open whatever was found.
// Lines that promised Patricia branch on patricia_ko. The player can pull
// the drive themselves at stop_upload.
//
// PASS 4 (dialogue): no scripted player lines. The player's words are in the
// choices; where the player answers without a choice, Torres works it out or
// a Narrator line reports it. fight_quiet and after_quiet give the two
// resting knots a re-entry line (m03 pattern), skipped after a goodbye.

// ===========================================
// ENTRY
// ===========================================

=== start ===
// S5: the forced chat opens here from the vault walk-in. The first narrator line also sets
// vault_chat_started (as a tag), which the reload twins read.
~ vault_chat_started = true
{final_choice != "":
    -> after_choice
}
// Talked to again after the fight began: he is on the floor, the choice is still open.
{torres_fight_offered:
    -> post_ko_choice
}
// Reload resume: the story position is not saved, so these synced globals
// are the checkpoints. Newest beat first. Both land on existing knots.
{confront_stance != "":
    -> torres_knows_truth
}
{torres_scene_opened:
    -> torres_confrontation
}
-> confrontation_scene

=== confrontation_scene ===
// S5: Torres is just outside the vault, out of sight. Narration never puts him in the room and never
// states a clock time; the bar line is the only number.
#speaker:narrator
Narrator: Footsteps in the server room. He has stopped just out of sight. #set_global:vault_chat_started:true

Narrator: You can hear him breathing. The only way out is past him.

{
- halloran_accused:
    Narrator: On the terminal behind you the transfer bar reads 99 per cent.
- named_before_portal:
    Narrator: On the terminal behind you the transfer bar reads 88 per cent.
- else:
    Narrator: On the terminal behind you the transfer bar reads 94 per cent.
}

#speaker:david_torres
{
- patricia_ko:
    David Torres: Security's gone quiet tonight. That was you.
- torres_identified:
    David Torres: My name's on the log, isn't it. And you're in my vault.
- else:
    David Torres: You've been in my office. My mug's been dusted. I'm not stupid.
}

{recruiter_sold_him:
    David Torres: She texted me ten minutes ago. 'You've been sold.' I didn't know what she meant until I saw you.
}

{
- owen_knows_cover and not halloran_accused:
    David Torres: Owen's lot know what you are. Half the floor's heard by now.
- not owen_knows_cover:
    David Torres: "Security consultant." You're not an auditor.
}

// PASS 5 R2 m8: the early-naming reward lands in the scene, when it is
// earned the honest way (the same terms as the credit and the debrief line).
// R3-1: the front-door reason given before the naming, not the late click.
// R3-3: "You're early", so it doesn't echo "half an hour" below.
{named_before_portal and door_log_reasoned_first and not torres_reason_guessed and not halloran_accused and not door_log_hinted:
    David Torres: You're early. I thought I had until someone read the badge log.
}

{halloran_accused:
    David Torres: You had Ruth suspended. I watched Security walk her back to the lab, and I brought the upload forward. One region's schedule has already gone.
}

+ [It's over, David. Come out where I can see you.]
    ~ torres_scene_opened = true
    #speaker:narrator
    Narrator: Nothing moves in the doorway. Then his voice, flat and tired.
    #speaker:david_torres
    David Torres: Is it?
    -> torres_confrontation

+ [I've seen what you've been staging. All of it.]
    ~ torres_scene_opened = true
    David Torres: Then you know more than I did when I started.
    -> torres_confrontation

// Reload resume (S2 mappings 7a): the forced chat reopens here. The story position is not saved, so
// the checkpoint is torres_scene_opened: before the first choice the player gets the scene again;
// after it, a short line and the fate menu. Never replays the exposition.
=== scene_resume ===
{final_choice != "":
    -> after_choice
}
{not torres_scene_opened:
    -> confrontation_scene
}
#speaker:david_torres
David Torres: I'm still here. What do you want to do?
-> final_choice_moment

// ===========================================
// MAIN CONFRONTATION
// ===========================================

=== torres_confrontation ===
#speaker:david_torres

{
- found_medical_bills:
    David Torres: You've seen the bills, then. Elena's trial. Three hundred and eighty thousand dollars.
- found_vetting_file:
    David Torres: You've seen Patricia's file, then. The loans. The house. Elena's trial, priced in dollars.
- else:
    David Torres: Do you know what a clinical trial costs, when the insurer says no? I do. To the dollar.
}

{found_torres_journal:
    David Torres: Did you read my journal as well? Three months of me lying to myself, in my own handwriting.
}

+ [They lied to you. What did they tell you it was for?]
    ~ confront_stance = "sympathetic"
    -> torres_knows_truth

+ [You knew. The dispatch network. The projection. You knew.]
    ~ confront_stance = "hardline"
    -> torres_knows_truth

=== torres_knows_truth ===
#speaker:david_torres

David Torres: At first? Investigative journalists, exposing a corrupt contractor. That's what the Recruiter said. For about two weeks.

{flag4_submitted:
    David Torres: Then they showed me the paperwork you've clearly found. The Architect's signature under a number.
- else:
    David Torres: Then they showed me the casualty projection.
}

David Torres: I've known for two months. It was never going to a newspaper. ENTROPY wants the dispatch network for themselves.

// A player who found the paperwork has read the figure already, so he doesn't give it again.
{not flag4_submitted:
    David Torres: Thirty to forty-five people, the first time they use it. Ambulances that don't arrive.
}

+ [You knew people would die. Why did you keep going?]
    -> torres_rationalization

+ [You're no different from ENTROPY's other true believers.]
    #speaker:narrator
    Narrator: He almost laughs.
    -> torres_rationalization

=== torres_rationalization ===
#speaker:david_torres

David Torres: Because Elena was dying and nobody else was going to pay...

David Torres: All those families. Like mine.

{found_torres_journal:
    David Torres: You read it. "Collateral damage for the greater good." I wrote that about strangers so I wouldn't have to think of them as people.
}

-> evidence_revelation

=== evidence_revelation ===
#speaker:david_torres

David Torres: Three months ago I was trying to save my wife.

{
- halloran_accused:
    David Torres: Now I'm one per cent from getting people killed. More than one region's worth.
    #speaker:narrator
    Narrator: The transfer bar holds at 99 per cent. The last segment is the biggest.
- named_before_portal:
    David Torres: Now I'm half an hour from getting people killed.
    #speaker:narrator
    Narrator: The transfer bar ticks to 89 per cent.
- else:
    David Torres: At this rate it's done in sixteen minutes.
    #speaker:narrator
    Narrator: The transfer bar ticks to 95 per cent.
}

-> final_choice_moment

// ===========================================
// CRITICAL CHOICE
// ===========================================

=== final_choice_moment ===
#speaker:narrator

// S5: what the turn costs depends on the envelope. A player who knows of it says so in the label;
// a player holding it must hand it back to him to post, or keep it and lose the double agent.
+ {not envelope_taken and not found_pipeline_list} [You're not too far gone. Help us, and we'll help Elena.]
    #complete_task:confront_torres
    -> turn_double_agent_path

+ {not envelope_taken and found_pipeline_list} [Help us, and we'll help Elena. You still post the Recruiter's envelope, so she suspects nothing.]
    #complete_task:confront_torres
    -> turn_double_agent_path

+ {envelope_taken} [Help us, and we'll help Elena. Take the Recruiter's envelope back and post it, so she suspects nothing.]
    #complete_task:confront_torres
    -> turn_double_agent_path

+ {envelope_taken} [Keep the envelope. You'll face charges.]
    #complete_task:confront_torres
    -> turn_envelope_kept

+ [It's over. You're not going anywhere until the police arrive.]
    #complete_task:confront_torres
    -> arrest_path

// Blind run B (finding 2): the choice says it's a fight (m06's "Sit down.
// (Make him.)"), and the narration warns before he swings.
+ [Drop the philosophy. Step away, or I make you. (Fight him.)]
    #complete_task:confront_torres
    -> combat_offer

+ [I'm going public with the programme and the Recruiter. My cover goes with it.]
    #complete_task:confront_torres
    -> public_exposure_path

// ===========================================
// PATH 1: TURN
// ===========================================

=== turn_double_agent_path ===
#speaker:david_torres

David Torres: Not too far gone? You don't know how far.

-> turn_argument

// PASS 4 fix 8: what the player can say depends on what they found.
// The Elena argument is always there, so the ending never closes.
=== turn_argument ===
// R5 delta 2: with no journal and no flag 4, the Elena argument would be the only option, a forced click
// that repeats the entry choice. Torres raises her himself and the player's first click is the offer.
{not found_torres_journal and not flag4_submitted:
    ~ turn_arg = "elena_only"
    #speaker:david_torres
    David Torres: Elena. She thinks the money's a bonus. She thinks I'm a good man having a hard year.
    -> turn_come_back
}
// PASS 5 R2 m9: the journal no longer ends on "What have I become?", which
// m06's Irina notes also use; the turn argument quotes the line that's left.
+ {found_torres_journal} [You wrote you don't recognise yourself. People who've gone all the way don't.]
    ~ turn_arg = "journal"
    #speaker:david_torres
    David Torres: You did read it. I've read it back every night for a month.
    -> turn_come_back
+ {flag4_submitted} [The Architect signed off on forty-five deaths. What's your life worth to them?]
    ~ turn_arg = "architect"
    #speaker:david_torres
    David Torres: Less. I've known that since I saw the projection. I just never let myself finish the sum.
    -> turn_come_back
+ [Three months, not three years. Elena needs you at home, not in a cell.]
    ~ turn_arg = "elena"
    #speaker:david_torres
    David Torres: Elena. She thinks the money's a bonus. She thinks I'm a good man having a hard year.
    -> turn_come_back

=== turn_come_back ===
#speaker:david_torres

// One question per variant: "And Elena?" rides on the journal and architect lines, and is left off when
// Elena was just argued or raised.
{
- turn_arg == "journal":
    David Torres: Then what do you want me to do? And Elena?
- turn_arg == "architect":
    David Torres: Nothing. So what do you want from me? And Elena?
- turn_arg == "elena_only":
    David Torres: They'll still come for me, whatever you promise. What do you want me to do?
- else:
    David Torres: Home how? They'll still come for me.
}

+ [Go back to your desk and feed her what I give you. We pay for the trial and keep the family safe.]
    -> torres_deal_terms
// MI1 (PX m05 D item 5): a real second answer, so this menu is a choice, not a click. Backing off the turn
// is the arrest fate; arrest_path's first line answers his question.
+ [Nothing. You wait here for the police.]
    -> arrest_path

=== torres_deal_terms ===
#speaker:david_torres

{recruiter_contacted_player and found_pipeline_list:
    Narrator: You tell him the Recruiter rang you tonight, and that she is recruiting other people as well.
    David Torres: She told me I was the only one.
}
{recruiter_contacted_player and not found_pipeline_list:
    Narrator: You tell him the Recruiter rang you tonight.
    David Torres: She rang you? Then she's already replacing me.
}
// S5: the cost of the turn, told before the player agrees to it. He still has to post her envelope tonight or she knows. The scenario takes
// the envelope (room or bag) when he arrives; the ink only describes it.
{found_pipeline_list:
    David Torres: If I don't post the list she left under the terminal keyboard tonight, she knows. If I do, forty-seven people get the call I got.
- else:
    David Torres: If I don't post the list she left under the terminal keyboard tonight, she knows. If I do, others get the call I got.
}
{not recruiter_contacted_player:
    David Torres: You'd really pay for it. What do you need from me?
}

+ [I need everything. How she contacts you, how you're paid, who else you've met.]
    -> torres_accepts_turn
+ [Start with how she reaches you. The rest can wait until the drive is out.]
    David Torres: She rings me. I'll tell you the rest once the drive's out.
    -> torres_accepts_turn

// The player holds the envelope and keeps it: he cannot post it, so he is no use to her and no use as a double agent.
=== turn_envelope_kept ===
#speaker:david_torres

David Torres: Then I can't post it. She'll know by morning, and I'm no use to you.

David Torres: Charges. And you'd pay for Elena?

+ [Yes. Both.]
    ~ elena_treatment_funded = true
    -> arrest_cooperation
+ [Charges, yes. I can't promise Elena.]
    -> arrest_no_cooperation

=== torres_accepts_turn ===
#speaker:david_torres

David Torres: If anyone traces tonight back to me, I'm dead.

{envelope_taken:
    #speaker:narrator
    Narrator: You slide the envelope across the floor towards the doorway.
    #speaker:david_torres
}

David Torres: I don't know if I believe you. But I've run out of other ways.

David Torres: All right. All right. I'll do it.

David Torres: I'll help you reach the others before they end up where I am.

~ torres_turned = true
~ elena_treatment_funded = true
#complete_task:make_critical_choice
~ final_choice = "turn_double_agent"
David Torres: Thank you. I didn't think anyone would give me a way out.

-> stop_upload

// ===========================================
// PATH 2: HAND HIM OVER
// ===========================================

=== arrest_path ===
#speaker:david_torres

David Torres: So that's it. A cell and a record.

{patricia_ko:
    David Torres: You're not police. Police would have come through that door shouting.
- else:
    David Torres: You're not police. So Patricia's ringing them.
}

David Torres: So what are you?

+ [Someone who stopped this. The police can have you, and the evidence.]
    David Torres: What about Elena? The kids?
    -> arrest_family_question

+ [It doesn't matter. What matters is who arrives next.]
    David Torres: That's not an answer.
    -> arrest_family_question

=== arrest_family_question ===
#speaker:david_torres

David Torres: If I'm in a cell, nobody finds that money. Not for her.

David Torres: She dies. Sofia and Miguel watch it happen.

+ [Tell me everything about ENTROPY before they get here, and we pay for Elena.]
    David Torres: And the court? #delivery: a beat's pause before he asks
    #speaker:narrator
    Narrator: You don't answer.
    #speaker:david_torres
    David Torres: Everything, then. Whatever you need.
    ~ elena_treatment_funded = true
    -> arrest_cooperation

+ [I'm not a social worker, David.]
    David Torres: No. Of course not.
    -> arrest_no_cooperation

=== arrest_cooperation ===
#speaker:david_torres

David Torres: The Recruiter, how they found me, where the money comes from. All of it.

David Torres: Just... Elena. Please.

~ torres_arrested = true
#complete_task:make_critical_choice
~ final_choice = "arrest"
David Torres: The upload first. I know.

-> stop_upload

=== arrest_no_cooperation ===
#speaker:david_torres

David Torres: Then I've got nothing to say to you. I'll wait for them.

~ torres_arrested = true
#complete_task:make_critical_choice
~ final_choice = "arrest"

-> stop_upload

// ===========================================
// PATH 3: FIGHT
// The fight resolves in-engine. The player decides his fate after the
// knockout in post_ko_choice (npc_ko:david_torres mapping, disableClose).
// ===========================================

=== combat_offer ===
~ torres_fight_offered = true
#speaker:david_torres

David Torres: You're not taking me. Elena needs me.

#hostile:david_torres
#speaker:narrator
Narrator: He comes through the doorway at you with his fists up. This is going to be a fight.

~ fight_quiet = true
#exit_conversation
-> fighting

// Resting knot while he is hostile. A hostile NPC is struck, not talked to,
// so this is only a safety net that keeps the story live (lesson 21).
=== fighting ===
#speaker:narrator
{fight_quiet:
    ~ fight_quiet = false
- else:
    Narrator: He's breathing hard, between you and the terminal.
}
+ [Back off and keep your guard up.]
    Narrator: He's past talking.
    ~ fight_quiet = true
    #exit_conversation
    -> fighting

// ===========================================
// POST-KNOCKOUT: DECIDE HIS FATE
// ===========================================

=== post_ko_choice ===
{final_choice != "":
    -> after_choice
}
#speaker:narrator
Narrator: Torres went down hard against the rack. He isn't getting up.

{
- halloran_accused:
    Narrator: His breathing is ragged, and blood is pooling under his head. The terminal reads 99 per cent.
- named_before_portal:
    Narrator: His breathing is ragged, and blood is pooling under his head. The terminal reads 91 per cent.
- else:
    Narrator: His breathing is ragged, and blood is pooling under his head. The terminal reads 97 per cent.
}

+ [Kill the upload, then stay with him: recovery position, pressure, call it in.]
    ~ torres_arrested = true
    #complete_task:make_critical_choice
    ~ final_choice = "combat_nonlethal"
    -> post_ko_arrest

+ [Kill the upload and walk out. Leave him bleeding on the floor.]
    -> post_ko_handoff

=== post_ko_arrest ===
#speaker:narrator
~ upload_drive_pulled = true
{
- halloran_accused:
    Narrator: You pull the drive and kill the transfer at 99 per cent. The last of it stays in the building.
- named_before_portal:
    Narrator: You pull the drive and kill the transfer at 91 per cent. The last of it stays in the building.
- else:
    Narrator: You pull the drive and kill the transfer at 97 per cent. The last of it stays in the building.
}

-> post_ko_call_it_in

=== post_ko_call_it_in ===
#speaker:narrator
{patricia_ko:
    Narrator: Then you roll him onto his side, press your jacket to the cut, and call HaX. Sirens in the car park. #set_global:vault_held:false
- else:
    Narrator: Then you roll him onto his side, press your jacket to the cut, and call Patricia. Sirens in the car park. #set_global:vault_held:false
}

~ after_quiet = true
#exit_conversation
-> after_choice

// The late choice: the player has killed the upload and is at the door. Final_choice is not set until
// they decide, so going back is still possible and the cost of walking on is theirs.
=== post_ko_handoff ===
#speaker:narrator
~ upload_drive_pulled = true
{
- halloran_accused:
    Narrator: You pull the drive and kill the transfer at 99 per cent. The last of it stays in the building.
- named_before_portal:
    Narrator: You pull the drive and kill the transfer at 91 per cent. The last of it stays in the building.
- else:
    Narrator: You pull the drive and kill the transfer at 97 per cent. The last of it stays in the building.
}

Narrator: You step over him. He doesn't move.

+ [Go back. Recovery position, then call it in.]
    ~ torres_arrested = true
    #complete_task:make_critical_choice
    ~ final_choice = "combat_nonlethal"
    #speaker:narrator
    Narrator: You turn round. He is still breathing, barely.
    -> post_ko_call_it_in

+ [Keep walking.]
    #complete_task:make_critical_choice
    ~ final_choice = "combat_lethal"
    #speaker:narrator
    Narrator: You leave him where he fell. #set_global:vault_held:false
    Narrator: Nobody else knows he's down there.
    ~ after_quiet = true
    #exit_conversation
    -> after_choice

// ===========================================
// PATH 4: PUBLIC EXPOSURE
// ===========================================

=== public_exposure_path ===
#speaker:david_torres

David Torres: You'd burn all of it. The Recruiter, the placements. Me.

David Torres: The others she's working on... they'd be warned. Isn't that what you want?

David Torres: And me? My family?

+ [You'll be named. Elena will read it. The kids will see your face.]
    -> public_exposure_consequence
// Phase 4 dialogue C1 (D5-22): the ending can be chosen for the programme
// without wanting to hurt the family.
+ [I'll keep your name out of it if I can. I can't promise.]
    David Torres: You can't. Somebody always finds the name.
    -> public_exposure_consequence

=== public_exposure_consequence ===
#speaker:david_torres

David Torres: They're eight and eleven.

David Torres: This will follow them for the rest of their lives.

~ entropy_program_exposed = true
~ torres_arrested = true
#complete_task:make_critical_choice
~ final_choice = "public_exposure"
David Torres: I did this to save them. And you're going to wreck them anyway.

-> stop_upload

// ===========================================
// STOP THE UPLOAD (conversational paths)
// ===========================================

// PASS 4 fix 15 / S5: the player pulls the drive. Torres is outside the room, so there is no hand to
// cancel it. If the drive is already out (the post-KO knots set it), go straight on.
=== stop_upload ===
#speaker:narrator
{upload_drive_pulled:
    -> upload_stopped
}
{
- halloran_accused:
    Narrator: The transfer bar sits at 99 per cent. The drive is still in the port.
- named_before_portal:
    Narrator: The transfer bar sits at 91 per cent. The drive is still in the port.
- else:
    Narrator: The transfer bar sits at 97 per cent. The drive is still in the port.
}
+ [Pull the drive.]
    Narrator: You pull the USB drive out of the port. The transfer window stalls, then throws an error. The last of it stays in the building. #set_global:upload_drive_pulled:true
    -> upload_stopped
+ {not upload_hold_asked} [Hold on. Is the last of it still in the building?]
    ~ upload_hold_asked = true
    Narrator: Most of it's gone. The last batch is on that drive.
    -> stop_upload

=== upload_stopped ===
#speaker:narrator

{envelope_taken and final_choice != "turn_double_agent":
    Narrator: The TalentStack envelope is still in your pocket.
}

{torres_turned:
    #speaker:david_torres
    David Torres: What happens now?
    #speaker:narrator
    Narrator: You tell him: home, act normal. Elena starts treatment on Monday. You'll be in touch.
    #speaker:david_torres
    David Torres: And the others?
    Narrator: As many as you can reach. You don't promise more.
}

// C2 (D5C2-20): without the deal he has "nothing to say to you", so he gets
// one line. With it, the court question already came in arrest_family_question.
{torres_arrested and not entropy_program_exposed:
    #speaker:david_torres
    {elena_treatment_funded:
        David Torres: Elena gets her treatment. That's all I asked for.
        Narrator: You nod.
    - else:
        David Torres: Elena will be dead before I get out.
    }
}

{entropy_program_exposed:
    David Torres: When does it go public?
    -> exposure_when
}
-> upload_stopped_close

// R5 t3: the player answers for themselves, rather than the narrator.
=== exposure_when ===
+ [Within the week, once her other targets are warned. The police will be at your door before that.]
    #speaker:david_torres
    David Torres: And then my face is everywhere.
    -> upload_stopped_close

=== upload_stopped_close ===
{patricia_ko and final_choice == "arrest":
    #speaker:narrator
    Narrator: You call HaX. HaX calls the police.
}

#speaker:narrator
Narrator: The upload is stopped. #set_global:vault_held:false

~ after_quiet = true
#exit_conversation
-> after_choice

// ===========================================
// RESTING KNOT (re-entry after the choice)
// ===========================================

=== after_choice ===
#speaker:narrator
{after_quiet:
    ~ after_quiet = false
- else:
    {final_choice == "combat_nonlethal" or final_choice == "combat_lethal":
        Narrator: He hasn't moved.
    - else:
        David Torres: {&Still here.|Is there something else?}
    }
}
+ {final_choice == "turn_double_agent"} [We'll be in touch, David.]
    #speaker:david_torres
    David Torres: I know. I'll be waiting for the call.
    ~ after_quiet = true
    #exit_conversation
    -> after_choice
+ {final_choice == "arrest"} [Sit tight. The police are on their way.]
    #speaker:david_torres
    David Torres: Where would I go?
    ~ after_quiet = true
    #exit_conversation
    -> after_choice
+ {final_choice == "public_exposure"} [Go home, David. They'll come for you soon enough.]
    #speaker:david_torres
    David Torres: Home. To tell Elena before the papers do.
    ~ after_quiet = true
    #exit_conversation
    -> after_choice
+ {final_choice == "combat_nonlethal" or final_choice == "combat_lethal"} [Leave him.]
    Narrator: He doesn't move.
    ~ after_quiet = true
    #exit_conversation
    -> after_choice
+ {final_choice == ""} [Not yet.]
    David Torres: The bar's still moving.
    #exit_conversation
    -> start
