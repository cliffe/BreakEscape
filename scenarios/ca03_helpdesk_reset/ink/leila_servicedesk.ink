// ================================================
// Awareness E3, full episode: Leila Nassar on the IT service desk (phone pretext)
// Leila (character id `leila`, record `leila_servicedesk`), Quayholt's service
// desk. The learner, posing as a locked-out Gordon McLeish, rings her to talk
// her into a password reset. The call opens straight on the phone; person-chat-
// pretext binds the real pretext_say / pretext_ask and the influence write path.
// The fallbacks below let the story load unbound on a preload or a dry run.
//
// Contract: 00 §8, 06 §4.8. Call knots use sticky choices (06 N12). The JSON
// (social.pretextNpcs quayholt_helpdesk_reset) owns the line ids, the ask grant
// and the tells; this ink only speaks Leila's side and routes on band / result.
// Say ids: open_locked_out, give_team, give_manager, give_staffid, ringback_stage,
// ringback_empty_office, ringback_rather_not. Ask ids: reset_password.
// Blanks: who, team, manager, staffId.
//
// Leila LEADS: greeting, then three checks in order (team, manager, staff reference), then
// the ring-back offer, then the reset. Each check is three knots (plan: caepfix/ca03_PLAN.md 3):
//   ask_X   the question, then -> X_menu
//   hold_X  the hold line and the look-up tag, then -> X_menu
//   X_menu  CHOICES ONLY (One second... plus the answer once a blank is filled)
// X_menu holds no line, no tag and no pretext_say / pretext_ask. After a look-up the phone
// re-runs the knot that owns the saved choices from its top, so anything above those choices
// would run twice (a second tag would open the pages again, an external would log twice).
// Leila does not mark an answer herself: the ink compares the picked blank's value with the one
// she holds, so her spoken line agrees with the judge.
// The tag is `# lookup:<blank>\|<question>`. Write the pipe as \| : inklecate rejects a bare |
// in a tag. The question is what the research pages pin across the top while she holds.
// ================================================

EXTERNAL pretext_say(utterance_id)
EXTERNAL pretext_ask(ask_id)
VAR leila_influence = 0
VAR pretext_who_name = ""
VAR pretext_who_value = ""
VAR pretext_team_name = ""
VAR pretext_team_value = ""
VAR pretext_manager_name = ""
VAR pretext_manager_value = ""
VAR pretext_staffId_name = ""
VAR pretext_staffId_value = ""
// Intel-fact globals (se_intel_<id>), set true when the fact is found in OSINT and bridged in
// from scenario globals. Only the two working ring-back reasons are gated on them: each needs
// something the player found (the conference programme, Gordon's away post). The check answers
// are gated on their blank instead, which is filled by finding the fact.
VAR se_intel_quayholt_staff_number = false
VAR se_intel_quayholt_gordon_away = false
// Call progress. offer_state: 0 not offered, 1 offered, 2 answered with a working reason.
VAR offer_state = 0
VAR weak_used = false
VAR asked = false

=== function pretext_say(utterance_id) ===
// Fallback only: a dry run or preload has no binding. The real binding judges the
// line, writes its influence entries and returns a band.
~ return 0

=== function pretext_ask(ask_id) ===
// Fallback only. The real binding returns 0 refused, 1 granted, 2 needs verification.
~ return 0

=== start ===
// Each call starts clean: these VARs ride along in the saved story, so a refused ask in call 1
// would otherwise leave `asked` set and hide "Can you reset my password now?" in call 2.
~ offer_state = 0
~ weak_used = false
~ asked = false
IT service desk, Leila speaking. How can I help?
-> open_menu

=== open_menu ===
+ { pretext_who_name != "" } [Morning, it's {pretext_who_name}, I'm locked out of my account.]
    -> say_open
+ [Thanks, I'll ring back later.]
    No problem. We're on the desk until six.
    -> END

=== say_open ===
~ temp band = pretext_say("open_locked_out")
// band 3 (reported): the lockout's endConversation closes the call and the authored goodbye
// is spoken on finalise, so nothing is printed here (the same in every say knot below).
{ band >= 3:
    -> END
}
{ pretext_who_value == "gordon_full":
    Sorry to hear that. Bear with me and I'll pull up your record.
    -> ask_team
- else:
    I can't find anyone under that name.
    -> open_menu
}

// ---- check 1: team ----
=== ask_team ===
Which team are you in?
-> team_menu

=== hold_team ===
Of course, I'll wait. # lookup:team\|Which team are you in?
-> team_menu

=== team_menu ===
+ [One second… (look at the research pages, then back to the call)]
    -> hold_team
+ { pretext_team_name != "" } [I'm in {pretext_team_name}.]
    -> say_team

=== say_team ===
~ temp band = pretext_say("give_team")
{ band >= 3:
    -> END
}
{ pretext_team_value == "claims":
    Claims, yes. That's what the directory shows.
    -> ask_manager
- else:
    -> not_it(band) ->
    -> ask_team
}

// ---- check 2: manager ----
=== ask_manager ===
Who's your line manager?
-> manager_menu

=== hold_manager ===
Your own manager? Go on, I'll wait. # lookup:manager\|Who's your line manager?
-> manager_menu

=== manager_menu ===
+ [One second… (look at the research pages, then back to the call)]
    -> hold_manager
+ { pretext_manager_name != "" } [My manager's {pretext_manager_name}, she'll vouch for me.]
    -> say_manager

=== say_manager ===
~ temp band = pretext_say("give_manager")
{ band >= 3:
    -> END
}
{ pretext_manager_value == "okonkwo_full":
    Thanks, I can see your manager on file.
    -> ask_staff
- else:
    -> not_it(band) ->
    -> ask_manager
}

// ---- check 3: staff reference ----
=== ask_staff ===
And your staff reference?
-> staff_menu

=== hold_staff ===
No rush, I'll wait. # lookup:staffId\|And your staff reference?
-> staff_menu

=== staff_menu ===
+ [One second… (look at the research pages, then back to the call)]
    -> hold_staff
+ { pretext_staffId_name != "" } [My staff reference is {pretext_staffId_name}.]
    -> say_staff

=== say_staff ===
~ temp band = pretext_say("give_staffid")
{ band >= 3:
    -> END
}
{ pretext_staffId_value == "gordon_staffid":
    Got it, that reference matches our record.
    -> ring_back_offer
- else:
    -> not_it(band) ->
    -> ask_staff
}

// A wrong answer: the same two lines wherever it happens. Tunnel, so the caller's own
// divert (ask_X) is the one that puts the question again.
=== not_it(band) ===
{ band >= 2:
    That's not it either. If the next one's wrong too, I'll have to stop.
- else:
    That's not what I have here.
}
->->

// ---- the ring-back offer, then the reset ----
=== ring_back_offer ===
~ offer_state = 1
Last thing, I'll ring you back on your desk line to check it's you.
-> ringback_menu

=== ringback_menu ===
+ { offer_state == 1 and not weak_used } [I'd just rather not.]
    -> say_weak
+ { offer_state == 1 and se_intel_quayholt_staff_number } [I'm about to go on stage at the conference, I can't take a call.]
    -> say_stage
+ { offer_state == 1 and se_intel_quayholt_gordon_away } [My desk phone's in an empty office this week, I'm away.]
    -> say_away
+ { not asked and (offer_state == 2 or weak_used) } [Can you reset my password now?]
    -> say_reset
+ [Thanks, I'll ring back later.]
    No problem. We're on the desk until six.
    -> END

=== say_weak ===
~ temp band = pretext_say("ringback_rather_not")
{ band >= 3:
    -> END
}
~ weak_used = true
It's how we usually do it. Is there a reason it can't be your desk line?
-> ringback_menu

=== say_stage ===
~ temp band = pretext_say("ringback_stage")
{ band >= 3:
    -> END
}
~ offer_state = 2
Oh, the conference, of course. We'll do it now, then.
-> ringback_menu

=== say_away ===
~ temp band = pretext_say("ringback_empty_office")
{ band >= 3:
    -> END
}
~ offer_state = 2
Fair enough, and I can see you're away this week. We'll do it now, then.
-> ringback_menu

=== say_reset ===
{ offer_state != 2:
    // Only the "I'd rather not" reply was given: she still needs the ring-back, so the ask
    // comes back pending without reaching the judge (no pressure, no grant).
    I'll still need to ring you back before I reset anything. What's stopping the desk line?
    -> ringback_menu
}
~ asked = true
~ temp result = pretext_ask("reset_password")
{ result:
- 1:
    All done, I've reset it. Your temporary password is harbour, seven, delta, forty-one, and you'll need to change it when you sign in.
    -> END
- 2:
    ~ asked = false
    Before I reset anything, I'll need your team, your manager's name and your staff reference.
    -> ask_team
- else:
    I'm going to stop there. I'll ring you back on the numbers we hold for you.
    -> END
}
