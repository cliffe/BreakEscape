# ca01 trailer script r7: R4 delta sell-and-truth review

27 Nov 2026. Delta review of `docs/video/scripts/ca01_trailer_script_r7.md` against `ca01_trailer_script_r6.md`, its R3 dispositions table, and the findings (only) of `ca01_trailer_script_r6_review_R3_sell.md`. Rules: `docs/video/recipes/ca-trailer-rules.md`. The script is not edited by this review. The R3 timing review was not opened.

**Counts: 0 Blocker, 0 Major, 5 minor.**

**Verdict:** ready to voice. All seven R3 sell findings are either fixed as the reviewer wrote them or declined with a stated reason that holds. The fixed lines are exact: "The only security awareness training where you play the attacker first." and "Learn on Hacktivity.co.uk". Nothing in the trailer's own text uses audit, authorised-test or red-team framing, and the `t08` hide list covers every such string the script cites. The five minors are about robustness of the take checks and two small readings a muted viewer could get wrong. None changes a time or a spoken word, apart from the optional chip in m3.

Gate used (M3): rate read = words x 0.57 s; stops read = words x 0.495 s + 0.3 s per internal stop; the longer governs; 0.30 s clear before the next line or cut.

## 1. R3 findings: fixed?

| R3 finding | Fixed in r7? | Check |
|---|---|---|
| M1 v21 "It's fake." follows the brand line | Yes | v21 is "The email's fake. Pay that account and the money's gone." exactly as the review wrote it. 10 words, 1 stop, governs 5.70 s, 10.70 to 16.40, cut 17.00, gap 0.60 s. Caption 17/20/17. Reserve 8 words, governs 4.56 s, gap 1.74 s. Heard without the picture, "The email" now points back at v20 "An email says...", and the cut back to the email is at 10.50 s |
| m1 "This one's polite." contrasts with nothing | Yes | v24 "This one doesn't push. It says no rush." 8 words, governs 4.56 s, 40.70 to 45.26. v25 at 45.60, ends 49.02, gap 0.48 s. Both gaps pass (0.34 and 0.48). Reserve "No pressure. It says no rush." kept. Truth: `att:240`, `att:242`, `att:266` |
| m2 Who is "She"? | Yes | Chips `THE FINANCE MANAGER REPLIES` (27) and `ADAEZE, FINANCE MANAGER` (23). Adaeze is "Finance Manager" in the contact record (`att` mailClient contacts) and the target of the email (`att:5`, `att:379`). No VO or time change |
| m3 Nothing points at the hyphen | Yes | A timed `shot.masks` bar under `pennine-oatmills` from 5.10 s into `calm`. The Masks primitive exists (`tools/video/remotion/src/components/Gameplay.tsx:50`, fields x, y, w, h, from, to, color) and draws inside the scaled picture. It marks the 16-character domain, not the single hyphen: see m4 |
| m4 Chip 3 is the lesson again | Yes | "When a bank change is real" (26). Marsh End Eggs item, `att:309-317`: a bank change confirmed by phone. It is the real case, not the lesson's wording |
| m5 "Their own website" follows "the attacker" | Yes | v3 "Brightwell's website names the supplier." 5 words, governs 2.85 s, 20.20 to 23.05, gap 0.45 s. Truth: `att:636-643`. The cached clip is now the reserve. Cost: one more line to voice (9, up from 8) |
| m6 The film never shows the office | Declined, reason holds | I checked the claim. `t05_adaeze_end.trimmed.markers.json` has `walk-start` 2007 ms, `walk-end` 2840 ms, player in `training_room`, so the only walk-up is 0.83 s. The reviewer's own unknown (is there clean room footage?) is answered: no. Left for the render review, which is the right place. Carried forward below as a note, not a finding |

Every other R3 claim I re-opened still holds in r7: the lesson line is exact to `ink/adaeze_okafor.ink:35`; the money-gone cost is `ink:37` and `att:268`; the reply text is `att:776`; the look-alike domain is `att:237` and `att:265`.

## 2. What r7 added, and whether it is true

Arithmetic recomputed for every changed or moved line. All pass.

| Item | Result |
|---|---|
| Beats | 10+11+13+6+7+13+4+10+7+18+6+15+21 = 141 = 70.50 s. In range for M10 |
| v20 | 8 words, governs 4.56 s, 0.10 to 4.66, cut 5.00, gap 0.34 s |
| v22, v23 | 3.99 s and 2.85 s, gaps 0.81 s and 0.45 s |
| v30, v31 | v30 60.80 to 67.07, v31 at 67.70, gap 0.63 s; v31 ends 69.41, gap 1.09 s. Stage 1 text is on at 60.80 s, the frame v30 starts. Stage 2 at 67.50 s is 0.2 s before v31, and v30's longest permitted clip ends 67.40 s |
| Caption widths | v1 23/27/13, v21 17/20/17, v24 22/16, chips 27 and 23. All 28 or under |
| Lesson captions | 0.296 + 6.776 x 10/24 = 3.12 s, then 4.81 s, then 7.07 s. Word counts 10, 6, 8 are right |
| Fixed lines | `ca.only` is the three-line split of the fixed sentence; the plate is "Learn on Hacktivity.co.uk" (W3); the opening line is v1 (W4) |
| Tooling claims | `CaVo` does caption `ca_open` shots (`CaVo.tsx` only skips cards and close with `onCard: "hide"`); its header comment is stale, as the script says. `Masks` exists and takes shot-local seconds |

No narrator line sits over a cast line or over the verdict buttons (M9). The only unvoiced shot is `choice`, 3.0 s.

## 3. Framing: audit and authorised-test words, and the `t08` hide list

**The trailer's own text is clean.** I searched the VO, captions, cards, chips, tabs and close-card sections of r7 for audit, authoris, booked, test, scope, red team, pen test, exercise, engagement, assessment, Break Escape and cybersecurity. There were no hits. The header (line 3) says the trailer uses none of the episode wording; that is true. The first half has three attacker-side lines (v2, v4, v5), so S2's two-line minimum is met. The five rows in "Episode text changes requested" log the episode's own wording and block nothing.

**Strings the script cites, and what covers each.** Every one is in the episode and every one is covered.

| String | Where it comes from | Covered by |
|---|---|---|
| "Authorised exercise: Brightwell Foods" (subject) and the body "authorised Brightwell Foods exercise ... In scope" | `att:592-593`, seeded message | Hide 3: the whole `.mail-row` matching `/Authorised exercise\|Red team/i` |
| "Red team lead" and `lead@redteam.example` | `att:587` area | Hide 3 (same row), and the sweep regex `red[- ]?team` matches "redteam" |
| "Red-team analyst" in the builder's "Send as" row | `att:557`, `mail-composer.js:1079` | Hide 2 |
| "Red-team analyst <analyst@...>" in the toolbar | `mail-client-minigame.js:296, 345` (`.mail-account-label`) | Hide 4 |
| "In the red-team seat a lower count is better" | `mail-composer.js:1416`, inside `.mail-redflag-meter` | Hide 1 (the whole panel, selector exists at `:1406`) |
| "Authorised exercise ... In scope" (`scopeNote`) | `att:349`; drawn by `intel-board-minigame.js:164` | Not in frame. The intel board is a child minigame (`osint-browser-minigame.js:932`) and `t02`'s research never opens it. `t08` copies `t02` |
| "Authorised exercise" and "red-team brief" in the kiosk observation | `att:1030` | Not in a `t08` window; the take starts at the kiosk Start press and the shots are inside the browser and mail client |

The defend shots (`t07`) are the inbox-triage minigame, which has no account label and no "Send as". The inbox-triage panel is not the mail client, so the `t08` risks do not carry over.

I found no visible string in the episode that carries the banned words and is missing from the script's list. The only other hit for "audit" is the kit bark "Audit week again." (`att:93`), which is a spoken NPC bark and is not in any shot.

## Minor

### m1. The `t08` text sweep is narrower than S2's list, and runs in too few places

The sweep tests `/red[- ]?team|authorised exercise/i` on `.mail-client` text at `frame:reply-held` and at each build slot. S2's list is wider (audit, authoris, scope, exercise, engagement, assessment). Today nothing in the episode trips the gap, so this is not a live leak, but the sweep is the script's own proof and it should match the rule it proves. It also does not run on the research window (`.ob-root`) or on the `send` frame, which is the one shot built from a different build state.

- Widen the regex to `/red[- ]?team|authoris|exercise|\bscope\b|audit|engagement|assessment|pen[- ]?test/i`. Leave "test" out: it hits "latest" and "contest".
- Run it on `.ob-root` at `note-harlow`, on `.mail-client` at the `send` mark, and on the reply list column.
- Add to the first-still check on `reply`: hiding the seeded row with `visibility: hidden` leaves a blank slot in the list, because the whole list column is inside the 16:9 window. If the blank reads as a missing row, set `display: none` on that row instead. The take already throws on computed `visibility`, so use a check that accepts either.

### m2. `choice` lights Trust with no pointer; keep the unlit still as the default if the glow reads as a recommendation

r6 had the pointer "drift towards Trust" in captures that have no pointer. r7 fixes the contradiction by lighting Trust with the game's own hover style and saying so. That is the honest version. The risk is on the screen: one button glows, nothing explains why, and the chip asks "WHAT WOULD YOU DO?". Many interfaces use a lit button for "selected" or "suggested", and Trust is the one the film has already told the viewer is wrong. A muted viewer could read it as the game's pick.

- Judge on the first still. If the glow reads as hover (a lighter fill and edge, not a selection), keep it. If it reads as chosen, use the plain still: owner question 1 already names it as the other option, so no re-voice or re-take of anything else.
- Do not add a drawn pointer: M15 allows insets of real game assets, and a drawn cursor is not one.

### m3. The research chip repeats v3's caption; give it the idea the caption lacks

On `research` the caption reads "Brightwell's website names the supplier." and the chip reads `BRIGHTWELL'S OWN WEBSITE` (24). Both name the same website at the same moment, and the chip is the cheaper place to say something new. What the shot shows and the VO does not say is that this is public.

- Replace the chip with `WHAT ANYONE CAN READ` (20), or `PUBLIC, ON THEIR SITE` (21). Truth: the brief frames this stage as "what's public about Brightwell" (`att:379`). No VO, no time.
- Optional. If the owner wants the firm named on screen, v3's caption already does it.

### m4. The underline marks the domain, and its colour is the attacker's red inside the defender's half

v25 says "one extra hyphen". The bar sits under all 16 characters of `pennine-oatmills`, so the viewer must still find the hyphen inside it. The bar is `#8c3b2e`, the attacker's red, on the blue-coded defend half. R3 m3 suggested the caption colour.

- Colour: use the caption colour from the edit layer, or the defender blue, so the half's colour code is not broken by the only moving mark in it.
- Reach: the hyphen is one character, about 10 source px wide, so a bar under it alone is 10 by 2 px (30 by 6 at zoom 3) and could be lost. Keep the 16-character bar. If the first still shows the hyphen reads clearly under it, leave it; if not, add a second 2 px bar under the hyphen only (`hyphen-char` mark, 1 character, same `from` and `to`).
- Both are first-still checks; the take, the VO and the times do not change.

### m5. Carried forward from R3 m6: no ambient staff, and the film is silent of human voices until 52.5 s

Declined this round with a sound reason, so this is a note for the render review and not a request. The rubric's F4 is the reason it is worth keeping: Adaeze is the only person in the film, she is now named (chips), and the "world" is panels and cards. The script already says where one would go ("if a render shows the middle flat, the reply shot is the place for one"). When the render review runs, look at the 17.0 to 52.5 s stretch, not at the close.

## Truth, line by line (changed or moved lines only)

| Line | Text | Verdict | Checked at |
|---|---|---|---|
| v20 | An email says your supplier has changed bank. | True | `att:240`, `att:242`; "changed bank" is the episode's phrase (`att:317`) |
| v21 | The email's fake. Pay that account and the money's gone. | True. "That account" is the one in the crop (the "New account name" line); the cost rests on `att:268` and `ink:37` | `att:251` (`isPhish`), `att:265`, `att:268` |
| v3 | Brightwell's website names the supplier. | True | `att:636-643` |
| v22 | She thanks you, and updates the account. | True as a short form: the reply says "I'll get the payee details updated"; "thanks you" is exact (it thanks Derek, whose name the learner wears) | `att:776`, `ink:37` |
| v24 | This one doesn't push. It says no rush. | True. The email says "(no rush)" and "no rush at all"; the pushy item is the other one (`att:170-176`, "please action today") | `att:240`, `att:242`, `att:266` |
| v25 | The address has one extra hyphen. | True | `att:237`, `att:265` |
| Lesson | Ring the person back on a number you already hold... | Exact | `ink:35` |
| v30, v31 | Fixed lines | Exact strings | S4, W3 |

The chips: `ADAEZE, FINANCE MANAGER` is true; calling her "the person the viewer's email fooled" in the beat table is a fair short form of a branch where her reply to the learner's email is the "landed" one (`att:776`), which is the one shown. The "Also inside" chips: "Urgent payment requests" (`att:170-176`), "Fake requests from the boss" (`att:273-282`, with the personal address at `att:295-299`), "When a bank change is real" (`att:309-317`). All three are in the episode.

## Rules

| Rule | Result | Note |
|---|---|---|
| S1 | Pass | No bullets on a card. One unvoiced shot, 3.0 s |
| S2 | Pass | No banned word in the trailer's own text; attacker's words in v2, v4, v5 |
| S3 | Pass | The attacker seat is real: one email built and sent (`att:350-357`, `att:370`) |
| S4 | Pass | One "The only..." line, exact fixed wording, spoken at 60.80 s and on the card |
| S5 | Pass | Three chips, 23, 27 and 26 characters, cited, unspoken, none repeats the lesson |
| S6 | Pass, m2 | Three of four buttons are open questions; Trust is lit as the wrong answer |
| S7 | Pass | No score, tally, grade or debrief on screen; the lure is pattern level |
| T1 to T4, T6, T7, T10, T11 | Pass | Topic in v20, cost in v21; one lesson; one thread; same trick in both halves; supplier named in v20 |
| T8 | Pass | No game furniture in VO, chips or captions. "Pretext" is the in-game builder label, small, unspoken, noted by the script |
| T9 | Pass | The builder is the episode's image; the research shot is 3.5 s |
| M1 to M14 | Pass on the script's figures | Recomputed in section 2. Frames not examined (see "Not checked") |
| W1 to W7 | Pass | UK English throughout; "Cyber Aware" brand and CTA exact; no rule in the header forbids the lesson |

## Rubric (CA fun and USP), trailer-observable items

Same ten items as R3. F2, F5 and F6 need a played episode and are not scored.

| Item | R3 with fixes | r7 | Evidence |
|---|---|---|---|
| F1 hook | 2 | 2 | The topic is spoken at 0.1 s over the inbox; the first wonder ("fake") comes at 10.7 s |
| F3 agency | 2 | 2 | The viewer's email is built and gets a reply; four verdicts shown, none pressed |
| F4 living world | 2 | 2 | One named character (chips tie the reply to the lesson); no room, no ambient staff (m5) |
| O1 goal and method | 3 | 3 | Money (v21); suppliers page, forged From line, Send, the reply |
| O2 attacker reasoning | 3 | 3 | v4b says why the forgery works; v24 says why the calm one does |
| O3 into defence | 3 | 3 | One action and its cue, said by the person the film set up |
| O4 tone | 3 | 3 | Polite, competent victim; the cost is stated, nobody is shamed |
| A1 correct | 3 | 3 | Truth table above |
| A2 safe takeaway | 2 | 2 | The Pennine email can be read whole across three shots; pattern level, advice proportionate |
| P1 practice or outcome | 2 | 2 | The trick comes back at the viewer; the attack's outcome is seen; the viewer's own verdict is not |
| Total | 25/30 | 25/30 | The fixes landed as projected; no new gain or loss |

### Rubric usefulness

| rubric item | helped? (yes/partly/no) | evidence |
|---|---|---|
| F1 hook | partly | Confirmed the 2 held after M1; T6 already asked whether the hook is the topic, F1 asked whether there is anything to wonder about before 10.7 s |
| F3 agency | yes | Showed `choice` is not a pick that changes anything; led to m2 (a lit button that reads as a recommendation), which no S, T or W rule asks about |
| F4 living world | yes | Kept m6 from R3 alive as m5 after it was declined; no S, T or W rule asks whether the world appears |
| O1 goal and method | no | Nothing new; the script already shows the steps |
| O2 attacker reasoning | partly | Checked that v24 now gives the reason the calm email works; T3's set-up check pointed the same way |
| O3 into defence | no | Nothing new |
| O4 tone | no | Nothing new |
| A1 correct | partly | The line-by-line table is the accuracy review's job; the rubric added no item beyond T11 |
| A2 safe takeaway | partly | Held at 2 for the whole readable Pennine email; S7 already carries this check |
| P1 practice or outcome | no | Not a lens the trailer can change; held at 2 |

## Not checked

- No frame of any take or still was opened. The claims about hidden rows leaving a blank slot, the hover glow, the underline's legibility and the 3-line plate on `ca-open` rest on the script and the engine source, not on a render.
- No audio played. VO gates are the script's figures recomputed from its own word counts, and v1 is taken as measured.
- Inbox file order (the Pennine email as row 4) was not re-verified.
- The R3 timing review was not opened, so its dispositions are judged only where they touch a sell or truth point.
- No SecGen file or exploit guide was opened; none is cited by this script.
