# ca11 notepad: R4 review fixes

Review: tmp/handover/ca0/ca11_notepad_review_R4.md (0B/1M/2m/3n). Branch video/ca-trailers-15-01.
Code commit 3637618e7, proof follow-up 4deb2dd4b, this log: next commit.

| Finding | Status | Fix |
|---|---|---|
| M1 sheet moves under the pointer at 1080 | Fixed | css: `justify-content: flex-start` on the sheet-marker container plus `margin: 20px auto 0` on its game container. Scoped to `[data-minigame="sheet-marker"]` only. 768 look unchanged (the dialog was already at its 20px cap). |
| m1 proof missed M1 | Fixed | `ca11-sheet-layout-proof.mjs` measures raw viewport y of the first table header (no body offset, no scrollTop) at 1920x1080 and 1366x768, through open, pick, first jot, 3 jots, pad full, the refused fifth click (54px message), unjot, a row switch, switch back, Ring click, mid-call, call end. One call ends the run, so run once per size: `SEQ_SIZE=1080` or `768` (default 768). `runproof_r4.sh` in the scratchpad does both. Strict equality from open through switch back; from the Ring click on, a difference is allowed only when equal to the body's scroll change (view:522 reveal, and at 768 Playwright scrolling Ring into view). |
| m2 hover covers padding, only link clickable | Fixed (whole chip clickable) | The chip's padding moves to the link (`.smk-step-current:has(.smk-step-link){padding:0}`, link `padding: 2px 10px`). Chip is 26px inside its 2px border, as before. Proof asserts link h 26. |
| n1 disabled link keeps arrow | Fixed | `.smk-step-link:disabled::after { content: '' }`. Proof reads the computed `::after` mid-call. |
| n2 hover matches jotted cell/Ring | Fixed | Hover now only turns the chip's 2px border from accent to ink, no fill, no underline (underline is the question phrase). |
| R1 21 (X then reopen) | Untouched | Owner decision. |

## Proof: failed before, passes after

Before the CSS fix (current CSS at 74946bba8/3018372c2), game 14538, 1080: FAIL. Header y: open 366, pick 350, first jot 366, fifth click 339, row switch 335, switch back 366, post-call 283 (scroll 50). Log: scratchpad/ca11_ux/proof_r4/before2.out (18/22).
After (game 14547 at 1080, game 14552 at 768): 23/23 PASS both. 1080 header y 333 through every state including mid-call; at 768 333 through switch back, then 87 at Ring click (scroll 246) and the allowed scroll change after. Log: proof_r4/after2.out.
Landed proof (sheet-marker-proof.mjs landed, KIOSK=training_kiosk, game 14553): PASS, ERRS []. proof_r4/shots.out tail.

## Tests

social-sheet-marker-view 52/52 (1 new, 1 updated), social-sheet-marker 20/20, social-ca11-scoring 9/9. `bin/test-js`: Files 1173 passed, 0 failed.

## Shots

scratchpad/ca11_ux/after_r4/{1080,768}/. 1080 02, 04, 05, 06, 07, 08, 09: dialog top 52, table header text row y 361, DOM header top 333, identical. 768/05 and 1080/31 looked at: 768/05 chip is a plain bordered chip with arrow, the sheet at the same place; 1080/31 stopped screen shows Mandla Dube's pad, no current chip.
