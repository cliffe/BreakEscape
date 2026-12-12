# ca20 "Working away from the office": design review R1 (game and trailer)

30 Nov 2026. A plan of owner picks only; nothing is built. Paths are relative to the worktree `b-ca-trailers-next`. S = `scenarios/ca20_remote_and_mobile_working/scenario.json.erb`.

Owner's note: "Does this mission actually make use of the game play mechanics to have them connect to a WiFi network? Seems like a good opportunity to have a cafe setting, and put these into practice?"

**Short answer: no.** ca20 never uses the engine's Wi-Fi join. The whole episode runs on one kiosk in a depot training room, and the café, train and hotel exist only as text.

## 1. Current state

- **One room:** `training_room`, type `room_aw_tarrowby` (S:605-607). In it: Zainab Hussain as host (S:643, ink 71 lines), two ambient kit staff (Fatima, Chidi, S:709, S:758), the training kiosk (S:809-823) and a drinks machine (S:828). The room has no `networks`, `wifiAp` or `wifiTwin` anywhere.
- **Stages:** brief, mistake, flip, defend, debrief (S:410-416). There is **no attack stage**. ca20 uses the "mistake" variant, like ca15 and ca19, where ca06 has `attack` (ca06 S:375).
- **Mistake:** five two-option cards on the kiosk: train screen, café call, minding the laptop, café Wi-Fi, lost tablet (S:425-510). The safe option tends to give itself away in the wording ("people behind you", S:438). The montage line changes with each pick, both paths (S:556 onwards).
- **Defend:** a triage sort of six items (S:84-395). Two are `wifiList` page cards: the café's list is genuine (S:163-196) and the hotel's has a look-alike "FREE" network already selected (S:198-240). There is also a fake sign-in page, the café's real tick-box page, and a genuine and a fake lost-device notice. The `_defend` twin is the same sort run on its own (8 min).
- **Accuracy is good and current.** "Public Wi-Fi, in proportion" (S:530) says HTTPS plus the VPN make ordinary work mostly fine, and puts the risk in look-alike networks and over-asking pages. The habit line (S:526) and the Monday card (S:525: forget networks, auto-join off, screen lock) are concrete. The VPN and the phone hotspot appear only in Zainab's lines (ink:56-57) and on cards.
- **Trailer r8 (FINAL, voiced, not yet rendered):** `docs/video/scripts/ca20_trailer_script_r8.md`. 71.69 s, eleven shots, all kiosk footage (choice card, montage, hotel list, fake page, real page). The close speaks "The only security awareness training where you play the attacker first" (r8:91), and ca20 has no attacker part to back that up. Layout C hangs that line on the course mark to cover the gap (r8:36, r8:387). The script cites `disableAttacks` (r8:36) as proof that ca20 has no attacker seat. That flag only turns off player combat (`public/break_escape/js/systems/player-combat.js:13`). The conclusion is right but the citation is wrong (minor).

## 2. What the Wi-Fi mechanics offer (slice 9.3b W, on main)

Source: `docs/ACCESS_AND_NETWORKS.md` (about lines 1028-1386) and the code below.

| Capability | Where | Use in a café |
|---|---|---|
| A network with `wifi: {ssid, psk}` (no psk means open) | test_access_networks S:13-14 | "BeanBarrow Guest" (open), plus a look-alike |
| An access-point object, `wifiAp: true, network: <id>`. Clicking it joins an open network at once; a keyed one opens a "Join Wi-Fi" password prompt, and a wrong key does nothing | `systems/network-links.js:619-630, 676-694`; `interactions.js:1040-1044` | joining in the world |
| The `network_joined {apId, networkId, ...}` event, plus `network_foothold_gained`; `unlock_object` tasks are met when the AP is joined | network-links.js:650-655; `objectives-manager.js:377-381` | score "joined the look-alike" against "joined the venue's" by `networkId` with eventMappings |
| Rogue AP console (attacker side). Plant the pocket AP (a kit item, can be hidden in a plant), read a scan (SSID, security, signal, clients, in scope), clone an in-scope SSID, pick a portal template (key page or sign-in page). An `apCaptureLog` shows authored lines such as "X's laptop joined the copy" when their globals are set | `minigames/rogue-ap/rogue-ap-minigame.js:336-366`, `rogue-ap-model.js:77-86`; test_access_devices S:87, 152-215; lab_physical_pentest S:1090-1104 | the player sets the trap first |
| Shoulder-surf pattern: the player stands in a set spot and clicks to look (`player_watched_reader`), and it counts only while the target is keying in | lab_physical_pentest S:1203-1215 | read a screen or PIN over a shoulder |
| Workstation screen state: `locksScreenOnLeave` / `lockChance`, with `workstation_owner_left` / `returned` events | `systems/workstation-state.js:2-21` | an NPC's laptop left open at the next table |
| Earshot: `npc_overheard` / `npc_overheard_login` | `systems/npc-workarounds.js:57, 387` | a call heard in the queue |
| The triage `wifiList` page renderer | `minigames/inbox-triage/triage-kinds.js:76-79` | the look the list panel could reuse |

**Not built:** a player-facing list of nearby networks (joining means clicking an AP object). Also missing: a VPN toggle, a phone hotspot, sniffing traffic, capturing a password from a joined victim on the victim side, a captive portal shown to the player when they join, and NPCs joining networks (the capture log is authored text). The join prompt and the rogue AP console have not been live-tested (ACCESS doc about line 1386).

## 3. Rubric scores (current full episode, read from the design, no playtest)

Following the 22 Nov practice: A1 and A2 are pass/fail gates, and F5 and F6 are left unscored because there was no run.

| Item | Score | Evidence |
|---|---|---|
| F1 hook | 2 | Zainab's welcome (ink:60), then the kiosk brief. The first choice comes in about 1 to 2 min, but it is a card, not a scene. |
| F2 challenge | 2 | The defend items need thought (the "FREE" twin, S:198-240), but the mistake cards give their answer away in the wording (S:438, S:471). |
| F3 agency | 2 | Five picks, and each changes its montage line (S:556 onwards). Nothing changes in the room. |
| F4 living world | 1 | A depot training room and two ambient staff. The café, the queue, the neighbour and the hotel are only described. |
| F5 / F6 | n/s | No run. |
| O1 attacker shown | 1 | The attacker appears only in consequence text ("went to whoever set it up", S:556; ifTrusted S:237). No attacker stage (S:410). |
| O2 attacker reasoning | 2 | "Anyone can name a hotspot to look like the venue's, and a stronger signal says nothing about who runs it" (perFlagNote S:234). It is stated, never shown. |
| O3 transfer | 3 | Habit line S:526 and Monday card S:525: concrete action plus cue. |
| O4 tone | 3 | No-blame line S:523; Zainab "Nobody's ever in trouble for reporting" (ink:58). |
| A1 accuracy | pass | HTTPS/VPN in proportion (S:530). One minor: the montage says "someone signed in as you" (S:556) without mentioning MFA, which Tarrowby's controls panel also leaves out. |
| A2 safe takeaway | pass | Pattern level only. |
| P1 practise / see it play out | 2 | The hotel list is a new situation with feedback, and the montage shows both paths. All of it is on a kiosk, with nothing applied in the game space. |

**Total 18/27 on the nine scored items**, exactly the two-thirds bar. Variety of mechanics is low: every interaction is a kiosk panel (card, montage, sort). The room has only Zainab and a drinks machine. The weakest items are F4, O1 and P1, and a café room would raise all three.

## 4. Owner picks

### Pick 1. Scope of the game change
- **A (default): a walkable café room** where the player plays out the café habits (see Picks 2 and 4). The train and the lost tablet stay as cards. *Why: it answers the owner's note directly, the join and rogue AP already exist, and it lifts F4, O1 and P1.*
- B: keep the kiosk and add one real Wi-Fi join in the training room (a "café corner" with two APs). It costs less, the setting is weaker, and F4 stays at 1.
- C: no game change. Make the existing cards less obvious (rewrite the mistake options) and leave the trailer as it is.

Cost A: one new room (re-dress `room_qdc_break` or `room_break`; existing props `chalkboard*.png`, `coffee_station1`, `qdc_espresso1`, `coffee_cups1`, `glass_coffee_table1`, `reception_counter1`). Probably 2 to 4 new PixelLab props (café counter, small round tables, menu board): **these need an owner yes.** Also a POV chat background (Gemini through agy, then a PixelLab conversion, which also needs a yes). Two or three extras from the awareness cast (barista, the neighbour, a queue caller), using existing sprites. About 30 to 45 new voiced lines (TTS, after a dialogue review). Lighting and office-life passes. Engine work as in Pick 2. Validator, ink routes, live proof. B: no room, one or two props, about 10 lines. C: card text only.

Trailer impact: A or B makes trailer shots 3 to 5 (topic, pick, led) stale. C changes nothing.

### Pick 2. How the player picks a network in the café
- **A (default): a small "Wi-Fi" panel on the player's laptop or phone** listing the in-range APs (SSID, signal, open or locked) in the `wifiList` look the triage already draws (triage-kinds.js:76-79). Tapping one calls the existing `networkJoin`. Joining the look-alike opens its sign-in page, which asks for the work email and password; the player can type into it or close it. No real password is collected: the page writes a global only. *Why: it is how people actually join Wi-Fi, it reuses the join API and the card art, and it gives the trailer a clean shot.*
- B: no new engine. The real AP is the router behind the counter, and the chalkboard names its network. The look-alike is a "FREE Wi-Fi" stand on the neighbour's table. Both are joined by clicking them in the world, as `interactWifiAp` does now. It is cheap and uses the mechanic exactly, but clicking a router reads oddly.
- C: keep the existing choice card, launched from the café table object.

Cost A: one engine feature (panel plus the victim-side portal page), which needs unit tests, a focused test scenario and live browser proof. Scoring through `network_joined.networkId` eventMappings (appended last). B: scenario JSON only. Neither needs art beyond Pick 1.

**VPN and hotspot (any option):** show "Tarrowby Connect" coming up as a status line after the venue join (a laptop observation, no engine). Offer the work phone as an inventory item whose "Use hotspot" sets a global and counts as the safe route. Do not claim the VPN is the only thing that makes the café's own network safe. The concept panel's "mostly fine" framing (S:530) stays.

Trailer impact: A gives a "the list, two names, the stronger one" shot in the world, replacing the card shots. B gives a walk-and-click shot.

### Pick 3. A short attacker beat (the course USP)
- **A (default): the player sets the trap first.** In the same café before opening time, Zainab hands over a pocket rogue AP. The player tucks it into a plant and opens the console. The scan shows "BeanBarrow Guest" in scope; the player clones it as "BeanBarrow Guest FREE" and picks the sign-in page template. The capture log then shows a mock colleague's laptop joining the copy. Then comes the flip, "Now it's you at the table", and the same room in daytime. Reuses rogue-ap-minigame.js and the test_access_devices kit (S:87, S:152-215). *Why: it lifts O1 and O2 from text to play, it makes the trailer's "play the attacker first" true for ca20, and the console stays at pattern level (scan, copy a name, choose a page).*
- B: an attacker shoulder-surf instead. The player sits behind a colleague on the café bench and clicks to read their screen while it is open (the `player_watched_reader` pattern, lab S:1203). Cheaper, and with no Wi-Fi tooling the attacker sees nothing technical.
- C: both, the rogue AP first and the shoulder-surf as an optional find.
- D: none. Stay a mistake-variant episode and keep layout C on the trailer close.

Cost A: a stage switch from `mistake` to an attack-style stage (check whether the episode runner supports a world-room attack stage before its kiosk flip; ca06's attack is kiosk-based). About 8 to 12 Zainab lines and the console strings. The lab's two rogue AP paths are not live-tested, so test them. A2 check: the console wording must stay generic, with no real tools named. B: a few lines plus one look spot.

Trailer impact: A gives the "here's the scammer's trick" beat its own footage (the clone in the console). v21, v20a and v20b can then play over the console instead of the situation text, and the close line no longer needs layout C to cover it.

### Pick 4. Which other habits move into the café room
- **A (default): Wi-Fi, the laptop at the counter, and the call in the queue.** The player's laptop is open at their table. Ordering at the counter while it is unlocked lets the neighbour read the inbox (a timed glance, shown by a bark). Locking it (`locksScreenOnLeave`-style state) or carrying it avoids that. In the queue a client rings asking for the alarm code; walking outside before answering is the safe path, and answering in the queue lets the queue overhear (earshot). *Why: these three are physical actions, so the defence happens in the space, and both paths are visible.*
- B: Wi-Fi only; the other four stay as cards.
- C: all five, adding a train carriage room. It costs a second room and art, for a habit that already scores well as a card.

Cost A: the player-laptop lock is new engine work. Workstation state is NPC-owned (workstation-state.js:4-16), so a player-owned "lock or take" laptop needs a small extension plus tests. The call needs ink and a phone ring, and the queue needs the earshot wiring and 2 to 3 extras. About 15 more voiced lines. B: none beyond Picks 1 and 2.

Trailer impact: A adds a possible "walk away, the screen locks" shot. It is optional, since the trailer's single thread is Wi-Fi (T3).

### Pick 5. The `_defend` twin
- **A (default): unchanged.** It stays the 8-minute sort, browser only, with no room. *Why: the twin is the quick option, and its sort is already the strongest part.*
- B: open the twin with the café join, from Pick 2, as its first scored item.

Cost A: none. B: the twin needs the café room, which adds about 3 minutes.

Trailer impact: under A, trailer shots 7 to 9 (hotel list, fake page, real page) stay valid.

### Pick 6. The trailer
- **A (default): render r8 now as it is, and plan an r9 re-cut once the café lands.** *Why: r8 is final, voiced and accurate to today's game. The café needs PixelLab yeses and engine work, so it is weeks away. Keep shots 6 to 11 and the voiced lines.*
- B: hold the r8 render until the café is built, then re-script around the console clone, the in-world list and the join (new takes; v21 to v23 can stay as they are or be re-voiced).
- C: render r8 and never re-cut.

Cost A now: the render plus the layout C code already queued (r8 gate). Cost of r9 later: 3 to 4 new takes (console clone, the café list, the join and the look-alike page, possibly the laptop lock), a script round with the usual reviews, and possibly 1 to 3 new narrator lines (TTS). The close can then drop layout C. Fix the r8:36 citation in either case: the evidence for no attacker seat is the `stages` list (S:410), not `disableAttacks`.

## 5. Copy guard for any new lines
- The risk is the look-alike hotspot, the over-asking page, eyes on the screen and ears on the call. Do not say that public Wi-Fi lets anyone read everything.
- The VPN or phone hotspot are good practice, and so is asking staff for the network's name.
- No real cases. None of the banned trailer phrases.
