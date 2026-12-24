// ================================================
// Mission 7: The Architect's Gambit
// Closing debrief -- Director Magnus Netherton, secure link from SAFETYNET HQ, the same night
//
// Opened by closing_debrief's eventMappings (scenario.json.erb): on a closed
// screen after the Architect's sign-off, or on a room entry, once the grid is
// saved, all four flags are in and the debrief has been requested (PASS 4:
// HaX's "Bring me in", or the debrief_fallback timer).
//
// Shape:
//   start -> the_win -> covered_operation -> revision_payoff
//         -> operations_gone_dark -> the_people
//         -> the_coda (two information levels) -> debrief_hub
//         -> the_stance -> handoff -> END
//
// Rules for this scene:
//   - Nobody absolves the player. Not Netherton, not HaX, not the narration.
//   - The two abandoned operations are read out by name and by number, always.
//   - The win is real. The floor still drops out. Both.
// ================================================

VAR player_name = "Agent 0x00"

// The win
VAR grid_saved = false
VAR countdown_expired = false
// PASS 5 alignment r1 (M1): set by HaX's mapping when flag 3 lands before the
// control room door was ever opened.
VAR logged_in_before_door = false
// Set on first entry to the control room; gates the "when you left that room" Mercer line.
VAR scada_door_reached = false

// The delegation
VAR team_assignment = ""
VAR team_redirected = false
VAR projection_revised = false
VAR redirect_declined = false
// PASS 5 alignment r1 (M3): the correction landed while the team could still move.
VAR revision_found_open = false
// PASS 5 alignment r2 (A2, m1-m3): the decode was read (flag 1 reward); the
// correction was stated before the team was committed; the decode was read
// while the window was open and the team elsewhere.
VAR found_coordination_traffic = false
VAR revision_before_commit = false
VAR decode_read_open = false
// PASS 5 puzzle chains r1 (C2): the decode was read before the team was
// committed, and the deduction wasn't made then.
VAR decode_before_commit = false

// People
VAR mercer_fate = ""
VAR mercer_stance = ""
VAR mercer_told_diversion = false
VAR elena_outcome = ""
VAR elena_met = false
VAR hollis_resolved = ""
VAR hollis_backed_off = false // Synced scenario global: the player stepped back at the checkpoint (also set by the badge clone)
VAR hollis_cloned = false // Synced scenario global: the player cloned his badge
VAR park_resolved = ""

// Knockout latches
VAR hollis_ko = false
VAR elena_ko = false
VAR mercer_ko = false
VAR park_ko = false
// S5: Park finished the cut (synced scenario global).
VAR backup_cut = false
VAR breakers_lost = false // S7: the feeder clock ran out (set by the scenario timer)
VAR mercer_sabotage_reversed = false // The player pressed Reclose; with breakers_lost it was too late to stop the loss
VAR vault_entered = false

// Lore
VAR found_tomb_gamma = false
VAR found_mole_evidence = false

// Written back
VAR debrief_stance = ""

// Local bookkeeping
VAR asked_tomb = false
VAR asked_how_he_knew = false
VAR asked_what_now = false
// Phase 4 dialogue C1 (D7-1): the between-read-outs beat asks this once.
VAR asked_on_me = false


// ================================================
=== start ===
// PASS 2 (lesson 46): take_the_debrief now completes on the LAST line
// (handoff), so the bond_visualiser opens after the debrief, not over it.
// debrief_played stops a replay after a reload; a room-entry mapping on
// agent_0x99 completes the task if the page reloads mid-debrief.
#set_global:debrief_played:true

// PASS 2 review minor 10: the debrief is the same night, over the secure
// link (the text says "tonight" and "four hours ago" throughout).
// Phase 4 dialogue C1 (D7-1): the two opening narrator lines merged.
Narrator: A borrowed office at the grid site, not long after the abort. On the secure link, Netherton sits down with a tablet, in the suit he briefed you in.

-> the_win


// ================================================
=== the_win ===

{grid_saved and not countdown_expired:
    Director Magnus Netherton: The sequence is terminated. All twenty-three transformers held. The projection said two hundred and forty to three hundred and eighty-five dead. That number is now zero.
- else:
    { countdown_expired:
        Director Magnus Netherton: The sequence was stopped, late and not tidily. The first step ran before the abort went through, and Seattle went dark. Steps two to four never ran.
    - else:
        Director Magnus Netherton: The sequence was stopped. Late, and not tidily, but stopped.
    }
}

// Round 3 trim: the substation count, the Seattle recovery and the VM recap now
// play after the first choice (revision_payoff), so the opening run to
// team_reaction is four lines or fewer on every route.

-> covered_operation


// ================================================
// Which operation the tactical team actually covered.
// ================================================
=== covered_operation ===

{
    - team_assignment == "fracture":
    -> covered_fracture
- team_assignment == "trojan_horse":
    { team_redirected:
        -> covered_trojan_redirect
    - else:
        -> covered_trojan_direct
    }
- team_assignment == "meltdown":
    -> covered_meltdown
- else:
    -> covered_none
}

= covered_fracture
Director Magnus Netherton: The team took the Washington data centre in eleven minutes. Sixty million records were gone, but they took the Social Fabric cluster before it published. The elections will run.
Director Magnus Netherton: Three Ghost Protocol operatives are in custody. Their traffic is our first hard line between Michael Reeves and the Architect.
-> revision_payoff

= covered_trojan_direct
// Fix round 5 (pace): the manifest line is cut. Fix round 6: this team never
// hears dark_trojan or short_trojan, so the else branch below carries "nine, not ninety".
Director Magnus Netherton: The team reached TechForge before the run started. Eight hundred and forty signing keys were revoked and no backdoor went anywhere. Twenty-four hundred vendors are having a miserable fortnight.
// PASS 5 alignment r2 (m1): a player who made the deduction (or heard Elena)
// before committing knew exactly what they were choosing.
// PASS 5 puzzle chains r1 (C2): the decode was in the player's kit at the
// commit, read but not put against the brief.
{
- revision_before_commit:
    // ms2 endings (7): the correction can come from Elena alone, so it doesn't say the player read the schedule.
    Director Magnus Netherton: You had their real timing before you made the call, and sent the team where the brief said nothing would happen. I would like that noted.
- decode_before_commit:
    Director Magnus Netherton: Their schedule was in your kit when you made the call. Whatever you read in it, you sent them to Austin.
// Phase 4 dialogue C1 (D7-6): found after the commit. revision_payoff no
// longer repeats the figures.
- projection_revised:
    Director Magnus Netherton: You found out what you had chosen while they were stopping it.
- else:
    Director Magnus Netherton: You had no way to know the payload would wake in nine days, not ninety. I would like it noted that you chose Austin anyway.
}
-> revision_payoff

= covered_trojan_redirect
Director Magnus Netherton: The team went to Austin on your amended tasking, forty minutes late, and stopped the run at roughly thirty per cent. Fourteen million systems took the backdoor first.
Director Magnus Netherton: Ninety days was the brief. Nine was the truth. You found that out with the clock running, and moved a committed team on it. Most people cannot do that.
-> revision_payoff

= covered_meltdown
Director Magnus Netherton: The team took TechCore's twenty-fourth floor and pushed defences to all twelve networks inside the window. Four thousand two hundred hospitals had an ordinary night.
// Phase 4 dialogue C1 (D7-2): four hours in, nothing has recovered yet.
Director Magnus Netherton: Two Digital Vanguard insiders were detained on the twenty-fourth floor. Ashford was not with them. Ashford is never with them.
-> revision_payoff

= covered_none
// Phase 4 dialogue C1 (D7-40): airborne in the briefing, so it circled.
Director Magnus Netherton: There is no tasking record for the tactical team. It circled over Denver all night and went nowhere. The other three operations went ahead on schedule, unopposed.
Director Magnus Netherton: I will need an explanation in writing. Not tonight.
-> revision_payoff


// ================================================
// What the revision was worth -- for players who found it and did not
// or could not act, and for players who never found it at all.
// ================================================
=== revision_payoff ===

{grid_saved and not countdown_expired:
    {
    - breakers_lost and mercer_sabotage_reversed:
        Director Magnus Netherton: Back to your side of it. One hundred and forty-seven substations are carrying load. Twelve south of the city went dark before you closed the feeders.
    - breakers_lost:
        Director Magnus Netherton: Back to your side of it. One hundred and thirty-five substations are carrying load. Twelve south of the city are dark until crews reclose them by hand.
    - else:
        Director Magnus Netherton: Back to your side of it. One hundred and forty-seven substations are carrying load.
    }
}
{countdown_expired:
    Director Magnus Netherton: On your side, crews are bringing Seattle back one substation at a time.
}
// PASS 5 alignment r1 (M1): the VM work, at game-design level. The debrief
// only opens with all four flags in, so this is never conditional on them.
// Fix round 5 (pace): the recap and "three mistakes" lines merged into one.
Director Magnus Netherton: Their backup server gave away an operator's name, read out the password, and let that account make itself root. You used all three.

{ projection_revised and team_redirected:
    -> revision_lesson
}

// PASS 2: the team was already on Trojan Horse -- the revision is what they
// were standing in, not a road not taken.
// Phase 4 dialogue C1 (D7-6): the team-on-Trojan-Horse player is already
// told the timing in covered_trojan_direct (fix round 6), so skip the analysis block.
{ projection_revised and team_assignment == "trojan_horse":
    -> revision_lesson
}

{ projection_revised and not team_redirected:
    // NEWLINES review: projection_revised can come from HaX's deduction
    // without Elena, so the line no longer credits her.
    Director Magnus Netherton: The Trojan Horse projection was understated.
    // PASS 2: was "timestamped an hour and six minutes before the tactical
    // element was committed", impossible -- the team is committed in the
    // briefing, before the player is inside.
    // PASS 5 alignment r1 (M3): only a player who found it with the window
    // open hears that the team "did not move". Found after the window shut
    // (40 minutes, or the flag 3 login) is reported as found, not ignored.
    {
    - revision_found_open:
        // PASS 5 puzzle chains r1 (C1): deduced before the commit, then sent
        // elsewhere with the window open. A choice, not a team left standing.
        {
        - revision_before_commit and not redirect_declined:
            Director Magnus Netherton: You had it before you made the call, and sent the team elsewhere. The window stayed open after that.
        - redirect_declined:
            Director Magnus Netherton: You weighed moving the team with the window open, and held. That is on the record as a decision.
        - else:
            Director Magnus Netherton: The team was not moved on it.
        }
        // Phase 4 dialogue C1 (D7-7): "The team not moving is a separate
        // sentence" cut; dark_trojan's "You knew" says it on the casualty figure.
    - team_assignment == "":
    // PASS 5 alignment r2 (m2): held before the commit, then sent elsewhere
    // after a login had already shut the window.
    - revision_before_commit:
        Director Magnus Netherton: You had it before you made the call, and sent the team elsewhere.
    // PASS 5 alignment r2 (m3): the decode was in hand with the window open;
    // the deduction came after it shut.
    - decode_read_open:
        Director Magnus Netherton: Their schedule was in your hands with the window open. You put it against the brief after it shut.
        Agent HaX: You found it late. The report will say both.
    // PASS 5 puzzle chains r1 (C2): read before the commit, the window shut by
    // a login while the team was still uncommitted. The timing was the player's.
    - decode_before_commit:
        Director Magnus Netherton: Their schedule was in your hands before you sent the team anywhere. You put it against the brief afterwards.
        Agent HaX: You found it late. The report will say both.
    - else:
        Director Magnus Netherton: You found it after the window had closed. That is in the report as found, not as ignored.
        Agent HaX: You found the thing that was built not to be found. The timing was his, not yours.
    }
    -> revision_lesson
}

{ team_assignment != "trojan_horse":
    // PASS 5 alignment r2 (A2): reading the decode no longer states the
    // deduction, so a player who read it and never called is not told
    // that nobody read it.
    // Fix round 5 (pace): the analysis note and the evidence line are one line.
    {found_coordination_traffic:
        Director Magnus Netherton: Analysis says the Trojan Horse projection was wrong. Their own schedule was in your hands tonight, and nobody put it next to the brief.
    - else:
        Director Magnus Netherton: Analysis says the Trojan Horse projection was wrong, and two copies of their schedule were in that building tonight. Nobody read them.
    }
}

-> revision_lesson

// PASS 4 (design review fix 16): the mission's central lesson, for every
// player. It used to be heard only by the "hardened" stance.
// Phase 4 dialogue C1 (D7-1, beat 3): the player can say the twist.
= revision_lesson
// Round 2 trim: the two reply choices are cut (run guard still holds); the line says both answers.
Director Magnus Netherton: Every figure you were briefed with came from material we captured. The Architect let us capture it. Our threat desk did not derive one.
-> operations_gone_dark


// ================================================
// The two that went unanswered. Always both. By name, by number.
// ================================================
=== operations_gone_dark ===

// Phase 4 dialogue C1 (D7-1): the narrator line that opened this cut.
// PASS 3 (puzzle-chains bug fix): an uncommitted team reads all three below.
{ team_assignment == "":
    Director Magnus Netherton: Three operations went unanswered. I am reading all three.
- else:
    Director Magnus Netherton: Two operations went unanswered. I am reading both.
}

// Phase 4 dialogue C1 (D7-1, beat 4): the player braces.
// m07 friction: the long read-outs are opt-in. The short version keeps the toll and the
// player's own outcome lines (the Agent HaX line on Trojan Horse), and cuts the detail.
// Fix round 5 (pace): the short read-out is first and the default; depth is opt-in.
+ [Just the figures, sir.]
    -> short_readout
+ [Read them in full, sir.]
    -> full_readout

= full_readout
// Phase 4 dialogue C1 (D7-1, beat 5): a beat between read-outs, never after
// the last one (meltdown is always last when it is dark).
{ team_assignment != "fracture":
    -> dark_fracture ->
}
{ team_assignment != "trojan_horse":
    -> dark_trojan ->
}
{ team_assignment != "meltdown":
    -> dark_meltdown ->
}
-> deaths

= short_readout
{ team_assignment != "fracture":
    -> short_fracture ->
}
{ team_assignment != "trojan_horse":
    -> short_trojan ->
}
{ team_assignment != "meltdown":
    -> short_meltdown ->
}
-> deaths

// PASS 2: sets up m08's "two of ours are dead at the sites the team could not reach".
// Phase 4 dialogue C1 (D7-1, beat 6): the line is the reply to either choice,
// so it can't add to the last read-out's run. The closing narrator line is cut.
// Fix round 5 (pace): no one-button stops, so the line plays straight on.
= deaths
Director Magnus Netherton: Two of our people died in those operations. Names withheld until the families are told.
-> the_people


= dark_fracture
// Phase 4 dialogue C1 (D7-2): first reporting, four hours in.
Director Magnus Netherton: Operation Fracture, Washington. Every voter record in forty-three states is gone, two secretaries of state are talking about postponing, and the desk expects twenty to forty dead this week.
->->

= dark_trojan
// Phase 4 dialogue C1 (D7-1): two pairs merged, so the read-out fits a run of nine.
Director Magnus Netherton: Operation Trojan Horse. Austin. Forty-seven million systems took a signed backdoor, and for nine days nothing will happen at all. Nine. The brief said ninety, and no projected fatalities.
Director Magnus Netherton: From day nine, dispatch in eleven counties drops calls. The desk projects ninety to a hundred and sixty dead over a month, too spread out for a coroner to see.
-> trojan_tail ->
->->

= short_fracture
Director Magnus Netherton: Operation Fracture, Washington. Every voter record in forty-three states is gone. The desk expects twenty to forty dead in the disorder this week.
->->

= short_trojan
Director Magnus Netherton: Operation Trojan Horse, Austin. Forty-seven million systems took a signed backdoor. It wakes in nine days, not ninety, and the desk expects ninety to a hundred and sixty dead.
-> trojan_tail ->
->->

= short_meltdown
Director Magnus Netherton: Operation Meltdown. Ransomware in four thousand two hundred hospitals. The desk projects eighty to a hundred and forty patients will not survive the week.
->->

= trojan_tail
// PASS 5 alignment r1 (M3): "You knew" only when the team could still have moved.
// revision_payoff already covers before-commit, uncommitted, declined and found-late.
{ revision_found_open and not revision_before_commit and not redirect_declined:
    // ms2 endings (1): revision_payoff has just said the team was not moved; HaX doesn't say it again.
    Agent HaX: Somebody has to write down that you knew. It'll be me, and not to punish you.
}
->->

= dark_meltdown
// Phase 4 dialogue C1 (D7-2): first reporting, four hours in; the deaths are a projection.
Director Magnus Netherton: Operation Meltdown. Twelve targets, one command. Futures are down fourteen per cent, banking has been dark since three, and the ransomware is in four thousand two hundred hospitals.
Director Magnus Netherton: The desk projects eighty to a hundred and forty patients will not survive the week. The ransomware started on your clock, while you {countdown_expired or (breakers_lost and not mercer_sabotage_reversed): held the grid|saved eight point four million} in Portland.
->->


// ================================================
// The people in this building. Nobody who was knocked down
// gets narrated as though they walked out.
// ================================================
=== the_people ===

{
    - mercer_ko:
    Director Magnus Netherton: Dr. James Mercer left that control room on a stretcher and in custody. He has not said a word since he came round.
- mercer_fate == "arrested":
    Director Magnus Netherton: Dr. James Mercer is in custody and talking, which is more than I expected. He read that projection and he signed it.
- mercer_fate == "escaped":
    Director Magnus Netherton: Dr. James Mercer left before the cordon closed, because you let him walk out of that room. We have a name and no idea which country. He will surface.
// Phase 4 dialogue C1 (D7-39): hostile and left standing.
- mercer_fate == "ko":
    Director Magnus Netherton: Dr. James Mercer came at you in that control room. By the time the police reached it, he was gone.
- scada_door_reached:
    Director Magnus Netherton: Dr. James Mercer was still at the master console when you left that room. By the time the police reached it, he was not.
- else:
    Director Magnus Netherton: Dr. James Mercer was at the master console the whole time you were in the building. By the time the police reached it, he was not.
}

// PASS 4 (design review fix 4): the statement and transcript exist only for
// a Mercer in custody and talking. Escaped, knocked down or walked off: the
// fate-neutral lines.
{
    - mercer_stance == "condemned":
    { mercer_fate == "arrested" and not mercer_ko:
        Director Magnus Netherton: You told him what he was. He recorded it in his own statement, which I find interesting.
    - else:
        Director Magnus Netherton: You told him what he was. He took that with him.
    }
- mercer_stance == "reasoned":
    { mercer_fate == "arrested" and not mercer_ko:
        Director Magnus Netherton: You argued with him. On the transcript you read as the only person who thought he was worth arguing with.
    - else:
        Director Magnus Netherton: You argued with him. He will remember being argued with.
    }
- mercer_stance == "silent":
    { mercer_fate == "arrested" and not mercer_ko:
        Director Magnus Netherton: You opened with silence. He appears to have found that harder than anything you could have said.
    - else:
        Director Magnus Netherton: You opened with silence. He will have found that harder than anything you could have said.
    }
}

// Fix round 6 (S1): the mercer_told_diversion line is cut (no new fact; the
// stance line above already covers what the player said to him).

{
    - elena_ko:
    Director Magnus Netherton: Elena Rodriguez came round in the server hall, the only one on their side who tried to stop it. Her statement will be an awkward document.
- elena_outcome == "turned":
    Director Magnus Netherton: Elena Rodriguez gave a statement without being asked twice. Analysis wants her. I have not decided.
- elena_outcome == "fled":
    Director Magnus Netherton: Elena Rodriguez left before the cordon. She took nothing and broke nothing on her way out, which tells me something.
// PASS 4 (design review fix 3): met, but neither turned nor pressured.
- elena_met:
    Director Magnus Netherton: Elena Rodriguez talked to you and you left her at the rack. The police found her there, the hospital column half put back.
- else:
    Director Magnus Netherton: Nobody spoke to the engineer in the server hall. She is gone, with everything she knows.
}

{
    - hollis_ko:
    // PASS 2: he was paid (his own ink: "a number in my account"), so the old
    // "no connection beyond a bad night" / "social engineering" lines contradicted him.
    Director Magnus Netherton: The checkpoint guard is in hospital with a head injury. Ray Hollis, thirty-six, two children, paid to renew Mercer's credentials in June.
- hollis_resolved == "talked":
    // PASS 5 puzzle chains r1 (N1): on the talk route he refuses the police
    // and walks out through the muster door (his deal_take).
    Director Magnus Netherton: The police picked Ray Hollis up at the gate. He told you more about the vault than he has told us.
- hollis_resolved == "evaded":
    // Blind playtest m07 (18 Dec, m3): the line said the same thing whatever the
    // player did at the desk. Now it names what they did.
    {
    - hollis_cloned:
        Director Magnus Netherton: Ray Hollis is still at his post and never knew you copied his badge. He is still on their payroll. We know his name. It will keep.
    - hollis_backed_off:
        Director Magnus Netherton: You stepped back and Ray Hollis let you pass. He is still at his post, with the money still in his account. We know his name. It will keep.
    - else:
        // ms2 endings (5): this route includes a player he challenged who then slipped past.
        Director Magnus Netherton: Ray Hollis never stopped you. He is still at his post, and still on their payroll. We know his name. It will keep.
    }
// PASS 3: nobody dealt with him (never spoken to, or he went for the agent and was left standing).
- else:
    {hollis_resolved == "ko":
        Director Magnus Netherton: Ray Hollis was still at his post when the police reached the gate. He went for our agent. We will be asking why.
    - else:
        Director Magnus Netherton: Ray Hollis was still at his post when the police reached the gate. Nobody had asked him anything yet. We will.
    }
}

{
    - backup_cut and park_ko:
    Director Magnus Netherton: Park was knocked out after he opened the transfer switch. The backup was already gone.
- backup_cut and not park_ko:
    Director Magnus Netherton: Park finished the cut. The plant lost its backup power.
- park_ko:
    Director Magnus Netherton: Thomas Park was found unconscious in the cable vault, four minutes from cutting the backup power that control centre needed to restart.
- park_resolved == "talked" and not backup_cut:
    // PASS 2: he walks out saying "I'm not going to help you", so he is not
    // "cooperating" and has given nothing up.
    Director Magnus Netherton: Thomas Park walked out of the vault into the police cordon. He has given his name and nothing else. He left the switch alone.
// Only reached when the cut did not happen (the grid was held before he finished).
- park_resolved == "evaded":
    Director Magnus Netherton: Thomas Park slipped out through our cordon. The abort came before he finished the cut.
- park_resolved == "ko":
    Director Magnus Netherton: Thomas Park came at you in the vault and was gone before the police got down. The abort came before he finished.
- vault_entered:
    Director Magnus Netherton: You found Thomas Park in the vault and left him to it. The abort came before he finished.
- else:
    Director Magnus Netherton: Nobody reached the cable vault before the police. Tools on a mat, and a cut the contractor in the cable vault never finished.
}

// S7-I8: the feeders Mercer opened were not reclosed in time.
{breakers_lost and not (grid_saved and not countdown_expired):
    {mercer_sabotage_reversed:
        Director Magnus Netherton: Twelve substations south of the city went dark before you closed the feeders.
    - else:
        Director Magnus Netherton: Twelve substations south of the city are dark until crews reclose them by hand.
    }
}

-> the_coda


// ================================================
// Turn two of the twist. Two information levels.
// ================================================
=== the_coda ===

// Phase 4 dialogue C1 (D7-1): a beat between the site list and the coda.
// Fix round 5 (pace): the "Then it's over." / "(Say nothing.)" stop is cut.
Agent HaX: Director. It isn't in the reporting yet.
{ found_mole_evidence:
    -> coda_full
- else:
    -> coda_thin
}

= coda_full
// Phase 4 dialogue C1 (D7-41): forty, as the intercept document says.
Agent HaX: Our agent recovered an intercept in the cable vault, from a safetynet.gov address to the Architect. Four lines: four targets, simultaneous, 0x00 to Portland, one team uncommitted, window forty minutes.
// Round 2 trim: the "That's my deployment" / "When was it sent?" stop is cut (run guard).
Agent HaX: It predates the deployment order by fifty-one minutes. I checked three times. Whoever sent it had the assignment before we did.
// Phase 4 dialogue C1 (D7-1): merged; the list line cut.
Agent HaX: He built a problem with no right answer, pointed one agent at it, and watched what we protect.
-> coda_close

= coda_thin
// Phase 4 dialogue C1 (D7-10): his first call can come at the checkpoint or later.
Agent HaX: The calls. He had your handset tonight, and your designation. He knew you were in Portland, and that there was one team and three targets.
// Round 2 trim: the "Nobody outside SAFETYNET knew that" / "How?" stop is cut (run guard).
Agent HaX: I've been through the tasking chain twice. There's no point where he could have learned any of that, and I can't explain it, sir.
Agent HaX: Four operations, one clock, one team, built as a controlled test. Something in that building could have shown how he knew. We didn't find it.
-> coda_close

// Phase 4 dialogue C1 (D7-1): Tomb Gamma moved to the hub (q_tomb), for a
// player who found it. Beat 8 before "Look at me".
= coda_close
// Fix round 5 (pace): the two reply stops and the two "Look at me" lines are one line.
{countdown_expired:
    // Proof B3: the losses are told above and are still going on, so this line doesn't retell them.
    Director Magnus Netherton: Agent, look at me. Three states were meant to go dark tonight. He planned for you. You still stopped the rest.
- else:
    {breakers_lost and not mercer_sabotage_reversed:
        Director Magnus Netherton: Agent, look at me. Almost everyone has power. He planned for you. You still held the grid.
    - else:
        Director Magnus Netherton: Agent, look at me. Eight point four million people have power. He planned for you. You still held the grid.
    }
}
-> debrief_hub


// ================================================
// Hub -- optional questions, then the stance.
// ================================================
=== debrief_hub ===

- (options)
Director Magnus Netherton: {&Anything you want on the record before I close this?|Anything else?|Anything further?|Is that everything?}

* {found_mole_evidence and not asked_how_he_knew} [Who sent that message, sir?]
    -> q_who_sent_it
* {not found_mole_evidence and not asked_how_he_knew} [Then how did he know where I would be, sir?]
    -> q_who_sent_it
// PASS 4 (design review fix 5): only for a player who has heard the name.
* {found_tomb_gamma and not asked_tomb} [Tomb Gamma. Is that a place we can go?]
    -> q_tomb
* {not asked_what_now} [What happens to me now?]
    -> q_what_now
// Phase 4 dialogue C1 (D7-8): the question hasn't been asked yet.
+ [Nothing more from me, sir. Ask me the question.]
    -> the_stance

= q_who_sent_it
~ asked_how_he_knew = true
{ found_mole_evidence:
    Director Magnus Netherton: The sender's name was stripped before it reached us. Deliberate, and competent.
    Director Magnus Netherton: Level five clearance sees the tasking board before a deployment goes out. Level five is a small room.
- else:
    // RC F5: no message has been mentioned to this player, so answer the question asked.
    // R1 minor: "those two facts" lost its referent once the opener changed.
    Director Magnus Netherton: Someone told him. I cannot show you who. Nobody outside this agency could have.
}
Director Magnus Netherton: I have counted, and I do not like the number. I will not say it in a building I did not secure myself.
-> options

= q_tomb
~ asked_tomb = true
Agent HaX: The dossier from the vault says active, classed as a workshop. The coordinates were stripped before the copy was made.
Agent HaX: "Everything the cells field has been through Gamma first. Including the people."
Director Magnus Netherton: Not yet. A designation, a classification and the outline of a place.
Director Magnus Netherton: Somebody knows where it is. That somebody has been reading our tasking board.
-> options

= q_what_now
~ asked_what_now = true
Director Magnus Netherton: Regulation requires seventy-two hours of recovery leave after an operation like this. You will take it. Section eleven.
Director Magnus Netherton: Then you will be read into something I would rather not be opening.
-> options


// ================================================
// The player's position on their own triage. Real state.
// ================================================
=== the_stance ===

// Phase 4 dialogue C1 (D7-4): a player who never sent the team is asked
// about that, and can't claim a call they didn't make.
{team_assignment == "":
    Director Magnus Netherton: One question, and it goes in your file in your words. Three operations, one team, and you never sent it. Where do you stand on that?
- else:
    Director Magnus Netherton: One question, and it goes in your file in your words. Three operations, one team, and you chose where it went. Where do you stand on that?
}

* {team_assignment != ""} [I made the call on the numbers I had. I'd make it again.]
    #set_global:debrief_stance:defended
    // PASS 5 puzzle chains r1 (N3): not "Good" straight after "Nobody put it
    // next to the brief" to a player who read the decode and never deduced.
    // Phase 4 dialogue C1 (D7-9): nor after a correction held with the window open.
    {
    - revision_found_open and not team_redirected and not redirect_declined:
        // ms2 endings (8): with the correction in hand before the commit, the numbers never changed after it.
        {revision_before_commit:
            Director Magnus Netherton: You had the real numbers when you made it. That answer will need more than one sentence in a review room.
        - else:
            Director Magnus Netherton: The numbers you had changed while the window was open, and the team stayed where it was. That answer will need more than one sentence in a review room.
        }
    - found_coordination_traffic and not projection_revised and team_assignment != "trojan_horse":
        Director Magnus Netherton: That answer will stand up in a review room until somebody reads tonight's log.
    - else:
        Director Magnus Netherton: Good. That answer will stand up in any review room you ever sit in.
    }
    Director Magnus Netherton: It is also the predictable answer, and predictable is what he was shopping for tonight. Keep the discipline. Check where your numbers come from.
    -> handoff

* {team_assignment != ""} [Two operations went dark because of a choice I made. That is mine to carry.]
    #set_global:debrief_stance:owned
    Director Magnus Netherton: Partly. I have watched agents hand that weight to someone else, and I did not like what they became.
    Director Magnus Netherton: So carry it accurately. The choice was yours. The menu was his. And he is still out there.
    -> handoff

* {team_assignment == ""} [I didn't make the call. Three went dark. That's mine.]
    #set_global:debrief_stance:owned
    Director Magnus Netherton: It is. Leaving the team in the air was the most expensive answer on the board.
    Director Magnus Netherton: Carry it accurately. The menu was his. Not choosing was yours.
    -> handoff

// Phase 4 dialogue C1 (D7-4, fixer's addition): the uncommitted player never
// did the sum, so neither the choice nor the reply says they did.
* [Don't ask me to rank them, sir. {team_assignment == "":I didn't tonight and I won't now.|I won't do that arithmetic twice.}]
    #set_global:debrief_stance:refused
    Director Magnus Netherton: There is no exchange rate between a vote and a life. Anyone who offers you one is selling something.
    {team_assignment == "":
        Director Magnus Netherton: I will note the refusal. You made it tonight as well, and three operations went dark while you did. That one you will have to live with.
    - else:
        Director Magnus Netherton: I will note the refusal. I will also note that you did the sum anyway, tonight, because somebody had to. You will live between those two. Most of us do.
    }
    -> handoff

* [I want the numbers before he writes them. Next time.]
    #set_global:debrief_stance:hardened
    // PASS 5 alignment r2 (N1): no praise for speed straight after "You knew"
    // to a player who held the correction with the window open and let it
    // pass. A redirect weighed and declined is a decision, so it keeps it.
    {
    - revision_found_open and not team_redirected and not redirect_declined:
        Director Magnus Netherton: Yes. You had one of his numbers in your hands tonight. Next time it moves the team.
    // PASS 5 puzzle chains r1 (N3, fixer's addition): the same speed praise
    // would follow "Nobody put it next to the brief".
    - found_coordination_traffic and not projection_revised and team_assignment != "trojan_horse":
        Director Magnus Netherton: Yes. Next time, use what you find.
    // Phase 4 dialogue C1 (D7-4)
    - team_assignment == "":
        Director Magnus Netherton: Yes. Next time, make the call while you work it out.
    - else:
        Director Magnus Netherton: Yes. Almost nobody gets there this quickly.
    }
    Director Magnus Netherton: I will raise it with the Council on Monday. It will not be a pleasant meeting. I intend to have it.
    -> handoff


// ================================================
=== handoff ===

// PASS 5 alignment r1 (m7): not for a night with no team sent or Seattle dark.
// PASS 5 alignment r2 (N1): nor when the correction was found with the window
// open and the team left where it was without a declined redirect.
// PASS 5 puzzle chains r1 (N3): nor after "Nobody put it next to the brief".
{team_assignment != "" and not countdown_expired and not (revision_found_open and not team_redirected and not redirect_declined) and not (found_coordination_traffic and not projection_revised and team_assignment != "trojan_horse"):
    Director Magnus Netherton: Above expectations, Agent. I do not say that often and I am not going to elaborate on it.
- else:
    Director Magnus Netherton: You finished it, Agent. I will write the rest myself.
}

// Round 2 trim: the "Why without windows, sir?" stop is cut; the answer follows
// the leave line directly (run guard: stance reply to the end stays under nine).
// Fix round 5 (pace): the two closing lines are one.
Director Magnus Netherton: Report to headquarters when you can, in a room without windows. Until I know who told him where we sent you, every briefing I give may reach ENTROPY too.

// Fix round 6: the lost-breakers state gets its own closing line (12 substations dark).
{
- countdown_expired or (breakers_lost and not mercer_sabotage_reversed):
    Narrator: Outside, most of three states sleep with the lights on. Somewhere else, the Architect reads the result, and is pleased.
- else:
    Narrator: Outside, across three states, people are asleep with the lights on. Somewhere else, the Architect reads the result, and is pleased with it.
}

// PASS 2 (lesson 46): the conclusion aim's last task completes HERE, so the
// bond_visualiser and credits come after the debrief, not over it.
#complete_task:take_the_debrief
#exit_conversation
-> DONE
