# Eldritch Hacker lodge: deduction mission plan (rev 8.1, minors folded)

Status: **plan only, rev 8.1 (minors folded): rev 8 with round 2's fifteen minors
(`missions/reviews/EH_LODGE_R7_R1.md`, R2-m1 to R2-m15) applied and `DOOM_BAR_DESIGN.md` rev 3 (a4702cb59)
picked up.** The per-revision notes are at the end ("Revision history"). The plan applies the owner's answers of 2026-12-02
(`missions/EH_LODGE_OWNER_ANSWERS_2026-12-02.md`, binding; Q11: every log is ops-log) and the L0 probe results
(`missions/SPIKE_L0_PROBES.md`, ae1989011; P1 to P7 answered; the gated probes are P8 to P10, §19 L0). Engine
line numbers were read at HEAD 6a8b515f5 (`deduction_case.rb` as `dc:`). No game files are written by this plan. Working
title **"Members' Night"** (placeholder). Written against the deduction plan
(`DEDUCTION_IMPLEMENTATION_PLAN.md`, "the plan") as amended by the user's sign-off
(`SIGNOFF_ANSWERS_2026-12-02.md`, S1 to S20). Section numbers such as §3.4 are the plan's.

The bar: **fun, engaging and fair, not hard.** Players should feel clever, find their own way in, and
enjoy the cosmic-horror flavour. Every name is a placeholder until the universe-bible pass.

Contents: 0 Owner answers and playtest lessons · 1 Premise and stakes · 2 Cast and mechanics parity ·
3 Rooms · 4 The case · 5 Clue routes and the DL8 check · 6 Needs, levers and kit · 7 Favours · 8 Verdicts
and close · 9 Tamper and recovery · 10 Stakes and the end game · 11 Ending and debrief · 12 Learning aims ·
13 Walkthroughs · 14 What makes this fun · 15 Gaps · 16 Risks · 17 Decisions (answered) · 18 Later (cut
from v1) · 19 Build slices and model routing · 20 Art asks · 21 Questions for the owner, and the ones settled here.

---

## 0. Owner answers and playtest lessons

### 0.1 Owner answers (2026-12-02, binding)

Source: `missions/EH_LODGE_OWNER_ANSWERS_2026-12-02.md` (verbatim, with BE0's reading). Ids match
`EH_LODGE_DECISIONS_DIGEST.md`. A coordinator note of the same day adds that Q11 binds every lodge log.

| Id | Answer | How the plan follows it | Sections |
|---|---|---|---|
| ap3 | Approve; "if the server refuses, show MISSION ENDED?" | Engine-wide and held for the owner's own yes (AP-3). BE0's reading: offline keeps the retry and the credits; a server refusal (4xx) shows "MISSION ENDED" with no "complete". The lodge adds nothing of its own: its credits ride whatever lands | §11 |
| q11 | Stands | Every lodge log is the **ops-log** minigame (`ops_log_terminal`, `logSource: "door_controller"`), never `log_filter_terminal`, until E8. That covers the office door controller and the vestry reader's panel (an ops-log with its own source, `vestry_reader`, rev 8 m2: ops-log rows are stored per source id, `ops_log.rb:371-377`, so a shared source would show the office's hall rows in the vestry). Fixture A's relabelled badge log is not copied. Any log that grants on a flag sets `flagCue: true` or its own `instructionText` | §3, §5.1, §6.2 |
| headshots | Keep | Every suspect, witness and the handler needs `assets/characters/<key>_headshot.png` for the board's cards (`utils/npc-headshot.js`); listed as art | §20 |
| go_back | Keep both | The board's final-call confirm keeps "Go back"; the lodge does not use the final call (`when: "anytime"`), so its confirms are ink confirms with "Not yet" first, and the engine's own confirms (first punch, tide gate) use `gameConfirm` with the safe button named | §8 |
| eh_credits | Outside | Eldritch Hacker is outside the SAFETYNET campaign: `creditsTheme: "cyber"`, and the lodge sets its own neutral ticker | §11 |
| d1 | (a) | Placeholder names now | — |
| d2 | (a) | Guilty count not stated; each call answered at once | §4 |
| d4 | (a), "wrong worse than right" | All five verdict kinds. Every naming raises the tide; a mistake (a wrong call or a vouched-for cultist) by +27 against +1 for a right call (rev 8, M1), so one mistake stirs the circle, two bring the robes and three reach the rite's offer (on a rises-first order: three mistakes after two innocents vouched first stop at 98 and never offer it, §10.1), and a guesser goes below to a stronger rite | §8.1, §10 |
| d6 | (a) | A short fight sized by the calls, ended at the tide gate. Rev 8 (m11): a solved case also gets one short telegraphed wave at the dim tier before the gate, pending the owner's confirmation (§21 O1) | §10.2 |
| d7 | **(b), changed**: a HUD doom/tide bar with trigger points, hastened by actions, optional slow drift | The lodge authors data for the reusable bar in `DOOM_BAR_DESIGN.md` rev 3 (a4702cb59): a `doom` block with `sources`, three thresholds, a drift whose own rise is capped (`until: 35`, so at most +12 with `start: 23`), `pauseIn`, `showWhen: "eh_briefing_done"` (the design's Q12, pending the owner; its recommendation), and the finale tiers read from `doom_level` / `doom_threshold_<id>` as hidden variants; the build is the design's packet DB-I. The foyer's brass tide board becomes a diegetic mirror of the bar | §10.1, §10.2 |
| d12 | (a), "deep deadpan voice, Patrick Warburton-like" | A new Eldritch Hacker handler; TTS style: deep, slow, dry, deadpan, unimpressed by horror. The style string describes the qualities and names no real actor | §2.3, §19 |
| d15 | **(b), changed**: accept the leak | One sigil knot that names the bearer; the five-copy branches are cut. Randomised clue holders are a later, replayable mission type | §8.3, §18 |
| d16 | (a), "name at any time; a door is not a clue" | Naming stays `anytime`. Clues come from content: what a bag, briefcase, phone or log holds, and what people say about each other (tattoos, things they carry, where they were). Every suspect now has one gossip topic, open after one small-talk topic (rev 8, M5), in a ring that mixes marked and unmarked grants across guilt (M3). No grant fires on a door or lock opening (§5.3 condition 14) | §5.1, §5.3 |
| d17 | (a), "fight at any point; starting one is naming" | Combat is on all night. The first punch on a calm suspect opens a confirm, "Not yet" first, naming the cost; confirming records a `ko`-kind verdict at once and starts the fight. The tide rises through that naming's outcome list (per DOOM_BAR_DESIGN Q6), never twice | §8.1, §10.1, §15 |
| d19 | (a) | Vouching for a cultist raises the tide; it does not force the close. Nothing forces it: the `rite` threshold **offers** the close once and can be declined, the handler's hub is the second close route (doom rev 2, DB16), and vouches count toward no forced close | §8.2, §10.1 |
| d20 | **(a), changed** | New art for the final monster and a new area attack ("the dread wave"). Generation is asked through BE0 first | §10.2, §20 |
| d21b | (a), "several approaches, little punishment; expose the existing tools" | Three carries each stay; the keylogger (on separate unlocked docks, rev 8 M4), the QR card (a bonus route with capture proofs, M6), the lure's landing page and dropped-item distractions become alternative routes (§6.4). Caught snooping costs influence only, never tide, and never shuts a gossip topic (M5) | §6 |
| d22 | (a) | Phones show their contents; feeds stay on the library PC | §5.2 |
| d23 | **(a), changed**: unlimited, from the fridge mechanism | The bar's fridge dispenses cake or pizza without limit (`lib/break_escape/dispensers.rb:41-55`); Gwen's twelve-cake plate is cut. The carries stay, because food draws people only inside one room | §6.1 |

### 0.2 Lessons from the blind playtests, as rules for this mission

From `reviews/P10_BL_RESULTS.md` and `reviews/final_R1.md`; each is a build check.

| Lesson | Rule here | Where |
|---|---|---|
| A confirm before every verdict-making choice | Accuse, report, vouch, the sigil choice, the first punch and the close each go through one confirm step that names the member and the cost, with **"Not yet" first** (README "Lessons from the fixture reviews"; DL40 must be quiet) | §8 |
| Board marks are notes | `strings.notesHow`: "Marks in your notebook are only notes. To name someone, tell them to their face or report them to your handler." The handler's status line shows the notes reminder whenever anyone is unnamed (final_R1 R1-F7), not only when all are | §4.3, §8.2 |
| Case end and mission end | `debrief.finishGoesOnLine`: "Finish closes your case file. The way below opens; the night isn't over." The mission ends only at the tide gate, with the credits | §8.2, §11 |
| Flag cues on logs | The door controller and the vestry panel are ops-log with `flagCue: true`; a cell that waits on a flag says so in the log | §3, §6.2 |
| Every clue findable | Every one of the 17 cells has at least two routes, one of them reachable without the lockpick; a scripted run reaches all 17 (§19 slice L9); contained clue notes are `takeable: true` | §5, §19 |
| No early close | "Go below" is never on the handler's opening knot; it appears once the player has made one call (any of the server counts above 0), or once the tide has passed its `rite` threshold; always with its confirm. Rev 8 (m6): the 9-cell condition is cut, because no global counts the cells held | §8.2 |
| Truth-only grants | A grant sits only on a true thing seen or said truly: a "show me", a gossip topic, a record, a device's contents. A claim, a lie or a rumour never grants a cell (S12). Amended by the mistakes-cost plan 6.1: no confirmed source and no narrator line states anything false; hearsay is reported speech and may be false, and never carries a `deduction` block | §5 |
| Mechanics parity | Every new tool and topic has the same shape for all five: one gossip topic each (the same gate), the same raffle card and interest weight, the same first-punch confirm, the same fridge numbers | §2.2, §6.4 |
| The nudge must not lean | The nudge's "how" line (count or card) is checked per suspect in the persona run: a guilty and an innocent each get both kinds somewhere in the play matrix | §19 |
| A narrated true clue can read as a lean | The handler never recites a profile rule over a clue ("There's only one"); the sigil knot asks "What do you want to do?" (final_R1 R1-F6) | §8.3 |

---

## 1. Premise and stakes

**The place.** The **R'lyeh Society for Oceanic Antiquities** (placeholder) is a respectable learned
society with a lodge in a converted Victorian seamen's chapel on a cold stretch of coast: lectures, a
library, a bar, a members' forum and a door system a volunteer installed. Inside it meets **the Drowned
Star** (placeholder), a Cult of Cthulhu that uses the Society as its public face. The Society outside and
the cult inside gives the "who here is really one of them?" question (the user's "Cult of Cthulhu and/or
Society").

**The night.** The Society's open Members' Night. A guest lecture on drowned reefs is running in the Great
Hall, the bar is open, new members are being shown round. At **21:13** the lodge's tide bell rang for the
turn of the tide, and the handler's sensor saw the vestry door open. Tonight the inner circle means to
hold a rite in the flooded undercroft. The player arrives at 21:30 (`gameClock` start "21:30", rate 1, no
anchors: the clock is flavour only, §10.1).

**The player** is a SAFETYNET Eldritch Hacker field agent posing as a prospective member, with a phone to
the handler (placeholder: a new Eldritch Hacker handler), a lockpick set, a fingerprint kit and a
field notebook (the board; LODGE_FIX_PLAN P6: the RFID cloner joins the kit when G17 lands).

**The job.** Five members are under suspicion. The handler's field brief (the profile card) says what
marks one of the circle. Find who fits, name them, then go down and stop the rite.

**Stakes, told up front** (`disclosure: "brief"`, `rigidity: "costly"`, the Eldritch Hacker default, S5).
They say exactly what the server counts (§10, `record_deduction_verdict!`, dc:356-391): `briefText` "Every innocent you
name warns the circle and brings the tide in sooner, and what rises will be stronger for it. Vouch for a
cultist and they walk into the circle, and the tide comes in just as fast. Start a fight with any member and
you have named them. Every cultist you name is one fewer voice at the rite. Watch the tide." (rev 8: "any
member", m8, because witnesses are `koImmune` and not suspects; "just as fast", because a vouch and a wrong
call now cost the same, M1)
(The HUD bar, §10.1, shows the tide; the foyer's brass board repeats it.) Every call moves the
tide a little and a wrong one a lot (d4); the brief says so.

---

## 2. Cast and mechanics parity

Varied in heritage, age and look; no type cast to guilt. Each suspect has a harmless secret they would
rather you did not find, so evasiveness never signals guilt.

### 2.1 Suspects (`social.deduction.suspects`)

| Id | Name, age, heritage, look | Role at the lodge | Secret | Truth |
|---|---|---|---|---|
| `ded_l_quayle` | **Prof. Harriet Quayle**, 68, white English; silver bob, tweed, walks stiffly (her cane is with Gwen) | Society chair; introduced the speaker, then retired to the library (m7) | Standing down as chair (true, and cover) | **Cultist**: Sworn (the sigil), also Tidemarked |
| `ded_l_menon` | **Ravi Menon**, 34, British Indian; blazer over a band T-shirt, lanyard | Volunteer webmaster and AV, runs the forum | Shares the forum's DeepOne login with anyone who asks | Not a cultist |
| `ded_l_oduya` | **Delphine Oduya**, 47, British Nigerian; patterned headwrap, glasses on a chain | Antiquarian book dealer, benefactor | A tax-shy cash sale (true, and cover) | **Cultist**: Scribe (DeepOne and a Codex leaf) |
| `ded_l_wrona` | **Tomasz Wrona**, 56, Polish; grey beard, cable-knit, tattooed forearms, pipe | Harbour pilot, long-time member | Drinking from a flask while on call for the night tide | Not a cultist |
| `ded_l_hargreaves` | **Mei Lin Hargreaves**, 24, British Chinese; round glasses, cardigan, canvas tote | New member, folklore PhD student | Photocopied a restricted Codex leaf for her thesis | Not a cultist |

Two of five are guilty; the brief does not say how many (D2).

### 2.2 Mechanics parity (the fairness rule)

**Suspects share the same mechanics, not just the same tone.** No structural difference between suspects
may line up with guilt: a player who studies *how* a suspect is built (what is locked, what costs
influence, who refuses what) must learn nothing a clue would not tell them. Every suspect has exactly:

| Mechanic | Every suspect (same shape, same numbers) |
|---|---|
| Ink beats | An opener; **three small-talk topics, all free, none grants**; one **"show me"** (free the first time, grants exactly one cell: a true thing you see); one **gossip topic** about another member (rev 7, d16; rev 8, M5: offered once the player has asked that member one small-talk topic, with no influence number, and still offered when the member is wary; grants exactly one true cell about that member, always one already in the opening set, §5.1); one **refusal** of the same shape ("What's in the bag?" → a polite no); a favour ask; a trust beat; an accusation knot (ask, then a confirm with "Not yet" first); a wary branch |
| Influence | Same starting influence (50); caught snooping sets that member's wary flag, with no influence cost (nobody here has an influence global). Influence gates no topic and no cell (M5), so a fumbled approach never shuts a route; it only sets the tone of the member's lines (the wary branch). The same for all five |
| Wary path | Each turns wary when caught at their post (`npc_caught_at_post`, all five fire it) and has the same wary lines count; a wary suspect still shows, still gossips and still asks the favour |
| Witness topics about them | **Exactly one** witness topic per suspect, charged the same, granting one cell (Kwame → Quayle's tattoo, Kwame → Wrona's terrace, Gwen → Hargreaves's vestry corridor, Siobhan → Menon's DeepOne, Siobhan → Oduya's DeepOne) |
| Bag | One bag each, the **same brass luggage lock** (lockpick), at the owner's post in an open room, reachable in that owner's window (§5.2) |
| Phone, if placed | A placed phone (type `phone`, not takeable, PIN-locked, clues in its `contents`, N2) **charges beside its owner's post** and is safe to open only in that owner's window: same 4-digit PIN shape (a day and month from a Tidings post), the same lock-screen hint "day and month", `maxAttempts: 3` per opening of the pad (r1: no lockout, the engine has none). Pocket phones are never reachable |
| Needs and window | One or more needs, plus the same `hunger` need for all five (rev 7: the fridge food's need); **one window that takes them from their bag** (and phone, if placed); and **the same lever menu** (§6.1): (1) **three carries**: three things of theirs, each labelled with their name (one lying about, one in Gwen's lost property, one in Kwame's), any of which the player sets down in their room for them to carry through exactly one door to where it belongs, about 28 s away; each thing works once (it is put away for good); (2) **fridge food**: cake or pizza from the bar fridge, unlimited, the same numbers for all five (and Siobhan), a short break inside the same room; (3) **the raffle QR card** (rev 7, §6.4): the same shared card and the same interest weight for all five, carried to the drum in the foyer (rev 8, M6: a bonus route, not one promised per member). Every suspect is also in exactly one **pair** that two carries can empty together |
| Kit routes (rev 7, rev 8) | The same alternative kit for all (§6.4): the QR card can capture any member's portal login (each login grants only that member's `online` cell); no suspect's own device takes the keylogger (its two plant points are Menon's AV-desk dock and Siobhan's keyboard, separate unlocked objects beside the locked AV laptop and PC; see allowed differences) |
| Favour | One each, errand in the cloakroom, a reward for all, a backfire only on the guilty (server-held) (§7) |
| Verdict routes | The same five kinds through the same routes (§8.1), each with the same confirm shape; the same first-punch confirm for all five (d17) |
| Credits and debrief | One line per outcome for every member (DL32(c)) |

Allowed differences, none aligned with guilt: cell count (Quayle 4, Wrona 4, others 3: one guilty and one
innocent each way, DL21 quiet); a placed phone (Oduya and Hargreaves: one each way, each beside its owner);
needs counts (Menon 4, Oduya and Hargreaves 3, Quayle and Wrona 2, each counting the shared `hunger`: mixed); pair partners (the bar pair is Oduya and Wrona, the library pair Quayle and Hargreaves: one guilty and one innocent in each; Menon pairs with Siobhan, a witness, and that pair works only once the office has loaded, §6.1 and G17: the gap comes from Siobhan's locked room, not from Menon); the AV laptop (Menon only,
innocent), and with it the keylogger dock on his side of the case (rev 7, rev 8 M4; the other dock is
Siobhan's keyboard, a witness's); Menon's raffle carry (rev 8, M6: the drum is in the foyer, so his carry
crosses one door and the four others' cross two; P6 measured two-door carries inside the same 20 to 40 s band;
the difference comes from his post in the hall, which the player can see, and the four two-door members are
two guilty and two innocent); gossip (§5.1: each suspect speaks about
one other in a single five-member ring; who speaks, whom they speak of, and whether the grant is a cult sign
all mix across guilt, rev 8 M3); vestry enrolment (Quayle guilty, Menon innocent, Siobhan a witness); `unlockFact` slot of the
favour (§7: guilty {online, where}, innocent {online, online, where}). Reviewers check every suspect's row
against this table (npc-dialog-review: line counts, register, topic counts, which beats grant).

### 2.3 Witnesses and others

| Id | Name, age, heritage, look | Post | Job in the case |
|---|---|---|---|
| `ded_l_steward` | **Gwen Pryce**, 63, Welsh; cardigan, keys on a ribbon | Foyer desk and cloak hatch | Witness (Hargreaves's topic); keeper of the cloakroom; lever target; gives one lost-property item per member and Siobhan, and points the player at the bar fridge's food (§6.1). **Cannot be pressed** (n14): her ink has no press beat, so her keys route is the only thing a wrong call costs her |
| `ded_l_barman` | **Kwame Mensah**, 41, Ghanaian British; waistcoat | Bar (servery folded in) | Witness (Quayle's and Wrona's topics); points out three glasses to dust, alike (§6.2); takes any lever item to pass on (§6.1); **the one pressable witness** (§3.3; T1, §9) |
| `ded_l_secretary` | **Siobhan Doyle**, 36, Irish; headset, staff RFID card on a clip | Secretary's office | Witness (both DeepOne topics; her post is the closed office, so DL8 does not count her, n15); gatekeeper (P10); her card is cloneable, her print is enrolled |
| `ded_l_handler` | The handler (placeholder; d12: a new Eldritch Hacker handler, voiced deep, slow, dry and deadpan, a man in his fifties who is never impressed by the uncanny; the TTS style string describes those qualities and names no real actor), a phone NPC (`npcType: "phone"`) in the **foyer's `npcs`**, not a top-level entry (B1: top-level `phoneNPCs` is a validator error, `scripts/validate_scenario.rb:4685-4691`; top-level `npcs` is invisible to the server, `game.rb:5719-5726`) | Player's phone | Brief, reports, the sigil choice, the warned close (`#verdict_close` only; it unlocks nothing, §8.2). An opening-room NPC for DL8, so it grants no fact and gives no code |
| `ded_l_secretary_line` | Siobhan's desk line, a phone NPC in the foyer's `npcs` (the lodge phone dials it) | Player's phone, from the lodge phone | The pretext call only (§6.3): no topics, no grants; the key-safe code is on one line gated on the pretext passing (§5.3 condition 1) |

Witnesses are `koImmune: true` (DL6). Hidden hostiles, named by role (DL32(b)), all away from the social
rooms: `ded_l_robed_doorman_1`, `_2` (vestry stairs), `ded_l_robed_figure_1`, `_2` (undercroft), and the
three manifestation variants (§10).

---

## 3. Rooms

Nine rooms plus the end-game undercroft, crossable in under a minute. Five are open from the start (the
opening rooms of DL8); three are behind a lock the player chooses how to beat; the sea steps and the
undercroft open only at the close.

```
                 [ Vestry ]──stairs (NPC-only)──▶[ Undercroft ] (end game)
                     │ biometric reader                ▲
                     │                                 │
                     │                          [ Sea steps ]
                     │                                 ▲ sea door (NPC-only)
 [ Library ]──[ Great Hall ]──[ Bar ]──────────[ Terrace ] (outdoor)
                     │
 [ Secretary's ]──[ Foyer ]──[ Cloakroom ]
   office (RFID)     (start:    (hatch: lockpick or Gwen's keys)
                      key safe)
```

| Room | Open? | What is here |
|---|---|---|
| **Foyer** (start) | Open | Gwen's desk and cloak hatch; on the desk, three things left for members (the first-edition catalogue, a rolled tide table "for Capt. Wrona", a copy of the speaker's book: lever items, §6.1); behind the desk, Gwen's lost property (one lever item for each member and Siobhan, in her `itemsHeld`, §6.1); on the desk, a stack of five Members' Night raffle cards with a QR code (rev 7, §6.4), and beside the desk **the raffle drum** (`accepts` the raffle cards; rev 8, M6: moved from the hall); the visitors'-book stand by the front door (`accepts` Siobhan's three things, f2); the board (`case-file`, `mode: "deduction"`); the guest PC (`mail_terminal`, phishing and landing page); the lodge phone (dials Siobhan's desk line: the pretext call); **the key safe** on the wall (`pin`-locked container holding a spare staff card, M1); the AV cupboard at the far wall (`accepts` Menon's three things); the notice board (alarm company name; a harbour-pilots photo); **the brass tide board**, a diegetic mirror of the HUD tide bar (§10.1) |
| **Great Hall** | Open | The lecture and its lectern (the lecture is a recording and a slide show: no speaker NPC uses the lectern); beside it a side table (`accepts` Quayle's three things, n4); the signing table (`accepts` Hargreaves's); the Society's display case (`accepts` Oduya's); the pilots' tide clock by the sea window (`accepts` Wrona's; rev 6, moved from the terrace so that the carry's destination is always loaded); Menon's AV desk with the AV laptop (password-locked, a plain locked device), **the AV desk's keyboard dock** beside it (unlocked, `workstation: true`, owner Menon: the keylogger's plant point, rev 8 M4, §6.4) and his laptop bag; a window with the green glow (§14) |
| **Bar** | Open | Kwame; glasses to dust; the kettle (tea and coffee needs); **the bar fridge** (rev 7, d23: an `undercounter_fridge` dispenser, cake or pizza without limit, one held at a time; no `affordance`, so no NPC uses it as a source, §6.1); left on the bar, the speaker's notes, his slide clicker and the sign-in sheet (lever items, §6.1); Kwame's lost-property shelf behind the bar (one lever item for each member and Siobhan, in his `itemsHeld`); Oduya's stool with her briefcase and, on the shelf beside it, her phone charging; Wrona's stool with his duffel |
| **Terrace** | Open | Smokers' bench (`fresh_air`); the sea door down to the sea steps |
| **Library** | Open | Catalogue PC (`osint-workstation`: the forum and "Tidings"); Quayle's armchair and handbag; Hargreaves's desk with her tote and her phone charging; the copier |
| **Secretary's office** | **Locked**: one lock, RFID, `requires: "lodge_office_card"` (Siobhan's card and the spare in the key safe carry that `card_id`; M1, the server checks one lock type per room, `game.rb:5254-5275`) | Siobhan's PC (membership roll; password-locked, a plain locked device), **a desk drawer** beside it (an unlocked `container`, so the office alone gives the PC's password: a sticky note in her handwriting holding it, R2-m1; no fact and no `revealsFacts`, the note is the password and nothing else) and **her keyboard** beside the PC (unlocked, `workstation: true`, owner Siobhan: the second keylogger plant point and the second way to the password, rev 8 M4, §6.4); the door controller (`ops_log_terminal`, `logSource: "door_controller"`, `flagCue: true`; q11) |
| **Cloakroom** | **Locked hatch**: lockpick, or Gwen's keys | The five favour errand items (§7). No evidence |
| **Vestry** | **Locked**: biometric reader (enrolled: Quayle, Menon, Siobhan) | The reader's own log panel (rev 7, q11: an `ops_log_terminal`, `flagCue: true`; rev 8, m2: its own source, `logSource: "vestry_reader"`, declared in `logSources` with `where: { "objects": ["<the vestry reader's id>"] }`, `scripts/scenario-schema.json:369-391`, so it shows the reader's rows only and none of the office's hall rows); beside it the reader's small display (a plain object whose `textVariants` show the player's live print row, §6.2; it grants nothing); the robing chest (officers' robes, unlocked inside); the Codex lectern (lore, §14); the stairs down |
| **Sea steps** | **NPC-only**: `lockType: "rfid"`, `requires: "lodge_sea_seal"`, a card that exists nowhere | A wet stair; opened only by `stakes.onClose` when `eh_sea_door_known` (§8.2) |
| **Undercroft** | **NPC-only**: `lockType: "rfid"`, `requires: "lodge_rite_seal"`, a card that exists nowhere | The rite; hidden manifestations and robed figures; the tide gate (`esd-pushbutton`). Opened only by `stakes.onClose` (§8.2) |

**Why NPC-only RFID (N4).** A lockpick opens every key lock (plan §8 "A door only an NPC may open"), so a
key-locked stair would let the player walk into the end game mid-case. The pattern is fixture A's sanctum
(`scenarios/test_social_deduction_a/scenario.json.erb`, `requires: "a_sanctum_seal"`): no card with that
id anywhere, so neither the lockpick nor the RFID cloner opens it; the validator's "no item opens" warning
is expected and an ERB comment says so; `lockedHint` shows only for key locks, so a door sign carries the
hint ("Members of the inner circle only").

**What is loaded (rev 6, the spike).** Rev 5 called the open rooms "always-loaded neighbours"; they are not.
A room loads only when the player first opens a door into it (`doors.js:1031-1041`; a door an NPC opens loads
nothing for the player); until then its objects and NPCs do not exist for the needs system, so a carry to an
`accepts` object there never starts and gives no sign (spike game 726). The player starts in the foyer and
reaches the library and the bar only through the Great Hall, so **the foyer and the hall are loaded before the
player can drop a lever item in any suspect's room**. Every `accepts` object is therefore in the foyer or the
hall, one door from its drop room and on the player's way in: library and bar carries go to the hall, the hall
carry (Menon) to the foyer (§5.3 condition 12). The terrace loads only once the player opens the bar's terrace
door, so it holds no `accepts` object; the office loads only once the player gets in (G17). Every lever carry
crosses exactly one door each way (the raffle's carries to the foyer drum are the exception: two doors for four members, one for Menon, §6.4), and every suspect's leash includes the room its `accepts` object is in. Every `accepts` object is plain furniture with
`accepts` and nothing else: no `satisfies`, nobody's `needsHome`, never `use`d by any NPC, so it is never busy
(N3). The office and vestry are
`needsPrivateTo` Siobhan and nobody (no suspect has a vestry routine: a routine there would ship and point
at its owner). Lighting: warm hall and bar, motion-sensor office, cold flickering vestry, undercroft lit by
the rite and the player's lamp; the hall window's green glow steps down with right calls (§14).

---

## 4. The case: board settings

```jsonc
"deduction": {
  "title": "Members' Night",
  "verdictNoun": { "guilty": "Cultist", "clear": "Not a cultist" },
  "markedLabel": "cult sign",
  "suspects": ["ded_l_quayle", "ded_l_menon", "ded_l_oduya", "ded_l_wrona", "ded_l_hargreaves"],
  "slots": [
    { "id": "where",  "label": "Where they were when the vestry opened (21:13, the tide bell)", "perSuspect": "exactlyOne" },
    { "id": "online", "label": "Who they are online", "perSuspect": "exactlyOne" },
    { "id": "have",   "label": "What they have",      "perSuspect": "oneOrMore" }
  ],
  "guiltyCount": null,           // D2
  "nudge": true,                 // settled
  "verdicts": { "allowed": ["accuse", "report", "act", "ko", "trust"], "when": "anytime", "reveal": "now" },
  "earlyCollapse": { "maxGuilty": 0, "minOpen": 0.5 },   // the defaults; D16
  "stakes": { "rigidity": "costly", "disclosure": "brief", "retry": 0, ... }   // §10
}
```

### 4.1 Clues (count in the whole case; ✦ marked, shown as "cult sign")

| Slot | Clue id | Label | Count | Held by (truth) |
|---|---|---|---|---|
| where | `at_vestry` | At the vestry door | 2 | Quayle, Hargreaves |
| where | `in_hall` | In the Great Hall | 2 | Menon, Oduya |
| where | `on_terrace` | Out on the terrace | 1 | Wrona |
| online | `posts_as_deepone` ✦ | Posts as DeepOne | 2 | Menon, Oduya |
| online | `own_name` | Posts under their own name | 2 | Quayle, Hargreaves |
| online | `not_on_forum` | Not on the forum | 1 | Wrona |
| have | `drowned_sigil` ✦ | The Drowned Star sigil | 1 | Quayle |
| have | `wave_tattoo` ✦ | Wave tattoo | 2 | Quayle, Wrona |
| have | `codex_leaf` | A Codex leaf (or a copy of one) | 2 | Oduya, Hargreaves |
| have | `hip_flask` | Hip flask | 1 | Wrona |
| have | `lodge_keys` | Lodge spare keys | 1 | Menon |

**17 cells:** five `where`, five `online`, seven `have` (Quayle 2, Wrona 2, Oduya 1, Menon 1, Hargreaves 1).
DL21 quiet (guilty {2,1}, innocent {2,1,1}). Cell ids name suspect and slot only
(`lodge_<s>_where`, `lodge_<s>_online`, `lodge_<s>_have_<n>`, DL32(a)).

### 4.2 Profiles (S2's "always guilty" combinations)

| Id | Label | Text (brief and board) | Rule |
|---|---|---|---|
| `sworn` | Sworn | "Anyone who carries the Drowned Star sigil is sworn to the circle." (m2: no number) | `{ "has": "drowned_sigil" }` |
| `scribe` | Scribe | "Anyone who posts as DeepOne **and** holds a leaf of the Codex, or a copy of one. The DeepOne login has been shared, so the handle alone proves nothing." | `all` of `posts_as_deepone`, `codex_leaf` |
| `tidemarked` | Tidemarked | "Anyone with the wave tattoo who was at the vestry door when the tide bell rang at 21:13 and it was opened." | `all` of `wave_tattoo`, `at_vestry` |

Each two-sign profile has an innocent partner-holder (Menon the handle, S16; Wrona the tattoo; Hargreaves
the leaf), so one match never proves anything.

**Truth check.** Quayle: sigil → Sworn (also tattoo + vestry → Tidemarked); `solution` `sworn`. Oduya:
DeepOne + leaf → Scribe. Menon: DeepOne, keys only → clear. Wrona: tattoo but terrace, not on forum, no
sigil → clear. Hargreaves: vestry but no tattoo; leaf but own name → clear (fails two profiles on one
clause each: the debrief's teaching card).

### 4.3 Other settings

- **`closeRoute`** "How this case closes: message your handler when you're ready to go below. Anyone you
  haven't named stays in the circle." **`closeHint`** "Every member has a verdict. Message your handler
  when you're ready to go below."
- **`tamperText`** "Someone has been at the evidence. Your notebook shows what was lost."
- **`strings.stakesCostly`** "Stakes: a wrong call will change what you can do next. Every innocent you
  name, every cultist you vouch for, and every fight you start brings the tide in sooner." (begins with
  §6.3's Text, DL9).
- **`strings.notesHow`** (rev 7, playtest lesson) "Marks in your notebook are only notes. To name someone,
  tell them to their face or report them to your handler."
- **`debrief.finishGoesOnLine`** (rev 7) "Finish closes your case file. The way below opens; the night
  isn't over." (`finishEnds` is false at this close, §8.2, so this is the line shown; `finishEndsLine` is
  not set.)
- **`strings.debriefNamedByFight`** (rev 8, m9; a new strings key that EP1 adds, §8.1) "Named by starting a
  fight." A `ko` verdict recorded at the first punch may never reach a knockout, so the debrief card says how
  the member was named, not that they were knocked out. **`strings.fightConfirm`** carries §8.1's confirm text.
- **`creditsTheme: "cyber"`** and a neutral ticker (eh_credits: outside the campaign).
  `noBlameAllRight` "Every name matched the evidence. The circle is short of voices tonight."
  `noBlameWorkedOut` "You saw them for what they were. Naming them is what stops them."
- **Scoring** `tasks`; `solvedTask` `lodge_case_solved`; `scoreLine: true`.

---

## 5. Clue routes and the DL8 check

Rules: at least two routes per cell through different systems; clues come from **what a lock hides**,
not the unlock (S3), and **never from a door or lock opening** (d16: a picked briefcase pays through what
is inside it; §5.3 condition 14); **truth only** (S12); every cell findable by a player without the
lockpick, through some route (playtest lesson, §0.2). **What a post or a claim *says* never grants; that a post
exists under a handle, with its metadata, is a record** (n7). So a suspect's own "show me" of a true
visible thing grants (her tattoo, her forum admin page, her photocopy), an O route reading which handle a
post went out under grants, and a timestamped photo is a record (S12's sigil-in-a-photo case). Feeds carry
hints and PIN material only (settled D8).

Systems: **T** witness topic · **G** gossip: a suspect's topic about another member (rev 7) · **S**
"show me" · **C** container or pickup (`revealsFacts`) · **P** a PC or laptop · **Ph** a placed phone ·
**O** OSINT (catalogue PC, post metadata) · **M** phishing → found-account mailbox highlight · **Q** QR
capture → that member's forum account (rev 7, §6.4) · **K** keylogger capture → a device's password
(rev 7, §6.4) · **L** the door controller (ops-log) · **B** the vestry reader's panel (ops-log) · **R**
records (membership roll, printout, notice-board photo) · **Fv** favour.

### 5.1 Route table (40 routes, plus one favour per suspect, five gossip routes and five QR routes)

| Cell | Clue | Routes | Opening? |
|---|---|---|---|
| Quayle where | at_vestry | **L** door log: vestry reader "print accepted: H. Quayle, 21:13" (office) · **B** vestry panel, same row (vestry) | No |
| Quayle online | own_name | **O** her signed forum posts · **R** membership roll (office) · **Q** her portal profile after she scans a raffle card · **G** Wrona: "Not on the forum myself, but Kwame pins the professor's posts behind the bar. 'Prof. H. Quayle', every one. Never a handle." | Yes (O, G) |
| Quayle have | wave_tattoo ✦ | **S** she rolls back a cuff · **T** Kwame: "Saw it when she rinsed a glass" | Yes |
| Quayle have | drowned_sigil ✦ | **C** her handbag: a sigil ring (library; tea window) · **C** robing chest: her name-taped robe, the sigil embroidered under the collar (vestry) (m1) | No |
| Menon where | in_hall | **L** door log: hall door, his card in at 21:02, out 21:40 · **P** AV laptop recording: him at the desk at 21:13 (password) | No |
| Menon online | posts_as_deepone ✦ | **S** shows his forum admin page · **T** Siobhan · **G** Hargreaves: "Ravi posts as DeepOne. He told me himself when I asked who moderates." · **Q** his portal profile · **R** moderation printout on the copier (his print habit) · **M** his mailbox after the forum-host lure (the mailbox also holds the vestry reader's enrolment list, a hint, N3) | Yes |
| Menon have | lodge_keys | **C** his laptop bag (AV desk; his window) · **P** AV laptop: the key-loan log, "spare set: R. Menon" | No |
| Oduya where | in_hall | **L** door log: hall door, her card in 21:05, out 21:25 (the lecture break) (n4) · **Ph** her phone: front-row selfie stamped 21:13 | No |
| Oduya online | posts_as_deepone ✦ | **S** shows her sale notices posted as DeepOne · **T** Siobhan · **G** Quayle: "Delphine posts her sale notices as DeepOne. Ravi lent her the login. Most irregular." · **Q** her portal profile · **R** the printout: "DeepOne 21:30 from DELPHINE-PHONE" · **O** the live post's device metadata (§14, fun 1) | Yes |
| Oduya have | codex_leaf | **C** her briefcase (bar stool; her terrace window) · **Ph** her phone: the insurer's note "leaf 213 travels with you tonight" · **M** her mailbox after the collector's lure (her private address is only on the membership roll: route `room: lodge_office`, `_why`, G2) | No |
| Wrona where | on_terrace | **T** Kwame: "Tomasz was out with his pipe when the tide bell rang, just after ten past" (n4) · **L** door log: terrace door out 21:05, in 21:20 | Yes (T) |
| Wrona online | not_on_forum | **O** the forum directory has no account for him · **R** roll: "Online: none" · **Q** his portal profile: "Forum: none" | Yes (O) |
| Wrona have | wave_tattoo ✦ | **S** he pushes up a sleeve · **R** the harbour pilots' photo on the foyer notice board | Yes |
| Wrona have | hip_flask | **C** his duffel (bar stool; pipe window) · **C** set down on the terrace bench while he lights his pipe (a pickup in his `fresh_air` window, M12) · **G** Menon: "Tomasz keeps a flask on him, on call or not. Saw him top it up in the AV cupboard." | Yes (bench, G) |
| Hargreaves where | at_vestry | **T** Gwen: "Asked me for the loo just after ten past, came back up the vestry corridor white as a sheet right after the tide bell" (n4) · **Ph** her phone: "creepy door!!" photo of the vestry door, stamped 21:13 | Yes (T) |
| Hargreaves online | own_name | **O** her forum posts · **R** roll · **Q** her portal profile | Yes (O) |
| Hargreaves have | codex_leaf | **S** she shows her photocopy proudly · **C** her tote (library; coffee window) · **Ph** her phone: a photo of the photocopy · **G** Oduya: "That girl has been showing everyone a photocopied leaf of the Codex. Restricted, you know." | Yes (S, G) |

Every cell has two or more routes through different systems except one, with a `_why` on the route
(n3): **Quayle's sigil** (handbag and robing chest, plus her favour). Wrona's flask now has a gossip
route beside its two containers (rev 7). The sigil's shape is deliberate: a device
route to the sigil outside the vestry would let one place decide every suspect (§5.3's rule), so it stays
C and C. Every cell has a server-earned or checked route (DL30). The door-log flag grants Quayle, Menon,
Oduya and Wrona `where` at once (G8); each grant carries `condition: "!globalVars.deduction_faded_<cell>"`
(§9). Hargreaves is not on the door log: her print is not enrolled, so the vestry row reads "print not
enrolled, 21:14" and names nobody (M2). The log's one flagged anomaly is a non-suspect row: the caretaker's
card at the vestry corridor and the sea door one minute apart (a card is not a person). Both logs are
ops-log (q11) with `flagCue: true` and an `instructionText` ("Select the row that does not fit, press Flag it, then press CONFIRM."), so the player is told to flag the odd row and that the flag needs a CONFIRM (final_R1 R1-O1); the vestry
panel's odd row is the unenrolled print at 21:14, and its completion grants Quayle's `where`.

**Gossip (G, rev 7, d16; ring and gate redrawn in rev 8, M3 and M5).** Each suspect has one topic about one
other member, written alike: the same gate, the same length, one true thing seen or heard first-hand (a
printed post, a handle someone admitted to, a thing carried), one `#grant_fact`.
- **The gate (M5).** The topic is offered once the player has asked that member any one of their three
  small-talk topics (an ink visit count, the same for all five), with no influence number, and it stays
  offered when the member is wary. Rev 7's "influence 55 from a start of 50" could never be met (no small-talk
  topic grants influence), and being caught would have shut it for good, had it cost influence. DL8 counts the route, because
  its grant is gated only on that NPC's own questions (§5.3).
- **After a naming (R2-m10).** `lose_ally` closes a member's show-me and favour (§8.1), and **not their gossip
  topic**: it stays offered after any naming, the same for all five. Every gossip cell is an opening fact with
  other routes, so either choice is safe; only the parity matters.
- **The ring (M3).** One five-member cycle, so every member speaks once and is spoken of once, and no pair
  gossips about each other:

  | Speaker | Speaks of | Cell granted | Cult sign? |
  |---|---|---|---|
  | Quayle (cultist) | Oduya | `posts_as_deepone` | ✦ yes |
  | Oduya (cultist) | Hargreaves | `codex_leaf` | no |
  | Hargreaves | Menon | `posts_as_deepone` | ✦ yes |
  | Menon | Wrona | `hip_flask` | no |
  | Wrona | Quayle | `own_name` | no |

  - The two cultists: one gives a cult sign and one a plain clue; one speaks of a cultist and one of an
    innocent.
  - The three innocents: one gives a cult sign and two plain clues; one speaks of a cultist (Wrona of
    Quayle) and two of innocents.
  - Spoken of with a cult sign: one cultist (Oduya) and one innocent (Menon); with a plain clue: one cultist
    (Quayle) and two innocents.

  So neither who speaks, whom they speak of, nor whether the grant is a cult sign separates the guilty from
  the innocent. Rev 7's ring, in which
  exactly the three innocents granted cult signs, is withdrawn, and with it the "harmless to the circle"
  sentence.
- **Truth (S12, L-Q7), amended by the mistakes-cost plan 6.1:** no confirmed source and no narrator line states anything false; hearsay is reported speech and may be false (a hearsay item never grants a cell). The text below is the original rule, which now holds for confirmed sources only.
- **Truth (S12, L-Q7).** A cultist's line is true, and only a true line grants. Authoring rule: no suspect
  states a falsehood as fact; a denial is written as an evasion ("I couldn't say"), never as a false
  statement, so the rule also holds under the stricter reading "an NPC who lies never grants".
- **Every gossip cell is already an opening fact** (Oduya's and Menon's DeepOne, Hargreaves's leaf, Wrona's
  flask, Quayle's own name), so the topics add routes, not knowledge (§5.3). Quayle's tattoo loses rev 7's
  gossip route and keeps two (S, T).

**QR (Q) and keylogger (K) routes (rev 7, d21b; rev 8, M4 and M6; §6.4).** A member who carries a raffle card
to the drum signs in to the Society's members' portal on a look-alike page; the capture opens that member's
portal profile on the guest PC, which grants **only that member's `online` cell** (every `online` cell is an
opening fact). The raffle is a **bonus route**: each card is made out to one member (its `dropped` proof, §6.4),
but any member who sees a card carries it, and the drum serves one at a time, so a card can be spent on the
wrong member; no cell depends on it. The keylogger adds a
second way to two passwords (the AV laptop's and Siobhan's PC's), planted on a separate unlocked dock beside
each locked device; it adds no cell routes, only a way into P and R.

**Device clues sit in the device's `contents`, never in a trigger (r5, N2).** Every clue on a locked device
(the AV laptop's recording and key-loan log; Oduya's selfie and insurer's note; Hargreaves's door photo and
photocopy photo) is an item in that device's `contents`, and the route names the item, not the device. The
phones are type `phone` and the AV laptop type `laptop`, both in DL8's device list since X11 landed
(`closed_device`, `DEVICE_TYPES`, `scripts/validate_social/deduction.rb:2088-2094`, commit 3397e43a7), so the
built DL8 now counts a locked device as closed whichever way the route is written. **No locked device has a
`triggerOnInteract`:** the engine fires it on the first click, before the lock (`interactions.js:1108-1205`),
so a clue there would leak; DL25 warns today and X13 will make it an error for deduction cells (§15). The
server strips a locked container's `contents` until it is opened, so the `contents` layout is what keeps the
lock real in play. Never `allowEarly`.

**Phishing** uses the SE mail client on the foyer guest PC. A landed lure gives a found account; the clue
is a highlight in the mailbox (S3).
- **Menon's lure** (forum-host renewal with a landing page) needs no prep. His mailbox grants his `online`
  cell (M route) and holds **the reader vendor's "enrolment confirmed" email listing the three enrolled
  members: H. Quayle, R. Menon, S. Doyle** (N3). That is a hint, not a cell and not a code, so DL8 does not
  move; it is the payoff that tells the player whose print to lift. The defender beat follows (§6.3).
- **Oduya's lure** (a collector's enquiry) is offered only once her private address is known: reading the
  membership roll grants intel `se_intel_oduya_address`; her mail contact has `revealedBy:
  "se_intel_oduya_address"` (left out of the To list until then, `mail-data.js:58-71`), with
  `requiresIntelToAttempt` on the target as a belt (`phish-rules.js:631-655`). The route keeps `room:
  lodge_office` with a `_why`, because DL8 infers no room for `mail` (G2, closed).
- Neither lure is a guilt test.
- **The raffle look-alike** (rev 7) exists only in the capture's note: probe P4 found no landing-page object in
  the lab's QR route (the capture is the `npc_used` mapping alone), so rev 8 builds none. The notes are written
  with the lures on `opus48` (CVP). Its captures are authored fiction (`captures.js:11-15`).
  `social.captures.revealSecret` is on, because the keylogger's captures must show a password the player
  types (§6.4); every shown secret is invented.

### 5.2 Lock parity and comparable items (M5, DL32(f))

Every suspect has one bag with the **same brass luggage lock** (the Society hands them out at the door), at
the owner's post in an open room, opened by the lockpick in that owner's window: Quayle's handbag (library
armchair), Menon's laptop bag (AV desk), Oduya's briefcase (bar stool), Wrona's duffel (bar stool),
Hargreaves's tote (library desk). Container names are neutral ("Handbag", "Laptop bag", "Briefcase",
"Duffel", "Tote"); item names inside are neutral ("Ring", "Robe"), the meaning lives only in withheld
`revealsFacts` text (m12). Every suspect `itemsHeld` one "Member card" and nothing else.

**Phones (N1, r1, r2, N2).** Two placed phones, one guilty owner and one innocent (m6), each **charging
beside its owner's post**: Oduya's on the bar shelf by her stool, Hargreaves's on her library desk by her
tote. Both are written alike: `type: "phone"`, not `takeable`, `locked: true`, `lockType: "pin"`, the clue
items in `contents`, and no `phoneId`, `npcIds`, `text`, `voice` or `callId`. A click goes to the generic
container branch (`interactions.js:1957`), so the PIN pad and then the container view open; the phone-chat
branch (`interactions.js:2001`) never applies. Not `phone_friendface`: that type opens the Friendface feed
before any lock, and only from the inventory (R4 N2), so its lock and contents would be unreachable.
Each is safe to open in its owner's window, with the same 4-digit PIN shape (a
day and month from one of the owner's Tidings posts: Oduya's shop anniversary, Hargreaves's cat's
birthday) and the same lock-screen hint, "PIN: day and month" (DDMM), so a careful player never guesses
the order. Both set `maxAttempts: 3`, which counts per opening of the pad (`pin-minigame.js:4-7`); there
is **no lockout** (F-026: the cap is now set on both phones; r1: the engine has none, and nothing resets a lock on `npc_left_post`). The key safe is uncapped by choice, because the print kit shows four digits and the pretext call is one route among two. The window is
the soft one every bag has: the owner catches you (`npc_caught_at_post`: a bark and wary, no influence cost). Neither PIN appears
as digits in any text: the post gives a date ("Twenty years of Oduya Books today!", posted 9 June), the
player writes the PIN (§5.3). **A second route to the digits:** the fingerprint kit dusts a PIN pad and
returns its distinct digits, unordered (`pin-minigame.js:19-23`); with a four-digit date that is at most 24
orders. That is another skill route, accepted (Doubt 1). The other three phones stay in pockets.

### 5.3 The DL8 check (rev 4, after all moves, re-checked in rev 6 and rev 7; hand-checked against DL8's own definition)

DL8 as built (`scripts/validate_social/deduction.rb:1934-2196`): opening rooms are a breadth-first walk
from `startRoom` through doors with no lock or whose key, card or freely given code the player holds;
lockpicking and lifted prints count as closed (`lock_open?`, `:2053-2064`, matches only item
`id`/`key_id`/`card_id` and freely given codes); a code is given freely only in a loose object's `text` or
`observations` or on a free line of an opening-room NPC (`code_given?`, `:2067-2073`; `code_in?` matches
the digit string, `:1936-1938`); a door also opens if an opening-room NPC has a free `#unlock_door` to it
and lists it in `unlockable` (`npc_unlocks?`, `:2076-2085`); a route counts when its room is opening and
no closed container encloses its source (`closed_container`, `:1960-1969`) and the source is not itself a
locked device (`closed_device`, `:2088-2098`, X11, landed in 3397e43a7);
an NPC route counts only if its grant is gated on nothing but that NPC's own influence, questions, wary
state or the fact's own intel; favour routes count once their `unlockFact` is held and their room is
counted. DL8 fails if the opening facts make more than `maxGuilty` (0) guilty or leave fewer than
ceil(0.5 × 5) = 3 open; it warns if the opening facts plus any one closed place decide every suspect.

**What moved in rev 3, and what each does to the sets.**
- The end-game unlocks left the handler's ink for `stakes.onClose` (B1). DL8's opening walk does not read
  `onClose`, and no NPC lists the vestry, sea steps or undercroft in `unlockable`, so `npc_unlocks?` opens
  none of them: all three stay closed.
- The handler and Siobhan's desk line are phone NPCs in the foyer's `npcs`, so both are opening NPCs.
  Neither grants a fact; the handler gives no code; the desk line's one code line is gated on the pretext
  passing (condition 1). Nothing added.
- The office keypad became the foyer key safe (M1): a `pin` container in an opening room whose code is not
  given freely, so it is closed, and the spare card inside (`card_id: "lodge_office_card"`) is not a held
  item. The office stays closed.
- The lever items (§6.1) are plain props with no `revealsFacts` and no text with a code. Nothing added.
- Device clues moved into `contents` (r5). The devices stay closed, and the built DL8 now sees them so.

**What moved in rev 4, and what each does to the sets** (hand-checked again, with X11 landed: a locked
`phone`, `pc`, `laptop`, `tablet` or `workstation` is a closed place unless its code is given freely).
- The two phones became type `phone`, locked, PIN, clues in `contents` (N2). `phone` is in X11's list and
  its PIN is given nowhere freely (condition 2), so each phone is closed twice over: as a device, and as the
  container around its clue items. The AV laptop is a `laptop` with a password that sits only in Menon's
  locked bag and in Oduya's favour reward: closed. No change.
- The lever items gained `observations` naming owner and destination (N3): plain text with no digits and no
  `revealsFacts`. Every pickup bark is an `eventMappings` line with no `#grant_fact`. No change.
- The hand-over copies (§6.1) are hidden props (`revealOnGlobal`) with no `revealsFacts`; Gwen's and Kwame's
  hand-over knot grants nothing and gives no code. The plate (rev 5) is a start inventory item, not a room
  object; its `observations` state the serving rule in words (no digits, no `revealsFacts`), and its
  announce lines name no room and no member. No change.
- Two `accepts` objects moved (the display case to the hall, the tide board to the terrace) and the lectern's
  `accepts` moved to a side table: furniture with no facts. No change.
- `onClose` gained `hint` lines and conditions in the server grammar (§8.2, N1). DL8 does not read `onClose`.
  No change.

**What moved in rev 6 (the carry spike), and what each does to the sets.**
- The hand-over is cut: no hidden copies, no `lodge_holding_*` or `lodge_sent_*` globals, no hand-over
  triggers. They granted nothing, so nothing leaves the sets.
- Gwen and Kwame each hold one lever item for each member and Siobhan, given on a free lost-property line
  (`#give_item`). The items are plain props with a `needsTag` and `observations` (no digits, no
  `revealsFacts`, no `card_id` or `key_id`), and the lines grant nothing. Nothing added.
- Each member has three lever items (was one), all with the same `needsTag` and the same `accepts` object.
  Nothing added.
- Wrona's `accepts` moved from the terrace to the hall (a tide clock); every `accepts` object has
  `useSeconds: 4`. Furniture with no facts. No change.
- The fast route reaches the office through the key safe, not a clone (§13.1, G17). The office stays closed in
  DL8 either way. No change.

**What moved in rev 7 (the owner's answers), and what each does to the sets.**
- **The five-copy sigil knot is cut** (d15=b). It granted nothing and gave no code; the single knot that
  replaces it names the bearer, is gated on the sigil cell being held (a closed cell), and grants nothing.
  DL8 reads grants and codes, not names, so nothing moves. The leak is in the ink, which DL8 does not model
  and the owner accepts.
- **Five gossip topics** (G): opening NPCs (all five suspects) granting after one small-talk topic of their own, so DL8
  counts them. Each grants exactly one of Hargreaves's leaf, Quayle's tattoo, Wrona's flask, Menon's
  DeepOne, Oduya's DeepOne: **all five were already opening facts**. The opening set is unchanged.
- **Five QR routes** (Q): the raffle cards lie on Gwen's desk (opening), the drum is in the hall (opening; rev 8 moves it to the foyer, still opening),
  and each capture grants only its scanner's `online` cell. All five `online` cells were already opening
  facts. Unchanged. (Whether the built DL8 counts a capture-gated grant as opening does not matter here: it
  adds nothing either way. Condition 15 keeps the portal profile from showing anything else.)
- **The keylogger** (K) is a start item and a skill route, like the lockpick: a captured password is not a
  freely given code (`code_given?`), so the AV laptop and Siobhan's PC stay closed. Their single-place rows
  below are unchanged.
- **The fridge** replaces the plate: a dispenser with no facts and no codes. **The doom bar** writes server
  globals and runs actions; it grants no fact (condition 16). **The first-punch confirm** records a verdict
  and grants nothing. No change.
- **The vestry panel is now an ops-log** (q11): still inside the vestry (closed). No change.

**What moved in rev 8 (review R7 R1), and what each does to the sets.**
- **The gossip ring is redrawn** (M3): the five grants are now Oduya's DeepOne (from Quayle), Hargreaves's leaf
  (from Oduya), Menon's DeepOne (from Hargreaves), Wrona's flask (from Menon) and Quayle's own name (from
  Wrona). All five are among the 11 opening facts already. **The gate** is now "one small-talk topic asked"
  (M5), an NPC's own questions, which DL8's NPC rule counts like influence. The opening set is unchanged.
- **The keylogger docks** (M4) are unlocked objects with a `requiresItem` plant trigger and no facts, no
  `revealsFacts`, no code. The captured password is not a freely given code (`code_given?`), so the AV laptop
  and Siobhan's PC stay closed. Unchanged.
- **The raffle drum moves to the foyer** (M6): furniture with no facts. Each capture still grants only its
  member's `online` cell. Unchanged.
- **The vestry panel's own source** (m2): still inside the vestry. Unchanged.
- **The tide's conditions** (M2): server globals and conditions only, no grant. Unchanged.

**Opening rooms:** Foyer, Hall, Bar, Terrace, Library. **Closed:** the key safe (PIN, condition 1); the
office (RFID; Siobhan's card is in her `itemsHeld`, cloned only, never on a free `#give_item`, and the
spare is in the key safe; condition 4); the cloakroom (Gwen's keys only on a gated line, condition 3); the
vestry (biometric; condition 4); the sea steps and undercroft (NPC-only RFID, opened only by `onClose`;
condition 5). The five bags (lockpick), the two phones (PIN, condition 2), the AV laptop (password).
**Opening NPCs:** Gwen, Kwame, the five suspects, the handler and Siobhan's desk line; not Siobhan in
person, whose post is the office (n15).

**Opening facts (11), unchanged in rev 7 and rev 8** (more routes to the same facts): Quayle tattoo (S,
Kwame), own_name (O, Q, Wrona's gossip); Menon DeepOne (S, printout, his lure, Hargreaves's gossip, Q);
Oduya DeepOne (S, printout, O, Quayle's gossip, Q); Wrona tattoo (S, notice board), flask (bench, Menon's
gossip), terrace (Kwame), not_on_forum (O, Q); Hargreaves vestry (Gwen), leaf (S, Oduya's gossip),
own_name (O, Q).
- Hargreaves: vestry, own name, her one `have` cell is the leaf: no sigil, no tattoo, no DeepOne →
  **clear**.
- Wrona: terrace, not on forum, `have` full (tattoo, flask): Tidemarked fails on terrace → **clear**.
- Free clues left: `where` {vestry 1, hall 2} for Quayle, Menon, Oduya; `have` {sigil, leaf, keys} for
  Quayle's second cell, Menon's and Oduya's. Each of the three has a consistent guilty and a consistent
  innocent assignment (Quayle innocent only with keys and hall, or with the leaf and hall; Menon or Oduya guilty with the leaf or the
  sigil) → all three **open**.
- **2 decided, 0 guilty, 3 open (= ceil(0.5 × 5)): DL8 passes with no `allowEarly`.**

**X11 and this hand check.** X11 has landed (3397e43a7): DL8 now counts a locked device as closed even when
a route names the device itself, so this hand check (which always treated locked devices as closed) and the
built DL8 agree whether or not the clue sits in `contents`. The layout still matters for a different reason:
in the game, a clue in a locked device's `triggerOnInteract` is granted on the first click, before the lock
(`interactions.js:1108-1205`). DL8 models the intended design; DL25 (and X13, when it lands) is what holds
the author to it. If the built DL8 fails on a phone or laptop row, look for a freely given PIN or password
first; never add `allowEarly` to pass it.

**Each closed place alone** (the ⚠️ fires only if one decides all five; none does):

| Place | Adds | Decides |
|---|---|---|
| Office, or the foyer key safe (whose only content opens the office) | four `where` rows (L); the roll, opened with the drawer note's password (nothing new); Oduya's leaf through her lure (route room = office, n1) | **Quayle guilty** (Tidemarked), **Oduya guilty** (Scribe), Wrona and Hargreaves clear; **Menon open** ({sigil, keys} over his cell and Quayle's second): 4 decided |
| Vestry | Quayle `where` (B), the sigil (robe) | Quayle guilty; `at_vestry` now full, so Menon and Oduya are both in the hall, with {leaf, keys} between them: both open. 3 decided |
| Quayle's handbag | sigil | Quayle guilty; Menon, Oduya open ({leaf, keys}). 3 |
| Oduya's briefcase | leaf | Oduya guilty; Quayle, Menon open ({sigil, keys}). 3 |
| Oduya's phone | `where` (selfie), leaf (note) | Oduya guilty; Quayle and Menon open (where {vestry, hall}, have {sigil, keys}). 3 |
| Menon's laptop bag | keys (the password card inside opens nothing in DL8's single-place count) | Menon clear; Quayle, Oduya open ({sigil, leaf}). 3 |
| AV laptop | Menon `where`, keys | Menon clear; Quayle and Oduya split {vestry, hall}: open. 3 |
| Cloakroom | favours whose `unlockFact` is an opening fact: Quayle, Wrona, Hargreaves (all `online`) | Quayle guilty; Menon, Oduya open. 3 |
| Wrona's duffel, Hargreaves's tote and phone | nothing new | 2 |

**The controlled early lead (Doubt 1, accepted).** "The opening rooms decide no cultist" holds. But any
one lock the player beats by skill, a bag or a phone, can name **one** cultist early, and never more:
Oduya's briefcase and Oduya's phone each decide her and leave Quayle and Menon open. An open phone decides
no more than her briefcase does. The lockpick is a start item and opens the briefcase from minute one; a
PIN worked out from a Tidings post (or dusted off the pad) is the same kind of skill, and it is the OSINT
lesson (§12). So the phones keep their clues.

**The office decides both cultists (n1), accepted as pacing.** It is the strong room, behind a clone, a
pretext call and the key safe, and the phish there is a lure the player had to set up. The margin is one
cell: Menon stays open only because the sigil and the keys are both unplaced. Hence **condition 6**.

**Conditions that keep this true**, with what enforces each (so the build checklist is clear):

| # | Condition | Enforced by |
|---|---|---|
| 1 | **The key-safe code** (n2, M1) is a code Siobhan set that nothing in the lodge prints. It appears in no opening-room object's `text` or `observations`, and only on the desk line's pretext line, gated on the pretext passing. Not a favour reward (n5). No "founding year" anywhere | **DL8 today** (`code_given?`): a loose or free code makes the safe, and so the office, opening, and DL8 errors. Checklist: the code line's condition is the pretext passing |
| 2 | **The phone PINs** appear as digits in no opening-room text and on no free line; Tidings shows the date in words. This keeps the PIN a puzzle and keeps DL8's model honest (a literal PIN would make DL8 count the phone open and fail). It is **not** what keeps the case open: an opened phone names one cultist at most, by design (Doubt 1) | **DL8 today** (`code_in?`) |
| 3 | **Gwen's keys** come only from her "mind the desk" choice, gated on `!eh_circle_warned`; no loose key object on her desk hook | **DL8 today** (`freely_given` with `STRICT`, `:2041-2051`) |
| 4 | **No loose item** carries the vestry's biometric `requires` or the office's `card_id` (`lodge_office_card`): Siobhan's card stays in her `itemsHeld`, the spare stays in the key safe | **DL8 today** (`lock_open?`) |
| 5 | **The vestry, sea steps and undercroft** appear in no NPC's `unlockable` and in no ink `#unlock_door`; they unlock only from `stakes.onClose`, which runs at the debrief's Finish (B1, n1, §8.2). Every `onClose` `condition` is in the server grammar (N1). Finish must settle: `lodge_case_solved` is **not** a `missionConclusion` task, and no `onClose` action completes the conclusion aim or starts the credits (else Finish shows the engine's ending warning, `deduction-runtime.js:841-849`, and a "Keep going" leaves the doors shut) | **New lints, queued as X12 and X14**, with the `beyond_close` change (§15, G15). Until they land: checklist, `grep -n unlock_door` over the ink, `unlockable` over the JSON, every `onClose` condition checked by hand against `ActionCondition` (`lib/break_escape/action_condition.rb:9-14`), and the end-to-end check in §8.2 |
| 6 | **No route for the sigil or Menon's keys sits in the office**, and no single place places two of {sigil on Quayle, keys on Menon, leaf on Oduya}, or the third falls by count | **DL8 promotion**: DL8's one-place ⚠ fires exactly when this breaks; for this mission any DL8 ⚠ is a stop (or an opt-in `earlyCollapse.onePlace: "error"`, if added) |
| 7 | No witness or gossip topic speaks to Quayle's, Menon's or Oduya's `where`, the sigil, Menon's keys or Oduya's leaf; each gossip topic grants exactly its one listed opening fact (§5.1); Menon's enrolment email, Kwame's dusting tip, the lost-property lines, every pickup bark, the fridge and raffle lines grant nothing | **Simulator and dialogue review**: the simulator asserts the opening set is exactly these 11 facts; npc-dialog-review checks that hint lines carry no `#grant_fact` |
| 8 | **No locked device has a `triggerOnInteract`**; every device clue is an item in its `contents` (§5.1). Rev 8 (M4): the keylogger's plant trigger sits on its own unlocked dock (Menon's AV-desk dock, Siobhan's keyboard), never on the AV laptop or the PC, because a `triggerOnInteract` gated by `requiresItem` always returns before the lock and contents flow (`interactions.js:1110-1196`, `:1957-1971`; DL26, `triggers.rb:300-308`) and would make that device's lock and contents unreachable | **DL25 today** (warning; for this mission any DL25 warning is a stop), an error once **X13** lands |
| 9 | **No lever item id is a lock reference** (rev 6, EQ16): no lever item's id appears anywhere in the scenario as the value of a key the server reads as a lock reference (`LOCK_REFERENCE_KEYS`, `game.rb:1494-1499`: `itemId`, `targetId`, `objectId`, `target`, `requires` and the rest), including a trigger's `where`, an objective task or a favour. Such an id drops out of the carry index (`game.rb:1417`, `:1444`), the carry gets a 422 and the NPC walks, barks and "delivers" in a loop for good (spike game 707). No trigger watches a lever item in v1; if one is ever needed, give the item its own sprite type and trigger on `item_picked_up:<type>` with no `where` (spike game 728). (Rev 5's hand-over triggers, which broke this, are cut) | **Checklist**: grep the built JSON for every lever item id; it may appear only as an object `id`, inside `itemsHeld`, and inside an `eventPattern` string. The carry play check fails at once on a breach (the NPC never sits down) |
| 10 | **No lever item is a notes-type item** (`notes`, `notes2`, …): those go to the notepad and never become a held, droppable item (`inventory.js:984-993`). The paper lever items are paper props: give each a plain prop type with `takeable` and `droppable`. No lever item is a key, card or container either, nor has `revealOnGlobal` (`carriable_object?`, `game.rb:1538-1550`) | **Checklist**; the carry play check fails at once on a notes type (nothing to drop) |
| 11 | **The fridge** (rev 7, d23): one dispenser, the bar's `undercounter_fridge` (a `fridge` kind name, `dispensers.js:37`), with **no scenario role** (no `text`, `contents`, lock, trigger or `actions`, else it stops dispensing, `dispensers.rb` `ROLE_FIELDS`) and **no `affordance`** (so no NPC uses it as a source); the same `hunger` numbers on all six NPCs; no NPC has a `social` need (fridge cake also satisfies `social`, `dispensers.rb:47`); dropped food is the only `hunger` source in the lodge; no `needsKnownRooms` on anyone | **Checklist** and the food play check (§6.1); the validator's office-life checks on the need numbers |
| 14 | **No grant on a door or lock opening** (d16, S3): no `#grant_fact` or `revealsFacts` on a `door_unlocked`, `door_unlocked_by_npc`, `lock_picked`, `unlock` or `minigame_completed` of a lock; every grant behind a lock sits on an item or screen inside it | **Checklist**: grep the triggers, eventMappings and ink for grants on those events |
| 15 | **The portal profile** a QR capture opens shows only its owner's forum line (`online` cell) and harmless flavour: no private address (so `se_intel_oduya_address` stays on the membership roll), no codes, no other member | **Checklist** and the simulator's opening-set assertion (condition 7) |
| 16 | **The doom bar grants nothing and fades nothing**: its trigger points run only lines, lighting, music and globals; tamper stays on the wrong call itself (T2) and on pressing Kwame (T1), never on the bar's level or drift (D18) | **Checklist** against the authored bar data (§10.1); the doom design's DB9 bans grants and fades in threshold lists |
| 18 | **The close moves no tide and offers nothing after itself** (rev 8, M2): every `doom_add` in an outcome list and the `vouched` line carry `"condition": "globalVars.deduction_closed !== true"`; so do the `rite` threshold's `confirm_action`, every threshold's handler line (written as a `hint` action, not a `toast`) and every top-level trigger on `doom_threshold:<id>`. `deduction_closed` is declared false | **Checklist**; the L6 simulator's close rows (§10.1); probe P8 (open) |
| 19 | **The vestry panel has its own log source** (rev 8, m2): `vestry_reader`, filtered to the reader; the office's `door_controller` rows never show in the vestry | **Checklist**; the L4 route run reads both panels |
| 17 | **Every verdict-making ink choice has its confirm** with "Not yet" first (§0.2) | **DL40** (no warning allowed for this mission) and npc-dialog-review |
| 12 | **Every carry's destination is loaded** (rev 6, spike): each lever `accepts` object is in the foyer or the Great Hall, one door from its NPC's drop room and on the player's only way into that room (foyer → hall → library or bar), so it is loaded before the item can be dropped. No `accepts` object in the terrace, the office, the cloakroom or the vestry. Siobhan's carry (office post, foyer drop, foyer stand) works only once the office has loaded, and nothing in the case leans on it before then (§13.1, G17) | **Validator today** warns for every `accepts` object outside its NPC's home room ("may be unloaded when needed"): for this mission exactly **eleven** such warnings are expected: six for the lever carries (Quayle, Menon, Oduya, Wrona, Hargreaves, Siobhan), each checked against this rule, and five for the raffle drum in the foyer, one for each suspect whose home room is not the foyer (`scripts/validate_npc_needs.rb:1793-1799`; all five suspects; Siobhan has no raffle interest); any other is a stop. **Play check**: every first carry is run from a fresh game in which the player has opened only the doors on the way to the drop room (§6.1) |
| 13 | **Every `accepts` object has `"useSeconds": 4`** (rev 6): with the default 20 s dwell every carry sits at 39 to 42 s; with 4 s the spike measured 28.5 s | **Checklist** and the carry play check's band (§6.1) |
| 20 | **No doom source is named in both a deduction list and a client-run list** (doom rev 3, a4702cb59: DB18 is now an error, ink `#doom_add:` tags included). The sources comply today: `wrong_call`, `vouched` and `right_call` appear only in the outcome lists (server-run); `word_out` appears only in Kwame's `eventMapping` (client-run); no ink tag or top-level trigger names any of the four | **Checklist** against §10.1's table; the validator's DB18 (an error; for this mission any DB18 report is a stop) |

**Pairs** (not linted, for pacing): office + any bag of Quayle, Oduya or Menon decides four or five; the
"check the counts" moment comes when the sigil and both leaves are placed and Menon's one cell can only hold
the keys (§13.2).

---

## 6. Needs, levers and kit

The user's brief: a flexible approach to drawing NPCs away from their bags and PCs. Levers over
schedules: the player can cause every window, and the natural rhythm opens them for the patient. Needs
are rhythms that open windows; nothing is lost by waiting (settled D18).

### 6.1 People table (one window and one lever menu per suspect, §2.2)

**What the needs system can be told to do (M2).** The player moves an NPC only through the inputs the
needs system listens to (`npc-needs.js:6684-6706`): a dropped item (`item_dropped:*`, :6690-6696), a desk
phone ring (`desk_phone_ring:*`, :6697-6701), a door opening (:6688) and a global that switches a source on
(:6702-6705). No `applyActions` type sends an NPC on a job (`apply-actions.js`, case list from :274). Two
of rev 2's ideas fail on the engine:
- **A desk phone does not move its owner.** The owner idle at its post answers in place
  (`_ownerCanAnswer`, `npc-needs.js:5044-5053`). A colleague with `answersPhones` walks over only if it is
  idle at its post **in the phone's own room** (`_claimAnswerer`, :5077-5097, the check at :5088). So
  ringing Siobhan's desk keeps her at her desk, and ringing the foyer phone cannot fetch her from the
  office either (the reviewer's colleague variant fails on :5088).
- **"A job at the fuse board / the foyer phone / the stacks"** names no input. A check visit to a broken
  thing exists only for a server work plan's resource (`_countFailure`, :2776-2806), far too heavy here.

**What the spike settled (rev 6; `SPIKE_CARRY_LEVER.md`, dcf5a51bf).** One carry through one door, measured:
the NPC sets off about 1 s after the drop (`npc_left_post` fires then, while it is still in its own room),
picks the item up 2.5 to 5 s later, delivers it, and is back at its post **28.5 s** after leaving when the
`accepts` object has `"useSeconds": 4` (39 to 42 s with the default 20 s dwell). The player reached the post
2 to 3 s after `npc_left_post` in every run. Being seen at the post while the NPC walks out costs nothing: the
engine checks for the player at the post only while the NPC is coming back into its home room
(`_checkCaught`, `npc-needs.js:3744-3756`). Four facts shape the levers:
- **A delivered item is consumed** (`consumeHeld`, `npc-needs.js:4060`; only reveal slots are placed,
  `:4050-4058`). It is gone, so **each lever item works once**. Rev 5's "repeatable" (n5) was wrong.
- **A hidden copy (`revealOnGlobal`) is never carriable** on the server (`carriable_object?`, `game.rb:1547`;
  EQ17): the NPC loops. **The hand-over is cut.**
- **A lever item named by a trigger's `where.itemId`**, or by any other lock-reference key, is not carriable
  (EQ16; §5.3 condition 9).
- **A room loads only when the player opens a door into it** (§3), so every `accepts` object is in the foyer
  or the hall (§5.3 condition 12).

**The lever menu: the same for every suspect** (§2.2): **three carries and fridge food** (and the shared raffle card, §6.4). Each suspect (and
Siobhan) has one `interests` tag (`normaliseInterest`, `npc-needs.js:460-471`; picked per tick at :1891),
wanted by nobody else, carried by **three lever items** of their own, and one `accepts` object listing it.

1. **Carry (the targeted lever, three goes each).** The player drops a tagged, `takeable`, `droppable` item
   in the NPC's room, ideally a few tiles from the NPC on the side away from its bag. The NPC sees it
   (`_carryCandidate`, `npc-needs.js:3477-3495`: an item with that `needsTag`, `pickable`, in its
   `noticeRooms`, default its home room, within `noticeRadius`, default 24 tiles), starts a `carry` job, picks
   it up, takes it **through exactly one door** to its `accepts` object, stays 4 s, and walks back. A carry is
   a job, so `_leavePost` fires `npc_left_post:<id>` on setting off (`npc-needs.js:3639-3652`) and
   `npc_returned_post:<id>` on return. The item is then gone for good. **Where the three come from**, the
   same for every suspect:
   - **One lying about** in an open room, never in its owner's notice room (as rev 5: on Gwen's desk or on
     the bar).
   - **One in Gwen's lost property and one in Kwame's** (the lever that replaces the hand-over; it works
     today). Each witness holds one item per member and Siobhan in `itemsHeld` and gives it on a free line in
     a shared "lost property" knot: "Anything of <member>'s been handed in?" → `#give_item:<type>|<id>` (the
     tag, `chat-helpers.js:130-158`; the bridge picks the held item by its id, `npc-game-bridge.js:252-268`).
     An item from an NPC's `itemsHeld` that the player drops is carriable like a room prop, provided its id is
     defined in exactly one place and carries a `needsTag` (`carriable_object_index`, `game.rb:1423-1445`).
     Each branch is a once-only ink choice, so it hides after the give, and the same two lines
     serve all six owners: the ask, and "Here, it's theirs. Leave it where they'll see it." Asking for a
     member's things is still the gentle pretext rev 5's hand-over taught; the player just carries the last
     step themselves, and nothing hidden is revealed.

   Every lever item is a plain prop of a non-notes type (§5.3 condition 10) with its own id and the owner's
   `needsTag`, and no `where`, `targetId` or other lock-reference key names it anywhere (condition 9).
2. **Fridge food (the shared lever: a short local distraction, rev 7, d23).** Built on the fridge dispenser
   already on main, not on a scenario plate. What exists (`public/break_escape/js/systems/dispensers.js:1-30`,
   server `lib/break_escape/dispensers.rb:33-55`):
   - The player clicks a fridge and takes **a cake or a pizza**, the server's random pick, **without
     limit**, but **one held at a time** (`held?`, `dispensers.rb:190-199`; "You already have something from
     the fridge.", `dispensers.js:71`). The tray offers Drop here, Eat and Examine.
   - **Drop here** puts a copy in the room as `dispensed_food__drop_<token>`, **not takeable** (`item-drop.js:492-505`),
     with its own magnet: cake `satisfies` `hunger` and `social`, `restores` 40, `useSeconds` 12,
     `capacity` 3, `magnet` `{ tempt: 45, servings: 2, perPerson: 1 }`; pizza `hunger` only, `restores`
     60, `tempt` 60, the same servings (`dispensers.rb:45-53`). At most five dropped copies per room; a sixth
     evicts the oldest (`MAX_DROP_COPIES_PER_ROOM`, `dispensers.rb:65`). Each copy is a new magnet id, so
     `perPerson` 1 counts per copy: a member can eat from every new copy.
   - The fridge sits in **the bar**, a `undercounter_fridge` behind the counter (§3), on the player's way;
     it has no scenario role and no `affordance` (§5.3 condition 11). Gwen's opener points at it, in her
     voice: "Kwame's fridge is full tonight, love. Help yourself, and put some out where folk are sitting;
     you'll soon see who comes." No `#give_item`, no plate item, no `lodge_cakes_servings` global and no
     `news_lodge_cakes` pool (rev 6's plate is cut).
   - **The same `hunger` need on all six** (five suspects and Siobhan; it replaces rev 6's `snack`):
     `{ "urgentAt": 30, "initial": 70, "decayPerMin": 2 }`. The tempt band is `urgentAt` to `urgentAt +
     tempt` (`_temptBand`, `npc-needs.js:1044-1058`): 30 to 75 for cake, 30 to 90 for pizza. `initial` 70 is
     inside both, so everyone is peckish from minute one. A cake lifts a member to 100; at 2 a minute they are
     back in the cake band after about 12 minutes, so a member eats again later in the night but not straight
     after. Untouched, a member is urgent after 20 minutes and parks `no_source` until they see dropped food
     (`npc-needs.js:2133-2153`, woken by `_wakeParkedFor`, `:2389-2396`). These numbers are a starting point
     for the food play check, which tunes them; they stay the same for all six.

   **What food does (probe P2, rev 8).** It draws by sight, inside its own room. **Pizza** has no `capacity`,
   so it serves one at a time: in the bar, the first peckish member leaves about 1 s after the drop and is
   away **17 to 20 s** (12 s eating), and the second starts about 13 s later. **Cake** (`capacity 3`) would
   draw a pair together; the fridge's pick is random and the probe saw only pizza, so the L5 check covers
   cake. A member comes back for more once hunger decays to the band top: about **4.4 minutes** after pizza
   (band top 90), about 12 minutes after cake (75, computed). Nobody in the next room moves (the hall member
   stayed put for 406 s): word does not travel. So food **never empties a room**. It is a **short local
   distraction**: drop it inside the member's room, on the far side from their bag, and use the window for
   something quick (a look at a phone, one PIN try, a glance in an open bag). In a pair room, pizza gives the
   two windows one after the other, and cake together. Being unlimited, it is the lever the player can never
   run out of (d21b: little punishment), which is why the carries stay as the lever that empties a room.

   **Never a silent drop.** Rev 6 put a `hint` on `magnet_placed:lodge_cakes`. A dispensed copy's magnet id
   is new each drop (`dispensed_food__drop_<token>`), and top-level triggers match an exact event name, so
   no trigger can name it. Until the engine also emits a stable name (G19, §15: one alias
   `magnet_placed:dispensed_food` and `magnet_unreachable:dispensed_food`), the item's own `observations`
   carry the rule ("Put it down near people and anyone peckish in that room will come for some.") and the
   handler's lever line (below) says the same. With G19 landed, two `once: false` triggers give the rev 6
   lines: "Food's out. Anyone peckish in here will be along. If nobody comes, there's nobody hungry in this
   room." and "Nobody's going to come in here for food. Put it down where people are sitting."

**Readable, so a drop is never silent and the one-go rule is never a surprise (N3, rev 6).** The same for
every NPC:
- **The item says whose it is, where it goes, and that it goes for good** (`observations`, no digits, no
  `revealsFacts`), for example: "The speaker's spare notes. They go on the table by the lectern; Professor
  Quayle, as chair, likes them to hand. Once she's put them there, they stay put."
- **One pickup bark per NPC**, one sentence of about the same length for all six, mapped on each of its three
  item ids (`npc_picked_up:<itemId>`, emitted at `npc-needs.js:3894`; three `eventMappings` per NPC, the same
  line). The spike saw the bark fire at the pickup every time, and show twice about 2.5 s apart (cause
  untraced, §15): check that before the lines are written.
- **`accepts` objects nobody else uses** (§3): plain furniture with `accepts` and `"useSeconds": 4`, never
  `use`d, never a `needsHome`, so never busy. The lectern's `accepts` sits on a side table beside it (n4).

**One tool line per milestone (rev 8, m13).** Rev 7 taught every tool in one handler message after the brief,
which is too much at once. The handler now sends one short line the first time the player meets each kind of
obstacle, the same line whichever member's thing it is (a top-level trigger per object, all written alike,
each checking and setting one `lodge_taught_<topic>` global, so each line comes once):
- **After the brief:** the board, the notes line (§0.2), "Talk to people. Members gossip."
- **The first of the five bags clicked** (`object_interacted` with a `where` on the bag's id; the payload is
  checked in L4): "Luggage locks. Your picks will do, but not with the owner sat there. Leave something of
  theirs well inside their room, not in a doorway, and step back; they'll put it away, and then it's gone. Gwen and Kwame keep lost
  property if you need another go. Or put some of Kwame's fridge food down near them for a quick minute;
  there's no end to it."
- **The first locked phone, laptop or PC clicked:** "Phones want a PIN, and people use dates. The print kit
  shows which keys get pressed. For a machine, your keylogger clips behind the keyboard while the owner's
  away, and catches the password when they come back."
- **The first raffle card picked up:** "A raffle card with a code on it. Leave one well inside the room where a member will see it, not in a doorway;
  they'll take it to the drum, scan it and sign in."
- **The vestry reader or the office door, first click:** the print kit, or the cloner and the key safe, one
  line each.

| NPC | Post (`needsHome`) | Leash | Needs (natural windows) | Window | Tag; dropped in → `accepts` (room, one door) | Three items: lying about (where) / Gwen's / Kwame's | Pickup bark (one line, all three items) |
|---|---|---|---|---|---|---|---|
| Quayle | Library armchair (handbag) | Library, Hall, Bar, Foyer | `tea` (bar kettle), `hunger` | Handbag; her sherry glass left on the bar (dust) | `lodge_chair_papers`; library → the side table by the lectern (hall) | The speaker's spare notes (bar) / the evening's running order / the vote-of-thanks card | "Lecture papers, lying about? Honestly. I'll take them through." |
| Menon | AV desk (laptop bag) | Hall, Foyer, Library, Bar | `caffeine`, `print` (copier), `social_media`, `hunger` | Laptop bag; the printout; his coffee cup (dust) | `lodge_av_kit`; hall → the AV cupboard, far wall (foyer) | The speaker's slide clicker (bar) / a spare HDMI adaptor / a pack of microphone batteries | "Who left the AV kit out? I'll put it away before it walks." |
| Oduya | Bar stool (briefcase; phone on the shelf beside it) | Bar, Terrace, Hall, Library, Foyer | `fresh_air`, `social_media`, `hunger` | Briefcase and phone | `lodge_collection`; bar → the Society's display case (hall) | The first-edition catalogue (Gwen's desk) / a loose label from the display case / the case's handling gloves | "Society things, on a bar? Never. They go back in the case." |
| Wrona | Bar stool (duffel) | Bar, Terrace, Hall, Foyer | `fresh_air` (pipe, often), `hunger` | Duffel; the flask on the bench | `lodge_tide_papers`; bar → the pilots' tide clock by the sea window (hall; rev 6, was the terrace) | A rolled tide table "for Capt. Wrona" (Gwen's desk) / the harbour's notice to mariners / the pilots' night rota | "Tide papers. Can't read the water from a bar stool." |
| Hargreaves | Library desk (tote; phone beside it) | Library, Hall, Bar, Foyer | `caffeine`, `social_media`, `hunger` | Tote and phone | `lodge_signing`; library → the signing table (hall) | A copy of the speaker's book (Gwen's desk) / a bookplate with her name on / the speaker's signing pen | "Oh, that's for the signing table! I'll take it through." |
| Siobhan | Office PC | Office, Foyer, Hall, Bar | `tea`, `hunger` | Office empty (door shuts behind her); she passes through the foyer (clone her card, or talk); her mug (dust). **Only once the office has loaded** (G17) | `lodge_sign_in`; foyer (her `noticeRooms`; the office is next door) → the visitors'-book stand by the front door (foyer; f2: office → foyer, one door each way) | The sign-in sheet (bar) / a bundle of membership forms / the raffle book | "Lodge papers, lying about? They go on the stand by the door." |
| Gwen | Foyer desk | Foyer, Bar | `tea` | Hatch unattended (lockpick) on her natural tea run (a `use` job at the bar kettle, so `npc_left_post` fires; needs the bar loaded, G18) | No walk needed: "I'll mind the desk" hands you her keys (ink `#give_item`, only while `!eh_circle_warned`, §10). Gives one lost-property item per member | | |
| Kwame | Bar | Bar | none | — | Gives one lost-property item per member | | |

**Pairs (fun).** Every suspect shares a room with exactly one pair partner, and two drops in that room empty
it at once: the **bar pair** (Oduya and Wrona: both carry to the hall) and the **library pair** (Quayle and
Hargreaves: both carry to the hall), live from the start; and the **office and AV desk** (Siobhan and Menon),
live only once the office has loaded (G17). Each pair mixes guilt or holds a witness, so no pair leans, and
Menon's late pair comes from Siobhan's locked room, which the player can see, not from anything about Menon.
Each pair has the same six top-level triggers and one line (§14). A pair uses one item of each member's
three.

**One go per item, three items each (rev 6).** A delivered item is consumed, so a lever item cannot be taken
back off the `accepts` object and used again. Each member has three, the same for all: a botched window costs
one item, never the route, and the player is told so before it matters (the item's text, the handler's line,
Gwen's and Kwame's lost-property lines). After all three, fridge food (unlimited) and the natural rhythm remain, and
nothing is lost by waiting (D18). If the engine gains a "place" outcome for plain items (§15, EQ17), one item
each would do again.

**Desk windows: fair, and the same for all (rev 6, against the spike).**
- **Carry:** away about 28 s (spike: 28.5 s, one door, `useSeconds: 4`). The post is reachable 2 to 3 s after
  `npc_left_post`, and the catch check runs only once the NPC is back in its home room, so the player has
  about 20 s at the bag or phone in safety, enough for a luggage lock or a PIN try (the 20 to 40 s band was
  set for exactly that). Every suspect's carry is the same shape: drop room = post room, one door, `accepts`
  at the far wall of the next room, the same dwell.
- **Food:** about 15 to 20 s off post (12 s eating) but in the same room, a few tiles away; a few seconds to reach the
  post; quick things only. The same for all five.
- So the parity check is: **every suspect has the same lever menu and count** (three carries, one door each
  way, to the foyer or hall, `useSeconds: 4`; one item lying about, one from Gwen, one from Kwame; fridge food
  with the same `hunger` numbers), and every measured lever carry sits in the band and within 5 s of the others' median. The raffle carries use the band only (R2-m6): Menon's one-door raffle carry is about 10 s shorter than the others' two-door ones (P1's one-door 20.25 s against P6's 29 to 32 s), so the median rule does not apply to them; L5 measures Menon's.
  Siobhan matches once the office has loaded.

**The L0 probes (rev 8: results in `missions/SPIKE_L0_PROBES.md`, ae1989011).**
- **P1 PASS:** Wrona's lost-property item from Gwen (`#give_item`) is carried one door to the hall tide
  clock, away **20.25 s**, the bottom of the band, with a small hall. So each hall and foyer `accepts` object
  sits at the far wall from its member's door, and each member's carry is re-measured in L5.
- **Doorway trap (P1):** an item dropped on a doorway cell is never carried, with no event, bark or error
  (`_nearestReachable` finds it unreachable, `npc-needs.js:3477-3487`). Rule: every lever item's text and `observations`, every raffle card's `observations`
  and the handler's lever line say "well inside the room, near them, not in a doorway" (§6.1 milestone lines), and the floor by each door
  is kept clear of drop-friendly furniture; the L5 play check drops once at a doorway to confirm the line.
  W2-m5: a drop on the far side of an unlisted doorway (for example Menon's item on the library or bar side of the hall doors) is still silent. The lodge does not opt in to `itemDrop.doorwayNotice`; it relies on the spoken rule ("not in a doorway", from Gwen and the handler).
- **Brinesong (W2-m6):** the AV laptop password is on the office booking sheet ("the lodge's own band, Brinesong (R. Menon's, so no fee)"), not on a set list at the AV desk in the hall.
- **DL12 (F-035):** the validator reports DL12 for `ded_l_secretary` (Siobhan) and `ded_l_steward` (Gwen), which have no `reports` threshold. Both are accepted by name. Gwen's is by design (she cannot be pressed, n14).
- **P2 PASS:** see "What food does" above. The fridge is unlimited, the room cap of five copies evicts the
  oldest, and members come back once hunger has decayed to the band top.
- **The fallback** if a given item were ever refused (a 422 and the loop) stays: three lying-about items per
  member.

**Play checks** (the build runs every one with a needs trace, mission-office-life's live proof):
- **Carry, per suspect and Siobhan, for each of the three items:** with the NPC idle at its post and the
  player out of conversation, drop the item in its room. Pass: `npc_left_post:<id>` within 3 s of the drop
  (it fires on setting off, about 1 s), the pickup bark within 10 s, delivery to the named `accepts` object,
  the item gone from the world afterwards, and the post empty for the **band, 20 to 40 s, aiming at about
  28 s** (from `npc_left_post` to `npc_returned_post`). The player can reach the post within 5 s of
  `npc_left_post`. Under 20 s, move the `accepts` object further into its room; over 40 s, nearer, after
  checking `useSeconds` is 4. The route never changes kind or door count.
- **From a fresh game** (condition 12): each member's first carry is run in a game where the player has
  opened only the doors on the way to the drop room. Same pass.
- **Lost property:** every lost-property item, from Gwen and from Kwame, is given once, dropped and carried
  (no 422; `npc_returned_post` fires); the branch is gone afterwards.
- **In conversation:** drop the item while talking to the NPC; the carry starts within 5 s of the
  conversation closing (the NPC is frozen while it is open, `npc-needs.js:1550-1560`).
- **Fridge food:** fetched from the bar fridge and dropped in the library, the hall and the bar, at
  minute 2 **and** at minute 15, over three seeds, both cake and pizza: every peckish NPC whose post is in
  that room leaves within 3 s of the drop (pizza: of the previous eater's finish, P2) and is back within 30 s; a second copy dropped 15 minutes later draws the
  same people again. Dropped in the cloakroom: nobody comes, and (with G19) the "Nobody's going to come in
  here" line. A second take while holding one shows the fridge's own refusal. The needs trace shows no
  `hunger` park before minute 20. The fridge never draws an NPC by itself.
- **Raffle card** (§6.4, rev 8 M6): dropped in each suspect's room, one at a time: the member carries it to
  the foyer drum and their portal capture lands, with its `captureProof` met so the server serves the
  password. One band for all: probe P6 measured two-door raffle carries at 29.25 to 32.25 s away, inside the
  carry band of 20 to 40 s, so Menon (one door) and the four others (two doors) share it. **The drum serves one
  member at a time** (`_carryCandidate` needs a free target, `npc-needs.js:3490`; P6: leaves staggered about
  18 s apart), so a raffle drop opens a window at that member's turn, not at once. In a shared room, whoever
  takes it is the one captured, and the capture names them. Siobhan has no raffle interest. **Two tags** (P10, open):
  with the member's own item and a raffle card both dropped in reach, the member carries their own item
  (the raffle weight is lower than the own-tag weight, the same for all five, so the tie rule at
  `npc-needs.js:1888-1892`, which keeps the first tag on equal weights, never decides it).
- **Pairs:** both items of a pair dropped within 30 s: both posts empty together for at least 15 s, and the
  pair line fires once (bar and library from a fresh game; the office pair once the office has loaded).
- **Parity:** the counts and the band above, for all five.
- Gwen: natural tea run → `npc_left_post:ded_l_steward`; the "mind the desk" line gives the keys with no walk.

No lever needs an engine change; the drop lines for food wait on G19 (§15). The engine fixes for EQ16 and EQ17
would bring back the hand-over and lever triggers by id (§15). Wrona's whisky and a per-person magnet stay cut (§18).

**Caught snooping.** All five suspects and Siobhan fire `npc_caught_at_post`: a short bark and the wary branch (no influence cost; the stopped pick is the cost).
A caught owner also counts as back (`lodge_away_<id>` set false), so a parked player cannot hold a dock window open.
Phones: `object_interacted` on Oduya's or Hargreaves's phone while its owner is at their post sets the same bark and wary (the PIN pad has no attempt event). Never a lost clue, never a tamper, never a verdict, and never tide (d21b:
little punishment for a fumbled approach).

### 6.2 The physical kit

| Device | Job |
|---|---|
| Lockpick | The five bags; the cloak hatch. Never the vestry, sea door or stairs (§3) |
| Fingerprint kit | Lift Quayle's (sherry glass), Menon's (coffee cup) or Siobhan's (mug) print: any of the three opens the vestry. Kwame's tip names all three alike ("Nobody's cleared the sherry glass, Ravi's cup or Siobhan's mug all night"), so it leans on no one; Menon's enrolment email (§5.1) says why those three |
| Biometric reader | Vestry gate; its own panel is a clue source and a lesson (n6, below) |
| RFID cloner | Clone Siobhan's staff card in conversation when she is out of the office (her tea run, or the sign-in sheet lever, §6.1); both need the office loaded, so until G17 is settled this route opens only after the player is in; emulate at the office (m10) |
| Key safe (PIN) | On the foyer wall; holds a spare staff card with the office's `card_id` (M1). The code comes from the pretext call to Siobhan's desk line (prep: the alarm company's name on the foyer notice board). The lodge phone object carries `phoneId: "lodge_phone"` and `npcIds: ["ded_l_secretary_line"]` (L7 follow-ups, the Part 5 run 2 blocker: without them the engine opened only an Examine card, and the player's own phone lists the handler only); tapping it opens phone-chat on the desk line. Nothing else gives it (§5.3 condition 1). Two routes to the office, one lock each: clone the card, or open the safe and use the spare (rev 6: the clone waits on G17; until then the safe is the way in) |
| Door controller (ops-log) | Office: four `where` cells; flag the caretaker anomaly (select the row, press Flag it, then CONFIRM). `ops_log_terminal`, `logSource: "door_controller"`, `flagCue: true` (q11) |
| Vestry panel (ops-log) | Vestry: the reader's own rows, from its own source `vestry_reader` (rev 8, m2); flag the unenrolled print (select the row, press Flag it, then CONFIRM); grants Quayle's `where`. `flagCue: true` (q11) |
| Hardware keylogger (rev 7, rev 8 M4) | Two, start items. Clip one on Menon's AV-desk dock or Siobhan's keyboard while the owner is away (each an unlocked object beside the locked device); the owner comes back to a locked screen and types the password, which the capture log shows; the player types it into the locked AV laptop or PC (§6.4) |
| Raffle QR cards (rev 7, rev 8 M6) | Five on Gwen's desk, each made out to one member. Drop a member's card in their room; they take it to the raffle drum by Gwen's desk and scan it; that member's portal login is captured. A bonus route: any member carries any card they see, and the drum serves one at a time (§6.4) |
| Capture log (rev 7) | A start item: the page-builder captures view (the lab's "Harvested Credentials" tablet, `scenarios/lab_physical_pentest/scenario.json.erb:74-81`), listing every keylogger and QR capture |
| Phone PIN | Oduya's (her shop's anniversary date, from Tidings) and Hargreaves's (her cat's birthday, from Tidings) |
| AV laptop password | From Menon's laptop bag (a card in the pocket), Oduya's favour reward, or the keylogger (rev 7) |
| Siobhan's PC password | A sticky note in the office's desk drawer (R2-m1), or the keylogger on her keyboard |
| esd-pushbutton | The tide gate in the undercroft (E6) |

**The live print row (n6, r3).** Three top-level triggers, one per enrolled member, written alike:
`on: "biometric_scan"`, `where: { targetId: "lodge_vestry", result: "accepted", owner: "<name>" }`
(payload `fingerprint-reader-minigame.js:238-243`; `matchesWhere`, `scenario-triggers.js:23-30`), each
`set_global lodge_vestry_print` to its own fixed id (`set_global` writes a fixed value,
`apply-actions.js:274-284`, so one trigger cannot copy the owner). The vestry reader's separate display (the plain object beside the ops-log panel, §3 vestry row; never the `ops_log_terminal`) carries `textVariants` that add a live
row under that name ("print accepted: R. Menon, 21:52"), one variant per enrolled member, all written
alike. The handler
texts once: "That row's you, under someone else's name. A print row is half a story; that's why the
profiles want two signs." The lesson lands as a moment, and it points at the profile rule, not at anyone.

### 6.3 Social media and social engineering

- **OSINT** on the catalogue PC: the forum (signed posts, directory, device metadata) and "Tidings".
- **Feeds** (`social_media` need: Menon, Oduya, Hargreaves): hints and PIN material only, never cells
  (settled D8, M4).
- **Phishing:** two lures (§5.1), one landing page (the forum host's) and the raffle card's capture,
  whose look-alike portal lives in the capture note (§6.4, P4). Lures, pretexts and landing pages are written on `opus48` (CVP).
- **Defender beat** (m11): after Menon's lure lands, Siobhan's toast: "Ravi forwarded me a dodgy renewal
  email. Everyone change your forum password." The debrief card: "What would have stopped this: MFA on the
  forum host, and not sharing the admin login."
- **Pretext call** from the lodge phone to Siobhan's desk line (`ded_l_secretary_line`, §2.3) for the
  key-safe code ("the alarm engineer needs the spare card"); her `knows` checks claims against facts the
  player holds; the code line is gated on the pretext passing.

### 6.4 Alternative routes: the existing kit (rev 7, d21b)

The owner: "give them various approaches ... a variety of tools for distracting NPCs, getting their
credentials (QR code, keylogger, etc., all already implemented) ... For now, give the player the tools."
So every tool below is **already in the engine and in a shipped scenario**; the lodge only authors data
for it. No tool is required, none costs tide, and each is offered on the same terms for every suspect it
can touch (§2.2). Loadouts that restrict the kit are later (§18).

| Tool | What exists (cite) | Lodge use | Evidence it reaches | Probe |
|---|---|---|---|---|
| **Hardware keylogger** (credential capture) | Item `kit_deviceA` (`lab_physical_pentest/scenario.json.erb:1246-1256`); the plant point is an **unlocked** `workstation: true` object with an `owner`, `requiresItem`, `requiresItemCondition` (`globalVars.<id>_owner_away`) and `consumesItem` (`staff_pc`, `:2284-2327`, `locked: false`); the engine's plant branch always returns before the lock and contents flow (`interactions.js:1110-1196`, `:1957-1971`); the capture on the owner's return, `workstation_owner_returned:<id>` with `data.wasLocked` (`workstation-state.js:598-614`), giving `addCapture` and a `setGlobal` (`:1928-1936`); the captured password is used at a **different**, locked machine (`:2314-2316`); server proof `captureProof: [{ "planted": ..., "on": ... }]` (`:1892`; kinds `planted`, `dropped`, `session`, `lib/break_escape/capture_model.rb:32`) | **Rev 8 (M4): two docks, never the locked devices.** (1) **Menon's AV-desk keyboard dock** beside the AV laptop: unlocked, `workstation: true`, `owner: "ded_l_menon"`, `lockChance: 1` (the dock's own number decides the lock, `lib/break_escape/access_identities.rb:200-209`, so his screen locks on every leave and his return carries `wasLocked: true`; **no `awareness` preset on Menon or Siobhan**, R2-m5: a preset would make one innocent structurally different, `holdsDoors` false and `approvesPrompts` never, `scripts/scenario-schema.json:5215-5224`, and would warn on any fact-bearing feed post of his, `scripts/validate_access_work.rb:1635-1638`), the `requiresItem` gate on `globalVars.lodge_av_dock_owner_away`. (2) **Siobhan's keyboard** beside her PC, the same shape (once the office has loaded, G17); `lockChance: 1` on both docks. The AV laptop and Siobhan's PC stay plain locked devices with their clues in `contents` (§5.3 condition 8). Each dock's capture writer carries its proof (`"proof": { "planted": "<keylogger id>", "on": "<dock id>" }`, the mapping shorthand, `capture_model.rb:23-25`). Two keyloggers in the kit, one per dock, since a planted one is consumed. The locked AV laptop is `type: "laptop"` with `lockType: "login"`; the captured password does not fill itself (`fillsPassword: false`), so the player reads it in the capture log and types it. The plant window is the owner's whole time away (P3: about 48 s on a coffee trip; any carry or food break) | The AV laptop's password → Menon `where` and keys (P); Siobhan's password → the membership roll (R). Menon's laptop: a second way, beside the bag's card. Siobhan's PC: a second way, beside the drawer note in the office (R2-m1: the key safe and the card open the office, not the PC) | **P3 PASS** (`SPIKE_L0_PROBES.md`, the dock shape): plant on the dock while the owner is away → the owner returns (`npc_returned_post`; Menon has no `work` need) → `workstation_owner_returned` with `wasLocked: true` → the capture with its `planted` proof → the password signs in on the separate locked `laptop`. Fallback if a lodge run shows `wasLocked` false: the dock sets `locksScreenOnLeave: true` |
| **QR card** (credential capture, distraction) | Item `kit_qr`, `needsTag: "dev_qr"`, droppable (`lab_physical_pentest/scenario.json.erb:1283-1294`); the NPC's `interests` weights (`:2006-2007`); the target's `accepts` list (`:2359`); the capture on `npc_used:<target>` with `data.tag === "dev_qr"` → `addCapture` credential and a global (`:2059-2067`); `npc_used` carries `npcId` (`npc-needs.js:4064-4069`); the destination is the nearest reachable `accepts` object (`_carryCandidate`, `npc-needs.js:3477-3500`); the account holder's `captureProof: [{ "dropped": "kit_qr" }]` (`:1989`) | Five raffle cards ("Members' Night raffle: scan to win a signed first edition"), **each made out to one member** ("Ticket for Prof. H. Quayle"; its own item id, `lodge_raffle_card_<member>`; rev 8 after P7), one shared tag `lodge_raffle` in every suspect's `interests` (not Siobhan's: she has no `online` cell, rev 8), with a lower weight than their own tag, the same for all; the **raffle drum** by Gwen's desk in the **foyer** `accepts` it (`useSeconds: 4`; rev 8, M6: moved from the hall, where Menon's carry crossed no door). One eventMapping per member on `npc_used:lodge_raffle_drum` with `data.npcId === "<own id>"`, `onceOnly`, giving `addCapture` for that member's portal account (`creds` on the member) and a bark. **Each member's `captureProof`** is `[{ "dropped": "lodge_raffle_card_<member>" }]`, that member's own card (P7: the kinds are only `planted`, `dropped`, `session`, `capture_model.rb:32`; the review's `{ accepted, by }` form is invalid and the validator rejects it), so the server serves the password once the player has dropped that member's card (`capture_proofs.rb:243-244`). The card's text and `observations` say to leave it well inside its member's room, not in a doorway, near them: a member carries any raffle card they see (shared tag), so a card dropped near the wrong member captures nobody useful. There is no landing-page object: the capture is the `npc_used` mapping alone (lab `:2059`; P4), and the portal look-alike is fiction in the capture's note. Each card is consumed | That member's portal profile on the guest PC → their `online` cell only (§5.1, condition 15). It also empties the member's post, about 29 to 32 s for a two-door carry (P6) and the one-door band for Menon; the drum serves one member at a time, so several cards make a queue about 18 s apart (P6). **A bonus route, not a promised one:** the cards go to whichever member of a pair room is nearest, captured or not, and can run out; no cell depends on them | **P4, P6, P7 PASS** (`SPIKE_L0_PROBES.md`): carried across two doors, `npc_used` with `npcId`, the capture, the `dropped` proof, the password typed (no auto-fill) on a `lockType: "login"` guest PC. Still for L4: the "portal profile", a `page-builder` view on the guest PC that grants the `online` cell after the sign-in (L-Q6; not probed) |
| **Look-alike page** (credential capture by lure) | The SE mail client, landing pages and found accounts (already in rev 6, §5.1); `captures.js` for the store | Menon's and Oduya's lures as rev 6, plus the portal page for the QR cards | As §5.1 | None (shipped) |
| **Dropped-item distraction** | The lab's dropped devices are carries: a `needsTag` item, an `accepts` target, `npc_left_post` (`lab_physical_pentest/scenario.json.erb:1258-1294`, `:2359`); the lodge's carries are the same mechanism (§6.1) | The three carries each and the raffle card | Windows on every bag and phone | Shipped (spike) |
| **Food distraction** | The fridge dispenser (§6.1) | Unlimited, same numbers for all | Short windows in the member's own room | L0 |
| **Switch-off distraction** | The lab's snack machine and its wall socket: `offWhen` on a source and a `confirm_action` switch (`lab_physical_pentest/scenario.json.erb:2519-2560`) | **Not used.** The only switchable sources here (the bar kettle for `tea`) serve Quayle alone among the suspects, so a switch would lean on one member (§2.2). Later, with a source every suspect shares | — | — |
| **Existing kit** | Lockpick, fingerprint kit, RFID cloner, phone PIN (§6.2) | As §6.2 | As §5.1 | Shipped |

**Approaches, not a ladder.** A player who likes gadgets can clear Menon with the keylogger on his dock and
the AV laptop and never touch his bag; a talker can fill nine of the eleven opening cells through show-me,
witness and gossip topics (rev 8, m10: Hargreaves's `own_name` and Wrona's `not_on_forum` come only from
OSINT, records or the portal, so a talker still visits the catalogue PC for those two); a phisher can raffle-card the room and read the portal profiles. Each tool finds evidence another
route also finds, so missing one never strands the case (§0.2, every clue findable).

---

## 7. Favours (S4)

Every suspect asks one favour, once its `unlockFact` is held. Every errand item is in the **cloakroom**,
which holds no evidence (M6, DL14 quiet): one hatch, one trip, five small errands ("everyone leaves
something with Gwen"). Doing it grants every cell of that suspect (`#deduction_favour`), then runs the
`reward` for anyone and `onBackfire` for the guilty (server-held). The handler warns once: "Don't do
favours for anyone you haven't cleared." Items are given in the hand-over ink (DL14).

| Suspect | `unlockFact` | Errand (cloakroom) | Reward (always) | Backfire (guilty, server-held) |
|---|---|---|---|---|
| Quayle | online | Her cane | Intel: "the tide gate panel is behind the font" (`eh_gate_known`: the "Stop the rite" aim names it at once, §8.2) | `eh_end_a`: the cane head is the rite's focus; the end game is stronger |
| Menon | where | The spare projector cable in his coat | Intel, a print hint (n5): "Kwame never washes my cup till closing, and my print's on the vestry reader. Don't ask why." A direct way into the vestry once the office has given his `where` | none |
| Oduya | where | Her umbrella, a buyer's envelope tucked in it | Intel: "Ravi's laptop password is his band's name; he told the whole bar": opens the AV laptop (M15: a real route, it clears Menon) | `eh_end_b` (n9): the envelope was the buyer's cash; with it in hand she slips down to the vestry, one more voice at the rite; the end game is stronger |
| Wrona | online | His tobacco tin in his coat | `eh_sea_door_known` (a second way down, behind the circle, §8.2) and a harbour lamp item | none |
| Hargreaves | online | Her notebook of transcriptions, confiscated by Siobhan and left with Gwen (M9) | A ward charm item and `eh_player_warded` (blocks the first dread wave) | none |

`unlockFact` slots are mixed (guilty {online, where}, innocent {online, online, where}) so the cloakroom
alone does not decide everyone (§5.3). Backfires bite the end game, never the case. No backfire reveals a
hostile mid-case (D17). After a wrong call Gwen stops offering her keys, but the lockpick still opens the
hatch, so no favour is ever stranded.

---

## 8. Verdicts and the close

### 8.1 Kinds (`when: "anytime"`, `reveal: "now"`)

Every route below is the same for all five, and every one goes through **one confirm step** that names
the member and the cost, with **"Not yet" first** (§0.2; DL40 quiet, §5.3 condition 17). Naming is open
from the first minute (d16): no route waits on a lock, a door or a count.

| Kind | Route, the same for all five |
|---|---|
| `accuse` | Each suspect's hub: "I know what you are." (asks only) → confirm: "Name <first name> as one of the circle, to their face? It can't be taken back." "Not yet" / "Say it" → `#verdict:accuse` |
| `report` | Handler thread: "Name a member" lists all five → confirm per name ("Report <full name> as a cultist? I'll act on it.") "Not yet" / "Report them" → `#verdict:report:<s>` |
| `trust` | Each suspect's trust beat: vouch for Hargreaves to Siobhan, cover Wrona's flask with the harbour office, keep Menon's shared login quiet, vouch for Oduya to a buyer, back Quayle's farewell speech → confirm ("Vouch for them? If you're wrong, they walk into the circle.") "Not yet" / "Vouch" → `#verdict:trust` |
| `act` | The sigil choice (§8.3), with its own confirm |
| `ko` | **A fight, at any time** (d17, below). Confirmed at the first punch; the verdict is recorded then, not at the knockout |

**Fights (d17).** Combat is on all night (no `disableAttacks`); witnesses are `koImmune` (DL6); nothing
hostile is revealed mid-case. The owner: once a fight starts the player "will find it hard not to finish
it", so **starting a fight is the naming**, with its consequences. Today the first punch on a calm NPC
turns it hostile and deals damage at once (`public/break_escape/js/systems/player-combat.js:452-466`), and
the case's only warning is a toast after that punch (`onFirstPunch`, `deduction-runtime.js:984-992`;
"Knocking out a suspect counts as accusing them.", `deduction-strings.js:99-101`). That warns after the
point of no return. So the lodge needs **engine packet EP1, a confirm before the first punch** (§15 G20,
§19), designed as a reusable case feature, not lodge-only:
- When a punch would land on a case suspect who is not hostile, has no verdict, and the case is open, the
  punch is held: no damage, no hostility, no `npc_attacked`. The game's confirm opens (`gameConfirm`,
  `public/break_escape/js/systems/notifications.js:1212`, named buttons, Esc picks the safe one), with the
  safe button first and focused: "Start a fight with <full name>? They'll fight back, and once it starts
  you won't easily stop. It counts as naming them a cultist, with everything that follows."
  **"Not yet"** / **"Fight"**.
- "Not yet": nothing happens; the confirm comes again on the next punch at that member.
- "Fight": the `ko` verdict is recorded at once, through the same server-graded path a knockout uses (S7:
  the server grades it and runs the outcome lists, `reveal: "now"` answers it), the tide rises through
  that naming's outcome list (§10.1; per DOOM_BAR_DESIGN Q6, one rise per naming), and the punch lands. The fight then runs as any fight does; the knockout adds no
  second verdict. A member already named (any kind) gets no confirm.
- Text per case: `strings.fightConfirm` and the button labels; the lodge's text is above; the debrief's
  `strings.debriefNamedByFight` (§4.3, m9).
- **What EP1 must also say (rev 8, m3):**
  - **Where the hook goes.** In `player-combat.js`'s per-NPC hit loop, after the cone and wall checks and
    **before** `setNPCHostile` (`player-combat.js:452-466`, the call at `:456`). The punch loop runs over
    every NPC in the cone, so EP1 first collects the hits, and if any hit is a gated suspect it **holds the
    whole swing**: no damage, no hostility and no `npc_attacked` for anyone in it, then one confirm for the
    nearest gated suspect. The next swing asks about the next one, if still in the cone.
  - **Synchronous punch, asynchronous confirm.** The held swing is cancelled, not resumed. On "Fight", the
    runtime records the verdict and, once the server has answered `recorded: true`, lands a fresh hit on
    that member only (hostile, `npc_attacked`, damage), so the member's turn is one clean event.
  - **No fight without the server.** If `/verdict` refuses (`dc:644-659`: "case closed", "verdict already
    given", "kind not allowed" when attacks are off) or the player is offline, the fight does not start and
    a toast says why ("You can't start that now."). The verdict is never queued for later as other ink
    verdicts are.
  - **The runtime call.** A new `deductionRuntime.fightGate(npcId)` (beside `recordVerdict`,
    `deduction-runtime.js` export list) answers `"confirm"` for a case suspect who is not hostile, has no
    verdict (`isLocked` false) and whose case is open, else `"pass"`; combat asks it and nothing else, so a
    scenario with no case is unchanged (§4.10).
  - **Witnesses** are `koImmune` and never reach the gate (`player-combat.js:438-441`).
A wrong fight is a wrong call and costs what any wrong call costs; a right one is a right call. Either way
the member is lost as a helper (`lose_ally` on both outcome lists). **Rev 8 (m7):** the outcome lists cannot
tell verdict kinds apart (G11), so `lose_ally` runs on every naming as a cultist, by accusing, reporting, the
sigil choice or a fight: the member has been named, by you or by the handler's people, and will not help you
again. Accepted and said in §10.1's table; the confirm texts already say a naming "can't be taken back". Their
bag stays where it is, and every cell of theirs keeps a route that needs no conversation with them (§5.1).

Under `reveal: "now"` a `trust` verdict tells the player at once whether that suspect was guilty (M7). Per-
kind reveal does not exist (G11); accepted: the verdict cannot be taken back, so the answer is paid for.

### 8.2 Close (B1)

**No early close** (playtest lesson: fixture A's handler closed a case from the opening chat at 0 clues,
`P10_BL_RESULTS.md`). The handler's hub offers "I'm ready to go below" only once the player has made at
least one call (`globalVars.deduction_right > 0 || globalVars.deduction_wrong_calls > 0 ||
globalVars.deduction_missed > 0`, written at each verdict under `reveal: "now"`, dc:383-384), **or** the tide
has passed its `rite` threshold (`doom_threshold_rite`, §10.1); never on the opening knot, never as a first
choice. Rev 8 (m6): rev 7's "or holds 9 cells" is cut, because no global counts the cells held and the ink
would have had to add up 17 `se_intel_*` globals. **The hub is the second close route** (doom rev 2, DB16):
the `rite` threshold offers the close once, and a player who answers "Not yet" closes here when ready. Its status line always says how many members are unnamed and, while
any are, the notes reminder: "Marks in your notebook are only notes. Only what you say to someone, or
report to me, counts." (final_R1 R1-F7: shown whenever anyone is unnamed.)

Warned, through the handler: "Once you go below, there's no coming back up to ask questions. Anyone you
haven't named stands in the circle." The choices, inside the close knot, the safe one first:
- "Not yet".
- "Go below": `#verdict_close`, then the debrief and Finish (below). The player picks the way by walking:
  the vestry stairs or, with Wrona's favour, the terrace's sea door.

**The doors open from the server, at the debrief's Finish (B1, n1).** `stakes.onClose` is not run by
"Go below". It runs when the player presses **Finish** on the debrief, and only once Finish is settled
(`finish_deduction_case!`, dc:521-556: the collected actions, then the tasks, then
`onClose` under token `close`). `unlock_door` is a server action there (`run_deduction_actions!`,
dc:558-603; `unlock_room!`, `game.rb:150-156`), and each action's `condition` is read
first by the server's `ActionCondition` (dc:565; grammar at
`lib/break_escape/action_condition.rb:9-14`): every term is `globalVars.name`, `!globalVars.name` or
`globalVars.name` with `===`, `!==`, `>=`, `<=`, `>` or `<` and a literal, joined by `&&` or `||`. **Anything
else, a bare name or `==` included, is malformed and false**, so the action silently never runs (N1).
Nothing lints this yet (X14, §15), so the build checks every server-run condition by hand.

```jsonc
"onClose": [
  { "type": "unlock_door", "room_id": "lodge_vestry" },
  { "type": "unlock_door", "room_id": "lodge_undercroft" },
  { "type": "unlock_door", "room_id": "lodge_sea_steps", "condition": "globalVars.eh_sea_door_known" },
  { "type": "hint", "message": "Somewhere below the hall, a bolt draws back. The vestry stair is open." },
  { "type": "hint", "message": "And on the terrace, the sea door swings on its chain.",
    "condition": "globalVars.eh_sea_door_known" },
  { "type": "set_global", "key": "lodge_gone_below", "value": true }
  // plus the §10.2 end-game actions and the §10.3 export mirrors, every condition in this grammar
]
```

**What the player sees, from "Go below" to the open doors** (the same for the close the `rite` threshold
offers, which runs the same close and the same `onClose`):
1. In the handler's phone thread, "Go below" sends `#verdict_close`; the handler's last line in the knot is
   "Your case file will open on my debrief. When you've read it, the way down will open." (f3: it is the
   player's own case file, not notes from the handler) (and, when
   `eh_sea_door_known`, "Tomasz's sea door will open too: you could come at them from behind."). The
   server closes the case and discloses it (`retry: 0`, so there is no retry panel).
2. The player closes the phone. After one idle second the case file opens by itself on the **debrief**
   (`openDebrief`, `deduction-runtime.js:822`; `IDLE_MS` 1000, :29). The board is a minigame, so the
   player cannot walk while it is open; if a conversation or minigame is still open, the debrief waits for it.
3. The debrief: one card per member, the closing line (§11), and right above Finish the finish line
   "Finish closes your case file. The way below opens; the night isn't over." (`debrief.finishGoesOnLine`;
   drawn by `finishLineOf`, `deduction-model.js:443-448`, from `finishEnds`, which is false here). Its only way out is **Finish**: × and Esc on
   the debrief also run Finish (`requestClose`, `deduction-view.js:522-526`).
4. Finish holds movement (`finishDebrief`, `deduction-runtime.js:872`). There is no ending warning,
   because no `missionConclusion` task is due yet (build check, condition 5). The server runs `onClose`; the
   browser runs its effects: the doors unlock, then the two hint toasts above, then the §10.2 changes.
5. Movement returns. The vestry door (biometric) and the stairs below it are open whether or not the player
   ever lifted a print; the sea door is open only with Wrona's favour. The player walks down.
6. **Something stays on screen (f3).** The last `onClose` action sets `lodge_gone_below` (declared false),
   which unlocks the aim **"Stop the rite"** through `unlockCondition: { "globalVariable": "lodge_gone_below" }`
   (`objectives-manager.js:1082-1100`). Its tasks: "Go down through the vestry" (or, with Wrona's favour,
   "or by the sea door"), "Find the tide gate" (already marked when `eh_gate_known`, §7), "Close the tide
   gate". A player who missed the toasts in another room sees the aim in the objectives list. No music
   credits or closing-card entry keys on `lodge_gone_below`, so `finishEnds` stays false
   (`deduction_finish_ends?`, dc:761-781) and Finish shows no ending warning; "Stop the
   rite" is not a `missionConclusion` aim until the tide gate (condition 5).

So the player never meets a locked end-game door expecting it open: between "Go below" and Finish they
cannot move except for the moment before the board opens. If Finish does not settle (a task refused), the
toast says "The case file could not be closed yet. Open the case file to try again." (`toastFinishStopped`)
and the doors stay shut; the build's end-to-end check (Go below, debrief, Finish, walk down both ways) proves
it settles. The vestry door's sign ("Members of the inner circle only") covers anyone who tries it early.

**What the close does to the tide (rev 8, M2).** The engine's real flow, from the code:
1. **"Go below" (`/close`).** Every unnamed suspect gets a stored `clear`/`none` verdict (`close_deduction_case!`,
   dc:421), so an unnamed cultist is graded `missed_guilty` and an unnamed innocent `right_clear`. With
   `retry: 0` the case is disclosed at once (dc:426-428): `disclose_deduction_case!` writes the counts,
   `deduction_closed = true` and `deduction_solved` (dc:733-743, the flag at :738). No outcome list runs yet.
2. **Finish (`/finish`).** `deduction_finish_plan` collects, per judged suspect, the actions of the outcome
   list; for a suspect named before the close only the close-timed ones, and for one whose verdict token never
   ran (every unnamed suspect) **every action, at every timing** (dc:805-813). They run first, under tokens
   `c:<s>`, through `run_deduction_actions!`, then the tasks, then `onClose` (dc:530-551).
3. **So, unguarded,** each unnamed cultist would add `vouched` and show "Whoever you just spoke for went
   straight to the vestry" (false: the player spoke for nobody), each unnamed innocent would add `right_call`,
   and a level near 100 could cross `rite` during Finish, issuing its "Go down now?" confirm after the case had
   closed.

**The fix, with no engine change.** The runner reads each action's `condition` against the server's globals
before it runs or becomes an effect (dc:565), and disclosure has already written `deduction_closed = true`
before Finish. So every outcome-list `doom_add` and the `vouched` hint carry
`"condition": "globalVars.deduction_closed !== true"` (true at every verdict made while the case is open,
because the global is declared false; `ActionCondition` treats a missing global as undefined, `!==` true,
`lib/break_escape/action_condition.rb:100-114`). At Finish they are skipped: **the close adds nothing to the
tide and shows no wrong-call line.** The doom bar's thresholds run through the same extracted runner
(`DOOM_BAR_DESIGN.md` §3.4, the server half of dc:558-603), so the `rite` threshold's `confirm_action` and the
handler lines (written as `hint` actions) carry the same condition: if drift ever crosses a mark after the close
(drift pauses in the debrief, a minigame, and in conversations, `pauseIn`, §10.1, but runs again below), the
mark latches silently and offers nothing. **An unnamed cultist stands in the circle as a robed figure**
(`deduction_missed`, §10.2), not as a rise, which fits `closeRoute`'s "Anyone you haven't named stays in the
circle". If a stale confirm ever did show (a second tab), "Go below" is harmless: `close()` returns at once on a
closed case (`deduction-runtime.js:615-616`). One residual for the doom packets, logged as ask **DA-1 to
DB-D1** (not a new packet): the browser drops a pending doom effect whose actions offer `verdict_close` once
`deduction_closed` is true, so a reload can never replay one. Probe P8 (open, §19 L0) proves the flow.

No NPC lists `lodge_vestry`, `lodge_sea_steps` or `lodge_undercroft` in `unlockable`, and no ink has an
`#unlock_door` to them (§5.3 condition 5), so no NPC route can open them, forged or not. `eh_by_sea` (first
strike from behind the circle) is set by a top-level trigger on `room_entered:lodge_sea_steps`
(`core/rooms.js:3249`), not on a close line, so its value never races the close. Anyone without a verdict is
"Not named".

Two engine notes, both in §15: DL6's `beyond_close` does not yet read `onClose` (G15, one line in the
validator); and the server does not check closure before an NPC unlock (G16, logged as an engine
question, not this plan's to fix; this plan sidesteps it by giving no NPC the unlock).

### 8.3 The sigil choice (d15=b: the leak is accepted)

Sworn is the sigil alone, so a shipped knot that names the bearer tells a file-reader who is guilty. The
owner accepts that: a player who reads the game files to cheat spoils only their own night, and a
randomised mission can come later for replay value (§18). So the knot is written **once**, plainly:
- The handler's knot "About the sigil" is offered when the sigil cell is held
  (`se_intel_<sigil cell>`, the ordinary intel global) and Harriet has no verdict. No `onEarn`, no
  `lodge_sigil_holder` global, no five copies.
- The handler says what the player found and asks, without reciting the profile rule (final_R1 R1-F6):
  "The Drowned Star, and it's Harriet Quayle's. What do you want to do?" (one line for both finds, the ring and the robe) Choices, the
  safe one first: "Leave it and watch" (no verdict); "Confront her now" → confirm ("Name her to her face?
  It can't be taken back.") "Not yet" / "Confront her" → `#verdict:accuse:ded_l_quayle`; "Have it taken off
  her before the rite" → confirm ("Have her stopped at the vestry? It counts as naming her.") "Not yet" /
  "Have it taken" → `#verdict:act:ded_l_quayle`.
- The two find texts (the ring in the handbag, the robe in the chest) are what tell the player whose it
  is; the knot names her because the player already knows. Credits may now name her too (§11). Item names
  stay neutral ("Ring", "Robe", m12), because a player browsing the tray is not reading files.

---

## 9. Tamper and recovery (D18: game events only)

**Nothing on a timer.** Evidence is lost only when the player presses Kwame until he reports, or names an
innocent. A slow, careful player loses nothing. Every list mixes guilty and innocent cells (DL32(e));
every faded cell keeps an ungated, always-available route (DL7).

| Beat | Fires on | Tamper list (fades the first unheld) | Toast | Gated route (closedBy) → surviving route |
|---|---|---|---|---|
| **T1 Word gets round** | Kwame, pressed, reaches his `reports` threshold (§3.3; Gwen cannot be pressed, n14) | Wrona flask, Quayle sigil, Oduya leaf, Hargreaves leaf | "Word's got round that you're asking questions. Someone has been tidying away what they don't want found." (m5) | Duffel → terrace bench; handbag → robe in the vestry; briefcase → her phone and her mailbox; tote → her photocopy (show me) |
| **T2 The circle hears** | The first wrong call (escalation step 1) | Menon keys, Oduya where, Quayle where | "They know someone is asking. A door's history has been wiped, and things have been moved." | Laptop bag → AV laptop; door-log row → her phone's selfie; door-log row → the vestry panel |

T2 on Menon's keys removes **only the keys item** from his laptop bag; the AV password card stays in the
pocket (n8), so the lockpicked bag still opens the laptop, and Oduya's favour is never the only way left.
A wrong guess at a PIN, password or lock never tampers (S9), and neither does the tide bar's level or its
drift (§5.3 condition 16). A fight started on an innocent is a wrong call and fires T2 like any other. The
debrief lists what was destroyed and what was recovered.

---

## 10. Stakes and the end game (S5)

The server counts (`deduction_case.rb`, cited `dc:` at HEAD): `wrongCount` +1 only on `wrong_guilty` (dc:380),
which drives `escalation` (`run_escalation!`, dc:709-722); `deduction_wrong_calls`, `deduction_missed`,
`deduction_right` are written at each verdict under `reveal: "now"` (dc:383-384) and at disclosure
(dc:733-743), and go to the browser as server globals (`game.rb:258-261`, `main.js:163`); the outcome lists run
at the verdict (dc:378). So:

### 10.1 During the case: the tide bar (d7=b; per DOOM_BAR_DESIGN rev 3)

The owner chose a **doom/tide bar in the HUD** with marked trigger points, hastened by the player's actions,
with an optional slow real-time drift set per mission. It is a **new reusable engine mechanic**, designed in
`planning_notes/phishing_and_social_engineering/deduction/DOOM_BAR_DESIGN.md` **rev 3 (a4702cb59)**. This
section is the **lodge's authored data** in that design's model: the top-level `doom` block (its §2.1),
`doom_add` actions naming a source (§2.2), server-run deltas on the outcome lists (§2.3), thresholds that run
once and latch (§3.4), and the server-written globals `doom_level` and `doom_threshold_<id>` (§4). The design
settles its Q1 to Q11 (§8); Q7 (sound and art: v1 reuses `playUISound('alert')` and CSS) and Q12 (`showWhen`)
are with the owner, and the lodge follows both recommendations. The build of the lodge's part is the design's
packet **DB-I**.

**The cap the lodge assumes (rev 8, M1).** Doom rev 2 caps drift **on its own rise**: `drift = min(floor(
perMinute × counted minutes), until − start)` and `level = clamp(start + added + drift, 0, max)`
(`DOOM_BAR_DESIGN.md` §3.1). With `start: 23` and `until: 35`, drift adds at most **12**, whatever the rises; a
wrong call never eats earned drift. Every number below is under that rule (rev 7's arithmetic, which a review
found mixed the combined and drift-only readings, is withdrawn).

```jsonc
"doom": {
  "label": "Tide",
  "description": "The tide is rising in the undercroft. Mistakes bring it in sooner.",
  "style": "tide", "icon": "wave",
  "max": 100, "start": 23,                       // 23 reads "1.2 ft" (was "1 ft"): the night starts at slack water (provisional, L6 R1 M5; one `doom_start` value in the ERB)
  "showWhen": "eh_briefing_done",                // doom Q12 (owner, pending): the bar draws once the brief has explained it
  "display": { "format": "unit", "unit": "ft", "scale": 0.05, "decimals": 1 },   // LODGE_FIX_PLAN P1: tenths (was 0); L6: "ft", not " ft" (contract section 2: the readout adds the space)
  "drift": { "perMinute": 0.5, "from": "eh_briefing_done", "until": 35,       // LODGE_FIX_PLAN P1: 0.5 (was 0.25); drift's own rise: at most +12
             "pauseIn": ["vm", "conversation", "minigame"] },                  // replaces rev 7's pauseInVm
  "driftBelowMarks": true,                       // DB17: until 35 < the first mark, 50
  "expectMinutes": 45,
  "sources": {
    "wrong_call": { "amount": 27, "reason": "Wrong call: the circle was warned", "repeat": 3 },
    "vouched":    { "amount": 27, "reason": "You vouched for one of the circle", "repeat": 2 },
    "right_call": { "amount": 1,  "reason": "Word gets round that someone is asking", "repeat": 5, "toast": false },
    "right_clear": { "amount": -3, "reason": "You cleared a member: the water draws back a little", "repeat": 3 },   // L6, R2-m8
    "word_out":   { "amount": 3,  "reason": "Kwame has been talking", "repeat": 1 }
  },
  "thresholds": [
    { "id": "stirs", "at": 50, "label": "The circle stirs", "icon": "wave",
      "actions": [ { "type": "hint", "condition": "globalVars.deduction_closed !== true",
        "message": "Handler: \"The tide's turned early. They know someone's asking, and they've moved the rite up.\"" } ] },
    { "id": "robes", "at": 70, "label": "Robes on the stairs", "icon": "eye",
      "actions": [ { "type": "hint", "condition": "globalVars.deduction_closed !== true",
        "message": "Handler: \"Another foot. There are robes on the vestry stairs now.\"" } ] },
    { "id": "rite",  "at": 100, "label": "The rite begins", "icon": "skull",
      "actions": [ { "type": "confirm_action", "condition": "globalVars.deduction_closed !== true",
        "text": "The water's in the undercroft. Go down now? Anyone you haven't named stands in the circle.",
        "cancelLabel": "Not yet", "confirmLabel": "Go below",
        "onConfirm": [ { "type": "verdict_close" } ] } ] }
  ]
}
```

`doom_level` (declared at 23, the same `doom_start`), `doom_threshold_stirs`, `_robes`, `_rite` and `deduction_closed` (declared
false) go in `globalVariables` (the design's DB7). The handler lines are `hint` actions rather than threshold
`toast`s, because a `toast` cannot carry a condition (§8.2, §5.3 condition 18). `pauseIn` adds `conversation`
and `minigame` to the default `vm`: drift counts only time spent walking the lodge, as rev 6's chats-paused
drift did, and it never runs while the debrief is open. `pauseIn` also pauses drift while the browser window
is blurred (doom rev 3, n12: kept on purpose, so a console in another window does not run the clock); it only
slows drift, which the table below already caps, and `pauseIn: []` would be the way to turn it off, which the
lodge does not. The lodge's thresholds open no door; if one ever does, it opens it with a top-level
`unlock_door` action (doom rev 3, DB20), never an unguarded gate. `right_call` sets `toast: false` (the design's m9), so
a right call moves the bar without a card; the wrong ones always show.

**When the rite's offer arrives (R2-m7).** The guesser reaches 100 on a third wrong call, which can come from an
accuse knot (a conversation open) or from EP1's "Fight" (combat starting). The `rite` threshold's
`confirm_action` waits for the open conversation, the EP1 confirm and any open minigame to close before it
shows, as the debrief does; and a "Go below" accepted in the middle of a fight is safe (the fight ends and the
close runs). The wait is engine code (L6 R1 B1, doom/CONTRACT.md §8; `systems/player-idle.js`, shared with the debrief's
idle check): one continuous second with no open minigame, confirm or unsettled first-punch request. Both are checked in L6's Haiku run.

**What moves it** (d4: wrong is far worse than right; d21b: a fumbled approach costs nothing):

| Event | Source | Wiring | Why |
|---|---|---|---|
| A wrong call (an innocent named by any kind: accuse, report, act, a fight) | `wrong_call` +27 | `stakes.onWrongGuilty: [{ "type": "doom_add", "source": "wrong_call", "condition": "globalVars.deduction_closed !== true" }]`, server-run at the verdict | The headline cost |
| Vouching for a cultist | `vouched` +30 (+27 before the cult penalty, CULT_PENALTY_PLAN §2) | `stakes.onMissedGuilty`, `at: "verdict"`, the same condition (and on the hint "Whoever you just spoke for went straight to the vestry. Watch the tide.") | Hastened, as the owner asked, and as costly as a wrong call (a vouched cultist is a wrong outcome, dc:285). It counts toward no forced close: nothing forces the close (d19 a, below) |
| A right call: a cultist named | none (cult penalty, owner `cp_right_name_tide` a: `right_call` +1 dropped, since it showed "+0.1 ft" on a correct call) | `stakes.onRightGuilty` is empty | One fewer voice at the rite is the reward |
| A right call: an innocent vouched for | an authored fall of 3 (orchestrator, R2-m8; `doom_add` with amount -3 and the same condition) | `stakes.onRightClear` | Clearing an innocent is worth doing (doom Q1 allows authored falls; passed thresholds stay passed). **L6 re-runs the tide table in the simulator** with this -3 before it lands |
| Starting a fight | none of its own | The fight is the naming (§8.1), and the naming's outcome list carries the rise | Per DOOM_BAR_DESIGN Q6: one rise per naming, never doubled |
| Pressing Kwame to his report threshold (T1, §9) | `word_out` +3 | Kwame's single `eventMapping` on his `reports` beat, `onceOnly: true`, holding both the T1 tamper and `{ "type": "doom_add", "source": "word_out" }` (client-run; `repeat: 1` and the `doom_sent:` replay guard make a second firing a no-op, doom §3.6) (rev 8, m14) | Word gets round |
| Drift | 0.5 a counted minute from the briefing, its own rise capped at 12 | `drift` | Atmosphere: the bar is never quite still, but patience alone never reaches a mark (D18, DB17) |
| An unnamed suspect at the close | none | The outcome lists' conditions skip at Finish (§8.2) | The close is not a call; the unnamed cultist stands in the circle as a robed figure (§10.2) |
| Caught snooping, a wrong PIN or password, a failed carry or food drop | none | — | Little punishment for trying (d21b, S9) |

One source lowers the tide: `right_clear` (-3, `repeat` 3), for an innocent vouched for. A passed mark stays passed, so a fall never un-crosses one.

**What that gives: the simulation (rev 8, M1).** "Counted minutes" are walking minutes (drift pauses in
chats and minigames), so each row's drift is an upper bound for that wall time. The L6 simulator asserts every
row, including the two close rows.

| Run | Calls | Counted min | Level at the close | Added at Finish | Marks crossed | Finale tier (§10.2) |
|---|---|---|---|---|---|---|
| Careful (§13.4) | 2 cultists named (0), 3 innocents vouched (-9) | 40 | 23 - 9 + 12 = **26** | 0 | none | solved: the circle falters |
| Careful, slow, Kwame pressed | the same, `word_out` | 60+ | 23 - 9 + 12 + 3 = **29** | 0 | none | solved |
| Fast (§13.1): cultists named, three unnamed | 2 right | 20 | 23 + 10 = **33** | 0 | none | solved |
| One mistake among right calls | 1 wrong, 2 named, 2 vouched | 45 | 23 + 27 - 6 + 12 = **56** | 0 | stirs | waking |
| One mistake, worst case | the same, `word_out` | 60+ | 23 + 27 - 6 + 12 + 3 = **59** | 0 | stirs | waking (never robes) |
| One mistake, as the only call at minute 3 | 1 wrong | 3 | 23 + 27 + 1 = **51** | - | stirs, at once (L6 R1 M5) | - |
| One mistake, after three innocents are vouched | 3 vouched (-9), then 1 wrong | 0 | 23 - 9 + 27 = **41** | - | none: the falls came first, so a lone mistake never stirs (the order the sim reports) | - |
| Recovering (§13.3) | 1 wrong, 2 named, two unnamed innocents | 30 | 23 + 27 + 12 = **62** | 0 | stirs | waking |
| Unnamed cultist | 1 right (Quayle), four unnamed incl. Oduya | 20 | 23 + 10 = **33** | 0 | none | waking, one robed figure |
| Two mistakes, at once | 2 wrong | 2 | 23 + 54 + 1 = **78** | - | stirs, robes | - |
| Hasty (§13.5) | 2 wrong, 1 named, Oduya and Hargreaves unnamed | 10 | 23 + 54 + 5 = **82** | 0 | stirs, robes | risen, doormen, one robed figure |
| A vouch and a wrong call | 1 vouched cultist, 1 wrong, 1 named, 2 innocents vouched | 30 | 23 + 57 - 6 + 12 = **86** | 0 | stirs, robes | risen, one robed figure |
| Two mistakes, worst case | 2 wrong, 2 named, `word_out`, the third innocent unnamed | 60+ | 23 + 54 + 12 + 3 = **92** | 0 | stirs, robes | risen (never the rite) |
| Three mistakes, falls first | 2 vouched cultists, 1 wrong, 2 innocents vouched first (-6) | 0 | 23 - 6 + 87, clamped to **100** | - | all three: three tide-bearing mistakes always cross the rite (cult penalty) | stands |
| Guesser, minute 3 | 3 wrong, 2 named (any order) | 0 | 23 + 81, clamped to **100** at the third wrong | 0 | all three; the rite's offer once | stands |
| Three wrong, nothing else | 3 wrong | 0 | 23 + 81 = **100** (104 clamped) | - | all three | stands |

Cult penalty (CULT_PENALTY_PLAN §2, CP-D): the rows above are re-run with `vouched` +30 and no `right_call`. One tide-bearing mistake ends at most **68**, two end 74 to 98 (always the robes, never the rite), three always cross the rite; five mistakes of any kind (`lodge_fed`) skip the fight for the fed cutscene and LOST (§10.2). The prose below is the pre-penalty record.

Rev 8.1 / L6: the table is re-run in `test/js/lodge-tide-sim.test.mjs` with the right vouch's fall of -3 (source
`right_clear`, `repeat` 3), and the close rows (unnamed members, a close at 98, a mark crossed after the close) too.
What the sim found, for the owner (re-run with `start: 23`, L6 R1 M5): **a lone mistake now stirs the moment it lands, whatever
order the calls come in, as long as it is not preceded by vouching for innocents** (rises first it is always 50 or more;
three innocents vouched first, then one mistake, is 41 and never stirs: that falls-first order is in the table). **One mistake
never reaches the robes** (at most 67); **two mistakes bring the robes at once** (77 or more) **and can sit at 68 at zero
drift after the falls** (both cultists vouched, three innocents vouched: the robes stay latched, so the finale reads the
latch, §10.2); **three mistakes reach the rite on the rises-first order** (clamped at 100, 94 after two vouches) **but not on a
falls-first order** (98: the rite is never offered, the handler's hub is the only way down). A vouched cultist, one cultist named, three
innocents vouched and 40 minutes is **52**, and stirs. Keep -3: nothing here costs the player, since the rite is only an offer.
**A falls-first lone mistake can stir later with no visible cause (L6 R1 round 2, n4).** Three innocents vouched first, then one mistake: 41, under the first mark. Drift (its own rise stops at 35 less the opening, so up to +12, `until: 35`) then carries it over 50 on a later tick, and "The circle stirs" arrives with no call beside it. **Recommendation: acceptable, no data change.** Drift is the tide rising by design; the player has made a mistake and vouched three innocents, so the bar is honestly near the line; the mark card says what it is, and the stir changes nothing mechanical beyond the Codex line (the finale reads the latch, never the call that caused it). A cheap fix exists if a playtest shows confusion: a hint on the mark's card, "The tide has been rising all night", for a mark crossed with no call in the last minute. Not built.
**The 23 is provisional (an owner item, R1 M5):** the one value is `doom_start` at the top of the scenario's ERB
(`doom.start` and the declared `doom_level` both read it); `test/js/lodge-tide-sim.test.mjs` pins its expectations to
`START = 23` and checks this table's bold numbers, so flipping it means changing both values and re-running the sim.
At 20 a lone mistake lands on 47, three short of the first mark, and the bar's first warning arrives detached from its cause.
`start: 23` reads "1.2 ft" (1.15, LODGE_FIX_PLAN P1; both the bar and the board show tenths); drift's own rise is capped at 12 (`until: 35`).

So, under the drift-only cap and with no help from drift or right calls: **one mistake** (a wrong call or a
vouched cultist) **makes the circle stir** at once, bar the falls-first order above (the mark latched; 41 to 67 at the close with the other calls made; 50 as
a lone first call); **two mistakes bring the robes** (77 to 94); **three reach the rite** on the rises-first order
(104 or more before the clamp). One mistake is meant to stop at the stirring, never
the robes: the worst case is 67. A careful player crosses no mark (at most 40). The close adds nothing (M2). The
bar's markers show what is coming (per DOOM_BAR_DESIGN Q10: labels shown in advance).

**The marks** (latched; each runs once; every effect is a line, a light, music, a global or the warned
close, never a fade or a grant, §5.3 condition 16; every one is silent after the close, condition 18):
- `stirs` (50): the hint above; a top-level trigger (L6: `on: "doom_threshold"` with `where: { id: "stirs" }`; the browser emits
  that event with the id in its data and, since 75ed20f14, also `doom_threshold:<id>`, so a trigger may use either form: the sim
  reads both) with `condition: "globalVars.deduction_closed !== true"`, runs a `lighting_dip` and adds the Codex lectern's next
  marginalia line. **The dip does nothing until the lodge has a `lighting` block** (`initLighting` sets no system without one,
  `lighting.js:1924-1926`): it is kept as authored and lands with the lodge lighting pass (L7l, §19), not in L6 (L6 R1 M1). The
  Codex lectern is in the locked vestry, so its marginalia is late lore, not mark feedback: the hint and the mark card carry the mark.
- `robes` (70): the hint; **the music's heavier layer is deferred** (L6 R1 m12, owner decision 4: the foyer board already mirrors the bar; it lands with §14's music switch and L8, not in L6). Nothing hostile appears mid-case: the doormen are
  revealed only at the close, read through `doom_threshold_robes` (§10.2).
- `rite` (100): **an offer, once, that can be declined** (doom rev 2 §2.3, Q4, DB16): the warned confirm above,
  "Not yet" as the cancel. A threshold runs once (the design's §3.4), so the bar never offers again; the
  handler's hub is the second close route and offers "Go below" from then on (§8.2), and the debrief and
  finale follow whenever the player goes. **No hard fail, no forced close.**

**Marks before the briefing (L6 R1 m10).** A mark's event, hint and trigger fire even while the bar is still hidden (`held: true` at the crossing: the card is held, the rest is not). Every suspect's verdict route (accuse, report, vouch, a fight) is open from the start: no suspect's ink gates on `eh_briefing_done` (only the handler's sets it). A verdict made before the briefing could therefore draw the handler's "The tide's turned early" line before the tide has been introduced. Recorded for **L3** (gate the verdict choices, or the confirms, on the briefing); the data keeps its once-only hints, so no briefing condition goes on a threshold's actions.

**What stays on the wrong call itself**, not on the bar: `escalation` step 1 still sets `eh_circle_warned`
(`cost: true`: Gwen's ink stops offering her keys) and fires T2 (§9). Rev 6's escalation steps 2 and 3
(their handler lines and the forced-close offer) are gone; nothing replaces them with a forced close.

**The brass tide board in the foyer** stays as the diegetic mirror (the design's DB-I), and from rev 8 (m5)
its text matches the HUD's rounding (`scale 0.05`, `decimals 1` from LODGE_FIX_PLAN P1: both show tenths, the board with one variant per run of levels that read alike, generated in the ERB; the bands below keep their wording at 30, 50, 70 and 90), so the board and the bar never disagree. `textVariants` on the
level, first match wins: `globalVars.doom_level >= 90` "Undercroft: 5 ft. The lower steps are under.";
`>= 70` "Undercroft: 4 ft and rising fast."; `>= 50` "Undercroft: 3 ft and rising."; `>= 30` "Undercroft:
2 ft."; default "Undercroft: 1 ft. Slack water." The marks fall on the 3, 4 and 5 ft lines. The stairs' sign
in the vestry repeats it (**deferred**: L6 R1 m12, owner decision 4, to L8 with the vestry's art; the foyer board is the mirror until then). The game clock carries no stakes (no anchors; `game-clock.js:15-21`).

**Server counts the lodge still reads.** `deduction_wrong_calls`, `deduction_missed` and `deduction_right`
are written at each verdict under `reveal: "now"` (dc:383-384) and at disclosure; §10.2's robed figures and
§14's light and music read them. Every top-level trigger on a count says `once: false`
(`scenario-triggers.js:108`: triggers default to once). Disclosure rewrites `deduction_missed` to count the
unnamed cultists; nothing in the case reacts to that change but §10.2's `onClose` rows.

| Outcome (server, per verdict) | Effect besides the tide | What the player feels |
|---|---|---|
| Wrong call 1 | `eh_circle_warned`; T2; handler: "That's a wrong one. They'll have heard." | The bar jumps more than a foot; a route closes |
| Vouching for a cultist (`missed_guilty`) | `stakes.onMissedGuilty` with `at: "verdict"` (r4) and the close condition: "Whoever you just spoke for went straight to the vestry. Watch the tide." | Hastened, visible; never shown at Finish |
| Naming anyone a cultist, by any kind (accuse, report, the sigil choice, a fight) | That suspect's `lose_ally` (show me and favour close), on `onWrongGuilty` and `onRightGuilty` alike (DL32(d)). Rev 8 (m7): the lists cannot tell kinds apart (G11), so a report loses the helper too; accepted | You lose a helper whatever their truth |

**D19 (answered (a)), with doom rev 2.** Vouching for a cultist raises the tide as much as a wrong call, and
**counts toward no forced close: nothing forces the close.** The `rite` threshold **offers** the close once,
in a warned confirm that can be declined, whichever mix of mistakes got there; the handler's hub is the
second close route (DB16). The deduction escalation still counts only `wrong_guilty` (dc:380), and the lodge
keeps no escalation step with a close. Rev 7's "closes G10" and "the only forced-close offer" are withdrawn
(doom rev 2 §2.3, M9).

### 10.2 At close (the undercroft; `onClose` with the tide and the counts)

Each row is one or more `onClose` actions (run at Finish, §8.2), and each `condition` is the exact string the
server reads (N1; `&&` binds before `||`, no parentheses). The counts are final by then: the close's
disclosure has rewritten them (`disclose_deduction_case!`, dc:733-743) before Finish runs, and from rev 8
Finish adds nothing to the tide (§8.2), so `doom_level` at Finish is the level at the close (drift pauses in
the debrief).
`doom_level` and the latched `doom_threshold_<id>` are server-written (the design's §4), so `onClose` reads
them as they stand at Finish.

| `condition` (exact) | What waits below |
|---|---|
| `globalVars.lodge_fed !== true && globalVars.deduction_solved === true` | **The circle falters** (n13, below): `ded_l_manifest_dim`, one short telegraphed dread wave at low HP (rev 8, m11; the owner chose (a), yes one wave, 3 Dec, §21 O1), then the tide gate |
| `globalVars.lodge_fed !== true && globalVars.deduction_solved !== true && globalVars.doom_threshold_robes !== true` | **The Dreamer wakes**: `ded_l_manifest_waking` (the area attack on its slowest cycle) |
| `globalVars.lodge_fed !== true && globalVars.deduction_solved !== true && globalVars.doom_threshold_robes === true && globalVars.doom_threshold_rite !== true` | **The Dreamer rises**: `ded_l_manifest_risen` (more HP, the area attack more often) |
| `globalVars.lodge_fed !== true && globalVars.doom_threshold_rite === true` | **The Dreamer stands**: `ded_l_manifest_stands` with the full-tide pattern (most HP; the area attack with one ring since live run 2, two before: see the worst-case fallbacks in 10.2) |
| `globalVars.lodge_fed === true` (written just before these rows by one `set_global lodge_fed` row per minimal M >= 5, CULT_PENALTY_PLAN §4) | **Father Dagon in full flood**: no tier, no crowd, no fight. `ded_l_manifest_fed` (not hostile) rises at `dagon_post` from `t_lodge_fed_scene`; the cutscene names every mistake and ends LOST. Every row below and every stage trigger is gated on `lodge_fed !== true` (the four tiers above carry the prefix) |
| `globalVars.deduction_missed >= 1`; `globalVars.deduction_missed >= 2` | One robed figure each, whatever the tide; staged since Part 5 run 1: the same conditions on `t_lodge_stage_circle`, once the stair foot is clear (see the staged finale below) |
| `globalVars.doom_threshold_robes === true` | The two robed doormen on the vestry stairs (revealed at close, away from every suspect) |
| `globalVars.eh_end_a`; `globalVars.eh_end_b` | One extra robed figure each; staged: `t_lodge_stage_sent`, once the circle's figures are down |
| `globalVars.eh_player_warded`; `globalVars.eh_by_sea`; `globalVars.eh_gate_known` | Rewards: the first dread wave is blocked; first strike from behind the circle (`eh_by_sea` is set on entering the sea steps, so it is read by the encounter, not by `onClose`); the gate is marked. The harbour lamp is an item and needs no condition |

Exactly one manifestation row matches by construction (L6 R1, decision 3): rows 2 to 4 key on the **latched** marks, not the level, so a
fall (three innocents vouched after two mistakes can leave the level at 68) never moves the tier off what the HUD showed and the
robed doormen (read from the same latch). A solved case cannot latch the robes (at most 23 + 2 + 12 + 3 = 40, §10.1) and the rite
implies the robes. `lodge-tide-sim.test.mjs` checks the four rows over every reachable run, in both call orders; L7 reads these
strings from `stakes.onClose` and the sim then follows the data. **`onClose` rows read `doom_threshold_*` without the close
guard on purpose** (they run at Finish, after `deduction_closed` is true; L6 R1 M6): checklist 18's guard applies to everything
but `onClose`. **L7 as built:** four variants, not three (`ded_l_manifest_dim`, `_waking`, `_risen`, `_stands`): G21 gives "stands" its own numbers (`ring`s 2; one since live run 2, see 10.2), and without `statsWhen` that needs its own NPC, so row 4 reveals `_stands`, not `_risen`. The doormen stand in the undercroft's south-west corner (L7 follow-ups S2), just outside their own wake from the vestry stair's arrival, and the robed figures sit at least 3 tiles from the player's arrival and 3.5 from the Dreamer (S3), so the sea door still comes in behind them. The undercroft sits east of the vestry (above the bar) and the sea steps (now a 10x10 `room_closet`) join its east door, the only layout in which every door pair aligns (`check_door_alignment.py`). `eh_end_a`/`eh_end_b` reveal one extra robed figure each (`ded_l_backfire_a`, `_b`). `eh_by_sea` is a flavour hint in v1. **Stand-in sprites (L7 R1 Q7):** the doormen and figures use the `*_hacker_hood_down_v2` sheets (a hood is not a robe; whether they fit is the owner's A3 call, from a render on L8's review page), and the Dreamer's four variants use `male_spy_v2`, tinted and made see-through by `spriteStyle`, as a stand-in for the creature (A1).
**The Dreamer's
tiers stay pre-placed hidden variants** (`ded_l_manifest_dim`, `_waking`, `_risen`, `_stands`, each with its own
`behavior.hostile` numbers, revealed by one `onClose` row): doom rev 2 has no `statsWhen` in v1 (its §4.1; the
optional DB-J is not used by the lodge, and DB19 warns if the key appears).

**The final monster (d20=a).** New art and a new area attack, both asked through BE0 before any
generation (§20). One large hostile, "the Dreamer", in three states that share one sprite set (dim: half
formed and translucent; waking; risen), so the art ask is one creature plus its states, not three. **The
dread wave** is a new area attack: a telegraphed ring that expands from the creature (a wind-up of about
1.5 s with a visible tell, so it can always be dodged or blocked by the ward), damaging the player inside
the ring when it lands; with it, a `lighting_dip` and the line "The dark presses in." It needs a combat
change (engine packet EP3, §15 G21, §19): an area attack type for a hostile, with a radius, a wind-up, a
cooldown and a tell, read from the hostile's data so other missions can reuse it. Until EP3 and the art
land, the slices build against existing hostile sprites at scaled HP and a `lighting_dip` for the wave (the
rev 6 stand-in), so the end-game wiring does not wait on art. The tide gate (warned confirm with "Not yet"
first, `activatedVar` via E6) floods the circle once the manifestation is weakened. Even the worst case is
beatable.

**A solved case gets the best finale, not the flattest (n13).** Short, but the most spectacular:
1. The player comes down to a circle with gaps in it: two empty places, two robes hanging unworn on the
   hooks (`textVariants` on the hooks read `deduction_right`), the chant thin and ragged.
2. The rite falters on screen: a `lighting_dip`, the music drops a layer, and the Codex lectern's
   marginalia, read from the stairs, gains its last line: "Too few. The deep will not answer too few."
3. The dim manifestation half-forms and drags itself toward the steps; the robed figures who remain break
   and flee (no fight with them). **Backfire figures stay (L7 R1 Q4):** a favour that went wrong (`eh_end_a`, `eh_end_b`) reveals its
   robed figure even in a solved case, because Quayle's backfire is written the moment the favour is done (`deduction_case.rb:503`) whatever is
   called later. That figure is a real fight, 40 HP and 6 damage each (at most two), the cost of the mistake the player made; the solved case's
   "no fight with the robed figures" covers the circle's own members only.
4. **One short wave (rev 8, m11; the owner chose (a), 3 Dec, §21 O1).** The dim manifestation lets out one dread wave,
   telegraphed, at the dim tier's low HP: the ward and the harbour lamp now matter for the best player too,
   and the new monster and its attack (d6, d20) are met by every player. The ward blocks it if held.
5. The tide gate is the climax, not a mop-up: the warned confirm, the sea comes through, a long
   `lighting_dip`, the music's closing cue, and the handler: "Slack water. Whatever it was, the sea has it
   back."
The worse cases keep the full fight; the solved case keeps the spectacle and one wave, not the grind. If the
owner prefers no fight for a solved case, step 4 is cut and the rest stands (the owner chose to keep it, 3 Dec).

**Worst-case fallbacks and the staged finale (L7 R1 M2; live run 2; redesigned after Part 5 run 1 and live run 3, 3 Dec).** Part 5 run 1 (a Sonnet hasty
persona, the stands tier, seven hostiles, about 360 HP) failed the bar: 2 KOs, not beaten in 325 s, about 20 damage dealt. All seven woke together and piled on (40 to 70 HP
in 3 to 7 s per engagement), the ring showed only once the crowd was on top, so it could not be dodged, each Respawn came back at 65 HP, and regen was 0.5 HP/s after 10 s.
Live run 3 then lost the risen and the waking tiers too, and reading robe hook B (3.9 tiles from the Dreamer) woke it. Lowering numbers again would not fix the shape, so the
finale is now **staged**, and every choice is one `<% fb_... %>` switch at the top of `scenario.json.erb` (the sim renders the defaults and flips each one):

1. **The stair foot.** The two doormen (the robes) are revealed at Finish, as before, and hold the foot of the vestry stair (posts (2.0, 6.2) and (1.6, 7.8) in the south-west corner, 3.8 and 5.3 tiles from the arrival, wake at 3.5 tiles; moved
   from mid-floor (4.6, 4.6) and (3.6, 6.0) in the L7 follow-ups, S2, `fb_sea_hold`). A Finish hint names them ("Two robed doormen hold the foot of the vestry stair.") and, when Wrona's favour is done, a second
   one signposts the advantage ("The doormen face the stair. The sea door comes in behind them."). By the sea door they are never met: the posts are 4 or more tiles from the tide gate, the sea door and the Dreamer fight, so a sea-door player does not wake them
   (they wake at the stair-side robe hooks). Live Part 5 run 2 found the old mid-floor posts 3.05 tiles from the gate, so they woke and joined about 9 s in; the
   sim now models who is awake at once, by the stairs and by the sea door.
   **They wake on the stair route whatever the player touches (L7 follow-ups, S4).** At the south-west foot they sit 3.8 tiles from the stair arrival, outside their own wake, so a robes player who walked east
   without passing the hooks would never meet them, the stair would never be clear and the circle (and the backfire figures) would never turn: the worst case skipped by walking past. `t_lodge_stair_wake`
   (`room_entered:lodge_undercroft`, once; condition `lodge_stair_held === true && eh_by_sea !== true`) runs `start_patrol` on each doorman: a deferred patrol of one waypoint ((2.4, 3.4) and (2.2, 4.4)) walks
   them up from the foot into the arrival's wake, and the ordinary chase takes over. A sea-door arrival (`eh_by_sea`) never starts it. It exists only with `fb_sea_hold`.
2. **The circle turns.** The circle's own figures (one per unnamed cultist) stay hidden until the stair foot is clear: both doormen down, no doormen (the robes never
   latched: `lodge_stair_held`, set by `onClose`, is false), or the player came in by the sea door. Then a light dip, the line "The chant breaks. The circle turns from the font
   and comes for you.", and they come for the player (the figures stand 3 or more tiles from where the player is when they are revealed, either arrival or where the previous wave
   stood, and 3.5 or more from the sleeping Dreamer, outside its 3-tile wake: L7 follow-ups S3; the revealed ring is out of the Dreamer's reach) (wake 6 tiles, `chaseSpeed` 100, slower than the player's 150, so they are seen crossing the room and can be out-walked).
3. **The favours' figures.** The backfire figures (`eh_end_a`, `eh_end_b`) come only when the circle's figures are down (or there were none), with a dip and "More robes step
   out of the dark: the favours you did tonight sent them." These are still the cost of a visible mistake, now a fight of their own.
4. **The Dreamer, alone.** Every tier stands in the far corner, (7.0, 7.6): 7.9 tiles from the stair arrival, 5.5 from the sea door, at least 4.2 from the hooks, the font and
   the gate (so reading them wakes nothing), and wakes only within 3 tiles (`fb_dreamer_aggro` 96 px, the ring's radius). Its first act is the ring, winding up for 2 s
   (`fb_ring_windup_ms`; the engine's floor for a 3-tile ring is 1.14 s), with nothing else on the player, so stepping out is always possible. It is slower than the player.
   A warded player hears "Hargreaves's charm is warm in your hand. It will turn the first wave." on arrival.

The stages are client triggers (`t_lodge_stage_*`) on the KO globals each foe now sets (`lodge_ko_doorman_1` ... `lodge_ko_figure_2`), so a KO'd foe stays down across a
Respawn and the fight resumes at the stage reached. The reveal conditions are the old `onClose` strings (`deduction_missed >= 1`, `>= 2`, `eh_end_a`, `eh_end_b`) read on the
client from the mirrored globals. `fb_staged = false` renders the old shape (every figure at Finish).

| Switch | Was | Now | Why |
|---|---|---|---|
| `fb_staged` | (no switch) | **true** | at most two foes at once; the Dreamer is met alone, so its ring can be read and dodged |
| `fb_doormen`, `fb_figures` | 2, 2 | 2, 2 | kept; 1 or 0 still chain (the sim plays both) |
| `fb_crowd_damage` | 2 | 2 | kept |
| `fb_backfire_damage` | 6 (not a switch) | **3** | a pair at 6 cost 39 HP in their own stage; at 3, 19 |
| `fb_crowd_speed` | 145 (engine) | **100** | foes are seen coming and can be out-walked (player 150) |
| `fb_stands_hp` | 200, then 160 | 160 | kept: twelve presses of the real combo |
| `fb_stands_damage` | 12, then 8 | **6** | every waking tier now swings for 6 (waking 10 to 6, risen 8 to 6, not switches); tiers differ by HP and ring |
| `fb_stands_rings` | 2, then 1 | 1 | kept |
| `fb_ring_windup_ms` | 1500 | **2000** | every tier; margin for a slower reader (an agent polls about once a second) |
| `fb_dreamer_aggro` | 160 (engine) | **96** | wakes within its ring's radius, not at 5 tiles; hook B no longer wakes it |
| `fb_sea_hold` | (no switch; posts mid-floor) | **true** | the doormen hold the south-west stair foot, out of reach of the sea door, the gate and the Dreamer fight (S2); false restores the old posts (the sim shows four on the player by the sea door) |
| `fb_free_ward` | false | false | not needed |
| `fb_regen` | engine (10 s, 0.5 HP/s, to 50) | **6 s, 1 HP/s, to 60** | a retreat to the vestry gives back 40 HP in under a minute, not 80 s for 40 |

**Owner note, not changed (Part 5 run 2, 3 Dec).** The hasty persona called the worst case "a little too gentle": 0 KOs, a 34.5 s fight, lowest HP 86 (bar run) and 72 (sea door), and nothing in it asked for anything the player had not done. The numbers are unchanged. Whether to raise the worst case (for example `fb_stands_hp`, `fb_crowd_damage` or a second ring) is an owner call: the bar is at most one KO in about 4 minutes, and the run cleared it by a wide margin. The bot punches perfectly and dodges only as fast as its tool round trips; runs by a human took up to three ring hits and 45 HP at the lowest (run C), still no KO.

*Model (one place; `test/js/lodge-tide-sim.test.mjs` recomputes it from the rendered data).* Player: 100 HP. A press throws the combo (`combat-config.js`: jab 10, jab 10,
cross 25, repeating), so 30 and 40 HP take 3 presses, 80 takes 6, 140 takes 10 and 160 takes 12 (the old model's "20 a punch" undercounted the Dreamer by a third). About one
press a second for a player who steps back in after each knockback (a landed punch throws the foe 62 px, past the 32 px reach), 70 % landing: time-to-kill = presses / 0.7 s.
Every NPC swings once per 2 s, so melee costs damage / 2 HP a second. A wave lands at the start and then once per (cooldown + wind-up). Worst case: every wave hits, nothing
blocked (Q takes 80 % off), each pair fought together with the harder hitter killed last.

| Stage (stands tier, both cultists unnamed, both favours backfired) | Foes at once | HP lost, worst case |
|---|---|---|
| Stair foot: two doormen (30 HP, 2 a swing) | 2 (1 + 1 HP/s) | 1 x 4.3 + 1 x 8.6 = **12.9** |
| The circle: two figures (30 HP, 2) | 2 | **12.9** |
| The favours: two backfire figures (40 HP, 3) | 2 (1.5 + 1.5 HP/s) | 1.5 x 4.3 + 1.5 x 8.6 = **19.3** |
| The Dreamer, stands (160 HP, 6, one 15 ring every 9 s) | 1 (3 HP/s) | 3 x 17.1 = 51.4 melee + 2 waves 30 = **81.4**; 51.4 with both rings dodged |
| **Total** | at most 3 HP/s at any time (Part 5 run 1: about 14) | **126.5 all-hit: one KO at most** (foes stay down); **96.5 stepping out of the rings: no KO** |

The other tiers, all-hit: risen (doormen, one figure, Dreamer 140 HP at 6, a 12 ring every 9 s) 12.9 + 4.3 + 42.9 + 24 = **84.1**; waking (Dreamer 80 HP at 6, a 12 ring)
25.7 + 12 = **37.7** plus any figures and favours; dim (30 HP at 5, one 10 wave) **20.7** plus any favours. No single stage costs a full bar. The punching time in the worst
case is about 43 s (8.6 + 8.6 + 8.6 + 17.1) plus two ring dodges and the walks: about 2 minutes for a careful human, inside the 4-minute bar, and still most of a health bar.

*Agents.* Live run 3 pressed punch 37 times without downing a 30 HP doorman: a stationary presser misses once knockback has opened the gap (both ways: a hit taken throws the
player 40 px). The re-run must step in to the target before each press (`L7_LIVE_RUN.md` Part 5 re-run setup); the bridge's `debugKO` remains only for downstream checks.

*Engine change with this redesign.* Respawn now always reloads at full health: the KO screen marks the reload (`markRespawn`, `player-health.js`), because the reset's own
sync is raced against 2 s and a sync queued behind a slow one was lost with the page (every Respawn in the live runs came back at 65, the last mid-fight save). Tests:
`test/js/player-health-persistence.test.mjs`.

The tide mirror reads the latches (L7 R1 m1): `eh_lodge_tide` is 0 with no `stirs` latch, 1 with `stirs` and no `robes`, 2 with `robes` and
no `rite`, 3 with `rite`.

### 10.3 Beyond this mission

`exportGlobals` carries `eh_lodge_wrong_calls`, `eh_lodge_missed`, `eh_lodge_solved` and `eh_lodge_tide`
(mirrored by `onClose`, G4), so a later Eldritch Hacker mission can read them (S5: a wrong-heavy night can
feed the hostile half of the game). `set_global` writes a fixed value
(`apply-actions.js:274-284`; the server's twin likewise), so each mirror is one action per value with a
grammar condition: `eh_lodge_wrong_calls` = 0, 1, 2, 3 on `globalVars.deduction_wrong_calls === 0` … `=== 2`
and `>= 3`; `eh_lodge_missed` = 0, 1, 2 on `=== 0`, `=== 1`, `>= 2`; `eh_lodge_solved` = true on
`globalVars.deduction_solved === true` (declared false); `eh_lodge_tide` = 0, 1, 2, 3 on no `doom_threshold_stirs` latch,
`doom_threshold_stirs` without `_robes`, `doom_threshold_robes` without `_rite`, and `doom_threshold_rite` (the design's §4
carry-over: a mirror global, no new carry code).

---

## 11. Ending and debrief

1. The case closes (warned) → the **debrief** first: one card per member (headshot, truth, verdict, mark
   and reasons, clues held, the deciding clause, and for a wrong or missed call which clue would have
   settled it; a fight shows as "named by starting a fight"), and the finish line above Finish: the case
   ends here, the mission does not (§8.2).
2. The player goes below: §10.2.
3. The tide gate completes `lodge_rite_ended`, sets `lodge_ending`, and the credits roll ("CASE CLOSED"),
   `creditsTheme: "cyber"` with the lodge's neutral ticker (eh_credits: outside the campaign). This is the
   mission's end, the one `missionConclusion` aim. Credits lines, one per member per outcome (DL32(c)):
   "<Full name> walked free to the circle." (`missed_guilty`), "<Full name> was thrown out of the Society
   for nothing." (`wrong_guilty`); count lines "The circle was too few, and the sea took back what
   stirred." (solved) / "The tide came in early."; a tide line by band ("Slack water." with no `stirs` latch, "The tide
   came in early." from the `stirs` latch, "Full tide. It very nearly had you." at 100); sigil lines by the
   player's choice, naming Harriet (d15=b).
   If the server refuses the conclusion, the engine's AP-3 behaviour applies (held for the owner's yes;
   BE0's reading: offline keeps the retry and the credits, a 4xx refusal shows "MISSION ENDED" and no
   "complete"); the lodge sets nothing of its own here.
4. `debrief.closingLine` (server-held): "One sigil, one shared login, one tattoo too many. A handle, a
   tattoo or a leaf on its own proved nothing; it took two signs together."
5. The handler's last message reflects the counts and the tide band only, in his deadpan register (d12).

---

## 12. Learning aims (CyBOK-style)

| Area | What the player does | Takeaway |
|---|---|---|
| Human Factors | Talks witnesses round, presses one, does favours | People help strangers; pressure has costs; a favour is a classic pretext |
| Adversarial Behaviours (SE) | Pretext call with prep; two lures; a landing page; a dropped QR card | Pretexting runs on facts the caller holds; good lures are specific; a phished mailbox leaks more than the login; a stray QR code is a lure too |
| Privacy & Online Rights | OSINT; a feed post gives a PIN | What you post is someone else's reconnaissance |
| AAA | A shared admin login told apart by device; a phone PIN guessed from a post or dusted off the pad; a cloned card; a key safe opened on a pretext | Shared accounts destroy accountability; a PIN from your own life is no secret; a spare credential is only as safe as the code that guards it |
| Physical security | Lockpicks, an RFID clone, a lifted print on a biometric reader, the reader logging the player under someone else's name, a hardware keylogger behind an unattended machine | Biometrics are not secrets; clear desks and screen locks matter; a locked screen still leaks the password typed to unlock it |
| Security Operations | Reads the door log, flags the impossible swipe; recovers after a tamper | Logs record credentials, not people; keep a second source |
| Defence (m11) | Sees Menon report the lure; reads the debrief card | Report it; MFA and no shared logins would have stopped it |
| Forensics | Dusts glasses; reads post and photo metadata | Attribution by metadata |
| Reasoning from evidence | Profiles, counts, elimination; gossip weighed against records | One indicator is never proof; acting on a hunch (or a fist) warns the adversary |

---

## 13. Walkthroughs (with cell ledgers for the simulator, M10)

### 13.1 Fast route (about 20 minutes)

| Step | Action | Cells gained | Held |
|---|---|---|---|
| 1 | Foyer: brief and board; Gwen points at the bar fridge. Gwen's topic | H where | 1 |
| 2 | "Show me" with all five | Q tattoo, W tattoo, H leaf, M DeepOne, O DeepOne | 6 |
| 3 | Catalogue PC: forum and directory | Q own_name, H own_name, W not_on_forum | 9 |
| 4 | Kwame's Wrona topic; Wrona's flask on the terrace bench | W terrace, W flask | 11 → nudge: Mei Lin and Tomasz can be decided (both clear) |
| 5 | Ring Siobhan's desk line from the lodge phone (the alarm engineer pretext; the company name is on the notice board); she gives the key-safe code; open the key safe and take the spare card; office; flag the caretaker swipe (Flag it, then CONFIRM) (rev 6: the clone route waits on G17) | Q, M, O where (n11) | 14 → **Quayle: Tidemarked.** Accuse her (right) |
| 6 | Oduya goes out for air (or: drop the catalogue in the bar and she takes it to the hall); lockpick her briefcase | O leaf | 15 → **Oduya: Scribe.** Accuse her (right) |
| 7 | Drop the speaker's clicker in the hall; Menon takes it to the foyer AV cupboard; lockpick his laptop bag | M keys | 16 → Menon clear |
| 8 | Handler: "I'm ready to go below" (offered: calls made), confirm, "Go below". The debrief opens by itself: all right; the finish line says the night goes on. Finish; the vestry stair opens; solved, so the circle falters (tide under 50); the tide gate; credits | — | 16 of 17 (sigil unheld) |

### 13.2 A creative route (social media and devices, no lockpicks)

| Step | Action | Cells gained | Held |
|---|---|---|---|
| 1 | Steps 1 to 4 above | 11 cells | 11 |
| 2 | In the hall: the "DeepOne" live post appears while Menon is in plain view at the AV desk running the slides; the metadata says DELPHINE-PHONE (fun 1) | (O DeepOne, held) | 11 |
| 3 | Ask Kwame for Mrs Oduya's lost property (the display case's handling gloves) and drop them by her stool; she takes them to the hall's display case; her phone on the shelf by her stool; PIN = her shop's anniversary, day and month, from Tidings | O where, O leaf | 13 → **Oduya: Scribe.** Report her |
| 4 | Foyer guest PC: phish Menon (forum-host renewal). His mailbox: the reader's enrolment list (Quayle, Menon, Siobhan). Kwame: "Nobody's cleared the sherry glass, Ravi's cup or Siobhan's mug." Dust the sherry glass; the reader accepts the lift and adds a live row in her name (n6); read the panel; open the robing chest | (M DeepOne, held); Q where, Q sigil | 15 → the sigil choice: "have it taken" (`act`) |
| 5 | Menon's one `have` cell can only hold the keys (sigil, both leaves, flask placed); the vestry's two prints fill `at_vestry`, so he was in the hall | — | Nudge: "You have enough to decide about Ravi." (clear, by count) |
| 6 | Wrona's favour: Gwen gives her keys if you mind the desk; fetch his tin | (W, held) | Sea door and lamp |
| 7 | Vouch for Hargreaves and Menon (`trust`, each through its confirm); "Go below", the debrief, Finish; then down by the sea door | — | 15 of 17 |

### 13.3 A recovering route

Accuse Wrona on the tattoo alone: wrong. The tide jumps more than a foot (23 + 27 = 50, plus drift: the circle stirs at once), Gwen
stops offering her keys, and T2 fades Menon's keys (the first unheld): his laptop bag is now empty of them.
The player rereads Tidemarked, gets into the office and reads the door log, then lockpicks Menon's bag: the
keys are gone, but the password card is still in the pocket (n8), and the AV laptop's key-loan log
restores the keys. Naming Quayle and Oduya right adds a little more, and the circle stirs (about 56 at 30
counted minutes, §10.1's table; one mistake never reaches the robes). Closing with Menon and Hargreaves unnamed
adds nothing at Finish (§8.2). Below, the Dreamer wakes: harder than a falter, still beatable. The debrief: "You named him before the evidence decided it."

### 13.4 A gadget route (rev 7, d21b: no lockpick, no phishing mail)

| Step | Action | Cells gained | Held |
|---|---|---|---|
| 1 | Steps 1 to 4 of §13.1, using gossip in place of two "show me"s (Oduya on Hargreaves's leaf, Hargreaves on Menon's DeepOne: both opening facts) | 11 cells | 11 |
| 2 | Drop Menon's raffle card inside the hall, away from the door; he carries it to the drum in the foyer (his post empties); clip the keylogger on his AV-desk dock while he is away; when he returns his locked screen makes him type his password, and the capture log shows it | (M online by Q, held) | 11 |
| 3 | Type the captured password into the AV laptop's sign-in | M where, M keys | 13 → Menon clear |
| 4 | Fetch cake from the bar fridge and drop it on the far side of the bar from Oduya's stool; while she eats, try her phone's PIN (her shop's anniversary from Tidings) | O where, O leaf | 15 → **Oduya: Scribe.** Report her (confirm, "Not yet" first) |
| 5 | Lift Quayle's print from her sherry glass (Kwame's tip); the vestry; flag the unenrolled row on the panel (Flag it, then CONFIRM; its flag cue says what to look for); the robing chest | Q where, Q sigil | 17 → the sigil choice: "have it taken" |
| 6 | Vouch for the three innocents; close; Finish; tide about 35 (five right calls and drift, §10.1); the circle falters, one short wave, the gate | — | 17 of 17 |

### 13.5 A hasty route (d4: faster, weaker)

Fight Wrona in the bar on the tattoo (the first-punch confirm, "Fight"): wrong, the tide 23 → 50 (the circle stirs). Report
Menon on the DeepOne handle: wrong, 77 (the robes are on the stairs). Accuse Quayle on the
tattoo: right, 78; with drift, about 80 at ten minutes. The close is now offered (calls made); go below with
two unnamed. Finish adds nothing for them (§8.2). The debrief shows what
would have settled each call. Below: the Dreamer rises, the doormen on the stairs, one robed figure for
the unnamed Oduya (missed). About ten minutes, and the hardest finale short of full tide.

---

## 14. What makes this fun

- **You always know what's left.** Seventeen face-down cells are a to-do list.
- **Many keys, one door.** Lockpick fans, phishers and talkers all finish.
- **Making the windows yourself.** Every suspect has the same menu (§6.1): put one of their things in their
  room and they tidy it away through one door (three things each: one lying about, one from Gwen's lost
  property, one from Kwame's, each gone once put away), or put fridge food (cake or pizza, as much as you like) down near them for a
  quick minute. Asking Gwen or Kwame for a member's lost property is a gentle pretext. Each pickup comes with a line
  in that person's voice, so the player always sees the lever take. **Pairs** (fun 2): two drops empty the
  bar (Oduya and Wrona) or the library (Quayle and Hargreaves) at once, and, once the office has loaded, the
  office and the AV desk (Siobhan and Menon). Each pair has six top-level triggers, written alike (G13):
  `npc_left_post:<a>` and `npc_returned_post:<a>` set and clear `lodge_away_<a>` (`once: false`), the same for
  `<b>`, and `npc_left_post:<b>` with condition `globalVars.lodge_away_<a> && !globalVars.lodge_pair_<room>_said`
  (and the mirror on `<a>`) sends the handler's one line for every pair, "Both of them away at once. Make it
  count.", and sets the `_said` global. The line is the same for every pair, so it says nothing about guilt.
- **Catch the shared login live** (fun 1): a DeepOne post lands while Menon is on stage; the metadata names
  another device. The player has *watched* why one handle is not proof.
- **The phish pays off.** Menon's mailbox tells you whose prints open the vestry; then the vestry logs
  *you* under someone else's name (n6).
- **Clever, not lucky.** Menon can be cleared by count without opening anything of his.
- **Temptation with a price tag.** Favours always pay, so "don't do favours for anyone you haven't
  cleared" is a real choice.
- **The horror answers you** (fun 3), all on server counts, so it says nothing the toast has not:
  - each right call dims the green glow in the hall window (room lighting `variants` with
    `globalVars.deduction_right >= 1`, `>= 2`, `lighting.js:26-39`) and drops the sea from the music
    (a playlist switch on `global_variable_changed:deduction_right`, `scenario-music-events.js:9-13`);
  - each wrong call: a `lighting_dip` from a top-level trigger (`once: false`, Doubt 3a) on
    `global_variable_changed:deduction_wrong_calls` (`apply-actions.js:619-625`), a `hint` "Something
    knocks, under the floor.", a heavier music layer, and a new line in the Codex lectern's marginalia
    (`textVariants` on `deduction_wrong_calls`);
  - the tide bar in the HUD rises, its marks land with a line each, and the foyer's brass board follows (§10.1);
  - lifting a print in the vestry gets one cold bark: "The reader is wet. Seawater."
  Ambient sound keyed on a global does not exist; it is out of v1 (G14).
- **Nothing punishes patience.** The tide's drift stops short of its first mark; evidence goes only when you push or guess wrong.
- **Your way in.** Gadgets, gossip, phishing, lockpicks or cake: every cell has more than one way, and no tool is required (§6.4).
- **A fight is a choice, not an accident.** The first punch asks first, and says what it costs (§8.1).
- **The best play gets the best ending** (n13): a circle too few to finish, and the sea taking it back; the worst gets the new monster at full strength (d20).
- **Everybody has a secret**, and vouching for an innocent is its own small reward.

---

## 15. Gaps against the engine and the plan

**Open at review close** (round 5 closed the loop; these stay open into the build):
- **Rev 7 and rev 8 additions, open into the build:** probes P8 to P10 (§19 L0; P1 to P7 are done); G19 (food
  drop events), G20 (EP1, the first-punch confirm), G21 (EP3, the area attack), G22 (the doom bar's packets)
  and ask DA-1 to DB-D1 (§8.2); the art asks (§20) and the owner questions (§21).
- **The cross-room carry is proven** by the spike (`SPIKE_CARRY_LEVER.md`, dcf5a51bf): one door, 28.5 s away
  with `useSeconds: 4`. Rev 8: probe P1 proved a `#give_item` item carried into the hall (20.25 s), P6 a
  two-door carry (29 to 32 s), and found the doorway trap (§6.1).
- **EQ16** (`reviews/ENGINE_QUESTIONS.md`): a trigger `where: { itemId }` (or any lock-reference key) naming an
  item makes it uncarriable (`game.rb:1494-1499`, dropped at `:1417` and `:1444`); the carry gets a 422 and
  the NPC loops without returning. Worked around by §5.3 condition 9: nothing watches a lever item by id.
  **An engine fix** (the server skips a trigger's `where` in `collect_lock_references`, `game.rb:1517-1533`,
  and a refused carry cools that item for that NPC instead of looping) **would restore** triggers on a lever
  item by its id: a hint when a member's last thing is used, or a line when a carry is delivered.
- **EQ17**: the server refuses to carry any item with `revealOnGlobal` (`game.rb:1547`), while the client
  treats it as a plain item (`npc-needs.js:5624-5627`), so the NPC loops. **An engine fix** (refuse
  `revealOnGlobal` only for reveal slots, matching the client's `isSlot`) **would restore the hand-over** as
  rev 5 wrote it: give the thing to Gwen or Kwame, a copy appears in the member's room and they carry it.
  Together with a "place" outcome for plain items (a delivered item left on the `accepts` object, today
  consumed at `npc-needs.js:4060`), it would also make each lever repeatable, and three items each would no
  longer be needed (D21 (d)).
- **G17: Siobhan in an unloaded office** (rev 6). Her post is the locked office, which loads only when the
  player gets in, so before then she has no needs life: no tea run, no sign-in-sheet carry, and no way to meet
  her to clone her card. The office's way in until then is the key safe (pretext call), which is enough for the
  case (§13.1). **Recommended for rev 7:** give her a post in the foyer (a membership counter by the office
  door) with the office as her private room; she is then loaded from minute one and the clone works in
  conversation. Her two witness topics grant Menon's and Oduya's DeepOne cells, which are already opening
  facts, so DL8's opening set should not change (re-check by hand before adopting).
- **G18: natural windows in rooms not yet loaded** (rev 6). A needs walk to a source in an unloaded room never
  starts (spike game 726): Oduya's and Wrona's `fresh_air` (the terrace bench) waits until the player has
  opened the terrace door. The build checks every natural window's source room, and confirms that Gwen's and
  Quayle's tea at the bar kettle (two doors from their posts) is walked at all.
- **The pickup bark shows twice**, about 2.5 s apart, in every spike run (cause untraced): check before the
  barks are written.
- **G15** (`beyond_close` reads `stakes.onClose`) must land before this mission's validator run.
- **X12, X13, X14** (lints): until they land, §5.3 conditions 5 and 8 and every server-run condition are
  checked by hand, and any DL25 warning is a stop.
- **G16** (the server does not check closure before an NPC unlock): an engine question, logged; this plan
  sidesteps it.

| Id | Gap | What this mission needs | Recommendation |
|---|---|---|---|
| G2 | **Closed.** Phishing as a clue route gated on a learned address | Oduya's lure only once `se_intel_oduya_address` is held | `revealedBy` on her mail contact (`mail-data.js:58-71`), `requiresIntelToAttempt` as a belt (`phish-rules.js:631-655`), route `room: lodge_office` with `_why`. No engine work; add the pattern to §3.12 and a showcase |
| G3 | No lint tells a "show me" (true) from a claim (S12) | Each suspect grants one cell from their own ink | DL31 note: a suspect's own `#grant_fact` must sit on a show line; reviewers check |
| G4 | `exportGlobals` of server-written counts | `eh_lodge_*` | Mirror with `onClose` `set_global` |
| G5 | A boss-scale manifestation | Large hostile, a dread wave | d20=a: new art (§20, through BE0) and the area attack (G21). Built against existing sprites at scaled HP and a `lighting_dip` until both land |
| G6 | `fresh_air` need icon and pose | Terrace trips | Reuse a generic icon |
| G8 | Ops-log grants all flagged cells in one completion | Four `where` cells | Accepted |
| G10 | Escalation counts only `wrong_guilty` (dc:380). **Not closed** (doom rev 2 withdrew "G10 closed"): the bar carries the vouch's cost, not a forced close | Vouching for a cultist as a cost | `onMissedGuilty` adds `vouched` (+27) to the same tide a wrong call does. The `rite` threshold **offers** the close once and can be declined; the handler's hub is the second close route (DB16); vouches count toward no forced close (d19 a). No escalation change |
| G11 | No per-kind reveal | `trust` reveals at once | Accepted (§8.1) |
| G12 | **Closed.** String value from an `onEarn` `set_global` | The sigil knot (§8.3) | Works (`deduction_case.rb:85-96`, `:518-520`; `wearables.rb:136-139`); fallback dropped |
| G13 | **Closed for v1.** Lighting on a global; "NPC back at post" | §14 | Lighting `variants` and `lighting_dip` exist; `npc_left_post`/`npc_returned_post` exist but fire only for needs jobs, so every lever is an `interests` carry job or a magnet `use` (M2, §6.1); the hand-over is cut (EQ17); no lever needs an engine change. A carry through one door is proven by the spike (dcf5a51bf, 28.5 s away with `useSeconds: 4`) |
| G15 | **Landed (162b793de; lodge test added in L7).** DL6's `beyond_close` (`deduction.rb:2201-2221`) counts an `unlock_door` as beyond the close only when it shares an ink line or an action list with `verdict_close`; it does not read `stakes.onClose` | The vestry, sea steps and undercroft open from `onClose` (B1, §8.2); without the change DL6 treats the undercroft as reachable mid-case | **Validator change, one line:** in the `each_hash` pass, also count the list under `social.deduction.stakes.onClose` as a close list. Needed before this mission's validator run |
| G16 | The server does not check closure before an NPC unlock: `validate_npc_unlock` checks "encountered" and `unlockable` only (`game.rb:5729-5741`) | Nothing: no NPC here lists the end-game rooms (§5.3 condition 5) | **Logged as an engine question, not for this plan.** Any mission that does put an end-game room in an `unlockable` would be open to a forged unlock mid-case |
| X11 | **Closed** (3397e43a7). DL8 counted a route naming a locked device itself as open | Device clues in `contents` (§5.1) | Landed: `closed_device` (`deduction.rb:2088-2098`) treats a locked `phone`, `pc`, `laptop`, `tablet` or `workstation` as closed unless its code is given freely. The phones are type `phone` for this reason too (N2) |
| X13 | DL25 (`triggers.rb:279`) only warns when a `triggerOnInteract` on a PIN or password object runs before the lock (`interactions.js:1108-1205`) | No locked device here has a `triggerOnInteract` (§5.1, §5.3 condition 8) | **Queued as X13** (`reviews/lints_extra.md`): an error when the granted fact is a deduction cell. Until then, any DL25 warning stops this build |
| X14 | **Landed (162b793de; the lodge's conditions are also checked by `lodge-tide-sim.test.mjs`, L7).** A server-run action `condition` outside the server grammar (a bare `"eh_sea_door_known"`, or `==`) is silently false; nothing lints it: `check_action_conditions` walks only `actions triggerOnInteract onConfirm completionActions flagRewards` (`validate_scenario.rb:7406`), and DL14 checks only debrief notes | Every `onClose`, outcome-list, favour and `onEarn` condition (§8.2, §10.2, §10.3) | **Queued as X14** (`reviews/lints_extra.md`): lint every server-run action condition with `ActionCondition.well_formed?` and the declared-global check. Until it lands, the build checks each condition by hand (§5.3 condition 5) and the end-to-end check in §8.2 walks down by the sea door |
| X12 | **Landed as DL35 (162b793de); checked by hand and in the sim for the lodge (L7).** No lint for §5.3 condition 5 | The end-game rooms unlock only from `onClose` | **Queued as X12:** a room unlocked by `stakes.onClose` must appear in no NPC's `unlockable` and in no ink `#unlock_door` |
| G14 | Ambient sound keyed on a global: does not exist (`ambient-choice.js:18-30` fixed; no play-sound action in `apply-actions.js:186-212`) | "The sea quietens", "wet knocking" | **Out of v1**: music-layer switches, `lighting_dip` and a `hint` line do the job. Later, a small engine addition: either room `ambientSound` variants with a `condition` (the lighting pattern) or a `play_sound` action for triggers. Recommend the `play_sound` action, one action and a test, when a second mission wants it |
| G19 | A dropped fridge copy's magnet id is new each drop (`dispensed_food__drop_<token>`, `item-drop.js:492-505`), and top-level triggers match exact event names, so no trigger can answer a food drop | The rev 6 "never a silent drop" lines | **Engine question via BE0 (small):** the needs system also emits `magnet_placed:<held id>` and `magnet_unreachable:<held id>` (here `dispensed_food`) beside the per-copy events (`npc-needs.js:967-971`). Until then the item's `observations` and the handler's lever line teach it |
| G20 | No confirm before the first punch: the punch turns a calm NPC hostile and lands at once (`player-combat.js:452-466`); the case warns by toast after it (`deduction-runtime.js:984-992`) | d17: the warning before the point of no return, and the naming at the fight's start | **Engine packet EP1** (§8.1, §19): a case-level pre-punch confirm (`gameConfirm`, "Not yet" first and focused), the verdict recorded on "Fight" through the server-graded path, `strings.fightConfirm`; tests for held punch, cancel, confirm, a named member (no confirm), witnesses (`koImmune`, nothing), a scenario with no case (unchanged, invariant §4.10), **and (rev 8, m3)** two suspects in one swing (the whole swing held, one confirm for the nearest), a refused or offline `/verdict` (no fight), and the fresh hit after the answer; `fightGate`, `strings.fightConfirm`, `strings.debriefNamedByFight` (§8.1). Owner approval needed (§21 O2) |
| G21 | No area attack for a hostile: a hostile has only the four `HOSTILE_STAT_KEYS` (`npc-hostile.js:44`) | d20=a: the Dreamer's dread wave | **Engine packet EP3** (§10.2, §19), sized in rev 8 (m4). **Owns** `npc-combat.js` and `npc-hostile.js` (and `npc-behavior.js`'s `parseConfig`, which rebuilds `hostile` from a fixed list, so it must copy the new key). **Data:** `behavior.hostile.areaAttack: { radius, windUpMs, cooldownMs, damage, tellSprite, blockedBy }`, where `blockedBy` names a global (here `eh_player_warded`) that, when true, blocks the first hit and is then cleared. **Lodge numbers (EP3 R1, capped at 15 per ring, 30 per cycle, cooldown at least 6000; L7 uses these):** every tier radius 3 tiles, wind-up 1500 ms; dim (solved) damage 10, `maxWaves: 1`; waking damage 12, cooldown 9000; risen damage 15, cooldown 7000; stands damage 15, cooldown 7000, `rings: 2`. The rev 8 numbers (risen 20 every 6000, stands 25 x 2 every 4500) KO'd a non-dodging player in about two stands cycles. **Landed:** EP3 58496b103 plus the R1 fixes (`systems/npc-area-attack.js`; lint `scripts/validate_area_attack.rb` AA1-AA5). **Deferred:** the wave count and cooldown are not kept across a reload (one extra dim wave at worst); a used ward stays used. A hidden tier never fires (its update does not run). A mapping on `hostile_area_windup` must not open a conversation or cutscene (attacks pause and every wave fizzles): the "The dark presses in." line is a bark or a `lighting_dip`. **Validator:** a rule that `areaAttack` keys are in range and `blockedBy` is declared. **Tests:** wind-up then hit inside the radius, a miss outside, the block global, cooldown, restore on reload, an NPC without the key unchanged. The stand-in covers L7 until it lands. Owner approval needed (§21 O2) |
| G22 | The doom bar itself | §10.1 | **The design's packets** (`DOOM_BAR_DESIGN.md` rev 3, a4702cb59, §7): DB-A (contract), DB-B (model), DB-C (server), DB-D1 (browser runtime) and DB-D2 (browser UI), DB-E (validator), DB-H (Opus review of the server, **before** DB-F), DB-F (showcase), DB-G (scripted runs); the lodge's wiring is **DB-I**; DB-J (`statsWhen`) is optional and not used by the lodge. The lodge's tide slice (L6) waits on DB-C with DB-H's fixes, DB-D1 and DB-D2; until then L7 builds against the counts behind the same `onClose` rows. **Ask DA-1 to DB-D1** (§8.2): drop a pending doom effect that offers `verdict_close` once `deduction_closed` is true |

Removed since rev 0: G1 (feeds are hints), G7 (no device verdict), G9 (no timers).

**Phase 10b hooks used:** E4 (RFID card id: "You went in on the secretary's card"), E5 (a picked hatch:
Gwen notices, a bark and influence loss; a keyed one she does not), E6 (the tide gate). Not used: E3, E7,
E8, E10 to E12.

---

## 16. Risks

| Risk | Mitigation |
|---|---|
| Scope | 17 cells, 50 routes, 9 NPCs, no evidence timers, three engine dependencies (the doom bar, EP1, EP3) and new end-game art (§20). Build in the slices of §19; the end game builds against stand-ins until its dependencies land. The sim checks each slice |
| Too easy | The opening rooms clear two innocents and decide no cultist; any one beaten lock names one cultist at most (§5.3, D16) |
| DL8 margin | The office decides four, Menon open by one cell. §5.3's nineteen conditions are build checks; the simulator and DL8 confirm each slice |
| Stranded after a tamper or KO | Every faded cell keeps an ungated route; favours never strand (lockpick on the hatch); witnesses `koImmune`; T2 leaves the AV password card |
| Walking into the end game early | Stairs and sea door are NPC-only RFID (§3); only `stakes.onClose` opens them; no NPC lists them in `unlockable` (§8.2, condition 5) |
| Structural leaks | Mechanics parity (§2.2, with phones, gossip, QR and the first-punch confirm), lock parity (§5.2), neutral item names, no suspect routine in the vestry, three enrolled prints named alike. The sigil knot names the bearer (d15=b, accepted: only a file-reader learns it) |
| Tone or mechanics parity slips | npc-dialog-review checks every suspect's row against §2.2 |
| Needs timing | Every lever carry crosses one door each way (the raffle's cross two, P6, inside the same band), with `useSeconds: 4` on every `accepts` object: about 28 s away (spike: 28.5 s) inside the 20 to 40 s band, the post reachable 2 to 3 s after `npc_left_post`; an `accepts` object moves within its room to fix a time, never the route (§6.1); every window has a lever and every cell another route |
| A lever that does not fire | Every item names its owner and destination, every pickup has a bark, no `accepts` object is ever busy (N3); no lever item is a lock reference (§5.3 condition 9, EQ16); every destination is loaded before the drop (condition 12); three items each, so one failed go is not the end; fridge food, unlimited, as a last resort |
| A silent server condition | Every server-run condition is written in the grammar and checked by hand until X14 lands; the end-to-end check walks both ways down (§8.2) |
| A lever item used up | A delivered item is consumed (spike), so each works once. Three per member, and the player is told in the item's text and the handler's line; after them fridge food and the natural windows remain, and nothing is lost by waiting (D18) |
| Food draws nobody | It draws only the room it is in (spike), and the handler says to put it near them; everyone starts peckish, the supply is unlimited (d23), and the item's text says how it works; drop lines wait on G19 (§6.1, §15) |
| Classifier stops on lure text | `opus48` under CVP; a stop is reported, not reworded |
| The end-game fight frustrates | All variants beatable; the dread wave is telegraphed and the ward blocks the first; rewards soften it; the gate ends it; a solved case meets one wave only (owner: yes, 3 Dec) |
| A fight by accident | The first-punch confirm, "Not yet" first and focused, Esc safe (EP1); witnesses `koImmune` |
| The tide punishes patience | Drift's own rise is capped at 12 (`until: 35`), below the first mark, and pauses in chats and minigames; no source fires on time, snooping or a failed attempt (§10.1) |
| The close surprises the player | Finish adds nothing to the tide and shows no wrong-call line; the rite's offer never appears after the close (§8.2, condition 18) |
| Too many tools to teach | Each tool's item text says what it does and where; the handler gives one tool line per milestone, the same for every member (§6.1, m13); nothing is required (§6.4) |

---

## 17. Decisions (answered 2026-12-02)

Every open decision of rev 6 (D1, D2, D4, D6, D7, D12, D15, D16, D17, D19, D20, D21, D22, D23) was answered
by the owner on 2026-12-02; §0.1 gives each answer and where the plan follows it. In short: D1 (a), D2 (a),
D4 (a), D6 (a), **D7 (b)** the HUD tide bar, D12 (a) with a deep deadpan voice, **D15 (b)** the leak accepted,
D16 (a) with naming at any time and clues from content, D17 (a) with fights at any time as a naming, D19
(a), **D20 (a)** new art and an area attack, D21 (a) with the existing kit as alternative routes, D22 (a),
**D23 (a)** unlimited food from the fridge. Questions that rev 7 itself raises are in §21.

### Settled

Decided by the sign-off, the reviews or the engine; listed so nothing is lost.
- **D3** Nudge on (S14: each mission chooses; this one helps).
- **D5** No device verdict.
- **D8** Social-media feeds give hints and PINs only, never evidence (S12, truth only).
- **D9** The outcome is exported for later Eldritch Hacker missions (S5).
- **D10** BLE scanner cut; the phones sit beside their owners.
- **D11** The cut list of §18.
- **D13** Scoring by tasks.
- **D14** The door controller is the Eldritch Hacker door log.
- **D18** Evidence is lost only through the player's own actions, never on a timer.
- **The doors below open at the debrief's Finish**, not at "Go below" (the engine runs the close's
  consequences there); the player reads the debrief first, then walks down (§8.2).
- **The phones are plain locked phones** with their clues inside (the social-media phone type cannot be
  locked, R4 N2).

From the sign-off, answered the same day: headshots kept, "Go back" kept, Eldritch Hacker outside the
campaign for `creditsTheme`, Q11 stands (every lodge log is ops-log), AP-3 approved in principle and held
for the owner's own yes on the refusal wording (§0.1).

---

## 18. Later (cut from v1)

Cut to make the first mission tight; each can come back in a sequel or a v2.

- **Ana the caterer and the servery** (folded into Kwame and the bar), and the shredder tamper with its
  shredded-document recovery (needed a timer or a second event).
- **The mid-case robed doormen and the 10-minute countdown** (D7, D17); **clock anchors** as the hasten
  signal (N2).
- **The robing chest's combination** (and the code change after a wrong call: no runtime re-lock); the
  chest is unlocked inside the vestry.
- **Two-door lever carries** (every v1 lever carry crosses one door each way; only the raffle's carries cross two, P6, and one timing band fits both, n3);
  **a "nothing happened" hint** after a drop nobody picks up (no event fires for a dead carry; the item's
  text, the bark and the one-door layout do that job); **a walking hand-over** where Gwen or Kwame carries
  the item across themselves (an NPC-placed item is barred to other NPCs, so the copy is revealed instead).
- **The hand-over with a hidden copy** (rev 5): cut in rev 6, because the server cannot carry a revealed copy
  (EQ17) and its pickup trigger made the item uncarriable (EQ16); it comes back with those engine fixes.
  **Repeatable levers**: a delivered item is consumed; they need a "place" outcome for plain items.
- **The phones showing their owner's feed** (D22 (b)): needs a lock check before the feed opens.
- **The desk-phone and fuse-board levers** (M2: a desk phone is answered at the desk, and nothing sends an
  NPC to a fuse board without a server work plan); the fuse board itself.
- **Wrona's whisky magnet** (m4) and any per-person magnet (shared fridge food replaces them); **the BLE scanner** (D10); **the second tide-gate press and the warden** (m8).
- **Clue types**: the lecture USB, the loupe, the ward charm as a clue (the charm stays as a favour reward).
- **Key register, vestry handle dusting, Quayle's member-card clone, Quayle's `prepare` routine** (each was
  an early-collapse route, a contradiction or a leak).
- **Ambient sound on a global** (G14).
- **Feeds as cells** (D8), and the per-kind reveal engine change (G11).
- **A randomised lodge** (d15): clue holders and the guilty picked per game in the `.json.erb`, for replay
  value. It parts the ink from the facts, so it is its own mission type, not a patch to this one.
- **Loadouts** (d21b): choosing a kit before the night to tackle the case one way; v1 gives the whole kit.
- **A switch-off distraction** (the lab's socket pattern, §6.4) once there is a source every suspect shares.
- **A tide that falls** (a ward lamp, a right call that slows it; DOOM_BAR_DESIGN Q1 allows authored falls):
  v1 has rises only.

---

## 19. Build slices and model routing

AGENTS.md routing: **Opus** (`opus55`) for design, engine design and dialogue; **Sonnet** for builds with a
clear spec, fixers on tagged findings and persona playtests; **Haiku** for scripted runs, proofs and live
checks (a Sonnet run checks any "stuck"); **`opus48`** (CVP) only for the social-engineering text (lures,
pretexts, landing pages). Every slice follows `docs/agents/DEDUCTION_BUILD_BRIEF.md` (commits by explicit
path, validator `--no-graph`, the handover at about 150k tokens, a report of at most 15 lines). Before any
build: this plan's review rounds (2 to 5, Opus, read-only), as for every plan revision.

| Slice | Scope | Model | Depends on | Proof |
|---|---|---|---|---|
| **L0 Probes** | **Done (rev 8, `SPIKE_L0_PROBES.md`, ae1989011):** P1 lost-property carry into the hall (PASS, 20.25 s; doorway trap), P2 fridge drop (PASS; pizza one at a time), P3 keylogger on a dock with a separate locked laptop (PASS), P4 raffle card to capture to sign-in (PASS), P5 what raises influence (answered: only ink `se_influence`; the gate is dropped), P6 two-door carry (PASS, 29 to 32 s; the drum queues), P7 capture proofs (answered: `{ dropped: <member's card> }`). **Open, gated:** **P8** the tide at Finish: a close with an unnamed cultist and an unnamed innocent at a level of 98, then Finish: no rise, no vestry line, no rite confirm, `onClose` reads the close's level (gates L6 and L7); **P9** the EP1 hold with two suspects in one swing (gates EP1's hand-back); **P10** two interest tags: own item and raffle card both in reach, the own item wins with the lower raffle weight (gates L5's raffle wiring) | P8 to P10: Sonnet writes each probe from this spec; **Haiku** runs it; Sonnet diagnoses a failure. P8 needs DB-C and DB-D1 landed, P9 needs EP1's build; **P10 needs nothing and can run now** | P8: DB-C, DB-D1; P9: EP1; P10: none | Needs traces and the pass lines of §6.1, §6.4 and §8.2; a failed probe is reported as an engine question, with its fallback |
| **L1 Rooms and cast** | Nine rooms and the undercroft, furniture, `accepts` objects at the far wall from each door (P1), the fridge, the raffle drum in the foyer, the two keylogger docks, door locks (§3); the cast records with needs, posts and leashes (with the foyer, for the raffle), and no `awareness` preset on anyone (R2-m5; §2, §6.1, §6.4); lighting | Sonnet (mission-room-dressing, mission-room-lighting); Haiku render tours | — | Validator `--no-graph`, door alignment, room depth, render contact sheet |
| **L2 The case** | `social.deduction` (§4), the intel facts and their routes (§5.1), favours (§7), tamper (§9), strings including `notesHow`, `finishGoesOnLine` and `debriefNamedByFight`; `logSources` with `door_controller` and `vestry_reader` | Sonnet from §4 and §5 | L1 | Validator `--strict-social --no-graph`; DL8 exactly as §5.3 (2 decided, 0 guilty, 3 open; no ⚠); the simulator's opening-set assertion; conditions 1 to 20 checked. (Rev 8, m12: the gossip, show-me and witness routes are proven in L4, after L3 writes the ink) |
| **L3 Dialogue** | All ink: five suspects (every beat of §2.2, the gossip ring and its one-topic gate, confirms, truth rule), three witnesses, the handler (hub, close gating on the counts, notes line, sigil knot, milestone tool lines) | **Opus** (`opus55`) writer, then a fresh Opus script editor | L2 | Ink compile, dialoguelint, inkcheck, loopcheck over the state matrix; DL40 quiet; npc-dialog-review against §2.2 |
| **L3s SE text** | The two lures, the forum host's landing page, the raffle capture notes, the pretext call's lines | **`opus48`** (CVP) | L2 | The phishing checks; reviewed with L3 |
| **L4 Routes by system** | Containers, devices, logs (ops-log, two sources, `flagCue`), OSINT, mail, the portal `page-builder` view, QR (per-member cards and proofs) and keylogger (docks) wiring (§5, §6.2, §6.4); the gossip, show-me and witness routes, moved here from L2 (m12) | Sonnet builds; its implementation review goes to **Opus** (it wires `captureProof` and `revealSecret`, what the server serves, AGENTS.md:43) | L2, L3 | Each route granted in a scripted run (Haiku), including every gossip topic after one small-talk topic and while wary; condition 14 grep |
| **L5 Needs and levers** | Carries, lost property, fridge food, pairs, raffle carries; the play checks of §6.1 (one band, the drum queue, a doorway drop) | Sonnet (mission-office-life) | L1, P10 | Every play check of §6.1 on Haiku with needs traces; parity table |
| **EP1 First-punch confirm** (engine) | §8.1, G20; reusable, opt-in with a case | **Opus** (`opus55`) design and build; a fresh Opus review | **The owner's approval** (§21 O2) | JS tests listed in G20; P9; the deduction Rails tests unchanged; a Haiku live check |
| **L6 Tide** | The `doom` block with `showWhen`, `pauseIn`, the conditioned sources and thresholds, the brass board on the HUD's bands, the marks' triggers (§10.1) = DOOM_BAR_DESIGN's **DB-I** | Sonnet | DB-C (with DB-H's fixes), DB-D1, DB-D2 landed; P8 | The lodge sim asserting every row of §10.1's table, including the two close rows; a Haiku run crossing each threshold, declining the rite's offer and closing from the hub, the offer arriving only after a conversation, the EP1 confirm and a minigame have closed, "Go below" accepted mid-fight (R2-m7), and a reload |
| **EP3 Area attack** (engine) | G21 as sized; reusable hostile data | **Opus** (`opus55`) | **The owner's approval** (§21 O2) | JS tests listed in G21; a showcase hostile |
| **L7 End game** | **Built (L7, "Lodge L7: end game"; live proof pending, `L7_LIVE_RUN.md`).** Undercroft, `onClose` rows (§8.2, §10.2), tide gate, the Dreamer's hidden variants (stand-in sprites until the art and EP3 land), the solved case's one wave (owner chose (a), 3 Dec), exports (§10.3), credits (§11) | Sonnet | L6 (or the counts stand-in), L3 | The end-to-end check of §8.2 (both ways down); the four manifestation rows over a table of `doom_level` and `deduction_solved`; X12/X14 by hand |
| **L7l Lighting pass** | The lodge's `lighting` block (L1 listed lighting but it has not landed; the scenario has no top-level `lighting` key, so `initLighting` sets no system). Which rooms start lit, which are dark until walked into, the foyer's green window glow variants on `deduction_right` (§14), and the `stirs` mark's `lighting_dip` (§10.1), which does nothing until this lands (L6 R1 M1) | Sonnet (mission-room-lighting); Haiku render review | L1, L7 | Every room rendered dark and lit; the `stirs` crossing seen live to dip the lights once |
| **L8 Art** | §20, after the owner's yes through BE0 (§21 O3) | Sonnet runs the PixelLab pipeline skills, **one image at a time with the owner's feedback**; the owner picks between alternatives on a review page (AGENTS.md; rev 8, m12: not Opus) | The owner's yes | Imported atlases; headshots on the board's cards |
| **L9 Voice** | TTS for every voiced line; the handler's deep deadpan style (d12) | Sonnet (tts-audio); Haiku for top-ups | L3; **the owner's yes on the TTS cost** (§21 O3; AGENTS.md: audio only when the user agrees to the cost) | Every line cached; a listening check of the handler |
| **L10 Reviews and playtests** | Design review and dialogue review (Opus); Haiku scripted regression including a run that reaches all 17 cells, a reload mid-carry, and a hasty route; Sonnet persona runs (struggling, gadget, hasty); one **blind** playtest with student materials only, using the table columns of `P10_BL_RESULTS.md` plus "read marks as notes" and "knew the case end from the mission end" | Opus, Haiku, Sonnet as listed | All | Severity tables; the blind run's table |

Build order: L1, then L2, then L3 and L3s together (a chain, because L1 and L2 write the same scenario file);
beside that chain, and once the owner approves, EP1 (with P9), EP3, P10 and the art run; L4 follows L3, L5 follows
L1 and P10 and runs after L2 commits; L6 and L7 wait on the doom bar's DB-C (after DB-H), DB-D1 and
DB-D2, and on P8; L8 and L9 wait on the owner's yes.

---

## 20. Art asks (for the owner's approval through BE0)

Nothing is generated until the owner says yes through BE0 (d20; PixelLab generations go through BE0
first). Each ask names what it is for; sizes follow the existing character and object standards.

| # | Asset | For | Notes |
|---|---|---|---|
| A1 | **The Dreamer**: one large hostile, idle, move, a wind-up (the wave's tell), an attack, hit and defeat, in the directions the boss needs | d20, §10.2 | One sprite set; the three states (dim, waking, risen) are tint, scale and alpha where possible, so one creature, not three |
| A2 | **The dread wave**: an expanding ring effect, a telegraph frame and an impact frame | d20, EP3 | Could be made with the VFX workbench rather than a full generation |
| A3 | **Robed cultist**: one character, the standard six animations in eight directions | The doormen and robed figures (§10.2) | Unless an existing robed hostile fits; check the atlas first |
| A4 | **Five suspects and three witnesses** (Quayle, Menon, Oduya, Wrona, Hargreaves; Gwen, Kwame, Siobhan): walk characters, talk portraits, and **headshots** (`assets/characters/<key>_headshot.png`) | The cast (§2); headshots for the board (headshots: keep) | Looks as §2.1 and §2.3; varied heritage and age; the character pipeline skills |
| A5 | **The handler's portrait and headshot** | Phone thread, board | Deadpan; matches the voice (d12) |
| A6 | **The tide gate**: a brass sluice wheel object, idle and turning | §10.2 (an `esd-pushbutton` reskin) | Small object |
| A7 | **Raffle drum and raffle QR card** objects | §6.4 | Small objects; the lab's `qr_card` sprite may serve for the card |
| A8 | **Undercroft flood**: a water overlay or floor variant for the tide gate's moment | §10.2 | Optional; a `lighting_dip` carries it without art |
| A9 | Room conversation backgrounds (POV) for the foyer, hall, bar and library | Dialogue | After room dressing, the room-pov-background skill |

The doom bar's own look reuses existing UI and CSS in v1 (per DOOM_BAR_DESIGN Q7); no art is asked for it here.

**The size of the ask (rev 8).** A4 alone is eight characters through the full pipeline (walk sprite with six
animations in eight directions, talk sheet, headshot), plus A5, A1 (whose frames include EP3's wind-up tell,
so A1 waits on EP3's data shape) and A3 unless an existing robed sprite fits. A2 uses the free VFX workbench;
A7 may reuse the lab's `qr_card`. The owner sees this count before any generation (§21 O3), and picks between
alternatives on a review page.

---

## 21. Questions for the owner, and the ones settled here

**For the owner (through BE0), each with a recommendation.** The build follows the recommendation unless the
owner says otherwise.

| # | Question | Recommendation |
|---|---|---|
| O1 | **Does a solved case still get one short fight?** d6 (a) said "a short fight sized by the calls" and d20 (a) asked for new art and an area attack; rev 7 gave the best player no fight at all, so the new monster, the ward and the lamp did nothing for them. Rev 8 plans one telegraphed dread wave at the dim tier's low HP, then the tide gate (§10.2) | **Answered (a), 3 Dec: yes, one wave.** Every player meets the new monster; the solved case stays the shortest and most spectacular finale |
| O2 | **Engine approvals:** **EP1** (a confirm before the first punch on an unnamed suspect; the verdict recorded on "Fight", §8.1, G20; about one Opus packet with JS tests), **EP3** (a reusable area attack for hostiles, G21; one Opus packet; the lodge builds against a stand-in until it lands) and the **G19 alias** (the needs system also emits `magnet_placed:dispensed_food` and `magnet_unreachable:dispensed_food`, so a food drop gets a line; a few lines and a test) | **Approve all three**, each logged in `APPROVAL_LOG.md` with its size. EP1 is what makes d17 safe; EP3 is d20; G19 is small and reusable |
| O3 | **The art and voice cost:** A1 to A9 (§20; A4 is eight characters through the full pipeline) and the L9 TTS run (every voiced line, a new deep deadpan handler voice) | **Yes to A1, A4, A5 and the TTS run; A2, A6, A7 cheap or free; A3 only if no existing robed sprite fits; A8 and A9 later.** Images one at a time with the owner's feedback |

Doom rev 2's own Q12 (`showWhen`) is pending with the owner already; the lodge uses its recommendation
(`showWhen: "eh_briefing_done"`, §10.1) and needs no separate answer.

**Settled by the orchestrator (design balance, logged).**

| # | Question | Outcome |
|---|---|---|
| L-Q1 | Tide drift | Kept: 0.25 a counted minute, its own rise capped at 12 with `start: 23` (`until: 35`; it was 15 at 20), paused in chats and minigames |
| L-Q2 | The tide numbers | **Changed (M1):** wrong +27, vouched +27, right +1, Kwame +3; marks 50, 70, 100 from 20; §10.1's simulation table is the spec the L6 simulator asserts |
| L-Q3 | A lucky guess | No penalty in v1 |
| L-Q4 | The fight's verdict kind | `ko`, with the debrief's "Named by starting a fight." (m9) |
| L-Q5 | Siobhan's post (G17) | Office for v1 |
| L-Q6 | The members' portal | A sign-in on the guest PC with the typed password (P4 proved the sign-in), then a `page-builder` profile view |
| L-Q7 | Gossip from cultists | True gossip, on the redrawn ring (M3), with the evasion rule for denials |
| new | Do unnamed cultists raise the tide at Finish? | **No** (M2): they stand in the circle as robed figures; the close moves no tide |


---

## Revision history (short; the full findings are in the review files)

- **Rev 8.1** (round 2's fifteen minors, `reviews/EH_LODGE_R7_R1.md`): Siobhan's PC gets an in-office password
  route (a drawer note, R2-m1); the gadget route uses rev 8's ring (m2); raffle carries are two doors (one for
  Menon) and 11 validator warnings are expected (m3); doorway drops are taught in every drop line (m4); no
  `awareness` preset (m5); the raffle uses the carry band only (m6); the rite's offer waits for open
  conversations, confirms and minigames (m7); the flask line is true (m9); gossip stays open after a naming and
  influence gates nothing (m10); the live print row sits on the reader's display (m11); revision notes moved
  here (m12); a DL8 prose fix (m13); doom rev 3 (a4702cb59) cited, DB18 is an error, `pauseIn` pauses on blur,
  threshold doors use `unlock_door` (m14); routing (m15). **R2-m8** (vouching for an innocent is a dominated
  choice): not applied in rev 8.1; the orchestrator then decided a right vouch lowers the tide by 3, and §10.1's table now says so (L2 R1, m5).
- **Rev 8** (review R7 R1 and doom rev 2, 576c02b6f): the tide re-tuned to wrong +27, vouched +27, right +1,
  Kwame +3 under drift capped at 15 (M1); the close moves no tide and no engine packet is needed (M2); the
  gossip ring redrawn (M3); keyloggers on separate unlocked docks (M4); gossip opens after one small-talk
  topic (M5); the raffle drum in the foyer with a per-member `captureProof`, a bonus route (M6); the `rite`
  threshold offers the close once and the handler's hub is the second route; `pauseIn` and `showWhen` added;
  fourteen minors m1 to m14 folded; L0 probe results P1 to P7 folded in.
- **Rev 7** (the owner's answers of 2026-12-02): the doom bar (d7=b), a gossip topic for every suspect (d16), the
  first-punch confirm (d17), the new final monster with an area attack (d20), the existing kit as alternative
  routes (d21b), the fridge (d23), every log an ops-log (Q11); the five-copy sigil knot cut (d15=b).
- **Rev 6** (the carry spike, `SPIKE_CARRY_LEVER.md`, dcf5a51bf): one door each way with `useSeconds: 4` is
  about 28.5 s; three lever items each (a delivered item is consumed); the hand-over cut; every `accepts`
  object in the foyer or hall because a room loads only when its door opens (G17).
- **Rev 5** (review R5, `reviews/EH_LODGE_R1.md`): the magnet pattern for the cakes (later replaced by the
  fridge), "Stop the rite" aim at Finish, Siobhan's sign-in stand by the front door.
- **Rev 4**: server conditions in the server's grammar, the placed phones as plain objects, the lever menu of
  three, the one-door timing band, DL8 re-checked by hand.
