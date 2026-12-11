# sis01_healthcare gate playtest 2026-12-11 (IN PROGRESS)

HEAD c3e4466a4e, branch sis-gate-1211, game 21803, port 3414. Blind run, Sonnet.
Status: IN PROGRESS (stage 1 done: ward 7 briefing).

## Stage 1: Ward 7 arrival
- Opening: briefing narration then Sarah Mitchell, who sends the player to Bed 4's monitor. Notes minigame opened after the briefing; closed it.
- Bed 4 monitor (HR 47, SpO2 91%, BP 88/52, "CENTRAL STATION: OFFLINE", "Remote notification: UNAVAILABLE"). Clear. Shot: shots/01_bed4.png.
- Sarah hub: asked Bed 4, then she asks "minutes or hours?" for the central station. Chose "Hours at least". Her escalation follows. Meaningful, visible consequence (Amy sits with Ahmed).
- Hub repeats "Same as I said" for "What should I do first?" with no new info (minor).

## Tap-to-walk
- Sarah Mitchell: `moveTo` on Sarah from ~95px south: the harness walked by keyboard (avoids click trigger), ended standing north of her (y 75 vs her 97) and no talk opened. `interact` (real click, walks over) from ~93px south: player walked up, talk opened. OK.
