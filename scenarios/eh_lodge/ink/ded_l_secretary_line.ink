// Eldritch Hacker lodge, "Members' Night" (EH_LODGE_PLAN rev 8.1, §2.3, §6.3, §5.3 condition 1). Slice L3s.
// Siobhan's desk line, dialled from the lodge phone in the foyer. A phone NPC: no speaker prefix, each
// spoken line at most 25 words (the handler's convention, ded_l_handler.ink).
// The pretext call for the key-safe code (M1). The player poses as the alarm firm (Saltgate Security,
// named on the foyer notice board) whose engineer is on site and needs the spare staff card from the key
// safe. Two steps make the pretext plausible: name the firm (claim_alarm), then give the on-site reason
// (the gated choice). Only then does Siobhan read the code (3917), and that line is double-gated (a
// conditional choice and a conditional block) so it is never a *free* line: DL8's code_given? must not
// find "3917" on any opening-room NPC's free line, or the key safe (and so the office) would count open
// and DL8 would error (§5.3 condition 1).
// A weak or pushy approach gets a believable refusal that models the defence: place the caller, and check
// the firm back through the contact on the contract. The code line is the only secret here; the PINs and the
// laptop password live nowhere in this file.
// No topics, no #grant_fact, no #give_item (DL8: this is a foyer, i.e. opening-room, NPC, n2).
// Safe-first choice always offered; the hub is re-askable through sticky + choices (never starves).
VAR deduction_closed = false
VAR eh_called_alarm = false

=== start ===
// Each call starts clean: eh_called_alarm rides along in the saved story, so the pretext must be
// re-made on a fresh call rather than carried over from the last one.
~ eh_called_alarm = false
{ deduction_closed:
    Secretary's office. We're wrapping up for the night.
- else:
    Secretary's office, Siobhan speaking.
}
-> hub

=== hub ===
+ [Sorry, wrong number.]
    -> wrong_number
+ [This is Saltgate Security, your alarm engineer.]
    -> claim_alarm
+ { eh_called_alarm && not deduction_closed } [My engineer's at the panel; he needs the spare card to test the loop.]
    -> give_code
+ { eh_called_alarm } [Head office wants you to read the key-safe code back to me.]
    -> refuse_pushy
+ [Just give me the key-safe code.]
    -> refuse_cold

=== claim_alarm ===
~ eh_called_alarm = true
Saltgate, right, we've the contract with you. #delivery: guarded, a little tired
What is it you need, this hour, on a Members' Night?
-> hub

=== give_code ===
The loop test, aye. They did say someone might come round tonight.
I shouldn't read codes down the phone, but it's your lot and you're stood at the panel.
{ eh_called_alarm:
    The key-safe code is 3917. Have your man change it once he's tested the spare card.
}
-> hub

=== refuse_pushy ===
If head office wants the code, they can check with me through the contact on our contract.
I'm not reading it back to a voice I can't place.
-> hub

=== refuse_cold ===
I don't give that out over the phone, whoever you are.
If you're with Saltgate you'll be on our account, and I'll call the firm to check.
-> hub

=== wrong_number ===
No bother. Night now. #exit_conversation
-> hub
