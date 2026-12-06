# Icon board live proofs, round 1

HEAD e714a0a4f (build/deduction) plus bridge fix commit 5c2688c35. Keyless server on :3122, headless Chromium through the
`window.__test` bridge, games made with `tools/playtest/swap-scenario-game.rb test_seating <scenario>`.
Screenshots: `/data/tmp/scratch/ib-live/shots/`. Logs: `/data/tmp/scratch/ib-live/`.

## 1. bridge-deduction-icons.jsonl on test_social_deduction_icons

Run through `playtest-session.js` then `tools/playtest/se/check-bridge.mjs --expect` (no wrapper script exists for this bridge).
Final result: 14 of 14 eval assertions pass at 1400x1000 and at 390x844.

Bridge-step bugs fixed (commit 5c2688c35):
- The diary sits on the far side of the hall table. From the south the player stops 46 px short (range 32), so the click
  gave "Can't reach it from here". The bridge now walks round the north edge with two `moveTo` waypoints.
- The M1 toast check looked for the text "Noted" in the message. The toast is title "Case file", message
  "Noted: 1 clue from the diary on the hall table"; the check now matches the place.
- M3 asked Mo Pike about Dune's flask, which holds the cell. The tamper only fades a cell the case does not hold
  (runtime `tamper`: first fact neither held nor faded; otherwise `emptyText` "you already have that page"), so the
  shredder ran empty. The flask question is gone; the torn page is the recovery route.
- The alarm button (the hostile guard) came before the study, so the guard hit the player and blocked the safe click
  ("wrong-target-opened", container never opened). M6 is now the last step.
- B1 now asserts the board itself, not only its view: every find route's tile is shown (diary, Pike, safe receipt,
  key log x3), the refused slip's tile is hidden, and the shredded-then-recovered tile reads `recovered`.
- T2 asserts the fade global stays true after recovery. That is by design (a recovered cell keeps its fade and shows
  "(recovered)"); an earlier version of my check assumed it clears.

| Check | Result |
|---|---|
| Trigger grant (diary) grants its tile and shows the toast | PASS |
| Ink #grant_fact (Mo Pike, Elm whereabouts) | PASS |
| Container take (safe receipt) grants Dune's parcel | PASS |
| One route claim, three suspects (key log) | PASS |
| Refused wrong route (forged slip) grants nothing, tile stays hidden | PASS |
| Tamper fades the flask cell (deduction_faded_ set) | PASS |
| Torn page recovers it; board marks it recovered | PASS |
| Board opens on icons, 5 suspects, tiles by state | PASS |
| Alarm button puts the hostile guard on the field | PASS |

Screenshots: `shots/bridge-board-desk.png`, `shots/bridge-board-m390.png`.
Visual notes: at 390 px the Birch "where" tile showed blank white and Ash's portrait blank in the capture (the desktop
shot is fine, and the cell state read `shown`), likely the capture beating the icon load; and the Lookout row's "not in
the hall" tile shows a red "Mo.." glyph on desktop that looks clipped. Not re-verified.

## 2. eh_lodge board on icons, wrong call

Clues (two): the foyer notice board (Wrona's wave tattoo) and Gwen's "slip out" answer after the lost-property items
(Hargreaves's whereabouts). Board opened from the foyer case board; shots `shots/lodge-desk-pre.png`,
`shots/lodge-m390-pre.png` (2 of 17 clues found, icon view). One wrong call: Ravi Menon, by report to the handler.

| Check | Result |
|---|---|
| Board opens on icons, 2 of 17 found, desktop and 390 px | PASS |
| Wrong call: outcome `wrong_guilty`, verdict guilty/report | PASS |
| Result strip on Menon's row ("Wrong call / Not a cultist", "None of the key lines fit what you had found.") | PASS |
| Tide chip on the board: reads 2.5 ft after the call (absent before the briefing is done) | PASS |
| Handler's immediate reply names the miss ("That's a wrong one. Ravi Menon was never theirs. Watch the tide.") | PASS |
| wrong_call_look line "Open the board and hold that row up against the key. What it has, and what it lacks." | FAIL (not observed live) |

wrong_call_look detail: `lodge_hint_offered` is set and the timed message "That call didn't land. Worth a second look
at why." arrives in the Handler thread about 20 s later (no toast). The knot's own line never followed: not with the
phone left open, not after closing and reopening, not after "Nothing for now" and reopening. The new tests only run the
compiled story, so this delivery path (npc.currentKnot set while the saved story position is mid-hub) is untested live.
Suggest checking whether the thread should jump to the knot, or whether the timed message text should carry the line.
No engine change made.
Other notes: the game's eh_lodge_tide global still read 0 after the call while the chip read 2.5 ft; the strip's
`tide` list was empty; the strip's "with what you hold now" line appeared at 390 px but not at desktop (`heldNow` true vs
false on two opens of the same case). Some icons (tide chip, verdict key icons) were blank in the post-call captures.

## 3. SC7c: board after a wrong call, tide strip

Screenshots: `shots/lodge-desk-post.png` (desktop), `shots/lodge-m390-post.png` (390 px). Header chip reads "Tide 2.5 ft"
and the page gauge rose with it; the Menon row carries the red result strip. PASS for presence; the chip icon was
blank in these captures (capture timing, see above).
