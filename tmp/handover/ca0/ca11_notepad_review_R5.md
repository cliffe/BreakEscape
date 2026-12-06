# ca11 notepad (sheet-marker, taker mode): delta review R5

Delta reviewed: 3637618e7 (CSS, test, proof) and 4deb2dd4b (proof tweak), on video/ca-trailers-15-01, worktree b-ca-trailers-next. Checked against `ca11_notepad_review_R4.md` (0B/1M/2m/3n) and `ca11_notepad_fixes_R4.md`.

What I did: read both diffs, the CSS in full, the taker view (renderSteps, renderTaker, reveal and scroll code, ring), the proof script and its after2 output, the scenario copy. Ran `node --test test/js/social-sheet-marker*.test.mjs` (72/72 pass). Measured every after_r4 screenshot by pixel (dialog top and the table's top border line at fixed x), and looked at 1080/02, 05, 08 and 768/05, 07, 09 and the sender shot. No servers, no DB, no code edits. R1 item 21 not ruled on.

Paths: `css` = public/break_escape/css/sheet-marker-minigame.css, `view` = public/break_escape/js/minigames/sheet-marker/sheet-marker-minigame.js, `proof` = tools/playtest/ca0_proofs/ca11-sheet-layout-proof.mjs, `fw` = public/break_escape/css/minigames-framework.css.

## R4 findings: fixed?

| R4 | Status | Evidence |
|----|--------|----------|
| M1 sheet moves under the pointer | Fixed. | Pixel measure of the table's top border line (colour #cfd8d4 at x=1000 for 1080, x=700 for 768) and the dialog top (first light pixel): dialog top is 52 and the table line is y=322 in 02, 04, 05, 06, 07, 08 at 1080, and in 02, 04, 05, 06, 07, 08 at 768. At 1080 it is also 322 in 09 and 30. Before the fix R4 measured shifts of -16, +16, -27, +27, -18. The only shots that differ are after call 2 (1080/10: 266) and the stopped/after-call states at 768 (09, 30: 262, a 60px body scroll), which is the reveal scroll after a call ends. |
| m1 proof wrong size and wrong coordinate | Fixed, with one gap (m1 below). | `ty()` (proof ~line 47) now returns raw `getBoundingClientRect().top` of the first `th` plus `scrollTop`, with no body offset. The strict check requires every pre-call state (open, pick, first jot, three jots, full, fifth refused click, unjot, row switch, switch back) to equal `open.y`. Post-call is allowed only when `v.y - before.y === -(v.scroll - before.scroll)`. after2.out: 1080 all 333, 768 all 333 through switch back. It failed before the CSS fix (before2.out, 18/22). |
| m2 hover covers padding, only link clickable | Fixed. | css: `.smk-step-current:has(.smk-step-link){padding:0}`, link `padding:2px 10px; width:100%; box-sizing:border-box`. The link fills the chip's content box, so everything inside the 2px border is the button. Chip height is 30 outer (26 link + 4 border), same as the plain chips; proof asserts link h 26. Only the 2px border ring itself is inert (n1). |
| n1 arrow while disabled | Fixed. | `.smk-step-link:disabled::after{content:''}`; 1080/08 shows "Ring Payroll." with no arrow while Ring is greyed; the proof reads the computed `::after` mid-call. |
| n2 hover looks like a jotted cell | Fixed in kind. | Hover is a border-colour change only (accent to ink), no fill. A jotted cell and Ring are accent fills with white text, Payroll's question is pale fill plus underline, a hovered unjotted cell is dashed, a pad line goes line-through. No clash. Strength of the cue: see n2. |
| R1 21 X then reopen | Owner decision. Not ruled on. | |

## Blocker

None.

## Major

None.

## minor

**m1. The proof's default run covers only 1366x768, the size where M1 cannot show, and the two-size wrapper is not in the repo.** `proof` bottom of `seq` area: `if (process.env.SEQ_SIZE === '1080') ... else await seq(1366, 768, ...)`; the fix log says `runproof_r4.sh` in the scratchpad runs both.
At 768 the dialog sits at its 20px cap, so the old centring never moved it. Someone who runs `node ca11-sheet-layout-proof.mjs <gid> <port> <out>` as the header comment says gets a pass that would also have passed before the fix. The 1080 half only exists if you know to set `SEQ_SIZE`. A second thing in the same area: the 768 `ringNow` y of 87 (scroll 246) is Playwright scrolling Ring into view before it clicks (the proof's own comment says so), not the reveal. The fix log and this round's brief both call it "the reveal auto-scroll". The reveal scroll is the one after the call (m2 below), about 50 to 60px. The allowance rule hides which of the two it was.
Fix: print a loud `NOTE: only 768 ran, 1080 is the size that proves M1` line when `SEQ_SIZE` is unset, or commit the two-run wrapper next to the proof and name it in the header comment. For the 768 Ring click, use `page.evaluate(() => document.querySelector('.smk-ring').click())` for one pass so the 246 does not mask what `ring()` itself scrolls.

**m2. The Ring step chip at 768 scrolls the body under a stationary pointer, and the proof does not cover it.** `view:315` (`ring.scrollIntoView({ block: 'nearest' })`), `view:303-318`.
At 768 the notepad and Ring sit below the fold (768/05: only "Name" and line 1 and a half show), so the chip is how a player reaches them. Clicking it scrolls the body by about what Playwright measured (246px). The pointer stays at the chip (x about 830 to 1230, y about 260), and the sheet's rows slide up under it. If the player has picked the row that lands there (Luis Ortega pre-scroll y 493 is at about 247 afterwards), an accidental double-click on the chip jots that row's cell. It is reversible (click the cell or the pad line again) and only a double-click does it, so this is a small risk, not a blocker. I judge the other 768 scrolls fine: the reveal scroll after a call is about 60px at 768 (322 to 262, 768/08 to 09) and about 50px at 1080 (proof `after` 283, scroll 50). Content arriving under the pointer from below is the "calls before Payroll gets wary" text, the Stop button appears beside Ring (768/09: Ring x 152-280, Stop x 291-470), and Ring is disabled during the call and has a 700ms cooldown, so a click on the old spot lands on nothing.
Fix (optional): after the chip click, ignore pointer clicks on `.smk-sheet` for about 300ms, or accept it and say so in the fix log. Add a proof step that clicks the chip at 768 and records which element is under the pointer afterwards.

## nit

**n1. The chip's 2px border ring is hover-lit but not clickable.** `css` `.smk-step-current:has(.smk-step-link:not(:disabled)):hover` is on the `li`, the button is inside the border. A pointer on the border strip sees the hover colour and the click does nothing. Two pixels wide, so rarely hit. Fix if wanted: move the 2px border to the button (`border:2px solid` on the link, li border 0).

**n2. The hover cue is faint and has no screenshot.** Border goes from accent #2f6f5e to ink #1f2933, contrast about 2.4:1 between the two, on a pale fill. It is a different look from every other control, so "one look per concept" holds, but a first-time player may not see it change. The cursor and the arrow carry most of it. No after_r4 shot has the chip hovered, so I judged it from the CSS only. Fix if wanted: add a hover shot to the proof, and consider `outline: 2px solid var(--smk-ink); outline-offset: -4px` for an inner ring that is unmistakable.

**n3. The chip's focus outline now spills into the neighbouring chip.** `css` `.smk-step-link:focus-visible { outline: 3px solid ...; outline-offset: 4px }`. Before R4 the link sat inside the chip padding, so the outline fell inside. Now the link fills the content box, so the outline spans 2 to 5px outside the chip's edge, and the gap between chips is 4px (`.smk-top .smk-steps { gap: 4px }`). That is a 1px overlap onto the next chip's border. Worked out from the CSS, not seen rendered (no focus shot). Fix: `outline-offset: 2px` (spans 0 to 3px outside the chip, inside the gap).

## Checks the brief asked for

1. **Table y through every pre-call state, both sizes.** Pixel-measured, constant (above). Proof strict: raw viewport y, both sizes (when both are run, see m1), difference allowed only when equal to the scroll change.
2. **768 scroll.** Judged under m2 (and m1 for the attribution). Not a problem for the Ring click; a small exposure on the step chip.
3. **Top anchor scoped to sheet-marker.** Both new rules use `.minigame-container.minigame-framed[data-minigame="sheet-marker"]`. `data-minigame` is set from the registered scene type (`minigame-manager.js:178`) and only SheetMarkerMinigame registers 'sheet-marker' (`index.js:230`). No other CSS file mentions it. The chip rules are `.smk-*` only. Other minigames keep `safe center`. Side effect: the sender and result screens of the same minigame are top-anchored too (n4 would be too small to list; sender 1280x800 sits at top 52 with a 20px bottom margin, looks right).
4. **Regressions.**
   - Layout 1920x1080 and 1366x768: no horizontal scroll (proof `fits`), finish button inside the body at both, columns at the same x before and after the pick. The 768 dialog is at the same 20px cap as before; max-height `calc(100% - 40px)` plus margin-top 20 leaves 20px at the bottom.
   - Focus and screen reader: link keeps `aria-label="Go to Ring Payroll"` (contains the visible text), `aria-current` unchanged, arrow still skipped via `/ ''`, disabled link keeps its name, `(done)` marker intact. Only n3 above.
   - One look per concept: see the n2 row of the table; no clash.
   - Pixel-art UI: link `border:0; border-radius:0`, no new `font-family` (`font: inherit`), borders 2px, outlines 3px, no radius anywhere in the delta.
   - X closes: untouched; visible top right in every shot, no Cancel added.
   - Nudges: scenario copy (`scenario.json.erb` hint1 "Payroll checks things the real person would know without looking. What would your bank ask you?", hint2 "Look at which columns describe the person rather than the job.") names no payroll number, date of birth or postcode. No new strings in the delta.
   - Tests: view 52, model, scoring all pass; the new R4 test pins the scoped anchor and the padding move by regex only (jsdom cannot lay out), so the live proof is the real evidence.
5. **First-time-learner read.** Clear. The goal line ("Get someone's Friday pay sent to you.") and plan line ("Ring Payroll as one of these people...") set the aim. The three steps tell the order: pick a name, jot what you'll need for the security check (room for four), ring. The note under them ("Payroll will check who you are. If you can't answer, you'll hear what they asked for.") sets the loop. Disabled Ring says "Pick who to be first." The pad states the rule ("You'll be on the phone, not reading off this screen..."). A failed call plays the question back and the nudges stay general. At 768 the pad's lines are below the fold, so the player sees a cell turn green but not the pad fill; the chip arrow points at where to scroll. Acceptable.

## Verdict

R5: 0B/0M/2m/3n. All R4 findings are fixed and verified on pixels, not only on the proof's say-so: the table sits at y=322 in every pre-call shot at both sizes, the scope is sheet-marker only, and nothing leaks. It is not literally zero, so not clean by the strict definition, but nothing here needs another review round: m1 and m2 are a proof-hygiene fix and an optional pointer guard, and the nits are two CSS tweaks and a hover shot. Apply m1 (so a plain proof run proves M1) and n3 (one line), then land.
