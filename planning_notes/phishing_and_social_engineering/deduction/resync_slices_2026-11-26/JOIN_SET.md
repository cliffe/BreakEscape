# Join set for the 2026-11-26 deduction plan resync

Copies of the git-ignored slices from `tmp/deduction_resync/` (and its backup `tmp/deduction_resync_backup_2026-11-30/`).

## Used

- `body.md` (18:59:38, 625,352 bytes): the plan as committed. It is the joined, standalone plan: the join order's
  concatenation without part7 (§14), with the status paragraph reduced to one line and finding ids and stage tags
  removed. `body_before_standalone.md` (18:58:10) is byte-identical to that concatenation (part1, 2a, 2b, 3a, 3b, 3c,
  4, 5, 6a, 6b, 6c, 6d), so `body.md` is its later, standalone edit. §14 lives in `PLAN_REVIEW_HISTORY.md`
  (checked: identical to `part7.md` apart from its heading, plus the 2026-11-26 entry).
- `part6a.md` (76,054 bytes) is byte-identical to `part6a0.md + part6a1.md + part6a2.md + part6a3.md`, so it is the
  join of the four, not an older copy.
- Slices copied for the record: `part1.md part2a.md part2b.md part3a.md part3b.md part3c.md part4.md part5.md
  part6a0-3.md part6a.md part6b.md part6c.md part6d.md part7.md`, plus `ORIGINAL.md` (the untouched 3 Nov plan).

## Not used

`part2.md`, `part3.md`, `part6.md` (stale, before the splits) and `part2_before_split.md`, `part3_before_split.md`,
`part6_before_split.md`, `part6a_before_split.md` (not copied).

## Edits after copying body.md

Header status line (open items named); tamper writes the public `deduction_faded_<fact>` as well as `ded_faded:<fact>`
(check 1); T3's owner in §4.10 aligned with §11.7 (P10-U1 and P10-D) and added to the P10-D row (check 3); §13.8's
last bullet replaced by the five blank sign-off questions and the recommended confirmation review.
