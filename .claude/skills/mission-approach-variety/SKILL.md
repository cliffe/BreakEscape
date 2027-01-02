---
name: mission-approach-variety
description: Designs which approaches (talking, lock picking, card copying, keylogger, rogue Wi-Fi, phishing, hacking and the rest) work on which suspect in a Break Escape deduction mission, so that players can choose how to investigate but can't finish by repeating one trick on everybody. Designs each suspect's quest and its reward in the same pass (what they want, what it takes to get, and the other role's tool it earns), plus the favours, influence and ways to draw people away from their desks. Builds a person-by-approach table, gives every "no" a believable security reason the player can find out cheaply, checks it with a script, then plans, builds and proves the changes. Trigger when the user asks to "vary the approaches", "give players different ways to get clues", "stop one approach solving everything", "not everyone should fall for phishing", "which approaches work on which suspect", "design the attack routes for a deduction game", "improve the approaches in an Eldritch Hacker mission", "plan the side quests", "choose the quest rewards", "give each suspect an errand", "design the quests", "design the favours", "set up influence", "draw people away from their desks", "make the quests more interesting", or when planning a new deduction or Eldritch Hacker mission. Also keeps the register of engine features and the owner's decisions about them (Mythos, phishing, devices, access, networks, favours, fights) and which EH mission uses which: trigger on "are we using all the features", "feature coverage", "which features does this mission use", "what did the owner decide about Mythos", or when a new feature lands.
---

# Mission approach variety

For a deduction game: several suspects, clues about each, and a player who chooses how to get them. The player should always have a choice of approach, and should have to change approach as they go from person to person. Getting clues and doing quests are one design: a quest is a way to get that suspect's clues, and its reward is a new way to get everybody else's. Favours are a different, smaller thing: they raise influence, which is what asking a person costs. Many people fall for a phishing email. Some won't, because nothing about them is online to make the email convincing, or because they check. Many computers have a vulnerability the player can use. Some are patched.

Aims, in this order: fun, realistic Cyber Security, fair deduction. The lesson the player takes away is that people and systems are weak in different places, and that the defence that stopped them was a real one.

## The rules

1. **Everyone can be reached at least three ways**, and at least two of those are different in kind (people, physical, wireless, computers, open sources). At least two need no special starting kit, so every role can investigate everyone.
2. **Aim for a minimum, not a limit.** Roughly, each technique works on all but one of the suspects: four of five. That isn't a hard rule, and working on everyone is fine. Too few is the real fault, because a role is stuck with the tools it starts with. A tool that works on only one suspect is an error, and each role's starting tools must between them reach most of the suspects.
3. **A failure has to earn its place.** Add one where it says something about the person or sends the player somewhere more interesting, never to balance a table, and never so that a player meets more than two in a row. A shared record (a door log, a shared PC) may reach everyone: let it give one topic, enough to start a line of enquiry. Mark those cells `shared: true`.
4. **No approach alone solves the case.** Take any single approach and use it everywhere: it must leave at least two suspects undecided.
5. **A "no" is a fact about the person or the machine**, and it fits who they are: the careful one uses a second sign-in step, the retired one has no social media, the engineer patched their laptop. Never "it just doesn't work". `references/reasons.md` has a list.
6. **The player can find out cheaply.** Something seen beforehand suggests it (an empty profile, a sticker, a remark), or the first try shows it at once. A failed try says plainly what stopped it, and costs little.
7. **A "no" never closes anything.** The same approach still works on others, other approaches still work on this person, and nothing is used up, locked out or ended. No failed try spends an item for good.
8. **It says nothing about guilt.** Which approaches work belongs to the person and is the same in every game, whoever is guilty. A guilty person is never the hard one to reach. No wording, cost or refusal differs with guilt.
9. **Clever shortcuts stay.** Vary what works by who people are. Never add a rule, limit or cost to stop a player who works something out early.
10. **People fill the gaps.** The player can ask anyone about anyone. When a tool fails on someone, somebody else should have something useful to say about them, so a player is never out of ideas. Talking alone still never settles a suspect.
11. **Don't point at the answer.** The game never tells the player which approach to use on whom unless they turn hints on or ask for one. The reasons are there to be noticed.
12. **Clues, dealing and story stay put.** This skill changes how sources are reached, not what the clues are or how the case deals them. If a source must move, that is a story change and goes in the plan as one.

Rules 3 and 4 are the owner's "ideally": if a mission can't meet one without spoiling something better, say so in the plan with the reason.

## Words used here

- **Source**: the thing that gives a clue: a drawer, a PC, a log, a person's answer.
- **Approach**: how the player gets to it. `references/approaches.md` lists the ones the engine has, their settings, and what makes each say no.
- **Topic**: the kind of clue (in Eldritch Hacker: location, interests, belongings).
- **The table**: `approaches.yml`, one cell per suspect and approach, and the quests. `references/example.yml` is a complete one to copy.
- **Quest**: a suspect's main job. Every suspect has exactly one. It could really help the cult, it has an honest reason, and it gives all their clues, then a thank-you or a short villain speech with the tide rising. People who aren't suspects may ask for something too.
- **Favour**: a small one-time help that only some suspects have. It raises influence and gets a small gift, and never shows guilt.
- **Influence**: a small number per suspect, spent on asking them for clues. `references/side-quests.md` has how to tell quests and favours apart, what to write for each suspect, and a checklist. Numbers, data, ink and validator rules are in `README_scenario_design.md`, "Quests, favours and influence".
- **Drawing people away**: getting somebody up from their desk by a phone call, a word face to face, or food. Rules: `references/features.md`, T6.

- **Features**: `references/features.md`, every engine feature a mission can use, with the owner's decisions and each one's status. `references/coverage.md` says which EH mission uses which.

A log that lists every suspect is one source reached by one approach. It is fine for it to show one topic about everyone. It breaks rule 4 only if that approach, with everything else it reaches, is enough to decide about nearly everyone.

## Stage 1: the table as it is

- [ ] Work from the mission's own planning notes and existing approach tables first. Then fill the gaps from the mission file, following the project's current file-access rules exactly (for closed files, ask the orchestrator; never work round a closed file).
- [ ] Write `approaches.yml`, code-free: no passwords, PINs, keys, clue answers or who is guilty. It lives in the stream's `tmp/handover/<stream>/` folder, not in the repo, because it lists every route.
- [ ] Fill every cell, "no" included. A cell nobody designed is `no` with an empty `why`: those are the ones to fix.
- [ ] Run the checker and keep the output as the baseline:
  `ruby .claude/skills/mission-approach-variety/scripts/check_approaches.rb <approaches.yml>`
- [ ] Mark each cell "seen in play" or "from the file only". Engine limits (login tries, PIN tries) count as part of the cell.
- [ ] List what people already ask for, under `quests:` or `favours:`. A keepsake fetch, or anything that couldn't help the cult, is a favour; that suspect then needs a proper quest.
- [ ] Read `references/features.md`, then fill in the mission's column of `references/coverage.md`. Optionally add a `features:` map to the table (feature id: `used`, `planned`, or the reason it's left out); the checker lists ids it doesn't cover.

## Stage 2: design

Go person by person before going tool by tool. For each suspect, write two lines: what they are careless about, and what they are careful about. Both must follow from the person as already written (job, age, habits, home life), and neither may be a stereotype: age, disability, gender and where someone is from never decide who is careless.

Then fill the table from those lines, and check it from the player's side:

- [ ] Walk each role through it: first ten minutes, the first "no", and what they would try next. If the answer is "I don't know", the "no" needs a better reason or a better tell.
- [ ] Walk one approach through everyone. Where does it stop, and is stopping there interesting?
- [ ] Give each suspect a different pattern, so that what worked on the last person is a guess and not a plan.
- [ ] Spread the tools: a tool handed out as a reward must open something still worth opening at that point.
- [ ] Prefer changing a setting on something already in the room (a second sign-in step, a patched service, an empty profile, a different lock) to adding objects. Prefer adding a route to removing one the player already has.
- [ ] Every feature in `features.md` is either used where it matters or left out with a reason. Depth, not clutter: the mission teaches two or three features properly, and fun comes first. Use only what its status allows ("not settled" means not yet).
- [ ] Reuse engine features that exist. A gap in the engine goes to the orchestrator as a request, never into the mission as a workaround.

### Quests and rewards, planned with the table

A quest changes the table twice: it gives that suspect's clues (the `errand` column), and its reward gives a role an approach it didn't start with. Plan them here, not later. `references/side-quests.md` has the rules and mistakes.

- [ ] Who holds which tool. For each role's starting tools, pick one or two people who would plausibly own one. Every suspect's quest pays something: a tool, tokens, or for at most one of them food.
- [ ] What they want, and what earns the tool. Start from what the person already asks for, if it passes as a quest. A different kind for each, showing something about the person.
- [ ] What's at stake in getting it: somebody minds, something is in the way, a side to take, or a doubt about what it's for. Then what it leads to later. With a hidden enemy, each quest also hands over a different part of the enemy's plan, and doing it has a cost that matters (not embarrassment, paperwork or a telling-off).
- [ ] What the tool is good for. The quest has already given that person's clues, so the tool must work on at least two of the others. Put the most useful tools behind the quests a player can do early.
- [ ] The gamble. With a hidden enemy, the player hears the risk in one plain line before agreeing. A guilty person gives the tool, then drops the act in three to five short lines and the world answers; an innocent one shows it mattered. Keep everything before the hand-over the same.
- [ ] Write the line that names the reward before the player agrees, and what a role that already has the tool gets instead.
- [ ] Check again with the rewards. For each role, its starting kit plus any one reward must still leave no single approach that settles every suspect. If a reward breaks that, move it to another person or give tokens.
- [ ] Add `quests:` and, for a token file on a PC, `finds:` to the table. The checker prints what each role starts with and what it can earn.

### Favours and influence

- [ ] Pick two or three suspects for a favour. Small, no clue, no tide, each gift different.
- [ ] For each suspect write one good moment, one lapse, one con and one rapport line, and plan the post the rapport line comes from. `references/side-quests.md`, "Influence".
- [ ] Put the favours under `favours:` and the lines under `influence:` in the table; the checker counts them.
- [ ] Replay the deals against the figures in the README, "Talking alone must not solve a case". The checker doesn't count influence.

### Drawing people away

- [ ] Only if the mission wants it: one or two people, staff first, at least one careful and one careless. Follow the rules in `references/features.md`, T6, and use only what its status allows (food today; calls, a word and `callAway` when built).

Run the checker until it has no errors. Explain every warning you keep.

## Stage 3: the plan

One page: the table before and after, each changed cell with its reason, tell and refusal line, the quests (person, what they want, what's at stake, what it leads to, reward, who the tool works on, the line that names it, new or changed), the favours and their gifts, the moments, lapses, cons, rapport lines and posts, what is added to which room, new art or voiced lines needed, what each role starts with, and anything a rule had to give way to. Changes in order of value, so that a short weekend still gets the best ones. Have it reviewed by someone who hasn't seen it, against the rules above, and get the orchestrator's yes before building. Changes to the story, the scoring or the database need the owner's.

## Stage 4: build

- [ ] One suspect at a time, a commit each.
- [ ] Refusal lines are plain and short: what stopped it, in the words the person or machine would use. New speech goes through `npc-dialog-review` before it is voiced.
- [ ] Update the walkthrough, the hints and the lab sheet for every route added or changed.
- [ ] Validator with no new errors; the mission's own route tests; the lock and key graph.
- [ ] A keylogger's catch is filed as a real capture, never as a loose note. Settings: `references/approaches.md`, "A keylogger's catch is a real capture".
- [ ] If the case deals clues, check that every deal can still be finished by every role.
- [ ] Update the mission's column in `references/coverage.md` in the same pull request.
- [ ] Build each quest and favour with its suspect's approaches, in the same commit. `references/side-quests.md`, "Building a quest", and README, "Quests, favours and influence", have the settings. The giver holds the reward item from the start, the task shows "Reward: <item>", and knocking them out drops it.
- [ ] Put `#unlock_task:<id>` straight before `#complete_task:<id>` on the gift line, or a quest finished before its task opened never ticks.

## Stage 5: proof in a browser

- [ ] Every new "yes" is played once through the real controls. So is every "no": the reason reads clearly, and afterwards the player can carry on at once with the same tool elsewhere and another approach here.
- [ ] Keylogger: fit it, get the catch, then check that the caught sign-in shows in Catches and signs you in.
- [ ] A one-trick run: a tester uses one approach on everybody and reports how far they get and whether it felt like a choice or a wall. Do it for the approach the checker says reaches furthest.
- [ ] A changing run: a tester who hasn't seen the table plays normally and says which approaches they used, on whom, and why they switched. Good sign: they switched because of something they noticed.
- [ ] The two runs use different deals, and nothing about who was hard to reach differed with guilt.
- [ ] With influence on, by real taps: one spend, one refusal for lack of influence, one favour, a good moment, a con, a rapport line after reading the post, and a reload after a spend (nothing is refunded).
- [ ] In a mission with a hidden enemy, one quest done for an innocent person and one for an enemy: same request, risk line and promise, the tool is given both times, and it's kept after closing the chat early and after a reload. The tester says whether the risk felt real, whether the speech was clear, and what they saw change.
- [ ] The reward is used: a tester earns a tool by a quest and gets a clue about somebody else with it. Ask whether the quest felt like a chore, a risk or a good trade.
- [ ] One quest per kind played through: the reward is named before agreeing, is handed over, and opens something. One giver knocked out first: the item drops.

## Standing rule: new features

A new engine feature isn't finished until it has an entry in `references/features.md` (what the player does, when to use it, the decisions with dates, its settings, its status) and a row in `coverage.md`. The builder adds both in the feature's own pull request, and moves the status on when it lands.

## Report

Per mission: the before and after tables, checker output, what a one-trick player can now reach (as "2 of 5"), what was left out and why, and the testers' own words on whether the choice felt real.
