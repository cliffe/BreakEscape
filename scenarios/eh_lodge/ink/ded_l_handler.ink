// Eldritch Hacker lodge, "Members' Night" (EH_LODGE_PLAN rev 8.1, §2.3, §6.1, §6.2, §8, §10.1).
// The handler, a phone contact in the player's phone. Deep, slow, dry and deadpan (d12): a man in his
// fifties whom nothing uncanny impresses. No speaker prefix on a phone contact's lines; each at most 25 words.
// An opening-room NPC for DL8: he grants no fact and gives no code.
// - start: the brief (board, notes line, "Talk to people. Members gossip.", the favour warning); it sets
//   eh_briefing_done (the tide bar's showWhen and drift start) by tag and by ~ in the chat.
// - hub: a status line (how many members are unnamed, and the notes reminder while any are), then the
//   choices, the safe one first. "Where do I start?" is the nudge; "How does the kit work?" re-asks every
//   tool line. "I want to name someone." reports (a confirm per member, "Not yet" first).
// - sigil: offered once the sigil cell is held and Harriet has no verdict (§8.3, d15=b: the knot names her).
// - close_check: "I'm ready to go below." only once a call has been made (any server count above 0) or the
//   tide has passed its rite mark; warned, "Not yet" first; #verdict_close last on its line.
// - Tool knots (tool_*), print_row and circle_warned are also entry knots for eventMappings on this phone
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
VAR named_quayle = false
VAR named_menon = false
VAR named_oduya = false
VAR named_wrona = false
VAR named_hargreaves = false
VAR sigil_watch = false
VAR last_unnamed = -1
VAR wrong_said = false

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

=== start ===
{ deduction_closed:
    -> after_close
}
{ eh_briefing_done:
    -> hub
}
Evening. You're in. Five members are under suspicion. The profile card says what marks one of the circle.
Your notebook keeps the clues. Marks in it are only notes. To name someone, tell them to their face or report them to me.
Talk to people. Members gossip. #set_global:eh_briefing_done:true
~ eh_briefing_done = true
// The brief has said the count and the notebook line: the hub's status line waits for a change (R2-m5).
~ last_unnamed = 5
Don't do favours for anyone you haven't cleared. And watch the tide. Wrong names bring it in.
Cultists, a rising tide and a bar. I've had worse evenings. #delivery: flat, unimpressed
-> hub

=== hub ===
{ deduction_closed:
    -> after_close
}
// The status line prints once per change of the count, so it does not stack in the thread (L3 R1 m10).
{ unnamed_count() != last_unnamed:
    ~ last_unnamed = unnamed_count()
    { last_unnamed:
    - 0: Every member has a verdict.
    - 1: One member is still unnamed.
    - 5: Nobody's named yet.
    - else: {last_unnamed} members are still unnamed.
    }
    { last_unnamed > 0:
        Marks in your notebook are only notes. Only what you say to someone, or report to me, counts.
    }
}
-> choices

= choices
+ [Nothing for now.] -> hub_wait
+ {not deduction_closed} [Where do I start?] -> tips
+ {not deduction_closed} [How does the kit work?] -> kit_menu
+ {not deduction_closed and unnamed_count() > 0} [I want to name someone.] -> name_menu
+ {not deduction_closed and se_intel_lodge_quayle_have_2 and deduction_verdict_ded_l_quayle == "" and not named_quayle} [About the sigil.] -> sigil
+ {not deduction_closed and (calls_made() or doom_threshold_rite)} [I'm ready to go below.] -> close_check

=== hub_wait ===
Fine. I'll be here. Not panicking. #exit_conversation
-> hub

=== tips ===
{ stopping:
- Start by talking. Ask members about themselves first; once they're chatting, they'll tell you about each other.
  Kwame and Gwen see everything. Barmen and stewards always do.
- The catalogue PC in the library has the forum. Who posts, and under what name.
  Ask people to show you things. What you see counts. What they claim doesn't.
- Bags, phones and the secretary's office hold the rest. Each takes a little work.
  Read the profile card closely. Some signs are shared; check exactly what each profile asks for.
- That's all my wisdom. Make a call when the notebook says you can, then tell me you're ready to go below.
}
-> hub.choices

=== kit_menu ===
+ [That's enough for now.] -> hub.choices
+ [Bags.] -> tool_bags_text
+ [Phones and computers.] -> tool_devices_text
+ [The raffle cards.] -> tool_raffle_text
+ [The vestry reader.] -> tool_vestry_text
+ [The secretary's office.] -> tool_office_text

=== tool_bags ===
{ deduction_closed:
    -> after_close
}
-> tool_bags_text

=== tool_bags_text ===
Luggage locks. Your picks will do, but not with the owner sat there.
Leave something of theirs well inside their room, not in a doorway, and step back. They'll put it away, and then it's gone.
Gwen and Kwame keep lost property if you need another go. Or put Kwame's fridge food near them for a quick minute.
-> hub.choices

=== tool_devices ===
{ deduction_closed:
    -> after_close
}
-> tool_devices_text

=== tool_devices_text ===
Phones want a PIN, and people use dates. The print kit shows which keys get pressed.
For a machine, your keylogger clips behind the keyboard while the owner's away, and catches the password when they come back.
-> hub.choices

=== tool_raffle ===
{ deduction_closed:
    -> after_close
}
-> tool_raffle_text

=== tool_raffle_text ===
A raffle card with a code on it. Leave one well inside a member's room, not in a doorway.
They'll take it to the drum, scan it and sign in. Your capture log does the rest.
-> hub.choices

=== tool_vestry ===
{ deduction_closed:
    -> after_close
}
-> tool_vestry_text

=== tool_vestry_text ===
The vestry reader wants a print. Your kit lifts one from a glass or a cup. Somebody enrolled has to have touched it.
-> hub.choices

=== tool_office ===
{ deduction_closed:
    -> after_close
}
-> tool_office_text

=== tool_office_text ===
The office takes a staff card. Clone Siobhan's when she's out from behind her desk, or find the spare in the key safe.
The safe wants a code. Siobhan set it. People do tell callers things.
-> hub.choices

=== print_row ===
{ deduction_closed:
    -> after_close
}
That row's you, under someone else's name. A print row says whose print, not whose hand.
-> hub.choices

=== circle_warned ===
{ deduction_closed:
    -> after_close
}
// The phone ping already says word is out. After a wrong report he has said "They'll have heard", so
// this adds what follows rather than repeating it (R2-m6: never a blank thread).
{ wrong_said:
    That wrong name has done the rounds. Expect them to be tidier from here.
- else:
    Word's out. The circle knows someone's asking. Mind how you go.
}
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
    Done. Someone will have a quiet word with her. #verdict:report:ded_l_quayle
    { deduction_outcome_ded_l_quayle:
    - "right_guilty": That's one of them. One fewer voice at the rite.
    - "wrong_guilty":
        ~ wrong_said = true
        That's a wrong one. They'll have heard.
    }
    -> hub.choices

=== report_menon ===
Report Ravi Menon as a cultist? I'll act on it.
+ [Not yet.] -> name_not_yet
+ [Report him.]
    ~ named_menon = true
    Done. Someone will have a quiet word with him. #verdict:report:ded_l_menon
    { deduction_outcome_ded_l_menon:
    - "right_guilty": That's one of them. One fewer voice at the rite.
    - "wrong_guilty":
        ~ wrong_said = true
        That's a wrong one. They'll have heard.
    }
    -> hub.choices

=== report_oduya ===
Report Delphine Oduya as a cultist? I'll act on it.
+ [Not yet.] -> name_not_yet
+ [Report her.]
    ~ named_oduya = true
    Done. Someone will have a quiet word with her. #verdict:report:ded_l_oduya
    { deduction_outcome_ded_l_oduya:
    - "right_guilty": That's one of them. One fewer voice at the rite.
    - "wrong_guilty":
        ~ wrong_said = true
        That's a wrong one. They'll have heard.
    }
    -> hub.choices

=== report_wrona ===
Report Tomasz Wrona as a cultist? I'll act on it.
+ [Not yet.] -> name_not_yet
+ [Report him.]
    ~ named_wrona = true
    Done. Someone will have a quiet word with him. #verdict:report:ded_l_wrona
    { deduction_outcome_ded_l_wrona:
    - "right_guilty": That's one of them. One fewer voice at the rite.
    - "wrong_guilty":
        ~ wrong_said = true
        That's a wrong one. They'll have heard.
    }
    -> hub.choices

=== report_hargreaves ===
Report Mei Lin Hargreaves as a cultist? I'll act on it.
+ [Not yet.] -> name_not_yet
+ [Report her.]
    ~ named_hargreaves = true
    Done. Someone will have a quiet word with her. #verdict:report:ded_l_hargreaves
    { deduction_outcome_ded_l_hargreaves:
    - "right_guilty": That's one of them. One fewer voice at the rite.
    - "wrong_guilty":
        ~ wrong_said = true
        That's a wrong one. They'll have heard.
    }
    -> hub.choices

=== sigil ===
{ deduction_closed:
    -> after_close
}
The Drowned Star, and it's Harriet Quayle's. What do you want to do?
-> sigil_choice

=== sigil_choice ===
+ [Leave it and watch.]
    ~ sigil_watch = true
    Watching, then. She still needs naming before you go below.
    -> hub.choices
+ [Confront her now.] -> sigil_confront
+ [Have it taken off her before the rite.] -> sigil_take

=== sigil_confront ===
Name her to her face? It can't be taken back.
+ [Not yet.] -> sigil_again
+ [Confront her.]
    ~ named_quayle = true
    Then it's said, in your name. She knows we know. #verdict:accuse:ded_l_quayle #set_global:lodge_sigil_confront:true
    -> hub.choices

=== sigil_take ===
Have her stopped at the vestry? It counts as naming her.
+ [Not yet.] -> sigil_again
+ [Have it taken.]
    ~ named_quayle = true
    Consider it done. She won't reach the water with it. #verdict:act:ded_l_quayle #set_global:lodge_sigil_taken:true
    -> hub.choices

=== sigil_again ===
Your call, then.
-> sigil_choice

=== close_check ===
Once you go below, there's no coming back up to ask questions. Anyone you haven't named stands in the circle.
{ unnamed_count():
- 0: Every member has a verdict.
- 1: One member is still unnamed.
- else: {unnamed_count()} members are still unnamed.
}
+ [Not yet.]
    Take your time. The tide is taking its.
    -> hub.choices
+ [Go below.] -> go_below

=== go_below ===
{ eh_sea_door_known:
    Tomasz's sea door will open too: you could come at them from behind.
}
Your case file will open on my debrief. When you've read it, the way down will open. #verdict_close
-> after_close

=== after_close ===
The case is closed. Go below and shut the tide gate. I'll be here, unimpressed.
-> rest

= rest
+ [Signing off.] -> signing_off

=== signing_off ===
Night. Mind the water. It's wetter than it looks. #exit_conversation
-> after_close.rest
