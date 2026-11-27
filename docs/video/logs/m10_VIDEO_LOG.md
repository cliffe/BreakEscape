
## 25 Nov: m10 trailer v2 edit list (no render)
- Owner notes applied in tools/video/edits/m10_trailer60.json (id m10_trailer60_v2). Lint 0 errors (real_hacking placeholder warning only).
- Removed flash_arakawa/malhotra/price/marchetti (1.867 s after the hook). Filled with one shot, post_team (t25_walk_gate 6.2-8.067, 56 frames, forward post with the team), so the Mission 10 card and everything after keep their beat-grid positions (card on the 10.28 lift, length 60.00 s). Hook, "Now it's my turn." cue, HaX breaker line and Hybrid Attack 1 @98.599 unchanged.
- Crescendo cr_* framings refitted from the in-point frame per aspect. Faces (arakawa2, kowalczyk, imran, asante, fonoti, nightshade): zoom 1.2, cy 0.416 so the whole figure sits inside and the window ends above the subtitle name line (2-line subtitles put the name at about y 0.85); 16:9 cx 0.53 (excludes the close X), 9:16/1:1 cx centred on the figure. Panels and props: whole panel plus 4 % margin, 16:9 and 1:1 never below 1.0, 9:16 down to 0.57 (letterbox). cr_cloner and cr_reader show no UID (blur is in the take).
- Left as they were: gallery_bark (t16) and ending_wide/ending_close (t14), pending re-takes.
- Contact sheets: scratchpad m10v2/crescendo_16x9.png, crescendo_9x16.png, crescendo_1x1.png.

## 27 Nov: owner feedback on m10 v3 (page C, https://claude.ai/artifact/PnCMmvZdaV8JFmGdW3VKZk, pasted in chat)
Verdict: revise. Tesseract glasses and mouth: right. Music (Hybrid Attack 1): keep.
Notes (timestamps are in the v3 render, opening bumper included, so about 6 s ahead of the edit list's shot times):
1. 0:05 Netherton: "he publishes every security vulnerability"? Update the line in the game and the trailer. Decision: "every vulnerability we ever catalogued". "Every security vulnerability" on its own would claim the world's whole set; the Publication is SAFETYNET's catalogue only (Tesseract: "hoarding the world's weak points"). The second sentence becomes "Each one, with working detail, free, to anyone." so it doesn't echo "every". Ink edit, re-voice (TTS OK since 22 Nov), ink routes, then re-take t10 for hook_netherton.
2. 0:08 (post_team, forward post wide): NPCs should be moving. Re-take with office-life NPCs walking.
3. Card "Disable the Security" becomes "Disable Their Security".
4. 0:24 (gallery_bark): the player stands where the guard goes to look. Re-take t16 with the player clear of the guard's path.
5. 0:42 (charge): give the player a punched reaction. The player atlas has the stock `taking-punch` (played as `hit` in player.js). Re-take so the hit and reaction are in the shot.
6. Cut the VO "Now it's my turn." (trailer only; the ink line stays).
7. More hacking footage, msf loading. No take has an msfconsole banner (every run uses `msfconsole -q`, CONSOLE_CLIPS.md). Available without a new VM capture: the m10 foothold msf module run in `vm_console_solution.trimmed.mkv` (CONSOLE_CLIPS.md, m10 row) and the unused m10 recon clip. Plan: cut the msf module-run clip and lengthen the Real Hacking section. A banner would need a new run in the VM environment.
