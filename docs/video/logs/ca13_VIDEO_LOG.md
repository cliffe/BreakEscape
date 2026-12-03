# ca13 "The AI assistant" trailer: video log

Episode ca13 of Cyber Aware. Recipe: `docs/video/recipes/course-trailer.md`. Newest at the bottom. Earlier rounds (r1 to r3) are recorded in `tmp/handover/ca0/CA_RESUME.md` and `tmp/handover/ca0/ca13_r3_HANDOVER.md`; this log starts at round 3's verdict.

## Round 3 answers (2026-12-03)

- Review page: https://claude.ai/artifact/THdRbEjYo1bqFBz9dD3iBZ (feedback key `ca13_r3`).
- q1 (caption over the Send button, 9:16 build shot): re-frame the 9:16 build shot so the caption no longer covers Send.
- q2 (paste shot): leave it out. It is not in the cut and stays out.
- q3 (music level): keep the music at -7 dB.
- Verdict: Ship it, with the q1 change.

## Round 4 (2026-12-03)

- Edits: `tools/video/edits/ca13_trailer_r4.json` (16:9, unchanged from r3) and `tools/video/edits/ca13_trailer_r4_narrow.json` (9:16 and 1:1).
- Change: in the 9:16 build shot (20.21 to 28.42 s) the burned captions for v21 ("Write an invoice email. Hide a line.") and v22 ("Then send it to the shared inbox.") sat at the default plate position and covered Back, Send and the "Choose how to word this" hint. The build shot now carries `voY: {"9:16": 1150}` (plate centre in output px, the shot-level override CaVo reads; a per-cue `caption_top` is only read under `vo_skin: safetynet`, so it did nothing here), which lifts the plate into the empty middle of the compose panel. The crop stays at 9:16 zoom 1.125 (whole multiple, no push-in).
- 1:1: checked, no change. The 2x crop does not show the Send button; the caption only overlaps the lower part of the hidden-line box, as it did in round 3.
- Music stays at -7 dB (`gain_db`). No paste shot. No new footage.
- Not exported to hacktivity-videos; owner checks the frames first.
- Renders (all 74.53 s, -14.0 LUFS, true peak -2.3 dBTP), after raising the closing "only" cue's `gain_db` from 2.0 to 2.3 in both edits: `~/video-takes-local/ca13/renders/ca13_trailer_r4_16x9.mp4` (5,790,050 bytes), `ca13_trailer_r4_narrow_9x16.mp4` (6,805,344), `ca13_trailer_r4_narrow_1x1.mp4` (4,964,489), plus the `.srt` files (17 cues) and contact sheets. Per-cue momentary max for all 12 cues is -10.1 to -10.5 LUFS ("only" now -10.3), identical in all three aspects. Stills: `ca13_r4_build_9x16.png`, `ca13_r4_build_1x1.png`.
