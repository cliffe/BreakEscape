# ca20 trailer script r9: review R3 (sell and truth)

Reviewed: `docs/video/scripts/ca20_trailer_script_r9.md` at 4defdce46a (rev R2 applied), branch video/ca20-trailer-r9. A focused round: the three R2 sell Majors, the seven lines to voice read aloud, the arc, the lesson against T1 to T11 (`docs/video/recipes/ca-trailer-rules.md`, S3 update of 4 Dec, 7743114f9), the rubric against the shipped bar `ca13_trailer_script_r8.md`, and owner question 7. Seconds and caption counts are left to the parallel timing review; where a fix adds a line, the estimate is given only to show it fits under 75 s. Nothing was run live.

Bare `:n` is `scenarios/ca20_remote_and_mobile_working/scenario.json.erb`; `script:n` is the r9 script; `ink:n` is `scenarios/ca20_remote_and_mobile_working/ink/zainab_hussain.ink`.

Counts: **0 B, 0 M, 7 m.**

## R2 Majors: are they fixed?

| R2 | Finding | State |
|---|---|---|
| M1 | vl "Nothing tells them apart" over rows that differ | Fixed. vl is "Two networks carry the café's name. Nothing says which is real." (`script:75`, captions `:120`). True: two networks named "BeanBarrow Guest" (`:80`-`:81`); the episode's own words are that the name proves nothing and the copy "may have the stronger signal or the weaker one" (`:624`, checked). The line names no signal and no longer contradicts the "Strong"/"Fair" words on the list; the framing note keeps them in frame and unspoken (`script:187`). Truth note cites `:624` and `:307` (`script:262`) |
| M2 | v27 "just says accept" heard as "except" | Fixed. v27b "The café's own page asks for nothing." (`script:77`, caption `:122`, reserve `:100`). True: the café portal has `"fields": []` (`:1476`) and one button, "Accept and connect" (`:1479`); Zainab's dud bark "A page that asks for nothing gets nothing." (`:839`) and Kofi's "Ours never wants a password, love." (`:1171`) both checked. It pairs well aloud with v26 ("This page wants your work password."). One stale copy of the old wording remains (m4) |
| M3 | No field reads "Work password" | Fixed. Every take spec and framing note now names the wording line "Sign in with your work email and password to get online." and the fields "Work email" and "Password" (`script:47`, `:51`, `:185`, `:188`, `:213`, `:216`), with the wording line made must-read. Checked: both sign-in page defs override only `email` (`:1516`, `:1562`); `FIELD_LABELS.password` is "Password" (`landing-page-model.js:756`), and `fieldLabel` falls back to it (`:770`-`:775`). The optional episode label is parked under "Episode text notes for CA0" (`script:249`) |

## The seven lines, read aloud

| id | Line | Verdict |
|---|---|---|
| va1 | Hide a box in the plant. | Natural, imperative, UK. "the plant" is fine over a shot that shows it |
| va2 | Copy the café's Wi-Fi name. | Natural. "café's" and "cafés" sound alike; either reading works |
| va3 | Ask for a work password. | Natural. Heard cold it could mean asking a person, but the Sign-in page click lands on the word (`script:213` cue map), so the picture settles it |
| vc | A regular joins it and signs in. His work password is yours. | Clear; "it" has no spoken antecedent (m3), low risk |
| vb | Now you're the customer. | Natural; the episode's own turn ("Tomorrow you're the customer.", `ink:132`) |
| vl | Two networks carry the café's name. Nothing says which is real. | Natural, hard to mishear, true |
| v27b | The café's own page asks for nothing. | Natural; no near-homophone left |

All UK English, no em dashes, no trade words (S2 search repeated on the seven lines: clean).

## The arc

It lands. The red half is three short imperatives that build the trap (plant, copy, choose the page) and one payoff line in the attacker's voice ("His work password is yours."). "Now you're the customer." turns the same box on the viewer with no new idea to set up, and the defend half walks the same three objects in reverse: the name (vl), the page that wants the password (v26), the page that does not (v27b), then the rule (v28). This is ca13 r8's shape (build, payoff, "Now it's aimed at you", the same trick on your screen) with a stronger first half, because the viewer sees the trap catch a named person before sitting down in front of it.

## Findings

### m1. The lesson names the cue, not the act (O3; owner question 7, `script:241`)

See the recommendation below. Logged as a minor because v28 alone passes T2 and A2; it is the one rubric item where ca20 trails the ca13 bar ("Ring the number on file.", `ca13_trailer_script_r8.md:90`).

### m2. The attacker's Accept preview is the café's real page, word for word (`script:47`, `:185`, `:213`; `:52`, `:189`)

The box's "Accept page" template prints "BeanBarrow Guest Wi-Fi. Accept the terms to get online." with no fields and an "Accept and connect" button (`:1548`-`:1554`), exactly as the café's own portal does (`:1475`-`:1479`). `attack_console` holds that preview before the Sign-in click (per R2 m2, for S6), and `page_real` later shows the same page under the chip `THE CAFÉ'S OWN PAGE`. Two risks: a sharp muted viewer may think page_real is the attacker's dud, and, more to the point, the defend half can be read as "the page that asks for nothing is the real one, so that network is safe". The trailer never says "safe", and the episode itself models an accept-page copy as harmless ("Nothing worth having.", `:1569`), so this is not a T11 fail. But a copy that asks for nothing is still the copy, which the episode answers with the VPN (`:380`, `:615`) and the hotspot (`:350`), neither of which the cut says.

Fix: (a) keep the Accept preview short and not must-read in `attack_console` (it is there to show a default being changed, not to be read); (b) the act line recommended under owner question 7 ("Use your phone's hotspot.") moves the takeaway off "pick the page that asks for nothing"; (c) add one sentence to the v27b truth note (`script:264`): "The box's Accept template is the same page (`:1548`-`:1554`); the line says what the café's page asks for, not that a page asking for nothing proves the network is the café's."

### m3. vc's "it" has no spoken antecedent (`script:73`, `:118`)

Heard in sequence: "Copy the café's Wi-Fi name. Ask for a work password. A regular joins it and signs in." The last nouns are "a Wi-Fi name" and "a work password"; "it" means the copy, which is never named aloud. The Log row on screen ("Jun's laptop joined the copy", `:1568`) resolves it for a viewer who reads, and nobody will hear it as the password, so this is low risk. Fix, only if the voicing listen trips on it: "A regular joins and signs in. His work password is yours." (11 words, shorter than the primary, so it buys time). Keep "signs in": it is the step that gives up the password (T11, no missing middle). The reserve at `script:97` already drops "it".

### m4. "What this cut does" still carries the old v27 wording (`script:33`)

"the café's own page just says accept" is the R1 wording R2 M2 removed. Fix: "the café's own page asks for nothing."

### m5. Two truth notes cite ink by knot name, not line (`script:260`, `:261`)

vc cites `trap_reasoning` with no line: the quoted lines are `ink:115`-`:121`. vb cites "Day two, and it's you at the table now." (`ink:140`); the episode's closer line is "Tomorrow you're the customer." (`ink:132`). Fix: add `ink:115`-`:121` to vc and `ink:132` to vb (T11 asks for a cited line on every narrator claim).

### m6. Episode text: the café montage ties the stronger signal to the fake (`:553`; `script:245`-`:249`)

The `cafe_wifi` situation reads "Two networks on your list were both called BeanBarrow Guest. The stronger one's page asked for your work email and password." That is true of this café (copy signal 4, `:1507`; café signal 2, `:1468`), but it tells the learner which row was the fake by its signal, against `:624` ("The copy may have the stronger signal or the weaker one") and `:307`. The trailer cites `:553` only for the two-networks sentence and does not use the second. Fix: add a fourth bullet to "Episode text notes for CA0" suggesting "The one whose page asked for your work email and password was the copy." No trailer change.

### m7. The script's rubric section is stale (`script:271`-`:279`)

It quotes R1's numbers (27 and 36) and has no table; R2 put the fixed script at 35. Fix: replace it with the R3 table below, or a pointer to it.

## Owner question 7: recommendation

**Add the act, in the episode's own words: "Close it. Use your phone's hotspot."** chained after v28 on the lesson card, burned caption "Close it. Use your\nphone's hotspot." (18, 15). Reserve: "Use your phone's hotspot." Second reserve: "Close it."

Why:
- It is the episode's own act (`:350` reportReply "Close it, join the network the venue names or use your phone's hotspot"; `:310`; the end-of-day habit `:563`, `:646` "You never typed your work password into a Wi-Fi page, so the box in the plant never got it.").
- In this café "join the network the venue names" does not help (both rows carry the venue's name), so the hotspot is the act that fits the picture. The row "Work phone hotspot" (`:1605`) is already in the `cafe_list` frame, so the line pays off something the viewer has seen (T3).
- It meets the ca13 bar: cue then act ("It can't tell who's asking. Ring the number on file."). O3 moves from 2 to 3.
- It closes m2: the takeaway becomes "don't type it, get online another way", not "trust the page that asks for nothing".
- T2 holds: it is the act of the one lesson, as in ca13, not a second lesson.

Why it need not pass 75 s: the script's 2.6 s figure assumes no beats come back. v27b's estimate ends at 53.962, so `page_real` can end on beat 83 (54.357, tail 0.395 s) and give 2 beats to the lesson. At the house estimates, with v28 measured (2.976 s) and the act at 2.85 s (5 words, 1 stop), the lesson runs beats 83 to 94 and the cut ends at about 74.31 s; the 4-word reserve ends about 73.66 s and "Close it." about 72.35 s. All inside M10. The timing review owns the exact beats; re-check at M17 once v27b is measured.

Cost: one more line to voice (eight in all) and a lesson card shot of about 7 s. If the owner prefers the cue alone, keep v28 as it stands; the script is honest without the act.

## Passes (checked this round, no finding)

- S3: the attacker seat is real and the rule now allows the line for ca20 (`ca-trailer-rules.md:35`; 7743114f9 checked). Owner question 1 carries the veto (`script:235`).
- T1, T3, T4, T9: one thread from the plant to the page; the defend half opens on the same copy, name and page.
- T2: one lesson, v28, word for word from `:350`.
- T5: two picks (page template, then the list), each followed by its consequence.
- T7: the cut ends on the narrator's rule, then the close.
- T8: every noun makes sense with the game unseen; no panel names spoken.
- T11: every line traced (R2 M1 to M3 above; va1 `ink:96`; va2 `ink:98`; va3 `:1556`-`:1563`, `:834`-`:838`; vc `:1568`; v26 `:340`; v28 `:350`).
- Nothing in VO, cards or chips teaches "stronger signal means fake" or "weaker means real".
- O4: the victim is "a regular", never blamed; "His work password is yours." is the attacker's view, not a jeer.

## Rubric (CA_FUN_USP_RUBRIC, 13 items, max 39)

Script-stage estimate of what the cut shows a first-time viewer. "Now" is r9 rev R2; "With Q7" adds the recommended act line.

| # | Heuristic | Now | With Q7 | Evidence |
|---|---|---|---|---|
| F1 | Early hook | 3 | 3 | Zainab names the topic at 0 s (`script:43`); the viewer is acting by 14.4 s |
| F2 | Challenge for a first-timer | 3 | 3 | Two thinking moments: the default Accept page is the dud (`:1569`); two same-named networks with nothing to say which is real |
| F3 | Agency and meaningful choice | 2 | 2 | The page pick pays off on the Log; the dud outcome is never shown |
| F4 | Living world and characters | 2 | 2 | Zainab hooks; Jun is a Log row with a headshot; Kofi is background only |
| F5 | Pace and length | 3 | 3 | 73.0 s (about 74.3 s with Q7), one thread, a clean turn at the blue card |
| F6 | Wants to play / tell someone | 2 | 2 | "Hide a box in a café plant" is easy to retell; unproven until a render |
| O1 | Attacker goal and method shown | 3 | 3 | Plant, copy the name, ask for the password, and what it gets |
| O2 | Attacker reasoning visible | 3 | 3 | Same name the regulars trust, nothing to say which is real, a page asking for more than a café needs |
| O3 | Turning the view into defence | 2 | 3 | Now: cue only (v28). With Q7: cue plus a concrete act tied to a row the viewer has seen |
| O4 | Tone | 3 | 3 | Calm; "a regular"; no fear words |
| A1 | Technically correct | 3 | 3 | R2 M1 and M3 fixed; every line traced to `scenario.json.erb` or ink |
| A2 | Safe takeaway | 3 | 3 | Pattern level, no liftable lure; signal never named as the tell. m2 is the residual risk, closed by Q7 |
| P1 | Practice or outcome shown | 3 | 3 | The capture plays out in the world; the viewer then meets the same page and the real one |
| | **Total** | **35** | **36** | Release bar 26, no 0; Accuracy 3 on both items |

Against ca13 r8 (shipped; R2 recorded it at 3 on O1 to O3): ca20 now matches it on O1, O2, accuracy and shape, and sells the seat harder, because the trap visibly catches a named person before the viewer sits down in front of it. Its narration no longer disagrees with its pictures (R2 M1 fixed). The one gap left is O3: ca13's lesson ends on the act ("Ring the number on file."), ca20's on the cue. With the Q7 line, r9 meets or beats the ca13 bar on every item.
