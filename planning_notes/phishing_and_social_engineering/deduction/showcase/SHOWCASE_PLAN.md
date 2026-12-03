# Showcase scenarios for the deduction board (packet P10b-SC): plan

Status: **rev 5: review loop closed, final fix pass applied** (SR5-1 to SR5-6, `reviews/SHOWCASE_R1.md` round 5; plan only). Last full draft: **rev 4** (2026-12-02; rev 1 answered `reviews/SHOWCASE_R1.md` round 1, rev 2
its round 2 (`ec3936d46`), rev 3 its round 3 (`7bcf016bd`), rev 4 its round 4 (`242fe579d`)). No game files
are written by this packet's planning step.

**Rev 4 in short.** Every showcase is marked **Build: ready** at the top of its section. SC4: the backup
console grants the four `fund` cells on **any** restore (fixture D's `t_d_backup`), so Hale's recovery is
always open; a restore that reinfects runs a second, meeting-only tamper; the offsite stick sits in a
PIN safe whose code is on the till post-it; the minutes and the ledger set a read global and **one
trigger per cell** grants each cell (SR4-2, SR4-3); the bells run on timers with `cancelOnGlobal`, and bell 3
fires once however it is rung (SR4-7). SC5: the port rule is `"connectionType": "curved"` (SR4-1); the BLE
sweep is now a real lock: the client's **clean-room asset tracker**, a BLE-locked box paired with the PIN on
its label, holds the beacon log the player reads (SR4-4); E13 has landed (`7f26edcda`, SR4-6). SC6 measures
the **visit** to the pack page, not a click (SR4-5), and plays like a game: the console fills in live, the
player posts the "This was a test" note, and all four staff react (SR4-10). SC2 sets `"endingCheck": false`
and its bridge checks the loss credits without a Respawn click (SR4-8). SC1 and SC3 are re-read against the
current lints (DL20b, DL25, DL26, DL34 to DL36): their locked clues sit in contents with pickup triggers,
and SC3's parcel book gets the per-cell wiring (§0.6).

**Rev 3 in short.** The case-sheet writers inherit no design decision: §11 lists the five areas round 3 left
open and where each is now settled. SC6 has **no link step** (a landed page always writes a capture record),
so its lure lands on sender, pretext and slot; its rules of engagement name **both purposes** (the awareness
test and a device-enrolment check the leak inquiry may read) and **both signatories** before anything is
sent; the review form's options have fixed `value`s and every "No further action" warns before it is
recorded. SC4's stall bells and SC5's clean-up each run **two tampers, each list led by its target**, so a
fade keeps a guilty member open until the recovery whatever the play order (worked by hand in §5 and §6);
every non-recovery source of a listed cell has `closedBy` and a faded variant. SC2's seals are 2 / 1,
3 / 2, 4 / 3 (unlifted / lifted), so a right vouch shows on the clean path. SC5's port maps are specified in
full, signed off by the client (not the tester), and their confirm text uses the engine packet
**P10b-E13** (§10.1).

**Rev 2 in short.** SC6's phishing is now the design team's **scheduled, authorised awareness simulation**,
run by the player under the SE lab's own rules (RoE gate, work addresses only, no credential capture,
`.example` brands, `revealedBy` scope gate), with **one** design-team lure; SC6's port maps (E12) move to SC5,
so SC6's critical path is 24 interactions. The `cost: true` row moves to SC2's `onMissedGuilty`. SC5's
flaggable anomaly is an authored seed row; the player's clone row is an ordinary play row Tully disowns. SC4's
crypt-key register moves into the vestry and Pip's grants are re-routed, so the opening leaves all four open
and the bells burn live evidence. SC2's rite and seals are enumerated in the strict condition grammar. Every
showcase has a counted walkthrough (§0.5).
Author: P10b-SC planner (Opus). Builders: Opus writes each case sheet and the ink's voice, Sonnet builds data,
ink and bridge, Haiku 5.5 playtests (plan §10.4 packet row).

Sources read for this plan:
- plan §10.4 (the showcase paragraph and the 10b packet table), §9.5 (feature coverage, the checklist),
  §3.3 to §3.6, §3.11 (framings), §3.12 (minigames in a case and patterns P1 to P12), §4.1 (key names),
  §4.9 (fixture B's block, the house style for a case), §7.10 (fixture A's Finish pattern);
- the 10b commits: E3 `46ab12c0c`, E4 `a6b776757`, E5 `c1e29b62a` + `29a3dd952`, E6 `aacca178a` + `89aa5bc59`,
  E7 `78c76e8d4`, E10 `7783aa2e5`, E11 `82c898502`, E12 `66defc04a` (E8 skipped);
- the fixtures `scenarios/test_social_deduction_{a,b,c,d}/` and the reviews `reviews/KA_R1.md` to `KD_R1.md`;
- `SIGNOFF_ANSWERS_2026-12-02.md` (SO-S4, SO-S5, SO-S12, SO-S16, SO-S20 above all);
- `README_scenario_design.md` "Deduction cases" (`:4579` to `:4655`);
- rev 1: the engine and validator lines the review cites (`deduction_case.rb`, `deduction_eval.rb`,
  `scripts/validate_social/deduction.rb` DL8 at `:1934-2210`), and the SE mail engine
  (`systems/phish-rules.js`, `minigames/mail-client/`, `systems/mail-runner.js`).
- rev 2: the SE authoring rules for lures (`designs/10_lab_social_engineering.md:111-128` stage 0,
  `:666-674` ethics, `:845-870` the `engagement.roe` fragment; `README.md` rules R `:187-188`, S `:209-215`,
  T `:217-221`, and the principle at `:349-350`), the mail engine lines in review round 2
  (`mail-data.js:58-70` `revealedBy`, `mail-bridge.js:406-439` capture, `mail-composer.js:443-450` defaults,
  `mail-scheduler.js:599-606` reply delay), `utils/global-condition.js:71-121` (strict grammar: `===`, `!`, `&&`
  over `||`, no parentheses), `deduction_case.rb:636-658` (`deduction_verdict_<s>` written at the call; the
  count globals) and `network-segmentation-map-minigame.js:250-316` (the sever is never blocked; `resultVar`
  only when both sign-offs are held).
- rev 3: `deduction_eval.rb:255-276` (the fade tables), `deduction-runtime.js:963-985` (a tamper fades the
  first cell neither held nor faded), `deduction_case.rb:945-964` (route `closedBy`), `mail-composer.js:666-690`
  and `mail-bridge.js:422-439` (link kits and capture), `phish-rules.js:207-212`,
  `coverage-decision-form-minigame.js:199-229`, `network-segmentation-map-minigame.js` (whole file),
  `ui/game-over-screen.js:154-215`, `apply-actions.js:661-755`.
- rev 4: `minigames/ble-scanner/ble-scanner-minigame.js:12-33`, `:547-626` (pairing is the only effect: a
  BLE lock with `allowedPins`), `systems/unlock-system.js:1504-1531` (a paired BLE lock unlocks and opens),
  `app/models/break_escape/game.rb:5299-5303`; `minigames/backup-recovery/backup-recovery-minigame.js:97-117`,
  `:176-262` (`keySlots`, `needs`), `:335-433` (writes and authored outcome text);
  `scenarios/test_social_deduction_d/scenario.json.erb:403-415`, `:454-474`, `:540-560` (the backup trigger
  and the timer pattern); `systems/scenario-triggers.js:103-115` (a trigger whose condition fails is not used
  up); `systems/interactions.js:2068-2090` and `minigames/container/container-minigame.js:2557-2584`
  (`onRead.setVariable` fires for a `text_file` or note, in the world or in a container);
  `coverage-decision-form-minigame.js:212-229` (`submittedVar` first, then the writes in order);
  `systems/apply-actions.js:634-655` (`confirm_action` from a trigger); `systems/ending-check.js:22`
  (`endingCheck: false`); NPC `eventMappings` barks (`test_social_deduction_d/scenario.json.erb:698-720`);
  `scripts/validate_social/deduction.rb:332-346` (DL20b), `:2101-2112` (a trigger route's `where.itemId`
  finds its container), `:3227-3320` (DL34 to DL36); `scripts/validate_social/triggers.rb:268-309` (DL25,
  DL26).
- Orchestrator addendum (2026-12-02): cover a `trust` verdict and verdict nouns that name a next step
  ("Refer for interview" / "No further action"); both are "no fixture yet" in the README and the showcases
  supply the worked example.

**Numbering.** Sign-off items carry the prefix **SO-** (SO-S12, SO-S20); engine items keep the plan's §8
names (S16 to S25). So "SO-S20" is the main loop and "S20" is the action set (SR1-27).

## 0. What a showcase is, and the rules all six follow

A showcase is a **short, playable, fun teaching demo** that is also a test. Each one:

- lives in `scenarios/showcase_deduction_<topic>/` (collection `testing`), with `scenario.json.erb`,
  `mission.json` and `ink/`, is validator-clean with `--strict-social --no-graph`, and has a bridge script
  (`tools/playtest/se/bridge-showcase-<topic>*.jsonl`, wired in `tools/playtest/se/run-suite.sh`) and a
  Haiku playtest;
- takes **5 to 10 minutes of a player's play time** (a player who knows the controls): 4 suspects, 3 to 5
  rooms, one witness or two, one handler;
- has **one framing** (§3.11, SO-S6): murder mystery, Eldritch Hacker (find the cultists) or the new
  SAFETYNET game (find the ENTROPY agents). Six showcases over three framings: murder mystery 1, Eldritch
  Hacker 2, SAFETYNET 3;
- uses **placeholder, original names** only (people, places, societies, firms). Nothing here is a real
  person or organisation. The Eldritch society names are placeholders until the universe-bible pass (SO-S13);
- follows the house rules for briefs and endings (the brief states the profiles and `briefText` verbatim,
  DL9(d), DL10; the neutral conclusion header; credits `headerText` on every entry);
- states its lesson in **one line** the debrief or handler can say (§3.12 pattern style).

### 0.1 Standing rules from the sign-off

- **SO-S12 truth only.** Every granted clue is true. A suspect's own word never clears them; alibis and
  denials come from a record or another person. An NPC who might lie grants nothing on that line.
- **SO-S3 behind the lock.** The clue comes from what the lock hides (a pickup, a read), never the unlock
  event. The one showcase that listens to an unlock event (SC5, E5's `method`) uses it for a *consequence*
  (a forced-entry note), never a clue.
- **SO-S4 favours reward.** Every favour names its reward in the ask and pays it whatever the guilt.
- **SO-S5 stakes feed the end game.** SC2 makes the outcome counts drive a real end game.
- **SO-S16 shared handles.** SC3 gives the drop handle to an innocent too, so one match is never proof.
- **SO-S20 the main loop.** Every suspect has clues to uncover, from their phone or PC, their social media,
  other NPCs, themselves (never clearing), things in the game space, **and by phishing them** (SC6).

### 0.2 Parity is mechanics, not just tone (the K-review lessons)

Every showcase case sheet carries this checklist, and its review re-checks it with a blind read (truth
withheld, numbers recorded). Each showcase below states a **mechanics row** (influence blocks, topic counts,
charged topics) so P-a and P-g can be checked from the plan (SR1-23).

| # | Rule | Lesson from |
|---|---|---|
| P-a | Every suspect has the **same NPC mechanics**: all carry the witness influence block or none do; the same charged / free topic counts; the same wary refusal words; the same kind-word value. | KC N1 |
| P-b | **Own topics grant evenly**: either every suspect's own topic adds a clue (a true `Narrator:` line) or none does. | KD-R2-2 |
| P-c | **Witnesses cover every suspect equally**: each witness topic list mentions each suspect the same number of times (± a neutral non-granting mention). | KD-R2-2, KD-R3-1 |
| P-d | **Locks are not tells**: if a guilty suspect has a locked container, a clear suspect has one too, opened by the same means. | KD-R2-3 |
| P-e | **Help and favours do not track guilt**: favour askers and volunteers are split guilty / clear, and every extra choice opens on **one neutral event** shared by both. | KA-R2-3, KA-R3-1, KA-R4-2 |
| P-f | **Records verify both ways**: an object that confirms a clear suspect's story has a twin that confirms (or plainly says something of) a guilty one's. | KD-R3-2 |
| P-g | **Voice**: each suspect has one guarded line and one warm line; the guarded lines have different shapes, and at least one clear suspect shares a construction with a guilty one. No shared script among the guilty. | KD-R2-1, KA-R2-6 |
| P-h | **Tamper lists mix**: every pre-disclosure tamper list holds an innocent's cell (DL32(e)). | §3.6, KD |
| P-i | **Hidden foes by role**, never by suspect; cell ids by suspect and slot, never the clue word; no shipped one-suspect outcome condition (DL32). | KA, DL32 |
| P-j | **After the close**: favour asks and verdict choices read `deduction_closed`. | KA-R2-5 |
| P-k | **Faded objects look faded**: every tampered object has `observationVariants` / `textVariants`. Rev 3 (SR3-3): every **non-recovery** route to a cell that any tamper list holds carries `closedBy: "deduction_faded_<cell>"` (the server refuses the claim, `deduction_case.rb:955`), and its object or ink line has a faded variant that grants nothing, witness lines included. The recovery route has no `closedBy`. | KD-R1-5, KD-R2-5, SR3-3 |
| P-l | **Warn every call**, including a knockout, in the brief and once in play before it can happen. | KD-R1-1, KD-R2-4 |

The bridge for each showcase includes one step that checks P-a to P-d mechanically where it can (the
same topic count per suspect story, the same `social.characters` shape), and the review adds the blind
read for P-g. Each section's "Parity" paragraph applies the twelve points.

### 0.3 DL8: no early collapse (SR1-2, SR1-3)

Every showcase passes DL8 with no error: with the default `earlyCollapse` (`maxGuilty` 0, `minOpen` 0.5),
the **opening facts** must leave **no suspect guilty and at least two of four open**
(`deduction.rb:2160-2180`). Each case below carries a **DL8 table** worked by hand with the evaluator's
rules (`lib/break_escape/deduction_eval.rb:255-415`: a revealed clue, pigeonhole, count elimination,
`markedAtLeast` with forced cells, and `guiltyCount`). How the validator builds the opening set, which the
tables follow:

- **Opening rooms**: the start room, then every room behind a door that is unlocked, or whose key is a
  start item or a loose item in an opening room, or whose code is **given freely** (in a loose object's
  text or observations, or on an **unconditioned** line of an opening-room NPC: `STRICT` rejects any
  condition, `:1932`, `:2041-2047`). A lockpick does not open anything here.
- **Opening facts**: a route whose room is an opening room and whose source is in no closed container.
  A locked `phone` / `pc` / `laptop` / `tablet` / `workstation` named by an **object** route is itself
  closed unless its code is given freely (X11, `:2087-2097`).
- **Traps the tables avoid.** An `osint` or `mail` route, and a `trigger` route on a global, count by their
  declared **room only** (X11 reads only object routes; `:2101-2112`, `deduction_routes.rb:197-210`); a
  `trigger` route whose trigger has `where.itemId` or `where.objectId` (a pickup, a fingerprint) also counts
  that item's closed container (`:2104-2108`), so a clue picked up inside a locked box is closed. So a
  gated forum, phishing station or recovery console sits in a **non-opening room**, never on a locked PC in
  an opening one. A witness's grants count as open when their lines are conditioned only on the witness's
  own influence, questions or wary variables (`:2117-2126`), so an opening-room witness's charged and
  kind-word grants are opening facts.
- **"Not given freely" is an explicit ink condition (rev 2, SR2-12).** The free-lines walk treats every knot
  reached by an unconditioned divert or choice as free (`:1906-1917`, `:2041-2050`), so a key or code handed
  over in a knot the player reaches by a choice is free unless **the line itself** carries a condition. Every
  case sheet lists each key and code line with its condition, written in ink as `{global_name: ...}`:
  SC1 Dace's study code `{sc1_dace_briefed: ...}` and Ashdown's desk key `{sc1_ashdown_thanked: ...}`; SC2 the curator's security-office key
  `{sc2_curator_thanked: ...}` (set by the kind word); SC3 Halloway's guest card `{sc3_keycard_returned: ...}`;
  SC4 Pip's key ring `{sc4_ringer_thanked: ...}`; SC5 Tully's key-safe code `{sc5_scope_shown: ...}`; SC6 Dr
  Hale-Okoro's office keys `{sc6_roe_signed: ...}`. The data agent records the validator's opening-room list
  for each and checks it matches the DL8 table.
- **One-place warning** (`:2183-2207`, a warning, not an error): no single closed place may, with the
  opening facts, decide every suspect. Each table names its places and shows none does.

The data agent confirms each table with `--strict-social --no-graph` on a stub before any ink is written,
and records the validator's numbers in the case sheet.

### 0.4 The Finish pattern (SR1-4)

Wherever something must happen **after the close and before the credits** (SC2's Undercroft), the case
follows fixture A's sanctum pattern (plan §7.10, last bullet; §9.2): **Finish does not conclude the
mission.** There is no `solvedTask` and no `onClose` task in the conclusion aim; `onClose` sets no ending
global; the win and loss globals are set by a later warned beat (the lantern), which also completes the
conclusion task. `solvedTask` lives in a separate "The case" aim. The case sheet shows DL12's "close route
reaches the ending" and DL22 quiet. The end-game state itself (rite strength, foes) comes from **top-level
triggers on `global_variable_changed:deduction_closed`** with `condition`s on the count globals, which the
server writes in one batch with `deduction_closed` at the close (`deduction_case.rb:702-709`), so the
Undercroft is set up before its room loads and before Finish runs. Every other showcase ends at Finish in
the ordinary way and says so.

### 0.5 Scope is a player's play time (SR1-7)

The guard is **5 to 10 minutes of play**, measured from each case sheet's walkthrough as **at most 25
player interactions on the critical path** (talk, read, open, pick up, a minigame counts as one plus its
own steps) with each minigame's expected play time added from its own playtests. A Haiku run's wall-clock
time is not the measure. A case sheet over budget cuts a source before it cuts a lesson.

Rev 4 hand counts of each critical path (the sections below list them step by step; optional sources and
bridge-only beats are not counted): SC1 17, SC2 25 (SC2 sheet §13.0, R3: one vouch not two, the flyer on the path), SC3 13, SC4 17 (24 on the path that needs both
recoveries: the safe adds 2, SR4-2), SC5 19 (23 with the BLE recovery: the tracker's pair and log add one,
SR4-4), SC6 25 (26 with the live console, which is optional; 24 when the composer auto-selects the only
contact; SC6 R1 F4: HaX's concern reply asks "Go through the names." before the list). A feature a showcase covers only through a named bridge job is marked so in the coverage table (§9).

### 0.6 Wiring rules every case sheet follows (rev 4)

From round 4 and the current lints. Each case sheet ticks them.

- **A clue behind a lock is in `contents`.** A PIN- or password-locked object never grants a cell from its own
  `triggerOnInteract` (DL25 is an **error** for that, `triggers.rb:291-297`: it runs before the lock). The clue is
  an item in the object's `contents`, granted by a top-level trigger `on: "item_picked_up:<type>"` with
  `where: { "itemId": "<id>" }` (fixture A's coats, `test_social_deduction_a/scenario.json.erb:205-218`), so
  DL8 counts it inside its container (§0.3). An unlocked object with `contents`, a minigame or
  `takeable: true` never grants from `triggerOnInteract` either (DL26: it returns before the scene).
- **One trigger per cell for a fadable batch (SR4-3).** A record that grants several cells, any of which a
  tamper list holds, sets a read global through `onRead: { "setVariable": { "<x>_read": true } }` (the read
  hook for a `text_file` or readable note, in the world or in a container: `interactions.js:2068-2090`,
  `container-minigame.js:2557-2584`; `triggerOnInteract` would return before the reader opens). Then one
  top-level trigger per cell, each `on: "global_variable_changed:<x>_read"`, `where: { "value": true }`,
  `condition: "!globalVars.deduction_faded_<cell>"`, grants that cell alone; its route is `via: "trigger"`
  with that trigger's id and `closedBy: "deduction_faded_<cell>"` (DL7(c), `deduction.rb:1735-1741`). A cell no
  list holds gets its own trigger with no condition. A trigger whose condition fails is not used up
  (`scenario-triggers.js:110-116`: the once-key is written only after `where` and `condition` pass). A re-read
  re-emits the event (`interactions.js:2074-2088`, `:2162-2174`), but the fade condition still fails, so the
  recovery route is the only way back. A pickup batch follows the same rule with `item_picked_up` triggers.
- **A clue note in `contents` is takeable (SR5-2).** It has `"takeable": true, "readable": true` and `text`, as
  fixture A's coats do (`test_social_deduction_a/scenario.json.erb:468-476`). The world handler emits
  `item_picked_up:<type>` for a note only when it is `takeable` (`interactions.js:2176-2186`), so without it the
  note reads but its pickup trigger never fires. This covers SC1's four notes, SC3's parcel book and Lunt's
  scanner note, and SC5's `sc5_tracker_log`.
- **Every global-change trigger route declares `room` (SR5-1).** Every trigger route whose trigger listens on a
  global declares `"room": "<room id>"`, the room where the player performs the action; the server refuses a route
  it cannot place (`deduction_routes.rb:273-301`, `deduction_case.rb:958-961`). The route tracer reads only
  `completionActions` and `triggerOnInteract` `set_global`, a top-level `stateWrites` value, the forensic
  platform's `reviewedVar` / `confirmedVar` and the backup globals. It cannot see `onRead.setVariable`, a forensic
  tab `onView`, a mixer's nested `stateWrites.onMatched` or a log-filter record `onOpen`, and the validator does
  not catch the gap (DL30 errors only on `ROUTES::NONE`). The declared room is read first (`deduction_routes.rb:199`;
  fixture C's `t_c_badge`, `test_social_deduction_c/scenario.json.erb:696`). SC4 has nine such routes and SC5 ten
  (listed in their sections). Each bridge job also asserts that the cell lands **on the board** (server-held, not
  just the toast) after each of these sources.
- **Lint housekeeping (SR5-5).** Every `object`, `trigger` or `timer` route needs a `place` (DL18 error,
  `deduction.rb:3131`). Every fadable cell needs `deduction_faded_<cell>` declared `false` in the scenario globals
  (DL7 error, `:1717`): SC3's three parcel cells, SC4's twelve listed cells and SC5's two device cells.
- **Recovery routes are one batch with no `closedBy`** and no fade condition.
- **Timed tampers stop at the close (SR4-7).** Fixture D's pattern (`test_social_deduction_d/scenario.json.erb:454-474`,
  `:540-560`): a `timers[]` entry sets a `_go` global; one top-level trigger on it (`once`) runs the tampers.
  Every tamper timer carries `"cancelOnGlobal": "deduction_closed"` (or the beat's own done-global, below), and
  its trigger's condition starts `!globalVars.deduction_closed`, so a bell after the close writes no
  "Evidence destroyed" line (`deduction-runtime.js:978-982`, `deduction-strings.js:49`, `:107`).
- **The case file opens in deduction mode through `minigameData`** (DL20b, `deduction.rb:332-346`): every
  `case-file` object writes `"minigameData": { "mode": "deduction" }` and no top-level `mode`.
- **Server-run lists use the server's grammar** (DL34): a `condition` on an action in a stakes, favour or
  outcome list is written in the strict grammar (§3 SC2) or left out. No showcase puts one there except where
  its section says so.
- **End-game rooms open only from `stakes.onClose`** (DL35): no NPC lists them in `unlockable` or has
  `#unlock_door` for them.
- **An `onEarn` global is read behind `deduction_closed`** (DL36): a trigger reading it adds
  `!globalVars.deduction_closed` to its condition; an ink choice reading it sits under `not deduction_closed`.

## 1. The six showcases at a glance

| Id | Directory | Framing | Group of features | Title (player-facing) |
|---|---|---|---|---|
| SC1 | `showcase_deduction_board` | Murder mystery | The board, the counts grid and the summary nudge | "The Last Course" |
| SC2 | `showcase_deduction_verdicts` | Eldritch Hacker | Verdict routes, trust, KO and the end-game gate on the outcome counts | "Lamplight" |
| SC3 | `showcase_deduction_favours` | SAFETYNET (ENTROPY) | Favours with a reward | "Hot Desk" |
| SC4 | `showcase_deduction_tamper` | Eldritch Hacker | Tampering and recovery; the E6 stall bells | "The Vigil" |
| SC5 | `showcase_deduction_kit` | SAFETYNET (ENTROPY), next-step nouns | The physical kit and minigames as clue sources (E4, E5, E7, E10, E12 port isolation, door log, BLE) | "Access Review" |
| SC6 | `showcase_deduction_channels` | SAFETYNET (ENTROPY), next-step nouns | Reporting channels (E3, E11, the referral list, the outbox) and an authorised phishing-awareness simulation | "Referral" |

Play time target (from the walkthrough count, §0.5): SC1 6 min, SC2 9 min, SC3 7 min, SC4 9 min, SC5 8 min,
SC6 9 min.

## 2. SC1 — "The Last Course" (`showcase_deduction_board`): the board, the counts grid and the summary nudge

**Build: ready** (rev 4 re-read against DL20b, DL25, DL26 and DL34 to DL36; the fixes are in "Rev 4 wiring"
below the clue routes).

**Framing:** murder mystery. `verdictNoun`: "Poisoner" / "Cleared". `guiltyCount: 1`, so the brief may say
"one of the four guests did it" and the board may write "the Poisoner" (§3.11; DL10 agrees both ways).
`strings` overrides give the board a country-house voice (final-call button "Name the poisoner").

**Premise.** The host of Hollowmere House, Sir Aubrey Fane (placeholder), collapsed at dinner; the port
in his study was poisoned between the soup and the fish. A storm has cut the road; Inspector Dace
(placeholder, phone NPC) will arrive in a few minutes and wants a name she can act on. The house is
"smart": a keypad lock on the study, a photo-sharing tablet, the guests' phones. The player is the
house-sitter who set the place up.

**Cast (4 suspects, 1 witness, 1 handler).**

| Id | Name | Role | Truth |
|---|---|---|---|
| `sc1_niece` | Ada Pellow | Niece, heir | clear |
| `sc1_partner` | Rufus Thorne | Business partner | **guilty** |
| `sc1_cook` | Mira Kestrel | Cook | clear |
| `sc1_doctor` | Edwin Lark | Family doctor | clear |
| `sc1_housekeeper` | Mrs Ashdown | Housekeeper (witness, influence block) | — |
| `sc1_inspector` | Inspector Dace | Phone handler | — |

**Mechanics row.** Guests: no influence block, two topics each (one guarded, one warm), none grants.
Ashdown: influence block (start 0, −15 per clue topic, kind word +15 once, wary at −30), three clue topics
and the kind word.

**Rooms (4):** dining room (start), library, kitchen, study (keypad door). `room_entered:sc1_study` sets
the neutral `sc1_study_seen` (Dace's ink then asks "Anything in the study?"); it grants nothing.

**Case.**

| Slot | Clues (count) | Notes |
|---|---|---|
| `at_nine` "Where at nine" | `in_corridor` (2), `seen_elsewhere` (2) | the **pass slot** (`exactlyOne`) |
| `door_code` "The study code" | `had_code` (2), `no_code` (2) | |
| `gain` "Gains from the death" | `inherits` (1), `business_gain` (1), `no_gain` (2) | `count: 1` clues |

Profile "Poisoner": *was not seen anywhere but the study corridor at nine, had the study door code, and
gains from the death (by the will or the business)* — rule
`{ "all": [ {"not":{"has":"seen_elsewhere"}}, {"has":"had_code"}, {"any":[{"has":"inherits"},{"has":"business_gain"}]} ] }`.

Truth table: Thorne corridor + code + business (guilty). Pellow corridor + no code + inherits.
Kestrel elsewhere + code + no gain. Lark elsewhere + no code + no gain.

**Clue routes (rev 1: the code list and the photo are behind locks, SR1-2).**

| Source (system) | Where, and how it opens | Grants |
|---|---|---|
| **Mrs Ashdown** (witness; each topic names all four guests, P-c; she grants only what she saw or witnessed herself, SO-S12) | dining room (opening) | "Who was upstairs?": `in_corridor` Pellow (she saw her on the stairs; she *heard* someone else on the landing, no grant). "Who had the study code?": `had_code` Kestrel ("Cook has it for deliveries"). "Who stood to gain?": `inherits` Pellow (she witnessed the will) |
| The **coffee slip** on the kitchen spike (notes item, `item_picked_up` trigger) | kitchen (opening) | `seen_elsewhere` Lark ("21:00 terrace, coffee for Dr Lark") |
| The **keypad's app log** on the study panel *inside* the study (`triggerOnInteract` on a plain panel, DL25) | study: its code comes from Dace on a line conditioned on `sc1_dace_briefed` (set by her first-call timer, ~1:00, or by phoning her), so it is not given freely | `had_code` Thorne and Kestrel, `no_code` Pellow and Lark (batch). The door's outside panel shows only "Code used 20:58" (no grant) |
| The **garden photo** on the shared photo tablet in the library (a locked `tablet`; X11) | its PIN is on a sticky note on the study desk | `seen_elsewhere` Kestrel **and** Lark (one batch, one toast) |
| The **will** in the library desk (key lock; the key from Ashdown's kind-word thanks, a conditioned line, *or* the lockpick) | library desk | `inherits` Pellow; `no_gain` Kestrel and Lark |
| **Thorne's briefcase** and **Pellow's vanity case** (key locks, the same desk key: P-d) | library | Thorne: `business_gain` (the buy-out clause); Pellow: an instant-camera print, "20:57, the landing", her selfie with Thorne in the background (`in_corridor` Pellow **and** Thorne) |

**Rev 4 wiring (§0.6; SC1 was last changed in rev 2).**
- *The tablet (DL25).* The tablet is PIN-locked, so it grants nothing from `triggerOnInteract` (that would be a
  DL25 error). Its `contents` hold one readable, `takeable: true` `notes` item, `sc1_garden_photo` ("Garden photo, 21:02:
  Mira and Dr Lark on the terrace, coffee cups in hand"); trigger `t_sc1_photo` on `item_picked_up:notes`
  with `where: { "itemId": "sc1_garden_photo" }` runs one `grant_facts` batch. DL8 counts it inside the
  tablet, which X11 already closes.
- *The desk, the briefcase and the vanity case.* Each clue is a readable, `takeable: true` `notes` item in the container's
  `contents` (`sc1_will`, `sc1_buyout_clause`, `sc1_landing_print`), each granted by its own `item_picked_up`
  trigger with `where.itemId`. Key locks are not DL25 errors, but the same pattern keeps all three alike.
- *The coffee slip.* As written: a loose `notes` item, `item_picked_up` with `where.itemId`.
- *The keypad log.* A plain, unlocked, non-takeable panel with no `contents` and no `minigameData`, so its
  `triggerOnInteract` grant is DL25 and DL26 quiet; the lock is the study door, not the panel.
- *The case file (DL20b).* `"minigameData": { "mode": "deduction" }`, no top-level `mode`.
- *Timers.* Dace's first call (~1:00) sets `sc1_dace_briefed` with `"cancelOnGlobal": "sc1_dace_briefed"` (phoning
  her first sets it too); the inspector's car (~4:00) sets `sc1_inspector_here` with
  `"cancelOnGlobal": "sc1_inspector_here"` (phoning her brings it forward by setting it).
- *DL34 to DL36.* No `condition` in any stakes list; no end-game room; no `onEarn`. Quiet.
- No tamper, so P-k's `closedBy` rule does not apply.
- *DL8.* The table below is unchanged: each pickup trigger's `where.itemId` puts its clue in the same closed
  place (tablet, desk, cases) the object route did.

**DL8 table.** Opening rooms: dining room, library, kitchen (study: keypad, code not free; desk, cases and
tablet: closed).

| Held at the opening | Result |
|---|---|
| Ashdown: `in_corridor` Pellow, `had_code` Kestrel, `inherits` Pellow; slip: `seen_elsewhere` Lark | Lark **clear** (the pass slot: "seen elsewhere" breaks the first clause). Pellow open (code unknown). Kestrel open (`seen_elsewhere` 1 left, 1 other hidden: no pigeonhole). Thorne open. `guiltyCount`: 0 guilty, 3 open, no flip. **1 decided, 3 open, 0 guilty: pass.** |

One-place check: opening + study (code log) clears Pellow and leaves Thorne and Kestrel open; opening +
desk (will, cases) clears Kestrel and leaves Thorne's code open; opening + tablet (photo) clears Kestrel and
leaves Pellow's and Thorne's codes open. No place decides everyone. No warning.

**The "aha" (the pigeonhole as the climax, fun idea 2).** With the storm clock running, the player gets into
the study (Dace's code) and reads the code log: Pellow had no code, so she is cleared by **card**. Thorne and
Kestrel had it. Then the study desk's sticky note opens the tablet, and the garden photo puts Kestrel and
Lark on the terrace. Both "seen elsewhere" clues are now used, so Thorne's place at nine flips to "in the
corridor" **by pigeonhole**, and with every other guest cleared his row flips to **Poisoner, by count**
(`guiltyCount`), while his motive is still blank. The player never saw him upstairs and still knows. The
briefcase then confirms the motive (`business_gain`). The bridge asserts the exact moment: after the photo,
Thorne `decidedBy: "count"` with his `in_corridor` and `gain` cells blank.

**Board features shown:** case-file mode; marks, the profile picker and reasons (S22); the nudge as **`"summary"`** (R3-SC1: one nameless line, "You could settle <n> more of them now", no per-card
lines) and the counts as the **grid** (`countsView: "grid"`, R3-1.1), so the per-card how-lines now belong to SC2, SC5
and SC6 (`nudge: true`); no per-suspect warning line in Dace's ink (her hub offers "Show me the case file" and "Any
advice?", which points at the counts); `closeRoute`
in the footer; `has` with count elimination; the pigeonhole step; `not`; `any`; `guiltyCount`; `count: 1`
clues; the pass slot deciding someone (Lark, by the slip); the board opened from **ink**
(`#trigger_minigame:case-file|mode=deduction`, Dace: "Show me the case file") and resuming the call
(S24); the **final call** on the case file on the dining table with
`finalCall: { requiresAll: true, requireGlobal: "sc1_inspector_here" }` (the inspector's car at ~4 min,
brought forward by phoning her); **retry: 1**; the debrief's "already held", settling clue with place, "Not
named" and "Why" lines.

**Verdicts and stakes.** `allowed: ["final"]`, `when: "final"`, `reveal: "end"`, rigidity `strict`
(`onWrongGuilty` `fail_mission` after the retry is declined), disclosure `brief`, `briefText` "Name the wrong
guest and the poisoner walks out with the storm." Scoring `tasks`, `solvedTask` with `scoreLine: true`. One
**optional** task, "Read Sir Aubrey's last letter" (in the study), so Finish shows the engine's ending
warning (step 0, `finishEnds`). Finish concludes the mission in the ordinary way. **Music (DL9(e), SR1-18):**
two credits entries, the win with the house theme and the loss ("The storm took the poisoner") with its own
playlist and `headerText`.

**What it teaches.** (1) A door code, a card or a login records a credential, not a person: a shared code
makes a log say "one of these". (2) Reasoning from records by elimination is how triage works: you can be
certain of a fact you never saw. (3) Photo metadata places people in time.

**Parity.** P-a, P-b as the mechanics row; P-c Ashdown's three topics each name all four; P-d two suspect
cases (Thorne, Pellow) on one key; P-f the slip and the photo place the clear guests, the selfie places
Thorne; P-e, P-h, P-i, P-k: none apply (no favours, tampers or foes); P-j the final call reads
`deduction_closed`; P-l the brief and Dace warn the one call. Blind read target: no split between Thorne and
the three.

**Bridge-script outline** (`bridge-showcase-board.jsonl`):
1. `showcase-board` (count route): new game; T10 bootstrap (no `solution`, no unearned cell, the skeleton
   exact); Ashdown's three topics and the slip → assert Lark clear by card, three open (the DL8 table live);
   Dace's call → study code; read the code log → Pellow card how-line, `deduction_decidable_sc1_partner`
   false; open the board from Dace's call → chat resumes; sticky note → tablet → photo (one batch toast) →
   Thorne `decidedBy: "count"`, `in_corridor` and `gain` blank; briefcase via the desk key; wait or phone for
   the inspector; final call → right; debrief rows; Finish → ending warning names the optional letter task →
   Finish anyway; neutral header; credits `headerText`; win music entry.
2. `showcase-board-retry`: name Pellow → retry panel → "Try again" → Thorne → one wrong attempt in the
   debrief; a variant declines the retry → `fail_mission`, loss credits, loss music entry.
3. `showcase-board-reload`: reload before and after the final call; marks and reasons persist; no outcome
   global before close (T10 under `reveal: "end"`).

**What makes it fun.** A proper whodunnit with a storm clock, a tablet full of other people's photos and a
smug keypad that thinks it knows who opened the door. The payoff is the board naming the poisoner on a fact
you worked out but never saw, with the inspector's headlights in the drive.

## 3. SC2 — "Lamplight" (`showcase_deduction_verdicts`): verdict routes, trust and the end-game gate

**Build: ready** (rev 4: SR4-8 applied; DL35 and DL36 wiring stated).

**Framing:** Eldritch Hacker, find the cultists. `verdictNoun`: "Cultist" / "Not a cultist";
`markedLabel`: "cult sign"; `strings` carry the pulp voice. No `guiltyCount`. Rigidity **costly**.
`mission.json` sets **`"endingCheck": false`** (rev 4, SR4-8: the ending-check overlay sits at z-index 10001,
`css/notifications.css:462-463`, above the game-over overlay, so an open optional task would ask "Before the
mission ends" of a knocked-out player; `systems/ending-check.js:22`). SC2 also has no optional task: the coats,
the sign-in sheet and the flyer are optional **sources**, not tasks, and the case sheet says so.
**Rev 4 lint wiring.** The Undercroft door opens only from `stakes.onClose` (`unlock_door sc2_undercroft`); no
NPC lists it or tags `#unlock_door` for it (DL35). HaX's three ring choices read `sc2_ring_sighted` (an `onEarn`
global) and sit under `not deduction_closed` in his ink (DL36). Any `case-file` object has
`"minigameData": { "mode": "deduction" }` (DL20b).

**Premise.** The Pale Lantern Society (placeholder) holds a late opening at its museum annex. Under the
annex is the Undercroft, where the Lamplighters (placeholder cult) mean to light a lantern that should stay
dark. HaX (phone) has the player judge four members before the rite. **The player's calls become the boss
room** (fun idea 1): every wrong call or missed cultist adds to the rite, and a right vouch lifts one seal
(one at most; rev 3, SR3-5: it shows on the clean path too).

**Cast (4 suspects, 1 witness, 1 handler, hidden foes by role).**

| Id | Name | Role | Truth |
|---|---|---|---|
| `sc2_archivist` | Ines Calloway | Archivist | clear |
| `sc2_collector` | Barnaby Quist | Collector, patron | **guilty** (profile "Lamplighter") |
| `sc2_lecturer` | Thea Morrow | Visiting lecturer | clear (one cult sign: the shared tattoo) |
| `sc2_caretaker` | Silas Penhallow | Caretaker | **guilty** (profile "Keeper") |
| `sc2_curator` | Mr Dunmore | Curator (witness, influence block; the ally the escalation loses; the vouch channel) | — |
| HaX | HaX | Handler (phone) | — |
| `sc2_role_acolyte_1`, `sc2_role_acolyte_2`, `sc2_role_lamplighter` | (robed figures) | hidden foes in the Undercroft, by role (P-i) | — |

**Mechanics row.** Members: no influence block, two topics each (guarded, warm) plus the same "I know what
you are." accuse choice; no own topic grants. Curator: influence block (start 0, −15 per clue topic, kind
word +15 once, wary at −30), three clue topics, the kind word, the four vouch choices.

**Rooms (5):** foyer (start: the sign-in sheet, the lecture flyer, the cloak cupboard, the curator), reading
room (open; where the members stand), security office (key lock: the curator's kind-word key or the
lockpick; CCTV, the guard's shift notes), Society office (PIN from the shift notes; the forum PC), the
Undercroft (gated on `deduction_closed`; loads late, so its foes are revealed before it loads, §5.7).

**Case.**

| Slot | Clues | Marked |
|---|---|---|
| `sign` "Signs on them" | `sigil_ring` (1), `lantern_tattoo` (2), `no_sign` (1) | ring and tattoo marked |
| `where` "During the lecture" | `undercroft_stair` (2), `in_hall` (2) | |
| `want` "What they asked about" | `lantern_codex` (2), `other_books` (2) | codex marked |

Profiles, in this order: **Keeper** `{ "all": [ {"has":"undercroft_stair"}, {"has":"lantern_codex"} ] }`;
**Lamplighter** `{ "markedAtLeast": 2 }`. Truth: Penhallow tattoo + stair + codex (Keeper); Quist ring + hall
+ codex (Lamplighter); Calloway no sign + stair (she works down there) + other books (clear); Morrow tattoo +
hall + other books (one sign: clear).

**Clue routes (SO-S20: phone, PC, social media, other NPCs, things in the space).**

| Source | Where | Grants |
|---|---|---|
| Sign-in sheet (notes) | foyer | `in_hall` Quist and Morrow |
| The curator (witness; each topic names all four, P-c) | foyer | `where` cells only: `in_hall` Quist, Morrow; `undercroft_stair` Calloway, Penhallow (the second route for each, DL7) |
| The lecture flyer (examine; her photo shows the tattoo) | foyer | `lantern_tattoo` Morrow |
| CCTV monitor (`triggerOnInteract` on the plain monitor) | security office | `undercroft_stair` Calloway and Penhallow (batch); `sigil_ring` Quist (the ring on his hand: the **unique-item sighting**, SR1-21); `onEarn` sets `sc2_ring_sighted` |
| Four coats in the cloak cupboard (PIN on the shift notes, P-d; **optional** on the critical path, rev 2, SR2-13: Penhallow's Keeper verdict needs no sign) | foyer, cupboard closed | Quist: `sigil_ring` (a ring box); Penhallow: `lantern_tattoo` (a tattoo studio card); Morrow: `lantern_tattoo` (the same studio card: a fan convention); Calloway: `no_sign` (a staff pass and nothing else) |
| The Society forum on the office PC (osint-browser; route room = Society office) | Society office | `lantern_codex` Quist and Penhallow, `other_books` Calloway and Morrow (each a post under the poster's own handle) |
| Each member's cloakroom ticket, carried (P-a) | dropped on a KO | `revealsFacts` that member's `sign` cell: the **server-earned cell route** |

**DL8 table.** Opening rooms: foyer, reading room (security office: key not free; Society office: PIN in a
closed room; cupboard: PIN in a closed room).

| Held at the opening | Result |
|---|---|
| sign-in sheet, curator (all four `where` cells), flyer (`lantern_tattoo` Morrow) | Morrow open (Keeper F; marked 1, plus one possible from `want`). Quist open (Keeper F; marked 0, two possible). Calloway and Penhallow open (stair, `want` unknown). **0 decided, 4 open, 0 guilty: pass.** |

One-place check: + security office (CCTV) adds the ring: Quist marked 1 with `want` open, still open. +
cupboard (coats): Penhallow marked 1, Quist 1, both still open. + Society office (forum): Penhallow Keeper,
Calloway and Morrow clear, but Quist stays open (ring not held: one marked plus one possible). No place
decides everyone. No warning.

**Verdict routes (five channels, each with a scene; each warned with "Not yet", P-l).**

| Route | How | Feature |
|---|---|---|
| **Accuse to their face** | each member's hub has the same choice "I know what you are." → `#verdict:accuse` (own story), each answered in its own voice (P-g) | S19 accuse, own story |
| **Vouch** | the curator's "I'll vouch for <name>" (one choice per member) → `#verdict:trust:<s>`; a right vouch (`right_clear`) runs that member's `onRightClear`: `set_global sc2_lifted` (rev 2: **one** shared lift global, so the seal conditions stay enumerable; a second right vouch adds a helper, not a second lift) and `set_global sc2_helper_<role>` for the helper line (Calloway lends the Undercroft plan; Morrow reads the lantern's inscription); a vouch for a cultist is `missed_guilty` and runs `onMissedGuilty`: `{ "type": "set_global", "key": "sc2_inside_help", "value": true, "cost": true }` (rev 3, SR3-6: `set_global`
takes `key`, `scripts/action_key_table.json:4`, and DL9 reads `action['key']`, `deduction.rb:2648`, `:2667`;
rev 2, SR2-3: the `cost: true` row lives here, inside a stakes list where DL9 reads it, `deduction.rb:2643-2647`, `:2666`, `:2679`; SC2 is `reveal: "now"`, so the DL9 `at` warning at `:2785` does not apply). All four `stakes.suspects` lists have the same shape; the guilty members' `onRightClear` can never fire (kept with a `_comment`, KA-R3-4) | **`trust` verdict** (first worked example) |
| **The ring** (unique item, §3.5) | after the CCTV sighting (`sc2_ring_sighted`), HaX offers, in this order (README: the safe choice first): *watch where it goes* (no verdict; "he still needs naming"), *have it seized* (`#verdict:act:sc2_collector`), *confront him now* (`#verdict:accuse:sc2_collector`); offered only while `deduction_verdict_sc2_collector == ""` (an ink condition; ink compares with `==`) | §3.5 unique-item choice on a `count: 1` clue; S19 `#verdict:act` and named `#verdict:accuse` from a handler's thread |
| **Knock them out** | attacks on; first-punch warning toast; `ko` allowed `anytime`; KO reconcile on load; the brief and HaX's first call both say "knocking someone out names them" | S21 KO verdict anytime, first-punch warning |
| **Go down** (the end-game gate) | HaX's "I'm going down" runs `#verdict_close` after a warned "Not yet" | S19 `#verdict_close` |

(Rev 1 moves the **report list** to SC6 and the **E6 seal levers** to SC4, and drops the curator's
named-accuse route; SR1-6.)

`verdicts`: `allowed: ["accuse","act","trust","ko"]`, `when: "anytime"`, `reveal: "now"`; `closeHint` "Every
member has a verdict. Tell HaX you're going down."; `closeRoute` "How this case closes: tell HaX you're going
down. Anyone you haven't named goes down with you."

**Stakes (rigidity `costly`, disclosure `brief`).** `briefText`: "Every wrong call, and every cultist you
miss, feeds the lantern." (Now true: the rite reads both counts, SR1-1.)

- **Escalation (reachable with two innocents; `wrongCount` counts only `wrong_guilty`,
  `deduction_case.rb:363`, `:656`):**
  - `wrongCount: 1` → `lose_ally` on the curator (he walks out: his topics and **the vouch channel** close;
    each of his cells has a second route, DL7) and a `deduction_tamper` on a mixed list of coat cells
    `[sc2_lecturer_sign, sc2_collector_sign, sc2_archivist_sign, sc2_caretaker_sign]` (P-h; the ring has the
    CCTV, the tattoos the flyer and tickets, the staff pass the ticket: DL7) with `tamperText` "Someone has
    been through the coats.";
  - `wrongCount: 2` → a **forced warned close** (HaX: "They know. We go now." then `verdict_close`), with the
    path to the ending (the Undercroft opens on `deduction_closed`).
  Both steps are reached by accusing (or knocking out) both innocents.
- **The end-game gate (SO-S5), by top-level triggers on `global_variable_changed:deduction_closed` (§0.4;
  Q1 of review round 2 confirms the event fires, `deduction_case.rb:702-709`, `state-sync.js:372-396`,
  `global-writer.js:191-196`).** Every `condition` is in the strict grammar (`utils/global-condition.js:71-121`:
  terms `globalVars.x`, `!globalVars.x` or `globalVars.x OP literal` with `===` `!==` `>=` `<=` `>` `<`, joined
  by `&&` and `||`, `&&` binding first, no parentheses, no arithmetic), so the sums are **enumerated** (rev 2,
  SR2-6). Write `W` for `globalVars.deduction_wrong_calls` and `M` for `globalVars.deduction_missed` (the JSON spells
  them out, and its `||` is plain; `\|` below is only the table's escape):

  | Trigger (all `once`, the default) | `condition` | Actions |
  |---|---|---|
  | rite guttering | `W === 0 && M === 0` | `set_global sc2_rite "guttering"` |
  | rite kindled | `W === 1 && M === 0 \|\| W === 0 && M === 1` | `set_global sc2_rite "kindled"` |
  | rite blazing | `W >= 2 \|\| M >= 2 \|\| W >= 1 && M >= 1` | `set_global sc2_rite "blazing"` |
  | seals 4 | `W >= 2 && !globalVars.sc2_lifted \|\| M >= 2 && !globalVars.sc2_lifted \|\| W >= 1 && M >= 1 && !globalVars.sc2_lifted` | `set_global sc2_seals 4` |
  | seals 3 | `W >= 2 && globalVars.sc2_lifted \|\| M >= 2 && globalVars.sc2_lifted \|\| W >= 1 && M >= 1 && globalVars.sc2_lifted \|\| W === 1 && M === 0 && !globalVars.sc2_lifted \|\| W === 0 && M === 1 && !globalVars.sc2_lifted` | `set_global sc2_seals 3` |
  | seals 2 | `W === 1 && M === 0 && globalVars.sc2_lifted \|\| W === 0 && M === 1 && globalVars.sc2_lifted \|\| W === 0 && M === 0 && !globalVars.sc2_lifted` | `set_global sc2_seals 2` |
  | seals 1 | `W === 0 && M === 0 && globalVars.sc2_lifted` | `set_global sc2_seals 1` |
  | acolyte 1 | `W >= 1` | `reveal_hostiles sc2_role_acolyte_1` |
  | acolyte 2 | `W >= 2` | `reveal_hostiles sc2_role_acolyte_2` |
  | lamplighter | `M >= 1` (an unnamed or vouched cultist is down there) | `reveal_hostiles sc2_role_lamplighter` |

  Rev 3 (SR3-5): the seals are **rite band + 1, minus one if lifted**: guttering 2 / 1, kindled 3 / 2, blazing
  4 / 3 (unlifted / lifted), so the player who vouched rightly faces one seal fewer on every path, the clean
  one included. The three rite conditions and the four seal conditions are each exhaustive and mutually
  exclusive; the whole table (the case sheet copies it):

  | W | M | rite | `sc2_seals` unlifted | `sc2_seals` lifted |
  |---|---|---|---|---|
  | 0 | 0 | guttering | 2 | 1 |
  | 1 | 0 | kindled | 3 | 2 |
  | 0 | 1 | kindled | 3 | 2 |
  | 2+ | any | blazing | 4 | 3 |
  | any | 2+ | blazing | 4 | 3 |
  | 1+ | 1+ | blazing | 4 | 3 | The count globals are written before
  `deduction_closed` in the same batch, so the conditions read final values. `reveal_hostiles` runs from a
  top-level trigger (Q2: `scenario-triggers.js:116-120`, `apply-actions.js:757-768`, recorded for an unloaded
  room at `npc-behavior.js:460-501`).
- **The lantern** (an examine-chat in the Undercroft) offers `sc2_seals` seal actions: its four variants read
  **only** `globalVars.sc2_seals === 1 / 2 / 3 / 4` (`observationVariants`), and its ink reads `sc2_rite` for its
  lines (SR1-22). When `sc2_lifted` is true its ink opens on the lift, naming the helper the vouch gave
  (`{sc2_helper_lecturer: ...}` "One seal is already loose. Morrow read it for you."; otherwise
  `{sc2_helper_archivist: ...}` "One seal is already loose. Calloway's plan showed you where it was weak."), so
  the player sees the vouch paid off (SR3-5). **The cost gate (SR2-3):** when `sc2_inside_help` is true, the seal choices sit behind one
  extra choice, "Cut the cord they tied", written `{sc2_inside_help: ...}` in the lantern's ink, with a HaX line
  ("Someone you vouched for got here first"). So the costly global changes what the player must do.
- The lantern's last seal action sets the win global `sc2_won` and completes the conclusion task (§0.4: Finish does not
  conclude; `solvedTask` "Name every member rightly", `scoreLine: true`, sits in "The case" aim).
- **Loss (SR1-30, SR2-6):** a trigger `on: "room_entered:sc2_undercroft"` sets `sc2_in_undercroft`. A trigger
  `on: "player_ko"` (`events/combat-events.js:3`, emitted at `systems/player-health.js:122`) with `condition`
  `globalVars.sc2_rite === 'blazing' && globalVars.sc2_in_undercroft` → `set_global sc2_lost true` and `fail_mission`. A
  second trigger on the same event, **`once: false`** (`scenario-triggers.js:110-111`; otherwise a second KO
  does nothing), with `condition` `globalVars.sc2_in_undercroft && globalVars.sc2_rite !== 'blazing'`, runs one
  `hint` action, HaX: "Up you get. The lantern's still waiting." **Settled (rev 3, decision area 5):** the
  restore itself is the engine's default KO handling, and SC2 adds nothing to it. On every `player_ko` the
  game-over overlay opens after 1 s (`ui/game-over-screen.js:154-161`); its Respawn resets health, calms the
  hostiles and reloads the game at its saved state (`:183-215`). There is no teleport action, so there is no
  "stair head" placement. On the blazing branch the same trigger also runs `complete_task` on the conclusion
  task: the server concludes and the loss credits (z-index 200000, `music/bond-visualiser.js:1757`) open over
  the game-over overlay (10000, `ui/game-over-screen.js:44`); if the conclude answer is slower than the 1 s
  delay and the player clicks Respawn first, the reload replays the conclusion (`main.js:231-241`), so either
  way the player lands on the loss credits (they read `sc2_lost`); `fail_mission` only writes `mission_failed`
  (`apply-actions.js:745-755`). Rev 4 (SR4-8): the bridge asserts both branches, a second KO on the non-blazing
  branch, and on the blazing branch the loss credits **after the KO with no Respawn click** (the credits cover
  Respawn); a separate reload then checks that the conclusion replays to the same credits.
- **Endings:** win ("The lantern gutters") and loss; credits `conditions` on the ending flags; two music
  entries (the loss has its own playlist and `headerText`).
- `debrief.notes`: one note per outcome kind, keyed on the counts, never on one suspect (P-i).

**Critical path (§0.5; unchanged since rev 2, re-checked in rev 4): about 20.** Curator's kind word and key (1); security office (1); CCTV
(1); HaX's ring call and "have it seized" (2); shift notes (1); Society office PIN (1); forum, open and read (2);
the curator's vouches for Morrow and Calloway (3); accuse Penhallow (2); "I'm going down" and its confirm (2);
the stair (1); the lantern, one seal (2). Optional: the sign-in sheet, the flyer, the coats.

**The "aha".** Morrow's tattoo is on the flyer from the first minute, and the board shows one cult sign on
her. The coats show her tattoo card is from the same studio as Penhallow's; the forum shows her asking
about lecture slides, not the Codex: one sign, no profile match. Vouching for her, the scary choice, lifts a
seal from the lantern (two seals become one, and the lantern says so) and gives a helper who reads its
inscription. Trust is a call too.

**What it teaches.** (1) Verify before acting: every call here is irreversible, and a wrong one costs the
end game. (2) Granting trust is an access decision with the same weight as an accusation: a wrong vouch lets
an insider in. (3) One indicator is never proof (shared tattoo); look for the combination the profile
states. (4) Seizing an item and confronting a person are different calls with different costs.

**Parity.** P-a, P-b, P-g per the mechanics row (four identical accuse choices, own voices); P-c the curator
names each member equally; P-d four coats in one cupboard, four tickets; P-e no favours; P-f the coats
verify both clear and guilty signs; P-h the tamper list mixes; P-i foes by role, cell ids by suspect and
slot, the rite, seal and foe conditions read only the count globals and the one shared `sc2_lifted` (every
member's `onRightClear` sets the same global, so no condition names a suspect); P-j vouch and accuse choices read
`deduction_closed`; P-k the coats' `observationVariants` after the tamper; P-l brief and HaX warn every
call including KO.

**Bridge-script outline** (`bridge-showcase-verdicts*.jsonl`). Every job ends by asserting **every
suspect's final outcome** (SR1-5).
1. `showcase-verdicts` (clean): T10 bootstrap; DL8 table live (four open); kind word → key → CCTV → HaX's
   choice shows *watch* first → *have it seized* (`act`, Quist `right_guilty`); coats, forum; vouch Morrow
   and Calloway (`right_clear`, `sc2_lifted`, both helper globals); accuse Penhallow face to face (`right_guilty`);
   `closeHint`; go down → `sc2_rite` "guttering", `sc2_seals` 1 (lifted), no foes revealed, the lantern opens on
   the lift line ("Morrow read it for you") and offers one seal; win; credits;
   "Why" lines. Outcomes: Quist right_guilty, Penhallow right_guilty, Morrow right_clear, Calloway right_clear.
2. `showcase-verdicts-wrong` (blazing): accuse Morrow face to face (`wrong_guilty`, toast now) → step 1:
   curator gone, vouch choices gone, tamper toast, a coat faded; accuse Calloway → step 2: forced warned
   close. Outcomes: Morrow wrong_guilty, Calloway wrong_guilty, Quist missed_guilty, Penhallow
   missed_guilty. `sc2_rite` "blazing", `sc2_seals` 4 (no lift), both acolytes and the lamplighter revealed before the
   Undercroft loads; enter (`sc2_in_undercroft`); KO in the Undercroft → no ending-check overlay
   (`endingCheck: false`), the loss credits open over the KO screen with no Respawn click, loss music; reload →
   the conclusion replays to the same loss credits (rev 4, SR4-8).
3. `showcase-verdicts-kindled`: vouch for Penhallow (`missed_guilty`, `sc2_inside_help`); seize the ring;
   vouch Calloway and Morrow; go down → `sc2_rite` "kindled", `sc2_seals` 2 (lifted), the lamplighter
   revealed, no acolytes; the lantern shows "Cut the cord they tied" before its seal (the cost gate); a KO
   opens the game-over overlay with HaX's hint, Respawn reloads, and a second KO does the same (`once: false`,
   non-blazing branch); two seal actions; win. Outcomes: Penhallow missed_guilty, Quist right_guilty, Calloway
   and Morrow right_clear.
3b. `showcase-verdicts-novouch` (rev 3, SR3-5, the control): seize the ring, accuse Penhallow, vouch for no one;
   go down → `sc2_rite` "guttering", `sc2_seals` 2 (unlifted), no lift line, two seal actions; win. Outcomes:
   Quist right_guilty, Penhallow right_guilty, Morrow and Calloway unnamed (stored `clear` / `none`,
   `deduction_case.rb:402`). Together with job 1 it proves the vouch lifts a seal on the clean path.
4. `showcase-verdicts-ko`: first punch → warning; KO Quist → `ko` verdict; his ticket drops and earns his
   `sign` cell (server-earned); reload → KO reconciled.
5. T10 on bootstrap and reload; live routes `deduction/verdict` and `deduction/close`.

**What makes it fun.** The player *sees* their calls become the boss room: a guttering lantern guarded by
nothing, or a blazing one with two acolytes and the lamplighter. A ring glinting on CCTV, a cupboard of
coats with secrets in the pockets, and the twist that the most suspicious-looking member is the one to trust.

## 4. SC3 — "Hot Desk" (`showcase_deduction_favours`): favours with a reward

**Build: ready** (rev 4 re-read: the parcel book takes the per-cell wiring that rev 3's P-k rule asks of a
listed cell, and the locked clues sit in contents; "Rev 4 wiring" below the clue routes).

**Framing:** SAFETYNET, find the ENTROPY agents. `verdictNoun`: "ENTROPY agent" / "Not an agent". No combat
(`disableAttacks`), no marked clues. Nudge **off**.

**Premise.** ENTROPY runs a dead drop through Quayside Works (placeholder co-working space): a handle on the
members' noticeboard forum arranges parcels on the post shelf. HaX sends the player in as a day member. Two
members ask small favours, each with a reward worth having. HaX, once: "Don't do favours for anyone you
haven't cleared."

**Cast (4 suspects, 1 handler).**

| Id | Name | Role | Truth | Favour |
|---|---|---|---|---|
| `sc3_manager` | Wren Halloway | Community manager | clear | yes: return the spare keycard |
| `sc3_developer` | Dario Pike | Freelance developer | **guilty** | yes: fetch his charger box |
| `sc3_bookkeeper` | Mabel Osei | Bookkeeper | clear | no |
| `sc3_courier` | Ezra Lunt | Courier, rents the corner desk | clear | no; can be **released** |
| HaX | HaX | Handler (phone) | — | — |

**Mechanics row.** All four: no influence block, two topics each (one guarded, one warm, P-g), no own topic
grants (P-b). The two favour askers have one extra ask-and-hand-over pair each, same shape.

**Rooms (4):** open-plan floor (start: reception and its locked drawer, the post shelf, the floor plan, the
noticeboard, the members' PC), locker room (open: lost property, lockers 3 and 5), meeting pod (open:
HaX's laptop with the final call), IT cupboard (card lock: the admin console, the master-key hook).

**Case (rev 1 counts, so the opening clears only one member).**

| Slot | Clues (count) | Truth |
|---|---|---|
| `desk` "Desk near the post shelf" | `near_shelf` (3), `far_side` (1) | Halloway (reception), Pike, Osei near; Lunt far (the corner desk) |
| `handle` "Posts as the drop handle" | `drop_handle` (2), `own_name` (2) | Halloway (she runs the shared front-desk account) and Pike; Osei and Lunt own names |
| `parcel` "Signed for the drop parcel" | `signed_drop` (1), `no_drop` (3) | Pike |

Profile **Collector** `{ "all": [ {"has":"near_shelf"}, {"has":"drop_handle"}, {"has":"signed_drop"} ] }`.

**Clue routes.**

| Source | Where | Grants |
|---|---|---|
| The floor plan on the wall (examine, one `grant_facts` batch) | open-plan (opening) | all four `desk` cells: the **one neutral event** that opens both favour asks (P-e) |
| The noticeboard forum, public view (osint-browser on the members' PC, P1) | open-plan (opening) | `own_name` Lunt (his courier posts) |
| The forum's **admin console** (osint-browser; route room = IT cupboard) | IT cupboard | `drop_handle` Halloway **and** Pike (each post's source: "front desk account", "desk 7"); `own_name` Osei |
| The parcel book in reception's locked drawer (key: the master key on the IT cupboard hook) | open-plan, drawer closed | `signed_drop` Pike; `no_drop` Halloway, Osei, Lunt (batch) |
| Lunt's handheld scanner, docked in his locker (locker 5, the same master key; a record, not his word, SO-S12) | locker room, locker closed | the same four parcel cells: the second route for the backfire tamper (DL7) |

**Rev 4 wiring (§0.6; SC3 was last changed in rev 2).**
- *The parcel book (P-k, DL7(c)).* The backfire list holds three parcel cells, so the book cannot be one batch.
  It is a readable, `takeable: true` `notes` item, `sc3_parcel_book`, in the drawer's `contents`. Four top-level triggers on
  `item_picked_up:notes` with `where: { "itemId": "sc3_parcel_book" }`, one per cell:
  `t_sc3_book_manager`, `t_sc3_book_developer` and `t_sc3_book_courier` each with
  `condition: "!globalVars.deduction_faded_sc3_<role>_parcel"` and a route `via: "trigger"` with
  `closedBy: "deduction_faded_sc3_<role>_parcel"`; `t_sc3_book_bookkeeper` (Osei's cell, in no list) has no
  condition and no `closedBy`. The book's `textVariants` show the torn page on each fade global.
- *Lunt's scanner (the recovery).* A `takeable: true` `notes` item `sc3_lunt_scanner` ("Handheld scanner, docked: today's
  signatures") in locker 5's `contents`; one trigger on its pickup grants all four parcel cells in one
  `grant_facts` batch, no condition, no `closedBy`.
- *DL8.* Both triggers carry `where.itemId`, so DL8 counts them inside the drawer and locker 5, as the table
  below already assumes. Unchanged.
- *DL25 and DL26.* The drawer and locker 5 are key-locked and grant nothing themselves; the admin console and
  the public forum are osint routes, not `triggerOnInteract`. Quiet.
- *The case file on HaX's laptop (DL20b).* `"minigameData": { "mode": "deduction" }`.
- *Lunt's release timer.* `"cancelOnGlobal": "deduction_closed"`, so the van line never plays after the final
  call; asking him twice sets the same `sc3_lunt_leaving` global the timer sets.
- *DL34 to DL36.* The favour `reward` and `onBackfire` lists carry no `condition`; no end-game room; no
  `onEarn`. Quiet.

The **IT cupboard** has two routes, one per favour (P-e, SR1-20): Halloway's hand-over gives the guest card
(`#give_item`, DL14; a conditioned line, so not free), and Pike's server-run reward runs `unlock_door` on the
cupboard. Both rewards lead to the same evidence.

**DL8 table.** Opening rooms: open-plan, locker room, meeting pod (IT cupboard: card not free; drawer and
locker 5: key in a closed room).

| Held at the opening | Result |
|---|---|
| floor plan (Halloway, Pike, Osei `near_shelf`; Lunt `far_side`), public forum (`own_name` Lunt) | Lunt **clear**. Halloway, Pike, Osei open (`drop_handle` 2 left, 2 others hidden for each: no pigeonhole). **1 decided, 3 open, 0 guilty: pass.** |

One-place check: + IT cupboard (admin console) clears Osei, leaves Halloway and Pike open (parcel unknown);
+ drawer (parcel book) or + locker 5 (scanner) clears Halloway and Osei but leaves Pike open (handle
unknown: 2 left, 2 others hidden). No place decides everyone. No warning.

**Favours (§3.4, SO-S4).**

| | Halloway (clear) | Pike (guilty) |
|---|---|---|
| `unlockFact` | `sc3_manager_desk` (floor plan) | `sc3_developer_desk` (the same batch) |
| Ask (names the reward) | "The spare keycard's walked off to lost property again. Bring it back and keep the guest card for the day: it opens the IT cupboard." | "My charger's in locker 3. Fetch it and I'll open the IT cupboard for you: the forum's admin console is in there." |
| Errand | fetch `sc3_spare_keycard` from the locker room's lost property; the hand-over checks the item | fetch `sc3_charger_box` from locker 3 (code on the noticeboard); the hand-over checks the item |
| `#deduction_favour` | grants all of Halloway's cells | grants all of Pike's cells |
| `reward` (server-run, guilt-blind) | `remove_item` (key `item`); `grant_fact sc3_tip_book` (intel: "Parcels are booked in the reception drawer; the master key hangs in the IT cupboard"); the guest card is given in her hand-over ink | `remove_item`; `unlock_door` the IT cupboard; the same intel `grant_fact sc3_tip_book` |
| `onBackfire` (guilty only) | — (shape kept with a `_comment`, KA-R3-4) | `set_global sc3_drop_away` (the charger box *was* the drop; the debrief says so) and `deduction_tamper` on `[sc3_manager_parcel, sc3_developer_parcel, sc3_courier_parcel]` (mixed, P-h) with `tamperText` "A page is torn from the parcel book." (SR1-19: the tamper fades one cell, the first unheld, `deduction-runtime.js:963-983`) |
| `debriefLine` | yes | yes |

Both asks and hand-overs have the same ink shape, both read `not deduction_closed` (P-j), both open on the
floor-plan batch.

**One-way release.** A few minutes in (or when asked twice), Lunt says he has a van to catch. "Let him go"
sets `sc3_courier_released`; he leaves (no verdict). His locker stays; his cells still come from records; a
`debrief.notes` entry keyed on the release says "Letting someone leave is not clearing them; the floor plan
did that." (§9.5 "one-way release".)

**Verdicts and stakes.** `allowed: ["final"]`, `when: "final"`, `reveal: "end"`; the final call is the case
file on HaX's laptop in the meeting pod (`allowSubmit`, `finalCall.requiresAll: true`). Rigidity **`light`**
(DL9(a) derives it from the outcome lists, `escalation` and `stakes.suspects` only, `deduction.rb:2651-2660`;
the backfire is a favour list, so `costly` would be a DL9 error, SR1-16). Disclosure **`hidden`** with
`twistNote` "A favour for the wrong member cost you evidence." and **no `briefText`** (`:2724-2727`).
Scoring `tasks`, `solvedTask`. Finish concludes in the ordinary way. Live route `deduction/favour` by both
favours.

**The "aha".** The admin console shows the drop handle posting from **two** places: desk 7 and the front
desk's shared account. Halloway looks exactly as guilty as Pike until the parcel book separates them. A
player who did Pike's favour first reads in the debrief that the charger box was the drop they were hunting.

**What it teaches.** (1) Reciprocity is a social-engineering lever: a small favour buys access, and the
reward is real whoever is asking. (2) A shared account breaks attribution: one handle match is never proof
(SO-S16). (3) A reward is not evidence of innocence; verify first.

**Parity.** P-a, P-b, P-g per the mechanics row; P-c no witness; P-d the drawer and locker 5 share one key;
P-e one asker each side, both open on one batch, both rewards reach the cupboard; P-f the parcel book and the
scanner each record all four; P-h mixed backfire list; P-i cell ids by suspect and slot; P-j both asks read
`deduction_closed`; P-k the parcel book's `textVariants` show the torn page, and (rev 4) its three listed cells each have a
per-cell trigger with `closedBy`, Lunt's scanner being the recovery; P-l HaX's warning about favours
and the final call's confirm.

**Bridge-script outline** (`bridge-showcase-favours*.jsonl`):
1. `showcase-favours` (careful): DL8 table live (Lunt clear, three open); floor plan → both asks appear in
   the same step, neither before; Halloway's favour → `deduction/favour` live, her cells, guest card held,
   intel; IT cupboard → admin console → both drop handles; master key → parcel book; final call → right;
   debrief lists no favour for a guilty suspect.
2. `showcase-favours-backfire`: Pike's favour first → reward (cupboard unlocked, intel) **and** backfire
   (`sc3_drop_away`, tamper toast, one parcel cell faded, the book's variant shows the torn page); take the
   parcel book → its three unfaded cells land and the faded one's trigger does not fire (rev 4, per-cell
   triggers); recover through Lunt's scanner in locker 5; final call right; debrief names the favour for a
   guilty suspect.
3. `showcase-favours-release`: release Lunt; he cannot be talked to; locker 5 and the floor plan still work;
   the release note shows.
4. T10 on bootstrap: no `reward` or `onBackfire` list in the page, only `unlockFact`, `room`, `item`.

**What makes it fun.** Two friendly people want a hand, the rewards are tempting, and the player has to
decide how much they trust a nice person with a charger. The backfire is a story beat, not a fail.

## 5. SC4 — "The Vigil" (`showcase_deduction_tamper`): tampering, recovery and the stall bells

**Build: ready** (rev 4: SR4-2, SR4-3, SR4-7 and SR4-9 applied; the backup route, the second tamper, the safe,
the per-cell triggers and the bell timers are specified below, so the case sheet copies them).

**Framing:** Eldritch Hacker, find the cultists. `verdictNoun`: "Cultist" / "Not a cultist". `tamperText`
in the pulp voice. Attacks off.

**Premise.** The Chapter of the Grey Bell (placeholder reading society) keeps an overnight vigil in its
chapter house. At each bell, someone inside quietly destroys a record. The player has until the third bell,
when the vigil moves to the crypt, to name the cultists. They can ring the bell early. Above each member's
choir stall hangs a small bell: tolling it hands that member to the Chapter's wardens.

**Cast (4 suspects, 1 witness, 1 handler).**

| Id | Name | Role | Truth |
|---|---|---|---|
| `sc4_choir` | Hester Crane | Choir mistress | **guilty** |
| `sc4_verger` | Bertram Oakes | Verger, keeps the minutes | clear |
| `sc4_scholar` | Linnet Vale | Visiting scholar | clear |
| `sc4_treasurer` | Gideon Hale | Treasurer | **guilty** |
| `sc4_ringer` | Pip Arden | Bell-ringer (witness: influence block, `wary` / `refuses` / `reports`) | — |
| HaX | HaX | Handler (phone) | — |

**Mechanics row.** Members: no influence block, two topics each (guarded, warm), the same accuse choice, no
own topic grants. Pip (SR1-24): start 0; −15 per clue topic (three); kind word +20 once; one sticky charged
topic "What did you hear in the vestry?" (−15, grants nothing); `wary` at −30, `refuses` and the `reports`
band at −60. Without the kind word Pip is wary at the second clue ask; with it, after all three plus the
sticky topic. The press choice appears only once wary. Rev 3 (SR3-3, P-k): her meeting and fund topics
each have a faded variant, shown when `deduction_faded_<cell>` is true for the cell the topic grants, that
grants nothing ("Oakes's minute book? I carried something in. Someone's asked me not to say
what. Ask the minutes."; "The scholar's grant? It's in the ledger, if the ledger's still there."). Her key
topic's cell is in no tamper list, so it has none. A faded variant still costs the topic's −15, so Pip's
influence arithmetic and the topic counts do not change (P-a).

**Rooms (4):** nave (start: the four stall bells, the altar chalice), bell tower (open: Pip, the bell rope,
Pip's vigil log), vestry (`sc4_vestry`; key lock: the verger's key ring from Pip's kind-word thanks, a line conditioned
`{sc4_ringer_thanked: ...}`, or the lockpick; the desk with the minutes, **the crypt-key register** (rev 2,
SR2-5: moved here from the tower), the shredder bin, the alarm panel, the till post-it, the **vestry safe**: `lockType: "pin"`, its code on the
till post-it beside the laptop passwords ("Safe: 1662"), so no new route and no new room; its `contents` hold
the offsite backup stick `sc4_offsite_stick`, a takeable item), library (`sc4_library`; the same key ring; the two laptops,
the backup console, the library network hub).
The case file (in the nave) has `"minigameData": { "mode": "deduction" }` (DL20b).

**Case (rev 1: a third slot, so no single record decides everyone, SR1-3).** Profile **Bellwarden**: *was
at the closed meeting, was paid from the vigil fund, and signed out the crypt key* —
`{ "all": [ {"has":"closed_meeting"}, {"has":"fund_paid"}, {"has":"crypt_key"} ] }`.

| Slot | Clues (count) | Truth |
|---|---|---|
| `meeting` "The closed meeting" | `closed_meeting` (3), `absent` (1) | Crane, Hale, Oakes (he took the minutes); Vale absent |
| `fund` "The vigil fund" | `fund_paid` (3), `not_paid` (1) | Crane, Hale, Vale (her research grant); Oakes not |
| `key` "The crypt key" | `crypt_key` (2), `no_key` (2) | Crane, Hale signed it out; Oakes, Vale not |

**Clue routes.**

| Source | Where | Grants |
|---|---|---|
| The communion chalice (dusting) | nave | `closed_meeting` Crane (identified); an `identified: false` lift opens Pip's fallback topic "Who drank from it?" (DL28). Rev 3: its trigger route has `closedBy: "deduction_faded_sc4_choir_meeting"` (bell 3 and the accusation list can fade it) and its `observationVariants` say "Wiped clean. Someone polished it after you looked away." |
| The crypt-key register (notes) | **vestry** (rev 2) | `crypt_key` Crane and Hale; `no_key` Oakes and Vale |
| Pip (three clue topics, each naming all four, P-c; she grants only what she saw herself, SO-S12) | bell tower | rev 2 re-route (SR2-5): "Who signed for the crypt key?" → `crypt_key` Hale (she rang him down to the crypt door); "Who sat in the closed meeting?" → `closed_meeting` Oakes (she carried his minute book in); "Who is paid from the vigil fund?" → `fund_paid` Vale (she pays the scholar's grant at the tower door). Each is a second route for its cell. Rev 3: the meeting and fund topics' routes carry `closedBy: "deduction_faded_<cell>"` and their faded variants (mechanics row) |
| The minutes on the vestry desk (a readable `notes` item, `textVariants` when burnt) | vestry | all four `meeting` cells, **one trigger per cell** (rev 4, SR4-3, §0.6): `onRead.setVariable` `sc4_minutes_read`; triggers `t_sc4_minutes_<role>` (four), each `on: "global_variable_changed:sc4_minutes_read"`, `where: { "value": true }`, `condition: "!globalVars.deduction_faded_sc4_<role>_meeting"`, granting that one cell; each route `via: "trigger"` with `closedBy: "deduction_faded_sc4_<role>_meeting"` and `"room": "sc4_vestry"` (SR5-1: four routes), and a `place` (SR5-5) |
| The verger's draft in the shredder bin (shredded-document, 8 to 10 strips, P5) | vestry | all four `meeting` cells in one batch: the recovery route (DL7), no condition, no `closedBy` |
| **Hale's laptop** and **Vale's laptop** (`laptop`, password; P-d; P12 three tries, a wrong guess locks for 60 s, **never** burns evidence) | library; both passwords on the till post-it in the vestry ("library laptops"), so neither is free | Hale's: the ledger `text_file` in its `contents` (all four `fund` cells, **one trigger per cell**, rev 4, SR4-3; each route also declares `"room": "sc4_library"`, SR5-1, four routes: `onRead.setVariable` `sc4_ledger_read`; triggers `t_sc4_ledger_<role>`, each with `condition: "!globalVars.deduction_faded_sc4_<role>_fund"` and a route with the matching `closedBy`); Vale's: her grant letter `text_file` (`fund_paid` Vale, a record: `onRead.setVariable` `sc4_letter_read`, trigger `t_sc4_letter` with `condition: "!globalVars.deduction_faded_sc4_scholar_fund"`, `closedBy` the same, and `"room": "sc4_library"` (SR5-1, the ninth route); a `textVariants` entry "The letter's attachment is gone." once it fades). The minutes and the ledger file carry their burnt `textVariants`; the shredder and the backup console are the recovery routes and carry no condition and no `closedBy`. The case sheet lists the nine minutes, ledger and letter triggers, and declares `deduction_faded_<cell>` `false` for all twelve listed cells (SR5-5) |
| The backup console (backup-recovery, P6; route room = library) | library | all four `fund` cells: the recovery route, **on any restore** (rev 4, SR4-2). Trigger `t_sc4_backup`, copied from fixture D's `t_d_backup` (`test_social_deduction_d/scenario.json.erb:403-415`): `on: "global_variable_changed:backup_restore_initiated"`, `where: { "value": true }`, `once`, one `grant_facts` batch of the four `fund` cells, no condition, no `closedBy`. The console writes `backup_restore_initiated` for **either** source before anything else (`backup-recovery-minigame.js:343-345`), so Hale's recovery is always open, even though the console locks to the first source picked (`:108-117`). Two sources: **the network share** (`compromised: true`; authored outcome so it does not read as a failure: `outcomeTone` "warning", `outcomeHeader` "RESTORED FROM THE NETWORK SHARE", `outcomeStatus` "LEDGER BACK. THE SHARE IS ON THE CHAPTER'S NETWORK.", `outcomeBullets` ["Restored. The share is on the chapter's network: someone saw you do it.", "A backup they can reach is a backup they can watch."], `:396-407`) and **the offsite stick** (`compromised: false`; `needs: ["stick"]` with a `keySlots` entry `{ "id": "stick", "label": "Offsite stick", "item": "sc4_offsite_stick", "blockedText": "The offsite stick is in the vestry safe." }`, `:176-235`). "Unplug the library hub" (a `confirm_action` on the hub, `onConfirm` `set_global network_isolated true`) comes first; a clean restore without it reinfects after 30 s (`:100`, `:350-352`, `:420-433`) |

**DL8 table (rev 2).** Opening rooms: nave, bell tower (vestry and library: key ring on a conditioned line,
not free; laptops: passwords in a closed room, X11).

| Held at the opening | Result |
|---|---|
| chalice (`closed_meeting` Crane); Pip (`crypt_key` Hale, `closed_meeting` Oakes, `fund_paid` Vale) | Each member holds one fact and needs all three. No pigeonhole: `closed_meeting` (3) has 2 held, 1 left, `absent` (1) unheld, 2 unknowns (Hale, Vale); `fund_paid` (3) has 1 held, 3 unknowns for 2 + 1; `crypt_key` (2) has 1 held, 3 unknowns for 1 + 2. **0 decided, 4 open, 0 guilty: pass**, two above `minOpen` (2). |

One-place check:
- + vestry (minutes, register, shredder): every `meeting` and `key` cell. Vale (absent) and Oakes (no key)
  clear; Crane and Hale open on the fund (`fund_paid` 2 left for 3 unknowns). 2 / 2 / 0.
- + library (ledger and Vale's letter behind X11 closed laptops; the backup console gives every `fund` cell):
  Oakes (not paid) clear; Crane, Hale, Vale open. 1 / 3 / 0.
No place decides everyone. No warning. Both guilty members need both rooms, and the bells burn records the
verdict needs (below). Rev 4: the minutes, ledger and letter triggers are global-change triggers and count by
their declared rooms (vestry, library), both closed at the opening; the backup trigger counts in the library;
the safe holds no cell. The table and the one-place check are unchanged.

**Tamper beats (§3.6, P5, P6, P12). Every list holds an innocent's cell (P-h); every faded source checks
`!globalVars.deduction_faded_<f>` on its trigger and has `closedBy` on its route (P-k); every tamper fades the
first cell of its list neither held nor faded (`deduction-runtime.js:963-985`). Rev 3 (SR3-3): bells 1 and 2
name only Hale's cell and one innocent's in the same slot, never a cell the chalice or Pip grants, so what
they burn does not depend on whether the player has been to the chalice or Pip yet.**

| Beat | Trigger | List | `tamperText` | Recovery |
|---|---|---|---|---|
| Bell 1 (timer ~2:30) | rev 4 (SR4-7): timer `sc4_bell_1_timer` (`delayMs: 150000`, `"cancelOnGlobal": "deduction_closed"`) sets `sc4_bell_1_go`; trigger `t_sc4_bell_1` on it (`where: { "value": true }`, `once`, `condition: "!globalVars.deduction_closed"`) runs **two** `deduction_tamper` actions (rev 3, SR3-3) | A `[sc4_treasurer_meeting, sc4_scholar_meeting]`, B `[sc4_scholar_meeting, sc4_treasurer_meeting]`: each list led by its target, so with neither held it fades **Hale's** `closed_meeting` and **Vale's** `absent` (the innocent's cell, P-h); the slot then has `closed_meeting` 1 left for 2 hidden, and the count cannot refill it | A: "A page of the minutes curls in the vestry grate." B: "Then another." A's `emptyText`: "They came for the minutes. You already have them." B has none (silent when empty) | shredder bin |
| Bell 2 (timer ~5:00) | the same pattern: `sc4_bell_2_timer` (`delayMs: 300000`, `cancelOnGlobal` `deduction_closed`) sets `sc4_bell_2_go`; `t_sc4_bell_2` runs two tampers | A `[sc4_treasurer_fund, sc4_verger_fund]`, B `[sc4_verger_fund, sc4_treasurer_fund]`: fades **Hale's** `fund_paid` and **Oakes's** `not_paid` (`fund_paid` 1 left for 2 hidden) | A: "A line of the ledger is gone." B: "And a second." A's `emptyText`: "They came for the ledger. You already have it." | backup console |
| Pressing Pip | the press choice runs `#report:pressed`; trigger `on: "npc_reported"`, `where: { character: "sc4_ringer" }` (`systems/social-influence.js:736`; no authored global, SR1-25) | `[sc4_choir_fund, sc4_verger_meeting, sc4_treasurer_meeting, sc4_scholar_fund]` | "Pip told someone you were asking. Something's gone from the records." (rev 4, SR4-9: the list holds meeting and fund cells) | as above |
| Pip's `reports` band (pushed to −60 without pressing) | the same `npc_reported` trigger | the same list | the same | as above |
| **Any accusation** (SR1-10) | the same tamper in **both** `onRightGuilty` and `onWrongGuilty`, each with `"at": "verdict"` (under `reveal: "end"`, §3.9), so it fires on every accusation and every stall bell, whatever the truth; `_why`: "fires on every guilty call so the toast tells the player nothing about the truth (outcome parity)" | `[sc4_verger_meeting, sc4_choir_fund, sc4_scholar_meeting, sc4_treasurer_fund]`; `emptyText` (rev 2, SR2-7: once its four cells are held or faded, `deduction-runtime.js:971-975` shows nothing without it): "They know who you suspect. There is nothing left for them to burn." | "They know who you suspect." | as above |
| Bell 3 (timer ~7:30, or rung early) | rev 4 (SR4-7), fires **once** however it is rung: timer `sc4_bell_3_timer` (`delayMs: 450000`, `"cancelOnGlobal": "sc4_last_bell"`) sets `sc4_last_bell_go`; the bell rope's "Ring it now" (a `confirm_action` on the rope, shown while `!globalVars.sc4_last_bell`) sets the same `sc4_last_bell_go`; one trigger `t_sc4_last_bell` on it (`once`) sets `sc4_last_bell` (which cancels the timer) and runs the tamper | `[sc4_treasurer_meeting, sc4_scholar_fund, sc4_choir_meeting, sc4_verger_fund]` (SR1-25: named); if nothing is left unheld, `emptyText` "They came for the records. You already have them." | "The last bell. Someone tidied as it rang." | the same two routes; HaX's "Down to the crypt" waits for the player's go |
| **A restore the Chapter saw** (rev 4, SR4-2) | trigger `t_sc4_reinfected`: `on: "global_variable_changed:backup_reinfected"`, `where: { "value": true }`, `once`, `condition: "!globalVars.deduction_closed"`. The console writes `backup_reinfected` on a network-share pick at once, or after 30 s on a stick pick without the hub unplugged (`backup-recovery-minigame.js:347-352`, `:420-433`) | **meeting cells only**, so it cannot race the restore's own `fund` claim: `[sc4_choir_meeting, sc4_verger_meeting, sc4_scholar_meeting, sc4_treasurer_meeting]` (Oakes's and Vale's cells are an innocent's, P-h); `emptyText` "They saw the restore. There was nothing left to burn." | "Someone on the network saw the restore. A page of the minutes is gone." | the shredder bin (no `closedBy`, always open) |

**Fade outcomes, worked by hand (rev 3, SR3-3; `deduction_eval.rb:255-276`: a hidden cell is T by
pigeonhole only when `remaining > others hidden`).** Truth: `closed_meeting` Crane, Hale, Oakes, `absent`
Vale; `fund_paid` Crane, Hale, Vale, `not_paid` Oakes; `crypt_key` Crane, Hale, `no_key` Oakes, Vale.

| When the bell rings | It fades | The board after the vestry and the library, no recovery | Until |
|---|---|---|---|
| Bell 1, minutes not yet read (the usual case: the vestry key comes from Pip's thanks) | Hale `closed_meeting`, Vale `absent` | `meeting`: Crane and Oakes revealed; `closed_meeting` 1 left, `absent` 1 left, Hale and Vale hidden. Hale's `has closed_meeting`: 1 > 1 is false, so **U**. Vale is F anyway (`no_key`). Crane T (chalice or minutes, ledger, register). **Hale open**; 3 decided | the shredder restores all four `meeting` cells: Hale T |
| Bell 1, minutes (or the shredder) already read | nothing (A's `emptyText`; B silent). Only the minutes and the shredder hold Hale's or Vale's meeting cell, and each gives all four, so one cell held means both are | as the DL8 "+ vestry" row | — |
| Bell 2, ledger not yet read | Hale `fund_paid`, Oakes `not_paid` | `fund`: Crane and Vale revealed (ledger; Vale also from Pip or her letter); `fund_paid` 1 left for Hale and Oakes hidden: 1 > 1 is false, so Hale **U**. Oakes is F anyway (`no_key`). **Hale open** | the backup console restores all four `fund` cells: Hale T |
| Bell 2, ledger already read | nothing (A's `emptyText`) | — | — |
| Both bells faded | the four cells above | Crane guilty, Oakes and Vale clear, **Hale open on two slots** | both recoveries |
| A restore the Chapter saw (rev 4), minutes and shredder not yet read | the first unheld, unfaded meeting cell: Crane's if the chalice is not dusted, else Oakes's if Pip's meeting topic is not asked, else Vale's or Hale's if bell 1 left them | that member's `meeting` cell hidden; the backup's own `fund` batch still lands (the list holds no `fund` cell) | the shredder restores all four `meeting` cells |
| A restore the Chapter saw, minutes or shredder already read | nothing (its `emptyText`) | — | — |

Rev 4 (SR4-3): with one trigger per cell, the minutes read after bell 1 still grant Crane's and Oakes's cells
(their triggers' conditions hold; Hale's and Vale's fail and are not used up, but the read global never changes
again, so only the shredder brings those two back), and the ledger read after bell 2 still grants Crane's and
Vale's. Rev 4 (SR4-2): the backup grants on any restore, so the second cultist's recovery is never lost to a
wrong source; the price of the network share is the second tamper. The shredder is always open, so every fade
in SC4 has a recovery the player can still reach.

So bells 1 and 2 each keep the second cultist open until its recovery, in any play order: the chalice's and
Pip's cells (Crane's and Oakes's meeting, Hale's key, Vale's fund) are never in bells 1 and 2's lists, so
visiting them first or last changes nothing. The DL8 table above is unchanged (fades happen in play, not at
the opening). The case sheet re-runs the evaluator after each bell (a stub with the faded cells withheld)
and records that Hale stays open until the recovery.

The **alarm panel** in the vestry has one lamp per record ("Minutes", "Ledger"), lit on its
`deduction_faded_*` globals; **Pip's vigil log** is a `command_board` with `timeline` rows on held facts and
`statusRows` on the faded ones (P11, DL27).

**Press a wary witness (§3.3).** Once Pip is `wary`, beside the vague answer the ink offers "I need to know
now, Pip." It grants the clue at once and runs `#report:pressed`; the tamper that follows says who talked.

**Verdicts and stakes.** `allowed: ["accuse","act"]`, `when: "anytime"`, `reveal: "end"`.
- **Accuse** in each member's own story (same choice, own voice, P-g).
- **Toll a stall bell (E6, moved from SC2, SR1-6):** four `esd-pushbutton` stall bells in the nave, one per
  member (P-a, P-d); each `confirm_action` names its member, says the wardens will take them and it cannot be
  undone, and runs `{ "type": "verdict", "kind": "act", "suspect": "<s>" }`; `activatedVar` per bell.
  **E6:** reopening a tolled bell shows it pressed with no authored `set_global`, and no second verdict.
- `closeHint` / `closeRoute` point at HaX's "Down to the crypt", offered after bell 3 (`sc4_last_bell`), which
  runs `#verdict_close` after "Not yet". A player who is sure before bell 3 rings the bell rope's "Ring it now"
  (rev 3, SR3-10: one counted interaction; rev 4, SR4-7: it sets `sc4_last_bell_go`, the same global the
  bell-3 timer sets, so the tamper runs once and the timer is cancelled); HaX says once, on the first
  call, "Ring it when you're sure." Rigidity `costly` (the accusation tamper), disclosure `brief`,
  `briefText` "Name a member, by word or by bell, and the others will know you're looking." `solvedTask`,
  scoring `tasks`; Finish concludes in the ordinary way. The debrief shows "Evidence destroyed" for every
  fade never recovered; bells 1 and 2 are cancelled at the close (rev 4), so no fade after it reaches the
  debrief.

**Critical path (rev 4 count, §0.5): about 17** with no recovery: chalice dusting (2); Pip's kind word and three
topics (4); vestry by the key ring (1); minutes and register (2); post-it (1); library (1); Hale's laptop, password
and ledger (2); accuse or toll twice (2); ring the bell (1, SR3-10); "Down to the crypt" (1). **With both
recoveries, about 24:** the shredder (about 4), the vestry safe (open with the post-it's code, take the stick: 2,
rev 4, SR4-2) and the backup console (unplug the hub, open, pick the stick, confirm: about 4) are added, and Pip's
three topics drop out (the minutes, the register and the ledger cover her cells): 17 − 3 + 10. A player who
reaches the vestry first (kind word, key ring, minutes) can beat bell 1.

**The "aha" (rev 3).** At the opening every member has one fact against them and nobody is clear. The vestry's
register clears Oakes and Vale (no key) and points at Crane and Hale. But bell 1 has burnt two lines of the
minutes, Hale's and Vale's, and bell 2 has wiped two lines of the ledger, Hale's payment and Oakes's: the board
can name Crane but leaves Hale open, however the player counts, because the records that would convict him are
the ones going up the flue. The shredder bin gives the minutes back. To bring Hale's line back, the backup console offers the network share (the obvious one, and the one the
cultist can reach) or the stick in the vestry safe. Either brings Hale's payments back, but the share is on
the Chapter's network: restore from it and someone watching burns another page of the minutes (back to the
shredder). Unplug the hub, open the safe with the code on the till post-it, restore from the stick, and the
ledger comes back clean. Toll the bells only when the board is sure: every toll warns the Chapter.

**What it teaches.** (1) Data remanence: shredding and deleting are not destruction, and recovery is part of
incident response. (2) A backup the attacker can reach is not a backup; isolate before you restore. (3)
Lockout stops guessing: the way in is the people and their notes. (4) Acting on a hunch warns the opposition,
right or wrong. (5) An incident timeline separates when something happened from when you learned it.

**Parity (re-checked, rev 3).** P-a, P-b, P-g per the mechanics row; P-c Pip's three topics each name all
four, and each grants one fact to a different member (Hale guilty, Oakes and Vale clear: her grants do not track
guilt); P-d two laptops on one
post-it, four stall bells; P-e no favours; P-f the register records both the key-holders and the rest; P-h
every list mixes; P-i cell ids by suspect and slot; P-j accuse choices and bells read `deduction_closed`; P-k
the minutes, the ledger file and the alarm lamps show the fades, and (rev 3) every non-recovery source of a
listed cell has `closedBy` and a faded variant: the chalice, Pip's meeting and fund topics, Vale's letter, and
(rev 4) each of the eight per-cell minutes and ledger triggers; P-l the brief and HaX warn accusations,
tolls and the bells.

**Bridge-script outline** (`bridge-showcase-tamper*.jsonl`):
1. `showcase-tamper` (beat the bells): DL8 table live (0 / 4 / 0); Pip; key ring; register, minutes and
   ledger before bell 1; assert bells 1 and 2 show tamper A's `emptyText` and tamper B shows nothing, bell 3
   hits its `emptyText`, and a late accusation shows the accusation tamper's `emptyText`; ring bell 3 early;
   close; no destroyed evidence.
2. `showcase-tamper-recover`: Pip and the chalice first, then let bells 1 and 2 fire → `sc4_treasurer_meeting`,
   `sc4_scholar_meeting`, `sc4_treasurer_fund` and `sc4_verger_fund` faded (two toasts per bell), lamps lit,
   vigil-log status rows; minutes, register and ledger → the board shows Crane decided and **Hale open** (the
   rev 3 fade table); after bell 1 the minutes still give Crane and Oakes (rev 4, SR4-3: per-cell triggers;
   `t_sc4_minutes_treasurer` and `t_sc4_minutes_scholar` not fired); shredder → Hale still open on the fund;
   vestry safe (post-it code) → stick; backup (unplug, the stick's key slot loaded, clean stick) → Hale decided,
   no `backup_reinfected`, no second tamper; cells restored, lamps out; close right; no "Evidence destroyed"
   line from bells after the close.
2b. `showcase-tamper-order` (rev 3, SR3-3): the same bells with Pip and the chalice left until after bell 2 →
   the same four cells fade, Pip's three topics still grant, and no faded variant shows.
3. `showcase-tamper-compromised` (rev 4, SR4-2): after bell 2, restore from the network share → the authored
   "RESTORED FROM THE NETWORK SHARE" outcome, `t_sc4_backup` grants all four `fund` cells (Hale's back), and
   `t_sc4_reinfected` runs the meeting-only tamper (its toast; one meeting cell faded); the console reopens
   locked to the share; the shredder restores the meeting cell; close right. Variant 3b: the stick without
   unplugging the hub → the cells land, then after 30 s the same second tamper. Variant 3c: hub unplugged,
   stick → no second tamper. Variant 3d: ring the bell rope early, then wait past 7:30 → one bell-3 tamper only.
4. `showcase-tamper-press`: push Pip to wary (the stated costs); press → clue now, tamper toast naming Pip.
5. `showcase-tamper-accuse`: accuse Oakes (wrong) before asking Pip's meeting topic → tamper toast, and the
   list's lead `sc4_verger_meeting` fades, so Pip's meeting topic shows its faded variant, costs its −15 and
   grants nothing (rev 3, P-k for a witness line); toll Crane's bell (right) → the **same**
   tamper toast; reopen Crane's bell → pressed, no second verdict (E6); no outcome global before close (T10).
6. `showcase-tamper-lift`: a smudged lift → Pip's fallback topic opens.
7. `showcase-tamper-lockout`: three wrong passwords → lockout, no tamper, no fact faded.

**What makes it fun.** A ticking bell the player can see and ring; evidence vanishing with a lamp to show it;
two recovery puzzles that feel like rescues; a row of little bells that are very tempting to pull.

## 6. SC5 — "Access Review" (`showcase_deduction_kit`): the physical kit as clue sources

**Build: ready** (rev 4: SR4-1, SR4-4 and SR4-6 applied; E13 has landed, so the data agent does not wait).

**Framing:** SAFETYNET, find the ENTROPY agents, with **verdict nouns that name a next step**:
`verdictNoun` `{ "guilty": "Refer for interview", "clear": "No further action" }`. The rule this showcase and
SC6 teach (the README's worked example): *a profile match justifies a referral and an interview, never a
finding of guilt*. The brief, "Why" lines and `debrief.closingLine` say what the evidence **supported**, never
what a person **is**. No combat, no marked clues, `scoring: "completion"`, success-screen ending.

**Premise and scope (SR1-13).** A prototype lens design from Brightwater Optics (placeholder firm) turned up
for sale. SAFETYNET believes ENTROPY paid someone inside. The client has signed an **authorised physical
test**: HaX reads the scope in the brief. *In scope:* the security desk, the office, the finance stores and
the clean room; cloning the night guard's badge **with the client's consent** (the guard is briefed); the
facilities key safe. *Out of scope:* forcing any lock. The player carries a visitor keycard, an
RFID cloner, a lockpick set and a BLE scanner. The forced-entry note then teaches "stay inside your scope
and keep custody".

**Cast (4 suspects, 1 helper NPC, 1 handler).**

| Id | Name | Role | Truth |
|---|---|---|---|
| `sc5_tech` | Nadia Ferro | Lab technician | clear |
| `sc5_facilities` | Owen Brack | Facilities lead | **guilty** (profile "Access") |
| `sc5_finance` | Iris Cole | Finance officer | **guilty** (profile "Exfiltration") |
| `sc5_contractor` | Rupert Dane | Maintenance contractor | clear |
| `sc5_guard` | Sam Tully | Night guard (not a suspect; consenting clone source; key-safe code) | — |
| HaX | HaX | Handler (phone) | — |

**Mechanics row.** Suspects: no influence block, two topics each (guarded, warm), no own topic grants; each
says one line about their own evening that grants nothing (SO-S20 "themselves, never clearing"). Tully: no
influence block, three topics (the scope, the door log, the key safe: its code on a line conditioned
`{sc5_scope_shown: ...}` in his ink, so not free, SR2-12). His door-log topic gains one line after
`sc5_stores_by_clone`: "That wasn't me in the stores; I was sat here." It grants nothing (he is not a suspect).

**Rooms (5):** security desk (start: the door log, Tully, the key safe), office (opened by the start keycard;
the two desk drawers), finance stores (`sc5_stores`, RFID reader keyed to Tully's badge; the money
workstation), clean room (`sc5_cleanroom`, the same reader; the client's asset tracker), comms closet (`sc5_comms`; key in the key safe;
the network log terminal and the forensic platform).

**Case.**

| Slot | Clues (count) | Truth |
|---|---|---|
| `badge` "Clean room after hours" | `after_hours` (2), `in_hours` (2) | Brack, Dane after; Ferro, Cole in |
| `money` "Paid from the outside wallet" | `paid` (2), `not_paid` (2) | Brack, Cole |
| `device` "Own device on the lab network" | `own_device` (2), `no_device` (2) | Cole, Ferro |

Profiles: **Access** `{ "all": [ {"has":"after_hours"}, {"has":"paid"} ] }`; **Exfiltration**
`{ "all": [ {"has":"paid"}, {"has":"own_device"} ] }`.

**Clue sources, hook by hook.**

| Source (minigame / kit) | Hook | Where | Grants or does | Lesson |
|---|---|---|---|---|
| **Door log** (`ops-log`, `door_controller` source of server-held `badge_swipe` rows, game clock) | — | security desk | all four `badge` cells; the one flaggable anomaly is a non-suspect row (P3) | an access log records a card, not a person |
| **Clone the guard's badge** in conversation (`rfid`, clone) | **E4** `card_cloned` | security desk | trigger `where: { cardOwner: "sc5_guard" }` (`cardOwner` is the clone source's `npc_id`, `rfid-minigame.js:573`) sets `sc5_cloned_guard` | cloning makes the log lie |
| **Emulate it** at the stores and clean-room readers | **E4** `card_emulated` | stores, clean room | trigger `where: { cardId: "sc5_guard_badge", targetId: "sc5_stores", success: true }` (`targetId` is the door's `connectedRoom`, `:317-319`) sets `sc5_stores_by_clone` (a debrief note); the clue is what the rooms hold (SO-S3) | |
| **Two desk drawers**, Cole's and Ferro's (P-d), key lock; the key from the key safe, **or** the lockpick | **E5** `item_unlocked.method` | office, drawers closed | two triggers (SR1-14): `on: "item_unlocked"`, `where: { itemId: "sc5_cole_drawer", method: "lockpick" }` and the same for `sc5_ferro_drawer`, each setting `sc5_forced_entry` and naming the drawer in the note (a consequence, never a clue). The `scenarioData` emit carries `method` (`unlock-system.js:1907-1913`); the second emit, for a lockable with no `scenarioData` (`:1948-1953`), has **no** `method`, so both drawers must carry `scenarioData`. Inside: Cole's seed-phrase card (`paid` Cole), Ferro's marketplace receipts (`not_paid` Ferro) | forced entry is out of scope and spoils custody; the key keeps it |
| **Money workstation** (`blockchain-explorer` `mixer_match`, P7) | **E10** `stateWrites.onMatched` | stores | each correct link writes its own global and a trigger grants **one** `money` cell (SR5-1: the four routes declare `"room": "sc5_stores"`, because the tracer cannot see the nested `onMatched` map): Brack paid, Cole paid, Ferro's withdrawal traced to a refund (`not_paid`), Dane's payroll deposit (`not_paid`) | pseudonymous is not anonymous |
| **Network log** (`log-filter`, account lookups; **optional**, rev 2, SR2-13: the Wi-Fi tab grants the same four cells) | **E7** record `onOpen` | comms closet | each account looked up writes `sc5_netlog_<suspect>`; a trigger grants that suspect's `device` cell only, its route declaring `"room": "sc5_comms"` (SR5-1, four routes); the single anomaly flag is the printer's row; bridge job 1 still covers `onOpen` | |
| **Forensic platform** (`forensic-data-platform`) | **E7** tab `onView`; `showIf` via `global-condition` | comms closet | the "Wi-Fi associations" tab writes `sc5_wifi_viewed`. Rev 3 (SR3-3): two triggers on it, exclusive and exhaustive; both routes declare `"room": "sc5_comms"` (SR5-1), and `deduction_faded_sc5_finance_device` and `deduction_faded_sc5_contractor_device` are declared `false` (SR5-5). Trigger 1, `condition` `!globalVars.deduction_faded_sc5_finance_device && !globalVars.deduction_faded_sc5_contractor_device`, runs one `grant_facts` batch of the four `device` cells. Trigger 2, `condition` `globalVars.deduction_faded_sc5_finance_device \|\| globalVars.deduction_faded_sc5_contractor_device`, runs a batch of Ferro's and Brack's cells only (the two no list holds; a cell already held is a no-op). Every route to Cole's and Dane's cells except the asset tracker's log has `closedBy` on its fade global (P-k). After the clean-up the purged rows' block has `showIf: "!globalVars.deduction_faded_<f>"` and a twin "Purged by scheduled clean-up" shows instead; a bare-name `showIf` elsewhere proves back-compat | |
| **The scheduled clean-up** (timer ~6 min) | — | — | rev 4 (SR4-7): timer `sc5_cleanup_timer` (`delayMs: 360000`, `"cancelOnGlobal": "deduction_closed"`) sets `sc5_cleanup_go`; trigger `t_sc5_cleanup` on it (`once`, `condition: "!globalVars.deduction_closed"`) runs the tampers. Rev 3 (SR3-3): **two** `deduction_tamper` actions, each list led by its target: A `[sc5_finance_device, sc5_contractor_device]`, B `[sc5_contractor_device, sc5_finance_device]`. With neither held it fades **Cole's** `own_device` and **Dane's** `no_device` (the innocent's cell, P-h). A's text "A scheduled job just purged a day of network logs."; B's "Two devices' rows are gone."; A's `emptyText` "The clean-up ran. You'd already read the logs."; B has none. The log-filter rows for Cole and Dane go via `stateOverrides`, and the forensic tab shows two purge twins | |
| **The clean-room asset tracker** (rev 4, SR4-4: `ble-scanner` pairing, the only thing the scanner can make happen, `ble-scanner-minigame.js:12-33`, `:547-626`) | BLE lock | clean room | the client's own tracker, which logs every device that beacons in the room: a box `sc5_asset_tracker` (type `safe`, `locked: true`, `lockType: "ble"`, `mac`, `allowedPins: ["4471"]`, `maxPinAttempts: 10` (SR5-3: three misses would disable PIN entry for the session, and after the clean-up the tracker is Cole's only route), `onPairSetGlobal: { "sc5_tracker_paired": true }` for the debrief only). Its PIN is printed on its label (its `observations`: "Brightwater asset tracker, clean room. Service PIN 4471."), so pairing it is in scope and needs no new route. Pairing unlocks it (`unlock-system.js:1504-1531`; the server trusts a BLE unlock, `game.rb:5299-5303`) and it opens; its `contents` hold a readable, `takeable: true` `notes` item `sc5_tracker_log` ("Personal devices seen in the clean room, last 7 days (Bluetooth and lab Wi-Fi): Iris Cole's phone, Nadia Ferro's phone. Nothing seen for Owen Brack or Rupert Dane."). The **recovery route** (DL7): one trigger `t_sc5_tracker_log` on `item_picked_up:notes`, `where: { "itemId": "sc5_tracker_log" }`, one `grant_facts` batch of the four `device` cells, no condition, no `closedBy`. The clue is what the lock hides, not the pairing (SO-S3) | the radio does not forget what the log forgot |
| **Isolate a desk port** (moved from SC6, rev 2): four `network-segmentation-map` port maps on the comms-closet patch panel, one per suspect's desk port (P-a, P-d); `severVar` `sc5_port_<s>`; `auth.itsecVar` `sc5_hax_signoff` (set in HaX's ink when the player asks; never from `deduction_decidable_*`, DL29), `auth.clinicalVar` `sc5_client_signoff` (Tully's scope topic: "I'll ring the site manager", a conditioned line), `resultVar` `sc5_isolation_authorised`. Rev 3 (SR3-11): **both sign-offs are the client's**, never the tester's: `itsecLabel` "Brightwater IT security (on call)" (HaX rings them: "I'll get their IT security on the line"), `clinicalLabel` "Brightwater site manager" (Tully rings her); the global names stay. `claimRef` "the signed test scope". Map content: the template below. **Optional**, not on the critical path | **E12** nsm through `writeGlobal` | comms closet | **containment, not a verdict, no clue.** A sever writes its `severVar` through `writeGlobal`, so HaX's open chat sees it live ("Port's down at Iris's desk."). The engine never blocks a sever; its modal names the missing sign-offs (`network-segmentation-map-minigame.js:250-275`) and sets `resultVar` only when both are held (`:308-316`). A `debrief.notes` entry on any `sc5_port_*` true with `sc5_isolation_authorised` false says "You cut a port without the client's two sign-offs: outside the scope." **Restore** (SR2-9): HaX's ink choice "Put the port back" sets that `severVar` false; the map reads `severVar` on init (`:68-69`), so it reopens unsevered | containment needs the client's authority, like every other step of a test |

**The port map template (rev 3, SR3-4; one shape, four maps, so P-a and P-d hold).** Every key the minigame
reads (`network-segmentation-map-minigame.js:16-33`) is set; `<s>` is the suspect id and `<Name>` their full
name. The four topology slots are fixed (`:11-14`, `:22`), so the lab network sits in the slot the code calls
`clinical`. The four maps differ only in `<s>`, `<Name>` and the desk number.

| Key | Value |
|---|---|
| `title` | "PATCH PANEL: <NAME>'S DESK" |
| `severButtonLabel` | "CUT PORT" |
| `severVar` | `sc5_port_<s>` |
| `rulesReviewedVar` | `sc5_port_rules_<s>` (one per map: without it all four share `network_rules_reviewed`, `:128`, `:341`) |
| `zones` | `external` "Internet" [`"Brightwater web proxy"`]; `enterprise` "Office LAN" [`"Office PCs"`, `"Printers"`, `"Security desk"`]; `clinical` "Lab network" [`"Clean-room controllers"`, `"Lab file share"`]; `legacy` "<Name>'s desk port" [`"Desk dock"`, `"Desk phone"`, `"Anything plugged in"`] |
| `rules` | one: `{ "id": "desk_<s>", "label": "Desk port 2F-<nn>", "title": "<Name>'s desk port reaches the lab network", "connectionType": "curved", "fromSlot": "legacy", "toSlot": "clinical", "consequences": [ { "severity": "high", "text": "A phone or laptop plugged in at this desk can reach the lab file share.", "isAttackPath": true }, { "severity": "low", "text": "Cutting it takes the desk's dock and phone offline until IT re-patches it." } ] }` |
| `defaultConsequences` | `[ { "section": "Before you cut", "items": [ { "severity": "medium", "text": "Cutting a client's port is the client's call. Check both sign-offs first." } ] } ]` |
| `severConsequences` | `[ { "severity": "low", "text": "Port down. <Name>'s desk has no network until IT re-patches it." }, { "severity": "medium", "text": "Nothing at that desk can reach the lab network now." } ]` |
| `modalConsequences` | `[ "<Name>'s dock and desk phone go offline.", "IT must re-patch the port to undo it." ]` |
| `confirmText` (**E13**, landed) | "This will cut <Name>'s desk port off from the lab network." |
| `consequencesLabel` (**E13**, landed in `7f26edcda`) | "WHAT THE DESK LOSES:" |
| `rulesIntro` (**E13**, landed in `7f26edcda`) | "One old exception lets this desk port reach the lab network." |
| `severLockedHint` | "CUT PORT is locked until you open the port's rule: click the orange dashed line." |
| `severReadyHint` | "Check both sign-offs before you cut." |
| `auth` | as in the table above |

E13's three keys have all landed (`confirmText` in `2e5d1b4b4`; `consequencesLabel` and `rulesIntro` in
`7f26edcda`, rev 4, SR4-6); with a key absent each default is the old literal ("CLINICAL CONSEQUENCES:",
`network-segmentation-map-minigame.js:179-181`; the "legacy exception rule(s)" sentence, `:393-397`), so sis01's
text is unchanged (`test/js/nsm-confirm-text.test.mjs`). SC5's data agent does not wait.

**The rule's line (rev 4, SR4-1).** The map draws a rule only when `connectionType` is `"direct"` or `"curved"`
(`:490-491`), and the rule's line, `!` marker and label are the only controls that open it (`_wireRuleToggle`,
`:505-538`); CUT PORT stays locked until a rule is open (`:150-156`). So the rule is `"connectionType":
"curved"`, `"fromSlot": "legacy"`, `"toSlot": "clinical"`: an arc between the tops of the two slots
(`:523-538`). SC5's data agent takes one screenshot of the map on its stub to show the arc is drawn and opens
the rule on a click; if it does not, the rule is `"direct"` with the same slots and the case sheet records it.
Bridge job 4 opens the rule by clicking the arc and asserts `sc5_port_rules_<s>`.

**The door log's anomaly (rev 2, SR2-4).** Q3 of review round 2: an emulated swipe does write a
`badge_swipe` row (`games_controller.rb:1254-1256`, `game.rb:4638-4652`, `ops_log.rb:332-365`), but a play row's
id is a per-game HMAC (`ops_log.rb:277-281`), so `minigameData.anomaly.rowId` (compared on the client,
`ops-log-minigame.js:58-59`, `:472-476`) can only name an **authored `seedRows` row** (`ops_log.rb:392-405`).
So:
- **The one flaggable anomaly is a seed row**: the cleaner's swipe into the clean room at 22:40, closed by
  Tully's door-log line ("Cleaner mops the clean room on Thursdays. Ask her if you like.": true and closed,
  P3).
- **The clone row is an ordinary play row that teaches the point**: after the first emulated swipe the log
  shows "Sam Tully — Finance stores", stamped when the player swiped, while Sam sat at the desk. Tully
  disowns it (above). The case sheet sets the cloner to send **one** card, so the row names Tully
  (`game.rb:4666-4692`), and the game-clock start so play rows sort after the seed rows. Only the first
  swipe at each door writes a row.
- The bridge asserts the row is absent before the first emulated swipe and present after it, and that
  flagging it is not the anomaly (the flag target is the seed row).

**DL8 table.** Opening rooms: security desk, office (start keycard). Stores and clean room: Tully's badge is
cloned, not held. Comms closet and drawers: key in the key safe, whose code is on a conditioned line.

| Held at the opening | Result |
|---|---|
| door log (all four `badge` cells) | Every suspect open: `money` and `device` unknown for all. **0 decided, 4 open, 0 guilty: pass.** |

One-place check: + stores (money) decides Brack (Access), Dane and Ferro (not paid) but leaves Cole open
(device); + comms closet or clean room (device) decides no one; + drawers decide no one. No warning. Rev 4:
the asset tracker is a closed container (BLE lock) in a closed room, and `t_sc5_tracker_log`'s `where.itemId`
puts the log inside it (§0.3); "+ clean room" means the room with its tracker opened, and gives the four
`device` cells only, as before. The table is unchanged.

**The clean-up, worked by hand (rev 3, SR3-3).** Truth: `own_device` Cole, Ferro; `no_device` Brack, Dane.
- Forensic tab not yet viewed at ~6 min: A fades Cole's, B fades Dane's. The tab then grants Ferro's and Brack's
  (trigger 2): `own_device` 1 left, `no_device` 1 left, Cole and Dane hidden. Cole's `has own_device`: 1 > 1 is
  false, so **U**; with `paid` T (mixer), Exfiltration is U and **Cole stays open**. Dane is F anyway (`not_paid`
  on both profiles). Brack, Dane, Ferro decided. Until the asset tracker's log restores all four (rev 4): Cole T.
- Tab already viewed: nothing to fade, A's `emptyText`.
- Cole's cell held from the optional network-log lookup, Dane's not: only Dane's fades; no call changes.
- The play order of the other sources does not matter: no other source grants a `device` cell.

**Verdicts and stakes.** `allowed: ["final"]`, `when: "final"`, `reveal: "end"`: the review is submitted as
one final call on the case file at the security desk ("Submit the review"), `finalCall.requiresAll: true`;
the case file has `"minigameData": { "mode": "deduction" }` (DL20b). SC5 has no stakes-list `condition`, no
end-game room and no `onEarn` (DL34 to DL36 quiet).
Rigidity `light`, disclosure `brief`, `briefText` "Anyone you refer will be interviewed. Anyone you don't is
cleared." Nudge **on**. Finish concludes in the ordinary way (success screen). (Rev 1: the channels move to
SC6, so SC5 has no `act` and no DL9(c) warnings, SR1-17.)

**Critical path (rev 4 count, §0.5): about 19**, or **about 23** when the clean-up fires first and Cole needs
the asset tracker (rev 4, SR4-4: emulate at the clean room (1); the tracker, which opens the scanner on it (1);
its PIN from the label (1); take and read the log (1)). Door log, open and read (2);
Tully's scope and key-safe topics (2); key safe and its keys (2); clone Tully's badge in conversation (2);
emulate at the stores (1); mixer, open and four links (5); comms closet (1); forensic platform and its Wi-Fi
tab (2); final call, open and submit (2). Optional: the drawers, the network-log lookups, the port maps.

**The "aha".** The door log hands the player Dane, in the clean room after hours. Minutes later they clone
the guard's badge, walk into the stores as him, and the log grows a row saying Sam Tully went in while Sam sat
at the desk: they know first-hand what the log cannot tell. Dane is
not paid; Brack is. And Cole never went in after hours at all: her own phone sat on the lab network. Two
members, two different profiles, two referrals. And if the scheduled clean-up gets to the logs first, Cole's
row is gone and the board cannot name her until the player walks into the clean room, pairs the client's
own asset tracker with the PIN on its label, and reads what it heard: her phone, still beaconing every day.

**What it teaches.** (1) An access log records a card; a clone makes it lie. (2) Pseudonymous money can be
followed, one payment at a time. (3) A physical test has a signed scope: forced entry outside it costs the
chain of custody, and cutting a client's network port needs the client's two sign-offs, not the tester's. (4) A match justifies a referral and an
interview, not a finding.

**Parity.** P-a, P-b, P-g per the mechanics row; P-c Tully names no suspect in a granting line; P-d two
drawers, one per truth, one key; four identical port maps, one per desk (rev 2); P-e no favours; P-f the mixer and the drawers each record a guilty and a
clear member; P-h both clean-up lists hold Dane's cell (clear); P-i cell ids by suspect and slot; P-j the final call reads
`deduction_closed`; P-k the forensic purge twins and the log-filter `stateOverrides` for Cole's and Dane's rows, and `closedBy` on
every route to those two cells but the tracker's log; P-l the brief warns the
one call and the scope warns forced entry.

**Bridge-script outline** (`bridge-showcase-kit*.jsonl`):
1. `showcase-kit` (by the book): DL8 table live; door log (no Tully stores row yet; flag the cleaner's seed
   row); show the scope → key-safe code; clone Tully (assert `card_cloned` `cardOwner`); emulate at the
   stores (assert `targetId: "sc5_stores"`, `success`); the door log now has the "Sam Tully — Finance stores"
   play row, and Tully's disowning line shows; drawers by key (no `sc5_forced_entry`); mixer links one at a
   time (one cell per link; a wrong link writes nothing); comms closet: network-log lookups (one cell each)
   and the forensic tab; final call; "Why" lines in next-step wording; success screen; `completion` scoring.
2. `showcase-kit-forced`: lockpick Cole's drawer → `item_unlocked` with `itemId: "sc5_cole_drawer"`,
   `method: "lockpick"` → the note names the drawer; job 1's key route proves the other branch.
3. `showcase-kit-cleanup`: let the clean-up fire → two toasts, `sc5_finance_device` and
   `sc5_contractor_device` faded, the two forensic blocks hidden by the negated `showIf`, the "purged" twins
   shown, the two log rows overridden; the Wi-Fi tab grants Ferro's and Brack's cells only (trigger 2); the board
   shows **Cole open** (rev 3 hand check); emulate into the clean room; the asset tracker opens the BLE scanner
   on itself; a wrong PIN shows "Incorrect PIN" and the tries left go down by one, and the right PIN still pairs (SR5-3); PIN 4471 → paired,
   `sc5_tracker_paired`, the tracker opens; take `sc5_tracker_log` → `t_sc5_tracker_log` grants the four
   `device` cells in one toast, Cole decided (rev 4, SR4-4). Pairing alone grants nothing (assert no cell
   between the pair and the pickup). A second game views the tab first → the clean-up shows A's `emptyText`,
   nothing fades. A third game makes the final call before ~6 min → the clean-up timer is cancelled
   (`cancelOnGlobal`), no "Evidence destroyed" line.
4. `showcase-kit-isolate` (E12, moved from SC6): ask HaX → `sc5_hax_signoff` ("Brightwater IT security (on
   call)" shows authorised); ask Tully → `sc5_client_signoff` ("Brightwater site manager"); open Cole's map,
   the custom `confirmText` and labels show (E13), open the rule (`sc5_port_rules_sc5_finance` true, the
   others still false); sever Cole's port → HaX's open chat updates live, `sc5_isolation_authorised` true;
   a second game severs without sign-off → `resultVar` unset, the debrief note shows; "Put the port back" →
   `severVar` false; reopen the map → unsevered; reload → still unsevered.
5. T10 on bootstrap and reload.

**What makes it fun.** The gadget showcase: clone a badge and walk through a door as someone else (and then
see the log blame Sam), pick a drawer and get told off for it, trace coins through a mixer, pair the client's own tracker and read
which phones it heard, and pull a network cable with two sign-offs (or without, and hear about it). Every clue gadget gives one clue, and the clues only make sense together.

## 7. SC6 — "Referral" (`showcase_deduction_channels`): reporting channels and an authorised awareness simulation

**Build: ready** (rev 4: SR4-5 and SR4-10 applied; the RoE, the slot, the console and lesson (2) measure the
visit to the pack page, and the wording below is the text the case sheet copies).

**Framing:** SAFETYNET, next-step nouns (as SC5). `verdictNoun` `{ "guilty": "Refer for interview", "clear":
"No further action" }`. No combat, no marked clues, `scoring: "completion"`, success-screen ending. Rev 2
rewrites the phishing beat (SR2-1, SR2-2, SR2-10) and moves the port maps (E12) to SC5 so the critical path
fits (§0.5).

**Premise.** A month after the access review, a second Brightwater design file has leaked from the design
office. HR's insider-risk lead, Dr Priya Hale-Okoro (placeholder, `sc6_hr`, not a suspect), asks SAFETYNET to
help. Separately, the design team's **quarterly phishing-awareness simulation** is due this week: it is in
Brightwater's staff policy and calendar, the same test email goes to the whole team list, nobody is singled
out, and everyone is told the same day. This quarter HR asks the player to run it under signed rules of
engagement that state, **up front and before anything is sent, both of its purposes** (rev 3, SR3-2): the
quarterly awareness test, and a **device-enrolment check** whose one result (for each visit to the brand-pack
page, the device type and whether it is enrolled; no visit times, no content) the leak inquiry may read. The
email has no link (rev 3, SR3-1): it names the page in plain text, and Brightwater's intranet already logs each
visit's device and enrolment, so the measurement is the **visit the email asks for** (rev 4, SR4-5). Brightwater's staff IT policy
says awareness-test device results may be used for asset checks, and the RoE is signed by HR and by the
client's data protection officer. HaX says it plainly on the first call: "We're running their awareness
test, by their rules. It isn't a trap for anyone. A click is never a disciplinary finding. The log tells us
which phones aren't enrolled. That's all we take from it."

**The RoE text (settled, rev 3; the case sheet copies it word for word, open point 7).** Dr Hale-Okoro's
"Rules of engagement" topic shows it as one document, before the stop-rule question:

> **Rules of engagement: design team phishing-awareness simulation, quarter 4.**
> *Purposes.* (1) The quarterly awareness test in the staff IT policy. (2) A device-enrolment check: for each
> visit to the brand-pack page this week, the device type and whether it is enrolled in Brightwater device
> management. The leak inquiry may read that result and nothing else. No visit times, no message content. A
> click is never a disciplinary finding.
> *Scope.* One email to the design-team work list, design-team@brightwater.example. Personal addresses are
> out of scope. No link to a sign-in page; no passwords or typed input are collected.
> *Stop rule.* If you find a real compromise, or someone in distress, stop and call the insider-risk lead.
> *Afterwards.* The tester posts the "This was a test" note to everyone on the list the same day, as soon as
> the results are in.
> *Signed.* Dr Priya Hale-Okoro, insider-risk lead (HR). Tomasz Wren, data protection officer (placeholder).
> *Accepted by.* The tester.

**How the simulation follows the SE authoring rules (rev 2, SR2-2; rev 3, SR3-1, SR3-2, SR3-9).** Each rule below is the SE lab's own, and
the case sheet copies its wording:

| SE rule | Where it is written | How SC6 follows it |
|---|---|---|
| **The RoE gate** before any sending, first, not skippable | `designs/10_lab_social_engineering.md:111-128` (stage 0), `:666-674`; `README.md:349-350` | Dr Hale-Okoro's "Rules of engagement" topic shows the RoE text above (both purposes and both signatories, SR3-2), then asks the stop-rule question ("You find a real compromise, or someone in distress. What do you do?"; one right answer, stop and call her; a reason for each wrong one, and a wrong answer is explained and asked again, so no dead end). The right answer sets `sc6_roe_signed`, and she states the law line once: "The same email without this signature would be an offence (the Computer Misuse Act 1990 in the UK, and equivalent laws elsewhere)." |
| **The scope gate on the mail client itself** | `minigames/mail-client/mail-data.js:58-70` (`revealedBy`) | the only contact, the design-team list, has `revealedBy: "sc6_roe_signed"`, so nothing can be addressed before signing, whatever door is open. The HR office keys are on a line conditioned `{sc6_roe_signed: ...}` (SR2-12) |
| **Work addresses only** | `10_lab_social_engineering.md:117-118` (personal addresses out of scope), the `engagement.roe` fragment `:851-855` | the one contact is the team's work list `design-team@brightwater.example`; the RoE lists personal addresses as out of scope; the mail config holds no personal address to pick |
| **No credential capture** | `README.md:217-221` (rule T); `mail-bridge.js:422-439`: a landed send whose built landing page meets its threshold **always** writes a `credential` capture record, with or without a `capture` block | rev 3 (SR3-1): **no link kit and no landing page**. The composer offers a link only as a `link` payload kit with a built `landingPageId` (`mail-composer.js:666-690`), so the lure has no link at all. The target has no `expectedLink`, so `linkCredible` is not judged (`phish-rules.js:207-212`), and the lure lands on sender, pretext and slot. The template body names the training page in plain text ("The pack and this quarter's awareness tips are on the intranet, Brand > Packs."). The RoE says "no passwords or typed input are collected"; the bridge asserts no capture record and no landing-page record |
| **Invented `.example` brands, generic look** | `README.md:209-215` (rule S), lint `phishTargets[].expectedLink.realDomain` | Brightwater Optics is invented; every host is `brightwater.example` or `brightwater-sim.example`; no real brand, logo or look |
| **No distress pretexts** | `10_lab_social_engineering.md:668-674` | the pretexts come from the authored template library only: "the new brand asset pack is ready" and "your desk-booking pass renews"; no illness, bereavement or urgency-to-harm option exists |
| **Retries are rehearsal** | `README.md:187-188` (rule R) | free, unlimited retries with the hint ladder, so the lure always lands in the end and the case never stalls on it |
| **The stage-0 scope-card sort** | `10_lab_social_engineering.md:115-128` (stage 0 has two steps: the scope-card sort, then the stop-rule question) | rev 3 (SR3-9): **a budget cut, said so.** SC6 keeps only the stop-rule question; the scope the sort would teach is enforced by the data: the only address is the work list, `revealedBy` hides it until signing, and the mail config holds no other address |
| **Purpose limitation** | **SC6's own rule** (not an SE doc; SR3-2) | the RoE names both purposes and both signatories before anything is sent; the inquiry reads only device type and enrolment; lesson (1) says "Data collected for one purpose is used for another only when the paperwork says so" |
| **Everyone told afterwards** | **SC6's own rule** (rev 3, SR3-9: from review round 2 and plan SR1-11, not an SE doc) | rev 4 (SR4-10): **the player sends it.** The team noticeboard screen in the design office, shown once `sc6_pack_visited` is true, posts the "This was a test" note in one click; all four staff react in their own voices; a `debrief.notes` line says the whole team was told the same day, and a second line, keyed on `!globalVars.sc6_test_note_sent` at the close, says the RoE's "same day" was missed |

**Cast (4 suspects, 1 helper NPC, 1 handler).**

| Id | Name | Role | Truth |
|---|---|---|---|
| `sc6_designer` | Callum Reyes | Senior designer | **guilty** (profile "Leak") |
| `sc6_intern` | Joss Amari | Design intern | clear (an unmanaged phone) |
| `sc6_lead` | Fern Whitlock | Design lead | clear (sends designs out: to the client, legitimately) |
| `sc6_admin` | Ollie Baird | Office administrator | clear |
| `sc6_hr` | Dr Hale-Okoro | Insider-risk lead (signs the RoE) | — |
| HaX | HaX | Handler (phone) | — |

**Mechanics row.** Suspects: no influence block, two topics each (guarded, warm), no own topic grants; each
has one line about their own week that grants nothing. None of them is a mail target: the simulation's one
target is the team list (data-only, no `character`). Dr Hale-Okoro: no influence block, two topics ("Rules of
engagement", ending in the stop-rule question and the signature; "The inquiry").

**Rooms (4):** lobby (start: Dr Hale-Okoro), design office (open: the four staff, the team noticeboard
screen), HR office (the office keys: the mail-simulation PC, the simulation console, the concern-form terminal,
the review-form PC, the contract pinboard, the outbox and its status screen), IT room (the same key ring: the
mail gateway console).

**Case.**

| Slot | Clues (count) | Truth |
|---|---|---|
| `device` "Uses a phone outside device management" (rev 4, SR4-5; SC6 R1 F2: an asset fact, never the visit) | `unmanaged` (2), `managed` (2) | Reyes, Amari unmanaged |
| `sent` "Sent design files outside" | `sent_out` (2), `not_sent` (2) | Reyes, Whitlock |

Profile **Leak** `{ "all": [ {"has":"unmanaged"}, {"has":"sent_out"} ] }`.

**Clue sources.**

| Source | Where | Grants |
|---|---|---|
| **The awareness simulation (SR2-1)**: the mail client on the HR office PC; **one data-only target**, `sc6_lure_team` (the design-team list), composed **once**. From is forced to the simulation sender `Brand Studio <brand-studio@brightwater-sim.example>`; greeting and ask have one template each, so they default (`mail-composer.js:443-450`); the player chooses the pretext (two library templates) and fills its one slot from a list; there is **no link** (rev 3, SR3-1, the rule table). Judged by `phish-rules.js` `evaluateMessage`; `emailReplyDelay: 5` (`mail-scheduler.js:599-606`). A landed lure returns `outcome.setGlobal` `sc6_pack_visited` (`phish-rules.js:666-688`). Its `replies.landed` is one neutral, in-voice line from the list ("Auto-reply: delivered to 4 members of design-team."), never a member's own word (SR2-10, SO-S12) | HR office (route room) | **one** trigger `on: global_variable_changed:sc6_pack_visited` grants all four `device` cells in **one** `grant_facts` batch (one toast); routes `via: "trigger"`, `room: "sc6_hr_office"`. Parity holds by construction: one config, one event, four rows (P-a) |
| The **simulation console** (`command_board`, optional, next to the mail PC; rev 4, SR4-5 and SR4-10: it **fills in live**). `commandBoard.statusRows` (fixture D's shape, `test_social_deduction_d/scenario.json.erb:1197-1225`; the board re-renders on every global change, `command-board-minigame.js:159-161`): one row per member in surname order (Amari, Baird, Reyes, Whitlock, so the order says nothing of guilt, P-i), each `default` `{ "state": "WAITING", "label": "No visit yet" }` and one state on `globalVars.sc6_console_row_<n>`: "Personal phone, not enrolled" (Amari), "Managed desktop, enrolled" (Baird), "Personal phone, not enrolled" (Reyes), "Managed laptop, enrolled" (Whitlock); a fifth row "Result" on `sc6_console_row_4`: "4 of 4 opened the pack on the intranet. Device and enrolment per visit only: no visit times kept, no passwords asked for or stored." Four `timers[]` entries, `startOnGlobal: "sc6_pack_visited"`, `delayMs` 1000, 2000, 3000 and 4000, each `set_global sc6_console_row_<n> true`, so a player who turns to the console when the "delivered" reply lands sees the rows arrive one a second. HaX on `sc6_pack_visited`: "Results are coming in on the console. When you've seen them, tell the team: their noticeboard screen's in the design office." | HR office | nothing (the cells come from the global; this is where the player watches them land) |
| The **team noticeboard screen** (rev 4, SR4-10) in the design office: `revealOnGlobal: "sc6_pack_visited"` (`core/rooms.js:3093`), a plain object whose `triggerOnInteract` (which runs and returns, so it shows no `observations`, `interactions.js:1198-1205`) is `[ { "type": "set_global", "key": "sc6_test_note_sent", "value": true }, { "type": "hint", "title": "Posted to design-team", "message": "This week's brand-pack email was our quarterly phishing-awareness test. Nobody is in trouble, and nothing you typed was collected. The real pack is on the intranet as usual." } ]` (no grant, no `contents`, no minigame: DL25 and DL26 quiet). Each of the four staff has one `eventMappings` entry on `global_variable_changed:sc6_test_note_sent` (`onceOnly`, a `bark`, `barkDelay` 1500, 3000, 4500 and 6000 in surname order; fixture D's shape, `test_social_deduction_d/scenario.json.erb:698-720`): Amari, relieved, "Oh thank goodness. I thought I'd broken something."; Baird, sheepish, "I opened it twice, if that counts."; Reyes, amused, "Got me. Nice-looking pack, though."; Whitlock, annoyed, "A test? In deadline week? Fine. Fair." All four react, so P-a and P-e hold; the moods are spread with no guilt pattern (P-g); no bark grants or sets anything | design office | nothing |
| The mail gateway's outbound log (`triggerOnInteract`, batch) | IT room | `sent_out` Reyes and Whitlock; `not_sent` Amari and Baird |
| Whitlock's client contract on the HR office pinboard (a record, optional) | HR office | `sent_out` Whitlock with its reason (the client): the twin record (P-f) |

The rev 1 IT asset register is dropped (SR2-1): with free retries the lure always lands, and a second
device route in the same room made the phishing optional (rev 1 open point 3, now closed).

**DL8 table.** Opening rooms: lobby, design office (HR office and IT room: the key ring is on a line
conditioned `{sc6_roe_signed: ...}`, so neither is free).

| Held at the opening | Result |
|---|---|
| none (the design office holds people and the noticeboard screen, no routes) | **0 decided, 4 open, 0 guilty: pass.** |

One-place check: + HR office (the visit batch, the contract) gives every `device` cell and Whitlock's
`sent_out`: Baird and Whitlock (managed) clear; Reyes and Amari open (`sent_out` 1 left, `not_sent` 2, three
unknowns: no pigeonhole). + IT room (gateway) clears Amari and Baird (not sent); Reyes and Whitlock open (no
`device` held). No place decides everyone. No warning.

**Verdict channels (each owns distinct work, SR1-8).**

| Channel | Hook | How |
|---|---|---|
| **Raise a concern** on the HR terminal (`concern-form`, prefix `sc6_concern_`) | **E3** | **facts only** (SR1-9). The chips are a **fixed list of four true facts** from the case, no red herrings and no conclusion chips (SR2-11: the model has no per-chip held gate, `concern-form-model.js:1-21`): "Callum's account sent design files to an outside address", "Fern's files went to the client under contract", "Callum's and Joss's phones are not enrolled" (rev 3, SR3-2: an asset fact, not a visit), "Ollie's account sent nothing outside". The form's own feedback ("leave conclusions out", `:67-69`) agrees with the lesson. The picked globals (`sc6_concern_picked_<chipId>`) drive HaX's reply ("You sent HR the facts. The referral is theirs to make, with you.") and one `debrief.notes` line on the count of facts reported; **no verdict** |
| **HaX's referral list** | S21 multiple names in one report | HaX's reply to the concern opens the thread "Send HR your referrals": one `#verdict:report:<s>` per picked name, then "That's everyone" with "Not yet". Each choice is shown only while `deduction_verdict_<s>` is empty (an ink condition; the server writes it at the call, `deduction_case.rb:644`), so a member is offered once |
| **The access review form** on the HR PC (`coverage-decision-form`, `headerOrg: "Brightwater Optics"`, `submittedVar: "sc6_review_form"`) | **E11** | the clear channel: one section per member, `id` the suspect id, `title` "<Name>, <role>", `description` "Your call on <Name> for HR's review." Options (rev 3, SR3-7, settled): `{ "value": "nfa", "label": "No further action", "sublabel": "Recorded when you submit. It cannot be changed." }` and `{ "value": "referred", "label": "Referred (keep the referral)", "sublabel": "For anyone you referred to HR, or are not sure about yet." }`. The submit stays disabled until all four sections are answered (`coverage-decision-form-minigame.js:199-209`). Four `{ setVariable: "sc6_nfa_<s>", fromSection: "<s>", equalsValue: "nfa" }` writes (the form compares the option's `value`, not its label, `:222-229`) (`coverage-decision-form-minigame.js:31-34`, `:222-229`) and **four** triggers (SR2-8), one per `global_variable_changed:sc6_nfa_<s>` with `condition` `globalVars.sc6_nfa_<s>`, each running `{ "type": "verdict", "suspect": "<s>", "kind": "trust", "value": "clear" }`. **The submit opens the close (rev 4, SR4-10).** A fifth completion action, last in the list, `{ "setVariable": "sc6_review_done", "value": true }`: the form writes `submittedVar` first and then its actions in order (`:212-229`), so this one lands after the four `sc6_nfa_<s>` writes. Trigger `t_sc6_review_done` on it (`once`, `condition: "!globalVars.deduction_closed"`) runs a warned `confirm_action` with its **own text** (SR5-4; `apply-actions.js:634-655`): "Send the review to HR? Anyone you marked 'Referred' but did not refer to HaX is recorded as no further action." (the player is looking at the form, not the status screen), `confirmLabel` "Send to HR", `cancelLabel` "Not yet", `onConfirm: [ { "type": "verdict_close" } ]`). "Not yet" leaves the case open; the outbox (below) is then the way to send it, so it stays in the room as the optional fallback. The bridge waits for the four `trust` answers before it confirms. **Warnings before a clear (rev 3, SR3-8, P-l):** every "No further action" option carries its sublabel, so the
warning is in front of each of the four choices, the fourth included; HaX says once, when the RoE is signed and
before the player can reach the HR office, "On the review form, 'No further action' clears them for good. Only
mark it when you're sure."; and HaX's "That's everyone" with **no** referral made asks first: "You're
referring no one. The review form clears whoever you mark. Sure?" / "Not yet". (There is no cap: a player who
clears all four has been warned three times, and job 3b covers it.) Members you have referred keep that call; "No further action" for a referred member is refused by the server (`'verdict already given'`, `deduction_case.rb:617`), with no toast. **Reopen** shows answers read-only and runs nothing |
| **Send to HR** outbox (`confirm_action`; rev 4: optional, the fallback after a "Not yet" on the review form's confirm) with its **status screen** (`command_board` `statusRows`, one per member, on `globalVars.deduction_verdict_<s>`: "Referred", "No further action", else **"No call yet"** in amber) | — | SR2-8: a member marked "Referred" on the form who was never referred has no verdict, and the close stores that as `clear` / `none` (`deduction_case.rb:402`); the screen shows it as "No call yet". The outbox's confirm keeps its own text, so `gameConfirmOpen(text)` (`apply-actions.js:643`) never sees the two dialogs as one: "Send the review to HR? Anyone the screen shows as 'No call yet' is recorded as no further action." / "Not yet" → `verdict_close` |

`verdicts`: `allowed: ["report","trust"]`, `when: "anytime"`, `reveal: "end"`. `closeHint` and `closeRoute`
point at the outbox. Rigidity `light` (no outcome list changes play), disclosure `brief`, `briefText` "Anyone
you refer will be interviewed. Anyone you don't is cleared." Nudge **on**. Finish concludes in the ordinary way.

**Critical path (rev 4 count, §0.5; SC6 R1 F4): 25**, 26 with the live console (optional, but where most players will
watch the rows land), or one fewer when the composer auto-selects the only visible contact
(`mail-composer.js:425-430`). Rev 4 (SR4-10) adds the note (one step) and merges the outbox into the review
form's submit (one step saved).
1. Dr Hale-Okoro, "Rules of engagement" (reads the RoE: both purposes, both signatories).
2. The stop-rule answer: the RoE is signed (`sc6_roe_signed`) and she hands over the office keys.
3. The HR office door.
4. The mail client.
5. To: the design-team list (shown only now).
6. Pretext: the brand-pack template.
7. Its one slot (the project name, from a list).
8. Send (about 5 s later: the "released and delivered" reply; a weak draft is held for HR and never reaches the team (SC6 R1 F1); one toast, four `device` cells; the console starts filling in).
9. The design office's noticeboard screen: post the "This was a test" note (the four reactions follow).
10. The IT room door (the same keys).
11. The gateway log.
12. to 15. The concern form: open, two facts, submit.
16. to 18. HaX's reply: "Go through the names.", "Refer Callum Reyes", then "That's everyone".
19. to 24. The review form: open, four sections, submit.
25. Its warned confirm: "Send to HR".

Optional: the simulation console (watch the four rows land), the contract, the status screen, the outbox (only
after a "Not yet"), the members' topics.

**The "aha".** The whole team opens the brand-pack page, and the console fills in one row a second: the intern
opened it on a personal phone too, so a visit alone says nothing. The player posts the "This was a test" note
and hears four people take it four ways. Then the gateway log shows two people sending files out, and the lead's
contract explains hers. Only Reyes has both. The player refers one person on two facts, sends HR the facts and
not a verdict, and clears the other three on the review form.

**What it teaches.** (1) A phishing simulation is the organisation's own sanctioned test: signed rules of
engagement, work addresses only, no passwords collected, everyone told the same day, and **a click is never a
disciplinary finding**. The same email without that paperwork is an offence. Data collected for one purpose is
used for another only when the paperwork says so. (2) A visit shows which device, not intent: everyone opened
it (rev 4, SR4-5). (3) Report facts; the referral is the next step, made by the people whose job it is. (4)
Clearing someone is a call too, and it deserves a record.

**Parity (re-checked, rev 4).** P-a, P-b, P-g per the mechanics row; the simulation is one target, one config,
one event and one four-row batch, so it cannot treat members differently; the console's rows are in surname
order and all four arrive the same way; all four staff react to the note, one bark each, none granting (P-a,
P-e); the moods are spread with no guilt pattern (P-g); P-c no witness grants; P-d no member has a locked
container; P-e no favours; P-f the contract (clear) and the gateway log (both) verify the `sent` cells; P-h no
tamper; P-i cell ids by suspect and slot, the four review-form triggers identical in shape, the console row
globals by row number; P-j the referral list, the form's confirm trigger and the outbox read
`deduction_closed`; P-k none; P-l (rev 3) the brief warns the referral, every "No further action" option warns
before it is recorded, HaX warns the form once and asks again before a review with no referral, and the
confirm after the submit (and the outbox's) warns the close.

**Bridge-script outline** (`bridge-showcase-channels*.jsonl`):
1. `showcase-channels`: T10 bootstrap; DL8 table live (0 / 4 / 0); before signing, the mail client's To list
   is empty (`revealedBy`) and the HR door is locked; a wrong stop-rule answer is explained and asked again; the
   RoE text shows both purposes (purpose (2) names the **visit** to the brand-pack page) and both signatories
   before the question; the right answer sets `sc6_roe_signed` and gives the keys, and HaX's form warning plays;
   the composer offers **no link kit**; a weak lure (the desk-booking pretext) gets the first hint and sets
   nothing; the brand-pack lure lands → `sc6_pack_visited` after about 5 s, four `device` cells in one toast;
   **no capture record and no landing-page record** in the game state; open the console at once → the four
   rows go from "No visit yet" to their device rows one a second (`sc6_console_row_1` to `_4`), then the
   "Result" row; device and enrolment only, no visit times; the noticeboard screen is hidden before the
   send and shown after; post the note → `sc6_test_note_sent`, four barks in surname order, no fact or global
   from any bark; IT room gateway; concern form with two chips → two picked globals, HaX's reply, no verdict;
   refer Reyes → one `report`; review form (each "No further action" shows its sublabel) "No further action"
   for the other three → three `trust` verdicts through the four triggers (Reyes's "Referred" section sets
   nothing), then `sc6_review_done` and the warned confirm; "Not yet" → case still open; the status screen
   shows four calls; reopen the form → read-only, nothing runs; the outbox → the same confirm → close;
   next-step "Why" lines; the "everyone told" debrief note; success screen.
1b. `showcase-channels-quick` (rev 4): the same path but "Send to HR" at the review form's confirm → close
   straight away, no outbox step; the "same day" debrief note does not show (the note was posted).
2. `showcase-channels-overlap`: refer Reyes, then answer "No further action" for him on the form → server
   refusal asserted, no toast, the debrief keeps the referral.
3. `showcase-channels-uncalled`: mark Baird "Referred" on the form without referring him → the status screen
   shows "No call yet" for Baird; the confirm text; close → Baird stored as no further action; the note was
   never posted → the "same day" debrief note shows.
3b. `showcase-channels-noreferral` (rev 3, SR3-8): "That's everyone" with no referral → HaX's "You're referring
   no one" question, "Not yet" returns; then confirm, mark all four "No further action" → four `trust`
   verdicts, Reyes `missed_guilty` at the close, the debrief's "Why" line for him.
4. T10 on bootstrap and reload (after the send: `sc6_pack_visited` and the console row globals persist, the
   mail job does not re-run, the barks do not replay); live routes `deduction/verdict`, `deduction/close`.

**What makes it fun.** Running a real organisation's awareness test by the book and watching the results tick
in on the console; posting the "it was a test" note and hearing the office take it (relief, a sheepish
confession, a grumble, a laugh); then the twist that the visit proves nothing; and a referral that feels
proportionate because you sent facts, not a verdict.

## 8. Settings at a glance

| | SC1 board | SC2 verdicts | SC3 favours | SC4 tamper | SC5 kit | SC6 channels |
|---|---|---|---|---|---|---|
| Framing | murder mystery | Eldritch Hacker | SAFETYNET | Eldritch Hacker | SAFETYNET, next-step nouns | SAFETYNET, next-step nouns |
| `verdictNoun` | Poisoner / Cleared | Cultist / Not a cultist | ENTROPY agent / Not an agent | Cultist / Not a cultist | Refer for interview / No further action | as SC5 |
| `guiltyCount` | 1 | — | — | — | — | — |
| Guilty / suspects | 1 / 4 | 2 / 4 | 1 / 4 | 2 / 4 | 2 / 4 | 1 / 4 |
| `allowed` | final | accuse, act, trust, ko | final | accuse, act | final | report, trust |
| `when` / `reveal` | final / end | anytime / now | final / end | anytime / end (+ `at: "verdict"`) | final / end | anytime / end |
| Rigidity / disclosure | strict / brief | costly / brief | light / **hidden** | costly / brief | light / brief | light / brief |
| Nudge | **summary** | on | **off** | off | on | on |
| `retry` | 1 | 0 | 0 | 0 | 0 | 0 |
| Attacks | off | **on** (KO) | off | off | off | off |
| Marked clues | — | yes, "cult sign" | — | — | — | — |
| Scoring | tasks, `scoreLine` | tasks, `scoreLine` | tasks | tasks | **completion** | **completion** |
| Ending | conclusion + credits, two music entries | Finish pattern (§0.4); win / loss, two music entries, credits conditions | conclusion + credits | conclusion + credits | success screen | success screen |
| Witness with influence | Mrs Ashdown | Mr Dunmore (lose-able) | — | Pip Arden (press, `reports`) | — | — |
| Handler | Inspector Dace | HaX | HaX | HaX | HaX | HaX |
| DL8 at opening (decided / open / guilty) | 1 / 3 / 0 | 0 / 4 / 0 | 1 / 3 / 0 | 0 / 4 / 0 | 0 / 4 / 0 | 0 / 4 / 0 |
| Critical-path interactions (§0.5) | 17 | 20 | 13 | 17 (24 with both recoveries) | 19 (23 with the asset tracker) | 24 (25 with the live console; one fewer if To is auto-selected) |
| Build readiness (rev 4) | ready | ready | ready | ready | ready | ready |
| Phishing | — | — | — | — | — | one authorised awareness lure (RoE gate naming both purposes and both signatories, `revealedBy`, no link, no landing page); measures the visit to the pack page; the player posts the "This was a test" note |
| Tamper beats that keep a guilty member open | — | — | — | bells 1 and 2, two tampers each (Hale) | the clean-up, two tampers (Cole) | — |
| Timed beats (`timers[]`, `cancelOnGlobal`) | Dace's call, the inspector's car | — | Lunt's van | bells 1 and 2 (`deduction_closed`), bell 3 (`sc4_last_bell`) | the clean-up (`deduction_closed`) | the console rows (`startOnGlobal`) |
| `mission.json` `endingCheck` | default (the letter task uses it) | **false** (SR4-8) | default | default | default | default |

Every showcase: `--strict-social --no-graph` clean (no DL8 error or warning), DL31 and
DL33 quiet, DL32 cell ids by suspect and slot, neutral conclusion header, credits `headerText` on every entry,
neutral `creditsOverlay.ticker`, a warned close, T10 checked by its bridge.

## 9. Coverage table

Every §9.5 row and every 10b hook, mapped to the showcase(s) whose **critical path or a named bridge job**
reaches it (rev 1: each claim checked against the engine lines in §0.3, §0.4 and the case's DL8 table; rev 2 re-checked
every row against the round 2 findings; rev 3 against round 3's; rev 4 against round 4's and the current lints). "All"
means all six. Only `final` KO stays with fixture D (SR1-26).

| §9.5 row | Showcase(s) |
|---|---|
| S16 schema, fact field, case-file mode | All |
| Clue from what a lock hides | SC1 (study, tablet, desk, cases), SC2 (cupboard, offices), SC3 (drawer, locker 5), SC4 (laptops), SC5 (drawers, stores) |
| S17 `has` with count elimination | SC1, SC2, SC3, SC4, SC5, SC6 |
| S17 pigeonhole step | SC1 (Thorne's place at nine, on the photo) (rev 2: SC4 dropped, its grants are direct, SR2-5) |
| S17 `not` | SC1 |
| S17 `markedAtLeast` | SC2 (Lamplighter) |
| S17 `any` | SC1 |
| More than one guilty | SC2, SC4, SC5 |
| S18 triggers: global change | SC2 (`deduction_closed` gate), SC4 (the read globals for the per-cell triggers; `backup_restore_initiated`, `backup_reinfected`; the bells' `_go` globals), SC5 (`onMatched`, `onView` on the critical path; `onOpen` and the port `severVar` in jobs 1 and 4), SC6 (`sc6_pack_visited`, concern picks, the four `sc6_nfa_<s>`, `sc6_review_done`) |
| S18 triggers: pickup (`where.itemId`) | SC1 (coffee slip, garden photo, will, briefcase, print), SC3 (parcel book, Lunt's scanner), SC5 (the asset tracker's log, job 3) |
| S18 triggers: fingerprint | SC4 (chalice) |
| S18 `fingerprint_collected` `identified: false` | SC4 (Pip's fallback) |
| S18 `card_cloned` / `card_emulated` | SC5 (E4 keys in `where`) |
| S18 `room_entered` | SC1 (`sc1_study_seen`), SC2 (`sc2_in_undercroft`) |
| A repeatable trigger (`once: false`) | SC2 (the non-blazing KO restore, job 3) |
| S18 `item_unlocked` with `where` | SC5 (per-drawer `itemId` + `method`) |
| S18 `npc_reported` with `where` | SC4 (Pip) |
| S18 `condition` | SC2 (rite bands and four seal values, enumerated in the strict grammar; foes; KO branches), SC4 (faded routes), SC5 (the Wi-Fi tab's two triggers on the fade globals, job 3), SC6 (`sc6_nfa_<s>`) |
| `triggerOnInteract` grant | SC1 (study panel), SC2 (CCTV), SC6 (gateway) |
| S19 `#grant_fact` | SC1, SC2, SC4 (witnesses) |
| S19 `#verdict:accuse` own story / named | own story: SC2, SC4; named: SC2 (HaX's "confront him now") |
| S19 `#verdict:act:<s>` from a handler's thread | SC2 (have the ring seized) |
| S19 `#verdict:report:<s>` | SC6 (HaX's referral list) |
| S19 `#verdict_close` | SC2 (going down), SC4 (down to the crypt) |
| S19 `#deduction_favour` | SC3 |
| S19 `#verdict:trust` / S20 `verdict` `value: "clear"` | SC2 (`#verdict:trust:<s>`, right and wrong vouches), SC6 (review form, `kind: "trust"`, `value: "clear"`) |
| S20 `verdict` action (any number) | SC4 (stall bells, `act`), SC6 (review form) |
| S20 `grant_facts` (one batch toast) | SC1 (photo, code log, will), SC3 (floor plan), SC5 (Wi-Fi tab), SC6 (the visit batch, gateway) |
| S20 `deduction_tamper` | SC2 (escalation), SC3 (backfire), SC4 (bells, press, report, accusations), SC5 (clean-up) |
| Two tampers on one beat, each list led by its target, so count elimination cannot refill the fade (rev 3) | SC4 (bells 1 and 2: Hale open until the recovery, jobs 2 and 2b), SC5 (the clean-up: Cole open until the asset tracker, job 3) |
| A fade that does not depend on play order (rev 3) | SC4 (job 2b: Pip and the chalice after bell 2, the same four cells fade) |
| Route `closedBy` on a fade global; faded witness line (rev 3) | SC4 (the chalice, Pip's two topics, Vale's letter, the minutes, the ledger; Pip's faded variant in job 5), SC5 (Cole's and Dane's device routes, job 3), SC3 (the parcel book's three listed cells, job 2) |
| One trigger per cell for a fadable batch, so unfaded cells still land (rev 4, SR4-3) | SC4 (the minutes after bell 1 still give Crane and Oakes, job 2), SC3 (the parcel book after the backfire, job 2) |
| A recovery on any restore; a second tamper when the restore is seen (rev 4, SR4-2) | SC4 (`t_sc4_backup`, `t_sc4_reinfected`, job 3 and its variants) |
| backup-recovery `keySlots` / `needs` and authored outcome text | SC4 (the offsite stick from the vestry safe; the network share's outcome, job 3) |
| A tamper timer cancelled at the close, and a beat that fires once however it is started (rev 4, SR4-7) | SC4 (bell 3: rope or timer, job 3d; bells 1 and 2 after the close, job 2), SC5 (the clean-up after an early final call, job 3) |
| A timer started by a global (`startOnGlobal`) | SC6 (the live console rows, job 1) |
| A BLE lock paired with a PIN, the clue behind it (rev 4, SR4-4) | SC5 (the clean-room asset tracker, job 3) |
| NPC `eventMappings` barks on a global, granting nothing | SC6 (the four reactions to the note, job 1) |
| `confirm_action` run from a trigger | SC6 (the review form's submit opens the warned close, jobs 1 and 1b) |
| `endingCheck: false` with a KO ending | SC2 (job 2) |
| S20 `deduction_tamper` `emptyText` | SC4 (beat the bells; a late accusation, job 1), SC5 (the tab viewed first, job 3) |
| S20 `verdict_close` in `confirm_action` | SC6 (the review form's confirm, job 1b; the outbox, job 1) |
| S20 `remove_item` | SC3 |
| S21 multiple names in one report | SC6 (HaX's referral list) |
| S20 `fail_mission` | SC1 (declined retry), SC2 (blazing KO) |
| S20 `reveal_hostiles` | SC2 (acolytes, the lamplighter role) |
| S20 `lose_ally` | SC2 (the curator at one wrong call) |
| S20 `set_global` with `cost: true` | SC2 (`onMissedGuilty` `{ "type": "set_global", "key": "sc2_inside_help", … }`, a stakes list DL9 reads; the lantern's "Cut the cord" gate reads it; job 3). Rev 2: a top-level trigger cannot carry `cost` (DL16, `triggers.rb:140-144`), so SC6's is gone |
| Favour `reward` | SC3 (route, intel, item, for guilty and clear alike) |
| S5 outcome globals read by a gate after the case | SC2 (counts → rite, foes, lantern seals) |
| Server-earned cell route (`revealsFacts` on an item) | SC2 (cloakroom tickets on a KO) |
| Press a wary witness | SC4 (Pip) |
| `guiltyCount` | SC1 |
| DL31 and DL33 quiet | All |
| S21 KO verdict anytime | SC2 (`final` KO: fixture D) |
| S21 first-punch warning, KO reconcile on load | SC2 |
| S21 reveal now / end | now: SC2; end: SC1, SC3, SC4, SC5, SC6 |
| S21 `at` override | SC4 (`at: "verdict"` on the accusation tamper, both outcome lists) |
| S21 per-suspect stakes, escalation | SC2 |
| Forced warned close from escalation, with a path to the ending | SC2 (`wrongCount: 2`, job 2) |
| S21 favour with errand and backfire | SC3 |
| S21 nudge on / off | per-card on: SC2, SC5, SC6; summary: SC1; off: SC3, SC4 |
| S21 `closeHint` | SC2, SC4, SC6 |
| `closeRoute` footer | SC1, SC2, SC4, SC6 |
| `markedLabel` | SC2 |
| Mission framing through `strings` | SC1, SC2, SC4 |
| A one-way release | SC3 (Lunt) |
| `debrief.notes` | SC2 (outcome kinds), SC3 (release), SC5 (forced entry, stores by clone, a port cut without sign-off), SC6 (facts reported, the team told) |
| A `reports` band | SC4 (pushing Pip to −60) |
| A favour gated on a clue the player works for | SC3 (`unlockFact` from the floor plan) |
| Nudge how line (card / count) | SC2, SC5 and SC6 (per-card nudge; SC1 is now the summary line) |
| Warned close | All |
| S21 `solvedTask` completed / skipped | SC1, SC2, SC3, SC4 (right and wrong jobs) |
| S21 `retry` | SC1 |
| `reveal_hostiles` on a foe whose room has not loaded | SC2 (Undercroft) |
| Debrief "Why" lines on right calls | All |
| A loss in honest credits (two music entries) | SC1, SC2 |
| Stops brought forward by the player | SC4 (ring the bell), SC1 (phone the inspector) |
| DL8 counting a door the start keycard opens | SC5 (the office) |
| DL8 X11: a locked device is closed | SC1 (tablet), SC4 (laptops) |
| Finish that does not conclude the mission (§0.4) | SC2 |
| S22 board marks, profile picker, reasons | All (SC1 leads) |
| S22 final call (`requiresAll`, `requireGlobal`) | SC1 (both), SC3, SC5 (`requiresAll`) |
| S22 debrief: already held, settling clue with place, Not named, favours, destroyed evidence | SC1 (held, settling, Not named), SC3 (favours), SC4 (destroyed) |
| Stakes disclosed / hidden | disclosed: SC1, SC2, SC4, SC5, SC6; hidden: SC3 |
| Rigidity | strict SC1; costly SC2, SC4; light SC3, SC5, SC6 |
| Witness with influence cost and thresholds | SC1, SC2, SC4 |
| No-combat held item (`#give_item`) | SC3 (Halloway's guest card) |
| Physical puzzles as sources | SC5 leads (RFID, lockpick, BLE pairing, door log); SC4 (shredder, PIN safe, backup) |
| A play row in the door log from the player's own emulated swipe | SC5 (job 1: absent before, present after) |
| Ops-log anomaly flag on an authored seed row | SC5 (the cleaner's row) |
| An `osint` route as a second route (P1) | SC3 (public forum, admin console), SC2 (Society forum) |
| **Phishing a suspect** (SO-S20) | SC6: the design team's authorised awareness simulation (it measures the visit to the pack page, rev 4), one data-only team-list target under the SE rules (RoE gate naming both purposes and both signatories, work address, no link and no landing page so no capture, `.example`, `revealedBy`), `outcome.setGlobal`, one trigger batch |
| A lure with no link that lands on sender, pretext and slot (no `expectedLink`) | SC6 (job 1) |
| Mail contact gated by `revealedBy` (the scope gate) | SC6 (job 1: no contact before signing) |
| A minigame's own global as a trigger route | SC5 (`onView`, `onOpen`, `onMatched`), SC6 (lure `outcome.setGlobal` `sc6_pack_visited`) |
| A case display outside the board (`command_board`, P11) | SC4 (Pip's vigil log; alarm-panel lamps), SC6 (the simulation console, filling in live; the outbox status screen, job 3) |
| The pass slot deciding someone | SC1 (Lark, by the slip) |
| Unique-item choice | SC2 (the sigil ring) |
| SAFETYNET framing, no marked clues, no combat, success-screen ending | SC5, SC6 |
| Scoring `completion` / `tasks` (`scoreLine`) | completion: SC5, SC6; tasks + `scoreLine`: SC1, SC2 |
| Neutral conclusion header, credits `headerText`, neutral ticker | All |
| Credits conditions (ending flags) | SC2 |
| S23 lints | All (`--strict-social --no-graph`) |
| S24 board from `#trigger_minigame`; debrief through the registry | SC1 (Dace's call) |
| S25 authoring notes, DL25, `shredder` schema entry | SC1 (study panel; the tablet's photo in `contents`, rev 4), SC4 (shredder bin) |
| DL20b (case file mode in `minigameData`), DL26, DL34 to DL36 quiet (rev 4, §0.6) | All; SC2 is the DL35 and DL36 case (the Undercroft from `onClose`; the ring choices under `not deduction_closed`) |
| DL26 to DL29 | All quiet; SC5's port sign-offs never set from `deduction_decidable_*` (DL29) |
| DL30 | All quiet (every cell's routes declared, trigger routes with a `room`) |
| DL32 | All |
| T10 no hidden truth | All |
| Server routes live (`deduction/verdict`, `deduction/close`, `deduction/favour`) | SC2, SC6 (verdict, close), SC3 (favour) |
| Phase 10b (E3 to E13) | SC5 (E4, E5, E7, E10, E12, E13), SC6 (E3, E11), SC4 (E6) |
| S21 Finish under the engine's ending warning | SC1 (the optional letter task) |

| 10b hook | Showcase | What uses it |
|---|---|---|
| **E3** concern-form picked globals | SC6 | a fixed list of four true fact chips; picked globals drive HaX's reply and a debrief note |
| **E4** RFID ids in payloads | SC5 | `card_cloned` `where: { cardOwner }`; `card_emulated` `where: { cardId, targetId, success }` |
| **E5** unlock `method` | SC5 | `item_unlocked` `where: { itemId, method: "lockpick" }`, one per drawer |
| **E6** esd-pushbutton `activatedVar` | SC4 | four stall bells; reopen shows pressed, no authored `set_global` |
| **E7** log-filter record `onOpen` | SC5 | per-account network-log lookups, one cell each |
| **E7** forensic tab `onView`, `showIf` via global-condition | SC5 | the Wi-Fi tab grant; the negated `showIf` purge block; a bare-name `showIf` kept |
| **E8** log-filter columns | none (**skipped**, not built) | backlog |
| **E10** mixer `onMatched` | SC5 | one cell per correct link |
| **E11** coverage form `submittedVar`, `headerOrg` | SC6 | the review form (clear channel), options `nfa` / `referred`, four `fromSection` / `equalsValue: "nfa"` writes and four triggers; reopen read-only |
| **E12** nsm through `writeGlobal` | SC5 (moved from SC6, rev 2) | four port maps in the comms closet, optional; HaX's chat sees the sever live; the client's two sign-offs and `resultVar`; restore by HaX's ink (job 4) |
| **E13** nsm confirm text (rev 3, §10.1; all three keys landed: `2e5d1b4b4`, `7f26edcda`) | SC5 | `confirmText`, `consequencesLabel` and `rulesIntro` on the four port maps (job 4); sis01 keeps the defaults; the rule is `"curved"` so its arc opens it (SR4-1) |
| Orchestrator item: `trust` verdict | SC2, SC6 | the README gets SC2's vouch as its example |
| Orchestrator item: next-step nouns | SC5, SC6 | the README gets SC5's nouns and SC6's "facts, not verdicts" as its example |

No row is empty, and no row names a step its showcase cannot reach.

## 10. Build order and parallel work

**Per showcase, five steps.** Step 1 is the only one that needs the design pen; steps 2 and 3 run in parallel
on the frozen case sheet.

1. **Case sheet** (Opus; `planning_notes/.../deduction/showcase/SC<n>_CASE_SHEET.md`): every id, each fact's
   text and route list (with each route's `room`), the truth, the DL8 table with the evaluator's numbers,
   the walkthrough with its interaction count (§0.5), the VAR list each ink story declares, every tag, every
   trigger and its `where`, and the parity checklist filled in. The **contract** between data and ink.
2. **Data agent** (Sonnet): `scenario.json.erb`, `mission.json`; runs the validator with
   **`--strict-social --no-graph`** (SR1-12; never a graph run: it rewrites every tracked `dungeon_graph.*`)
   and door alignment. At most one graph for the showcase's own directory, made by the orchestrator after W5.
3. **Ink agent** (Sonnet; Opus does the voice pass): `ink/*.ink` and compiled JSON; dialoguelint, inkcheck,
   loopcheck; the blind tone and mechanics read (P-a to P-g) with numbers recorded.
4. **Bridge agent** (Sonnet): `tools/playtest/se/bridge-showcase-<topic>*.jsonl` and the job lines for
   `run-suite.sh` (shared file: through its owner, §10.3, as exact text in the report).
5. **Playtest** (Haiku 5.5; a stuck claim re-run on Sonnet), then a review round (opus55) and fixes.

**Order across showcases.**

| Wave | Work | Why |
|---|---|---|
| W1 | **SC1** end to end | the simplest; proves the directory, the `testing` collection row, the run-suite wiring and the T10 step the others copy |
| W2 | Case sheets for **SC2 to SC6** (one Opus agent each, in parallel) | design only; no shared files |
| W3 | Data ∥ ink for SC2 to SC6: ten agents, each owning only its own directory | the case sheets are the contract |
| W4 | Bridges for SC2 to SC6 in parallel; one agent collects the `run-suite.sh` job lines for the owner | `run-suite.sh` is the one shared file |
| W5 | Bridges and Haiku playtests run **one after another** on the worktree's one keyless server, port 3043, each job in its own game from `swap-scenario-game.rb` (SR1-29); then reviews, fixes | one port per worktree (build brief) |
| W6 | Docs: the README "Deduction cases" gets the `trust` (SC2) and next-step-noun (SC5, SC6) worked examples; §9.5 gains a "Showcases" column (plan owner); `docs/IDEAS_BACKLOG.md` keeps E8 | owners: the orchestrator (README), the plan owner (§9.5) |

SC2 depends on the hidden-foe reveal (§5.7) and the KO reconcile already shipped; SC5 and SC6 depend on the
10b packets E3 to E12 (all landed) and SC6 on the SE mail engine (landed). P10b-E13 has landed in full (rev 4,
SR4-6: `2e5d1b4b4` and `7f26edcda`), so SC5's data agent does not wait.

### 10.1 Showcase engine packets (rev 3; rev 4: E13 landed, no packet outstanding)

One small engine packet the showcases need, in the shape of the plan's §10.4 E-rows (the plan's own table
stays the authority for E3 to E12; this row is the showcase's). Re-run as §10.4 defines it.

| Id | Scope | Owns | Inputs and interfaces | Model | After | Proof (gate) |
|---|---|---|---|---|---|---|
| **P10b-E13** nsm confirm text | Optional keys for the network-segmentation-map's fixed hospital wording, each defaulting to today's text, so a non-hospital scenario can say what it cuts. (a) `confirmText`, the confirm modal's first line (default "This will disconnect all clinical zone systems from the enterprise network.", `network-segmentation-map-minigame.js:174-176`): **landed** in `2e5d1b4b4` with `test/js/nsm-confirm-text.test.mjs` and its `scripts/minigame-data-schemas.json` entry. (b) **Landed in `7f26edcda`** (rev 4, SR4-6): `consequencesLabel`, the modal's section heading (default "CLINICAL CONSEQUENCES:", `:180`), and `rulesIntro`, the panel's first sentence before a rule is opened (default the current "<n> legacy exception rule(s) currently bridge enterprise and clinical zones." with its count, `:390-397`). Escaped like `confirmText`. About 15 lines in all. Backward compatible: no existing scenario sets the keys | `minigames/network-segmentation-map/network-segmentation-map-minigame.js` (`_buildModalBodyHTML` and the intro block of `_updateConsequencePanel` only); the two schema entries in `scripts/minigame-data-schemas.json`; `test/js/nsm-confirm-text.test.mjs` | the three keys; SC5's values are in §6's port map template | Sonnet | E12 | Unit test: each key absent gives today's text exactly, and set gives the escaped custom text; the doc comment lists the keys (`:16-33`); re-run sis01 and `test-network-segmentation-plan` (the two scenarios with a `network-segmentation-map` object) with no change to their text |

**Shared files and owners.** `tools/playtest/se/run-suite.sh`, `README_scenario_design.md` (Fixture examples
slot), the plan's §9.5, and the Hacktivity mission rows for the `testing` collection (through
`tools/playtest/ensure-mission-rows.rb` or the swap script, never `db:seed`). Nothing else is shared.

## 11. Open points for review

Rev 2: points 1, 2 and 4 are settled by review round 2's engine answers (Q1, Q3, Q2); point 3 is closed.
Rev 3: points 7 and 8 are settled, and the five decision areas round 3 left to the case-sheet writers are
settled below (points 9 to 13). A case-sheet writer copies these; none is a choice.

1. **Settled (Q1).** A server write fires `global_variable_changed:deduction_closed`
   (`deduction_case.rb:702-709` → `deduction-runtime.js:200-206` → `state-sync.js:372-396` →
   `global-writer.js:191-196`); the trigger fires once, at the live close, and the rite persists through its
   globals after a reload. The case sheet cites these lines.
2. **Settled (Q3).** An emulated swipe writes a play row, which cannot be the flaggable anomaly; SC5 uses a
   seed row (§6).
3. **Closed.** SC6's asset register is dropped; the lure is the one `device` route (§7).
4. **Settled (Q2).** `reveal_hostiles` runs from a top-level trigger (`scenario-triggers.js:116-120`,
   `apply-actions.js:757-768`).
5. Eldritch society names (Pale Lantern Society, Chapter of the Grey Bell) are placeholders until the
   universe-bible pass (SO-S13).
6. E8 stays skipped.
7. **Settled (rev 3).** SC6's simulation copies the SE lab's rules; the RoE text is in §7 in full (both
   purposes, both signatories, the stop rule, the "everyone told" line). The case sheet's review checks the RoE
   text, the stop-rule question and the law line against `designs/10_lab_social_engineering.md:111-128` word
   for word, and checks the purpose line against the console text (device and enrolment per visit only, no visit times; rev 4, SR4-5).
8. **Settled (rev 3, round 3 agrees).** SC2's seal rule is "one lift at most" (`sc2_lifted`); the seals are
   2 / 1, 3 / 2, 4 / 3 (SR3-5), so the lift shows on every path.
9. **Decision area 1, SC6 (SR3-1, SR3-2).** No link step and no landing page; the lure lands on sender, pretext
   and slot. The RoE names both purposes (awareness; device-enrolment check the inquiry may read) and both
   signatories (Dr Hale-Okoro, HR; Tomasz Wren, data protection officer), shown before the stop-rule question.
   The concern chip is the asset fact "Callum's and Joss's phones are not enrolled".
10. **Decision area 2, SC4 and SC5 (SR3-3).** Two tampers per beat, each list led by its target: SC4 bell 1
    `[treasurer_meeting, scholar_meeting]` / `[scholar_meeting, treasurer_meeting]`, bell 2
    `[treasurer_fund, verger_fund]` / `[verger_fund, treasurer_fund]`; SC5 `[finance_device, contractor_device]` /
    `[contractor_device, finance_device]`. Bell 3, the press, the `reports` band and the accusation tamper keep
    their single four-cell lists. Faded variants: the chalice, Pip's meeting and fund topics (her key topic's
    cell is never listed), Vale's letter, the minutes, the ledger, SC5's forensic blocks and log rows. The
    clean-up **does** bite (Cole open until the asset tracker, rev 4).
11. **Decision area 3, SC5 (SR3-4, SR3-11).** The port map template in §6 gives every key; the modal wording is
    E13 (§10.1). The sign-offs are the client's: "Brightwater IT security (on call)" through HaX and
    "Brightwater site manager" through Tully.
12. **Decision area 4, SC2 (SR3-5).** Seals 2 / 1, 3 / 2, 4 / 3; four lantern variants; the lift line; a
    no-vouch control job (3b).
13. **Decision area 5, SC6 and SC2 (SR3-7, SR3-8).** SC6's form options are `nfa` / `referred` with the labels
    and sublabels in §7, `equalsValue: "nfa"`, and three warnings before any clear (no cap). SC2's KO restore is
    the engine's game-over overlay and Respawn (`ui/game-over-screen.js:154-161`, `:183-215`); the
    non-blazing trigger adds only HaX's hint; there is no stair-head placement.

Rev 4 settles round 4's ten findings in the plan's text (none needs new engine work); a case-sheet writer copies
them:

14. **SC4's backup and second tamper (SR4-2).** `t_sc4_backup` grants the four `fund` cells on any
    `backup_restore_initiated`; the network share has authored outcome text; `t_sc4_reinfected` on
    `backup_reinfected` fades a meeting cell from `[choir, verger, scholar, treasurer]_meeting`; the stick is in
    the vestry PIN safe (code on the till post-it) and loads the console's `stick` key slot.
15. **Per-cell triggers (SR4-3).** The minutes and the ledger set `sc4_minutes_read` / `sc4_ledger_read` through
    `onRead.setVariable` (not `triggerOnInteract`, which would return before the reader opens), and eight
    triggers grant one cell each with a fade condition and `closedBy`. SC3's parcel book follows the same rule
    with pickup triggers (§0.6).
16. **SC5's BLE recovery (SR4-4).** The client's clean-room asset tracker, a BLE-locked box with PIN 4471 on
    its label; its log, inside, is granted by a pickup trigger. Pairing alone grants nothing.
17. **SC5's rule (SR4-1).** `"connectionType": "curved"`, legacy to clinical; `"direct"` with the same slots only
    if the stub screenshot shows the arc does not open the rule.
18. **SC6's measurement (SR4-5, SR4-10).** The visit to the pack page: the slot, RoE purpose (2), the console and
    lesson (2) as in §7; the console fills in from four `startOnGlobal` timers; the player posts the note; four
    barks; the review form's submit opens the warned close.
19. **Timers (SR4-7).** Fixture D's `_go` pattern with `cancelOnGlobal` for every tamper timer; bell 3 through
    `sc4_last_bell_go` from the rope or the timer.
20. **SC2's ending check (SR4-8).** `"endingCheck": false`; the KO bridge asserts the credits with no Respawn
    click, then a reload.
