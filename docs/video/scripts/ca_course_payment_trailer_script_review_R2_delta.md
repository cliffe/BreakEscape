# Payment fraud course trailer, script r2: R2 delta review

12 Dec 2026. Delta of `f3c6e67849..577e7dcc68` against the two R1 reviews. Read only apart from this file. Planned takes not yet recorded are not flagged for missing files.

## 1. R1 findings

| R1 | Status | Note |
|---|---|---|
| Sell M1 (half cards) | fixed | Cards now 19.5 of 75 s (open, two chapters, close). Check and habit are footage. |
| Sell M2 (no payoff) | changed | Landed beat is shot 7 (ca04 PA reply, true: `ca04_exec_whaling/scenario.json.erb:817`, the `ms_pretext_pay_now` pretext only). Caught beat is Gwen, shot 14 (true, see 3). Graham, shot 11, is not a catch (see M2 below). |
| Sell M3 (open line) | changed | Opens on the cloned voicemail money line. Holds up in words; the take spec has a problem (M1 below). |
| Sell M4 / Timing m-3 (a3) | fixed | "Email to confirm the cloned call." 3.42 s, slack 0.48. |
| Sell m1 (open card) | fixed | "Three scams. / You run each one first." |
| Sell m2 (k1) | fixed | "A short check before and after shows what changed." 5.13 s, ends 50.93, h1 starts 51.90. |
| Sell m3 / Timing m-2 (a2) | fixed | "Email the boss's assistant, as the boss." Slack 0.41. |
| Sell m4 (a1) | fixed | "Fake the supplier's bank change." |
| Sell m5 (chip) | fixed | EXECUTIVE IMPERSONATION (23 characters). |
| Sell m6 (close claim) | not fixed, accepted | Same house line as ca16. The script says it shipped, not that the owner approved it; see m5. |
| Timing M-1 (hook tail) | changed | Hook is now a voicemail, 0.3-4.4 in 5.0 s, c1 at 5.10. Tail 0.6 s, under the 0.8 s in M17 (m1). |
| Timing M-2 (d2) | fixed | 5 words, 1 stop, stops read 2.78 s, rate 2.85 s governs, slack 0.95. |
| Timing M-3 (habit speed) | fixed | 14 words in 7.98 s, over 9.0 s of footage, caption three lines. |
| Timing M-4 (doubled captions) | fixed | v2, b1, only, cta hide on card; k1 and h1 sit on footage, so their captions are the only layer. |
| Timing M-5 (narrow ca01) | changed | R1 to R4 planned, with a text-px column. Shot 10 narrow still uses `t04n_pa_inbox.B` until R4. Fine as a draft. |
| Timing M-6 (text size) | fixed | Text px column; sub-32 values are bold and on the retake list. |
| Timing M-7 (bar plus caption) | fixed | `masks` with `aspects` ["9:16","1:1"] on shots 1, 11, 14 (y 890-1080); 16:9 keeps the bar. |
| Timing m-1, m-4 to m-8 | not fixed / moot | m-1 moot (a3 reworded). Shot 10 tail of R1 is moot. Breaks on the habit line moot (footage caption). 75 s length is within M10. |

## 2. New problems

**M1. Shot 1 take spec does not match the voicemail.** `VO8_ravinder_cloned` is one 0:26 clip (`scenario.json.erb:235`) of three transcript segments. Played from its start, 0.3-4.4 s is segment 1 ("Hi, it's Ravinder. I'm on a borrowed phone ... don't bother trying my mobile."). The Leeds money line is segment 2 and would start about 5 s in. The spec also puts 15 words in 4.1 s (3.7 words/s); the clip's own pace is about 2.7 words/s, so the line would run about 5.5 s and not fit a 5.0 s shot. N3 also says "chat view, bar showing the line", but the voicemail is an inbox card with a transcript (`kind: voicemail`), so there may be no bar for the 16:9 caption or for the mask to replace.
Fix: measure the clip, then choose. Either the take starts at segment 2 (seek or trim the audio, lead 0.3 s) and shot 1 becomes 6.0 s (then 1.0 s taken from shot 12, which needs 5.13 s for k1, so take it from the close's lead instead, or let the film run 76 s), or use segment 1 as the hook (no money). Say in the table which transcript segment shows and where the caption comes from (the card's transcript in 16:9; burned caption elsewhere).

**M2. Shot 11 (Graham) does not read as a catch.** Words alone ("Sounds just like him. Ashcarr Haulage have changed bank, and he wants them paid today.") are a colleague about to pay: the setup. The catch is the learner's choice and Graham's reply "You're right. I'll hang up and ring them both myself." (`graham_whitfield_ambient.ink`, `ca07_call`). Shot 12 then moves on with no ring-back. After shot 14 the defend half has one catch (Gwen, ca01) and one lure. It also cuts 0.15 s before "Go ahead?", so a clipped "Go" is likely.
Fix: record the ring-back (choice, then Graham's reply) and use shot 11 as 8.0 s, Graham's "paid today" through "I'll hang up and ring them both myself". Time: the film goes to 77.0 s unless 2.0 s comes out (shot 7 to 3.0 s is the cheapest, as l1 needs only 1.98 s). If no retake, use the take as a lure with a d3 cue after it ("Would you pay?" 3 words, 1.7 s at 45.9 to 47.6 over shot 12's first 2.1 s) and say so in the script instead of calling it a catch.

## Minor

- **m1.** Shot 1 tail is 0.6 s (M17 wants 0.8 s) and the caption ends in a full stop though the voice stops mid-sentence ("or it goes to the other bidder"). Fix: fade the audio 0.15 s from 4.85 s and end the caption on "today ..." or trim to a clause end.
- **m2.** `only` ends 71.052 and `cta` starts 71.40: 0.35 s, under 0.4 s. The script only excepts `only` against the split. Fix: cta start 71.45 (end 74.498, slack 0.50).
- **m3.** l1 "Then watch it land." follows a3 "...the cloned call.", but the picture is ca04's PA reply (chip EXECUTIVE IMPERSONATION). A muted viewer reads it as the cloned call landing. Fix: "The assistant agrees to pay." (5 words, 2.85 s, fits the 4.0 s shot with 1.1 s clear).
- **m4.** v2 card says "You play the attacker" and the voice says "First, you play the attacker." M5 allows the hide only on the exact words. Fix: card "First, you play the attacker" (28 characters, the limit) or show the caption.
- **m5.** Close claim "The only ..." is still an absolute; the script cites ca16 r6 as shipped, not as owner-approved. Fix: one line in the script saying whether the owner signed it off.
- **m6.** Narrow `att_voice` assumes the `t02b` panel sits where `t02d` does; the script says one still would confirm. Do that before the narrow render.

## 3. Truth of the new lines

- Voicemail (shot 1): words quoted from `scenario.json.erb:245` are exact up to "before five today"; "eighteen thousand four hundred" matches. See M1 for the clip structure.
- Gwen (shot 14): exact at `scenarios/_office_kit/ink/gwen_pritchard_ambient.ink:28`, under `kit_key_caught` in knot `ca01`; the flag is set by catching `e1_lookalike_bank` (`ca01 scenario.json.erb:141`). The line says "bank-details email" and the chip is INVOICE FRAUD: consistent.
- Graham (shot 11): caption text exact (`scenario.json.erb:1224`, ink `ca07_call`), minus "Go ahead?".
- l1 and shot 7: reply is exact (`ca04 scenario.json.erb:817`), minus "Safe travels."; only for `ms_pretext_pay_now`, so the take must use that pretext.
- Habit sentence: exact first sentence of `awareness_event.rb:162-163`.
- k1: "what changed" matches the seed briefs (`:82-83`). "Short" is not checked against the question count.

## 4. Other checks (all pass)

Pace 1.75 words/s for every unvoiced cue, `only` 2.31, cta 0.98; slack at least 0.4 s to every cut and the next cue (cta gap in m2). No narrator over a cast line (Gwen ends 64.5 s, `only` starts 66.3 s; Graham ends about 45.4 s, k1 45.8 s). Scales are whole in both lists (16:9 1 or 2; 9:16 0.5625 or 1.125; 1:1 1 or 2). No em dashes, no "not X, it's Y", UK English, captions 28 characters or fewer. Shot durations sum to 75.0 s, all on the half-second grid.

B 0 / M 2 / m 6
