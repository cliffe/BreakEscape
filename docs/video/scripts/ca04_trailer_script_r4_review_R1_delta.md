# ca04 trailer r4, review R1 (delta): the 3.73 s hook and h1

Commit reviewed: e3afa5c659 (branch video/ca04-trailer-r4). Files read: `ca04_trailer_script_r4.md`, `ca04_trailer_r3*.json` against `ca04_trailer_r4*.json`, `ca04_trailer_script.md`, `music/guitar_motif_75.json`, and the four stills in `tmp/handover/vid2/ca04_r4/`. Nothing was rendered or heard; h1 is not voiced, so every h1 timing below is the fixer's estimate (2.3 w/s plus 0.3 s per stop).

Result: 0 Blocker, 1 Major, 5 minor. The shift (item 3) is clean. The Major is the wording of h1.

## 1. Does the hook grab in the first 3 s

Partly. Sequence in the stills: frame 0 is the green "It landed" panel with Done (about 0.3 s), then the webmail reply from 0.38 s, then the same still screen to 3.73 s. The voice starts at 0.40 s, so something is being said as the reply appears, which r3 lacked, and the length now matches the other CA hooks (ca16 3.37, ca19 3.7, ca12 3.4). That fixes the two faults the owner named (too long, silent).

What it does not fix is that nothing moves after the Done press. The hook is a still webmail screen with a six-word caption for 3.3 s. A viewer muted or scrolling sees text on text. The strength is the content (a reply that says "paid before you land", "keep it off the finance thread"), not the picture.

Reading time per aspect (reply body about 17 words plus the 6-word caption, about 3.3 s after the reply appears):

- 16:9 (zoom 2): body text is large and on two lines. Readable. The caption sits in the empty lower left of the pane and hides nothing. Fine.
- 9:16 (narrow take, zoom 1.125): body wraps to four lines at a good size, caption half over the panel and half over a black band. Readable. Fine.
- 1:1 (zoom 1): the panel is a narrow strip in the middle with wide black sides, and the body text is small (it reads at about 14 px on a 1080 frame). The tightest of the three on a phone.

Combined load is about 26 words in 3.3 s if the viewer reads both. Most will read the caption and skim the reply for "paid" and "finance thread", which is enough. Not a fault, but it is the reason the caption must carry the who and what (see h1 below).

**m1 (minor), 1:1 text size.** Panel text is the smallest of the three aspects. Fix: keep zoom 1 (integer-scale rule) and accept it, or take zoom 2 with cx on the right pane (reply body and the From line only). Check by eye on a phone-size render before committing to either.

**m2 (minor), 9:16 framing.** A black band about 200 px high shows under the panel, the tab row is clipped at the top and the "MERRIN & SALLOW" chip sits over the user icon. Fix: nudge `9:16` cy down by about 0.03 so the band goes and the tabs show, if the take has the pixels. Cosmetic.

**m3 (minor), static picture.** Optional only: the Done press is the one visible action. If the take shows the cursor, keep the window start at the press (it is at +0.31 s, so it does). No zoom push-in, because of the integer-scale rule. Accept.

## 2. h1: "One fake email, and he's paying."

Timing (fixer's estimate, checked):

| Check | Value | Verdict |
|---|---|---|
| Words | 6 | ok |
| Cue | 0.40 s, reply readable from 0.38 s | ok (ca12/ca16/ca19 hooks cue at 0.1 to 0.2; 0.4 is deliberate here) |
| End | 3.30 s est. (2.3 w/s plus one 0.3 s stop = 2.9 s) | ok |
| Rate | 6 words in 2.9 s = 2.07 w/s, under the 3.0 cap | ok |
| Tail to the cut at 3.73 | 0.43 s, at least 0.3 s | ok |
| 0.2 s gate | no cast line in the hook | ok |
| Gap to v1 | h1 ends 3.30, v1 starts 3.853 (0.553 s, with the cut between) | ok |
| Slack if real read runs long | up to 0.55 s before h1 would touch v1, but past 3.73 it would cross the seam | see check below |

Caption split "One fake email, / and he's paying." follows the clause stop and is 17 characters on the longer line, shorter than the 28-character lines already used elsewhere. Fine.

**M1 (Major), "he" is not resolved and the sender is not named.** Without sound the viewer sees "Tomás Carvalho" (From), a reply that says "Will do, Catherine", and a caption "he's paying". The three names in view are Tomás, Catherine and an unlabelled "analyst". "He" can be read as Tomás (correct), or as the boss. The line also never says whose email was faked, and "paying" has no object until the reply is read. A viewer who has not yet met either person gets a punchline with no set-up, and the owner asked for lines that stand alone.

The framing against the owner rule is mostly fine. The line states a harm and does not give a method. One residual risk: "One fake email, and he's paying" can be heard as a boast about how little effort the attack takes, the attacker's pride. The course wants the viewer standing where they can stop it. Naming the person who is being tricked moves the weight onto the victim.

Fix, either of these (both 6 words, same 2.9 s slot, same caption shape):

1. "A fake email, and Tomás is paying." Names the person on screen (his name is in the From line and in the list), resolves "he", keeps "fake" so a muted viewer reads it as a scam. Tomás is spoken again in v5 ("her assistant, Tomás"), so v5 becomes a reminder and not a first mention. Recommended.
2. "Catherine never asked, and he's paying." Defender-side wording, ties to "Will do, Catherine" on screen, drops the word "fake" (the viewer infers it) and leaves "he" in place. A little more intriguing, a little less clear.

Check before voicing whichever is chosen: real length 2.9 s or less (cut at 3.73 with a 0.3 s tail means the hard limit is 3.43 s). Reserve 1 in the r4 doc, "Catherine never sent it.", is clear about the fake but "it" has no referent on a muted screen, so it stays a reserve. Reserve 2 ("One fake email. He's paying.") has the same "he" fault as h1.

Naturalness for a calm British narrator: "One fake email, and he's paying" reads as a headline and sits a little American. Both proposals read as spoken sentences. Pronounce "Tomás" with the stress on the first syllable, as v5 will.

**m4 (minor), overlap of idea with v1b.** v1b ("An email in the boss's name asks for payment.") is now the second time the viewer is told it is a fake boss email. Not a fault in an attack-first trailer, but if proposal 1 is taken, v1b still adds the boss detail, so it stays. No change.

## 3. The shift

All checks done from the JSON, not from the notes.

- Every shot after the hook starts exactly 1.2667 s earlier than in r3 (sum of start times recomputed from durations: 5.0 to 3.733, 10.4 to 9.133, 17.2 to 15.933, and so on to close at 66.3 to 65.033). Durations of all 14 later shots are unchanged (frames match r3 one for one).
- Every VO cue from v1 on moved by 1.267 s (v1 5.12 to 3.853, v1b 10.6 to 9.333, v11 66.5 to 65.233, all thirteen checked). The 0.0003 s difference from 1.2667 is rounding.
- No VO crosses a cut it did not cross before. Recomputed shot membership for every cue: each cue overlaps exactly one shot in both r3 and r4 (v1 in open, v1b and v1c in topic, v5 and v6 in lands, v8a to v10 in triage, v11 in close). h1 sits wholly in the hook.
- Length 70.5333 s = 71.8 minus 1.2667. Music length matches. Music end is unchanged: 56.3927 + 70.5333 = 126.926 s, the same as 55.126 + 71.8.
- Music start: moved +1.2667 s, so at every video time the track position is the same as in r3 (track time at the open card is 60.126 s in both versions). Phase of every cut against the track's beat grid (period 0.6316, offset 0.18) is identical to r3 to within 0.001 beat; for example the open card is 0.911 of a beat in both, close 0.966 in both. In r4 the hook starts on a beat (phase 0.000; it was 0.995).
- bpm in the JSON is 95 with period 0.6316 and offset 0. Against that grid the later cuts sit at the same phase as before (all within 0.006 beat of their r3 phase), so the beat grid still lands as well as it did, which is not tight: the cuts were never snapped to beats (phases range 0.03 to 0.98). The shift keeps that, it does not worsen it. The only visible comparison is the open card, which lands 0.05 s before the downbeat at track 60.173 s in both versions.
- 38 frames: 1.2667 s is exactly 38 frames at 30 fps. The doc's "2 beats, 1.2632 s plus 0.0035 s" is right, and 0.0035 s is below one frame.
- Narrow file: same structure, hook in/out offset 0.63 s to match the Done press in the narrow take (34.82 to 38.5533, 3.7333 s). Later shots differ from the wide file only in take file, in/out and framing, as in r3.

**m5 (minor), music now enters mid-bar.** r3 started the track on a downbeat at the section "drop" (55.126 s, bar 21). r4 starts 2 beats into that bar (56.3927 s) with `fade_in` 0, so the first bar is a bar short and may enter on a sustained note with a hard edge (the 8 ms audio fade only). The cut-to-track relationship is the point of the shift and is correct. Fix: listen to the first 4 s of the render, and if the entry is audible add `fade_in: 0.15`. The alternative (start 1 bar earlier, 53.866 s) puts shot-to-music phase out by a whole bar and is not worth it.

## Housekeeping (minor, same bucket)

- `ca04_trailer_r4.json` and `_narrow.json` "brief" still say "PeaceFolk Guitar Motif window from 55.126 s"; the start is 56.3927 s now.
- `docs/video/scripts/ca04_trailer_script.md` (the base script) still lists the hook as 0.0 to 5.0 s, silent, placeholder, and total 73.6 s. The r4 doc says it is a delta on it, so this is accepted as stale, but a one-line pointer at the top would stop someone voicing from the base file.

## Line proposals

| id | text | words | est. read | note |
|---|---|---|---|---|
| h1 (recommended) | "A fake email, and Tomás is paying." | 6 | 2.9 s | names the person on screen; caption "A fake email, / and Tomás is paying." |
| h1 alt | "Catherine never asked, and he's paying." | 6 | 2.9 s | victim and defender side; caption "Catherine never asked, / and he's paying." |

Both fit the 0.40 to 3.30 s slot with 0.43 s tail. Neither teaches the attack: each states the harm to a named person and nothing about how it was done.

## Counts

Blocker 0, Major 1 (h1 wording), minor 5 (m1 1:1 text size, m2 9:16 framing band, m3 static picture, m4 overlap with v1b, m5 music mid-bar entry), plus two stale-text housekeeping notes.
