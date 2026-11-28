# Trailer re-plan ca07 beat 8 and ca17 hook/format: handover (28 Nov)

Stopped at the context limit. Worktree b-ca-trailers-next, branch video/ca-trailers-15-01.

## Done: ca07 (Job 1)
- `docs/video/scripts/ca07_trailer_script_r9.md` written (copied from r8 and edited): beat 8 now 18 beats (7.584 s), cloned voicemail played in the clear after an on-screen Play press; v25 retired (M9: no narrator over a cast line); no new narrator lines; total 177 beats = 74.579 s (M10 ceiling). A/B is owner question 9 (option B, costs 5 beats from pick, lands and email). Leftover r8 text still mentions v25 in the reserve table and the T11 sources list (harmless; tidy in a delta review).
- `docs/video/takes_ca07.md`: new section "To capture: t05c_cloned_play and t05d_cloned_play_narrow".
- Clip facts: cloned 9f65ffb2... 26.040 s, speech 0.00-6.02 then pause 6.02-6.78; genuine b4b3574d... 16.848 s, "Hi, it's Ravinder." 0.00-1.61, pause 1.61-2.02.
- The voicemail has no separate subtitle lane in the engine (triage-kinds.js `voicemail()`): the card's transcript is the game's text, so r9 treats transcript line 1 as the cast caption (M11/M12).

## Done: ca17 (Job 2), 28 Nov
- `docs/video/scripts/ca17_trailer_script_r3.md`: the episode now runs Brief, play (outsider at the dispatch PC), flip, defend (week, cards, inbox), debrief, so r3 adds red card "You plant a free converter", desk shot (t08), blue card "You sit at the same desk", week shot (t09); hook 4.87 s; format = Nilesh sentence 3 before the red card (5.11 s); montage 5 to 3 cards; total 74.11 s. New VO to voice: v11 "You play the attacker first.", v12 "Your converter's on their PC. What can it reach?", v13 "Set five calls, then see what held."
- `docs/video/takes_ca17.md`: new "Re-plan 28 Nov" section (t01, t04, t04b, t05 to capture; t08, t09 new; t02, t06, t07 unaffected; t05b not needed). Old script marked superseded.
- Open: a review round on r3; dry runs of the seeded entry states; t08/t09 geometry; music length 74.11 s from start 95.545.

## Earlier facts gathered for ca17
- New welcome clip: `tts_cache/ca17_acceptable_use_defend/bc83cd940ac6d53ec6a7427ea37019bb.mp3` (npc nilesh_solanki, generated 2026-11-27), 12.072 s. silencedetect -40 dB, 0.12 s: "Nilesh," 0.21-0.79; "service desk." 0.93-1.62; gap 1.62-2.54; "Every rule here has a 'because'." 2.54-4.73; gap 4.73-5.03; "First the dispatch desk, as an outsider," 5.03-8.42; gap 8.42-8.75; "then the week, then the 'can I?' cards." 8.75-9.87; gap 9.87-10.42; "If you're not sure, ask." 10.42-11.79.
- Hook (sentences 1-2): in at clip 0.01, out at 4.88 (mid-gap) = 4.87 s, under the 5.0 s cold-open limit (was 4.1 / 3.88 s). Re-measure on the recorded take.
- Format beat: old sentence 3 ("Sort the cards into Allowed, Not allowed and Ask first, then a short inbox.") is gone. New sentence 3 runs 5.03-9.87 (4.84 s). The old format beat (6.2 s, cut card bins/inbox order) and the inbox_list/inbox_card shots must be checked against the real episode order: dispatch desk as an outsider, then "the week", then the cards. Read scenarios/ca17*/scenario.json.erb and its ink (read-only) to confirm what "the dispatch desk, as an outsider" and "the week" are, and whether the inbox still exists in that order. Never invent features.
- Script: docs/video/scripts/ca17_trailer_script.md (hook row line 11, format row line 16, stale cast cut points line 42). Edit plan: tmp/handover/ca0/HANDOVER_edit_ca17.md (takes t01_nilesh_talk serves hook and format; the game bar prints the whole line, so burned captions carry it; crop above y 850).
- Still to do: write the next ca17 revision with a change list; update docs/video/takes_ca17.md for t01, t04, t05 ("to capture") and name the unaffected takes; commit with explicit paths.
