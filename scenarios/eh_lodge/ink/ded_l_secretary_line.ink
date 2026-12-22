// Eldritch Hacker lodge, "Members' Night" (EH_LODGE_PLAN rev 8.1; LODGE_FIX_PLAN rev 3, P4). Slice L3s.
// Siobhan's desk line, dialled from the lodge phone in the foyer. A phone NPC: no speaker prefix, each
// spoken line at most 25 words (the handler's convention, ded_l_handler.ink). Voiceless until L9 (no
// `voice` block yet), so the "ring or call and no voice" validator warning is accepted until then.
//
// F-013: this is a *call*, not a text thread. The home knot (`start`) rests; the pretext lives in the
// call knot `desk_call`, dialled by the Call button (D2 wires the `call` entry in wave 2). A call knot is
// marked `// lint: call-knot` and ends `#exit_conversation` then `-> DONE`; it never diverts to `start`.
//
// The pretext call for the key-safe code (M1). The player poses as the lodge's alarm firm whose engineer
// is on site and needs the spare staff card from the key safe. Two steps make the pretext plausible:
//   1. name the firm -- but the firm's name ("Saltgate Security") can only be *claimed* once the player has
//      read it off the foyer notice board (global `lodge_alarm_firm_seen`, set on the board, declared by D1).
//      Without that, only a generic "your alarm company" claim is offered, which Siobhan turns down as a
//      defender would: she asks which firm and who the account manager is, and declines. She never says
//      where the name is (signposting budget rule 1); the pointer lives with the handler (H1's office tip).
//   2. give the on-site reason (the gated choice). Only then does Siobhan read the code (3917).
// The code line is double-gated (a conditional choice AND a conditional block) so it is never a *free*
// line: DL8's code_given? must not find "3917" on any opening-room NPC's free line, or the key safe (and so
// the office) would count open and DL8 would error (EH_LODGE_PLAN §5.3 condition 1).
//
// Defence, modelled without a how-to: a weak or pushy approach earns a believable refusal -- place the
// caller, and check the firm back through the contact on the contract. Every refusal (the generic claim,
// the pushy ask, the cold ask) ends the call and sets `lodge_desk_wary` (declared by D1): the `call` list in the scenario
// then answers the line with the no_answer knot ("engaged; try later") until the player changes room (a trigger clears the flag).
// A refusal never locks the route -- the print-dust route on the key safe stays.
// After the close (R1 m6) every claim is hidden: the desk is shutting, so only "wrong number" or the
// hang-up is left, and the code is never read after "We're closing the lodge up".
// Once the code is read, the cold ask is hidden (she would only say she has just read it to you).
//
// The code line is the only secret here; the PINs and the laptop password live nowhere in this file.
// No topics, no #grant_fact, no #give_item (DL8: this is a foyer, i.e. opening-room, NPC, n2).

VAR pq_finale = false
// Globals declared by D1 in wave 1 (LODGE_FIX_PLAN P4); read here, synced in from globalVars.
VAR lodge_alarm_firm_seen = false
VAR lodge_desk_wary = false
// Call-local memory. eh_called_alarm resets each dial (a fresh call re-makes the pretext). code_given
// persists across dials so the cold ask stays hidden once she has read the code.
VAR eh_called_alarm = false
VAR code_given = false
// The password-reset pretext (Quayle's quest). The form's result is written by the browser after
// #helpdesk_request:lodge_desk; the server sets lodge_reset_burned (helpdesk onFailGlobal) on the first wrong answer and it never clears.
VAR helpdesk_lodge_desk_result = ""
VAR lodge_reset_burned = false
// The tries left before the desk flags the account: the browser writes each refusal's triesLeft into it (helpdesk triesLeftGlobal).
VAR lodge_reset_tries_left = 3
// PQ S8 L1 / R1 m3: refusals so far, counted from the globals themselves (no separate ink counter to drift). Refusals 1 to 3 each set one of
// lodge_desk_wary_1 to _3, which arms that refusal's 45 s clearing timer; the fourth sets lodge_desk_wary_4, which has no timer (a room change clears it).
VAR lodge_desk_wary_1 = false
VAR lodge_desk_wary_2 = false
VAR lodge_desk_wary_3 = false
VAR lodge_desk_wary_4 = false

=== start ===
// The desk line is dialled, not messaged. Opening the thread by hand just rests here; the pretext is in
// the call knot, reached by the Call button.
Secretary's office. Ring through any time.
-> rest

= rest
+ [(Put the phone down.)]
    #exit_conversation
    -> rest

=== desk_call ===
// lint: call-knot
// Each dial re-runs this knot from the top, so the pretext must be re-made rather than carried over.
~ eh_called_alarm = false
{ pq_finale:
    Secretary's office. We're closing the lodge up for the night.
- else:
    Secretary's office, Siobhan speaking.
}
-> desk_hub

=== desk_hub ===
// lint: call-knot
+ { not lodge_reset_burned && helpdesk_lodge_desk_result != "granted" && not pq_finale } [Password reset, as Professor Quayle.]
    -> reset_claim
+ { not code_given } [Sorry, wrong number.]
    -> wrong_number
+ { lodge_alarm_firm_seen && not eh_called_alarm && not pq_finale } [This is Saltgate Security, your alarm engineer.]
    -> claim_alarm
+ { not lodge_alarm_firm_seen && not eh_called_alarm && not pq_finale } [I'm calling from your alarm company.]
    -> generic_claim
+ { eh_called_alarm && not code_given && not pq_finale } [My engineer's on site. They need the spare card to test the loop.]
    -> give_code
+ { eh_called_alarm && not code_given && not pq_finale } [Head office wants you to read the key-safe code back to me.]
    -> refuse_pushy
+ { not code_given && not pq_finale } [Just give me the key-safe code.]
    -> refuse_cold
+ { code_given } [Sorry, could you read that code once more?]
    -> repeat_code
+ { code_given } [(Hang up.)]
    -> wrong_number

=== claim_alarm ===
// lint: call-knot
~ eh_called_alarm = true
{ lodge_desk_wary_1:
    Saltgate. I've just had your office on; they said an engineer might be about tonight. #delivery: guarded, a little tired
- else:
    Saltgate, yes. We've the contract with you. #delivery: guarded, a little tired
}
What is it you need, this hour, on a Members' Night?
-> desk_hub

=== reset_claim ===
// lint: call-knot
// The vishing pretext: the caller is the account holder, so the desk asks the two recovery questions.
// The form opens after this line; its result is read in reset_verdict. A wrong answer burns the route.
~ helpdesk_lodge_desk_result = ""
Professor Quayle? Right. I'll need two details from your record before I reset anything. Go on. #helpdesk_request:lodge_desk
+ [That's everything.]
    -> reset_verdict

=== reset_verdict ===
// lint: call-knot
{
- helpdesk_lodge_desk_result == "granted":
    Done. Here's the temporary password. Change it when you sign in. Night, now. #exit_conversation
    -> DONE
- lodge_reset_burned:
    That doesn't match our records. I'm not resetting anything, and I'm noting this call. #exit_conversation
    -> DONE
- helpdesk_lodge_desk_result == "refused" and lodge_reset_tries_left == 1:
    That doesn't match our records either. Last chance: get it wrong again and I'll flag this account.
    -> desk_hub
- helpdesk_lodge_desk_result == "refused" or helpdesk_lodge_desk_result == "blocked":
    That doesn't match our records. Check your details and ring back.
    -> desk_hub
- helpdesk_lodge_desk_result == "unavailable" or helpdesk_lodge_desk_result == "error":
    The system's playing up. Ring back in a minute.
    -> desk_hub
- else:
    No bother. Ring back when you have them to hand.
    -> desk_hub
}

=== generic_claim ===
// lint: call-knot
Our alarm company? Which firm is that, and who is your account manager?
I don't pass anything to a company I can't name. I'll ring ours and check. #set_global:lodge_desk_wary:true
-> wary_end

=== give_code ===
// lint: call-knot
~ code_given = true
The loop test. They did say someone might come round tonight.
I shouldn't read codes down the phone, but if it's for your engineer's test...
{ eh_called_alarm:
    The key-safe code is 3-9-1-7. Have them change it once they've tested the card. #set_global:lodge_desk_code_given:true #give_item:notes:lodge_key_safe_code
}
-> desk_hub

=== repeat_code ===
// lint: call-knot
Once more, then. The key-safe code is 3-9-1-7. Write it down this time.
-> desk_hub

=== refuse_pushy ===
// lint: call-knot
If head office wants it, they can reach me through the contact on our contract.
I'm not reading codes back to a voice I can't place. #set_global:lodge_desk_wary:true
-> wary_end

=== refuse_cold ===
// lint: call-knot
I don't give that out over the phone, whoever you are.
If you're our engineer you'll be on our account, and I'll call the firm to check. #set_global:lodge_desk_wary:true
-> wary_end

=== wary_end ===
// lint: call-knot
// The cause, said once and plainly: she is on the phone to the firm. The desk answers again about 45 s later (timers in the scenario), or on a room change.
{
- not lodge_desk_wary_1:
    Narrator: She hangs up to ring the firm. Give her a minute. #set_global:lodge_desk_wary_1:true #exit_conversation
- not lodge_desk_wary_2:
    Narrator: She hangs up to ring the firm again. Give her a minute. #set_global:lodge_desk_wary_2:true #exit_conversation
- not lodge_desk_wary_3:
    Narrator: She hangs up to ring the firm again. Give her a minute. #set_global:lodge_desk_wary_3:true #exit_conversation
- else:
    Narrator: She hangs up to ring the firm. Try again once you've moved on to another room. #set_global:lodge_desk_wary_4:true #exit_conversation
}
-> DONE

=== wrong_number ===
// lint: call-knot
{ code_given:
    Right. Night, now.
- else:
    No bother. Night, now.
}
#exit_conversation
-> DONE

=== no_answer ===
// lint: call-knot
// A Narrator line, voiced like the others (plan :882; R1 m7). The desk answers with this knot while it is wary (lodge_desk_wary; a timer clears the flag after about 45 s, or a trigger when the player changes room). It is its own `call` entry, with `when` the wary flag, so it connects at once; `unavailable` is only a ring-out mode and never names a knot (PQ S8 R3).
{ lodge_desk_wary_4:
    Narrator: Engaged. Siobhan is still on the phone to the firm. Try again once you've moved on to another room. #exit_conversation
- else:
    Narrator: Engaged. Siobhan is still on the phone to the firm. Try again in a minute. #exit_conversation
}
-> DONE
