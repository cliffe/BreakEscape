# ca20 trailer script r3: review R2 (sell and truth)

27 Nov 2026. Reviewed: `docs/video/scripts/ca20_trailer_script_r3.md` at 97482462c, against `docs/video/recipes/ca-trailer-rules.md` and the episode files it cites (`scenarios/ca20_remote_and_mobile_working/scenario.json.erb`, `ink/zainab_hussain.ink`). Independent read: no earlier review file was opened. The script's own "R1 dispositions" table was read, because it is part of the script.

Owner direction applied: across the course the learner plays the attacker and the defender; no audit or authorised-test framing. ca20 has no attacker seat (`scenario.json.erb:8`, `"disableAttacks": true`).

**Counts: 0 Blocker, 2 Major, 8 minor.**

Gate used for every line below: the longer of words x 0.57 s and (words x 0.495 s + 0.3 s for each internal stop), ending 0.3 s or more before the cut or the next line.

## Verdicts on the five things asked

**1. v20a and v20b, "Name a hotspot after the café." / "Wait for a work password."** The two lines are an honest telling of the trick in the attacker's terms. Both rest on the episode (`:235` "Anyone can name a hotspot to look like the venue's"; `:556` "Your work password went to whoever set it up"), neither says "you play", and v21 names whose trick it is. They are pattern level: no tool, no set-up detail, nothing to lift.

What misleads is where they sit. They play over the choice card, whose text ends "What do you do?". The course page plays muted, so a viewer reads the question on the card and, straight under it, the caption "Name a hotspot after the café." For 6.9 s the caption looks like the answer to the card's question, and the voice and the picture disagree about who "you" is. The correction (v21) arrives last. That is Major 2, and the fix is to say whose trick it is first. No word of v20a or v20b needs to change for honesty.

**2. The "The only..." line.** As a sentence about the course it is true. In this film it does not read as a sentence about the course. It is spoken while the episode's name, "Working away from the office", is on the same frame; the first half was told in the imperative; and the middle card says "Now it's your turn". A viewer who adds those up concludes that in this episode they set up the hotspot. Each part passes S3's check as written; the sum fails what S3 is for. The variant "From the only security awareness training where you play the attacker first." fixes it with one word, because it makes the episode a part of the course in the grammar. Recommended: the variant (Major 1).

**3. The two-stage close.** The split does its job: the claim is no longer spoken over this episode's contents, and the chips are read in quiet. Three costs. The close is 14.15 s, 19% of the film, with 10.2 s on one plate. Stage 1 gives 2.7 s to read eleven words with no voice to carry them (minor 5). And the last 3.4 s show "Learn on Hacktivity.co.uk" twice, on the plate and as a caption directly above it (minor 4). The order, chips then claim then address, is right: W3 wants the address as the last words.

**4. The folded led shot.** Sound. One pick, then one card saying whose network it was and what it cost (T5), in 7.86 s. v23 is a close paraphrase of the card (`:556`), so hearing and reading agree. The step the voice skips ("Your work password went to whoever set it up") is on the card and was set up by v20b and v22, so no cause is missing. The card holds 34 words; with captions over it a viewer will read one layer or the other, and either gives the same story. One thing to say plainly in the log: in the game this page comes after all five choices; the trailer puts it straight after the pick. That is a fair reorder, and the same one ca15 r6 makes.

**5. The last picture.** The final frame holds the mark, the name, "Make the choices / See where they lead", the plate and the v30 caption. It is honest once Major 1 is taken: the tagline says what you do in this episode and the voice says what course it belongs to. With the fixed line the frame pairs the episode's name with "you play the attacker first". The tabs (`YOUR CHOICES`, `SPOT THE FAKE`) are gone by then; `CaClose.tsx:66` shows them only while the halves are large.

## Findings

### Major 1. v29 reads as a claim about this episode (S3 in effect, T11)

Evidence: beat table row 11 and the close-card notes. v29 plays from 64.38 over stage 2, which holds the name "Working away from the office". The script says the line "never shares the screen with the list of this episode's contents". True of the chips, not of the name. In the component the name arrives at the `text` time (1.0 s into the shot), so it is on screen through both stages.

Replacement line: **"From the only security awareness training where you play the attacker first."**

- 12 words, 0 internal stops. Rate read 6.84 s; stops read 5.94 s. Gate 6.84 s.
- v29 at 64.38, gate end 71.22. v30 at 71.55 (0.33 s clear), 3.10 s window to 74.65, film end 74.95 s. No cut moves. This is the script's own reserve layout and I get the same figures.
- Caption: "From the only security" (22) / "awareness training where" (24) / "you play the attacker first." (28).
- Margin to M10's 75.0 s is 0.05 s on the gate. The rate read is not generous: v1 is 9 words, gate 5.13 s, measured 5.112 s. If the voiced v29 runs past 6.87 s the film goes over 75 s and the case returns to the owner, as the script already says.
- Cost: S4's literal check ("exactly one line that starts 'The only'") fails. That needs the owner's yes, once, for ca11, ca17 and ca20 together; one clip serves all three.

If the owner keeps the fixed line, the smallest mitigation is to leave `ca.name` off the close so the claim sits under the Hacktivity Cyber Aware mark alone. I do not recommend it: the name is what "Also inside:" refers to.

### Major 2. Shot 3: the attacker's lines land under "What do you do?" before anyone is named (S3 in effect, T1)

Evidence: beat table row 3. The card text ends "What do you do?"; the script forbids shortening it. v20a starts at 9.37 and v21 does not start until 16.30. Muted, the first caption under the question is "Name a hotspot / after the café."

Fix: move the attribution to the front. Same three clips, same shot, same cut.

| id | Replacement line | Words | Stops | Gate (s) | Start | Gate end | Next or cut | Clear (s) |
|---|---|---|---|---|---|---|---|---|
| v21 (now first) | Here's the scammer's trick. | 4 | 0 | 2.28 (stops read 1.98) | 9.37 | 11.65 | v20a at 11.98 | 0.33 |
| v20a | Name a hotspot after the café. | 6 | 0 | 3.42 (stops read 2.97) | 11.98 | 15.40 | v20b at 15.73 | 0.33 |
| v20b | Wait for a work password. | 5 | 0 | 2.85 (stops read 2.48) | 15.73 | 18.58 | cut 18.992 | 0.41 |

- Caption for the new first line: "Here's the scammer's trick." (27).
- S2 still has its two imperative lines from the attacker's side, each its own clip.
- The cut then falls straight after "Wait for a work password." and the next thing seen is the pick, with "The stronger signal wins. You sign in." The wait ends on the cut.
- Reserve for the first line stays "The scammer's trick." (3 words, 1.71 s). The joined pace-cap clip (11 words, 6.27 s) runs 11.98 to 18.25 and clears the cut by 0.74 s.
- Pace cap: the four-word line has the same risk it had at the end of the shot (min clip 1.33 s).

### minor 1. The seat tab on shots 3 to 5 is not specified

The script says "the left tab reads `YOUR CHOICES`" but gives no shot a seat. Round 1's edit list (`tools/video/edits/ca20_trailer_r1.json`) put `"seat": "attack"` on every first-half shot. Copied forward, shot 3 would carry a red `YOUR CHOICES` tab while the voice says "Name a hotspot after the café." Say it in the script: no seat tab on shot 3; `YOUR CHOICES` (12) on shots 4 and 5, where "you" is the member of staff.

Replacement text: tab `YOUR CHOICES` on `pick_wifi` and `led` only. Not voiced; no gate. The lines under those shots are unchanged: v22, 7 words, gate 3.99 s; v23, 12 words, gate 6.84 s.

### minor 2. "Hotspot" in v20a, "networks" everywhere else

v20a says "hotspot"; the card under it says "two networks"; v25 says "Two networks"; and the episode's safe advice is "use your phone's hotspot" (`:238`, `:278`, `:488`). The script's own disposition of the R1 "hotspot or network" point rests on the episode using "hotspot" for your own phone, which is the reason not to use it for the fake.

Replacement line: **"Name a network after the café."** 6 words, 0 stops, gate 3.42 s (stops read 2.97 s). Same window as v20a in either order. Caption "Name a network" (14) / "after the café." (15). Still true to `:556` ("named to look like it").

### minor 3. The blue card does not say the place has changed (T4, owner question 6)

The first half is the café; the list is a hotel's. Only the chip `THE HOTEL WI-FI` and two words of v25 carry the move. "Now it's your turn" also sits oddly after v22 and v23, which were already "you".

Replacement card title: **"Same trick, new place"** (21). Tab `SPOT THE FAKE` unchanged. Not voiced; no gate. v6n stays "Next, spot the fake.": 4 words, 1 stop, gate 2.28 s (both reads 2.28), 31.64 to 33.92, 0.79 s clear of the cut at 34.710.

### minor 4. v30's caption repeats the plate

For the last 3.4 s the plate reads "Learn on Hacktivity.co.uk" and the caption directly above it reads "Learn on Hacktivity.co.uk." The script already hides v28's caption for this reason.

Replacement: v30 `onCard: "hide"`, `.srt` cue kept. Line unchanged: "Learn on Hacktivity.co.uk.", 3 words, gate 1.71 s, 3.10 s window. This also takes one layer off the frame the script has not yet checked for crowding.

### minor 5. Stage 1 gives 2.7 s for eleven words

"Also inside:" plus three chips is eleven words, read with no voice, stacked one to a line in 9:16. That is 4.1 words a second. Nothing can be borrowed: the split is on beat 98 and every earlier cut is gated.

Replacement if a cold reader cannot finish it on the review render: two chips, `"alsoInside": ["Screens read on trains", "Lost work devices"]` (22, 17), nine words, 3.3 a second. S5 allows two. Not voiced; no gate.

### minor 6. The page after the list is not tied to it

After 1.5 s of quiet on the two names, the film cuts to "A SIGN-IN PAGE". The viewer never learns which network was the fake, and the neutral chip does not say this page belongs to the one already selected. The episode makes the link: "the sign-in page it opens is the next step of the trap" (`:237`, on the hotel look-alike).

Replacement chip on `page_fake`: **`THE PAGE IT OPENS`** (17). Not voiced; no gate. v26 unchanged: 9 words, 1 stop, gate 5.13 s (stops read 4.76 s).

### minor 7. The pick is a held state, not an action (S6)

S6 asks for the pick shown as an action. The take picks 0.4 s after the option appears and then holds, so the shot may open on an already-picked row. Record it so the click lands under "You sign in.": option shown and unpicked for 3.0 s, pick, then 2.5 s held. Open the window 2.6 s before `c4_pick`, which puts the pick on beat 33 (21.61 s). It is also the only movement between 3.3 s and 34.7 s.

Line unchanged: v22 "The stronger signal wins. You sign in.", 7 words, 1 stop, gate 3.99 s (stops read 3.77 s), 19.19 to 23.18, 0.39 s clear.

### minor 8. Three statements in the script to correct (nothing on screen changes)

- Owner question 5 calls the chips "the episode's other three situations". There are four others: train, queue call, the laptop left with a stranger (`:462`), the tablet. The chips cover three.
- Beat row 11 and the close notes put the name in stage 2. The component shows the name from the `text` time in both stages. Good for the chips, and it is the evidence for Major 1.
- "Sources in the episode" gives `:557` for "who". That line says "attackers"; the script's note that "scammer" is the trailer's plain word is fair and can stay.

No line to replace; no gate.

## Truth, line by line

| Line | Text | Episode source checked | Verdict |
|---|---|---|---|
| hook | "...a password typed into the wrong Wi-Fi page." | `ink/zainab_hussain.ink:62`, exact clause | True. "exercise" is in line 1 (`:60`), outside the window |
| v1 | fixed opening | W4 | Not re-checked; batch line |
| v20a | "Name a hotspot after the café." | `:235`, `:556` | True. Word choice: minor 2 |
| v20b | "Wait for a work password." | `:556`, `:117` | True. The page that asks is on the card, so the middle is shown |
| v21 | "That's the scammer's trick." | `:557` ("attackers"), `:116`, `:117` | True. Placement: Major 2 |
| v22 | "The stronger signal wins. You sign in." | `:479`, `:483` | True. Names why a careful person picks it |
| v23 | "It was never the café's. By mid-afternoon, someone's signed in as you." | `:556` | True, and no stronger than the card |
| v6n | "Next, spot the fake." | `ink:63`, `:268` | True |
| v25 | "Two networks carry the hotel's name. One is already selected for you." | `:211`, `:216`, `:219` | True, word for word on the note |
| v26 | "This page wants your work password. It's a fake." | `:256`, `:257`, `:268` | True |
| v27 | "The café's real page asks for a tick. Nothing else." | `:286`, `:297`, `:308` | True as scoped to this café; `:274` allows other venues an email or room number, and the line does not generalise |
| v28 | "No Wi-Fi page needs your work password." | `:278`, also `:274` | Word for word |
| v29 | "The only ... where you play the attacker first." | course claim | True of the course, misread here: Major 1 |
| v30 | "Learn on Hacktivity.co.uk." | W3 | Exact |
| chips | trains, queues, lost devices | `:428`, `:438`, `:560`; `:445`, `:564`; `:496`, `:314`, `:342` | All three in the episode |
| Q6 claim | the café list has no look-alike | `:173` to `:185`, `:192` | True: "BeanBarrow Guest" and "The Daily Grind" |

## Rules

| Rule | Result | Note |
|---|---|---|
| S1 | Pass | Every selling beat has narrator VO. No first-half chapter card; S1's check does not require one and S3 says a no-seat episode needs no first-half seat label |
| S2 | Pass | Two imperative clips. No trade word in VO, cards, chips, tabs or captions |
| S3 | Pass on the check as written; fails in effect | Major 1 and Major 2 |
| S4 | Pass as scripted | Fails its literal check if Major 1 is taken; owner's call |
| S5 | Pass | 22, 25, 17 characters; sourced; none is the lesson; not voiced |
| S6 | Pass, with minor 7 | No option list held; reason given |
| S7 | Pass | Trick, tell and lesson said; no score, tally or debrief |
| T1 | Pass, with Major 2 | The three lines say who does what; the cost comes in v23 |
| T2 | Pass | v28, once |
| T3 | Pass | Thread stated; each row says how it serves it |
| T4 | Pass | Same trick, different venue; minor 3 makes the move plain |
| T5 | Pass | One pick, then its consequence |
| T6 | Pass | The hook names the topic; cold-listen check is in the take notes |
| T7 | Pass | No cast line at the end |
| T8 | Pass | No game furniture in VO, cards or chips |
| T9 | Pass on the check | The image is named, but it arrives at 34.7 s; see rubric F4 and F5 |
| T10 | Not applicable | |
| T11 | Pass, with Major 1 | Every line cited and checked above |
| M3, M4 | Pass | I recomputed every gate in the VO table and the reserve layout; all agree, smallest slack 0.33 s |
| M5 | Pass | Counts checked on v20a, v21, v23, v29 and the variant |
| M9, M10, W1, W3, W6, W7 | Pass | 74.4 s (74.95 s with the variant) |
| M1, M2, M11, W2 | Not checkable from the script | No frame exists yet |

## The six owner questions

1. **The "The only..." line.** Take the variant, "From the only security awareness training where you play the attacker first.", at 74.95 s, and grant S4's wording check for ca11, ca17 and ca20. Reason: Major 1.
2. **Hook fallback.** Agree. Know what it costs: the silent list repeats the picture of shot 7, and the film then has no person in it at all. "Two networks. One hotel." (24) is fine.
3. **Right-hand tab.** `SPOT THE FAKE`. Keep `DEFENDER` on episodes with a real attacker seat, where the pair of labels is the pitch.
4. **The lesson's speaker.** Narrator and card. Zainab's version (`ink:57`) says "always a fake", an absolute the trailer does not need.
5. **The three chips.** Keep the three. Fall back to two (trains, lost devices) only if stage 1 cannot be read in 2.7 s (minor 5).
6. **Café, then hotel.** Accept, and retitle the blue card "Same trick, new place" (minor 3).

## Rubric (CA fun and USP), scored on the script

The rubric is written for a played episode. These scores are what the trailer, as scripted, shows and promises. Nothing was watched or heard, so every row is a script-level reading.

| Item | Score | Evidence |
|---|---|---|
| F1 early hook | 2 | Zainab's clause at 0.0 s names the topic; it is a noun phrase, the tail of a list |
| F2 challenge | 2 | The hotel list with two names and 1.5 s of quiet lets the viewer try; which one was fake is never said (minor 6) |
| F3 agency | 2 | One pick and where it led (shots 4 and 5); the other path is not shown |
| F4 living world | 1 | One person, for 3.3 s. From 3.3 s to the end the picture is cards and text panels; the student on the train and the queue exist only as chips |
| F5 pace | 2 | 74.4 s. From 3.3 s to 34.7 s nothing moves (title card, three text panels, chapter card); the close is 14.15 s |
| F6 tell someone | 2 | "One is already selected for you" and the lesson are both repeatable |
| O1 goal and method shown | 2 | Two steps in the attacker's words (v20a, v20b) and the goal ("someone's signed in as you"); seen from the staff side only, which is what the episode has |
| O2 reasoning visible | 2 | "The stronger signal wins" gives the reason it works, a habit, with no fool in the story |
| O3 transfer | 3 | A cue you can see (a page that wants a work password), its contrast (a tick, nothing else), and the rule |
| O4 tone | 3 | Cost stated flatly, no blame, no threat |
| A1 accuracy (gate) | 3 | Every line traced to the scenario or ink. Not checked: whether a practitioner would quibble that an employer's own Wi-Fi does take work credentials, though not through a web page; that is the episode's wording (`:278`), not the trailer's |
| A2 safe takeaway (gate) | 3 | Pattern level: two generic steps, a two-field form, no tool or set-up detail; the advice is proportionate |
| P1 practice or outcome | 2 | An outcome in the world (the led card) and a fresh item to try (the hotel list); no result of the second half is shown |

Total 29 of 39, no zero, both accuracy items at 3. With the two Majors and minor 7 taken I would expect F5 to stay 2 and O1 to stay 2; the gain is in honesty, which the rubric has no row for.

### Usefulness rows (for `tmp/handover/ac0/CA_RUBRIC_USEFULNESS.md`; not written there by this review)

| Date | Run / review | Episode | Item | Finding | New? | Change (hash or none) | Score before → after |
|---|---|---|---|---|---|---|---|
| 27 Nov | ca20 trailer r3 R2 sell | ca20 | O1 | The attacker's two steps are captioned under the card's "What do you do?" before anyone is named; muted, the caption reads as the answer. Attribution moved to the front (Major 2) | Yes: found by asking how the attacker's view is shown, not by the truth check, which every line passed | none yet (r4 script) | 2 → 2 (now legible) |
| 27 Nov | ca20 trailer r3 R2 sell | ca20 | F4 | One person on screen for 3.3 s of 74.4 s; 31 s run with no movement. The pick recorded as an action is the only cheap gain (minor 7) | Yes: the B/M/m rules pass a film made wholly of text panels | none yet (r4 script) | 1 → 1 |
| 27 Nov | ca20 trailer r3 R2 sell | ca20 | F2 | The list poses "which one?" and never answers; chip `THE PAGE IT OPENS` ties the page to the selected network (minor 6) | Partly: T3's pay-off check points near it | none yet (r4 script) | 2 → 2 |
| 27 Nov | ca20 trailer r3 R2 sell | ca20 | (S3, not a rubric item) | The fixed "The only..." line reads as this episode's claim because the name shares its frame; variant recommended (Major 1) | No: a rules finding; the rubric has no row for an honest promise | none yet (owner question 1) | no score change |

## Not checked

- No frame, take, clip or render exists for this round; nothing was seen or heard. Caption crowding in stage 2, chip size in 16:9, and whether any panel prints "exercise" or "Break Escape" are as open as the script says.
- The engine was read, not run: `CaClose.tsx` for what each stage shows, and round 1's edit list for the seat blocks. No lint was run.
- Scenario lines outside the ones cited, the `_defend` twin, `mission.json`, and the script's "0 of 6 sorted" tally. A grep for `"id": "e20_` returns eight; I did not reconcile the two numbers.
- The claim "the only": the owner's, not checked.
- Earlier review files: not opened, as instructed. A finding here may repeat one of theirs.
- The R2 timing review's ground (beat arithmetic beyond the gates, lint behaviour, take feasibility) is not covered here beyond the gate recomputation.
