# ca15 trailer script r6: handover (27 Nov)

Stopped at the 150k context guard. Branch `video/ca-trailers-15-01`, worktree `.claude/worktrees/b-ca-trailers-next`.

## Done

- `docs/video/scripts/ca15_trailer_script_r6.md` exists as a DRAFT (banner at the top). Sections 1 to 3, 8, 10, 11, 12 and Sources are newly written for the attacker/defender framing. Sections 4 to 7 and 9 are copied from r5 unedited.
- Episode facts checked for the draft (line numbers verified in `scenarios/ca15_shadow_it/scenario.json.erb` and `ink/nilesh_solanki.ink`): erb :323, :360, :410, :433, :445, :560, :578, :588, :594-:600, :616, :629, :652, :657, :660, :664, :665, :667, :671, :675, :691, :699, :764, :1583, :1596; ink :48, :61, :65, :68, :86, :87, :89, :92, :93. The attacker step is `stepAways` `red_stick`, `after: "mistake"`, and the brief says "you can try" (optional).
- No narrator clip exists for any id from v30 up (`~/video-takes-local/ca15/vo/`), so the changed lines took new ids v40 to v44. Cached v11 re-measured 5.760 s. Product clip VO9 is 4.608 s.

## Draft's changed lines (all clear both gate reads on paper)

| Beat | Line | Words | Gate | Worst | Slack |
|---|---|---|---|---|---|
| 2 | v40 "The only security training where you play the attacker first." | 10 | 5.92 | 5.70 | 0.22 |
| 6 | v41 "An attacker breaks in. IT never knew the copy existed." | 10 | 5.92 | 5.70 | 0.22 |
| 9a | v42 "Now you play the attacker." | 5 | 3.39 | 2.85 | 0.54 |
| 10 | v43 "Now you defend." | 3 | 2.13 | 1.71 | 0.42 |
| 13 | v44 "Play the attacker, then the defender. Learn on Hacktivity.co.uk." | 9 | 6.55 | 5.76 | 0.79 |

On-screen: 9a chip `NO LABEL, NO NOTE`; tab `YOUR TURN` to `DEFENDER`; blue card "Now you defend"; close card "Play the attacker ·" over "Then the defender"; "Also inside:" row `PERSONAL GROUP CHATS`, `FREE APPS`, `THE APPROVED WAYS`.

## Not done

1. **Check against `docs/video/recipes/ca-trailer-rules.md` (5438f4ded). I read only its headings and the ca15 lines.** Known clashes with the draft:
   - **S3** (line 33): ca15's attacker seat is "a short side exercise"; "Do not say 'First, you play the attacker' or 'Now the attacker's side'". The draft's v42 "Now you play the attacker.", v40 and v44 all break this, and the rules table (line 215) also counts the `ATTACKER` tab as an S2/S3 break. This clashes with the r6 brief itself ("the viewer plays the attacker ... then plays the defender"). The orchestrator has to say which wins before the lines are rewritten. A middle wording to consider: the choices half told as "see what each shortcut hands an attacker", and 9a as "Then try the attacker's side."
   - **S4**: one "The only..." line, spoken once, late, about the course. The draft has it at the open (beat 2). At the close it will not fit with the CTA in a 6.95 s window (12 words, rate read 6.84 against gate 6.55), so either the close line becomes the "The only..." line in 8 words or fewer plus the CTA, or beat 12/13 timings are reopened. Rules open question 1 (line 223) asks "you" or "your staff".
   - **S2**: also bans "scope" and "booked test"; add to the draft's banned list. Its note (line 29) matches the draft's A2 wording.
   - **S5**: the rules table suggests "Personal group chats", "Free apps and tools", "Approved alternatives" with its own line cites; compare with the draft's three chips.
   - T5 to T7 and M9 not read.
2. **Edit the carried-over sections of r6:**
   - Section 4: remove "confirmed by the R2 timing review".
   - Section 5: row 3 (t17: hide the Brief's first sentence "You're on an authorised exercise ...", owner question 11); row 9a (v42 at fixed lead 0.1, drop the v36c "found" placement text); row 10 card "Now you defend"; row 13 close card text and the "Also inside:" row; add the audit wording to "Never on screen".
   - Section 6: remove "(R5 m3: ...)" and "R5 m2" in t19; t17 hide + assert; add to all six takes the assert that no visible text matches `/authorised|exercise|audit|\btest\b/i`.
   - Section 9: remove "(checked in R3)".
   - Grep the whole file for `R[1-5]\b`, "review", "v36c", "v33", "v37", "v11b", "YOUR TURN", "AUTHORISED" and clear every leftover.
3. Verify caption character counts and the beat sum by script (counts in the draft were done by hand).
4. Review round R1, two files: `ca15_trailer_script_r6_review_R1_sell.md` and `_timing.md`; apply fixes; remove the DRAFT banner.
5. Final commit and report (hashes, 10-line framing summary, changed lines, open questions).

## Gotchas

- "authorised exercise" opens the brief in 40 CA scenario files; the draft raises it as owner questions 11 and 12, and the rules doc raises the same point as its open question 2.
- `tmp/` is gitignored; this note was added with `git add -f` on its explicit path.
- Scratchpad parts (head.md, sec8.md, tail.md) are already assembled into the draft; nothing else lives outside the repo.
- Nothing was voiced, captured or rendered.
