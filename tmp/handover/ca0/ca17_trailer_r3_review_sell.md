# ca17 trailer script r3: sell and truth review

Script: `docs/video/scripts/ca17_trailer_script_r3.md` (c44aca4b7, 74.11 s). Checked against `scenarios/ca17_acceptable_use_defend/scenario.json.erb` (play, defend.practice, strings, stepLabels, sortDrill), `ink/nilesh_solanki.ink`, `public/break_escape/js/minigames/shared-desk/` (look and week scenes and models), `episode-runner/step-strip.js` and `episode-runner-minigame.js` (`_stripLabels`), `docs/video/takes_ca17.md` (t08, t09), the recipe and GUIDELINES. Reviewer: Opus (sell and truth), 28 Nov 2026.

**Totals: 0 B, 3 M, 4 m.**

## Verified true

- Launch labels: play "Lunchtime at the dispatch desk" / "Open the dispatch PC" (`strings.stages.play`); week "Your week at that desk" / "Open the desk" (`defend.practice.strings`). The look scene's bezel name is "Dispatch PC" (`play.params.heading`).
- "Send this one" is the shared-desk default `sendLabel` (`shared-desk-model.js:28`); ca17 does not override it. It shows only after a sendable item is selected, next to "Log off with nothing".
- "Ridgeline Shield" (taskbar, `finds: protection`) and "Customers_all" (no zone, so desktop icons; `send: true`) are the exact labels. Both look lines are quoted word for word.
- "Ways in found" is the default `trackerLabel`, in `.shd-tracker`, so hiding that class hides the count and the pips.
- Step labels: `stepLabels.play` "The desk", `stepLabels.flip` "Your desk" (but see m1).
- Week: the intro "Rewind to Monday. This is your desk and your shift. Five calls come up this week..." is `practice.params.intro`. Monday's card is the antivirus call. The strip tiles read "Not set" until a call is set. `.shd-options`, `.shd-runrow` and `.shd-results` are the right classes to hide.
- Stage order brief, play, flip, defend, debrief; the scenario brief says "Then you sit at that desk for a week of five everyday calls and see what held."
- Nilesh's welcome is ink line 36 word for word. `silencedetect` on `bc83cd94` (12.072 s) gives the script's cut points exactly: 0.207, 1.622 to 2.540, 4.734 to 5.028, 8.417 to 8.750, 9.874 to 10.419. Hook 0.01 to 4.88 (4.87 s), format 4.91 to 10.02 (5.11 s), sentence 4 never heard.
- Cards: S11, S03, S01, S09 and S12 are quoted exactly. S01 is Allowed, S09 Not allowed and S12 Ask first, so the montage is one per answer, as claimed. The six inbox subjects and "What we monitor and why" match. The row times add up to 74.11 s.
- Cast clearances: v1c ends 18.28, Nilesh starts 18.79; Nilesh ends 23.63, v11 starts 23.98. v12 ends well before the press. v9 is 1.47 s clear of Fatima.
- Q6 music: Guitar Motif from 95.545 s plus 74.11 s ends at 169.66 s. The next bar drop is at 171.33 s and silence starts at 173.86 s, so the block fits with 1.7 s in hand and the 2.5 s fade-out lands on music.

## Findings

| # | Sev | Beat | Issue | Fix |
|---|---|---|---|---|
| M1 | M | desk then week | The desk shot shows the shield line "Paused 'indefinitely' since Monday. Nobody checked your converter when it arrived." 3 s later the week shot holds Monday's call: "...Ridgeline Shield offers: 'Pause protection: until restart / indefinitely.'" Side by side, the two shots answer Monday's call (indefinitely lets the converter in). That is an answer on screen. The script hides the tracker because it "names the week's answers", but this pair names one more directly. | Preferred: drop the shield click. The desk shot becomes: the look screen's intro ("Your converter is running on the shared dispatch PC... You have one send.") under v12, then the Customers_all click and its line, then Send. "What can it reach?" is then answered on screen by the one file that answers it. Alternative: keep the shield line and select Wednesday's tile in t09 before the hold, so the card shows the password-note call (selecting a tile sets nothing). The intro line still says "Rewind to Monday", which is fine. |
| M2 | M | desk | Too much to read. t08's plan (0.3 + 0.4 + 0.3 to the shield click, its line held 2.6 s, 0.4 s move, Customers_all click, then 0.6 s to Send plus 0.1 s) runs to 6.7 s for a 6.5 s slot. That leaves the Customers_all line (16 words, the payoff) about 1.8 s on screen before the cursor heads for Send. The shield line (13 words) shows under v12, so a viewer with sound off reads one line while a viewer with sound on hears a different one. | The M1 fix also fixes this. In = 0.3 s before the intro view settles; v12 at 0.2 to about 3.2 s over the intro; move to Customers_all at about 2.6 s and click at 3.0 s; hold its line 2.6 s; then 0.3 s move, 0.3 s rest and the press at about 6.3 s. Re-mark t08 to match. If the shield click is kept (M1 alternative), widen the desk shot to 7.4 s. The run-time ceiling allows +0.89 s, so take 0.5 s from `room` (5.0 to 4.5). |
| M3 | M | desk out-point (takes doc t08) | The script says "the cut lands on the press, before the summary". The takes doc sets out = `send-press` + 0.1 s. `send()` calls `render()` synchronously, so the summary ("You sent the customer list. You used: the converter, the paused protection, a file left on the desktop. You didn't need: ...") replaces the look panel on the same frame as the click. A 0.1 s tail shows about three frames of a tally that names the week's answers. | Set out = `send-press` minus one frame (or the last frame before `summary-up`). Better still, split the click in the take script: mousedown, hold 0.2 s so the button shows pressed, then mouseup with the cut on the mouseup frame. Add a frame check: no `.shd-summary` in any frame of the window. |
| m1 | m | week chip | "THE DESK and YOUR DESK copy the kiosk's own step labels." "Your desk" is the **flip's** step label. During the week the strip's current step is the defend stage, which ca17 does not relabel, so it reads "Defend". If the strip is in frame, the chip and the strip disagree. | Make the week chip **YOUR WEEK**, the week scene's own strip label (`DEFAULT_WEEK_TEXT.stripLabel`), and correct the sentence. Or keep YOUR DESK and change the sentence to say that the chips are the edit's own labels. |
| m2 | m | v12 | "their PC" is a little vague. The PC is Tarrowby's shared dispatch PC, and the bezel and Nilesh both say "dispatch". | Optional: **"Your converter's on the dispatch PC. What can it reach?"** (10 words, about 3.3 s, inside the 6.5 s slot). Truth holds either way (`play.params.intro`). |
| m3 | m | t08 9:16 framing | The takes doc offers "an `insets` magnifier on the look panel" for 9:16 at 0.5625, with no scale given. | State that the magnifier's output scale is a whole multiple (1.125 or 1.6875 at 9:16). Or use the 1.125 window on the look panel and the clicked item, which the doc already lists. |
| m4 | m | inbox_list | v7 + v7b need 4.44 s in a 4.50 s shot (0.06 s spare). Any read-length drift from re-levelling breaks the 0.15 s tail. | No change now. If the M2 alternative (wider desk) is taken, take the time from `room`, never from `inbox_list`. |

## Sell

- **The attacker half is the right call and lifts O1 and O2.** The viewer sees the method (a free converter someone installed, a shared PC, a file on the desktop) and the attacker's reasoning in the game's own look lines. After M1, the desk shot runs v12's question, then the file that answers it, then Send. It is the clearest 6.5 s in the trailer, and it makes the course USP visible before the defend half.
- **Is it the strongest hook it can be?** Close. Two limits remain. (a) The landing is not shown: the recipe's "Lands" beat would show the result, but here the only landing text is the summary (it names the layers) and the flip's landed line (a branch line). Both stay off screen, so the press is the landing. The M3 mousedown hold, with the button visibly pressed, is the most we can show truthfully. (b) The attacker shows up at 23.8 s, after the hook, the open card, room, topic and format. That order follows Nilesh's spoken order and the format beat says "as an outsider", so it holds; I would not reshuffle.
- **The pairing that makes the USP read is the red card over the week.** "You plant a free converter", then "You sit at the same desk", then a call card from that same desk. Keep the week shot. M1 only changes which card it shows, or what the desk shows.
- S03 "Install a free PDF editor you found online" (answer Ask first) comes 4 s after the converter half, and viewers will guess Not allowed. That is a misleading nudge, not a leak, and it reads well as a puzzle. No change.
- Rubric (trailer-observable, script as written, M1 to M3 applied): F1 2 (calm hook), F4 2 (Fatima at the machine), O1 2 (method shown, landing implied), O2 2 (look lines), O4 3, A1 3 once M1 is fixed, A2 3 once M1 and M3 are fixed, P1 1. That is 18 of 24, up from 13 of 24 in r1.

## New narrator lines

- **v11 "You play the attacker first."** True (`strings.stages.play.text`, stage order). It is concise and says the USP outright. Nilesh has just said "First the dispatch desk, as an outsider", so "first" comes twice in 2 s. Keep it anyway, because "outsider" does not say "attacker" to a cold viewer and the seat label alone is silent. No filler.
- **v12** True; see m2 for an optional wording.
- **v13 "Set five calls, then see what held."** True (`launchText`: "Set them the way you would have, then run the two lunchtimes to see what held"). "Calls" also appears in v2 and the close, and that echo builds the tagline. A sharper but narrower option is "Set five calls, then two lunchtimes test them." (true: two visits, `minRuns` 2). The current line is fine.
- UK English is correct throughout. None of the three new lines says "kiosk". No dashes.

## Rules

- No "Break Escape" on screen. The kiosk wordmark is TARROWBY; the shared-desk scene header is hidden and the bezel reads "Dispatch PC".
- No real case named. The week point "real cases show one can" is on the never-on-screen list (points).
- No narrator over a cast line: the clearances above all hold.
- Integer scales: whole numbers throughout the takes doc, except the magnifier (m3).
- "playtest" label: t08 and t09 are kiosk scenes with no person-chat portrait. The hook and format still need the full-size frame check the script already asks for.

## Owner questions

1. **Attacker half:** keep. It matches the episode and is the main sell. Apply M1 to M3.
2. **Card titles:** keep both. "You plant a free converter" names the trick (the send-off calls fake converters "a real and current trick"). "You sit at the same desk" echoes the flip heading "The same desk, from the chair". The alternatives are weaker: "You work the open desk" hides the converter, and "You take the other chair" is less concrete.
3. **Three cards:** accept. One per answer, and the desk and week cover shared sign-ins.
4. **v12:** keep. Take m2's "the dispatch PC" if CA0 prefers. Do not use the fallback, because the question is what gives the desk shot its point.
5. **Shield look line on screen:** no. Drop it (M1 preferred fix), because next to Monday's call card it gives the answer away, and it crowds the Customers_all line (M2). If CA0 wants it kept, show Wednesday's card in t09 and widen the desk shot to about 7.4 s.
6. **Length 74.11 s:** fine. The Guitar Motif block from 95.545 s runs to 169.66 s, 1.7 s before the bar drop at 171.33 s.
7. Carried-over items: no objection.
