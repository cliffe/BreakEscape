# Payment fraud course trailer, r6 delta review

Reviewed: `docs/video/scripts/ca_course_payment_trailer_script_r6.md`, `tools/video/edits/ca_course_payment_r6.json` and `_narrow.json` at commit 70f43fcaea, against the timing rules in R1 to R4 (at most 3.0 words/s, at least 0.4 s before the next cut, caption lines at most 28 characters).

## Verdict

The c1 change is sound and fits its slot with room to spare. Nothing else in the trailer teaches the attack as such: every attack shot wears an ATTACKER tab and red frame, and the cards and close say who is doing what. The one framing weakness is that a1, a2 and a3 are bare imperatives. A muted viewer who reads only the caption sees a how-to line. The ATTACKER tab softens that but does not carry it, so I grade it Major and give a replacement that keeps the cuts where they are. The r6 doc and edit lists also have stale r5 leftovers, and c1 has no voiced file yet, so the lint reports one error until it is voiced.

Counts: Blocker 0, Major 2, minor 4.

## 1. c1 "Three ways scammers trick someone into paying."

- Sense. Right. "Scammers" puts the wrong-doing on a third party and the viewer on the receiving end, which is the frame the owner asked for. It still promises the three episodes that follow.
- Rhythm. Eleven syllables against ten for the old line. Read as one phrase: THREE ways | SCAMmers TRICK | someone into PAYing. Dropping "to" turns "ways scammers trick" into a contracted relative clause ("ways that scammers trick"). British speech handles that without a hitch, so no comma is needed. The TTS may put a small lift after "ways"; that is fine. A comma would make it sound like a list intro and slow it.
- Timing. The old clip was 2.952 s for 10 syllables (0.295 s per syllable). Eleven syllables gives about 3.25 s; allowing for the extra stress on "scammers" the doc's 3.4 to 3.6 s is a safe range. Worst case 3.6 s: start 5.10, end 8.70, slack to the 9.5 cut 0.80 s, 7 words in 3.6 s is 1.94 words/s. Even 4.4 s would still leave 0.4 s. Passes every rule with margin.
- Caption. "Three ways scammers trick" is 25 characters, "someone into paying." is 20. The longest existing lines are 27 ("Email the boss's assistant," and "anyone's bank details, ring"), under the 28 cap. VO captions use VT323 at 60 px (`voSize`, min side 1080 in all three aspects), so a line of 25 is about 600 px against a plate inner width near 1,350 at 16:9 and about 900 at 9:16 and 1:1. No width risk in any aspect.

Findings:

- m1 (minor). The break after "trick" parts the verb from its object. Move it: "Three ways scammers" (19) / "trick someone into paying." (26). Better balanced and breaks at a phrase boundary. Edit both lists, `vo[c1].caption`. Optional.
- M1 (Major, mechanical, gate before render). `vo[c1].end` in both lists is still 8.052, the old clip's length, and its `file` (`.../Sulafat_r6/trim/c1.mp3`) does not exist. The lint reports `ERROR vo c1: file not found ... not voiced yet`. The doc header still says "every narrator cue is voiced". Fix: voice c1 on Sulafat with the same style, trim, gain to about -15.7 LUFS, set `end` to the measured clip length (expect about 8.5 to 8.7), re-run lint on both lists, and correct the doc header and its Lint section. If the voiced clip ends after 9.1, use a reserve line.

Reserves in the doc are fine. "How scammers trick people into paying." (6 words, about 3.0 s) is the safer on sense; "Three ways scammers get someone to pay." is weaker because "get someone to pay" is the passive-sounding phrasing R3 m9 removed.

## 2. Framing across every cue, card and caption

Read as the owner would. A line is flagged only if, alone or as a muted caption, it drops the "you play the attacker in the course" frame.

| Item | Text | Frame carried | Verdict |
|---|---|---|---|
| hook | voicemail, in-game | the viewer is the target | fine |
| open card + c1 | "Payment fraud", "Three ways scammers trick someone into paying." | scammers are the actor | fine (the fix) |
| red card + v2 | "First, you play the attacker" | the frame itself | fine |
| a1 | "Fake a supplier's bank change." | ATTACKER tab, INVOICE FRAUD chip | flag (M2) |
| a2 | "Email the boss's assistant, as the boss." | ATTACKER tab, chip | flag (M2) |
| a3 | "Write the email behind a cloned call." | ATTACKER tab, chip | flag (M2) |
| l1 | "The assistant agrees to pay." | a result, not a method; ATTACKER tab | fine |
| blue card + b1 | "Now you defend" | the frame | fine |
| d1, d2, k1, h1 | spot, check, ring a number | defender | fine |
| chips | INVOICE FRAUD, EXECUTIVE IMPERSONATION, CLONED VOICE | topic names | fine |
| close card tagline | "Play the attack · Learn to stop it" | both halves | fine, the best line in the trailer for this purpose |
| only | "Security awareness training where you play the attacker first." | "security awareness training" first, then the attacker; reads whole in a caption | fine |
| cta | "Learn on Hacktivity.co.uk." | n/a | fine |

**M2 (Major). a1, a2, a3 are bare imperatives.** "Fake a supplier's bank change." and "Email the boss's assistant, as the boss." are the sentences a fraud guide would open with. The frame is two seconds back (v2 ended at 12.1, a1 starts 12.7) and on screen only as the ATTACKER tab, which a muted viewer reads as a label rather than a framing sentence. The word "you" is what v2 already uses ("you play the attacker"), so putting "you" back in turns each line into a description of what the learner does in the game, in the same voice as the red card. Replacements, all keeping the cuts:

| Cue | New text | Words | Caption (line 1 / line 2) | Est. length | Slot | Slack | Words/s |
|---|---|---|---|---|---|---|---|
| a1 | You fake a supplier's bank change. | 6 | "You fake a supplier's" (21) / "bank change." (12) | 2.4 s (8 syllables at the old 0.30 s each) | 12.70 to cut 16.0 | about 0.9 s | 2.5 |
| a2 | You email the boss's assistant, as the boss. | 8 | "You email the boss's" (20) / "assistant, as the boss." (23) | 3.9 s (12 syllables at the old 0.327 s each) | 16.10 to cut 20.5 | about 0.5 s (ends about 20.0) | 2.05 |
| a3 | You write the email behind a cloned call. | 8 | "You write the email" (19) / "behind a cloned call." (21) | 2.9 s (10 syllables at the old 0.293 s each) | 20.60 to cut 24.5 | about 1.0 s | 2.75 |

a2 is the tight one. If the voiced clip runs past 4.0 s (ends after 20.1), use the reserve "You email the assistant as the boss." (7 words, about 3.3 s, slack about 1.1 s; caption "You email the assistant / as the boss.", 24 / 15), or start the cue at 16.05. All captions are under 28 characters. Voice them on Sulafat in the same style and gain; each replaces a clip that is already in `Sulafat_v2/trim`, so only these three need new TTS.

If the owner prefers the imperatives for pace, the minimum change is to keep them and rely on the tab. I would not, given the verdict on c1.

No other line needs a change. l1 states an outcome and is covered by the same tab. The close line puts "Security awareness training" before "you play the attacker first", so even as a lone caption it reads as defence training.

## 3. Stale r5 references

- m2. Doc line 14 still names `ca_course_payment_r5.json` and `_r5_narrow.json` as the edit lists. They are `_r6`.
- m3. Doc shot table row 5.0 to 9.5 still shows the narrator text "Three ways to trick someone into paying." It must read "Three ways scammers trick someone into paying."
- m4. Doc header ("every narrator cue is voiced; not yet rendered") and the Lint section ("0 errors, 0 warnings (every cue voiced)") are untrue for r6 until c1 is voiced; see M1. The c1 row in the cue table ("~8.6 est.") should become measured once voiced.
- m5. The last line of the doc ("After render: the a1 clip says...") is a loose note that sits after the Open points. Move it into Open points or delete it. Also the open point "Owner sign-off for the close line" still stands.
- Cosmetic, no action needed: every shot's spoiler note says "reviewed for r5" in both r6 lists, and `Sulafat_v2/LINES_v2.md` still lists the old c1 (`nan`, 2.952). They do not affect the render.

## Proposed line changes, summary

1. c1 caption break: "Three ways scammers" / "trick someone into paying." (optional).
2. a1: "You fake a supplier's bank change." (6 words, about 2.4 s, slack about 0.9 s).
3. a2: "You email the boss's assistant, as the boss." (8 words, about 3.9 s, slack about 0.5 s); reserve "You email the assistant as the boss." (7 words, about 3.3 s).
4. a3: "You write the email behind a cloned call." (8 words, about 2.9 s, slack about 1.0 s).

Assumption: syllable-rate estimates from the existing Sulafat clips stand in for the real clips, which do not exist yet; measure after voicing.
