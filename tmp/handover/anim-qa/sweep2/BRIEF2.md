# Animation sweep 2 (3 Dec 2026): residual fixes, owner cap 250 generations

You are sweep-2 group N (your prompt says which). Rules from `tmp/handover/anim-qa/BRIEF.md` apply (read it once: what to look for, how to fix, align.py, keep the context small, 25-tool-call hard stop, 3-line final message), with these changes:

- Your items are in `tmp/handover/anim-qa/sweep2/group-N.md`, in priority order, with a generation budget at the top. Stop at the budget even mid-list. The balance is large (new cycle), but the owner capped this sweep at 250 in total, so your budget is a hard limit.
- Every atlas was rebuilt yesterday, so the qa sheets now match the game. Still, before fixing a strip run `git ls-files tools/pixellab_overrides/<key>/<anim>/<dir>`; if it has committed overrides, judge from the committed atlas.
- First confirm each item on its current qa sheet (`python3 tools/pixellab_pipeline.py qa <key>`, read only the sheets your items need). If it's already clean, or a minor twist not visible at play size, mark "judged OK" and spend nothing.
- Ladder: free `--use frame:N` / `--use mirror` first; then `reroll --tries 2` (1 gen per take, one reroll at a time); then `fix ... --use ai` with a specific back-view prompt (10 gens per call regardless of frame count), then align.py (feet for punches, sil for falls). Faces on later frames of a *fall* (the body lands face-up) are natural: don't fix those.
- High visibility first: idle and walk strips matter more than punches, punches more than falls.
- If any tool call is refused by the permission classifier, don't retry or rephrase it: record it and move on.
- Don't import, don't run the drift audit, don't commit. Write `tmp/handover/anim-qa/sweep2/group-N-report.md` (line 1: `Resume from item X` or `group complete`), with the item, command, gens, sheet path and status per row, and a running generation tally.
- Never create custom animations, templates or states. Never `rm` (use tmp/delete/). Touch only your group's keys.
