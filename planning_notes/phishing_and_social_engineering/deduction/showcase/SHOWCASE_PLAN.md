# Showcase scenarios for the deduction board (packet P10b-SC): plan

Status: **draft, plan only** (2026-12-02). No game files are written by this packet's planning step.
Author: P10b-SC planner (Opus). Builders: Opus writes each case sheet and the ink's voice, Sonnet builds data,
ink and bridge, Haiku 5.5 playtests (plan §10.4 packet row).

Sources read for this plan:
- plan §10.4 (the showcase paragraph and the 10b packet table), §9.5 (feature coverage, the checklist),
  §3.3 to §3.6, §3.11 (framings), §3.12 (minigames in a case and patterns P1 to P12), §4.1 (key names),
  §4.9 (fixture B's block, the house style for a case);
- the 10b commits: E3 `46ab12c0c`, E4 `a6b776757`, E5 `c1e29b62a` + `29a3dd952`, E6 `aacca178a` + `89aa5bc59`,
  E7 `78c76e8d4`, E10 `7783aa2e5`, E11 `82c898502`, E12 `66defc04a` (E8 skipped);
- the fixtures `scenarios/test_social_deduction_{a,b,c,d}/` and the reviews `reviews/KA_R1.md` to `KD_R1.md`;
- `SIGNOFF_ANSWERS_2026-12-02.md` (S4, S5, S12, S16, S20 above all);
- `README_scenario_design.md` "Deduction cases" (`:4579` to `:4655`).
- Orchestrator addendum (2026-12-02): cover a `trust` verdict and verdict nouns that name a next step
  ("Refer to HR" / "No further action"); both are "no fixture yet" in the README and the showcases supply
  the worked example.

## 0. What a showcase is, and the rules all five follow

A showcase is a **short, playable, fun teaching demo** that is also a test. Each one:

- lives in `scenarios/showcase_deduction_<topic>/` (collection `testing`), with `scenario.json.erb`,
  `mission.json` and `ink/`, is validator-clean with `--strict-social`, and has a bridge script
  (`tools/playtest/se/bridge-showcase-<topic>*.jsonl`, wired in `tools/playtest/se/run-suite.sh`) and a
  Haiku playtest;
- takes **5 to 10 minutes** for a player who knows the controls: 4 suspects, 3 to 5 rooms, one witness or
  two, one handler;
- has **one framing** (§3.11, signoff S6): murder mystery, Eldritch Hacker (find the cultists) or the new
  SAFETYNET game (find the ENTROPY agents). Five showcases over three framings: murder mystery 1, Eldritch
  Hacker 2, SAFETYNET 2;
- uses **placeholder, original names** only (people, places, societies, firms). Nothing here is a real
  person or organisation. The Eldritch society names are placeholders until the universe-bible pass (S13);
- follows the house rules for briefs and endings (the brief states the profiles and `briefText` verbatim,
  DL9(d), DL10; the neutral conclusion header; credits `headerText` on every entry);
- states its lesson in **one line** the debrief or handler can say (§3.12 pattern style).

### 0.1 Standing rules from the signoff

- **S12 truth only.** Every granted clue is true. A suspect's own word never clears them; alibis and
  denials come from a record or another person. An NPC who might lie grants nothing on that line.
- **S3 behind the lock.** The clue comes from what the lock hides (a pickup, a read), never the unlock
  event. The one showcase that listens to an unlock event (SC5, E5's `method`) uses it for a *consequence*
  (a forced-entry note), never a clue.
- **S4 favours reward.** Every favour names its reward in the ask and pays it whatever the guilt.
- **S5 stakes feed the end game.** SC2 makes the outcome globals drive a real end game.
- **S16 shared handles.** SC3 gives the drop handle to an innocent too, so one match is never proof.
- **S20 the main loop.** Every suspect has clues to uncover, from their phone or PC, their social media,
  other NPCs, themselves (never clearing), and things in the game space.

### 0.2 Parity is mechanics, not just tone (the K-review lessons)

The fixture reviews found that tone parity was not enough: the *mechanics* told. Every showcase case sheet
carries this checklist, and its review re-checks it with a blind read (truth withheld, numbers recorded):

| # | Rule | Lesson from |
|---|---|---|
| P-a | Every suspect has the **same NPC mechanics**: all carry the witness influence block or none do; the same charged / free topic counts; the same wary refusal words; the same kind-word value. | KC N1 (the one contact with no influence was the guilty one) |
| P-b | **Own topics grant evenly**: either every suspect's own topic adds a clue (a true `Narrator:` line) or none does. "Asked and nothing was noted" must not mean guilty. | KD-R2-2 |
| P-c | **Witnesses cover every suspect equally**: each witness topic list mentions each suspect the same number of times (± a neutral non-granting mention). | KD-R2-2, KD-R3-1 |
| P-d | **Locks are not tells**: if a guilty suspect has a locked container, a clear suspect has one too, opened by the same means. | KD-R2-3 |
| P-e | **Help and favours do not track guilt**: favour askers and volunteers are split guilty / clear, and every extra choice opens on **one neutral event** shared by both (a room entered, one batch grant), never on per-suspect cells found at different times. | KA-R2-3, KA-R3-1, KA-R4-2 |
| P-f | **Records verify both ways**: an object that confirms a clear suspect's story has a twin that confirms (or plainly says something of) a guilty one's. | KD-R3-2 |
| P-g | **Voice**: each suspect has one guarded line and one warm line; the guarded lines have different shapes, and at least one clear suspect shares a construction with a guilty one. No shared script among the guilty. Post-verdict and accusation lines keep one shape but each in its own voice. | KD-R2-1, KA-R2-6 |
| P-h | **Tamper lists mix**: every pre-disclosure tamper list holds an innocent's cell (DL32(e)). | §3.6, KD |
| P-i | **Hidden foes by role**, never by suspect; cell ids by suspect and slot, never the clue word; no shipped one-suspect outcome condition (DL32). | KA, DL32 |
| P-j | **After the close**: favour asks and verdict choices read `deduction_closed`. | KA-R2-5 |
| P-k | **Faded objects look faded**: every tampered object has `observationVariants` / `textVariants`. | KD-R1-5, KD-R2-5 |
| P-l | **Warn every call**, including a knockout, in the brief and once in play before it can happen. | KD-R1-1, KD-R2-4 |

The bridge for each showcase includes one step that checks P-a to P-d mechanically where it can (the
same topic count per suspect story, the same `social.characters` shape), and the review adds the blind
read for P-g.

## 1. The five showcases at a glance

| Id | Directory | Framing | Group of features | Title (player-facing) |
|---|---|---|---|---|
| SC1 | `showcase_deduction_board` | Murder mystery | The board, counts and the nudge | "The Last Course" |
| SC2 | `showcase_deduction_verdicts` | Eldritch Hacker | Verdict routes and stakes, end-game gate on the outcome counts | "Lamplight" |
| SC3 | `showcase_deduction_favours` | SAFETYNET (ENTROPY) | Favours with a reward | "Hot Desk" |
| SC4 | `showcase_deduction_tamper` | Eldritch Hacker | Tampering and recovery | "The Vigil" |
| SC5 | `showcase_deduction_kit` | SAFETYNET (ENTROPY), next-step nouns | The physical kit and minigames as clue sources and verdict channels; every 10b hook | "Access Review" |

Play time target: SC1 6 min, SC2 10 min, SC3 7 min, SC4 9 min, SC5 10 min.

## 2. SC1 — "The Last Course" (`showcase_deduction_board`): the board, counts and the nudge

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

**Rooms (4):** dining room (start), library, kitchen, study (keypad door). `room_entered:sc1_study`
fires a trigger that sets the neutral `sc1_study_seen` (Dace's ink then asks "Anything in the study?");
it grants nothing. One corridor implied by the
door layout, no extra room.

**Case.** Slots and clues (ids by suspect and slot, DL32):

| Slot | Clues (count) | Notes |
|---|---|---|
| `at_nine` "Where at nine" | `in_corridor` (2), `seen_elsewhere` (2) | the **pass slot** (`exactlyOne`) |
| `door_code` "The study code" | `had_code` (2), `no_code` (2) | |
| `gain` "Gains from the death" | `inherits` (1), `business_gain` (1), `no_gain` (2) | `count: 1` clues |

Profile "Poisoner": *was not seen anywhere but the study corridor at nine, had the study door code, and
gains from the death (by the will or the business)* — rule
`{ "all": [ {"not":{"has":"seen_elsewhere"}}, {"has":"had_code"}, {"any":[{"has":"inherits"},{"has":"business_gain"}]} ] }`.
The first clause is a `not` on purpose: it is how an inspector says it, and with an `exactlyOne` slot of
two clues it means the same as `has in_corridor`, so the board's reason line shows a negation the player
can follow ("not seen elsewhere: both 'seen elsewhere' clues belong to other guests").

Truth table: Thorne corridor + code + business (guilty). Pellow corridor + no code + inherits.
Kestrel elsewhere + code + no gain. Lark elsewhere + no code + no gain.

**Clue routes (every cell has two routes or a record; S20 sources):**

| Source (system) | Grants | Teaching point |
|---|---|---|
| The **garden photo** on the shared photo tablet in the library (text-file / examine, read inside the tablet's PIN, code from Mrs Ashdown's free first topic): a 21:02 photo of the terrace | `seen_elsewhere` for Kestrel **and** Lark in one `grant_facts` batch (one toast) | photo metadata: a timestamp places people |
| **Mrs Ashdown** (witness, 3 clue topics + kind word, influence 15 a step): "Who was upstairs?", "Who had the study code?", "Who stood to gain?" — each answer names **all four** guests (P-c) and grants only what she saw herself (S12): she saw Pellow on the stairs, *heard* someone else on the landing but did not see who (no grant) | `in_corridor` Pellow; `had_code` Kestrel ("Cook has the code for deliveries"); `no_gain` Lark ("the doctor's paid by the visit") | witnesses cost goodwill; push past `wary` and the answer goes vague |
| The **keypad's app log** on the study door's panel (`triggerOnInteract` on a plain panel object, not a locked one, DL25): "Code 4471 used 20:58. Code holders: kitchen deliveries; R. Thorne" | `had_code` Thorne and Kestrel, `no_code` Pellow and Lark (batch) | **a code records a code, not a person** (shared codes) |
| The **will** in the library desk (key lock; the key from Mrs Ashdown's kind-word thanks *or* lockpick) | `inherits` Pellow; `no_gain` Kestrel and Lark | |
| **Thorne's briefcase** (key lock, the same desk key opens it) and **Pellow's vanity case** (key lock, same key: P-d) | Thorne: `business_gain` (the buy-out clause); Pellow: her phone, with a 20:57 selfie on the landing — Thorne is in the background (`in_corridor` for Pellow **and** Thorne: the slow route to Thorne's cell) | the same photo that places her places him: metadata cuts both ways |
| The **coffee slip** on the kitchen spike (notes item, `item_picked_up` trigger): "21:00 terrace, 2 coffees, M.K. serving, for Dr Lark" | `seen_elsewhere` Kestrel and Lark (second route for both) | records verify the clear guests' places the way the selfie verifies Thorne's (P-f) |

Thorne's place at nine has **no route on the fast path**: the pigeonhole step decides it. Once the photo
(or the coffee slip) shows Kestrel and Lark elsewhere, both `seen_elsewhere` clues (count 2) are used, so
Thorne and Pellow cannot hold one. His `in_corridor` cell also has the slow route (Pellow's selfie, behind
the desk key), so DL6 is met without the count.

**The "aha".** The player has the code log (Thorne and Kestrel had the code) and the photo (Kestrel and Lark
elsewhere). They have not found *where Thorne was*. The board's nudge shows his row as **decided, by count**:
"Two guests were in the corridor and two were seen elsewhere; the photo accounts for both 'elsewhere'". The
player never saw Thorne go upstairs and still knows. The briefcase then confirms the motive. With
`guiltyCount: 1` the board also shows the *card* how-line on Pellow (corridor, inherits, but no code: the
profile cannot match) and the *count* how-line on the last open suspect once three are cleared.

**Board features shown:** case-file mode; marks, the profile picker and reasons (S22); the nudge **on** with
both how-lines (`decidedBy`: card and count) and the per-suspect warning line in Inspector Dace's ink;
`closeRoute` in the footer; `has` with count elimination; the pigeonhole step; `not`; `any`; `guiltyCount`;
`count: 1` clues; the pass slot deciding someone (Lark is cleared by the photo alone: "seen elsewhere"
breaks the first clause, so his other cells never matter); the board opened from **ink** (`#trigger_minigame:case-file|mode=deduction`,
Dace: "Read me what's on your board") and resuming the call (S24); the **final call** on the case file on the
dining table with `finalCall: { requiresAll: true, requireGlobal: "sc1_inspector_here" }` (the button stays
disabled until every guest has a verdict and the inspector's car is in the drive, a timer at ~4 min that
the player can bring forward by phoning her); **retry: 1** (one "Try again" panel on a wrong final call,
before the debrief); the debrief's "already held", settling clue with place, "Not named" and "Why" lines.

**Verdicts and stakes.** `allowed: ["final"]`, `when: "final"`, `reveal: "end"`, rigidity `strict`
(a wrong name lets the poisoner leave with the storm: `onWrongGuilty` `fail_mission` after the retry is
declined), disclosure `brief`, `briefText` "Name the wrong guest and the poisoner walks out with the
storm." Scoring `tasks`, `solvedTask` with `scoreLine: true`. One **optional** task, "Read Sir Aubrey's
last letter" (in the study), so Finish shows the engine's ending warning (step 0, `finishEnds`).

**What it teaches.** (1) A door code, a card or a login records a credential, not a person: shared codes
make a log say "one of these". (2) Reasoning from records by elimination is how triage works: you can be
certain about a fact you never saw directly. (3) Photo metadata places people in time.

**Parity notes.** All four guests: no influence block (the witness carries it), one own topic each, and
none of the four own topics grants (P-b holds as "none do"; the guests' words never clear them, S12); two locked suspect cases
(Thorne, Pellow) on the same key (P-d); Mrs Ashdown's three topics each name all four guests (P-c). The
blind read targets: no split between Thorne and the three.

**Bridge-script outline** (`bridge-showcase-board.jsonl`, jobs in `run-suite.sh`):
1. `showcase-board` (count route): new game; T10 bootstrap check (no `solution`, no unearned cell, the
   skeleton exact); Ashdown topic 1 (tablet PIN); read the photo → assert one batch toast, Kestrel and Lark
   `seen_elsewhere`; read the keypad log; open the board from Dace's call → assert chat resumes; assert
   `deduction_decidable_sc1_partner` false, then read the will → assert Pellow `card` how-line and Thorne
   decided by count with his `in_corridor` cell still blank; wait or phone for the inspector; final call →
   right; debrief rows ("Not named" none, settling clue with place); Finish → ending warning names the
   optional letter task → Finish anyway; conclusion header neutral; credits `headerText`.
2. `showcase-board-retry`: same to the final call; name Pellow → retry panel → "Try again" → name Thorne →
   debrief shows one wrong attempt; then a variant declines the retry → `fail_mission`, loss credits.
3. `showcase-board-reload`: reload before and after the final call; board marks and reasons persist; no
   outcome global before close (T10 under `reveal: "end"`).

**What makes it fun.** It is a proper whodunnit with a storm clock, a tablet full of other people's photos
and a smug keypad that thinks it knows who opened the door. The payoff is the board telling you something
you worked out but never saw; the retry gives a near-miss a second go instead of a cold fail.

## 3. SC2 — "Lamplight" (`showcase_deduction_verdicts`): verdict routes and stakes, with an end-game gate

**Framing:** Eldritch Hacker, find the cultists. `verdictNoun`: "Cultist" / "Not a cultist";
`markedLabel`: "cult sign"; `strings` carry the pulp voice (stakes line, close confirm). No `guiltyCount`
(the brief must not imply a number). Default Eldritch rigidity **costly** (signoff Q "Default stakes").

**Premise.** The Pale Lantern Society (placeholder) holds a late opening at its museum annex. Under the
annex is the Undercroft, where the Lamplighters (placeholder cult) mean to light a lantern that should stay
dark. HaX (the handler, phone) has the player name the cultists among four members before the rite. The
**number and kind of wrong calls decide how strong the rite is** when the player goes down: that is S5's
"a wrong call hastens and strengthens the end game", made visible.

**Cast (4 suspects, 1 witness, 1 handler, hidden foes by role).**

| Id | Name | Role | Truth |
|---|---|---|---|
| `sc2_archivist` | Ines Calloway | Archivist | clear |
| `sc2_collector` | Barnaby Quist | Collector, patron | **guilty** (profile "Lamplighter") |
| `sc2_lecturer` | Thea Morrow | Visiting lecturer | clear (one cult sign: the shared tattoo) |
| `sc2_caretaker` | Silas Penhallow | Caretaker | **guilty** (profile "Keeper") |
| `sc2_curator` | Mr Dunmore | Curator (witness, influence block, the ally an escalation can lose) | — |
| HaX | HaX | Handler (phone) | — |
| `sc2_role_acolyte_1`, `sc2_role_acolyte_2`, `sc2_role_lamplighter` | (unnamed robed figures) | hidden foes, pre-placed in the Undercroft, by role (P-i) | — |

**Rooms (5):** foyer (start), reading room (four carrels, four seal levers), security office (CCTV),
store room (locked crates), the Undercroft (gated on `deduction_closed`; loads late, so its foes are revealed
before it loads, §5.7).

**Case.**

| Slot | Clues | Marked |
|---|---|---|
| `sign` "Signs on them" | `sigil_ring` (1), `lantern_tattoo` (2), `no_sign` (1) | ring and tattoo marked |
| `where` "During the lecture" | `undercroft_stair` (2), `in_hall` (2) | |
| `want` "What they asked about" | `lantern_codex` (2), `other_books` (2) | codex marked |

Profiles, in this order: **Keeper** `{ "all": [ {"has":"undercroft_stair"}, {"has":"lantern_codex"} ] }`;
**Lamplighter** `{ "markedAtLeast": 2 }` ("any two cult signs"). A sign alone is never proof: Morrow carries
the tattoo too (the Eldritch version of S16). Truth: Penhallow tattoo + stair + codex (Keeper, the first
match in list order, so `solution` names Keeper; he also has two signs, which the debrief's "Why" line may
mention); Quist ring + hall + codex (two signs: Lamplighter); Calloway no sign + stair (she works down there)
+ other books (clear); Morrow tattoo + hall + other books (one sign: clear).

**Verdict routes (each one a channel the player can try, every one warned with "Not yet"):**

| Route | How | Feature |
|---|---|---|
| Accuse to their face | each suspect's own hub has the same choice "I know what you are." → `#verdict:accuse` (own story); parity: the same choice in all four stories, each answered in its own voice (P-g) | S19 accuse, own story |
| Point them out | the curator's "Point someone out to security" → `#verdict:accuse:<s>` | S19 accuse, named |
| **Vouch** | the curator's "I'll vouch for <name>" (one choice per suspect) → `#verdict:trust:<s>`; a right vouch (`right_clear`) makes that member a helper: Calloway lends the Undercroft plan, Morrow reads the lantern's inscription (both `stakes.suspects.<s>.onRightClear`, same shape for all four, P-a); a vouch for a cultist is graded `missed_guilty` and lets them into the Undercroft early (that suspect's `onMissedGuilty`: `set_global sc2_inside_help`) | **`trust` verdict** (orchestrator item 1; first worked example) |
| Report a list | HaX's thread: "Send the Society your names" → one `#verdict:report:<s>` per picked name, then "That's everyone" with "Not yet" | S21 multiple names in one report |
| Seize the key | the unique item: the Undercroft key (`count: 1`, `sigil_ring` is the other count-1 clue) is seen on CCTV in Quist's hand; HaX offers *confront now* (`#verdict:accuse:sc2_collector`), *have it seized* (`#verdict:act:sc2_collector`) or *watch where it goes* ("he still needs naming") — offered only while `deduction_verdict_sc2_collector == ""` | §3.5 unique-item choice; S19 `#verdict:act` from a handler's thread |
| **Seal a carrel** | four `esd-pushbutton` seal levers, one per carrel (P-a, P-d: everyone has one); each `confirm_action` names its member, says it cannot be undone, and runs `{ "type": "verdict", "kind": "act", "suspect": "<s>" }`; `activatedVar` per lever. **E6:** reopening a pressed lever shows it pressed with no authored `set_global` | P9 pull the plug; **P10b-E6** |
| Knock them out | attacks on; first-punch warning toast; `ko` allowed `anytime`; KO reconcile on load; the brief and HaX's first call both say "knocking someone out names them" (P-l) | S21 KO verdict anytime, first-punch warning |

`verdicts`: `allowed: ["accuse","report","act","trust","ko"]`, `when: "anytime"`, `reveal: "now"`;
`closeHint` "Every member has a verdict. Tell HaX you're going down."; `closeRoute` "How this case closes:
tell HaX you're going down. Anyone you haven't named goes down with you." HaX's "I'm going down" runs
`#verdict_close` after a warned "Not yet".

**Stakes (rigidity `costly`, disclosure `brief`).** `briefText`: "Every wrong call feeds the lantern."

- `reveal: "now"`: each verdict's outcome lands at once (a toast in the `strings` voice, the board's cell).
- **Per-suspect stakes** (`stakes.suspects`): a vouch reward or an early entry, as above, for every suspect.
- **Escalation:** `wrongCount: 2` → `lose_ally` on the curator (he leaves; his witness topics close; each
  of his cells has a second route, DL7) and a `deduction_tamper` on a mixed list (P-h);
  `wrongCount: 3` → a **forced warned close** (HaX: "They know. We go now.") with a path to the ending.
- **The end-game gate (S5):** `onClose` reads the server-backed outcome globals:
  - `set_global sc2_rite` = `"guttering"` / `"kindled"` / `"blazing"` on `deduction_wrong_calls` 0 / 1 / ≥2
    (three actions with `condition`s);
  - `reveal_hostiles sc2_role_acolyte_1` on `deduction_wrong_calls >= 1`, `sc2_role_acolyte_2` on `>= 2`;
  - `reveal_hostiles sc2_role_lamplighter` on `deduction_missed >= 1` (a cultist not named is down there);
  - the Undercroft door's lock reads `deduction_closed`; the rite's ink (the lantern, an examine-chat)
    reads `sc2_rite` for its lines, and the lantern's "hit points" (the number of seal actions needed)
    come from `sc2_rite` through three `observationVariants`/conditional objects;
  - `solvedTask` "Name every member rightly", `scoreLine: true`, scoring `tasks`.
- **Endings:** win ("The lantern gutters") and loss (when the rite is `blazing` and the player is knocked
  out in the Undercroft: `fail_mission`); credits `conditions` on the ending flags; two music entries
  (the loss has its own) — "a loss in honest credits".
- `debrief.notes`: one note per outcome kind, keyed on outcome counts, never on one suspect (P-i).

**Clue routes (S20: phone, PC, social media, other NPCs, things in the space).**

| Source | Grants |
|---|---|
| CCTV in the security office (examine, `triggerOnInteract` on the plain monitor) | `undercroft_stair` Calloway and Penhallow (batch); the key sighting (`onEarn` sets `sc2_key_sighted` for HaX) |
| Member sign-in sheet (notes, foyer) | `in_hall` Quist and Morrow |
| Each member's cloakroom ticket, carried on them (P-a) | an item with `revealsFacts` naming that member's `sign` cell, dropped on a KO: the **server-earned cell route** (§9.5); the server strips an unearned id from the bootstrap |
| Each member's coat in the cloak cupboard (four coats, PIN cupboard, P-d) | Quist: `sigil_ring` (a ring box in the pocket); Penhallow: `lantern_tattoo` (a tattoo studio card with the design); Morrow: `lantern_tattoo` (the same card: she had it done at a fan convention); Calloway: `no_sign` (her coat holds a staff pass and nothing else) |
| The Society forum on the reading-room PC (osint-browser) | `lantern_codex` Quist and Penhallow, `other_books` Calloway and Morrow (each a post with a handle; the handle is the poster's own and the post's subject is the clue) |
| Dusting the reading-room glass (dusting) | `sigil_ring` Quist second route (the ring's print), with an `identified: false` fallback topic on the curator (DL28) |
| The curator (witness, three topics, kind word) | one cell for each member's `want` or `where` (all four named equally, P-c) |

**The "aha".** Morrow has a cult tattoo and the board shows one cult sign on her. Players want to seal her
carrel. The tattoo studio card on her coat is the same as Penhallow's, and the forum shows her asking about
lecture slides, not the Codex: one sign, no profile match. Vouching for her — the scary choice — gives the
player a helper who reads the lantern's inscription, and the rite starts *weaker*. Trust is a call too.

**What it teaches.** (1) Verify before acting: every route here is irreversible, and a wrong call costs the
end game. (2) Granting trust is an access decision with the same weight as an accusation: a wrong vouch
lets an insider in. (3) One indicator is never proof (shared tattoo, shared handle); look for the
combination the profile states. (4) Containment (the seal) is a decision with costs and needs naming.

**Parity notes.** Four coats in one cupboard, four carrels, four seal levers, four forum posts, four
identical "I know what you are" choices; the curator names each member the same number of times; the two
helpers on a right vouch are one per clear member, and the guilty members' per-suspect lists have the same
shape (an `onRightClear` that can never fire, kept with a `_comment`, KA-R3-4's precedent). Hidden foes are
roles.

**Bridge-script outline** (`bridge-showcase-verdicts*.jsonl`):
1. `showcase-verdicts` (clean run): gather; vouch for Morrow → `right_clear` toast, helper flag; seal
   Penhallow's carrel → confirm text names him, `act` verdict, reopen the lever → pressed (E6, no second
   verdict); key sighting → HaX → *have it seized* (`act` on Quist); vouch for Calloway via the curator →
   `right_clear`; `closeHint` shows; go down → `deduction_wrong_calls` 0 → `sc2_rite` "guttering", no
   acolytes revealed; win; credits; debrief "Why" lines.
2. `showcase-verdicts-wrong`: accuse Morrow face to face (`wrong_guilty`, toast now); report Calloway and
   Quist in one report (one wrong, one right); assert escalation at 2: curator lost, tamper toast; close →
   `sc2_rite` "blazing", both acolytes revealed before the Undercroft loads; the lamplighter role hidden
   (no cultist missed). Loss path: KO in the Undercroft → loss ending, loss music entry.
3. `showcase-verdicts-out`: three wrong calls → forced warned close → ending path still reachable.
4. `showcase-verdicts-ko`: first punch → warning; KO Quist → `ko` verdict; reload → KO reconciled.
5. `showcase-verdicts-trust-wrong`: vouch for Penhallow → `missed_guilty`, `sc2_inside_help` → at close
   the lamplighter role revealed.
6. T10 checks on bootstrap and reload; live server routes `deduction/verdict` and `deduction/close`.

**What makes it fun.** The player *sees* their calls become the boss fight: a guttering lantern guarded by
nothing, or a blazing one with two acolytes. Seven ways to make a call, each with its own little scene; a
creepy museum; and the twist that the most suspicious-looking member is the one worth trusting.

## 4. SC3 — "Hot Desk" (`showcase_deduction_favours`): favours with a reward

**Framing:** SAFETYNET, find the ENTROPY agents. `verdictNoun`: "ENTROPY agent" / "Not an agent". No
combat (`disableAttacks`), no marked clues. Nudge **off** (the player works it out; a favour is the shortcut
on offer).

**Premise.** ENTROPY runs a dead drop through Quayside Works (placeholder co-working space): a handle on
the members' noticeboard forum arranges parcels on the post shelf. HaX sends the player in as a day member
to find who is collecting. Two members ask the player for small favours, each with a reward worth having.
HaX, once: "Don't do favours for anyone you haven't cleared." Breaking that rule is the player's choice.

**Cast (4 suspects, 1 handler).**

| Id | Name | Role | Truth | Favour |
|---|---|---|---|---|
| `sc3_manager` | Wren Halloway | Community manager | clear | yes: return the spare keycard |
| `sc3_developer` | Dario Pike | Freelance developer | **guilty** | yes: fetch his charger box |
| `sc3_bookkeeper` | Mabel Osei | Bookkeeper | clear | no |
| `sc3_courier` | Ezra Lunt | Courier, rents the corner desk | clear | no; can be **released** |
| HaX | HaX | Handler (phone) | — | — |

All four have the same NPC mechanics: no influence block, two topics each (one guarded, one warm, P-g),
no own topic grants (P-b).

**Rooms (4):** open-plan floor with reception and the post shelf (start), locker room, meeting pod
(glass door, unlocked), IT cupboard (card lock).

**Case.**

| Slot | Clues (count) |
|---|---|
| `desk` "Desk near the post shelf" | `near_shelf` (2), `far_side` (2) |
| `handle` "Posts as the drop handle" | `drop_handle` (2), `own_name` (2) |
| `parcel` "Signed for the drop parcel" | `signed_drop` (1), `no_drop` (3) |

Profile **Collector**: *sits near the post shelf, posts as the drop handle, and signed for the drop parcel*
— `{ "all": [ {"has":"near_shelf"}, {"has":"drop_handle"}, {"has":"signed_drop"} ] }`. Truth: Pike all
three; Halloway near the shelf (reception) and the drop handle (she runs the shared front-desk account that
anyone can ask her to post from) but no parcel; Osei and Lunt far side, own names, no parcel.

**Clue routes.**

| Source | Grants |
|---|---|
| The floor plan on the wall (examine, one `grant_facts` batch, one toast) | all four `desk` cells — the **one neutral event** that opens both favour asks (P-e) |
| The noticeboard forum, public view (osint-browser on the members' PC, P1) | `own_name` Osei and Lunt (their posts under their own names) |
| The forum's **admin view** (same PC; a `set_global sc3_forum_admin` opens a second site block with each post's source: "front desk account" and "desk 7") | `drop_handle` Halloway **and** Pike — the shared handle |
| The parcel book in reception's locked drawer (key from the locker room) | `signed_drop` Pike; `no_drop` Halloway, Osei, Lunt (batch) |
| Lunt's handheld scanner (examine in the parcel room; a record, not his word, S12) | the same four parcel cells: the second, ungated route for the tamper below (DL7) |

The two routes to the admin view: Pike's favour reward, or the admin password on a post-it inside the IT
cupboard, which the guest keycard (Halloway's reward) opens. Both rewards lead to the same evidence, so
neither favour is "the right one" by its reward (P-e).

**Favours (§3.4, S4).**

| | Halloway (clear) | Pike (guilty) |
|---|---|---|
| `unlockFact` | `sc3_manager_desk` (from the floor plan) | `sc3_developer_desk` (the same batch) |
| Ask (names the reward) | "The spare keycard's walked off to the meeting pod again. Bring it back and keep the guest card for the day." | "My charger's in locker 3. Fetch it and I'll show you how the forum's admin view works." |
| Errand | fetch `sc3_spare_keycard` from the meeting pod; hand-over checks the item | fetch `sc3_charger_box` from locker 3 (code on the noticeboard); hand-over checks the item |
| `#deduction_favour` | grants all of Halloway's cells | grants all of Pike's cells |
| `reward` (server-run, guilt-blind) | `unlock_door` the IT cupboard; the guest card itself is given in the ink (`#give_item`, DL14) | `set_global sc3_forum_admin`; `grant_fact sc3_tip_book` (intel, not a cell: "Parcels are booked in the reception drawer") |
| `onBackfire` (guilty only) | — (shape kept with a `_comment`, KA-R3-4) | `set_global sc3_drop_away` (the charger box *was* the drop; the debrief and end screen say so) and `deduction_tamper` on `[sc3_manager_parcel, sc3_developer_parcel, sc3_courier_parcel]` (mixed, P-h) with `tamperText` "The parcel book is gone from the drawer." |
| `debriefLine` | yes | yes |

Both asks and hand-overs have the same ink shape (two variants of two lines, same length band), both read
`not deduction_closed` (P-j), both open on the floor-plan batch.

**One-way release.** A few minutes in (or when asked twice), Lunt says he has a van to catch. "Let him go"
sets `sc3_courier_released`; he leaves (no verdict). The board still lists him; his cells still come from
records; a `debrief.notes` entry keyed on the release says "Letting someone leave is not clearing them;
the parcel book did that." (§9.5 "one-way release", row C.)

**Verdicts and stakes.** `allowed: ["final"]`, `when: "final"`, `reveal: "end"`; the final call is the case
file on HaX's laptop in the meeting pod (`allowSubmit`, `finalCall.requiresAll: true`). Rigidity `light`
(the cost in this case is the favour's backfire, not the verdict; DL9 to confirm), disclosure **`hidden`**
(the one showcase with hidden stakes) with `twistNote` "A favour for the wrong member cost you evidence."
The fetched item leaves the inventory through `remove_item` (key `item`) at the start of each `reward`
list, as fixture A does. Scoring `tasks`, `solvedTask`. The live server route
`deduction/favour` is exercised by both favours.

**The "aha".** The admin view shows the drop handle posting from **two** places: desk 7 and the front desk's
shared account. Halloway looks exactly as guilty as Pike until the parcel book separates them. A player who
did Pike's favour first then reads in the debrief that the charger box was the drop they were hunting.

**What it teaches.** (1) Reciprocity is a social-engineering lever: a small favour buys access, and the
reward is real whoever is asking — that is why it works. (2) A shared account breaks attribution: one
handle match is never proof (S16). (3) A reward is not evidence of innocence; verify first.

**Bridge-script outline** (`bridge-showcase-favours*.jsonl`):
1. `showcase-favours` (careful): floor plan → one batch toast; assert both asks appear in the same step and
   neither before; do Halloway's favour → `deduction/favour` live, her cells granted, IT cupboard unlocked,
   guest card held; admin password → admin view → both drop handles; parcel book; final call → right;
   debrief lists no favour for a guilty suspect.
2. `showcase-favours-backfire`: do Pike's favour first → reward (admin view, tip) **and** backfire
   (`sc3_drop_away`, tamper toast, parcel book cells faded, the drawer's `observationVariants` show it
   gone); recover through Lunt's scanner; final call right; debrief names the favour for a guilty suspect.
3. `showcase-favours-release`: release Lunt; assert he cannot be talked to, his record routes still work,
   and the release note shows in the debrief.
4. T10 on bootstrap: no `reward` or `onBackfire` list in the page (§4.1 "What the browser receives"), only
   `unlockFact`, `room`, `item`.

**What makes it fun.** Two friendly people want a hand, the rewards are tempting, and the player has to
decide how much they trust a nice person with a charger. The backfire is a story beat, not a fail: the case
is still solvable, and the debrief tells them exactly what the favour cost.

## 5. SC4 — "The Vigil" (`showcase_deduction_tamper`): tampering and recovery

**Framing:** Eldritch Hacker, find the cultists. `verdictNoun`: "Cultist" / "Not a cultist". `tamperText`
in the pulp voice. Attacks off (the threat here is to the evidence, not the player).

**Premise.** The Chapter of the Grey Bell (placeholder reading society) keeps an overnight vigil in its
chapter-house library. At each bell, someone inside quietly destroys a record. The player has until the
third bell, when the vigil moves to the crypt, to name the cultists. They can ring the bell early.

**Cast (4 suspects, 1 witness, 1 handler).**

| Id | Name | Role | Truth |
|---|---|---|---|
| `sc4_choir` | Hester Crane | Choir mistress | **guilty** |
| `sc4_verger` | Bertram Oakes | Verger, keeps the minutes | clear |
| `sc4_scholar` | Linnet Vale | Visiting scholar | clear |
| `sc4_treasurer` | Gideon Hale | Treasurer | **guilty** |
| `sc4_ringer` | Pip Arden | Bell-ringer (witness: influence block, `wary` / `refuses` / `reports`) | — |
| HaX | HaX | Handler (phone) | — |

**Rooms (4):** nave (start), vestry (desk, shredder bin, alarm panel), library (laptops, backup console),
bell tower (the bell rope; Pip's vigil log).

**Case.** Profile **Bellwarden**: *was at the closed meeting and was paid from the vigil fund* —
`{ "all": [ {"has":"closed_meeting"}, {"has":"fund_paid"} ] }`.

| Slot | Clues (count) | Truth |
|---|---|---|
| `meeting` "The closed meeting" | `closed_meeting` (3), `absent` (1) | Crane, Hale, Oakes (he took the minutes) at it; Vale absent |
| `fund` "The vigil fund" | `fund_paid` (3), `not_paid` (1) | Crane, Hale, Vale (her research grant) paid; Oakes not |

Each clear member shares one clue with the guilty (Oakes the meeting, Vale the payment), so no single
record decides anyone guilty on its own.

**Tamper beats (§3.6, P5, P6, P12).**

| Beat | Trigger | `deduction_tamper` list (fades the first unheld) | Recovery route (ungated, DL7) |
|---|---|---|---|
| Bell 1 (timer ~2:30) | `timer` | `[sc4_verger_meeting, sc4_choir_meeting, sc4_scholar_meeting, sc4_treasurer_meeting]` (the minutes burn; the vestry desk's `textVariants` say so, P-k) | **shredded-document**: the verger's draft copy in the shredder bin, 8 to 10 strips (P5) |
| Bell 2 (timer ~5:00) | `timer` | `[sc4_scholar_fund, sc4_treasurer_fund, sc4_verger_fund, sc4_choir_fund]` (the ledger file wiped on the treasurer's laptop) | **backup-recovery**: two sources, the network share (compromised: picking it costs a second tamper, never the case) and the offsite stick in the vestry safe (clean, item-backed key slot); the "unplug the library hub" examine sets `network_isolated` first (README authoring note) (P6) |
| Pressing Pip | `#report:pressed` → `global_variable_changed:ded_sc4_ringer_reported` | mixed list; `text` "Pip told someone you were asking. A page is missing from the fund ledger." | as above |
| Pip's `reports` band (pushed past −60 without pressing) | the same trigger | the same list | as above |
| A wrong accusation | `onWrongGuilty` with `"at": "verdict"` (under `reveal: "end"`, §3.9) | mixed list: "They know who you suspect." | as above |
| Bell 3 (timer ~7:30, or rung early) | `timer`; the bell rope's "Ring it now" brings the beat forward (D's "stops brought forward") | last list; if the player already holds everything, `emptyText` "They came for the records. You already have them." | — |

Every list holds an innocent's cell (P-h, DL32(e)). Every faded source checks `!globalVars.deduction_faded_<f>`
on its trigger. The **alarm panel** in the vestry has one lamp per record ("Minutes", "Ledger"), lit on its
`deduction_faded_*` global, and **Pip's vigil log** is a `command_board` with `timeline` rows on held
facts and `statusRows` on the faded ones (P11; the story has a timeline of its own, S17, DL27).

**Other clue routes.**

| Source | Grants |
|---|---|
| The communion chalice (dusting; prints from the closed meeting) | `closed_meeting` for Crane (identified); an `identified: false` lift opens Pip's fallback topic "Who drank from it?" (DL28, the "lost lift" trigger) |
| **Hale's laptop** (password) and **Vale's laptop** (password) — two locked laptops, P-d; P12 three tries: a wrong guess locks the laptop for 60 s, **never** burns evidence (S9) | the ledger `text_file` in Hale's `contents` (all four fund cells, before bell 2); Vale's research notes (`absent` Vale: "Couldn't get back from the archive in time", with the archive's stamped date; a record, S12) |
| Routes to the passwords (the people, not guessing) | Pip's topic (the treasurer's password is the bell's founding year; "everyone knows it"); the post-it under the vestry till; Vale's laptop is unlocked while she is at the font at bell 1 (a routine: drawing an NPC away) |
| Pip Arden (three clue topics, kind word +20 once, a sticky **press** choice once wary) | one cell for each member, all four named equally (P-c) |

**Press a wary witness (§3.3; §9.5 "no fixture: … the P10b-SC showcase scenario").** Once Pip is
`wary`, beside the vague answer the ink offers "I need to know now, Pip." It grants the clue at once and
runs `#report:pressed`; the tamper that follows says who talked. The player trades a clue now for one
lost later, and knows why.

**Verdicts and stakes.** `allowed: ["accuse"]`, `when: "anytime"`, `reveal: "end"`; accuse in each
member's own story (same choice, own voice, P-g); `closeHint` / `closeRoute` point at HaX's "Down to the
crypt" choice, which is offered only after bell 3 (`sc4_last_bell`) and runs `#verdict_close` after "Not
yet". Rigidity `costly` (the wrong-accusation tamper), disclosure `brief`, `briefText` "Name the wrong
member and the others will know you're looking." `solvedTask`, scoring `tasks`. The debrief shows
"Evidence destroyed" for every fade that was never recovered.

**The "aha".** Bell 2 has wiped the ledger. The backup console offers two sources; the network share is
the obvious one and it is the one the cultist could reach. The player unplugs the hub, uses the stick from
the safe, and the ledger comes back — with Vale's grant beside Hale's payments. "Paid from the fund" is
not proof on its own; the minutes, pieced together from the shredder, decide Vale (absent).

**What it teaches.** (1) Data remanence: shredding and deleting are not destruction, and recovery is part
of incident response. (2) A backup the attacker can reach is not a backup; isolate before you restore.
(3) Lockout stops guessing: the way in is the people. (4) Acting on a hunch warns the opposition.
(5) An incident timeline separates when something happened from when you learned it.

**Parity notes.** Two locked laptops (one per truth); four mixed tamper lists; Pip's three topics each
name every member; every member's own topics grant nothing (P-b "none do"); press and `reports` are the
witness's, not any suspect's.

**Bridge-script outline** (`bridge-showcase-tamper*.jsonl`):
1. `showcase-tamper` (beat the bells): read the minutes and the ledger before bell 1; assert both bells'
   `emptyText` toasts; ring bell 3 early; close; debrief with no destroyed evidence.
2. `showcase-tamper-recover`: let bells 1 and 2 fire → two "Evidence destroyed" cells, alarm lamps lit,
   vigil-log status rows; recover the minutes by shredded-document and the ledger by backup (unplug, clean
   stick); cells restored, lamps out; close right.
3. `showcase-tamper-compromised`: restore from the network share → second tamper (a cell lost) and the
   case still closes; the 30 s reinfect does not happen once isolated.
4. `showcase-tamper-press`: push Pip to wary; press → clue now, tamper toast naming Pip.
5. `showcase-tamper-wrong`: accuse Oakes → `at: "verdict"` tamper fires before the close; no outcome
   global before close (T10).
6. `showcase-tamper-lift`: a smudged lift → Pip's fallback topic opens.
7. `showcase-tamper-lockout`: three wrong passwords → lockout, no tamper, no fact faded.

**What makes it fun.** A ticking bell the player can see and ring; evidence vanishing in front of them
with a lamp to show it; two recovery puzzles that feel like rescues; and a witness they can lean on, at a
price they understand.

## 6. SC5 — "Access Review" (`showcase_deduction_kit`): the physical kit and minigames, every 10b hook

**Framing:** SAFETYNET, find the ENTROPY agents, with **verdict nouns that name a next step**
(orchestrator item 2): `verdictNoun` `{ "guilty": "Refer for interview", "clear": "No further action" }`.
The rule this showcase teaches and the README gains as its worked example: *a profile match justifies a
referral and an interview, never a finding of guilt*. The brief, the debrief's "Why" lines and
`debrief.closingLine` say what the evidence **supported** ("The evidence supported referring Owen Brack
for interview"), never what a person **is**. No combat, no marked clues, `scoring: "completion"`,
success-screen ending (the SAFETYNET row of §9.5, B's, re-proved here).

**Premise.** A prototype lens design from Brightwater Optics (placeholder firm) turned up for sale.
SAFETYNET believes ENTROPY paid someone inside. The client lets the player run its access review for one
evening: four staff with clean-room access, the security desk, the finance stores and the comms closet. The
player has a visitor keycard, an RFID cloner, a lockpick set and a BLE scanner. HaX (phone) is the
SAFETYNET handler; the night guard is the client's.

**Cast (4 suspects, 1 helper NPC, 1 handler).**

| Id | Name | Role | Truth |
|---|---|---|---|
| `sc5_tech` | Nadia Ferro | Lab technician | clear |
| `sc5_facilities` | Owen Brack | Facilities lead | **guilty** (profile "Access") |
| `sc5_finance` | Iris Cole | Finance officer | **guilty** (profile "Exfiltration") |
| `sc5_contractor` | Rupert Dane | Maintenance contractor | clear |
| `sc5_guard` | Sam Tully | Night guard (not a suspect; RFID clone source; key-safe code) | — |
| HaX | HaX | Handler (phone) | — |

**Rooms (5):** security desk (start; the door log, the "Send to HR" outbox), open-plan office (opened by
the start keycard, DL8; two desk drawers, the HR terminal, the network log terminal, the review form),
clean room (BLE sweep), finance stores (RFID reader; money workstation), comms closet (four port maps,
the forensic platform).

**Case.**

| Slot | Clues (count) | Truth |
|---|---|---|
| `badge` "Clean room after hours" | `after_hours` (2), `in_hours` (2) | Brack, Dane after hours; Ferro, Cole in hours |
| `money` "Paid from the outside wallet" | `paid` (2), `not_paid` (2) | Brack, Cole paid |
| `device` "Own device on the lab network" | `own_device` (2), `no_device` (2) | Cole, Ferro own device |

Profiles: **Access** `{ "all": [ {"has":"after_hours"}, {"has":"paid"} ] }`; **Exfiltration**
`{ "all": [ {"has":"paid"}, {"has":"own_device"} ] }`. Each clear member shares one clue with a guilty
one (Dane after hours, Ferro own device).

**Clue sources, hook by hook (each 10b hook in use).**

| Source (minigame / kit) | Hook | Grants or does | Lesson |
|---|---|---|---|
| **Door log** at the security desk (`ops-log`, `door_controller` source of server-held `badge_swipe` rows, game clock; access from Tully's free topic) | — (Phase 10b's preferred door log, §10.4) | all four `badge` cells; the one flaggable anomaly is the cleaner's row (a non-suspect, P3 rule) | an access log records a card, not a person |
| **Clone the guard's badge** in conversation (`rfid`, clone) | **E4** `card_cloned` `cardId` / `cardOwner` | trigger `where: { cardOwner: "sc5_guard" }` sets `sc5_cloned_guard`; HaX: "Tonight the log will say Sam went into the stores. It records a card." | cloning makes the log lie |
| **Emulate it at the finance stores reader** (`rfid`, emulate) | **E4** `card_emulated` `cardId` / `targetId` | trigger `where: { cardId: "sc5_guard_badge", targetId: "sc5_stores", success: true }` sets `sc5_stores_by_clone` (a debrief note); the clue is what the stores hold (S3) | |
| **Two desk drawers**, Cole's and Ferro's (P-d), key lock; the key from the facilities key safe (code from Tully) **or** the lockpick | **E5** `item_unlocked.method` | trigger `on: item_unlocked`, `where: { method: "lockpick" }` sets `sc5_forced_entry` (a consequence, never a clue: HaX's line and a debrief note about chain of custody). Inside: Cole's seed-phrase card (`paid` Cole, second route); Ferro's marketplace receipts (`not_paid` Ferro, second route) | forced entry spoils the chain of custody; the key keeps it |
| **Money workstation** in the stores (`blockchain-explorer` `mixer_match`, P7) | **E10** `stateWrites.onMatched` | each correct deposit-to-withdrawal link writes its own global and grants **one** suspect's `money` cell: Brack paid, Cole paid, Ferro's withdrawal traced to a marketplace refund (`not_paid`, the innocent depositor) | pseudonymous is not anonymous |
| **Payroll print** in the stores (notes pickup) | — | `not_paid` Dane and Ferro (a record clears them, S12) | |
| **Network log** in the office (`log-filter`, account-history lookups) | **E7** record `onOpen` | each account looked up writes `sc5_netlog_<suspect>` and grants that suspect's `device` cell only (per-record, one at a time); the single anomaly flag is the printer's row | |
| **Forensic platform** in the comms closet (`forensic-data-platform`) | **E7** tab `onView`; `showIf` through `global-condition` | viewing the "Wi-Fi associations" tab writes `sc5_wifi_viewed` (one `grant_facts` batch of the four `device` cells); after the cleanup tamper, the purged rows' block has `showIf: "!globalVars.deduction_faded_<f>"` and a twin block "Purged by scheduled clean-up" shows instead (a negated `showIf`; a bare-name `showIf` elsewhere on the page proves back-compat) | |
| **The scheduled clean-up** (timer ~6 min) | — | `deduction_tamper` on a mixed list of `device` cells (P-h); the log-filter rows go via `stateOverrides` | |
| **BLE sweep** of the clean room (`ble-scanner`) | — | the recovery route (DL7): the devices still beacon; grants the `device` cells again | the radio does not forget what the log forgot |

**Verdict channels (each a minigame, each warned):**

| Channel | Hook | How |
|---|---|---|
| **Raise a concern** on the HR terminal (`concern-form` exercise station, prefix `sc5_concern_`) | **E3** | the player picks fact chips and a conclusion chip "Refer <name> for interview"; triggers `on: global_variable_changed:sc5_concern_done`, `condition: "globalVars.sc5_concern_picked_<chip>"`, run `{ "type": "verdict", "kind": "report", "suspect": "<s>" }` — one per picked name (a report may name any number). The form's own feedback carries its conclusion lesson (Q13); the debrief adds no concern-form line. |
| **Isolate a workstation** in the comms closet: four `network-segmentation-map` objects, one per suspect's desk port (P-a, P-d), each needing HaX's sign-off (`auth.itsecVar`, set in HaX's ink when the player asks for authority; never from `deduction_decidable_*`, DL29) | **E12** | a sever writes its `severVar` through `writeGlobal`, so HaX's open chat sees it **live** ("Port's down. That's an act on Owen Brack."); a trigger on the `severVar` runs `{ "type": "verdict", "kind": "act", "suspect": "<s>" }` once |
| **The access review form** on the manager's PC (`coverage-decision-form`, `headerOrg: "Brightwater Optics"`, `submittedVar: "sc5_review_form"`) | **E11** | one section per member, options "Refer for interview" / "No further action"; `completionActions` write `sc5_refer_<s>` (`equalsValue`) and `sc5_review_done`; one trigger runs the S20 `verdict` action naming every referred member (`value: "guilty"`, any number) and every other (`value: "clear"`: the S20 clear verdict). **Reopen** shows the answers read-only and runs nothing again. |
| **Send to HR** outbox at the security desk (`confirm_action`) | — | "Send the review to HR? This closes it." / "Not yet" → `verdict_close` (the S20 action in a `confirm_action`) |

`verdicts`: `allowed: ["report","act","trust"]`, `when: "anytime"`, `reveal: "end"`. `closeHint` and
`closeRoute` point at the outbox. Rigidity `light`, disclosure `brief`, `briefText` "Anyone you refer
will be interviewed. Anyone you don't is cleared." Nudge **on**.

**The "aha".** The door log hands the player Dane, in the clean room after hours. Minutes earlier they
cloned the guard's badge and walked into the stores as him: they know first-hand what the log cannot tell.
Dane is not paid; Brack is. And Cole never went in after hours at all: she did not need to, because her own
phone sat on the lab network. Two members, two different profiles, two referrals.

**What it teaches.** (1) An access log records a card; a clone makes it lie. (2) Pseudonymous money can be
followed, one payment at a time. (3) Forced entry costs the chain of custody. (4) Report through the right
channel, proportionately: a match justifies a referral and an interview, not a finding. (5) Containment
needs authority and is a decision with consequences.

**Parity notes.** Four port maps, four review sections, two drawers (one per truth), the network log and
the forensic tab each cover all four, the mixer has four links; Tully is not a suspect, so his badge and
key-safe code favour no one.

**Bridge-script outline** (`bridge-showcase-kit*.jsonl`):
1. `showcase-kit` (every source): door log; clone Tully (assert `card_cloned` payload `cardOwner`, the
   global); emulate at the stores (assert `targetId`, `success`); drawers by key (no `sc5_forced_entry`);
   mixer links one at a time (assert one cell per link, a wrong link writes nothing); network log lookups
   (one cell per lookup); forensic tab; concern form naming Brack (one `report` verdict; a reopen writes
   nothing new); ask HaX's authority, isolate Cole's port (`act` verdict, HaX's chat updates live);
   review form (Ferro and Dane "No further action" → clear verdicts; reopen read-only, no second action);
   outbox → close; debrief "Why" lines in next-step wording; success screen; `completion` scoring.
2. `showcase-kit-forced`: lockpick Cole's drawer → `item_unlocked.method == "lockpick"` → the note; the key
   route in job 1 proves the other branch.
3. `showcase-kit-cleanup`: let the clean-up fire → the forensic block hidden by the negated `showIf`, the
   "purged" twin shown, the log rows overridden; BLE sweep → cells restored.
4. `showcase-kit-reload`: reload after the review form → still read-only; after a sever → the map reopens
   severed and no second verdict.
5. T10 on bootstrap and reload.

**What makes it fun.** It is the gadget showcase: clone a badge and walk through a door as someone else,
pick a drawer and get told off for it, trace coins through a mixer, sweep a room for phones, pull a network
cable on a suspect with your handler watching. Every gadget gives one clue, and the clues only make sense
together.

**Scope guard.** If the Haiku playtest takes over 12 minutes, split SC5 into `showcase_deduction_kit`
(sources: E4, E5, E7, E10) and `showcase_deduction_channels` (verdict channels: E3, E11, E12), same cast.

## 7. Settings at a glance

| | SC1 board | SC2 verdicts | SC3 favours | SC4 tamper | SC5 kit |
|---|---|---|---|---|---|
| Framing | murder mystery | Eldritch Hacker | SAFETYNET | Eldritch Hacker | SAFETYNET, next-step nouns |
| `verdictNoun` | Poisoner / Cleared | Cultist / Not a cultist | ENTROPY agent / Not an agent | Cultist / Not a cultist | Refer for interview / No further action |
| `guiltyCount` | 1 | — | — | — | — |
| Guilty / suspects | 1 / 4 | 2 / 4 | 1 / 4 | 2 / 4 | 2 / 4 |
| `allowed` | final | accuse, report, act, trust, ko | final | accuse | report, act, trust |
| `when` / `reveal` | final / end | anytime / now | final / end | anytime / end (+ `at: "verdict"`) | anytime / end |
| Rigidity / disclosure | strict / brief | costly / brief | light / **hidden** | costly / brief | light / brief |
| Nudge | **on** (both how-lines) | on | **off** | off | on |
| `retry` | 1 | 0 | 0 | 0 | 0 |
| Attacks | off | **on** (KO) | off (`disableAttacks`) | off | off (`disableAttacks`) |
| Marked clues | — | yes, `markedLabel` "cult sign" | — | — | — |
| Scoring | tasks, `scoreLine` | tasks, `scoreLine` | tasks | tasks | **completion** |
| Ending | conclusion + credits; loss on declined retry | win / loss, two music entries, credits conditions | conclusion + credits | conclusion + credits | success screen |
| Witness with influence | Mrs Ashdown | Mr Dunmore (lose-able ally) | — | Pip Arden (press, `reports`) | — |
| Handler | Inspector Dace (phone) | HaX | HaX | HaX | HaX |

Every showcase: `--strict-social` clean, DL31 (truth only) and DL33 quiet, DL32 cell ids by suspect and slot,
neutral conclusion header, credits `headerText` on every entry, neutral `creditsOverlay.ticker`, a warned
close, T10 (no hidden truth on bootstrap, outcome parity between bootstrap and ink) checked by its bridge.

## 8. Coverage table

Every §9.5 row (in the plan's order) and every 10b hook, mapped to the showcase(s) that use it. "All" means
all five. A row the fixtures already cover is still mapped, so the showcases alone prove every feature.

| §9.5 row | Showcase(s) |
|---|---|
| S16 schema, fact field, case-file mode | All |
| Clue from what a lock hides | SC1 (will, briefcase, vanity case), SC3 (parcel book), SC4 (laptops), SC5 (drawers, stores) |
| S17 `has` with count elimination | SC1, SC3, SC4, SC5 |
| S17 pigeonhole step | SC1 (Thorne's place at nine; his motive after the will) |
| S17 `not` | SC1 (first clause of the Poisoner rule) |
| S17 `markedAtLeast` | SC2 (Lamplighter) |
| S17 `any` | SC1 (will or business) |
| More than one guilty | SC2, SC4, SC5 |
| S18 triggers: global change | SC4 (Pip's report), SC5 (concern form, review form, severs, `onMatched`, `onOpen`, `onView`) |
| S18 triggers: pickup | SC1 (coffee slip), SC5 (payroll print), SC3 (errand items) |
| S18 triggers: fingerprint | SC4 (chalice), SC2 (glass) |
| S18 `fingerprint_collected` `identified: false` | SC4 (Pip's fallback), SC2 (the curator's) |
| S18 `card_cloned` / `card_emulated` | SC5 (E4 keys in `where`) |
| S18 `room_entered` | SC1 (`sc1_study_seen`) |
| S18 `condition` | SC2 (`onClose` rite strength), SC4 (faded routes), SC5 (concern picks) |
| `triggerOnInteract` grant | SC1 (keypad panel), SC2 (CCTV monitor) |
| S19 `#grant_fact` | SC1, SC2, SC4 (witnesses) |
| S19 `#verdict:accuse` (own story and named) | SC2 (both), SC4 (own story) |
| S19 `#verdict:act:<s>` from a handler's thread | SC2 (have the key seized) |
| S19 `#verdict:report:<s>` and `#verdict_close` | SC2 (HaX's list, going down), SC4 (`#verdict_close`) |
| S19 `#deduction_favour` | SC3 (both favours) |
| S20 `verdict` action (any number) | SC5 (review form; concern-form triggers; nsm severs) |
| S19 `#verdict:trust` / S20 `verdict` `value: "clear"` | **SC2** (`#verdict:trust:<s>` via the curator; right and wrong vouches), **SC5** (review form "No further action") — first worked example; orchestrator item 1 |
| S20 `grant_facts` (one batch toast) | SC1 (photo, keypad log, will), SC3 (floor plan), SC5 (Wi-Fi tab) |
| S20 `deduction_tamper` `emptyText` | SC4 (a bell with nothing left to take) |
| S20 `verdict_close` in `confirm_action` | SC5 (Send to HR outbox) |
| S20 `deduction_tamper` | SC4 (bells, press, report, wrong accusation), SC2 (escalation), SC3 (backfire), SC5 (clean-up) |
| S20 `remove_item` | SC3 (favour items) |
| S21 multiple names in one report | SC2 (HaX's list), SC5 (concern form) |
| S20 `fail_mission` | SC1 (declined retry), SC2 (loss in the Undercroft) |
| S20 `reveal_hostiles` | SC2 (acolytes, the lamplighter role) |
| S20 `lose_ally` | SC2 (the curator at two wrong calls) |
| Favour `reward` | SC3 (route, intel, item, for guilty and clear alike) |
| S5 outcome globals read by a gate after the case | **SC2** (`deduction_wrong_calls`, `deduction_missed` → `sc2_rite`, foes, the Undercroft door) |
| Server-earned cell route (`revealsFacts` on an item) | SC2 (cloakroom tickets on a KO) |
| Press a wary witness | **SC4** (Pip) |
| `guiltyCount` | **SC1** |
| DL31 and DL33 quiet | All |
| S21 KO verdict (anytime / final) | SC2 (anytime); `final` KO stays fixture D's |
| S21 first-punch warning, KO reconcile on load | SC2 |
| S21 reveal now / end | SC2 now; SC1, SC3, SC4, SC5 end |
| S21 `at` override | SC4 (`at: "verdict"` on the wrong-accusation tamper) |
| S21 per-suspect stakes, escalation | SC2 |
| Forced warned close from escalation, with a path to the ending | SC2 (`showcase-verdicts-out`) |
| S21 favour with errand and backfire | SC3 |
| S21 nudge on / off | on: SC1, SC2, SC5; off: SC3, SC4 |
| S21 `closeHint` | SC2, SC4, SC5 |
| `closeRoute` footer | SC1, SC2, SC4, SC5 |
| `markedLabel` | SC2 |
| Mission framing through `strings` | SC1, SC2, SC4 |
| A one-way release | SC3 (Lunt) |
| `debrief.notes` | SC2 (outcome kinds), SC3 (release), SC5 (forced entry, stores by clone) |
| A `reports` band | SC4 (reachable in play by pushing Pip; the bridge also sets it from the console) |
| A favour gated on a clue the player works for | SC3 (`unlockFact` the `desk` cell from the floor plan, not a want) |
| Nudge how line (card / count) | SC1 (both) |
| Warned close | All |
| S21 `solvedTask` completed / skipped | SC1, SC2, SC4 (right and wrong bridge jobs) |
| S21 `retry` | **SC1** |
| `reveal_hostiles` on a foe whose room has not loaded | SC2 (Undercroft) |
| S21 KO reconcile, debrief "Why" lines on right calls | SC2 (KO), All ("Why") |
| A loss in honest credits (two music entries) | SC2 |
| Stops brought forward by the player | SC4 (ring the bell), SC1 (phone the inspector) |
| DL8 counting a door the start keycard opens | SC5 (the office) |
| S22 board marks, profile picker, reasons | All (SC1 leads) |
| S22 final call (`requiresAll`, `requireGlobal`) | SC1 (both), SC3 (`requiresAll`) |
| S22 debrief: already held, settling clue with place, Not named, favours, destroyed evidence | SC1 (held, settling, Not named), SC3 (favours), SC4 (destroyed) |
| Stakes disclosed / hidden | disclosed: SC1, SC2, SC4, SC5; hidden: SC3 |
| Rigidity | strict SC1; costly SC2, SC4; light SC3, SC5 |
| Witness with influence cost and thresholds | SC1, SC2, SC4 |
| No-combat held item (`#give_item`) | SC3 (Halloway's guest card) |
| Physical puzzles as sources | All (SC5 leads: RFID, lockpick, BLE, door log) |
| An `osint` route as a second route (P1) | SC3 (forum, the shared handle), SC2 (Society forum) |
| A minigame's own global as a trigger route | SC5 (forensic `onView`, log-filter `onOpen`, mixer `onMatched`) |
| A case display outside the board (`command_board`, P11) | SC4 (Pip's vigil log; plus alarm-panel lamps) |
| The pass slot deciding someone | SC1 (Lark) |
| Unique-item choice | SC2 (the Undercroft key) |
| SAFETYNET framing, no marked clues, no combat, success-screen ending | SC5 (SC3 without the success screen) |
| Scoring `completion` / `tasks` (`scoreLine`) | completion: SC5; tasks + `scoreLine`: SC1, SC2 |
| Neutral conclusion header, credits `headerText`, neutral ticker | All |
| Credits conditions (ending flags) | SC2 |
| S23 lints | All (`--strict-social`) |
| S24 board from `#trigger_minigame`; debrief through the registry | SC1 (Inspector Dace's call) |
| S25 authoring notes, DL25, `shredder` schema entry | SC1 (DL25 quiet: the keypad grant is on a plain panel), SC4 (shredder bin) |
| DL26 to DL29 | All quiet; SC2 and SC5 devices never armed from `deduction_decidable_*` (DL29) |
| DL30 | All quiet (every cell's routes declared); the negative case stays in the validator |
| DL32 | All (cell ids by suspect and slot; SC2 hidden foes by role; no one-suspect outcome condition) |
| T10 no hidden truth | All (each bridge's bootstrap step and reloads) |
| Server routes live (`deduction/verdict`, `deduction/close`, `deduction/favour`) | SC2 (verdict, close), SC3 (favour), SC5 (verdict, close) |
| Phase 10b (E3 to E12) | SC5 (E3, E4, E5, E7, E10, E11, E12), SC2 (E6) |
| S21 Finish under the engine's ending warning | **SC1** (the optional letter task) |

| 10b hook | Showcase | What uses it |
|---|---|---|
| **E3** concern-form picked globals | SC5 | report triggers on `sc5_concern_done` with `globalVars.sc5_concern_picked_<chip>` |
| **E4** RFID ids in payloads | SC5 | `card_cloned` `where: { cardOwner }`; `card_emulated` `where: { cardId, targetId, success }` |
| **E5** unlock `method` | SC5 | `item_unlocked` `where: { method: "lockpick" }` against the key route |
| **E6** esd-pushbutton `activatedVar` | SC2 | four seal levers; reopen shows pressed, no authored `set_global` |
| **E7** log-filter record `onOpen` | SC5 | per-account network-log lookups, one cell each |
| **E7** forensic tab `onView`, `showIf` via global-condition | SC5 | the Wi-Fi tab grant; the negated `showIf` purge block; a bare-name `showIf` kept |
| **E8** log-filter columns | none (**skipped**, not built) | the door log is `ops-log` (SC5); no showcase needs a visitor or ledger log in log-filter. Backlog. |
| **E10** mixer `onMatched` | SC5 | one cell per correct link, an innocent depositor |
| **E11** coverage form `submittedVar`, `headerOrg` | SC5 | the access review form; reopen read-only, no second action |
| **E12** nsm through `writeGlobal` | SC5 | four port maps; the handler's chat sees the sever live |
| Orchestrator item: `trust` verdict | SC2, SC5 | the README's "no fixture yet" note gets SC2's vouch as its example |
| Orchestrator item: next-step nouns | SC5 | the README's "no fixture yet" note gets SC5's nouns and debrief wording as its example |

No row is empty.

## 9. Build order and parallel work

**Per showcase, the work splits into five steps.** Step 1 is the only one that needs the design pen; steps
2 and 3 run in parallel on the frozen case sheet.

1. **Case sheet** (Opus, ~1 short file per showcase at
   `planning_notes/.../deduction/showcase/SC<n>_CASE_SHEET.md`): every id (people, facts, cells, globals,
   triggers, objects, rooms, items), each fact's text and route list, the truth, the VAR list each ink
   story declares, every tag each story emits, every trigger and its `where`, the parity checklist
   filled in. This is the **contract** between the data and ink agents.
2. **Data agent** (Sonnet): `scenario.json.erb` (rooms, objects, `social` block, `triggers`, timers,
   objectives), `mission.json`; runs the validator with `--strict-social`, door alignment, the dungeon graph.
3. **Ink agent** (Sonnet; Opus does the voice pass on the suspects' lines): `ink/*.ink` and compiled JSON;
   dialoguelint, inkcheck, loopcheck; the blind tone and mechanics read (P-a to P-g) with numbers recorded.
4. **Bridge agent** (Sonnet): `tools/playtest/se/bridge-showcase-<topic>*.jsonl` and the job lines in
   `run-suite.sh` (shared file: through its owner, §10.3, as exact text in the report).
5. **Playtest** (Haiku 5.5; a stuck claim re-run on Sonnet), then a review round (opus55 per the playtest
   model split) and fixes.

**Order across showcases.**

| Wave | Work | Why |
|---|---|---|
| W1 | **SC1** end to end (case sheet → data ∥ ink → bridge → playtest) | the simplest; proves the `showcase_deduction_*` directory, the `testing` collection row, the run-suite wiring and the T10 bridge step that the other four copy |
| W2 | Case sheets for **SC2, SC3, SC4, SC5** (one Opus agent each, in parallel) | design only; no shared files |
| W3 | Data ∥ ink for SC2 to SC5: **eight agents** (four data, four ink), all in parallel; each owns only its own directory | the case sheets are the contract, so data and ink need not wait for each other |
| W4 | Bridges for SC2 to SC5 in parallel; one agent collects the four `run-suite.sh` job lines for the owner | `run-suite.sh` is the one shared file |
| W5 | Playtests (Haiku) in parallel, then reviews, fixes | |
| W6 | Docs: the README "Deduction cases" gets the `trust` (SC2) and next-step-noun (SC5) worked examples, replacing "no fixture does this yet"; §9.5 gains a "Showcases" column (plan owner); `docs/IDEAS_BACKLOG.md` keeps E8 | owners: the orchestrator (README, P10-X2's slot), the plan owner (§9.5) |

SC5 is the largest; if W5 runs over, apply its scope guard (§6) and split it. SC2 depends on the hidden-foe
reveal (§5.7) and the KO reconcile already shipped; SC5 depends on every 10b packet (all landed).

**Shared files and owners.** `tools/playtest/se/run-suite.sh` (job list), `README_scenario_design.md`
(Fixture examples slot), the plan's §9.5, and the Hacktivity mission rows for the `testing` collection
(through `tools/playtest/ensure-mission-rows.rb` or the swap script per plan §2, never `db:seed`). Nothing
else is shared: each showcase owns its directory and its bridge files.

## 10. Open points for review

1. SC2 is the busiest scene (seven verdict channels). If its playtest runs past 10 minutes, drop the
   named-accuse route (the curator) first; everything else is unique to SC2.
2. SC3's `light` rigidity with a backfire tamper and hidden disclosure: DL9 decides whether `costly` is
   required; the case sheet takes whatever the validator says and records why.
3. SC5's four port maps and SC2's four seal levers are the price of mechanics parity (P-a, P-d). A single
   device naming one fixed suspect would be a tell.
4. Eldritch society names (Pale Lantern Society, Chapter of the Grey Bell) are placeholders until the
   universe-bible pass (S13).
5. E8 stays skipped: no showcase needs log-filter column overrides.
