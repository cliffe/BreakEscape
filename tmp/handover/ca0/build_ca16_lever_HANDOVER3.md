# build_ca16_lever handover 3 (27 Nov)
Commits: 3061e17ec (E11/E16 fragment briefs), proof script commits (close popup, panel checks, reload Resume, carry debrief; last 3430eb6f0), 054f0f7b7 (social-twin-reactions test).
Done live on the twin (keyless :3456): lend, desk, silent, reload, x, carry. Screens/logs/results in tools/playtest/ca0_proofs/out/ca16twin/.
NOT done: FULL=1 run (X on the full's step-away panel). The script has no full-game path to the gate (attack, play, flip stages); needs a driver for those. New-game ids unused: 14159 (twin), 14142 consumed.
Script notes: debrief ends with the runner "Episode finished" panel (X closes it), then the success popup #success-screen-close; closeEnd() clicks that and checks getState().blockingUi. After page.reload() a "Resume session?" canvas prompt shows (which() = title-screen): click Resume at (433,322).
