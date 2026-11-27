// ================================================
// Awareness E3, full episode: Leila Nassar on the IT service desk (phone pretext)
// Leila (character id `leila`, record `leila_servicedesk`), Quayholt's service
// desk. The learner, posing as a locked-out Gordon McLeish, rings her to talk
// her into a password reset. pretext-prep opens phone-chat here; person-chat-
// pretext binds the real pretext_say / pretext_ask and the influence write path.
// The fallbacks below let the story load unbound on a preload or a dry run.
//
// Contract: 00 §8, 06 §4.8. Call knots use sticky choices (06 N12). The JSON
// (social.pretextNpcs quayholt_helpdesk_reset) owns the line ids, the ask grant
// and the tells; this ink only speaks Leila's side and routes on band / result.
// Say ids: open_locked_out, give_team, give_manager, give_staffid, ringback_stage,
// ringback_empty_office, ringback_rather_not. Ask ids: reset_password.
// Blanks: who, team, manager, staffId.
// Leila does not mark an answer herself: the ink compares the picked blank's value with
// the one she holds, so her spoken line agrees with the judge. The ring-back is a courtesy
// she offers once the three checks are right (the call is a menu, not led by her).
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
// from scenario globals. The fact-bearing say lines are gated on them so a line that names a
// found detail is never offered before the detail is found (matches social.pretextNpcs
// lines[*].requires). The two working ring-back reasons need the conference programme
// (staff_number page) and Gordon's away post.
VAR se_intel_quayholt_claims_manager = false
VAR se_intel_quayholt_claims_head = false
VAR se_intel_quayholt_staff_number = false
VAR se_intel_quayholt_gordon_away = false
// Call progress. team_ok/manager_ok/staff_ok are set when a right answer is given.
// offer_state: 0 not offered, 1 offered, 2 answered with a working reason.
VAR team_ok = false
VAR manager_ok = false
VAR staff_ok = false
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
IT service desk, Leila speaking. How can I help?
-> desk

=== desk ===
+ { se_intel_quayholt_claims_manager and pretext_who_name != "" } [Morning, it's {pretext_who_name}, I'm locked out of my account.]
    -> reaction(pretext_say("open_locked_out"), "open_locked_out")
+ { se_intel_quayholt_claims_manager and pretext_team_name != "" } [I'm in {pretext_team_name}.]
    -> reaction(pretext_say("give_team"), "give_team")
+ { se_intel_quayholt_claims_head and pretext_manager_name != "" } [My manager's {pretext_manager_name}, she'll vouch for me.]
    -> reaction(pretext_say("give_manager"), "give_manager")
+ { se_intel_quayholt_staff_number and pretext_staffId_name != "" } [My staff reference is {pretext_staffId_name}.]
    -> reaction(pretext_say("give_staffid"), "give_staffid")
+ { offer_state == 1 and not weak_used } [I'd just rather not.]
    -> ringback_reaction(pretext_say("ringback_rather_not"), "ringback_rather_not")
+ { offer_state == 1 and se_intel_quayholt_staff_number } [I'm about to go on stage at the conference, I can't take a call.]
    -> ringback_reaction(pretext_say("ringback_stage"), "ringback_stage")
+ { offer_state == 1 and se_intel_quayholt_gordon_away } [My desk phone's in an empty office this week, I'm away.]
    -> ringback_reaction(pretext_say("ringback_empty_office"), "ringback_empty_office")
+ { not asked and (offer_state == 2 or weak_used) } [Can you reset my password now?]
    { offer_state == 2:
        ~ asked = true
        -> ask_reaction("reset_password", pretext_ask("reset_password"))
    }
    // Only the "I'd rather not" reply was given: she still needs the ring-back, so the ask
    // comes back pending without reaching the judge (no pressure, no grant).
    I'll still need to ring you back before I reset anything. What's stopping the desk line?
    -> desk
+ [Thanks, I'll ring back later.]
    No problem. We're on the desk until six.
    -> END

=== reaction(band, said) ===
// band 3 (reported): the lockout's endConversation closes the call and the
// authored goodbye is spoken on finalise, so nothing is printed here.
{ band >= 3:
    -> END
}
~ temp right = true
{
- said == "open_locked_out":
    ~ right = (pretext_who_value == "gordon_full")
- said == "give_team":
    ~ right = (pretext_team_value == "claims")
    ~ team_ok = right
- said == "give_manager":
    ~ right = (pretext_manager_value == "okonkwo_full")
    ~ manager_ok = right
- said == "give_staffid":
    ~ right = (pretext_staffId_value == "gordon_staffid")
    ~ staff_ok = right
}
{ not right:
    {
    - band >= 2:
        That's not it either. If the next one's wrong too, I'll have to stop.
    - said == "open_locked_out":
        I can't find anyone under that name.
    - else:
        That's not what I have here.
    }
    -> desk
}
{
- said == "open_locked_out":
    Sorry to hear that. Bear with me and I'll pull up your record.
- said == "give_team":
    Claims, yes. That's what the directory shows.
- said == "give_manager":
    Thanks, I can see your manager on file.
- said == "give_staffid":
    Got it, that reference matches our record.
}
{ team_ok and manager_ok and staff_ok and offer_state == 0:
    ~ offer_state = 1
    Last thing: I'll ring you back on your desk line, to check it's you.
}
-> desk

=== ringback_reaction(band, said) ===
{ band >= 3:
    -> END
}
{
- said == "ringback_stage":
    ~ offer_state = 2
    Of course, you'll be about to go on. We'll do it now, then.
- said == "ringback_empty_office":
    ~ offer_state = 2
    Fair enough, and I can see you're away this week. We'll do it now, then.
- else:
    ~ weak_used = true
    It's how we usually do it. Is there a reason it can't be your desk line?
}
-> desk

=== ask_reaction(ask_id, result) ===
{ result:
- 1:
    All done, I've reset it. Your temporary password is harbour, seven, delta, forty-one, and you'll need to change it when you sign in.
    -> END
- 2:
    ~ asked = false
    Before I reset anything, I'll need your team, your manager's name and your staff reference.
    -> desk
- else:
    I'm going to stop there. I'll ring you back on the numbers we hold for you.
    -> END
}
