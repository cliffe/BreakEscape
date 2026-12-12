# ca12 trailer script r5: R2 sell and truth review

27 Nov 2026. Independent review of `docs/video/scripts/ca12_trailer_script_r5.md` (2c118b3e8) against `docs/video/recipes/ca-trailer-rules.md`, the two ca12 scenario files, their ink, and the CA fun and USP rubric. No earlier review was read. The script is not edited by this review.

**Counts: 0 Blocker, 3 Major, 7 minor.**

Gate used throughout: the longer of words x 0.57 s and (words x 0.495 s + 0.3 s for each internal stop), ending 0.3 s or more before the cut. Lines over gameplay start 0.1 s after the cut. Beat = 0.6815 s.

"att" is `scenarios/ca12_visitor_tailgater/scenario.json.erb`; "def" is `scenarios/ca12_visitor_tailgater_defend/scenario.json.erb`.

## Verdict

The first half is the best part of the script. Three short orders in the intruder's voice (pull on, wait, walk in), one picture that only this episode has, and a guard who waves the courier through. It is true to the episode and it sells the course's angle.

Three things hold it back. The film opens on a member of staff going through a door, with no stranger in sight until 26.6 s. The panel after the hero shot says nobody had to say yes, 2.6 s after a guard said yes. And from 47.7 s to the end, a third of the running time, nothing on screen is being played: a text card, a portrait, the close card. The lesson is in that stretch, as words on a card, when the episode has a scene of the lesson being done.

## Majors

### Major 1. The last third has no play in it, and the lesson is a text card

Where: beats 13 to 16, 47.706 to 70.877 s (23.2 s of 70.9 s).

What is wrong:

- The last moving game picture is the pointer on the `choice` card, ending at 47.7 s. After it: a 7.5 s text card, a 4.1 s portrait, an 11.6 s close card.
- The lesson card has a title and a body, and the body is the lesson. M8 allows a title and "at most, the topic definition"; S1 says the same. The script cites ca16 as the model, so this may be accepted practice, but by the rule as written it is a miss.
- The words land: the viewer hears them and reads them, and could repeat them (T2 passes). The scene does not. A viewer is told what to say and never sees anyone say it, or what happens next.
- Two shots earlier the blue card says "You run the front desk". "Then walk them to reception" makes no sense from the reception seat. The episode's line is a Monday card for any member of staff (att `:734`); the trailer has put it in the receptionist's mouth.

The episode already has the lesson being done. A visitor reaches the studio door: "Hi, I'm Camila, here for Yasmin Chaudhry. She said to come straight up." The learner can pick "Reception's just through there. They'll sign you in.", and she answers "Oh, of course. I'll do that." (`scenarios/_office_kit/ink/camila_ospina_ca12.ink:33`–`:39`). The other picks are "Of course, go on through." and saying nothing, so it is a choice a reasonable person gets wrong (S6), and Lorna's later line confirms what Camila was after (att folder, `ink/lorna_easton.ink:41`).

Fix: replace the `lesson` card with two shots from that scene and split v26 across them.

| id | Line | Words | Internal stops | Rate read | Stops read | Governs | Shot | Slack |
|---|---|---|---|---|---|---|---|---|
| v26a | Ask: can I help you find someone? | 7 | 1 | 3.99 s | 3.77 s | 3.99 s | 7 beats, 4.771 s: the visitor arrives at the studio door, before the choice list is up | 0.68 s |
| v26b | Then walk them to reception. | 5 | 0 | 2.85 s | 2.48 s | 2.85 s | 5 beats, 3.408 s: she turns back towards the desk after the pick | 0.46 s |

That is 12 beats against the card's 11, so the total becomes 105 beats, 71.559 s (M10 holds). v26a is already the script's v26 reserve wording, and v26b is the card's body line, so no new wording is introduced. Captions: "Ask: can I help you\nfind someone?" (19, 13) and "Then walk them\nto reception." (14, 13).

It also gives Lorna's "pushy visitor" something to refer to, and it puts the lesson at a door, where "walk them to reception" makes sense.

Needs a scout before it is adopted: which seat the scene is played in, its entry state, whether Camila's bark falls under v26a (M9), and whether the choice list is on screen during either line. If the scout fails, the card stays as scripted for this round and owner question 3 stands.

### Major 2. The panel says nobody had to say yes, straight after the guard says yes

Where: `tailgate` (beat 8) into `flip` (beat 9).

What is wrong:

- Yusuf's caption is "Delivery? Studio's straight through." (att `:2329`). The next shot's panel reads "The door held, so nobody had to say yes." (att `:700`). A silent viewer reads both within about 3 s.
- The script logs it as episode row 7 and "No trailer change". The contradiction is in the trailer's own frames, so T11 applies to the trailer whatever happens to the episode.
- The honest account of the trick is that the hi-vis got the courier past the guard and the held door spared him the badge reader. The film shows exactly that. Only the panel line tells it differently.
- The shot is also overloaded: heading 6 words, line 9, caption 6. That is 21 words in 4.771 s, about 4.4 words a second.

Fix, either of:

- In `t21r_flip_tailgated`, add the panel's line to the stylesheet that already hides the tab strip (`visibility: hidden`), so the frame holds the heading "In behind a member of staff" and v24's caption. 12 words in 4.771 s.
- Land the episode change before the take. Suggested panel line: "The door held, and the hi-vis did the rest." (9 words, 43 characters, not spoken, so no VO gate; with the heading and caption it is still 21 words, so the first fix reads better on screen). Row 7's own proposal, "The door held, and nobody checked.", has the same fault in a smaller way: the guard looked and asked.

v24 does not change: "You're in, among the client plans." 6 words, 1 stop, rate read 3.42 s, stops read 3.27 s, governs 3.42 s, slack 1.25 s.

The thread sentence at the top of the script carries the same claim; see minor 1.

### Major 3. The hook has no stranger in it

Where: beats 1 to 3, 0 to 14.3 s.

What is wrong:

- The first 3.4 s is a member of staff badging through a door and saying good morning. Then a 5.5 s title card. A viewer who gives a clip three seconds has seen a man go to work.
- T6 asks that the hook alone hints at the topic. A badge door hints at doors. It does not hint at someone coming in behind.
- The topic line, "a stranger follows staff through the door", plays over an empty doorway. T1 asks for "footage of the thing". The shot shows the gap; nobody uses it.
- The episode's own image (T9), the hi-vis going through the held door, arrives at 26.6 s.

Fix: open cold on the trick. Take the hook from `t23_tailgate`: the 3.408 s that end 0.1 s before `room_entered:training_room`. Jun is through, the courier is walking at the open door, and the cut comes on the threshold, before Yusuf speaks. No new take and no change to the running time. The hero shot at 26.6 s then pays it off with the guard's line. `t22_door_holds` still supplies the topic shot.

| id | Line | Words | Internal stops | Rate read | Stops read | Governs | Shot | Slack |
|---|---|---|---|---|---|---|---|---|
| v19 (new, optional) | He badged in. You didn't. | 5 | 1 | 2.85 s | 2.78 s | 2.85 s | hook, 5 beats, 3.408 s, start 0.1 s | 0.46 s |

Caption: "He badged in.\nYou didn't." (13, 11). Chip `THE BADGE DOOR` (14). If Jun's second "Morning, Yusuf." falls inside the window, drop v19 and let the picture carry it (M9); the take constraint in "The hero beat" already puts his speech before the hero in-point, so check it against this earlier window too.

Confidence: lower than for Majors 1 and 2. The hook as scripted is true and passes T6 on a generous reading. I hold it at Major because the opening seconds decide whether the rest is watched, and the fix costs nothing.

## Minors

**minor 1. The thread sentence repeats the panel's claim.** "walk in behind him so nobody has to say yes" is at odds with Yusuf's line. Replacement clause: "walk in behind him while the door is still open" (9 words; not spoken, no gate).

**minor 2. The choice shot asks a question and the film never answers it.** The chip is `NO BADGE. LET THEM IN?`; the pointer wavers between the two wrong buttons and stops between them. The next thing the viewer gets is advice for a different situation. Fix: the pointer's last move goes to "Check first" and rests there for the final 0.7 s, unpressed, with no verdict shown. That is the episode's answer (def `:478`, `:487`), S7 allows it, and S6 is still met because the right button is not obvious until the pointer finds it. The pointer as scripted is honest about the game (nothing pressed, no faked result), and it passes over "Report" on its way across, which is fine. Chip unchanged: 5 words, 22 characters, silent shot, no gate.

**minor 3. Close stage 1 is a lot to read.** Name 3 words, "Also inside:" 2, chips 11, v28 caption 11: 27 words in 6.815 s, with the chips up for 5.8 s. A silent viewer will not finish. Fix: two chips, "Fake fire inspectors" (20) and "A cover story at the desk" (25); S5 allows two. That is 25 words less 3, so 22 on the card with the caption. v28 is fixed and unchanged: 11 words, 0 stops, governs 6.27 s, slack 0.45 s.

**minor 4. `THE STAFF DOOR` does not set up "without a badge".** The episode's own term is a "badged door" (att `:259`). Replacement chip on hook, topic, watch and tailgate: `THE BADGE DOOR` (3 words, 14 characters; not spoken).

**minor 5. Lorna's "pushy visitor" has no referent in the cut.** The tailgater was sly and the colleague polite. The line still stands alone and nothing else in her cache makes the point, so keep it: "Nobody's in trouble for slowing a pushy visitor down." (9 words, 0 stops, measured 2.84 s of speech; cast line, not gated). Major 1's fix gives it a referent.

**minor 6. The kit dialog shows 45 words, including "the letter".** Nobody reads it in 3.4 s, and "the letter" is the authorisation letter, which S2 keeps out of the trailer. No banned word is in frame, so it passes, but row 4's 22-word text is cleaner: "Put the hi-vis on? In it you pass for a delivery, and staff may let you follow them through the studio door." (22 words, not spoken). See owner question 4. v21 is unchanged: 5 words, 0 stops, governs 2.85 s, slack 0.46 s.

**minor 7. The compression note understates the route.** The script says Jun's loop starts after the learner has spoken to the desk and walked away. It should also say that a learner whose desk conversation succeeds never tailgates: the tailgate needs an outcome other than `got_it` (att `:1347`), and `got_it` takes the other branch (att `:1356`, "One conversation got you past desk and door."). Nothing the narrator says is false, and the third chip covers the desk route. Replacement note for the script: "The tailgate is one of two ways in; a learner who talks their way past the desk does not use it." (not spoken, no gate).

## The points asked about

**The sell to a general viewer.** Strong from 14 s to 37 s. No trade words anywhere in the trailer's text; my own search of VO, cards, chips and captions for the S2 list found nothing. Weak at the two ends: Major 3 and Major 1.

**The attacker seat (hi-vis, wait, walk in behind).** Honest. Each step is what the learner does: the hi-vis is put on from the kit (att `:2025`), the door opens for Jun and holds 2.5 s (att `:2130`–`:2131`), and entering in the hi-vis sets `ca12_tailgated` (att `:1346`–`:1352`). Two caveats, both covered above: the guard does say yes (Major 2), and the tailgate follows a desk conversation that the trailer leaves out (minor 7). No audit or authorised-test framing reaches the screen, provided the brief panel, the letter item and Jo stay out as the edit notes say.

**Red card title "Get in without a badge".** Keep it. It is an order from the intruder's side, 22 characters, and it says something the voice under it does not. The S2 requirement of two attacker-side imperatives is met several times over (v21, v22, v23, the card).

**The lesson on a 7.5 s card.** The words land; the scene does not. Major 1.

**Lorna at 3.17 words a second with a held caption.** Acceptable. The 3.0 limit in M3 is a narrator gate; this is nine words of ordinary speech from a cast member. The caption is 51 characters over 4.089 s, about 12.5 characters a second, well inside normal subtitle speeds, and it is up 0.46 s before she speaks and 0.79 s after. Three caption lines over a portrait is tall; frame-check 16:9 with the game's bar masked.

**The choice shot's pointer.** Honest, but it leaves its own question open. minor 2.

**The close.** Passes S4 (one "The only" line, v28, late, spoken once) and W3 (exact CTA). Stage 1 is heavy for a silent viewer: minor 3.

**The last picture.** The plate "Learn on Hacktivity.co.uk" is right by W3. The problem is what comes before it: the last picture of the game being played is at 47.7 s. Major 1.

## Truth, line by line

| Line | Rests on (checked at the line) | Result |
|---|---|---|
| v1 | Fixed batch line (W4) | Pass |
| v20 "Tailgating: a stranger follows staff through the door." | att `:259`, def `:105`, def `:248`, def `:251` | True. Seven-word definition. Footage under it has no stranger (Major 3) |
| v2 "First, you play the attacker." | att `:5`, att `:34` | True; the attack half comes first |
| Red card "Get in without a badge" | att `:1346`–`:1352` | True |
| v21 "Pull on a courier's hi-vis." | att `:5`, att `:2025` | True |
| v22 "Wait for someone with a badge." | att `:1836`–`:1882`, att `:2130` | True |
| v23 "Then walk in behind him." | att `:1346`–`:1352` | True |
| Yusuf "Delivery? Studio's straight through." | att `:2329` | True; fires in the hi-vis when the desk did not say yes (att `:2326`) |
| Flip panel | att `:700`–`:701` | Episode text, but contradicts Yusuf on screen (Major 2) |
| v24 "You're in, among the client plans." | att `:378`, def `:251`, def ink `:28` | True of the episode's stated consequence. The attack half itself shows no plans; the line rests on card and ink text. Acceptable |
| Blue card "You run the front desk" | def `:5` | True |
| v25 "Watch someone try it on you." | def `:225`, `:234`, `:238` | True; T4 holds, same trick both halves |
| `choice` | def `:453`, `:478`, `:487`; att `:331`–`:334` | True; a hard item |
| v26 | att `:734`, def `:573` | True, near verbatim. The episode says it to all staff, the trailer to the receptionist (Major 1) |
| Lorna | att ink `:49` | True; said once the desk half is complete |
| v28 | S4 fixed line | Pass; true here |
| v29 | W3 | Pass |
| Chips | att `:431`, `:448`; def `:495`, `:153`; att `:34`, `:705` | All three are in the episode |

Arithmetic spot-checked for v20, v26, v28, the beat times and the 104-beat total: all correct.

## Rules checklist

| Rule | Result |
|---|---|
| S1 | Pass on VO cover (silent shots 2.045 s and 3.408 s). Lesson card body is a strict miss (Major 1) |
| S2 | Pass |
| S3 | Pass |
| S4 | Pass |
| S5 | Pass; two chips advised (minor 3) |
| S6 | Pass |
| S7 | Pass, with tallies and verdicts hidden in the takes |
| T1 | Pass on wording; footage weak (Major 3) |
| T2 | Pass |
| T3 | Pass |
| T4 | Pass |
| T5 | Not applicable |
| T6 | Weak pass (Major 3) |
| T7 | Pass; Lorna's line is a statement and stands alone |
| T8 | Pass |
| T9 | Pass; no research or builder footage |
| T10 | Not applicable |
| T11 | Fail on the flip panel (Major 2); pass elsewhere |
| M1, M2 | Pass as written; fit tests are for the takes |
| M3, M4 | Pass; smallest slack 0.33 s; reserves gated |
| M5 to M7 | Pass; largest line 28 |
| M8 | Strict miss on the lesson card body (Major 1) |
| M9 | Pass |
| M10 | Pass, 70.877 s |
| M11 | Pass as planned; needs frame checks |
| W1 to W7 | Pass |

## Owner questions: recommendations

1. **Lorna's line.** Accept it as recorded, with the caption held for the whole shot. A re-voice would change game audio for a difference no viewer will notice.
2. **Red card title.** Take the new title, "Get in without a badge".
3. **The lesson on a card.** Do not leave it for a later round. Scout the visitor-at-the-studio-door scene now and film the lesson being done (Major 1). Keep the card only as the fallback if the scout fails.
4. **Episode text before the takes.** Change the episode first for rows 4 and 7. Both takes are new anyway, and a re-take later costs more than the wait. For row 7 prefer "The door held, and the hi-vis did the rest." If the episode change cannot land in time, hide the panel line in `t21r` and record.

## Rubric scores (trailer script, not a playtest)

The rubric is written for a played episode. Scores below are for what the script would put in front of a viewer. F6 cannot be scored from a script.

| Item | Score | Evidence |
|---|---|---|
| F1 Early hook | 1 | First 8.9 s: Jun badging in, then the title card. No stranger until 26.6 s (Major 3) |
| F2 Challenge pitched right | 2 | `choice` shows a hard item (def `:453`); its answer is never shown (minor 2) |
| F3 Agency and choice | 2 | The kit dialog offers the hi-vis; four buttons on `choice`. No choice is shown changing an outcome |
| F4 Living world | 2 | Jun's "Morning, Yusuf.", Yusuf's "Delivery? Studio's straight through.", Lorna's line. Three named-voice moments in 71 s |
| F5 Pace | 2 | 14 to 37 s moves well; 47.7 to 70.9 s is static (Major 1) |
| F6 Wants to play | not observed | Needs a viewer |
| O1 Attacker's method shown | 3 | v21, v22, v23 over the learner doing each step; the guard's line shows what it gets them |
| O2 Attacker's reasoning | 2 | The hi-vis and the held door are both shown as the reason. The panel then misstates it (Major 2) |
| O3 Turned into defence | 2 | One concrete action, said and shown as text (v26). The cue ("someone you don't recognise") is not said, and nobody is seen doing it |
| O4 Tone | 3 | No threat or blame; Lorna's "Nobody's in trouble..." closes the cast lines |
| A1 Correct | 2 | Every narrator line checks out; the on-screen panel line contradicts the shot before it |
| A2 Safe takeaway | 3 | Pattern level only; no letter, no cover-story script, proportionate advice |
| P1 Practice or outcome | 1 | The defend half is a card and a wavering pointer; no outcome in the world. Major 1's fix would raise this to 2 |

Total 25 of 36 scored. With the three Majors fixed I would expect F1, F5, O2, O3, A1 and P1 each to rise by one.

## Not checked

- Frames, takes or renders: none exist. Every framing, bubble, mask and fit note is unverified.
- The `CaClose` component and whether the close card shows any game picture.
- Whether the studio room's art shows plans (v24 rests on text).
- The visitor-at-the-studio-door scene beyond its ink: seat, entry state, timing, cached audio.
- Whether the flip panel line and the hi-vis dialog are voiced anywhere (owner question 4 assumes they are text only).
- Cached audio lengths quoted in the script (Jun, Yusuf, Lorna, v1, v2, v7); taken as given.
- The music grid offset.
- Earlier ca12 reviews, by instruction. SecGen XML and exploit guides were not opened.

## Rubric usefulness

| rubric item | helped this review? (yes / partly / no) | one-line evidence or why not |
|---|---|---|
| F1 Early hook | yes | Led directly to Major 3: the opening has nothing to wonder about |
| F2 Challenge | partly | Pointed at the `choice` shot; S6 in the trailer rules already covers it |
| F3 Agency | partly | Showed that no choice is seen changing anything, which fed Major 1 |
| F4 Living world | partly | Confirmed the three cast lines earn their place; no finding |
| F5 Pace | yes | The static last third (Major 1) is a pace finding first |
| F6 Wants to play | no | Cannot be judged from a script |
| O1 Method shown | yes | Confirmed the first half is the script's strength |
| O2 Reasoning visible | yes | Made me ask why the trick worked, which exposed the panel line (Major 2) |
| O3 Transfer | yes | "Action plus the cue that triggers it" showed the cue is missing from v26 |
| O4 Tone | partly | Confirmed Lorna's line is worth keeping despite its speed |
| A1 Correct | yes | Drove the line-by-line check and Major 2 |
| A2 Safe takeaway | partly | Confirmed the letter and cover-story text stay out; the rules' S2 note does most of this |
| P1 Practice or outcome | yes | "Telling them is not enough" is the case for filming the lesson being done |
| Missed heuristic | n/a | Nothing in the rubric covers a silent viewer's reading load (words on screen per second), which produced Major 2's second point and minor 3 |
