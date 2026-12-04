# ca16 trailer script r4, review R2 (sell and truth)

Reviewed: `docs/video/scripts/ca16_trailer_script_r4.md` at commit d3e3c94ce (rev R1 applied), against `docs/video/recipes/ca-trailer-rules.md` (S1-S7, T1-T11, W), `scenarios/ca16_insider_risk/scenario.json.erb`, `scenarios/ca16_insider_risk/ink/craig_pickering.ink`, the engine (`reply-board-minigame.js`, `episode-model.js`, `flip-view.js`), `tts_cache/ca16_insider_risk/` and the CA fun/USP rubric. Bar: `ca13_trailer_script_r8.md`. Seconds and gates are left to the timing review. "erb" is the scenario file; "script" line numbers are the r4 file.

Counts: **0 B, 3 M, 9 m.**

## 1. R1 sell findings: are they fixed?

| R1 id | Verdict | Evidence |
|---|---|---|
| B1 attacker seat | Fixed | `their_seat` is the reply-board (script :56, :225), the real `play` stage (erb:662, :667, :764-862). The desk has no ATTACKER tab (:54, :193). New issue on how the cut gets into that seat: M1 below |
| B2 desk items | Fixed | USB stick (erb:3163-3164) into "Ross's box" (erb:3210-3223) sets `ca16_ross_usb_to = box` (erb:1666-1671); the `room_stick`/`box` card exists (erb:1112-1120) and renders in the montage as a world beat with `taken: false`, so no "Your call" tag or warn border (`episode-model.js:1033-1035`, `flip-view.js:185-194`). Card spec needs a wording fix: m4 |
| B3 cooler shot | Fixed | Conversation knot `ca16_turn` with three replies (`craig_pickering.ink:24-41`); tempting reply and debrief line are real (ink:38, erb:1033). New issue with the line Craig opens on: M2 |
| M1 T4 order | Fixed in the cut | The offer is now shown first on the reply-board (:56) and again on `offer` (:57). New issue with the chip on the second shot: M3 |
| M2 Niamh bookend | Fixed | Hook and end are both Craig at the cooler; both lines cached (checked below) |
| M3 v27 | Fixed | v36 is the episode's line (erb:1053); chip names the list (:59) |
| m1 sprites | Fixed | Question removed; takes on 89a95ece6 (:215) |
| m2 citations | Fixed | erb:5 and `anjali_rao.ink:73`; "rarely/sometimes" in the change table (:252) |
| m3 M2 zoom | Fixed differently, accepted | The cooler argues for zoom 2 (:211), which M2 allows when argued |
| m4 chip | Fixed | "A colleague's hard week" (erb:1018) |
| m5 Alt B | Fixed | Dropped (:170) |
| m6 counts | Fixed | One count (:64) |
| m7 entry routes | Partly fixed | Routes are written in (:221-227), but the copier timer is wrong (it carries R1's own error): m3 below |
| m8 topic wide | Fixed | Ross boxing up dropped (:222) |
| m9 exercise | Fixed | :254 |

## 2. Findings

### M1. The switch into the attacker's seat has no clear "who", and straight after two Ross shots a viewer can take the offer as Ross's (owner question 1; S2, T3, T11, O4)

Script :54-56, :89-90, :193, :243.

The order is: `desk_seat` (you are Ross, chip `YOU'RE THE LEAVER`), `desk_led` (Ross's stick went home, card about Ross), then `their_seat` with chip `NOW TAKE THEIR SEAT` and v34 "Send one offer to eight staff." Nothing before this point has introduced an outsider or an offer, so "their" has no antecedent. In the game the panel supplies one: "That offer came from someone. Take their seat" (erb:958), and by then the learner has already had the offer (mistake stage, erb:707-709). In the cut, the nearest people are Ross, the leaver, and the only "they" in view is Ross. If the card is shown whole (see m4) it also ends "on Monday he starts at a competitor" (erb:1120). A muted or casual viewer can read the next shot as the leaver selling access. That is the rumour the episode warns against (erb:571 "Ross is a genuine leaver"; erb:1120 "Nobody meant any harm"), and it puts blame where the lesson says it does not belong (T11, O4).

The switch back works: by `offer` the viewer has just seen the message sent, so `DEFENDER` with v3 "Someone offers you money for access." reads at once.

Answer to owner question 1: a viewer follows the return to the defender without a card, and does not reliably follow the switch into the attacker as written. A red card is not needed if the outsider is named in the chip and, better, in v34.

Fix (in order of preference, all without a card):
- Chip `NOW YOU'RE THE OUTSIDER` (23) instead of `NOW TAKE THEIR SEAT`. Keep the `ATTACKER` tab.
- Make v34 name the seat, as ca13 r8 does with v2 "First, you play the attacker.": for example "Now you're the outsider. Send one offer to eight staff." (10 words, 1 stop; caption "Now you're the outsider.\nSend one offer to eight staff." is 24 and 30, so break as "Now you're the outsider.\nSend one offer\nto eight staff." or use the reserve "You're outside the firm now.\nOne offer, eight staff." 28 and 23). Gate with the timing review; if it does not fit beside v35, take the shorter v35 from m6.
- Only if neither chip nor line can change: take the owner's red card ("Now you're the outsider", 23) and the copier's reserve line, as :243 already costs it.

### M2. The last cast line, "She'd know, wouldn't she?", points at Sofia, whom the cut never identifies; a viewer will hear "she" as Samira (T7, T3)

Script :34, :60, :107, :152, :193.

"She" in `craig_pickering.ink:26` is Sofia, the HR adviser (voice style erb:3043), who has just said "I can't discuss anyone's situation" (ink:53). The hook cuts before Sofia speaks (:51), her name and job are never on screen, and the only woman named in the cut is Samira, in the hook line. Read cold, as T7 asks, the end line becomes "Samira would know, wouldn't she?", which is a different and odder question, or no clear question at all. The pick and v28 still land, but the loop closes on a line the viewer has to decode.

The cached line itself is fine (see section 3).

Fix (one of):
- Hook chip `CRAIG, TO SOFIA IN HR` (21) instead of `CRAIG, AT THE COOLER`. Truth: Sofia is "Quayholt's HR adviser" (erb:3043) and the episode says "HR can't discuss anyone's situation" (erb:1023, :1028). "She'd know" then has a referent for a muted viewer too. The end chip `NOW HE ASKS YOU` still links the two ends.
- Or let the hook run on to Craig's second line, "Same new job, d'you reckon?" (ink:52), and Sofia's "I can't discuss anyone's situation." (ink:53), if the timing review can find the seconds (hook limit 5 s, so this probably means moving the cut past the open card, which is worse). The chip is the cheap fix.

### M3. `NOW IT LANDS ON YOU` reverses the game's order; the honest link is "you were one of the eight" (T4, T11)

Script :57, :68, :193.

In the game the offer reaches you first: the `outside_offer` beat is in the mistake stage (erb:707-721), stage order brief, mistake, flip, play (erb:658-665). The reply-board comes after and says so: "Earlier this week you sent that offer to security. From this seat, you were number 7." (erb:852). `t03_choices_reveal` is that mistake-stage card. Under a `DEFENDER` tab and "NOW IT LANDS ON YOU", the cut tells the viewer the offer arrives after they sent it, which is true only of the defend inbox's `e16_offer` SMS (erb:436-443), not of the shot used.

The game's own link is stronger than the script's T4 paragraph (:68), which has to admit the wording differs.

Fix (either):
- Keep `t03` and change the chip to `YOU WERE ONE OF THE EIGHT` (25). It is the episode's own payoff (erb:852), true of the shot, and makes the T4 link readable with the sound off. Rewrite :68 to cite erb:852.
- Or retake the defend inbox's `e16_offer` (erb:436-443), whose body is the reply-board offer word for word (erb:443 against :768), with the verdict row cropped (M9, S7). Then `NOW IT LANDS ON YOU` is true and :68 can say "the same message". This costs a new take; the chip fix does not.

### m1. v26 source cites the wrong line

Script :132. erb:729 is the `handover` option id of `leaver_favour`. "Screenshot it and send it to security" is erb:718. Fix the citation.

### m2. "Lent logins" chip cites the wrong line

Script :189. erb:458 is the offer's `whyFine` note. Reuben's request is the defend item `e16_shared_login_req` (erb:466-475) and the mistake beat `shared_login` (erb:674-676). The defend item's id is at erb:467. Fix the citation.

### m3. The copier warnings start at 60 s, not 80 s; a toast in frame makes the "unprompted" claim false

Script :226, :33, :273. `ca16_w2_t_warn1` fires 60 s after `ca16_w2_on` (erb:242-253: "Someone will be along to the copier before long. That printout is still sitting there."); the 80 s one is the second warning (erb:255-266). The script says the warnings start at 80 s and allows "a first warning toast" in frame. The thread (:33) and P1 (:273) sell the copier as the habit applied unprompted. Fix: the drop lands before 60 s into the corner beat, no warning toast in frame, and correct the citation.

### m4. The `desk_led` card is one line of two sentences; there is no third sentence to crop

Script :55, :206, :224. The `box` line (erb:1120) is "The stick went home in Ross's box." plus one long sentence ending "and on Monday he starts at a competitor." The script quotes it with an ellipsis after "wipe" and says the "third sentence" is cropped. A wrapped paragraph cannot be cropped mid-sentence without masking, and M15 allows nothing drawn that the game does not draw. Fix: say the whole line is in frame (it is true and it is the episode's stake), and let M1's chip or v34 stop the competitor clause from bleeding into the next shot. Also name the card's own situation label, "Ross's USB stick" (erb:1113), which helps the silent read.

### m5. The reply-board does not "fill"; the replies are there the moment Send is pressed; do not mask the counter

Script :56, :207, :225, :237. Send calls `this.model.send(); this.render();` (`reply-board-minigame.js:145`): the board stage draws every row at once, "Number 3 Not interested." and "Number 5 Who is this?" included, with "Read" on 2, 6 and 7 (`reply-board-model.js:171-181`). "v35 on the board as the replies arrive" and "hold the board until both replies show" describe an animation that does not exist. The counter "On your list: n of 8" and the pips sit straight under the heading, above the rows (`reply-board-minigame.js:150-155`), so cropping them while keeping the heading is not possible, and masking them "with the panel's own background colour" is drawing over the game (M15). Fix: describe the board as appearing on Send; crop below the pips (losing the heading "The replies") or keep the counter in frame, which is plain English from the attacker's side and not a score. No mask.

### m6. v35 says the attacker's goal but not why a reply matters; the episode has the better line (O2)

Script :90, :120, :148. v35 "A reply is what you're waiting for." is close to a tautology over a board that already shows replies. The episode says why: "Still a reply. You know this number is read and answered, so it stays on your list." (erb:829); the minigame calls any reply a foothold (`reply-board-minigame.js:5`). Suggested v35: "Any reply keeps them on your list." (7 words, caption "Any reply keeps them\non your list." 20, 13). Said over "Not interested.", it carries the surprise that even a refusal helps the attacker. It is also shorter, which helps M1's longer v34. Optional: keep the asks fieldset in frame ("Lend me your login for an hour", "Email me the client list", erb:807-816) so the method shows too.

### m7. The cooler clip can be settled now

Script :107, :227. In the conversation view Craig's line is the ink line with `#delivery: conspiratorial, low` (ink:26), and the cache entry with that delivery is `aa13cbbb3b7a2dea6b093b8c9d50dfe0` (2.568 s; its `.json` carries `"delivery": "conspiratorial, low"`). `d57d5a8a...` (no delivery) is the world bark (erb:2844). Name `aa13cbbb` and keep "log which one plays" as a check.

### m8. Cooler entry route: the script names the roundabout path and misses its conditions

Script :227. The script waits for the re-ask "15 s after entering the open plan" (erb:2838-2851). That mapping fires on `room_entered:open_plan`, so it needs the take to leave and re-enter after `ca16_cooler_done` goes true (5.5 s after the exchange's fifth line, erb:2921-2927), and it needs `ca16_craig_asked` false. The direct path is simpler: 6 s after the exchange's fifth line, in the same visit, Craig asks "She'd know, wouldn't she? What do you reckon?" with an ask cue (erb:2881-2895, `ca16_craig_asked_l5`). Either way the exchange must be heard inside 30 s of entering, or the pre-exchange ask fires first (erb:2822-2836, the "You heard?..." variant) and the conversation opens on that line instead. Fix: record `t24` on the direct path straight after `t20` (one run, one entry), state the 30 s condition, and keep the re-entry route as the fallback.

### m9. Wording: "him" on its own, "two leavers", and the rumour as the "deliberate" kind

- v33 "The client notes walk out with him." (:88, :146): heard straight after "Your last day.", "him" has no spoken referent; the card names Ross, but only for a viewer who reads it. "The client notes walk out with Ross." (7 words, caption "The client notes walk\nout with Ross." 21, 14) is clearer aloud and still true (erb:1120).
- :37 calls the hook "a rumour about two leavers". Samira is not a leaver; her week was her father in hospital (erb:1018). Say "a rumour about a leaver and a colleague".
- The thread (:24) files "a rumour passed round" under the deliberate kind of insider risk. The episode does not: the rumour is the wrong way to handle a worry ("leave suspicion of colleagues out of it", erb:979). Rewrite the thread as: harm from people with access, mostly careless (the leaver's notes, the client list), sometimes deliberate (an offer for your access); the habit is to keep the firm's data where it belongs and take facts, not a rumour, to the right person. Not spoken, so minor.

## 3. Checks that pass

- **Hook line and audio (T6).** The exchange knot `ca16_cooler_talk` opens on Craig's "Ross and Samira, both in with HR." (ink:51), and `tts_cache/ca16_insider_risk/4473d0ff981837ea20822ce39000b1ae.json` holds exactly that text, Craig's voice (Fenrir), no delivery tag (exchange lines carry none, ink:50). It is what plays when the exchange starts (erb:2795-2801, gated on `ca16_w2_live`).
- **Is gossip a fair hook for insider risk?** Yes. The brief itself opens the episode on it: "A colleague is leaving on Friday and the office is talking." (erb:5). The rumour appears in the mistake stage (erb:691-706), on the concern form's conclusion chips (erb:906-917) and at the cooler, and the cut pays it off at the end (T7). Covering the title, "two colleagues, both in with HR" hints at suspicion of insiders, which is the episode's angle: the trailer is not chosen for cached audio (T6). Only M2's "she" needs fixing.
- **Reply-board as the attacker seat (S2, S3, T9).** Real and unique to this episode: "Your offer", the offer text, "Send to all eight" (`reply-board-minigame.js:25-27`, erb:768), eight rows with replies at 3 and 5 (erb:770-806). The attacker's goal line is erb:850. Two attacker-voice imperatives/second-person lines (v34, v35). The `only` claim is backed by a real seat.
- **USB stick and "A week later".** Item, receptacle, global and card all as specified (see R1 B2 above). The card heading "A week later" is `flipHeading` (erb:968).
- **Copier.** "Client list (spare copy)" (erb:3324-3325) dropped in "Confidential bin by the copier" (erb:3305-3306) sets `waste` (erb:2201-2206); the debrief calls that fine (erb:1048). v36 is the `found` outcome's sentence (erb:1053), said over the safe action, so it states the risk without claiming an outcome the shot did not cause.
- **Cooler.** Three replies, the tempting one real and argued (S6, ink:38, erb:1033). No narrator over Craig (M9). No verdict, tick or score in frame.
- **Report.** "Raise a concern" (erb:926-927); the form's required fact is the offer (erb:874-878) and its guidance says "Offers go in the report" (erb:924), so v26 is true over it.
- **Wording.** No em or en dashes in the script; no "exercise", "authorised", "audit", "test" or "scope" in VO, chips, tabs or cards; UK English; no "Break Escape" on screen; CTA exact. Every spoken line reads naturally aloud. Mishearing risk is low: nothing is spoken on the close tagline, and no line has a near-homophone at a key word (R1's "week/weak" line is gone).
- **"Also inside" chips** name topics in the episode and repeat no featured beat (S5), apart from m2's citation.

## 4. Rubric (CA_FUN_USP_RUBRIC.md), the trailer as a sell of the episode

Scored as r4 rev R1 is written. "After fixes" assumes M1 to M3 and m6. F6 is not a trailer measure.

| Item | Now | After fixes | Evidence |
|---|---|---|---|
| F1 hook | 3 | 3 | The rumour in the first 3.4 s, the episode's own opening situation (erb:5), definition by 18.5 s |
| F2 challenge | 2 | 2 | The cooler has a reasonable wrong reply (ink:38, erb:1033); the desk drop is a believable mistake. The rest is shown, which suits a trailer |
| F3 agency | 3 | 3 | Stick into the box, then its card (erb:1120); the cooler pick under v28; the copier drop |
| F4 living world | 3 | 3 | Hook, office, Ross's desk, copier and the cooler: about 46% of the cut in the world, custom sprites wired |
| F5 pace | 3 | 3 | 72 s, shots of 3.4 to 9.3 s (timing review to confirm) |
| O1 attacker shown | 2 | 3 | Goal (a reply) and method (one offer to eight) are on screen, but who the attacker is goes unsaid and can be read as Ross (M1) |
| O2 reasoning | 2 | 3 | v35 states the goal, not why a reply helps; erb:829 says it (m6) |
| O3 transfer | 3 | 3 | One lesson, v28, over the pick with the cue in frame |
| O4 tone | 2 | 3 | No fear language and Samira is never accused, but the Ross-then-offer order invites blaming the careless leaver (M1) |
| A1 accuracy | 2 | 3 | Specs now match the game, with exceptions: the offer chip reverses the order (M3), the copier timer (m3), the card crop and the board "filling" (m4, m5) |
| A2 safe takeaway | 3 | 3 | Offer at pattern level (erb:709, :768); proportionate advice |
| P1 practice / outcome | 3 | 3 | The copier habit (before the 60 s nudge, m3) and the desk's bad-path card |
| **Total** | **31 / 36** | **35 / 36** | The script's self-score (34, :274) is two points high on O1/O4 and one on A1 |

Against ca13 r8: ca13 names the seat aloud ("First, you play the attacker.", red card), opens the defend half on the same email under "Now it's aimed at you", and ends on a colleague's question that stands on its own. r4 now has all three shapes and more world footage than ca13. It falls short on the first (M1: the seat is never named and the "their" points the wrong way), and slightly on the second and third (M3, M2). All three are chip or one-line fixes; none needs a new take.
