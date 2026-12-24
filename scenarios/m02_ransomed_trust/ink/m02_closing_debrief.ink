// ===========================================
// ACT 3: CLOSING DEBRIEF
// Mission 2: Ransomed Trust
// Break Escape - Consequences and Reflection
// ===========================================

// Variables synced from globalVars by engine at call-open
VAR paid_ransom = false
VAR dr_kim_met = false // Synced scenario global
VAR reeves_safe_opened = false // Synced: the player opened the Supervisor's Wall Safe with the cracker
VAR exposed_hospital = false
// Decision-weight: enacted ward outcome. ward_recovering distinguishes a fast recovery
// (set on any route except the slow offline-only restore, which leaves it false) from that restore; the Bed 4 vars carry whether
// the player saved Mr Pryce by hand during the slow-path window.
VAR ward_recovering = false
VAR patient_bed4_deceased = false
VAR bed4_manually_stabilised = false
VAR gary_protected = false
VAR kim_guilt_revealed = false
VAR ghost_deal_accepted = false
VAR ghost_deal_refused = false
VAR ghost_keys_used = false
VAR ghost_deal_broken = false
VAR advised_board_pay = false
VAR advised_board_refuse = false
VAR advised_board_time = false // Synced: told Kim "buy me time, I'll change the options"
VAR reeves_stance = ""       // Synced: how the player closed the Reeves scene (quiet / public / handover / hostile)
VAR flag_ghost_log_submitted = false
VAR lore_ghosts_manifesto_found = false
VAR lore_cryptosecure_found = false

// Inside-asset investigation outcomes
VAR insider_identified = false
VAR insider_confronted = false
VAR insider_asset_arrested = false
VAR insider_asset_escaped = false
VAR insider_asset_exposed = false
VAR accused_wrong_suspect = false
VAR night_security_supervisor_ko = false
VAR insider_ambushed = false
VAR insider_hostile = false

// R4 M4: set when the player makes the Derek comparison themselves, so HaX does not make it again.
VAR derek_link_made = false

// The cover-burn thread
VAR cover_burned = false
VAR cover_restored = false
VAR bernie_vouched = false

// Imported (read-only) from m01 (docs/agents/CARRY_OVER_PLAN.md): false when the
// player never finished m01. Never assign these here.
VAR m01_found_casualty_projections = false // Imported (read-only) from m01 found_casualty_projections: the player found Derek's spreadsheet
VAR m01_player_launched_attack = false     // Imported (read-only) from m01 player_launched_attack: the player let Operation Shatter launch
VAR m01_launch_timed_out = false           // Imported (read-only) from m01 launch_timed_out: the launch clock ran out, which also sets player_launched_attack
VAR m01_completed = false                  // Imported (read-only): a finished m01 run exists
VAR staff_lanyard_obtained = false
VAR insider_method_confirmed = false

// Seed beat: the recovered ENTROPY PIN-cracker, analysed by Agent Nightshade.
VAR pin_cracker_found = false
VAR asked_about_cracker = false
VAR guard_knocked_out = false
VAR attacked_guard = false
// Playtest loop round 1 (B3/B4): set by HaX's player_ko mapping and Ghost's act2_reveal.
VAR player_was_ko = false
VAR ghost_affiliate_heard = false
VAR val_caught_picking = false

// Friendly-NPC knockouts -- set by globalVarOnKO. The debrief must own these
// out loud rather than narrate the people as though they were never touched.
VAR receptionist_ko = false
VAR gary_ko = false
VAR dr_kim_ko = false
VAR ward_nurse_ko = false
VAR raval_ko = false
VAR patient_assaulted = false
VAR patient_bed4_ko = false

// Ward 3 strike outcomes (m02 story rework, PLAN_R5 2.3.5 / 2.4.5): how the player ended
// Ghost's change to Bed 2's pump, and whether Mrs Hargreaves's fate was settled by the restore choice.
VAR bed2_pump_hijacked = false
VAR bed2_saved_at_bed = false
VAR bed2_found_by_doyle = false
VAR bed2_arrested = false
VAR bed2_back = false
VAR bed2_arrest_known_at_decision = false
VAR bed2_warning_seen = false
VAR patient_bed2_deceased = false
VAR ghost_clinical_cut = false
VAR val_vouched = false

// Local
VAR asked_about_the_call = false

// Local: how the player carries the weight of the mission. Set in the hub,
// paid off in the final reflection. Not a global -- self-contained to this scene.
VAR player_shaken = false
VAR player_cold = false

EXTERNAL player_name()

// ===========================================
// HELPERS
// ===========================================

// Mrs Hargreaves's fate was settled by the restore choice: she had arrested, the console warned
// the player she would not last eight hours on paper, and the player chose that route anyway.
// Keys on the settled state, not on patient_bed2_deceased, which the late-decline timer sets.
=== function bed2_fate_settled() ===
~ return bed2_arrest_known_at_decision and bed2_warning_seen and not ward_recovering

// Deaths on the escrow-alone route: Bay B's two and one Renal patient, Mr Pryce unless bagged,
// and Mrs Hargreaves once her fate is settled.
=== function slow_deaths() ===
~ temp n = 3
{not bed4_manually_stabilised:
    ~ n = n + 1
}
{bed2_fate_settled():
    ~ n = n + 1
}
~ return n

// Who stood up for the player: the optional thanks in the hub.
=== function staff_helped() ===
~ return bernie_vouched or (not guard_knocked_out and (insider_identified or val_vouched))

// ===========================================
// DEBRIEF START
// Essentials first: what the player did on Ward 3, the stance choice, then the route's cost.
// Spoken lines print no variables and hold no inline alternatives: each variant is a whole line.
// ===========================================

=== start ===
// Set at the top so a reload mid-debrief can't replay it; the room_entered backstop in the
// scenario completes hear_debrief if the last line was never reached.
#set_global:debrief_played:true
#speaker:narrator
Narrator: SAFETYNET headquarters. Two weeks after St. Catherine's.

#speaker:agent_0x99
{paid_ransom:
    Agent HaX: Sit down, Agent. Ghost took the money, and the money was half of it. They wanted St. Catherine's as the example that makes the next hospital pay.
- else:
    Agent HaX: Sit down, Agent. Ghost didn't get paid. The money was only half of it. They wanted St. Catherine's as the example that makes the next hospital pay.
}

-> ward3_pump

// ===========================================
// WARD 3 PUMP -- how the player ended Ghost's strike on Bed 2 (at most two lines)
// ===========================================

=== ward3_pump ===
#speaker:agent_0x99

{bed2_saved_at_bed:
    {ward_nurse_ko:
        {raval_ko:
            Agent HaX: Ghost turned Bed 2's noradrenaline down from outside the building. You found the pump and pulled it off the network, and it was reset by hand.
        - else:
            Agent HaX: Ghost turned Bed 2's noradrenaline down from outside the building. You found the pump and pulled it off the network, and Nurse Raval reset it.
        }
    - else:
        Agent HaX: Ghost turned Bed 2's noradrenaline down from outside the building. You found the pump and pulled it off the network, and Sister Doyle reset it.
    }
}
{bed2_found_by_doyle:
    {ward_nurse_ko:
        {raval_ko:
            Agent HaX: Ghost turned Bed 2's noradrenaline down from outside the building. You cut their lead in IT, and the pump was found by hand.
        - else:
            Agent HaX: Ghost turned Bed 2's noradrenaline down from outside the building. You cut their lead in IT, and Nurse Raval found the pump.
        }
    - else:
        Agent HaX: Ghost turned Bed 2's noradrenaline down from outside the building. You cut their lead in IT, and Sister Doyle found the pump.
    }
}
{bed2_arrested and not bed2_saved_at_bed and not bed2_found_by_doyle:
    Agent HaX: Ghost turned Bed 2's noradrenaline down from outside the building. Her heart stopped before anyone found it.
    {bed2_back:
        {bed2_fate_settled():
            Agent HaX: They got her back, for a few hours.
        - else:
            Agent HaX: They got her back, and Mrs Hargreaves survived the arrest.
        }
    }
}
{ghost_clinical_cut and bed2_pump_hijacked and not bed2_found_by_doyle and (bed2_saved_at_bed or not bed2_arrested):
    Agent HaX: Their lead in the IT cabinet came out that night.
}

// The stance choice: sets player_cold / player_shaken, paid off in the final reflection.
* {m01_completed} [Ghost did the casualty sums before starting. So did Derek.]
    ~ player_cold = true
    ~ derek_link_made = true
    Agent HaX: Same fingerprints, different hands. ENTROPY doesn't improvise. Somebody's teaching them.
// Without a finished m01 run the player has never met Derek, so no comparison here.
* {not m01_completed} [Ghost did the casualty sums before starting.]
    ~ player_cold = true
    Agent HaX: Before a single machine was locked. The deaths were in the plan from the start.
* [Somebody taught Ghost to think like that. Who?]
    ~ player_shaken = true
    Agent HaX: The Architect. I'll come to them once you've heard what it cost.
* [Tell me what it cost.]
- -> patient_outcomes

// ===========================================
// PATIENT OUTCOMES -- at most three or four lines per route, then a choice
// ===========================================

=== patient_outcomes ===
{paid_ransom:
    -> ransom_paid_outcomes
}
{ghost_keys_used:
    -> ghost_keys_outcomes
}
{ward_recovering:
    -> combined_recovery_outcomes
}
-> manual_recovery_outcomes

=== ransom_paid_outcomes ===
#speaker:agent_0x99

{
- advised_board_refuse:
    Agent HaX: You told Dr Kim not to pay, then paid from the console. Monitoring was back inside the hour.
- advised_board_pay:
    Agent HaX: Dr Kim paid, on your word. Monitoring was back inside the hour.
- advised_board_time:
    Agent HaX: Dr Kim bought you time, and you paid before she could use it. Monitoring was back inside the hour.
- else:
    Agent HaX: Dr Kim paid on your call from the console. Monitoring was back inside the hour.
}

Agent HaX: One patient in Bay B died in the night. She was critical before any of this started, and the coroner will say so.

Agent HaX: Forty-six didn't. I'm not going to dress either of those numbers up for you.

+ [Forty-six people got their morning because we moved fast.]
    Agent HaX: They did. That's the job.
+ [One person died. Don't skip past her.]
    Agent HaX: She was alive when you walked in. #delivery: plainly, from memory
    Agent HaX: The review will say the attack only brought forward what was coming. I've read that sentence many times, and it's never once done what it's meant to.
+ [What does a hundred and fifty thousand actually buy them?]
- -> entropy_funding_discussion

=== ghost_keys_outcomes ===
#speaker:agent_0x99

Agent HaX: Ghost's keys. The wards were back inside the hour, and St. Catherine's didn't pay a penny for it.

Agent HaX: One patient in Bay B died in the night, and she was critical before any of this started.

Agent HaX: Ghost is still in that network. The trust's incident team has found three ways back in so far, and they don't think that's all of them.

+ [One death. Nothing on the table did better.]
    Agent HaX: Nothing did.
+ [So I let Ghost back in.]
    Agent HaX: You traded that for the hour. Be ready to defend it, because you'll be asked.
- -> entropy_funding_discussion

=== combined_recovery_outcomes ===
#speaker:agent_0x99

Agent HaX: Four hours. Systems back well inside the window. Two died, both of them critical long before ENTROPY got anywhere near that building.

Agent HaX: And you paid ENTROPY nothing. That's the closest thing to a clean result this night had.

+ [Two people still died.]
    Agent HaX: They did. The review will say the attack only brought them forward. Don't lean on that.
+ [Clean enough. What did ENTROPY lose?]
- -> entropy_funding_discussion

=== manual_recovery_outcomes ===
#speaker:agent_0x99

// Deaths: Bay B's two and one Renal patient, Mr Pryce unless bagged, Mrs Hargreaves once settled.
{slow_deaths():
- 3:
    Agent HaX: Offline keys alone took eight hours. Three people died in that window.
- 4:
    Agent HaX: Offline keys alone took eight hours. Four people died in that window.
- else:
    Agent HaX: Offline keys alone took eight hours. Five people died in that window.
}
Agent HaX: Two in Bay B were critical before any of this started, and one Renal patient went when the dialysis failed on paper obs.

{bed4_manually_stabilised:
    {bed2_fate_settled():
        Agent HaX: It would have been five. You bagged Mr Pryce by hand until a nurse took over, and he's alive because you were standing there.
    - else:
        Agent HaX: It would have been four. You bagged Mr Pryce by hand until a nurse took over, and he's alive because you were standing there.
    }
- else:
    {patient_bed4_ko:
        Agent HaX: Mr Pryce in Bed 4 was one of them. You'd struck him earlier, so when his circuit alarmed he couldn't call out. That one is on you.
    - else:
        Agent HaX: Mr Pryce in Bed 4 died. His ventilator alarmed, but the alarm never reached the desk, and nobody got to the bag in time.
    }
}
{bed2_fate_settled():
    Agent HaX: We lost Mrs Hargreaves. The console told you she wouldn't last eight hours on paper.
}

* [Those deaths are on the timeline I chose.]
    -> manual_recovery_guilt
* [But ENTROPY got nothing. No operational funding.]
    Agent HaX: Nothing. Ghost's next hospital target is delayed. Possibly cancelled.
    -> entropy_funding_discussion

=== manual_recovery_guilt ===
#speaker:agent_0x99

Agent HaX: They died in a crisis Ghost built. You were the one trying to put it out.

{not bed4_manually_stabilised and not patient_bed4_ko:
    Agent HaX: You were in the building when it happened. I'm not putting that on you. But a faster route home might have reached him.
}

Agent HaX: The review will make a lot of the fact that two of them were already very ill. Better you hear that from me, and better you don't lean on it.

+ [Ghost built it so those deaths would land on me.]
    Agent HaX: Of course they did. They don't get the attack and the guilt. Pick one to give them.
+ [I made the call I could make with what I had.]
- -> entropy_funding_discussion

// ===========================================
// FUNDING AND GHOST -- two lines, then a choice
// ===========================================

=== entropy_funding_discussion ===
#speaker:agent_0x99

{paid_ransom:
    Agent HaX: We followed the payment for six hours, until it went through a swap service that doesn't answer us.
    Agent HaX: Ransomware Incorporated is funded for their next two or three operations. Ghost is gone.
- else:
    Agent HaX: No payment means no money trail. Ransomware Incorporated paid for that night out of its own pocket.
    // Free keys: ghost_keys_outcomes has just said Ghost is still in the network.
    {not ghost_keys_used:
        Agent HaX: Ghost is gone, and the group is still operating.
    }
}

* [Ghost escaped. We failed.]
    Agent HaX: We disrupted them, and we learned how they work. I'll take that.
    -> insider_status
* [What about ENTROPY's structure?]
    -> q_entropy_structure

=== q_entropy_structure ===
#speaker:agent_0x99

Agent HaX: ENTROPY works in cells, each with its own leader. Ghost runs Ransomware Incorporated.

Agent HaX: The cell leaders answer to The Architect. That's as far up as we can see.

-> insider_status

// ===========================================
// INSIDE ASSET OUTCOME -- at most three lines
// ===========================================

=== insider_status ===
#speaker:agent_0x99

{night_security_supervisor_ko:
    -> insider_neutralised_ko
}
{insider_asset_arrested:
    -> insider_rolled_up
}
{insider_asset_escaped or insider_ambushed:
    -> insider_escaped
}
{insider_identified:
    -> insider_flagged
}
{accused_wrong_suspect:
    -> insider_missed_wrong
}
-> insider_unnoticed

=== insider_rolled_up ===
#speaker:agent_0x99
#set_global:reeves_fate:arrested

Agent HaX: Graham Reeves, badge SC-4471, Ghost's inside contact. He requested the fire drill that put the device on the network.

{reeves_stance == "quiet":
    Agent HaX: You took him quietly. No scene in the boardroom, and he held his wrists out before you asked.
}
{reeves_stance == "handover":
    Agent HaX: You handed him straight to us. No press, no board, just our people at the boardroom door.
}

{insider_asset_exposed:
    {exposed_hospital:
        Agent HaX: You named him publicly alongside the board. He'll stand next to their negligence in every story that runs.
    - else:
        Agent HaX: You promised to name him publicly, but nothing was published. He's in custody, and he stays a name in our files and nowhere else.
    }
}

Agent HaX: We've had his access logs and handler contacts for two weeks. One arrest, and a thread into the whole cell.

-> hospital_status

=== insider_neutralised_ko ===
#speaker:agent_0x99
#set_global:reeves_fate:ko

{reeves_stance == "hostile":
    Agent HaX: He chose to fight rather than come quietly.
}
{insider_identified:
    Agent HaX: And you knocked out the inside asset yourself. Graham Reeves, badge SC-4471.
    // A quiet arrest can come before the knockout: then there was an arrest.
    {insider_asset_arrested:
        Agent HaX: You'd already arrested him. We have him in custody.
    - else:
        Agent HaX: We have him in custody. With no interrogation on the night, we'll learn less than an arrest would have given us.
    }
- else:
    Agent HaX: One more thing. The night supervisor you knocked out was Graham Reeves. He requested the fire drill that planted ENTROPY's device.
    Agent HaX: You had the right man. You just never knew what you were holding. We recovered what we could from his post logs, but he wasn't talking.
}

-> hospital_status

=== insider_flagged ===
#speaker:agent_0x99
#set_global:reeves_fate:flagged

Agent HaX: You identified Ghost's inside asset, Graham Reeves, night security supervisor, badge SC-4471.

Agent HaX: SAFETYNET moved on your identification and picked Reeves up before he could disappear. His access logs and handler contacts are ours now. A thread into the cell.

-> hospital_status

=== insider_escaped ===
#speaker:agent_0x99
#set_global:reeves_fate:escaped
#set_global:insider_asset_escaped:true

// S2-16: a lost fight. He was named and confronted, so none of the
// "you never saw him" lines below apply.
{insider_hostile and not insider_ambushed:
    Agent HaX: You named Graham Reeves to his face, and he chose to fight.
    Agent HaX: He put you on the floor and walked out while you were down. We're still looking for him.
    -> hospital_status
}

// Round 1 (B4): only claim Ghost said it if the player heard it.
// R4 m1: an ambushed player heard it from Reeves himself, so it is not news.
{
- insider_ambushed:
    Agent HaX: Reeves told you himself, then walked. We have his badge history and nothing after that boardroom.
- ghost_affiliate_heard:
    Agent HaX: There's one more thing you should know. Ghost told you the truth. There was an affiliate inside the building. Graham Reeves, the night security supervisor.
- else:
    Agent HaX: There's one more thing you should know. There was an affiliate inside the building. Graham Reeves, the night security supervisor.
}

{not insider_ambushed:
    Agent HaX: He was standing at that relay the whole time. His post was empty by the time anybody thought to look.
}
{accused_wrong_suspect:
    Agent HaX: And you spent your suspicion on the wrong person first. The evidence pointed where he wanted it to.
}

Agent HaX: He vanished the same way Ghost did. If we'd read the signs earlier, we'd have had him.

-> hospital_status

=== insider_missed_wrong ===
#speaker:agent_0x99
#set_global:reeves_fate:missed

Agent HaX: One loose end. Ghost wasn't bluffing about an inside affiliate. There was one. And you spent your suspicion on the wrong person.

Agent HaX: The real asset was Graham Reeves, on the boardroom post. Badge SC-4471. He walked out the same night, unquestioned.

Agent HaX: It happens. The evidence pointed where they wanted it to point. But it's a lead we'll be chasing cold now.

-> hospital_status

=== insider_unnoticed ===
#speaker:agent_0x99
#set_global:reeves_fate:unnoticed

Agent HaX: One thing we never closed. Ghost said someone in that building confirmed their operational timing. An ENTROPY affiliate.

Agent HaX: We never identified them. Still on staff, still trusted, still inside.

Agent HaX: Next time we go into one of these, we look harder for the person holding the door.

-> hospital_status

// ===========================================
// DEBRIEF HUB -- optional depth. Every answer comes back here; "That's enough" moves on.
// ===========================================

// True once HaX has told the Kim and Gary outcomes, by either route: the hospital-status
// answers must not read them out a second time.
=== function kim_gary_told ===
~ return npc_outcomes_exposed > 0 or npc_outcomes_quiet > 0

=== debrief_hub ===
#speaker:agent_0x99

- (options)
// S7 (G3h, BE0): "What else?" once only; after that the choices come straight back.
{options:
- 1:
    Agent HaX: That's the operation. Anything you want to ask before we finish?
- 2:
    Agent HaX: What else?
}

// S8 (G4e, BE0): St. Catherine's outcome and Ghost's deal now play unprompted before the hub.
* {not kim_gary_told()} [What happened to Dr. Kim and Gary?]
    -> kim_gary_by_path
* {staff_helped()} [What about the staff who stood up for me?]
    -> staff_thanks
* {q_entropy_link < 1 and not derek_link_made} [This was ENTROPY again -- like Derek's cell at Viral Dynamics.]
    -> q_entropy_link
* {(q_entropy_link > 0 or player_shaken or derek_link_made) and q_architect < 1} [Then who's running the cells? The Architect?]
    -> q_architect
* [Who was Ghost, really?]
    -> q_ghost_identity
* {lore_cryptosecure_found or lore_ghosts_manifesto_found} [What did the documents I brought out tell you?]
    -> q_evidence
* {cover_burned and not asked_about_the_call} [Someone took my name off the books mid-job. I want to talk about that.]
    -> q_the_phone_call
* {pin_cracker_found and not asked_about_cracker} [That PIN-cracker out of their kit in the server room -- has anyone looked at it?]
    -> q_pin_cracker
+ [That's all I wanted to ask.]
    -> staff_outcomes

=== q_pin_cracker ===
~ asked_about_cracker = true
Agent HaX: Funny you ask. I had our hardware man look at it the second it came in. He's still grinning about it. Nightshade, say hello.
Narrator: A wiry man in a lab coat leans into frame, holding the device.
Agent 0x47 'Nightshade': Agent 0x00. Lovely piece of kit you brought me. It's a keypad oracle, brute-force with a brain. It doesn't guess the PIN blind.
Agent 0x47 'Nightshade': Every wrong try, it tells you how many digits were right and in place, and how many in the wrong slot.

Agent 0x47 'Nightshade': Each answer narrows the field. Mastermind, in silicon.
{reeves_safe_opened:
    Agent 0x47 'Nightshade': You turned it on their own man's wall safe, I hear. Any keypad that tells you how close you are has already given the code away.
}
Agent 0x47 'Nightshade': The firmware is how I know it's ENTROPY, not some catalogue burglar. Signed, versioned, built to be handed out, logged out, handed back.

Agent 0x47 'Nightshade': Somebody manufactures these at scale, for people they trust with buildings.
Agent 0x47 'Nightshade': I'll write it up properly. Short version: the people you're chasing have a supply chain.

Agent HaX: He's not wrong. He usually isn't. #delivery: quietly
-> debrief_hub

=== q_the_phone_call ===
#speaker:agent_0x99
~ asked_about_the_call = true

// R4 t12 (UB9): Reeves told the player about the call to his face, so after the confrontation HaX skips the retell.
{not insider_confronted:
    Agent HaX: One sentence on an internal telephone, and it nearly cost you the operation. No exploit, no weapon.

    // Never restored: the player never got that trust back (their own choice below says so).
    {cover_restored:
        Agent HaX: He made one call, and you spent the rest of the night earning people's trust back.
    - else:
        Agent HaX: He made one call, and the building stopped taking you at your word.
    }
}

{insider_method_confirmed:
    Agent HaX: ENTROPY's own handling notes had it written down. "Do not obstruct physically. Remove their standing." They knew exactly what they had in Reeves.
- else:
    {insider_confronted:
        Agent HaX: That was Reeves. One phone call, and the whole building turned on you.
    }
}

* [It worked because there was no system left to correct the record in.]
    Agent HaX: That's the part I want you to keep.
    Agent HaX: The ransomware took more than their records. It took their ability to know who anybody was.
    Agent HaX: After that, the place runs on social trust.
    -> debrief_hub

* {bernie_vouched} [It didn't work. Bernie wouldn't let it.]
    Agent HaX: Bernadette Nwosu. #delivery: with something almost like a laugh in it
    Agent HaX: Eleven years on a reception desk, no clearance, no training, no idea who you were.
    Agent HaX: And she's the single reason ENTROPY's inside asset didn't run this to a conclusion.
    Agent HaX: Put her in the report by name. I'll make sure somebody senior enough to embarrass a hospital board reads it.
    -> debrief_hub

* {not cover_restored} [I never got it back. I worked the rest of that night as a trespasser.]
    Agent HaX: I know. It's in every line of your notes.
    Agent HaX: You did the job with the building against you, which is harder than the job you were briefed for. I'd rather you hadn't had to.
    -> debrief_hub

=== q_ghost_identity ===
#speaker:agent_0x99

Agent HaX: Honestly? We don't know. "Ghost" is a handle, not a name.

Agent HaX: Fourteen months of preparation, and comms discipline so clean we've got nothing. No face, no voice print, no trail out.

Agent HaX: Ransomware Incorporated's field operative. To Ghost, the patients were a way to make the board pay, and St. Catherine's was the warning to the rest.

-> debrief_hub

=== q_entropy_link ===
#speaker:agent_0x99

Agent HaX: Yes. ENTROPY. The same network that ran Social Fabric out of Viral Dynamics.

// Carry-over (2026-10-17): a player who finished m01 hears what they did with
// the spreadsheet; the else branch is the original line, word for word.
{
// The clock running out sets both globals and isn't the player's doing, so it comes first.
- m01_launch_timed_out:
    Agent HaX: Derek Lawson kept casualty projections. Operation Shatter got out before we could stop it, and people died, near enough the number on his spreadsheet.
- m01_player_launched_attack:
    Agent HaX: Derek Lawson kept casualty projections. You let Operation Shatter launch, and people died, near enough the number on his spreadsheet.
- m01_found_casualty_projections:
    Agent HaX: Derek Lawson kept casualty projections. You found the spreadsheet yourself: how many Operation Shatter would kill, signed off in advance.
- else:
    Agent HaX: Derek Lawson kept casualty projections. A spreadsheet of how many Operation Shatter would kill, approved before he pulled the trigger.
}

// Round 2 (CF-E): only quote the manifesto if the player found it.
{lore_ghosts_manifesto_found:
    Agent HaX: Ghost kept mortality calculations. Different cell, different weapon, identical arithmetic.
- else:
    Agent HaX: Ghost will have done the same sums. Different cell, different weapon, identical arithmetic.
}

{not derek_link_made:
    Agent HaX: Somebody taught both of them.
}

* [So the cells don't even know each other?]
    Agent HaX: Compartmentalised. Social Fabric never heard of Ransomware Incorporated. That's by design. You can't burn a network you can't see.
    -> debrief_hub
* [Then Derek was never the end of it.]
    Agent HaX: Derek was one node. Whatever happened to him at Viral Dynamics, the network kept moving. Ghost is proof.
    Agent HaX: We win this by finding the one who trains them.
    -> debrief_hub

=== q_architect ===
#speaker:agent_0x99

Agent HaX: The Architect. Derek's letter named them. Ghost reports to them too.

Agent HaX: One person, or one mind, coordinating every cell. Social Fabric. Ransomware Incorporated. And the cells you haven't met yet.

Agent HaX: We don't have a name. We have a philosophy, a signature, and now two operations built the same way.

-> debrief_hub

// The CryptoSecure and manifesto finds. The ZDS invoice is paid off in mission_3_setup.
=== q_evidence ===
#speaker:agent_0x99

{lore_cryptosecure_found:
    Agent HaX: The CryptoSecure intelligence you recovered. That's their financial front. We're building a picture of the network.
}
{lore_ghosts_manifesto_found:
    Agent HaX: Analysts have had Ghost's statement two weeks and nobody's slept. We expected ravings. It's a costed plan: make an example of one hospital, and the rest pay.
    Agent HaX: That document is the best thing you brought out of that building. It tells us what we're actually fighting.
}

-> debrief_hub

// ===========================================
// HOSPITAL STATUS -- unprompted after the inside-asset outcome (S8): the evidence choice
// and Ghost's deal are route consequences, so a player who asks nothing still hears them.
// ===========================================

=== hospital_status ===
// One forward choice keeps the pace (no more than five HaX lines between choices); it always leads on.
+ [What happened to St. Catherine's?]
    -> hospital_by_path

=== hospital_by_path ===
{exposed_hospital:
    -> hospital_exposed_path
- else:
    -> hospital_quiet_path
}

=== hospital_exposed_path ===
#speaker:agent_0x99

Agent HaX: You published the evidence.

Agent HaX: "Hospital Ignored IT Warnings for Six Months Before Ransomware Attack." The story ran within the hour.

Agent HaX: Forty-three trusts had the incident record that morning. Six found the same backup unit and pulled it off their networks the same day.

{ghost_deal_accepted and ghost_keys_used:
    Agent HaX: Ghost got what they wanted: the public example.
}
{ghost_deal_accepted and not ghost_keys_used and not paid_ransom:
    Agent HaX: You took Ghost's offer, then recovered another way. The deal never ran, and Ghost got nothing from you.
}
{ghost_deal_accepted and paid_ransom:
    Agent HaX: You took Ghost's offer, then paid them anyway. Ghost got the money and the example.
}
{ghost_deal_refused and paid_ransom:
    // R4 m4: owns the cost on the paid route (Ghost was paid and the board papers still went out).
    Agent HaX: Ghost offered you the keys to publish this. You refused, then paid and published it anyway. Ghost got both. The trusts got the warning. That was worth more.
}
{ghost_deal_refused and not paid_ransom:
    Agent HaX: Ghost offered you the keys to publish this. You refused, then published it anyway. The story ran on your terms, not theirs.
}

* [Did I do the right thing by exposing them?]
    -> exposure_reflection
* {not kim_gary_told()} [What happened to Dr. Kim and Gary?]
    -> npc_outcomes_exposed
* [Nothing more on that.]
    -> debrief_hub

=== exposure_reflection ===
#speaker:agent_0x99

Agent HaX: Long-term lives saved. Hard to count, but real.

Agent HaX: St. Catherine's is going to spend years in legal proceedings. Their reputation is damaged in ways that will cost the patients who still need care there.

Agent HaX: I don't know if it was right. I know it mattered.

{kim_gary_told():
    -> debrief_hub
}
-> npc_outcomes_exposed

=== hospital_quiet_path ===
#speaker:agent_0x99

Agent HaX: You kept the evidence internal. St. Catherine's board has privately committed to a security overhaul.

Agent HaX: The backup appliance is being replaced. Eighty-five thousand, approved in one meeting.

Agent HaX: Reputation intact. Public unaware.

{ghost_deal_broken:
    Agent HaX: You broke the deal, and Ghost answered at once. The pharmacy system went dark again. That was the price.
}
{ghost_deal_accepted and not ghost_keys_used and not paid_ransom:
    Agent HaX: You took Ghost's offer, then never used the keys. No deal ran, so there was nothing to break.
}
{ghost_deal_accepted and paid_ransom:
    Agent HaX: You took Ghost's offer, then paid them anyway. Ghost got the money.
}
{ghost_deal_refused and not paid_ransom:
    Agent HaX: Ghost offered you the keys if you published this. You said no and kept it internal. Ghost didn't get their example.
}
// Refused, then paid: Ghost was paid, so "didn't get their example" is untrue here.
{ghost_deal_refused and paid_ransom:
    Agent HaX: Ghost offered you the keys if you published this. You said no, then paid them. You kept it internal, but Ghost still got the money.
}

* [Should I have exposed them?]
    -> quiet_resolution_reflection
* {not kim_gary_told()} [What happened to Dr. Kim and Gary?]
    -> npc_outcomes_quiet
* [Nothing more on that.]
    -> debrief_hub

=== quiet_resolution_reflection ===
#speaker:agent_0x99

Agent HaX: 214 hospitals scanned. 147 with critical vulnerabilities. None of them know what happened here.

Agent HaX: Some of them run the same backup unit, and nobody told them. Some will be hit. I don't know how many.

Agent HaX: St. Catherine's is safer. The rest of the sector, unchanged.

{kim_gary_told():
    -> debrief_hub
}
-> npc_outcomes_quiet

// ===========================================
// DR. KIM AND GARY
// ===========================================

=== kim_gary_by_path ===
{exposed_hospital:
    -> npc_outcomes_exposed
- else:
    -> npc_outcomes_quiet
}

=== npc_outcomes_exposed ===
#speaker:agent_0x99

Agent HaX: Dr. Kim resigned under pressure. Gave evidence to a select committee. Reputation damaged, not destroyed. She's consulting in healthcare tech now.

{kim_guilt_revealed:
    Agent HaX: She told investigators she recommended the budget cuts. Accepted responsibility publicly.
    Agent HaX: That took something. Not many executives do that.
}

{gary_protected:
    Agent HaX: Gary Whitlock was vindicated. Your documentation of his warnings went public alongside everything else.
    Agent HaX: He has an offer from Royal Northern: a full team and a proper budget.
    Agent HaX: He asked us to pass something on: "Tell the agent who documented my warnings. They gave me my career back."
- else:
    Agent HaX: Gary Whitlock was fired within 48 hours of the attack. Scapegoated.
    Agent HaX: But when the story broke, his emails were in it. Seven warnings, ignored. Now the trust wants him back as Director of Cyber Security.
    Agent HaX: He survived it. But he asked me: "Does the agency know what happened to me here?"
    Agent HaX: I told him yes. We know.
}

-> debrief_hub

=== npc_outcomes_quiet ===
#speaker:agent_0x99

Agent HaX: Dr. Kim kept her position. Private reprimand, no public consequences.

{kim_guilt_revealed:
    Agent HaX: She told the internal review she'll never ignore an IT warning again. I believe her. Guilt is a better teacher than public shame, sometimes.
}

{gary_protected:
    Agent HaX: Gary Whitlock you protected. Your documentation went into the internal review, and they've offered him Director of Cyber Security, with full budget authority.
    Agent HaX: He sent a message. "Thank whoever documented the warnings. Saved my career."
- else:
    Agent HaX: Gary Whitlock was fired quietly. No public scapegoat narrative, but the career's gone.
    Agent HaX: Blacklisted in healthcare IT. He did everything right. Warned them. Documented the risk. Seven times.
    Agent HaX: Last I heard, he's applied for help desk work at a further education college. Twenty-six thousand a year.
    Agent HaX: That's the injustice Ghost was counting on. They picked a board that would do exactly this. #delivery: after a pause
}

-> debrief_hub

// ===========================================
// THE PEOPLE WHO STOOD UP FOR THE PLAYER -- optional
// ===========================================

=== staff_thanks ===
#speaker:agent_0x99

{bernie_vouched:
    {not asked_about_the_call:
        Agent HaX: Bernadette Nwosu, night reception. She put her own staff number against a stranger on the word of one honest conversation, and she was right.
    }
    Agent HaX: The trust's opened a disciplinary about it. I have written to them. At some length.
}
{not guard_knocked_out:
    {insider_identified:
        Agent HaX: Val Okonkwo had Reeves in her notebook for six weeks and was told twice to leave it.
        Agent HaX: Val's night log is now the spine of the case against Reeves. She has asked, through her union, that the record show she raised it. It will.
    }
    {val_vouched:
        Agent HaX: Val Okonkwo's name is still in her own book next to yours. Nobody's asked her to take it out.
    }
}

-> debrief_hub

// ===========================================
// WHAT THE PLAYER DID TO PEOPLE -- mandatory: the debrief owns every knockout out loud
// ===========================================

=== staff_outcomes ===
#speaker:agent_0x99

{receptionist_ko:
    Agent HaX: Bernadette Nwosu, night reception. You put her out cold behind her own desk and lifted the override key off the hook.
    Agent HaX: Sixty-one, eleven years on that desk, never a mark on her.
    Agent HaX: She's fine. She never saw who did it. That is not the same as it not having happened.
}

{raval_ko:
    Agent HaX: Nurse Raval, on manual obs rounds. You put her down between the beds, and six patients went longer than fifteen minutes without anybody checking them.
}

{patient_assaulted:
    Agent HaX: And you struck a patient. In a hospital bed, on a ward running on paper.
    Agent HaX: I've read the statement from the bed opposite. I'm not going to read it out to you.
}

{guard_knocked_out:
    Agent HaX: Val Okonkwo, security officer, north corridor. Concussion, four days off, and a written statement that she was assaulted by an intruder.
    Agent HaX: She'd spent six weeks logging Graham Reeves and getting told to drop it.
    Agent HaX: The closest thing you had to an ally in that building, and you put her on the floor.
- else:
    // Round 1 (B3): a fight with Val that didn't end with her on the floor.
    {attacked_guard and player_was_ko:
        Agent HaX: Val Okonkwo. You went for her in her own corridor, and she put you on the floor.
        Agent HaX: She'd spent six weeks logging Graham Reeves. Then she had to log you.
    }
    {attacked_guard and not player_was_ko:
        Agent HaX: Val Okonkwo. You went for her in her own corridor, and she logged every second of it.
        Agent HaX: She'd spent six weeks logging Graham Reeves. Then she had to log you.
    }
    {val_caught_picking:
        Agent HaX: Val Okonkwo's incident log has you in it, crouched at her office door with a pick set.
        Agent HaX: Time, description, what you said. It's the most accurate document anybody produced that night.
    }
}

{ward_nurse_ko:
    Agent HaX: Sister Doyle, ward sister. You dropped her mid-shift. Patients on backup power, and the nurse in charge on the floor.
    // Only when her bay came through. The game does not record whether she was hit before or after
    // a Bed 2 arrest or Mr Pryce's death, so on those routes nothing here blames the harm on it.
    {not bed2_arrested and (ward_recovering or bed4_manually_stabilised):
        Agent HaX: Her bay pulled through. You were not owed that.
    }
}

{dr_kim_ko:
    Agent HaX: And Dr. Kim. Whatever she signed off or looked away from, you knocked her senseless in her own office to take what you needed.
    Agent HaX: She came round, cooperated, never named you. File that wherever you keep the things you'd rather not have done.
}

{gary_ko:
    Agent HaX: Gary Whitlock came round in an ambulance with his keycard gone and a fair idea of who took it.
    Agent HaX: Right about everything for six months, and the night's answer was to put him down and step over him.
    Agent HaX: He knows. He hasn't said. That's a debt, not an acquittal.
}

-> final_reflection

// ===========================================
// FINAL REFLECTION -- at most three lines, then a choice
// ===========================================

=== final_reflection ===
#speaker:agent_0x99

{player_cold and derek_link_made:
    Agent HaX: You named Derek before I did. That's the instinct I want.
}
{player_cold and not derek_link_made:
    Agent HaX: You went to Ghost's sums before I did. That's the instinct I want.
}
{player_shaken:
    Agent HaX: You asked who was behind it before you asked what it cost. Good. The day this stops costing you something is the day I start worrying about you.
}

{advised_board_refuse and paid_ransom:
    Agent HaX: Dr Kim spent trust she couldn't spare, and the board knows it.
}
{advised_board_pay and not paid_ransom:
    Agent HaX: You told Kim to pay, then found a way that didn't need paying.
    Agent HaX: She was ready to go into that boardroom and argue for a cheque. She never had to sign that cheque.
}
{advised_board_refuse and ghost_keys_used:
    Agent HaX: Dr Kim held the board off as you asked. Nobody paid, but the keys you brought her were Ghost's.
}
{advised_board_refuse and not paid_ransom and not ghost_keys_used:
    {bed2_fate_settled():
        Agent HaX: You kept your word to Kim. You got the keys without paying. It took longer than she'd staked on.
    - else:
        Agent HaX: And you kept your word to Kim. You said you'd get the keys without paying, and you did.
    }
}
{advised_board_time and not paid_ransom:
    Agent HaX: You told Kim the decision wasn't yours to make and asked her for time instead. She went into that room and bought it.
}
{advised_board_pay and paid_ransom:
    Agent HaX: You told Kim to pay, and that's how it ended. She trusted your read, and it held.
}

{ward_recovering and not paid_ransom and not ghost_keys_used:
    Agent HaX: Ghost built that choice so that it couldn't be got right. You found the way through it Ghost had bet nobody would.
- else:
    {ghost_keys_used:
        {exposed_hospital:
            Agent HaX: Ghost built that choice so that it couldn't be got right. You took the free keys and kept your word.
        - else:
            Agent HaX: Ghost built that choice so that it couldn't be got right. You took the free keys, then broke the promise they cost.
        }
    - else:
        Agent HaX: Ghost built that choice so that it couldn't be got right. You made it anyway, that morning, with half the facts.
    }
}

* [I made the best decision I could with what I had.]
    Agent HaX: You acted. That counts.
    -> mission_3_setup

* [I'm still not sure it was the right call.]
    {paid_ransom:
        Agent HaX: Forty-six people are alive today, and ENTROPY has funding. Both of those are true at once.
    - else:
        {ghost_keys_used:
            {exposed_hospital:
                Agent HaX: You paid ENTROPY nothing and had the wards back inside the hour. You sent the evidence you told Ghost you would, and that costs the hospital its good name.
                Agent HaX: All of those are true at once.
            - else:
                Agent HaX: You paid nothing and had the wards back inside the hour, then broke your word to Ghost. Now Ghost is in that network with a grievance.
            }
        - else:
            {ward_recovering:
                Agent HaX: You gave ENTROPY nothing and still had the wards back in four hours. That is about as well as this ends.
            - else:
                Agent HaX: ENTROPY went home empty-handed, and people died in the downtime. Both of those matter.
            }
        }
    }
    Agent HaX: I won't tell you which weighs more. I don't know, and neither does anyone who hasn't stood where you stood.
    -> mission_3_setup

* [What's next?]
    -> mission_3_setup

// ===========================================
// MISSION 3 SETUP
// ===========================================

=== mission_3_setup ===
#speaker:agent_0x99

Agent HaX: Zero Day Syndicate. They scanned 214 hospitals, sold Ghost the list, and sold the backdoor with it.
Agent HaX: Their invoice bills Ghost for target selection. Zero Day picked St. Catherine's first, then sold Ghost the way in.

Agent HaX: Shut down their marketplace and ENTROPY loses its target lists and its tooling across all cells. Operation Cyber Arsenal.

* [Let's take them down.]
    -> debrief_close

// Endings: once the structure answer has named the Architect, the question has had its answer.
* {q_architect < 1 and q_entropy_structure < 1} [And the Architect? Who coordinates ENTROPY?]
    -> architect_tease

=== architect_tease ===
#speaker:agent_0x99

Agent HaX: The Architect runs the cells, more of them than we've confirmed, and we don't know who they are yet.

Agent HaX: Eventually we'll have enough to identify them. Then we end this.

-> debrief_close

// ===========================================
// DEBRIEF CLOSE
// ===========================================

=== debrief_close ===
#speaker:agent_0x99

Agent HaX: Get some rest, Agent.

Agent HaX: We'll brief the next operation when you're ready.

// The conclusion aim's last task completes HERE (before any exit), so the bond_visualiser
// credits come after the debrief rather than over it.
#complete_task:hear_debrief
#complete_mission
#exit_conversation

-> END
