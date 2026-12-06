# Handover: ca19 trailer script r2, review rounds (29 Nov, after R3)

Stopped at the context guard after R3 and its fixes.

**Done (commits on video/ca-trailers-15-01):**
- 6d8158110: script revised after R1 and R2 with CA0's rulings (v14, v19, v20, v21 rewritten; shared v1; all R2 framing windows; t03c, t08, t08b specified with entry states and avatar `female_office_worker_v2`; changes table in the script).
- 72103860f: R3 delta review (`docs/video/scripts/ca19_trailer_script_r2_review_R3.md`, B0 M1 m4 n5) and the fixes: t03c hides the beat 3 options for the topic freeze, `modal-chain` probe for the 714 px modal, 4x niamh inset, t08 hold 13.5 s, pointer-parked deadline, auth-line reason, `sprite()` note, caption cue 2 timing.

**Open:** R4, a Sonnet delta review of the R3 fixes only (the t03c and t08 take rows, the niamh 9:16 cell, the topic 9:16 and 1:1 cells, the caption rows of v14 and v21). R3 left no B or M unfixed. Run R5 only if R4 finds a B or M. R3-n1 (pick_restart y 440 sits on the first glyph row; y 437–977 is the fallback) and R3-n2 (the card window could leave out "Time 15:30") were left as notes for the render.

**State:** length 71.32 s. Eight new TTS lines: v14 "Malware runs as you. Ransomware locks what you can reach.", v15 "Here's what the attacker counts on.", v16 "Find a laptop that never restarted.", v17 "Lock the files nobody backed up.", v18 "Now it's your inbox.", v19 "Then the same restart comes back.", v20 "From IT's own address. This one's real.", v21 "Updates close known holes. Restart the same day." Reserves v14r, v19r, v20r. One owner question (optional new hook line, R1-m1).

Brief rules unchanged: planning text only, explicit-path commits, no SecGen or exploit guides, no banned phrases (listed in the rules file), UK English.
