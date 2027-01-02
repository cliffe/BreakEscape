# Room checks

**Door overlaps** (`scripts/check_door_overlaps.mjs`) lists the map pieces and collision boxes that sit on the places doors are drawn. It takes door places from the engine's own room layout code. Give it a scenario for the real doors (`node scripts/check_door_overlaps.mjs scenarios/<name>/scenario.json.erb`), or `--room <map type>` for every place a door could be drawn on that map. `COVERS` is a clash, `NEAR` (shown with `--near`) is close but passable. `--assets <checkout>` measures another checkout's maps, and `--help` lists the rest. Pieces meant to be at a door go in `scripts/door_overlap_ignore.json` with a reason. It is a standalone warning: the validator does not run it. Test: `node test/js/door-overlaps.test.mjs`.

Related: `scripts/check_door_alignment.py` checks that the two sides of each connection line up, and `scripts/render_room_preview.py` draws a room map to a picture.
