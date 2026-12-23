// ===========================================
// PATROL NPC: Val Okonkwo -- Hospital Security Officer, nights
// Mission 2: Ransomed Trust
//
// Val patrols the main corridor in front of the security office, whose door is
// key-locked and is the only way to the server room (pass 4, U2). She is the
// turnstile: talk her round and she opens it (#unlock_door), pick it while her
// back is turned, or put her down and take her key. She has TWO completely
// different modes and the switch between them is the mission's midpoint:
//
//   BEFORE the cover burn -- the consultant line works. She's warm, funny,
//     slightly bored, and points you at Gary: the server room needs his card,
//     and she'll open her office for whoever comes back with it.
//   AFTER the cover burn -- control has told her there is no consultant.
//     That line is now a lie she can disprove, and she is not stupid.
//     The player needs a real lanyard, Bernie vouching, or to earn it in
//     conversation. Or to put her on the floor, which has costs.
//
// She is not an obstacle for its own sake. She has independently clocked
// Graham Reeves and been told twice to drop it, which makes her the
// player's best alternative route into the insider thread if they treat
// her as a colleague rather than a turnstile.
//
// Physical combat is never scripted here -- aggression sets #hostile and
// hands control to the game's combat system.
// ===========================================

EXTERNAL player_name()

VAR influence = 0
VAR warned_player = false
VAR caught_lockpicking = false
VAR lockpick_confrontations = 0
VAR talked_about_reeves = false
VAR val_reeves_vindicated_heard = false // NPC-local, saved: the vindicated beat paid once (visit counts and spent * choices are lost on reload)
VAR asked_about_drill = false
VAR val_notebook_given = false   // her notebook is offered once she trusts you (influence 10+, or she cleared you after the burn), and handed over once
VAR notebook_mentioned = false   // local, saved: she has said she keeps a notebook (the mention is heard once)
VAR kim_no_answer = false        // local, saved: the radio call to Dr Kim got static, so the exit is gone for good
VAR val_report_promised = false  // the player said 'Deal.' to reporting back (only that route gets her bark)
VAR val_reported_back = false    // the player came back and told her what they found (blind playtest fix)
VAR talked_about_attack = false
VAR cleared_after_burn = false
// Pass 4 dialogue: a re-talk re-navigates to hub, so the hub re-checks the challenge and
// carries the return greeting. hub_quiet skips the greeting once after a reply or a goodbye.
VAR hub_quiet = false

// Synced from globalVars by engine at call-open
VAR cover_burned = false
VAR cover_restored = false // Synced scenario global: the player's cover is re-established (Val clears it here); also set by Bernie's vouch (m02_npc_receptionist)
VAR staff_lanyard_obtained = false
VAR lanyard_issued = false        // Synced: a person (Doyle or Gary) handed the player a pass
VAR gary_lanyard_issued = false   // Synced: the pass came from Gary
VAR holds_contractor_pass = false // Synced: the player has picked up a contractor pass
VAR holds_agency_pass = false     // Synced: the player has picked up Doyle's agency pass
VAR ward_nurse_ko = false         // Synced
VAR dr_kim_ko = false             // Synced: Dr Kim was knocked out, so a radio call to her gets static
VAR has_countersigned_badge = false // Synced: the player has picked up Dr Kim's countersigned badge (a held-item read, never reset)
VAR val_vouched = false           // Set when Val puts her own name against the clearance (earn_it); the debrief pays it off
VAR gary_ko = false               // Synced
VAR seen_wall_safe = false        // Synced: the player has been in the security office
VAR agency_pass_refused = false   // local, saved with the NPC's variables: after a refusal the lanyard option stays hidden on re-talk and after a reload, until a contractor pass or an issued pass arrives
VAR pretext_story_told = false    // local, saved: the player gave Val a wrong story for a found contractor pass; a second story is not heard
VAR asked_wall_safe = false
VAR bernie_vouched = false
VAR dr_kim_met = false
VAR insider_identified = false
VAR insider_asset_arrested = false     // Synced: Reeves has been dealt with in the boardroom
VAR insider_asset_escaped = false      // Synced
VAR night_security_supervisor_ko = false // Synced
VAR backdoor_fully_exploited = false // Synced scenario global: the backup server investigation is done
VAR val_opened_office = false
VAR ransom_decision_made = false // Synced scenario global
VAR ward_recovering = false // Synced scenario global
VAR val_said_decision = false
VAR bernie_gave_key = false
VAR bernie_trusts_player = false
// Round 2: repeat detection lives in globals, because a catch can cut a
// conversation short before its local state is saved.
VAR val_caught_picking = false
VAR val_challenged = false
VAR val_argument_heard = false
// Round 3: the local warned_player is not carried into an event-opened conversation
// (playtest 1409), so the meeting itself is recorded in a global too.
VAR val_met = false
// Playtest loop round 1 (A10): Val as the red herring. She can be accused once the
// handover board's "security override" has been read and the player is past her door.
VAR read_handover_board = false
VAR insider_badge_id_found = false
VAR read_night_rota = false
VAR reached_security_office = false
VAR val_accused = false
VAR attacked_guard = false
VAR guard_knocked_out = false

// Local: whether the challenge is the first time she has ever spoken to the player.
VAR challenge_is_first_meeting = false

// ===========================================
// ENTRY
// ===========================================

=== start ===
// Round 2 (CF-C): after a fight she's done talking.
{attacked_guard and not guard_knocked_out:
    -> after_fight
}
{cover_burned and not cover_restored:
    -> cover_challenge
}
// A vouched player who never met her (or reloaded): straight to the door.
{cover_burned and cover_restored and not val_opened_office:
    ~ warned_player = true
    -> open_after_vouch
}
{not warned_player and not val_met:
    -> first_encounter
}
-> friendly_return

=== first_encounter ===
// A chat left at a menu reopens at that menu's knot, not at start, so the state is checked again here.
{attacked_guard and not guard_knocked_out:
    -> after_fight
}
{cover_burned and not cover_restored:
    -> cover_challenge
}
// Engine robustness audit (m01-m08): the met flag is set in each opening choice, not
// before the opening, so an Esc and a reload at these choices bring the opening back
// instead of skipping to the hub.

Narrator: A security officer walks a slow beat along the main corridor, past the door marked Security Office. She clocks you before you're halfway along.

Val Okonkwo: Alright. Stop there a sec.

Val Okonkwo: That door behind me is restricted. And yes, I know the readers are dead. That's why it's me stood in front of it.

Val Okonkwo: So. Who are you and who says you're allowed?

* [Emergency security consultant. Dr. Kim called me in after three.]
    ~ warned_player = true
    #set_global:val_met:true
    ~ influence += 15
    # influence_increased
    -> claim_consultant

* [I'm working the incident. There are patients on generators.]
    ~ warned_player = true
    #set_global:val_met:true
    ~ influence += 5
    # influence_increased
    Val Okonkwo: I know how many there are. I walked past every one of them on my first round.
    Val Okonkwo: Doesn't tell me who you are, though, does it.
    ~ hub_quiet = true
    -> hub

* [I'd rather not get into it.]
    ~ warned_player = true
    #set_global:val_met:true
    ~ influence -= 20
    # influence_decreased
    Val Okonkwo: Right. #delivery: the warmth gone, flat
    Val Okonkwo: Then we've got a problem. "I'd rather not get into it" is a full sentence, and it means no.
    -> standoff

=== claim_consultant ===
{dr_kim_met:
    Val Okonkwo: Right, yeah. Reception flagged it through about an hour back.
- else:
    Val Okonkwo: Consultant. Right.
    Val Okonkwo: Nobody's told me, but nobody's told me anything since two forty-seven. Join the queue.
    {bernie_gave_key:
        Val Okonkwo: Bernie's signed you in, has she? Then go and have a word with Dr Kim.
    - else:
        Val Okonkwo: Get yourself signed in properly at reception and have a word with Dr Kim.
    }
}
Val Okonkwo: Server room's through my office, and only one card opens it: Gary's, in IT.
Val Okonkwo: Come back with it and I'll open the office for you.
~ hub_quiet = true
-> hub

// ===========================================
// THE COVER CHALLENGE -- mission midpoint
// ===========================================

=== cover_challenge ===
~ challenge_is_first_meeting = not (warned_player or val_met or val_caught_picking)
~ warned_player = true
{val_challenged:
    Val Okonkwo: Back again. Have you got something for me this time?
    -> cover_challenge_options
}
Narrator: She isn't ambling any more. She closes the distance before you've decided what to do with it, and plants herself between you and her office door.

Val Okonkwo: Stay where you are.

-> cover_challenge_speech

// After a catch she is already in the player's face, so the catch skips the walk-up.
=== cover_challenge_speech ===
{val_challenged:
    Val Okonkwo: Same question as before, and I'm still waiting on an answer.
    -> cover_challenge_options
}
#set_global:val_challenged:true
Val Okonkwo: Control have just been on. There's no external consultant booked at this hospital tonight. There never was.

Val Okonkwo: Reception's paper log's been amended, and there's nothing on the system, because there is no system.

{challenge_is_first_meeting:
    Val Okonkwo: So. Whoever you are, start talking.
- else:
    Val Okonkwo: So whatever you told me before, start again.
}

-> cover_challenge_options

=== cover_challenge_options ===
{attacked_guard and not guard_knocked_out:
    -> after_fight
}
+ {staff_lanyard_obtained and (lanyard_issued or (not pretext_story_told and (holds_contractor_pass or not agency_pass_refused)))} [Show her the lanyard.]
    -> show_lanyard

+ {bernie_vouched} [Ring Bernie on reception. She's logged a correction under her own name.]
    -> bernie_backs_you

+ {bernie_trusts_player and not bernie_vouched} [Ring Bernie on reception. She signed me in. She'll vouch for me.]
    -> bernie_backs_you

+ {has_countersigned_badge and not kim_no_answer} [Ring Dr Kim. She signed this badge herself.]
    -> kim_backs_you

+ {influence >= 20} [Val, you've watched me for an hour. Do I look like the problem tonight?]
    -> earn_it

+ {not insider_identified} [Somebody phoned that in to keep me out of that room. Who benefits?]
    -> the_argument

// Once Reeves is known the question above is answered, so the way out sits here instead.
// Without it a player with no pass and no vouch could only fight her.
+ {insider_identified} [I'll get you something. Don't go anywhere.]
    -> back_with_proof

+ [Then we're doing this the hard way. (Fight her.)] #color:red
    Narrator: Her hand goes to her radio.
    ~ influence -= 40
    # influence_decreased
    Val Okonkwo: Don't. #delivery: sharply, a warning
    Val Okonkwo: Don't you dare. Not in here, not tonight--
    #hostile:security_guard_patrol
    #set_global:attacked_guard:true
    #exit_conversation
    -> DONE

=== show_lanyard ===
// Legacy saves: a pass was picked up or handed over before the pickup mappings
// set holds_* or lanyard_issued. Treat them as before this change.
{not lanyard_issued and not holds_contractor_pass and not holds_agency_pass:
    Narrator: She turns the lanyard over, checks the back, and hands it back.
    Val Okonkwo: Hospital pass. Blank, no photo. Could have come out of anybody's drawer.
    -> show_lanyard_cleared
}
{not lanyard_issued and holds_contractor_pass:
    -> found_pass_pretext
}
{not lanyard_issued:
    -> found_agency_pass
}
{lanyard_issued:
    Narrator: She turns the lanyard over and thumbs her radio.
    Val Okonkwo: {gary_lanyard_issued: Whitlock, IT. You give a contractor pass out tonight?|Ward Three, Sister Doyle. You give out an agency lanyard tonight?}
    Narrator: {(gary_lanyard_issued and gary_ko) or (not gary_lanyard_issued and ward_nurse_ko): Static. Nobody answers, and she lets it go.|A short answer crackles back.}
}
-> show_lanyard_cleared

=== show_lanyard_cleared ===
~ cleared_after_burn = true
~ cover_restored = true
#set_global:cover_restored:true

Narrator: She looks at you for a long moment. Somewhere behind you a generator changes note. #lighting_dip

{lanyard_issued and not ((gary_lanyard_issued and gary_ko) or (not gary_lanyard_issued and ward_nurse_ko)):
    Val Okonkwo: So somebody gave you that, and somebody else rang control to say you don't exist.
- else:
    Val Okonkwo: Here's where I've got to. Either you're a wrong 'un with a stolen pass, or somebody's had my control room told a lie about you.
}

Val Okonkwo: And this building's been lying to me about who's supposed to be stood where for six weeks now. So.

Val Okonkwo: Go on. But you come past me on the way out and tell me what you found, or I'll take it very personally.

-> val_opens_office ->

* [Deal.]
    ~ val_report_promised = true
    #set_global:val_report_promised:true
    ~ influence += 10
    # influence_increased
    Val Okonkwo: Right.
    ~ hub_quiet = true
    #exit_conversation
    -> hub

* [Six weeks. Tell me about that.]
    -> discuss_reeves

=== found_pass_pretext ===
Narrator: She turns the lanyard over. Contractor, issued by IT, no name.
Val Okonkwo: Blank IT pass. So what are you here for, on an IT pass?

+ [IT. I'm resetting the door readers on this floor.]
    Val Okonkwo: Every reader on this floor's dead, and Gary's not let anyone touch them.
    -> pretext_failed
+ [Estates. I'm checking the doors after the drill.]
    Val Okonkwo: Estates don't come out at night. Even the drill had two on the form and none turned up.
    -> pretext_failed
+ [IT sent me for the server room reader. It's on its own controller.]
    Val Okonkwo: The one reader in the building that still works. Gary's baby.
    Val Okonkwo: That's the first thing anyone's said tonight that matches what they're holding.
    -> show_lanyard_cleared

=== pretext_failed ===
~ pretext_story_told = true
~ influence -= 10
# influence_decreased
Val Okonkwo: Wrong story for that pass, and you don't get another. If somebody here vouches for you, I'll listen to them.
#exit_conversation
-> DONE

=== found_agency_pass ===
Narrator: She turns it over, green ribbon, and thumbs her radio.
Val Okonkwo: Ward Three. Sister Doyle. You give out an agency lanyard tonight?
Narrator: {ward_nurse_ko: Static. Nobody answers.|A short answer crackles back. It isn't yes.}
Val Okonkwo: {ward_nurse_ko: Nobody's answering for that pass, so neither am I.|That's Doyle's drawer, and Doyle didn't open it for you.}
Val Okonkwo: Away from my door.
~ agency_pass_refused = true
#exit_conversation
-> DONE

=== kim_backs_you ===
Narrator: She reads the signature on the badge and thumbs her radio.
Val Okonkwo: Dr Kim, it's Val on the security channel. Did you countersign a badge for a consultant?
{dr_kim_ko:
    Narrator: Static. Nobody answers.
    Val Okonkwo: Nothing from Dr Kim's office. I can't clear you on a name nobody will confirm.
    ~ kim_no_answer = true
    -> cover_challenge_options
}
Narrator: A tired voice crackles back. It's a yes.
~ cleared_after_burn = true
~ cover_restored = true
#set_global:cover_restored:true
Val Okonkwo: Her own signature, and she's just said so herself. That's good enough for me.
Val Okonkwo: Go on. Quick.
-> val_opens_office ->

* [Thank you.]
    ~ influence += 10
    # influence_increased
    Val Okonkwo: Thank Dr Kim. And don't make her regret it.
    ~ hub_quiet = true
    #exit_conversation
    -> hub

* [Whoever rang control, can you find out which extension?]
    Val Okonkwo: Control won't say. Somebody with a control line, and there aren't many of those.
    -> discuss_reeves

=== bernie_backs_you ===
~ cleared_after_burn = true
~ cover_restored = true
#set_global:cover_restored:true
#set_global:bernie_vouched:true

{bernie_vouched:
    Val Okonkwo: Bernie's logged what?
- else:
    Val Okonkwo: Bernie on reception. Let's see, shall we.
}

Narrator: She says four sentences into the radio and listens to rather more than four coming back.

Val Okonkwo: She's named herself as vouching officer. In writing, on her own log, against her own staff number.

Val Okonkwo: Eleven years on that desk, and Bernie's never once put her name to something she wasn't sure of.

Val Okonkwo: So I've got control saying one thing and Bernie saying the other. I know which of those I've actually met.

Val Okonkwo: Go on. Quick.

-> val_opens_office ->

* [Thank you.]
    ~ influence += 10
    # influence_increased
    Val Okonkwo: Don't thank me, thank her. And don't make either of us regret it.
    ~ hub_quiet = true
    #exit_conversation
    -> hub

* [Whoever rang control, can you find out which extension?]
    Val Okonkwo: Control won't say. Somebody with a control line, and there aren't many of those.
    -> discuss_reeves

=== earn_it ===
~ cleared_after_burn = true
~ cover_restored = true
#set_global:cover_restored:true

Val Okonkwo: No. You don't. #delivery: after a while

Val Okonkwo: You've been polite, you've stopped when I asked, and you've spent your night running towards the fire.

Val Okonkwo: I've stood in a lot of corridors. That counts for something.

Val Okonkwo: And the fella I reckon rang that in has never once stopped when I've asked.

Val Okonkwo: I'm putting my own name against this in my notebook. If you make a fool of me I'll find you myself.
#set_global:val_vouched:true
~ val_vouched = true

-> val_opens_office ->

* [Understood.]
    ~ influence += 5
    # influence_increased
    Val Okonkwo: Go on, then.
    ~ hub_quiet = true
    #exit_conversation
    -> hub

* [Who is he? The one who doesn't stop.]
    -> discuss_reeves

// Shared by every clearance route: she opens the door herself. The server only
// honours #unlock_door from an NPC the player has met who lists the room in
// "unlockable" (game.rb validate_npc_unlock) -- Val lists security_office.
=== val_opens_office ===
~ val_opened_office = true
#unlock_door:security_office
#set_global:val_opened_office:true
Narrator: She unlocks the office door and stands aside.
->->

=== the_argument ===
{attacked_guard and not guard_knocked_out:
    -> after_fight
}
{val_argument_heard:
    Val Okonkwo: We've done this. A pass, a name on a log, or somebody on a phone. Not a theory.
- else:
    Val Okonkwo: Everyone who's ever been where they shouldn't has a theory about who grassed them up.

    Val Okonkwo: Give me something I can hold. A pass. A name on a log. Somebody on a phone saying you're alright.

    Val Okonkwo: "Who benefits?" is what people say when they've got none of those.
}

+ {staff_lanyard_obtained and (lanyard_issued or (not pretext_story_told and (holds_contractor_pass or not agency_pass_refused)))} [Fine. Here.]
    -> show_lanyard

+ {bernie_vouched} [Then ring Bernie. She's already logged it.]
    -> bernie_backs_you

+ {bernie_trusts_player and not bernie_vouched} [Then ring Bernie. She'll put her name to me.]
    -> bernie_backs_you

+ [I'll get you something. Don't go anywhere.]
    -> back_with_proof

=== back_with_proof ===
{val_argument_heard:
    Val Okonkwo: Still here.
- else:
    Val Okonkwo: I'm stood in a corridor at four in the morning guarding a door. Where am I going?
}
#set_global:val_argument_heard:true
#exit_conversation
-> DONE

// ===========================================
// LOCKPICK DETECTION
// ===========================================

=== on_lockpick_used ===
~ caught_lockpicking = true
~ lockpick_confrontations++
~ warned_player = true
// The global, not the local count: it survives a catch that cut the last scene short.
{val_caught_picking:
    -> lockpick_again
}
#set_global:val_caught_picking:true
-> lockpick_first

// After a catch: a burned player goes straight into the challenge; anyone else
// gets her hub. Being caught has already cost influence, which gates earn_it.
=== after_catch ===
{cover_burned and not cover_restored:
    -> cover_challenge_speech
}
-> hub

=== lockpick_first ===
{attacked_guard and not guard_knocked_out:
    -> after_fight
}
Narrator: You hear her before you see her. The torch beam arrives about a second before she does.

Val Okonkwo: WHOA. Whoa whoa whoa. Away from the door.

Val Okonkwo: What in God's name have you got in your hands?

* [This door's jammed and I'm out of time. I'm improvising.]
    ~ influence -= 5
    # influence_decreased
    Val Okonkwo: Improvising.
    Val Okonkwo: Half this building's improvising tonight, so I'll let that go the once. Not on my door, and not where I can see you.
    -> after_catch

* [Every second on that door is a second the ward hasn't got. You know that.]
    ~ influence -= 10
    # influence_decreased
    Val Okonkwo: I do know that. I also know that's what I'd say if I was you and I was lying.
    Val Okonkwo: Once. That's your once.
    -> after_catch

* [Dropped something. Just having a look.]
    ~ influence -= 20
    # influence_decreased
    Val Okonkwo: With a pick set.
    Val Okonkwo: Worst lie I've heard this shift, and a man told me at midnight he was his own next of kin.
    -> after_catch

* [Turn round and walk away. (She'll fight you.)] #color:red
    ~ influence -= 40
    # influence_decreased
    Val Okonkwo: Not a chance.
    #hostile:security_guard_patrol
    #set_global:attacked_guard:true
    #exit_conversation
    -> DONE

=== lockpick_again ===
{attacked_guard and not guard_knocked_out:
    -> after_fight
}
Val Okonkwo: Again? Seriously?

Val Okonkwo: I gave you the benefit. I don't hand that out twice.

* [Last time. You have my word.]
    {influence >= 15:
        ~ influence -= 10
        # influence_decreased
        Val Okonkwo: Last time.
        Val Okonkwo: Because you've been straight with me otherwise. I still don't believe you.
        -> after_catch
    - else:
        ~ influence -= 15
        # influence_decreased
        Val Okonkwo: Your word's not worth much on current form.
        Val Okonkwo: I'm logging it. Every incident, every time. That's how this ends up somebody's problem, and it won't be mine.
        -> after_catch
    }

+ [Then log it. I've got work to do.]
    ~ influence -= 15
    # influence_decreased
    Val Okonkwo: Oh, I'm logging it.
    -> after_catch

// ===========================================
// STANDOFF
// ===========================================

=== standoff ===
// A chat left at a menu reopens at that menu's knot, not at start, so the state is checked again here.
{attacked_guard and not guard_knocked_out:
    -> after_fight
}
{cover_burned and not cover_restored:
    -> cover_challenge
}
Val Okonkwo: I'm going to ask you once more, properly, and then I'm going to stop asking.

* [Sorry. Long night. I'm the security consultant Dr. Kim called in.]
    ~ influence += 15
    # influence_increased
    Val Okonkwo: There we are. That wasn't hard, was it.
    Val Okonkwo: We're all shattered. Doesn't cost anything to say who you are.
    ~ hub_quiet = true
    -> hub

* [I don't answer to hospital security. (She'll fight you.)]
    ~ influence -= 20
    # influence_decreased
    Val Okonkwo: You do tonight, sunshine.
    Val Okonkwo: Control, this is Okonkwo on north--
    #hostile:security_guard_patrol
    #set_global:attacked_guard:true
    #exit_conversation
    -> DONE

// ===========================================
// HUB
// ===========================================

=== hub ===
// A chat left at a menu reopens at that menu's knot, not at start, so the state is checked again here.
{attacked_guard and not guard_knocked_out:
    -> after_fight
}
{hub_quiet:
    ~ hub_quiet = false
- else:
    {cover_burned and not cover_restored:
        -> cover_challenge
    }
    {cover_burned and cover_restored and not val_opened_office:
        -> open_after_vouch
    }
    {
    - ransom_decision_made and not val_said_decision and not val_accused:
        ~ val_said_decision = true
        {ward_recovering:
            Val Okonkwo: Word is the wards are coming back.
        - else:
            Val Okonkwo: Word is it's paper obs till the afternoon.
        }
        {val_opened_office:
            Val Okonkwo: Whatever you did in the server room, it's my name on the door log.
        }
    - val_accused:
        Val Okonkwo: Mm.
    - else:
        Val Okonkwo: {cleared_after_burn: Still with us, then.|{&Alright.|You again. Go on.|What's up?}}
    }
}
+ {not talked_about_attack} [What have you actually been told about all this?]
    -> discuss_attack

+ {not talked_about_reeves} [Is there anyone in this building tonight who shouldn't be?]
    -> discuss_reeves

+ {talked_about_reeves and not val_notebook_given and not notebook_mentioned} [About Reeves. Have you got any of that written down?]
    -> reeves_notebook

+ {seen_wall_safe and not asked_wall_safe} [The keypad safe in your office. Whose is it?]
    ~ asked_wall_safe = true
    Val Okonkwo: Estates put that up in July. Same week Reeves turned up, now I think about it.
    Val Okonkwo: Says supervisor's post on the door. The only supervisor on nights is the one who isn't on my rota.
    Val Okonkwo: Nobody's given me the code. Nobody's offered.
    ~ hub_quiet = true
    -> hub

+ {talked_about_reeves and insider_identified and not val_reeves_vindicated_heard} [Graham Reeves is the attackers' man inside. You were right.]
    -> reeves_vindicated

+ {cover_restored and not val_reported_back and (backdoor_fully_exploited or insider_identified)} [I said I'd tell you what I found.]
    -> report_back

+ {cover_burned and read_handover_board and not insider_identified and not val_accused and not accuse_val and (val_opened_office or reached_security_office)} [That drill ran on a security override. You're security. Was it you?]
    -> accuse_val

+ {cover_burned and cover_restored and not val_opened_office} [Val, I need the server room.]
    -> open_after_vouch

+ [I'll let you get on.]
    Val Okonkwo: {influence >= 20: Go on. Shout if you need me. I mean that.|Mm.}
    ~ hub_quiet = true
    #exit_conversation
    -> hub

// Cover restored somewhere else (Bernie's vouch) before Val ever cleared the player.
=== open_after_vouch ===
Val Okonkwo: Control rang back. Bernie Nwosu's put her own name against you, in writing.
Val Okonkwo: Eleven years and she's never done that for anybody. That'll do me.
-> val_opens_office ->
~ hub_quiet = true
-> hub

=== discuss_attack ===
{attacked_guard and not guard_knocked_out:
    -> after_fight
}
~ talked_about_attack = true

Val Okonkwo: Officially? "An IT incident." I've had that phrase four times off three different people.

Val Okonkwo: What I've worked out myself: somebody's locked up every computer in the building and wants paying.

Val Okonkwo: And the lad in IT's been shouting about exactly this since May. Gary. Nice lad. Bit intense.

Val Okonkwo: He's been right for six months, and they've told him off for it.

+ [Nobody listens to the people who tell them things they don't want to hear.]
    ~ influence += 8
    # influence_increased
    Val Okonkwo: You've worked in a hospital before.
    ~ hub_quiet = true
    -> hub

+ [What's your job in all this?]
    Val Okonkwo: Stand in front of that door. Stop people. Sounds daft, till you remember everything that decides who's allowed where has gone.
    Val Okonkwo: Tonight I am the access control system. Me, a torch and a radio.
    ~ hub_quiet = true
    -> hub

// ===========================================
// THE REEVES THREAD -- Val's real value
// ===========================================

=== discuss_reeves ===
~ talked_about_reeves = true
#set_global:reeves_known:true
#set_global:val_named_reeves:true

{discuss_reeves > 1:
    Val Okonkwo: Reeves. Same as I told you. Not on my rota, never signs Bernie's book, and I've been told twice to drop it.
    -> reeves_questions
}
Val Okonkwo: Reeves. #delivery: lowering her voice

Val Okonkwo: Been on nights since about July. Plain suit, no uniform, "night security supervisor".

Val Okonkwo: Stands in the boardroom by the comms relay and doesn't move all shift.

Val Okonkwo: He's never been on my rota. I've asked Estates, control, the agency. Nobody's got a Graham Reeves on any list I'm allowed to see.

Val Okonkwo: I've raised it twice. Twice I've been told it's "crisis protocol" by people who won't put it in an email.

-> reeves_questions

=== reeves_questions ===
{attacked_guard and not guard_knocked_out:
    -> after_fight
}
+ {not asked_about_drill} [Anything odd on nights lately? Drills, alarms?]
    ~ asked_about_drill = true
    ~ influence += 10
    # influence_increased
    Val Okonkwo: There was. A fire drill nobody had scheduled. #delivery: stopping dead, suddenly serious
    Val Okonkwo: Six weeks ago, half two in the morning. Everybody goes the same way in a drill. Out.
    Val Okonkwo: Two men in high-vis, "facilities", went the other way. Up the north corridor, towards the comms relay and the server room.
    Val Okonkwo: Panel said fire, and the north doors released on their own. I never touched them. Somebody rang down and said facilities had it in hand.
    #set_global:insider_evidence_partial:true
    Val Okonkwo: Six weeks that's itched at me. Two men walking the wrong way through a fire.
    Val Okonkwo: Same again tonight from half two. Same override, and it wasn't mine. The screens went in the middle of it.
    -> reeves_questions

+ {not val_notebook_given and not notebook_mentioned} [You've got all this written down?]
    -> reeves_notebook

+ [Keep it to yourself for now. Don't let him know you've told me.]
    ~ influence += 5
    # influence_increased
    Val Okonkwo: Right you are.
    Val Okonkwo: You'll tell me, though. When you know.
    ~ hub_quiet = true
    -> hub

=== reeves_notebook ===
// She keeps the notebook until the player comes back with something (report_back). A caught
// lock-pick loses it for good, but she still takes the report (the task ticks).
~ notebook_mentioned = true
~ influence += 5
# influence_increased
#set_global:insider_evidence_partial:true
Narrator: She taps her breast pocket.

Val Okonkwo: I've got it written down. Every shift, dates, times, who told me to drop it.
{val_caught_picking:
    Val Okonkwo: Not for you. Not after you picked my door.
- else:
    Val Okonkwo: When you know something, come and tell me, and you can have it.
}
~ hub_quiet = true
-> hub

// The hand-over, only after a report (report_back, reeves_vindicated). Never for a caught picker.
=== give_notebook ===
{val_notebook_given or val_caught_picking or not cover_restored:
    ->->
}
~ val_notebook_given = true
#give_item:notes:val_notebook
#set_global:val_notebook_given:true
Val Okonkwo: Here. Take the whole thing. I've been waiting six weeks for somebody to want it.
Narrator: She tears the used pages out and folds them into your hand.
->->

// Blind playtest: she asks to be told on the way out (show_lanyard), so there is a way to do it.
=== report_back ===
~ val_reported_back = true
#set_global:val_reported_back:true
#complete_task:tell_val_findings
~ influence += 10
# influence_increased
Val Okonkwo: Go on, then.
{backdoor_fully_exploited:
    Narrator: You tell her about the backup server and the door ENTROPY left in it. She listens like she's logging every word.
- else:
    Narrator: You tell her what you know about the man ENTROPY had inside. She listens like she's logging every word.
}
{val_caught_picking:
    Val Okonkwo: So it was never my patch. I haven't forgotten the door, but thank you for coming back.
    Val Okonkwo: The notebook stays with me. You picked my door.
- else:
    Val Okonkwo: So it was never my corridor. Thank you for coming back.
}
-> give_notebook ->
~ hub_quiet = true
-> hub

=== reeves_vindicated ===
// Telling her this counts as telling her what you found: tick the optional task so the
// two choices cannot leave it looking done when it is not.
{cover_restored and not val_reported_back:
    ~ val_reported_back = true
    #set_global:val_reported_back:true
    #complete_task:tell_val_findings
}
{val_accused:
    Val Okonkwo: And you had me down for it.
}
Val Okonkwo: Six weeks.

Val Okonkwo: Six weeks I've had that man in my notebook. Twice I was told to leave it. And now you're telling me he let them in.

Val Okonkwo: I'll not be dramatic. But when they ask afterwards who knew, and they always ask, I want it said somebody knew and got told to drop it.

-> give_notebook ->

* [It'll be in the record. Your name, your dates, who told you to drop it.]
    ~ influence += 15
    ~ val_reeves_vindicated_heard = true
    # influence_increased
    Val Okonkwo: Then that'll do me.
    {not insider_asset_arrested and not insider_asset_escaped and not night_security_supervisor_ko:
        Val Okonkwo: Go and get him. And be careful. He's stood next to the only line to the region that still works.
    }
    ~ hub_quiet = true
    #exit_conversation
    -> hub

+ {not insider_asset_arrested and not insider_asset_escaped and not night_security_supervisor_ko} [Stay out of the boardroom until SAFETYNET arrive. He's not what he looks like.]
    ~ influence += 8
    ~ val_reeves_vindicated_heard = true
    # influence_increased
    Val Okonkwo: I know exactly what he looks like.
    Val Okonkwo: But I'll hold this corridor. Go on.
    ~ hub_quiet = true
    #exit_conversation
    -> hub

// Fallback: once Reeves is dealt with and the first answer is spent, nothing else is on offer here.
* ->
    ~ hub_quiet = true
    -> hub

// Round 2 (CF-C): re-talk after the player went for her.
=== after_fight ===
Val Okonkwo: You've got a nerve, coming back to me. It's all in my log.
+ [Walk away.]
    #exit_conversation
    -> after_fight

// ===========================================
// ACCUSING VAL (playtest loop round 1, A10 red herring)
// The soft answers come back to the hub; the push costs her goodwill and counts as a
// wrong accusation, like Kim's and Gary's. No #hostile: a fight would be out of scale.
// ===========================================

=== accuse_val ===
{attacked_guard and not guard_knocked_out:
    -> after_fight
}
Val Okonkwo: Me.
Val Okonkwo: Six weeks I've been writing down a man nobody'll let me question. You've only just met me.

+ {read_night_rota and insider_badge_id_found} [Your rota number isn't the badge I'm looking for.]
    Val Okonkwo: No. It isn't. Nice to know somebody reads my rota.
    ~ hub_quiet = true
    -> hub

+ [You're right. I had to ask.]
    Val Okonkwo: You did. Now go and ask the right one.
    ~ hub_quiet = true
    -> hub

* {asked_about_drill} [You were on shift when those doors opened.]
    -> accuse_val_push

* {not asked_about_drill} [You had the keys and the shift. Who else?]
    -> accuse_val_push

=== accuse_val_push ===
Val Okonkwo: The panel said fire and the doors let go. I didn't touch them. That's in my notebook.
Val Okonkwo: Put that in your report. Then find somebody else to talk to.
#set_global:accused_wrong_suspect:true
#set_global:val_accused:true
~ hub_quiet = true
#exit_conversation
-> hub

// ===========================================
// SERVER ROOM ACCESS EVENT
// ===========================================

=== on_server_room_access ===
~ warned_player = true
// Bernie vouched, but the player picked her door rather than ask her to open it.
{cover_restored and bernie_vouched:
    Narrator: Footsteps behind you. Val has followed you in through her own office.
    Val Okonkwo: Bernie's word's on the log, so I'll not make a fuss. Still. That was my door.
    #exit_conversation
    -> DONE
}
{cover_restored and not bernie_vouched:
    Narrator: Footsteps behind you. Val has followed you in through her own office.
    Val Okonkwo: You're cleared on my log, so I'll not make a fuss. Still. That was my door.
    #exit_conversation
    -> DONE
}

Narrator: Footsteps behind you. Val has followed you in through her own office, and she isn't pleased about the state of her door.

Val Okonkwo: Hang on. Server room's authorised IT personnel only. Badges or no badges, that's the rule.

* [I've got the server room card. Ring IT if you want.]
    Val Okonkwo: ...I would, but nobody in IT's picking up tonight.
    Val Okonkwo: Go on. I'm logging it with your description and the time.
    #exit_conversation
    -> DONE

* [Then come in with me and watch what I do.]
    ~ influence += 10
    # influence_increased
    Val Okonkwo: Nobody's ever said that to me.
    Val Okonkwo: No. You've got a job. But I'll be on this door, and I'll remember you offered.
    #exit_conversation
    -> DONE

+ [Say nothing and walk past.]
    ~ influence -= 15
    # influence_decreased
    Val Okonkwo: Oi! I said authorised only!
    Val Okonkwo: ...control, security office, I want that logging. #delivery: into her radio
    #exit_conversation
    -> DONE

// ===========================================
// FRIENDLY RETURN
// ===========================================

=== friendly_return ===
{cleared_after_burn:
    Val Okonkwo: Still with us, then.
- else:
    Val Okonkwo: Alright.
}
~ hub_quiet = true
-> hub
