# Lodge persona play-through: the careful first-timer (1)

Mission `eh_lodge`, blind, at HEAD 67f49a36b (keyless server :3103, game 1644 made with
`swap-scenario-game.rb test_seating eh_lodge`, headless Chromium through the `window.__test` bridge).
Session log: `/data/tmp/scratch/lodge-persona-careful/session.jsonl` (1799 commands).
Screenshots: `/data/tmp/scratch/lodge-persona-careful/01-...22-*.png`.
I did not read the scenario, inks, plans or reviews. Disk stayed above 3.3 GB free on /data.

Persona: reads everything, asks every harmless question, refuses every "vouch for me" ask, does not
gamble, checks twice before naming anyone.

## Result

Case solved 5 of 5 (2 of 2 cultists named and right, 3 of 3 innocents left alone), finale won,
tide gate closed, "Stop the rite" complete, ending screen reached. Two knock-outs in the finale
(both my own mistakes, below). Tide ended at 1.6 ft, next threshold 2.5 ft: no tide pressure at all.

## Route and calls

1. Opening: foyer, no cutscene. The phone is ringing in the tray. Answered the handler (note the
   harness gotcha below), asked "Who opened it?", "Where do I start?" and all five "How does the kit
   work?" topics. Briefing was clear: five suspects, board on the foyer wall, naming is by report or to
   a face, wrong names raise the tide, marks are only notes.
2. Gwen (steward): "Has anything been handed in?" hands over one lost-property item per member, for
   free, unlimited. "I'll mind the desk" gave me her keys (cloakroom).
3. Notice board: gave the Saltgate alarm line and Wrona's tattoo (a "Noted" toast). Pretext call to
   Siobhan's desk line on the lodge phone: "This is Saltgate Security" then "My engineer needs the spare
   card to test the loop" got the key-safe code 3917 in three lines. Key safe gave the spare staff card.
4. Talked to all five in the Hall, Bar and Library. Each has one non-committal option and one
   "vouch for me" ask; I declined every one ("Not yet").
5. Five favours (fetch from the cloakroom): cane, cable, umbrella, tin, notebook. Each gave a clue and a
   gift (see "Favours").
6. Evidence: Menon's AV laptop (password from Oduya's favour) gave the key-loan log and a hall
   recording. Lured Menon (dropped his adaptor), picked his bag (nothing incriminating). Lured Oduya,
   picked her briefcase: a Codex leaf with a dealer's pencil number. Lured Quayle, picked her handbag:
   a ring with the Drowned Star. Library PC (OSINT browser) showed the forum posts and "DELPHINE-PHONE".
7. Board: 13 of 17 found. Marked Quayle and Oduya "Cultist", Menon, Wrona and Hargreaves "Not a
   cultist" with a reason for Menon.
8. Calls, via the handler's phone ("I want to name someone"): Quayle (report), Oduya (report). Both
   right_guilty. The innocents I left alone. I did not name anyone wrongly, so the tide never moved.
9. Lifted Menon's print from the hall coffee cup (the dusting kit, Find, Powder, Dust, Lift, Compare),
   opened the vestry reader with it. Vestry reader log: flagged the wrong row first ("NOT THIS ONE"),
   then the 21:14 anonymous DENIED row ("FLAGGED"), which gave the 14th clue (Quayle at the vestry).
10. "I'm ready to go below": the handler warned that there is no coming back up and that unnamed
    members will be down there. Case file (debrief) opened, then the way down.
11. Finale: see below. Closed the tide gate from the font-side panel (flap, button, confirm).

## Where I got stuck, and for how long

- Handler call (about 10 min of fiddling, harness, not player): `mg clickText "Answer"` reports ok but
  does nothing; `clickSelector ".phone-incoming-call-answer"` works. `converse` on a phone call
  closes it and leaves the call ringing again; I answered twice, so the handler thread holds the whole
  briefing twice. A human would not hit this.
- Mei Lin and Menon "won't talk" (about 3 attempts each): `moveToNear` stops 39 px short ("arrived but
  outside plain range", furniture in the way) and NPCs walk around while I approach. Needed `moveTo`
  beside them. Staff movement makes any "talk to X" a small chase; a human clicks and the game walks you
  over, so this is a bridge issue, but the bar and hall NPCs do wander far enough that a returning-with-a-
  favour player has to look for them.
- Nothing in the mission itself stopped me for more than a minute. No dead end, no softlock.

## Did the tide create pressure?

No. It crept 1.2 ft to 1.6 ft over the whole play (about 35 game minutes) with no wrong name. The
brass board and the HUD gauge are readable ("Next: The circle stirs at 2.5 ft"), and the handler says
"Watch the tide" and "every wrong name brings it in fast", but a player who names nobody wrongly never
feels it. The only pressure I felt was in the finale (the Dreamer) and it came from HP, not the tide.
I never tested a wrong name on purpose (careful persona), so the escalation itself is unplayed here.

## Did the board help, or do the thinking for me?

It helped a lot and I would say it leans toward doing a fair share of the thinking:
- The profile text lists exactly what to look for, and each clue that belongs to a profile is tagged
  with a star "cult sign". That tells a first-timer which fact types matter without reasoning from the
  profiles (DeepOne, tattoo, sigil all got stars; Menon's DeepOne star next to "Not a cultist" still
  needed the Codex-leaf step to clear him, which was the nice bit).
- Clue counts per row ("Posts as DeepOne: 2", "Codex leaf: 2") give you the arithmetic for free:
  one Codex leaf was Mei Lin's copy, so the other one had to be Menon's or Oduya's. That was genuine
  deduction and felt good.
- The "decidable" flag and the debrief's reasons are shown only in state and at the end, fine.
- The handler also names the culprit outright once you hold the proof ("The Drowned Star, and it's
  Harriet Quayle's"). That is a confirmation, not a hint, but it did the last step for me on Quayle.
- Marks are notes, and the "Which clues clear them?" checkboxes on Not-a-cultist are a good teaching
  touch.

## Did the favours tempt me?

Yes, and they were the best-feeling system: each errand (cloakroom, hand over, "He leans in and tells
you, low. It goes on your board") gave a clue plus a gift. They tell you where things are (Menon's
print on the vestry reader, Ravi's laptop password, the tide gate panel, the sea door) and cost nothing
visible. I did all five.

The catch is only revealed when you go down: "The favours: More robes step out of the dark: the favours
you did tonight sent them." Two extra hostile robed figures (the backfire pair) appeared, one beside
the stair and one near the gate. Nothing before this warned me that favours have a price in the
finale, so the careful persona paid it blind. The warning line should exist earlier (handler or Gwen),
or the trade should be stated on the favour. Both backfires went down in 3 punches each, so the
cost was small (about 55 HP lost between them), but it does read as a surprise penalty. The
"Hargreaves's charm is warm in your hand. It will turn the first wave" line offsets it nicely.

Lost-property pickups from Gwen are a separate free favour that gives bags-lure items; this did not
tempt me because it is clearly a tool.

## The pretext call

Good. The notice board plants "Saltgate Security Systems", the handler hints "contractors leave their
names on everything", and the lodge phone offers a call that feels like a real social-engineering
beat: pick your opening (wrong number / Saltgate / just ask) then your ask. Two correct choices and
Siobhan reads out the code. It was a bit easy (the wrong options are plainly rude or blunt: "Just give me
the key-safe code"), and I did not try them, so I do not know what failure costs. Short (about 30
seconds of call), felt earned.

## The finale

Entered the undercroft after naming both cultists, so the Dreamer was only the first stage (dim,
30 HP). The robed doormen and figures (hidden) never appeared. "The chant is thin and ragged. There are
gaps in the circle." was the toast. Stages met:

1. Backfire pair (favours): hostile, approach and swing. 3 punches each, F key. One got a hit in
   (HP 100 to 45). HP regenerated slowly (about 5 per 40 s) so I waited, then moved on.
2. The Dreamer, dim stage. At about 90-120 px it winds up a ring ("The dark presses in."), lands
   after about 1.8 s for 10 damage and a shove, then keeps hurting about 5 HP every 2 s while you stay in
   it. It then walks after you. Attempt 1 I stood still "watching" for about 70 s and bled from 60 HP to
   a KO. Attempt 2 I hesitated next to it and was KO'd at 0 HP with it on 10 of 30. Attempt 3 I walked
   up, faced it and punched five times (about 7-10 per punch) and it went down at 100 to 80 HP.
   So: step out of the ring or punch, not neither. The "step in to punch, step out of rings" rhythm was
   rather moot at this stage because it is so short; the ring plus chase mostly means fight now.
3. Respawn: "Knocked out by The Dreamer. Your progress is kept. You wake at the start." Woke in the
   foyer at full HP, the case still closed, the undercroft door still open, backfires still down, the
   Dreamer reset to full. Fair, but it is a long walk back (foyer, hall, vestry, undercroft) and the
   page reloaded to the title screen each time (needed `bootstrap` to clear it).
4. After the Dreamer: "Your handler: It is down. The gate is yours." The gate said "NOT ARMED ... while the
   thing in the circle is on its feet" beforehand, which is a clear gate. Flap, button, confirm modal
   ("Nothing comes back up. Close this window with the x to wait."). Good, plain, a real last-chance beat.

I never met the waking, risen or stands stages, the doormen or the circle figures, because I named every
cultist. So those are untested here, and it is not clear what a player who skipped the case would face.
That is the persona's gap, not a bug.

Ending: dark review-log screen, "The tide went out the way it came in. In the morning the harbour office
logged a high water that nobody had forecast." Then "The circle was too few, and the sea took back what
stirred." Atmospheric.

## Broken, unreachable or test-rig-like

- **Debrief contradicts the board on Quayle.** The case file says "Right call, but they matched Sworn,
  not Tidemarked" for Quayle. She holds the wave tattoo (shown on the board) and was at the vestry door
  at 21:13 (badge log, "Noted: Quayle: at the vestry door"), so by the printed profile she also fits
  Tidemarked. A player who reasoned correctly on two profiles is told they matched the wrong one.
  (The "Tidemarked" pick was an accidental mis-click of mine on the profile radio, but the line itself
  states the truth label as Sworn only.)
- **Vestry reader log "Location" column reads "Vestry reader log"** (the object's name) instead of a
  place. Cosmetic.
- **Pause/menu header says "Test: Seating"** and the ending screen says "TEST: SEATING". This is the
  swap-scenario-game host mission name, so test-rig only, not a lodge bug.
- **Escape with nothing open opens the pause menu** (took me twice; harness habit).
- **The favour and lost-property systems stack:** Gwen's free "handed in" items include the second
  copies; the first copies lie around the foyer. A first-timer could be confused why there are two of
  each (the _1 copies are in the foyer/bar, the _2 from Gwen). The tutorial lines in the handler ("Gwen
  and Kwame keep lost property if you need another go") cover it adequately.
- Phone-PIN route not attempted: Oduya's phone wants a 4-digit date with 5 attempts and I found no date to
  try. I did not gamble. I did not use keyloggers or the raffle drum at all; the case was solvable
  without them.
- The handler thread holds the briefing twice if you answer the call twice (see above); worth checking
  that a real double-answer cannot do this.
- Robing chest "Officer's robe" was left (my take command hit a closed container); no reason seen to take
  it.

## Best and worst moments

Best:
- Oduya's briefcase: the Codex leaf with a pencil dealer's number, right after the arithmetic on the
  board (two leaves, one is Mei Lin's copy) said it had to be Menon or Oduya. The deduction paid off in
  an object.
- Menon and the cable favour: "Legend. Right, one good turn. Keep this to yourself."
- The pretext call, small and satisfying.
- "Once you go below, there's no coming back up to ask questions. Any of the circle you haven't named will
  be down there." A real consequence stated plainly before you commit.

Worst:
- Being KO'd twice by a stage I had assumed was ambient (idle at 60 HP in a hold-ring that keeps
  ticking). The ring's persistent damage is invisible in text; the only cue was the purple circle on
  screen and the HP bar. For a "fun not hard" brief, one hit-and-hold ring that bleeds you while you
  stand still deserves a toast on landing ("Get out of the ring!") or a sound.
- Finding out about the favour backfire only on arrival below.
- The 4-room walk back after a respawn plus the title screen reset.

## Suggestions

1. Warn about the favours' cost before the finale (or on the handler's "ready to go below" line).
2. Fix the debrief's "not Tidemarked" statement for Quayle (or give Tidemarked as an extra profile when
   it also fits).
3. Tell the player when a hold-ring lands and where its edge is; the first landing ("The dark presses
   in.") is a toast, but standing in the aftermath is silent.
4. Consider a short HP top-up before the finale or a faster regen between stages (about 5 HP per 40 s
   felt like waiting).
5. Make the wrong options in the pretext call fail with a visible, mild consequence so the choice has
   weight.
