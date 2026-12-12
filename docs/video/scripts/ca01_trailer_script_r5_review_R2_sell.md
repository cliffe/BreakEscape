# ca01 trailer script r5 (rev R1): R2 sell and truth review

27 Nov 2026. Reviewed: `docs/video/scripts/ca01_trailer_script_r5.md` against `docs/video/recipes/ca-trailer-rules.md` (S and T), `scenarios/ca01_invoice_fraud` and `scenarios/ca01_invoice_fraud_defend`, read as a general viewer with no security background. Independent of the R1 reviews, which were not opened; the script's own "R1 dispositions" table was read as part of the script. Timing figures below use the script's gate (0.57 s a word) and are for the timing reviewer to confirm.

Counts: **0 Blocker, 1 Major, 7 minor.**

Paths below are under `scenarios/`; `att` is `ca01_invoice_fraud/scenario.json.erb`.

## Verdict

It sells, and it is clearly the better script. A viewer comes away able to say what invoice fraud is, that they get to write the scam email themselves, and what to do about it (ring back on a number you already hold). Every spoken and on-screen claim checks out against the episode. No trade wording is in the trailer's own text.

The weak part is the first 20 seconds. The film's one selling point, "you play the attacker", arrives at 20.0 s, behind a silent inbox, the brand card and 11.5 s of one still email. That is later than the round-4 cut managed (15.6 s) and it is the stretch where a viewer decides whether to keep watching.

## Truth check: every claim, against the episode

| Claim | Where | Evidence | Result |
|---|---|---|---|
| v20 "An email says your supplier's bank account has changed." | define | `att:240` subject "Our bank details have changed (no rush)"; `att:242` body | True |
| v21 "Pay the new account, and the money is gone." | define | `ink/adaeze_okafor.ink:37` "the money was gone that same afternoon"; for the email on screen, `att:268` "you'd pay it to the sender's account, and Pennine would still be waiting to be paid" | True |
| v2 "First, you play the attacker." / card / `ATTACKER` tab | attack | `att:350-357` stages osint, write; `att:370` `maxMessages: 1`. The learner builds and sends one email (S3 passes) | True |
| v3 "Their own website names the supplier." | research | `att:636-643` "Harlow Packaging Ltd has supplied our cartons since 2019 ... Derek Mason, derek.mason@harlowpackaging.example" | True |
| v4 "Write the email as the supplier." | build | `att:487-502` From line takes sender name and address; `att:509-510` the bank-change line | True |
| v4b "Real details make it harder to spot." | build | `att:764` "carries Derek Mason's real Harlow address, so it reads as the supplier she trusts"; `att:649-656` open invoice INV-2217 | True |
| v5 "Then send it." | send | `att:370` | True |
| v22 "She thanks you, and updates the account." | reply | `att:776` "Thanks Derek, I'll get the payee details updated before we run payment."; `ink/adaeze_okafor.ink:37` "went onto the supplier file" | True (a promise on screen, done in the ink) |
| v23 / card "Now it lands on you" | defend | `att:380` `flipHeading` | True, but see m3 |
| v24 "It's polite. It says no rush." | calm | `att:240`, `att:242` "there's no rush at all" | True |
| v25 "The address is one hyphen out." | calm | `att:237` `accounts@pennine-oatmills.example`; `att:265` "Pennine's real domain is pennineoatmills.example; this one puts a hyphen" | True; wording, see m2 |
| Lesson (Adaeze) | lesson | `ink/adaeze_okafor.ink:35`, caught branch | True, exact |
| Hook "six unread rows", calm item is row 4 | hook | six messages at `att:134-327`, in order: Harlow invoice, look-alike bank, PO Pennine, Pennine calm (`att:234`), CEO, Marsh End | True |
| Chip "Look-alike addresses" | close | `att:170` `brightwel1foods.example` | True; choice, see m5 |
| Chip "Fake requests from the boss" | close | `att:273-281`; `att:297` "The name is the chief executive's" | True |
| Chip "A bank change done right" | close | `att:309-317` "I rang them on the number in our supplier file" | True |
| Chip `11:30 · NO RUSH` | calm | `att:241` `"time": "11:30"` | True; see m4 |
| v30 "The only ... where you play the attacker first." | close | Fixed S4 line; the episode has an attack seat | Passes S4 |

S2 word search over VO, cards, chips, tabs and captions (audit, authoris, booked, test, scope, red team, pen test, exercise, engagement, assessment): no hits. The in-game stage strip reads Brief, Research, Write, Your message, Defend (`public/break_escape/js/minigames/episode-runner/step-strip.js:15`), none of them trade words. The script already keeps the "Authorised exercise" email (`att:592-593`) and the brief (`att:5`, `att:379`) out of frame.

## Findings

### Major

**M1. The pitch arrives at 20 s, behind a silent hook and 11.5 s of one still email.**

Quote: beat 1 "none (game sound only)"; beat 3 "`define` ... 11.50"; beat 4 "20.00–23.00 ... You play the attacker".

Evidence: `ca01_trailer_script_r5.md:31-34`. The round-4 script put the red card at 15.6 s (`ca01_trailer_script.md`, row `red_card`). In r5 the first 20 s is an inbox with no voice (3.0 s), the brand card (5.5 s) and one email held for 11.5 s under two lines. The same Pennine email then returns for `calm` and `choice`, so it fills 26.0 s of 72.5 s (hook 3.0, define 11.5, calm 8.5, choice 3.0), against 17.0 s for the attack the film is selling (research 3.5, build 6.5, send 2.0, reply 5.0). The six reused clips measure about 0.41 s a word (v4: 6 words, 2.448 s), so the new 9-word lines will probably land near 3.7 s each and the `define` hold will have around 4 s of dead air on top.

A second, smaller gap sits in the same place: v20 and v21 never say the email is a fake. T1 asks for "who does what to you". A viewer can infer it from "the money is gone", but one word settles it.

Fix: put the topic line over the hook, and keep `define` for the cost. This also answers owner question 1 without a new take.

| # | Beats | Time (s) | Dur | Shot | Narrator |
|---|---|---|---|---|---|
| 1 | 10 | 0.00–5.00 | 5.00 | hook, `t07` from 0.8 s before `click-calm` (limit 5.0) | **v20** |
| 2 | 11 | 5.00–10.50 | 5.50 | open | v1 (unchanged) |
| 3 | 14 | 10.50–17.50 | 7.00 | define, one crop: the body lines about the new account | **v21** |
| 4 | 6 | 17.50–20.50 | 3.00 | attack card | v2 |

Everything after moves 2.5 s earlier. Total 70.00 s = 140 beats, inside M10's 70 to 75 s. The Pennine email falls from 26.0 s to 23.5 s, and the unvoiced still stretch goes.

Replacement lines:

- v20: "An email says your supplier has changed bank." 8 words, 0 stops, rate read 4.56 s, stops read 3.96 s. Start 0.10, end 4.66, cut 5.00, gap 0.34, pass. This is the script's own reserve wording. Caption "An email says your\nsupplier has changed bank." (18, 26). It has no shorter reserve of its own, so write one before voicing: "Your supplier emails: new bank details." 6 words, 3.42 s, gap 1.48 s; caption "Your supplier emails:\nnew bank details." (21, 17).
- v21: "It's fake. Pay the new account and the money is gone." 11 words, 1 internal stop, rate read 6.27 s, stops read 5.75 s. Start 10.70, end 16.97, cut 17.50, gap 0.53, pass. Caption "It's fake. Pay the new\naccount and the money\nis gone." (22, 21, 8). Reserve: the current v21, "Pay the new account, and the money is gone." 9 words, 5.13 s, gap 1.67 s.

`t07` already supports this: the list is held 1.5 s before the click, so the hook shows 0.8 s of inbox, the click, then 4.2 s of the open email under the line.

### Minor

**m1. The term "invoice fraud" is never spoken.**

Quote: change 1, "'This episode: invoice fraud.' is gone." The title shows only on the open card while v1 talks about the brand (`ca01_trailer_script_r5.md:32`).

Evidence: T1, "the topic shot carries the name and a definition". A viewer who looks away during the card never connects the name to the email.

Fix: no re-voice. Change the `define` corner chip from `THE PAYMENTS INBOX` (18) to `WHAT IS INVOICE FRAUD?` (22). Keep `THE PAYMENTS INBOX` on the hook.

**m2. "One hyphen out" can be heard as a hyphen missing.**

Quote: v25 "The address is one hyphen out."

Evidence: `att:265`, the fake address adds a hyphen. "Out" suggests one was left out, and the viewer has no genuine address on screen to compare.

Fix: "The address has one extra hyphen." 6 words, 0 stops, 3.42 s, same window: start 48.10, end 51.52, gap 0.48 (times before the M1 shift). Caption "The address has\none extra hyphen." (15, 17). Keep the reserve "One hyphen is wrong." (4 words).

**m3. "Now it lands on you" is followed by an email the viewer has already seen.**

Quote: beat 9 "Now it lands on you", then beat 10 "`t07_calm_item`: the Pennine Oat Mills email".

Evidence: in the episode "it" is the learner's own email (`att:381`, "This is the email you just sent"). In the trailer "it" is the Pennine email from the opening, which the viewer met before writing anything. R1's timing fix removed "This one" from v24, and with it the only word saying this is a different email.

Fix: v24 "This one's polite. It says no rush." 7 words, 1 internal stop, rate read 3.99 s, stops read 3.77 s. Start 43.70, end 47.69, v25 at 48.10, gap 0.41, pass. Caption "This one's polite.\nIt says no rush." (18, 16). Reserve: the current 6-word v24.

**m4. The `calm` chip carries a time that means nothing to a viewer.**

Quote: "calm: `11:30 · NO RUSH` (15)".

Evidence: `att:241` is only the email's timestamp. T8: words a viewer understands with the game unseen.

Fix: `SAME TRICK, NO HURRY` (20). It also says the T4 link out loud on screen.

**m5. The first chip repeats what the cut has just shown.**

Quote: "Look-alike addresses | 20".

Evidence: v25 is a look-alike address (`att:254`, flag `lookalike_domain` on the featured item). The script argues it points at a different email (`att:170`), but a viewer reading "Also inside: Look-alike addresses" ten seconds after the hyphen sees nothing new.

Fix: replace it with "Urgent payment requests" (23), `att:173` "Updated bank details, please action today". It is the opposite of the featured calm item, so the row shows width.

**m6. "Their" in v3 has no one to point at.**

Quote: v3 "Their own website names the supplier."; chip `THEIR OWN WEBSITE`.

Evidence: the target, Brightwell Foods, was last named on the open card about 15 s earlier and never in VO. v3 is a cached clip, so leave the line.

Fix: chip `BRIGHTWELL'S OWN WEBSITE` (24).

**m7. No human voice until 55 s.**

Quote: "Not used: `t01_gwen_hook` ... `t03_adaeze_flip`".

Evidence: the round-4 cut had Gwen at 0 s and Adaeze at 35 s; r5 has one cast line, at 55.0 s. The reasons for dropping both are sound (T6, T8), and Adaeze's reply is on screen as text at 35 s, so this is a cost to accept, not a fault. No change asked. If a later round finds the middle flat, the reply shot is the place for a voice.

## The questions in the brief

- **Does it sell?** Yes from 20 s on. The build, send and reply run is the strongest 17 s in the batch for a lay viewer: "She thanks you" is funny and a little chilling. The opening needs M1.
- **Attacker then defender: clear and fun?** Clear. The red and blue cards, the seat tabs and "Now it lands on you" do the work. m3 tidies the one loose join.
- **Trade wording?** None in the trailer's own text.
- **Does the hook earn its place?** As written, only just: a silent inbox passes T6 if the viewer reads the subject line in under 3 s. With v20 over it (M1), yes.
- **Does the close land?** Yes. Adaeze's "the wrong account never sees a penny" closes the loop the `define` line opened ("the money is gone"), and the pointer stopping short of Trust sets it up. The close card then has something to read while v30 plays.
- **Better than the shipped cut?** Yes, on every count but pace. Round 4 named the topic without explaining it, said "It landed.", spent 14.7 s on a tally and a 1-for-l puzzle, and told the viewer to watch for "a rush" while the episode's best item has none. No ca01 video log exists and the rules doc records the render as unconfirmed (`ca-trailer-rules.md:207`), so the comparison is with `ca01_trailer_script.md` and its edit lists.

## Owner questions: recommended answers

1. **Hook with no voice.** Don't keep it silent, and don't bring Gwen back. Speak the topic line over the email arriving (M1). No new take, and T6 passes on picture and sound together.
2. **Naming the tell.** Keep v25, reworded as m2. By then the viewer already knows the email is a fraud, so hiding the tell protects nothing; what the hyphen adds is the reason to ring ("you would never spot that"). S7 allows it.
3. **"The only..." over card or footage.** The card. Seven seconds of a still, finished forged email is a dull picture and sits close to S7's "full worked lure". The card gives the chips their reading time.
4. **Chips.** Change one: "Urgent payment requests" for "Look-alike addresses" (m5). Keep "Fake requests from the boss" and "A bank change done right".
5. **Old clips.** Agreed. With this review's fixes the count stays at eight lines to voice (v20, v21, v22, v23, v24, v25, v30, v31) and six reused; v3 stays cached and is helped by a chip (m6).

## Not checked

- No take, clip or render was watched; the new takes do not exist yet. Frame claims (tally hidden, buttons out of crop, the account digits unreadable) are for the frame check.
- The gate arithmetic for the M1 layout was done by hand at the script's rates and needs the timing reviewer's pass, including the 0.10 s start on the hook line.
