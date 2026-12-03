# Lodge persona play-through: the hasty, overconfident first-timer (2)

Mission `eh_lodge`, blind, at HEAD 012ae5412 (keyless server :3112, game 1680 made with
`swap-scenario-game.rb test_seating eh_lodge`, headless Chromium through the `window.__test` bridge).
Session log: `/data/tmp/scratch/lodge-persona-hasty2/session.jsonl` (1001 commands).
Screenshots: `/data/tmp/scratch/lodge-persona-hasty2/01-...14-*.png`.
I did not read the scenario, ink, walkthroughs or earlier persona reports (only the method at the top of
LODGE_PERSONA_CAREFUL_1). Server stopped by PID. / stayed at 603 MB free, /data above 2.3 GB.

Persona: skims dialogue, guesses early, vouches and accuses on one clue, does favours freely.

## Result

Mission finished: "Members' Night" and "Stop the rite" complete, tide gate closed, ending screen and debrief
reached. Calls: 5 of 5 made, 3 right (Menon vouched, Hargreaves vouched, Quayle named), 2 wrong on purpose
of haste (Oduya vouched, she was a cultist; Wrona named, he was innocent). One knock-out (finale). Tide
3.7 ft by the end of the calls (3.8 at the respawn), no tide gate problems. About 70 minutes of play in
about 1000 commands, a third of that harness fiddling and the Dreamer fight.

## Timeline

1. Foyer. Answered the handler, skipped through two "Go on"s: five suspects, board on the wall, "name to
   their face or report to me", "every wrong name brings the tide in fast". Short and clear enough to
   skim. The call hung up after about 20 s and left an "Incoming call" entry behind; I did not know if I
   had missed something.
2. Gwen: "Has anything been handed in?" gave five lost-property items for free. "I'll mind the desk" gave
   me her keys.
3. Board: opened it, read the profile cards in one look (Sworn / Scribe / Tidemarked; two of three need
   two signs). Wrote nothing.
4. Menon: asked "You keep glancing at the door?". He gave his forum-login confession and a vouch ask.
   One clue. Vouched. A narrator confirm: "Vouching is your call on Ravi, and it's final...". Took it.
   "Ravi Menon is not one of the circle. The water draws back a little." Right.
5. Oduya (bar): "Something's bothering you?" gave "a buyer is nervous about paperwork, say I'm known
   here" plus vouch ask. One clue. Vouched, confirmed. "Delphine Oduya is one of the circle, and you've
   just vouched for her. The tide comes in hard. Getting every call right is off the table now. The rest
   still count." WRONG CALL 1.
6. Phone: the handler had a new message and a "Read me the profiles plainly" menu entry (see hint below).
   Read it. Ignored the "both signs" part.
7. Wrona: asked about tattoos, saw the blue wave. "Tidemarked!" Said "I know what you are", got a confirm
   ("It's final. If you're wrong, the circle hears of it..."), said it. "Tomasz Wrona was never one of
   them, and the tide comes in hard. He won't help you again." WRONG CALL 2. Toasts: "The circle stirs:
   They've moved the rite up", "Robes on the stairs", "Case file: They know someone is asking. A door's
   history has been wiped, and things have been moved."
8. Hargreaves: "nervous" ask, vouched. Right ("The water draws back a little").
9. Quayle: "What's that on your wrist?" gave "a mark" (tattoo noted), vouch ask appeared; declined, then
   named her to her face instead. Right ("One fewer voice at the rite"). Toast: "Every member has a
   verdict. The case is decided: nothing you find now changes a call. Message your handler when you're
   ready to go below."
10. Favours (after calls): Hargreaves "Do you need help with anything?" gave the notebook errand with the
    in-line warning (see below). Took all five items from the cloakroom (unlocked with Gwen's keys),
    gave the notebook to Hargreaves, cable to Menon, umbrella to Oduya (a cultist). Gifts: lucky charm,
    spare charger, dealer's catalogue. Cane and tin never asked for (Wrona and Quayle had written me off).
11. Tide board: "Undercroft, 3.7 ft and rising fast."
12. Handler: "I'm ready to go below": "Once you go below, there's no coming back up to ask questions. Any
    of the circle you haven't named will be down there." Then the case file (debrief) opened on its own.
13. Vestry then undercroft. Finale (below). First fight went badly (KO), respawned, won on the second go
    by hit-and-run through the vestry. Gate: flap, button, "Close the gate?" confirm. Credits plus debrief.

## Were the calls final, and how did the feedback feel

Yes, every time, and I knew it before pressing. Three layers: the board card ("Knocking out a suspect counts
as accusing them. It can't be undone" and "Stakes: a wrong call will change what you can do next"), the
narrator confirm ("it's final") with a "Not yet." option beside it, and for naming the "to his face" wording.
A hasty player does click through the confirm, but nobody could say they were not told.

Feedback at the moment of the call is immediate and unambiguous, which is both good and a bit much:
- Right calls: "The water draws back a little." (vouch) / "One fewer voice at the rite." (name). Satisfying.
- Wrong vouch (Oduya): "...is one of the circle, and you've just vouched for her. The tide comes in hard.
  Getting every call right is off the table now. The rest still count." Honest, a little stinging, and the
  last line stopped me wanting to quit. It also gave away that I had been wrong about a cultist at the very
  moment I could still have used that knowledge (see issues: it tells me she is guilty, free).
- Wrong accusation (Wrona): "was never one of them... He won't help you again." Plus three toasts about the
  circle stirring. Good emotional hit.
The feedback never said WHY I was wrong at the call. That came in the case file (below), and that felt
right: the call feedback is a verdict, the debrief is the explanation.

## The tide

I saw it only twice (the board, and the right-hand HUD gauge, 3.7 then 3.8 ft). Cause and effect were
clear for the wrong calls because toasts fired right after Wrona: "They've moved the rite up", "robes on
the stairs", "a door's history has been wiped". I could not tell what each call added separately:
the vouch-for-Oduya rise had no toast of its own (the toasts came with the Wrona call), so I thought
the first wrong call had done nothing to the tide until the board read 3.7. The gauge has marker ticks I
did not know the meaning of (the diamond and the eye). Passive rise (0.1 ft between the gate and the
respawn, about 5 minutes) was gentle and easy to ignore.

## The plain-reading hint offer

It came, but quietly. A `lodge_hint_offered` global fired straight after the first wrong call; I was never
pinged. When I next opened the phone the handler had a new line, "Some faces on the board still have no
verdict.", and a "Read me the profiles plainly." entry in the menu. That is easy to miss; a push toast
("Your handler has something for you") would make it a real offer. It helped in content (three lines:
Sworn is the sigil alone; Scribe needs handle AND leaf; Tidemarked needs tattoo AND vestry door, "one
without the other proves nothing") and it starred the signs on the board. It did not help my persona: I
read the "both again" line and still named Wrona on the tattoo, because I was in the middle of a rush.
That is a fair test result: the hint gave me everything needed and I ignored it. It came after the Oduya
mistake and before the Wrona one, so it was in time to prevent the second error.

## The favour warning

Delivered in-line by a narrator line right after the ask: "Think before you fetch it. Do a favour for one
of the circle, and there'll be one more robe waiting below." Clear, but it only appeared on Hargreaves's
ask (my first); on Oduya's ask, the circle member, no repeat. I knew by then that she was guilty and still
did it (persona), and the finale delivered exactly what was promised: "More robes step out of the dark. A
favour you did tonight sent them." (backfire_b). Fair and legible. Slight inconsistency: warned only once.
Also, the favour menu entry is hidden under a generic "Do you need help with anything?" which only appears
after asking a second question, so a skimmer misses favours entirely until late.

## Recovery

Calls cannot be undone (as promised) but nothing is lost: I could still finish, and the finale difficulty
is the price. Gifts still count (the lucky charm warded the first wave: "It will turn the first wave").
The game said clearly "Getting every call right is off the table now. The rest still count." and the
objective list lost the optional "case solved" task, which was honest.

## Finale

Arrival: toasts "The way down: a bolt draws back", "Below: something below has risen. The stairs are wet.",
"The stair: Two robed doormen hold the foot of the vestry stair. Every bad call tonight put robes on these
steps. They do not follow you up the stair: step back into the vestry to catch your breath." Very clear,
very useful. Who turned up and why:
- two robed doormen: one per wrong call (the toast says so);
- Delphine Oduya, robed, "You spoke for her upstairs." and "The chant breaks. The circle turns from the font
  and comes for you." (vouched cultist);
- an extra robe from my favour to Oduya ("A favour you did tonight sent them.");
- the Dreamer, in its "risen" form with 140 HP because the tide was high (3.7 ft); the gate said "NOT ARMED.
  The gate will not answer while the thing in the circle is on its feet."
Quayle did not appear (named). Wrona, Menon, Hargreaves did not appear. It was clear and every enemy had a
stated cause, which is the best part of the whole mission. Winnable: yes, but harder than I expected as a
hasty unarmed player. The two doormen hit for about 30 HP before I had killed one, then the first Dreamer
attempt took me from 50 to 0 in about a dozen punches (Dreamer left at 50 of 140). Hit-and-run was the
unlock: HP climbs back about 3 per second in the vestry, and the Dreamer does NOT heal while I rest, but its
HP resets if I am knocked out. Nobody told me either fact; I only found them by testing. The HUD hint
"Get out of the ring, or hit back!" fired once.

## The respawn

KNOCKED OUT screen: "Knocked out by the Dreamer." Respawn / Main Menu, "Your progress is kept. You wake
nearby." Respawn put me in the vestry at 100 HP with tide 3.8. Good: no progress lost, tide up one notch
(passive). Downside: the Dreamer reset to full 140 HP and my two doormen stayed down, so the first attempt
only wasted time and taught me to hit-and-run. A player who does not realise that the Dreamer keeps its
damage if they step out (not KO) will restart the whole fight each time.

## Ending and debrief

Case file (on "ready to go below"): per suspect, "The evidence says: Cultist (matched the Scribe profile)",
"Verdict: Not a cultist (vouched for)", "Missed: guilty but not named", what I held, the clue that would
have settled it and where ("Oduya: a Codex leaf, from Oduya's briefcase on a bar stool"). Also marks right
guesses as "Right call, made before the evidence settled it", which is exactly fair to a lucky guesser
(Menon, Quayle, Hargreaves). It named my error on Wrona precisely ("out on the terrace, from Kwame Mensah"),
so I learned that the tattoo was half of a two-part test. Credits review log: "The circle still had voices
to spare.", "The tide came in early.", "Delphine Oduya walked free to the circle.", "Tomasz Wrona was thrown
out of the Society for nothing." Fair, specific, a little pointed, no overkill. The credits themselves say
"SCENARIO Test: Seating" because of the host game swap, not a mission bug.

## What was frustrating, unfair, confusing, fun

Fun: the vouch/name confirms with "Not yet." beside them; the debrief; the doormen-per-bad-call toast; the
charm warding the first wave; hit-and-run in the vestry; the closing gate confirm ("Nothing comes back up").
Frustrating: the first Dreamer fight (unannounced HP reset on KO, no feedback on its HP, no tell about
how to recover); "He's past talking." / "She's past talking." toast on every click at a hostile NPC
(spam, and it is the same toast whether I punch or fail to talk, a bit odd); phone call ended and left an
"Incoming call" ghost.
Confusing: the tide gauge markers; where the favour is hidden (second menu level); the hint offer is silent.
Unfair: nothing really. The finale punished me exactly in the way the calls did.
Harness-only (not player): `clickText "Respawn"` found nothing, needed a DOM click; Oduya/Wrona `moveToNear`
stopped short, needed `moveTo`; Gwen's key opening the cloakroom takes a canvas click.

## Top issues, ranked by how much they hurt fun

1. Dreamer fight teaches nothing: no readable HP, no cue that stepping back to the vestry heals you without
   healing it, KO silently resets it to full. A hasty player's first run at it is likely to end KO'd
   twice. Say it once ("It does not heal. You do, upstairs") or show its HP bar.
2. The plain-reading hint offer is silent (only a global, a new phone line and a menu entry). Make it a toast
   at the first wrong call. It arrived in time to prevent my second mistake and I would not have known.
3. The wrong-vouch line reveals the truth for free at the call ("is one of the circle"), which removes
   the later "a Codex leaf would have settled it" for that suspect and tells the player who to name next.
   Consider hiding who until the debrief for vouches. (It is also part of why the finale reads so clearly,
   so this is a trade-off.)
4. Favour warning appears once, on the first favour; a second warning on a circle member's ask, or a
   "this one is circle" tell, would be fairer.
5. The tide: no per-call toast for the first wrong vouch, no explanation of gauge ticks.
6. Favour asks are two levels deep in the NPC menus; a skimmer will miss them, so the gifts and the
   warnings land late.
7. "He's past talking." toast repeats on every punch.
