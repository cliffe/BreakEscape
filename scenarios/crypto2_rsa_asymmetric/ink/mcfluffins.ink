// Mayor McFluffins, phone contact. Text thread, not voiced.
// Milestone texts come from the mission file (tmp/handover/pi1/crypto2build/SLICE4A.md), never from here.
// The hint hub offers only the current step, chosen from the milestone globals, furthest first,
// so a step finished out of order still moves the hints on. Three layers, each only when asked.
// No values here: every number changes per game.

VAR c2_m1_briefcase = false
VAR c2_m2_servers = false
VAR c2_m3_closet = false
VAR c2_m4_office = false
VAR c2_curse_broken = false
VAR c2_julie_read = false
VAR c2_sig_checked = false

=== function stage() ===
{ c2_curse_broken:
    ~ return 6
}
{ c2_m4_office:
    ~ return 5
}
{ c2_m3_closet:
    ~ return 4
}
{ c2_m2_servers:
    ~ return 3
}
{ c2_m1_briefcase:
    ~ return 2
}
~ return 1

=== start ===
You're inside the town hall? First person in a week.
Tim and Julie locked it. While it stays locked, everyone in the square turns into a llama. You will too.
Start with Tim's desk. He writes everything down.
If you get stuck, tell me. I'll help a bit at a time.
-> hub

=== hub ===
+ {stage() == 1} [I'm stuck on the briefcase.]
    -> hint_1
+ {stage() == 2} [I'm stuck on the server room door.]
    -> hint_2
+ {stage() == 3} [I can't read Julie's message.]
    -> hint_3
+ {stage() == 4} [I can't tell which signature is yours.]
    -> hint_4
+ {stage() == 5} [I'm stuck on your safe.]
    -> hint_5
+ [(Close.)]
    #exit_conversation
    -> hub

// ---- Step 1: the shared key (briefcase) ----
=== hint_1 ===
Tim and Julie both made the same key without ever sending it. The chat on Tim's computer says how.
+ [Still stuck. How do I work it out?]
    -> method_1
+ [Thanks, that's enough.]
    -> hub

=== method_1 ===
Shared key = Julie's public key to the power of Tim's private number, remainder after dividing by p. p is on Tim's computer.
+ [Just tell me what to do.]
    -> last_1
+ [Thanks, that's enough.]
    -> hub

=== last_1 ===
Start from Julie's number on her postcard.
Multiply by it, take the remainder by p, and repeat until you've used it as many times as Tim's sticky note says.
Type the last remainder into the briefcase.
-> hub

// ---- Step 2: lock a number with a public key (server room door) ----
=== hint_2 ===
The plate by the door says what it wants: my staff number, locked with the door's public key.
+ [Still stuck. How do I work it out?]
    -> method_2
+ [Thanks, that's enough.]
    -> hub

=== method_2 ===
Raise the staff number on my badge to the power e, then take the remainder after dividing by n. Both are on the plate.
+ [Just tell me what to do.]
    -> last_2
+ [Thanks, that's enough.]
    -> hub

=== last_2 ===
Start with my staff number. Multiply by it again and take the remainder by n.
Repeat until you've used my number e times.
Type the last remainder into the server room keypad.
-> hub

// ---- Step 3: read a message with a leaked private key (Julie's message) ----
=== hint_3 ===
{c2_julie_read:
    You've read it. The closet code is in Julie's message: type it on the closet door.
- else:
    Julie locked that message with Tim's public key, so only his private key reads it. Look around the server room.
}
+ [Still stuck. How do I work it out?]
    -> method_3
+ [Thanks, that's enough.]
    -> hub

=== method_3 ===
Open the Crypto Analysis Station. In CyberChef: From Base64, then RSA Decrypt.
Julie's message is the input. Tim's private key goes in the RSA Private Key box.
+ [Just tell me what to do.]
    -> last_3
+ [Thanks, that's enough.]
    -> hub

=== last_3 ===
Delete what's already in the RSA Private Key box.
Paste key note 1, then key note 2 straight after it.
Leave the other settings alone. The closet code is in the output.
-> hub

// ---- Step 4: tell the real signature from copied ones (key cabinet) ----
=== hint_4 ===
{c2_sig_checked:
    One of them passed. Its first four characters open the key cabinet, in lower case.
- else:
    My public key checks a signature against the words it was made for. The order's words are on the framed notice.
}
+ [Still stuck. How do I work it out?]
    -> method_4
+ [Thanks, that's enough.]
    -> hub

=== method_4 ===
On the station, in CyberChef: From Hex, then RSA Verify.
A slip goes in the input and my public key in the key box.
The order's words go in Message, and Message Digest Algorithm must be SHA-256, as the notice says.
+ [Just tell me what to do.]
    -> last_4
+ [Thanks, that's enough.]
    -> hub

=== last_4 ===
Use the station's own window, not a new tab.
Delete what's in the key box, paste my public key, and set the digest to SHA-256.
Try each slip. Type the first four characters of the one that says Verified OK into the key cabinet, in lower case.
Its key opens my office.
-> hub

// ---- Step 5: rebuild a private key from a weak public one (safe) ----
=== hint_5 ===
The safe wants the private key for the door plate's public key. It's built from the two primes inside n.
+ [Still stuck. How do I work it out?]
    -> method_5
+ [Thanks, that's enough.]
    -> hub

=== method_5 ===
n, e and the locked value are on the terminal in my office.
Split n into its two primes: try dividing by 2, 3, 5, 7 and upwards until one goes in evenly.
Then follow the Worked Example: phi, then d, then unlock the value. The code is d, then what you unlocked.
+ [Just tell me what to do.]
    -> last_5
+ [Thanks, that's enough.]
    -> hub

=== last_5 ===
Write d as a sum of 1, 2, 4, 8 and 16.
Square the value up to the biggest of those, taking the remainder by n each time.
Multiply together the squares you need, remainder by n each time.
Type d, then that last remainder, into the safe with no spaces.
-> hub
