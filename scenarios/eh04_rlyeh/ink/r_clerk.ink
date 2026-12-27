// Radio clerk: the radio clerk on the camp's supply ship, heard on the bridge radio. Bored,
// pedantic. The con: call as the Skerry with her call sign (fixed, on `skerry_card` in the
// chart-table locker). It gives the hut key box code and nothing else. Keep the conditions and
// tags on `con` and `code`.

VAR clerk_con_won = false
VAR clerk_code_given = false
VAR clerk_left = false

=== start ===
{ clerk_left: -> hub }
{ clerk_code_given:
    Radio clerk: You again. You've had your code.
    -> hub
}
Radio clerk: Supply ship, radio room. Go ahead.
-> hub

=== hub ===
{ clerk_left:
    ~ clerk_left = false
    Radio clerk: Radio room. Go ahead.
}
-> topics

= topics
+ {not clerk_con_won} [Supply ship, come in.] -> who
+ {clerk_con_won and not clerk_code_given} [What's the code for the key box at the lab hut?] -> code
+ [Over and out.]
    ~ clerk_left = true
    #exit_conversation
    Radio clerk: Out.
    -> hub.topics

=== who ===
+ [This is the Patience Orme.]
    ~ clerk_left = true
    #exit_conversation
    Radio clerk: The Orme? We don't talk to the Orme. Out.
    -> hub.topics
+ [This is the Skerry.]
    Radio clerk: Is it. Call sign?
    -> call_sign
+ [This is the charterer.]
    ~ clerk_left = true
    #exit_conversation
    Radio clerk: We don't talk to the charterer. Out.
    -> hub.topics

=== call_sign ===
+ [Two Sierra Kilo Yankee.] -> wrong_sign
+ [Two Sierra Romeo Kilo.] -> wrong_sign
+ [Two Sierra Kilo Romeo.] -> con
+ [I don't have it to hand.]
    ~ clerk_left = true
    #exit_conversation
    Radio clerk: Then you're not the Skerry, are you. Out.
    -> hub.topics

// One choice after the refusal, so it can be read before the call closes.
=== wrong_sign ===
~ clerk_left = true
Radio clerk: Sorry, that's not the call sign I have for the Skerry. Check it and call me back. Out.
+ [(Hang up.)]
    #exit_conversation
    -> hub.topics

=== con ===
#set_global:clerk_con_won:true
~ clerk_con_won = true
~ clerk_left = false
Radio clerk: Two Sierra Kilo Romeo. Fine. Thought you'd sunk. What is it?
-> hub

=== code ===
#set_global:clerk_code_given:true
~ clerk_code_given = true
#give_item:notes:hut_box_code_note
Radio clerk: Locked yourselves out, have you. Here's the code. Don't make me read it twice.
-> hub
