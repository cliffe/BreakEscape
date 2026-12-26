// ================================================
// Mission 8: The Mole - Suspect: Agent 0x88 'Phantom' (RED HERRING, innocent)
// Speaker: Agent 0x88 'Phantom'
// Entry knot: start   Sets: phantom_interviewed
// He's running his own off-book mole hunt. Rewards the player who reads his
// notes (found_phantom_lead) with the Crypto Lab lead and the door audit in the
// archive printer (doors, not a name).
// ================================================

// PASS 2: the task completes at the top of the first meeting (lesson 44);
// exits return to the hub (lesson 21); accused_phantom is a scenario global
// read by the debrief and credits.
VAR phantom_interviewed = false
VAR phantom_influence = 0
VAR suspect_theory = ""
VAR found_phantom_lead = false
VAR phantom_alibi_known = false
VAR asked_absences = false
VAR asked_alibi = false
VAR asked_list = false
VAR asked_help = false
VAR asked_stub = false
VAR accused_phantom = false
VAR mole_identified = false
VAR apologised = false
// R2 slice 2 (m2): the exit line differs on a second visit.
VAR left_before = false
VAR named_exit_heard = false // local: the post-naming exit has played once
// PASS 3 (P7): the door-audit beat.
VAR found_badge_audit = false
VAR asked_audit = false
// PASS 5 (alignment C2, J4): his locker key, after the audit beat.
VAR gave_locker_key = false
VAR read_phantom_stub = false // Synced scenario global: the boarding stub in his locker has been read
// Phase 4 dialogue C1 (D8-2): the m03/m07 quiet flag. Every return from inside
// the conversation and every exit comes through back, so the hub's re-entry
// line plays only on a re-talk (a reopen lands on hub, not start).
VAR hub_quiet = false

=== start ===
{ phantom_interviewed: -> hub }
// PASS 2 review: set first; a brief-gated mapping completes interview_phantom (lesson 27).
// Design C2 (browser F3): kept here. His opening answers the stock questions
// unasked, so the interview has happened even if the player leaves at once;
// Vector and Nightshade latch the same way, and it keeps the sight challenge to one.
~ phantom_interviewed = true
Agent 0x88 'Phantom': Agent 0x00. The Director's own bloodhound. Sit.
Agent 0x88 'Phantom': Let me save you the first four questions. Yes, I ask too much. Yes, I disappear for hours. Yes, I'm on your little list.
Agent 0x88 'Phantom': And yes, I put myself there too. Charmed?
-> back

=== back ===
~ hub_quiet = true
-> hub

=== hub ===
{ not hub_quiet:
    { mole_identified:
        Agent 0x88 'Phantom': So you've named him, and you still came back. Sit.
    - else:
        Agent 0x88 'Phantom': {&Back again. Either you've cleared me or you've got nothing. Which is it?|You again. Sit. Tell me something I don't know.}
    }
}
~ hub_quiet = false
+ { not asked_absences } [The unlogged absences. Explain them.]
    ~ asked_absences = true
    Agent 0x88 'Phantom': Two of ours are dead, and the official investigation is three men staring at each other across a corridor.
    Agent 0x88 'Phantom': So I've been off the books, working it myself. Server auth, alibis, logs I'm not cleared for.
    Agent 0x88 'Phantom': That's the absences. I've been doing your job since before you landed.
    ~ phantom_influence += 1
    # influence_increased
    -> back
// PASS 5 (alignment M1): he no longer clears himself on the first question.
// The door audit's TRAVEL DESK row clears him (the audit beat below).
+ { not asked_alibi } [Where were you in the leak window?]
    ~ asked_alibi = true
    Agent 0x88 'Phantom': Out of the building. Where is my business.
    Agent 0x88 'Phantom': You want my morning, find something that logged it. I'm not making your job easy just because I'd like to be off your list.
    -> back
+ { not asked_list } [Who's on your list?]
    ~ asked_list = true
    Agent 0x88 'Phantom': The other two on your list. I'm not putting a name to either until I've seen a door log.
    Agent 0x88 'Phantom': There's no money trail. So it's belief, or it's fear. I haven't worked out which.
    ~ phantom_influence += 1
    # influence_increased
    -> back
// PASS 5 (M3): a wrong accusation costs his lead until the player apologises.
+ { found_phantom_lead and not asked_help } [I read your notes. Terminal 03, forty-seven minutes.]
    { accused_phantom and not apologised:
        Agent 0x88 'Phantom': You put it on me to my face. You don't get my notes as well.
        Agent 0x88 'Phantom': Apologise, or work it out on your own.
        -> back
    }
    ~ asked_help = true
    Narrator: He leans in, and all the charm goes out of his face.
    Agent 0x88 'Phantom': Then you're further than I got.
    Agent 0x88 'Phantom': I couldn't get root on the repo to read its log myself. You've got the Director's blessing. I've got a reprimand pending.
    // Release play m3: no directions to the printout once the player holds it.
    { found_badge_audit:
        Agent 0x88 'Phantom': The door log says who was in the lab. The server log says when.
    - else:
        Agent 0x88 'Phantom': My door audit's still in the archive printer, if nobody's binned it. The door log says who was in the lab. The server log says when.
    }
    ~ phantom_influence += 2
    # influence_increased
    -> back
+ { found_badge_audit and not asked_audit } [Your audit was in the archive printer. Travel desk has you on the Zurich flight.]
    ~ asked_audit = true
    ~ phantom_alibi_known = true
    Narrator: He sits back, and for once he doesn't smile.
    Agent 0x88 'Phantom': So it printed. Wheels up 10:09, forty passengers and a manifest. I wanted to see whether you'd find it yourself.
    Agent 0x88 'Phantom': The archive duty officer walked me out before it finished. I never saw the rest, and I'd rather you didn't tell me.
    Agent 0x88 'Phantom': Don't take my word for my own printout, either. #set_global:phantom_alibi_known:true
    -> back
+ { asked_audit and not gave_locker_key } [Your locker in the break room. I want to see inside it.]
    ~ gave_locker_key = true
    #give_item:key:phantom_locker_key
    Narrator: He laughs, and fishes it out of his jacket.
    Agent 0x88 'Phantom': 0x88, the one with the luggage tag. Mind the folded sheet. It took me a week.
    -> back
// M8-10 (12 Dec): pays off the stub's "Usual place. Bring the list." once the
// player has read the stub (read_phantom_stub, set by its onRead).
+ { read_phantom_stub and not asked_stub } [Your boarding stub says "Usual place. Bring the list." What list?]
    ~ asked_stub = true
    Agent 0x88 'Phantom': Mine. Everyone I suspected, on paper, because I won't put it on our network.
    Agent 0x88 'Phantom': A contact in Zurich keeps a copy. That's where I go when I'm unlogged.
    -> back
+ { accused_phantom and not mole_identified and not apologised } [I was wrong to put it on you. I'm sorry.]
    ~ apologised = true
    #set_global:phantom_apologised:true
    Agent 0x88 'Phantom': An apology before the evidence. Either you've found something, or you've got manners. I'll take either.
    -> back
+ { accused_phantom and mole_identified and not apologised } [You were right. I was wrong to put it on you.]
    ~ apologised = true
    #set_global:phantom_apologised:true
    Agent 0x88 'Phantom': Accepted, and I'll be insufferable about it for a week. Then I'll stop, because you'll have earned that too.
    Agent 0x88 'Phantom': For what it's worth, I'd have accused me. Go and finish it.
    ~ phantom_influence += 2
    # influence_increased
    -> back
// Phase 4 dialogue C1 (D8-16): once said, it isn't on offer again.
// Blind m08 m4: offered only once the door audit is in hand, so a skimmer cannot accuse blind.
+ { found_badge_audit and not mole_identified and not accused_phantom } [I think it's you, Phantom. (Out loud. The whole floor will hear.)] -> accuse
// m08 touch play (24 Dec, item 7): a second visit with no name yet leaves on a plain answer
// to his "Which is it?", and he answers it short, with no second "check my morning".
+ { not left_before or mole_identified } [We'll talk again.] -> leave
+ { left_before and not mole_identified } [I'll come back when I've got more.] -> leave

=== accuse ===
~ accused_phantom = true
{ phantom_alibi_known:
    Narrator: He laughs, without any warmth in it.
    Agent 0x88 'Phantom': I was thirty thousand feet over France with forty witnesses, and you know it, because you've read the travel desk.
    Agent 0x88 'Phantom': So either you're testing me or you're lazy, and I don't think you're lazy. Don't waste the night rattling the wrong man.
    ~ phantom_influence -= 1
    # influence_decreased
- else:
    Agent 0x88 'Phantom': Bold. On what? An empty morning on a roster, and a vibe?
    Agent 0x88 'Phantom': I've been hunting this leak longer than you've known it existed. Accuse me properly, or get out of my way and let one of us catch him.
    ~ phantom_influence -= 1
    # influence_decreased
}
-> back

=== leave ===
{
- apologised:
    Agent 0x88 'Phantom': Go on. Finish it. I'll tell the Director you were right to look too.
- mole_identified and named_exit_heard:
    Agent 0x88 'Phantom': Go on. I've a report to write.
- accused_phantom and mole_identified:
    Agent 0x88 'Phantom': So the door audit got there in the end. You still owe me an apology, but it can wait until he's in a room.
    ~ named_exit_heard = true
// Route guard (23 Dec): he has heard the player read him the travel desk; no "check my morning".
- asked_audit and not mole_identified:
    Agent 0x88 'Phantom': You've seen my morning. Now go and find out whose doesn't hold.
- accused_phantom and left_before:
    Agent 0x88 'Phantom': Fine. I'll be here.
- accused_phantom:
    Agent 0x88 'Phantom': Pull the manifest. Then come and apologise, or come and cuff me. Not both.
// Phase 4 dialogue C1 (D8-15): never accused, and the naming is done.
- mole_identified:
    Agent 0x88 'Phantom': Not my collar, then. Tell the Director I was right to look.
    ~ named_exit_heard = true
- left_before:
    Agent 0x88 'Phantom': Fine. I'll be here.
- else:
    Agent 0x88 'Phantom': Go and check my morning. When it backs me, tell the Director I was right to look.
}
~ left_before = true
#exit_conversation
-> back
