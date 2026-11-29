# ca00 r2 build handover (29 Nov 2026, context guard stop)

Worktree b-ca-trailers-next, branch video/ca-trailers-15-01.

## Done
- Step 1 voiced: v6 "Make your approach." 1.560 s, n1 3.264 s, n2 4.992 s, in ~/video-takes-local/ca00/vo/Sulafat_v2/trim/ (reserves not needed). v6 pace fine (1.9 w/s). Manifest section added to docs/video/ca_final5_vo_manifest.md.
- Step 2: sprite markers: t01, t02, t05_anjali_end carry player-sprite female_office_worker_v2; t03, t03b and ca12 t04/t05/t06r/t07 carry no sprite marker (owner ruling: fine). t06r symlinks added in ca00/takes (trimmed.mkv and markers). t07: frames at 19.7, 21.0, 23.6 show panel only (dim room behind, no hooded avatar); hooded avatar appears only at 23.9. Not yet checked 23.60-23.70 frame by frame.
- Step 3/4: tools/video/edits/gen/ca00_r2_gen.py writes ca00_trailer_r2.json and _narrow.json (71.056 s). Lint --final: 0 errors, 0 warnings on both.

## Open: BUG found in the hook cut (fix before commit/render)
Full decode of t02_darren_hello.trimmed.mkv: the picture is the room map until 3.033 s, Darren's portrait and bar appear at 3.033 (marker portrait-up 2.929, line-start 2.896 lag/lead the picture), chat closes at 6.800 (picture). The script's hook in 2.75 shows 0.28 s of room map. Audio of Darren: script says 0.44-3.40 in shot, i.e. source 3.19-6.15 (check against audio, not marks). Options: in 3.067, out <= 6.80 means at most 3.733 s (5.66 beats, off grid; 5 beats = 3.296 s shifts every later cut by one beat, music.start and VO cues). Needs an owner/orchestrator decision; I did not change it.

## Still to do
- Verify the other in/out points: contact sheets (in-1f, in, out-2f, out-1f) for all 12 gameplay shots looked right in /tmp scratchpad ca00w/sheet0.png, sheet1.png except the hook. Things to eyeball further: 'how' first frames, t06r door in 17.937 (menu 3 fade at 21.967), pretext, research Noted box.
- 9:16/1:1 window x 360-1440 puts the bar text (starts x ~360) exactly on the left edge; check a render still and shift to x 340-1420 (cx .4427) if clipped.
- Insets: 9:16 at y 290 and 1:1 at y 60 are my guesses (label tab needs room above); check stills.
- Commit generator, both edits, manifest, this note (git add -f for the note), explicit paths.
- Render with flock (cmd in the brief), narrow edit for 9:16 and 1:1; check duration, -14 LUFS, TP < -1, contact sheet, banned words; review copies under 14 MB.
- Gotcha: trim_vo.py reuses in/out of an existing Sulafat/trim/<id>.mp3 (moved aside for v6).
