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
| A1 | **Social engineering lab: an attachment that lands takes the person's computer.** Today it's only noted in the capture log. Link it to a compromised computer on a network map, whose files open. The person's files are already in the lab; whether it has a network map needs checking first. **The lab is live**, so: saved games must still load, the learning aims and lab sheet are checked, and it gets a review and a full playtest before it lands. | 1 Jan 2027: "Add this as an active to-do list for later, as that lab is live." | M | The engine part (branch `be0/attachment-foothold`) is on main | waiting |
| A2 | **"Use what you know" in all four Eldritch Hacker missions.** Something found out about a person online or in public opens a new choice when talking to them. Works on most people, not all; never points to guilt; closes nothing. | 1 Jan 2027: "We should add another category where the info found via OSINT can be used in conversation with them" | M | The lodge and Innsmouth are being planned; the ship and R'lyeh follow their favours PRs | planning (EH1, EH-NEXT) |
| A3 | **Phishing by email in the Eldritch Hacker missions.** Each person differs: many can be caught with details from their feed, some can't. Uses the lab's fake sign-in page and a linked email. | 31 Dec 2026, varied approaches: "not every user will have personal info on the social media that will enable email phishing to land, but many will" | L | Innsmouth first (planning now), then the other three | planning (EH-NEXT) |
| A4 | **Mythos aimed at people, switched on in missions.** It reads the feed, then tests the email part by part. The Hacker and the Con Artist get double tokens, each for one kind of target. | 1 Jan 2027: "Yes sounds good" and the double-token change | M | A3 gives a mission at least four people with email, and the engine part has landed | engine part building (HACK1) |

## 2. Fixes waiting, no approval needed

Small faults found in testing and left until after the 4 Jan release.

| Id | Fix | Size | Status |
|---|---|---|---|
| F1 | Console: once every attack the player holds has been tried, it still says "pick another attack", while the map says none fits | S | waiting |
| F2 | A reload just after handing something in, with the chat closed early, loses the thank-you speech | S | waiting |
| F3 | A reopened chat is black behind the "Waiting for an answer" note | S | waiting |
| F4 | Somebody's gift can be announced three times, and one catch can give two notices | S | waiting |
| F5 | Requests about a case wait for ever if the server never answers | M | waiting |
| F6 | The access point's set-up screen opens by itself once it has been hidden | S | waiting |
| F7 | "Next mission" can open an old finished game, or sit behind EXIT MISSION | S | waiting |
| F8 | Lock screen on very small phones (320x568) | S | waiting |
| F9 | People who turn back at a door while a popup is open | S | waiting |

## 3. Told the owner, no clear yes yet

Ask before building these.

| Id | Idea | Size |
|---|---|---|
| Q1 | An email that calls somebody away, so they leave their screen open. Needs unlocked screens as a feature first. | M |
| Q2 | Mythos doing the fake sign-in page kind of phishing | M |
| Q3 | Guests' own rooms in the lodge | L |

## Done

None yet.
