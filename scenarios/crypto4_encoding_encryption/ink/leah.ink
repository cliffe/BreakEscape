// Leah Costa, in the common room (NPC id: leah).
// Every branch tests globals or Leah's own flags, never visit counts.
// Judgements: J1 who could read Leah's line, J2 whether Sam's message is safe,
// J3 whether the poster ID is anonymous. A wrong pick costs something once,
// gets one plain correction, then the same question again.

// Scenario globals
VAR leah_line_read = false
VAR j1_right = false
VAR sam_header_read = false
VAR j2_right = false
VAR sam_line_read = false
VAR key_back = false
VAR josh_left = false
VAR pc_open = false
VAR poster_matched = false
VAR j3_right = false
VAR sam_hurt = 0
VAR id_flaw_missed = false
VAR choice_made = false

// Leah's own flags
VAR met = false
VAR gave_shot = false
VAR lent_key = false
VAR hub_quiet = false
VAR j1_missed = false
VAR j2_missed = false
VAR j2_trying = false
VAR hint_line = 0
VAR hint_j2 = 0
VAR hint_k = 0
VAR hint_door = 0
VAR hint_lab = 0

-> start

=== function ready() ===
~ return j1_right and j2_right and sam_line_read and j3_right and pc_open and poster_matched

=== start ===
{met:
    -> hub
}
~ met = true
leah: You're on Digital Help tonight? Look at the screen. #delivery: tight, trying to stay calm
leah: That's mine. I wrote it in the Year 2 chat, in the code Sam and I use.
leah: Nobody else knows that code. So it was Sam.
leah: Sam's sent me something since. It opens fine in my app, and I don't believe a word of it.
-> give_shot

=== give_shot ===
~ gave_shot = true
#give_item:notes:chat_screenshot
leah: Here's the chat. It's in your Notes now. Start with my line, the long one in the middle. Sam's are the two at the bottom.
~ hub_quiet = true
-> hub

=== hub ===
{
- hub_quiet:
    ~ hub_quiet = false
- not gave_shot:
    -> give_shot
- (leah_line_read or josh_left) and not j1_right:
    -> j1
- j1_right and sam_header_read and not j2_right:
    -> j2
- j2_right and not lent_key:
    -> lend_key
- sam_line_read and not key_back:
    -> key_return
- poster_matched and not j3_right:
    -> j3
- else:
    -> next_step ->
}
+ {not choice_made and not ready()} [I'm stuck. Any ideas?]
    -> stuck
+ {leah_line_read and not josh_left} [What's the Lab 3 code?]
    -> door_hint
+ {josh_left and not choice_made} [What about Josh? He was just in Lab 3.]
    -> waiting
+ [Give me a minute.]
    leah: I'm not going anywhere.
    #exit_conversation
    ~ hub_quiet = true
    -> hub

// The next step, said plainly. Text only, so it is safe as a tunnel.
=== next_step ===
{
- not (leah_line_read or josh_left):
    leah: Start with my line in the screenshot.
- not sam_header_read:
    leah: Now Sam's message, the two lines at the bottom. Use the laptop's own window, so I can see it too.
- not sam_line_read:
    leah: You still haven't read Sam's message with my key. Use the laptop's own window, so I can see it too.
- not josh_left:
    leah: Lab 3 next. The code's in my line.
- not pc_open:
    leah: That shared PC in Lab 3. See what's on it.
- not poster_matched:
    leah: That poster ID on the screen. Can you work out whose username made it?
- not choice_made:
    leah: Josh is over there. Let's talk to him.
- else:
    leah: I'll see you in the foyer.
}
->->

// J1: who could read Leah's line?
=== j1 ===
leah: So who could have read that?
+ [Anyone in the year chat could.]
    ~ j1_right = true
    #complete_task:read_leah_line
    #complete_task:tell_who_could_read
    leah: The whole year, then. Brilliant. #delivery: flat, stung
    leah: So it might not be Sam at all.
    -> hub
+ [Only Sam. It's your shared code.]
    -> j1_wrong
+ [Nobody, not without cracking it.]
    -> j1_wrong

=== j1_wrong ===
{not j1_missed:
    ~ j1_missed = true
    leah: Then it was Sam. I'm telling Sam I know.
    ~ sam_hurt = sam_hurt + 1
}
leah: Hang on. You read it with no key at all, just on your laptop.
-> j1

// J2: can anyone read Sam's new message? Opens once the header decode is seen.
=== j2 ===
// The game can't see the second line, so once the player has gone to try it, don't ask again.
{not j2_missed and not j2_trying:
    leah: Try Sam's second line as well, not just the first.
}
leah: If our code was that easy, can anyone read Sam's new one?
+ [No. It's encrypted. It needs a key.]
    ~ j2_right = true
    #complete_task:judge_sam_message
    leah: Then you'll want mine.
    -> hub
+ [Yes. It's only Base64. Anyone could.]
    -> j2_wrong(1)
+ [No. It's hashed. Nobody ever could.]
    -> j2_wrong(2)
+ [Hang on, let me try the second line.]
    leah: Go on.
    ~ j2_trying = true
    #exit_conversation
    ~ hub_quiet = true
    -> hub

=== j2_wrong(pick) ===
{not j2_missed:
    ~ j2_missed = true
    leah: Then Sam's app is a waste of time. I'm telling Sam so.
    ~ sam_hurt = sam_hurt + 1
}
{pick == 1:
    leah: Wait, no. Try From Base64 on the second line. It comes out as junk.
- else:
    leah: Wait, no. It opens on my phone with the key. A hash never would.
}
-> j2

// Step K: Leah lends the key note.
=== lend_key ===
~ lent_key = true
#give_item:notes:leah_key_note
#unlock_task:read_sam_with_key
leah: Here, see for yourself. Then I want that back.
~ hub_quiet = true
-> hub

// Plan name "key_back"; renamed because a knot can't share a name with the global.
=== key_return ===
leah: Done? Can I have that back, then?
~ key_back = true
leah: Fine. I'm starting to believe it. #delivery: grudging, quietly
-> hub

// J3: is the poster ID anonymous? Opens only on the hash match.
=== j3 ===
leah: The page says nobody can tell who posted. True?
+ [No. Anyone with the usernames can match it.]
    ~ j3_right = true
    #complete_task:judge_poster_id
    leah: So anyone who posts on there can be traced.
    {id_flaw_missed:
        leah: I'll message Dr Rashid again and put him right.
    - else:
        leah: Dr Rashid needs to hear that.
    }
    -> hub
+ [No. The page can turn the ID back into a name.]
    -> j3_wrong(1)
+ [Yes. Nobody can turn a hash back, so it's safe.]
    -> j3_wrong(2)

=== j3_wrong(pick) ===
{not id_flaw_missed:
    ~ id_flaw_missed = true
    {pick == 1:
        leah: So only whoever runs the page could do that. Fine by me. I'm messaging Dr Rashid that the page is sound.
    - else:
        leah: Good. I'm messaging Dr Rashid that the page is sound.
    }
}
{pick == 1:
    leah: You couldn't turn the example back, though. You had to hash names and compare.
- else:
    leah: You just traced it, though. You hashed the names on the sheet.
}
-> j3

// Hints for whichever step the hub names. Each ask goes one layer deeper.
=== stuck ===
{
- not (leah_line_read or josh_left):
    ~ hint_line = hint_line + 1
    {
    - hint_line == 1:
        leah: Look at which characters it uses. Base64 often ends with an equals sign.
    - hint_line == 2:
        leah: Letters, digits, plus and slash, and an equals sign at the end. That's Base64. It only writes bytes as text, so there's no key.
    - else:
        leah: Copy my line, paste it into CyberChef on your laptop, and add From Base64.
    }
- not sam_header_read:
    ~ hint_j2 = hint_j2 + 1
    {
    - hint_j2 == 1:
        leah: Same as mine, both lines, one at a time.
    - hint_j2 == 2:
        leah: Base64 is only a wrapper. If what comes out isn't text, there's something else underneath.
    - else:
        leah: From Base64 on each of Sam's lines, here on the laptop, and look at what comes out.
    }
- not sam_line_read:
    ~ hint_k = hint_k + 1
    {
    - hint_k == 1:
        leah: From Base64 turns Sam's second line into raw bytes, not hex. Check what AES Decrypt expects.
    - hint_k == 2:
        leah: Second line only. From Base64 first, then AES Decrypt with my key and IV, and set its Input to Raw. #delivery: say IV as the letters I V
        leah: Leave the rest alone.
    - else:
        leah: Check the key and IV went in whole. Sam says if only the start comes out as junk, the IV's wrong. #delivery: say IV as the letters I V
        ~ hint_k = 1
    }
- not josh_left:
    -> door_hint
- not pc_open or not poster_matched:
    ~ hint_lab = hint_lab + 1
    {
    - hint_lab == 1:
        leah: Text Sam. Sam's better at this than me.
    - else:
        leah: Sam's on your phone. And use the laptop's own window, so I can see it too.
    }
- else:
    leah: Nothing left but Josh.
}
// Straight back to the choices: no reminder after a hint.
~ hub_quiet = true
-> hub

=== door_hint ===
~ hint_door = hint_door + 1
{
- hint_door == 1:
    leah: I sent it to Sam on Monday. It's in that line.
- else:
    leah: The bit the page didn't quote. Type it exactly as it's written.
}
~ hub_quiet = true
-> hub

// Before Josh: name what's still missing.
=== waiting ===
{
- ready():
    leah: Let's ask him. I'm right behind you.
- not sam_line_read:
    leah: Not till you've read Sam's message.
- not pc_open:
    leah: Not till we know what's on that shared PC.
- else:
    leah: Not till we know whose ID that is.
}
~ hub_quiet = true
-> hub
