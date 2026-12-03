# Owner answers, 3 Dec form (be0-owner-0312), relayed verbatim by BE0

```
ap3_refusal: a (MISSION ENDED)
vega_sprite: yes
log_cue_default: yes (default everywhere, not sis02 only)
doom_q7_art: a. Owner note: "Use the art ui skin for the bar -- similar to the health bar, but longer maybe vertically along the right hand side."
doom_q12_show: a
lodge_o1_finale: a
lodge_o2_engine: all
lodge_o3_art: yes
```

Readings (orchestrator):
- AP-3: offline (no answer) keeps the retry and credits; a server refusal (4xx) shows "MISSION ENDED", no "complete".
- vega: `chat_minigame_demo`'s `vega` gets her own sheet; then X22 (starter sprite on an NPC) becomes an error everywhere.
- Log cue: flip `DEFAULT_FLAG_CUE` to true in log-filter and ops-log; non-case logs with an anomaly now show the cue (sis02_energy, test_ops_logs, demo_ops_*); add to invariant 9's list.
- Doom Q7 (a) plus note: v1 reuses an existing sound; the bar uses the game's art UI skin like the health bar, possibly a longer vertical bar on the right-hand side. This revises the HUD placement (design rev 5).
- Doom Q12 (a): per-mission `showWhen`, shown from the start by default; the lodge uses `eh_briefing_done`.
- Lodge O1 (a): a solved case still meets one short wave of the Dreamer, sized by calls and tide.
- Lodge O2 all: EP1 (confirm before the first punch records the verdict), EP3 (area attack), the G19 alias: approved, each logged as engine-wide.
- Lodge O3 yes: art A1 (Dreamer), A4 (cast sprites and headshots), A5 (handler), TTS (handler deep deadpan, d12); A3 only if no existing robed sprite fits.
