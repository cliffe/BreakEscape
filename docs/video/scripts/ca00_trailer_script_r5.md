# ca00 trailer script, round 5 (delta on r2)

Status: 13 Dec 2026, review R1 applied. n1d voiced (3.84 s clip, cue 33.160, end 37.000), shot `real` renamed `welcome`. Edit lists `tools/video/edits/ca00_trailer_r5.json` and `_narrow.json` (from r4). Everything not listed here is as `ca00_trailer_script_r2.md` (R3 clean). Length stays **71.056 s**.

Owner verdict on r4 (13 Dec): replace n1, and the Friendface page at about 0:15 had no avatar.

## Changes

| Item | r4 | r5 |
|---|---|---|
| n1 line | n1 "The course never asks for your real password." | **n1d** "See scams from both sides, so you can defend against them." |
| Shot under it (`real`) | card 3 "Nothing real is asked for", 5.933 s | card 1 "Welcome" (t03 / t03b 3.10 to 9.692), 6.592 s (10 beats) |
| `room` | 3.955 s, in 0.90 | 3.296 s (5 beats), in 1.559, out 4.855 unchanged (Niamh's rise at 4.25 stays in the last 0.6 s) |
| `research` | t04_osint_note 4.95 to 8.905, placeholder silhouette avatar | **t04a_osint_avatar 4.811 to 8.766**, Catherine Merrin's headshot (profile and both posts) |
| n2, v10 cues | 39.093 / 45.685 | 39.752 / 46.344 (the cuts after `real` moved 0.659 s later) |

Cuts from `record` on (46.144 for `room`, 49.44 for `habit`) are as r4 at `habit` and after, so v12, Anjali, `also`, `close` and the music grid are untouched. The track ends at 96.92 s, before its drop, so `music.start` 25.864 plus 71.056 is the ceiling: the film cannot grow, so the extra beat for `real` comes from `room`.

## Why this line, and why this shot

The owner's wording ("Cyber Aware empowers you with an understanding of scams and attacks, seeing it from both sides so that you can defend against them") is 20 words. Even the short example ("Cyber Aware shows you scams from both sides, so you can defend against them.", 13 words, 1 stop) reads 7.61 s on the rate read and needs a 13-beat shot (8.57 s), which the music cap forbids. The 11-word "Cyber Aware shows scams from both sides, so you can defend." needs 11 beats (7.249 s), and card 1 in the take runs only 7.165 s (2.725 to 9.89), so it would need a retake of t03.

Card 3 "Nothing real is asked for" no longer matches a line about both sides. Card 1 "Welcome" does: "You will meet the kinds of messages, calls and pages that turn up in a normal working day, and decide what you would do." It sits right after `flip` (the seat swap), so the line reads as the summary of what the viewer has just seen. The defend framing is kept: the line says the point of seeing the scam is to defend. It does not teach the attack. The privacy promise of card 3 drops out of the trailer; n2 (card 4, D269) keeps the record and who sees it. Fallback if the owner wants card 3 back: keep r4's `real` with a line about the course asking for nothing real, and put the both-sides line on `how`'s second half (not preferred: card 2 is already on screen).

## n1d gate (M3)

| Line | Text | Words / stops | Rate read | Cue | End (rate read) | Next cut | Tail |
|---|---|---|---|---|---|---|---|
| **n1d** voiced | See scams from both sides, so you can defend against them. | 11 / 1 | clip 3.84 s | 33.160 | 37.000 | 39.552 | 2.55 (clip 3.84 s, under the 6.09 s limit) |
| n2 | Your organiser sees your name, email, progress and results. | voiced, 4.992 | | 39.752 | 44.744 | 46.144 | 1.40 |
| v10 | Every episode is set in a working office. | voiced, 2.688 | | 46.344 | 49.032 | 49.440 | 0.41 (gate 0.3 met) |

Clearances: v3 ends 32.109, n1d cue 33.16. No cast line in `real`. Re-time n1d after voicing (the voiced clip will be shorter than the rate read; only the tail grows).

**Reserves** (same gate, same shot):
- n1d-r1 "Cyber Aware shows both sides of a scam, to defend." 10 / 1, read 5.90, tail 0.49 after the 0.3 gate margin (0.2 + 5.90 + 0.3 = 6.40 < 6.592).

## Caption (28 or fewer per line)

n1d: "See scams from both sides," [26] / "so you can defend" [18] / "against them." [13] (three lines; two would need a 31-character line). Check at render stills: card 1 is a full panel, so the bottom caption sits over "Card 1 of 7" and the Next button, below the scope note (same as `how` under v2). `voPos` unchanged.

## Friendface avatar (fix 2)

No scenario change was needed. The scenario already names the person (`scenarios/ca12_visitor_tailgater/scenario.json.erb:842`, `"character": "helen_carver"`) and the browser (`osint-browser-minigame.js` `_headshot`, `portraitStem`) draws `helen_carver_headshot.png` when it exists. The r4 take (t04_osint_note, 22 Nov) predates that code and showed the placeholder silhouette. It was a stale take, not a data gap. Retake: `tools/video/takes/ca12/t04a_osint_avatar.mjs` (the t04 script, new id), BE_SPRITE `female_office_worker_v2`, port 3727, display :197, under the `.vid2_heavy.lock`. Check passed (fullFrame true, dropped 0.26%, offset corrected). Output `~/video-takes-local/ca12/takes/t04a_osint_avatar.trimmed.mkv`, symlinked into the ca00 takes. Pin at 6.621, green Noted at 7.82; the r4 framing (16:9 zoom 2, cx 0.447917, cy 0.527778) still holds both posts and the Noted line. Still: `tmp/handover/vid2/ca00_r5_friendface_16x9_still.png` (16:9 framing, take 7.0 s).

The new profile also shows the poster's name and headshot on each post, so the shot has a little more text than r4; no framing change.

## Lint

`node scripts/lint-edit.mjs ../edits/ca00_trailer_r5.json --takes-dir ~/video-takes-local/ca00/takes --final` (and `_narrow`): 14 shots, 71.07 s, 0 errors, 0 warnings after voicing.
