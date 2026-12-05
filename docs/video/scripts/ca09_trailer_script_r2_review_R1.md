# ca09 trailer script r2, review R1 (sell and truth)

Reviewed: `docs/video/scripts/ca09_trailer_script_r2.md` (74.86 s), with the handover `tmp/handover/ca0/script_ca09_HANDOVER.md` and the checklist `docs/video/recipes/ca-trailer-rules.md`.

Scenario checked: `scenarios/ca09_passwords/scenario.json.erb` at HEAD (last touched 8d3acabe9, a music change). I opened only the cited ranges: `:1`–`:8`, `:225`–`:300`, `:318`–`:377`, `:415`–`:425`, `:470`–`:620`, `:650`–`:740`, `:1098`–`:1130`. Inks: `scenarios/ca09_passwords/ink/nilesh_solanki.ink` `:30`–`:60`, defend `:15`–`:35`. Take script `tools/video/takes/ca09/t04_defend_list.mjs`, crop clamp `tools/video/remotion/src/timeline.js:83`–`:89`, class names in `inbox-triage-minigame.js:255`, `:720`. Frames viewed: the handover's `flip_50.8.png`, `t04_18.2.png` and `t04b_18.5.png`. No SecGen file or exploit guide was opened.

## Verdict

This is a strong draft, and the sell works. The host's own hook ("guessed, reused or handed over") sets up exactly what the first half pays off: the guesses fail, the reused password lands. The attacker half is in the attacker's words, the lesson is the episode's own, and every narrator claim checks out. The 02:40 reading is right, and t06 is the correct fix for the t04 card.

Two Majors, both about framing that can't be done as written. In 9:16, 1:1 and 16:9 at zoom 2, no crop of the card keeps the verdict buttons out, so n5 would play over "Deny and report: Block it and tell security someone has my password." And no allowed 9:16 crop of t04b keeps "0 of 8 sorted" out. One change to the new t06/t06b take fixes both.

## Major

### M1. The card shot can't crop out the verdict buttons in 9:16, 1:1, or 16:9 at zoom 2 (M9, S6)

`visibleRect` clamps the window inside the source frame (`timeline.js:87`), so a window can't start above y 0.

- **16:9 zoom 2** is a 960 × 540 window, so its bottom edge is at least y 540. The buttons sit at y 368–495 on t04 (frame `t04_18.2.png`). The script's "bottom edge ≤ 365 at zoom 2" can't happen.
- **9:16 1.125** is 540 × 960 (M14), so its bottom edge is at least y 960. On the narrow layout the buttons run y 446–775 (`t04b_18.5.png`). "Window bottom ≤ 440" can't happen, and at 1.6875 (360 × 640) it can't either.
- **1:1 zoom 2** on t06b is 540 × 540, so its bottom edge is at least y 540. The buttons are in.

n5 runs over this shot, so the cut breaks M9 (no narrator while verdict buttons are on screen). The "Deny and report" hint also reads as n5's own words, which turns the shot into a list where the answer is obvious (S6). Only 16:9 zoom 3 (y 0–360) clears the buttons. That window still shows the tab row ("2 Sort … 4 Result") at y 52–88.

Fix (preferred): have t06 and t06b hide the buttons with `visibility`, so nothing reflows. In setup, after `DEFEND_HIDE_CSS`, add `.triage-client .tri-verdicts { visibility: hidden !important; }`. After card-open, add an assert that throws if any `.tri-verdict` is visible. The game still draws everything that shows; this is the same kind of take set-up as the team-tally hide. Then reframe:

| Aspect | Take | Scale | Source window | Card text |
|---|---|---|---|---|
| 16:9 | t06 | 3 | x 712–1352, y 130–490 (card 838–1226 × 145–345; count x < 616 and tabs y < 90 are outside) | about 48 px |
| 9:16 | t06b | 1.125 | x 820–1360, y 120–1080 (card x 953–1195; the count, x < 816, and the tabs, y < 119, are outside) | about 32 px |
| 1:1 | t06b | 2 | x 820–1360, y 120–660 | about 32 px |

Confirm each on a still of the real take. Fallback if CSS is ruled out: 16:9 zoom 3 at y 0–360 (tabs in frame), 1:1 zoom 3 at x 894–1254, y 82–442 (tight: tab bottoms in), and 9:16 frames on the list with an M15 inset of the card rectangle (x 953–1195, y 165–425) at scale 2, labelled "02:40 SIGN-IN" [13].

### M2. In 9:16 the list and rows shots show "0 of 8 sorted" (S7)

On t04b the count sits at x 712–815, y 127–143. That is directly above the list column, so an x crop can't drop it while keeping the list. At 1.125 the window's top edge is at most y 120 (1080 − 960), so the count is always in frame. The script's own note ("count at y 127–143 must be above the window") can't be met. 16:9 (window from y 130) and 1:1 (from y 144) are fine.

Fix (preferred, same retake as M1): t06 and t06b also hide the count, `.triage-client .tri-progress { visibility: hidden !important; }`, and record both the list hold and a rows hover. Then all three defend shots (list, card, rows) come from t06/t06b, and t04/t04b leave this cut. Action order for t06, which a card can't be closed out of:

1. list up, held at least 3.0 s, with the pointer parked off the panel;
2. hover the five Question rows as t04 does (about 4.5 s), with no card open;
3. move to the 02:40 row (m3) and dwell 1.5 s;
4. click it and hold the card at least 7.5 s.

Fallback: 9:16 list and rows at 1.6875 on t04b, window x 705–1065, y 144–784. The row text is then about 27 px, under M18's 32, so list it as an M18 exception or add an inset.

## minor

### m1. The red card says "You guess Colin's password", but the guesses fail (T11), and its title doubles t2's caption

Every guess in `build` shows "did not work". What opens the account is the reused password (`:530`–`:536`), so the card's claim is untrue of the payoff. It also sits under t2's caption, "Get into Colin's work account.", so two different texts are on screen at once.

Fix: the red card becomes "Get into Colin's" [16] / "work account." [13], and t2 gets `onCard: "hide"` (M5 allows this when the card shows the exact words). S2 still has two attacker imperatives (t2, v4). Truth: target `colin` (`:503`), `landsOn: "work"` (`:534`).

### m2. 6.6 s with no voice across `flip` and `blue_card`, and the turn to your side is never said

v6 ends at 36.18 and v9 starts at 42.77. Each shot is under 4 s, so S1's check passes by the letter. But the seat change, the moment the USP turns, is told only by a 2.64 s panel of small text and a card. The link to reuse ("You watched a reused password open a colleague's account", `:586`) is the only T4 bridge, and nobody reads that sentence plus the push card in 2.64 s.

Fix: new narrator line **f1 "Now it's your reused password."** That's 5 words with no stops: 2.85 s at the rate read, 2.48 s at the stops read. Cue it at 37.50 across the flip join, ending 40.35, with 2.42 s before v9. Caption: "Now it's your" [13] / "reused password." [16]. Truth: `:588` ("Someone has a password of yours, from a breach of a site you forgot you used"). It doesn't name what the panel shows, so T8 holds. Reserve f1r: "Now it's yours." (3 words, 1.71 s). This is a fourth new TTS line. If the owner would rather keep the beat silent as a breath, record that as a ruling.

### m3. v9 "Did you start this sign-in?" plays over two sign-in rows, and the top one (08:12) is the one you did start

A viewer can't tell which row "this" means. The visible top row is the genuine prompt (`e9_push_own`, Leeds, your own phone, `:245`–`:262`).

Fix: cut `list` from t06 (M2) so the pointer arrives on the 02:40 row as v9 says "this", and the click follows on the cut into `card`. No new line is needed.

### m4. The t06 spec says "click row 2", but t04 has no row index to change

t04 opens the prompt with `mouseClick(page, '.mail-row', /Sign-in prompt/i, …)` (`t04_defend_list.mjs`, "(b)"). That regex matches the first row, the 08:12 prompt, which is the error r2 exists to fix. "Copy t04's with the row index changed" would reproduce it.

Fix: match the row by its time, `mouseClick(page, '.mail-row', /02:40/, …)`. Before `mark('card-open')`, throw unless the card text has "02:40", "outside the UK" and "Windows PC". After the click, park the pointer on the list column (x < 815 on t06) and assert that it is there. Also drop t04's 8 s hold and the verb hovers from the copy.

### m5. n5's citation points at the wrong line

dink `:25` is about IT asking for a number ("Whoever asks is holding your password"), not about a prompt you didn't start. The line n5 rests on is scn `:280`: "A sign-in prompt at 02:40 … means someone has your password". Fix: cite `:280` and `:588` in the truth check and drop dink `:25`.

## nits

- **n1. n5 is not a second lesson (T2, judged as the handover asked).** "A prompt you didn't start means someone has your password." gives a cue and what it means, with no action, and it follows v6 as the other end of the same reuse (more plainly so with m2's f1). The one action in the cut is v10. Don't add "Deny it" to n5: that would be a second, different action and would fail T2. The episode's "Deny anything you didn't start" (ink `:46`) is better left to the episode.
- **n2.** v3 "His own posts hand you the guesses." The founding year comes from the company's About page (`:737`), not his posts. v4 names it as "the company's founding year", so the pair is accurate as a whole. No change.
- **n3. The hook passes T6.** "Most passwords aren't cracked. They're guessed, reused or handed over." (ink `:52`, and the same idea at `:600`) is the topic. "Guessed" and "reused" are paid off by `build` and `lands`; "handed over" belongs to the "Fake IT messages" chip. The masked "Welcome to the Tarrowby exercise." ends at take 11.75, before the in point at 12.10, so "exercise" is never heard (S2).
- **n4.** The t02 panel has a step tab row ("… 4 Your phone 5 Defend 6 Debrief") above "Now it's your phone." (`flip_50.8.png`). It's a tab label, not a debrief page, so S7 holds. Keep the flip window's top below the tab row, as y 160 appears to.
- **n5.** In t06b, 9:16 wraps the account as "you@tarrowby.exa / mple" (as in `t04b_18.5.png`). That's acceptable: it isn't the point of the shot.
- **n6. T7 passes, by implication.** Chidi asks "Owt I should flag?" about a password on a sticky note (`:1109`). v10's "kept in a manager" is the episode's own answer: Nilesh "set him up with a password manager" (`:620`), and "Never leave a password on a note" (`:608`). The rows shot's hovered "A password on a sti…" row helps it land.

## Checks that pass

| Check | Result | Evidence |
|---|---|---|
| 02:40 against 08:12 | **Right** | 02:40 is `e9_push_unstarted`, "Unknown location, outside the UK", "Windows PC", `isPhish: true`, flag `unrequested_mfa_push` (`:264`–`:285`). 08:12 is `e9_push_own`, "Leeds, UK", "your own phone", `isPhish: false` (`:245`–`:262`). The flip item `fa_push_flood` carries the same location and device, with "at 02:40" in its note (`:558`–`:566`). The t04 frame shows Time 08:12 and Leeds, so the handover was right to retire it for T4. |
| hook | true | ink `:52`, word for word |
| t1 | true | `:616` "a password reused somewhere else is a work account for free"; ink `:37` "a reused one is a free way in" |
| t2, red card (after m1) | true | target `colin` (`:503`), `landsOn: "work"` (`:534`) |
| v3, v4 | true | posts `post_mather_team`, `post_mather_pet` (`:656`–`:683`); slots team/pet/year and templates `{team}1994`, `{pet}!`, `Tarrowby{year}` (`:510`–`:528`); 1994 (`:737`) |
| v5, v6 | true | forum (`:698`–`:704`); `reuseStep` "RiverReach Angling", note "One breach of a small site opened the work account." (`:530`–`:536`) |
| v9 | true | card heading "Are you trying to sign in?" (`:269`) |
| n5 | true | `:280`, `:588` (m5 fixes the citation) |
| v10 lesson | true | ink `:45`; `:600` "A different password for every account, kept in a manager"; `:595` |
| Chidi | true | `:1109`, bark word for word |
| T2 | pass | one lesson (v10); n5 is a cue, see n1 |
| T3 | pass | every beat serves reuse; the fake IT text is left to the chip |
| T4 | pass | first-half trick: the reused password opens the work account. Defend-half item: the 02:40 prompt, which the game presents as the other end of a reused password (`:586`–`:588`). m2 makes the link heard. |
| T6, T7 | pass | n3, n6 |
| T9 | pass, as argued | the guess list (topic, build, lands, 18.5 s) is the episode's own image, and its rows turning to "did not work" and then red are the picture; Friendface 3.96 s |
| S2 | pass | attacker imperatives t2, v4, plus v3's "hand you". No audit, authoris, booked, test, scope, red team, pen test, exercise, engagement or assessment in trailer text. The only hits in the script (lines 130, 159) are in the "never show" hazard notes. |
| S3 | pass | the episode has a real attack seat (`attack`, `guess`, `:495`–`:547`) |
| S4, W3, W4 | pass | one `only` line, the batch clip; CTA exact; v1 shared |
| S5 chips | pass | "Passkeys beat passwords" (`:420`, `:604`, `:612`), "Fake IT messages" (`:287`–`:319`, `:571`–`:574`), "Three random words" (`:336`, `:346`); all ≤ 28 characters, none repeats v10 |
| S7 | pass once M1 and M2 are fixed | no score, grade or debrief page; the count is the only tally |
| Banned words | pass | no "Break Escape", "red team", "authorised exercise" or "and that's the point" in VO, captions, cards, chips or tabs |
| Real cases | pass | none named. "Three random words" is a generic tip; the NCSC and Have I Been Pwned (`:595`) are not used. |
| UK English, W1 | pass | no -ize, "color" or "cybersecurity". "Owt" is Chidi's Yorkshire, in the cast line. |
| T11 absolutes | pass | no "never" or "always" in VO |

## t06 and t06b spec

The entry state is right. It matches t04 (`t04_defend_list.mjs` line 3, with the same `--set` pair and sprite), and `makeSetup(false)` and `makeSetup(true)` give the wide and narrow panels. What needs changing is in M1 (hide the buttons, reframe), M2 (hide the count, record list plus rows plus card in one take), m3 (pointer onto 02:40 during the list hold) and m4 (match by time, assert the card). With those changes, one new take pair replaces t04/t04b in this cut, and the take count stays at two.

## CA rubric (0 to 3, scored on what the trailer shows a viewer)

| Item | Score | Evidence |
|---|---|---|
| A1 correct | 3 | every narrator line matches its scenario or ink line (table above); the 02:40 reading is right |
| A2 safe takeaway | 3 | guesses are made up and stay at pattern level (team + year, pet + "!", company + year); the advice is the episode's proportionate one |
| F1 hook | 2 | on topic in the host's own words at 0.2 s, but it's a portrait over a masked bar; the first attack picture comes at 10.9 s |
| F2 challenge | n/a | not visible in a trailer |
| F3 agency | 1 | no player choice is shown; the guesser runs and the viewer watches |
| F4 world | 2 | Nilesh and Chidi ("Owt I should flag?", the sticky note); the other shots are panels |
| F5 pace | 2 | panels change every 4 to 7 s; 6.6 s with no voice at the flip (m2) |
| F6 want to play | 2 | the reuse row turning red after three failed guesses is a real payoff moment |
| O1 attacker goal and method | 3 | goal (t2), then three steps: read his posts (v3), build guesses (v4), try the breached password (v5, v6) |
| O2 attacker reasoning | 3 | the weakness is reuse from "a small hobby site" (`:703`), ordinary and not blamed (`noBlameLine`, `:594`) |
| O3 transfer | 2 | the action is concrete (v10), but the defend cue (the 02:40 prompt) gets no action in the cut, by design (n1) |
| O4 tone | 3 | "a free way in" is curious, not frightening; no blame of Colin or Chidi |
| P1 see it play out | 2 | the attack lands on screen, then the same password's prompts reach your phone; no practice outcome is shown |

Total 28 of 36 on the 12 items scored (F2 not scored), with no zero. Accuracy 3, fun 1.8, USP 2.75. The USP is the strongest side. Fun is held back because the source is mostly panels, which no script change can fix.

Rubric usefulness: none of the findings came from the rubric. M1 and M2 came from the M and S checks, and O3 confirmed n1's call rather than finding anything new.

## Not checked

The v1 cue against the hook's L-cut tail, the 0.14 s of headroom, beat-grid placement, M18 row text on the guess list, the Chidi bubble size, and the close-card layout. Those belong to R2 (silent viewing and timing). I didn't listen to any clip or view frames of t01, t02 (apart from the flip frame) or t05.

## Counts

B 0 · M 2 · m 5 · n 6
