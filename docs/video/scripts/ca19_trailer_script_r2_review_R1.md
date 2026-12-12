# ca19 trailer script r2, review R1 (sell and truth)

Reviewed: `docs/video/scripts/ca19_trailer_script_r2.md` (71.32 s), with the handover `tmp/handover/ca0/script_ca19_HANDOVER.md` and the checklist `docs/video/recipes/ca-trailer-rules.md`. I read it as if CA0's six rulings were applied: Niamh kept with a burned caption, a t03c narrow re-take allowed, card 2 patched in 9:16 led_restart, the name break checked on render, v1 picked on fit, and v19 changed to "Two update emails arrive."

Scenario checked: `scenarios/ca19_malware_and_updates/scenario.json.erb` at HEAD (last touched 8d3acabe9, a music change; 172541ad0, the script's read, is an ancestor). I opened only the cited ranges: `:185`–`:200`, `:248`–`:390`, `:396`–`:545`, `:835`–`:870`, plus grep hits for `:921`–`:941`. One take frame was viewed: t03 at 12.8 s (the topic freeze). No SecGen file or exploit guide was opened.

## Verdict

This is a good draft. The thread is single and it holds: restart put off, machines locked, the same restart comes back from IT, restart the same day. Both picks are followed straight away by their consequences, the lesson is the episode's own, and the trailer text is clean of banned words and real cases. The 15:30 genuine-email reading is right.

Three Majors. v20 teaches the wrong cue for telling the real email from the fake. With ruling 6 applied, v19 only reads out the list. And v14 says "ransomware" over a frame where the protection blocked the file, on a beat that in this episode is a password stealer. Each has a fix that keeps its gate.

## Major

### M1. v20 "This one has a deadline. It's real." teaches that a deadline means genuine (T11, rubric A2)

The trailer drops the parts of the reason that carry the weight. The episode's reason is "a clear deadline **with a stated reason, from IT's own address**" (`whyFine.urgencyCalibrated`, `:384`). Said alone, "has a deadline … it's real" pairs urgency with trust, which is the habit every other CA episode trains people out of. A viewer who has just seen the fake (15:10, `:328`–`:362`) can't see from the line what separates the two. What does separate them is the sender's domain: `quayholt-it-support.example` against `quayholt.example` (`:331`, `:367`).

Fix: v20 becomes **"From IT's own address. This one's real."** That's 7 words with 1 internal stop, so it reads 3.99 s at the rate gate and 3.77 s at the stop gate. It runs from 50.37 to 54.36 against a cut at 54.67, leaving 0.31 s, the same gate as now. Caption: "From IT's own address." [22] / "This one's real." [16]. The deadline stays on screen in the subject line, so S6 (the hard item) still holds. In 9:16, point the planned M15 inset at the **From line** (`device-management@quayholt.example`), not the subject, and give it the label "FROM IT". The reserve v20r "This one's real." stays as written; it makes no false claim. Update the thread sentence and the S6 truth-check line to match.

### M2. With ruling 6, v19 "Two update emails arrive." only names what the panel shows (T8)

T8: "No narrator line only names what the panel shows." With "One is fake." gone, the list shot does no work for the thread. The T4 link (the same restart coming back) is left for the viewer to notice. I agree with the ruling's aim, which is not to name a fake without saying why; there is a neutral wording that also does the T4 job.

Fix: v19 becomes **"Then the same restart comes back."** That's 6 words with no stops, so it reads 3.42 s at the rate gate and 2.97 s at the stop gate. It runs from 46.32 to 49.74 against a cut at 50.17, leaving 0.43 s, the same as now. Caption: "Then the same restart" [21] / "comes back." [11]. It is true (`:370`, "Updates installed: restart within a day", matches the hook's "Restart to finish installing them", `:423`), it names no fake, and v20 "This one's real" then reads as the answer to it. Reserve if it comes in long: "The restart comes back." (4 words).

### M3. v14 says "ransomware" over a frame where the protection blocked a different kind of malware (T1, T11, T3)

The topic freeze is beat 3, `security_alert` (`:456`): "Threat blocked: a file tried to run." In this episode, allowing that file runs a program "built to copy your saved passwords" (`:535`), which is not ransomware. And the frame shows protection that worked. So "Ransomware runs as you, and locks what you can reach" sits over a picture that contradicts it. The beat is also the "Security alerts you allow" chip's topic, so the topic shot borrows a chip's subject (T3).

Fix (no new footage): keep the frame and split the line across the title's own two words. v14 becomes **"Malware runs as you. Ransomware locks what you can reach."** That's 10 words with 1 stop, so it reads 5.70 s at the rate gate and 5.25 s at the stop gate. It runs from 9.60 to 15.30 against a cut at 15.60, the same gate as the current v14. Caption: "Malware runs as you." [20] / "Ransomware locks what you" [25] / "can reach." [10]. Truth: "A program … runs with your access … reach the shared drives you reach" (`:510`); "lock the machines behind it" (`:522`). "A file tried to run" now shows the first half of the sentence. New reserve v14r: "Malware runs as you. Ransomware locks your files." (8 words, rate read 4.56 s). The other option is to freeze on beat 2 (`enable_content`, `:439`, "Enable content to view"), whose consequence is "a hidden program ran with your access and reached the shared drive you reach" (`:531`). That costs a frame check and swaps the "Macros in documents" chip for "Ransom messages: report" [23] (`:248`–`:283`). I prefer the line change.

## minor

### m1. v3 restates the panel, and the hook has no stake (T8, T6, rubric F1)

"A restart, put off three times." says what "Postponed 3 times." on screen already says. The word that gives it stakes ("ransomware") first comes at 9.6 s. CA0 ruled the hook as restart footage under v3, so I grade this minor, though a strict T8 read makes it a fail. Optional fix: **"Put off three times. Ransomware waits."** That's 6 words with 1 stop, so it reads 3.42 s at the rate gate and 3.27 s at the stop gate. The hook needs to grow from 3.70 to 4.00 s (the total becomes 71.62 s), and the line is new to voice. Caption: "Put off three times." [20] / "Ransomware waits." [17]. Truth: the attacker counts on "a restart put off" (`:522`). If v3 stays, it passes T6.

### m2. v21 is a step stronger than the episode (T11)

"Updates close the holes attackers use" reads as all holes. The episode says "Most updates fix a hole attackers already know about" (`:514`). Fix: make the reserve v21r the main line, **"Updates close known holes. Restart the same day."** It is already gated (8 words, rate read 4.56 s, 1.14 s of room), and it matches the panel heading "Updates close known holes" (`:513`). Caption: "Updates close known holes." [26] / "Restart the same day." [21].

### m3. v18's caption doubles the blue card title

v18 "Now it's your inbox." plays over a card whose title is "Now it's your inbox". M5 allows `onCard: "hide"` when the card shows the exact words, so set it on v18 and leave one text layer.

### m4. The chip "Security alerts you allow" reads two ways

It can mean "alerts you're allowed to trust" as easily as "alerts that ask you to allow something". The beat's unsafe option is "Click Allow so it stops" (`:461`), and the fake email asks you to "click Allow when Quayholt Protect warns you" (`:336`). Fix: **"Allowing what was blocked"** [25], or "Overriding security alerts" [26].

### m5. The "Also inside" citations need tightening (handover doubt)

"Macros in documents": the email is `e19_enable_content` at `:286`–`:326` (subject at `:292`), not "e19_*, about :300". "Apps asking for access": the Piledocs item is `e19_consent_unknown`, starting at about `:188`, with the subject at `:194`. "Security alerts you allow": `:455`–`:470` and `:328`–`:362` are correct.

### m6. Name the episode's own image (T9); Niamh earns her place

The script never says what this episode's one picture is. It is the niamh shot: the isolated PC with IT's X post-it (`kit_ca19_isolated`, `:921`–`:941`, "IT have isolated this PC") and Niamh on pen and paper (`:857`). Every other shot is a text panel, so this is the only picture of ransomware's cost. Under ruling 1 I find no drag: speech fills 4.6 s of the 6.22 s shot. Fix: write it as the T9 image in the shot row. Sprites are about 40 px tall, so the PC is small at 9:16 1.125; consider an M15 inset of the isolated PC's screen at 2x, labelled "ISOLATED BY IT" [14], for the length of the second cue. In the game this scene plays after the defend half (stepAway seed, `kit_ca19_out`). Moving it into the first half is a fair compression, because its line is about the afternoon's outbreak, not the inbox.

### m7. Ruling 2 (t03c) changes rows the script hasn't redone

With a narrow t03c, the 9:16 and 1:1 rows for hook, topic, the picks, led_restart and led_save need new in and out points, freeze frames and source rectangles, probably at 1.125 per M14. Check on the t03c still whether card 2 falls below the 960 px window in led_restart. If it does, ruling 3's patch isn't needed; apply it only if the still shows card 2.

### m8. The 16:9 topic window clips option 1's box

On the t03 12.8 s frame, beat 3's situation text sits at about y 452–476 (take pixels) and the top of option 1's box at about y 530. The planned window, y 180–540, takes the box's top 10 px. Use y 160–520 (cy 0.315). That keeps "It keeps reappearing and the work feels slow." (the S6 reason) in frame and no box edge. Confirm with a still.

## nits

- **n1. v1 (ruling 5).** ca19's own read is 4.704 s, which gives a 0.79 s tail in the 5.70 s window (0.39 s with the shared clip). Pick it if it matches the shared take's voice and style.
- **n2.** The 9:16 full-page Choices frames at 0.5625 show the intro text "the debrief comes back to any worth a second look" (`episode-runner-minigame.js:117`). That is the word, not a debrief page (S7 holds). A t03c crop may drop it anyway.
- **n3.** The list shot shows the game heading "The desk inbox". T8 covers trailer words only, so this is not a fail; it only matters if a caption or chip ever repeats it.
- **n4.** The lesson says "Restart the same day" over a body that says "Restart within a day". These don't conflict (`:385`: "save your work and restart the same day").
- **n5.** The `only` line says "you play the attacker first" in an episode with no attacker seat. S4 accepts this as a claim about the course, and no seat is claimed elsewhere (tabs YOUR CHOICES and YOUR INBOX). No change.

## Checks that pass

| Check | Result | Evidence |
|---|---|---|
| 15:30 genuine-email reading | **Right** | `e19_device_update`, From `device-management@quayholt.example` (`:367`), envelope `quayholt.example`, `isPhish: false` (`:381`), `whyFine.default` "acting on it is exactly right" (`:385`), `falseAlarmCost` (`:387`). The 15:10 email is the fake: `isPhish: true`, from `quayholt-it-support.example`, flags `disable_security_software` and `senderTrust` (`:328`–`:362`). |
| v3 and hook | true | "Postponed 3 times." (`:423`) |
| v15, v16 | true | "To a real attacker, a restart put off … is a program running with the user's access" (`:522`); "the fix that would have shut the door it used came out last month" (`:527`) |
| v5b | true | `:527` word for word |
| v17, v12 | true | `:539`: "the desktop isn't backed up. The team spent Saturday rebuilding it by hand." |
| Niamh | true | `:857`, bark word for word |
| v21 lesson | true once m2 is applied | `:514` |
| T4 | pass | hook `restart_prompt` (`:422`–`:436`) against the 15:30 restart notice; M2 says so aloud |
| T5 | pass | two picks, each followed straight away by its own montage card (`:527`, `:539`). Both are what ransomware feeds on, framed by v15. |
| S3 | pass | no attacker seat claimed; "attacker" appears only as the third person in v15 |
| S2 | pass | two attacker imperatives (v16, v17); no audit, authoris, booked, test, scope, red team, pen test, exercise, engagement or assessment in trailer text. The in-game "authorised exercise" (brief `:499`, scopeNote `:404`) is never in frame, because t02 is retired. |
| Banned words | pass | no "Break Escape", "red team", "authorised exercise" or "and that's the point" in VO, captions, cards, chips or tabs |
| Real cases | pass | none named |
| S7 | pass | "0 of 6 sorted" masked; verdict buttons, hints, debrief and the 15:10 body kept out |
| UK English, W1 | pass | "page-colour", no -ize; "Cyber Security" not used |
| T2 | pass once M1 is applied | one lesson (v21); the current v20 carries a second, wrong one |
| T7 | pass | the cut ends on the lesson, not on a bark |

## CA rubric (0 to 3, scored on what the trailer shows a viewer)

| Item | Score | Evidence |
|---|---|---|
| A1 correct | 2 (3 once M1 to M3 are applied) | v20's deadline cue and v14's ransomware-over-a-blocked-stealer pairing; every other line matches its cited text |
| A2 safe takeaway | 2 (3 once M1 is applied) | "has a deadline … it's real" can teach that urgency means trust; nothing operational is shown |
| F1 hook | 2 | on topic and relatable ("Postponed 3 times." in frame at 0.0 s), but no stake until "Ransomware" at 9.6 s (m1) |
| F2 challenge | n/a | not visible in a trailer |
| F3 agency | 3 | "Remind me tomorrow" leads to "the machines that had never restarted were the ones it locked" within 4.5 s; same for the desktop file |
| F4 world | 1 | one world shot (niamh, 6.22 s, about 40 px sprites); the other 15 shots are text panels or cards |
| F5 pace | 2 | panels move every 4 to 6 s; the topic freeze is 6.2 s of still text |
| F6 want to play | 2 | the choice-then-consequence pairs are the draw; nothing playful is seen |
| O1 attacker goal and method | 2 | v15 to v17 name the goal and two things the attacker counts on; no attacker action is shown (the episode has none to show) |
| O2 attacker reasoning | 3 | the weaknesses are process ones (a postponed restart, a desktop file), with no blame; matches `noBlameLine` (`:502`) |
| O3 transfer | 3 | "Restart the same day" over the real notice the viewer has just seen |
| O4 tone | 3 | no fear framing; "a restart put off" is an ordinary act |
| P1 see it play out | 2 | consequences shown as montage text plus the isolated PC; the inbox card is the second chance |

Total 27 of 36 on the 12 items scored (F2 not scored), with no zero. Accuracy averages 2, fun 2 and USP 2.6. The USP comes through as well as an episode with no attacker seat allows. Fun is the weak side, because the source is mostly panels.

Rubric usefulness: A2 found M1, and F4 found the T9 note (m6).

## Not checked

Frame timings other than t03 at 12.8 s, the hook window at 5.60 s, the t07 and t05 framing, beat-grid placement and the close-card layout (those belong to the R2 silent-viewing and timing review). I did not listen to v1 or the batch clips.

## Counts

B 0 · M 3 · m 8 · n 5
