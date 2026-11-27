# ca20 trailer script r5: review R4 (sell and truth, delta)

27 Nov 2026. Delta review of `docs/video/scripts/ca20_trailer_script_r5.md` (177a084b4) against `ca20_trailer_script_r4_review_R3_sell.md`, the "R3 dispositions" table in r5, and `docs/video/recipes/ca-trailer-rules.md`. Truth was checked against `scenarios/ca20_remote_and_mobile_working/scenario.json.erb` (bare `:n`) and `ink/zainab_hussain.ink`, reading only the lines r5 cites plus `:242` to `:262`. Nothing was watched or heard; no take or render exists, and `ca.only_pos` is not in the code (`grep` of `tools/video` finds `alsoInside` and `only` handled by the lint, no `only_pos`). The script was not edited.

Counts: **0 Blocker, 1 Major, 5 minor.**

## Verdict

Six of the seven R3 sell findings are closed on the page, and the seventh (Major 1) is closed only if unbuilt code passes its stills. The truth reading is clean: every line still traces. The Major is the one real problem: the script closes R3's Major by a layout that does not exist, and names as its fallback the layout R3 found failing.

## R3 sell findings against r5

| R3 finding | r5 disposition | Check |
|---|---|---|
| Major 1, fixed line reads as a claim about this episode | Taken as layout C (claim under the mark, above the name) | Not closed on evidence: Major 1 below |
| minor 1, split floor | Taken, beat 104 | Closed. 68.110 - 61.251 = 6.86 s on stage 1; 1.91 s after `only` (66.20); 2.21 s to `cta` at 68.41. All figures recompute. The beat 102 and 103 table is a good record |
| minor 2, M16 batch clips | Taken | Closed. Paths, measured 4.752 s and 3.048 s, ceilings 6.36 s and 3.59 s, "ten to voice" |
| minor 3, variant unseen | Not taken, variant dropped | Accepted. Nothing left to probe; layout C needs its own probe (Major 1) |
| minor 4, hook fallback puts hotel first | Caption "Two networks. One name.", no chip | Closed on the order, but the caption has its own faults: minor 2 |
| minor 5, M17 and M18 | Taken | Closed. The re-time section names which shots keep reading time; the framing table has "Text out" (32 px at zoom 2 and 1.125; the `t05` fallback 48 px) |
| minor 6, address bar | Taken into the take spec | Closed. `addr-box` mark, crop or hide, `card-lines` must not contain "tarrowby". I checked the rest of the page item (`:242` to `:262`): heading "Free Wi-Fi sign-in", the two fields, the button "Get online", body "Sign in with your work account to get free Wi-Fi." Nothing else on it names the employer or the hotel. Note the autofill note ("Your password manager did not fill this in") is a tell; S7 allows it on a defend shot, so it only needs to be a choice, not a ban |
| minor 7, one option under `YOUR CHOICES` | Taken as a frame check with `YOUR CALL` as the remedy | Closed as a check; the remedy has a snag: minor 3 |

## Findings

### Major 1. Layout C closes R3's Major on paper, and the stated fallback is the layout R3 found open

R3 Major 1 said a spoken and printed "play the attacker first" sits directly under the episode name and above "Also inside:", so on an episode with `"disableAttacks": true` (`:8`) a viewer reads it as the episode's own claim. r5's answer is layout C: mark, claim, name, "Also inside:", chips. On the page this removes the "Also inside:" join, which was the M13 cause. I accept the reasoning for that cause. Three things keep the Major open.

1. **Nothing has been seen.** `only_pos` is not in the code. r5 says so ("not built yet", "commissioned by CA0 after the current render") and its "Not checked" says layout C's fit is unknown. The closure of a Major cannot rest on an unseen frame.
2. **The fallback is the failing layout.** r5 says the final render "needs the option or takes the fallback", and the fallback is option A, which is today's layout: mark, name, claim, "Also inside:", chips. That is exactly the card R3 judged. The script's sequence (current render first, code after) makes the fallback the likelier outcome for the first full render, and the review and lint will run on A. So the version most likely to be shown to the owner carries the finding.
3. **Layout C may swap the neighbour, not remove it.** The claim now sits directly above the episode name. Three bold lines over a title is the poster-tagline pattern ("The only ... first." over "Working away from the office"). A viewer can read it as the title's strapline. Whether the mark or the name wins the claim depends on spacing and size, which only a still shows.

Fix, in order of preference:

- Make the dependency a gate in the script: the ca20 render does not go to the owner until `only_pos: "top"` has been built and its six stills pass, and option A is not the fallback. If C fails at 1:1, the fallback is a decision for the owner (the variant wording, or no printed `ca.only` and the line kept spoken-only), not a silent return to A.
- State the pass test as a look, not only a fit: at all three aspects the vertical gap between the mark and the claim is clearly smaller than the gap between the claim and the name, and the name is larger than any line of the claim. Add that to "Pass test for layout C".
- If CA0 prefers to keep A as the fallback, say in the script that A carries R3's Major 1, so the next reviewer does not mark it clean.

This is a Major because it is the one finding the owner's own rule S3 (no attacker seat claimed on ca20) bears on, and the trailer's fallback path fails it.

### minor 1. Layout C: the printed line is up 0.2 s before the voice, not 0.45 s

The "Close card" bullet says the `only` lines arrive at the `tag` time "so the printed line is up 0.45 s before the voice starts at 61.45". `tag` is 1.0 s into the close, which is 61.251, so the lead is 0.20 s. The beat-table row and the "Stage 1 ... on by 1.0 s" agree with 0.20 s; only the 0.45 is wrong. It matters a little: the chips and the claim arrive together with the voice almost on top. Either correct the figure or set `only` to arrive with the name at `text` (0.8 s, 61.051), giving 0.40 s. The second reads better for a muted viewer too.

### minor 2. The hook fallback does not name the topic, and "One name" is looser than the list

The caption "Two networks. One name." (23) is fair against `:211` and `:216` ("Haverbridge Lodge Guest" and "Haverbridge Lodge FREE") in spirit, but the two names differ, and the film's own v25 says "carry the hotel's name". Three smaller points:

- T6 asks the hook to be about the topic. The fallback says nothing of Wi-Fi, a password or a page; the viewer sees a list of two names with no chip. The topic is first named by the `open` card at 3.3 s. Cheapest fix: "Two Wi-Fi networks. One name." (29, over the 28-character limit), so use "Two Wi-Fi names. Same hotel." (28), or keep the caption and accept that T6 is met at 3.3 s by the `open` card, saying so.
- The crop to "the two network rows" drops the note "Already selected for you" (`:219`), which is the part that makes the image the episode's own (T9). Say whether the note stays in the fallback crop. If it does, the list is shown with its answer at 0 s and again at 34.7 s.
- The blue card "Same trick, new place" at 31.4 s then points to a place the viewer saw at 0 s. Only matters if the fallback is used; one clause in the fallback paragraph would do.

### minor 3. `YOUR CALL` is an in-game label and doubles the tab

The Takes spec hides the game's "Your call" tags on the led page ("'Your call' tags hidden and borders neutral, as `t03`"), so the phrase is the game's own wording for the choice result. The "Close card" note says of the corner chips "none is an in-game term"; with `YOUR CALL` that is no longer true, and T8 asks for no game furniture. It also sits under the tab `YOUR CHOICES`, so the frame would read "YOUR CHOICES / YOUR CALL" over one option: two labels promising agency over a frame with one button, which is the problem it is meant to fix.

If the frame check fails, a better remedy is to change the one label that over-promises: drop the `YOUR CHOICES` tab from `pick_wifi` (seat `full`, chip only) and keep the chip `THE CAFÉ WI-FI`, or use a plain chip such as `YOU SIGN IN` (11). Either keeps S6's one hard option and says what the shot is. Do not bring the safe option back (agreed). State which remedy and update the "none is an in-game term" sentence.

### minor 4. v26's page and the chip: say what stays on the frame

r5 keeps the address bar out and that closes R3 minor 6. The take spec says only "the card's visible text must not contain tarrowby". It does not list what else the fake page shows that could be read as a tell or as game furniture. On `e20_wifi_page_fake` the item shows the subject "From the Wi-Fi: 'Sign in to get online'" and the autofill note. The note is the episode's own tell and is fine on screen after v26's "It's a fake", but at 9:16 it will compete with the two field labels for the 32 px text budget (M18). Add the note to `card-lines` as allowed, with a line saying which three text items must be readable (heading, "Work email", "Work password") and that the note may be cropped.

### minor 5. The owner's decision was removed from the owner questions

R3 listed the fixed line as owner question 1. r5 moves it to "CA0's call" and says it applies to ca11 and ca17. Rule S4 still says the wording is "pending the owner's form item caonly", and S3's check fails as written on an episode with no seat. The layout is not a wording change, so I do not call it a violation, but the owner now has no line in the ca20 questions that tells them the three no-seat trailers print a "play the attacker first" claim. Add one non-blocking line under "Owner questions": "Close card: ca11, ca17 and ca20 print and speak the fixed line with no attacker seat; placed under the mark (CA0). Veto here." That keeps CA0's call and the owner's veto.

## Truth, line by line (delta)

| Line | Text | Source read | Verdict |
|---|---|---|---|
| hook | "a password typed into the wrong Wi-Fi page" | `ink:62` | Exact clause |
| v21 | "Here's the scammer's trick." | `:116`, `:117`, `:557` | True; "scammer" is the trailer's word |
| v20a, v20b | "Name a network after the café." "Wait for a work password." | `:235`, `:556`, `:117` | True, pattern level |
| v22 | "The stronger signal wins. You sign in." | `:479`, `:483` | True |
| v23 | "It was never the café's. By mid-afternoon, someone's signed in as you." | `:556` | True |
| v25 | "Two networks carry the hotel's name. One is already selected for you." | `:211`, `:216`, `:219` | True |
| v26 | "This page wants your work password. It's a fake." | `:256`, `:257`, `:268` | True |
| v27 | "The café's real page asks for a tick. Nothing else." | `:286`, `:297`, `:308` | True of this café; `:274` allows others an email or room number and the line does not generalise |
| v28 | "No Wi-Fi page needs your work password." | `:278` | Word for word |
| hook fallback | "Two networks. One name." | `:211`, `:216` | Loose: minor 2 |
| `only` | the fixed line | course claim | True of the course; placement decides how it reads: Major 1 |
| header | no attacker seat | `:8` | True |
| S6 | "catches careful people on the road" | `:527` | Exact |
| Q5 | the café list item has no look-alike | `:192` | True |

Arithmetic rechecked: beat 104 = 68.110; close 12.749 s = 73.0 - 60.251; `split` 7.859 = 68.110 - 60.251; 92 beats = 60.251; v25 gate end 41.75 against cut 43.223 leaves 1.47 s; v21, v20a and v20b gates (2.28, 3.42, 2.85 s) and starts match the table. The one wrong figure is the 0.45 s lead (minor 1).

## Rules (delta)

| Rule | Result |
|---|---|
| S2, S5, S6, S7, T1, T2, T3, T4, T5, T7, T8 (text), T9, T11 | Pass, unchanged from R3 |
| S3 | Fails its check as written; met in effect only if layout C passes: Major 1 |
| S4 | Pass |
| T6 | Pass with the hook; fallback meets it only at 3.3 s: minor 2 |
| T8 | Pass; `YOUR CALL` would break it: minor 3 |
| M13 | Pass for option A (probed); layout C unprobed |
| M16, M17, M18 | Pass |
| M10 | 73.0 s, pass |

## Rubric (CA fun and USP), on the script

Script-level reading; nothing watched or heard.

| Item | Score | Evidence |
|---|---|---|
| F1 early hook | 2 | Zainab's clause at 0.0 s names the topic but is the tail of a list. The fallback names no topic (minor 2) |
| F2 challenge | 2 | The two-name list with 1.5 s of quiet lets the viewer try before the page arrives |
| F3 agency | 2 | One pick on screen at beat 33, then where it led; the frame check on one option is in the script |
| F4 living world | 1 | One person for 3.3 s, then cards and panels; trains and queues exist only as chips |
| F5 pace | 2 | 73.0 s; one movement between 3.3 s and 34.7 s; close is 17% |
| F6 tell someone | 2 | "One is already selected for you" and the lesson are repeatable |
| O1 goal and method shown | 2 | Two scammer-side steps and the goal ("someone's signed in as you"), told not played |
| O2 reasoning visible | 2 | "The stronger signal wins": a habit, not a fool |
| O3 transfer | 3 | A cue (a page that wants a work password), its contrast (a tick), the rule |
| O4 tone | 3 | Cost stated flatly; no blame |
| A1 accuracy (gate) | 3 | Every line traced. With layout A the product claim reads as an episode claim; that is scored under Major 1 |
| A2 safe takeaway (gate) | 3 | Pattern level; address bar out; no lure to copy |
| P1 practice or outcome | 2 | An outcome in the world (the led card) and a fresh item (the hotel list) |

Total 29 of 39, no zero, accuracy at 3 on both gates. Unchanged from R3: r5's changes move legibility and honesty, which the rubric has no row for.

### Rubric usefulness

| rubric item | helped? (yes/partly/no) | evidence |
|---|---|---|
| F1 early hook | yes | Scoring the fallback separately showed it names no topic (minor 2) |
| F2 challenge | no | Same reading as R3 |
| F3 agency | partly | Reading the pick frame against "choices that change what happens" led to the `YOUR CALL` doubling (minor 3) |
| F4 living world | no | Same 1; a script round cannot raise it without footage |
| F5 pace | partly | Recomputing the close timings found the 0.45 s versus 0.20 s slip (minor 1) |
| F6 tell someone | no | No finding |
| O1 goal and method shown | partly | "Shown, not stated" is why the claim's placement matters at all (Major 1) |
| O2 reasoning visible | no | No finding |
| O3 transfer | no | No finding |
| O4 tone | no | Nothing to find |
| A1 accuracy | partly | The line-by-line read found no false line; the one honesty problem is a product claim A1's wording does not reach |
| A2 safe takeaway | partly | Prompted the check of what else the fake page shows (minor 4) |
| P1 practice or outcome | no | No finding |

## Not checked

- No take, still or render exists. Layout C, the 1:1 fit, the poster-tagline reading, the `YOUR CALL` frame, the address bar, the autofill note on screen and every M18 size are open.
- `only.mp3` and `cta.mp3` were not listened to.
- Gates were recounted for v21, v20a, v20b only; the rest is the timing review's ground, with lint and take feasibility.
- Scenario lines other than those cited, the `_defend` twin and `mission.json` were not read.
- The ca11 and ca17 scripts, which r5 says share layout C, were not read.
