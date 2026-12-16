# Mission 2: Ransomed Trust - Objectives

> Rewritten 2026-12-05 from `scenario.json.erb` and `ink/*.ink` at head `32e072ac16` (branch `feat/m02-story-rework`), then brought up to date on 2026-12-06 for the playtest 2 story rework (field kit and Spare Network Port, lockbox for flag 4, relay hold, port 17 lead hidden until the strike, new route names and death totals). The first-version doc (5 objectives, 15 tasks, SSH-hint flags, the Emma2018 password) is gone. Where this file and `scenario.json.erb` disagree, the scenario wins. Step-by-step play is in `TESTING_WALKTHROUGH.md`.

**Total:** 9 aims, 31 tasks (5 optional). The ninth aim is `trace_the_sale` ("Who Sold Ghost This Hospital"): unlocked by the briefing's `#unlock_aim`, one task `find_zds_invoice` (type `custom`), completed by the `lore_zds_invoice_found` mapping when flag 2 is accepted. It is not part of `concludeRequires`, and the Emergency Comms Relay needs flag 2 as well as flag 4. Every task id below is the `taskId` in the scenario.

**Status** is the state at the start of the mission. **Completes when** is the in-world trigger: a scenario event mapping, an `onRead`/`onPickup` handler, or an ink `#complete_task` tag. "KO fallback" means the NPC's `taskOnKO` ticks the task if the player knocks them out instead of talking.

The Ghost strike on Ward 3 (Bed 2's pump) is **not an aim**. It arms after flag 4 and is driven by timers and globals (last section), so the aim list is the same however it plays out.

## Aim flow

```
 infiltrate_hospital (active at start)
        |  #unlock_aim from Bernie or Kim (formally aimCompleted)
        v
 access_it_systems --- talk_to_gary completes ---> cover_burned set
                                                        |
                                                        v
                                               cover_compromised
                                                        | aimCompleted
                                                        v
                                         exploit_entropy_backdoor (VM, 4 flags)
              +-------------------------------+------------------------------+
              v                               v                              v
   unmask_inside_asset            identify_inside_asset            restore_hospital_systems
 (insider_evidence_partial        (insider_badge_id_found,         (aimCompleted
  or flag 2)                       i.e. flag 4)                     exploit_entropy_backdoor)

 recover_offline_keys: opened by escrow_safe_known (a story gate, not an aim gate); parallel
```

Required for the ending: only the four VM flag tasks (`concludeRequires.tasksCompleted`: `submit_ssh_flag`, `submit_proftpd_flag`, `submit_database_flag`, `submit_ghost_log_flag`). Story tasks cost score when unfinished and never withhold the ending.

---

## Aim 1: Get Signed In (`infiltrate_hospital`)

**Status:** active at mission start, after the opening briefing (`#unlock_aim:infiltrate_hospital`).
**Description:** You're the consultant Dr Kim asked for. Get signed in at reception, then through Ward 3 to IT.

| Task | Opt | Type | Completes when |
| --- | --- | --- | --- |
| `arrive_at_hospital` Arrive at St. Catherine's reception | | enter room `reception_lobby` | Game load (the player starts there) |
| `sign_in_at_reception` Get yourself signed in by Bernie on the night desk | | NPC conversation, Bernie | Bernie's `offer_key` knot, which also fires `#unlock_aim:access_it_systems`. KO fallback |
| `meet_dr_kim` Optional: see Dr Kim, the CTO who asked for you | yes | NPC conversation, Kim | The top of Kim's `first_meeting` knot, so any route through the meeting counts (also `#unlock_aim:access_it_systems`). KO fallback |
| `assess_the_ward` See the ward for yourself | | enter room `hospital_ward` | First entry to the Patient Ward |
| `talk_to_ward_nurse` Speak to Sister Doyle about what the outage is costing her | yes | NPC conversation, Doyle | Doyle's `ward_tour` or `stakes` knot, or her first hub line after the strike if the player never spoke to her before it |

**Gates and locks:** none on the rooms in this aim. Bernie withholds the IT override key from a rude player (`bernie_influence <= 0`); Kim's countersigned badge taken back to Bernie gets it. Kim's office is unlocked.
**Aim completes when:** `arrive_at_hospital`, `sign_in_at_reception` and `assess_the_ward` are done (the other two are optional).

---

## Aim 2: Get Into IT (`access_it_systems`)

**Status:** locked. `unlockCondition: aimCompleted infiltrate_hospital`, but opened early by `#unlock_aim:access_it_systems` from Bernie's `offer_key` or Kim's `access_problem`.
**Description:** The IT department is on a mechanical override key. Gary Whitlock is in IT, and his card is the only one that still opens the server room.

| Task | Opt | Type | Completes when |
| --- | --- | --- | --- |
| `open_it_department` Get through the IT department door | | unlock room `it_department` | The door opens, by Bernie's override key or by picking it |
| `talk_to_gary` Work Gary Whitlock for the server room keycard | | NPC conversation, Gary | The card changes hands, by any of the rapport, transaction, reluctant, blame or leverage routes. Walking away completes nothing. KO fallback |
| `obtain_password_hints` Get the admin login for the backup server | | manual | Reading Gary's Password List (`password_hints_found`) or Gary KO (handler). No Gary route completes it by dialogue |
| `decode_ransomware_note` Read an encrypted terminal screen and identify who you are up against | | manual | Reading any one of the five encrypted terminals (reception, ward EHR, IT, CTO, security); sets `decoded_ransomware_note` |
| `learn_about_scapegoating` Make sure Gary doesn't take the blame for this | yes | manual | Locked at start; unlocked from Gary's or Kim's ink. Completes on Gary's `email_reaction` or `tell_him_about_board`, or Kim's `protect_gary` or `board_coverup` (sets `gary_protected`) |
| `investigate_gary_office` Get into the IT filing cabinet | yes | manual | Picking up Warning 7 of 7 from the cabinet (`gary_evidence_recovered`) |

**Gates and locks:** IT door (`key`, `it_override_key`, pickable). Gary's workstation (password lock, optional). IT filing cabinet (key lock, pick it; Gary's `on_cabinet_picked` catch fires once if he is conscious and the player holds no key). Gary refuses his lanyard below influence 15.
**Aim completes when:** `open_it_department`, `talk_to_gary`, `obtain_password_hints` and `decode_ransomware_note` are done.

---

## Aim 3: Somebody Pulled Your Booking (`cover_compromised`)

**Status:** locked. `unlockCondition: globalVariable cover_burned`; the burn handler also calls `unlockAim`, so the player never opens it.
**Description:** Your name was already crossed out of the desk log. Now security has been told no consultant was booked tonight, you are off the visitor system, and Val Okonkwo is standing between you and the server room. Get past her, and start asking who made that call.

| Task | Opt | Type | Completes when |
| --- | --- | --- | --- |
| `cover_burned_notified` Read HaX's warning about your booking | | manual | The burn handler, which fires on `objective_task_completed:talk_to_gary`: sets `cover_burned`, unlocks the aim, completes this task. HaX's first text lands at 4 s ("Someone just rang the security desk..."); the second waits for `room_entered:staff_room` |
| `regain_freedom_of_movement` Get past Val at the security office | | manual | The first `room_entered:security_office` after the burn (sets `reached_security_office`), by any route: Val opens it, Bernie vouches, picking in her blind window, or her key off a KO |
| `access_server_room` Reach the server room, through Val's Security Office | | enter room `server_room` | First entry to the Server Room |
| `tell_val_findings` Tell Val what you found | yes | manual | Locked at start. Unlocked once `cover_restored` is true and either `backdoor_fully_exploited` or `insider_identified` is true (any order). Completes in Val's `report_back` knot, or `reeves_vindicated` when `cover_restored` and not yet reported (sets `val_reported_back`) |

**Gates and locks:** Security Office door (`key`, `security_office_key`, easy: Val opens it, holds the key, or the player picks it while she is at the east end). Server Room door (`rfid`, `server_room_keycard`, Gary's card: no pick, no badge). `cover_restored` is set only by Bernie's vouch or Val's clearance; picking past her or knocking her out leaves the credits on COVER BURNED. After the burn Val patrols faster with shorter dwells and opens `cover_challenge` herself on the first corridor entry. Gary's radio beat (Security control reporting the missing booking) plays in his ink while the player lingers after the card.
**Aim completes when:** `cover_burned_notified`, `regain_freedom_of_movement` and `access_server_room` are done.

---

## Aim 4: Turn Their Backdoor Around (`exploit_entropy_backdoor`)

**Status:** locked. `unlockCondition: aimCompleted cover_compromised`.
**Description:** ENTROPY came in through the neglected backup server. Go in the same way and take everything they left behind.

The VM aim. Flags 1 to 3 are `submit_flags` tasks against the SAFETYNET Drop-Site Terminal on `hospital_backup_server`; flag 4 is typed into the ENTROPY Lockbox in the rack instead (the lockbox's `completesTask` ticks `submit_ghost_log_flag`). The Kali Console and the drop-site are hidden until the player plugs the SAFETYNET Field Kit (in the starting inventory) into the **Spare Network Port** on the server room's back wall (`field_kit_connected`; the kit stays in the inventory and a second click says it is already connected). Flags are referred to by number only; the VM steps are in `VM_INTEGRATION.md`.

| Task | Opt | Status | Completes when |
| --- | --- | --- | --- |
| `submit_database_flag` Map the backup server and submit the flag left in its public files (flag 3) | | active | Flag 3 submitted. Drop-site reward: the Verified Restore Manifest goes into the inventory. Sets `flag_database_submitted` |
| `submit_ssh_flag` Get a foothold on the backup server and submit the SSH flag (flag 1) | | active | Flag 1 submitted. Drop-site reward: Gary's Recovery Crib Sheet. Sets `flag_ssh_submitted`, offers the field guides, unlocks `submit_proftpd_flag` and `submit_ghost_log_flag` |
| `submit_proftpd_flag` Exploit the ProFTPD backdoor and submit the flag (flag 2) | | locked until flag 1 or flag 3 | Flag 2 submitted. Drop-site reward: the Equipment Deployment Log. Sets `flag_proftpd_submitted`; opens aim 5 and completes `unmask_db_window` and `unmask_gather_evidence` |
| `submit_ghost_log_flag` Recover Ghost's operational log and use its code on the ENTROPY lockbox (flag 4) | | locked until flag 1 or flag 3 | Flag 4 typed into the ENTROPY Lockbox, which opens. Sets `flag_ghost_log_submitted`, `backdoor_fully_exploited`, `network_isolated`, `insider_badge_id_found`, starts the Ghost strike (`ghost_strike_go`). The lockbox holds Ghost's Key Drive |

**Gates and locks:** the VM Access Terminal and flag station (Server Room); the Spare Network Port (needs the SAFETYNET Field Kit); the ENTROPY Lockbox (`flag` lock, opens on flag 4); the optional Sealed Equipment Case (pick it) holding the PIN Cracker and ENTROPY Asset Tag; the ROT13 rack note (CyberChef, optional).
**Aim completes when:** all four flag tasks are done. That opens the Ghost strike, Put A Name To The Badge's naming step and Bring The Wards Back.

---

## Aim 5: Someone On The Inside (`unmask_inside_asset`)

**Status:** locked. `unlockCondition: globalVariable insider_evidence_partial`; flag 2 also opens it. Parallel, not required for the ending.
**Description:** Ghost had help. Somebody on St. Catherine's staff has been working for ENTROPY, with the run of the building at night. Find out how they let Ghost in.

| Task | Opt | Type | Completes when |
| --- | --- | --- | --- |
| `unmask_gather_evidence` Find evidence that someone on staff is working for ENTROPY | | manual | Any source that sets `insider_evidence_partial`: Night Handover Board, Night Rota, Boardroom proposal, Val's notebook or drill question, Kim's `fire_drill` knot, ENTROPY Asset Tag, Supervisor's Wall Safe form (Drill Override Authorisation); or flag 2 |
| `unmask_db_window` Find out how they let ENTROPY in | | manual | Flag 2 submitted (HaX quotes Ghost's deployment log) |

**Aim completes when:** both tasks are done. In practice flag 2 finishes it.

---

## Aim 6: Put A Name To The Badge (`identify_inside_asset`)

**Status:** locked. `unlockCondition: globalVariable insider_badge_id_found` (flag 4). Parallel, not required for the ending.
**Description:** Ghost's own log names a single badge inside St. Catherine's. Work out who carries it.

| Task | Opt | Type | Completes when |
| --- | --- | --- | --- |
| `unmask_ghost_badge` Recover the badge number from Ghost's operational log | | manual | Flag 4 submitted (badge SC-4471; the log gives no name) |
| `unmask_identify` Find whose badge SC-4471 is, and name them -- to HaX, or to their face | | manual | The player names the right person: HaX's hub "I know whose badge SC-4471 is" (`name_the_badge`, then a reason), or Reeves' `name_him` once `inspected_asset_post`. Sets `insider_identified`. A backstop mapping completes it on any other setter |

**The deduction chain** (no required step names him; the optional Supervisor's Wall Safe form, PIN-cracker only, does): Night Handover Board (Friday's drill ran on a security override) > flag 4 (badge SC-4471) > Night Rota (Val is SC-2208; the Estates note says "Still no G. REEVES on this") > Boardroom Night Security Post Log (SC-4471 stands the comms post; `inspected_asset_post`) > name Graham Reeves. The Boardroom door PIN `0417` comes from Kim's Desk Diary. Optional: the Supervisor's Wall Safe (security office, PIN `5829`, cracker only) holds the Drill Override Authorisation form "Requested by: G. REEVES, Night Security Supervisor"; reading it sets `insider_evidence_partial`, `reeves_known` and `reeves_safe_opened`. Naming Val is the red herring (`accused_wrong_suspect`, WRONG SUSPECT credit).
**Aim completes when:** both tasks are done. If the player never names Reeves, the press terminal sets `awaiting_ambush` and the walk-out ambush ends the mission with him escaped.

---

## Aim 7: The Emergency Store Safe (`recover_offline_keys`)

**Status:** locked. `unlockCondition: globalVariable escrow_safe_known`. Parallel, not required for the ending; needed only for the offline-only and combined restores.
**Description:** Bernie says the hospital's offline decryption keys are in a keypad safe in the Ward 3 store. Open it.

`escrow_safe_known` is set by flag 1's handler, the Estates snag list or Kim's escrow answer (`found_safe_pin_clue`), HaX's PIN-safe hint, interacting with the safe, or opening it.

| Task | Opt | Type | Completes when |
| --- | --- | --- | --- |
| `locate_safe` Find the PIN safe in the emergency store | | enter room `emergency_equipment_storage` | First entry to the Emergency Store (east end of the ward; the room id is unchanged) |
| `gather_pin_clues` Work out the four-digit override code | | manual | Estates Audit Snag List, Kim's `escrow_safe` knot, Doyle's empathy `timeline` route, Doyle KO, or opening the safe by any route |
| `crack_safe_pin` Open the safe | | unlock object `emergency_storage_safe` | The safe opens (PIN `1987`, the founding year on the reception plaque, or the PIN Cracker). Reading the Offline Keys inside sets `offline_keys_recovered` |

**Gates and locks:** PIN-Locked Safe (`pin`, `1987`).
**Aim completes when:** all three tasks are done.

---

## Aim 8: Bring The Wards Back (`restore_hospital_systems`)

**Status:** locked. `unlockCondition: aimCompleted exploit_entropy_backdoor`. The conclusion aim.
**Description:** Choose how St. Catherine's recovers, and live with what it costs.

| Task | Opt | Status | Completes when |
| --- | --- | --- | --- |
| `initiate_backup_recovery` Choose a restore method at the Hospital Recovery Console | | active | A route is confirmed (`backup_restore_initiated`) |
| `make_ransom_decision` Decide whose keys bring the wards back | | active | The same confirm (`backup_recovery_source`, `ransom_decision_made`) |
| `decide_hospital_exposure` Decide what goes out on the comms relay | | locked | Unlocked after `make_ransom_decision`, except on the offline-only route, where it waits until Bed 4 is stabilised or lost. Completes on either choice (send or send nothing) at the Boardroom Emergency Comms Relay |
| `hear_debrief` Report back to Agent HaX | | active | The last line of the closing debrief (`#complete_task:hear_debrief`, before `#complete_mission`). Backstop: the next `room_entered` after a reload mid-debrief |

**Gates and locks:**
- **Recovery Console** (server room, `backup_recovery`). Three key slots: Verified restore manifest (item, flag 3 reward), Offline keys (`offline_keys_recovered`), Attacker's key drive (the Ghost's Key Drive item, from the lockbox). Routes: Tell Dr Kim to pay (manifest), Offline Keys (Store Safe) (manifest + offline keys), Combined Recovery (all three), Attacker's Free Keys (manifest and `ghost_deal_accepted`). The console says "the attacker", never Ghost or ENTROPY, and each route ends "Expected deaths: N." (1, 3 to 5 or 4 to 5 once Bed 2 has arrested, 2, 1).
- **Ward busy hold:** while `bed2_ward_busy` the console refuses to confirm ("Ward 3 first. The restore can wait until the ward is safe."), Ghost's console offer does not fire, and the press relay is held.
- **Emergency Comms Relay** (Boardroom door PIN `0417`): needs `backdoor_fully_exploited`, `ransom_decision_made` and, after a route is chosen, `restore_aftermath_shown` (the 60 s ward beat). Otherwise `relay_locked_investigation`, `relay_locked_incident` or `relay_locked_aftermath` ("Restore started. The incident desk is taking a report from every ward."). One send to 43 other trusts and 14 press contacts, or nothing.
- **Ending:** the closing debrief runs on `mission_complete`; closing it plays the credits.

**Aim completes when:** all four tasks are done, which happens only on the last line of the debrief.

---

## Ghost strike on Ward 3 (no aim; timer and global driven)

Trigger: flag 4 sets `ghost_strike_go`. HaX texts at 1.5 s (badge SC-4471, staging cache open). The `bed2_hijack_arm` timer (5 s, waits for idle) then sets `bed2_crisis_live`, `bed2_ward_busy` and `bed2_pump_hijacked`, unless the ward nurse or Bed 2 is KO'd, the clinical lead is already cut (`ghost_clinical_cut`), or an ambush or the mission end is under way. Ghost: "You read my log. One pump on Ward 3 is mine now. So are the lights. Three minutes." Ward 3 and the Ward Link drop to emergency lighting, and a "WARD 3 PUMP" clock runs on the HUD for 180 s (`bed2_pump_window`).

| Outcome | Trigger | Globals | Credit line |
| --- | --- | --- | --- |
| Saved at the bed | Pull Bed 2's pump dock lead (10.20.3.41, noradrenaline) inside 180 s | `bed2_pump_isolated`, `bed2_saved_at_bed`, `bed2_crisis_over` | WARD 3 PUMP: found and isolated |
| Wrong pump first | Pulling Bed 3's lead (heparin) pins Doyle at Bed 3; she silences it after 45 s. She then resets Bed 2 8 s later only if Bed 2's lead was also pulled (nothing resets it otherwise, and the 180 s window ends in an arrest) | `bed3_pump_isolated`, `doyle_busy_bed3` | depends on the final outcome |
| Cut at the source | Pull the unlogged Port 17 lead in the IT Comms Cabinet during the strike (the pull is offered only once `bed2_pump_hijacked`); the nurses find the pump by hand after 60 s | `ghost_clinical_cut`, `bed2_found_by_hand`, `bed2_found_by_doyle` | WARD 3 PUMP: cut at the source (hand-find); found and isolated if the player points Doyle |
| Arrest | The 180 s window lapses | `bed2_arrested`; 15 s later `bed2_back` (critical) | WARD 3 PUMP: patient arrested (until she is back or if she dies), then WARD 3 PUMP: patient arrested, revived |

Before the strike the Port 17 Lead only shows a description panel (it runs into the clinical device switch; Gary's patch log has no entry for it) and sets `port17_lead_seen`; there is no pull option, so the old "cut before use" outcome and its credit line no longer exist. A player who looked first gets a HaX text when the strike starts pointing back at the lead.

Pulling Bed 2's lead is not the end on its own: Doyle resets it by hand after 8 s (`bed2_reset_by_hand`) unless she is busy at Bed 3. Ward lights return 60 s after `bed2_crisis_over` (`ward3_lights_estates`). On the offline-only route `bed2_late_decline` can kill Bed 2 if the arrest was known at the decision, the paper-obs warning was seen and the Bed 4 window has closed.

---

## Ending summary

PATIENT DEATHS in the credits, by route: Attacker's Free Keys (Ghost's keys) 1; ransom (Tell Dr Kim to pay) 1, one of Bay B's two, an unnamed patient; combined 2; offline-only 3 (Bed 4 saved) or 4 (Bed 4 lost), plus 1 if Bed 2 dies (4 or 5). Other credit lines: GHOST'S FOOTHOLD (Ghost's keys), COVER BURNED, WRONG SUSPECT, the WARD 3 PUMP line (found and isolated, cut at the source, patient arrested, patient arrested, revived) and per-NPC KO lines. Debrief variants are listed in `TESTING_WALKTHROUGH.md`.
