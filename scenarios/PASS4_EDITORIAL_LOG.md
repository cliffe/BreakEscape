# Pass 4 — editorial log (m02–m08)

Started 2026-10-02. Brief: `docs/agents/PASS4_BRIEF.md`. Method: `AGENTS.md`.

User decisions for this pass (2026-10-02):
- Full `scenario-design-review` of each mission, fixed iteratively, then a full `npc-dialog-review` and script-editor rewrite of every ink file, with the humanizer rules applied.
- m01 is the example and isn't edited. m02 goes through the full process.
- A voice bible joins the universe bible (`story_design/universe_bible/04_characters/voice_bible.md`).
- Ideas beyond a mission's scope go in `docs/IDEAS_BACKLOG.md` for the user to consider.
- U2: fix Val's catch in m02 (user's suggestion: Val outside the security room, with that door locked for picking).
- U3: fix "You:" lines in phone chats.
- m02–m08 audio is generated after this pass; m01 audio now.

## Carried forward from pass 3

- **Audio.** m01: run on 2026-10-02 hit the Gemini daily limit after 1 new file; 1 line still to generate (`scripts/tts_batch.sh m01_first_contact` after the quota resets). m02–m08: after this pass.
- **Lab sheets and SecGen** are committed (HacktivityLabSheets 38f5d96, SecGen e5a3eba19) but not pushed, so the new field-guide URLs 404 until published.
- Minor notes from pass-3 playtests, for the design reviews to confirm or close: m08 "I'll need access." persists until a reload; m08 `mission_complete` on the backstop path; Netherton's resumed check shows choices without the question; a stale bark after reading.

## Decisions taken by the orchestrator

- **U3 done (engine, user-approved).** Phone chat renders `You:`/`Player:` lines and `#speaker:player` lines as player bubbles, stores them as type `player` (read), and fixes older saves on load. Node 127/127, Rails 474/0, reopencheck 0, browser check m05 Patricia with reload (`tools/playtest/u3-m05-1361-*.png`).
- **m03 design review → fixes.** All 22 fixes mission-local; fix 4 done in m03 only (debrief says the search team recovered the drive); the recruited-Victoria promise softened to an open thread (backlog: bring her back later).
- **m06 → fixes 1–17 approved**, fix 1 (a real follow-the-money puzzle) the priority; briefing cut towards m01's length.
- **m08 → fixes approved** incl. fix 1 (clone Netherton's card, lift a print in the finale) and fix 2 (hold the keycard until the three interviews; the badge printer stays the earned early route), because otherwise a player can skip the investigation entirely.
- **m04 → fixes approved.** Operatives get a probed hostility/LOS path and a real stealth option; the fingerprint security point is spoken; the debrief's unfollowed threads (Task Force Null, Voltage's interrogation, Calder Wharf) are softened to open threads in m04. Note for m05's dialogue writer: one line in m05's briefing could pick up Voltage's interrogation if it fits.
- **Style guide and voice bible written** (`story_design/universe_bible/09_scenario_design/dialogue_style.md`, `04_characters/voice_bible.md`; pointers in README_ink_best_practices.md, the universe bible README and five character files). Voice drift adopted: HaX's in-game voice (not the canon file's axolotl catchphrases), pronoun "she", 🦎 optional for good-news texts; Nightshade's job title from m02 ("cryptographic-hardware analyst") with m02's cheerful voice as the base; the Architect as voiced in m07.
- **m08 canon fixes (to the m08 fixer):** Nightshade's "same cohort fifteen years ago" contradicts m01's new agent, so m08 changes; Netherton's "eleven years" becomes canon's ~five.
- **Tooling done:** `scripts/ink_runtime_check/dialoguelint.mjs` (lengths, You: echoes, AI tells, US spelling, "Cyber Security"); six validator false positives fixed in `scripts/validate_scenario.rb` (no new INVALID in any mission; one new true warning: m07 has two routes to `cable_vault`, mark one `puzzle_graph_optional` if intended). Node 147/147. Lint baseline (line-len errors): m01 8, m02 155, m03 26, m04 10, m05 31, m06 6, m07 109, m08 88; You: echoes m03 77, m05 79.
- **U2 / m02.** The review found the deeper cause: any player holding a key gets "Switch to Lockpicking", which skips the catch check (`unlock-system.js:175-187`, `lockpicking-game-phaser.js:406`), and Bernie always hands over the IT key. Taken: engine fix A (run the same check on "Switch to Lockpicking"), as part of the approved U2 fix; option B (Bernie opens the door instead of giving the key) would lose a story beat. Val moves to the corridor outside a key-locked security office (your suggestion), with talk / blind-spot pick / KO routes. All m02 fixes approved; the player now deduces the insider rather than HaX naming him.
- **m03 fixes done** (verified: only m03 files changed; validator 0 errors; reopencheck 0). The post-clone phone call is replaced by a short narrated day→night cutscene (hidden NPC `night_transition`) followed by HaX's text, since a person-chat shouldn't open while a phone chat is closing. ~39 spoken lines added, 17 changed, 9 removed. In-game text no longer hard-codes the subnet (P2 mostly closed; SecGen's nc_message still names 192.168.100.0/24).
- **m06 fixes done.** Follow-the-money puzzle: the fund document sits in a PIN-locked Custody Console in the data centre; the player matches three ENTROPY deposits through the mixer (1.5% fee, 6-hour hold) to cold slot 4471, with one decoy per deposit and graded nudges from Priya and HaX. Spoilers removed elsewhere. A turned Irina tells the slot and Satoshi's safe code (spoken, not an item, so a KO can't drop the answer). Briefing cut 342→113 lines. Fingerprint use skipped (would be forced). ~95 spoken lines added/changed.
- **m04 fixes done.** Relay challenges you on entering Hall 2 (probed in a browser). Stealth is delivered through the cloner: keep Relay talking and clone her card, then slip past while she patrols; no fight is mandatory anywhere. The 61°C turn arrives as HaX texts; the night foreman beat on the hydrogen alarm. Second print (Voltage on the bypass) at easy. Debrief gains "what failed" and "big picture" sections. ~67 ink lines and 14 HaX texts.
- **m07 round 2 done.** HaX says "Let it hurt afterwards, not during." in her first call, so the Architect's echo is earned; Mercer acknowledges the abort; Park pointer on HaX's hub; credits match each stance; Elena "below freezing". Canon: Marcus Tesseract (institute founder) becomes Adrian's younger brother. Engine cause confirmed: keys never apply `onPickup` (`inventory.js` addKeyToInventory); m07 works round it.
- **U2 engine fix A done.** New `public/break_escape/js/systems/lockpick-catch.js` shares one watcher check between the direct pick path and "Switch to Lockpicking" (`unlock-system.js`, `minigame-starters.js`, `tool-manager.js`). Node 147/147, Rails 474/0; browser: m06 turnstile and m03 night guard catch once via the switch, pick opens with the guard's back turned, m03 grace/strike behaviour unchanged, m02 key path unchanged.
- **m04 re-review 1:** another round. The quiet route is closed by four of Relay's five first choices (so a fight is still effectively mandatory); the 61°C turn reads as a toast. Taken: a last sticky clone choice before she turns, and the 61°C beat as a short HaX phone conversation.
- **m03 round 2 done.** Telling the guard you're SAFETYNET or bribing him now really lets the pick go ahead, and costs the Perfect Stealth award (his promise was otherwise a lie). The night scene shows the player's own portrait with no background. All-flags texts wait for the revelation call to finish.
- **m02 fixes done (incl. U2).** Val guards a key-locked security office from the corridor (talk / blind-spot pick / KO + her key); `cover_restored` now means someone vouched, so the COVER BURNED outcomes are reachable. Ghost's offer comes on first console use and adds a fourth restore source, "Ghost's Keys". The player names the insider (HaX only nudges). An unnamed Reeves becomes a walk-out ambush that always leads into the debrief (was a fight racing the debrief). Each patient and Raval have their own KO handling. ~54 new / 27 changed spoken lines.
- **Calibration mission for the dialogue pass is m07** (first through design), not m02 as first planned; the user sees DIALOGUE_SAMPLES.md before the rest roll out.
- **User approved the m07 dialogue sample for all missions.** m07's script-editor review: "revise (light)" (three over-cuts: debrief casualty figures, a VM hint's scan guidance, an Elena antecedent); the lessons went into the writer brief for the rest.
- **Engine bugs from playtests, being fixed (needed to finish approved work):** container catches never fire and catches leak to NPCs in other rooms (both in this pass's U2 fix); keys never apply `onPickup`; the Mission Brief popup can displace the opening briefing; the tutorial prompt returns after a decline.
- **m04 combat:** damage cut (Cipher 4, Relay 5, Static 4, Voltage 12); a steady player survives all three fights (100→30) without healing, a slower one wouldn't. A heal item and a room leash need the engine (backlog).
- **Engine fixes done (uncommitted):** catches use the right room for containers and only the watching NPC reacts (`lockpick-catch.js`, `npc-manager.js`); keys and other inventory items apply `onPickup` (`inventory.js` `applyPickupAction`); the Mission Brief waits for the opening briefing (`helpers.js`); the tutorial decline is saved in the game's globals (`engine_tutorial_declined`); a scripted phone call no longer wipes the thread (`phone-chat-minigame.js`); waypoint patrols aren't cut short by the re-target timer (`npc-behavior.js`). Node 161/162 (the one failure is the tagdiff-vs-HEAD test, expected until the mission ink is committed), Rails 474/0, reopencheck 0; browser-checked in m02, m03, m04, m07.
- **Phone narration (engine, small):** `Narrator:` lines in phone chats showed as the contact's bubble with a literal prefix (m02, m05, m07 inks). Taken: render them as narration in phone chat, as person-chat already does (finishes the U3 work).
- **m05: no influence feedback tags** (orchestrator decision). In a whodunnit a "+ Influence" popup could hint at who's telling the truth.
- **Person-chat reopen (engine, small):** a conversation reopened in the same session showed a blank box with only buttons (m03, m06, m08). Taken: when reopening prints nothing, re-show the NPC's last line; does nothing where the ink already prints a re-entry line. This is the "Person-chat resume" backlog item, done because it recurred in three missions.
- **m08 fixes done.** The player clones Netherton's card (he refuses to hand it over; EM4100, clone rule followed) and lifts Nightshade's print off the USB stick (first print on a carried item; unproven, playtest step 8; fallback: the locker). "I'll need access." says "Not yet" and names unseen suspects until all three interviews are done; the badge printer stays the early route. New required task `get_suite_code`. Canon: Nightshade has fifteen years' service and taught the player's intake; Netherton has run field operations for five years. ~44 spoken lines.
- **m07 fixes done.** Debrief now waits for "Bring me in." (8-min fallback); Threat Desk Summary in start kit; `elena_met`; the Architect's "I merely publish the schedule" as a signed line on the decode (no TTS cost); Tesseract plant: the Architect echoes a line HaX teaches ("Let it hurt afterwards, not during"), and HaX recognises it as from "somebody who taught a lot of us" (no name). Canon updated in the_architect.md, the HaX file and the voice bible. ~13 new spoken lines, 7 changed.
- **Validator gaps (tooling)** from the reviews (m06 fixes 19–20 and others) will be fixed together by one agent once all reviews are in.
- **U3 follow-ups (engine, small; taken because the writers need the convention settled).** Strip the contact's own name prefix from phone bubbles/barks/preview/TTS; stop handleChoice losing lines when the phone closes mid-typeout; barks skip a leading player line. Done: node 135/135, Rails 474/0, reopencheck 0, browser check with reload (`tools/playtest/u3b-m05-1361-*.png`). Also a guard so a typeout still running can't write into another contact's thread. Not done: the no-Phaser fallback phone UI in npc-barks.js.

## Commits

User decision 2026-10-02: commit each mission as it completes.
- 44e3c383 engine pass 4 (phone player/narrator lines, lockpick catches, onPickup, brief/briefing order, tutorial decline, patrols)
- 9256ab10 universe bible (voice bible, dialogue style guide, canon)
- a6ba802c m07
- e7cfc940 m04
- 715a4462 m06
- 82c45519 tooling (tagdiff, dialoguelint, validator recurring-bug checks, inkcheck)
- 3d95bfc9 m03
- 8770ace6 docs and skills (validate-scenario, scenario-design-review, playtest-scenario; npc-dialog-review left uncommitted because it holds the user's own edits)

## Items for the user

**User answers, 2026-10-02 (end of pass):** P8 deleted (84e02028); P9 SecGen description made neutral (committed in SecGen, not pushed); P11 deferred — new sprites and assets are a later step; P12 skill line corrected to match the engine and the skill committed (98c34c92).

**User answers, 2026-10-02:** P1 keep the mole hints as subtle foreshadowing; P3 make m05 a real whodunnit (sent to the m05 fixer); P6 keep the Tesseract lead and pay it off in m07, updating the bible (sent to the m07 fixer); P5 make the SSH sheet example neutral (Sonnet agent; not committed); P4 don't push HacktivityLabSheets or SecGen yet.

- **P1. m03: Nightshade's "one day it'll be our badge somebody clones"** (`m03_opening_briefing.ink:175`). Reads as a hint at the m08 mole; m03's own notes say "no m08 hint". A quiet early hint is good thriller craft, so this is a canon call. Left as it is until you decide.
- **P1 also covers m05:** Nightshade's "catching a mole" line raises the same question (how much m08 foreshadowing do earlier missions get).
- **P3. m05: whodunnit or "prove it and decide"?** The briefing promises a whodunnit, but the flyer, the to-do list ("Get a keycard for Torres' office", erb:251) and Patricia's menu point at Torres from the start, and naming always produces Torres (pass 3 accepted this as F11). Options: (a) rewrite the briefing honestly as "prove it's him, then decide what to do with him" (cheap; review recommends); (b) make it a real whodunnit: remove the early pointers, give one or two existing staff a plausible motive and some misleading evidence, and make naming depend on evidence (more fun, more work, more spoken lines). On hold; the fixer leaves room for either.
- **P4. Push HacktivityLabSheets** (38f5d96, "ahead 1"). m07's NFS guide link `nfs-and-netcat-leaks` 404s until it's published; the same goes for the other two new sheets.
- **P5. `ssh-access-and-bruteforce` lab sheet** uses m02's hospital and `192.168.100.50` as its example, which is also m07's own Kali address in the standalone setup. Proposal: make the example host mission-neutral (HacktivityLabSheets edit).
- **P6. m06: the Tesseract lead** (m06 review fix 18). m06 names the Architect as "Dr. Adrian Tesseract, ex-SAFETYNET, HaX's teacher" (season plan `quick_reference.md:83,:120`; PASS2 sign-off), but the bible says "identity unknown, even cell leaders don't know" (`the_architect.md:6,:444`), and m07/m08 never pick it up. Options: (a) update the bible and plant one follow-up line in m07 or m08; (b) soften m06's file to an unnamed ex-SAFETYNET strategist so nothing dangles.
- **P1 update:** m08's fixer now has the player clone Netherton's card, which pays off Nightshade's m03 "our badge somebody clones" line. That argues for keeping the m03/m05 lines as deliberate foreshadowing.
- **P8. m03 `lab_sheet/` drafts** (FIELD_GUIDES_README.md and two SAFETYNET_FIELD_GUIDE_*.md). Stale drafts that nothing links to; the published sheets live in HacktivityLabSheets. The fixer's attempt to delete them was blocked by the permission system, so they're left for you: delete or keep?
- **P7. SecGen items needing a real build:** m04 ProFTPD module path (m04 fix 24); m08 flag order. No VM builds in this pass.
- **P9. SecGen m05 description names Torres as the insider** (`SecGen scenarios/break_escape/safetynet/m05_insider_trading.xml:12`). A spoiler for the new whodunnit if Hacktivity shows the description to players. Proposal: reword to "an insider at the lab" (one-line SecGen edit).
- **P10. Reload respawns the player in the start room** (engine + server; M). `window.currentRoom` is never assigned, so the room isn't synced, and `sync_state` returns 403 if the room isn't unlocked (`games_controller.rb:639-649`). A proper fix needs a non-fatal room check on the server and a restore-into-room path on the client. Not done; in the backlog.
- **P11. Torres (m05) and Cipher (m08, the red herring) share `male_nerd_v2`.** Every other existing male sheet clashes worse in m05. Options: a bespoke Torres (PixelLab, one character), or recast Cipher in m08. Left as is for now.
- **P12. npc-dialog-review skill:** your uncommitted §2a-ter says `#speaker:` keys resolve to NPCs "by prefix"; the engine doesn't (`determineSpeaker`, person-chat-minigame.js ~679-715, ignores two-part tags other than player/npc). The pass-4 §2i documents the real behaviour. Please reconcile, then commit that skill.
- **P2. m03 subnet / ".50" host** may not match how SecGen builds the VM (from reading the SecGen file; no VM build). The fixer makes the text build-agnostic where it can; a real Hacktivity build would settle it.

## Mission status

| Mission | Design | Dialogue | Status |
|---|---|---|---|
| m02 | 3 rounds, confirmed | writer, script edit, playtest round; pre-commit check 6/6 | **done, committed 4f7b8763** |
| m03 | 2 rounds, confirmed | writer, script edit, 2 playtest rounds; final 8/9 + fixes | **done, committed 3d95bfc9** |
| m04 | 2 rounds, confirmed | writer, script edit, playtest round; final confirmation 7/7 | **done, committed e7cfc940** |
| m05 | 3 rounds, confirmed | writer, script edit, playtest round; pre-commit check 6/6 | **done, committed a5556cd7** |
| m06 | 2 rounds, confirmed | writer, script edit, playtest round; final confirmation 6/7 + re-entry fix | **done, committed 715a4462** |
| m07 | 3 rounds, confirmed | writer, script edit, 2 playtest rounds; final confirmation 16/16 | **done, committed a6ba802c** |
| m08 | 2 rounds, confirmed | writer, script edit, playtest round; final confirmation 8/9 (dashes in item text → engine) | **done, committed f3cf165f** |

## Server room floor is one even tile (eh/server-floor), all missions
- Art, for approval: the pale disc painted into the purple floor of `tiles/rooms/room6.png` is gone; it read as a lighting fault with a hard edge. The floor now matches its own darker outer tiles. Walls, frame and size are unchanged.
- Shows in every `room_servers` (m01's server room, the crypto labs, the VM lab, test scenarios) and in sis02's battery halls, which had two discs. The m01 and sis02 chat backgrounds are separate pictures and were not touched.

## Shared wall shows beside a room not yet entered (eh/shared-column), all missions

Two side-by-side rooms share a wall column that only the west room paints. While the west room was loaded ahead but not entered, the column was a black strip beside the player's room, and a sloped doorway between them could lose its wall pieces. The sleeping room now goes on drawing that one column, in the rows an entered room to its east shares, so the wall looks the same before and after the door opens. Nothing else of the sleeping room shows or acts. No scenario edits.

## CA Niamh ca16/ca19 reconcile (fix/ca-niamh-reconcile)

- Niamh's ca19 step-away bark and notes prop now say a scheduled laptop rebuild, not an incident (kit source `quayholt_insurance.json`, regenerated with `apply_training_room.py --kit`). Shared `niamh_doherty_ambient.ink` untouched.
- Verified, no edit: `kit_ca16_*` is never declared in ca00, ca03, ca08 or ca19, so the shared ink's ca16 sign-in guard cannot fire there. The four `kit_ca19_restart_choice` values (monday/now/tonight/silent) are unchanged.
- ca19 flipHaul gained a fallback outcome row for restart_choice '' or 'asked'; `test/js/ca19-flip-haul-restart.test.mjs` asserts one outcome row per value.

## Lock panels refuse to start in a fight (bl1/lock-fight), all missions

- Owner approved 23 Dec. A lock minigame does not start with a hostile in attack range, or within 4 s of a hit from one who is still up: "Not with someone on you. Get clear first." Held cards, Bluetooth and the fingerprint reader are unchanged, as are open panels and hostile damage and timings.
- Exception: m10's core door has `combatOpen: true`, because its PIN panel is the player's cover from the gallery reinforcements.
- New opt-out field `combatOpen` (schema, validator, scenario design README). Demo: `test_lock_fight`.

## A dark room no longer flashes fully lit as its door opens (eh/wake-flash), all missions

The light map redraws at most every 33 ms, so a room that came into view between two redraws could show with no darkness for a frame. It now redraws at once when a room wakes or is first built. No scenario edits. Rooms just outside the view are drawn too (eh/edge-strip), so a dark room scrolling in no longer shows a thin lit strip at the screen edge.

## ca16 R5 C16 fix set (fix/ca-r5-c16)
- Logged, not built (d-6): the defend twin shows Samira only in the debrief. The twin has no world beat (no Ross desk, no cooler), so adding her in the world is not cheap.
- Engine backlog, not fixed: kiosk description toast stays pinned after close; sort Result tab never shown; reply-board modal taller than 1000px; black camera band; two ending cards with no credits (owner question pending).

## Small-screen fixes (all missions)

- Person chat, short landscape (844x390): the "More below" strip now sits under the caption column, and Skip stays on screen while a long line scrolls.
- Pretext card, small screens: shows "More below" while the card runs under the fold.
- Tide bar (missions that have one): toasts keep off the open tide card, and start below the "+N" change chip while it shows under a horizontal bar, or left of it beside the upright bar.
- Phone held sideways: the caption naming a nearby or tapped thing is a column at the left, clear of the player.
- Terminal-look phone, ringer call: a greeting the call says is no longer kept a second time as an unread copy, so the badge clears after the call is heard.
- A second call over a person chat: the call-waiting card keeps off the speaker when another clear spot exists. Phone held sideways: the objectives pill stops short of the ringing card and gets its width back afterwards.
- Phone held sideways: a caption too long for the left column takes the full width instead of being hidden.

## Painted walls stop at the corners (eh/m09-slats), m09 and m10
- Art, for approval: the walnut slats in Sorensen's office (m09), the green lower wall and yellow line in the m10 security post and tunnel, and the yellow line in the m10 hall were painted straight over the slanted corner lines, so the back wall looked flat where it meets the side walls. They now stop at those lines. Only those corner pixels changed; the generator scripts were fixed and the five pictures rebuilt.
- All 159 room pictures were looked at. Left alone: the chain-link mesh in m09's cage and salvage room and m10's forward chamber (it stands in front of the wall), and m10's rough rock wall. Chat backgrounds are separate pictures and were not touched.

## Small-screen apps and fights (fix/small-screen-apps-fights), all missions

- Mail: the window's X stays above the composer, and can be pressed, at every screen size; the composer's title is a fixed band beside it.
- Activity logs with no `flaggedNote`: after a right flag, a second line names the row ("Row flagged: ...").
- Info line: a door's sign (the room name) is hidden while a fight is on.
- Combat: a punch at air with a standing hostile in sight but out of reach shows "Too far away", at most once every 4 s. No timing or damage change.
- Containers: a bag type (bag, briefcase, suitcase, handbag, backpack) never opens in the computer frame for a word in its name or sprite; a sign-in lock is unchanged. This affects Wrona's tablet case and Menon's laptop bag in eh_lodge.

## Play companion slice 4 (feat/play-companion-drive)
- Engine, for approval: `core/player.js` gains a read-only getter, `getPlayerPathRequestId()`. The test bridge uses it to show that a pending walk was dropped. No behaviour change.
- Test bridge, for approval: its synthetic input can be put on hold, so nothing more is sent once the player takes the game back. The hold is off on a fresh page, so existing proofs run as before. The bridge does not load in production.

## sis03 engine: E1 warranty checklist and E3 radio fill (sis/sis03-engine)
- E1: warranty rows take optional `verdictVar` (the verdict is written to that global on submit), `feedback: {compliant, arguable, breached}` (shown under the row after submit, restored from the verdict globals after a reload) and `hintOnRequest: true` (hint behind a "Hint" button). Without them the checklist behaves as before. Validator: `check_warranty_checklists` errors on an undeclared or shared `verdictVar` and on an unknown `feedback` key, and warns on `feedback` without `verdictVar`.
- E1 addition: optional checklist-level `feedbackGateVar` holds row feedback until the checklist is submitted and that global is true, with a pending line (`feedbackPendingText`, neutral default); reopening shows it. The validator errors on an undeclared gate and warns if nothing sets it or no row has feedback.
- E3: coverage decision form radios are square, 2px border, filled when picked, with a keyboard focus outline. CSS only. The form is shared with social deduction cases, so the PR notifies EH1.
- Not done here: scenario content for the new fields, live check and screenshots.
- sis03 scenario content for E1 (slice S2): the four warranty rows use `verdictVar`, `feedback` and `hintOnRequest`; feedback is gated on `warranty_scenes_complete`, which nothing sets until the warranty scenes are written (S3b), so the validator warns meanwhile. Contexts and hints no longer state a verdict; W-09 shows both pack time limits and cites no claim; W-12 cites CLAIM-INS-004.

## Call header keeps a third party when choices come up (vl1/call-header)
- Engine, for approval: `phone-chat-ui.js` `addChoices` no longer puts the caller's header back. A co-speaker's line (Agent HaX cutting in on the Recruiter's m09 call) keeps HaX's headshot, name and "(on the line)" while the reply choices show, so the header matches the last line on screen. The caller's next line, and the Call ended freeze, still show the caller. Replaces R1 item M1 from the call header work (45c5b0cbbb). Test: `phone-call-header-speaker`.

## Punches start at the player's feet (eh1/p6-fixes, lodge release PR)
- Engine, every mission: `player-combat.js` `punchOrigin` now reads the foot offset from the player's collision box. It relied on an `isAtlas` flag that is only ever set on NPCs, so every punch started 8 px above the feet (23 px below the sprite's centre instead of 31), and an enemy level with or below the player at the edge of reach could not be hit. Found on the lodge terrace, where 10 punches in a row missed an enemy 26 px away. Range, damage and timing are unchanged. Tests: `deduction-fight-gate-combat`.

The review found that starting at the feet alone took 8 px off the reach upwards, so an enemy that stops 40 px above the player could hit without being hit back. A punch thrown up or down now also reaches 8 px further ahead: upwards that is the reach it always had, and downwards it now matches. Sideways reach is unchanged.

## Locked or warned container items read when they open (be0/container-read-lock), engine, all missions
- A container item's `onRead` (or `onPickup` standing in for it) used to apply on the click, before its lock or `interactionWarning` was answered. It now applies on the click that opens it: after unlock, or after Proceed. Declining or leaving the lock shut applies nothing. Takeable items still apply at once.
- New `utils/read-action.js` holds the helper, used by `container-minigame.js`, `interactions.js` and `unlock-system.js`. The three per-type loops in `interactions.js` are unchanged (another stream has that file).
- Test scenario: `scenarios/test_container_read/`. Tests: `test/js/container-read-waits.test.mjs`.

## Server checks on held items and read clues (be0/handin-server-check), all missions
- Engine/server: a favour or quest hand-in now uses the same held-item rule as a quest step.
- Engine/server: a feed post's clue is earned once the player has read it, the same rule as other feed facts.
- Engine: tapping a post whose clue was withdrawn before it was read says "This no longer counts as evidence." instead of "Noted". Shared test ink generic-npc: a choice no longer starts with the word "once", and choosing it no longer changes the character's name.
- Server: the dispenser's "already held" answer returns only the item's own standard fields.
- No scenario or ink change, and no change to normal play.

## Server and kiosk looks for the PC monitor frame (bl1/device-frames), engine, all missions
- Engine look, owner's pick (BL1 option A): a server opens in a rack-unit frame (dark steel case, rack ears, cream label plate, drive bays and status lights in the chin, a black console screen), a badge kiosk in a pale case with a blue name plate and a badge slot. Same frame size and screen space as today; desk PCs, laptops, tablets and phones are unchanged.
- Chosen by `computerDevice` (`utils/computer-keywords.js`) from whole words of the object's name, type and sprite; no scenario field. Campaign objects that change: m05 Exfiltration Upload Terminal; m06 Financial Transaction Server, Custody Console; m07 Cascade Control System; m10 Bench Terminal: Casualty Model (server); m07 Contractor Badge Station, m08 Visitor Badge Printer (kiosk). Outside the campaign: sis01 Backup Recovery Console, lab_tesseract_trials Keyholder Guest Terminal and Relay Terminal (server), and test or demo servers and kiosks.
- The sign-in screen, desktop, share window and a file opened on the PC all show the same look; the red remote-view rim still shows. Phones keep today's chin room. Tests: `pc-monitor-frame`. Live look still to do (H/frames PROOF_BRIEF.md).
