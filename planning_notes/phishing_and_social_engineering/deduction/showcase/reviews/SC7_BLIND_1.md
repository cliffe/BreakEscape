# SC7 blind playtest 1: showcase_doom_bar and showcase_doom_bar_case

Blind run (no scenario, ink, plan or review read; only the build brief and the playtest skill). Headless, keyless server on :3095 at be-deduction HEAD 4557b7d16. Games made with swap-scenario-game.rb (no Mission rows exist for these two): 1578 (doom_bar), 1579 (doom_bar_case, careful play), 1590 (doom_bar_case, rushed). Logs and notes in /data/tmp/scratch/ded-sc7-blind/ (session jsonl per game, verify-*.txt, screenshots). verify-run.rb: progress recorded for all three (1578: 4 rooms beyond the first, 2 tasks done; 1579: closed/disclosed/finished; 1590: 3 rooms, 1 task). Server stopped. Disk at the end: /data 963 MB free, / 1878 MB.

Earned secrets: the stair PIN (2611) came from the duty board in the gallery before I used it (game 1578 and 1579). The green valve came from the pump's maker's plate. No VM flags. Everything earned.

Not blind, to be fair: I knew the brief says "fun and educational, not hard"; I did not know the numbers.

## Showcase 1: showcase_doom_bar (Saltings pumping station, "Water")

### What the bar is and how I read it
A vertical gauge on the right edge, labelled in feet ("2.5 ft"), blue fill rising, three notches with small glyphs (door, eye, alarm). Foreman Brindle says outright: it is the water in the gallery, in feet. I read it as "tide level; higher is worse". Brindle's "What are the marks" answers gave me the three notches: 4 ft the culvert grate gives (a shortcut), 7 ft the stairwell goes under and "things come up with the water", 10 ft the sluice room floods. Clear and well delivered in character. The glyphs on the bar itself are tiny; I read the marks from dialogue, and from the bar's "Next: ..." line.

### Did rises and falls feel caused by my actions?
Yes, strongly, and that was the best part. Red valve +2 ft, blue valve +2 ft, bell +1 ft (once only; a second ring gives a "rung once tonight" line), green valve (primed pump) took 1.5 ft off with a toast "Pump No. 4 coughs, catches and starts to draw. The water falls back." Each came with a toast naming the cause ("Wrong valve: the river comes in") and a flash of the delta on the bar. Brindle warned me about all of them, so the wrong ones were deliberate curiosity, not traps.

### Marks and consequences
- 4 ft: toast "The culvert grate gives", culvert door opens. Reward-flavoured mark. Clear and good: crossing it by pressing the valves felt like a trade (I paid water for a shortcut).
- 7 ft: toast "The Warden walks: Something in oilskins climbs out of the stairwell water." The Warden appeared in the stair room, hostile, and walked me down: HP 100 to 80 to 60 to 30 to 0 within about 25 seconds of play. I did not know it would hit that hard or that it was an enemy at all ("They're past talking" when I tried to speak). Brindle's "don't ask me what" sets expectation but not the danger. This mark has real teeth and it was the memorable moment.
- 10 ft: not reached.
- The ending text varies with the water: at 8.7 ft it said the gate dropped "with the water past seven feet", the gallery and stairwell under, town dry. Good: the level I ended at shaped the epilogue.

### Was waiting punished?
Yes, and I noticed. The water creeps by itself: about +0.5 ft per minute (2.5 to 2.6 in the first minute of dawdling, 6.6 to 8.1 over about two minutes of just standing). Brindle says "it holds while we talk", and it did hold in conversation. The creep carried me over the 7 ft mark while idle, and the Warden came for me. So a player who reads every note and waits for the culvert, rather than acting, is punished. I found that fair because Brindle said it keeps creeping, but the speed felt unreadable: the bar moves in half-foot steps every ~60 s, so you do not see it creeping, you notice it jumped.

### My calls / outcome
First pass: primed the pump (green), took the stair with the code (1.6 ft, trivial, the dry route was dry and fast). I did not pull the lever then: a curious player, I went back and pressed red, blue and the bell to see the bar. Crossed 4 ft (culvert opened), waited past 7 ft (Warden), fled to the sluice, and died while the "Drop the sluice gate?" confirm was on screen (the confirm does not pause the fight). Respawned at the start (progress and water kept: 8.1 ft, which kept creeping while I was down, 8.7 ft), took the culvert, the Warden was gone from the route, pulled the lever. Ending: gate down at 8.7 ft. Score 100, both tasks done.

### Confusing, test-rig-like or broken
1. The delta chip beside the bar reads "-15", "+20", "+10", "+5" with no unit while the readout is in feet. It is tenths of a foot shown raw ("-15" for -1.5 ft, "+20" for +2 ft). A player reading it as feet would be badly misled. Also it stays on screen, stale, long after the event (after the creep ticks it still said "+10").
2. The confirm dialog "Drop the sluice gate?" is no protection: the Warden killed me while it was open. If an enemy is on you, the dialog should either pause or the player should be allowed to flee; as is it is a trap.
3. Respawn reloads the page to the title "Continue?" card ("You wake at the start", progress kept). Fine for play; the water kept rising during the reload, which is correct but surprising.
4. Valve and bell messages appear only as toasts and a hover caption; a second press of the red valve says "already open as far as it goes" (good).
5. The pump plate dialog is a plain overlay with the clue in the last line; fine.
6. The opening note stack (mission brief, notepad, foreman's note) is a good rail.
7. No test-rig feel in content. The Warden showing up with no on-screen "danger" cue other than a toast is a bit sudden.

### Best and worst moments
- Best: pressing the blue valve on purpose, the culvert toast firing, and the "stairwell" mark turning out to be an actual monster. The pump priming drop with the "coughs, catches" line was the best feedback beat.
- Worst: dying at the lever with the confirm dialog open; and not being able to read the creep.

## Showcase 2: showcase_doom_bar_case (same station, plus a who-opened-the-weir case)

### What the bar is and how I read it
Same gauge. But Brindle says it differently: "Tonight it only moves when someone lets the river in or primes the pump." I took that literally and tested it by waiting 60 s: it did not move. So here the water is a price list, not a clock. Marks are the same 4 / 7 / 10 ft.

### Do rises and falls feel caused by my actions?
Completely. Nothing happened unless I did something. The one action with a cost was the accusation: Brindle's "What does a call cost" says a wrong name is +3.5 ft ("the other walks back up and opens the last gate") and the right name +0.5 ft ("what's already in still settles"). I saw exactly that: right call at 1.0 ft (after priming, 0.0 ft) gave +0.5; the rushed run's wrong call gave 1.5 to 5.0 (+3.5), which crossed the culvert mark.

### The case
Two keepers, Ned Hesketh and Tamsin Rowe. Four clues from four places: the weir key card on the pegboard, the station telephone book, the duty board, and (in the board, after) the cards fill in. A "Case notes" board shows profile "Weir opener: had the weir key and was at the weir", counts of clues, a per-suspect card with undecided / opener / not the opener radio buttons, and a stakes line. I found all four clues in the pump house and gallery in a few minutes without talking to the keepers at all (their dialogue gave atmosphere, not clues). Rowe fit both halves; Ned fit neither (key back at 19:40, on the gallery watch). Obvious by the time the card was full, which suits the "fun, not hard" rule. Marks on the board are notes only and the board says so ("accuse them in person"): a nice, honest rule. Accusing is a two-step ("Say it to her face and it is said. It cannot be taken back.") which gave the call real weight.

### Marks and consequences
Only the 4 ft mark was reached (in the rushed run, by the wrong call); I saw the culvert open with the case still pending. The 7 and 10 ft marks did not come into play in either run. In the careful run the water never went above 1.0 ft, so the bar mostly sat idle and the marks were irrelevant: the bar served as a stakes display for the call, not as a pressure. That is a smaller thing than showcase 1's bar.

### Waiting
Not punished at all (by design, and stated). The pump priming at 1.0 ft wasted most of its 1.5 ft drop (floored at 0.0), which felt a little pointless: priming helps only if the water is already high.

### My calls / outcome
Careful run (1579): read the key card, telephone book, duty board; marked Rowe "Weir opener" and Ned "Not the opener"; primed pump; accused Rowe ("Right call: Tamsin Rowe matched the Weir opener profile."); told Brindle I was done; stair (code from the duty board); lever. Ending: "quiet shift", 0.5 ft.
Rushed run (1590): accused Rowe with no clues at all, got "Right call, but the evidence hadn't decided it yet." (+0.5 ft, so a lucky guess is fully rewarded in water, only the toast text differs). Then I accused Ned as well, "Wrong call: Ned Hesketh matched no profile.", water to 5.0 ft. I was allowed to name both keepers. Lever refused until I told Brindle "I've made my call" (clear toast: "Brindle wants the keepers settled before the gate goes down. Make your call, then tell her."). Ending after naming both keepers at 5 ft: the same "quiet shift, kept its feet dry" text as the clean run.

### Confusing, test-rig-like or broken
1. The ending text is identical for a clean run and for one where I named an innocent keeper (and the bar finished 4.5 ft higher). The wrong call's price shows in the bar and the score, not in the story. The first showcase's ending does vary with the water.
2. A player may accuse a second keeper after the first call has closed one; the first game gave no warning that this was possible or what it meant for "one of them is guilty". It let me wrongly name Ned after rightly naming Rowe, with the full +3.5 ft. The brief for the stakes text ("a wrong call will change what you can do next") did not obviously apply (I could still do everything).
3. Same delta chip unit problem as showcase 1 ("-15" for 1.5 ft, "+5" for 0.5 ft).
4. Right guess with no evidence is not penalised (a reasonable choice, but it makes the evidence optional).
5. The "Case notes" object sits in the pump house next to the foreman and Rowe; the NPCs crowd it. In game 1590 the three characters boxed me in near the bench (harness walk failed until I routed around), which a real player could meet too.
6. Brindle's pronoun: "Brindle wants..., then tell her" while the Foreman is addressed as "he"-less elsewhere; trivial.
7. Pump maker differs between the two games ("Hallam and Rowe" in showcase 1, "Hallam and Pike" in showcase 2). In showcase 2 Rowe is also a suspect's name, so using "Rowe" in the other one was probably deliberate; flag only in case it is a leftover.

### Best and worst moments
- Best: the accusation confirm ("It cannot be taken back") and Brindle's cost list beforehand, so I weighed the call; the telephone book line was a good clue.
- Worst: the case being easy enough that the bar did nothing in the careful run; and the identical ending after a wrong call.

## Summary scores (1 to 5, my read)
Showcase 1: clarity of bar 4, cause and effect 5, marks 4, fun 4 (the Warden), wait punishment felt 3 (felt, not readable). Showcase 2: clarity 4, cause and effect 5, marks 2 (hardly reached), fun 3, consequences of a wrong call 3 (water yes, story no).

## Fix list
1. Delta chip: show feet with a unit (-1.5 ft / +0.5 ft) and clear it after a few seconds.
2. Sluice confirm should not leave the player defenceless when the Warden is on them (pause, or no confirm while hostile).
3. Warden entry deserves a stronger on-screen cue than one toast.
4. Showcase 2: a wrong call should alter the ending text; decide whether a second accusation after one is made is allowed and say so.
5. Showcase 2: consider giving the pump or bell some role when the water starts at 1 ft.
