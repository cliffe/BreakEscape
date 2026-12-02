# Eldritch Hacker lodge: deduction mission plan (rev 6)

Status: **plan only, rev 6: rev 5 corrected by the carry spike** (`missions/SPIKE_CARRY_LEVER.md`,
dcf5a51bf). Rev 5 was the final fix pass after review round 5 (`reviews/EH_LODGE_R1.md`; "Round 1
outcomes" to "Round 4 outcomes" map every finding to a section here, and "Round 5 (final)" closed the loop). No game files are written by this plan. Working
title **"Members' Night"** (placeholder). Written against the deduction plan
(`DEDUCTION_IMPLEMENTATION_PLAN.md`, "the plan") as amended by the user's sign-off
(`SIGNOFF_ANSWERS_2026-12-02.md`, S1 to S20). Section numbers such as §3.4 are the plan's.

The bar: **fun, engaging and fair, not hard.** Players should feel clever, find their own way in, and
enjoy the cosmic-horror flavour. Every name is a placeholder until the universe-bible pass.

**What changed in rev 6, in one paragraph (the carry spike).** The spike proved the carry through one
door: the member is away about 28.5 s when the `accepts` object has `"useSeconds": 4`, and the player
reaches the post 2 to 3 s after `npc_left_post`. It also showed four things rev 5 got wrong, now fixed. A
delivered item is consumed (`npc-needs.js:4060`), so each lever item works once: every suspect (and
Siobhan) now has **three** lever items of their own, one lying about, one in Gwen's lost property and one in
Kwame's, all going to the same `accepts` object, and the player is told each one goes for good (§6.1). The
hand-over is cut: its hidden copy can never be carried (EQ17, `game.rb:1547`), and its `where: { itemId }`
trigger makes the item uncarriable (EQ16, `game.rb:1494-1499`). Asking Gwen or Kwame now hands the player
a lost-property item through `#give_item`, which works today. A room loads only when the player opens its
door, so every `accepts` object now sits in the foyer or the Great Hall, which the player has already
crossed to reach the drop room; Wrona's tide table goes to a tide clock in the hall, not the terrace (§3,
§5.3 condition 12). The cakes are a short local distraction (about 20 s, in the same room; word does not
travel between rooms), and their long line is cut to 40 characters. Siobhan, in the locked office, has no
needs life until the office loads, so the fast route reaches the office by the key safe and her clone route
is an open item (G17, §15). D21 is rewritten (§17 and the digest).

**What changed in rev 5, in one paragraph (R5).** Gwen's Welsh cakes now work on the shipped magnet
pattern (F1): the plate is a **start inventory item** Gwen gives the player at the door, not a source on her
desk; `lodge_cakes_servings` is declared at 12; `announce` names a scenario chatter pool; every suspect and
Siobhan start **already peckish** (the same `snack` numbers for all six), so a drop at any minute draws
someone; the player gets a short line at every drop and a different one when nobody can reach the room; and
the plate gives **at most two cakes each** (`perPerson` 2, D23), with exactly what that does in §6.1. The
hand-over's triggers are `once: false`, its branch reads `lodge_holding_<item> && !lodge_sent_<item>`, and
no lever item is a notes-type item (f1). Siobhan's sign-in sheet now belongs on a stand by the front door,
so her carry is one door each way (f2). Going below unlocks a "Stop the rite" aim at Finish, and the
handler no longer says "my notes" (f3). The hand-over line fits either room ("Leave it with me; they'll
have it."), and D21 counts six hidden copies (f4). §15 opens with what is still open at review close.

**What changed in rev 4, in one paragraph.** Every server-run condition is now written in the server's
grammar (`globalVars.name`, `===`, no bare names, no `==`), and §8.2 says exactly what the player sees
between "Go below" and the doors opening, which happens at the debrief's Finish (N1, n1). The two placed
phones are plain `phone` objects, not takeable, PIN-locked, with their clues in `contents` (N2). The lever is
now dependable and readable: every lever item says whose it is and where it belongs, every pickup gets a
bark in that person's voice, and every `accepts` object is used by nobody else (N3). Every suspect has the
same lever menu of three: carry it there yourself, hand it to Gwen or Kwame to pass on, or set out Gwen's
Welsh cakes (a shared magnet); and every pair of suspects who share a room can be emptied together (fun).
Every carry now crosses exactly one door each way, so the parity check is a timing band, not ±25 % (n3).
The first build slice is one cross-room carry, because nothing shipped proves one yet (n2). The lectern's
`accepts` moved to a side table (n4); the lever is repeatable (n5). DL8 re-checked by hand with X11 landed
(§5.3): it passes, unchanged. Rev 3's paragraph is kept in "Round 3 outcomes".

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
| Phone, if placed | A placed phone (type `phone`, not takeable, PIN-locked, clues in its `contents`, N2) **charges beside its owner's post** and is safe to open only in that owner's window: same 4-digit PIN shape (a day and month from a Tidings post), the same lock-screen hint "day and month", `maxAttempts: 3` per opening of the pad (r1: no lockout, the engine has none). Pocket phones are never reachable |
| Needs and window | One or more needs, plus the same `snack` need for all five; **one window that takes them from their bag** (and phone, if placed); and **the same lever menu** (§6.1, rev 6): (1) **three carries**: three things of theirs, each labelled with their name (one lying about, one in Gwen's lost property, one in Kwame's), any of which the player sets down in their room for them to carry through exactly one door to where it belongs, about 28 s away; each thing works once (it is put away for good); (2) **the plate**: Gwen's Welsh cakes, given at the door, one shared magnet for all five (and Siobhan), at most two cakes each, a short break of about 20 s inside the same room. Every suspect is also in exactly one **pair** that two carries can empty together |
| Favour | One each, errand in the cloakroom, a reward for all, a backfire only on the guilty (server-held) (§7) |
| Verdict routes | The same five kinds through the same routes (§8.1) |
| Credits and debrief | One line per outcome for every member (DL32(c)) |

Allowed differences, none aligned with guilt: cell count (Quayle 4, Wrona 4, others 3: one guilty and one
innocent each way, DL21 quiet); a placed phone (Oduya and Hargreaves: one each way, each beside its owner);
needs counts (Menon 4, Oduya and Hargreaves 3, Quayle and Wrona 2, each counting the shared `snack`: mixed); pair partners (the bar pair is Oduya and Wrona, the library pair Quayle and Hargreaves: one guilty and one innocent in each; Menon pairs with Siobhan, a witness, and that pair works only once the office has loaded, §6.1 and G17: the gap comes from Siobhan's locked room, not from Menon); the AV laptop (Menon only,
innocent); vestry enrolment (Quayle guilty, Menon innocent, Siobhan a witness); `unlockFact` slot of the
favour (§7: guilty {online, where}, innocent {online, online, where}). Reviewers check every suspect's row
against this table (npc-dialog-review: line counts, register, topic counts, which beats grant).

### 2.3 Witnesses and others

| Id | Name, age, heritage, look | Post | Job in the case |
|---|---|---|---|
| `ded_l_steward` | **Gwen Pryce**, 63, Welsh; cardigan, keys on a ribbon | Foyer desk and cloak hatch | Witness (Hargreaves's topic); keeper of the cloakroom; lever target; takes any lever item to pass on, and gives the player her plate of Welsh cakes at the door (§6.1). **Cannot be pressed** (n14): her ink has no press beat, so her keys route is the only thing a wrong call costs her |
| `ded_l_barman` | **Kwame Mensah**, 41, Ghanaian British; waistcoat | Bar (servery folded in) | Witness (Quayle's and Wrona's topics); points out three glasses to dust, alike (§6.2); takes any lever item to pass on (§6.1); **the one pressable witness** (§3.3; T1, §9) |
| `ded_l_secretary` | **Siobhan Doyle**, 36, Irish; headset, staff RFID card on a clip | Secretary's office | Witness (both DeepOne topics; her post is the closed office, so DL8 does not count her, n15); gatekeeper (P10); her card is cloneable, her print is enrolled |
| `ded_l_handler` | The handler (placeholder), a phone NPC (`npcType: "phone"`) in the **foyer's `npcs`**, not a top-level entry (B1: top-level `phoneNPCs` is a validator error, `scripts/validate_scenario.rb:4685-4691`; top-level `npcs` is invisible to the server, `game.rb:5719-5726`) | Player's phone | Brief, reports, the sigil choice, the warned close (`#verdict_close` only; it unlocks nothing, §8.2). An opening-room NPC for DL8, so it grants no fact and gives no code |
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
| **Foyer** (start) | Open | Gwen's desk and cloak hatch; on the desk, three things left for members (the first-edition catalogue, a rolled tide table "for Capt. Wrona", a copy of the speaker's book: lever items, §6.1); behind the desk, Gwen's lost property (one lever item for each member and Siobhan, in her `itemsHeld`, §6.1); the visitors'-book stand by the front door (`accepts` Siobhan's three things, f2); the board (`case-file`, `mode: "deduction"`); the guest PC (`mail_terminal`, phishing and landing page); the lodge phone (dials Siobhan's desk line: the pretext call); **the key safe** on the wall (`pin`-locked container holding a spare staff card, M1); the AV cupboard at the far wall (`accepts` Menon's three things); the notice board (alarm company name; a harbour-pilots photo); **the tide board** (§10.1) |
| **Great Hall** | Open | The lecture and its lectern (the lecture is a recording and a slide show: no speaker NPC uses the lectern); beside it a side table (`accepts` Quayle's three things, n4); the signing table (`accepts` Hargreaves's); the Society's display case (`accepts` Oduya's); the pilots' tide clock by the sea window (`accepts` Wrona's; rev 6, moved from the terrace so that the carry's destination is always loaded); Menon's AV desk with the AV laptop (password-locked) and his laptop bag; a window with the green glow (§14) |
| **Bar** | Open | Kwame; glasses to dust; the kettle (tea and coffee needs); left on the bar, the speaker's notes, his slide clicker and the sign-in sheet (lever items, §6.1); Kwame's lost-property shelf behind the bar (one lever item for each member and Siobhan, in his `itemsHeld`); Oduya's stool with her briefcase and, on the shelf beside it, her phone charging; Wrona's stool with his duffel |
| **Terrace** | Open | Smokers' bench (`fresh_air`); the sea door down to the sea steps |
| **Library** | Open | Catalogue PC (`osint-workstation`: the forum and "Tidings"); Quayle's armchair and handbag; Hargreaves's desk with her tote and her phone charging; the copier |
| **Secretary's office** | **Locked**: one lock, RFID, `requires: "lodge_office_card"` (Siobhan's card and the spare in the key safe carry that `card_id`; M1, the server checks one lock type per room, `game.rb:5254-5275`) | Siobhan's PC (membership roll); the door controller (`ops_log_terminal`) |
| **Cloakroom** | **Locked hatch**: lockpick, or Gwen's keys | The five favour errand items (§7). No evidence |
| **Vestry** | **Locked**: biometric reader (enrolled: Quayle, Menon, Siobhan) | The reader's own log panel; the robing chest (officers' robes, unlocked inside); the Codex lectern (lore, §14); the stairs down |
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
crosses exactly one door each way, and every suspect's leash includes the room its `accepts` object is in. Every `accepts` object is plain furniture with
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
| Menon have | lodge_keys | **C** his laptop bag (AV desk; his window) · **P** AV laptop: the key-loan log, "spare set: R. Menon" | No |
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
is **no lockout** (r1: the engine has none, and nothing resets a lock on `npc_left_post`). The window is
the soft one every bag has: the owner catches you (`npc_caught_at_post`, −15, wary). Neither PIN appears
as digits in any text: the post gives a date ("Twenty years of Oduya Books today!", posted 9 June), the
player writes the PIN (§5.3). **A second route to the digits:** the fingerprint kit dusts a PIN pad and
returns its distinct digits, unordered (`pin-minigame.js:19-23`); with a four-digit date that is at most 24
orders. That is another skill route, accepted (Doubt 1). The other three phones stay in pockets.

### 5.3 The DL8 check (rev 4, after all moves, re-checked in rev 6; hand-checked against DL8's own definition)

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

**Opening rooms:** Foyer, Hall, Bar, Terrace, Library. **Closed:** the key safe (PIN, condition 1); the
office (RFID; Siobhan's card is in her `itemsHeld`, cloned only, never on a free `#give_item`, and the
spare is in the key safe; condition 4); the cloakroom (Gwen's keys only on a gated line, condition 3); the
vestry (biometric; condition 4); the sea steps and undercroft (NPC-only RFID, opened only by `onClose`;
condition 5). The five bags (lockpick), the two phones (PIN, condition 2), the AV laptop (password).
**Opening NPCs:** Gwen, Kwame, the five suspects, the handler and Siobhan's desk line; not Siobhan in
person, whose post is the office (n15).

**Opening facts (11), unchanged:** Quayle tattoo (S, Kwame), own_name (O); Menon DeepOne (S, printout,
his lure); Oduya DeepOne (S, printout, O); Wrona tattoo (S, notice board), flask (bench), terrace (Kwame),
not_on_forum (O); Hargreaves vestry (Gwen), leaf (S), own_name (O).
- Hargreaves: vestry, own name, her one `have` cell is the leaf: no sigil, no tattoo, no DeepOne →
  **clear**.
- Wrona: terrace, not on forum, `have` full (tattoo, flask): Tidemarked fails on terrace → **clear**.
- Free clues left: `where` {vestry 1, hall 2} for Quayle, Menon, Oduya; `have` {sigil, leaf, keys} for
  Quayle's second cell, Menon's and Oduya's. Each of the three has a consistent guilty and a consistent
  innocent assignment (Quayle innocent only with keys and hall; Menon or Oduya guilty with the leaf or the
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
| Office, or the foyer key safe (whose only content opens the office) | four `where` rows (L); the roll (nothing new); Oduya's leaf through her lure (route room = office, n1) | **Quayle guilty** (Tidemarked), **Oduya guilty** (Scribe), Wrona and Hargreaves clear; **Menon open** ({sigil, keys} over his cell and Quayle's second): 4 decided |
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
| 7 | No witness speaks to Quayle's, Menon's or Oduya's `where`; Menon's enrolment email, Kwame's dusting tip, the lost-property lines and every pickup bark grant nothing | **Simulator and dialogue review**: the simulator asserts the opening set is exactly these 11 facts; npc-dialog-review checks that hint lines carry no `#grant_fact` |
| 8 | **No locked device has a `triggerOnInteract`**; every device clue is an item in its `contents` (§5.1) | **DL25 today** (warning; for this mission any DL25 warning is a stop), an error once **X13** lands |
| 9 | **No lever item id is a lock reference** (rev 6, EQ16): no lever item's id appears anywhere in the scenario as the value of a key the server reads as a lock reference (`LOCK_REFERENCE_KEYS`, `game.rb:1494-1499`: `itemId`, `targetId`, `objectId`, `target`, `requires` and the rest), including a trigger's `where`, an objective task or a favour. Such an id drops out of the carry index (`game.rb:1417`, `:1444`), the carry gets a 422 and the NPC walks, barks and "delivers" in a loop for good (spike game 707). No trigger watches a lever item in v1; if one is ever needed, give the item its own sprite type and trigger on `item_picked_up:<type>` with no `where` (spike game 728). (Rev 5's hand-over triggers, which broke this, are cut) | **Checklist**: grep the built JSON for every lever item id; it may appear only as an object `id`, inside `itemsHeld`, and inside an `eventPattern` string. The carry play check fails at once on a breach (the NPC never sits down) |
| 10 | **No lever item is a notes-type item** (`notes`, `notes2`, …): those go to the notepad and never become a held, droppable item (`inventory.js:984-993`). The paper lever items are paper props: give each a plain prop type with `takeable` and `droppable`. No lever item is a key, card or container either, nor has `revealOnGlobal` (`carriable_object?`, `game.rb:1538-1550`) | **Checklist**; the carry play check fails at once on a notes type (nothing to drop) |
| 11 | **The plate** (F1): in `startItemsInInventory`, never in a room; fixed id `lodge_cakes`, `droppable`, no `needsTag`; `lodge_cakes_servings` declared at 12; `announce` names the scenario chatter pool `news_lodge_cakes`, whose lines name no room and are 40 characters or fewer (rev 5's 43-character line was rejected, spike); the same `snack` numbers on all six NPCs; the plate is the only `snack` source | **Validator today** (`scripts/validate_npc_needs.rb:256-334`: the servings global and the announce pool are errors, a magnet in a room a warning, which for this mission is a stop; a bubble line over 40 characters is rejected) and the plate play check (§6.1) |
| 12 | **Every carry's destination is loaded** (rev 6, spike): each `accepts` object is in the foyer or the Great Hall, one door from its NPC's drop room and on the player's only way into that room (foyer → hall → library or bar), so it is loaded before the item can be dropped. No `accepts` object in the terrace, the office, the cloakroom or the vestry. Siobhan's carry (office post, foyer drop, foyer stand) works only once the office has loaded, and nothing in the case leans on it before then (§13.1, G17) | **Validator today** warns for every `accepts` object outside its NPC's home room ("may be unloaded when needed"): for this mission exactly six such warnings are expected (Quayle, Menon, Oduya, Wrona, Hargreaves, Siobhan), each checked against this rule; any other is a stop. **Play check**: every first carry is run from a fresh game in which the player has opened only the doors on the way to the drop room (§6.1) |
| 13 | **Every `accepts` object has `"useSeconds": 4`** (rev 6): with the default 20 s dwell every carry sits at 39 to 42 s; with 4 s the spike measured 28.5 s | **Checklist** and the carry play check's band (§6.1) |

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

**The lever menu: the same for every suspect** (§2.2): **three carries and the plate.** Each suspect (and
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
2. **The plate (the shared lever: a short local distraction, rev 6).** Built exactly on the shipped magnet
   (`scenarios/test_needs_sims/scenario.json.erb`, the `cake` start item and its globals and pool; engine
   `npc-needs.js:297-308`, `:950-1011`, `:1156-1158`; validator `scripts/validate_npc_needs.rb:256-334`):
   - **A start inventory item**, never a room object: in `startItemsInInventory`, id `lodge_cakes`, name
     "Gwen's Welsh cakes", `takeable`, `droppable`, **no `needsTag`**. A magnet lying in a room is a live
     source from minute one (`_noteMagnets`, `:985-991`), so on Gwen's desk it would feed the foyer before
     the player touched it. Gwen's opener says it as she hands it over (no `#give_item`, so no validator
     false positive): "Take these through for me, love. Put them down near folk and you'll soon see who
     comes." `observations`: "A plate of Gwen's Welsh cakes. Put it down near people and anyone peckish in
     that room will come for one. Two each at most, and nobody wants another straight after the first."
   - **`affordance`**: `satisfies: ["snack"]`, `restores: 15`, `useSeconds: 20`, `capacity: 2`,
     `chatter: "lodge_cakes"` (eating barks), and `magnet: { tempt: 20, servings: 12, perPerson: 2,
     announce: "news_lodge_cakes", newsRadius: 6 }`. `onItemDropped` is the engine's handler, not a key. (The
     spike ran this block as written.)
   - **`lodge_cakes_servings: 12`** declared in `globalVariables` (the validator errors without it, `:286-292`).
   - **Scenario chatter pools**, every line 40 characters or fewer (a bubble holds 40; the validator rejected
     rev 5's 43-character line): `news_lodge_cakes` ("Gwen's Welsh cakes are out!", 27; "Welsh cakes
     going, if you're quick.", 35) and `lodge_cakes` ("Gwen's are the best.", "Just the one. Well.").
     No line names a room or a member (the validator flags a room name, `:314-322`).
   - **The same `snack` for all six** (five suspects and Siobhan): `{ "urgentAt": 40, "initial": 58,
     "decayPerMin": 0.5 }`. The tempt band is `urgentAt` to `urgentAt + tempt` (`_temptBand` and its guard,
     `:1044-1058`), here 40 to 60, and `initial` 58 sits inside it, so **everyone is peckish from minute one**
     (the engine's default start is 100, `:449`). Untouched, the level is urgent after 36 minutes; an urgent
     NPC with no plate out parks `no_source` for four minutes at a time (`:2133-2153`) and is woken the moment
     it sees or hears of the plate (`_wakeParkedFor`, `:2389-2396`). The plate is the only `snack` source in
     the lodge.
   - **What "two each" does exactly (D23).** The engine counts cakes per person for the whole game (`s.ate`,
     `:1027`, `:1156-1158`), and `perPerson` takes any whole number from 1 (`:302`). A cake adds 15. Early in
     the night one cake lifts a person out of the band (the spike: 58 to 73), and they come back for their
     second once peckish again, at most 26 minutes later; later in the night they eat both at one sitting.
     Nobody has more than two. Picking the plate up makes everyone forget it, and a re-drop is learnt again
     by sight (`_tickMagnets`, `:1166-1175`); the cakes left are kept.

   **What the plate does (the spike).** It draws by sight, and in practice only inside its own room:
   everyone peckish in that room sets off about 1 s after the drop, eats for the plate's 20 s, and is back at
   their post 22 to 28 s after leaving, **still in the same room**, a few tiles from their things. Word did not
   reach the next room in 150 s (a teller must be back at its post within `newsRadius` of the listener), and
   drops at 10 s and at about minute 2 drew the same people to the quarter second. So the plate **never
   empties a room** and draws nobody next door. It is a **short local distraction**: put it down in the
   suspect's own room, on the far side from their bag, and use the window for something quick (a look at a
   phone, one PIN try, a glance in an open bag). In a shared room it draws both of a pair, and anyone else
   peckish there. It is the same for all five, so it leans on nobody.

   **Never a silent drop.** Three top-level triggers, all `"once": false`:
   - `magnet_placed:lodge_cakes` → `hint` "Cakes out. Anyone peckish in here will be along. If nobody
     comes, there's nobody hungry in this room." The engine has no event for "seen, but nobody is peckish",
     nor for "a room nobody is in" (`magnet_placed` lists who *could* reach it, and `magnet_unreachable` does
     not report an empty room, spike note 6), so this line, said at every drop, covers both in words.
   - `magnet_unreachable:lodge_cakes` (nobody with a `snack` need may enter that room, `:966-972`) → `hint`
     "Nobody's going to come in here for cake. Put them down where people are sitting."
   - `global_variable_changed:lodge_cakes_servings` with condition `globalVars.lodge_cakes_servings === 0`
     → `hint` "That's the last of Gwen's cakes."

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

The handler's first message after the brief teaches the menu once: "Need someone away from their things?
Leave something of theirs in their room and step back; they'll put it away, and then it's gone. Gwen and
Kwame keep lost property if you need another go. Or put Gwen's cakes down near them for a quick minute."

| NPC | Post (`needsHome`) | Leash | Needs (natural windows) | Window | Tag; dropped in → `accepts` (room, one door) | Three items: lying about (where) / Gwen's / Kwame's | Pickup bark (one line, all three items) |
|---|---|---|---|---|---|---|---|
| Quayle | Library armchair (handbag) | Library, Hall, Bar | `tea` (bar kettle), `snack` | Handbag; her sherry glass left on the bar (dust) | `lodge_chair_papers`; library → the side table by the lectern (hall) | The speaker's spare notes (bar) / the evening's running order / the vote-of-thanks card | "Lecture papers, lying about? Honestly. I'll take them through." |
| Menon | AV desk (laptop bag) | Hall, Foyer, Library, Bar | `caffeine`, `print` (copier), `social_media`, `snack` | Laptop bag; the printout; his coffee cup (dust) | `lodge_av_kit`; hall → the AV cupboard, far wall (foyer) | The speaker's slide clicker (bar) / a spare HDMI adaptor / a pack of microphone batteries | "Who left the AV kit out? I'll put it away before it walks." |
| Oduya | Bar stool (briefcase; phone on the shelf beside it) | Bar, Terrace, Hall, Library | `fresh_air`, `social_media`, `snack` | Briefcase and phone | `lodge_collection`; bar → the Society's display case (hall) | The first-edition catalogue (Gwen's desk) / a loose label from the display case / the case's handling gloves | "Society things, on a bar? Never. They go back in the case." |
| Wrona | Bar stool (duffel) | Bar, Terrace, Hall | `fresh_air` (pipe, often), `snack` | Duffel; the flask on the bench | `lodge_tide_papers`; bar → the pilots' tide clock by the sea window (hall; rev 6, was the terrace) | A rolled tide table "for Capt. Wrona" (Gwen's desk) / the harbour's notice to mariners / the pilots' night rota | "Tide papers. Can't read the water from a bar stool." |
| Hargreaves | Library desk (tote; phone beside it) | Library, Hall, Bar | `caffeine`, `social_media`, `snack` | Tote and phone | `lodge_signing`; library → the signing table (hall) | A copy of the speaker's book (Gwen's desk) / a bookplate with her name on / the speaker's signing pen | "Oh, that's for the signing table! I'll take it through." |
| Siobhan | Office PC | Office, Foyer, Hall, Bar | `tea`, `snack` | Office empty (door shuts behind her); she passes through the foyer (clone her card, or talk); her mug (dust). **Only once the office has loaded** (G17) | `lodge_sign_in`; foyer (her `noticeRooms`; the office is next door) → the visitors'-book stand by the front door (foyer; f2: office → foyer, one door each way) | The sign-in sheet (bar) / a bundle of membership forms / the raffle book | "Lodge papers, lying about? They go on the stand by the door." |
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
Gwen's and Kwame's lost-property lines). After all three, the plate and the natural rhythm remain, and
nothing is lost by waiting (D18). If the engine gains a "place" outcome for plain items (§15, EQ17), one item
each would do again.

**Desk windows: fair, and the same for all (rev 6, against the spike).**
- **Carry:** away about 28 s (spike: 28.5 s, one door, `useSeconds: 4`). The post is reachable 2 to 3 s after
  `npc_left_post`, and the catch check runs only once the NPC is back in its home room, so the player has
  about 20 s at the bag or phone in safety, enough for a luggage lock or a PIN try (the 20 to 40 s band was
  set for exactly that). Every suspect's carry is the same shape: drop room = post room, one door, `accepts`
  at the far wall of the next room, the same dwell.
- **Plate:** about 22 to 28 s off post but in the same room, a few tiles away; a few seconds to reach the
  post; quick things only. The same for all five.
- So the parity check is: **every suspect has the same lever menu and count** (three carries, one door each
  way, to the foyer or hall, `useSeconds: 4`; one item lying about, one from Gwen, one from Kwame; the plate
  with the same numbers), and every measured carry sits in the band and within 5 s of the others' median.
  Siobhan matches once the office has loaded.

**The first build slice (n2, after the spike).** The spike proved one cross-room carry of a start item into
the foyer. The needs slice still starts with one carry, with a needs trace, before the rest is written:
**Wrona's, bar to the hall tide clock, using the item from Gwen's lost property**, the two things the spike
did not cover (a `#give_item` item, and a carry into the hall). If the given item is refused (a 422 and the
loop), stop and report it as an engine question; the fallback is three lying-about items per member (on
Gwen's desk and on the bar), which keeps the count.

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
- **The plate:** dropped in the library, the hall and the bar, at minute 2 **and** at minute 15, over three
  seeds: every peckish NPC whose post is in that room leaves it within 3 s, is away 20 to 30 s, and the drop
  line shows each time. Dropped in the cloakroom: the "Nobody's going to come in here" line. Picked up after
  the first person eats and dropped again 25 minutes later: that person comes for a second cake and never a
  third. At 0 servings, the last-cake line. The needs trace shows no `snack` park before minute 36.
- **Pairs:** both items of a pair dropped within 30 s: both posts empty together for at least 15 s, and the
  pair line fires once (bar and library from a fresh game; the office pair once the office has loaded).
- **Parity:** the counts and the band above, for all five.
- Gwen: natural tea run → `npc_left_post:ded_l_steward`; the "mind the desk" line gives the keys with no walk.

No lever needs an engine change. The engine fixes for EQ16 and EQ17 would bring back the hand-over and lever
triggers by id (§15). Wrona's whisky and a per-person magnet stay cut (§18).

**Caught snooping.** All five suspects and Siobhan fire `npc_caught_at_post`: a short bark, −15 influence
with that NPC, the wary branch. Never a lost clue, never a tamper, never a verdict.

### 6.2 The physical kit

| Device | Job |
|---|---|
| Lockpick | The five bags; the cloak hatch. Never the vestry, sea door or stairs (§3) |
| Fingerprint kit | Lift Quayle's (sherry glass), Menon's (coffee cup) or Siobhan's (mug) print: any of the three opens the vestry. Kwame's tip names all three alike ("Nobody's cleared the sherry glass, Ravi's cup or Siobhan's mug all night"), so it leans on no one; Menon's enrolment email (§5.1) says why those three |
| Biometric reader | Vestry gate; its own panel is a clue source and a lesson (n6, below) |
| RFID cloner | Clone Siobhan's staff card in conversation when she is out of the office (her tea run, or the sign-in sheet lever, §6.1); both need the office loaded, so until G17 is settled this route opens only after the player is in; emulate at the office (m10) |
| Key safe (PIN) | On the foyer wall; holds a spare staff card with the office's `card_id` (M1). The code comes from the pretext call to Siobhan's desk line (prep: the alarm company's name on the foyer notice board). Nothing else gives it (§5.3 condition 1). Two routes to the office, one lock each: clone the card, or open the safe and use the spare (rev 6: the clone waits on G17; until then the safe is the way in) |
| Door controller (ops-log) | Office: four `where` cells; flag the caretaker anomaly |
| Phone PIN | Oduya's (her shop's anniversary date, from Tidings) and Hargreaves's (her cat's birthday, from Tidings) |
| AV laptop password | From Menon's laptop bag (a card in the pocket) or Oduya's favour reward |
| esd-pushbutton | The tide gate in the undercroft (E6) |

**The live print row (n6, r3).** Three top-level triggers, one per enrolled member, written alike:
`on: "biometric_scan"`, `where: { targetId: "lodge_vestry", result: "accepted", owner: "<name>" }`
(payload `fingerprint-reader-minigame.js:238-243`; `matchesWhere`, `scenario-triggers.js:23-30`), each
`set_global lodge_vestry_print` to its own fixed id (`set_global` writes a fixed value,
`apply-actions.js:274-284`, so one trigger cannot copy the owner). The panel's `textVariants` add a live
row under that name ("print accepted: R. Menon, 21:52"), one variant per enrolled member, all written
alike. The handler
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
- **Pretext call** from the lodge phone to Siobhan's desk line (`ded_l_secretary_line`, §2.3) for the
  key-safe code ("the alarm engineer needs the spare card"); her `knows` checks claims against facts the
  player holds; the code line is gated on the pretext passing.

---

## 7. Favours (S4)

Every suspect asks one favour, once its `unlockFact` is held. Every errand item is in the **cloakroom**,
which holds no evidence (M6, DL14 quiet): one hatch, one trip, five small errands ("everyone leaves
something with Gwen"). Doing it grants every cell of that suspect (`#deduction_favour`), then runs the
`reward` for anyone and `onBackfire` for the guilty (server-held). The handler warns once: "Don't do
favours for anyone you haven't cleared." Items are given in the hand-over ink (DL14).

| Suspect | `unlockFact` | Errand (cloakroom) | Reward (always) | Backfire (guilty, server-held) |
|---|---|---|---|---|
| Quayle | online | Her cane | Intel: "the tide gate panel is behind the font" (`eh_gate_known`: the "Stop the rite" aim names it at once, §8.2) | `eh_focus_restored`: the cane head is the rite's focus; the end game is stronger |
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

### 8.2 Close (B1)

Warned, through the handler: "Once you go below, there's no coming back up to ask questions. Anyone you
haven't named stands in the circle." The choices, inside the close knot:
- "Go below": `#verdict_close`, then the debrief and Finish (below). The player picks the way by walking:
  the vestry stairs or, with Wrona's favour, the terrace's sea door.
- "Not yet".

**The doors open from the server, at the debrief's Finish (B1, n1).** `stakes.onClose` is not run by
"Go below". It runs when the player presses **Finish** on the debrief, and only once Finish is settled
(`finish_deduction_case!`, `deduction_case.rb:490-521`: the collected actions, then the tasks, then
`onClose` under token `close`). `unlock_door` is a server action there (`run_deduction_actions!`,
`deduction_case.rb:527-550`; `unlock_room!`, `game.rb:150-156`), and each action's `condition` is read
first by the server's `ActionCondition` (`deduction_case.rb:534`; grammar at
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

**What the player sees, from "Go below" to the open doors** (the same for the third wrong call's forced
close, which runs the same close and the same `onClose`):
1. In the handler's phone thread, "Go below" sends `#verdict_close`; the handler's last line in the knot is
   "Your case file will open on my debrief. When you've read it, the way down will open." (f3: it is the
   player's own case file, not notes from the handler) (and, when
   `eh_sea_door_known`, "Tomasz's sea door will open too: you could come at them from behind."). The
   server closes the case and discloses it (`retry: 0`, so there is no retry panel).
2. The player closes the phone. After one idle second the case file opens by itself on the **debrief**
   (`openDebrief`, `deduction-runtime.js:779-800`; `IDLE_MS` 1000, :29). The board is a minigame, so the
   player cannot walk while it is open; if a conversation or minigame is still open, the debrief waits for it.
3. The debrief: one card per member and the closing line (§11). Its only way out is **Finish**: × and Esc on
   the debrief also run Finish (`requestClose`, `deduction-view.js:522-526`).
4. Finish holds movement (`finishDebrief`, `deduction-runtime.js:829-891`). There is no ending warning,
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
   (`deduction_finish_ends?`, `deduction_case.rb:725-733`) and Finish shows no ending warning; "Stop the
   rite" is not a `missionConclusion` aim until the tide gate (condition 5).

So the player never meets a locked end-game door expecting it open: between "Go below" and Finish they
cannot move except for the moment before the board opens. If Finish does not settle (a task refused), the
toast says "The case file could not be closed yet. Open the case file to try again." (`toastFinishStopped`)
and the doors stay shut; the build's end-to-end check (Go below, debrief, Finish, walk down both ways) proves
it settles. The vestry door's sign ("Members of the inner circle only") covers anyone who tries it early.

No NPC lists `lodge_vestry`, `lodge_sea_steps` or `lodge_undercroft` in `unlockable`, and no ink has an
`#unlock_door` to them (§5.3 condition 5), so no NPC route can open them, forged or not. `eh_by_sea` (first
strike from behind the circle) is set by a top-level trigger on `room_entered:lodge_sea_steps`
(`core/rooms.js:3249`), not on a close line, so its value never races the close. Anyone without a verdict is
"Not named".

Two engine notes, both in §15: DL6's `beyond_close` does not yet read `onClose` (G15, one line in the
validator); and the server does not check closure before an NPC unlock (G16, logged as an engine
question, not this plan's to fix; this plan sidesteps it by giving no NPC the unlock).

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

| Rung | `condition` (written exactly so) | Board reads |
|---|---|---|
| 3 | `globalVars.deduction_wrong_calls >= 3 \|\| globalVars.deduction_wrong_calls >= 2 && globalVars.deduction_missed >= 1 \|\| globalVars.deduction_wrong_calls >= 1 && globalVars.deduction_missed >= 2` | "Undercroft: 4 ft and rising. The lower steps are under." |
| 2 | `globalVars.deduction_wrong_calls >= 2 \|\| globalVars.deduction_missed >= 2 \|\| globalVars.deduction_wrong_calls >= 1 && globalVars.deduction_missed >= 1` | "Undercroft: 3 ft and rising fast." |
| 1 | `globalVars.deduction_wrong_calls >= 1 \|\| globalVars.deduction_missed >= 1` | "Undercroft: 2 ft and rising." |
| 0 | default (no condition) | "Undercroft: 1 ft. Slack water." |

(`\|\|` is only the table's escape for `||`.) These run in the browser, but they are written in the server's grammar anyway (`&&` binds before `||`, no
parentheses), so one rule covers every condition in this mission. A water level, not a time, so it never contradicts the running clock. Each rung change also gets a handler line
(below), and the stairs' sign in the vestry repeats the level. **Every top-level trigger on a count
(`global_variable_changed:deduction_*`) says `once: false`**: triggers default to once
(`scenario-triggers.js:108`), and these must fire at every wrong or right call (Doubt 3a). They fire on a
change only, and the counts are declared so they start at 0 (DL13). The `deduction_right` lighting and
music steps also move at the close for unnamed innocents, which is fine at that moment (r4).

| Trigger (server) | Effect | What the player feels |
|---|---|---|
| Wrong call 1 (`escalation` wrongCount 1) | `eh_circle_warned` (`cost: true`: Gwen's ink stops offering her keys); T2 tamper; handler: "The tide board's moved. They know someone's asking, and they've moved the rite up." | The board rises a step; a route closes |
| Wrong call 2 | handler: "Another foot. There are men on the vestry stairs now." (they appear only at close, §10.2) | Dread, no fight |
| Wrong call 3 | handler's warned forced close: "The water's in the undercroft. Go now?" "Go" / "Not yet" | Ends on the player's word |
| **Vouching for a cultist** (`missed_guilty`) | The board rises a step (it reads `deduction_missed`); the handler's line "Whoever you just spoke for went straight to the vestry. Check the tide board." comes from `stakes.onMissedGuilty` with `at: "verdict"` (r4): server-run, at every such verdict and never at the close (`deduction_timing`, `outcome_actions`, `deduction_case.rb:641-655`). Not a trigger on `deduction_missed`, which the close's disclosure also rewrites (`disclose_deduction_case!`, :702-712) | Hastened, as the user asked; visible; no engine change |
| Accusing anyone | That suspect's `lose_ally` (show me and favour close), on `onWrongGuilty` and `onRightGuilty` alike (DL32(d)) | You lose a helper whatever their truth |

Dropped from rev 1: the clock anchors `eh_tide_1`/`eh_tide_2`, "+30 min" and the `eh_tide_trusted`
boolean.

**Gap and recommendation (D19).** Vouching for a cultist raises the board but does not count toward the
forced close at three, because the ladder reads `wrongCount`, which only `wrong_guilty` raises. Counting it
needs an engine change (a stakes key such as `escalationCounts: ["wrong_guilty", "missed_guilty"]` read at
`deduction_case.rb:349`, the JS mirror, the sim, DL9 and conformance cases). **Recommend: not for v1.**

### 10.2 At close (the undercroft; `onClose` with count conditions)

Each row is one or more `onClose` actions (run at Finish, §8.2), and each `condition` is the exact string the
server reads (N1). The counts are final by then: the close's disclosure has rewritten them
(`disclose_deduction_case!`, `deduction_case.rb:702-712`) before Finish runs.

| `condition` (exact) | What waits below |
|---|---|
| `globalVars.deduction_solved === true` | **The circle falters** (n13, below): `ded_l_manifest_dim`; the tide gate is armed at once |
| `globalVars.deduction_wrong_calls === 0 && globalVars.deduction_missed >= 1` | **The Dreamer wakes**: `ded_l_manifest_waking` |
| `globalVars.deduction_wrong_calls >= 1` | **The Dreamer rises**: `ded_l_manifest_risen` (more HP, a dread wave) |
| `globalVars.deduction_missed >= 1`; `globalVars.deduction_missed >= 2` | One robed figure each (two actions), whatever the wrong count |
| `globalVars.deduction_wrong_calls >= 2` | The two robed doormen on the vestry stairs (revealed at close, away from every suspect) |
| `globalVars.eh_focus_restored`; `globalVars.eh_buyer_paid` | Each backfire adds HP or an attack pattern |
| `globalVars.eh_player_warded`; `globalVars.eh_by_sea`; `globalVars.eh_gate_known` | Rewards: the first dread wave is blocked; first strike from behind the circle (`eh_by_sea` is set on entering the sea steps, so it is read by the encounter, not by `onClose`); the gate is marked. The harbour lamp is an item and needs no condition |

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
`onClose`, G4), so a later Eldritch Hacker mission can read them. `set_global` writes a fixed value
(`apply-actions.js:274-284`; the server's twin likewise), so each mirror is one action per value with a
grammar condition: `eh_lodge_wrong_calls` = 0, 1, 2, 3 on `globalVars.deduction_wrong_calls === 0` … `=== 2`
and `>= 3`; `eh_lodge_missed` = 0, 1, 2 on `=== 0`, `=== 1`, `>= 2`; `eh_lodge_solved` = true on
`globalVars.deduction_solved === true` (declared false).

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
| AAA | A shared admin login told apart by device; a phone PIN guessed from a post or dusted off the pad; a cloned card; a key safe opened on a pretext | Shared accounts destroy accountability; a PIN from your own life is no secret; a spare credential is only as safe as the code that guards it |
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
| 5 | Ring Siobhan's desk line from the lodge phone (the alarm engineer pretext; the company name is on the notice board); she gives the key-safe code; open the key safe and take the spare card; office; flag the caretaker swipe (rev 6: the clone route waits on G17) | Q, M, O where (n11) | 14 → **Quayle: Tidemarked.** Accuse her (right) |
| 6 | Oduya goes out for air (or: drop the catalogue in the bar and she takes it to the hall); lockpick her briefcase | O leaf | 15 → **Oduya: Scribe.** Accuse her (right) |
| 7 | Drop the speaker's clicker in the hall; Menon takes it to the foyer AV cupboard; lockpick his laptop bag | M keys | 16 → Menon clear |
| 8 | Handler: "Go below". The debrief opens by itself: all right. Finish; the vestry stair opens; the circle falters; the tide gate | — | 16 of 17 (sigil unheld) |

### 13.2 A creative route (social media and devices, no lockpicks)

| Step | Action | Cells gained | Held |
|---|---|---|---|
| 1 | Steps 1 to 4 above | 11 cells | 11 |
| 2 | In the hall: the "DeepOne" live post appears while Menon is in plain view at the AV desk running the slides; the metadata says DELPHINE-PHONE (fun 1) | (O DeepOne, held) | 11 |
| 3 | Ask Kwame for Mrs Oduya's lost property (the display case's handling gloves) and drop them by her stool; she takes them to the hall's display case; her phone on the shelf by her stool; PIN = her shop's anniversary, day and month, from Tidings | O where, O leaf | 13 → **Oduya: Scribe.** Report her |
| 4 | Foyer guest PC: phish Menon (forum-host renewal). His mailbox: the reader's enrolment list (Quayle, Menon, Siobhan). Kwame: "Nobody's cleared the sherry glass, Ravi's cup or Siobhan's mug." Dust the sherry glass; the reader accepts the lift and adds a live row in her name (n6); read the panel; open the robing chest | (M DeepOne, held); Q where, Q sigil | 15 → the sigil choice: "have it taken" (`act`) |
| 5 | Menon's one `have` cell can only hold the keys (sigil, both leaves, flask placed); the vestry's two prints fill `at_vestry`, so he was in the hall | — | Nudge: "You have enough to decide about Ravi." (clear, by count) |
| 6 | Wrona's favour: Gwen gives her keys if you mind the desk; fetch his tin | (W, held) | Sea door and lamp |
| 7 | Vouch for Hargreaves and Menon (`trust`); "Go below", the debrief, Finish; then down by the sea door | — | 15 of 17 |

### 13.3 A recovering route

Accuse Wrona on the tattoo alone: wrong. The tide board rises to 2 ft and the handler says so, Gwen stops
offering her keys, and T2 fades Menon's keys (the first unheld): his laptop bag is now empty of them. The
player rereads Tidemarked, gets into the office and reads the door log, then lockpicks Menon's bag: the
keys are gone, but the password card is still in the pocket (n8), and the AV laptop's key-loan log
restores the keys. Below, the Dreamer rises: harder, still beatable. The debrief: "You named him before
the evidence decided it."

---

## 14. What makes this fun

- **You always know what's left.** Seventeen face-down cells are a to-do list.
- **Many keys, one door.** Lockpick fans, phishers and talkers all finish.
- **Making the windows yourself.** Every suspect has the same menu (§6.1): put one of their things in their
  room and they tidy it away through one door (three things each: one lying about, one from Gwen's lost
  property, one from Kwame's, each gone once put away), or put Gwen's Welsh cakes down near them for a quick
  minute. Asking Gwen or Kwame for a member's lost property is a gentle pretext. Each pickup comes with a line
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
  - the tide board in the foyer rises (§10.1);
  - lifting a print in the vestry gets one cold bark: "The reader is wet. Seawater."
  Ambient sound keyed on a global does not exist; it is out of v1 (G14).
- **Nothing punishes patience.** No timers; evidence goes only when you push or guess wrong.
- **The best play gets the best ending** (n13): a circle too few to finish, and the sea taking it back.
- **Everybody has a secret**, and vouching for an innocent is its own small reward.

---

## 15. Gaps against the engine and the plan

**Open at review close** (round 5 closed the loop; these stay open into the build):
- **The cross-room carry is proven** by the spike (`SPIKE_CARRY_LEVER.md`, dcf5a51bf): one door, 28.5 s away
  with `useSeconds: 4`. Still unproven, and first in the build (§6.1): a carry of an item given by
  `#give_item`, and a carry into the hall (Wrona's, the moved destination).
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
| G5 | A boss-scale manifestation | Large hostile, a dread wave | D20: (b) for v1, existing sprites at scaled HP and a `lighting_dip`; new art and an area attack later, with approval |
| G6 | `fresh_air` need icon and pose | Terrace trips | Reuse a generic icon |
| G8 | Ops-log grants all flagged cells in one completion | Four `where` cells | Accepted |
| G10 | Escalation counts only `wrong_guilty` | Vouching for a cultist as a rung | D19: not for v1; the tide board and a robed figure below carry it |
| G11 | No per-kind reveal | `trust` reveals at once | Accepted (§8.1) |
| G12 | **Closed.** String value from an `onEarn` `set_global` | The sigil knot (§8.3) | Works (`deduction_case.rb:85-96`, `:518-520`; `wearables.rb:136-139`); fallback dropped |
| G13 | **Closed for v1.** Lighting on a global; "NPC back at post" | §14 | Lighting `variants` and `lighting_dip` exist; `npc_left_post`/`npc_returned_post` exist but fire only for needs jobs, so every lever is an `interests` carry job or a magnet `use` (M2, §6.1); the hand-over is cut (EQ17); no lever needs an engine change. A carry through one door is proven by the spike (dcf5a51bf, 28.5 s away with `useSeconds: 4`) |
| G15 | DL6's `beyond_close` (`deduction.rb:2201-2221`) counts an `unlock_door` as beyond the close only when it shares an ink line or an action list with `verdict_close`; it does not read `stakes.onClose` | The vestry, sea steps and undercroft open from `onClose` (B1, §8.2); without the change DL6 treats the undercroft as reachable mid-case | **Validator change, one line:** in the `each_hash` pass, also count the list under `social.deduction.stakes.onClose` as a close list. Needed before this mission's validator run |
| G16 | The server does not check closure before an NPC unlock: `validate_npc_unlock` checks "encountered" and `unlockable` only (`game.rb:5729-5741`) | Nothing: no NPC here lists the end-game rooms (§5.3 condition 5) | **Logged as an engine question, not for this plan.** Any mission that does put an end-game room in an `unlockable` would be open to a forged unlock mid-case |
| X11 | **Closed** (3397e43a7). DL8 counted a route naming a locked device itself as open | Device clues in `contents` (§5.1) | Landed: `closed_device` (`deduction.rb:2088-2098`) treats a locked `phone`, `pc`, `laptop`, `tablet` or `workstation` as closed unless its code is given freely. The phones are type `phone` for this reason too (N2) |
| X13 | DL25 (`triggers.rb:279`) only warns when a `triggerOnInteract` on a PIN or password object runs before the lock (`interactions.js:1108-1205`) | No locked device here has a `triggerOnInteract` (§5.1, §5.3 condition 8) | **Queued as X13** (`reviews/lints_extra.md`): an error when the granted fact is a deduction cell. Until then, any DL25 warning stops this build |
| X14 | A server-run action `condition` outside the server grammar (a bare `"eh_sea_door_known"`, or `==`) is silently false; nothing lints it: `check_action_conditions` walks only `actions triggerOnInteract onConfirm completionActions flagRewards` (`validate_scenario.rb:7406`), and DL14 checks only debrief notes | Every `onClose`, outcome-list, favour and `onEarn` condition (§8.2, §10.2, §10.3) | **Queued as X14** (`reviews/lints_extra.md`): lint every server-run action condition with `ActionCondition.well_formed?` and the declared-global check. Until it lands, the build checks each condition by hand (§5.3 condition 5) and the end-to-end check in §8.2 walks down by the sea door |
| X12 | No lint for §5.3 condition 5 | The end-game rooms unlock only from `onClose` | **Queued as X12:** a room unlocked by `stakes.onClose` must appear in no NPC's `unlockable` and in no ink `#unlock_door` |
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
| Too easy | The opening rooms clear two innocents and decide no cultist; any one beaten lock names one cultist at most (§5.3, D16) |
| DL8 margin | The office decides four, Menon open by one cell. §5.3's thirteen conditions are build checks; the simulator and DL8 confirm each slice |
| Stranded after a tamper or KO | Every faded cell keeps an ungated route; favours never strand (lockpick on the hatch); witnesses `koImmune`; T2 leaves the AV password card |
| Walking into the end game early | Stairs and sea door are NPC-only RFID (§3); only `stakes.onClose` opens them; no NPC lists them in `unlockable` (§8.2, condition 5) |
| Structural leaks | Mechanics parity (§2.2, now with phones), lock parity (§5.2), neutral names, the five-branch sigil knot, no suspect routine in the vestry, three enrolled prints named alike |
| Tone or mechanics parity slips | npc-dialog-review checks every suspect's row against §2.2 |
| Needs timing | Every carry crosses one door each way, with `useSeconds: 4` on every `accepts` object: about 28 s away (spike: 28.5 s) inside the 20 to 40 s band, the post reachable 2 to 3 s after `npc_left_post`; an `accepts` object moves within its room to fix a time, never the route (§6.1); every window has a lever and every cell another route |
| A lever that does not fire | Every item names its owner and destination, every pickup has a bark, no `accepts` object is ever busy (N3); no lever item is a lock reference (§5.3 condition 9, EQ16); every destination is loaded before the drop (condition 12); three items each, so one failed go is not the end; the plate as a last resort |
| A silent server condition | Every server-run condition is written in the grammar and checked by hand until X14 lands; the end-to-end check walks both ways down (§8.2) |
| A lever item used up | A delivered item is consumed (spike), so each works once. Three per member, and the player is told in the item's text and the handler's line; after them the plate and the natural windows remain, and nothing is lost by waiting (D18) |
| The plate draws nobody | It draws only the room it is in (spike), and the handler says to put it near them; everyone starts peckish, the plate is a start item (not a desk source), every drop gets a line, an unreachable room gets its own line, and two cakes each give a second go (F1, D23, §6.1) |
| Classifier stops on lure text | `opus48` under CVP; a stop is reported, not reworded |
| The end-game fight frustrates | All variants beatable; rewards soften it; the gate ends it; a solved case skips the fight |

---

## 17. Decisions for the owner

Each: the question, the options, the recommendation, and why.

**D1. Names.** Use the placeholder names now (the R'lyeh Society, the Drowned Star, the cast)?
(a) Use them now and rename after the universe bible. (b) Hold the build until the bible names them.
**Recommend (a).** Renaming is a search-and-replace; waiting stalls the build.

**D2. Tell the player how many are guilty?** Two settings are involved: whether the brief states the
number, and whether each verdict is answered at once (this mission answers at once, so that wrong calls
bite during play).
(a) Don't state the number; answer each verdict at once.
(b) State "two of them"; answer each verdict at once.
(c) State "two of them"; answer verdicts only at the end.
**Recommend (a).** With (b), the moment the player names two cultists and is told "right" twice, the other
three are cleared by count with no evidence, so half the case ends on arithmetic. With (c), a wrong call
costs nothing until the end (no tide, no lost route), which removes the stakes the user asked for.

**D4. Which ways can the player give a verdict?**
(a) All five: accuse them to their face, report them to the handler, have the sigil taken (act), knock
them out in the end game, or vouch for them. (b) The same without vouching. Note: vouching tells the
player at once whether that person was guilty, because the engine answers every verdict straight away.
**Recommend (a).** Vouching for an innocent is a warm moment, and vouching for a cultist costs a lot
(the tide rises, they join the circle), so the instant answer is paid for.

**D6. How does the end game play?**
(a) A short fight whose size depends on the player's calls, ended by pulling the tide gate. (b) A puzzle
only, no fight. (c) Both: a fight, plus a puzzle to reach the gate (more to do at the end of a long
night, and more to build).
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

**D16. How early can a cultist be named?**
What you reach without beating a lock clears two innocents and names no cultist. Beating any one lock (a
bag with the lockpick, or a phone with a PIN read off a post) can name one cultist, never two.
(a) Keep it so. (b) Stricter: no single lock names a cultist (take the leaf off Oduya's phone and out of
her briefcase). (c) Looser: let the open rooms name one cultist by themselves.
**Recommend (a)** (built that way). The first lock you beat paying off is the fun; (b) makes every lock
pay nothing decisive, and (c) lets a player name a cultist without using any of the kit.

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

**D21. How does the player draw a member away from their things?** (Rewritten in rev 6, after the carry
spike.) Every member gets the same choices whichever is picked, so none of this says who is guilty. What the
spike showed: a member will carry one of their things through a door and be away about half a minute, long
enough to pick a bag's lock; but each thing is put away for good, so it works once; asking Gwen or Kwame to
pass a thing on cannot work on today's engine; and the cakes pull people for only about 20 seconds, without
them leaving the room.
(a) **Three goes each, plus the cakes.** Each member has three things of their own: one lying about, one
that Gwen keeps in lost property and one that Kwame keeps. The player leaves one in the member's room and
they take it through to where it belongs. The player is told each thing goes once. The cakes give a short
break in the same room.
(b) **One go each, plus the cakes** (rev 5's carry without the hand-over).
(c) **The cakes only**: a short break in the room, no carries.
(d) **Wait for engine changes** that let Gwen or Kwame pass things on and let a thing be used again (EQ17
and a "place" outcome), then build rev 5's menu.
**Recommend (a).** With three goes, a fumbled window costs one thing, not the whole way in, which is what
fair means here; asking Gwen or Kwame for lost property keeps the gentle pretext; and it all works on today's
engine. The cost is eighteen small items (three for each member and Siobhan), two short lost-property knots
and one bark per person. (b) is cheaper, but one mistake closes that member's route; (c) is too short for a
lock; (d) holds up the build.

**D22. Should an opened phone also show its owner's social-media feed?** Today a phone in the lodge is a
locked box with photos and notes inside. Showing the feed as well needs an engine change (a lock check before
the feed opens for a phone lying in a room).
(a) No: the phone shows what is inside it, and the feed stays on the library's catalogue PC. (b) Yes, with
the engine change.
**Recommend (a).** The case needs nothing from the feed on the phone, and the build does not wait on engine
work.

**D23. How often will the cakes draw the same person?** (Suggested in round 5.)
(a) Once each: six cakes, and when a person has had one they ignore the plate for the rest of the night.
(b) Twice each: twelve cakes. Early in the night a person comes back for the second once peckish again;
later on they eat both at one go and stay away longer. (c) Gwen refills the plate whenever it is empty (a
refill line in her dialogue and a second plate item).
**Recommend (b)** (built that way, §6.1). A player who puts the cakes in the wrong place still has a second
go, and the build changes by two numbers only.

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
- **Two-door lever carries** (every v1 carry crosses one door each way, so one timing band fits all, n3);
  **a "nothing happened" hint** after a drop nobody picks up (no event fires for a dead carry; the item's
  text, the bark and the one-door layout do that job); **a walking hand-over** where Gwen or Kwame carries
  the item across themselves (an NPC-placed item is barred to other NPCs, so the copy is revealed instead).
- **The hand-over with a hidden copy** (rev 5): cut in rev 6, because the server cannot carry a revealed copy
  (EQ17) and its pickup trigger made the item uncarriable (EQ16); it comes back with those engine fixes.
  **Repeatable levers**: a delivered item is consumed; they need a "place" outcome for plain items.
- **The phones showing their owner's feed** (D22 (b)): needs a lock check before the feed opens.
- **The desk-phone and fuse-board levers** (M2: a desk phone is answered at the desk, and nothing sends an
  NPC to a fuse board without a server work plan); the fuse board itself.
- **Wrona's whisky magnet** (m4) and any per-person magnet (the shared plate replaces them); **the BLE scanner** (D10); **the second tide-gate press and the warden** (m8).
- **Clue types**: the lecture USB, the loupe, the ward charm as a clue (the charm stays as a favour reward).
- **Key register, vestry handle dusting, Quayle's member-card clone, Quayle's `prepare` routine** (each was
  an early-collapse route, a contradiction or a leak).
- **Ambient sound on a global** (G14); **new boss art and an area attack** (D20 (a)).
- **Feeds as cells** (D8), and the per-kind reveal and missed-counts-as-wrong engine changes (G10, G11).
