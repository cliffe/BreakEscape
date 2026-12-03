# eh_lodge blind playtest 1

Blind run of "Members' Night" (eh_lodge): no scenario, ink, plan or review files read. Server on :3094, keyless, at the worktree HEAD (build/deduction). The game came from `swap-scenario-game.rb` (host test_seating, game 1577) because `new-game.rb` has no eh_lodge mission row. Logs and screenshots: `/data/tmp/scratch/ded-lodge-blind/` (`session.jsonl`, `s*.png`). The server and the browser session are stopped. Disk: /data was 4203 MB free at the start and 841 MB at the end, so something else on the box ate about 3.3 GB during the hour.

## Outcome

- Calls: Prof. Harriet Quayle, cultist (reported). Delphine Oduya, cultist (reported). Ravi Menon, Tomasz Wrona and Mei Lin Hargreaves left alone.
- Confidence when I named: high on Oduya, medium-high on Quayle (see "Gave answers away" for why only medium-high), high on the three innocents.
- Debrief: 2 of 2 named and matched, 0 wrongly named, 3 rightly left alone. Tide ended at 1 ft the whole run.
- Finale: went below, one Dreamer (30 HP), 3 punches, tide gate closed, credits. HP 100 to 50.
- About 25 to 30 minutes of play, 1253 harness commands, no deaths.

## How the case came together

1. Foyer: Gwen, notice board (Saltgate Security alarm line, Wrona's wave tattoo), guest PC mail (Oduya sells first editions, webmaster address), tide board, picked up lost property.
2. Phone call to Siobhan as "Saltgate Security", pretext "spare card to test the loop": she read me the key-safe code 3917. Spare staff card from the safe opened the secretary's office.
3. Office: the door controller log (flagged the 21:22 sea-steps badge; my first guess, 21:21, got "NOT THIS ONE"), Siobhan said Menon and Oduya both post as DeepOne.
4. Hall and bar: Kwame gave Quayle's wrist tattoo, Wrona's forum remark cleared him, Oduya said Mei Lin was showing a Codex leaf copy.
5. Raffle cards dropped in the bar and hall: Menon, Oduya and Wrona signed in at the drum and the capture log took their passwords. Returned lost property (catalogue, tide table, gloves, rota) to pull them off their seats, then picked two bag locks (assisted): Oduya's briefcase held a Codex leaf, Wrona's duffel a hip flask. Menon's AV laptop (his captured password) showed the spare lodge keys and a screen recording of him in the hall.
6. Board arithmetic closed it: counts per slot with "all found" markers.
7. Named both via the handler on the phone, "I'm ready to go below", read the case file debrief, undercroft.

## Did the opening hook me

Partly. The foyer is attractive (lived-in, Gwen's warmth, a visible raffle drum, a brass tide board), and the handler's phone texts land at the right moments. But there is no opening beat. I was dropped on the foyer with no briefing, no cutscene, no stated crime. The only statement of purpose was the Handler's text (arrives about 21:30, unread unless you open the phone) and an objective "Get every call right", which tells you the genre but not the stakes. The case board on the wall does the real job: it states three profiles, the count of clues and the penalty rules. I only learned what I was hunting by opening the board. An overlay or one pushed conversation at start would help a lot.

## Where I got stuck

- About 4 minutes on bag access. The window when an owner is away is short (roughly 6 to 10 seconds). I wasted two returns and a raffle card by taking screenshots between the drop and the lock, and by closing the lockpick pad with my own `mg close` loop three times when the pad was in fact up for Menon's bag. Not a design fault, but "step back and wait" does not say how long.
- About 2 minutes on the door-controller puzzle. "Select the row that does not fit" has two plausible rows (both with no identity). I flagged 21:21 first, which was wrong. 21:22 (sea steps) was right. The explanation for why isn't visible anywhere.
- About 1 minute on Menon's raffle card: it was my only try on him, and I did not know the lockpick pad appears the moment he is away. Menon's bag stayed shut; the laptop password route gave me what I needed instead.
- Handler menu: the "I want to name someone" option is behind the "How does the kit work" sub-menu after you read it; `choose` hit the wrong menu once. Cosmetic.

## Tide bar

No pressure at all. The bar sat at 1 ft the whole game; it only moved a "+1" indicator when I reported cultists correctly. The clock on the phone moved (21:30 to 21:44) but nothing in the game is timed by it. The stakes line on the board ("every innocent you name brings the tide in") is the only pressure and it never triggered because I never named wrongly. Result: for a player who deduces correctly the bar is decoration. For a player who guesses it will matter, but nothing pushes you toward guessing. If the intent is a clock, it isn't one.

## Smart, tempted, rushed

- Smart: the Siobhan call. The notice board gave "Saltgate Security" first, so when the phone offered "This is Saltgate Security, your alarm engineer" and then "spare card to test the loop", I knew which pretext fit. The code arriving with a mild "have your man change it" was a great line. Also the "all found" board counts: seeing "2 posts as DeepOne, found: Menon, Oduya (all found)" then Hargreaves' only online cell hidden, so she can't be Scribe. That arithmetic felt like real deduction.
- Tempted: the favour options. Oduya's "I'll put in a word for you", Wrona's "I'll cover for you", Menon's "I'll keep it quiet". Each one is phrased as a nice thing to say, and the Handler's "don't do favours for anyone you haven't cleared" is what held me. It is a good temptation, since you don't yet know who is who.
- Also tempted: "I know what you are" on every NPC. I did not press it. Kwame's "Someone here isn't what they seem. Help me." was a softer version I also refused.
- Rushed: only twice. The bag windows. Everything else is paced by me.

## Test rig, answers given away, unreachable

- Debrief says Quayle matched the Sworn profile ("carries the Drowned Star sigil"). I never found a sigil clue. I named her because the board showed wave tattoo plus "at the vestry door", which looks like Tidemarked to a player reading the profile card. The debrief's "What you held" does not list a sigil and doesn't mention Tidemarked at all for her. Either the Tidemarked profile has a hidden condition ("and it was opened") that Quayle's clue doesn't meet, or the debrief only shows the first matching profile. A first-time player will feel their reasoning was wrong even though the call was right. Worth making the debrief list every profile she matched, or making the vestry-open clue explicit.
- The board is generous: it tells you counts per slot ("Posts as DeepOne: 2 in this case"), flags "You have enough to decide about X", and gives a profile list with "any one profile is enough". That reads as a guided worksheet. It saves a frustrated player but it also means I never had to doubt the case. "You have enough to decide about Mei Lin Hargreaves. Check the counts." is close to saying she's innocent.
- The Handler explains every tool (bags, phones, raffle cards, vestry reader, secretary's office) in a menu, which is clear but a little like a manual. I did the Siobhan call before reading it, and that felt best.
- The credits screen says "SCENARIO Test: Seating". That is only because of the swap host (test_seating); on a real mission row it would presumably read correctly. Flag for whoever owns the debrief screen.
- Dropped items: "Drop here" near the doorway or too close to a door was silently ignored in one case (I dropped Wrona's tide table and Oduya's catalogue by the east door and nothing happened for about 30 seconds). The item text says "never in a doorway" but there's no feedback. The second drop in the room middle worked at once.
- Unreached: library, cloakroom, terrace, sea steps, the vestry reader and print kit, Siobhan's PC and keyboard, Menon's bag, Quayle and Hargreaves in person (I never met either), the Visitors' book, Menon's coffee cup and the sherry glass. A player who skips Quayle and Hargreaves entirely can still win, because the profile counts do the work for them. I never found the Quayle sigil clue or the "not on forum" clue.
- The raffle-card text says the code "does the rest"; the capture log shows passwords in plain text, which is a good teaching beat (QR phishing), but there is no beat that says the member just got phished by you.

## Finale

It felt like nothing. After the debrief the way down opens, and the undercroft had one Dreamer in its first, "dim" stage (30 HP, 5 damage), no robed figures anywhere, no rings I had to step out of. A purple ring telegraph showed once, near the Dreamer, but I was out of it by luck of walking. I took 50 damage across the walk and the fight (HP 100 to 50) from the dark presence, then three F-presses (10 damage each) put it down. Then the flap and button took a minute to find (the flap is a click on `.esd-guard`, not obvious as the game's real clicks), and the confirm modal ("Nothing comes back up") is a good last beat. "There are gaps in the circle" was the hint that my calls mattered: I had named the only two voices, so the rite was thin. It paid off the deduction, but a first-time player who gets the calls right is rewarded with the easiest fight in the game, which may be the intent, but it left me with no climax. Stepping in and out of rings was not tested because no ring cycle repeated.

## Best and worst moments

Best: the Siobhan phone call, with 3917 arriving; the capture log filling in on the three raffle sign-ins; Oduya's briefcase opening on the leaf; the debrief board with every call marked "Right call".

Worst: the opening, which is silent about why I'm there; the tide bar that never moved; finding out afterwards that my reasoning for Quayle was not the one the game used.

## Suggestions

1. A short opening beat that states the stakes and the three profiles (or a board that auto-opens once).
2. Make the tide bar tick on time or on rumours, or lose it from the HUD for runs where nothing can raise it.
3. Debrief: list every profile matched, and show the clue that decided it.
4. Feedback for a drop in a doorway ("too close to the door, step further in").
5. Tell the player how long an owner is away from their bag (a short on-screen timer or the Handler line "you've about ten seconds").
6. Make the finale scale: a cleanly solved case should still have one ring to step out of.
