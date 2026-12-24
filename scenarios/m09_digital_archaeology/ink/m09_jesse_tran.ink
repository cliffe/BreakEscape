// ===========================================
// m09 Digital Archaeology: Jesse Tran, IT contractor (person-chat)
// Group B, B7. CONTRACT.md §3.5. Beat 2.6; MC §4.4.
// NPC id: jesse_tran, server closet. Entry knot: start.
// 29, Vietnamese-American, Seattle. Social Fabric's man on the staff (courier
// "J.T." in the letters). Fast, ironic, very online; treats the player as a
// tourist until the letters. US English.
// S3b: refusing him (Stop the wipe, or No deal) makes him hostile (#hostile:jesse_tran);
// the fight is the player's way through. His handler, if named, is D. Varga, "the Bozeman number"
// (S6 §6.3); Netherton's "His handler is being watched, and knows it." must
// stay true, so Tran's walk-out phone call goes to that number.
// Tran pushback: if his closet warning was shown and the player then pulls the
// uplink, his own mapping opens `pulled` and he attacks (no ink choice involved).
// ===========================================

// Scenario globals (CONTRACT §5.3).
VAR cage_bin = ""
VAR tran_outcome = "left"
VAR tran_alerted = false
VAR tran_hostile = false
VAR tran_asked_reels = false  // MI1: HaX reads it to skip her reels explanation
VAR tran_reels_told = false   // MI1: set by HaX; Tran skips what the reels are
VAR beta_uplink_cut = false   // Tran pushback: the Tomb Beta wipe is over, so "the wipe" here is the tape one

// Ink-local.
VAR tran_met = false
VAR tran_asked_record = false
VAR tran_asked_stop = false     // blind leg 2 f1: says plainly that only force stops him
VAR tran_read_letters = false   // dialogue R1 n5: the narrator beat plays once
VAR hub_quiet = false

=== start ===
{tran_met: -> hub}
// Puzzle chains R7 m2: tran_met is set after the opening, so a reload mid-opening replays it.
Jesse Tran: Paper. You people break into buildings at night for paper.
{tran_alerted:
    Jesse Tran: I already made a call, by the way. Somebody from Statewide is on his way, and he bills by the job.
}
~ tran_met = true
-> back

=== back ===
~ hub_quiet = true
-> hub

=== hub ===
{not hub_quiet:
    // Tran pushback: he has come at the player once (a Respawn calms him), so no banter.
    // Release play 24 Dec: nothing after the fight said that Punch stops the wipe, so he says it.
    // With the letters in hand he can still be talked down, so there he doesn't.
    {
    - tran_hostile and cage_bin == "letters":
        Jesse Tran: {&Back for round two?|What now?}
    - tran_hostile:
        Jesse Tran: {&Back for round two? The tape wipe runs till you knock me out.|What now?}
    - else:
        Jesse Tran: {&Still here? Bold.|What. I'm working.}
    }
}
~ hub_quiet = false
+ {not tran_asked_reels} [What are you wiping?]
    ~ tran_asked_reels = true
    // MI1 (PX m09 Tran reels echo): synced, so HaX doesn't explain the reels again.
    #set_global:tran_asked_reels:true
    // MI1 (PX m09 reels echo, other order): HaX already said what they are.
    {tran_reels_told:
        Jesse Tran: Just the reels.
    - else:
        Jesse Tran: Old recruiting interviews, on reels.
    }
    Jesse Tran: Peg wants them gone by the end of the run. Peg gets what Peg wants.
    -> back
+ {not tran_asked_record} [Somebody's going to want a record of this.]
    ~ tran_asked_record = true
    Jesse Tran: Derek wrote things down. Look how that went. I don't write things down.
    -> back
// The lever (MC §4.4): only with the letters, which name his courier run.
+ {cage_bin == "letters" and tran_outcome == "left"} [You can explain these to Social Fabric, or to me.]
    {not tran_read_letters:
        ~ tran_read_letters = true
        Narrator: He reads the courier line, J.T., and takes his hands off the keyboard.
    }
    Jesse Tran: Fine. I kill the wipe, I walk out that door, and nobody hears from me but one number.
    -> deal
// Blind leg 2 f1: no letters in hand means no talk route, so say what is left.
// Tran pushback: once the uplink is pulled the Tomb Beta wipe is over, so name the tape one.
+ {not tran_asked_stop and not (cage_bin == "letters" and tran_outcome == "left")} [Grab his arm. Stop the {beta_uplink_cut:tape }wipe.]
    ~ tran_asked_stop = true
    ~ tran_hostile = true
    #set_global:tran_hostile:true
    Jesse Tran: The console's locked to my session. Nobody stops it but me, and I'm not stopping.
    Narrator: He shoves the chair back and comes round the desk.
    #hostile:jesse_tran
    #exit_conversation
    -> DONE
+ {not tran_hostile} [Enjoy your night.]
    Jesse Tran: Living the dream.
    #exit_conversation
    -> back
+ {tran_hostile} [Leave him to it.]
    Jesse Tran: Yeah. Walk away.
    #exit_conversation
    -> back

// Tran pushback (PX R5 row 5 lift 1): opened by his own mapping when the player pulls
// the uplink after his warning, with him calm and still in the closet. The tag sits above
// the line (Dillard's order), so an Esc or a reload on the line still leaves him hostile.
// No #set_global:tran_hostile: the npc_hostile_state_changed row latches it once.
=== pulled ===
#hostile:jesse_tran
~ tran_met = true
Jesse Tran: Big mistake, tourist.
Narrator: He kicks the chair away and comes at you.
#exit_conversation
-> DONE

// His price is said before the player agrees.
=== deal ===
+ [Go.]
    #set_global:tran_outcome:talked
    Jesse Tran: The Bozeman number gets one call from me. After that I'm a guy who fixes printers.
    #exit_conversation
    -> back
+ [No deal.]
    ~ tran_hostile = true
    #set_global:tran_hostile:true
    Jesse Tran: Then we do this the hard way.
    Narrator: He stands and rolls his shoulders.
    #hostile:jesse_tran
    #exit_conversation
    -> DONE
