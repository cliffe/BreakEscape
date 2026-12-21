INCLUDE m10_carryover_vars.ink
// m10 Full Disclosure: Victoria Sterling in the gallery (group C). RP.
// NPC ids: victoria_gallery (recruited, or escaped without the threat),
// victoria_threat (escaped and m03_sterling_on_call_seen; her own copy).
// MC §3.5: two options per branch at most. HaX is jammed here; her warning
// came before the jam. The alarm, reinforcements and her exit are mappings.

VAR vic_quiet = false   // skip the re-entry line once after an exit
VAR vic_seen = false    // the opener has played
VAR vic_missed = false  // threat: a miss raised the pistol

=== start ===
{
- m03_victoria_fate == "recruited":
    -> recruited
- m03_victoria_fate == "escaped" and m03_sterling_on_call_seen:
    -> threat
- else:
    -> escaped
}

// ---------------------------------------------------------------
// Recruited: she offers to open the lock. She goes with whoever is winning.
// Unanswered is "refused" (the default), written on her first line.
// ---------------------------------------------------------------
=== recruited ===
{victoria_gallery == "":
    ~ victoria_gallery = "refused"
}
// Alignment R8-m1: no lock deal once the lock is open. Dialogue R1 m6: a first
// meeting after the lock gets one line about the offer the player walked past.
{outer_lock_open:
    {not vic_seen:
        ~ vic_seen = true
        {global_volt_rang_gallery:
            Victoria Sterling: Voltage rang up from the power room, so I knew you were coming.
        }
        Victoria Sterling: There you are. I could have opened that lock for you, or for them. Nobody asked me.
    }
    -> gallery_rest
}
{victoria_gallery == "confronted" or victoria_gallery == "trusted":
    -> gallery_rest
}
{vic_quiet:
    ~ vic_quiet = false
    -> recruited_menu
}
{vic_seen:
    Victoria Sterling: {&The lock's still shut. My offer isn't.|Still deciding whose side I'm on? So am I.}
    -> recruited_menu
}
~ vic_seen = true
{global_volt_rang_gallery:
    Victoria Sterling: Voltage rang up from the power room, so I knew you were coming.
}
Victoria Sterling: There you are. Zero Day sent me to collect at four, and here I am, standing at their door.
Victoria Sterling: I can open that lock for you. I can also open it for them. Nobody's told me yet which.
-> recruited_menu

=== recruited_menu ===
// Alignment R9-m1: a reopen enters here, not at recruited, so the lock test repeats.
{outer_lock_open:
    -> gallery_rest
}
+ [Zero Day sent you? Then their order has your name on it.]
    ~ victoria_gallery = "confronted"
    // Alignment R12-m3: the unlock rides the reply's first line, so a close or reload can't keep the outcome without the door.
    #unlock_door:core
    Victoria Sterling: Then you know I'm hedging. So is everyone. There. It's open.
    // Regression fix pass m-4: the order may already be dead at the console.
    {share_zero_day == "stopped":
        Victoria Sterling: And you've killed their order already, so this one's free. Remember that.
    - else:
        Victoria Sterling: And the order's withdrawn. Remember that I didn't have to.
    }
    ~ vic_quiet = true
    #exit_conversation
    -> gallery_rest
+ [Open it. I'm trusting you.{share_zero_day == "live" or share_zero_day == "traced": (Zero Day's share is still live.)}]
    ~ victoria_gallery = "trusted"
    {share_zero_day != "stopped":
        -> trusted_sells
    }
    #unlock_door:core
    Victoria Sterling: Their share's dead, so they've nothing left to pay me with. That makes me yours. Go on.
    ~ vic_quiet = true
    #exit_conversation
    -> gallery_rest
+ [Give me a minute.]
    Victoria Sterling: Take it. Zero Day won't wait for ever, and neither will I.
    ~ vic_quiet = true
    #exit_conversation
    -> recruited

// Trusted while Zero Day's share is live: she opens it and sells the raid,
// then goes back down the gallery stair, past the player.
=== trusted_sells ===
// Read the shares before the door opens: opening it sets a live share to "released" at once (proof C, 19 Dec).
~ temp share_going = share_zero_day == "live" or share_zero_day == "traced" or share_resale == "live"
#unlock_door:core
Victoria Sterling: There's your door. I'm sorry. Zero Day still pays, and you don't.
{share_going:
    Victoria Sterling: Their share went out when that opened.
}
Victoria Sterling: I'll see myself down the stair. Don't follow me. You've somewhere better to be.
~ victoria_sold = true
#set_global:victoria_sold:true
~ vic_quiet = true
#exit_conversation
-> gallery_rest

// ---------------------------------------------------------------
// Escaped, without the threat: her trade.
// ---------------------------------------------------------------
=== escaped ===
{victoria_gallery == "":
    ~ victoria_gallery = "avoided"
}
{victoria_gallery == "walked" or victoria_gallery == "arrested_here":
    -> gallery_rest
}
{vic_quiet:
    ~ vic_quiet = false
    -> escaped_menu
}
{vic_seen:
    Victoria Sterling: {&The offer stands. It won't for long.|Go, or cuffs. It's not a hard question.}
    -> escaped_menu
}
~ vic_seen = true
{global_volt_rang_gallery:
    Victoria Sterling: Voltage rang up from the power room, so I knew you were coming.
}
Victoria Sterling: You. St. Catherine's was a proof of concept. This is the rest.
// Dialogue R1 m1: after four the lock is open and the order has gone (or was stopped), so she sells only her absence.
{
- outer_lock_open:
    Victoria Sterling: You've opened that lock without me. All I can sell you now is my absence.
    Victoria Sterling: Or cuff me to that rail. Your choice.
- share_zero_day == "stopped":
    Victoria Sterling: Zero Day's share is dead already, so all I can sell you is a name. Which of them carries the code card.
    Victoria Sterling: Or cuff me to that rail, and find the card yourself.
- else:
    // PX-M4 (b): what her walking out does to the head start, said when the choice is made.
    Victoria Sterling: I walk out, and I call Zero Day off their buy at four. Their share dies with the order.
    Victoria Sterling: I'll tell you who has the code card, too. Or cuff me to that rail and find it yourself.
}
-> escaped_menu

=== escaped_menu ===
+ [Go.]
    ~ victoria_gallery = "walked"
    ~ lock_guard_known = true
    {not outer_lock_open:
        Victoria Sterling: The big one at the lock end. Fonoti. He carries the code card.
    }
    Victoria Sterling: Goodbye. I don't expect we'll do this again.
    ~ vic_quiet = true
    #exit_conversation
    -> gallery_rest
+ [You're under arrest.]
    ~ victoria_gallery = "arrested_here"
    Victoria Sterling: Of course I am. I won't make you chase me down a stair. #delivery: almost amused after the first sentence
    ~ vic_quiet = true
    #exit_conversation
    -> gallery_rest

// ---------------------------------------------------------------
// Escaped, with the m03 threat: her own copy, a pistol held low.
// The talk-down uses her own words; a miss leaves only the knock-out.
// ---------------------------------------------------------------
=== threat ===
{victoria_gallery == "":
    ~ victoria_gallery = "avoided"
}
{victoria_gallery == "talked_down":
    -> gallery_rest
}
{vic_missed:
    -> threat_missed
}
{vic_quiet:
    ~ vic_quiet = false
    -> threat_menu
}
{vic_seen:
    Victoria Sterling: {&Still here. So is this.|Make up your mind. My hand's getting tired.}
    -> threat_menu
}
~ vic_seen = true
Narrator: Victoria Sterling waits on the walkway, a pistol held low against her coat.
{global_volt_rang_gallery:
    Victoria Sterling: Voltage rang up from the power room, so I knew you were coming.
}
Victoria Sterling: My associates offered to deal with you. I said I'd do it myself. I still might.
Victoria Sterling: If I walk out of here, I walk out owing nobody. Including you.
-> threat_menu

=== threat_menu ===
+ [You said you'd do it yourself. You haven't yet.]
    ~ victoria_gallery = "talked_down"
    Victoria Sterling: No. I haven't.
    // Dialogue R1 m2: no order left to take after four, or once it was stopped.
    {outer_lock_open or share_zero_day == "stopped":
        Victoria Sterling: Then I'll owe you one, which I hate. Don't watch me leave.
    - else:
        Victoria Sterling: Then I'll owe you one, which I hate. Zero Day's order goes with me. Don't watch me leave.
    }
    ~ vic_quiet = true
    #exit_conversation
    -> gallery_rest
+ [You don't want to do this, Victoria.]
    ~ vic_missed = true
    Victoria Sterling: Don't analyse me.
    // R4-m24: she moves first, so the fight reads as her act.
    #hostile:victoria_threat
    Narrator: She brings the pistol up.
    ~ vic_quiet = true
    #exit_conversation
    -> threat_missed

// After a miss: the pistol is up, and only the knock-out is left.
=== threat_missed ===
{vic_quiet:
    ~ vic_quiet = false
- else:
    // Alignment R10-m4: a fresh entry re-arms her (a Restart after the player is knocked out calms hostiles; a reload keeps them).
    #hostile:victoria_threat
    Victoria Sterling: We're past talking.
}
+ [(Back off.)]
    ~ vic_quiet = true
    #exit_conversation
    -> threat_missed

// ---------------------------------------------------------------
// After her decision: one line by outcome.
// ---------------------------------------------------------------
=== gallery_rest ===
{vic_quiet:
    ~ vic_quiet = false
- else:
    {
    - victoria_gallery == "confronted":
        Victoria Sterling: You've seen what I'd have done. Go in before I think about it again.
    - victoria_gallery == "trusted":
        Victoria Sterling: Go on. It's open, and I'm still on your side.
    - victoria_gallery == "arrested_here":
        Victoria Sterling: I'll be here. The rail and I are getting acquainted.
    - victoria_gallery == "refused":
        Victoria Sterling: You found your own way in. I'll remember that.
    - else:
        Victoria Sterling: I'm leaving. That was the deal.
    }
}
+ [Goodbye, Victoria.]
    Victoria Sterling: Goodbye.
    ~ vic_quiet = true
    #exit_conversation
    -> gallery_rest
