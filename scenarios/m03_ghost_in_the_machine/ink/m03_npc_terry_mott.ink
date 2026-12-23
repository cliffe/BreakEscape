VAR guard_influence = 0
VAR guard_hostile = false
VAR guard_suspicious = false
VAR player_warned = false
VAR bribe_offered = false
VAR bribe_accepted = false
VAR topic_shift = false
VAR topic_building = false
VAR topic_victoria = false
VAR guard_detection_count = 0
// Synced from globalVars: day (act1_meeting) vs night (act2_infiltration).
VAR mission_phase = ""
// Pass 2 blind fixes 2 (user, 2026-10-12): at night being seen means a challenge
// (los.challengeOnSight, player_spotted:terry_mott -> on_sighted), and being seen
// picking a lock means a fight. Local: he told the player to leave, so a second
// sighting is no longer a conversation.
VAR ordered_out = false
// Final round: re-entry lines on reopen, skipped once after an exit (quiet flags).
VAR hub_quiet = false
VAR idle_quiet = false
// Pass 2 dialogue round 2 (D2-13): day-only flags, so the day "knock off" question
// no longer spends the night's topic_shift, and a return visit gets a fresh line.
VAR day_greeted = false
VAR asked_knock_off = false
// D2-12: synced. "notebook" means Ffion told him the player would be about.
VAR ffion_night_story = ""
// Cycle 4 (D5-11): the player has answered his first question. A reload or reopen
// before that goes back to the question, not to "You again."
VAR excuse_given = false
VAR excuse_menu_quiet = false
// A4 fix pass: quiet flag for route_reply, so a reopen there re-asks his question.
VAR route_quiet = false
// Fix pass 2026-10-17 (regression F4): synced. Set by the scenario when a Restart
// calms him (npc_hostile_state_changed reset:true). fight_reset drops the fight
// memory and clears it; fight_was_reset picks his one wary line on the way back in.
VAR terry_fight_reset = false
VAR fight_was_reset = false
// Slice 3 (B2.1-B2.2): he walks out to tell Sterling, radios her on a run, and comes
// back to challenge a lie. The first three are scenario globals; lie_caught is local.
VAR sterling_alerted = false // Synced scenario global
// MS2 m03 routes: synced, read only. Once Danny has left or been knocked out, Terry no longer
// says he is sat in his office.
VAR danny_fate = ""
VAR danny_ko = false
VAR terry_to_sterling = false // Synced scenario global
VAR victoria_fate = "" // Synced scenario global
VAR guard_told_safetynet = false // Synced scenario global
VAR sterling_gone = false // Synced scenario global (t3: a lie after she has left must not send him walking)
VAR lie_caught = false
// Round 2 (blind m03 leg 2, m1/m2): the first return after he ordered the player out is
// a plain last warning, not the police; and the way past him is said once, as narration.
VAR grace_given = false
VAR next_step_said = false
VAR threat_heard = false // set once he has said "I won't be asking" / "I'm not talking"; second_warning owns the break
// Round 3/4 (blind m03 leg 3, M1; R1 M3): which of his two last-chance menus is on screen
// ("confront" = the police one, "trespass" = run past / attack, "hear" = the Hear-me-out bargain), "none" when none. It is a synced
// scenario GLOBAL, written with #set_global on the line before the menu (a delta, one short string,
// never re-sent whole) so it reaches the server at once: NPC-local ink variables are only saved
// after a choice, so a reload at the FIRST menu would lose a local one. Every exit from a menu sets
// it back to "none". A reload cuts the menu off; the engine then emits player_resumed:terry_mott
// (los.challengeOnSight resumeEvent) and reopen_menu puts the same menu back, instead of on_sighted
// turning him hostile.
VAR terry_menu_pending = "none" // Synced scenario global
// PX-B: synced scenario global, set by #set_global where he threatens or calls the police. on_sighted reads it
// so the call is made once, on the first sighting after he ordered the player out.
VAR guard_police_called = false // Synced scenario global
// m9: after he waves the player on, the next talk is "Still here?", not "You again."
VAR just_waved_on = false
// m21: the Sterling excuse already said she keeps odd hours.
VAR odd_hours_said = false

// Root divert. When a conversation has ended (-> DONE), the engine restores only
// its variables on the next talk and continues from the root (npc-conversation-
// state.js restoreNPCState). Without this line the root is empty and the player
// sees "(End of conversation)" instead of the start knot's re-entry routing.
-> start

=== start ===
#speaker:npc
// Round 5b: a tap on him while a last-chance menu is still pending (a reload cut it off and the
// resume is waiting) puts that menu back. Every menu exit clears the marker, so this cannot loop.
{ terry_menu_pending != "none":
    -> reopen_menu
}
{ terry_fight_reset:
    -> fight_reset
}
{ sterling_alerted and terry_to_sterling and not guard_told_safetynet and not guard_hostile and not bribe_accepted and not lie_caught and mission_phase == "act2_infiltration":
    ~ lie_caught = true
    #display:guard-hostile
    Terry Mott: You. She sent nobody. #delivery: hard and cold, the penny dropped, clipped and aggressive but not shouting Every word clearly enunciated, his South London accent and age kept.
    -> trespass_warning
}
{ guard_hostile:
    #display:guard-hostile
    // Pass 2 blind fixes 2: after a lockpick catch he never told them to leave.
    Terry Mott: {ordered_out:I told you to leave.|Not another word.} I'm calling the police. #delivery: hard and frustrated, his patience gone, clipped and aggressive but not shouting Every word clearly enunciated, his South London accent and age kept.
    #set_global:guard_police_called:true
    ~ guard_police_called = true
    ~ idle_quiet = true
    #exit_conversation
    -> guard_idle
}
{ mission_phase != "act2_infiltration":
    -> daytime
}
{ not player_warned:
    #display:guard-alert
    #set_global:guard_challenged:true
    Narrator: A torch beam swings round and settles on you.
    // Cycle 4, Terry's corridor as one scene. Sharpest first: he has already caught
    // the player at a lock (D5-3); then what Ffion told him (D3-2), with the
    // afternoon face folded into each line (D5-2); then the face alone (D4-3).
    {
    - guard_detection_count > 0:
        Terry Mott: You. The one with the picks. Let's hear it, then. #delivery: suspicious and hard, his patience wearing thin, low and tight and slow, a step below shouting Every word clearly enunciated, his South London accent and age kept.
    - ffion_night_story == "notebook":
        Terry Mott: Ffion said there'd be someone about. Notebook, was it?{day_greeted: Should've known it'd be you.} Conference room's the other end of the building.
    - ffion_night_story == "sterling":
        Terry Mott: Ffion reckons Ms. Sterling's expecting you.{day_greeted: The three o'clock, back again.} She never said nothing to me.
    - ffion_night_story == "brushoff":
        Terry Mott: Ffion rang. Said someone come in at eleven, bit cagey about it.{day_greeted: Didn't say it was the three o'clock.| That you?}
    // W3-5: he gets shorter, never louder.
    - day_greeted:
        Terry Mott: You. The three o'clock. Building's shut, and you're a long way from the conference room.
    - else:
        Terry Mott: Building's shut, mate. So you're either lost or you're trouble.
    }
    ~ player_warned = true
    ~ guard_suspicious = true
    -> first_excuse
}
// D5-11: warned but never answered (a reload or a closed chat at his question).
{ player_warned and not excuse_given and not bribe_accepted:
    -> excuse_menu
}
{ player_warned && bribe_accepted:
    #display:guard-neutral
    Terry Mott: We had a deal. Get on with it.
    ~ idle_quiet = true
    #exit_conversation
    -> guard_idle
}
{ (player_warned && not guard_hostile) && not bribe_accepted:
    #display:guard-suspicious
    { fight_was_reset:
        ~ fight_was_reset = false
        Terry Mott: Back on your feet, then. One wrong move and I'm on the radio.
    - else:
        { just_waved_on:
            ~ just_waved_on = false
            Terry Mott: Still here?
        - else:
            // D3-20: varied re-entry.
            Terry Mott: {&You again.|Still here, then.|You're making my night very long.}
        }
    }
    ~ hub_quiet = true
    -> hub
}

// Pass 2 blind fixes 2: the night sighting (player_spotted:terry_mott). The scenario
// skips sightings once he has waved the player on (guard_waved_on, set in hub: it only stops sightings, it does not mean he believed a lie; guard_lie_believed is set where he does), been
// paid, been told SAFETYNET, or turned hostile, so only three cases reach here: a
// first sighting (or one before the player answered him), a player he ordered out,
// and a player he already threatened with the police.
=== on_sighted ===
#speaker:npc
// Round 5: a real sighting is never a resume. A last-chance menu closed with Esc or X leaves its marker
// set, so it is cleared here (hostile_count sets it again straight after, where it applies).
~ terry_menu_pending = "none"
#set_global:terry_menu_pending:none
{ terry_fight_reset:
    -> fight_reset
}
{ mission_phase != "act2_infiltration":
    -> guard_idle
}
// PX-B (m03 polish, 20 Dec): a low bribe sets guard_hostile and then, after "I'm going", ordered_out, so
// the first sighting used to skip the police line in start (reachable only by a root restore, never
// by a tap, which parks at guard_idle) and go straight to a fight. The first sighting after he has
// ordered the player out now plays start's "I told you to leave. I'm calling the police." and sets
// guard_police_called (HaX covers the call); the next sighting is the fight below. The leave exit of
// hostile_confrontation sets the flag already, so that route goes straight to the fight as before.
{ guard_hostile and ordered_out and not guard_police_called:
    -> start
}
{ guard_hostile:
    #display:guard-hostile
    #hostile:terry_mott
    Terry Mott: Right. I warned you. #delivery: cold and final, flat and low, no shouting; a tired man done with it, each word measured Every word clearly enunciated, his South London accent and age kept.
    ~ idle_quiet = true
    #exit_conversation
    -> guard_idle
}
{ ordered_out and not grace_given:
    ~ grace_given = true
    -> second_warning
}
{ ordered_out:
    #display:guard-hostile
    Narrator: The torch finds you again.
    Terry Mott: I told you to leave. You didn't. #delivery: frustrated and hard, his anger rising; the last two words bitten off, sharp and aggressive Every word clearly enunciated, his South London accent and age kept.
    -> hostile_count
}
-> start

// Round 2 (blind m03 leg 2, m1/m2): the first time he finds a player he ordered out, he
// says plainly what stands between them and the wing, and the player can still talk.
// The police threat is the second return. The same three outs as suspicious_path.
=== second_warning ===
#speaker:npc
#display:guard-suspicious
Narrator: The torch finds you again. His hand stays off the radio. This time.
{ threat_heard:
    Terry Mott: I said I wouldn't ask again. I'm asking once. #delivery: tight and controlled, low and flat, a tired man holding his temper; the last words slow and clipped Every word clearly enunciated, his South London accent and age kept.
- else:
    Terry Mott: Back again. #delivery: tight and controlled, low and flat, a tired man holding his temper Every word clearly enunciated, his South London accent and age kept.
}
Terry Mott: Nobody gets through this wing tonight unless I've a reason to let them, or a reason not to look. #delivery: tight and controlled, low and flat, measured and quiet, a last warning Every word clearly enunciated, his South London accent and age kept.
Terry Mott: Next time, I ring it in. #delivery: cold and final, flat and low, no shouting, each word measured Every word clearly enunciated, his South London accent and age kept.
* [Alright. I'm going.]
    // Leg 3 (20 Dec): obeying state first, so a chat closed on this choice still counts as leaving.
    ~ ordered_out = true
    Terry Mott: Good. Out you go. #delivery: curt and grudging, low and clipped, relieved but not showing it Every word clearly enunciated, his South London accent and age kept.
    -> next_step_note ->
    ~ idle_quiet = true
    #exit_conversation
    -> guard_idle
* {not bribe_offered} [(Offer him something.) Maybe we can work something out.]
    -> offer_bribe
* {not guard_told_safetynet} [I'm with SAFETYNET. This is an active ENTROPY investigation.]
    -> safetynet_reveal

// What the player is up against, said once after he has turned them away: the way into
// Sterling's office is locked, he walks past it, and only his eyes or his attitude
// change that. No method named beyond that. A tunnel, so each leave exit can use it.
=== next_step_note ===
{ not next_step_said:
    ~ next_step_said = true
    Narrator: Sterling's office is the locked door on the north wall, and it's on his round. To get in, he has to be looking the other way, or on your side.
}
->->

// Round 3 (M1): the engine says a reload cut off his chat (resumeEvent). If one of his last-chance
// menus was on screen it comes back as it was; otherwise this is an ordinary return. Choice-free.
=== reopen_menu ===
#speaker:npc
// Round 4: terry_menu_pending is a global, so it survives a reload at the first menu. His locals do
// not (not saved before the first choice). The confront menu always follows hostile_count, so
// guard_hostile and the detection count are set again here (the count to at least 1, never added
// twice, because the debrief reads it). The trespass menu is different: see the note on that branch.
{ mission_phase != "act2_infiltration":
    ~ terry_menu_pending = "none"
    #set_global:terry_menu_pending:none
    -> start
}
{ terry_menu_pending == "confront":
    ~ guard_hostile = true
    { guard_detection_count < 1:
        ~ guard_detection_count = 1
    }
    -> hostile_confrontation
}
{ terry_menu_pending == "trespass":
    // Round 5: guard_hostile is not set here. Three entries (lie_caught, Ring Ms. Sterling, the favour)
    // reach this menu with it false, and "I'm going" must then still lead to second_warning. Those that
    // arrive hostile (hostile_confrontation, bribe_response_low) had it saved with the chat.
    // Round 5b: the lie_caught entry is the one that set lie_caught just before its menu, unsaved, so it
    // is set again here (the other two entries cannot have reached the menu without it already true).
    { sterling_alerted and terry_to_sterling and not guard_hostile:
        ~ lie_caught = true
    }
    -> trespass_warning
}
{ terry_menu_pending == "hear":
    -> hear_me_out
}
-> start

// Fix pass 2026-10-17 (regression F4, the Restart ruling): a Restart that calmed him
// undid the fight, so his "I warned you" memory goes with it. The challenge and the
// excuse he heard stay; the detection count stays for the debrief. Choice-free, so a
// reopen can't run it twice; start then routes as if the fight never happened.
=== fight_reset ===
~ guard_hostile = false
~ ordered_out = false
~ terry_fight_reset = false
#set_global:terry_fight_reset:false
// Only when start will land on the "You again." re-entry; a first challenge or the
// excuse question already reads right after a reset.
~ fight_was_reset = mission_phase == "act2_infiltration" and player_warned and excuse_given and not bribe_accepted
-> start

=== daytime ===
#speaker:npc
// D4-1 sweep: the day knot re-entered at night hands over to start.
{ mission_phase == "act2_infiltration":
    -> start
}
#display:guard-neutral
{ not day_greeted:
    ~ day_greeted = true
    Terry Mott: Afternoon. Executive wing's staff only, I'm afraid. Visitors stay in reception and the conference area.
    Terry Mott: If Ms. Sterling wanted you back here, she'd have told me. She hasn't.
- else:
    Terry Mott: {&Still staff only, mate.|Back again? Still staff only.|Conference room's the other way. Still.}
}
+ [Sorry -- wrong turn.]
    Terry Mott: Happens all the time. Conference room's back through to the main hallway and straight across.
    ~ idle_quiet = true
    #exit_conversation
    -> guard_idle
+ {not asked_knock_off} [When do you knock off?]
    ~ asked_knock_off = true
    Terry Mott: Knock off? Not till six tomorrow morning. Double shift. Afternoons in here, then the night rounds.
    Terry Mott: Why?
    ~ idle_quiet = true
    #exit_conversation
    -> guard_idle

=== first_excuse ===
#speaker:npc
{
- guard_detection_count > 0:
    // The opener already asked.
- ffion_night_story == "notebook" or ffion_night_story == "sterling":
    Terry Mott: So what are you doing in my corridor?
- else:
    // W4-1, and only one "Well?" now (D5-4).
    Terry Mott: Go on, then. Why are you here?
}
~ excuse_menu_quiet = true
-> excuse_menu

// Choices only, re-entered on a reopen or reload before the player has answered.
=== excuse_menu ===
#speaker:npc
{ excuse_menu_quiet:
    ~ excuse_menu_quiet = false
- else:
    Terry Mott: Still waiting.
}
// D3-2: the notebook story has its own answer; a different story from the one
// Ffion heard gets noticed.
* {ffion_night_story == "notebook"} [Wrong turn. I'll find it.]
    ~ excuse_given = true
    Terry Mott: Then you've taken the scenic route. Through the executive wing.
    // D5-18: the player said they're leaving, so it ends here.
    Terry Mott: Back the way you came. And if I see you in here again, I won't be asking.
    ~ threat_heard = true
    -> next_step_note ->
    ~ ordered_out = true
    ~ idle_quiet = true
    #exit_conversation
    -> guard_idle
* [I work here -- research, second floor. Forgot something at my desk.]
    ~ excuse_given = true
    {
    - ffion_night_story == "notebook":
        ~ guard_influence = guard_influence - 5
        # influence_decreased
        Terry Mott: Funny. Ffion said notebook.
    - ffion_night_story == "sterling":
        ~ guard_influence = guard_influence - 5
        # influence_decreased
        Terry Mott: That's not what you told Ffion.
    }
    ~ guard_influence = guard_influence - 5
    # influence_decreased
    ~ guard_suspicious = true
    -> excuse_work_here
* [Sterling asked me to grab some files. We met today about the training programme.]
    ~ excuse_given = true
    {
    - ffion_night_story == "notebook":
        ~ guard_influence = guard_influence - 5
        # influence_decreased
        Terry Mott: Funny. Ffion said notebook.
        // D4-9: the catch has teeth; he doesn't wave the story through.
        {
        - victoria_fate == "" and not sterling_gone:
            #set_global:terry_to_sterling:true
            #set_global:guard_waved_on:true
            Terry Mott: Notebook, files. I'll ask her myself.
            ~ just_waved_on = true
            ~ idle_quiet = true
            #exit_conversation
            -> guard_idle
        - else:
            Terry Mott: Notebook, files. Make your mind up. Get what you came for, and don't make me come looking.
            ~ hub_quiet = true
            -> hub
        }
    - ffion_night_story == "sterling":
        ~ guard_influence = guard_influence + 10
        # influence_increased
        Terry Mott: Still nobody told me.
    - day_greeted:
        // D4-3: calls back his afternoon "she'd have told me. She hasn't."
        ~ guard_influence = guard_influence + 5
        # influence_increased
        Terry Mott: Ms. Sterling told me nothing about it. She told me nothing this afternoon either.
    - else:
        ~ guard_influence = guard_influence + 10
        # influence_increased
        ~ odd_hours_said = true
        Terry Mott: Ms. Sterling told me nothing about it. Still, she keeps odd hours.
    }
    -> excuse_victoria
* [Building maintenance, late shift. Checking the air con.]
    ~ excuse_given = true
    {
    - ffion_night_story == "notebook":
        ~ guard_influence = guard_influence - 5
        # influence_decreased
        Terry Mott: Funny. Ffion said notebook.
    - ffion_night_story == "sterling":
        ~ guard_influence = guard_influence - 5
        # influence_decreased
        Terry Mott: That's not what you told Ffion.
    }
    ~ guard_influence = guard_influence + 5
    # influence_increased
    Terry Mott: Maintenance? At eleven at night?
    -> excuse_maintenance
* [I'm with SAFETYNET. This is an active ENTROPY investigation.]
    ~ excuse_given = true
    -> safetynet_reveal

=== excuse_work_here ===
#speaker:npc
{ day_greeted:
    Terry Mott: You don't work here. You were in reception at three with a visitor badge.
- else:
    Terry Mott: I don't recognise you, and I know most of the faces here.
}
Terry Mott: You got ID? Key card?
* [Hold up the cloned executive card. This do you?]
    // D5-1: a guard who has just placed the face doesn't wave the CEO's card through.
    { day_greeted:
        ~ guard_influence = guard_influence + 5
        # influence_increased
        Terry Mott: A visitor badge at three and her card at eleven.
        Terry Mott: Either she's taken a shine to you or I'm in trouble. Don't be long.
    - else:
        ~ guard_influence = guard_influence + 15
        # influence_increased
        { guard_detection_count == 0:
            ~ guard_suspicious = false
        }
        Terry Mott: That's one of the exec cards. ...Right. Carry on.
        Terry Mott: Didn't have you down as a night person.
    }
    ~ hub_quiet = true
    #set_global:guard_lie_believed:true
    -> hub
* [I'm new. Started this week. Still getting my permanent ID.]
    ~ guard_influence = guard_influence + 5
    # influence_increased
    Terry Mott: New starters don't get nights. Not here.
    -> suspicious_path
* [That's what I came back for -- my ID badge. Left it at my desk.]
    ~ guard_influence = guard_influence - 10
    # influence_decreased
    ~ guard_suspicious = true
    Terry Mott: So you don't have ID, and you're here after hours. That's a problem.
    -> suspicious_path

=== excuse_victoria ===
#speaker:npc
{ victoria_fate == "" and not sterling_gone:
    #set_global:terry_to_sterling:true
}
{ odd_hours_said:
    Terry Mott: Which files?
- else:
    Terry Mott: She does ring down at odd hours. Which files?
}
* [Training programme enrolment forms. From her office.]
    ~ guard_influence = guard_influence + 10
    # influence_increased
    // D5-4: an excuse that landed leaves him less cold; no greeting after a dismissal.
    { (not day_greeted or ffion_night_story == "sterling") and guard_detection_count == 0:
        ~ guard_suspicious = false
    }
    #set_global:guard_lie_believed:true
    #set_global:guard_waved_on:true
    { victoria_fate == "" and not sterling_gone:
        Terry Mott: She's in tonight, as it happens. Conference room. I'll go and ask her which files. You stay right there.
    - else:
        Narrator: He tries her phone. It rings out.
        Terry Mott: Not answering. Get your files and be quick about it.
    }
    ~ just_waved_on = true
    ~ idle_quiet = true
    #exit_conversation
    -> guard_idle
* [She didn't specify -- said I'd know them when I saw them. Confidential.]
    ~ guard_influence = guard_influence + 5
    # influence_increased
    ~ guard_suspicious = true
    #set_global:guard_lie_believed:true
    #set_global:guard_waved_on:true
    Terry Mott: Confidential, huh.
    { victoria_fate == "" and not sterling_gone:
        Terry Mott: She's in tonight, as it happens. Conference room. I'll go and ask her. You stay right there.
    - else:
        Narrator: He tries her phone. It rings out.
        Terry Mott: Not answering. Get your files and be quick about it.
    }
    ~ just_waved_on = true
    ~ idle_quiet = true
    #exit_conversation
    -> guard_idle

=== excuse_maintenance ===
#speaker:npc
Terry Mott: No work order, and you're not our usual lot.
Terry Mott: Who's your supervisor, then?
* [Ring the supervisor, then. Here's his mobile.]
    ~ guard_influence = guard_influence + 10
    # influence_increased
    Terry Mott: ...at this hour? Nobody's going to answer.
    Terry Mott: Fine. But I'm watching you.
    ~ guard_suspicious = true
    ~ hub_quiet = true
    #set_global:guard_lie_believed:true
    -> hub
* [Emergency call. The temperature sensors tripped an alert. No time for paperwork.]
    ~ guard_influence = guard_influence + 5
    # influence_increased
    Terry Mott: I didn't hear about any alerts...
    ~ guard_suspicious = true
    ~ hub_quiet = true
    #set_global:guard_lie_believed:true
    -> hub
* [I don't have time for this. I've work to do.]
    ~ guard_influence = guard_influence - 20
    # influence_decreased
    ~ guard_hostile = true
    // Pass 5 (P3-8): hostile_confrontation counts this detection; counting it here too made one incident two.
    Terry Mott: Wrong answer.
    -> hostile_count

=== suspicious_path ===
#speaker:npc
{ day_greeted:
    Terry Mott: No badge, a visitor this afternoon, and back at eleven. Pull the other one.
- else:
    Terry Mott: No badge, a face I've never seen, and here at eleven at night. Pull the other one.
}
* [(Offer him something.) Maybe we can work something out. I need to finish here.]
    -> offer_bribe
* [Ring Ms. Sterling if you like. She'll vouch for me.]
    ~ guard_influence = guard_influence - 10
    # influence_decreased
    ~ guard_suspicious = true
    Terry Mott: I'm not ringing the boss at this hour on your say-so. #delivery: flatly
    -> trespass_warning
* [I'm with SAFETYNET. This is an active ENTROPY investigation.]
    -> safetynet_reveal

=== offer_bribe ===
#speaker:npc
~ bribe_offered = true
Terry Mott: Are you trying to bribe me?
* [I can make it worth your while. A hundred quid, and you didn't see me.]
    -> bribe_response_low
* [Five hundred, cash. I'm in and out.]
    -> bribe_response_high
* [No, no. I just meant -- could you make an exception? A favour?]
    ~ guard_influence = guard_influence - 5
    # influence_decreased
    Terry Mott: No favours. #delivery: with a scoff
    -> trespass_warning

=== bribe_response_low ===
#speaker:npc
Terry Mott: A hundred quid? You think I'm risking my job for a hundred quid?
~ guard_hostile = true
~ guard_detection_count = guard_detection_count + 1
-> trespass_warning

=== bribe_response_high ===
#speaker:npc
Terry Mott: ...Five hundred?
Terry Mott: You finish whatever you're doing and you're gone. I never saw you.
Terry Mott: And if anyone asks, I was on the other side of the building doing rounds.
~ bribe_accepted = true
~ just_waved_on = true
#set_global:guard_bribed:true
~ guard_influence = guard_influence + 30
# influence_increased
~ guard_suspicious = false
Narrator: You count five hundred into his hand.
~ idle_quiet = true
#exit_conversation
-> guard_idle

=== safetynet_reveal ===
#speaker:npc
// Pass 4 (fix 6): he rings Sterling, whatever he promises. Victoria's night
// opener and the debrief both read this.
#set_global:guard_told_safetynet:true
~ guard_told_safetynet = true
{ victoria_fate == "" and not sterling_gone:
    #set_global:terry_to_sterling:true
}
Terry Mott: SAFETYNET. Never heard of you. Is that meant to make me feel better?
* [Here are my credentials. I need your cooperation -- people get hurt if this goes wrong.]
    ~ guard_influence = guard_influence + 30
    # influence_increased
    ~ guard_suspicious = false
    Terry Mott: That's a lot of laminate for people nobody's heard of. Go on, then.
    Terry Mott: Ms. Sterling... she's involved in something?
    -> safetynet_cooperation
* [This is classified. Tell no one I was here. Not even Sterling.]
    ~ guard_influence = guard_influence + 20
    # influence_increased
    Terry Mott: Not even her. Right. I'm going to regret this.
    Terry Mott: She signs my wages, mind.
    -> safetynet_cooperation
* [Help me, you help the people this is aimed at. Hinder me, you're obstructing.]
    ~ guard_influence = guard_influence + 25
    # influence_increased
    ~ guard_suspicious = false
    Terry Mott: Obstructing. Lovely. Fine. I'm not in your way.
    -> safetynet_cooperation

=== safetynet_cooperation ===
#speaker:npc
Terry Mott: What do you need from me?
- (coop_hub)
* [Just continue your normal patrol. Pretend you didn't see me.]
    ~ guard_influence = guard_influence + 10
    # influence_increased
    Terry Mott: Done. I'll be on the other side of the building if anyone asks.
    ~ just_waved_on = true
    ~ idle_quiet = true
    #exit_conversation
    -> guard_idle
* [Tell me about Victoria Sterling. What's she like?]
    Terry Mott: Ms. Sterling? Sharp. Stays late. Looks straight through you.
    Terry Mott: Gets visitors who don't look like they've ever owned a tie.
    Terry Mott: But she pays well, so I don't ask questions.
    -> coop_hub
* [Have you noticed anything unusual? Strange visitors? Odd hours?]
    Terry Mott: More late meetings lately. Last week, some bloke who wouldn't give a name. Didn't like being asked.
    // MS2 m03 routes: not once she has gone or been dealt with.
    { victoria_fate == "" and not sterling_gone:
        Terry Mott: And Ms. Sterling's had a packed bag under her desk since Tuesday. Didn't think anything of it till now.
    }
    { (danny_fate == "" or danny_fate == "exposed") and not danny_ko:
        Terry Mott: And Mr Foster's been sat in his office since this evening. Hasn't come out.
    }
    ~ guard_influence = guard_influence + 5
    # influence_increased
    -> coop_hub
+ [That's all. Carry on with your patrol.]
    Terry Mott: Right you are. I never saw you. I'm good at that, as it goes.
    ~ just_waved_on = true
    ~ idle_quiet = true
    #exit_conversation
    -> guard_idle

=== hub ===
// Pass 2 blind fixes 2: reaching his hub means he has accepted the story, for now.
// From here a sighting no longer stops the player (challengeOnSight skipIfGlobal).
// Not when he ordered the player out and they walked back up: he has not believed anything then.
{ not ordered_out:
    #set_global:guard_waved_on:true
}
{ hub_quiet:
    ~ hub_quiet = false
- else:
    // Cycle 3: cold while he doubts the player.
    { guard_suspicious:
        Terry Mott: {&Well?|I'm listening.|Something else?}
    - else:
        Terry Mott: {&Anything else, or are we done?|Go on, then.|Still here?}
    }
}
+ {not topic_shift} [Long night ahead of you?]
    -> ask_shift
+ {not topic_building} [Big place to cover on your own.]
    -> ask_building
+ {not topic_victoria} [What's Sterling like to work for?]
    -> ask_victoria
+ {(guard_influence >= 20) && not bribe_offered} [(Offer him something.) Maybe we can work something out.]
    -> offer_bribe
+ [I'll let you get on.]
    { guard_suspicious:
        Terry Mott: I've got your face now. Don't make me use it.
    }
    { not guard_suspicious:
        Terry Mott: Mind how you go.
    }
    ~ just_waved_on = true
    ~ idle_quiet = true
    #exit_conversation
    -> guard_idle

=== ask_shift ===
#speaker:npc
{ not topic_shift:
    ~ topic_shift = true
    ~ guard_influence = guard_influence + 5
    # influence_increased
}
Terry Mott: {asked_knock_off:Told you this afternoon. On till six.|Double shift tonight. On till six.} Quiet, most nights.
{ guard_suspicious:
    Terry Mott: Though tonight's been more eventful than usual.
}
Terry Mott: I do my rounds. Doors, windows, anyone where they shouldn't be. Like you, possibly.
* [What's your route?]
    Terry Mott: Round the executive wing, mostly. Sterling's office, Mr Foster's, back down the corridor.
    Terry Mott: Why d'you want to know my route?
    ~ guard_suspicious = true
    ~ route_quiet = true
    -> route_reply
* [Must be boring work.]
    ~ guard_influence = guard_influence + 5
    # influence_increased
    Terry Mott: Pays the mortgage. And nobody talks to me after nine, which suits me.
    -> hub
+ [Fair enough.]
    -> hub

// A4 fix pass (S6): he asks a straight question, so the player can answer it. Each
// answer returns to his hub (he has already waved the player on) or ends the chat,
// like the rest of his hub; the stakes stay those of on_sighted. Its own knot, so a
// reopen with these choices saved lands here, not on ask_shift's opener.
=== route_reply ===
#speaker:npc
{ route_quiet:
    ~ route_quiet = false
- else:
    Terry Mott: I asked you a question. My route. Why?
}
* [So I'm not under your feet. I'll be done before you come round again.]
    Terry Mott: Considerate. I'll be back past this door before long. Be done by then.
    ~ hub_quiet = true
    -> hub
* [No reason! Just... making conversation.]
    ~ guard_influence = guard_influence - 5
    # influence_decreased
    Terry Mott: Making conversation. At eleven at night. About my route.
    Terry Mott: I'll be making mine past this corridor a lot more often, then.
    ~ hub_quiet = true
    -> hub
* [Forget I asked. I'll get out of your way.]
    Terry Mott: Best idea you've had tonight.
    ~ idle_quiet = true
    #exit_conversation
    -> guard_idle

=== ask_building ===
#speaker:npc
{ not topic_building:
    ~ topic_building = true
    ~ guard_influence = guard_influence + 5
    # influence_increased
}
Terry Mott: It's an office, mate. Reception, conference rooms, a hallway, more offices.
Terry Mott: Server room's at the far end of the main hallway. The executive wing's east, where we're standing.
{ guard_influence >= 15:
    Terry Mott: Server room's usually locked. Executive-level access only.
}
* [What's in the executive area?]
    Terry Mott: Ms. Sterling's office, north side. Mr Foster's across from her.
    ~ guard_influence = guard_influence + 5
    # influence_increased
    -> hub
* [Any restricted areas?]
    Terry Mott: Server room's the main one. And Ms. Sterling doesn't like people in her office without permission.
    -> hub
+ [Right. Thanks.]
    -> hub

=== ask_victoria ===
#speaker:npc
~ topic_victoria = true
Terry Mott: Ms. Sterling? She's the boss. Signs my wages, never learnt my name. It's Terry, since you didn't ask.
{ guard_influence >= 20:
    Terry Mott: Between you and me, I keep out of her way. Everyone does.
    Terry Mott: And the people she meets with sometimes... they don't look like normal corporate clients.
}
{ guard_influence < 20:
    Terry Mott: Why are you asking about Ms. Sterling?
    ~ guard_suspicious = true
}
-> hub

=== trespass_warning ===
#speaker:npc
// He has turned the player away: sightings resume (guard_waved_on) and no earlier wave-on counts as a believed lie (guard_lie_believed).
#set_global:guard_waved_on:false
#set_global:guard_lie_believed:false
#display:guard-hostile
~ terry_menu_pending = "trespass"
#set_global:terry_menu_pending:trespass
Terry Mott: I'm giving you one chance. Leave now, or I'm calling the police. #delivery: frustrated and aggressive, firm and raised, a hard ultimatum with real menace behind it Every word clearly enunciated, his South London accent and age kept.
// R1 fix B1: sticky (+) so this menu always has a way out, whether it was reached from the PX-C "hear me
// out" choice after an earlier "I'm going" or by any other entry. The body is idempotent and ends the chat.
+ [Alright, I'm going.]
    // Leg 3 (20 Dec): set the obeying state as soon as the choice is taken. The spoken lines
    // used to carry it, so a chat closed early or a sighting after the first reply left
    // ordered_out unset: a non-hostile leave fell through to start, and a low-bribe leave
    // (guard_hostile already true) skipped the police line and went straight to the fight.
    ~ ordered_out = true
    ~ threat_heard = true
    ~ terry_menu_pending = "none"
    #set_global:terry_ordered_out:true
    #set_global:terry_menu_pending:none
    Terry Mott: Good. Off you go. I see you in here again, I'm not talking. #delivery: curt and still angry, grudging on Good, then a hard warning with clipped, aggressive edges Every word clearly enunciated, his South London accent and age kept.
    Narrator: He steps aside, torch on you, and waits for you to go.
    -> next_step_note ->
    ~ idle_quiet = true
    #exit_conversation
    -> guard_idle
* [Try to run past the guard]
    ~ terry_menu_pending = "none"
    #set_global:terry_menu_pending:none
    Terry Mott: HEY! STOP! #delivery: a sudden full-throated shout, loud and harsh, startled and furious, each word barked Every word clearly enunciated, his South London accent and age kept.
    { not sterling_alerted and victoria_fate == "" and not sterling_gone:
        Terry Mott: Ms. Sterling, it's Terry. Someone's in the exec wing. #delivery: urgent and breathless into his phone, low and hurried, speaking while he moves Every word clearly enunciated, his South London accent and age kept.
        #set_global:sterling_alerted:true
    }
    #hostile:terry_mott
    ~ idle_quiet = true
    #exit_conversation
    -> guard_idle
* [Attack the guard]
    ~ terry_menu_pending = "none"
    #set_global:terry_menu_pending:none
    #hostile:terry_mott
    ~ idle_quiet = true
    #exit_conversation
    -> guard_idle

// D5-12: the detection is counted in a choice-free knot, so a reopen of
// hostile_confrontation (which owns the choices) doesn't count it twice.
=== hostile_count ===
// He has turned the player away: sightings resume (guard_waved_on) and no earlier wave-on counts as a believed lie (guard_lie_believed).
#set_global:guard_waved_on:false
#set_global:guard_lie_believed:false
~ guard_hostile = true
~ guard_detection_count = guard_detection_count + 1
-> hostile_confrontation

=== hostile_confrontation ===
#speaker:npc
#display:guard-hostile
~ terry_menu_pending = "confront"
#set_global:terry_menu_pending:confront
Terry Mott: Right. That's the police, then. Stay where you are. #delivery: frustrated and aggressive, hard and raised, clipped; he means to be obeyed Every word clearly enunciated, his South London accent and age kept.
Narrator: The guard reaches for his radio.
* [Tackle the guard before he can call]
    ~ terry_menu_pending = "none"
    #set_global:terry_menu_pending:none
    #hostile:terry_mott
    ~ idle_quiet = true
    #exit_conversation
    -> guard_idle
* [Wait, wait! Hear me out.]
    -> hear_me_out
* [Okay, okay. I'm leaving now.]
    // Leg 3 (20 Dec): police-called and ordered-out land with the choice, not after the click-through.
    #set_global:guard_police_called:true
    ~ guard_police_called = true
    ~ terry_menu_pending = "none"
    #set_global:terry_menu_pending:none
    #set_global:terry_ordered_out:true
    ~ ordered_out = true
    Terry Mott: Then go. Slowly. Back the way you came. #delivery: tight and wary, low and clipped, the radio still in his hand Every word clearly enunciated, his South London accent and age kept.
    Narrator: He steps aside, torch on you, and waits for you to go.
    -> next_step_note ->
    ~ idle_quiet = true
    #exit_conversation
    -> guard_idle
* [Run]
    ~ terry_menu_pending = "none"
    #set_global:terry_menu_pending:none
    Terry Mott: Oi! Get back here! #delivery: a loud angry shout, harsh and raised, bellowed as he gives chase Every word clearly enunciated, his South London accent and age kept.
    { not sterling_alerted and victoria_fate == "" and not sterling_gone:
        Terry Mott: Ms. Sterling, it's Terry. Someone's in the exec wing. #delivery: urgent and breathless into his phone, low and hurried, speaking while he moves Every word clearly enunciated, his South London accent and age kept.
        #set_global:sterling_alerted:true
    }
    #hostile:terry_mott
    ~ idle_quiet = true
    #exit_conversation
    -> guard_idle

// Pass 2 blind fixes 2 (user, 2026-10-12): being seen picking a lock is past talking.
// He turns hostile at once (#hostile runs at the start of this batch, so he is
// hostile as the chat closes). The detection still counts, for the debrief.
=== on_lockpick_detected ===
#speaker:npc
// He has turned the player away: sightings resume (guard_waved_on) and no earlier wave-on counts as a believed lie (guard_lie_believed).
#set_global:guard_waved_on:false
#set_global:guard_lie_believed:false
~ guard_suspicious = true
~ guard_hostile = true
~ guard_detection_count = guard_detection_count + 1
#display:guard-hostile
#hostile:terry_mott
// Pass 4 (fix 14): the office can be picked in the afternoon too, so the torch is
// night-only.
{ mission_phase == "act2_infiltration":
    Narrator: A torch beam lands on your hands, and on the pick in them.
- else:
    Narrator: The guard has stopped walking. He's looking at your hands, and the pick in them.
}
Terry Mott: Picks. Right. We're done talking. #delivery: properly angry now, his patience gone and his voice hard and raised; every word spat out, sharp and clipped, but still clearly enunciated, starting with a hard Picks
~ idle_quiet = true
#exit_conversation
-> guard_idle

// Resting point (m02 pattern): exits never reach DONE, so the engine restores
// the story at these choices on the next talk. Every state has an option.
=== guard_idle ===
{ idle_quiet:
    ~ idle_quiet = false
- else:
    { terry_fight_reset:
        -> fight_reset
    }
    // D4-8: the first night meeting goes straight to his challenge (one torch, no
    // extra click). Inside the else, so it runs on a reopen, never on an exit.
    { mission_phase == "act2_infiltration" and (not player_warned or not excuse_given) and not guard_hostile and not bribe_accepted:
        -> start
    }
    { mission_phase != "act2_infiltration":
        Narrator: The guard stops his round and looks you over.
    - else:
        { guard_hostile:
            Terry Mott: Don't even think about it.
        - else:
            Narrator: The guard's torch swings your way again.
        }
    }
}
+ {mission_phase != "act2_infiltration"} [Nod to the guard]
    -> daytime
+ {mission_phase == "act2_infiltration" and guard_hostile} [Back off]
    ~ idle_quiet = true
    #exit_conversation
    -> guard_idle
// PX-C: "Back off" was the only choice. A second spoken option opens the Hear-me-out bargain
// (leave, run or attack), so the player has a real call to make.
// Once only (*): hear_me_out's run and attack choices are once-only, so a sticky entry would loop it empty.
* {mission_phase == "act2_infiltration" and guard_hostile} [Wait, wait! Hear me out.]
    -> hear_me_out
+ {mission_phase == "act2_infiltration" and not guard_hostile} [Talk to the guard]
    -> start

// PX m03 leg 4: "Hear me out" used to repeat the trespass ultimatum. He gives a reason, takes his
// hand off the radio, and leaving from here does not set guard_police_called (HaX's cover text
// and the next-sighting police line both read that flag). Leave still sets the same ordered-out
// state as trespass_warning's "Alright, I'm going."
=== hear_me_out ===
#speaker:npc
// He has turned the player away: sightings resume (guard_waved_on) and no earlier wave-on counts as a believed lie (guard_lie_believed).
#set_global:guard_waved_on:false
#set_global:guard_lie_believed:false
#display:guard-hostile
~ terry_menu_pending = "hear"
#set_global:terry_menu_pending:hear
// The bargain is only honest while he has not rung it in yet.
{ guard_police_called:
    Terry Mott: Too late for that. I've rung it in. Leave now, before they get here. #delivery: hard and tired, low and clipped, no bargain left in it Every word clearly enunciated, his South London accent and age kept.
- else:
    Narrator: His hand comes off the radio.
    Terry Mott: Ms. Sterling signs my wages. She never said you could be in this wing after hours. #delivery: tight and still angry, but listening now, low and clipped Every word clearly enunciated, his South London accent and age kept.
    Terry Mott: Leave now and I won't call it in. #delivery: grudging, quieter, the bargain offered once Every word clearly enunciated, his South London accent and age kept.
}
+ [Alright, I'm going.]
    ~ ordered_out = true
    ~ threat_heard = true
    ~ terry_menu_pending = "none"
    #set_global:terry_ordered_out:true
    #set_global:terry_menu_pending:none
    Terry Mott: Good. Off you go. I see you in here again, I'm not talking. #delivery: curt and still angry, grudging on Good, then a hard warning with clipped, aggressive edges Every word clearly enunciated, his South London accent and age kept.
    Narrator: He steps aside, torch on you, and waits for you to go.
    -> next_step_note ->
    ~ idle_quiet = true
    #exit_conversation
    -> guard_idle
* [Try to run past the guard]
    ~ terry_menu_pending = "none"
    #set_global:terry_menu_pending:none
    Terry Mott: HEY! STOP! #delivery: a sudden full-throated shout, loud and harsh, startled and furious, each word barked Every word clearly enunciated, his South London accent and age kept.
    { not sterling_alerted and victoria_fate == "" and not sterling_gone:
        Terry Mott: Ms. Sterling, it's Terry. Someone's in the exec wing. #delivery: urgent and breathless into his phone, low and hurried, speaking while he moves Every word clearly enunciated, his South London accent and age kept.
        #set_global:sterling_alerted:true
    }
    #hostile:terry_mott
    ~ idle_quiet = true
    #exit_conversation
    -> guard_idle
* [Attack the guard]
    ~ terry_menu_pending = "none"
    #set_global:terry_menu_pending:none
    #hostile:terry_mott
    ~ idle_quiet = true
    #exit_conversation
    -> guard_idle
