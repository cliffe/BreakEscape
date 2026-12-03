# Lodge persona play-through: the reckless first-timer (1)

Mission `eh_lodge`, blind, at the working-tree HEAD of /data/be-deduction (keyless server :3105, game 1654 made with
`swap-scenario-game.rb test_seating eh_lodge`, headless Chromium through the `window.__test` bridge).
Session logs: `/data/tmp/scratch/lodge-persona-reckless/session.jsonl`, `session2.jsonl`, `session3.jsonl`, `session4.jsonl`
(four harness sessions: the first hung on a `moveTo`, the second died when /data hit 205 MB free; game state persisted
server-side each time). Screenshots: `/data/tmp/scratch/lodge-persona-reckless/01-...30-*.png`.
I did not read the scenario, inks, plans or walkthrough. I did read the careful report for the method, so I knew
the cast of five and that Quayle/Oduya were guilty there; the run itself showed Oduya and Quayle guilty, Wrona,
Menon and Hargreaves innocent (same as careful), so my "wrong calls" were deliberate and not ignorance.
Not run: the post-run `verify-run.rb` (disk and CPU were too tight); no flags are involved in this mission.

Persona: skims, helpful, overconfident. Does every favour, vouches on a first impression, names a suspect on one or
two clues. Never touched the evidence, the kit, Gwen, the pretext call, the lost property or the five fetch favours.

## Result

Mission finished and ending reached, but with the worst case on the board: 0 of 2 cultists named, 2 of 3 innocents
cleared, 1 innocent wrongly named, "Get every call right" dead. Tide 1.2 ft at the start, 5.0 ft ("The rite begins")
before I went below. Finale won on the third Dreamer attempt (two KOs). Gate closed, "Stop the rite" complete. Ending
screen reached with a log that spells out each mistake.

## Timeline (real time about 70 min, most of it harness trouble)

| # | What I did | Tide | What the game showed |
|---|---|---|---|
| 1 | Answered the handler (briefing read, "Nothing for now"), read the board (0 of 17 clues) | 1.2 ft | Briefing and the board's stakes text say plainly: wrong names raise the tide fast, vouching a cultist does too |
| 2 | Menon: "You keep glancing at the door", "I'll keep it quiet", **vouched** (right call, he is innocent) | 1.2 to 1.0 | No toast at the time; "Right call, but the evidence hadn't decided it yet" and "You cleared a member: the water draws back" arrived later, together with my next verdict |
| 3 | Oduya: "Something's bothering you", "I'll put in a word", **vouched** (WRONG, she is the Scribe) | 1.0 to **2.4** (+1.4 ft) | In the conversation: "Thank you. You've made tonight much simpler for me." Verdict toasts only after leaving: "Missed: Delphine Oduya matched the Scribe profile." and "Whoever you just spoke for went straight to the vestry. Watch the tide." |
| 4 | Wrona: asked one question (a wave tattoo noted), then "I know what you are" and "Say it" (**accused, WRONG**, he matched no profile) | 2.4 to **3.7** (+1.3 ft) | Stack of 5 toasts: "They know someone is asking. A door's history has been wiped, and things have been moved." / "The circle stirs" / "Robes on the stairs" / handler "Word's got round..." / later "Wrong call: Tomasz Wrona matched no profile." and "Tomasz Wrona has been named, and will not help you again." |
| 5 | Hargreaves: "Are you all right?", favour, **vouched** (right, innocent) | 3.7 to 3.6 (a clear costs only 0.1 ft) | "Right call, but the evidence hadn't decided it yet." |
| 6 | (I left the library, the harness hung for 8 min, then I restarted) | 3.6 to 3.8 | Slow natural creep, about 0.2 ft in ten minutes |
| 7 | Quayle: wrist tattoo, "speak up for you", **vouched** (WRONG, Sworn) | 3.8 to **5.0** | "I shan't forget it when the water's up." Then "The rite begins" and a forced prompt: "The water's in the undercroft. Go down now? Anyone you haven't named stands in the circle." with Go below / Not yet |
| 8 | Pressed "Not yet", opened the handler: only "Nothing for now / I'm ready to go below / Where do I start / How does the kit work"; no "I want to name someone" left. Handler: "Every member has a verdict." | 5.0 | All five verdicts locked in the first 10 minutes of play, no evidence gathered |
| 9 | "I'm ready to go below", "Go below": case file (debrief) opens before the finale, then the way down | 5.0 | See debrief section |
| 10 | Undercroft attempt 1: two robed doormen already hostile at the foot of the stair, HP 92 to 76 before I moved. Killed doorman 1, then a robed figure killed me | 5.0 | "Knocked out by Robed figure." |
| 11 | Attempt 2 (respawn, doormen and figures stay down): killed both robed figures (HP 100 to 68), then stood in the Dreamer's ring: KO with the Dreamer at about 20 percent | 5.0 | Dreamer toast "The dark presses in." |
| 12 | Attempt 3: harness froze the page mid-fight (see below), restart, stood still 6 s at 60 HP: 60 to 0 | 5.0 | |
| 13 | Attempt 4, full HP, close in, re-facing every 4 punches: Dreamer down in about 24 punches, HP 100 to 70 | 5.0 | "Your handler: It is down. The gate is yours." |
| 14 | Gate: flap, button, confirm. Ending screen. | 5.0 | Review log lists every mistake |

## 1. The tide

Does each wrong name bring it in fast? Yes, and it is the best-working part of the mission for a reckless player.
Three wrong verdicts moved it 1.4, 1.3 and 1.2 ft each against a natural creep of about 0.2 ft per ten minutes. A
correct clear moved it down only 0.1 ft. That asymmetry is exactly "every wrong name brings it in fast"; I felt that
the water moved on my mistakes and not on time. The HUD gauge (top right, "5.0 ft", three notches with an eye on the
robes line) and the brass board in the foyer ("Undercroft, 1.2 ft. Slack water.") are readable, and the gauge's SR text
says what is next ("Next: The circle stirs at 2.5 ft").

Is the cause clear? Only half. What is clear: the stakes text on the board, the handler's briefing, and "Tide rises:
Wrong call: the circle was warned". What is not:
- **The toasts arrive late, in a stack, after you leave the conversation.** At the moment of the vouch I saw only the
  NPC's reply and the gauge jump (1.0 to 2.4). The explanation ("Missed: Delphine Oduya matched the Scribe profile",
  "Whoever you just spoke for went straight to the vestry") came when I closed the talk. Menon's right-call toast came
  during the next conversation (Oduya's), so I briefly thought I had been rewarded for the wrong vouch ("Right call...
  You cleared a member: the water draws back" shown next to a tide at 2.4 ft). That is the most confusing moment of the
  tide feedback.
- **The first threshold hit (2.5 ft) produced five toasts at once** that covered the gauge and the screen for several
  seconds, and a handler line in a different toast style. Good content ("Robes on the stairs", "A door's history has
  been wiped, and things have been moved"), poor staging: the player cannot tell which line goes with which cause.
- **"Whoever you just spoke for"** hides who. For a player vouching to several people in a row that is a lost chance to
  say "Delphine Oduya" in the first sentence. (The case-file line does say it, just not first.)

Pressure: exciting up to a point. 1.2 to 5.0 ft in six calls over about ten minutes is a real "oh no" feeling. But it
ends quickly: I reached the maximum before touching a single piece of evidence, and from there the tide does nothing
more (it sat at 5.0 for the whole finale). There is no further tension once the cap is hit, only the finale.
The forced "Go below now? Not yet" at 5.0 ft is a good dramatic beat, but "Not yet" is hollow: I pressed it, nothing
changed, and with five verdicts in there was nothing left to do upstairs.

Fairness: the player is told, three separate times, that wrong names raise the tide and why. It is fair. It is a little
too cheap to trigger: nothing asks "are you sure?" except the narrator's one-line confirmation ("Vouch for Ravi? If
you're wrong, he walks into the circle." / "Name Tomasz as one of the circle, to his face? It can't be taken back.").
The vouch confirmation is easy to read past, and the vouch comes straight out of a friendly favour ask, so a
helpful-skim player will say yes. That is arguably the point, but see issue 1.

## 2. The finale after wrong calls

What changed compared with the careful run (which named both cultists):
- **Two robed doormen at the foot of the stair, hostile on arrival.** I was hit before I could act (HP 92 on arrival,
  76 a minute later). Toast: "The stair: Two robed doormen hold the foot of the vestry stair."
- **Two robed circle figures** that join the fight (they and the doormen KO in 3 to 6 punches; they stay down after a
  respawn, which is fair).
- **The Dreamer starts at the final form** ("manifest_stands", with the green aura): the dim, waking and risen forms are
  skipped, so the whole fight is one full-health boss, not the three short stages the careful player met. Toast on
  arrival: "Something below is standing, and the whole circle is with it." The Dreamer's hits: 10 per ring landing,
  then 25 per tick (about every 2 s) while you stay in the large purple ring; my own punches do 6 (jab) and 10 (cross).
  Standing still near it from 60 HP cost 60 HP in about 6 s of real time.
- No favour backfire pair, because I did none of the five fetch favours (the "I'll put in a word" asks are vouches here
  and did not spawn any).

Is it winnable? Yes, at full HP, if you close in and keep your face turned to it: attempt 4 won with 70 HP left,
using about 24 punches. It is **not** winnable by standing back or by punching blind: attempt 2 left the Dreamer at about
20 percent when I died, attempts 1 and 3 died quickly. After a KO you respawn in the foyer at full HP, the doormen and
figures stay down, the Dreamer resets to full, and the walk back is four rooms and a title-screen reload.

Is it clear why it got harder? Partly. "Anyone you haven't named stands in the circle" (forced prompt and handler) and
"Something below is standing, and the whole circle is with it" explain it in words, and the review log explains it
again after the fact. What was missing at the moment of play: nothing links "you vouched for Quayle and Oduya" to
"these robed figures are those two". They are anonymous robes. A player who does not read the toasts just meets a harder
fight and may think it is unfair. The doormen come from the tide (robes on the stairs), the figures and the final form
come from the unnamed cultists; nothing says which is which.

Fight clarity: the red wind-up ring with "!" and the purple hold-ring are visible and the "10"/"25" damage numbers show.
But the ring is huge (about 190 px, bigger than the room corner I stood in), you cannot punch from outside it, and the
only way to avoid it is to be close and kill fast. For an impatient player the fight is therefore "stand and trade 24
punches", a bit grim; a player who retreats to heal gets nothing back (HP did not regenerate in the foyer at all).

## 3. Recovery and the ending

Can a hasty player recover and finish? Finish: yes. Recover the case: **no, and the game does not tell you**. Once all
five have a verdict nothing can be corrected (handler: "Every member has a verdict."), the "I want to name someone"
option disappears, and the "Get every call right" objective quietly fails without a toast or a strike-through. The
objective "Members' Night" even shows as complete (green tick) with 3 of 5 calls wrong. That is a generous reading of
"complete", but it feels like a bug to someone who has just been told, in the debrief, that they got three of five wrong.

Debrief (case file, opens before the finale): excellent, the best-feeling thing in the failure path. For each member it
lists "The evidence says: Cultist (matched the Sworn profile)", "Verdict: Not a cultist (vouched for)", the tick or cross
("Missed: guilty but not named", "Wrong call", "Rightly cleared"), "What you held", "Why" (Sworn yes/no, Scribe yes/no,
Tidemarked yes/no with the reason) and "The clue that would have settled it" with where to find it ("Oduya: a Codex leaf,
from Oduya's briefcase on a bar stool."). It then says "You cleared them before the evidence decided it." / "You named
them before the evidence decided it." It is honest and not preachy, and it teaches the actual method. It also gave the
good-luck result its due: "Right call, made before the evidence settled it. Menon: the lodge spare keys ... would have
settled it."
Two defects:
- **Quayle's "clue that would have settled it" is the wrong one.** She matches Sworn (sigil), but the settling clue shown
  is "at the vestry door, from the door controller" (a Tidemarked clue). Same area as the careful report's Quayle finding.
- The debrief is shown only once, at the point of no return, and not again. A player who skimmed it gets no second look
  (the case file is not reachable from the ending screen except by the DEBRIEF button, which I did not try).

Ending: the same dark review-log screen as the careful run but with the log rewritten for the outcome:
"The circle still had voices to spare." / "Full tide. It very nearly had you." / "Prof. Harriet Quayle walked free to
the circle." / "Delphine Oduya walked free to the circle." / "Tomasz Wrona was thrown out of the Society for nothing."
That is a very good, specific consequence summary. It still ends on the same "tide went out the way it came in" line,
so a loss of 5 ft of water and three bad calls reads like a win with a footnote, which is perhaps the intent ("you
stopped it, barely").

## Broken, confusing or rough

- **Toast timing and stacking** (above). The most player-visible problem.
- **Menon's and Hargreaves's "Right call" toasts say "the evidence hadn't decided it yet"** even though they were right.
  For a first-timer this reads as "you were lucky", fine, but it appears as a mild scold under a tide-falls cheer.
- **"Not yet" on the forced "go below now?" prompt does nothing useful.** I pressed it and the situation was identical;
  there was nothing left to do upstairs because all verdicts were locked. If the point is "come back when ready", the
  handler could say what you can still do (collect evidence for the debrief? nothing).
- **Wrona's tattoo "Noted" toast appeared only after the verdict**, not when he told me about it.
- **HP does not regenerate out of combat** (or only very slowly): at 60 HP in the foyer for three minutes it stayed 60.
  The careful run saw about 5 HP per 40 s during the fight. A player who retreats to recover is not rewarded.
- **Respawn reloads the title screen and the mission-brief modal** each time (needed `bootstrap` to clear). About 4
  rooms to walk back each time.
- **Harness/test-rig trouble (not mission bugs):** (a) a `moveTo` toward a wandering NPC hung the session for 8 min;
  (b) /data dropped to 205 MB free and the second session died mid-fight (an unrelated process, my own files are 1.2 MB);
  (c) in the third fight the page froze (identical screenshots, player could not move, HP ticked) until I restarted the
  session; load average was 21 to 27. The "Test: Seating" host title appears in the pause menu and ending as before.
- Pressing F near the font opened its examine text ("A stone font, brimming with seawater...") instead of punching;
  harmless, but a stray interactable next to the fight spot costs a punch.

## Best and worst moments

Best:
- Vouching for Oduya and getting "Thank you. You've made tonight much simpler for me." with the gauge jumping a foot and
  a half at the same instant. The cause and effect is immediate and unmistakable.
- Quayle: "I shan't forget it when the water's up." (right before the gauge hit 5.0 and the forced go-below prompt).
- The case file's per-member "clue that would have settled it" list: it feels like the game explaining itself, not
  punishing.
- "Tomasz Wrona was thrown out of the Society for nothing." and "Prof. Harriet Quayle walked free to the circle." in
  the ending log.
- Killing the Dreamer at 70 HP after three failures: "Your handler: It is down. The gate is yours."

Worst:
- Being locked out of any recovery within 10 minutes with no warning that "verdict" meant "final" (the narrator says it for
  naming, "It can't be taken back", but not for vouching, where the line is only "If you're wrong, he walks into the
  circle").
- The five-toast pile at 2.5 ft.
- Standing in the Dreamer's ring while the harness lagged and being killed with no ability to leave (a human would
  probably see it and step out, but the ring is bigger than the arena).
- Four-room walk back plus brief modal after each KO.

## Suggestions, in order of impact

1. **Make vouching read as a verdict.** The favour ask ("I'll put in a word for you") leads straight to a one-line
   vouch confirm. Either name the stake ("This is final") or let the player do the favour without the vouch, as the
   careful run found ("Not yet" is available). Hasty players will keep stepping on it; it is the fastest way to lose the
   case.
2. **Show the cause at the moment of the call.** Pop one toast immediately: "Wrong: Delphine Oduya is one of the circle.
   The tide rises 1.4 ft." and hold the case-file lines until the conversation ends. Drop "Whoever you just spoke for".
   Delay or merge the 2.5 ft threshold toasts so the player can read them.
3. **Tell the player when the case is lost.** When the last verdict is in and "Get every call right" is no longer
   possible, strike it with a line from the handler ("You can't fix that now. Get downstairs and shut the gate.").
4. **Link the finale difficulty to the names.** "Anyone you haven't named stands in the circle" could become "Quayle and
   Oduya are down there" with the two robed figures named when you meet them, and one line to the handler's tide
   message at 5.0 ft.
5. **Give the Dreamer fight a way to recover** (a heal, a quieter corner, or HP regen out of combat) and shrink or telegraph
   the big ring, or give the first doormen a short grace period on arrival (HP 92 to 76 before the player can move).
6. **Fix the debrief's Quayle "settling clue"** (Sworn: show the sigil source, not the vestry door).
7. **"Not yet" at the 5.0 ft prompt** should either go away at a state where nothing remains upstairs or explain what
   is left to do.
8. **Respawn convenience**: spawn at the vestry or the stair, and skip the title and brief on respawn.

Servers stopped by PID (3105: 248624, then 425451); no other processes touched.
