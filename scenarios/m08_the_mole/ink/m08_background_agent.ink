// Mission 8: The Mole - Off-Duty Agent (break room). The unreliable witness.
// Speaker: Off-Duty Agent
// PASS 2 (lesson 21): never reaches DONE; the exit returns to the hub so a
// re-talk opens on a choice rather than "(End of conversation)".
// PASS 3 (P7, R2-M4, R3-m7): he was behind the lab door all morning on D-2
// (0x3C on the door audit, IN 07:52). He saw someone at the bench at about
// 10:20-10:30: Nightshade was in from 10:15 and Vector from 10:24, so it could
// be either, and it was before the plan was opened at 10:38. No "propped"
// door, so the audit stays a complete record. A met guard stops the testimony
// replaying after a reload; the hub offers it only until he has told it.
VAR mole_identified = false
VAR met = false
// PASS 5 (alignment C2, J2): any accusation before the naming gets around.
VAR accused_vector = false
VAR accused_phantom = false
VAR accused_nightshade = false
// PASS 5 (puzzle chains C1, m6): caught picking a locker (lockpick_used_in_view,
// person-chat, once, before the naming). Synced scenario global; HaX's
// mapping turns it into the tip-off.
VAR locker_seen_picked = false
// m08 fixes v2 (item 1): he has warned the player off (the first catch). No cost.
VAR locker_warned = false
// Phase 4 dialogue C1 (D8-2): the m03/m07 quiet flag. Every return from inside
// the conversation and every exit comes through back, so the hub's re-entry
// line (the old return_visit) plays only on a re-talk: a reopen lands on hub.
VAR hub_quiet = false

=== start ===
{ met: -> hub }
~ met = true
Narrator: He lowers the magazine before you can ask.
-> testimony

=== testimony ===
Off-Duty Agent: You didn't hear it from me. Two days before Portland I was in here from before eight.
Off-Duty Agent: Went through to the lab for the stapler. Just gone twenty past ten, half past at the latest.
Off-Duty Agent: Someone at the bench at the far end. Had the build of the nerdy one, Vector. Or not. I wasn't looking.
Off-Duty Agent: And before you ask, I'm off-shift with no planning clearance. I couldn't open that share if I wanted to.
Off-Duty Agent: I'm sitting where I can see the door. You should too.
-> back

// PASS 5 (puzzle chains C1, m6): the catch. Sets met so a later talk opens
// on his return line; returns to the hub, so a reopen lands on a choice.
// m08 fixes v2 (item 1): a warning only. Nothing has happened yet for him to
// tell, so it sets locker_warned and no cost; a pick that then succeeds in
// front of him sets locker_seen_picked (HaX's item_unlocked mapping).
=== on_locker_picked ===
~ met = true
~ locker_warned = true
#set_global:locker_warned:true
Narrator: The magazine comes down.
Off-Duty Agent: Oi. That's not yours.
Off-Duty Agent: You don't pick a locker with me sat right here.
-> back

// m08 fixes v2 (locker review): the second catch, after the warning. Sets nothing
// that costs: the cost starts only when a pick then succeeds in front of him.
=== on_locker_picked_again ===
~ met = true
Off-Duty Agent: Last time I say it. Leave that lock alone.
-> back

=== back ===
~ hub_quiet = true
-> hub

=== hub ===
{ not hub_quiet:
    Off-Duty Agent: {&Still here. Still not reading this.|Back again. People will talk.}
}
~ hub_quiet = false
// m08 PX fix 1 (M1): offered only until he has told it. The opener plays it
// on the first talk, so the same choice straight after was a word-for-word replay.
// A player whose first talk was the locker catch still gets it here.
+ { not testimony } [What did you see that morning?]
    -> testimony
+ [Heard anything new?]
    { mole_identified:
        Off-Duty Agent: Only that the Director's had the interrogation suite cleared. Nobody's said for who. Nobody needs to.
    - else:
        { accused_vector or accused_phantom or accused_nightshade:
            Off-Duty Agent: Word is you've been calling people traitors to their faces. Whole floor's heard. If one of them is the mole, so has he.
        }
        // Phase 4 dialogue C1 (D8-7): the gossip he promised.
        { locker_seen_picked:
            Off-Duty Agent: Somebody's been at the lockers in here. I've told everyone I didn't see who. Very convincingly.
        }
        Off-Duty Agent: Phantom's stopped being charming. He was off the floor all that morning, two days before Portland, and nobody's said where.
        Off-Duty Agent: Nightshade's the same as ever.
    }
    -> back
+ [I'll leave you to it.]
    Off-Duty Agent: Mind the door.
    #exit_conversation
    -> back
