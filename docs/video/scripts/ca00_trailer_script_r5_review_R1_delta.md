# ca00 trailer script r5, review R1 (delta)

Reviewed 13 Dec 2026, commit d7532ecfe3, branch `video/ca00-trailer-r5`. Read: `ca00_trailer_script_r5.md`, `tools/video/edits/ca00_trailer_r4.json`, `_r5.json`, `_r5_narrow.json` (diffed), `ca00_trailer_script_r2.md` and its R1-R3 reviews, `docs/video/recipes/ca-trailer-rules.md` (S2, M3, M4, M17), the takes (frames pulled from t03, t03b, t01 and t04a) and the Friendface still.

**Result: B0 M2 m5.** Timing, cuts and beat grid are clean. The avatar fix works. The two Majors are about the line itself and the dropped privacy promise.

## What I checked and found clean

Shot starts recomputed from the durations (r5): real 32.960-39.552 (beats 50-60), record 39.552-46.144 (60-70), room 46.144-49.440 (70-75), habit 49.440 as r4. Sum 71.056, equal to the music ceiling (`music.start` 25.864 + 71.056 = 96.92, the track end, before the 101.016 drop). Every cut from `habit` on is unchanged, so v12, Anjali, `also`, `close` and the music grid stand. The drop at film 32.96 still lands on the flip/real cut.

Cues against cuts (r5): n1b 33.160-38.490 inside `real`; n2 39.752-44.744 inside `record` (cue = cut + 0.2); v10 46.344-49.032 inside `room`; v3 ends 32.109 before the cut at 32.960. No VO crosses a cut it did not cross in r4. The M3 gate holds for n1b under both reads (rate read 5.13 or 5.33 with the 0.2 stop; stops read 4.755; longer governs; 0.2 + 5.33 + 0.3 = 5.83 < 6.592). n2's tail is 1.40, v10's 0.41 (the gate is 0.3, so v10 is tight but legal, and its clip is measured).

## 1. The line

**M1 (Major). n1b carries "both sides" and "defend" but drops "scams and attacks" as the thing defended against, and uses "defend" bare.** Words checked against the owner's sentence:

| Owner's idea | n1b "See scams from both sides, so you can defend." |
|---|---|
| understanding of scams and attacks | "See scams" (weaker than "understand", but acceptable; "attacks" dropped) |
| from both sides | kept |
| so that you can defend against them | "so you can defend", object missing |
| Cyber Aware empowers you | dropped (see below) |

Two further problems in the flow:

- v3 (29.205-32.109) ends "and defend." n1b starts 1.05 s after v3 ends and also ends on a bare "defend". Same word, same position, twice in six seconds, and the second line re-explains the first (v2 and v3 already told the viewer both sides). The object ("against them") makes n1b add something v3 did not.
- Owner rule check ("shows the attack so people can defend; nothing may sound like we teach the attack"): "See scams from both sides" passes. The verb "see" is the safe one.

**Does naming Cyber Aware land better here?** Not as the primary. The brand is spoken in v1 at 4.155 and sits on the close wordmark. The run v2, v3, n1b is second person ("you playing", "you take", "you can"); a third-person "Cyber Aware shows..." in the middle of it breaks that register, and costs two words in a slot that fits ten, which forces the bare "defend" again. The gap before `only` (62.3) has no spoken brand, but `only` and `cta` are the claim and the brand sign-off. Keep it as a reserve for the owner.

**Slot arithmetic.** `real` is 10 beats, 6.592 s, so read must be at most 6.09 s (0.2 lead + read + 0.3 tail). On the M3 rate read (0.57 s a word) that is 10 words with no limit on stops (5.70 + 0.2 per stop = 5.90 in the r5 convention); 11 words (6.27) fails by 0.18 s before voicing. Clips run faster than the read (v2 8 words 3.07 s, v10 8 words 2.69 s, `only` 11 words 4.75 s), so an 11-word line probably fits once voiced, which M4 and M17 judge on the measured clip.

**Recommended line (n1c), gates before voicing:**

| Line | Text | Words / stops | Rate read | Cue | End | Next cut | Tail | Caption |
|---|---|---|---|---|---|---|---|---|
| **n1c** | See scams from both sides, to defend against them. | 9 / 1 | 5.13 (5.33 with the stop) | 33.160 | 38.490 | 39.552 | 1.06 (gate 0.2 + 5.33 + 0.3 = 5.83 < 6.592) | "See scams from both sides," [26] / "to defend against them." [23] |

Identical timing to n1b, so the edit list changes only `text` and `caption` (and the `file` name). It keeps the owner's object ("against them"), keeps "both sides", and ends on "them", not "defend", so the echo with v3 goes.

**Upgrade to try in the same TTS batch (n1d):** "See scams from both sides, so you can defend against them." 11 words / 1 stop. It is the owner's own wording, closest to the verdict, and warmer in the "you" register. Rate read 6.27 (6.47 with the stop), so it fails the forecast gate by 0.2 to 0.4 s. Voice it anyway (voicing needs no further yes). Take n1d if the clip measures at most 6.09 s and sounds unhurried (M3 allows up to 3.5 words a second; 11 words in 6.09 s is 1.8). Otherwise ship n1c. Re-time after voicing (M17).

**Reserves (all in the slot, all gated):**
- n1c-r1 "Seeing scams from both sides lets you defend against them." 10 / 0, rate read 5.70, tail 0.2 + 5.70 + 0.3 = 6.20 < 6.592. Closest to the owner's "seeing it from both sides ... defend against them". Caption needs three lines ("Seeing scams from both" [22] / "sides lets you defend" [21] / "against them." [13]); the first two-line split is 28 and 29 characters, one over.
- n1c-r2 "Understand scams from both sides, to defend against them." 9 / 1, same gate as n1c. Carries "understanding". Caption three lines ("Understand scams from" [21] / "both sides, to defend" [21] / "against them." [13]).
- n1c-r3 (names the course) "Cyber Aware: scams from both sides, so you can defend." 9 / 2, rate read 5.13 (5.53 with both stops), tail 0.2 + 5.53 + 0.3 = 6.03 < 6.592. Bare "defend" again; use only if the owner wants the name.

**m1 (minor). Fixer's reserve n1b-r2 "Learn scams from both sides, then defend against them." should be dropped.** "Learn scams" reads as learning to run scams, which is the thing the owner said must not be implied. "Then" also repeats v3's "Then you take...". n1b-r1 "Cyber Aware shows both sides of a scam, to defend." passes the gate (rate read 5.70, 0.2 + 5.90 + 0.3 = 6.40) but "to defend" is bare, and "shows both sides of a scam" is a clumsier ear-read than "see scams from both sides". Keep it only as a named-course reserve.

Caption widths for n1b as written (26 / 18) pass the 28-character rule.

## 2. The shot under the line

**M2 (Major, owner flag). Card 3 is gone, so n2 now stands without its counterweight.** In r2 the privacy beat was two parts: card 3 "Nothing real is asked for" (what the course will not ask) then card 4 (what it records and who sees it, D269). r5 removes part 1. The viewer now hears "Your organiser sees your name, email, progress and results" straight after a line about scams, with no reassurance before it, so n2 lands as a monitoring notice. The fixer says this in the script; it should also go to the owner as a decision, with the options:

1. Accept it (card 1 still shows, on screen, "Nothing here is real, and nobody is trying to catch you out" and "Everything here is practice; nothing you do leaves the game"). That is a partial reassurance, but it is unspoken and the second sentence sits low in the card, where the caption lands (below).
2. Keep r4's `real` (card 3, 9 beats) for a short privacy line and put n1c on a different shot. The fixer's fallback (n1c on `how`'s second half) is weaker, as noted: card 2 is already on screen.
3. I recommend option 1 plus the owner's explicit yes, because the film cannot grow and the owner's verdict named the line, not the card.

**Card 1 as the shot.** It suits the line. "You will meet the kinds of messages, calls and pages that turn up in a normal working day, and decide what you would do" is the defend half in the course's words, it follows `flip`, and the viewer has just seen the seat swap. The card is at in 3.10 to out 9.692 in both t03 and t03b; card 2 appears at 9.890 (t03) and 9.893 (t03b), so the shot ends 0.198 and 0.201 s before the change; the first frame at 3.10 is 0.375 s after card 1 appears. Both clean in the frames I pulled.

What the caption hides (16:9, zoom 2, source window x 480-1440, y 270-810, so output y is twice the source offset): the three paragraphs sit at output y about 340 to 640 and stay clear. A two-line bottom caption (about y 830 to 960) covers "Card 1 of 7" (output y about 862) and the Next button (914-1002), and clips the lower line of the dashed practice note (output y 774-814 is fine; the note's second line, "nothing you do leaves the game", is at the edge). Nothing that carries the line is hidden. **m2 (minor):** the viewer sees "Card 2 of 7" at 9.9, then (if the caption lets it show) "Card 1 of 7" at 33; the counter running backwards is a small oddity. The caption hides it in 16:9; check the 9:16 and 1:1 stills, where card scale 1.125 and 2 put the counter at different heights. If it shows, mask the counter (as for the Skip button).

**m3 (minor). Shot id `real` and its note now describe card 3 elsewhere.** Rename the id to `welcome` in the next edit pass, and fix the stale r2 shot-table row and chip text if they are carried forward. No render impact.

## 3. `room` trim and moved cues

`room` out 4.855 and Niamh's rise at source 4.25 are unchanged, so the rise is at 2.69 s into a 3.296 s shot (last 0.6 s), as r4. The in-point moved 0.90 to 1.559; the frames at 0.9, 1.559, 3.0 and 4.2 are the same static hold (the same three people at the same places), so the trim is invisible. v10 (2.688 s clip) cue 46.344, end 49.032, cut 49.440, tail 0.41 (above the 0.3 gate; under M17's preferred 0.8, but the shot is a hold with no text and the freed time is owed to `real`, so accept). The n2 and v10 cues are each cut + 0.2.

**m4 (minor). Music lift.** The track's lift at 64.100 is film 38.236. In r4 that sat 0.66 s before the real/record cut; now it sits 1.3 s before it, so it falls two thirds of the way through n1c under a card with no motion. No action needed; mention in the render review if it reads as a swell over the line.

Fixer's own arithmetic: 11 beats is 7.251 s (11 x 0.6592), not 7.249 as written. Immaterial.

## 4. The Friendface still

Pass. At the 16:9 framing the profile header headshot is 135 x 135 px (hair, face and dark jacket all readable) and each post carries a 72 px copy; the name and all three text lines stay at 32 px or more. I also cropped the 9:16 and 1:1 window (x 418-1498) from the take: the header headshot (68 px at output scale 1) and both post avatars (36 px) are inside the window and readable as a person; the avatar is on screen from the first frame of the shot (the profile page is already open at take 4.81), not only after the pin. The owner's complaint ("no avatar at 0:15") is met for the whole shot.

**m5 (minor).** The new profile adds a name and avatar to each post, so there is more small text than r4. At 36 px the post avatars carry no information the header headshot does not; no change needed.

## Fixes, in order

1. M1: replace n1b with n1c (and voice n1d alongside; pick by measured clip). Edit `text`, `caption`, `file` in `ca00_trailer_r5.json` and `_narrow.json`; cue and end unchanged for n1c.
2. M2: put the dropped card 3 to the owner as a decision, with the on-screen reassurance on card 1 as the current answer.
3. m1: delete reserve n1b-r2; keep r1 only as the named-course option.
4. m2, m3: stills check of the card counter in 9:16 and 1:1; rename the shot id.

**Recommended line: "See scams from both sides, so you can defend against them." if the voiced clip measures 6.09 s or less (11 words, owner's own wording); otherwise "See scams from both sides, to defend against them." (9 words, 1 stop, rate read 5.33, cue 33.160, end 38.490, tail 1.06).**
