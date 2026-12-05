# ca16 trailer script r4, review R3 (sell and truth)

Reviewed: `docs/video/scripts/ca16_trailer_script_r4.md` at f9ab059edb (rev R2 applied), against the R2 sell review (`ca16_trailer_script_r4_review_R2_sell.md`), `docs/video/recipes/ca-trailer-rules.md` (T1-T11), `scenarios/ca16_insider_risk/scenario.json.erb` ("erb"), `scenarios/ca16_insider_risk/ink/craig_pickering.ink` ("ink"), `public/break_escape/js/minigames/reply-board/reply-board-minigame.js` and `reply-board-model.js`, and the CA fun/USP rubric. Bar: `ca13_trailer_script_r8.md`. Seconds, caption counts and gates are left to the parallel timing delta review. "Script" line numbers are the r4 file.

Counts: **0 B, 0 M, 5 m.**

## 1. R2 sell majors: are they fixed, and true?

| R2 id | Verdict | Evidence |
|---|---|---|
| M1 seat switch | Fixed, and true | Chip `NOW YOU'RE THE OUTSIDER` (script :56, :195) and v34 "Now you're the outsider. Send one offer to eight staff." (:89). The first words heard on the reply-board now name who you are, so the competitor clause on the `desk_led` card (erb:1120) no longer bleeds into the next shot. "Outsider" matches the game's own words for that seat: the beat is `outside_offer` from "An unknown contact" (erb:708-709), security "handles outside offers" (erb:924), the reported offer is "an outside offer to buy access" (erb:462-463), and the reply-board "sits behind an outside offer" (`reply-board-minigame.js:3-4`, `reply-board-model.js:3`). "Eight staff" is the eight rows and "Send to all eight" (`reply-board-minigame.js:27`, erb:766-807). The game never uses the noun "outsider", but it is the plain word for what the seat is, and the panel's "That offer came from someone. Take their seat" (erb:958) says the same. No conflict with Ross: he is "a genuine leaver" (erb:571) and never sends anything |
| M2 Sofia chip | Fixed, and true | Hook chip `CRAIG, TO SOFIA IN HR` (:51, :195). The exchange is Craig to Sofia (ink:51-56); Sofia is "Quayholt's HR adviser" (erb:3043). "She'd know" (ink:26) now has a referent for a muted viewer. See m4 for the end chip |
| M3 order | Fixed, and true | Offer chip `YOU WERE ONE OF THE EIGHT` (:57, :195), resting on "Earlier this week you sent that offer to security. From this seat, you were number 7." (erb:852). The game's order (offer card in `mistake`, reply-board in `play`, erb:658-665, 707-721) makes "were" exactly right; the T4 paragraph (:68) now says so. It also gives the cut a small twist after the board, which sells the seat switch better than R1's "now it lands on you" did |

## 2. Findings

### m1. "Clear your desk" reads as a dismissal in UK English, next to a hook about HR (O4, T11)

Script :87, :119, :129, :147.

v32 "Your last day. Clear your desk." is the episode's own wording (erb:945), so it is true. Heard cold, though, "clear your desk" is the UK idiom for being sacked, and the cut has just opened on "Ross and Samira, both in with HR." A casual viewer can take the two together as "Ross was fired", which feeds the rumour the episode warns against and is not what happened (he is leaving for a new job, erb:1120; "a genuine leaver", erb:571). The chip `YOU'RE ROSS, THE LEAVER` softens it but does not cancel the idiom. Aloud the line is otherwise clear and impossible to mishear.

Fix (optional, fixer's call): "Your last day. Pack up your desk." (6 words, same count and stop; caption "Your last day.\nPack up your desk." 14, 17), reserve "Last day. Pack up your desk." Cite erb:945 as the source, paraphrased. If the episode's words are preferred, keep v32 and record the choice.

### m2. Two chips repeat the line on screen with them; `INTO THE CONFIDENTIAL BIN` earns its place, `CLIENT LIST ON THE COPIER` no longer does (T8)

Script :58, :59, :195.

- `YOU'RE ROSS, THE LEAVER` (desk_seat, 0 to 2.3 s): **helps.** It is the only thing that tells a muted viewer whose desk this is, ties the shot to the hook's "Ross", and states his status without blame. Keep.
- `INTO THE CONFIDENTIAL BIN` (copier, 5.0 s to the cut): **helps.** v36 states only the risk; this chip names the safe action, and "confidential" is what tells a viewer it is not an ordinary bin. The game's label "Confidential bin by the copier" (erb:3306) may not be readable at the hover size, so the chip is not redundant. Keep.
- `CLIENT LIST ON THE COPIER` (copier, 0 to 5.0 s): **clutters.** It was added before v36 named the paper (R1 timing M5). Now the burned caption "A client list on a / copier is for anyone / who walks past." is on screen at the same time and says the same words, so the corner and the bottom of the frame repeat each other for five seconds.
- `NOW REPORT IT` (report) sits over the caption "Now you report / that offer." and the panel heading "Raise a concern": three ways of saying one thing in 3.4 s.

Fix: replace the first copier chip with the choice, mirroring the desk shot's `HIS BOX, OR THE HANDOVER?`: `LEAVE IT, OR BIN IT?` (20). It is true (left on the tray, Sofia finds it, `found`, erb:1052-1053; binned, `waste`, erb:1047-1048) and gives S6 a second visible choice. Drop `NOW REPORT IT` or keep only the `DEFENDER` tab on that shot.

### m3. The "on purpose" half rests on the offer text being read under a three-line caption (T1, T3)

Script :29, :56, :149, :209.

v20/v21 define insider risk as harm from "people who already have access ... sometimes on purpose", and the next deliberate beat puts you in an outsider's seat. The link (the outsider is buying an insider's access) is carried by the offer on screen, "We pay people at firms like yours for remote access" (erb:768), until v3 says it aloud 11 s later. During v34 that offer shares 3.4 s with the chip, the `ATTACKER` tab and v34's three-line caption. The framing row for `their_seat` (:209) lists "offer and button" but, unlike the copier row (:212), does not say they sit above the caption's footprint.

Fix: add to the `their_seat` framing row: "the offer line and Send sit above the three-line caption footprint (lowest 26%) in every aspect; set the centre so they do." No VO change needed; v3 closes the link either way.

### m4. `HE ASKS YOU ABOUT HR` is a little off what Craig asks

Script :34, :60, :195, :290.

Craig asks what you reckon about Ross and Samira ("She'd know, wouldn't she? What do you reckon?", ink:26, after Sofia refuses, ink:53). He is not asking about HR. The chip does give "she" a referent, which was R2 M2's point, and the hook chip already names Sofia. A viewer may read it as a question about HR itself, which blurs the S6 choice that follows.

Fix (pick one): `NOW HE ASKS YOU` (15), R2's original suggestion, now that the hook chip carries Sofia; or `HR WON'T SAY. HE ASKS YOU` (24), which keeps the referent and states the dynamic. Update :34 and the truth note at :290.

### m5. Record where the 67.415 s hit now lands

Script :43, :61.

Judged from the sell side, the lost alignment does not matter. The stage-2 change is a text swap on the same close card, not a picture cut, and the hit is of middling strength (0.56). ca13 r8 accepted a similar off-hit cut (its "Accepted open item"). The fix to M1 is worth far more than the hit. On the estimate the hit lands about 3.6 s into `only` (63.774 + 3.64 s), near "play the attacker", which could sync better than the old cut did.

Fix: after the edit is built, note in the edit list which word of `only` the 67.415 s hit falls on; if it falls on "attacker", record it as a landed hit. No change to the cut.

## 3. Checks that pass

- **Lines to voice, read aloud.** v33 "The client notes walk out with Ross.", v34, v35 "Any reply keeps them on your list." and v36 "A client list on a copier is for anyone who walks past." read naturally aloud, use UK English, and have no near-homophone at a key word. v34's two sentences have a natural stop; "outsider" is distinct and pairs well with the title word "insider". v35's "them" is clear over a board of numbered replies. v36 without "left" loses no meaning. Only v32 has a connotation problem (m1).
- **Blame (O4, T11).** Ross is "the leaver you play" (chip), v33 states where the notes went, and the card in frame says "Nobody meant any harm" (erb:1120), matching erb:571. With M1 fixed nothing ties Ross to the offer. Samira is never accused; the cut shows the rumour being sent to a manager, not proved or disproved, which is what v28 asks. "Walk out" is the usual phrase for data leaving a firm and accuses no one.
- **Lesson (T1-T11).** T1: v20/v21 define the term in nine plus five words over the office. T2: one lesson, v28 (erb:629, 979, 1023), said once over the pick. T3: the thread (:24) covers every beat; desk and copier are the careless kind, the reply-board and offer the deliberate kind, the cooler the rumour. T4: met by M3's chip (erb:852). T6: the hook is the topic. T7: the last cast line is answered by the pick and v28 before the close. T8: no game furniture in VO; "outsider" and "leaver" are plain words. T9: the reply-board is ca16's own image. T11: every new line cites its source (:129-136); "sometimes on purpose" follows the brief (erb:5) and the erb:979 mismatch stays in the episode-changes table.
- **Seat labels.** `ATTACKER` tab, outsider chip and v34 together make the switch read with the sound on or off; `DEFENDER` plus `YOU WERE ONE OF THE EIGHT` makes the return read. No middle card is needed (owner question 1).

## 4. Rubric (CA_FUN_USP_RUBRIC.md), the trailer as a sell of the episode

Scored as r4 rev R2 is written. All 13 items, so the total compares with ca13's last scored sell review (r5 review R4: 29 to 32 of 39; r6 to r8 re-timed only). F6 is scored on what the trailer invites, as ca13's was.

| Item | ca16 r4 R2 | ca13 (shipped) | Evidence |
|---|---|---|---|
| F1 hook | 3 | 2 | The rumour at 0.1 s with Sofia named (ink:51, erb:3043), the episode's own opening situation (erb:5); ca13 named its seat only at 16.6 s |
| F2 challenge | 2 | 3 | The cooler's tempting reply is visited before the safe pick (ink:38, erb:1033); the desk drop is a believable mistake. ca13 showed two thinking moments (reveal and pick) |
| F3 agency | 3 | 2 | The stick into Ross's box followed by its "A week later" card (erb:1120); the cooler pick with v28; the copier drop. ca13's pick had no visible outcome |
| F4 living world | 3 | 2 | Hook, office, Ross's desk, copier and the cooler: about 44% of the cut in the world, with named staff (Craig, Sofia, Ross) |
| F5 pace | 3 | 2 | 74.1 s, shots 3.4 to 11.4 s, cards about 24% (ca13 34%) |
| F6 want to play | 2 | 2 | "Now you're the outsider. Send one offer to eight staff." pulls; not measurable beyond that |
| O1 attacker shown | 3 | 3 | Seat named aloud and in the chip; the offer sent to eight, the replies, the goal (erb:829, 850) |
| O2 reasoning | 3 | 2 | v35: any reply, even a refusal, keeps you on the list (erb:829), over "Not interested."; "firms like yours" says why staff are targeted (erb:768) |
| O3 transfer | 3 | 3 | Cue (a colleague passing on a theory) and action (take it to your manager) on screen, v28 over the pick |
| O4 tone | 3 | 3 | No villain: Ross careless, the offer clearly an outsider's, Samira never accused, no fear language. m1 is a small risk, not a lapse |
| A1 accuracy | 3 | 3 | Every shot, chip and line checked against erb, ink and the reply-board code; "outsider" and "you were one of the eight" are true |
| A2 safe takeaway | 3 | 3 | Offer at pattern level (erb:709, 768); proportionate advice |
| P1 practice / outcome | 3 | 2 | The copier habit before the first nudge (erb:242-253, 2201-2206) and the desk's bad-path card; ca13 showed no outcome |
| **Total** | **37 / 39** (35 / 36 without F6) | **32 / 39** | No item at 0; A1 at 3. Lower items: F2, F6 |

Against ca13 r8: ca16 now has all three of ca13's shapes (the seat named aloud at the switch, the defend half opening on the first half's trick, a closing question answered before the card) and beats it on world footage, a shown consequence and the hook. The R2 self-score of 35 / 36 (:277) stands. None of the minors above changes a score if left; m1 and m2 are the two worth taking before voicing, since m1 changes a line still to voice.
