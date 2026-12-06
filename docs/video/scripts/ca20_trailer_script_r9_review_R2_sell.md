# ca20 trailer script r9: review R2 (sell and truth)

Reviewed: `docs/video/scripts/ca20_trailer_script_r9.md` at 3991fb2dd (rev R1 applied), branch video/ca20-trailer-r9. Checked against `docs/video/recipes/ca-trailer-rules.md` (S, T, W; S3 update of 4 Dec at `:35`), the built scenario `scenarios/ca20_remote_and_mobile_working/` (scenario.json.erb, ink/), the code that draws the filmed panels (`public/break_escape/js/minigames/rogue-ap/rogue-ap-minigame.js`, `rogue-ap-model.js`, `minigames/wifi-panel/wifi-panel-minigame.js`, `systems/wifi-panel.js`, `minigames/landing-page-builder/landing-page-model.js`, `minigames/inbox-triage/triage-kinds.js` `wifiRow`) and the shipped bar `ca13_trailer_script_r8.md`. Seconds are left to the timing review; where a fix changes a line, the word count and both reads are given. Nothing was run live: what the panels show is read from the code.

Bare `:n` is `scenarios/ca20_remote_and_mobile_working/scenario.json.erb`; `script:n` is the r9 script.

Counts: **0 B, 3 M, 10 m.**

## R1 findings: are they fixed?

Every cited `:n` in the script was re-opened. All cite the right lines now (`:80`-`:81`, `:121`, `:307`, `:340`, `:346`, `:350`, `:358`, `:380`, `:386`, `:414`, `:458`-`:461`, `:516`-`:517`, `:535`, `:553`, `:570`-`:571`, `:598`, `:615`, `:628`, `:660`-`:661`, `:669`, `:761`-`:782`, `:834`-`:841`, `:846`-`:847`, `:1176`, `:1189`-`:1206`, `:1348`, `:1403`, `:1455`, `:1466`-`:1479`, `:1486`, `:1505`-`:1516`, `:1527`-`:1569`; `ink/zainab_hussain.ink:81`, `:94`, `:96`, `:117`, `:121`, `:140`).

| R1 | Finding | State |
|---|---|---|
| Sell M1 | S3 forbade the line for ca20 | Fixed. Rules S3 now carries the 4 Dec update (`ca-trailer-rules.md:35`) and the batch row is marked superseded (`:230`). See m8 for the wording of owner question 1 |
| Sell M2 | Page choice missing | Fixed. va3 "Ask for his work password." over the Sign-in page pick (`script:72`, `:250`) |
| Sell M3 | Signal strength taught | Fixed in the words: no narrator line says "stronger". But the new vl wording is contradicted by what the list shows (M1 below) |
| Sell M4 | v27 "tick" vs the live page | Fixed in substance (re-voice, t15 entry, truth note). The new wording has a hearing problem (M2 below) |
| Sell m1 | t11 missed the page pick | Fixed (`script:213`). Two console states are still off (m2) |
| Sell m2 | Chip citations | Fixed (`script:160`-`:162`) |
| Sell m3 | Seat labels contradict | Fixed (`script:137`) |
| Sell m4 | Two "yours" in vc | Fixed (`script:73`) |
| Sell m5 | Chip "THE BOX'S LOG" | Fixed: `WHAT THE BOX CAUGHT` |
| Sell m6 | Signal line refs | Fixed (`script:13`) |
| Sell m7 | T1 narrow | No change asked; still holds (see Passes) |
| Timing B1 | Attack shot over-full | Fixed by splitting into `attack_room` (22 to 29) and `attack_console` (29 to 40) with chained cues (`script:46`-`:47`, `:70`-`:72`) |
| Timing M1 | vc rate gate | Fixed: `caught` is 12 beats, tail 0.819 s at the rate read (`script:73`) |
| Timing M2 | Zoom step inside a shot | Fixed: one scale per shot, cut on beat 29 (`script:168`, `:224`) |
| Timing M3 | Source windows unstated | Fixed: clamp table and per-aspect rectangles (`script:170`-`:189`) |
| Timing m1 to m9 | Cells, halves, cta wording, hook in/out, mask, onCard, three-line caption, take count, chip | All fixed (`script:56`, `:79`-`:80`, `:86`, `:113`, `:183`, `:201`, `:211`) |
| Timing m10 | "your box" silent read | Optional; moot now that vl no longer says "your box" |

## Findings

### M1. vl "Nothing tells them apart" is contradicted by the list on screen (T11, A1, silent read)

`cafe_list` films the laptop's Wi-Fi list. Each row prints its signal as a word next to the bars: `wifiRow` writes `"<word> signal"` from `WIFI_BAR_WORDS = ['No signal', 'Weak', 'Fair', 'Good', 'Strong']` (`triage-kinds.js:983`, `:1014`-`:1015`). The copy is signal 4 and the café's own network signal 2 (`:1507`, `:1468`), and the list sorts strongest first (`systems/wifi-panel.js:39`-`:40`). So the frame reads "BeanBarrow Guest, Strong signal" over "BeanBarrow Guest, Fair signal", with the work phone hotspot ("Good signal", `:1605`) in between or below. Over that, the narrator says "Nothing tells them apart." (`script:75`). A viewer can see something that tells them apart, so either the narrator looks wrong or the viewer takes the signal word as the tell, which is the habit R1 M3 removed.

The episode's point is narrower: nothing tells you which one is the café's (`ink/zainab_hussain.ink:117` "nothing to tell them apart" is about the name; `:624` "The copy may have the stronger signal or the weaker one"; `:307` "a stronger signal says nothing about who runs it").

Fix: say what the episode means.
- vl: "Two networks carry the café's name. Nothing says which is real." 11 words, 1 stop; rate 6.27 s, stops 5.75 s. From 37.529 it ends 43.799, tail 0.734 s to the 44.533 cut; Max clip 6.704 s, so it passes at the estimate. Captions "Two networks carry\nthe café's name." (18, 16) then "Nothing says which is real." (27).
- Reserve: "Two networks, one name. Nothing says which is real." 9 words, 2 stops; rate 5.13 s, stops 5.06 s. Captions "Two networks, one name." (23) then "Nothing says which is real." (27).
- Truth note (`script:253`): add `:624` and keep `:307`. Thread line and T9 image (`script:24`, `:26`, `:33`) can keep "nothing to tell them apart", which is the episode's own phrase, or move to "nothing to say which is real".

Cost: vl is to be voiced anyway, so no extra voicing.

### M2. v27 "just says accept" can be heard as "except", and is odd aloud (spoken-line rule, W5)

"The café's real page just says accept. Nothing else." (`script:77`). Heard once, "says accept" sits close to "says except", and a page that "says accept" is not how people talk. It also leans on the button word, which is close to describing the screen (T8). The episode has a better line in Zainab's own voice: "A page that asks for nothing gets nothing." (`:839`), and Kofi's "Ours never wants a password" (`:1171`). The café page has `fields: []` (`:1476`).

Fix, which also makes a pair with v26 ("This page wants your work password."):
- v27: "The café's own page asks for nothing." 7 words, 0 stops; rate 3.99 s, stops 3.47 s. From 49.972 it ends 53.962, tail 1.705 s (timing may take a beat back at M17). Captions "The café's own page\nasks for nothing." (19, 17).
- Reserve: "The real page asks for nothing." 6 words; rate 3.42 s. Captions "The real page\nasks for nothing." (13, 17).
- Truth note (`script:255`): `:1476` (`fields: []`), `:1479` (one button), `:839`, `:1171`; keep `:380`. The kiosk fallback (`:358`, tick to accept) still fits "asks for nothing" as to personal details.
- `script:84`, `:100`, `:122` updated to match. The file name `v27b.mp3` still applies.

### M3. No field on either page reads "Work password"; the take specs claim one (take states, T11)

The script's must-read text for the Clone preview and the fake page is "Work email" and "Work password" (`script:47`, `:51`, `:60`, `:185`, `:188`, `:213`, `:216`). The page defs override only the email label: `"fieldLabels": { "email": "Work email" }` (`:1516`, `:1562`). The password field takes the shared label "Password" (`landing-page-model.js:756`, `fieldLabel` at `:770`-`:775`). The only on-screen text that says the password is a *work* password is the page wording: "BeanBarrow Guest Wi-Fi. Sign in with your work email and password to get online." (`:1514`, `:1560`).

So a take operator checking `card-lines` or `page-pick` for "Work password" will not find it, and if the frame is tightened to the two field boxes, the word "work" (which v26, v28 and va3 hang on) is not on screen for a muted viewer.

Fix: in every place above, replace "Work email, Work password" with "the wording line ('Sign in with your work email and password to get online.') and the fields 'Work email' and 'Password'". Make the wording line must-read at 32 px in `attack_console` and `page_fake` (`script:185`, `:188`), with `card-lines` and `page-pick` marks proving it is inside each aspect's window. No game change is needed. (An episode-side `fieldLabels.password: "Work password"` on `:1516` and `:1562` would also work; that belongs in an "Episode text changes requested" table, see m10, not in this script's assumptions.)

### m1. t13's "one selected, unpicked" cannot be recorded (`script:50`, `:187`, `:215`)

The Wi-Fi panel list has no selected state. A click on a row calls `pick` at once, which closes the list and joins that network, opening its page (`wifi-panel-minigame.js:56`-`:63`, `:71`-`:79`). The list also holds three rows, not two: the copy (Strong), the work phone hotspot (Good, an extra row from `:1605`) and the café's own (Fair).

Fix: hold the list untouched, no row clicked. Say the hotspot row is in frame (it is the safe route the episode teaches, so it can stay; it does not need narration). If a highlight on the copy row is wanted for S6, use keyboard focus only if a frame grab shows a focus ring; otherwise drop "one selected" from the beat table and framing note. S6 still passes: the copy is the top row and says "Strong signal", which is the row a reasonable person picks.

### m2. Two console states in t11 and t12 are not as written (`script:213`, `:214`)

- The Clone tab opens with the first row and the first template already Chosen: "BeanBarrow Guest" and "Accept page" (`rogue-ap-model.js` `initialSelection`, `:130`-`:137`). Picking BeanBarrow Guest is a no-op. The real act is switching the template from Accept page to Sign-in page, which swaps the preview. That is a better picture for va3 and for S6 (the default is the dud). Fix: record the Accept preview first, then the Sign-in click, mark `page-pick` on the click; drop or rename `clone-row`.
- Start does not switch tabs (`startClone`, `rogue-ap-minigame.js:351`-`:368`), and the Log redraws only while its tab is showing (`:141`). "Stay on the console's Log tab" should read "after Start, click the Log tab" with a `log-tab` mark, before Jun's walk-in ends.

### m3. "louder than the café's own" is in frame at the end of `attack_console` and on `caught` (`script:185`, `:186`, `:231`)

After Start, the Clone tab prints the clone line as a status row: "Copy of BeanBarrow Guest up, same name, louder than the café's own. Watch the Log for a laptop." (`:1539`; `rogue-ap-minigame.js:360`). The Log tab then shows the same line first, above Jun's capture row (`logLines`, `rogue-ap-model.js:112`-`:123`). It is true from the attacker's seat, but next to `cafe_list` (copy row "Strong signal") it hands a muted viewer "louder means the fake", which the script's own list at `script:231` keeps off screen.

Fix: end the `attack_console` window on the Sign-in pick, before the status line appears (or accept it explicitly and say why), and centre `caught` on Jun's row with its headshot (`log-row`), keeping the clone line above the window where the clamp allows; if it cannot be cropped, say so in the framing note.

### m4. va3 "his" has nothing to point to yet (`script:72`, `:96`, `:117`, `:250`)

At 22.3 s nobody has been mentioned; "a regular" arrives in vc 4 s later. Heard once, "Ask for his work password" makes the listener ask "whose?". Fix: va3 "Ask for a work password." 5 words, same reads (2.85 s, 2.48 s); caption "Ask for a work password." (24). Reserve "Ask for a password." 4 words, 2.28 s, caption (19). vc's "His work password is yours." then refers back to "A regular", in the right order. va3 is to be voiced anyway.

### m5. The copy's page opens once per game (`script:211`, `:216`, `:217`)

Closing the copy's page sets `ca20_copy_closed` (`:1521`), and a portal whose submit or close global is true never opens again (`systems/wifi-panel.js:56`-`:57`, `:115`). Closing it also records the safe Wi-Fi pick (`:845`). So `t14` and `t14n` each need their own fresh game (or `t14n` recorded in the same session before the close), and `t13` must be recorded before any row is clicked, or the joined row shows "Joined" (`wifi-panel-minigame.js:56`). Fix: say so in the t13 to t15 entries and order them t13, t14, t15 per game.

### m6. The truth notes name an "exercise" welcome that is not in ca20 (`script:260`)

"The scope note, the brief and Zainab's 'Tarrowby exercise' welcome carry the 'exercise' wording". No line in `scenario.json.erb` or `ink/` contains "exercise" or "authorised" (only an ink comment, `ink/zainab_hussain.ink:5`). The welcome is `ink/zainab_hussain.ink:79`-`:82`; the scope note is `:481`. Fix: "The scope note (`:481`) is kept out of frame (S2); no ca20 text in a used window carries 'exercise'." Keep the frame check.

### m7. The reason for hiding the page address does not hold, and the console shows it too (`script:185`, `:188`, `:231`)

The fake page's address is `wifi-login.example` (`:1512`, `:1558`). It is not "Break Escape" (W2) or a trade word (S2), so citing W2/S2 is wrong. The address bar is also drawn in the Clone tab's preview (`renderLandingPage` draws the chrome, `landing-page-render.js:159`-`:189`), which `attack_console` films at 32 px. Fix: pick one rule and apply it to both shots. Either keep the address out of both (reason: the lesson is what the page asks for, and the address is a second tell the trailer does not teach, T2), or allow it in both. The real page's bar shows "Not secure" too (`:1477` padlock false), so neither page's bar is a fair tell.

### m8. Owner question 1 says "Settled", but S3's update leaves the owner a veto (`script:235`)

`ca-trailer-rules.md:35` reads "BE0 decision ... the owner may overrule". Fix: "Approved by BE0 4 Dec; the owner may overrule. Default: keep." The fallback line stays as written.

### m9. The lesson names the cue but not the act (O3; bar: ca13 r8)

ca13 r8 ends its defend half on the act: "It can't tell who's asking. Ring the number on file." (`ca13_trailer_script_r8.md:90`). ca20's v28 "No Wi-Fi page needs your work password." gives the cue and implies "don't type it", but not what to do instead. The episode has the act: "Close it, join the network the venue names or use your phone's hotspot" (`:350`, `:310`). There is no room at the estimates (a chained "Use your phone's hotspot." needs about 2.6 s, which pushes past 75 s). Fix: add it as an owner question, to revisit at M17 once the new clips are measured and beats are freed; the hotspot row already sits on the `cafe_list` frame as a silent hint.

### m10. The script requests no episode text changes, but three inconsistencies sit next to the filmed panels (`script:260`; layout "Episode text changes requested")

Not in the cut, so not trailer faults, but they belong in the script's table for CA0:
- The menu board says "Just tick the box" (`:1455`) and the dud Log line says Jun "ticked the box" (`:1569`); the café page has no tick box, only "Accept and connect" (`:1476`-`:1479`).
- The Recon scan lists BeanBarrow Guest as "WPA2" (`:1537`), while the café network is open (`:1467`) and the Clone tab says "The copy is an open network" (`rogue-ap-minigame.js:41`).
- The password field label (M3): optional `fieldLabels.password: "Work password"` at `:1516` and `:1562`.

## Passes (checked, no finding)

- **The attacker seat is real** (S3, with the 4 Dec update). `set_trap` hands over the box (`ink/zainab_hussain.ink:94`-`:98`); hideable only in `cafe_window_plant` (`:770`-`:783`); Start writes `ca20_twin_guest` then `ca20_portal_signin` (`rogue-ap-model.js` `cloneEffects`); Jun walks in on `ca20_twin_guest` (`:1191`-`:1200`), arrives, `ca20_jun_seated` (`:1203`-`:1205`), and 6 s later `ca20_trap_caught` fires during the minigame (`:834`) and the Log row appears with his headshot (`:1568`, `npcId`). The take spec reaches the capture state once m2's Log-tab click is added. The attacker side can be skipped (`:600`), but it is offered first, so "First, you play the attacker" holds.
- **The live café page** shows "BeanBarrow Guest Wi-Fi. Accept the terms to get online." with no fields and one "Accept and connect" button (`:1475`-`:1479`; `wifi-panel-minigame.js:84`-`:92`). t15's state is reachable from the list.
- S1: every shot over 4 s carries voice; cards are titles.
- S2: three attacker imperatives (va1 to va3); no trade word in VO, cards, chips, tabs or captions (searched: audit, authoris, booked, test, scope, red team, pen test, exercise, engagement, assessment). The console's title "Rogue AP" is game UI, not trailer text; the chip explains it.
- S4: one "The only..." line, late, batch clip; true here.
- S5: three chips, each at most 28 characters, cited correctly, none repeating the lesson.
- S6: the attacker half has a pick a viewer could get wrong (Accept page is the default and catches nothing, `:1569`); the list's top row is the copy.
- S7: no score, tally or debrief in any window.
- T1: the hook clause plus "Copy the café's Wi-Fi name" defines the trick by 22 s (R1 m7 still stands).
- T2: one lesson, v28, word for word from `:350`.
- T3, T4, T9: one thread; the defend half opens on the same copy, the same name and the same page; the two same-named rows are this episode's own image.
- T5: two picks at most, each followed by its consequence (page pick then capture; list then page).
- T6, T7: hook is the topic; the cut ends on the narrator's lesson.
- T8: plain words throughout once M2 drops "says accept".
- W1 UK English; no em dashes anywhere in the script; W3, W4, W6 exact.
- Spoken lines read aloud: v1, v2, va1, va2, vc, vb, v26, v28, `only`, `cta` are natural and hard to mishear. "café's" and "cafés" sound alike, but either reading works in va2 and vl.

## Rubric (CA_FUN_USP_RUBRIC, 13 items, max 39)

Script-stage estimate of what the cut shows a first-time viewer. "Now" is r9 rev R1; "Fixed" is with M1 to M3 and m4 applied (m9 not counted).

| # | Heuristic | Now | Fixed | Evidence |
|---|---|---|---|---|
| F1 | Early hook | 3 | 3 | Topic clause at 0 s (`script:43`); the learner is acting by 14.4 s |
| F2 | Challenge for a first-timer | 3 | 3 | Two thinking moments: Accept or Sign-in page (default is the dud, m2), and two same-named networks |
| F3 | Agency and meaningful choice | 2 | 2 | The page pick is shown and pays off; the dud path ("Nothing worth having", `:1569`) is never seen |
| F4 | Living world and characters | 2 | 2 | Zainab hooks; Jun is a Log row with a headshot; Kofi background only |
| F5 | Pace and length | 3 | 3 | 73.0 s, one thread, a turn at the blue card |
| F6 | Wants to play / tell someone | 2 | 2 | Plant-a-box-in-a-café is easy to retell; unproven until a render |
| O1 | Attacker goal and method shown | 3 | 3 | Plant, copy the name, ask for a password, and what it gets |
| O2 | Attacker reasoning visible | 2 | 3 | Now: "Nothing tells them apart" over rows that differ (M1). Fixed: same name, nothing says which is real, a page that asks for the password |
| O3 | Turning the view into defence | 2 | 2 | Cue named (a page wanting the work password); the act is implied only (m9). 3 with an action line |
| O4 | Tone | 3 | 3 | Calm; the victim is "a regular" |
| A1 | Technically correct | 2 | 3 | M1 contradiction on screen; M3 take specs claim a label the game does not draw |
| A2 | Safe takeaway | 3 | 3 | Pattern level; no lure to lift; signal never named as the tell in VO |
| P1 | Practice or outcome shown | 3 | 3 | The capture plays out in the world; the customer then meets the same page and the real one |
| | **Total** | **33** | **35** | Release bar 26, no 0. Accuracy reaches 3 on both items only with M1 and M3 |

Against ca13 r8 (shipped, scored 3 on O1 to O3 at its bar): ca20 now has ca13's shape. The imperatives end on the attacker's decisive act ("Ask for a work password" against "Hide a line"), and the defend half meets that exact page ("This page wants your work password" against "There's a line in it you can't see"). ca20 sells the seat more strongly than ca13: the viewer sees the trap set, sees it catch someone, then sits down in front of it. It falls short of ca13 in two places: ca13's lesson carries the act ("Ring the number on file"), and ca13's narration never disagrees with its picture, which vl does until M1 lands. With M1 to M3 applied, r9 meets the ca13 bar on everything except O3.
