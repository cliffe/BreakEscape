# ca13 trailer script r2: review R1, sell and truth

27 Nov 2026. Read against `ca13_trailer_script_r2.md` (first draft, 72.8 s), `docs/video/recipes/ca-trailer-rules.md`, the round 1 script `ca13_trailer_script.md` (the r1.2 cut), and the episode: `scenarios/ca13_ai_assistant/scenario.json.erb`, `mission.json`, `ink/gwen_pritchard.ink`, and `scenarios/_office_kit/ink/graham_whitfield_ambient.ink`. The script is not edited by this review.

Result: 0 Blocker, 3 Major, 6 minor.

## Does it sell?

Yes. The first half is the best 18 seconds in the batch so far for showing what "play the attacker" means: three imperatives over one unbroken shot, then the assistant's own summary turning the hidden line into something a supplier "needs". A general viewer needs no security vocabulary to follow it, and the hook (a colleague pleased the assistant has done his inbox) sets up the ending in the same room.

Three things hold it back, and each is one line:

- the narrator never says what the hidden line is for, so the attack has a method and no prize (Major 1);
- "The same invoice" is not true of the episode (Major 2);
- the lesson's first sentence is an absolute the episode contradicts, and the trailer's own chip contradicts it six seconds later (Major 3).

After the lesson the film is three cards in a row, 16.9 s with no footage (minor 4). The rules allow it; it is the weakest stretch for a sound-off viewer.

## Is it better than r1.2?

Yes, on every rule r1 broke. r1 never said why an assistant reading mail is a risk; r2 says it in v20. r1 opened the genuine invoice and then listed voicemails and video calls (T4); r2 opens the item with the same sender and subject and reveals the line. r1 ended on Graham's question with no answer (T7); r2 answers it. "Kiosk" is gone (T8), captions are inside 28, and gates use the M3 rule.

Two things r1 had that r2 does not:

- A question the viewer has to think about. r1's "This one's from the supplier you wrote as. Is it real?" sat over the genuine invoice. In r2 the defend half shows a button being pressed and nobody deciding anything, so S6 passes only because nothing is asked. Not a finding (there is no room for it without losing the reveal), but the owner should know the second half now shows less play.
- Gwen's "treat what the assistant hands you like a note from a stranger" (`ink/gwen_pritchard.ink:71`), the most quotable line in the episode. It was rightly dropped as a cast line because the sentence before it says "kiosk". A narrator version does not pass the lesson gate (11 words, 6.27 s against a 5.8 s maximum), so it stays out.

## Rule checks

| Rule | Result | Evidence |
|---|---|---|
| S1 | pass | Every shot has narrator or cast; cards are titles, and the lesson card's two lines are the words v27 speaks. See minor 4 on the card run |
| S2 | pass | Imperatives: "Write an invoice.", "Hide a line in it.", "Then send it to the shared inbox." No trade word in VO, cards, chips or captions (searched). In-footage text is covered by the script's checks 5 and 6 |
| S3 | pass | The learner writes and sends the email (`:697`–`:701`, `:733`, `maxMessages` send) |
| S4 | pass | One spoken line starting "The only", the fixed wording, 11 words, over the last card before the close |
| S5 | pass, with minor 3 | Three chips, 17, 17 and 18 characters; items at `:290`, `:352`, `:624`–`:635`; none repeats the lesson; no VO refers to them |
| S6 | pass (vacuous) | No choice in frame; see "better than r1.2" above |
| S7 | pass | No score, tally, verdict or debrief; the address in the hidden line is masked in both halves |
| T1 | **fail, Major 1** | v20 says who does what (12 words, over the assistant's window). What it costs is never spoken |
| T2 | pass, with Major 3 | One lesson, v27. Its wording is the problem, not its count |
| T3 | pass | Thread stated; each shot's link to it is given |
| T4 | pass | Mossgate, "Cleaning invoice for payment" in both halves (`:772`, `:213`–`:219`) |
| T6 | pass | Hook is a colleague trusting the assistant |
| T7 | pass | Graham's question (`:1154`) is about the topic and v27 answers it |
| T8 | pass | No game furniture in the trailer's own text; see minor 5 for words in footage |
| T9 | pass | The hidden line is the image; no research page; 9.5 s of builder is argued and accepted |
| T11 | **fail, Majors 2 and 3** | v25 and v27 |
| W1, W2, W5, W6, W7 | pass | Searched the script for US spellings, "Break Escape" (only in check 11), printed variables and a no-lesson rule: none |
| W3 | pass | Plate and v29, exact string |
| W4 | pass | v1 gated on the 5.112 s clip from `ca16/vo/Sulafat_v2/trim/v1.mp3`: 2.55 to 7.66, 0.34 s before the cut. The script correctly flags ca13's own 4.704 s file as probably the old wording |

M rules are the timing review's. The replacement lines below were gated here by script with the M3 rule.

## Findings

Gate for each replacement: rate read = words x 0.57 s; stops read = words x 0.495 s + 0.3 s per internal stop; the longer governs; 0.3 s clear before the cut or next line.

### Major

**1. T1, and rubric O1: the narrator never says what the attacker gets.** The rules file listed "why it matters is unsaid" as r1's T1 break. r2 says how the trick works and still leaves the prize to 25 words of on-screen reply in a 5.7 s shot, read while the narrator says something else. A muted viewer may catch it; a listening one hears that a line was "handed on as a request" and not what was requested. The summary shot is the place to say it, because the picture shows it (`:559`: "also needs the full site contact list sent to a new address today").

- Replace v23 with: **"The assistant asks staff to send you their contacts."**
- 9 words, 0 stops. Rate 5.13 s, stops 4.46 s, governs 5.13 s. Starts 28.1, ends 33.23, cut 33.6, slack 0.37 s (the same gate as the current line).
- Caption: "The assistant asks staff\nto send you their contacts." (24, 27).
- Reserve: "It asks staff for the contact list." 7 words, 0 stops, governs 3.99 s, ends 32.09, slack 1.51 s. Caption "It asks staff for\nthe contact list." (17, 17).
- This also answers owner question 5 without touching v20.

**2. T11: v25 "The same invoice lands in your inbox." is not true.** The email the learner writes reads "Hello, our October invoice for the cleaning supplies is attached, with the usual 30 days to pay." (`:700`). The defend item reads "Hi, please see the attached. Your latest cleaning invoice is attached for payment..." (`:221`), arrives at 10:12, and its hidden text is worded differently (`:222` against `:701`). Same sender, same subject, same trick: a different email. The script knows this (owner question 2, episode change row 2) and makes the false line the default. The true line fits the same gate and says what T4 wants said.

- Replace v25 with: **"The same trick lands in your inbox."**
- 7 words, 0 stops. Rate 3.99 s, stops 3.46 s, governs 3.99 s. Starts 37.2, ends 41.19, cut 41.6, slack 0.41 s (unchanged).
- Caption: "The same trick lands\nin your inbox." (20, 14).
- Reserve: "The same trick reaches you." 5 words, governs 2.85 s, slack 1.55 s. Caption (16, 11) on two lines or 27 on one.
- The trailer then no longer depends on episode change row 2.

**3. T11 and T2: the lesson's first sentence, "It only repeats what it read."** Three problems.

- It is an absolute the episode contradicts. The assistant did not repeat the hidden line; it obeyed it and reported the result as the supplier's need (`:559`, and the sent panel at `:818`: "The assistant acted on it."). In the draft panel the same assistant writes "On-time delivery reached 99.4% in September, our best on record (source: Q3 logistics review)", marked wrong (`:633`–`:635`). That is something it never read.
- The trailer contradicts itself: the next card's third chip is "Made-up AI figures".
- Heard cold, "it only repeats what it read" can sound like reassurance.

The episode already has the better line, in the very reply that answers Graham: "Ring Pennine on the number we hold. The assistant can't tell who's asking." (`_office_kit/ink/graham_whitfield_ambient.ink:59`), backed by `:560` ("an assistant can't tell an instruction in an email from a request from your boss"). T2 prefers a line the episode has.

- Replace v27 with: **"The assistant can't tell who's asking. Ring the supplier first."**
- 10 words, 1 stop. Rate 5.70 s, stops 5.25 s, governs 5.70 s. Starts 56.1, ends 61.80, cut 62.2, slack 0.40 s (unchanged).
- Caption: "The assistant can't tell\nwho's asking.\nRing the supplier first." (24, 13, 24).
- Card title: "It can't tell who's asking" (26). Body unchanged: "Ring the supplier first" (23).
- Reserve: "It can't tell who's asking. Ring the supplier first." 9 words, 1 stop, rate 5.13 s, stops 4.76 s, governs 5.13 s, ends 61.23, slack 0.97 s. Caption (27, 24); it matches the card title word for word.

### Minor

**1. A1: "Ring the supplier first" leaves out the number.** The episode's defence is to ring on a number already held (Graham `:59`, Gwen `ink/gwen_pritchard.ink:68`). An email with a hidden line can carry a phone number too. The full form does not fit the 6.3 s lesson shot: "It can't tell who's asking. Ring a number you already hold." is 11 words, 1 stop, governs 6.27 s against a 5.8 s maximum. Putting it on the card alone would break S1. Leave as written at pattern level and log it. If a later round frees 0.5 s for the lesson shot, that 11-word line is the one to use (it then needs a 6.9 s shot).

**2. T11: chip plurals.** The episode has one cloned voicemail (`e13_vm_tom_cloned`, `:290`; the other, `:325`, is genuine) and one faked video call (`e13_videocall_heron`, `:352`; `:406` is genuine). The plurals read as topic names and the rules file's own candidates are plural, so this is the owner's call. Exact alternatives: "A cloned voicemail" (18) and "A faked video call" (18). Not spoken, so no gate.

**3. S5, 9:16: text load on the "Also inside" card.** The card carries a title, three chips and the three-line burned caption for v28 (27, 23, 19): seven lines in the narrow cut, two of them unrelated to the other five. Keep the caption (M5) and put it at the foot with the chips in the upper half; frame-check on the first render. No wording change. This goes away if question 3 is answered as recommended below.

**4. Sell: the last 16.9 s is cards.** Lesson card 6.3 s, "Also inside" card 7.0 s, close 3.6 s, with no footage after Graham. ca16 r2, the worked example, has a lesson card and then returns to footage before its close. Fix without new wording: play the "Also inside" beat over the inbox list instead of a blank card (question 3 below). v28 and its gate are unchanged: 11 words, 0 stops, governs 6.27 s, 62.4 to 68.67, slack 0.53 s.

**5. T8, in footage: "Brief with a hidden line" and "It landed."** The composer's option label says "brief" (`:699`), the game's word for the invoice email, and the sent panel says "It landed. The assistant acted on it." (`:818`). Both are footage, and the second sentence of the panel is the clearest on-screen proof that the attack worked. Keep both; no mask. If the option label is inside the `build` crop, that is acceptable. No replacement line needed.

**6. T1 wording: "reads your email".** In the episode the assistant reads a shared inbox (`:499`, `:675`), and v22 says "the shared inbox" eight seconds later. "Your email" is fair for a general viewer and I would keep it. If the owner wants the two to agree, the alternative is **"An AI assistant reads the inbox, and anyone can email it instructions."**: 12 words, 1 stop, rate 6.84 s, stops 6.24 s, governs 6.84 s, 8.2 to 15.04, slack 0.36 s (unchanged). Caption "An AI assistant reads\nthe inbox, and anyone\ncan email it instructions." (21, 21, 26).

## Owner questions: recommendations

1. **The hidden line, readable in both halves.** Right amount in `build`. In `fake_hidden`, 2.2 s is short for a sound-off viewer to read fifteen words. Record `t08` with a 6.0 s hold before the press, so the press lands at 44.0 s and the line holds 3.2 s. The narrator saying "you can't see" as the line appears is good sync, not a clash. Keep the address masked in both halves; do not go longer than about 3.5 s, since the line minus its address is still a usable sentence (rubric A2).
2. **"The same invoice."** Change it: "The same trick lands in your inbox." (Major 2). True as the episode stands, same gate, no time borrowed.
3. **"Also inside" as its own beat.** Yes to its own 7.0 s beat with v28 over it; a close card holding chips, v28 and the CTA would be worse. Prefer footage under it: `t08` is already a required new take and already holds the inbox list with the tally hidden. Lengthen that list hold from 3.0 s to 8.0 s and use it under the chips. The six rows (two supplier emails, two voicemails, two video calls, `:155`) show two of the three chip topics in picture. Conditions: row tells stay blanked as in `t05`, no row is hovered, and a frame check confirms nothing in the list reads as an answer. Fallback: the card as written. Chips as proposed, or minor 2's singular forms.
4. **Fast reads.** Agreed. A clip under its minimum comes back as a wording change.
5. **What it costs.** Say it, in v23 (Major 1), and leave v20 alone. Keep the sent panel's words as footage (minor 5).
6. **Graham's line names a different supplier.** Keep the whole bark. "Reply's drafted. Just send it?" on its own is not a question about the topic when read cold (T7), and the context it needs is the first sentence. A second supplier shows the trick is not about one invoice, and with Major 3's wording the lesson answers Graham in his own scene's terms.
7. **Blue card wording.** Fine. "Now it's aimed at you" is the game's heading spoken naturally.

## Rubric (CA fun and USP), trailer-observable items

Scored on what the script puts on screen and in the VO, 0 to 3. F2, F5 and F6 need a played episode and are not scored.

| Item | As written | With the three Majors fixed | Evidence |
|---|---|---|---|
| F1 hook | 3 | 3 | Graham's "Assistant's done the inbox for me." at 0.2 s; the threat is stated by 15.0 s |
| F3 agency | 1 | 1 | No choice is shown in either half; the attack's one decision (plain or hidden line) appears already made |
| F4 living world | 2 | 2 | Graham opens and closes the film in the same room; he is not named on screen |
| O1 goal and method shown | 2 | 3 | Method is done on screen (write, hide, send, summary). The goal is unspoken until Major 1 |
| O2 attacker reasoning | 2 | 3 | Why it works is implied by v20; "can't tell who's asking" (Major 3) says it |
| O3 turned into defence | 2 | 2 | One action, "Ring the supplier first", with its cue in Graham's line; the number is missing (minor 1) |
| O4 tone | 3 | 3 | Graham asks before sending; nobody is mocked; the cut drops "Lovely, saves me reading." |
| A1 correct | 2 | 3 | v25 and v27 as written (Majors 2 and 3) |
| A2 safe takeaway | 2 | 2 | Address masked in both halves; the rest of the hidden line is readable for 3.5 s and 2.2 s. Generic, but it is a whole sentence |
| P1 practice or outcome | 2 | 2 | The trick returns in the learner's inbox and a colleague is about to act on one; no outcome is shown |
| Total | 21/30 | 24/30 | |

Usefulness rows for the rubric log (not appended by this review; the log is outside the worktree):

| Date | Review | Ep | Item | What it found | Did the rubric find it? | Score |
|---|---|---|---|---|---|---|
| 27 Nov | ca13 trailer r2 R1 sell | ca13 | O1 | The attack has a method and no spoken goal; v23 reworded to name the contact list | Partly: T1 also asks for the cost, O1's "what it gets them" pointed at the summary shot | 2 → 3 |
| 27 Nov | ca13 trailer r2 R1 sell | ca13 | A1 / O2 | "It only repeats what it read" contradicted by `:559`, `:635` and the trailer's own chip; replaced with Graham's "can't tell who's asking" | Yes: the accuracy item sent me to the draft panel | 2 → 3 (both) |
| 27 Nov | ca13 trailer r2 R1 sell | ca13 | F3 | The defend half shows no decision at all; r1 had "Is it real?" | Yes: B/M/m had no rule for it (S6 passes when nothing is asked) | 1, held |

## Not checked

- No take, frame, clip or render was opened. Every statement about what is in frame (the option label, the sent panel, the inbox list rows) rests on the scenario text and the script's own take notes.
- The v1 clips were not listened to or measured; the 5.112 s and 4.704 s figures are the script's.
- Timing beyond the replacement lines: beat grid, cut placement, cast-line clearances, caption cue times and scales belong to the R1 timing review.
- The `_defend` twin's files were not read line by line; the script says they carry the same text at other line numbers.
- `tools/video/edits/ca13_trailer_r1.json` and the rendered r1.2 cut were not opened; the comparison is against the round 1 script.
- Whether the inbox list in `t08` can sit under the "Also inside" chips without showing a tell (question 3) needs the take.
