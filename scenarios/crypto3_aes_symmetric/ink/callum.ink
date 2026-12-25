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
Callum Hughes: The file they refused is on Meera's PC, in her office through the door on the right. Shout if you get stuck.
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
+ {not run_sent or not payrun_opened} [I'm stuck.]
    -> stuck
+ {not run_sent or not payrun_opened} [Something's not working.]
    -> trouble
+ {not key_found} [Where does Joan keep her key?]
    Callum Hughes: There's a printout in the records cabinet. She'd kill me for saying, but it's not locked.
    -> hub
+ {run_sent and payrun_opened and not pay_run_done} [What's left to do?]
    Callum Hughes: Just Meera. She's in her office.
    -> hub
+ [Thanks, Callum.]
    Callum Hughes: Any time.
    ~ hub_quiet = true
    #exit_conversation
    -> hub

=== stuck ===
{
- open_steps() == 0:
    Callum Hughes: You've done the hard bits. See Meera.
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
    Callum Hughes: The refused file's on Meera's PC, in her office on the right.
    Callum Hughes: Forget keys for a minute. What could anyone who copied it see, just by looking at it?
- hint_leak == 2:
    Callum Hughes: Look for lines whose hex is exactly the same. Put the file in CyberChef, add Sort, and make the Output box full size with the button in its corner.
- else:
    Callum Hughes: Copy the whole refused file into CyberChef and add Sort. Matching lines end up next to each other, with their line numbers on the end.
    Callum Hughes: Type those line numbers into the incident form, two digits each, smallest first.
}
-> hub

=== hint_key_step ===
~ hint_key = hint_key + 1
{
- hint_key == 1:
    Callum Hughes: She keeps it on paper, not on her PC. Joan will text you where, so keep an eye on your phone.
- else:
    Callum Hughes: Records cabinet. The printout with her key on it is in there. Take it with you.
}
-> hub

=== hint_open_step ===
~ hint_open = hint_open + 1
{
- run_sent:
    Callum Hughes: Joan's send tool still wants its batch reference. It's on the first line of her file, once it's decrypted.
- hint_open == 1:
    Callum Hughes: You need the file, Joan's key and a row off her IV sheet. Which row goes with this file?
- hint_open == 2:
    Callum Hughes: AES Decrypt in CyberChef. Key from the printout, IV from the row Joan ticked for yesterday's test gateway.
- else:
    Callum Hughes: Copy Joan's pay file into CyberChef and add AES Decrypt. Paste the key, then the IV from yesterday's test gateway row.
    Callum Hughes: Leave the boxes as they come, so key Hex, IV Hex, mode CBC, input Hex and output Raw. The batch reference is on the first line.
    Callum Hughes: Type that reference into Joan's send tool.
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
    Callum Hughes: Add AES Encrypt under your AES Decrypt, same recipe. Same key, the unticked IV, and leave the rest as Hex, Hex, CBC, input Raw and output Hex.
    Callum Hughes: The upload check wants the first six characters of what comes out.
}
-> hub

=== trouble ===
Callum Hughes: What's it doing?
+ {key_found and not leak_reported} [I tried Joan's key on the refused file. It won't decrypt.]
    Callum Hughes: That file was made with the old script's key. It's built into the script and nobody's ever seen it.
    Callum Hughes: The bank never retired it when Joan set hers up. And the bank didn't need any key to spot the repeats.
    -> hub
+ {key_found} [Joan's file decrypts, but the top line's scrambled.]
    Callum Hughes: Rest of it fine? Then it's the IV. Use the row Joan ticked for yesterday's test gateway.
    -> hub
+ {key_found} [Decrypting gives me junk or an error.]
    Callum Hughes: Leave the key box on Hex and the mode on CBC. They're CyberChef's defaults.
    Callum Hughes: The IV box can't be empty either. And check you copied the whole file.
    Callum Hughes: Look at what the Input box says it's reading, too. If it already reads hex, don't turn the hex into anything else first.
    -> hub
+ {leak_reported and not run_sent} [The upload check keeps failing.]
    Callum Hughes: Which IV did you use? Yesterday's gives you the file the bank's already seen.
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
    Callum Hughes: Take AES Encrypt out of the recipe first, mind, or you'll only see hex.
- else:
    Callum Hughes: Did you try changing a character in Joan's file?
}
+ [I tried it. No error at all.]
    ~ tamper_done = true
    Callum Hughes: And look at the start. The first sixteen characters are garbled, and one in the next sixteen has changed too.
    Callum Hughes: It's still private, but CBC can't tell it's been changed. Someone could alter a figure and the decrypt would never tell you.
    -> hub
+ [I'll try it later.]
    Callum Hughes: No rush. It's not on the job list.
    -> hub
