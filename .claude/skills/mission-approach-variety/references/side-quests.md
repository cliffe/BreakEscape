# Favours and side quests

A favour is something a person asks of the player. Design it together with the ways to get clues, because it is one of them:

| Doing a suspect's favour gives | So the design question is |
|---|---|
| Clues about that suspect | Is this worth it, compared with breaking in, asking around or hacking? |
| A tool another role starts with | Who else does it work on? |
| Sometimes, trouble: they were one of the enemy | Did the player have a fair chance to wonder? |

A good favour makes the player weigh all three.

## The rules

1. Every suspect has exactly one, and the tool is the reward for it. Never add a second errand beside a favour they already ask. Other people get one where it suits them.
2. The reward is a tool some role starts with, tokens, or food (`food`: anything that restores health, so every role can use it, and it needs no `has_it`). Food opens nothing, so keep it to one person, for somebody who would plausibly hand it over and no other reward fits. Across the mission, rewards cover most of the roles' tools, and no reward is given by two people in one mission (everyone who gives one counts, suspect or not). A suspect's tool works on at least two other suspects, since the favour has already given their own clues.
3. The player hears the reward before agreeing: one plain line from the person, and the task shows "Reward: <item>".
4. The person holds the item from the start and hands it over when the quest is done. If the player accuses them and knocks them out, they drop it with everything else.
5. Until the hand-over, nothing changes with guilt: same quest, same promised reward, same lines in every deal. What happens afterwards may differ.
6. Each takes 2 to 4 minutes, is optional, and never blocks the ending. It shows something about the person or the story.
7. Keep favours the mission already has, and give them a fitting reward. If they're all "find my lost thing", the variety comes from where the thing is and what it takes to get it.
8. The promise is kept. The player gets the tool whoever the person turns out to be. What they gamble is the trouble that may follow.

## Something at stake

Which rules apply depends on whether the mission has a hidden enemy (a cult, say, with members among the suspects).

### Without a hidden enemy

"Fetch my book from the next room" is a chore. Give most quests at least one of these:

- **Somebody minds.** The thing belongs to another person, or is in their keeping, and the player has to take it, trick them or talk them round. They notice afterwards and say so.
- **Something is in the way.** A monster, a flooded room, a guard, a light that fails.
- **A side to take.** Two people want different things, and the player can only please one.
- **Doubt about what it's for.** Let the player see what the thing could be used for before they agree.

Then show what it led to, a while later: the robbed person's remark, a changed scene, a line in the epilogue.

### With a hidden enemy

Every favour hands over something the enemy's plan needs tonight. An innocent person wants it for an honest reason, a guilty one wants it for the plan, and the player can't tell which. In the cult example, the keepsakes are wanted for the rite.

- **A different part for each.** One calls something, one opens something, one wakes something, one is the piece that stops it. The player can learn the part from something they read or hear, as well as from the line before the yes.
- **The risk, said before the yes.** One plain line of what goes wrong if they've picked the wrong person: "If Bram's with them, you'll have sent the only lookout home." The same words in every deal.
- **A cost of its own in the doing.** Danger, a door left open to the sea, a protection taken down, someone put at risk. A lie or a broken promise counts when it puts somebody in danger. Embarrassment, paperwork and being told off aren't enough.
- **Saying no costs the tool, never the clue.** There is always another way to the clue.

#### The hand-over

Nothing before the hand-over differs between a guilty person and an innocent one.

- **Guilty.** They keep their word and give the tool first. Then they drop the act: three to five short lines in their own voice saying what the player has just given them and what it will do tonight, and they go. Plain meaning, no riddles. Each suspect's speech is different: proud, tender, bored, frightened but sure. The world visibly answers at the same moment: the tide jumps, the lights dip, something knocks under the floor.
- **Innocent.** The player hears that it mattered too: the thing is now out of the enemy's reach, and the person is relieved or shaken to know it. Don't say how many suspects are left.

## Kinds of errand

No kind more than twice in a mission; with five or more quests, use at least four kinds.

| Kind (`kind`) | Example |
|---|---|
| Fetch (`fetch`) | Bring back the tide tables left at the lighthouse. |
| Find out (`find_out`) | Find out who keeps parking in their space. |
| Fix (`fix`) | Get the ticket printer working again. |
| Pass on a message (`message`) | Tell the café owner the band has cancelled. |
| Cover for someone (`cover`) | Mind the booth for two minutes while they take a call. |
| Use a skill (`skill`) | Open the old cash box they've lost the key to. |

A `skill` quest is a good place for the player's role to shine: the locksmith picks the box, the technician recovers the file.

## Choosing the reward

Start from who the person is, then ask what they would plausibly have. A former locksmith's assistant has picks. Whoever runs the newsletter has a mailing-list login, which is the phishing tool. The club treasurer cleared out the IT cupboard and kept a laptop. Write this reason in `held_as`. If no tool fits the person, give tokens rather than force one.

## The line that names the reward

One sentence, before the player says yes, naming the item: "Fix that printer and you can have my old lock picks." Keep it in the person's voice. Put it in `told`.

## If the player already has the tool

Say so up front, in the same conversation: "Already carry picks? Then take the tokens from the tips jar." Tokens are the usual stand-in. A tool that gets used up can simply come with more uses. Put it in `has_it`.

## If the person is knocked out first

They drop everything they hold, reward included. The player gets the tool without the errand and loses the person's goodwill and whatever the quest would have shown about them. Check that the dropped item is the same item, with the same name, as the reward.

## Tokens

At most one quest and one find per mission give tokens, the same amount each (in Eldritch Hacker, 1,400 mythos tokens). A find is something taken from a place rather than given by a person, usually a file the player copies from a PC they have got into. List finds under `finds:` with `what`, `where` and `reward`.

## Common mistakes

- **A reward that hints at guilt.** An item only one side of the story would own, or a reason for holding it that sounds shady. Rewrite `held_as` until it fits an ordinary life.
- **A quest the ending depends on.** If the case can't be finished without it, it isn't a side quest. Move the clue elsewhere.
- **A second errand.** The person already asks for something, and now they ask for something else. Put the tool on the first.
- **A chore.** Nobody minds, nothing is in the way, and nothing comes of it.
- **Trivial stakes.** With a hidden enemy, the worst that can happen is a red face, a form or a telling-off.
- **A villain's speech that is a riddle, or the same as another's.** The player should understand at once what they've done, and hear who did it to them.
- **Two alike.** Two fetches across the same room feel like one quest done twice.
- **A reward that opens nothing new.** Every role already has it, or it works on nobody left to investigate by the time the player earns it.
- **A reward the player only hears about afterwards.** They can't choose a quest they don't know the value of.

## Building it

Read "A tool as the thank-you" and "Relic quests" in `README_scenario_design.md` first. In short, for a suspect in a deduction case:

- The tool is in the giver's `itemsHeld`, with `giveRequires: { "serverGlobal": "pq_<suspect>_handed" }`, and `"koDrop": true` so that knocking them out drops it.
- The ink hands it over straight after the hand-in, before the speech that follows, so closing the chat early can't lose it. One line serves everybody: the server sets `pq_<suspect>_handed` whichever side they are on, and still allows the gift after they leave.
- Don't put the tool in the favour's `reward` or `onReveal` list as a `give_item`. The server refuses it.
- The person names the reward before the player agrees, and the task says "Reward: <item>".
- Whatever guards the wanted thing must be passable without this favour's own reward. The validator checks this.
- Later consequences hang on what the player did (took it, asked for it, chose a side), not on who was guilty, unless the favour has been handed in.

## In the table

```yaml
hidden_enemy: true   # top level; leave out if the mission has none
quests:
  - person: bram
    kind: message
    errand: Tell the lookout on the slipway that tonight's watch is off.
    stake: danger
    stake_how: Night swimmers are still in the water, and nobody else is watching them.
    later: A swimmer has to be pulled out, and the lookout asks who sent them home.
    helps_enemy: Nobody watching the water when the boat comes in.
    risk_line: "If Bram's with them, you'll have sent the only lookout home."
    if_guilty: Proud. Thanks the player for clearing the shore and says the boat lands there tonight. A light answers from out at sea.
    reward: hack
    told: "Pass that on and the old club laptop is yours. It's got all the network tools on it."
    has_it: "Already got a laptop like that? Then have the tokens from the raffle."
    held_as: Cleared out the sailing club's IT cupboard last week.
finds:
  - what: A file of tokens
    where: The harbour office PC, once the player is in
    reward: tokens
```

`hidden_enemy: true` makes three fields required on every suspect's quest: `helps_enemy` (which part of the plan it serves), `risk_line` (the line before the yes) and `if_guilty` (the gist of the speech and what visibly happens). No two quests may have the same `helps_enemy`. Without a hidden enemy they're optional.

`stake` is `minds`, `danger`, `side` or `doubt`, as in "Something at stake". `later` is what it leads to. The checker refuses a set where fewer than half have a stake beyond doubt, and warns about each one with nothing at stake or nothing later. `has_it` can be left out of a token quest. `example.yml` has a full set.
