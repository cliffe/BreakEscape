# reading_count

Word counts for the sis01 reading-clarity pass. Run from the repo root; output goes to `tmp/reading_count/` (gitignored). Reading time uses 200 words a minute.

- `ink_count.py [ink_dir] [out_dir]`: displayed words per knot over every `.ink` file, all branches (speaker lines and choice text; code, tags and comments are skipped). Writes `ink_counts.json`.
- `pathcount.mjs [thorough|first] [ink_dir]`: plays the compiled `.json` ink with inkjs. Each NPC is played on a first visit and in the strongest run's end state, taking the first untaken option at each menu. Needs the compiled `.json` files beside the `.ink`. The debrief (`npc_sharma`) is played once, in the end state.
- `walk.py [rendered.json] [out_dir]`: every player-visible string in the rendered scenario, split into observations, barks, document text and minigame/other. Writes `rows.json`.
- `objcount.mjs rendered.json [...]`: words in the brief, objectives and credits (all branches, and the credits true in the strongest end state).

Render the scenario first (`walk.py` reads the result):

    mkdir -p tmp/reading_count
    ruby -e 'require "./lib/break_escape/scenario_binding"; puts BreakEscape::ScenarioBinding.render(File.read("scenarios/sis01_healthcare/scenario.json.erb"))' > tmp/reading_count/sis01.json

Run all three:

    python3 tools/reading_count/ink_count.py
    node tools/reading_count/pathcount.mjs thorough
    python3 tools/reading_count/walk.py
    node tools/reading_count/objcount.mjs tmp/reading_count/sis01.json

For an earlier commit, extract its ink and scenario with `git show <commit>:<path>` into a folder under `tmp/` and pass those paths as arguments.
