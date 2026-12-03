# Lodge persona play-through: the stuck first-timer (1)

Mission `eh_lodge`, blind, at HEAD 012ae5412 (keyless server :3114, game 1681 made with
`swap-scenario-game.rb test_seating eh_lodge`, Chromium driven through the `window.__test` bridge).
Session log: `/data/tmp/scratch/lodge-persona-stuck/session.jsonl` (3677 commands, 61 real minutes,
18:48 to 19:49). Screenshots: `/data/tmp/scratch/lodge-persona-stuck/01-...10-*.png`.
I read only the top of `LODGE_PERSONA_CAREFUL_1.md` (title and header, for the method). I did not read the
scenario, ink, walkthroughs or other persona reports. Disk stayed above 520 MB free on / and 2 GB on /data.
The server was stopped by its PID (1078436); nothing else was touched.

Persona: explores and collects, finds the board's profiles hard to apply, unsure what counts as proof,
avoids making calls until sure. Declines every "vouch for me" and never picks "I know what you are".

## Result

Called Quayle (right, `Cultist (reported)`). Left Oduya alone (the debrief: `Missed: guilty but not named`),
and left Menon, Wrona and Hargreaves alone (all right). Finale won (tide gate closed, "Stop the rite"
complete, credits reached). 4 of 5 members judged correctly; 1 of 2 cultists named. No wrong name, so the
tide gauge never moved past 1.7 ft. I went below at game time 22:27 (57 game minutes in).
The hint path was reached honestly (see below). The finale needed `debugKO` for four NPCs (combat is not
machine-playable), so it is PASS (assisted) only.

## Timeline (game clock from the phone; "real" = wall clock)

| Game | What I did / thought |
| --- | --- |
| 21:30 | Foyer, phone ringing. Read the six queued handler lines in the thread first, answered the call (needs `clickSelector .phone-incoming-call-answer`; `clickText "Answer"` does nothing). Goal as I understood it: five suspects, board on the wall, marks are notes, naming is to a face or via the handler. |
| 21:31 | "Where do I start?" gave "talk, ask members about themselves". Read the raffle-cards kit topic only. |
| 21:32 | Board opened: 0 of 17 clues. I read "What to look for". First sign of trouble (below). Closed it. |
| 21:33-21:45 | Talked to Gwen (took her keys), then Menon, Oduya, Kwame, Wrona, Mei Lin, Quayle. Every member offers one harmless line about themselves, one bag line, one "anything I can do" favour, and one "vouch" ask ("Not yet" each time). Board 9 of 17 by 21:45. |
| 21:35 | Handler pushes "Locked screens... here's the way in" (a laptop password lesson). |
| ~21:46 | Foyer notice board, then lost-property/cloakroom: picked up all five favour items. Delivered all five (cane, notebook, cable, umbrella, tin), each gave a clue note and a keepsake. Board 10 of 17. |
| ~21:48 | Felt stuck here (see "When I felt stuck"). Opened the board again, tried to line the signs up against the three profiles, could not. Did not mark anyone. |
| 21:51 | The handler's hint offer is timestamped here (see below). I did not see it arrive. |
| ~21:55 | Cracked the AV laptop (Oduya's favour gave "Brinesong"), pretext call for the key-safe code (3917), spare staff card, Siobhan's office, her sticky note (harbourlight), membership roll. Opened the phone thread for the first time since 21:35 and found the offer. |
| 21:57 | Took "Read me the profiles plainly". Board went 13 of 17 around now. |
| 22:00-22:18 | Raffle-card lure, cake lure, fingerprint dusting, Oduya's briefcase: all failed or abandoned (see issues). Handler messages "Raffle cards" (22:00) and "Bags" (22:01) arrived as I tried each. |
| 22:18 | Opened "I want to name someone", saw the five names, chose "Nobody, yet" ("Sensible. The circle isn't going anywhere."). |
| 22:24 | Got Quayle's ring (running order lure, then a bag pick; the Drowned Star), checked her card, called her. "That's one of them: Harriet Quayle." |
| 22:26 | "I'm ready to go below": warned that unnamed members will be down there and that "leaving someone alone can be the right call". Took it. |
| 22:27 | Case file (debrief) opened; vestry stair and sea door open. Down the vestry stair. |
| 22:3x | Undercroft: Oduya steps out in a robe, backfire robes, the Dreamer, gate. Credits. |

## When I felt stuck, and why

About 21:48 (about 18 game minutes in), standing at the board with 10 of 17 clues and every card half full.
Concretely:

- The three profiles are written as rules but nothing I held matched a whole rule. Sworn needs a sign I had
  not found. Scribe: "DeepOne and a leaf. The name alone damns nobody", but two people posted as DeepOne and
  nobody visibly had a leaf (Mei Lin had a copy but is not DeepOne). Tidemarked: tattoo and vestry door,
  and "one without the other is not enough": Quayle and Wrona have the tattoo, Mei Lin has the door,
  nobody has both. The board header says "A profile may fit nobody, or more than one", which made me trust
  my own "nobody fits" even less.
- I did not know what counted as proof. "Posts as DeepOne" feels like an accusation; the text says it is
  not, but a player cannot tell how much weight a half-matched profile carries.
- The stakes block ("a wrong call will change what you can do next", "knocking out a suspect counts as
  accusing them") is heavy, so I had every reason to wait.
- Collecting (not deducing) kept me busy and was fun, which also kept the stuck feeling from becoming
  a dead end. I was never blocked from progress; I was blocked from confidence.

## The hint offer

- It exists and is in the handler's thread: `If the profiles read like scripture, ask me. I'll read them
  plainly.` stamped 21:51 (21 game minutes in, after the five favours and the cloakroom visit).
- It arrived silently as far as I could tell: my `toasts` log shows no toast for it (other handler lines,
  for example "Both of them away at once. Make it count.", did toast). I found it only by opening the phone at
  about 21:55 to look for the next step. A player who does not open the phone would miss it. It adds a menu
  option "Read me the profiles plainly" to the handler call (option 4).
- Wording: good for this persona. "scripture" named exactly what I felt, it is a hint without a condescending
  "are you stuck?", and "plainly" sets the expectation of a rewording, not an answer.
- When did I take it? 21:57, 2 minutes after seeing it, 27 game minutes in, before any call. I would have
  taken it at once if I had seen it at 21:51.

## Did the plain reading and the stars unstuck me?

The plain reading (in the thread):

> Sworn: anyone carrying the Drowned Star sigil. That one sign is the whole test.
> Scribe: the DeepOne handle and a Codex leaf, or a copy of one. Both. The handle on its own proves nothing.
> Tidemarked: the wave tattoo and the vestry door at 21:13. Both again. One without the other proves nothing.
> I've starred the circle's signs on your board. A star is a sign, not a verdict.

- It removed the "what counts as proof" confusion: "Both" and "That one sign is the whole test" are crisp and
  shorter than the board text. It felt like help, not like being handed the answer, because the handler names
  no suspect and still says the star is "a sign, not a verdict".
- The stars are small `cult sign` tags on individual clue lines on each suspect's card, not a verdict
  per profile (Menon's lone DeepOne got a star; it takes the second leg to damn him). I had to open each
  card to see them (and could not scroll the board with the bridge, so I read them through card text).
  A human would find them without trouble, but the board's top block (the long profile text) is unchanged, so
  the plain version lives only in the phone thread: after reading it I wanted it on the board.
- It unstuck the profile reading. It did not unstick the evidence gathering (below).

## Could I then make the calls with confidence?

One yes, one no.

- Quayle: yes, completely. The Drowned Star is the whole Sworn test; once the ring was in the bag and the
  board showed `Quayle: the Drowned Star sigil` with the star, I reported her with no doubt. The game
  confirmed ("That's one of them... one fewer voice at the rite").
- Oduya: no. I had her DeepOne but not the leaf, and the briefcase would not open (I was caught four times).
  I stayed with "Nobody, yet" for her, which is what the persona does.
- The debrief then told me what I had missed: *"A leaf of the Codex, or a copy of one: only Delphine Oduya had
  room left for it. You worked this out by count; Oduya's briefcase on a bar stool would have shown it
  directly."* The board's count dots (leaf `●○`: two leaves exist, one found) plus the closed cards
  (Menon 3 of 3 with no leaf, Wrona 4 of 4, Hargreaves with her one copy) did settle her. I never thought of
  the dots as an argument. Nothing in the plain reading teaches "count what is left". That is the biggest gap.
  The debrief mentions it only after the call has been missed.

## Does it feel like the hint gave the answer?

No. It gave the rules, not the suspects. With the rules plus the board I still had to get the ring myself.
If anything the hint was a rule-reading, and a second hint of the "count what is left" kind (a card that says
`3 of 3` is finished; the dots say how many of each sign exist) would complete it without naming anyone.

## The rest of the mission

- Evidence: forum posts (catalogue PC), notice board, key-loan log and recording on the AV laptop, membership
  roll in the office, Oduya's capture-log credential (`d.oduya` / "Ledger-and-Cargo", which opened the members'
  portal profile but only repeated "DeepOne (a shared login)"; I could not find what Oduya's phone PIN was).
  Quayle's ring was the one bag I got into. Board ended 14 of 17.
- Gifts: Society badge, charm, charger, catalogue, lamp, all flavour on Examine. The charm paid off in the
  undercroft ("Hargreaves's charm is warm in your hand. It will turn the first wave"): a nice reward for
  helping the student.
- Debrief (case file): clear, per suspect, "What you held / What the full file shows", "Right call",
  "Missed: guilty but not named". It also said "You fetched a cultist's cane, Prof. Quayle's: its head is the
  focus of the rite, and now the circle has it". The consequence is fair and learnable but only surfaced
  at the end; the earlier warning ("Think before you fetch it. Do a favour for one of the circle...") appeared
  once in my transcript, at Oduya's ask, not at Quayle's.
- Finale: Oduya "steps out of the circle in a robe. Nobody named her upstairs.", a robed figure, two
  "backfire" robes ("A favour you did tonight sent them."), the Dreamer. The tide gate refuses until the
  Dreamer is down ("NOT ARMED. The gate will not answer while the thing in the circle is on its feet"):
  clear. Flap, button, "CLOSE THE GATE": simple. Ending: "The tide went out the way it came in." HP 100 to 56
  to 80 (the figures hit me before I could reach the gate); all four knock-outs were `debugKO`.

## Anything confusing or unfair

Ordered by how much real time or confidence it cost:

1. Oduya's briefcase (about 20 real minutes, 4 failures). Pressing "Switch to Lockpicking" with Oduya in
   the room ends the attempt with "Put that down" / "Again? I'm beginning to take it personally" even when
   she is across the bar. The handler's "Bags" lesson says lure them away; the lures are chancy:
   the Oduya label was picked up and taken in about 8 seconds (too short to cross the bar and open the
   case); the raffle card dropped for Quayle was "signed in" by Mei Lin instead; cake draws everyone, and
   Oduya came back from the cake before I could pick; the "Gwen keeps lost property" retry gave Oduya's
   label once, then no second copy ("Anything of Delphine Oduya's?" vanished from the menu). I never learned
   how far a watcher sees or how long a lure lasts.
2. The fingerprint dusting minigame: with arrow keys only, coverage froze at 25% ("Powder is building up...
   Use Puff") and Lift (needs 40%) never unlocked; I abandoned it. Mostly a keyboard-harness limit, but
   it does mean the Menon print and the vestry reader log (a route to Quayle at the door) went unplayed.
3. The hint offer is silent (no toast) and lives only in the thread (see above). I took it 6 game minutes
   after it arrived; a player who answers the handler once and never reopens the phone never sees it.
4. "Both of them away at once. Make it count." (handler toast) fired when I delivered a favour and again when I
   dropped cake. In context it was cryptic: who is "both"?
5. The count/elimination method is never taught (above). The debrief praises it ("You worked this out by
   count") for a player who did not, which reads oddly in this run.
6. The "Not yet" option loops with an "About X" follow-up in every member's dialogue; a person scripting
   the chat has to blacklist it, and a human hits it twice. Minor.
7. Harness gotchas, not player issues: `clickText "Answer"` does nothing; `interact` on a door id fails
   after the first use ("unknown-entity", walk through with `moveTo` plus `walk`); `mg getState` text is
   cut at 2000 characters, so the board's cards can only be read by `clickText` on a card heading.

## Scores (1-5)

Fun 4, pacing 3 (collecting is brisk; the bag/lure stretch drags), clarity of goals 4, openness of
decisions 4 (the vouch asks and favours are well framed), teaching 3 (profile rules 4 after the hint, count
method 1, bag lures 2).

## Top issues

1. Evidence the count dots allow (leaf, left to one person) is never taught; Oduya was deducible by count
   and missed. Suggest a second plain-reading line: "A card that says N of N is finished. The dots say how
   many of each sign exist; if all but one are placed, the last belongs to whoever has room."
2. The hint offer is a silent thread message; give it a toast or a visible badge on the phone.
3. The lure mechanics around bags (card taken by the wrong member, label single-use, caught-while-picking
   from across the room, 8-second window) cost far more time than any deduction step.
4. The plain reading lives only in the phone thread; echo it (or a "plain view" toggle) on the board.
5. Dusting needs a keyboard route that actually reaches 40% (or a visible reason it will not).
