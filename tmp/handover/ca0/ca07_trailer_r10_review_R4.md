# ca07 trailer r10: delta review R4

Diff: `git show 2c6b097fc` (script `docs/video/scripts/ca07_trailer_script_r10.md`, two lines). Against `ca07_trailer_r10_review_R3.md` (0 B, 0 M, 2 m).

Totals: 0 B, 0 M, 0 m.

## Assumptions

Assumption: the CA0 ruling (0.864 < L <= 1.064 s accepted, retake above) is settled; I check it is applied, not whether it is right.
Assumption: the shot-level `"dialogue": true` and the wrap rule are the only points the change list needs to match from the body.

## R3 findings

- m1 (stale retake threshold, `:6`): resolved. It now reads "over 1.064 s means retake; 0.864 to 1.064 s is accepted by CA0 ruling", agreeing with `:148` and takes row t05c/t05d.
- m2 (empty "R2 fixes" bullet, `:14`): resolved. The bullet lists the load band (press at 0.2 to 0.4 s, cursor may already rest on the control), `vm-block` as the union of idle, loading and playing boxes, the dry-run-only POST /tts delay of about 0.5 s, wrap handling (measure, send stills to CA0, do not restyle), `"dialogue": true`, and option B leftovers removed.

## Change list against the body and takes doc

Each item in `:6` to `:14` matches: script `:148` (band, in-point V minus 1.264 s, cut at clip 6.320 s), `:250` (`vm-block` union, delayed /tts by pathname and method, wrapped status), `:336` (`"dialogue": true` on hook, office, voicemail, pick), and takes row t05c/t05d at `takes_ca07.md:105` (same band, same /tts rule, same wrap rule, only the cloned clip `9f65ffb2...` required). No `b4b3574d`, 0.280, 1.284 or live 19-beat branch remains outside the statement that there is none.

## Full read-through

- Arithmetic holds: 177 beats x 0.42135 = 74.579 s; beat sum 7+15+14+8+11+12+7+18+9+17+18+14+17+10 = 177; beat 8 18 beats = 7.584 s; cut 7.584 - 1.264 = 6.320 s; `.srt` 18 cues (10 narrator, 8 cast); close 27 beats = 11.376 s; split 167 beats = 70.365 s; pick take timings (+1.0 arrive, +3.8 move, +4.3 click) agree with the window (`pick` minus 3.7 s).
- No narrator over a cast line: beats 1, 8, 10, 11 carry no narrator; the narrator table has no line in those shots; v25 retired with its caption barred from beat 8.
- No "Break Escape" anywhere in the script. No real case named (Brightwell Foods, Ashcarr Haulage, Ravinder are fictional).
- UK English: no US spellings found (authorised, colour, centre throughout). "Authorised exercise" appears only as quoted episode text to be changed.

## Findings

None.
