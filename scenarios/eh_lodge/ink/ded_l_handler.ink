// Eldritch Hacker lodge, "Members' Night" (EH_LODGE_PLAN rev 8.1, §2.3, §6.1, §6.2, §8, §10.1; LODGE_FIX_PLAN rev 3 P1-P4, P6-P8).
// The handler, a phone contact in the player's phone. Deep, slow, dry and deadpan (d12): a man in his
// fifties whom nothing uncanny impresses. No speaker prefix on a phone contact's lines; each at most 25 words.
// An opening-room NPC for DL8: he grants no fact and gives no code.
// - brief_call: the call that rings on load (timedConversation, untilAnswered, callback on a miss). Seven lines,
//   one fact each (P1 part 2): the hook first (a callback or a slow answer prefixes it, it adds no line), who you
//   are, the five and the case board, how to name, the tide, the gauge's three warnings (CULT_PENALTY §5, DAGON §2.9 C10),
//   and the board's marks are only notes. The joke is
//   the "Go on." reply (LODGE_WAVE1_R1 m3). Ends #exit_conversation then -> DONE; never reaches the hub.
// - start: the same brief as texts, for a player who opens the thread before answering; both set
//   eh_briefing_done (the tide bar's showWhen and drift start) by tag and by ~.
// - hub: a status line on each change of who has a verdict, with no count (budget rule 2), then the
//   choices (the notes reminder lives in the brief and strings.notesHow, FREEZE_R1 m3), the safe one first, then the sigil and the close (F-028). "Where do I start?" is the nudge; it says
//   how to look, never who is ready (P2). "How does the kit work?" re-asks every tool line. "I want to name
//   someone." reports (a confirm per member, "Not yet" first).
// - sigil: offered once the sigil cell is held and Harriet has no verdict (§8.3). BOARD_HINT_R1 A4: the knot no
//   longer names her before a call (the file leak d15=b accepted is unchanged); the confirms still name her.
// - wrong_call_look (ICON_BOARD_PLAN §3, C8): the plain reading retired, since the board's key is the plain reading.
//   After the first wrong name or vouch for a cultist (lodge_hint_offered, a client global the scenario's
//   eventMappings set) the handler sends one timed text on how to look (the text itself, no knot: a knot named by a
//   timed text runs only when its notification is clicked, so a knot line never reached a player who just opened the phone). It names no one.
// - close_check: "I'm ready to go below." shows whenever the case is open (F-033); with no call made and the
//   rite mark not passed it answers one line; else warned, the stay option first ("One moment" when everyone has a
//   verdict, "Name someone first" past the rite, else "Not yet"; no deadline, LODGE_RECKLESS_FIX_R1 M2);
//   #verdict_close last on its line.
// - Reports and the sigil calls: one named beat per call on deduction_outcome_<s> (R1 M5). The else branch has a short line of its own, not silence:
//   ink reads ahead past a tagged line, so a silent else would be passed before the #verdict answer lands (the
//   beat never showed, LODGE_PERSONA_CAREFUL_2); text in the else makes ink re-read the branch on the next step.
//   The warning is true of the circle only (F-045): an innocent left alone is a fair call, and it says so.
// - Tool knots (tool_*) and circle_warned are also entry knots for eventMappings on this phone
//   (L4 wiring: lodge_taught_<topic>, lodge_vestry_print, eh_circle_warned); each reads deduction_closed first.
// Verdicts reach the chat on reopen, so the report sets a local named_<s> with ~ as well.
VAR deduction_closed = false
VAR deduction_right = 0
VAR deduction_wrong_calls = 0
VAR deduction_missed = 0
VAR doom_threshold_rite = false
VAR eh_briefing_done = false
VAR eh_sea_door_known = false
VAR se_intel_lodge_quayle_have_2 = false
VAR deduction_verdict_ded_l_quayle = ""
VAR deduction_verdict_ded_l_menon = ""
VAR deduction_verdict_ded_l_oduya = ""
VAR deduction_verdict_ded_l_wrona = ""
VAR deduction_verdict_ded_l_hargreaves = ""
VAR deduction_outcome_ded_l_quayle = ""
VAR deduction_outcome_ded_l_menon = ""
VAR deduction_outcome_ded_l_oduya = ""
VAR deduction_outcome_ded_l_wrona = ""
VAR deduction_outcome_ded_l_hargreaves = ""
VAR deduction_favour_ded_l_quayle = false
VAR deduction_favour_ded_l_menon = false
VAR deduction_favour_ded_l_oduya = false
VAR deduction_favour_ded_l_wrona = false
VAR deduction_favour_ded_l_hargreaves = false
VAR named_quayle = false
VAR named_menon = false
VAR named_oduya = false
VAR named_wrona = false
VAR named_hargreaves = false
VAR sigil_watch = false
VAR last_unnamed = -1
VAR wrong_said = false
VAR rite_said = false
// Synced scenario global (client-owned): set on the first wrong name or vouch for a cultist (BOARD_HINT_R1 M1)
VAR lodge_hint_offered = false
// Written by the engine on every call (README_ink_best_practices "How the call came about")
VAR call_answer_seconds = 0
VAR call_is_callback = false

=== function unnamed_count ===
~ temp n = 0
{ deduction_verdict_ded_l_quayle == "" and not named_quayle:
    ~ n = n + 1
}
{ deduction_verdict_ded_l_menon == "" and not named_menon:
    ~ n = n + 1
}
{ deduction_verdict_ded_l_oduya == "" and not named_oduya:
    ~ n = n + 1
}
{ deduction_verdict_ded_l_wrona == "" and not named_wrona:
    ~ n = n + 1
}
{ deduction_verdict_ded_l_hargreaves == "" and not named_hargreaves:
    ~ n = n + 1
}
~ return n

=== function calls_made ===
~ return deduction_right > 0 or deduction_wrong_calls > 0 or deduction_missed > 0 or named_quayle or named_menon or named_oduya or named_wrona or named_hargreaves

=== brief_call ===
// lint: call-knot
{
- call_is_callback: You called back. Good. The tide bell rang at nine-thirteen, and my sensor saw the vestry door open.
- call_answer_seconds > 10: Took your sweet time. The tide bell didn't. It rang at nine-thirteen, and my sensor saw the vestry door open.
- else: The tide bell rang at nine-thirteen. The same minute, my sensor saw the vestry door open.
}
+ [Who opened it?]
    That's what you're for.
+ [Go on.]
    Cultists, a sea god and a bar. I've had worse evenings.
- As far as the lodge knows, you're a hopeful new member.
Five members are under suspicion. Once you're inside, the case board on the foyer wall lists the signs of a cultist.
To name someone, say it to their face, or report them to me. Nothing else counts.
The tide's coming in slowly on its own. At high water the rite calls up Dagon. Every wrong name brings the tide in fast. #delivery: slow, dry
Three warnings on your tide gauge. The wave: Dagon wakes stronger. The eye: robes on the stair. The skull: the rite's begun.
~ eh_briefing_done = true
// The brief has said the count and the notes line: the hub's status line waits for a change (R2-m5).
~ last_unnamed = 5
Take the quay steps to the chapel door; it shuts behind you. Start at the board inside. Marks are only notes. #set_global:eh_briefing_done:true
#exit_conversation
-> DONE

=== start ===
{ deduction_closed:
    -> after_close
}
{ eh_briefing_done:
    -> hub
}
The tide bell rang at 21:13. The same minute, my sensor saw the vestry door open. #set_global:eh_briefing_done:true
As far as the lodge knows, you're a hopeful new member.
Five members are under suspicion. Once you're inside, the case board on the foyer wall lists the signs of a cultist.
To name someone, say it to their face, or report them to me. Nothing else counts.
The tide's coming in slowly on its own. At high water the rite calls up Dagon. Every wrong name brings the tide in fast.
Three warnings on your tide gauge. The wave: Dagon wakes stronger. The eye: robes on the stair. The skull: the rite's begun.
~ eh_briefing_done = true
// The brief has said the count and the notes line: the hub's status line waits for a change (R2-m5).
~ last_unnamed = 5
Take the quay steps to the chapel door; it shuts behind you. Start at the board inside. Marks are only notes. #set_global:eh_briefing_done:true
-> hub

=== hub ===
{ deduction_closed:
    -> after_close
}
// The status line prints once per change of the count, so it does not stack in the thread (L3 R1 m10).
{ unnamed_count() != last_unnamed:
    ~ last_unnamed = unnamed_count()
    { last_unnamed:
    - 0: Every member has a verdict. Whatever's waiting below is waiting on you now.
    - 5: Nobody's named yet.
    - else: Some faces on the board still have no verdict.
    }
}
// The rite mark (LODGE_RECKLESS_FIX_R1 M2): said once, no deadline. Past the cap the tide can't rise.
{ doom_threshold_rite and not rite_said:
    ~ rite_said = true
    { unnamed_count() > 0:
        The rite's begun, and the water's as high as it goes. Name anyone you still mean to, then go below.
    - else:
        The rite's begun. Every member has a verdict, so nothing up here can change now. Go below when you're ready.
    }
}
// The favour warning moved into the suspects' favour asks (lodge_favour_warned), so it lands before any favour.
-> choices

= choices
+ [Nothing for now.] -> hub_wait
+ {not deduction_closed and se_intel_lodge_quayle_have_2 and deduction_verdict_ded_l_quayle == "" and not named_quayle} [About the sigil.] -> sigil
+ {not deduction_closed} [I'm ready to go below.] -> close_check
+ {not deduction_closed} [Where do I start?] -> tips
+ {not deduction_closed and not (tool_bags_text and tool_devices_text and tool_raffle_text and tool_vestry_text and tool_office_text)} [How does the kit work?] -> kit_menu
+ {not deduction_closed and unnamed_count() > 0} [I want to name someone.] -> name_menu

=== hub_wait ===
{&Fine. I'll be here. Not panicking.|Fine. I'll be in the van with a thermos of coffee.|Go ahead. I'll read the tide tables. They're gripping.} #exit_conversation
-> hub

=== tips ===
// Follows progress (dialog R1 E4): the tips run in order, but once a call is made or the rite mark has passed, the
// opening "start by talking" tip is stale, so it drops talk but keeps forum, then the key, then the favours. The last tip is the favours tip; on repeat reads it folds to a one-liner that restates the favour rule.
{ calls_made() or doom_threshold_rite:
    { not forum: -> forum }
    { not key: -> key }
    { calls_made() and not deduced: -> deduced }
    -> favours
}
{ not talk: -> talk }
{ not forum: -> forum }
{ not key: -> key }
-> favours

= talk
Start by talking. Ask members about themselves first. Once they're chatting, they'll tell you about each other.
-> hub.choices

= forum
The catalogue PC in the library has the forum. Who posts, and under what name.
Kwame and Gwen see everything. Bartenders and stewards always do.
Ask people to show you things. What you see counts. What they claim doesn't.
-> hub.choices

= key
Bags, phones and the secretary's office hold the rest. Each takes a little work.
Read the key on the board closely. Most of its lines want two signs, and half a line proves nothing.
-> hub.choices

= deduced
Half a line proves nothing, unless everyone else's tiles leave its missing sign nowhere else. Name that person then: it's stamped Deduced.
-> hub.choices

= favours
{ favours > 1:
    You've had all my wisdom. Favors only for the cleared. The rest is on your board, and in their pockets.
    -> hub.choices
}
Members will ask favors. A favor earns you a tip or a tool, never an answer about them.
Don't do one for anyone you haven't cleared. Help one of the circle, and you've helped the rite.
Hold each of them up against the key. That's all my wisdom.
-> hub.choices

=== kit_menu ===
+ [That's enough for now.] -> hub.choices
+ {not tool_bags_text} [Bags.] -> tool_bags_text
+ {not tool_devices_text} [Phones and computers.] -> tool_devices_text
+ {not tool_raffle_text} [The raffle cards.] -> tool_raffle_text
+ {not tool_vestry_text} [The vestry reader.] -> tool_vestry_text
+ {not tool_office_text} [The secretary's office.] -> tool_office_text

=== kit_after ===
{ tool_bags_text and tool_devices_text and tool_raffle_text and tool_vestry_text and tool_office_text:
    That's the whole kit.
    -> hub.choices
}
-> kit_menu

=== tool_bags ===
{ deduction_closed:
    -> after_close
}
-> tool_bags_text

=== tool_bags_text ===
Luggage locks. Your picks will do, but not with the owner sitting right there.
Leave something of theirs well inside their room, not in a doorway, and step back.
They'll walk off to put it away. While they're gone, the bag is yours.
Gwen and Kwame keep the lost and found if you need another go. Or put Kwame's fridge food near them for a quick minute.
-> kit_after

=== tool_devices ===
{ deduction_closed:
    -> after_close
}
-> tool_devices_text

=== tool_devices_text ===
Phones want a PIN, and people use dates: a birthday, an anniversary, a day that matters to them.
Some members post their dates on Tidings, on the library catalogue PC.
The print kit shows which keys get pressed.
For a machine, your keylogger clips behind the keyboard while the owner's away, and catches the password when they come back.
-> kit_after

=== tool_raffle ===
{ deduction_closed:
    -> after_close
}
-> tool_raffle_text

=== tool_raffle_text ===
A raffle card with a code on it. Leave one well inside a member's room, not in a doorway.
They'll take it to the drum, scan it and sign in. Your capture log does the rest.
-> kit_after

=== tool_vestry ===
{ deduction_closed:
    -> after_close
}
-> tool_vestry_text

=== tool_vestry_text ===
The vestry reader wants a print. Your kit lifts one from a glass or a cup. Somebody enrolled has to have touched it.
-> kit_after

=== tool_office ===
{ deduction_closed:
    -> after_close
}
-> tool_office_text

=== tool_office_text ===
The office takes a staff card, and there's a spare in the key safe. Siobhan set its code.
People do tell callers things. Contractors leave their names on everything. Try the notice board.
-> kit_after

=== circle_warned ===
{ deduction_closed:
    -> after_close
}
// The ping says "They know someone's asking", and the tamper toast says what moved. This line adds the
// one thing left: the board keeps what the player wrote (FREEZE_R1 M1: one line for both branches;
// wrong_said is kept as a var but no longer read here).
Whatever they moved, your board still has. Watch yourself.
-> hub.choices

=== name_menu ===
Who?
+ [Nobody, yet.] -> name_not_yet
+ {deduction_verdict_ded_l_quayle == "" and not named_quayle} [Prof. Harriet Quayle.] -> report_quayle
+ {deduction_verdict_ded_l_menon == "" and not named_menon} [Ravi Menon.] -> report_menon
+ {deduction_verdict_ded_l_oduya == "" and not named_oduya} [Delphine Oduya.] -> report_oduya
+ {deduction_verdict_ded_l_wrona == "" and not named_wrona} [Tomasz Wrona.] -> report_wrona
+ {deduction_verdict_ded_l_hargreaves == "" and not named_hargreaves} [Mei Lin Hargreaves.] -> report_hargreaves

=== name_not_yet ===
Sensible. The circle isn't going anywhere. Well. It is, but slowly.
-> hub.choices

=== report_quayle ===
Report Prof. Harriet Quayle as a cultist? I'll act on it.
+ [Not yet.] -> name_not_yet
+ [Report her.]
    ~ named_quayle = true
    Done. Someone will be paying a visit to her. #verdict:report:ded_l_quayle
    { deduction_outcome_ded_l_quayle:
    - "right_guilty": That's one of them: Harriet Quayle. One fewer voice at the rite.
    - "wrong_guilty":
        ~ wrong_said = true
        { doom_threshold_rite:
            That's a wrong one. Harriet Quayle was never theirs, and she'll hear it was you. The tide was already at the top.
        - else:
            That's a wrong one. Harriet Quayle was never theirs, and she'll hear it was you. Watch the tide.
        }
        { deduction_wrong_calls + deduction_missed == 1:
            Getting every call right is off the table now. The rest still count.
        }
    - else:
        Noted. We'll see how it lands.
    }
    -> hub.choices

=== report_menon ===
Report Ravi Menon as a cultist? I'll act on it.
+ [Not yet.] -> name_not_yet
+ [Report him.]
    ~ named_menon = true
    Done. Someone will be paying a visit to him. #verdict:report:ded_l_menon
    { deduction_outcome_ded_l_menon:
    - "right_guilty": That's one of them: Ravi Menon. One fewer voice at the rite.
    - "wrong_guilty":
        ~ wrong_said = true
        { doom_threshold_rite:
            That's a wrong one. Ravi Menon was never theirs, and he'll hear it was you. The tide was already at the top.
        - else:
            That's a wrong one. Ravi Menon was never theirs, and he'll hear it was you. Watch the tide.
        }
        { deduction_wrong_calls + deduction_missed == 1:
            Getting every call right is off the table now. The rest still count.
        }
    - else:
        Noted. We'll see how it lands.
    }
    -> hub.choices

=== report_oduya ===
Report Delphine Oduya as a cultist? I'll act on it.
+ [Not yet.] -> name_not_yet
+ [Report her.]
    ~ named_oduya = true
    Done. Someone will be paying a visit to her. #verdict:report:ded_l_oduya
    { deduction_outcome_ded_l_oduya:
    - "right_guilty": That's one of them: Delphine Oduya. One fewer voice at the rite.
    - "wrong_guilty":
        ~ wrong_said = true
        { doom_threshold_rite:
            That's a wrong one. Delphine Oduya was never theirs, and she'll hear it was you. The tide was already at the top.
        - else:
            That's a wrong one. Delphine Oduya was never theirs, and she'll hear it was you. Watch the tide.
        }
        { deduction_wrong_calls + deduction_missed == 1:
            Getting every call right is off the table now. The rest still count.
        }
    - else:
        Noted. We'll see how it lands.
    }
    -> hub.choices

=== report_wrona ===
Report Tomasz Wrona as a cultist? I'll act on it.
+ [Not yet.] -> name_not_yet
+ [Report him.]
    ~ named_wrona = true
    Done. Someone will be paying a visit to him. #verdict:report:ded_l_wrona
    { deduction_outcome_ded_l_wrona:
    - "right_guilty": That's one of them: Tomasz Wrona. One fewer voice at the rite.
    - "wrong_guilty":
        ~ wrong_said = true
        { doom_threshold_rite:
            That's a wrong one. Tomasz Wrona was never theirs, and he'll hear it was you. The tide was already at the top.
        - else:
            That's a wrong one. Tomasz Wrona was never theirs, and he'll hear it was you. Watch the tide.
        }
        { deduction_wrong_calls + deduction_missed == 1:
            Getting every call right is off the table now. The rest still count.
        }
    - else:
        Noted. We'll see how it lands.
    }
    -> hub.choices

=== report_hargreaves ===
Report Mei Lin Hargreaves as a cultist? I'll act on it.
+ [Not yet.] -> name_not_yet
+ [Report her.]
    ~ named_hargreaves = true
    Done. Someone will be paying a visit to her. #verdict:report:ded_l_hargreaves
    { deduction_outcome_ded_l_hargreaves:
    - "right_guilty": That's one of them: Mei Lin Hargreaves. One fewer voice at the rite.
    - "wrong_guilty":
        ~ wrong_said = true
        { doom_threshold_rite:
            That's a wrong one. Mei Lin Hargreaves was never theirs, and she'll hear it was you. The tide was already at the top.
        - else:
            That's a wrong one. Mei Lin Hargreaves was never theirs, and she'll hear it was you. Watch the tide.
        }
        { deduction_wrong_calls + deduction_missed == 1:
            Getting every call right is off the table now. The rest still count.
        }
    - else:
        Noted. We'll see how it lands.
    }
    -> hub.choices

=== sigil ===
{ deduction_closed:
    -> after_close
}
// The board reads the sigil, not the handler (dialog R1 B2). Coming back after "Leave it and watch" skips the intro (B3).
{ sigil_watch:
    Still watching it, or ready to act?
- else:
    A Drowned Star in a members' lodge. That's Dagon's seal. Check it against the board, then tell me what you want done.
}
-> sigil_choice

=== sigil_choice ===
+ [Leave it and watch.]
    ~ sigil_watch = true
    Watching, then. Name her yourself when you're sure.
    -> hub.choices
+ [Confront her with it.] -> sigil_confront
+ [Have it taken off her before the rite.] -> sigil_take

=== sigil_confront ===
Have it put to her, in your name? It can't be taken back.
+ [Not yet.] -> sigil_again
+ [Confront her.]
    ~ named_quayle = true
    Then it's said, in your name. She knows we know. #verdict:accuse:ded_l_quayle #set_global:lodge_sigil_confront:true
    { deduction_outcome_ded_l_quayle:
    - "right_guilty": That's one of them: Harriet Quayle. One fewer voice at the rite.
    - "wrong_guilty":
        ~ wrong_said = true
        { doom_threshold_rite:
            That's a wrong one. Harriet Quayle was never theirs, and she'll hear it was you. The tide was already at the top.
        - else:
            That's a wrong one. Harriet Quayle was never theirs, and she'll hear it was you. Watch the tide.
        }
        { deduction_wrong_calls + deduction_missed == 1:
            Getting every call right is off the table now. The rest still count.
        }
    - else:
        Noted. We'll see how it lands.
    }
    -> hub.choices

=== sigil_take ===
Have her stopped at the vestry? It counts as naming her.
+ [Not yet.] -> sigil_again
+ [Have it taken.]
    ~ named_quayle = true
    Consider it done. She won't reach the water with it. #verdict:act:ded_l_quayle #set_global:lodge_sigil_taken:true
    { deduction_outcome_ded_l_quayle:
    - "right_guilty": That's one of them: Harriet Quayle. One fewer voice at the rite.
    - "wrong_guilty":
        ~ wrong_said = true
        { doom_threshold_rite:
            That's a wrong one. Harriet Quayle was never theirs, and she'll hear it was you. The tide was already at the top.
        - else:
            That's a wrong one. Harriet Quayle was never theirs, and she'll hear it was you. Watch the tide.
        }
        { deduction_wrong_calls + deduction_missed == 1:
            Getting every call right is off the table now. The rest still count.
        }
    - else:
        Noted. We'll see how it lands.
    }
    -> hub.choices

=== sigil_again ===
Your call, then.
-> sigil_choice

=== close_check ===
{ not calls_made() and not doom_threshold_rite:
    Make a call first. Name someone, or vouch for them. I'm not sending you down on nothing.
    -> hub.choices
}
Once you go below, there's no coming back up to ask questions. Any of the circle you haven't named will be down there.
Make too many mistakes tonight and there'll be nothing left to stop.
{ unnamed_count() > 0:
    Some faces on the board still have no verdict. Leaving someone alone can be the right call.
}
// The choice before "Go below" matches the rite prompt's buttons (R1 M2): no deadline either way.
+ {unnamed_count() == 0} [One moment.]
    { doom_threshold_rite:
        Take it. Nothing up here can change now, and the rite isn't going anywhere.
    - else:
        Take it. Nothing you find now changes a call.
    }
    -> hub.choices
+ {unnamed_count() > 0 and doom_threshold_rite} [Name someone first.]
    Go ahead, then. The tide can't rise any further. It'll wait for you.
    -> hub.choices
+ {unnamed_count() > 0 and not doom_threshold_rite} [Not yet.]
    Take your time. The tide is taking its.
    -> hub.choices
+ [Go below.] -> go_below

=== go_below ===
{ eh_sea_door_known:
    Tomasz's sea door will open too, so you can come at them from behind.
}
Dagon will be in the circle, and the gate won't shut while he's standing.
Hit hard, and step out of reach to get your breath back.
Then go and spoil their party. My debrief has your case file. Read it, and the way down opens. #verdict_close
-> after_close

=== after_close ===
The case is closed. Go below and finish it. I'll be here, unimpressed.
-> rest

= rest
+ [Signing off.] -> signing_off

=== signing_off ===
Good night. Watch the water. It's wetter than it looks. #exit_conversation
-> after_close.rest
