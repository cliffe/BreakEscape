// ===========================================
// ACT 1/2 NPC: Dr. Sarah Kim -- Chief Technology Officer
// Mission 2: Ransomed Trust
//
// Kim is the person who called you in and the person who caused this, and she
// knows both of those things at the same time. She is the mission's exposition
// engine for the central premise -- SHE CANNOT AUTHORISE ANYTHING, because the
// system that grants authorisation is behind the ransom screen. That is the
// line that makes the whole mission make sense, and it comes from her.
//
// She refuses the boardroom code (Security asked her to keep it shut) but it is in the
// diary on her desk. She gives: the pointer to Gary, a countersigned paper
// badge that opens nothing, and the fire-drill seed (she never approved it).
//
// Her big consequence choice is the board vote. advised_board_pay /
// advised_board_refuse are read back in the closing debrief against what the
// player ACTUALLY did at the recovery console. Telling her to hold the line
// and then paying anyway is a specific, remembered betrayal.
// ===========================================

EXTERNAL player_name()

VAR kim_guilt_revealed = false
VAR topic_attack_vector = false
VAR topic_gary = false
VAR topic_ransom_vote = false
VAR topic_fire_drill = false
VAR topic_escrow = false
VAR kim_said_reeves = false
VAR kim_said_decision = false
VAR player_warned_kim = false
VAR access_explained = false
VAR advised_on_vote = false
VAR advised_board_refuse = false // Synced scenario global: the player told Kim to refuse the ransom (set by tag in the vote knot)
VAR kim_gave_route = false   // Kim gave the way to Gary herself, so HaX does not repeat it
VAR kim_statement_given = false   // protect_gary and board_coverup both hand it over; only once
// Pass 4 dialogue: a re-talk re-navigates to hub, so the hub carries the return greeting.
// hub_quiet skips it once after a reply or a goodbye.
VAR hub_quiet = false
VAR kim_cold = false   // local: the player pushed the accusation; she answers business only
VAR kim_intro_done = false   // local: set in first_meeting; saved variables survive a reload, visit counts do not (G4)
VAR kim_cover_heard = false  // NPC-local, saved: cover_reaction was heard (the hub used the knot visit count)
VAR kim_accuse_soft_heard = false // NPC-local, saved: the soft apology was heard; the push branch still uses kim_cold

// Synced from globalVars by engine at call-open
VAR insider_evidence_partial = false
VAR insider_identified = false
VAR insider_confronted = false // Synced scenario global: Reeves has been named to his face (arrest, exposure, handover or hostile)
VAR cover_burned = false
VAR cover_restored = false
VAR board_coverup_email_found = false
VAR gary_evidence_recovered = false // Synced scenario global: the player has taken Gary's emails from his cabinet
VAR offline_keys_recovered = false
VAR ransom_decision_made = false // Synced scenario global: the ransom decision has been made at the console
VAR paid_ransom = false
VAR ghost_keys_used = false
VAR kim_has_escrow_keys = false // Synced scenario global: the player handed Kim the escrow keys (hand_keys)
VAR escrow_safe_known = false // Synced scenario global: the player has learnt of the emergency-store safe (flag 1, snag list, Kim, HaX, or opening it)
// Playtest loop round 1: B11 retires the IT escape hatch once IT is open; R7 retires
// the boardroom-code question once her diary has been read.
VAR it_door_open = false
VAR keycard_held = false // Synced scenario global: the player already holds Gary's server-room card (M2 routing gate)
VAR found_boardroom_code = false

// ===========================================
// ENTRY
// ===========================================

=== start ===
// Round 1 (B11): a player who took "Tell me about Gary." never passes access_problem,
// so a re-talk must not replay the first meeting.
{access_explained or first_meeting or kim_intro_done:
    -> returning
}
-> first_meeting

=== first_meeting ===
// Round 1 (B11): near the top (README rule), so every route through the meeting counts.
#complete_task:meet_dr_kim
#unlock_aim:access_it_systems
~ kim_intro_done = true
Narrator: Dr. Sarah Kim stands at the window with a mobile in each hand. She's been on the phone since three, and good tailoring can't hide it.

{
- ransom_decision_made and not kim_said_decision:
    ~ kim_said_decision = true
    {
    - paid_ransom and advised_board_refuse:
        Dr. Sarah Kim: It's paid. You told me to refuse, and I held the board to it until you paid from the console. I'll still tell them it was my decision.
    - paid_ransom:
        Dr. Sarah Kim: It's paid. I'll tell the board it was my decision.
    - ghost_keys_used:
        Dr. Sarah Kim: Free keys, from the people who locked us out. I'll take the wards back, and I'll ask what it cost later.
    - else:
        Dr. Sarah Kim: The wards are coming back and nobody was paid. I can say that in the room.
    }
    // S5-34: the pre-decision briefing no longer applies; the hub offers what is still open.
    ~ hub_quiet = true
    -> hub
- not ransom_decision_made:
    Dr. Sarah Kim: You're the consultant. Good. The board call's at eight, and they want to pay.
}

* [Then let's get on. Tell me how they got in.]
    # influence_increased
    -> explain_attack

* {not ransom_decision_made} [You called us in. That took nerve, given what the vote's going to cost you.]
    # influence_increased
    Dr. Sarah Kim: Nerve. That's a generous word for it.
    Dr. Sarah Kim: I'd already decided who was to blame. I wanted somebody in the building who wasn't me.
    ~ kim_guilt_revealed = true
    -> explain_attack

* {not ransom_decision_made} [What do you need from me?]
    # influence_increased
    Dr. Sarah Kim: ...Yes. All right.
    Dr. Sarah Kim: I need an alternative. Any alternative. I cannot walk into that room with nothing but a Bitcoin address.
    -> explain_attack

// ===========================================
// HOW THEY GOT IN
// ===========================================

=== explain_attack ===
~ topic_attack_vector = true

Dr. Sarah Kim: The backup server. A known flaw in its file-transfer software, on a unit the vendor stopped supporting years ago.

Dr. Sarah Kim: I won't pretend I understand the detail. That's Gary Whitlock's world, and he's been trying to explain it to me since May.

Dr. Sarah Kim: What I understood was the figure next to it. Eighty-five thousand pounds.

* [And you deferred it.]
    ~ kim_guilt_revealed = true
    Dr. Sarah Kim: I deferred it. Yes. Say the next bit as well. You've clearly got it ready.
    -> the_deferral

* [What did you spend it on instead?]
    ~ kim_guilt_revealed = true
    Dr. Sarah Kim: You know the answer, or you wouldn't ask.
    -> the_deferral

* [Understood. Tell me about Gary.]
    ~ topic_gary = true
    -> discuss_gary

=== the_deferral ===
~ kim_guilt_revealed = true

Dr. Sarah Kim: A replacement scanner. Three point two million.

Dr. Sarah Kim: And yes, I can defend it. I did, to a commissioning board, with a slide deck. Imaging capacity against infrastructure that had never once failed.

Narrator: She looks at the dead screen on her desk.

Dr. Sarah Kim: "Never once failed." That was the actual sentence. I said it out loud on Tuesday.

* [You made a clinical trade-off with the information you had. That's the job.]
    # influence_increased
    Dr. Sarah Kim: I had the information. That's the difficulty. It was in my inbox seven times.
    -> access_problem

* [You had a written warning from your own administrator. Seven of them.]
    # influence_decreased
    Dr. Sarah Kim: I know exactly how many. I replied to all of them.
    Dr. Sarah Kim: Better you say it to me than a coroner. Get on with your job.
    -> access_problem

* [Save it for the inquiry. Right now I need doors.]
    # influence_increased
    Dr. Sarah Kim: Thank you. Yes. Doors. #delivery: almost relieved
    -> access_problem

// ===========================================
// THE CENTRAL PREMISE -- she cannot grant access
// ===========================================

=== access_problem ===
~ access_explained = true
#give_item:id_badge:Visitor Badge (Countersigned)

Dr. Sarah Kim: I can't open doors for you tonight. I can sign your badge.

-> access_because

=== access_because ===
Narrator: She signs your paper badge, writes an extension on it, and hands it back.

Dr. Sarah Kim: If anyone asks, I'll back you.

Dr. Sarah Kim: The server room I can't help with at all.

{keycard_held:
    Dr. Sarah Kim: You've got Gary's card already? Then you're further along tonight than I am.
- else:
    Dr. Sarah Kim: That's Gary's card, not mine.
}

{ransom_decision_made and keycard_held:
    ~ hub_quiet = true
    -> hub
}

+ {not keycard_held} [So my route is Gary.]
    Dr. Sarah Kim: Your route is Gary.
    ~ kim_gave_route = true
    #set_global:kim_gave_route:true
    Dr. Sarah Kim: Through the handover room, the door on the east side, behind the override lock.
    Dr. Sarah Kim: I haven't had the courage to knock.
    ~ hub_quiet = true
    -> hub

+ {not ransom_decision_made} [Then what have you actually got?]
    Dr. Sarah Kim: A telephone, a dead terminal and four hours.
    ~ hub_quiet = true
    -> hub

// ===========================================
// HUB
// ===========================================

=== hub ===
{
- not hub_quiet and ransom_decision_made and paid_ransom and advised_board_refuse and not kim_said_decision:
    ~ kim_said_decision = true
    Dr. Sarah Kim: It's paid. You told me to refuse, and I held the board to it until you paid from the console. I'll still tell them it was my decision.
    ~ hub_quiet = true
- not hub_quiet and ransom_decision_made and paid_ransom and not kim_said_decision:
    ~ kim_said_decision = true
    Dr. Sarah Kim: It's paid. I'll tell the board it was my decision.
    ~ hub_quiet = true
- not hub_quiet and ransom_decision_made and ghost_keys_used and not kim_said_decision:
    ~ kim_said_decision = true
    Dr. Sarah Kim: Free keys, from the people who locked us out. I'll take the wards back, and I'll ask what it cost later.
    ~ hub_quiet = true
- not hub_quiet and ransom_decision_made and not paid_ransom and not ghost_keys_used and not kim_said_decision:
    ~ kim_said_decision = true
    Dr. Sarah Kim: The wards are coming back and nobody was paid. I can say that in the room.
    ~ hub_quiet = true
}
{hub_quiet:
    ~ hub_quiet = false
- else:
    Dr. Sarah Kim: {offline_keys_recovered and not kim_has_escrow_keys and not ransom_decision_made: Tell me you have something I can take into that room.|{kim_cold: Ask what you need and go.|{ransom_decision_made:What do you need?|{&Progress?|Yes?|What do you need?}}}}
}
// Newest topics first (m01 support_hub pattern); spent topics retire; the fixed
// choices (boardroom code, goodbye) sit last.
+ {insider_identified and not kim_said_reeves} [Graham Reeves let the attackers in.]
    ~ kim_said_reeves = true
    Dr. Sarah Kim: Graham Reeves. He has stood outside my boardroom every night since the summer.
    {insider_confronted:
        Dr. Sarah Kim: Then I'll tell the board myself, before they hear it from anyone else.
    }
    ~ hub_quiet = true
    -> hub

+ {insider_evidence_partial and not insider_identified and not kim_accuse_soft_heard and not kim_cold} [Someone in here helped the attackers in. You deferred the servers. Was it you?]
    -> accuse_kim

+ {cover_burned and not cover_restored and not kim_cover_heard} [Someone's rung security and told them I was never booked.]
    -> cover_reaction

+ {board_coverup_email_found and not player_warned_kim} [Your board chair has already written to Legal about Gary. Did you know?]
    -> board_coverup

+ {topic_gary and not player_warned_kim} [Gary doesn't carry this alone. I want that on the record.]
    -> protect_gary

// The escrow ask names the safe, so it waits until the player has learnt of it;
// before that a neutral ask reaches the same PIN clue through escrow_lead_in.
+ {escrow_safe_known and not topic_escrow and not offline_keys_recovered and not ransom_decision_made} [There are offline keys in the emergency store. What's on that safe?]
    -> escrow_safe

+ {not escrow_safe_known and not topic_escrow and not offline_keys_recovered and not ransom_decision_made} [Is anything in this building still offline? Anything they couldn't reach?]
    -> escrow_lead_in

// Blind-playtest fix: holding the escrow keys is a deliberate act, not only a console load.
+ {offline_keys_recovered and not kim_has_escrow_keys and not ransom_decision_made} [(Show her the offline keys.)]
    -> hand_keys

+ {not ransom_decision_made and topic_ransom_vote and not advised_on_vote} [You asked what to tell the board. I'll answer properly now.]
    -> ransom_decision_input

+ {not ransom_decision_made and not topic_ransom_vote} [Talk me through this board vote.]
    -> explain_board_vote

+ {not topic_fire_drill and not kim_cold} [Anything odd on nights lately? Drills, alarms?]
    -> fire_drill

+ {not topic_gary and not kim_cold} [Tell me about Gary Whitlock.]
    -> discuss_gary

// Escape hatch. access_problem carries the countersigned badge (meet_dr_kim and the
// aim unlock moved to first_meeting in round 1), but it sits only on the
// the_deferral spine. A player who asks after Gary at explain_attack lands in
// the hub having never passed through it, and the whole IT-access aim is dead.
// This keeps the route open from the hub until she has actually explained it.
+ {not access_explained and not it_door_open} [I need to get into IT. What can you actually authorise?]
    -> access_problem

+ {not found_boardroom_code and not boardroom_code} [What's the code for the boardroom?]
    -> boardroom_code

+ [I need to get on.]
    // D177: the alternative-keys line only fits while the player holds no keys.
    {not offline_keys_recovered and not ransom_decision_made:
        Dr. Sarah Kim: Then go. If you find me an alternative before they dial in, I'll use it.
    - else:
        Dr. Sarah Kim: Yes. Go.
    }
    #exit_conversation
    ~ hub_quiet = true
    -> hub

// ===========================================
// TOPICS
// ===========================================

=== discuss_gary ===
~ topic_gary = true

Dr. Sarah Kim: Gary is the best administrator this hospital has, and I've spent six months teaching him that being right is worthless here.

#unlock_task:learn_about_scapegoating
Dr. Sarah Kim: He's going to be sacked. I don't think I get to make that decision any more. The paperwork will say "implementation failure".

Dr. Sarah Kim: And the worst of it is, he'll believe it was my idea.

+ [Was it?]
    Dr. Sarah Kim: No.
    Dr. Sarah Kim: But I deferred his budget, told him to stop escalating, and haven't been through that door once tonight.
    ~ hub_quiet = true
    -> hub

+ [Then go and tell him. It costs you nothing.]
    # influence_increased
    {ransom_decision_made:
        Dr. Sarah Kim: I'll ring him now. He should hear it from me before the paperwork reaches him.
    - else:
        Dr. Sarah Kim: When the wards are back.
        Dr. Sarah Kim: If I go in now, I'm asking him to forgive me while the wards are on generators.
    }
    ~ hub_quiet = true
    -> hub

=== protect_gary ===
~ player_warned_kim = true
# influence_increased
// S11: her signed statement clears Gary, so the blame task closes here. Telling Gary remains optional talk.
#set_global:gary_protected:true
{not kim_statement_given:
    ~ kim_statement_given = true
    #set_global:kim_statement_given:true
    #give_item:notes:kim_statement
}
#complete_task:learn_about_scapegoating

Dr. Sarah Kim: You want it in writing.

Narrator: She doesn't argue. She writes for thirty seconds, signs it, and holds it out without reading it back.

Dr. Sarah Kim: Statement of fact. The remediation was costed, escalated seven times, and deferred on my recommendation.

Dr. Sarah Kim: If they want a name on this, they can have the correct one.

+ [This will end your career.]
    Dr. Sarah Kim: Probably. It was going to anyway. This way it ends accurately.
    ~ hub_quiet = true
    -> hub

+ [I'll make sure it reaches the right people.]
    # influence_increased
    Dr. Sarah Kim: Do.
    ~ hub_quiet = true
    -> hub

=== board_coverup ===
~ player_warned_kim = true
// S11: her signed statement clears Gary, so the blame task closes here. Telling Gary remains optional talk.
#set_global:gary_protected:true
{not kim_statement_given:
    ~ kim_statement_given = true
    #set_global:kim_statement_given:true
    #give_item:notes:kim_statement
}
#complete_task:learn_about_scapegoating

Narrator: You describe the email. Board chair to Legal: implementation failure, termination papers, a non-disparagement agreement.

Dr. Sarah Kim: Non-disparagement.

Dr. Sarah Kim: So they've decided it was him, and that he isn't to be allowed to say otherwise.

Narrator: She sets both phones down.

# influence_increased
{ransom_decision_made:
    Dr. Sarah Kim: Whatever the board decided, that doesn't.
- else:
    Dr. Sarah Kim: Whatever happens on this vote, that doesn't.
}

{gary_evidence_recovered:
    Dr. Sarah Kim: You have my statement and his emails. If it comes to it, you have me in a committee room saying it out loud.
- else:
    Dr. Sarah Kim: You have my statement, and he has seven emails. If it comes to it, you have me in a committee room saying it out loud.
}


+ [Good. Hold that when the room gets warm.]
    Dr. Sarah Kim: I will. I should have said it for him in May.
    ~ hub_quiet = true
    -> hub

=== fire_drill ===
~ topic_fire_drill = true
# influence_increased

Dr. Sarah Kim: Not a fire drill I approved. Drills go through Security. Ask Val Okonkwo who signed for the drill.
~ hub_quiet = true
-> hub

// F3: the safe hint as an admission rather than assistance. She gives the year's meaning,
// not its location; the estates snag list, Sister Doyle and the lobby plaque carry the rest,
// so this is characterisation, not a gate.
=== escrow_lead_in ===
Dr. Sarah Kim: One thing. The offline keys. They're in a safe in the emergency store on Ward 3, and the safe is the problem.
-> escrow_safe

=== escrow_safe ===
~ topic_escrow = true
#set_global:escrow_safe_known:true

Dr. Sarah Kim: A four-digit keypad.

Dr. Sarah Kim: Estates put it on the audit snag list. Three times. I could give you the reference for most things by now.

+ [What's the code?]
    Dr. Sarah Kim: Sister Doyle uses that store. I'd have to look the code up, and I never did.
    -> escrow_safe_out

=== hand_keys ===
~ kim_has_escrow_keys = true
#set_global:kim_has_escrow_keys:true
Narrator: You show her the offline keys. She looks at them for a long moment.

Dr. Sarah Kim: Then I've something to put in front of them besides a cheque.

~ hub_quiet = true
-> hub

=== escrow_safe_out ===
Dr. Sarah Kim: If those keys are still in there, they're the one thing in this building the attackers haven't copied.

~ hub_quiet = true
-> hub

=== boardroom_code ===
Dr. Sarah Kim: No. Security asked me to keep that room shut tonight. Crisis protocol.
Dr. Sarah Kim: I said yes, because I've said yes to everything tonight.
Narrator: Her eyes go to the diary open on her desk, and away again.
~ hub_quiet = true
-> hub

// ===========================================
// THE BOARD VOTE -- the consequence choice
// ===========================================

=== explain_board_vote ===
~ topic_ransom_vote = true

Dr. Sarah Kim: A hundred and fifty thousand pounds. Against forty-seven people on generators and a hospital that cannot tell you what anyone is allergic to.

Dr. Sarah Kim: Six of the nine will vote to pay. Frightened people, told a number and a timescale by somebody very good at presenting both.

Dr. Sarah Kim: And in the narrow sense they're right. Paying is faster. Faster is fewer funerals tonight.

Dr. Sarah Kim: It also hands the money to the people who did this, so they can do it to somebody else in a month.

Dr. Sarah Kim: They dial in the moment they've finished arguing. What do I tell them?

-> ransom_decision_input

=== ransom_decision_input ===
// R2-M2: a call left on this menu (X) and resumed after the decision must not take the advice late.
{ransom_decision_made:
    ~ hub_quiet = false
    -> hub
}
~ advised_on_vote = true

Dr. Sarah Kim: Careful. I'll say it on that call as though I thought of it myself, and I won't name you if it goes badly.

+ [Pay. Whatever it costs later, the people on those generators are yours tonight.]
    #set_global:advised_board_pay:true
    #set_global:advised_board_refuse:false
    # influence_increased
    Dr. Sarah Kim: Then that's what I'll argue.
    Dr. Sarah Kim: And if anyone asks who advised it, my name goes on it. Not yours.
    ~ hub_quiet = true
    -> hub

+ [{offline_keys_recovered:Don't pay. I've got the offline keys. Hold them off while I use them.|Don't pay. Give me the time and I'll bring you the keys myself.}]
    #set_global:advised_board_refuse:true
    #set_global:advised_board_pay:false
    # influence_increased
    Dr. Sarah Kim: You're asking me to stake every patient in this building on you being quick.
    Dr. Sarah Kim: ...All right. I'll hold them off as long as I can.
    Dr. Sarah Kim: Do not make me a liar in that room.
    ~ hub_quiet = true
    -> hub

+ [It isn't my decision. Buy me time and I'll change the options.]
    #set_global:advised_board_time:true
    #set_global:advised_board_refuse:false
    #set_global:advised_board_pay:false
    # influence_increased
    Dr. Sarah Kim: Everyone in this building has had an opinion tonight.
    Dr. Sarah Kim: You're the first without one. Time I can buy. Go.
    ~ hub_quiet = true
    -> hub

// ===========================================
// COVER BURN REACTION
// ===========================================

=== cover_reaction ===
~ kim_cover_heard = true
Dr. Sarah Kim: Rung security from where? #delivery: sharply

{access_explained:
    Dr. Sarah Kim: I signed your badge myself. Whoever rang security control, it wasn't this office.
- else:
    Dr. Sarah Kim: Not from this office. I didn't ring them.
}

Narrator: She reaches for a phone, stops, and puts it down again.

Dr. Sarah Kim: And I can't fix it. There's no system left to correct the record in. That's exactly why it worked.

Dr. Sarah Kim: Somebody in this building understood that before you did, and before I did.

* [Then they know what's on that backup server.]
    # influence_increased
    Dr. Sarah Kim: Then get to it before they do anything else clever.
    ~ hub_quiet = true
    -> hub

+ {not ransom_decision_made} [Take the call when it comes. I'll handle the rest of it.]
    Dr. Sarah Kim: Yes. Find something for me to hold up in there.
    ~ hub_quiet = true
    -> hub

// ===========================================
// RED HERRING -- Kim is negligent, not a traitor
// ===========================================

=== accuse_kim ===
{access_explained:
    Dr. Sarah Kim: I called you in after three. I signed your badge. #delivery: very still
- else:
    Dr. Sarah Kim: I called you in after three. #delivery: very still
}

Dr. Sarah Kim: If I were working with these people, I'd be the least competent traitor in the history of the profession.

+ [You're right. That doesn't add up. I'm sorry.]
    ~ kim_accuse_soft_heard = true
    # influence_decreased
    Dr. Sarah Kim: I made a catastrophic decision on Tuesday. Inviting them in wasn't part of it.
    Dr. Sarah Kim: Now stop spending time we don't have, and go and find who did.
    ~ hub_quiet = true
    -> hub

* [Guilt is a very good cover. So is calling in a consultant.]
    -> accuse_kim_push

=== accuse_kim_push ===
~ kim_cold = true
Dr. Sarah Kim: How dare you.

Dr. Sarah Kim: People are at risk on backup power because of a decision I made, and you're building a theory out of my remorse.

Dr. Sarah Kim: We're finished. From now on you get what the job needs from me, and nothing else.

#set_global:accused_wrong_suspect:true
#exit_conversation
-> DONE

// ===========================================
// RETURN VISITS
// ===========================================

=== returning ===
{ransom_decision_made and not kim_said_decision:
    ~ hub_quiet = false
    -> hub
}
{offline_keys_recovered and not kim_has_escrow_keys and not ransom_decision_made:
    Dr. Sarah Kim: Tell me you have something I can take into that room.
    ~ hub_quiet = true
    -> hub
}
Dr. Sarah Kim: {kim_cold: Ask what you need and go.|{ransom_decision_made:What do you need?|Progress?}}
~ hub_quiet = true
-> hub
