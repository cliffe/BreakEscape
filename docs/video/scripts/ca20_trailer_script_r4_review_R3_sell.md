# ca20 trailer script r4: review R3 (sell and truth)

27 Nov 2026. Reviewed: `docs/video/scripts/ca20_trailer_script_r4.md` against `docs/video/recipes/ca-trailer-rules.md` (S, T, W and M1 to M18), the findings of `ca20_trailer_script_r3_review_R2_sell.md` and the script's dispositions of them. Truth was checked by reading only the scenario and ink lines the script cites. Nothing was watched or heard; no take or render exists. The script was not edited.

Counts: **0 Blocker, 1 Major (carried from R2, held by owner question 1), 7 minor.**

## Verdict

r4 took everything R2 asked for that was in the script's gift. The scammer is named before the two imperative lines, the blue card says the place has changed, the pick is an action, the chip ties the page to the list, and v30's doubled caption is gone. Every narrator line still traces to the episode.

One thing is open, and it is the owner's: the "The only..." line on an episode with no attacker to play. M13 moved the line off stage 2 and onto stage 1, printed, between the episode name and "Also inside:". That placement does not close R2's Major 1. It removes one cause and adds another (see Major 1). The script is ready for voicing of everything except v29 once the owner answers question 1.

## The batch clips are now voiced

Measured with `ffprobe` in `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/`: `only.mp3` 4.752 s, `cta.mp3` 3.048 s.

- `only.mp3` is inside v29's 6.36 s ceiling. From 61.45 it ends at 66.20.
- `cta.mp3` is inside v30's 3.10 s window by 0.05 s. From 68.41 it ends at 71.46, leaving 1.54 s to the end at 73.0.
- The script's forecasts ("near 4.5 s", "2.79 to 2.96 s") can be replaced by these figures (minor 2).
- No clip of the "From the only..." variant exists. If the owner picks it, it is one more line to voice.

## Findings

### Major 1 (carried). The fixed line still reads as a claim about this episode, and stage 1 is where it reads worst

R2 gave three causes: the claim was spoken with the episode name on the frame, the first half was told in the imperative with nobody named, and the middle card said "Now it's your turn". r4 fixed the second and third. The first is unchanged, and the M13 layout adds a new one.

Stage 1 as `CaClose.tsx:124` to `:129` draws it, top to bottom:

```
HACKTIVITY CYBER AWARE
Working away from the office
The only security awareness
training where you play
the attacker first.
Also inside:
[Screens read on trains] [Calls overheard in queues] [Lost work devices]
```

The claim sits directly under the episode name and directly above "Also inside:". "Also" needs something to be in addition to, and the nearest thing is the line above it. A cold reader takes the card as: this episode, where you play the attacker first, and also inside it, these three. In r3 the chips and the claim were on different stages; now the card's own layout joins them.

The film before it gives that reading something to hold on to. The first half opens with two imperative lines ("Name a network after the café." "Wait for a work password."), which S2 requires, and the claim ends on the word "first". A viewer can fairly map "play the attacker first" onto those lines.

What works against the misreading: v1 has already called the course "security awareness training", so the noun phrase points at the course, and v21 has named the scammer as someone else. I think that is not enough for a muted viewer who reads the card for 6.9 s.

On the rules: the default passes S4 as written and fails S3's check as written ("for each 'attacker' claim in VO... the scenario has an attack the learner builds and sends"; `scenario.json.erb:8` is `"disableAttacks": true`). The variant passes S3 in effect and fails S4's literal check ("starts 'The only'"). The two rules cannot both be met word for word on this episode, which is why it is an owner question.

Both layouts, judged:

| | Default: fixed line | Variant: "From the only..." |
|---|---|---|
| Card reads | Name, then a sentence that can stand as a statement about the name | Name, then a phrase that grammatically places the name inside the course |
| "Also inside:" | Follows the claim, joins it to the episode | Follows a line about the course; the three topics are in the episode and so in the course, so either reading is true |
| Voice | `only.mp3` exists, 4.752 s, shared by the batch | One new clip, 12 words, gate 6.84 s; shared by ca11, ca17 and ca20 |
| Length | 73.0 s | 73.65 s on the gate; less once measured |
| Rules | S4 pass; S3 check fails as written | S3 met; S4 literal check fails, needs one owner yes for three episodes |
| Caption lines | 27, 23, 19 (probed in stills, all aspects) | 22, 24, 28 (not probed; minor 3) |
| Risk | A buyer or learner expects an attacker seat in ca20 and finds none | The batch has two closing lines; a viewer of several trailers hears both |

The variant's arithmetic in owner question 1 is right: 12 words, rate read 6.84 s, 61.45 to 68.29; split on beat 105 at 68.765 s (0.47 s clear); v30 at 69.07; close 13.40 s; length 73.65 s; `split` 8.514.

There is a third layout the script does not offer, which keeps the fixed words and the existing clip: draw `ca.only` directly under the wordmark and above the episode name, so the card reads brand, claim, name, "Also inside:", chips. The claim then attaches to the mark and "Also inside:" attaches to the name. Cost: a `CaClose` change (an option, so other edits render unchanged), a new probe at three aspects, and a call on whether the whole batch takes it. I have not checked that it fits at 1:1.

I do not decide between them. If the default stays, this finding stays a Major that the owner has accepted, and the script should say so in one line under S3.

**Proposed wording for owner question 1** (replacing the current paragraph; the card sketch above goes with it on the form):

> **1. The closing claim on an episode with no attacker seat.** ca20, like ca11 and ca17, has no attacker to play. The batch's closing line says "you play the attacker first". On the close card it is printed under the episode's name and above "Also inside:", and spoken at the same time. Pick one:
>
> **A. Keep the fixed line.** "The only security awareness training where you play the attacker first." Already voiced (4.752 s), same as every other trailer, 73.0 s. Risk: on this card it can be read as "in this episode you play the attacker", which is not true of ca20.
>
> **B. "From the only security awareness training where you play the attacker first."** One extra word makes the episode a part of the course. One new clip, shared by ca11, ca17 and ca20; 73.65 s at most. It no longer starts with "The only", so rule S4's wording check needs your yes for these three.
>
> **C. Keep the fixed line, move it on the card.** Same words and clip as A, drawn under the Hacktivity Cyber Aware mark and above the episode name, so it reads as a line about the course. Needs a small change to the close card and a fresh set of stills.
>
> Whatever you pick applies to ca11 and ca17 as well.

### minor 1. The split must not move earlier, or the chips lose their reading time

Two dispositions pull against each other. Sell minor 5 is marked closed because "stage 1 holds 6.9 s for 22 words". Timing m2 lets the split move to "the first beat that is 0.3 s or more after v29 ends". With `only.mp3` at 4.752 s, v29 ends at 66.20 and that rule puts the split on beat 102 (66.80 s). Stage 1 is then 5.55 s, and the chips get 0.6 s after the voice stops. A muted viewer has 24 words (the script's 22 leaves out "Also inside:") in 5.55 s, 4.3 a second, which is R2's minor 5 back again.

Fix: state a floor. The split stays on beat 104 (68.110 s) in the default and no earlier than beat 104 in the variant. That leaves 1.9 s of quiet on the chips after v29, v30 from 68.41 to 71.46, and the end at 73.0 with a 1.54 s tail. M17 keeps reading time for cards that carry text, so this is inside the rules. No line changes: v29 11 words, gate 6.27 s; v30 3 words, 3.10 s window.

### minor 2. M16: cite the batch clips, and use the measured lengths

The VO table lists v29 and v30 as "to voice" under per-episode ids. M16 wants the batch paths cited (`~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3` and `cta.mp3`), each with its ceiling and fallback. Replace the two states with "voiced" and the measured 4.752 s and 3.048 s, drop "will probably measure near 4.5 s", and change "twelve to voice" to ten (eleven with the variant). `cta.mp3` clears its 3.10 s window by 0.05 s; the script's fallback (the end moves later, 1.49 s in hand) covers a re-roll. If the variant is picked, name its clip so it cannot be mistaken for the fixed one, for example `from_only.mp3`, ceiling 6.84 s.

### minor 3. The variant's card has not been seen

The stage 1 stills were made with the fixed line (27, 23, 19). The variant's third line is 28 characters, the limit, and the block is sized to the widest line (`CaClose.tsx:104`), so at 1:1 the whole block, chips included, may drop a size. Render one stage 1 still per aspect with the variant strings before the owner is asked to choose, so both options on the form have a picture.

Text unchanged: "From the only security" (22) / "awareness training where" (24) / "you play the attacker first." (28). 12 words, gate 6.84 s.

### minor 4. The hook fallback puts the hotel before the café

If Zainab's fragment fails, the film opens on the hotel list with "Two networks. One hotel." The first half then says "café" three times, and the blue card at 31 s announces "Same trick, new place" for a place the viewer saw at 0 s. It also spends the episode's own image (T9) before the title.

Replacement caption if the fallback is used: **"Two networks. One name."** (23), no `THE HOTEL WI-FI` chip on the hook, list cropped to the two rows. Not voiced; no gate. The list still appears twice, which then works as a bookend, and no place is named until the blue card.

### minor 5. Rules M17 and M18 are not reflected

Both were added on 27 Nov and are the timing review's ground; noted here so it is not lost.

- M17 asks for a re-time after voicing, each voiced shot cut to the fewest whole beats. The script says "Cuts 1 to 10 do not move" and, for `list`, "do not pull the cut in when the clip measures short". The `list` hold is a reading hold and M17 exempts it. The script should say which other shots give beats back, or state that none do and why.
- M18 asks the framing table to state the output size of the game text that carries the point (32 px or more). The table gives zooms only. The hotel list's two network names and the "Already selected for you" note are the text that matters.

No line to replace; no gate.

### minor 6. Chip `THE PAGE IT OPENS` and the page's address bar

The chip says the sign-in page belongs to the selected hotel network. In the episode they are separate items: `e20_wifi_page_fake` (`:242`) has the subject "From the Wi-Fi: 'Sign in to get online'" and the address `http://tarrowby-wifi.example/login` (`:248`); nothing ties it to Haverbridge Lodge. The link the chip draws is the episode's own pattern (`:237`, "the sign-in page it opens is the next step of the trap"), so the chip is fair. Frame-check the take: if the address bar is readable, a viewer sees a Tarrowby address on what the chip calls the hotel network's page. Either crop above the bar or leave it and accept it as one more sign the page is wrong. Say which in the take notes.

Chip unchanged, 17 characters. v26 unchanged: 9 words, 1 stop, gate 5.13 s.

### minor 7. One option under a tab that says `YOUR CHOICES`

The pick shot shows the situation, "What do you do?", and a single option, held unpicked for 2.6 s. S6 is met and R2 asked for the action. On the frame it may read as a form with one button, under a tab promising choices. Look at `frame:c4-unpicked` when `t08` exists. If it reads that way, the cheapest remedy is the chip: `YOUR CALL` (9) in place of `THE CAFÉ WI-FI` on `pick_wifi` only. Do not bring the safe option back.

v22 unchanged: "The stronger signal wins. You sign in.", 7 words, 1 stop, gate 3.99 s.

## R2 sell findings against r4

| R2 finding | r4 disposition | Check |
|---|---|---|
| Major 1, v29 reads as this episode's claim | Open, owner question 1 | Still open. The M13 placement changes the cause, not the result: Major 1 above |
| Major 2, scammer's lines unattributed under "What do you do?" | Fixed | Confirmed. v21 at 9.37, v20a at 11.98, v20b at 15.73; gates 2.28, 3.42, 2.85 s; slack 0.33, 0.33, 0.41 s |
| minor 1, seat tabs | Taken | Confirmed in Cards: none on topic, `YOUR CHOICES` on pick and led |
| minor 2, hotspot or network | Taken | Confirmed: "network" in v20a, its reserve, and the joined line |
| minor 3, blue card | Taken | "Same trick, new place" (21). v27 goes back to the café; the chip `THE CAFÉ'S OWN PAGE` carries that and it reads as the contrast to the fake |
| minor 4, v30 caption repeats the plate | Taken | Confirmed, `onCard: "hide"`, `.srt` kept |
| minor 5, stage 1 reading time | "Closed by the M13 layout" | Closed only while the split stays on beat 104: minor 1 |
| minor 6, page not tied to the list | Taken | Confirmed; one frame check added: minor 6 |
| minor 7, pick as an action | Taken | Confirmed: 3.0 s unpicked in the take, pick on beat 33 (21.61 s) |
| minor 8, three statements | Taken | Confirmed in owner question 5, the close notes and Sources |

## Truth, line by line

Bare `:n` is `scenarios/ca20_remote_and_mobile_working/scenario.json.erb`. Each cited line was read.

| Line | Text | Source read | Verdict |
|---|---|---|---|
| hook | "...a password typed into the wrong Wi-Fi page." | `ink/zainab_hussain.ink:62` | Exact clause. "exercise" is on `:60`, outside the window |
| v21 | "Here's the scammer's trick." | `:116`, `:117`, `:557` ("attackers") | True; "scammer" is the trailer's word, as the script says |
| v20a | "Name a network after the café." | `:235`, `:556` ("named to look like it") | True |
| v20b | "Wait for a work password." | `:556`, `:117` | True |
| v22 | "The stronger signal wins. You sign in." | `:479`, `:483` | True |
| v23 | "It was never the café's. By mid-afternoon, someone's signed in as you." | `:556` | True, no stronger than the card |
| v6n | "Next, spot the fake." | `ink:63`, `:268` | True |
| v25 | "Two networks carry the hotel's name. One is already selected for you." | `:211`, `:216`, `:219` | True |
| v26 | "This page wants your work password. It's a fake." | `:256`, `:257`, `:268` | True |
| v27 | "The café's real page asks for a tick. Nothing else." | `:286`, `:297`, `:308` | True of this café; `:274` allows others an email or room number and the line does not generalise |
| v28 | "No Wi-Fi page needs your work password." | `:278`, also in `:274` | Word for word |
| v29 | the fixed line | course claim | True of the course; on this card it can be read as the episode's: Major 1 |
| v30 | "Learn on Hacktivity.co.uk." | W3 | Exact |
| chips | trains, queues, lost devices | `:428`, `:438`, `:560`; `:445`, `:564`; `:496`, `:314`, `:342` | All in the episode |
| chip | `THE PAGE IT OPENS` | `:237`, `:242` to `:257` | Fair at pattern level: minor 6 |
| header | no attacker seat | `:8` `"disableAttacks": true` | True |
| S6 note | "catches careful people on the road" | `:527` | Exact |
| Q6 | the café list item has no look-alike | `:192` | True ("BeanBarrow Guest" and "The Daily Grind") |
| Episode changes | "authorised exercise", "Tarrowby exercise" | `:5`, `:409`, `:520`, `ink:60` | Present as quoted; none is in a used window |

## Rules

| Rule | Result | Note |
|---|---|---|
| S1 | Pass | Narrator over every selling beat; no bullet card |
| S2 | Pass | Two imperative clips from the scammer's side. No audit, authorised, test, scope or exercise wording in VO, cards, chips, tabs or captions |
| S3 | Fails its check as written under the default; met with the variant | Major 1 |
| S4 | Pass under the default; literal check fails with the variant | Owner question 1 |
| S5 | Pass | 22, 25, 17; sourced; none is the lesson; not voiced; stacked in 9:16 |
| S6 | Pass | One hard option, reason given; minor 7 is a frame check |
| S7 | Pass | Trick, tell and lesson said; no score, tally or debrief |
| T1 | Pass | v21, v20a, v20b say who does what; the cost arrives in v23 |
| T2 | Pass | v28, once, the episode's words |
| T3 | Pass | Thread at the top; each row says how it serves it |
| T4 | Pass | Look-alike café network, then look-alike hotel network; the card says so |
| T5 | Pass | One pick, then its consequence |
| T6 | Pass | Hook names the topic; fallback: minor 4 |
| T7 | Pass | No cast line at the end |
| T8 | Pass | No game furniture in VO, cards or chips |
| T9 | Pass on the check | The image is named; it arrives at 34.7 s |
| T10 | Not applicable | |
| T11 | Pass, with Major 1 | Table above |
| W1, W3, W6, W7 | Pass | CTA exact, on the plate and as the last words |
| W4 | Pass | v1 reuses the 5.112 s clip |
| M3, M5 | Pass on the lines I recounted | v21, v20a, v20b, v29, the variant and its captions |
| M10 | Pass | 73.0 s, 73.65 s with the variant |
| M13 | Pass | Explicit timing, wordmark, 1:1 `mark_y`, `only` on stage 1, cues hidden; variant not probed (minor 3) |
| M16 | Not met | minor 2 |
| M17, M18 | Not addressed | minor 5 |
| M1, M2, M11, W2 | Not checkable | No frame exists |

No audit or authorised-test framing appears anywhere in the trailer's own text. The CTA is "Learn on Hacktivity.co.uk".

## The other owner questions

2. **Hook fallback.** Agree to a fallback, with the caption changed as in minor 4.
3. **Right-hand tab.** `SPOT THE FAKE` suits an episode with no attacker seat.
4. **Lesson's speaker.** Narrator and card.
5. **Chips.** The three are sourced and none repeats the lesson. They need the reading time in minor 1.
6. **Café, then hotel.** Accept. `:192` confirms the café list has no look-alike to film.

## Rubric (CA fun and USP), scored on the script

The rubric is written for a played episode. These are script-level readings of what the trailer shows and promises; nothing was watched or heard.

| Item | Score | Evidence |
|---|---|---|
| F1 early hook | 2 | Zainab's clause at 0.0 s names the topic, but it is the tail of a list and may sound cut; the script's cold-listen check covers it |
| F2 challenge | 2 | The hotel list with two names and 1.5 s of quiet lets the viewer try; the next chip implies the answer |
| F3 agency | 2 | One pick, made on screen on beat 33, then where it led; the safe path is not shown |
| F4 living world | 1 | One person for 3.3 s. From 3.3 s on, cards and text panels; the train and the queue exist only as chips |
| F5 pace | 2 | 73.0 s. The pick is the one movement between 3.3 s and 34.7 s; the close is 12.7 s, 17% of the film |
| F6 tell someone | 2 | "One is already selected for you" and the lesson are repeatable |
| O1 goal and method shown | 2 | Two steps in the scammer's words, now attributed first, and the goal ("someone's signed in as you"); told, not played, which is all the episode has |
| O2 reasoning visible | 2 | "The stronger signal wins": a habit, not a fool |
| O3 transfer | 3 | A cue you can see (a page that wants a work password), its contrast (a tick), and the rule |
| O4 tone | 3 | Cost stated flatly; no blame, no threat |
| A1 accuracy (gate) | 3 | Every line traced. Under the default close the card can be read as promising an attacker seat ca20 lacks; that is a claim about the product, scored under Major 1, not here |
| A2 safe takeaway (gate) | 3 | Pattern level: two generic steps and a two-field form; no tool or set-up detail; proportionate advice |
| P1 practice or outcome | 2 | An outcome in the world (the led card) and a fresh item to try (the hotel list); no result of the second half shown |

Total 29 of 39, no zero, both accuracy items at 3. Unchanged from R2: r4's gains are in honesty and legibility, which the rubric has no row for.

### Rubric usefulness

| rubric item | helped? (yes/partly/no) | evidence |
|---|---|---|
| F1 early hook | partly | Pointed at the fallback hook, which led to minor 4 (hotel shown before the café); T6 would have passed it |
| F2 challenge | partly | Asking whether the viewer can try the list led to checking how the page is tied to it (minor 6) |
| F3 agency | yes | "Choices that change what happens" against a frame with one option under `YOUR CHOICES` gave minor 7; S6 passes that frame |
| F4 living world | no | Same 1 as R2; nothing in a script round can raise it without new footage |
| F5 pace | partly | Made me measure the close against the voiced clips, which exposed the split conflict (minor 1) |
| F6 tell someone | no | No finding; a guess at script stage |
| O1 goal and method shown | yes | "Shown, not stated" is the test that separates a told trick from a played one, the heart of owner question 1 |
| O2 reasoning visible | no | Confirmed v22; no finding |
| O3 transfer | no | Confirmed the cue, contrast and rule; no finding |
| O4 tone | no | Nothing to find |
| A1 accuracy | partly | Prompted the line-by-line read, all true; the one honesty problem (Major 1) is a promise about the product, which A1's wording does not reach |
| A2 safe takeaway | no | Pattern level throughout; S2's note already covers it |
| P1 practice or outcome | no | Same reading as R2; no finding |

## Not checked

- No frame, take or render exists. Caption placement over the topic card, the address bar on the sign-in page, the single-option frame and the text sizes M18 asks for are all open until `t08` and `t09` are recorded.
- The variant's close card (minor 3) and option C's layout were not rendered.
- `only.mp3` and `cta.mp3` were measured for length, not listened to.
- Gates were recounted for v21, v20a, v20b, v29, v30 and the variant only; the rest is the timing review's ground, as are lint behaviour and take feasibility.
- Scenario lines other than those cited, the `_defend` twin and `mission.json` were not read.
- The claim "the only" itself is the owner's and was not checked.
