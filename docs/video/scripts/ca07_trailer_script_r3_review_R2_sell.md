# ca07 trailer script r3: review R2, sell and truth

27 Nov 2026. Independent review of `docs/video/scripts/ca07_trailer_script_r3.md` (7a27307f4) against `docs/video/recipes/ca-trailer-rules.md`, the episode files (`scenarios/ca07_voice_ceo/scenario.json.erb` "att", `scenarios/ca07_voice_ceo_defend/scenario.json.erb` "def", `scenarios/_office_kit/ink/graham_whitfield_ambient.ink` "graham", `scenarios/ca07_voice_ceo/mission.json`) and the CA fun/USP rubric. The script was not edited.

Reviewed on CA0's ruling for owner question 3: every voiced line is captioned (M5), Graham's cast shots get burned captions, and the retake hides his bubble.

**Count: 0 Blocker, 3 Major, 7 minor.**

Verdict: the script is honest and sells the right thing. Every narrator line is true of the episode, the attacker seat is real, and the lesson is said once in the episode's own words. The three Majors are all in the defend half's last 13 seconds: the pick's wrong answer cannot be read in the time given, the live call is not marked as a different call from the voicemail, and the caption ruling has not yet been written through the takes.

Gate figures use the script's rule: the longer of words x 0.57 s and (words x 0.495 s + 0.3 s per internal stop), with 0.3 s clear of the cut. For text that is read and not spoken (chips, an answer option) the same figure is given as reading time against time on screen.

## What passes

| Rule | Result | Evidence |
|---|---|---|
| S1 | Pass | No card carries a point the narrator does not say. The longest shot without a narrator is beat 10 (7.163 s) and Graham speaks through it |
| S2 | Pass | Trailer text has none of the banned words. v4 and v23 are imperative from the scammer's side. The in-game hits (att `:5`, `:358`, `:389`, `:563`, `:593`, `:598`, `:599`, `:1184`; def `:285`, `:298`) are all hidden or out of frame in the takes as scripted. I found no hit the script misses in the scenario files, with one gap in the reply view (minor 4) |
| S3 | Pass | See "The attacker seat" below |
| S4 | Pass | One "The only..." line, v28, late, fixed batch wording |
| S5 | Pass | Three chips, each 28 or under, each sourced (att `:406`, `:421`; def `:84`, `:105`–`:131`, `:310` all confirmed). One overlap with the cut (minor 7) |
| S6 | Pass on the item, fail on the screen time | The wrong answer is one a sensible person could give: the call does show Ravinder's saved mobile (att `:416`, `:421`). It is on screen for 1.5 s (Major 1) |
| S7 | Pass | No tally, verdict or debrief. The voicemail's first line is a tell, not a lure that could be sent |
| T1 | Pass | v20, 11 words, says who does what and what it costs, over the finance phone's own list |
| T2 | Pass | v27 is the one lesson and rests on att `:412` and graham `:32` |
| T3 | Pass with Major 2 | Graham's "Ashcarr Haulage have changed bank" is game audio and cannot be cut; it needs a label |
| T4 | Pass | An email in the boss's name to back a call (beat 5), then a voicemail and the email that backs it (beats 8 and 9). def `:216` confirms "I've left you a voicemail about it too" |
| T6 | Weak pass | The hook is a phone call from a named man. Nobody knows who Ravinder is for 32 s (minor 2) |
| T7 | Pass | Graham's question is answered by the pick, by his reply, then by v27 |
| T8 | Pass | Chips and cards are plain words |
| T9 | Pass by the letter | See "T9" below |
| T10 | Pass | "A voice proves nothing" carries what ca07 adds to the shared ring-back defence |
| T11 | Pass | Line by line below |
| W1–W7 | Pass | UK English, no "Break Escape", CTA exact, v1 shared, no variables, no lesson ban |

## Truth, line by line

| Line | True? | Checked against |
|---|---|---|
| Hook, Graham: "Ravinder's on the line, from his mobile." | Yes | att `:1072`, exact |
| v1 | Fixed line | W4 |
| v20 "Someone copies your boss's voice and rings finance for a payment." | Yes | att `:5`, `:406`, `:416` |
| v21 "First, you're the scammer." | Yes | the learner writes and sends the email (att `:506`–`:556`, `:567` `spoofsFrom`) |
| v4 "Write a phishing email to back up a cloned call." | Yes | att `:5`, `:389`: the email "would land alongside a cloned-voice call". The learner writes the email only, and the line says only that |
| v23 "Ask for a payment today, and keep it quiet." | Yes; ambiguous wording (minor 1) | att `:550` "Release it today, and keep it between us until I'm back and can explain." |
| Beat 6, Tom: "Of course, I'll release it now and keep it quiet until you're back." | Yes | att `:774`, exact. It is the `landed` reply; a weak email gets the refusal at `:775`. Showing the one that works is fair for a trailer |
| v24 "Now it's your phone." | Yes | att `:389` ("you're Tom Reilly in accounts payable, covering the finance office's phone and inbox"), def `:84` |
| v25 "Sounds like Ravinder, your boss, and says don't ring him." | Yes | def `:136`, `:146`; the episode's own note says "It sounded like him". Ravinder is the chief executive, so "your boss" holds |
| v26 "Then an email backs it up." | Yes | def `:214`, `:216` |
| Beat 10, Graham | Yes | att `:1079`, graham `:87`, exact |
| Beat 11 options and reply | Yes | graham `:89`–`:96`, exact |
| v27 | Yes | att `:412`; graham `:32` |
| v28, v29 | Fixed lines | S4, W3 |
| Script note: "the episode's voicemails have no audio" | Yes | the scenario carries `audio.clipId` (def `:113`, `:140`) but the engine marks it "reserved for the voicemail player" (`public/break_escape/js/minigames/inbox-triage/triage-kinds.js:502`); nothing plays it |

One slip in the script's own tables, not in the trailer: minor 5.

## The attacker seat (S2, S3)

Honest. The episode has an attack the learner builds and sends: they pick a sender name and address (att `:506`–`:516`), a pretext and the ask (att `:527`–`:556`), send it, and Tom replies (att `:773`–`:775`). The script claims exactly that and no more. v20 gives the voice cloning to "someone", v4 gives the learner the email, and nothing says the learner clones a voice or makes a call. The seat label `SCAMMER` and the card "You're the scammer" are plain words for what the learner does.

Beat 6 is the strongest thing in the first half. A named man answers in his own words and promises the money and the silence. It also keeps the blame off him: nothing mocks Tom, and the defend half then puts the viewer in his chair.

## The pick beat

It earns its place. It is the only moment in the defend half where the viewer is shown answering, it is the only test of what this episode adds (a voice and a number that both look right), and Graham's reply turns the principle into an action before the narrator names it. Without it the lesson card would answer Graham on the viewer's behalf.

As scripted it does half the job (Major 1). The viewer sees a click and hears "You're right", but has 1.5 s for 26 words of options, so the tempting answer goes unread and S6 is met on paper only.

## T9: mail-client screen time

By the rule's own test the script passes: the builder is on for 4.213 s against a 6 s guide, and I accept that beat 6 is a person replying, not builder footage.

The fuller count, which the T9 note should carry (minor 6):

| Kind of picture | Beats | Seconds | Share |
|---|---|---|---|
| Cards (open, two chapter cards, lesson, close) | 2, 4, 7, 12, 13, 14 | 30.336 | 41% |
| Message panels (list, compose, reply, voicemail, email) | 3, 5, 6, 8, 9 | 27.808 | 38% |
| of which email views | 5, 6, 9 | 14.325 | 19% |
| of which the voicemail | 8 | 6.320 | 9% |
| A person on screen (Graham) | 1, 10, 11 | 15.590 | 21% |

Email is on screen for more than twice as long as the voicemail in a trailer called "Cloned voices", and from 8.848 s to 42.556 s (33.7 s) nobody is on screen. Each email beat does a job (the build, the pay-off, the T4 link), and I would not cut any of them this round. The cheapest move towards the title is Major 1's fix, which gives two more beats to Graham. If a later round needs more, beat 9 is the one to shorten: with the v26 reserve it fits 7 beats (2.949 s, gate 0.469 s), at the cost of the words "backs it up".

## Findings

### Major 1. The wrong answer cannot be read (beat 11; S6)

The two answers are 14 and 12 words. They are in frame for 1.5 s before the pick, and the chat clears them once an answer is chosen. At the script's own rate the 12-word wrong answer needs 6.84 s to say; a quick silent reader needs about 2.5 s for it alone. The beat is the script's proof of S6 and the viewer cannot see what makes the choice hard.

Fix, three parts:

1. Direct the eye. In `t06`, rest the cursor on "Go ahead. It's his own mobile on the screen, so it's him." from about 0.5 s to 2.0 s, then move up and pick the first answer. The viewer reads the short wrong answer; Graham's reply then says the right one aloud, so the 14-word answer does not need reading.
2. Give the beat 16 beats (6.741 s) in place of 13. Two beats come from the spare under 75 s and one from the close plate. Totals: 7 + 14 + 17 + 7 + 10 + 14 + 7 + 15 + 10 + 17 + 16 + 18 + 17 + 8 = 177 beats = 74.579 s. Pick 49.719–56.461; lesson 56.461–64.045; also 64.045–71.208; close 71.208–74.579.
3. Optional chip on the beat, so a muted viewer who misses the option still gets the temptation.

- Replacement line (chip): `HIS NUMBER ON THE SCREEN` (24 characters).
- Words: 5.
- Gate: reading time 2.85 s (rate governs; stops read 2.475 s), on screen 6.741 s.
- Wrong answer as shown: 12 words, 2 internal stops; 6.84 s at narrator rate, not spoken. On screen 2.8 s under this fix against 1.5 s now.
- Graham's reply, unchanged: "You're right. I'll hang up and ring them both myself." 10 words, 1 stop; narrator formula 5.70 s, but he reads at about 3 words a second (script estimate 3.3 s). Pick at 2.8 s, reply 3.1–6.4 s, clear of the cut 0.341 s. If the recorded reply runs at G2's measured rate (2.77 words a second, 3.61 s), pick at 2.5 s to keep 0.33 s clear.
- Knock-on: the close plate drops to 8 beats (3.371 s). v29 at its 2.40 s planning figure ends 2.70 s in, gate 0.671 s; the most the batch clip can be for this trailer falls from 3.192 s to 2.771 s. If the batch cannot promise that, leave the plate at 9 beats and give the pick 15 (6.320 s): the total is still 177 beats, 74.579 s, and the pick falls at 2.4 s at the latest. A 16-beat pick with a 9-beat plate is 178 beats, 75.0003 s, which is over M10.

### Major 2. Two different calls read as one, and they contradict each other (beats 8 to 11; T3)

Beat 8 shows a voicemail from a number "not in your contacts" whose one visible line is "I'm on a borrowed phone, mine's died, so don't bother trying my mobile." Thirteen seconds later Graham says "Sounds just like him" and the wrong answer says "It's his own mobile on the screen". These are two calls in the episode (the voicemail on the finance line, then a live call to Graham with a faked number), but nothing in the cut says so. The only line that says a call is live is the hook, 40 s earlier. A viewer will take Graham to be talking about the voicemail, then meet "Hang up" and "his own mobile on the screen" and lose the thread. Major 1's fix makes this worse unless it is fixed too, because the wrong answer becomes readable.

Fix: a corner chip on beat 10, carried from the first frame.

- Replacement line (chip): `THEN A LIVE CALL` (16 characters).
- Words: 4.
- Gate: reading time 2.28 s (rate governs; stops read 1.98 s), on screen 7.163 s.

It follows the existing run `A VOICEMAIL`, `THEN AN EMAIL`, so the three arrivals read as a sequence. No voiced line changes.

### Major 3. The caption ruling is not yet written through the script (M5, M11)

The script's default is no burned caption on Graham's three shots. Under the ruling that is an M5 fail on three voiced lines, and the fallback sentence in "Burned captions" covers only part of what has to change:

1. Beat 1 and beat 10 descriptions still say the line is "in the game's speech bubble" and "pages through his speech bubble". `t01r` must hide the bubble, and the take notes do not yet say how.
2. Beat 11 comes from the chat view, where the game's subtitle bar prints Graham's reply. A burned caption over it doubles the line (M11). `t06` has to hide or mask the bar's text while keeping the two answers in frame; the dry-run list should add that check.
3. The framing table says "bubble in frame" for the room shots and "both answers and the subtitle bar in frame" for the pick. Both notes go.
4. The G2 cues put the question at the end of a two-line caption. Give "Go ahead?" its own cue so the question lands alone and holds to the cut.

- Replacement lines (burned captions, `lines[].text`, `caption_breaks: true`, no `speaker`):
  - Hook: "Ravinder's on the line,\nfrom his mobile." (23, 16). 7 words, 1 stop. Narrator formula 3.99 s; measured 2.193 s in a 2.949 s beat, clear 0.456 s.
  - Office, four cues from G2's speech start: "Sounds just like him." (21) at +0.00; "Ashcarr Haulage\nhave changed bank," (15, 18) at +1.30; "and he wants them\npaid today." (17, 11) at +3.90; "Go ahead?" (9) at +5.60, held to the cut. 17 words, 3 stops. Narrator formula 9.69 s; measured 6.138 s in a 7.163 s beat, clear 0.725 s. "Go ahead?" is on screen for about 1.26 s.
  - Pick: "You're right. I'll hang up\nand ring them both myself." (26, 26). 10 words, 1 stop. Narrator formula 5.70 s; estimated 3.3 s; clear 0.341 s on a 16-beat pick (0.38 s on the 13-beat pick as scripted).
- `.srt`: six cast cues, not five.

With the bubble gone nothing on screen points at the speaker, and M6 forbids a speaker prefix. Keep Graham centred in both room shots, as the framing table already has it, and check by frame that he is the figure a first-time viewer looks at.

### minor 1. v23 can be heard as an order to the scammer to keep quiet

"Ask for a payment today, and keep it quiet." reads as two instructions to the listener: ask, and keep it quiet yourself. The episode's ask tells the victim to keep it quiet (att `:550`). Tom's reply clears it up a second later, but the line should be right by itself.

- Replacement line: "Tell finance: pay today, and keep it quiet."
- Words: 8. Internal stops: 2.
- Gate: rate read 4.56 s, stops read 4.56 s; starts 23.374, ends 27.934, cut 29.073, gate 1.139 s.
- Caption: "Tell finance: pay today,\nand keep it quiet." (24, 18).
- The current reserve ("Ask for a payment today. Keep it quiet.") has the same ambiguity. Reserve for the new line: "Tell finance to pay today, quietly." 6 words, 1 stop, 3.42 s, gate 2.279 s; caption "Tell finance to pay today,\nquietly." (26, 8).

### minor 2. The hook names a man nobody knows yet (T6)

"Ravinder's on the line, from his mobile." is about a phone call, so T6 passes, but the viewer does not learn that Ravinder is the boss until v25 at 32 s. A chip on the hook tells them at once and makes the hook plainly about the topic.

- Replacement line (chip on beat 1): `THE BOSS IS CALLING` (19 characters).
- Words: 4.
- Gate: reading time 2.28 s (rate governs), on screen 2.949 s, 0.669 s to spare.

### minor 3. v25 leans on a sound the film does not have

"Sounds like Ravinder..." is true of the episode and the script is careful never to say the viewer hears it. It still asks the picture (a waveform and a transcript) to stand for a voice. No change to the line is needed; keep the waveform inside the crop in all three aspects, since it is the only sign on screen that this is audio. If the owner wants the subject said aloud instead of left to the chip:

- Replacement line (optional): "A voicemail in your boss's voice says don't ring him."
- Words: 10. Internal stops: 0.
- Gate: rate read 5.70 s (stops read 4.95 s); starts 32.222, ends 37.922, cut 38.343, gate 0.420 s, the same as now.
- Caption: "A voicemail in your boss's\nvoice says don't ring him." (26, 26).
- Cost: it drops the name, so the hook chip in minor 2 would have to carry who Ravinder is. I would keep the current v25.

### minor 4. The reply view may print the learner's account address (S2)

`t02c` hides `.mail-checklist-replyto` in the result panel and asserts that "Red team", "Red-team", "Authorised", "In scope" and "It landed" are never visible. Tom's reply, once opened, has its own header. If it prints a To line it will show `analyst@brightwellfoods.example` (att `:562`), which the assert list would not catch.

- Replacement line (add to the take's assert list and the dry-run checks): `analyst@`
- Words: 1. Not voiced, so no gate.
- If the To line shows, hide it in the injected stylesheet; the sender, subject and the one line are all beat 6 needs.

### minor 5. Text-change row 1 misquotes `mission.json`

Row 1 quotes "First you're on the red team" for both att `:5` and `mission.json:3`. The mission description does not say "red team"; it says "On an authorised exercise at Brightwell Foods, a fictional company, you first play the attacker". The request for that file should be to drop "On an authorised exercise". Row 5 should also list the sign-off "Red team lead" in the seeded email's body (att `:599`).

- Replacement line (requested wording for `mission.json:3`): "At Brightwell Foods, a fictional company, you first play the scammer"
- Words: 11. Not voiced, so no gate.

### minor 6. The T9 note counts part of the email footage

The note gives 4.213 s for the builder and 10.112 s with the reply. Beat 9 is a third email view, and the reader of the script should see the whole figure next to the title's own image.

- Replacement line (for the T9 note): "Email views are on screen for 14.325 s (beats 5, 6 and 9) and the voicemail for 6.320 s; message panels total 27.808 s."
- Words: 24. Not voiced, so no gate.

### minor 7. "Faked caller numbers" is now in the cut

R1 replaced "Bank-change requests" because the cut already showed it. Since r3 added the pick, the faked number is in the cut too: the hook's "from his mobile" and the wrong answer both turn on it, and Major 1's chip would say it outright. The chip row is meant to show what else is inside.

- Replacement line (chip): "If you can't reach them" (23 characters), from att `:407` and def `:311` ("If you can't reach the person to check, ask someone who would know, such as the finance manager").
- Words: 5.
- Gate: not voiced. Reading time for the chip is 2.85 s (rate governs). The row becomes 15 words (8.55 s at the narrator's rate) against 13 now (7.41 s), on screen for 7.163 s under v28. Both rows are over that figure, and silent reading is faster than the narrator, so I would not re-time for it.
- If the owner prefers to keep it (the chip does tell a buyer that the trap in the pick gets explained), that is defensible; then skip Major 1's optional chip so the phrase is not on screen twice.

## Owner questions: recommendations

| # | Question | Recommendation |
|---|---|---|
| 1 | Shipped finals | Take the default. Leave the 25 Nov finals up and replace them in one step. The shipped cut fails T9, T7 and T10 but says nothing false |
| 2 | Seat word | Keep both. "Scammer" is the plain word for this episode's seat and matches the card and the label; "attacker" belongs to the fixed batch line. Hearing both 45 s apart is not a clash |
| 3 | Captions on Graham's shots | Ruled by CA0: burned captions on all three, bubble hidden in the retake. Major 3 lists what the script must change, including the chat view's subtitle bar in `t06`, which the script's fallback sentence does not cover |
| 4 | The pick beat | In, at 16 beats with the cursor resting on the wrong answer first (Major 1), and with the `THEN A LIVE CALL` chip on the beat before it (Major 2). At 13 beats with a 1.5 s hold it shows a click, not a choice |
| 5 | A cloned voice you can hear | Take the default: not this cut, and put it on the ideas backlog. The hook for it already exists: both scenario files carry `audio.clipId` on each voicemail and the engine reserves the field for a player (`triage-kinds.js:502`). When that player lands, three seconds of "Hi, it's Ravinder" under beat 8 would be the title's image, and the trailer is worth a new revision then |

## Rubric (CA fun and USP)

The rubric is written for a played episode. These scores are for what the trailer as scripted shows and promises; no viewer was observed, so F6 and O3 are judged from the text.

| Heuristic | Score | Evidence |
|---|---|---|
| F1 Early hook | 2 | A cast line from 0.3 s: "Ravinder's on the line, from his mobile." A call is arriving, but the viewer cannot yet know why it matters (minor 2) |
| F2 Challenge | 1 | One choice is shown, and its hard option is on screen for 1.5 s (Major 1). 2 with the fix |
| F3 Agency | 2 | Two things the viewer's stand-in does change the world: the email gets Tom's "I'll release it now", and the pick gets Graham's "I'll hang up and ring them both myself." The other outcome of each is not shown |
| F4 Living world | 2 | Graham speaks three times and acts; Tom answers in his own words. A person is on screen for 15.590 s of 73.736 s |
| F5 Pace | 2 | 73.736 s, inside 70 to 75. 33.7 s in the middle with nobody on screen; the last 18.5 s is three cards |
| F6 Tell someone | 2 | A line a viewer could repeat ("A voice proves nothing") and the "The only..." claim. Not observed |
| O1 Goal and method shown | 3 | The viewer watches the From line filled in as the chief executive, hears the ask, and sees what it gets: a payment promised and silence |
| O2 Attacker reasoning | 2 | "Keep it quiet" and "says don't ring him" show the scammer blocking the check. Why finance, and why a Friday, are left to the episode |
| O3 Turned into defence | 3 | "Ring back on a number you already hold", tied to a cue the viewer has just seen (a call or voicemail asking for a payment) and acted out by Graham |
| O4 Tone | 3 | No fear language. Tom is not mocked, and the viewer is then put in his seat. Graham is treated as capable |
| A1 Correct | 3 | Ringing out on a saved number defeats a faked inbound number (att `:416`); a voice built from public recordings (att `:407`); nothing a practitioner would object to |
| A2 Safe takeaway | 3 | Pattern level only. The email body and the ask template are hidden in both halves; the one readable line of the voicemail is the tell. The advice is proportionate |
| P1 Practice or outcome | 2 | The habit is applied once, on Graham's call, and its outcome is shown. The bad path ("There we are. Paid.") is not |
| **Total** | **30 of 39** | No zero. Both accuracy items at 3. 31 with Major 1 fixed |

Usefulness of each heuristic for a trailer script review:

| Heuristic | Useful here? | Note |
|---|---|---|
| F1 | Yes | Maps straight onto T6 and the hook; found minor 2 |
| F2 | Yes | The "moment of thinking" test is what exposed the 1.5 s options hold (Major 1) |
| F3 | Yes | Prompted the check that each shown choice is followed by a changed line |
| F4 | Yes | Prompted the count of seconds with a person on screen (the T9 table) |
| F5 | Partly | Length is fixed by M10; useful only for spotting the 33.7 s without a person |
| F6 | No | Needs a real viewer's words; a script review can only guess |
| O1 | Yes | The core of the S2 and S3 judgement |
| O2 | Yes | Showed that the two "block the check" lines carry the reasoning, and what is left out |
| O3 | Yes | Same test as T2; confirmed the lesson has a cue as well as an action |
| O4 | Yes | Prompted the check that Tom's reply does not make him the fool |
| A1 | Yes | Line-by-line truth table |
| A2 | Yes | Confirmed the hides (body, ask template) do the job S2's note gives to A2 |
| P1 | Partly | A trailer can show one application; the "both paths" anchor does not fit 74 s |

## Not checked

- No take, frame, audio clip or render was opened. Every statement about what is in frame comes from the script's own take notes; in particular I assumed the chat clears the two answers once one is picked.
- The R1 reviews were not read, to keep this read independent; I used only the script's dispositions table to see what R1 had raised.
- Beat and gate arithmetic was re-worked only for the lines and beats I propose to change. The 177-beat re-time needs the timing review's check, as does the smaller ceiling it puts on the batch v29 clip.
- `CaClose`, the edit list, the music position and the framing scales were not reviewed.
- Graham's reply length is the script's estimate; it has not been recorded.
- Whether Tom's opened reply prints a To line (minor 4) is a guess from the account data, not from a frame.
- Line citations were checked against the files at this branch's HEAD; all matched except `mission.json:3` (minor 5).
