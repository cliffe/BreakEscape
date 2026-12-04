# ca20 trailer script r9: review R1 (sell and truth)

Reviewed: `docs/video/scripts/ca20_trailer_script_r9.md` at f73ac43a2 (branch video/ca20-trailer-r9), against `docs/video/recipes/ca-trailer-rules.md`, the built scenario `scenarios/ca20_remote_and_mobile_working/` (scenario.json.erb, ink/), the rogue-AP console (`public/break_escape/js/minigames/rogue-ap/rogue-ap-minigame.js`), the Wi-Fi panel (`public/break_escape/js/minigames/wifi-panel/wifi-panel-minigame.js`) and the shipped quality bar `ca13_trailer_script_r8.md`. Seconds and gates are left to the timing review; where a fix changes a line, a word count and the house estimate are given so timing can check it. Nothing was run live; reachability rests on the event mappings and console code.

Bare `:n` is `scenarios/ca20_remote_and_mobile_working/scenario.json.erb`; `script:n` is the r9 script.

Counts: **0 B, 4 M, 7 m.**

## The core question: is the attacker seat real?

Yes. The script's central premise holds against the built game:

- Zainab's `set_trap` knot hands over the box ("This box copies a Wi-Fi name. Tuck it in the big plant by the window, then open its console.", `ink/zainab_hussain.ink:96`); the item `ca20_kit_rogue_ap` is hideable only in `cafe_window_plant` (`:761`-`:782`) and becomes the console `ca20_planted_ap` (`:1527`).
- The console has Recon, Clone and Log tabs (`rogue-ap-minigame.js:34`-`:36`). The Clone tab copies "BeanBarrow Guest" (`:1536`-`:1539`, `cloneGlobals ca20_twin_guest`), and the cloneLog says "same name, louder than the café's own".
- Jun walks in on `ca20_twin_guest` (`:1189`-`:1206`), and the Log fills live while open (`rogue-ap-minigame.js:141`) with "Jun's laptop joined the copy; the sign-in page took his work email and password." (`:1568`). `worldBeatTrap` opens "You're the attacker." (`:598`).

So S3's check ("the scenario has an attack the learner builds and sends") passes. But the script leaves out the learner's main attacker decision (M2), and two narrator lines either describe an action the learner never takes or teach a cue the episode rejects (M3).

## Findings

### M1. S3's written rule still forbids this exact line for ca20

`ca-trailer-rules.md:33` says "ca20 has no attacker to play ... Do not say 'First, you play the attacker'", and the batch table (`ca-trailer-rules.md:230`) still describes the pre-café episode. The 28 Nov update at `:35` lifted the ban for ca11 and ca17 only. r9 says that exact line (v2, `script:42`, `:65`) and adds the `YOU, THE ATTACKER` tab. On the evidence above the rule is out of date, not the script. Still, any later reviewer working from the rules file will fail S3, and the owner set that rule.

Fix: keep owner question 1 (`script:210`) and ask it through AC0 before voicing. On a yes, add a dated line under S3 in the same form as the 28 Nov update ("Update <date> (café rebuild): ca20 now has a real attacker seat: the learner plants the box, chooses the page and watches the Log; its trailer may say so and use the ATTACKER tab"), and refresh the ca20 row at `:230`. Until then, mark the script "S3 pending owner ruling" in its status line (`script:3`).

### M2. The attacker's real decision, the page the box shows, is missing (S2, S6, T11, fun)

On the Clone tab the learner chooses the network to copy and then the **Portal page**: "Accept page" or "Sign-in page" (`:1547`-`:1564`; `rogue-ap-minigame.js` renderClone headings "Network to copy" and "Portal page", with a live preview of the page). Only the sign-in page catches anything. With the accept page, the Log reads "Jun's laptop joined the copy, ticked the box and got online. Nothing worth having." (`:1569`), and Zainab barks "A page that asks for nothing gets nothing. What would they ask a work laptop for?" (`:839`).

This is the best material in the episode for this trailer:
- it is the one attacker choice a viewer could get wrong (S6), and the wrong pick gets nothing;
- it is the cause behind vc's "signs in ... his work password is yours". Without it the cut goes straight from "copy the name" to a captured password, so the middle step is missing (T11, "no cause and effect with the middle missing");
- it joins the two halves more tightly than the network list does. The attacker builds the page that asks for the work password, the customer then meets that page (page_fake), and the lesson is "No Wi-Fi page needs your work password". That is ca13's shape: "Write an invoice email. Hide a line. Then send it." puts the key attacker move in the imperatives (`ca13_trailer_script_r8.md:84`-`:85`).

Fix: replace va3 (`script:68`, `:88`, `:106`) with the page choice, over the Clone tab with "Sign-in page" chosen and its preview in frame:
- va3: "Ask for his work password." (5 words, 1 stop; rate 2.85 s, stops 2.78 s; same budget as the old va3). Caption "Ask for his\nwork password." (11, 13).
- reserve: "Ask for his password." (4 words, 2.28 s). Caption "Ask for his password." (21).
- Truth note: "Sign-in page" template, fields email and password (`:1556`-`:1563`); only `ca20_portal_signin` true leads to `ca20_trap_caught` (`:834`-`:837`); the accept page is a dud (`:836`, `:838`, `:1569`).
- Owner question 1 can then say the first half shows three attacker steps: plant, copy, choose the page.

### M3. va3 and vl put the weight on signal strength, which the episode says tells you nothing (T2, T11, A2)

- va3 "Make yours the stronger signal." (`script:68`) is an instruction for an action the learner never takes. The console has no signal control; the copy comes out louder on its own (cloneLog `:1539`, `wifiSignal 4` at `:1507` against 2 at `:1468`). It is phrased as an imperative to the learner, so it overstates the episode. M2's fix removes it.
- vl "The stronger one is your box." (`script:71`) over the customer's own Wi-Fi list hands the viewer a rule the episode rejects: "a stronger signal says nothing about who runs it" (`:307`), and Zainab's own reasoning, "On his screen there was nothing to tell them apart." (`ink/zainab_hussain.ink:117`). A viewer can easily leave with "avoid the stronger network", a second, wrong lesson beside v28 (T2) and a bad habit (A2). The script's own truth note (`script:225`) says "the trailer never says the signal proves ownership", yet vl comes close to saying that.

Fix: re-word vl in the episode's own words, which also points the viewer at the page as the tell:
- vl: "Two networks carry the café's name. Nothing tells them apart." (10 words, 2 stops; rate 5.70 s, stops 5.55 s; under the old 12-word estimate). Captions "Two networks carry\nthe café's name." (18, 16) then "Nothing tells\nthem apart." (13, 10).
- reserve: "Two networks share the café's name. They look the same." (10 words). Captions "Two networks share\nthe café's name." (19, 16) then "They look the same." (19).
- Truth note: `ink/zainab_hussain.ink:117`, `:121`; `:553`.
- Update the thread sentence (`script:21`) and the T9 image line (`script:23`) to match: two "BeanBarrow Guest" rows that look the same, and the page behind one of them asks for your work password. Keep the stronger row selected in `t13` (`script:192`), because that is the one a reasonable person picks (S6), but stop the narration from naming strength as the tell.

### M4. v27 "asks for a tick" does not match the live café page the script films (T11)

`page_real` films the café's own portal (`t15`, `script:48`, `:194`), and the take spec says to hold "the one tick box". The live portal has no tick box. It is "BeanBarrow Guest Wi-Fi. Accept the terms to get online." with `fields: []` and one "Accept and connect" button (`:1471`-`:1478`); the Wi-Fi panel draws the page plus a single button (`wifi-panel-minigame.js:84`-`:92`), and the landing-page renderer has no checkbox. The "Tick to accept the terms and connect" wording cited at `script:230` is the kiosk triage card (`:358`), not the café portal. So v27 (voiced) would play over a page with nothing to tick, and the take cannot be recorded as specified.

Fix, either:
- (a) keep v27 and the voiced clip, and film `page_real` from the kiosk genuine-page card (the script's own fallback, `t09`/`t05`, which shows `:358`'s tick line). The cost is that the shot leaves the café. Or
- (b) keep the live café page and re-voice v27 as "The café's real page just says accept. Nothing else." (9 words, 1 stop; rate 5.13 s, stops 4.75 s; under the old 10-word estimate). Captions "The café's real page\njust says accept." (20, 17) then "Nothing else." (13). Truth note `:1474`-`:1479` (button "Accept and connect", no fields) and the menu board, "Just tick the box, we never ask for a password." (`:1455`).

I prefer (b): it keeps the one-café thread and T4. Either way, correct the t15 entry state (`script:194`), the caption list (`script:111`) and the truth note (`script:230`).

### m1. The t11 entry state misses the page choice, so t12's capture would not fire

`t11` (`script:190`) goes hide, open console, scan, copy, and never selects the Sign-in page template. Start applies the row's `cloneGlobals` and then the chosen template's `setGlobals` (`rogue-ap-minigame.js:351`-`:361`); with no sign-in template `ca20_portal_signin` stays false and the trap goes to the dud (`:836`, `:838`), so `t12` (`script:191`) records "Nothing worth having." Fix: in `t11`, add "Clone tab: pick BeanBarrow Guest, pick Sign-in page (preview shows Work email / Work password), Start", with marks `page-pick` and `clone-start`. In `t12`, stay on the Log tab: Jun's walk-in starts on `ca20_twin_guest`, and the capture mapping has `fireDuringMinigame` (`:834`), so the Log row appears with the console open. The `trap_reasoning` chat (`:840`, 2 s delay) is the next thing to come up; end the take before it covers the Log.

### m2. "Also inside" chip citations point at the wrong lines

- Lost work devices: `:496` is `"scored": false`. The tablet beat is `lost_tablet` at `:570`-`:571` (consequence `:660`-`:661`); the two triage items are `e20_lost_device_genuine` `:386` and `e20_lost_device_fake` `:414` (lure notes `:458`-`:461` are right).
- Calls taken in public: `:564` is `"safe": true`. `ca20_call_overheard` is declared at `:121` and mapped at `:1348`, `:1403`; the `cafe_call` beat at `:516`-`:517` is right.
Fix: correct the table at `script:149`-`:151`. Chip wording and topics are sound.

### m3. Seat-label instructions contradict each other

`script:126` says hook, cafe_list, page_fake and page_real carry "a chip and no tab (`"seat": "full"`)", then in the same sentence that "the blue card, page shots and lesson take the right label `SPOT THE FAKE`". Fix: pick one. I suggest `SPOT THE FAKE` on blue_card, cafe_list, page_fake, page_real and lesson, mirroring `YOU, THE ATTACKER` on attack and caught; the hook alone is `full`.

### m4. vc wording: two "yours" with different referents

"A regular joins yours and signs in. His work password is yours." Heard once, the first "yours" has no noun, and the second means something else. Fix (fits the same budget): "A regular joins it and signs in. His work password is yours." (12 words, unchanged estimate). Captions "A regular joins it\nand signs in." (18, 13) then "His work password\nis yours." (17, 9). Reserve: "He joins and signs in. His password is yours." Frame `caught` so Jun's walk-in or seated figure shows with the Log, so "a regular" has a face (F4).

### m5. Chip "THE BOX'S LOG" is panel furniture (T8)

"Log" is the console's tab name (`rogue-ap-minigame.js:36`). Fix: `WHAT THE BOX CAUGHT` (19) on `caught`.

### m6. Owner-note line references are a line or two off

`script:11` cites `cafe_guest_ap` signal 2 at `:1466` and `cafe_copy_ap` signal 4 at `:1505`; those are the `ssid` lines, and the signals are at `:1468` and `:1507`. The same pair recurs at `script:56`, `:225`. Fix: cite `:1468` and `:1507`.

### m7. T1 passes narrowly; ca13 had a stated topic line

The hook fragment "...a password typed into the wrong Wi-Fi page." names the topic but not who does what. The attack imperatives and vc supply the rest by 31 s. ca13 r8 carried an explicit v20 topic line (`ca13_trailer_script_r8.md:82`). No change asked for: with M2 applied ("Copy the café's Wi-Fi name. Ask for his work password."), the attack half itself defines the evil-twin trick in plain words. Recorded so the timing round does not trade the attack cues for runtime.

### Passes (checked, no finding)

- S1: every shot over 4 s has narrator or cast voice; cards are titles only.
- S2: three attacker imperatives in the first half; no trade words in VO, cards, chips or tabs. "Exercise" and "authorised" appear only in the script's frame-check notes, never in trailer text. The console refusals ("Not who we're after.", `:1542`) and scope wording stay in the out-of-frame list (`script:190`, `:206`).
- S4: one "The only..." line, late, batch clip; true here.
- S5: three chips, each 28 characters or fewer, none repeating the lesson, no VO reference.
- S6: the customer list holds two same-named rows with the stronger selected, a pick a reasonable person makes. M2 adds a second hard choice from the attacker side.
- S7: no score, tally or debrief in any window; the lesson is spoken.
- T2: one lesson, v28, word for word from `:350`, once M3 removes the signal hint.
- T3, T4, T9: one thread; the defend half opens on the same box in the same café; the two-network list is this episode's own image.
- T5: no pick-pick-pick; T6: hook is the topic; T7: ends on the narrator's lesson, not a bark; T8: otherwise plain words.
- W1 UK English; no em dashes in VO (en dashes appear only in table ranges); W3/W4 exact strings; W6 fixed strings.
- Spoken lines: every line reads naturally aloud. None of the proposed lines has an obvious mishearing ("Ask for his work password" was checked against "ask for us").

## Rubric (CA_FUN_USP_RUBRIC, 13 items, max 39)

Script-stage estimate of what the cut shows a first-time viewer, not a playtest. "Now" is r9 as written; "fixed" is with M2 to M4 applied.

| # | Heuristic | Now | Fixed | Evidence |
|---|---|---|---|---|
| F1 | Early hook | 3 | 3 | Topic clause at 0 s (`script:40`); the learner is doing something by 14.4 s |
| F2 | Challenge for a first-timer | 2 | 3 | Clear goals (hide, copy), but no moment of thinking on screen. The page choice adds one |
| F3 | Agency and meaningful choice | 1 | 2 | r9 shows no choice that changes the outcome. The page choice (sign-in catches, accept is "Nothing worth having", `:1568`-`:1569`) is the episode's clearest agency |
| F4 | Living world and characters | 2 | 2 | Zainab hooks; Jun appears only as a Log row unless `caught` frames his walk-in (m4); Kofi is background only |
| F5 | Pace and length | 3 | 3 | 71 s, one thread, a turn at the blue card |
| F6 | Wants to play / tell someone | 2 | 2 | Script stage: the café-and-box premise is easy to retell; unproven until a render |
| O1 | Attacker goal and method shown | 2 | 3 | Plant and copy shown, and what it gets. Fixed: three steps, including the one that does the damage |
| O2 | Attacker reasoning visible | 1 | 3 | Now the only reason given is "stronger signal" (vl), which the episode rejects (`:307`). Fixed: same name, nothing to tell them apart, a page that asks for the password (`ink/zainab_hussain.ink:116`-`:118`) |
| O3 | Turning the view into defence | 3 | 3 | v28 names the cue (a page asking for the work password) and the act |
| O4 | Tone | 3 | 3 | Calm, no blame; the victim is "a regular", not a fool |
| A1 | Technically correct | 1 | 3 | va3 describes an action the learner doesn't take; v27's tick isn't on the filmed page (M3, M4) |
| A2 | Safe takeaway | 2 | 3 | Pattern level, nothing to lift. Now: "stronger = fake" is a bad habit. Fixed: the cue is the page |
| P1 | Practice or outcome shown | 2 | 3 | The capture plays out in the world (the Log); the customer half re-meets the same page. Fixed: the attacker's failed path is implied by the choice |
| | **Total** | **27** | **36** | Release bar 26 with no 0; Accuracy items fall short of 3 until M3 and M4 land |

Against ca13 r8 (shipped): ca13 puts the attacker's decisive act in its imperatives ("Hide a line"), and its defend half re-meets that exact act ("There's a line in it you can't see"). r9 as written puts its imperatives on setup (plant, copy, signal) and its reveal on signal strength, so it falls below that bar. With M2 and M3 ("Ask for his work password" then "Nothing tells them apart" then "This page wants your work password"), ca20 matches ca13's shape, and the attacker seat is sold more strongly than in ca13, because the viewer sees the trap built, see it fail or succeed, and then meet it again.
