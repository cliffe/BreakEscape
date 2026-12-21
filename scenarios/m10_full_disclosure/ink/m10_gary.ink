INCLUDE m10_carryover_vars.ink
// m10 Full Disclosure: Gary Whitlock, workshop floor (group C).
// NPC ids: gary_consultant (currentKnot consultant; protected in m02),
// gary_tech (currentKnot tech; unprotected and quiet). MC §3.3.
// On the unprotected branch Gary's pick also writes Imran's matching outcome.

VAR gary_quiet = false       // skip the re-entry line once after an exit
VAR gary_c_seen = false      // consultant: the opener has played
VAR gary_t_stage = 0         // tech: the beat reached (0, 1, 2, 3 = listened)
VAR gary_t_dismissed = false // tech: a dismissive pick closed the talk
VAR gary_t_costs = false     // tech: HaX's cost line before the menu has been said

=== start ===
{m02_completed and m02_gary_protected:
    -> consultant
}
-> tech

// ---------------------------------------------------------------
// Protected: at the door, grateful and awkward. Points the player at Imran.
// ---------------------------------------------------------------
=== consultant ===
{gary_c_seen:
    -> consultant_rest
}
Gary Whitlock: You saved my career. Director of Cyber Security now. Consultant for SAFETYNET tonight, apparently.
Gary Whitlock: That casing on the rack. I had one of those behind my server cabinet at St. Catherine's. Nobody ever inventoried it.
+ [Same supplier, then.]
    Gary Whitlock: Same bench, by the look of it. Small world, and most of it on fire.
    -> consultant_imran
+ [What are you doing down here?]
    Gary Whitlock: Netherton wanted someone who knew the kit. I didn't think he meant this kit.
    -> consultant_imran

= consultant_imran
// Alignment R10-m3: seen only once the pointer to Imran has played (Esc at the first choice replays the opener).
~ gary_c_seen = true
// Playtest R1 m-3: not "talk to him first" over a knocked-out Imran.
{
- imran_outcome == "ko":
    Gary Whitlock: That's Imran on the floor at the far bench. I trained him.
// Dialogue R3 m3: a cloned card settles him; nothing left to talk him round to.
- imran_outcome == "card_cloned":
    Gary Whitlock: That's Imran at the far bench. I trained him.
- else:
    Gary Whitlock: That's Imran at the far bench. I trained him. Talk him round or take him in, but talk to him first.
}
~ gary_quiet = true
-> consultant_rest

=== consultant_rest ===
{gary_quiet:
    ~ gary_quiet = false
- else:
    {
    - imran_outcome == "talked_round":
        Gary Whitlock: He's going home. Thank you. I mean it.
    - imran_outcome == "taken_in":
        Gary Whitlock: He'll be all right. Probably. I was.
    - imran_outcome == "ko":
        Gary Whitlock: You put him on the floor. He's breathing, at least.
    - else:
        Gary Whitlock: He's at the far bench. Go on.
    }
}
+ [I'll see you upstairs.]
    // Dialogue R3 n3: no joke over a knocked-out Imran.
    {imran_outcome == "ko":
        Gary Whitlock: I'll be with him.
    - else:
        Gary Whitlock: I'll be the one with the lanyard.
    }
    ~ gary_quiet = true
    #exit_conversation
    -> consultant_rest

// ---------------------------------------------------------------
// Unprotected and quiet: three short beats. Listening is the argument;
// a dismissive pick ends it without a fight.
// ---------------------------------------------------------------
=== tech ===
{gary_outcome == "":
    ~ gary_outcome = "avoided"
}
{imran_outcome == "":
    ~ imran_outcome = "avoided"
}
{gary_outcome == "talked_round" or gary_outcome == "left_in_place" or gary_outcome == "taken_in":
    -> tech_rest
}
{
- gary_t_dismissed or gary_t_stage >= 3:
    -> tech_decide
- gary_t_stage == 2:
    -> tech_2
- else:
    -> tech_1
}

=== tech_1 ===
~ gary_t_stage = 1
{m02_completed:
    agent_0x99: At St. Catherine's I asked you not to be the fifth person to treat him as an overhead. He's had a few more since.
- else:
    agent_0x99: Gary Whitlock. He ran a hospital's IT, and people have treated him as an overhead for years. Don't.
}
Gary Whitlock: Seven warnings, nobody listened. You're listening now?
+ [I'm listening.]
    -> tech_2
+ [Spare me the speech.]
    -> tech_dismissed

=== tech_2 ===
~ gary_t_stage = 2
Gary Whitlock: They sacked IT after the inquiry and kept the board. A week later a man rang offering a bench and cash in hand.
+ [And you took it.]
    Gary Whitlock: I took it. The rent doesn't care whose side you're on.
    -> tech_3
+ [They should have kept you.]
    Gary Whitlock: Should have. Didn't. I've got that in writing as well.
    -> tech_3
+ [Spare me the speech.]
    -> tech_dismissed

=== tech_3 ===
~ gary_t_stage = 3
Gary Whitlock: Three weeks I've been here. I've not shipped a thing. Call it a work-to-rule.
-> tech_decide

=== tech_dismissed ===
~ gary_t_dismissed = true
Gary Whitlock: Then you're the board. Three weeks here and I've not shipped a thing, not that you'd care. Card's on my belt.
-> tech_decide

// The decision. Talking him round needs the talk; the dismissive pick removes it.
=== tech_decide ===
{gary_outcome == "talked_round" or gary_outcome == "left_in_place" or gary_outcome == "taken_in":
    -> tech_rest
}
{gary_quiet:
    ~ gary_quiet = false
    -> tech_menu
}
{gary_t_costs:
    Gary Whitlock: {&Well? I've a bench to not ship from.|Still here. Still not shipping.}
    -> tech_menu
}
~ gary_t_costs = true
agent_0x99: A man on their bench who ships nothing is worth something to us.
-> tech_menu

=== tech_menu ===
+ {gary_t_stage >= 3 and not gary_t_dismissed} [Walk out with us. Tell the inquiry what you saw here.]
    ~ gary_outcome = "talked_round"
    #unlock_door:power_room
    // Alignment R8-m2: a knocked-out Imran keeps his "ko".
    { imran_outcome != "ko":
        ~ imran_outcome = "talked_round"
        Gary Whitlock: Right. Power room's open. Imran, coat. We're going.
        Imran Siddiqui: I'm ringing Farah first. She's on the gallery till six.
    - else:
        Gary Whitlock: Right. Power room's open. I'll get Imran to the medics first.
    }
    ~ gary_quiet = true
    #exit_conversation
    -> tech_rest
+ [Stay where you are. I'll take a copy of your card.]
    ~ gary_outcome = "left_in_place"
    { imran_outcome != "ko":
        ~ imran_outcome = "card_cloned"
    }
    #clone_keycard:tg_power_room_card
    Gary Whitlock: Go on, then. {not gary_t_dismissed:It's on my belt.}
    ~ gary_quiet = true
    #exit_conversation
    -> tech_rest
+ [You're coming in, Gary.]
    ~ gary_outcome = "taken_in"
    { imran_outcome != "ko":
        ~ imran_outcome = "taken_in"
    }
    #clone_keycard:tg_power_room_card
    Gary Whitlock: Then write it down. I'll sign whatever you put in front of me.
    ~ gary_quiet = true
    #exit_conversation
    -> tech_rest
+ [Give me a minute.]
    Gary Whitlock: Take two. Nobody here's counting.
    ~ gary_quiet = true
    #exit_conversation
    -> tech_decide

=== tech_rest ===
{gary_quiet:
    ~ gary_quiet = false
- else:
    {
    - gary_outcome == "talked_round":
        Gary Whitlock: Coat's on. Lead the way.
    - gary_outcome == "left_in_place":
        Gary Whitlock: Still at the bench. Tell your Director.
    - else:
        Gary Whitlock: I'll wait for your escort. I'm not going to run.
    }
}
+ [See you on the other side.]
    Gary Whitlock: I'll hold you to that.
    ~ gary_quiet = true
    #exit_conversation
    -> tech_rest
