# ca06 trailer script r2: R2 sell and truth review

27 Nov 2026. Independent review of `docs/video/scripts/ca06_trailer_script_r2.md` (rev R1, 71.56 s) against `docs/video/recipes/ca-trailer-rules.md`, S and T sections. The R1 review files were not read. Judged from the script's shot descriptions and the scenario text; no footage was opened, so anything about what is visible in a frame is a frame check for the edit. Timing gates are checked only for the replacement lines proposed here (M3 arithmetic: words x 0.57 s, or words x 0.495 s + 0.3 s a stop, the longer governs).

Scenario paths are under `scenarios/`; `att` is `ca06_texts_and_qr/scenario.json.erb`, `def` is `ca06_texts_and_qr_defend/scenario.json.erb`.

**Counts: 0 Blocker, 3 Major, 6 minor.**

## Verdict

It sells better than the shipped cut and every spoken claim is true of the episode. A viewer now learns what a QR scam is, what it is after, and one habit to stop it, and none of that was in r1.1. Three things hold it back: the reveal shows an address without saying what is wrong with it, the attack's payoff is on screen for 1.6 s under a narrator line about something else, and the first 24.5 s after the hook have almost nothing moving.

| Question | Answer |
|---|---|
| Does it sell? | Yes, from 28 s on. The first third is slow (M3). |
| Is every claim true? | Yes. Thirteen narrator lines, two cast lines, three chips and the on-screen address all check out (table below). One implied claim is loose (m3). |
| Does trade wording slip through? | No. Search of VO, captions, cards, chips and tabs for audit, authoris, booked, test, scope, red team, pen test, exercise, engagement, assessment, pretext, impersonat: no hit in the trailer's own text. The words appear only in take notes that keep them out of frame. |
| Do the hook and close land? | Hook: yes, if the code on the notice can be seen (m5). Close: yes. |
| Clearly better than the shipped cut? | Yes, once M1 and M2 are fixed. |

### The attacker seat (S2, S3)

Honest. The learner picks a sender, a cover story and an ask, and sends one email to Kaylee Dunford (`att`:5, `:533-535`, `:700-703`, `:789`), so "First, you play the attacker" and the `ATTACKER` tab are earned. v4, v4b and v26 are three imperative lines from the attacker's side, which passes S2's count of two. v22 is in the third person and comes before the attack card, so it does not claim the learner prints or sticks anything.

One thing a viewer will join up on their own: v22 ("Scammers stick their code over a real one.") runs straight into "First, you play the attacker" and "Ask her to scan the parking code", so the code in the message reads as the scammer's sticker. The episode supports that reading. Tarrowby's real notice has a code on the notice board (`att`:668), the learner's message points at "the QR code on the parking notice" (`att`:535), and the notice in the room has "a sticker, stuck over whatever was printed there" (`att`:1241). No fix needed.

The seat is small: 12.27 s of 71.56 s with its card, against 34 s for the defend half. That is in proportion to an episode where "only the phone is scored" (`att`:5). The shipped cut's research beat (the depot page naming Kaylee) is gone and is not missed, except for m2.

## Claim check

| Line | Claim | Evidence | Result |
|---|---|---|---|
| hook | "Is that new? I've not seen a parking notice up in here before." | `att`:1081 | True, verbatim |
| v20 | A QR code is a link you can't read first | `att`:255 "exactly where you can't see the address before you scan"; `def`:249 "does what a link does, but you can't read where it goes" | True |
| v21 | This one wants your card details | `att`:241 "Scan to set up your vehicle and card"; `:259` "The page would take your card details and your number plate" | True |
| v22 | Scammers stick their code over a real one | `att`:1241, `:1245`, `:421` "The sticker came down"; the real code it covers is at `:668` | True. The script cites only `:1241` and `:421`; add `:668`, which is what makes "a real one" hold |
| v2 | You play the attacker | `att`:5, `:700-703` | True |
| v4 | Pretend to be Facilities | `att`:468 "Facilities at Tarrowby is run by Dev Acharya" | True |
| v4b | Ask her to scan the parking code | `att`:535, `:565` | True |
| v26 | Then send it to Kaylee | `att`:703; reply `:789` | True on the landed path |
| v23 | Now it's your phone | `att`:157 | True |
| v24 | A code taped to the car park barrier | `att`:244 | True |
| zainab_end | "This one says my parking permit needs renewing. Is it one of ours?" | `att`:1096 | True, verbatim |
| v25 | Check where a code goes before you scan it | `att`:413; button at `public/break_escape/js/minigames/inbox-triage/triage-kinds.js:553` | True |
| reveal | `tarrowby-parking.example/pay` | `att`:243 | True |
| choice | Canteen code is genuine | `att`:275 `"isPhish": false`, destination (`:270`) `forms.tarrowby.example/canteen-menu` | True |
| chips | Parcel fee texts; 'New number' texts; Reporting to 7726 | `att`:191, `:336`, `:208` and `:411` | True |
| v30 | Play the attacker first | Course claim; also true here | True |

One citation is off by a few lines: the script gives `:243-244` for the heading "Staff car park: set up contactless payment". The heading is at `att`:239; `:243-244` are the destination and location.

### The three parking stories (episode text row 4)

Confirmed, and there is a fourth wrinkle.

- The learner's message: register a vehicle on a scheme, slot filled with "the YardPass permit" (`att`:535, `:495-496`), drawn from Tarrowby's own notice at `:668`.
- Zainab's notice: "my parking permit needs renewing" (`att`:1096).
- The phone's barrier code: "switching to contactless payment from Monday" (`att`:241).
- New: the outcome text says "There was no new permit scheme" (`att`:421), but Tarrowby's own depot notices page announces one, YardPass, and tells staff to scan a code for it (`att`:668, `:489`). The debrief contradicts the research page.

The trailer names none of these, so it stays true. Add the `:421` against `:668` clash to row 4. It still does not block the trailer.

## Findings

### M1 (Major, T7 and T2). The reveal shows an address and never says what is wrong with it

> reveal: "Where does this code go?" is pressed 0.4 s in and the address appears: `tarrowby-parking.example/pay`. Chip `WHERE IT REALLY GOES`. v25: "Check where a code goes before you scan it."

To a general viewer `tarrowby-parking.example/pay` looks like Tarrowby's parking page. The chip promises a reveal and the picture gives a plausible address. Zainab has just asked "Is it one of ours?" and the cut answers "check", then shows a check that appears to come back clean. The episode's whole point at this item is the opposite: "Tarrowby's own pages are on tarrowby.example; the added word makes it a different site" (`att`:256), and "Facilities didn't put that up" (`att`:260). The lesson is said but its payoff is missing, and this is the shot the script names as "the answer to Zainab".

Fix, no re-voice and no retime. Change the reveal chip:

- `WHERE IT REALLY GOES` (20) becomes `NOT TARROWBY'S OWN SITE` (23).

If the edit can take a second text layer on this shot, add a small label under the address, on at 2.0 s: `Tarrowby's is tarrowby.example` (30, over the 28 limit) will not fit, so use `Real site: tarrowby.example` (27). The chip alone is enough to pass; the label makes it teach.

### M2 (Major, S1 and S2). The attack's payoff cannot be read and is not said

> lands (3.41 s): Send at 0.3 s; Kaylee's reply at 1.8 s: "Cheers Dev, scanning it now so I'm on the list." v26: "Then send it to Kaylee." (34.28 to 37.13). Notes for the edit: "The narrator does not describe it; her words do the work."

Her nine-word reply is on screen for 1.61 s, and for 1.25 s of that the narrator is still saying a line about sending. Nobody will read it. This is the one moment where the attack works, which is the selling point of the first half (S2), and S1 asks for narrator VO on every beat that makes a selling point. As written the first half ends on "send" and the viewer never hears that she scanned.

Fix: let the narrator carry the payoff, in fewer words, so the reply is confirmation and not the only source.

- v26 becomes **"Send it. Kaylee scans."** 4 words, 1 stop. Rate read 2.28 s, stops read 1.98 + 0.3 = 2.28 s, governs 2.28 s. Start 34.28, end 36.56, cut 37.48, gap 0.92 s, pass. 1.75 words a second. Caption: "Send it. Kaylee scans." (22).
- Gap is over 0.50 s, so no reserve line is needed and the reserve "Send it to her." can go.
- "Kaylee scans" lands at about 35.4 to 36.5, as her reply appears at 35.88.
- True on the landed path only (`att`:789); the take already records that path.
- Chip `HER REPLY` (9) can stay.

If the owner prefers her words to do the work, the alternative is to make `lands` 7 beats (4.77 s) by holding the last frame 1.36 s (the mail closes at 40.09, so the window cannot run on). Total becomes 107 beats, 72.92 s, still inside 70 to 75. Every later time moves by 1.36 s. The reword is cheaper.

### M3 (Major, sell). Nothing moves from 4.09 s to 28.62 s

> open 5.45 s (title card), define 10.22 s ("the phone, the notice ... open, the code large in frame"; "Hold the card 11.0 s ... pointer off the panel"), sticker 5.45 s ("fixed camera, static"), attack 3.41 s (chapter card).

After a four-second hook the trailer is a title card, one held phone card for ten seconds, a still wall and another card: 24.53 s, a third of the running time, with a narrator at 1.8 words a second over it. The shipped cut had the same weakness in its topic shot (6.8 s on a list); this one is longer. The content of these beats is right. The pictures need a cut.

Also in this stretch, v20's last word is weak:

> v20: "A QR code is a link you can't read first."

"First" has nothing to hang on until the lesson 42 s later, and the ear hears "can't read first" as a slip. The script's own reserve line is the better line.

Fix: promote the reserve and use the second saved to cut the define shot in two, both from the same `t11` hold, as `item` already does.

- v20 becomes **"A QR code is a link you can't read."** 9 words, 0 stops, 5.13 s. Start 9.74, end 14.87. Caption: "A QR code is a link\nyou can't read." (19, 15).
- `define_a`, 9 beats, 9.54 to 15.67 (6.13 s): crop on the code. Gap after v20: 0.80 s, pass.
- `define_b`, 6 beats, 15.67 to 19.76 (4.09 s): crop on the body line "Scan to set up your vehicle and card. Vehicles not set up may be clamped." (`att`:241). v21 "This one wants your card details." starts 15.87, ends 19.29, gap 0.47 s, pass. The line now plays over the words that prove it.
- v21's gap is under 0.50 s, so it needs a reserve: **"It wants your card details."** 5 words, 2.85 s, end 18.72, gap 1.04 s. Caption: "It wants your card details." (27).
- Total length unchanged: 105 beats, 71.56 s.
- For `sticker`, take the window where Zainab starts to walk in, if `t07_notice_beat` has one before the first bubble at 5.63. The script already allows it; ask for it.

"Can't read" and "check where a code goes" do not clash: the next time the code is on screen, the phone reads it for you. The episode uses the same pairing (`att`:255, `:413`).

### m1 (minor, T8). v24 only names what the screen shows

> v24: "A code taped to the car park barrier."

The panel's own line reads "Seen: Taped to the barrier at the staff car park entrance" (`att`:244; label built at `triage-kinds.js:541`). T8: "No narrator line only names what the panel shows." The line also misses the chance to say that this is the trick the viewer just built, which is what T4 is for.

Fix: **"The same trick, taped to the car park barrier."** 8 words, 1 stop. Rate read 4.56 s, stops read 3.96 + 0.3 = 4.26 s, governs 4.56 s: the same gate as now (end 45.65, gap 0.69 s). Caption: "The same trick, taped to\nthe car park barrier." (24, 21).

### m2 (minor, T3). "Ask her" comes before anyone is named

> v4: "Pretend to be Facilities." v4b: "Ask her to scan the parking code." Chip on write: `YOUR MESSAGE, AS FACILITIES`.

Kaylee is first named in v26. The shipped cut introduced her in its research beat, which is gone. The chip repeats v4 word for word, so it can do this job instead.

Fix: write chip becomes `TO: KAYLEE, WAREHOUSE STAFF` (27). Evidence `att`:703-704 (Kaylee Dunford, Warehouse operative). v4b stays as the cached clip.

### m3 (minor, T7 and T11). Zainab asks about one notice and the check is done on another

> zainab_end: "This one says my parking permit needs renewing. Is it one of ours?" then reveal on the barrier card, "Staff car park: set up contactless payment".

Her notice is the one on the wall; the address shown belongs to the barrier notice on the phone. In the episode her notice is settled by ringing Facilities (`att`:421), not by the phone's button. The trailer's answer is still the episode's lesson (`att`:413), and the script crops `reveal` to the button and address, so the mismatch is only visible if the heading creeps into frame.

Fix: add to the framing row for `reveal`: "the heading 'Staff car park: set up contactless payment' is out of frame in all three aspects". Log the wall notice against the barrier notice with row 4 of the episode text table.

### m4 (minor, S6). The last picture can teach "every code is a trap"

> choice: the canteen menu code, chip `AND THIS ONE?`. "Nothing in the trailer says it is genuine; the chip only asks."

Every code so far has been a fake, so a viewer will assume this one is too. The episode goes out of its way to say otherwise: "A QR code is fine when you'd expect one, it comes from someone you know, and it asks for nothing sensitive" (`att`:278). A buyer worried about staff who refuse every QR code gets nothing from the current chip.

Fix: chip becomes `NOT EVERY CODE IS A TRAP` (24). It does not say which way this one goes, keeps the choice open (S6), and tells the buyer the episode has real items in it.

### m5 (minor, T6). The hook passes only if the code is visible

> hook: `t08_zainab_to_notice`, zoom 2. "Is that new? I've not seen a parking notice up in here before."

Cover the title and the line says "notice", not "code". T6 is met by the picture or not at all. The line itself is a good hook: a colleague being curious is how this attack starts.

Fix: add to the hook's framing row: "frame check: the code on the notice can be made out at zoom 2 in 16:9 and at 1.125 in 9:16 by the shot's last second; if not, centre on the notice instead of on Zainab". No wording change.

### m6 (minor, record). Two citations to correct

> T4 header: "'Staff car park: set up contactless payment', taped to the barrier and captioned Tarrowby Facilities (`:243-244`)". v22 rests on `:1241` and `:421`.

Fix: the heading is `att`:239 and the caption `:245`; `:243-244` are the destination and location. Add `att`:668 to v22's evidence, since it is the line that puts a real code on a real notice.

## If all fixes are taken

Narrator lines change as follows; everything else stands.

| id | Now | Proposed | Words | Governs (s) | Gap (s) |
|---|---|---|---|---|---|
| v20 | A QR code is a link you can't read first. | A QR code is a link you can't read. | 9 | 5.13 | 0.80 to the new cut at 15.67 |
| v21 | This one wants your card details. | unchanged; starts 15.87; reserve "It wants your card details." | 6 | 3.42 | 0.47 (reserve 1.04) |
| v26 | Then send it to Kaylee. | Send it. Kaylee scans. | 4 | 2.28 | 0.92 |
| v24 | A code taped to the car park barrier. | The same trick, taped to the car park barrier. | 8 | 4.56 | 0.69 |

Chips: write `TO: KAYLEE, WAREHOUSE STAFF` (27); reveal `NOT TARROWBY'S OWN SITE` (23); choice `NOT EVERY CODE IS A TRAP` (24). Length stays 71.56 s. Lines to voice stay at 9.

## Against the shipped cut (r1.1, `docs/video/logs/ca06_VIDEO_LOG.md`, `ca06_trailer_script.md`)

The shipped cut never said what a scam code does or what to do about one. Its topic line was "Some texts and printed codes are fakes." followed by "This episode: texts and QR codes."; its defend half was "Six messages are waiting on a work phone.", "Texts, notices and an email.", "You decide what to do with each." and "Then a colleague asks."; it spent 8.45 s on Chidi saying "Now take the other seat"; it showed "0 of 6 sorted"; and it ended on Zainab's question with no answer.

r2 fixes each of those: a definition, a stake (card details), an image of how the code gets there, a lesson, and an answer to Zainab. What r1.1 had that r2 lacks is a face for the target before the message is written (m2 covers it) and more movement in the first twenty seconds (M3). With M1 and M2 fixed it is clearly the better trailer. Without M1 the new ending is weaker than it looks on paper, because the "answer" does not read as an answer.

## Owner questions: recommended answers

1. **The definition.** Change one word: drop "first". "A QR code is a link you can't read." then "This one wants your card details." The shorter line also buys the cut in M3.
2. **The sticker line.** Keep it. It is true (`att`:1241, `:668`), it is the only picture that belongs to this episode alone (T9), and it explains how a fake code ends up in front of staff. In the third person and ahead of the attack card it claims nothing for the learner. Giving its 5.45 s to the write shot would add builder footage and lose the image.
3. **One thread.** Agreed: all QR codes, texts on the chips. A parcel-fee shot would bring in a second attack with no line to explain it (T3). Two of three chips say "texts", which covers the title. If the owner wants a text on screen, S5 option B (chips over one-beat shots) is the place, not the body of the cut.
4. **The last choice.** Keep the canteen code as the last picture. Buttons over the parking code would put the choice on an item the trailer has just shown to be fake, which fails S6. Change the chip to `NOT EVERY CODE IS A TRAP` (m4).
5. **The shipped cut.** Yes, withdraw the r1.1 finals when the r2 finals are exported, and not before: r1.1 is honest, only thin, so there is no reason to pull it early.
6. **"The only..." over the close card.** Keep it there. It is spoken once, late, with 0.53 s before the CTA, and the "Also inside:" row gives the eye something for the 6.27 s it runs. The same answer should hold for ca01 and ca02 so the clip is voiced once.
