# Quests and favours

Two things a person can ask of the player. They were once treated as one; keep them apart.

- A **quest** is the suspect's main job. **Every suspect has exactly one.** What they want could really help the cult, and they have an honest reason for wanting it (study, a hobby, family). Finishing it gives **all** of their clues, then either a thank-you or a short villain speech with the tide rising. Which of the two is dealt afresh each game, so every suspect has both written.
- A **favour** is a small one-time help. **Only some suspects have one** (two or three per mission). It raises their **influence**, which the player spends to ask them for clues, and gets a small gift. Nothing else.

The numbers, data fields, ink tags, a worked example and the validator rules are in `README_scenario_design.md`, "Quests, favours and influence". What is on main: `references/features.md`, F1, F5 and T5.

## Telling them apart

| | Quest | Favour |
|---|---|---|
| Who has one | Every suspect, exactly one | Two or three suspects |
| Could it help the cult? | Yes, plainly | No |
| What the player gets | All five of that person's clues, and usually a reward | Influence and a small gift |
| Endings | Two: thank-you, or villain speech | One, the same for everybody |
| Tide | Up if they're a cultist, down a little if not | Never moves |
| Shows guilt? | Afterwards, yes | Never |
| Keepsake fetch (`relic`) | Never, with influence on | Yes, a natural favour |
| Tag, on the entry and its task | `"kind": "quest"` | `"kind": "favour"` |
| Ink choice tag | `#kind:quest` | `#kind:favour` |
| Icon | Hourglass: "Quest: this could change things" | Open hand: "Favour: this raises their influence" |

Icons are the same for guilty and innocent. A task carries `"kind"` and `"suspect"`.

The test: if doing it for the wrong person would matter to the night, it is a quest. If all that hangs on it is whether they'll talk more, it is a favour. Old code and notes say "errand" or "favour" for quests; new text uses the words above.

## Quests

Design the quest together with the ways to get clues, because it is one of them:

| Doing a suspect's quest gives | So the design question is |
|---|---|
| All their clues | Is this worth it, compared with breaking in, asking around or hacking? |
| A tool another role starts with | Who else does it work on? |
| Sometimes, trouble: they were one of the enemy | Did the player have a fair chance to wonder? |

A good quest makes the player weigh all three.

### The rules

1. Every suspect has exactly one quest. A person never asks for a second main job. If they also have a favour, it is visibly smaller and tagged as a favour.
2. The reward is a tool some role starts with, tokens, or food (`food`: anything that restores health, so every role can use it, and it needs no `has_it`). Food opens nothing, so keep it to one person, for somebody who would plausibly hand it over and no other reward fits. Across the mission, quest rewards cover most of the roles' tools, and no reward is given by two people (everyone who gives one counts, suspect or not). A suspect's tool works on at least two other suspects, since the quest has already given their own clues.
3. The player hears the reward before agreeing: one plain line from the person, and the task shows "Reward: <item>".
4. The person holds the item from the start and hands it over when the quest is done. If the player accuses them and knocks them out, they drop it with everything else.
5. Until the hand-over, nothing changes with guilt: same quest, same promised reward, same lines in every deal. What happens afterwards may differ.
6. Each takes 2 to 4 minutes, is optional, and never blocks the ending. It shows something about the person or the story.
7. Keep what the mission already asks of the player, unless it is a keepsake fetch or couldn't help the cult: those become favours, and the person gets a proper quest.
8. The promise is kept. The player gets the reward whoever the person turns out to be. What they gamble is the trouble that may follow.
9. Refusing is free and gets nothing: no ending, no reward, no clues from that quest. It stays open unless the story closes it (`closedBy`). The clues can still be had other ways.
10. One or two steps. A step may be "a named game variable is true" (`global`). A step's `"or"` takes one object, not a list.

### Something at stake

Which rules apply depends on whether the mission has a hidden enemy (a cult, say, with members among the suspects).

#### Without a hidden enemy

"Fetch my book from the next room" is a chore. Give most quests at least one of these:

- **Somebody minds.** The thing belongs to another person, or is in their keeping, and the player has to take it, trick them or talk them round. They notice afterwards and say so.
- **Something is in the way.** A monster, a flooded room, a guard, a light that fails.
- **A side to take.** Two people want different things, and the player can only please one.
- **Doubt about what it's for.** Let the player see what the thing could be used for before they agree.

Then show what it led to, a while later: the robbed person's remark, a changed scene, a line in the epilogue.

#### With a hidden enemy

Every quest hands over something the enemy's plan needs tonight. An innocent person wants it for an honest reason, a guilty one wants it for the plan, and the player can't tell which. In a cult mission that is an old book, a lamp for signalling, a repaired machine.

- **A different part for each.** One calls something, one opens something, one wakes something, one is the piece that stops it. The player can learn the part from something they read or hear, as well as from the line before the yes.
- **The risk, said before the yes.** One plain line of what goes wrong if they've picked the wrong person: "If Bram's with them, you'll have sent the only lookout home." The same words in every deal.
- **A cost of its own in the doing.** Danger, a door left open to the sea, a protection taken down, someone put at risk. A lie or a broken promise counts when it puts somebody in danger. Embarrassment, paperwork and being told off aren't enough.
- **Saying no costs the tool, never the clue.** There is always another way to the clue.

##### The hand-over

Nothing before the hand-over differs between a guilty person and an innocent one.

- **Guilty.** They keep their word and give any reward first. Then they drop the act: three to five short lines in their own voice saying what the player has just given them and what it will do tonight, and they go. Plain meaning, no riddles. Each suspect's speech is different: proud, tender, bored, frightened but sure. The world visibly answers at the same moment: the tide jumps, the lights dip, something knocks under the floor.
- **Innocent.** The player hears that it mattered too: the thing is now out of the enemy's reach, and the person is relieved or shaken to know it. Don't say how many suspects are left.

### Kinds of quest

These are the `kind` values in the approaches table, not the `quest`/`favour` tag in the mission file. No kind more than twice in a mission; with five or more quests, use at least four kinds.

| Kind (`kind`) | Example |
|---|---|
| Fetch (`fetch`) | Bring back the tide tables left at the lighthouse. |
| Find out (`find_out`) | Find out who keeps parking in their space. |
| Fix (`fix`) | Get the ticket printer working again. |
| Pass on a message (`message`) | Tell the café owner the band has cancelled. |
| Cover for someone (`cover`) | Mind the booth for two minutes while they take a call. |
| Use a skill (`skill`) | Open the old cash box they've lost the key to. |

A `skill` quest is a good place for the player's role to shine: the locksmith picks the box, the technician recovers the file.

### Choosing the reward

Start from who the person is, then ask what they would plausibly have. A former locksmith's assistant has picks. Whoever runs the newsletter has a mailing-list login, which is the phishing tool. The club treasurer cleared out the IT cupboard and kept a laptop. Write this reason in `held_as`. If no tool fits the person, give tokens rather than force one.

### The line that names the reward

One sentence, before the player says yes, naming the item: "Fix that printer and you can have my old lock picks." Keep it in the person's voice. Put it in `told`.

### If the player already has the tool

Say so up front, in the same conversation: "Already carry picks? Then take the tokens from the tips jar." Tokens are the usual stand-in. A tool that gets used up can simply come with more uses. Put it in `has_it`.

### If the person is knocked out first

They drop everything they hold, reward included. The player gets the tool without doing the quest, and loses the person's goodwill and what the quest would have given, clues included. Check that the dropped item is the same item, with the same name, as the reward.

### Tokens

At most one quest and one find per mission give tokens, the same amount each (in Eldritch Hacker, 1,400 mythos tokens). A find is something taken from a place rather than given by a person, usually a file the player copies from a PC they have got into. List finds under `finds:` with `what`, `where` and `reward`.

### Common mistakes

- **A reward that hints at guilt.** An item only one side of the story would own, or a reason for holding it that sounds shady. Rewrite `held_as` until it fits an ordinary life.
- **A quest the ending depends on.** If the case can't be finished without it, it isn't a side quest. Move the clue elsewhere.
- **Two main jobs.** The person has a quest and then asks for something just as big. One is the quest; the other is cut, or shrunk to a favour.
- **A keepsake fetch as the quest.** Make it a favour and write a quest that could help the cult.
- **A chore.** Nobody minds, nothing is in the way, and nothing comes of it.
- **Trivial stakes.** With a hidden enemy, the worst that can happen is a red face, a form or a telling-off.
- **A villain's speech that is a riddle, or the same as another's.** The player should understand at once what they've done, and hear who did it to them.
- **Two alike.** Two fetches across the same room feel like one quest done twice.
- **A reward that opens nothing new.** Every role already has it, or it works on nobody left to investigate by the time the player earns it.
- **A reward the player only hears about afterwards.** They can't choose a quest they don't know the value of.

### Building a quest

Read "A tool as the thank-you" and "Quests, favours and influence" in `README_scenario_design.md` first. In short, for a suspect in a deduction case:

- The tool is in the giver's `itemsHeld`, with `giveRequires: { "serverGlobal": "pq_<suspect>_handed" }`, and `"koDrop": true` so that knocking them out drops it.
- The ink hands it over straight after the hand-in, before the speech that follows, so closing the chat early can't lose it. One line serves everybody: the server sets `pq_<suspect>_handed` whichever side they are on, and still allows the gift after they leave.
- Don't put the tool in the quest's `reward` or `onReveal` list as a `give_item`. The server refuses it.
- The person names the reward before the player agrees, and the task says "Reward: <item>".
- With influence on, `reward` ends with a `doom_add` from `quest_honest` and `onReveal` with one from `quest_cultist`.
- Whatever guards the wanted thing must be passable without this quest's own reward. The validator checks this.
- Later consequences hang on what the player did (took it, asked for it, chose a side), not on who was guilty, unless the quest has been handed in.

## Favours

1. Two or three suspects per mission have one. More, and talking alone gets closer to finishing the case.
2. Small: a minute or two. A keepsake to find (`"relic": true`), one or two short steps, or an item.
3. It gives influence and a small gift. No clue, no tide, no villain speech, nothing that differs with guilt.
4. The gift is something small, and different from the other favours' gifts. The quest reward rules above don't apply.
5. Optional, and never the only way to anything. Every role must be able to finish the mission without raising influence, and nobody finishes by talking alone.
6. It suits the person, and isn't a second quest in disguise: nothing is at stake beyond the help itself.

## Influence

Asking somebody for a clue costs influence; starting a quest or a favour doesn't. It starts low, never drops below 0, and nothing it does closes a route. The ways up are finding something out about them, a good moment, a con, rapport and their favour. The ways down are a lapse, being caught in their things and a false accusation. Each counts once per person.

Write for **every suspect**:

| Line | What it is | Rules |
|---|---|---|
| **Good moment** (`moment`) | Backing up their story, being kind, bringing what they like | Open to guilty and innocent alike, with the same words |
| **Lapse** (`lapse`) | Being rude or clumsy when they needed kindness | The same |
| **Con** (`con`) | A pretext that wins them over | The Con Artist always has it; other roles once their influence is high enough, and it then stays on offer. It always works, with the same offer and reaction for guilty and innocent |
| **Rapport** (`rapport`) | Something read in their own post | Every role, once that post has been read. The choice shows it comes from the post |

- One of each per suspect. If an exchange could be both a con and a good moment, it gets one tag.
- Each rapport line needs a post on that person's own feed with a `fact`, and that fact id on nobody else's feed.
- This rapport line raises influence. "Use what you know" (`references/approaches.md`) gets something out of them. One post can feed both.

**Talking alone must not solve a case.** Keep favours to two or three and replay the deals against the README's figures.

## Checklist for a new mission

- [ ] Every suspect has one quest: it could help the cult, they have an honest reason, and both endings are written.
- [ ] No quest is a keepsake fetch.
- [ ] Two or three favours, each with a different small gift, named before the player agrees.
- [ ] `kind` on every quest, favour and task; `#kind:` on the choices.
- [ ] One good moment, one lapse, one con and one rapport line per suspect; a post for each rapport line.
- [ ] `startByRole` and `con.roles` name the Con Artist's role id.
- [ ] Every clue has a route that is neither the favour nor the quest.
- [ ] No story line reads `tc_open_<s>` as friendship.
- [ ] The doom sources `quest_cultist` and `quest_honest` exist.
- [ ] No `askCap` or `askCost` left in, and `openers` only if the story reads `tc_open_*`.
- [ ] Every role can finish without raising influence, and talking alone doesn't (replayed, not only worked out on paper).
- [ ] The validator passes, and one cultist quest, one honest quest, one favour, one con and one rapport line are played through.

## In the table

The approaches table lists quests under `quests:`, exactly one per suspect; favours under `favours:` (`person`, `want`, `gift`), two or three; and each suspect's talk lines under `influence:`.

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
favours:
  - person: bram
    want: A fuse for the radio in the hut.
    gift: A tin of biscuits
influence:
  bram:
    moment: Says the night watch is a cold job.
    con: Is drawing up the rota and needs their hours.
    rapport: Asks after the dog in their post.
finds:
  - what: A file of tokens
    where: The harbour office PC, once the player is in
    reward: tokens
```

`hidden_enemy: true` makes three fields required on every suspect's quest: `helps_enemy` (which part of the plan it serves), `risk_line` (the line before the yes) and `if_guilty` (the gist of the speech and what visibly happens). No two quests may have the same `helps_enemy`. Without a hidden enemy they're optional.

`stake` is `minds`, `danger`, `side` or `doubt`, as in "Something at stake". `later` is what it leads to. The checker refuses a set where fewer than half have a stake beyond doubt, and warns about each one with nothing at stake or nothing later. `has_it` can be left out of a token quest. `example.yml` has a full set.
