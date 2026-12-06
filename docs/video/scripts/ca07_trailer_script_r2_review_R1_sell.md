# ca07 trailer script r2: review R1, sell and truth

Reviewed: `docs/video/scripts/ca07_trailer_script_r2.md` (27 Nov 2026, first draft, 70.3 s). Read as a general viewer with no security background. Checked against `scenarios/ca07_voice_ceo/scenario.json.erb` ("att"), `scenarios/ca07_voice_ceo_defend/scenario.json.erb` ("def"), `scenarios/_office_kit/ink/graham_whitfield_ambient.ink` ("graham"), `docs/video/takes_ca07.md` ("takes"), the shipped script `docs/video/scripts/ca07_trailer_script.md` ("r1") and rules S and T in `docs/video/recipes/ca-trailer-rules.md`. Line numbers are from the tree at a20f9c18b. The script is not edited by this review.

Counts: **0 Blocker, 4 Major, 8 minor.**

## Verdict

It sells better than the shipped cut, and by a clear margin. The shipped cut named a title ("This episode: cloned voices."), spent 15 s on the research page and the email builder, and stopped on Graham's unanswered "Go ahead?". This one says what the scam is in one sentence, mirrors the email across the two halves, and answers Graham with a lesson a viewer could repeat at their desk. No spoken or on-screen claim is false.

Three things hold it back as a sell. The narrator points at the wrong tell in the voicemail beat. Neither half shows the viewer playing anything beyond a Send click, in a trailer whose first line is "training you can play". And the hook as timed opens on a second of silence.

The scammer-then-defender idea is clear (two cards, two seat labels, "back up" said in both halves). It is not yet fun: the scam never lands on a person, and the defender never makes a choice.

## Truth check, line by line

| Line | Claim | Evidence | Result |
|---|---|---|---|
| Hook | "Ravinder's on the line, from his mobile." | att `:1072`; plays in normal play once the kiosk state changes (`kit_quiet` set at att `:877`) | true |
| v20 | "Someone copies your boss's voice and rings finance for a payment." | att `:5`, `:406` ("How a voice gets copied"), `:416` | true |
| v21, red card | "First, you're the scammer." | the learner writes and sends the email (att `:527`–`:556`); `mission.json:3` "you first play the attacker" | true; "scammer" is the trailer's word, the episode says "attacker" |
| v4 | "Write a phishing email to back up a cloned call." | att `:28`–`:29`; log 24 Nov | true; "phishing" appears nowhere in either scenario file, it is the owner's wording |
| v23 | "Ask for a payment today, and keep it quiet." | att `:550` | true of the episode; not in the picture (minor 2) |
| v24 | "Now the call comes to you." | att `:390`; def `:84` | loose: a voicemail follows (minor 5) |
| v25 | "It sounds like him, from a number you don't know." | def `:136`, `:146` | true, but points at the wrong tell (Major 1) |
| v26 | "Then an email arrives to back it up." | def `:214`, `:216` ("I've left you a voicemail about it too"); voicemail: "I've emailed you about it." | true |
| Office | Graham's G2 | att `:1079`; graham `:83` | true |
| v27 | "A voice proves nothing. Ring back on a number you already hold." | att `:412`, `:402`; graham `:32` | true, and no stronger than the episode |
| v28 | "...where you play the attacker first." | `mission.json:3` | true for ca07 |
| Chips | faked caller numbers; bank-change requests; when the call is real | def `:84`; def `:251`, `:265`; def `:105`–`:119` | all in the episode; one repeats the cut (minor 3) |
| "No cloned voice is heard" | the episode has no voicemail audio | `public/break_escape/js/minigames/inbox-triage/triage-kinds.js:502` (clip id "reserved for the voicemail player"); takes `:74` "no audio" | true |

Trade-word search of the trailer's own text (audit, authoris, booked, test, scope, red team, pen test, exercise, engagement, assessment): no hits. "Phishing" and "cloned" are the only trade words spoken; both pass W5 (the first is the owner's, the second is the title).

## Major

### Major 1. The voicemail line teaches the number as the tell, which the episode says is the wrong lesson

Quote (v25): "It sounds like him, from a number you don't know."

Evidence:
- def `:84`: "Caller ID can be faked, so the number on the screen alone doesn't prove who is calling."
- att `:416`: "The attacker had set the call up to show Ravinder's saved mobile". Graham's fake call arrives on the right number.
- The hook says "from his mobile" and, 30 s later, the narrator says "from a number you don't know". A viewer has to work out that these are two different calls.
- def `:166` names the real tell in this voicemail: "'Don't bother trying my mobile' and 'just email me' shut off the one check that works whoever is speaking: ringing Ravinder back on the number you already hold."
- r1's own note (`ca07_trailer_script.md`, "Topic and triage"): "caller ID proves nothing either way and a close-up would read as the tell."

A viewer leaves beat 8 thinking "check the number". The lesson two beats later is "ring back", and the line on screen ("so don't bother trying my mobile") is the scammer blocking exactly that. Say that instead; the stranger's number is still in the header for anyone who looks.

Fix. Replace v25:

> Sounds like Ravinder, your boss, and says don't ring him.

10 words, 2 internal stops. Rate read 5.70 s, stops read 5.55 s, rate governs. Start 33.1, end 38.80, cut 39.3, gate 0.50 s: pass, no timing change. Caption: "Sounds like Ravinder,\nyour boss, and says\ndon't ring him." (21, 19, 15).

Reserve: "It sounds like Ravinder, your boss." 6 words, 1 stop, 3.42 s, gate 2.78 s. Caption "It sounds like Ravinder,\nyour boss." (24, 10).

The line also names Ravinder as the boss (minor 1) and echoes Graham's "Sounds just like him." in beat 10.

### Major 2. The defend half shows no play, and the episode's best choice is left out

Quote (owner question 4): "Default: the narrator answers."

Evidence:
- Beats 8 to 11 show a voicemail opened, an email opened, Graham talking and a card. The viewer never sees a decision made. v1 has just promised "training you can play".
- graham `:87`: "Hang up. Ring Ravinder on his saved mobile, and Ashcarr on the number on file."
- graham `:92`: "Go ahead. It's his own mobile on the screen, so it's him."
- graham `:89`: "You're right. I'll hang up and ring them both myself."

The wrong option is one a sensible person could pick, which is what S6 asks for, and it is the pay-off for the hook's "from his mobile". Without this beat the hook's last three words set up nothing. With it, the cut runs: call on his own mobile, the tempting wrong answer in frame, the right pick, Graham acts, the narrator gives the principle. T7's shape is kept (question, answer, principle, close).

Fix. Add beat 10b `pick` (5.0 s) between `office` and `lesson`, from a new take that interacts with Graham after G2: the two options in frame ("[Say nothing]" cropped out), the first picked, then Graham's reply. No narrator (M9). Caption: "You're right. I'll hang up\nand ring them both myself." (26, 26). Graham's reply is 10 words; its clip length and cache state are not measured, so the 5.0 s is the script's own estimate.

Pay for it with two reserves the script already carries, and keep the email beat (it is the T4 mirror of v4):

| Beat | Now | After | Line |
|---|---|---|---|
| blue_card | 4.0 s | 2.8 s | v24 reserve "Now it's your phone." 4 words, 2.28 s, starts +0.2, gate 0.32 s |
| email | 5.2 s | 4.0 s | v26 reserve "Then an email backs it up." 6 words, 3.42 s, starts +0.2, gate 0.38 s |
| pick | none | 5.0 s | cast only |

Total 70.3 − 1.2 − 1.2 + 5.0 = 72.9 s, inside M10's 70 to 75 s. The script's figure of 75.3 s assumed no reserves. The v24 reserve also clears minor 5.

### Major 3. The scam never lands on anyone, so the attacker half has no pay-off

Quote (beat 6): "Send click, then the result panel headed 'He would take the call'. Ends before Tom's reply"

Evidence:
- att `:774`: "Of course, I'll release it now and keep it quiet until you're back." This is the victim's reply when the email works.
- takes `:70`: "Tom's reply not seen." The existing take closes the mail client 4.4 s after Send.
- r1 kept the reply out under the old spoiler rule ("Tom's reply ... says 'keep it quiet': never in frame"). S7 has since dropped that rule: the trick and the tell may be shown.

The first half is 13 s: a card, a From line filling in, a Send click and a green tick beside "He would take the call". "He" is nobody the viewer has met, and a tick is a score, not a result. The fun of the scammer's seat is watching it work on a person. Tom's reply does that in one line and repeats the narrator's "keep it quiet" back in the victim's own words.

Fix. Keep v23 as written (9 words, 5.13 s, gate 0.47 s) and keep beat 6 at 5.8 s. Change the picture: 0.0–1.8 s the Send click and the heading; 1.8–5.8 s Tom's reply in the inbox, subject and first line only. Optional chip `TOM IN FINANCE` (14). This needs a new take (`t02c`: after Send, hold with the client open until the reply arrives). Unverified, needs a dry run: when the reply arrives (r1 says about 6 s after Send) and how it looks in the inbox. If the reply cannot be framed cleanly, fall back to the current shot and take minor 4's crop.

### Major 4. The hook window starts from the bubble mark, so the trailer opens on a silent second

Quote (beat 1): "in = G1 audio start (5.539) minus 0.3 s"; cast table: "G1, 2.68 s | 5.539–8.219 | 0.30–2.98, tail to 3.08 | 0.32 s".

Evidence: takes `:69`: "G1 bubble 5.54 to 10.69; **G1 speech 6.24 to 8.43**; G2 bubble 11.08 to 18.91; **G2 speech 11.59 to 17.74**" and "Hook in = 5.94 (G1 speech - 0.3) ... measure from speech instead".

5.539 is the bubble, not the voice. With the window 5.24–8.64, Graham's line runs 1.00–3.19 s in the shot: a silent first second on the trailer's opening frame, and 0.21 s (not 0.32 s) between his last word and the cut. The office shot has the same error (speech 0.77–6.92 s in the shot, not 0.30–7.06), so its three timed captions are placed against the wrong marks.

This sits in the timing reviewer's lane; it is listed here because a dead first second costs the hook.

Fix:
- Hook: in = 5.94, speech 0.30–2.49 s in the shot. Either keep 3.4 s (0.91 s tail) or cut the hook to 2.9 s (0.41 s tail) and move every later cut 0.5 s earlier. The shorter hook is the better sell.
- Office: in = 11.29, speech 0.30–6.45 s. The out must stay under 18.5 (takes `:69`: the "!" cue appears at about 18.9), so the shot is 7.0 s at most (11.29–18.29), 0.4 s shorter than now. Re-time the three captions from the measured pauses (12.73, 13.16, 15.29, 16.73).
- Correct the cast table to the speech marks.

## minor

### minor 1. Nobody says who Ravinder is

Quote: hook "Ravinder's on the line, from his mobile."; v25 "It sounds like him".

Evidence: r1's review made this fix once already ("v3 now names Ravinder ... so the hook and G2 refer to someone introduced", `ca07_trailer_script.md`, "Changes from review"). r2 cut the research beat and the name went with it. The viewer can infer boss = Ravinder from v20, but nothing says so.

Fix: Major 1's v25 ("Sounds like Ravinder, your boss, ...") covers it. No other change.

### minor 2. v23 describes an ask the picture does not show

Quote (v23): "Ask for a payment today, and keep it quiet."

Evidence: takes `:70`: "Ask row empty ... result panel has no Advisory line". The take hides the ask and the line that quotes it. The claim is true (att `:550`) but the viewer sees a Send button and a tick.

Fix: Major 3 puts the words in frame through Tom's reply. If Major 3 is not taken, re-shoot the build tail with the ask row visible ("Release it today, and keep it between us until I'm back and can explain." is one line, not a worked lure, and S7 allows the tell).

### minor 3. A chip repeats what the cut features

Quote (chip): "Bank-change requests".

Evidence: beat 10, on screen and spoken: "Ashcarr Haulage have changed bank". The script applies this test to itself two lines later: "a chip may not repeat what the cut features."

Fix: replace with "How a voice gets copied" (23 characters), the episode's own heading at def `:310` and att `:406`. It is also the question a curious viewer has by this point.

### minor 4. Game furniture in the result panel

Quote (beat 6 framing): "2, centred on the result panel".

Evidence: takes `:70`: the panel "shows 'Their reply is on its way' and the 'In real life ...' line". Source text, `public/break_escape/js/minigames/mail-client/mail-bridge.js:790` and `:797`: "This step ticks off when it arrives, in a moment." and "here it comes to [account]". Both are T8 furniture.

Fix: crop beat 6 to the heading and the tick rows, or hide the two lines in the take's stylesheet. Add both to the "Never on screen" list.

### minor 5. "Now the call comes to you." and then a voicemail opens

Quote (v24): "Now the call comes to you."

Evidence: beat 8 is a voicemail on the finance line (def `:132`–`:146`); the live call in beat 10 comes to Graham, not to "you".

Fix: use the reserve "Now it's your phone." (4 words, 2.28 s), as in Major 2. If the card stays at 4.0 s the gate is 1.52 s.

### minor 6. The script's T4 note calls beat 9 "the backing email from beat 5"

Quote (beat 9): "the backing email from beat 5, now arriving".

Evidence: the beat 5 email is the learner's own, to Tom, from Ravinder's Brightwell address about a payment already due (att `:752`–`:770`). The beat 9 email is a fixed item from "ravinder.sandhu.private@mailgrove.example" about a Leeds deposit (def `:209`–`:216`). Same trick, different email. No spoken line claims they are the same, so the cut is honest; the note is not.

Fix: reword the cell to "the same trick as beat 5, now arriving". Keep the narrator off any "the email you wrote" wording in later rounds.

### minor 7. The last 18.4 s is three cards

Quote: beats 11 to 13, "7.6 + 7.0 + 3.8".

Evidence: 26 % of the running time has no footage. The rules fix the "The only..." line and the close plate, so only the lesson card can move.

Fix: if Major 2 is taken, the lesson follows a played beat and the card earns its length. If it is not, accept the length: M9 rules out starting v27 over Graham's shot. S5's option B (chips over footage) fits later: `t04_finance_line` run B (the genuine voicemail) already exists for "When the call is real".

### minor 8. The question 6 fallback drops the cost from the topic line

Quote (question 6): "would need the topic line cut to its reserve"; reserve: "Someone copies your boss's voice and rings finance."

Evidence: T1 asks for "who does what to you and what it costs". The 8-word reserve stops before "for a payment".

Fix: if the crop cannot clear the header, hide the header in the take's stylesheet and re-record the list (the take already hides the tally that way). Do not fall back to a 2.7 s shot. If the reserve is ever needed, use "Someone copies your boss's voice and asks finance to pay." (10 words, 5.70 s, gate 1.10 s in a 7.0 s shot).

## Hook and close

The hook is fair under T6 (a named caller on a phone line) and is the right pick once Major 2 gives "from his mobile" something to pay off. As timed it loses a second to silence (Major 4).

The close lands. "Go ahead?" straight into "A voice proves nothing." is the best cut in the script, and T10 is met: the line says what ca07 adds to the shared ring-back defence.

## Owner questions: recommendations

1. **Withdraw the shipped finals?** Leave them up until the new finals are exported, then replace in one step. Nothing in the shipped cut is false; it is weaker, not wrong, and a gap with no ca07 trailer is worse than a few more days of the old one.
2. **Seat word.** Keep "scammer" on the card and in v21, and leave "attacker" in the fixed "The only..." line. "Scammer" is the plain word for a general viewer and S2 uses it. The two words are 40 s apart and name the same seat.
3. **Hook.** Keep Graham's "Ravinder's on the line, from his mobile.", measured from speech (Major 4) and ideally cut to 2.9 s. "Sounds just like him." is more plainly about voices but would then be heard twice, and "from his mobile" is what the pick in question 4 answers.
4. **Show the answer as an action.** Yes. See Major 2: 72.9 s with the v24 and v26 reserves, email beat kept. This is the largest sell gain on offer.
5. **No cloned voice is heard.** Wanted, but not for this cut. It needs the voicemail player built and new TTS, and the trailer is honest without it (it never says the viewer hears one). Put it in the ideas backlog and revisit the trailer when the episode has audio.
6. **Topic footage.** Keep the three voicemail rows. If the crop fails, re-record with the header hidden (minor 8) instead of dropping to the 2.7 s Graham shot and the short topic line.

## Not checked

- No render or take was watched; frame claims rest on `docs/video/takes_ca07.md`.
- Graham's reply clip (graham `:89`) and Tom's reply (att `:774`) have no measured timings.
- The timing and rules pass (M and W sections) is the other R1 review's job, apart from Major 4.
