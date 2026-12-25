// Mrs Moo, receptionist at Bark & Co. Pet Foods, in person at reception (NPC id mrs_moo).
// Her phone contact is a separate record (mrs_moo_phone.ink). Lines carry the record id as prefix,
// since both records share her display name.
//
// Ink completes three tasks: moo_talk (opener's last line), explain_email (right follow-up answer),
// take_cat_home (closing line). Each task's own onComplete sets the matching synced global, so this
// file never sets one: local flags tell an open chat what has just happened.

// Synced globals, read only.
VAR moo_briefed = false
VAR bark_hash_matched = false
VAR ceo_open = false
VAR laptop_open = false
VAR server_open = false
VAR carrier_found = false
VAR email_explained = false
VAR cat_home = false

// Local flags.
VAR heard_part1 = false
VAR heard_opener = false
VAR asked_code = false
VAR asked_pc = false
VAR asked_match = false
VAR asked_email_early = false
VAR asked_q1 = false
VAR q1_right = false
VAR explained_here = false
VAR fix_done = false
VAR went_home = false
VAR quiet = false

=== start ===
{ not moo_briefed and not heard_opener:
    -> opener
}
-> hub

// ---------------------------------------------------------------- opener
=== opener ===
{ heard_part1:
    mrs_moo: Where were we? Bark has her, and a courier's booked from my email for half eleven.
    -> opener_where
}
mrs_moo: Thank goodness you're here. Captain Meow was asleep on my desk at six.
mrs_moo: At seven, Professor Bark walked out of his office with a cat carrier. He told me to mind my own business.
+ [Bark? He wanted her for his advert. I said no.]
    mrs_moo: Well, he's not taking no for an answer.
+ [Where is she now?]
    mrs_moo: Still in the building, I think. He went out the front without the carrier.
+ [Hold on. Give me a moment.]
    #exit_conversation
    mrs_moo: Be quick. Come back and I'll tell you the rest.
    -> hub_q
- mrs_moo: The courier was booked from my email, and I never sent it.
mrs_moo: And my code won't open the server room any more. He's changed it.
~ heard_part1 = true
-> opener_where

=== opener_where ===
+ [Where do I start?]
    mrs_moo: His office only opens to his thumb.
+ [Hold on. Give me a moment.]
    #exit_conversation
    mrs_moo: Don't be long. Come back and I'll tell you where to start.
    -> hub_q
- mrs_moo: And Raj in IT is always moaning about Bark's passwords. Raj's office is past the open-plan.
~ heard_opener = true
#complete_task:moo_talk
mrs_moo: Message me on your phone if you get stuck.
-> hub_q

// ---------------------------------------------------------------- hub
// Every reply and goodbye comes back through hub_q, so the re-entry line below shows only when the
// player opens the chat again, never straight after a reply or a goodbye.
=== hub_q ===
~ quiet = true
-> hub

=== hub ===
// Not quiet means the chat has just been opened. heard_opener hides the opener for the rest of one
// chat only, so a lost moo_talk completion can be put right in the next.
{ not quiet:
    ~ heard_opener = false
}
{
- quiet:
    ~ quiet = false
- cat_home or went_home:
    mrs_moo: Still here? Get that poor cat home, love.
- carrier_found and not asked_q1 and not email_explained:
    mrs_moo: Is that her in the carrier? Oh, bring her here.
- not moo_briefed:
    mrs_moo: You're back. Shall I tell you what happened?
- else:
    mrs_moo: You're back. What do you need?
}
+ {not moo_briefed and not heard_opener} [What happened tonight?]
    -> opener
+ {(moo_briefed or heard_opener) and not asked_code and not server_open} [Where would he keep the new code?]
    ~ asked_code = true
    mrs_moo: Wherever he booked that courier. He does everything on his laptop, and it never leaves his office.
    -> hub_q
+ {(moo_briefed or heard_opener) and not asked_pc} [What's on your PC?]
    ~ asked_pc = true
    mrs_moo: Only the courier firm's automatic reply. Have a look.
    -> hub_q
// Face-to-face help with the match, from the day his office is open. A player whose laptop is already
// open has the word, so they are only told where it goes.
+ {ceo_open and not bark_hash_matched} [How do I match his password?]
    {
    - laptop_open:
        mrs_moo: You've been in his laptop, so put that same password through your Crypto Workstation. Raj wants it on record.
    - not asked_match:
        ~ asked_match = true
        mrs_moo: Raj never stops moaning about it. Find his memo, then have a nosey at any writing on Bark's bits and bobs.
    - else:
        mrs_moo: Try each name on your Crypto Workstation, one by one, capitals and all, till its MD5 matches his row.
    }
    -> hub_q
+ {laptop_open and not carrier_found and not asked_email_early} [That courier booking was made in your name.]
    ~ asked_email_early = true
    mrs_moo: Find Captain Meow first. Then we'll work out how he did it.
    -> hub_q
+ {carrier_found and not asked_q1 and not email_explained} [Here she is. Cold, cross and safe.]
    -> reunion
+ {asked_q1 and not q1_right and not explained_here and not email_explained} [About your email. I've had another think.]
    mrs_moo: Go on, then. How did he send it from my email?
    -> email_q
+ {q1_right and not explained_here and not email_explained} [About your row in Raj's list.]
    mrs_moo: Right. If we've the same password, how can you tell from the list?
    -> email_follow
+ {(explained_here or email_explained) and not fix_done} [About your password.]
    mrs_moo: So what do I do about it?
    -> fix
+ {(explained_here or email_explained) and not went_home and not cat_home} [Let's get her home.]
    -> home_gate
+ [I'll get going.]
    #exit_conversation
    {
    - went_home or cat_home:
        mrs_moo: Night, love.
    - carrier_found:
        mrs_moo: Right you are, love.
    - else:
        mrs_moo: Go on, then. Half eleven.
    }
    -> hub_q

// ---------------------------------------------------------------- learning check
=== reunion ===
~ asked_q1 = true
#set_global:cat_handed:true
mrs_moo: Oh, look at you. You're frozen. Come here, Captain.
mrs_moo: Now. How did he send that booking from my email? I've never told a soul my password.
-> email_q

=== email_q ===
+ [He watched you type it.]
    mrs_moo: Nobody stands behind me at this desk.
    mrs_moo: So how did he do it?
    -> email_q
+ [He reset your password.]
    mrs_moo: Then my old one would have stopped working. It hasn't.
    mrs_moo: So how did he do it?
    -> email_q
+ [Your row in Raj's list is the same as his. You've got the same password.]
    ~ q1_right = true
    mrs_moo: The same as his? Well, I never.
    mrs_moo: If we've the same password, how can you tell from the list?
    -> email_follow
+ [Let me think about that.]
    #exit_conversation
    mrs_moo: Take your time. She's warming up on my lap.
    -> hub_q

=== email_follow ===
+ [The two rows match, character for character.]
    ~ explained_here = true
    #complete_task:explain_email
    mrs_moo: Same password, same hash. Raj is always saying we need a salt.
    mrs_moo: He set my account up on my first day, and I never changed it. So he could log in as me whenever he liked.
    mrs_moo: That clears my name. So what do I do about it?
    -> fix
+ [The list shows you both used the same salt.]
    mrs_moo: Raj says there's no salt at all. With one, our rows would look different.
    mrs_moo: So how can you tell?
    -> email_follow
+ [Both rows are the same length.]
    mrs_moo: Every row is that long. Read the characters.
    mrs_moo: So how can you tell?
    -> email_follow
+ [Let me look at the list again.]
    #exit_conversation
    mrs_moo: Go on. I'll keep her warm.
    -> hub_q

// ---------------------------------------------------------------- the fix
=== fix ===
+ [Pick a long password only you know. And Raj needs salted, slow hashes.]
    ~ fix_done = true
    mrs_moo: A salt, and something slower than MD5. I'll tell Raj in the morning.
    mrs_moo: And I'll tell the board who booked that courier.
    -> home_gate
+ [Get Raj to switch the list to SHA-256.]
    mrs_moo: That's just as quick to guess. Raj wants Argon2 with a salt.
    mrs_moo: So what do I do?
    -> fix
+ [Let's talk about that later.]
    #exit_conversation
    mrs_moo: Right you are.
    -> hub_q

// ---------------------------------------------------------------- gate and point of no return
=== home_gate ===
{ not bark_hash_matched:
    mrs_moo: Before you take her, match Bark's row on your Crypto Workstation. Raj's log is what the board will believe.
    -> hub_q
}
mrs_moo: Taking her home now? Once you go, that's the night done.
-> no_return

=== no_return ===
+ [Yes. Time to take her home. #ending_check]
    -> closing
+ [Not yet.]
    mrs_moo: Right you are. Tell me when you're ready.
    -> hub_q

=== closing ===
~ went_home = true
// The credits open as soon as the task completes, so the tags are a step of their own after the line
// and run when the player taps past it. The chat runs that step on an early close or a reopen too, as
// long as it holds only tags and ends in DONE (never a line or a choice). The longer farewell is on
// the closing card (scenario.json.erb, music).
mrs_moo: Go on, get her somewhere warm. Night, Captain. Night, love.
#complete_task:take_cat_home
#exit_conversation
-> DONE
