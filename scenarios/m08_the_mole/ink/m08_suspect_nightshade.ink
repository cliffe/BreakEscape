// ================================================
// Mission 8: The Mole - Suspect: Agent 0x47 'Nightshade' (THE MOLE, pre-reveal)
// Speaker: Agent 0x47 'Nightshade'
// Entry knot: start   Sets: nightshade_interviewed
// The tell is that nothing rattles him. Warm, not sinister. An attentive player
// leaves suspicious (nightshade_suspected); accusing him early gets a graceful,
// chilling deflection -- never a confession. The door audit makes the case, not this.
// ================================================

// PASS 2: task at the top of the first meeting (lesson 44); exits return to
// the hub (lesson 21); inline emotes are narrator beats; two new beats pay off
// his m05 insider briefing and react to flag 4 (the box's terminal and times).
VAR nightshade_interviewed = false
VAR nightshade_influence = 0
VAR nightshade_suspected = false
VAR found_nightshade_profile = false
VAR asked_alibi = false
VAR asked_fear = false
VAR asked_dead = false
VAR asked_training = false
VAR accused_nightshade = false
VAR mole_identified = false
VAR asked_insiders = false
VAR asked_logs = false
// PASS 3 (P7, P8): the door-audit beat and the locker key.
VAR found_badge_audit = false
VAR nightshade_audit_confirmed = false
VAR asked_audit = false
VAR gave_locker_key = false
// PASS 5 (B1): mole_identified can now come from the door audit before the
// box, so the root-logs topic also needs flag 4 (found_access_logs).
VAR found_access_logs = false
// Phase 4 dialogue C1 (D8-2): the m03/m07 quiet flag. Every return from inside
// the conversation and every exit comes through back, so the hub's re-entry
// line plays only on a re-talk (a reopen lands on hub, not start).
VAR hub_quiet = false
// R2 slice 2 (m2): the exit line differs on a second visit.
VAR left_before = false
// PX lift (run 4b): the locker scene, remembered at the bench.
VAR clearout_outcome = "" // Synced scenario global: "stopped" or "let" at the locker
VAR clearout_greeted = false
VAR found_go_bag = false
// PX N5: the player got to the locker first, so he had nothing to fetch.
VAR ns_move = "" // Synced scenario global: "done" once he is back from ATHENA's desk
VAR nightshade_tidied = false
VAR beaten_greeted = false
VAR found_architect_comms_local = false
VAR found_deep_state_manual = false

=== start ===
{ nightshade_interviewed: -> hub }
// PASS 2 review: set first; a brief-gated mapping completes interview_nightshade (lesson 27).
~ nightshade_interviewed = true
// Engine regression fixes (2026-10-17, R6): he stands mid-lab, not at his desk, so he turns rather than looks up.
{ clearout_outcome != "":
    Narrator: The Crypto Lab is quiet. Nightshade is back at his bench, as calm as he was at the locker.
    Narrator: His desk behind him is bare: no photographs, no mug.
    -> after_clearout ->
    -> back
}
Narrator: The Crypto Lab is quiet. Nightshade turns as you come in and smiles as if the last nine days never happened.
Narrator: His desk behind him is bare: no photographs, no mug.

Agent 0x47 'Nightshade': There you are. I wondered when they'd send you.
Agent 0x47 'Nightshade': Of everyone in this building, they picked the one person who knows my tells. A compliment, or very poor planning. Ask me anything.
-> back

// Said once, on the first talk after the locker scene.
=== after_clearout ===
~ clearout_greeted = true
{ clearout_outcome == "stopped":
    Agent 0x47 'Nightshade': You saw a man pack a bag. That isn't evidence. Ask your questions.
- else:
    Agent 0x47 'Nightshade': You could have stopped me. You didn't. Ask your questions.
}
->->

=== back ===
~ hub_quiet = true
-> hub

=== hub ===
{
- hub_quiet:
- clearout_outcome != "" and not clearout_greeted:
    -> after_clearout ->
- clearout_outcome != "":
    Agent 0x47 'Nightshade': Still here, as promised. Ask.
- ns_move == "done" and found_go_bag and not nightshade_tidied and not gave_locker_key and not beaten_greeted:
    ~ beaten_greeted = true
    Agent 0x47 'Nightshade': You've been through my locker. A packed bag isn't evidence. Ask your questions.
- else:
    Agent 0x47 'Nightshade': {&Back so soon. You must be enjoying my company, or getting nowhere. I hope it's the first.|Still here, as promised. Ask.}
}
~ hub_quiet = false
+ { not asked_alibi } [Where were you when the plan leaked?]
    ~ asked_alibi = true
    Agent 0x47 'Nightshade': Here, most likely. I'm always here. Pull the terminal logs. I'd genuinely encourage it.
    Narrator: He offers it without a flicker.
    -> back
+ { not asked_fear } [Everyone here is terrified. You're not.]
    ~ asked_fear = true
    ~ nightshade_suspected = true
    Agent 0x47 'Nightshade': Should I be? Somebody in this building has to keep their head. It may as well be me. #set_global:nightshade_suspected:true
    -> back
+ { not asked_dead } [Two of ours are dead.]
    ~ asked_dead = true
    ~ nightshade_suspected = true
    Agent 0x47 'Nightshade': I know. I do know that. #delivery: quietly
    Agent 0x47 'Nightshade': I knew them both. I won't perform it for you. #set_global:nightshade_suspected:true
    -> back
+ { not asked_insiders } [You gave my intake the insider-threat lecture. What were the warning signs?]
    ~ asked_insiders = true
    ~ nightshade_suspected = true
    Agent 0x47 'Nightshade': I did. The access a little too broad, the hours a little too odd, and the calm of someone who's decided the rules don't apply to them.
    // Blind A (D1, M5): the narrator's "holds your eye" tell cut; the line does the work.
    Agent 0x47 'Nightshade': Don't rule anyone out because they wrote the list. #set_global:nightshade_suspected:true
    -> back
+ { mole_identified and found_access_logs and not asked_logs } [The root log has the plan on terminal 03 in your lab, 10:38 to 11:25.]
    ~ asked_logs = true
    ~ nightshade_suspected = true
    Agent 0x47 'Nightshade': Then you have root on our own repository. I'm impressed. Nobody's touched that box in years.
    Agent 0x47 'Nightshade': Finish putting it through the relay. When it's all in, the Director will want this conversation in a room with a recorder.
    Agent 0x47 'Nightshade': I'll walk down myself. I'm not going to make anyone chase me. #set_global:nightshade_suspected:true
    -> back
+ { found_nightshade_profile and not asked_training } [Dr Okafor flagged you a year ago. "Ideological drift."]
    ~ asked_training = true
    ~ nightshade_suspected = true
    Narrator: The smile holds. Something behind it goes cold.
    Agent 0x47 'Nightshade': You've been in the Director's safe. Good. Then you've read Okafor, and you know the Director buried it.
    Agent 0x47 'Nightshade': Yes, I said those words. I say a great many true things, and nobody minds until the day they do.
    Agent 0x47 'Nightshade': Careful, 0x00. A sealed file makes a very tidy suspect. Tidy isn't the same as right. #set_global:nightshade_suspected:true
    ~ nightshade_influence -= 1
    # influence_decreased
    -> back
// PASS 5 (alignment C2, n5): no hidden asked_alibi prerequisite.
+ { found_badge_audit and not asked_audit } [The door log has you in this lab from 10:15 to 11:43 that morning.]
    ~ asked_audit = true
    ~ nightshade_audit_confirmed = true
    Agent 0x47 'Nightshade': Yes, that row's right. {asked_alibi:I told you: I'm always here.|I'm always here.} You've proved I keep long hours, 0x00.
    Agent 0x47 'Nightshade': A door says who walked in. It doesn't say what anyone did at the bench. #set_global:nightshade_audit_confirmed:true
    -> back
+ { (asked_audit or asked_training) and not gave_locker_key and clearout_outcome == "" and not (found_go_bag or found_architect_comms_local or found_deep_state_manual) } [Your locker in the break room. I want to see inside it.]
    ~ gave_locker_key = true
    #give_item:key:nightshade_locker_key
    // Blind A (D1, M5): no second tell on the hand-over, and no second "genuinely encourage".
    Narrator: He takes it off his ring. It takes him a second longer than it should.
    Agent 0x47 'Nightshade': Take it. 0x47, second from the end. If I said no, you'd only pick it.
    -> back
// PX lift (run 4b): after the locker scene, the same key; not offered once the locker has been opened.
+ { (asked_audit or asked_training) and not gave_locker_key and clearout_outcome != "" and not (found_go_bag or found_architect_comms_local or found_deep_state_manual) } [Your locker. I want the key.]
    ~ gave_locker_key = true
    #give_item:key:nightshade_locker_key
    { clearout_outcome == "stopped":
        Agent 0x47 'Nightshade': Take it. You've already seen me put everything back.
    - else:
        Agent 0x47 'Nightshade': Take it. There's less in it than there was.
    }
    -> back
// Phase 4 dialogue C1 (D8-16): once said, it isn't on offer again.
// Blind m08 m4: offered only once the door audit is in hand, so a skimmer cannot accuse blind.
+ { found_badge_audit and not mole_identified and not accused_nightshade } [I think it's you, Nightshade. (Out loud. The whole floor will hear.)] -> accuse
+ [We're done here.] -> leave

=== accuse ===
~ accused_nightshade = true
~ nightshade_suspected = true
Narrator: He doesn't blink.
Agent 0x47 'Nightshade': Do you. Then you've told the whole floor, and you still can't hold me.
Agent 0x47 'Nightshade': I'll be here when you come back. I've nowhere else to be. #set_global:nightshade_suspected:true #set_global:accused_nightshade:true
-> back

=== leave ===
{
- left_before:
    Agent 0x47 'Nightshade': Mind the door. I'm not going anywhere.
- accused_nightshade:
    Agent 0x47 'Nightshade': Go on, then. Don't let me stop you.
- else:
    Agent 0x47 'Nightshade': Come back when you can prove something. I'll be right here. I always am.
}
~ left_before = true
#exit_conversation
-> back
