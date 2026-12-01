# ca16 Insider risk: design review R1 (game and trailer)

30 Nov 2026. Branch video/ca-trailers-15-01. Plan only, nothing built.
Owner verdict: Revise. "Does this mission make good use of game play mechanics? Do any scenes play out in the game space, or just in the kiosk?"

Short answer: almost everything happens in the kiosk. One beat plays out in the room (Niamh's borrowed login). It comes after the scored set, and the insider and attacker seat is a kiosk board. The four story characters (Reuben, Ross, Samira, Craig) exist only as card text and have no sprites.

`erb` = `scenarios/ca16_insider_risk/scenario.json.erb`; `def` = the `_defend` twin's erb; `ink` = `scenarios/ca16_insider_risk/ink/anjali_rao.ink`; `niamh` = `scenarios/_office_kit/ink/niamh_doherty_ambient.ink`.

## 1. Current state: game space vs kiosk

One room, `training_room` (`erb:856`), with no connections (`erb:895`). Props: kiosk, water cooler, Niamh's PC and a box of binders (`erb:1253-1358`).

| # | Scene | Where | Evidence |
|---|---|---|---|
| 1 | Anjali's welcome (definition, "not here to catch anyone") | Room, chat only | `ink:47-51` |
| 2 | Brief | Kiosk | `erb:751` |
| 3 | Five ordinary choices (Reuben's login, Craig's rumour, the offer, Ross's export, Samira), unscored | Kiosk cards | `erb:466-556` |
| 4 | "A week later" montage, one line per choice | Kiosk | `erb:557-559`, `erb:793-814` |
| 5 | Their seat: the sender's reply board (8 recipients, silent, refused, curious, one reports) | Kiosk | `erb:560-659` |
| 6 | Raise a concern: fact and conclusion chips | Kiosk form | `erb:665-733` |
| 7 | Scored set: 6 messages (offer, login request, sign-in prompts, export, IT migration, genuine lockout) | Kiosk inbox | `erb:147-440`, `erb:660-664` |
| 8 | Step-away: Niamh's PC locks, she walks over and asks to borrow your login (desk / lend / say nothing) | **Room** | `erb:821-832`, `erb:1093-1249`, `niamh:63-85` |
| 9 | Debrief panels (one depends on Niamh's choice) | Kiosk | `erb:760-792` |
| 10 | Anjali's sign-off, which reacts to the Niamh choice | Room, chat | `ink:36-46` |
| - | Ambient: Darren's thirst routine to the cooler, Niamh's work need on her PC, chatter | Room, ambient | `erb:1007-1025`, `erb:1056-1092` |

The `_defend` twin runs brief, defend and debrief only (`def:490-494`). It keeps the Niamh step-away and has no insider seat.

What the player does with their feet: walk to Anjali, walk to the kiosk, then (after the scored set) answer Niamh. Nothing is found, picked up, carried, put down or locked. The room's only state change is Niamh's PC sprite (`erb:1334-1343`).

Comparison: ca15 has two rooms. The learner carries a stick next door and drops it, and a colleague picks it up and plugs it in (`ca15 erb:776-797`, `1040-1047`, `1589-1608`). ca12 has two rooms, a hi-vis to wear, a guard with line of sight and a door gate (`ca12 erb:1952-2037`, `2120-2135`, `2216-2286`). Both run a step-away after `mistake`, before the flip. ca16 runs one only after `defend`. The engine allows several step-aways per episode, after any stage (`episode-model.js:97-102`, `135-140`).

Engine features ca16 does not use and could:
- Print and forget: an NPC prints, forgets the printout on the tray, and fires `npc_print_uncollected` (schema `:4789`, `revealOutput` `:5332`).
- The shredder object, which opens the shredded-document minigame (`interactions.js:1613-1621`).
- The container object (`:2381`).
- give_item and drop_box hand-ins (`apply-actions.js:327`; ca15 `erb:1502-1520`).
- lockChance and screen-lock PCs (`ACCESS_MODEL_PLAN.md:509`; ca12 `erb:2067-2111`).
- Overheard NPC-to-NPC exchanges (`NPC_NEEDS_SYSTEM.md:631`).
- Opportunity windows (`OFFICE_LIFE_PLAN.md:1091`).

## 2. Rubric scores (desk review, no playtest)

| Item | Score | Evidence |
|---|---|---|
| F1 hook | 2 | Anjali's first line is the definition (`ink:47`). The first oddity (Craig's rumour, the offer) is on a kiosk card inside 2 min (`erb:488`, `505`). Nothing in the room pulls you in. |
| F2 challenge | 2 | The order is always clear. The sandbox options are near-binary and easy to read (`erb:474-551`), so there is little thinking until the concern form (`erb:700-731`). |
| F3 agency | 2 | All five picks return in the montage (`erb:793-814`). The offer pick sets "you were number 5 or 7" (`erb:645-651`). The Niamh choice changes a debrief panel and Anjali's line (`erb:773-787`, `ink:39-46`). Apart from the PC sprite, no choice changes the room. |
| F4 living world | 1 | Niamh and Darren are alive (needs, barks). The cast the story is about (Reuben, Ross, Samira, Craig) are card text only and have no sprites. A player cannot see Samira "in early, in the stairwell" (`erb:539`), so the "Seen, said, true" panel (`erb:767`) lands as prose. |
| F5 pace | 2 (est.) | The target is 17 min (`erb:452`). Not timed. |
| F6 replay or tell | n/s | No run. |
| O1 attacker shown | 2 | The reply board shows the sender's goal, method and odds (`erb:603-649`). It is a kiosk board. The learner never acts as an insider in the world. |
| O2 reasoning | 3 | The asks carry their purpose (`erb:607-617`). "The sender only needed one reply" (`ink:44`). |
| O3 transfer | 2 | Concrete Monday card (`erb:757`) and three habits (`erb:790`). The cue for the leaver favour ("personal email") is taught in text. |
| O4 tone | 3 | No villains. Samira's arc is handled kindly (`erb:767`, `812`). The no-blame lines are at `erb:755-756`. |
| A1 accuracy | gate pass | Login, export, offer and MFA prompts are as practice expects. Wellbeing concerns go to the manager or HR, not security (`erb:718`). |
| A2 safe takeaway | gate pass | The board's asks stay at pattern level (`erb:617`). |
| P1 practise in the world | 2 | Niamh's ask is a new situation, unhinted (`erb:1152`). The PC sprite and a debrief panel show the outcome. Only the login habit is practised in the room, and only after the scored set. The offer, export and rumour habits are practised in the kiosk only. |

Total 21/30 on the ten scored items (F6 unscored, A1 and A2 are gates). That is 70%, against a bar of two thirds, so it passes on paper. The owner's concern shows in F4 = 1, O1 at 2 because the seat is a kiosk board, and P1 at 2 because one habit gets one late beat.

Copy rule breach, separate from the rubric: "authorised exercise" appears in learner-facing copy at `erb:5`, `erb:453`, `erb:751`, `def:5` and in `mission.json` "description". Anjali does not say it.

## 3. Owner picks

### PICK 1: the insider seat in the room (O1, F3, USP)

The learner plays the leaver, Ross, for a minute on his last afternoon. He is clearing his desk, and nobody treats him as a villain. The desk holds his mug and photos, a printout of the client list, a USB stick with his account notes, his badge and a handover sheet. The learner drops each into one of three places: "box to take home", "handover tray" (a drop_box), or "IT and security returns". Then the montage shows which items left the firm. This is the accidental insider from the inside: the favour that looks harmless from Ross's seat.

- **A (default): add Ross's desk as a step-away after `mistake`, before the flip, and keep the reply board.** It uses the ca15 pattern (`ca15 erb:776-787`, `1040-1047`). Ross's side shows an accident, and the reply board then shows the outside offer, which gives the insider and the outsider one seat each. Why: it closes the "only the kiosk" gap at the USP point and loses nothing.
- B: Ross's desk replaces the reply board. Shorter (about -1 min), but it loses the strongest O2 scene, "one report stopped the replies".
- C: no change.
- Cost (A): Ross sprite (new key, stock six animations; PixelLab, needs a yes). Desk props: printout, USB, badge and box, mostly existing art. Two drop_boxes. About 12 eventMappings and globals, plus 3 montage lines that depend on the pick. Ross ink: about 8 lines, voiced. Two flip lines changed (`erb:806-808`). Room dressing pass. No change to the twin. About +1.5 min, which puts the run at about 18.5 min.
- Trailer: new take of Ross's box. It replaces the kiosk export card (beats 6 and 7, 8.7 s), so case 2 plays in the room.

### PICK 2: put the defence into effect in the room after the lesson (P1)

- **A (default): a print-and-forget beat after the concern form.** A colleague (Ross, if pick 1 lands, or an ambient NPC) prints the client list to the office printer and forgets it there (the `print` habit, schema `:4789`, with forgetChance 1). Later the learner walks past it and chooses: take it to its owner or manager, put it in the shredder or confidential waste (`interactions.js:1613`), or leave it. The outcome shows in the room: the owner's bark, or after a timer Darren finds it and remarks on it with no blame. Why: it is a new situation for the data-handling habit, with walking and finding, and it uses an office-life feature the owner wants grown.
- B: Craig repeats his theory at the water cooler as an overheard exchange (`NPC_NEEDS_SYSTEM.md:631`) and turns to the learner. The choice is to point him to the right person or to add to it. Only the rumour habit is practised. It is cheaper.
- C: A and B both. Three in-room beats (printer, Craig, Niamh). About +2.5 min, which may push past 20 min unless the montage is trimmed.
- D: no change. Niamh stays the only in-room practice.
- Cost (A): a printer prop with a reveal slot, a printout item, eventMappings, 2 timers, and 4 to 6 barks voiced. Added to both erbs. A live proof is needed, because print-and-forget has been proven only in test_needs_sims. B: Craig sprite, an exchange of about 4 lines and 2 choice lines.
- Trailer: a 3 to 4 s shot of the learner lifting the printout from the tray. It replaces the inbox shot (beat 13, `t05c`), which is the trailer's weakest and most kiosk-like look.

### PICK 3: bring the story cast into the room (F4, the "seen, said, true" lesson)

- **A (default): Ross and Craig as NPCs, and Samira seen but not questioned.** Ross is on his desk-clearing routine. Craig sits at the cooler with chatter. Samira has a routine: in early, stepping out to take a phone call by the door, back. She gets no clickable suspicion choice, only "Ask how her week is going", which mirrors the safe card (`erb:547-549`). Why: the debrief's "what people saw of Samira" (`erb:767`) becomes something the learner did see. Keeping her from being clickable for suspicion keeps the framing respectful.
- B: Ross only, whatever pick 1 needs.
- C: no new cast. The cards stay as they are.
- Cost (A): three PixelLab characters (stock six plus seated, cast diversity across ages and ethnicities). That needs the owner's yes on count and cost. Visemes from the talk animations. Needs and routines. About 10 chatter lines voiced, each pool run through a dialogue review first. Reuben stays on a card (Niamh already plays the same request in the room).
- Trailer: a wide office shot with Ross boxing up and Samira on the phone could stand behind v20 and v21 (the definition card, 8.5 s), with the card text kept as an overlay. That answers round 1's "muddled" note with real people.

### PICK 4: one room or two

- **A (default): one room, with Ross's desk and the printer moved into the east half (the binders area, `erb:1347-1357`).** Why: no new room art, and the step-aways stay in sight of the kiosk (the step-away noticing fix, D282).
- B: add an open-plan second room, as ca15 does (`room_tarrowby_open_plan`). It gives space for Samira's stairwell door and a real "walk over" for the printer. It needs a new Quayholt open-plan room, plus dressing, lighting and a POV background.
- Cost (B): room art and dressing, about one session. Lighting, a 400 px chat background, connections in both erbs.
- Trailer: B gives better walking shots. A is enough for tight framing.

### PICK 5: fix the banned phrase in the brief

- **A (default): "a training exercise at Quayholt Insurance, a fictional firm"** at `erb:5`, `453` and `751`, `def:5`, and `mission.json`. Why: plain, accurate, and it keeps the scope note.
- B: "a practice week at Quayholt Insurance, a fictional firm".
- Cost: text only, no TTS (Anjali never says it). Run the routes check, since `brief` is shown in the runner.
- Trailer: none. The phrase is not in the r2 script.

### PICK 6: the trailer now

- **A (default): hold the r2 script (`docs/video/scripts/ca16_trailer_script_r2.md`) until picks 1 to 3 are built, then write r3 around the in-room shots.** Keep the Niamh hook and ending (beats 1 and 14). Ross's box replaces case 2. The printer pickup replaces the inbox. Cases 1 and 3 stay as kiosk cards. Why: as cut, 9 of 15 beats are kiosk or card footage, which shows exactly the gap the owner raised.
- B: ship r2 now (after the TTS re-roll) and re-cut later. It is cheapest now, but it costs two cuts in total.
- C: a small r2b: drop the inbox shot (beat 13, 3.6 s) and give the time to the Niamh room beats. It needs no new game build. One kiosk shot fewer, but still mostly kiosk.
- Cost (A): new takes for Ross's desk, the printer and the cast wide shot. About 3 new VO lines voiced. A new review round (sell, timing, then delta). The v24 and v31 lines are reworded to match the room action. Cost (C): edit only, 1 to 2 lines re-timed.

## Not checked

- No live run. Times and F5 are estimates.
- Whether the step-away runner can hand the learner Ross's items and take them back cleanly for the episode is not confirmed. ca15 gives one item. Five items need a live proof.
- Print-and-forget inside a CA episode (with `kit_quiet` gating) is not proven.
