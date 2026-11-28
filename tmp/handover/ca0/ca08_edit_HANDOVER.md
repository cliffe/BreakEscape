# ca08 r2 edit handover (stopped at ~150k tokens: nothing built, no render, no stills)

Worktree b-ca-trailers-next. No generator or JSON written yet. No renders or stills made by me, so the CA0 lock message (renders overwriting each other) does not affect my work; but EVERY sync-assets/still/render.sh call must run as one command under
`flock /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca0_render.lock <cmd>`.

## First check: done. Every shot has a passing take
t01_niamh_hook, t02_first_hour, t04_ayaan_inbox, t04b_inbox_narrow (re-take), t04c_settlement, t04d_settlement_narrow, t05_machine_out, t06_anjali_inside all exist as .trimmed.mkv in ~/video-takes-local/ca08/takes and pass in docs/video/takes_ca08.md. VO n1-n6, t1, v1, v2, v8, v10 exist in ~/video-takes-local/ca08/vo/Sulafat_v2/trim/; only/cta in ~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/.

## Template
Copy tools/video/edits/gen/ca17_r2_gen.py (pattern: gp() helper, masks, insets, ca-open/ca-close presets, vo list, base = ca08_trailer_r1.json for beat {bpm 91.62, period .6549, offset 0} and duck). Output ca08_trailer_r2.json (16:9, t04/t04c) and _narrow.json (9:16+1:1, t04b/t04d). Music: PeaceFolk/Gently Decaying Again.mp3, analysis gently_decaying_again_75.json, start 41.31, length 74.61, gain -5, fade_out 2.5. Lint: node tools/video/remotion/scripts/lint-edit.mjs <edit> [--final]. Render: BE_TAKES_DIR=~/video-takes-local/ca08/takes BE_RENDER_DIR=~/video-takes-local/ca08/renders BE_VIDEO_SCRATCH=<own dir> FOOTAGE_ROOT=~/video-takes-local nice -n 19 tools/video/remotion/render.sh <edit> <aspect> (16:9 from r2, 9:16/1:1 from r2_narrow); stills: node tools/video/remotion/scripts/still.mjs <edit> <aspect> out.png <frame>. r1 renders exist in renders/: use r2 names.

## Source in-points (take seconds, from marks; verify on frames)
hook t01 in 3.12 dur 2.80 | topic t02 in 3.59 dur 5.239 | hour_a t02 in 9.215 dur 3.929 | hour_b t02 in 14.13 dur 4.584 | hour_c t02 in 19.18 dur 4.584 | landed t02 in 27.72 dur 4.584 | anjali_inside t06 in ~18.29 dur 9.824 (speech onset 18.49 = shot 0.2; check with silencedetect) | triage_list t04 in 1.80 (narrow: t04b in 2.2) dur 3.929 | triage_card t04c in 5.32 (narrow t04d in 5.35) dur 4.584 | office t05 in 7.116 dur 4.584 | lesson t05 in 17.40 dur 2.62 (take is 19.94 s: 0.084 s over the end; see whether lint/render freezes the last frame, else set source out 19.936 and hold) | open/close presets. Cuts and VO cue times: script r6 shot table (open 2.80-9.293; cues v1 3.00, t1 9.49, v2 14.73, n1 18.66, n2 22.59, n3 27.17, n4 31.76, n5 46.17, v8 49.44, v10 53.67, n6 62.54, only 65.96 and cta 71.21 both onCard hide). Durations: 2.80, 6.493, 5.239, 3.929, 3.929, 4.584, 4.584, 4.584, 9.824, 3.274, 3.929, 4.584, 4.584, 2.620, 9.65.

## Measurements made (1920x1080 take frames)
- Bar colour for Hook/Anjali band masks: about (23,25,27) = #171919. t06 bar top y 850; t01 bar top about 894. Skip button x1383-1557, y977-1037 (visible in 16:9 hook; hidden by bands elsewhere).
- t01 and t06 kiosk close X at about x1875-1905, y16-44. Use 1:1 hook window x790-1870 (cx 0.692708, cy 0.5, zoom 1; mask x790-1920 y892-1060) so the X is outside: no patch (as ca17). 9:16 hook window x1090-1630, y30-990 (cx 0.708333, cy 0.472222, zoom 1.125), mask x840-1920 covers it. Anjali 1:1 window x480-1560 (cx 0.53125).
- Anjali band: mask full width, y 789 (16:9, 1:1); CA0 said 9:16 about y820; narrow file is shared so use 789 for both and record the departure (or make a separate 9:16 file). Colour #171919, to y1060. Anjali cues (shot s): A1 0.20-1.75, A2 1.75-5.34, A3 5.34-9.50 (text in script r6 captions table).
- Hour panel X button (close) centre per layout, detected frame by frame in t02: starting layout (3.3 to 11.2 take s) y 228-254, x1246-1272 centre (1259,241); after the read click (take 11.2) centre (1259,211) box y198-224; full height after rule click (take 15.47) with scrollbar... X centre (1243,178) box x1231-1257,y165-192, stays so to 18.87 and presumably through hour_c (scroll hold 36); landed end panel (take 27.63) centre (1259,363) box x1246-1272,y350-377. Before the reply click the full-height layout has no scrollbar so X may be at x1246-1272,y166-192 (check frames 15.5-16.7). Patch colour (19,30,41) = #131e29 for all X patches (box padded 6 px); 16:9 keeps the X except landed. Shot-time switches: hour_a read click layout change at take 11.2 = shot 1.985; hour_b rule layout change at take 15.47 = shot 1.34; scrollbar change at the reply click (take 16.77 = shot 2.64) is a guess, verify per frame.
- Landed buttons patch x648-1270, y668-724, colour #1d2e3d (28,46,61) confirmed (borders at x646/x1272 are (70,94,114)). 16:9 landed: zoom 2 window x480-1440,y281-821 (cx 0.5, cy 0.5102).
- Settlement reader pane colour (36,44,72) = #242c48. t04c: end of "claim." x1078 y377-395; P1 x1081-1400 y374-398; P2 x830-1400 y398-560 (16:9 window is y170-530 zoom 3, cx 0.578125, cy 0.324074). t04d (ruling): P1 x1112-1300 y379-401; P2 x862-1308 y403-885 (cards y592-846); 9:16 window x600-1140,y120-1080 zoom 1.125 (cx 0.453125, cy 0.555556); 1:1 zoom 2 window about x790-1330,y170-710 on t04d (check).
- Team counter patch on t04b/t04d (9:16): x606-1000, y114-148, colour (21,28,53) = #151c35. t04c wide counter y136-154 is outside the 16:9 window anyway.
- Framings (cx,cy,zoom): office 16:9 (0.458333,0.462963,2); 9:16 (0.390625,0.537037,1.125); 1:1 (0.348958,0.472222,2). lesson 16:9 (0.396875,0.37037,2); 9:16 (0.40625,0.5,0.5625); 1:1 (0.40625,0.5,1). triage_list 16:9 (0.510417,0.412037,2) on t04; 9:16 t04b (0.453125,0.555556,1.125); 1:1 t04b about window x580-1120,y166-706 zoom 2 (cx 0.442708, cy 0.403704). Hour shots: 16:9 zoom 1 centre; 9:16 zoom 0.5625 cx 0.53125 cy 0.5 (panel centred, insets at y140 sit in the black letterbox); 1:1 zoom 1 cx 0.5 cy 0.5.
- Insets (src in take px, scale 2, no labels): table in script r6 (I1-I8); scroll target measured 36, so I4 src y 192-384, I5 y 598-710. 16:9 I1/I2 src 620 wide, narrow 540. Confirm on stills that nothing overlaps the seat tab/captions.

## Lint constraints met so far (known)
No flip into a card: blue_card join must be `seam` (departure from script, which says flip from anjali_inside; record). red_card join seam too. Inset scale >= 1.5, caption lines <= 28 chars. Office: dialogue true with lines for the .srt but caption false (bubble is the caption). Masks are source px, shared by every aspect in a file, with from/to shot seconds.

## Next steps
1. Write tools/video/edits/gen/ca08_r2_gen.py, run, lint (--final), commit gen + JSONs.
2. Stills of every card/join/patch/inset/caption band per aspect (under the flock), adjust.
3. Renders under the flock, one at a time; ffprobe 74.61 s; ebur128 -14 (13.9-14.1), TP < -1; contact sheets; .srt; look for checker frames.
4. Add the takes_ca08.md fold-in rows (inset fit numbers, departures); commit by explicit path.

## Update (second agent)
- Generator written, linted (--final, takes synced: 0 errors, 1 warn n5 3.1 words/s accepted), committed 6677bdb53; later tweak: triage_list cy .365, triage_card cy .30 (subject was clipped at top) in gen, uncommitted until stills confirm.
- t06 in-point 18.29 confirmed (speech onset 18.485 on silencedetect, shot 0.2). Lesson in 17.316 (out 19.936, no freeze); check the first frame for a Darren bubble remnant (ends take 17.35).
- 16:9 stills viewed OK: hook (X patched, bar masked), topic/hour insets, landed patches, Anjali band (A1-A3 clear, Skip hidden), office, lesson. Office 16:9 has a dark strip at the right (world edge), accepted unless changed.
- Stills script: scratchpad r08/stills.sh <edit> <aspect> <tag> frames... (run under flock). Narrow 9:16 stills queued (tag n), 1:1 not yet done. Not yet done: renders, loudness, end-card >=32 px check per aspect (CA0 note), contact sheets.

## Update 2 (context guard stop, 28 Nov)
- 9:16 stills viewed (tag n): hook, topic, hour_a-c, landed, band captions, triage, office, lesson, end card OK. End card 9:16 chips/only ~44 px (>=32). 16:9 and 1:1 end card NOT yet checked at full res (CA0 note: check each aspect, fix via ca.layout mark_y / chips).
- Fixed in gen after viewing (uncommitted at the time of writing, commit it): Anjali 9:16 cx .7135 (face was off frame at .53125); triage_card 9:16 (.55,.52,1.125) (heading clipped). 16:9 triage framings cy .365/.30 not yet re-viewed.
- Queued under the lock (PID in scratchpad r08/s.pid): both.sh = 1:1 stills (tag s, frames 30 288 740 1000 1090 1250 1500 1620 1700 1760 1870 1930 2100 2230) then 9:16 re-check (tag n2: 1090 1250 1620 1700). Outputs in scratchpad r08/. Still to view: 1:1 all; 9:16 n2; 16:9 triage re-check (frames 1500 1620 under tag w2) and 16:9 end card at full res.
- Anjali band y789 for both narrow aspects: caption clear of face in 9:16 n_1090/1250 (band below her); recheck face visible after cx change.
- Remaining: renders (16:9, 9:16, 1:1 one at a time under the lock via render.sh with BE_TAKES_DIR etc.), ffprobe 74.61, LUFS -14 (13.9-14.1), TP < -1, contact sheets, .srt, fold-in rows in docs/video/takes_ca08.md, commit.
- Lock queue is long (other agents' renders): stills took ~6 min each once the lock was free, waits up to 15 min.
