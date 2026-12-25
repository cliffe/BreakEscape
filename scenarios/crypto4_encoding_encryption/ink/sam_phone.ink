// Sam Mehta, by text on the player's phone (NPC id: sam). No speaker prefix.
// Sam's texts arrive from event mappings; tapping one plays its knot, and
// opening the thread by hand runs the hub, which routes to any knot not yet
// played, oldest first. Each knot plays once (its seen flag), then the hub.
// The hub holds choices only. Hints follow the earliest required step still open.
// No pronoun for Sam anywhere.

// Scenario globals
VAR leah_line_read = false
VAR j1_right = false
VAR sam_header_read = false
VAR j2_right = false
VAR sam_line_read = false
VAR josh_left = false
VAR pc_open = false
VAR second_post_up = false
VAR poster_matched = false
VAR j3_right = false
VAR sam_hurt = 0
VAR choice_report = false
VAR choice_apology = false
VAR choice_made = false

// Sam's own flags
VAR seen_hello = false
VAR seen_hurt1 = false
VAR seen_hurt2 = false
VAR seen_read = false
VAR seen_second = false
VAR seen_last = false
VAR hint_hex = 0
VAR hint_md5 = 0

-> start

=== start ===
-> hub

=== hub ===
{
- not seen_hello:
    -> hello
- sam_hurt >= 1 and not seen_hurt1:
    -> hurt_1
- sam_hurt >= 2 and not seen_hurt2:
    -> hurt_2
- sam_line_read and not seen_read:
    -> read_it
- second_post_up and not seen_second:
    -> second_post
- choice_made and not seen_last:
    -> last
}
+ {not choice_made} [I'm stuck. Any tips?]
    -> hints
+ [Talk later.]
    OK. I'm here.
    #exit_conversation
    -> hub

// About a minute in. Works whether or not Sam's first text has arrived.
=== hello ===
{seen_hello:
    -> hub
}
~ seen_hello = true
+ [Hi Sam. Leah's here with me.]
    Is she OK? She won't answer me.
    Someone put her message on Confessions, and she thinks it was me. It wasn't.
    I'm around if you get stuck.
    -> hub
+ [Sam? What's going on with you and Leah?]
    She thinks I posted her message on Confessions. I didn't.
    Help her, yeah? I'm around if you get stuck.
    -> hub

// One knot per hurt level: either wrong judgement can cause either.
=== hurt_1 ===
{seen_hurt1:
    -> hub
}
~ seen_hurt1 = true
+ [Sorry. I got that wrong, and I've put her right.]
    OK. Thanks for saying.
    Just check what it really is before you tell her, yeah?
    -> hub
+ [It's a mess tonight. I'm on it.]
    Please check first. She's upset enough already.
    -> hub

=== hurt_2 ===
{seen_hurt2:
    -> hub
}
~ seen_hurt2 = true
+ [I know. I'm sorry. I've put her right again.]
    Alright. I'm still on her side, whatever she thinks of me right now.
    -> hub
+ [I'll check properly from now on.]
    Thanks. I'm still on her side, whatever she thinks of me right now.
    -> hub

// On sam_line_read.
=== read_it ===
{seen_read:
    -> hub
}
~ seen_read = true
+ [I did. I believe you.]
    Thank you. Honestly.
    -> hub
+ [Leah's still not sure.]
    She will be. Give her time.
    -> hub

// On the shared PC opening: the second post goes up.
=== second_post ===
{seen_second:
    -> hub
}
~ seen_second = true
+ [Not yet. I'm on the shared PC in Lab 3.]
    Anything on there that says who?
    -> hub
+ [What does it say?]
    Something about Year 2's code not being secret. Whoever it is, they're still at it.
    -> hub

// On choice_made: Sam is in the foyer with Leah.
=== last ===
{seen_last:
    -> hub
}
~ seen_last = true
+ [On my way.]
    {
    - sam_hurt == 0:
        Leah's nearly smiling. Come down.
    - sam_hurt == 1:
        We're talking again. Come down.
    - else:
        She's said sorry. We're OK, I think. Come down.
    }
    {choice_apology:
        Josh just messaged me to say sorry. Weird, but fine.
    - else:
        Glad Dr Rashid's got it.
    }
    -> hub

// Hints for the earliest required step still open. Lab steps get three layers.
=== hints ===
{
- josh_left and not pc_open:
    ~ hint_hex = hint_hex + 1
    {
    - hint_hex == 1:
        That notice by the PC? Count the different characters it uses.
    - hint_hex == 2:
        Only 0 to 9 and a to f, two per byte. That's hex. No key.
    - else:
        Copy it into CyberChef and add From Hex (on a touchscreen, double-tap it). Then type the password it shows.
    }
- pc_open and not poster_matched:
    ~ hint_md5 = hint_md5 + 1
    {
    - hint_md5 == 1:
        Can you turn the example ID back into the name?
    - hint_md5 == 2:
        An ID made from a name with no key is a hash. You can't undo it, but you can hash a guess and compare.
        The usual 32-character one is MD5. The page shows only the first 12.
    - else:
        MD5 in CyberChef, in the laptop's own window. One username exactly as it is on the sheet, lower case, nothing after it.
        On a phone, check it hasn't added a capital or a new line. Then compare the first 12 characters with the poster ID.
        If Output is cut off, tap its enlarge icon.
    }
- not (leah_line_read or josh_left) or not j1_right or not sam_header_read or not j2_right or not sam_line_read:
    Leah's the one for that. Ask her, she'll know what's next.
- not josh_left:
    Lab 3 first. Leah knows where the door code is.
- not j3_right:
    Tell Leah what you found. She's waiting.
- else:
    Leah wants a word with Josh. Go with her.
}
-> hub
