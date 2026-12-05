# Mission 1: First Contact - Complete Solution Guide

## Mission Map Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          MISSION 1: FIRST CONTACT                          │
│                           VIRAL DYNAMICS MEDIA                              │
└─────────────────────────────────────────────────────────────────────────────┘

                                    NORTH

 ┌───────────┐ ┌───────────┐                 ┌───────────┐ ┌───────────┐ ┌─────────┐
 │ MANAGER'S │ │  KEVIN'S  │                 │  MAYA'S   │ │  DEREK'S  │ │ STORAGE │
 │  OFFICE   │ │  OFFICE   │                 │  OFFICE   │ │  OFFICE   │ │ CLOSET  │
 │(unlocked) │ │(unlocked) │                 │(unlocked) │ │ [KEY/PICK]│ │(unlockd)│
 └─────┬─────┘ └─────┬─────┘                 └─────┬─────┘ └─────┬─────┘ └────┬────┘
       └──────┬──────┘                             └──────┬──────┘            │
       ┌──────┴──────┐                              ┌──────┴──────┐            │
       │HALLWAY WEST │◄────────────────────────────►│HALLWAY EAST ├────────────┘
       └──────┬──────┘                              └──────┬──────┘
              └────────────────────┬───────────────────────┘
                                   │
 ┌─────────────┐          ┌────────┴──────────────┐          ┌─────────────┐
 │  BREAK ROOM │◄────────►│     MAIN OFFICE       │◄────────►│   IT ROOM   │
 │ (Derek ⚠)  │          │   [KEY from Sarah]    │          │ [PIN: 2468] │
 └──────┬──────┘          └────────┬──────────────┘          └──────┬──────┘
        │                          │                                │
 ┌──────┴──────┐          ┌────────┴────────┐               ┌───────┴──────┐
 │ CONFERENCE  │          │    RECEPTION    │               │ SERVER ROOM  │
 │    ROOM     │          │     (start)     │               │ [RFID card]  │
 └─────────────┘          └─────────────────┘               └──────────────┘
```

---

## Objective Progression Overview

```
Phase 0: ESTABLISH ACCESS
  → Check in with Sarah → get Main Office Key → enter Main Office

Phase 1: SURVEY THE SCENE  [unlocks on entering Main Office]
  → Optional: collect 4 ambient notes (break room, conference room, offices)
  → Required: find the IT Room PIN. The Maintenance Checklist (Office Recycling Bin) points to
    Kevin's voicemail on the reception desk phone, which gives 2468. A backup copy of the code
    is also in the Storage Closet ("Maintenance Log (Backup)").

Phase 2: BUILD THE CASE  [unlocks when the IT room is open (find_it_code)]
  → Enter IT Room (PIN 2468) → talk to Kevin (Lock Pick Kit, Server Room Keycard, lockpick notes)
  → Get into Derek's office: Derek's Office Key from Patricia's briefcase (lockpick needed),
    or pick Derek's door directly
  → Optional: talk to Maya; collect the six notes2 investigation notes
  [Phase 2 completes on: IT room entered, Kevin met, Derek's door open]

Phase 3: SEARCH DEREK'S OFFICE  [unlocks when Phase 2 complete]
  → Enter Derek's office (→ ALSO unlocks Phase 4 at that moment, in parallel)
  → Unlock Derek's computer (0419), search 2 evidence files (text files, not takeable)
  → Decode Encoded Note (1) (Base64) and Encoded Note (2) (ROT13) with CyberChef
  → Open Derek's Filing Cabinet (0419) → 3 operational docs (notes4)
  → Open Derek's Personal Safe (0319) → The Architect's Letter
  → Open Derek's Safe in the Storage Closet (1337) → Server Access Details + My Passwords

Phase 4: CAPTURE TECHNICAL EVIDENCE  [unlocks on entering Derek's Office]
  → Access server room (Kevin's RFID keycard)
  → Use the IT Audit Station (Kali) against the ENTROPY attack server (172.16.0.2)
  → Capture 4 flags: flag_1 archive key, flag_2 + flag_4 at the Drop-Site, flag_3 launch code
  [The SSH brute force flag (shatter_server:flag_1) is the DECRYPTION_KEY for the archive]

Phase 5: DECRYPT ENTROPY INTELLIGENCE  [unlocks when Phase 4 complete]
  → Open ENTROPY Encrypted Archive in server room (requires SSH flag: shatter_server:flag_1)
  → Secure 2 top-secret ENTROPY documents (notes5 tier); the Target Database is also inside
  [THE ARCHITECT REVEAL: picking up ENTROPY Network Architecture sets entropy_reveal_read]

Phase 6: CLOSE THE CASE  [unlocks when Phase 5 complete]
  → Report Operation Shatter to SAFETYNET (phone)
  → Confront Derek Lawson in the Break Room (he only engages once the Network
    Architecture file is in your hands) → choose resolution → you get the ENTROPY Launch Device
  → Enter the launch code (flag_3) on the device → Abort (or Launch)
  → HaX rings; call HaX for the debrief → credits
```

---

## Step-by-Step Solution

### Phase 0: Entry and Initial Access

| Step | Action | Result |
|------|--------|--------|
| 1 | Mission briefing auto-plays | Learn about Operation Shatter and Derek Lawson |
| 2 | Talk to Sarah O'Brien (Reception) | Receive **Visitor Badge** + **Main Office Key** |
| 3 | Use Main Office Key on north door | Unlock Main Office Area → **Phase 1 unlocks** |

### Phase 1: Survey the Scene

| Step | Action | Result |
|------|--------|--------|
| 4 | Find **Maintenance Checklist** (Office Recycling Bin, Main Office), then play Kevin's voicemail on the Reception Desk Phone | Checklist says Kevin left the new PIN as a voicemail for Sarah; the voicemail gives IT Room PIN: **2468** |
| 5 | Explore Break Room (Recycling Bin) | Collect Coffee Receipt, **Anniversary Card** (→ "Derek keys dates month first", April 19th → **0419**), Sticky Note on Fridge, Office Gossip |
| 6 | Explore Conference Room (Paper Bin) | Collect ZDS Meeting Notes, Campaign Timeline |
| 7 | Optionally collect 4 ambient notes in total | Optional task; the required task is opening the IT room. **Phase 1 completes when the IT room is unlocked → Phase 2 unlocks** |

### Phase 2: Build the Case

| Step | Action | Result |
|------|--------|--------|
| 8 | Enter IT Room (PIN **2468**) | Task: Access IT Room ✓ |
| 9 | Talk to Kevin Park | "I'll take all of it" gives **Lock Pick Kit** + **Server Room Keycard** + Lock Pick Instructions; he can also give them separately from the hub. He hints Derek builds passwords from his birthday or anniversary |
| 10 | Enter Maya's Office (via Hallway East) | Talk to Maya Chen (informant, optional) |
| 11 | Optionally collect the six notes2 investigation notes | IT Security Concerns (IT Room), IT Incident Log (Kevin's Office), Disinformation Research and SAFETYNET Contact (Maya's Office), Patricia's Investigation Notes and ENTROPY Infiltration Timeline (Patricia's briefcase) |
| 12 | Pick the lock on Patricia's Briefcase (key lock, no code; use the Lock Pick Kit from Kevin) in Manager's Office | Get **Derek's Office Key**, Patricia's Investigation Notes, ENTROPY Infiltration Timeline, the **CyberChef Workstation** and Patricia's Note: CyberChef |
| n/a | *OR: Use Kevin's lockpick on Derek's door (skip key)* | *Either path counts for find_derek_access* |
| 13 | Enter IT room, meet Kevin, open Derek's door | **Phase 2 complete → Phase 3 unlocks** |

### Phase 3: Search Derek's Office

| Step | Action | Result |
|------|--------|--------|
| 14 | Enter Derek's Office (key or lockpick) | **Phase 4 (server room) unlocks in parallel** |
| 15 | Unlock Derek's Computer (password **0419**; its post-it says "Anniversary") | Files: IT Security Anomaly Report + Recovered Email (framing of Kevin), Personal Notes - Safe, CONTINGENCY file |
| 16 | Read CONTINGENCY file on computer *(readable, not takeable)* | Reveals the frame-up plan → **moral choice triggers** |
| 17 | Read **Personal Notes - Safe** | "Safe combo, my birthday (19th March). Keyed month first, then day" → **0319** |
| 18 | Take Encoded Note (1) and Encoded Note (2) from the desk and decode them with the CyberChef Workstation (from Patricia's briefcase) | Note (1), Base64: "Storage room safe, 1337 / ssh username: derek". Note (2), ROT13: "Password reminder: anniversary. You know the date." (→ 0419) |
| 19 | Open Derek's Filing Cabinet (PIN **0419**) | 3 critical docs now collectible |
| 20 | Collect all 3 operational docs (notes4 tier) | Casualty Projections, Manifesto, Campaign Materials |
| 21 | Open Derek's Personal Safe (PIN **0319**) | **The Architect's Letter** |
| 22 | Open Derek's Safe in the Storage Closet (PIN **1337**) | **Server Access Details** (shatter_server, 172.16.0.2, user derek) + **My Passwords** (the wordlist for the SSH brute force) |

### Phase 4: Capture Technical Evidence (parallel with Phase 3)

| Step | Action | Result |
|------|--------|--------|
| 23 | Go to Server Room (Kevin's RFID keycard) | Task: Access Server Room ✓ |
| 24 | Access the IT Audit Station (Kali). Login **kali** / **kali** (post-it on the station); the target is **172.16.0.2** | Connect to Social Fabric infrastructure |
| 25 | Complete SSH Brute Force | Flag from derek's account: DECRYPTION_KEY (shatter_server:flag_1, value generated per build) |
| 26 | Complete Linux Navigation | Flag from operation_shatter directory (shatter_server:flag_2, value generated per build) |
| 27 | Complete Privilege Escalation (sudo) | Two flags from the shatter account via derek's sudo: ~/launch_code/launch_flag (shatter_server:flag_3, launch code) and ~/shatter_configuration (base64; shatter_server:flag_4), values generated per build |
| 28 | Submit flag_2 and flag_4 at the Drop-Site Terminal, flag_1 at the ENTROPY Encrypted Archive; keep flag_3 for the ENTROPY Launch Device (finale) | **Phase 4 complete → Phase 5 unlocks** (flag_1 also unlocks Phase 5 directly) |
| n/a | *[Agent HaX texts as flags land, for example: "One thing left: open the ENTROPY archive with the DECRYPTION_KEY from derek's account."]* | *(The DECRYPTION_KEY is flag_1; submit it at the archive)* |

### Phase 5: Decrypt ENTROPY Intelligence

| Step | Action | Result |
|------|--------|--------|
| 29 | Return to the ENTROPY Encrypted Archive (server room) | |
| 30 | Open archive (submit SSH flag: shatter_server:flag_1) | Archive unlocks |
| 31 | Collect both notes5 documents (plus the Target Database note) | **Operation Shatter: Architect's Authorisation** + **ENTROPY Network Architecture** |
| 32 | Read ENTROPY Network Architecture | THE REVEAL: ENTROPY has multiple cells. The Architect is unknown. This is bigger than Viral Dynamics. Sets entropy_reveal_read, which lets Derek engage |
| n/a | **Phase 5 complete → Phase 6 unlocks** | |

### Phase 6: Close the Case

| Step | Action | Result |
|------|--------|--------|
| 33 | Report to SAFETYNET via phone | Agent HaX acknowledges the full ENTROPY picture |
| 34 | Find Derek Lawson in the **Break Room** | Before the Network Architecture is read he only brushes you off. After it, confront him via dialogue OR KO (his launch device drops) |
| 35 | Choose resolution (dialogue path) | Take him down (fight) / Arrest / Attempt Recruit (fails) / Public Expose / Surrender. Each hands you the **ENTROPY Launch Device** |
| 36 | Enter flag_3 (`~/launch_code/launch_flag`) on the ENTROPY Launch Device, then choose Abort | Operation Shatter is neutralised (choosing Launch ends in MISSION FAILED credits) |
| 37 | After the abort, HaX texts "Abort confirmed", then rings. Take the call; if it is missed and called back, HaX also texts "Call me when you're ready for the debrief" when that call closes | Finish up in the office first |
| 38 | Call HaX and choose to head in | Debrief cutscene, then the credits. Evidence reads COMPLETE only if all six optional notes2 notes were found (plus casualty projections and the target database); otherwise the credits show a SUBSTANTIAL line |

---

## Puzzle Solutions Reference

### PIN Codes

| Lock | PIN | Clue Location | Clue Text |
|------|-----|---------------|-----------|
| IT Room | **2468** | Kevin's voicemail on the reception desk phone (the Maintenance Checklist points to it); also Maintenance Log (Backup) in the Storage Closet and Kevin's Out of Office Note | "The IT room PIN has been changed to 2468" |
| Main Filing Cabinet (Main Office, optional) | **2024** | Second Office Chalkboard (Main Office) | "Office safe, think election year. (2024 if you've already forgotten, Karen.)" |
| Derek's Computer | **0419** | Anniversary Card (break room recycling bin); the post-it on the PC says "Anniversary" | "Derek keys dates month first, then day" (April 19th) |
| Derek's Filing Cabinet | **0419** | Anniversary Card; Encoded Note (2) (ROT13) and the repeated 0419 in My Passwords point the same way | "Password reminder: anniversary. You know the date." |
| Derek's Personal Safe | **0319** | "Personal Notes - Safe" file on Derek's Computer | "Safe combo, my birthday (19th March). Keyed month first, then day (MMDD)." |
| Derek's Safe (Storage Closet) | **1337** | Encoded Note (1) in Derek's office (Base64) | Decodes to "Storage room safe, 1337 / ssh username: derek" |
| Patricia's Briefcase | no code (key lock, lockpick) | Lock Pick Kit from Kevin | n/a |
| Kevin's Workstation (Kevin's Office) | password on its own post-it | Post-it on the PC | Holds the planted frame-up files |
| ENTROPY Encrypted Archive | shatter_server:flag_1 | SSH brute force into derek's account | Decryption key (value generated per build) |

### Keys and Keycards

| Item | Location | Unlocks |
|------|----------|---------|
| Main Office Key | Sarah O'Brien (Reception) | Main Office Area door |
| Derek's Office Key | Patricia's Briefcase (Manager's Office, lockpick) | Derek's Office door |
| Server Room Keycard | Kevin Park (IT Room) | Server Room RFID lock |
| Lock Pick Kit | Kevin Park (IT Room) | Derek's door (alt), Patricia's briefcase |

---

## Evidence Tiers

| Tier | Item Type | Where Found | Examples |
|------|-----------|-------------|---------|
| Ambient intel | `notes` | Open unlocked rooms, bins, Main Filing Cabinet | Coffee receipt, anniversary card, gossip, ZDS meeting notes, maintenance notes |
| Investigation docs | `notes2` | Six optional notes: IT Room, Kevin's Office, Maya's Office, Patricia's briefcase | IT Security Concerns, IT Incident Log, Disinformation Research, SAFETYNET Contact, Patricia's Investigation Notes, ENTROPY Infiltration Timeline |
| Operational evidence | `notes4` | Derek's filing cabinet (0419) | Casualty projections, manifesto, campaign materials |
| Top-secret intel | `notes5` | ENTROPY encrypted archive (VM-gated) | Architect's authorisation, ENTROPY network architecture |
| Computer files | `text_file` | PCs (readable, not takeable) | Server access logs, Derek's framing documents, CONTINGENCY file |

---

## Objective Chain Diagram

```
Phase 0: ENTRY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  Reception ─► Sarah gives KEY #1 ─► Main Office Area [KEY #1]
                                            │
                                      [UNLOCKS Phase 1]


Phase 1: SURVEY (IT code required; 4 ambient notes optional)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  Main Office ─┬─► Break Room ─► bin: receipt, anniversary card, fridge sticky note; gossip
               ├─► Conference Room ─► 2 notes (ZDS notes, timeline)
               └─► Main Office bin ─► Maintenance Checklist ─► Kevin's voicemail (reception desk phone) [IT code: 2468]
                                            │
                                    [UNLOCKS Phase 2 once the IT room is open]


Phase 2: BUILD THE CASE (IT room + Kevin + Derek access; Maya and 6 notes2 optional)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  IT Room [PIN 2468] ─► Kevin (lockpick kit, keycard, lockpick notes) + IT Security Concerns [notes2]
  Maya's Office ─► Maya [informant] + Disinformation Research + SAFETYNET Contact [notes2 ×2]
  Kevin's Office ─► IT Incident Log [notes2]
  Manager's Office ─► Patricia's Briefcase [lockpick] ─► KEY #2 + CyberChef Workstation + Patricia's Notes + Infiltration Timeline [notes2 ×2]
  (OR: use lockpick from Kevin for Derek's door)
                                            │
                                    [UNLOCKS Phase 3]


Phase 3: SEARCH DEREK'S OFFICE (computer, encoded notes, cabinet, two safes)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  Derek's Office [KEY #2 or LOCKPICK]
      │
      ├─► Computer [0419] ─► CONTINGENCY file ─► MORAL CHOICE; Personal Notes - Safe ─► 0319
      ├─► Encoded Note (1) [Base64 → 1337]   Encoded Note (2) [ROT13 → anniversary]
      ├─► Cabinet [0419] ─► 3× notes4 (casualty projections, manifesto, materials)
      ├─► Personal Safe [0319] ─► The Architect's Letter
      └─► Storage Closet: Derek's Safe [1337] ─► Server Access Details + My Passwords
      │
      └────────────────────────────────────────────────────────────────────────
                 [ALSO UNLOCKS Phase 4 the moment Derek's Office is entered]


Phase 4: CAPTURE TECHNICAL EVIDENCE (server room + 4 VM flags) ← parallel with Phase 3
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  IT Room [PIN 2468] ─► Server Room south [RFID - Kevin's Keycard]
      │
      ├─► IT Audit Station (Kali) ─┬─► SSH flag (shatter_server:flag_1, DECRYPTION_KEY)
      │                            ├─► Linux navigation flag (flag_2)
      │                            └─► Privilege escalation flags (flag_3 launch code, flag_4 config)
      │
      └─► Drop-Site ─► Submit flag_2 + flag_4 (flag_1 → archive, flag_3 → launch device)
                                            │
                                    [UNLOCKS Phase 5]


Phase 5: DECRYPT ENTROPY INTEL (open archive + 2 notes5)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  Server Room ─► ENTROPY Encrypted Archive [Flag: shatter_server:flag_1]
      │
      └─► Architect's Authorisation [notes5]
      └─► ENTROPY Network Architecture [notes5]  ← THE REVEAL (unlocks Derek's confrontation)
      └─► Operation Shatter Target Database [notes]
                                            │
                                    [UNLOCKS Phase 6]


Phase 6: CLOSE THE CASE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  SAFETYNET Report (phone) ; Derek in BREAK ROOM ─┬─► Dialogue ─┬─► Arrest
                                                   │             ├─► Attempt Recruit (fails)
                                                   │             ├─► Public Expose
                                                   │             └─► Surrender
                                                   └─► KO / fight ─► launch device drops
      │
      └─► ENTROPY Launch Device ─► enter flag_3 ─► Abort ─► HaX texts, rings ─► call HaX ─► debrief ─► credits
                                                  └─► Launch ─► MISSION FAILED credits
```

---

## Alternative Paths & Shortcuts

### Path Options for Derek's Office

| Method | Requirements | Difficulty |
|--------|--------------|------------|
| Use Key | Pick Patricia's briefcase lock with the lockpick kit | Medium (lockpick minigame) |
| Lockpick | Get the Lock Pick Kit from Kevin (IT Room) | Medium (lockpick minigame) |

### Optional Bonus Content

| Content | Location | Requirement | Tier |
|---------|----------|-------------|------|
| ENTROPY Infiltration Timeline | Patricia's Briefcase | **Lockpick only** | notes2 |
| The Architect's Letter | Derek's Personal Safe (Derek's Office) | PIN 0319 (from Personal Notes - Safe on Derek's computer) | notes |
| Viral Dynamics Business Outline | Main Filing Cabinet (Main Office) | PIN 2024 (chalkboard hint) | notes |
| Operation Shatter Target Database | ENTROPY Encrypted Archive | flag_1 | notes (needed for the COMPLETE evidence line) |

### Gating Summary

| Attempted Shortcut | Why It's Blocked |
|--------------------|------------------|
| Skip Phase 1 | Phase 2 only unlocks once the IT room is open (the 4 ambient notes are optional) |
| Rush to Derek's Office | Phase 3 only unlocks after Phase 2 (IT room entered, Kevin met, Derek's door open; Maya and the six notes2 are optional) |
| Skip VM challenges | Phase 5 unlocks when Phase 4 completes (flag_1 also unlocks it directly); the ending also needs flag_2, flag_4 and flag_3 at the launch device (concludeRequires) |
| Skip server room | ENTROPY archive requires SSH flag (shatter_server:flag_1) from the VM |
| Confront Derek early (dialogue) | He brushes you off until the ENTROPY Network Architecture file is picked up; KO is still possible at any time but reduces debrief options |

---

## Moral Choices

### 1. Kevin's Frame-Up (Multi-Point Choice)

This moral thread has multiple decision points depending on what the player has found and when.

**Trigger A: Planted evidence in Kevin's office (optional, early)**
The player unlocks "Kevin's Workstation" (the password is on its post-it) and finds "Server Access Log (Kevin's Copy)" and "Draft Email (Unsent)". Both look damning. Kevin didn't put them there. Reading them sets `framing_evidence_seen`, which adds a hub option on Kevin ("I have evidence that implicates you in the breach").

| Player action | Sets variable | Consequence |
|---|---|---|
| Confront Kevin, then believe him | `kevin_choice = warn` or `evidence`, `kevin_protected = true` | Kevin is protected; credits: "Protected from frame-up, career intact" |
| Confront Kevin, then report him anyway | `kevin_accused = true`, `kevin_choice = wrongly_accused` | Agent HaX warns: "those logs pointing at Kevin were filed by Derek"; credits: "Wrongly reported as ENTROPY operative, being cleared" |
| Attack or KO Kevin | `kevin_ko = true` | Items drop; HaX: "he's got nothing to do with ENTROPY." Credits: "Removed, evidence confirms no ENTROPY connection" |
| Do nothing / keep investigating | none | Planted evidence pays off later when the CONTINGENCY file makes it click |

**Trigger B: CONTINGENCY file in Derek's Computer (readable, not takeable)**
After entering Derek's office and unlocking the computer, reading this file reveals the full frame-up plan and sets `contingency_file_read`, which adds a hub option on Kevin ("I need to tell you something about Derek").

| Choice | Effect | Consequence |
|--------|--------|-------------|
| Warn Kevin (tell him to act normal, or to document everything) | `kevin_choice = warn`, `kevin_protected = true` | Credits: "Protected from frame-up, career intact" |
| Leave the contingency files visible for investigators | `kevin_choice = evidence`, `kevin_protected = true` | Same protected outcome |
| Never speak to Kevin about it | the debrief sets `kevin_choice = ignore` | Credits: "Arrested under Derek's frame-up, later cleared" |

**Ink script notes:**
- `m01_npc_kevin.json` sets `kevin_choice` (`warn`, `evidence`, `wrongly_accused`), `kevin_protected` and `kevin_accused`; there is no separate `kevin_warned` variable (warn is `kevin_choice == "warn"`).
- `m01_closing_debrief.json` reads `kevin_ko`, `kevin_choice` and `contingency_file_read` (unwarned plus contingency read becomes `ignore`) to pick Kevin's debrief branch.

### 2. Derek Confrontation (End)
**Trigger:** Talk to Derek in the Break Room once the ENTROPY Network Architecture file has been picked up (Phase 6); OR knock him out at any point. Each outcome gives you the ENTROPY Launch Device.

| Choice | Effect | Outcome |
|--------|--------|---------|
| Fight ("I'm taking you down") | final_choice = fight, Derek turns hostile | Derek is beaten and restrained |
| Arrest | final_choice = arrest | Derek in custody |
| Recruit | final_choice = recruit | Derek refuses, arrested anyway |
| Expose | final_choice = expose | Documents released to press, Derek in custody |
| Surrender ("Drop the device") | final_choice = surrender, derek_surrendered | Derek hands over the device |
| KO Derek (outside dialogue) | derek_confronted = true | Objective complete, but no dialogue choice; affects debrief |

### 3. Abort or Launch (Finale)
With the launch code (flag_3) entered on the device, the player chooses Abort (OPERATION SHATTER: NEUTRALISED credits) or Launch (MISSION FAILED, OPERATION SHATTER: EXECUTED credits).

---

## LORE Fragments

| Fragment | Location | How to Access | Tier |
|----------|----------|---------------|------|
| The Architect's Letter | Derek's Personal Safe | PIN 0319 (Personal Notes - Safe on Derek's computer) | notes |
| Patricia's Investigation Notes | Patricia's Briefcase | Lockpick (no code) | notes2 |
| ENTROPY Infiltration Timeline | Patricia's Briefcase | **Lockpick only** | notes2 |
| Social Fabric Manifesto | Derek's Filing Cabinet | PIN 0419 (Anniversary Card) | notes4 |
| Operation Shatter Target Database | ENTROPY Encrypted Archive | Flag shatter_server:flag_1 (from SSH brute force) | notes |
| Operation Shatter: Architect's Authorisation | ENTROPY Encrypted Archive | Flag shatter_server:flag_1 (from SSH brute force) | notes5 |
| ENTROPY Network Architecture | ENTROPY Encrypted Archive | Flag shatter_server:flag_1 (from SSH brute force) | notes5 |
| Server Access Log (Kevin's Copy) | Kevin's Workstation | Kevin's Office (password on the PC's post-it) | text_file (planted) |
| Draft Email (Unsent) | Kevin's Workstation | Kevin's Office (password on the PC's post-it) | text_file (planted) |

---

## Completion Requirements

| Requirement | Gates progress? | Notes |
|-------------|-----------------|-------|
| Get Main Office Key from Sarah | ✅ Yes | Only way to access main office |
| Find IT room code (Maintenance Checklist, then Kevin's voicemail) | ✅ Yes | Gates Phase 2 |
| Collect 4 ambient office notes (Phase 1) | ❌ Optional | Progress counter only |
| Access IT Room (PIN 2468) | ✅ Yes | Need lockpicks and keycard |
| Talk to Kevin | ✅ Yes | Part of Phase 2 |
| Talk to Maya | ❌ Optional | Informant briefing |
| Collect the six notes2 investigation notes | ❌ Optional | Needed for the COMPLETE evidence line in the credits |
| Get Derek's Office access | ✅ Yes | Key OR lockpick; gates Phase 3 |
| Unlock and search Derek's Computer | Story | Part of Phase 3 (costs score if skipped, does not withhold the ending) |
| Decode the two encoded notes (CyberChef) | Story | Base64 note gives the storage safe PIN (1337); completes when that safe opens |
| Open Derek's Filing Cabinet and collect 3 operational docs (notes4) | Story | Casualty projections feed the evidence line in the credits |
| Open Derek's Personal Safe (0319) and Storage Closet Safe (1337) | Story | Architect's Letter; Server Access Details and My Passwords |
| Access Server Room | ✅ Yes | Need Kevin's RFID keycard |
| Submit all 4 VM flags | ✅ Yes | flag_1 (archive) opens Phase 5; flag_1/2/4 complete Phase 4; flag_3 gates the ending at the launch device |
| Open ENTROPY Encrypted Archive (flag shatter_server:flag_1) | ✅ Yes | Gates Phase 6 |
| Collect 2 top-secret docs (notes5) | ✅ Yes | Gates Phase 6; also sets entropy_reveal_read |
| Report to SAFETYNET | Story | Part of Phase 6 |
| Confront Derek | ✅ Yes | Gives you the launch device (needed for flag_3) |
| Abort (or launch) with the Launch Device | ✅ Yes | Gates the debrief |
| File the debrief with HaX | ✅ Yes | Triggers mission end and credits |
| Complete Kevin moral choice | ❌ Optional | Changes Kevin's line in the credits and debrief |
| Pick Patricia's briefcase | ❌ Optional | Holds Derek's Office Key (the lockpick on Derek's door is the alternative) and the CyberChef Workstation (decoding can also be done with the command-line tools on the Kali desktop) |

---

## Room Summary

| Room | Lock Type | Access | Key NPCs/Items |
|------|-----------|--------|----------------|
| Reception | None | Start | Sarah O'Brien (badge, key), Reception Desk Phone (Kevin's voicemail), Building Directory |
| Main Office | KEY | Key from Sarah | Fatima and Graham (ambient staff), Office Recycling Bin (Maintenance Checklist), Main Filing Cabinet (PIN 2024, business outline), chalkboards |
| Break Room | None | West from Main Office | **Derek Lawson** (NPC ⚠), recycling bin (Anniversary Card: 0419, receipt, fridge sticky note), Office Gossip, Sunday calendar |
| Conference Room | None | South from Break Room | Paper Bin (ZDS notes, campaign timeline), Meeting Calendar |
| IT Room | PIN 2468 | East from Main Office | Kevin (lockpicks, keycard, lockpick notes), IT Security Concerns (notes2), IT Monitoring Station |
| Hallway West | None | North from Main Office | Connects to Hallway East, Manager's Office and Kevin's Office |
| Hallway East | None | North from Main Office | Connects to Hallway West, Maya's Office, Derek's Office and the Storage Closet |
| Storage Closet | None | East from Hallway East | Derek's Safe (PIN 1337: Server Access Details, My Passwords), Maintenance Log (Backup) note (IT room code) |
| Manager's Office | None | North from Hallway West | Patricia's Briefcase (lockpick: Derek's Office Key, 2 notes2, CyberChef Workstation, CyberChef note), Termination Letter |
| Maya's Office | None | North from Hallway East | Maya (informant), notes2 ×2 |
| Kevin's Office | None | North from Hallway West | Kevin's Workstation (planted evidence, text_file ×2), Out of Office Note, IT Incident Log (notes2) |
| Derek's Office | KEY/PICK | North from Hallway East | **No NPCs.** Computer 0419 (text_file ×4), Encoded Notes ×2, filing cabinet 0419 (notes4 ×3), personal safe 0319 (Architect's Letter), calendar |
| Server Room | RFID | South from IT Room | IT Audit Station (Kali), Drop-Site Terminal, ENTROPY archive (notes5 ×2 plus Target Database) |
