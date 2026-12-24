EXTERNAL player_name()

// All state read here comes from scenario globals synced into these VARs. No
// unbound EXTERNAL getters -- the engine binds only player_name, and any other
// EXTERNAL throws the moment the conversation opens.
VAR victoria_fate = ""
VAR danny_fate = ""
VAR danny_scene_opened = false // Synced scenario global: set once the Danny scene has opened
VAR player_approach = ""
VAR guard_detection_count = 0
VAR lore_history_found = false
VAR lore_catalogue_found = false
VAR lore_directive_found = false
VAR handler_trust = 50 // Synced scenario global: HaX's trust in the player, built up in the briefing; also raised by m03_opening_briefing
// Pass 3 (puzzle chains): Perfect Stealth must be earned past the guard (P6),
// the catalogue has its own consequence (P2), and HaX only quotes what the
// player brought out (P13).
VAR exec_office_entered = false
VAR guard_knocked_out = false
VAR catalogue_seen = false
VAR roster_seen = false
VAR usb_seen = false
// Pass 4 (design review): synced scenario globals for the receptionist KO (fix 2),
// the guard's cover choices (fix 6), the security recap (fix 7), the decode check
// (fix 8) and the briefing line HaX quotes back (fix 10).
VAR receptionist_ko = false
VAR guard_told_safetynet = false
// D187: synced scenario global, set where Terry believes the player's lie and waves them on; cleared when he turns them away. Read with guard_told_safetynet/guard_bribed so only a lie counts.
VAR guard_lie_believed = false
VAR guard_bribed = false
VAR called_it_murder = false
VAR directive_decoded = false
// Pass 5 (P2-7): a guessed decode doesn't earn the "you read it yourself" line.
VAR directive_guessed = false
VAR reception_badge_cloned = false
VAR victoria_card_cloned = false
VAR draft_seen = false
// Pass 4 round 2: set on first entry to the executive wing (HaX's guide mapping).
VAR exec_wing_entered = false
// Playtest round: set when the guard stops the player at night (m03_npc_guard.ink).
VAR guard_challenged = false
// Pass 5 (P3-9): set by globalVarOnKO on Danny.
VAR danny_ko = false
// D5-9: synced; the printed transaction log was read.
VAR transaction_log_read = false
// Pass 2 dialogue round 2 (D2-1): the player put "target selection" to Sterling's face.
VAR named_target_selection = false
VAR defended_danny = false // Synced scenario global: the player spoke up for Danny's survey to Sterling
// Story pass (flag 2): synced; Danny named the other survey sites on the FTP build.
VAR danny_named_sites = false
// Synced scenario globals for the day-staff knock-outs (ND-3): the debrief gate must see them.
VAR zainab_ko = false
VAR yusuf_ko = false
VAR wh_staff_attacked = false
VAR wh_staff_witnessed = false
VAR receptionist_attacked = false // Synced scenario global: Ffion was struck (office-life 4.1)
// Phase 2 slice 4 (m03 story rework): synced scenario globals for the guard, Sterling and sale lines.
VAR terry_to_sterling = false // Synced scenario global: Terry set off to tell Sterling (lie, notebook or SAFETYNET)
VAR sterling_alerted = false // Synced scenario global: Terry reached Sterling, or radioed her on a Run
VAR sterling_gone = false // Synced scenario global: Sterling left by the clock before any confrontation
VAR next_site_sold = false // Synced scenario global: the next hospital's sale clock ran out
VAR sterling_sale_asked = false // Synced scenario global: the player spent or kept the drive over the sold hospital
VAR sterling_site_traded = false // Synced scenario global: Sterling named the sold hospital for the drive
VAR sale_offer_closed = false // Synced scenario global: the open sale was settled in the room
VAR bag_seen = false // Synced scenario global: the player read Sterling's packed bag
VAR paper_trail_promised = false // Synced scenario global: player said "I'll get everything" on the revelation call

// Root divert. When a conversation has ended (-> DONE), the engine restores only
// its variables on the next talk and continues from the root (npc-conversation-
// state.js restoreNPCState). Without this line the root is empty and the player
// sees "(End of conversation)" instead of the start knot's re-entry routing.
-> start

=== start ===
// Set first: stops the debrief replaying after a reload, and arms the
// hear_debrief backstop if the page reloads before the last line.
#set_global:debrief_played:true
#speaker:narrator
Narrator: SAFETYNET headquarters. The morning after WhiteHat Security.

#speaker:agent_0x99
Agent HaX: There you are. Sit down before you fall down.

// Perfect Stealth needs all three: never detected, actually went past him into
// Sterling's office, and didn't simply knock him out (P6).
{ guard_detection_count == 0 and exec_office_entered and not guard_knocked_out and not guard_told_safetynet and not guard_bribed and not guard_challenged:
    // P1-9/P1-34: Perfect Stealth is hidden all night (story-gated on
    // perfect_stealth_earned). Set the gate, reveal and complete it here, only for a
    // player who earned it, so the recorded unlock and the gate agree.
    #set_global:perfect_stealth_earned:true
    #unlock_aim:perfect_stealth
    #complete_task:zero_detection
    Agent HaX: First thing I checked: the guard never once saw you. That's a rare night's work.
}
{ guard_told_safetynet and guard_knocked_out:
    // C5 (19 Dec): a guard who took it to Sterling did not "agree to help", and the
    // told-guard line below would say the reveal again. One line carries both here.
    { terry_to_sterling and sterling_alerted:
        Agent HaX: You showed the guard your credentials, he walked straight to Sterling with them, and then you put him on the floor.
    - else:
        Agent HaX: You showed the guard your credentials, he agreed to help, and then you put him on the floor. He'll be telling that story for years.
    }
}
{ guard_detection_count == 0 and guard_knocked_out and not guard_told_safetynet:
    Agent HaX: The guard never logged you. Mind you, he spent most of the night unconscious, so I'm not calling it stealth.
}
{ guard_detection_count == 0 and not guard_knocked_out and (guard_told_safetynet or guard_bribed):
    // D4-17: a bribe is paying, not talking. D4-4: the receipt line folds in here.
    {
    - guard_bribed:
        Agent HaX: The guard never logged you, because you'd paid your way past him. Five hundred pounds of ours. Finance will want a receipt.
    - terry_to_sterling and sterling_alerted:
        Agent HaX: The guard never logged you, because you'd talked your way past him. Not stealth.
    - else:
        Agent HaX: The guard never logged you, because you'd talked your way past him. Effective. Not stealth.
    }
}
// Round 2: only for players who went into his corridor and still kept clear of him.
{ guard_detection_count == 0 and guard_challenged and not guard_knocked_out and not guard_told_safetynet and not guard_bribed:
    Agent HaX: The guard stopped you. He never caught you at a lock, but he'll remember your face.
}
{ guard_detection_count == 0 and exec_wing_entered and not exec_office_entered and not guard_knocked_out and not guard_told_safetynet and not guard_bribed and not guard_challenged:
    Agent HaX: The guard never saw you. Then again, you never gave him the chance.
}
{ guard_detection_count == 1:
    // D4-16: "You recovered" is false after a fight.
    { guard_knocked_out:
        Agent HaX: The guard caught you once, and then you put him on the floor. The log's mostly about that now.
    - else:
        Agent HaX: Security flagged one run-in with the guard that turned ugly. It's on the log.
    }
}
{ guard_detection_count > 1:
    Agent HaX: The guard clocked you {guard_detection_count == 2:twice|more than twice}. You got it done. Nobody's going to call it quiet.
}
// Phase 2 slice 4: Terry walks to Sterling now (terry_to_sterling); sterling_alerted
// means he reached her, or radioed her on a Run. No "phone out" line any more: a
// told player he never reached gets no line (R2). Never keyed on guard_lie_believed
// alone: the alert reset clears it, and the notebook lie never sets it.
{ guard_told_safetynet and terry_to_sterling and sterling_alerted:
    { not guard_knocked_out:
        Agent HaX: You told Sterling's own guard who you work for, and he walked straight to her with it.
    }
    Agent HaX: That's what put her car out front.
}
{ terry_to_sterling and not guard_told_safetynet and not guard_bribed:
    { guard_lie_believed:
        Agent HaX: You lied to the guard about Sterling, and you got to her before he could check.
    - else:
        Agent HaX: You lied to the guard about Sterling, and he went to ask her.
        { sterling_alerted:
            Agent HaX: That's what put her car out front.
        }
    }
}
{ sterling_alerted and not terry_to_sterling and not guard_told_safetynet:
    { guard_knocked_out:
        Agent HaX: When you fought the guard, he got a call out to Sterling before he went down.
    - else:
        Agent HaX: When you ran from the guard, he radioed Sterling.
    }
    Agent HaX: That's what put her car out front.
}
// D187 (owner-approved): only a player who lied to Terry and was believed, with no walk
// (Sterling already dealt with or gone, or a save from before Phase 2).
{ guard_lie_believed and not guard_told_safetynet and not guard_bribed and not terry_to_sterling:
    Agent HaX: The guard believed you. Good work, and a gap in their security.
}
{ guard_bribed and (guard_detection_count > 0 or guard_knocked_out):
    Agent HaX: And there's five hundred pounds of ours in a security guard's pocket. Finance will want a receipt.
}
{ receptionist_ko:
    Agent HaX: The receptionist, Ffion Rees, is fine. Concussed, and still working out what she did to deserve it.
}

// D4-4: "Let's go through it." cut; mission_impact does that.
-> mission_impact

=== mission_impact ===
#speaker:agent_0x99
// A9: the network recap is cut (the player lived it, and the briefing and the logs told it).
{ called_it_murder:
    // A4 fix pass: quotes the reworded briefing option.
    Agent HaX: In the briefing you said they'd put a price on it being a hospital. Now we can prove they knew.
}
-> victoria_discussion

=== victoria_discussion ===
#speaker:agent_0x99
Agent HaX: Victoria Sterling. Sable.

{ victoria_fate == "recruited":
    -> victoria_recruited
}
{ victoria_fate == "arrested":
    -> victoria_arrested
}
{ victoria_fate == "ko":
    -> victoria_ko
}
{ victoria_fate == "escaped":
    -> victoria_escaped
}
-> phase_2_discussion

=== victoria_recruited ===
#speaker:agent_0x99
Agent HaX: And now she's ours. That was a hell of a call -- turning her instead of taking her.
* [She's worth more as a source than a headline.]
    Agent HaX: I agree. Just stay clear-eyed. She'll lie to us when it suits her.
    -> victoria_recruited_path
* [Phase 2 puts thousands at risk. Her intelligence gets us in front of it.]
    Agent HaX: If she delivers. If she isn't burned. If the Architect doesn't smell it. A lot of ifs, and she signed those invoices herself.
    -> victoria_recruited_path
* [Given the whole picture, it was the right call.]
    ~ handler_trust = handler_trust + 10
    # influence_increased
    Agent HaX: You were there. You made it. I'll back it.
    -> victoria_recruited_path

=== victoria_recruited_path ===
#speaker:agent_0x99
// D4-4: two lines folded into one; the aftermath says Zero Day doesn't know.
Agent HaX: Counter-intelligence is running her now. She stays at Zero Day, and the first package is already in: the Architect's comms protocols, the payment rails, contacts at the other cells.
// A9: Netherton's cover-sheet line and the directive aside are cut.
Agent HaX: Whether she stays turned is anyone's guess.
-> phase_2_discussion

=== victoria_arrested ===
#speaker:agent_0x99
Agent HaX: In custody. Conspiracy, computer misuse, and they want St. Catherine's on the charge sheet.
Agent HaX: Her lawyers are already calling it "market-driven research". It won't hold.
{ named_target_selection:
    Agent HaX: Not with "target selection, ten thousand" on her own invoice. And she called it consultancy to a SAFETYNET agent's face.
}
// D2-21: one owner per stance. "Pricing proves intent" stays with the phone call.
// D3-15: no repeat of the line HaX has just said.
* {named_target_selection} [She'll call it consultancy in court too.]
    Agent HaX: Targeting. That's the word the CPS will use.
    -> victoria_arrested_path
// D5-9: only for a player who has seen the figure (the roster or the printed log).
* {not named_target_selection and (transaction_log_read or roster_seen)} [She picked St. Catherine's off a survey of two hundred and fourteen.]
    Agent HaX: Targeting. That's the word the CPS will use.
    -> victoria_arrested_path
* [People died on what she sold. This is for St. Catherine's.]
    ~ handler_trust = handler_trust + 10
    # influence_increased
    Agent HaX: Yes. It is. #delivery: quietly
    -> victoria_arrested_path
* [Take the arms dealer, and every buyer downstream feels it.]
    Agent HaX: Every buyer downstream just lost their supplier. They'll pay more for worse.
    -> victoria_arrested_path

=== victoria_arrested_path ===
#speaker:agent_0x99
// Owner (24 Dec): what the arrest gave up, the other side of Sterling's "you see every one after it".
Agent HaX: Her keys opened the client database, and we're going through her buyers now. None of it reaches the Architect. And with her in a cell, we've nobody inside to warn us about the next hospital.
-> phase_2_discussion

=== victoria_ko ===
#speaker:agent_0x99
Agent HaX: Sterling went down on site. She's in a guarded bed, not a boardroom.
Agent HaX: We've got the evidence and the name either way. The Architect loses an operator -- she just won't be talking to us about it.
// D3-18: the pricing reason Victoria and the catalogue give.
* [She priced in how fast hospitals pay. She'd earned the file.]
    Agent HaX: Hard to argue. She'll wake up to a charge sheet.
    -> phase_2_discussion
* [Can we still charge her while she's out?]
    Agent HaX: Yes. The case doesn't need her talking.
    -> phase_2_discussion

=== victoria_escaped ===
#speaker:agent_0x99
// Phase 2 slice 4: two kinds of escape. sterling_gone = she left by the clock, before
// any confrontation (hax:extract_go_escaped); otherwise she walked past the player.
// The bag line needs bag_seen: the player read the bag, so it is not news.
Agent HaX: Sterling's in the wind.
{ sterling_gone:
    // C4 (19 Dec): after "That's what put her car out front" a second car line read as
    // the same departure told twice, with two different cars. Alerted players get the short line.
    { sterling_alerted:
        Agent HaX: She left before you got to her.
    - else:
        Agent HaX: She left before you got to her. Our car watched her go.
    }
    Agent HaX: We couldn't stop her: no warrant, and orders to stay covert. That's the cost: no interview, no arrest, no deal.
- else:
    Agent HaX: Our car watched her go. No warrant, and orders to stay covert.
}
{ bag_seen:
    Agent HaX: That bag under her desk was packed for Friday. She went early.
}
Agent HaX: We've got the case, and Sable's name is on the sale.
* [She can run. The proof stays here.]
    ~ handler_trust = handler_trust + 5
    # influence_increased
    Agent HaX: A cold read, and a defensible one. She'll surface. We'll be holding the file when she does.
    -> phase_2_discussion
* {sterling_gone} [I was too slow getting to her.]
    Agent HaX: You were. Next we watch the hospitals on her list.
    -> phase_2_discussion
* {not sterling_gone} [She goes dark, rebuilds, comes back as someone else. The cost of letting her walk.]
    Agent HaX: It is. But she walks knowing we can prove all of it. That changes how she moves.
    -> phase_2_discussion

=== phase_2_discussion ===
#speaker:agent_0x99
// A9 (owner call, 6 Dec): the directive speech, the three-option stance menu and the
// Architect revelation menu are cut. A6's phone line has already given the gist to every
// player who found the drive; the decode is the puzzle's payoff. ND-15: one line for decoders.
{ usb_seen or lore_directive_found:
    {
    - directive_decoded and not directive_guessed:
        Agent HaX: You've read the Architect's directive. Command has been working from your copy since first thing.
    - else:
        // M12a: a guessed decode is not the player's decode. HQ read the drive, as the credits say.
        Agent HaX: Our people decoded the Architect's directive from the drive you found. Command has been working from it since first thing.
    }
- else:
    // Pass 5 (R1-3): neutral, so it reads true for a player who never saw the drive.
    Agent HaX: The search team found a drive in Sterling's desk this morning. Phase 2 is the grid this winter, then hospitals on generator.
}
-> architect_investigation

=== architect_investigation ===
#speaker:agent_0x99
// A9: the sites outcome stays. ND-2: the recruit route patches slowly so Zero Day isn't told it was read.
// ND-10: nine hospitals do not patch overnight. ND-13: the 214 figure may not have reached the player.
// Phase 2 slice 4: the sale clock (next_site_sold) can run out before or after the sites
// are named. The Danny-KO route reads next_site_sold, never danny_ko alone (a player who
// calls in before the clock runs out had no sale). "Danny's", not "Foster gave you": on the
// protected route Danny phoned the list in himself.
// R1 m2: a KO can land before his scene opens (he is visible in his office), so a player
// who never met him hears the full name; "Danny" once the scene has run. Literal text per
// branch: the lint bans variables in voiced lines.
{
- danny_named_sites and not next_site_sold:
    { victoria_fate == "recruited":
        Agent HaX: Danny's nine hospitals, the ones on St. Catherine's build, get patched over the next month, one at a time, as routine.
    - else:
        Agent HaX: Danny's nine hospitals, the ones on St. Catherine's build, were all rung before breakfast. Those FTP boxes are off the internet.
    }
// MI2 sale choice: Sterling named it for the drive (that closes recruiting, so never recruited here).
- next_site_sold and sterling_site_traded:
    Agent HaX: Sterling named the hospital she'd sold. We rang them before six, and it's patched.
    { victoria_fate == "arrested":
        Agent HaX: And it's in her file that she helped.
    }
    // PX t-E: Danny named his nine as well, after the trade.
    { danny_named_sites:
        Agent HaX: We rang the other eight on Danny's list straight after.
    }
- danny_named_sites and next_site_sold:
    { victoria_fate == "recruited":
        Agent HaX: Danny's nine hospitals get patched over the next month, as routine. You turned Sterling, and she's told us which one sold, so that one goes first, quietly.
    - else:
        Agent HaX: Danny's nine hospitals were rung after the sale. Whichever one sold is patched, and the buyer paid for a hole that's already shut.
    }
// Owner call, 22 Dec: a recruited Sterling knows who bought, so HQ isn't guessing.
- next_site_sold and victoria_fate == "recruited":
    Agent HaX: The next hospital was sold last night. Sterling knows which one. We'll let her tell us when it won't burn her.
- next_site_sold and (danny_ko or danny_fate == "ko"):
    { danny_scene_opened:
        Agent HaX: One hospital on Danny's survey was sold last night. With Danny out cold, we're finding it the slow way.
    - else:
        Agent HaX: One hospital on Danny Foster's survey was sold last night. With him out cold, we're finding it the slow way.
    }
- next_site_sold:
    { danny_scene_opened:
        Agent HaX: One hospital on Danny's survey was sold last night, and we don't know which. We're checking them one at a time.
    - else:
        Agent HaX: One hospital on Danny Foster's survey was sold last night, and we don't know which. We're checking them one at a time.
    }
// The arrest took her phone before she answered: that sale never happened.
- sale_offer_closed and not next_site_sold:
    Agent HaX: We took Sterling's phone before she answered the buyer, so that sale's dead. It's locked, so it can't tell us which hospital.
    { danny_scene_opened:
        Agent HaX: Somewhere on Danny's survey is the next hospital, still on St. Catherine's build. We're checking them one at a time.
    - else:
        Agent HaX: Somewhere on Danny Foster's survey is the next hospital, still on St. Catherine's build. We're checking them one at a time.
    }
- danny_fate == "exposed":
    Agent HaX: The sale was still open when we pulled you out. Zero Day's gone quiet since. We're treating it as sold.
- danny_fate == "left":
    Agent HaX: The sale was still open when we pulled you out. Zero Day's gone quiet since. We're treating it as sold.
- else:
    // PX t-D: Sterling knocked out or gone by the clock, the sale never settled. The HUD was counting it.
    Agent HaX: The sale was still open when we pulled you out.
    { danny_scene_opened:
        Agent HaX: Somewhere on Danny's survey is the next hospital, still on St. Catherine's build. We're checking them one at a time.
    - else:
        Agent HaX: Somewhere on Danny Foster's survey is the next hospital, still on St. Catherine's build. We're checking them one at a time.
    }
}
// MI2 sale choice: the drive was not spent, and she was not recruited.
{ next_site_sold and not danny_named_sites and sterling_sale_asked and not sterling_site_traded and victoria_fate != "recruited":
    Agent HaX: Sterling could have told us which one. Now she won't.
}
-> danny_discussion

=== danny_discussion ===
// Pass 5 (P3-9): knocked out after his decision. The branch lines below would say he
// came in on his own, or is still deciding, about a man left unconscious.
{ danny_ko and danny_fate != "ko" and danny_fate != "":
    -> danny_ko_after_choice
}
#speaker:agent_0x99
{ danny_fate == "protected":
    // D2-7 / weakest line #16: what he did, not a verdict on him. Pays off the photo.
    // D3-14: he rang in, so "came in by himself" and the credit stay true.
    Agent HaX: Danny took your offer. He rang us from his desk, and our car had him within the hour.
    Agent HaX: He brought a box file and the photo off his desk, and he hasn't stopped talking since.
    { player_approach == "diplomatic":
        Agent HaX: You gave him a way out. He noticed.
    }
    Agent HaX: He won't be charged. He'll carry it anyway.
    // A4 fix pass: says only what the player did (put his survey to Sterling).
    { defended_danny:
        Agent HaX: I played him the part of the comms log where you told Sterling what drawing that survey had cost him. He asked to hear it again.
    }
    // D2-5: you told him "Sterling goes down for her part". Read it against her fate.
    { victoria_fate == "recruited":
        Agent HaX: Here's the knot. Danny thinks Sterling's going down. She isn't. She's ours, and his statement stays sealed or she's burned inside a week.
        Agent HaX: As far as Zero Day knows, he's off sick with stress. Which isn't even a lie.
        Agent HaX: Somebody has to tell him she's walking. It should be you.
    }
    { victoria_fate == "arrested":
        Agent HaX: He asked which floor they're holding Sterling on. I didn't tell him.
    }
    { victoria_fate == "escaped":
        Agent HaX: He thought she'd answer for it. He asked me this morning if she still would. I said "not yet".
    }
    { victoria_fate == "ko":
        Agent HaX: He asked if she'd end up in a cell. I told him that's the plan.
    }
    -> danny_reply_protected
}
{ danny_fate == "exposed":
    // D3-17: the fact, not a verdict.
    Agent HaX: Danny's been arrested. He'd worked out what the raise was for before he took it, and a court will care about the date.
    { player_approach == "aggressive":
        Agent HaX: You held him to it. I won't argue.
    }
    Agent HaX: He'll likely serve time. The deception's real and he's cooperating, so less than he fears.
    { defended_danny:
        Agent HaX: His solicitor's heard the part of the comms log where you told Sterling what drawing that survey had cost him. She'll use it. It won't change the charge.
    }
    // D2-5: the irony of the recruit ending, said once, as a cost.
    { victoria_fate == "recruited":
        Agent HaX: So the woman who lied to him gets a deal, and he gets a court date. I'll sign off on it. I won't pretend it's tidy.
    }
    { victoria_fate == "escaped":
        Agent HaX: And with Sterling gone, he's the only one standing in the dock for St. Catherine's. Juries notice that.
    }
    -> danny_reply_exposed
}
{ danny_fate == "left":
    Agent HaX: Danny.
    Agent HaX: He hasn't called. His phone's been off since last night and he's not at home.
    { player_approach == "cautious":
        Agent HaX: You let him choose. He chose to switch his phone off.
    }
    Agent HaX: If he comes in, he's a witness. If Zero Day's people find him first, he's a loose end to them. I've got someone watching his house.
    -> danny_reply_left
}
{ danny_fate == "ko":
    { danny_scene_opened:
        Agent HaX: Danny was found unconscious in his own office. We've got him in protective custody.
    - else:
        Agent HaX: Danny Foster was found unconscious in his own office. We've got him in protective custody.
    }
    Agent HaX: He'll cooperate when he comes round. His notes say he'd thought about coming to us. You took the choice out of his hands.
    -> danny_reply_ko
}
{ danny_fate == "":
    { danny_scene_opened:
        Agent HaX: You saw Danny and left him without a decision. His name's still in the recon files, so it'll surface.
    - else:
        Agent HaX: You never went to see the consultant, Danny Foster. His name's still in the recon files, so it'll surface. Where he lands is anyone's guess now.
    }
    -> danny_reply_none
}

// D3-4: the player answers HaX after the Danny lines. Stance only: each choice gets
// one reply and sets nothing. Every Danny fate that reaches here has at least one
// choice whatever Victoria's fate (protected and exposed have an "else" pair).
=== danny_reply_protected ===
#speaker:agent_0x99
* {danny_fate == "protected" and victoria_fate == "recruited"} [I'll tell him.]
    Agent HaX: Do it before Counter-intelligence does. They'll make it sound like a favour.
    -> final_assessment
* {danny_fate == "protected" and victoria_fate == "recruited"} [Not yet. Let him have a week.]
    Agent HaX: A week, then. After that he hears it from someone who doesn't care how it lands.
    -> final_assessment
* {danny_fate == "protected" and victoria_fate == "recruited"} [He thinks she'll answer for it. She will. Just not to him.]
    Agent HaX: That's the version I'd use. He won't thank you for it.
    -> final_assessment
* {danny_fate == "protected" and victoria_fate == "arrested"} [Tell him she isn't going anywhere.]
    Agent HaX: I did. He asked again an hour later.
    -> final_assessment
* {danny_fate == "protected" and victoria_fate == "arrested"} [He doesn't need to see her again.]
    Agent HaX: He'll see her in court. That's the one meeting I can't cancel.
    -> final_assessment
* {danny_fate == "protected" and victoria_fate == "escaped"} [I'll find her.]
    Agent HaX: You're the second person to say that this morning. He was the first.
    -> final_assessment
* {danny_fate == "protected" and victoria_fate == "escaped"} [He should stop asking.]
    Agent HaX: He won't. I wouldn't.
    -> final_assessment
* {danny_fate == "protected" and victoria_fate != "recruited" and victoria_fate != "arrested" and victoria_fate != "escaped"} [Good. He earned the way out.]
    Agent HaX: He did. Don't tell him I said so.
    -> final_assessment
* {danny_fate == "protected" and victoria_fate != "recruited" and victoria_fate != "arrested" and victoria_fate != "escaped"} [He'd have been safer keeping quiet.]
    Agent HaX: He tried that for months. You saw where it put him.
    -> final_assessment

=== danny_reply_exposed ===
#speaker:agent_0x99
* {danny_fate == "exposed" and victoria_fate == "recruited"} [She's worth more to us than he is. That's the arithmetic.]
    Agent HaX: Careful. You're starting to sound like her.
    -> final_assessment
* {danny_fate == "exposed" and victoria_fate == "escaped"} [He'll tell them everything. Let him.]
    Agent HaX: He's already started. They've sent out for more tape.
    -> final_assessment
* {danny_fate == "exposed" and (victoria_fate == "recruited" or victoria_fate == "escaped")} [I'll give evidence for him. She lied to him first.]
    Agent HaX: Put it in writing. It counts for more than you'd think.
    -> final_assessment
* {danny_fate == "exposed" and victoria_fate != "recruited" and victoria_fate != "escaped"} [Good. He should answer for it.]
    Agent HaX: He agrees with you. He said as much to the arresting officer.
    -> final_assessment
* {danny_fate == "exposed" and victoria_fate != "recruited" and victoria_fate != "escaped"} [Push for a lighter sentence. He came quietly.]
    Agent HaX: I'll put it in the file. Whether anyone reads that page is another matter.
    -> final_assessment

=== danny_reply_left ===
#speaker:agent_0x99
* {danny_fate == "left"} [He'll come in.]
    Agent HaX: Then I hope he's quicker about it than Zero Day.
    -> final_assessment
* {danny_fate == "left"} [I should have made the call for him.]
    Agent HaX: Maybe. He'd have hated you for it, and he'd be safe.
    -> final_assessment

=== danny_reply_ko ===
#speaker:agent_0x99
* {danny_fate == "protected" and danny_ko} [He'd already taken the offer. I still hit him.]
    Agent HaX: He had. Write that down as it happened.
    -> final_assessment
* {(danny_fate == "ko" or danny_ko) and danny_fate != "protected"} [It was the only way to keep him safe.]
    Agent HaX: It's one way. Write down why, before you forget.
    -> final_assessment
* {danny_fate == "ko" or danny_ko} [I lost my temper.]
    Agent HaX: Then say so in the report. It reads better than a reason.
    -> final_assessment

// D5-13: the one Danny fate that had no reply.
=== danny_reply_none ===
#speaker:agent_0x99
* [Bring him in.]
    Agent HaX: That's the plan. You could have saved us the trouble.
    -> final_assessment
* [He wasn't my job.]
    Agent HaX: He was somebody's. Now he's mine.
    -> final_assessment

=== danny_ko_after_choice ===
#speaker:agent_0x99
Agent HaX: Danny. You talked to him, then knocked him out in his own office.
Agent HaX: We picked him up this morning. He'll be explaining himself from a hospital bed first.
-> danny_reply_ko

// Pass 4 (fix 7), cycle 3 (D4-4): the defender's view of what let the player in,
// now asked for from aftermath_choices. One line each, only for what the player did;
// the distcc line always applies, since the ending needs that flag.
=== security_recap ===
#speaker:agent_0x99
{ reception_badge_cloned or victoria_card_cloned:
    Agent HaX: Their badges were MIFARE Classic. A reader in a pocket, a few seconds close up, and you have a copy.
}
{ draft_seen or roster_seen:
    Agent HaX: The CEO's password was the house reset default, printed on a slip on her own monitor.
}
// D5-14: no "And" when this is the whole answer.
Agent HaX: {reception_badge_cloned or victoria_card_cloned or draft_seen or roster_seen:And their|Their} records sat on the one box they knew was broken: a distcc daemon exploitable since 2004, left listening because it was useful.
-> closing

=== final_assessment ===
#speaker:agent_0x99
{ lore_history_found and (catalogue_seen or lore_catalogue_found) and (usb_seen or lore_directive_found):
    Agent HaX: And you brought the whole paper trail out. Their case and their plan, in their own words.
}
// Pass 5 (P4-48): only when the history or the catalogue is missing; a drive-only miss is
// covered in phase_2_discussion, and this block no longer names the drive.
{ not lore_history_found or not (catalogue_seen or lore_catalogue_found):
    // Pass 5 blind (B-5): reads on from the search team's drive line.
    { usb_seen or lore_directive_found:
        Agent HaX: You left some of the paper behind.
    - else:
        Agent HaX: The drive wasn't the only paper you left behind.
    }
    { not lore_history_found:
        Agent HaX: Their night-team induction sheet never left Sterling's filing cabinet.
    }
    { not (catalogue_seen or lore_catalogue_found):
        Agent HaX: The exploit catalogue stayed in the wall safe.
    }
    Agent HaX: Enough to charge and enough to warn. Not everything.
    { paper_trail_promised:
        Agent HaX: You said you'd get everything. You got the part that convicts her.
    }
}
// A4 fix pass (S3): the briefing approach, named back in the player's own words.
// One line for each value mission_approach writes: "I'll be thorough" = cautious,
// "I move fast" = aggressive, "I'll stay flexible" = diplomatic. Empty (briefing
// skipped) says nothing.
{
- player_approach == "cautious":
    { lore_history_found and (catalogue_seen or lore_catalogue_found) and (usb_seen or lore_directive_found):
        Agent HaX: You told me you'd be thorough and document everything. You did. I've had to borrow a second evidence locker.
    - else:
        Agent HaX: You told me you'd be thorough and document everything. Most of it. Next time, the drawers you skipped.
    }
- player_approach == "aggressive":
    { guard_detection_count == 0 and not guard_knocked_out:
        Agent HaX: You said you'd move fast, grab the objectives and get out. You did, and nobody kept up with you.
    - else:
        Agent HaX: You said you'd move fast, grab the objectives and get out. Fast got it done. Fast also left marks, and you've heard about them.
    }
- player_approach == "diplomatic":
    {
    - victoria_fate == "recruited":
        Agent HaX: You said you'd stay flexible and read the situation. Sterling's deal only happened because you did.
    - victoria_fate == "arrested":
        Agent HaX: You said you'd stay flexible and read the situation. You read it, and it said handcuffs. Fair.
    - victoria_fate == "escaped" and sterling_gone:
        Agent HaX: You said you'd stay flexible and read the situation. She ran, and ENTROPY will hear she got clear.
    - victoria_fate == "escaped":
        Agent HaX: You said you'd stay flexible and read the situation. You read it as letting her walk. I'd have read it differently.
    - else:
        Agent HaX: You said you'd stay flexible and read the situation. In the end the situation was a woman on the floor.
    }
}
// The catalogue's own consequence (P2). The vendor line stands alone: the
// anonymous-advisory knot is only reached when the directive was found.
{ catalogue_seen or lore_catalogue_found:
    // D4-4: folded to one line per branch.
    { victoria_fate != "recruited":
        Agent HaX: The catalogue goes out as an anonymous advisory, and every buyer on it learns we've read it.
    - else:
        Agent HaX: The catalogue trickles out as routine advisories, so nothing points back at her.
    }
}
// Pass 5 (R1-3): no praise for a clean job when bystanders were knocked out.
{ handler_trust >= 50 and (receptionist_ko or guard_knocked_out or danny_ko or danny_fate == "ko" or zainab_ko or yusuf_ko or wh_staff_attacked or wh_staff_witnessed or receptionist_attacked):
    // D5-16: no "we'll need you soon" tails; the closing line says what's next.
    { guard_knocked_out:
        Agent HaX: Terry Mott will remember last night.
    - else:
        { receptionist_ko or zainab_ko or yusuf_ko or wh_staff_attacked or wh_staff_witnessed or receptionist_attacked:
            Agent HaX: Some people who never signed up for this will remember last night.
        }
    }
    { danny_ko or danny_fate == "ko":
        { guard_knocked_out or receptionist_ko or zainab_ko or yusuf_ko or wh_staff_attacked or wh_staff_witnessed or receptionist_attacked:
            Agent HaX: Danny Foster will remember it too.
        - else:
            Agent HaX: Danny Foster will remember last night.
        }
    }
- else:
    // Pass 5 round 2: "saw the people in it" only for a player who met Danny.
    { handler_trust >= 60 and danny_fate != "":
        Agent HaX: I read your notes on Danny twice. That's not a complaint.
    }
    { handler_trust >= 60 and danny_fate == "":
        Agent HaX: Good work last night.
    }
    // Pass 5 blind (B-6): "Clean enough" only when the paper trail came out too.
    { (handler_trust >= 50) && (handler_trust < 60) && lore_history_found && (catalogue_seen or lore_catalogue_found):
        Agent HaX: Clean enough.
    }
    { (handler_trust >= 50) && (handler_trust < 60) && not (lore_history_found && (catalogue_seen or lore_catalogue_found)):
        Agent HaX: It's done.
    }
}
-> aftermath

=== aftermath ===
#speaker:agent_0x99
// D4-4: one line per branch.
{ victoria_fate != "recruited":
    Agent HaX: Zero Day's exposed and its buyers are scrambling. Ghost's still out there, but the people who armed them are on paper now.
- else:
    Agent HaX: Zero Day doesn't know it's been read, and nor do its buyers or the Architect. Ghost's still out there, and we know who armed them.
}
-> aftermath_choices

// A9: the other three questions are cut. The security recap stays as the one optional question
// (it teaches what to lock down); next steps move into the closing line.
=== aftermath_choices ===
#speaker:agent_0x99
* [What should they have locked down?]
    -> security_recap
* [Nothing else. I'm done.]
    -> closing

=== closing ===
#speaker:agent_0x99
Agent HaX: Go home and get some sleep.
// The conclusion aim's last task completes HERE, so bond_visualiser and the
// credits come after the debrief, not over it.
#complete_task:hear_debrief
#mission_complete
#exit_conversation
-> DONE
