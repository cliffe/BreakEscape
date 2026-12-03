# Shared fixture files: changes queued for the orchestrator (apply one fixture at a time)

- **K-A** DONE 3ddd4cc4c (`handovers/P10-K-A-data.md`): `atoms.js` and `conformance.json` (A cases only): "brass Tesseract key" -> "brass Society key" in the `brass_key` clause and the Keyholder text (62 places in conformance.json); `runtime-A.json` has the same two strings (owner P10-U1b). No held/expect changes.
- **K-B** DONE 723a6ac40 (P10-K-B mirrors; R1 deviations mirrored: brief text, closeRoute, b_badge_printout; ink text not mirrored) (`handovers/P10-K-B-data.md`): six data mirrors into `good/`, then `final_call/` and `layout/` (main one: the board's mode sits in `minigameData`).
- **K-C**: nothing.
- **K-D** DONE (`handovers/P10-K-D-data.md`, `P10-K-D-ink.md`): D cases applied to `atoms.js` and `conformance.json` (D now 32 atoms, so the eval test's atom guard went from 31 to 32).
