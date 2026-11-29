# ca11 r2 edit handover (stopped at context guard; NOT rendered)

Worktree .claude/worktrees/b-ca-trailers-next. Generator tools/video/edits/gen/ca11_r2_gen.py writes tools/video/edits/ca11_trailer_r2.json (16:9, t06) and ca11_trailer_r2_narrow.json (9:16/1:1, t06b). Lint --final: 0 errors, 3 pace warnings (v5, v7, v8; r5 accepts). Length 74.113 s. Music Quietly Cinematic start 26.992 (film 0.19 s = beat 41, downbeat 27.182).

## Departures from r5 (to record in docs/video/takes_ca11.md, not yet written)
- blue_card join is `seam`, not `flip` (lint: flip is gameplay-to-gameplay only).
- Insets carry no label. t06b 9:16 is zoom 0.5625 and 1:1 zoom 1 (client 920 wide), so key/fake/list text comes from scale-2 insets (CA0 ruling); 16:9 key/fake use t06 zoom 2 window y170-710, no inset.
- t03n inset src x moved to 408/422 (first glyph was clipped at 416/430). Check again.
- Take audio at -60 dB under notepad, list, key, fake.
- Source ins: t01b 2.144 (audio onset 2.344 - 0.2); topic 4.094; goal 10.027; pad 14.642; call 18.663; land 22.65; list 0.805; key 5.419; fake 10.732; end t09 3.615 (10.547 s one shot, caption cue 2 4.10-5.25).

## Stills done (16:9 fully real, checked)
Hook, cards, notepad insets, key, fake, end, close all look right at 16:9. Open questions: v6 two-line top caption vs Priya row at land start (need still at frames 935-960); 9:16 pad inset at y60 sits just under the chips (looked fine).
Stills for 9:16/1:1 are unreliable: many came out as PLACEHOLDER takes (checker pattern) for key/fake/end in 9:16 and everything in 1:1. Cause not found: probably concurrent still.mjs bundle cleanup removing the synced take links. Rerun with scratchpad r11/stills.sh (ASP="9:16" FR="..." env) after `node scripts/sync-assets.mjs --takes-dir ~/video-takes-local/ca11/takes`, one aspect at a time, or just render and read contact sheets.

## Next
1. Commit regenerated JSONs (done below if this note is committed).
2. Render one at a time: cd tools/video/remotion; FOOTAGE_ROOT=~/video-takes-local BE_TAKES_DIR=~/video-takes-local/ca11/takes BE_RENDER_DIR=~/video-takes-local/ca11/renders BE_VIDEO_SCRATCH=<scratchpad>/r11/render nice -n 19 ./render.sh ../edits/ca11_trailer_r2.json 16:9 (then ..._narrow.json 9:16, 1:1). Env per ca17 handover: FOOTAGE_ROOT set explicitly.
3. ffprobe ~74.113; ebur128 -14 (13.9-14.1), TP < -1; read contact sheets; check land caption vs Priya row (move caption/voPos if clash), no "Break Escape" on screen, text >= 32 px.
4. Add departures row to docs/video/takes_ca11.md; commit by explicit path.

## Update 28 Nov: r2 rendered
Renders in ~/video-takes-local/ca11/renders/ca11_trailer_r2_{16x9,narrow_9x16,narrow_1x1}.mp4 (+contact sheets, .srt). 74.100 s, -14.0 LUFS, TP -1.4. Land caption bottom at 16:9; 1:1 end card mark_y 0.04 (text ~32 px). Departures recorded in docs/video/takes_ca11.md. Music start 26.992 confirmed on beat 41 downbeat (27.182). Not done: individual 9:16/1:1 inset stills (checked via contact sheets only).
