# Len Okafor wrong-facing frames (fix/len-walk-frames, from main 5f4fe2863)

Reviewed every animation and direction in len.png (walk, breathing-idle, cross-punch, lead-jab,
taking-punch, falling-back-death, sit, pose_drink/phone/use) on enlarged nearest-neighbour sheets.
Walk, lead-jab, sit and the pose rows are clean. Fixed (overrides in tools/pixellab_overrides/len/):

| Animation | Dir | Frames | Problem | Fix |
|---|---|---|---|---|
| breathing-idle | south | 3 | back view in a front row | copy frame 1 (no opposite for south) |
| taking-punch | south | 2, 3 | back of head / dark face | copy frame 1 (for 2), frame 4 (for 3) (no opposite) |
| falling-back-death | south-west | 2-6 | back view, no face | mirror south-east 2-6 |
| falling-back-death | north-west | 0, 1 | front view to camera | mirror north-east 0, 1 |
| cross-punch | north-west | 0-4 | chest and lanyard to camera | mirror north-east 0-4 |

South has no opposite direction, so the three south frames use a neighbouring frame of the same row
instead of a mirror. Seen and left alone: cross-punch south #2 has a white blob under the feet (white
background, not a facing fault); taking-punch north #2-3 show a tan stripe on the back (colour glitch);
cross-punch north-west #5 turns its face left (acceptable).

Rebuild note: the local export cache lacked the sit/pose states, so `import --offline` dropped the
24 pose frames and the drift audit (offline) reported them as edits. The atlas was rebuilt with an
online import into a scratch --assets-dir (free zip download, overrides applied), then copied in.
len.json is byte-identical to main's; exactly the 15 fixed frames differ in len.png.
Contact sheet: len_before_after.png. Live check: live_probe.mjs on :3406 (288/288 frames, no errors).
