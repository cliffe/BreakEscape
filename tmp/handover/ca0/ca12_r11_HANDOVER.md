# ca12 r11 handover (door_ask / door_walk / door_sign retake)

## Done
- New take script tools/video/takes/ca12/t24d_studio_door.mjs (t24c plus: interact held until Camila's world bubble is gone + BE_T24D_HOLD ms; learner walks up to door row then right only to BE_T24D_STOP=268 and stands still, no walking into the gate).
- Take recorded and passed: ~/video-takes-local/ca12/takes/t24d_studio_door.trimmed.mkv (36.54 s, drop 0.43%, offsets -110/-120 corrected). Runner: scratchpad ca12rs/take_t24d.sh (takes the ca0_render.lock flock; display :147, port 3456, BE_SPRITE=female_office_worker_v2). Marks in t24d_studio_door.trimmed.markers.json.

## Marks (trimmed clock, s)
- Camila gate->fade-in at 0.5-1.0 (scenario fade, how:"faded"); bubble 0.92 -> 7.63 (stays up, long); player walks up 1.28-2.6; camera settles at its final 3x zoom ~2.5 s; portrait line-start 10.29.
- chat-closed 20.36; learner walk 20.41-21.5 (stops at x~268, no wall walk); gate opened 21.96; Camila passes gate ~22.5-24, to desk (464,224) arrives 27.36; gate closed 28.32; Camila stays at desk to 36.

## Findings for the edit
- door_ask: use source t24d_studio_door in ~2.8, out in+3.408 (6.208): Camila solid, bubble visible whole time, voice line not yet started. 
- Framing GOTCHA: in t24d the picture occupies only the lower right of the 1920x1080 frame (black above y~300 and left of x~555 at the settled camera, picture runs off right/bottom). The old door_ask framing (16:9 cx .573 cy .315 zoom 2) assumed the t24b camera (big picture) and would show a black band. Pick framings by cropping real frames (ffmpeg crop=960:540:x:y at 16:9 zoom 2; 9:16 360x640 at 1.6875; 1:1 540x540 at zoom 2), all inside x>=555, y>=300. Full frame at t=4.5 has Camila at about (1170,590) full-frame px, bubble above her.
- door_walk / door_sign: choose windows from ~20.4-21.5 (learner stops) and ~26-29.5 (Camila reaches desk); check player idle/facing and no black band per aspect.

## Open
- Write tools/video/edits/gen/ca12_r11_gen.py (load ca12_trailer_r10g.json and ca12_trailer_r10h_narrow.json; change only door_ask/door_walk/door_sign source.file=t24d_studio_door.trimmed.mkv, in/out, framing, keep durations 3.408/1.363/3.408; ids ca12_trailer_r11 and ca12_trailer_r11_narrow; spoiler note text).
- Lint (--final, --takes-dir ~/video-takes-local/ca12/takes), run_r11.sh from run_r10g.sh pattern (16:9 from r11.json; 9:16 and 1:1 from r11_narrow.json), render all three, frame checks 4 fps 46-59 s, LUFS/true peak/length 73.6 s, commit.
- Check no render is running (another session renders ca_product under the same lock) before any further capture.

## Files
- tools/video/takes/ca12/t24d_studio_door.mjs, this note. Not committed: generator, edit JSONs.
