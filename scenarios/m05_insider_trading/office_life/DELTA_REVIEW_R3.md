# Delta plan review R3 (final)

Reviewer: Sonnet 5.5 subagent, 16 Dec. Tags B/M/m. `P:` is `DELTA_PLAN.md`. Scope: the R2 fixes and what they touch.

## R2 fixes checked

- M1 (upset line plays once per talk): right. `m05_npc_thandiwe_moyo.ink:19` to `:22` and `m05_npc_niamh_doherty.ink:27` to `:36` confirm the quiet branch resets `hub_quiet` in the pass after the exit tag, so a reopen meets the guard with `hub_quiet` false. `P:220` and R5 (b) at `P:276` agree with each other and with 4.1/6.2 (Niamh's talk after a Lisa hit; Thandiwe's after a Niamh hit; Bernadette's from earlier trouble).
- M2 (Run RM): present at `P:272`, with the fallback it cites (`P:294`, section 11) in place.
- Expected warnings (59), the five new HaX mappings (counted: three `npc_attacked`, the upset setter, the text), V8 3/10, the slice A to D order and the V6 re-run before slice C: untouched by the R2 edits and still consistent.

## Findings

### m1 (m) Stale run name in slice B. `P:288`
Slice B said "Run M" where the table calls it RM. Fixed to "Run RM".

### m2 (m) Slice D left RM out. `P:290`
Slice D listed "R1 to R8", so RM, which sits between R1 and R2 in the table, could be skipped. Fixed to "R1, RM, R2 to R8".

### M1 (M) RM had no named looker and no way to catch the mid-sip frame. `P:272`
RM asked for shots "looked at" but a Haiku driver cannot judge a picture, and a mid-sip shot lasts about 4 s, so a natural capture could miss it. Fixed: the Haiku driver forces the sips as `DELTA_MEASURE_R1.md` A did; a Sonnet agent reads the images and gives the verdict. Wording of check (c) tightened so it does not read as contradicting the mug-cluster art.

## Counts

0 B, 1 M (M1), 2 m (m1, m2), all fixed. No new warnings, no change to ink shape, mapping order or the credits conditions.
