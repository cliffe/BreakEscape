# ca03 trailer script r6: delta review R5 (final round, against R4 findings)

Reviewed: `docs/video/scripts/ca03_trailer_script_r6.md` at f56fe7e2b, the r5 to r6 diff, `ca03_trailer_r5_review_R4.md` (a0ba5ea59), the engine path that opens the research window (`phone-chat-minigame.js`, `phone-call-voice.js`, `osint-browser-minigame.js`, `minigame-manager.js`), the probe script `tools/video/takes/ca03/probe_call.mjs` and `_ca03.mjs`, and the t04 probe stills (new crops in `scratchpad/r5rev/`: topic, lesson, list). 28 Nov 2026. Script not edited.

**Counts: B 0, M 1, m 3.**

## R4 findings: status

| R4 | Status in r6 |
|---|---|
| M1 hold anchor on pages_open | Half fixed. `pages_open` now comes from the DOM (l. 78) and the gap is measured. The new gap-tolerance clause (l. 79) and the t02 pass/fail (l. 206) do not work: see M1 below, which also settles the gap from the engine code. |
| m1 lesson/topic windows | Applied as R4 proposed (l. 46, 55, 162, 164). The left edge now cuts a sliver of the list pane: m1. |
| m2 list wording and window | Fixed (l. 54, 163). Checked on `r5rev/list.png`: four rows at the top, row 1 outlined, empty pane, no tally, no button. |
| m3 click range against menu-up | Fixed in text (0.6 to 0.9, l. 78); superseded by M1's rule. |
| m4 measured reads | Fixed (l. 93 to 108): measured clips, tails, ear-check note, reserves measured, v16r marked not used. Leftover estimate wording: m3. |

## Arithmetic and rules (all hold)

- 4.10 + 104 x 0.6815 = 74.976. Cut table and cumulative list (l. 60) unchanged from r5 and still on the grid.
- Gates (next cut − cue − 0.30, unrounded cuts): v1 5.633, v14 4.955, v15 2.908, v16 (a + 0.25 + b) 5.631, only 4.837, cta 3.586. Every measured clip is inside its gate.
- Tails against measured VO: v1 0.821, v14 1.103 (script 1.108, rounded cut; no effect), v5 0.659, v15 1.552, v11a 0.315, v11b 0.720, v16 1.337, only 0.385, cta 0.838. Under 0.8: v5, v11a, v11b, only, all listed (l. 112). Reserves: v14r 1.27, v15r 0.834, v16r 1.73.
- Ear-check re-voice targets hold: v15 at 2.4 s leaves 0.81; v16b at 1.9 s leaves 0.805.
- Windows: topic 640 x 360 (x790–1430), lesson 640 x 360 (x800–1440, y258–618), list 960 x 540 (x480–1440, y165–705), all inside 1920 x 1080 and at integer scales 3, 3 and 2. Text: claims 16 px at 3 = 48; call menu 16 px at 2 = 32; Anjali's 16:9 line 1 at 30 px is the listed exception.
- S2 word search over VO, cards, chips, tabs and captions: clean.

## Major

**M1. The hold's gap-tolerance rule cannot be carried out, and the engine fixes the gap anyway.**
Location: l. 48 (hold row: "nominally hold VS + 1.43"), l. 78 (hold bullet: "outside that, re-take the click timing"), l. 79 (gap tolerance: "accepted up to 2.5 s", "the take adds dwell before the click"), l. 110 (clearances 21.07 and 22.23), l. 206 (t02 actions: "at least 1.2 s after the menu appears"; hazards pass/fail "at most 2.5 s").

Evidence.
- Inside the hold shot the click sits at 3.41 − gap − L, where gap = VS to `pages_open` and L = click to VS. Both are set by the game. The take only controls the dwell (menu up to click), which moves the menu's appearance, not the click. So "adds dwell before the click" leaves the click where it was, and "re-take the click timing" (l. 78) changes nothing in the shot. At a 2.5 s gap and L 1.1 the click is at shot −0.19 (off screen), and the clause still passes it.
- Where the gap comes from: `_presentOutput` and the after-choice path call `_showStoryLine`, which awaits `_speakCallLine` → `PhoneCallVoice.speak()`. That resolves on the clip's `ended` event, or at clip + `graceMs` 1500 if `ended` never fires (`phone-call-voice.js:162`, `:207`). The next statement is `_startLookup` (`phone-chat-minigame.js:1002` and `:1489`), which calls `startMinigame('osint-browser')` synchronously. `init()` builds `.ob-root` and renders the page in the same tick (`osint-browser-minigame.js:160–198`, `_buildShell` at `:219–243`). Neither `.osint-browser-container` nor `.minigame-container` has a transition. So pages_open = VS + clip length, about **1.53 s** (the probe's `voice_end` − `voice_start`: 1.53, 1.52). In the grace-timer failure it is about **3.03 s**. The probe's 2.46 was its own wait: `waitForSelector('.ob-root')` then `sleep(900)` and only then the `layout` mark (`probe_call.mjs:50–51`). R4's "unresolved" item is now closed: the DOM mark will read about 1.53 s, not 2.46 s.
- With gap 1.53 the current rule passes (click at 0.68 to 0.88 for L 1.2 to 1.0), but the written tolerance is wrong for every other case. The grace-timer case would fail the shot when nothing is wrong with the footage.

Fix (option chosen: re-anchor the in-point on the click and let the cut into research remove any dead phone; no gap upper limit). Option 1, the click off screen with the shot opening on the menu, loses the stall itself, which is the attacker's move in this shot. Option 3, rejecting long gaps, re-takes good footage for a timer the edit can absorb. Option 2 works because hold and research are joined by a plain `cut` from one take (l. 220). The research in-point is PO either way (l. 80), so the hold's out-point does not have to touch PO.

Replace l. 78 and l. 79 with:

> - **hold.** `pages_open` (PO) is the first frame with the research window on screen. The take marks it from the DOM, polled on `requestAnimationFrame`: `.osint-browser-container .ob-root` attached with `offsetParent` set, and an `h3.ob-page-title` inside it reading "Our people" (the window reopens on the last page visited, `state.at`, and both earlier look-ups are on that page, scn `:771–:790`). The edit confirms the frame on the take video. The engine opens the window when the hold clip ends (`_startLookup` after `PhoneCallVoice.speak()`), so the gap from VS to PO is the clip length, about 1.53 s; if the clip's `ended` event is lost, the grace timer opens it at about 3.03 s. **In = the earlier of (click − 0.75) and (PO − 3.41 − 1 frame); out = in + 3.41.** The click is then at shot 0.75, or up to 0.91 when PO caps the out-point (short gap, fast latency). Leila's line (VS + 0.00 to 1.16) ends at shot 3.07 to 3.11, and any dead phone between the out-point and PO is removed by the cut into `research`, whose in-point stays at PO. Take spec: click "One second..." 1.5 s after the menu appears, so the menu is up at least 0.3 s before the in-point at either anchor. **Pass:** gap at least 1.39 s (no upper limit) and L 0.9 to 1.3 s. **Fail, re-take:** gap under 1.39 (her line would run into the research window: tail under 0.2 s) or L over 1.3 (tail 1.50 − L under 0.2 s).

Dry run of the rule (shot times; tail = out − end of her speech):

| gap | L | anchor | click | VS | speech end | tail | dead phone cut | result |
|---|---|---|---|---|---|---|---|---|
| 1.53 | 1.0 | PO | 0.91 | 1.91 | 3.07 | 0.34 | 0 | pass |
| 1.53 | 1.1 | PO | 0.81 | 1.91 | 3.07 | 0.34 | 0 | pass |
| 1.53 | 1.2 | click | 0.75 | 1.95 | 3.11 | 0.30 | 0.04 | pass |
| 3.03 (grace) | 1.1 | click | 0.75 | 1.85 | 3.01 | 0.40 | 1.47 | pass |
| 1.30 | 1.1 | PO | 1.04 | 2.14 | 3.30 | 0.11 | 0 | fail (gap) |
| 1.53 | 1.4 | click | 0.75 | 2.15 | 3.31 | 0.10 | 0 | fail (L) |

Knock-on edits:
- l. 48 hold row: replace "Out = the last frame before the `pages_open` mark (... nominally hold VS + 1.43, to be measured), in = out − 3.41" with "In = the earlier of (click − 0.75) and (`pages_open` − 3.41 − 1 frame), out = in + 3.41 (`pages_open` is about VS + 1.53, the clip length)". Replace "clicks 'One second...' at shot 0.6 to 0.9" with "at shot 0.75 to 0.91". In the game-voice cell, "VS at shot 3.41 − the measured gap; cast speech ends 22.23 at that gap" becomes "VS at shot 1.85 to 1.95; speech ends 22.10 to 22.20".
- l. 110 clearances: "hold VS 21.07 (2.64)" becomes "hold VS 20.94 to 21.04 (2.51 or more)"; "Her hold line ends 22.23, v15 starts 22.70 (0.47)" becomes "Her hold line ends by 22.30 at any passing take (22.17 at gap 1.53, L 1.1); v15 starts 22.70 (0.40 or more)".
- l. 206 t02 actions: "at least 1.2 s after the menu appears" becomes "1.5 s after the menu appears". In the hazards, replace the pass/fail sentence and "and `hold` ends on the last frame before `pages_open`, `research` starting on it, with the click on screen at shot 0.3 s or later" with "**pass/fail:** VS-to-`pages_open` gap at least 1.39 s, no upper limit (expected 1.53; about 3.03 if the grace timer opened the window, which is still a pass); L 0.9 to 1.3 s; hold in = the earlier of (click − 0.75) and (`pages_open` − 3.41 − 1 frame); research in = `pages_open`".

## Minor

**m1. The topic and lesson windows show a cut sliver of the list pane's focused row on the left.**
Location: l. 46 and l. 162 (topic x790–1430), l. 55 and l. 164 (lesson x800–1440).
Evidence: `r5rev/topic.png` and `r5rev/lesson.png`. On the t04 stills the focused list row's yellow outline (and its text) runs to x806. Both windows start left of it, so at scale 3 a 48 to 50 px strip of cut yellow outline sits on the left edge of each shot (topic also shows part of a glyph near y200). x807–834 is dark and the card's green bar is at x835. The modal ends at x1427.
Fix: centre both windows on the card panel (x835–1427): **topic x811–1451, y165–525; lesson x811–1451, y258–618**. That leaves about 24 px of dark on each side and no cut element. The caller-line box (from about x850) and the claims box (x853–1384) stay inside. Check one still from the t04 re-take.

**m2. VS is taken from a mark that fires before the audio starts.**
Location: l. 38 ("VS = the cast clip's audio start (the probe's `voice_start`)"); every cast anchor (l. 78 to 83).
Evidence: `waitCallLine` (`_ca03.mjs:22–31`) polls `_callVoice.active` every 50 ms. `speak()` sets its token, which makes `active` true, before `await this.tts.play(...)` has fetched and started the clip (`phone-call-voice.js:181–188`). So the mark leads the audible onset by the fetch time plus up to 50 ms of polling. With cached clips this is small, but it lands directly on cuts that are 0.13 to 0.20 s from speech (accept, dodge, lands).
Fix: add to l. 38: "In the edit, VS is the clip's audible onset in the take's own audio (silencedetect at -30 dB near the mark); the `voice_start` mark only finds it." Add the same note to the t02 hazards next to the existing silencedetect checks.

**m3. Leftover estimate wording around the measured lines.**
Location: l. 88 ("Gate ... slot − 0.2 lead − 0.3 tail (0.8 tail where the clip is measured)"; "New lines ... are estimated from measured Sulafat reads ..."), l. 112 ("whatever the voiced clips come out at, any v14, v15 or v16b tail in 0.3 to 0.8 s").
Evidence: every gate in the table is worked at a 0.3 s tail, including the measured v1, only and cta, so the "0.8 tail where the clip is measured" bracket contradicts the table. The new lines are now measured (l. 3, l. 93 to 99), and their tails are 1.10, 1.55 and 1.34.
Fix: l. 88: delete the bracket and the sentence beginning "New lines are gated on that clip length..." through "...5.95 s)", and add "All lines are measured." l. 112: drop the "whatever the voiced clips come out at..." clause. Optional: put "v14 1.10" in the tail cell (1.108 comes from the rounded cut).

## DOM `pages_open`: implementable

Yes. The elements are stable and named in the code: `.osint-browser-container` (`osint-browser-minigame.js:169`), `.ob-root` (`:241`), the pinned question `.ob-answer[data-answer-blank="staffId"]` (`:238`), and the page heading `h3.ob-page-title` with the page's title text (`:423`). For the ca03 site that title is "Our people" (scn `:772`). All of them are built synchronously in `init()`. Neither `.osint-browser-container` nor `.minigame-container` has a transition, so the first frame painted after `.ob-root` gets an `offsetParent` is the visible frame. Suggested take code: `page.waitForFunction(() => { const r = document.querySelector('.osint-browser-container .ob-root'); return !!(r && r.offsetParent && [...r.querySelectorAll('.ob-page-title')].some(h => h.textContent.trim() === 'Our people')); }, null, { polling: 'raf', timeout: 8000 })`, then `mark('pages_open')`. Do not add the probe's `sleep(900)` before the mark.

## USP and fun (brief)

| Item | Grade | Evidence |
|---|---|---|
| Attacker seat real and shown | Pass, strong | ca03 has a real call seat (S3). The ATTACKER tab runs red_card to lands, and 29 s of the call is played from the caller's chair. |
| S2 imperatives in the first half | Pass | v5 "Ring the desk as the locked-out manager." and v15 "Look it up while she holds." are both imperative and both on the attacker's side. The red card says "Now you're the stranger". |
| Attacker's terms, no exercise words | Pass | Word search clean; the brief and scope note are never in frame. |
| Fun on screen | Good | The stall ("One second..."), the live look-up, the conference lie and the password read aloud form a payoff chain. Weak spot: research is 3.41 s, against T9's 6 s guide, so the QH-20719 find goes by fast. The accept shot repeats the number in the bar, which covers it. |
| Lesson once, in plain words | Pass | v16a and v16b over the card's facts; T7 exception ruled. |
| Ending | Pass | Anjali in the room, then chat; the close follows. |

## Checks that pass

Sum and grid; gates and tails against the measured VO; reserves measured and marked; v16r marked not used everywhere (l. 108, 129, 195); list window and wording; integer scales; text sizes and Exception 1; S2 search; captions at 28 characters or fewer; the research rule (in at PO to PO + 0.15) is unchanged and consistent with M1.
