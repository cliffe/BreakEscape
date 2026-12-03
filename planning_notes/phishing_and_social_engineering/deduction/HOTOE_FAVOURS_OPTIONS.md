# Favours: options inspired by Horror on the Orient Express (owner question cp_sc3_price)

**Research and options only.** No scenario, ink or engine file is edited. Written 3 December 2026 for
`OWNER_ANSWERS_2026-12-03c.md` ("Look up the rules to Horror on the Orient Express and what happens when you complete
the personal missions/desires of suspects, and suggest options inspired by that"). Our current design is read from
`showcase/SC3_FAVOUR_PULL_PLAN.md`, `CULT_PENALTY_PLAN.md` (§6 and owner question iii) and
`scenarios/eh_lodge/scenario.json.erb` (`favourGrants`, `favours`, `onBackfire`, around lines 4574-4660).

## 1. What Horror on the Orient Express (HotOE) does

**Source quality, read first.** The game is Chaosium's cooperative board game (Kickstarter 2023, retail 2024-25).
I could not open the rulebook PDF, BoardGameGeek or the Kickstarter page (both returned 403). Everything below comes
from one rules summary and one search digest of the Kickstarter update. Neither is the rulebook itself, so **wording
and exact numbers are unverified**. Anything marked (uncertain) should be checked against the printed rulebook before
we quote it.

Sources:
- RulesPal rules summary: https://rulespal.com/horror-on-the-orient-express/rulebook (fetched and summarised; sections "Suspects", "Quests (Desires)", "Clues and Cultist Identification").
- Kickstarter update, Day 15 "10 New Quest Cards": https://www.kickstarter.com/projects/chaosium/horror-on-the-orient-express-the-board-game/posts/4078342 (not opened; its content reached me only as a search-result summary).
- Product listings (components: 30 Quest cards, 45 Story cards, 6 "Cultist / Not Cultist" tokens): https://www.miniaturemarket.com/Horror-on-the-Orient-Express-The-Board-Game-Retail-Edition/CHA9000
- Publisher's announcement: https://www.chaosium.com/blogannouncing-horror-on-the-orient-express-the-board-game/

**The two separate systems.** HotOE has two things a casual reader merges:

1. **Suspect Favours** (the suspect helps *you*). Each of 6 Suspects has a unique Favour. It works only while their
   tile is active; using it costs 1 Stamina, needs you in the same train car, and then flips the tile crossed-out, so
   each is a **one-use**. Favours are earned from Talking rewards, a "Favor" event token, or the Dining Car action. The
   one example given is the Psychologist (moves to an adjacent car and calms an insane passenger). The other Favour
   effects are not in my sources (uncertain).
2. **Quests / Desires** (you help the suspect). This is the one the owner means.
   - Revealing a Suspect's first **Desire** clue puts a **Quest card** under their board, face up, with its requirements
     (e.g. "bring an Artifact"). The card's back is read only after you fulfil it.
   - You choose whether to fulfil it. You must be in the suspect's car and meet the requirement; it takes about one
     basic action.
   - **Fulfilling reveals all of that suspect's clues** and runs the cultist check. Then you read the card's back.
     If they are innocent, you get the card's reward. If they are a Cultist, "helping someone who turns out to be a
     Cultist will have unspeakable consequences": the back's cultist effect applies, and it can trigger **Ritual
     Escalates** (a Fast Incantation token added to the event bag, so the doom clock gets worse).
   - The quest has a real cost to you (example: an Artifact you hand over is banished).
   - If the suspect is **already known** to be a Cultist (all clues revealed), the alternate resolution is used
     instead: you read a random Story card "01" (uncertain what that does).
   - The exact rewards on the innocent side are not in my sources (uncertain).
3. **Identification.** At the destination the investigators together mark each Suspect Cultist or Not Cultist. One
   mistake loses the game. There can be 1 to 6 cultists. Cultist conditions are clue-based (Chosen: Blood-Red Fez;
   Herald: Constantinople ticket + wants an Artifact + no Elder Sign; Zealot: 4 or more Mystic clues).

**The design lessons I take from it.**

- **L1. Helping is also investigating.** Doing the quest reveals every clue on that suspect. The favour is a way to
  *learn*, with the risk attached, not a coin you spend.
- **L2. The cost is the same whoever asks.** The quest price (an item, an action, a position in the car) does not depend
  on guilt. Only the consequence afterwards does. This is the guilt-leak-free shape.
- **L3. It is optional and you can read the card first.** The requirement is face up. You choose whether to pay,
  knowing what you would pay, but not whether the asker is a cultist.
- **L4. The penalty is a clock, not a wall.** A helped cultist makes the ritual escalate. It makes the endgame harder.
  It does not end the game on the spot. The mistake that loses is the final marking.
- **L5. Favours are scarce and one-shot.** Tiles flip. You cannot do every favour.
- **L6. Once the identity is known the favour changes.** A known cultist's quest uses the alternate resolution.

## 2. Where we are now

- **SC3 (Hot Desk):** both askers (Wren, Pike) give the same reward (the reception drawer, so the parcel book), and only
  the guilty asker's `onBackfire` fires (two torn pages, Pike walks out). The owner's earlier ruling
  (`sc3_favour_pull`) was "a more punishing penalty for helping cultists, not a cost on innocent favours".
  `CULT_PENALTY_PLAN.md` §6 therefore drops the FP-3 day-pass price from both and gives the pass-cancellation to the
  backfire only. Its open question (iii) asked whether a price on the guilty asker alone is acceptable, because it
  lands in the same second as the torn pages and so adds no information. The owner's answer was "other: look at
  HotOE", which is this note.
- **Lodge:** `favourGrants: "reward"`; five askers, each fetches a cloakroom item. Quayle and Oduya (cultists) have
  `onBackfire` (`eh_end_a`, `eh_end_b`) that adds a robed figure to the finale. The three innocents give a useful tip
  (a gate, a sea door, a ward) and nothing else.
- **The gap HotOE points at.** Our favours are (a) free for the player apart from the walk, and (b) do not reveal the
  asker's cells *as a risk*. Hmm: in SC3 the hand-over already shows all of the asker's cells, so L1 holds today.
  What we lack is L5 (scarcity) and L4 (a clock rather than a one-off sting), and L2 only holds if any price is
  guilt-neutral.

## 3. Options

All four keep the rule that **the reward and any price are identical for every asker**, and that only `onBackfire`
differs by guilt.

### Option A: "One favour, then the tile flips" (scarcity, L5)

- **Player experience.** Both Wren and Pike ask. Once you take one favour, the other asker's offer closes ("I'd have
  asked, but you're already doing a job for the other"). Each ask says so before you commit. Optionally the cutting-off
  line is also said in the lodge: the player may take at most N (say 3) of the five lodge favours.
- **Cost to a guesser.** A guesser must pick one of two, so on SC3 there is a 50% chance of a backfire, and they cannot
  hedge by doing both. They also never see the other asker's cells from a hand-over.
- **Reward for a careful player.** They check the evidence, then take the safe favour, and they get the book soonest
  with no backfire. Choosing is the puzzle.
- **Guilt-leak risk.** Low. The cost is identical, and the closed offer is symmetric. Risk only if the lines are
  asymmetric (parity P-e must hold).
- **Changes.** SC3 data and ink: a shared server global (for example `sc3_favour_taken`, set in both `reward` lists; the
  existing `deduction_favour_*` globals may already do this, uncertain) and a condition on each ask line. Possibly no
  engine change. The lodge version needs a count and probably a small engine key (uncertain; check how
  `deduction_favour_*` is read by the handler near `deduction_case.rb:466-506`).

### Option B: "A real price, the same for everyone" (item or tool, L2 and L3)

- **Player experience.** The ask names an item you must give up, not just fetch: a thing you were carrying (the charger
  box, a spare card, the van note). The price is told face up in the offer. Like HotOE's banished Artifact, it is gone
  afterwards whoever asked.
- **Cost to a guesser.** They lose the item as well as risking the backfire, so a wrong guess costs twice.
- **Reward for a careful player.** They can pick a favour whose price they can spare, and check first so it is not wasted.
- **Guilt-leak risk.** Medium. The *item chosen* can hint at who asks, so it must be a token from the same pool for
  both (as P-e does now). This is close to the FP-3 price the owner reversed, which was disliked for being a cost on
  an innocent's favour. Do not recommend unless the owner wants a price after all.
- **Changes.** Data and ink only, if the item is already in the kit (`remove_item` or a held-item flag). Needs a check
  that the item is not needed later (a no-softlock rule).

### Option C: "Help is a ritual clock" (consequence, L4)

- **Player experience.** A backfire is no longer a one-off sting. Each helped cultist pushes a visible counter (SC3: the
  van and the torn-page count; lodge: the tide or a ritual stage). Reaching a threshold changes the ending or
  the final call's conditions. It shows in the case log as a stage, with no name attached. HotOE's "Ritual Escalates"
  works this way.
- **Cost to a guesser.** They pay once per cultist helped, and the counter compounds with wrong names in the verdict,
  so a pure guesser reaches the worst stage quickly. This matches the owner's "practically impossible to win if they
  guess everyone wrong".
- **Reward for a careful player.** Helping only the innocent leaves the counter at zero, and the game stays gentle.
- **Guilt-leak risk.** Low if the counter moves **only at the time of the backfire and not at the hand-over** (the
  tide must not rise at the favour: `CULT_PENALTY_PLAN` §2 already says this). A visible meter that moves only for
  cultists is a leak after the fact, which is the point, but not before.
- **Changes.** Mostly built on `CULT_PENALTY_PLAN` (mistake count M, the fed stage). SC3 needs a small stage
  counter and one new line per stage. No new engine key if it reuses the existing globals (uncertain).

### Option D: "Ask first: the favour is offered only once you have read the want" (L1 and L3)

- **Player experience.** A favour is not offered at the door by default. The asker mentions it only once you have
  uncovered their *want* (a Desire clue: what they are after). The favour card is then shown face up with its want, like
  a Quest card. Doing it reveals all the asker's cells, as now. If you already hold a call on that member (you named
  them, or they are cleared), their ask changes to a plain refusal or a different line, as HotOE's "known cultist"
  alternate resolution does.
- **Cost to a guesser.** A guesser who skips reading wants never gets the offer and never gets the free reveal. Taking
  a favour blind is no longer possible.
- **Reward for a careful player.** Reading desires first makes the offer richer and safer. Closing a lane for a
  member you have already judged avoids a pointless favour.
- **Guilt-leak risk.** **High unless the desire texts are written to be equal.** HotOE solves this with clue counts. We
  have no such pool, and a "wants an artifact" style clue on a cultist is exactly a tell. Needs a strict parity check
  and a no-red-herring check.
- **Changes.** New desire cells per asker, a gate on the ask, an ink variant for "already judged". Larger data change;
  the lodge needs five desire clues.

## 4. Recommendation

**A, with C for the penalty** (they stack and share nothing). A is the cheapest thing that copies what HotOE actually
gets right: scarce one-shot favours, a price that is identical for every asker, and a choice that matters. It adds no
guilt-leak and no cost to the innocent favour that the owner already ruled out. C is already the direction of
`CULT_PENALTY_PLAN`, so the SC3 penalty stays a visible consequence of helping a cultist rather than a price on helping
anyone. Do not take B (it is the FP-3 price again). Hold D until the cult penalty and the lodge finale are landed,
because it needs new desire text and a leak review.

**For SC3 specifically:** keep rewards identical, drop the FP-3 price (as `CULT_PENALTY_PLAN` §6), and add A's "only one of
the two will do it" with an open ask line for both. **For the lodge:** keep the five askers but allow at most three
favours (A), so a player cannot clear all five and still reach the finale unpunished.

## 5. Form question (for the owner)

> **cp_sc3_price (revised).** In Horror on the Orient Express, helping a suspect with their personal request shows you
> everything about them. It costs you something real whoever asked, and if they turn out to be a cultist the
> ritual gets worse. The favours are one-use, so you cannot do them all. For SC3, which should we do? (a) **One favour
> only:** Wren and Pike both offer the same reward, but once you take one the other closes, and there is no price for
> either (recommended; the cult penalty from the earlier answer stays as the backfire). (b) The same as (a), and
> also at the lodge you may take at most three of the five favours. (c) Give every favour a price you can see up front,
> the same for everyone (the day-pass idea again). (d) Offer a favour only once you have read what the asker wants, and
> hide the offer from members you have already judged (bigger change; needs new clues). (e) No change: free favours,
> penalty on the backfire only. Please also say whether the lodge should follow SC3.
