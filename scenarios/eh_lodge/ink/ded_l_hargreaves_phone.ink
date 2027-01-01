// Eldritch Hacker lodge. Mei Lin Hargreaves on the phone (SE-K calls, 1 Jan 2027). inRoom ded_l_hargreaves.
// She YIELDS: new, keen, and glad of anyone who shares her subject. Fixed by character, the same in every deal.
// Pays only what her room chat already gives (hargreaves_talk_joining: the library's restricted shelf).
// The researched line unsettles her, as in the room, and costs nothing: no global, back to the menu.
VAR se_intel_lodge_hargreaves_date = false // Synced scenario global: her Tidings post was noted
VAR ded_l_hargreaves_cold = false // Synced scenario global: the Cold band
VAR pq_ded_l_hargreaves_beaten = false // Synced scenario global: fought (read only together with _wronged)
VAR pq_ded_l_hargreaves_wronged = false // Synced scenario global: fought (read only together with _beaten)

=== start ===
+ [(No messages.)]
    -> start

=== hargreaves_call ===
// lint: call-knot
{ pq_ded_l_hargreaves_beaten or pq_ded_l_hargreaves_wronged:
    Please don't ring me. I mean it.
    #exit_conversation
    -> DONE
}
{ ded_l_hargreaves_cold:
    Sorry, I'd rather not talk right now. Bye.
    #exit_conversation
    -> DONE
}
Hello? Sorry, I don't know this number. Mei Lin speaking.
-> menu

= menu
+ [I study sea folklore too. Someone said you're the person to ask.]
    Really? Oh, that's lovely. Nobody here wants to hear about sea brides.
    Honestly, I only joined for the library. They keep the good stuff on a shelf with a lock on it.
    #add_note:Mei Lin Hargreaves, on the phone\|Joined the Athenaeum for the library's restricted shelf. Happy to talk shop with a stranger.
    -> menu
+ {not se_intel_lodge_hargreaves_date} [Ask after someone at home #needs:se_intel_lodge_hargreaves_date #needs_reason:needs_call_tidings]
    -> menu
+ {se_intel_lodge_hargreaves_date} [How's Biscuit? Happy birthday to him.]
    Sorry, how do you... Oh. Tidings. Anyone can see that, can't they? From a number I don't know, that's a bit odd.
    Right. Going private. Still, thank you, I suppose.
    -> menu
+ [I'll let you go.]
    Okay! Bye! Come and say hi if you see me.
    #exit_conversation
    -> DONE
