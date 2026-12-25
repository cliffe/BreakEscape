// Mrs Moo's phone contact (NPC id mrs_moo_phone): a text thread with layered hints.
// Texts sent by events live in the mission file. This file only answers when the player asks:
// a nudge first, then more, then the recipe, for whatever step the player is on now.
// It sets no globals and completes no tasks.

// Synced globals, read only.
VAR moo_briefed = false
VAR ceo_open = false
VAR bark_hash_matched = false
VAR laptop_open = false
VAR server_open = false
VAR carrier_found = false
VAR cat_handed = false
VAR email_explained = false
VAR cat_home = false

// How many hint layers she has given for each step.
VAR h_office = 0
VAR h_hash = 0
VAR h_laptop = 0
VAR h_server = 0
VAR h_carrier = 0
VAR h_email = 0
VAR h_home = 0
VAR h_brief = 0

=== start ===
-> hub

=== hub ===
~ temp s = stage()
~ temp n = given(s)
~ temp m = layers(s)
+ {m > 0 and n == 0} [I'm stuck. Any pointers?]
    -> give(1)
+ {n == 1 and m >= 2} [Can you tell me a bit more?]
    -> give(2)
+ {n == 2 and m >= 3} [Just tell me what to do.]
    -> give(3)
+ {m > 0 and n >= m} [Say that last tip again?]
    -> give(n)
+ [(Close.)]
    #exit_conversation
    -> hub

// Gives the wanted layer for the step the player is on now. A choice left on screen from an
// earlier step never skips ahead: it gives the next layer that step has not had yet.
=== give(want) ===
~ temp s = stage()
~ temp n = given(s)
~ temp m = layers(s)
~ temp k = want
{ k > n + 1:
    ~ k = n + 1
}
{ k > m:
    ~ k = m
}
{ k < 1:
    ~ k = 1
}
{ k > n:
    ~ record(s, k)
}
-> say(s, k)

// 0 not briefed, 1 office door, 2 hash, 3 laptop, 4 server door, 5 find her,
// 6 email question, 7 bring her home, 8 done.
=== function stage() ===
{
- cat_home:
    ~ return 8
- not moo_briefed:
    ~ return 0
- not ceo_open:
    ~ return 1
- not laptop_open and not bark_hash_matched:
    ~ return 2
- not laptop_open:
    ~ return 3
- not server_open:
    ~ return 4
- not carrier_found:
    ~ return 5
- not email_explained:
    ~ return 6
- not bark_hash_matched:
    ~ return 2
- else:
    ~ return 7
}

=== function layers(s) ===
{
// With the laptop already open there is one thing to say about the hash, so one layer.
- s == 2 and laptop_open:
    ~ return 1
- s == 1 or s == 2 or s == 3 or s == 4 or s == 6:
    ~ return 3
- s == 8:
    ~ return 0
- else:
    ~ return 1
}

=== function given(s) ===
{
- s == 0:
    ~ return h_brief
- s == 1:
    ~ return h_office
- s == 2:
    ~ return h_hash
- s == 3:
    ~ return h_laptop
- s == 4:
    ~ return h_server
- s == 5:
    ~ return h_carrier
- s == 6:
    ~ return h_email
- s == 7:
    ~ return h_home
- else:
    ~ return 0
}

=== function record(s, k) ===
{
- s == 0:
    ~ h_brief = k
- s == 1:
    ~ h_office = k
- s == 2:
    ~ h_hash = k
- s == 3:
    ~ h_laptop = k
- s == 4:
    ~ h_server = k
- s == 5:
    ~ h_carrier = k
- s == 6:
    ~ h_email = k
- s == 7:
    ~ h_home = k
}

=== say(s, k) ===
{
- s == 0:
    Come and see me at reception first. I'll tell you what happened.
- s == 1 and k == 1:
    His office reads his print. Where would he have left one tonight?
- s == 1 and k == 2:
    Prints stay on smooth things people hold.
    Dust something of his with your kit, lift the print, then use it at the reader.
- s == 1 and k == 3:
    His mug's on a desk in the open-plan office. Dust that.
- s == 2 and laptop_open:
    Raj still needs his proof. Put the password that opened his laptop through your Crypto Workstation.
- s == 2 and k == 1:
    Raj keeps an old list of logins in the IT office. Read his memo.
- s == 2 and k == 2:
    The list keeps each password as an MD5 hash. You can't undo a hash, but you can hash a guess and compare.
    Raj says Bark uses names written on things in his own office. One word, spelled as it is there.
    Type one into CyberChef on your Crypto Workstation and add MD5: a tap, or a double-click with a mouse. Then compare with Bark's row.
- s == 2 and k == 3:
    Read everything in his office with writing on it. Some have more than one name.
    Hash one name at a time, capital first, with no space or new line after it.
    When the output is Bark's row, that word is his password.
- s == 3 and k == 1:
    You've matched Bark's row. His laptop shows the same login.
- s == 3 and k == 2:
    Whatever word made Bark's row on your Crypto Workstation is the password.
- s == 3 and k == 3:
    Type that word at the laptop exactly as you hashed it, capital first.
- s == 4 and k == 1:
    The courier needs a way into the server room. Bark must have given them one.
- s == 4 and k == 2:
    Read what's open on his laptop.
- s == 4 and k == 3:
    The courier booking page gives the door code. Type it at the server room keypad.
- s == 5:
    She'll be in the server room. Look between the racks.
- s == 6 and k == 1 and cat_handed:
    Have another look at Raj's list. It'll show how he got into my email.
- s == 6 and k == 1:
    Bring her to me at reception. I've a question about my email, and Raj's list holds the answer.
- s == 6 and k == 2:
    With no salt, the same password always gives the same hash.
- s == 6 and k == 3:
    Find the row that matches Bark's, character for character.
- s == 7:
    Come to reception and tell me when you're taking her home.
}
-> hub
