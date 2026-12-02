# Lodge mission and deduction open items: the owner's answers (2026-12-02)

Relayed verbatim by BE0 from its decisions page. `[CHANGED from default]` marks an answer that differs from the
orchestrator's recommendation. The ids match `EH_LODGE_DECISIONS_DIGEST.md` (D1–D23, D21 replaced as d21b) and
the open sign-off items.

```
ap3_offline_title: approve | Discuss: If the server refuses, should we actually close out the credits? Or show "MISSION ENDED".
q11_doorlog: stands
headshots: keep
go_back: keep_both
eh_credits: outside
lodge_d1: a
lodge_d2: a
lodge_d4: a | Being wrong worse than being right, may help with balance. I.e. if they just guess the answers, the ending is faster, but they are at a disadvantage for the finale.
lodge_d6: a
lodge_d7: b [CHANGED from default] | A rising tide or "doom" level can be shown as a progress bar in the HUD, potentially with various trigger points (shown on the bar), various actions in the missions can hasten the tide/doom (such as a wrong call on cultists), there could be a very slow real-time progression configured per mission.
lodge_d12: a | Maybe a deep deadpan voice inspired by Patrick Warburton
lodge_d15: b [CHANGED from default] | The game files can include randomisation in the json.erb, if we want to randomise the clues between NPCs -- although that does mean the ink dialog gets separated from the facts of the game. In reality if players want to cheat their way to solving this game, it's not really too much of a problem. We can alwaus add some missions that are more randomised, to add replayability.
lodge_d16: a | Maybe they can name them at any time, but please keep in mind that the act of opening/unlocking a door doesn't = clue, but picking a lock on a breifcase could reveal clues within, speaking to an NPC can reveal clues about other NPCs (tattoos, possessions, maybe locations, etc), etc.
lodge_d17: a | Actually allow it at any point, but once the player starts a fight they are going to find it hard not to finish it -- which is equivilant to naming that NPC, which has the consequences (progressing doom, etc)
lodge_d19: a
lodge_d20: a [CHANGED from default]
lodge_d21b: a | I think just let players try without too much punishment for not attracting NPCs. More interesting to give them various approaches at the puzzle -- i.e. with a variety of tools for distracting NPCs, getting their credentials (QR code, keylogger, etc -- all ready implemented). Perhaps we will end up with different load out options to tackle the problem different ways. For now, give the player the tools to use, and we can restrict this further later
lodge_d22: a
lodge_d23: a [CHANGED from default] | A new mechanism has been added so that fridges can provide the player with cake/pizza -- currently no limit. It's probably fine for now.
```

## BE0's reading (relayed, for the planner)
- d7=b: a new reusable engine feature, a HUD doom/tide bar with marked trigger points, hastened by actions (a wrong
  call), with an optional slow real-time drift per mission. Plan it as a reusable mechanic, not lodge-only; design
  questions go back through BE0.
- d15=b: accept the leak; drop the five-copy sigil scenes.
- d17: fights can start at any time; starting one is effectively a naming, with its consequences. d16: naming at
  any time; clues come from content (briefcases, talk about other NPCs), never from merely opening a door.
- d20=a: new art and an area attack for the final monster. PixelLab generations are asked for through BE0 first.
- d21b and d23: several approaches, little punishment; expose the existing tools (QR code, keylogger and so on) as
  alternative routes; cakes unlimited, using the fridge cake/pizza mechanism already on main.
- ap3: BE0's view: offline (no answer) keeps the retry plus credits; a server refusal (4xx) shows "MISSION ENDED"
  with no "complete".
- d12: voice direction for the handler's TTS: deep, deadpan, Patrick Warburton-like.
