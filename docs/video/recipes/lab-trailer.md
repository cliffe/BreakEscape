# Recipe: lab trailer (Hacktivity Labs scenarios)

**Labs only.** A lab is a single Break Escape scenario built to teach one Cyber Security topic hands on, listed on Hacktivity Labs (`lab_games`). It has no SAFETYNET story, no ENTROPY, no Agent HaX and usually no VM. For a SAFETYNET mission use `mission-trailer.md`; for a Cyber Aware episode use `course-trailer.md`. `GUIDELINES.md` lists "Courses (lab and teaching use)" as a product line whose identity is not yet designed: this recipe is the first draft of its trailer rules.

Worked example: **lab_physical_pentest** ("Physical Penetration Testing"), scouted on 3 Dec 2026 (`docs/video/scout/lab_physical_pentest_scout.md`). Draft, 3 Dec 2026; nothing recorded yet.

House rules from `README.md` still hold: 30 fps; -14 LUFS, true peak under -1 dBTP; an `.srt` cue for every voiced line, burned in on social cuts; "Break Escape" never on screen; "Play now" at the end; no empty screens; voiced lines only if they are in the ink (or scenario barks) and cached; a frame check of every shot.

## Open choices (owner)

Four questions are still open. Each has a recommended default, and the beat sheets below work whichever way it goes. Change the default only on the owner's answer, and note the answer here.

**OPEN 1: Frame.** Licence to Hack and Games, or a Labs look of its own.

| Slot | A: Licence to Hack and Games | B: Labs look (default) |
|---|---|---|
| Opening | `{"preset": "safetynet-open"}` (keyhole, spy, game title), then a card naming the lab | a title card with the lab's name on the Labs skin; no keyhole, no spy |
| Cards | glitch cards, navy-to-purple gradient (house style) | the Labs card skin from the theme proposal; same 1.5 s length and two short lines |
| Close | `{"preset": "hacktivity-close"}` as it stands (laptop spy, red hex curtain, Labs morphs to Games) | the Hacktivity close without the spy clip, the logo resolving as **Hacktivity Cyber Security Labs** with no morph to Games, "Play now" and the URL. Check whether `EndLogos.tsx` can skip the morph; if not, that is a small component change |
| Before any cut | nothing new | a theme proposal on a review page (title, one content card, the end card, music), as `GUIDELINES.md` asks of a new line |

Recommended: **B**. The lab has no spy, villain or handler, so a spy-noir opening promises a story the lab does not have, and Hacktivity lists it under Labs, which is what the logo already says before the morph. The cost is one theme proposal round; the 20 s teaser (OPEN 2) can be that proposal. If the owner picks A, swap the opening and close presets and keep everything between them.

**OPEN 2: Length.** A full trailer, or a 20 s teaser first.

Recommended: **the 20 s teaser first**, then the full cut. The teaser uses only shots that do not depend on the approach-cell fix (see "Provisional takes now"), so it can be recorded and cut today, it tests the frame and the music on real footage, and under frame B it doubles as the theme proposal. The full cut then follows once the fix is on main. If the owner wants the full cut first, record the provisional takes now and the rest after the fix; the full beat sheet marks which slots wait.

**OPEN 3: Music.** Cold Bond Circuit, Midnight Trigger or Noir.

| Track | BPM | State | Feel |
|---|---|---|---|
| SpyAction "Cold Bond Circuit" | 85.98 | analysed (`tools/video/edits/music/cold_bond_circuit.json`), an m01 alternative, never in a shipped trailer | slow, deliberate; a heist in an office |
| SpyAction "Midnight Trigger" | 114.69 | analysed, an m01 alternative, never in a shipped trailer | quicker, more action |
| Noir, for example "Shadow In E Minor" | not analysed | free (the dropped m01 slideshow used it); the lab's in-game playlist is Noir | the lab's own sound, but Noir is also the Licence to Hack palette |

Recommended: **Cold Bond Circuit**. The lab's action is quiet: following someone through a door, a stick left on the floor, a device behind a PC. A slower track suits that, and at 86 BPM a bar is about 2.8 s, which fits 1.5 s cards and 3 to 4 s shots. It is analysed and no shipped trailer uses it. Under frame A, Noir is the better match to the house sound. Whatever is picked, record it as the lab's row in the music table in `README.md` (one track per product), and move every card onto a lift of that track's analysis (`video-edit` Step 2): the times below are on a 0.5 s draft grid.

**OPEN 4: A Fairbairn beat.** Gareth Fairbairn owns the client firm. His lines are cached but play only in Ruth's debrief.

Recommended: **no Fairbairn beat**. The debrief is off screen by house rule, and his face appears only in the records office set up for it, so any take of him risks showing the debrief and the test's results. The full beat sheet still holds a **stakes slot** for him: if the owner says yes, his line "Forty years I've had this firm" (2.81 s) goes there as a portrait close-up with nothing else of the debrief in frame, and the flex slot is dropped to keep the length. If no, the stakes slot does not exist and its time stays with the rest.

## Purpose

Sell one lab to a learner, a lecturer or a training buyer who knows nothing about it: what you are hired to do, the real techniques you get to try, the people you try them on, and "Play now". A lab trailer sells **the techniques, shown working**, more than a story. Each technique is a real one a tester uses, so name it on a card and show it from start to finish.

For lab_physical_pentest: you are the tester on a signed physical test of a small law firm's office. You get in by being helpful-looking and by using the kit, and every route leans on staff being kind and busy.

What every lab trailer must sell:

1. **The premise and the permission.** Who hired you and what you may do, in one or two lines. Labs teach the legal frame, so "authorised" and "signed" wording is wanted here (the Cyber Aware rule against it does not apply).
2. **Each new technique, named and shown working**, about 3 s or more each.
3. **The people.** Staff who react: a bark, a line, a needs-driven walk.
4. **One human line to end on**, usually a member of staff who explains why the attack works.

## Audience

- Learners on Hacktivity Labs, deciding whether to open the lab.
- Lecturers and trainers choosing labs for a module.
- Social followers (LinkedIn first for teaching content, then Shorts).

Assume no knowledge of SAFETYNET. Assume the viewer may watch with the sound off: every line has a caption, and every card names a technique a non-expert can read.

## Length

| Cut | Length | Use |
|---|---|---|
| Full | 60 s (59.9 to 60.1) | Hacktivity lab page, YouTube, LinkedIn 16:9 |
| Teaser | 20 s (19.5 to 20.5) | LinkedIn 1:1, Shorts, Reels; the theme proposal under frame B |

If a slot has nothing that passes review, cut it and re-pick the music window at the shorter length. Do not pad with walking or a held card.

## Beats

### Full cut (60 s, lab_physical_pentest)

Shot letters are the scout's set pieces (A to I) plus O for the optional password-reuse shot.

| # | Time | Dur | Beat | Shot | Content | Waits for the fix? |
|---|---|---|---|---|---|---|
| 1 | 0.0 | 4.0 | Opening | frame A or B | the lab's title (A: keyhole preset, then the lab card is folded into this slot) | no |
| 2 | 4.0 | 9.5 | Premise and thesis | I | Ruth, portrait view, game bar: R1 "Last time physical entry was off the table. This time they've signed it on." (4.66 s), hard cut, R3 "Three routes in, and every one leans on people being helpful." (4.61 s) | no |
| 3 | 13.5 | 2.5 | Drop | D | the last second of the pick, the cupboard door opens, the dark store room's motion lights strike as the player walks in. On the track's drop. Lockpicking is not new to the game, so it gets no card | no |
| (3a) | 16.0 | 3.0 | Stakes (OPEN 4, only if yes) | Fairbairn | "Forty years I've had this firm" (2.81 s), portrait close-up | n/a |
| 4 | 16.0 | 1.5 | Card | card | `Disguise / Tailgating` | no |
| 5 | 17.5 | 6.5 | Tailgate | A | vest on at the hook (1 s), Len badges the records gate, the player follows him in, "Tailgated" toast, Len L1 "Delivery, is it? Records desk is straight ahead." (3.70 s) as his caption | no |
| 6 | 24.0 | 1.5 | Card | card | `Hardware / Keylogger` | no |
| 7 | 25.5 | 4.0 | Keylogger | C | the device goes behind Chris's PC while she is away, the LED lights; she sits back down, H1 "Right, password again." (3.22 s), and the screen's padlock clears | no |
| 8 | 29.5 | 1.5 | Card | card | `Rogue / USB Drop` | yes |
| 9 | 31.0 | 5.5 | USB drop | B | the stick lands mid-floor, Sofia picks it up, S2 "Ooh, someone's lost a USB stick. I'll just plug it in and see whose it is." (4.78 s), Remote Session lands in the tray | yes (partly: see below) |
| 10 | 36.5 | 1.5 | Card | card | `RFID / Cloning` | no |
| 11 | 38.0 | 3.5 | Dwell clone | E | the player stands close to Len while he talks, the dwell bar fills, the cloned card lands in the tray | no |
| 12 | 41.5 | 1.5 | Flex card | card | `Staff Have / Needs` (G) or `Password / Reuse` (O) | depends on the pick |
| 13 | 43.0 | 3.5 | Flex shot | G or O | G: the snack machine socket goes off, Melanie and Chris walk to the kitchen, two empty desks. O: Melanie's saved finance password signs her in to Windows at the hot desk, password field masked | G yes; O no (waits for PEN01) |
| 14 | 46.5 | 5.5 | End line | NPC take | Melanie Pierce P2 "One slip and they bring in firms to prod at us. We're not daft, we're busy." (5.14 s), portrait view, game bar | no |
| 15 | 52.0 | 8.0 | Close | frame A or B | "Play now", the Hacktivity logo and URL | no |

Total 60.0 s. Story order: the hire and the thesis, the way in (lights, then the door behind Len), three techniques that use people, then the defender's view. The end line is the lab's lesson in a staff member's own words, which is why it closes rather than a Ruth line.

**Flex slot (12 and 13).** Use G if the approach-cell fix is on main and the kitchen trip reads in 3.5 s. Otherwise use O, but only if it reads well: a viewer must see one password open a second door in one shot. If neither works, cut both rows and re-pick a 55 s music window.

**If OPEN 4 is yes**, insert 3a at 16.0, shift rows 4 to 11 by 3.0 s, and drop the flex slot (it frees 5.0 s; the end line takes the other 2.0 s as a longer hold before the close).

**If the fix is late**, rows 8, 9 and the G option wait. Cut 8 and 9 (7.0 s), give the flex slot to O if it reads well, and cut to 53 s on a re-picked window, or hold the full cut until the fix lands.

### Teaser (20 s, fix-free)

| # | Time | Dur | Beat | Shot | Content |
|---|---|---|---|---|---|
| 1 | 0.0 | 1.5 | Title | card | the lab's name (no Veo clip at this length) |
| 2 | 1.5 | 5.0 | Hook | I | Ruth R3 "Three routes in, and every one leans on people being helpful." (4.61 s), captioned |
| 3 | 6.5 | 2.0 | Drop | D | the cupboard opens, the lights strike |
| 4 | 8.5 | 1.5 | Card | card | `Disguise / Tailgating` |
| 5 | 10.0 | 4.5 | Tailgate | A | follow Len through the gate, L1 (3.70 s) captioned |
| 6 | 14.5 | 2.0 | Keylogger | C | the padlock clears on Chris's screen (no card; the image carries it) |
| 7 | 16.5 | 3.5 | Close | short close | "Play now", the logo; the `logo_end` card kind, checked in a stills render first (not tested at this length) |

A hook must land in the first 2 s: in 9:16 the title card is short and Ruth's line starts at 1.5 s.

## Cards

- Pixel font only (Press Start 2P), two short lines, about 12 characters a line, 1.5 s each.
- **A new technique earns a card, and the card names it** (user, 22 Nov): `Disguise / Tailgating`, `Hardware / Keylogger`, `Rogue / USB Drop`, `RFID / Cloning`, `Password / Reuse`, `Staff Have / Needs`. The footage straight after a card shows that technique working.
- A technique the earlier games already sold (lockpicking, PIN pads, key locks) gets no card of its own.
- Lab name card: `Physical / Pen Testing`.
- Joins to and from cards are glitch under frame A. Under frame B, the theme proposal picks the join (glitch, pixel dissolve or a plain cut); every other join is a hard cut.
- No "Mission N" card, no `Real / Hacking` card: the whole lab is the hands-on part and it has no VM. A lab that does have a VM keeps the real-hacking slot from `mission-trailer.md`.

## Music

One track per product, from the game's own tracks (`public/break_escape/assets/music/`). The choice is OPEN 3 above. Duck 10 dB under dialogue. Cards and the drop sit on the track's lifts. The teaser uses the same track as the full cut, in a window that opens on a lift.

## Voice

- **No narrator by default.** The cast carry the voice: Ruth sets up the premise, staff react, Melanie ends. All the lines in the beat sheets are in the ink or the scenario barks and were tested cached (200) on 3 Dec, so nothing needs new TTS.
- Ruth is a colleague, not a handler. She speaks the premise in portrait view with the game's own bar.
- Barks (L1, H1, S2) show as a bottom caption or a world bubble in the game. In 16:9 keep the game's own caption and add no second layer; in 9:16 and 1:1 burn a caption in where the game's caption is cropped out.
- **If a narrated cut is ever wanted**, the narrator sells over gameplay footage, never over bullet slides or text cards. It needs a script document and review rounds before voicing (`video-edit`, "Narration"), and its lines go through the TTS rules in force.
- If the best line on a beat is weak, a new in-game line can be written for it, in the ink where it plays naturally, with the dialogue review and the owner's yes before voicing (`mission-trailer.md`, "Write a better line").
- Spare lines, all cached: R2 "That a stranger could reach the records area and nobody stops them." (3.89 s), R5 "Arms full, friendly nod, nothing to see. Polite beats any lock going." (5.78 s, sets up the tailgate as a sequence if the full cut has room), L3 "Me and this old badge on my belt, we've done that door a thousand times." (5.26 s, before the clone), S5 "So now I say yes to everything..." (4.78 s, alternative end line), D1 "Deliveries sign in at the hatch, strictly, but you look the part." (4.30 s).

## Aspects

- Render **16:9 first**, then **9:16** and **1:1** after the owner has seen the 16:9. The teaser renders 9:16 first.
- **Whole-number pixel scale only.** In 9:16 that means zoom 0.5625, 1.125 or 1.6875; 16:9 and 1:1 use whole zooms. `lint-edit` warns on anything else; set `scaleOk` only after a frame check. No slow push-ins: cut to a closer framing instead.
- Less zoom on portrait (NPC chat) shots than on map shots, so the portrait and the bar sit whole in the frame.
- Minigames show the whole panel with a margin, at 1x.
- In 9:16 keep faces, panels and the cupboard door clear of the top 14% and bottom 20%.
- `.srt` always; captions burned in on 9:16 and 1:1.

## Spoiler rules

Show techniques, hide answers. For lab_physical_pentest:

**Never on screen**, even for three frames:

- the captures tablet (Harvested Credentials) and any screen with a typed or listed password: the hot desk and staff PC sign-in fields, the Wi-Fi key page, Melanie's "Saved logins" file;
- the deeds sign-out card (it carries the safe PIN), the archive safe's PIN pad with dust on it (worn keys hint the digits), and the records door keypad during the shoulder-surf;
- Ruth's debrief, Fairbairn in the debrief, the final score screen and the credits.

**The Wi-Fi panel is out** (owner): no shot of the `lab_wifi_panel` item or the Wi-Fi panel. The drop box in the comms cupboard and the open-network beats may be shown.

**Password reuse (shot O, optional).** It may show that Melanie's saved finance password also signs her in to Windows at the hot desk: the sign-in succeeding, her name and her desktop are fine. The password itself is masked or pixelated, and the saved-logins file is never readable in frame. Include it only if it reads well at trailer speed.

**Fine to show:** Ruth's briefing, the kit table, the rules of engagement board (rules, not answers), the vest going on, the tailgate, the USB drop and the Remote Session label, the keylogger plant and the padlock clearing, lockpicking, the motion lights, the dwell clone, staff barks and needs walks, the drop box's LED.

**Names.** Ledgerwell Ltd, Tarnside Assurance and the whole cast are fictional. Never use a real company.

**Player avatar.** Never `cliffe_schreuders`. Every take sets `BE_SPRITE` to a stock character (the scout used `female_office_worker_v2`) and restores the owner's own pick afterwards. The vest swaps the sprite to `courier_hivis` while it is worn; that is expected.

## Provisional takes now

These five shots do not depend on the approach-cell fix (`fix/approach-cell-reachable`). Record them now. Entry states are from the scout and are "expected, not played" until the dry run. Before recording, re-check the scenario hash against the scout's (PEN01 is still changing the lab), start a keyless server, make a fresh game with `BE_SPRITE` set, and use the helpers in `tools/video/takes/lab_physical_pentest/_labpp.mjs` (`labStart`, `takeKit`, `toOpenPlan`, `declineTutorial`). Close each browser before the next game.

| Shot | Take | Entry state | Marks |
|---|---|---|---|
| I Briefing hook | new | fresh game, no flags (start room `briefing_room`). Ruth's briefing opens at load. R1 is the second line of her opening; R3 follows the hub choice "So what am I actually proving?" (once only); R5 is in the routes sub-hub (tailgate). Decline the tutorial (`#tutorial-no`, it can arrive seconds late) so it does not cover the portrait | `line-start` and `line-end` for R1, R2, R3 (and R5 as a spare); the hub choice click; the briefing closing |
| A Tailgate behind Len | `t15_disguise_tailgate` (24 Nov, 11.5 s); reuse only if the vest and gate are unchanged on the dry run, else re-record | fresh game, `labStart` (closes the briefing, reads the rules board, so Ruth does not nudge over the shot); wear the vest at the hook in `briefing_room`; walk to `open_plan` and wait for Len to badge `door_secure_area`. His loop is 17 to 19 s and can fail under load: throttle and retry | vest confirm; sprite turns to courier; Len's badge beep; gate open; player through; "Tailgated" toast; L1 `line-start` and `line-end` |
| C Keylogger and padlock | new | `--start-room open_plan --give kit_deviceA`; wait for Chris (Hampshire) to leave for coffee (20 to 60 s on the clock); plant on `staff_pc` while she is away; wait for her to come back and sign in. The H1 bark path is not proven yet: check it fires and plays | plant; LED on; Chris back at the desk; H1 `line-start` and `line-end`; padlock clear. The captures tablet stays closed |
| D Stationery cupboard lockpick and motion lights | new | `--start-room hall`; the picks are in the starting inventory (`kit_lockpick`), so no `--give`. The store room is the hall's north exit, shared with P3: confirm the door sprite (`door_store_room`) on the dry run. The store room is a motion room and starts dark | walk to the door; pick start; pick open; door open; room entry; lights strike |
| E Dwell badge clone on Len | new | `--start-room open_plan --give kit_cloner`; talk to Len when he is free on his loop; first choice, then "Busy shift?" (L3, sets `looked`), then "Stand close and chat again while the cloner reads his badge" | L3 `line-start` and `line-end`; clone choice; dwell bar start and full; cloned card in the tray; L4 if it plays |

Also fix-free but not in the beat sheets: walking shots (H) in `open_plan` with five staff and in `reception` with Dev and Kieran, for spares and the 9:16 framing check. Never walk into an NPC.

### Shots that wait

| Shot | Waits for | Why |
|---|---|---|
| B USB drop (Sofia S1, S2, Remote Session) | the approach-cell fix | an item near a wall is ignored; mid-floor drops worked on 24 Nov, but `t10` predates several lab changes, so re-record after the fix rather than reuse it |
| G Snack socket, Melanie and Chris to the kitchen (H2) | the fix | approaches to wall-set objects |
| F Kieran's printer and the wedged post-room door (K1, K2) | the fix | the wedge visit is unreachable until it lands |
| QR card and charging cable lures (S3, S4) | the fix | both are placed by walls |
| O Password reuse at the hot desk | PEN01's saved-login change | the change is still landing; record once it is on main and the sheet and PLAYTEST agree |

## Stage skills, in order

1. `video-scout`: done for lab_physical_pentest. For another lab, scout first and fill this recipe's beat sheet from it.
2. Under frame B, the theme proposal (review page: title, one card, the end card, music) before any cut.
3. `video-takes`: the provisional takes now, the rest after the fix. Sonnet records; each take gets the checks and the marks above.
4. `video-edit`: selects checked against frames (orchestrator), edit list, lint `--final`, 16:9 then 9:16 and 1:1.
5. `video-stills` in parallel, if a stills pack is wanted for the lab page.
6. `video-review`: one page, same link every round, a form that saves.

## Review questions (put these on the review page)

1. Verdict: ship, revise or rethink?
2. Frame: does the Labs look (or Licence to Hack framing) suit the lab?
3. In the first 5 s, is it clear who you are and that the test is authorised?
4. Does each technique read on its own, from card to result? Which is too short?
5. Ruth's hook: R1 and R3, or R3 alone?
6. The end line: Melanie's "We're not daft, we're busy", or a spare?
7. The flex slot: staff needs, password reuse, or cut?
8. Music: right track for a lab, and does it leave room for the lines?
9. Is any password, PIN, captured credential or debrief visible anywhere, even for a frame?
10. Teaser: does it stop the scroll in 2 s, and does it work with the sound off?
11. The end card: "Play now", the logo and the URL, right?
