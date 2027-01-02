// Kit Barlow, bosun, on the player's phone (contact kit_phone, inRoom kit, start room npcs).
// Plan: tmp/handover/se1/PHONE_CALL_PLAN.md sections 1, 2 and 8. Sticky choices only; same words in every game.
// Researched lines: s_phone_kit_stern_light (Luis's favour ask in the mess) and s_phone_kit_picks (Kit's own
// answer about lock picks). Both held: one pointer note, no more than his chat gives (cabin finds go in the captain's
// key cabinet; other way in: his cabins answer). It also sets the fact his cabins answer sets for the captain's call.
// Once he has told the player in person (kit_asked_cabins), the ask is about the cabinet itself and the pointer is how to
// get his key (given face to face only), until he has handed it over (kit_key_given).
// One held: he wants to check first. Never a code.

VAR s_phone_kit_stern_light = false
VAR s_phone_kit_picks = false
// Scenario global, set by his cabins answer in the room ink.
VAR kit_asked_cabins = false
// Mission globals his room ink also reads: his key handed over, and the captain met.
VAR kit_key_given = false
VAR cap_range_told = false
// Story stage (mission global his room ink also reads): the last act under way.
VAR pq_finale = false
// This phone story only: he has said by phone where cabin finds go; he has said how to get his key (nothing left to ask).
VAR kit_phone_cabins = false
VAR kit_phone_told = false
// Said in this call (reset at each pick-up).
VAR c_light = false
VAR c_picks = false
VAR c_weather = false

// Silent home stub: the thread shows only past calls and the Call button.
=== start ===
+ [(Close.)]
    -> start

=== call_kit ===
// lint: call-knot
~ c_light = false
~ c_picks = false
~ c_weather = false
{
- pq_finale:
    #exit_conversation
    Kit Barlow: Can't talk now, mate.
    -> DONE
- kit_phone_told or (kit_phone_cabins and kit_key_given):
    #exit_conversation
    Kit Barlow: Still busy, mate. Anything else, come and find me.
    -> DONE
- kit_phone_cabins:
    // He already knows the voice: straight to what is still open (his key), no researched lines again.
    ~ c_light = true
    ~ c_picks = true
    Kit Barlow: You again, mate. What is it this time?
    -> warm
- kit_asked_cabins:
    // They have talked about the cabins in person, so he knows who is ringing.
    Kit Barlow: Oh, it's you, mate. Make it quick, I'm meant to be working.
    -> open
}
Kit Barlow: Kit here. Make it quick, I'm meant to be working.
-> open

= open
+ {s_phone_kit_stern_light} [Luis says you've the stern light to sort tonight. #kind:say]
    -> light
+ {s_phone_kit_picks} [Did your lock picks ever come back? #kind:say]
    -> picks
+ [Owners' office here. We need the spares locker code. #kind:trick]
    #exit_conversation
    Kit Barlow: The owners can ring the captain, mate. I've lashings to check.
    -> DONE
+ [Sorry, you're busy. Another time. #kind:leave]
    -> bye
// Greyed ones last: on a phone held sideways only the first two choices show without scrolling.
+ {not s_phone_kit_stern_light} [Talk about his night's work #kind:say #needs:s_phone_kit_stern_light #needs_reason:needs_phone_kit_light]
    -> open
+ {not s_phone_kit_picks} [Ask about his tools #kind:say #needs:s_phone_kit_picks #needs_reason:needs_phone_kit_picks]
    -> open

= light
~ c_light = true
Kit Barlow: That light! Cold hands and a wet ladder, every single time. What's up?
-> warm

= picks
~ c_picks = true
Kit Barlow: Never. Last thing I lend anyone, that was. Go on, what is it?
-> warm

// Warmed up. The ask (until he has told the player in person), the other researched line if held and not said yet,
// small talk, goodbye.
= warm
+ {not kit_asked_cabins} [Turned up anything odd in the cabins? #kind:ask]
    -> ask
+ {kit_asked_cabins and not kit_key_given} [Can I look in the key cabinet? #kind:ask]
    -> ask
+ {s_phone_kit_stern_light and not c_light} [Luis says you've the stern light to sort tonight. #kind:say]
    -> light
+ {s_phone_kit_picks and not c_picks} [Did your lock picks ever come back? #kind:say]
    -> picks
+ {not c_weather} [Is the weather still turning? #kind:ask]
    ~ c_weather = true
    Kit Barlow: It's getting up. Give it an hour and we'll all know about it.
    -> warm
+ [I'll let you get on. #kind:leave]
    -> bye

= ask
{ s_phone_kit_stern_light and s_phone_kit_picks: -> told }
{ kit_asked_cabins: -> known }
{ not s_phone_kit_stern_light: -> who }
#exit_conversation
Kit Barlow: That's a big ask from someone I hardly know. Come and have a proper chat in the mess, then ring me back.
-> DONE

// They have talked in person, so he knows who is ringing; still not enough to sort it by phone.
= known
#exit_conversation
Kit Barlow: Not over the phone, mate. Come and find me in the mess and we'll sort it.
-> DONE

// Only his own answer held: he wants something from somebody else aboard.
= who
#exit_conversation
Kit Barlow: How do I know who this is, mate? Anyone in the mess could tell you what I'm on with tonight.
-> DONE

// Both researched lines held: the pointer (kept out of braces, where ink reads "|" as an alternative).
= told
{
- kit_asked_cabins and cap_range_told: -> told_key
- kit_asked_cabins: -> told_sayso
}
~ kit_phone_cabins = true
Kit Barlow: Anything I find gets locked in the captain's key cabinet, in her cabin. #add_note:Cabin finds\|Kit locks anything odd from the cabins in the captain's key cabinet. #set_global:s_phone_captain_cabinet:true #set_global:kit_asked_cabins:true
#exit_conversation
Kit Barlow: Right, back to work.
-> DONE

// He has told the player about the cabins already: how to get into the cabinet, as he says it in the mess.
= told_key
~ kit_phone_told = true
Kit Barlow: If the captain's happy, so am I. Come and find me and I'll give you my key. #add_note:Kit's cabinet key\|Kit will give you his key to the captain's key cabinet. Ask him in person.
#exit_conversation
Kit Barlow: Right, back to work.
-> DONE

= told_sayso
~ kit_phone_told = true
Kit Barlow: Talk to the captain first, in her cabin. Once she's happy with you, come and find me and I'll give you my key. #add_note:Kit's cabinet key\|Kit will give you his key to the captain's key cabinet once you've talked to the captain in her cabin. #set_global:s_phone_captain_sayso:true
#exit_conversation
Kit Barlow: Right, back to work.
-> DONE

= bye
#exit_conversation
Kit Barlow: No bother. Mind how you go.
-> DONE
