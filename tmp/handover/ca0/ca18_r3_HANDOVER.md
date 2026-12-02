# ca18 trailer r3 handover (stopped at the context guard, 156k tokens)

## Done
- Take scripts (copies of the r2 scripts, headers updated): tools/video/takes/ca18/t01_ama_hook_v2.mjs, t03_ama_flip_v2.mjs. Only t01 and t03 show Ama (grep of all ca18 take scripts); t02*/t04*/t05*/t06 do not.
- Both recorded on :3456 / :147 under the render lock (runner: scratchpad ca18r3/take.sh, which flocks ca0_render.lock around run-take.sh). Both passed check, 0 problems. Files copied to ~/video-takes-local/ca18/takes/ (originals in ~/video-takes-local/_v3stage/ca18/takes/).
  - t01_ama_hook_v2: 14.7 s, drop 0.59%, offset -73/-98 ms. line2_start 9.649, line2_end 13.058, chat-closed 13.507 (trimmed clock). Old take: line2_start 9.855, in 9.995 (= start + 0.14). NEW hook in = 9.789, out 13.389 (3.60 s).
  - t03_ama_flip_v2: 32.5 s, drop 0.29%, offset -87/-87 ms. a6_start 24.648, a6_end 30.527, chat-closed 31.037. Old: a6_start 24.697, in 24.76 (= start + 0.063). NEW ama_flip in = 24.711, out 30.911 (6.20 s). Keep the lines[] timings (0.15-2.78, 3.0-5.57) as in r2.
- Frame checks (scratchpad ca18r3/h/: sheet.png, face.png, sheet3.png, face3.png, cmp.png old-vs-new): mouth shapes change through closed, teeth, round, open on her lines; glasses and head hold still across frames; no flicker rectangle or cell jump seen. Facing: old art faced screen-right; new art stands at the right of the frame turned to screen-left (into the room, toward the player), matching the other chat NPCs as far as I could check (only Ama appears in person-chat in this trailer). Nothing wrong, so no STOP.
- VO: made ~/video-takes-local/ca18/vo/Sulafat_v2/trim/v17a_r3.mp3 (v17.mp3 first 2.70 s, 80 ms fade, 2.76 s file; the "A different password for every account." half; speech ends 2.54 s, gap to 2.82 s).

## VO plan for the gen script (not written yet)
r2 has v17 (file v17.mp3, 56.98, caption false, srt false) plus caption-only v17a (56.98-59.60) and v17b (59.78-61.45). Mix does not trim files by cue length, and lint warns if the file is >0.3 s longer than the cue. r3: drop the v17 cue; v17a gets file VO+"v17a_r3.mp3", start 56.98 end 59.60 (caption as r2); v17b gets file VO+"v17alt_b2.mp3", start 59.78 end 61.46 (1.68 s), text/caption "Not one from the website."; no srt:false needed. Assumption: the owner wants only the b half swapped and the a half kept (the brief said b2 fits the v17b slot).

## To do
1. Write tools/video/edits/gen/ca18_r3_gen.py: copy gen/ca18_r2_gen.py, ids ca18_trailer_r3 and ca18_trailer_r3_narrow, title/script text "round 3", hook file t01_ama_hook_v2.trimmed.mkv in 9.789 (out +3.60), ama_flip file t03_ama_flip_v2.trimmed.mkv in 24.711, VO change above, then `python3` it. Framings: new takes have the same camera (full frame 1920x1080, same bar position: frames show the subtitle bar at the same place; confirm the masks m16 and the 9:16 bar masks still cover it with a real frame at each aspect).
2. Lint: `node tools/video/remotion/scripts/lint-edit.mjs tools/video/edits/ca18_trailer_r3.json --final --takes-dir ~/video-takes-local/ca18/takes` (and the narrow one): 0 errors. If it flags a sprite, re-take.
3. Render 3 aspects under the lock, as scratchpad ca18rs/run.sh (ids r3, scratch dirs d/e/f). Another agent renders under the same lock, so expect a queue. Start with setsid nohup, wait with an until loop.
4. Checks: contact sheets, 4 fps frames over each Ama shot (hook 0-3.6 s, ama_flip about 25.6-31.8 s of the output; derive from the edit) and around 56-62 s in all three aspects; audio at v17 says "Not one from the website."; length matches edit; LUFS 13.9-14.1 (target -14), true peak under -1 dBTP; .srt has v17a and v17b lines. Try to fix the 1:1 hook dialogue strip cut at both edges (known r2 flaw) if cheap.
5. Commit by explicit path: take scripts, gen script, the two r3 JSONs, this handover (git add -f). Never dungeon_graph.*, pre1.mjs, token.txt, __pycache__, ca12 files.
## Gotchas
- Captures hold ca0_render.lock via take.sh; renders by ca-product-trailer/ca-trailer-pilot agents were running, so a take waited ~25 min.
- The take JSON/.mkv files were not committed (they live in ~/video-takes-local).
