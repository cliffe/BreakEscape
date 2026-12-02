Resume: batch complete (terry_mott, tomasz, yasmin_chaudhry all checked; 11 of 30 generations used). Batch 10 split off batch 7.

# Batch 10 report

## Session 1 results (all three keys reviewed, every sheet incl. sit viewed; no imports run; all three keys: rebuild pending)

| key | animation | dir | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| terry_mott | falling-back-death | west | f00-f01 | jacket a darker navy than rotation | `reroll ... --tries 2`, `--accept t02` | 2 | fixed (rebuild pending) |
| terry_mott | lead-jab | north-west | f00-f02 | small cyan flecks on shoulder | none | 0 | unfixed, minor |
| terry_mott | taking-punch | south-east | f01-f04 | single yellow pixel at belt | none | 0 | unfixed, minor |
| tomasz | cross-punch | north-east | f00-f05 | face/beard visible on back row (stock template twist) | `reroll --tries 3`: all 3 takes still show face | 3 | unfixed (takes no better) |
| tomasz | lead-jab | north-west | f00-f02 | face visible on back row (not committed) | not attempted | 0 | unfixed, open |
| tomasz | taking-punch | west | f00-f05 | hair lighter/redder than rotation | not attempted | 0 | unfixed, minor-medium |
| tomasz | falling-back-death west/south-west, walk north | - | - | pinkish eyes; faint light-denim patches | none | 0 | minor, left |
| yasmin_chaudhry | lead-jab | south-west | f00-f02 | teal trousers (rotation black) | `reroll --tries 2`, `--accept t01` | 2 | fixed (rebuild pending) |
| yasmin_chaudhry | lead-jab | north-west | f00-f02 | face/yellow skin visible on back row | `reroll --tries 2`, `--accept t01` | 2 | fixed (rebuild pending) |
| yasmin_chaudhry | taking-punch | south-west | f00-f05 | teal lanyard/tie trim | `reroll --tries 2`, neither take clearly better, none accepted | 2 | unfixed, minor |
| yasmin_chaudhry | cross-punch | north-east | f00-f05 | face visible on back row (not committed) | not attempted | 0 | unfixed, open |
| yasmin_chaudhry | cross-punch | south-west | f01-f04 | red tie, f05 FACING hint | not attempted | 0 | unfixed, minor |

Judged OK: breathing-idle, walk (except noted), sit for all three keys. Committed-override strips (tomasz cross-punch NW, falling-back-death N/NE/NW, lead-jab NE, taking-punch NW; yasmin falling-back-death N, walk NW/S) were not judged from the atlas: qa sheets lack committed overrides, so check them after the orchestrator rebuild.

Before/after sheets (tmp/pixellab/_qa/<key>/reroll/<anim>_<dir>/contact.png): terry_mott/falling-back-death_west, tomasz/cross-punch_north-east, yasmin_chaudhry/taking-punch_south-west, lead-jab_south-west, lead-jab_north-west.

Generations used: 11 of 30. Files changed: new overrides in tools/pixellab_overrides/terry_mott/falling-back-death/west, yasmin_chaudhry/lead-jab/south-west and north-west. pixellab_characters.json not touched by me. Optional follow-up with remaining 19 gens: reroll tomasz lead-jab north-west, yasmin_chaudhry cross-punch north-east, tomasz taking-punch west.
