# ca02 r4 handover (30 Nov, stopped early: two premises of the brief were false)

## Done
- Retakes passed (check.json pass, drops 0.19/0.19/0.37 %), copied into ~/video-takes-local/ca02/takes (old t02/t02n moved to takes/pre_r4/). Stage copies also in ~/video-takes-local/_v3stage/ca02/takes.
  - t02_attack_run (49.54 s), t02n_attack_run_narrow (49.47 s): result panel now reads "A Word CV is what she expects. Office blocks its macros by default, so it only runs if she switches content on" (frame checked at 37.6 s). Attach field reads "CV (Word document) (document)" (frame 34.7 and 35.6 checked). No zip label exists in the r4 script, so that old complaint is moot.
  - t07r_chidi_prompt (24.55 s; script tools/video/takes/ca02/t07r_chidi_prompt.mjs, commit c13143d90): Chidi bubble hidden (bubble-state-check: visible false, alpha 0, patched). Frames at 6.1, 7.5, 9.3, 11.6, 14, 18.1 checked: no bubble, Chidi seated at his PC (about x 590, y 630 source, centre the crop on that, not 570), nobody at a drinks machine; a "!" appears over him from bark 2.
- Pinned from full decodes (frame diffs, ffmpeg -ss after -i):
  - t02: role fills 27.433, manager 31.067, attach value 34.100, result panel 37.533, send mark 37.450. Edit windows: build_a 27.03-33.62 (10 beats), build_b 33.62-36.26, lands 37.43-41.39 (panel up 0.10 in, 3.86 s visible). Research: start about 11.82 (vacancy mark 14.663 at 2.845 in); NOT frame-checked yet.
  - t02n: role 27.40, manager 30.97, attach 33.93, panel 37.433. Windows: build_a 27.00-33.59, build_b 33.59-36.23 (attach 0.34 in), lands 37.33-41.29. Research start about 12.01; not frame-checked.
  - t07r: audio-start bark1 6.359, bark2 11.724. hook = 6.10-9.40; chidi_end = 11.594-18.184. Fatima bark3 at 20.8, clear.

## Blocked: premises that were false
1. The r4 script's takes `t10_inbox` and `t10n_inbox_narrow` (define, item, choice, lesson_a, lesson_b: five of fifteen shots) do not exist and have no take script. Script section "New take: t10_inbox" gives the full spec (six sections, hidden "0 of 7 sorted", verdict row hidden except choice, boxes marked). They need a live DOM pass (inbox-triage / mail-client classes) first.
2. The r4 VO is not voiced. docs/video/ca_final5_vo_measured.json and the manifest cover ca07, ca08, ca11, ca12, ca13, ca15, ca17, ca20, ca03 only, not ca02. Cached and usable: v1 (note: Sulafat_v2/trim/v1.mp3 is the OLD 4.704 s line, script says use the one measured 5.112 s from ca16/vo/Sulafat_v2/trim/v1.mp3), v2, v3, v5 in ca02/vo/Sulafat_v2/trim. To voice: v30, v31 (first), v20, v23, v22, v24, v25, v26a, v26b. Chidi's two lines are cast audio from the game (no VO).
Without 1 and 2 no edit can lint or render, so no edit list, no runner.

## Next steps
1. Write tools/video/takes/ca02/t10_inbox.mjs and t10n_inbox_narrow.mjs (copy t05_inbox_list.mjs run B; spec in script "New take" table), run under the browser lock, check frames.
2. Voice the nine clips (Sulafat, ca15 style; manifest style line in docs/video/ca_final5_vo_manifest.md), measure against the script's Max clip column, add a ca02 section to the manifest.
3. Generator tools/video/edits/gen/ca02_r4_gen.py modelled on gen/ca05_r2_gen.py (113 beats x 0.6592 s = 74.49 s; shot table in script; close with timing, wordmark, chips, mark_y 1:1, stages.split 6.20; masks table in script). Edits ca02_trailer_r4.json and _narrow.json. Lint with --final --takes-dir ~/video-takes-local/ca02/takes.
4. Renders with the flock ca0_render.lock runner from the brief, status in $SCR/ca02rs/status.txt.

## Update: t10 takes recorded (30 Nov)
- tools/video/takes/ca02/t10_inbox.mjs, t10n_inbox_narrow.mjs. Both check pass, drops 0.2 %. Outputs in ~/video-takes-local/ca02/takes (and _v3stage). t10 47.04 s, t10n 47.30 s.
- Pinned from 30 fps frame-diff decode (trimmed file time): t10: list on screen 5.30-15.77 (nothing selected), item 15.77-22.93, choice 22.93-28.07, real_pdf (Tendai) 29.03-34.30, real_word (Darius) 34.30-39.50, trap 39.50-46.8.
  t10n: list 5.43-16.03, item 16.03-23.27, choice 23.27-28.33, real_pdf 29.37-34.57, real_word 34.57-39.80, trap 39.80-47.1.
- Frames checked: list (clean, no tally, no selection), item, choice (Trust/Report/Delete up, nothing pressed), Tendai, Darius (reads as ordinary application, no ask: use Darius), trap, on both takes.
- Boxes in marks (css px): t10 label-box 835,286,259x52; paragraph = line-boxes lines 3-5 (y 401-467, x 835-1372); t10n label x 867, lines x 867-1303.
- Game limits: no pointer drawn in the recording; the "Report" and "Delete" hint text shows on the buttons; selected row has an orange outline from click on (list section is clean); t10n list names truncate ("Jordan Ke..."); Jordan's email is seven lines (greeting, "Please find my CV...", the 3-line ask paragraph, Regards, name).

## Update: edit built, lint clean, renders queued (30 Nov)
- Generator tools/video/edits/gen/ca02_r4_gen.py (commit df25affbe) writes ca02_trailer_r4.json (16:9, t02/t10) and ca02_trailer_r4_narrow.json (9:16, 1:1, t02n/t10n). Both 15 shots, 74.4896 s, lint --final 0 errors, 0 warnings.
- VO per CA0 rulings: v1 = v1_ca16.mp3; v30 at 66.26 (close + 1.00); v31 (2.832 s) and ca.stages.split moved together to 71.36 / 6.10 (0.68 s after v30 ends, 0.30 s before the cut). Third close chip "Researching the recruiter" (Darius under lesson_a).
- Take windows used (trimmed s): t02 research 11.82, build_a 27.03, build_b 33.62, lands 37.43; t02n 12.01, 27.00, 33.59, 37.33. t10: define 6.50, item 16.60, choice 23.90, lesson_a (Darius) 34.55, lesson_b (trap) 39.90; t10n 6.50, 16.90, 24.10, 34.85, 40.20. t07r hook 6.10, chidi_end 11.594, crop centre (590, 630).
- Masks: panel colour #161c2f (form, result), #242c48 (inbox), button colour #556b8b. Item/choice/lesson_b: header lines y 220-284, greeting+"Please find my CV" y 351-397, sign-off y 471-522 (x 830-1398 wide, 862-1300 narrow). Choice adds hint-text masks over Trust/Report/Delete (y 597-662 wide, 597-682 narrow). t02/t02n build and lands masks per script; narrow also masks Red flags + Back/Send (y 716-880) and the Compose sliver (x 1204-1232, y 58-112; colour guess, check the 9:16 still).
- Stills script $SCR/ca02rs/stills.sh (13 frames x 3 aspects into $SCR/ca02rs/s/) queued on ca0_render.lock; was behind about nine other jobs. NOT YET LOOKED AT: check Compose-sliver mask, hook/chidi crop vs game subtitle bar in 9:16, the To line clear of the chip in build_a, 1:1 item/choice crops, caption collisions.
- Runner $SCR/ca02rs/run.sh (16:9, then 9:16, 1:1 narrow) started; status in $SCR/ca02rs/status.txt, log render.log. If stills show a fix, edit the gen, regenerate, relint and recommit; renders read the JSON when each one starts.
