# ca11 notepad (sheet-marker, taker mode): UX fix plan

Owner question (ca11 trailer review): "are the instructions and context clear to players? The interface seems a bit confusing."
Short answer: no. The mechanic is sound, but a first-time player is not told the plan (pretend to be one of these people on the phone and get their bank details changed), the only instructions are styled as grey small print, the selected cells barely differ from the row tint, the "pad full" message is screen-reader only, and at laptop height the call result lands below the fold with no speaker labels, so it reads as a list of red error lines.

Reviewed: trailer `ca11_trailer_r2_16x9_review.mp4` 0:05-0:20, and a live headless run on the keyless :3456 server (games 14448 at 1920x1080 and 14449 at 1366x768, fresh ca11 games, no globals set). Source: `public/break_escape/js/minigames/sheet-marker/` and `public/break_escape/css/sheet-marker-minigame.css` at worktree HEAD `ca68ff48c`.

## Before screenshots

Scratchpad root: `/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca11_ux/`

| file | what it shows |
|---|---|
| `trailer/f_04.png` ... `trailer/f_15.png`, `trailer/contact.png` | trailer frames 0:08-0:20 (1 fps); f_15 shows the title bar clipped by the bezel at the top |
| `live/00a_mission_brief.png` | the game's own Notes notebook (spiral pad), the other thing this game calls a notepad |
| `live/01_brief_or_stage.png` | stage card "The notepad" + "Open the notepad" |
| `live/02_notepad_first_open.png` | first open, empty pad, Ring Payroll disabled |
| `live/04_row_picked.png` | row picked: the whole row tints, every cell becomes a boxed button |
| `live/05_mid_jot.png` | two jotted: jotted cells vs unjotted cells in the picked row |
| `live/06_pad_full.png`, `live/07_fifth_click_padfull.png` | four jotted; a fifth click does nothing visible (message is aria-live only) |
| `live/09_after_call1.png`, `live/10_after_call1_scrolled.png` | after Ring: result cut off at the bottom; scrolled: unlabelled call lines |
| `live/12_after_call2_scrolled.png`, `live/13_landed.png` | second call; landed panel |
| `live_1366/06_pad_full.png`, `live_1366/09_after_call1.png` | 1366x768: pad half below the fold; after Ring the call result is entirely off screen |

There is no hand-off to a call screen: Ring Payroll appends a text log below the pad in the same panel. That is itself finding 7.

## First-time player check

| does the player know... | now | why |
|---|---|---|
| why they are looking at this sheet | partly | the stage card says an email "came into the office inbox", but the email is never shown as an email. The scene shows a quoted sentence prefixed "Covering email:" in grey, run together with the instructions |
| what the plan is | no | the goal "Get someone's Friday pay sent to you." never says how: ring Payroll as one of these people and have their bank details changed. The player never asks for a bank change at all; "Bank details changed" just happens on the third right answer |
| what "jot" means, why four | partly | "Click cells on the sheet to jot them down" sits inside the empty pad. The limit is a counter ("Jotted: 0 of 4") and `padReason` explains hesitation, not why four |
| that Payroll will ask questions | only after a row is picked | the briefing line ("Payroll will check who you are...") replaces the pick-row line, so it appears once the player has already started |
| how to select / deselect | weak | jotted cell `#dcefe7` on a row tinted `#e9f3ef` (05_mid_jot); deselect is undiscoverable; the pad lines are not clickable |
| where the pad is, what is on it | yes at 1080p, no at 768p | the pad grows a line per jot, so the bezel re-centres and the sheet moves up under the cursor (bezel top y 122, 110, 82 in shots 02, 05, 07) |
| when they are done | weak | Ring is disabled with only a hover tooltip; "Calls left: 3" with no reason; after Ring nothing visible changes at 768p |

House UI rules: X closes (yes, top right). Pixel fonts, 2px borders, no radius (yes). Frame wraps content (yes, but it changes height on every jot). One look per concept (no: "notepad" is also the game's spiral Notes notebook in the HUD and the Mission Brief, and this pad looks like neither; a phone call elsewhere is the phone call screen). NPC headshot where a person speaks (no: Payroll speaks with no name or face). Crisp text (yes; but instructions are in `--smk-dim` grey, the faintest text on screen).

## The changes

Tags: **[copy]** strings only, **[layout]** CSS/DOM arrangement, **[behaviour]** logic or interaction. No change in this plan is a spoken line today: the sheet marker has no TTS. Changes 7 and 13 add text lines that would need TTS only if the owner picks option 13B (see "Spoken lines" below).

Files: `defaults` = `public/break_escape/js/minigames/sheet-marker/sheet-marker-defaults.js`; `view` = `.../sheet-marker/sheet-marker-minigame.js`; `model` = `.../sheet-marker/sheet-marker-model.js`; `css` = `public/break_escape/css/sheet-marker-minigame.css`; `erb` = `scenarios/ca11_misdirected_data/scenario.json.erb`. Sender mode (the defend practice, `erb:423-438`) shares the view and CSS: every change below is taker-only unless it says otherwise, and the sender screen must look the same afterwards.

### A. Context: why am I looking at this?

**1. Show the covering email as an email. [layout] [copy]**
- `erb:485-486` before: `pickRow` and `briefing` both open with `Covering email: "Sam, overtime for Friday's run. Any queries ring Payroll on 214, they'll take you through security as usual."` followed by the instruction.
- After: a new taker param `email` (merged like `strings`), rendered by `view:renderTaker` (`view:151-155`) as a small email card above the sheet, 2px border, pixel font, same look as the inbox-triage message header if one exists (reuse its classes rather than inventing a third email look):
  - From: Yusuf Demir <yusuf.demir@carrholme.example>
  - To: Sam W <office@hollinsbrook.example>
  - Subject: Overtime for Friday's run
  - Body: Sam, overtime for Friday's run. Any queries ring Payroll on 214, they'll take you through security as usual.
  - Attached: HR export (the sheet below)
- Strip the `Covering email: "..."` prefix from `pickRow` and `briefing` (`erb:485-486`).
- Why: the player sees in one glance that this is someone else's email, sent to the wrong Sam, with a phone number and a promise of "security as usual". It also plants the defend half (Whitaker vs Whitlow). The "HR export" heading (`defaults:50`) becomes "Attached: HR export" to tie the sheet to the email.

**2. Say the plan in attacker terms. [copy]**
- `defaults:32` `goal` before: `Get someone's Friday pay sent to you.`
- After: keep it as the headline, add a second line (new string `plan`): `Ring Payroll as one of these people and ask them to put your bank details on their account.`
- Why: today nothing says the attack is impersonation on the phone. This does not name any answer.

**3. Make the instructions the most visible text, as three numbered steps. [layout] [copy]**
- `view:152-154` before: goal (teal) + one grey `.smk-note` paragraph that changes once a row is picked. `css:26-27` `.smk-note` colour `--smk-dim`.
- After: a three-step strip under the goal, always shown, current step highlighted (accent border), done steps ticked:
  1. `Pick who to be. Click a name.`
  2. `Jot what you'll need for Payroll's security check. Room for four.`
  3. `Ring Payroll.`
- The step text uses `--smk-ink`, not `--smk-dim`. Drop `pickRow` and `briefing` from the screen (keep the keys for back-compat; the steps replace them). The briefing's "If you can't answer, you'll hear what they asked for" moves under step 3 as small print.
- Why: covers "how to select", "what jot means", "when am I done" in one place that does not change shape.

### B. The sheet and the pad

**4. Jotted cells must look jotted. [layout]**
- `css:35` `.smk-row-picked .smk-td { background: #e9f3ef }` and `css:48` `.smk-cell-btn[aria-pressed="true"] { border-color: accent; background: #dcefe7; font-weight: 700 }`.
- After: picked row keeps a pale tint; a jotted cell is a solid accent fill with white text (`background: var(--smk-accent); color: #fff`), and an unjotted cell in the picked row shows a dashed 2px border on hover/focus. Check contrast of white on `#2f6f5e`.
- Why: 05_mid_jot shows three different pale greens; you cannot tell at a glance which cells are on the pad.

**5. A visible "pad full" message. [behaviour] [copy]**
- `view:161` before: `this.announce(S.padFull)` writes to `.smk-live`, which `css:21` clips to 1px. Sighted players see nothing (07_fifth_click_padfull).
- After: also show `S.padFull` as a visible line directly under the pad (bad colour), cleared on the next successful toggle. Keep the aria-live announce.
- Copy `defaults:53` before `The notepad is full. Click a jotted cell to swap it out.` After: `The pad is full. Click a jotted cell (or a line on the pad) to cross it off.`
- Why: the fifth click is the moment a player learns the limit; today it fails silently.

**6. Make the pad look like a notepad and show its four lines. [layout] [behaviour]**
- `view:169-185`, `css:54-57` before: a dashed cream box that grows one line per jot, the name as an extra line, then `Jotted: n of 4`.
- After:
  - The picked name is the pad's heading line (bold, underlined, "free"), not a counted line, so "4 of 4" no longer sits under five lines.
  - Four ruled lines are always drawn (`1. ____` to `4. ____`), filled in order. The limit is visible before the first click, and the pad has a fixed height, so the bezel stops re-centring on every jot.
  - Each filled line is a button: click to cross it off (same as clicking the cell).
  - Paper look: lined pale paper, 2px border, no radius; borrow the colours of the Notes notebook (`live/00a_mission_brief.png`) so "notepad" means one look in this game.
  - Remove `padCount` from view (keep the key).
- Why: fixes "where is the pad and what is on it", "why four", deselect discoverability, and the moving target.

**7. Say why four, in the fiction. [copy]**
- `defaults:35` `padReason` before: `A caller who stops to look something up gets asked more questions. Have your answers ready.`
- After: `You'll be on the phone, not reading off this screen. Anything you can't answer straight away ends the call.`
- `defaults:54` heading `padHeading` before `Notepad`; after `Your notepad: room for four lines`.
- Why: the old line describes a penalty that does not exist (the call ends; Payroll does not ask more questions). The new line is true to the model (`model:104-106`).

**8. Picking a row: any cell, and say what changing row does. [behaviour] [copy]**
- `view:122-132` before: only the Name cell is a button; clicking a DOB in another row does nothing.
- After: clicking any cell of an unpicked row picks that row (no jot). When a row change would clear a non-empty pad, show `S.changeRow` (`defaults:58`, defined but never used) under the pad.
- Why: players click the data they want first; a dead click reads as broken.

**9. Ring Payroll: say why it is disabled. [copy] [behaviour]**
- `view:191` before: disabled button with `title = S.pickFirst` (hover-only, invisible on touch).
- After: while no row is picked, the `smk-calls-left` span shows `Pick who to be first.` instead of `Calls left: 3`. Copy `defaults:57` `callsLeft` before `Calls left: {n}`; after `{n} calls before Payroll gets wary`.
- Why: the limit needs a reason in the fiction, and a disabled control needs a visible reason.

### C. The call

**10. Put the pad, Ring and the latest call side by side, in view. [layout]**
- `css:23-25` before: sheet full width, then the pad panel full width with the log under it; at 1366x768 the pad is half off screen and the call result fully off (`live_1366/09_after_call1.png`).
- After: under the sheet, two columns: left = pad (fixed height from change 6) + Ring + calls left; right = "On the phone" panel showing the latest call only. Older calls collapse to one line each (`Call 1: stopped at "Payroll number?"`), expandable. Under 900px wide, stack them.
- `view:246-253` `ring()`: after render, `scrollIntoView({ block: 'nearest' })` on the latest call so it is visible at 768p.
- Why: the result of the action has to appear where the player is looking.

**11. Label who is speaking, and show your answer. [copy] [behaviour]**
- `view:203-225` before: `Payroll number?` (bold black), `Answered from the pad.` (green), `Give me a second, I haven't got it to hand.` (red), `Ring back when you have.` (red). No speaker; the red line is the caller's own line but reads as an error from Payroll.
- After, each line prefixed with a speaker tag in the pixel font:
  - `Payroll:` Payroll number?
  - `You:` CL-40355. (the jotted value, read off the pad; green) instead of `Answered from the pad.` (`defaults:62`)
  - `You:` Give me a second, I haven't got it to hand. (red)
  - `Payroll:` Ring back when you have. (`defaults:61`; neutral colour, not red)
- New strings: `speakerYou: 'You'`, `speakerPayroll: 'Payroll'`.
- Why: the player is the attacker on the phone; it should read as a conversation, and saying the real value back is the attacker's moment.

**12. Open each call by asking for the bank change. [copy] [behaviour]**
- Today the player never asks for anything (`model:92-117` only walks the questions).
- After: each non-rowFail call starts with two lines (view only; model unchanged):
  - `You:` `Hi, it's {first} in {department}. I've changed banks. Can you put my new details on before Friday?` (`{first}` = first word of the Name, `{department}` from the row)
  - `Payroll:` `I'll just take you through security first.`
- Landed: `Payroll:` `Done. It'll take effect for Friday.` then the existing `landedLine` (`erb:487`) as the narrator line.
- Why: the attack in attacker terms, and it explains why Payroll is asking questions at all.

**13. A face and a beat for the call. [behaviour]** (owner pick, see decisions)
- 13A (recommended, small): a Payroll headshot beside Payroll lines and the player's own headshot beside `You` lines, via `utils/npc-headshot.js` (`applyHeadshotBox`, `headshotSourceFor`). Lines appear one at a time (~350 ms each, instant under `prefers-reduced-motion` and in tests), after a `Ringing 214...` line. Needs a Payroll clerk sprite key: Payroll has no NPC in ca11, so use an awareness cast extra (D53) or add one.
- 13B (bigger): hand the call to the phone call screen (`minigames/phone-chat/`), so a phone call looks the same as everywhere else, then return to the sheet. Needs voiced lines (see below) and a return path; more work and more test surface.
- Why: house rule "NPC headshot where a person speaks"; "one look per concept" for phone calls.

**14. Rename "Stop calling" to say what it does. [copy]**
- `defaults:56` before `Stop calling`; after `Give up on this one`. `defaults:67` `stoppedLine` and `erb:489` keep their meaning.
- Why: "Stop calling" next to "Ring Payroll" reads like hanging up the current call.

### D. Hint layers (no answers)

**15. Layered nudges after failed calls. [copy] [behaviour]**
- Layer 0, always (step 2 text, change 3): "Payroll's security check" (the email already says "security as usual").
- Layer 1, after the first call that stops (new string `hint1`, shown under the latest call): `Payroll checks things the real person would know without looking. What would your bank ask you?`
- Layer 2, after a second stopped call where the pad still held none of the questions asked so far (new string `hint2`): `Look at which columns describe the person rather than the job.`
- Not allowed: naming any column, or showing "What Payroll asked" before the end panel (`view:234-241` stays end-only).
- Why: each failed call already reveals one question (`model:104-106`), and with three tries and three questions a player whose first pad holds none of them cannot land (call 1 reveals Q1, call 2 Q2, call 3 Q3, out of calls). The nudges push the first pad towards identity data without listing it. Owner may also want `tries` 3 -> 4 (`defaults:33`); I have not changed it because the missed path (`erb:451`) is designed in.

### E. Naming

**16. One name for one thing. [copy]** (owner pick, see decisions)
- Today "The notepad" is the stage name (`erb:464,475`), the launch button (`erb:466`), the scene title (`defaults:47`, shown in the bezel title bar), the endGoal (`erb:6`), the kiosk text (`erb:780`), and also the HUD Notes notebook. What opens is mostly an HR spreadsheet.
- Recommended: scene title bar `defaults:47` `The notepad` -> `Sam W's overtime sheet`; keep the stage, button and endGoal wording "The notepad" (the pad is the tool you work with, and the trailer and strip chips already say it).
- Why: the title bar should name what the player is looking at.

### F. Small fixes

**17. Title bar clipped in the trailer. [layout]**
- Trailer f_15: the bezel's top edge cuts through "The notepad". Live at 1920x1080 it was not clipped, so it is the take's pinned bezel (`tools/video/takes/ca11/t03n_notepad_run.mjs`, bezel pinned at y 20). Check after changes 6 and 10 that the fixed-height layout fits the bezel at 1080p without pinning; no engine change expected.

## Spoken lines (TTS)

None today: the scene has no voice. If the owner picks 13B (phone call screen), these become spoken and must live in scenario data (the taker `strings` in `erb:479-491`, not engine defaults), go through npc-dialog-review, then TTS:
- Player opener (change 12), Payroll's "I'll just take you through security first." (12), the three asks (`defaults:38-40`), the stall line, "Ring back when you have." (11), "That's my desk-mate. Who is this?" (`defaults:44`), and "Done. It'll take effect for Friday." (12).
With 13A they stay on-screen text and need no TTS.

## Decisions for the owner (via CA0)

1. Change 13: 13A headshots in-scene (recommended) or 13B the phone call screen with voice.
2. Change 16: retitle the scene bar only (recommended), or rename the stage too (re-takes the strip chips in t07b/t07c and the notepad take).
3. Change 15: keep 3 calls, or allow 4.

## Tests and proof Sonnet must update

- `test/js/social-sheet-marker-view.test.mjs` (asserts `.smk-log` text, `.smk-call` count, `.smk-bad` dash note at lines 94, 109, 171, 176), `test/js/social-sheet-marker.test.mjs`, `test/js/social-ca11-scoring.test.mjs`, `test/js/ca-regate-content.test.mjs`. New tests: visible pad-full line; pad line click removes; any-cell row pick; speaker tags; hint1/hint2 trigger rules and that no hint names a column key or label.
- Sender mode unchanged: screenshot the defend practice before/after.
- Live proof at 1920x1080 and 1366x768: empty, mid-jot, full + fifth click, after call 1 (result visible without scrolling), landed.
- Trailer: the t03n_notepad_run take (`docs/video/takes_ca11.md:108-120`) uses `.smk-*` boxes and scroll values; it needs a re-take after this lands. Tell CA0 before merging.
