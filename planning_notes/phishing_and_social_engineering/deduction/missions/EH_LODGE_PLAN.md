# Eldritch Hacker lodge: deduction mission plan (draft)

Status: **draft for review, plan only.** No game files are written by this plan. Working title
**"Members' Night"** (placeholder). Written 2026-12-02 against the deduction plan
(`DEDUCTION_IMPLEMENTATION_PLAN.md`, "the plan") as amended by the user's sign-off answers
(`SIGNOFF_ANSWERS_2026-12-02.md`, S1 to S20). Section numbers such as §3.4 are the plan's.

The bar: **fun, engaging and fair, not hard.** Players should feel clever, find their own way in, and
enjoy the cosmic-horror flavour. Every name below is a placeholder until the universe-bible pass.

Contents: 1 Premise and stakes · 2 Cast · 3 Rooms and layout · 4 The case (board settings) · 5 Clue routes ·
6 Needs, routines and levers · 7 Favours · 8 Verdicts and close · 9 Tamper and recovery · 10 Wrong-call
stakes and the end game · 11 Ending and debrief · 12 Learning aims · 13 Walkthroughs · 14 What makes this
fun · 15 Engine and plan gaps, Phase 10b hooks · 16 Risks · 17 Open decisions.

---

## 1. Premise and stakes

**The place.** The **R'lyeh Society for Oceanic Antiquities** (placeholder) is a respectable learned
society with a lodge in a converted Victorian seamen's chapel on a cold stretch of coast. It has lectures,
a library, a bar, a members' forum and a door-card system a volunteer installed. Inside it meets **the
Drowned Star** (placeholder), a Cult of Cthulhu that uses the Society as its public face: the same
building, some of the same people. The user asked for "Cult of Cthulhu and/or Society": this plan uses
both, the Society outside and the cult inside, which gives the "who here is really one of them?" question.

**The night.** It is the Society's open Members' Night. A guest lecture on drowned reefs is running in the
Great Hall, the bar is open, and new members are being shown round. At **21:13**, when the tide turned,
the handler's sensor saw the vestry door open and close. Tonight, at the next low water, the inner
circle means to hold a rite in the flooded undercroft below the chapel.

**The player** is a SAFETYNET Eldritch Hacker field agent posing as a prospective member, with a phone to
the handler (placeholder: a new Eldritch Hacker handler; fixture A uses HaX), a lockpick set, a
fingerprint kit, an RFID cloner and a field notebook (the board).

**The job.** Five members are under suspicion. The handler's field brief (the profile card) says what
marks one of the circle. Find who fits, name them, then go down and stop the rite.

**Stakes, told up front** (`disclosure: "brief"`, `rigidity: "costly"`, the Eldritch Hacker default,
S5). `briefText`: "Every wrong call warns the circle and brings the tide in sooner, and what rises will be
stronger for it. Every cultist you name is one fewer voice at the rite." The end game (§10) reads the
server-written outcome globals: right calls weaken what rises, wrong calls hasten and strengthen it,
missed cultists stand in the circle.

---

## 2. Cast

Varied in heritage, age and look; no type cast to guilt. **Tone parity:** all five suspects are written
with the same warmth, wit and guardedness, and each has a harmless secret they would rather you did not
find (marked "secret" below), so evasiveness never signals guilt. Each suspect gets the same set of beats
in ink: an opener, three small-talk topics, one thing they will show you ("show me"), a favour, a
trust beat, an accusation knot, and a wary branch. Reviewers check parity line count and register
(§7.1, §7.10; the npc-dialog-review skill).

### 2.1 Suspects (`social.deduction.suspects`)

| Id | Name, age, heritage, look | Role at the lodge | Secret (harmless or not) | Truth |
|---|---|---|---|---|
| `ded_l_quayle` | **Prof. Harriet Quayle**, 68, white English; silver bob, tweed jacket, walking cane with a silver head | Society vice-president, retired marine geologist, hosts the lecture | (guilty; her "secret" in ink is that she is standing down as VP, which is true and also cover) | **Cultist**: Sworn (carries the sigil), and also Tidemarked |
| `ded_l_menon` | **Ravi Menon**, 34, British Indian; blazer over a band T-shirt, lanyard, earbuds | Volunteer webmaster and AV, runs the members' forum | Shares the forum's DeepOne admin login with anyone who asks, against Siobhan's rule | Not a cultist |
| `ded_l_oduya` | **Delphine Oduya**, 47, British Nigerian; patterned headwrap, glasses on a chain, battered leather briefcase | Antiquarian book dealer, Society benefactor | (guilty; her ink "secret" is a tax-shy cash sale, true and cover) | **Cultist**: Scribe (posts as DeepOne and holds a Codex leaf) |
| `ded_l_wrona` | **Tomasz Wrona**, 56, Polish; grey beard, cable-knit jumper, tattooed forearms, pipe | Harbour pilot, long-time member | Drinking from a flask while on call for the night tide | Not a cultist |
| `ded_l_hargreaves` | **Mei Lin Hargreaves**, 24, British Chinese; round glasses, oversized cardigan, canvas tote | New member, folklore PhD student | Photocopied a restricted Codex leaf for her thesis | Not a cultist |

Two of five are guilty. The brief does **not** say how many (see open decision D2).

### 2.2 Witnesses and others

| Id | Name, age, heritage, look | Post | Job in the case |
|---|---|---|---|
| `ded_l_steward` | **Gwen Pryce**, 63, Welsh; cardigan, reading glasses, keys on a ribbon | Foyer: steward, signing-in book, cloak hatch | Witness (cloakroom and arrivals); locks the hatch when she leaves it; a lever target |
| `ded_l_barman` | **Kwame Mensah**, 41, Ghanaian British; waistcoat, rolled sleeves | Bar | Witness (who drank what, who went outside, tattoos seen at the bar); the glasses for dusting; can be pressed (§3.3) |
| `ded_l_secretary` | **Siobhan Doyle**, 36, Irish; sharp bob, headset, staff RFID card on a clip | Secretary's office | Witness and gatekeeper (P10: prep before you ask); her staff card is cloneable; her desk phone is a lever |
| `ded_l_caterer` | **Ana Ferreira**, 29, Portuguese; chef's whites, hair net, earbuds | Servery (beside the bar) | Fallback witness: opens only after the door log is tampered with (§9) |
| `ded_l_handler` | The handler (phone NPC, placeholder) | Player's phone | Brief, warnings, unique-item choice, report channel, the warned close |

Witnesses are `koImmune: true` (they are clue routes, DL6). Hidden hostiles for stakes are pre-placed and
named by role (DL32(b)): `ded_l_robed_doorman_1`, `_2` (hall), `ded_l_robed_figure_1`, `_2` (undercroft),
and the end-game manifestations (§10).

---

## 3. Rooms and layout

Eight rooms, a compact lodge that can be crossed in under a minute. Five are open from the start (the
"opening" rooms of DL8); three are behind a lock the player chooses how to beat.

```
                 [ Vestry ]──stairs──▶[ Undercroft ] (end game)
                     │ biometric reader          ▲
                     │                           │ sea door (Wrona's favour)
 [ Library ]──[ Great Hall ]──[ Bar & servery ]──[ Terrace ] (outdoor)
                     │
 [ Secretary's ]──[ Foyer ]──[ Cloakroom ]
   office (RFID      (start)    (locked hatch: lockpick or Gwen's key)
   or keypad)
```

| Room | Type and feel | Open? | What is here (evidence, machines, levers) |
|---|---|---|---|
| **Foyer** (start) | Panelled entrance, signing-in book, notice board | Open | Gwen's desk and cloak hatch; the **board** (the player's field notebook, a `case-file` with `mode: "deduction"`); the guest PC (`mail_terminal`, for the phishing routes); a payphone-style lodge phone (lever: ring the office) |
| **Great Hall** | The old nave: lecture seating, lectern, AV desk | Open | The lecture; the AV laptop (livestream recording, Menon's screen-lock habit); suspects mingle; the hidden robed doormen |
| **Bar & servery** | Snug bar with a fire, and a servery hatch | Open | Kwame; Ana; drinks glasses for dusting (Quayle's sherry glass, Siobhan's mug when she visits); kettle, coffee; a phone charging shelf (Oduya's phone sits here) |
| **Terrace** | Outdoor, sea wall, lamps, wind | Open | Smokers' bench (`fresh_air` need); the locked sea door down to the undercroft |
| **Library** | Reading room with armchairs, stacks, copier | Open | Catalogue PC (`osint-workstation`: the Society forum and the "Tidings" social site); members' armchairs with their bags; the copier (Menon's print habit); Menon's laptop |
| **Secretary's office** | Modern office tucked into the old vestibule | **Locked**: RFID staff card, or keypad PIN | Siobhan's PC (membership roll); the **door controller** (`ops_log_terminal`); the key register; the shredder (recovery); the desk phone (lever target); the confiscated-papers tray |
| **Cloakroom** | Racks of coats, bags on shelves | **Locked hatch**: lockpick, or Gwen's key (her favour or her absence) | Coats and bags: Oduya's briefcase (key or lockpick), Wrona's coat, Quayle's cane, other members' coats (dressing) |
| **Vestry** | Carved panelling, robing chest, stairs going down into the dark | **Locked**: biometric reader (a lifted print) | The robing chest (combination, code from the Codex lectern's marginalia); the Codex lectern (lore); the tide gate panel; the stairs to the undercroft (opened by the handler at close) |
| **Undercroft** | Flooded chapel crypt, green light, the rite circle | End game only | The rite: hidden manifestation variants and robed figures (§10); the **tide gate** (esd-pushbutton) |

The Foyer, Great Hall, Bar and Library are always-loaded neighbours for the needs system (office-life
skill, "Needs and routines"). The Office and the Vestry are `needsPrivateTo` their owners so ambient trips
do not wander in. Lighting (mission-room-lighting skill): warm hall and bar, a motion-sensor office, a
cold flickering vestry, the undercroft lit only by the rite and the player's lamp.

---

## 4. The case: board settings

```jsonc
"deduction": {
  "title": "Members' Night",
  "verdictNoun": { "guilty": "Cultist", "clear": "Not a cultist" },
  "markedLabel": "cult sign",
  "suspects": ["ded_l_quayle", "ded_l_menon", "ded_l_oduya", "ded_l_wrona", "ded_l_hargreaves"],
  "slots": [
    { "id": "where",  "label": "Where they were at 21:13", "perSuspect": "exactlyOne" },
    { "id": "online", "label": "Who they are online",      "perSuspect": "exactlyOne" },
    { "id": "have",   "label": "What they have",           "perSuspect": "oneOrMore" }
  ],
  "guiltyCount": null,            // not stated (D2)
  "nudge": true,                  // on: first deduction mission, fun not hard (D3)
  "verdicts": { "allowed": ["accuse", "report", "act", "ko", "trust"], "when": "anytime", "reveal": "now" },
  "stakes": { "rigidity": "costly", "disclosure": "brief", "retry": 0, ... }   // §10
}
```

### 4.1 Clues (count in the whole case; ✦ = marked, shown as "cult sign")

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
| have | `codex_leaf` | A Codex leaf | 2 | Oduya, Hargreaves |
| have | `loupe` | Jeweller's loupe | 1 | Oduya |
| have | `usb_slides` | Lecture USB stick | 1 | Menon |
| have | `lodge_keys` | Lodge spare keys | 1 | Menon |
| have | `hip_flask` | Hip flask | 1 | Wrona |
| have | `ward_charm` | Ward charm | 1 | Hargreaves |

Every suspect has 1 + 1 + 2 = **4 cells** (20 in all). Cell numbers do not line up with guilt (DL21: every
innocent has two `have` cells, as the guilty do). Cell ids name suspect and slot only:
`lodge_<s>_where`, `lodge_<s>_online`, `lodge_<s>_have_1`, `lodge_<s>_have_2` (DL32(a)).

### 4.2 Profiles (the field brief; S2's "always guilty" combinations)

| Id | Label | Text (brief and board) | Rule |
|---|---|---|---|
| `sworn` | Sworn | "Anyone who carries the Drowned Star sigil is sworn to the circle. There is only one." | `{ "has": "drowned_sigil" }` |
| `scribe` | Scribe | "Anyone who posts as DeepOne **and** holds a leaf of the Codex. The DeepOne login has been shared, so the handle alone proves nothing." | `{ "all": [ {has posts_as_deepone}, {has codex_leaf} ] }` |
| `tidemarked` | Tidemarked | "Anyone with the wave tattoo who was at the vestry door when it opened at 21:13." | `{ "all": [ {has wave_tattoo}, {has at_vestry} ] }` |

These are the user's three examples in S2 (sigil = match; handle + codex; strange tattoo + location).
The handle is shared by an innocent (Menon, S16, P1) and so is the tattoo (Wrona, a sailor's wave) and the
Codex leaf (Hargreaves, research): every "needs a partner" sign has an innocent holder, so one match
never proves anything. "There is only one" is a clue count, which the board shows anyway (DL10 quiet).

**Truth check (all cells known).** Quayle: sigil → Sworn (also Tidemarked: tattoo + vestry); `solution`
`sworn`. Oduya: DeepOne + leaf → Scribe. Menon: DeepOne, no leaf, no tattoo, no sigil → clear. Wrona:
tattoo but on the terrace, not on the forum, no sigil → clear (Tidemarked fails on the place). Hargreaves:
at the vestry but no tattoo, own name, a leaf but no DeepOne, no sigil → clear (fails Scribe and
Tidemarked each on one clause: the debrief's best teaching card).

### 4.3 Other settings

- **Nudge on** (D3). First Eldritch Hacker deduction mission; it teaches "check the counts".
- **`closeRoute`**: "How this case closes: message your handler when you're ready to go below. Anyone you
  haven't named stays in the circle." **`closeHint`**: "Every member has a verdict. Message your handler
  when you're ready to go below."
- **`tamperText`**: "Someone has been at the evidence. Your notebook shows what was lost."
- **`strings`** (EH voice, §6.3): `stakesCostly` "Stakes: each wrong call warns the circle and brings the
  tide in sooner."; `noBlameAllRight` "Every name matched the evidence. The circle is short of voices
  tonight."; `noBlameWorkedOut` "You saw them for what they were. Naming them is what stops them."; the
  others default.
- **Scoring:** `tasks` (default), so the skipped `solvedTask` costs score and `scoreLine: true` (§3.9).
- **`earlyCollapse`**: defaults (DL8). The hand check in §5.3 gives 1 decided of 5 from the opening rooms.

---

## 5. Clue routes

The rule set: **at least two routes per cell, through different systems** (user brief); clues come from
**what a lock hides, not the unlock** (S3: pickups with `revealsFacts`, reading a document, a minigame's
reviewed global); **truth only** (S12): a suspect's own *claim* never grants, but a suspect may *show* you
something true (§3.2 "show me your kit"), and every fact text reads as the record, not the speaker.

System key: **T** talk to a witness (person-chat, influence costs, §3.3) · **S** suspect shows you
(their own chat) · **C** container or pickup (`revealsFacts`) · **P** their PC or screen (security window)
· **Ph** their phone (`phone_friendface` left behind) · **O** OSINT (catalogue PC, post metadata) ·
**F** social feed post (needs-driven, server-served) · **M** phishing → found-account mailbox highlight ·
**L** logs (ops-log door controller) · **D** dusting or biometrics · **R** records (membership roll, key
register, printouts) · **Fv** favour (grants every cell of that suspect, §3.4) · **Rec** recovery route.

### 5.1 Route table

| Cell | Clue | Route 1 | Route 2 | Route 3+ (optional) |
|---|---|---|---|---|
| Quayle where | at_vestry | **L** door log: her card opened the vestry at 21:12 (office) | **D** dusting the vestry door handle: her print (vestry corridor side; identified lift) | **Rec** Ana, after the log is tampered with (§9); **Fv** |
| Quayle online | own_name | **O** her signed forum posts on the catalogue PC (library) | **R** membership roll (office) | **Fv** |
| Quayle have | wave_tattoo ✦ | **S** "Show me": she rolls back a cuff (the story she tells about it is noise) | **T** Kwame: "Saw it when she rinsed a glass" | **Fv** |
| Quayle have | drowned_sigil ✦ (count 1) | **C** her handbag on her library armchair, clasp locked (lockpick in a needs window) | **C** the robing chest in the vestry (her robe, the brooch pinned to it) | **Fv**; sighting opens the unique-item choice (§8.3) |
| Menon where | in_hall | **P** AV laptop recording, frame at 21:13 (hall; screen-lock window or his password) | **L** door log: hall entry 21:02, no exit until 21:40 | **Fv** |
| Menon online | posts_as_deepone ✦ | **T** Siobhan: "Ravi posts our notices as DeepOne" | **R** the moderation printout on the library copier (his print habit) | **M** his mailbox; **O** post metadata "from LIBRARY-PC2"; **Fv** |
| Menon have | usb_slides | **S** "Show me": the lecture USB on his lanyard | **C** his laptop bag (library armchair, unlocked) | **Fv** |
| Menon have | lodge_keys | **R** key register in the office: "spare set signed out: R. Menon" | **Fv** (his favour) | **P** his laptop (signed-in key-safe log), once `eh_forum_admin` or in his screen-lock window. Not in the cloakroom: one closed room must not decide everyone (§5.3) |
| Oduya where | in_hall | **F** her post "Front row for the reef talk" at 21:10 (G1) | **P** AV laptop recording (audience front row) | **Fv** |
| Oduya online | posts_as_deepone ✦ | **R** the moderation printout: "DeepOne login 21:30 from DELPHINE-PHONE" | **Ph** her phone on the bar's charging shelf: the forum app signed in as DeepOne (PIN guessable from her feed, P12) | **M** Menon's mailbox: "Delphine asked for the DeepOne login again"; **Fv** |
| Oduya have | codex_leaf | **C** her briefcase in the cloakroom (lockpick, or the key from her favour) | **M** phish her (collector's enquiry) → her mailbox: the insurer's note "leaf 213 travels with you tonight" | **Fv** |
| Oduya have | loupe | **S** "Show me": she shows her jeweller's loupe | **C** her briefcase | **Fv** |
| Wrona where | on_terrace | **T** Kwame: "Tomasz was out with his pipe when the clock chimed" | **L** door log: terrace door out 21:05, in 21:20 | **Fv** |
| Wrona online | not_on_forum | **O** the forum member directory has no account for him | **R** membership roll: "Online: none" | **Fv** |
| Wrona have | wave_tattoo ✦ | **S** "Show me": he pushes up a sleeve, proud of it | **T** Kwame | **Fv** |
| Wrona have | hip_flask | **C** his coat in the cloakroom | **Fv** (his favour; the errand is the same coat) | **T** Kwame, wary-pressed only |
| Hargreaves where | at_vestry | **L** door log: her new-member card **refused** at the vestry, 21:13 | **F** her post "Got lost looking for the loo, found a VERY creepy door" with the time (G1) | **Rec** Ana, after tamper; **Fv** |
| Hargreaves online | own_name | **O** her forum posts under her name | **R** membership roll | **Fv** |
| Hargreaves have | codex_leaf | **S** "Show me": she shows her photocopy proudly | **C** her tote (library armchair, unlocked) | **Fv** (her errand is fetching the original from Siobhan's tray) |
| Hargreaves have | ward_charm | **C** her tote | **F** her post "Bought a ward charm from a lovely dealer!" (G1) | **Fv** |

Every cell has two or more routes through different systems, and every cell has at least one route that
the server earns or checks (DL30: pickups with `revealsFacts`, feed posts, declared claims).

Notes on single routes worth calling out:

- **The door log** (ops-log `door_controller`, server-held rows, needs a `gameClock`). Flagging its one
  anomaly runs `completionActions`, which grant four cells at once (Quayle, Menon, Wrona and Hargreaves
  `where`). The anomaly is a **non-suspect row** (P3 risk): the caretaker's card opens the vestry and the
  sea door one minute apart, which is impossible on foot, so the card was cloned (lesson: a log records a
  card, not a person). Each grant carries `condition: "!globalVars.deduction_faded_<cell>"` so a tamper
  can close one row (§9).
- **The moderation printout** is Menon's `habits.print` page left on the copier tray (`forget: true`); a
  takeable item with `revealsFacts` for Menon's and Oduya's `online` cells. One document, two cells: the
  lesson is that a shared login is told apart by its device and time, not its name.
- **Phishing** (M) uses the SE mail client from the foyer guest PC (`mail_terminal`). A landed lure gives a
  **found account** (`acct_<id>`); the clue is a **highlight in their mailbox** (`grants: <cell>`), so
  the clue comes from what the access opened, not from the landing (S3). Two targets: Menon (a forum-host
  renewal, with a landing page built in landing-page-builder) and Oduya (a collector's enquiry about a
  Codex leaf). The lure itself is never a guilt test: an innocent falls for one as readily as the guilty.
- **"Show me"** (S) is one choice in each suspect's hub, free the first time, granting one true,
  visible thing. Every suspect has exactly one, guilty or not (tone parity).

### 5.2 Comparable items (§3.9, DL32(f))

NPC inventories ship. So every suspect `itemsHeld` the same kinds: a **member card** (type
`rfid_card`, name "Member card"; Siobhan holds a "Staff card") and a **phone**. No evidence lives in
`itemsHeld`; it sits in containers (bags, coats, briefcase, chest), which are stripped of `revealsFacts`
until earned. Container names are neutral by owner ("Handbag", "Laptop bag", "Briefcase", "Coat", "Tote
bag"): every suspect has one bag-like container, two of them in the locked cloakroom (Oduya, Wrona), two
on library armchairs (Menon, Hargreaves) and one clasp-locked on an armchair (Quayle).

### 5.3 Hand check (to be confirmed by `deduction/sim/`)

**Opening rooms only** (Foyer, Hall, Bar, Terrace, Library; no lockpick, no PIN, no phishing, no
office, no vestry): known cells are Oduya where (feed), Wrona where (Kwame), Hargreaves where (feed,
once posted); every `online` cell (OSINT, Siobhan on her tea run, the printout); Quayle and Wrona
tattoos, Menon USB, Oduya loupe (shows), and Hargreaves's leaf and charm (tote). Hidden `where` cells:
Quayle and Menon against `at_vestry` 1, `in_hall` 1 (either way round, so not forced). Hidden `have` cells: Quayle 1, Menon 1, Oduya 1, Wrona 1 against sigil,
leaf, keys, flask (one each, any order, not forced). So: **Hargreaves clear** (both `have` cells known: no
sigil; both tattoos are found elsewhere; own name fails Scribe). Quayle, Menon, Oduya, Wrona open.
**1 decided, 0 guilty, 4 open: DL8 passes.** Watch point for the simulator: any extra opening route to
Menon's `where` would force Quayle to the vestry by the pigeonhole step and, with her shown tattoo, make
her guilty from the opening rooms. So Menon's `where` stays behind the AV laptop's lock and the office.

**One closed area each** (from the opening state):

- **Cloakroom** (lockpick or Gwen's key): Oduya's leaf → **Oduya guilty** (Scribe). Wrona's flask → Wrona's
  `have` full, no sigil → **Wrona clear**. 3 decided.
- **Office** (card clone, keypad PIN, or Siobhan drawn away): the door log → Quayle at the vestry with her
  tattoo → **Quayle guilty** (Tidemarked); the key register → Menon's keys → **Menon clear**. 3 decided.
- **Quayle's handbag** (lockpick in her tea window): sigil → **Quayle guilty**; the sigil is found, so the
  remaining hidden `have` cells (Menon, Oduya, Wrona) hold leaf, keys and flask: not forced yet.
- **Phish Oduya**: leaf → **Oduya guilty**.

**Cloakroom + office:** everyone decided. **Handbag + cloakroom:** Quayle and Oduya guilty, Wrona clear;
Menon's hidden cell is the only place left for the keys → **Menon clear by count** (the nudge says "Check
the counts."). Every two-area combination decides at least four of five, and every suspect can be decided
through at least two different areas: no single lock is mandatory.

---

## 6. Needs, routines and player levers

The point of this section is the user's brief: **a flexible approach to drawing NPCs away from their PCs
and bags.** Levers over schedules (office-life skill): the player can cause most windows, and the natural
rhythm opens the rest for the patient. Needs use free names; `fresh_air` is new art-wise (G6).

### 6.1 People table

| NPC | Post (`needsHome`) | Leash | Needs (rhythm) | Window it opens | Levers that cause it |
|---|---|---|---|---|---|
| Quayle | Library armchair (handbag beside it) | Library, Bar, Hall | `tea` (servery kettle, every ~6 min real); `prepare` (vestry lectern, once, after the lecture ends, 60 s dwell, `needsPrivateTo` vestry) | Handbag clasp (lockpick ~15 s); her sherry glass left on the bar (dust it) | Ask Ana to bring "the Professor's tea" out early (a mapped break, `needs.set`); a first-talk break after you meet her |
| Menon | AV desk (hall) | Hall, Library, Bar | `work` (AV laptop); `caffeine` (bar coffee); `social_media` (phone); `print` (copier) | AV laptop unattended (`habits.screen`: `lockChance 0.3`, `lockIfAwayOverSeconds` measured); the printout on the copier; his laptop bag | **Trip the projector**: a breaker lever (`offWhen` on the AV socket) sends him to the fuse board in the foyer passage; ask him for the slides (he prints them) |
| Oduya | Bar stool (phone on the charging shelf) | Bar, Hall, Terrace, Library | `thirst` (bar); `social_media` (phone, feed posts); `fresh_air` (terrace) | Phone left charging while she steps out; the feed posts | **Magnet**: the Society's first-edition catalogue (an `interests: books` item) placed in the library draws her there |
| Wrona | Terrace bench | Terrace, Bar | `fresh_air` (pipe, often); `thirst` (bar) | None needed (his coat is in the cloakroom) | **Magnet**: Kwame's good whisky (a favour reward from Kwame's kind word) on the terrace table |
| Hargreaves | Library desk (tote under it) | Library, Hall, Bar | `work` (reading); `caffeine`; `social_media` (phone, feed posts) | Tote unattended when she goes for coffee | Ask her to fetch a reference from the stacks (she goes; a mapped break) |
| Siobhan | Office PC | Office, Servery, Foyer | `work`; `tea` (servery, every ~5 min); desk phone | **Office empty**: door shuts behind her; RFID reader or keypad | **Ring her desk phone** from the lodge phone in the foyer (`desk_phone_ring`): she answers, then walks to the foyer "to see who rang"; ask Gwen to call her to the hatch |
| Gwen | Foyer desk | Foyer, Servery | `tea` | Cloak hatch locked behind her (lockpick) or her keys on the desk hook | Offer to mind the desk ("I'll watch the hatch") → she leaves her keys (a kind-word beat) |
| Kwame | Bar | Bar only | none (always at post) | n/a | n/a |
| Ana | Servery | Servery, Terrace | `work`; `fresh_air` | n/a | n/a |

**Caught snooping.** Quayle, Menon, Hargreaves and Siobhan fire `npc_caught_at_post` when they come back to
find the player at their post or with a minigame open on it. Mapped consequence: a short bark and an
influence drop with that NPC (−15), never a lost clue and never a verdict. Being caught is a story beat,
not a fail state (fun, not hard).

### 6.2 The physical kit, all in play

| Device | Where it does a job | Job |
|---|---|---|
| Lockpick | Cloakroom hatch; Quayle's handbag clasp; Oduya's briefcase | Gate (the clue is inside) |
| Fingerprint kit (dusting) | Quayle's sherry glass (bar); Siobhan's mug; the vestry door handle | Source (Quayle `where`) and the key to the biometric reader |
| Biometric reader | Vestry door | Gate: a lifted print from Quayle's glass or Siobhan's mug opens it (lesson: biometrics are not secrets) |
| RFID cloner | Clone Siobhan's staff card in conversation (or Quayle's member card), emulate at the office reader | Gate |
| Keypad (PIN) | Office door, second lock route | Gate: the code comes from a pretext call to Siobhan (pretext-prep first, P10) or Gwen's key-ribbon tag |
| ops-log door controller | Office | Source (four `where` cells) |
| Shredder bin (shredded-document) | Office | Recovery after the door-log tamper (§9) |
| Combination (robing chest) | Vestry | Gate: the code is in the Codex lectern's marginalia (lore reading) |
| esd-pushbutton (the tide gate) | Undercroft | End-game device (§10); `activatedVar` via E6 |
| BLE scanner (optional, D10) | Anywhere | Locator only: shows where suspects' phones are (Oduya's on the charger) |

### 6.3 Social media and social engineering, all in play

- **OSINT** on the library catalogue PC: the Society forum (signed posts, member directory, post
  metadata showing the device a post came from) and "Tidings" (placeholder social site, the feeds).
- **Feeds** (`social_media` need): Oduya, Hargreaves and Menon post through the evening; posts carry cells
  (see G1). The phone toast "<name> posted on Tidings" tells the player to look.
- **Phishing** two targets (§5.1, M), with one landing page. Lures, pretexts and landing pages are
  social-engineering text: under AGENTS.md they are written on `opus48` (CVP).
- **Pretext call** (pretext-prep, then the chat): Siobhan, for the keypad code. Her `knows` checks claims
  against facts the player holds (the alarm company's name from the foyer notice board).
- **Phone left behind**: Oduya's `phone_friendface` on the charging shelf, PIN guessable from her feed
  (her shop's founding year), three tries then a lockout until she next leaves it (P12: a wrong guess burns
  nothing).

---

## 7. Favours (S4: a reward so the player has a reason to take the risk)

Every suspect asks one favour (tone parity), unlocked by any cell of theirs (`unlockFact`). Doing it grants
every cell on that suspect (`#deduction_favour`), then runs the `reward` whoever they are; a guilty
suspect's favour also runs `onBackfire`. The handler's opening text warns once: "Don't do favours for
anyone you haven't cleared." Items as rewards are given in the hand-over ink (`#give_item`, DL14).

| Suspect | Ask (errand) | Errand room and gate | Reward (always) | Backfire (guilty only) |
|---|---|---|---|---|
| Quayle | "My cane. I left it with Gwen and she's locked the hatch." | Cloakroom (lockpick or Gwen's keys) | Intel: "The undercroft floods at the turn of the tide; there's a gate panel down there." (opens the tide-gate hint) | `set_global eh_focus_restored`: the cane's silver head is the rite's focus; the end game is stronger (§10). Hint: "She ran her thumb over the cane's head and smiled." |
| Menon | "The projector's sulking. There's a spare cable in Siobhan's cupboard." | Office | `set_global eh_forum_admin`: the catalogue PC gains the forum's admin log (a further route to both `online` DeepOne cells) | none |
| Oduya | "A buyer's envelope is in my briefcase. Here's the key." (`#give_item` the briefcase key before the errand) | Cloakroom | Intel: "Ravi keeps a backup of the whole forum on his laptop." (a lead) | `set_global eh_leaf_delivered`: the envelope was the leaf the rite reads from; the end game is stronger. `reveal_hostiles` one robed doorman in the hall. |
| Wrona | "My tobacco tin's in my coat. Gwen's locked the hatch." | Cloakroom | `set_global eh_sea_door_known` (a second way down at close: arrive behind the circle, §10) and a **harbour lamp** item (light in the undercroft) | none |
| Hargreaves | "Siobhan took my photocopy. It's in her office tray, and my thesis needs it." | Office | A spare **ward charm** item and `set_global eh_player_warded` (the first dread wave in the end game is blocked) | none |

Backfires bite the end game, not the case, so a favour never strands a clue. Every favour also doubles as
a recovery route after a tamper (it grants every cell of its suspect, faded or not).

---

## 8. Verdicts and the close

### 8.1 Kinds (`when: "anytime"`, `reveal: "now"`)

| Kind | Route, parity across all five |
|---|---|
| `accuse` | Each suspect's hub: "I know what you are." → a warned confirm, then `#verdict:accuse` |
| `report` | Handler thread: "Name a member" lists all five → `#verdict:report:<s>` (SAFETYNET picks them up after the night) |
| `trust` | Each suspect's own story has one vouching beat: Hargreaves (speak for her to Siobhan over the photocopy), Wrona (cover for the flask with the harbour office), Menon (keep the shared login between you), Oduya (vouch for her to a buyer), Quayle (back her at the Society election) → `#verdict:trust` |
| `act` | The unique-item choice (§8.3) |
| `ko` | Combat is on (Eldritch Hacker). A KO counts as an accusation; first-punch warning (§3.8) |

### 8.2 Close

Warned, through the handler: "Once you go below, there's no coming back up to ask questions. Anyone you
haven't named stands in the circle." with "Go below" (`#unlock_door:lodge_undercroft #verdict_close`)
and, when `eh_sea_door_known`, a second option "Go by the sea door" (same tags, plus
`#set_global:eh_by_sea:true`), and "Not yet, I want to check something". The forced close at three wrong
calls is also warned (§10). On close, anyone without a verdict is ruled clear, "Not named".

### 8.3 The unique item (§3.5)

On earning Quayle's sigil cell (`onEarn`, a neutral global `lodge_sigil_sighted`), the handler texts:
"Confront her now. This can't be taken back." (`#verdict:accuse:ded_l_quayle`), "Have it taken off her
before the rite. This can't be taken back." (`#verdict:act:ded_l_quayle`), or "Leave her be and watch
where she goes" (no verdict; she still needs naming). The hub re-offers it on neutral words ("About the
sigil"). Credits lines speak of "the sigil-bearer", never her name (text parity).

---

## 9. Tamper and recovery

Three beats. Every list mixes guilty and innocent cells (DL32(e)), and every fadable cell has an ungated
second route (DL7).

| Beat | When | Tamper list (fades the first unheld) | What the player sees | Recovery (ungated) |
|---|---|---|---|---|
| **T1 The shredder** | The tide chime: a timer ~15 real minutes after the lecture ends, or `gameClock` 22:00 | Hargreaves `where`, Quayle `where`, Wrona `where`, Menon `where` | "Someone has been in the office: last night's door report has gone through the shredder, and the controller's history for one door is wiped." (the door-log grant for that row is gated `!deduction_faded_<cell>`) | **Shredded-document** in the office bin (8 to 10 strips, P5) grants the faded cell; and Ana the caterer opens a topic for the vestry corridor ("I saw who went down there at quarter past nine"); the dusted vestry handle for Quayle; feeds and Kwame for the others |
| **T2 Someone talked** | A pressed witness's report (`#report`, §3.3), Kwame or Gwen | Oduya `have` (the leaf), Wrona `have` (the flask), Quayle `have` (the sigil) | "Kwame told someone you were asking. The cloakroom's been gone through." | Oduya: phishing mailbox or her favour; Wrona: his favour; Quayle: the vestry robing chest or her favour |
| **T3 A wrong accusation** (P12) | The first wrong call, in `onWrongGuilty` | Menon `have` (keys), Oduya `online`, Hargreaves `have` (charm) | "They know someone is asking. A page is missing from the key register." | Menon: his favour or his laptop; Oduya: the printout or Menon's mailbox; Hargreaves: her tote or her favour |

A wrong guess at a PIN, password or lock never tampers (S9): only a wrong accusation and a pressed
witness do. The debrief lists what was destroyed and what was recovered.

---

## 10. How wrong calls feed the end game (S5)

The end game is the rite in the undercroft. The case writes the server-owned globals of §3.9
(`deduction_wrong_calls`, `deduction_missed`, `deduction_right`, `deduction_solved`,
`deduction_closed`, `deduction_outcome_<s>`); the undercroft reads them. No new engine for "different
stats": pre-placed hidden variants (§5.7) revealed by `onClose` with a `condition` on the counts.

### 10.1 During the case (bites at the verdict, `reveal: "now"`)

| Trigger | Effect | Why the player feels it |
|---|---|---|
| Any wrong call | `set_global eh_circle_warned` (`cost: true`): Gwen locks the cloak hatch for good (the cloakroom needs a lockpick from then on) and the robing chest's code changes (the lectern's marginalia reads differently, `textVariants`) | A route closes |
| Wrong call 1 (`escalation`) | `set_global eh_tide_1`: a `gameClock` anchor jumps the clock to 22:40; the handler: "The tide's turning early. They've moved the rite up." | The phone clock visibly jumps: **hastened** |
| Wrong call 2 | `set_global eh_tide_2`: the clock jumps to 23:20; `reveal_hostiles` the robed doormen in the hall; a 10-minute warned countdown timer starts | A fight, and time pressure |
| Wrong call 3 | `set_global eh_tide_in`: the handler's warned forced close ("The water's in the undercroft. Go now?") with "Go" (`#verdict_close`) and "Not yet" | The case ends on the player's word, never by surprise |
| Accusing a given innocent | That suspect's `lose_ally` (their favour and "show me" close), written on both `onWrongGuilty` and `onRightGuilty` for parity (DL32(d)) | You lose a helper whatever their truth |

### 10.2 At close (the undercroft)

| Condition (server-written) | What waits below |
|---|---|
| `deduction_solved` | **The Dreamer stirs**: a weak manifestation (`ded_l_manifest_dim`, low `maxHP`), no robed figures; the tide gate is armed at once |
| `deduction_wrong_calls == 0` and `deduction_missed >= 1` | **The Dreamer wakes**: `ded_l_manifest_waking`, plus one robed figure per missed cultist (`onClose` with `deduction_missed >= 1`, `>= 2`) |
| `deduction_wrong_calls >= 1` | **The Dreamer rises**: `ded_l_manifest_risen` (more HP, faster attacks, a dread wave) plus the warden; a missed cultist adds robed figures as above |
| `deduction_wrong_calls >= 2` | As "rises", and the tide gate needs a second press under attack |
| Favour backfires (`eh_focus_restored`, `eh_leaf_delivered`) | Each adds HP or an extra attack pattern to whichever manifestation appears |
| Rewards (`eh_player_warded`, `eh_by_sea`, the harbour lamp) | Blocks the first dread wave; arrives behind the circle (first strike); lights the dark undercroft |

The **tide gate** (esd-pushbutton, warned confirm, `activatedVar` written by E6) floods the circle and
ends the encounter once the manifestation is weakened. Fun, not hard: even the worst case is beatable,
and a solved case makes the fight a short victory lap.

### 10.3 Beyond this mission

The user wants wrong calls to feed the wider game (a Cthulhu encounter with different stats, or the
hostile half of the game). This mission exports `eh_lodge_wrong_calls`, `eh_lodge_missed` and
`eh_lodge_solved` through `exportGlobals` (mirrors of the server counts, written by `onClose`), so a later
Eldritch Hacker mission can read them. G4 checks that server-owned values export.

---

## 11. Ending and debrief

1. The case closes (warned) → **the debrief** (§3.10) opens first: one card per member with the truth in
   the mission's nouns, the player's verdict, their own mark and reasons, the clues held, why (the clause
   that matched or failed), and for any wrong or missed call which clue would have settled it and where.
2. Then the player goes below: the undercroft encounter set by §10.2.
3. Pressing the tide gate (or the forced close's aftermath) completes `lodge_rite_ended`, sets
   `lodge_ending`, and the credits roll (`bond_visualiser`, header "CASE CLOSED", never "MISSION
   COMPLETE"). Credits lines, one per member alike for each outcome (DL32(c)): "<Full name> walked free
   to the circle." (`missed_guilty`), "<Full name> was thrown out of the Society for nothing."
   (`wrong_guilty`); count lines: "The Dreamer only stirred." (`deduction_solved`), "The tide came in
   early." (`deduction_wrong_calls >= 1`); sigil lines by the player's choice ("You faced the sigil-bearer
   down.", "The sigil was taken before the rite.", "You watched the sigil-bearer go below.").
4. `debrief.closingLine` (server-held): "One sigil, one shared login, one tattoo too many. A handle,
   a tattoo or a leaf on its own proved nothing; it took two signs together."
5. The handler's last message reflects the counts only (parity).

`solvedTask`: `lodge_case_solved`; `scoreLine: true`.

---

## 12. Learning aims (CyBOK-style)

| CyBOK area | What the player does | What they should take away |
|---|---|---|
| **Human Factors** | Talks witnesses round, presses one, does favours, reads people's posts | People overshare and help strangers; pressure has costs; a favour is a classic pretext |
| **Human Factors / Adversarial Behaviours** (social engineering) | Pretext call with prep; two phishing lures; a landing page | Pretexting runs on facts the caller already holds; good lures are specific; verify before you share |
| **Privacy & Online Rights** | OSINT on the forum and Tidings; a feed post gives a PIN | What you post (a founding year, where you are, when) is reconnaissance for someone else |
| **Authentication, Authorisation & Accountability** | A shared admin login told apart by device and time; a lockout on the phone; a cloned card | Shared accounts destroy accountability; lockouts beat guessing, so attackers go for people; a card is not a person |
| **Physical security** (within Human Factors / Security Operations) | Lockpicks, an RFID clone, a biometric reader beaten with a lifted print, unlocked screens, a printout on the copier | Biometrics are not secrets; clear desk and screen lock exist for exactly these windows |
| **Security Operations & Incident Management** | Reads the door log, flags the impossible card use; recovers after tampering | Logs record credentials, not people; spot the impossible; evidence can be destroyed, so collect early and keep a second source |
| **Forensics** | Dusts glasses and a handle; reassembles shredded paper; reads post metadata | Attribution by metadata; data remanence (shredding is not destruction) |
| **Reasoning from evidence** (attribution, cross-cutting) | Uses the profiles, the counts and elimination; the debrief shows the deciding clue | One indicator is never proof; act on what you can show; acting on a hunch warns the adversary |

---

## 13. Walkthroughs

### 13.1 Fast route (about 20 to 25 minutes)

1. Foyer: the handler's brief and the board. Gwen: the first question is free ("Who's in tonight?").
2. Hall: meet the five. "Show me" with each: Quayle's and Wrona's tattoos, Menon's USB, Oduya's loupe,
   Hargreaves's photocopy. Five clues in five minutes; the board fills.
3. Library: the catalogue PC (forum and directory) fills the `online` row except the DeepOne pair. Menon
   has printed the moderation report; take it from the copier: Menon and Oduya both post as DeepOne.
   Hargreaves's tote while she gets coffee: leaf and charm → **the nudge: "You have enough to decide about
   Mei Lin."** She is clear.
4. Foyer: Gwen goes for tea; lockpick the cloak hatch. Oduya's briefcase (lockpick): **the Codex leaf →
   Oduya fits Scribe.** Wrona's coat: the flask → Wrona clear. Accuse Oduya in the hall (right call).
5. Ring the office phone from the foyer; Siobhan walks out; clone her card as she passes (or ask her the
   time and clone in conversation); emulate at the office. Door log: flag the impossible caretaker swipe.
   **Quayle was at the vestry, and she has the tattoo → Tidemarked.** Accuse her; the key register clears
   Menon.
6. Message the handler: "Go below." Debrief: all right. The Dreamer only stirs; press the tide gate.
   Credits.

### 13.2 A creative route (social media and devices, no lockpicks)

1. Read Tidings on the catalogue PC: Oduya's post at 21:10 (front row) and her shop's founding year.
2. Oduya steps out for air; her phone is on the charger. Try the year as the PIN: the forum app is signed
   in as DeepOne.
3. On the foyer guest PC, build a forum-hosting renewal page and send Menon a lure. It lands; his mailbox
   has "Delphine asked for the DeepOne login again." Send Oduya a collector's enquiry; her mailbox has the
   insurer's note about leaf 213. **Oduya: Scribe**, without touching her briefcase. Report her to the
   handler.
4. At the bar, Kwame points out the Professor's sherry glass. Dust it; lift her print. At the vestry,
   the biometric reader accepts the lift. The Codex lectern's marginalia gives the robing chest code.
   Inside, her robe with the **Drowned Star sigil**. The handler offers the choice: have it taken before
   the rite (an `act` verdict).
5. Wrona asks for his tobacco tin; Gwen offers you her keys if you'll mind the desk. Do the favour:
   his cells fill, he's clear, and he tells you about the sea door.
6. Vouch for Hargreaves to Siobhan (`trust`). Menon remains: the counts settle him (sigil, leaf, flask
   are all elsewhere; the keys must be his). Trust him too, or leave him "Not named".
7. Go by the sea door, lamp in hand, and take the circle from behind.

### 13.3 A recovering route (wrong call, then put it right)

Accuse Wrona on the tattoo alone: wrong. The clock jumps to 22:40, Gwen locks the hatch, and the key
register page goes missing (T3). The player reads the toast ("Wrong call: Tomasz Wrona was
not one of them."), goes back to the profile card, sees Tidemarked needs the vestry too, and finishes the
case through the door log and the phishing routes. Below, the Dreamer rises: a harder fight, still
beatable, and the debrief shows "You named him before the evidence decided it."

---

## 14. What makes this fun

- **You always know what's left.** Twenty face-down cells on the board are a to-do list; every system
  in the lodge fills one. The player never wonders "is there more?".
- **Many keys, one door.** Every cell has two or more ways in. A player who loves lockpicks, one who
  loves phishing and one who loves chatting all finish, and each feels the route was theirs.
- **Making the windows yourself.** Ring the phone, trip the projector, put out the catalogue, mind
  Gwen's desk: the NPCs move because you made them, and the window is yours to use.
- **Clever, not lucky.** Every guilty call can be made from shown evidence, and the counts let the
  player clear someone they never searched ("the keys must be his"). The nudge confirms they have enough
  without saying which way.
- **The shared handle trap is fair.** The brief says the login is shared; the printout shows it from two
  devices. Players who read carefully feel smart; players who don't learn exactly why one match is not
  proof, from the debrief, at a cost they can recover from.
- **Temptation with a price tag.** Favours pay out (a lamp, a ward charm, a sea door) whether or not the
  asker is guilty, so the warning "don't do favours for anyone you haven't cleared" is a real choice.
- **Consequences you can see.** A wrong call jumps the clock on your phone and changes what waits below.
  A perfect case makes the finale a victory lap; a sloppy one makes it a fight.
- **Cosmic horror with a light touch.** A Victorian chapel on the sea wall, a flooded crypt, a sigil
  pinned to a robe, a tide that comes in when you're wrong: pulp atmosphere without gore.
- **Everybody has a secret.** The innocents hide things too (a shared login, a flask, a photocopy), so
  talk is fun to pick apart, and finding an innocent's secret and choosing to vouch for them is its own
  small reward.

---

## 15. Gaps against the engine and the plan; Phase 10b hooks

### 15.1 Gaps

| Id | Gap | What this mission needs | Options |
|---|---|---|---|
| **G1** | A feed fact "may be granted only by its post" (README, Social media feeds) is an error rule, but a deduction cell needs two routes | Oduya `where` and Hargreaves `where`/`have` list a feed post as one route | (a) a validator and server carve-out: a feed fact that is a deduction cell may also be named by declared `routes`; (b) feeds carry non-cell hints only and the cells keep their other routes (the table still has two each without F for all but Oduya `where`, which then needs a third route, e.g. Kwame); see D8 |
| **G2** | Phishing as a clue route is named in §1 (the main loop) and S20 but no section, fixture or lint shows it | Found-account mailbox highlights that grant cells (`via: "mail"`, `room` set, §4.2) | Add a worked pattern to §3.12 ("P13 Their own inbox") and to the showcase scenarios; confirm `grants` on a found-account mailbox's `seededMessages` reaches the deduction claim path |
| **G3** | "Show me" from the suspect's own chat is allowed in §3.2 but has no lint distinguishing a showing (true) from a claim (S12) | Each suspect grants one cell from their own ink | A DL31 note: a suspect's own `#grant_fact` must be on a "show" line; reviewers check it |
| **G4** | `exportGlobals` of server-written deduction counts is not covered in §3.9 or §4.4 | Carry `eh_lodge_*` to later Eldritch Hacker missions | Confirm export of server-owned globals; or mirror them with `onClose` `set_global` (server-run lists, so still server-written) |
| **G5** | A boss-scale manifestation (Cthulhu-like) | Large hostile with HP and attack variants | Pre-placed hidden variants exist (§5.7); the sprite size and a "dread wave" area attack may need art and a small combat addition. Art spend needs approval |
| **G6** | `fresh_air` (and pipe/smoking) need: no icon or pose yet | Terrace trips | Reuse a generic icon, or new pose art (approval) |
| **G7** | No device verdict that names "whoever is in the vestry" without a leak | A seal lever (P9) | Not used in v1 (D5) |
| **G8** | Ops-log grants every flagged row's cells in one completion (P3 risk) | Four `where` cells at once | Accepted (it is the reward for the hardest lock); per-row grants would need an ops-log change like E7 (backlog) |
| **G9** | `gameClock` anchors are the only "hasten" lever; timers run in real time | The visible clock jump plus escalation | Enough for v1; a "move timer earlier" action is backlog |

### 15.2 Phase 10b hooks used (all built before this mission, S10)

| Hook | Used? | Where |
|---|---|---|
| **E4** RFID ids in payloads | **Yes** | Cloning Siobhan's or Quayle's card is recorded by card id: the debrief and the handler can say whose card you used ("You went in on the secretary's card"); a `where: { cardId }` trigger adds a caught-risk bark |
| **E5** How a lock opened (`method`) | **Yes** | A picked cloak hatch (`method: "lockpick"`) vs Gwen's key: Gwen notices a picked lock (a bark and influence loss), not a keyed one |
| **E6** esd-pushbutton writes `activatedVar` | **Yes** | The tide gate in the undercroft |
| E7 per-record writes | No (door log is ops-log, not log-filter) | — |
| E3, E8, E10, E11, E12 | No (no concern form, ledger log, money trail, coverage form or segmentation map in an Eldritch Hacker case, Q10, S19) | — |

Phase 10 core features used: the board in `deduction` mode, counts and the nudge, three profiles with
`all`, marked clues with `markedLabel`, `revealsFacts` pickups, triggers on `fingerprint_identified` and
ops-log globals, feeds (G1), the OSINT and mail routes, `#grant_fact`, `#verdict` (five kinds),
`#verdict_close`, `#deduction_favour` with `reward` and `onBackfire`, `deduction_tamper` with recovery,
`onEarn`, `escalation`, `solvedTask`, `onClose` with count conditions, `reveal_hostiles`, `lose_ally`,
the debrief with `closingLine`.

---

## 16. Risks

| Risk | Mitigation |
|---|---|
| **Scope.** 8 rooms, 9 NPCs, 20 cells with 2 to 4 routes each, five favours, phishing, needs | Build in slices (rooms and cast; the case and board; routes by system; needs and levers; end game); the simulator checks every slice; D11 offers cuts |
| **Too easy to stumble through** (so many routes the case solves itself) | Opening rooms decide only Hargreaves (§5.3); the decisive guilty clues sit behind a lock, a phish or a window |
| **Too hard / stranded** after tampering or a KO | Every fadable cell has an ungated route and a favour; witnesses `koImmune`; the sim runs all verdict combinations (DL6) |
| **Leaks before disclosure**: ink served whole, inventories, object names | Comparable items (§5.2), neutral container names, credits by role, outcome parity; ink names only via the accepted limit |
| **Tone parity slips** (the guilty written colder) | Same beat list per suspect; dialogue review checks line counts and register |
| **Needs timing** (windows too short, reload resets) | Measure use and walk times (office-life skill recipes); every window is optional because each cell has another route |
| **Classifier stops** on phishing and pretext text | Social-engineering text goes to `opus48` under CVP; a stop is reported, not reworded |
| **The end game fight frustrates** after wrong calls | Scaled variants all beatable; rewards (ward charm, lamp, sea door) soften it; tide gate ends it |
| **Shared-handle confusion** reads as a trick | The brief says it plainly; the printout shows two devices; the debrief explains |
| **G1 blocks feeds as cells** | D8: fall back to hint-only feeds with a third route |

---

## 17. Open decisions for the user

Each with options and a recommendation (R).

| # | Decision | Options | Recommendation |
|---|---|---|---|
| **D1** | Placeholder names: the Society and the cult | (a) R'lyeh Society for Oceanic Antiquities + the Drowned Star; (b) wait for the universe-bible pass before building | **(a)** now, renamed in the bible pass |
| **D2** | State how many are guilty (`guiltyCount`, S1)? | (a) unset, `reveal: "now"`; (b) "two of them" with `reveal: "end"` and the final call | **(a)**: wrong calls must bite during play for `costly` EH stakes; the counts and nudge already make it fair |
| **D3** | Nudge | on / off | **On**: the first deduction mission should teach the board |
| **D4** | Verdict kinds | (a) accuse, report, act, ko, trust; (b) drop trust | **(a)**: vouching for an innocent with a secret is one of the best beats |
| **D5** | A device verdict (P9 seal lever, S18) | (a) none, the esd-pushbutton is the end-game tide gate; (b) per-suspect lock-in devices (one per routine room) | **(a)** for v1; (b) needs a "who is in the room" condition (G7) |
| **D6** | End-game form | (a) a short fight whose stats scale, ended by the tide gate; (b) a ritual-disruption puzzle only; (c) both | **(a)**, fun not hard; puzzle elements via the tide gate |
| **D7** | How "hasten" shows | (a) clock jumps + escalation + a countdown only after two wrong; (b) a real-time countdown from the start, shortened per wrong call | **(a)**: no time pressure for careful players |
| **D8** | Feeds as cell routes (G1) | (a) engine carve-out so a feed fact can be a cell with other routes; (b) feeds as hints only | **(a)** if small (one validator rule and the server's feed earn already handle cells); otherwise (b) for v1 |
| **D9** | Export the lodge outcome to later EH missions (G4) | yes / not yet | **Yes**, as `eh_lodge_*`, once G4 is confirmed |
| **D10** | BLE scanner | (a) locator flavour only; (b) drop | **(a)**, it is cheap and fits "use all the devices" |
| **D11** | Scope cuts if needed | (a) keep all; (b) fold the servery into the bar and Ana into Kwame's fallback; (c) drop the second phishing target | **(a)**, with (b) as the first cut |
| **D12** | Handler | (a) a new Eldritch Hacker handler (placeholder); (b) HaX as in fixture A | **(a)**, named in the bible pass |
| **D13** | Mission scoring | `tasks` (a wrong call costs score) / `completion` | **`tasks`**, so `solvedTask` matters |
| **D14** | Q11 still open: the ops-log door log as the Eldritch Hacker door log | yes / no | **Yes** (no relabelled VPN log) |
