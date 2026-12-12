# ca00 minors live check (branch ca/ca00-minors-1212, head e685177a56)

Game 22024 (own row, ca00_first_play), keyless server on :3835 from the worktree, BE_SPRITE=female_office_worker_v2, headless Chromium, real taps from the front. Script: `run.mjs` beside this file. Raw data: `results.json` (final run only).

| # | Check | Result | Evidence |
|---|---|---|---|
| 1 | Aim title reads "Get set for your first episode" | PASS | `01_start.png`, `niamh_line02.png` (objectives panel); DOM match |
| 2 | Kiosk card 1 reads "Everything here is practice. Your results reach your organiser; nothing else you do leaves the game." | PASS | `08_kiosk_card1.png`; DOM match |
| 3 | No "Task Complete" toast over Niamh's closing line; say_hello still ticks | PASS | `niamh_line02.png` (closing line "See you later.", no toast), `niamh_after_close.png`, `02_objectives_after_niamh.png`; toast absent at every Niamh line and after close; panel row "Say hello to a colleague" ticked (class `task-completed`) |
| 4a | Anjali first line matches the new wording | PASS | `anjali1_line01.png`; DOM match |
| 4b | Anjali re-talk: "Take your time. The kiosk is ready when you are." | PASS | `anjali2_line01.png`; DOM match |
| 5 | End screen: "Episode 1, Invoice fraud, is next in your episode list. Start whenever you're ready." | PASS | `09_end_screen.png`; DOM match (after cards: Next x6, Got it) |
| 6 | No console errors | PASS, with one note | Two `console` errors, both `Failed to load resource 503`, both `POST /break_escape/games/22024/tts` on the keyless server (no TTS by design). No page errors. |

Shots are in `/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/tmp/handover/ca0/ca00-minors-proof/`. Darren and Niamh shots are `darren_line01.png`, `darren_line02.png`, `niamh_line01.png`.

## Notes
- The first Escape in the driver opened the pause menu, and a later tap hit the interaction menu because Niamh and Darren overlap at that tap point. The driver closes the first and picks Darren from the second. Neither is a ca00 defect, but the menu appears when tapping Darren.
- Anjali's first choice ("Thanks, Anjali.") was taken. The "worried" branch was not exercised.
- Not checked: audio (keyless server), the "Return to episodes" button, whether ca01_invoice_fraud is really the next episode in the list.
- Driver runs before the final one failed on driver bugs only (choice pattern, pause menu, menu overlap). `results.json` and the shots come from the final run.

## Cleanup
- Browser: the driver closes its own browser. Other headless browsers in `ps` belong to other sessions (for example a :3795 playtest) and were not touched.
- Server: puma pid 662486 (`tcp://127.0.0.1:3835`, cwd the worktree's `test/dummy`) killed by PID. `ss` shows nothing on 3835.
