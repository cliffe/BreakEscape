# ca11 trailer script r2: review R1, sell and truth

Script: `docs/video/scripts/ca11_trailer_script_r2.md` (2a4463ec2). Checklist: `docs/video/recipes/ca-trailer-rules.md` (S3 as of 69043b2f6) and `course-trailer.md`. Checked against `scenarios/ca11_misdirected_data/scenario.json.erb`, the `_defend` twin (same six messages, same Yusuf barks), `ink/yusuf_demir.ink`, `public/break_escape/js/minigames/sheet-marker/sheet-marker-defaults.js` and `caepfix/ca11_PLAN.md`.

Not re-opened (CA0 rulings): ATTACKER seat and the default tagline, the hook "That Monday email was mine.", no printout step-away, six inbox items.

**Counts: 0 B, 2 M, 7 m.**

## Major

### M1. v8 only names what the panel shows, and spends the beat where the course's selling point should land

- **Where:** list shot, 39.00–43.60, v8 "Six emails. The first is from Yusuf."
- **Problem:** T8 fail: the line counts rows and reads out the first sender, which the picture already shows. It is also the first defend beat after the flip, the one place mid-trailer where the two-seat idea can pay off, and it sells nothing. "Yusuf" is a name a muted viewer has never been given (the hook caption has no speaker), so the name carries nothing either.
- **Fix:** v8 "Now you know what that file's worth." (7 words, 0 stops; rate 3.99, stops 3.47, need 4.49 in 4.60, slack 0.11). Reserve "Now you know what it's worth." (6 words, need 3.92). Captions "Now you know what [17] / that file's worth." [18]. The 08:52 row's headshot and "Yusuf Demir" on the list and card link him to the hook man by picture, so the VO no longer needs his name. It rests on the notepad (`landedLine` "Three columns out of eleven", `scenario.json.erb:487`) and the concept panel "To a real attacker, a file sent astray is a gift" (`:456`).

### M2. v9's "He's" points at the wrong man, and Sam is never named

- **Where:** key shot, 43.60–49.60, v9 "He's deleted it. Do you still tell anyone?"
- **Problem:** spoken straight after v8 names Yusuf, "He's deleted it" says Yusuf deleted it. In the episode Sam Whitlow at Hollinsbrook deleted it and Yusuf is asking (`scenario.json.erb:196-198`). With M1's fix there is no antecedent at all. T11 (true, no middle missing) and T7 (the end bark "Sam said he'd deleted it..." needs a Sam the viewer has met).
- **Fix:** v9 "Sam says he's deleted it. Still tell anyone?" (8 words, 1 stop; rate 4.56, stops 4.26, need 5.06 in 6.00, slack 0.94). Captions "Sam says he's deleted it. [25] / Still tell anyone?" [18]. It repeats the card's subject line "Fwd: Sam says he's deleted it", which is in frame, and the topic shot's covering email opens "Sam, ...", so a muted viewer has seen the name twice. Alternative if the owner wants no names: "They say it's deleted. Still tell anyone?" (7 words, need 4.49).

## Minor

### m1. v6 reserve overstates the landing

- **Where:** VO reserve table, v6 reserve "Three details. Friday's pay is yours."
- **Problem:** on Tuesday the change is only booked ("It'll take effect for Friday", `sheet-marker-defaults.js` `landedLine`; `flipPlay.landed` "Friday is pay day... Everything from here is what stops it", `scenario.json.erb:459`). The defend half exists to reverse it (`reportReply` "reversed it before Friday's run", `:217`). "Is yours" says it already happened. v6 itself ("comes to you") reads as a scheduled future and can stand.
- **Fix:** reserve "Three details. Her pay is redirected." (6 words, 1 stop, need 3.92). Captions "Three details. Her [18] / pay is redirected." [18].

### m2. v10 never says the email is fake

- **Where:** fake shot, 49.60–54.20, v10 "And someone is already using that file."
- **Problem:** the line is true (`reportReply` "someone is already using details from Monday's file", `:295`), but a muted viewer sees "Carrholme Payroll", "Confirm bank details to keep Friday's payment" and Priya's real payroll number, and nothing tells them it is not Payroll. The episode's cue for this item is "Real details do not make a sender real" (`whyFine.addressedTo`, `:291`); the trailer frames the From address and the details but never says which one to trust.
- **Fix:** v10 "Her real details. A fake sender." (6 words, 1 stop; rate 3.42, stops 3.27, need 3.92, slack 0.68). Captions "Her real details. [17] / A fake sender." [14]. "Her" points at the Priya Nair line in frame, so the link to the row picked at 20.80 holds (T4). If the owner prefers the current wording, keep it; it is not wrong.

### m3. Rhythm: five lines share one shape

- **Where:** v4, v5, v6, v8, v9.
- **Problem:** five of the eleven new lines are a short fragment then a sentence ("Pick four details. Then ring Payroll." / "Miss one? They tell..." / "Three details. Friday's..." / "Six emails. The first..." / "He's deleted it. Do..."), and v5 and v6 run back to back with the same count and stress. Read in sequence it sounds like a list.
- **Fix:** M1 and M2 break two of them ("Now you know what that file's worth." is one clause; the new v9 puts the fragment second). No further change needed if those land; otherwise make v5 one clause: "Miss one, and they tell you which." (7 words, 1 stop, need 4.49).

### m4. Two weak reserves

- **Where:** reserve table, v7 and v11.
- **Problem:** v7 reserve "Then work the sending desk." is stiff; "sending desk" is not a phrase anyone says. v11 reserve "...officer that day." loses the habit's own words "the same day" (`strings.habitLine`, `:449`) and "that day" has no clear day to point at.
- **Fix:** v7 reserve "Then take the sender's desk." (5 words, need 3.35; matches the blue card). v11 reserve "Tell your data protection officer today." (6 words, need 3.92).

### m5. "TRAINING ROOM" chip on the hook, end and principle shots

- **Where:** "Cards and chips" paragraph; hook, end, principle rows.
- **Problem:** the hook is a man owning up to a real mistake. A chip saying TRAINING ROOM over it tells the viewer the confession is staged, before the story has started. The door sign says Training Room, but the chip is the edit's own text and can say something truer to the fiction. Yusuf works at Carrholme (`flipPlay.landed`, `:459`).
- **Fix:** chip "CARRHOLME SERVICES" (18) on hook, end and principle. It also tells a muted viewer that the man in the hook and the desk in the second half are the same firm.

### m6. "Also inside" chip "Data sent to you in error" leans on the featured lesson; the cause of the story is never shown

- **Where:** "Also inside" list, chip 2 (Wychbourne Court, `:299`).
- **Problem:** the Wychbourne item's right call is "Report it so the DPO can decide" (`:327`), which is the featured lesson again, and the attack half already is "data sent to you in error" from the other end. Meanwhile the trailer never says how the file went astray: two "Sam W" entries one line apart (`sheet-marker-defaults.js` `DEFAULT_SENDER.recipients` and `monday.lines`; practice step `scenario.json.erb:423-437`). That is the plan's habit 2, "Check the address, not the name" (`ca11_PLAN.md` section 1).
- **Fix:** replace chip 2 with "Same name, wrong address" (24). Cite `defend.practice` (`:423-437`) and the sender recipients in the defaults file. Keep "Send only what's needed" and "Bank-change notices".

### m7. Take spec quotes the wrong calls counter text

- **Where:** pad shot row ("'3 calls left' beside Ring Payroll") and the t03n hazard note.
- **Problem:** the panel prints "Calls left: 3" (`DEFAULT_TAKER.strings.callsLeft` "Calls left: {n}"). A take script that waits for "3 calls left" will not find it.
- **Fix:** write "Calls left: 3" in both places.

## Checked, no finding

- **Narrator throughout (S1):** every shot over 4 s carries VO or a cast line; no card holds a point the VO does not say.
- **Attacker terms (S2):** v3 and v4 are attacker imperatives, v2 and v6 speak from the seat; no audit, test, exercise, scope or red-team words in VO, cards, chips or captions. The in-game brief has none either.
- **Attacker seat (S3):** true. `play.params.mode: "taker"` (`:482`), goal "Get someone's Friday pay sent to you." (defaults `goal`).
- **The notepad mechanic:** padSize 4 with the name free, three calls, Payroll asks payroll number, date of birth, postcode in that order and stops at the first gap with "Give me a second, I haven't got it to hand." then "Ring back when you have." All as the script describes (defaults `questions`, `callBack`). Priya Nair's row carries CL-40217 and start date 02/05/2022, the same values the 09:35 fake quotes (`:264`). Callum Reid's dash and Hannah Osei's "That's my desk-mate. Who is this?" are as the hazards say.
- **The payroll call claims (v4, v5, v6):** true; "ring Payroll on 214" is in the covering email (`pickRow`, `:485`).
- **Defend inbox:** six messages, 08:52 to 11:40, as listed; the twin holds the same six. The 08:52 body has "Since it's gone, do we still need to tell anyone?" word for word.
- **Yusuf's lines and when he says them:** the hook bark fires on `stage === 'defend'` (`:743-746`), so it is a Wednesday line used out of order, which CA0 accepted. The end bark fires on `kit_defend_done` with `kit_key_caught !== true` (`:761-766`), the not-reported branch. Presented as his own reflection after v9 it blames nobody and answers the question (T7). Option, not a defect: the reported-branch bark "Glad we said it the same day. Payroll got there before Friday." (`:754-759`) would close the "Friday's pay" thread on a positive note (O4); it would need a cache check, and v11 would then repeat "the same day".
- **Lesson (T2) and v11:** matches `strings.habitLine` and the `defendIntro` gloss of DPO as "the data protection officer" (`:447`).
- **Spoilers:** the trailer shows the three Payroll questions, which is the attack puzzle's answer. S7 allows it, and showing a failed call first keeps the deduction visible rather than handing over a clean solution. No tallies, team badge, verdicts or debrief.
- **Real-world safety:** pattern level. A misdirected staff file used to pass a phone check and redirect pay is standard awareness content; nothing on screen is a script, tool or complete lure. The fake is framed on its From line and one body line, not the whole message. Phone numbers are in the 07700 900 drama range.
- **No real case named.** UK English throughout; "Cyber Security" does not occur; no "Break Escape"; no filler such as "and that's the point".
- **Close:** "The only..." once, late, `onCard: "hide"`; CTA "Learn on Hacktivity.co.uk." matches W3.
