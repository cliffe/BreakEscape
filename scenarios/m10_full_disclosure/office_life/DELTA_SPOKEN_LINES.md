# m10 office life delta: new and changed spoken lines

Built on `feat/m10-office-delta` from `DELTA_PLAN.md` (sections 4.1, 4.2, 6.1, 6.3). Nothing here is voiced yet: the orchestrator runs the dialogue review, then voicing. Line numbers are at the build commit. Pool lines keep the 40-character cap (validator); the new pool line is 36.

## Voiced (TTS)

| Speaker | Kind | file:line | Text | Clip action |
|---|---|---|---|---|
| Darren Price | pool (changed, was "Fuel's good till dawn. Probably.") | scenario.json.erb:2701 (`kettle_fp`, first line) | Fuel's good for the night. Probably. | Re-voice. The old text's clip becomes stale: prune it by the tts-audio skill's method. The other three Darren pool lines and all four Sofia pool lines keep their text and cache keys (object form, same order) |
| Darren Price | conversation (new) | ink/m10_fp_support.ink:50 (`darren_upset`) | Not now. I'm keeping my head down till this is over. | New clip. Voice with `fp_darren` |
| Sofia Marchetti | conversation (new) | ink/m10_fp_support.ink:75 (`sofia_upset`) | The kettle's away. Best leave us to it. | New clip. Voice with `fp_sofia` |

Count: 3 clips (1 re-voice, 2 new). The ink compiled JSON (`ink/m10_fp_support.json`) is regenerated; the existing ink lines keep their text, so their clips stand.

## Written, not voiced

| Where | file:line | Text | Note |
|---|---|---|---|
| HaX text (new) | scenario.json.erb:2112 and :2113 (two rows, same text, `sendTimedMessage` after 2.5 s, once per mission, skipped while HaX is jammed) | Darren and Sofia are on our side. Leave them be. | Phone-text bubble; HaX texts are not TTS |
| Credits, Darren (new clause) | credits_sections.json:101 and :274; scenario.json.erb:988 and :1161 | Field support. Kept the lights on for the agent who went for him. | Shown when `fp_darren_struck` and not KO |
| Credits, Darren (changed, was "till dawn") | credits_sections.json:105 and :278; scenario.json.erb:992 and :1165 | Field support. Kept the generator running all night. | Plain clause |
| Credits, Sofia (new clause) | credits_sections.json:118 and :291; scenario.json.erb:1005 and :1178 | Welfare. Put the kettle away after the agent went for her. | Shown when `fp_sofia_struck` and not KO; sits before the upset clause |

Credits are shown, not spoken. Count: 4 credits texts (two new clauses, one changed, plus the HaX text above).

## Unchanged

All other pool, exchange and conversation lines keep their November text and clips (see `SPOKEN_LINES.md`).
