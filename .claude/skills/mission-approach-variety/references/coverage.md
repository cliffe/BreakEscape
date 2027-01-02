# Feature coverage in the four Eldritch Hacker missions

**Snapshot of 1 Jan 2027**, from BE0's coverage table and the open pull requests. The mission's builder updates its column here in the same pull request that changes the mission.

L lodge, I Innsmouth, S ship, R R'lyeh. **full**: a player meets it in normal play and it matters. **slight**: there, easily missed. **none**: left out on purpose (reason below). **planned**: in the mission's plan, not built. **?**: not recorded yet; the mission's builder fills it in. Ids are those in `features.md`.

Aim: each mission teaches two or three features properly. A column full of "full" is clutter, not success.

## Access and sign-in

| Id | Feature | L | I | S | R |
|---|---|---|---|---|---|
| A1 | Identities and credentials | full | full | full | full |
| A2 | Access lists | full | planned | full | full |
| A3 | Card copying | full | planned | full | full |
| A4 | Sign-in PCs | full | full | full | full |
| A5 | Account profiles | slight | planned | none | none |
| A6 | Sessions | slight | full | planned | planned |
| A7 | PC policies | slight | slight | planned | planned |
| A8 | Workstation lock | slight | planned | planned | planned |
| A9 | Habits | slight | none | slight | planned |
| A10 | Work resources | none | none | none | none |
| A10b | USB policy | none | none | none | none |
| A12 | Gated doors | full | none | none | none |
| A13 | Disguises | none | none | none | none |
| A14 | Declared grants | full | slight | slight | full |
| A15 | Keyring | full | planned | none | none |
| A16 | Capture proof | full | full | full | full |
| A17 | Plants and hiding spots | full | full | full | full |
| A18 | Privilege on a session | slight | none | none | planned |
| A18b | Own way up to admin | planned | planned | planned | none |
| A19 | Cached accounts | planned | none | none | none |
| A20 | Account-only accounts | slight | none | slight | full |
| A21 | Cracker | slight | none | none | none |
| A22 | Multi-factor | planned | none | none | none |
| A23 | Helpdesk | full | planned | none | none |
| A24 | Ops log | full | none | slight | slight |
| A25 | Second step on a lock | none | none | none | none |

## Networks and devices

| Id | Feature | L | I | S | R |
|---|---|---|---|---|---|
| N1 / D2 | Jack and drop box | full | none | planned | planned |
| N2 | Remote sign-in | slight | full | full | full |
| N3 | Headless hosts | none | none | full | full |
| N4 | File shares | slight | none | slight | planned |
| N5 | Unplugging ends sessions | slight | none | planned | planned |
| N6 | Pivot | full | none | planned | planned |
| N7 | Outages | none | none | none | planned |
| N8 / D1 | Wi-Fi and rogue access point | full | full | full | full |
| N9 | Port security | none | none | planned | none |
| N10 | Implants | none | slight | full | slight |
| N11 | Patch panel | none | none | planned | none |
| N12 | Host and resource rows | slight | slight | planned | slight |
| N13 | Discovery | full | full | full | full |
| N14 | Findings | full | full | full | full |
| N15 | Technique cards | full | full | full | full |
| N16 | Console | slight | slight | slight | slight |
| H7 | Explore a machine | slight | none | planned | planned |
| H8 | Honest prompts | slight | slight | slight | slight |
| H9 | "?" notes | slight | slight | slight | slight |
| H10 | Machine kinds | ? | ? | ? | ? |
| H11 | Step up from a session | ? | ? | ? | ? |
| D3 | Keylogger and take-back | full | full | full | full |

## People, phishing, Mythos, quests

| Id | Feature | L | I | S | R |
|---|---|---|---|---|---|
| T2 | Use what you know | full | planned | planned | planned |
| T3 | Phone calls | planned | ? | planned | ? |
| O1 | OSINT browser | full | full | slight | slight |
| A11 | Feeds | full | planned | none | slight |
| O2 | Parts that hide | planned | none | none | none |
| S1–S3 | Phishing, fitted to the person | planned | planned | none | none |
| S4 | Attachment takeover | none | none | none | none |
| S6 | Attach to email | planned | planned | none | none |
| M6 | Mythos at machines | full | full | full | full |
| M8 | Mythos at people | planned | none | none | none |
| M9 | Mythos hints | planned | none | none | none |
| M10 | Mythos clues are hearsay | planned | none | none | none |
| F1–F3 | Quests, rewards, drops | full | full | full | full |
| F4 | Token file on a PC | full | none | none | none |
| F5 | Favours | planned | planned | planned | planned |
| T5 | Influence | planned | planned | planned | planned |
| T6 | Drawing people away | planned | planned | planned | planned |
| C1 | NPCs blocking | planned | none | none | none |
| T4 | People reading email | ? | ? | none | none |
| W1 | Outdoor areas load ahead | none | none | none | planned |

Per mission, T6 records: who can be asked and how, where they go (one door from their desk's room), what they say if they can't come, who locks and who leaves it open, what the food is, where it's found, which two it tempts and who it doesn't, and what each desk gives.

T3, M10 and M11 aren't on main, so no mission uses them yet. M11 has no row: it follows M10.

Lodge: A18, A20, A21, N4, N6 and H7 are true once #1427, #1428 and #1444 land. A19, A22, S1–S3 and M8 are planned for after the 4 January release; A22 only if it adds a choice and not just a step.

## Why "none" (deliberate)

- **A10 work resources**: guests on holiday and a ship's crew have no shared drive or printer to lose; also the costliest to write.
- **A10b USB policy**: nobody carries or plugs in a stick, so a refusal would have nothing to refuse.
- **A11 feeds (S)**: it already has one OSINT surface; a feed would repeat the same posts.
- **A12 gated doors (I, S, R)**: guest doors or open doors; tailgating would repeat a master key.
- **A13 disguises**: the player is an invited guest everywhere.
- **A15 keyring (S, R)**: technique cards and the capture log already carry earned sign-ins.
- **A18b own way up (R)**: no staff-only machine there.
- **A18, A19, A21 (I, S)**: the lodge teaches cracking and the collect; those machines hold nothing an admin session would add.
- **A22 multi-factor (I, S, R)**: would need a code device with no art yet; a push would add waiting, not a choice.
- **A24 write side (I, S, R)**: rows written with a copied card show under the card owner's name and could read as evidence against them. Open question.
- **A25 second step**: on a box the player already has the key for, it adds a wait and no decision.
- **N7 outages (I, S)**: tide events already cut the power there.
- **N9, N11 (I, R)**: one patch panel in the game is enough, and the ship is where one belongs.
- **N10 keystroke stick**: the drop box, Wi-Fi and access point already give footholds.
- **N1 (I)**, **N3 (L, I)**, **A5 (S, R)**, **A20 (I)**: no place for it in that setting; revisit when the mission's quests are settled.
- **S1–S3 and S6 phishing, T4 reading email (S, R)**: nobody there can be emailed yet.
- **W1 loading ahead (L, I, S)**: no outdoor areas there joined by doorways or gaps.
- **S4 attachments (L)**: the guests read mail on their phones, so there is no guest computer to take over.
- **S4 attachments (I, S, R)**, **M9 hints (I, S, R)**: for later; the feature hasn't landed.
- **M8 Mythos at people, M10 hearsay (I, S, R)**: M8 waits until the rule that Mythos's clues are hearsay (M10) is on main; M10 only applies with M8.
- **F4 token file (I, S, R)**: tokens come as a quest's reward there.
- **O2 parts that hide (I, S, R)**: hasn't landed, and nothing there needs it yet.
- **C1 blocking (I, S, R)**: held until the owner has tried it.
