# ca08 trailer script r2: review R1, sell and truth

Script: `docs/video/scripts/ca08_trailer_script_r2.md` (e9ced648f). Checked against `ca-trailer-rules.md`, `course-trailer.md`, `scenarios/ca08_after_the_click/scenario.json.erb` (SC), `ink/anjali_rao.ink`, the `_defend` twin, `caepfix/ca08_PLAN.md`, and `takeover-clock-model.js` / `takeover-clock-minigame.js`. CA0 rulings were taken as settled and not re-opened.

Counts: **B 0, M 3, m 11.**

## What checks out

- **The hour.** The model gives read 14:52 to 14:57, rule 15:02, reply 15:12, copy 15:32, phone 15:42, reset 15:52. The rule ends before every email sign lands, so every sign is hidden (`ruleHides`). At 15:20 Hana has 0 pips. `summarise` gives 60, 1, 1, 1, 1 and `rangAt` null ("never"). `ranLength` is true, so the end heading is "You had the whole hour in Hana's account." n4 is true.
- **What Hana sees.** After read, `_hanaLineNow` gives "Still in the meeting." (t < 15:20). After copy, t = 15:32 and a sign is hidden, so it gives "Nothing odd in my inbox.". The status is "Back at her desk" and the 15:20 log row is "Hana is back at her desk." Each action row shows the label plus its log note, so the script's log rows are true (hour_a also shows the note "Two more things to do.", see m8). The topic frame (opening line, 14:52, "60 min") is true.
- **Click timings in the take spec** fit their shots: hour_a ends 0.4 s before the rule hover, hour_b's clicks fall at 1.2 s and 3.0 s, and hour_c's 3.4 s hold is inside the take's 3.5 s. The narration lines up with the clicks: "Hide the replies" lands on the rule click and "Swap the bank details" ends just before the reply click.
- **S2.** n1, n2 and n3 are imperatives from the attacker's side, n4 is the attacker's satisfaction, and none of the banned trade words appear. **S3:** the play stage is a real stranger's seat ("You are the stranger, signed in as Hana Novak").
- **T4.** The reply in Hana's settlement thread with new bank details is matched by Ayaan's "Your settlement payment", which really is in his Sent folder (`fa_sent`). The plan confirms the same page caught both handlers at 14:52 (PLAN line 37).
- **Anjali eaef20ca** is the not-caught line (`kit_defend_done`, not `kit_key_caught`). It comes second, after 2211702f, and the t06 entry state reaches it. Its words are true of the hour shown.
- **The hour is pattern level.** Action names and outcomes only, as the plan requires (PLAN line 95). The mailbox rule and the phone sign-in method are named, never shown as steps.
- **M3 gates.** I re-ran all seven NEW lines and all seven reserves and every one passes as written. The total adds up to 74.48 s.
- Clean on wording: UK English, no "Break Escape", no "kiosk", no real case, CTA exact, exactly one "only" line, late.

## Major

### M1. triage_card shows the whole settlement email: a full lure, and the odd payment direction

**Location:** shot table, triage_card ("framed on subject, From, To, time and the first body lines"), scale table row triage_card (16:9 window y 75 to 435 at 3), and the t04c frame check.

**Problem:** the body (SC, `e8_sent_invoice`) is only three sentences: "We're ready to settle your claim. Please make the payment to the account on the attached remittance, and use that account for any future invoices too, as our details have changed. Grateful if you'd keep this to yourself until it has gone through." The window ends where the verdict cards start, so the whole body is probably on screen and readable at 3. That is a complete payment-diversion email a viewer could copy (S7, rubric A2). The script's own frame check ("no full bank change text readable as a copyable lure") contradicts the framing it asks for. A full body also shows a known oddity: an insurer "settling" a claim while asking the client to pay (PLAN line 226, left alone in the episode on purpose). A sharp viewer would stumble on it.

**Fix:** frame to subject, From (Ayaan Warsame), To, 15:08 and at most "Hello, / We're ready to settle your claim." Give an explicit bottom edge for each aspect: 16:9 at 3 with y ending above body line 2 (measure it on t04c), 9:16 on t04d cropped to the same lines, 1:1 at 2 with the body below line 1 patched along with the verdict row. Rewrite the frame check to: "no body text past the first sentence readable in any aspect". From/To plus v10 carry the tell ("someone else is using his account"), so nothing is lost.

### M2. The ending's link back to the account rests on a bubble that may be unreadable (T7, T3)

**Location:** office and lesson shots, scale table row "office, lesson" ("1, or 2 on Darren and Anjali"), exception 2.

**Problem:** the only part of Darren's bark you hear is "My screen's locked me out and a shared folder won't open." Read cold, that is an IT fault or ransomware, not someone in his account. His sentence 2 ("If someone's in my account, they'll be sending as me.") is the tie, but it sits under A10's audio (12.16 to 16.42), so it cannot be cut in. The only thing that ties the beat to the thread is Anjali's bubble in the lesson shot, "Thank you. We can shut that account down before it gets past your machine.", and the script leaves its scale as "1, or 2". At 1 a world-view bubble is well under M18's 32 output px. A muted viewer then gets a lockout plus "Report it straight away." and loses the account. The script also never says whether Darren's own three-sentence bubble is still up between 16.55 and 19.45.

**Fix:**
1. Make the lesson shot first choice 2 in 16:9 and 1:1 and 1.125 in 9:16, framed on Darren, Anjali and her bubble, and state the bubble text's output size (32 px or more). If any aspect falls short, add an M15 inset of the bubble from the take frame, labelled with the chip TRAINING ROOM or none.
2. State in the shot row what Darren's bubble shows from 16.55 to 19.45. If it still shows sentences 1 to 3, keep it: sentence 2 on screen is the tie, and no audio is under it. Then update exception 2 to cover the office shot only.
3. In the shot row's "serves the thread" note, name Anjali's bubble as the T7 answer to Darren's line.

### M3. The red card title does not follow the CA0 ruling

**Location:** shot table red_card, the Captions table ("Card titles"), the truth check "Red card", owner question 7.

**Problem:** CA0 ruled the red card is "You're in Hana's account". The script still uses "You're signed in as Hana" in three places and lists the ruled title as an alternative. The edit list is built from this file, so the wrong card would render.

**Fix:** replace it with "You're in Hana's account" [24] everywhere. Drop question 7 and note the ruling in the "CA0 rulings used" line. The truth citation stays `strings.stages.play.text` ("signed in as Hana Novak").

## Minor

### m1. t1's "your account" flips the viewer's role within nine seconds

**Location:** topic, t1. **Problem:** "a stranger has your account" casts the viewer as the victim. 6 s later the card and v2 make the viewer the stranger. That is a fair advertising twist, but a muted reader may stall on who "you" is. **Fix (owner's taste):** keep it, or use "One fake sign-in page hands a stranger her account." (9 words, 0 stops: rate 5.13, needs 5.63 against the 6.20 slot, slack 0.57). It matches Hana's panel under it and the T3 thread ("a stranger signed in as a colleague").

### m2. t1's reserve is vague

**Location:** reserve t1, "A fake sign-in page lets a stranger in." **Problem:** "in" to what? The line drops the account, which is the subject of the whole trailer. **Fix:** "A fake sign-in page hands over her account." (8 / 0: 4.56, needs 5.06), or "your account" if t1 keeps "your".

### m3. "the desk" (n4) is a game word

**Location:** n4 and its reserve. **Problem:** T8: on its own, "the desk" may read as Hana's desk to someone who hasn't seen the game, and the episode's own button says "Tell IT now". **Fix:** "And nobody rang IT." (4 / 0: 2.28, needs 2.78, slot 4.50); reserve "Nobody rang IT." The counter in frame still says "rang the desk", which reads fine beside it. If you keep "the desk", note it as a T8 judgement in the script.

### m4. n1 to n3 share one rhythm

**Location:** n1, n2, n3. **Problem:** all three are "short clause. short clause." It works as a montage beat, but by n3 it reads as a pattern. **Fix (optional):** vary n3 to "Copy the claims folder while she sees nothing." (8 / 0: 4.56, needs 5.06). That is 0.26 s over its 4.80 slot, so hour_c would take 0.3 s from landed (1.15 slack) before voicing. If that isn't wanted, leave all three as they are.

### m5. n5's truth citation is about a different swap, and Ayaan's link is never said

**Location:** truth check n5, which cites Anjali's "Then you swap." (ink line 55). **Problem:** in the ink, that "swap" is into Hana's seat (the replay "What Hana did"), not to Ayaan. The trailer skips the Hana seat altogether, which is fine compression, but the citation should say so. Nothing on screen says the same page caught Ayaan too (the `flipPlay.landed` line is on the never list), so the viewer only meets him through v10. **Fix:** cite `flipAftermath.heading` "Now you are Ayaan, and it is just gone three" and `strings.stages.play.text` "Then you take her seat". Add one line to the shape: "the Hana-seat replay is skipped; v10 and the From line carry that Ayaan is a second account". Note in the owner questions that a card second line ("The same page caught him") is possible under S1 only if read as part of the topic definition.

### m6. The end panel's buttons contradict the next shots

**Location:** landed ("the buttons below may show"). **Problem:** the buttons read "Go again" and "Take Hana's seat". The next seat shown is Ayaan's, so "Take Hana's seat" misleads a muted viewer. `realCases` ("Real cases often run over days of quiet reading, not one hour.") sits between the counters and the buttons, and it is an honest caveat (T11). **Fix:** crop above the button row in every aspect. Keep the realCases line in frame where it fits above the caption footprint (M18); it names no case.

### m7. "No blame for reporting" reads as a promise

**Location:** close chips. **Problem:** T11 names "never blamed" as an absolute the course can't keep, and this chip, on a sales card, reads as a promise about the buyer's workplace. **Fix:** "Reporting your own slip" [23]. Source: `strings.noBlameLine`, "a colleague who reports their own slip is doing exactly the right thing".

### m8. 25.6 s on one text panel

**Location:** topic, hour_a to hour_c, landed, and the scale row "2 if the scene panel fits ... else 1". **Problem:** five shots on the same UI make up a third of the cut. At 1 the action labels and log rows are game-size text, well under 32 px, so the shots only read through the captions and look the same from one to the next. hour_a also shows the log note "Two more things to do.", which reads as game furniture. **Fix:** give each hour shot its own window and state its text size. hour_a: Hana's panel plus the read row. hour_b: the log's two new rows. hour_c: the clock jump plus Hana's status and line. landed: heading plus counters. Frame the "Two more things to do." note out of hour_a, or accept it and say so.

### m9. Full variant only

**Location:** header. **Problem:** the `_defend` twin has no attacker seat (its inbox is Hana's, with a different Anjali line), so "First, you play the attacker" would break S3 on that course page. **Fix:** add "For `ca08_after_the_click` only; not for the `_defend` course page" under Status.

### m10. Answered owner questions still listed

**Location:** owner questions 2 to 7. **Problem:** CA0 has ruled on the topic line, Anjali's order, the counters, the format beat, the two caption exceptions and the red card. **Fix:** move them to "CA0 rulings used" as settled lines and keep only question 1 (voicing and takes).

### m11. Take spec gaps

**Location:** takes, t02_first_hour, and the hook. **Problem:** the phone and reset clicks have no hover or hold times, so the time from act-copy to `end-up` isn't fixed, though no shot is cut from that stretch. Separately, the hook (Niamh's "locked out") and Darren's lockout bookend the cut, but the shape doesn't say so, and T6's "hook hints at the topic" leans on t1 arriving 6 s later. **Fix:** add "hover 0.8 s, click, hold 1.0 s" for phone and reset. Add one line to the shape: "hook and office both show what an unreported account turns into; the hour between is the quiet before".
