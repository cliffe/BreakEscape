# m08 The Mole: office-life delta, new and changed spoken lines

Source: `DELTA_PLAN.md` 4.1 and 6.2. Not voiced yet: dialogue review first, then voicing. File:line is on branch `feat/m08-office-delta` after the build.

| # | Speaker | File:line | Text | Clip |
|---|---|---|---|---|
| 1 | Junior Analyst | `ink/m08_background_analyst.ink:28` (knot `upset`) | I saw that. I'm not saying a word to anyone. Please, just go. | New clip needed (voice: Vindemiatrix, the analyst's existing voice). Plays on a first or a later talk while `ops_watch_upset` is true |
| 2 | HaX (phone text, written) | `scenario.json.erb:1344` (Julian hit first) and `:1348` (Agnieszka hit first), HaX's last-but-two and last-but-three mappings | That's the night watch. They're no part of this. They won't follow you off the floor: leave them be. | Written text, not voiced. One message sent by two mappings, so once between them. No clip |
| 3 | Credits | `scenario.json.erb:295` | A JUNIOR ANALYST: Struck at her desk, and left standing. | New text. No existing clip changes. Voice it only if the credits are voiced (check `tts_cache` for the other credits lines) |
| 4 | Credits | `scenario.json.erb:293` | AN OFF-DUTY AGENT: Struck in the break room, and left standing. A witness, not a suspect. | As 3 |
| 5 | Credits | `scenario.json.erb:299` and `:300` (two disjoint conditions, same text) | THE NIGHT WATCH: Struck on duty, and left standing. | As 3 |
| 6 | Credits | `scenario.json.erb:301` (the ATHENA line, after the KO line) | ATHENA: Her reception avatar, struck. She logged it. | As 3 |
| 7 | Credits | `scenario.json.erb:291` | AGENT HAX: Struck by her own agent in the break room. | As 3 |

No existing clip must be re-voiced: no existing line changed. Line 1 changes the analyst's ink, so her compiled JSON changed (`ink/m08_background_analyst.json`); her other lines keep their text and their clips.
