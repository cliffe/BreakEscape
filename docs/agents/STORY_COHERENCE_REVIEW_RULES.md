# Story coherence review: rules for each mission

Status: living draft, started 4 Dec 2026 from the m02 Ransomed Trust rework. Each rule names the m02 finding it came from. When m02 is done, turn this into a skill (working name `mission-story-review`) so m03 onwards get the same review.

What this review adds to the existing skills: `npc-dialog-review` judges conversations one at a time and `mission-puzzle-chains` judges lock structure. This review reads **one full playthrough in order**, as the player meets it, and asks whether it is a good story and a fun game.

## Process

1. **Capture a playthrough transcript.** A Haiku recorder plays the mission start to credits on the keyless server and writes every line and on-screen text, in order, to `tmp/handover/<mission>_dialogue/<mission>_playthrough_transcript.md`. That includes choice menus with every option shown, notes, terminals, toasts, objectives, barks, phone messages and a one-line door log saying how each door opened. Split the run into parts of about 80 tool calls (m02 needed three). Brief the recorder to pipe output straight to the file. Helper scripts from the m02 run: `drive.sh`, `rec.sh`, `readobj.sh`, `toast.sh`. Move them into `tools/playtest/` when this becomes a skill.
2. **Read the transcript room by room**, keeping notes per part (`coherence_notes_partN.md`). After each interaction, write down what the player now knows, what they believe they should do next, and why.
3. **Score against the rules below.** Every finding quotes the transcript line.
4. **Plan, then rewrite.** The plan covers story structure and puzzle changes as well as line edits, and it goes to the owner for decisions before any ink changes. Then run `npc-dialog-review` on the new lines, run every route, and capture a fresh transcript to confirm the fix.

## Rules

### Story

- **S1. Each interaction tells the next part of the story.** After every conversation, document or device, the player has a new fact, lead or lever, or sees things get worse. Flag any interaction that leaves the player where they were. *(m02: the three patients and two night staff give mood and nothing else.)*
- **S2. One clear next step.** At every point the player can say what they are trying to do and why. When two sources give different first steps, that is a finding. *(m02: HaX's first objective is "reach the crisis lead" (Kim), but Bernie hands over the IT key and sends you to Gary.)*
- **S3. Directions arrive before they are needed.** Routing advice that comes after the player has already done the thing is a finding. *(m02: Kim says where the override keys are after the player has used one, and says "So my route is Gary" after the player has walked past the IT door.)*
- **S4. Every NPC has a purpose the player can see, or a quick, signposted exit.** If a room's conversations are optional, someone says so ("Ward Three's on your way, don't hold the nurses up"). Otherwise the room gets a clear story or gameplay reason. *(m02: after five ward conversations the playtester didn't know what the point was.)*
- **S5. Key items are flagged as key items.** The player should know why a prize matters when they find it. *(m02: the offline escrow keys, the way to recover without paying, sit in a ward store described as "emergency kit". The player has them in the first ten minutes without knowing it.)*
- **S6. Promise only what the map delivers.** A premise stated up front has to be true where the player stands. Better still, state it at the moment it applies (a door's `lockedHint`), not in the briefing. *(m02: "every badge reader is dead" is told eight times, and the player meets one card reader, which works.)*
- **S7. One clock, consistent.** Times, durations, countdowns, dates and place names agree across the briefing, NPCs, documents and screens. *(m02: lockdown at 02:47 and Bernie's scene at 04:10 give about 1.5 hours, but Doyle says "we're four in" and the ransom timer reads 11:59. "Cardiac ward" and "Ward 3" both appear.)*
- **S8. Each fact is told once, in the best place.** Count the tellings of the main facts (patient numbers, the vote, the premise). More than two spoken tellings is a finding. *(m02: the forty-seven patients and twelve hours appear in the briefing, the ops board, Kim's speech and Kim's desk report.)*
- **S9. Stakes are felt and escalate.** Something visibly gets worse as time passes or as the player makes choices, and the player sees it happen.

### Agency and the antagonists

- **A1. Choices change what happens.** Count real decisions (outcome or access changes) against cosmetic ones. Each act needs at least one real decision.
- **A2. The antagonists act against the player during play, not only at set points.** Insiders and remote attackers should erode cover, move evidence, turn NPCs or change locks, so that access has to be earned and the player can feel the opposition. *(m02: Reeves burns the cover, and one click on "Ring Bernie" resolves it. Ghost talks but never acts against the player.)*
- **A3. Deductions are not handed over.** The answer to a mystery comes from combining sources the player finds, not from one helpful NPC. *(m02: in the first conversation Val gives a stranger her whole notebook on Reeves, then names him without evidence.)*
- **A4. Pressure has more than one exit, and each has a cost.** A confrontation (cover burned, guard suspicious) should offer talking, proof, bluffing, sneaking or force. Each route should cost something different.

### Puzzles and the player's role

- **P1. Ask of every lock: what is the player doing, why do they have to do it, and is it fun?** If the player's cover gives them permission, a lock they open with a handed-over key or code is a chore, not a puzzle. Locks should sit where permission runs out: places the cover can't explain, people who won't help, things the antagonist has hidden or changed. *(m02: every lock in parts 1 and 2 was handed over by a friendly NPC, and the one lock the player picks is one the owner asks them to pick.)*
- **P2. A clue is told once, and the player has to work for it.** A PIN given by an NPC and also printed on a plaque and on a list is not a puzzle. *(m02: the storage safe PIN appears three times.)*
- **P3. Breaking a rule in front of someone costs something.** If picking a lock or using a device would blow cover, make being seen possible and give it a consequence (office life sight lines, security windows).
- **P4. Feature fit, not feature quota.** Use an engine feature where it suits the story and the place. Don't push every feature into every mission. See "Feature menu" below.

### Dialogue (with npc-dialog-review)

- **D1. No riddle-speak (P14).** No teasers, quotable buttons or metaphors standing in for instructions. *(m02 HaX: "That's the easy half, and it's the half everyone plans for", "it's a confession if anyone sees you do it".)*
- **D2. Register fits the person and the moment.** Urgency, briskness, casual or formal. A night nurse in a crisis doesn't speak in epigrams.
- **D3. Short or deep, the player's choice.** The essential information comes in the first few lines and an exit is always available. Depth sits in the hub.
- **D4. Answers match their questions.** *(m02 Ernesto: "How do the wards reach you?" gets "Best seat in the house for waiting".)*
- **D5. No stage directions in spoken text.** `*unhurried*` gets read aloud by TTS. Use `#delivery:`.
- **D6. Repeated or looping choices.** A choice that stays on the menu after it's taken and changes nothing is a finding. *(m02 Ms Chen: "Thank you for watching the others" taken three times.)*

## Feature menu (use where it fits)

Break Escape now has many systems beyond keys, PINs and VMs. When a lock is a chore (P1), check whether one of these fits the story and the place better. Don't add one just to use it.

- **Access control and identity:** NPC credentials, door ACLs, card copying, gated doors, disguises and wearables, declared grants, credential keyring, MFA, helpdesk reset (`docs/ACCESS_AND_NETWORKS.md` §2 feature index, A1 to A24).
- **Networking:** network reach, sign-in PCs, sessions, PC policies, workstation lock, USB policy, hash records and the cracker (same doc).
- **Physical security and covert ops devices:** lockpicking, RFID cloning, the PIN cracker, planted devices, hiding spots (`docs/LOCK_SCENARIO_GUIDE.md`, `docs/LOCK_KEY_QUICK_START.md`, A17 in the access doc).
- **Office life:** needs, routines, chatter, security windows, sight lines, player levers (`mission-office-life` skill; the m02 treatment is the reference).
- **Social engineering:** pretexting, tailgating, phishing artefacts, social media feeds (A11), the lab_social_engineering patterns.
- **Deduction board, timed conversations, ending choices:** existing m02/m07 patterns.

Full digest, with player verbs, fit, maturity and demo scenarios: `docs/agents/FEATURE_MENU_DIGEST.md` (Haiku reader, 4 Dec; refresh it when features land). Before recommending a feature, confirm it exists in the engine and look at a scenario that uses it.

## Findings log

| Mission | Date | Transcript | Notes | Rules added |
|---|---|---|---|---|
| m02 | 2026-12-04 | `tmp/handover/m02_dialogue/m02_playthrough_transcript.md` | `coherence_notes_part1.md`, `coherence_notes_part2.md` | S1 to S9, A1 to A4, P1 to P4, D1 to D6 |
