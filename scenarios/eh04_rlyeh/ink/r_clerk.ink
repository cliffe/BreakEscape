// Radio clerk: the radio clerk on the camp's supply ship, heard on the bridge radio. Bored,
// pedantic. The con: call as the Skerry with her call sign (fixed, on `skerry_card`, the Skerry's
// papers lying on the bridge chart table). It gives the hut key box code and nothing else. Keep the conditions and
// tags on `con` and `code`.

VAR clerk_con_won = false
VAR clerk_code_given = false
VAR back = 0      // 0 nothing; 1 wordless goodbye just said; 2 next call opens with a return line

=== start ===
{ back == 0:
    { clerk_code_given:
        Radio clerk: You again. You've had your code.
    - else:
        Radio clerk: Supply ship, radio room. Go ahead.
    }
}
-> hub

=== hub ===
{
- back == 2:
    ~ back = 0
    Radio clerk: {&Radio room. Go ahead.|Supply ship. Make it quick.|Radio room, still here. What is it?}
- back == 1:
    ~ back = 2
}
-> topics

= topics
+ {not clerk_con_won} [Supply ship, come in. #kind:say] -> who
* {clerk_con_won and not clerk_code_given} [What's the code for the key box at the lab hut? #kind:ask] -> code
+ [Over and out. #kind:leave]
    ~ back = 2
    Radio clerk: Out. #exit_conversation
    -> hub

=== who ===
+ [This is the Patience Orme. #kind:say]
    ~ back = 2
    Radio clerk: The Orme? We don't talk to the Orme. Out. #exit_conversation
    -> hub
+ [This is the Skerry. #kind:trick]
    Radio clerk: Is it. Call sign?
    -> call_sign
+ [This is the charterer. #kind:trick]
    ~ back = 2
    Radio clerk: We don't talk to the charterer. Out. #exit_conversation
    -> hub

=== call_sign ===
+ [Two Sierra Kilo Yankee. #kind:trick] -> wrong_sign
+ [Two Sierra Romeo Kilo. #kind:trick] -> wrong_sign
+ [Two Sierra Kilo Romeo. #kind:trick] -> con
+ [I don't have it to hand. #kind:leave]
    ~ back = 2
    Radio clerk: Then you're not the Skerry, are you. Out. #exit_conversation
    -> hub

// One choice after the refusal, so it can be read before the call closes. The hang-up is wordless.
=== wrong_sign ===
Radio clerk: Sorry, that's not the call sign I have for the Skerry. Check it and call me back. Out.
+ [(Hang up.) #kind:leave]
    ~ back = 1
    #exit_conversation
    -> hub

=== con ===
#set_global:clerk_con_won:true
~ clerk_con_won = true
Radio clerk: Two Sierra Kilo Romeo. Fine. Thought you'd sunk. What is it?
-> hub

=== code ===
#set_global:clerk_code_given:true
~ clerk_code_given = true
#give_item:notes:hut_box_code_note
Radio clerk: Locked yourselves out, have you. Here's the code. Don't make me read it twice.
-> hub
