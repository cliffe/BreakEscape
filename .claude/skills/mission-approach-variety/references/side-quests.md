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
2. The reward is a tool some role starts with, or tokens. Across the mission, rewards cover most of the roles' tools, and no tool comes from more than two people. A suspect's tool works on at least two other suspects, since the favour has already given their own clues.
3. The player hears the reward before agreeing: one plain line from the person, and the task shows "Reward: <item>".
4. The person holds the item from the start and hands it over when the quest is done. If the player accuses them and knocks them out, they drop it with everything else.
5. Until the hand-over, nothing changes with guilt: same quest, same promised reward, same lines in every deal. What happens afterwards may differ.
6. Each takes 2 to 4 minutes, is optional, and never blocks the ending. It shows something about the person or the story.
7. Keep favours the mission already has, and give them a fitting reward. If they're all "find my lost thing", the variety comes from where the thing is and what it takes to get it.
8. The promise is kept. The player gets the tool whoever the person turns out to be. What they gamble is the trouble that may follow.

## Something at stake

"Fetch my book from the next room" is a chore. Give most quests at least one of these:

- **Somebody minds.** The thing belongs to another person, or is in their keeping, and the player has to take it, trick them or talk them round. They notice afterwards and say so.
- **Something is in the way.** A monster, a flooded room, a guard, a light that fails.
- **A side to take.** Two people want different things, and the player can only please one.
- **Doubt about who is being helped.** In a mission with a hidden enemy, the person asking could be one of them. Let the player see what the thing could be used for before they agree. The doubt is the same whoever the person turns out to be.

Then show what it led to, a while later: the robbed person's remark, a changed scene, a line in the epilogue. Until the player hands the thing over, nothing may differ between a guilty person and an innocent one. What follows the hand-over may: helping a guilty person can unmask them and make things worse, which is what makes the favour a gamble. Saying no is a real choice, and sometimes the wise one.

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
quests:
  - person: bram
    kind: message
    errand: Tell the café owner that tonight's band has cancelled.
    stake: side
    stake_how: The owner asks who cancelled, and the player can cover for Bram or not.
    later: The owner is short with Bram, or with the player, for the rest of the night.
    reward: hack
    told: "Pass that on and the old club laptop is yours. It's got all the network tools on it."
    has_it: "Already got a laptop like that? Then have the tokens from the raffle."
    held_as: Cleared out the sailing club's IT cupboard last week.
finds:
  - what: A file of tokens
    where: The harbour office PC, once the player is in
    reward: tokens
```

`stake` is `minds`, `danger`, `side` or `doubt`, as in "Something at stake". `later` is what it leads to. The checker refuses a set where fewer than half have a stake beyond doubt, and warns about each one with nothing at stake or nothing later. `has_it` can be left out of a token quest. `example.yml` has a full set.
