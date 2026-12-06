# Kiosk sticky Continue: live proof

Branch fix/ca-kiosk-sticky-continue. Keyless server :3460, headless Chromium under ca0_browser_a lock, BE_SPRITE=female_office_worker_v2, throttleFps(20), fresh games. Driver: drive.mjs. Server stopped and browser closed after the runs.

Change: `.epr-body .aw-flip > .aw-continue-row` is `position: sticky; bottom: 0` with a solid fill and 2px top border; flip-view.js wraps the Continue button in that row (both flip paths). `.epr-body:has(> .aw-flip > .aw-continue-row)` drops the 24px bottom padding so the bar sits flush.

Measured at the bottom of the scroll (metrics printed by drive.mjs): last card bottom is above the row top at 1920x1080 (954 vs 966) and 360x740 (614 vs 626); row border-radius 0px, position sticky.

| Screenshot (proof/) | Verdict |
|---|---|
| ca15_whereitled_wide_top.png | PASS: Continue visible in the footer at the top of the scroll, cards scroll under it, line at the top of the bar |
| ca15_whereitled_wide_bottom.png | PASS: all four cards fully visible, last card clear of the footer |
| ca15_whereitled_narrow_top.png | PASS: heading and first card, footer Continue visible |
| ca15_whereitled_narrow_bottom.png | PASS: last card fully visible above Continue, no text hidden |
| ca15_brief_a_wide_*.png, ca15_brief_a_narrow_*.png, ca15_brief_b_*.png | PASS: Brief screens unchanged, Start/Next in flow, no floating bar |
| ca15_worldbeat_*.png | PASS: Drop the stick / Skip buttons unchanged |
| ca15_after_continue_*.png | PASS: Continue advances to Swap Shop; short screen, no bar |
| ca12_first_*.png, ca12_second_*.png (wide and narrow) | PASS: Merrin & Sallow brief and Look around screens unchanged |
| ca20_first_*.png, ca20_second_*.png (wide and narrow) | PASS: Before opening screen (Go there / Skip) unchanged |

Not shown live: the debrief Finish screen (.aw-debrief, untouched by the selector) and the non-montage flip screen in ca12/ca20 (needs a long play-through). The latter uses the same row; covered by the jsdom test.
