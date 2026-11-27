# ca15 trailer script r8: R4 delta sell-and-truth review

27 Nov 2026. Reviewed: the r7 to r8 changes in `docs/video/scripts/ca15_trailer_script_r8.md` (section 12 "What changed", section 14 dispositions, the close in sections 2 and 3, v34, the 9b alternative in section 4, the red card in sections 3, 5 and 10), against the R3 sell review (`ca15_trailer_script_r7_review_R3_sell.md`, bade674e7), `docs/video/recipes/ca-trailer-rules.md` (M1 to M18, S, T, W) and `CA_FUN_USP_RUBRIC.md`. The `git diff 2f9e93a09 635412c97` shows r8 as a new file, so the comparison is against r8's own table of changes and the R3 text. Timing, lint and crops belong to the timing review. The script was not edited.

**Counts: 0 Blocker, 1 Major, 4 minor.**

Truth method: the cited lines of `scenarios/ca15_shadow_it/scenario.json.erb` (:612, :616, :664, :691, :699, :1590 to :1616) and `ink/nilesh_solanki.ink` (:47, :61, :65, :86, :87, :92, :93) were printed and compared. Nothing else in the scenario was read. Remotion source was searched for `chapter`, `seat_labels` and tab drawing only.

## Verdict

The R3 fixes are in and the new text is true. The close "Play the attacker, then the defender." with the shared CTA is a good ending and says the USP in the viewer's order. v34 now reads correctly. The one Major is the card that R3 M1 was about: the red card still draws an `ATTACKER` tab, which brings back the contradiction the reword was meant to remove. It has a one-line edit-list fix and needs no code.

## R3 sell findings, one by one

| R3 finding | r8 disposition | My check |
|---|---|---|
| M1 red card points the wrong way | Card now "Staff take the shortcut" | **Half fixed.** Text is right; the tab over it says `ATTACKER` (see M1 below). Reopened as the Major |
| m1 fixed line's open position missing from questions | Information line added (section 10) | Fixed. Line 381 states the ruling and the default |
| m2 listener never hears what to do with the stick | No change, per CA0 | **Validly answered.** T2 wants one spoken lesson; Nilesh's line is it, the chip applies it, and a muted viewer is served. Accept |
| m3 "Even a USB stick" logic backwards | v34 "Unknown devices get plugged in. Like a visitor's USB stick." | Fixed, and true (checked below). v34r reworded to match |
| m4 plug-in is a chip when the episode has it as a line | Second pass on t11b, PC bark as alternative, choice on picture | Taken in substance. See m1 and the recommendation on the bark below |
| m5 ten seconds of card back to back | No change, per CA0; F1 evidence notes it | **Validly answered.** The title card carries the definition (T1 and S1) and the red card carries the role; neither can go without breaking a rule. Accept |
| m6 Expo row a weaker mirror | Padded-envelope row preferred | Fixed. erb :323 to :325 is the closer mirror of the left stick |
| m7 F3 evidence counts an instruction | Reworded (section 8, line 354) | Fixed. Score stands at 2 |

## Major

### M1. The red card still draws an `ATTACKER` tab directly over "Staff take the shortcut"

What the viewer gets at 17.7 s: a red card whose first animated element is a white-bordered tab reading `ATTACKER` (it drops in over the first frames: `CaChapter.tsx` line 52, `tabDrop`), above the heading "Staff take the shortcut". The promise at 3.9 s said "you play the attacker first", so a viewer who reads the tab takes the card as the start of their attacker half, then watches a staff member's shortcut. That is R3 M1 (a viewer who cannot tell which role they are in between 17.7 s and 43.6 s) in a smaller, quieter form, and it breaks ruled point 4 (no tab on beats 1 to 8; first attacker tab at 9a) and the script's own shot-list check ("no `ATTACKER` tab", section 5, row 4). The script marks it "for the integrator" and "how to switch the tab off was not looked up". It hurts the sell: the card exists to hand the next four shots a subject, and the tab hands them the wrong one. It stays a Major until the edit carries the fix below, because a render built from the script as written would show it.

What the code allows (looked up):

- `CaChapter.tsx` draws the tab unconditionally (`<CaTab label={tabLabel} ...>`, line 52). There is no switch to turn it off.
- The label is `shot.seat_labels?.attack ?? 'ATTACKER'` (line 46), so it can be **relabelled per card**. `timeline.js` `withSeatLabels` (lines 47 to 50) merges edit-level labels under shot-level ones, shot-level winning per key.
- `lint-edit.mjs` lines 175 to 186 reject `tool`, `tab` and `seat` on a chapter card, but have no rule on `seat_labels`.
- An **edit-level** `seat_labels` would also relabel the 9a and 9b frame tabs and the close, so it must not be used. Section 2 says "`seat_labels` stays at its defaults"; that stays true at edit level.

**Exact fix, edit list only, no code:** on the beat 4 shot (the `card` with `style: "ca"`, `chapter: "attack"`, `text: ["Staff take the shortcut"]`) add

```json
"seat_labels": { "attack": "STAFF" }
```

and nothing else. The tab then reads `STAFF` on the red ground, shorter than `ATTACKER` so the drop-in and the heading are unaffected in all three formats. If the owner thinks "STAFF" over "Staff take the shortcut" says the same thing twice, `"THE OFFICE"` (10 characters, the chip text of beats 1 and 2) is the second choice. Do not use the word "attacker", "test" or "exercise" in the label (S2). Then change four lines of the script: ruled point 5 or section 3's red-card bullet (replace "must not show the `ATTACKER` tab" with the `seat_labels` entry), section 5 row 4 ("no `ATTACKER` tab" becomes "tab reads STAFF"), section 10 (move the tab item from the integrator list to a done note) and the dispositions row for Sell M1. Section 13 should record a still of the red card in 16:9, 1:1 and 9:16 with the new tab; the 9:16 stills were rendered and not opened. A code switch (`hide_tab` on `CaChapter`) is not worth adding for one card.

## Judgement on the new close

**v44 "Play the attacker, then the defender." followed by the batch CTA.** It works. Reasons:

- It states the course's shape in the order the episode has it (erb :776 to :779: the attacker step sits before `defend`), so it is true, and it does not repeat the fixed line's "The only..." claim (S4 holds: one such line, at the open).
- It is an echo, not a new claim: the fixed line at 3.9 s, v42 at 43.6 s and v44 at 66.8 s say the same thing three times in 73 s. For a trailer whose USP is the roles, three is the right number; the third is the one a viewer repeats.
- The chips (`PERSONAL GROUP CHATS`, `FREE APPS`, `APPROVED ALTERNATIVES`) are on screen 3.0 s under the spoken line and the plate follows with a held CTA. Sequence reads: promise, topics, call.
- CTA string "Learn on Hacktivity.co.uk" is exact and last. W-rules pass.

Two small issues with it are minors m1 and m3 below.

**v34 "Unknown devices get plugged in. Like a visitor's USB stick."** Fixed against R3 m3. The logic is now the right way round: the surprise is whose stick it is, and "like" brings in the surveyor (erb :612, :616). "Unknown device" is the episode's own term (ink :87, :48). v35 "Its program copies every folder in reach." follows cleanly, with the stick as the nearest noun, and matches erb :699 ("copied the folders it could reach"). One small point, not a finding: v34 and the chip `A VISITOR'S USB STICK` say the same words in the same second; for a muted viewer that is the point of a chip, so leave it.

**PC bark take (erb :1614, "I'll just plug it in and see whose it is.").** Truth checked: the bark exists, is `onceOnly`, fires on `npc_use_started:ca15_ops_pc` for Joanne, and only after `ca15_drop_found` is set by the find bark at :1596 (so the same take must record the find first, which section 6 already does). The chip `TO FIND ITS OWNER` is ink :92 ("To find out whose it is") in other words. My recommendation, for the picture test the script sets: **prefer the PC line when the tests pass.** It is the attacker's payoff in the colleague's own words, it carries the reason without a forecast chip, and it makes the next two beats land: she says "plug it in", then the defend half asks "plug it in, or hand it in?" and answers it. The find line leaves the plug-in as a prediction. The script's tests (Joanne and her PC legible at zoom 2; the 9a to 9b cut still reads as "the stick I left") are the right ones; add one: the viewer must see the stick in her hand or on her desk in the first second, or "it" has no referent. Default stays the find line only if that fails.

## Minor

### m1. v44 is spoken for 0.5 s before its words are on screen (M5)

v44 starts at 66.8 s (lead 0.5); the `only` lines that carry its words appear at 67.3 s (`tag` 1.0). The script says so itself (line 139). M5 wants the words on screen while a line is spoken, and a muted-then-unmuted viewer hears "Play the" over a card that is still sliding. **Fix:** move v44's lead to 0.9 so speech starts as the lines appear. The gate holds on the forecast (2.0 to 2.8 s: ends by 3.7 s of 4.0; the CTA's 4.1 s start is clear). Only if v44 measures over 3.2 s does the reserve v44r apply. The timing review owns the arithmetic; I flag the sell side.

### m2. `TO FIND ITS OWNER` is in section 4 only

The 9b alternative chip (17 characters) is missing from section 3's chip list and from the chip-width table, and the lint probe in section 13 did not use it. At 17 characters on a framed seat it ends at about 528 px of 1080, so it fits; it is a bookkeeping gap. **Fix:** add it to both lists and note it in section 13 if a second probe runs.

### m3. The close says the same two roles twice in six seconds

Stage 1 (1.0 to 4.0 s) shows "Play the attacker, / then the defender." and stage 2 (4.0 s on) shows the tagline "Play the attacker · Then the defender". The words are repeated on screen with only the CTA added. **Fix, optional:** use owner question 1's alternative tagline, "Staff take the shortcut · You play both sides" (text only, 22 characters on one line to check). It closes the loop with the red card (T7), says the roles a different way, and leaves v44 and the CTA untouched. If the owner prefers the default, leave it: the repeat is not wrong, only unused space.

### m4. The 9b choice is left to "whoever builds the edit"

The default and the alternative are both fully specified and cached, which is good. The decision rule (section 4) lets the builder choose on picture; with my recommendation above, state in the script that the **PC line is the intended cut** and the find line the fallback, so the choice is made once. **Fix:** reword the "9b alternative (chosen on picture)" row to "9b (intended, if the tests pass)", and the find row to "9b fallback". Rubric O1 then scores 3 in the default case (section 8 already says so).

## Truth table (new or changed text only)

| Trailer text | Episode source | Result |
|---|---|---|
| Card "Staff take the shortcut" | erb :664 habit line, ink :65; cards 1 and 3 are staff choices (erb :578, :612) | True |
| v31 "The official way's slow." | ink :65 "If the official way's slow"; the hook, erb :1583 | True |
| v34 "Unknown devices get plugged in. Like a visitor's USB stick." | erb :612, :616; ink :87, :48 | True |
| v35 | erb :699 | True |
| v41 | erb :691 | True ("An attacker" is a fair plain reading; the episode does not name one) |
| v42 | ink :86 | True |
| Chip `NO LABEL, NO NOTE` | ink :86, :93 | True |
| Chip `SHE'LL PLUG IT IN TO HELP` | erb :1599 to :1614; ink :92, :93, :47 | True |
| Alt chip `TO FIND ITS OWNER` | ink :92 | True |
| 9b lines | erb :1596, :1614 | Exact |
| v44 | erb :776 to :779 (attacker step before `defend`) | True |
| Nilesh, beat 12 | ink :65, :61 | Exact |
| Fixed line and CTA | rules, owner's fixed text | Exact |

No narrator line claims "never" or "always" about the course. No banned word (authorised, test, exercise, audit, scope, red team, booked, engagement, assessment, simulated) in any VO, chip, tab, card, caption or inset text in the script. The proposed tab label is clear of them. UK English holds ("unlabelled", "authorised" appears only in the banned list).

## Rubric (0 to 3, from the script only)

| Item | Score | Evidence |
|---|---|---|
| F1 early hook | 2 | Kettle grumble at 1.0 s, promise at 3.9 s; nothing played until 20.84 s after two cards (R3 m5, answered) |
| F2 challenge | not observed | A script cannot show difficulty |
| F3 agency | 2 | Two picks with different costs; the stick instruction does not count |
| F4 living world | 3 | Kettle pair, Joanne finding the stick, Nilesh at the desk |
| F5 pace | 2 | 14 shots in 73.9 s; the 10 s card run is the slow part |
| F6 wants to play | 2 | "Leave a stick" then a colleague picking it up is the repeatable moment; 3 if the PC line lands |
| O1 attacker method | 2 | Stick left and found; plug-in stated on a chip. 3 with the PC bark |
| O2 attacker reasoning | 3 | `NO LABEL, NO NOTE` then `SHE'LL PLUG IT IN TO HELP` / `TO FIND ITS OWNER`: kindness is the opening |
| O3 view turned into defence | 2 | "Now you defend", the stick comes to you, chip answers in the same verb; the spoken lesson is Nilesh's wider one |
| O4 tone | 3 | "Staff", a slow share as the cause, "tell us"; nobody is the fool |
| A1 accurate | 2 | All claims sourced. Held at 2 while the `ATTACKER` tab sits over a staff card; 3 after the `seat_labels` fix |
| A2 safe takeaway | 3 | Pattern level; no readable lure, no opened message |
| P1 practice or outcome | 2 | Two outcomes in the world; defender's question put and answered |

28 of 36 scored items (F2 not observed), no item at 0. The script's own section 8 agrees where both score.

## Rubric usefulness

| rubric item | helped? (yes/partly/no) | evidence |
|---|---|---|
| F1 early hook | partly | Confirmed R3's card-run point is now a recorded, accepted trade; no new finding |
| F2 challenge | no | Not observable from a trailer script |
| F3 agency | partly | Confirmed the m7 rewording; no finding |
| F4 living world | partly | Confirmed a strength; no finding |
| F5 pace | partly | Checked the close's 3.0 s chip window against reading time; no finding |
| F6 wants to play | yes | "What would a viewer repeat?" ranked the PC bark above the find line (recommendation, m4) |
| O1 attacker method | yes | "Shows what it gets them" separated the stated plug-in from the heard one |
| O2 attacker reasoning | yes | Checked the alternative chip against ink :92 |
| O3 transfer | partly | Confirmed the chip answer in the same verb; the spoken lesson is unchanged |
| O4 tone | partly | Confirmed a pass; no finding |
| A1 accurate | yes | Drove the truth table and the point that a tab saying `ATTACKER` over a staff card is an accuracy problem, not only a design one (M1) |
| A2 safe takeaway | partly | Pass; the new chip and bark add nothing unsafe |
| P1 practice or outcome | partly | Confirmed the defend chips; no finding |

The Major came from rule T3, ruled point 4 and a code lookup, not from the rubric: it has no heading for "which role does this frame claim".

## Not checked

Timing, gates, lint, crops, take feasibility (timing review). Whether t11b can place Joanne at her PC within the window (script's own tests). The 9:16 stills the writer did not open. `ca15_shadow_it_defend`. SecGen was not opened.
