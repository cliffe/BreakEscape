INCLUDE m10_carryover_vars.ink
// m10 Full Disclosure: Imran Siddiqui, workshop floor (group C). NPC id imran
// (currentKnot workshop). MC §3.3. Knockable (HaX's mapping writes imran_outcome = ko).
// On the protected branch Gary speaks here as a second speaker. On the unprotected
// branch Imran follows Gary (m10_gary.ink writes imran_outcome) and says one line.

VAR imran_quiet = false   // skip the re-entry line once after an exit
VAR imran_board_said = false // dialogue R1 m8: the board line was said in follows_gary
VAR imran_heard = false   // he has listened (the argument is made)
VAR imran_costs = false   // HaX's cost line has been said
VAR imran_names_said = false // R2-m6: the bench-log line has been said once on a reopen

=== start ===
-> workshop

// Unprotected and quiet, with Gary on his feet: Imran defers to Gary.
=== workshop ===
{m02_completed and not m02_gary_protected and not m02_exposed_hospital and not gary_ko and gary_outcome != "ko":
    -> follows_gary
}
{imran_outcome == "":
    ~ imran_outcome = "avoided"
}
{imran_outcome == "talked_round" or imran_outcome == "taken_in" or imran_outcome == "card_cloned":
    -> imran_rest
}
{imran_heard:
    -> imran_decide
}
{
- m02_completed and m02_gary_protected:
    Imran Siddiqui: You weren't supposed to be here, Gary.
    Gary Whitlock: He read my emails. All of them.
    Imran Siddiqui: Gary landed on his feet. The rest of us got a reference and a box.
- m02_completed and m02_exposed_hospital:
    Imran Siddiqui: Gary landed on his feet. The rest of us got a reference and a box.
- m02_completed and imran_board_said:
    // Dialogue R1 m8: he has just said the board line at Gary's side.
    Imran Siddiqui: Gary's down, so it's me you're asking.
- m02_completed:
    Imran Siddiqui: I wrote to the board before the inquiry. Nobody answered. You'd have taken this job too.
- else:
    Imran Siddiqui: I run the bench here. My last firm's board ignored our safety report. You'd have taken this job too.
}
Imran Siddiqui: Read what's pinned over my bench. Then tell me which side's worse.
+ {casualty_sheet_read} [Someone corrected that sheet upwards, and he signed the old number.]
    // R5 m14: only the two picks where he explains the sheet set the flag that completes the casualty task.
    ~ imran_sheet_explained = true
    Imran Siddiqui: I saw the scribble. I thought it was somebody being clever.
    -> imran_margin
+ {not casualty_sheet_read} [I haven't read it yet. Tell me.]
    ~ imran_sheet_explained = true
    // R5 R2: this pick opens the sheet gates for Asante, Voltage and the Tesseract, so he says what those options name.
    Imran Siddiqui: Casualties. His own sums, in thousands. Someone corrected them upwards and initialled it A.A. He signed his old number anyway.
    Imran Siddiqui: I build casings. Somebody else decides what goes in them.
    -> imran_margin
+ [Whatever that sheet says, it's people. You'd be building it.]
    Imran Siddiqui: I build casings. Somebody else decides what goes in them.
    -> imran_margin

= imran_margin
Imran Siddiqui: There's something else written in the margin, on a strip. Not plain English. Somebody here didn't like his sums either.
~ imran_heard = true
-> imran_decide

// ---------------------------------------------------------------
// The decision. HaX says the cost first (MC §3.3).
// ---------------------------------------------------------------
=== imran_decide ===
{imran_outcome == "talked_round" or imran_outcome == "taken_in" or imran_outcome == "card_cloned":
    -> imran_rest
}
{imran_quiet:
    ~ imran_quiet = false
    -> imran_menu
}
{imran_costs:
    Imran Siddiqui: {&So? Am I going home or not?|Make your mind up. I'm on till six.}
    -> imran_menu
}
~ imran_costs = true
agent_0x99: His phone has his supplier's number on it. Let him go and it goes with him.
-> imran_menu

=== imran_menu ===
// Alignment R9 sweep, R12-m1: a reopen enters here; Gary's "stay at the bench" pick (card_cloned) settles him meanwhile.
{imran_outcome == "talked_round" or imran_outcome == "taken_in" or imran_outcome == "card_cloned":
    -> imran_rest
}
+ [Go home. Keep your phone.]
    ~ imran_outcome = "talked_round"
    #unlock_door:power_room
    Imran Siddiqui: Power room's open.
    Imran Siddiqui: A friend of mine's on the gallery shift. I'm sending her home.
    {m02_completed and m02_gary_protected:
        Gary Whitlock: Good. That's how I'd want it done.
    }
    ~ imran_quiet = true
    #exit_conversation
    -> imran_rest
+ [I'm taking you in.]
    ~ imran_outcome = "taken_in"
    -> imran_taken
+ [Give me a minute.]
    // F7 m1: the sheet he pointed at is the better thing to spend the minute on.
    {casualty_sheet_read or imran_sheet_explained:
        Imran Siddiqui: Don't take long. Somebody'll ask why I've stopped soldering.
    - else:
        Imran Siddiqui: Read the sheet over my bench first. Then decide. Somebody'll ask why I've stopped soldering.
    }
    ~ imran_quiet = true
    #exit_conversation
    -> imran_decide

=== imran_taken ===
{ghost_watch_on_route:
    #unlock_door:power_room
    Imran Siddiqui: They told me to keep my card on me tonight. So I'll open it myself. Happy?
- else:
    #clone_keycard:tg_power_room_card
    Imran Siddiqui: Card's on my belt. Take your copy.
}
Imran Siddiqui: Phone, statement, whatever you want. I'm not running in these shoes.
agent_0x99: A crate came in at the service door on Tuesday, signed for with one of our raid badges.
{m02_completed and m02_gary_protected:
    Gary Whitlock: I'd hoped you'd let him go. Never mind. #delivery: the last two words flatly
}
~ imran_quiet = true
#exit_conversation
-> imran_rest

// ---------------------------------------------------------------
// After the decision.
// ---------------------------------------------------------------
=== imran_rest ===
{imran_quiet:
    ~ imran_quiet = false
- else:
    {
    - imran_outcome == "talked_round":
        {not imran_names_said:
            ~ imran_names_said = true
            Imran Siddiqui: I'm going. Phone and all. Not everything off this bench goes to their supplier. Some goes to named people, and the bench log has the names.
        - else:
            Imran Siddiqui: I'm going. Phone and all. Don't look at me like that.
        }
    - imran_outcome == "taken_in":
        Imran Siddiqui: I've given you everything. Sit me somewhere warm.
    - else:
        Imran Siddiqui: You've got your copy. Leave me to my bench.
    }
}
+ [Look after yourself.]
    Imran Siddiqui: Somebody has to.
    ~ imran_quiet = true
    #exit_conversation
    -> imran_rest

// Unprotected branch: Gary decides, and Imran goes where Gary goes.
=== follows_gary ===
// Alignment R9-m4: a reopen enters here; once Gary is down, Imran has his own scene.
{gary_ko or gary_outcome == "ko":
    -> workshop
}
{imran_quiet:
    ~ imran_quiet = false
- else:
    {
    - gary_outcome == "talked_round":
        Imran Siddiqui: Gary's going. So am I. I've rung Farah.
    - gary_outcome == "left_in_place":
        Imran Siddiqui: Gary's staying, so I'm staying. You've had your copy of the card.
    - gary_outcome == "taken_in":
        Imran Siddiqui: If Gary's going in, so am I. Cuffs, then.
    - else:
        {not imran_board_said:
            ~ imran_board_said = true
            Imran Siddiqui: I wrote to the board before the inquiry. Nobody answered. You'd have taken this job too.
        }
        Imran Siddiqui: Ask Gary. I go where he goes.
    }
}
+ [All right.]
    Imran Siddiqui: Yeah. All right.
    ~ imran_quiet = true
    #exit_conversation
    -> follows_gary
