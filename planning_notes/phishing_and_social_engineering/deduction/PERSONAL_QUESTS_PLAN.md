# Personal Quests plan (owner batch 0312d items 1 and 2), rev 1

**Plan only, for review rounds.** Nothing here is applied. Cites at `3a5ee4d40` (`erb` = `scenarios/eh_lodge/scenario.json.erb`,
`sc3` = `scenarios/showcase_deduction_favours/scenario.json.erb`, `dc` = `app/models/break_escape/deduction_case.rb`,
`val` = `scripts/validate_social/deduction.rb`). Line numbers move: each cite names its anchor (a key or method) too.

Source, `OWNER_ANSWERS_2026-12-03d.md`, quoted exactly (the relay's text; the full form text it points to,
`tmp/handover/ac0/artifacts/owner_batch_0312d/ANSWERS_2026-12-03.md` on the BE main tree, is not on disk here):

> 1. **cp_sc3_price2 = OTHER, a redesign:** drop priced favours in favour of **Personal Quests**, adapted from Horror on the Orient Express. A suspect wants an item or access (the owner's example: someone wants the Necronomicon to study; is that to empower the Great Old One or to weaken it?). The player chooses whether to get it for them, or to give them the information, knowing it should be done only if they trust that suspect. Fulfilling it helps if they're innocent and backfires if they're a cultist. In HotOE, revealing a "desire" clue unlocks one quest per suspect, later desire clues are pure deduction evidence, and favours are one-shot and refreshed by winning a conversation. The owner asks: "How can this best be adapted?" A Personal Quests plan addendum (SC3 and the lodge) is needed, with the usual review rounds.
> 2. **lodge_spooky_rooms = b:** real clue cells behind non-pickable locks, with the keys earned by a real step. The owner's notes:
>    - clues can be neutral (where someone was, that they have a tattoo, anything);
>    - players can see how many clues they haven't uncovered for each NPC;
>    - rooms can hold devices, tools or items that suspects need for their personal quests.
>    This reopens LODGE_REDRESS_PLAN (it was closed on option a).

Read with `HOTOE_FAVOURS_OPTIONS.md` (lessons L1-L6), `CULT_PENALTY_PLAN.md` (closed, Route A), `ICON_BOARD_PLAN.md` (closed,
§1.1 tiles, §1.9 counting, §11 find and link) and `missions/LODGE_REDRESS_PLAN.md` (closed rev 7, `80ecccde5`). This plan
answers `cp_sc3_price` (re-asked in CULT_PENALTY_PLAN §6): **no price on any quest**; the cost of helping a cultist is the
backfire alone.

---

## 1. The adaptation: how a Personal Quest plays

**One sentence.** Each suspect has one thing they want; you learn what it is by talking to them, you can find it (or the
answer) somewhere in the lodge, and you decide whether to hand it over; the hand-over looks the same for everyone, and only
later, below, do you find out whether you armed a friend or the circle.

| HotOE | Ours |
|---|---|
| First Desire clue puts a Quest card face up | The suspect's **want** is a board tile (a cell in a new neutral `wants` column), earned in conversation. Earning it opens the quest: the existing `unlockFact` gate (`dc` `deduction_favour_offered?`), server-checked |
| Requirement face up (bring an Artifact) | The want names the thing and the suspect says roughly where it is. Four are **items** (fetch and give); one is **information** (tell them what you found, §1.3) |
| Fulfil or not; costs an action and the item | Fulfil or "Not yet". No price, ever (owner `sc3_favour_pull`: no cost on innocent favours; a price on the guilty asker alone would leak). The cost is the walk, the key and the risk |
| Card back: reward if innocent, cultist effect if not | **Same at the hand-over for all five**: a thank-you line and one tip (today's reward facts). **Different below**: the innocent puts the thing to good use (a boon, §1.4); the cultist feeds the rite (a robed figure, M + 1, the fed-stage cause line) |
| Fulfilling reveals all the suspect's clues | Lodge: no (`favourGrants: "reward"` kept; a reveal would make quests a free guilt test, since the board shows truth fast). SC3 keeps the reveal as the showcase of that variant (§5) |
| One quest per suspect | Kept: one want, one quest, one-shot (`rec['favours']`, server) |
| Later Desire clues are pure evidence | The lodge's spooky rooms hold **traces**: neutral cells (where someone was, what they left) in a second neutral column. They fill rows and the count, and never open a second quest |
| Favours refreshed by winning a conversation | Nothing refreshes (a quest is a story beat, not a coin). The conversation win **earns a key** instead: the clerk hands over the archive key when you win her round (§4.2) |
| Known cultist: alternate resolution | Name someone guilty and their quest closes ("You'd hardly fetch for someone you've just named"). A **cleared** suspect's quest stays open: trust earned by deduction is rewarded with a safe hand-over (owner Q2) |

### 1.1 The loop, as the player meets it (an RPG quest giver)
The owner's direction: "implement it as a RPG quest giver, with an "!" over the NPC's head, and they offer you a quest to
help them (and when configured to do so a gamplay message popup/overlay reminds the player to only help them if they trust
them, this unlocks the objective on their objective panel)". The quest-giver engine feature is §6.
1. **"!" over the head.** Every suspect with a quest shows a pixel-art **"!"** from the start, all five alike: an
   invitation to talk, not a clue.
2. **The offer, in their own ink.** Small talk (one topic, as the favour ask is today, `ded_l_quayle.ink`
   `quayle_favour_ask`) leads to the offer, voiced: "If you're poking about upstairs, the organist keeps a tide book in the
   loft. I'd give a good deal to read it tonight." The want cell is granted here (`#grant_fact:lodge_<s>_wants`); the find
   moment stamps its icon into the Wants column (ICON_BOARD_PLAN §11). Two ink choices: **"[I'll see what I can do.]"**
   (`#accept_quest:q_<s>`) and **"[Not tonight.]"** (`#decline_quest:q_<s>`). The want has **two honest readings** (the
   Necronomicon test): a tide book to time a rite, or to prove one is planned.
3. **Accept.** The "!" becomes a grey **"?"**, the quest's objective unlocks in the objectives panel ("Find Prof. Quayle's
   tide book"), and, because the lodge turns it on, the **reminder overlay** appears once the chat closes: "Only help Prof.
   Quayle if you trust her. A favour for one of the circle weighs below as much as a wrong name." (CULT_PENALTY §5's line
   moves here from the Narrator, so it is said once per quest, alike for all five.) **Decline** keeps the "!"; ask again later.
4. **Find it.** The item sits in a spooky room behind a warded lock (§4), or is information from a real step. Holding it
   turns the "?" gold: ready to hand in.
5. **Decide.** The hub shows "I've brought your <item>." then "Give it to her?" -> **Give** / **Not yet**. "Not yet" keeps
   the quest open; there is no refuse record and no cost to walking away.
6. **Hand-over.** `#deduction_favour` (server). Same shape for all five: one thanks line, one tip toast, the objective
   completes, the marker goes. No tide, no sting, no tell (CULT_PENALTY §2: "a rise at the hand-over would show guilt").
7. **Payoff below** (§1.4), then the debrief names each quest and what came of it (the existing `debriefLine`s).

### 1.2 The five lodge quests
| Suspect (truth) | Want (two readings) | Kind | Where | How you get in | Hand-over tip (today's reward, kept) | Below |
|---|---|---|---|---|---|---|
| Wrona (innocent) | his tobacco tin with the old harbour chart: "I need to know when the tide really turns tonight" (to warn, or to time) | item `lodge_fav_tin` | cloakroom (stays a plain key lock: the starter quest) | today's cloak key or pick | sea-door tip, `eh_sea_door_known` | boon: the sea route (today) |
| Menon (innocent) | to know who has been signing in to the booking server as the IT volunteer: "Find out how and I'll lock it" (to lock out an intruder, or to hide one) | **information**: needs `lodge_menon_have_1` (the key-loan record) | AV room, the network ops chain (redress §3.2) | the ops session itself | print tip | boon (new): the hall projector, which he now runs, lights the undercroft stair (dressing and one line; no number moves) |
| Hargreaves (innocent) | the Codex provenance file: "If I know what leaf 213 said, I can finish the ward" (to finish a ward, or to finish the rite's text) | item `lodge_q_provenance` | records room (warded) | archive key, a conversation win with the clerk (§4.2) | ward tip, `eh_player_warded` | boon: the ward (today) |
| Quayle (cultist) | the organist's tide book: "Someone here keeps a different time" (to expose a rite, or to time it) | item `lodge_q_tide_book` | organ loft (warded) | loft key, from the AV key cabinet; code in the booking server's key-loan record (§4.2) | gate tip, `eh_gate_known` | bane `eh_end_a`: a robed figure, 50 HP / 4 |
| Oduya (cultist) | the ringers' book from the belfry: "A collector wants the old ringers' signatures" (a sale, or the circle's own roll) | item `lodge_q_ringers_book` | belfry (behind the vestry) | the vestry's biometric (three prints), already a real step | laptop tip | bane `eh_end_b`: as above |

Guilt is spread across depths and kinds (a cultist's item in the deepest room and in a middle one; an innocent's in the
shallowest, a middle one, and as information), so "how hard was it" says nothing. No quest needs another quest's reward
(no chain that forces helping anyone). The old favour items `lodge_fav_cane`, `_cable`, `_umbrella`, `_notebook` retire.

### 1.3 The information quest
Menon's quest has no item. The hub line "I found out how they got in." shows once the player holds his key-loan cell (any
route; E-OPS's `ops` claim is the main one), then Give/Not yet as above. The server refuses it unless that cell is earned
(new `needsFact`, §7.1). Faded cells (`deduction_faded_`) still count as known.

### 1.4 Helps if innocent, backfires if cultist
- **Mistake count.** A quest fulfilled for a cultist **is a mistake**: M = V + `eh_end_a` + `eh_end_b`, unchanged
  (CULT_PENALTY §2). The two globals keep their names, so the fed rows, sim and cause lines need no new inputs; the cause
  line changes wording only ("Prof. Harriet Quayle's tide book, fetched.").
- **Backfire numbers** unchanged: figure 50 HP / 4 (`cp_backfire_hp`, `fb_backfire_damage`), no tide at the hand-over.
- **Backfire timing (owner Q1).** Today the backfire runs at the hand-over and `eh_end_a/b` reach the client then
  (CULT_PENALTY §5 "Known gap"). Recommended: **defer the backfire to the close** (E-BD, §7.1): the server records the
  quest, and at the close runs each guilty quest's `onBackfire` before `onClose`, so the fed rows see it. Play is
  identical (the figure was always below), and devtools can no longer read guilt at the hand-over.
- **Boons** are today's rewards plus one dressing line for Menon. No new HP, tide or score number.

## 2. What replaces what (migration)

| Today | Becomes |
|---|---|
| `favours.<s>` (`erb` `"favours"`, `sc3` `"favours"`) | **kept as the quest record** (no rename: the route, the server globals `deduction_favour_<s>`, the client `doFavour` and the bridges stay). Player-facing words become "quest" via `strings` only |
| `favourGrants: "reward"` (lodge) | kept; SC3 keeps the default (cells) |
| no `unlockFact` (lodge; offered once met) | `unlockFact: lodge_<s>_wants` (the want cell). Server gate exists (`dc` `deduction_favour_offered?`) |
| `room`, `item` | the new item and room per §1.2; Menon's entry drops `item` and gains `needsFact` |
| `reward`, `onBackfire`, `debriefLine` | reward facts kept; backfires kept (deferred under E-BD); debrief lines rewritten for the new items |
| price (SC3 FP-3, `sc3_pass_off` + `revoke_card`) | **removed from both askers**; nothing replaces it (answers `cp_sc3_price`) |
| `lodge_favour_warned` and the Narrator warning in each ask | the warning moves into each quest's reminder overlay (§6.4); the global stays (first ask anywhere) |
| (no quest UI) | `npcs[].quest` on each asker (§6): "!" marker, ink offer with accept/decline, locked objective unlocked on accept |

Save migration: none (no players; new games). Old dev saves keep their stored `scenario_data`.

## 3. The board (ICON_BOARD_PLAN fit)

- **"See how many clues you haven't uncovered."** Already true: every cell is a tile from the start and unfound ones show
  `?` (ICON_BOARD §1.1, "slots per suspect ... already public"); the link card's meter says "3 of 4 found" (§11.3). With
  the new columns, a row's `?` count is exactly the owner's number. **Add only:** the row's accessible name and Words
  caption gain "k of n found" (string `rowFound`), so it is readable without counting. No new widget.
- **Two neutral columns**, after a thin divider, icons only: **Wants** (`slot-wants`, `exactlyOne`) and **Traces**
  (`slot-trace`, `exactlyOne`). One cell each per suspect, so tile counts stay uniform (DL21 safe). A slot is **neutral**
  when no profile rule names any of its clues; this is derived (`D.neutralSlots`), not authored, so it cannot drift.
  Neutral columns count toward "k of n" and the link meter, but **not** toward the `row-full` frame or the count tip
  (ICON_BOARD §1.9), which reason about the key's signs; otherwise a row full of signs would look open.
- **Quest state on the row** = a badge on the Wants tile that repeats the head marker (16 px, top-right, words in the
  accessible name, never colour alone): `badge-quest-offer` "!" "offered"; `badge-quest-active` grey "?" "accepted";
  `badge-quest-ready` gold "?" "ready to hand in"; `badge-given` ribbon "given"; `badge-closed` grey seal "closed" (named
  guilty, or case closed). It reads the same quest state as the marker (§6.1), so board and world never disagree. No
  state is guilt-dependent, so no badge differs by truth.
- **Supply pips** under Wants and Traces show all five icons each, as every header does. Ten new icons (`want-tin`,
  `want-login`, `want-file`, `want-tide-book`, `want-ringers-book`; `trace-glasses`, `trace-bookmark`, `trace-cable-tie`,
  `trace-pencil`, `trace-pipe-ash`) and four badges: placeholders now; they join the stylised batch after the owner picks
  the icon size (batch 0312d item 4).
- **Find and link moments** (§11) need nothing new: want and trace cells are cells with a `clue`. The link card's mini key
  lights nothing for a neutral tile (it lights only key-line icons).

## 4. The lodge: rooms, keys, cells (LODGE_REDRESS_PLAN rev 8 delta, inline here)

**Decision: the rev 8 delta lives in this section.** The redress plan file itself gets a short header edit ("rev 8: §3.3,
§3.4 L2, §6.3 and Q2 are replaced by PERSONAL_QUESTS_PLAN §4") in packet PQ-DOC after the review rounds, so it stays one
place to read.

### 4.1 Locks: warded, never pickable
- New lock flag **`pickable: false`** on a key lock (room or container), E-NP §7.1. The server refuses `lockpick` on it; the
  client offers no pick and says "The lock is warded. No pick will turn it." Data-only alternatives (a PIN or cryptex
  standing in for a key) were rejected: the owner asked for keys, and a code sits in compiled ink.
- **Organ loft** (redress §3.3): key lock, `pickable: false`, `requires: lodge_loft_key`.
- **Records room:** key lock, `pickable: false`, `requires: lodge_archive_key`. The clerk's drawer key route is dropped.
- **Belfry:** no lock of its own; it is reached only through the vestry (biometric, three prints, already non-pickable).
- **Cloakroom:** unchanged (pickable `lodge_cloak_lock`): the starter quest's room, holding only Wrona's tin.

### 4.2 Key chains (each key one real step)
| Key | Real step | Server enforcement |
|---|---|---|
| `lodge_loft_key` | AV room: scan, test, confirm and use the booking server's default sign-in (E-OPS); its key-loan record reads "Loft key: AV cabinet, code 2113". The AV key cabinet (`pin`, `requires: "2113"`) holds the key | code shown only inside the ops session's content (not a loose object or free line, so DL8's `code_given?` does not count it); the PIN is server-checked |
| `lodge_archive_key` | a **conversation win** with the membership clerk: once you hold the insurer's leaf-213 note (`erb` anchor "leaf 213"), a new choice "The insurer asked me to check leaf 213" makes her hand over the archive key (`#give_item`, from `itemsHeld`) | gated line, so not "freely given" (`val` `freely_given`). PQ-E checks that the server refuses a give whose ink condition is unmet; if it does not, the give moves into a top-level trigger gated by `requireServerGlobal` (CULT_PENALTY E-A1) on the leaf cell's server-written `se_intel_` global |
| vestry (for the belfry) | the three prints (today) | today's biometric check |

### 4.3 What each room holds (all cells neutral; quest items as §1.2)
| Room | Quest item | Trace cells (new, slot `trace`) | Lore kept |
|---|---|---|---|
| organ loft | Quayle's tide book | Oduya: an Oduya Books bookmark in the organ's music (she sold the hymnals). Hargreaves: her pencilled verse numbers on the hymn board copy | hymn board "TIDE 21.13", the organist's pointer to the door log |
| belfry | Oduya's ringers' book | Menon: AV cable ties on the bell frame, tagged "R.M. mic". Wrona: pipe ash on the louvre ledge that looks over the harbour | wet rope, kelp, the Drowned Star in the ringers' book |
| records room | Hargreaves's provenance file | Quayle: her spectacles case on the reading desk, a 4 p.m. reader's slip in her name | drowned-crews registers, "Leaf 213 removed ..." |
| cloakroom | Wrona's tin | none | coat rail |
Want cells (`lodge_<s>_wants`, slot `wants`) are npc-route grants in the suspect's own topic. Traces are object routes.
Ten new fact ids, ten new cells; redress §2.1's "no new fact id" line is withdrawn. Every trace reads as a place or a habit,
never a motive; the review rounds check each against both readings.

### 4.4 Why V-PK and DL8 stay sound
1. **No deciding cell is behind any new lock.** Wants and traces are named by no profile rule, so even an opening-room
   player holding all ten decides nobody: DL8's `EVAL.evaluate_all` result is unchanged by construction.
2. **The warded locks are invisible to the pick.** V-PK's "pickable counts open" mode treats `pickable: false` as closed
   (folded into V-PK; a fixture with a warded room holding a deciding fact passes pick mode and fails plain DL8 only if its
   key is loose in the opening).
3. **The keys are outside the opening.** `lodge_loft_key` sits behind a PIN given only in a session; `lodge_archive_key` is
   a gated give. Neither enters `opening_items`. New lint **DL-Q1**: a quest's item may not sit behind a lock whose only
   key comes from that same quest's reward, and no quest's `needsFact` or item may come only from another quest's reward.
4. The baseline rule stands: pick mode on the lodge decides no one beyond the recorded today-baseline.

### 4.5 Tranches (each leaves a playable lodge)
- **PQ-D0 (before T2/T3):** quests live with the three warded items **in the cloakroom as stand-ins** and Menon's info quest
  on the bag-lever route to his key cell; the Wants and Traces columns land with want cells only (traces with their rooms).
  Until then the Traces column is absent (no empty column).
- **T1** adds the AV key cabinet and the clerk's give. **T2** builds the organ loft (warded) and belfry, moves the tide book
  and ringers' book, adds four traces. **T3** builds the records room (warded), moves the provenance file, adds Quayle's
  trace. `lock_key_diff.rb` gains exactly these rows: two warded doors, the cabinet, the give, the item moves.
- Redress Q2 is answered (b) by the owner; Q6 (culvert gate tip) is unaffected (the gate tip stays Quayle's quest reward).

## 5. SC3: a two-asker quest showcase

SC3 shows the **HotOE reveal variant**: favours there grant the asker's cells (no `favourGrants` key), so a hand-over
also shows you everything about them, at the risk of a backfire that lands at once. That is fine in SC3, which grades every
name at one final call.
- **Wren (innocent)** and **Pike (guilty)** keep `unlockFact` (their desk cells, now written as the want: Wren's spare
  keycard "for the client meeting I'm late for"; Pike's taped charger box "before IT bins it"). Each want has both readings.
- Both get a `quest` block (§6): "!" over each, the offer in their ink with accept/decline, the reminder on, a locked
  objective each ("Fetch Wren's spare keycard", "Fetch Dario's taped box"). Their `offerWhen` is the desk cell's
  `se_intel_` global, so the "!" appears once you have read their desk (the `unlockFact` gate, kept).
- Rewards identical (the reception drawer, the tip fact). **The FP-3 price goes from both** (`sc3_pass_off`, `revoke_card
  sc3_it_card` out of both `reward`s); CP-3's planned Wren `onBackfire` parity write of `sc3_pass_off` is dropped too.
  Pike's `onBackfire` keeps `sc3_drop_away`, `sc3_developer_left` and the two tampers, and runs at once (E-BD stays off).
- HaX's three `sc3_pass_off` mappings and the door mapping are edited in place, slots kept (condition `false` plus a
  `_why`), then `tools/check_mapping_index_drift.rb`. The price lines leave the asks (the warning is the reminder overlay); Wren's debrief notes lose the price.
- SC3 is on the text board until packet E's flip; the text view shows quest state as one line per card ("Wants: spare
  keycard. Given.") from the same derived state.

## 6. Quest givers: a reusable engine feature (any scenario, not only deduction)

### 6.1 Data: `npcs[].quest`
```
"quest": { "id": "q_quayle", "task": "lodge_q_quayle",            // a task, status "locked", in any aim
  "offerWhen": "true", "readyWhen": "<cond>", "doneWhen": "<cond>", "closedWhen": "<cond>",   // condition grammar
  "marker": true,                                                     // default true
  "reminder": { "show": true, "title": "A favour", "text": "Only help Prof. Quayle if you trust her. ..." } }
```
**Quest state** (pure, `systems/quest-givers.js` `questState(quest, globals, inventory)`), first that holds: `done`
(`doneWhen`), `closed` (`closedWhen`), `ready` (accepted and `readyWhen`), `active` (accepted), `offer` (`offerWhen`), else
`none`. "Accepted" is the global `quest_accepted_<id>` (declared false in `globalVariables`, which QG2 checks, and synced
like any scenario global). On `closed` an accepted quest's task is skipped with its `skippedLabel` ("Closed"), so the
objectives panel never holds a dead task. Lodge values: `doneWhen` `globalVars.deduction_favour_<s> === true` (server-written); `closedWhen`
`globalVars.deduction_verdict_<s> === "guilty" || globalVars.deduction_closed === true`; `readyWhen` the item held
(`inventory.has("<item>")`, a new condition helper, read-only) or, for Menon, `globalVars.se_intel_lodge_menon_have_1`.

### 6.2 The head marker
- **Art.** Three 16x16 PNGs, one shared palette, 1 px dark outline, drawn at native size and whole-pixel positions, never
  scaled: `assets/icons/quest-offer.png` (gold "!"), `quest-active.png` (grey "?"), `quest-ready.png` (gold "?"). `done`,
  `closed` and `none` draw nothing. Placeholders now; final art in the stylised icon batch after the size pick (batch 0312d
  item 4). A 1 px bob every 600 ms on `offer` and `ready` only; none under `prefers-reduced-motion`.
- **Where.** Anchored by `npcIconAnchor(sprite)` (`systems/npc-office-visuals.js:241`, the head's first opaque row plus
  `ICON_HEAD_GAP`), the anchor the needs action icon uses (`systems/npc-action-icons.js`), not the talk icon's fixed
  `ICON_OFFSET` (`systems/npc-talk-icons.js:17`, y -33), so seated and standing NPCs both work.
- **Sharing the head.** One vertical stack, bottom up, 2 px apart: the needs **action icon** (when a job is up), then the
  **talk icon** (when in range; it moves up onto the stack instead of its fixed offset), then the **quest marker** on top.
  The **thought bubble** keeps its place to the right (`BUBBLE_GAP_X`, `npc-action-icons.js:319`). While a **bark or chatter
  bubble** covers the head (`speechCovers`, `npc-action-icons.js:349`) the marker hides, exactly as the action icon does, and
  returns when it closes; the bubble layer's placement (`systems/npc-world-bubbles.js`) is unchanged. A hostile NPC (health
  bar, `ui/npc-health-bars.js`) and an NPC whose influence pip shows (`ui/npc-influence-pips.js`) put the marker above that bar.
- **Lighting and depth.** The visibility rule is the shared one: only the player's current room, and not while that room is
  dark (`iconShown`, `roomIsDark`, `npc-office-visuals.js:174-186`); in a lit room it draws at
  `overlayDepth(sprite.depth + 1)` (`utils/constants.js:19`), above the light layer like the talk icon, so the room's
  darkness never tints it. It is independent of `npcThoughts: false` (it is not a thought); a scenario key
  `questMarkers: false` hides every marker.
- **Install.** `installQuestMarkers(scene)` beside `installNpcActionIcons` (`npc-action-icons.js:650`), updated in the same
  tick; it reads state and changes nothing.

### 6.3 Offer, accept, decline (ink)
New ink tags in `chat-helpers.js` beside `unlock_task` (`:560`): **`#accept_quest:<id>`** sets `quest_accepted_<id>`, unlocks
the quest's `task` through `objectivesManager.unlockTask` (the path `#unlock_task` uses, so no eventMapping is needed), and
queues the reminder; it is idempotent (a second accept does nothing). **`#decline_quest:<id>`** records nothing (the marker
stays "!") and exists so the validator and inkcheck can see both choices. The offer and both choices are ordinary voiced ink
lines (the NPC's lines take TTS; the player's choice text is not voiced, as everywhere). A scenario that wants a world
reaction to acceptance uses an eventMapping on `global_variable_changed:quest_accepted_<id>`, **appended last** on that NPC.

### 6.4 The reminder overlay
A gameplay message, not speech: `ui/quest-reminder.js`, shown once per quest on acceptance **after the chat closes**
(`minigame_ended`), held while in combat, under a forced minigame or while a dialog layer is open (`dialogLayerOpen`,
`ui/hud-lanes.js:118`). Pixel-art UI rules: a square card (`border-radius: 0`), 2 px solid border, `--se-font-pixel` at a
whole-pixel size, the quest-offer icon at native size, the scenario's `title` and `text` (plain text, `textContent`), one
"Understood" button. Focus moves to the button and returns after; Escape and the button close it; `role="dialog"`,
`aria-modal="false"`, labelled by the title; fits 360 px with 16 px gutters. Shown-once is the global
`quest_reminded_<id>`, so a reload never repeats it. `reminder.show: false` or no `reminder` shows nothing.

### 6.5 Schema and validator (rule ids QG1-QG7, `scripts/validate_social/quests.rb`, run by `validate_scenario.rb`)
Schema (`scripts/scenario-schema.json`): `npcs[].quest` with the keys above; `questMarkers` at the top level. Errors: **QG1**
`quest.id` unique and `^[a-z0-9_]+$`; **QG2** `task` exists and starts `locked`, and `quest_accepted_<id>` and `quest_reminded_<id>` are declared; **QG3** each condition parses in the client
grammar; **QG4** the NPC's ink has `#accept_quest:<id>` and `#decline_quest:<id>` as sibling choices of one choice point,
both reachable; **QG5** no `#accept_quest` names another NPC's quest; **QG6** `reminder.text` 1-200 characters, no markup,
`title` at most 40, present when `show` is true. Warning: **QG7** the task is also unlocked by something else, or a quest
sits on an NPC that can be hostile. Known-keys tests take the new keys and rule ids.

### 6.6 Tests and proofs for the feature
- **JS unit:** `questState` for every state and order (offer to done; closed wins over ready; done wins over all);
  marker stack positions (alone; with action icon; with talk icon; with both; seated), hidden under a bark and back after,
  hidden in another room and in a dark room, depth with lighting on and off, `questMarkers: false`, reduced motion; the tags
  (accept unlocks once, sets the global, queues the reminder only when `show`; decline records nothing); the overlay (queued
  until the chat closes, once per quest, not after a reload, pixel rules: no radius, whole-pixel font, focus and Escape).
- **Validator:** a fixture per QG rule (pass and fail); schema known-keys.
- **Rails:** a `complete_task` from a favour's reward completes the unlocked quest task, and is refused cleanly for a task
  never unlocked (the player gave without accepting: ink forbids it, the server must not crash).
- **Focused scenario** `scenarios/test_quest_givers/`: one lit room and one dark room; NPC A (item quest, reminder on), NPC B
  (information quest by a global, reminder off), NPC C seated with a needs job (stacking), a barking NPC; locked tasks.
- **Live browser proof** (Haiku, playtest bridge, screenshots at desktop and 360 px): "!" over A, B and C; a bark covers
  and restores; the talk icon stacks under the marker in range; decline keeps "!"; accept shows "?", the objective and (A
  only) the reminder after the chat; holding the item turns "?" gold; giving completes the task and removes the marker; a
  reload keeps every state and no reminder repeats; the dark room hides the marker.

## 7. Engine, enforcement, tests, proofs, packets

### 7.1 Data versus engine
Data only: the quests (`favours`), want and trace cells, slots, clues, icons, the cabinet, the give, item moves, inks.
New engine (all opt-in; absent means today):
- **E-NP** `pickable: false` on a key lock: `game.rb` `validate_unlock` refuses `lockpick` (after `unlock_method_matches_lock?`);
  `unlock-system.js` offers no pick and shows the warded line; schema on room and object locks; validator: only on key locks.
- **E-NF** `favours.<s>.needsFact`: `do_deduction_favour!` answers 422 `fact not held` unless the cell is earned (faded
  included); `PUBLIC_FAVOUR_KEYS` gains it; DL14: it must be a cell with a route.
- **E-BD** `favourBackfire: "atClose"` (case level): the favour answer never contains backfire effects; the server stores
  the quest, and the close path runs each recorded guilty quest's `onBackfire` (token `fb:<s>`, once) **before**
  `stakes.onClose`. Answers for innocent and guilty askers are then the same shape.
- **E-QG** quest givers (§6): `npcs[].quest`, `questMarkers`, the two ink tags, the marker layer, the reminder overlay,
  the `inventory.has` condition helper, QG1-QG7.
- **Client:** `D.neutralSlots`, quest badges (reading `questState`), `rowFound`, row-full exclusion (`deduction-model.js`, `deduction-icon-view.js`,
  `deduction-view.js`, `deduction-strings.js`).

### 7.2 Server-side enforcement
A fulfilled quest exists only as `rec['favours']` plus `deduction_favour_<s>`, written by the server after the `unlockFact`,
item (`deduction_holds_item?`) and `needsFact` checks. The backfire runs only from `deduction_truth` on the server. A warded
lock refuses a forged `lockpick` unlock. Forging a quest only hurts one's own game.

### 7.3 Tests
- **Rails** (under the tests lock): E-NP refuses `lockpick` on `pickable: false` and still accepts the key; E-NF refuses
  without the cell, accepts with it and with it faded; E-BD: the hand-over answer for guilty and innocent askers has the same
  keys and effect types; at close the backfire runs once, before `onClose`, so a fed row reading `eh_end_a` fires; a replayed
  close does not run it twice; a quest after the close is refused (today's `case closed`).
- **Validator:** DL14 `needsFact`; DL-Q1 fixture pair; V-PK honours `pickable: false` (fixture); DL21 green with the two new
  columns; DL45 ten new unique icons.
- **JS:** neutral-slot derivation; badges for each state and no truth input; row-full ignores neutral tiles; `rowFound` text;
  warded-lock line; the text-view quest line.
- **Sim** (`lodge-tide-sim.test.mjs`): numbers unchanged; one E-BD case (backfire set at close equals at hand-over for every
  (w, m, a, b)).
- **Ink:** inkcheck over every quest path, both readings present, accept and decline on every offer, the give choice
  only after accept; an ask-parity check (each
  `<s>_quest_ask` knot: same count of lines, choices and tags); dialoguelint, loopcheck, npc-dialog-review.

### 7.4 Live proofs (Haiku, one game at a time)
L-Q1 Wrona's tin: "!" over him from the start; offer, decline ("!" stays), accept ("?", objective, reminder after the
chat); "?" gold with the tin held; badge and marker match at each step; given (objective done, marker gone); tip toast; no tide. L-Q2 Quayle's tide book: the hand-over screen and toast
match L-Q1's in shape (screenshots side by side); below, the robed figure and the cause line. L-Q3 Menon's info quest refused
before the key-loan cell (forged POST: 422), given after. L-Q4 warded doors: pick refused with the line, forged `lockpick`
unlock refused, key opens; the loft key via the ops chain; the archive key via the clerk. L-Q5 board at desktop and 360 px:
Wants and Traces columns, "k of n found", row-full unaffected by traces. L-Q6 SC3 Wren and Pike, no price shown anywhere.

### 7.5 Build packets (no two edit one file at once)
| Packet | Model | Owns | Depends |
|---|---|---|---|
| PQ-T text | opus55 | `handovers/PQ-T_lines.md`: five wants (two readings each), asks, thanks, ten clue labels and `short`s, the warded line, boon line, cause lines, debrief lines, SC3 wants | none |
| PQ-E engine | Sonnet | `game.rb` (E-NP), `dc` (E-NF, E-BD), `unlock-system.js`, `scripts/scenario-schema.json` (all new keys, E-QG's included), Rails tests; the `#give_item` check of §4.2 | none |
| PQ-Q quest givers | Sonnet | `systems/quest-givers.js`, `ui/quest-reminder.js`, `chat-helpers.js` tags, `npc-talk-icons.js` stack hook, the condition helper, marker PNG placeholders, `scripts/validate_social/quests.rb`, `scenarios/test_quest_givers/`, §6.6 tests and live proof | PQ-E schema |
| PQ-V validator | Sonnet | `val` (DL14, DL-Q1; V-PK's `pickable: false`, folded into V-PK if it has not landed, else after it), fixtures, known-keys tests | PQ-E schema |
| PQ-B board | Sonnet (after PQ-Q's `questState`) | intel-board `deduction-model.js`, `deduction-icon-view.js`, `deduction-view.js`, `deduction-strings.js`, placeholder icons, JS tests | none |
| PQ-D0 lodge data | Sonnet | `erb` (five `quest` blocks with reminders on; five tasks in a new aim "Personal quests", `optional: true`, `scored: false` so the score bands stay CULT_PENALTY §7's), five suspect inks (offer, accept, decline), `ded_l_foes.ink` cause lines, `.json`, the sim edits | PQ-T, PQ-E, PQ-V, CP-D landed |
| PQ-D2 / PQ-D3 | Sonnet | `erb` room contents and traces, with redress T2 / T3 (same owner as that tranche) | T2 / T3 |
| PQ-3 SC3 | Sonnet | `sc3` (`quest` blocks on Wren and Pike, reminders on), SC3 inks, SC3 bridges; replaces CP-3's wait on `cp_sc3_price` | PQ-T |
| PQ-DOC | opus55 | the redress plan's rev 8 header line; CULT_PENALTY §6 note "answered by PERSONAL_QUESTS_PLAN" | review rounds |
| PQ-L live | Haiku | scratch logs | all (PQ-Q's own proof runs first, on the test scenario) |
Then a TTS top-up for the new lines (tts-audio) and a dungeon graph refresh.

## 8. Owner questions (four, each with a recommendation)

1. **When does a cultist's quest backfire?** (a) At the close, before the fed check: play is the same (the figure was
   always below) and the browser learns nothing at the hand-over (small server change). (b) At the hand-over, as now.
   **Recommend (a).**
2. **Quests after a verdict.** (a) A cleared member's quest stays open (a safe reward for having worked it out); a named
   member's closes. (b) Any verdict closes the quest, so only a before-the-call hand-over counts. **Recommend (a):** it is
   the owner's "only if they trust that suspect", and the risky early hand-over still pays its tip sooner.
3. **Menon's quest is information from the network ops step.** (a) Yes, one information quest (with a stand-in route until
   T1). (b) All five fetch items. **Recommend (a):** it is the owner's "or give them the information", and it ties the tech
   rooms into the case.
4. **Two new board columns, Wants and Traces.** (a) Yes, after a divider, counted in "k of n found" but not in the full-row
   check. (b) Traces go into Has (no new column; Has rows grow by one each) and wants show only as the row's quest badge.
   **Recommend (a):** clearer, and the count tip keeps meaning "no room for a sign".
