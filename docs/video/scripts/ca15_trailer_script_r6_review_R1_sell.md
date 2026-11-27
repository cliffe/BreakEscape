# ca15 trailer script r6: review R1 (sell and truth)

27 Nov 2026. Reviewed: `docs/video/scripts/ca15_trailer_script_r6.md` at 12cacfa45, against `docs/video/recipes/ca-trailer-rules.md` (S and T sections as checks) and the episode on this branch. Read as a general viewer with no security background. The script was not edited.

Paths: "erb" is `scenarios/ca15_shadow_it/scenario.json.erb`, "ink" is `scenarios/ca15_shadow_it/ink/nilesh_solanki.ink`, "script" is the r6 script.

**Counts: 0 Blockers, 4 Majors, 9 minors.**

## Verdict

The owner's note is met in wording. Nothing in the VO, cards, chips, tabs or captions calls the attacker's side a test, an audit or an exercise, and every spoken and on-screen claim I checked is true of the episode (table at the end).

It sells less well than it could, for four reasons. The first 21 seconds hold 3.8 s of the game and then 17 s of cards and a text panel. The promise "you play the attacker first" is followed by 23 s in a red-tabbed seat that is not the attacker's. The attacker's seat names the role and never says what the attacker gets or why the trick works, except in a four-word chip a new viewer will not decode. And "Now you defend" leads to a still inbox list and then a lesson about a different thing. Each has a fix that keeps the 116 beats.

## Answers to the brief's questions

| Question | Answer |
|---|---|
| Does it sell? | Partly. Beats 5 to 9b are good. Beats 2 to 4 and beat 11 are the weak stretches (M1, M4). |
| Is attacker-then-defender clear and fun? | The turn at "Now you play the attacker" is the best moment in the cut. It is blurred before (M2) and under-told during (M3), and the defender does nothing on screen (M4). |
| Is every claim true? | Yes. No false claim found. Two citations need tightening (m5, m6). |
| Trade wording? | None in the trailer's own text. The take assert misses three words from the S2 list (m4). The course-page description beside the trailer still says "authorised exercise" (m6). |
| "The only..." at the open or late? | Open, as scripted, provided M1 and M2 are fixed. Reasons under owner question 2. |
| Does the hook earn its place? | Narrowly yes (m2). It is the cause, it costs 3.8 s, and v31 and Nilesh's line both answer it. |
| Does the close land? | Yes. It repeats the two roles and ends on the CTA. The brand name is the gap (m3). |

## Majors

### M1. Seventeen seconds of cards and a text panel straight after the hook; the definition plays over the Brief panel (T1)

Quote: script :55 to :57, "open: Shadow IT / Tarrowby Logistics, with the promise spoken and captioned | card", "topic: the kiosk brief, whose text defines shadow IT", "red card 'Take the shortcut'". And script :307: "The rule asks for the topic line over footage of the thing and names a brief panel as the wrong place. Default: keep the Brief".

Evidence:
- Rules :81: "The line plays over footage of the thing, never over a brief panel or a walk to the water cooler." A fail on a T rule is at least a Major (rules :9).
- From 3.79 s to 20.84 s the viewer sees a title card (6.95 s), a kiosk panel of text (6.95 s) and a red card (3.16 s). No one moves and nothing is played until 20.84 s, 29 percent of the way in.
- The Brief panel in frame carries about 100 words (erb :657, less its first sentence), while the burned caption gives a second wording of the same definition. The viewer has 6.95 s to read one of them.
- The take has to cut a sentence out of the game's panel to keep "authorised exercise" off screen (script :227). That is the one place the banned wording is a single DOM slip from being in frame.

Fix, no timing change (beats stay 6 / 11 / 11 / 5, the drop stays on the red card at b28):

- **Beat 2 (b6 to b17) becomes footage.** Take t19 holds on the office after Joanne's line, and v40 plays over it with the same two captions. An ordinary office under "The only security awareness training where you play the attacker first." tells the viewer this office is the target. Chip `THE OFFICE` stays; no seat tab.
- **Beat 3 (b17 to b28) becomes the title card with the definition on it**, which S1 and M8 allow ("a title, or a title plus the topic definition, and the narrator speaks across it"). Title "Shadow IT"; body "The shortcuts staff take" (24) over "that IT doesn't know about" (26). v30 plays across it, unchanged: 11 words, gate 6.55, worst 6.27, slack 0.28. No burned caption for v30, since the card shows the words (set `"caption": false`, as for v43 and v44).
- Take t17 and its DOM edit are dropped. The Brief is no longer in the trailer.
- Take t19 changes: hold 11.0 s from `share_bubble` - 1.0 instead of 4.0 s; set `chattiness` 0 on both NPCs from the end of Joanne's line (the t11b method, script :229), and assert no bubble from `share_bubble` + 3.5 to + 10.0. Whether the kettle pair stays put that long is not checked here. If they walk off, cut at b6 to a zoom 1 wide of the room (1 / 0.5625 / 1) from the same take.

If t19 cannot give that shot, keep the script's default (the Brief). The chapter-card alternative in owner question 3, as written, would put two cards and then a third back to back and is worse than the Brief.

### M2. "You play the attacker first" is followed by 23 s in a red seat that is not the attacker's

Quote: script :50, "Seat tabs: `SHORTCUT` (red, beats 5 to 8), `ATTACKER` (red, beats 9a and 9b), `DEFENDER` (blue, beats 11 and 12)." And v40 at 3.9 s: "The only security awareness training where you play the attacker first."

Evidence:
- The promise is heard at 3.9 s. The attacker's seat starts at 43.58 s. Between them the viewer is told "Take the shortcut" on a red card and plays under a red tab.
- Nothing in beats 4 to 8 says who the viewer is. Having just heard "you play the attacker first", the plain reading is that sending client files to a personal inbox is the attacker's move. "Now you play the attacker" at 43.58 s then contradicts it.
- The episode itself puts the staff seat first: erb :5, "First you make the calls anyone would under a deadline ... In between you can try the attacker's side". "First" in v40 is true as "before you defend" (erb :776 to :779, `after: "mistake"`, ahead of `defend`), and S4 makes it a claim about the course. At the open it is heard as a promise about what comes next, so the cut has to mark the staff seat as its own.
- Two tabs in the same red give three seats two colours.

Fix (text and colour only, no re-voice):

- Tab for beats 5 to 8: `STAFF` (5) in a neutral colour (the panel grey or amber), with the purple stripe kept. Red is then the attacker's alone, blue the defender's. The chips `PERSONAL EMAIL`, `SIX MONTHS LATER` and `A VISITOR'S USB STICK` are unchanged and still name the shortcut.
- The red card keeps its colour and text (rules :15 keep red for the first half). The tab does the work.
- With this, v42's "Now" reads as the change of seat it is meant to be.

### M3. The attacker's seat names the role and never says the act, the reason or the gain (S2 check)

Quote: v42 "Now you play the attacker." is the only narrator line in the seat. Script :170: "In 9b the chip gives the reason the trick works; without it nothing in the cut says why Joanne's question matters." The chip is `KINDNESS DOES THE WORK`.

Evidence:
- Rules :27: "The first half has at least two narrator lines in the imperative or first person from the attacker's side." The script has none in the imperative and one in the second person. Its own house rule (script :12) says the attacker's side is told as "what they leave, why it gets picked up, what they get". The third is missing everywhere.
- Heard only: "Now you play the attacker." then Joanne, "Someone's dropped a memory stick. Whose is this?", then "Now you defend." A listener is never told the stick was left on purpose or what happens next.
- The chip drops the word that made Nilesh's line clear: ink :92, "Kindness does the attacker's work." Without "attacker's", a new viewer has 3.16 s to read a 47-character bubble, a tab and a chip and to work out what "the work" is.
- The pay-off exists in the episode: Joanne plugs it in (erb :1599 to :1608, `npc_used:ca15_ops_pc` sets `ca15_drop_used`), and Nilesh says why, ink :47: "She was being kind, and that's what a drop relies on."
- The r5 reviews ruled out adding the plug-in bark as a third shot (r5 R2 sell :24), so the fix below stays inside two shots.

Fix:

- **9b chip:** `SHE'LL PLUG IT IN TO HELP` (25). It is the attacker's forecast, it says why her question matters, and it states the outcome the cut does not show. True at erb :1599 to :1608 and ink :47, :92, :93. Read with 9a's chip: no label, no note, so she'll plug it in to help.
- **9a line, one beat longer.** 9a takes a beat from beat 11: 9a is b69 to b76 (7 beats, 4.42 s), 9b b76 to b81, blue card b81 to b85, beat 11 b85 to b93 (8 beats, 5.05 s). Sum 6 + 11 + 11 + 5 + 8 + 10 + 10 + 8 + 7 + 5 + 4 + 8 + 12 + 11 = 116.
  - v42 becomes "Play the attacker. Leave a stick." Play / the / attacker (3) + Leave / a / stick (3) = 6 words, one stop. Window 4.42, lead 0.1, gate 4.02. Stops read 3.27, rate read 3.42, worst 3.42, slack 0.60. Captions A "Play the attacker." (18), B "Leave a stick." (14).
  - Risk: a short line with a stop can run slow. At the cached v1c's rate (0.672 s a word) six words take 4.03 s, 0.01 over the gate. Reserve: the scripted "Now you play the attacker." (worst 2.85, slack 1.17).
  - Shot: in = `drop_land` - 3.03, so the stick still lands 1.39 s before the cut and "Leave a stick" is heard as it goes down. The t11b no-bubble assert widens from `drop_land` - 2.5 to `drop_land` - 3.1.
  - Beat 11 at 8 beats: see M4 for the line.
- This gives two imperative sentences from the attacker's side in one line, not two lines. The S2 count cannot be met inside S3's cap on ca15 ("keep it short and in proportion"). AC0 should say whether ca15 is excused the count. The seat grows from 11 beats to 12 (7.58 s, 10.3 percent of the cut).
- If the beat is not moved: keep v42 and change only the chip.

### M4. "Now you defend" shows nobody defending, and the lesson that follows answers a different question (T3, T7)

Quote: script :65 to :66, "you play the defender: the inbox list, held for the whole shot; no message opened; verbs and counter hidden", then Nilesh: "That's shadow IT for you. If the official way's slow, tell us rather than building your own way round."

Evidence:
- Rules :101: "Fail if any narrator line introduces an idea that is neither set up before it nor paid off after it." v46 ("This time, a stick arrives in your post.") is set up by 9a. Nothing after it says what the defender does with the stick.
- The cut runs two threads. Shortcuts: hook, v31, two picks, Nilesh's "tell us". Sticks: v34, v35, 9a, 9b, v46. The attacker and defender pitch rides on the stick thread, and the stick thread is the one left open. A posted stick is not something staff do because the official way is slow, so Nilesh's line does not read as its answer.
- The episode has the answer: erb :341, "A stick that came in the post is a found stick: don't plug it in ... Hand it to IT", and ink :61. T2 allows one lesson, so it cannot be added as a second statement.
- On screen for 5.68 s: a list of six subject lines, no verbs, no selection. Row 1's subject is "A padded envelope came in for you, marked from the client" (erb :323). The word "stick" is in the body (erb :325), which is not shown. Script :386 says the shot "needs only the posted-stick rows readable"; only row 3's "catalogue on a USB" (erb :408) says so, and in 9:16 and 1:1 the script itself calls the panel texture (script :164).
- "Arrives in your post" is spoken over an email inbox, which a viewer may hear as email.

Fix (keeps one lesson; Nilesh's "tell us" becomes the answer to a question the cut asks):

- **Chip for beat 11:** `PLUG IT IN, OR HAND IT IN?` (26) in place of `YOUR INBOX`. It puts the defender's decision on screen as a question, with the verbs still hidden (M9). Both halves are the episode's words: erb :433, "hand it in rather than plug it in"; erb :341, "Hand it to IT". Nilesh's "tell us" then answers both threads: bring it to IT.
- **v46 becomes "This time, the stick comes to you."** This / time (2) + the / stick / comes / to / you (5) = 7 words, one stop. "The stick" ties it to the one just left, and "post" over an inbox goes. True at erb :323 and :325. Caption "This time, the stick" (20) over "comes to you." (13).
  - At the scripted 9 beats: window 5.68, lead 0.1, gate 5.28, stops read 3.77, rate read 3.99, slack 1.29.
  - At 8 beats (if M3's beat moves): window 5.05, gate 4.65, slack 0.66. The scripted v46 would have 0.09 there.
- **Take t06b:** have row 1 selected (highlighted) without opening it, so the eye lands on the padded envelope. If selecting opens the reading pane, leave it unselected.
- Not proposed: opening the message. Its body quotes the note and a phone number (erb :325), and r5 R1 sell :76 already treated an opened body as a worked lure.

## Minors

**m1. v41 says what IT lost, not what the attacker got.** Quote: "An attacker breaks in. IT never knew the copy existed." Evidence: erb :691 ends "The client got a convincing fake invoice built from them." The owner's note asks the film to explain what an attacker does, and the second sentence is the IT department's view. Option, if the owner wants the gain said: "An attacker breaks in. Your client gets a fake invoice." An / attacker / breaks / in (4) + Your / client / gets / a / fake / invoice (6) = 10 words, one stop; gate 5.92, stops read 5.25, rate read 5.70, slack 0.22 (same as now). Caption B "Your client gets" (16) over "a fake invoice." (15). The page in frame still reads "IT had never known the copy was there". The scripted line is true and ties to the definition, so this is a choice, not a defect.

**m2. The hook passes T6 weakly.** Quote: "The file share's crawling again." Evidence: erb :1583, one of three lines in a random pool, added for this trailer (a5ff69226). With the title covered it hints at slow IT, not at risk. It earns its place as the cause: v31, card 1 (erb :578) and Nilesh (ink :65) all answer it. Keep it. Check on the take that the bubble is readable in 16:9 at zoom 2; rules M5 ask for a burned caption on every voiced line in all three aspects, and the script burns the hook and 9b in 9:16 only.

**m3. The product is never named.** Quote: script :306, "The cost is that the brand name is first heard at the close, in 'Learn on Hacktivity.co.uk'." Evidence: with v1 gone (W4), "Hacktivity Cyber Aware" is neither spoken nor listed on any card in the script; the open card is "Shadow IT / Tarrowby Logistics". Fix: a text line "Hacktivity Cyber Aware" (22) on the title card and on the close card above the plate. No re-voice.

**m4. The take assert misses three words from the S2 list.** Quote: script :220, `/authoris|exercise|audit|\btest\b|\bscope\b|red.team|pen.?test/i`. Evidence: rules :27 also list "booked", "engagement" and "assessment"; the script's own ban list (script :12) adds "simulated". None appears in a visible string in the erb or ink today (grep: only `red_team` ids at erb :53 and :1070, "In scope" at :560, and `#delivery` tags in ink). Fix: add `booked|engagement|assessment|simulat` to the pattern.

**m5. Section 9 row 5 is out of date.** Quote: script :294, "**requested**, not made". Evidence: `scenarios/ca15_shadow_it/mission.json` :3 already reads "Only the inbox is scored, and reporting when you're unsure is always fine and never marked down." (04ff15447). Fix: mark the row made.

**m6. The description shown beside the trailer still carries the banned framing.** Evidence: `scenarios/ca15_shadow_it/mission.json` :3, "On an authorised exercise at Tarrowby Logistics, a fictional haulier". It sits on the course page next to a trailer that has taken that wording out. Fix: add it to form item caauth with the Brief (owner question 9); no change to the trailer.

**m7. `THE APPROVED WAYS` is vague to a viewer who has not seen the game.** Evidence: erb :764, "Match each shortcut to the approved way"; approved ways of what is not on the card. Fix: `APPROVED ALTERNATIVES` (21), already on offer in owner question 5.

**m8. Proportion (S3).** The attacker's role is stated at the open, in 9a, in the close VO, on the close card and on a tab, for a step the episode offers as optional: erb :5 and :657, "you can try the attacker's side"; mission.json :3, "You can try". The footage share is fair (6.9 s, or 7.6 s with M3). This is what the owner's note asks for, so no change; do not add a further mention.

**m9. Two rubric scores are generous.** Script :272 gives O2 a 3 on the strength of the chips; with the chip as written I score it 2. Script :274 gives P1 a 2 for a still list; I score it 1.

## Rule checks

| Rule | Result | Note |
|---|---|---|
| S1 narrator sells | pass | No bullet cards. Every shot over 4 s has a narrator or cast line. But see M1 on the run of cards |
| S2 attacker's words, no trade wording | wording pass, count fail | No banned word in VO, cards, chips, tabs or captions. No imperative attacker line (M3) |
| S3 no false attacker seat | pass | Seat is real (erb :652, :776; ink :86). Not the hook. Proportion note m8 |
| S4 one "The only..." line | pass | Fixed wording, once, at the open under the rule's let-out, raised as question 2 |
| S5 "Also inside:" | pass | Three chips, each cited and confirmed: erb :595; :629, :445, :379; :764, :529 |
| S6 a choice a viewer could get wrong | pass | Card 1 (erb :578) and card 3 (erb :612) are both argued |
| S7 spoilers | pass | No score, tally, grade or debrief in frame |
| T1 definition over footage | fail | M1. The definition itself is 9 words and clear |
| T2 one lesson | pass | Nilesh, ink :65 |
| T3 one thread | fail | M4: v46 is not paid off |
| T4 defend half opens on the first-half trick | pass in words | The picture does not show a stick (M4) |
| T5 two picks, each with its cost | pass | |
| T6 hook is about the topic | weak pass | m2 |
| T7 ending closes its loop | pass for the shortcut thread | Stick thread open (M4) |
| T8 no game furniture | pass | |
| T9 the episode's own image | pass | The stick by the kettle and Joanne finding it |
| T11 true, no stronger than the episode | pass | Table below |
| W3 CTA | pass | |
| W4 opening line v1 | not met, by design | Owner question 2 |

## Truth table

Every line was checked in the files on this branch.

| Claim | Where | Result |
|---|---|---|
| Hook "The file share's crawling again." | erb :1583 | true; one of three pooled lines |
| v40 "...you play the attacker first." | erb :652, :776 to :779; ink :86 | true as "before you defend"; the step is optional (erb :5). See M2 |
| v30 definition | erb :657, :671; ink :68 | true |
| v31 "The official way's slow." | erb :664; ink :65 | true |
| v32 "Client files go to a personal inbox." | erb :588 | true |
| v41 "An attacker breaks in. IT never knew the copy existed." | erb :691 | true; the episode does not use the word "attacker" here, and the reading is fair |
| Chip `SIX MONTHS LATER` | erb :658 `flipHeading` "Six months later"; :5 "six months on" | true |
| v34 "Unknown devices plugged into work laptops. Even a USB stick." | erb :616, :671 ("down to a USB stick"); ink :87 | true |
| v35 "Its program copies every folder in reach." | erb :699 | true |
| v42, chips `NO LABEL, NO NOTE`, `KINDNESS DOES THE WORK` | ink :86, :89, :92 | true; the chip drops "attacker's" (M3) |
| 9b "Someone's dropped a memory stick. Whose is this?" | erb :1596 | true |
| v43 "Now you defend." | erb :665, :660, :667 | true |
| v46 "This time, a stick arrives in your post." | erb :323 (subject), :325 (body: "Inside there's a USB stick"), :408, :410 | true; the script cites :323 only, and "stick" is in the body |
| Nilesh, beat 12 | ink :65, gated on `episode_e15_shadow_it_defend_complete` (ink :64) | true |
| "A stick in the post is a found stick, whatever the note says." (script :42) | ink :61 | true |
| v44 | the cut itself | true |
| "Also inside:" chips | erb :595, :629, :445, :379, :764, :529 | true |

## Rubric (trailer-observable, 0 to 3)

| Item | Script's score | Mine | With the fixes | Evidence |
|---|---|---|---|---|
| F1 hook | 2 | 1 | 2 | Familiar grumble, then 17 s of text screens (M1) |
| F3 agency | 2 | 2 | 2 | Two picks shown as actions; the viewer leaves the stick |
| F4 living world | 3 | 3 | 3 | Kettle, Joanne, Nilesh |
| O1 attacker method | 2 | 2 | 2 | Leave it, she picks it up |
| O2 attacker reasoning | 3 | 2 | 3 | Reason sits in an elliptical chip (M3) |
| O4 tone | 3 | 3 | 3 | No blame; "tell us" |
| P1 practice | 2 | 1 | 2 | A still list, no decision posed (M4) |
| A1 accuracy (gate) | pass | pass | pass | The reorder is declared (script :275) |
| A2 safe takeaway (gate) | pass | pass | pass | Pattern level; no readable lure |
| Total | 17 | 14 | 17 | of 21 |

## Recommendations on the owner questions (script section 10)

1. **Two attacker shots (C) or one (A).** C. The find is what shows why the trick works, and it is the only moment another person reacts to the viewer. Change the 9b chip as in M3.
2. **Where the "The only..." line sits.** At the open, as scripted, on two conditions: the line plays over the office and not a card (M1), and the staff seat gets its own tab and colour (M2). The script's sums for the late position hold: 14 words at 0.57 s is 7.98 s, which needs a 14-beat close (gate 8.44 s), and the three beats can only come from lines that are already thin, which costs "An attacker breaks in" and "This time". The open also puts the selling point in the first 10 seconds, where a viewer who leaves early still hears it. What it costs: the brand name is not heard until the last line (m3 gives it a text line on two cards), and W4's v1 is not used in this trailer.
3. **Definition over the Brief panel.** Neither option as written. Put the definition on the title card and move v40 onto office footage (M1). It takes the Brief, and its first sentence, out of the trailer with no timing change. If take t19 cannot hold the shot, keep the Brief; do not use a separate chapter card.
4. **The close line.** Keep v44 and the card "Play the attacker ·" over "Then the defender". "Take the shortcut · Then play both sides" brings back a third idea at the close and "both sides" is vaguer than the two named roles.
5. **The "Also inside:" row.** Keep the label and the row. Chips `PERSONAL GROUP CHATS`, `FREE APPS`, `APPROVED ALTERNATIVES` (m7). Leave giveaway sticks out: sticks are the featured thread.
6. **"Unknown devices plugged into work laptops".** Keep the episode's words and the chip `A VISITOR'S USB STICK`. "Untrusted" appears nowhere in the episode, and the chip that names the visitor tells the viewer whose stick it is, which `AN UNTRUSTED USB STICK` does not.
7. **The 9b fallback.** Agree with the default: review renders only. A voice that leads its bubble by 0.55 s and an 11 percent void would be the weakest frame in the cut, on its best beat.
8. **Beat 11 never opens a message.** Agree: keep the list. Pose the decision with the chip `PLUG IT IN, OR HAND IT IN?` and change v46 as in M4, so the shot asks something.
9. **"Authorised exercise" in the Brief and the episode files.** Agree with the default for the trailer. With M1 the Brief leaves the cut and the DOM edit is not needed. Add the mission description (m6) to form item caauth, since it is shown beside the trailer.

## If all four Majors are taken

Beat table changes only at 9a to 11: cuts at b6, b17, b28, b33, b41, b51, b61, b69, b76, b81, b85, b93, b105, b116. Narrator words: 85 - 5 + 6 - 8 + 7 = 85. Lines to voice change: v42 (new text, old text kept as its reserve) and v46 (new text). Takes: t17 dropped, t19 longer, t11b assert window wider, t06b with row 1 selected. Text layers: tab `STAFF`, chips `SHE'LL PLUG IT IN TO HELP` and `PLUG IT IN, OR HAND IT IN?`, title card body, brand line on two cards, `APPROVED ALTERNATIVES`.

## Not checked

- Whether the kettle pair stays in place for the 10.7 s that M1's beat 2 needs.
- The colour tokens available for a neutral seat tab.
- Clip lengths, crops and take marks (the timing review's ground).
- The defend-only twin: the script's own note to the integrator stands (`ca15_shadow_it_defend` has no attacker step and no "tell us" line; grep finds no "attacker" in its erb).
