// Eldritch Hacker lodge. Mei Lin Hargreaves on the phone (SE-K calls, 1 Jan 2027). inRoom ded_l_hargreaves.
// She YIELDS: new, keen, and glad of anyone who shares her subject. Fixed by character, the same in every deal.
// Pays only what her room chat already gives (hargreaves_talk_joining: the library's restricted shelf).
// The researched line unsettles her, as in the room, and sets lodge_hargreaves_going_private, the global her room
// rapport already sets; the room then says a stranger rang. Once private, neither Biscuit choice shows again.
// Sticky choices behind flags (a reload keeps variables, not read counts): the answered folklore question stays
// gone on later calls. A later call gets its own greeting.
VAR se_intel_lodge_hargreaves_date = false // Synced scenario global: her Tidings post was noted
VAR lodge_hargreaves_going_private = false // Synced scenario global: she said she'll make her page private
VAR ded_l_hargreaves_cold = false // Synced scenario global: the Cold band
VAR pq_ded_l_hargreaves_beaten = false // Synced scenario global: fought (read only together with _wronged)
VAR pq_ded_l_hargreaves_wronged = false // Synced scenario global: fought (read only together with _beaten)
VAR pq_ded_l_hargreaves_lost = false // Synced scenario global: the player lost a fight with them
VAR hargreaves_call_said_folklore = false // Contact-local, never reset: she answered it
VAR hargreaves_call_noted = false // Contact-local, never reset: the call's note was added once
VAR hargreaves_call_rang = false // Contact-local, never reset: a call got past the greeting before
VAR hargreaves_call_said_biscuit = false // Contact-local, never reset: the player raised Biscuit on a call

=== start ===
+ [(Close.)]
    #exit_conversation
    -> start

=== hargreaves_call ===
// lint: call-knot
// Refusal after a fight: the player lost it (_lost), or wronged them. After _beaten the contact's `when` gives
// "No answer" before this knot runs; _beaten stays here as a backstop.
{ pq_ded_l_hargreaves_beaten or pq_ded_l_hargreaves_wronged or pq_ded_l_hargreaves_lost:
    Please don't ring me. You hit me, and I haven't forgotten.
    #exit_conversation
    -> DONE
}
{ ded_l_hargreaves_cold:
    Sorry, you've made me a bit uneasy tonight. I'd rather not talk. Bye.
    #exit_conversation
    -> DONE
}
{
- hargreaves_call_rang and hargreaves_call_said_biscuit:
    Oh. This number again. Mei Lin speaking.
- hargreaves_call_rang:
    Hello again! Mei Lin speaking.
- else:
    Hello? Sorry, I don't know this number. Mei Lin speaking.
}
~ hargreaves_call_rang = true
-> menu

= menu
+ {not hargreaves_call_said_folklore} [I study sea folklore too. Someone said you're the person to ask.]
    ~ hargreaves_call_said_folklore = true
    Really? Oh, that's lovely. Nobody here wants to hear about sea brides.
    // The bridge's addNote does not merge duplicates: the note goes in on the first call only.
    { hargreaves_call_noted:
        Honestly, I only joined for the library. They keep the good stuff on a shelf with a lock on it.
    - else:
        ~ hargreaves_call_noted = true
        Honestly, I only joined for the library. They keep the good stuff on a shelf with a lock on it. #add_note:Mei Lin Hargreaves, on the phone\|Studies sea folklore. Chats freely with a stranger who shares the interest.
    }
    -> menu
+ {not lodge_hargreaves_going_private and se_intel_lodge_hargreaves_date} [How's Biscuit? Three today, I hear.]
    // The tag tells the engine at once; the assignment hides the choice for the rest of this call too.
    ~ lodge_hargreaves_going_private = true
    ~ hargreaves_call_said_biscuit = true
    Sorry, how do you... Oh. Tidings. Anyone can see that, can't they? From a number I don't know, that's a bit odd. #set_global:lodge_hargreaves_going_private:true
    Right. Going private. Still, thank you, I suppose.
    -> menu
+ [I'll let you go.]
    Okay! Bye! Come and say hi if you see me.
    #exit_conversation
    -> DONE
+ {not lodge_hargreaves_going_private and not se_intel_lodge_hargreaves_date} [Ask after someone at home #needs:se_intel_lodge_hargreaves_date #needs_reason:needs_call_hargreaves]
    -> menu
