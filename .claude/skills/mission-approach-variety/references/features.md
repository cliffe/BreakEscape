# Engine features for Eldritch Hacker missions

The owner, 1 Jan 2027: "Make sure all the game engine features we build for access controls, networking, etc, are all used to their full capacity in the game", and "Make sure all these feature design decisions (once final) are being documented in our new skill, so that we can make sure we are using all the features in every EH scenario".

Every feature a deduction mission can use, with the rules the owner has settled. Stage 1 reads this; `coverage.md` says which mission uses what.

**Full capacity means depth, not clutter.** Each mission teaches two or three features properly, and fun comes first. Every feature is another way to a clue, never the only way. No lockouts. Clue deal, tide events, scoring and database stay as they are.

**A new feature isn't finished until it has an entry here.** The builder adds it in the same pull request, with its status.

## How to read an entry

- **Does**: what the player gets to do.
- **Use / skip**: what it's good for in a mission, and when to leave it out.
- **Rules**: decisions in force, each with its date. Later dates win.
- **Set**: the setting names, or the doc section that has them. `ACCESS` is `docs/ACCESS_AND_NETWORKS.md`; `README` is `README_scenario_design.md`.
- **Status**: **on main**; **built, landing** (pull request or branch); **being planned**; **not settled: don't use yet**; **dropped**.

A setting that is only on a branch says so. Check `scripts/scenario-schema.json` before using any name: branches change before they land.

## Rules that hold for every feature

| Rule | Date |
|---|---|
| A wrong attack, password, message or guess never closes an approach, ends it or uses up limited tries. Every approach stays open in all four missions. | 31 Dec |
| Each technique works on most people or machines, not all: a minimum, not a maximum. Roughly all but one, not a hard rule. | 1 Jan |
| Which approaches work belongs to the person and is the same in every game. Nothing differs with guilt. | 1 Jan |
| Simulation only: made-up people, machines, products, addresses and ids. No working exploit code, no real product flaws, no real company named, no text that works as a ready-to-send lure outside the game. No real language model in the game. | 1 Jan |
| On screen, "vulnerability" (never "weak spot"). When a person speaks, "weakness". | 31 Dec, 1 Jan |
| "Compromised", not "got in". | 1 Jan |
| Each device type is either a quest's reward, or starts with the investigator roles, or both. | 31 Dec |

---

## 1. People and talk

### T1 Talking, and asking about anyone
- **Does**: ask a person about themselves, or about anyone else.
- **Use / skip**: always. It fills gaps when a tool fails on someone. Alone it never settles a suspect.
- **Rules**: social engineering lets the player ask about any character, which fills gaps (1 Jan). With influence on (T5), each new question spends it.
- **Set**: `social.deduction` (`topicClues`, `witnesses`); README, deduction cases.
- **Status**: on main.

### T2 "Use what you know" in talk
- **Does**: something found online or in public about a person opens a new thing to say to them.
- **Use / skip**: a mission with feeds or OSINT pages. Works on most people, not all: someone sees through it, says so, and still talks afterwards. Everything it points to can be found another way.
- **Rules**: approved as a new approach category (1 Jan 13:24). Never points at guilt, closes nothing (1 Jan).
- **Set**: no engine setting. Ink choices shown on the global a noted post sets (`social.osint` blocks, `showIf`). See PR #1440.
- **Status**: lodge built and being tested (EH1); Innsmouth on main (#1440); ship and R'lyeh to follow.

### T3 Phone calls to suspects
- **Does**: ring somebody in the building from the phone and talk them round in a short chat that uses what the player found online. The person is seen stopping, answering and hanging up. Text messages to the same person work the same way. Teaches that a caller who knows a few public facts sounds like they belong.
- **Use / skip**: suits the Con Artist. Give each person who can be called a spot where the player sees them and they can't see the player. Somebody who is knocked out or gone gives no answer.
- **Rules**: approved with all its features (1 Jan, evening). Quick, human, not a long conversation. A call never reveals more than a chat with that person would. It gives notes and codes, not facts that count for the case. A failed call never closes anything. Who falls for it is fixed and says nothing about guilt. Any role can call (1 Jan). The player can't ring somebody who can see them.
- **Set**: a phone contact with `inRoom` (the room NPC's id) and `call: { "knot": ... }`, placed in a room's `npcs` (a top-level one never loads); `when` on the call entry. Research-gated lines are a pair of `+` choices on the fact's global, the locked one tagged `#needs:` and `#needs_reason:`. Replies in the contact's `home` knot work as messages. README, "Calling people in the building"; example `test_phone_suspect` (on the branch). In the call knot use `+`, never `*`, so that ringing back offers everything again. One contact per person, each with its own `call` entry.
- **Status**: built, landing (#1474), not on main yet.

### T4 People reading email
- **Does**: a person in the building is seen reading what the player sends them, whether it's a phishing email or an ordinary one to a mail contact. Their phone gives a muffled buzz, they read for a few seconds, at their own computer if they are near it and otherwise on their phone, and any reply arrives as they finish. Teaches that an email lands with a real person at a particular moment.
- **Use / skip**: phishing targets and mail contacts who are in the building. Leave `inRoom` out for someone who is elsewhere, and on a contact whose slow reply is part of the story. Someone knocked out, gone, hostile, hidden or in a room not yet loaded isn't seen, and the reply keeps its usual time.
- **Rules**: plan beside T3; replies never slower than today (1 Jan 17:02). They read on their phone or their PC; a muffled buzz, unlike the player's own phone, can bring a faster reply; they use the phone pose to read and answer (1 Jan, evening). The buzz, the read and the timing are the same whether or not the email works. Only what the player sends is read.
- **Set**: `inRoom` (a person NPC id) on a phish target, or on a `social.mailClient.contacts[]` entry (opt-in; a contact with `targetId` takes the target's link); `readOn: "phone"` for someone who never signs in at a computer. `emailReplyDelay` must be over 5 seconds for a read to show. README, phishing, "Seen reading it"; example `test_mail_read`.
- **Status**: built, landing, not on main yet. Phish targets: #1455. Ordinary mail contacts: branch `se1/mail-contacts`, no pull request yet.

### T5 Influence
- **Does**: each suspect has a small number the player can see. Asking them for a clue spends it: more for a clue about themselves than about somebody else. It goes up once for finding something out about them, once for a good moment in talk and for their favour; it goes down for a lapse, being caught and a false accusation.
- **Use / skip**: deduction missions with topic clues. It replaces the limit on answers, the tide cost for asking and the need for an opener.
- **Rules**: getting a clue by asking needs and spends influence (owner, 2 Jan). Nothing repeats, so there is nothing to grind. One moment, one lapse and one catch count per person. Every way of raising it stays open, and nothing differs with guilt. Every role can finish without raising it; nobody finishes by talking alone. It is separate from the feelings bar, shown as Mood, which spending never touches.
- **Set**: `social.deduction.topicClues.influence`. The numbers are defaults the owner may change, in one table: README, "Quests, favours and influence".
- **Status**: being built (2 Jan), not on main.

### T6 Drawing people away from their desks
- **Does**: gets somebody out of a room so the player can use what they leave behind. Ask them to come somewhere (a phone call, or a word face to face), or put food down somewhere else.
- **Use / skip**: use on staff first, one or two people per mission, at least one careful and one careless. Skip for anybody the story holds in place in some games and not in others.
- **Asking**: needs a reason that fits that person, found beforehand. Sure, aimed at one person, 60 to 90 seconds plus the walk, and a spoken warning before they return. **Email as the way of asking is not approved**: ask before building it.
- **Food**: needs no research. Draws whoever is hungry and has seen it or been told. About 20 seconds plus the walk, no warning, one slice each. One cake can draw two at once.
- **Payoffs**: careless people leave the screen open, so the player just sits down. Careful people lock it or sign out, so the player fits a keylogger and has the password once they return. Both are main routes of equal worth. Away from a PC the gain is smaller: an empty room, a drawer, an unwatched door.
- **Teaches**: an open screen beats any password, locking it is what stops you, and a locked screen doesn't help if somebody has been at the keyboard.
- **Rules**:
  1. Somebody comes only when the reason fits them, or when they're hungry and know the food is there.
  2. One screen habit and one appetite per person, the same in every game, each shown beforehand by something from their own life.
  3. Staff first. Suspects only in pairs with opposite habits.
  4. Never a sign of guilt: same habit, same refusal and same busy line in every game.
  5. Nothing closes. A miss says what didn't fit and can be tried again at once. Food that draws nobody can be moved. Food is never the only way to anything.
  6. Every careful person with a PC has the keylogger route, and its password opens something worth having.
  7. Food stays shorter and less sure than asking, and keeps no return warning, so both stay worth using.
  8. The ask names a place, never what is on the PC. The clue never names the approach.
  9. A reload returns everybody to their desk and keeps what the player took. No trip waits to start later.
  10. No decoys. Trips never overlap a tide event or block a doorway.
  11. Pick a place one door from the room their desk is in: people can't walk further through rooms nobody has opened yet. List the room in `needsKnownRooms`. Plan this when choosing the reason, because the reason names the place.
  12. Nobody stays put in silence. If they can't come, they say so by the route the player used, in one fixed line for that person whatever the cause ("Sorry, I can't get away just now."). A call they can't answer says "No answer." Each also has a fixed line for turning back ("I've had to turn back.") and for being asked face to face while already out ("I'm already on that."), the same in every deal. Somebody knocked out on the way says nothing. Food trips keep the "heading back" warning too.
- **Set**: food is in the engine (a fridge and dropped food; README, "Who takes the dropped food"). Asking has no settings yet.
- **Status**: food on main. Calls and a face-to-face word approved, not built (after the 4 January release). Email not approved.

---

## 2. Online research, phishing and mail

### O1 OSINT browser
- **Does**: read profiles, posts and company pages, and note facts.
- **Use / skip**: every mission with something online. An empty or private profile is a believable "no" for phishing.
- **Set**: `social.osint` (sites, pages, blocks, tools). README, OSINT.
- **Status**: on main.

### A11 Social media feeds
- **Does**: read a person's live feed on the phone or laptop.
- **Use / skip**: good where people post about their lives. Leave out where one OSINT surface already covers the same posts.
- **Set**: ACCESS A11; NPC `feed`.
- **Status**: on main.

### O2 Posts and pages that hide
- **Does**: a post, block, page or profile disappears once something has happened (for example, a person who notices they're being researched makes their profile private). Facts already noted and tasks already ticked stay. Replies to a hidden post go too, and it stays hidden after a reload. If a whole profile is hidden, replies to its posts can still show, so put `hideIf` on those posts as well. Teaches that what is online can be taken down, so note what matters when you see it.
- **Use / skip**: to show a person reacting. Never to close a route: their clues must have other routes, and the opening clue must never be hidden before the player has it.
- **Rules**: a disappearing post goes for the same stated reason in every game and leaves each person at least one post, so that it never hints at guilt (1 Jan).
- **Set**: `hideIf` (a global name, or a list that must all be true) on OSINT blocks, pages, profiles and single feed posts. Emails have no `hideIf`. README, OSINT.
- **Status**: built, landing (#1459), not on main yet.

### S1 Phishing by email
- **Does**: write an email that must convince this person; the rules engine judges it.
- **Use / skip**: most people. Some won't fall: nothing personal online, or they check the sender.
- **Rules**: many people have personal details online that let phishing land; not all (31 Dec, 1 Jan). Take ideas from the social engineering lab (1 Jan 13:22).
- **Set**: `social.phishTargets`, `social.mailClient`, `social.landingPages`, `social.templates`; carried laptop app kind `mail` (#1418). README, phishing.
- **Status**: on main. Use in each EH mission: approved work A3, Innsmouth first.

### S2 Phishing that fits the person
- **Does**: each person reacts to a miss in their own fixed way (ignores it, asks, rings to check, questions it, reports it), and a sign-in page built for one person doesn't work on somebody else.
- **Use / skip**: every mission with phishing. A reported email is the defence the lesson is about.
- **Rules**: a miss never closes phishing on that person (31 Dec). Anybody who is rushed or careful has at least one clue to it that the player can find before sending, such as a board post; without one, failing is the only way to learn it (1 Jan).
- **Set**: page for one person: #1433. Miss habits: `replies.onMiss` (`habit`, `line`, `setGlobal`) on a phish target (#1449). Busy or careful people: `urgency.rushed` or `urgency.gates`, never both on one person, with `urgency.clue`, a writer's note of where the player can find it out (the validator warns without one; #1468) (#1452). Example `test_se_reactions`.
- **Status**: miss habits on main (#1449); busy and careful people (#1452) and the note on where to find it out (#1468) landing, not on main yet.

### S3 A page that nearly works
- **Does**: a fake sign-in page that is close but not good enough: the person gets as far as the password box and backs out, with a reply that says so.
- **Use / skip**: tells the player they're close, so they improve the page instead of giving up.
- **Set**: `nearThreshold` on a phish target, under each page's `linkThreshold`, and `replies.missWeakPage`, the person's line for it. README, "nearThreshold".
- **Status**: on main (#1450).

### S4 Attachments that take over a computer
- **Does**: a phishing email with an attachment, judged good by the server, takes over that person's computer: it shows compromised on the network map and the player can open it.
- **Use / skip**: a person whose computer is on a network the player can see. Leave out where the computer holds nothing useful.
- **Rules**: owner said implement it (1 Jan 13:25). Decided by the server only.
- **Set**: `serverJudge: true` on the phish target, with `foothold.networkHost` and `foothold.account`; README N17.
- **Status**: on main (#1423). The live social engineering lab's version is approved work A1, later.

### S5 QR cards and copied pages
- **Does**: get a login through a card or a copied page.
- **Set**: `social.landingPages`, message kind `qr`.
- **Status**: on main.

### S6 Attach to email
- **Does**: after building a sign-in page, "Attach to email" opens the email with the page attached, and a line says to fill in any blanks and press Send. A half-written email to the same person is kept. The laptop's Mail icon shows how many emails are unread. Teaches that a fake page reaches its victim as part of a message written for them.
- **Use / skip**: nothing to set up. Every mission with sign-in pages and the mail client has it.
- **Rules**: an email open to somebody else is left alone; the line says who the page was made for and who to write to.
- **Set**: nothing extra (`social.landingPages`, `social.mailClient`).
- **Status**: built, landing (#1463), not on main yet.

---

## 3. Access and sign-in

Setting names are in ACCESS under each id. One line each; the ids match `coverage.md`.

| Id | Feature | What the player does | Status |
|---|---|---|---|
| A1 | Identities and credentials on NPCs | Learns or captures a person's login | on main |
| A2 | Door and object access lists | Finds who a door admits | on main |
| A3 | Card copying recorded on the server | Copies a card near its owner (`rfid_cloner`, NPC `cloneable`) | on main |
| A4 | Sign-in PCs and the account picker | Signs in as someone | on main |
| A5 | Account profiles | Sees that account's own files | on main |
| A6 | Sessions | Claims an owner's open screen, locks, logs out | on main |
| A7 | PC policies | Meets lock-out timers and attempt rules | on main |
| A8 | Workstation lock behaviour | Finds a screen left open, or locked | on main |
| A9 | Awareness presets and habits | Notices a habit (writes passwords down, leaves screen open) | on main |
| A10 | Work resources and workarounds | Sees people work round a broken resource | on main |
| A10b | USB policy | A PC refuses or takes a stick | on main |
| A12 | Gated doors | Tailgates behind someone | on main |
| A13 | Wearables and disguises | Passes a gate in costume | on main |
| A14 | Declared grants | Receives access someone hands over | on main |
| A15 | Credential keyring | Keeps and reuses found logins | on main |
| A16 | Capture proof | Sees what a device caught, in the capture log | on main |
| A17 | Item plants, hiding spots, holder items | Hides a device and keeps it out of the tray | on main |
| A18 | Privilege on a session | Acts as admin on a machine | on main |
| A19 | Cached accounts and the collect | Collects saved sign-ins from a PC | on main |
| A20 | Account kinds and account-only accounts | Uses an account with no PC of its own | on main |
| A21 | Hash records and the cracker | Cracks a saved sign-in with facts learnt | on main |
| A22 | Multi-factor sign-in | Meets a code or push step | on main |
| A23 | Helpdesk reset | Talks a desk into a reset | on main (see below) |
| A24 | Ops log | Reads who went where | on main |
| A25 | Second step on any lock | A lock that needs two things | on main |

### A23 Helpdesks (EH rules)
- **Does**: fill in a form or answer questions; the desk resets a password or moves the second step to the player's phone.
- **Use / skip**: a mission with staff and accounts worth resetting. Leave out where nobody would run a desk.
- **Rules**: no lockouts in EH. A desk may pause for a while after wrong answers (`maxTries`, `stopSeconds`), never close for good. `onFailGlobal` in an EH mission is a validator warning (#1459, not on main yet).
- **Set**: top-level `helpdesks`, item `helpdesk_form`, `creds.recovery`; ACCESS A23. How long a desk stops: #1370.
- **Status**: on main; the EH warning is landing.

### A18b Finding your own way up to admin
- **Does**: look round a machine you're on, spot a believable mistake, and become admin on it. At a staff desk, admin also copies one guest record: the player picks a person and a topic and gets one firm clue. Teaches that a small slip in how a machine is set up hands over control of it.
- **Use / skip**: not every machine (1 Jan 16:55). Admin opens what is stored on that one machine, never every suspect's account. A staff desk is one no suspect owns, can sign in to or is cached on.
- **Rules**: owner's idea (1 Jan 17:10): a staff-only machine, where admin opens staff records and the player takes one clue of their choice, through the same choice as suspect chat. The path to admin works like the path to a vulnerability, in both the friendly view and the console: find, test, pick the attack that fits, run (1 Jan, evening). Approved (1 Jan, evening): the player finds the mistake, then Mythos may test and attack; the copied record is firm; one record per staff machine and at most two such machines a mission; a cost only if the mission sets one; a destroyed clue stays lost.
- **Set**: on the sign-in PC's own service, `local: true`; on its weakness, `foundBy` (`sudo`, `cron`, `perms`, `config`) and `look`, with `grants.session.access: "admin"`. `system` (`linux` or `windows`) on a sign-in PC: once one PC has a planted mistake, set it on every sign-in PC, so it gives nothing away. Staff desks: `social.deduction.topicClues.staffRecords` (`pc`, `name`, `topics`, `doomSource`, `lines`). Examples `test_ops_local_step`, `test_staff_records` (on the branches).
- **Look round**: the friendly view lists things by kind (admin rules, timed jobs, programs run as admin, settings files), ordinary ones beside any mistake, the same ones the console shows. Nothing says which is which until the player presses **Test** on a line. A harmless one says what was seen and why it is fine, and costs nothing; a real one then appears as a vulnerability to attack. With a session as an ordinary user, Mythos can attack a mistake there only after the player has tested it. Write a planted job or program so that it looks like the ordinary ones beside it: an odd time or a folder of its own stands out.
- **Settings file**: Look round never finds a planted file with an admin password by itself. It names the file, on clean machines too, and the player presses **Read the file** (or types `cat` in the console). On a faulty machine that gives the admin sign-in, used at the PC in the ordinary way; on a clean one it says why the file is fine.
- **Check**: the friendly view and the console must both lead to the same mistake; play it once in each. Don't give two machines in a row the same way in.
- **Status**: built, landing (#1484 for the look round and the staff records; branch `hack1/step-up-run` for the Console and Mythos parts), not on main yet.

---

## 4. Networks and devices

### Network features
Setting names are in ACCESS under each id.

| Id | Feature | What the player does | Status |
|---|---|---|---|
| N1 | Network jack and drop box | Plugs a box into a wall port for a foothold (`rogueDevice`, `networkJack`) | on main |
| N2 | Remote sign-in | Signs in to a host from the network view | on main |
| N3 | Headless hosts | Reaches devices with no screen in the room | on main |
| N4 | File shares | Reads open shares, or protected ones with a login | on main |
| N5 | Unplugging ends sessions | Sees sessions close when the box comes out | on main |
| N6 | Pivot via networkLinks | Moves through one machine to another network | on main |
| N7 | Outages | Finds a network down for a while | on main |
| N8 | Wi-Fi join and rogue access point | Joins a network, or copies its name to catch logins | on main |
| N9 | Port security | A port refuses the box and says why | on main |
| N10 | Implants | A USB keystroke stick or a dropped stick gives a foothold | on main |
| N11 | Patch panel | Picks a port on a panel | on main |
| N12 | Resource and host rows | Reads host and share rows in the view | on main |
| N13 | Discovery, hosts and services | Sweeps and scans | on main |
| N14 | Findings: check and confirm | Checks a finding is real | on main |
| N15 | Technique cards | Uses a card that matches a vulnerability | on main |
| N16 | The console | Types real-shaped commands | on main |

### D1 Guest Wi-Fi and the rogue access point
- **Does**: join the guest Wi-Fi; hide a pocket access point that copies its name, and catch the logins of people who go online nearby.
- **Use / skip**: a place where people use their phones. A copied name alone reads no passwords: its sign-in page asks, and the person types the login in. Someone with no phone, or on mobile data, is a believable "no".
- **Rules**: owner said yes for the lodge if it fits (31 Dec). Moving it and trying again is always allowed; a bad hiding place costs nothing.
- **Set**: `networks.<id>.wifi` (`ssid`, `psk`), object `wifiAp`; item `type: "rogue_ap"` with `hideable`, object `wifiTwin`; ACCESS N8.
- **Status**: on main (#1352).

### D2 Drop box
- **Does**: plug a box into a wall port or patch port for a foothold on that network.
- **Set**: `rogueDevice`, `networkJack`, `panelPorts`; ACCESS N1, N11.
- **Status**: on main.

### D3 Keylogger, with take-back
- **Does**: fit it to a PC, wait for the owner to sign in, then read the catch; take it back and fit it elsewhere.
- **Use / skip**: PCs their owners use. A second sign-in step or a laptop that never leaves them is a believable "no".
- **Rules**: tap a PC to fit or take back (#1402). A fitted keylogger is never lost for good.
- **Set**: `requiresItem`, `consumesItem`, `takeBack` (true or `{ clearGlobal }`), `captureProof`; README keylogger.
- **Status**: on main.

### D4 Other carried devices
Lockpick (`lockpick`, lock `lockType: "key"`), fingerprint kit (`fingerprint_kit`, `lockType: "biometric"`, PIN pad `dustable`), PIN cracker (`pin-cracker`; use sparingly, owner rule), card copier (A3), Bluetooth scanner (`bluetooth_scanner`, `lockType: "bluetooth"`), USB sticks (`usbClass`, `grant_foothold`), code device (`code_device`). All on main. `references/approaches.md` says what makes each say no.

### D5 Who starts with which device
- **Rules**: each device type is a quest's reward and/or starts with the investigator roles (31 Dec). Not everyone starts with a lockpick (1 Jan). A role's starting tools must between them reach most suspects (skill rule 2).
- **Set**: `playerRoles[].items`, `startGlobals`; quest rewards in `social.deduction.quests`. `references/side-quests.md`.
- **Status**: on main.

---

## 5. The hacking console and attacks

### H1 Friendly view and console
- **Does**: a network map with the chosen machine's services and attacks beside it, and a console panel that shows the real commands behind each click. Or the full console.
- **Rules**: friendly view B, console C1 (31 Dec). Arranged like Armitage, with our own art, code, wording and name (31 Dec). The panel starts hidden and the choice is remembered. The console stays playable for the commands we have.
- **Set**: `networkView.defaultSkin`, `learnHint`; ACCESS N16.
- **Status**: on main.

### H2 Attacks that match the scan
- **Does**: a vulnerability offers only attacks that match the product or service found, usually one, at most three.
- **Rules**: matching is realism, not a giveaway. No decoys (31 Dec 23:25). Only attacks meant for machines are offered against machines (#1434).
- **Set**: host `weaknesses`, `technique_card`; ACCESS N14, N15.
- **Status**: on main.

### H3 Wrong attacks never close an approach
- **Does**: a failed attack says why in plain words and leaves everything open.
- **Rules**: no lockout, no limited tries (31 Dec). A false positive says so; a real finding that didn't fit says "This finding is real" and why, never naming the attack that works (#1416).
- **Status**: on main; the last wording is landing (#1435).

### H4 Made-up flaw ids
- **Does**: advisories show as `CVE-<current year>-9NNNNN`.
- **Rules**: owner, 31 Dec 23:15: a 9 before the five digits, never a real id. Missions write `CVE-0000-NNNNN`; one display function converts.
- **Set**: write `CVE-0000-NNNNN` in the mission; `realism/advisory.js` shows it.
- **Status**: on main.

### H5 Compromised, on the map
- **Does**: a compromised machine shows a red tint with blue lightning, as in Armitage.
- **Rules**: owner, 1 Jan 01:10 and 01:45.
- **Status**: on main.

### H6 Compromised, in the room
- **Does**: the same machine crackles with lightning on its sprite in the room.
- **Rules**: owner, 1 Jan ~15:10. Comes back after a reload or knockout; holds still with reduced motion.
- **Set**: nothing extra; uses the host's room object (`networkHost` for devices).
- **Status**: on main (#1432).

### H7 Explore a compromised machine, and pivot
- **Does**: list and read files on a taken machine, and move on through its networks.
- **Use / skip**: a machine with something worth reading, or a second network card. Any session on a network opens everything linked to it, so put a bridge host on its own network.
- **Set**: mission-written files on a host; `networkLinks`; demo `demo_ops_explore`.
- **Status**: on main (#1394, #1397).

### H8 Honest prompts
- **Does**: the console's prompts behave like the real thing, and the player's own box answers a few more everyday commands (`whoami`, `pwd`, `ps`, `ip`). Teaches how to read which machine and account you are typing at.
- **Use / skip**: nothing to set up. Every mission with the console has it.
- **Set**: nothing.
- **Status**: built, landing (#1453), not on main yet.

### H9 "?" notes on console output
- **Does**: one small "?" marks the line most worth explaining in the newest answer. Tap or click it for one plain sentence about what the line means; other lines with an explanation open the same way. Teaches how to read real-shaped tool output.
- **Use / skip**: nothing to set up. A mission can lean on it instead of having a person explain what a scan shows.
- **Rules**: a note explains the kind of line, never this machine or this finding, so it gives nothing away (1 Jan).
- **Set**: nothing.
- **Status**: built, landing (#1454 for the notes, #1465 for the "?"), not on main yet.

### H10 Machine kinds: till, storage box, door controller
- **Does**: a session on one shows that kind of machine's files, logs, programs and accounts. Teaches that shop tills, storage boxes and door panels are computers too, each with its own records.
- **Use / skip**: a shop or bar till, an office storage box, a door panel's controller. They are background to read; a clue still has to be placed by the mission.
- **Set**: `machineKind` (`till`, `nas`, `door_controller`, or another value in the schema's list) on a sign-in PC or a `hosts` entry. Left out, the console guesses from the machine. These three are Linux, so don't give them a Windows name or product. README, network view; example `test_ops_machines`.
- **Status**: built, landing (#1451 till; #1456 storage box and door controller), not on main yet.

### H11 Step up from a session you already hold
- **Does**: in the console, an attack that turns an ordinary session into an admin one reads as one run from inside that machine, against the session number, with no address or port. Teaches that getting on and getting in charge are separate steps.
- **Use / skip**: nothing to set up. It shows whenever a finding needs a session on its own machine. The friendly view works as before.
- **Rules**: the same session number, now with admin rights. A wrong session number is refused with the right one; nothing is closed off. Running the fitting attack again on a machine the player already runs says "Session 1 is already an admin session".
- **Set**: nothing. Example `test_ops_privilege`.
- **Status**: built, landing (branch `hack1/step-up-run`), not on main yet.

### Hail Mary
- **Rules**: replaced by Mythos in these missions (31 Dec). `networkView.hailMary` is reserved and does nothing.
- **Status**: dropped in EH missions. Don't propose it.

---

## 6. Mythos (Eldritch Hacker only)

A simulated AI assistant. Its lines are written in advance; no AI and no network is involved.

### M1 Switch and scope
- **Rules**: Eldritch Hacker only, plus `test_*` missions (1 Jan 14:50). Never in Licence to Hack, SIS, labs or Cyber Aware without the owner's yes. Key, tutorial step and hints follow the same switch.
- **Set**: `networkView.assistant` (`true`, or an object with `name`, `cry`, `tokens`, `topUps`, `tokensGlobal`).
- **Status**: on main.

### M2 Key M and the tutorial step
- **Does**: M arms and disarms Mythos, as the button does. The tutorial teaches it after fighting, for no tokens.
- **Rules**: owner, 1 Jan 14:45.
- **Status**: on main (#1431).

### M3 Token bar, starting tokens and roles
- **Does**: a blue token bar under the health bar.
- **Rules**: non-hacker roles have enough for a little more than two machines, the Hacker about four (1 Jan 01:25). Then (1 Jan 12:51): every role 3,200 for machines or people; the Hacker 6,400, machines only; the Con Artist 6,400, people only. One price list, no discounts. The other kind can still be done by hand. The Con Artist's people-only split needs at least four people Mythos can mail; otherwise 3,200 on either.
- **Set**: `tokens` (default 3,200), `tokensGlobal` with `playerRoles[].startGlobals`; `playerRoles[].assistantUses` (`machines`, `people`) is on branch `hack1/people`.
- **Status**: bar and tokens on main; the role split is built, landing (`hack1/people`).

### M4 Prices
- **Rules**: on a machine: looking it over 400, a run's first attack 800, each after 200; the price is shown before anything is spent (#1434). On a person: 100 for each post read (up to 8) and each message tried (up to 10); sending is free. A hint: 100, free when it has nothing useful to say or the player already holds the tool. Prices are fixed: realism streams leave them alone (1 Jan). A machine whose scan finds nothing listening costs nothing: Mythos says there is nothing for it to attack from here, and says it again free.
- **Status**: machine prices on main; people and hint prices landing with M8 and M9.

### M5 Top-ups
- **Does**: more tokens from a quest or a token file taken from a PC.
- **Rules**: more tokens is a fine quest reward; finding them as a file on a PC is a fine alternative (1 Jan 02:00). At most one quest and one find give tokens per mission (checker). Help says more can be found, never where.
- **Set**: `topUps: true`; an item's or a task's `addGlobal` on the `tokensGlobal`; `finds:` in the table.
- **Status**: on main.

### M6 Aimed at a machine
- **Does**: arm Mythos and tap a device in the room: the player calls out "Mythos!", a signal reaches the machine and the console runs the player's own matching attacks, charging tokens.
- **Use / skip**: machines on a network the player can reach. One that can't be reached says so and costs nothing.
- **Set**: room object `networkHost` (a `hosts` id or a sign-in PC's id), `interactable: true`.
- **Status**: on main.

### M7 No Mythos on a machine already taken
- **Rules**: the orchestrator's ruling, 1 Jan 09:53 (the owner hasn't been asked): once the player has a session on a machine, Mythos isn't offered there, even if admin is still to be won. The player finishes by hand. It replaces earlier notes that said otherwise. Stepping up to admin (A18b) is a separate goal: once the player has found the mistake, Mythos may help there (1 Jan, evening).
- **Status**: on main: with any session on a machine, Mythos isn't offered there. Stepping up with Mythos after the player finds the mistake is built and landing (branch `hack1/step-up-run`), not on main yet.

### M8 Aimed at a person
- **Does**: Mythos reads the person's public feed, then drafts and tests an email to them part by part. If the email would work, Mythos sends it, once, for free; pressing Stop leaves the draft to the player. It never attaches a sign-in page: where an email needs one, it says so and leaves it to the player. For somebody an email alone can't win (a page, or the server's own check, is needed) it writes no draft and charges for none: before any price it says it can only read about them, and it says so free once their posts are all read. Give that need to innocent people too, so it never marks the guilty. Where no email could win the person over, it makes at most three tries, then says what gave the emails away, and asking again is free; it doesn't stop early on somebody the player could still win by finding out more. Each part of the email says where its detail came from, and with nothing new to read it says so before asking to spend.
- **Use / skip**: people with a feed and an email address. Never says who is guilty. Refusals never test who can be caught.
- **Rules**: owner, 1 Jan 12:45 and 12:49, then the token split in M3.
- **Set**: `networkView.assistant.people: true`; feed in `social.osint` profile with `npc`; mail contact's `targetId`. For a Con Artist whose Mythos works on people only, the mission needs at least four people Mythos can email.
- **Status**: on main, switched off: no mission sets `people` yet. Stopping early, sources and the phone layout are built and landing (branch `hack1/mail-sources`). Example `test_hack_people`.

### M9 Hints on objects
- **Does**: arm Mythos and tap a locked door, box, pad or reader: one or two plain lines say what kind of lock it is and where to look for what opens it (for a lockpick, the room of the person whose quest gives one). Locks it can speak about get purple corner brackets, and the Notebook keeps one entry per lock. Teaches the player to identify a control before choosing how to get past it.
- **Use / skip**: on in every mission that sets `networkView.assistant`. Use `mythosHint: false` on a lock the player should work out alone.
- **Rules**: one layer only; must say more than the free "it's locked" (1 Jan 14:55). Costs 100 tokens, asked once with the balance shown; asking again about the same lock is free, and so is a lock the player can already open or one with nothing useful to add or where Mythos can't tell where the code is kept. Not all-knowing: each hint names a source the player could have checked; the person's room is the one exception. A person not yet met and a room not yet entered aren't named. No codes, passwords, keys, guilt or what a clue points to. Every role. Only key, PIN, password and badge locks get hints.
- **Set**: lock `mythosHint: false`; `networkView.assistant.hintGivers` (`giver`, `item`, `how`: favour (the engine's value for a quest), ask or copy, `roles`, `favour`, `opens`, `openedBy`, `closedBy`). In a mission with `playerRoles`, a hint names a person only through this list, unless they have been knocked out. README; example `test_mythos_hints`.
- **Status**: on main.

### M10 Clues from Mythos are hearsay
- **Does**: a clue Mythos gets directly, from a person's posts or from their mail, goes in the casebook as an unconfirmed Mythos note. From mail: once the player has a session on a machine, or has got into a mail account, Mythos can read its unread messages. Teaches that what an AI tells you needs checking at the source.
- **Use / skip**: comes with M8 in a case mission. Posts need a feed tied to a person; mail needs accounts the player can get into.
- **Rules**: owner, 1 Jan ~15:10: Mythos's first such clue is always right; later ones are wrong one time in five; all its other advice is always right. Asking a person or reading the original settles it. No second route is required for such clues (15:11). No scoring change approved. The server makes the pick and keeps it, so a reload never changes it. Posts and mail share one count.
- **Set**: no setting of its own: `networkView.assistant.people: true` and a case. Posts: `npc` on a `social.osint` profile. Mail: `accountIds` on mail devices, or `mythosReads` on a sign-in PC; reading costs 100 tokens a message, at most 8. Each message Mythos may read needs `unread: true`. Examples `test_mythos_hearsay`, `test_mythos_mail`.
- **Status**: on main, switched off: no mission sets `people` yet.

### M11 Early-catch reward for clues from Mythos
- **Rules**: clues that only came from Mythos don't count towards the early unmasking reward until the player confirms them another way (1 Jan, evening).
- **Set**: nothing.
- **Status**: on main, with M10.

---

## 7. Quests, favours and rewards

Full rules in `references/side-quests.md`.

### F1 Quests
- **Does**: each suspect has one main job, which could help the cult and which they have an honest reason for. Finishing it gives all their clues, then a thank-you or a short villain speech with the tide rising, dealt each game.
- **Rules**: every suspect has exactly one (owner, 2 Jan). Non-suspects may ask for something too (1 Jan 02:00). What's at stake can't be trivial (1 Jan). Refusing gets no ending, tool or clues from that quest.
- **Set**: `social.deduction.quests`, with `"kind": "quest"` where influence is on. README, "Quests, favours and influence".
- **Status**: quests on main; all-clues, the tags, the `global` step and the tide amounts being built (2 Jan).

### F2 Named rewards (quests)
- **Rules**: the player is told the reward before agreeing. It's an item the person holds and hands over (1 Jan 02:00). No reward is given by two people in one mission (1 Jan, lodge). Tokens or food are fine rewards.
- **Status**: on main.

### F3 Drops after a knockout
- **Does**: a person knocked out after an accusation drops everything they hold, the reward included.
- **Rules**: owner, 1 Jan 02:00. Search by tapping the body (#1271, #1275).
- **Status**: on main.

### F4 Token files on a PC
- **Does**: take a file of Mythos tokens from a PC once in.
- **Rules**: owner, 1 Jan 02:00. At most one per mission.
- **Set**: an item with `addGlobal` on the `tokensGlobal`; `finds:` in the table.
- **Status**: on main.

### F5 Favours
- **Does**: a small one-time help for two or three suspects. Raises their influence and gets a small gift. A keepsake to find is the typical one.
- **Use / skip**: missions with influence on. Never for a clue or anything tied to guilt.
- **Rules**: not every suspect has one; tagged in the data and given its own icon (owner, 2 Jan).
- **Set**: `social.deduction.favours`, `"kind": "favour"`. README, "Quests, favours and influence".
- **Status**: being built (2 Jan), not on main.

---

## 8. Fights

### C1 NPCs blocking
- **Does**: fighters cover up sometimes, and stay covered longer when punched, so mashing the attack is punished and timing pays.
- **Rules**: owner, 1 Jan ~15:20: part of their pattern the player works around. BE0: all missions including EH; a mission may tune or opt out; gentler than the first plan. **Hold until the owner has tried it in the combat arena.**
- **Set**: `combat.npcGuard` (`off`, `light`, `full`). Branch `be0/npc-guard-setup`.
- **Status**: built, held for the owner. Don't rely on it yet.

### C2 Fight styles, knockouts and bodies
- **Set**: NPC `fightStyle` (`brawler`, `guarded`, `slugger`, `cower`), `guardReactivity`, `guardBreakAt`, `recoveryMs`; README, combat.
- **Status**: on main.

---

## 9. What the player is shown

| Rule | Date |
|---|---|
| A result or failure always scrolls into view; Run is on screen when an attack is listed, at every size. | 31 Dec |
| Captured passwords show the same values everywhere, and never reach the log, history or a copied command. | 31 Dec |
| "Practice console. The tool names are real; machines, products and results are made up." shows in development and test only. | 31 Dec |
| A refusal says plainly what stopped it, in the words of the person or machine. | 1 Jan |
| Never mark the right answer. Easy may mark the fitting attack. | 1 Jan |
| Pixel UI: 2px borders or 9-slice, pixel fonts, no rounded corners; works by touch at 844x390. | standing |
| Clue-found popup, tide events and scoring: leave alone. | 1 Jan |

### V1 Clue confirmed popup
- **Does**: when something told is backed by what the player finds, the clue card says CLUE CONFIRMED (NOTE CONFIRMED for a Mythos note on a clue still only told). A clue already certain, met again at a second source, gets a small "Confirmed" popup. Teaches that a second source is what turns a claim into something to rely on.
- **Use / skip**: nothing to set beyond the clue popup. It pays off where a mission has hearsay a found clue backs up, or a clue with more than one route.
- **Rules**: each source says it once; reading the same thing or asking the same person again shows nothing. Hearsay proved wrong is struck as before, with no new notice. Nothing is said about clues the player doesn't hold. Points and scoring unchanged.
- **Set**: `social.deduction.cluePopup: true`; the "told" and "certain" cases need `casebook: "book"`. Example `test_clue_confirm`.
- **Status**: built; played live at desktop and phone size.

---

## 10. Outdoor areas

### W1 Outdoor areas load ahead
- **Does**: the next stretch of outdoor ground is finished before the player sees it. Through a plain doorway, a door with a leaf stays shut and then opens at once; a gap opens by itself when the area beyond is ready. Nothing new to learn: it stops ground, props and people popping into view.
- **Use / skip**: missions whose outdoor areas are joined by doorways or gaps (today only R'lyeh) (1 Jan). Skip it elsewhere. Check guards near each gap before switching it on.
- **Rules**: a gap with a guard or fighter beyond waits for the player's tap (1 Jan). Nothing behind a lock or a real door between rooms is loaded ahead. Through open joins with no door, people count as met and react to events one area earlier, so check met-person conditions. A gap that opens by itself sends no `door_opened`: key objectives to entering the room.
- **Set**: top-level `outdoorLoadAhead: true`; README, outdoor rooms; example `test_outdoor_load_ahead`.
- **Status**: built, landing, not on main yet. Open joins: #1457. Doorways and gaps: branch `be0/outdoor-doorways`, no pull request yet.

---

## Dropped or not to be built

Don't propose these again.

| Idea | Why | Date |
|---|---|---|
| Word getting round, so people are harder to trick for a while | "just adds delay to gameplay"; no variants either | 1 Jan 16:55 |
| Hail Mary button in EH missions | replaced by Mythos | 31 Dec |
| A technique that unlocks another technique | the owner hasn't answered; don't build | 1 Jan |
| "What they saw" | in the ideas backlog, not now | 1 Jan 16:55 |
| Mythos in other games (LtH, SIS, labs, Cyber Aware) | EH only without the owner's yes | 1 Jan 14:50 |

Not yet answered, so ask before building: email as the way of calling someone away from an open screen; Mythos doing the fake-page kind of phishing (approved work Q1, Q2).
