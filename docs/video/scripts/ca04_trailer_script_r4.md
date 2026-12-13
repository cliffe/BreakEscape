# ca04 trailer script, round 4 (delta on `ca04_trailer_script.md`)

Edit: `tools/video/edits/ca04_trailer_r4.json` and `_narrow.json`. Status: h1 voiced (phase 2), rendered to /tmp/vid2_ca04_r4 then video_out/ca04_r4.

## The intro

Was (r3): a 5.0 s silent hook, the reply window of the t02 run (35.03 to 40.03 s). First frame was the "It landed" panel, then Tomás's reply sat as small text on a static webmail screen for about 4 s. No voice, nothing moving, and the title card did not arrive until 5.0 s. The other shipped CA trailers (ca06, ca10, ca16) open on a 3.3 to 3.9 s hook with a spoken line.

Now (r4): a 3.73 s hook (112 frames, two beats of the 95 bpm grid), same t02 reply moment, tighter window, plus one narrator line over it. The cut starts 0.3 s before Done is pressed, so the green ticks ("He would open it / It reads as his boss") flash, then the reply opens and is readable from 0.38 s with 3.3 s to read it. The sentence that carries it is Tomás's own: "I'll get it paid before you land and keep it off the finance thread." The window ends before the mail client closes (wide 39.18 s of 40.30; narrow 38.55 s of 39.72), and does not overlap the lands or flip windows.

## Why a hook, not the title page

Opening on the title card would give a 70.5 s trailer that starts on a logo and a line about "training you can play", with no moment of play before it. The reply is the best beat the ca04 footage has: the attacker's fake email has landed and the PA is paying and hiding it, which is the exact harm the course then teaches the viewer to stop. Dropping it would also lose the attack-first framing that CA trailers use (ca01 model). The weakness was length and silence, not the idea, so it is cut to the convention length and given a voice.

## New line

R1 review (M1) faulted "One fake email, and he's paying." because "he" had no referent on a muted screen. Checked: the From line of the reply on screen is Tomás Carvalho, and the scenario makes him PA to Catherine Merrin, so the PA on screen is Tomás. h1 is now:

| id | text | words | cue | end | rate | caption split |
|---|---|---|---|---|---|---|
| h1 | "A fake email, and Tomás is paying." | 6 | 0.40 s | 3.064 s (voiced, measured 2.664 s) | 6 words in 2.66 s, 2.25 w/s; 0.67 s clear before the cut at 3.73 (hard limit 3.43 s) | "A fake email, / and Tomás is paying." |

Voiced with narrate.rb (Sulafat, same style string as the other ca04 cues, read from their sidecars), raw in `vo/Sulafat_h1/`, trimmed to -15.7 LUFS target (measured -16.0) in `vo/Sulafat_h1_v2/trim/h1.mp3`. Cut: hook to open at 3.73 s (seam). Tail 0.67 s after h1; v1 at 3.853 s. The line speaks over on-screen text, not over a cast line, and names the person being tricked, so the weight sits on the victim, not the attacker's effort.

Reserves (replacing the two from round 1, which the review faulted: "Catherine never sent it." has no referent for "it", "One fake email. He's paying." has the "he" problem):
1. "Catherine never asked, and he's paying." (6 words, about 2.9 s est.; caption "Catherine never asked, / and he's paying."). Defender-side, ties to "Will do, Catherine" on screen; "he" is still unresolved, so reserve only.
2. "A fake email, and the PA is paying." (7 words, about 3.1 s est.; within the 3.43 s limit). Needs voicing before use.

## Grid and music

Every shot after the hook moves 1.2667 s earlier (38 frames); durations are untouched. Music start moves from 55.126 to 56.3927 s (2 beats, 1.2632 s plus 0.0035 s of frame rounding) so each shot sits on the same music as in r3, and the music tail end is unchanged (126.93 s). Length 71.8 to 70.5333 s. VO cues from v1 on are each 1.267 s earlier. Hook framing is now integer scale: 16:9 zoom 2 (cy 0.33), 9:16 zoom 1.125 on the narrow take (cy 0.47 after review m2: the black band under the panel closes up and the tab row shows), 1:1 zoom 1 (r3 was 1.6, 1.0, 1.2). Other shots keep their r3 framing (their non-integer-scale lint warnings are carried over, not new).

## Takes

No new take. The narrow variant reads t02n_attack_run at 34.82 s (r3 34.41), the offset matching the Done press 0.63 s earlier in that take.

## Check before voicing

Voice h1 (Sulafat_v2, same style as v1); confirm real length is 2.9 s or less, else use reserve 2.
