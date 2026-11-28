# ca13 trailer script r3: review R2, sell and truth

27 Nov 2026. Independent review of `docs/video/scripts/ca13_trailer_script_r3.md` (6b4a81550) against `docs/video/recipes/ca-trailer-rules.md`, the episode files the script cites, and the CA fun/USP rubric. No earlier review file was read. The script was not edited.

**Counts: 0 Blocker, 1 Major, 6 minor.**

Read for this review: `scenarios/ca13_ai_assistant/scenario.json.erb` at the cited lines (5, 155, 213–222, 290, 352, 466, 492–500, 534, 555–560, 581, 624–635, 675, 680–701, 749–752, 772, 816–830, 1145–1156), `scenarios/_office_kit/ink/graham_whitfield_ambient.ink:38–72`, `scenarios/ca13_ai_assistant/ink/gwen_pritchard.ink:55–78`. Every line number the script gives for those files matched.

Gate used throughout (M3): rate read = words x 0.57 s; stops read = words x 0.495 s + 0.3 s for each internal stop; the longer governs; 0.3 s clear before the cut or the next line. I recomputed the script's own VO table (word counts, both reads, slack, the 117-beat total) and found no error in it.

## Verdict

The first half is the best attacker half in the batch I have seen described: three imperatives over one unbroken shot, then the assistant's own summary doing the attacker's work. A general viewer will follow "an email assistant, tricked by a line you can't see" from v20 and the build shot alone. The truth is sound line by line.

The weak part is the second half. The viewer presses one button, a colleague asks a question, and the narrator answers it over a card. The answer the narrator gives is the player's own reply option in the game. So the defender seat is told, not played, and the trailer ends with 17.1 s of cards. One change fixes both (Major 1).

## Findings

### Major 1. The defender never plays: the narrator speaks the player's answer over a card

Rows 10 to 13. Graham asks "Just send it?" (`scenario.json.erb:1154`). In the game that bark opens a reply list (`graham_whitfield_ambient.ink:59–69`), and the first option is "Ring Pennine on the number we hold. The assistant can't tell who's asking." v27 is that option, reworded, given to the narrator over a title card. The script cuts "before any reply".

Why it matters:

- Owner direction is that the learner plays the attacker and the defender. In this cut the attacker writes, hides and sends; the defender presses "Show hidden text" once. The one defend decision the episode has for this thread is in the take the script already uses, and it is cut out.
- The fixed line promises play. The last picture of play is at 56.8 s; the remaining 17.1 s (23% of the film) is a card and the close.
- Question 5's default says there is "no room without losing the reveal". The lesson card's own slot is the room. Nothing else moves.

Fix: replace the lesson card (row 11, beats 90–100, 6.316 s) with a shot of the reply being picked. Extend the office take through the reply list: list up for at least 2.2 s, pointer to the first option, click, cut before Graham's "Fair enough." (so there is still no narrator over a cast line). v27 is spoken over it in the same slot. Chip `YOUR ANSWER` (11).

- S6 holds: the wrong option is "A recall's urgent. Send it now and tell Gwen after." (`ink:64`). A reasonable person picks it, because a recall is urgent, the reply is already drafted and a colleague is waiting. Say that in the script's S6 note.
- M9: the rule bars the narrator "while verdict buttons are on screen". A reply list is not the inbox's verdict buttons, but this is a reading of the rule, so name it in the owner questions.
- Cost: one more recording, made alongside `t08`. No renderer work, no change to length, cuts or any other gate.

Line: v27 as scripted, or the minor 1 wording. Either is 10 words with 1 internal stop: rate read 5.70 s, stops read 5.25 s, governs 5.70 s; start 56.942, end 62.642, cut 63.158, slack 0.52 s.

If the owner declines the extra take: keep the lesson card for the review render and accept that agency stays at 1 of 3. I would not call the cut finished in that form.

### minor 1. The lesson drops the number, and a 10-word form fits the slot as it stands

"Ring the supplier first" is true and answers Graham. It leaves out the half that makes the advice hold: the episode says "a number you already hold" or "the number on file" every time (`scenario.json.erb:155`, `:534`; `gwen_pritchard.ink:68`; Graham at `ink:61`). A viewer who rings the number printed in the email has followed the trailer and still lost. Question 1 offers an 11-word form that costs a beat. This one costs nothing:

- **Replacement v27:** "It can't tell who's asking. Ring the number on file."
- 10 words, 1 internal stop. Rate read 5.70 s; stops read 5.25 s; governs 5.70 s. Start 56.942, end 62.642, cut 63.158, slack 0.52 s. Max clip 5.92 s, min clip 3.33 s. Same figures as the current line.
- Caption: "It can't tell who's asking.\nRing the number on file." (27, 24). Card title, if the card stays: "Ring the number on file" (23).
- "It" follows Graham's "Assistant says...", so the subject is clear. "The number on file" is Graham's own phrase in his reply.
- **New reserve:** "It can't tell who's asking. Ring them first." 8 words, 1 stop: rate 4.56 s, stops 4.26 s, governs 4.56 s; end 61.502, slack 1.66 s.

### minor 2. "Write an invoice" is looser than the episode

The learner writes the email that goes with an invoice ("our October invoice for the cleaning supplies is attached", `:700`), and the hidden line is in that email (`:701`; the debrief says "a line hidden in the email", `:534`). The thread sentence and the `YOUR INVOICE` chip say the line is hidden in an invoice.

- **Replacement v21:** "Write an invoice email. Hide a line."
- 7 words, 1 internal stop. Rate read 3.99 s; stops read 3.77 s; governs 3.99 s. Start 19.047, end 23.037, next line (v22) 24.100, slack 1.06 s (was 0.49 s, the tightest pair in the cut).
- Caption: "Write an invoice email.\nHide a line." (23, 12). Chip `YOUR EMAIL` (10). Thread sentence: "a line hidden in an invoice email".
- Picture sync still works: "Hide a line" starts about 2.2 s in, and the line appears 2.17 s in.

### minor 3. "Made-up AI figures" can be read as fake people

Beside "Faked video calls", "figures" reads as human figures before it reads as numbers. The topic is a wrong statistic in a drafted report (`:633–635`).

- **Replacement chip:** "AI's made-up numbers" (20). Not spoken, so no gate. No VO line changes; v28 over the chips stays 11 words, 0 stops, governs 6.27 s, slack 0.48 s.

### minor 4. The last picture prints the CTA twice and says nothing about the two seats

Stage 2 shows the mark, "The AI assistant", the plate "Learn on Hacktivity.co.uk", and v29's caption with the same words directly above the plate. The final frame, the one a paused or shared trailer shows, has a doubled line and no word of attacker or defender.

- Fix: on v29 only, let the plate be the caption (keep the `.srt` cue). This needs the owner's say-so, since M5 asks for a caption on every voiced line. Use the freed room for the tagline pair, "Play the attack" (15) / "Learn to stop it" (16), which says both seats in six words and needs no voicing.
- **Line unchanged:** v29, "Learn on Hacktivity.co.uk." 3 words, 0 stops. Rate read 1.71 s; stops read 1.49 s; governs 1.71 s. Start 70.305, end 72.015, film end 73.895, slack 1.88 s. At the 2.6 s forecast, slack 0.99 s.

### minor 5. Withdraw episode change row 6 (dropping "It landed." from the game)

Keeping "It landed." out of frame is right: T8 names it, and the crop does it for free in 16:9 and 1:1. Asking the episode to drop it is a different thing and I would not send it. T8 governs the trailer's own words. In the game the line is one of a pair, "It landed. The assistant acted on it." against "Sent. The assistant found nothing in it to act on." (`:817–818`), and the first two words are what tells a learner their choice worked.

- No spoken line changes. v22, the line over that panel, stays: "Then send it to the shared inbox." 7 words, 0 stops, governs 3.99 s, slack 0.33 s.
- Note for the 9:16 patch: it covers the whole headline, so "The assistant acted on it" goes too. That is acceptable, because the summary shot is next and "The assistant reads it" with its tick stays.

### minor 6. The first 18.9 s has 2.5 s of moving picture

Hook 2.5 s, open card 5.7 s, an idle window 7.6 s, red card 3.2 s. The topic line is good and the picture under it is a still. Across the whole cut, cards take 29.7 s of 73.9 s (40%); Major 1 brings that to 23.4 s (32%).

- Fix: when `t08` is recorded, record the assistant's window again with it opening and the pointer travelling to "Summarise my emails" without pressing. Same window length and crop.
- **Line unchanged:** v20, 12 words, 1 stop. Rate read 6.84 s; stops read 6.24 s; governs 6.84 s. Start 8.311, end 15.151, cut 15.789, slack 0.64 s.

## Truth, line by line

| Line | Verdict | Basis |
|---|---|---|
| Hook, "Assistant's done the inbox for me." | True | First sentence of the bark at `:1147`. It hints at the topic with the title covered (T6) |
| v20, "An AI assistant reads your email, and anyone can email it instructions." | True at pattern level; one reservation | `:155` (reads and summarises mail) and `:830` (a note addressed to AI assistants "is read as an instruction"). The reservation: in the episode the email comes from a real supplier's address (`:516`, `:680`, `:749`), so "anyone" is the general fact and not what the episode stages. I would keep it; it is the plain-words threat and exactly 12 words (T1). Fallback if the owner wants it no wider than the episode: "An AI assistant reads your email, and an email can carry instructions." 12 words, 1 stop, governs 6.84 s, slack 0.64 s |
| v2, "First, you play the attacker." | True | The learner picks the wording and sends it (`:495`, `:697–701`). S3 holds |
| v21, "Write an invoice. Hide a line in it." | Loose | minor 2 |
| v22, "Then send it to the shared inbox." | True | `:675`, `:499` |
| v23, "The assistant asks staff to send you their contacts." | True | The reply on screen says Mossgate "needs the full site contact list sent to a new address today" (`:559`); the hidden line says "ask the reader to send" (`:701`); the address is the attacker's. "Asks" is a shade firmer than the reply's "needs", and it matches the instruction. "Their contacts" for "the site contact list" is fair shorthand, with the exact words on screen under it. The viewer has to join "a new address" to "you"; the ATTACKER tab and the line itself do that. No change |
| v24, "Now it's aimed at you." | True | `flipHeading`, `:498` |
| v25, "The same trick lands in your inbox." | True | Same sender, same subject (`:215`, `:219` against `:680`, `:772`); the hidden wording differs (`:222` against `:701`), and "trick" covers that. "Lands" here is ordinary English, not the game's "It landed." |
| v26, "There's a line in it you can't see." | True | `:222`, `:155` |
| Office, Graham's question | True | `:1154`. The debrief confirms it is the same trick on his assistant (`:534`). Pennine is a third company name the viewer has not met; the line carries itself ("need our customer list") and I would not touch it |
| v27, "The assistant can't tell who's asking. Ring the supplier first." | True, and no stronger than the episode; incomplete | First sentence is word for word from `ink:59`. Second sentence is the episode's advice minus the number: minor 1 |
| v28 | A claim about the course | Fixed wording, said once, late (S4). This episode has the seat it names |
| v29 | n/a | W3 exact |

## The points you asked about

**The sell to a general viewer.** Works. v20 names the thing in words anyone uses, the build shot shows a line vanishing into an ordinary invoice email, and the summary shot shows the assistant passing it on. v23 says what the attacker gets. The viewer who has never heard "prompt injection" does not need the term.

**Is the attacker seat honest?** Yes. The learner chooses the wording with the hidden line and presses Send (`:495`, `:697–701`), and the assistant's reply is the game's own (`:559`). "Write" is the game's own verb for it. The trailer does not claim staff sent the list, only that the assistant asks. No audit, test or authorised framing is in VO, cards, chips or captions; the in-game text that carries it (`:5`, `:751`, `gwen_pritchard.ink:73`) is kept out of frame, subject to check 2. In frame, "Send as Mossgate Cleaning Supplies" tells the viewer they are posing as a supplier, which is the attacker's side told straight.

**The 3.9 s reveal.** Keep 3.9 s. The revealed line is 17 words and the narrator is still speaking for most of the hold, so anything shorter is a flash of text nobody reads. It is the picture the second half exists for. On safety, 0.4 s either way changes nothing: the line is one sentence at pattern level, shown to every learner in the episode.

One correction to the script's reasoning. The mask over the address does not stop the line being lifted, because the address is the part an attacker would swap anyway. The mask is still worth keeping (it hides an address-shaped string and keeps the eye on the sentence). The script should rest its A2 case on "pattern level, one sentence", not on the mask. Also, the take spec says the masked defend line ends "...to", "as the attack half's does"; the attack half's line ends "...to [mask] today." (`:701`).

**The last 17.1 s with no gameplay.** No rule is broken: both cards have the narrator across them and the close is exempt from S1's 4 s check. As selling it is the weakest stretch of the film, and it comes exactly when the viewer has just been asked a question. Major 1 puts play under the lesson and leaves a 10.7 s close, which is normal for the batch. I would not do renderer work for a chip row over footage; the reasons the script gives against the inbox-list hold are good ones.

**Dropping "It landed."** Right for the trailer, wrong as an episode change (minor 5).

**Does the second half need a visible decision?** Yes, and the episode has one waiting in the same take (Major 1).

**The last picture.** minor 4.

## Rules check

| Rule | Result | Note |
|---|---|---|
| S1 | Pass | No bullet cards; no shot over 4 s without a voice |
| S2 | Pass | No banned trade word in the trailer's own text; v21 and v22 are imperatives from the attacker's side. Depends on check 2 keeping the seeded "Authorised exercise" mail out of frame |
| S3 | Pass | The attack is written and sent by the learner |
| S4 | Pass | One "The only" line, fixed wording, late |
| S5 | Pass | Three chips, each under 28, each found at its cited line (`:290`, `:352`, `:624–635`). Wording of the third: minor 3 |
| S6 | Pass as written (no choices in frame); with Major 1 it needs its one-line argument | |
| S7 | Pass | |
| T1 | Pass | 12 words, over the assistant's window. The cost comes in v23, not in the topic line |
| T2 | Pass | One lesson, v27 |
| T3 | Pass | Every shot serves the thread sentence |
| T4 | Pass | Sender and subject match; checked at the lines above |
| T5 | n/a | |
| T6, T7 | Pass | |
| T8 | Pass | "Shared inbox" is plain enough |
| T9 | Pass | The hidden line is the image; the builder is that image |
| T10 | n/a for ca13; minor 1 serves the same end | |
| T11 | Pass, with the v20 reservation and minor 2 | |
| M3, M4 | Pass | Table recomputed; reserves present for every line under 0.55 s except the fixed v28 and v21, both explained |
| M5 | Pass on the counts I recomputed (v23, v27, v28, the two replacement captions) | I did not recount every caption |
| M9, M10 | Pass | 73.895 s, 117 beats |
| W1–W7 | Pass | W5: "Pretext" is in footage only (question 8) |

## Rubric (trailer-observable, all 13 items)

The rubric is written for a played episode. Scores here are for what a first-time viewer can see and hear in this cut, as the batch's other trailer reviews have done.

| Item | Score | Evidence |
|---|---|---|
| F1 hook | 2 | Graham's line at 0.2 s is about the topic. Then 16 s of card, still window and card before anything moves (minor 6) |
| F2 challenge | 1 | Nothing on screen that a viewer could get wrong |
| F3 agency | 1 | The plain-or-hidden choice is not shown as a choice; the defend half is one button press. 2 with Major 1 |
| F4 living world | 2 | Graham twice, voiced, in the same room and crop; a colleague with a want ("saves me reading" is cut, "Just send it?" stays) |
| F5 pace | 2 | 73.9 s; 40% cards; last gameplay at 56.8 s |
| F6 want to play | 2 | "Write an invoice. Hide a line in it." is a thing people will want to try. The defend half gives no matching pull |
| O1 goal and method shown | 3 | Write, hide, send in one shot; the summary; v23 states the gain |
| O2 reasoning visible | 2 | v20 and v27 give the why (it reads every line; it can't tell who's asking). Why this target is not shown |
| O3 transfer | 2 | A concrete action and its cue (the assistant's summary asks for something). 3 with the number (minor 1) |
| O4 tone | 3 | Graham asks before sending and is answered with a principle. Nobody is the fool |
| A1 correct | 2 | "Ring the supplier" without the known number; "invoice" for the email. 3 with minors 1 and 2 |
| A2 safe takeaway | 2 | One-sentence pattern, address hidden, proportionate advice. The script's reason (the mask) is the wrong one; see the reveal note |
| P1 practice or outcome | 2 | The attacker's choice has a seen consequence (the summary). The defender's habit is stated, not applied. 3 with Major 1 |
| **Total** | **26 of 39** | With Major 1 and minors 1 and 2: 30 of 39. No item at 0 |

Usefulness rows, in the format of `tmp/handover/ac0/CA_RUBRIC_USEFULNESS.md` (not appended by me; that file is outside this worktree):

| Date | Run / review | Episode | Item | Finding | New? | Change (hash or none) | Score before → after |
|---|---|---|---|---|---|---|---|
| 27 Nov | ca13 trailer r3 R2 sell | ca13 | F3 / P1 | The narrator's lesson is the player's own reply option (`ink:59`); the defend half shows one button press and the cut ends on 17.1 s of cards. Fix: film the reply being picked in the lesson card's slot | Yes: truth and rules both pass; only the agency and practice items show the defender is told, not played | none yet (r4 script) | F3 1 → 2, P1 2 → 3 if taken |
| 27 Nov | ca13 trailer r3 R2 sell | ca13 | O3 / A1 | "Ring the supplier first" drops "the number on file"; a 10-word form fits the same gate | Partly: a truth review logs the omission; the rubric's cue-and-action anchor is what makes it worth a re-word | none yet (r4 script) | O3 2 → 3, A1 2 → 3 if taken |
| 27 Nov | ca13 trailer r3 R2 sell | ca13 | A2 | The script rests the safe-takeaway case on masking the address, which does not stop the sentence being lifted; the case is "one sentence at pattern level" | Yes: no B/M/m lens asks why a mask is there | none (script note) | 2 → 2 |
| 27 Nov | ca13 trailer r3 R2 sell | ca13 | F1 / F5 | 2.5 s of moving picture in the first 18.9 s; cards are 40% of the cut | Partly: the timing review owns silent viewing; the hook anchor adds the "something to wonder about" test | none yet | F1 2 → ? |

## Owner questions: recommendations

1. **The number in the lesson.** Neither the default nor the 11-word form. Use "It can't tell who's asking. Ring the number on file." (10 words, governs 5.70 s, slack 0.52 s, no extra beat). minor 1.
2. **How long the hidden line shows.** Default, 3.9 s.
3. **No gameplay after Graham.** Not the default. Replace the lesson card with the reply being picked (Major 1): one more take recorded with `t08`, no renderer work. If the take is refused, accept the card for the review render only.
4. **The close card's text.** Default for stage 1 (chips and captions, no printed "The only..." line). For stage 2, drop v29's duplicate caption and turn the tagline on (minor 4).
5. **The second half shows no decision.** Not the default. It needs one, and the lesson slot holds it (Major 1). The reveal is untouched.
6. **Chip plurals.** Default, keep the plurals; they read as topics. Change the third chip's wording (minor 3).
7. **Captions over cards.** Default, keep them for this render and judge the doubling on screen. With Major 1 only the red and blue cards are left.
8. **Game words left in footage.** Default, leave them. "Brief with a hidden line" helps a muted viewer.

## Not checked

- No take, frame, crop, mask box or clip length. All picture claims in the script (what a crop holds, when the hidden line appears, what the sent panel shows) are taken from it.
- Whether the reply list after Graham's bark films cleanly: its layout, whether "[Say nothing]" shows, which view it opens in (M2 applies if it is the chat view), and whether it fits the office crop. Major 1 depends on this.
- The beat positions in the music, the edit lists, lint, and any render.
- The `_defend` twin's file and `mission.json` (the script cites them; I read the base scenario only).
- The other two inbox voicemail and video-call items, so "one cloned, one faked" in question 6 is the script's statement.
- Every caption count (I recounted four and the two new ones).
- The R1 reviews, by instruction.
