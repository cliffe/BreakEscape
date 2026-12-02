# Eldritch Hacker lodge: deduction mission plan (rev 1)

Status: **plan only, revised after review round 1** (`reviews/EH_LODGE_R1.md`; its "Round 1 outcomes" maps
every finding to a section here). No game files are written by this plan. Working title **"Members'
Night"** (placeholder). Written against the deduction plan (`DEDUCTION_IMPLEMENTATION_PLAN.md`, "the
plan") as amended by the user's sign-off (`SIGNOFF_ANSWERS_2026-12-02.md`, S1 to S20). Section numbers
such as §3.4 are the plan's.

The bar: **fun, engaging and fair, not hard.** Players should feel clever, find their own way in, and
enjoy the cosmic-horror flavour. Every name is a placeholder until the universe-bible pass.

**What changed in rev 1, in one paragraph.** The open rooms now decide no suspect guilty (B1: the vestry
print route, the AV recording and the Oduya phish all moved behind a lock). The case is smaller: 17 cells
(was 20), 40 routes plus 5 favours (was about 60), 9 NPCs (Ana cut), no timers, no mid-case fight, no
re-locking, no combination chest, no BLE scanner. Every suspect has the same mechanics (§2.2), every bag
has the same lock (§5.2), feeds are hints only, tampering happens only when the player presses a witness
or names an innocent (§9), and the handler's sigil choice is written for all five suspects alike (§8.3).

Contents: 1 Premise and stakes · 2 Cast and mechanics parity · 3 Rooms · 4 The case · 5 Clue routes and
the DL8 check · 6 Needs, levers and kit · 7 Favours · 8 Verdicts and close · 9 Tamper and recovery ·
10 Stakes and the end game · 11 Ending and debrief · 12 Learning aims · 13 Walkthroughs · 14 What makes
this fun · 15 Gaps · 16 Risks · 17 Open decisions · 18 Later (cut from v1).

---

## 1. Premise and stakes

**The place.** The **R'lyeh Society for Oceanic Antiquities** (placeholder) is a respectable learned
society with a lodge in a converted Victorian seamen's chapel on a cold stretch of coast: lectures, a
library, a bar, a members' forum and a door system a volunteer installed. Inside it meets **the Drowned
Star** (placeholder), a Cult of Cthulhu that uses the Society as its public face. The Society outside and
the cult inside gives the "who here is really one of them?" question (the user's "Cult of Cthulhu and/or
Society").

**The night.** The Society's open Members' Night. A guest lecture on drowned reefs is running in the Great
Hall, the bar is open, new members are being shown round. At **21:13**, when the tide turned, the
handler's sensor saw the vestry door open. Tonight, at low water, the inner circle means to hold a rite in
the flooded undercroft. The player arrives at 21:30 (`gameClock` start "21:30", rate 1).

**The player** is a SAFETYNET Eldritch Hacker field agent posing as a prospective member, with a phone to
the handler (placeholder: a new Eldritch Hacker handler), a lockpick set, a fingerprint kit, an RFID
cloner and a field notebook (the board).

**The job.** Five members are under suspicion. The handler's field brief (the profile card) says what
marks one of the circle. Find who fits, name them, then go down and stop the rite.

**Stakes, told up front** (`disclosure: "brief"`, `rigidity: "costly"`, the Eldritch Hacker default, S5).
They say exactly what the server counts (§10, `deduction_case.rb:349`): `briefText` "Every innocent you
name warns the circle and brings the tide in sooner, and what rises will be stronger for it. Vouch for a
cultist and they walk into the circle. Every cultist you name is one fewer voice at the rite."

---

## 2. Cast and mechanics parity

Varied in heritage, age and look; no type cast to guilt. Each suspect has a harmless secret they would
rather you did not find, so evasiveness never signals guilt.

### 2.1 Suspects (`social.deduction.suspects`)

| Id | Name, age, heritage, look | Role at the lodge | Secret | Truth |
|---|---|---|---|---|
| `ded_l_quayle` | **Prof. Harriet Quayle**, 68, white English; silver bob, tweed, cane with a silver head | Society chair; introduced the speaker, then retired to the library (m7) | Standing down as chair (true, and cover) | **Cultist**: Sworn (the sigil), also Tidemarked |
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
| Ink beats | An opener; **three small-talk topics, all free, none grants**; one **"show me"** (free the first time, grants exactly one cell: a true thing you see); one **refusal** of the same shape ("What's in the bag?" → a polite no); a favour ask; a trust beat; an accusation knot; a wary branch |
| Influence | Same starting influence (50) and the same costs; caught snooping −15 for any of them |
| Wary path | Each turns wary when caught at their post (`npc_caught_at_post`, all five fire it) and has the same wary lines count; a wary suspect still shows and still asks the favour |
| Witness topics about them | **Exactly one** witness topic per suspect, charged the same, granting one cell (Kwame → Quayle's tattoo, Kwame → Wrona's terrace, Gwen → Hargreaves's vestry corridor, Siobhan → Menon's DeepOne, Siobhan → Oduya's DeepOne) |
| Bag | One bag each, the **same brass luggage lock** (lockpick), in an open room, reachable in one needs window (§5.2) |
| Needs window and lever | One natural needs rhythm that takes them from their bag, and **one player lever** each (§6.1) |
| Favour | One each, errand in the cloakroom, a reward for all, a backfire only on the guilty (server-held) (§7) |
| Verdict routes | The same five kinds through the same routes (§8.1) |
| Credits and debrief | One line per outcome for every member (DL32(c)) |

Allowed differences, none aligned with guilt: cell count (Quayle 4, Wrona 4, others 3: one guilty and one
innocent each way, DL21 quiet); a phone on the charging shelf (Oduya and Hargreaves: one each way); the AV
laptop (Menon only, innocent); `unlockFact` slot of the favour (§7: guilty {online, where}, innocent
{online, online, where}). Reviewers check every suspect's row against this table (npc-dialog-review:
line counts, register, topic counts, which beats grant).

### 2.3 Witnesses and others

| Id | Name, age, heritage, look | Post | Job in the case |
|---|---|---|---|
| `ded_l_steward` | **Gwen Pryce**, 63, Welsh; cardigan, keys on a ribbon | Foyer desk and cloak hatch | Witness (Hargreaves's topic); keeper of the cloakroom; lever target |
| `ded_l_barman` | **Kwame Mensah**, 41, Ghanaian British; waistcoat | Bar (servery folded in) | Witness (Quayle's and Wrona's topics); points out glasses to dust; can be pressed (§3.3) |
| `ded_l_secretary` | **Siobhan Doyle**, 36, Irish; headset, staff RFID card on a clip | Secretary's office | Witness (both DeepOne topics); gatekeeper (P10); her card is cloneable, her print is enrolled |
| `ded_l_handler` | The handler (phone NPC, placeholder) | Player's phone | Brief, reports, the sigil choice, the warned close |

Witnesses are `koImmune: true` (DL6). Hidden hostiles, named by role (DL32(b)), all away from the social
rooms: `ded_l_robed_doorman_1`, `_2` (vestry stairs), `ded_l_robed_figure_1`, `_2` (undercroft), and the
three manifestations (§10).

---

## 3. Rooms

Eight rooms plus the end-game undercroft, crossable in under a minute. Five are open from the start (the
opening rooms of DL8); three are behind a lock the player chooses how to beat.

```
                 [ Vestry ]──stairs──▶[ Undercroft ] (end game)
                     │ biometric reader          ▲
                     │                           │ sea door (Wrona's favour reward)
 [ Library ]──[ Great Hall ]──[ Bar ]──[ Terrace ] (outdoor)
                     │
 [ Secretary's ]──[ Foyer ]──[ Cloakroom ]
   office (RFID      (start)    (hatch: lockpick or Gwen's keys)
   or keypad)
```

| Room | Open? | What is here |
|---|---|---|
| **Foyer** (start) | Open | Gwen's desk and cloak hatch; the board (`case-file`, `mode: "deduction"`); the guest PC (`mail_terminal`, phishing and landing page); the lodge phone (rings the office; the pretext call); the fuse board (m9); the notice board (alarm company name; a harbour-pilots photo) |
| **Great Hall** | Open | The lecture; Menon's AV desk with the AV laptop (password-locked) and his laptop bag |
| **Bar** | Open | Kwame; glasses to dust; the kettle (tea and coffee needs); the phone charging shelf (Oduya's and Hargreaves's phones); Oduya's briefcase at her stool; Wrona's duffel at his |
| **Terrace** | Open | Smokers' bench (`fresh_air`); the locked sea door down to the undercroft |
| **Library** | Open | Catalogue PC (`osint-workstation`: the forum and "Tidings"); Quayle's armchair and handbag; Hargreaves's desk and tote; the copier |
| **Secretary's office** | **Locked**: RFID (Siobhan's card) or keypad | Siobhan's PC (membership roll); the door controller (`ops_log_terminal`) |
| **Cloakroom** | **Locked hatch**: lockpick, or Gwen's keys | The five favour errand items (§7). No evidence |
| **Vestry** | **Locked**: biometric reader (enrolled: Quayle, Menon, Siobhan) | The reader's own log panel; the robing chest (officers' robes, unlocked inside); the Codex lectern (lore, §14); stairs down (opened at close) |
| **Undercroft** | End game only | The rite; hidden manifestations and robed figures; the tide gate (`esd-pushbutton`) |

Foyer, Hall, Bar and Library are always-loaded neighbours for the needs system. The office and vestry are
`needsPrivateTo` Siobhan and nobody (no suspect has a vestry routine: a routine there would ship and point
at its owner). Lighting: warm hall and bar, motion-sensor office, cold flickering vestry, undercroft lit by
the rite and the player's lamp.

---

## 4. The case: board settings

```jsonc
"deduction": {
  "title": "Members' Night",
  "verdictNoun": { "guilty": "Cultist", "clear": "Not a cultist" },
  "markedLabel": "cult sign",
  "suspects": ["ded_l_quayle", "ded_l_menon", "ded_l_oduya", "ded_l_wrona", "ded_l_hargreaves"],
  "slots": [
    { "id": "where",  "label": "Where they were when the vestry opened (about 21:13)", "perSuspect": "exactlyOne" },
    { "id": "online", "label": "Who they are online", "perSuspect": "exactlyOne" },
    { "id": "have",   "label": "What they have",      "perSuspect": "oneOrMore" }
  ],
  "guiltyCount": null,           // D2
  "nudge": true,                 // D3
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
(`lodge_<s>_where`, `lodge_<s>_online`, `lodge_<s>_have_<n>`, DL32(a)). Cut from rev 0: the USB, the loupe
and the ward charm (§18).

### 4.2 Profiles (S2's "always guilty" combinations)

| Id | Label | Text (brief and board) | Rule |
|---|---|---|---|
| `sworn` | Sworn | "Anyone who carries the Drowned Star sigil is sworn to the circle." (m2: no number) | `{ "has": "drowned_sigil" }` |
| `scribe` | Scribe | "Anyone who posts as DeepOne **and** holds a leaf of the Codex, or a copy of one. The DeepOne login has been shared, so the handle alone proves nothing." | `all` of `posts_as_deepone`, `codex_leaf` |
| `tidemarked` | Tidemarked | "Anyone with the wave tattoo who was at the vestry door around 21:13, when it was opened." | `all` of `wave_tattoo`, `at_vestry` |

The user's three S2 examples. Each two-sign profile has an innocent partner-holder (Menon the handle,
S16; Wrona the tattoo; Hargreaves the leaf), so one match never proves anything.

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
  name brings the tide in sooner." (begins with §6.3's Text, DL9). `noBlameAllRight` "Every name matched the
  evidence. The circle is short of voices tonight." `noBlameWorkedOut` "You saw them for what they were.
  Naming them is what stops them."
- **Scoring** `tasks`; `solvedTask` `lodge_case_solved`; `scoreLine: true`.

---

## 5. Clue routes and the DL8 check

Rules: at least two routes per cell through different systems; clues come from **what a lock hides**,
not the unlock (S3); **truth only** (S12): a suspect's own claim or post never grants. A suspect may
*show* you a true visible thing (§3.2), and a record they made that is evidence in itself (a timestamped
photo) may grant, as the sigil-in-a-photo case of S12. Feeds carry hints and PIN material only (D8 (b)).

Systems: **T** witness topic · **S** "show me" · **C** container or pickup (`revealsFacts`) · **P** a PC or
laptop · **Ph** a phone left on the shelf · **O** OSINT (catalogue PC, post metadata) · **M** phishing →
found-account mailbox highlight · **L** the door controller · **B** the vestry reader's own panel ·
**R** records (membership roll, printout) · **Fv** favour.

### 5.1 Route table (40 routes, plus one favour per suspect)

| Cell | Clue | Routes | Opening? |
|---|---|---|---|
| Quayle where | at_vestry | **L** door log: vestry reader "print accepted: H. Quayle, 21:13" (office) · **B** vestry panel, same row (vestry) | No |
| Quayle online | own_name | **O** her signed forum posts · **R** membership roll (office) | Yes (O) |
| Quayle have | wave_tattoo ✦ | **S** she rolls back a cuff · **T** Kwame: "Saw it when she rinsed a glass" | Yes |
| Quayle have | drowned_sigil ✦ | **C** her handbag: a sigil ring (library; tea window) · **C** robing chest: her name-taped robe, the sigil embroidered under the collar (vestry) (m1) | No |
| Menon where | in_hall | **L** door log: hall door, his card in at 21:02, out 21:40 · **P** AV laptop recording: him at the desk at 21:13 (password) | No |
| Menon online | posts_as_deepone ✦ | **S** shows his forum admin page · **T** Siobhan · **R** moderation printout on the copier (his print habit) · **M** his mailbox after the forum-host lure | Yes |
| Menon have | lodge_keys | **C** his laptop bag (AV desk; projector window) · **P** AV laptop: the key-safe app, "spare set: R. Menon" | No |
| Oduya where | in_hall | **L** door log: hall door, her card in 21:05 · **Ph** her phone: front-row selfie stamped 21:13 | No |
| Oduya online | posts_as_deepone ✦ | **S** shows her sale notices posted as DeepOne · **T** Siobhan · **R** the printout: "DeepOne 21:30 from DELPHINE-PHONE" · **O** the live post's device metadata (§14, fun 1) | Yes |
| Oduya have | codex_leaf | **C** her briefcase (bar stool; her terrace window) · **Ph** her phone: the insurer's note "leaf 213 travels with you tonight" · **M** her mailbox after the collector's lure (needs her private address, only on the membership roll: route `room` = office, `_why`) | No |
| Wrona where | on_terrace | **T** Kwame: "Tomasz was out with his pipe when the clock chimed" · **L** door log: terrace door out 21:05, in 21:20 | Yes (T) |
| Wrona online | not_on_forum | **O** the forum directory has no account for him · **R** roll: "Online: none" | Yes (O) |
| Wrona have | wave_tattoo ✦ | **S** he pushes up a sleeve · **R** the harbour pilots' photo on the foyer notice board | Yes |
| Wrona have | hip_flask | **C** his duffel (bar stool; pipe window) · **C** set down on the terrace bench while he lights his pipe (a pickup in his `fresh_air` window, M12) | Yes (bench) |
| Hargreaves where | at_vestry | **T** Gwen: "Asked me for the loo at ten past, came back up the vestry corridor white as a sheet just after the quarter-past chime" · **Ph** her phone: "creepy door!!" photo of the vestry door, stamped 21:14 | Yes (T) |
| Hargreaves online | own_name | **O** her forum posts · **R** roll | Yes (O) |
| Hargreaves have | codex_leaf | **S** she shows her photocopy proudly · **C** her tote (library; coffee window) · **Ph** her phone: a photo of the photocopy | Yes (S) |

Every cell has two or more routes through different systems except Wrona's flask (two containers, one
locked and one a needs-window pickup, plus his favour: accepted, a `_why` on the route). Every cell has a
server-earned or checked route (DL30). The door-log flag grants Quayle, Menon, Oduya and Wrona `where`
at once (G8); each grant carries `condition: "!globalVars.deduction_faded_<cell>"` (§9). Hargreaves is
not on the door log: her print is not enrolled, so the vestry row reads "print not enrolled, 21:14" and
names nobody (M2). The log's one flagged anomaly is a non-suspect row: the caretaker's card at the vestry
corridor and the sea door one minute apart (a card is not a person; the vestry rows are prints, and the
player has just lifted one: a print is not a person either).

**Phishing** uses the SE mail client on the foyer guest PC. A landed lure gives a found account; the clue
is a highlight in the mailbox (S3). Menon's lure (forum-host renewal with a landing page) needs no prep
and grants only `online` cells. Oduya's (a collector's enquiry) needs her private address from the
membership roll (office) (G2). Neither lure is a guilt test.

### 5.2 Lock parity and comparable items (M5, DL32(f))

Every suspect has one bag with the **same brass luggage lock** (the Society hands them out at the door), in
an open room, opened by the lockpick in that owner's needs window: Quayle's handbag (library armchair),
Menon's laptop bag (AV desk), Oduya's briefcase (bar stool), Wrona's duffel (bar stool), Hargreaves's tote
(library desk). Container names are neutral ("Handbag", "Laptop bag", "Briefcase", "Duffel", "Tote");
item names inside are neutral ("Ring", "Robe"), the meaning lives only in withheld `revealsFacts` text
(m12). Every suspect `itemsHeld` one "Member card" and nothing else; the two phones on the charging shelf
are placed `phone_friendface` objects (one guilty owner, one innocent; m6), each PIN-locked with three
tries and a lockout until the owner next leaves it (P12). The other three phones stay in pockets.

### 5.3 The DL8 check (opening set as DL8 defines it; the simulator confirms)

**Opening places:** Foyer, Hall, Bar, Terrace, Library, the witnesses, every "show me", OSINT, the
printout, Menon's lure, the terrace-bench pickup. **Closed places:** office, vestry, cloakroom, the five
bags, the two phones, the AV laptop.

**Opening facts (11):** Quayle tattoo, own_name; Menon DeepOne; Oduya DeepOne; Wrona tattoo, flask,
terrace, not_on_forum; Hargreaves vestry, leaf, own_name.
- Hargreaves: her one `have` cell is the leaf, so no sigil and no tattoo; own name, so not Scribe → **clear**.
- Wrona: `have` full, no sigil; terrace fails Tidemarked; not on forum → **clear**.
- Quayle (tattoo, where unknown, one hidden `have`), Menon and Oduya (DeepOne, hidden `have`): open.
  Hidden `where` (Quayle, Menon, Oduya) against {vestry 1, hall 2} and hidden `have` (Quayle, Menon,
  Oduya) against {sigil, leaf, keys}: no pigeonhole forces anything.
- **2 decided, 0 guilty, 3 open (≥ ceil(0.5 × 5)): DL8 passes with no `allowEarly`.**

**Each closed place alone** (DL8's ⚠️ fires if one decides everyone; none does):

| Place | Adds | Decides |
|---|---|---|
| Office | four `where` rows | Quayle guilty (Tidemarked); Menon and Oduya open (the sigil, leaf and keys are still unplaced) |
| Vestry | Quayle and Hargreaves `where`, the sigil | Quayle guilty; Menon, Oduya open ({leaf, keys}) |
| Quayle's handbag | sigil | Quayle guilty; Menon, Oduya open |
| Oduya's briefcase / phone | leaf (phone: also `where`) | Oduya guilty; Quayle, Menon open ({sigil, keys}) |
| Menon's laptop bag | keys | Menon clear; Quayle, Oduya open |
| AV laptop | Menon `where`, keys | Menon clear; Quayle and Oduya split {vestry, hall}: open |
| Cloakroom | favours whose `unlockFact` is opening: Quayle, Wrona, Hargreaves (§7) | Quayle guilty; Menon, Oduya open |
| Wrona's duffel, Hargreaves's tote and phone | nothing new | — |

The rule that keeps this true: **no single place may place two of {sigil on Quayle, keys on Menon, leaf
on Oduya}**, or the third falls by count. Watch points for the simulator: an opening route to Oduya's
`where` plus the AV laptop would force Quayle to the vestry and pin everything; no witness may speak to
Oduya's or Menon's `where`.

**Pairs** (not linted, for pacing): office + any bag of Quayle, Oduya or Menon decides four or five; the
"check the counts" moment comes when sigil and both leaves are placed and Menon's one cell can only hold
the keys (§13.2).

---

## 6. Needs, levers and kit

The user's brief: a flexible approach to drawing NPCs away from their bags and PCs. Levers over
schedules: the player can cause every window, and the natural rhythm opens them for the patient. Needs
are rhythms that open windows; nothing is lost by waiting (D18).

### 6.1 People table (one natural window and one lever per suspect, §2.2)

| NPC | Post (`needsHome`) | Leash | Needs | Window | Player lever |
|---|---|---|---|---|---|
| Quayle | Library armchair (handbag) | Library, Bar, Hall | `tea` (bar kettle) | Handbag; her sherry glass left on the bar (dust) | Ask Kwame to put the kettle on for the Professor: she walks to the bar (m3) |
| Menon | AV desk (laptop bag) | Hall, Library, Bar | `caffeine`, `print` (copier), `social_media` | Laptop bag; the printout; his coffee cup (dust) | **Trip the projector** at the fuse board in the foyer: he walks to it |
| Oduya | Bar stool (briefcase; phone on the shelf) | Bar, Terrace, Library | `fresh_air`, `social_media` | Briefcase and phone | Put out the Society's first-edition catalogue in the library (`interests: books` magnet) |
| Wrona | Bar stool (duffel) | Bar, Terrace | `fresh_air` (pipe, often) | Duffel; the flask on the bench | Tell him the harbour office rang the lodge phone: he goes to the foyer |
| Hargreaves | Library desk (tote; phone on the shelf) | Library, Hall, Bar | `caffeine`, `social_media` | Tote and phone | Ask her to fetch a reference from the stacks (a mapped break) |
| Siobhan | Office PC | Office, Bar, Foyer | `tea` | Office empty (door shuts behind her) | **Ring her desk phone** from the lodge phone: she walks out to see who rang; her mug (dust) |
| Gwen | Foyer desk | Foyer, Bar | `tea` | Hatch unattended (lockpick) | "I'll mind the desk": she hands you her keys (only while `!eh_circle_warned`, §10) |
| Kwame | Bar | Bar | none | — | — |

**Caught snooping.** All five suspects and Siobhan fire `npc_caught_at_post`: a short bark, −15 influence
with that NPC, the wary branch. Never a lost clue, never a tamper, never a verdict.

### 6.2 The physical kit

| Device | Job |
|---|---|
| Lockpick | The five bags; the cloak hatch |
| Fingerprint kit | Lift Quayle's (sherry glass), Menon's (coffee cup) or Siobhan's (mug) print: any of the three opens the vestry |
| Biometric reader | Vestry gate; its own panel is a clue source (lesson: a biometric log names a print, and prints can be lifted, M2) |
| RFID cloner | Clone Siobhan's staff card in conversation; emulate at the office (m10) |
| Keypad | Office, second route: the code from a pretext call to Siobhan (prep: the alarm company's name on the foyer notice board), or Menon's favour |
| Door controller (ops-log) | Office: four `where` cells; flag the caretaker anomaly |
| Phone PIN | Oduya's (her shop's founding year, from Tidings) and Hargreaves's (her cat's birthday, from Tidings) |
| AV laptop password | From Menon's laptop bag (a card in the pocket) or Oduya's favour reward |
| esd-pushbutton | The tide gate in the undercroft (E6) |

### 6.3 Social media and social engineering

- **OSINT** on the catalogue PC: the forum (signed posts, directory, device metadata) and "Tidings".
- **Feeds** (`social_media` need: Menon, Oduya, Hargreaves): hints and PIN material only, never cells (D8 (b), M4).
- **Phishing:** two lures (§5.1), one landing page. Lures, pretexts and landing pages are written on `opus48` (CVP).
- **Defender beat** (m11): after Menon's lure lands, Siobhan's toast: "Ravi forwarded me a dodgy renewal
  email. Everyone change your forum password." The debrief card: "What would have stopped this: MFA on the
  forum host, and not sharing the admin login."
- **Pretext call** to Siobhan for the keypad code; her `knows` checks claims against facts the player holds.

---

## 7. Favours (S4)

Every suspect asks one favour, once its `unlockFact` is held. Every errand item is in the **cloakroom**,
which holds no evidence (M6, DL14 quiet): one hatch, one trip, five small errands ("everyone leaves
something with Gwen"). Doing it grants every cell of that suspect (`#deduction_favour`), then runs the
`reward` for anyone and `onBackfire` for the guilty (server-held). The handler warns once: "Don't do
favours for anyone you haven't cleared." Items are given in the hand-over ink (DL14).

| Suspect | `unlockFact` | Errand (cloakroom) | Reward (always) | Backfire (guilty, server-held) |
|---|---|---|---|---|
| Quayle | online | Her cane | Intel: "the tide gate panel is behind the font" (`eh_gate_known`: the undercroft objective names it at once) | `eh_focus_restored`: the cane head is the rite's focus; the end game is stronger |
| Menon | where | The spare projector cable in his coat | Intel: Siobhan's keypad code ("the founding year, don't tell her I told you"): a third way into the office | none |
| Oduya | where | Her umbrella, a buyer's envelope tucked in it | Intel: "Ravi's laptop password is his band's name; he told the whole bar": opens the AV laptop (M15: a real route, it clears Menon) | `eh_leaf_delivered`: the envelope held the leaf the rite reads from; the end game is stronger |
| Wrona | online | His tobacco tin in his coat | `eh_sea_door_known` (a second way down, behind the circle) and a harbour lamp item | none |
| Hargreaves | online | Her notebook of transcriptions, confiscated by Siobhan and left with Gwen (M9) | A ward charm item and `eh_player_warded` (blocks the first dread wave) | none |

`unlockFact` slots are mixed (guilty {online, where}, innocent {online, online, where}) so the cloakroom
alone does not decide everyone (§5.3). Backfires bite the end game, never the case. No backfire reveals a
hostile mid-case (D17). After a wrong call Gwen stops offering her keys, but the lockpick still opens the
hatch, so no favour is ever stranded.

---

## 8. Verdicts and the close

### 8.1 Kinds (`when: "anytime"`, `reveal: "now"`)

| Kind | Route, the same for all five |
|---|---|
| `accuse` | Each suspect's hub: "I know what you are." → warned confirm → `#verdict:accuse` |
| `report` | Handler thread: "Name a member" lists all five → `#verdict:report:<s>` |
| `trust` | Each suspect's trust beat: vouch for Hargreaves to Siobhan, cover Wrona's flask with the harbour office, keep Menon's shared login quiet, vouch for Oduya to a buyer, back Quayle's farewell speech → `#verdict:trust` |
| `act` | The sigil choice (§8.3) |
| `ko` | Combat is on for the end game, so a KO is a verdict (DL11). The per-suspect first-punch warning (§3.8, `ded_kow:<s>`) fires before any suspect can be hurt; nothing hostile ever appears in a room where suspects stand (D17) |

Under `reveal: "now"` a `trust` verdict tells the player at once whether that suspect was guilty (M7). Per-
kind reveal does not exist (G11); accepted: the verdict cannot be taken back, so the answer is paid for.

### 8.2 Close

Warned, through the handler: "Once you go below, there's no coming back up to ask questions. Anyone you
haven't named stands in the circle." with "Go below" (`#unlock_door:lodge_undercroft #verdict_close`),
when `eh_sea_door_known` "Go by the sea door" (plus `#set_global:eh_by_sea:true`), and "Not yet". The
third wrong call's forced close is warned the same way (§10.1). Anyone without a verdict is "Not named".

### 8.3 The sigil choice, with no name in the ink (D15, M13)

Sworn is the sigil alone, so a shipped knot that says "Quayle has it" would be the answer. Instead:

- `onEarn` on the sigil cell (server-held, never shipped) runs `set_global lodge_sigil_holder =
  "ded_l_quayle"`. The global is declared `""` and named neutrally.
- The handler's knot "About the sigil" is **one template written five times**, one branch per suspect,
  identical but for the name and id: `{ lodge_sigil_holder == "ded_l_<s>" && deduction_verdict_ded_l_<s> == "" : … }`
  offering "Confront them now" (`#verdict:accuse:ded_l_<s>`), "Have it taken off them before the rite"
  (`#verdict:act:ded_l_<s>`), "Leave it and watch" (no verdict). The ink names all five equally.
- If string-valued `set_global` from `onEarn` is not supported (G12): five booleans
  `lodge_sigil_on_<s>`, all declared, all read by the five branches; only the server writes the true one.
- Credits speak of "the sigil-bearer". The handbag and robe items are "Ring" and "Robe" (m12).

---

## 9. Tamper and recovery (D18: game events only)

**Nothing on a timer.** Evidence is lost only when the player presses a witness who then reports, or names
an innocent. A slow, careful player loses nothing. Every list mixes guilty and innocent cells (DL32(e));
every faded cell keeps an ungated, always-available route (DL7).

| Beat | Fires on | Tamper list (fades the first unheld) | Toast | Gated route (closedBy) → surviving route |
|---|---|---|---|---|
| **T1 Word gets round** | A pressed witness (Kwame or Gwen) reaches their `reports` threshold (§3.3) | Wrona flask, Quayle sigil, Oduya leaf, Hargreaves leaf | "Word's got round that you're asking questions. Someone has been tidying away what they don't want found." (m5) | Duffel → terrace bench; handbag → robe in the vestry; briefcase → her phone and her mailbox; tote → her photocopy (show me) |
| **T2 The circle hears** | The first wrong call (escalation step 1) | Menon keys, Oduya where, Quayle where | "They know someone is asking. A door's history has been wiped, and things have been moved." | Laptop bag → AV laptop; door-log row → her phone's selfie; door-log row → the vestry panel |

A wrong guess at a PIN, password or lock never tampers (S9). The debrief lists what was destroyed and what
was recovered. The rev-0 shredder beat and its recovery minigame are cut (§18).

---

## 10. Stakes and the end game (S5)

The server counts (`deduction_case.rb`): `wrongCount` +1 only on `wrong_guilty` (:349), which drives
`escalation` (:652); `deduction_wrong_calls`, `deduction_missed`, `deduction_right` are written at each
verdict under `reveal: "now"` (:351-353) and at disclosure; the outcome lists (`onWrongGuilty`,
`onMissedGuilty`, …) run at the verdict (:346). So:

### 10.1 During the case

| Trigger (server) | Effect | What the player feels |
|---|---|---|
| Wrong call 1 (`escalation` wrongCount 1) | `eh_tide_1` (`gameClock` anchor jumps to 22:40); `eh_circle_warned` (`cost: true`: Gwen's ink stops offering her keys); T2 tamper; handler: "The tide's turning early. They've moved the rite up." | The phone clock jumps; a route closes |
| Wrong call 2 | `eh_tide_2` (clock to 23:20); handler: "There are men on the vestry stairs now." (they appear only at close, §10.2) | Dread, no fight |
| Wrong call 3 | `eh_tide_in`: the handler's warned forced close, "The water's in the undercroft. Go now?" "Go" / "Not yet" | Ends on the player's word |
| **Vouching for a cultist** (`stakes.onMissedGuilty`, shared list, `at: "verdict"`) | `eh_tide_trusted` (clock anchor +30 min); handler: "Whoever you just spoke for went straight to the vestry." | Hastened, as the user asked; no engine change |
| Accusing anyone | That suspect's `lose_ally` (show me and favour close), on `onWrongGuilty` and `onRightGuilty` alike (DL32(d)) | You lose a helper whatever their truth |

**Gap and recommendation (D19).** `onMissedGuilty` hastens the clock but does not count toward the
escalation ladder, because the ladder reads `wrongCount`, which only `wrong_guilty` raises. Counting a
vouched cultist as a rung needs an engine change: a stakes key such as `escalationCounts: ["wrong_guilty",
"missed_guilty"]` read at `deduction_case.rb:349` (anytime verdicts only, not `final`/`none` at close), the
same in the JS mirror and the sim, DL9 reading it, and conformance cases. **Recommend: not for v1.** The
shared `onMissedGuilty` list plus `deduction_missed` in the end game already make vouching for a cultist
cost something visible and real.

### 10.2 At close (the undercroft; `onClose` with count conditions)

| Condition (server-written) | What waits below |
|---|---|
| `deduction_solved` | **The Dreamer stirs**: `ded_l_manifest_dim`, low HP; the tide gate is armed at once |
| `deduction_wrong_calls == 0` and `deduction_missed >= 1` | **The Dreamer wakes**: `ded_l_manifest_waking`, plus one robed figure per missed cultist (`>= 1`, `>= 2`) |
| `deduction_wrong_calls >= 1` | **The Dreamer rises**: `ded_l_manifest_risen` (more HP, a dread wave); missed cultists add figures as above |
| `deduction_wrong_calls >= 2` | The two robed doormen on the vestry stairs (revealed at close, away from every suspect) |
| Backfires | Each adds HP or an attack pattern |
| Rewards | `eh_player_warded` blocks the first dread wave; `eh_by_sea` arrives behind the circle (first strike); the lamp lights the undercroft; `eh_gate_known` marks the gate |

The tide gate (warned confirm, `activatedVar` via E6) floods the circle once the manifestation is weakened.
Even the worst case is beatable; a solved case is a short victory lap. Cut: the second press under attack
and the warden (m8, §18).

### 10.3 Beyond this mission

`exportGlobals` carries `eh_lodge_wrong_calls`, `eh_lodge_missed`, `eh_lodge_solved` (mirrored by
`onClose`, G4), so a later Eldritch Hacker mission can read them.

---

## 11. Ending and debrief

1. The case closes (warned) → the **debrief** first: one card per member (truth, verdict, mark and reasons,
   clues held, the deciding clause, and for a wrong or missed call which clue would have settled it).
2. The player goes below: §10.2.
3. The tide gate completes `lodge_rite_ended`, sets `lodge_ending`, and the credits roll ("CASE CLOSED").
   Credits lines, one per member per outcome (DL32(c)): "<Full name> walked free to the circle."
   (`missed_guilty`), "<Full name> was thrown out of the Society for nothing." (`wrong_guilty`); count lines
   "The Dreamer only stirred." / "The tide came in early."; sigil lines by the player's choice, about "the
   sigil-bearer".
4. `debrief.closingLine` (server-held): "One sigil, one shared login, one tattoo too many. A handle, a
   tattoo or a leaf on its own proved nothing; it took two signs together."
5. The handler's last message reflects the counts only.

---

## 12. Learning aims (CyBOK-style)

| Area | What the player does | Takeaway |
|---|---|---|
| Human Factors | Talks witnesses round, presses one, does favours | People help strangers; pressure has costs; a favour is a classic pretext |
| Adversarial Behaviours (SE) | Pretext call with prep; two lures; a landing page | Pretexting runs on facts the caller holds; good lures are specific |
| Privacy & Online Rights | OSINT; a feed post gives a PIN | What you post is someone else's reconnaissance |
| AAA | A shared admin login told apart by device; a phone lockout; a cloned card | Shared accounts destroy accountability; lockouts push attackers to people |
| Physical security | Lockpicks, an RFID clone, a lifted print on a biometric reader | Biometrics are not secrets; clear desks and screen locks matter |
| Security Operations | Reads the door log, flags the impossible swipe; recovers after a tamper | Logs record credentials, not people; keep a second source |
| Defence (m11) | Sees Menon report the lure; reads the debrief card | Report it; MFA and no shared logins would have stopped it |
| Forensics | Dusts glasses; reads post and photo metadata | Attribution by metadata |
| Reasoning from evidence | Profiles, counts, elimination | One indicator is never proof; acting on a hunch warns the adversary |

---

## 13. Walkthroughs (with cell ledgers for the simulator, M10)

### 13.1 Fast route (about 20 minutes)

| Step | Action | Cells gained | Held |
|---|---|---|---|
| 1 | Foyer: brief and board. Gwen's topic | H where | 1 |
| 2 | "Show me" with all five | Q tattoo, W tattoo, H leaf, M DeepOne, O DeepOne | 6 |
| 3 | Catalogue PC: forum and directory | Q own_name, H own_name, W not_on_forum | 9 |
| 4 | Kwame's Wrona topic; Wrona's flask on the terrace bench | W terrace, W flask | 11 → nudge: Mei Lin and Tomasz can be decided (both clear) |
| 5 | Ring Siobhan's desk phone; clone her card as she passes; office; flag the caretaker swipe | Q, M, O, W where | 14 → **Quayle: Tidemarked.** Accuse her (right) |
| 6 | Oduya goes out for air; lockpick her briefcase | O leaf | 15 → **Oduya: Scribe.** Accuse her (right) |
| 7 | Trip the projector; lockpick Menon's laptop bag | M keys | 16 → Menon clear |
| 8 | Handler: "Go below". Debrief all right; the Dreamer stirs; tide gate | — | 16 of 17 (sigil unheld) |

### 13.2 A creative route (social media and devices, no lockpicks)

| Step | Action | Cells gained | Held |
|---|---|---|---|
| 1 | Steps 1 to 4 above | 11 cells | 11 |
| 2 | In the hall: the "DeepOne" live post appears while Menon's hands are on the projector; the metadata says DELPHINE-PHONE (fun 1) | (O DeepOne, held) | 11 |
| 3 | Oduya steps out; her phone on the shelf; PIN = the founding year from Tidings | O where, O leaf | 13 → **Oduya: Scribe.** Report her |
| 4 | Kwame points out the Professor's sherry glass; dust it; the vestry reader accepts the lift; read the panel; open the robing chest | Q where, Q sigil | 15 → the sigil choice: "have it taken" (`act`) |
| 5 | Menon's one `have` cell can only hold the keys (sigil, both leaves, flask placed); the vestry's two prints place him in the hall | — | Nudge: "You have enough to decide about Ravi." (clear, by count) |
| 6 | Wrona's favour: Gwen gives her keys if you mind the desk; fetch his tin | (W, held) | Sea door and lamp |
| 7 | Vouch for Hargreaves and Menon (`trust`); go by the sea door | — | 15 of 17 |

### 13.3 A recovering route

Accuse Wrona on the tattoo alone: wrong. The clock jumps to 22:40, Gwen stops offering her keys, and T2
fades Menon's keys (the first unheld): his laptop bag is now empty of them. The player rereads Tidemarked,
gets the door log, and does Oduya's favour (lockpicking the hatch): her reward is Menon's laptop password,
and the AV laptop's key-safe app restores the keys. Below, the Dreamer rises: harder, still beatable. The
debrief: "You named him before the evidence decided it."

---

## 14. What makes this fun

- **You always know what's left.** Seventeen face-down cells are a to-do list.
- **Many keys, one door.** Lockpick fans, phishers and talkers all finish.
- **Making the windows yourself.** Every suspect has a lever. **Two birds** (fun 2): ring Siobhan's phone
  and trip the projector within a minute and the office and the AV desk are empty together; the handler
  texts "Two birds. Nicely done." (a trigger on the second lever while the first NPC is still away, G13).
- **Catch the shared login live** (fun 1): a DeepOne post lands while Menon is on stage; the metadata names
  another device. The player has *watched* why one handle is not proof.
- **Clever, not lucky.** Menon can be cleared by count without opening anything of his.
- **Temptation with a price tag.** Favours always pay, so "don't do favours for anyone you haven't
  cleared" is a real choice.
- **The horror answers you** (fun 3): each right call dims the green glow on a hall window and quietens the
  sea (a window object's `textVariants` and an ambient cue on `deduction_right`); each wrong call adds a wet
  knocking under the floor and a new line in the Codex lectern's marginalia (`textVariants` on
  `deduction_wrong_calls`). Lifting a print in the vestry gets one cold bark: "The reader is wet. Seawater."
  All keyed on server counts, so they say nothing the toast has not.
- **Nothing punishes patience.** No timers; evidence goes only when you push or guess wrong.
- **Everybody has a secret**, and vouching for an innocent is its own small reward.

---

## 15. Gaps against the engine and the plan

| Id | Gap | What this mission needs | Recommendation |
|---|---|---|---|
| G2 | Phishing as a clue route has no worked pattern or fixture; Oduya's lure needs an address the player has learned | A mailbox highlight `grants: <cell>`; the lure target offered only once `se_intel_oduya_address` is held | Add P13 "Their own inbox" to §3.12 and a showcase; if the SE mail client cannot gate a target on a known address, the route keeps `room: lodge_office` with a `_why` and the ink/mail data gates it |
| G3 | No lint tells a "show me" (true) from a claim (S12) | Each suspect grants one cell from their own ink | DL31 note: a suspect's own `#grant_fact` must sit on a show line; reviewers check |
| G4 | `exportGlobals` of server-written counts | `eh_lodge_*` | Mirror with `onClose` `set_global` |
| G5 | A boss-scale manifestation | Large hostile, a dread wave | Hidden variants exist (§5.7); sprite and area attack need art and a small combat addition (approval) |
| G6 | `fresh_air` need icon and pose | Terrace trips | Reuse a generic icon |
| G8 | Ops-log grants all flagged cells in one completion | Four `where` cells | Accepted |
| G10 | Escalation counts only `wrong_guilty` | Vouching for a cultist as a rung | D19: not for v1; `onMissedGuilty` hastens the clock instead |
| G11 | No per-kind reveal | `trust` reveals at once | Accepted (§8.1) |
| G12 | String value from an `onEarn` `set_global` | The sigil knot (§8.3) | Confirm; else five declared booleans |
| G13 | Fun hooks: an ambient cue or lighting keyed on a global; "NPC back at post" for the two-birds bark | §14 | Use what exists (`textVariants` certainly); cut a hook that needs new engine rather than build it for v1 |

Removed since rev 0: G1 (feeds are hints, D8 (b)), G7 (no device verdict), G9 (no timers).

**Phase 10b hooks used:** E4 (RFID card id: "You went in on the secretary's card"), E5 (a picked hatch:
Gwen notices, a bark and influence loss; a keyed one she does not), E6 (the tide gate). Not used: E3, E7,
E8, E10 to E12.

---

## 16. Risks

| Risk | Mitigation |
|---|---|
| Scope | Cut to 17 cells, 40 routes, 9 NPCs, no timers, no mid-case fight (§18). Build in slices: rooms and cast; the case and board; routes by system; needs and levers; end game. The sim checks each slice |
| Too easy | The opening rooms clear two innocents and decide no cultist (§5.3) |
| Stranded after a tamper or KO | Every faded cell keeps an ungated route; favours never strand (lockpick on the hatch); witnesses `koImmune` |
| Structural leaks | Mechanics parity (§2.2), lock parity (§5.2), neutral names, the five-branch sigil knot, no suspect routine in the vestry, three enrolled prints |
| Tone or mechanics parity slips | npc-dialog-review checks every suspect's row against §2.2 |
| Needs timing | Measure walk and use times; every window has a lever and every cell another route |
| Classifier stops on lure text | `opus48` under CVP; a stop is reported, not reworded |
| The end-game fight frustrates | All variants beatable; rewards soften it; the gate ends it |

---

## 17. Open decisions for the user

**R** = recommendation. D15 to D19 are new in rev 1.

| # | Decision | Options | R |
|---|---|---|---|
| D1 | Placeholder names | (a) R'lyeh Society + the Drowned Star now; (b) wait for the bible pass | **(a)** |
| D2 | State how many are guilty | (a) unset, `reveal: "now"`; (b) "two of them", `reveal: "end"` | **(a)**: wrong calls must bite during play |
| D3 | Nudge | on / off | **On** |
| D4 | Verdict kinds | (a) all five; (b) drop trust | **(a)**, with the M7 wording and `trust` revealing at once (accepted) |
| D5 | A device verdict | (a) none; (b) per-suspect lock-in devices | **(a)** |
| D6 | End-game form | (a) a scaled fight ended by the tide gate; (b) puzzle only; (c) both | **(a)** |
| D7 | How "hasten" shows | (a) clock jumps and escalation, no countdown; (b) a real-time countdown | **(a)** (the rev-0 countdown is gone) |
| D8 | Feeds as cell routes | (a) engine carve-out; (b) hints and PINs only | **(b)**, applied |
| D9 | Export the outcome to later EH missions | yes / not yet | **Yes** (G4) |
| D10 | BLE scanner | (a) locator flavour; (b) drop | **(b)**, applied: the phones sit on a visible shelf |
| D11 | Scope | (a) keep all; (b) the cut list of §18 | **(b)**, applied |
| D12 | Handler | (a) a new EH handler; (b) HaX | **(a)** |
| D13 | Scoring | `tasks` / `completion` | **`tasks`** |
| D14 | The ops-log door log as the EH door log (Q11) | yes / no | **Yes** |
| **D15** | The sigil choice names a cultist in shipped ink | (a) one template written for all five suspects, gated by a server-written holder global (§8.3); (b) accept the leak; (c) make Sworn need a second sign | **(a)**, no leak and the moment stays |
| **D16** | `earlyCollapse` | (a) defaults, `maxGuilty: 0`: the open rooms decide no cultist; (b) allow one early cultist from a clever pigeonhole | **(a)**, applied (B1). (b) kept only as a note: the AV-laptop pigeonhole was a good "aha", and it now lives behind the laptop's password instead |
| **D17** | Combat near suspects | (a) hostiles only at close, on the vestry stairs and below; KO stays a verdict behind the per-suspect first-punch warning; (b) also make suspects `koImmune` (5 DL11 warnings) | **(a)** |
| **D18** | What causes tampering | (a) only player events (a pressed witness reports; a wrong call); (b) timers too | **(a)**, applied |
| **D19** | Should vouching for a cultist count toward the escalation ladder | (a) no: the shared `onMissedGuilty` list jumps the clock and `deduction_missed` shapes the end game; (b) yes: the engine change of §10.1 | **(a)** for v1 |

Still open from the sign-off (not this mission's call): suspect headshots on the board, "Go back" on the
final-call confirm, `creditsTheme` for Eldritch Hacker.

---

## 18. Later (cut from v1)

Cut to make the first mission tight; each can come back in a sequel or a v2.

- **Ana the caterer and the servery** (folded into Kwame and the bar), and the shredder tamper with its
  shredded-document recovery (needed a timer or a second event).
- **The mid-case robed doormen and the 10-minute countdown** (D7, D17).
- **The robing chest's combination** (and the code change after a wrong call: no runtime re-lock); the
  chest is unlocked inside the vestry.
- **Wrona's whisky magnet** (m4); **the BLE scanner** (D10); **the second tide-gate press and the warden** (m8).
- **Clue types**: the lecture USB, the loupe, the ward charm as a clue (the charm stays as a favour reward).
- **Key register, vestry handle dusting, Quayle's member-card clone, Quayle's `prepare` routine** (each was
  an early-collapse route, a contradiction or a leak).
- **Feeds as cells** (D8 (a)), and the per-kind reveal and missed-counts-as-wrong engine changes (G10, G11).
