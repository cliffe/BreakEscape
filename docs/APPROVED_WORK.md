# Approved work, waiting to be picked up

Work the owner has already said yes to, for later. **Look here first when you have room for more work**, before `docs/IDEAS_BACKLOG.md` (ideas nobody has approved yet).

**How to use it**
- **Adding:** only what the owner has clearly approved goes in section 1, with the date and their words. Something they've been told about but haven't answered goes in section 3.
- **Picking up:** check "Can start when", write your stream and branch in Status, and tell BE0. An entry here is a yes to the work, not to a release, a database change or a scoring change unless it says so.
- **Finishing:** strike the row through and add the PR number. BE0 moves finished rows to the end once a month.
- This repository is public: no spoilers, no answers, and security gaps in general terms only.
- Ids are never reused.

## 1. Approved

| Id | Work | Approved | Size | Can start when | Status |
|---|---|---|---|---|---|
| A1 | **Social engineering lab: an attachment that lands takes the person's computer.** Today it's only noted in the capture log. Link it to a compromised computer on a network map, whose files open. The person's files are already in the lab; whether it has a network map needs checking first. **The lab is live**, so: saved games must still load, the learning aims and lab sheet are checked, and it gets a review and a full playtest before it lands. | 1 Jan 2027: "Add this as an active to-do list for later, as that lab is live." | M | The engine part (#1423) is on main | waiting |
| A2 | **"Use what you know" in all four Eldritch Hacker missions.** Something found out about a person online or in public opens a new choice when talking to them. Works on most people, not all; never points to guilt; closes nothing. | 1 Jan 2027: "We should add another category where the info found via OSINT can be used in conversation with them" | M | The lodge and Innsmouth are being planned; the ship and R'lyeh follow their favours PRs | lodge built and being tested (EH1); Innsmouth is #1440; ship and R'lyeh to follow |
| A3 | **Phishing by email in the Eldritch Hacker missions.** Each person differs: many can be caught with details from their feed, some can't. Uses the lab's fake sign-in page and a linked email. | 31 Dec 2026, varied approaches: "not every user will have personal info on the social media that will enable email phishing to land, but many will" | L | Innsmouth first (planning now), then the other three | planning (EH-NEXT) |
| A4 | **Mythos aimed at people, switched on in missions.** It reads the feed, then tests the email part by part. The Hacker and the Con Artist get double tokens, each for one kind of target. | 1 Jan 2027: "Yes sounds good" and the double-token change | M | A3 gives a mission at least four people with email, and the engine part has landed | engine part in its last review and being tested, switched off (HACK1) |
| A5 | **Mythos's hints on objects.** Ask about a locked door or a machine and it says what is needed and where to go for it, for tokens. One layer, no codes, nothing about who is guilty, Eldritch Hacker only. | 1 Jan 2027: "Just 1 layer of hints is sufficient" | M | Now | engine part in review (HACK1) |
| A6 | **Clues that Mythos finds count as hearsay.** One in five is wrong, though the first never is. Checking the same clue another way settles it. Its other advice is always right. | 1 Jan 2027: "a clue directly obtained by mythos counts as Heresay with a 20% chance of being wrong, but is always right the first time it's used this way" | M | A4 and A5 are on main | building (HACK1) |
| A7 | **Finding your own way up to admin on a few machines**, by looking round and spotting a believable mistake. Admin opens what is stored on that one machine, never everyone's accounts. | 1 Jan 2027: "Yes. Plan this now. Not every machine needs to be vuln to priv escalation." Then: "present those plans to me, and we can decide what to try to implement this week end". Then, the same evening: "Implement everything based on our discussion and your suggestions. [...] Likewise the priv escalation as we discussed." | L, in five parts | Nothing | building (HACK2) |
| A8 | **Phone calls to suspects.** A short, natural chat that uses what the player found online to trick someone. The person is seen answering, and the player has to be out of their sight. Suits the Con Artist. | 1 Jan 2027: "Yes, don't wait, plan and build this." Then, as A7: plans first. Then, the same evening: "Implement the calls as presented, with all the features." | L | Nothing | building (SE1) |
| A9 | **People checking and answering email as part of their day**, on their phone or PC. A muffled buzz, unlike the player's own phone, brings a quicker reply. Replies are never slower than today. | 1 Jan 2027: "Checking and responding to email could be a need covered by the social needs of NPCs", then "Plus the emails as discussed" | M | After the first calls | building (SE1) |
| A10 | **Joined outdoor areas load by themselves** when nothing between them is locked, so the grounds look like one place. | 1 Jan 2027: "Consider auto loading "rooms" in outdoor areas where they are unlocked and are just connecting outdoor areas." | M | Nothing | planning (BE0) |
| A11 | **Spoil and mend: staff report a broken machine and somebody suitable mends it.** Already in the engine: the player can spoil a machine, people go to the next nearest source, and one named person mends it after a set time. To add: somebody notices and reports it, then any staff member with a maintenance need goes and mends it through affordances; and a limit on how far people go for another source. Then use it in the Eldritch Hacker missions. After the 4 Jan release. | 2 Jan 2027: "Having staff mend it is a great addition. Staff can have a maintenance need, and use affordances so it happens automatically AFTER it's reported broken?" | M | waiting |
| A12 | **Drawing people away from their desks.** An email, a phone call or a word asks somebody to come somewhere; dropped food such as cake tempts them (the engine has this already). Careless people leave the PC signed in. Careful people lock it or sign out, which leaves time to fit a keylogger. Suspects as well as staff, in pairs with opposite habits. On the ship and R'lyeh it starts from a call or a word first, with email later. The rules go in the mission skill and apply to every Eldritch Hacker mission. After the 4 Jan release. | 2 Jan 2027: "It's a good mechanism to draw them away, also dropping food like cake works, etc. It's good even if they log in, for things like keyloggers." | M | planned |

## 2. Fixes waiting, no approval needed

Small faults found in testing and left until after the 4 Jan release.

| Id | Fix | Size | Status |
|---|---|---|---|
| F1 | Console: once every attack the player holds has been tried, it still says "pick another attack", while the map says none fits | S | built, #1435 |
| F2 | A reload just after handing something in, with the chat closed early, loses the thank-you speech | S | built, being tested (`be0/fix-handin-notices`) |
| F3 | A reopened chat is black behind the "Waiting for an answer" note | S | built, being tested (`be0/fix-handin-notices`) |
| F4 | Somebody's gift can be announced three times, and one catch can give two notices | S | built, being tested (`be0/fix-handin-notices`) |
| F5 | Requests about a case wait for ever if the server never answers | M | waiting |
| F6 | The access point's set-up screen opens by itself once it has been hidden | S | waiting |
| F7 | "Next mission" can open an old finished game, or sit behind EXIT MISSION | S | built, #1436 |
| F8 | Lock screen on very small phones (320x568) | S | waiting |
| F9 | People who turn back at a door while a popup is open | S | built, #1436 |
| F10 | A reload while a delayed call, chat or other delayed reaction is waiting to start loses it, unless its event can happen again. It's lost for every mapping with `delayMs`. Save the waiting ones and start them again on load. Needs a small change to what the server accepts in a saved game, so it gets an Opus review first | M | waiting; SE1 has a plan. Missions can already cover a needed call with a second mapping on `game_loaded` |
| F11 | The phone shows an empty Messages screen for a moment while it loads | S | waiting |

## 3. Told the owner, no clear yes yet

Ask before building these.

| Id | Idea | Size |
|---|---|---|
| Q2 | Mythos doing the fake sign-in page kind of phishing | M |
| Q3 | Guests' own rooms in the lodge | L |

## Done

None yet.
