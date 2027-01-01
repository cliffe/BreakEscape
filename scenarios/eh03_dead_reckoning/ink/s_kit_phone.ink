// Kit Barlow, bosun, on the player's phone (contact kit_phone, inRoom kit). Not wired in yet.
// Plan: tmp/handover/se1/PHONE_CALL_PLAN.md sections 1, 2 and 8. Sticky choices only; same words in every game.
// Researched lines: se_intel_s_kit_stern_light (Luis's favour ask in the mess) and se_intel_s_kit_picks (Kit's own
// answer about lock picks). Both held: one pointer note, no more than his chat gives (cabin finds go in the captain's
// key cabinet; other way in: his cabins answer). It also sets the fact his cabins answer sets for the captain's call.
// Once he has told the player in person (kit_asked_cabins), the ask is gone, so he never says it twice.
// One held: he wants to check first. Never a code.

VAR se_intel_s_kit_stern_light = false
VAR se_intel_s_kit_picks = false
// Scenario global, set by his cabins answer in the room ink.
VAR kit_asked_cabins = false
// Story stage (mission global his room ink also reads): the last act under way.
VAR pq_finale = false
// This phone story only: the pointer was given.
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
    Kit: Can't talk now. Later.
    -> DONE
- kit_phone_told:
    #exit_conversation
    Kit: Still busy, mate. Anything else, come and find me.
    -> DONE
}
Kit: Kit here. Make it quick, I'm meant to be working.
-> open

= open
+ {not se_intel_s_kit_stern_light} [Talk about his night's work #kind:say #needs:se_intel_s_kit_stern_light #needs_reason:needs_phone_kit_light]
    -> open
+ {se_intel_s_kit_stern_light} [Luis says you've the stern light to sort tonight. #kind:say]
    -> light
+ {not se_intel_s_kit_picks} [Ask after something he lost #kind:say #needs:se_intel_s_kit_picks #needs_reason:needs_phone_kit_picks]
    -> open
+ {se_intel_s_kit_picks} [Did your lock picks ever come back? #kind:say]
    -> picks
+ [Owners' office here. We need the spares locker code. #kind:trick]
    #exit_conversation
    Kit: The owners can ring the captain, mate. I've lashings to check.
    -> DONE
+ [Sorry, you're busy. Another time. #kind:leave]
    -> bye

= light
~ c_light = true
Kit: Don't remind me. Cold hands, a wet ladder and a bulb that hates me. What do you need?
-> warm

= picks
~ c_picks = true
Kit: Never. Last thing I lend anyone, that was. Go on, what is it?
-> warm

// Warmed up. The ask (until he has told the player in person), the other researched line if held and not said yet,
// small talk, goodbye.
= warm
+ {not kit_asked_cabins} [Turned up anything odd in the cabins? #kind:ask]
    -> ask
+ {se_intel_s_kit_stern_light and not c_light} [Luis says you've the stern light to sort tonight. #kind:say]
    -> light
+ {se_intel_s_kit_picks and not c_picks} [Did your lock picks ever come back? #kind:say]
    -> picks
+ {not c_weather} [Is the weather still turning? #kind:ask]
    ~ c_weather = true
    Kit: It's getting up. Give it an hour and we'll all know about it.
    -> warm
+ [I'll let you get on. #kind:leave]
    -> bye

= ask
{ se_intel_s_kit_stern_light and se_intel_s_kit_picks: -> told }
#exit_conversation
Kit: I hardly know you, mate. Come and have a chat in the mess, then ring me back.
-> DONE

// Both researched lines held: the pointer (kept out of braces, where ink reads "|" as an alternative).
= told
~ kit_phone_told = true
Kit: Anything I find gets locked in the captain's key cabinet, in her cabin. #add_note:Cabin finds\|Kit locks anything odd from the cabins in the captain's key cabinet. #set_global:se_intel_s_captain_cabinet:true
#exit_conversation
Kit: Right, back to work.
-> DONE

= bye
#exit_conversation
Kit: No bother. Mind how you go.
-> DONE
