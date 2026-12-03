# sis02 and sis01 pre-deploy proofs: log-filter CSS and toast repro

Commit under test: `bc71cb135` (sticky detail buttons, scroll cue) and `dbc8cd5a3` (plain one-line flag confirm), branch `sis02-predeploy-fixes`.

Run conditions: port 3002 only, keyless server, one browser session at a time, 1400x1000 viewport, headless because the host load average was about 29. Sprite pinned to `female_office_worker_v2` on every game. Not a blind run: scenario files were read for object and room ids.

## 1. sis02, HMI-ENG-02 session log (PASS)

Game 15389, started in `engineering_workshop` with `--start-room engineering_workshop --carry-npc helen_marsh --carry-npc priya_s`.

- `sis02-1-table-scroll-cue.png`: table with the 4px scroll cue at the bottom edge, "RESULTS: 40 entries".
- `sis02-1b-table-scrolled.png`: table scrolled to the c.ellison row.
- `sis02-2-row-selected.png`: session detail pane with [LOOK UP IP], [INVESTIGATE ACCOUNT] and [FLAG SESSION] pinned at the foot. All three fully visible, nothing overlapping. The STATUS line is cut at the pane edge and the pane scrolls, as designed.
- `sis02-3-flag-confirm.png`: confirm dialog reads "Press CONFIRM to flag this session, or X to go back." Square corners, pixel font, no blur.

Not confirmed: the confirm was backed out with X and not submitted.

## 2. sis01, VPN authentication log (PASS for layout)

Game 15390, started in `it_security_office` (the card gate blocks the room otherwise).

- `sis01-1-table.png`: table before selection.
- `sis01-2-row-selected.png`: first selector click landed on f.rahman, not m.blake. Recorded as a harness selector fault, not a game fault.
- `sis01-3-blake-row-detail.png`: m.blake 2025-11-03 08:52, 185.220.101.47, RO, MFA NO. Three buttons visible at the foot of the pane. The row was selected with a DOM click on the row, so this is a synthetic click, not a pointer click.
- `sis01-4-flag-confirm.png`: confirm dialog "Flag m.blake's login from 185.220.101.47 (Romania) as suspicious? Ravi will be told." The header instruction is "NEXT STEP: press CONFIRM below to flag this session. The X goes back without flagging." This is the sis01 wording, not the sis02 wording, which the brief did not ask to match.

Not separately checked: the scroll cue on the sis01 table.

## 3. Duplicate "Note Added" toast repro (sis02, not reproduced as two toasts from one read)

Game 15393, normal start (`scada_control_room`), no head start. MutationObserver on `document.body` installed before the first read. Toasts read with the `toasts` command after each read.

| Read | Toasts raised | Text |
| --- | --- | --- |
| 1 | 1 | Note Added: Added "NIS Notification Form" to your notes. |
| 2 (after closing the form) | 1 | Note Added: Added "NIS Notification Form" to your notes. |
| 3 (after closing, with a `window.gameAlert` wrapper) | 0 | none |

Read 1: the observer matched two leaf nodes with that text. One was the toast message. The other was the `.game-display-title` heading of the form overlay, which repeats the form name. A naive text count therefore reports 2 for a single toast. This may explain a tester report of "twice", but it is a hypothesis.

Read 2 raised a second "Added" toast for a note already in the notes list. Read 3 raised none. The toast did not repeat on every open, so the cause is not clear from these reads.

Likely sources of the message (not confirmed in a stack):
- `public/break_escape/js/systems/inventory.js:633` (`announceNoteAdded`, no dedupe in the function itself)
- `public/break_escape/js/systems/npc-game-bridge.js:53` (`_receiveNote`, toasts only when `addNote` reports a new note)

Next step if this must be settled: wrap `window.gameAlert` from page load, before the first read, and capture the stack on every call, then repeat a read with the form already in the notes.

## Clean-up

- Games created: 15388 (created with the workshop head start but without carries, never driven), 15389, 15390, 15393. `restore-sprite.sh` run on each.
- Session logs: `tools/playtest/sis02_energy-predeploy-session.jsonl`, `tools/playtest/sis01_healthcare-predeploy-session.jsonl`, `tools/playtest/sis02_energy-toast-session.jsonl`.
- Keyless server on :3002 stopped. No playtest-session process left running.
- Screenshots: `tmp/screenshots/sis_predeploy_css/`.
