# Animation frame audit and repair, 2 Dec 2026

You are one of six agents, each with its own batch of Break Escape walk characters. Find and fix bad frames in the character sprite animations. Your batch number and key list are in your prompt; the keys are in `tmp/handover/anim-qa/batch-<N>.keys`.

Work only in this worktree: `/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-anim-qa` (branch `art/anim-qa-2026-12-02`). `tmp/pixellab` here is a symlink to the main tree's cache, which is expected. Do not commit; the orchestrator commits. Do not touch keys outside your batch. Never `rm`: move unwanted files into `tmp/delete/`.

## Read first

`.claude/skills/pixellab-character-pipeline/SKILL.md`, the "Stage 5: review and repair frames" section and the parts of "Stage 6" about `--offline --force`, overrides, drift audit and `--clear-white`. That's the procedure. Don't read the rest unless you need it.

## What to look for

For each key run `python3 tools/pixellab_pipeline.py qa <key>` and look at **every** contact sheet in `tmp/pixellab/_qa/<key>/` (one per animation, a row per direction, rotation first). Compare each frame with its row's rotation. In priority order:

1. **Wrong facing.** Mainly a north / NE / NW frame that suddenly shows the face (turned to camera), or a south / SE / SW frame showing the back of the head. Check the N and S rows frame by frame. Also whole strips facing wrong.
2. **Lanyard or badge on the back.** A lanyard, ID card or strap that appears on the character's back in N / NE / NW frames (it belongs on the chest, so it should be hidden from behind), or appears on some frames and not others.
3. **Colour drift.** Clothing, hair or skin a different colour from the rotation, e.g. a green T-shirt that is blue in one animation. Small shading differences are fine; a different hue on a garment is not.
4. Added or missing details (tie, glasses, ponytail, gloves), broken anatomy, a frame that jerks out of the motion.

Known pattern: punches and falls on N/NE/NW often turn slightly toward camera in the stock templates. Fix the clear cases (face visible on a back-facing row), not every slight twist.

Some keys already have overrides in `tools/pixellab_overrides/<key>/` from earlier fixes. Look at the current state (the qa sheet reflects overrides if the tool applies them; if unsure, check the atlas in `public/break_escape/assets/characters/<key>.png`). Don't redo fixed work. **The qa sheets are built from the cached export, which may not include committed overrides.** Before fixing a strip, run `git ls-files tools/pixellab_overrides/<key>/<anim>/<dir>`. If it has committed overrides, judge that strip from the committed atlas instead (crop it out of `public/break_escape/assets/characters/<key>.png` using `<key>.json`), and leave it alone if the atlas version is already clean.

## How to fix (cheapest first, per the skill's table)

- One or two bad frames: `fix <key> <template> <dir> <n> --use frame:<m>` (free).
- Side view wrong, opposite side good: `--use mirror` (free). Watch for one-sided details (badge, lanyard, holster) that mirroring moves to the wrong side.
- Whole strip wrong or several frames: `reroll <key> <template> <dir> --tries 2`, look at the sheet, `--accept tNN` the clean take. 1 generation per take. Run rerolls **one at a time** (other agents share an 8-job cap).
- Off-model strip with fine poses and no mirror (e.g. colour on a north strip, lanyard on a back): `fix ... --use ai` with a specific `--prompt` (about 20 generations). Then re-align the frames as the skill describes. Use this sparingly.
- Don't attempt freehand pixel painting.

**Spend the budget on real defects.** The generations expire at tomorrow's reset, so unused ones are wasted. A clear defect (face on a back-facing row, wrong garment colour across a strip, lanyard/badge on the back) should not be left unfixed after only 2 takes. Escalate: reroll `--tries 2`, then 2 more takes, then `fix ... --use ai` with a specific prompt (e.g. "seen from behind: navy blazer covers her back, no lanyard, back of head only") and re-align as the skill says. Leave only minor items unfixed.

**After every `fix --use ai`, re-align** with `python3 tmp/handover/anim-qa/align.py <key> <anim> <dir> feet|sil [frames]` (feet for punches, sil for falls). It shifts the override frames to match the committed atlas frames by whole pixels. It assumes 60×60 frames placed at (10,12) in 80px cells; check `size` for the key in `tools/pixellab_characters.json` and don't use it on other sizes (report those instead). Run it before moving on, because the committed atlas is the only remaining reference. **Only after `fix --use ai`, never after an accepted reroll:** a reroll is a new set of poses placed by PixelLab like the original, so lining it up against the old poses would shift it wrongly.

**Budget: at most 150 PixelLab generations for your batch (batches 2 and 5: 250, after expensive AI fixes).** AI fixes cost far more than expected (a strip can take 20–40). Before an AI fix, ask whether the defect is visible at normal play size. A face on a back row or a different person (wrong hair or clothes) is. A slight head twist is not. Keep a running tally. If you hit it, list the remaining issues as unfixed. Never create custom animations, new templates or new states: only re-roll or edit the stock six that already exist.

**UPDATE: don't run `import` (online or offline) or the drift audit at all.** Judge every fix from the before/after sheet that `fix`/`reroll` prints, mark the key "rebuild pending" in the report, and move on. The orchestrator rebuilds every atlas at the end. (Exception: a key with no cached export still needs `import <key> --force` before `qa` can run.) The paragraph below is kept for reference only.

(Old rule) After a key's fixes: `python3 tools/pixellab_drift_audit.py <key>` if the skill says so, then `python3 tools/pixellab_pipeline.py import <key> --offline --force` (add nothing else; the manifest remembers `--clear-white`), rerun `qa <key>` and look at the new sheets to confirm the fix and that nothing else broke (alignment jumps after AI fixes, stale overrides). If an offline import refuses because of drift, don't pass `--ignore-drift` and don't `--adopt`. Usually the drift is only `pose_*  missing in rebuild` lines: the cached export predates the pose batch, so this isn't a real hand edit. In that case leave your overrides in place, mark the key "rebuild pending (pose cache)" in the report, judge your fix from the reroll/fix before-after sheet, and move on to the next key. The orchestrator rebuilds these keys later. Whole-strip "differs" drift on every animation is the same stale-cache problem: mark it "rebuild pending (cache)" and move on.

If a key fails to qa (no export cached), run `python3 tools/pixellab_pipeline.py import <key> --force` (online re-download: free, reapplies overrides, and the manifest remembers `--clear-white`). If it refuses because of drift, report it and move on; never pass `--ignore-drift`. After it, check `git diff --stat public/break_escape/assets/characters/<key>.png` and look at the qa sheets as usual.

## Report

Write `tmp/handover/anim-qa/batch-<N>-report.md` as you go (update it after each key, so a crash loses nothing):

- A table: key | animation | direction | frames | problem | fix applied (command) | generations | status (fixed / unfixed / judged OK).
- Keys checked with no issues: one line listing them.
- Before/after sheet paths for every fix (the commands print them).
- Unfixed issues and why.
- Total generations used.
- Files changed (overrides added, atlases rebuilt). Note if `tools/pixellab_characters.json` changed.

Shared helper scripts live in `tmp/handover/anim-qa/` (`align.py`; `m.py` montage). Put any new scripts or scratch images in `tmp/handover/anim-qa/work/`, not in a scratchpad, which can be wiped.

## Keep the context small

Every turn re-sends your whole context, so a long session costs far more than several short ones. Rules:

- **Hard stop at 25 tool calls.** Count them (you can't see your token count; sessions have been running to 150k). At 25, stop wherever you are, even mid-key: write exactly what's done and what's next for that key in the Resume line. At most 4 keys per session in any case. Then finish the current key, put a `Resume from key X` line at the top of the report, and stop. The orchestrator starts a fresh agent from that line. Before starting, check the report for a Resume line and skip keys already done.
- Read all six of a key's sheets **in one turn** (parallel Read calls), once. After a fix, look only at the sheets that changed.
- Keep command output short: pipe through `tail -5` or `grep` for the sheet paths and errors. Don't cat large files or print JSON manifests.
- Read only the skill sections named above, and only in your first session. On a resume, read the report and the brief only.
- Your final message is three lines at most: keys done this session, generations used this session, and the Resume line (or "batch complete"). Everything else goes in the report file.
