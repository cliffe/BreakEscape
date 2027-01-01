// Luis Ferreira on the player's phone (contact luis_phone, inRoom luis, start room npcs).
// Plan: tmp/handover/se1/PHONE_CALL_PLAN.md sections 1, 2 and 8. Sticky choices only; same words in every game.
// Researched lines: s_phone_luis_beatrix (Beatrix's job answer in the mess) and s_phone_luis_soup (his own
// greeting). Both held: one pointer note, no more than his chat gives (the cold store behind the galley; other ways
// in: his job answer, walking there). One held: he wants to think first. No rolls and no memory of a failed call.

VAR s_phone_luis_beatrix = false
VAR s_phone_luis_soup = false
// Story stage (mission globals his room ink also reads): the last act under way, or a fight with him.
VAR pq_finale = false
VAR s_luis_fought = false
VAR pq_luis_lost = false
// The player has seen him give himself away.
VAR pq_luis_revealed = false
// This phone story only: the pointer was given.
VAR luis_phone_told = false
// Said in this call (reset at each pick-up), so nothing he just said comes round again.
VAR c_beatrix = false
VAR c_soup = false
VAR c_night = false

// Silent home stub: the thread shows only past calls and the Call button.
=== start ===
+ [(Close.)]
    -> start

=== call_luis ===
// lint: call-knot
~ c_beatrix = false
~ c_soup = false
~ c_night = false
{
- s_luis_fought or pq_luis_lost:
    #exit_conversation
    Luis Ferreira: No. Not after that.
    -> DONE
- pq_luis_revealed:
    #exit_conversation
    Luis Ferreira: Galley's shut. I'm waiting for my guests.
    -> DONE
- pq_finale:
    #exit_conversation
    Luis Ferreira: Not now, my friend. I can't talk.
    -> DONE
- luis_phone_told:
    #exit_conversation
    Luis Ferreira: Still stirring, my friend. You know where the stores are now, so let me cook.
    -> DONE
}
Luis Ferreira: Mess, Luis speaking. I've a pot on, my friend, so talk while I stir.
-> open

= open
+ {s_phone_luis_beatrix} [Beatrix says she'd never dare fault your food. #kind:say]
    -> beatrix
+ {s_phone_luis_soup} [That soup of yours smells wonderful. #kind:say]
    -> soup
+ [Galley stores check. Who holds the spare keys? #kind:trick]
    #exit_conversation
    Luis Ferreira: A stores check, at this hour? Nobody counts my stores but me, my friend. Ring me when you're hungry.
    -> DONE
+ [Sorry, bad time. I'll let you cook. #kind:leave]
    -> bye
// Greyed ones last: on a phone held sideways only the first two choices show without scrolling.
+ {not s_phone_luis_beatrix} [Pass on a compliment #kind:say #needs:s_phone_luis_beatrix #needs_reason:needs_phone_luis_beatrix]
    -> open
+ {not s_phone_luis_soup} [Ask about food #kind:say #needs:s_phone_luis_soup #needs_reason:needs_phone_luis_soup]
    -> open

= beatrix
~ c_beatrix = true
Luis Ferreira: Dare? She clears her plate before I've sat down! So, what can I do for you?
-> warm

= soup
~ c_soup = true
Luis Ferreira: You can smell it from there? Then I've done it right! Now, what can I get you?
-> warm

// Warmed up. The ask, the other researched line if held and not said yet, small talk, goodbye.
= warm
+ [Where do you keep the stores? #kind:ask]
    -> ask
+ {s_phone_luis_beatrix and not c_beatrix} [Beatrix says she'd never dare fault your food. #kind:say]
    -> beatrix
+ {s_phone_luis_soup and not c_soup} [That soup of yours smells wonderful. #kind:say]
    -> soup
+ {not c_night} [How's the night in the mess? #kind:ask]
    ~ c_night = true
    Luis Ferreira: Everybody's eaten and nobody's sleeping. A normal night at sea.
    -> warm
+ [I'll let you get back to it. #kind:leave]
    -> bye

= ask
{ s_phone_luis_beatrix and s_phone_luis_soup: -> told }
{ not s_phone_luis_soup: -> not_met }
#exit_conversation
Luis Ferreira: My stores? I hardly know you yet, my friend. Get to know the others in the mess, then ring me again.
-> DONE

// Only Beatrix's line held: he hasn't met the player himself.
= not_met
#exit_conversation
Luis Ferreira: My stores? We haven't met properly, my friend. Come and say hello in the mess, then ring me again.
-> DONE

// Both researched lines held: the pointer (kept out of braces, where ink reads "|" as an alternative).
= told
~ luis_phone_told = true
Luis Ferreira: In the cold store, behind the galley. Every fish and every onion on this ship. #add_note:Ship's stores\|Luis keeps all the food in the cold store behind the galley.
#exit_conversation
Luis Ferreira: Now go, before my pot boils over.
-> DONE

= bye
#exit_conversation
Luis Ferreira: Any time, my friend. The pot waits for nobody.
-> DONE
