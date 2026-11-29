# ca11 r3 handover (29 Nov 2026)

## Done
- t03n_notepad_run.mjs rewritten for the redesigned notepad (email card, 3 steps, pad left, "On the phone" log right, calls reveal line by line at 350 ms). Same beat order as before; new timeline in the script header (row_pick T+10.915, ring_1 row_pick+3.9, swap_off ring_1+3.9, ring_2 swap_off+0.7). setPlayerName added.
- Old t03n files moved to ~/video-takes-local/ca11/takes/pre_ux_2911/.
- Re-recorded under ca0_avatar.lock on :147, game 14567: check pass, dropPct 0.09, offsets -68/-48 ms, trimmed len 33.27 s. New files ~/video-takes-local/ca11/takes/t03n_notepad_run.*. Frames/contact sheet NOT yet viewed.
- Dry-run screenshots of the new UI (1920x1080, pinned bezel): scratchpad/ca11r3/dry1/*.png (first, pick, jot4, call1, swap, call2).

## Sprite read-back PROBLEM
Read-back printed female_office_worker_v2, not cliffe_schreuders. new-game.log says "female_office_worker_v2 -> female_office_worker_v2": the pref was ALREADY female_office_worker_v2 before my run (someone else's unrestored swap, or a run holding it). restore-sprite.rb 14567 had nothing to restore. sprite-restore-14454.txt (1 female_hacker_hood_v2 mei_lin_chow) is not mine. I did not write the pref. Owner/CA0 must decide what it should be (cliffe_schreuders expected).

## Not done
- Check frames: office worker, "Player", new UI, no stray data.
- Gen: ca11_r2_gen.py -> make ca11_r3_gen.py (ids ca11_trailer_r3, ca11_trailer_r3_narrow; base on r2 gen, which reads ca11_trailer_r1.json for beat/duck).
  - t01b hook in: 2.144 -> 2.148 (audio onset 2.336 s in new take, minus 0.2 pre-roll... new silence_end 2.336, so in = 2.136; old onset 2.344 gave 2.144).
  - t09 end in: 3.615 -> 3.452 (new silence_end 3.652, old onset 3.816 gave 3.615).
  - q6: the r2 gen ALREADY puts "land" voPos 16:9 at "bottom" (9:16 and 1:1 top). Keep.
  - t03n in-points from the new marks (trimmed clock, read t03n_notepad_run.trimmed.markers.json): topic in = first_screen+0.087 (dur 5.933), goal in = first_screen+6.02, pad in = row_pick-0.3 (dur 3.955), call in = ring_1-0.15 (3.955), land in = ring_1+3.7 (5.274; landed panel shows at about ring_2+3.15, hold ~1 s).
  - Crop window 9:16/1:1: x 420-1500, so cx = 0.5 (was 952/1920); sheet is 418-1502, 2 px clipped each side.
  - Inset rects need re-placing from the marks (goal_box, pad_box, log1_box, landed_box): goal line about x412 y107 w540 h22; pad lines about x430 y638+ (w392); stall lines in the log about x862 y850 w540 h110 at scrollTop 100; landed paragraph from landed_box.
  - VO text still matches (four details, miss one, three details).
- Lint both edits, render 3 aspects (rend.sh pattern in scratchpad/ca03r3, locks, nice, loudnorm fix), review copies, commit.
