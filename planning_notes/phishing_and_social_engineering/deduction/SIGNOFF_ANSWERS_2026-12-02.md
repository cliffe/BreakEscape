# Deduction board sign-off: the user's answers (2026-12-02)

Answers given on the sign-off page (`SIGNOFF_PAGE.html`, https://claude.ai/artifact/UnjR854EUjcK1qkGSuGa8k),
recorded verbatim below. Part 2 lists the plan changes the orchestrator reads from them (S1 to S20); a
reading marked *(interpretation)* is the orchestrator's and the user can overrule it.

## Part 1: the answers as given

### Gameplay
- Profiles stated in the brief: **Adjust** — Yes, usually, although a mission could state up front how many are guilty
- The case board and public counts: Approve
- Marked clues: Approve — The rules for a mission may state that some types of clue are always guilty -- for example, a rule could be sigil=match, or forum handle+codex, or strange tattoo+location
- Evidence from everywhere: Approve — More likely to be triggered by viewing what's behind a lock rather than the act of unlocking
- Pushing a witness: Approve
- Favours: Approve — Maybe also give a reward to the player -- to create incentive for them to push this
- The one-of-a-kind item: Approve
- Evidence destroyed: Approve
- The nudge: Approve
- Making calls: Approve
- Stakes, told up front: Approve — Current thinking is that Eldrich Hacker could involve wrong calls resulting in Summoning Cthulhu with different stats or triggering the hostile (new) half of the game. Not decided the details yet, but the deduction system should be able to feed into this.
- The debrief: Approve
- Two voices: **Rethink** — Stick to Murder Mystery / Eldrich Hacker identify cultists / new SAFETYNET game identify ENTROPY agents -- maybe something in between

### Architecture
- Clues are ordinary intel facts: Approve
- One evaluator, everywhere: no answer — The server should maintain the secret of who the agents/solutions are, and any consequences are server-gated
- Scenario-level triggers: Approve — Yes, although usually clue would be a subsequent item or intel, rather than the act of unlocking itself
- New ink tags and actions: Approve
- The deduction runtime: Approve
- Validator lints DL1 to DL23: Approve
- Simulator and tests: Approve
- Build plan: Phase 10: Approve

### Test cases
- B · Night shift: **Rethink**
- A · Open evening: Approve
- C · Safe house: Approve
- D · Night train: Approve

### Case patterns
- Who posted it, The cult's DMs, Badge trail, Prints on the chalice, Shredded minutes, Restore the backup,
  Follow the money, Report it properly, Pull the plug, Prep before you ask, Case timeline: Approve
- Three tries: **Adjust** — Wrong guesses shouldn't normally burn evidence (a sufficent strength password already prevents guessing), but accusing someone would

### Minigame engine work
- Phase 10 additions: board launch routes and authoring checks: Approve
- Phase 10b: nine small minigame fixes: **Adjust** — As a concept these are fine, but maybe over-complicating things, so maybe out of scope at first? Add to the ideas backlog under deduction features.
- Backlog: seven hooks not needed now: Approve

### Test case changes
- A · add an OSINT forum post; B · swap the printout for a forensic tab; C · key the badge clue on card id;
  D · add the guard's log: Approve

### First real missions
- First Eldritch Hacker deduction mission: Approve — Rename "Tesseract Institute". Make it a [X] Cult of Cthulhu and/or Society [X]. Use all the needs systems and physical pen testing devices, and social engineering social media, to give players a flexible approach to drawing NPCs away from PCs, etc, to get at the evidence.
- First Incident Simulations deduction case: **Rethink** — Let's stick with the Eldrich Hacker scenarios for now

### Ideas
- [x] Press a wary witness
- [ ] Unreliable witnesses — Add to ideas backlog
- [ ] Random setup for replay — Add to ideas backlog

### Questions
- Which real mission should use this first?: An Eldritch Hacker lodge mission
- Default stakes for Eldritch Hacker missions: Costly — Any incorrect call Hastens the arrival and stakes of the end game (maybe combat encounter with Cthulhu etc)
- Suspects per case: Varies by mission
- Should the nudge be on by default?: Let each mission choose
- When should building start?: Now (wave 0 alongside the SE work) — The SE work has landed, and we have lots of new game mechanics which will enable this to playout in an emergent gameplay loop with players being creative with game mechanics
- When should the Phase 10b minigame fixes be built? (`q_10b`): All of them before the first real mission — Create showcase scenarios that demonstrates and tests all the new features
- Follow the money: until each payment can grant its own clue (E10), what should a trace do? (`q_money`): no answer — I'm not sure it's needed, but if you think it will be a compelling feature, use your judgement
- Who posted it: should a forum handle ever be shared by an innocent? (`q_handle`): Yes, sometimes, so one match is never proof
- Should every deduction case have a case timeline (command board)? (`q_timeline`): Only where the story has one (a guard's log, a SOC lead)
- Pull the plug: may a device verdict ever be the only way to close a case? (`q_seal`): Yes, if it's warned and named

### Overall
- Architecture: Approve
- Gameplay: Approve
- Notes: The server knows the solution, not the client (best effort). Main gameplay loop should be that the player knows there are clues to uncover about each NPC, and these can be obtained by accessing the NPCs phone, PC, social media, phishing them, and through investigations in the game through dialog with other NPCs, with the NPCs in question, and through gameplay game space items, like the notes found in the NPCs briefcase, server logs, etc.

  How we account for untrustworthy evidence, like an NPC that lies: Maybe we just don't trigger/grant the clue where the NPC is untrustworthy (in either direction) -- so that the player knows when they have a "truth"/clue, and the rest is narrative/gameplay-noise.

Not answered (still open): the ops-log door log against Q11, suspect headshots on the board, "Go back" on
the final-call confirm, and whether Eldritch Hacker counts as inside the campaign for `creditsTheme`.

## Part 2: plan changes read from the answers

- **S1 Stated guilty count (optional).** A mission may state how many suspects are guilty. Add an optional
  `guiltyCount` to the case and the evaluator (count elimination with it, in JS and the Ruby port, with
  conformance cases); DL10 then checks that brief phrasing agrees with `guiltyCount` and still warns when
  a brief states a number with no `guiltyCount`.
- **S2 Marked-clue rules.** Profiles must be able to say "this combination is always guilty" (sigil match;
  forum handle + codex; strange tattoo + location). Confirm the rule language covers it and add a worked
  example. With S16, a single forum handle is never proof on its own.
- **S3 Clues from what a lock hides.** Authoring rule and fixtures: the clue is normally granted by the
  item, document or screen behind a lock (a pickup, reading it), not by the unlock event. Triggers on
  unlock events stay possible but are not the pattern the docs teach.
- **S4 Favour rewards.** A favour may also reward the player (an item, intel, influence, an unlocked route)
  so there is a reason to take the risk: an optional reward action list that runs on completion whatever
  the suspect's guilt. Keep `onBackfire` for a guilty suspect.
- **S5 Stakes feed the end game.** Outcome counts and per-outcome state must be readable by other systems
  (Eldritch Hacker: a wrong call hastens and strengthens the end game, e.g. a summoning with different
  stats, or triggers the hostile half of the game). Expose them as server-backed globals that gates,
  encounters and ink can read. Eldritch Hacker's default rigidity is `costly`.
- **S6 Framings, not two voices.** Drop the Incident Simulations corporate voice. The framings are:
  murder-mystery style, Eldritch Hacker (identify cultists) and the new SAFETYNET game (identify ENTROPY
  agents), possibly something in between. Verdict nouns and labels come from the mission; reconsider
  whether a `voice` key is needed at all.
- **S7 The server holds the solution (AP-1 approved and widened).** Best effort, the client never learns
  who is guilty before the case says so: the server strips `solution` and any fact data that would give
  the truth away, grades verdicts, and gates every consequence (stakes actions, solved task, end-game
  globals). The board, nudge and debrief work from held clues plus public counts; grading and stakes go
  through the server. This is the largest change: it needs a design for the endpoint(s), what the client
  may compute locally, what the server stores, reload and offline behaviour, and how it fits D4 and the
  opt-in contract (§4.10).
- **S8 Replace fixture B.** Incident Simulations is out for now. B becomes a no-combat case in one of the
  S6 framings (*(interpretation)*: a SAFETYNET "identify the ENTROPY agents" case), keeping what B covered
  that no other fixture does (`disableAttacks`, the no-combat routes, `completion` scoring, the forensic
  tab change).
- **S9 Three tries (P12).** A wrong guess at a code, password or lock does not burn evidence; a wrong
  accusation can.
- **S10 Phase 10b.** Out of the Phase 10 core, listed in `docs/IDEAS_BACKLOG.md` under deduction features,
  and built (all of it) before the first real mission, together with showcase scenarios that demonstrate
  and test every new feature.
- **S11 Backlog.** Unreliable witnesses and seeded random setup go to `docs/IDEAS_BACKLOG.md` under
  deduction features.
- **S12 Truth only.** Untrustworthy evidence: an NPC who lies (either way) never grants a clue. Only true
  facts are clues; everything else is narrative noise. An authoring rule, and a lint where it can be
  checked.
- **S13 First real mission.** An Eldritch Hacker lodge mission; the Incident Simulations case is dropped
  for now. Rename the Tesseract Institute to a Cthulhu cult and/or society (placeholder until the
  universe-bible pass). Draw on the needs systems, physical pen-testing devices and social-media social
  engineering so players can draw NPCs away from their PCs and reach the evidence in their own way.
- **S14 Nudge.** Each mission chooses. *(interpretation)*: `nudge` becomes a required field with no
  engine default, and the validator errors when it is missing.
- **S15 Build now.** Wave 0 starts now.
- **S16 Shared handles.** A forum handle is sometimes shared by an innocent, so one match is never proof.
- **S17 Timelines.** A case timeline only where the story has one (a guard's log, a SOC lead).
- **S18 Device-only close.** A device verdict may be the only way to close a case, if it is warned and
  names the suspect.
- **S19 Follow the money.** The user left this to judgement: keep it only if it earns its place.
- **S20 The main loop**, for §1: the player knows each NPC has clues to uncover, and gets them by getting
  into the NPC's phone, PC and social media, by phishing them, by talking to other NPCs and to the NPC
  themselves, and from things in the game space (notes in a briefcase, server logs).
