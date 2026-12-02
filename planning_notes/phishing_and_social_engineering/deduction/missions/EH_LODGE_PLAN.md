# Eldritch Hacker lodge: deduction mission plan (rev 2)

Status: **plan only, revised after review round 2** (`reviews/EH_LODGE_R1.md`; "Round 1 outcomes" and
"Round 2 outcomes" map every finding to a section here). No game files are written by this plan. Working
title **"Members' Night"** (placeholder). Written against the deduction plan
(`DEDUCTION_IMPLEMENTATION_PLAN.md`, "the plan") as amended by the user's sign-off
(`SIGNOFF_ANSWERS_2026-12-02.md`, S1 to S20). Section numbers such as §3.4 are the plan's.

The bar: **fun, engaging and fair, not hard.** Players should feel clever, find their own way in, and
enjoy the cosmic-horror flavour. Every name is a placeholder until the universe-bible pass.

**What changed in rev 2, in one paragraph.** The two phones now work the same way: each charges beside its
owner and opens in that owner's window (N1). "Hasten" is carried by a tide board in the foyer that reads
the server's counts, not by clock jumps, which cannot work (N2, D7). Menon's lure now pays: his mailbox
holds the vestry reader's enrolment list, which tells the player whose print to lift (N3). The vestry
stairs and the sea door are NPC-only RFID doors that no player tool opens (N4). The sigil knot uses the
string global only (G12); Oduya's lure uses `revealedBy` (G2); levers are needs jobs so the "two birds"
bark fires, and the horror answers through lighting and music, not ambient sound (G13). Fifteen small
fixes (n1 to n15), a better finale for a solved case (n13), and §17 rewritten for the owner (n12, D20).
DL8 hand-checked again after every move (§5.3): it passes.

Contents: 1 Premise and stakes · 2 Cast and mechanics parity · 3 Rooms · 4 The case · 5 Clue routes and
the DL8 check · 6 Needs, levers and kit · 7 Favours · 8 Verdicts and close · 9 Tamper and recovery ·
10 Stakes and the end game · 11 Ending and debrief · 12 Learning aims · 13 Walkthroughs · 14 What makes
this fun · 15 Gaps · 16 Risks · 17 Decisions for the owner · 18 Later (cut from v1).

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
the handler (placeholder: a new Eldritch Hacker handler), a lockpick set, a fingerprint kit, an RFID
cloner and a field notebook (the board).

**The job.** Five members are under suspicion. The handler's field brief (the profile card) says what
marks one of the circle. Find who fits, name them, then go down and stop the rite.

**Stakes, told up front** (`disclosure: "brief"`, `rigidity: "costly"`, the Eldritch Hacker default, S5).
They say exactly what the server counts (§10, `deduction_case.rb:349`): `briefText` "Every innocent you
name warns the circle and brings the tide in sooner, and what rises will be stronger for it. Vouch for a
cultist and they walk into the circle, and the tide comes in sooner still. Every cultist you name is one
fewer voice at the rite. Watch the tide board in the foyer."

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
| Ink beats | An opener; **three small-talk topics, all free, none grants**; one **"show me"** (free the first time, grants exactly one cell: a true thing you see); one **refusal** of the same shape ("What's in the bag?" → a polite no); a favour ask; a trust beat; an accusation knot; a wary branch |
| Influence | Same starting influence (50) and the same costs; caught snooping −15 for any of them |
| Wary path | Each turns wary when caught at their post (`npc_caught_at_post`, all five fire it) and has the same wary lines count; a wary suspect still shows and still asks the favour |
| Witness topics about them | **Exactly one** witness topic per suspect, charged the same, granting one cell (Kwame → Quayle's tattoo, Kwame → Wrona's terrace, Gwen → Hargreaves's vestry corridor, Siobhan → Menon's DeepOne, Siobhan → Oduya's DeepOne) |
| Bag | One bag each, the **same brass luggage lock** (lockpick), at the owner's post in an open room, reachable in that owner's window (§5.2) |
| Phone, if placed | A placed phone **charges beside its owner's post** and opens only in that owner's window: same 4-digit PIN shape (a date from a Tidings post), three tries, lockout until the owner next leaves their post (N1). Pocket phones are never reachable |
| Needs and window | One or more needs; **one window that takes them from their bag** (and phone, if placed), and **one player lever** that opens it, built as a needs job or magnet (§6.1) |
| Favour | One each, errand in the cloakroom, a reward for all, a backfire only on the guilty (server-held) (§7) |
| Verdict routes | The same five kinds through the same routes (§8.1) |
| Credits and debrief | One line per outcome for every member (DL32(c)) |

Allowed differences, none aligned with guilt: cell count (Quayle 4, Wrona 4, others 3: one guilty and one
innocent each way, DL21 quiet); a placed phone (Oduya and Hargreaves: one each way, each beside its owner);
needs counts (Menon 3, Oduya and Hargreaves 2, Quayle and Wrona 1: mixed); the AV laptop (Menon only,
innocent); vestry enrolment (Quayle guilty, Menon innocent, Siobhan a witness); `unlockFact` slot of the
favour (§7: guilty {online, where}, innocent {online, online, where}). Reviewers check every suspect's row
against this table (npc-dialog-review: line counts, register, topic counts, which beats grant).

### 2.3 Witnesses and others

| Id | Name, age, heritage, look | Post | Job in the case |
|---|---|---|---|
| `ded_l_steward` | **Gwen Pryce**, 63, Welsh; cardigan, keys on a ribbon | Foyer desk and cloak hatch | Witness (Hargreaves's topic); keeper of the cloakroom; lever target. **Cannot be pressed** (n14): her ink has no press beat, so her keys route is the only thing a wrong call costs her |
| `ded_l_barman` | **Kwame Mensah**, 41, Ghanaian British; waistcoat | Bar (servery folded in) | Witness (Quayle's and Wrona's topics); points out three glasses to dust, alike (§6.2); **the one pressable witness** (§3.3; T1, §9) |
| `ded_l_secretary` | **Siobhan Doyle**, 36, Irish; headset, staff RFID card on a clip | Secretary's office | Witness (both DeepOne topics; her post is the closed office, so DL8 does not count her, n15); gatekeeper (P10); her card is cloneable, her print is enrolled |
| `ded_l_handler` | The handler (top-level `phoneNPCs` entry, placeholder) | Player's phone | Brief, reports, the sigil choice, the warned close |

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
   office (RFID      (start)    (hatch: lockpick or Gwen's keys)
   or keypad)
```

| Room | Open? | What is here |
|---|---|---|
| **Foyer** (start) | Open | Gwen's desk and cloak hatch; the board (`case-file`, `mode: "deduction"`); the guest PC (`mail_terminal`, phishing and landing page); the lodge phone (rings the office; the pretext call); the fuse board (m9); the notice board (alarm company name; a harbour-pilots photo); **the tide board** (§10.1) |
| **Great Hall** | Open | The lecture; Menon's AV desk with the AV laptop (password-locked) and his laptop bag; a window with the green glow (§14) |
| **Bar** | Open | Kwame; glasses to dust; the kettle (tea and coffee needs); Oduya's stool with her briefcase and, on the shelf beside it, her phone charging; Wrona's stool with his duffel |
| **Terrace** | Open | Smokers' bench (`fresh_air`); the sea door down to the sea steps |
| **Library** | Open | Catalogue PC (`osint-workstation`: the forum and "Tidings"); Quayle's armchair and handbag; Hargreaves's desk with her tote and her phone charging; the copier |
| **Secretary's office** | **Locked**: RFID (Siobhan's card) or keypad | Siobhan's PC (membership roll); the door controller (`ops_log_terminal`) |
| **Cloakroom** | **Locked hatch**: lockpick, or Gwen's keys | The five favour errand items (§7). No evidence |
| **Vestry** | **Locked**: biometric reader (enrolled: Quayle, Menon, Siobhan) | The reader's own log panel; the robing chest (officers' robes, unlocked inside); the Codex lectern (lore, §14); the stairs down |
| **Sea steps** | **NPC-only**: `lockType: "rfid"`, `requires: "lodge_sea_seal"`, a card that exists nowhere | A wet stair; opened only by the close's "Go by the sea door" (§8.2) |
| **Undercroft** | **NPC-only**: `lockType: "rfid"`, `requires: "lodge_rite_seal"`, a card that exists nowhere | The rite; hidden manifestations and robed figures; the tide gate (`esd-pushbutton`). Opened only by the close (§8.2) |

**Why NPC-only RFID (N4).** A lockpick opens every key lock (plan §8 "A door only an NPC may open"), so a
key-locked stair would let the player walk into the end game mid-case. The pattern is fixture A's sanctum
(`scenarios/test_social_deduction_a/scenario.json.erb`, `requires: "a_sanctum_seal"`): no card with that
id anywhere, so neither the lockpick nor the RFID cloner opens it; the validator's "no item opens" warning
is expected and an ERB comment says so; `lockedHint` shows only for key locks, so a door sign carries the
hint ("Members of the inner circle only").

Foyer, Hall, Bar and Library are always-loaded neighbours for the needs system. The office and vestry are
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
  name, and every cultist you vouch for, brings the tide in sooner." (begins with §6.3's Text, DL9).
  `noBlameAllRight` "Every name matched the evidence. The circle is short of voices tonight."
  `noBlameWorkedOut` "You saw them for what they were. Naming them is what stops them."
- **Scoring** `tasks`; `solvedTask` `lodge_case_solved`; `scoreLine: true`.

---

## 5. Clue routes and the DL8 check

Rules: at least two routes per cell through different systems; clues come from **what a lock hides**,
not the unlock (S3); **truth only** (S12). **What a post or a claim *says* never grants; that a post
exists under a handle, with its metadata, is a record** (n7). So a suspect's own "show me" of a true
visible thing grants (her tattoo, her forum admin page, her photocopy), an O route reading which handle a
post went out under grants, and a timestamped photo is a record (S12's sigil-in-a-photo case). Feeds carry
hints and PIN material only (settled D8).

Systems: **T** witness topic · **S** "show me" · **C** container or pickup (`revealsFacts`) · **P** a PC or
laptop · **Ph** a placed phone · **O** OSINT (catalogue PC, post metadata) · **M** phishing →
found-account mailbox highlight · **L** the door controller · **B** the vestry reader's own panel ·
**R** records (membership roll, printout, notice-board photo) · **Fv** favour.

### 5.1 Route table (40 routes, plus one favour per suspect)

| Cell | Clue | Routes | Opening? |
|---|---|---|---|
| Quayle where | at_vestry | **L** door log: vestry reader "print accepted: H. Quayle, 21:13" (office) · **B** vestry panel, same row (vestry) | No |
| Quayle online | own_name | **O** her signed forum posts · **R** membership roll (office) | Yes (O) |
| Quayle have | wave_tattoo ✦ | **S** she rolls back a cuff · **T** Kwame: "Saw it when she rinsed a glass" | Yes |
| Quayle have | drowned_sigil ✦ | **C** her handbag: a sigil ring (library; tea window) · **C** robing chest: her name-taped robe, the sigil embroidered under the collar (vestry) (m1) | No |
| Menon where | in_hall | **L** door log: hall door, his card in at 21:02, out 21:40 · **P** AV laptop recording: him at the desk at 21:13 (password) | No |
| Menon online | posts_as_deepone ✦ | **S** shows his forum admin page · **T** Siobhan · **R** moderation printout on the copier (his print habit) · **M** his mailbox after the forum-host lure (the mailbox also holds the vestry reader's enrolment list, a hint, N3) | Yes |
| Menon have | lodge_keys | **C** his laptop bag (AV desk; projector window) · **P** AV laptop: the key-safe app, "spare set: R. Menon" | No |
| Oduya where | in_hall | **L** door log: hall door, her card in 21:05, out 21:25 (the lecture break) (n4) · **Ph** her phone: front-row selfie stamped 21:13 | No |
| Oduya online | posts_as_deepone ✦ | **S** shows her sale notices posted as DeepOne · **T** Siobhan · **R** the printout: "DeepOne 21:30 from DELPHINE-PHONE" · **O** the live post's device metadata (§14, fun 1) | Yes |
| Oduya have | codex_leaf | **C** her briefcase (bar stool; her terrace window) · **Ph** her phone: the insurer's note "leaf 213 travels with you tonight" · **M** her mailbox after the collector's lure (her private address is only on the membership roll: route `room: lodge_office`, `_why`, G2) | No |
| Wrona where | on_terrace | **T** Kwame: "Tomasz was out with his pipe when the tide bell rang, just after ten past" (n4) · **L** door log: terrace door out 21:05, in 21:20 | Yes (T) |
| Wrona online | not_on_forum | **O** the forum directory has no account for him · **R** roll: "Online: none" | Yes (O) |
| Wrona have | wave_tattoo ✦ | **S** he pushes up a sleeve · **R** the harbour pilots' photo on the foyer notice board | Yes |
| Wrona have | hip_flask | **C** his duffel (bar stool; pipe window) · **C** set down on the terrace bench while he lights his pipe (a pickup in his `fresh_air` window, M12) | Yes (bench) |
| Hargreaves where | at_vestry | **T** Gwen: "Asked me for the loo just after ten past, came back up the vestry corridor white as a sheet right after the tide bell" (n4) · **Ph** her phone: "creepy door!!" photo of the vestry door, stamped 21:14 | Yes (T) |
| Hargreaves online | own_name | **O** her forum posts · **R** roll | Yes (O) |
| Hargreaves have | codex_leaf | **S** she shows her photocopy proudly · **C** her tote (library; coffee window) · **Ph** her phone: a photo of the photocopy | Yes (S) |

Every cell has two or more routes through different systems except two, each with a `_why` on the route
(n3): **Wrona's flask** (two containers, one locked and one a needs-window pickup, plus his favour) and
**Quayle's sigil** (handbag and robing chest, plus her favour). The sigil's shape is deliberate: a device
route to the sigil outside the vestry would let one place decide every suspect (§5.3's rule), so it stays
C and C. Every cell has a server-earned or checked route (DL30). The door-log flag grants Quayle, Menon,
Oduya and Wrona `where` at once (G8); each grant carries `condition: "!globalVars.deduction_faded_<cell>"`
(§9). Hargreaves is not on the door log: her print is not enrolled, so the vestry row reads "print not
enrolled, 21:14" and names nobody (M2). The log's one flagged anomaly is a non-suspect row: the caretaker's
card at the vestry corridor and the sea door one minute apart (a card is not a person).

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

### 5.2 Lock parity and comparable items (M5, DL32(f))

Every suspect has one bag with the **same brass luggage lock** (the Society hands them out at the door), at
the owner's post in an open room, opened by the lockpick in that owner's window: Quayle's handbag (library
armchair), Menon's laptop bag (AV desk), Oduya's briefcase (bar stool), Wrona's duffel (bar stool),
Hargreaves's tote (library desk). Container names are neutral ("Handbag", "Laptop bag", "Briefcase",
"Duffel", "Tote"); item names inside are neutral ("Ring", "Robe"), the meaning lives only in withheld
`revealsFacts` text (m12). Every suspect `itemsHeld` one "Member card" and nothing else.

**Phones (N1).** Two placed `phone_friendface` objects, one guilty owner and one innocent (m6), each
**charging beside its owner's post**: Oduya's on the bar shelf by her stool, Hargreaves's on her library
desk by her tote. Each opens in its owner's window, with the same 4-digit PIN shape (a date from one of the
owner's Tidings posts: Oduya's shop anniversary, Hargreaves's cat's birthday), three tries, and a lockout
until the owner next leaves their post (`npc_left_post:<owner>`). Neither PIN appears as digits in any
text: the post gives a date ("Twenty years of Oduya Books today!", posted 9 June), the player writes the
PIN (§5.3). The other three phones stay in pockets.

### 5.3 The DL8 check (rev 2, after all moves; hand-checked against DL8's own definition)

DL8 as built (`scripts/validate_social/deduction.rb:1934-2196`): opening rooms are a breadth-first walk
from `startRoom` through doors with no lock or whose key, card or freely given code the player holds;
lockpicking and lifted prints count as closed (`lock_open?` matches only item `id`/`key_id`/`card_id`
and freely given codes); a route counts when its room is opening and no closed container encloses its
source; an NPC route counts only if its grant is gated on nothing but that NPC's own influence, questions,
wary state or the fact's own intel; favour routes count once their `unlockFact` is held and their room is
counted. DL8 fails if the opening facts make more than `maxGuilty` (0) guilty or leave fewer than
ceil(0.5 × 5) = 3 open; it warns if the opening facts plus any one closed place decide every suspect.

**Opening rooms:** Foyer, Hall, Bar, Terrace, Library. **Closed:** office (Siobhan's card is cloned, never
loose; the keypad code is on no free line, condition 1), cloakroom (Gwen's keys only on a gated line,
condition 3), vestry (biometric; condition 4), sea steps and undercroft (NPC-only RFID; condition 5). The
five bags (lockpick), the two phones (PIN, condition 2), the AV laptop (password). **Opening NPCs:** Gwen,
Kwame and the five suspects; not Siobhan, whose post is the office (n15).

**Opening facts (11):** Quayle tattoo (S, Kwame), own_name (O); Menon DeepOne (S, printout, his lure);
Oduya DeepOne (S, printout, O); Wrona tattoo (S, notice board), flask (bench), terrace (Kwame),
not_on_forum (O); Hargreaves vestry (Gwen), leaf (S), own_name (O).
- Hargreaves: vestry, own name, her one `have` cell is the leaf: no sigil, no tattoo, no DeepOne →
  **clear**.
- Wrona: terrace, not on forum, `have` full (tattoo, flask): Tidemarked fails on terrace → **clear**.
- Free clues left: `where` {vestry 1, hall 2} for Quayle, Menon, Oduya; `have` {sigil, leaf, keys} for
  Quayle's second cell, Menon's and Oduya's. Each of the three has a consistent guilty and a consistent
  innocent assignment (Quayle innocent only with keys and hall; Menon or Oduya guilty with the leaf or the
  sigil) → all three **open**.
- **2 decided, 0 guilty, 3 open (= ceil(0.5 × 5)): DL8 passes with no `allowEarly`.** No change from rev 1.

**Each closed place alone** (the ⚠️ fires only if one decides all five; none does):

| Place | Adds | Decides |
|---|---|---|
| Office | four `where` rows (L); the roll (nothing new); Oduya's leaf through her lure (route room = office, n1) | **Quayle guilty** (Tidemarked), **Oduya guilty** (Scribe), Wrona and Hargreaves clear; **Menon open** ({sigil, keys} over his cell and Quayle's second): 4 decided |
| Vestry | Quayle `where` (B), the sigil (robe) | Quayle guilty; `at_vestry` now full, so Menon and Oduya are both in the hall, with {leaf, keys} between them: both open. 3 decided |
| Quayle's handbag | sigil | Quayle guilty; Menon, Oduya open ({leaf, keys}). 3 |
| Oduya's briefcase | leaf | Oduya guilty; Quayle, Menon open ({sigil, keys}). 3 |
| Oduya's phone | `where` (selfie), leaf (note) | Oduya guilty; Quayle and Menon open (where {vestry, hall}, have {sigil, keys}). 3 |
| Menon's laptop bag | keys (the password card inside opens nothing in DL8's single-place count) | Menon clear; Quayle, Oduya open ({sigil, leaf}). 3 |
| AV laptop | Menon `where`, keys | Menon clear; Quayle and Oduya split {vestry, hall}: open. 3 |
| Cloakroom | favours whose `unlockFact` is an opening fact: Quayle, Wrona, Hargreaves (all `online`) | Quayle guilty; Menon, Oduya open. 3 |
| Wrona's duffel, Hargreaves's tote and phone | nothing new | 2 |

**The office decides both cultists (n1), accepted as pacing.** It is the strong room, behind a clone or a
pretext call, and the phish there is a lure the player had to set up. The margin is one cell: Menon stays
open only because the sigil and the keys are both unplaced. Hence **condition 6**.

**Conditions that keep this true** (the build checks each; the simulator confirms the table):
1. **The keypad code** (n2) is a code Siobhan set that nothing in the lodge prints. It appears in no
   opening-room object's `text` or `observations`, and only on the pretext call's line that is gated on the
   pretext passing. It is not Menon's favour reward any more (n5). No "founding year" anywhere.
2. **The phone PINs** appear as digits in no opening-room text and on no free line; Tidings shows a date in
   words or a different format, never the 4-digit string (`code_in?`, `deduction.rb:1936`).
3. **Gwen's keys** come only from her "mind the desk" choice, gated on `!eh_circle_warned`; no loose key
   object on her desk hook.
4. **The vestry's biometric `requires`** matches no loose item's `id`, `key_id` or `card_id`.
5. **The close's unlock lines** (§8.2) are on the handler, a top-level `phoneNPCs` entry that no room's
   `npcs` lists, and on choices gated by the close knot; otherwise a free `#unlock_door:lodge_vestry` from
   an opening-room NPC would make the vestry opening and Quayle guilty from the start.
6. **No route for the sigil or Menon's keys may sit in the office**, and no single place may place two of
   {sigil on Quayle, keys on Menon, leaf on Oduya}, or the third falls by count.
7. No witness speaks to Quayle's, Menon's or Oduya's `where`; Menon's enrolment email and Kwame's dusting
   tip are hints and grant nothing.

**Pairs** (not linted, for pacing): office + any bag of Quayle, Oduya or Menon decides four or five; the
"check the counts" moment comes when the sigil and both leaves are placed and Menon's one cell can only hold
the keys (§13.2).

---

## 6. Needs, levers and kit

The user's brief: a flexible approach to drawing NPCs away from their bags and PCs. Levers over
schedules: the player can cause every window, and the natural rhythm opens them for the patient. Needs
are rhythms that open windows; nothing is lost by waiting (settled D18).

### 6.1 People table (one window and one lever per suspect, §2.2)

**Every lever is a needs job or a magnet, never a scripted walk** (G13): `npc_left_post:<id>` fires only
for a needs job (`npc-needs.js:3405-3416`), and the phone lockout, the two-birds bark and the window
timing all read it and `npc_returned_post:<id>` (`npc-needs.js:1580-1586`).

| NPC | Post (`needsHome`) | Leash | Needs | Window | Player lever (as a job or magnet) |
|---|---|---|---|---|---|
| Quayle | Library armchair (handbag) | Library, Bar, Hall | `tea` (bar kettle) | Handbag; her sherry glass left on the bar (dust) | Ask Kwame to put the kettle on for the Professor: a `tea` job, she walks to the bar (m3) |
| Menon | AV desk (laptop bag) | Hall, Library, Bar | `caffeine`, `print` (copier), `social_media` | Laptop bag; the printout; his coffee cup (dust) | **Trip the projector** at the fuse board in the foyer: a job at the fuse board, he walks to it |
| Oduya | Bar stool (briefcase; phone on the shelf beside it) | Bar, Terrace, Library | `fresh_air`, `social_media` | Briefcase and phone | Put out the Society's first-edition catalogue in the library (`interests: books` magnet) |
| Wrona | Bar stool (duffel) | Bar, Terrace | `fresh_air` (pipe, often) | Duffel; the flask on the bench | Tell him the harbour office rang the lodge phone: a job at the foyer phone |
| Hargreaves | Library desk (tote; phone beside it) | Library, Hall, Bar | `caffeine`, `social_media` | Tote and phone | Ask her to fetch a reference from the stacks: a job at the stacks |
| Siobhan | Office PC | Office, Bar, Foyer | `tea` | Office empty (door shuts behind her) | **Ring her desk phone** from the lodge phone: a job at the foyer, she walks out to see who rang; her mug (dust) |
| Gwen | Foyer desk | Foyer, Bar | `tea` | Hatch unattended (lockpick) | "I'll mind the desk": she hands you her keys (only while `!eh_circle_warned`, §10) |
| Kwame | Bar | Bar | none | — | — |

**Caught snooping.** All five suspects and Siobhan fire `npc_caught_at_post`: a short bark, −15 influence
with that NPC, the wary branch. Never a lost clue, never a tamper, never a verdict.

### 6.2 The physical kit

| Device | Job |
|---|---|
| Lockpick | The five bags; the cloak hatch. Never the vestry, sea door or stairs (§3) |
| Fingerprint kit | Lift Quayle's (sherry glass), Menon's (coffee cup) or Siobhan's (mug) print: any of the three opens the vestry. Kwame's tip names all three alike ("Nobody's cleared the sherry glass, Ravi's cup or Siobhan's mug all night"), so it leans on no one; Menon's enrolment email (§5.1) says why those three |
| Biometric reader | Vestry gate; its own panel is a clue source and a lesson (n6, below) |
| RFID cloner | Clone Siobhan's staff card in conversation; emulate at the office (m10) |
| Keypad | Office, second route: the code from a pretext call to Siobhan (prep: the alarm company's name on the foyer notice board). Nothing else gives it (§5.3 condition 1) |
| Door controller (ops-log) | Office: four `where` cells; flag the caretaker anomaly |
| Phone PIN | Oduya's (her shop's anniversary date, from Tidings) and Hargreaves's (her cat's birthday, from Tidings) |
| AV laptop password | From Menon's laptop bag (a card in the pocket) or Oduya's favour reward |
| esd-pushbutton | The tide gate in the undercroft (E6) |

**The live print row (n6).** A `biometric_scan` trigger (`result: "accepted"`, any owner) sets
`lodge_vestry_print` to the owner's id; the panel's `textVariants` add a live row under that name
("print accepted: R. Menon, 21:52"), one variant per enrolled member, all written alike. The handler
texts once: "That row's you, under someone else's name. A print row is half a story; that's why the
profiles want two signs." The lesson lands as a moment, and it points at the profile rule, not at anyone.

### 6.3 Social media and social engineering

- **OSINT** on the catalogue PC: the forum (signed posts, directory, device metadata) and "Tidings".
- **Feeds** (`social_media` need: Menon, Oduya, Hargreaves): hints and PIN material only, never cells
  (settled D8, M4).
- **Phishing:** two lures (§5.1), one landing page. Lures, pretexts and landing pages are written on
  `opus48` (CVP).
- **Defender beat** (m11): after Menon's lure lands, Siobhan's toast: "Ravi forwarded me a dodgy renewal
  email. Everyone change your forum password." The debrief card: "What would have stopped this: MFA on the
  forum host, and not sharing the admin login."
- **Pretext call** to Siobhan for the keypad code; her `knows` checks claims against facts the player
  holds; the code line is gated on the pretext passing.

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
| Menon | where | The spare projector cable in his coat | Intel, a print hint (n5): "Kwame never washes my cup till closing, and my print's on the vestry reader. Don't ask why." A direct way into the vestry once the office has given his `where` | none |
| Oduya | where | Her umbrella, a buyer's envelope tucked in it | Intel: "Ravi's laptop password is his band's name; he told the whole bar": opens the AV laptop (M15: a real route, it clears Menon) | `eh_buyer_paid` (n9): the envelope was the buyer's cash; with it in hand she slips down to the vestry, one more voice at the rite; the end game is stronger |
| Wrona | online | His tobacco tin in his coat | `eh_sea_door_known` (a second way down, behind the circle, §8.2) and a harbour lamp item | none |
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
haven't named stands in the circle." The choices (all inside the close knot, so gated; §5.3 condition 5):
- "Go below": `#unlock_door:lodge_vestry #unlock_door:lodge_undercroft #verdict_close`. The vestry opens
  for a player who never lifted a print, and the stairs lead down.
- When `eh_sea_door_known`: "Go by the sea door": `#unlock_door:lodge_sea_steps
  #unlock_door:lodge_undercroft #set_global:eh_by_sea:true #verdict_close`.
- "Not yet".

The handler's `unlockable` lists `lodge_vestry`, `lodge_sea_steps` and `lodge_undercroft`. The third
wrong call's forced close is warned the same way (§10.1). Anyone without a verdict is "Not named".

### 8.3 The sigil choice, with no name in the ink (D15, M13)

Sworn is the sigil alone, so a shipped knot that says "Quayle has it" would be the answer. Instead:

- `onEarn` on the sigil cell (server-held, never shipped) runs `set_global lodge_sigil_holder =
  "ded_l_quayle"`. The global is declared `""` and named neutrally. A string value works as written
  (`deduction_case.rb:85-96`, `:518-520`; G12 closed), so there is no boolean fallback.
- The handler's knot "About the sigil" is **one template written five times**, one branch per suspect,
  identical but for the name and id: `{ lodge_sigil_holder == "ded_l_<s>" && deduction_verdict_ded_l_<s> == "" : … }`
  offering "Confront them now" (`#verdict:accuse:ded_l_<s>`), "Have it taken off them before the rite"
  (`#verdict:act:ded_l_<s>`), "Leave it and watch" (no verdict). The ink names all five equally.
- Credits speak of "the sigil-bearer". The handbag and robe items are "Ring" and "Robe" (m12).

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
A wrong guess at a PIN, password or lock never tampers (S9). The debrief lists what was destroyed and what
was recovered.

---

## 10. Stakes and the end game (S5)

The server counts (`deduction_case.rb`): `wrongCount` +1 only on `wrong_guilty` (:349), which drives
`escalation` (:652); `deduction_wrong_calls`, `deduction_missed`, `deduction_right` are written at each
verdict under `reveal: "now"` (:351-353) and at disclosure, and go to the browser as server globals
(`game.rb:258-261`, `main.js:163`); the outcome lists run at the verdict (:346). So:

### 10.1 During the case: the tide board (N2)

`gameClock` anchors are absolute and forward only (`game-clock.js:15-21`): they cannot add 30 minutes,
and a patient player is past any anchor time before a late wrong call. So the clock carries no stakes
(no anchors), and **the tide board in the foyer carries "hasten"**: a brass board whose `textVariants` read
the server-written counts, in order, first match wins (`&&` only, so each rung lists its combinations):

| Rung | Conditions (any) | Board reads |
|---|---|---|
| 3 | `deduction_wrong_calls >= 3`; `wrong >= 2 && missed >= 1`; `wrong >= 1 && missed >= 2` | "Undercroft: 4 ft and rising. The lower steps are under." |
| 2 | `wrong >= 2`; `missed >= 2`; `wrong >= 1 && missed >= 1` | "Undercroft: 3 ft and rising fast." |
| 1 | `wrong >= 1`; `missed >= 1` | "Undercroft: 2 ft and rising." |
| 0 | default | "Undercroft: 1 ft. Slack water." |

(`wrong` and `missed` are `globalVars.deduction_wrong_calls` and `globalVars.deduction_missed`.) A water
level, not a time, so it never contradicts the running clock. Each rung change also gets a handler line
(below), and the stairs' sign in the vestry repeats the level.

| Trigger (server) | Effect | What the player feels |
|---|---|---|
| Wrong call 1 (`escalation` wrongCount 1) | `eh_circle_warned` (`cost: true`: Gwen's ink stops offering her keys); T2 tamper; handler: "The tide board's moved. They know someone's asking, and they've moved the rite up." | The board rises a step; a route closes |
| Wrong call 2 | handler: "Another foot. There are men on the vestry stairs now." (they appear only at close, §10.2) | Dread, no fight |
| Wrong call 3 | handler's warned forced close: "The water's in the undercroft. Go now?" "Go" / "Not yet" | Ends on the player's word |
| **Vouching for a cultist** (`missed_guilty`) | The board rises a step (it reads `deduction_missed`); a top-level trigger on `global_variable_changed:deduction_missed` sends the handler's line "Whoever you just spoke for went straight to the vestry. Check the tide board." every time, not once | Hastened, as the user asked; visible; no engine change |
| Accusing anyone | That suspect's `lose_ally` (show me and favour close), on `onWrongGuilty` and `onRightGuilty` alike (DL32(d)) | You lose a helper whatever their truth |

Dropped from rev 1: the clock anchors `eh_tide_1`/`eh_tide_2`, "+30 min" and the `eh_tide_trusted`
boolean.

**Gap and recommendation (D19).** Vouching for a cultist raises the board but does not count toward the
forced close at three, because the ladder reads `wrongCount`, which only `wrong_guilty` raises. Counting it
needs an engine change (a stakes key such as `escalationCounts: ["wrong_guilty", "missed_guilty"]` read at
`deduction_case.rb:349`, the JS mirror, the sim, DL9 and conformance cases). **Recommend: not for v1.**

### 10.2 At close (the undercroft; `onClose` with count conditions)

| Condition (server-written) | What waits below |
|---|---|
| `deduction_solved` | **The circle falters** (n13, below): `ded_l_manifest_dim`; the tide gate is armed at once |
| `deduction_wrong_calls == 0` and `deduction_missed >= 1` | **The Dreamer wakes**: `ded_l_manifest_waking`, plus one robed figure per missed cultist (`>= 1`, `>= 2`) |
| `deduction_wrong_calls >= 1` | **The Dreamer rises**: `ded_l_manifest_risen` (more HP, a dread wave); missed cultists add figures as above |
| `deduction_wrong_calls >= 2` | The two robed doormen on the vestry stairs (revealed at close, away from every suspect) |
| Backfires | Each adds HP or an attack pattern |
| Rewards | `eh_player_warded` blocks the first dread wave; `eh_by_sea` arrives behind the circle (first strike); the lamp lights the undercroft; `eh_gate_known` marks the gate |

The manifestations reuse existing hostile sprites at scaled HP; the "dread wave" is a `lighting_dip` and a
line ("The dark presses in."), not new art (D20 (b)). The tide gate (warned confirm, `activatedVar` via E6)
floods the circle once the manifestation is weakened. Even the worst case is beatable.

**A solved case gets the best finale, not the flattest (n13).** Short, but the most spectacular:
1. The player comes down to a circle with gaps in it: two empty places, two robes hanging unworn on the
   hooks (`textVariants` on the hooks read `deduction_right`), the chant thin and ragged.
2. The rite falters on screen: a `lighting_dip`, the music drops a layer, and the Codex lectern's
   marginalia, read from the stairs, gains its last line: "Too few. The deep will not answer too few."
3. The dim manifestation half-forms and drags itself toward the steps; the robed figures who remain break
   and flee (no fight with them).
4. The tide gate is the climax, not a mop-up: the warned confirm, the sea comes through, a long
   `lighting_dip`, the music's closing cue, and the handler: "Slack water. Whatever it was, the sea has it
   back."
The worse cases keep the fight; the solved case keeps the spectacle and skips the grind.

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
   "The circle was too few, and the sea took back what stirred." (solved) / "The tide came in early."; sigil
   lines by the player's choice, about "the sigil-bearer".
4. `debrief.closingLine` (server-held): "One sigil, one shared login, one tattoo too many. A handle, a
   tattoo or a leaf on its own proved nothing; it took two signs together."
5. The handler's last message reflects the counts only.

---

## 12. Learning aims (CyBOK-style)

| Area | What the player does | Takeaway |
|---|---|---|
| Human Factors | Talks witnesses round, presses one, does favours | People help strangers; pressure has costs; a favour is a classic pretext |
| Adversarial Behaviours (SE) | Pretext call with prep; two lures; a landing page | Pretexting runs on facts the caller holds; good lures are specific; a phished mailbox leaks more than the login |
| Privacy & Online Rights | OSINT; a feed post gives a PIN | What you post is someone else's reconnaissance |
| AAA | A shared admin login told apart by device; a phone lockout; a cloned card | Shared accounts destroy accountability; lockouts push attackers to people |
| Physical security | Lockpicks, an RFID clone, a lifted print on a biometric reader, and the reader logging the player under someone else's name | Biometrics are not secrets; clear desks and screen locks matter |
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
| 5 | Ring Siobhan's desk phone; clone her card as she passes; office; flag the caretaker swipe | Q, M, O where (n11) | 14 → **Quayle: Tidemarked.** Accuse her (right) |
| 6 | Oduya goes out for air; lockpick her briefcase | O leaf | 15 → **Oduya: Scribe.** Accuse her (right) |
| 7 | Trip the projector; lockpick Menon's laptop bag | M keys | 16 → Menon clear |
| 8 | Handler: "Go below". Debrief all right; the circle falters; the tide gate | — | 16 of 17 (sigil unheld) |

### 13.2 A creative route (social media and devices, no lockpicks)

| Step | Action | Cells gained | Held |
|---|---|---|---|
| 1 | Steps 1 to 4 above | 11 cells | 11 |
| 2 | In the hall: the "DeepOne" live post appears while Menon's hands are on the projector; the metadata says DELPHINE-PHONE (fun 1) | (O DeepOne, held) | 11 |
| 3 | Oduya steps out; her phone on the shelf by her stool; PIN = her shop's anniversary date from Tidings | O where, O leaf | 13 → **Oduya: Scribe.** Report her |
| 4 | Foyer guest PC: phish Menon (forum-host renewal). His mailbox: the reader's enrolment list (Quayle, Menon, Siobhan). Kwame: "Nobody's cleared the sherry glass, Ravi's cup or Siobhan's mug." Dust the sherry glass; the reader accepts the lift and adds a live row in her name (n6); read the panel; open the robing chest | (M DeepOne, held); Q where, Q sigil | 15 → the sigil choice: "have it taken" (`act`) |
| 5 | Menon's one `have` cell can only hold the keys (sigil, both leaves, flask placed); the vestry's two prints fill `at_vestry`, so he was in the hall | — | Nudge: "You have enough to decide about Ravi." (clear, by count) |
| 6 | Wrona's favour: Gwen gives her keys if you mind the desk; fetch his tin | (W, held) | Sea door and lamp |
| 7 | Vouch for Hargreaves and Menon (`trust`); "Go by the sea door" | — | 15 of 17 |

### 13.3 A recovering route

Accuse Wrona on the tattoo alone: wrong. The tide board rises to 2 ft and the handler says so, Gwen stops
offering her keys, and T2 fades Menon's keys (the first unheld): his laptop bag is now empty of them. The
player rereads Tidemarked, clones Siobhan's card and reads the door log, then lockpicks Menon's bag: the
keys are gone, but the password card is still in the pocket (n8), and the AV laptop's key-safe app
restores the keys. Below, the Dreamer rises: harder, still beatable. The debrief: "You named him before
the evidence decided it."

---

## 14. What makes this fun

- **You always know what's left.** Seventeen face-down cells are a to-do list.
- **Many keys, one door.** Lockpick fans, phishers and talkers all finish.
- **Making the windows yourself.** Every suspect has a lever. **Two birds** (fun 2): ring Siobhan's phone
  and trip the projector within a minute and the office and the AV desk are empty together; the handler
  texts "Two birds. Nicely done." Three top-level triggers (G13): `npc_left_post:ded_l_secretary` sets
  `lodge_siobhan_away` true (`once: false`); `npc_returned_post:ded_l_secretary` sets it false;
  `npc_left_post:ded_l_menon` with condition `globalVars.lodge_siobhan_away` sends the line (once). Both
  levers are needs jobs (§6.1), so the events fire.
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
  - each wrong call: a `lighting_dip` from a top-level trigger on
    `global_variable_changed:deduction_wrong_calls` (`apply-actions.js:619-625`), a `hint` "Something
    knocks, under the floor.", a heavier music layer, and a new line in the Codex lectern's marginalia
    (`textVariants` on `deduction_wrong_calls`);
  - the tide board in the foyer rises (§10.1);
  - lifting a print in the vestry gets one cold bark: "The reader is wet. Seawater."
  Ambient sound keyed on a global does not exist; it is out of v1 (G14).
- **Nothing punishes patience.** No timers; evidence goes only when you push or guess wrong.
- **The best play gets the best ending** (n13): a circle too few to finish, and the sea taking it back.
- **Everybody has a secret**, and vouching for an innocent is its own small reward.

---

## 15. Gaps against the engine and the plan

| Id | Gap | What this mission needs | Recommendation |
|---|---|---|---|
| G2 | **Closed.** Phishing as a clue route gated on a learned address | Oduya's lure only once `se_intel_oduya_address` is held | `revealedBy` on her mail contact (`mail-data.js:58-71`), `requiresIntelToAttempt` as a belt (`phish-rules.js:631-655`), route `room: lodge_office` with `_why`. No engine work; add the pattern to §3.12 and a showcase |
| G3 | No lint tells a "show me" (true) from a claim (S12) | Each suspect grants one cell from their own ink | DL31 note: a suspect's own `#grant_fact` must sit on a show line; reviewers check |
| G4 | `exportGlobals` of server-written counts | `eh_lodge_*` | Mirror with `onClose` `set_global` |
| G5 | A boss-scale manifestation | Large hostile, a dread wave | D20: (b) for v1, existing sprites at scaled HP and a `lighting_dip`; new art and an area attack later, with approval |
| G6 | `fresh_air` need icon and pose | Terrace trips | Reuse a generic icon |
| G8 | Ops-log grants all flagged cells in one completion | Four `where` cells | Accepted |
| G10 | Escalation counts only `wrong_guilty` | Vouching for a cultist as a rung | D19: not for v1; the tide board and a robed figure below carry it |
| G11 | No per-kind reveal | `trust` reveals at once | Accepted (§8.1) |
| G12 | **Closed.** String value from an `onEarn` `set_global` | The sigil knot (§8.3) | Works (`deduction_case.rb:85-96`, `:518-520`; `wearables.rb:136-139`); fallback dropped |
| G13 | **Closed for v1.** Lighting on a global; "NPC back at post" | §14 | Lighting `variants` and `lighting_dip` exist; `npc_left_post`/`npc_returned_post` exist but fire only for needs jobs, so every lever is a job or magnet (§6.1) |
| G14 | Ambient sound keyed on a global: does not exist (`ambient-choice.js:18-30` fixed; no play-sound action in `apply-actions.js:186-212`) | "The sea quietens", "wet knocking" | **Out of v1**: music-layer switches, `lighting_dip` and a `hint` line do the job. Later, a small engine addition: either room `ambientSound` variants with a `condition` (the lighting pattern) or a `play_sound` action for triggers. Recommend the `play_sound` action, one action and a test, when a second mission wants it |

Removed since rev 0: G1 (feeds are hints), G7 (no device verdict), G9 (no timers).

**Phase 10b hooks used:** E4 (RFID card id: "You went in on the secretary's card"), E5 (a picked hatch:
Gwen notices, a bark and influence loss; a keyed one she does not), E6 (the tide gate). Not used: E3, E7,
E8, E10 to E12.

---

## 16. Risks

| Risk | Mitigation |
|---|---|
| Scope | 17 cells, 40 routes, 9 NPCs, no timers, no mid-case fight, no new end-game art (D20 (b)) (§18). Build in slices: rooms and cast; the case and board; routes by system; needs and levers; end game. The sim checks each slice |
| Too easy | The opening rooms clear two innocents and decide no cultist (§5.3) |
| DL8 margin | The office decides four, Menon open by one cell. §5.3's seven conditions are build checks; the simulator and DL8 confirm each slice |
| Stranded after a tamper or KO | Every faded cell keeps an ungated route; favours never strand (lockpick on the hatch); witnesses `koImmune`; T2 leaves the AV password card |
| Walking into the end game early | Stairs and sea door are NPC-only RFID (§3); only the close opens them |
| Structural leaks | Mechanics parity (§2.2, now with phones), lock parity (§5.2), neutral names, the five-branch sigil knot, no suspect routine in the vestry, three enrolled prints named alike |
| Tone or mechanics parity slips | npc-dialog-review checks every suspect's row against §2.2 |
| Needs timing | Measure walk and use times; every window has a lever and every cell another route |
| Classifier stops on lure text | `opus48` under CVP; a stop is reported, not reworded |
| The end-game fight frustrates | All variants beatable; rewards soften it; the gate ends it; a solved case skips the fight |

---

## 17. Decisions for the owner

Each: the question, the options, the recommendation, and why.

**D1. Names.** Use the placeholder names now (the R'lyeh Society, the Drowned Star, the cast)?
(a) Use them now and rename after the universe bible. (b) Hold the build until the bible names them.
**Recommend (a).** Renaming is a search-and-replace; waiting stalls the build.

**D2. Tell the player how many are guilty?**
(a) No: the player is not told the number, and each verdict is answered the moment it is given. (b) Yes,
"two of them", and every verdict is answered only at the end.
**Recommend (a).** A wrong call should cost something during play (the tide rises, a route closes); with
(b) nothing bites until the end.

**D4. Which ways can the player give a verdict?**
(a) All five: accuse them to their face, report them to the handler, have the sigil taken (act), knock
them out in the end game, or vouch for them. (b) The same without vouching. Note: vouching tells the
player at once whether that person was guilty, because the engine answers every verdict straight away.
**Recommend (a).** Vouching for an innocent is a warm moment, and vouching for a cultist costs a lot
(the tide rises, they join the circle), so the instant answer is paid for.

**D6. How does the end game play?**
(a) A short fight whose size depends on the player's calls, ended by pulling the tide gate. (b) A puzzle
only, no fight. (c) Both.
**Recommend (a).** The player's calls visibly shape what waits below, and the gate gives every player a
way to win.

**D7. How does the player see that the cult has been hurried along?**
(a) The tide board in the foyer rises one step and the handler says so; no countdown. (b) A real-time
countdown.
**Recommend (a).** The game clock cannot jump by a set amount and stalls for slow players; a board that
reads the server's counts always moves, and no countdown means no pressure on careful players.

**D12. Who is the handler?**
(a) A new Eldritch Hacker handler. (b) Agent HaX from the SAFETYNET missions.
**Recommend (a).** The horror line needs its own voice; HaX belongs to the corporate missions.

**D15. The sigil choice.** When the player finds the sigil, the handler offers: confront the bearer, have
it taken, or watch. If that dialogue names the bearer, anyone reading the game files learns who is guilty.
(a) Write the choice once per suspect, five identical copies, and let the server switch on the right one.
(b) Accept the leak. (c) Make the sigil need a second sign before it proves guilt.
**Recommend (a).** No leak, the moment stays, and the cost is some repeated dialogue.

**D16. Can the rooms that start open decide a cultist?**
(a) No: what the player can reach without beating a lock clears two innocents and decides no cultist.
(b) Allow one cultist to be worked out early by a clever count.
**Recommend (a)** (built that way). The locks and devices are the fun; the clever count still exists,
behind the AV laptop's password.

**D17. Can the player hit a suspect?**
(a) Fighting is on only for the end game; hostiles appear only on the vestry stairs and below; hitting a
suspect counts as naming them, with a warning before the first punch. (b) As (a), and suspects also cannot
be knocked out at all.
**Recommend (a).** Hostiles never stand near suspects and the warning stops accidents; (b) adds five
validator warnings for no gain.

**D19. Should vouching for a cultist count like naming an innocent?** Three innocents named forces the
close; a vouched cultist raises the tide board and adds a robed figure below, but does not count toward
the forced close.
(a) Keep it so. (b) Change the engine so vouching for a cultist also counts toward the forced close.
**Recommend (a).** It already costs something the player can see; (b) is engine work on the server, the
browser and the simulator.

**D20. End-game art.**
(a) New art for a large monster and a new area attack (needs the art and a combat change approved).
(b) Reuse existing hostile sprites with more health, and show the "dread wave" as the lights dipping and a
line of text.
**Recommend (b).** The end game does not wait on art; (a) can come in a later version.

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

Still open from the sign-off (not this mission's call): suspect headshots on the board, "Go back" on the
final-call confirm, `creditsTheme` for Eldritch Hacker.

---

## 18. Later (cut from v1)

Cut to make the first mission tight; each can come back in a sequel or a v2.

- **Ana the caterer and the servery** (folded into Kwame and the bar), and the shredder tamper with its
  shredded-document recovery (needed a timer or a second event).
- **The mid-case robed doormen and the 10-minute countdown** (D7, D17); **clock anchors** as the hasten
  signal (N2).
- **The robing chest's combination** (and the code change after a wrong call: no runtime re-lock); the
  chest is unlocked inside the vestry.
- **Wrona's whisky magnet** (m4); **the BLE scanner** (D10); **the second tide-gate press and the warden** (m8).
- **Clue types**: the lecture USB, the loupe, the ward charm as a clue (the charm stays as a favour reward).
- **Key register, vestry handle dusting, Quayle's member-card clone, Quayle's `prepare` routine** (each was
  an early-collapse route, a contradiction or a leak).
- **Ambient sound on a global** (G14); **new boss art and an area attack** (D20 (a)).
- **Feeds as cells** (D8), and the per-kind reveal and missed-counts-as-wrong engine changes (G10, G11).
