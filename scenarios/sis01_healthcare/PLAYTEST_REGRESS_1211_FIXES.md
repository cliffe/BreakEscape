# sis01_healthcare: fixes from the 11 Dec regression run

Base: ce6f6000fb, branch sis-regress-1211. Live proof: keyless server :3410, fresh game 21609 (female_office_worker_v2), session log tmp/sis01_fix_session.jsonl (gitignored). Session closed, server stopped, sprite restored.

| # | Finding | Result | Proof |
|---|---|---|---|
| 1 | NAS scan finishes silently | Already fixed (686e6e117c, 3 Dec). Two cues exist: Ravi's bark on `nas_integrity_checked` (npc eventMapping) and a toast from the `nas_integrity_scan` timer `actions`. No change. | Live: asked Ravi to scan, left for Ward 7, 90 s later the DOM showed the bark ("Sunday's NAS snapshot is clean of everything we know about...") and the toast "NAS scan finished" in the same tick. The 11 Dec tester most likely missed two transient overlays. |
| 2 | SEVER dialog says "Backup access blocked -> recovery delayed" | Text was stale: nothing blocks or delays the backup console after a sever (only a restore before the sever carries a reinfection risk). The `modalConsequences` bullet now reads "Clinical workstation remote management unavailable", a cost that is true and matches the panel's own list. | Live: confirm modal in the network map shows the three true bullets. |
| 3 | Drug library: re-tick and RESTORE label | Label fixed: before both sources are read, the button reads "[ RESTORE FROM BACKUP ]" with no values (engine file `drug-library-integrity-minigame.js`). The values still show once both sources are ticked and after the restore. Re-tick kept: the binder (or MAR chart) in the room unlocks the source, the terminal tick is the cross-check step, and the MAR source works the same way, so it is a design choice, not a duplicate. | Live: terminal after the integrity run shows "[ RESTORE FROM BACKUP ]" (the first build of the label said "check the sources first", simplified after as the hint under it already says so); node tests dli-* pass. |
| 4 | Optional tasks tick together at isolation | Intended. They sit in the locked `restore_operations` aim, and completing a task reveals its aim, so the mappings are guarded on `network_isolated` (reading pass C35e, Fix R1 A1; Sarah's mappings 23/24/30 and their reload twins). Ticking on the action would show the locked aim early. No eventMapping change, so no index drift to check. | Code read. |
| 5 | Ravi hub drops "What's stopping you" / "Why not cut the link" | Fixed in `npc_ravi.ink`. They were one-shot first-visit choices; the one not picked is now offered in the hub until used (both stop once the sign-off is given or the network is cut). Same lines as the intro, so no new voicing. | Live: picked "Tell me what you know"; hub then listed both. Picked "What's stopping you"; next hub listed only "Why not cut the link". |
| 6 | Note numbering ("Note 7 of 7", "Note 4 of 4") | Engine only, not changed. `noteCounterText` in `public/break_escape/js/minigames/notes/notes-minigame.js` counts the Notepad's collected notes, so the number is the note's place in the player's own Notepad; a scenario cannot set it. | Code read. |

## Checks
- Validator on sis01: 0 errors, 20 warnings (unchanged); dungeon graph regenerated, no diff.
- `tools/run-ink-routes.sh`: 832 routes, 0 failed.
- `node test/js/dli-*.test.mjs`: pass. Full `bin/test-js`: see the commit message / final report.
- No Ruby touched, no eventMappings touched (drift check not needed).
- No new spoken lines (hub lines duplicate the intro lines), so no review or voicing.
