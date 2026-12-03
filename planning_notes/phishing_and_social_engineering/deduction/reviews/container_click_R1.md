# Container slot-click fix review (R1)

Commit fd1975a6f, `container-minigame.js:1995-1998` (slot click listener) and `test/js/container-items-keyboard.test.mjs:135-143`.

Verdict: no blocker, no major. Ship.

## Checks
- No double-take: the slot listener returns when `e.target === itemImg` (`container-minigame.js:1996`). The synthetic `itemImg.click()` bubbles to the slot with the picture as target, so it is skipped. A real picture click fires its handler once. The keyboard path (`:1983-1991`) goes through the same guard. `takeItem` also has a per-slot `dataset.taking` guard (`:2829-2832`) as a backstop.
- Keyboard: unchanged. The keydown handler still calls `itemImg.click()`, and `openedByKey` is set around it. A slot-click-driven open has `openedByKey` false, as a mouse click on the picture does.
- Controls in a slot: a slot holds only the picture and the label (`:1957-1999`). There is no button, link or input, so nothing is hijacked. The tooltip class in CSS is not created in JS here.
- Empty slots: `acts` is false (`:1995`) so nothing happens. The slot keeps `aria-disabled`.
- Disabled or locked items: the slot click calls the same picture handler chosen at `:1941-1955`, so behaviour is identical to a picture click. The container has no per-item lock check at slot level.
- Desktop icons (`:2082-2091`): the listener is on the icon itself, so the slot fix does not apply and is not needed.

## Findings
- minor, `container-minigame.js:1997`: a slot click now emits two click events that bubble to ancestors (the original, then the synthetic one from the picture). I found no ancestor click listener in the container code that would double-act (the transfer dialog's only click listeners are on its buttons, `:2353`). Calling the handler directly would avoid the second event. Not required.
- minor, `container-items-keyboard.test.mjs:135-143`: the new test covers name, slot and a non-takeable slot, all with takeable items. It does not cover a click on the picture (once only), a slot whose item opens the transfer dialog or a note reader, or a mapped share. Add a picture-click-once assertion and one transfer-dialog case.
- minor, `container-minigame.js:1993-1994`: the comment says "the slot is a button". The role is set, but the click also lands on the margin and tooltip area. Cosmetic.

## Tests
`bin/test-js` (Node 22) on every test naming `container-minigame.js` (40 files, from `grep -rl container-minigame test/js`): 40 passed, 0 failed.

## Missions or flows relying on slot clicks doing nothing
None found. No scenario, test or test-bridge code clicks `.container-content-slot` expecting no effect. The bridge (`systems/test-bridge/minigames.js:287`) clicks `.container-content-item`, the picture. Items with nothing to do still do nothing.

## Count
| Severity | Count |
|---|---|
| blocker | 0 |
| major | 0 |
| minor | 3 |
