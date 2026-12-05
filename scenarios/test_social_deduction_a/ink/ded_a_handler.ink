// Fixture A, "Open evening" (deduction plan §9.2, §7.3, §7.5, §7.8): HaX, a phone contact.
// No speaker prefix on a phone contact's own lines; each line at most 25 words.
// - start: the briefing (timedConversation on a_briefed): the charm line and "Don't do favours for
//   anyone you haven't cleared." After the close, start goes to after_close; a second run of start
//   goes to hub (as fixture B's handler does).
// - hub re-offers the key choice (neutral global, neutral words) and the forced exit. A reopen
//   resumes at the knot that held the last choices, so hub reads deduction_closed at its top, and
//   after_close is a resting knot of its own: after the close nothing here changes an outcome (KA-R1-2).
// - key_seen: the unique-item choice (§7.8), stored in a_key_choice. An event mapping can open it
//   directly, so it reads deduction_closed at its top too (KA-R2-1). Confront and seize are verdicts
//   (a phone verdict names the suspect); follow is not. The knot names Okafor and ships whole (§13.8).
// - key_seen, close_check and thrown_out put the reversible choice first (KA-R3-3): an unasked prompt
//   never offers an instant verdict or close as its first option.
// - The sanctum call waits for clues (blind playtest): "I'm ready for the sanctum." shows once the player holds
//   SANCTUM_MIN_CLUES of the 18 clue facts (the se_intel_a_* globals; the badge log alone gives 5). Until then
//   "Where do I start?" is the nudge (and says the call waits for clues). It also shows once every guest has a
//   verdict, so a player who names everyone early is never stuck (KA2-1). A `clear` verdict counts as a verdict
//   (KA2-5): the wording says "verdict", not "named". Verdicts are synced at conversation open, so a verdict
//   made in this same chat shows only after a reopen (accepted).
// - KEEP IN SYNC (KA2-6): the 18 `se_intel_a_*` VARs and clue_count() below must equal the clue facts
//   (those with a `deduction.clue`) in scenario.json.erb `social.facts`; add a fact there and here together.
// - close_check says how many guests have no verdict yet (unnamed_count, the five verdict globals), and
//   says plainly when none has one. unnamed_count counts Okafor as named once she is confronted or seized
//   in key_seen (KA3-2), so the call shows in that same chat after a 5th verdict.
// - close_check and thrown_out: warned closes, each with a "Not yet" sibling (DL12). #unlock_door and
//   #set_global come before #verdict_close on the line (DL12).
VAR a_key_sighted = false
VAR a_key_choice = ""
VAR a_thrown_out = false
VAR a_got_out = false
VAR deduction_closed = false
VAR deduction_verdict_ded_a_okafor = ""
VAR deduction_verdict_ded_a_venn = ""
VAR deduction_verdict_ded_a_marsh = ""
VAR deduction_verdict_ded_a_ishikawa = ""
VAR deduction_verdict_ded_a_delacroix = ""
VAR se_intel_a_okafor_pass = false
VAR se_intel_a_okafor_want = false
VAR se_intel_a_venn_pass = false
VAR se_intel_a_venn_want = false
VAR se_intel_a_marsh_pass = false
VAR se_intel_a_marsh_want = false
VAR se_intel_a_ishikawa_pass = false
VAR se_intel_a_ishikawa_want = false
VAR se_intel_a_delacroix_pass = false
VAR se_intel_a_delacroix_want = false
VAR se_intel_a_okafor_carry_1 = false
VAR se_intel_a_okafor_carry_2 = false
VAR se_intel_a_venn_carry_1 = false
VAR se_intel_a_marsh_carry_1 = false
VAR se_intel_a_marsh_carry_2 = false
VAR se_intel_a_ishikawa_carry_1 = false
VAR se_intel_a_ishikawa_carry_2 = false
VAR se_intel_a_delacroix_carry_1 = false
CONST SANCTUM_MIN_CLUES = 8

=== function clue_count ===
~ temp n = 0
{ se_intel_a_okafor_pass:
    ~ n = n + 1
}
{ se_intel_a_okafor_want:
    ~ n = n + 1
}
{ se_intel_a_venn_pass:
    ~ n = n + 1
}
{ se_intel_a_venn_want:
    ~ n = n + 1
}
{ se_intel_a_marsh_pass:
    ~ n = n + 1
}
{ se_intel_a_marsh_want:
    ~ n = n + 1
}
{ se_intel_a_ishikawa_pass:
    ~ n = n + 1
}
{ se_intel_a_ishikawa_want:
    ~ n = n + 1
}
{ se_intel_a_delacroix_pass:
    ~ n = n + 1
}
{ se_intel_a_delacroix_want:
    ~ n = n + 1
}
{ se_intel_a_okafor_carry_1:
    ~ n = n + 1
}
{ se_intel_a_okafor_carry_2:
    ~ n = n + 1
}
{ se_intel_a_venn_carry_1:
    ~ n = n + 1
}
{ se_intel_a_marsh_carry_1:
    ~ n = n + 1
}
{ se_intel_a_marsh_carry_2:
    ~ n = n + 1
}
{ se_intel_a_ishikawa_carry_1:
    ~ n = n + 1
}
{ se_intel_a_ishikawa_carry_2:
    ~ n = n + 1
}
{ se_intel_a_delacroix_carry_1:
    ~ n = n + 1
}
~ return n

=== function unnamed_count ===
~ temp n = 0
// Okafor's confront or seize in key_seen is a verdict the runtime has already recorded, though the
// global only reaches this chat on a reopen: count her as named at once.
{ deduction_verdict_ded_a_okafor == "" and a_key_choice != "confront" and a_key_choice != "seize":
    ~ n = n + 1
}
{ deduction_verdict_ded_a_venn == "":
    ~ n = n + 1
}
{ deduction_verdict_ded_a_marsh == "":
    ~ n = n + 1
}
{ deduction_verdict_ded_a_ishikawa == "":
    ~ n = n + 1
}
{ deduction_verdict_ded_a_delacroix == "":
    ~ n = n + 1
}
~ return n

=== start ===
{ deduction_closed:
    -> after_close
}
{ start > 1:
    -> hub
}
You're in. Five guests, three profiles, and the board keeps count. Match the clues to the profiles, not the faces.
A Courier carrying the Codex can't carry a ward charm with it. The charm and the book don't travel together.
Don't do favours for anyone you haven't cleared.
-> hub

=== hub ===
{ deduction_closed:
    -> after_close
}
-> choices

= choices
// "Nothing for now." comes first, so skimming the briefing can never start a close (bridge run).
+ [Nothing for now.] -> hub_wait
+ {a_key_sighted and not deduction_closed and deduction_verdict_ded_a_okafor == "" and a_key_choice == ""} [About the key] -> key_seen
+ {a_thrown_out and not deduction_closed} [They're onto me. Get me out.] -> thrown_out
+ {not deduction_closed} [Where do I start?] -> tips
+ {not deduction_closed and (clue_count() >= SANCTUM_MIN_CLUES or unnamed_count() == 0)} [I'm ready for the sanctum.] -> close_check

=== tips ===
Start with the archive: the badge log shows who went where. Then talk to the barstaff and the intern.
Ask me again when you've got a feel for the guests.
I won't ring the sanctum in until you've turned up a fair few clues, so keep digging.
-> hub

=== hub_wait ===
Stay sharp, and keep your drink in your hand. Nobody suspects someone holding a glass. #exit_conversation
-> hub

=== key_seen ===
{ deduction_closed:
    -> after_close
}
That's the brass key on the lecture hall feed, and Okafor is slipping it into her pocket. What do you want to do?
-> key_choice

=== key_choice ===
+ [Leave her be and watch where she goes]
    ~ a_key_choice = "follow"
    Watching, then. She still needs naming before the night is out.
    -> hub
+ [Confront her now.] -> key_confront_confirm
+ [Have it taken off her at the door tonight.] -> key_seize_confirm

=== key_confront_confirm ===
Face her down? That can't be taken back.
+ [Not yet] -> key_choice_again
+ [Confront her]
    ~ a_key_choice = "confront"
    Then go and face her down. I'll be listening. #verdict:accuse:ded_a_okafor
    -> key_after

=== key_seize_confirm ===
Have it taken at the door? That can't be taken back.
+ [Not yet] -> key_choice_again
+ [Have it taken]
    ~ a_key_choice = "seize"
    Consider it done. She won't leave the building with it. #verdict:act:ded_a_okafor
    -> key_after

=== key_choice_again ===
Your call on the key, then?
-> key_choice

=== key_after ===
+ [Go on] -> hub

=== close_check ===
Once you go in, you can't come back out to question anyone.
{ unnamed_count():
- 5: You haven't made a call on anyone yet; they'd all walk free.
- 1: One guest has no verdict yet, and would walk free.
- 0: Every guest has a verdict.
- else: {unnamed_count()} guests have no verdict yet, and would walk free.
}
{ unnamed_count() > 0:
    Marks on the case board are only your notes: to name a guest, accuse them to their face.
}
+ [Not yet, I want to check something]
    Take your time. The candles will keep.
    -> hub
+ [Go in]
    Opening the sanctum now. Mind the candles. #unlock_door:a_sanctum #verdict_close
    -> after_close

=== thrown_out ===
You've burned the evening. They know what you're asking, and they've stopped smiling. Get out now?
+ [Not yet]
    Your neck. Message me when you've had enough.
    -> hub
+ (get_out) [Get out]
    Out you come. Side door, then don't look back. #set_global:a_got_out:true #verdict_close
    -> after_close

=== after_close ===
{ thrown_out.get_out:
    You're clear of the lodge, and the case is closed. Whatever they light down there, they light it without you.
- else:
    The case is closed. Go through the archive to the sanctum, and use the altar there to end the evening.
}
-> rest

= rest
+ [Signing off.] -> signing_off

=== signing_off ===
Night. And don't touch the candles. Some of them aren't wax. #exit_conversation
-> after_close.rest
