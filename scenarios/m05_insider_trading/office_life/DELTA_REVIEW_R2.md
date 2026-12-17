# Delta plan review R2

Findings tagged B/M/m.

Reviewer: Sonnet 5.5 subagent, 16 Dec. Plan at 9eb8fbefab. Tags B/M/m. `P:` is `DELTA_PLAN.md`.

## R1 fixes checked

- F2 (59 warnings), F3 (who hears each line), F4 (`koImmune`: `npc-hostile.js:563` to `:570` and `player-combat.js:741`, `:764`, `:828` confirm it, including the `npc_shrugged_off` route), F5, F6, F7, F8: right and complete.
- F1 (ink shape): the guard and `hub_quiet` set in `upset` stop the in-talk loop, but a sentence in the fix is wrong. See M1.

## Findings

### M1 (M) `hub_quiet` does not stay true, so the upset line repeats on every talk. `P:220`, R5 (b) `P:275`; `m05_npc_thandiwe_moyo.ink:19` to `:22`, `m05_npc_niamh_doherty.ink:29` to `:30`, `m05_npc_bernadette_lyons.ink:22` to `:23`
The plan said "on a later talk `hub_quiet` is true and the existing quiet branch plays". The quiet branch resets `hub_quiet = false` in the same pass that follows the exit tag, so a reopen starts with `hub_quiet` false and `qdc_staff_upset` true: the upset line plays again, once per talk. R5 (b) expected the quiet branch on the second Niamh talk and would fail, sending the builder after a non-bug. The repeat is the right behaviour (a short brush-off each time), so the text and the check change, not the ink shape. Fixed in 6.2 and R5 (b).

### M2 (M) No required visual pass for Owen's mug. `P:287` (slice B), `P:270` onwards (10.2)
The m04 lesson: numbers pass, the picture fails. Measure R1 has one shot of the final placement (`tmp/handover/missions/m05_office/measure_r1/place2.png`, crop `place2_crop.png`, prototype in game 24497). It shows no m04 problem: Owen stands directly behind (north of) the right end of his desk, feet about one body width from the mug; the mug is a `dirty_mugs1` cluster of two or three mugs on the desk surface, drawn above the desk, overlapping the phone's edge, nothing on the floor and no empty chair beside it. But it is the prototype, it shows Owen idle rather than sipping, and the build's slice B said only "render and look". Fixed: new Run M (RM) in 10.2 requires shots of Owen at post idle and mid-sip, with the surface/proximity checks and the fallback.

### m1 (m) The art is a cluster, not "a single mug". `P:95`
The object is named "Owen's Mugs" and the art is a mug cluster. On a desk it reads as a messy sysadmin's desk, the plan accepts it and the observations text matches. No change.

### m2 (m) Owen faces the desk from behind it
In the shot he stands north of the desk with the two chairs on the far side. He is at his post by design (`owen_gallagher` is not seated); no change, but RM (b) tells the checker to confirm he reads as at his desk.

## Counts

0 B, 2 M (M1, M2), 2 m (m1, m2, no change).
