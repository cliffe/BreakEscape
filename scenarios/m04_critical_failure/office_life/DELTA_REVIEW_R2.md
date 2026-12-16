# DELTA plan review R2 (Sonnet delta, on 65f8b809cf)

R2: 0 B / 1 M / 0 m

1. MAJOR: the R1 #1 fix claimed a punched default NPC with `chaseAcrossRooms: false` cannot leave the ops office. Wrong: `chaseAcrossRooms` is only read inside the leash check (`npc-behavior.js:1269-1279`); unleashed NPCs follow through doors (`npc-chase-leash.js:3-5`; `hostile-config.js:77-82`). Options: (a) accept the chase, C2.2 an observation; (b) leash plus a KO regression run and golden regeneration; (c) drop the goal.

All R1 fixes otherwise confirmed; no stale references (Run D, hall tone, golden, four texts); nine mappings consistent.

## Outcome

Took (a): gap 2, 2.2 and C2.2 reworded. A leash would make Vance an authored fighter and change the KO story route; a chasing Vance keeps his keycard, and a KO drops it as before.
