# Lab full cut (r2) handover, 4 Dec 2026

Worktree b-lab-video-close, branch video/lab-close-skin. Edit: tools/video/edits/lab_pentest_trailer.json (id lab_pentest_trailer_r1, 52.633 s, Cold Bond Circuit start 19.86 so the 25.934 lift lands on the first hero beat). Lint: 0 errors, 0 warnings (t52 real: t52_snack_lever 6.4 to 7.8).

Done: 16:9 rendered to ~/video-takes-local/lab_physical_pentest/renders/lab_pentest_trailer_r1_16x9.mp4 (+ .srt, .contact.png). -14.0 LUFS, peak -1.5 dBFS, 52.633 s. Frame checks at full size: t47 last frame (empty keypad), t30 last frame (Reading ID), t41 (dots only), t50 (no password), t44 (no key), t53 crop.
Open: render 9:16 then 1:1 (scripts: scratchpad run169.sh takes the aspect; or run render.sh with BE_TAKES_DIR=~/video-takes-local/lab_physical_pentest/takes BE_RENDER_DIR=.../renders under flock + nice, load <=20, no Xvfb :98). Check every short cut in both aspects (9:16 crops were set by estimate: panels use zoom 0.5625, world shots 1.125). Merge video/lab-pentest-scout (1f3ce98bf) for the t52 takes-table row if wanted.
Gotcha: pgrep -f 'Xvfb :98' matches any of your own shell commands that contain that text; never put it in a command you leave running.
