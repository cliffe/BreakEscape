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
VAR laptop_open = false
VAR carrier_found = false
VAR email_explained = false
VAR cat_home = false

// Local flags.
VAR heard_part1 = false
VAR heard_opener = false
VAR asked_code = false
VAR asked_pc = false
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
    mrs_moo: Still in the building, I think. He's not let her out of his sight.
+ [Hold on. Give me a moment.]
    #exit_conversation
    mrs_moo: Be quick. Come back and I'll tell you the rest.
    -> hub_q
- mrs_moo: There's a courier booked for half eleven, to collect a parcel from the server room.
mrs_moo: It was booked from my email. I never sent it. And he's changed the server room code.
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
mrs_moo: I'll text you so you've got my number. Message me if you get stuck.
-> hub_q

// ---------------------------------------------------------------- hub
// Every reply and goodbye comes back through hub_q, so the re-entry line below shows only when the
// player opens the chat again, never straight after a reply or a goodbye.
=== hub_q ===
~ quiet = true
-> hub

=== hub ===
{
- quiet:
    ~ quiet = false
- cat_home or went_home:
    mrs_moo: Still here? Get that poor cat home, love.
- carrier_found and not asked_q1 and not email_explained:
    mrs_moo: Is that her in the carrier? Oh, bring her here.
- not moo_briefed and not heard_opener:
    mrs_moo: You're back. Shall I tell you what happened?
- else:
    mrs_moo: You're back. What do you need?
}
+ {not moo_briefed and not heard_opener} [What happened tonight?]
    -> opener
+ {(moo_briefed or heard_opener) and not asked_code} [Where would he keep the new code?]
    ~ asked_code = true
    mrs_moo: Wherever he booked that courier. He does everything on his laptop, and it never leaves his office.
    -> hub_q
+ {(moo_briefed or heard_opener) and not asked_pc} [What's on your PC?]
    ~ asked_pc = true
    mrs_moo: Only the courier firm's automatic reply. My sent copy's gone, so he must have deleted it. Have a look.
    -> hub_q
+ {laptop_open and not carrier_found and not asked_email_early} [How did he use your email?]
    ~ asked_email_early = true
    mrs_moo: Find Captain Meow first. Then I'll show you what's odd about my account.
    -> hub_q
+ {carrier_found and not asked_q1 and not email_explained} [Here she is. Cold, cross and safe.]
    -> reunion
+ {asked_q1 and not q1_right and not explained_here and not email_explained} [About your email. Ask me again.]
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
    { went_home or cat_home:
        mrs_moo: Night, love.
    - else:
        mrs_moo: Go on, then. Half eleven.
    }
    -> hub_q

// ---------------------------------------------------------------- learning check
=== reunion ===
~ asked_q1 = true
mrs_moo: Oh, look at you. You're frozen. Come here, Captain.
mrs_moo: Now. How did he send that booking from my email? I've never told anyone my password.
-> email_q

=== email_q ===
+ [He watched you type it.]
    mrs_moo: Nobody stands behind me at this desk. That doesn't explain my row in Raj's list.
    mrs_moo: So how did he do it?
    -> email_q
+ [He reset your password.]
    mrs_moo: Then my old one would have stopped working. It hasn't. That doesn't explain my row in Raj's list.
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
    mrs_moo: Same password, same hash, and no salt to make them differ. You've shown how he did it.
    mrs_moo: He set my account up on my first day. I never changed it. So he could log in as me whenever he liked.
    mrs_moo: That clears my name. So what do I do about it?
    -> fix
+ [The list shows you both used the same salt.]
    mrs_moo: There's no salt at all. With one, our rows would look different.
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
    mrs_moo: Raj's memo says a plain hash falls just as fast. He wants Argon2 with a salt.
    mrs_moo: So what do I do?
    -> fix
+ [Let's talk about that later.]
    #exit_conversation
    mrs_moo: Right you are.
    -> hub_q

// ---------------------------------------------------------------- gate and point of no return
=== home_gate ===
{ not bark_hash_matched:
    mrs_moo: Raj needs his proof before the board will fix that list. Match Bark's row on your station first, so it's logged.
    mrs_moo: A browser tab isn't logged. Come back when it's done.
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
mrs_moo: Go on, get her somewhere warm. The courier can collect an empty room.
mrs_moo: You cleared my name, and Raj has his proof. The board hears all of it in the morning.
#complete_task:take_cat_home
#exit_conversation
mrs_moo: Night, Captain. Night, love. Thank you.
-> hub_q
