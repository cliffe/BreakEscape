# Personal Quests (PQ) in the lodge: 9 calls for the owner

Source: `PERSONAL_QUESTS_PLAN.md` rev 5.1 (`ce3d66fdb1`, branch `origin/vm/deduction-plan-quests`). "§" means a
section of that plan. Each recommendation below is the plan's own (§10), unless marked **(this note)**. Build effort is
S (a day or less), M (a few days), L (a week or more). Those sizes are this note's estimate; the plan gives none.

## What PQ is, and why it is fun

Each of the five lodge suspects asks you for one thing: a tin, a book, a file, or a piece of information (§1.2). They
show a "!" over their head, and every suspect looks the same until you act. Saying yes costs nothing. The decision comes
when you **hand the thing over**. At that moment every clue about that suspect appears on your board at once, and then the
truth lands. If they are innocent, they give you something useful (a tip, a route). If they belong to the circle, the tide
surges +30, the same as vouching for a cultist, and a robed figure waits for you below (§1.4). You can grant only **two
favours a night** (§1.5).

It is fun because it turns "who do I trust?" into something you do, not just something you say. A favour is a shortcut
you gamble on before you are sure: it pays off well if you read the person right and hurts if you did not. The plan
measures that no suspect is ever a sure thing at the moment you can first hand their item over (§2.0, "No free quest at
readiness"). The player can still solve the whole case without doing any favour (§2.0, "full map, no quest").

## The flow

```mermaid
flowchart LR
  A["'!' over head<br/>offer in their ink<br/>(the want clue appears)"] -->|"I'll see what I can do"| B["grey '?'<br/>quest task + one reminder card:<br/>'only help them if you trust them'"]
  A -->|"Not tonight"| A
  B --> C["find the item / info<br/>(warded room, key step, ops)"]
  C --> D["gold '?'<br/>'Give it to her?' Give / Not yet"]
  D -->|Give| E["REVEAL: all their clues fill<br/>the row (one toast, in chat)"]
  E -->|chat closes, link card plays| F{"innocent?"}
  F -->|yes| G["boon: tip or route"]
  F -->|no| H["backfire: tide +30,<br/>robed figure below"]
```
Order (§1.1 step 6, §8.1 E-RO): the clues arrive while you are still in the chat. The tide only moves after the chat
closes and the row's link card has played, so the reveal always comes before the consequence.

---

## The 9 calls

### 1. `pq_cap`: at most two favours a night? (§1.5, §10 Q1)
**As the player feels it:** the board shows "Favours left: 2". Before the last one, the give prompt adds "It's the last
favour you can do tonight." Once you have done two, the other quests close, each with a grey seal.

| Option | Effort | Risk | Fun and fairness |
|---|---|---|---|
| **(a) Cap at 2** (`favourLimit: 2`) | S (part of E-NF) | low | each favour is a real choice; the end game survives |
| (b) No cap | S to build, then L to rebalance | high | with three helps, 8 of 10 sets leave fewer than 2 suspects in doubt, and 2 of them settle the whole case (§2.0); the deduction disappears |

**Recommend (a).** Even with the cap, two completed favours plus the rooms they need settle the whole case in 6 of 10
pairs (§2.0, "honest collapse figure"). The plan accepts that, because each favour was a gamble when you took it. Without
a cap the gamble turns into a walkthrough.
```json
"deduction": { "favourLimit": 2, "favourClosesOnVerdict": true }
```

### 2. `pq_backfire`: does helping a cultist cost points? (§1.4, §10 Q2)
**As the player feels it:** you hand the tide book to Quayle. Her row fills, the chat closes, the link card plays, and
then the gauge jumps and a toast reads "You trusted one of the circle: the tide surges". Later there is a robed figure in
the fight below. The debrief says "Cultists you helped: 1".

| Option | Effort | Risk | Fun and fairness |
|---|---|---|---|
| **(a) Tide only**: +30 (as a vouch), +1 mistake towards LOST, a tougher fight, plus the debrief line | S | low | helping is a real gamble, not a trap; your score still rewards right calls |
| (b) Also take points off | S | medium | "never help anyone" becomes the best play and the feature goes empty (§1.4 reason 2) |

**Recommend (a).** A backfire already costs you three ways. The tide numbers (§1.4): one backfire takes a drifted 35 to 65
(past the wave), two take it to 95 (past the eye), and no number of backfires alone reaches the skull. Two backfires plus
one wrong name do reach it.
```json
"fed_favour": { "amount": <%= cp_vouched %>, "reason": "You trusted one of the circle: the tide surges",
                "repeat": 2, "toast": true }
```

### 3. `pq_name_closes`: does naming a suspect close their quest for good? (§1.6, §10 Q3)
**As the player feels it:** you call Wrona innocent, and his quest closes with a seal. If you retry the case, it stays
closed, and the retry prompt says "Favours you didn't do tonight are gone."

| Option | Effort | Risk | Fun and fairness |
|---|---|---|---|
| **(a) Any call closes it, and a retry does not reopen it** | S (E-NF) | low | no risk-free boons |
| (b) Only a guilty call closes it | S | medium | the lodge tells you at once whether each call was right, so after a correct "innocent" call the quest becomes a free reward |

**Recommend (a).** The lodge reveals the truth of every call straight away (`verdictBeat`), so an open quest after a call
would have no risk left in it.

### 4. `pq_rebalance`: move the lodge's evidence around? (§5.2, §10 Q4)
**As the player feels it:** today you can read the whole case without solving anything. With the moves, the bags, phones
and mailboxes give you where people were plus some lore. The deciding clues sit behind real steps: the organ loft and
the records room (both warded), the vestry (fingerprints), and the office (a pretext phone call).

| Option | Effort | Risk | Fun and fairness |
|---|---|---|---|
| **(a) Move the evidence** (the sigil, both leaves, Menon's spare keys, Wrona's tattoo and photo; line removals for the barman, Wrona, Hargreaves and Oduya) | L (spread over D0, T2, T3) | medium: many text edits (see M1 below) | the start of the game decides nobody, and every quest is a gamble |
| (b) Keep today's evidence | none | high | the start of the game alone settles all five, so quests become free rewards (§2) |

**Recommend (a).** Measured after the moves (§2.0, T3): reading everything at the start gives 10 clues and settles
nobody. The vestry or the office settles only Quayle, on purpose: her tattoo is public and a log puts her at the vestry
door, so turning down her favour is the evidence-led play.

### 5. `pq_archive_key`: how do you get the records-room key from Siobhan? (§5.3, §10 Q5)
**As the player feels it:** Siobhan refuses you: "That key goes to whoever's signed out for it in the archive log, love,
and the log's on my PC." You get into her PC (with the sticky note, or with a keylogger), sign yourself out, and take the
printed page. She checks it: "So it says. On my own login, too. Fine." The lesson: a record that anyone can write is not
proof.

| Option | Effort | Risk | Fun and fairness |
|---|---|---|---|
| **(a) The sign-out log on her PC**, which the server checks | M (item, trigger, hub lines; the server gate is already built) | low | a real step with two ways in and a security lesson |
| (b) The membership clerk gives it after you win a conversation | S | medium: only the browser checks it, so a tampered client could take the key | weaker; nothing to learn |

**Recommend (a).** The gate it needs, `giveRequires`, is already on main: BE0 S8 added it to `games_controller.rb` and
`game.rb` in build/deduction.
```json
{ "id": "lodge_archive_key", "giveRequires": { "unlocked": "lodge_siobhan_pc" } }
```

### 6. `pq_columns`: add two new board columns, Wants and Traces? (§4, §10 Q6)
**As the player feels it:** each suspect's row gains two neutral cells after a divider. **Wants** shows what they asked
for, with a quest badge ("!", grey "?", gold "?", a ribbon, a seal). **Traces** are small habits found in the warded rooms,
such as pipe ash or an "R.M." patch lead. Neither column points to guilt. Both count towards "k of n found", but they do
not count towards a full row.

| Option | Effort | Risk | Fun and fairness |
|---|---|---|---|
| **(a) Two columns** | M (board model and view, 10 icons) | low | the board shows quest state and explores more of each person |
| (b) Traces go in the Has column; Wants is only a badge | S | medium: neutral clues mixed in with deciding ones | blurs which clues actually matter |

**Recommend (a).**

### 7. `pq_opening`: where does "the opening" end, and can the in-between builds ship? (§2.1, §5.6, §10 Q7)
**As the player feels it:** this sets what counts as free reading and what counts as a real step. Under the rule, keyloggers, raffle cards, dates
found online and mailboxes count as reading. Lifting fingerprints and making the pretext call count as real steps. The
rule matters because the lints check that "the opening decides nobody".

| Option | Effort | Risk | Fun and fairness |
|---|---|---|---|
| **(a) Use that line.** Measure "opening + prints + call" as a warning. Ship D0, T2 and T3 to players together, in one train | S (lint) + the m5 guard | low with the guard | at T3, both measured layouts settle Quayle alone, on purpose |
| (b) Count prints and the call as opening, and make the stricter lint an error | S | high | D0 and T2 cannot pass it: their full maps need the vestry's sigil and photo and the office's key-loan book (§2.0.1) |

**Recommend (a), with the m5 guard** (§9 m5): D0, D2 and D3 stay on one lodge branch, or the train refuses eh_lodge
while the stricter lint warns. Set `strictOpening` at T3. The gaps then exist only in builds that no player sees.

### 8. `pq_reload_toast`: reloading in the middle of a hand-over loses the toasts (§8.1 step 4, §10 Q8)
**As the player feels it:** if you reload in the 1.5 to 3 seconds between closing the chat and the tide rising, you come
back with the row full and the gauge already risen, but with no "tide surges" toast and no link card.

| Option | Effort | Risk | Fun and fairness |
|---|---|---|---|
| **(a) Accept it** | none | low: nothing is lost or repeated | the debrief still names it |
| (b) Replay the cause once on load, with a "seen" mark | S to M | low to medium: a second "seen" state for one edge case | complete, for a moment almost nobody hits |

**Recommend (a).**

### 9. `pq_expiry`: do quests expire? (§9 m11, §10 Q9)
**As the player feels it:** there is no clock, so a careful player can solve everything first and then help the
innocents with no risk.

| Option | Effort | Risk | Fun and fairness |
|---|---|---|---|
| **(a) No expiry** | none | low | helping early is a gamble; solving first is the "trust earned by evidence" path |
| (b) Open quests close at a story beat, for example the first final verdict | M (a new closing rule, lines, tests) | medium | adds pressure, but it is a new system |

**Recommend (a).** The favour gamble is real for players who use it as a shortcut. A player who helps only after solving
the case has earned it. Option (b) would hook onto the closing rule from call 3 if you want it later.

---

## Not a call, but you should know: M1, the leftover lore texts (§9 M1)
When a clue's grant is removed, the object that carried it often stays "as lore", and its text still states the clue. So
the player reads the clue even though the board never fills it in. On build/deduction today, these still read that way:
- Oduya's insurer note, "Leaf 213 of the Codex is covered while it travels with you tonight" (plus a highlight that grants
  the leaf);
- the vestry robe, "H. QUAYLE" with "a star sinking under three wavy lines" (the sigil);
- the notice-board photo of Wrona, "a wave tattooed along his forearm".

The plan's fix (M1): rewrite the cover note to "Your transit cover for tonight's consignment is confirmed." and drop its
highlight. From T2 the robe becomes a plain robe. The photo caption becomes the choir photo (m10). The general rule: once
a grant is removed, its text is rewritten or the item goes. A data test fails if any kept lore item still contains a moved clue's
words ("Leaf 213", "Codex", "three wavy lines", "wave tattoo", "spare keys") where that clue has no route. One gap: §3's
migration table still says the cover-note highlight "stays (lore)". M1 overrides that, so PQ-DOC should correct the
row. **(this note)**

## What happens after you decide

**Already on main** (checked in build/deduction): `pickable: false` warded locks (E-NP, `game.rb`) and gated NPC gives
(`giveRequires`, E-GH, BE0 S8). That makes the plan's engine packet PQ-E smaller.

Build order (§5.6, §8.5). Each step leaves the lodge playable:
1. **PQ-T text** (opus55, M): every new line, including the M1 rewrites, Siobhan's refusal and the reminders.
2. **PQ-E engine rest** (Sonnet, M): the cap, close-on-call, the Menon ops gate, server-only quest tasks.
3. **PQ-Q quest givers** (Sonnet, M): the "!"/"?" markers, the accept and decline ink tags, the reminder card, the
   validator checks for quests. **PQ-V validator** (Sonnet, M to L) runs alongside it: the opening rule, the fairness
   lints, the m5 guard.
4. **PQ-B board and pacing** (Sonnet, M): the Wants and Traces columns, "Favours left", and the reveal-before-tide hold,
   which carries the most fiddly tests in the plan (§8.3, JS E-RO 1-10).
5. **T1** (the AV room and ops chain), then **PQ-D0 lodge data** (Sonnet, L): all five quests, the evidence moves, and
   stand-in item spots.
6. **T2 + PQ-D2** (the organ loft and belfry), then **T3 + PQ-D3** (the records room and Siobhan's sign-out). D0, D2 and
   D3 ship to players in one train (call 7).
7. **PQ-3 SC3** (S): remove the price from the showcase. **PQ-DOC** (opus55, S): the plan cross-references.
   **PQ-L** (Haiku): live proofs L-Q1 to L-Q9. Then a TTS top-up and a refresh of the dungeon graph.

Rough total (this note's estimate): about 3 to 4 weeks of packets, most of it in PQ-V, PQ-B and the three data tranches.
If you choose the alternatives: call 1 (b) or call 4 (b) would mean redesigning the evidence (L). Call 9 (b) adds about
M. The other alternatives change the size by S or less.
