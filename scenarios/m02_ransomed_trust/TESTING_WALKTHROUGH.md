# Ransomed Trust — Testing Walkthrough

> Last updated: 2026-12-08. Rewritten on 2026-12-05 against `scenario.json.erb` and `ink/*.ink` at head `32e072ac16` (branch `feat/m02-story-rework`), reconciled against `dungeon_graph.md` (validator run at that head: 0 errors, 31 warnings, critical path 4 hops, 108 graph nodes). On 2026-12-06 the playtest 2 story rework was written in (field kit and Spare Network Port, ENTROPY Lockbox for flag 4, Emergency Comms Relay, console routes, Bay B death, Port 17 hidden until the strike), checked against the scenario and ink only. The dungeon graph was not regenerated for it, so graph node names in the reconciliation table may differ after the next validator run.
>
> On 2026-12-07/08 the m02 batch was written in, checked against `scenario.json.erb` and `ink/*.ink` only (validator: 0 errors, 42 warnings): the **Zero Day trail** (flag 2 now pays out Ghost's deployment log and the Zero Day invoice; new aim "Who Sold Ghost This Hospital"; the Emergency Comms Relay also needs flag 2), flag 4's place in Ghost's folder (root only, encoded), the **drawn curtain** at Bed 2, the **m03 carry-over** (`lore_zds_invoice_found`, `whitehat_survey_found`) and its debrief lines, the **Reeves ambush fallback** mapping, and **Hodan's bed-pack walk** onto the ward after the first Bay B death. The dungeon graph was regenerated for the Zero Day and Hodan changes; the reconciliation table is not yet re-read against it.
>
> History: the first version was hand-checked at `09287477` and played end to end in games 1126, 1153 and 1154 (September 2026); pass 4 design fixes and playtest-loop round 1 followed (`DESIGN_REVIEW.md`, `PASS4_PLAYTEST.md`, `PLAYTEST_LOOP_LOG.md`). The story rework since then added the **Ghost strike on Ward 3**, the console cost lines, the ward-busy holds, Gary's radio beat, Ghost's offer and post-decision scene, the HaX pointer to the Planted Network Device, two night-staff NPCs, the field kit and Spare Network Port, the ENTROPY Lockbox, the relay aftermath hold, Bay B's death on the paid and free-keys routes, and new debrief and credits variants. This file is not yet browser-tested for those additions; they are checked against the scenario and ink only.
>
> The aim list is in `OBJECTIVES.md` (9 aims, 31 tasks). The Decision Weight work from `DECISION_WEIGHT_PLAN.md` is implemented; its invariants are under "Regression invariants".

## Room layout

```
                                   [CTO Office]
                                   (open, Kim)
                                        |
             [Boardroom]---------[Night Handover]---------[IT Department]
             (PIN 0417)           (staff_room)             (override key or pick)
                                        |
 [Server Room]--[Security Office]--[======= Main Corridor =======]
  (RFID card)    (key: Val's)     Val patrols  |
                                          [Ward Link]--[======== Patient Ward ========]--[Emergency Store]
                                                                                |           (PIN safe)
                          [Reception]--[Ward Vestibule]--[==== Ward Approach ====]
                            START
```

| Room id                       | Room type                       | Door sign / name  | Lock                                   |
| ----------------------------- | ------------------------------- | ----------------- | -------------------------------------- |
| `reception_lobby`             | `room_hospital_reception`       | Reception         | —                                      |
| `ward_vestibule`              | `room_hospital_waiting_1x1gu`   | Ward Vestibule    | —                                      |
| `ward_approach`               | `room_hospital_hall_waiting`    | Ward Approach     | —                                      |
| `hospital_ward`               | `room_hospital_ward`            | Patient Ward      | —                                      |
| `emergency_equipment_storage` | `room_hospital_storage_1x1gu`   | Emergency Store   | —                                      |
| `ward_hall`                   | `room_hospital_hall_ward`       | Ward Link         | —                                      |
| `office_corridor`             | `room_hospital_hall`            | Main Corridor     | — (Val patrols the west end)           |
| `security_office`             | `room_hospital_office_security` | Security Office   | `key`, `security_office_key` (easy; Val opens it, holds the key, or pick it) |
| `server_room`                 | `room_hospital_servers`         | Server Room       | `rfid`, `server_room_keycard`          |
| `staff_room`                  | `room_hospital_staff`           | Night Handover    | —                                      |
| `dr_kim_office`               | `room_hospital_office_cto`      | CTO Office        | unlocked                               |
| `conference_room`             | `room_hospital_meeting`         | Boardroom         | `pin`, `0417`                          |
| `it_department`               | `room_hospital_office_it`       | IT Department     | `key`, `it_override_key` (pickable)    |

The Boardroom's room id is `conference_room`. Dialogue, the Ward Board directory and the door sign all call it the Boardroom.

**Ward door corners** (checked against the door coordinates the playtest reported: south door at x=752, west and east doors at y=−176 near the top wall):

| Door                            | Corner           | Why                                                                                                                                                          |
| ------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Ward → Ward Approach (south)    | **bottom-right** | south-door parity `(gridX+gridY)%2` on the shared bottom wall; the ward is forced onto an odd grid column by making Ward Approach 2 GU wide on an odd column |
| Ward → Ward Link (west)         | **top-left**     | single E/W doors are always placed 2.5 tiles from the room top                                                                                               |
| Ward → Emergency Store (east)   | top-right        | same rule, other wall                                                                                                                                        |

The player enters the ward at its **bottom-right**, walks up through the beds and leaves via the **top-left** to the Ward Link and the Main Corridor. Kim's office, IT and the Boardroom are all through the ward, so every first visit to the offices crosses the patients. The Emergency Store is a dead end off the far (east) end.

## Prerequisites

- `ruby scripts/validate_scenario.rb scenarios/m02_ransomed_trust/scenario.json.erb` → schema passes, geometry passes, critical path 4 hops, 0 errors and 42 warnings. Expected warnings, all deliberate: Val's lockpick cutscene is repeatable (`cooldown: 250`), and several same-event `onceOnly` handlers can fire together (the debrief backstops share `room_entered:*` with two texts, the four Kim texts plus the boardroom pointer share `make_ransom_decision`, the three `hodan_bedpack` entry mappings share `room_entered:hospital_ward` and the walked gate lets one win, and the two Reeves ambush mappings share `global_variable_changed:awaiting_ambush`, kept apart at run time by `insider_confronted`). The plaque is now `puzzle_graph_optional`, so the two-sources-for-the-safe warning is gone. **The validator rewrites `dungeon_graph.*`**; revert those files if you only meant to check.
- `./scripts/compile-ink.sh m02_ransomed_trust` → 18 ink files (adds `m02_npc_hodan_bedpack`, the bed-pack Hodan's one-line knot), expect 0 failures.
- VM `hospital_backup_server` provisioned with 4 flags, in this order:
  1. `flag{ssh_access_granted}` → task `submit_ssh_flag`
  2. `flag{proftpd_backdoor_exploited}` → task `submit_proftpd_flag`, **and** its drop-site reward (`give_item`) puts **Ghost's Deployment Log and Invoice** (`text_file`) into the inventory: the deployment log, then Zero Day Syndicate invoice #ZDS-2024-0847 (total $55,000), both from Ghost's `/root/.ghost_ops/` folder. Flag 2 also sets `lore_zds_invoice_found`
  3. `flag{database_backup_located}` → task `submit_database_flag`, **and** its drop-site `flagRewards` entry (`give_item`) puts the **Verified Restore Manifest** (`verified_restore_manifest`, a `text_file` held in the station's `itemsHeld`) into the inventory
  4. `flag{ghost_operational_log}` (decoded value) → typed into the **ENTROPY Lockbox** (`entropy_staging_cache`, a flag lock requiring `hospital_backup_server:flag_4`), not the drop-site. The lockbox completes task `submit_ghost_log_flag` and holds **Ghost's Key Drive** (`entropy_key_material`)

  **Where the flags are (what the game tells the player).** HaX's briefing line: "Four flags on that box. One is in its public files, no login needed. Gary's login gets the next. The last two are Ghost's own logs, and only root can read them." Flag 3 is the anonymous-FTP notice, flag 1 is Gary's login, and **flags 2 and 4 both sit in Ghost's folder `/root/.ghost_ops/`, so both need root through the ProFTPD backdoor**. Flag 4 is in the operational log, **encoded**: the code follows "LOCKBOX CODE:" and has to be decoded (CyberChef) before it is typed into the lockbox. A player can reach flag 4 before flag 2; the server counts it even while the task shows as locked (see the early lockbox route in Optional Path).

  The drop-site (`flag_station_dropsite`) takes flags 1 to 3 only, and each pays out an item (`give_item` in `flagRewards`): flag 1 Gary's Recovery Crib Sheet, flag 2 the Ghost's Deployment Log and Invoice, flag 3 the Verified Restore Manifest. Its `hintOnlyFlags` entry for flag 4 reads "That is the code from Ghost's log. It opens the ENTROPY lockbox in the rack, not this terminal."
- The player starts with the **SAFETYNET Field Kit** in the inventory (`safetynet_field_kit`). The Kali console and the drop-site stay hidden until it is plugged into the Spare Network Port (step 23a)

### Minigames used

| Minigame                       | Object                                                               | Status        |
| ------------------------------ | -------------------------------------------------------------------- | ------------- |
| `ransomware_display`           | 5 encrypted terminals (reception, ward EHR, IT, CTO office, security) plus 2 kiosks; each shows its own `extraLines` and a 12-hour clock (`timerHours`) | ✅ Implemented |
| `password` lock                | Gary's Workstation (`Hospital1987`, one of three on Gary's list)                                  | ✅ Implemented |
| `pin` lock                     | Boardroom door (`0417`), emergency safe (`1987`), Kim's safe (`1987`) | ✅ Implemented |
| `key` lock + lockpick          | IT Department door, IT Filing Cabinet, Sealed Equipment Case         | ✅ Implemented |
| `rfid` lock                    | Server Room door                                                     | ✅ Implemented |
| `flag` lock                    | ENTROPY Lockbox (flag 4)                                             | ✅ Implemented |
| `vm-launcher` / `flag-station` | Server room; both appear only after the field kit is plugged into the Spare Network Port (`field_kit_connected`) | ✅ Implemented |
| `backup_recovery`              | Hospital Recovery Console (server room); `keySlots` checklist, sources gated by `needs`; per-route cost bullets and `confirmNote`; `confirmBlockedWhen` on `bed2_ward_busy` | ✅ Implemented |
| `workstation` (CyberChef)      | CyberChef Workstation (server room), Ward Clerk's Laptop (handover)  | ✅ Implemented |
| `pin-cracker`                  | Inside the Sealed Equipment Case (server room); three tries          | ✅ Implemented |

---

## The central rule to test against

**Nobody in this building can grant access.** The ransomware encrypted the access-control server, so every restricted door resolves to (a) a person who opens it, (b) a physical credential that already exists, or (c) the pick kit. If a tester ever finds a door that a badge opens, that is a bug against the premise.

---

## Aim: Talk Your Way In

[Active from start, after the opening briefing cutscene]

1. **Reception (game load)** — Opening briefing cutscene plays → `briefing_played` set, `#unlock_aim:infiltrate_hospital`; **task `arrive_at_hospital` complete**. On close, the handler sends the "nobody can badge you through anything" text and offers the lockpicking field guide (`lockpicking_guide_offered`)
2. **Reception — Visitor Log** — Read it → `noticed_struck_booking`; handler flags the struck-through booking (first cover-burn foreshadow). The log also lists G. Reeves arriving at 03:20 and declining to sign. *Optional, recommended*
3. **Reception — Crisis Protocol Notice** — Read it → explains the premise in-world (override keys at reception; server room reader is standalone). *Optional*
4. **Reception — Hospital Founding Plaque** — "Founded 1987". This is the emergency safe PIN. Reading the plaque sets nothing; opening the safe with it completes `gather_pin_clues` (step 32). *Optional*
5. **Reception — Bernie Nwosu** — Any opening leads through `the_struck_entry` → `offer_key` → **task `sign_in_at_reception` complete**, `#unlock_aim:access_it_systems`, **IT Department Override Key given unless the player was rude** (`bernie_influence <= 0` at `offer_key`, and not first met after the burn): then `bernie_key_withheld` is set, no key, and HaX texts that the IT door is pickable. Kim's countersigned badge (`has_countersigned_badge`) brought back to Bernie unlocks hub option `key_on_badge`, which gives the key. HaX then texts that Kim is "through the ward, up past the night handover room"
   - Honest lines (confirm the booking and invite her to check the log or ring Kim) set `was_honest` → `bernie_trusts_player`. **This gates her vouching for you after the cover burn**
   - *KO fallback*: `taskOnKO: sign_in_at_reception`; the key drops from `itemsHeld`
6. **Reception → Ward Vestibule → Ward Approach** — Vestibule: Appointment Card on the Chairs (flavour: the husband Bernie walked round three wards). Ward Approach: Nurse's Handwritten Note: the store-room safe PIN "went back to the hospital default". *Optional*
7. **Patient Ward (enter bottom-right)** — **task `assess_the_ward` complete**; handler sends the stakes message
8. **Patient Ward — Sister Doyle** — The `ward_tour` and `stakes` knots complete **task `talk_to_ward_nurse`** *(optional)*. After the Ghost strike has run, her first hub line (`doyle_late_first`) completes it too, so a player who skipped her earlier is not left with an open task. Her `timeline` knot ("How long can you keep this up?"):
   - with `showed_empathy` (opener "What am I looking at?", or the "Four minutes" / "most frightened of" follow-ups) → **task `gather_pin_clues` complete**, and she says: "It takes a PIN. The code's the year this place was founded. It's on the plaque in the lobby."
   - cold route → she points at "half a dozen places in this building" and completes **nothing**
   - *KO fallback*: `taskOnKO: gather_pin_clues`
9. **Ward (top-left) → Ward Link → Main Corridor** — Ward Board is a directory: Handover north, Boardroom west of it, CTO north, IT east, Security Office at the west end, Server Room through Security. **Val Okonkwo** patrols the west end in front of the locked Security Office door (W1 (3, 3.5) facing the door, W2 (7.5, 3.5) back to it, 4 s dwells, speed 40, `changeDirectionInterval: 60000` so the engine's 3 s re-target doesn't cut her legs short, cone drawn). Talking to her before the burn: `first_encounter` → `claim_consultant` → she says the server room needs Gary's card and she'll open the office for whoever brings it
10. **Night Handover (`staff_room`)** — no NPC. Four objects:
    - **Night Handover Board** → `read_handover_board` **and** `insider_evidence_partial` (→ task `unmask_gather_evidence`). HaX's reading: Friday's 02:30–03:00 "drill" put every door on free egress, the estate went dark at 02:47 inside that window, "second time", held open on a SECURITY OVERRIDE (no badge number; playtest loop round 1). The generic evidence text is suppressed for this source, so only the board message arrives
    - **Estates Audit Snag List** → `found_safe_pin_clue` → handler completes **task `gather_pin_clues`** (item 19: safe still on the founding year; item 21: fire drill not countersigned, security override, "Chase Security"). This reveals the locked "The Emergency Store Safe" aim early
    - **Wrapped Contractor Lanyard** (`contractor_lanyard`; renamed from "Spare Contractor Lanyard" so it no longer shares type+name with Gary's), lying on the side. Free to take any time; pickup sets `staff_lanyard_obtained` and `holds_contractor_pass` (and the `wrapped_lanyard_taken` latch); HaX warns to have an answer that fits an IT pass. If Gary's spare is already held (gift, theft or off the floor after a KO) the wrapped one is taken straight back with a hint, and HaX stays quiet about it; the other order (wrapped first) removes Gary's spare the same way. The player ends with one pass either way. See step 21
    - **Ward Clerk's Laptop**: portable CyberChef workstation
    - **Night staff (new, ambient):** Ernesto Bautista (night porter) and Hodan Warsame (night domestic) work the staff room and corridor. No clue, no task, nothing given; they take the player for whoever they say they are. Their `night_watch_burned` and `night_watch_cleared` exchanges play when they meet in earshot; striking either sets `night_staff_attacked` (HaX reacts). After the burn Hodan has one sighting clue: the man in the suit on the boardroom wall phone. Hodan also walks onto the ward once, after the first Bay B death (step 38b); the staff-room Hodan is then hidden for good. Test only that they never block, complete or gate anything
11. **CTO Office (north of Handover, unlocked)** — Dr. Sarah Kim, any path → `first_meeting` → **task `meet_dr_kim` complete at the top of the knot**, before any choice, with `#unlock_aim:access_it_systems`. Her `access_problem` conversation then gives the Visitor Badge (Countersigned) (opens nothing)
    - **Dr. Kim's Desk Diary** → `found_boardroom_code`: "Boardroom keypad 0417" and a pointer to the Estates snag list. It no longer gives the safe code
    - *KO fallback*: `taskOnKO: meet_dr_kim`

**Aim completes when:** `arrive_at_hospital`, `sign_in_at_reception` and `assess_the_ward` are done (`meet_dr_kim` and `talk_to_ward_nurse` optional). Because the ward is on the way to Kim, `assess_the_ward` always lands before `meet_dr_kim`.

---

## Aim: Get Into IT

[Unlocked early by `#unlock_aim` from Bernie's `offer_key` or Kim's `access_problem`; formally `unlockCondition: aimCompleted infiltrate_hospital`]

12. **Night Handover → IT door (east)** — Unlock with the override key, or pick it → **task `open_it_department` complete**
    - Nobody watches this door (Bernie's old catch was removed in pass 4: it could never fire)
13. **Encrypted terminal** — Read any of the five: Reception Workstation, ward EHR Terminal, IT Infected Terminal, CTO Workstation or Security Desk Terminal → `decoded_ransomware_note` → handler completes **task `decode_ransomware_note`**. Each screen adds its own lines under the demand (host name, what that machine was doing: 18,402 registrations at reception, the ward's 04:00 doses on paper, "a door your administrator told you about in May" in IT, locked door groups in Security). The CTO screen carries a note about "the seven emails" and also sets `read_ransom_cto` → HaX texts that Ghost wants more than money. The kiosks are flavour and set nothing
14. **IT — Planted Network Device** (a takeable phone, `ghost_terminal_device`) — Pick it up → `ghost_device_taken`, starts Ghost's `start` knot (first phone contact, `ghost_contacted_player`). *Optional early, but it is one of Ghost's three offer touches (step 38) and the late route to the deal.* If the player has not taken it by flag 2, HaX points at it (step 25). A late pickup opens with Ghost's greeting: "You found it at last. I've been sending you messages for a while."
15. **IT — Gary Whitlock** — Server Room Keycard. Routes:
    - *Rapport* — solidarity opener ("Seven times. I know.", +15) plus one of the two warm follow-ups ("It's a paper trail…" +12 = 27, "Six months ignored…" +10 = 25) puts `gary_influence >= 25` → `keycard_trusted`. The third follow-up ("Then this time somebody actions it…", +8 = 23) stays in the transaction tier: no `cost_check`, straight to `keycard_conditional` (what the VM tester saw in games 121 and 128; routes r40-r42). `cost_check` is asked only when the card is requested at `gary_influence >= 25` and the question has not been answered yet, so a run that reaches the card without it (for example at a lower tier, or after answering once in an earlier conversation) is not asked. When asked, it wants what he costed the fix at (eighty-five thousand; admitting you do not know gives the conditional tier with the cabinet permission, a wrong figure gives it without). Correct answer: card, Gary points at the password list (no recital: "Vendor's admin password on the backup box, and I can't change it. It's one of the three on that list. Don't make me read them out."), **task `talk_to_gary` complete** (`obtain_password_hints` is not completed here; it completes when the list is read, step 16), then he offers the filing cabinet
    - *Transaction* (influence 8–24, e.g. the professional opener) → `keycard_conditional`: card only, **`talk_to_gary` complete**
    - *Reluctant* (influence below 8 when asking from the hub) → `keycard_reluctant`: card only
    - *Blame* (opener 3) → `open_blame`: card skidded across the desk, **`talk_to_gary` complete**, `gary_defensive`. These tags now sit above the text, so the card and task arrive (engine fix `9c1de3fe`: trailing Ink tags run)
    - *Leverage* — open the filing cabinet first, take Warning 7 of 7 (`gary_evidence_recovered`), then "Gary. Look at this." → `show_the_email` → recovers him from any state including defensive → `leverage_payoff`: card if not already given, **`talk_to_gary`** only. His lines point the player at the password list ("It's on that list") and give no passwords, so `obtain_password_hints` still waits for the list to be read (step 16) or a Gary KO
    - *Walk away* — "Nothing yet. I'll come back." from `the_ask` (or "I should get on." from the hub before the card) completes **nothing** and burns nothing. Gary answers in character and the conversation parks in `gary_waiting`. Coming back plays a return line ("Still here. So's the card…", cycling, warmer if `gary_trusts_player`) with three choices: "I need into the server room." → `keycard_request` (the card routes above, by influence), "Something else first." → hub, or "Still nothing." to leave again. `talk_to_gary` and the cover burn wait until the card actually changes hands
    - *KO fallback*: `taskOnKO: talk_to_gary`; card and Spare Contractor Lanyard drop; handler completes `obtain_password_hints` on `gary_ko`. Picking up his lanyard sets `staff_lanyard_obtained` only
    - **Gary's radio beat (new):** while the player is still talking to Gary after the card has changed hands (`gave_keycard`) and before `radio_burn_heard` (ink-local) or `cover_restored`, the `the_ask`, `hub` and `defensive_hub` knots play it once. Narrator: "Gary's radio crackles. Security control: a visitor claiming a booking, no booking on record..." then Gary: "That'll be you, then." This is the diegetic source of the burn the player is about to read about from HaX; it sets only the local flag and completes nothing
16. **IT — Gary's Password List** — Read it → `password_hints_found` → handler completes **task `obtain_password_hints`** (the route that never fails; Gary no longer recites the passwords or completes the task himself, and HaX lists no passwords). The list now holds three candidates: Emma2018 / Hospital1987 / StCatherines. HaX's timed text: "Gary's password list has three candidates for the backup box. Try them on his workstation first. Then SSH to the backup box as gary."
17. **IT — Gary's Workstation** (password `Hospital1987`, the right one of the three on his list) → Backup Server SSH Notes. *Optional*
18. **IT Filing Cabinet** (key lock, pick it) — **If Gary is conscious and the player holds no key**, the first pick attempt opens his `on_cabinet_picked` catch (once only, and not at all once he has offered the cabinet, which sets `gary_cabinet_permission` as the offer starts; three replies adjust `gary_influence`), then the next attempt picks normally. Players holding Bernie's key bypass the catch until the engine's "Switch to Lockpicking" LOS fix lands. Contents: Warning 7 of 7 (pickup → **task `investigate_gary_office`** *(optional)*), Kim's Reply of 21 May, CryptoSecure document (`lore_cryptosecure_found`)
19. **`learn_about_scapegoating`** *(optional)* + `gary_protected` — completes from any of:
    - Gary `email_reaction` first choice ("I'm putting all seven in the SAFETYNET record")
    - Gary `tell_him_about_board` first choice (needs `board_coverup_email_found`)
    - Kim `protect_gary` (needs `topic_gary`) or Kim `board_coverup` (needs `board_coverup_email_found`). **Both Kim routes give Dr. Kim's Signed Statement, once**
    - Picking up the Board Liability Email in the Boardroom does not complete it; it opens the Gary and Kim options above

**Aim completes when:** `open_it_department`, `talk_to_gary`, `obtain_password_hints`, `decode_ransomware_note` are done (18, 19 optional).

---

## Aim: Somebody Pulled Your Booking

[Unlocks after: aim `access_it_systems` complete]

20. **Automatic** — On `objective_task_completed:talk_to_gary`, the handler sets `cover_burned`, unlocks the aim and completes **task `cover_burned_notified`**. HaX texts at **4 s**: "Stop. Someone just rang the security desk from an internal extension: no consultant booked tonight. Your booking's gone." The **second text no longer runs on an 11 s timer**: it waits for `room_entered:staff_room` (the Night Handover room) and names Val and her office. Val barks "Control just rang…", patrols faster (62) and dwells less (×0.4). The first time the burned player enters the Main Corridor (`room_entered:office_corridor`, `cover_burned && !cover_restored && !attacked_guard`), Val opens `cover_challenge` herself. If the player stayed in Gary's conversation after the card, the radio beat (step 15) has already told them
21. **`regain_freedom_of_movement` ("Get past Val at the security office")** — completes on the first `room_entered:security_office` after the burn (sets `reached_security_office`). **`cover_restored` now means only "somebody accepted you"**: Bernie's vouch or Val's clearance. Lanyards are what you *show* Val; they no longer set it. Routes past the door:
    - **Talk (Val opens it):** `cover_challenge` → show a lanyard (`staff_lanyard_obtained`). A pass handed over by Gary or Doyle (`lanyard_issued`) gets a radio check with the issuer (static if they are KO'd). A found contractor pass (wrapped spare, Gary's off the floor) needs the right pretext: IT sent me for the server room reader; wrong answers send her away, retry any time. A found agency pass (Doyle's off a KO) is refused and the option retires from both lists, ring Bernie (`bernie_vouched`, or just `bernie_trusts_player`: Val radios her and the call itself sets `bernie_vouched`), or `earn_it` (Val influence >= 20). Repeat challenges and catches are shortened (globals `val_challenged`, `val_caught_picking`, `val_argument_heard`). Each passing route runs `val_opens_office` at the moment the pass is earned (the lanyard, Bernie's or Kim's word, `earn_it`), so the closing "Thank you." is a courtesy and closing the conversation there keeps the office open; closing at the unanswered challenge itself clears nothing, and her next talk resumes it ("Back again…"; route r39). Each runs `val_opens_office`: `#unlock_door:security_office`, `val_opened_office`, `cover_restored`, Narrator "She unlocks the office door and stands aside." "Ask yourself who benefits" does not clear you
    - **Bernie vouched first:** Bernie's `bernie_vouches` (needs `bernie_trusts_player`) sets `bernie_vouched` + `cover_restored`; Val's hub then offers "Val -- I need the server room." → `open_after_vouch` → same tunnel. No corridor challenge fires (cover is restored)
    - **Pick it in her blind window:** pick the corridor's west door while Val is at the east end or walking east (about 8.8 s safe, 5.6 s seen per loop before the burn; about 4.7 s safe, 2.6 s seen after). Caught: `on_lockpick_used` (repeatable, cooldown 250) → `val_caught_picking`, influence down, `after_catch` → straight into `cover_challenge` if burned. Not restored: the credits show COVER BURNED. **Engine dependency:** a player holding any `key` (Bernie's IT key, nearly everyone) gets the key-selection minigame, whose "Switch to Lockpicking" skips the LOS gate until the engine fix lands
    - **KO Val:** `guard_knocked_out` (HaX text: her key is on her). Her **Security Office Key** drops; use it, or pick the door (a KO'd NPC never catches). Not restored. Attacking her sets `attacked_guard`
    - Picking before the burn is possible; the door stays open, and the corridor challenge still fires after the burn
22. **Security Office → Server Room (west)** — RFID keycard → **task `access_server_room` complete**; one handler text, which offers no guides: "Server room. Plug your field kit into the spare network port on the back wall. Then you'll have the Kali console and the drop-site." (the Kali console and the drop-site stay hidden until step 23a). Val's `on_server_room_access` cutscene fires on first entry **only if she didn't open the office for you** (`!val_opened_office`), as the after-the-fact catch ("Footsteps behind you…")

**Aim completes when:** 20, 21, 22 are done.

---

## Aim: Turn Their Backdoor Around

[Unlocks after: aim `cover_compromised` complete]

23a. **Server Room — Spare Network Port** (`server_network_port`, a `pc` object; needs the **SAFETYNET Field Kit** (`safetynet_field_kit`), which the player has carried since the start) — Interact with the kit in the inventory. First click: hint "Field kit connected" / "The Kali console and the drop-site are set up and live."; sets `field_kit_connected` (synced at once), which reveals the Kali Console and the SAFETYNET Drop-Site Terminal. HaX at 1.5 s: "Field kit's live. You're on the backup server's network. Start with a scan from the Kali console. Recon and SSH guides on request." Later clicks: "Your field kit is already connected here." Check that neither the console nor the drop-site is visible or usable before this step
23b. **Server Room — Kali Console** (`vm-launcher`, the old VM Access Terminal) — Interact → handler offers the scanning-and-exploitation field guide ("You're on the Kali console. Want the whole path...")
24. **VM** — SSH in with the reused credential (`Hospital1987`) → submit flag 1 at the drop-site → **task `submit_ssh_flag` complete**, `flag_ssh_submitted`; the drop-site reward gives **Gary's Recovery Crib Sheet**; one handler text offers the vulnerability, ProFTPD exploitation and privesc guides
25. **VM** — Exploit the ProFTPD 1.3.3c backdoor → submit flag 2 → **task `submit_proftpd_flag` complete**, `flag_proftpd_submitted`; the drop-site reward gives **Ghost's Deployment Log and Invoice** (the log, then Zero Day's invoice from the same folder: see step Z1). The flag mapping sets `lore_zds_invoice_found`, unlocks `submit_ghost_log_flag`, opens "Someone On The Inside" and completes `unmask_db_window` and `unmask_gather_evidence`; HaX at 2 s quotes Ghost's deployment log (unpaid insider with a grievance, override badge held the drill doors, no number); Ghost **texts** (not a bark) at 9 s: "You're in my backup server. Answer me." Opening it starts `on_proftpd_exploited` (it no longer auto-opens over the flag station; also reachable from the device's `mid_mission_contact`). **HaX pointer to the Planted Network Device:** 14 s after `flag_proftpd_submitted`, if `ghost_device_taken` is false, HaX texts: "There's a device in the IT room that isn't hospital kit. Ghost is using it to talk to you. Go and pick it up." (HaX mapping idx 113). Taking it starts Ghost's contact (step 14). The flag 2, flag 3 and offline-keys Ghost texts are no longer gated on `ghost_contacted_player`
26. **VM** — Locate the encrypted database backup → submit flag 3 → **task `submit_database_flag` complete**, `flag_database_submitted`; HaX describes the anonymous-FTP server notice; Ghost **texts** at 16 s: "Did you notice your network blink just now? That was me. Answer me." Opening it starts `on_backup_located`. HaX describes the backup catalogue. The drop-site reward puts the **Verified Restore Manifest** in the inventory (readable: one clean snapshot, Tue 23:00, everything after it carries the dropper); pickup sets `restore_manifest_obtained` and HaX texts at 9 s that the console will now work
27. **VM** — Recover Ghost's operational log (root only, `/root/.ghost_ops/` beside the flag 2 files; the code is encoded and follows "LOCKBOX CODE:", so decode it in CyberChef) → type flag 4 into the **ENTROPY Lockbox** in the server room (step 28), not the drop-site (its hint says the code opens the lockbox in the rack) → label "Code accepted. The ENTROPY lockbox opens." → **task `submit_ghost_log_flag` complete**; `flag_ghost_log_submitted`, `backdoor_fully_exploited`, `network_isolated`, `insider_badge_id_found` → **task `unmask_ghost_badge` complete**; HaX at 1.5 s, one text: "Ghost's log names the badge that held the doors: SC-4471, 'a post, not a payroll'. Find out whose it is first. Take the key drive." (no name, no second text; once the restore decision is made the same text drops its last sentence). If flag 4 goes in before flag 2, the lockbox still opens and the strike still starts, but the Emergency Comms Relay stays locked until flag 2 is filed (step 40). **Flag 4 also sets `ghost_strike_go` and starts the Ghost strike on Ward 3 (next section). From here the player has about five seconds once idle before it begins.**
28. **Server Room — ENTROPY Lockbox** (`entropy_staging_cache`; a flag lock needing `hospital_backup_server:flag_4`) — Opens when flag 4 is typed in; HaX's flag-4 text points at it. Take **Ghost's Key Drive** (`entropy_key_material`, `ghost_key_material_obtained`; pickup text: "Ghost's key drive. Pair it with the offline keys from the safe and the console runs a four-hour restore."), Ghost's Operational Manifesto (`lore_ghosts_manifesto_found`) and the Affiliate Handling Note (`insider_method_confirmed`). (Before `f94ab033` the unlocked cache only showed its observation, which is what playtest 1126 hit.)
29. **Server Room extras** *(optional)* — Printed Note, Taped Inside the Rack (ROT13; `read_operator_note` → HaX: "Their operator's note, and it's encoded. Worth reading. CyberChef guide on request." with the CyberChef field guide offered (`cyberchef_guide_offered`); decoded, it says offline keys alone take 8 hours, and with the key drive (the lockbox in the rack) 4 hours); Sealed Equipment Case (pick it) → PIN Cracker (`pin_cracker_found`, Ghost's `on_cracker_taken`, HaX offers the info-leak field note) + ENTROPY Asset Tag (`insider_evidence_partial`)

**Aim completes when:** 24–27 are done. Unlocks "Put A Name To The Badge" and "Bring The Wards Back".

---

## Ghost strike on Ward 3 *(not an aim: timer and global driven, starts on flag 4)*

[Starts when step 27 sets `ghost_strike_go`. No task ticks for it, so there is nothing in the aim list; it shows only as a HUD clock, texts, lighting and the credits. Source: `scenario.json.erb` timers `bed2_hijack_arm`, `bed2_pump_window`, `bed2_revive`, `ward3_lights_estates`; objects in `hospital_ward` and `it_department`; ink `m02_phone_ghost`, `m02_phone_agent0x99`, `m02_npc_ward_nurse`, `m02_npc_roaming_nurse`.]

**The set-up (steps S1–S3)**

S1. **After flag 4** — HaX texts at 1.5 s: badge SC-4471 and the key drive in the lockbox. Timer `bed2_hijack_arm` (**5 s, waits for the player to be idle**) fires and sets `bed2_crisis_live`, `bed2_ward_busy`, `bed2_pump_hijacked`. It is **skipped** if any of `ward_nurse_ko`, `patient_bed2_ko`, `ghost_clinical_cut`, `awaiting_ambush` or `mission_complete` is already true. (Skipped because of a KO: no strike. Port 17 cannot be pulled before the strike, so the cut is never the reason.)
S2. **Texts** — Ghost, 1 s later: "You read my log. One pump on Ward 3 is mine now. So are the lights. Three minutes." HaX at 5 s: "Ward 3, now. Find which pump they're on and pull it off the network." Later HaX nudges: "Find the bed where the patient is getting worse. Off the network, that pump shows its real rate. Pull its network lead, or cut Ghost off where they get in, in IT." The HUD shows a **"WARD 3 PUMP"** clock for **180 s** (`bed2_pump_window`; `timerHud.maxClocks` is 2, so it can sit beside the Bed 4 clock).
S3. **Ward 3 and the Ward Link drop to emergency lighting** (room lighting variants). Raval barks about the lights. Doyle: "Leave the lights. Mrs Hargreaves is dropping and I can't see why." The restore console shows a danger header line and refuses to confirm (step 38).

**Find the pump (steps S4–S6)**

S4. **Patient Ward — Ward 3 Device Register** — Read it → a table of docks: **Bed 2 pump dock 10.20.3.41 (noradrenaline)**, Bed 3 dock .47 (heparin), Bed 4 ventilator .50, Bed 5 PCA .55. The clue is the drug: Bed 2's noradrenaline is what holds the blood pressure up
S5. **Evidence at the bed** — Bed 2 Bedside Monitor (BP 84/48 and falling during the crisis, 118/70 otherwise); Paper Chart Bed 2 ("on noradrenaline"); Paper Chart Bed 3 ("stable", text variant during the crisis). Together they say Bed 2 is the patient being driven down
S6. **Bed 2 Pump Dock** and **Bed 3 Pump Dock** — interacting offers "Pull its network lead?" (confirm). Expected:
   - **Pull Bed 2's lead** → `bed2_pump_isolated`. Doyle resets the pump **8 s later** (`bed2_reset_by_hand`, `bed2_pump_reset`), unless she is busy at Bed 3. Then `bed2_saved_at_bed`, `bed2_crisis_over`, `bed2_ward_busy` clears. Ward 3's lights return **60 s after** `bed2_crisis_over` (`ward3_lights_estates`). Credit: WARD 3 PUMP: found and isolated
   - **Pull Bed 3's lead (wrong pump)** → `bed3_pump_isolated`, `doyle_busy_bed3`. the pump shows "OFF NETWORK · ALARM: NETWORK LOST" and Doyle goes to it. She silences it after **45 s** (`bed3_alarm_silenced`, then `doyle_free_from_bed3`) She resets Bed 2 **8 s after that only if Bed 2's lead has also been pulled** (`bed2_reset_after_bed3` needs `bed2_pump_isolated`); if the player never pulls Bed 2's lead, nothing resets it and the 180 s window ends in `bed2_arrested`. Afterwards the dock reads "nothing was wrong with this pump". The 180 s clock keeps running, so the wrong pull costs most of the window; the Bed 3 lead cannot be pulled once Doyle's reset of Bed 2 is under way (`bed2_reset_underway`)

**The alternative: cut Ghost off at the source (step S7)**

S7. **IT Department — Comms Cabinet, Port 17 Lead** — an unlogged grey lead into the clinical device switch. It cannot be pulled before the strike:
   - **Before the strike (before flag 4, or before `bed2_hijack_arm` fires):** the cabinet reads "Port 17: a grey lead into the clinical device switch. Not in Gary's log." and the lead's panel reads "It runs into the clinical device switch, which carries the ward's bedside devices. Gary's patch log has no entry for it." Looking sets `port17_lead_seen`. There is no pull option, so no strike is ever pre-empted and no "cut before use" credit exists. If `port17_lead_seen` is set, HaX texts 9 s after the hijack: "The grey lead you saw on port 17 is Ghost's way onto the ward. Pulling it cuts them off. The pump they changed stays changed."
   - **During the strike (`bed2_crisis_live`) or once hijacked:** the pull confirm reads "Pull the unlogged lead on port 17? Ghost loses every ward device. Ward 3 won't know which pump they changed." Confirming sets `ghost_clinical_cut` (Ghost loses every ward device). The pump is still on Ghost's rate (the dock reads "0.02 (prescribed 0.2) · REMOTE: DISCONNECTED · ALARM: NETWORK LOST" and offers "Point Doyle at this pump?"; confirming sets `bed2_pump_isolated` and sends her). HaX (idx 105): "Port 17's dead. The pump's still on Ghost's rate. Get to Bed 2, or Doyle finds it by hand." If the player does nothing, after **60 s** the nurses find it (`bed2_found_by_hand`, `bed2_found_by_doyle`). Credit: WARD 3 PUMP: cut at the source if nobody points Doyle and the 60 s search finds it; if the player confirms "Point her at it", Doyle resets it after 8 s and the credit is "found and isolated". The Bed 3 dock then only reads "REMOTE: DISCONNECTED", so the wrong-pump trap is closed. Ghost's old "cut before they used it" mapping is retired (index kept, never true)

**If the player does nothing (step S8)**

S8. **180 s lapses with no reset under way** (`bed2_pump_window` ends; once Doyle's 8 s reset has started, `bed2_pump_reset` cancels the clock and the arrest cannot fire) → `bed2_arrested`: Bed 2 patient arrests (Bed 2's monitor reads "No output. The crash team are working on her.", the pump docks say the crash team are working on her, the console header turns to the arrest line, `patient_bed2_state` goes to critical). **15 s later** `bed2_revive` sets `bed2_back` (she is back, critical). Credit: WARD 3 PUMP: patient arrested. This is not a death by itself. Whether she dies depends on the restore route (step 38): `bed2_arrest_known_at_decision` is set when the arrest is known at the ransom decision, and on the offline-only route the console warns that Bed 2 will not last eight hours on paper (`bed2_warning_seen`); `bed2_late_decline` then kills her **20 s after Bed 4's window closes** (`bed4_window_closed`). **The curtain:** when `patient_bed2_deceased` becomes true a drawn curtain object (`ward_bed2_curtain`, "Drawn Curtain", sprite `curtain-drawn-bed2`, at ward tile (6.31, 2.56) over Bed 2's bay) is revealed at once if the player is on the ward, and it is still there after a reload. Before her death it is hidden. Examining it reads "The curtain's drawn round Mrs Hargreaves. Her family's inside." The objects around it (patient, monitor, pump dock, chart) stay clickable; the chart sits under the cloth, so clicking it opens the "INTERACT WITH" picker with the chart in the list. (The curtain is Bed 2's own. Bay B has no map presence: its curtains are Doyle's barks only) If no strike ever ran and the player lingers, the old ambient decline `bed2_ambient_drift` (about 600 s) is the only Bed 2 timer
S9. **Text variants** — Ghost mappings idx 9 and 12–15 and HaX idx 97–102, 105, 109 give distinct texts for the arrest, the save and the cut

**Holds while the ward is busy (`bed2_ward_busy`)**

S10. **Recovery Console** — confirm is blocked: "Ward 3 first. The restore can wait until the ward is safe." (`confirmBlockedWhen`). Selecting a route to read its costs is still allowed. **Ghost's console offer does not fire** while the flag is set (step 38)
S11. **Boardroom Emergency Comms Relay** (the old press terminal) — the relay is held (ink `m02_object_press_terminal.ink`: `relay_locked_ward`, banner ">>> INCIDENT STATEMENT ON HOLD <<<", `ward_status`, function `bed2_settled_dead`) so the mission cannot end mid-strike. After the strike it behaves as step 40

S12. **Ring Ghost during the strike** (Planted Network Device, `bed2_crisis_live` true; also a first call or a call after the decision) — Ghost says only "You've less than three minutes and you rang me. Ward 3." then "Off you go." and the call ends (`strike_call`). No estates talk, no menu, no intro. Ringing again during the strike plays the same two lines. After the strike the usual return call is back.

**Section completes when:** `bed2_ward_busy` is false (saved, cut and found, or arrested and back). No task is ticked; the console and comms relay unlock.

---

## Aim: The Emergency Store Safe *(parallel; `recover_offline_keys`)*

[Unlocks after: aim `cover_compromised` complete. Revealed earlier if the snag list, Kim or Doyle completes `gather_pin_clues` first]

30. **`gather_pin_clues`** — completes from the snag list (step 10), Kim's `escrow_safe` knot (`found_safe_pin_clue`; she also names the founding year), Doyle's empathy `timeline`, Doyle KO, **or opening the safe by any route** (handler on `objective_task_completed:crack_safe_pin`, which also sets `escrow_safe_opened`). Reading the plaque, the ward-approach note or taking the pin-cracker does not complete it on its own. Once the safe is open, the snag list's "the plaque's in the lobby" text is suppressed
31. **Emergency Store (far east end of the ward)** — Enter → **task `locate_safe` complete**
32. **PIN-Locked Safe** — PIN `1987` (or work it out with the pin-cracker) → **tasks `crack_safe_pin` + `gather_pin_clues` complete**; read the **Offline Keys** → `offline_keys_recovered`; HaX on read: "The offline keys. That's a restore without paying, and it's slow: eight hours." The handler (eight hours alone, four with Ghost's Key Drive, once the console has a restore point) and Ghost also text. Once taken, the safe reads "Empty. The offline keys you took are in your notepad." The unlocked Emergency Supply Cabinet next to it holds flavour items

This aim is not part of the ending gate. The keys are required only for the offline-only and combined recovery options. Solving the safe from the plaque alone now finishes the aim.

---

## Aim: Someone On The Inside *(parallel, not required for conclusion; `unmask_inside_asset`)*

[Unlocks after: aim `cover_compromised` complete; auto-reveals when a task completes]

Holds only the two **discovery** tasks. The naming payoff lives in the next aim so the badge number is never shown before the player recovers it.

33. **`unmask_gather_evidence`** — any source that sets `insider_evidence_partial`:
    - Boardroom: Ransomware Incorporated Proposal (read)
    - Security Office: Supervisor's Wall Safe form (Drill Override Authorisation; optional, PIN cracker only)
    - Security Office: Night Rota (read)
    - Val's Pocket Notebook (`#give_item:notes:val_notebook` from Val's `reeves_notebook`, reachable from her hub "About Reeves…" or from "You've got all this written down?" whichever Reeves question comes first; refused with "it stays in my pocket" while her influence is under 10 and she has not cleared you; also drops on KO). Given notes now reach the notepad and fire `onRead` (`b7183563`)
    - Val's `reeves_questions` fire-drill question
    - Kim's `fire_drill` knot, first choice
    - ENTROPY Asset Tag (Sealed Equipment Case)
    - Night Handover Board (step 10)
    - HaX's text for the first source is generic ("Somebody on the staff here has been working for ENTROPY…"); it is skipped when the first source is the handover board (which sends its own) or when the badge is already known (the naming text below covers it)
34. Step 25 (flag 2) → **task `unmask_db_window` complete** ("Find out how the insider let ENTROPY in"; round 1, matching the VM's flag-2 document)

## Aim: Put A Name To The Badge *(parallel, not required for conclusion; `identify_inside_asset`)*

[Unlocks after: aim `exploit_entropy_backdoor` complete]

35. Step 27 (flag 4) → `insider_badge_id_found` → **task `unmask_ghost_badge` complete**
36. **`unmask_identify`** → `insider_identified` — **the player names him** (playtest loop round 1 rework, see `PLAYTEST_LOOP_LOG.md`). HaX confirms nothing on her own; no toast fires on the post log. The chain: handover board (security override) → flag 4 (badge SC-4471) → Night Rota (Val is SC-2208) → Boardroom post log (SC-4471 stands the boardroom post). Two naming routes, both need `cover_burned` and `insider_badge_id_found` (flag 4 only):
    - HaX hub "I know whose badge SC-4471 is." → `name_the_badge`: Val, Gary, Dr Kim, and Graham Reeves only once `reeves_known` (met him, Val's Reeves talk, rota or notebook read). Every name goes through `badge_reason`; reasons: "nobody's rota", "access and motive", "security override" (needs `read_handover_board`), "her rota number isn't 4471" (Val, needs `read_night_rota`), and "Ghost's badge is the badge on the boardroom post log" (needs `inspected_asset_post`; confirms only Reeves). "I'm not sure yet" and "Remind me where we are" give graded nudges (`doors_nudge`, five tiers by what's been read, the second ask in a tier more specific); none names him
    - Reeves' cover hub "Ghost's log names badge SC-4471. That's this post's badge." (needs `inspected_asset_post`) → `name_him` → `confrontation`. Without the post log he only takes "What badge number do you carry on this post?" and deflects to Val's rota. After the board is read he also takes "Friday's drill ran on a security override. Whose?" and deflects to Val
    - Val (red herring): once past her office and the board read, "That drill ran on a security override… Was it you?" → `accuse_val`: two soft answers back to her hub; the push sets `accused_wrong_suspect` and `val_accused` (WRONG SUSPECT credit; her greeting turns to "Mm."; her vindication line notes it)
    - Task title: "Find whose badge SC-4471 is, and name them -- to HaX, or to their face"
37. **Boardroom — Graham Reeves** — With `insider_identified`, `start` routes to `confrontation` (via `confrontation_the_call` if `cover_burned`). Four endings, all set `insider_confronted` + `insider_asset_arrested`: arrest, expose (`insider_asset_exposed`), hand over, or hostile (`insider_hostile`, fight). Non-hostile arrests hide him (`setVisible: false`)

- *If never named*: the comms relay sets `awaiting_ambush` instead of `mission_complete`; Reeves' `press_terminal_ambush` opens on it (its first line differs for send and send-nothing), he names himself, the player gets one reply (three options, same outcome), and he **walks out** (no fight; `disableClose`): `insider_ambushed`, `insider_asset_escaped`, he is hidden, and the ambush sets `mission_complete` as it closes, so the debrief starts after it. **The ambush normally starts about half a second after the relay closes. A second, delayed mapping (the last on `night_security_supervisor`) fires 3 s after `awaiting_ambush` as a fallback if the first start was dropped:** it waits for any open minigame to close, re-checks its condition (`in_conference_room`, not `mission_complete`, not `insider_identified`, not `insider_confronted`) and stands down if the ambush already ran, so the player sees exactly one ambush. An earlier owner run saw the start stall (it was not reproduced later); if it ever does, the ambush now begins by itself within a few seconds without leaving the room Backstops if a reload lands between: talking to Reeves resumes the ambush, reopening the relay ends it (`ambush_backstop`), and the next room entry ends it (debrief trigger's `room_entered:*` mappings)

---

## Aim: Who Sold Ghost This Hospital *(parallel, optional, not part of the ending gate; `trace_the_sale`)*

[Unlocked by the opening briefing's `#unlock_aim:trace_the_sale`, so it is visible from the start of play; one task, `find_zds_invoice` (type `custom`). Not in `concludeRequires`]

Z0. **Briefing** — HaX ends the `the_job` knot with "Somebody sold Ghost this hospital. Find me the proof." (or "Zero Day sold Ghost this hospital, I'd bet on it. Find me the proof." if the player asked "Who did this?" first), then the aim unlocks. Check the aim shows in the HUD as "Who Sold Ghost This Hospital" and is not complete
Z1. **Flag 2 at the drop-site** — the reward item is **Ghost's Deployment Log and Invoice**: page one is Ghost's deployment log, then "ALSO IN /root/.ghost_ops/" and Zero Day Syndicate invoice #ZDS-2024-0847 (client Ransomware Incorporated; exploit $25,000, reconnaissance of 214 hospitals $15,000, target selection $10,000, deployment guide $5,000; total $55,000; architect approval confirmed). The flag-2 handler sets `lore_zds_invoice_found`, which completes **task `find_zds_invoice`** (aim complete) and queues HaX at 5 s: "Ghost kept an invoice in the same folder as that log. Zero Day Syndicate sold Ghost this hospital. Copy's in your kit." The earlier HaX text (2 s, the log's unpaid insider) lands first, about 3 s before it. The invoice also arrives, and the aim completes, if flag 2 is submitted after flag 4. A reload after a missed event reconciles the task on load
Z2. **Boardroom — Ransomware Incorporated Proposal** *(optional)* — Reading it sets `zds_proposal_read` (and `insider_evidence_partial`). It is the Zero Day affiliate proposal: a 30% syndicate cut, a different pricing model from the invoice's flat fee (both true: the syndicate takes the fee up front and the cut on the ransom). HaX texts once, 2 s later, **only if `lore_zds_invoice_found` is not yet set**: "Zero Day's paperwork, in the boardroom. Ghost's server should hold the matching invoice."
Z3. **Dr Kim's Safe** (PIN `1987`) *(optional)* — holds the **WhiteHat Security Letter** only (dated 19 September: a free survey of 214 hospitals, "one critical issue on your backup appliance"). It goes to the notepad, not the inventory. Picking it up sets `whitehat_survey_found`; HaX texts at 1.5 s: "A survey of 214 hospitals, this one included, two months before the attack. I'm running WhiteHat Security now." The Zero Day invoice is **not** in this safe any more
Z4. **Carries into m03** — `lore_zds_invoice_found` and `whitehat_survey_found` are both in m02's `exportGlobals` and m03's `importGlobals`, written when the mission concludes (credits). In m03's briefing, "Did Zero Day sell Ghost the way in?" answers "They did. It's on the invoice you pulled at St. Catherine's, with Zero Day's name on the sale." for a player who found it, and "They did. We found the invoice at St. Catherine's, with Zero Day's name on the sale." otherwise (and the "It does" variants for the exploit question: "...and you're the one who found the invoice." / "...and we have the invoice."). If `whitehat_survey_found`, HaX adds "The same firm that wrote to Dr Kim in September. You held that letter." A player who has never played m02 gets the "we found" wording. To test, finish m02 (credits), then start m03 importing the latest m02 run; to test the fresh branch start m03 with no import

---

## Aim: Bring The Wards Back *(mission conclusion)*

[Unlocks after: aim `exploit_entropy_backdoor` complete]

38. **Server Room — Hospital Recovery Console** — Header line: "BOARD VOTE 08:00 · GENERATOR FUEL OUT 14:47 · 47 PATIENTS ON PAPER OBS". While the Ghost strike is live a danger line adds the Ward 3 status; after an arrest the arrest line shows until `bed2_back`; after a save a save line shows. Three key slots, each `[x]`/`[ ]` with a state line: Verified restore manifest (item `verified_restore_manifest`), Offline keys (`offline_keys_recovered`), Attacker's key drive (item `entropy_key_material`, Ghost's Key Drive). The two item slots read the inventory, not a global. **Before flag 3 every source is greyed out** and selecting one explains why ("No verified restore manifest… The catalogue that would tell it is on the backup server."); confirm reads SOURCE UNAVAILABLE. Before a route is picked the panel reads "Pick a route to see what it costs." **Selecting a route shows its cost before confirm** (bullets and a `confirmNote`). Expected figures:

    | Route | Needs | ETA / status line | Cost shown before confirm | Deaths in credits |
    | --- | --- | --- | --- | --- |
    | Tell Dr Kim to pay | manifest | 30 min, "WARDS BACK ~07:00 · ½ HOUR MORE ON PAPER" | confirmNote: "Dr Kim pays on emergency authority. £150,000, not recoverable. Bay B's monitors come back last. Expected deaths: 1." Bullets: Bay B (2 critical, expected deaths 1), £150,000 to the attacker, not recoverable | 1 |
    | Offline Keys (Store Safe) | manifest + offline keys | **8 hours**, "WARDS BACK ~14:30 · 8 HOURS MORE ON PAPER" | confirmNote: "Eight more hours on paper obs across 47 patients. Expect deaths in Bay B and Renal. Bed 4 needs someone on the bag." Bullets: Bay B 2 critical, Renal 12 on dialysis, Bed 4 ventilator, £0 to ENTROPY. **With `bed2_arrested` a Bed 2 bullet is added** ("Ward 3 (Sister Doyle): Bed 2 won't last eight hours on paper.") and the confirmNote adds ", and Bed 2 won't last eight hours on paper"; **confirming with `bed2_arrested` sets `bed2_warning_seen`** | 3 to 5 (Bed 4 saved or lost); with `bed2_arrested` the line reads 4 to 5 |
    | Combined Recovery (Offline Keys + Attacker's Key Drive) | manifest + offline keys + key drive | 4 hours, "WARDS BACK ~10:30 · 4 HOURS MORE ON PAPER" | confirmNote: "Four more hours on paper obs. Bay B's two patients are not expected to last that long. Expected deaths: 2." With `bed2_arrested` an extra bullet: "Ward 3 (Sister Doyle): Bed 2 should hold for four hours." | 2 |
    | Attacker's Free Keys | manifest + `ghost_deal_accepted` | under an hour, "WARDS BACK ~07:30 · 1 HOUR MORE ON PAPER" | confirmNote: "These keys come from the attacker and cannot be checked. Treat every system they unlock as still open to the attacker. Expected deaths: 1." Bullets name the foothold; once available, "You gave Ghost your word: tonight's evidence goes public." | 1, plus the GHOST'S FOOTHOLD credit |

    - **Ward-busy hold:** with `bed2_ward_busy` true, **confirm is blocked**: "Ward 3 first. The restore can wait until the ward is safe." Check this during the strike and clear it by solving Ward 3 (strike section)
    - **Ghost's offer comes first:** the first console touch after the manifest (`object_interacted`, `objectType backup_recovery`, `restore_manifest_obtained && !backup_restore_initiated && !ghost_offer_started && !ghost_offer_made && !ransom_decision_made && !bed2_ward_busy`) closes the console and opens Ghost's video call `on_recovery_console`. `ghost_offer_started` is set when the call opens; **`ghost_offer_made` is set only once Ghost has stated the terms** (`ghost_states_terms`), so a player who closes early gets it replayed on the next touch. **There are three touches:** (1) the first console touch, (2) the second console touch after "I need time to think" (`on_console_again`; needs `ghost_offer_made && !ghost_deal_accepted && !ghost_deal_refused`), (3) the Planted Network Device's `mid_mission_contact` ("Your offer. The keys for the evidence. I'll take it."). Accept → `act3_accept` (`ghost_deal_accepted`), ends "Connection held open."; refuse → `ghost_deal_refused`, ends "Then you do it the slow way. The ward pays for every hour of it."; the offer cannot fire while the ward is busy
    - Confirming sets `backup_restore_initiated` → **task `initiate_backup_recovery` complete**, and `backup_recovery_source` → **task `make_ransom_decision` ("Decide whose keys bring the wards back") complete** + `ransom_decision_made`. HaX points to the Boardroom Emergency Comms Relay at 5 s, **except on the offline-only path**, where she sends the player to Bed 4 first (on `slow_path_window_open`) and points at the Boardroom relay once Mr Pryce is stabilised or lost (nudges to name SC-4471 before the relay: idx 26, 27, 108). The "relay is the last thing" texts (70 s after the ransom decision, Bed 4 stabilised, Bed 4 deceased) now also need `flag_proftpd_submitted`, so none points at a locked terminal. A player who skipped flag 2 gets it from the relay's locked screen and from HaX's hub ("The deployment log in Ghost's folder on that server is still unfiled. Submit it at the drop-site." / "Without it the incident record stays incomplete."; the Ward 3 line wins while `bed2_crisis_live` is true)
    - **Consequences at choice time (pay and refuse, new):**
      - *Pay:* Ghost texts at 12 s ("£150,000 received. Thank you. It pays for the next hospital's wards to go dark...", `targetKnot post_decision_contact`); HaX at 40 s says the money funds their next two or three operations with no trail back to Ghost
      - *Refuse (any not-paid route, including Ghost's keys):* on `objective_task_completed:make_ransom_decision` with `!paid_ransom`, Ghost texts at **36 s** ("So that is your decision made. I'd like a word about it, when you have a minute.", HaX/Ghost mapping idx 19) which opens `post_decision_contact`
      - **Ghost's post-decision scene** (`post_decision_contact`): routes to `ghost_keys_response`, `ransom_paid_response` or `ransom_refused_response`, each ending in `ghost_final_statement` (if `ghost_clinical_cut`, opens "You cut me out of the ward devices. Nobody has done that before."; then the player picks one of two replies and Ghost disconnects with "> CHANNEL TERMINATED")
      - **Restore aftermath (new):** timer `restore_aftermath` fires 60 s after the decision and sets `restore_aftermath_shown`: Doyle barks (no bark if she is KO'd; Raval does not stand in). At the decision itself, on the paid and free-keys routes (the non-combined `ward_recovering` case), she says "First monitors are coming back. Thank God." Then at 60 s: offline "Word is eight hours. Bay B's calling families."; paid and free keys "Monitors are coming back. Too late for one of the two in Bay B. She died with her family beside her." (`bay_b_death_told`; **held while `bed2_ward_busy`**, so a decision made early whose 60 s runs out during the strike does not announce a death while Mrs Hargreaves is dropping; if the player is not on the ward, or the ward was busy, it is caught up on the next `room_entered:hospital_ward`; if Doyle is KO'd, HaX texts "Ward 3's desk isn't answering. Word from Bay B: one of their two has died. The monitors came back too late for her."); combined "Word is four hours. Bay B's calling families." A Bed 2 arrest changes the ops board lines, and a separate Doyle bark plays if Mrs Hargreaves dies (`patient_bed2_deceased`). The ops board route lines read "Attacker's free keys: wards back ~07:30", "Ransom paid: wards back ~07:00" and "Offline keys: wards back ~14:30"; the Ward 3 ops board changes at the same moment
      - **Bed 2 on the offline route:** `bed2_late_decline` (20 s after `bed4_window_closed`) kills Mrs Hargreaves if `bed2_arrest_known_at_decision && bed2_warning_seen && slow_path_window_open`. Fast routes never kill her
38b. **Hodan's bed-pack walk** *(new; no task, no objective, optional to see)* — the night domestic is the same person as the staff-room Hodan, seen once on the ward with a bed pack after the first Bay B death. A second NPC `hodan_bedpack` (sprite `hodan_warsame_bedpack`, `initiallyHidden`, home spot (8.5, 5.4) beside Bed 2's foot) walks in from the **Ward Link (west door)**, pauses, barks "Bed pack for Bay B. Won't be long." and walks out through the **south door to Ward Approach**, then stays hidden for good. Talking to her mid-walk gives one line, "Can't stop. Bay B's waiting." (ends the chat)
    - **Routes that trigger it** (each once, gated on `restore_aftermath_shown` or `bay_b_cr_death`, so it comes after Doyle's Bay B lines): **paid ransom** (`restore_aftermath_shown && paid_ransom`), **Ghost's free keys** (`restore_aftermath_shown && ghost_keys_used`), **combined recovery** (`bay_b_cr_death`, about 30 s after the aftermath). **The offline-keys-only route never triggers it** (no Bay B death bark there): 200 s on the ward and nothing happens, `hodan_bedpack_walked` stays false
    - **When:** on entering the ward after the aftermath (4 s delay, re-checked at the delay), or, if the player is already on the ward when the aftermath timer fires, 7 s after it (so Doyle speaks first)
    - **What blocks it:** `hodan_bedpack_walked` already true, `hodan_warsame_ko` (Hodan knocked out: she stays down in the staff room), `night_staff_attacked`, `bed2_ward_busy` (the Ward 3 strike still live), or the player not being on the ward (`in_hospital_ward`). A blocked walk is not lost: the next ward entry that passes the gates starts it
    - **Effects:** `hodan_bedpack_walked` true at the start; the staff-room Hodan is hidden (also on the next `room_entered:staff_room` after a reload), and Ernesto's `night_watch_*` exchanges stop using her (`hodan_bedpack_walked: false` in their `requireGlobal`). Reload mid-walk: one sprite only; she shows standing at her home spot, then walks out on the next ward entry and hides (a small pop-in is expected)
    - Check there is never more than one Hodan sprite visible at once, that her pack is visible on the walk frames, and that she never blocks Doyle, Raval or Bed 2

39. **Boardroom door** — PIN `0417`, from Kim's Desk Diary or the pin-cracker (Kim now declines to say it and points her eyes at the diary). Reachable any time, but the relay stays locked until step 40's gates are met (and, during the Ghost strike, held: see the next line)
40. **Boardroom — Emergency Comms Relay** (the old press terminal; NPC `press_terminal_system`, object `press_terminal`) — the ink checks its gates in this order: `mission_complete`, `awaiting_ambush`, then `relay_locked_investigation` (until **both** `backdoor_fully_exploited` (flag 4) **and** `flag_proftpd_submitted` (flag 2); with flag 4 in and flag 2 missing it reads "The lockbox code is in. The deployment log is not filed yet. It sits in the same folder on the backup server. Submit it at the drop-site."; with neither, "Cause of outage: NOT ESTABLISHED" as before), `relay_locked_ward` (while `bed2_ward_busy`: banner ">>> INCIDENT STATEMENT ON HOLD <<<", the player is told to deal with Ward 3 first, so the mission cannot end mid-strike; `ward_status`, function `bed2_settled_dead`), `relay_locked_incident` (until `ransom_decision_made`), and `relay_locked_aftermath` (until `restore_aftermath_shown`, the 60 s after the restore choice: "Restore started. The incident desk is taking a report from every ward." / "No statement goes out until the ward status is logged here. That takes about a minute."; the on-hold line adds "This screen does not refresh while it is open. Step away from the relay, wait a minute, then open it again."). Each locked knot offers a step-away option and re-checks on the next open. Once open, the menu reads "Send it. The trusts and the press get everything." / "Send nothing. It stays inside the hospital." / "Not yet. I've people to see first." (leave; the player can come back). Each send choice asks for confirmation: "Confirmed. Send it all." or "Confirmed. Keep it internal." (the latter with "...and break my word to Ghost." appended if `ghost_deal_accepted`); stepping away from the confirm reads "I'll step away from the relay for now." and returns to the menu, with nothing decided. On the paid and free-keys routes the ward status line reads "WARD STATUS · Bay B: 1 died before monitoring returned, family present · 1 stable on returned monitoring" (the patient is unnamed). On the combined route (offline keys plus Ghost's key drive) it reads "WARD STATUS · Bay B: 1 died, 1 not expected to recover, family present", matching the Ward 3 ops board and the "Expected deaths: 2" on the console. Sending shows "CONFIRM SEND?" and then "SENT. Trust network: delivered to 43. Replies: none yet. Press list: delivered to 14." (extra lines for the ZDS invoice, the manifesto and an exposed Reeves); keeping it internal shows "Nothing sent." Either → **task `decide_hospital_exposure` complete**, `exposed_hospital` true/false, then the relay waits in `sent_awaiting_close`, which offers "Close the relay." (the ending check overlay fires first: "End the mission now" goes on to `close_decision`, "Keep going" leaves the chat open with nothing set) and "Step away. I've more to do first." (closes the chat, no overlay, `relay_closed`, `mission_complete` and `awaiting_ambush` stay false; reopening offers the same two choices). Closing then runs `close_decision`: **`mission_complete`** if Reeves was named, confronted or KO'd, otherwise `awaiting_ambush` (step 37). Once decided, reopening shows a read-only outcome ("Incident statement: DECIDED...", "Status: SENT." or "Status: NOT SENT.") with "Read the send record." and "Close the relay."; the decision cannot be reopened. No path ends the story early, so `restartOnRetalk: false` is only a guard
41. **Closing debrief** — `closing_debrief_trigger` fires on `mission_complete` (person-chat, cannot be closed early) → sets `debrief_played` at the top; its last line fires `#complete_task:hear_debrief` (before `#complete_mission`). That is the last task of the `restore_hospital_systems` aim, so the aim (and the conclusion) completes only here, not on the terminal decision. Closing it plays the victory credits (music event on `conversation_closed:closing_debrief_trigger`) and the client asks the server to conclude → bond visualiser. Backstop: if the page reloads mid-debrief, the next `room_entered` (any room) completes `hear_debrief` once `debrief_played` is true
    - **Debrief variants** (ink `m02_closing_debrief.ink`; each is a whole line, none prints a variable):
      - Opening: HaX says Ghost "took the money, and it was never the point" if `paid_ransom`, otherwise "never needed the money"
      - `ward3_pump` (at most two lines): `bed2_saved_at_bed` (Doyle reset it; Raval if Doyle is KO'd; "by hand" if both are); `bed2_found_by_doyle` (you cut their lead in IT; Doyle, Raval or by hand found the pump; plus "Taking their keys let them back into the servers anyway" if `ghost_keys_used`); arrested and neither of those ("Her heart stopped before anyone found it", then "They got her back that night" if `bed2_fate_settled()` else "…and Mrs Hargreaves survived the arrest" if `bed2_back`); `ghost_clinical_cut`, which now always follows a hijack, so the case reads "Their lead in the IT cabinet came out that night" when the strike was otherwise resolved. There is no "before they used it" line, because the lead cannot be pulled before the strike
      - Stance choice (`player_cold` / `player_shaken`), then `patient_outcomes` by route: `ransom_paid_outcomes` (one died, forty-six didn't), `ghost_keys_outcomes` (one died; the incident team has found three ways back in; HaX on what the free keys changed: "Nothing did. And every host Ghost decrypted is still a host Ghost can reach." The related debrief choice reads "[One person died. Don't skip past her.]"), `combined_recovery_outcomes` (four hours, two died, nothing paid), `manual_recovery_outcomes` (eight hours; **three, four or five died** by `slow_deaths()`: base 3, +1 if Mr Pryce was not bagged, +1 if `bed2_fate_settled()`; named Bed 4 lines for saved by hand, KO'd by the player, or unreached; "Mrs Hargreaves never recovered from the arrest" when settled)
      - Then funding and Ghost questions, `hospital_status` (exposed or quiet path), NPC outcomes, `staff_thanks`, `final_reflection`, `mission_3_setup` and `architect_tease`, `debrief_close`
      - **`mission_3_setup` (Zero Day)**, on every route: "Zero Day Syndicate. They scanned 214 hospitals, sold Ghost the list, and sold the backdoor with it." / "Their invoice bills Ghost for target selection. Zero Day picked St. Catherine's first, then sold Ghost the way in." then "Shut down their marketplace and ENTROPY loses its target lists and its tooling across all cells. Operation Cyber Arsenal." The wording no longer depends on `lore_zds_invoice_found`, because the relay needs flag 2, so the invoice is always in hand by the debrief. The relay's send list includes "[SENT] Zero Day Syndicate invoice"
    - **Credits variants** (the `credits` block of `scenario.json.erb`, all conditional; the DECISION entries have no unconditional fallback, validator suggestion 26): PATIENT DEATHS 1 (`ghost_keys_used || paid_ransom`), 2 (combined), 3 to 5 on the offline-only route (Bed 4 saved or lost, Bed 2 dead or not: Bed 2 counts when `patient_bed2_deceased` or `bed2_arrest_known_at_decision && bed2_warning_seen && !ward_recovering`); WARD 3 PUMP: found and isolated / cut at the source (`bed2_found_by_doyle`) / patient arrested (not back or dead) / patient arrested, revived (the old "cut before they used it" line is deleted); DECISION: "RANSOM REFUSED: Offline keys used...", "...Combined restore; offline keys plus Ghost's key drive...", "GHOST'S KEYS: Wards restored on the attacker's terms...", then "EVIDENCE SENT: 43 trusts warned; the board's negligence on public record" or "NOTHING SENT: 43 trusts given no cause; the evidence stays inside St. Catherine's"; GHOST'S FOOTHOLD (free keys); COVER BURNED (`cover_burned && !cover_restored`); WRONG SUSPECT; and the KO lines

**Ending gate (`concludeRequires.tasksCompleted`):** `submit_ssh_flag`, `submit_proftpd_flag`, `submit_database_flag`, `submit_ghost_log_flag`. The VM chain cannot be skipped. If the server refuses, the player is told there is outstanding work instead of seeing credits that don't count. Story tasks are not gated: they cost score when unfinished but never withhold the ending.

---

## Global Variable State (end of critical path)

| Variable                                                     | Set by                                                                                          |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| `briefing_played`                                            | Opening cutscene                                                                                |
| `noticed_struck_booking`                                     | Visitor log `onRead`                                                                            |
| `bernie_gave_key` / `bernie_trusts_player`                   | Bernie `offer_key` (trust requires `was_honest`)                                                |
| `dr_kim_met`                                                 | Handler, on `meet_dr_kim`                                                                       |
| `found_boardroom_code`                                       | Kim's diary `onRead` or Kim's `boardroom_code` knot                                             |
| `found_safe_pin_clue`                                        | Snag list `onRead` or Kim's `escrow_safe` knot                                                  |
| `read_handover_board`                                        | Night Handover Board `onRead` (also sets `insider_evidence_partial`)                            |
| `decoded_ransomware_note`                                    | Any of the five encrypted terminals `onRead` (reception, ward EHR, IT, CTO, security)           |
| `read_ransom_cto`                                            | CTO Workstation `onRead` (HaX's "seven emails" text)                                            |
| `escrow_safe_opened`                                         | Handler, on `crack_safe_pin` (also completes `gather_pin_clues`)                                |
| `restore_manifest_obtained`                                  | Handler, on picking up the Verified Restore Manifest (flag 3 reward)                            |
| `ghost_key_material_obtained`                                | Handler, on picking up Ghost's Key Drive (ENTROPY Lockbox)                                      |
| `field_kit_connected`                                        | Spare Network Port, on plugging in the SAFETYNET Field Kit; reveals the Kali console and drop-site |
| `port17_lead_seen`                                           | Comms Cabinet, Port 17 Lead panel viewed before the strike (HaX points at it after the hijack)  |
| `bay_b_death_told`                                           | Doyle's Bay B death bark (paid and free-keys routes), or its catch-up on `room_entered:hospital_ward` |
| `password_hints_found`                                       | Password list `onRead`                                                                            |
| `gary_evidence_recovered`                                    | Warning 7 of 7 `onPickup`                                                                       |
| `board_coverup_email_found`                                  | Board Liability Email `onPickup`                                                                |
| `gary_protected`                                             | Gary `email_reaction` / `tell_him_about_board`, Kim `protect_gary` / `board_coverup`            |
| `cover_burned`                                               | Handler, on `talk_to_gary`                                                                      |
| `staff_lanyard_obtained`                                     | Any lanyard pickup or gift                                                                      |
| `cover_restored`                                             | Bernie vouch or Val clearance only (pass 4)                                                     |
| `val_opened_office` / `val_caught_picking` / `reached_security_office` | Val's `val_opens_office` tunnel / Val's catch / first security-office entry after the burn |
| `bernie_vouched`                                             | Bernie `bernie_vouches`                                                                         |
| `flag_ssh_submitted` … `flag_ghost_log_submitted`            | Handler `setGlobal` on each flag task                                                           |
| `backdoor_fully_exploited`, `insider_badge_id_found`         | Handler, on `submit_ghost_log_flag`                                                             |
| `unmask_db_window` (task)                                    | Handler, on `submit_proftpd_flag` (round 1)                                                      |
| `lore_ghosts_manifesto_found` / `insider_method_confirmed`   | ENTROPY Lockbox contents                                                                        |
| `pin_cracker_found`                                          | PIN Cracker `onPickup`                                                                          |
| `insider_evidence_partial`                                   | Proposal, Night Rota, Val's notebook, Val's drill question, Kim's `fire_drill`, ENTROPY Asset Tag, Night Handover Board |
| `inspected_asset_post`                                       | Night Security Post Log `onRead`                                                                |
| `read_night_rota`, `reeves_known`                            | Night Rota `onRead`; `reeves_known` also Val's notebook, Reeves' `cover_friendly`, Val's `discuss_reeves` |
| `val_accused`                                                | Val's `accuse_val_push` (with `accused_wrong_suspect`)                                          |
| `found_boardroom_code`                                       | Dr Kim's Desk Diary `onRead` (retires Kim's code question)                                      |
| `it_door_open`                                               | Handler, on `open_it_department` (retires Kim's IT escape hatch)                                |
| `ghost_affiliate_heard`                                      | Ghost's `act2_reveal` (debrief says "Ghost told you" only then)                                 |
| `player_was_ko`                                              | Handler, on the engine's `player_ko` event                                                      |
| `insider_identified`                                         | The player naming him: HaX `badge_named_reeves` or Reeves `name_him`                            |
| `insider_confronted` + `insider_asset_arrested` / `_escaped` | Reeves confrontation or ambush (`insider_ambushed`, walk-out)                                   |
| `awaiting_ambush`                                            | Comms relay `close_decision` when the insider was never named                                |
| `ghost_offer_made` / `ghost_deal_accepted` / `ghost_deal_refused` / `ghost_keys_used` | Ghost's console video call / the console's Ghost source              |
| `raval_ko`, `patient_bed{2,4,5}_ko`, `patient_assaulted`     | `globalVarOnKO`; HaX on the first `npc_attacked:patient_bed*`                                   |
| `advised_board_pay` / `advised_board_refuse`                 | Kim `ransom_decision_input` (mutually exclusive)                                                |
| `offline_keys_recovered`                                     | Offline keys `onRead`                                                                           |
| `backup_recovery_source` → `paid_ransom`, `ransom_decision_made` | Recovery console                                                                            |
| `exposed_hospital`, `mission_complete`                       | Comms relay (or the ambush / its backstops)                                                  |
| `ghost_strike_go`                                            | Handler, on `submit_ghost_log_flag` (flag 4 typed into the ENTROPY Lockbox; with `flag_ghost_log_submitted`, `backdoor_fully_exploited`, `network_isolated`) |
| `bed2_crisis_live`, `bed2_ward_busy`, `bed2_pump_hijacked`   | Timer `bed2_hijack_arm` (5 s idle after flag 4), unless nurse/Bed 2 KO'd, `ghost_clinical_cut`, `awaiting_ambush`, `mission_complete` |
| `bed2_pump_isolated`                                         | Bed 2 Pump Dock (confirm), also "Point Doyle at this pump?" after Port 17                       |
| `bed3_pump_isolated`, `doyle_busy_bed3`                      | Bed 3 Pump Dock confirm (the wrong pump)                                                        |
| `bed2_reset_underway`, `bed2_pump_reset`, `bed2_reset_by_hand`, `bed2_reset_after_bed3` | Doyle's reset, 8 s after the pull (or 8 s after Bed 3's alarm is silenced) |
| `bed2_saved_at_bed`, `bed2_crisis_over`                      | A successful reset at the bed                                                                   |
| `ghost_clinical_cut`                                         | IT Comms Cabinet, Port 17 Lead pulled                                                           |
| `bed2_found_by_hand`, `bed2_found_by_doyle`                  | 60 s after Port 17 is cut during the strike                                                     |
| `bed2_arrested`, `bed2_back`                                 | Timer `bed2_pump_window` (180 s, cancelled by `bed2_pump_reset`); `bed2_revive` 15 s later      |
| `ward3_lights_restored`                                      | Timer `ward3_lights_estates`, 60 s after `bed2_crisis_over`                                     |
| `bed2_arrest_known_at_decision`                              | Set when the ransom decision is made with Bed 2 arrested                                        |
| `bed2_warning_seen`                                          | Confirming the offline route while `bed2_arrested` (console variant)                            |
| `patient_bed2_deceased`                                      | Timer `bed2_late_decline`, 20 s after `bed4_window_closed`, offline route only                  |
| `ghost_offer_started`                                        | Ghost's `on_recovery_console` call opens; `ghost_offer_made` only after the terms are heard     |
| `ghost_device_taken`                                         | Planted Network Device pickup                                                                   |
| `restore_aftermath_shown`                                    | Timer `restore_aftermath`, 60 s after the restore choice                                        |
| `lore_zds_invoice_found`                                     | Handler, on `submit_proftpd_flag` (flag 2); completes `find_zds_invoice`; exported to m03       |
| `zds_proposal_read`                                          | Boardroom Ransomware Incorporated Proposal `onRead`                                             |
| `whitehat_survey_found`                                      | WhiteHat Security Letter `onPickup` (Kim's safe); exported to m03                               |
| `hodan_bedpack_walked`                                       | `hodan_bedpack` walk-in mappings (paid, free keys, combined), set as the walk starts            |
| `bay_b_cr_death`                                             | Timer `bay_b_cr_first_death`, 30 s after the aftermath (combined route); also a Hodan trigger   |
| `radio_burn_heard` *(ink-local to Gary)*                     | Gary's radio beat                                                                               |
| `val_reported_back`                                          | Val `report_back` / `reeves_vindicated` (completes `tell_val_findings`)                         |

---

## Testing Checklist

- [ ] Opening briefing plays once; does not replay on resume
- [ ] Reception visitor log reads as struck through, and the handler comments
- [ ] Bernie hands over the IT override key on the neutral and cooperative approaches; a rude one is signed in with no key and can get it back with Kim's countersigned badge
- [ ] Only the honest lines set `bernie_trusts_player`
- [ ] Route to Kim runs Reception → Vestibule → Approach → Ward → Ward Link → Main Corridor → Night Handover → CTO Office
- [ ] Kim's office is **unlocked** (she invited you)
- [ ] Kim explains she cannot grant access, and hands over a badge that opens nothing
- [ ] Kim declines the Boardroom code; her diary gives it and points at the snag list, and nothing else
- [ ] IT door (east off the handover room) opens with the key **and** with picks
- [ ] Gary hands over the keycard on every card route, including the blame opener (tags run now)
- [ ] Leverage route (`show_the_email`) recovers Gary from `gary_defensive` and completes `talk_to_gary` only; `obtain_password_hints` waits for the password list (or a Gary KO)
- [ ] Cover burn fires about 4 s after `talk_to_gary` completes; the follow-up waits for `room_entered:staff_room` (no 11 s timer). Gary's radio beat plays once if the player stays in his conversation after the card
- [ ] Val's behaviour visibly changes: faster patrol, shorter dwell; entering the Main Corridor burned opens `cover_challenge` without clicking her
- [ ] Security Office door is locked; Val opens it on every talk route; picking it in front of her opens `on_lockpick_used` (key-holders: needs the engine fix); picking it from the east end goes unseen; her key drops on a KO
- [ ] Ward is entered at the **bottom-right** door and left at the **top-left**
- [ ] Security Office, IT and CTO office each load their own room type and read as distinct offices
- [ ] Picking up any lanyard sets `staff_lanyard_obtained` only; no "That'll hold" text before the burn
- [ ] `cover_restored` comes only from Bernie's vouch or Val's clearance; picking past Val or a KO leaves the credits on COVER BURNED and makes the debrief's "I never did get it back" choice and HaX's "Nobody vouched for you" line appear
- [ ] Gary refuses the lanyard below influence 15 and sends you to Doyle
- [ ] Optional: Supervisor's Wall Safe (security office, PIN `5829`, cracker only). Five wrong codes lock the pad out without the cracker; with it, solve from the lights. Contents: Drill Override Authorisation (`reeves_safe_opened`) and a stack of blank contractor passes. HaX hint option, Val's question, Reeves' cover_hub option and the debrief Nightshade line all key off it
- [ ] Server room door will **not** open without the RFID card (no pick, no badge, no talking past it)
- [ ] The Kali console and the drop-site are hidden until the field kit is plugged into the Spare Network Port; the port says "Your field kit is already connected here." afterwards
- [ ] All four flags complete their tasks with progress counters: flags 1 to 3 at the drop-site (each pays out its item), flag 4 at the ENTROPY Lockbox (the drop-site refuses it and says so)
- [ ] ENTROPY Lockbox stays shut until flag 4 is typed in, then opens **and** yields Ghost's Key Drive plus both notes
- [ ] Recovery console greys out **every** option before flag 3, and says it needs a restore manifest
- [ ] Console shows each route's cost before confirm ("Pick a route to see what it costs." until one is chosen); offline is **8 hours** (~14:30) and combined **4 hours** (~10:30); with Bed 2 arrested the offline route adds the Bed 2 bullet and confirming sets `bed2_warning_seen`
- [ ] **Ghost strike:** flag 4 starts it after about 6 s; the 180 s "WARD 3 PUMP" clock shows; Ward 3 and the Ward Link go to emergency lighting; Bed 2's dock (10.20.3.41, noradrenaline) is the right pump; Bed 3's (heparin) is the decoy; Port 17 in IT cuts Ghost off (before the strike it only reads as an unlogged lead and cannot be pulled; during the strike the nurses find the pump after 60 s); doing nothing arrests Bed 2 at 180 s and she is back 15 s later
- [ ] While `bed2_ward_busy`: console confirm is blocked ("Ward 3 first…"), Ghost's console offer does not fire, the Emergency Comms Relay reports `relay_locked_ward`; all three clear when the ward is settled
- [ ] Skipped strike: KO Doyle (or Bed 2) before flag 4 and no hijack fires; the mission is still completable. Port 17 cannot be pulled first: the cabinet and lead text only set `port17_lead_seen`
- [ ] Flag 3 puts the Verified Restore Manifest in the inventory; the console's manifest slot then shows `[x]` and ransom opens (offline too, if the keys are read)
- [ ] Combined stays greyed until Ghost's Key Drive is taken from the ENTROPY Lockbox after flag 4
- [ ] Comms relay refuses to send before flags 2 **and** 4 (flag 4 alone: "The lockbox code is in. The deployment log is not filed yet."), while Ward 3 is busy, before the recovery decision, and for about a minute after it (`relay_locked_aftermath`)
- [ ] On the paid and free-keys routes Doyle's Bay B death bark plays 60 s after the decision (caught up on entering the ward if missed; HaX texts it if Doyle is KO'd); the relay's ward status line says one died, one stable
- [ ] Debrief reflects: ransom choice (including Ghost's keys), exposure choice, `gary_protected`, Reeves outcome, `bernie_vouched`, `guard_knocked_out`, `val_caught_picking`, Raval / patient KOs, `advised_board_*` vs `paid_ransom`
- [ ] Credits: PATIENT DEATHS 1 on Ghost's keys, 1 on ransom, 2 on combined, 3 to 5 on offline-only (Bed 4 saved/lost, Bed 2 dead or not); WARD 3 PUMP line matching the outcome (no "cut before they used it" line); a DECISION line for the restore route and one for sent or not sent; GHOST'S FOOTHOLD on Ghost's keys; Gary "Sacked, then rehired" when exposed and unprotected; WRONG SUSPECT; a credit for a named-but-not-arrested Reeves. KO lines for Bernie, Kim, Gary, nurses, patients
- [ ] Credits play after the debrief closes and the game records as concluded
- [ ] Credits do **not** open right after the relay confirm; the debrief plays in full first, and `hear_debrief` ("Report back to Agent HaX") is the last task ticked
- [ ] Comms relay: choose "Not yet. I've people to see first." or step away from a confirm ("I'll step away from the relay for now."), close, reopen: the decision menu is offered again (no empty relay, no reload needed)
- [ ] Comms relay after deciding: reopening shows only "Read the send record." / "Close the relay."; the decision cannot be changed and does not re-trigger the debrief
- [ ] Ambush fallback: never name Reeves, close the relay; the ambush starts at once and exactly once. If it does not start, it begins by itself about 3 s after `awaiting_ambush` without leaving the boardroom (`night_security_supervisor`'s last mapping)
- [ ] Debrief `mission_3_setup` plays the Zero Day lines (214 hospitals, the invoice, target selection) on every route
- [ ] m03 carry-over: finish m02 with flag 2 found, start m03 importing m02: the briefing says "It's on the invoice you pulled at St. Catherine's"; a fresh m03 says "We found the invoice"; the WhiteHat line appears only if Kim's safe letter was taken
- [ ] Reload mid-debrief, then walk into any room: `hear_debrief` completes and the mission concludes

### Optional Path

- [ ] Hodan's bed-pack walk: on the paid, free-keys and combined routes she walks in from the Ward Link after the aftermath, barks once, leaves by the south door and is hidden; the staff-room Hodan is gone; none on offline-keys-only; none if Hodan is KO'd, `night_staff_attacked` is set or Ward 3 is busy; reload mid-walk leaves one sprite
- [ ] Doyle's empathy route states the safe code and completes `gather_pin_clues`; the cold route completes nothing
- [ ] Snag list and Kim's `escrow_safe` each complete `gather_pin_clues` on their own
- [ ] Kim's Signed Statement arrives once, from `protect_gary` or `board_coverup`, and lands in the notepad
- [ ] Val's notebook is reachable whichever Reeves question is asked first, lands in the notepad and fires `insider_evidence_partial`
- [ ] Bernie's Reeves breadcrumb (`observe_stranger` → `reeves_hours` → `reeves_confirmed`)
- [ ] Kim's `fire_drill` knot and Val's drill question as entries into the insider thread
- [ ] Kim's Safe (PIN 1987) holds the WhiteHat Security sales letter only (picking it up sets `whitehat_survey_found`, HaX texts once). The Zero Day invoice is not in the safe: it comes from Ghost's folder with flag 2 (`lore_zds_invoice_found`, task `find_zds_invoice` of aim `trace_the_sale`, HaX text 5 s later)
- [ ] Boardroom "Ransomware Incorporated Proposal": reading it sets `zds_proposal_read`; HaX texts once "Zero Day's paperwork, in the boardroom. Ghost's server should hold the matching invoice." only while the invoice (`lore_zds_invoice_found`) is not yet found
- [ ] Early lockbox route: submit flag 4 first, flag 2 never. The Emergency Comms Relay stays locked and says the deployment log is not filed; HaX's hub says the same. Submitting flag 2 opens the relay
- [ ] Flags 2 and 4 both need root on the backup server (both files sit in `/root/.ghost_ops/`); flag 4 is encoded and follows "LOCKBOX CODE:"
- [ ] After Ward 3's Bed 2 patient dies, a drawn curtain (`ward_bed2_curtain`) covers her bed, and it is still there after a reload
- [ ] IT Filing Cabinet → Kim's Reply of 21 May, CryptoSecure document
- [ ] Sealed Equipment Case → PIN Cracker (three tries, Mastermind-style feedback) + ENTROPY Asset Tag
- [ ] Ghost's contacts: device pickup (HaX points to it 14 s after flag 2 if untaken; late pickup greeting), ProFTPD (a text at 9 s, not a bark), pin-cracker taken, database, recovery console video call (before the choice), offline-keys text. Flags 2 and 3 and the offline-keys Ghost texts arrive whether or not the device was taken
- [ ] Ghost's deal (`ghost_deal_accepted`) unlocks the console's Ghost source; using it sets `ghost_keys_used` and the debrief's `ghost_keys_outcomes`
- [ ] Naming the insider: wrong names to HaX get pushed back; Reeves' name (to HaX or to his face) completes `unmask_identify`
- [ ] All eight HaX field guides deliverable on request (the info-leak note only after the pin-cracker)

### Edge Cases

- [ ] **KO every NPC in turn** and confirm the mission still completes: Bernie (`sign_in_at_reception`), Kim (`meet_dr_kim`), Gary (`talk_to_gary` + handler completes `obtain_password_hints`), Doyle (`gather_pin_clues`; `talk_to_ward_nurse` also completes on her first hub line after the strike), Val (her key drops; the door also picks), Raval (`raval_ko`, Doyle still barks), a patient (HaX reacts; debrief line)
- [ ] Reach Gary by picking the IT door **without ever speaking to Bernie**, then return to her after the burn: her `first_meeting` opens on the cover-burn branch and still completes `sign_in_at_reception`
- [ ] Leave Gary via "Nothing yet. I'll come back.": `talk_to_gary` stays open, no burn, no card; coming back plays his return line from `gary_waiting` (not on the way out), and "I need into the server room." still hands over the card (checked in game 1154)
- [ ] Accuse Gary and push (`accuse_gary_push`): only offered once `gave_keycard` is true, so the server room is never stranded
- [ ] Accuse Kim and push: she goes hostile after `meet_dr_kim` has already completed
- [ ] Reach the Boardroom before the VM work is done: the comms relay shows `relay_locked_investigation`
- [ ] Complete the VM work but not the recovery decision: the relay shows `relay_locked_incident`
- [ ] Make the restore choice and open the relay at once: it shows `relay_locked_aftermath` until `restore_aftermath_shown` (about 60 s)
- [ ] Never name Reeves: the relay sets `awaiting_ambush`, the ambush plays (no fight), then the debrief; the credits show him walked out. Reload between the relay and the ambush: the next room entry ends the mission
- [ ] Solve the safe from the plaque alone: `crack_safe_pin` and `gather_pin_clues` both complete and "The Emergency Store Safe" finishes (checked in game 1153)
- [ ] Read the handover board before any other evidence: `unmask_gather_evidence` completes and only the board's HaX text arrives (checked in game 1153)
- [ ] Read the ward EHR terminal before any other screen: `decode_ransomware_note` completes (checked in game 1154)

---

## Decision-Weight Beats (implemented 2026-08-18)

Enacted-consequence layer on the ward and the endgame. To QA:

- [ ] **Bed 2 is now a strike, not an ambient decline:** after flag 4 the Ghost strike (section above) is the main Bed 2 beat. The old `bed2_ambient_drift` timer (about 600 s, drops her to distressed) runs only when no hijack happened. Mrs Hargreaves dies only on the offline-only route (`bed2_late_decline`) after an arrest the player knew about and was warned of; fast routes never kill her.
- [ ] **Fast recovery (ransom 30 min / combined 4 h):** `ward_recovering` flips the ward: EHR terminal, Emergency Ops Board, Backup Power Indicator and Bed 4 ventilator panel all show "restoring"; patients, both nurses and Ms Chen voice relief. Bed 4 is never at risk.
- [ ] **Slow recovery (offline keys, 8 h):** `slow_path_window_open` fires. Mr Pryce (Bed 4) drops to distressed and a **visible countdown** ("Bed 4 — critical", 100 s) appears, then "Bed 4 — failing" (45 s). Nurse Raval abandons her patrol for Bed 4; Sister Doyle and Ms Chen call for help.
  - [ ] **Manual save:** talk to Mr Pryce during the window → "Switch to manual ventilation" → `bed4_manually_stabilised`, state → attended, countdown clears, Chen acknowledges.
  - [ ] **HaX pointer:** 2.5 s after the choice HaX texts that Bed 4 is alarming and sends the player to the ward; the boardroom pointer waits until Mr Pryce is stabilised (4 s) or dies (6 s).
  - [ ] **No intervention:** if the window lapses, `patient_bed4_deceased` → ventilator flatline, Chen's grief bark, and the debrief names him.
  - [ ] The countdown must NOT appear before the offline path is chosen, and must count from that moment.
- [ ] **Bedside states after the decision (patients and nurses).** Talk to each in turn once the route is chosen, on every route. Lines are said once; a second talk gives the two choices or the fallback.
  - [ ] **Dr Kim, decision conversation:** after the decision, leave and reopen Dr Kim. She goes to her hub; "I'll answer properly now" is gone and the advice cannot be given late.
  - [ ] **Paid and free keys (screens back):** Nurse Raval: "Screens are coming back a bed at a time. I'm checking each one by hand till they all are." Mr Pryce, first talk: the monitor above him is lit ("Narrator: His eyes go to you, then to the screen."), the choice "I am. Your screen's back, and the desk can see you again." gets "That nurse... can sit down now."; later talks "...screen's back. Good." Mrs Hargreaves: "...there's me screen. There it is." (first talk and hub), with no "can't see me screen" line and no "Your machine's still running. We're getting the screens back." choice. Ms Chen: "The screens are back all down the row. I can stop watching them for the nurses."
  - [ ] **Combined (four hours, screens still dark):** Nurse Raval: "Four more hours on paper, they're saying. Obs by hand every fifteen minutes till then." Mr Pryce: "Four hours... right." Ms Chen: "Four more hours on paper, I'm told. I shall keep watching for them." Mrs Hargreaves keeps her dark-screen lines ("...can't see me screen. Sister says it's down."). No "ward recovering" bark plays for Bed 2 or Bed 5 on this route.
  - [ ] **Offline-only (eight hours):** Mr Pryce bagged: Raval is on his bag: "I've got Mr Pryce. I'm breathing for him, so I'm going nowhere. You get on." (or, if Mrs Hargreaves has died, "Mrs Hargreaves has died. I'm breathing for Mr Pryce and I'm not letting go of him."). Mr Pryce says nothing: "The bag is breathing for Mr Pryce now, one squeeze at a time. He lifts two fingers off the blanket." (no "can't speak round the mask" sentence). Ms Chen: "The nurse is still breathing for Mr Pryce by hand. I'm told it is eight more hours." Mrs Hargreaves keeps her dark-screen lines.
  - [ ] **Nurse Raval at Bed 4 after a reload (offline route):** bag Mr Pryce, reload the page, enter the ward. Raval walks to Bed 4 and stays there; talk to her and she gives the bag line above. Repeat with the ward unloaded at the decision (decide in the server room, then bag him). Re-entering the ward while she is already at the bed must not make her jitter or leave. A knocked-out Raval or a deceased Mr Pryce must not send her.
  - [ ] **Mr Pryce dead:** Raval "Mr Pryce has died. I couldn't hold him on my own. I've the rest still to check." (with Mrs Hargreaves dead too: "Mr Pryce has died, and Mrs Hargreaves after him. I can't talk about it and do my round."). Ms Chen: "They have drawn Mr Pryce's curtain. I heard his alarm from start to finish." (both: "Mr Pryce, and now Mrs Hargreaves. Both curtains are drawn. I watched it happen from here.")
  - [ ] **Bed 2 arrested then revived, then the decision:** Raval says once "We got Mrs Hargreaves back. Her pump cut its own dose, so I'm checking pumps by hand as well now." (without an arrest: "Mrs Hargreaves is steady again. Her pump cut its own dose, so I'm checking pumps by hand as well now."), then the route line on the next talk; before the decision her later talks fall to "If it's the computers you're here for, get on with it." Ms Chen says once "They brought Mrs Hargreaves back. I watched them do it. Please finish this quickly." and this line is still reachable after a decision. Without an arrest: "They caught Mrs Hargreaves in time. I have never seen Sister move that fast." (Sister Doyle knocked out: "They caught Mrs Hargreaves in time. Thank goodness somebody got there."). None of these plays when Mrs Hargreaves has died.
  - [ ] **Mrs Hargreaves dead:** Ms Chen: "Mrs Hargreaves has died. They have drawn her curtain. Mr Pryce is still breathing because of you." (if he was bagged). Raval, on his bag, uses her "Mrs Hargreaves has died. I'm breathing for Mr Pryce and I'm not letting go of him." line. Sister Doyle's "How are you managing without the systems?" and the offline-keys topic are gone; her "How long can you keep this up?" is gone after any decision. HaX's "I need the offline backup keys" choice and the PIN-safe hints are gone after the decision, and the "Ghost just reached out to me" topic is gone once flag 4 is in.
  - [ ] **During the strike:** Mr Pryce says only "...not me. Bed 2. Go."; Ms Chen "Not now. Mrs Hargreaves is in trouble. Go and help them."; Raval "Bed 2's going. Out the way."; Mrs Hargreaves "Dizzy, love. Something's wrong."
- [ ] **Ghost's paid line:** on the paid route Ghost says "Paid. The keys are already on their way. Their monitors will be back within the half hour."
- [ ] **Debrief reconciliation:** ransom = 1 fatality (one of Bay B's two); combined = 2 (no funding); Ghost's keys = 1 (plus the foothold); offline = 3 to 5 (Bay B's two and one Renal patient, plus Mr Pryce unless bagged, plus Mrs Hargreaves once her fate is settled), with a named Bed 4 line for save vs death (and a separate line if the player struck him). The credits match (`slow_deaths()` in the debrief and the credits conditions use the same Bed 2 test).
- [ ] **Kim word-kept live text:** ~9 s after the ransom decision, a handler text reflects what the player advised Kim vs what happened (four combinations; none if Kim was never advised; suppressed if `dr_kim_ko`). Must land after Ghost's recovery-console call starts, not interrupt it.
- [ ] **Evidence scales:** sending sends extra [SENT] lines and a stronger closing line if the ZDS invoice, the manifesto or an exposed Reeves were found; the base package and `#complete_task:decide_hospital_exposure` always fire.
- [ ] **Reeves ambush:** never naming Reeves → he confronts the player at the comms relay and walks out; the debrief waits for it.

## Regression invariants (must survive further changes)

- [ ] **Critical path stays 4 hops** and `concludeRequires` stays the four flag tasks. Mission completion is never gated on a timer, patient global or story task.
- [ ] **Comms-relay gates intact:** send refused before `backdoor_fully_exploited` (`relay_locked_investigation`), while `bed2_ward_busy` (`relay_locked_ward`), before `ransom_decision_made` (`relay_locked_incident`) and before `restore_aftermath_shown` (`relay_locked_aftermath`).
- [ ] **`#complete_task:decide_hospital_exposure` still fires on both relay choices**, and `mission_complete` is set either by the relay or by the ambush (or a backstop) -- never both in one pass.
- [ ] **Reeves `setVisible:false`** on the non-hostile arrest path and on `insider_asset_escaped` (the ambush is a walk-out now, so there is no fight to delete).
- [ ] **Every route past Val** (talk, vouch, pick, KO) completes `regain_freedom_of_movement` on entering the Security Office, and only Bernie's vouch and Val's clearance set `cover_restored`.
- [ ] **Ghost's `on_recovery_console` fires before any restore is chosen** (console use after the manifest), and the Ghost source stays greyed until the deal is accepted.
- [ ] **All NPC KO fallbacks** still complete their tasks; nurse/patient/Kim/Gary reactions are guarded on the relevant `*_ko` so a downed NPC never speaks.
- [ ] **No path ends the mission while `bed2_ward_busy`:** the comms relay is held and the console cannot confirm, so no restore or ending lands mid-strike.
- [ ] **The strike never blocks the VM chain:** it sets no task, locks no aim, and `concludeRequires` is unchanged.
- [ ] **Trailing Ink tags** (Gary's blame route, Kim's statement) keep firing: if a tag moves below the last line of a knot, check it still runs.

## Reconciliation: walkthrough step to source (and to the dungeon graph)

Graph checked: `dungeon_graph.md` Puzzle Graph and `dungeon_graph.json` at `32e072ac16` (108 nodes). The 6 December rework changed the field kit, lockbox and relay wiring and the graph was not regenerated, so node names for the lockbox, the Spare Network Port and the relay below are the old ones until the next validator run. Pump, Port 17 and console-hold objects are timer and global driven, so they have **no graph node by design** (the graph shows lock-and-key dependencies only). Those rows are marked "no node".

| Doc step | Scenario / ink source | Graph node | Status |
| --- | --- | --- | --- |
| 1 Briefing, `arrive_at_hospital` | `m02_opening_briefing.ink` `#unlock_aim:infiltrate_hospital`; task `enter_room` | `reception_lobby` | covered |
| 5 Bernie sign-in and key | `m02_npc_receptionist.ink` `offer_key`; `taskOnKO` | `npc_bernie_nwosu`, `action_sign_in_at_reception`, `it_department_override_key` | covered |
| 7–8 Ward, Doyle | `enter_room hospital_ward`; `m02_npc_ward_nurse.ink` `ward_tour`, `stakes`, `timeline` | `hospital_ward`, `npc_sister_doyle`, `action_talk_to_ward_nurse` | covered |
| 9 Val patrol | `m02_npc_security_guard.ink` `first_encounter` | `npc_val_okonkwo` | covered |
| 10 Handover board, snag list, lanyard, night staff | board and list `onRead`; `m02_npc_ernesto_bautista.ink`, `m02_npc_hodan_warsame.ink` | `night_handover_board`, `estates_audit_snag_list`, `spare_contractor_lanyard`; staff NPCs have no node | covered / night staff: no node (ambient) |
| 11 Kim | `m02_npc_sarah_kim.ink` `first_meeting` (task at the top, `#unlock_aim`); `access_problem` (badge) | `npc_dr_sarah_kim`, `action_meet_dr_kim`, `dr_kim_s_desk_diary` | covered |
| 12 IT door | `unlock_room it_department` | `door_it_department`, `it_department_override_key`, `lock_pick_kit` | covered |
| 13 Ransom screens | five `onRead` terminals, `decoded_ransomware_note` | `reception_workstation_encrypted`, `infected_terminal`, `cto_workstation_encrypted`, `security_desk_terminal_encrypted`, `ehr_terminal_offline` | covered |
| 14 Planted Network Device | `ghost_terminal_device` pickup, `ghost_device_taken`; HaX idx 113 | `planted_network_device` | covered |
| 15 Gary, keycard, radio beat | `m02_npc_gary_whitlock.ink` `the_ask`, `hub`, `defensive_hub` (`radio_burn_heard`); `taskOnKO` | `npc_gary_whitlock`, `server_room_keycard`, `action_social_engineer_gary` | covered; radio beat: no node (dialogue only) |
| 16–19 Password list, workstation, cabinet, scapegoating | `password_hints_found`; `gary_evidence_recovered`; `learn_about_scapegoating` ink tags | `gary_s_password_list`, `lock_gary_workstation`, `lock_it_filing_cabinet`, `gary_s_email_archive_warning_7_of_7` | covered |
| 20 Cover burn | handler on `objective_task_completed:talk_to_gary` (`cover_burned`, `unlockAim cover_compromised`); `room_entered:staff_room` | none (event mapping) | no node (deliberate) |
| 21 Past Val | `val_opens_office`, `bernie_vouches`, `on_lockpick_used`, KO key | `door_security_office`, `action_val_opens_office`, `key_cabinet_empty` | covered |
| 22 Server room | `rfid` lock, `enter_room server_room` | `door_server_room`, `server_room` | covered |
| Z0–Z4 Zero Day trail | briefing `#unlock_aim:trace_the_sale`; flag-2 mapping (`lore_zds_invoice_found`, `find_zds_invoice`); `zds_proposal_read`; `whitehat_survey_found`; m03 `importGlobals` | none checked (regenerated graph not re-read) | covered by source; graph not re-read |
| 38b Hodan bed pack | NPC `hodan_bedpack`, `m02_npc_hodan_bedpack.ink`, `hodan_bedpack_walked` | none | no node (global driven) |
| 23a–27 Spare Network Port, VM flags 1–4 | `server_network_port` (`field_kit_connected`, `revealOnGlobal` on the console and drop-site); `flag_station_dropsite` rewards for flags 1–3 (crib sheet, deployment log, manifest); flag 4 via the ENTROPY Lockbox; handler `setGlobal` per flag | `vmch_submit_*`, `vmfl_submit_ssh_flag`, `vmfl_submit_proftpd_flag`, `vmfl_submit_database_flag`, `vmfl_submit_ghost_log_flag` | covered |
| 28 ENTROPY Lockbox | flag lock `entropy_staging_cache` (`hospital_backup_server:flag_4`); no longer `unlock_object` from the drop-site | `lock_entropy_staging_cache`, `entropy_staging_cache`, `entropy_key_material` | covered |
| 29 Rack note, case, cracker | `onRead`, pick the case, `pin_cracker_found` | `handwritten_note_taped_inside_the_rack`, `sealed_equipment_case`, `lock_entropy_field_case`, `pin_cracker`, `entropy_asset_tag` | covered |
| S1–S3 Strike set-up | timer `bed2_hijack_arm` (`startOnGlobal ghost_strike_go`), Ghost/HaX mappings | none | no node (global driven) |
| S4–S6 Register, monitor, charts, pump docks | objects in `hospital_ward` (`bed2_pump_dock`, `bed3_pump_dock`, `bed2_monitor`, charts, register) | none | no node (global driven) |
| S7 Port 17 | `it_department` Comms Cabinet, `port17_lead_seen` (before the strike), `ghost_clinical_cut` (during it) | none | no node (global driven) |
| S8 Arrest | timers `bed2_pump_window`, `bed2_revive` | none | no node |
| S10–S11 Holds | console `confirmBlockedWhen`; relay ink `relay_locked_ward` | `lock_hospital_recovery_console`, `lock_press_terminal` | covered (the hold itself is a runtime condition, no extra node) |
| 30–32 Safe | `gather_pin_clues` mappings; `locate_safe`; `crack_safe_pin` | `emergency_equipment_storage`, `lock_emergency_storage_safe`, `pin_locked_safe`, `offline_backup_encryption_keys`, `hospital_founding_plaque` | covered |
| 33–34 Insider evidence | `insider_evidence_partial` sources | `night_rota`, `val_s_pocket_notebook`, `night_handover_board`, `ransomware_incorporated_proposal` | covered |
| 35–37 Badge, naming, Reeves | `name_the_badge`, `name_him`, `insider_identified`; `m02_npc_asset.ink` | `night_security_post_log`, `drill_override_authorisation`, `supervisor_s_wall_safe` | covered; Reeves NPC/confrontation: no node |
| 38 Recovery console, Ghost's offer, Bay B aftermath | `backup_recovery` minigame (`needs`, `variants`; routes Tell Dr Kim to pay / Offline Keys (Store Safe) / Combined Recovery / Attacker's Free Keys); `m02_phone_ghost.ink` `on_recovery_console`, `on_console_again`, `mid_mission_contact`, `post_decision_contact`; timer `restore_aftermath` | `lock_hospital_recovery_console` | covered; Ghost scenes and aftermath: no node |
| 39–40 Boardroom door and Emergency Comms Relay | `pin 0417`; `m02_object_press_terminal.ink` (gates incl. `relay_locked_aftermath`) | `door_conference_room`, `lock_press_terminal` | covered |
| 41 Debrief and credits | `m02_closing_debrief.ink`; scenario `credits` block | none | no node (end state) |

Graph nodes with no walkthrough step: the kiosks (`lock_reception_kiosk_1`, `lock_reception_kiosk_2`) and optional flavour containers, all marked optional in the graph. No dependency on the critical path is missing. Open items, not blockers: the credits DECISION entries have no unconditional fallback (validator suggestion 26, left for review), and the strike texts are only verified against source here, not by a fresh browser run.

---

## Development Status

| Component                     | Status                                             |
| ----------------------------- | -------------------------------------------------- |
| Ink (18 files)                | Recompile after edits; 0 failures expected         |
| Scenario schema               | ✅ Passes (validator 2026-12-08 on the m02 batch merge: 0 errors, 42 warnings) |
| Room layout geometry          | ✅ No world-space overlaps                          |
| Dungeon graph                 | ✅ 4-hop critical path                              |
| VM (`hospital_backup_server`) | ⚠️ Flag order must match the `flags` block exactly |

### Console commands for manual testing

Field kit and relay globals worth watching: `field_kit_connected`, `port17_lead_seen`, `bay_b_death_told`, `restore_aftermath_shown`. Batch globals worth watching: `lore_zds_invoice_found`, `whitehat_survey_found`, `zds_proposal_read`, `hodan_bedpack_walked`, `bay_b_cr_death`. Strike globals worth watching: `ghost_strike_go`, `bed2_crisis_live`, `bed2_ward_busy`, `bed2_pump_isolated`, `bed3_pump_isolated`, `ghost_clinical_cut`, `bed2_saved_at_bed`, `bed2_arrested`, `bed2_back`, `bed2_arrest_known_at_decision`, `bed2_warning_seen`, `patient_bed2_deceased`. Pass 4 globals worth watching: `val_opened_office`, `val_caught_picking`, `reached_security_office`, `ghost_offer_made`, `ghost_deal_accepted`, `ghost_keys_used`, `awaiting_ambush`, `insider_ambushed`, `patient_assaulted`.

```javascript
// Skip the field kit step (shows the Kali console and drop-site)
window.gameState.globalVariables.field_kit_connected = true;
window.eventDispatcher.emit('global_variable_changed:field_kit_connected', { name: 'field_kit_connected', value: true });

// Jump the cover burn
window.gameState.globalVariables.cover_burned = true;
window.eventDispatcher.emit('global_variable_changed:cover_burned', { name: 'cover_burned', value: true });

// Inspect an NPC's saved conversation state
window.npcConversationStateManager.getNPCState('gary_whitlock');

// Start the Ghost strike without the VM (sets flag 4's globals, then the strike timer arms)
window.gameState.globalVariables.ghost_strike_go = true;
window.eventDispatcher.emit('global_variable_changed:ghost_strike_go', { name: 'ghost_strike_go', value: true });

// Reset a conversation for re-testing
window.npcConversationStateManager.clearNPCState('receptionist');
```

---

*Run `/scenario-design-review` for full objectives scaffolding analysis.*
