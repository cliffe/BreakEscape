# ca11 notepad: R5 review fixes

Review: tmp/handover/ca0/ca11_notepad_review_R5.md (0B/0M/2m/3n). Branch video/ca-trailers-15-01. Code commit ab0e85af0, this log in the next commit.

| Finding | Status | Fix |
|---|---|---|
| m1 plain proof run only 768 | Fixed | A plain `node ca11-sheet-layout-proof.mjs <gameId> <port> <outDir>` (no SEQ_SIZE) now creates a fresh game per size with new-game.sh (the gameId argument is ignored), runs itself once per size as a child with SEQ_SIZE set, and fails if either fails. No wrapper needed. The comment is corrected: the 246px at 768 is Playwright scrolling Ring into view before the click; the reveal is the 50 to 60px scroll after a call. |
| m2 chip scrolls under a still pointer | Fixed | View: the step-3 chip click sets `jotGuardUntil = Date.now() + 400`; `doToggle` returns early inside the window (no jot, no render). No existing mechanism on the Ring click to reuse. Test: "R5 m2" (inside window and at 399ms ignored, jots at 401ms). |
| n1 border hover-lit but inert | Fixed (border moved to the button) | `.smk-step-link` carries the 2px accent border; the li has `border-width:0`. Chip is still 30px outer. Proof asserts border 2px, li border 0, height 30. |
| n2 hover too faint | Fixed, with a caveat | Ink on accent is only 2.5:1 and no existing token does better (the lightest, --smk-line, would erase the chip edge). Hover now sets border ink and adds `box-shadow: inset 0 0 0 2px ink`, so the edge doubles to 4px. Hover shot: proof_r5/layout/1080/02h_chip_hover.png: a thick near-black frame around "Ring Payroll." beside the thin green chips, easy to see. Colour ratio alone remains 2.5:1. |
| n3 focus outline overlap | Done as asked | `outline-offset: 2px`. Note: a 3px outline at offset 2 spans 2 to 5px outside the chip and the gap is 4px, so it can still touch the next chip's border by 1px (the review's "0 to 3px" looks off). Offset 1px would fit exactly; not applied since the brief said 2px. Not seen rendered. |
| R1 21 | Untouched | |

## Proof and tests

Layout proof, one plain run, fresh games 14558 (1080) and 14559 (768), keyless :3456: 24/24 PASS at both, exit 0. Output: scratchpad/ca11_ux/proof_r5/layout.out and layout/{1080,768}/.
Landed proof (KIOSK=training_kiosk): game 14561 PASS, ERRS [] (proof_r5/landed.out). A first run on 14560 hit my 300s timeout in the reload step while test-js ran alongside; rerun clean.
Unit: social-sheet-marker* and social-ca11-scoring 82/82 (view test now 54). bin/test-js: Files 1173 passed, 0 failed.
