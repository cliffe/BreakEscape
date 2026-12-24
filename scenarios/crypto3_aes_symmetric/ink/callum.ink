// Callum Hughes, payroll clerk. Person NPC on payroll_floor. The room's hint layer.
// "I'm stuck." steps nudge, method, recipe for whichever step is open (recipes never give a value).
// "Something's not working." holds the wrong-use answers. After the run is sent, an optional
// tamper try that shows CBC does not notice a changed file. Completes no task.

VAR leak_reported = false
VAR key_found = false
VAR payrun_opened = false
VAR run_sent = false
VAR warned_meera = false
VAR resent_ecb = false
VAR pay_run_done = false

// Ink-only state
VAR met = false
VAR hub_quiet = false
VAR heard_resend = false
VAR hint_leak = 0
VAR hint_key = 0
VAR hint_open = 0
VAR hint_send = 0
VAR tamper_offered = false
VAR tamper_done = false

=== function open_steps() ===
~ temp n = 0
{not leak_reported:
    ~ n = n + 1
}
{not key_found:
    ~ n = n + 1
}
{not payrun_opened:
    ~ n = n + 1
}
{leak_reported and not run_sent:
    ~ n = n + 1
}
~ return n

=== start ===
{met:
    -> hub
}
~ met = true
Callum Hughes: Oh, hiya. You're the IT apprentice? I'm Callum, payroll. Meera's been pacing since the bank bounced the run. #delivery: friendly, a bit nervous
Callum Hughes: Shout if you get stuck. I know a bit of CyberChef, and where Joan keeps everything.
~ hub_quiet = true
-> hub

=== hub ===
{
- hub_quiet:
    ~ hub_quiet = false
- resent_ecb and not heard_resend:
    ~ heard_resend = true
    Callum Hughes: Meera ran her old script again, didn't she? Same key, same matching blocks. #delivery: wincing
- warned_meera and not heard_resend:
    ~ heard_resend = true
    Callum Hughes: You talked Meera out of her script? She never listens to me.
- pay_run_done:
    Callum Hughes: Go home. I'm only here for the mince pies.
- else:
    Callum Hughes: {&What do you need?|Yeah?|Go on.}
}
+ {run_sent and not tamper_done} [Is there anything else worth seeing?]
    -> tamper
+ {not run_sent} [I'm stuck.]
    -> stuck
+ {not run_sent} [Something's not working.]
    -> trouble
+ {not key_found} [Where does Joan keep her key?]
    Callum Hughes: There's a printout in the records cabinet. She'd kill me for saying, but it's not locked.
    -> hub
+ {run_sent and not pay_run_done} [What's left to do?]
    Callum Hughes: The hard bits are done. Anything left is Meera's call, so go and see her.
    -> hub
+ [Thanks, Callum.]
    Callum Hughes: Any time.
    ~ hub_quiet = true
    #exit_conversation
    -> hub

=== stuck ===
{
- open_steps() == 0:
    Callum Hughes: You're through the hard bits. Anything left is Meera's call, so go and see her.
    -> hub
- open_steps() == 1:
    {
    - not leak_reported:
        -> hint_leak_step
    - not key_found:
        -> hint_key_step
    - not payrun_opened:
        -> hint_open_step
    - else:
        -> hint_send_step
    }
}
Callum Hughes: Which bit?
+ {not leak_reported} [The leaked lines.]
    -> hint_leak_step
+ {not key_found} [Finding Joan's key.]
    -> hint_key_step
+ {not payrun_opened} [Opening Joan's pay file.]
    -> hint_open_step
+ {leak_reported and not run_sent} [The upload check.]
    -> hint_send_step
+ [Never mind.]
    Callum Hughes: Fair enough.
    -> hub

=== hint_leak_step ===
~ hint_leak = hint_leak + 1
{
- hint_leak == 1:
    Callum Hughes: Forget keys for a minute. What could anyone who copied that refused file see, just by looking at it?
- hint_leak == 2:
    Callum Hughes: Look for lines whose hex is exactly the same. On a phone, put the file in CyberChef and add Sort.
- else:
    Callum Hughes: Copy the whole refused file into CyberChef and add Sort. Matching lines end up next to each other, with their line numbers on the end.
    Callum Hughes: Type those line numbers into the incident form, two digits each, smallest first.
}
-> hub

=== hint_key_step ===
~ hint_key = hint_key + 1
{
- hint_key == 1:
    Callum Hughes: Joan's text said where her key is. Have a look at your phone.
- else:
    Callum Hughes: Records cabinet. The printout with her key on it is in there. Take it with you.
}
-> hub

=== hint_open_step ===
~ hint_open = hint_open + 1
{
- hint_open == 1:
    Callum Hughes: You've got the file, a key and a sheet of IVs. Which row on that sheet goes with this file?
- hint_open == 2:
    Callum Hughes: AES Decrypt in CyberChef. Key from the printout, IV from the row Joan ticked for this run.
- else:
    Callum Hughes: Copy Joan's pay file into CyberChef and add AES Decrypt. Paste the key, then the IV from the ticked pay run row.
    Callum Hughes: Leave the boxes as they come: key Hex, IV Hex, mode CBC, input Hex, output Raw. The batch reference is on the first line.
}
-> hub

=== hint_send_step ===
~ hint_send = hint_send + 1
{
- hint_send == 1:
    Callum Hughes: The bank wants CBC and an IV it hasn't seen before.
- hint_send == 2:
    Callum Hughes: Encrypt the decrypted run again with the same key and the one IV Joan never ticked.
- else:
    Callum Hughes: Add AES Encrypt under your AES Decrypt, same recipe. Same key, the unticked IV, and leave the rest: Hex, Hex, CBC, input Raw, output Hex.
    Callum Hughes: The upload check wants the first six characters of what comes out.
}
-> hub

=== trouble ===
Callum Hughes: What's it doing?
+ {key_found and not leak_reported} [I tried Joan's key on the refused file and got junk.]
    Callum Hughes: That file was made with the old script's key. It's built into the script and nobody's ever seen it.
    Callum Hughes: The bank never retired it when Joan set hers up. And the bank didn't need any key to spot the repeats.
    -> hub
+ {key_found} [Joan's file decrypts, but the top line's scrambled.]
    Callum Hughes: Rest of it fine? Then it's the IV. Use the row Joan ticked for this run.
    -> hub
+ {key_found} [Decrypting gives me junk or an error.]
    Callum Hughes: Leave the key box on Hex and the mode on CBC. They're CyberChef's defaults. And check you copied the whole file.
    -> hub
+ {leak_reported} [The upload check keeps failing.]
    Callum Hughes: Which IV did you use? Yesterday's gives you the file the bank's already seen, and an empty IV box counts as all zeros.
    Callum Hughes: Use the one row Joan never ticked.
    -> hub
+ [Never mind.]
    Callum Hughes: Shout if it plays up again.
    -> hub

// Optional, unscored: after the run is sent.
=== tamper ===
{
- not tamper_offered:
    ~ tamper_offered = true
    Callum Hughes: Try this. Change one of the first thirty-two characters of Joan's pay file to a different hex digit, then decrypt it again.
    Callum Hughes: Nought to nine or a to f. See if CyberChef complains.
- else:
    Callum Hughes: Did you try changing a character in Joan's file?
}
+ [It decrypted with no error. The top line's garbled, and one character further on changed.]
    ~ tamper_done = true
    Callum Hughes: Right. It's still private, but nothing in it noticed the change. Someone could alter a figure and the decrypt alone would never tell you.
    -> hub
+ [I'll try it later.]
    Callum Hughes: No rush. It's not on the job list.
    -> hub
